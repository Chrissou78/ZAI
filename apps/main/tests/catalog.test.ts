import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { getProducts, getProduct, getSoonProducts, allProducts } from '@/lib/catalog'

const pub = (p: string) => path.join(__dirname, '..', 'public', p)

describe('catalogue', () => {
  it('has unique slugs', () => {
    const slugs = allProducts().map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('has every img and cardImg on disk under public/', () => {
    for (const p of allProducts()) {
      for (const f of [p.img, p.cardImg]) {
        if (!f) continue
        expect(f.startsWith('/assets/'), `${p.slug} ${f}`).toBe(true)
        expect(fs.existsSync(pub(f)), `${p.slug} ${f}`).toBe(true)
      }
    }
  })

  it('has a positive price for every non-soon item', () => {
    for (const p of allProducts()) {
      if (!p.soon) expect(p.price, p.slug).toBeGreaterThan(0)
    }
  })

  it('has a non-empty table for every ski that publishes data', () => {
    const skis = getProducts('ski')
    for (const p of skis) {
      if (p.slug.startsWith('onza')) expect(p.table).toBeUndefined()
      else expect(p.table?.length, p.slug).toBeGreaterThan(0)
    }
  })

  it('finds the Titan by slug', () => {
    expect(getProduct('titan')?.name).toBe('zai Titan')
    expect(getProduct('titan')?.table?.map((r) => r.l)).toEqual([155, 160, 165, 170])
    expect(getProduct('nope')).toBeUndefined()
  })

  it('matches the design list counts', () => {
    expect(getProducts('ski')).toHaveLength(11)
    expect(getProducts('apparel')).toHaveLength(10)
    expect(getProducts('acc')).toHaveLength(8)
    expect(getProducts()).toHaveLength(29)
    expect(getSoonProducts('ski')).toHaveLength(3)
    expect(getSoonProducts('apparel')).toHaveLength(2)
    expect(getSoonProducts('acc')).toHaveLength(6)
    expect(getProducts().every((p) => !p.soon)).toBe(true)
  })

  it('keeps shop order', () => {
    expect(getProducts('ski').map((p) => p.slug)[0]).toBe('onza-black')
    expect(getProducts('ski').at(-1)?.slug).toBe('disruptor-orange')
  })

  it('parses sizes and colours for soft goods', () => {
    expect(getProduct('ski-suit-men')?.sizes).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL'])
    expect(getProduct('ski-suit-men')?.colours).toEqual(['Sand', 'black', 'brown-blue'])
    expect(getProduct('hoodie')?.colours).toEqual(['Dark red'])
    expect(getProduct('helmet')?.sizes).toBeUndefined()
    expect(getProduct('titan')?.sizes).toBeUndefined()
  })

  it('keeps card images separate where Shop differs', () => {
    expect(getProduct('helmet')?.img).toBe('/assets/acc-helmet-kask.png')
    expect(getProduct('helmet')?.cardImg).toBe('/assets/keyed/acc-helmet-kask.png')
  })

  it('flags new items', () => {
    expect(getProduct('titan')?.isNew).toBe(true)
    expect(getProduct('summit')?.isNew).toBeUndefined()
  })
})
