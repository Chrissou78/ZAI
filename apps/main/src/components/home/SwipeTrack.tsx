'use client'

import { useRef, useState, type ReactNode } from 'react'
import SwipeDots from '@/components/home/SwipeDots'

const GAP = 14

/**
 * A card grid that becomes a scroll-snap carousel on phones (the page CSS decides when).
 * The active dot follows the card in view, read from the track's scrollLeft.
 */
export default function SwipeTrack({ children, count, trackClassName, dotsClassName }: {
  children: ReactNode
  count: number
  trackClassName: string
  dotsClassName: string
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState(0)

  const onScroll = () => {
    const t = trackRef.current
    if (!t || !t.children.length) return
    const w = t.children[0].getBoundingClientRect().width + GAP
    setSlide(Math.max(0, Math.min(t.children.length - 1, Math.round(t.scrollLeft / w))))
  }

  const pick = (i: number) => {
    const t = trackRef.current
    if (!t || !t.children.length) return
    const w = t.children[0].getBoundingClientRect().width + GAP
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    t.scrollTo({ left: i * w, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <>
      <div className={trackClassName} ref={trackRef} onScroll={onScroll}>{children}</div>
      <SwipeDots className={dotsClassName} count={count} active={slide} onPick={pick} />
    </>
  )
}
