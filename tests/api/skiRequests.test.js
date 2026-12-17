import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { testDatabaseUrl } from './testDb.js';

const mail = vi.hoisted(() => ({ notifyOrder: vi.fn(), notifyMember: vi.fn() }));
vi.mock('../../api/_lib/mailer.js', async (orig) => ({ ...(await orig()), ...mail }));
vi.mock('../../api/_lib/shopPayments.js', () => ({ stripePayments: { create: vi.fn(), status: vi.fn(), cancel: vi.fn() } }));

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-ski-request-tests-0123456789abcdef0123456789ab';
let handler; let getPool; let createProduct; let createVariant; let validateSkiRequest;
const admin = () => jwt.sign({ userId: 'test-ski-admin' }, SECRET);
const member = () => jwt.sign({ userId: 'test-ski-member' }, SECRET);

function call(method, path, { token, body, headers: extra } = {}) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      setHeader() {},
      status(code) { this.statusCode = code; return this; },
      json(payload) { resolve({ status: this.statusCode, body: payload }); return this; },
      end() { resolve({ status: this.statusCode }); return this; },
    };
    const req = {
      method, url: path, query: {},
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra },
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

const good = (over = {}) => ({ name: 'Ria Test', email: 'Ria@Example.ch', phone: '+41 79 111 22 33', ski: 'titan', ...over });
const TABLES = ['ski_requests', 'shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products'];

describe('validateSkiRequest', () => {
  beforeAll(async () => { ({ validateSkiRequest } = await import('../../api/_lib/skiRequests.js')); });

  it('cleans a good request', () => {
    expect(validateSkiRequest(good({ name: '  Ria Test ' }))).toEqual({
      ok: true, value: { name: 'Ria Test', email: 'ria@example.ch', phone: '+41 79 111 22 33', ski: 'titan' },
    });
  });

  it('names every bad field', () => {
    const r = validateSkiRequest({ name: '', email: 'nope', phone: 'call me', ski: 'Bad Slug' });
    expect(r.ok).toBe(false);
    expect(r.fields.sort()).toEqual(['email', 'name', 'phone', 'ski']);
    expect(validateSkiRequest(null).fields.sort()).toEqual(['email', 'name', 'phone', 'ski']);
    expect(validateSkiRequest(good({ name: 'n'.repeat(121) })).fields).toEqual(['name']);
    expect(validateSkiRequest(good({ phone: '12' })).fields).toEqual(['phone']);
  });
});

