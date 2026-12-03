import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertIcon } from './icons'

/** Section-level "Could not load — Retry". */
export function LoadError({ onRetry, message }: { onRetry: () => void; message?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="load-error" role="alert">
      <AlertIcon />
      <span className="load-error__msg">{message ?? t('admin.app.loadFailed')}</span>
      <button type="button" className="btn btn--sm" onClick={onRetry}>
        {t('admin.app.retry')}
      </button>
    </div>
  )
}
