'use client'

import { useEffect } from 'react'
import { sameSectionHash, stickyOffset as offsetFor } from '@/lib/shopScroll'

/** Height of the fixed nav plus the sticky quick bar, read from the DOM. */
export function stickyOffset(): number {
  const nav = document.querySelector<HTMLElement>('.nav')
  const bar = document.querySelector<HTMLElement>('.quickbar')
  return offsetFor(nav?.offsetHeight ?? null, bar?.offsetHeight ?? null)
}

export function quickScrollTo(id: string, behavior: ScrollBehavior = 'smooth', offset: () => number = stickyOffset): void {
  const el = document.getElementById(id)
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset(), behavior })
}

/** Lands on /collection#<id> below the nav, on load (images may still move things) and on hash changes. */
export function useHashScroll(ids: string[], offset: () => number = stickyOffset): void {
  useEffect(() => {
    const go = (behavior: ScrollBehavior) => {
      let id = location.hash.slice(1)
      try { id = decodeURIComponent(id) } catch { /* keep the raw hash */ }
      if (ids.includes(id)) quickScrollTo(id, behavior, offset)
    }
    const t1 = setTimeout(() => go('auto'), 80)
    const t2 = setTimeout(() => go('auto'), 700)
    const onHash = () => go('smooth')
    window.addEventListener('hashchange', onHash)

    // next/link hash clicks use pushState (no hashchange) and Next scrolls under the fixed bars:
    // take over same-page section links in the capture phase.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      const id = sameSectionHash(a.getAttribute('href') ?? '', { origin: location.origin, pathname: location.pathname }, ids)
      if (!id) return
      e.preventDefault()
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`)
      quickScrollTo(id, 'smooth', offset)
    }
    document.addEventListener('click', onClick, true)
    return () => {
      clearTimeout(t1); clearTimeout(t2)
      window.removeEventListener('hashchange', onHash)
      document.removeEventListener('click', onClick, true)
    }
  }, [ids, offset])
}
