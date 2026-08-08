# Architecture

Core principle: **never trust a single source.** Every material field is verified against
at least two independent sources before it can influence a recommendation.

## Pipeline

    Hospital uploads documents
        → Document Processing (hash, tamper heuristics, OCR/Vision extraction)
        → Medical Knowledge Extractor (structured fields)
        → Government Health Gateway (consent-gated ground truth)
        → Policy Intelligence Engine (structured, machine-checkable terms)
        → Fraud Intelligence Engine (deterministic rules)
        → Fraud Graph (network/ring detection across claims)
        → Decision Engine (deterministic verdict + AI-written explanation)
        → Reviewer Dashboard → HUMAN makes the final decision

## Module map (each independently replaceable)

| Module | File | Responsibility |
|---|---|---|
| Document processing | `backend/app/services/documents.py` | storage, sha256, PDF/image tamper heuristics |
| Vision / extraction | `backend/app/services/vision.py` | Gemini Vision + PDF text → structured fields |
| Government gateway | `backend/app/services/gov_gateway.py` | mock ABDM/ABHA, registries, visit matching |
| Policy intelligence | `backend/app/services/policy_engine.py` | policy → structured terms, coverage Q&A |
| Fraud rules | `backend/app/services/fraud_engine.py` | 20+ deterministic cross-source checks |
| Fraud graph | `backend/app/services/fraud_graph.py` | rings: doctor/invoice/hospital/patient |
| Clinical KB | `backend/app/services/medical_kb.py` | diagnosis ↔ treatment consistency |
| Timeline | `backend/app/services/timeline.py` | merged care timeline w/ source + conflict tags |
| Decision | `backend/app/services/decision_engine.py` | verdict (deterministic) + reasoning (LLM) |
| Orchestrator | `backend/app/pipeline.py` | composes all of the above |
| AI transport | `backend/app/services/ai_client.py` | Gemini wrapper + offline mock fallback |

## Where AI is and is not used
- **AI is used for:** turning unstructured documents into structured fields, and writing
  the natural-language justification of a decision.
- **AI is never used for:** eligibility, money, fraud scoring, or the recommendation.
  Those are deterministic Python rules — reproducible, auditable, and un-hallucinatable.
- **AI never approves anything.** It recommends, explains, scores and highlights risk.

## Fraud checks implemented
Identity: `PATIENT_NOT_FOUND`, `PATIENT_NAME_MISMATCH`, `VISIT_NOT_FOUND`
Timeline: `INVALID_TIMELINE`, `TIMELINE_MISMATCH`, `STAY_INFLATION`
Billing: `BILL_INFLATION`, `SUSPICIOUS_BILLING` (peer-average outlier)
Provider: `DOCTOR_UNKNOWN`, `DOCTOR_INACTIVE`, `DOCTOR_MISMATCH`, `HOSPITAL_UNREGISTERED`,
`HOSPITAL_MISMATCH`, `DIAGNOSIS_MISMATCH`
Policy: `NOT_COVERED`, `POLICY_EXCLUSION`, `POLICY_INACTIVE`, `WAITING_PERIOD`,
`COVERAGE_EXCEEDED`, `OUT_OF_NETWORK`, `NO_POLICY`
Duplication: `DUPLICATE_INVOICE`, `DUPLICATE_PRESCRIPTION`, `DUPLICATE_DOCUMENT`, `REPEATED_CLAIM`
Documents: `EDITED_PDF`, `PDF_REVISIONS`, `IMAGE_EDITOR_TRACE`, `MISSING_PAGE`,
`MISSING_SIGNATURE`, `MISSING_DOCUMENTS`
Clinical: `DIAGNOSIS_INCONSISTENCY`, `TREATMENT_MISMATCH`
Network: `DOCTOR_RING`, `INVOICE_RING`, `HOSPITAL_CLUSTER`, `PATIENT_FREQUENCY`

Every flag carries `code`, `severity`, `message`, `evidence`. No flag without evidence.

Scoring: HIGH=40, MEDIUM=20, LOW=10, capped at 100. Band: ≥60 HIGH, ≥30 MEDIUM, else LOW.
A HIGH-severity flag in `decision_engine.HARD_BLOCK` makes auto-approval impossible.

## Data model
`User` (role + hospital scope) · `Doctor` `Hospital` `Patient` `GovVisit` (mock government)
· `Policy` (insurance) · `Claim` `Document` `AuditLog` (claim processing).

## API surface
`/auth/login` `/auth/me`
`/claims` (POST submit, GET list) `/claims/stats` `/claims/graph`
`/claims/{id}` `/claims/{id}/report` `/claims/{id}/audit`
`/claims/{id}/documents` (upload) `/claims/{id}/documents/{doc}/file`
`/claims/{id}/analyze` `/claims/{id}/decision`
`/government/consent/{abha}` `/government/patient|doctor|hospitals|doctors|patients`
`/policy` (list/upsert) `/policy/{no}` `/policy/upload` `/policy/ask`
`/health` `/admin/reseed`
