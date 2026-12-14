import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { legalAvailable } from '@/lib/legal'
import Newsletter from './Newsletter'

/** The footer must never take a page down: if the legal files cannot be checked, both links stay hidden. */
async function legalLinks(): Promise<{ terms: boolean; privacy: boolean }> {
  try {
    return await legalAvailable()
  } catch (e) {
    unstable_rethrow(e)
    return { terms: false, privacy: false }
  }
}

const SOCIALS = [
  { label: 'Instagram', href: 'https://www.instagram.com/zaiski' },
  { label: 'Facebook', href: 'https://www.facebook.com/zaiski/' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/zai-ski' },
  { label: 'YouTube', href: 'https://www.youtube.com/user/ZaiDisentis' },
]

export default async function Footer() {
  const legal = await legalLinks()
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__hero">
          <div className="footer__news">
            <div className="eyebrow" style={{ color: 'var(--fg-2)' }}>Newsletter · zai view</div>
            <h2 className="display" style={{ fontSize: 'var(--step-3)', margin: '24px 0 24px' }}>
              Be a part of our innovations.
            </h2>
            <p style={{ maxWidth: '60ch', margin: '0 0 36px', color: 'var(--fg-2)', fontSize: 'var(--step-0)', lineHeight: 1.6 }}>
              Inside news from the zai ski world: innovations and events.
            </p>
            <Newsletter />
          </div>
          <img loading="lazy" decoding="async" className="footer__logo" src="/assets/zai-logo.svg" alt="zai" />
        </div>

        <div className="footer__grid">
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Visit</div>
            <p className="footer__visit" style={{ lineHeight: 1.7, margin: 0, color: 'var(--fg-2)' }}>
              zai AG<br />
              Kesselstrasse 15, 8957 Spreitenbach<br />
              Crott 4, 7603 Vicosoprano · CH<br />
              <span className="mono" style={{ display: 'inline-block', marginTop: 8 }}>Bregaglia · Graubünden</span>
            </p>
          </div>
          <nav aria-label="Footer">
            <div className="eyebrow" style={{ marginBottom: 18 }}>Explore</div>
            <ul>
              <li><Link href="/collection">Collection</Link></li>
              <li><Link href="/events">Events</Link></li>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/journal">Journal</Link></li>
              <li><Link href="/experience">zai Experience Club</Link></li>
            </ul>
          </nav>
          <nav aria-label="Service">
            <div className="eyebrow" style={{ marginBottom: 18 }}>Service</div>
            <ul>
              <li><Link href="/dealers">Dealers</Link></li>
              <li><Link href="/collection#skiservice">Ski service</Link></li>
              <li><Link href="/shipping">Shipping</Link></li>
            </ul>
          </nav>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Socials</div>
            <ul>
              {SOCIALS.map((s) => (
                <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer__bottom mono">
          <div className="footer__legal">
            {legal.terms && <Link href="/terms">Terms</Link>}
            {legal.privacy && <Link href="/privacy">Privacy</Link>}
          </div>
          <div className="footer__meta">© MMXXVI · crafted in Switzerland · all rights reserved</div>
        </div>
      </div>
    </footer>
  )
}
