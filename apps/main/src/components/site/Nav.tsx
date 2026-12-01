'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useBagDrop } from '@/components/bag/BagDropTarget'
import { useBag } from '@/components/bag/BagProvider'
import AccountButton from '@/components/account/AccountButton'

type NavId = 'home' | 'ski' | 'events' | 'about' | 'story' | 'experience'

const mainLinks: { id: NavId; label: string; href: string }[] = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'ski', label: 'Collection', href: '/collection' },
  { id: 'events', label: 'Events', href: '/events' },
  { id: 'about', label: 'About', href: '/about' },
  { id: 'story', label: 'Journal', href: '/journal' },
]

const experience = {
  id: 'experience' as const,
  label: 'zai Experience Club',
  href: process.env.NEXT_PUBLIC_CLUB_URL || 'https://zai.onchainlabs.ch',
}

function currentFor(pathname: string): NavId | null {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/collection')) return 'ski'
  if (pathname.startsWith('/events')) return 'events'
  if (pathname.startsWith('/about')) return 'about'
  if (pathname.startsWith('/journal')) return 'story'
  return null
}

export default function Nav() {
  const pathname = usePathname()
  const bag = useBag()
  const drop = useBagDrop()
  const current = currentFor(pathname)
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const showLogo = current !== 'home'

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''} ${showLogo ? 'nav--with-logo' : ''}`}>
      <div className="nav__inner container">
        <nav className="nav__links nav__links--left">
          {mainLinks.map((l) => (
            <Link key={l.id} href={l.href} className={`nav__link ${current === l.id ? 'is-active' : ''}`}>
              <span className="nav__link-label">{l.label}</span>
            </Link>
          ))}
        </nav>

        {showLogo && (
          <Link href="/" className="nav__brand" aria-label="zai — home">
            <img src="/assets/zai-logo-stacked.svg" alt="zai" />
          </Link>
        )}

        <div className="nav__right">
          <a href={experience.href} className="nav__link nav__link--cta">
            <span className="nav__link-label">{experience.label}</span>
          </a>
          <button className="nav__icon" aria-label="Search">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="7" cy="7" r="5" /><path d="M11 11l4 4" /></svg>
          </button>
          <AccountButton />
          <button className={`nav__icon${drop.over ? ' is-drop' : ''}${bag.dragging ? ' is-drag-ready' : ''}`} {...drop.props} aria-label={bag.ready ? `Bag, ${bag.count} ${bag.count === 1 ? 'item' : 'items'}` : 'Bag'} aria-haspopup="dialog" onClick={bag.open}>
            <span className="mono">{bag.ready ? `Bag (${bag.count})` : 'Bag'}</span>
          </button>
          <button className="nav__hamb" onClick={() => setOpen(!open)} aria-label="Menu">
            <span /><span />
          </button>
        </div>
      </div>
      {open && (
        <div className="nav__mobile">
          {mainLinks.map((l) => (
            <Link key={l.id} href={l.href} className="nav__mobile-link display" style={{ fontSize: 'var(--step-3)' }} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
          <a href={experience.href} className="nav__mobile-link display" style={{ fontSize: 'var(--step-3)' }}>
            {experience.label}
          </a>
        </div>
      )}
    </header>
  )
}
