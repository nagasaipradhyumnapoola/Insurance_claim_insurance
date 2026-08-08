"""Mock Government Health Gateway (ABDM/ABHA).

In production this is a consent-gated API into the national health stack. Here it
reads the seeded ground-truth tables. Consent is simulated: caller must pass the
patient's ABHA id, mirroring the real consent-artifact flow.
"""
from sqlalchemy.orm import Session

from .. import models


def fetch_patient(db: Session, abha_id: str) -> models.Patient | None:
    return db.query(models.Patient).filter(models.Patient.abha_id == abha_id).first()


def fetch_visits(db: Session, abha_id: str) -> list[models.GovVisit]:
    return db.query(models.GovVisit).filter(models.GovVisit.patient_abha == abha_id).all()


def fetch_doctor(db: Session, license_no: str) -> models.Doctor | None:
    return db.query(models.Doctor).filter(models.Doctor.license_no == license_no).first()


def fetch_hospital(db: Session, name: str) -> models.Hospital | None:
    return db.query(models.Hospital).filter(models.Hospital.name == name).first()


def matching_visit(db: Session, abha_id: str, hospital_name: str, diagnosis: str) -> models.GovVisit | None:
    """Best-effort match of a claim to a real government-recorded visit."""
    visits = fetch_visits(db, abha_id)
    diag = diagnosis.strip().lower()
    # exact hospital + diagnosis first, then diagnosis-only, then any visit
    for v in visits:
        if v.hospital_name == hospital_name and v.diagnosis.lower() == diag:
            return v
    for v in visits:
        if v.diagnosis.lower() == diag:
            return v
    return visits[0] if visits else None


def consent_summary(db: Session, abha_id: str) -> dict:
    """What the reviewer sees after 'Fetch Government Records' with patient consent."""
    p = fetch_patient(db, abha_id)
    visits = fetch_visits(db, abha_id)
    return {
        "consent": "granted" if p else "no_record",
        "patient": None if not p else {
            "abha_id": p.abha_id, "name": p.name, "gender": p.gender,
            "smoker": p.smoker, "alcohol": p.alcohol,
            "allergies": p.allergies, "conditions": p.conditions,
        },
        "visits": [
            {"hospital": v.hospital_name, "diagnosis": v.diagnosis,
             "admission": str(v.admission_date), "discharge": str(v.discharge_date),
             "billed_amount": v.billed_amount, "doctor_license": v.doctor_license}
            for v in visits
        ],
    }
