'use client'

import { useEffect, useRef, useState } from 'react'
import type { DropProduct } from '@/lib/drop'
import { formatChf, variantLabel } from '@/lib/bag'
import { useBag } from './BagProvider'

/** Compact variant choice for a product dropped on the bag; or "Sold out" when nothing is in stock. */
export default function QuickChooser({ product, soldOut }: { product: DropProduct; soldOut: boolean }) {
  const { add, clearPending } = useBag()
  const [picked, setPicked] = useState<string | null>(null)
  const first = useRef<HTMLButtonElement>(null)

  // Land on the choice (the drawer's own focus handling leaves focus alone when it is already inside).
  useEffect(() => {
    first.current?.focus()
  }, [])

  const chosen = product.variants.find((v) => v.id === picked)
  const onAdd = () => {
    if (!chosen || !chosen.inStock) return
    add({ variantId: chosen.id, slug: product.slug, qty: 1, snapshot: { name: product.name, label: chosen.label, img: product.img, price: chosen.price } })
    clearPending()
  }

  const head = (note: string, cls: string) => (
    <div className="bag-choose__head">
      <img src={product.img} alt="" className="bag-choose__img" />
      <div>
        <div className="display bag-choose__name">{product.name}</div>
        <div className={`mono ${cls}`}>{note}</div>
      </div>
    </div>
  )

  if (soldOut) {
    return <div className="bag-choose" role="status">{head('Sold out', 'bag-choose__out')}</div>
  }

  const firstOpen = product.variants.findIndex((v) => v.inStock)
  return (
    <div className="bag-choose">
      {head('Choose an option', 'bag-choose__hint')}
      <div className="bag-choose__pills" role="radiogroup" aria-label={`Options for ${product.name}`}>
        {product.variants.map((v, i) => (
          <button
            key={v.id}
            ref={i === firstOpen ? first : undefined}
            type="button"
            role="radio"
            aria-checked={picked === v.id}
            className={`bag-choose__pill${picked === v.id ? ' is-on' : ''}`}
            disabled={!v.inStock}
            onClick={() => setPicked(v.id)}
          >
            {variantLabel(v.label) || product.name}
            {!v.inStock && <span className="bag-choose__pill-out mono">Sold out</span>}
          </button>
        ))}
      </div>
      <div className="bag-choose__foot">
        <span className="mono bag-choose__price">{chosen ? formatChf(chosen.price) : ''}</span>
        <button type="button" className="btn btn--solid" onClick={onAdd} disabled={!chosen}>
          Add
        </button>
      </div>
    </div>
  )
}
