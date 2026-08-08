"""Seed users, the mock Government Health Gateway, and insurance policies.

Ground truth lives here. The demo claims in data/seed/demo_claims.json are built to
either agree with or contradict these records, so each fraud rule fires on cue during
the demo instead of relying on chance.
"""
from datetime import date

from .db import Base, engine, SessionLocal
from . import models, security

DEMO_PASSWORD = "demo1234"


def reset_and_seed():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        pw = security.hash_password(DEMO_PASSWORD)

        # ---------------------------------------------------------- users
        db.add_all([
            models.User(email="apollo@hospital.in", password_hash=pw, name="Apollo Claims Desk",
                        role="HOSPITAL", hospital_name="Apollo Chennai"),
            models.User(email="fortis@hospital.in", password_hash=pw, name="Fortis Claims Desk",
                        role="HOSPITAL", hospital_name="Fortis Delhi"),
            models.User(email="sunrise@hospital.in", password_hash=pw, name="Sunrise Front Office",
                        role="HOSPITAL", hospital_name="Sunrise Clinic"),
            models.User(email="reviewer@starhealth.in", password_hash=pw, name="Ananya Verma",
                        role="REVIEWER", insurer="StarHealth"),
            models.User(email="admin@dinai.in", password_hash=pw, name="DINAI Admin", role="ADMIN"),
        ])

        # ---------------------------------------------- doctor registry
        db.add_all([
            models.Doctor(license_no="MCI-DL-1001", name="Asha Rao", specialty="Internal Medicine"),
            models.Doctor(license_no="MCI-DL-1002", name="Vikram Nair", specialty="Orthopedics"),
            models.Doctor(license_no="MCI-DL-1003", name="Suresh Kumar", specialty="General Medicine",
                          license_active=False),                      # revoked licence
            models.Doctor(license_no="MCI-DL-1004", name="Meera Iyer", specialty="Oncology"),
            models.Doctor(license_no="MCI-DL-1005", name="Rohit Deshmukh", specialty="Cardiology"),
        ])

        # ---------------------------------------------- hospital registry
        db.add_all([
            models.Hospital(name="Apollo Chennai", city="Chennai", registered=True, network=True),
            models.Hospital(name="Fortis Delhi", city="Delhi", registered=True, network=True),
            models.Hospital(name="AIIMS Delhi", city="Delhi", registered=True, network=True),
            models.Hospital(name="Sunrise Clinic", city="Hyderabad", registered=False, network=False),
        ])

        # ---------------------------------------------- patient registry
        db.add_all([
            models.Patient(abha_id="ABHA-11-1111-1111", name="Rahul Sharma", dob=date(1990, 5, 12),
                           gender="M", smoker=False, alcohol=True,
                           allergies=["penicillin"], conditions=["hypertension"]),
            models.Patient(abha_id="ABHA-22-2222-2222", name="Priya Menon", dob=date(1985, 8, 3),
                           gender="F", smoker=False, alcohol=False,
                           allergies=[], conditions=["osteoarthritis"]),
            models.Patient(abha_id="ABHA-33-3333-3333", name="Imran Khan", dob=date(1978, 1, 22),
                           gender="M", smoker=True, alcohol=True,
                           allergies=[], conditions=["type 2 diabetes"]),
        ])

        # ------------------------------------- government-verified visits (ground truth)
        db.add_all([
            models.GovVisit(patient_abha="ABHA-11-1111-1111", hospital_name="Apollo Chennai",
                            doctor_license="MCI-DL-1001", diagnosis="Typhoid",
                            admission_date=date(2026, 6, 5), discharge_date=date(2026, 6, 8),
                            billed_amount=65000,
                            lab_reports=["Widal test", "CBC", "Blood culture"],
                            procedures=["IV antibiotic therapy"]),
            models.GovVisit(patient_abha="ABHA-22-2222-2222", hospital_name="Fortis Delhi",
                            doctor_license="MCI-DL-1002", diagnosis="Knee Replacement",
                            admission_date=date(2026, 7, 1), discharge_date=date(2026, 7, 5),
                            billed_amount=210000,
                            lab_reports=["X-ray knee", "MRI", "Pre-op bloods"],
                            procedures=["Total knee arthroplasty"]),
            # ABHA-33 has NO recorded visit -> VISIT_NOT_FOUND fires on its claim
        ])

        # ---------------------------------------------- policies
        db.add_all([
            models.Policy(policy_no="POL-A-500", insurer="StarHealth",
                          patient_abha="ABHA-11-1111-1111",
                          start_date=date(2026, 1, 1), end_date=date(2026, 12, 31),
                          coverage_amount=100000, waiting_period_days=30,
                          covered_diseases=["typhoid", "dengue", "malaria", "hypertension"],
                          exclusions=["cosmetic surgery", "dental"],
                          network_hospitals=["Apollo Chennai", "AIIMS Delhi", "Fortis Delhi"],
                          required_documents=["bill", "prescription", "discharge_summary"],
                          raw_text=("StarHealth Individual Health Policy POL-A-500. Sum insured "
                                    "Rs 1,00,000. Waiting period 30 days from inception. Covers "
                                    "infectious diseases including typhoid, dengue and malaria, and "
                                    "pre-existing hypertension after the waiting period. Exclusions: "
                                    "cosmetic surgery, dental procedures. Network hospitals: Apollo "
                                    "Chennai, AIIMS Delhi, Fortis Delhi. Required documents: hospital "
                                    "bill, prescription, discharge summary.")),
            models.Policy(policy_no="POL-B-750", insurer="HDFC Ergo",
                          patient_abha="ABHA-22-2222-2222",
                          start_date=date(2026, 6, 15), end_date=date(2027, 6, 14),
                          coverage_amount=150000, waiting_period_days=90,
                          covered_diseases=["knee replacement", "cardiac", "cancer"],
                          exclusions=["cosmetic surgery"],
                          network_hospitals=["Fortis Delhi", "AIIMS Delhi"],
                          required_documents=["bill", "prescription", "discharge_summary", "lab_report"],
                          raw_text=("HDFC Ergo Optima Restore POL-B-750. Sum insured Rs 1,50,000. "
                                    "Waiting period 90 days for joint replacement procedures. Covers "
                                    "knee replacement, cardiac care and oncology. Exclusions: cosmetic "
                                    "surgery. Network hospitals: Fortis Delhi, AIIMS Delhi.")),
            models.Policy(policy_no="POL-C-300", insurer="StarHealth",
                          patient_abha="ABHA-33-3333-3333",
                          start_date=date(2026, 1, 1), end_date=date(2026, 12, 31),
                          coverage_amount=80000, waiting_period_days=30,
                          covered_diseases=["diabetes", "cardiac"], exclusions=[],
                          network_hospitals=["Apollo Chennai", "AIIMS Delhi"],
                          required_documents=["bill", "prescription", "discharge_summary"],
                          raw_text=("StarHealth Value Plan POL-C-300. Sum insured Rs 80,000. Covers "
                                    "diabetes management and cardiac care. Waiting period 30 days.")),
        ])

        db.commit()
        return {"status": "seeded", "users": 5, "doctors": 5, "hospitals": 4,
                "patients": 3, "gov_visits": 2, "policies": 3, "password": DEMO_PASSWORD}
    finally:
        db.close()


if __name__ == "__main__":
    print(reset_and_seed())
