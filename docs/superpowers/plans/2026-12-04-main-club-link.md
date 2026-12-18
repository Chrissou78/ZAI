# Main site → Experience Club link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Main-site orders from CHF 500 are flagged to ship with a physical Experience Card, and every buyer is pointed to the Experience Club (mail + done page).

**Architecture:** One constant and one derived field (`includesCard`) in the club API's order reads; the order mails, the main site's done page and the admin Orders page read that field. No schema change, no new endpoint, no club features on the main site.

**Tech Stack:** Node ESM API (`api/_lib`), Postgres, Vitest 1.6.1 (root, `tests/api`); Next.js 16 main site (`apps/main`, Vitest); React/Vite admin (`apps/admin`, Vitest, i18next).

Spec: `docs/superpowers/specs/2026-12-04-main-club-link-design.md`.

## Global Constraints

- Threshold: `EXPERIENCE_CARD_MIN_CHF = 500`; an order includes the card when `total >= 500` (499.99 → no, 500.00 → yes).
- Derived on read, no new column, no migration.
- The main site gets no points, account linking, NFT minting or member features.
- Never write "NFT" in buyer-facing text.
- Club URL in mails: `PUBLIC_APP_URL` → `VITE_APP_URL` → `https://experience.zai.ch`, trailing slashes stripped. On the main site: `NEXT_PUBLIC_CLUB_URL` → `https://zai.onchainlabs.ch` (existing default).
- Mail is fire and forget; never let it affect an order.
- Admin strings go in all five locales: `cs`, `de`, `en`, `fr`, `zh`.
- Branch `shop-backend`. Commit per task; do not push (the controller pushes).
- Windows machine: `pnpm` is not on PATH, use `npx`. DB tests need `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test` (container `zai-test-pg`; start it with `docker start zai-test-pg` if stopped). Without it the DB `describe` blocks are skipped, which does not count as passing.

## File map

| File | Change |
|---|---|
| `api/_lib/clubUrl.js` | new: `clubUrl()` |
| `api/products/[...path].js` | `FRONTEND` uses `clubUrl` |
| `api/_lib/shopOrders.js` | `EXPERIENCE_CARD_MIN_CHF`, `includesCard()`, field on reads and `buyerView` |
| `api/_lib/shopOrderMail.js` | card rows/subject, club link foot note |
| `tests/api/shopOrders.db.test.js` | threshold + field tests |
| `tests/api/shopOrderMail.test.js` | new: mail content tests |
| `docs/main-site-deploy.md` | one paragraph |
| `apps/main/src/lib/club.ts` | new: `clubUrl()` |
| `apps/main/src/lib/checkout.ts` | `BuyerOrder.includesCard` |
| `apps/main/src/app/checkout/done/DoneView.tsx`, `checkout.css` | club block |
| `apps/main/src/components/site/Nav.tsx`, `components/account/AccountPanel.tsx` | use `clubUrl()` |
| `apps/main/tests/club.test.ts` | new |
| `apps/admin/src/sections/main/shopApi.ts`, `OrdersPage.tsx`, `src/i18n/*.json` | badge |

---

### Task 1: Club API — card rule on orders, club URL helper

**Files:**
- Create: `api/_lib/clubUrl.js`
- Modify: `api/products/[...path].js:4-6` (imports) and `:537-541` (`FRONTEND`)
- Modify: `api/_lib/shopOrders.js` (`withLines` ~line 229, `buyerView` ~line 242, new exports near the top-level constants)
- Test: `tests/api/shopOrders.db.test.js`

**Interfaces:**
- Produces: `clubUrl(): string` from `api/_lib/clubUrl.js`; `EXPERIENCE_CARD_MIN_CHF = 500` and `includesCard(total: number|string): boolean` from `api/_lib/shopOrders.js`; every order object returned by `getOrder`, `getOrderForBuyer`, `adminListOrders` has `includesCard: boolean`; `buyerView(o)` returns `includesCard`.

- [ ] **Step 1: Write the failing tests**

In `tests/api/shopOrders.db.test.js`, add `includesCard, EXPERIENCE_CARD_MIN_CHF` to the import list from `../../api/_lib/shopOrders.js`, then add this block right after the `validateCheckoutInput` describe (it runs without a DB):

```js
describe('includesCard', () => {
  it('starts at CHF 500', () => {
    expect(EXPERIENCE_CARD_MIN_CHF).toBe(500);
    expect(includesCard(499.99)).toBe(false);
    expect(includesCard(500)).toBe(true);
    expect(includesCard('500.00')).toBe(true);
    expect(includesCard(1950)).toBe(true);
    expect(includesCard(0)).toBe(false);
    expect(includesCard(undefined)).toBe(false);
  });
});
```

