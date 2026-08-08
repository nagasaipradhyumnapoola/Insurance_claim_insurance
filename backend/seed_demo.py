"""Reset DB, seed ground truth, then push the demo claims through the pipeline.

Run from backend/:  python seed_demo.py
Populates the reviewer dashboard with a clean claim + four fraud scenarios.
"""
import json
import os
from datetime import date

from app.db import SessionLocal
from app import models, seed, pipeline

DEMO = os.path.join(os.path.dirname(__file__), "..", "data", "seed", "demo_claims.json")


def main():
    print(seed.reset_and_seed())
    with open(DEMO, encoding="utf-8") as f:
        claims = json.load(f)

    db = SessionLocal()
    try:
        for c in claims:
            label = c.pop("_label", "")
            c["admission_date"] = date.fromisoformat(c["admission_date"])
            c["discharge_date"] = date.fromisoformat(c["discharge_date"])
            row = models.Claim(**c)
            db.add(row)
            db.commit()
            db.refresh(row)
            pipeline.analyze_claim(db, row)
            print(f"#{row.id:>2}  {row.recommendation:<14} score={row.fraud_score:>3}  {label}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
