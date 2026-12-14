import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import BackToTop from '@/components/site/BackToTop'
import Magnetic from '@/components/site/Magnetic'
import Reveal from '@/components/site/Reveal'
import Social from '@/components/site/Social'
import { getEventsSafe } from '@/lib/catalog'
import type { ZaiEvent } from '@/lib/content'
import { nextEvent } from '@/lib/nextEvent'
import '@/styles/pages/about.css'

export const metadata: Metadata = { title: 'About — zai' }

function AboutHero() {
  return (
    <section className="ctex-hero" style={{ '--ctex-bg': "url('/assets/about-development.jpg')", '--ctex-pos': 'center 50%', '--ctex-size': '130%' } as CSSProperties}>
      <div className="ctex-hero__bg" aria-hidden="true"></div>
      <div className="container ctex-hero__inner">
        <div className="ctex-hero__top">
          <span>About · since 2003</span>
          <span>Disentis · Appenzell · Spreitenbach</span>
        </div>
        <div className="ctex-hero__row">
          <div>
            <h1 className="ctex-hero__title reveal">about zai.</h1>
            <div className="ctex-hero__strap">— a pursuit of the essential</div>
          </div>
        </div>
      </div>
    </section>
  )
}

const SECTIONS = [
  {
    id: 'origin',
    title: 'Origin',
    body: 'zai was born from the dream of creating a ski that allows you to find your own line on the mountain. Since 2003, we pursue the idea of designing and manufacturing skis that allow you to experience a new kind of movement and a feeling of freedom in the snow — just like the jackdaws in the sky.',
    img: '/assets/about-origin.jpg',
    imgAlt: 'Bernina massif — black-and-white',
    side: 'right',
    objectPosition: 'center 50%',
  },
  {
    id: 'development',
    title: 'Development',
    body: 'In our zai Lab in Spreitenbach near Zurich, we constantly work on innovative materials, new shapes, and production processes. Exceptional materials such as green slate, Rofna porphyry gneiss, vulcanized pure natural rubber, and the zai-owned carbon fibre composite — protected as the brand zaiíra® — are used to manufacture zai skis.',
    img: '/assets/about-development.jpg',
    imgAlt: 'Hands arranging ski tip prototypes at the zai Lab',
    side: 'left',
    objectPosition: 'center 50%',
  },
  {
    id: 'research',
    title: 'Research',
    body: 'zai is on a quest to optimize ski performance and design. Together with the IWK at the HSR University of Applied Sciences in Rapperswil, Innosuisse, and the Aargau Innovation Center, zai drives technical innovation by combining product development with scientific research. We are building a data-driven snow model and let our data tell us what works best in the snow — future form coming directly from optimized function.',
    img: '/assets/about-research.jpg',
    imgAlt: 'Ski emerging from press in the zai Lab',
    side: 'right',
    objectPosition: 'center 50%',
  },
  {
    id: 'manufactory',
    title: 'Manufactory',
    body: "Since 2018, zai skis are handcrafted in Appenzell under the leadership of Benedikt Germanier, with ski builders Andreas Dobler and Dano Waldburger from Timbaer — passionate skiers, all of them. In partnership with Blossom Ski from Gordona, Italy, zai manufactures its entry-level model, the zai Disruptor. Dual production with our joint-venture partner secures Swissness, local design, and expertise of the region's specialists.",
    img: '/assets/about-manufactory.jpg',
    imgAlt: 'CNC milling head shaping a zai ski',
    side: 'left',
    objectPosition: 'center 50%',
  },
  {
    id: 'apparel',
    title: 'Apparel',
    body: 'To complement our ski collection, we work with local producers and high-end designers to create ski clothing that combines style and function. With Polychromlab in Serfaus, Loro Piana wool, Zimmerli silk-and-merino baselayers, and the Herr Urs beanie knit in Turgi — every new zai product emerges from the smooth interplay between design, performance, and craftsmanship.',
    img: '/assets/about-apparel.jpg',
    imgAlt: 'zai outerwear sleeve detail',
    side: 'right',
    objectPosition: 'center 50%',
  },
  {
    id: 'growth',
    title: 'Growth',
    body: 'Collaborations with houses such as Saint Laurent, Moncler, Hublot, Bentley, and Zegna allow us to exchange experiences in design, material, and performance. Our collaborations have always been more like partnerships that allow both parties to develop their own competences in design and material expertise. In 2007, zai became the first ski brand in the world to manufacture skis from stone. In 2011, zai became the official ski of the FIS Alpine World Championships.',
    img: '/assets/about-growth.jpg',
    imgAlt: 'Saint Laurent × zai — skier with collab ski',
    side: 'left',
    objectPosition: 'center 30%',
  },
]

function AboutSections() {
  return (
    <section className="about-sections">
      <div className="container">
        {SECTIONS.map((s) => (
          <article key={s.id} className={`abrow abrow--${s.side}`} id={s.id}>
            <div className="abrow__media reveal">
              <div className="abrow__img">
                <img loading="lazy" decoding="async" src={s.img} alt={s.imgAlt} style={{ objectPosition: s.objectPosition }} />
              </div>
            </div>
            <div className="abrow__text reveal" style={{ transitionDelay: '120ms' }}>
              <h2 className="display abrow__title">{s.title}</h2>
              <p className="abrow__body">{s.body}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function Visit({ event }: { event: ZaiEvent | null }) {
  return (
    <section className="section section--dark exp">
      <img loading="lazy" decoding="async" src="/assets/exp-carve.jpg" alt="" aria-hidden="true" className="exp__bg" />
      <div className="exp__veil" />
      <div className="container exp__grid">
        <div className="exp__left reveal">
          <span className="eyebrow" style={{ color: 'var(--ivory)' }}>Experience</span>
          <h2 className="display exp__title">Try a pair on the mountain</h2>
          <p className="exp__lede">Join us at a zai ski event to test our collection, or visit the lab to experience the zai spirit.</p>
        </div>
        <div className="exp__right reveal">
          <div className="exp__mini">
            <div className="exp__mini-info">
              {event ? (
                <>
                  <div className="mono exp__mini-k">Next event · {event.short}</div>
                  <div className="display exp__mini-t">{event.title}</div>
                  {event.place && <div className="editorial exp__mini-s">{event.place}</div>}
                </>
              ) : (
                <>
                  <div className="mono exp__mini-k">Next event</div>
                  <div className="display exp__mini-t">New dates follow soon.</div>
                </>
              )}
            </div>
            <Magnetic><Link className="btn btn--solid exp__mini-cta" href="/events">See events →</Link></Magnetic>
          </div>
        </div>
      </div>
    </section>
  )
}

export default async function AboutPage() {
  const { upcoming } = await getEventsSafe()
  return (
    <div className="about">
      <Reveal />
      <AboutHero />
      <AboutSections />
      <Visit event={nextEvent(upcoming)} />
      <Social />
      <BackToTop />
    </div>
  )
}
