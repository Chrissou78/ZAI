# Main site design v2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the zai main site (`apps/main`) to design v2, add international shipping to the shop, and add the Dealers, Shipping, Experience, Terms and Privacy pages — without losing the live data sources, bag, Stripe checkout or account panel.

**Architecture:** The club API (`api/`) stays the authority for prices: a new rates module decides the delivery fee from the country and goods subtotal, and orders store country, subtotal, shipping and total. The main site mirrors the rates in `src/lib/shipping.ts` for display only (a parity test keeps the two equal). Front-end work ports design v2 (`apps/main/design-v2/`) page by page onto the existing Next.js components, keeping API data where the port already has it.

**Tech Stack:** Next.js 16 (App Router, server components by default), React 19, plain CSS (no Tailwind), Vitest 1.6.1; club API in Node ESM with `pg`; admin app React/Vite with i18next (cs, de, en, fr, zh).

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-14-main-site-design-v2-design.md`. Detailed checklist with v2 line references: `apps/main/design-v2/CHANGES.md` ("CHANGES §n"). v2 component source: `apps/main/design-v2/app.compiled.js` ("L1234" = line in that file). v2 CSS: `apps/main/design-v2/css/<Page>.css` and `css/__base.css`.
- Keep the port's data sources: catalogue, events, journal from the club API (`src/lib/catalog.ts`); never port v2's hardcoded `SKIS`/`PRODUCTS`/`ZAI_EVENTS`/`FEATURED`/`ARCHIVE` data.
- Keep the bag drawer, drag-to-bag, "Bag" wording, "Add to bag" buy flow, Stripe checkout and the account button. Never port v2's "Enquire" mailto buy buttons.
- Club links use `clubUrl()` from `src/lib/club.ts` — never the hardcoded `https://experience.zai.ch/`.
- Main site: no points, account linking or NFT minting features. The Experience page only describes the club and links out. Never use the word "NFT" in copy.
- No italic emphasis words (`<em>`) and no "Chapter …" eyebrows anywhere in the site.
- Colour swap everywhere: `#8a95ad` → `rgba(245,241,232,0.62)`, `#cfd5e0` → `rgba(245,241,232,0.85)`, `#a8b1c4` → `rgba(245,241,232,0.7)`, `#a9b3c4` → `rgba(245,241,232,0.72)`, `#5f6a7d` → `rgba(245,241,232,0.5)`, `#c2c9d6` → `rgba(245,241,232,0.88)`, `#e6e9f0` → `#f5f1e8`.
- Shipping rates (CHF): Switzerland + Liechtenstein: fee 9, free from goods subtotal 500, ≤ 7 days, Planzer / Swiss Post. Europe: fee 35, free from 500, ≤ 7 days, Würth Logistik. Outside Europe: fee 50, free from 1200, ≤ 14 days, Würth Logistik.
- Europe = AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE, NO IS GB AD MC SM VA. Blocked (Swiss sanctions): BY IR KP RU SY.
- The Experience Card threshold (CHF 500) applies to the goods subtotal, not the total with shipping.
- Import duties and taxes outside Switzerland are paid by the recipient (shown on the Shipping page, in checkout for non-CH countries, and in the buyer mail for non-CH orders).
- Legal pages: never publish placeholder legal text. A missing text file means a 404 page and a hidden footer link.
- Files are UTF-8 (they contain ’ — × · é ü). Edit with the Edit tool; after every task run `git grep -c -e 'Ã' -e 'â€'` on changed files and expect no output.
- Tooling on this machine: the Bash tool is broken — use PowerShell. `pnpm` is not on PATH. Club tests: from repo root, `$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/<file>` (start the DB first: `docker start zai-test-pg`). Main site tests: `cd apps/main; node node_modules/vitest/vitest.mjs run tests/<file>` (not `npx vitest`). Main build: `cd apps/main; npx next build`. Admin tests: `cd apps/admin; npx vitest run`; admin build: `npx tsc -b; npx vite build`.
- Visual reference: the v2 export can be served at http://localhost:4311 (`.claude/launch.json` entry `zai-design-v2`). The main site dev server: `cd apps/main; npx next dev -p 3100` (reads the club API from `SHOP_API_URL` in `apps/main/.env.local`; without it the catalogue falls back to `catalog.data.json`).
- Commit after each task with a plain-English message, no co-author lines beyond what the repo uses. Do not push.

---

## File Structure

**Club API**
- Create `api/_lib/shippingRates.js` — zones, country lists, `zoneFor`, `shippingFor`, `postcodeRequired`, `postcodeOk`, `countryName`.
- Modify `api/_lib/shopOrders.js` — contact `country`, postcode rules, shipping in totals, card on subtotal, buyer view.
- Modify `api/_lib/shopCheckout.js` — start response carries `subtotal`, `shipping`.
- Modify `api/_lib/shopOrderMail.js` — delivery line, country, duties note.
- Tests: create `tests/api/shippingRates.test.js`, `tests/api/shippingParity.test.js`; extend `tests/api/shopOrders.db.test.js`, `tests/api/shopCheckout.db.test.js`, `tests/api/shopOrderMail.test.js`.

**Admin**
- Modify `apps/admin/src/sections/main/OrdersPage.tsx` and `apps/admin/src/i18n/{cs,de,en,fr,zh}.json` — delivery line.

**Main site — logic**
- Create `apps/main/src/lib/shipping.ts` (mirror of the rates), `apps/main/src/lib/filters.ts` (collection filters), `apps/main/src/lib/nextEvent.ts`, `apps/main/src/lib/dealers.ts`, `apps/main/src/lib/legal.ts`, `apps/main/content/legal/README.md`.
- Modify `apps/main/src/lib/checkout.ts`, `apps/main/src/lib/content.ts`, `apps/main/src/lib/shopApi.ts`.
- Tests: create `apps/main/tests/shipping.test.ts`, `filters.test.ts`, `nextEvent.test.ts`, `dealers.test.ts`, `legal.test.ts`; extend `apps/main/tests/checkout.test.ts`.

**Main site — UI**
- Modify: `src/styles/{tokens,shared,quiz}.css`, `src/styles/pages/*.css`, `src/app/page.tsx`, `src/components/home/{Hero,Philosophy}.tsx`, `src/app/collection/page.tsx`, `src/components/shop/{ShopTop,ProductGrid}.tsx`, `src/components/quiz/Quiz.tsx`, `src/components/product/ProductView.tsx`, `src/app/events/page.tsx`, `src/components/events/Upcoming.tsx`, `src/app/about/page.tsx`, `src/app/journal/**`, `src/components/site/{Nav,Footer,Newsletter,Placeholder}.tsx`, `src/app/layout.tsx`, `src/app/checkout/{CheckoutView,page}.tsx`, `src/app/checkout/done/DoneView.tsx`, `src/app/checkout/checkout.css`.
- Create: `src/components/site/Social.tsx`, `src/components/home/NextEvent.tsx`, `src/components/home/SwipeDots.tsx`, `src/components/shop/{SkiService,MatchmakerPop,FilteredSection}.tsx`, `src/components/shop/useHashScroll.ts`, `src/app/{dealers,shipping,experience,terms,privacy}/page.tsx`, `src/components/dealers/DealerJump.tsx`, `src/styles/pages/{info,experience}.css`, `src/components/legal/LegalPage.tsx`.
- Delete: `src/components/site/Marquee.tsx`.
- Assets: add `public/assets/hero.mp4`, `public/assets/skiservice.webp`, `public/assets/zai-member-card.webp`.

---

### Task 1: Shipping rates module (club API)

**Files:**
- Create: `api/_lib/shippingRates.js`
- Test: `tests/api/shippingRates.test.js`

**Interfaces:**
- Produces (all exported from `api/_lib/shippingRates.js`):
  - `SHIPPING_ZONES: { CH: Zone, EU: Zone, WORLD: Zone }` where `Zone = { fee: number, freeFrom: number, days: number, carrier: string }`
  - `HOME_COUNTRIES: string[]`, `EUROPE_COUNTRIES: string[]`, `BLOCKED_COUNTRIES: string[]`, `SHIPPABLE_COUNTRIES: string[]` (sorted ISO alpha-2)
  - `zoneFor(cc: string): 'CH'|'EU'|'WORLD'|null` (null = not shippable)
  - `shippingFor(cc: string, subtotal: number): number|null`
  - `postcodeRequired(cc: string): boolean`
  - `postcodeOk(cc: string, postcode: string): boolean`
  - `countryName(cc: string): string` (English name, falls back to the code)

- [ ] **Step 1: Write the failing test** — `tests/api/shippingRates.test.js`

```js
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
```

- [ ] **Step 2: Run it and see it fail**

Run (repo root): `npx vitest run tests/api/shippingRates.test.js`
Expected: FAIL — cannot find module `shippingRates.js`.

- [ ] **Step 3: Implement** — `api/_lib/shippingRates.js`

