import type { CSSProperties } from 'react'
import Link from 'next/link'
import DragAdd from '@/components/bag/DragAdd'
import Hero from '@/components/home/Hero'
import Philosophy from '@/components/home/Philosophy'
import Quiz from '@/components/quiz/Quiz'
import BackToTop from '@/components/site/BackToTop'
import Magnetic from '@/components/site/Magnetic'
import Reveal from '@/components/site/Reveal'
import { quizProducts } from '@/components/quiz/quizData'
import { allProducts, getStories, type Product } from '@/lib/catalog'
import type { DropProduct } from '@/lib/drop'
import type { Story } from '@/lib/content'
import '@/styles/pages/home.css'

const TICKER = [
  'made in switzerland',
  'skis · apparel · accessories',
  'official ski of the fis alpine world championships 2011',
]

function TickerBand() {
  return (
    <section className="ticker">
      <div className="ticker__row">
        <div className="marquee">
          <div className="marquee__track">
            {Array.from({ length: 6 }).flatMap((_, r) =>
              TICKER.flatMap((t, i) => [
                <span key={`${r}-${i}a`} className="marquee__item">{t}</span>,
                <span key={`${r}-${i}b`} className="marquee__item"><em>·</em></span>,
              ]),
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

const COLLECTIONS = [
  { label: '01', title: 'Ski', alt: 'Onza on glacier ridge', src: '/assets/ski-stone-slate-binding.jpg', filter: undefined },
  { label: '02', title: 'Apparel', alt: 'Ski jacket and pants', src: '/assets/apparel-cuff.jpg', filter: undefined },
  { label: '03', title: 'Accessories', alt: 'Helmet and goggles', src: '/assets/accessories-helmet-goggles.jpg', filter: 'brightness(0.88) contrast(0.95) saturate(0.78)' },
]

function Collections() {
  return (
    <section className="section collections">
      <div className="container">
        <div className="collections__head">
          <span className="eyebrow reveal">Chapter I · Collections</span>
          <h2 className="display reveal" style={{ fontSize: 'var(--step-5)', maxWidth: '18ch', margin: '16px 0 0' }}>
            Three collections<br /><em className="editorial">One</em> philosophy
          </h2>
        </div>
        <div className="collections__grid">
          {COLLECTIONS.map((it, i) => (
            <Link key={it.label} className="col-card reveal" style={{ transitionDelay: `${i * 80}ms` }} href="/collection">
              <div className="col-card__img" style={{ aspectRatio: '3/3.6' }}>
                <img loading="lazy" decoding="async" src={it.src} alt={it.alt} style={it.filter ? { filter: it.filter } : undefined} />
              </div>
              <div className="col-card__over">
                <span className="mono">— {it.label}</span>
                <h3 className="display col-card__title">{it.title}</h3>
                <span className="col-card__cta mono">Explore →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

/*
 * The season's arrivals: catalogue products picked by slug (name and image come from the
 * catalogue; a product that is not live is left out) plus the Moncler collaboration teaser,
 * which is not a catalogue product.
 */
type Arrival = { id: string; title: string; desc: string; img: string; href: string; tint: string; product?: DropProduct }
type ArrivalPick = { slug: string; desc: string; tint: string } | (Arrival & { slug?: undefined })

const ARRIVALS: ArrivalPick[] = [
  { slug: 'titan', desc: 'The glacier in the ski – developed for agility and lightning-fast response.', tint: 'var(--glacier)' },
  { slug: 'stone-black-marble', desc: 'The latest member of the zai Stone ski family – a unique, natural character.', tint: 'var(--ink)' },
  { slug: 'summit', desc: 'Beyond the piste. An allmountain ski for all types of terrain and snow.', tint: 'var(--ochre)' },
  {
    id: 'moncler-zai',
    title: 'The Moncler Zai',
    desc: "Couture collaboration. Moncler design meets zai's stone-ski craftsmanship.",
    img: '/assets/ski-moncler-zai.png',
    href: '/collection',
    tint: 'var(--rust)',
  },
]

function arrivals(products: Product[]): Arrival[] {
  return ARRIVALS.flatMap((a) => {
    if (a.slug === undefined) return [a]
    const p = products.find((x) => x.slug === a.slug && !x.soon)
    return p ? [{ id: p.slug, title: p.name, desc: a.desc, img: p.img, href: `/collection/${p.slug}`, tint: a.tint, product: { slug: p.slug, name: p.name, img: p.img, variants: p.variants } }] : []
  })
}

function ArrivalLink({ a, style, children }: { a: Arrival; style: CSSProperties; children: React.ReactNode }) {
  return a.product ? (
    <DragAdd href={a.href} className="arrival reveal" style={style} product={a.product}>{children}</DragAdd>
  ) : (
    <Link href={a.href} className="arrival reveal" style={style}>{children}</Link>
  )
}

function Arrivals({ items }: { items: Arrival[] }) {
  return (
    <section className="section arrivals">
      <div className="container">
        <div className="arrivals__head reveal">
          <span className="eyebrow" style={{ color: 'var(--ink)' }}>Chapter IV</span>
          <h2 className="display arrivals__title">
            Latest arrivals <em className="editorial">of the season</em>
          </h2>
        </div>
        <div className="arrivals__grid">
          {items.map((a, i) => (
            <ArrivalLink key={a.id} a={a} style={{ transitionDelay: `${i * 80}ms` }}>
              <div className="arrival__visual" style={{ '--tint': a.tint } as CSSProperties}>
                <img loading="lazy" decoding="async" src={a.img} alt={a.title} className="arrival__ski" />
              </div>
              <div className="arrival__meta">
                <h3 className="display arrival__name">{a.title}</h3>
                <p className="arrival__desc">{a.desc}</p>
                <span className="mono arrival__cta">Discover →</span>
              </div>
            </ArrivalLink>
          ))}
        </div>
      </div>
    </section>
  )
}

const STATS = [
  { t: 'Founded in Disentis', k: '2003', sub: 'manufacturing in Appenzell since 2018, lab in Spreitenbach' },
  { t: 'First stone ski in the world', k: '2007', sub: 'the only brand with an upper chord of natural stone' },
  { t: 'Official ski of the FIS', k: '2011', sub: 'Alpine World Championships' },
  { t: 'Couture collaborations', k: 'four houses', sub: 'Hublot · Bentley · Moncler · Saint Laurent' },
]

function StatsSection() {
  return (
    <section className="section stats">
      <div className="container">
        <div className="stats__head reveal">
          <span className="eyebrow">Chapter V · Milestones</span>
        </div>
        <div className="stats__grid">
          {STATS.map((s, i) => (
            <div key={i} className="stat reveal" style={{ transitionDelay: `${i * 60}ms` }}>
              <h3 className="display stat__t">{s.t}</h3>
              <div className="mono stat__sub"><span className="stat__k">{s.k}</span> — {s.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** The three newest journal stories that have a picture. */
function Journal({ stories }: { stories: Story[] }) {
  return (
    <section className="section section--dark journal">
      <div className="container">
        <div className="journal__head">
          <span className="eyebrow" style={{ color: '#8a95ad' }}>Chapter VI · Journal</span>
          <h2 className="display reveal" style={{ fontSize: 'var(--step-4)', marginTop: 12 }}>
            Stories from the <em className="editorial" style={{ color: '#ffffff' }}>atelier</em>
          </h2>
          <Link href="/journal" className="mono journal__all">All stories →</Link>
        </div>
        <div className="journal__grid">
          {stories.filter((s) => s.img).slice(0, 3).map((s, i) => (
            <Link key={s.slug} className="j-card reveal" style={{ transitionDelay: `${i * 80}ms` }} href={`/journal/${s.slug}`}>
              <div className="j-card__img" style={{ aspectRatio: '4/3.1' }}>
                <img loading="lazy" decoding="async" src={s.img} alt={s.title} />
              </div>
              <div className="j-card__body">
                <div className="mono j-card__meta"><span>{s.cat}</span><span>{s.date}</span></div>
                <h3 className="editorial j-card__title">{s.title}</h3>
                <span className="mono j-card__cta">Read →</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

function Experience() {
  return (
    <section className="section section--dark exp">
      <img loading="lazy" decoding="async" src="/assets/exp-carve.jpg" alt="" aria-hidden="true" className="exp__bg" />
      <div className="exp__veil" />
      <div className="container exp__grid">
        <div className="exp__left reveal">
          <span className="eyebrow" style={{ color: 'var(--ivory)' }}>Chapter VII · Experience</span>
          <h2 className="display" style={{ fontSize: 'var(--step-5)', marginTop: 16, maxWidth: '14ch' }}>
            Try a <em className="editorial">pair</em> on the mountain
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
            <div className="mono" style={{ color: 'var(--ivory)', letterSpacing: '0.12em' }}>07.–10.12.2026</div>
            <div className="display" style={{ fontSize: 'var(--step-2)', color: 'var(--ivory)', marginTop: 8, lineHeight: 1.15 }}>zai Ski Experience Days</div>
            <div className="editorial" style={{ fontSize: 'var(--step-0)', margin: '8px 0 20px', color: '#ffffff' }}>at Hotel Chasa Montana***** in Samnaun</div>
            <p style={{ fontSize: '0.92rem', lineHeight: 1.65, color: 'rgba(245,241,232,0.85)', margin: 0 }}>
              zai presents its new designs featuring innovative material combinations and creative construction concepts. Together, we will spend the day searching for our own individual lines on the mountain — playfully in the snow, like jackdaws in the sky.
            </p>
            <Magnetic><a className="btn" href="mailto:info@zai.ch?subject=Registration%20%E2%80%94%20zai%20Ski%20Experience%20Days%2C%20Samnaun" style={{ marginTop: 24, background: '#7D1E2C', color: 'var(--ivory)', borderColor: '#7D1E2C', width: '100%', justifyContent: 'center' }}>Register for event →</a></Magnetic>
          </div>
        </div>
      </div>
    </section>
  )
}

export default async function Home() {
  const [products, stories] = await Promise.all([allProducts(), getStories()])
  return (
    <div className="home">
      <Reveal />
      <Hero />
      <TickerBand />
      <Collections />
      <Philosophy />
      <Quiz
        variant="editorial"
        eyebrow="Chapter III · Matchmaker"
        title={<>Find the ski that is <em className="editorial">yours</em>.</>}
        intro="Tell us how you ski and we'll tell you which zai belongs under your feet. Six questions, and every answer is weighed against the whole collection."
        products={quizProducts(products)}
      />
      <Arrivals items={arrivals(products)} />
      <StatsSection />
      <Journal stories={stories} />
      <Experience />
      <BackToTop />
    </div>
  )
}
