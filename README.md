# DINAI — Digital Insurance Network AI

DINAI is a healthcare insurance claim review prototype that helps reviewers identify incomplete claims, inconsistent records and possible fraud before approving a payment.

Instead of relying on one uploaded document, it compares hospital submissions with insurance policy terms and simulated government health records. The system explains its findings so a human reviewer can make the final decision.

## What it does

- Lets hospitals submit claims, upload documents and track their status.
- Checks submitted information against policy terms and simulated registries.
- Flags duplicate documents, suspicious inconsistencies and potential fraud networks.
- Gives reviewers evidence-backed recommendations and an audit trail.

**Status:** Hackathon prototype for demonstration. Government records and registry integrations are simulated; this is not a production insurance service.

## Run locally

Requires Python 3.13 and Node.js/npm.

Start the backend from one terminal:

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

The backend seeds demonstration data on first startup. It can run without a Gemini API key; optional settings are documented in [backend/.env.example](backend/.env.example).

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API documentation is at http://localhost:8000/docs.

## Built with

React, TypeScript, FastAPI, SQLite, SQLAlchemy and optional Gemini integration.

See [context/project.md](context/project.md) for project scope, [context/stack.md](context/stack.md) for configuration and demo accounts, and [context/progress.md](context/progress.md) for development status.
