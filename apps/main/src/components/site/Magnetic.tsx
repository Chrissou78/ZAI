'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export default function Magnetic({ children, strength = 0.08 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left - r.width / 2
      const y = e.clientY - r.top - r.height / 2
      // Cap displacement to +-6px so motion stays understated
      const tx = Math.max(-6, Math.min(6, x * strength))
      const ty = Math.max(-6, Math.min(6, y * strength))
      el.style.transform = `translate(${tx}px, ${ty}px)`
    }
    const onLeave = () => {
      el.style.transform = ''
    }
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
    }
  }, [strength])
  return <span ref={ref} className="magnet">{children}</span>
}
