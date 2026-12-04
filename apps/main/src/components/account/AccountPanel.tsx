'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AccountState, Member } from './AccountProvider'
import { clubUrl as clubAddress } from '@/lib/club'
import { useDialogFocus } from '@/lib/useDialogFocus'
import './account.css'

const clubUrl = clubAddress()
const companyId = process.env.NEXT_PUBLIC_WALLETTWO_COMPANY_ID || 'p7IH5cVirHbWy1a0hPxeKro5j9bRSJtt'
const iframeSrc = `https://wallet.wallettwo.com/auth/login?action=session&iframe=true&companyId=${encodeURIComponent(companyId)}`

const logoutSrc = () =>
  `https://wallet.wallettwo.com/auth/login?action=logout&iframe=true&auto_accept=true&companyId=${encodeURIComponent(companyId)}&_t=${Date.now()}`

/** Ends the WalletTwo session through an off-screen frame (as the Experience Club does); resolves on its wallet_logout message or after 6 s. */
function endWalletSession(): Promise<void> {
  return new Promise<void>((resolve) => {
    const iframe = document.createElement('iframe')
    // Not display:none: Safari would not run its script.
    iframe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:400px;height:600px;opacity:0;pointer-events:none;'
    iframe.setAttribute('aria-hidden', 'true')
    iframe.tabIndex = -1
    iframe.title = 'Experience Club sign-out'
    iframe.src = logoutSrc()
    const done = () => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      iframe.remove()
      resolve()
    }
    const timer = setTimeout(done, 6000)
    const onMessage = (event: MessageEvent) => {
      if (!trustedOrigin(event.origin) || event.source !== iframe.contentWindow) return
      if (event.data?.type === 'wallet_logout') done()
    }
    window.addEventListener('message', onMessage)
    document.body.appendChild(iframe)
  })
}

const AUTH_STEPS = ['login_required', 'pin_required', 'register_required', 'email_verification_required', 'wallet_required']
const UNREACHABLE = 'The Experience Club cannot be reached right now. Please try again in a moment.'

function trustedOrigin(origin: string) {
  try {
    const h = new URL(origin).hostname.toLowerCase()
    return h === 'wallettwo.com' || h.endsWith('.wallettwo.com')
  } catch {
    return false
  }
}

type Props = {
  isOpen: boolean
  close: () => void
  state: AccountState
  member: Member | null
  onSignedIn: (m: Member) => void
  onSignedOut: () => void
}

export default function AccountPanel({ isOpen, close, state, member, onSignedIn, onSignedOut }: Props) {
  const frame = useRef<HTMLIFrameElement>(null)
  const panel = useRef<HTMLElement>(null)
  useDialogFocus(isOpen, panel)
  const inFlight = useRef(false)
  const blocked = useRef(false)
  const autoRetries = useRef(0)
  const [canRetry, setCanRetry] = useState(false)
  const [frameKey, setFrameKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, close])

  useEffect(() => {
    if (isOpen) return
    blocked.current = false
    autoRetries.current = 0
    setCanRetry(false)
    setError('')
  }, [isOpen])

  const retry = () => {
    blocked.current = false
    setCanRetry(false)
    setError('')
    setFrameKey((k) => k + 1)
  }

  const showFrame = isOpen && state === 'out'
  useEffect(() => {
    if (!showFrame) return
    const onMessage = async (event: MessageEvent) => {
      if (!trustedOrigin(event.origin)) return
      if (!frame.current || event.source !== frame.current.contentWindow) return
      const d = event.data
      if (!d || typeof d !== 'object') return
      const type = d.type || d.event || d.action
      if (AUTH_STEPS.includes(type)) return
      const token = d.token || d.code || d.accessToken || d.access_token
      const wallet = d.wallet || d.address || d.walletAddress
      const userId = d.user || d.userId || d.user_id || d.id || wallet
      if (typeof token !== 'string' || !token || inFlight.current || blocked.current) return
      inFlight.current = true
      setBusy(true)
      setError('')
      const payload: Record<string, string> = { token }
      if (typeof userId === 'string' && userId) payload.userId = userId
      if (typeof wallet === 'string' && wallet) payload.wallet = wallet
      let failed = true
      let stop = false
      try {
        const res = await fetch('/api/member/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        if (res.ok) {
          const { user } = await res.json()
          failed = false
          onSignedIn({ name: user.name, email: user.email, points: null, tier: null })
        } else if (res.status === 502) {
          setError(UNREACHABLE)
        } else if (res.status === 429) {
          setError('Too many attempts — try again in a minute.')
          stop = true
        } else {
          setError('Sign-in did not go through. Please try again.')
        }
      } catch {
        setError(UNREACHABLE)
      } finally {
        inFlight.current = false
        setBusy(false)
        if (failed) {
          if (stop) {
            blocked.current = true
          } else if (autoRetries.current < 1) {
            autoRetries.current += 1
            setFrameKey((k) => k + 1)
          } else {
            blocked.current = true
            setCanRetry(true)
          }
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [showFrame, onSignedIn])

  const signOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await endWalletSession()
    } catch {}
    try {
      await fetch('/api/member/session', { method: 'DELETE' })
    } catch {}
    onSignedOut()
    setSigningOut(false)
    close()
  }

  if (!mounted) return null

  return createPortal(
    <div className={`account-panel ${isOpen ? 'is-open' : ''}`}>
      <div className="account-panel__scrim" onClick={close} />
      <aside ref={panel} className="account-panel__box" role="dialog" aria-modal="true" aria-label="Your account" inert={!isOpen}>
        <header className="account-panel__head">
          <span className="mono">Account</span>
          <button type="button" className="account-panel__close mono" onClick={close} aria-label="Close account">
            Close
          </button>
        </header>
        <div className="account-panel__body">
          {state === 'loading' && <p className="account-panel__note">Checking your account…</p>}
          {state === 'unavailable' && <p className="account-panel__note">{UNREACHABLE}</p>}
          {state === 'in' && member && (
            <>
              <p className="account-panel__name">{member.name}</p>
              <dl className="account-panel__stats">
                <div>
                  <dt className="mono">Points</dt>
                  <dd>{member.points == null ? '—' : member.points.toLocaleString('de-CH')}</dd>
                </div>
                <div>
                  <dt className="mono">Tier</dt>
                  <dd>{member.tier ?? '—'}</dd>
                </div>
              </dl>
              <a className="btn" href={clubUrl}>
                Open the Experience Club
              </a>
              {signingOut ? (
                <p className="account-panel__note" role="status">Signing you out…</p>
              ) : (
                <button type="button" className="account-panel__signout mono" onClick={signOut}>
                  Sign out
                </button>
              )}
            </>
          )}
          {state === 'out' && (
            <>
              <p className="account-panel__line">Your zai Experience Club account</p>
              {error && (
                <p className="account-panel__error" role="alert">
                  {error}
                </p>
              )}
              {canRetry && (
                <button type="button" className="account-panel__retry mono" onClick={retry}>
                  Try again
                </button>
              )}
              {busy && <p className="account-panel__note">Signing you in…</p>}
              {isOpen && (
                <iframe key={frameKey} ref={frame} className="account-panel__frame" title="Experience Club sign-in" src={iframeSrc} allow="clipboard-write" />
              )}
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  )
}
