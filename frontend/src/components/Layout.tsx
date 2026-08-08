import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import { cn, initials } from '../lib/format'
import { Badge, Hint } from './ui'
import {
  IconClaims, IconDashboard, IconGov, IconLogout, IconNetwork, IconPolicy,
  IconSettings, IconShield, IconUpload,
} from './icons'

interface NavItem { to: string; label: string; icon: typeof IconShield; roles: string[] }

const NAV: NavItem[] = [
  { to: '/reviewer', label: 'Claim Queue', icon: IconDashboard, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/network', label: 'Fraud Network', icon: IconNetwork, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/policies', label: 'Policies', icon: IconPolicy, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/registry', label: 'Gov Registry', icon: IconGov, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/hospital', label: 'My Claims', icon: IconClaims, roles: ['HOSPITAL', 'ADMIN'] },
  { to: '/hospital/new', label: 'Submit Claim', icon: IconUpload, roles: ['HOSPITAL', 'ADMIN'] },
  { to: '/settings', label: 'Settings', icon: IconSettings, roles: ['HOSPITAL', 'REVIEWER', 'ADMIN'] },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [aiMode, setAiMode] = useState<string>('')

  useEffect(() => { api.health().then(h => setAiMode(h.ai_mode)).catch(() => {}) }, [])

  if (!user) return null
  const items = NAV.filter(n => n.roles.includes(user.role))

  return (
    <div className="flex h-full">
      {/* ------------------------------------------------------------ sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[--color-line]
        bg-[--color-surface]/60 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-[--color-line]">
          <div className="grid place-items-center h-8 w-8 rounded-lg bg-blue-500/12
            border border-blue-500/25 text-[--color-accent-glow]">
            <IconShield size={17} />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-[-.02em]">DINAI</div>
            <div className="text-[10px] uppercase tracking-[.14em] text-[--color-ink-faint]">
              Claim Intelligence
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/hospital'}
              className={({ isActive }) => cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-all',
                isActive
                  ? 'bg-blue-500/12 text-[--color-ink] shadow-[inset_2px_0_0_var(--color-accent)]'
                  : 'text-[--color-ink-faint] hover:text-[--color-ink-dim] hover:bg-white/[.04]',
              )}>
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[--color-line] space-y-2">
          {aiMode && (
            <Hint text={aiMode === 'live'
              ? 'Gemini is answering live'
              : 'Running deterministic rules only — no external AI calls'}>
              <div className="flex items-center gap-2 px-2 text-[11px] text-[--color-ink-faint]">
                <span className={cn('h-1.5 w-1.5 rounded-full',
                  aiMode === 'live' ? 'bg-emerald-400 pulse-ring' : 'bg-amber-400')} />
                {aiMode === 'live' ? 'AI: live' : 'AI: offline rules'}
              </div>
            </Hint>
          )}
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-white/[.04] transition-colors">
            <div className="grid place-items-center h-8 w-8 rounded-full bg-[--color-surface-2]
              border border-[--color-line] text-[11px] font-semibold text-[--color-ink-dim]">
              {initials(user.name || user.email)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-medium truncate">{user.name}</div>
              <div className="text-[10.5px] text-[--color-ink-faint] truncate">
                {user.hospital_name || user.insurer || user.role}
              </div>
            </div>
            <Hint text="Sign out">
              <button onClick={() => { signOut(); navigate('/login') }} aria-label="Sign out"
                className="text-[--color-ink-faint] hover:text-red-400 transition-colors p-1">
                <IconLogout size={16} />
              </button>
            </Hint>
          </div>
        </div>
      </aside>

      {/* -------------------------------------------------------------- main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex md:hidden items-center justify-between h-14 px-4
          border-b border-[--color-line] bg-[--color-surface]/70 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[--color-accent-glow]">
            <IconShield size={18} /><span className="font-semibold text-[--color-ink]">DINAI</span>
          </div>
          <Badge tone="accent">{user.role}</Badge>
        </header>

        <nav className="flex md:hidden gap-1 overflow-x-auto px-3 py-2 border-b border-[--color-line]">
          {items.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/hospital'}
              className={({ isActive }) => cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-[12.5px] font-medium',
                isActive ? 'bg-blue-500/15 text-blue-200' : 'text-[--color-ink-faint]',
              )}>{label}</NavLink>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Consistent page header used by every route. */
export function PageHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-.02em]">{title}</h1>
        {subtitle && <p className="text-[13.5px] text-[--color-ink-faint] mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
