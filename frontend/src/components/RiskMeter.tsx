import { riskBand, riskColor } from '../lib/format'

/** Radial fraud-risk gauge. The number is the headline the reviewer reads first. */
export default function RiskMeter({ score, size = 132, label = 'Fraud risk' }: {
  score: number; size?: number; label?: string
}) {
  const band = riskBand(score)
  const color = riskColor[band]
  const stroke = 9
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const dash = (score / 100) * circumference

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke="rgba(255,255,255,.07)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            style={{ transition: 'stroke-dasharray .9s cubic-bezier(.22,.61,.36,1)',
              filter: `drop-shadow(0 0 7px ${color}88)` }} />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-center leading-none">
            <div className="text-[30px] font-semibold tabular-nums tracking-[-.03em]"
              style={{ color }}>{score}</div>
            <div className="text-[10px] uppercase tracking-[.14em] text-[--color-ink-faint] mt-1.5">
              / 100
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 text-center">
        <div className="text-[11px] uppercase tracking-[.12em] text-[--color-ink-faint]">{label}</div>
        <div className="text-[13px] font-semibold mt-0.5" style={{ color }}>{band} RISK</div>
      </div>
    </div>
  )
}

/** Compact inline bar for list rows where a full gauge would be too heavy. */
export function RiskBar({ score }: { score: number }) {
  const color = riskColor[riskBand(score)]
  return (
    <div className="flex items-center gap-2 min-w-28">
      <div className="h-1.5 flex-1 rounded-full bg-white/[.07] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="text-[12px] tabular-nums font-medium w-7 text-right" style={{ color }}>
        {score}
      </span>
    </div>
  )
}
