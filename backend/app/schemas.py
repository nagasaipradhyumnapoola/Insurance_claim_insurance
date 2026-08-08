from datetime import date, datetime

from pydantic import BaseModel, Field


# ---------------------------------------------------------------- auth
class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    role: str
    hospital_name: str = ""
    insurer: str = ""

    class Config:
        from_attributes = True


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------------------------------------------------------- claims
class ClaimIn(BaseModel):
    patient_abha: str
    patient_name: str = ""
    hospital_name: str = ""          # forced to the caller's hospital for HOSPITAL users
    doctor_license: str = ""
    doctor_name: str = ""
    diagnosis: str
    procedure: str = ""
    admission_date: date
    discharge_date: date
    claimed_amount: float
    medicines: list[str] = []
    invoice_hash: str = ""
    policy_no: str = ""
    documents: list[str] = []


class ClaimSummary(BaseModel):
    """Row shape for dashboard lists — small on purpose."""
    id: int
    patient_abha: str
    patient_name: str
    hospital_name: str
    diagnosis: str
    claimed_amount: float
    admission_date: date
    discharge_date: date
    fraud_score: int
    claim_score: int
    recommendation: str
    confidence: int
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class DocumentOut(BaseModel):
    id: int
    doc_type: str
    filename: str
    content_type: str
    size_bytes: int
    sha256: str
    integrity_flags: list
    extracted: dict
    uploaded_at: datetime

    class Config:
        from_attributes = True


class ClaimDetail(ClaimSummary):
    doctor_license: str
    doctor_name: str
    procedure: str
    medicines: list
    invoice_hash: str
    policy_no: str
    fraud_flags: list
    missing_documents: list
    timeline: list
    gov_snapshot: dict
    policy_snapshot: dict
    reasoning: str
    decision_note: str
    analyzed_at: datetime | None = None
    docs: list[DocumentOut] = []

    class Config:
        from_attributes = True


class DecisionUpdate(BaseModel):
    status: str = Field(description="APPROVED | REJECTED | MANUAL_REVIEW")
    note: str = ""


# ---------------------------------------------------------------- policy
class PolicyIn(BaseModel):
    policy_no: str
    insurer: str
    patient_abha: str
    start_date: date
    end_date: date
    coverage_amount: float
    waiting_period_days: int = 0
    covered_diseases: list[str] = []
    exclusions: list[str] = []
    network_hospitals: list[str] = []
    required_documents: list[str] = []
    raw_text: str = ""


class PolicyAsk(BaseModel):
    policy_no: str
    question: str
