import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { cn, inr } from '../lib/format'
import { PageHeader } from '../components/Layout'
import ClaimTable from '../components/ClaimTable'
import { Card, CardHeader, Input, Skeleton, Tabs } from '../components/ui'
import { IconAlert, IconCheck, IconClaims, IconRupee, IconSearch } from '../components/icons'
import type { ClaimSummary, Stats } from '../lib/types'

type Tab = 'all' | 'PENDING' | 'high' | 'APPROVED' | 'REJECTED'

export default function ReviewerDashboard() {
  const [claims, setClaims] = useState<ClaimSummary[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    Promise.all([api.listClaims(), api.stats()])
      .then(([c, s]) => { setClaims(c); setStats(s) })
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    let list = claims
    if (tab === 'high') list = list.filter(c => c.fraud_score >= 60)
    else if (tab !== 'all') list = list.filter(c => c.status === tab)

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(c =>
        [c.patient_name, c.patient_abha, c.hospital_name, c.diagnosis, String(c.id)]
          .some(f => f?.toLowerCase().includes(q)))
    }
    return list
  }, [claims, tab, query])

  const counts = useMemo(() => ({
    all: claims.length,
    PENDING: claims.filter(c => c.status === 'PENDING').length,
    high: claims.filter(c => c.fraud_score >= 60).length,
    APPROVED: claims.filter(c => c.status === 'APPROVED').length,
    REJECTED: claims.filter(c => c.status === 'REJECTED').length,
  }), [claims])

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="Claim Queue"
        subtitle="Every submission, cross-verified against government records and policy terms before it reaches you."
      />

      {/* --------------------------------------------------------------- KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        {loading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <StatCard icon={<IconClaims size={16} />} label="Claims in system"
              value={String(stats.total_claims)} sub={`${stats.pending} awaiting decision`} />
            <StatCard icon={<IconAlert size={16} />} label="High-risk flagged" tone="danger"
              value={String(stats.high_risk)}
              sub={`avg fraud score ${stats.avg_fraud_score}`} />
            <StatCard icon={<IconRupee size={16} />} label="Exposure prevented" tone="success"
              value={inr(stats.fraud_exposure_prevented, true)}
              sub="value of high-risk claims caught" />
            <StatCard icon={<IconCheck size={16} />} label="Decided"
              value={String(stats.approved + stats.rejected)}
              sub={`${stats.approved} approved · ${stats.rejected} rejected`} />
          </>
        )}
      </div>

      {/* -------------------------------------------------------------- table */}
      <Card>
        <CardHeader
          title="Claims"
          subtitle={`${filtered.length} shown`}
          action={
            <div className="relative">
              <IconSearch size={15}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[--color-ink-faint]" />
              <Input value={query} onChange={e => setQuery(e.target.value)}
                placeholder="Search patient, ABHA, hospital…" className="pl-8 w-64" />
            </div>
          }
        />
        <div className="px-5">
          <Tabs<Tab>
            active={tab} onChange={setTab}
            tabs={[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'PENDING', label: 'Pending', count: counts.PENDING },
              { id: 'high', label: 'High risk', count: counts.high },
              { id: 'APPROVED', label: 'Approved', count: counts.APPROVED },
              { id: 'REJECTED', label: 'Rejected', count: counts.REJECTED },
            ]}
          />
        </div>
        {loading
          ? <div className="p-5 space-y-2">{Array.from({ length: 4 }).map((_, i) =>
              <Skeleton key={i} className="h-12" />)}</div>
          : <ClaimTable claims={filtered} emptyBody="No claims match this filter." />}
      </Card>
    </div>
  )
}

export function StatCard({ icon, label, value, sub, tone = 'neutral' }: {
  icon: React.ReactNode; label: string; value: string; sub?: string
  tone?: 'neutral' | 'success' | 'danger'
}) {
  const tones = {
    neutral: 'text-[--color-accent-glow] bg-blue-500/10 border-blue-500/20',
    success: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
    danger: 'text-red-300 bg-red-500/10 border-red-500/20',
  }
  return (
    <Card className="p-4 hover:border-[#2a3a5c] transition-colors">
      <div className="flex items-start justify-between">
        <div className="text-[11px] uppercase tracking-[.11em] text-[--color-ink-faint]">{label}</div>
        <div className={cn('grid place-items-center h-7 w-7 rounded-lg border', tones[tone])}>{icon}</div>
      </div>
      <div className="text-[26px] font-semibold tabular-nums tracking-[-.03em] mt-2">{value}</div>
      {sub && <div className="text-[12px] text-[--color-ink-faint] mt-0.5">{sub}</div>}
    </Card>
  )
}
