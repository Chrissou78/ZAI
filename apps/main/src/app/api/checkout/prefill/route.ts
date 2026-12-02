import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE } from '@/lib/member'
import { clubJson } from '@/lib/clubApi'

/* GET /api/checkout/prefill → the signed-in member's saved details, or { contact: null }. */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }
const s = (v: unknown) => (typeof v === 'string' ? v : '')

export async function GET(req: NextRequest) {
  const jwt = req.cookies.get(MEMBER_COOKIE)?.value
  if (!jwt) return NextResponse.json({ contact: null }, { headers: NO_STORE })
  try {
    const r = await clubJson('/api/users/me', { method: 'GET', jwt })
    const u = r.status === 200 ? r.body?.data : null
    if (!u) return NextResponse.json({ contact: null }, { headers: NO_STORE })
    return NextResponse.json({
      contact: {
        email: s(u.email), firstName: s(u.givenName), familyName: s(u.familyName), street: s(u.address),
        postcode: s(u.postalCode), city: s(u.city), phone: s(u.phoneNumber),
      },
    }, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ contact: null }, { headers: NO_STORE })
  }
}