"""AI Decision & Reasoning Engine.

Division of labour that makes this system adoptable:
  * The RECOMMENDATION is derived deterministically from the fraud flags — reproducible,
    auditable, and impossible to hallucinate.
  * The LLM only writes the human-readable justification for a decision already made.
  * The human reviewer always holds final authority; nothing here approves money.

Offline (no API key) a deterministic template explanation is produced instead, so the
demo behaves identically with or without network access.
"""
from .. import models
from . import ai_client, fraud_engine

# A HIGH-severity finding in this set makes auto-approval impossible.
HARD_BLOCK = {
    "PATIENT_NOT_FOUND", "VISIT_NOT_FOUND", "INVALID_TIMELINE",
    "BILL_INFLATION", "DUPLICATE_INVOICE", "DUPLICATE_PRESCRIPTION", "DUPLICATE_DOCUMENT",
    "HOSPITAL_MISMATCH", "DOCTOR_MISMATCH", "DOCTOR_INACTIVE", "DOCTOR_UNKNOWN",
    "DIAGNOSIS_MISMATCH", "DIAGNOSIS_INCONSISTENCY",
    "NOT_COVERED", "POLICY_EXCLUSION", "POLICY_INACTIVE",
    "EDITED_PDF", "IMAGE_EDITOR_TRACE", "REPEATED_CLAIM",
}


def decide(claim: models.Claim, flags: list[dict], score: int, missing: list[str],
           ring_findings: list[dict] | None = None) -> dict:
    ring_findings = ring_findings or []
    blocking = [f for f in flags if f["code"] in HARD_BLOCK and f["severity"] == "HIGH"]

    if blocking:
        recommendation = "REJECT"
        confidence = min(99, 72 + len(blocking) * 7)
    elif score >= 30 or missing or ring_findings:
        recommendation = "MANUAL_REVIEW"
        confidence = 78
    else:
        recommendation = "APPROVE"
        confidence = 96 if not flags else 88

    return {
        "recommendation": recommendation,
        "confidence": confidence,
        "risk_band": fraud_engine.risk_band(score),
        "claim_score": fraud_engine.claim_health_score(flags, missing),
        "reasoning": _explain(claim, flags, score, missing, recommendation, ring_findings, blocking),
    }


def policy_compliance(flags: list[dict]) -> dict:
    """Compact policy verdict for the reviewer's AI report card."""
    policy_codes = {"NOT_COVERED", "POLICY_EXCLUSION", "POLICY_INACTIVE",
                    "WAITING_PERIOD", "COVERAGE_EXCEEDED", "OUT_OF_NETWORK", "NO_POLICY"}
    hits = [f for f in flags if f["code"] in policy_codes]
    return {
        "compliant": not hits,
        "issues": hits,
        "verdict": "Compliant with policy terms" if not hits
                   else f"{len(hits)} policy condition(s) not met",
    }


# --------------------------------------------------------------- explanation
def _explain(claim, flags, score, missing, recommendation, rings, blocking) -> str:
    live = ai_client.generate_text(_prompt(claim, flags, score, missing, recommendation, rings))
    if live:
        return live

    band = fraud_engine.risk_band(score)
    lines = [f"Recommendation: {recommendation}. Fraud risk {score}/100 ({band} risk), "
             f"confidence based on {len(flags)} cross-source finding(s)."]

    if not flags:
        lines.append("")
        lines.append("Every cross-source check passed. The government health record confirms the "
                     "admission, dates and billed amount; the treating doctor holds an active licence; "
                     "the diagnosis is covered by the policy and the claimed amount is within the sum "
                     "insured. No document tampering or duplication was detected.")
    else:
        if blocking:
            lines.append("")
            lines.append("Blocking findings (these prevent approval):")
            for f in blocking:
                lines.append(f"  • {f['message']}")
        others = [f for f in flags if f not in blocking]
        if others:
            lines.append("")
            lines.append("Additional findings:")
            for f in others:
                lines.append(f"  • [{f['severity']}] {f['message']}")

    if rings:
        lines.append("")
        lines.append("Network-level signals:")
        for r in rings:
            lines.append(f"  • {r['message']} ({r['entity']})")

    if missing:
        lines.append("")
        lines.append(f"Missing documents: {', '.join(missing)}.")

    lines.append("")
    lines.append("This is an advisory assessment. The reviewer makes the final decision.")
    return "\n".join(lines)


def _prompt(claim, flags, score, missing, recommendation, rings) -> str:
    flag_txt = "\n".join(f"- [{f['severity']}] {f['code']}: {f['message']} (evidence: {f.get('evidence','')})"
                         for f in flags) or "none"
    ring_txt = "\n".join(f"- {r['message']}" for r in rings) or "none"
    return f"""You are a claims-review copilot for a health insurer. Write the justification a
senior reviewer would read. Maximum 150 words, plain professional prose, no markdown headers.

You must NOT change the recommendation — it was produced by a deterministic rule engine.

Claim: {claim.patient_name or 'patient'}, diagnosis '{claim.diagnosis}' at {claim.hospital_name},
claimed Rs {int(claim.claimed_amount):,}, admitted {claim.admission_date} to {claim.discharge_date}.
Deterministic recommendation: {recommendation}. Fraud score: {score}/100.

Cross-source findings:
{flag_txt}

Network signals:
{ring_txt}

Missing documents: {', '.join(missing) or 'none'}

Explain specifically WHY this recommendation follows from the evidence above, citing the
concrete numbers and mismatches. Close by stating the reviewer holds the final decision."""
