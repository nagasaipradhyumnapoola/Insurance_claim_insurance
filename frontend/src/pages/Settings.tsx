import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PageHeader } from '../components/Layout'
import { Alert, Badge, Card, CardHeader } from '../components/ui'
import { IconSettings, IconShield, IconUser } from '../components/icons'

const RULES = [
  ['Identity', 'Patient not found, name mismatch, no recorded visit'],
  ['Timeline', 'Invalid dates, hospital/government date mismatch, inflated length of stay'],
  ['Billing', 'Bill inflation against the recorded amount, peer-average outliers'],
  ['Provider', 'Unknown or revoked doctor licence, doctor/hospital/diagnosis mismatch'],
  ['Policy', 'Not covered, exclusion, inactive policy, waiting period, coverage exceeded, out of network'],
  ['Duplication', 'Reused invoice, byte-identical documents, repeat claims in a 90-day window'],
  ['Documents', 'Edited PDFs, retained revisions, editor traces, missing pages or signatures'],
  ['Clinical', 'Treatment inconsistent with the claimed diagnosis'],
  ['Network', 'Shared invoices, doctor volume anomalies, high-risk hospital clusters'],
]

export default function Settings() {
  const { user } = useAuth()
  const [health, setHealth] = useState<{ status: string; ai_mode: string; version: string } | null>(null)

  useEffect(() => { api.health().then(setHealth).catch(() => {}) }, [])

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <PageHeader title="Settings" subtitle="Account, system state and the rules that drive every decision." />

      <div className="space-y-4">
        <Card>
          <CardHeader icon={<IconUser />} title="Account" />
          <div className="grid sm:grid-cols-2 gap-4 p-5">
            <Row label="Name" value={user?.name ?? '—'} />
            <Row label="Email" value={user?.email ?? '—'} />
            <Row label="Role" value={user?.role ?? '—'} />
            <Row label="Organisation"
              value={user?.hospital_name || user?.insurer || 'DINAI platform'} />
          </div>
        </Card>

        <Card>
          <CardHeader icon={<IconSettings />} title="System" />
          <div className="grid sm:grid-cols-3 gap-4 p-5">
            <Row label="API status" value={health?.status ?? '…'} />
            <Row label="Version" value={health?.version ?? '…'} />
            <div>
              <div className="text-[10.5px] uppercase tracking-[.11em] text-[--color-ink-faint]">
                AI mode
              </div>
              <div className="mt-1">
                {health && (
                  <Badge tone={health.ai_mode === 'live' ? 'success' : 'warning'}>
                    {health.ai_mode === 'live' ? 'Gemini live' : 'Deterministic offline'}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="px-5 pb-5">
            <Alert tone="accent">
              Fraud scoring and eligibility are computed by deterministic rules in both modes.
              The AI only writes the explanation, so switching it off changes the wording of a
              decision — never the decision itself.
            </Alert>
          </div>
        </Card>

        <Card>
          <CardHeader icon={<IconShield />} title="Verification rules"
            subtitle="Every check that runs on submission, grouped by what it protects against" />
          <div className="divide-y divide-[--color-line-soft]">
            {RULES.map(([group, detail]) => (
              <div key={group} className="flex flex-wrap gap-x-4 gap-y-1 px-5 py-3">
                <div className="w-28 text-[13px] font-medium shrink-0">{group}</div>
                <div className="text-[12.5px] text-[--color-ink-dim] flex-1 min-w-48">{detail}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10.5px] uppercase tracking-[.11em] text-[--color-ink-faint]">{label}</div>
      <div className="text-[13.5px] mt-0.5">{value}</div>
    </div>
  )
}
