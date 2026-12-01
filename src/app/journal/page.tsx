import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Footer from '@/components/site/Footer'
import Nav from '@/components/site/Nav'
import Placeholder from '@/components/site/Placeholder'
import Reveal from '@/components/site/Reveal'
import '@/styles/pages/story.css'

export const metadata: Metadata = { title: 'Journal — zai' }

function JpHero() {
  return (
    <section className="ctex-hero" style={{ '--ctex-bg': "url('/assets/journal-cellulose.jpg')", '--ctex-pos': 'center 45%', '--ctex-size': '130%' } as CSSProperties}>
      <div className="ctex-hero__bg" aria-hidden="true"></div>
      <div className="container ctex-hero__inner">
        <div className="ctex-hero__top">
          <span>Journal · MMXXVI</span>
        </div>
        <div className="ctex-hero__row">
          <div>
            <h1 className="ctex-hero__title reveal">the zai <em>journal.</em></h1>
            <div className="ctex-hero__strap">— stories from the atelier</div>
          </div>
        </div>
      </div>
    </section>
  )
}

const FEATURED = {
  cat: 'Insights',
  date: 'Nov 20, 2025',
  read: '6 min read',
  title: 'Three Questions for Christian Seiler',
  dek: "On time, silence, and the next pair — a conversation in the zai Lab with one of the team's longest-standing voices. Christian sits on the long ash table, rolls a strip of titanal between his fingers, and reminds us why patience is a material like any other.",
  img: '/assets/seiler-benedikt-lab.jpg',
  objectPos: 'center 35%',
  author: 'Lea Hartmann',
  no: 'no. 048',
}

type Tone = 'ivory' | 'dark' | 'ochre' | 'glacier'
const ARCHIVE: { id: string; cat: string; date: string; title: string; excerpt: string; tone: Tone; img?: string }[] = [
  { id: 'cellulose', cat: 'Material', date: 'Sep 04, 2025', title: 'Cellulose instead of carbon: a new era in ski design', excerpt: "The lab in Spreitenbach tests a plant-based replacement for one of skiing's most reliable composites.", tone: 'ivory', img: '/assets/journal-cellulose.jpg' },
  { id: '20-years', cat: 'Anniversary', date: 'Aug 12, 2025', title: 'zai — a pioneer for 20 years', excerpt: 'Two decades, one philosophy. A short look back at where we started and what stayed the same.', tone: 'dark', img: '/assets/journal-20-years.jpg' },
  { id: 'marble-2', cat: 'Craft', date: 'Jun 18, 2025', title: 'A Ski from Marble (Part 2)', excerpt: 'Bonding a slab of stone to a moving object. The press, the press, and the press again.', tone: 'ochre', img: '/assets/journal-marble-2.jpg' },
  { id: 'wool', cat: 'Apparel', date: 'May 02, 2025', title: 'The natural power of wool', excerpt: 'Loro Piana, Zimmerli, Polychromlab — three houses, one idea. Why we keep returning to the fibre.', tone: 'glacier', img: '/assets/journal-wool.jpg' },
  { id: 'culture', cat: 'Community', date: 'Mar 21, 2025', title: 'Living the zai ski culture together', excerpt: "Notes from a season of zai owners' weekends — Corvatsch, Disentis, Andermatt.", tone: 'ivory' },
  { id: 'marble-1', cat: 'Craft', date: 'Feb 14, 2025', title: 'A Ski from Marble (Part 1)', excerpt: 'How a quarried block of Carrara becomes a chord. Beginning the most stubborn ski we make.', tone: 'dark' },
  { id: 'hint', cat: 'Design', date: 'Jan 09, 2025', title: 'How do you create a hint of nothing?', excerpt: 'Negative space, the absent edge, and the quiet line. A short essay on subtraction.', tone: 'ochre' },
  { id: 'perfect', cat: 'Essay', date: 'Dec 02, 2024', title: 'The search for the perfect ski', excerpt: 'A ski cannot be perfect. The search is the point. Twenty-two years of trying not to arrive.', tone: 'glacier' },
]

function Featured() {
  return (
    <section className="jp-featured">
      <div className="container">
        <div className="jp-featured__head reveal">
          <span className="mono jp-featured__tag">— Featured story</span>
        </div>
        <a className="jp-featured__card reveal" href="#">
          <div className="jp-featured__img">
            <img src={FEATURED.img} alt={FEATURED.title} style={{ objectPosition: FEATURED.objectPos }} />
          </div>
          <div className="jp-featured__body">
            <div className="jp-featured__meta mono">
              <span>{FEATURED.cat}</span>
              <span aria-hidden="true">·</span>
              <span>{FEATURED.date}</span>
              <span aria-hidden="true">·</span>
              <span>{FEATURED.read}</span>
              <span aria-hidden="true">·</span>
              <span>{FEATURED.no}</span>
            </div>
            <h2 className="display jp-featured__title">{FEATURED.title}</h2>
            <p className="jp-featured__dek">{FEATURED.dek}</p>
            <div className="jp-featured__foot">
              <span className="editorial jp-featured__author">By {FEATURED.author}</span>
              <span className="mono jp-featured__cta">Read the story →</span>
            </div>
          </div>
        </a>
      </div>
    </section>
  )
}

function Archive() {
  return (
    <section className="jp-archive">
      <div className="container">
        <div className="jp-archive__head reveal">
          <span className="mono jp-archive__tag">— Archive · {ARCHIVE.length} stories</span>
          <h2 className="display jp-archive__title">All <em className="editorial">stories</em></h2>
        </div>
        <div className="jp-archive__grid">
          {ARCHIVE.map((s, i) => (
            <a key={s.id} href="#" className="jp-card reveal" style={{ transitionDelay: `${(i % 4) * 80}ms` }}>
              <div className="jp-card__img">
                {s.img ? (
                  <div className="jp-card__photo" style={{ aspectRatio: '4/3' }}>
                    <img loading="lazy" decoding="async" src={s.img} alt={s.title} />
                  </div>
                ) : (
                  <Placeholder label={s.title} ratio="4/3" tone={s.tone} />
                )}
              </div>
              <div className="jp-card__body">
                <div className="jp-card__meta mono">
                  <span>{s.cat}</span>
                  <span>{s.date}</span>
                </div>
                <h3 className="editorial jp-card__title">{s.title}</h3>
                <p className="jp-card__excerpt">{s.excerpt}</p>
                <span className="mono jp-card__cta">Read →</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function JournalPage() {
  return (
    <div className="jp">
      <Reveal />
      <Nav />
      <JpHero />
      <Featured />
      <Archive />
      <Footer />
      <BackToTop />
    </div>
  )
}
