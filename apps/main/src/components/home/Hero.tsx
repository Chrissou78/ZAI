'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Magnetic from '@/components/site/Magnetic'

/** Photo hero (the design's "video" variant) with scroll parallax. */
export default function Hero() {
  const [scroll, setScroll] = useState(0)
  useEffect(() => {
    const onScroll = () => setScroll(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const p1 = scroll * 0.25
  const p2 = scroll * 0.45
  const p3 = scroll * 0.15
  return (
    <section className="hero hero--video">
      <div className="hero__bg" style={{ transform: `translateY(${p1}px) scale(${1 + scroll * 0.0004})` }}>
        <img className="alpine alpine--photo" src="/assets/hero-alps.jpg" alt="Snowy alpine peaks" />
      </div>
      <div className="hero__vignette" />
      <div className="hero__content container">
        <Link href="/" className="hero__logo" aria-label="zai">
          <img src="/assets/zai-logo-stacked.svg" alt="zai" className="hero__logo-img" />
        </Link>
        <h1 className="display hero__title" style={{ transform: `translateY(${-p2 * 0.5}px)` }}>
          <span className="hero__line">The world&apos;s</span>
          <span className="hero__line"><em className="editorial">finest</em> ski,</span>
          <span className="hero__line">carved by hand</span>
          <span className="hero__line">in the <em className="editorial" style={{ color: '#ffffff' }}>Swiss Alps</em>.</span>
        </h1>
        <div className="hero__foot" style={{ transform: `translateY(${-p3}px)` }}>
          <div className="hero__lede">
            <p>zai means &quot;tough&quot; in Romansh, resilient, robust, cool. But zai also means being free. It&apos;s about living motion, experiencing freedom in movement, and being free to play in the snow like the jackdaws in the sky.</p>
            <div style={{ display: 'flex', gap: 12, marginTop: 56 }}>
              <Magnetic><Link className="btn btn--accent" href="/collection">Discover Collection →</Link></Magnetic>
              <Magnetic><Link className="btn" href="/about" style={{ color: 'var(--ivory)', borderColor: 'var(--ivory)' }}>Explore zai</Link></Magnetic>
            </div>
          </div>
        </div>
        <div className="hero__scroll mono" style={{ opacity: Math.max(0, 1 - scroll / 200) }}>
          <span>Scroll to begin</span>
          <span className="hero__scroll-line" />
        </div>
      </div>
    </section>
  )
}
