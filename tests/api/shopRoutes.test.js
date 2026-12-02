import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import jwt from 'jsonwebtoken';

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-shop-route-tests-0123456789abcdef0123456789abcd';
let handler;
let getPool;
let setSchemaFlagsForTests;

const member = () => jwt.sign({ userId: 'test-shop-member' }, SECRET);
const admin = () => jwt.sign({ userId: 'test-shop-admin' }, SECRET);

function call(method, path, { token, body } = {}) {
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
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

const product = (over = {}) => ({
  slug: 'route-ski', grp: 'ski', family: 'stone', name: 'Route Ski', status: 'live', priceChf: 1200, ...over,
});
const A = () => ({ token: admin() });

describe.skipIf(!url)('shop routes', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    ({ default: handler } = await import('../../api/shop/[...path].js'));
    ({ getPool, setSchemaFlagsForTests } = await import('../../api/db.js'));
    await call('GET', '/api/shop/products');   // runs initDB()
  }, 60_000);
  beforeEach(async () => {
    delete process.env.MAIN_SITE_URL;
    delete process.env.MAIN_REVALIDATE_SECRET;
    await getPool().query('DELETE FROM shop_order_lines');
    await getPool().query('DELETE FROM shop_orders');
    await getPool().query('DELETE FROM shop_stock_moves');
    await getPool().query('DELETE FROM shop_variants');
    await getPool().query('DELETE FROM shop_products');
    await getPool().query(
      `INSERT INTO user_roles (user_id, role) VALUES ('test-shop-admin', 'admin')
       ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`);
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    if (!getPool) return;
    await getPool().query(`DELETE FROM user_roles WHERE user_id = 'test-shop-admin'`);
    await getPool().end();
  });

  async function seed() {
    const p = (await call('POST', '/api/shop/admin/products', { ...A(), body: product() })).body.data;
    const v = (await call('POST', `/api/shop/admin/products/${p.id}/variants`,
      { ...A(), body: { sku: 'ROUTE-165', label: '165 cm', lengthCm: 165 } })).body.data;
    return { p, v };
  }

  it('lists public products without a token, cached, never exposing stock', async () => {
    const { v } = await seed();
    await call('POST', `/api/shop/admin/variants/${v.id}/stock`, { ...A(), body: { delta: 5, reason: 'in' } });
    await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'hidden', status: 'draft' }) });
    const r = await call('GET', '/api/shop/products?grp=ski');
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('public, max-age=30');
    expect(r.body.success).toBe(true);
    expect(r.body.data.map(p => p.slug)).toEqual(['route-ski']);
    expect(r.body.data[0].variants[0]).toMatchObject({ sku: 'ROUTE-165', inStock: true });
    expect(JSON.stringify(r.body)).not.toMatch(/"stock"/);
  });

  it('serves a live product by slug and 404s draft, soon and unknown', async () => {
    await seed();
    await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'd', status: 'draft' }) });
    await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 's', status: 'soon' }) });
    expect((await call('GET', '/api/shop/products/route-ski')).body.data.slug).toBe('route-ski');
    for (const s of ['d', 's', 'nope']) {
      const r = await call('GET', `/api/shop/products/${s}`);
      expect(r.status).toBe(404);
      expect(r.body).toEqual({ success: false, error: 'not_found' });
    }
  });

  it('serves main-site events and journal, 404 for an unknown story', async () => {
    const ev = await call('GET', '/api/shop/events');
    expect(ev.status).toBe(200);
    expect(ev.body.data).toHaveProperty('upcoming');
    expect(ev.body.data).toHaveProperty('past');
    const j = await call('GET', '/api/shop/journal');
    expect(j.status).toBe(200);
    expect(Array.isArray(j.body.data)).toBe(true);
    expect((await call('GET', '/api/shop/journal/no-such-story')).status).toBe(404);
  });

  it('400s a malformed percent escape in the path', async () => {
    const r = await call('GET', '/api/shop/products/%E0%A4%A');
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ success: false, error: 'invalid_path' });
  });

  it('404s an unknown route', async () => {
    expect((await call('GET', '/api/shop/nothing')).status).toBe(404);
  });

  it('answers 503 shop_unavailable when initDB could not create the shop tables', async () => {
    setSchemaFlagsForTests({ shop: false });
    try {
      const r = await call('GET', '/api/shop/products');
      expect(r.status).toBe(503);
      expect(r.body).toEqual({ success: false, error: 'shop_unavailable' });
      expect((await call('GET', '/api/shop/admin/products', A())).status).toBe(503);
    } finally {
      setSchemaFlagsForTests({ shop: true });
    }
    expect((await call('GET', '/api/shop/products')).status).toBe(200);
  });

  it('serves empty events and journal when the main-site columns are missing', async () => {
    setSchemaFlagsForTests({ media: false, events: false });
    try {
      expect((await call('GET', '/api/shop/events')).body.data).toEqual({ upcoming: [], past: [] });
      expect((await call('GET', '/api/shop/journal')).body.data).toEqual([]);
      expect((await call('GET', '/api/shop/journal/any-story')).status).toBe(404);
    } finally {
      setSchemaFlagsForTests({ media: true, events: true });
    }
  });

  it('refuses admin routes without a token (401) or as a non-admin (403)', async () => {
    expect((await call('GET', '/api/shop/admin/products')).status).toBe(401);
    expect((await call('GET', '/api/shop/admin/products', { token: member() })).status).toBe(403);
    expect((await call('POST', '/api/shop/admin/products', { token: member(), body: product() })).status).toBe(403);
  });

  it('creates, reads, updates, reorders and archives a product', async () => {
    const created = await call('POST', '/api/shop/admin/products', { ...A(), body: product() });
    expect(created.status).toBe(200);
    const id = created.body.data.id;
    const other = (await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'second' }) })).body.data;

    const list = await call('GET', '/api/shop/admin/products', A());
    expect(list.body.data.map(p => p.slug).sort()).toEqual(['route-ski', 'second']);
    expect((await call('GET', `/api/shop/admin/products/${id}`, A())).body.data.slug).toBe('route-ski');
    expect((await call('GET', '/api/shop/admin/products/missing', A())).status).toBe(404);

    const upd = await call('PUT', `/api/shop/admin/products/${id}`, { ...A(), body: product({ name: 'Renamed' }) });
    expect(upd.body.data.name).toBe('Renamed');
    expect((await call('PUT', '/api/shop/admin/products/missing', { ...A(), body: product() })).status).toBe(404);
    expect((await call('PUT', `/api/shop/admin/products/${id}`, { ...A(), body: { slug: 'Bad Slug' } })).status).toBe(400);

    const ord = await call('PUT', '/api/shop/admin/products/order', { ...A(), body: { grp: 'ski', ids: [other.id, id] } });
    expect(ord.status).toBe(200);
    expect((await call('GET', '/api/shop/products?grp=ski')).body.data.map(p => p.id)).toEqual([other.id, id]);
    expect((await call('PUT', '/api/shop/admin/products/order', { ...A(), body: { grp: 'ski', ids: [id, id] } })).status).toBe(400);
    expect((await call('PUT', '/api/shop/admin/products/order', { ...A(), body: { grp: 'nope', ids: [] } })).status).toBe(400);

    expect((await call('DELETE', `/api/shop/admin/products/${id}`, A())).status).toBe(200);
    expect((await call('DELETE', `/api/shop/admin/products/${id}`, A())).status).toBe(404);
    expect((await call('GET', '/api/shop/products/route-ski')).status).toBe(404);
  });

  it('lists archived products only when the admin asks for them', async () => {
    const a = (await call('POST', '/api/shop/admin/products', { ...A(), body: product() })).body.data;
    const b = (await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'second' }) })).body.data;
    await call('DELETE', `/api/shop/admin/products/${b.id}`, A());
    expect((await call('GET', '/api/shop/admin/products', A())).body.data.map(p => p.id)).toEqual([a.id]);
    const all = await call('GET', '/api/shop/admin/products?includeArchived=1', A());
    expect(all.body.data.map(p => p.slug).sort()).toEqual(['route-ski', 'second']);
    expect(all.body.data.find(p => p.id === b.id).status).toBe('archived');
  });

  it('409s a duplicate slug and 400s an invalid body', async () => {
    await call('POST', '/api/shop/admin/products', { ...A(), body: product() });
    const dup = await call('POST', '/api/shop/admin/products', { ...A(), body: product() });
    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({ success: false, error: 'conflict' });
    const bad = await call('POST', '/api/shop/admin/products', { ...A(), body: { slug: 'x' } });
    expect(bad.status).toBe(400);
    expect(bad.body.success).toBe(false);
  });

  it('manages variants and stock with 400, 404, 409 and a moves history', async () => {
    const { p, v } = await seed();
    const dup = await call('POST', `/api/shop/admin/products/${p.id}/variants`,
      { ...A(), body: { sku: 'ROUTE-165', label: 'x' } });
    expect(dup.status).toBe(409);
    expect((await call('POST', `/api/shop/admin/products/${p.id}/variants`, { ...A(), body: { sku: 'a' } })).status).toBe(400);
    expect((await call('POST', '/api/shop/admin/products/missing/variants',
      { ...A(), body: { sku: 'ROUTE-170', label: '170' } })).status).toBe(404);

    const upd = await call('PUT', `/api/shop/admin/variants/${v.id}`,
      { ...A(), body: { sku: 'ROUTE-165', label: '165 cm', lengthCm: 165, priceChf: 999 } });
    expect(upd.status).toBe(200);
    expect(upd.body.data.priceChf).toBe(999);
    expect((await call('PUT', '/api/shop/admin/variants/missing', { ...A(), body: { sku: 'ROUTE-165', label: 'l' } })).status).toBe(404);

    const ok = await call('POST', `/api/shop/admin/variants/${v.id}/stock`, { ...A(), body: { delta: 3, reason: 'delivery' } });
    expect(ok.status).toBe(200);
    expect(ok.body.data.stock).toBe(3);
    expect((await call('POST', `/api/shop/admin/variants/${v.id}/stock`, { ...A(), body: { delta: -4, reason: 'x' } })).status).toBe(409);
    expect((await call('POST', `/api/shop/admin/variants/${v.id}/stock`, { ...A(), body: { delta: 0, reason: 'x' } })).status).toBe(400);
    expect((await call('POST', '/api/shop/admin/variants/missing/stock', { ...A(), body: { delta: 1, reason: 'x' } })).status).toBe(404);

    const moves = await call('GET', `/api/shop/admin/variants/${v.id}/moves`, A());
    expect(moves.status).toBe(200);
    expect(moves.body.data).toHaveLength(1);
    expect(moves.body.data[0]).toMatchObject({ delta: 3, reason: 'delivery', adminId: 'test-shop-admin' });

    // Has history, so deleting only deactivates it.
    const del = await call('DELETE', `/api/shop/admin/variants/${v.id}`, A());
    expect(del.body.data).toEqual({ result: 'deactivated' });
    const fresh = (await call('POST', `/api/shop/admin/products/${p.id}/variants`,
      { ...A(), body: { sku: 'ROUTE-170', label: '170' } })).body.data;
    expect((await call('DELETE', `/api/shop/admin/variants/${fresh.id}`, A())).body.data).toEqual({ result: 'deleted' });
    expect((await call('DELETE', `/api/shop/admin/variants/${fresh.id}`, A())).status).toBe(404);
  });

  it('notifies the main site after admin writes only when configured', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    await call('POST', '/api/shop/admin/products', { ...A(), body: product() });
    expect(fetchMock).not.toHaveBeenCalled();

    process.env.MAIN_SITE_URL = 'https://main.example.test';
    process.env.MAIN_REVALIDATE_SECRET = 'shh';
    await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'notified' }) });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [u, init] = fetchMock.mock.calls[0];
    expect(u).toBe('https://main.example.test/api/revalidate');
    expect(init.headers['x-revalidate-secret']).toBe('shh');
    expect(JSON.parse(init.body).tags).toEqual(['shop']);

    // A failing main site never fails the admin write or leaks a rejection.
    fetchMock.mockRejectedValue(new Error('down'));
    const r = await call('POST', '/api/shop/admin/products', { ...A(), body: product({ slug: 'down' }) });
    expect(r.status).toBe(200);
    // A refused write does not notify.
    fetchMock.mockClear();
    await call('POST', '/api/shop/admin/products', { ...A(), body: { slug: 'x' } });
    await new Promise(done => setTimeout(done, 50));
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
