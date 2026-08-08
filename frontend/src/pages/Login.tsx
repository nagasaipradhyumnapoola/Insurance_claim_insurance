import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '../lib/auth'
import { Alert, Button, Field, Input } from '../components/ui'
import { IconShield } from '../components/icons'

const DEMO_ACCOUNTS = [
  { email: 'reviewer@starhealth.in', role: 'Insurance Reviewer', detail: 'StarHealth · sees every claim' },
  { email: 'apollo@hospital.in', role: 'Hospital', detail: 'Apollo Chennai · submits claims' },
  { email: 'admin@dinai.in', role: 'Administrator', detail: 'Full access' },
]

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('reviewer@starhealth.in')
  const [password, setPassword] = useState('demo1234')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const user = await signIn(email.trim(), password)
      navigate(homeFor(user), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-full grid lg:grid-cols-2">
      {/* ---------------------------------------------------------- pitch side */}
      <div className="hidden lg:flex flex-col justify-between p-12 border-r border-[--color-line]">
        <div className="flex items-center gap-2.5">
          <div className="grid place-items-center h-9 w-9 rounded-xl bg-blue-500/12
            border border-blue-500/25 text-[--color-accent-glow]">
            <IconShield size={19} />
          </div>
          <div>
            <div className="text-[17px] font-semibold tracking-[-.02em]">DINAI</div>
            <div className="text-[10px] uppercase tracking-[.16em] text-[--color-ink-faint]">
              Digital Insurance Network AI
            </div>
          </div>
        </div>

        <div className="max-w-md">
          <h1 className="text-[34px] leading-[1.15] font-semibold tracking-[-.03em]">
            Claims verified against<br />
            <span className="text-[--color-accent-glow]">three independent sources.</span>
          </h1>
          <p className="text-[14.5px] text-[--color-ink-dim] mt-4 leading-relaxed">
            DINAI cross-checks every hospital submission against the national health record
            and the policy contract, scores fraud with deterministic rules, and hands the
            reviewer an explainable recommendation — with the evidence behind it.
          </p>

          <div className="mt-8 space-y-3">
            {[
              ['Hospital record', 'What the provider claims happened'],
              ['Government health record', 'What actually happened, per ABDM'],
              ['Insurance policy', 'What the contract actually owes'],
            ].map(([title, body], i) => (
              <div key={title} className="flex gap-3 items-start">
                <div className="grid place-items-center h-6 w-6 rounded-md bg-blue-500/12
                  border border-blue-500/25 text-[11px] font-semibold text-blue-300 shrink-0 mt-0.5">
                  {i + 1}
                </div>
                <div>
                  <div className="text-[13.5px] font-medium">{title}</div>
                  <div className="text-[12.5px] text-[--color-ink-faint]">{body}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[12px] text-[--color-ink-faint] max-w-md leading-relaxed">
          The AI recommends, scores and explains. It never approves a claim —
          a human reviewer always makes the final decision.
        </p>
      </div>

      {/* ---------------------------------------------------------- form side */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="grid place-items-center h-9 w-9 rounded-xl bg-blue-500/12
              border border-blue-500/25 text-[--color-accent-glow]"><IconShield size={19} /></div>
            <div className="text-[17px] font-semibold">DINAI</div>
          </div>

          <h2 className="text-[22px] font-semibold tracking-[-.02em]">Sign in</h2>
          <p className="text-[13.5px] text-[--color-ink-faint] mt-1 mb-6">
            Use a demo account below to explore either role.
          </p>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Email">
              <Input type="email" value={email} required autoComplete="username"
                onChange={e => setEmail(e.target.value)} placeholder="you@insurer.in" />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} required autoComplete="current-password"
                onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Sign in
            </Button>
          </form>

          <div className="mt-8">
            <div className="text-[10.5px] uppercase tracking-[.14em] text-[--color-ink-faint] mb-2.5">
              Demo accounts · password <code className="font-mono">demo1234</code>
            </div>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map(a => (
                <button key={a.email} type="button"
                  onClick={() => { setEmail(a.email); setPassword('demo1234') }}
                  className="w-full text-left rounded-lg border border-[--color-line]
                    bg-[--color-surface-2]/50 px-3 py-2.5 hover:border-[--color-accent]
                    hover:bg-blue-500/[.05] transition-all">
                  <div className="text-[13px] font-medium">{a.role}</div>
                  <div className="text-[11.5px] text-[--color-ink-faint] font-mono">{a.email}</div>
                  <div className="text-[11.5px] text-[--color-ink-faint] mt-0.5">{a.detail}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
