import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { cn, date, dateTime, inr, relative } from '../lib/format'
import { Alert, Badge, Button, Card, CardHeader, Modal, Skeleton, StatusPill, Tabs, Textarea }
  from '../components/ui'
import RiskMeter from '../components/RiskMeter'
import FlagList from '../components/FlagList'
import TimelineView from '../components/Timeline'
import { DocumentPanel, GovPanel, PolicyPanel } from '../components/panels'
import {
  IconAlert, IconArrowLeft, IconCheck, IconClock, IconRefresh, IconSparkle, IconX,
} from '../components/icons'
import type { AIReport, AuditEntry, ClaimDetail as Claim } from '../lib/types'

type Tab = 'analysis' | 'timeline' | 'sources' | 'documents' | 'audit'

export default function ClaimDetailPage() {
  const { id } = useParams<{ id: string }>()
  const claimId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()

  const [claim, setClaim] = useState<Claim | null>(null)
  const [report, setReport] = useState<AIReport | null>(null)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [tab, setTab] = useState<Tab>('analysis')
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | 'MANUAL_REVIEW' | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isReviewer = user?.role === 'REVIEWER' || user?.role === 'ADMIN'

  const load = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([api.getClaim(claimId), api.report(claimId)])
      setClaim(c); setReport(r)
      if (isReviewer) api.audit(claimId).then(setAudit).catch(() => {})
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load claim')
    } finally { setLoading(false) }
  }, [claimId, isReviewer])

  useEffect(() => { load() }, [load])

  const runAnalysis = async () => {
    setAnalyzing(true)
    try { await api.analyze(claimId); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Analysis failed') }
    finally { setAnalyzing(false) }
  }

  const submitDecision = async () => {
    if (!decision) return
    setSaving(true)
    try {
      await api.decide(claimId, decision, note)
      setDecision(null); setNote('')
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save decision') }
    finally { setSaving(false) }
  }

  if (loading) {
    return (
      <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid lg:grid-cols-3 gap-4">
          <Skeleton className="h-64 lg:col-span-2" /><Skeleton className="h-64" />
        </div>
      </div>
    )
  }

  if (error && !claim) return <div className="p-8"><Alert tone="danger">{error}</Alert></div>
  if (!claim || !report) return null

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      {/* ------------------------------------------------------------- header */}
      <Link to={isReviewer ? '/reviewer' : '/hospital'}
        className="inline-flex items-center gap-1.5 text-[13px] text-[--color-ink-faint]
          hover:text-[--color-ink-dim] transition-colors mb-4">
        <IconArrowLeft size={15} /> Back to claims
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[22px] font-semibold tracking-[-.02em]">
              Claim #{String(claim.id).padStart(4, '0')}
            </h1>
            <StatusPill value={claim.status} />
            {claim.analyzed_at && (
              <span className="text-[11.5px] text-[--color-ink-faint]">
                analysed {relative(claim.analyzed_at)}
              </span>
            )}
          </div>
          <p className="text-[13.5px] text-[--color-ink-faint] mt-1">
            {claim.patient_name} · {claim.diagnosis} · {claim.hospital_name} ·
            {' '}{date(claim.admission_date)} → {date(claim.discharge_date)}
          </p>
        </div>

        {isReviewer && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="md" onClick={runAnalysis} loading={analyzing}>
              <IconRefresh size={15} /> Re-run analysis
            </Button>
            <Button variant="success" size="md" onClick={() => setDecision('APPROVED')}>
              <IconCheck size={15} /> Approve
            </Button>
            <Button variant="warning" size="md" onClick={() => setDecision('MANUAL_REVIEW')}>
              <IconAlert size={15} /> Investigate
            </Button>
            <Button variant="danger" size="md" onClick={() => setDecision('REJECTED')}>
              <IconX size={15} /> Reject
            </Button>
          </div>
        )}
      </div>

      {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}

      {/* ---------------------------------------------------- verdict banner */}
      <Card className="mb-5 overflow-hidden">
        <div className="grid lg:grid-cols-[auto_1fr] gap-6 p-6">
          <div className="flex items-center gap-8">
            <RiskMeter score={claim.fraud_score} />
            <div className="hidden sm:block space-y-3">
              <Metric label="Claim health" value={`${claim.claim_score}/100`} />
              <Metric label="Confidence" value={`${claim.confidence}%`} />
              <Metric label="Claimed" value={inr(claim.claimed_amount)} />
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <IconSparkle size={16} className="text-[--color-accent-glow]" />
              <span className="text-[11px] uppercase tracking-[.13em] text-[--color-ink-faint]">
                AI recommendation
              </span>
              <StatusPill value={claim.recommendation} />
            </div>
            <p className="text-[13.5px] leading-relaxed text-[--color-ink-dim] whitespace-pre-line">
              {claim.reasoning}
            </p>
            <p className="text-[11.5px] text-[--color-ink-faint] mt-3 pt-3 border-t border-[--color-line-soft]">
              Recommendation produced by deterministic rules over three independent sources.
              The reviewer holds the final decision.
            </p>
          </div>
        </div>
      </Card>

      {/* --------------------------------------------------------------- tabs */}
      <Card>
        <div className="px-5">
          <Tabs<Tab> active={tab} onChange={setTab} tabs={[
            { id: 'analysis', label: 'Fraud analysis', count: report.detected_risks.length },
            { id: 'timeline', label: 'Care timeline', count: claim.timeline?.length },
            { id: 'sources', label: 'Verification sources' },
            { id: 'documents', label: 'Documents', count: claim.docs?.length },
            ...(isReviewer ? [{ id: 'audit' as Tab, label: 'Audit trail', count: audit.length }] : []),
          ]} />
        </div>

        {tab === 'analysis' && (
          <div>
            <div className="grid sm:grid-cols-3 gap-px bg-[--color-line-soft]">
              <Panel label="Policy compliance"
                tone={report.policy_compliance.compliant ? 'good' : 'bad'}
                value={report.policy_compliance.verdict} />
              <Panel label="Missing documents"
                tone={report.missing_documents.length ? 'warn' : 'good'}
                value={report.missing_documents.length
                  ? report.missing_documents.join(', ')
                  : 'All required documents present'} />
              <Panel label="Network signals"
                tone={report.network_signals.length ? 'bad' : 'good'}
                value={report.network_signals.length
                  ? `${report.network_signals.length} ring indicator(s)`
                  : 'No fraud-ring indicators'} />
            </div>
            <FlagList flags={report.detected_risks} rings={report.network_signals} />
          </div>
        )}

        {tab === 'timeline' && <TimelineView events={claim.timeline} />}

        {tab === 'sources' && (
          <div className="grid lg:grid-cols-2 gap-4 p-5">
            <GovPanel snapshot={claim.gov_snapshot} />
            <PolicyPanel snapshot={claim.policy_snapshot} policyNo={claim.policy_no} />
            <Card className="lg:col-span-2">
              <CardHeader title="Hospital submission" subtitle="What the provider asserted" />
              <div className="grid sm:grid-cols-3 gap-4 p-5">
                <Metric label="Patient" value={`${claim.patient_name} · ${claim.patient_abha}`} />
                <Metric label="Hospital" value={claim.hospital_name} />
                <Metric label="Doctor" value={`${claim.doctor_name || '—'} (${claim.doctor_license || 'no licence'})`} />
                <Metric label="Diagnosis" value={claim.diagnosis} />
                <Metric label="Procedure" value={claim.procedure || '—'} />
                <Metric label="Medicines" value={claim.medicines?.join(', ') || '—'} />
                <Metric label="Invoice reference" value={claim.invoice_hash || '—'} mono />
                <Metric label="Policy" value={claim.policy_no || '—'} mono />
                <Metric label="Claimed amount" value={inr(claim.claimed_amount)} />
              </div>
            </Card>
          </div>
        )}

        {tab === 'documents' && (
          <div className="p-5">
            <DocumentPanel claim={claim}
              canUpload={user?.role === 'HOSPITAL' || user?.role === 'ADMIN'}
              onUploaded={load} />
          </div>
        )}

        {tab === 'audit' && (
          <div className="p-5">
            {!audit.length ? (
              <p className="text-[13px] text-[--color-ink-faint]">No actions recorded yet.</p>
            ) : (
              <ol className="space-y-2">
                {audit.map((a, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-lg border border-[--color-line]
                    bg-[--color-surface-2]/50 px-3 py-2.5">
                    <IconClock size={15} className="text-[--color-ink-faint] mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{a.action.replace(/_/g, ' ')}</Badge>
                        <span className="text-[12.5px] text-[--color-ink-dim]">{a.actor}</span>
                      </div>
                      {a.detail && (
                        <p className="text-[12.5px] text-[--color-ink-faint] mt-1">{a.detail}</p>
                      )}
                    </div>
                    <span className="text-[11.5px] text-[--color-ink-faint] shrink-0">
                      {dateTime(a.at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Card>

      {/* ---------------------------------------------------- decision modal */}
      <Modal
        open={decision !== null}
        onClose={() => setDecision(null)}
        title={decision === 'APPROVED' ? 'Approve claim'
          : decision === 'REJECTED' ? 'Reject claim' : 'Send for manual investigation'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDecision(null)}>Cancel</Button>
            <Button
              variant={decision === 'APPROVED' ? 'success' : decision === 'REJECTED' ? 'danger' : 'warning'}
              loading={saving} onClick={submitDecision}>
              Confirm decision
            </Button>
          </>
        }>
        <div className="space-y-3">
          <p className="text-[13.5px] text-[--color-ink-dim]">
            The AI recommended <b>{claim.recommendation.replace('_', ' ').toLowerCase()}</b> with{' '}
            {claim.confidence}% confidence at a fraud score of {claim.fraud_score}/100.
            {decision && ` You are recording a ${decision.replace('_', ' ').toLowerCase()} decision.`}
          </p>
          {decision === 'APPROVED' && claim.fraud_score >= 60 && (
            <Alert tone="warning">
              This claim is high risk. Approving it overrides {report.detected_risks.length} unresolved
              finding(s) — your reason will be recorded in the audit trail.
            </Alert>
          )}
          <Textarea value={note} onChange={e => setNote(e.target.value)}
            placeholder="Reason for this decision (recorded in the audit trail)" />
        </div>
      </Modal>
    </div>
  )
}

function Metric({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[.11em] text-[--color-ink-faint]">{label}</div>
      <div className={cn('text-[13.5px] mt-0.5 break-words', mono && 'font-mono text-[12.5px]')}>
        {value}
      </div>
    </div>
  )
}

function Panel({ label, value, tone }: { label: string; value: string; tone: 'good' | 'warn' | 'bad' }) {
  const tones = {
    good: 'text-emerald-300', warn: 'text-amber-300', bad: 'text-red-300',
  }
  return (
    <div className="bg-[--color-surface] px-5 py-3.5">
      <div className="text-[10.5px] uppercase tracking-[.11em] text-[--color-ink-faint]">{label}</div>
      <div className={cn('text-[13px] mt-1 capitalize', tones[tone])}>{value}</div>
    </div>
  )
}
