import { NextResponse, type NextRequest } from 'next/server'
import { clearedCookie, clubLogin, displayName, jwtMaxAge, memberCookie } from '@/lib/member'

export const dynamic = 'force-dynamic'

const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.length > 0

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host).split(',')[0].trim().toLowerCase()
  try {
    return new URL(origin).host.toLowerCase() === host
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ error: 'unsupported_media_type' }, { status: 415 })
  }
  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }
  if (!body || !nonEmpty(body.token)) return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  const forward: { token: string; userId?: string; wallet?: string } = { token: body.token }
  if (nonEmpty(body.userId)) forward.userId = body.userId
  if (nonEmpty(body.wallet)) forward.wallet = body.wallet

  let up
  try {
    up = await clubLogin(forward)
  } catch (err) {
    console.error('member/session: club unreachable:', err instanceof Error ? err.name : 'unknown error')
    return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  }
  if (up.status === 429) return NextResponse.json({ error: 'too_many_attempts' }, { status: 429 })
  const jwt = up.data?.jwtToken
  if (up.data?.success && nonEmpty(jwt)) {
    const res = NextResponse.json({ user: { name: displayName(up.data.user), email: String(up.data.user?.email ?? '') } })
    res.cookies.set(memberCookie(req, jwt, jwtMaxAge(jwt)))
    return res
  }
  // A JSON error body means the club answered (e.g. WalletTwo rejected the token); no body on 5xx means it is down.
  if (up.status >= 500 && !(up.data && typeof up.data === 'object' && up.data.error)) {
    console.error('member/session: club answered with status', up.status)
    return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  }
  return NextResponse.json({ error: 'login_failed' }, { status: 401 })
}

export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(clearedCookie(req))
  return res
}
