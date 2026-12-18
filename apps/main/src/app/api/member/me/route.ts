import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE, clearedCookie, clubMe, displayName } from '@/lib/member'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const jwt = req.cookies.get(MEMBER_COOKIE)?.value
  if (!jwt) return NextResponse.json({ error: 'signed_out' }, { status: 401 })

  let r
  try {
    r = await clubMe(jwt)
  } catch (err) {
    console.error('member/me: club unreachable:', err instanceof Error ? err.name : 'unknown error')
    return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  }
  const { profile, rewards } = r
  if (profile.status === 401 || rewards.status === 401) {
    const res = NextResponse.json({ error: 'signed_out' }, { status: 401 })
    res.cookies.set(clearedCookie(req))
    return res
  }
  if (profile.status >= 500 || !profile.data?.data) {
    console.error('member/me: club answered without a profile, status', profile.status)
    return NextResponse.json({ error: 'club_unavailable' }, { status: 502 })
  }
  const u = profile.data.data
  const b = rewards.status < 500 ? rewards.data?.data : null
  return NextResponse.json({
    name: displayName(u),
    email: String(u.email ?? ''),
    points: b && typeof b.balance === 'number' ? b.balance : null,
    tier: b && typeof b.tier === 'string' ? b.tier : null,
  })
}
