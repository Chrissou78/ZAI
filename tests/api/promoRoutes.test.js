import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { zurichToday } from '../../api/_lib/promos.js';

const url = process.env.TEST_DATABASE_URL;
const SECRET = 'test-only-secret-for-promo-route-tests-0123456789abcdef0123456789';
let handler;
let getPool;

const member = () => jwt.sign({ userId: 'test-route-member' }, SECRET);
const admin = () => jwt.sign({ userId: 'test-route-admin' }, SECRET);

/** Drive the real store handler with a minimal req/res pair. */
function call(method, path, { token, body } = {}) {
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
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

describe.skipIf(!url)('promo routes', () => {
  const today = zurichToday();
  const live = { title: 'Route promo', message: 'Hello', startsOn: today, endsOn: today, points: 300, bannerUrl: '' };

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;   // middleware.js refuses to load without it
    ({ default: handler } = await import('../../api/store/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    await call('GET', '/api/store/promos/active', { token: member() });   // runs initDB()
    // isAdmin() (api/db.js) queries user_roles.wallet, which initDB never creates, so every
    // admin check would fail closed. Add the column to this disposable test database only.
    await getPool().query('ALTER TABLE user_roles ADD COLUMN IF NOT EXISTS wallet TEXT');
  }, 60_000);
  beforeEach(async () => {
    // Disposable test database: start from empty promo and ledger tables.
    await getPool().query('DELETE FROM points_ledger');
    await getPool().query('DELETE FROM promo_campaigns');
    await getPool().query(
      `INSERT INTO user_roles (user_id, role) VALUES ('test-route-admin', 'admin')
       ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`
    );
  });
  afterAll(async () => {
    if (!getPool) return;
    await getPool().query(`DELETE FROM user_roles WHERE user_id = 'test-route-admin'`);
    await getPool().end();
  });

  it('needs a signed-in member', async () => {
    expect((await call('GET', '/api/store/promos/active')).status).toBe(401);
  });

  it('lets a member see and claim a live promo once', async () => {
    const created = await call('POST', '/api/store/admin/promos', { token: admin(), body: live });
    expect(created.status).toBe(200);
    const id = created.body.data.id;

    const offer = await call('GET', '/api/store/promos/active', { token: member() });
    expect(offer.body).toEqual({ success: true, data: { id, ...live } });

    const first = await call('POST', `/api/store/promos/${id}/claim`, { token: member() });
    expect(first.body).toEqual({ success: true, data: { claimed: true, points: 300, balance: 300 } });
    const again = await call('POST', `/api/store/promos/${id}/claim`, { token: member() });
    expect(again.body).toEqual({ success: true, data: { claimed: false, points: 300, balance: 300 } });

    expect((await call('GET', '/api/store/promos/active', { token: member() })).body)
      .toEqual({ success: true, data: null });
  });

  it('answers 409 outside the window and 404 for an unknown promo', async () => {
    const ended = await call('POST', '/api/store/admin/promos', {
      token: admin(), body: { ...live, startsOn: '2020-01-01', endsOn: '2020-01-02' },
    });
    const r409 = await call('POST', `/api/store/promos/${ended.body.data.id}/claim`, { token: member() });
    expect(r409).toEqual({ status: 409, body: { success: false, error: 'not_live' } });
    const r404 = await call('POST', '/api/store/promos/no-such-promo/claim', { token: member() });
    expect(r404).toEqual({ status: 404, body: { success: false, error: 'not_found' } });
  });

  it('keeps the admin routes for admins', async () => {
    const r = await call('GET', '/api/store/admin/promos', { token: member() });
    expect(r.status).toBe(403);
  });

  it('validates, updates, lists, shows claims and removes for an admin', async () => {
    const bad = await call('POST', '/api/store/admin/promos', { token: admin(), body: { ...live, title: '' } });
    expect(bad).toEqual({ status: 400, body: { success: false, error: 'Title is required' } });

    const id = (await call('POST', '/api/store/admin/promos', { token: admin(), body: live })).body.data.id;
    const put = await call('PUT', `/api/store/admin/promos/${id}`, { token: admin(), body: { ...live, points: 400 } });
    expect(put.body.data.points).toBe(400);
    expect((await call('PUT', '/api/store/admin/promos/no-such-promo', { token: admin(), body: live })).status).toBe(404);

    await call('POST', `/api/store/promos/${id}/claim`, { token: member() });
    const list = await call('GET', '/api/store/admin/promos', { token: admin() });
    const row = list.body.data.promos.find(p => p.id === id);
    expect(row).toMatchObject({ status: 'live', claimCount: 1, pointsGiven: 400 });
    expect(typeof list.body.data.memberCount).toBe('number');

    const claims = await call('GET', `/api/store/admin/promos/${id}/claims`, { token: admin() });
    expect(claims.body.data).toHaveLength(1);
    expect(claims.body.data[0].points).toBe(400);

    expect((await call('DELETE', `/api/store/admin/promos/${id}`, { token: admin() })).body).toEqual({ success: true });
    expect((await call('DELETE', `/api/store/admin/promos/${id}`, { token: admin() })).status).toBe(404);
  });
});
