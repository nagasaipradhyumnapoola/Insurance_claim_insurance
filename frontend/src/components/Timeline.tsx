import { cn, date } from '../lib/format'
import { EmptyState } from './ui'
import { IconClock } from './icons'
import type { TimelineEvent } from '../lib/types'

const SOURCE_STYLE: Record<string, { dot: string; chip: string; label: string }> = {
  hospital: { dot: 'bg-blue-400', chip: 'bg-blue-500/12 text-blue-300', label: 'Hospital' },
  government: { dot: 'bg-emerald-400', chip: 'bg-emerald-500/12 text-emerald-300', label: 'Government' },
  document: { dot: 'bg-slate-400', chip: 'bg-white/[.07] text-[--color-ink-dim]', label: 'Document' },
}

/**
 * One chronological view of the episode of care, with each event labelled by the
 * source that asserted it. Conflicting entries are marked so the reviewer sees a
 * hospital/government disagreement without comparing two documents by hand.
 */
export default function Timeline({ events }: { events: TimelineEvent[] }) {
  if (!events?.length) {
    return <EmptyState icon={<IconClock size={26} />} title="No timeline yet"
      body="Run the analysis to build the care timeline from the claim, its documents and the government record." />
  }

  return (
    <div className="relative px-5 py-4">
      <div className="absolute left-[30px] top-6 bottom-6 w-px bg-[--color-line]" />
      <ol className="space-y-4">
        {events.map((e, i) => {
          const style = SOURCE_STYLE[e.source] ?? SOURCE_STYLE.document
          return (
            <li key={i} className="relative flex gap-4">
              <div className="relative z-10 mt-1.5 shrink-0">
                <span className={cn('block h-2.5 w-2.5 rounded-full ring-4 ring-[--color-surface]',
                  e.conflict ? 'bg-red-400' : style.dot)} />
              </div>
              <div className={cn('min-w-0 flex-1 rounded-lg px-3 py-2 -my-1 transition-colors',
                e.conflict && 'bg-red-500/[.06] border border-red-500/20')}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-medium">{e.title}</span>
                  <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                    style.chip)}>{style.label}</span>
                  {e.conflict && (
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase
                      tracking-wide bg-red-500/15 text-red-300">conflict</span>
                  )}
                </div>
                {e.detail && (
                  <p className="text-[12.5px] text-[--color-ink-faint] mt-0.5 leading-relaxed">{e.detail}</p>
                )}
              </div>
              <div className="shrink-0 text-[11.5px] text-[--color-ink-faint] tabular-nums mt-1.5">
                {date(e.date)}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
