import type {
  AIReport, AuditEntry, ClaimDetail, ClaimDocument, ClaimSummary, Stats, User,
} from './types'

const BASE = '/api'
const TOKEN_KEY = 'dinai.token'

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const t = token.get()
  if (t) headers.set('Authorization', `Bearer ${t}`)
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(BASE + path, { ...init, headers })

  if (res.status === 401) {
    token.clear()
    if (!location.pathname.startsWith('/login')) location.href = '/login'
    throw new ApiError(401, 'Session expired — please sign in again')
  }
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status, detail)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

const json = (body: unknown) => ({ body: JSON.stringify(body) })

export const api = {
  // ---- auth
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST', ...json({ email, password }),
    }),
  me: () => request<User>('/auth/me'),

  // ---- claims
  listClaims: (params: { status?: string; risk?: string } = {}) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => Boolean(v)) as [string, string][],
    ).toString()
    return request<ClaimSummary[]>(`/claims${q ? `?${q}` : ''}`)
  },
  getClaim: (id: number) => request<ClaimDetail>(`/claims/${id}`),
  submitClaim: (payload: Record<string, unknown>) =>
    request<ClaimDetail>('/claims', { method: 'POST', ...json(payload) }),
  analyze: (id: number) => request<ClaimDetail>(`/claims/${id}/analyze`, { method: 'POST' }),
  report: (id: number) => request<AIReport>(`/claims/${id}/report`),
  audit: (id: number) => request<AuditEntry[]>(`/claims/${id}/audit`),
  decide: (id: number, status: string, note = '') =>
    request<ClaimDetail>(`/claims/${id}/decision`, { method: 'POST', ...json({ status, note }) }),
  stats: () => request<Stats>('/claims/stats'),
  graph: () => request<{
    nodes: { id: string; type: string; label: string; fraud_score: number }[]
    edges: { source: string; target: string }[]
    rings: { code: string; severity: string; entity: string; message: string }[]
  }>('/claims/graph'),

  uploadDocument: (claimId: number, docType: string, file: File) => {
    const fd = new FormData()
    fd.append('doc_type', docType)
    fd.append('file', file)
    return request<ClaimDocument>(`/claims/${claimId}/documents`, { method: 'POST', body: fd })
  },
  documentUrl: (claimId: number, docId: number) =>
    `${BASE}/claims/${claimId}/documents/${docId}/file`,

  // ---- government gateway (mock ABDM/ABHA)
  consent: (abha: string) => request<ClaimDetail['gov_snapshot']>(`/government/consent/${abha}`),
  verifyDoctor: (license: string) =>
    request<{ license_no: string; name: string; specialty: string; active: boolean }>(
      `/government/doctor/${license}`),
  hospitals: () => request<{ name: string; city: string; registered: boolean; network: boolean }[]>(
    '/government/hospitals'),
  doctors: () => request<{ license_no: string; name: string; specialty: string; active: boolean }[]>(
    '/government/doctors'),
  patients: () => request<{ abha_id: string; name: string; gender: string; dob: string }[]>(
    '/government/patients'),

  // ---- policy
  listPolicies: () => request<{
    policy_no: string; insurer: string; patient_abha: string
    coverage_amount: number; start_date: string; end_date: string
  }[]>('/policy'),
  getPolicy: (no: string) => request<{
    policy_no: string; insurer: string; patient_abha: string
    start_date: string; end_date: string; terms: Record<string, never>; raw_text: string
  }>(`/policy/${no}`),
  askPolicy: (policy_no: string, question: string) =>
    request<{ answer: string }>('/policy/ask', { method: 'POST', ...json({ policy_no, question }) }),
  uploadPolicy: (policyNo: string, insurer: string, abha: string, file: File) => {
    const fd = new FormData()
    fd.append('policy_no', policyNo)
    fd.append('insurer', insurer)
    fd.append('patient_abha', abha)
    fd.append('file', file)
    return request<{ policy_no: string; terms: Record<string, never>; chars_extracted: number }>(
      '/policy/upload', { method: 'POST', body: fd })
  },

  // ---- system
  health: () => request<{ status: string; ai_mode: string; version: string }>('/health'),
}
