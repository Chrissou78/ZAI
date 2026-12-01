import { describe, expect, it } from 'vitest'
import { buildFixture } from './fixtures/shop-api.mjs'
import { toProduct } from '@/lib/shopApi'
import { addableVariant, choose, findVariant, pillSoldOut, soldOut, variantDims, variantLengths, type Product, type Variant } from '@/lib/product'

const products = buildFixture().products.map(toProduct)
const by = (slug: string) => products.find((p) => p.slug === slug)!
const titan = by('titan') // 155 sold out, 165 low
const suit = by('ski-suit-men') // M · black sold out
const helmet = by('helmet') // single item
const lipBalm = by('lip-balm') // single item, sold out
const hoodie = by('hoodie') // sizes × one colour

describe('variant choice', () => {
  it('knows the dimensions a product varies in', () => {
    expect(variantDims(titan)).toEqual(['length'])
    expect(variantDims(suit)).toEqual(['size', 'colour'])
    expect(variantDims(helmet)).toEqual([])
    expect(variantLengths(titan)).toEqual([155, 160, 165, 170])
  })

  it('finds the variant of a complete choice only', () => {
    expect(findVariant(titan, { length: 160 })?.sku).toBe('TITAN-160')
    expect(findVariant(titan, {})).toBeUndefined()
    expect(findVariant(suit, { size: 'M' })).toBeUndefined()
    expect(findVariant(suit, { size: 'M', colour: 'Sand' })?.sku).toBe('SKI-SUIT-MEN-M-SAND')
    expect(findVariant(hoodie, { size: 'L', colour: 'Dark red' })?.sku).toBe('HOODIE-L-DARK-RED')
    expect(findVariant(helmet, {})?.sku).toBe('HELMET')
  })

  it('never lets a sold-out variant be added', () => {
    expect(findVariant(titan, { length: 155 })?.inStock).toBe(false)
    expect(addableVariant(titan, { length: 155 })).toBeUndefined()
    expect(addableVariant(titan, { length: 165 })?.low).toBe(true)
    expect(addableVariant(suit, { size: 'M', colour: 'black' })).toBeUndefined()
    expect(addableVariant(suit, { size: 'M', colour: 'Sand' })?.id).toBe('var-ski-suit-men-m-sand')
    expect(addableVariant(lipBalm, {})).toBeUndefined()
    expect(addableVariant(helmet, {})?.id).toBe('var-helmet')
  })

  it('marks a pill sold out only when no in-stock variant has that value', () => {
    expect(pillSoldOut(titan, 'length', 155)).toBe(true)
    expect(pillSoldOut(titan, 'length', 160)).toBe(false)
    // M · black is sold out, but M and black are each still available in other combinations
    expect(pillSoldOut(suit, 'size', 'M')).toBe(false)
    expect(pillSoldOut(suit, 'colour', 'black')).toBe(false)
  })

  it('knows when nothing is left', () => {
    expect(soldOut(lipBalm)).toBe(true)
    expect(soldOut(titan)).toBe(false)
  })
})

/** A product sold in the given size × colour combinations; `inStock` lists the available ones. */
function sparse(combos: string[], inStock: string[]): Product {
  const variants: Variant[] = combos.map((c) => {
    const [size, colour] = c.split(' · ')
    return { id: c, sku: c, label: c, lengthCm: null, size, colour, price: 100, inStock: inStock.includes(c), low: false }
  })
  return { ...suit, variants, sizes: [...new Set(variants.map((v) => v.size!))], colours: [...new Set(variants.map((v) => v.colour!))] }
}

describe('choosing size and colour with sparse stock', () => {
  // M · Sand chosen; L · Sand and M · Black sold out; L · Black in stock.
  const p = sparse(['M · Sand', 'M · Black', 'L · Sand', 'L · Black'], ['M · Sand', 'L · Black'])
  const start = { size: 'M', colour: 'Sand' }

  it('keeps L and Black enabled', () => {
    expect(pillSoldOut(p, 'size', 'L')).toBe(false)
    expect(pillSoldOut(p, 'colour', 'Black')).toBe(false)
  })

  it('clears the other dimension when the new value has no in-stock partner, so L · Black is reachable', () => {
    const afterL = choose(p, start, 'size', 'L')
    expect(afterL).toEqual({ size: 'L', colour: '' })
    const done = choose(p, afterL, 'colour', 'Black')
    expect(addableVariant(p, done)?.id).toBe('L · Black')
    // the other way round too
    const afterBlack = choose(p, start, 'colour', 'Black')
    expect(afterBlack).toEqual({ size: '', colour: 'Black' })
    expect(addableVariant(p, choose(p, afterBlack, 'size', 'L'))?.id).toBe('L · Black')
  })

  it('keeps the other value when the combination is in stock', () => {
    expect(choose(p, { size: 'L', colour: 'Black' }, 'size', 'L')).toEqual({ size: 'L', colour: 'Black' })
  })

  it('treats a combination that does not exist like an unavailable one, without calling the pill sold out', () => {
    const q = sparse(['S · Red', 'M · Blue'], ['S · Red', 'M · Blue'])
    expect(pillSoldOut(q, 'colour', 'Blue')).toBe(false)
    expect(choose(q, { size: 'S', colour: 'Red' }, 'colour', 'Blue')).toEqual({ size: '', colour: 'Blue' })
  })

  it('a single dimension: the pick stands, only values with nothing in stock are sold out', () => {
    expect(choose(titan, { length: 160 }, 'length', 170)).toEqual({ length: 170 })
    expect(variantLengths(titan).filter((l) => pillSoldOut(titan, 'length', l))).toEqual([155])
    expect(choose(hoodie, {}, 'size', 'M')).toEqual({ size: 'M' })
    expect(addableVariant(hoodie, choose(hoodie, { size: 'M' }, 'colour', 'Dark red'))?.sku).toBe('HOODIE-M-DARK-RED')
  })
})
