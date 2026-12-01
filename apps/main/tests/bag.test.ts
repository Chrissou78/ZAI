import { describe, it, expect } from 'vitest'
import { addLine, setQty, removeLine, subtotal, validVariant, loadBag, bagCount, formatChf, MAX_QTY } from '@/lib/bag'
import { getProduct, getProducts } from '@/lib/catalog'

const ski = getProducts('ski').find((p) => p.table && p.table.length)!
const noTableSki = getProducts('ski').find((p) => !p.table)!
const sized = getProducts().find((p) => p.sizes?.length && p.colours?.length)!
const sizeOnly = getProducts().find((p) => p.sizes?.length && !p.colours?.length)
const plain = getProducts().find((p) => p.group !== 'ski' && !p.sizes?.length && !p.colours?.length)
const len = `${ski.table![0].l} cm`

describe('addLine', () => {
  it('adds a new line', () => {
    expect(addLine([], { slug: ski.slug, variant: len, qty: 1 })).toEqual([{ slug: ski.slug, variant: len, qty: 1 }])
  })
  it('merges the same slug and variant', () => {
    const b = addLine([{ slug: ski.slug, variant: len, qty: 2 }], { slug: ski.slug, variant: len, qty: 3 })
    expect(b).toEqual([{ slug: ski.slug, variant: len, qty: 5 }])
  })
  it('keeps different variants apart', () => {
    const b = addLine([{ slug: ski.slug, variant: '1 cm', qty: 1 }], { slug: ski.slug, variant: len, qty: 1 })
    expect(b).toHaveLength(2)
  })
  it('caps quantity at 9 when merging and when adding', () => {
    expect(addLine([{ slug: 'a', variant: '', qty: 8 }], { slug: 'a', variant: '', qty: 5 })[0].qty).toBe(MAX_QTY)
    expect(addLine([], { slug: 'a', variant: '', qty: 50 })[0].qty).toBe(9)
  })
  it('raises quantity below 1 to 1 and floors fractions', () => {
    expect(addLine([], { slug: 'a', variant: '', qty: 0 })[0].qty).toBe(1)
    expect(addLine([], { slug: 'a', variant: '', qty: 2.7 })[0].qty).toBe(2)
  })
  it('does not mutate its input', () => {
    const b = [{ slug: 'a', variant: '', qty: 1 }]
    addLine(b, { slug: 'a', variant: '', qty: 1 })
    expect(b[0].qty).toBe(1)
  })
})

describe('setQty', () => {
  const b = [{ slug: 'a', variant: 'x', qty: 2 }, { slug: 'a', variant: 'y', qty: 1 }]
  it('sets the quantity of one line', () => {
    expect(setQty(b, 'a', 'x', 5)).toEqual([{ slug: 'a', variant: 'x', qty: 5 }, b[1]])
  })
  it('caps at 9', () => { expect(setQty(b, 'a', 'x', 12)[0].qty).toBe(9) })
  it('removes the line at 0 or below', () => {
    expect(setQty(b, 'a', 'x', 0)).toEqual([b[1]])
    expect(setQty(b, 'a', 'x', -3)).toEqual([b[1]])
  })
  it('ignores unknown lines', () => { expect(setQty(b, 'zz', '', 3)).toEqual(b) })
})

describe('removeLine', () => {
  it('removes only the matching slug and variant', () => {
    const b = [{ slug: 'a', variant: 'x', qty: 2 }, { slug: 'a', variant: 'y', qty: 1 }]
    expect(removeLine(b, 'a', 'x')).toEqual([b[1]])
  })
})

describe('bagCount and subtotal', () => {
  it('sums quantities', () => {
    expect(bagCount([{ slug: 'a', variant: '', qty: 2 }, { slug: 'b', variant: '', qty: 3 }])).toBe(5)
  })
  it('sums price x qty in CHF', () => {
    const b = [{ slug: ski.slug, variant: len, qty: 2 }, { slug: sized.slug, variant: '', qty: 1 }]
    expect(subtotal(b, getProduct)).toBe(ski.price * 2 + sized.price)
  })
  it('skips unknown slugs', () => {
    expect(subtotal([{ slug: 'nope', variant: '', qty: 2 }], getProduct)).toBe(0)
  })
  it('formats with de-CH grouping', () => {
    expect(formatChf(1234)).toBe(`CHF ${(1234).toLocaleString('de-CH')}`)
  })
})

describe('validVariant', () => {
  it('ski: accepts only its table lengths as "<l> cm"', () => {
    for (const row of ski.table!) expect(validVariant(ski, `${row.l} cm`)).toBe(true)
    expect(validVariant(ski, '')).toBe(false)
    expect(validVariant(ski, '1 cm')).toBe(false)
    expect(validVariant(ski, String(ski.table![0].l))).toBe(false)
  })
  it('ski without a table has no length choice', () => {
    expect(validVariant(noTableSki, '')).toBe(true)
    expect(validVariant(noTableSki, '170 cm')).toBe(false)
  })
  it('soft goods with sizes and colours need both, joined', () => {
    const s = sized.sizes![0], c = sized.colours![0]
    expect(validVariant(sized, `${s} · ${c}`)).toBe(true)
    expect(validVariant(sized, s)).toBe(false)
    expect(validVariant(sized, c)).toBe(false)
    expect(validVariant(sized, '')).toBe(false)
    expect(validVariant(sized, `nosuchsize · ${c}`)).toBe(false)
    expect(validVariant(sized, `${s} · nope`)).toBe(false)
  })
  it('size-only items need a size', () => {
    if (!sizeOnly) return
    expect(validVariant(sizeOnly, sizeOnly.sizes![0])).toBe(true)
    expect(validVariant(sizeOnly, '')).toBe(false)
  })
  it('items without sizes or colours need no variant', () => {
    if (!plain) return
    expect(validVariant(plain, '')).toBe(true)
    expect(validVariant(plain, 'M')).toBe(false)
  })
})

describe('loadBag', () => {
  const good = { slug: ski.slug, variant: len, qty: 2 }
  it('returns [] for null, garbage or non-arrays', () => {
    expect(loadBag(null)).toEqual([])
    expect(loadBag('{nope')).toEqual([])
    expect(loadBag('{"a":1}')).toEqual([])
  })
  it('keeps valid lines', () => { expect(loadBag(JSON.stringify([good]))).toEqual([good]) })
  it('drops unknown slugs and invalid variants', () => {
    const raw = JSON.stringify([good, { slug: 'gone', variant: '', qty: 1 }, { slug: ski.slug, variant: '1 cm', qty: 1 }])
    expect(loadBag(raw)).toEqual([good])
  })
  it('drops malformed lines and clamps quantities', () => {
    const raw = JSON.stringify([null, 3, { slug: ski.slug }, { ...good, qty: 'x' }, { ...good, qty: 99 }, { ...good, qty: 0 }])
    expect(loadBag(raw)).toEqual([{ ...good, qty: 9 }])
  })
  it('merges duplicate lines', () => {
    expect(loadBag(JSON.stringify([good, good]))).toEqual([{ ...good, qty: 4 }])
  })
})

describe('non-finite quantities', () => {
  it('treat NaN and Infinity as 1', () => {
    expect(addLine([], { slug: 'a', variant: '', qty: NaN })[0].qty).toBe(1)
    expect(addLine([], { slug: 'a', variant: '', qty: Infinity })[0].qty).toBe(1)
  })
})
