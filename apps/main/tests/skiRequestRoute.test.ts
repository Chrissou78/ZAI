import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/ski-request/route'

const API = 'http://club.test'
const good = { name: 'Ria Test', email: 'ria@example.ch', phone: '+41 79 111 22 33', ski: 'titan' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const req = (body: unknown, ip = '203.0.113.7') =>
  new NextRequest('http://localhost/api/ski-request', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ZAI_API_URL', API)
  vi.stubEnv('REVALIDATE_SECRET', 'shared')
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('POST /api/ski-request', () => {
  it('forwards only the four fields to the club with the main-site secret', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: { id: 'r1' } }))
    const r = await POST(req({ ...good, extra: 'x' }, '203.0.113.1'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ success: true })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`${API}/api/shop/ski-requests`)
    expect(init.headers['x-main-site-secret']).toBe('shared')
    expect(JSON.parse(init.body)).toEqual(good)
    expect(r.headers.get('cache-control')).toBe('no-store')
  })

  it('passes field problems through', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'invalid_request', fields: ['ski'] }, 400))
    const r = await POST(req(good, '203.0.113.2'))
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ success: false, error: 'invalid_request', fields: ['ski'] })
  })

  it('answers a filled honeypot as if sent, without calling the club', async () => {
    const r = await POST(req({ ...good, company: 'Spam Inc' }, '203.0.113.3'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ success: true })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('allows 5 requests per address per 10 minutes', async () => {
    fetchMock.mockImplementation(async () => json({ success: true, data: { id: 'r' } }))
    for (let i = 0; i < 5; i++) expect((await POST(req(good, '203.0.113.4'))).status).toBe(200)
    const sixth = await POST(req(good, '203.0.113.4'))
    expect(sixth.status).toBe(429)
    expect((await POST(req(good, '203.0.113.5'))).status).toBe(200)
  })

  it('says unavailable when the club cannot be reached', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    const r = await POST(req(good, '203.0.113.6'))
    expect(r.status).toBe(502)
    expect((await r.json()).error).toBe('unavailable')
  })
})