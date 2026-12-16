import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import jwt from 'jsonwebtoken';

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-admins-route-tests-0123456789abcdef0123456789ab';
let handler;
let getPool;
let resetCompanyMembersCacheForTests;

const OWNER = 'test-adm-owner';
const ADMIN = 'test-adm-admin';
const MEMBER = 'test-adm-member';
const NEWBIE = 'test-adm-newbie';
const token = (userId) => jwt.sign({ userId }, SECRET);

// What WalletTwo's members API answers, two members per page.
const W2_MEMBERS = [
  { userId: OWNER, user: { id: OWNER, name: 'Olga Owner', email: 'olga@test-adm.example', wallet: '0x01' } },
  { userId: ADMIN, user: { id: ADMIN, name: 'adam@test-adm.example', email: 'adam@test-adm.example', wallet: '0x02' } },
  { userId: MEMBER, user: { id: MEMBER, name: 'Mia Member', email: 'mia@test-adm.example', wallet: '0x03' } },
  { userId: NEWBIE, user: { id: NEWBIE, name: 'Nils Newbie', email: 'Nils@Test-Adm.example', wallet: '0x04' } },
];
let membersApiDown = false;
const fetchStub = vi.fn(async (input) => {
  const u = new URL(String(input));
  if (!u.pathname.endsWith('/members')) throw new Error(`unexpected fetch ${u}`);
  if (membersApiDown) return { ok: false, status: 503, json: async () => ({}) };
  const page = Number(u.searchParams.get('page') || 1);
  const members = W2_MEMBERS.slice((page - 1) * 2, page * 2);
  return { ok: true, status: 200, json: async () => ({ success: true, page, totalPages: 2, total: 4, members }) };
});

function call(method, path, { as, body } = {}) {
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
      headers: as ? { authorization: `Bearer ${token(as)}` } : {},
      body: method === 'GET' ? undefined : (body ?? {}),
    };
    handler(req, res).catch(reject);
  });
}

const roleOf = async (userId) =>
  (await getPool().query('SELECT role FROM user_roles WHERE user_id = $1', [userId])).rows[0]?.role ?? null;
const allowlisted = async (email) =>
  (await getPool().query('SELECT 1 FROM admin_emails WHERE lower(email) = lower($1)', [email])).rows.length > 0;

