import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import BackToTop from '@/components/site/BackToTop'
import Placeholder from '@/components/site/Placeholder'
import Reveal from '@/components/site/Reveal'
import { getStories } from '@/lib/catalog'
import { readingTime, type Story } from '@/lib/content'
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

type Tone = 'ivory' | 'dark' | 'ochre' | 'glacier'
/** Placeholder tones for stories without a picture, in the design's rotation. */
const TONES: Tone[] = ['ivory', 'dark', 'ochre', 'glacier']

/** The story marked featured (else the newest), as the design's featured card. */
function Featured({ s }: { s: Story }) {
  return (
    <section className="jp-featured">
      <div className="container">
        <div className="jp-featured__head reveal">
          <span className="mono jp-featured__tag">— Featured story</span>
        </div>
        <Link className="jp-featured__card reveal" href={`/journal/${s.slug}`}>
          <div className="jp-featured__img">
            {s.img && <img src={s.img} alt={s.title} style={{ objectPosition: 'center 35%' }} />}
          </div>
          <div className="jp-featured__body">
            <div className="jp-featured__meta mono">
              <span>{s.cat}</span>
              <span aria-hidden="true">·</span>
              <span>{s.date}</span>
              <span aria-hidden="true">·</span>
              <span>{readingTime(s)}</span>
            </div>
            <h2 className="display jp-featured__title">{s.title}</h2>
            <p className="jp-featured__dek">{s.excerpt}</p>
            <div className="jp-featured__foot">
              <span className="mono jp-featured__cta">Read the story →</span>
            </div>
          </div>
        </Link>
      </div>
    </section>
  )
}

function Archive({ stories }: { stories: Story[] }) {
  return (
    <section className="jp-archive">
      <div className="container">
        <div className="jp-archive__head reveal">
          <span className="mono jp-archive__tag">— Archive · {stories.length} stories</span>
          <h2 className="display jp-archive__title">All <em className="editorial">stories</em></h2>
        </div>
        <div className="jp-archive__grid">
          {stories.map((s, i) => (
            <Link key={s.slug} href={`/journal/${s.slug}`} className="jp-card reveal" style={{ transitionDelay: `${(i % 4) * 80}ms` }}>
              <div className="jp-card__img">
                {s.img ? (
                  <div className="jp-card__photo" style={{ aspectRatio: '4/3' }}>
                    <img loading="lazy" decoding="async" src={s.img} alt={s.title} />
                  </div>
                ) : (
                  <Placeholder label={s.title} ratio="4/3" tone={TONES[i % TONES.length]} />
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
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

export default async function JournalPage() {
  const stories = await getStories()
  const featured = stories.find((s) => s.featured) ?? stories[0]
  return (
    <div className="jp">
      <Reveal />
      <JpHero />
      {featured && <Featured s={featured} />}
      <Archive stories={stories.filter((s) => s !== featured)} />
      <BackToTop />
    </div>
  )
}
