import type { CSSProperties } from 'react'
import Link from 'next/link'
import DragAdd from '@/components/bag/DragAdd'
import Hero from '@/components/home/Hero'
import NextEvent from '@/components/home/NextEvent'
import Philosophy from '@/components/home/Philosophy'
import SwipeTrack from '@/components/home/SwipeTrack'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import Social from '@/components/site/Social'
import { allProducts, getEventsSafe, getStories, type Product } from '@/lib/catalog'
import type { DropProduct } from '@/lib/drop'
import type { Story } from '@/lib/content'
import { nextEvent } from '@/lib/nextEvent'
import '@/styles/pages/home.css'

const COLLECTIONS = [
  { href: '/collection#ski', title: 'Ski', alt: 'Onza on glacier ridge', src: '/assets/ski-stone-slate-binding.jpg', filter: undefined },
  { href: '/collection#apparel', title: 'Apparel', alt: 'Ski jacket and pants', src: '/assets/apparel-cuff.jpg', filter: undefined },
  { href: '/collection#accessories', title: 'Accessories', alt: 'Helmet and goggles', src: '/assets/accessories-helmet-goggles.jpg', filter: 'brightness(0.88) contrast(0.95) saturate(0.78)' },
]

function Collections() {
  return (
    <section className="section collections">
      <div className="container">
        <div className="collections__head">
          <h2 className="display reveal" style={{ fontSize: 'var(--step-5)', maxWidth: '18ch', margin: 0 }}>
            Three collections<br />One philosophy
          </h2>
        </div>
        <div className="collections__grid">
          {COLLECTIONS.map((it, i) => (
            <Link key={it.href} className="col-card reveal" style={{ transitionDelay: `${i * 80}ms` }} href={it.href}>
              <div className="col-card__img" style={{ aspectRatio: '3/3.6' }}>
                <img loading="lazy" decoding="async" src={it.src} alt={it.alt} style={it.filter ? { filter: it.filter } : undefined} />
              </div>
              <div className="col-card__over">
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
          <h2 className="display arrivals__title">
            Latest arrivals of the season
          </h2>
        </div>
        <SwipeTrack count={items.length} trackClassName="arrivals__grid" dotsClassName="arrivals__dots">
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
        </SwipeTrack>
      </div>
    </section>
  )
}

/** The three newest journal stories that have a picture. */
function Journal({ stories }: { stories: Story[] }) {
  const shown = stories.filter((s) => s.img).slice(0, 3)
  return (
    <section className="section journal">
      <div className="container">
        <div className="journal__head">
          <h2 className="display reveal" style={{ fontSize: 'var(--step-4)', marginTop: 12 }}>
            Stories from the atelier
          </h2>
          <Link href="/journal" className="mono journal__all">All stories →</Link>
        </div>
        <SwipeTrack count={shown.length} trackClassName="journal__grid" dotsClassName="journal__dots">
          {shown.map((s, i) => (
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
        </SwipeTrack>
      </div>
    </section>
  )
}

export default async function Home() {
  const [products, stories, { upcoming }] = await Promise.all([allProducts(), getStories(), getEventsSafe()])
  return (
    <div className="home">
      <Reveal />
      <Hero />
      <Collections />
      <NextEvent event={nextEvent(upcoming)} />
      <Arrivals items={arrivals(products)} />
      <Philosophy />
      <Journal stories={stories} />
      <Social />
      <BackToTop />
    </div>
  )
}
