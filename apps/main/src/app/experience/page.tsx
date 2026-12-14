import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Magnetic from '@/components/site/Magnetic'
import Reveal from '@/components/site/Reveal'
import { clubUrl } from '@/lib/club'
import '@/styles/pages/experience.css'

export const metadata: Metadata = { title: 'zai Experience Club' }

const CARD_STEPS = [
  'Create your account, free to join and open to all',
  'Register the zai products you own to earn points',
  'Start earning points, joining events, and unlocking member privileges',
]

const STEPS = [
  {
    t: 'Tap your experience card with your phone',
    b: 'Tap your zai Experience Card with your phone and access the zai world after signing up. By successfully claiming your card as a new client, you will have the chance to win a weekend getaway for two, revealed through a mystery box, each year.',
  },
  {
    t: 'Select your purchased items and get access',
    b: 'Select your purchased zai items within the portal and access your zai Experience World to view exclusive benefits and track your collection.',
  },
  {
    t: 'Unlock exclusive benefits',
    b: 'Activate your free ski insurance, access exclusive events, skiing experiences, factory tours, quarry visits, personal meet-and-greets, and more. Additional benefits revealed over time.',
  },
  {
    t: 'Experience zai',
    b: 'Join us at a zai ski event to test our ski collection or come and visit us in our lab to experience the zai spirit.',
  },
]

const BENEFITS = [
  { t: 'Free Ski Insurance', b: 'Activate complimentary insurance on every new zai ski purchase directly through your portal.' },
  { t: 'Exclusive Events', b: 'Priority access to ski demos, factory tours, quarry visits, and personal meet-and-greets.' },
  { t: 'Your Collection', b: 'Register the zai products you own and manage your personal zai ski collection all in one place.' },
]

const TIERS = [
  { n: 'White', r: '500 – 2,499 points', v: 'CHF 25' },
  { n: 'Blue', r: '2,500 – 4,999 points', v: 'CHF 50' },
  { n: 'Red', r: '5,000 – 9,999 points', v: 'CHF 100' },
  { n: 'Black', r: '10,000 – 14,999 points', v: 'CHF 200' },
  { n: 'Diamond', r: '15,000+ points', v: 'CHF 300' },
]

export default function ExperiencePage() {
  const club = clubUrl()
  return (
    <div className="xc">
      <Reveal />

      <section className="xc-hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="xc-hero__bg" src="/assets/hero-alps.jpg" alt="" aria-hidden="true" />
        <div className="xc-hero__veil" />
        <div className="container xc-hero__inner">
          <span className="eyebrow xc-hero__eyebrow">zai Experience Club</span>
          <h1 className="display xc-hero__title">
            Your world.
            <br />
            Beyond the mountain.
          </h1>
          <p className="xc-hero__lede">
            Claim your products, sign up for zai events, and manage your personal zai ski collection all in one place.
          </p>
          <div className="xc-hero__cta">
            <Magnetic>
              <a className="btn btn--accent" href={club} target="_blank" rel="noopener noreferrer">
                Join the club →
              </a>
            </Magnetic>
            <a className="btn xc-btn-ghost" href="#xc-how">
              How it works
            </a>
          </div>
          <ul className="mono xc-hero__facts">
            <li>Free to join</li>
            <li>Exclusive events</li>
            <li>Points and rewards</li>
          </ul>
        </div>
      </section>

      <section className="section xc-card">
        <div className="container xc-card__grid">
          <div className="reveal">
            <span className="eyebrow">zai experience card</span>
            <h2 className="display xc-title">Your key to everything zai</h2>
            <p className="xc-lede">
              The zai Experience Club is open to everyone. Create an account and you are a member, no purchase needed. If you
              already own zai products, register them here to earn points and unlock more.
            </p>
            <ol className="xc-card__steps">
              {CARD_STEPS.map((s, i) => (
                <li key={i}>
                  <span className="mono">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="xc-card__visual reveal">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="xc-ecard-img" src="/assets/zai-member-card.webp" alt="zai Experience Club member card" />
          </div>
        </div>
      </section>

      <section id="xc-how" className="section section--dark xc-steps">
        <div className="container">
          <div className="reveal">
            <span className="eyebrow">How it works</span>
            <h2 className="display xc-title">Get your zai experience card</h2>
          </div>
          <div className="xc-steps__grid">
            {STEPS.map((s, i) => (
              <article key={i} className="xc-step reveal" style={{ transitionDelay: `${i * 70}ms` }}>
                <span className="mono xc-step__n">Step {String(i + 1).padStart(2, '0')}</span>
                <h3 className="xc-step__t">{s.t}</h3>
                <p className="xc-step__b">{s.b}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section xc-benefits">
        <div className="container">
          <div className="reveal">
            <span className="eyebrow">Exclusive benefits</span>
            <h2 className="display xc-title">What you unlock</h2>
          </div>
          <div className="xc-benefits__grid">
            {BENEFITS.map((it, i) => (
              <article key={i} className="xc-benefit reveal" style={{ transitionDelay: `${i * 70}ms` }}>
                <h3 className="xc-benefit__t">{it.t}</h3>
                <p className="xc-benefit__b">{it.b}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--dark xc-tiers">
        <div className="container">
          <div className="reveal">
            <span className="eyebrow">Loyalty tiers</span>
            <h2 className="display xc-title">Points &amp; tiers</h2>
            <p className="xc-lede">Progress through tiers by claiming products and accumulating experience points.</p>
          </div>
          <div className="xc-tiers__grid">
            {TIERS.map((t, i) => (
              <div key={t.n} className={`xc-tier xc-tier--${t.n.toLowerCase()} reveal`} style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="mono xc-tier__i">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="xc-tier__n">{t.n}</h3>
                <div className="xc-tier__r">{t.r}</div>
                <div className="xc-tier__v">
                  <span className="mono">Event voucher</span>
                  <strong>{t.v}</strong>
                </div>
              </div>
            ))}
          </div>
          <p className="xc-tiers__note">
            Every tier unlocks a one-time event voucher, redeemable against any zai ski event purchase. Each voucher is valid for
            two years from the day you claim it, one per member, per tier.
          </p>
        </div>
      </section>

      <section className="section xc-join">
        <div className="container xc-join__inner reveal">
          <div>
            <h2 className="display xc-title">Join the club</h2>
            <p className="xc-lede">Free to join, no purchase needed.</p>
          </div>
          <Magnetic>
            <a className="btn btn--accent" href={club} target="_blank" rel="noopener noreferrer">
              Sign up / Log in →
            </a>
          </Magnetic>
        </div>
      </section>

      <BackToTop />
    </div>
  )
}