```js
/*
 * Delivery zones and fees of the main-site shop (design v2 Shipping page, owner
 * decision 2026-12-14). The club API is the authority: orders take their fee from
 * here. apps/main/src/lib/shipping.ts mirrors this file for display only;
 * tests/api/shippingParity.test.js keeps the two equal.
 */

export const SHIPPING_ZONES = {
  CH: { fee: 9, freeFrom: 500, days: 7, carrier: 'Planzer / Swiss Post' },
  EU: { fee: 35, freeFrom: 500, days: 7, carrier: 'Würth Logistik' },
  WORLD: { fee: 50, freeFrom: 1200, days: 14, carrier: 'Würth Logistik' },
};

export const HOME_COUNTRIES = ['CH', 'LI'];

export const EUROPE_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'NO', 'IS', 'GB', 'AD', 'MC', 'SM', 'VA',
];

/** Countries under Swiss sanctions: no deliveries (owner may adjust). */
export const BLOCKED_COUNTRIES = ['BY', 'IR', 'KP', 'RU', 'SY'];

// ISO 3166-1 alpha-2, without uninhabited territories (AQ BV GS HM TF UM).
const ISO = `AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS
MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS
RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ
UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/);

export const SHIPPABLE_COUNTRIES = ISO.filter(cc => !BLOCKED_COUNTRIES.includes(cc)).sort();
const SHIPPABLE = new Set(SHIPPABLE_COUNTRIES);

export function zoneFor(cc) {
  if (typeof cc !== 'string' || !SHIPPABLE.has(cc)) return null;
  if (HOME_COUNTRIES.includes(cc)) return 'CH';
  if (EUROPE_COUNTRIES.includes(cc)) return 'EU';
  return 'WORLD';
}

/** Delivery fee in CHF for this country and goods subtotal; null where we do not ship. */
export function shippingFor(cc, subtotal) {
  const z = zoneFor(cc);
  if (!z) return null;
  const { fee, freeFrom } = SHIPPING_ZONES[z];
  return Number(subtotal) >= freeFrom ? 0 : fee;
}

const SWISS_RE = /^\d{4}$/;
const GENERIC_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{0,8}[A-Za-z0-9]$/;

export function postcodeRequired(cc) {
  const z = zoneFor(cc);
  return z === 'CH' || (z === 'EU' && cc !== 'IE');
}

export function postcodeOk(cc, postcode) {
  const v = typeof postcode === 'string' ? postcode.trim() : '';
  if (zoneFor(cc) === 'CH') return SWISS_RE.test(v);
  if (!v) return !postcodeRequired(cc);
  return GENERIC_RE.test(v);
}

export function countryName(cc) {
  try {
    const n = new Intl.DisplayNames(['en'], { type: 'region' }).of(cc);
    return n && n !== cc && !/unknown/i.test(n) ? n : cc;
  } catch {
    return cc;
  }
}
```

- [ ] **Step 4: Run the test and see it pass**

Run: `npx vitest run tests/api/shippingRates.test.js` — Expected: all PASS.

- [ ] **Step 5: Commit**

```powershell
git add api/_lib/shippingRates.js tests/api/shippingRates.test.js
git commit -m "Add the main-site delivery zones and fees to the club API"
```

---

### Task 2: Orders carry country and delivery fee (club API)

**Files:**
- Modify: `api/_lib/shopOrders.js` (validation L28-66, `createPendingOrder` L124-167, `withLines` L225-242, `buyerView` L251-258)
- Modify: `api/_lib/shopCheckout.js` (`startCheckout` return data)
- Test: `tests/api/shopOrders.db.test.js`, `tests/api/shopCheckout.db.test.js`, `tests/api/shopCheckoutRoutes.test.js`

**Interfaces:**
- Consumes: `zoneFor`, `shippingFor`, `postcodeOk` from `api/_lib/shippingRates.js` (Task 1).
- Produces:
  - Checkout body `contact.country` (ISO alpha-2, optional; missing → `'CH'`). Invalid/unshippable → `{ ok:false, error:'invalid_contact', fields:[..., 'country'] }`. Postcode invalid for that country → `'postcode'` in fields. Postcode max length 10, may be empty where `postcodeRequired` is false.
  - `createPendingOrder` → `{ status:'ok', order:{ id, orderRef, token, subtotal, shipping, total, email } }`; stores `country`, `subtotal_chf`, `shipping_chf`, `total_chf = subtotal + shipping`.
  - `startCheckout` data → `{ orderId, orderRef, token, subtotal, shipping, total, clientSecret, stripeAccount }`.
  - `includesCard(amount)` unchanged signature; `withLines` now calls it with `o.subtotal`.
  - `buyerView(o)` → adds `subtotal` and `contact.country`.

- [ ] **Step 1: Write the failing tests** — add to `tests/api/shopOrders.db.test.js`, inside `describe('validateCheckoutInput', …)`:

```js
  it('takes the country, defaulting to Switzerland', () => {
    expect(validateCheckoutInput(good()).value.contact.country).toBe('CH');
    const r = validateCheckoutInput({ ...good(), contact: contact({ country: 'DE', postcode: '10115' }) });
    expect(r.ok).toBe(true);
    expect(r.value.contact.country).toBe('DE');
  });
  it('refuses countries we do not ship to', () => {
    for (const country of ['RU', 'XX', 'de', 42]) {
      const r = validateCheckoutInput({ ...good(), contact: contact({ country }) });
      expect(r.fields).toContain('country');
    }
  });
  it('checks the postcode by country', () => {
    expect(validateCheckoutInput({ ...good(), contact: contact({ country: 'GB', postcode: 'SW1A 1AA' }) }).ok).toBe(true);
    expect(validateCheckoutInput({ ...good(), contact: contact({ country: 'US', postcode: '' }) }).ok).toBe(true);
    expect(validateCheckoutInput({ ...good(), contact: contact({ country: 'DE', postcode: '' }) }).fields).toEqual(['postcode']);
    expect(validateCheckoutInput({ ...good(), contact: contact({ country: 'CH', postcode: 'SW1A' }) }).fields).toEqual(['postcode']);
  });
```

and these tests inside the existing `describe` that defines the `variant()` and `order()` helpers (after the "creates a pending order priced from the database…" test, ~L102):

```js
  it('adds the Swiss fee below CHF 500 and stores country, subtotal, shipping, total', async () => {
    const a = await variant({ stock: 3, price: 120, slug: 'fee-ch' });
    const r = await order([{ variantId: a.id, qty: 1 }]);
    expect(r.order).toMatchObject({ subtotal: 120, shipping: 9, total: 129 });
    expect(await getOrder(db, r.order.id)).toMatchObject({ country: 'CH', subtotal: 120, shipping: 9, total: 129 });
  });

  it('charges the Europe and world fees by the address country', async () => {
    const a = await variant({ stock: 3, price: 120, slug: 'fee-abroad' });
    const eu = await order([{ variantId: a.id, qty: 1 }], { country: 'FR', postcode: '75001' });
    expect(eu.order).toMatchObject({ shipping: 35, total: 155 });
    const world = await order([{ variantId: a.id, qty: 1 }], { country: 'US', postcode: '' });
    expect(world.order).toMatchObject({ shipping: 50, total: 170 });
    expect((await getOrder(db, world.order.id)).country).toBe('US');
  });

  it('bases the Experience Card on the goods subtotal, not the total', async () => {
    const a = await variant({ stock: 2, price: 480, slug: 'fee-card' });
    const r = await order([{ variantId: a.id, qty: 1 }], { country: 'FR', postcode: '75001' });
    const o = await getOrder(db, r.order.id);
    expect(o.total).toBe(515);
    expect(o.includesCard).toBe(false);
  });

  it('shows subtotal and country to the buyer', async () => {
    const a = await variant({ stock: 2, price: 120, slug: 'fee-view' });
    const r = await order([{ variantId: a.id, qty: 1 }], { country: 'DE', postcode: '10115' });
    const v = buyerView(await getOrder(db, r.order.id));
    expect(v.subtotal).toBe(120);
    expect(v.contact.country).toBe('DE');
  });
```

The existing first test (599.5 goods, Swiss) stays as is: from CHF 500 delivery is free, so `shipping: 0, total: 599.5` still holds. Update the existing `buyerView(...).contact` assertion (~L196) to include `country: 'CH'`, and any other existing assertion on the `total` of a Swiss order below CHF 500 to add the CHF 9 fee (and on the payments stub amount accordingly).

In `tests/api/shopCheckout.db.test.js`, add to the `startCheckout` test that succeeds: `expect(r.data).toMatchObject({ subtotal: expect.any(Number), shipping: expect.any(Number) })` and assert the payments stub received `order.total === order.subtotal + order.shipping`.

In `tests/api/shopCheckoutRoutes.test.js` add next to the postcode refusal (L108-110):

```js
    const ru = await call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, country: 'RU' } } });
    expect(ru.status).toBe(400);
    expect(ru.body).toMatchObject({ error: 'invalid_contact', fields: ['country'] });
