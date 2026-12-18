import { NextResponse, type NextRequest } from 'next/server'
import { clubJson } from '@/lib/clubApi'
import { clientIp, createRateLimiter } from '@/lib/rateLimit'

/* POST /api/ski-request → club POST /api/shop/ski-requests (stores it and e-mails the team). */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

// A person sends one or two; this stops a script, not a visitor who mistyped.
const limiter = createRateLimiter({ max: 5, windowMs: 10 * 60_000, maxKeys: 10_000 })

const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 500) : '')

export async function POST(req: NextRequest) {
  if (!limiter.hit(clientIp(req.headers))) {
    return NextResponse.json({ success: false, error: 'too_many_requests' }, { status: 429, headers: NO_STORE })
  }
  let body: unknown = {}
  try { body = await req.json() } catch {}
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  // The hidden "company" field is left empty by people and filled in by bots:
  // answer as if it went through, so the bot learns nothing.
  if (text(b.company).trim()) return NextResponse.json({ success: true }, { headers: NO_STORE })
  try {
    const r = await clubJson('/api/shop/ski-requests', {
      method: 'POST',
      body: { name: text(b.name), email: text(b.email), phone: text(b.phone), ski: text(b.ski) },
    })
    if (r.status === 200 && r.body?.success) return NextResponse.json({ success: true }, { headers: NO_STORE })
    if (r.status === 400 && r.body?.error === 'invalid_request') {
      return NextResponse.json({ success: false, error: 'invalid_request', fields: r.body.fields ?? [] }, { status: 400, headers: NO_STORE })
    }
    console.error('ski-request: club answered', r.status, r.body?.error ?? '')
  } catch (e) {
    console.error('ski-request:', e instanceof Error ? e.message : 'unknown error')
  }
  return NextResponse.json({ success: false, error: 'unavailable' }, { status: 502, headers: NO_STORE })
}