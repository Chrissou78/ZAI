'use client'

import { useEffect, useRef, useState } from 'react'
import { slug } from '@/lib/dealers'
import { stickyOffset } from '@/lib/shopScroll'

interface Group { region: string; countries: string[] }

function offsets(): number {
  const nav = document.querySelector<HTMLElement>('.nav')
  const bar = document.querySelector<HTMLElement>('.dealer__jump')
  return stickyOffset(nav ? nav.offsetHeight : 66, bar ? bar.offsetHeight : 0)
}

function jumpTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offsets(), behavior: 'smooth' })
}

/** Sticky region / country bar: scroll-spy on the sections below, jumps on click. */
export default function DealerJump({ groups }: { groups: Group[] }) {
  const all = groups.flatMap((g) => g.countries)
  const [active, setActive] = useState(all[0])
  const [navH, setNavH] = useState(66)
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => {
      const nav = document.querySelector<HTMLElement>('.nav')
      if (nav) setNavH(nav.offsetHeight)
      const line = offsets() + 32
      let cur = all[0]
      for (const g of groups) {
        const rEl = document.getElementById('r-' + slug(g.region))
        if (rEl && rEl.getBoundingClientRect().top <= line) cur = g.countries[0]
        for (const c of g.countries) {
          const el = document.getElementById('c-' + slug(c))
          if (el && el.getBoundingClientRect().top <= line) cur = c
        }
      }
      setActive(cur)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openRegion = groups.find((g) => g.countries.includes(active))?.region
  const prevRegion = useRef(openRegion)

  // Keep the active country visible inside the expanded region's strip
  useEffect(() => {
    const wait = prevRegion.current !== openRegion ? 560 : 0
    prevRegion.current = openRegion
    const t = setTimeout(() => {
      const rail = railRef.current
      const group = rail?.querySelector<HTMLElement>('.is-open')
      const strip = group?.querySelector<HTMLElement>('.dealer__jump-countries')
      const btn = strip?.querySelector<HTMLElement>('.is-on')
      if (!rail || !group || !strip || !btn) return
      // Wide screens scroll the country strip; phones scroll the whole bar
      const sc = strip.scrollWidth > strip.clientWidth + 1 ? strip : rail
      const isFirst = strip.querySelector('.dealer__jump-btn') === btn
      const r = sc.getBoundingClientRect()
      const b = btn.getBoundingClientRect()
      const anchor = isFirst && sc === rail ? group.getBoundingClientRect() : b
      if (isFirst && sc === strip) {
        strip.scrollTo({ left: 0, behavior: 'smooth' })
        return
      }
      if (anchor.left >= r.left && b.right <= r.right - 32) return
      sc.scrollTo({ left: Math.max(0, sc.scrollLeft + (anchor.left - r.left) - 16), behavior: 'smooth' })
    }, wait)
    return () => clearTimeout(t)
  }, [active, openRegion])

  return (
    <nav className="dealer__jump" style={{ top: navH }} aria-label="Countries">
      <div className="container">
        <div className="dealer__jump-rail" ref={railRef}>
          {groups.map((g) => {
            const open = openRegion === g.region
            return (
              <div key={g.region} className={`dealer__jump-group${open ? ' is-open' : ''}`}>
                <button type="button" className="dealer__jump-region" aria-expanded={open} onClick={() => jumpTo('r-' + slug(g.region))}>
                  <span>{g.region}</span>
                  <svg className="dealer__jump-chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M3.5 1.5 7 5l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  </svg>
                </button>
                <div className="dealer__jump-countries" aria-hidden={!open}>
                  {g.countries.map((c) => (
                    <button
                      key={c}
                      type="button"
                      tabIndex={open ? 0 : -1}
                      className={`dealer__jump-btn${active === c ? ' is-on' : ''}`}
                      onClick={() => jumpTo('c-' + slug(c))}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </nav>
  )
}