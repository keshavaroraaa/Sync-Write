import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, authRequest, logoutRequest, refreshSession, setSessionLostHandler } from './api'
import type { User } from './types'

type Status = 'loading' | 'authed' | 'anon'

interface AuthValue {
  user: User | null
  status: Status
  login(email: string, password: string): Promise<void>
  register(displayName: string, email: string, password: string): Promise<void>
  logout(): Promise<void>
  updateProfile(patch: { displayName?: string; color?: string }): Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

/** Delete every IndexedDB database SYNCWRITE created for offline editing. Best effort. */
export async function clearLocalDocumentCopies(): Promise<void> {
  try {
    const dbs = (await indexedDB.databases?.()) ?? []
    await Promise.all(
      dbs
        .filter((d) => d.name?.startsWith('syncwrite-doc-'))
        .map((d) => new Promise<void>((resolve) => {
          const req = indexedDB.deleteDatabase(d.name!)
          req.onsuccess = req.onerror = req.onblocked = () => resolve()
        })),
    )
  } catch {
    /* not supported or blocked: nothing more we can do */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    let alive = true
    // On page load, trade the httpOnly refresh cookie for an access token.
    refreshSession().then((res) => {
      if (!alive) return
      setUser(res?.user ?? null)
      setStatus(res ? 'authed' : 'anon')
    })
    setSessionLostHandler(() => {
      setUser(null)
      setStatus('anon')
    })
    return () => {
      alive = false
      setSessionLostHandler(null)
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await authRequest('/auth/login', { email, password })
    setUser(res.user)
    setStatus('authed')
  }, [])
  const register = useCallback(async (displayName: string, email: string, password: string) => {
    const res = await authRequest('/auth/register', { displayName, email, password })
    setUser(res.user)
    setStatus('authed')
  }, [])
  const logout = useCallback(async () => {
    await logoutRequest()
    await clearLocalDocumentCopies() // offline copies must not outlive the session on a shared computer
    setUser(null)
    setStatus('anon')
  }, [])
  const updateProfile = useCallback(async (patch: { displayName?: string; color?: string }) => {
    const res = await api<{ user: User }>('/me', { method: 'PATCH', body: patch })
    setUser(res.user)
  }, [])

  const value = useMemo(() => ({ user, status, login, register, logout, updateProfile }), [user, status, login, register, logout, updateProfile])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
