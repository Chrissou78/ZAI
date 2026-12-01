'use client'

import { useEffect } from 'react'

/** Reveal on scroll (rAF loop, as in the design). */
export function useReveal() {
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const t = window.innerHeight * 0.92
      document.querySelectorAll('.reveal:not(.in)').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top < t && r.bottom > 0) el.classList.add('in')
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
}

export default useReveal
