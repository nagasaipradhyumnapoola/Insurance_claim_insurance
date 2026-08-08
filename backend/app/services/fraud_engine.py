"""Fraud Intelligence Engine — the core of DINAI.

Pure deterministic rules over three independent sources: the CLAIM (what the hospital
asserts), the GOVERNMENT record (ground truth) and the POLICY (what is owed). No LLM
runs here, so every flag is reproducible, auditable and carries its own evidence —
the property an insurer needs before it will act on a machine's output.

Returns (flags, score 0-100, missing_documents).
"""
from datetime import timedelta

from sqlalchemy.orm import Session

from .. import models
from . import gov_gateway, policy_engine, documents, medical_kb

WEIGHT = {"HIGH": 40, "MEDIUM": 20, "LOW": 10}

INFLATION_TOLERANCE = 0.20     # >20% over the government-recorded bill = inflation
REPEAT_CLAIM_WINDOW_DAYS = 90  # same patient + diagnosis inside this window = repeat
PEER_OUTLIER_FACTOR = 2.0      # >2x the peer average for the same diagnosis = outlier
DEFAULT_REQUIRED_DOCS = ["bill", "prescription", "discharge_summary"]


def _flag(code, severity, message, evidence=""):
    return {"code": code, "severity": severity, "message": message, "evidence": evidence}


def run_checks(db: Session, claim: models.Claim) -> tuple[list[dict], int, list[str]]:
    flags: list[dict] = []

    gov_patient = gov_gateway.fetch_patient(db, claim.patient_abha)
    visits = gov_gateway.fetch_visits(db, claim.patient_abha)
    visit = gov_gateway.matching_visit(db, claim.patient_abha, claim.hospital_name, claim.diagnosis)
    policy = policy_engine.get_policy(db, claim.policy_no) if claim.policy_no else None

    _identity_checks(flags, claim, gov_patient, visits)
    _timeline_checks(flags, claim, visit)
    _billing_checks(db, flags, claim, visit)
    _provider_checks(db, flags, claim, visit)
    _policy_checks(flags, claim, policy)
    _duplication_checks(db, flags, claim)
    _document_checks(db, flags, claim)
    flags.extend(medical_kb.consistency_check(claim.diagnosis, claim.medicines, claim.procedure))

    missing = _missing_documents(claim, policy)
    if missing:
        flags.append(_flag("MISSING_DOCUMENTS", "MEDIUM",
                           f"Required documents not submitted: {', '.join(missing)}",
                           f"missing={missing}"))

    score = min(100, sum(WEIGHT.get(f["severity"], 10) for f in flags))
    return flags, score, missing


# --------------------------------------------------------------- check groups
def _identity_checks(flags, claim, gov_patient, visits):
    if gov_patient is None:
        flags.append(_flag("PATIENT_NOT_FOUND", "HIGH",
                           "No government health record exists for this ABHA id",
                           f"abha={claim.patient_abha}"))
        return
    if claim.patient_name and gov_patient.name.lower() != claim.patient_name.lower():
        flags.append(_flag("PATIENT_NAME_MISMATCH", "MEDIUM",
                           f"Claim names '{claim.patient_name}' but ABHA record says "
                           f"'{gov_patient.name}'",
                           f"claim={claim.patient_name}; government={gov_patient.name}"))
    if not visits:
        flags.append(_flag("VISIT_NOT_FOUND", "HIGH",
                           "No government-recorded hospital visit exists for this patient",
                           f"abha={claim.patient_abha}"))


def _timeline_checks(flags, claim, visit):
    if claim.admission_date > claim.discharge_date:
        flags.append(_flag("INVALID_TIMELINE", "HIGH",
                           "Admission date is after discharge date",
                           f"admitted={claim.admission_date}; discharged={claim.discharge_date}"))
    if not visit:
        return
    if claim.admission_date != visit.admission_date or claim.discharge_date != visit.discharge_date:
        flags.append(_flag("TIMELINE_MISMATCH", "MEDIUM",
                           f"Claim dates {claim.admission_date}..{claim.discharge_date} differ from the "
                           f"government record {visit.admission_date}..{visit.discharge_date}",
                           f"claim={claim.admission_date}..{claim.discharge_date}; "
                           f"government={visit.admission_date}..{visit.discharge_date}"))
    claim_los = (claim.discharge_date - claim.admission_date).days
    gov_los = (visit.discharge_date - visit.admission_date).days
    if gov_los >= 0 and claim_los > gov_los + 2:
        flags.append(_flag("STAY_INFLATION", "MEDIUM",
                           f"Claimed stay of {claim_los} days exceeds the recorded {gov_los} days",
                           f"claim_los={claim_los}; government_los={gov_los}"))


