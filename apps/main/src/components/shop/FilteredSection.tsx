'use client'

import { useMemo, useState } from 'react'
import ProductGrid from '@/components/shop/ProductGrid'
import { FILTERS, applyFilters, type FilterKind, type SortId } from '@/lib/filters'
import { modelsLabel } from '@/lib/shopScroll'
import type { Product } from '@/lib/product'

const SORTS: [SortId, string][] = [
  ['featured', 'Featured'],
  ['price-asc', 'Price ↑'],
  ['price-desc', 'Price ↓'],
]

export default function FilteredSection({ kind, items, title, lede }: { kind: FilterKind; items: Product[]; title: string; lede: string }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [sort, setSort] = useState<SortId>('featured')

  // Only offer chips that match at least one product today, so no choice ends in an empty grid.
  const groups = useMemo(
    () => FILTERS[kind]
      .map((g) => ({ ...g, opts: g.opts.filter((o) => items.some(o.test)) }))
      .filter((g) => g.opts.length > 0),
    [kind, items],
  )

  const list = useMemo(() => applyFilters(items, kind, picked, sort), [items, kind, picked, sort])
  const active = Object.values(picked).reduce((n, a) => n + a.length, 0)

  const toggle = (k: string, id: string) =>
    setPicked((s) => {
      const cur = s[k] ?? []
      return { ...s, [k]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
    })
  const clear = () => { setPicked({}); setSort('featured') }

  return (
    <>
      <div className="cat-head">
        <div className="container cat-head__grid">
          <div className="cat-head__center">
            <h2 className="display cat-head__title">{title}</h2>
            <p className="cat-head__lede">{lede}</p>
          </div>
          <div className="cat-head__right">
            <span className="mono">{modelsLabel(list.length)}</span>
            {groups.length > 0 && (
              <button
                type="button"
                className={`mono pf__toggle${open ? ' is-open' : ''}`}
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
              >
                Filter{active ? ` (${active})` : ''} <span className="pf__plus" aria-hidden="true">+</span>
              </button>
            )}
          </div>
          {groups.length > 0 && (
            <div className={`pf${open ? ' is-open' : ''}`} aria-hidden={!open}>
              <div className="pf__inner">
                {groups.map((g) => (
                  <div key={g.k} className="pf__group">
                    <span className="mono pf__k">{g.k}</span>
                    <div className="pf__chips">
                      {g.opts.map((o) => {
                        const on = (picked[g.k] ?? []).includes(o.id)
                        return (
                          <button
                            key={o.id}
                            type="button"
                            tabIndex={open ? 0 : -1}
                            aria-pressed={on}
                            className={`pf__chip${on ? ' is-on' : ''}`}
                            onClick={() => toggle(g.k, o.id)}
                          >
                            {o.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
                <div className="pf__group">
                  <span className="mono pf__k">Sort</span>
                  <div className="pf__chips">
                    {SORTS.map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        tabIndex={open ? 0 : -1}
                        aria-pressed={sort === id}
                        className={`pf__chip${sort === id ? ' is-on' : ''}`}
                        onClick={() => setSort(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {(active > 0 || sort !== 'featured') && (
                  <button type="button" tabIndex={open ? 0 : -1} className="mono pf__clear" onClick={clear}>Clear all</button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {list.length > 0 ? (
        <ProductGrid items={list} sort="none" />
      ) : (
        <div className="container pf__none">
          <p>No models match these filters.</p>
          <button type="button" className="mono pf__clear" onClick={clear}>Clear all</button>
        </div>
      )}
    </>
  )
}