And inside `describe.skipIf(!url)('order data layer', ...)`, after the "opens an order for its buyer only with the right token" test:

```js
  it('flags orders from CHF 500 for the Experience Card on every read', async () => {
    const big = await variant({ price: 500, slug: 'big' });
    const small = await variant({ price: 499.99, slug: 'small' });
    const yes = await order([{ variantId: big.id, qty: 1 }]);
    const no = await order([{ variantId: small.id, qty: 1 }], { email: 'z@example.ch' });
    expect((await getOrder(db, yes.order.id)).includesCard).toBe(true);
    expect((await getOrder(db, no.order.id)).includesCard).toBe(false);
    expect(buyerView(await getOrderForBuyer(db, yes.order.id, yes.order.token)).includesCard).toBe(true);
    expect(buyerView(await getOrder(db, no.order.id)).includesCard).toBe(false);
    const listed = Object.fromEntries((await adminListOrders(db, {})).map(o => [o.id, o.includesCard]));
    expect(listed).toEqual({ [yes.order.id]: true, [no.order.id]: false });
  });
```

- [ ] **Step 2: Run the tests to verify they fail**

Run (PowerShell, repo root):
```powershell
$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/shopOrders.db.test.js
```
Expected: FAIL — `includesCard` is not exported / `includesCard` is `undefined` on orders.

- [ ] **Step 3: Implement**

Create `api/_lib/clubUrl.js`:
```js
/**
 * The club's public address, for links in mails: PUBLIC_APP_URL, else VITE_APP_URL, else
 * experience.zai.ch. Trailing slashes stripped so links never get a double slash.
 */
export function clubUrl() {
  return (process.env.PUBLIC_APP_URL || process.env.VITE_APP_URL || 'https://experience.zai.ch').replace(/\/+$/, '');
}
```

In `api/products/[...path].js`, add after line 6 (`import { adminReviewUrl } ...`):
```js
import { clubUrl } from '../_lib/clubUrl.js';
```
and replace the `FRONTEND` definition (lines ~537-541, keep the comment above it):
```js
const FRONTEND = () => (
  process.env.PUBLIC_APP_URL
  || process.env.VITE_APP_URL
  || 'https://experience.zai.ch'
).replace(/\/+$/, '');
```
with:
```js
const FRONTEND = clubUrl;
```

In `api/_lib/shopOrders.js`, add near the other exported constants (above `// ── Reads`):
```js
/** Orders from this total ship with a physical Experience Card (owner, 2026-12-04). */
export const EXPERIENCE_CARD_MIN_CHF = 500;

export function includesCard(total) {
  const n = Number(total);
  return Number.isFinite(n) && n >= EXPERIENCE_CARD_MIN_CHF;
}
```

In `withLines`, change the mapped object to:
```js
  return rows.map(o => ({
    ...o, subtotal: Number(o.subtotal), shipping: Number(o.shipping), total: Number(o.total),
    includesCard: includesCard(o.total),
    lines: byOrder.get(o.id) || [],
  }));
```

In `buyerView`, add `includesCard: o.includesCard,` after `shipping: o.shipping,`:
```js
    id: o.id, orderRef: o.orderRef, status: o.status, total: o.total, shipping: o.shipping,
    includesCard: o.includesCard,
```

- [ ] **Step 4: Run the tests to verify they pass**

```powershell
$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/shopOrders.db.test.js tests/api/shopCheckout.db.test.js tests/api/shopCheckoutRoutes.test.js tests/api/claimValidate.db.test.js
```
Expected: all PASS, none skipped.

- [ ] **Step 5: Commit**

```powershell
git add api/_lib/clubUrl.js api/products/[...path].js api/_lib/shopOrders.js tests/api/shopOrders.db.test.js
git commit -m "Flag main-site orders from CHF 500 for the Experience Card"
```

---

### Task 2: Order mails — card lines and club link

**Files:**
- Modify: `api/_lib/shopOrderMail.js`
- Create: `tests/api/shopOrderMail.test.js`
- Modify: `docs/main-site-deploy.md` (Checkout section)

**Interfaces:**
- Consumes: `clubUrl()` from `api/_lib/clubUrl.js`; order objects carrying `includesCard: boolean` (Task 1).
- Produces: `sendShopOrderMails(o)` (signature unchanged).

- [ ] **Step 1: Write the failing test**

