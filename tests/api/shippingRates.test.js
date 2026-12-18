import { describe, it, expect } from 'vitest';
import {
  SHIPPING_ZONES, SHIPPABLE_COUNTRIES, BLOCKED_COUNTRIES, EUROPE_COUNTRIES,
  zoneFor, shippingFor, postcodeRequired, postcodeOk, countryName,
} from '../../api/_lib/shippingRates.js';

describe('zones', () => {
  it('has the v2 rates', () => {
    expect(SHIPPING_ZONES.CH).toMatchObject({ fee: 9, freeFrom: 500, days: 7 });
    expect(SHIPPING_ZONES.EU).toMatchObject({ fee: 35, freeFrom: 500, days: 7 });
    expect(SHIPPING_ZONES.WORLD).toMatchObject({ fee: 50, freeFrom: 1200, days: 14 });
  });
  it('maps countries to zones', () => {
    expect(zoneFor('CH')).toBe('CH');
    expect(zoneFor('LI')).toBe('CH');
    expect(zoneFor('DE')).toBe('EU');
    expect(zoneFor('GB')).toBe('EU');
    expect(zoneFor('NO')).toBe('EU');
    expect(zoneFor('US')).toBe('WORLD');
    expect(zoneFor('JP')).toBe('WORLD');
  });
  it('refuses blocked, unknown and malformed codes', () => {
    for (const cc of ['RU', 'BY', 'IR', 'KP', 'SY', 'XX', 'ch', '', undefined, null, 'CHE']) expect(zoneFor(cc)).toBeNull();
  });
  it('lists 27 EU members plus 7 other European countries', () => expect(EUROPE_COUNTRIES).toHaveLength(34));
  it('never lists a blocked country as shippable', () => {
    for (const cc of BLOCKED_COUNTRIES) expect(SHIPPABLE_COUNTRIES).not.toContain(cc);
    expect(SHIPPABLE_COUNTRIES).toContain('CH');
    expect(SHIPPABLE_COUNTRIES.length).toBeGreaterThan(230);
  });
});

describe('shippingFor', () => {
  it('charges below the threshold and is free from it', () => {
    expect(shippingFor('CH', 499.99)).toBe(9);
    expect(shippingFor('CH', 500)).toBe(0);
    expect(shippingFor('FR', 120)).toBe(35);
    expect(shippingFor('FR', 500)).toBe(0);
    expect(shippingFor('US', 1199)).toBe(50);
    expect(shippingFor('US', 1200)).toBe(0);
  });
  it('is null where we do not ship', () => expect(shippingFor('RU', 100)).toBeNull());
});

describe('postcodes', () => {
  it('needs 4 digits in Switzerland and Liechtenstein', () => {
    expect(postcodeOk('CH', '8001')).toBe(true);
    expect(postcodeOk('LI', '9490')).toBe(true);
    expect(postcodeOk('CH', '800')).toBe(false);
    expect(postcodeOk('CH', '')).toBe(false);
  });
  it('accepts European formats and requires them, except Ireland', () => {
    expect(postcodeOk('GB', 'SW1A 1AA')).toBe(true);
    expect(postcodeOk('NL', '1012 AB')).toBe(true);
    expect(postcodeOk('PL', '00-950')).toBe(true);
    expect(postcodeOk('DE', '')).toBe(false);
    expect(postcodeRequired('IE')).toBe(false);
    expect(postcodeOk('IE', '')).toBe(true);
  });
  it('is optional outside Europe but must look like a postcode when given', () => {
    expect(postcodeOk('HK', '')).toBe(true);
    expect(postcodeOk('US', '10001')).toBe(true);
    expect(postcodeOk('US', '1')).toBe(false);
    expect(postcodeOk('US', 'x'.repeat(11))).toBe(false);
    expect(postcodeOk('US', '10001!')).toBe(false);
  });
});

describe('countryName', () => {
  it('names countries in English', () => {
    expect(countryName('CH')).toBe('Switzerland');
    expect(countryName('DE')).toBe('Germany');
  });
  it('falls back to the code', () => expect(countryName('ZZ')).toBe('ZZ'));
});
