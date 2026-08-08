import type { Severity } from './types'

/** Indian rupee formatting — insurers read lakh/crore, not millions. */
export function inr(value: number, compact = false): string {
  if (compact) {
    if (value >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`
    if (value >= 1e5) return `₹${(value / 1e5).toFixed(2)} L`
  }
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}

export function date(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function dateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function relative(value?: string | null): string {
  if (!value) return '—'
  const diff = Date.now() - new Date(value).getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.round(hrs / 24)}d ago`
}

export function riskBand(score: number): Severity {
  if (score >= 60) return 'HIGH'
  if (score >= 30) return 'MEDIUM'
  return 'LOW'
}

export const riskColor: Record<Severity, string> = {
  HIGH: 'var(--color-risk-high)',
  MEDIUM: 'var(--color-risk-med)',
  LOW: 'var(--color-risk-low)',
}

/** FRAUD_CODE -> "Fraud code" for display without losing the code itself. */
export function humanCode(code: string): string {
  return code.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase())
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 ** 2).toFixed(1)} MB`
}

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
