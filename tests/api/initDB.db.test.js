import { afterAll, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import { getPool, initDB } from '../../api/db.js';

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;
delete process.env.ZAI_OWNER_USER_ID;

afterAll(async () => { if (url) await getPool().end(); });

describe.skipIf(!url)('initDB (database)', () => {
  // A fresh club process gets its first requests in parallel (the main site asks for products and
  // events at once). Each must not run the schema setup on its own: two runs at once deadlock in
  // Postgres and one request answers 500.
  it('runs the schema setup once when called concurrently', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await Promise.all([initDB(), initDB(), initDB()]);
      const runs = warn.mock.calls.filter((c) => String(c[0]).includes('skipping owner seed')).length;
      expect(runs).toBe(1);
      await initDB();
      expect(warn.mock.calls.filter((c) => String(c[0]).includes('skipping owner seed')).length).toBe(1);
    } finally {
      warn.mockRestore();
    }
  }, 60_000);
});
