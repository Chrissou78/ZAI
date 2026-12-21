import { describe, expect, it } from 'vitest'
import { memberPrice, priceLabel } from '@/lib/eventPrice'

describe('memberPrice', () => {
  it('is the price when there is no member price', () => {
    expect(memberPrice({ priceChf: 1555, discountPriceChf: null })).toEqual({ price: 1555, was: null })
  })
  it('is the member price, with the full price kept to strike through', () => {
    expect(memberPrice({ priceChf: 1555, discountPriceChf: 1200 })).toEqual({ price: 1200, was: 1555 })
  })
  it('is free when no price is set', () => {
    expect(memberPrice({})).toEqual({ price: 0, was: null })
    expect(memberPrice({ priceChf: 0, discountPriceChf: null })).toEqual({ price: 0, was: null })
    expect(memberPrice({ priceChf: Number.NaN })).toEqual({ price: 0, was: null })
  })
})

describe('priceLabel', () => {
  it('says Free or the price in Swiss francs', () => {
    expect(priceLabel(0)).toBe('Free')
    expect(priceLabel(1555)).toBe(`CHF ${(1555).toLocaleString('de-CH')}`)
  })
})
