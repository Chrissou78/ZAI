import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'

/*
 * The api client's 401 handling against a fake transport: a club that cannot answer the
 * refresh keeps the admin signed in and fails the request; a refused refresh signs out.
 */

type Reply = { status: number; data: unknown } | 'network'
let routes: Record<string, Reply[]> = {}

const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const reply = routes[config.url || '']?.shift()
  if (!reply) throw new Error(`no reply queued for ${config.url}`)
  if (reply === 'network') throw new AxiosError('Network Error', 'ERR_NETWORK', config)
  const response = { status: reply.status, statusText: '', data: reply.data, headers: {}, config }
  if (config.validateStatus && !config.validateStatus(reply.status)) {
    throw new AxiosError(`Request failed with status code ${reply.status}`, 'ERR_BAD_RESPONSE', config, undefined, response)
  }
  return response
}

function memStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

async function setup() {
  vi.resetModules()
  axios.defaults.adapter = adapter
  const win = new EventTarget()
  const signedOut = vi.fn()
  win.addEventListener('zai-admin:signed-out', signedOut)
  vi.stubGlobal('window', win)
  vi.stubGlobal('localStorage', memStorage())
  const session = await import('../src/lib/session')
  session.saveSession({ token: 'old', refresh: 'r', user: { id: 'u', name: 'A', email: 'a@z.ch', role: 'admin' } })
  const { api } = await import('../src/lib/api')
  const { errorText } = await import('../src/lib/errors')
  return { api, session, signedOut, errorText }
}

const t = (key: string) => key

describe('api client refresh', () => {
  const originalAdapter = axios.defaults.adapter
  beforeEach(() => {
    routes = {}
  })
  afterEach(() => {
    axios.defaults.adapter = originalAdapter
    vi.unstubAllGlobals()
  })

  it('a club restart during refresh keeps the session and fails the request without signing out', async () => {
    const { api, session, signedOut, errorText } = await setup()
    routes['/store/admin/deals'] = [{ status: 401, data: { error: 'Unauthorized' } }]
    routes['/auth/refresh'] = [{ status: 502, data: { error: 'api_unreachable' } }]
    const err = await api.get('/store/admin/deals').catch((e) => e)
    expect(err?.response?.status).toBe(502)
    expect(errorText(err, t, 'x')).toBe('admin.errors.unreachable')
    expect(signedOut).not.toHaveBeenCalled()
    expect(session.readSession().refresh).toBe('r')
  })

  it('a network error during refresh keeps the session too', async () => {
    const { api, session, signedOut, errorText } = await setup()
    routes['/store/admin/deals'] = [{ status: 401, data: {} }]
    routes['/auth/refresh'] = ['network']
    const err = await api.get('/store/admin/deals').catch((e) => e)
    expect(errorText(err, t, 'x')).toBe('admin.errors.unreachable')
    expect(signedOut).not.toHaveBeenCalled()
    expect(session.readSession().token).toBe('old')
  })

  it('a refused refresh token signs out', async () => {
    const { api, session, signedOut } = await setup()
    routes['/store/admin/deals'] = [{ status: 401, data: {} }]
    routes['/auth/refresh'] = [{ status: 401, data: { error: 'invalid_refresh' } }]
    const err = await api.get('/store/admin/deals').catch((e) => e)
    expect(err?.response?.status).toBe(401)
    expect(signedOut).toHaveBeenCalledTimes(1)
    expect(session.readSession().token).toBeNull()
  })

  it('a fresh token retries the request once', async () => {
    const { api, session, signedOut } = await setup()
    routes['/store/admin/deals'] = [{ status: 401, data: {} }, { status: 200, data: { success: true, data: [] } }]
    routes['/auth/refresh'] = [{ status: 200, data: { jwtToken: 'new' } }]
    const res = await api.get('/store/admin/deals')
    expect(res.status).toBe(200)
    expect(session.readSession().token).toBe('new')
    expect(signedOut).not.toHaveBeenCalled()
  })
})
