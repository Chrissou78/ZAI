import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { jwtMaxAge, displayName } from '@/lib/member'
import { POST, DELETE } from '@/app/api/member/session/route'
import { GET } from '@/app/api/member/me/route'

const API = 'https://zai.onchainlabs.ch'

function jwt(payload: object) {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b({ alg: 'HS256' })}.${b(payload)}.sig`
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/member/session', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
const meReq = (cookie?: string) =>
  new NextRequest('http://localhost/api/member/me', { headers: cookie ? { cookie: `zai_member=${cookie}` } : {} })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('ZAI_API_URL', '')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('jwtMaxAge', () => {
  it('uses the remaining life from exp', () => {
    const now = 1_000_000
    expect(jwtMaxAge(jwt({ exp: now + 1800 }), now * 1000)).toBe(1800)
  })
  it('falls back to 3600 for garbage, missing or expired exp', () => {
    expect(jwtMaxAge('nonsense')).toBe(3600)
    expect(jwtMaxAge(jwt({}))).toBe(3600)
    expect(jwtMaxAge(jwt({ exp: 5 }), 10_000_000)).toBe(3600)
  })
})

describe('displayName', () => {
  it('prefers given and family name', () => {
    expect(displayName({ givenName: 'Ada', familyName: 'Lovelace', email: 'a@b.ch' })).toBe('Ada Lovelace')
  })
  it('never prints an email address', () => {
    expect(displayName({ givenName: 'a.b@x.ch', familyName: 'a.b@x.ch', email: 'a.b@x.ch' })).toBe('A B')
    expect(displayName({})).toBe('Member')
  })
})

describe('POST /api/member/session', () => {
  it('forwards the body upstream and sets the cookie', async () => {
    const token = jwt({ exp: Math.floor(Date.now() / 1000) + 1800 })
    fetchMock.mockResolvedValue(json({ success: true, jwtToken: token, user: { givenName: 'Ada', email: 'ada@x.ch', wallet: '0x1' } }))
    const res = await POST(post({ token: 't', userId: 'u', wallet: '0xw' }))
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/api/auth/login`)
    const init = fetchMock.mock.calls[0][1]
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ token: 't', userId: 'u', wallet: '0xw' })
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ user: { name: 'Ada', email: 'ada@x.ch' } })
    const c = res.cookies.get('zai_member')!
    expect(c.value).toBe(token)
    expect(c.httpOnly).toBe(true)
    expect(c.sameSite).toBe('lax')
    expect(c.path).toBe('/')
    expect(c.maxAge).toBeGreaterThan(1700)
    expect(c.maxAge).toBeLessThanOrEqual(1800)
    expect(c.secure).toBeFalsy() // test env is not production
  })
  it('is secure in production with no override', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    fetchMock.mockImplementation(async () => json({ success: true, jwtToken: jwt({}), user: {} }))
    expect((await POST(post({ token: 't', userId: 'u' }))).cookies.get('zai_member')!.secure).toBe(true)
  })
  it('stays secure behind https even with COOKIE_SECURE=false', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('COOKIE_SECURE', 'false')
    fetchMock.mockImplementation(async () => json({ success: true, jwtToken: jwt({}), user: {} }))
    const res = await POST(post({ token: 't', userId: 'u' }, { 'x-forwarded-proto': 'https, http' }))
    expect(res.cookies.get('zai_member')!.secure).toBe(true)
  })
  it('COOKIE_SECURE=false turns secure off for plain http', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('COOKIE_SECURE', 'false')
    fetchMock.mockImplementation(async () => json({ success: true, jwtToken: jwt({}), user: {} }))
    expect((await POST(post({ token: 't', userId: 'u' }))).cookies.get('zai_member')!.secure).toBe(false)
  })
  it('honours ZAI_API_URL', async () => {
    vi.stubEnv('ZAI_API_URL', 'http://example.test/')
    fetchMock.mockResolvedValue(json({ success: true, jwtToken: jwt({}), user: {} }))
    await POST(post({ token: 't', userId: 'u' }))
    expect(fetchMock.mock.calls[0][0]).toBe('http://example.test/api/auth/login')
  })
  it('returns 401 when upstream says not successful, with no cookie', async () => {
    fetchMock.mockResolvedValue(json({ success: false, error: 'no' }, 401))
    const res = await POST(post({ token: 't', userId: 'u' }))
    expect(res.status).toBe(401)
    expect(res.cookies.get('zai_member')).toBeUndefined()
  })
  it('returns 502 club_unavailable when fetch throws', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    const res = await POST(post({ token: 't', userId: 'u' }))
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'club_unavailable' })
  })
  it('returns 400 for an invalid body without calling upstream', async () => {
    for (const b of ['not json', {}, { userId: 'u' }, { token: '' }, { token: 1, userId: 'u' }]) {
      expect((await POST(post(b))).status).toBe(400)
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('forwards without userId and still succeeds', async () => {
    fetchMock.mockResolvedValue(json({ success: true, jwtToken: jwt({}), user: { email: 'a@b.ch' } }))
    const res = await POST(post({ token: 't', userId: '', wallet: 5 }))
    expect(res.status).toBe(200)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: 't' })
  })
  it('treats an upstream 500 with a JSON error as login_failed (401)', async () => {
    fetchMock.mockResolvedValue(json({ error: 'token rejected' }, 500))
    const res = await POST(post({ token: 't' }))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'login_failed' })
  })
  it('treats a non-JSON upstream 5xx as club_unavailable (502)', async () => {
    fetchMock.mockResolvedValue(new Response('<html>bad gateway</html>', { status: 502 }))
    expect((await POST(post({ token: 't' }))).status).toBe(502)
  })
  it('maps upstream 429 to too_many_attempts', async () => {
    fetchMock.mockResolvedValue(json({ error: 'slow down' }, 429))
    const res = await POST(post({ token: 't' }))
    expect(res.status).toBe(429)
    expect(await res.json()).toEqual({ error: 'too_many_attempts' })
  })
  it('rejects a non-JSON content type with 415', async () => {
    const res = await POST(post({ token: 't' }, { 'content-type': 'text/plain' }))
    expect(res.status).toBe(415)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects a foreign Origin with 403, allows a matching one, prefers x-forwarded-host', async () => {
    fetchMock.mockImplementation(async () => json({ success: true, jwtToken: jwt({}), user: {} }))
    expect((await POST(post({ token: 't' }, { origin: 'https://evil.example', host: 'zai.ch' }))).status).toBe(403)
    expect((await POST(post({ token: 't' }, { origin: 'https://zai.ch', host: 'zai.ch' }))).status).toBe(200)
    expect((await POST(post({ token: 't' }, { origin: 'https://zai.ch', host: 'internal:3000', 'x-forwarded-host': 'zai.ch' }))).status).toBe(200)
    expect((await POST(post({ token: 't' }, { origin: 'https://zai.ch', host: 'zai.ch', 'x-forwarded-host': 'other.ch' }))).status).toBe(403)
  })
  it('only forwards the known fields', async () => {
    fetchMock.mockResolvedValue(json({ success: true, jwtToken: jwt({}), user: {} }))
    await POST(post({ token: 't', userId: 'u', evil: 'x' }))
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: 't', userId: 'u' })
  })
})

