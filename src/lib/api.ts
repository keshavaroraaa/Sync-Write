import type { User } from './types'

export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string) {
    super(message)
  }
}

// The access token lives only in memory (not localStorage), so injected scripts cannot read it
// from storage. The long-lived refresh token is an httpOnly cookie the browser sends automatically.
let accessToken: string | null = null
let refreshing: Promise<AuthResult | null> | null = null
let onSessionLost: (() => void) | null = null

export interface AuthResult {
  user: User
  accessToken: string
}

export const setSessionLostHandler = (fn: (() => void) | null) => {
  onSessionLost = fn
}
export const setAccessToken = (t: string | null) => {
  accessToken = t
}

function tokenExpiresInMs(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.exp * 1000 - Date.now()
  } catch {
    return 0
  }
}

async function parse(res: Response) {
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.message ?? 'Something went wrong. Please try again.', data?.error?.code ?? 'error')
  }
  return data
}

/** Exchange the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthResult | null> {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null
          return null
        }
        const data = (await res.json()) as AuthResult
        accessToken = data.accessToken
        return data
      })
      .catch(() => null) // network down: keep whatever token we have
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const send = () =>
    fetch(`/api${path}`, {
      method: opts.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  let res = await send()
  if (res.status === 401 && !path.startsWith('/auth/')) {
    const renewed = await refreshSession()
    if (renewed) res = await send()
    else onSessionLost?.()
  }
  return parse(res) as Promise<T>
}

export async function authRequest(path: '/auth/login' | '/auth/register', body: unknown): Promise<AuthResult> {
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await parse(res)) as AuthResult
  accessToken = data.accessToken
  return data
}

export async function logoutRequest() {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined)
  accessToken = null
}

/** Used by the WebSocket provider every time it (re)connects, so a reconnect never uses an expired token. */
export async function ensureFreshToken(): Promise<string> {
  if (!accessToken || tokenExpiresInMs(accessToken) < 30_000) await refreshSession()
  return accessToken ?? ''
}
