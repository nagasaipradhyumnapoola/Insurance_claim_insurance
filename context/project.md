# Project

- **Name:** DINAI — Digital Insurance Network AI
- **Event:** Audisankara Uni Hackathon (theme: Healthcare Insurance Claim Analyzer)
- **Repo:** https://github.com/nagasaipradhyumnapoola/Insurance_claim_insurance

## Problem statement (as given)
Insurance claim processing is delayed by manual verification of medical records and policy
documents. Build an intelligent system that validates claims, identifies missing information,
detects inconsistencies, and assists claim reviewers.
**Expected outcome:** accelerate claim processing and reduce fraudulent submissions.

## Our positioning
Most teams will build OCR → LLM → summary. DINAI instead does **cross-source verification**:

    Hospital submission + Government health record + Insurance policy + Fraud rules
        → explainable, evidence-backed recommendation → human reviewer decides

The USP is **fraud prevention**, not document reading.

## Goal (maps to the two judged outcomes)
- **Less time:** one API call replaces days of manual cross-checking — analysis is sub-second.
- **Less fraud:** 20+ deterministic cross-source checks plus network/ring detection.

## Users (3 roles, enforced server-side)
| Role | Can | Cannot |
|---|---|---|
| HOSPITAL | login, submit claim, upload documents, view own claim status | approve, edit AI output, see other hospitals' claims |
| REVIEWER | see all claims, fetch government record, upload policy, run analysis, approve/reject/investigate | — |
| ADMIN | everything + reseed | — |

Government Gateway is a **mocked** service (ABDM/ABHA, doctor registry, hospital registry,
patient registry, previous visits). Not a real integration — stated openly.

## Scope (MVP — built)
Auth + roles, claim submission, document upload with integrity + duplicate detection,
mock government gateway, policy intelligence, fraud engine, fraud graph, timeline builder,
explainable decision engine, reviewer dashboard, audit log.

## Out of scope (future, architecture already allows)
Real ABDM/ABHA integration, DigiLocker, hospital EMR feeds, real insurer APIs,
ML fraud models, full knowledge graph store.

## Timeline
- 2026-08-08 — project kicked off, backend complete and verified.
