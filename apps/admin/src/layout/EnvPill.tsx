import { useTranslation } from 'react-i18next'

/** "Preview" (or any VITE_ENV_LABEL set at build) so nobody mistakes it for live. */
export function EnvPill() {
  const { t } = useTranslation()
  const label = String(import.meta.env.VITE_ENV_LABEL || '').trim()
  if (!label) return null
  return <span className="env-pill">{label.toLowerCase() === 'preview' ? t('admin.app.preview') : label}</span>
}
