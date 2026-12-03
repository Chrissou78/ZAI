import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from './AuthProvider'
import { isWalletTwoOrigin, loginFrameUrl, readWalletTwoMessage, WALLETTWO_FRAME_ID } from './walletTwo'
import { Wordmark } from '../ui/Wordmark'
import { LanguageSelect } from '../ui/LanguageSelect'
import { EnvPill } from '../layout/EnvPill'
import { AlertIcon, LockIcon } from '../ui/icons'
import './signin.css'

/**
 * Full-page sign-in with the WalletTwo frame, or the "no admin access" notice
 * when a signed-in account is not an admin or owner.
 */
export function SignIn() {
  const { t } = useTranslation()
  const { status, signIn, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [frameLoaded, setFrameLoaded] = useState(false)
  const [frameKey, setFrameKey] = useState(0)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const busyRef = useRef(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const noAccess = status === 'no-access'
  // A fresh URL per attempt: the one-time token in the old frame is spent.
  const frameUrl = useMemo(() => loginFrameUrl(), [frameKey])

  useEffect(() => {
    document.title = t('admin.app.title')
  }, [t])

  useEffect(() => {
    if (noAccess) headingRef.current?.focus()
  }, [noAccess])

  // Never leave the spinner over the frame for good: if its load event does
  // not arrive, show whatever the frame has (an error page is more useful).
  useEffect(() => {
    const timer = setTimeout(() => setFrameLoaded(true), 10_000)
    return () => clearTimeout(timer)
  }, [frameKey])

  useEffect(() => {
    if (noAccess) return
    const onMessage = async (event: MessageEvent) => {
      if (!isWalletTwoOrigin(event.origin)) return
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return
      const session = readWalletTwoMessage(event.data)
      if (!session || busyRef.current) return
      busyRef.current = true
      setBusy(true)
      setError(false)
      try {
        await signIn(session.token, session.userId, session.wallet)
      } catch {
        setError(true)
        setFrameLoaded(false)
        setFrameKey((k) => k + 1)
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [noAccess, signIn])

  return (
    <div className="signin">
      <main className="signin__panel" aria-labelledby="signin-title">
        <div className="signin__brand">
          <Wordmark height={24} />
          <span className="signin__brand-label">{t('admin.header.label')}</span>
          <EnvPill />
        </div>

        {noAccess ? (
          <div className="signin__noaccess">
            <span className="signin__noaccess-icon">
              <LockIcon size={22} />
            </span>
            <h1 id="signin-title" className="signin__title" tabIndex={-1} ref={headingRef}>
              {t('admin.app.noAccess')}
            </h1>
            <p className="signin__intro">{t('admin.app.noAccessHint')}</p>
            <button type="button" className="btn btn--primary signin__signout" onClick={() => void signOut()}>
              {t('admin.app.signOut')}
            </button>
          </div>
        ) : (
          <>
            <h1 id="signin-title" className="signin__title">
              {t('admin.app.signIn')}
            </h1>
            <p className="signin__intro">{t('admin.app.signInIntro')}</p>

            {error && (
              <p className="signin__error" role="alert">
                <AlertIcon />
                <span>{t('admin.app.signInFailed')}</span>
              </p>
            )}

            <div className="signin__frame" aria-busy={busy || !frameLoaded}>
              {(!frameLoaded || busy) && (
                <div className="signin__overlay" role="status">
                  <span className="spinner spinner--lg" />
                  <span>{busy ? t('admin.app.signingIn') : t('admin.app.loading')}</span>
                </div>
              )}
              <iframe
                key={frameKey}
                ref={frameRef}
                id={WALLETTWO_FRAME_ID}
                src={frameUrl}
                title={t('admin.app.signInFrame')}
                onLoad={() => setFrameLoaded(true)}
              />
            </div>
          </>
        )}
      </main>
      <footer className="signin__foot">
        <LanguageSelect />
      </footer>
    </div>
  )
}
