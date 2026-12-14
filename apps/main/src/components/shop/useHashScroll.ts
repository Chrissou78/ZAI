'use client'

import { useEffect } from 'react'
import { stickyOffset as offsetFor } from '@/lib/shopScroll'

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
    return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('hashchange', onHash) }
  }, [ids, offset])
}
