from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from datetime import datetime

from ..db import get_db
from .. import models, schemas, pipeline
from ..deps import current_user, reviewer_only, hospital_only, scope_claims, audit
from ..services import documents as doc_service, fraud_graph

router = APIRouter(prefix="/claims", tags=["claims"])


def _get_scoped(db: Session, claim_id: int, user: models.User) -> models.Claim:
    claim = db.get(models.Claim, claim_id)
    if not claim:
        raise HTTPException(404, "claim not found")
    if user.role == "HOSPITAL" and claim.hospital_name != user.hospital_name:
        raise HTTPException(403, "this claim belongs to another hospital")
    return claim


# ---------------------------------------------------------------- submission
@router.post("", response_model=schemas.ClaimDetail)
def submit_claim(payload: schemas.ClaimIn, db: Session = Depends(get_db),
                 user: models.User = Depends(hospital_only)):
    data = payload.model_dump()
    if user.role == "HOSPITAL":
        data["hospital_name"] = user.hospital_name      # a hospital can only file as itself
    claim = models.Claim(**data, submitted_by=user.id)
    db.add(claim)
    db.commit()
    db.refresh(claim)
    audit(db, claim.id, user.email, "CLAIM_SUBMITTED", f"{claim.diagnosis} / Rs {claim.claimed_amount}")
    return pipeline.analyze_claim(db, claim)


@router.post("/{claim_id}/documents", response_model=schemas.DocumentOut)
async def upload_document(claim_id: int, doc_type: str = Form(...), file: UploadFile = File(...),
                          db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    claim = _get_scoped(db, claim_id, user)
    if doc_type not in doc_service.DOC_TYPES:
        raise HTTPException(400, f"doc_type must be one of {doc_service.DOC_TYPES}")
    content = await file.read()
    if not content:
        raise HTTPException(400, "empty file")
    doc = doc_service.store(db, claim, doc_type, file.filename or "upload",
                            content, file.content_type or "application/octet-stream")
    audit(db, claim.id, user.email, "DOCUMENT_UPLOADED", f"{doc_type}: {doc.filename}")
    pipeline.analyze_claim(db, claim)   # re-run analysis with the new evidence
    return doc


@router.get("/{claim_id}/documents/{doc_id}/file")
def download_document(claim_id: int, doc_id: int, db: Session = Depends(get_db),
                      user: models.User = Depends(current_user)):
    _get_scoped(db, claim_id, user)
    doc = db.get(models.Document, doc_id)
    if not doc or doc.claim_id != claim_id:
        raise HTTPException(404, "document not found")
    return FileResponse(doc.stored_path, filename=doc.filename,
                        media_type=doc.content_type or "application/octet-stream")


# ---------------------------------------------------------------- reading
@router.get("", response_model=list[schemas.ClaimSummary])
def list_claims(status_filter: str | None = Query(None, alias="status"),
                risk: str | None = None,
                db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    q = scope_claims(db.query(models.Claim), user)
    if status_filter:
        q = q.filter(models.Claim.status == status_filter.upper())
    claims = q.order_by(models.Claim.created_at.desc()).all()
    if risk:
        bands = {"HIGH": lambda c: c.fraud_score >= 60,
                 "MEDIUM": lambda c: 30 <= c.fraud_score < 60,
                 "LOW": lambda c: c.fraud_score < 30}
        claims = [c for c in claims if bands.get(risk.upper(), lambda _: True)(c)]
    return claims


@router.get("/stats")
def stats(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    claims = scope_claims(db.query(models.Claim), user).all()
    total = len(claims)
    flagged = sum(1 for c in claims if c.fraud_score >= 60)
    pending = sum(1 for c in claims if c.status == "PENDING")
    approved = sum(1 for c in claims if c.status == "APPROVED")
    rejected = sum(1 for c in claims if c.status == "REJECTED")
    exposure = sum(c.claimed_amount for c in claims if c.fraud_score >= 60)
    return {
        "total_claims": total,
        "pending": pending,
        "approved": approved,
        "rejected": rejected,
        "high_risk": flagged,
        "fraud_exposure_prevented": exposure,
        "avg_fraud_score": round(sum(c.fraud_score for c in claims) / total, 1) if total else 0,
        "claim_value": sum(c.claimed_amount for c in claims),
    }


@router.get("/graph")
def claim_graph(db: Session = Depends(get_db), user: models.User = Depends(reviewer_only)):
    return fraud_graph.graph_export(db)


@router.get("/{claim_id}", response_model=schemas.ClaimDetail)
def get_claim(claim_id: int, db: Session = Depends(get_db),
              user: models.User = Depends(current_user)):
    return _get_scoped(db, claim_id, user)


@router.get("/{claim_id}/report")
def ai_report(claim_id: int, db: Session = Depends(get_db),
              user: models.User = Depends(current_user)):
    claim = _get_scoped(db, claim_id, user)
    return pipeline.report(db, claim)


@router.get("/{claim_id}/audit")
def claim_audit(claim_id: int, db: Session = Depends(get_db),
                user: models.User = Depends(reviewer_only)):
    _get_scoped(db, claim_id, user)
    logs = (db.query(models.AuditLog).filter(models.AuditLog.claim_id == claim_id)
              .order_by(models.AuditLog.created_at.asc()).all())
    return [{"actor": l.actor, "action": l.action, "detail": l.detail,
             "at": l.created_at.isoformat()} for l in logs]


# ---------------------------------------------------------------- actions
@router.post("/{claim_id}/analyze", response_model=schemas.ClaimDetail)
def run_analysis(claim_id: int, db: Session = Depends(get_db),
                 user: models.User = Depends(reviewer_only)):
    claim = _get_scoped(db, claim_id, user)
    result = pipeline.analyze_claim(db, claim)
    audit(db, claim.id, user.email, "AI_ANALYSIS_RUN",
          f"{result.recommendation} / fraud {result.fraud_score}")
    return result


@router.post("/{claim_id}/decision", response_model=schemas.ClaimDetail)
def human_decision(claim_id: int, body: schemas.DecisionUpdate,
                   db: Session = Depends(get_db), user: models.User = Depends(reviewer_only)):
    claim = _get_scoped(db, claim_id, user)
    if body.status not in {"APPROVED", "REJECTED", "MANUAL_REVIEW"}:
        raise HTTPException(400, "status must be APPROVED, REJECTED or MANUAL_REVIEW")
    claim.status = body.status
    claim.decided_by = user.id
    claim.decided_at = datetime.utcnow()
    claim.decision_note = body.note
    db.commit()
    db.refresh(claim)
    audit(db, claim.id, user.email, f"DECISION_{body.status}", body.note)
    return claim
