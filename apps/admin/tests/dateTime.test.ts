import { describe, expect, it } from 'vitest'
import { formatLocal, minuteOptions, monthGrid, parseLocal, shiftMonth } from '../src/ui/dateTime'

describe('dateTime helpers', () => {
  it('reads and writes the datetime-local value the forms use', () => {
    expect(parseLocal('2026-12-18T13:14')).toEqual({ y: 2026, m: 12, d: 18, h: 13, min: 14 })
    expect(parseLocal('')).toBeNull()
    expect(parseLocal('2026-02-30T10:00')).toBeNull()
    expect(parseLocal('nonsense')).toBeNull()
    expect(formatLocal({ y: 2026, m: 1, d: 5, h: 7, min: 3 })).toBe('2026-01-05T07:03')
  })

  it('lays a month out in 6 Monday-first weeks', () => {
    const g = monthGrid(2026, 12) // 1 Dec 2026 is a Tuesday
    expect(g).toHaveLength(42)
    expect(g[0]).toEqual({ y: 2026, m: 11, d: 30, inMonth: false })
    expect(g[1]).toEqual({ y: 2026, m: 12, d: 1, inMonth: true })
    expect(g.filter((c) => c.inMonth)).toHaveLength(31)
    expect(g[41]).toEqual({ y: 2027, m: 1, d: 10, inMonth: false })
    expect(monthGrid(2026, 6)[0]).toEqual({ y: 2026, m: 6, d: 1, inMonth: true }) // a Monday
  })

  it('moves between months across the year boundary', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ y: 2027, m: 1 })
    expect(shiftMonth(2026, 1, -1)).toEqual({ y: 2025, m: 12 })
  })

  it('offers minutes in steps of 5 and keeps an odd current minute', () => {
    expect(minuteOptions(null)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
    expect(minuteOptions(15)).toHaveLength(12)
    expect(minuteOptions(14)).toEqual([0, 5, 10, 14, 15, 20, 25, 30, 35, 40, 45, 50, 55])
  })
})
