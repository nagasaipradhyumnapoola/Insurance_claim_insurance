"""Claim analysis orchestrator.

One call turns a submitted claim into a scored, explained, persisted assessment by
composing the independent engines: government verification, policy intelligence,
fraud rules, network graph, timeline, and the reasoning layer. Each engine can be
replaced (real ABDM, ML fraud model, another LLM) without touching this file.
"""
from datetime import datetime

from sqlalchemy.orm import Session

from . import models
from .services import (fraud_engine, fraud_graph, decision_engine, gov_gateway,
                       policy_engine, timeline)


def analyze_claim(db: Session, claim: models.Claim) -> models.Claim:
    # 1. deterministic cross-source verification
    flags, score, missing = fraud_engine.run_checks(db, claim)
    claim.fraud_flags = flags
    claim.fraud_score = score
    claim.missing_documents = missing
    db.flush()   # make this claim visible to the graph before ring detection

    # 2. network-level fraud (rings that per-claim rules cannot see)
    rings = [r for r in fraud_graph.detect_rings(db)
             if r.get("entity") in {f"doctor:{claim.doctor_license}",
                                    f"hospital:{claim.hospital_name}",
                                    f"invoice:{claim.invoice_hash}",
                                    f"patient:{claim.patient_abha}"}]

    # 3. explainable recommendation (deterministic verdict, AI-written justification)
    decision = decision_engine.decide(claim, flags, score, missing, rings)
    claim.recommendation = decision["recommendation"]
    claim.confidence = decision["confidence"]
    claim.reasoning = decision["reasoning"]
    claim.claim_score = decision["claim_score"]

    # 4. evidence snapshots so the reviewer sees exactly what the engine saw
    claim.gov_snapshot = gov_gateway.consent_summary(db, claim.patient_abha)
    policy = policy_engine.get_policy(db, claim.policy_no) if claim.policy_no else None
    claim.policy_snapshot = ({"policy_no": policy.policy_no, "insurer": policy.insurer,
                              "start_date": str(policy.start_date), "end_date": str(policy.end_date),
                              "terms": policy_engine.structured_terms(policy)}
                             if policy else {})
    claim.timeline = timeline.build(db, claim)
    claim.analyzed_at = datetime.utcnow()

    db.commit()
    db.refresh(claim)
    return claim


def report(db: Session, claim: models.Claim) -> dict:
    """Full AI report payload for the claim-details page."""
    rings = [r for r in fraud_graph.detect_rings(db)
             if r.get("entity") in {f"doctor:{claim.doctor_license}",
                                    f"hospital:{claim.hospital_name}",
                                    f"invoice:{claim.invoice_hash}",
                                    f"patient:{claim.patient_abha}"}]
    return {
        "claim_score": claim.claim_score,
        "fraud_score": claim.fraud_score,
        "risk_band": fraud_engine.risk_band(claim.fraud_score),
        "policy_compliance": decision_engine.policy_compliance(claim.fraud_flags or []),
        "missing_documents": claim.missing_documents or [],
        "detected_risks": claim.fraud_flags or [],
        "network_signals": rings,
        "reasoning": claim.reasoning,
        "confidence": claim.confidence,
        "recommendation": claim.recommendation,
        "analyzed_at": claim.analyzed_at.isoformat() if claim.analyzed_at else None,
    }
