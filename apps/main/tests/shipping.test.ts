import { describe, it, expect } from 'vitest'
import { countryOptions, shippingFor } from '@/lib/shipping'

describe('countryOptions', () => {
  it('puts Switzerland first and leaves out blocked countries', () => {
    const o = countryOptions()
    expect(o[0]).toEqual({ code: 'CH', name: 'Switzerland' })
    expect(o.some((c) => c.code === 'RU')).toBe(false)
    expect(o.find((c) => c.code === 'DE')?.name).toBe('Germany')
  })
  it('sorts the rest by name', () => {
    const names = countryOptions().slice(1).map((c) => c.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
  })
})

describe('shippingFor', () => {
  it('mirrors the API fees', () => {
    expect(shippingFor('CH', 100)).toBe(9)
    expect(shippingFor('IT', 100)).toBe(35)
    expect(shippingFor('CA', 1200)).toBe(0)
  })
})
