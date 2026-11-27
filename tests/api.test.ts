import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, ensureFreshToken, refreshSession, setAccessToken } from '../src/lib/api'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const jwt = (expInSeconds: number) => `x.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expInSeconds }))}.y`

beforeEach(() => setAccessToken(null))
afterEach(() => vi.restoreAllMocks())

describe('api client', () => {
  it('sends the bearer token and returns parsed JSON', async () => {
    setAccessToken('tok')
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { ok: 1 }))
    expect(await api('/documents')).toEqual({ ok: 1 })
    expect((f.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer tok' })
  })

  it('turns error responses into ApiError with the server message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(403, { error: { code: 'forbidden', message: 'Only the owner can do this.' } }))
    await expect(api('/x', { method: 'DELETE' })).rejects.toMatchObject({ status: 403, code: 'forbidden', message: 'Only the owner can do this.' })
    await expect(api('/x')).rejects.toBeInstanceOf(ApiError)
  })

  it('on 401 refreshes the session once and retries the request', async () => {
    setAccessToken('expired')
    const f = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, { error: { code: 'unauthenticated', message: 'expired' } }))
      .mockResolvedValueOnce(json(200, { user: { id: 'u' }, accessToken: 'fresh' }))
      .mockResolvedValueOnce(json(200, { documents: [] }))
    expect(await api('/documents')).toEqual({ documents: [] })
    expect(f.mock.calls[1][0]).toBe('/api/auth/refresh')
    expect((f.mock.calls[2][1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer fresh' })
  })

  it('shares one refresh request between concurrent callers', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { user: {}, accessToken: 'a' }))
    await Promise.all([refreshSession(), refreshSession(), refreshSession()])
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('ensureFreshToken keeps a valid token but refreshes one about to expire', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { user: {}, accessToken: 'renewed' }))
    setAccessToken(jwt(600))
    expect(await ensureFreshToken()).toContain('x.')
    expect(f).not.toHaveBeenCalled()
    setAccessToken(jwt(5))
    expect(await ensureFreshToken()).toBe('renewed')
    expect(f).toHaveBeenCalledTimes(1)
  })
})
