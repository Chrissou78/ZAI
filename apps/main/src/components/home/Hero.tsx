'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import Magnetic from '@/components/site/Magnetic'

const POSTER = '/assets/hero-alps.jpg'

/** Video hero with scroll parallax; the still poster stands in under reduced motion. */
export default function Hero() {
  const [scroll, setScroll] = useState(0)
  const [reduceMotion, setReduceMotion] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [titleW, setTitleW] = useState<number | null>(null)

  useEffect(() => {
    const onScroll = () => setScroll(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduceMotion(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  // Start the video once it mounts (again if reduced motion turns off and the video returns).
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = true
    v.play?.().catch(() => {})
  }, [reduceMotion])

  // The lede is never wider than the headline's longest line.
  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    const measure = () => setTitleW(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    measure()
    return () => ro.disconnect()
  }, [])

  const p1 = scroll * 0.25
  const p2 = scroll * 0.45
  const p3 = scroll * 0.15
  return (
    <section className="hero hero--video">
      <div className="hero__bg" style={{ transform: `translateY(${p1}px) scale(${1 + scroll * 0.0004})` }}>
        {reduceMotion ? (
          <img className="alpine alpine--photo" src={POSTER} alt="" aria-hidden="true" />
        ) : (
          <video
            ref={videoRef}
            className="alpine alpine--photo"
            src="/assets/hero.mp4"
            poster={POSTER}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
        )}
      </div>
      <div className="hero__vignette" />
      <div className="hero__content container">
        <Link href="/" className="hero__logo" aria-label="zai">
          <img src="/assets/zai-logo-stacked.svg" alt="zai" className="hero__logo-img" />
        </Link>
        <h1 ref={titleRef} className="display hero__title hero__title--fit" style={{ transform: `translateY(${-p2 * 0.5}px)` }}>
          <span className="hero__line">The world&apos;s</span>
          <span className="hero__line">finest ski,</span>
          <span className="hero__line">carved by hand</span>
          <span className="hero__line">in the Swiss Alps.</span>
        </h1>
        <div className="hero__foot" style={{ transform: `translateY(${-p3}px)` }}>
          <div className="hero__lede">
            <p style={titleW ? { maxWidth: titleW } : undefined}>It&rsquo;s about living motion, experiencing freedom in movement, and being free to play in the snow like the jackdaws in the sky.</p>
            <div className="hero__btns" style={{ display: 'flex', gap: 12, marginTop: 56 }}>
              <Magnetic><Link className="btn btn--accent" href="/collection">Discover Collection →</Link></Magnetic>
              <Magnetic><Link className="btn" href="/about" style={{ color: 'var(--ivory)', borderColor: 'var(--ivory)' }}>Explore zai</Link></Magnetic>
            </div>
          </div>
        </div>
      </div>
      <div className="hero__scroll mono" aria-hidden="true" style={{ opacity: Math.max(0, 1 - scroll / 200) }}>
        <span className="hero__scroll-line" />
      </div>
    </section>
  )
}
