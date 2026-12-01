'use client'

import Link from 'next/link'
import { useState } from 'react'

export default function Footer() {
  const [done, setDone] = useState(false)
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
          {done ? (
            <p role="status" style={{ margin: 0, fontSize: 'var(--step-0)' }}>Thank you — you are on the list.</p>
          ) : (
            <form
              className="footer__form"
              onSubmit={(e) => {
                e.preventDefault()
                setDone(true)
              }}
            >
              <input type="email" placeholder="your@address" required />
              <button className="btn btn--accent" type="submit">Subscribe →</button>
            </form>
          )}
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
              <li><Link href="/collection/titan">Titan</Link></li>
              <li><Link href="/collection/stone-white-marble">Stone Marble</Link></li>
              <li><Link href="/collection/summit">Summit</Link></li>
              <li>Spada</li>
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
