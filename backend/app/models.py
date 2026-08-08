"""SQLAlchemy models.

Three data domains, deliberately kept separate so each can later be swapped for a real
external system without touching the others:
  1. Government Health Gateway (mock ABDM/ABHA)  -> Doctor, Hospital, Patient, GovVisit
  2. Insurance                                    -> Policy
  3. Claim processing                             -> Claim, Document, User
"""
from datetime import datetime, date

from sqlalchemy import String, Integer, Float, Date, DateTime, Boolean, JSON, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


# ---------------------------------------------------------------- identity
class User(Base):
    """Three roles: HOSPITAL (submits), REVIEWER (decides), ADMIN (ops).

    `hospital_name` scopes a HOSPITAL user to its own claims — a hospital must never
    see another hospital's submissions.
    """
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String, default="")
    role: Mapped[str] = mapped_column(String, default="HOSPITAL")  # HOSPITAL | REVIEWER | ADMIN
    hospital_name: Mapped[str] = mapped_column(String, default="")
    insurer: Mapped[str] = mapped_column(String, default="")


# ---------------------------------------- Government Health Gateway (mock ABDM/ABHA)
class Doctor(Base):
    __tablename__ = "doctors"
    id: Mapped[int] = mapped_column(primary_key=True)
    license_no: Mapped[str] = mapped_column(String, unique=True, index=True)
    name: Mapped[str] = mapped_column(String)
    specialty: Mapped[str] = mapped_column(String, default="")
    license_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Hospital(Base):
    __tablename__ = "hospitals"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String, index=True)
    city: Mapped[str] = mapped_column(String, default="")
    registered: Mapped[bool] = mapped_column(Boolean, default=True)
    network: Mapped[bool] = mapped_column(Boolean, default=True)  # in insurer network


class Patient(Base):
    __tablename__ = "patients"
    id: Mapped[int] = mapped_column(primary_key=True)
    abha_id: Mapped[str] = mapped_column(String, unique=True, index=True)
    name: Mapped[str] = mapped_column(String)
    dob: Mapped[date] = mapped_column(Date)
    gender: Mapped[str] = mapped_column(String, default="")
    smoker: Mapped[bool] = mapped_column(Boolean, default=False)
    alcohol: Mapped[bool] = mapped_column(Boolean, default=False)
    allergies: Mapped[list] = mapped_column(JSON, default=list)
    conditions: Mapped[list] = mapped_column(JSON, default=list)


class GovVisit(Base):
    """A hospital visit on record with the government gateway = ground truth."""
    __tablename__ = "gov_visits"
    id: Mapped[int] = mapped_column(primary_key=True)
    patient_abha: Mapped[str] = mapped_column(String, index=True)
    hospital_name: Mapped[str] = mapped_column(String)
    doctor_license: Mapped[str] = mapped_column(String)
    diagnosis: Mapped[str] = mapped_column(String)
    admission_date: Mapped[date] = mapped_column(Date)
    discharge_date: Mapped[date] = mapped_column(Date)
    billed_amount: Mapped[float] = mapped_column(Float, default=0.0)
    lab_reports: Mapped[list] = mapped_column(JSON, default=list)
    procedures: Mapped[list] = mapped_column(JSON, default=list)


# ---------------------------------------------------------------- insurance
class Policy(Base):
    __tablename__ = "policies"
    id: Mapped[int] = mapped_column(primary_key=True)
    policy_no: Mapped[str] = mapped_column(String, unique=True, index=True)
    insurer: Mapped[str] = mapped_column(String)
    patient_abha: Mapped[str] = mapped_column(String, index=True)
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    coverage_amount: Mapped[float] = mapped_column(Float)
    waiting_period_days: Mapped[int] = mapped_column(Integer, default=0)
    covered_diseases: Mapped[list] = mapped_column(JSON, default=list)
    exclusions: Mapped[list] = mapped_column(JSON, default=list)
    network_hospitals: Mapped[list] = mapped_column(JSON, default=list)
    required_documents: Mapped[list] = mapped_column(JSON, default=list)
    raw_text: Mapped[str] = mapped_column(Text, default="")


# ---------------------------------------------------------------- claims
class Claim(Base):
    __tablename__ = "claims"
    id: Mapped[int] = mapped_column(primary_key=True)
    patient_abha: Mapped[str] = mapped_column(String, index=True)
    patient_name: Mapped[str] = mapped_column(String, default="")
    hospital_name: Mapped[str] = mapped_column(String, index=True)
    doctor_license: Mapped[str] = mapped_column(String, default="")
    doctor_name: Mapped[str] = mapped_column(String, default="")
    diagnosis: Mapped[str] = mapped_column(String)
    procedure: Mapped[str] = mapped_column(String, default="")
    admission_date: Mapped[date] = mapped_column(Date)
    discharge_date: Mapped[date] = mapped_column(Date)
    claimed_amount: Mapped[float] = mapped_column(Float)
    medicines: Mapped[list] = mapped_column(JSON, default=list)
    invoice_hash: Mapped[str] = mapped_column(String, default="", index=True)
    policy_no: Mapped[str] = mapped_column(String, default="")
    documents: Mapped[list] = mapped_column(JSON, default=list)   # legacy tag list (demo seed)

    submitted_by: Mapped[int] = mapped_column(Integer, default=0)

    # analysis output
    fraud_score: Mapped[int] = mapped_column(Integer, default=0)
    fraud_flags: Mapped[list] = mapped_column(JSON, default=list)
    missing_documents: Mapped[list] = mapped_column(JSON, default=list)
    timeline: Mapped[list] = mapped_column(JSON, default=list)
    gov_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    policy_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    recommendation: Mapped[str] = mapped_column(String, default="PENDING")
    reasoning: Mapped[str] = mapped_column(Text, default="")
    confidence: Mapped[int] = mapped_column(Integer, default=0)
    claim_score: Mapped[int] = mapped_column(Integer, default=0)   # 0-100 overall health
    analyzed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # human decision — always final authority
    status: Mapped[str] = mapped_column(String, default="PENDING")
    decided_by: Mapped[int] = mapped_column(Integer, default=0)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    decision_note: Mapped[str] = mapped_column(Text, default="")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    docs: Mapped[list["Document"]] = relationship(back_populates="claim", cascade="all, delete-orphan")


class Document(Base):
    """Uploaded claim document. `sha256` is the backbone of duplicate detection —
    the identical file resubmitted under any claim is caught immediately."""
    __tablename__ = "documents"
    id: Mapped[int] = mapped_column(primary_key=True)
    claim_id: Mapped[int] = mapped_column(ForeignKey("claims.id"), index=True)
    doc_type: Mapped[str] = mapped_column(String)   # bill | prescription | discharge_summary | lab_report | admission_form | policy
    filename: Mapped[str] = mapped_column(String)
    stored_path: Mapped[str] = mapped_column(String)
    content_type: Mapped[str] = mapped_column(String, default="")
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    sha256: Mapped[str] = mapped_column(String, index=True)
    integrity_flags: Mapped[list] = mapped_column(JSON, default=list)
    extracted: Mapped[dict] = mapped_column(JSON, default=dict)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    claim: Mapped["Claim"] = relationship(back_populates="docs")


class AuditLog(Base):
    """Immutable trail — who did what to which claim. Required for insurer adoption."""
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    claim_id: Mapped[int] = mapped_column(Integer, index=True, default=0)
    actor: Mapped[str] = mapped_column(String, default="")
    action: Mapped[str] = mapped_column(String)
    detail: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
