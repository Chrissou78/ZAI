/*
 * The admin's own session: access token, refresh token and the signed-in user,
 * kept under admin-only keys so a club session on another subdomain never
 * mixes in. Pure functions over a Storage so they can be tested without a
 * browser.
 */

export type AdminUser = { id: string; name: string; email: string; role: string; wallet?: string }

type KeyStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const TOKEN = 'zai_admin_token'
const REFRESH = 'zai_admin_refresh'
const USER = 'zai_admin_user'

function defaultStorage(): KeyStore {
  return localStorage
}

export function readSession(storage: KeyStore = defaultStorage()): {
  token: string | null
  refresh: string | null
  user: AdminUser | null
} {
  let user: AdminUser | null = null
  const raw = storage.getItem(USER)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      user = parsed && typeof parsed === 'object' ? (parsed as AdminUser) : null
    } catch {
      user = null
    }
  }
  return { token: storage.getItem(TOKEN), refresh: storage.getItem(REFRESH), user }
}

/** `refresh` / `user` left undefined keep what is stored; null removes it. */
export function saveSession(
  s: { token: string; refresh?: string | null; user?: AdminUser | null },
  storage: KeyStore = defaultStorage(),
): void {
  storage.setItem(TOKEN, s.token)
  if (s.refresh !== undefined) {
    if (s.refresh) storage.setItem(REFRESH, s.refresh)
    else storage.removeItem(REFRESH)
  }
  if (s.user !== undefined) {
    if (s.user) storage.setItem(USER, JSON.stringify(s.user))
    else storage.removeItem(USER)
  }
}

export function clearSession(storage: KeyStore = defaultStorage()): void {
  storage.removeItem(TOKEN)
  storage.removeItem(REFRESH)
  storage.removeItem(USER)
}

export function isAdminRole(role?: string): boolean {
  return role === 'admin' || role === 'owner'
}

export type PostFn = (url: string, body: unknown) => Promise<{ status: number; data: any }>

let inflight: Promise<string | null> | null = null

/**
 * Trades the refresh token for a new access token. Concurrent callers (several
 * requests hitting 401 at once) share one request. Returns null when no token
 * came back. The session is cleared only when the club refused the refresh
 * token (400/401) or there is none; a club restart, rate limit or network
 * failure keeps it, so the caller can tell the two apart by whether a refresh
 * token is still stored.
 */
export function refreshAccessToken(post: PostFn, storage: KeyStore = defaultStorage()): Promise<string | null> {
  if (inflight) return inflight
  inflight = (async () => {
    const { refresh } = readSession(storage)
    if (!refresh) {
      clearSession(storage)
      return null
    }
    try {
      const res = await post('/auth/refresh', { refreshToken: refresh })
      const token = res.status === 200 ? res.data?.jwtToken : null
      if (typeof token === 'string' && token) {
        saveSession({ token }, storage)
        return token
      }
      if (res.status === 400 || res.status === 401) clearSession(storage)
    } catch {
      /* network failure: the club may be restarting, keep the session */
    }
    return null
  })().finally(() => {
    inflight = null
  })
  return inflight
}
