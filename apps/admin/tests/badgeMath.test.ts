import { describe, expect, it } from 'vitest'
import { clubOrdersToShip } from '../src/layout/badgeMath'

describe('clubOrdersToShip', () => {
  it('subtracts the main-site orders from the combined count', () => {
    expect(clubOrdersToShip(5, 3)).toBe(2)
    expect(clubOrdersToShip(3, 3)).toBe(0)
  })
  it('keeps the whole count when the main shop is unavailable (0 main)', () => {
    expect(clubOrdersToShip(4, 0)).toBe(4)
  })
  it('never goes negative', () => {
    expect(clubOrdersToShip(1, 3)).toBe(0)
    expect(clubOrdersToShip(0, 2)).toBe(0)
  })
})