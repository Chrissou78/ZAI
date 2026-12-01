import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import Upcoming from '@/components/events/Upcoming'
import BackToTop from '@/components/site/BackToTop'
import Footer from '@/components/site/Footer'
import Magnetic from '@/components/site/Magnetic'
import Nav from '@/components/site/Nav'
import Reveal from '@/components/site/Reveal'
import '@/styles/pages/events.css'

export const metadata: Metadata = { title: 'Events — zai' }

function EventsHero() {
  return (
    <section className="ctex-hero" style={{ '--ctex-bg': "url('/assets/exp-carve.jpg')", '--ctex-pos': 'center 60%', '--ctex-size': '130%' } as CSSProperties}>
      <div className="ctex-hero__bg" aria-hidden="true"></div>
      <div className="container ctex-hero__inner">
        <div className="ctex-hero__top">
          <span>Events · season 2026</span>
          <span>experience days · community · test days</span>
        </div>
        <div className="ctex-hero__row">
          <div>
            <h1 className="ctex-hero__title reveal">zai <em>events.</em></h1>
            <div className="ctex-hero__strap">— where the zai community comes together</div>
          </div>
        </div>
      </div>
    </section>
  )
}

const PAST_EVENTS = [
  { title: 'zai Experience Days Germany', date: '3 June 2026', place: 'Germany' },
  { title: 'zai Experience Day Zurich', date: '24 July 2026', place: 'Zurich' },
]

function Past() {
  return (
    <section className="section section--dark ev-past">
      <div className="container">
        <span className="eyebrow" style={{ color: '#8a95ad' }}>Past events</span>
        <ul className="ev-past__list">
          {PAST_EVENTS.map((p) => (
            <li key={p.title} className="ev-past__row">
              <i />
              <div>
                <div className="ev-past__title">{p.title}</div>
                <div className="mono ev-past__meta">{p.date} · {p.place}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function EventsCta() {
  return (
    <section className="section ev-cta">
      <div className="container ev-cta__inner">
        <div>
          <h2 className="display ev-cta__title">Not sure which pair to <em className="editorial">test</em>?</h2>
          <p className="ev-cta__lede">Answer six questions and we&apos;ll name the ski our craftsmen would hand you — then come and ski it.</p>
        </div>
        <Magnetic><Link className="btn btn--solid ev-cta__btn" href="/#quiz">Find your ski →</Link></Magnetic>
      </div>
    </section>
  )
}

export default function EventsPage() {
  return (
    <div className="events">
      <Reveal />
      <Nav />
      <EventsHero />
      <Upcoming />
      <Past />
      <EventsCta />
      <Footer />
      <BackToTop />
    </div>
  )
}
