import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import jwt from 'jsonwebtoken';

// Rejecting mails the member: never send real mail from the tests.
vi.mock('../../api/_lib/mailer.js', async (importOriginal) => ({ ...(await importOriginal()), sendMail: vi.fn(async () => false) }));

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-claim-validate-tests-0123456789abcdef012345';
const ADMIN_ID = 'test-validate-admin';
const CLAIM_ID = 'test-validate-claim';
let handler;
let getPool;

const admin = () => jwt.sign({ userId: ADMIN_ID }, SECRET);

/** Drive the real products handler with a minimal req/res pair. */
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

const validate = () =>
  call('POST', `/api/products/claim-requests/${CLAIM_ID}/validate`, { token: admin(), body: { rwaId: 'rwa-1', adminNote: 'ok' } });

const claimRow = async () =>
  (await getPool().query('SELECT status, nft_id, admin_note FROM product_claim_requests WHERE id = $1', [CLAIM_ID])).rows[0];

/** A fetch answer as the mint service would send it. */
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Mint-service calls only (the stub must not catch anything else). */
const mintCalls = (fetchMock) => fetchMock.mock.calls.filter(([u]) => String(u).includes('/rwa/rwa-1/mint'));

describe.skipIf(!url)('claim validation', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;   // middleware.js refuses to load without it
    ({ default: handler } = await import('../../api/products/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    await call('POST', '/api/products/claim-requests/nope/validate', { token: admin(), body: {} });   // runs initDB()
  }, 60_000);

  beforeEach(async () => {
    vi.restoreAllMocks();
    const pool = getPool();
    await pool.query(
      `INSERT INTO user_roles (user_id, role) VALUES ($1, 'admin')
       ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`,
      [ADMIN_ID]
    );
    await pool.query('DELETE FROM product_claim_requests WHERE id = $1', [CLAIM_ID]);
    await pool.query(
      `INSERT INTO product_claim_requests (id, user_id, product_name, product_id, wallet, status)
       VALUES ($1, 'test-validate-member', 'Ski jacket', 'rwa-1', '0xabc', 'pending')`,
      [CLAIM_ID]
    );
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (!getPool) return;
    await getPool().query('DELETE FROM product_claim_requests WHERE id = $1', [CLAIM_ID]);
    await getPool().query(`DELETE FROM mint_attempts WHERE user_id = 'test-validate-member'`);
    await getPool().query('DELETE FROM user_roles WHERE user_id = $1', [ADMIN_ID]);
    await getPool().end();
  });

  it('mints once when two validations of the same claim race; the other gets a conflict', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(200, { success: true, nft: { id: 'nft-1' } }));

    // Hold both requests just before they take the claim, so both have already
    // seen it 'pending' and only the atomic update can tell them apart.
    const pool = getPool();
    const realQuery = pool.query.bind(pool);
    let waiting = 0;
    let release;
    const bothThere = new Promise((r) => (release = r));
    vi.spyOn(pool, 'query').mockImplementation(async (text, params) => {
      if (typeof text === 'string' && /SET status = 'minting', updated_at = NOW\(\)\s+WHERE id = \$1 AND status = 'pending'/.test(text)) {
        waiting += 1;
        if (waiting === 2) release();
        await bothThere;
      }
      return realQuery(text, params);
    });

    const [a, b] = await Promise.all([validate(), validate()]);
    const results = [a, b].sort((x, y) => x.status - y.status);

    expect(mintCalls(fetchMock)).toHaveLength(1);
    expect(results[0]).toMatchObject({ status: 200, body: { success: true, status: 'minting', queued: true, nftId: 'nft-1' } });
    expect(results[1]).toEqual({ status: 409, body: { error: 'already_processing' } });
    expect(await claimRow()).toMatchObject({ status: 'minting', nft_id: 'nft-1' });
  });

  it('does not put back a claim rejected while its mint call was in flight', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      // An admin rejects the claim while the mint service is answering.
      await getPool().query(`UPDATE product_claim_requests SET status = 'rejected', admin_note = 'rejected meanwhile' WHERE id = $1`, [CLAIM_ID]);
      return answer(200, { success: true, nft: { id: 'nft-race' } });
    });
    const r = await validate();
    expect(r).toEqual({ status: 409, body: { error: 'claim_changed' } });
    expect(await claimRow()).toMatchObject({ status: 'rejected', nft_id: null, admin_note: 'rejected meanwhile' });
    expect(errors.mock.calls.some(([m]) => String(m).startsWith('[claims] ALERT'))).toBe(true);
  });

  it('refuses a claim that is already minting without calling the mint service', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(200, { success: true, nft: { id: 'nft-1' } }));
    await getPool().query(`UPDATE product_claim_requests SET status = 'minting' WHERE id = $1`, [CLAIM_ID]);
    const r = await validate();
    expect(r.status).toBe(400);
    expect(mintCalls(fetchMock)).toHaveLength(0);
  });

  it('gives the claim back to pending when the mint service refuses', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(400, { success: false, message: 'RWA sold out' }));
    const r = await validate();
    expect(r).toMatchObject({
      status: 200,
      body: { success: true, status: 'pending', queued: false, mintResult: { success: false, status: 400, error: 'RWA sold out' } },
    });
    expect(await claimRow()).toMatchObject({ status: 'pending', admin_note: 'ok' });
  });

  it('keeps the claim minting when the mint service does not answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => { throw new TypeError('fetch failed'); });
    const r = await validate();
    expect(r).toMatchObject({
      status: 202,
      body: { success: true, status: 'minting', queued: false, mintResult: { success: false, uncertain: true } },
    });
    expect(await claimRow()).toMatchObject({ status: 'minting' });

    // A second try is refused: nothing can mint it twice.
    const again = await validate();
    expect(again.status).toBe(400);
  });

  it('keeps the claim minting when a 5xx answer has no body of the mint service saying it refused', async () => {
    for (const [status, body] of [[502, ''], [503, '<html>Service Unavailable</html>'], [504, '']]) {
      await getPool().query(`UPDATE product_claim_requests SET status = 'pending' WHERE id = $1`, [CLAIM_ID]);
      vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(body, { status }));
      const r = await validate();
      expect(r).toMatchObject({ status: 202, body: { status: 'minting', queued: false, mintResult: { uncertain: true, status } } });
      expect(await claimRow()).toMatchObject({ status: 'minting' });
    }
  });

  it('gives the claim back to pending when a 5xx answer says the mint service refused', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(500, { success: false, error: 'contract paused' }));
    const r = await validate();
    expect(r).toMatchObject({ status: 200, body: { status: 'pending', queued: false, mintResult: { status: 500, error: 'contract paused' } } });
    expect(r.body.mintResult.uncertain).toBeUndefined();
    expect(await claimRow()).toMatchObject({ status: 'pending' });
  });

  describe('reject', () => {
    const reject = () =>
      call('POST', `/api/products/claim-requests/${CLAIM_ID}/reject`, { token: admin(), body: { adminNote: 'no NFT arrived' } });

    it('refuses a minting claim whose mint was queued (it has an NFT id), changing nothing', async () => {
      await getPool().query(
        `UPDATE product_claim_requests SET status = 'minting', nft_id = 'nft-9', admin_note = 'before' WHERE id = $1`,
        [CLAIM_ID]
      );
      expect(await reject()).toEqual({ status: 409, body: { error: 'mint_in_progress' } });
      expect(await claimRow()).toMatchObject({ status: 'minting', nft_id: 'nft-9', admin_note: 'before' });
    });

    it('rejects a minting claim that never got an NFT id, as before', async () => {
      await getPool().query(`UPDATE product_claim_requests SET status = 'minting', nft_id = NULL WHERE id = $1`, [CLAIM_ID]);
      expect(await reject()).toEqual({ status: 200, body: { success: true, status: 'rejected' } });
      expect(await claimRow()).toMatchObject({ status: 'rejected', admin_note: 'no NFT arrived' });
    });

    it('still rejects a pending claim', async () => {
      expect(await reject()).toEqual({ status: 200, body: { success: true, status: 'rejected' } });
    });
  });
});
