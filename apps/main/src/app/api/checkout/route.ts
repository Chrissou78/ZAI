import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE } from '@/lib/member'
import { clubJson } from '@/lib/clubApi'

/* POST /api/checkout → club POST /api/shop/checkout (prices and stock are decided there). */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(req: NextRequest) {
  let body: unknown = {}
  try { body = await req.json() } catch {}
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  try {
    const r = await clubJson('/api/shop/checkout', {
      method: 'POST',
      body: { lines: b.lines, contact: b.contact },
      jwt: req.cookies.get(MEMBER_COOKIE)?.value,
    })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}