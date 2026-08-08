import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, token } from './api'
import type { User } from './types'

interface AuthState {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<User>
  signOut: () => void
}

const Ctx = createContext<AuthState>(null!)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restore the session on boot; an invalid token simply resolves to signed-out.
  useEffect(() => {
    if (!token.get()) { setLoading(false); return }
    api.me().then(setUser).catch(() => token.clear()).finally(() => setLoading(false))
  }, [])

  const signIn = async (email: string, password: string) => {
    const res = await api.login(email, password)
    token.set(res.access_token)
    setUser(res.user)
    return res.user
  }

  const signOut = () => {
    token.clear()
    setUser(null)
  }

  return <Ctx.Provider value={{ user, loading, signIn, signOut }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** Landing route per role — hospitals never see the reviewer queue. */
export function homeFor(user: User): string {
  return user.role === 'HOSPITAL' ? '/hospital' : '/reviewer'
}
