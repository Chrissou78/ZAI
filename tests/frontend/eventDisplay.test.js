import { describe, it, expect } from 'vitest';
import { parseDate, getTagLabel } from '../../apps/frontend/src/components/Pages/eventDisplay.ts';

describe('club event dates are shown in Swiss time', () => {
  // A full-day event starting at 00:00 in Zurich is 23:00 UTC the day before.
  it('shows the Swiss day, whatever the visitor\'s time zone', () => {
    const d = parseDate('2027-02-16T23:00:00.000Z');
    expect(d).toMatchObject({ day: 17, month: 'FEB', year: 2027 });
    expect(d.full).toBe('Wednesday, February 17, 2027');
    expect(d.short).toBe('17 February 2027');
  });

  it('uses summer time in summer', () => {
    // 00:00 in Zurich in July is 22:00 UTC the day before.
    expect(parseDate('2027-06-30T22:00:00.000Z')).toMatchObject({ day: 1, month: 'JUL', year: 2027 });
  });

  it('keeps an unreadable date as it is', () => {
    expect(parseDate('not a date')).toMatchObject({ day: '?', month: '?', full: 'not a date', short: 'not a date' });
  });
});

describe('club event tag labels', () => {
  const t = (key) => `<${key}>`;

  it('labels test days', () => {
    expect(getTagLabel('test-days', t)).toBe('<events.tag.testDays>');
    expect(getTagLabel('Test Days', t)).toBe('<events.tag.testDays>');
    expect(getTagLabel('contest', t)).toBe('CONTEST');
  });

  it('keeps the existing labels', () => {
    expect(getTagLabel('demo-day', t)).toBe('<events.tag.demoDay>');
    expect(getTagLabel('factory', t)).toBe('<events.tag.factoryInviteOnly>');
    expect(getTagLabel('partner', t)).toBe('<events.tag.partnerEvent>');
    expect(getTagLabel('community', t)).toBe('<events.tag.community>');
    expect(getTagLabel('', t)).toBe('<events.tag.fallback>');
  });

  it('shows any other tag as words, not with hyphens', () => {
    expect(getTagLabel('ski-tour', t)).toBe('SKI TOUR');
    expect(getTagLabel('apres_ski', t)).toBe('APRES SKI');
  });
});