describe.skipIf(!url)('admins routes', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    process.env.WALLETTWO_API_KEY = 'test-key';
    vi.stubGlobal('fetch', fetchStub);
    ({ default: handler } = await import('../../api/admins/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    ({ resetCompanyMembersCacheForTests } = await import('../../api/_lib/companyMembers.js'));
    await call('GET', '/api/admins', { as: OWNER });   // runs initDB()
  }, 60_000);

  beforeEach(async () => {
    delete process.env.ZAI_ADMIN_EMAILS;
    membersApiDown = false;
    resetCompanyMembersCacheForTests();
    const pool = getPool();
    await pool.query(`DELETE FROM user_roles WHERE user_id LIKE 'test-adm-%'`);
    await pool.query(`DELETE FROM user_profiles WHERE user_id LIKE 'test-adm-%'`);
    await pool.query(`DELETE FROM admin_emails WHERE email ILIKE '%@test-adm.example'`);
    // A real owner may exist in the test database; the unique owner index allows only one.
    await pool.query(`UPDATE user_roles SET role = 'admin' WHERE role = 'owner'`);
    await pool.query(`INSERT INTO user_roles (user_id, role) VALUES ($1, 'owner'), ($2, 'admin')`, [OWNER, ADMIN]);
    await pool.query(
      `INSERT INTO user_profiles (user_id, given_name, family_name, email) VALUES ($1, 'Adam', 'Admin', 'adam@test-adm.example')`,
      [ADMIN]);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    if (!getPool) return;
    const pool = getPool();
    await pool.query(`DELETE FROM user_roles WHERE user_id LIKE 'test-adm-%'`);
    await pool.query(`DELETE FROM user_profiles WHERE user_id LIKE 'test-adm-%'`);
    await pool.query(`DELETE FROM admin_emails WHERE email ILIKE '%@test-adm.example'`);
    await pool.end();
  });

  const mine = (rows) => rows.filter((r) => String(r.userId).startsWith('test-adm-'));

  it('refuses a caller with no token and a plain member', async () => {
    expect((await call('GET', '/api/admins')).status).toBe(401);
    const r = await call('GET', '/api/admins', { as: MEMBER });
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ success: false, error: 'forbidden' });
  });

  it('lists the owner first, then admins, with names from the profile or WalletTwo', async () => {
    const r = await call('GET', '/api/admins', { as: OWNER });
    expect(r.status).toBe(200);
    expect(r.body.data.canRemove).toBe(true);
    expect(mine(r.body.data.admins)).toMatchObject([
      { userId: OWNER, role: 'owner', name: 'Olga Owner', email: 'olga@test-adm.example', you: true, fixed: false },
      { userId: ADMIN, role: 'admin', name: 'Adam Admin', email: 'adam@test-adm.example', you: false, fixed: false },
    ]);
  });

  it('lets an admin see the list and add admins, but not remove anyone', async () => {
    const list = await call('GET', '/api/admins', { as: ADMIN });
    expect(list.status).toBe(200);
    expect(list.body.data.canRemove).toBe(false);
    for (const r of [
      await call('DELETE', `/api/admins/${OWNER}`, { as: ADMIN }),
      await call('DELETE', `/api/admins/pending/${encodeURIComponent('x@test-adm.example')}`, { as: ADMIN }),
    ]) {
      expect(r.status).toBe(403);
      expect(r.body).toEqual({ success: false, error: 'owner_only' });
    }
    expect(await roleOf(OWNER)).toBe('owner');
    const offered = await call('GET', '/api/admins/candidates', { as: ADMIN });
    expect(offered.status).toBe(200);
    expect(offered.body.data.map((c) => c.userId)).toEqual([MEMBER, NEWBIE]);
    expect((await call('POST', '/api/admins', { as: ADMIN, body: { userId: NEWBIE } })).status).toBe(201);
    expect(await roleOf(NEWBIE)).toBe('admin');
  });

  it('lets a plain member neither see who could be added nor add anyone', async () => {
    for (const r of [
      await call('GET', '/api/admins/candidates', { as: MEMBER }),
      await call('POST', '/api/admins', { as: MEMBER, body: { userId: MEMBER } }),
    ]) {
      expect(r.status).toBe(403);
      expect(r.body.error).toBe('forbidden');
    }
    expect(await roleOf(MEMBER)).toBe(null);
  });

  it('offers every WalletTwo member who is not yet an admin, across pages', async () => {
    const r = await call('GET', '/api/admins/candidates', { as: OWNER });
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual([
      { userId: MEMBER, name: 'Mia Member', email: 'mia@test-adm.example' },
      { userId: NEWBIE, name: 'Nils Newbie', email: 'nils@test-adm.example' },
    ]);
  });

  it('makes a WalletTwo member an admin, and doing it twice changes nothing', async () => {
    const r = await call('POST', '/api/admins', { as: OWNER, body: { userId: NEWBIE } });
    expect(r.status).toBe(201);
    expect(r.body.data).toMatchObject({ userId: NEWBIE, role: 'admin', name: 'Nils Newbie' });
    expect(await roleOf(NEWBIE)).toBe('admin');
    const again = await call('POST', '/api/admins', { as: OWNER, body: { userId: NEWBIE } });
    expect(again.status).toBe(200);
    expect(await roleOf(NEWBIE)).toBe('admin');
  });

  it('never turns the owner into an admin', async () => {
    const r = await call('POST', '/api/admins', { as: OWNER, body: { userId: OWNER } });
    expect(r.status).toBe(200);
    expect(await roleOf(OWNER)).toBe('owner');
  });

  it('refuses someone who is not a member of the company at WalletTwo', async () => {
    for (const body of [{ userId: 'test-adm-stranger' }, { userId: '' }, {}]) {
      const r = await call('POST', '/api/admins', { as: OWNER, body });
      expect(r.status).toBe(body.userId ? 404 : 400);
      expect(r.body.error).toBe(body.userId ? 'not_member' : 'invalid_user');
    }
    expect(await roleOf('test-adm-stranger')).toBe(null);
  });

  it('does not add anyone while the WalletTwo members list cannot be read', async () => {
    membersApiDown = true;
    const r = await call('POST', '/api/admins', { as: OWNER, body: { userId: NEWBIE } });
    expect(r.status).toBe(502);
    expect(r.body).toEqual({ success: false, error: 'members_unavailable' });
    expect(await roleOf(NEWBIE)).toBe(null);
    // The list itself still loads from the club's own data.
    const list = await call('GET', '/api/admins', { as: OWNER });
    expect(list.status).toBe(200);
    expect(mine(list.body.data.admins).map((a) => a.userId)).toEqual([OWNER, ADMIN]);
  });

  it('removes an admin and their allowlist entry, so the next sign-in does not bring them back', async () => {
    await getPool().query(`INSERT INTO admin_emails (email) VALUES ('Adam@Test-Adm.example')`);
    const r = await call('DELETE', `/api/admins/${ADMIN}`, { as: OWNER });
    expect(r.status).toBe(200);
    expect(await roleOf(ADMIN)).toBe(null);
    expect(await allowlisted('adam@test-adm.example')).toBe(false);
    expect((await call('GET', '/api/admins', { as: ADMIN })).status).toBe(403);
  });

  it('never removes the owner, and 404s someone who is not an admin', async () => {
    const o = await call('DELETE', `/api/admins/${OWNER}`, { as: OWNER });
    expect(o.status).toBe(409);
    expect(o.body).toEqual({ success: false, error: 'cannot_remove_owner' });
    expect(await roleOf(OWNER)).toBe('owner');
    const m = await call('DELETE', `/api/admins/${MEMBER}`, { as: OWNER });
    expect(m.status).toBe(404);
  });

  it('marks an admin named in ZAI_ADMIN_EMAILS as fixed and refuses to remove them', async () => {
    process.env.ZAI_ADMIN_EMAILS = 'someone@else.example, ADAM@test-adm.example';
    const list = await call('GET', '/api/admins', { as: OWNER });
    expect(mine(list.body.data.admins).find((a) => a.userId === ADMIN).fixed).toBe(true);
    const r = await call('DELETE', `/api/admins/${ADMIN}`, { as: OWNER });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ success: false, error: 'fixed_in_settings' });
    expect(await roleOf(ADMIN)).toBe('admin');
  });

  it('shows allowlisted e-mails that have not signed in yet, and removes one', async () => {
    await getPool().query(
      `INSERT INTO admin_emails (email) VALUES ('adam@test-adm.example'), ('Waiting@test-adm.example')`);
    process.env.ZAI_ADMIN_EMAILS = 'env-wait@test-adm.example';
    const list = await call('GET', '/api/admins', { as: OWNER });
    const pending = list.body.data.pending.filter((p) => p.email.endsWith('@test-adm.example'));
    expect(pending.map((p) => [p.email, p.fixed])).toEqual([
      ['env-wait@test-adm.example', true],
      ['waiting@test-adm.example', false],
    ]);

    const fixed = await call('DELETE', `/api/admins/pending/${encodeURIComponent('env-wait@test-adm.example')}`, { as: OWNER });
    expect(fixed.status).toBe(409);
    expect(fixed.body.error).toBe('fixed_in_settings');

    const r = await call('DELETE', `/api/admins/pending/${encodeURIComponent('WAITING@test-adm.example')}`, { as: OWNER });
    expect(r.status).toBe(200);
    expect(await allowlisted('waiting@test-adm.example')).toBe(false);
    expect(await allowlisted('adam@test-adm.example')).toBe(true);
    expect((await call('DELETE', `/api/admins/pending/${encodeURIComponent('gone@test-adm.example')}`, { as: OWNER })).status).toBe(404);
  });

  it('404s an unknown route and 400s a malformed path', async () => {
    expect((await call('GET', '/api/admins/nothing/here', { as: OWNER })).status).toBe(404);
    const bad = await call('DELETE', '/api/admins/%E0%A4%A', { as: OWNER });
    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({ success: false, error: 'invalid_path' });
  });
});