```

- [ ] **Step 2: Run and see them fail**

Run: `docker start zai-test-pg; $env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/shopOrders.db.test.js tests/api/shopCheckout.db.test.js tests/api/shopCheckoutRoutes.test.js`
Expected: the new tests FAIL (no `country`, shipping 0).

- [ ] **Step 3: Implement** in `api/_lib/shopOrders.js`

Add the import and replace the validation constants/contact block:

```js
import { zoneFor, shippingFor, postcodeOk } from './shippingRates.js';
```

```js
const CONTACT_MAX = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 10, city: 80, phone: 40 };
/** Fields that may be empty: the postcode, where the country has none (postcodeOk decides). */
const OPTIONAL = new Set(['postcode']);
```

In `validateCheckoutInput` replace the loop and the postcode check:

```js
  for (const [k, max] of Object.entries(CONTACT_MAX)) {
    const v = typeof c[k] === 'string' ? c[k].trim() : '';
    if ((!v && !OPTIONAL.has(k)) || v.length > max) fields.add(k);
    contact[k] = v;
  }
  if (contact.email && !EMAIL_RE.test(contact.email)) fields.add('email');
  contact.country = c.country === undefined ? 'CH' : c.country;
  if (!zoneFor(contact.country)) fields.add('country');
  else if (!fields.has('postcode') && !postcodeOk(contact.country, contact.postcode)) fields.add('postcode');
```

Remove the now-unused `POSTCODE_RE`. In `createPendingOrder`: change the INSERT's literal `'CH'` to a parameter (`$12`) passing `contact.country`, renumbering `HOLD_MINUTES` to `$13`; then replace the total lines:

```js
      const subtotal = round2(priced.reduce((s, l) => s + l.unit * l.qty, 0));
      if (subtotal < 1) throw new Refusal({ status: 'invalid_total' });
      const shipping = shippingFor(contact.country, subtotal);
      if (shipping === null) throw new Refusal({ status: 'invalid_contact', fields: ['country'] });
      const total = round2(subtotal + shipping);
```

```js
      await c.query('UPDATE shop_orders SET subtotal_chf = $2, shipping_chf = $3, total_chf = $4 WHERE id = $1',
        [id, subtotal, shipping, total]);
      return { status: 'ok', order: { id, orderRef, token, subtotal, shipping, total, email: contact.email } };
```

Update the comment above `EXPERIENCE_CARD_MIN_CHF` to "Orders whose goods come to this amount (before delivery)…" and rename the `includesCard` parameter to `amount`. In `withLines` use `includesCard(o.subtotal)`. In `buyerView` add `subtotal: o.subtotal` and `country: o.country` inside `contact`.

Check how the route maps `createPendingOrder` refusals (`api/shop/[...path].js`, search `invalid_contact` / `invalid_total`): if `invalid_contact` from `createPendingOrder` is not mapped to 400 with `fields`, map it the same way as the validation refusal.

In `api/_lib/shopCheckout.js` `startCheckout`, add `subtotal: order.subtotal, shipping: order.shipping,` to the returned `data`.

- [ ] **Step 4: Run all club API tests**

Run: `npx vitest run tests/api` — Expected: all PASS (update any older test that asserted the previous shapes; the only legitimate changes are shipping added to sub-500 totals, `country` in contact, `postcode` max 10).

- [ ] **Step 5: Commit**

```powershell
git add api/_lib/shopOrders.js api/_lib/shopCheckout.js api/shop tests/api
git commit -m "Charge delivery by country on main-site orders and base the card on the goods subtotal"
```

---

### Task 3: Delivery and country in order mails and the admin

**Files:**
- Modify: `api/_lib/shopOrderMail.js` (L21-46)
- Modify: `apps/admin/src/sections/main/OrdersPage.tsx` (total block ~L152), `apps/admin/src/i18n/{cs,de,en,fr,zh}.json` (keys under `adminStore.shop.orders`)
- Test: `tests/api/shopOrderMail.test.js`

**Interfaces:**
- Consumes: `countryName` (Task 1); order objects from `getOrder` with `country`, `subtotal`, `shipping`, `total` (Task 2).
- Produces: i18n keys `adminStore.shop.orders.deliveryFee`, `adminStore.shop.orders.deliveryFree` (`delivery` already exists as the address heading — do not reuse it).

- [ ] **Step 1: Write the failing tests** — in `tests/api/shopOrderMail.test.js`, change the `order()` fixture (L11-17) to include `country: 'CH', subtotal: 241, shipping: 9, total: 250`, then add inside `describe('sendShopOrderMails', …)`:

```js
  const row = (rows, name) => rows.find(r => r[0] === name)?.[1];

  it('shows the delivery fee and the country in the address', () => {
    sendShopOrderMails(order());
    expect(row(member().rows, 'Delivery')).toBe(chfOf(9));
    expect(row(member().rows, 'Delivery address')).toMatch(/8001 Zürich, Switzerland$/);
    expect(row(team().rows, 'Delivery')).toBe(chfOf(9));
  });

  it('says Free from the threshold and names the foreign country', () => {
    sendShopOrderMails(order({ country: 'DE', postcode: '10115', city: 'Berlin', subtotal: 600, shipping: 0, total: 600 }));
    expect(row(member().rows, 'Delivery')).toBe('Free');
    expect(row(member().rows, 'Delivery address')).toMatch(/10115 Berlin, Germany$/);
  });

  it('leaves out an empty postcode', () => {
    sendShopOrderMails(order({ country: 'HK', postcode: '', city: 'Hong Kong', shipping: 50, subtotal: 200, total: 250 }));
    expect(row(member().rows, 'Delivery address')).toMatch(/Bahnhofstrasse 1, Hong Kong, Hong Kong/);
  });

  it('tells buyers outside Switzerland that duties are theirs', () => {
    sendShopOrderMails(order({ country: 'US', postcode: '10001', city: 'New York' }));
    expect(member().footNote).toContain('Import duties and taxes are paid by the recipient.');
    vi.mocked(notifyMember).mockClear();
    sendShopOrderMails(order());
    expect(member().footNote).not.toContain('Import duties');
  });
```

and at the top of the file, after the imports, `const chfOf = (n) => …` — read how `shopOrderMail.js` formats amounts (its `chf()` helper) and make `chfOf` produce the same string (if `chf` is exported, import it instead of re-creating it).

- [ ] **Step 2: Run and see them fail** — `npx vitest run tests/api/shopOrderMail.test.js`

- [ ] **Step 3: Implement** in `api/_lib/shopOrderMail.js`:

```js
import { countryName } from './shippingRates.js';
```

```js
  const address = [name, o.street, [o.postcode, o.city].filter(Boolean).join(' '), countryName(o.country || 'CH')].join(', ');
  const delivery = Number(o.shipping) > 0 ? chf(o.shipping) : 'Free';
  const abroad = (o.country || 'CH') !== 'CH' && o.country !== 'LI';
```

Buyer rows: replace `['Delivery', 'Free']` with `['Delivery', delivery]`. Team rows: insert `['Delivery', delivery]` before `['Total', …]`. Buyer footNote: insert `(abroad ? 'Import duties and taxes are paid by the recipient. ' : '')` right after the first sentence.

- [ ] **Step 4: Admin** — in `OrdersPage.tsx` change the total block to:

```tsx
            <div className="m-ototal">
              {t('adminStore.shop.orders.deliveryFee')}: {o.shipping > 0 ? chf(o.shipping) : t('adminStore.shop.orders.deliveryFree')}
              {' · '}
              {t('adminStore.shop.orders.total')}: {chf(o.total)}
            </div>
```

Add to each locale under `adminStore.shop.orders` (next to `total`): en `"deliveryFee": "Delivery", "deliveryFree": "Free"`; de `"Versand"`, `"Kostenlos"`; fr `"Livraison"`, `"Gratuite"`; cs `"Doprava"`, `"Zdarma"`; zh `"运费"`, `"免费"`.

- [ ] **Step 5: Verify** — `npx vitest run tests/api/shopOrderMail.test.js` PASS; `cd apps/admin; npx vitest run; npx tsc -b; npx vite build` all pass (i18n parity test included).

- [ ] **Step 6: Commit**

```powershell
git add api/_lib/shopOrderMail.js tests/api/shopOrderMail.test.js apps/admin/src
git commit -m "Show delivery and country in order mails and on admin orders"
```

---

### Task 4: Main-site shipping mirror and checkout contact rules

**Files:**
- Create: `apps/main/src/lib/shipping.ts`, `tests/api/shippingParity.test.js`, `apps/main/tests/shipping.test.ts`
- Modify: `apps/main/src/lib/checkout.ts`, `apps/main/tests/checkout.test.ts`

**Interfaces:**
- Consumes: the API module from Task 1 (parity test only).
- Produces (`apps/main/src/lib/shipping.ts`): same names and behaviour as Task 1 — `SHIPPING_ZONES`, `HOME_COUNTRIES`, `EUROPE_COUNTRIES`, `BLOCKED_COUNTRIES`, `SHIPPABLE_COUNTRIES`, `zoneFor`, `shippingFor`, `postcodeRequired`, `postcodeOk`, `countryName` — typed: `type ZoneId = 'CH' | 'EU' | 'WORLD'`, `interface Zone { fee: number; freeFrom: number; days: number; carrier: string }`. Plus `countryOptions(): { code: string; name: string }[]` (shippable countries sorted by English name, Switzerland first).
- Produces (`checkout.ts`): `Contact` gains `country: string`; `CONTACT_FIELDS` = `['email','firstName','familyName','street','postcode','city','country','phone']`; `EMPTY_CONTACT.country = 'CH'`; `contactErrors` uses `zoneFor`/`postcodeOk`; `CheckoutStart` gains `subtotal: number; shipping: number`; `BuyerOrder` gains `subtotal: number` and `contact.country: string`.

- [ ] **Step 1: Write the failing tests**

`tests/api/shippingParity.test.js` (root suite; Vitest compiles the TS import):

```js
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
```

Root `vitest.config.js` includes only `tests/**/*.test.js`, so the file runs from there; if Vitest cannot import the `.ts` file, stop and report (do not weaken the test).

`apps/main/tests/shipping.test.ts`:

```ts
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
```

In `apps/main/tests/checkout.test.ts`: add `country: 'CH'` to the `good` contact (L13) and add:

```ts
  it('checks the postcode by country and refuses unshippable countries', () => {
    expect(contactErrors({ ...good, country: 'GB', postcode: 'SW1A 1AA' })).toEqual([])
    expect(contactErrors({ ...good, country: 'US', postcode: '' })).toEqual([])
    expect(contactErrors({ ...good, country: 'DE', postcode: '' })).toEqual(['postcode'])
    expect(contactErrors({ ...good, country: 'RU' })).toEqual(['country'])
  })
