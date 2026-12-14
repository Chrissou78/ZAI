import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import { getPool, initDB } from '../../api/db.js';
import { createProduct, createVariant } from '../../api/_lib/shop.js';
import {
  validateCheckoutInput, createPendingOrder, attachPayment, releaseOrder, fulfilShopOrder,
  getOrder, getOrderForBuyer, buyerView, listStalePending, adminListOrders, setOrderShipped,
  countOrdersToShip, MAX_PENDING_PER_EMAIL, includesCard, EXPERIENCE_CARD_MIN_CHF,
} from '../../api/_lib/shopOrders.js';

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

const contact = (over = {}) => ({
  email: 'Buyer@Example.ch', firstName: 'Anna', familyName: 'Muster', street: 'Bahnhofstrasse 1',
  postcode: '8001', city: 'Zürich', phone: '+41 79 000 00 00', ...over,
});

describe('validateCheckoutInput', () => {
  const good = () => ({ lines: [{ variantId: 'v-1', qty: 2 }], contact: contact() });
  it('accepts a valid body, lowercases the email and merges duplicate lines', () => {
    const r = validateCheckoutInput({ ...good(), lines: [{ variantId: 'v-1', qty: 2 }, { variantId: 'v-1', qty: 8 }] });
    expect(r.ok).toBe(true);
    expect(r.value.contact.email).toBe('buyer@example.ch');
    expect(r.value.lines).toEqual([{ variantId: 'v-1', qty: 9 }]);
  });
  it.each([
    [{ lines: [] }], [{ lines: 'x' }], [{ lines: [{ variantId: 'bad id', qty: 1 }] }],
    [{ lines: [{ variantId: 'v', qty: 0 }] }], [{ lines: [{ variantId: 'v', qty: 10 }] }],
    [{ lines: [{ variantId: 'v', qty: 1.5 }] }], [{ lines: Array.from({ length: 21 }, (_, i) => ({ variantId: `v${i}`, qty: 1 })) }],
  ])('rejects lines %j', (over) => {
    expect(validateCheckoutInput({ ...good(), ...over })).toEqual({ ok: false, error: 'invalid_lines' });
  });
  it('names every bad contact field', () => {
    const r = validateCheckoutInput({ ...good(), contact: contact({ email: 'nope', postcode: '80011', city: '', phone: 'x'.repeat(41) }) });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_contact');
    expect(r.fields.sort()).toEqual(['city', 'email', 'phone', 'postcode']);
  });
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
  it('rejects a missing contact', () => {
    expect(validateCheckoutInput({ lines: good().lines }).fields.length).toBe(7);
  });
});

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

