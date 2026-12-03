/*
 * WalletTwo, the club's sign-in provider. Same frame URL and message rules as
 * the club (apps/frontend/src/components/Auth/WalletConnectButton.tsx).
 */

export const WALLETTWO_FRAME_ID = 'wallettwo-auth-iframe'

export function companyId(): string {
  return import.meta.env.VITE_COMPANY_ID || 'p7IH5cVirHbWy1a0hPxeKro5j9bRSJtt'
}

export function loginFrameUrl(): string {
  const url = new URL('https://wallet.wallettwo.com/auth/login')
  url.searchParams.append('action', 'session')
  url.searchParams.append('iframe', 'true')
  url.searchParams.append('companyId', companyId())
  url.searchParams.append('_t', Date.now().toString())
  return url.toString()
}

export function isWalletTwoOrigin(origin: string): boolean {
  let host = ''
  try {
    host = new URL(origin).hostname.toLowerCase()
  } catch {
    return false
  }
  return host === 'wallettwo.com' || host.endsWith('.wallettwo.com')
}

const AUTH_STEPS = ['login_required', 'pin_required', 'register_required', 'email_verification_required', 'wallet_required']

export type WalletTwoSession = { token: string; userId: string; wallet?: string }

/** The session in a frame message, or null for steps and anything else. */
export function readWalletTwoMessage(data: any): WalletTwoSession | null {
  if (!data || typeof data !== 'object') return null
  const type = data.type || data.event || data.action
  if (AUTH_STEPS.includes(type)) return null
  const token = data.token || data.code || data.accessToken || data.access_token
  if (!token) return null
  const wallet = data.wallet || data.address || data.walletAddress
  const userId = data.user || data.userId || data.user_id || data.id || wallet
  return { token: String(token), userId: String(userId ?? ''), wallet: wallet ? String(wallet) : undefined }
}

/**
 * Ends the WalletTwo session through an off-screen frame (as the club's
 * LogoutButton does). Resolves on WalletTwo's confirmation or after 4 s.
 */
export function walletTwoLogout(timeoutMs = 4000): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe')
    // Not display:none: Safari does not run scripts in hidden frames.
    frame.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:400px;height:600px;opacity:0;pointer-events:none;'
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.src = `https://wallet.wallettwo.com/auth/login?action=logout&iframe=true&auto_accept=true&companyId=${encodeURIComponent(companyId())}&_t=${Date.now()}`

    const done = () => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      frame.remove()
      resolve()
    }
    const onMessage = (event: MessageEvent) => {
      // Origin only (as the club): the confirmation may come from a frame nested inside ours.
      if (!isWalletTwoOrigin(event.origin)) return
      if (event.data?.type === 'wallet_logout') done()
    }
    const timer = setTimeout(done, timeoutMs)
    window.addEventListener('message', onMessage)
    document.body.appendChild(frame)
  })
}
