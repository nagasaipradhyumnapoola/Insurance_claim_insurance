"""Mock Government Health Gateway API (ABDM / ABHA / registries).

Deliberately isolated behind its own router and service so that swapping the mock for
the real ABDM consent-manager APIs later is a single-module change.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from .. import models
from ..deps import current_user
from ..services import gov_gateway

router = APIRouter(prefix="/government", tags=["government"])


@router.get("/consent/{abha_id}")
def fetch_records(abha_id: str, db: Session = Depends(get_db),
                  user: models.User = Depends(current_user)):
    """Consent-gated fetch of a patient's national health record.

    In production the patient approves a consent artefact in their ABHA app; here the
    presence of the ABHA id stands in for that grant.
    """
    return gov_gateway.consent_summary(db, abha_id)


@router.get("/patient/{abha_id}")
def patient(abha_id: str, db: Session = Depends(get_db),
            user: models.User = Depends(current_user)):
    p = gov_gateway.fetch_patient(db, abha_id)
    if not p:
        raise HTTPException(404, "no ABHA record found")
    return {"abha_id": p.abha_id, "name": p.name, "dob": str(p.dob), "gender": p.gender,
            "lifestyle": {"smoker": p.smoker, "alcohol": p.alcohol},
            "allergies": p.allergies, "conditions": p.conditions}


@router.get("/doctor/{license_no}")
def verify_doctor(license_no: str, db: Session = Depends(get_db),
                  user: models.User = Depends(current_user)):
    doc = gov_gateway.fetch_doctor(db, license_no)
    if not doc:
        raise HTTPException(404, "doctor not found in the national registry")
    return {"license_no": doc.license_no, "name": doc.name,
            "specialty": doc.specialty, "active": doc.license_active}


@router.get("/hospitals")
def hospitals(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    return [{"name": h.name, "city": h.city, "registered": h.registered, "network": h.network}
            for h in db.query(models.Hospital).all()]


@router.get("/doctors")
def doctors(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    return [{"license_no": d.license_no, "name": d.name, "specialty": d.specialty,
             "active": d.license_active} for d in db.query(models.Doctor).all()]


@router.get("/patients")
def patients(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    return [{"abha_id": p.abha_id, "name": p.name, "gender": p.gender, "dob": str(p.dob)}
            for p in db.query(models.Patient).all()]
