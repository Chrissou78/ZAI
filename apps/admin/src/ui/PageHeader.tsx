import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Section title row. A plain-text title also becomes the browser tab title. */
export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  /** Small label above the title, e.g. the site the section belongs to. */
  eyebrow?: ReactNode
}) {
  const { t } = useTranslation()
  const appTitle = t('admin.app.title')

  useEffect(() => {
    document.title = typeof title === 'string' ? `${title} · ${appTitle}` : appTitle
  }, [title, appTitle])

  return (
    <header className="page-header">
      <div className="page-header__text">
        {eyebrow && <p className="page-header__eyebrow">{eyebrow}</p>}
        <h1 className="page-header__title">{title}</h1>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  )
}