Create `tests/api/shopOrderMail.test.js`:
```js
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/_lib/mailer.js', () => ({
  notifyMember: vi.fn(async () => true),
  notifyOrder: vi.fn(async () => true),
  SALES_COPY_TO: [],
}));
const { notifyMember, notifyOrder } = await import('../../api/_lib/mailer.js');
const { sendShopOrderMails } = await import('../../api/_lib/shopOrderMail.js');

const order = (over = {}) => ({
  orderRef: 'ZAI-M1001', email: 'anna@example.ch', firstName: 'Anna', familyName: 'Muster',
  street: 'Bahnhofstrasse 1', postcode: '8001', city: 'Zürich', phone: '079', total: 250,
  stockConflict: false, paymentIntentId: 'pi_1', includesCard: false,
  lines: [{ productName: 'zai Onza', label: '165 cm', unitPrice: 250, qty: 1 }],
  ...over,
});
const member = () => vi.mocked(notifyMember).mock.calls[0][0];
const team = () => vi.mocked(notifyOrder).mock.calls[0][0];

describe('sendShopOrderMails', () => {
  beforeEach(() => {
    vi.mocked(notifyMember).mockClear();
    vi.mocked(notifyOrder).mockClear();
    vi.stubEnv('PUBLIC_APP_URL', 'https://club.example/');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('points every buyer to the club, without card lines under CHF 500', () => {
    sendShopOrderMails(order());
    expect(member().footNote).toContain('Discover the zai Experience Club');
    expect(member().footNote).toContain('https://club.example');
    expect(member().footNote).not.toContain('https://club.example/');
    expect(member().footNote).not.toContain('Experience Card');
    expect(member().rows.map(r => r[0])).not.toContain('Experience Card');
    expect(team().subject).toBe('New main-site order ZAI-M1001');
    expect(team().rows.map(r => r[0])).not.toContain('Experience Card');
  });

  it('tells the buyer and the team about the card from CHF 500', () => {
    sendShopOrderMails(order({ total: 500, includesCard: true }));
    expect(member().rows).toContainEqual(['Experience Card', 'Included in your parcel']);
    expect(member().footNote).toContain('Activate your Experience Card there when it arrives.');
    expect(team().subject).toBe('[+ CARD] New main-site order ZAI-M1001');
    expect(team().rows).toContainEqual(['Experience Card', 'Put an Experience Card in the parcel']);
  });

  it('keeps the stock-conflict prefix first', () => {
    sendShopOrderMails(order({ total: 600, includesCard: true, stockConflict: true }));
    expect(team().subject).toBe('[STOCK CONFLICT] [+ CARD] New main-site order ZAI-M1001');
  });

  it('falls back to experience.zai.ch', () => {
    vi.stubEnv('PUBLIC_APP_URL', '');
    vi.stubEnv('VITE_APP_URL', '');
    sendShopOrderMails(order());
    expect(member().footNote).toContain('https://experience.zai.ch');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

```powershell
npx vitest run tests/api/shopOrderMail.test.js
```
Expected: FAIL — foot note has no club link, no card rows, subject has no `[+ CARD]`.

- [ ] **Step 3: Implement**

Replace `api/_lib/shopOrderMail.js` with:
```js
import { notifyMember, notifyOrder, SALES_COPY_TO } from './mailer.js';
import { clubUrl } from './clubUrl.js';

/*
 * Mails for a paid main-site order: a confirmation to the buyer and the order
 * to the zai team (same inbox and copy list as club sales). Fire and forget —
 * mail never decides whether an order is paid.
 *
 * Orders from CHF 500 ship with a physical Experience Card (o.includesCard):
 * the buyer is told it is in the parcel, the team is told to put it there.
 * Every buyer is pointed to the Experience Club; the main site itself has no
 * member features.
 */

const chf = (n) => `CHF ${Number(n || 0).toFixed(2)}`;
const variant = (label) => (label && label !== '—' ? ` (${label})` : '');

