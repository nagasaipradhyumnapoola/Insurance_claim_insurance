import { Link } from 'react-router-dom'
import { date, inr } from '../lib/format'
import { EmptyState, StatusPill } from './ui'
import { RiskBar } from './RiskMeter'
import { IconClaims } from './icons'
import type { ClaimSummary } from '../lib/types'

/** Shared claim list for both the reviewer queue and the hospital's own claims. */
export default function ClaimTable({ claims, emptyBody }: {
  claims: ClaimSummary[]; emptyBody?: string
}) {
  if (!claims.length) {
    return <EmptyState icon={<IconClaims size={26} />} title="No claims here" body={emptyBody} />
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[860px]">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-[.11em] text-[--color-ink-faint]">
            <th className="font-medium px-5 py-2.5">Claim</th>
            <th className="font-medium px-3 py-2.5">Patient</th>
            <th className="font-medium px-3 py-2.5">Hospital</th>
            <th className="font-medium px-3 py-2.5">Admitted</th>
            <th className="font-medium px-3 py-2.5 text-right">Amount</th>
            <th className="font-medium px-3 py-2.5">Fraud risk</th>
            <th className="font-medium px-3 py-2.5">AI says</th>
            <th className="font-medium px-5 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[--color-line-soft]">
          {claims.map(c => (
            <tr key={c.id} className="group hover:bg-white/[.025] transition-colors">
              <td className="px-5 py-3">
                <Link to={`/claims/${c.id}`}
                  className="text-[13px] font-medium text-[--color-accent-glow] hover:underline">
                  #{String(c.id).padStart(4, '0')}
                </Link>
                <div className="text-[11.5px] text-[--color-ink-faint] mt-0.5 truncate max-w-40">
                  {c.diagnosis}
                </div>
              </td>
              <td className="px-3 py-3">
                <div className="text-[13px]">{c.patient_name || '—'}</div>
                <div className="text-[11px] font-mono text-[--color-ink-faint]">{c.patient_abha}</div>
              </td>
              <td className="px-3 py-3 text-[13px] text-[--color-ink-dim]">{c.hospital_name}</td>
              <td className="px-3 py-3 text-[12.5px] text-[--color-ink-dim] tabular-nums whitespace-nowrap">
                {date(c.admission_date)}
              </td>
              <td className="px-3 py-3 text-[13px] tabular-nums text-right whitespace-nowrap">
                {inr(c.claimed_amount)}
              </td>
              <td className="px-3 py-3"><RiskBar score={c.fraud_score} /></td>
              <td className="px-3 py-3">
                <StatusPill value={c.recommendation} />
                <div className="text-[10.5px] text-[--color-ink-faint] mt-1">
                  {c.confidence}% confidence
                </div>
              </td>
              <td className="px-5 py-3"><StatusPill value={c.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
