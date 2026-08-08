import { useState } from 'react'
import { api } from '../lib/api'
import { bytes, cn, date, dateTime, humanCode, inr } from '../lib/format'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Input, Spinner } from './ui'
import { IconDoc, IconGov, IconPolicy, IconSparkle, IconUpload } from './icons'
import type { ClaimDetail, GovSnapshot, PolicySnapshot } from '../lib/types'

/* ------------------------------------------------- Government verification */
export function GovPanel({ snapshot, onFetch, loading }: {
  snapshot: GovSnapshot; onFetch?: () => void; loading?: boolean
}) {
  const p = snapshot?.patient
  return (
    <Card>
      <CardHeader
        icon={<IconGov />}
        title="Government Health Record"
        subtitle="Mock ABDM / ABHA — consent-gated national health record"
        action={onFetch && (
          <Button size="sm" variant="outline" onClick={onFetch} loading={loading}>
            Fetch records
          </Button>
        )}
      />
      <div className="p-5 space-y-4">
        {!p ? (
          <Alert tone="danger">
            No ABHA record exists for this patient. The claimed identity cannot be verified
            against the national registry.
          </Alert>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[15px] font-medium">{p.name}</div>
                <div className="text-[12px] font-mono text-[--color-ink-faint]">{p.abha_id}</div>
              </div>
              <Badge tone="success">Consent granted</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Fact label="Gender" value={p.gender || '—'} />
              <Fact label="Lifestyle" value={
                [p.smoker && 'Smoker', p.alcohol && 'Alcohol'].filter(Boolean).join(', ') || 'None recorded'
              } />
              <Fact label="Known conditions" value={p.conditions?.join(', ') || 'None'} />
              <Fact label="Allergies" value={p.allergies?.join(', ') || 'None'} />
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-[.12em] text-[--color-ink-faint] mb-2">
                Recorded hospital visits ({snapshot.visits?.length ?? 0})
              </div>
              {!snapshot.visits?.length ? (
                <Alert tone="warning">
                  No hospital visit is on record for this patient. A claim without a matching
                  government-recorded admission cannot be substantiated.
                </Alert>
              ) : (
                <div className="space-y-2">
                  {snapshot.visits.map((v, i) => (
                    <div key={i} className="rounded-lg border border-[--color-line]
                      bg-[--color-surface-2]/60 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[13.5px] font-medium">{v.diagnosis}</span>
                        <span className="text-[13px] tabular-nums text-emerald-300">
                          {inr(v.billed_amount)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[--color-ink-faint] mt-1">
                        {v.hospital} · {date(v.admission)} → {date(v.discharge)} · Dr {v.doctor_license}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[.1em] text-[--color-ink-faint]">{label}</div>
      <div className="text-[13px] mt-0.5">{value}</div>
    </div>
  )
}

/* ----------------------------------------------------------- Policy panel */
export function PolicyPanel({ snapshot, policyNo }: {
  snapshot: PolicySnapshot; policyNo: string
}) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [asking, setAsking] = useState(false)
  const terms = snapshot?.terms

  const ask = async () => {
    if (!question.trim() || !policyNo) return
    setAsking(true)
    try {
      const res = await api.askPolicy(policyNo, question)
      setAnswer(res.answer)
    } catch (e) {
      setAnswer(e instanceof Error ? e.message : 'Could not answer')
    } finally { setAsking(false) }
  }

  return (
    <Card>
      <CardHeader icon={<IconPolicy />} title="Policy Intelligence"
        subtitle={snapshot?.policy_no
          ? `${snapshot.insurer} · ${snapshot.policy_no}`
          : 'No policy linked to this claim'} />

      <div className="p-5 space-y-4">
        {!terms ? (
          <Alert tone="warning">
            No policy is linked to this claim, so coverage cannot be verified.
          </Alert>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Fact label="Sum insured" value={inr(terms.coverage_amount)} />
              <Fact label="Waiting period" value={`${terms.waiting_period_days} days`} />
              <Fact label="Valid from" value={date(snapshot.start_date)} />
              <Fact label="Valid to" value={date(snapshot.end_date)} />
            </div>

            <TermChips label="Covered conditions" items={terms.covered_diseases} tone="success" />
            <TermChips label="Exclusions" items={terms.exclusions} tone="danger" />
            <TermChips label="Network hospitals" items={terms.network_hospitals} tone="neutral" />

            <div className="pt-2 border-t border-[--color-line-soft]">
              <div className="text-[11px] uppercase tracking-[.12em] text-[--color-ink-faint] mb-2">
                Ask the policy
              </div>
              <div className="flex gap-2">
                <Input value={question} onChange={e => setQuestion(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && ask()}
                  placeholder="Is knee replacement covered?" />
                <Button size="md" onClick={ask} loading={asking}>Ask</Button>
              </div>
              {answer && (
                <div className="mt-2.5 flex gap-2 rounded-lg bg-blue-500/[.07]
                  border border-blue-500/20 px-3 py-2.5">
                  <IconSparkle size={15} className="text-blue-300 shrink-0 mt-0.5" />
                  <p className="text-[13px] text-blue-100 leading-relaxed">{answer}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  )
}

function TermChips({ label, items, tone }: {
  label: string; items?: string[]; tone: 'success' | 'danger' | 'neutral'
}) {
  if (!items?.length) return null
  const tones = {
    success: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
    danger: 'bg-red-500/10 text-red-300 border-red-500/20',
    neutral: 'bg-white/[.05] text-[--color-ink-dim] border-white/10',
  }
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[.1em] text-[--color-ink-faint] mb-1.5">
        {label}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it, i) => (
          <span key={i} className={cn('rounded-md border px-2 py-0.5 text-[11.5px] capitalize', tones[tone])}>
            {it}
          </span>
        ))}
      </div>
    </div>
  )
}

/* --------------------------------------------------------- Document panel */
const DOC_TYPES = [
  'bill', 'prescription', 'discharge_summary', 'lab_report', 'admission_form', 'doctor_note',
]

export function DocumentPanel({ claim, canUpload, onUploaded }: {
  claim: ClaimDetail; canUpload: boolean; onUploaded: () => void
}) {
  const [docType, setDocType] = useState('bill')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const upload = async (file: File) => {
    setBusy(true); setError('')
    try {
      await api.uploadDocument(claim.id, docType, file)
      onUploaded()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally { setBusy(false) }
  }

  return (
    <Card>
      <CardHeader icon={<IconDoc />} title="Documents"
        subtitle={`${claim.docs?.length ?? 0} uploaded · integrity checked on arrival`} />

      <div className="p-5 space-y-4">
        {canUpload && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {DOC_TYPES.map(t => (
                <button key={t} onClick={() => setDocType(t)}
                  className={cn('rounded-md border px-2.5 py-1 text-[11.5px] capitalize transition-colors',
                    docType === t
                      ? 'bg-blue-500/15 text-blue-200 border-blue-500/30'
                      : 'border-[--color-line] text-[--color-ink-faint] hover:text-[--color-ink-dim]')}>
                  {t.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <label className={cn(
              'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed',
              'border-[--color-line] bg-[--color-surface-2]/40 py-6 cursor-pointer',
              'hover:border-[--color-accent] hover:bg-blue-500/[.04] transition-all',
              busy && 'pointer-events-none opacity-60')}>
              {busy ? <Spinner className="text-[--color-accent]" /> : <IconUpload size={20} className="text-[--color-ink-faint]" />}
              <span className="text-[13px] text-[--color-ink-dim]">
                {busy ? 'Analysing…' : <>Drop or select a <b className="capitalize">{docType.replace(/_/g, ' ')}</b></>}
              </span>
              <span className="text-[11px] text-[--color-ink-faint]">PDF, PNG or JPG</span>
              <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg"
                onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
            </label>
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}

        {!claim.docs?.length ? (
          <EmptyState icon={<IconDoc size={24} />} title="No documents uploaded" />
        ) : (
          <div className="space-y-2">
            {claim.docs.map(d => {
              const bad = (d.integrity_flags ?? []).filter(f => f.severity === 'HIGH')
              return (
                <div key={d.id} className={cn('rounded-lg border px-3 py-2.5',
                  bad.length ? 'border-red-500/25 bg-red-500/[.05]' : 'border-[--color-line] bg-[--color-surface-2]/50')}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate">{d.filename}</div>
                      <div className="text-[11.5px] text-[--color-ink-faint] mt-0.5">
                        {d.doc_type.replace(/_/g, ' ')} · {bytes(d.size_bytes)} · {dateTime(d.uploaded_at)}
                      </div>
                    </div>
                    <a href={api.documentUrl(claim.id, d.id)} target="_blank" rel="noreferrer"
                      className="text-[12px] text-[--color-accent-glow] hover:underline shrink-0">
                      Open
                    </a>
                  </div>
                  <div className="text-[10.5px] font-mono text-[--color-ink-faint] mt-1 truncate">
                    sha256 {d.sha256.slice(0, 32)}…
                  </div>
                  {(d.integrity_flags ?? []).map((f, i) => (
                    <div key={i} className="mt-1.5 text-[12px] text-red-300">
                      ⚠ {humanCode(f.code)} — {f.message}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        )}

        {claim.missing_documents?.length > 0 && (
          <Alert tone="warning">
            <b>Missing:</b> {claim.missing_documents.join(', ')} — required by the policy terms.
          </Alert>
        )}
      </div>
    </Card>
  )
}
