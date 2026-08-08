from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import Base, engine, SessionLocal
from .config import settings
from . import seed, models
from .routers import auth, claims, government, policy


def _needs_seed() -> bool:
    db = SessionLocal()
    try:
        return db.query(models.User).count() == 0
    except Exception:
        return True
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if _needs_seed():
        seed.reset_and_seed()
    yield


app = FastAPI(
    title="DINAI — Digital Insurance Network AI",
    description=("Cross-verifies hospital submissions against government health records and "
                 "insurance policy terms, scores fraud deterministically, and returns an "
                 "explainable recommendation. The human reviewer always decides."),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173",
                   "http://localhost:4173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(claims.router)
app.include_router(government.router)
app.include_router(policy.router)


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "app": "DINAI", "version": "1.0.0",
            "ai_mode": "live" if settings.use_live_ai else "deterministic-offline"}


@app.post("/admin/reseed", tags=["system"])
def reseed():
    """Reset every table and reload the demo ground truth. Used between demo runs."""
    return seed.reset_and_seed()
