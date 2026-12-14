'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { activeSection } from '@/lib/shopScroll'
import { quickScrollTo, useHashScroll } from './useHashScroll'

const QUICK_ITEMS = [
  { id: 'ski', label: 'Ski' },
  { id: 'apparel', label: 'Apparel' },
  { id: 'accessories', label: 'Accessories' },
]

// Further down the page: shown at the right end of the bar
const QUICK_EXTRAS = [
  { id: 'skiservice', label: 'Ski service' },
  { id: 'quiz', label: 'Ski matchmaker' },
]

const SECTION_IDS = ['ski', 'apparel', 'accessories', 'skiservice', 'quiz']

const jump = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  quickScrollTo(id)
}

/** Hero plus the jump bar: they share the scroll state. */
export default function ShopTop() {
  const [active, setActive] = useState('ski')
  const [scrolled, setScrolled] = useState(false)
  const [navH, setNavH] = useState(66)

  useHashScroll(SECTION_IDS)

  useEffect(() => {
    const onScroll = () => {
      const line = window.scrollY + window.innerHeight * 0.35
      const tops: Record<string, number> = {}
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id)
        if (el) tops[id] = el.getBoundingClientRect().top + window.scrollY
      }
      setActive(activeSection(SECTION_IDS, tops, line, 'ski'))
      setScrolled(window.scrollY > 40)
      const nav = document.querySelector<HTMLElement>('.nav')
      if (nav) setNavH(nav.offsetHeight)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const heroVars = { '--ctex-bg': "url('/assets/ski-stone-slate-binding.jpg')", '--ctex-pos': 'center 40%', '--ctex-size': '130%' } as CSSProperties
  const btn = (it: { id: string; label: string }) => (
    <button key={it.id} className={`mono quickbar__btn${active === it.id ? ' is-on' : ''}`} tabIndex={scrolled ? 0 : -1} onClick={() => quickScrollTo(it.id)}>
      {it.label}
    </button>
  )

  return (
    <>
      <section className="ctex-hero" style={heroVars}>
        <div className="ctex-hero__bg" aria-hidden="true"></div>
        <div className="container ctex-hero__inner">
          <div className="ctex-hero__top">
            <span>Collection · MMXXVI</span>
            <span className={`ctex-hero__jumps${scrolled ? ' is-away' : ''}`}>
              <a href="#ski" onClick={jump('ski')}>Ski</a>
              <span aria-hidden="true"> · </span>
              <a href="#apparel" onClick={jump('apparel')}>Apparel</a>
              <span aria-hidden="true"> · </span>
              <a href="#accessories" onClick={jump('accessories')}>Accessories</a>
            </span>
          </div>
          <div className="ctex-hero__row">
            <div>
              <h1 className="ctex-hero__title reveal">zai collection</h1>
              <div className="ctex-hero__strap">— go beyond the mountains, head-to-toe in zai</div>
            </div>
          </div>
        </div>
      </section>
      <nav className={`quickbar${scrolled ? ' is-visible' : ''}`} style={{ top: navH }} aria-label="Section navigation" aria-hidden={!scrolled}>
        <div className="container quickbar__inner">
          {QUICK_ITEMS.map(btn)}
          <span className="quickbar__extra">{QUICK_EXTRAS.map(btn)}</span>
        </div>
      </nav>
    </>
  )
}
