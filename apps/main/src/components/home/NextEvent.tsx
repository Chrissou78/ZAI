import Link from 'next/link'
import Magnetic from '@/components/site/Magnetic'
import type { ZaiEvent } from '@/lib/content'

const CTA_STYLE = { marginTop: 24, background: '#7D1E2C', color: 'var(--ivory)', borderColor: '#7D1E2C', width: '100%', justifyContent: 'center' } as const

/** "Try a pair on the mountain": the club's next upcoming event, or a note that new dates follow. */
export default function NextEvent({ event }: { event: ZaiEvent | null }) {
  return (
    <section className="section section--dark exp">
      <img loading="lazy" decoding="async" src="/assets/exp-carve.jpg" alt="" aria-hidden="true" className="exp__bg" />
      <div className="exp__veil" />
      <div className="container exp__grid">
        <div className="exp__left reveal">
          <h2 className="display" style={{ fontSize: 'var(--step-5)', marginTop: 16, maxWidth: '14ch' }}>
            Try a pair on the mountain
          </h2>
          <p style={{ fontSize: 'var(--step-1)', marginTop: 24, maxWidth: '42ch' }}>
            Join us at a zai ski events to test our ski collection or come and visit us in our lab to experience the zai spirit.
          </p>
          <div style={{ marginTop: 32, display: 'flex', gap: 12 }}>
            <Magnetic><Link className="btn btn--solid" href="/events" style={{ background: '#7D1E2C', color: 'var(--ivory)', borderColor: '#7D1E2C' }}>See events →</Link></Magnetic>
          </div>
        </div>
        <div className="exp__right reveal">
          <div className="exp__card">
            <div className="mono" style={{ marginBottom: 12, opacity: 0.7 }}>Next event</div>
            {event ? (
              <>
                <div className="mono" style={{ color: 'var(--ivory)', letterSpacing: '0.12em' }}>{event.short}</div>
                <div className="display" style={{ fontSize: 'var(--step-2)', color: 'var(--ivory)', marginTop: 8, lineHeight: 1.15 }}>{event.title}</div>
                {event.place && <div className="editorial" style={{ fontSize: 'var(--step-0)', margin: '8px 0 20px', color: '#ffffff' }}>{event.place}</div>}
                {event.body && <p style={{ fontSize: '0.92rem', lineHeight: 1.65, color: 'rgba(245,241,232,0.85)', margin: 0 }}>{event.body}</p>}
                <Magnetic><Link className="btn" href={`/events#event-${event.id}`} style={CTA_STYLE}>Register for event →</Link></Magnetic>
              </>
            ) : (
              <>
                <div className="display" style={{ fontSize: 'var(--step-2)', color: 'var(--ivory)', marginTop: 8, lineHeight: 1.15 }}>New dates follow soon.</div>
                <Magnetic><Link className="btn" href="/events" style={CTA_STYLE}>See all events →</Link></Magnetic>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
