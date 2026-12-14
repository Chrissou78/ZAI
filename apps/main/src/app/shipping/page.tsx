import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import { formatChf } from '@/lib/bag'
import { SHIPPING_ZONES, type ZoneId } from '@/lib/shipping'
import '@/styles/pages/info.css'

export const metadata: Metadata = { title: 'Shipping — zai' }

const ROWS: { zone: ZoneId; destination: string }[] = [
  { zone: 'CH', destination: 'Switzerland and Liechtenstein' },
  { zone: 'EU', destination: 'Europe' },
  { zone: 'WORLD', destination: 'Outside Europe' },
]

const chf = (n: number) => `${formatChf(n)}.–`

export default function ShippingPage() {
  return (
    <div className="info shipping">
      <Reveal />
      <section className="ctex-hero">
        <div className="container ctex-hero__inner">
          <div className="ctex-hero__top">
            <span>Service · shipping</span>
          </div>
          <div className="ctex-hero__row">
            <div>
              <h1 className="ctex-hero__title reveal">shipping</h1>
              <div className="ctex-hero__strap">— delivery, costs and tracking</div>
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container ship__grid">
          <div className="ship__block">
            <div className="mono ship__label">Carriers</div>
            <div className="ship__body">
              <h2>Who delivers your order</h2>
              <div className="ship__carriers">
                <div className="ship__carrier">
                  <span className="mono">Within Switzerland</span>
                  <div>Planzer Paketdienst or Swiss Post</div>
                </div>
                <div className="ship__carrier">
                  <span className="mono">Outside Switzerland</span>
                  <div>Würth</div>
                </div>
              </div>
            </div>
          </div>
          <div className="ship__block">
            <div className="mono ship__label">Good to know</div>
            <div className="ship__body">
              <h2>Before you order</h2>
              <p>We do not deliver to post office boxes.</p>
              <p>For partial shipments, shipping costs are charged only once.</p>
              <p>
                Orders are processed and shipped <strong>Monday to Friday, 08:00 – 17:00</strong>, excluding public holidays.
              </p>
            </div>
          </div>
          <div className="ship__block">
            <div className="mono ship__label">Costs &amp; times</div>
            <div className="ship__body">
              <h2>Delivery costs and times</h2>
              <p>The carriers available for your delivery country, with delivery charges and times:</p>
              <div className="ship__table-wrap">
                <table className="ship__table">
                  <thead>
                    <tr>
                      <th>Destination</th>
                      <th>Carrier</th>
                      <th>Charges</th>
                      <th>Delivery time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ROWS.map(({ zone, destination }) => {
                      const z = SHIPPING_ZONES[zone]
                      return (
                        <tr key={zone}>
                          <td>{destination}</td>
                          <td>{z.carrier}</td>
                          <td>
                            {formatChf(z.fee)}.– up to {chf(z.freeFrom - 1)}
                            <br />
                            <span>Free shipping from {chf(z.freeFrom)}</span>
                          </td>
                          <td>Within {z.days} days</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <p>Import duties and taxes outside Switzerland are paid by the recipient.</p>
            </div>
          </div>
          <div className="ship__block">
            <div className="mono ship__label">Tracking</div>
            <div className="ship__body">
              <h2>Follow your parcel</h2>
              <p>
                Once your order has shipped, you receive an email with a tracking number. One to two hours later, you can check the
                status of your shipment through the link in that email.
              </p>
            </div>
          </div>
          <div className="ship__block">
            <div className="mono ship__label">Questions</div>
            <div className="ship__body">
              <h2>Need help?</h2>
              <p>
                Write to us at <a href="mailto:info@zai.ch">info@zai.ch</a>.
              </p>
            </div>
          </div>
        </div>
      </section>
      <BackToTop />
    </div>
  )
}