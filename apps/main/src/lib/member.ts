// Server-side helpers for Experience Club accounts: upstream calls, cookie, name mapping.
export const MEMBER_COOKIE = 'zai_member'
const TIMEOUT_MS = 10_000

export function apiBase(): string {
  return (process.env.ZAI_API_URL || 'https://zai.onchainlabs.ch').replace(/\/+$/, '')
}

export type ClubUser = Record<string, unknown>

async function call(path: string, init: RequestInit) {
  const res = await fetch(`${apiBase()}${path}`, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  let data: any = null
  try {
    data = await res.json()
  } catch {}
  return { status: res.status, data }
}

export function clubLogin(body: { token: string; userId?: string; wallet?: string }) {
  return call('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function clubMe(jwt: string) {
  const headers = { Authorization: `Bearer ${jwt}`, Accept: 'application/json' }
  const [profile, rewards] = await Promise.all([
    call('/api/users/me', { headers }),
    call('/api/store/rewards/balance', { headers }),
  ])
  return { profile, rewards }
}

/** Remaining life of a JWT in seconds (payload decoded, not verified); 3600 when unknown. */
export function jwtMaxAge(jwt: string, nowMs = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'))
    const left = Math.floor(Number(payload.exp) - nowMs / 1000)
    if (Number.isFinite(left) && left > 0) return left
  } catch {}
  return 3600
}

let warned = false

type ReqLike = { headers: { get(name: string): string | null }; nextUrl?: { protocol: string } }

/** Secure is on for any https request (first x-forwarded-proto value wins); COOKIE_SECURE=false only relaxes it for plain-http production requests. */
export function cookieSecure(req: ReqLike): boolean {
  const proto = (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase()
  const https = proto === 'https' || req.nextUrl?.protocol === 'https:'
  const override = process.env.COOKIE_SECURE === 'false'
  if (override && !warned) {
    warned = true
    console.warn('COOKIE_SECURE=false is set: member cookies are not Secure on plain-http requests.')
  }
  if (https) return true
  if (process.env.NODE_ENV !== 'production') return false
  return !override
}

export function memberCookie(req: ReqLike, value: string, maxAge: number) {
  return { name: MEMBER_COOKIE, value, httpOnly: true, secure: cookieSecure(req), sameSite: 'lax' as const, path: '/', maxAge }
}

export function clearedCookie(req: ReqLike) {
  return memberCookie(req, '', 0)
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const isEmail = (v: string) => /\S+@\S+/.test(v)

/** What to call a member. Never returns an email address (WalletTwo puts it in the name fields until a profile exists). */
export function displayName(u: ClubUser | null | undefined): string {
  const given = str(u?.givenName)
  const family = str(u?.familyName)
  const real = [given, family].filter((s) => s && !isEmail(s)).join(' ')
  if (real) return real
  const name = str(u?.name)
  if (name && !isEmail(name)) return name
  const source = [given, family, name, str(u?.email)].find(Boolean) || ''
  const words = source
    .split('@')[0]
    .replace(/[._\-+]+/g, ' ')
    .replace(/\d+\s*$/, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase() + w.slice(1))
  return words.join(' ') || 'Member'
}
