import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes,
  TextareaHTMLAttributes } from 'react'
import { cn, riskColor } from '../lib/format'
import type { Severity } from '../lib/types'

/* ------------------------------------------------------------------ Button */
type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'danger' | 'success' | 'warning'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-[--color-accent] text-white hover:bg-[#2f74e8] shadow-[0_1px_0_rgba(255,255,255,.12)_inset,0_6px_18px_-8px_rgba(59,130,246,.9)]',
  ghost: 'text-[--color-ink-dim] hover:text-[--color-ink] hover:bg-white/5',
  outline: 'border border-[--color-line] text-[--color-ink] hover:bg-white/[.04] hover:border-[#2a3a5c]',
  danger: 'bg-red-500/12 text-red-300 border border-red-500/30 hover:bg-red-500/20',
  success: 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20',
  warning: 'bg-amber-500/12 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20',
}

export function Button({
  variant = 'primary', size = 'md', loading, className, children, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; loading?: boolean
}) {
  const sizes = { sm: 'h-8 px-3 text-[13px]', md: 'h-9.5 px-4 text-sm', lg: 'h-11 px-5 text-[15px]' }
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
        'transition-all duration-150 active:scale-[.98]',
        'disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap',
        sizes[size], BUTTON_STYLES[variant], className,
      )}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin h-4 w-4', className)} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity=".22" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

/* -------------------------------------------------------------------- Card */
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode }
  & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn('card', className)}>{children}</div>
}

export function CardHeader({ title, subtitle, action, icon }: {
  title: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4 hairline">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="mt-0.5 text-[--color-accent] shrink-0">{icon}</div>}
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold tracking-[-.01em] truncate">{title}</h3>
          {subtitle && <p className="text-[13px] text-[--color-ink-faint] mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------- Badge */
export function Badge({ tone = 'neutral', children, className }: {
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  children: ReactNode; className?: string
}) {
  const tones = {
    neutral: 'bg-white/[.06] text-[--color-ink-dim] border-white/10',
    accent: 'bg-blue-500/12 text-blue-300 border-blue-500/25',
    success: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
    warning: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
    danger: 'bg-red-500/12 text-red-300 border-red-500/25',
  }
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5',
      'text-[11px] font-semibold uppercase tracking-[.04em]', tones[tone], className,
    )}>{children}</span>
  )
}

export function SeverityDot({ severity }: { severity: Severity }) {
  return (
    <span className="inline-block h-2 w-2 rounded-full shrink-0"
      style={{ background: riskColor[severity], boxShadow: `0 0 8px ${riskColor[severity]}` }} />
  )
}

/** Maps a recommendation or human status onto a consistent visual tone. */
export function StatusPill({ value }: { value: string }) {
  const map: Record<string, { tone: 'success' | 'danger' | 'warning' | 'neutral'; label: string }> = {
    APPROVE: { tone: 'success', label: 'Approve' },
    APPROVED: { tone: 'success', label: 'Approved' },
    REJECT: { tone: 'danger', label: 'Reject' },
    REJECTED: { tone: 'danger', label: 'Rejected' },
    MANUAL_REVIEW: { tone: 'warning', label: 'Manual review' },
    PENDING: { tone: 'neutral', label: 'Pending' },
  }
  const cfg = map[value] ?? { tone: 'neutral' as const, label: value }
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}

/* ------------------------------------------------------------------ Inputs */
export function Field({ label, hint, error, children }: {
  label: string; hint?: string; error?: string; children: ReactNode
}) {
  return (
    <label className="block">
      <span className="block text-[12.5px] font-medium text-[--color-ink-dim] mb-1.5">{label}</span>
      {children}
      {hint && !error && <span className="block text-[11.5px] text-[--color-ink-faint] mt-1">{hint}</span>}
      {error && <span className="block text-[11.5px] text-red-400 mt-1">{error}</span>}
    </label>
  )
}

