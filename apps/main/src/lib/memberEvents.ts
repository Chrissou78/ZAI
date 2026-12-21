// Event registration as the signed-in member: the club registers and charges, the main site only relays.
import { NextResponse, type NextRequest } from 'next/server'
import { MEMBER_COOKIE, apiBase, clearedCookie } from '@/lib/member'
import { sameOrigin } from '@/lib/sameOrigin'

const TIMEOUT_MS = 15_000

export const enc = encodeURIComponent

type ClubData = { success?: boolean; error?: unknown; data?: any } | null

const answer = (body: unknown, status = 200) => {
  const res = NextResponse.json(body, { status })
  res.headers.set('cache-control', 'no-store')
  return res
}

/**
 * Calls `path` on the club as the member in the zai_member cookie and maps the answer:
 * no cookie or a session the club rejects → 401 signed_out (cookie cleared); club down or 5xx → 502
 * club_unavailable; a club refusal (4xx) → the same status with the club's message; success → pick(data).
 * POSTs must come from this site.
 */
export async function asMember(
  req: NextRequest,
  path: string,
  { method = 'GET', pick }: { method?: 'GET' | 'POST'; pick: (d: NonNullable<ClubData>) => unknown },
): Promise<NextResponse> {
  if (method === 'POST' && !sameOrigin(req)) return answer({ error: 'forbidden' }, 403)
  const jwt = req.cookies.get(MEMBER_COOKIE)?.value
  if (!jwt) return answer({ error: 'signed_out' }, 401)

  let status: number
  let data: ClubData = null
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/json', ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
      body: method === 'POST' ? '{}' : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
    status = res.status
    try {
      data = await res.json()
    } catch {}
  } catch (err) {
    console.error(`member events: club unreachable for ${method} ${path.split('/').slice(0, 3).join('/')}:`, err instanceof Error ? err.name : 'unknown error')
    return answer({ error: 'club_unavailable' }, 502)
  }

  if (status === 401) {
    const res = answer({ error: 'signed_out' }, 401)
    res.cookies.set(clearedCookie(req))
    return res
  }
  if (status >= 500 || !data || typeof data !== 'object') {
    console.error('member events: club answered with status', status)
    return answer({ error: 'club_unavailable' }, 502)
  }
  if (status >= 400 || data.success !== true) {
    const error = typeof data.error === 'string' && data.error ? data.error : 'request_failed'
    return answer({ error }, status >= 400 ? status : 400)
  }
  return answer(pick(data))
}
