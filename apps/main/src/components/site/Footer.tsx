import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { getProducts, type Product } from '@/lib/catalog'
import Newsletter from './Newsletter'

/** The skis the footer lists, by slug; names come from the catalogue, products not live are left out. */
const FOOTER_SKIS = ['titan', 'stone-white-marble', 'summit']

/** The footer must never take a page down: without the catalogue it lists the groups only. */
async function footerSkis(): Promise<Product[]> {
  try {
    const skis = await getProducts('ski')
    return FOOTER_SKIS.flatMap((slug) => skis.filter((p) => p.slug === slug))
  } catch (e) {
    unstable_rethrow(e) // let Next turn the page dynamic when the API is down at build
    return []
  }
}

export default async function Footer() {
  const skis = await footerSkis()
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__hero">
          <div className="eyebrow" style={{ color: 'var(--fg-2)' }}>Newsletter · zai view</div>
          <h2 className="display" style={{ fontSize: 'var(--step-3)', margin: '24px 0 24px', maxWidth: '18ch' }}>
            Be a part of our <em className="editorial" style={{ color: '#ffffff' }}>innovations</em>.
          </h2>
          <p style={{ maxWidth: '60ch', margin: '0 0 36px', color: 'var(--fg-2)', fontSize: 'var(--step-0)', lineHeight: 1.6 }}>
            Do you share our passion for ski, snow and mountains? Discover the zai view and receive inside news from the zai ski world. Never miss an innovation or an event.
          </p>
          <Newsletter />
        </div>

        <div className="footer__grid">
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Visit</div>
            <p style={{ lineHeight: 1.7, margin: 0, color: 'var(--fg-2)' }}>
              zai AG<br />
              Kesselstrasse 15, 8957 Spreitenbach<br />
              Crott 4, 7603 Vicosoprano · CH<br />
              <span className="mono" style={{ display: 'inline-block', marginTop: 8 }}>Bregaglia · Graubünden</span>
            </p>
            <img loading="lazy" decoding="async" className="footer__logo" src="/assets/zai-logo.svg" alt="zai" />
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Collection</div>
            <ul>
              {skis.map((p) => <li key={p.slug}><Link href={`/collection/${p.slug}`}>{p.cardName ?? p.name}</Link></li>)}
              <li><Link href="/collection#apparel">Apparel</Link></li>
              <li><Link href="/collection#accessories">Accessories</Link></li>
            </ul>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Atelier</div>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li>Process</li>
              <li><Link href="/journal">Journal</Link></li>
              <li><Link href="/events">Events</Link></li>
              <li>Experience Card</li>
              <li>Contact</li>
            </ul>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Index</div>
            <ul><li><a href="https://www.instagram.com/zai_ski/" target="_blank" rel="noreferrer">Instagram</a></li><li>YouTube</li><li>LinkedIn</li><li>Terms</li><li>Privacy</li></ul>
          </div>
        </div>

        <div className="footer__big">
          <div className="footer__meta mono">© MMXXVI · crafted in Switzerland · all rights reserved</div>
        </div>
      </div>
    </footer>
  )
}
