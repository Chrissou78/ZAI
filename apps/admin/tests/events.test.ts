import { describe, expect, it } from 'vitest'
import { attendeeCount, attendeesCsv, csvFileName, eventPlacement, eventWhen, parseChf, placementToFlags, priceFields } from '../src/sections/main/eventUtil'

describe('event placement', () => {
  it('maps the two flags to one choice and back', () => {
    expect(eventPlacement({ show_in_club: true, show_on_main: false })).toBe('club')
    expect(eventPlacement({ show_in_club: false, show_on_main: true })).toBe('main')
    expect(eventPlacement({ show_in_club: true, show_on_main: true })).toBe('both')
    expect(eventPlacement({ show_in_club: false, show_on_main: false })).toBe('hidden')
    for (const p of ['club', 'main', 'both', 'hidden'] as const) expect(eventPlacement(placementToFlags(p))).toBe(p)
  })
})

describe('Free and Paid', () => {
  it('saves Free as price 0 without a discount, whatever was typed', () => {
    expect(priceFields(false, '120', '90')).toEqual({ ok: true, value: { price_chf: 0, discount_price_chf: null } })
  })
  it('needs a price above 0 for Paid, and a discount below it', () => {
    expect(priceFields(true, '120', '')).toEqual({ ok: true, value: { price_chf: 120, discount_price_chf: null } })
    expect(priceFields(true, '120,50', '99.5')).toEqual({ ok: true, value: { price_chf: 120.5, discount_price_chf: 99.5 } })
    expect(priceFields(true, '0', '')).toEqual({ ok: false, problem: 'price' })
    expect(priceFields(true, 'abc', '')).toEqual({ ok: false, problem: 'price' })
    expect(priceFields(true, '100', '100')).toEqual({ ok: false, problem: 'discount' })
    expect(priceFields(true, '100', '-5')).toEqual({ ok: false, problem: 'discount' })
  })
  it('reads francs typed with a comma or a dot', () => {
    expect(parseChf(' 12 ')).toBe(12)
    expect(parseChf('12.345')).toBeNull()
    expect(parseChf('200000')).toBeNull()
  })
})

describe('when an event takes place', () => {
  it('shows full days (00:00 to 23:59, Swiss time) as dates only', () => {
    expect(eventWhen('2026-12-25T23:00:00.000Z', '2026-12-31T22:59:00.000Z', 'en-GB')).toBe('26 Dec 2026 – 31 Dec 2026')
    expect(eventWhen('2027-02-16T23:00:00.000Z', null, 'en-GB')).toBe('17 Feb 2027')
    expect(eventWhen('2027-02-16T23:00:00.000Z', '2027-02-17T22:59:00.000Z', 'en-GB')).toBe('17 Feb 2027')
  })
  it('follows summer time', () => {
    expect(eventWhen('2027-06-30T22:00:00.000Z', '2027-07-01T21:59:00.000Z', 'en-GB')).toBe('1 Jul 2027')
  })
  it('keeps the times of an event with real times', () => {
    expect(eventWhen('2026-12-07T17:30:00.000Z', '2026-12-10T14:00:00.000Z', 'en-GB')).toMatch(/\d{1,2}:\d{2}.*–.*\d{1,2}:\d{2}/)
    // Starts at midnight but ends mid-afternoon: not full days.
    expect(eventWhen('2026-12-25T23:00:00.000Z', '2026-12-26T15:00:00.000Z', 'en-GB')).toMatch(/\d{1,2}:\d{2}/)
  })
})

describe('attendees', () => {
  it('counts against the limit', () => {
    expect(attendeeCount(3, 10)).toBe('3 / 10')
    expect(attendeeCount(3, 0)).toBe('3')
  })
  it('exports CSV, quoting commas and defusing formulas', () => {
    const csv = attendeesCsv(
      [
        { userId: 'a', name: 'Alp, Anna', email: 'anna@example.com', registeredAt: '2026-12-17T10:00:00.000Z', amountPaid: 40, addedBy: null },
        { userId: 'b', name: '=HYPERLINK("x")', email: 'b@example.com', registeredAt: null, amountPaid: 0, addedBy: 'adm' },
      ],
      ['Name', 'E-mail', 'Registered', 'Paid (CHF)'],
    )
    expect(csv).toBe(
      'Name,E-mail,Registered,Paid (CHF)\r\n' +
        '"Alp, Anna",anna@example.com,2026-12-17T10:00:00.000Z,40.00\r\n' +
        `"'=HYPERLINK(""x"")",b@example.com,,0.00\r\n`,
    )
  })
  it('names the file after the event', () => {
    expect(csvFileName('Ski Days — Samnaun 2026!')).toBe('attendees-ski-days-samnaun-2026.csv')
    expect(csvFileName('***')).toBe('attendees.csv')
  })
})