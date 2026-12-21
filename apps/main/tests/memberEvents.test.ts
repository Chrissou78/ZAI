import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as status } from '@/app/api/member/events/[id]/route'
import { POST as register } from '@/app/api/member/events/[id]/register/route'
import { POST as pay } from '@/app/api/member/events/[id]/pay/route'
import { POST as confirm } from '@/app/api/member/events/payments/[paymentId]/confirm/route'

const API = 'http://club.test'
const JWT = 'member.jwt.token'
const json = (body: unknown, s = 200) => new Response(JSON.stringify(body), { status: s, headers: { 'content-type': 'application/json' } })
const req = (path: string, { method = 'GET', cookie = true, origin }: { method?: string; cookie?: boolean; origin?: string } = {}) => {
  const headers: Record<string, string> = { host: 'localhost' }
  if (cookie) headers.cookie = `zai_member=${JWT}`
  if (origin) headers.origin = origin
  if (method !== 'GET') headers['content-type'] = 'application/json'
  return new NextRequest(`http://localhost${path}`, { method, headers, body: method === 'GET' ? undefined : '{}' })
}
const id = (v: string) => ({ params: Promise.resolve({ id: v }) })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ZAI_API_URL', API)
  vi.stubEnv('VITE_STRIPE_PUBLIC_KEY', 'pk_test_x')
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('member event routes', () => {
  it('asks signed-out visitors to sign in, without calling the club', async () => {
    const r = await status(req('/api/member/events/e1', { cookie: false }), id('e1'))
    expect(r.status).toBe(401)
    expect(await r.json()).toEqual({ error: 'signed_out' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reads the member\'s place on an event from the club', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { id: 'e 1', registered: true, full: false, price: 1555, discountPrice: 1200 } }))
    const r = await status(req('/api/member/events/e%201'), id('e 1'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ registered: true, full: false, price: 1200 })
    expect(r.headers.get('cache-control')).toBe('no-store')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/events/e%201`)
    expect(init.headers.Authorization).toBe(`Bearer ${JWT}`)
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('signs the visitor out when the club no longer accepts the session', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'Invalid token' }, 401))
    const r = await status(req('/api/member/events/e1'), id('e1'))
    expect(r.status).toBe(401)
    expect(await r.json()).toEqual({ error: 'signed_out' })
    expect(r.cookies.get('zai_member')?.value).toBe('')
  })

  it('registers for a free event', async () => {
    fetchMock.mockResolvedValue(json({ success: true, message: 'Registered successfully' }))
    const r = await register(req('/api/member/events/e1/register', { method: 'POST' }), id('e1'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ registered: true })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/events/e1/register`)
    expect(init.method).toBe('POST')
  })

  it('passes the club\'s refusal through', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'This event is full.' }, 409))
    const r = await register(req('/api/member/events/e1/register', { method: 'POST' }), id('e1'))
    expect(r.status).toBe(409)
    expect(await r.json()).toEqual({ error: 'This event is full.' })
  })

  it('says the club cannot be reached when it is down or answers 5xx', async () => {
    fetchMock.mockRejectedValueOnce(new Error('down'))
    expect((await register(req('/api/member/events/e1/register', { method: 'POST' }), id('e1'))).status).toBe(502)
    fetchMock.mockResolvedValueOnce(json({ success: false, error: 'boom' }, 500))
    const r = await register(req('/api/member/events/e1/register', { method: 'POST' }), id('e1'))
    expect(r.status).toBe(502)
    expect(await r.json()).toEqual({ error: 'club_unavailable' })
  })

  it('refuses a POST from another site', async () => {
    const r = await register(req('/api/member/events/e1/register', { method: 'POST', origin: 'https://evil.test' }), id('e1'))
    expect(r.status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('starts a payment with no voucher and hands over what Stripe needs', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { clientSecret: 'cs_1', paymentId: 'p1', amount: 1555, currency: 'chf', stripeAccount: 'acct_1', listAmount: 1555 } }))
    const r = await pay(req('/api/member/events/e1/pay', { method: 'POST' }), id('e1'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ clientSecret: 'cs_1', paymentId: 'p1', amount: 1555, stripeAccount: 'acct_1', publishableKey: 'pk_test_x' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/events/e1/payment-intent`)
    expect(JSON.parse(init.body)).toEqual({})
  })

  it('takes no payment when the site has no Stripe key', async () => {
    vi.stubEnv('VITE_STRIPE_PUBLIC_KEY', '')
    const r = await pay(req('/api/member/events/e1/pay', { method: 'POST' }), id('e1'))
    expect(r.status).toBe(503)
    expect(await r.json()).toEqual({ error: 'payments_unavailable' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('confirms a payment with the club', async () => {
    fetchMock.mockResolvedValue(json({ success: true, message: 'Registered successfully' }))
    const r = await confirm(req('/api/member/events/payments/p1/confirm', { method: 'POST' }), { params: Promise.resolve({ paymentId: 'p1' }) })
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ registered: true })
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/api/events/payments/p1/confirm`)
  })
})
