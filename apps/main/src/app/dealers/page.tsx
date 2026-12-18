import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import DealerJump from '@/components/dealers/DealerJump'
import { dealersBy, slug } from '@/lib/dealers'
import '@/styles/pages/info.css'

export const metadata: Metadata = { title: 'Dealers — zai' }

export default function DealersPage() {
  const groups = dealersBy()
  return (
    <div className="info dealer">
      <Reveal />
      <section className="ctex-hero">
        <div className="container ctex-hero__inner">
          <div className="ctex-hero__top">
            <span>Dealers · worldwide</span>
          </div>
          <div className="ctex-hero__row">
            <div>
              <h1 className="ctex-hero__title reveal">find a zai dealer</h1>
              <div className="ctex-hero__strap">— You can purchase zai skis at different ski stores around the world</div>
            </div>
          </div>
        </div>
      </section>
      <DealerJump groups={groups.map((g) => ({ region: g.region, countries: g.countries.map((c) => c.country) }))} />
      {groups.map((g) => (
        <section key={g.region} id={'r-' + slug(g.region)} className="section dealer__region">
          <div className="container">
            <h2 className="display dealer__region-title">{g.region}</h2>
            {g.countries.map(({ country, dealers }) => (
              <div key={country} id={'c-' + slug(country)} className="dealer__country">
                <div className="dealer__country-head">
                  <h3 className="dealer__country-title">{country}</h3>
                  <span className="mono dealer__count">{String(dealers.length).padStart(2, '0')}</span>
                </div>
                <div className="dealer__grid">
                  {dealers.map((d, i) => (
                    <article key={country + i} className="dealer__card">
                      <h4 className="dealer__name">{d.n}</h4>
                      <p className="dealer__addr">
                        {d.a && (
                          <>
                            {d.a}
                            <br />
                          </>
                        )}
                        {d.city}
                      </p>
                      <div className="dealer__links">
                        {d.w && (
                          <a href={'https://' + d.w} target="_blank" rel="noopener noreferrer">
                            {d.w.replace(/^www\./, '')}
                          </a>
                        )}
                        {d.e && <a href={'mailto:' + d.e}>{d.e}</a>}
                        {d.p && <a href={'tel:' + d.p.replace(/\s+/g, '')}>{d.p}</a>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <BackToTop />
    </div>
  )
}