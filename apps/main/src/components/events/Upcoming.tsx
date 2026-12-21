'use client'

import { useEffect, useRef, useState } from 'react'
import { useAccount } from '@/components/account/AccountProvider'
import type { ZaiEvent } from '@/lib/content'
import { priceLabel } from '@/lib/eventPrice'
import { useDialogFocus } from '@/lib/useDialogFocus'
import { findUpcoming } from '@/lib/eventHash'
import RegisterBox from './RegisterBox'

/** "Free", or the price a member pays, with the full price struck through when a member price applies. */
function Price({ e, className }: { e: ZaiEvent; className: string }) {
  return (
    <span className={className}>
      {e.was != null && <s>{priceLabel(e.was)}</s>} {priceLabel(e.price)}
    </span>
  )
}

/** Upcoming events (club events marked for the main site), soonest first. */
export default function Upcoming({ events }: { events: ZaiEvent[] }) {
  const [open, setOpen] = useState<ZaiEvent | null>(null)
  const { state, panelOpen, openPanel, closePanel } = useAccount()
  // A payment in flight: the window must stay open.
  const busy = useRef(false)
  // The event whose window gave way to the sign-in panel; it opens again when the panel closes.
  const pending = useRef<ZaiEvent | null>(null)

  const close = () => {
    if (busy.current) return
    setOpen(null)
    if (location.hash.startsWith('#event-')) history.replaceState(null, '', location.pathname + location.search)
  }
  const signInFor = (e: ZaiEvent) => {
    pending.current = e
    setOpen(null)
    openPanel()
  }
  // Signed in from an event window: close the panel, which brings the window back.
  useEffect(() => {
    if (pending.current && panelOpen && state === 'in') closePanel()
  }, [panelOpen, state, closePanel])
  useEffect(() => {
    if (panelOpen || !pending.current) return
    setOpen(pending.current)
    pending.current = null
  }, [panelOpen])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // /events#event-<id> (the Home and About "next event" links) opens that event's window.
  useEffect(() => {
    const fromHash = () => {
      const e = findUpcoming(events, location.hash)
      if (!e) return
      setOpen(e)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document.getElementById(`event-${e.id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [events])
  return (
    <section className="section ev-section">
      <div className="container">
        <div className="ev-head">
          <span className="eyebrow">Upcoming events</span>
          <h2 className="display ev-head__title">Exclusive zai experiences</h2>
          <p className="ev-head__lede">Exclusive zai events, open by registration only. Each one is an invitation to come together with the zai community on the mountain.</p>
        </div>
        {!events.length && <p className="mono">New dates follow soon.</p>}
        <div className="ev-grid">
          {events.map((e, i) => (
            <article key={e.id} id={`event-${e.id}`} className="ev-card reveal" style={{ transitionDelay: `${i * 80}ms` }} onClick={() => setOpen(e)}>
              <div className="ev-card__visual">
                <img loading="lazy" decoding="async" src={e.img} alt="" aria-hidden="true" />
                <div className="ev-card__date"><span className="ev-card__d">{e.d}</span><span className="ev-card__m">{e.m}</span></div>
              </div>
              <div className="ev-card__body">
                <span className="mono ev-card__cat">{e.cat}</span>
                <h3 className="ev-card__title">{e.title}</h3>
                <div className="ev-card__place"><i /> {e.place}</div>
                <Price e={e} className="mono ev-card__price" />
                {e.meta && <div className="mono ev-card__meta">{e.meta}</div>}
                {e.body && <p className="ev-card__text">{e.body}</p>}
                <button className="ev-card__go" onClick={(ev) => { ev.stopPropagation(); setOpen(e) }} aria-label={`Open ${e.title}`}>→</button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {open && (
        <EventModal
          e={open}
          onClose={close}
          onSignIn={() => signInFor(open)}
          onBusy={(b) => { busy.current = b }}
        />
      )}
    </section>
  )
}

function EventModal({ e, onClose, onSignIn, onBusy }: { e: ZaiEvent; onClose: () => void; onSignIn: () => void; onBusy: (busy: boolean) => void }) {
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
        </div>
        <div className="ev-modal__body">
          <span className="mono ev-modal__cat">{e.cat}</span>
          <h3 className="ev-modal__title">{e.title}</h3>
          <div className="ev-modal__meta"><i /> {e.full} <span>{e.place}</span></div>
          <Price e={e} className="ev-modal__price" />
          {e.body && <p className="ev-modal__text">{e.body}</p>}
          <RegisterBox e={e} onSignIn={onSignIn} onBusy={onBusy} />
        </div>
      </div>
    </div>
  )
}
