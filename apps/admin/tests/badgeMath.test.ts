import { describe, expect, it } from 'vitest'
import { clubOrdersToShip, loadClubOrdersCount } from '../src/layout/badgeMath'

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
describe('loadClubOrdersCount', () => {
  const unavailable = (e: unknown) => (e as any)?.status === 503
  it('subtracts the main-site count', async () => {
    expect(await loadClubOrdersCount(async () => 5, async () => 3, unavailable)).toBe(2)
  })
  it('treats a 503 shop as zero main orders', async () => {
    expect(await loadClubOrdersCount(async () => 4, async () => { throw { status: 503 } }, unavailable)).toBe(4)
  })
  it('rejects on any other main-site failure', async () => {
    await expect(loadClubOrdersCount(async () => 4, async () => { throw { status: 500 } }, unavailable)).rejects.toEqual({ status: 500 })
  })
  it('rejects when the pending count fails', async () => {
    await expect(loadClubOrdersCount(async () => { throw new Error('x') }, async () => 0, unavailable)).rejects.toThrow('x')
  })
})