```

- [ ] **Step 2: Run and see them fail** — root: `npx vitest run tests/api/shippingParity.test.js`; main: `cd apps/main; node node_modules/vitest/vitest.mjs run tests/shipping.test.ts tests/checkout.test.ts`.

- [ ] **Step 3: Implement** — `apps/main/src/lib/shipping.ts`: copy `api/_lib/shippingRates.js` verbatim (same constants, same ISO string, same regexes, same function bodies), add TypeScript types to the signatures (`cc: string | null | undefined`, return types as listed above), keep the header comment but say "Mirror of api/_lib/shippingRates.js for display — the club API decides the fee. Keep in step (tests/api/shippingParity.test.js).", then add:

```ts
export function countryOptions(): { code: string; name: string }[] {
  const rest = SHIPPABLE_COUNTRIES.filter((c) => c !== 'CH')
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return [{ code: 'CH', name: countryName('CH') }, ...rest]
}
```

`apps/main/src/lib/checkout.ts`: import `{ postcodeOk, zoneFor }` from `@/lib/shipping`; add `country` to `Contact`, `CONTACT_FIELDS` (between `city` and `phone`), `EMPTY_CONTACT` (`'CH'`); set `MAX.postcode = 10`, `MAX.country = 2`; in `contactErrors` skip the empty check for `postcode`, add `if (!zoneFor(c.country)) bad.add('country')`, and replace the 4-digit regex with `else if (!postcodeOk(c.country, c.postcode)) bad.add('postcode')` (only when country is valid). Add `subtotal` and `shipping` to `CheckoutStart`, `subtotal` to `BuyerOrder`, `country` to `BuyerOrder['contact']`.

- [ ] **Step 4: Run tests** — both commands from Step 2 PASS; then the whole main suite `node node_modules/vitest/vitest.mjs run` PASS (fix fixtures that build a `Contact` without `country`).

- [ ] **Step 5: Commit**

```powershell
git add apps/main/src/lib/shipping.ts apps/main/src/lib/checkout.ts apps/main/tests tests/api/shippingParity.test.js
git commit -m "Mirror the delivery rates on the main site and check addresses by country"
```

---

### Task 5: International checkout UI

**Files:**
- Modify: `apps/main/src/app/checkout/CheckoutView.tsx`, `apps/main/src/app/checkout/done/DoneView.tsx`, `apps/main/src/app/checkout/checkout.css`, `apps/main/src/app/api/checkout/prefill/route.ts` (only if it drops unknown fields — it must pass `country` through when the member profile has one; otherwise leave)

**Interfaces:**
- Consumes: `countryOptions`, `shippingFor`, `zoneFor`, `SHIPPING_ZONES` from `@/lib/shipping`; `Contact.country`, `CheckoutStart.subtotal/shipping`, `BuyerOrder.subtotal/contact.country` (Task 4); `countryName`.

- [ ] **Step 1: Country field** — in `CheckoutView.tsx` add `country: { label: 'Country', error: 'We cannot deliver to this country.', autoComplete: 'country', maxLength: 2 }` to `FIELD`; change the `inputs` ref type to `HTMLInputElement | HTMLSelectElement`; in the fields map render, for `k === 'country'`, a `<select>` with the same id/name/className/`aria-*`/`disabled={locked}` and options from `countryOptions()` (computed once with `useMemo`). Remove the fixed "Switzerland" block (L233-236). Change the postcode error to `'Enter a valid postcode for this country.'`, its `maxLength` to 10, and drop `inputMode: 'numeric'` unless `contact.country` is `CH`/`LI`.

- [ ] **Step 2: Totals** — before payment, show the estimate; after the order starts, show the club's numbers:

```tsx
  const goods = start ? start.data.subtotal : subtotal(lines, fresh)
  const fee = start ? start.data.shipping : shippingFor(contact.country, goods)
  const total = start ? start.data.total : goods + (fee ?? 0)
