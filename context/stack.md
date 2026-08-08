# Stack

## Backend
- Python 3.13 (venv at `backend/.venv` — system default is 3.14, too new for pinned wheels)
- FastAPI 0.115 + Uvicorn
- SQLAlchemy 2.0 (declarative, typed `Mapped[]`)
- SQLite (`backend/dinai.db`) — Postgres-swappable via `DATABASE_URL`
- Pydantic v2 + pydantic-settings
- networkx (fraud ring graph)
- pypdf (PDF text extraction + tamper markers)
- google-generativeai (Gemini) — optional, offline fallback built in
- Auth: stdlib PBKDF2-HMAC + HMAC bearer tokens (no passlib/PyJWT)

## Frontend
- Vite + React 18 + TypeScript
- Tailwind CSS v4 (`@tailwindcss/vite`)
- react-router-dom
- Hand-rolled UI primitives (shadcn-style, no CLI init)
- recharts (dashboard charts)

## Ports
- Backend: `http://localhost:8000` (docs at `/docs`)
- Frontend: `http://localhost:5173`

## Env vars (`backend/.env`, see `.env.example`)
| Var | Default | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | empty | absent = deterministic offline mode |
| `GEMINI_MODEL` | `gemini-2.0-flash` | text/reasoning model |
| `GEMINI_VISION_MODEL` | `gemini-2.0-flash` | document extraction model |
| `DATABASE_URL` | `sqlite:///./dinai.db` | swap for Postgres |
| `FORCE_MOCK_AI` | `0` | `1` forces offline mode even with a key — use for judged demos |
| `SECRET_KEY` | dev value | token signing; change in production |

## Demo accounts (password `demo1234` for all)
| Email | Role | Scope |
|---|---|---|
| `apollo@hospital.in` | HOSPITAL | Apollo Chennai |
| `fortis@hospital.in` | HOSPITAL | Fortis Delhi |
| `sunrise@hospital.in` | HOSPITAL | Sunrise Clinic (unregistered provider) |
| `reviewer@starhealth.in` | REVIEWER | all claims |
| `admin@dinai.in` | ADMIN | all + reseed |