describe('DELETE /api/member/session', () => {
  it('clears the cookie', async () => {
    const res = await DELETE(new NextRequest('http://localhost/api/member/session', { method: 'DELETE' }))
    expect(res.status).toBe(200)
    const c = res.cookies.get('zai_member')!
    expect(c.value).toBe('')
    expect(c.maxAge).toBe(0)
  })
})

describe('GET /api/member/me', () => {
  it('is 401 without a cookie and never calls upstream', async () => {
    const res = await GET(meReq())
    expect(res.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('maps upstream data to name, email, points, tier', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('/api/users/me')
        ? json({ success: true, data: { givenName: 'Ada', familyName: 'Lovelace', email: 'ada@x.ch' } })
        : json({ success: true, data: { balance: 420, tier: 'Silver' } }),
    )
    const res = await GET(meReq('tok'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ name: 'Ada Lovelace', email: 'ada@x.ch', points: 420, tier: 'Silver' })
    const urls = fetchMock.mock.calls.map((c) => c[0])
    expect(urls).toContain(`${API}/api/users/me`)
    expect(urls).toContain(`${API}/api/store/rewards/balance`)
    for (const c of fetchMock.mock.calls) expect(c[1].headers.Authorization).toBe('Bearer tok')
  })
  it('reports a null tier below the first threshold', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('/api/users/me') ? json({ success: true, data: { name: 'Bo', email: 'b@x.ch' } }) : json({ success: true, data: { balance: 0, tier: null } }),
    )
    expect(await (await GET(meReq('tok'))).json()).toEqual({ name: 'Bo', email: 'b@x.ch', points: 0, tier: null })
  })
  it('returns null points and tier when the balance call fails', async () => {
    const profileBody = { success: true, data: { name: 'Bo', email: 'b@x.ch' } }
    for (const bad of [() => json({ error: 'x' }, 500), () => new Response('oops', { status: 200 }), () => json({ success: true })]) {
      fetchMock.mockImplementation(async (url: string) => (url.endsWith('/api/users/me') ? json(profileBody) : bad()))
      const res = await GET(meReq('tok'))
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ name: 'Bo', email: 'b@x.ch', points: null, tier: null })
    }
  })
  it('clears the cookie when only the balance call returns 401', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith('/api/users/me') ? json({ success: true, data: { name: 'Bo' } }) : json({ error: 'expired' }, 401),
    )
    const res = await GET(meReq('tok'))
    expect(res.status).toBe(401)
    expect(res.cookies.get('zai_member')!.maxAge).toBe(0)
  })
  it('clears the cookie on a 401 from upstream', async () => {
    fetchMock.mockResolvedValue(json({ error: 'expired' }, 401))
    const res = await GET(meReq('tok'))
    expect(res.status).toBe(401)
    expect(res.cookies.get('zai_member')!.maxAge).toBe(0)
  })
  it('returns 502 when upstream is unreachable', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    const res = await GET(meReq('tok'))
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'club_unavailable' })
  })
})
