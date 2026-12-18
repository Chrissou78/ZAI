import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import { getStory, storySlugs } from '@/lib/catalog'
import { readingTime } from '@/lib/content'
import '@/styles/pages/story.css'

// Stories published in the club admin appear without a rebuild.
export const dynamicParams = true

export function generateStaticParams() {
  return storySlugs()
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const s = await getStory(slug).catch(() => undefined)
  return { title: s ? `${s.title} — zai` : 'Journal — zai' }
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const s = await getStory(slug)
  if (!s) notFound()
  const hero = { '--ctex-bg': `url(${JSON.stringify(s.img || '/assets/journal-cellulose.jpg')})`, '--ctex-pos': 'center 45%', '--ctex-size': 'cover' } as CSSProperties
  return (
    <div className="jp">
      <Reveal />
      <section className="ctex-hero" style={hero}>
        <div className="ctex-hero__bg" aria-hidden="true"></div>
        <div className="container ctex-hero__inner">
          <div className="ctex-hero__top">
            <Link href="/journal">← Journal</Link>
            <span>{s.cat}</span>
          </div>
          <div className="ctex-hero__row">
            <div>
              <h1 className="ctex-hero__title reveal">{s.title}</h1>
              <div className="ctex-hero__strap">— {s.date}</div>
            </div>
          </div>
        </div>
      </section>

      <article className="jp-article">
        <div className="container jp-article__inner">
          <div className="jp-featured__meta mono">
            <span>{s.cat}</span>
            <span aria-hidden="true">·</span>
            <span>{s.date}</span>
            <span aria-hidden="true">·</span>
            <span>{readingTime(s)}</span>
          </div>
          {s.img && (
            <div className="jp-featured__img">
              <img src={s.img} alt={s.title} style={{ objectPosition: 'center 35%' }} />
            </div>
          )}
          <div className="jp-article__body">
            {s.body.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <div className="jp-featured__foot">
            <Link href="/journal" className="mono jp-featured__cta">← All stories</Link>
          </div>
        </div>
      </article>
      <BackToTop />
    </div>
  )
}
