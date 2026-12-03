import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, NO_ACCESS_EVENT, SIGNED_OUT_EVENT } from '../lib/api'
import { clearSession, isAdminRole, readSession, saveSession, type AdminUser } from '../lib/session'
import { walletTwoLogout } from './walletTwo'

export type AuthStatus = 'loading' | 'signed-out' | 'no-access' | 'ready'

type AuthValue = {
  user: AdminUser | null
  status: AuthStatus
  /** True while sign-out is ending the WalletTwo session (status is 'loading'). */
  signingOut: boolean
  signIn: (token: string, userId: string, wallet?: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

function toAdminUser(raw: any): AdminUser {
  const full = [raw?.givenName, raw?.familyName].filter(Boolean).join(' ')
  const user: AdminUser = {
    id: String(raw?.id ?? raw?.userId ?? ''),
    name: String(raw?.name || full || raw?.email || ''),
    email: String(raw?.email || ''),
    role: String(raw?.role || 'member'),
  }
  const wallet = raw?.wallet || raw?.walletAddress
  if (wallet) user.wallet = String(wallet)
  return user
}

class NoAccess extends Error {}

/**
 * Who is signed in, and whether they may use the admin. The role always comes
 * from GET /auth/me (read from the database), never from the login response.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(() => readSession().user)
  const [status, setStatus] = useState<AuthStatus>(() => (readSession().token ? 'loading' : 'signed-out'))
  const signingOut = useRef(false)
  const [signingOutState, setSigningOut] = useState(false)

  /** Checks the stored session against the API and returns the verified user. */
  const verify = useCallback(async (): Promise<AdminUser> => {
    const res = await api.get('/auth/me')
    const me = toAdminUser(res.data?.data ?? res.data)
    if (!isAdminRole(me.role)) throw new NoAccess()
    const { token } = readSession()
    if (token) saveSession({ token, user: me })
    return me
  }, [])

  const denyAccess = useCallback(() => {
    clearSession()
    setUser(null)
    setStatus('no-access')
  }, [])

  // Start-up: a stored token is checked before anything is shown.
  useEffect(() => {
    if (!readSession().token) return
    let cancelled = false
    verify()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('ready')
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof NoAccess || err?.response?.status === 403) return denyAccess()
        const { token, user: stored } = readSession()
        // API unreachable but the session is intact: carry on with the last
        // verified user, and let each section show its own load error.
        if (token && stored && isAdminRole(stored.role) && err?.response?.status !== 401) {
          setUser(stored)
          setStatus('ready')
          return
        }
        clearSession()
        setUser(null)
        setStatus('signed-out')
      })
    return () => {
      cancelled = true
    }
  }, [verify, denyAccess])

  // The API client reports an expired session or a removed admin role.
  useEffect(() => {
    const onSignedOut = () => {
      if (signingOut.current) return
      clearSession()
      setUser(null)
      setStatus('signed-out')
    }
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut)
    window.addEventListener(NO_ACCESS_EVENT, denyAccess)
    return () => {
      window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut)
      window.removeEventListener(NO_ACCESS_EVENT, denyAccess)
    }
  }, [denyAccess])

  const signIn = useCallback(
    async (token: string, userId: string, wallet?: string) => {
      const payload: Record<string, string> = { token, userId }
      if (wallet) payload.wallet = wallet
      const res = await api.post('/auth/login', payload)
      const data = res.data
      if (!data?.success || !data?.jwtToken) throw new Error('login_failed')
      saveSession({ token: data.jwtToken, refresh: data.refreshToken ?? null, user: toAdminUser(data.user) })
      try {
        const me = await verify()
        setUser(me)
        setStatus('ready')
      } catch (err) {
        if (err instanceof NoAccess || (err as any)?.response?.status === 403) {
          denyAccess()
          return
        }
        clearSession()
        throw err
      }
    },
    [verify, denyAccess],
  )

  const signOut = useCallback(async () => {
    signingOut.current = true
    setSigningOut(true)
    clearSession()
    setUser(null)
    setStatus('loading')
    try {
      // End the WalletTwo session too, or the sign-in frame would log the same
      // account straight back in (and someone without access could not switch).
      await walletTwoLogout()
    } finally {
      signingOut.current = false
      setSigningOut(false)
      setStatus('signed-out')
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, signingOut: signingOutState, signIn, signOut }),
    [user, status, signingOutState, signIn, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