describe.skipIf(!url)('order data layer', () => {
  let db;
  beforeAll(async () => { await initDB(); db = getPool(); }, 60_000);
  beforeEach(async () => {
    await db.query('DELETE FROM shop_order_lines');
    await db.query('DELETE FROM shop_orders');
    await db.query('DELETE FROM shop_stock_moves');
    await db.query('DELETE FROM shop_variants');
    await db.query('DELETE FROM shop_products');
  });
  afterAll(async () => {
    if (!db) return;
    // Leave no orders behind: other DB test files delete variants and products.
    await db.query('DELETE FROM shop_order_lines');
    await db.query('DELETE FROM shop_orders');
    await db.end();
  });

  /** A live product with variants; stock is set directly (fixture only). */
  async function variant({ stock = 5, price = null, productPrice = 100, status = 'live', active = true, slug = 'p' } = {}) {
    const p = await createProduct(db, { slug, grp: 'ski', name: `Product ${slug}`, status, priceChf: productPrice });
    const v = await createVariant(db, p.id, { sku: `SKU-${slug}`.toUpperCase(), label: '165 cm', lengthCm: 165, priceChf: price, active });
    await db.query('UPDATE shop_variants SET stock = $2 WHERE id = $1', [v.id, stock]);
    return v;
  }
  const stockOf = async (id) => (await db.query('SELECT stock FROM shop_variants WHERE id = $1', [id])).rows[0].stock;
  const order = (lines, over = {}) => createPendingOrder(db, { lines, contact: { ...contact(), email: 'buyer@example.ch', ...over }, userId: null });

  it('creates a pending order priced from the database and reserves stock with moves', async () => {
    const a = await variant({ stock: 3, price: 250, slug: 'a' });
    const b = await variant({ stock: 1, productPrice: 99.5, slug: 'b' });
    const r = await order([{ variantId: a.id, qty: 2 }, { variantId: b.id, qty: 1 }]);
    expect(r.status).toBe('ok');
    expect(r.order.orderRef).toMatch(/^ZAI-M\d{4,}$/);
    expect(r.order.token).toMatch(/^[0-9a-f]{64}$/);
    expect(r.order.total).toBe(599.5);
    expect(await stockOf(a.id)).toBe(1);
    expect(await stockOf(b.id)).toBe(0);
    const moves = (await db.query('SELECT delta, reason, order_id FROM shop_stock_moves ORDER BY delta')).rows;
    expect(moves).toEqual([
      { delta: -2, reason: `Order ${r.order.orderRef} reserved`, order_id: r.order.id },
      { delta: -1, reason: `Order ${r.order.orderRef} reserved`, order_id: r.order.id },
    ]);
    const o = await getOrder(db, r.order.id);
    expect(o).toMatchObject({ status: 'pending', country: 'CH', subtotal: 599.5, shipping: 0, total: 599.5, fulfilmentStatus: 'to_process' });
    expect(o.lines.find(l => l.variantId === a.id)).toMatchObject({ sku: 'SKU-A', productName: 'Product a', label: '165 cm', unitPrice: 250, qty: 2 });
    expect(new Date(o.expiresAt).getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
  });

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

  it('reserves all lines or none', async () => {
    const a = await variant({ stock: 5, slug: 'a' });
    const b = await variant({ stock: 1, slug: 'b' });
    const r = await order([{ variantId: a.id, qty: 1 }, { variantId: b.id, qty: 2 }]);
    expect(r).toEqual({ status: 'unavailable', variantIds: [b.id] });
    expect(await stockOf(a.id)).toBe(5);
    expect((await db.query('SELECT COUNT(*)::int n FROM shop_orders')).rows[0].n).toBe(0);
  });

  it('refuses draft, soon, archived products, inactive and unknown variants', async () => {
    const d = await variant({ status: 'draft', slug: 'd' });
    const s = await variant({ status: 'soon', slug: 's' });
    const i = await variant({ active: false, slug: 'i' });
    const r = await order([{ variantId: d.id, qty: 1 }, { variantId: s.id, qty: 1 }, { variantId: i.id, qty: 1 }, { variantId: 'missing', qty: 1 }]);
    expect(r.status).toBe('unavailable');
    expect(r.variantIds.sort()).toEqual([d.id, s.id, i.id, 'missing'].sort());
  });

  it('gives the last unit to exactly one of two simultaneous checkouts', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const [x, y] = await Promise.all([
      order([{ variantId: a.id, qty: 1 }], { email: 'x@example.ch' }),
      order([{ variantId: a.id, qty: 1 }], { email: 'y@example.ch' }),
    ]);
    expect([x.status, y.status].sort()).toEqual(['ok', 'unavailable']);
    expect(await stockOf(a.id)).toBe(0);
  });

  it(`allows at most ${MAX_PENDING_PER_EMAIL} pending orders per email`, async () => {
    const a = await variant({ stock: 9, slug: 'a' });
    for (let k = 0; k < MAX_PENDING_PER_EMAIL; k++) expect((await order([{ variantId: a.id, qty: 1 }])).status).toBe('ok');
    expect(await order([{ variantId: a.id, qty: 1 }])).toEqual({ status: 'too_many_pending' });
    expect(await stockOf(a.id)).toBe(9 - MAX_PENDING_PER_EMAIL);
  });

  it('refuses a total below CHF 1 (Stripe cannot charge it)', async () => {
    const a = await variant({ stock: 2, productPrice: 0, slug: 'a' });
    expect(await order([{ variantId: a.id, qty: 1 }])).toEqual({ status: 'invalid_total' });
    expect(await stockOf(a.id)).toBe(2);
  });

  it('releases a pending order once, giving stock back with moves', async () => {
    const a = await variant({ stock: 2, slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 2 }]);
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(true);
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(false);
    expect(await stockOf(a.id)).toBe(2);
    expect((await getOrder(db, r.order.id)).status).toBe('expired');
    const back = (await db.query(`SELECT reason FROM shop_stock_moves WHERE delta > 0`)).rows;
    expect(back).toEqual([{ reason: `Order ${r.order.orderRef} released (expired)` }]);
  });

  it('fulfils once; a second call is a no-op', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 1 }]);
    expect(await fulfilShopOrder(db, r.order.id, 'pi_1')).toEqual({ status: 'paid', conflict: false });
    expect(await fulfilShopOrder(db, r.order.id, 'pi_1')).toEqual({ status: 'already' });
    expect(await fulfilShopOrder(db, 'nope', 'pi_1')).toEqual({ status: 'not_found' });
    const o = await getOrder(db, r.order.id);
    expect(o).toMatchObject({ status: 'paid', paymentIntentId: 'pi_1', stockConflict: false });
    expect(o.paidAt).not.toBeNull();
    expect(await releaseOrder(db, r.order.id, 'expired')).toBe(false);   // paid orders keep their stock
  });

  it('re-reserves an expired order that was paid, or flags a conflict when the stock is gone', async () => {
    const a = await variant({ stock: 1, slug: 'a' });
    const first = await order([{ variantId: a.id, qty: 1 }]);
    await releaseOrder(db, first.order.id, 'expired');
    expect(await fulfilShopOrder(db, first.order.id, 'pi_a')).toEqual({ status: 'paid', conflict: false });
    expect(await stockOf(a.id)).toBe(0);

    const b = await variant({ stock: 1, slug: 'b' });
    const second = await order([{ variantId: b.id, qty: 1 }]);
    await releaseOrder(db, second.order.id, 'expired');
    await order([{ variantId: b.id, qty: 1 }], { email: 'other@example.ch' });   // someone else takes it
    expect(await fulfilShopOrder(db, second.order.id, 'pi_b')).toEqual({ status: 'paid', conflict: true });
    expect(await stockOf(b.id)).toBe(0);
    expect((await getOrder(db, second.order.id)).stockConflict).toBe(true);
  });

  it('opens an order for its buyer only with the right token', async () => {
    const a = await variant({ slug: 'a' });
    const r = await order([{ variantId: a.id, qty: 1 }]);
    expect((await getOrderForBuyer(db, r.order.id, r.order.token)).id).toBe(r.order.id);
    expect(await getOrderForBuyer(db, r.order.id, 'f'.repeat(64))).toBeNull();
    expect(await getOrderForBuyer(db, r.order.id, 'short')).toBeNull();
    expect(await getOrderForBuyer(db, 'missing', r.order.token)).toBeNull();
    const view = buyerView(await getOrder(db, r.order.id));
    expect(view).not.toHaveProperty('token');
    expect(view).not.toHaveProperty('paymentIntentId');
    expect(view.contact).toEqual({ firstName: 'Anna', familyName: 'Muster', street: 'Bahnhofstrasse 1', postcode: '8001', city: 'Zürich', email: 'buyer@example.ch', country: 'CH' });
  });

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

  it('lists stale pending orders, admin filters, shipping and the to-ship count', async () => {
    const a = await variant({ stock: 9, slug: 'a' });
    const p1 = await order([{ variantId: a.id, qty: 1 }]);
    const p2 = await order([{ variantId: a.id, qty: 1 }], { email: 'z@example.ch' });
    await attachPayment(db, p2.order.id, 'pi_2');
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [p2.order.id]);
    expect(await listStalePending(db)).toEqual([{ id: p2.order.id, paymentIntentId: 'pi_2' }]);

    expect(await setOrderShipped(db, p1.order.id, true)).toEqual({ status: 'not_paid' });
    await fulfilShopOrder(db, p1.order.id, 'pi_1');
    expect(await countOrdersToShip(db)).toBe(1);
    expect((await adminListOrders(db, { filter: 'to_ship' })).map(o => o.id)).toEqual([p1.order.id]);
    const s = await setOrderShipped(db, p1.order.id, true);
    expect(s.status).toBe('ok');
    expect(s.order.fulfilmentStatus).toBe('shipped');
    expect(await countOrdersToShip(db)).toBe(0);
    expect((await adminListOrders(db, { filter: 'shipped' })).map(o => o.id)).toEqual([p1.order.id]);
    expect((await adminListOrders(db, { filter: 'pending' })).map(o => o.id)).toEqual([p2.order.id]);
    expect((await adminListOrders(db, {})).length).toBe(2);
    expect((await setOrderShipped(db, p1.order.id, false)).order.fulfilmentStatus).toBe('to_process');
    expect(await setOrderShipped(db, 'missing', true)).toEqual({ status: 'not_found' });
  });
});
