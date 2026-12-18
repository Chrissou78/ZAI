import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthProvider'
import { Sidebar } from './Sidebar'
import { useBadges } from './useBadges'
import { EnvPill } from './EnvPill'
import { Wordmark } from '../ui/Wordmark'
import { LanguageSelect } from '../ui/LanguageSelect'
import { CloseIcon, MenuIcon, SignOutIcon } from '../ui/icons'
import './shell.css'

const NARROW = '(max-width: 899.98px)'

/** Top bar, grouped sidebar (a drawer below 900 px) and the page area. */
export function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const badges = useBadges()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)

  // A new page starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  // Picking a section in the drawer closes it; focus goes to the page rather
  // than staying on a link that just disappeared.
  const onNavigate = () => {
    if (!open) return
    setOpen(false)
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
  }

  // Drawer: Esc closes it and returns to the menu button; the page behind it
  // stays put; widening the window past the breakpoint closes it.
  useEffect(() => {
    if (!open) return
    const first = document.querySelector<HTMLElement>('#admin-sidebar a')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    const mq = window.matchMedia(NARROW)
    const onWide = () => {
      if (!mq.matches) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    mq.addEventListener('change', onWide)
    document.body.classList.add('drawer-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      mq.removeEventListener('change', onWide)
      document.body.classList.remove('drawer-open')
    }
  }, [open])

  const name = user?.name || user?.email || ''
  // Below 900 px the badges are hidden in the drawer: a dot on the menu button says something is waiting.
  const pending = badges.claims + badges.clubOrders + badges.mainOrders

  return (
    <div className={`shell${open ? ' shell--drawer' : ''}`}>
      <a className="skip-link" href="#main">
        {t('admin.app.skipToContent')}
      </a>

      <header className="topbar">
        <button
          ref={menuButton}
          type="button"
          className="btn btn--ghost btn--icon topbar__menu"
          aria-expanded={open}
          aria-controls="admin-sidebar"
          aria-label={t('admin.app.menu')}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <CloseIcon size={18} /> : <MenuIcon size={18} />}
          {!open && pending > 0 && <span className="topbar__menu-dot" aria-hidden="true" />}
        </button>

        <Link className="topbar__brand" to="/" aria-label={t('admin.app.title')}>
          <Wordmark height={22} />
          <span className="topbar__brand-label" aria-hidden="true">
            {t('admin.header.label')}
          </span>
        </Link>
        <EnvPill />

        <div className="topbar__end">
          <LanguageSelect compact />
          {name && (
            <span className="topbar__user" title={user?.email || undefined}>
              <span className="topbar__avatar" aria-hidden="true">
                {name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="topbar__name">{name}</span>
            </span>
          )}
          <button type="button" className="btn btn--ghost btn--sm topbar__signout" onClick={() => void signOut()}>
            <SignOutIcon />
            <span className="topbar__signout-label">{t('admin.app.signOut')}</span>
          </button>
        </div>
      </header>

      <div className="shell__body">
        <div className="shell__scrim" aria-hidden="true" onClick={() => setOpen(false)} />
        <Sidebar id="admin-sidebar" badges={badges} onNavigate={onNavigate} />
        <main id="main" ref={main} className="shell__main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  )
}
