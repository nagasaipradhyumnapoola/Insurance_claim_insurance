import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { date, inr } from '../lib/format'
import { PageHeader } from '../components/Layout'
import { PolicyPanel } from '../components/panels'
import { Alert, Button, Card, CardHeader, Field, Input, Skeleton, Spinner } from '../components/ui'
import { IconPolicy, IconUpload } from '../components/icons'

interface PolicyRow {
  policy_no: string; insurer: string; patient_abha: string
  coverage_amount: number; start_date: string; end_date: string
}

export default function Policies() {
  const [rows, setRows] = useState<PolicyRow[]>([])
  const [selected, setSelected] = useState<string>('')
  const [detail, setDetail] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const [policyNo, setPolicyNo] = useState('')
  const [insurer, setInsurer] = useState('')
  const [abha, setAbha] = useState('')
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')

  const load = () => api.listPolicies().then(r => {
    setRows(r)
    if (!selected && r.length) setSelected(r[0].policy_no)
  }).finally(() => setLoading(false))

  useEffect(() => { load() }, [])
  useEffect(() => {
    if (!selected) return
    api.getPolicy(selected).then(p => setDetail({
      policy_no: p.policy_no, insurer: p.insurer,
      start_date: p.start_date, end_date: p.end_date, terms: p.terms,
    })).catch(() => setDetail(null))
  }, [selected])

  const upload = async (file: File) => {
    if (!policyNo.trim()) { setMessage('Enter a policy number first.'); return }
    setUploading(true); setMessage('')
    try {
      const res = await api.uploadPolicy(policyNo.trim(), insurer.trim() || 'Unknown', abha.trim(), file)
      setMessage(`Extracted ${res.chars_extracted} characters and structured the policy terms.`)
      await load()
      setSelected(res.policy_no)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Upload failed')
    } finally { setUploading(false) }
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="Policies"
        subtitle="A policy is only useful to a machine once its terms are structured. Upload a document and the engine extracts coverage, waiting period, exclusions and network."
      />

      <div className="grid lg:grid-cols-[380px_1fr] gap-4">
        <div className="space-y-4">
          <Card>
            <CardHeader icon={<IconUpload />} title="Ingest a policy"
              subtitle="PDF or plain text" />
            <div className="p-5 space-y-3">
              <Field label="Policy number"><Input value={policyNo}
                onChange={e => setPolicyNo(e.target.value)} placeholder="POL-D-900" /></Field>
              <Field label="Insurer"><Input value={insurer}
                onChange={e => setInsurer(e.target.value)} placeholder="StarHealth" /></Field>
              <Field label="Patient ABHA" hint="Optional — links the policy to a patient">
                <Input value={abha} onChange={e => setAbha(e.target.value)}
                  placeholder="ABHA-11-1111-1111" />
              </Field>

              <label className="flex flex-col items-center justify-center gap-2 rounded-xl
                border border-dashed border-[--color-line] bg-[--color-surface-2]/40 py-6
                cursor-pointer hover:border-[--color-accent] hover:bg-blue-500/[.04] transition-all">
                {uploading ? <Spinner className="text-[--color-accent]" />
                  : <IconUpload size={20} className="text-[--color-ink-faint]" />}
                <span className="text-[13px] text-[--color-ink-dim]">
                  {uploading ? 'Extracting terms…' : 'Select the policy document'}
                </span>
                <input type="file" className="hidden" accept=".pdf,.txt"
                  onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
              </label>

              {message && <Alert tone="accent">{message}</Alert>}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<IconPolicy />} title="All policies" subtitle={`${rows.length} on file`} />
            {loading ? (
              <div className="p-5 space-y-2">{Array.from({ length: 3 }).map((_, i) =>
                <Skeleton key={i} className="h-14" />)}</div>
            ) : (
              <div className="divide-y divide-[--color-line-soft]">
                {rows.map(p => (
                  <button key={p.policy_no} onClick={() => setSelected(p.policy_no)}
                    className={`w-full text-left px-5 py-3 transition-colors ${
                      selected === p.policy_no ? 'bg-blue-500/[.08]' : 'hover:bg-white/[.025]'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13.5px] font-medium">{p.policy_no}</span>
                      <span className="text-[12.5px] tabular-nums text-[--color-ink-dim]">
                        {inr(p.coverage_amount, true)}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[--color-ink-faint] mt-0.5">
                      {p.insurer} · {date(p.start_date)} → {date(p.end_date)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div>
          {detail
            ? <PolicyPanel snapshot={detail} policyNo={detail.policy_no} />
            : <Card><div className="p-8 text-center text-[13px] text-[--color-ink-faint]">
                Select a policy to inspect its structured terms.
              </div></Card>}
        </div>
      </div>
    </div>
  )
}
