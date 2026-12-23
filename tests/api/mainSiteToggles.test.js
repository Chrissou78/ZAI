import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import jwt from 'jsonwebtoken';

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-main-toggle-tests-0123456789abcdef0123456789ab';
let store;
let events;
let getPool;
let setSchemaFlagsForTests;

const member = () => jwt.sign({ userId: 'test-toggle-member' }, SECRET);
const admin = () => jwt.sign({ userId: 'test-toggle-admin' }, SECRET);

function call(handler, method, path, { token, body } = {}) {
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
const S = (m, p, o) => call(store, m, p, o);
const E = (m, p, o) => call(events, m, p, o);
const A = (body) => ({ token: admin(), body });

describe.skipIf(!url)('main-site toggles on stories and events', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    delete process.env.MAIN_SITE_URL;
    delete process.env.MAIN_REVALIDATE_SECRET;
    ({ default: store } = await import('../../api/store/[...path].js'));
    ({ default: events } = await import('../../api/events/[...path].js'));
    ({ getPool, setSchemaFlagsForTests } = await import('../../api/db.js'));
    await S('GET', '/api/store/media', { token: jwt.sign({ userId: 'x' }, SECRET) });   // runs initDB()
  }, 60_000);
  beforeEach(async () => {
    await getPool().query(`DELETE FROM media_stories WHERE title LIKE 'Toggle %'`);
    await getPool().query(`DELETE FROM events WHERE title LIKE 'Toggle %'`);
    await getPool().query(
      `INSERT INTO user_roles (user_id, role) VALUES ('test-toggle-admin', 'admin')
       ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`);
  });
  afterAll(async () => {
    if (!getPool) return;
    await getPool().query(`DELETE FROM media_stories WHERE title LIKE 'Toggle %'`);
    await getPool().query(`DELETE FROM events WHERE title LIKE 'Toggle %'`);
    await getPool().query(`DELETE FROM user_roles WHERE user_id = 'test-toggle-admin'`);
    await getPool().end();
  });

  const story = (over = {}) => ({ title: 'Toggle story', ...over });
  const readStory = async (id) =>
    (await getPool().query('SELECT show_on_main, slug, body FROM media_stories WHERE id = $1', [id])).rows[0];

  describe('stories', () => {
    it('creates with show_on_main, slug and body', async () => {
      const r = await S('POST', '/api/store/media/admin',
        A(story({ show_on_main: true, slug: 'toggle-one', body: ['One', 'Two'] })));
      expect(r.status).toBe(200);
      expect(await readStory(r.body.data.id)).toEqual({ show_on_main: true, slug: 'toggle-one', body: ['One', 'Two'] });
    });

    it('defaults to hidden with no slug and an empty body', async () => {
      const r = await S('POST', '/api/store/media/admin', A(story()));
      expect(await readStory(r.body.data.id)).toEqual({ show_on_main: false, slug: null, body: [] });
    });

    it('rejects a bad slug, body or flag with 400', async () => {
      for (const extra of [{ slug: 'Bad Slug' }, { body: 'text' }, { body: [1] }, { show_on_main: 'yes' }]) {
        expect((await S('POST', '/api/store/media/admin', A(story(extra)))).status).toBe(400);
      }
    });

    it('answers 409 for a duplicate slug on create and update', async () => {
      await S('POST', '/api/store/media/admin', A(story({ slug: 'toggle-dup' })));
      expect((await S('POST', '/api/store/media/admin', A(story({ slug: 'toggle-dup' })))).status).toBe(409);
      const other = await S('POST', '/api/store/media/admin', A(story({ slug: 'toggle-other' })));
      const r = await S('PUT', `/api/store/media/admin/${other.body.data.id}`, A({ slug: 'toggle-dup' }));
      expect(r.status).toBe(409);
      expect(r.body.error).toBe('conflict');
    });

    it('updates the new fields and leaves them alone when absent', async () => {
      const c = await S('POST', '/api/store/media/admin', A(story({ slug: 'toggle-keep', body: ['A'] })));
      const id = c.body.data.id;
      expect((await S('PUT', `/api/store/media/admin/${id}`, A({ title: 'Toggle renamed' }))).status).toBe(200);
      expect(await readStory(id)).toEqual({ show_on_main: false, slug: 'toggle-keep', body: ['A'] });
      await S('PUT', `/api/store/media/admin/${id}`, A({ show_on_main: true, body: ['B', 'C'] }));
      expect(await readStory(id)).toEqual({ show_on_main: true, slug: 'toggle-keep', body: ['B', 'C'] });
      await S('PUT', `/api/store/media/admin/${id}`, A({ slug: '' }));
      expect((await readStory(id)).slug).toBeNull();
    });

    it('gives members the article text, keeps the main-site fields for admins and still refuses non-admins', async () => {
      const c = await S('POST', '/api/store/media/admin', A(story({ show_on_main: true, slug: 'toggle-list', body: ['One', 'Two'] })));
      const id = c.body.data.id;
      const adminList = await S('GET', '/api/store/media/admin', { token: admin() });
      expect(adminList.body.data.find(s => s.id === id)).toMatchObject({ show_on_main: true, slug: 'toggle-list', body: ['One', 'Two'] });
      const list = await S('GET', '/api/store/media', { token: member() });
      const row = list.body.data.find(s => s.id === id);
      expect(row).toMatchObject({ title: 'Toggle story', body: ['One', 'Two'] });
      for (const k of ['slug', 'show_on_main']) expect(row).not.toHaveProperty(k);
      const detail = await S('GET', `/api/store/media/${id}`, { token: member() });
      expect(detail.body.data.body).toEqual(['One', 'Two']);
      for (const k of ['slug', 'show_on_main']) expect(detail.body.data).not.toHaveProperty(k);
      expect((await S('GET', '/api/store/media/admin', { token: member() })).status).toBe(403);
      const denied = await S('POST', '/api/store/media/admin', { token: member(), body: story() });
      expect(denied.status).toBe(403);
    });

    it('shows a story in the club unless it is placed on the main site only', async () => {
      const both = (await S('POST', '/api/store/media/admin', A(story({ show_on_main: true, slug: 'toggle-both' })))).body.data.id;
      const mainOnly = (await S('POST', '/api/store/media/admin',
        A(story({ show_on_main: true, show_in_club: false, slug: 'toggle-main-only' })))).body.data.id;
      expect((await getPool().query('SELECT show_in_club FROM media_stories WHERE id = $1', [both])).rows[0].show_in_club).toBe(true);
      const ids = (await S('GET', '/api/store/media', { token: member() })).body.data.map(s => s.id);
      expect(ids).toContain(both);
      expect(ids).not.toContain(mainOnly);
      expect((await S('GET', `/api/store/media/${mainOnly}`, { token: member() })).status).toBe(404);
      // Admins see every story with its placement, and can move it back to the club.
      const adminRow = (await S('GET', '/api/store/media/admin', { token: admin() })).body.data.find(s => s.id === mainOnly);
      expect(adminRow).toMatchObject({ show_in_club: false, show_on_main: true });
      expect((await S('PUT', `/api/store/media/admin/${mainOnly}`, A({ show_in_club: true }))).status).toBe(200);
      expect((await S('GET', `/api/store/media/${mainOnly}`, { token: member() })).status).toBe(200);
      expect((await S('POST', '/api/store/media/admin', A(story({ show_in_club: 'no' })))).status).toBe(400);
    });
  });

  describe('when initDB could not add the main-site columns', () => {
    beforeEach(() => setSchemaFlagsForTests({ media: false, events: false }));
    afterEach(() => setSchemaFlagsForTests({ media: true, events: true }));

    it('members still list and open stories, without the new fields', async () => {
      const c = await S('POST', '/api/store/media/admin', A(story({ show_on_main: true, slug: 'toggle-off', body: ['X'] })));
      expect(c.status).toBe(200);
      const id = c.body.data.id;
      // The new fields were not written: the columns "do not exist".
      expect(await readStory(id)).toEqual({ show_on_main: false, slug: null, body: [] });
      const list = await S('GET', '/api/store/media', { token: member() });
      expect(list.status).toBe(200);
      const row = list.body.data.find(s => s.id === id);
      expect(row).toMatchObject({ title: 'Toggle story' });
      for (const k of ['slug', 'show_on_main', 'body']) expect(row).not.toHaveProperty(k);
      expect((await S('GET', `/api/store/media/${id}`, { token: member() })).status).toBe(200);
      const adminList = await S('GET', '/api/store/media/admin', { token: admin() });
      expect(adminList.body.mainSiteFields).toBe(false);
      for (const k of ['slug', 'show_on_main', 'body']) expect(adminList.body.data.find(s => s.id === id)).not.toHaveProperty(k);
      expect((await S('PUT', `/api/store/media/admin/${id}`, A({ title: 'Toggle still editable', slug: 'toggle-x' }))).status).toBe(200);
      expect(await readStory(id)).toEqual({ show_on_main: false, slug: null, body: [] });
    });

    it('answers 503 on the events admin routes', async () => {
      const r = await E('GET', '/api/events/admin', { token: admin() });
      expect(r.status).toBe(503);
      expect(r.body.error).toBe('main_site_columns_missing');
      expect((await E('POST', '/api/events/admin', A({ title: 'Toggle x', date: '2031-05-01T10:00:00.000Z' }))).status).toBe(503);
    });
  });

  describe('events', () => {
    const ev = (over = {}) => ({ title: 'Toggle event', date: '2031-05-01T10:00:00.000Z', ...over });

    it('is admin only', async () => {
      expect((await E('GET', '/api/events/admin')).status).toBe(401);
      expect((await E('GET', '/api/events/admin', { token: member() })).status).toBe(403);
    });

    it('creates, lists and toggles show_on_main', async () => {
      const c = await E('POST', '/api/events/admin', A(ev({ location: 'Zermatt', show_on_main: true })));
      expect(c.status).toBe(200);
      const id = c.body.data.id;
      const list = await E('GET', '/api/events/admin', { token: admin() });
      expect(list.body.data.find(e => e.id === id)).toMatchObject({ title: 'Toggle event', location: 'Zermatt', show_on_main: true });
      expect((await E('PUT', `/api/events/admin/${id}`, A({ show_on_main: false }))).status).toBe(200);
      const row = (await getPool().query('SELECT show_on_main, title FROM events WHERE id = $1', [id])).rows[0];
      expect(row).toEqual({ show_on_main: false, title: 'Toggle event' });
    });

    it('validates input and 404s an unknown id', async () => {
      expect((await E('POST', '/api/events/admin', A({ title: 'Toggle x' }))).status).toBe(400);
      expect((await E('POST', '/api/events/admin', A(ev({ date: 'nope' })))).status).toBe(400);
      expect((await E('POST', '/api/events/admin', A(ev({ show_on_main: 1 })))).status).toBe(400);
      expect((await E('PUT', '/api/events/admin/does-not-exist', A({ show_on_main: true }))).status).toBe(404);
    });
  });
});
