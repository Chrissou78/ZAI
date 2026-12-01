'use client'

import { useEffect, useRef, useState } from 'react'
import { useDialogFocus } from '@/lib/useDialogFocus'

export type ZaiEvent = {
  d: string
  m: string
  cat: string
  full: string
  title: string
  place: string
  body: string
  meta?: string
  img: string
}

const LOGO = '/assets/zai-logo-stacked.svg'

export const ZAI_EVENTS: ZaiEvent[] = [
  {
    d: '21', m: 'Oct', cat: 'Test days', full: 'Wednesday, October 21, 2026',
    title: 'zai Ski Test Days in Courchevel',
    place: 'Courchevel, France',
    body: '',
    img: '/assets/alps-peak.jpg',
  },
  {
    d: '7', m: 'Dec', cat: 'Community', full: '07.–10.12.2026',
    title: 'zai Ski Experience Days in Samnaun',
    place: 'Samnaun, Switzerland',
    body: 'zai presents its new designs featuring innovative material combinations and creative construction concepts. Together, we will spend the day searching for our own individual lines on the mountain — playfully in the snow, like jackdaws in the sky.',
    meta: '07.–10.12.2026 · Hotel Chasa Montana*****',
    img: '/assets/quiz-corvatsch.jpg',
  },
  {
    d: '30', m: 'Dec', cat: 'Test days', full: 'Wednesday, December 30, 2026',
    title: 'zai Ski Test Days in Špindlerův Mlýn',
    place: 'Špindlerův Mlýn, Czech Republic',
    body: '',
    img: '/assets/exp-carve.jpg',
  },
]

export default function Upcoming() {
  const [open, setOpen] = useState<ZaiEvent | null>(null)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpen(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <section className="section ev-section">
      <div className="container">
        <div className="ev-head">
          <span className="eyebrow">Upcoming events</span>
          <h2 className="display ev-head__title">Exclusive zai <em className="editorial">experiences</em></h2>
          <p className="ev-head__lede">Exclusive zai events, open by registration only. Each one is an invitation to come together with the zai community on the mountain.</p>
        </div>
        <div className="ev-grid">
          {ZAI_EVENTS.map((e, i) => (
            <article key={e.title} className="ev-card reveal" style={{ transitionDelay: `${i * 80}ms` }} onClick={() => setOpen(e)}>
              <div className="ev-card__visual">
                <img loading="lazy" decoding="async" src={e.img} alt="" aria-hidden="true" />
                <div className="ev-card__date"><span className="ev-card__d">{e.d}</span><span className="ev-card__m">{e.m}</span></div>
                <img loading="lazy" decoding="async" className="ev-card__mark" src={LOGO} alt="zai" />
              </div>
              <div className="ev-card__body">
                <span className="mono ev-card__cat">{e.cat}</span>
                <h3 className="ev-card__title">{e.title}</h3>
                <div className="ev-card__place"><i /> {e.place}</div>
                {e.meta && <div className="mono ev-card__meta">{e.meta}</div>}
                {e.body && <p className="ev-card__text">{e.body}</p>}
                <button className="ev-card__go" onClick={(ev) => { ev.stopPropagation(); setOpen(e) }} aria-label={`Open ${e.title}`}>→</button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {open && <EventModal e={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

function EventModal({ e, onClose }: { e: ZaiEvent; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useDialogFocus(true, box)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <div className="ev-modal" onClick={onClose}>
      <div ref={box} className="ev-modal__box" aria-modal="true" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={e.title}>
        <button className="ev-modal__x" onClick={onClose} aria-label="Close">×</button>
        <div className="ev-modal__visual">
          <img loading="lazy" decoding="async" src={e.img} alt="" aria-hidden="true" />
          <img loading="lazy" decoding="async" className="ev-modal__mark" src={LOGO} alt="zai" />
          <div className="ev-modal__poster">
            <div className="ev-modal__poster-1">{e.title.replace(/^zai /, '')}</div>
            <div className="ev-modal__poster-2">{e.full}</div>
          </div>
        </div>
        <div className="ev-modal__body">
          <span className="mono ev-modal__cat">{e.cat}</span>
          <h3 className="ev-modal__title">{e.title}</h3>
          <div className="ev-modal__meta"><i /> {e.full} <span>{e.place}</span></div>
          {e.body && <p className="ev-modal__text">{e.body}</p>}
          <a className="ev-modal__btn" href={`mailto:info@zai.ch?subject=Registration%20%E2%80%94%20${encodeURIComponent(e.title)}`}>Register</a>
        </div>
      </div>
    </div>
  )
}
