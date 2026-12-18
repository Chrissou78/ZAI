import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from './AuthProvider'
import { SignIn } from './SignIn'

/**
 * Renders the app only for a verified admin or owner. Otherwise the sign-in
 * screen takes its place at the same address, so after signing in the admin
 * is back on the page they asked for.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status, signingOut } = useAuth()

  if (status === 'loading') {
    return (
      <div className="app-loading" role="status">
        <span className="spinner spinner--lg" />
        <span>{signingOut ? t('admin.app.signingOut') : t('admin.app.loading')}</span>
      </div>
    )
  }
  if (status !== 'ready') return <SignIn />
  return <>{children}</>
}
