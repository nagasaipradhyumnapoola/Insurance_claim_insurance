import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { inr } from '../lib/format'
import { PageHeader } from '../components/Layout'
import ClaimTable from '../components/ClaimTable'
import { StatCard } from './ReviewerDashboard'
import { Alert, Button, Card, CardHeader, Skeleton } from '../components/ui'
import { IconAlert, IconCheck, IconClaims, IconPlus, IconRupee } from '../components/icons'
import type { ClaimSummary, Stats } from '../lib/types'

export default function HospitalDashboard() {
  const { user } = useAuth()
  const [claims, setClaims] = useState<ClaimSummary[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.listClaims(), api.stats()])
      .then(([c, s]) => { setClaims(c); setStats(s) })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="My Claims"
        subtitle={`Submissions filed by ${user?.hospital_name}. You see only your own hospital's claims.`}
        action={
          <Link to="/hospital/new">
            <Button size="md"><IconPlus size={16} /> Submit claim</Button>
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        {loading || !stats ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        ) : (
          <>
            <StatCard icon={<IconClaims size={16} />} label="Claims filed"
              value={String(stats.total_claims)} sub={`${stats.pending} awaiting a decision`} />
            <StatCard icon={<IconCheck size={16} />} label="Approved" tone="success"
              value={String(stats.approved)} sub="settled by the insurer" />
            <StatCard icon={<IconAlert size={16} />} label="Needs attention" tone="danger"
              value={String(stats.high_risk)} sub="flagged during verification" />
            <StatCard icon={<IconRupee size={16} />} label="Total claimed"
              value={inr(stats.claim_value, true)} sub="across all submissions" />
          </>
        )}
      </div>

      {!loading && stats && stats.high_risk > 0 && (
        <div className="mb-5">
          <Alert tone="warning">
            {stats.high_risk} of your claims were flagged during cross-verification. Open a claim to
            see exactly which documents or figures disagree with the government record, then resubmit
            with corrected paperwork.
          </Alert>
        </div>
      )}

      <Card>
        <CardHeader title="Submitted claims" subtitle={`${claims.length} total`} />
        {loading
          ? <div className="p-5 space-y-2">{Array.from({ length: 3 }).map((_, i) =>
              <Skeleton key={i} className="h-12" />)}</div>
          : <ClaimTable claims={claims}
              emptyBody="Submit your first claim to see it verified against the national health record." />}
      </Card>
    </div>
  )
}