describe.skipIf(!url)('ski requests', () => {
  let ski;
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    ({ default: handler } = await import('../../api/shop/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    ({ createProduct, createVariant } = await import('../../api/_lib/shop.js'));
    await call('GET', '/api/shop/products');   // runs initDB()
  }, 60_000);
  beforeEach(async () => {
    const db = getPool();
    for (const t of TABLES) await db.query(`DELETE FROM ${t}`);
    await db.query(`INSERT INTO user_roles (user_id, role) VALUES ('test-ski-admin','admin') ON CONFLICT (user_id) DO UPDATE SET role='admin'`);
    ski = await createProduct(db, { slug: 'titan', grp: 'ski', name: 'zai Titan', status: 'live', priceChf: 2000 });
    await createProduct(db, { slug: 'draft-ski', grp: 'ski', name: 'Draft', status: 'draft', priceChf: 1 });
    await createProduct(db, { slug: 'helmet', grp: 'acc', name: 'Helmet', status: 'live', priceChf: 300 });
    mail.notifyOrder.mockReset().mockResolvedValue(true);
    mail.notifyMember.mockReset().mockResolvedValue(true);
  });
  afterAll(async () => {
    if (!getPool) return;
    const db = getPool();
    for (const t of TABLES) await db.query(`DELETE FROM ${t}`);
    await db.query(`DELETE FROM user_roles WHERE user_id = 'test-ski-admin'`);
    await db.end();
  });

  const send = (body, opts = {}) => call('POST', '/api/shop/ski-requests', { body, ...opts });

  it('stores a request, mails the team and the customer', async () => {
    const r = await send(good());
    expect(r.status).toBe(200);
    expect(r.body.data.id).toBeTruthy();
    const row = (await getPool().query('SELECT * FROM ski_requests')).rows[0];
    expect(row).toMatchObject({ name: 'Ria Test', email: 'ria@example.ch', phone: '+41 79 111 22 33', product_id: ski.id, product_name: 'zai Titan', handled_at: null });
    expect(mail.notifyOrder).toHaveBeenCalledTimes(1);
    const team = mail.notifyOrder.mock.calls[0][0];
    expect(team.subject).toContain('zai Titan');
    expect(team.rows).toEqual(expect.arrayContaining([['Name', 'Ria Test'], ['E-mail', 'ria@example.ch'], ['Phone', '+41 79 111 22 33'], ['Ski', 'zai Titan']]));
    expect(mail.notifyMember).toHaveBeenCalledWith(expect.objectContaining({ to: 'ria@example.ch' }));
  });

  it('keeps the request when the mail fails', async () => {
    mail.notifyOrder.mockResolvedValue(false);
    mail.notifyMember.mockRejectedValue(new Error('down'));
    expect((await send(good())).status).toBe(200);
    expect((await getPool().query('SELECT COUNT(*)::int AS n FROM ski_requests')).rows[0].n).toBe(1);
  });

  it('refuses bad fields, and skis that are not live or not skis', async () => {
    const bad = await send(good({ email: 'x' }));
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ error: 'invalid_request', fields: ['email'] });
    for (const s of ['draft-ski', 'helmet', 'missing']) {
      const r = await send(good({ ski: s }));
      expect(r.status).toBe(400);
      expect(r.body).toMatchObject({ error: 'invalid_request', fields: ['ski'] });
    }
    expect((await getPool().query('SELECT COUNT(*)::int AS n FROM ski_requests')).rows[0].n).toBe(0);
    expect(mail.notifyOrder).not.toHaveBeenCalled();
  });

  it('accepts requests only from the main site when MAIN_REVALIDATE_SECRET is set', async () => {
    process.env.MAIN_REVALIDATE_SECRET = 'main-site-shared-secret';
    try {
      expect((await send(good())).status).toBe(403);
      expect((await send(good(), { headers: { 'x-main-site-secret': 'main-site-shared-secret' } })).status).toBe(200);
    } finally {
      delete process.env.MAIN_REVALIDATE_SECRET;
    }
  });

  it('lists requests newest first to admins only and marks them handled', async () => {
    await send(good({ name: 'First' }));
    await send(good({ name: 'Second' }));
    expect((await call('GET', '/api/shop/admin/ski-requests')).status).toBe(401);
    expect((await call('GET', '/api/shop/admin/ski-requests', { token: member() })).status).toBe(403);
    const list = await call('GET', '/api/shop/admin/ski-requests', { token: admin() });
    expect(list.status).toBe(200);
    expect(list.body.data.map(r => r.name)).toEqual(['Second', 'First']);
    expect(list.body.data[0]).toMatchObject({ email: 'ria@example.ch', phone: '+41 79 111 22 33', productName: 'zai Titan', productSlug: 'titan', handledAt: null });
    const id = list.body.data[0].id;
    const done = await call('PUT', `/api/shop/admin/ski-requests/${id}`, { token: admin(), body: { handled: true } });
    expect(done.status).toBe(200);
    expect(done.body.data.handledAt).toBeTruthy();
    const undo = await call('PUT', `/api/shop/admin/ski-requests/${id}`, { token: admin(), body: { handled: false } });
    expect(undo.body.data.handledAt).toBeNull();
    expect((await call('PUT', '/api/shop/admin/ski-requests/missing', { token: admin(), body: { handled: true } })).status).toBe(404);
    expect((await call('PUT', `/api/shop/admin/ski-requests/${id}`, { token: admin(), body: { handled: 'yes' } })).status).toBe(400);
  });

  it('refuses skis at checkout so they cannot be bought online', async () => {
    const v = await createVariant(getPool(), ski.id, { sku: 'TITAN-170', label: '170 cm', lengthCm: 170 });
    await getPool().query('UPDATE shop_variants SET stock = 3 WHERE id = $1', [v.id]);
    const contact = { email: 'r@example.ch', firstName: 'Ria', familyName: 'Test', street: 'Gasse 2', postcode: '6000', city: 'Luzern', phone: '079 111' };
    const r = await call('POST', '/api/shop/checkout', { body: { lines: [{ variantId: v.id, qty: 1 }], contact } });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ error: 'ski_not_sold', variantIds: [v.id] });
    expect((await getPool().query('SELECT stock FROM shop_variants WHERE id = $1', [v.id])).rows[0].stock).toBe(3);
    expect((await getPool().query('SELECT COUNT(*)::int AS n FROM shop_orders')).rows[0].n).toBe(0);
  });
});
