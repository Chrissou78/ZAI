import type { ReactNode } from 'react'
import Reveal from '@/components/site/Reveal'
import type { LegalBlock } from '@/lib/legal'
import '@/styles/pages/story.css'

// Renders the blocks as plain React text nodes (never as HTML).
export default function LegalPage({ title, blocks }: { title: string; blocks: LegalBlock[] }) {
  const out: ReactNode[] = []
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    if (b.kind === 'li') {
      const items: LegalBlock[] = []
      while (i < blocks.length && blocks[i].kind === 'li') items.push(blocks[i++])
      i--
      out.push(
        <ul key={i}>
          {items.map((it, j) => (
            <li key={j}>{it.text}</li>
          ))}
        </ul>,
      )
    } else if (b.kind === 'h2') out.push(<h2 key={i}>{b.text}</h2>)
    else if (b.kind === 'h3') out.push(<h3 key={i}>{b.text}</h3>)
    else out.push(<p key={i}>{b.text}</p>)
  }
  return (
    <div className="info legal">
      <Reveal />
      <section className="ctex-hero">
        <div className="container ctex-hero__inner">
          <div className="ctex-hero__row">
            <div>
              <h1 className="ctex-hero__title reveal">{title}</h1>
            </div>
          </div>
        </div>
      </section>
      <article className="jp-article">
        <div className="container jp-article__inner">
          <div className="jp-article__body">{out}</div>
        </div>
      </article>
    </div>
  )
}
