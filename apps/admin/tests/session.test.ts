import { describe, expect, it, vi } from 'vitest'
import { readSession, saveSession, clearSession, isAdminRole, refreshAccessToken } from '../src/lib/session'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m } as any
}

describe('session', () => {
  it('stores under the admin keys only', () => {
    const s = mem()
    saveSession({ token: 't', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } }, s)
    expect([...s.m.keys()].sort()).toEqual(['zai_admin_refresh', 'zai_admin_token', 'zai_admin_user'])
    expect(readSession(s)).toEqual({ token: 't', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } })
    clearSession(s)
    expect(readSession(s)).toEqual({ token: null, refresh: null, user: null })
  })
  it('survives a corrupt stored user', () => {
    const s = mem(); s.setItem('zai_admin_user', '{nope'); s.setItem('zai_admin_token', 't')
    expect(readSession(s).user).toBeNull()
  })
  it('knows admin roles', () => {
    expect(isAdminRole('admin')).toBe(true); expect(isAdminRole('owner')).toBe(true)
    expect(isAdminRole('member')).toBe(false); expect(isAdminRole(undefined)).toBe(false)
  })
  it('refreshes once for concurrent callers and saves the new token', async () => {
    const s = mem(); saveSession({ token: 'old', refresh: 'r' }, s)
    const post = vi.fn(async () => ({ status: 200, data: { success: true, jwtToken: 'new' } }))
    const [a, b] = await Promise.all([refreshAccessToken(post, s), refreshAccessToken(post, s)])
    expect(a).toBe('new'); expect(b).toBe('new')
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/auth/refresh', { refreshToken: 'r' })
    expect(readSession(s).token).toBe('new')
  })
  it('clears the session when refresh fails or there is no refresh token', async () => {
    const s = mem(); saveSession({ token: 'old', refresh: 'r' }, s)
    expect(await refreshAccessToken(async () => ({ status: 401, data: {} }), s)).toBeNull()
    expect(readSession(s).token).toBeNull()
    const s2 = mem(); saveSession({ token: 'old' }, s2)
    const post = vi.fn()
    expect(await refreshAccessToken(post, s2)).toBeNull()
    expect(post).not.toHaveBeenCalled()
  })
  it('clears the session when the club refuses the refresh token (400 / 401)', async () => {
    for (const status of [400, 401]) {
      const s = mem(); saveSession({ token: 'old', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } }, s)
      expect(await refreshAccessToken(async () => ({ status, data: { error: 'invalid_refresh' } }), s)).toBeNull()
      expect(readSession(s)).toEqual({ token: null, refresh: null, user: null })
    }
  })
  it('keeps the session when the club cannot answer (502, 503, 500, 429)', async () => {
    for (const [status, data] of [[502, { error: 'api_unreachable' }], [503, {}], [500, { error: 'internal_error' }], [429, {}]] as const) {
      const s = mem(); saveSession({ token: 'old', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } }, s)
      expect(await refreshAccessToken(async () => ({ status, data }), s)).toBeNull()
      expect(readSession(s)).toEqual({ token: 'old', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } })
    }
  })
  it('keeps the session on a network error during refresh', async () => {
    const s = mem(); saveSession({ token: 'old', refresh: 'r' }, s)
    const post = vi.fn(async () => { throw Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }) })
    expect(await refreshAccessToken(post, s)).toBeNull()
    expect(readSession(s).token).toBe('old')
    expect(readSession(s).refresh).toBe('r')
  })
})
