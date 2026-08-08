from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from ..db import get_db
from .. import models, schemas
from ..deps import current_user, reviewer_only
from ..services import policy_engine, vision

router = APIRouter(prefix="/policy", tags=["policy"])


@router.get("", response_model=list[dict])
def list_policies(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    return [{"policy_no": p.policy_no, "insurer": p.insurer, "patient_abha": p.patient_abha,
             "coverage_amount": p.coverage_amount, "start_date": str(p.start_date),
             "end_date": str(p.end_date)}
            for p in db.query(models.Policy).all()]


@router.get("/{policy_no}")
def get_policy(policy_no: str, db: Session = Depends(get_db),
               user: models.User = Depends(current_user)):
    p = policy_engine.get_policy(db, policy_no)
    if not p:
        raise HTTPException(404, "policy not found")
    return {"policy_no": p.policy_no, "insurer": p.insurer, "patient_abha": p.patient_abha,
            "start_date": str(p.start_date), "end_date": str(p.end_date),
            "terms": policy_engine.structured_terms(p), "raw_text": p.raw_text}


@router.post("", response_model=dict)
def upsert_policy(body: schemas.PolicyIn, db: Session = Depends(get_db),
                  user: models.User = Depends(reviewer_only)):
    p = policy_engine.get_policy(db, body.policy_no)
    data = body.model_dump()
    if p:
        for k, v in data.items():
            setattr(p, k, v)
    else:
        p = models.Policy(**data)
        db.add(p)
    db.commit()
    db.refresh(p)
    return {"policy_no": p.policy_no, "terms": policy_engine.structured_terms(p)}


@router.post("/upload")
async def upload_policy(policy_no: str = Form(...), insurer: str = Form("Unknown"),
                        patient_abha: str = Form(""), file: UploadFile = File(...),
                        db: Session = Depends(get_db), user: models.User = Depends(reviewer_only)):
    """Ingest a policy PDF: extract text, then let the Policy Intelligence Engine
    structure its terms. Falls back to stored/manual terms when running offline."""
    content = await file.read()
    text = vision.pdf_text(content) if content[:4] == b"%PDF" else content.decode("utf-8", "ignore")
    p = policy_engine.get_policy(db, policy_no)
    if not p:
        p = models.Policy(policy_no=policy_no, insurer=insurer, patient_abha=patient_abha,
                          start_date=__import__("datetime").date.today(),
                          end_date=__import__("datetime").date.today(),
                          coverage_amount=0)
        db.add(p)
    p.raw_text = text
    db.commit()
    db.refresh(p)
    terms = policy_engine.extract_terms_from_text(db, p)
    return {"policy_no": p.policy_no, "terms": terms, "chars_extracted": len(text)}


@router.post("/ask")
def ask_policy(body: schemas.PolicyAsk, db: Session = Depends(get_db),
               user: models.User = Depends(current_user)):
    p = policy_engine.get_policy(db, body.policy_no)
    if not p:
        raise HTTPException(404, "policy not found")
    return {"answer": policy_engine.answer(p, body.question)}
