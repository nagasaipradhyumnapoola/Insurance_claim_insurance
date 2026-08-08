"""Policy Intelligence Engine.

Turns a policy document into structured, machine-checkable terms so the fraud engine can
reason about coverage rather than keyword-matching a PDF. Live path uses Gemini to read
the policy text; offline path falls back to the structured fields on the Policy row plus
regex extraction, so coverage checks still work with no network access.
"""
import re

from sqlalchemy.orm import Session

from .. import models
from . import ai_client

EXTRACT_PROMPT = """Read this health-insurance policy and return ONLY a JSON object with keys:
coverage_amount (number, the sum insured in rupees),
waiting_period_days (integer),
covered_diseases (list of lowercase strings),
exclusions (list of lowercase strings),
network_hospitals (list of strings),
required_documents (list of lowercase snake_case strings from:
  bill, prescription, discharge_summary, lab_report, admission_form, doctor_note).

Policy text:
{TEXT}"""


def get_policy(db: Session, policy_no: str) -> models.Policy | None:
    return db.query(models.Policy).filter(models.Policy.policy_no == policy_no).first()


def structured_terms(policy: models.Policy) -> dict:
    """Structured fields win; raw text is only parsed when they are absent."""
    if policy.covered_diseases or policy.coverage_amount:
        return {
            "coverage_amount": policy.coverage_amount,
            "waiting_period_days": policy.waiting_period_days,
            "covered_diseases": [d.lower() for d in (policy.covered_diseases or [])],
            "exclusions": [e.lower() for e in (policy.exclusions or [])],
            "network_hospitals": policy.network_hospitals or [],
            "required_documents": policy.required_documents or [],
        }
    return _parse_text(policy.raw_text or "", policy)


def extract_terms_from_text(db: Session, policy: models.Policy) -> dict:
    """Called after a policy upload — persists whatever the engine could extract."""
    data = ai_client.generate_json(EXTRACT_PROMPT.replace("{TEXT}", policy.raw_text or ""))
    if data.get("_mock") or not data:
        data = _parse_text(policy.raw_text or "", policy)

    policy.coverage_amount = float(data.get("coverage_amount") or policy.coverage_amount or 0)
    policy.waiting_period_days = int(data.get("waiting_period_days") or policy.waiting_period_days or 0)
    policy.covered_diseases = [str(x).lower() for x in (data.get("covered_diseases") or [])]
    policy.exclusions = [str(x).lower() for x in (data.get("exclusions") or [])]
    policy.network_hospitals = list(data.get("network_hospitals") or [])
    policy.required_documents = list(data.get("required_documents") or [])
    db.commit()
    db.refresh(policy)
    return structured_terms(policy)


def _parse_text(text: str, policy: models.Policy) -> dict:
    """Deterministic offline extraction — regex over the common policy phrasings."""
    lowered = text.lower()

    amount = policy.coverage_amount or 0
    m = re.search(r"(?:sum insured|coverage|cover)\D{0,20}([\d,]{4,})", lowered)
    if m:
        amount = float(m.group(1).replace(",", ""))

    waiting = policy.waiting_period_days or 0
    m = re.search(r"waiting period\D{0,20}(\d{1,3})\s*days?", lowered)
    if m:
        waiting = int(m.group(1))

    covered, exclusions = [], []
    m = re.search(r"covers?[:\s]([^.]{0,240})", lowered)
    if m:
        covered = [c.strip() for c in re.split(r",| and ", m.group(1)) if 2 < len(c.strip()) < 40]
    m = re.search(r"exclusions?[:\s]([^.]{0,240})", lowered)
    if m:
        exclusions = [c.strip() for c in re.split(r",| and ", m.group(1)) if 2 < len(c.strip()) < 40]

    return {"coverage_amount": amount, "waiting_period_days": waiting,
            "covered_diseases": covered, "exclusions": exclusions,
            "network_hospitals": policy.network_hospitals or [],
            "required_documents": policy.required_documents or []}


def is_covered(terms: dict, diagnosis: str) -> tuple[bool, str]:
    """Exclusions are checked first — an exclusion always beats a coverage match."""
    diag = (diagnosis or "").strip().lower()
    for ex in terms.get("exclusions", []):
        if ex and (ex in diag or diag in ex):
            return False, f"'{diagnosis}' is listed as a policy exclusion"
    for cov in terms.get("covered_diseases", []):
        if cov and (cov in diag or diag in cov):
            return True, f"'{diagnosis}' matches covered condition '{cov}'"
    return False, f"'{diagnosis}' does not appear in the policy's covered conditions"


def answer(policy: models.Policy, question: str) -> str:
    """Reviewer copilot: natural-language Q&A over one policy."""
    live = ai_client.generate_text(
        "Answer the reviewer's question using only this insurance policy. Be brief and specific.\n"
        f"Policy:\n{policy.raw_text}\n\nQuestion: {question}\nAnswer:")
    if live:
        return live

    q = question.lower()
    terms = structured_terms(policy)
    if "waiting" in q:
        return f"Waiting period is {terms['waiting_period_days']} days from policy inception."
    if any(w in q for w in ("amount", "sum", "limit", "maximum")):
        return f"Sum insured is Rs {int(terms['coverage_amount']):,}."
    if "exclu" in q:
        return f"Exclusions: {', '.join(terms['exclusions']) or 'none listed'}."
    if "network" in q or "hospital" in q:
        return f"Network hospitals: {', '.join(terms['network_hospitals']) or 'not restricted'}."
    hit = [c for c in terms["covered_diseases"] if c in q]
    if hit:
        return f"Yes — '{hit[0]}' is covered, subject to the {terms['waiting_period_days']}-day waiting period."
    return f"Covered conditions: {', '.join(terms['covered_diseases']) or 'not specified'}."
