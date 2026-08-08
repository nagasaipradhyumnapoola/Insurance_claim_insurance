import { humanCode } from '../lib/format'
import { SeverityDot, EmptyState } from './ui'
import { IconCheck } from './icons'
import type { Flag, RingFinding } from '../lib/types'

const ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const

/**
 * Every finding renders its own evidence. A flag without evidence is not
 * actionable for a reviewer, so evidence is a first-class part of the row.
 */
export default function FlagList({ flags, rings = [] }: { flags: Flag[]; rings?: RingFinding[] }) {
  const sorted = [...flags].sort((a, b) => ORDER[a.severity] - ORDER[b.severity])

  if (!sorted.length && !rings.length) {
    return (
      <EmptyState
        icon={<IconCheck size={26} className="text-emerald-400" />}
        title="No inconsistencies detected"
        body="Every cross-source check passed: identity, timeline, billing, provider, policy, duplication and document integrity."
      />
    )
  }

  return (
    <div className="divide-y divide-[--color-line-soft]">
      {sorted.map((f, i) => (
        <div key={`${f.code}-${i}`} className="flex gap-3 px-5 py-3.5 hover:bg-white/[.02] transition-colors">
          <div className="pt-1.5"><SeverityDot severity={f.severity} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-medium">{humanCode(f.code)}</span>
              <code className="text-[10.5px] font-mono text-[--color-ink-faint]
                bg-white/[.05] rounded px-1.5 py-0.5">{f.code}</code>
            </div>
            <p className="text-[13px] text-[--color-ink-dim] mt-1 leading-relaxed">{f.message}</p>
            {f.evidence && (
              <p className="text-[11.5px] font-mono text-[--color-ink-faint] mt-1.5
                bg-black/25 rounded px-2 py-1 inline-block break-all">
                evidence: {f.evidence}
              </p>
            )}
          </div>
        </div>
      ))}

      {rings.map((r, i) => (
        <div key={`ring-${i}`} className="flex gap-3 px-5 py-3.5 bg-purple-500/[.04]">
          <div className="pt-1.5"><SeverityDot severity={r.severity} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-medium">{humanCode(r.code)}</span>
              <span className="text-[10px] uppercase tracking-wide rounded px-1.5 py-0.5
                bg-purple-500/15 text-purple-300 font-semibold">network</span>
            </div>
            <p className="text-[13px] text-[--color-ink-dim] mt-1 leading-relaxed">{r.message}</p>
            <p className="text-[11.5px] font-mono text-[--color-ink-faint] mt-1.5">{r.entity}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