const CONTROL = 'w-full rounded-lg bg-[--color-surface-2] border border-[--color-line] px-3 ' +
  'text-sm text-[--color-ink] placeholder:text-[--color-ink-faint] transition-colors ' +
  'hover:border-[#2a3a5c] focus:border-[--color-accent] focus:outline-none ' +
  'focus:ring-2 focus:ring-blue-500/20'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(CONTROL, 'h-9.5', className)} />
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(CONTROL, 'py-2 min-h-20 resize-y', className)} />
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn(CONTROL, 'h-9.5 appearance-none bg-no-repeat pr-9', className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2361708d' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
        backgroundPosition: 'right 10px center', backgroundSize: '12px',
      }}>
      {children}
    </select>
  )
}

/* ----------------------------------------------------------------- Feedback */
export function Progress({ value, tone = 'accent' }: { value: number; tone?: Severity | 'accent' }) {
  const color = tone === 'accent' ? 'var(--color-accent)' : riskColor[tone]
  return (
    <div className="h-1.5 w-full rounded-full bg-white/[.06] overflow-hidden">
      <div className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color,
          boxShadow: `0 0 12px ${color}66` }} />
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-lg', className)} />
}

export function EmptyState({ icon, title, body, action }: {
  icon?: ReactNode; title: string; body?: string; action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      {icon && <div className="text-[--color-ink-faint] mb-3">{icon}</div>}
      <p className="text-sm font-medium text-[--color-ink-dim]">{title}</p>
      {body && <p className="text-[13px] text-[--color-ink-faint] mt-1 max-w-sm">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Alert({ tone = 'accent', children }: {
  tone?: 'accent' | 'danger' | 'warning' | 'success'; children: ReactNode
}) {
  const tones = {
    accent: 'bg-blue-500/[.07] border-blue-500/25 text-blue-200',
    danger: 'bg-red-500/[.07] border-red-500/25 text-red-200',
    warning: 'bg-amber-500/[.07] border-amber-500/25 text-amber-200',
    success: 'bg-emerald-500/[.07] border-emerald-500/25 text-emerald-200',
  }
  return (
    <div className={cn('rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed', tones[tone])}>
      {children}
    </div>
  )
}

/* -------------------------------------------------------------------- Tabs */
export function Tabs<T extends string>({ tabs, active, onChange }: {
  tabs: { id: T; label: string; count?: number }[]
  active: T
  onChange: (id: T) => void
}) {
  return (
    <div className="flex items-center gap-1 border-b border-[--color-line-soft] overflow-x-auto">
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={cn(
            'relative px-3.5 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors',
            active === t.id ? 'text-[--color-ink]' : 'text-[--color-ink-faint] hover:text-[--color-ink-dim]',
          )}>
          {t.label}
          {t.count !== undefined && (
            <span className={cn('ml-1.5 rounded px-1.5 py-0.5 text-[11px] tabular-nums',
              active === t.id ? 'bg-blue-500/15 text-blue-300' : 'bg-white/[.06]')}>{t.count}</span>
          )}
          {active === t.id && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[--color-accent]" />
          )}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------- Modal */
export function Modal({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose} role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" />
      <div className="card relative w-full max-w-lg animate-fade-up shadow-2xl"
        onClick={e => e.stopPropagation()}>
        <CardHeader title={title} action={
          <button onClick={onClose} aria-label="Close"
            className="text-[--color-ink-faint] hover:text-[--color-ink] transition-colors">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        } />
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-[--color-line-soft]">{footer}</div>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Tooltip */
export function Hint({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute left-1/2 bottom-full z-30 mb-2 -translate-x-1/2
        whitespace-nowrap rounded-md border border-[--color-line] bg-[--color-surface-2] px-2 py-1
        text-[11.5px] text-[--color-ink-dim] opacity-0 shadow-xl transition-opacity
        group-hover:opacity-100">{text}</span>
    </span>
  )
}