def _billing_checks(db, flags, claim, visit):
    if visit and visit.billed_amount > 0:
        ceiling = visit.billed_amount * (1 + INFLATION_TOLERANCE)
        if claim.claimed_amount > ceiling:
            over = claim.claimed_amount - visit.billed_amount
            flags.append(_flag("BILL_INFLATION", "HIGH",
                               f"Claimed Rs {int(claim.claimed_amount):,} exceeds the government-recorded "
                               f"Rs {int(visit.billed_amount):,} by Rs {int(over):,} "
                               f"({over / visit.billed_amount:.0%})",
                               f"claim={claim.claimed_amount}; government={visit.billed_amount}"))

    # Peer-average outlier for the same diagnosis (suspicious billing pattern)
    peers = (db.query(models.Claim)
               .filter(models.Claim.diagnosis == claim.diagnosis, models.Claim.id != claim.id)
               .all())
    amounts = [p.claimed_amount for p in peers if p.claimed_amount > 0]
    if len(amounts) >= 3:
        avg = sum(amounts) / len(amounts)
        if claim.claimed_amount > avg * PEER_OUTLIER_FACTOR:
            flags.append(_flag("SUSPICIOUS_BILLING", "MEDIUM",
                               f"Claimed Rs {int(claim.claimed_amount):,} is {claim.claimed_amount / avg:.1f}x "
                               f"the average Rs {int(avg):,} for '{claim.diagnosis}' across {len(amounts)} claims",
                               f"claim={claim.claimed_amount}; peer_avg={int(avg)}; n={len(amounts)}"))


def _provider_checks(db, flags, claim, visit):
    if claim.doctor_license:
        doctor = gov_gateway.fetch_doctor(db, claim.doctor_license)
        if doctor is None:
            flags.append(_flag("DOCTOR_UNKNOWN", "HIGH",
                               f"Doctor license {claim.doctor_license} is not in the national registry",
                               claim.doctor_license))
        elif not doctor.license_active:
            flags.append(_flag("DOCTOR_INACTIVE", "HIGH",
                               f"Dr. {doctor.name} ({claim.doctor_license}) has an inactive/revoked licence",
                               claim.doctor_license))
        if visit and visit.doctor_license and visit.doctor_license != claim.doctor_license:
            flags.append(_flag("DOCTOR_MISMATCH", "HIGH",
                               f"Claim credits {claim.doctor_license} but the government record lists "
                               f"{visit.doctor_license} as the treating doctor",
                               f"claim={claim.doctor_license}; government={visit.doctor_license}"))

    hospital = gov_gateway.fetch_hospital(db, claim.hospital_name)
    if hospital is None or not hospital.registered:
        flags.append(_flag("HOSPITAL_UNREGISTERED", "MEDIUM",
                           f"'{claim.hospital_name}' is not a registered healthcare provider",
                           claim.hospital_name))

    if visit and visit.hospital_name != claim.hospital_name:
        flags.append(_flag("HOSPITAL_MISMATCH", "HIGH",
                           f"Claim is filed by '{claim.hospital_name}' but the government record places "
                           f"this admission at '{visit.hospital_name}'",
                           f"claim={claim.hospital_name}; government={visit.hospital_name}"))

    if visit and visit.diagnosis.lower() != claim.diagnosis.lower():
        flags.append(_flag("DIAGNOSIS_MISMATCH", "HIGH",
                           f"Claim states '{claim.diagnosis}' but the government record says "
                           f"'{visit.diagnosis}'",
                           f"claim={claim.diagnosis}; government={visit.diagnosis}"))