```

Summary rows: Subtotal `formatChf(goods)`; Delivery `fee === null ? '—' : fee === 0 ? 'Free' : formatChf(fee)`; Total `formatChf(total)`. Below the totals, when `zoneFor(contact.country)` is not `'CH'`, add `<p className="co-note mono">Import duties and taxes are paid by the recipient.</p>`; when a fee applies, add `<p className="co-note mono">Free delivery from {formatChf(SHIPPING_ZONES[zone].freeFrom)}.</p>`. Add `.co-note` to `checkout.css` (font-size .68rem, color var(--fg-2), margin-top 10px).

- [ ] **Step 3: Done page** — in `DoneView.tsx` add a Subtotal row (`order.subtotal`) above Delivery, and add `{countryName(c.country)}` on its own line after postcode/city (L189). Use `[c.postcode, c.city].filter(Boolean).join(' ')` so an empty postcode leaves no gap.

- [ ] **Step 4: Verify** — `node node_modules/vitest/vitest.mjs run` PASS and `npx next build` succeeds. Start the dev server and check in the browser pane at 1280px and 390px: the country select lists Switzerland first; choosing Germany with subtotal < 500 shows Delivery CHF 35 and the duties note; the postcode accepts `10115`; choosing Switzerland shows CHF 9 below 500 and "Free" from 500. Do not submit a payment.

- [ ] **Step 5: Commit**

```powershell
git add apps/main/src/app/checkout apps/main/src/app/api/checkout
git commit -m "Let buyers choose their country and show the delivery fee in checkout"
```

---

### Task 6: Foundation — colours, emphasis, banners, assets

**Files:**
- Modify: `apps/main/src/styles/tokens.css`, `shared.css`, `quiz.css`, `src/styles/pages/*.css`, `src/components/site/Placeholder.tsx`, `src/components/home/Philosophy.tsx`, `src/components/quiz/Quiz.tsx`, `src/app/page.tsx`, `src/app/events/page.tsx`, every component listed in CHANGES §4 that has an `<em>`
- Delete: `src/components/site/Marquee.tsx`
- Add: `public/assets/hero.mp4`, `public/assets/skiservice.webp`, `public/assets/zai-member-card.webp`

**Interfaces:** Produces the three asset paths `/assets/hero.mp4`, `/assets/skiservice.webp`, `/assets/zai-member-card.webp` for later tasks.

- [ ] **Step 1: Colour swap** — apply the Global Constraints colour map to all 44 occurrences listed in CHANGES §1 "Global changes" (12 files). Check: `git grep -n -i -e '#8a95ad' -e '#cfd5e0' -e '#a8b1c4' -e '#a9b3c4' -e '#5f6a7d' -e '#c2c9d6' -e '#e6e9f0' -- apps/main/src` → no output.
- [ ] **Step 2: No emphasis words** — remove every `<em>` in `apps/main/src` (19 listed in CHANGES §4; keep the text, drop the tag) and the "Chapter …" eyebrows. Check: `git grep -n -e '<em' -e 'Chapter ' -- apps/main/src` → no output. Leave `.em`-related CSS rules only if still used.
- [ ] **Step 3: Remove leftovers** — delete `Marquee.tsx`, the marquee rules (`tokens.css` ~L202-205, `shared.css` ~L256-264); keep `.ticker` CSS for now (Task 7 removes the ticker band).
- [ ] **Step 4: Banners and mobile menu** — port `__base.css` L411-419 (`.ctex-hero` phone rules) into `shared.css` inside the existing ≤ phone media query, and the `.nav__mobile` changes described in CHANGES §2 "Shared CSS".
- [ ] **Step 5: Assets** — copy `apps/main/design-v2/assets-new/hero.mp4` to `public/assets/hero.mp4`; copy `skiservice.jpg` → `public/assets/skiservice.webp` and `zai-member-card.png` → `public/assets/zai-member-card.webp` (they are WebP data).
- [ ] **Step 6: Verify** — main tests PASS, `npx next build` succeeds, UTF-8 check clean. Screenshot Home and Events at 1280px in the browser pane: muted text is warm ivory, no italics.
- [ ] **Step 7: Commit** — `git commit -m "Apply design v2 colours and drop italic accents, the marquee and chapter eyebrows"`

---

### Task 7: Home

**Files:**
- Modify: `apps/main/src/app/page.tsx`, `src/components/home/Hero.tsx`, `src/components/home/Philosophy.tsx`, `src/styles/pages/home.css`, `src/lib/content.ts`, `src/lib/shopApi.ts` (`toEvent`), `src/app/about/page.tsx`, `src/styles/pages/about.css`, `src/styles/shared.css`
- Create: `src/components/site/Social.tsx`, `src/components/home/NextEvent.tsx`, `src/components/home/SwipeDots.tsx`, `src/lib/nextEvent.ts`
- Test: `apps/main/tests/nextEvent.test.ts`

**Interfaces:**
- Produces: `ZaiEvent.short: string` ("21.10.2026", from the API date in `toEvent`); `nextEvent(upcoming: ZaiEvent[]): ZaiEvent | null` (first item, or null when empty — upcoming is already sorted by the API); `<Social />` (Instagram block, handle `zaiski`, link `https://www.instagram.com/zaiski`); `<NextEvent event={ZaiEvent | null} />`; `<SwipeDots count={n} active={i} onPick={(i)=>void} className="…" />`.

- [ ] **Step 1: Failing test** — `apps/main/tests/nextEvent.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { nextEvent } from '@/lib/nextEvent'
import { toEvent } from '@/lib/shopApi'

describe('nextEvent', () => {
  it('takes the first upcoming event', () => {
    const a = toEvent({ id: 'a', title: 'A', date: '2027-01-10', location: 'Corvatsch', description: 'x' } as never)
    const b = toEvent({ id: 'b', title: 'B', date: '2027-02-10', location: 'Samnaun', description: 'y' } as never)
    expect(nextEvent([a, b])?.id).toBe('a')
  })
  it('is null without events', () => expect(nextEvent([])).toBeNull())
  it('gives the short date', () => {
    expect(toEvent({ id: 'a', title: 'A', date: '2026-10-21', description: '' } as never).short).toBe('21.10.2026')
  })
})
```

Run `node node_modules/vitest/vitest.mjs run tests/nextEvent.test.ts` → FAIL.

- [ ] **Step 2: Implement data** — `src/lib/nextEvent.ts`:

```ts
import type { ZaiEvent } from '@/lib/content'

/** The event the Home card and the About "Next event" block show: the first upcoming one. */
export function nextEvent(upcoming: ZaiEvent[]): ZaiEvent | null {
  return upcoming[0] ?? null
}
```

Add `short: string` to `ZaiEvent` and in `toEvent` `short: fmt(e.date, 'de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })`. Run the test → PASS (adjust only if `de-CH` yields a different separator; the expected output is `21.10.2026`).

- [ ] **Step 3: Hero** — port `HeroVideo` L1245-1352 and the hero rules of `css/Home.css` into `Hero.tsx`/`home.css` (inside the `.home { }` nesting): `<video src="/assets/hero.mp4" poster="/assets/hero-alps.jpg" autoPlay muted loop playsInline preload="metadata" aria-hidden="true">` with a ref callback that sets `muted = true` and calls `play().catch(() => {})`; under `matchMedia('(prefers-reduced-motion: reduce)')` render the poster `<img>` instead. Copy changes, `.hero__btns`, title fit (`ResizeObserver`), scroll line and phone rules per CHANGES §2 Home "Hero …" bullets.
- [ ] **Step 4: Sections** — restructure `page.tsx` to Hero · Collections · NextEvent · Latest arrivals · Philosophy · Journal · Social; delete `TickerBand`, the Stats section, the Home quiz and the `.ticker`/`.stat*` CSS. Collections links go to `/collection#ski`, `#apparel`, `#accessories`. `<NextEvent event={nextEvent(upcoming)} />` ports v2 `Experience` L2136-2228: date `event.short`, title, `event.place`, `event.body`, button "Register for event →" linking to `/events#event-${event.id}`; with `null`, render the same section with the line "New dates follow soon." and a link to `/events`.
- [ ] **Step 5: Philosophy** — port v2 `Philosophy` L1751-1867 changes into `Philosophy.tsx` (title on two lines, shortened lede, `.philo__facts` line with the three facts, full-height pane, phone still-background fallback) and the matching `Home.css` rules.
- [ ] **Step 6: Carousels and light Journal** — Latest arrivals and Journal become scroll-snap carousels with dots on phones (v2 `FeaturedSki` L1870-1952 and `Journal` L2048-2133, `.arrivals__dots`, `.journal__dots` CSS). `SwipeDots` is a client component that renders `<button aria-label="Go to slide n">` dots; the parent client wrapper tracks the active slide from the track's `scrollLeft`. Journal switches to the light section style. Keep the port's catalogue/story data and `DragAdd` cards.
- [ ] **Step 7: Social** — move the About page's Instagram block (`about/page.tsx` L136-166 and its CSS in `about.css` L91+) into `src/components/site/Social.tsx` and `shared.css`, with handle `@zaiski` and link `https://www.instagram.com/zaiski` (new tab, `rel="noopener noreferrer"`); render it on Home and About. Wire About's `Visit` "Next event" block to `nextEvent(upcoming)` (fall back to "New dates follow soon.").
- [ ] **Step 8: Verify** — main tests PASS, `npx next build` succeeds. Compare Home side by side with http://localhost:4311 at 1280px and 390px in the browser pane (video plays, section order matches, carousels swipe, no italics). The reduced-motion branch cannot be toggled in the pane: state in the report that it was checked by reading the code.
- [ ] **Step 9: Commit** — `git commit -m "Rebuild the home page to design v2 with the hero video and the next event from the club"`

---

### Task 8: Collection page (without filters)

**Files:**
- Modify: `apps/main/src/app/collection/page.tsx`, `src/components/shop/ShopTop.tsx`, `src/components/quiz/Quiz.tsx`, `src/styles/quiz.css`, `src/styles/pages/shop.css`, every link to `/#quiz` (grep)
- Create: `src/components/shop/SkiService.tsx`, `src/components/shop/MatchmakerPop.tsx`, `src/components/shop/useHashScroll.ts`

**Interfaces:**
- Produces: section anchors `#ski`, `#apparel`, `#accessories`, `#skiservice`, `#quiz` on `/collection`; `useHashScroll(ids: string[], offset: () => number): void`; `quickScrollTo(id: string, behavior?: ScrollBehavior): void` exported from `useHashScroll.ts`.

- [ ] **Step 1: Hash scrolling** — `useHashScroll.ts` (client):

```ts
'use client'
import { useEffect } from 'react'

/** Height of the fixed nav plus the sticky quick bar, read from the DOM. */
export function stickyOffset(): number {
  const nav = document.querySelector('.nav') as HTMLElement | null
  const bar = document.querySelector('.quickbar') as HTMLElement | null
  return (nav?.offsetHeight ?? 0) + (bar?.offsetHeight ?? 0) + 8
}

export function quickScrollTo(id: string, behavior: ScrollBehavior = 'smooth'): void {
  const el = document.getElementById(id)
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset(), behavior })
}

/** Lands on /collection#<id> below the nav, on load (images may still move things) and on hash changes. */
export function useHashScroll(ids: string[]): void {
  useEffect(() => {
    const go = (behavior: ScrollBehavior) => {
      const id = decodeURIComponent(location.hash.slice(1))
      if (ids.includes(id)) quickScrollTo(id, behavior)
    }
    const t1 = setTimeout(() => go('auto'), 80)
    const t2 = setTimeout(() => go('auto'), 700)
    const onHash = () => go('smooth')
    window.addEventListener('hashchange', onHash)
    return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('hashchange', onHash) }
  }, [ids])
}
```

Call it from `ShopTop.tsx` with `['ski','apparel','accessories','skiservice','quiz']` (memoised constant). Read `ShopTop.tsx` first and reuse its existing nav-height logic if it has one, instead of duplicating.

- [ ] **Step 2: Quick bar** — port `QUICK_ITEMS`/`QUICK_EXTRAS` L2499-2505 and the `.quickbar*` rules from `css/Shop.css` into `ShopTop.tsx`/`shop.css` (inside `.shop { }`): restyled buttons, divider, extras "Ski service" and "Ski matchmaker", scroll-spy over all five ids, horizontal scroll with hidden scrollbar.
- [ ] **Step 3: Section header** — port `SectionHeader` L2856-2880 layout and CSS (`grid-template-areas`, sizes, spacing values from CHANGES §2 Shop "Section header"); count label "NN models".
- [ ] **Step 4: Ski service** — `SkiService.tsx` from L2562-2585 (`id="skiservice"`, heading "Care and love for your ski", the three paragraphs copied from L2575, button "Contact us for details" → `mailto:info@zai.ch?subject=Ski%20service`, image `/assets/skiservice.webp` with `alt=""`), rendered after Accessories, `.skiservice*` CSS.
- [ ] **Step 5: Quiz here, photo layout only** — render `<Quiz eyebrow="Matchmaker" title="Find the ski that is yours." intro={…v2 L2433-2436 intro…} products={quizProducts(products)} />` with `id="quiz"` after Ski service in the photo layout; delete the card variant from `Quiz.tsx` (L131-183) and its CSS from `quiz.css`; default title "Six questions. One pair.". Repoint every `/#quiz` link (`git grep -n "/#quiz" -- apps/main/src`) to `/collection#quiz`.
- [ ] **Step 6: Matchmaker pop-up** — `MatchmakerPop.tsx` from L2588-2619 and `.mm-pop*` CSS: appears 1.2 s after load, text "Would you like to find the ski that is best for you?", button "Take the ski matchmaker →" calls `quickScrollTo('quiz')` and closes; ✕ closes; closing stores `sessionStorage['zai_mm_pop'] = '1'` and it does not reappear that session; hidden while `#quiz` is in view (IntersectionObserver). `role="dialog"` is not needed — use `<aside aria-label="Ski matchmaker">`.
- [ ] **Step 7: Verify** — tests PASS, build OK. In the browser pane: `/collection#apparel` lands with the Apparel header visible below the quick bar; quick bar highlights while scrolling; pop-up shows once, closes, stays closed after reload in the same tab; 390px quick bar scrolls sideways.
- [ ] **Step 8: Commit** — `git commit -m "Port the design v2 collection page: quick bar, deep links, ski service and the matchmaker"`

---

### Task 9: Collection filters

**Files:**
- Create: `apps/main/src/lib/filters.ts`, `src/components/shop/FilteredSection.tsx`, `apps/main/tests/filters.test.ts`
- Modify: `src/app/collection/page.tsx`, `src/styles/pages/shop.css`

**Interfaces:**
- Produces: `type FilterKind = 'ski' | 'apparel' | 'acc'`; `interface FilterOpt { id: string; label: string; test: (p: Product) => boolean }`; `interface FilterGroup { k: string; opts: FilterOpt[] }`; `FILTERS: Record<FilterKind, FilterGroup[]>`; `type SortId = 'featured' | 'price-asc' | 'price-desc'`; `applyFilters(items: Product[], kind: FilterKind, picked: Record<string, string[]>, sort: SortId): Product[]` (OR inside a group, AND across groups, keyed by group `k`).

- [ ] **Step 1: Failing test** — `apps/main/tests/filters.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { applyFilters, FILTERS } from '@/lib/filters'
import type { Product } from '@/lib/product'

const p = (slug: string, over: Partial<Product> = {}): Product =>
  ({ slug, name: slug, group: 'ski', family: '', price: 1000, tagline: '', img: '', surface: '', core: '', lead: '', body: [], source: '', variants: [], ...over }) as Product

const skis = [
  p('titan', { family: 'titan', cardTerrain: 'piste · carve', price: 2960 }),
  p('stone-slate', { family: 'stone', cardTerrain: 'all-mountain', price: 5900 }),
  p('summit', { family: 'summit', cardTerrain: 'off-piste · freeride', price: 1960, isNew: true }),
  p('disruptor-black', { family: 'disruptor', cardTerrain: 'all-mountain', price: 1950 }),
]

describe('applyFilters', () => {
  it('keeps everything with no choice', () => expect(applyFilters(skis, 'ski', {}, 'featured')).toHaveLength(4))
  it('ORs inside a group', () => {
    expect(applyFilters(skis, 'ski', { Surface: ['stone', 'titanal'] }, 'featured').map((x) => x.slug)).toEqual(['titan', 'stone-slate'])
  })
  it('ANDs across groups', () => {
    expect(applyFilters(skis, 'ski', { Terrain: ['all'], Collab: ['blossom'] }, 'featured').map((x) => x.slug)).toEqual(['disruptor-black'])
  })
  it('sorts by price', () => {
    expect(applyFilters(skis, 'ski', {}, 'price-asc').map((x) => x.price)).toEqual([1950, 1960, 2960, 5900])
    expect(applyFilters(skis, 'ski', {}, 'price-desc')[0].price).toBe(5900)
  })
  it('finds new products', () => expect(applyFilters(skis, 'ski', { Season: ['new'] }, 'featured').map((x) => x.slug)).toEqual(['summit']))
  it('types accessories by name and family, not by fixed ids', () => {
    const acc = [p('helmet-visor', { group: 'acc', family: 'head', name: 'KASK helmet visor' }),
      p('pole-carbon', { group: 'acc', family: 'tools', name: 'Carbon pole' }),
      p('carbon-teleskop-new', { group: 'acc', family: 'poles', name: 'Carbon Teleskop' }),
      p('goggles-new', { group: 'acc', family: 'head', name: 'KOO goggles' }),
      p('lip-balm', { group: 'acc', family: 'care', name: 'Lip balm' })]
    expect(applyFilters(acc, 'acc', { Type: ['helmet'] }, 'featured').map((x) => x.slug)).toEqual(['helmet-visor'])
    expect(applyFilters(acc, 'acc', { Type: ['poles'] }, 'featured').map((x) => x.slug)).toEqual(['pole-carbon', 'carbon-teleskop-new'])
    expect(applyFilters(acc, 'acc', { Type: ['other'] }, 'featured').map((x) => x.slug)).toEqual(['lip-balm'])
    expect(applyFilters(acc, 'acc', { Collab: ['koo'] }, 'featured').map((x) => x.slug)).toEqual(['goggles-new'])
  })
  it('has the v2 groups', () => {
    expect(FILTERS.ski.map((g) => g.k)).toEqual(['Terrain', 'Surface', 'Collab', 'Season'])
    expect(FILTERS.apparel.map((g) => g.k)).toEqual(['Layer', 'For', 'Collab', 'Season'])
    expect(FILTERS.acc.map((g) => g.k)).toEqual(['Type', 'Collab', 'Season'])
  })
})
```

Run → FAIL.

- [ ] **Step 2: Implement** — `src/lib/filters.ts`, translating v2 `FILTERS` L2623-2760 to port fields (`p.cardTerrain ?? ''` for `terrain`, `p.cardKicker ?? p.tagline` for `kicker`, `p.isNew` for `new`, `p.slug` for ids) and replacing fixed ids with rules that survive new products:

```ts
import type { Product } from '@/lib/product'

export type FilterKind = 'ski' | 'apparel' | 'acc'
export type SortId = 'featured' | 'price-asc' | 'price-desc'
export interface FilterOpt { id: string; label: string; test: (p: Product) => boolean }
export interface FilterGroup { k: string; opts: FilterOpt[] }

const terrain = (p: Product) => (p.cardTerrain ?? '').toLowerCase()
const kicker = (p: Product) => p.cardKicker ?? p.tagline ?? ''
const fam = (p: Product, ...f: string[]) => f.includes(p.family)
const named = (p: Product, re: RegExp) => re.test(`${p.slug} ${p.name}`)
const isHelmet = (p: Product) => named(p, /helmet/i)
const isGoggles = (p: Product) => named(p, /goggle/i)
const isPole = (p: Product) => fam(p, 'tools', 'poles') || named(p, /\bpole/i)
const NEW: FilterGroup = { k: 'Season', opts: [{ id: 'new', label: 'New', test: (p) => !!p.isNew }] }

export const FILTERS: Record<FilterKind, FilterGroup[]> = {
  ski: [
    { k: 'Terrain', opts: [
      { id: 'piste', label: 'Piste', test: (p) => /piste|carve/.test(terrain(p)) && !/all-mountain|off-piste/.test(terrain(p)) },
      { id: 'all', label: 'All-mountain', test: (p) => /all-mountain/.test(terrain(p)) },
      { id: 'off', label: 'Off-piste', test: (p) => /off-piste/.test(terrain(p)) },
    ] },
    { k: 'Surface', opts: [
      { id: 'stone', label: 'Stone', test: (p) => fam(p, 'onza', 'stone') },
      { id: 'wood', label: 'Wood', test: (p) => fam(p, 'wood') },
      { id: 'titanal', label: 'Titanal', test: (p) => fam(p, 'blade', 'titan') },
      { id: 'rubber', label: 'Rubber', test: (p) => fam(p, 'summit', 'disruptor') },
    ] },
    { k: 'Collab', opts: [{ id: 'blossom', label: 'Blossom', test: (p) => fam(p, 'disruptor') }] },
    NEW,
  ],
  apparel: [
    { k: 'Layer', opts: [
      { id: 'outer', label: 'Outer', test: (p) => fam(p, 'outer') },
      { id: 'mid', label: 'Mid', test: (p) => fam(p, 'mid') },
      { id: 'base', label: 'Base', test: (p) => fam(p, 'base') },
      { id: 'casual', label: 'Casual', test: (p) => fam(p, 'casual') },
    ] },
    { k: 'For', opts: [
      { id: 'men', label: 'Men', test: (p) => /\bmen\b/i.test(`${p.cardTerrain ?? ''} ${p.slug}`) },
      { id: 'women', label: 'Women', test: (p) => /women|ladies/i.test(`${p.cardTerrain ?? ''} ${p.slug}`) },
    ] },
    { k: 'Collab', opts: [
      { id: 'loro', label: 'Loro Piana', test: (p) => /Loro Piana/.test(kicker(p)) },
      { id: 'zimmerli', label: 'Zimmerli', test: (p) => /Zimmerli/i.test(p.name) || p.slug.startsWith('zimmerli') },
    ] },
    NEW,
  ],
  acc: [
    { k: 'Type', opts: [
      { id: 'helmet', label: 'Helmet', test: isHelmet },
      { id: 'goggles', label: 'Goggles', test: isGoggles },
      { id: 'poles', label: 'Poles', test: isPole },
      { id: 'other', label: 'Other', test: (p) => !isHelmet(p) && !isGoggles(p) && !isPole(p) },
    ] },
    { k: 'Collab', opts: [
      { id: 'kask', label: 'KASK', test: (p) => /KASK/.test(p.name) },
      { id: 'koo', label: 'KOO', test: (p) => /KOO/.test(p.name) },
    ] },
    NEW,
  ],
}

export function applyFilters(items: Product[], kind: FilterKind, picked: Record<string, string[]>, sort: SortId): Product[] {
  const groups = FILTERS[kind]
  const out = items.filter((p) => groups.every((g) => {
    const ids = picked[g.k] ?? []
    return !ids.length || g.opts.some((o) => ids.includes(o.id) && o.test(p))
  }))
  if (sort === 'price-asc') return [...out].sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') return [...out].sort((a, b) => b.price - a.price)
  return out
}
```

Note: the "men" test must not match "women" — `\bmen\b` does not match inside "women". Run the test → PASS.

- [ ] **Step 3: UI** — `FilteredSection.tsx` (client) ports `FilteredSection` L2761-2855 and `Filters` and the `.pf*` CSS: header count shows the filtered length ("NN models"), a "Filter (n) +" toggle, chip groups, sort chips Featured / Price ↑ / Price ↓, "Clear all", empty state "No models match these filters.", and renders the existing `ProductGrid` with the filtered items (keep `DragAdd`). `collection/page.tsx` stays a server component and passes the product arrays to `FilteredSection` per section. Chips are `<button aria-pressed>`.
- [ ] **Step 4: Verify** — main tests PASS, build OK; in the browser pane filter Skis by Surface → Stone and Terrain → All-mountain and check the grid and count; Clear all restores.
- [ ] **Step 5: Commit** — `git commit -m "Add the design v2 filters to the collection sections"`

---

### Task 10: Events, About and Journal

**Files:**
- Modify: `apps/main/src/components/events/Upcoming.tsx`, `src/app/events/page.tsx`, `src/styles/pages/events.css`, `src/app/journal/page.tsx`, `src/app/journal/[slug]/page.tsx`, `src/styles/pages/story.css`

**Interfaces:** Consumes `ZaiEvent.id`. Produces deep links `/events#event-<id>`.

- [ ] **Step 1: Deep link** — in `Upcoming.tsx`, port the effect from L4794-4807: on mount and on `hashchange`, if `location.hash` is `#event-<id>` and an upcoming event has that id, open its modal and scroll the card into view; closing the modal clears the hash with `history.replaceState(null, '', location.pathname + location.search)`. Keep `useDialogFocus` and the scroll lock. Give each card `id={`event-${e.id}`}`.
- [ ] **Step 2: Modal layout** — add the `@media (min-width: 900px)` block from `css/Events.css` L66-73 into `events.css` (inside `.events { }`).
- [ ] **Step 3: Links and copy** — "Find your ski" → `/collection#quiz`; remove remaining italics/eyebrows per CHANGES §4 for Events, About, Journal; Journal colour updates (`story.css`).
- [ ] **Step 4: Verify** — build OK; open `/events#event-<an id from the page>` in the browser pane: the modal opens, two columns at 1280px; closing removes the hash.
- [ ] **Step 5: Commit** — `git commit -m "Open events from their link and lay out the event window in two columns"`

---

### Task 11: Product gallery

**Files:**
- Modify: `apps/main/src/components/product/ProductView.tsx` (`HeroShell`), `src/styles/pages/product.css`, `src/lib/product.ts`, `src/lib/shopApi.ts` (`toProduct`)
- Test: `apps/main/tests/variants.test.ts` or a new `apps/main/tests/gallery.test.ts`

**Interfaces:** Produces `Product.gallery: string[]` (extra image URLs; `[]` today) and `galleryImages(p: Product): string[]` in `src/lib/product.ts` returning `[p.img, ...p.gallery].filter(Boolean)` without duplicates.

- [ ] **Step 1: Failing test** — `apps/main/tests/gallery.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { galleryImages, type Product } from '@/lib/product'

const p = (img: string, gallery: string[]) => ({ img, gallery } as unknown as Product)

describe('galleryImages', () => {
  it('lists the main image first and drops blanks and repeats', () => {
    expect(galleryImages(p('/a.png', ['/b.png', '', '/a.png']))).toEqual(['/a.png', '/b.png'])
  })
  it('is empty without images', () => expect(galleryImages(p('', []))).toEqual([]))
})
```

- [ ] **Step 2: Implement** — add `gallery: string[]` to `Product`, set `gallery: []` in `toProduct` (the API has one image per product; a later club change can fill it) and wherever else a `Product` is built (fixtures, `catalog.data.json` mapping), then:

```ts
export function galleryImages(p: Pick<Product, 'img' | 'gallery'>): string[] {
  return [...new Set([p.img, ...(p.gallery ?? [])].filter(Boolean))]
}
```

- [ ] **Step 3: UI** — port `HeroGallery` L4384-4416 into `HeroShell`: `.ph2__media` wraps the main image; render `.ph2__thumbs` only when `galleryImages(p).length > 1` (never "image 0N" placeholders); active thumb `is-on`, thumbs are `<button aria-label="Show image n" aria-pressed>`. Add the new `.ph2__*` rules from `css/Product.css` and the phone rules (media first, 60px thumbs). Keep the port's variant pills, stock messages and Add to bag.
- [ ] **Step 4: Verify** — tests PASS, build OK; product page at 1280/390px unchanged except layout wrapper (no thumbs, since one image).
- [ ] **Step 5: Commit** — `git commit -m "Prepare the product gallery from design v2, shown once a product has several images"`

---

### Task 12: Info pages — Shipping and Dealers

**Files:**
- Create: `apps/main/src/styles/pages/info.css`, `src/app/shipping/page.tsx`, `src/app/dealers/page.tsx`, `src/components/dealers/DealerJump.tsx`, `src/lib/dealers.ts`, `apps/main/tests/dealers.test.ts`

**Interfaces:**
- Consumes: `SHIPPING_ZONES` from `@/lib/shipping` (Task 4).
- Produces: `interface Dealer { r: string; c: string; n: string; a?: string; city?: string; w?: string; e?: string; p?: string }`, `DEALERS: Dealer[]`, `REGIONS: string[]`, `slug(s: string): string`, `dealersBy(): { region: string; countries: { country: string; dealers: Dealer[] }[] }[]` in `src/lib/dealers.ts`.

- [ ] **Step 1: info.css** — copy `css/Dealer.css` (byte-identical to `Shipping.css`) into `info.css`, scoping nothing new; import it from both pages. Drop the unused `.dealer__jump-region sup` rule.
- [ ] **Step 2: Shipping page** — port `ShippingPage` L6335-6406 into `src/app/shipping/page.tsx` (server component, `export const metadata = { title: 'Shipping — zai' }`): hero, carriers, good to know, the costs table **built from `SHIPPING_ZONES`** (rows Switzerland / Europe / Outside Europe; charge "CHF {fee}.– up to CHF {freeFrom-1}.–", free from "CHF {freeFrom}.–" with a thin-space/apostrophe thousands format as v2 uses "CHF 1,200.–", delivery "≤ {days} days", carrier), tracking, questions `mailto:info@zai.ch`. Add one line under the table: "Import duties and taxes outside Switzerland are paid by the recipient."
- [ ] **Step 3: Dealer data test** — `apps/main/tests/dealers.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { DEALERS, REGIONS, dealersBy, slug } from '@/lib/dealers'

describe('dealers', () => {
  it('has the 74 dealers of design v2', () => expect(DEALERS).toHaveLength(74))
  it('only uses known regions', () => {
    expect(REGIONS).toEqual(['Europe', 'North America', 'Asia'])
    for (const d of DEALERS) expect(REGIONS).toContain(d.r)
  })
  it('keeps website hosts bare (the page adds https://)', () => {
    for (const d of DEALERS) if (d.w) expect(d.w).not.toMatch(/^https?:/)
  })
  it('groups by region then country, in data order', () => {
    const g = dealersBy()
    expect(g.map((x) => x.region)).toEqual(REGIONS)
    expect(g[0].countries.reduce((n, c) => n + c.dealers.length, 0)).toBe(61)
  })
  it('makes anchor-safe slugs', () => expect(slug('North America')).toBe('north-america'))
})
```

- [ ] **Step 4: Dealer data** — create `src/lib/dealers.ts` by copying the `DEALERS` array from `app.compiled.js` L5454-6120 programmatically (a one-off node script in the scratchpad that slices those lines and writes them into the TS file — do not retype), add the `Dealer` type, `REGIONS` (L6121), `slug` (L6122) and `dealersBy()`. Run the test → PASS. (If v2 has 74 entries including the duplicated "Skiis & Biikes", keep both — the owner checks the list.)
- [ ] **Step 5: Dealers page** — `src/app/dealers/page.tsx` (server, metadata "Dealers — zai") ports the hero and region sections (L6230-6324); `DealerJump.tsx` (client) ports the sticky region/country bar with scroll-spy and auto-scroll of the active chip (L6125-6225), offset by the nav height. Website links: `https://${d.w}`, `target="_blank" rel="noopener noreferrer"`; email `mailto:`; phone `tel:` with spaces removed.
- [ ] **Step 6: Verify** — tests PASS, build OK; browser pane at 1280/390px: the jump bar sticks under the nav, tapping a country scrolls to it, the active chip follows the scroll.
- [ ] **Step 7: Commit** — `git commit -m "Add the Shipping and Dealers pages from design v2"`

---

### Task 13: Experience page

**Files:**
- Create: `apps/main/src/app/experience/page.tsx`, `src/styles/pages/experience.css`

**Interfaces:** Consumes `clubUrl()` from `@/lib/club`, `/assets/zai-member-card.webp` (Task 6).

- [ ] **Step 1: Page** — port `ExperiencePage` L6417-6637 (XcHero, ExpCard, XcCard, XcSteps with `id="xc-how"`, XcBenefits, XcTiers, XcJoin) into a server component under root class `.xc`, metadata "zai Experience Club". Copy text verbatim from the source lines (no `<em>`). Every "Join the club →" / "Sign up / Log in →" link uses `href={clubUrl()}` with `target="_blank" rel="noopener noreferrer"`; "How it works" links to `#xc-how`. Card image `/assets/zai-member-card.webp`, alt "zai Experience Club member card". Use the existing `Magnetic` component where v2 does.
- [ ] **Step 2: CSS** — copy `css/Experience.css` into `experience.css` without the dead `.xc-ecard*` rules (L28-34).
- [ ] **Step 3: Verify** — build OK; `git grep -n -i -e 'nft' -e 'experience.zai.ch' -- apps/main/src/app/experience` → no output; browser pane at 1280/390px matches http://localhost:4311 "Experience".
- [ ] **Step 4: Commit** — `git commit -m "Add the Experience Club page from design v2"`

---

### Task 14: Terms and Privacy pages

**Files:**
- Create: `apps/main/src/lib/legal.ts`, `src/components/legal/LegalPage.tsx`, `src/app/terms/page.tsx`, `src/app/privacy/page.tsx`, `apps/main/content/legal/README.md`, `apps/main/tests/legal.test.ts`
- Modify: `apps/main/Dockerfile` only if the runtime image does not include `apps/main/content` (check how other files reach the standalone output; read the Dockerfile)

**Interfaces:**
- Produces: `type LegalDoc = 'terms' | 'privacy'`; `legalBlocks(md: string): LegalBlock[]` where `LegalBlock = { kind: 'h2' | 'h3' | 'p' | 'li'; text: string }`; `readLegal(doc: LegalDoc): Promise<LegalBlock[] | null>` (null when the file `content/legal/<doc>.md` is missing or empty); `legalAvailable(): Promise<Record<LegalDoc, boolean>>`.

- [ ] **Step 1: Failing test** — `apps/main/tests/legal.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { legalBlocks } from '@/lib/legal'

describe('legalBlocks', () => {
  it('reads headings, paragraphs and list items from plain markdown', () => {
    expect(legalBlocks('## Scope\n\nThese terms apply.\nTo all orders.\n\n### Payment\n- Card\n- Twint\n')).toEqual([
      { kind: 'h2', text: 'Scope' },
      { kind: 'p', text: 'These terms apply. To all orders.' },
      { kind: 'h3', text: 'Payment' },
      { kind: 'li', text: 'Card' },
      { kind: 'li', text: 'Twint' },
    ])
  })
  it('is empty for blank text', () => expect(legalBlocks(' \n\n ')).toEqual([]))
})
```

- [ ] **Step 2: Implement** — `src/lib/legal.ts` (server only): `legalBlocks` splits on blank lines, maps `## ` → h2, `### ` → h3, lines starting `- ` → one `li` each, otherwise joins lines with a space into `p`; `readLegal` reads `path.join(process.cwd(), 'content', 'legal', `${doc}.md`)` with `fs/promises` and returns null on ENOENT or when `legalBlocks` is empty. Text is rendered as React text nodes (no HTML injection).
- [ ] **Step 3: Pages** — `terms/page.tsx` and `privacy/page.tsx` call `readLegal`; null → `notFound()`. `LegalPage` renders a `.ctex-hero` banner ("Terms and conditions" / "Privacy policy") and the blocks in a readable column (reuse `.jp-article` typography from `story.css`). `content/legal/README.md` says: "Put the owner's texts here as terms.md and privacy.md (## headings, paragraphs, - lists). Until a file exists its page is a 404 and the footer hides its link." Make sure `content/legal` is in the Docker runtime image (copy it in the Dockerfile's runner stage next to `public` if the standalone build does not include it).
- [ ] **Step 4: Verify** — tests PASS, build OK; `/terms` returns 404 (no file yet); temporarily create `content/legal/terms.md` with two lines, check the page renders, then delete it again (never commit a sample text).
- [ ] **Step 5: Commit** — `git commit -m "Add Terms and Privacy pages that appear once their texts are added"`

---

### Task 15: Nav and Footer

**Files:**
- Modify: `apps/main/src/components/site/Nav.tsx`, `src/components/site/Footer.tsx`, `src/components/site/Newsletter.tsx`, `src/app/layout.tsx`, `src/styles/shared.css`, `src/app/checkout/done/DoneView.tsx` (club CTA only if needed — see Step 3)

**Interfaces:** Consumes `legalAvailable()` (Task 14), routes from Tasks 8, 12, 13.

- [ ] **Step 1: Nav** — the "zai Experience Club" CTA (desktop and mobile menu) becomes `<Link href="/experience">` with an active state (`currentFor()` returns `'experience'` for `/experience`); in the mobile menu it is in the same list as the other links and closes the menu. Keep the Bag and Account buttons.
- [ ] **Step 2: Footer** — port v2 `Footer` L214-337 and its `__base.css` rules: top row with the newsletter (copy: "Be a part of our innovations." / "Inside news from the zai ski world: innovations and events.", keep the port's `Newsletter.tsx` behaviour) and the big logo; columns Visit (same address text, no logo) · Explore (Collection `/collection`, Events `/events`, About `/about`, Journal `/journal`, zai Experience Club `/experience`) · Service (Dealers `/dealers`, Ski service `/collection#skiservice`, Shipping `/shipping`) · Socials (Instagram `https://www.instagram.com/zaiski`, Facebook `https://www.facebook.com/zaiski/`, LinkedIn `https://www.linkedin.com/company/zai-ski`, YouTube `https://www.youtube.com/user/ZaiDisentis`, all `target="_blank" rel="noopener noreferrer"`); bottom bar with Terms `/terms` and Privacy `/privacy` **only when `legalAvailable()` says the file exists**, then "© MMXXVI · crafted in Switzerland · all rights reserved". Remove the Collection column and its `footerSkis()` catalogue call, and `.footer__big*` CSS. The Footer may stay an async server component (for `legalAvailable`).
- [ ] **Step 3: Done page club link** — keep `DoneView`'s "Discover the Experience Club" pointing at `clubUrl()` (it is for buyers who just ordered; no change).
- [ ] **Step 3b: Bag drawer look** — adopt v2's `CartDrawer` look (L160-211, `.cart*` in `__base.css`) on the port's `BagDrawer` without changing behaviour or wording: white panel, ✕ icon button (`aria-label="Close bag"`) instead of the "Close" text, burgundy `#7D1E2C` primary button. Keep the title "Bag (n)", width, z-index, QuickChooser, lines, drag-drop target and empty-state text.
- [ ] **Step 4: Verify** — build OK; `git grep -n 'href="#"' -- apps/main/src` → no output; browser pane: every footer link resolves (no 404 except hidden legal links), the nav CTA opens `/experience` and is highlighted there, mobile menu at 390px.
- [ ] **Step 5: Commit** — `git commit -m "Rebuild the nav and footer to design v2"`

---

### Task 16: Docs and full check

**Files:**
- Modify: `docs/main-site-deploy.md`

- [ ] **Step 1: Docs** — add a "Design v2 (2026-12-14)" section: new routes (`/experience`, `/dealers`, `/shipping`, `/terms`, `/privacy`), legal texts go in `apps/main/content/legal/{terms,privacy}.md`, delivery fees live in `api/_lib/shippingRates.js` with the mirror `apps/main/src/lib/shipping.ts` (parity test), dealers in `apps/main/src/lib/dealers.ts`, owner checks pending (social handles, dealer list, ski-service and "mystery box" copy, Europe list, VAT on exports).
- [ ] **Step 2: Full checks** — root `npx vitest run` (with the test DB); `cd apps/main; node node_modules/vitest/vitest.mjs run; npx next build`; `cd apps/admin; npx vitest run; npx tsc -b; npx vite build`; UTF-8 grep over `git diff --name-only <base>..HEAD`.
- [ ] **Step 3: Commit** — `git commit -m "Document the design v2 pages, delivery fees and legal texts"`
