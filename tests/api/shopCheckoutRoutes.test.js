import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { testDatabaseUrl } from './testDb.js';

const fake = vi.hoisted(() => ({
  create: vi.fn(), status: vi.fn(), cancel: vi.fn(),
}));
vi.mock('../../api/_lib/shopPayments.js', () => ({ stripePayments: fake }));
vi.mock('../../api/_lib/shopOrderMail.js', () => ({ sendShopOrderMails: vi.fn() }));

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-shop-checkout-routes-0123456789abcdef01234567';
let handler; let getPool;
const admin = () => jwt.sign({ userId: 'test-checkout-admin' }, SECRET);
const member = () => jwt.sign({ userId: 'test-checkout-member' }, SECRET);

function call(method, path, { token, body, headers: extra } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      status(code) { this.statusCode = code; return this; },
      json(payload) { resolve({ status: this.statusCode, body: payload, headers }); return this; },
      end() { resolve({ status: this.statusCode, headers }); return this; },
    };
    const req = {
      method, url: path, query: {},
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra },
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

const contact = { email: 'r@example.ch', firstName: 'Ria', familyName: 'Test', street: 'Gasse 2', postcode: '6000', city: 'Luzern', phone: '079 111' };

describe.skipIf(!url)('checkout routes', () => {
  let v;
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    ({ default: handler } = await import('../../api/shop/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    await call('GET', '/api/shop/products');
  }, 60_000);
  beforeEach(async () => {
    const db = getPool();
    for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
    await db.query(`INSERT INTO user_roles (user_id, role) VALUES ('test-checkout-admin','admin') ON CONFLICT (user_id) DO UPDATE SET role='admin'`);
    const { createProduct, createVariant } = await import('../../api/_lib/shop.js');
    const p = await createProduct(db, { slug: 'r', grp: 'acc', name: 'R', status: 'live', priceChf: 80 });
    v = await createVariant(db, p.id, { sku: 'R-1', label: '—' });
    await db.query('UPDATE shop_variants SET stock = 1 WHERE id = $1', [v.id]);
    fake.create.mockReset().mockImplementation(async (o) => ({ id: `pi_${o.orderRef}`, clientSecret: 'cs_test', stripeAccount: null }));
    fake.status.mockReset().mockResolvedValue('succeeded');
    fake.cancel.mockReset().mockResolvedValue('cancelled');
  });
  afterAll(async () => {
    if (!getPool) return;
    const db = getPool();
    // Test files share one DB: leave no order rows (or their stock moves) behind.
    for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
    await db.query(`DELETE FROM user_roles WHERE user_id = 'test-checkout-admin'`);
    await db.end();
  });
  const checkout = (opts = {}) => call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact }, ...opts });

  it('starts a checkout and never caches it', async () => {
    const r = await checkout();
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.data).toMatchObject({ subtotal: 80, shipping: 9, total: 89,clientSecret: 'cs_test', orderRef: expect.stringMatching(/^ZAI-M/) });
  });

  it('starts checkouts only for the main site when MAIN_REVALIDATE_SECRET is set', async () => {
    process.env.MAIN_REVALIDATE_SECRET = 'main-site-shared-secret';
    try {
      const none = await checkout();
      expect(none.status).toBe(403);
      expect(none.body).toEqual({ success: false, error: 'forbidden' });
      expect(none.headers['cache-control']).toBe('no-store');
      expect((await checkout({ headers: { 'x-main-site-secret': 'wrong' } })).status).toBe(403);
      expect((await checkout({ headers: { 'x-main-site-secret': '' } })).status).toBe(403);
      expect(fake.create).not.toHaveBeenCalled();
      expect((await getPool().query('SELECT COUNT(*)::int AS n FROM shop_orders')).rows[0].n).toBe(0);
      const ok = await checkout({ headers: { 'x-main-site-secret': 'main-site-shared-secret' } });
      expect(ok.status).toBe(200);
      // The buyer's own calls carry the order token instead.
      const c = await call('POST', `/api/shop/orders/${ok.body.data.orderId}/confirm`, { body: { token: ok.body.data.token } });
      expect(c.status).toBe(200);
    } finally {
      delete process.env.MAIN_REVALIDATE_SECRET;
    }
  });

  it('links a signed-in member and ignores a bad token', async () => {
    const a = await checkout({ token: member() });
    const b = await call('POST', '/api/shop/checkout', { token: 'garbage', body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: 'x@example.ch' } } });
    const rows = (await getPool().query('SELECT id, user_id FROM shop_orders')).rows;
    expect(rows.find(o => o.id === a.body.data.orderId).user_id).toBe('test-checkout-member');
    expect(b.status).toBe(409);   // only one unit: the second is refused, but as a guest, not 401
    expect(b.body.error).toBe('unavailable');
  });

  it('answers validation, stock and payment failures with codes', async () => {
    expect((await call('POST', '/api/shop/checkout', { body: { lines: [], contact } })).body.error).toBe('invalid_lines');
    const bad = await call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, postcode: 'x' } } });
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ error: 'invalid_contact', fields: ['postcode'] });
    const ru = await call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, country: 'RU' } } });
    expect(ru.status).toBe(400);
    expect(ru.body).toMatchObject({ error: 'invalid_contact', fields: ['country'] });
    fake.create.mockRejectedValueOnce(new Error('down'));
    expect((await checkout()).status).toBe(502);
    const ok = await checkout();
    expect(ok.status).toBe(200);
    const sold = await checkout({ body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: 'y@example.ch' } } });
    expect(sold.status).toBe(409);
    expect(sold.body.variantIds).toEqual([v.id]);
  });

  it('confirms and reads an order only with its token', async () => {
    const { orderId, token } = (await checkout()).body.data;
    expect((await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token: 'a'.repeat(64) } })).status).toBe(404);
    const c = await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token } });
    expect(c.status).toBe(200);
    expect(c.body.data.status).toBe('paid');
    const g = await call('GET', `/api/shop/orders/${orderId}?t=${token}`);
    expect(g.body.data.orderRef).toBe(c.body.data.orderRef);
    expect(g.headers['cache-control']).toBe('no-store');
    expect((await call('GET', `/api/shop/orders/${orderId}`)).status).toBe(404);
  });

  it('cancels an order with its token and gives the unit back for the next buyer', async () => {
    const { orderId, token } = (await checkout()).body.data;
    expect((await call('POST', `/api/shop/orders/${orderId}/cancel`, { body: { token: 'a'.repeat(64) } })).status).toBe(404);
    expect((await call('POST', '/api/shop/orders/nope/cancel', { body: { token } })).status).toBe(404);
    const c = await call('POST', `/api/shop/orders/${orderId}/cancel`, { body: { token } });
    expect(c.status).toBe(200);
    expect(c.headers['cache-control']).toBe('no-store');
    expect(c.body.data).toMatchObject({ id: orderId, status: 'cancelled' });
    expect(c.body.data).not.toHaveProperty('token');
    expect(fake.cancel).toHaveBeenCalledTimes(1);
    // The only unit is free again: a new checkout succeeds at once.
    expect((await checkout({ body: { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: 'z@example.ch' } } })).status).toBe(200);
  });

  it('lists orders for admins only, filters, and ships paid orders', async () => {
    const { orderId, token } = (await checkout()).body.data;
    expect((await call('GET', '/api/shop/admin/orders', { token: member() })).status).toBe(403);
    expect((await call('GET', '/api/shop/admin/orders?filter=bogus', { token: admin() })).status).toBe(400);
    expect((await call('POST', `/api/shop/admin/orders/${orderId}/ship`, { token: admin(), body: { shipped: true } })).status).toBe(409);
    await call('POST', `/api/shop/orders/${orderId}/confirm`, { body: { token } });
    const list = await call('GET', '/api/shop/admin/orders?filter=to_ship', { token: admin() });
    expect(list.body.data.map(o => o.id)).toEqual([orderId]);
    expect(list.body.data[0]).not.toHaveProperty('token');
    const s = await call('POST', `/api/shop/admin/orders/${orderId}/ship`, { token: admin(), body: { shipped: true } });
    expect(s.body.data.fulfilmentStatus).toBe('shipped');
    expect((await call('POST', '/api/shop/admin/orders/nope/ship', { token: admin(), body: { shipped: true } })).status).toBe(404);
  });
});

describe('store webhook wiring', () => {
  it('routes shop payments to onPaymentSucceeded before the deal branch', async () => {
    const src = (await import('node:fs')).readFileSync(new URL('../../api/store/[...path].js', import.meta.url), 'utf8');
    const shop = src.indexOf('metadata?.shopOrderId');
    const deal = src.indexOf("const { redemptionId, dealId, userId, pointsUsed } = pi.metadata");
    expect(shop).toBeGreaterThan(0);
    expect(shop).toBeLessThan(deal);
  });
  it('counts the shop as 0 in pending-count when its query fails, so the deal count still answers', async () => {
    const src = (await import('node:fs')).readFileSync(new URL('../../api/store/[...path].js', import.meta.url), 'utf8');
    expect(src).toMatch(/countOrdersToShip\(getPool\(\)\)\.catch\(e => \{[^}]*return 0; \}\)/);
  });
});
