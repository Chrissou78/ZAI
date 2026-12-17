import DragAdd from '@/components/bag/DragAdd'
import type { Product } from '@/lib/product'
import Placeholder from '@/components/site/Placeholder'

export default function PGCard({ p, index }: { p: Product; index: number }) {
  const name = p.cardName ?? p.name
  const img = p.cardImg ?? p.img
  const kicker = p.cardKicker ?? p.tagline
  const price = p.soon ? 'Coming soon' : p.price === 0 ? 'Included' : `CHF ${p.price.toLocaleString('de-CH')}`
  const isPng = img.endsWith('.png')
  const isJpg = img.endsWith('.jpg')

  const inner = (
    <>
      <div className="pg-card__frame">
        {p.soon && img ? (
          <div
            className={`pg-card__img-wrap pg-card__soon-wrap ${isJpg ? 'pg-card__img-wrap--photo pg-card__soon-wrap--photo' : ''}`}
            data-fit={isPng ? 'contain' : undefined}
            style={{ aspectRatio: '5/7' }}
          >
            <img loading="lazy" decoding="async" src={img} alt="" aria-hidden="true" className={`pg-card__img pg-card__img--soon${isPng ? ' pg-card__img--soon-obj' : ''}`} />
            <span className="mono pg-card__soon-tag">coming soon</span>
          </div>
        ) : img ? (
          <div
            className={`pg-card__img-wrap ${img.includes('/apparel-') || img.includes('/acc-') ? 'pg-card__img-wrap--photo' : ''}`}
            data-fit={img.includes('/acc-') && isPng ? 'contain' : undefined}
            style={{ aspectRatio: '5/7' }}
          >
            <img loading="lazy" decoding="async" src={img} alt={name} className="pg-card__img" />
          </div>
        ) : p.soon ? (
          <div className="pg-card__soon" style={{ aspectRatio: '5/7' }}><span className="mono">coming soon</span></div>
        ) : (
          <Placeholder label={name} ratio="5/7" tone={(p.cardTone as 'dark' | 'glacier' | 'ochre' | 'ivory' | undefined) ?? 'auto'} />
        )}
        {p.isNew && !p.soon && <span className="pg-card__new mono">new</span>}
      </div>
      <div className="pg-card__body">
        <div className="pg-card__head">
          <h3 className="display pg-card__name">
            {name.includes(' — ') ? (
              <>
                <span className="pg-card__name-line1">{name.split(' — ')[0]}</span>
                <span className="pg-card__name-line2">{name.split(' — ').slice(1).join(' — ')}</span>
              </>
            ) : name}
          </h3>
          <div className="mono pg-card__price">{price}</div>
        </div>
        <div className="pg-card__kicker editorial">{kicker}</div>
        <div className="pg-card__meta">
          <span className="mono pg-card__arrow">→</span>
        </div>
      </div>
    </>
  )

  const cls = `pg-card reveal${p.soon ? ' pg-card--soon' : ''}`
  const style = { transitionDelay: `${(index % 3) * 60}ms` }
  return p.soon ? (
    <a className={cls} style={style}>{inner}</a>
  ) : (
    <DragAdd href={`/collection/${p.slug}`} className={cls} style={style} product={p.group === 'ski' ? undefined : { slug: p.slug, name: p.name, img: p.img, variants: p.variants }}>{inner}</DragAdd>
  )
}
