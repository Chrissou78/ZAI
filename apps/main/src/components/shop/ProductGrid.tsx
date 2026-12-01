import type { Product } from '@/lib/product'
import PGCard from './PGCard'

export type Sort = 'featured' | 'asc' | 'desc' | 'new' | 'none'

export default function ProductGrid({ items, sort = 'featured' }: { items: Product[]; sort?: Sort }) {
  let list = items
  if (sort === 'asc') list = [...list].sort((a, b) => a.price - b.price)
  if (sort === 'desc') list = [...list].sort((a, b) => b.price - a.price)
  if (sort === 'new') list = [...list].sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0))
  return (
    <section className="section grid-sec">
      <div className="container">
        <div className="grid-sec__grid">
          {list.map((p, i) => <PGCard key={p.slug} p={p} index={i} />)}
        </div>
      </div>
    </section>
  )
}
