import { describe, it, expect } from 'vitest'
import {
  addLine, setQty, removeLine, subtotal, loadBag, bagCount, formatChf, lineState, variantLabel, MAX_QTY, MAX_LINES,
  type BagLine, type LineInfo,
} from '@/lib/bag'

const snap = (price = 2960, label = '165 cm') => ({ name: 'zai Titan', label, img: '/assets/ski-titan.png', price })
const line = (variantId: string, qty = 1, price = 2960): BagLine => ({ variantId, slug: 'titan', qty, snapshot: snap(price) })
const info = (over: Partial<LineInfo> = {}): LineInfo => ({
  slug: 'titan', name: 'zai Titan', label: '165 cm', img: '/assets/ski-titan.png', price: 2960, inStock: true, low: false, ...over,
})

describe('addLine', () => {
  it('adds a new line', () => {
    expect(addLine([], line('v1'))).toEqual([line('v1')])
  })
  it('merges the same variant and keeps the newest snapshot', () => {
    const b = addLine([line('v1', 2, 2900)], line('v1', 3, 2960))
    expect(b).toEqual([line('v1', 5, 2960)])
  })
  it('keeps different variants apart', () => {
    expect(addLine([line('v1')], line('v2'))).toHaveLength(2)
  })
  it('caps quantity at 9 when merging and when adding', () => {
    expect(addLine([line('v1', 8)], line('v1', 5))[0].qty).toBe(MAX_QTY)
    expect(addLine([], line('v1', 50))[0].qty).toBe(9)
  })
  it('raises quantity below 1 to 1, floors fractions, treats NaN and Infinity as 1', () => {
    expect(addLine([], line('v1', 0))[0].qty).toBe(1)
    expect(addLine([], line('v1', 2.7))[0].qty).toBe(2)
    expect(addLine([], line('v1', NaN))[0].qty).toBe(1)
    expect(addLine([], line('v1', Infinity))[0].qty).toBe(1)
  })
  it('does not mutate its input', () => {
    const b = [line('v1')]
    addLine(b, line('v1'))
    expect(b[0].qty).toBe(1)
  })
  it('stops at the line limit', () => {
    const full = Array.from({ length: MAX_LINES }, (_, i) => line(`v${i}`))
    expect(addLine(full, line('extra'))).toHaveLength(MAX_LINES)
  })
})

describe('setQty and removeLine', () => {
  const b = [line('x', 2), line('y', 1)]
  it('sets the quantity of one line', () => { expect(setQty(b, 'x', 5)).toEqual([line('x', 5), b[1]]) })
  it('caps at 9', () => { expect(setQty(b, 'x', 12)[0].qty).toBe(9) })
  it('removes the line at 0 or below', () => {
    expect(setQty(b, 'x', 0)).toEqual([b[1]])
    expect(setQty(b, 'x', -3)).toEqual([b[1]])
  })
  it('ignores unknown lines', () => { expect(setQty(b, 'zz', 3)).toEqual(b) })
  it('removes only the matching variant', () => { expect(removeLine(b, 'x')).toEqual([b[1]]) })
})

describe('bagCount and formatChf', () => {
  it('sums quantities', () => { expect(bagCount([line('a', 2), line('b', 3)])).toBe(5) })
  it('formats with de-CH grouping', () => { expect(formatChf(1234)).toBe(`CHF ${(1234).toLocaleString('de-CH')}`) })
  it('hides the single-item label', () => {
    expect(variantLabel('—')).toBe('')
    expect(variantLabel('M · black')).toBe('M · black')
  })
})

describe('refreshed lines', () => {
  it('uses the snapshot until the line has been checked', () => {
    expect(lineState(line('v1', 1, 2900), {})).toMatchObject({ price: 2900, changed: false, unavailable: false, name: 'zai Titan' })
  })
  it('takes the current price and flags a change', () => {
    expect(lineState(line('v1', 1, 2900), { v1: info({ price: 2960 }) })).toMatchObject({ price: 2960, was: 2900, changed: true, unavailable: false })
    expect(lineState(line('v1'), { v1: info() })).toMatchObject({ changed: false })
  })
  it('flags a sold-out or withdrawn variant as unavailable', () => {
    expect(lineState(line('v1'), { v1: info({ inStock: false }) }).unavailable).toBe(true)
    expect(lineState(line('v1'), { v1: null }).unavailable).toBe(true)
  })
  it('shows the current name, label and image', () => {
    expect(lineState(line('v1'), { v1: info({ name: 'zai Titan II', label: '166 cm' }) })).toMatchObject({ name: 'zai Titan II', label: '166 cm' })
  })
  it('subtotal: snapshot prices, refreshed prices when known, unavailable lines left out', () => {
    const b = [line('a', 2, 100), line('b', 1, 50), line('c', 1, 30)]
    expect(subtotal(b)).toBe(280)
    expect(subtotal(b, { a: info({ price: 120 }), b: null, c: info({ inStock: false }) })).toBe(240)
  })
})

describe('loadBag', () => {
  const good = line('var-titan-165', 2)
  it('returns [] for null, garbage or non-arrays', () => {
    expect(loadBag(null)).toEqual([])
    expect(loadBag('{nope')).toEqual([])
    expect(loadBag('{"a":1}')).toEqual([])
  })
  it('keeps valid lines', () => { expect(loadBag(JSON.stringify([good]))).toEqual([good]) })
  it('drops phase-1 lines ({ slug, variant }) and keeps the new ones', () => {
    const raw = JSON.stringify([{ slug: 'titan', variant: '165 cm', qty: 1 }, good, { slug: 'helmet', variant: '', qty: 2 }])
    expect(loadBag(raw)).toEqual([good])
  })
  it('drops malformed lines and clamps quantities', () => {
    const raw = JSON.stringify([
      null, 3, { variantId: 'x' },
      { ...good, qty: 'x' },
      { ...good, variantId: 'bad id!' },
      { ...good, slug: '../x' },
      { ...good, snapshot: { ...good.snapshot, price: 'free' } },
      { ...good, snapshot: { ...good.snapshot, price: -1 } },
      { ...good, snapshot: null },
      { ...good, qty: 0 },
      { ...good, qty: 99 },
    ])
    expect(loadBag(raw)).toEqual([{ ...good, qty: 9 }])
  })
  it('merges duplicate lines', () => {
    expect(loadBag(JSON.stringify([good, good]))).toEqual([{ ...good, qty: 4 }])
  })
  it('keeps only the known snapshot fields', () => {
    const raw = JSON.stringify([{ ...good, extra: 1, snapshot: { ...good.snapshot, html: '<b>' } }])
    expect(loadBag(raw)).toEqual([good])
  })
})