export function sendShopOrderMails(o) {
  const lineRows = o.lines.map(l => [`${l.qty} × ${l.productName}${variant(l.label)}`, chf(l.unitPrice * l.qty)]);
  const name = `${o.firstName} ${o.familyName}`;
  const address = [name, o.street, `${o.postcode} ${o.city}`, 'Switzerland'].join(', ');
  const card = o.includesCard === true;

  notifyMember({
    to: o.email,
    subject: `Your zai order ${o.orderRef}`,
    title: 'Thank you for your order',
    greeting: `Hello ${o.firstName},`,
    rows: [
      ['Order', o.orderRef], ...lineRows, ['Delivery', 'Free'], ['Total', chf(o.total)],
      ...(card ? [['Experience Card', 'Included in your parcel']] : []),
      ['Delivery address', address],
    ],
    footNote: 'We will let you know when your order ships. Questions: info@zai.ch. '
      + `Discover the zai Experience Club, members' deals, events and rewards: ${clubUrl()}`
      + (card ? '. Activate your Experience Card there when it arrives.' : ''),
  }).catch(() => {});

  notifyOrder({
    subject: `${o.stockConflict ? '[STOCK CONFLICT] ' : ''}${card ? '[+ CARD] ' : ''}New main-site order ${o.orderRef}`,
    cc: SALES_COPY_TO,
    title: o.stockConflict ? 'Paid order — stock conflict, check before shipping' : 'A main-site order was paid',
    rows: [
      ['Order', o.orderRef], ...lineRows, ['Total', chf(o.total)],
      ...(card ? [['Experience Card', 'Put an Experience Card in the parcel']] : []),
      ['Buyer', name], ['Email', o.email], ['Delivery address', address], ['Phone', o.phone],
      ['Stripe payment', o.paymentIntentId || '—'],
    ],
  }).catch(() => {});
}
```

In `docs/main-site-deploy.md`, at the end of the `## Checkout (Stripe)` intro paragraph (after "Paid orders appear in Admin → Store & Content → Shop → Orders."), add a new paragraph:
```markdown
Orders from CHF 500 (`EXPERIENCE_CARD_MIN_CHF` in `api/_lib/shopOrders.js`) ship with a
physical Experience Card: the admin's Orders page shows an "Experience Card" badge, the team
mail says to put a card in the parcel, and the buyer's mail and done page say it is included.
Every buyer's mail and done page link to the Experience Club (mail: the club's
`PUBLIC_APP_URL`; main site: `NEXT_PUBLIC_CLUB_URL`), where the card is activated and members'
features live. The main site itself awards no points and links no accounts.
```

- [ ] **Step 4: Run the tests to verify they pass**

```powershell
$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; npx vitest run tests/api/shopOrderMail.test.js tests/api/shopCheckout.db.test.js
```
Expected: all PASS.

- [ ] **Step 5: Commit**

```powershell
git add api/_lib/shopOrderMail.js tests/api/shopOrderMail.test.js docs/main-site-deploy.md
git commit -m "Mention the Experience Card and the club in main-site order mails"
```

---

### Task 3: Main site — club block on the done page

**Files:**
- Create: `apps/main/src/lib/club.ts`
- Create: `apps/main/tests/club.test.ts`
- Modify: `apps/main/src/lib/checkout.ts:138-146` (`BuyerOrder`)
- Modify: `apps/main/src/app/checkout/done/DoneView.tsx` (`Paid`)
- Modify: `apps/main/src/app/checkout/checkout.css`
- Modify: `apps/main/src/components/site/Nav.tsx:23`, `apps/main/src/components/account/AccountPanel.tsx:9`

**Interfaces:**
- Consumes: the club's confirm/GET order payload now carries `includesCard: boolean` (Task 1); the main routes pass the body through unchanged.
- Produces: `clubUrl(): string` from `@/lib/club`; `BuyerOrder.includesCard: boolean`.

- [ ] **Step 1: Write the failing test**

Create `apps/main/tests/club.test.ts`:
```ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clubUrl } from '@/lib/club'

describe('clubUrl', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('uses NEXT_PUBLIC_CLUB_URL without a trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_CLUB_URL', 'https://zai-expe.qwilon.com/')
    expect(clubUrl()).toBe('https://zai-expe.qwilon.com')
  })
  it('falls back to the live club', () => {
    vi.stubEnv('NEXT_PUBLIC_CLUB_URL', '')
    expect(clubUrl()).toBe('https://zai.onchainlabs.ch')
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

```powershell
cd apps/main; npx vitest run tests/club.test.ts; cd ../..
```
Expected: FAIL — cannot resolve `@/lib/club`.

- [ ] **Step 3: Implement**

Create `apps/main/src/lib/club.ts`:
```ts
/** The Experience Club's address. Read literally so Next inlines it at build time. */
export function clubUrl(): string {
  return (process.env.NEXT_PUBLIC_CLUB_URL || 'https://zai.onchainlabs.ch').replace(/\/+$/, '')
}
```

`apps/main/src/components/site/Nav.tsx`: add `import { clubUrl } from '@/lib/club'` with the other `@/lib` imports and change line 23 to:
```ts
  href: clubUrl(),
