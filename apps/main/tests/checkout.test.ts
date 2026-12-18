import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import {
  claimPaidOrder, contactErrors, checkoutLines, doneHref, isShort, keepShort, markShort, PAID_ORDER_KEY, releaseHold, type Contact,
} from '@/lib/checkout'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'
import { POST as start } from '@/app/api/checkout/route'
import { POST as confirm } from '@/app/api/checkout/confirm/route'
import { POST as cancel } from '@/app/api/checkout/cancel/route'
import { GET as prefill } from '@/app/api/checkout/prefill/route'

const API = 'http://club.test'
const good: Contact = { email: 'a@b.ch', firstName: 'A', familyName: 'B', street: 'S 1', postcode: '8000', city: 'Z', country: 'CH', phone: '079' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const req = (url: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) =>
  new NextRequest(`http://localhost${url}`, {
    method: init.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(init.cookie ? { cookie: `zai_member=${init.cookie}` } : {}), ...init.headers },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ZAI_API_URL', API)
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('contactErrors', () => {
  it('accepts a complete Swiss address', () => expect(contactErrors(good)).toEqual([]))
  it('names empty, too long and malformed fields', () => {
    expect(contactErrors({ ...good, email: 'x', postcode: '123', city: ' ', phone: '1'.repeat(41) }).sort())
      .toEqual(['city', 'email', 'phone', 'postcode'])
  })
  it('checks the postcode by country and refuses unshippable countries', () => {
    expect(contactErrors({ ...good, country: 'GB', postcode: 'SW1A 1AA' })).toEqual([])
    expect(contactErrors({ ...good, country: 'US', postcode: '' })).toEqual([])
    expect(contactErrors({ ...good, country: 'DE', postcode: '' })).toEqual(['postcode'])
    expect(contactErrors({ ...good, country: 'RU' })).toEqual(['country'])
  })
})

describe('checkoutLines', () => {
  const line = (variantId: string, qty: number) => ({ variantId, slug: 's', qty, snapshot: { name: 'n', label: '—', img: '', price: 1 } })
  it('sends ids and quantities, leaving out lines no longer available', () => {
    const fresh = { b: null, c: { slug: 's', name: 'n', label: '—', img: '', price: 1, inStock: false, low: false } }
    expect(checkoutLines([line('a', 2), line('b', 1), line('c', 1)], fresh)).toEqual([{ variantId: 'a', qty: 2 }])
  })
})

describe('POST /api/checkout', () => {
  it('forwards to the club with the member token and passes the answer through', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { orderId: 'o1' } }))
    const r = await start(req('/api/checkout', { method: 'POST', body: { lines: [{ variantId: 'v', qty: 1 }], contact: good }, cookie: 'jwt1' }))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ success: true, data: { orderId: 'o1' } })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/shop/checkout`)
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer jwt1')
    expect(JSON.parse(init.body)).toEqual({ lines: [{ variantId: 'v', qty: 1 }], contact: good })
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('passes a 409 with the unavailable variants through', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'unavailable', variantIds: ['v'] }, 409))
    const r = await start(req('/api/checkout', { method: 'POST', body: { lines: [{ variantId: 'v', qty: 1 }], contact: good } }))
    expect(r.status).toBe(409)
    expect((await r.json()).variantIds).toEqual(['v'])
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined()
  })
  it('answers 502 when the club is unreachable or ZAI_API_URL is missing', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    expect((await start(req('/api/checkout', { method: 'POST', body: {} }))).status).toBe(502)
    vi.stubEnv('ZAI_API_URL', '')
    fetchMock.mockClear()
    expect((await start(req('/api/checkout', { method: 'POST', body: {} }))).status).toBe(502)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('sends the main-site secret to the club when REVALIDATE_SECRET is set, and none otherwise', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { orderId: 'o1' } }))
    const from = { 'x-forwarded-for': '198.51.100.1' }
    await start(req('/api/checkout', { method: 'POST', body: {}, headers: from }))
    expect(fetchMock.mock.calls[0][1].headers['x-main-site-secret']).toBeUndefined()
    vi.stubEnv('REVALIDATE_SECRET', 'shared-secret')
    await start(req('/api/checkout', { method: 'POST', body: {}, headers: from }))
    expect(fetchMock.mock.calls[1][1].headers['x-main-site-secret']).toBe('shared-secret')
  })
  it('allows 10 starts per address per 15 minutes, then answers 429 without calling the club', async () => {
    fetchMock.mockImplementation(async () => json({ success: true, data: { orderId: 'o1' } }))
    const from = (ip: string) => req('/api/checkout', { method: 'POST', body: {}, headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } })
    for (let i = 0; i < 10; i++) expect((await start(from('203.0.113.7'))).status).toBe(200)
    const r = await start(from('203.0.113.7'))
    expect(r.status).toBe(429)
    expect(await r.json()).toEqual({ success: false, error: 'too_many_requests' })
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(fetchMock).toHaveBeenCalledTimes(10)
    // Another address is not affected.
    expect((await start(from('203.0.113.8'))).status).toBe(200)
  })
})

describe('rate limit', () => {
  it('counts per key and starts again after the window', () => {
    const l = createRateLimiter({ max: 2, windowMs: 1000 })
    expect([l.hit('a', 0), l.hit('a', 10), l.hit('a', 20)]).toEqual([true, true, false])
    expect(l.hit('b', 20)).toBe(true)
    expect(l.hit('a', 1000)).toBe(true)
  })
  it('stays bounded: expired keys go, and the oldest go past the cap', () => {
    const l = createRateLimiter({ max: 1, windowMs: 1000, maxKeys: 3 })
    for (const k of ['a', 'b', 'c', 'd']) l.hit(k, 0)
    expect(l.size()).toBe(3)
    expect(l.hit('a', 1)).toBe(true) // 'a' was dropped for 'd': a fresh window
    l.hit('e', 2000)
    expect(l.size()).toBe(1)
  })
  it('reads the caller address from the proxy headers', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': ' 1.2.3.4 , 5.6.7.8', 'x-real-ip': '9.9.9.9' }))).toBe('1.2.3.4')
    expect(clientIp(new Headers({ 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9')
    expect(clientIp(new Headers())).toBe('unknown')
  })
})

describe('claimPaidOrder', () => {
  const memory = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
  }
  it('answers true once per order, so an old order page never empties a newer bag', () => {
    const s = memory()
    expect(claimPaidOrder(s, 'o-1')).toBe(true)
    expect(claimPaidOrder(s, 'o-1')).toBe(false)
    expect(claimPaidOrder(s, 'o-2')).toBe(true)
    expect(claimPaidOrder(s, 'o-1')).toBe(false)
    expect(JSON.parse(s.m.get(PAID_ORDER_KEY)!)).toEqual(['o-1', 'o-2'])
  })
  it('keeps only the last 20 orders and survives unreadable data', () => {
    const s = memory()
    for (let i = 0; i < 25; i++) claimPaidOrder(s, `o-${i}`)
    expect(JSON.parse(s.m.get(PAID_ORDER_KEY)!)).toHaveLength(20)
    s.m.set(PAID_ORDER_KEY, '{broken')
    expect(claimPaidOrder(s, 'o-x')).toBe(true)
  })
  it('answers true without storage, or when storage throws', () => {
    expect(claimPaidOrder(null, 'o-1')).toBe(true)
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
    expect(claimPaidOrder(broken, 'o-1')).toBe(true)
  })
})

describe('POST /api/checkout/confirm', () => {
  it('refuses malformed ids without calling the club', async () => {
    const r = await confirm(req('/api/checkout/confirm', { method: 'POST', body: { orderId: '../x', token: 't' } }))
    expect(r.status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('forwards the token', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { status: 'paid' } }))
    const r = await confirm(req('/api/checkout/confirm', { method: 'POST', body: { orderId: 'o-1', token: 'tok' } }))
    expect(r.status).toBe(200)
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/api/shop/orders/o-1/confirm`)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: 'tok' })
  })
})

