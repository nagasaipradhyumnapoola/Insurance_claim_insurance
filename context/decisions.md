# Decisions

Locked choices + why. Prevents re-debate mid-hackathon.

- **[2026-08-08] Fraud prevention is the USP, not OCR.** Every other team ships
  OCR → LLM → summary. Cross-source verification is the defensible differentiator and is
  what the problem statement actually rewards ("reduce fraudulent submissions").

- **[2026-08-08] AI never decides money.** Deterministic Python rules produce the
  eligibility verdict and fraud score; the LLM only writes the explanation. Reason: an
  insurer cannot deploy a system whose payout logic can hallucinate, and judges recognise
  auditability as the difference between a demo and a product.

- **[2026-08-08] Human reviewer holds final authority.** The system recommends; a person
  approves. Encoded in the API: `recommendation` (machine) and `status` (human) are
  separate fields, and only REVIEWER/ADMIN can set `status`.

- **[2026-08-08] Government gateway is mocked, and we say so.** Real ABDM/ABHA access is
  impossible in a hackathon. It is isolated in `gov_gateway.py` so a real integration is a
  one-module swap. Honest framing beats a fake integration.

- **[2026-08-08] Gemini as the LLM.** User's choice. Wrapped in `ai_client.py` behind a
  two-function interface, so switching providers touches one file.

- **[2026-08-08] Offline mock fallback is mandatory.** With no API key (or `FORCE_MOCK_AI=1`)
  every AI path returns a deterministic result and the app behaves identically. Reason: live
  OCR/LLM calls are the single most likely thing to fail during a judged 3-minute demo.

- **[2026-08-08] SQLite over PostgreSQL.** Zero setup, no service to start, instant reset.
  Accessed only through SQLAlchemy, so `DATABASE_URL` swaps it for Postgres unchanged.

- **[2026-08-08] Fraud graph added beyond the original plan.** Per-claim rules catch a bad
  claim but cannot see a bad *network*. `networkx` over patient/doctor/hospital/invoice nodes
  catches rings — one invoice across claims, one doctor signing implausible volume.

- **[2026-08-08] No auth libraries.** PBKDF2-HMAC (stdlib) + HMAC-signed bearer tokens
  instead of passlib/bcrypt/PyJWT. Less install surface, ~60 lines, same interface, so
  hardening later is a drop-in change. Fine for a hackathon MVP, flagged as such.

- **[2026-08-08] Duplicate detection keys on file sha256, not filenames.** A reused bill is
  caught even when renamed. Filename tags remain only for the seeded demo fixtures.

- **[2026-08-08] Vite + React SPA over Next.js.** The product is a dashboard behind a login:
  no SEO, no SSR benefit, and Next's server layer would only add build weight. Faster HMR
  and a simpler deploy story for a hackathon. (Original plan said Next.js — changed.)

- **[2026-08-08] Tailwind v4 with `@tailwindcss/vite`, hand-rolled UI primitives.**
  shadcn/ui needs an interactive CLI init; hand-writing the same primitives keeps the look
  without the setup risk.
