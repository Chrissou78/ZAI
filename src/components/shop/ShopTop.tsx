'use client'

import { useEffect, useState, type CSSProperties } from 'react'

const QUICK_ITEMS = [
  { id: 'ski', label: 'Ski' },
  { id: 'apparel', label: 'Apparel' },
  { id: 'accessories', label: 'Accessories' },
]

// Scroll to a section, clearing the fixed nav and the jump bar under it
function quickScrollTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const nav = document.querySelector<HTMLElement>('.nav')
  const bar = document.querySelector<HTMLElement>('.quickbar')
  const barH = bar ? bar.offsetHeight : 0
  const offset = (nav ? nav.offsetHeight : 66) + barH + 4
  window.scrollTo({ top: el.offsetTop - offset, behavior: 'smooth' })
}

const jump = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Hero plus the jump bar: they share the scroll state. */
export default function ShopTop() {
  const [active, setActive] = useState('ski')
  const [scrolled, setScrolled] = useState(false)
  const [navH, setNavH] = useState(66)

  useEffect(() => {
    const ids = ['ski', 'apparel', 'accessories']
    const onScroll = () => {
      const y = window.scrollY + window.innerHeight * 0.35
      let cur = 'ski'
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.offsetTop <= y) cur = id
      }
      setActive(cur)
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
              <h1 className="ctex-hero__title reveal"><em>zai</em> collection</h1>
              <div className="ctex-hero__strap">— go beyond the mountains, head-to-toe in zai</div>
            </div>
          </div>
        </div>
      </section>
      <nav className={`quickbar${scrolled ? ' is-visible' : ''}`} style={{ top: navH }} aria-label="Section navigation" aria-hidden={!scrolled}>
        <div className="container quickbar__inner">
          {QUICK_ITEMS.map((it) => (
            <button key={it.id} className={`mono quickbar__btn${active === it.id ? ' is-on' : ''}`} tabIndex={scrolled ? 0 : -1} onClick={() => quickScrollTo(it.id)}>
              {it.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}