describe('POST /api/checkout/cancel', () => {
  it('refuses malformed ids without calling the club', async () => {
    const r = await cancel(req('/api/checkout/cancel', { method: 'POST', body: { orderId: '../x', token: 't' } }))
    expect(r.status).toBe(404)
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('forwards the token and passes the answer through', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { status: 'cancelled' } }))
    const r = await cancel(req('/api/checkout/cancel', { method: 'POST', body: { orderId: 'o-1', token: 'tok' } }))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ success: true, data: { status: 'cancelled' } })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/shop/orders/o-1/cancel`)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ token: 'tok' })
    expect(r.headers.get('cache-control')).toBe('no-store')
  })
  it('passes a 404 through and answers 502 when the club is unreachable', async () => {
    fetchMock.mockResolvedValueOnce(json({ success: false, error: 'not_found' }, 404))
    expect((await cancel(req('/api/checkout/cancel', { method: 'POST', body: { orderId: 'o-1', token: 'x' } }))).status).toBe(404)
    fetchMock.mockRejectedValueOnce(new Error('down'))
    expect((await cancel(req('/api/checkout/cancel', { method: 'POST', body: { orderId: 'o-1', token: 'x' } }))).status).toBe(502)
  })
})

describe('short lines (refused for the quantity asked)', () => {
  const line = (variantId: string, qty: number) => ({ variantId, slug: 's', qty, snapshot: { name: 'n', label: '—', img: '', price: 1 } })
  it('marks exactly the refused lines, with the quantity refused', () => {
    const bag = [line('a', 2), line('b', 1)]
    const short = markShort(bag, ['a', 'gone'])
    expect(short).toEqual({ a: 2 })
    expect(isShort(bag[0], short)).toBe(true)
    expect(isShort(bag[1], short)).toBe(false)
  })
  it('drops a mark when its quantity changes or the line is removed', () => {
    const short = markShort([line('a', 2), line('b', 3)], ['a', 'b'])
    expect(isShort(line('a', 1), short)).toBe(false)
    expect(keepShort([line('a', 1)], short)).toEqual({})
    expect(keepShort([line('a', 2)], short)).toEqual({ a: 2 })
  })
})

describe('releaseHold', () => {
  const s = { orderId: 'o-1', token: 'tok' }
  it('posts to the cancel route and answers the order status', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { status: 'cancelled' } }))
    expect(await releaseHold(s)).toBe('cancelled')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/checkout/cancel')
    expect(JSON.parse(init.body)).toEqual({ orderId: 'o-1', token: 'tok' })
    fetchMock.mockResolvedValue(json({ success: true, data: { status: 'paid' } }))
    expect(await releaseHold(s)).toBe('paid')
  })
  it('answers null when the shop cannot be asked, so the buyer is never blocked', async () => {
    fetchMock.mockResolvedValueOnce(json({ success: false, error: 'shop_unavailable' }, 502))
    expect(await releaseHold(s)).toBeNull()
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    expect(await releaseHold(s)).toBeNull()
    fetchMock.mockResolvedValueOnce(new Response('not json', { status: 200 }))
    expect(await releaseHold(s)).toBeNull()
  })
  it('builds the order page link', () => {
    expect(doneHref({ orderId: 'o 1', token: 'a&b' })).toBe('/checkout/done?order=o%201&t=a%26b')
  })
})

describe('GET /api/checkout/prefill', () => {
  it('is empty when signed out', async () => {
    expect(await (await prefill(req('/api/checkout/prefill'))).json()).toEqual({ contact: null })
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('maps the member profile', async () => {
    fetchMock.mockResolvedValue(json({ data: { email: 'm@zai.ch', givenName: 'Mia', familyName: 'Z', address: 'Alp 3', postalCode: '7000', city: 'Chur' } }))
    const body = await (await prefill(req('/api/checkout/prefill', { cookie: 'jwt' }))).json()
    expect(body.contact).toEqual({ email: 'm@zai.ch', firstName: 'Mia', familyName: 'Z', street: 'Alp 3', postcode: '7000', city: 'Chur', phone: '' })
  })
  it('is empty when the club says the session ended', async () => {
    fetchMock.mockResolvedValue(json({ error: 'x' }, 401))
    expect(await (await prefill(req('/api/checkout/prefill', { cookie: 'jwt' }))).json()).toEqual({ contact: null })
  })
})