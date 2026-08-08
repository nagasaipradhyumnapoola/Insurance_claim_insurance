export type Role = 'HOSPITAL' | 'REVIEWER' | 'ADMIN'
export type Severity = 'HIGH' | 'MEDIUM' | 'LOW'
export type Recommendation = 'APPROVE' | 'REJECT' | 'MANUAL_REVIEW' | 'PENDING'
export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'MANUAL_REVIEW'

export interface User {
  id: number
  email: string
  name: string
  role: Role
  hospital_name: string
  insurer: string
}

export interface Flag {
  code: string
  severity: Severity
  message: string
  evidence?: string
}

export interface RingFinding {
  code: string
  severity: Severity
  entity: string
  message: string
}

export interface TimelineEvent {
  date: string | null
  title: string
  kind: string
  source: 'hospital' | 'government' | 'document'
  detail: string
  conflict: boolean
}

export interface ClaimSummary {
  id: number
  patient_abha: string
  patient_name: string
  hospital_name: string
  diagnosis: string
  claimed_amount: number
  admission_date: string
  discharge_date: string
  fraud_score: number
  claim_score: number
  recommendation: Recommendation
  confidence: number
  status: ClaimStatus
  created_at: string
}

export interface ClaimDocument {
  id: number
  doc_type: string
  filename: string
  content_type: string
  size_bytes: number
  sha256: string
  integrity_flags: Flag[]
  extracted: Record<string, unknown>
  uploaded_at: string
}

export interface GovSnapshot {
  consent: string
  patient: {
    abha_id: string
    name: string
    gender: string
    smoker: boolean
    alcohol: boolean
    allergies: string[]
    conditions: string[]
  } | null
  visits: {
    hospital: string
    diagnosis: string
    admission: string
    discharge: string
    billed_amount: number
    doctor_license: string
  }[]
}

export interface PolicyTerms {
  coverage_amount: number
  waiting_period_days: number
  covered_diseases: string[]
  exclusions: string[]
  network_hospitals: string[]
  required_documents: string[]
}

export interface PolicySnapshot {
  policy_no?: string
  insurer?: string
  start_date?: string
  end_date?: string
  terms?: PolicyTerms
}

export interface ClaimDetail extends ClaimSummary {
  doctor_license: string
  doctor_name: string
  procedure: string
  medicines: string[]
  invoice_hash: string
  policy_no: string
  fraud_flags: Flag[]
  missing_documents: string[]
  timeline: TimelineEvent[]
  gov_snapshot: GovSnapshot
  policy_snapshot: PolicySnapshot
  reasoning: string
  decision_note: string
  analyzed_at: string | null
  docs: ClaimDocument[]
}

export interface AIReport {
  claim_score: number
  fraud_score: number
  risk_band: Severity
  policy_compliance: { compliant: boolean; issues: Flag[]; verdict: string }
  missing_documents: string[]
  detected_risks: Flag[]
  network_signals: RingFinding[]
  reasoning: string
  confidence: number
  recommendation: Recommendation
  analyzed_at: string | null
}

export interface Stats {
  total_claims: number
  pending: number
  approved: number
  rejected: number
  high_risk: number
  fraud_exposure_prevented: number
  avg_fraud_score: number
  claim_value: number
}

export interface AuditEntry {
  actor: string
  action: string
  detail: string
  at: string
}
