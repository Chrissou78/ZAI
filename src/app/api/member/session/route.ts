import { NextResponse, type NextRequest } from 'next/server'
import { clearedCookie, clubLogin, displayName, jwtMaxAge, memberCookie } from '@/lib/member'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }
  const { token, userId, wallet } = body ?? {}
  if (typeof token !== 'string' || !token || typeof userId !== 'string' || !userId || (wallet !== undefined && typeof wallet !== 'string')) {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }
  const forward: { token: string; userId: string; wallet?: string } = { token, userId }
  if (wallet) forward.wallet = wallet

  let up
  try {
    up = await clubLogin(forward)
  } catch {
    return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  }
  const jwt = up.data?.jwtToken
  if (up.status >= 500) return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  if (!up.data?.success || typeof jwt !== 'string' || !jwt) {
    return NextResponse.json({ error: 'login_failed' }, { status: 401 })
  }
  const res = NextResponse.json({ user: { name: displayName(up.data.user), email: String(up.data.user?.email ?? '') } })
  res.cookies.set(memberCookie(jwt, jwtMaxAge(jwt)))
  return res
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(clearedCookie())
  return res
}
