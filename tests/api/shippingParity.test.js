import { describe, it, expect } from 'vitest';
import * as api from '../../api/_lib/shippingRates.js';
import * as site from '../../apps/main/src/lib/shipping.ts';

describe('main-site shipping mirror', () => {
  it('has the same zones and country lists', () => {
    for (const k of ['SHIPPING_ZONES', 'HOME_COUNTRIES', 'EUROPE_COUNTRIES', 'BLOCKED_COUNTRIES', 'SHIPPABLE_COUNTRIES']) {
      expect(site[k]).toEqual(api[k]);
    }
  });
  it('answers the same for every country, amount and postcode', () => {
    const codes = [...api.SHIPPABLE_COUNTRIES, ...api.BLOCKED_COUNTRIES, 'XX', ''];
    const amounts = [0, 100, 499.99, 500, 1199, 1200];
    const postcodes = ['', '8001', 'SW1A 1AA', '00-950', '1', 'x'.repeat(11)];
    for (const cc of codes) {
      expect(site.zoneFor(cc)).toBe(api.zoneFor(cc));
      expect(site.postcodeRequired(cc)).toBe(api.postcodeRequired(cc));
      for (const a of amounts) expect(site.shippingFor(cc, a)).toBe(api.shippingFor(cc, a));
      for (const p of postcodes) expect(site.postcodeOk(cc, p)).toBe(api.postcodeOk(cc, p));
    }
  });
});
