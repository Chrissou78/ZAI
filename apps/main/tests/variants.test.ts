import { describe, expect, it } from 'vitest'
import { buildFixture } from './fixtures/shop-api.mjs'
import { toProduct } from '@/lib/shopApi'
import { addableVariant, findVariant, pillSoldOut, soldOut, variantDims, variantLengths } from '@/lib/product'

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

  it('marks pills sold out against the rest of the choice', () => {
    expect(pillSoldOut(titan, 'length', 155, {})).toBe(true)
    expect(pillSoldOut(titan, 'length', 160, {})).toBe(false)
    // M is still available in other colours until black is chosen
    expect(pillSoldOut(suit, 'size', 'M', {})).toBe(false)
    expect(pillSoldOut(suit, 'size', 'M', { colour: 'black' })).toBe(true)
    expect(pillSoldOut(suit, 'colour', 'black', { size: 'M' })).toBe(true)
    expect(pillSoldOut(suit, 'colour', 'black', { size: 'L' })).toBe(false)
  })

  it('knows when nothing is left', () => {
    expect(soldOut(lipBalm)).toBe(true)
    expect(soldOut(titan)).toBe(false)
  })
})
