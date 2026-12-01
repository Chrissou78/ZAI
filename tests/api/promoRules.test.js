import { describe, expect, it } from 'vitest';
import { promoStatus, validatePromoInput, zurichToday } from '../../api/_lib/promos.js';

describe('zurichToday', () => {
  it('uses the Swiss calendar day, not UTC', () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Zurich (UTC+1 in winter)
    expect(zurichToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    // 22:30 UTC on 30 Jun is 00:30 on 1 Jul in Zurich (UTC+2 in summer)
    expect(zurichToday(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01');
    expect(zurichToday(new Date('2026-06-30T21:30:00Z'))).toBe('2026-06-30');
  });
});

describe('promoStatus', () => {
  const c = { startsOn: '2026-12-01', endsOn: '2026-12-24' };
  it.each([
    ['2026-11-30', 'scheduled'],
    ['2026-12-01', 'live'],
    ['2026-12-24', 'live'],
    ['2026-12-25', 'ended'],
  ])('%s is %s', (today, status) => {
    expect(promoStatus(c, today)).toBe(status);
  });
});

describe('validatePromoInput', () => {
  const good = {
    title: '  Christmas in the Alps  ', message: ' A gift for your balance ',
    startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, bannerUrl: '',
  };

  it('accepts a valid promo and trims the text', () => {
    expect(validatePromoInput(good)).toEqual({
      ok: true,
      value: {
        title: 'Christmas in the Alps', message: 'A gift for your balance',
        startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, bannerUrl: '',
      },
    });
  });

  it('accepts a one-day promo, an empty message and an https banner', () => {
    const r = validatePromoInput({ ...good, endsOn: '2026-12-01', message: '', bannerUrl: 'https://gateway.pinata.cloud/ipfs/abc' });
    expect(r.ok).toBe(true);
  });

  it.each([
    [{ title: '   ' }, /Title is required/],
    [{ title: 'x'.repeat(61) }, /at most 60/],
    [{ message: 'x'.repeat(401) }, /at most 400/],
    [{ startsOn: '2026-02-30' }, /real days/],
    [{ endsOn: '24.12.2026' }, /real days/],
    [{ endsOn: undefined }, /real days/],
    [{ endsOn: '2026-11-30' }, /before the start/],
    [{ points: 0 }, /1 to 100000/],
    [{ points: 100001 }, /1 to 100000/],
    [{ points: 12.5 }, /1 to 100000/],
    [{ points: '500' }, /1 to 100000/],
    [{ bannerUrl: 'javascript:alert(1)' }, /https/],
  ])('refuses %o', (change, error) => {
    const r = validatePromoInput({ ...good, ...change });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(error);
  });
});