def _policy_checks(flags, claim, policy):
    if not policy:
        flags.append(_flag("NO_POLICY", "MEDIUM",
                           "No active policy found for this claim",
                           claim.policy_no or "policy_no empty"))
        return

    terms = policy_engine.structured_terms(policy)

    if claim.claimed_amount > terms["coverage_amount"]:
        flags.append(_flag("COVERAGE_EXCEEDED", "MEDIUM",
                           f"Claimed Rs {int(claim.claimed_amount):,} exceeds the sum insured of "
                           f"Rs {int(terms['coverage_amount']):,}",
                           f"claim={claim.claimed_amount}; sum_insured={terms['coverage_amount']}"))

    covered, why = policy_engine.is_covered(terms, claim.diagnosis)
    if not covered:
        code = "POLICY_EXCLUSION" if "exclusion" in why else "NOT_COVERED"
        flags.append(_flag(code, "HIGH", why, f"diagnosis={claim.diagnosis}"))

    if not (policy.start_date <= claim.admission_date <= policy.end_date):
        flags.append(_flag("POLICY_INACTIVE", "HIGH",
                           f"Treatment on {claim.admission_date} falls outside the policy period "
                           f"{policy.start_date}..{policy.end_date}",
                           f"admitted={claim.admission_date}"))
    else:
        elapsed = (claim.admission_date - policy.start_date).days
        if elapsed < policy.waiting_period_days:
            flags.append(_flag("WAITING_PERIOD", "MEDIUM",
                               f"Treatment began {elapsed} days after policy inception; the waiting "
                               f"period is {policy.waiting_period_days} days",
                               f"elapsed={elapsed}; required={policy.waiting_period_days}"))

    network = [h.lower() for h in (policy.network_hospitals or [])]
    if network and claim.hospital_name.lower() not in network:
        flags.append(_flag("OUT_OF_NETWORK", "LOW",
                           f"'{claim.hospital_name}' is outside the policy's network hospital list",
                           f"network={policy.network_hospitals}"))


def _duplication_checks(db, flags, claim):
    if claim.invoice_hash:
        dup = (db.query(models.Claim)
                 .filter(models.Claim.invoice_hash == claim.invoice_hash,
                         models.Claim.id != claim.id)
                 .first())
        if dup:
            flags.append(_flag("DUPLICATE_INVOICE", "HIGH",
                               f"Invoice {claim.invoice_hash} was already claimed under claim #{dup.id}",
                               f"invoice={claim.invoice_hash}; original_claim={dup.id}"))

    window_start = claim.admission_date - timedelta(days=REPEAT_CLAIM_WINDOW_DAYS)
    repeats = (db.query(models.Claim)
                 .filter(models.Claim.patient_abha == claim.patient_abha,
                         models.Claim.diagnosis == claim.diagnosis,
                         models.Claim.id != claim.id,
                         models.Claim.admission_date >= window_start,
                         models.Claim.admission_date <= claim.discharge_date)
                 .all())
    if repeats:
        flags.append(_flag("REPEATED_CLAIM", "HIGH" if len(repeats) > 1 else "MEDIUM",
                           f"{len(repeats)} other claim(s) for '{claim.diagnosis}' by the same patient "
                           f"within {REPEAT_CLAIM_WINDOW_DAYS} days",
                           f"claims={[r.id for r in repeats]}"))


def _document_checks(db, flags, claim):
    for doc in claim.docs:
        flags.extend(doc.integrity_flags or [])
    flags.extend(documents.duplicate_documents(db, claim))

    # legacy tag-based signals from the seeded demo fixtures
    from . import vision
    flags.extend(vision.tamper_signals(claim.documents or []))


def _missing_documents(claim, policy) -> list[str]:
    required = list((policy.required_documents if policy and policy.required_documents
                     else DEFAULT_REQUIRED_DOCS))
    present = documents.present_types(claim)
    return [r.replace("_", " ") for r in required if r not in present]


def risk_band(score: int) -> str:
    if score >= 60:
        return "HIGH"
    if score >= 30:
        return "MEDIUM"
    return "LOW"


def claim_health_score(flags: list[dict], missing: list[str]) -> int:
    """Overall claim quality 0-100 (inverse of risk, penalised by missing paperwork)."""
    penalty = sum(WEIGHT.get(f["severity"], 10) for f in flags) + 5 * len(missing)
    return max(0, 100 - min(100, penalty))
