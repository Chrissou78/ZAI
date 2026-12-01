import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getPool, initDB } from '../../api/db.js';
import { claimPromo, findActivePromo } from '../../api/_lib/promos.js';

// getPool() reads DATABASE_URL on first use, so pointing it at the test
// database here (after the imports, before any query) is enough.
const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const TODAY = '2026-12-10';
let seq = 0;

async function addCampaign(over = {}) {
  seq += 1;
  const c = {
    id: `promo-test-${seq}`, title: 'Christmas in the Alps', message: 'A gift',
    startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, active: true, ...over,
  };
  // created_at increases with seq so "oldest first" is deterministic.
  await getPool().query(
    `INSERT INTO promo_campaigns (id, title, message, starts_on, ends_on, points, active, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW() + ($8 || ' seconds')::interval)`,
    [c.id, c.title, c.message, c.startsOn, c.endsOn, c.points, c.active, String(seq)]
  );
  return c;
}

const ledger = async (userId) => (await getPool().query(
  `SELECT amount, type, description, related_id FROM points_ledger
    WHERE user_id = $1 ORDER BY created_at, id`, [userId]
)).rows;

describe.skipIf(!url)('promo offer and claim (database)', () => {
  // initDB() runs the whole schema; on a slow machine it takes ~10s, at the default hook limit.
  beforeAll(async () => { await initDB(); }, 60_000);
  beforeEach(async () => {
    // The test database is disposable: start every test from empty promo and ledger tables.
    await getPool().query('DELETE FROM points_ledger');
    await getPool().query('DELETE FROM promo_campaigns');
  });
  afterAll(async () => { await getPool().end(); });

  it('offers the live campaign that started first, and nothing outside a window', async () => {
    await addCampaign({ title: 'Later start', startsOn: '2026-12-05' });
    const first = await addCampaign({ title: 'Earlier start', startsOn: '2026-12-01' });
    await addCampaign({ title: 'Scheduled', startsOn: '2026-12-20' });
    await addCampaign({ title: 'Ended', startsOn: '2026-11-01', endsOn: '2026-11-30' });
    await addCampaign({ title: 'Removed', active: false });

    expect((await findActivePromo(getPool(), 'test-anna', TODAY))?.id).toBe(first.id);
    expect(await findActivePromo(getPool(), 'test-anna', '2027-01-01')).toBeNull();
  });

  it('breaks a tie on the start day by the oldest campaign', async () => {
    const older = await addCampaign({ title: 'Older' });
    await addCampaign({ title: 'Newer' });
    expect((await findActivePromo(getPool(), 'test-anna', TODAY))?.id).toBe(older.id);
  });

  it('returns the campaign with days as YYYY-MM-DD strings', async () => {
    const c = await addCampaign();
    expect(await findActivePromo(getPool(), 'test-anna', TODAY)).toEqual({
      id: c.id, title: 'Christmas in the Alps', message: 'A gift',
      startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, bannerUrl: '',
    });
  });

  it('credits the gift once, writes the activity line, and stops offering it', async () => {
    const c = await addCampaign();
    await getPool().query(
      `INSERT INTO points_ledger (id, user_id, amount, type) VALUES ('test-l1', 'test-anna', 1000, 'purchase')`
    );

    expect(await claimPromo(getPool(), 'test-anna', c.id, TODAY))
      .toEqual({ status: 'ok', claimed: true, points: 500, balance: 1500 });
    expect(await claimPromo(getPool(), 'test-anna', c.id, TODAY))
      .toEqual({ status: 'ok', claimed: false, points: 500, balance: 1500 });

    expect((await ledger('test-anna')).filter(r => r.type === 'promo_gift')).toEqual([
      { amount: 500, type: 'promo_gift', description: 'Promo gift: Christmas in the Alps', related_id: c.id },
    ]);
    expect(await findActivePromo(getPool(), 'test-anna', TODAY)).toBeNull();
  });

  it('pays once when the same member claims several times at the same moment', async () => {
    const c = await addCampaign();
    const results = await Promise.all(
      [1, 2, 3].map(() => claimPromo(getPool(), 'test-ben', c.id, TODAY))
    );
    expect(results.filter(r => r.claimed)).toHaveLength(1);
    expect(results.every(r => r.status === 'ok' && r.balance === 500)).toBe(true);
    expect(await ledger('test-ben')).toHaveLength(1);
  });

  it('offers the next live campaign once the first is claimed', async () => {
    const first = await addCampaign({ startsOn: '2026-12-01' });
    const second = await addCampaign({ startsOn: '2026-12-02', title: 'Second' });
    await claimPromo(getPool(), 'test-anna', first.id, TODAY);
    expect((await findActivePromo(getPool(), 'test-anna', TODAY))?.id).toBe(second.id);
    // Another member is still offered the first one.
    expect((await findActivePromo(getPool(), 'test-ben', TODAY))?.id).toBe(first.id);
  });

  it('refuses a removed or unknown campaign, and one outside its window', async () => {
    const removed = await addCampaign({ active: false });
    const ended = await addCampaign({ startsOn: '2026-11-01', endsOn: '2026-11-30' });
    const scheduled = await addCampaign({ startsOn: '2026-12-20' });

    expect(await claimPromo(getPool(), 'test-anna', removed.id, TODAY)).toEqual({ status: 'not_found' });
    expect(await claimPromo(getPool(), 'test-anna', 'no-such-promo', TODAY)).toEqual({ status: 'not_found' });
    expect(await claimPromo(getPool(), 'test-anna', ended.id, TODAY)).toEqual({ status: 'not_live' });
    expect(await claimPromo(getPool(), 'test-anna', scheduled.id, TODAY)).toEqual({ status: 'not_live' });
    expect(await ledger('test-anna')).toEqual([]);
  });

  it('counts the last day of the window as live', async () => {
    const c = await addCampaign();
    expect((await claimPromo(getPool(), 'test-anna', c.id, '2026-12-24')).status).toBe('ok');
  });

  it('handles more simultaneous claims than the pool has connections', async () => {
    const c = await addCampaign();
    const members = Array.from({ length: 8 }, (_, i) => `test-crowd-${i + 1}`);
    const results = await Promise.all(members.map(m => claimPromo(getPool(), m, c.id, TODAY)));
    for (const r of results) {
      expect(r).toEqual({ status: 'ok', claimed: true, points: 500, balance: 500 });
    }
    const gifts = await getPool().query(
      `SELECT COUNT(*)::int AS n FROM points_ledger WHERE type = 'promo_gift' AND related_id = $1`, [c.id]
    );
    expect(gifts.rows[0].n).toBe(8);
  }, 30_000);
});
