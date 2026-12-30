import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError } from './lib/api'

export interface User { id: string; email: string; name: string }
interface AuthApi {
  user: User | null
  loading: boolean
  available: boolean   // false when the account server is not running: the app simply stays in guest mode
  signup: (email: string, password: string, name: string) => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  forgot: (email: string) => Promise<string>
  reset: (token: string, password: string) => Promise<void>
  updateName: (name: string) => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
  deleteAccount: (password: string) => Promise<void>
}
const Ctx = createContext<AuthApi | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [available, setAvailable] = useState(true)

  useEffect(() => {
    api<{ user: User }>('GET', '/api/auth/me')
      .then((r) => setUser(r.user))
      .catch((e) => { if (!(e instanceof ApiError && e.status === 401)) setAvailable(false) }) // 401 = just not signed in
      .finally(() => setLoading(false))
  }, [])

  const value: AuthApi = {
    user, loading, available,
    signup: async (email, password, name) => { setUser((await api<{ user: User }>('POST', '/api/auth/signup', { email, password, name })).user); setAvailable(true) },
    login: async (email, password) => { setUser((await api<{ user: User }>('POST', '/api/auth/login', { email, password })).user); setAvailable(true) },
    logout: async () => { try { await api('POST', '/api/auth/logout') } finally { setUser(null) } },
    forgot: async (email) => (await api<{ message: string }>('POST', '/api/auth/forgot', { email })).message,
    reset: async (token, password) => { await api('POST', '/api/auth/reset', { token, password }) },
    updateName: async (name) => setUser((await api<{ user: User }>('PATCH', '/api/auth/profile', { name })).user),
    changePassword: async (current, next) => { await api('POST', '/api/auth/password', { current, next }) },
    deleteAccount: async (password) => { await api('DELETE', '/api/auth/account', { password }); setUser(null) },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAuth must be used inside <AuthProvider>')
  return a
}
