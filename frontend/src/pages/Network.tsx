import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { cn, humanCode } from '../lib/format'
import { PageHeader } from '../components/Layout'
import { Alert, Card, CardHeader, EmptyState, SeverityDot, Skeleton } from '../components/ui'
import { IconNetwork } from '../components/icons'
import type { Severity } from '../lib/types'

interface GraphNode { id: string; type: string; label: string; fraud_score: number }
interface GraphEdge { source: string; target: string }
interface Ring { code: string; severity: string; entity: string; message: string }

const TYPE_COLOR: Record<string, string> = {
  claim: '#3b82f6', patient: '#10b981', doctor: '#a855f7',
  hospital: '#f59e0b', invoice: '#ef4444',
}

/**
 * Force-free radial layout: entities on an outer ring, claims in the middle.
 * A physics simulation would add a dependency and jitter during a demo; a
 * deterministic layout renders identically every time.
 */
export default function Network() {
  const [data, setData] = useState<{ nodes: GraphNode[]; edges: GraphEdge[]; rings: Ring[] } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { api.graph().then(setData).finally(() => setLoading(false)) }, [])

  const layout = useMemo(() => {
    if (!data) return null
    const W = 760, H = 460, cx = W / 2, cy = H / 2
    const claims = data.nodes.filter(n => n.type === 'claim')
    const others = data.nodes.filter(n => n.type !== 'claim')
    const pos = new Map<string, { x: number; y: number }>()

    claims.forEach((n, i) => {
      const a = (i / Math.max(1, claims.length)) * Math.PI * 2 - Math.PI / 2
      pos.set(n.id, { x: cx + Math.cos(a) * 105, y: cy + Math.sin(a) * 88 })
    })
    others.forEach((n, i) => {
      const a = (i / Math.max(1, others.length)) * Math.PI * 2 - Math.PI / 2
      pos.set(n.id, { x: cx + Math.cos(a) * 210, y: cy + Math.sin(a) * 178 })
    })
    return { W, H, pos }
  }, [data])

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto">
      <PageHeader
        title="Fraud Network"
        subtitle="Per-claim rules catch a bad claim. This graph catches a bad network — one invoice across claims, one doctor signing an implausible volume."
      />

      {loading ? <Skeleton className="h-96" /> : !data ? null : (
        <div className="grid lg:grid-cols-[1fr_380px] gap-4">
          <Card>
            <CardHeader icon={<IconNetwork />} title="Entity graph"
              subtitle={`${data.nodes.length} entities · ${data.edges.length} links`} />
            <div className="p-4 overflow-x-auto">
              {layout && (
                <svg viewBox={`0 0 ${layout.W} ${layout.H}`} className="w-full min-w-[620px]">
                  {data.edges.map((e, i) => {
                    const a = layout.pos.get(e.source), b = layout.pos.get(e.target)
                    if (!a || !b) return null
                    return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                      stroke="rgba(148,163,184,.18)" strokeWidth="1" />
                  })}
                  {data.nodes.map(n => {
                    const p = layout.pos.get(n.id)
                    if (!p) return null
                    const isClaim = n.type === 'claim'
                    const risky = isClaim && n.fraud_score >= 60
                    const color = risky ? '#ef4444' : TYPE_COLOR[n.type] ?? '#64748b'
                    return (
                      <g key={n.id}>
                        <circle cx={p.x} cy={p.y} r={isClaim ? 9 : 6.5} fill={color}
                          fillOpacity={risky ? 0.95 : 0.75} stroke={color} strokeWidth="1.5"
                          style={{ filter: risky ? `drop-shadow(0 0 7px ${color})` : undefined }} />
                        <text x={p.x} y={p.y - (isClaim ? 14 : 11)} textAnchor="middle"
                          fill="#93a3c0" fontSize="9.5" fontFamily="ui-monospace, monospace">
                          {n.label.length > 16 ? `${n.label.slice(0, 15)}…` : n.label}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              )}
              <div className="flex flex-wrap gap-3 mt-3 px-2">
                {Object.entries(TYPE_COLOR).map(([type, color]) => (
                  <span key={type} className="flex items-center gap-1.5 text-[11.5px]
                    text-[--color-ink-faint] capitalize">
                    <span className="h-2 w-2 rounded-full" style={{ background: color }} />{type}
                  </span>
                ))}
                <span className="flex items-center gap-1.5 text-[11.5px] text-red-300">
                  <span className="h-2 w-2 rounded-full bg-red-500" />high-risk claim
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Ring indicators" subtitle={`${data.rings.length} detected`} />
            {!data.rings.length ? (
              <EmptyState icon={<IconNetwork size={24} />} title="No ring indicators"
                body="No shared invoices, doctor volume anomalies or high-risk hospital clusters found across the claim set." />
            ) : (
              <div className="divide-y divide-[--color-line-soft]">
                {data.rings.map((r, i) => (
                  <div key={i} className="flex gap-3 px-5 py-3.5">
                    <div className="pt-1.5"><SeverityDot severity={r.severity as Severity} /></div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium">{humanCode(r.code)}</div>
                      <p className="text-[12.5px] text-[--color-ink-dim] mt-1 leading-relaxed">
                        {r.message}
                      </p>
                      <p className="text-[11.5px] font-mono text-[--color-ink-faint] mt-1 break-all">
                        {r.entity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="p-5 pt-0">
              <Alert tone="accent">
                Ring detection runs across the whole claim set, so it surfaces coordinated fraud
                that any single claim review would pass as clean.
              </Alert>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