```

`apps/main/src/components/account/AccountPanel.tsx`: add `import { clubUrl as clubAddress } from '@/lib/club'` with the other `@/lib` imports and change line 9 to:
```ts
const clubUrl = clubAddress()
```

`apps/main/src/lib/checkout.ts`, in `BuyerOrder` add after `shipping: number`:
```ts
  /** Orders from CHF 500 ship with a physical Experience Card. */
  includesCard: boolean
```

`apps/main/src/app/checkout/done/DoneView.tsx`: add `import { clubUrl } from '@/lib/club'` after the `@/lib/checkout` import. In `Paid`, after the closing `</div>` of `co-done__grid` and before the outer closing `</div>`, add:
```tsx
      <section className="co-club" aria-labelledby="co-done-club">
        <h2 id="co-done-club" className="eyebrow co-h2">zai Experience Club</h2>
        {order.includesCard && (
          <p className="co-msg">Your zai Experience Card is in the parcel. Activate it in the Experience Club when it arrives.</p>
        )}
        <p className="co-msg">Members&rsquo; deals, events and rewards.</p>
        <a href={clubUrl()} className="btn">Discover the Experience Club</a>
      </section>
```

`apps/main/src/app/checkout/checkout.css`: after the `.co-addr address { … }` rule add:
```css
.co-club { margin-top: 56px; display: flex; flex-direction: column; align-items: flex-start; gap: 16px; max-width: 56ch; }
.co-club .co-h2 { margin: 0; }
```

- [ ] **Step 4: Run the tests and the build**

```powershell
cd apps/main; npx vitest run; npx next build; cd ../..
```
Expected: all tests PASS; build succeeds with no type errors.

- [ ] **Step 5: Commit**

```powershell
git add apps/main/src/lib/club.ts apps/main/tests/club.test.ts apps/main/src/lib/checkout.ts apps/main/src/app/checkout/done/DoneView.tsx apps/main/src/app/checkout/checkout.css apps/main/src/components/site/Nav.tsx apps/main/src/components/account/AccountPanel.tsx
git commit -m "Point main-site buyers to the Experience Club and show the card"
```

---

### Task 4: Admin — Experience Card badge on orders

**Files:**
- Modify: `apps/admin/src/sections/main/shopApi.ts:181-189` (`ShopOrder`)
- Modify: `apps/admin/src/sections/main/OrdersPage.tsx:124`
- Modify: `apps/admin/src/i18n/{cs,de,en,fr,zh}.json` (after `"stockConflict"` in `adminStore.shop.orders`, line ~571)

**Interfaces:**
- Consumes: admin order list rows carry `includesCard: boolean` (Task 1).
- Produces: nothing used later.

- [ ] **Step 1: Add the strings** (the i18n test is the failing check for missing keys once the page uses them)

In each locale, insert directly after the `"stockConflict": …,` line of `adminStore.shop.orders`:
- `en.json`: `"experienceCard": "Experience Card in parcel",`
- `de.json`: `"experienceCard": "Experience Card ins Paket",`
- `fr.json`: `"experienceCard": "Carte Experience dans le colis",`
- `cs.json`: `"experienceCard": "Experience Card do balíku",`
- `zh.json`: `"experienceCard": "包裹内附 Experience Card",`

- [ ] **Step 2: Type and badge**

`shopApi.ts`, in `ShopOrder` change the line
```ts
  stockConflict: boolean; paymentIntentId: string | null;
```
to
```ts
  stockConflict: boolean; includesCard: boolean; paymentIntentId: string | null;
```

`OrdersPage.tsx`, after the `stockConflict` badge line (124) add:
```tsx
                {o.includesCard && <Badge tone="accent">{t('adminStore.shop.orders.experienceCard')}</Badge>}
```

- [ ] **Step 3: Run the tests and the build**

```powershell
cd apps/admin; npx vitest run; node node_modules/typescript/bin/tsc --noEmit -p .; npx vite build; cd ../..
```
Expected: all tests PASS (incl. `i18n.test.ts` locale parity); no type errors; build succeeds.

- [ ] **Step 4: Commit**

```powershell
git add apps/admin/src/sections/main/shopApi.ts apps/admin/src/sections/main/OrdersPage.tsx apps/admin/src/i18n
git commit -m "Show the Experience Card on admin orders from CHF 500"
```

---

## After the tasks (controller)

- Full root suite with the test DB: `npx vitest run` → all pass.
- Push `shop-backend`; Dokploy redeploys zai-club, zai-main and zai-admin.
- Payment tests are not allowed yet (owner), so the live check is limited to: admin Orders loads, done page for an existing order still renders. The ≥ CHF 500 path is covered by the tests until the payment test.
