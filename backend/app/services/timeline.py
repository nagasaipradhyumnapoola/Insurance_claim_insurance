"""Patient care timeline builder.

Merges three sources into one chronological view the reviewer can scan in seconds:
the claim itself, uploaded documents, and the government health record. Each event
is tagged with its source so the reviewer always knows who asserted what — and
conflicts between hospital and government entries are rendered as such.
"""
from datetime import date

from sqlalchemy.orm import Session

from .. import models
from . import gov_gateway

DOC_EVENT = {
    "admission_form": ("Admission form filed", "document"),
    "prescription": ("Prescription issued", "treatment"),
    "lab_report": ("Lab tests performed", "lab"),
    "bill": ("Bill generated", "billing"),
    "discharge_summary": ("Discharge summary issued", "discharge"),
    "doctor_note": ("Doctor note recorded", "treatment"),
}


def _ev(day: date | None, title: str, kind: str, source: str, detail: str = "", conflict: bool = False):
    return {"date": str(day) if day else None, "title": title, "kind": kind,
            "source": source, "detail": detail, "conflict": conflict}


def build(db: Session, claim: models.Claim) -> list[dict]:
    events: list[dict] = []
    visit = gov_gateway.matching_visit(db, claim.patient_abha, claim.hospital_name, claim.diagnosis)

    # --- claim-asserted care path
    events.append(_ev(claim.admission_date, "Admission", "admission", "hospital",
                      f"{claim.hospital_name} — {claim.diagnosis}",
                      conflict=bool(visit and visit.admission_date != claim.admission_date)))
    events.append(_ev(claim.admission_date, f"Diagnosis: {claim.diagnosis}", "diagnosis", "hospital",
                      f"Attending: {claim.doctor_name or claim.doctor_license or 'unknown'}"))

    for doc in sorted(claim.docs, key=lambda d: d.uploaded_at):
        title, kind = DOC_EVENT.get(doc.doc_type, (doc.doc_type.replace("_", " ").title(), "document"))
        tampered = any(f["severity"] == "HIGH" for f in (doc.integrity_flags or []))
        events.append(_ev(claim.admission_date, title, kind, "document", doc.filename, conflict=tampered))

    if claim.medicines:
        events.append(_ev(claim.admission_date, "Medication administered", "treatment",
                          "hospital", ", ".join(claim.medicines)))
    if claim.procedure:
        events.append(_ev(claim.admission_date, f"Procedure: {claim.procedure}", "procedure", "hospital"))

    events.append(_ev(claim.discharge_date, "Discharge", "discharge", "hospital",
                      f"Claimed Rs {int(claim.claimed_amount):,}",
                      conflict=bool(visit and visit.discharge_date != claim.discharge_date)))

    # --- government ground truth, interleaved
    if visit:
        events.append(_ev(visit.admission_date, "Admission (government record)", "admission", "government",
                          f"{visit.hospital_name} — {visit.diagnosis}",
                          conflict=visit.admission_date != claim.admission_date
                                   or visit.hospital_name != claim.hospital_name))
        for lab in (visit.lab_reports or []):
            events.append(_ev(visit.admission_date, f"Lab: {lab}", "lab", "government"))
        for proc in (visit.procedures or []):
            events.append(_ev(visit.admission_date, f"Procedure: {proc}", "procedure", "government"))
        events.append(_ev(visit.discharge_date, "Discharge (government record)", "discharge", "government",
                          f"Recorded bill Rs {int(visit.billed_amount):,}",
                          conflict=visit.discharge_date != claim.discharge_date
                                   or abs(visit.billed_amount - claim.claimed_amount) > 1))
    else:
        events.append(_ev(None, "No matching government visit found", "alert", "government",
                          "The national health record has no admission matching this claim",
                          conflict=True))

    events.sort(key=lambda e: (e["date"] or "9999-12-31"))
    return events
