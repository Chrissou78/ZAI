# Promo Popup and Promo Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins create time-boxed points-gift campaigns; members who open the club inside the window get a popup and claim the gift once.

**Architecture:** A new `promo_campaigns` table plus claim rows in the existing `points_ledger` (type `promo_gift`, `related_id` = campaign id, unique per member). Domain logic lives in `api/_lib/promos.js` and is called from the existing store router (`api/store/[...path].js`). The React club gets a `PromoPopup` mounted in `MainLayout` and a `PromoManager` tab in Admin → Store & Content.

**Tech Stack:** Node ESM + `pg` raw SQL (no ORM; schema in `initDB()`), Express/Vercel-style handlers, React 18 + Vite 4 + react-i18next, Vitest 1.6.1 (new, root only).

**Spec:** `docs/superpowers/specs/2026-12-01-promo-popup-design.md`

## Global Constraints

- Never touch `apps/mobile`. Web club only.
- Campaign days are calendar days in `Europe/Zurich`; start and end day are both inclusive.
- Limits: title 1–60 characters, message up to 400, points a whole number 1–100,000, banner `''` or an `https://` URL.
- A claim is a `points_ledger` row: `type = 'promo_gift'`, `related_id = <campaign id>`, `amount = <campaign points at claim time>`, `description = 'Promo gift: <title>'`. One per member per campaign.
- "Shown this visit" is the sessionStorage key `zai_promo_shown`; closing the popup records nothing on the server.
- Points-changed signal is the window event `zai:points-updated`.
- Every new UI string exists in all 5 locales: `en`, `de`, `fr`, `cs`, `zh` (`apps/frontend/src/i18n/locales/*.json`). Promo title and message are shown exactly as typed (not translated).
- API responses use the store router's shape: `{ success: true, data }` / `{ success: false, error }`.
- No secrets in code or commits; the test database is a disposable local container.
- Commit after each task on branch `promo-popup`. Do not push.

## File Structure

| File | Responsibility |
|---|---|
| `api/_lib/promos.js` (new) | Promo rules (Zurich day, status, input validation) and all promo SQL: member offer/claim, admin list/create/update/remove/claims |
| `api/db.js` (modify) | `promo_campaigns` table and `idx_points_promo_once` index in `initDB()` |
| `api/store/[...path].js` (modify) | `/api/store/promos/*` member routes, `/api/store/admin/promos/*` admin routes, FORBIDDEN → 403 |
| `vitest.config.js`, `package.json` (new/modify) | Root test runner |
| `tests/api/promoRules.test.js` (new) | Pure rule tests |
| `tests/api/promos.db.test.js` (new) | DB tests for offer/claim/admin functions (skip without `TEST_DATABASE_URL`) |
| `tests/api/promoRoutes.test.js` (new) | Route tests through the real store handler (skip without `TEST_DATABASE_URL`) |
| `apps/frontend/src/components/Promo/promo.ts` (new) | Shared types, keys, date/number formatting, client-side status |
| `apps/frontend/src/components/Promo/promo.css` (new) | Popup styles from the design (`pr-*`) |
| `apps/frontend/src/components/Promo/PromoDialog.tsx` (new) | The popup UI (offer → confirmation), member and preview modes |
| `apps/frontend/src/components/Promo/PromoPopup.tsx` (new) | Once-per-visit fetch + show logic for members |
| `apps/frontend/src/hooks/usePointsVersion.ts` (new) | Counter that bumps on `zai:points-updated` |
| `apps/frontend/src/components/Promo/admin/*` (new) | Admin API client, list, editor, claims modal, status badge, admin CSS |
| `MainLayout.tsx`, `AdminStore.tsx`, `services/api.ts`, `Dashboard.tsx`, `Rewards.tsx`, `PointsStore.tsx`, `Profile.tsx`, `Updates.tsx`, locale JSONs (modify) | Wiring |

---

### Task 1: Test runner and promo rules

**Files:**
- Create: `api/_lib/promos.js`
- Create: `vitest.config.js`
- Create: `tests/api/promoRules.test.js`
- Modify: `package.json` (root: `test` script, `vitest` devDependency), `pnpm-lock.yaml`

**Interfaces:**
- Produces (exports of `api/_lib/promos.js`): `PROMO_TITLE_MAX = 60`, `PROMO_MESSAGE_MAX = 400`, `PROMO_POINTS_MAX = 100_000`, `PROMO_TIME_ZONE = 'Europe/Zurich'`, `zurichToday(now?: Date): string` (`YYYY-MM-DD`), `promoStatus(c: {startsOn, endsOn}, today: string): 'scheduled'|'live'|'ended'`, `validatePromoInput(body): {ok:true, value:{title,message,startsOn,endsOn,points,bannerUrl}} | {ok:false, error:string}`.

- [ ] **Step 1: Install Vitest at the workspace root**

pnpm is not on PATH; the lockfile is pnpm 8 (lockfileVersion 6.0). Run from `D:\OnChainLabs\Zai`:

```bash
npx -y pnpm@8 add -D -w vitest@1.6.1
```

Expected: `package.json` gains `"vitest": "1.6.1"` (or `^1.6.1`) under `devDependencies` and `pnpm-lock.yaml` updates. Then add the script to the root `package.json` `"scripts"` object:

```json
"test": "vitest run",
```

- [ ] **Step 2: Create `vitest.config.js` at the repo root**

```js
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // The DB tests share one database; run files one after another.
    fileParallelism: false,
  },
});
```

- [ ] **Step 3: Write the failing test `tests/api/promoRules.test.js`**

```js
import { describe, expect, it } from 'vitest';
import { promoStatus, validatePromoInput, zurichToday } from '../../api/_lib/promos.js';

describe('zurichToday', () => {
  it('uses the Swiss calendar day, not UTC', () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Zurich (UTC+1 in winter)
    expect(zurichToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    // 22:30 UTC on 30 Jun is 00:30 on 1 Jul in Zurich (UTC+2 in summer)
    expect(zurichToday(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01');
    expect(zurichToday(new Date('2026-06-30T21:30:00Z'))).toBe('2026-06-30');
  });
});

describe('promoStatus', () => {
  const c = { startsOn: '2026-12-01', endsOn: '2026-12-24' };
  it.each([
    ['2026-11-30', 'scheduled'],
    ['2026-12-01', 'live'],
    ['2026-12-24', 'live'],
    ['2026-12-25', 'ended'],
  ])('%s is %s', (today, status) => {
    expect(promoStatus(c, today)).toBe(status);
  });
});

describe('validatePromoInput', () => {
  const good = {
    title: '  Christmas in the Alps  ', message: ' A gift for your balance ',
    startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, bannerUrl: '',
  };

  it('accepts a valid promo and trims the text', () => {
    expect(validatePromoInput(good)).toEqual({
      ok: true,
      value: {
        title: 'Christmas in the Alps', message: 'A gift for your balance',
        startsOn: '2026-12-01', endsOn: '2026-12-24', points: 500, bannerUrl: '',
      },
    });
  });

  it('accepts a one-day promo, an empty message and an https banner', () => {
    const r = validatePromoInput({ ...good, endsOn: '2026-12-01', message: '', bannerUrl: 'https://gateway.pinata.cloud/ipfs/abc' });
    expect(r.ok).toBe(true);
  });

  it.each([
    [{ title: '   ' }, /Title is required/],
    [{ title: 'x'.repeat(61) }, /at most 60/],
    [{ message: 'x'.repeat(401) }, /at most 400/],
    [{ startsOn: '2026-02-30' }, /real days/],
    [{ endsOn: '24.12.2026' }, /real days/],
    [{ endsOn: undefined }, /real days/],
    [{ endsOn: '2026-11-30' }, /before the start/],
    [{ points: 0 }, /1 to 100000/],
    [{ points: 100001 }, /1 to 100000/],
    [{ points: 12.5 }, /1 to 100000/],
    [{ points: '500' }, /1 to 100000/],
    [{ bannerUrl: 'javascript:alert(1)' }, /https/],
  ])('refuses %o', (change, error) => {
    const r = validatePromoInput({ ...good, ...change });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(error);
  });
});
```

- [ ] **Step 4: Run it to verify it fails**

Run: `npx vitest run tests/api/promoRules.test.js`
Expected: FAIL — cannot resolve `../../api/_lib/promos.js`.

- [ ] **Step 5: Create `api/_lib/promos.js`**

```js
/*
 * Promo campaigns: an admin-set gift of points that a member claims once from
 * a popup in the club.
 *
 * A claim IS its points_ledger row (type 'promo_gift', related_id = campaign
 * id). There is no separate claims table, so the balance, the activity feeds
 * and the admin's claim list read the same rows and can never disagree.
 *
 * Campaign days are calendar days in Zurich, start and end inclusive.
 */

export const PROMO_TITLE_MAX = 60;
export const PROMO_MESSAGE_MAX = 400;
export const PROMO_POINTS_MAX = 100_000;
export const PROMO_TIME_ZONE = 'Europe/Zurich';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's calendar day in Zurich, as YYYY-MM-DD. */
export function zurichToday(now = new Date()) {
  // en-CA formats a date as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PROMO_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** 'scheduled' | 'live' | 'ended' for a campaign on `today`. Days compare as strings. */
export function promoStatus(campaign, today) {
  if (today < campaign.startsOn) return 'scheduled';
  if (today > campaign.endsOn) return 'ended';
  return 'live';
}

function isRealDay(s) {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  // Rejects days that roll over, e.g. 2026-02-30 → 2026-03-02.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Check an admin's create/update body; returns the cleaned value or an error. */
export function validatePromoInput(body) {
  const b = body || {};
  const title = String(b.title ?? '').trim();
  const message = String(b.message ?? '').trim();
  const { startsOn, endsOn } = b;
  const points = b.points;
  const bannerUrl = String(b.bannerUrl ?? '').trim();

  if (!title) return { ok: false, error: 'Title is required' };
  if (title.length > PROMO_TITLE_MAX) {
    return { ok: false, error: `Title must be at most ${PROMO_TITLE_MAX} characters` };
  }
  if (message.length > PROMO_MESSAGE_MAX) {
    return { ok: false, error: `Message must be at most ${PROMO_MESSAGE_MAX} characters` };
  }
  if (!isRealDay(startsOn) || !isRealDay(endsOn)) {
    return { ok: false, error: 'Dates must be real days written as YYYY-MM-DD' };
  }
  if (endsOn < startsOn) return { ok: false, error: 'The end date is before the start date' };
  if (!Number.isInteger(points) || points < 1 || points > PROMO_POINTS_MAX) {
    return { ok: false, error: `Points must be a whole number from 1 to ${PROMO_POINTS_MAX}` };
  }
  if (bannerUrl && !/^https:\/\//.test(bannerUrl)) {
    return { ok: false, error: 'The banner must be an https URL' };
  }
  return { ok: true, value: { title, message, startsOn, endsOn, points, bannerUrl } };
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run tests/api/promoRules.test.js`
Expected: PASS, all tests green.

- [ ] **Step 7: Commit**

```bash
git add api/_lib/promos.js vitest.config.js tests/api/promoRules.test.js package.json pnpm-lock.yaml
git commit -m "Add the promo campaign rules and a test runner for the API"
```

---

### Task 2: Promo table, offer and claim

**Files:**
- Modify: `api/db.js` (inside `initDB()`, just before the `// ── Seed owner role from env var` comment)
- Modify: `api/_lib/promos.js` (append)
- Create: `tests/api/promos.db.test.js`

**Interfaces:**
- Consumes: `zurichToday`, `promoStatus` from Task 1; `getPool`, `initDB` from `api/db.js`.
- Produces (exports of `api/_lib/promos.js`):
  - `PROMO_COLUMNS` (SQL select list for alias `c`, returning `id, title, message, "startsOn", "endsOn", points, "bannerUrl"`).
  - `findActivePromo(db, userId: string, today = zurichToday()): Promise<Promo|null>` where `Promo = { id, title, message, startsOn, endsOn, points, bannerUrl }` (days as `YYYY-MM-DD` strings).
  - `claimPromo(pool, userId: string, promoId: string, today = zurichToday()): Promise<{status:'not_found'} | {status:'not_live'} | {status:'ok', claimed: boolean, points: number, balance: number}>`. `pool` must support `.connect()`.

**Test database (once per machine).** The DB tests need a disposable Postgres. Docker is available:

```bash
docker run -d --name zai-test-pg -e POSTGRES_USER=zai -e POSTGRES_PASSWORD=zai -e POSTGRES_DB=zai_test -p 127.0.0.1:55440:5432 postgres:16-alpine
```

Run DB tests with `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test` set. Without it they are skipped (reported as skipped, not failed). In bash: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api/promos.db.test.js`.

- [ ] **Step 1: Write the failing test `tests/api/promos.db.test.js`**

```js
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
  beforeAll(async () => { await initDB(); });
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
});
```

- [ ] **Step 2: Start the test database and run the test to verify it fails**

Start the container (command above) if `docker ps` does not list `zai-test-pg`.
Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api/promos.db.test.js`
Expected: FAIL — `claimPromo`/`findActivePromo` are not exported (or `relation "promo_campaigns" does not exist`).

- [ ] **Step 3: Add the table and index to `initDB()` in `api/db.js`**

Insert this block immediately before the line `    // ── Seed owner role from env var (no hardcoded ID) ──`:

```js
    // ── Promo campaigns ──
    // An admin-set points gift shown to members as a popup while the campaign
    // is live. Claims are not stored here: a claim is its points_ledger row
    // (type 'promo_gift', related_id = campaign id). Days are Zurich calendar
    // days, both ends inclusive. Removing a campaign sets active = false so the
    // gifts already given keep their campaign.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS promo_campaigns (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL DEFAULT '',
        starts_on DATE NOT NULL,
        ends_on DATE NOT NULL,
        points INT NOT NULL,
        banner_url TEXT DEFAULT '',
        active BOOLEAN DEFAULT TRUE,
        created_by TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // One gift per member per campaign. The claim also checks for an existing
    // row under an advisory lock, so a missing index cannot double-pay; the
    // index is the database-level guarantee.
    try {
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_points_promo_once
          ON points_ledger(user_id, related_id)
          WHERE type = 'promo_gift'
      `);
    } catch (idxErr) {
      console.error(
        '[DB] Could not create idx_points_promo_once — promo claims rely on the ' +
        'advisory-lock check only. Detail:', idxErr.message
      );
    }

```

- [ ] **Step 4: Append the offer and claim functions to `api/_lib/promos.js`**

Add `import { randomUUID } from 'crypto';` as the first line of the file, then append:

```js
/** Select list for promo_campaigns aliased as `c`. Days come back as YYYY-MM-DD strings:
 *  pg would otherwise turn DATE into a JS Date at local midnight. */
export const PROMO_COLUMNS = `c.id, c.title, c.message,
  to_char(c.starts_on, 'YYYY-MM-DD') AS "startsOn",
  to_char(c.ends_on, 'YYYY-MM-DD') AS "endsOn",
  c.points, COALESCE(c.banner_url, '') AS "bannerUrl"`;

/**
 * The live campaign this member has not claimed yet, or null. Earliest start
 * first, then oldest; one at a time, so a second live campaign shows on a
 * later visit once the first is claimed.
 */
export async function findActivePromo(db, userId, today = zurichToday()) {
  const r = await db.query(`
    SELECT ${PROMO_COLUMNS}
      FROM promo_campaigns c
     WHERE c.active
       AND c.starts_on <= $2::date AND c.ends_on >= $2::date
       AND NOT EXISTS (
         SELECT 1 FROM points_ledger l
          WHERE l.user_id = $1 AND l.type = 'promo_gift' AND l.related_id = c.id
       )
     ORDER BY c.starts_on ASC, c.created_at ASC
     LIMIT 1
  `, [userId, today]);
  return r.rows[0] || null;
}

/**
 * Credit a campaign's gift to a member, once.
 * claimed: false means it was already claimed; the balance is still current.
 */
export async function claimPromo(pool, userId, promoId, today = zurichToday()) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT ${PROMO_COLUMNS}, c.active FROM promo_campaigns c WHERE c.id = $1`,
      [promoId]
    );
    const c = found.rows[0];
    if (!c || !c.active) {
      await client.query('ROLLBACK');
      return { status: 'not_found' };
    }
    if (promoStatus(c, today) !== 'live') {
      await client.query('ROLLBACK');
      return { status: 'not_live' };
    }

    // Serialise claims by this member for this campaign, so the existence
    // check below holds even if idx_points_promo_once could not be created.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`promo:${userId}:${c.id}`]);
    const existing = await client.query(
      `SELECT 1 FROM points_ledger
        WHERE user_id = $1 AND type = 'promo_gift' AND related_id = $2 LIMIT 1`,
      [userId, c.id]
    );
    let claimed = false;
    if (!existing.rowCount) {
      const ins = await client.query(
        `INSERT INTO points_ledger (id, user_id, amount, type, description, related_id)
         VALUES ($1, $2, $3, 'promo_gift', $4, $5)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [randomUUID(), userId, c.points, `Promo gift: ${c.title}`, c.id]
      );
      claimed = ins.rowCount === 1;
    }
    await client.query('COMMIT');

    const bal = await pool.query(
      'SELECT COALESCE(SUM(amount), 0)::int AS balance FROM points_ledger WHERE user_id = $1',
      [userId]
    );
    return { status: 'ok', claimed, points: c.points, balance: bal.rows[0].balance };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api`
Expected: PASS — rules tests and all DB tests green. Then run `npx vitest run tests/api` without the variable: the DB file reports as skipped, the rules pass.

- [ ] **Step 6: Commit**

```bash
git add api/db.js api/_lib/promos.js tests/api/promos.db.test.js
git commit -m "Store promo campaigns and let a member claim a gift once"
```

---

### Task 3: Admin functions and API routes

**Files:**
- Modify: `api/_lib/promos.js` (append)
- Modify: `api/store/[...path].js`
- Modify: `tests/api/promos.db.test.js` (append a describe block)
- Create: `tests/api/promoRoutes.test.js`

**Interfaces:**
- Consumes: Task 1 and 2 exports.
- Produces (exports of `api/_lib/promos.js`):
  - `listPromos(db, today = zurichToday()): Promise<{ promos: AdminPromo[], memberCount: number }>` where `AdminPromo = Promo & { status, claimCount: number, pointsGiven: number }`, sorted live → scheduled → ended, newest start first within each.
  - `createPromo(db, value, adminId): Promise<Promo>`; `updatePromo(db, id, value): Promise<Promo|null>` (null when missing or removed); `removePromo(db, id): Promise<boolean>`; `listClaims(db, id): Promise<{ name, email, claimedAt, points }[]>` newest first. `value` is `validatePromoInput(...).value`.
- Produces (HTTP, all need `Authorization: Bearer <jwt>`):
  - `GET /api/store/promos/active` → `{ success: true, data: Promo | null }`
  - `POST /api/store/promos/:id/claim` → 200 `{ success: true, data: { claimed, points, balance } }`; 404 `{ success: false, error: 'not_found' }`; 409 `{ success: false, error: 'not_live' }`
  - Admin (403 for non-admins): `GET /api/store/admin/promos` → `{ success, data: { promos, memberCount } }`; `POST /api/store/admin/promos` and `PUT /api/store/admin/promos/:id` (body `{ title, message, startsOn, endsOn, points, bannerUrl }`) → `{ success, data: Promo }` or 400 `{ success: false, error }` / 404; `DELETE /api/store/admin/promos/:id` → `{ success: true }` or 404; `GET /api/store/admin/promos/:id/claims` → `{ success, data: claims[] }`.

- [ ] **Step 1: Append failing admin-function tests to `tests/api/promos.db.test.js`**

Add `createPromo, listClaims, listPromos, removePromo, updatePromo` to the existing import from `../../api/_lib/promos.js`, then append:

```js
describe.skipIf(!url)('promo admin (database)', () => {
  const value = {
    title: 'Christmas in the Alps', message: 'A gift', startsOn: '2026-12-01',
    endsOn: '2026-12-24', points: 500, bannerUrl: '',
  };

  beforeAll(async () => { await initDB(); });
  beforeEach(async () => {
    await getPool().query('DELETE FROM points_ledger');
    await getPool().query('DELETE FROM promo_campaigns');
    await getPool().query(`DELETE FROM user_profiles WHERE user_id LIKE 'test-%'`);
    await getPool().query(
      `INSERT INTO user_profiles (user_id, name, email) VALUES
         ('test-anna', 'Anna Muster', 'anna@example.com'),
         ('test-ben', '', 'ben@example.com')`
    );
  });

  it('creates, updates and removes a campaign', async () => {
    const created = await createPromo(getPool(), value, 'test-admin');
    expect(created).toEqual({ id: expect.any(String), ...value });

    const updated = await updatePromo(getPool(), created.id, { ...value, title: 'New title', points: 750 });
    expect(updated).toEqual({ id: created.id, ...value, title: 'New title', points: 750 });

    expect(await removePromo(getPool(), created.id)).toBe(true);
    expect(await removePromo(getPool(), created.id)).toBe(false);
    expect(await updatePromo(getPool(), created.id, value)).toBeNull();
    expect(await updatePromo(getPool(), 'no-such-promo', value)).toBeNull();
    expect((await listPromos(getPool(), TODAY)).promos.find(p => p.id === created.id)).toBeUndefined();
  });

  it('lists live, then scheduled, then ended, with claim totals', async () => {
    const ended = await createPromo(getPool(), { ...value, title: 'Ended', startsOn: '2026-11-01', endsOn: '2026-11-30' }, 'test-admin');
    const scheduled = await createPromo(getPool(), { ...value, title: 'Scheduled', startsOn: '2026-12-20' }, 'test-admin');
    const live = await createPromo(getPool(), value, 'test-admin');
    await claimPromo(getPool(), 'test-anna', live.id, TODAY);
    await claimPromo(getPool(), 'test-ben', live.id, TODAY);

    const { promos, memberCount } = await listPromos(getPool(), TODAY);
    const mine = promos.filter(p => [ended.id, scheduled.id, live.id].includes(p.id));
    expect(mine.map(p => [p.title, p.status, p.claimCount, p.pointsGiven])).toEqual([
      ['Christmas in the Alps', 'live', 2, 1000],
      ['Scheduled', 'scheduled', 0, 0],
      ['Ended', 'ended', 0, 0],
    ]);
    const profiles = (await getPool().query('SELECT COUNT(*)::int AS n FROM user_profiles')).rows[0].n;
    expect(memberCount).toBe(profiles);
  });

  it('keeps the amount already given when the points change later', async () => {
    const c = await createPromo(getPool(), value, 'test-admin');
    await claimPromo(getPool(), 'test-anna', c.id, TODAY);
    await updatePromo(getPool(), c.id, { ...value, points: 900 });
    await claimPromo(getPool(), 'test-ben', c.id, TODAY);

    const claims = await listClaims(getPool(), c.id);
    expect(claims.map(x => [x.name, x.email, x.points])).toEqual([
      ['ben@example.com', 'ben@example.com', 900],
      ['Anna Muster', 'anna@example.com', 500],
    ]);
    expect(claims[0].claimedAt).toBeInstanceOf(Date);
  });
});
```

Note the existing `afterAll` in the first describe ends the pool. Move that `afterAll(async () => { await getPool().end(); });` out of the first `describe` to the file's top level (after the helpers) wrapped as `afterAll(async () => { if (url) await getPool().end(); });`, so both blocks can use the pool.

- [ ] **Step 2: Run to verify the new tests fail**

Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api/promos.db.test.js`
Expected: FAIL — `createPromo` is not exported.

- [ ] **Step 3: Append the admin functions to `api/_lib/promos.js`**

```js
const STATUS_ORDER = { live: 0, scheduled: 1, ended: 2 };

/** Every campaign that has not been removed, with claim totals, for the admin list. */
export async function listPromos(db, today = zurichToday()) {
  const [rows, members] = await Promise.all([
    db.query(`
      SELECT ${PROMO_COLUMNS},
             COALESCE(s.claim_count, 0)::int AS "claimCount",
             COALESCE(s.points_given, 0)::int AS "pointsGiven"
        FROM promo_campaigns c
        LEFT JOIN (
          SELECT related_id, COUNT(*) AS claim_count, SUM(amount) AS points_given
            FROM points_ledger WHERE type = 'promo_gift' GROUP BY related_id
        ) s ON s.related_id = c.id
       WHERE c.active
    `),
    db.query('SELECT COUNT(*)::int AS n FROM user_profiles'),
  ]);
  const promos = rows.rows
    .map(p => ({ ...p, status: promoStatus(p, today) }))
    .sort((a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
      || (a.startsOn < b.startsOn ? 1 : a.startsOn > b.startsOn ? -1 : 0));
  return { promos, memberCount: members.rows[0].n };
}

export async function createPromo(db, v, adminId) {
  const r = await db.query(`
    INSERT INTO promo_campaigns AS c
      (id, title, message, starts_on, ends_on, points, banner_url, created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING ${PROMO_COLUMNS}
  `, [randomUUID(), v.title, v.message, v.startsOn, v.endsOn, v.points, v.bannerUrl, adminId || null]);
  return r.rows[0];
}

/** Gifts already given keep their amount: they live in points_ledger. */
export async function updatePromo(db, id, v) {
  const r = await db.query(`
    UPDATE promo_campaigns AS c
       SET title = $2, message = $3, starts_on = $4, ends_on = $5,
           points = $6, banner_url = $7, updated_at = NOW()
     WHERE c.id = $1 AND c.active
    RETURNING ${PROMO_COLUMNS}
  `, [id, v.title, v.message, v.startsOn, v.endsOn, v.points, v.bannerUrl]);
  return r.rows[0] || null;
}

/** Soft delete: members stop seeing it; points already given stay. */
export async function removePromo(db, id) {
  const r = await db.query(
    'UPDATE promo_campaigns SET active = FALSE, updated_at = NOW() WHERE id = $1 AND active',
    [id]
  );
  return r.rowCount === 1;
}

/** Who claimed a campaign, newest first. */
export async function listClaims(db, id) {
  const r = await db.query(`
    SELECT COALESCE(NULLIF(TRIM(p.name), ''),
                    NULLIF(TRIM(CONCAT_WS(' ', p.given_name, p.family_name)), ''),
                    NULLIF(p.email, ''), l.user_id) AS name,
           COALESCE(p.email, '') AS email,
           l.created_at AS "claimedAt",
           l.amount AS points
      FROM points_ledger l
      LEFT JOIN user_profiles p ON p.user_id = l.user_id
     WHERE l.type = 'promo_gift' AND l.related_id = $1
     ORDER BY l.created_at DESC
  `, [id]);
  return r.rows;
}
```

- [ ] **Step 4: Run to verify the DB tests pass**

Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api/promos.db.test.js`
Expected: PASS.

- [ ] **Step 5: Write the failing route test `tests/api/promoRoutes.test.js`**

```js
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
  });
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
```

- [ ] **Step 6: Run to verify it fails**

Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run tests/api/promoRoutes.test.js`
Expected: FAIL — `/api/store/promos/active` answers 404 (`Not found`), admin create answers 404.

- [ ] **Step 7: Wire the routes into `api/store/[...path].js`**

7a. After the line `import { getStripe, chargeContext, applyChargeRouting, onPaymentAccount, DIRECT_CHARGES } from '../_lib/stripe.js';` add:

```js
import {
  findActivePromo, claimPromo, listPromos, createPromo, updatePromo, removePromo,
  listClaims, validatePromoInput,
} from '../_lib/promos.js';
```

7b. Immediately above the `// ══════════════════════════════════════════════════════════` line that precedes `// MAIN ROUTER`, add:

```js
// ── PROMOS (member) ─────────────────────────────────────
async function handlePromos(req, res, segments, method, userId) {
  // GET /api/store/promos/active — the live gift this member has not claimed, or null
  if (method === 'GET' && segments[0] === 'active' && segments.length === 1) {
    return res.json({ success: true, data: await findActivePromo(getPool(), userId) });
  }

  // POST /api/store/promos/:id/claim
  if (method === 'POST' && segments.length === 2 && segments[1] === 'claim') {
    const r = await claimPromo(getPool(), userId, segments[0]);
    if (r.status === 'not_found') return res.status(404).json({ success: false, error: 'not_found' });
    if (r.status === 'not_live') return res.status(409).json({ success: false, error: 'not_live' });
    return res.json({ success: true, data: { claimed: r.claimed, points: r.points, balance: r.balance } });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── PROMOS (admin) — reached through handleStoreAdmin, so requireAdmin has run ──
async function handlePromoAdmin(req, res, segs, method, decoded) {
  const db = getPool();

  if (method === 'GET' && segs.length === 0) {
    return res.json({ success: true, data: await listPromos(db) });
  }

  if (method === 'POST' && segs.length === 0) {
    const v = validatePromoInput(req.body);
    if (!v.ok) return res.status(400).json({ success: false, error: v.error });
    const promo = await createPromo(db, v.value, decoded.userId || decoded.sub);
    console.log(`[promos] ${decoded.userId || decoded.sub} created ${promo.id}`);
    return res.json({ success: true, data: promo });
  }

  if (method === 'PUT' && segs.length === 1) {
    const v = validatePromoInput(req.body);
    if (!v.ok) return res.status(400).json({ success: false, error: v.error });
    const promo = await updatePromo(db, segs[0], v.value);
    if (!promo) return res.status(404).json({ success: false, error: 'not_found' });
    return res.json({ success: true, data: promo });
  }

  if (method === 'DELETE' && segs.length === 1) {
    if (!(await removePromo(db, segs[0]))) return res.status(404).json({ success: false, error: 'not_found' });
    return res.json({ success: true });
  }

  if (method === 'GET' && segs.length === 2 && segs[1] === 'claims') {
    return res.json({ success: true, data: await listClaims(db, segs[0]) });
  }

  return res.status(404).json({ error: 'Not found' });
}

```

7c. In `async function handleStoreAdmin(req, res, segments, method, decoded) {`, directly after `  await requireAdmin(decoded);` add:

```js

  if (segments[0] === 'promos') {
    return handlePromoAdmin(req, res, segments.slice(1), method, decoded);
  }
```

7d. In the main `switch (domain)`, after the `case 'vouchers':` line add:

```js
      case 'promos':       return await handlePromos(req, res, segments, method, userId);
```

7e. In the main router's `catch (err)` block, before `console.error(\`[store] ${domain} error:\`, err);`, add:

```js
    // requireAdmin throws FORBIDDEN; that is a refusal, not a server fault.
    if (err?.message === 'FORBIDDEN') return res.status(403).json({ error: 'Forbidden' });
```

- [ ] **Step 8: Run all API tests**

Run: `TEST_DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test npx vitest run`
Expected: PASS — rules, DB and route tests all green. Also run `node --check "api/store/[...path].js"` → no output.

- [ ] **Step 9: Commit**

```bash
git add api/_lib/promos.js "api/store/[...path].js" tests/api/promos.db.test.js tests/api/promoRoutes.test.js
git commit -m "Add the member and admin promo endpoints"
```

---

### Task 4: Member popup

**Files:**
- Create: `apps/frontend/src/components/Promo/promo.ts`
- Create: `apps/frontend/src/components/Promo/promo.css`
- Create: `apps/frontend/src/components/Promo/PromoDialog.tsx`
- Create: `apps/frontend/src/components/Promo/PromoPopup.tsx`
- Create: `apps/frontend/src/hooks/usePointsVersion.ts`
- Modify: `apps/frontend/src/hooks/index.ts`, `apps/frontend/src/components/Layout/MainLayout.tsx`, `apps/frontend/src/services/api.ts`, `apps/frontend/src/components/Pages/{Dashboard,Rewards,PointsStore,Profile,Updates}.tsx`, `apps/frontend/src/i18n/locales/{en,de,fr,cs,zh}.json`

**Interfaces:**
- Consumes: HTTP `GET /api/store/promos/active`, `POST /api/store/promos/:id/claim` (Task 3).
- Produces (`components/Promo/promo.ts`): `interface Promo { id; title; message; startsOn; endsOn; points: number; bannerUrl }`, `type PromoStatus`, `PROMO_SHOWN_KEY = 'zai_promo_shown'`, `POINTS_UPDATED_EVENT = 'zai:points-updated'`, `localeFor(lang)`, `formatPromoDay(day, lang)`, `formatPoints(n, lang)`, `zurichToday()`, `promoStatus({startsOn,endsOn}, today)`.
- Produces: `PromoDialog` default export, props `{ promo: Promo; preview?: boolean; onClose: () => void }` (Task 5 uses `preview`). `usePointsVersion(): number`.

The frontend has no unit-test runner; verification is the type check, the production build, and the browser check in Task 6. Commands (from `apps/frontend`): type check `node node_modules/typescript/bin/tsc --noEmit -p .` (baseline is clean), build `node node_modules/vite/bin/vite.js build`.

- [ ] **Step 1: Create `components/Promo/promo.ts`**

```ts
/** A promo as members receive it (GET /api/store/promos/active). Days are YYYY-MM-DD. */
export interface Promo {
  id: string;
  title: string;
  message: string;
  startsOn: string;
  endsOn: string;
  points: number;
  bannerUrl: string;
}

export type PromoStatus = 'scheduled' | 'live' | 'ended';

/** sessionStorage key: set once the popup has been offered in this visit (this tab's session). */
export const PROMO_SHOWN_KEY = 'zai_promo_shown';

/** Window event fired after points were credited, so pages showing a balance re-fetch it. */
export const POINTS_UPDATED_EVENT = 'zai:points-updated';

const LOCALES: Record<string, string> = {
  en: 'en-GB', de: 'de-CH', fr: 'fr-CH', cs: 'cs-CZ', zh: 'zh-CN',
};

export const localeFor = (lang: string | undefined): string =>
  LOCALES[(lang || 'en').slice(0, 2)] || 'en-GB';

/** "1 Dec 2026" in the member's language. The day is a calendar day, so format it in UTC. */
export function formatPromoDay(day: string, lang: string | undefined): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(localeFor(lang), {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

export const formatPoints = (n: number, lang: string | undefined): string =>
  n.toLocaleString(localeFor(lang));

/** Today's calendar day in Zurich. Mirrors api/_lib/promos.js. */
export function zurichToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** Mirrors api/_lib/promos.js promoStatus: both days inclusive. */
export function promoStatus(p: { startsOn: string; endsOn: string }, today: string): PromoStatus {
  if (today < p.startsOn) return 'scheduled';
  if (today > p.endsOn) return 'ended';
  return 'live';
}
```

- [ ] **Step 2: Create `components/Promo/promo.css` from the design**

The design file is `C:\Users\chris\Downloads\zai_experience_v2.promo.html`; its popup rules are lines 1683–1759 (line 1760 is a stray `}` — do not copy it). From the repo root, in bash:

```bash
DESIGN="/c/Users/chris/Downloads/zai_experience_v2.promo.html"
OUT=apps/frontend/src/components/Promo/promo.css
{
  cat <<'CSS'
/* Promo popup, from the zai_experience_v2 promo design (.pr-* rules).
   The design's colour tokens are scoped here so they never leak into the app. */
.pr-overlay {
  --black: #0a0a0a; --white: #f5f4f0; --burgundy: #7A222E; --muted: #6a6a6a;
  --border: #e0ddd6; --surface: #f0ede6;
  font-family: 'Inter', sans-serif; color: var(--black); box-sizing: border-box;
}
.pr-overlay *, .pr-overlay *::before, .pr-overlay *::after { box-sizing: border-box; }
CSS
  sed -n '1683,1759p' "$DESIGN"
  cat <<'CSS'

/* Additions for the React version */
.pr-close { border: none; padding: 0; font-family: inherit; }
.pr-banner-empty { display: flex; align-items: center; justify-content: center; background: #0a0a0a; }
.pr-banner-empty::after { display: none; }
.pr-error { margin-top: 1rem; font-size: 12.5px; line-height: 1.6; color: var(--burgundy); }
.pr-accept:disabled { opacity: .6; cursor: wait; }
.pr-gift-v em { font-style: normal; }
CSS
} > "$OUT"
head -c 300 "$OUT"; grep -c "pr-" "$OUT"
```

Expected: the file starts with the comment and `.pr-overlay {`, and the count is above 40. The copied rules include `.pr-overlay{...display:none...}` and `.pr-overlay.open{display:flex;...}`; the component always renders the overlay with the `open` class.

- [ ] **Step 3: Create `components/Promo/PromoDialog.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiService } from '../../services/api';
import { formatPoints, formatPromoDay, POINTS_UPDATED_EVENT, type Promo } from './promo';
import './promo.css';

interface ClaimResult { claimed: boolean; points: number; balance: number }

interface Props {
  promo: Promo;
  /** Admin preview: Accept shows the confirmation but claims nothing. */
  preview?: boolean;
  onClose: () => void;
}

/**
 * The promo popup: the offer, then the confirmation with the new balance.
 * Closing (×, backdrop, Escape) records nothing, so the offer returns on the
 * member's next visit.
 */
export default function PromoDialog({ promo, preview = false, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [stage, setStage] = useState<'offer' | 'done'>('offer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const accept = async () => {
    if (preview) { setStage('done'); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await apiService.post<ClaimResult>(`/store/promos/${encodeURIComponent(promo.id)}/claim`);
      const data = r.data?.data;
      if (!r.data?.success || !data) throw new Error('claim failed');
      setBalance(data.balance);
      setStage('done');
      window.dispatchEvent(new Event(POINTS_UPDATED_EVENT));
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'not_live' || code === 'not_found') {
        setGone(true);
        setError(t('promo.errors.gone'));
      } else {
        setError(t('promo.errors.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const windowText = t('promo.window', {
    start: formatPromoDay(promo.startsOn, lang),
    end: formatPromoDay(promo.endsOn, lang),
  });

  return (
    <div className="pr-overlay open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pr-modal" role="dialog" aria-modal="true" aria-labelledby="pr-dialog-title">
        <button type="button" className="pr-close" onClick={onClose} aria-label={t('promo.close')}>×</button>

        {stage === 'offer' ? (
          <>
            <div className={promo.bannerUrl ? 'pr-banner' : 'pr-banner pr-banner-empty'}>
              {promo.bannerUrl ? (
                <img src={promo.bannerUrl} alt="" />
              ) : (
                <svg width="40" height="40" viewBox="0 0 16 16" fill="#7A222E" aria-hidden="true">
                  <path d="M8 1l2 4.3 4.7.6-3.4 3.3.8 4.8L8 11.7 3.9 14l.8-4.8L1.3 5.9 6 5.3z" />
                </svg>
              )}
            </div>
            <div className="pr-body">
              <div className="pr-window">
                {preview ? `${t('promo.previewPrefix')} · ` : ''}{windowText}
              </div>
              <div className="pr-title" id="pr-dialog-title">{promo.title}</div>
              {promo.message && <p className="pr-text">{promo.message}</p>}
              <div className="pr-gift">
                <div className="pr-gift-v">
                  +{formatPoints(promo.points, lang)}<em>{t('promo.pointsUnit')}</em>
                </div>
                <div className="pr-gift-s">{t('promo.giftHint')}</div>
              </div>
              {error && <div className="pr-error" role="alert">{error}</div>}
            </div>
            <div className="pr-foot">
              {gone ? (
                <button type="button" className="pr-accept" onClick={onClose}>{t('promo.close')}</button>
              ) : (
                <button type="button" className="pr-accept" onClick={accept} disabled={busy}>
                  {busy ? t('promo.accepting') : t('promo.accept')}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="pr-done">
              <div className="pr-ring">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7A222E" strokeWidth="1.5" aria-hidden="true">
                  <path d="M4 12.5l5.5 5.5L20 7" />
                </svg>
              </div>
              <div className="pr-done-t" id="pr-dialog-title">
                {preview ? t('promo.previewDoneTitle') : t('promo.doneTitle')}
              </div>
              <div className="pr-done-s">{preview ? t('promo.previewDoneText') : t('promo.doneText')}</div>
              <div className="pr-done-b">
                {preview ? `+${formatPoints(promo.points, lang)}` : formatPoints(balance ?? 0, lang)}
              </div>
              <div className="pr-done-bl">
                {preview ? t('promo.previewBalanceLabel') : t('promo.balanceLabel')}
              </div>
            </div>
            <div className="pr-foot">
              <button type="button" className="pr-accept" onClick={onClose}>{t('promo.back')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `components/Promo/PromoPopup.tsx`**

```tsx
import { useCallback, useEffect, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { apiService } from '../../services/api';
import PromoDialog from './PromoDialog';
import { PROMO_SHOWN_KEY, type Promo } from './promo';

/**
 * Offers the live promo once per visit. "Visit" is this tab's session: the
 * flag lives in sessionStorage, so the offer returns when the member opens the
 * club again, and never on mere page changes. Claiming is what stops it for good.
 */
export default function PromoPopup() {
  const { user } = useAppContext();
  const [promo, setPromo] = useState<Promo | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let alreadyShown = false;
    try { alreadyShown = sessionStorage.getItem(PROMO_SHOWN_KEY) === '1'; } catch { /* storage blocked */ }
    if (alreadyShown) return;

    let cancelled = false;
    let timer: number | undefined;
    (async () => {
      try {
        const r = await apiService.get<Promo | null>('/store/promos/active');
        const active = r.data?.success ? r.data.data : null;
        if (cancelled || !active) return;
        try { sessionStorage.setItem(PROMO_SHOWN_KEY, '1'); } catch { /* storage blocked */ }
        // A short pause so the page is on screen before the popup.
        timer = window.setTimeout(() => { if (!cancelled) setPromo(active); }, 900);
      } catch {
        // No promo is better than an error over the club.
      }
    })();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [user?.id]);

  const close = useCallback(() => setPromo(null), []);
  if (!promo) return null;
  return <PromoDialog promo={promo} onClose={close} />;
}
```

- [ ] **Step 5: Create `hooks/usePointsVersion.ts` and export it**

```ts
import { useEffect, useState } from 'react';
import { POINTS_UPDATED_EVENT } from '../components/Promo/promo';

/**
 * A number that goes up each time points are credited elsewhere in the app
 * (the promo popup). Add it to the dependencies of an effect that loads a
 * balance so the page re-fetches without a reload.
 */
export function usePointsVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion(v => v + 1);
    window.addEventListener(POINTS_UPDATED_EVENT, bump);
    return () => window.removeEventListener(POINTS_UPDATED_EVENT, bump);
  }, []);
  return version;
}
```

Append to `hooks/index.ts`:

```ts
export { usePointsVersion } from './usePointsVersion';
```

- [ ] **Step 6: Mount the popup and keep it uncached**

`components/Layout/MainLayout.tsx`: add `import PromoPopup from '../Promo/PromoPopup';` after the `OnboardingWidget` import, and directly after `<OnboardingWidget />` add:

```tsx
      {/* Promo gift popup (z-index 12500, above the onboarding widget) */}
      <PromoPopup />
```

`services/api.ts`: in `NO_CACHE_PATTERNS`, after the `'/store/rewards',` entry and its comment, add:

```ts
  '/store/promos',   // the live promo disappears the moment it is claimed
```

- [ ] **Step 7: Re-fetch balances after a claim**

In each file add `import { usePointsVersion } from '../../hooks/usePointsVersion';` and `const pointsVersion = usePointsVersion();` among the component's other hooks (before any early `return`), then:

- `Dashboard.tsx`: the effect that calls `fetchDashboardData()` when `user?.id` is set — change its dependency array from `[user?.id]` to `[user?.id, pointsVersion]`. In the same file:
  - extend `interface Activity`'s `type` union with `| 'promo'`;
  - in the `recentActivity` mapping, change the `type:` expression so `promo_gift` maps to `'promo'`:
    ```ts
    type: (h.type === 'promo_gift' ? 'promo' : h.type === 'referral' ? 'referral' : h.type === 'collectible' ? 'collectible' : h.type === 'purchase' || h.type === 'deal_redeem' ? 'purchase' : 'product') as Activity['type'],
    ```
  - in `getActivityDotColor`, add `if (type === 'promo') return '#b8975a';` before the final `return`.
- `Rewards.tsx`: the effect whose body starts `const [balRes, histRes, vouRes] = await Promise.allSettled([` ends with `}, [t]);` — change that to `}, [t, pointsVersion]);`.
- `PointsStore.tsx`: after the effect that ends `}, [fetchDeals, fetchBalance]);` add:
  ```tsx
  useEffect(() => {
    if (pointsVersion) fetchBalance().catch(() => {});
  }, [pointsVersion, fetchBalance]);
  ```
- `Profile.tsx`: the `/* ── Load rewards balance ── */` effect — change `}, [user?.id]);` to `}, [user?.id, pointsVersion]);`.
- `Updates.tsx`: the effect that fetches `/api/store/rewards/balance` — change its `}, []);` to `}, [pointsVersion]);`.

- [ ] **Step 8: Add the `promo` strings to all five locales**

Save this script as `D:\Temp\claude\88bd4d06330df84e\ace768d3-93c1-4bbf-a98b-593a61dfd18d\scratchpad\promo-i18n-member.mjs` and run it from the repo root with `node <that path>`. It adds a top-level `promo` object to each locale and writes LF + 2-space JSON (the files round-trip identically through this format; git stores them as LF).

```js
import fs from 'fs';

const promo = {
  en: {
    window: '{{start}} to {{end}}', previewPrefix: 'Preview', pointsUnit: 'points',
    giftHint: 'Press the button below to claim your points',
    accept: 'Accept the gift', accepting: 'Adding your points…', close: 'Close',
    doneTitle: 'Points are yours',
    doneText: 'We have added them to your balance. They are ready to spend on anything in the reward catalogue.',
    balanceLabel: 'Your points balance', back: 'Back to the club',
    previewDoneTitle: 'This is where it lands',
    previewDoneText: "In the live popup the member's balance goes up straight away and the gift appears in their activity.",
    previewBalanceLabel: "Added to the member's balance",
    errors: { gone: 'This gift is no longer available.', failed: 'Your points could not be added. Please try again.' },
  },
  de: {
    window: '{{start}} bis {{end}}', previewPrefix: 'Vorschau', pointsUnit: 'Punkte',
    giftHint: 'Klicken Sie auf die Schaltfläche unten, um Ihre Punkte zu erhalten',
    accept: 'Geschenk annehmen', accepting: 'Punkte werden gutgeschrieben…', close: 'Schliessen',
    doneTitle: 'Die Punkte gehören Ihnen',
    doneText: 'Wir haben sie Ihrem Guthaben gutgeschrieben. Sie können sie für alles im Prämienkatalog einlösen.',
    balanceLabel: 'Ihr Punktestand', back: 'Zurück zum Club',
    previewDoneTitle: 'So sieht es danach aus',
    previewDoneText: 'Im echten Popup steigt der Punktestand des Mitglieds sofort, und das Geschenk erscheint in seinen Aktivitäten.',
    previewBalanceLabel: 'Dem Guthaben des Mitglieds gutgeschrieben',
    errors: { gone: 'Dieses Geschenk ist nicht mehr verfügbar.', failed: 'Ihre Punkte konnten nicht gutgeschrieben werden. Bitte versuchen Sie es erneut.' },
  },
  fr: {
    window: 'Du {{start}} au {{end}}', previewPrefix: 'Aperçu', pointsUnit: 'points',
    giftHint: 'Appuyez sur le bouton ci-dessous pour recevoir vos points',
    accept: 'Accepter le cadeau', accepting: 'Ajout de vos points…', close: 'Fermer',
    doneTitle: 'Les points sont à vous',
    doneText: 'Nous les avons ajoutés à votre solde. Vous pouvez les utiliser pour tout ce qui figure dans le catalogue de récompenses.',
    balanceLabel: 'Votre solde de points', back: 'Retour au club',
    previewDoneTitle: 'Voici ce qui se passe ensuite',
    previewDoneText: 'Dans la vraie fenêtre, le solde du membre augmente aussitôt et le cadeau apparaît dans son activité.',
    previewBalanceLabel: 'Ajoutés au solde du membre',
    errors: { gone: 'Ce cadeau n’est plus disponible.', failed: 'Vos points n’ont pas pu être ajoutés. Veuillez réessayer.' },
  },
  cs: {
    window: '{{start}} – {{end}}', previewPrefix: 'Náhled', pointsUnit: 'bodů',
    giftHint: 'Body získáte stisknutím tlačítka níže',
    accept: 'Přijmout dárek', accepting: 'Připisujeme body…', close: 'Zavřít',
    doneTitle: 'Body jsou vaše',
    doneText: 'Připsali jsme je k vašemu zůstatku. Můžete je použít na cokoli v katalogu odměn.',
    balanceLabel: 'Váš zůstatek bodů', back: 'Zpět do klubu',
    previewDoneTitle: 'Takhle to dopadne',
    previewDoneText: 'Ve skutečném okně se členovi zůstatek hned zvýší a dárek se objeví v jeho aktivitě.',
    previewBalanceLabel: 'Připsáno k zůstatku člena',
    errors: { gone: 'Tento dárek už není k dispozici.', failed: 'Body se nepodařilo připsat. Zkuste to prosím znovu.' },
  },
  zh: {
    window: '{{start}} 至 {{end}}', previewPrefix: '预览', pointsUnit: '积分',
    giftHint: '点击下方按钮领取您的积分',
    accept: '领取礼物', accepting: '正在添加积分…', close: '关闭',
    doneTitle: '积分已到账',
    doneText: '我们已将积分添加到您的余额中，可用于兑换奖励目录中的任何商品。',
    balanceLabel: '您的积分余额', back: '返回俱乐部',
    previewDoneTitle: '领取后的效果',
    previewDoneText: '在正式弹窗中，会员的余额会立即增加，礼物也会显示在其动态中。',
    previewBalanceLabel: '添加到会员余额',
    errors: { gone: '此礼物已不可领取。', failed: '积分添加失败，请重试。' },
  },
};

for (const [lang, strings] of Object.entries(promo)) {
  const path = `apps/frontend/src/i18n/locales/${lang}.json`;
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  data.promo = strings;
  fs.writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  console.log('updated', path);
}
```

Expected: five `updated …` lines; `git diff --stat` shows only additions in the five locale files.

- [ ] **Step 9: Type check and build**

From `apps/frontend`:
Run: `node node_modules/typescript/bin/tsc --noEmit -p .` → Expected: no output, exit 0.
Run: `node node_modules/vite/bin/vite.js build` → Expected: `✓ built in …` (the existing chunk-size warning is fine).

- [ ] **Step 10: Commit**

```bash
git add apps/frontend/src/components/Promo apps/frontend/src/hooks apps/frontend/src/components/Layout/MainLayout.tsx apps/frontend/src/services/api.ts apps/frontend/src/components/Pages/Dashboard.tsx apps/frontend/src/components/Pages/Rewards.tsx apps/frontend/src/components/Pages/PointsStore.tsx apps/frontend/src/components/Pages/Profile.tsx apps/frontend/src/components/Pages/Updates.tsx apps/frontend/src/i18n/locales
git commit -m "Show members the live promo gift once per visit and credit it on accept"
```

---

### Task 5: Promo Management in Admin → Store & Content

**Files:**
- Create: `apps/frontend/src/components/Promo/admin/promoAdminApi.ts`
- Create: `apps/frontend/src/components/Promo/admin/promoAdmin.css`
- Create: `apps/frontend/src/components/Promo/admin/PromoStatusBadge.tsx`
- Create: `apps/frontend/src/components/Promo/admin/PromoEditor.tsx`
- Create: `apps/frontend/src/components/Promo/admin/PromoClaims.tsx`
- Create: `apps/frontend/src/components/Promo/admin/PromoManager.tsx`
- Modify: `apps/frontend/src/components/Pages/AdminStore.tsx`, `apps/frontend/src/services/api.ts`, locale JSONs

**Interfaces:**
- Consumes: Task 3 admin HTTP routes; existing `POST /store/deals/admin/upload-image` (`{ image: dataUri }` → `{ data: { url } }`); Task 4 `PromoDialog` (`preview` prop), `promo.ts` helpers.
- Produces: `PromoManager` default export, rendered for tab key `promos`.

- [ ] **Step 1: Create `admin/promoAdminApi.ts`**

```ts
import { apiService } from '../../../services/api';
import type { Promo, PromoStatus } from '../promo';

export interface AdminPromo extends Promo {
  status: PromoStatus;
  claimCount: number;
  pointsGiven: number;
}

export interface PromoClaim {
  name: string;
  email: string;
  claimedAt: string;
  points: number;
}

export interface PromoInput {
  title: string;
  message: string;
  startsOn: string;
  endsOn: string;
  points: number;
  bannerUrl: string;
}

/** The server's own message for a refused request, if it sent one. */
export function serverError(err: any): string | null {
  const data = err?.response?.data;
  return data?.error || data?.detail || null;
}

export async function fetchPromos(): Promise<{ promos: AdminPromo[]; memberCount: number }> {
  const r = await apiService.get<{ promos: AdminPromo[]; memberCount: number }>('/store/admin/promos');
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'load failed');
  return r.data.data;
}

export async function savePromo(id: string | null, input: PromoInput): Promise<Promo> {
  const r = id
    ? await apiService.put<Promo>(`/store/admin/promos/${encodeURIComponent(id)}`, input)
    : await apiService.post<Promo>('/store/admin/promos', input);
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'save failed');
  return r.data.data;
}

export async function removePromo(id: string): Promise<void> {
  const r = await apiService.delete(`/store/admin/promos/${encodeURIComponent(id)}`);
  if (!r.data?.success) throw new Error(r.data?.error || 'remove failed');
}

export async function fetchClaims(id: string): Promise<PromoClaim[]> {
  const r = await apiService.get<PromoClaim[]>(`/store/admin/promos/${encodeURIComponent(id)}/claims`);
  if (!r.data?.success) throw new Error(r.data?.error || 'load failed');
  return r.data.data || [];
}

/** Same upload the Deals tab uses: JPG/PNG/WebP up to 8 MB, pinned to IPFS. */
export async function uploadBanner(dataUri: string): Promise<string> {
  const r = await apiService.post('/store/deals/admin/upload-image', { image: dataUri });
  const url = (r.data as any)?.data?.url;
  if (!url) throw new Error((r.data as any)?.error || 'no url');
  return url;
}
```

In `services/api.ts` `NO_CACHE_PATTERNS`, after the `'/store/promos',` line from Task 4 add:

```ts
  '/store/admin/promos', // claim counts change while the admin is looking
```

- [ ] **Step 2: Create `admin/promoAdmin.css` from the design**

Design admin rules are lines 1762–1893 and 1900–1911 (lines 1894–1899 style the design's own tab bar — skip them). From the repo root, in bash:

```bash
DESIGN="/c/Users/chris/Downloads/zai_experience_v2.promo.html"
OUT=apps/frontend/src/components/Promo/admin/promoAdmin.css
{
  cat <<'CSS'
/* Promo Management, from the zai_experience_v2 promo design (.pm-* and .pc-* rules).
   Tokens are scoped to the promo admin so they never leak into the app. */
.pm-scope, .pm-ov {
  --black: #0a0a0a; --white: #f5f4f0; --burgundy: #7A222E; --muted: #6a6a6a;
  --border: #e0ddd6; --surface: #f0ede6;
  font-family: 'Inter', sans-serif; color: var(--black);
}
.pm-scope *, .pm-ov * { box-sizing: border-box; }
CSS
  sed -n '1762,1893p;1900,1911p' "$DESIGN"
  cat <<'CSS'

/* Additions for the React version: list bar, badges, buttons, row layout */
.pm-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; flex-wrap: wrap; }
.pm-count { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.pm-bar-actions { display: flex; gap: 9px; align-items: center; flex-wrap: wrap; }
.pm-list { display: flex; flex-direction: column; gap: .6rem; }
.pm-ainfo { flex: 1; min-width: 0; }
.pm-aactions { display: flex; gap: .5rem; flex-shrink: 0; }
.pm-empty, .pm-notice { font-size: 12.5px; color: var(--muted); padding: 1rem 0; }
.pm-notice { padding: 0 0 1rem; color: var(--black); }
.pm-badge { font-size: 8px; letter-spacing: .16em; text-transform: uppercase; padding: 3px 7px; white-space: nowrap; font-weight: 500; }
.pm-badge.live { background: rgba(122,34,46,.07); color: var(--burgundy); border: 1px solid rgba(122,34,46,.3); }
.pm-badge.scheduled, .pm-badge.ended { background: var(--surface); color: var(--muted); border: 1px solid var(--border); }
.pm-btn { background: transparent; border: 1px solid var(--border); color: var(--muted); padding: 8px 16px; font-size: 9.5px;
  letter-spacing: .14em; text-transform: uppercase; cursor: pointer; font-family: 'Inter', sans-serif; transition: all .2s; }
.pm-btn:hover { color: var(--black); border-color: var(--black); }
.pm-btn.danger:hover { color: var(--burgundy); border-color: var(--burgundy); }
.pm-btn-primary { background: var(--burgundy); color: #fff; border: none; padding: 11px 22px; font-size: 11px; letter-spacing: .15em;
  text-transform: uppercase; cursor: pointer; font-family: 'Inter', sans-serif; transition: background .2s; }
.pm-btn-primary:hover { background: #9a2535; }
.pm-btn-primary:disabled, .pm-btn:disabled { opacity: .6; cursor: wait; }
.pm-form-error { margin-top: 1rem; font-size: 12px; color: var(--burgundy); }
.pm-sub { font-size: 10px; letter-spacing: .3em; text-transform: uppercase; color: var(--black); }
.pm-ov.open { display: flex; }
CSS
} > "$OUT"
grep -c "pm-\|pc-" "$OUT"
```

Expected: a count above 100.

- [ ] **Step 3: Create `admin/PromoStatusBadge.tsx`**

```tsx
import { useTranslation } from 'react-i18next';
import type { PromoStatus } from '../promo';

export default function PromoStatusBadge({ status }: { status: PromoStatus }) {
  const { t } = useTranslation();
  return <span className={`pm-badge ${status}`}>{t(`adminStore.promos.status.${status}`)}</span>;
}
```

- [ ] **Step 4: Create `admin/PromoEditor.tsx`**

```tsx
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PromoDialog from '../PromoDialog';
import { formatPoints, formatPromoDay, promoStatus, zurichToday } from '../promo';
import { type AdminPromo, savePromo, serverError, uploadBanner } from './promoAdminApi';

const QUICK_POINTS = [100, 250, 500, 1000];
const MAX_POINTS = 100_000;

interface Props {
  /** null = a new promo */
  promo: AdminPromo | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function PromoEditor({ promo, onClose, onSaved }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const today = zurichToday();
  const [title, setTitle] = useState(promo?.title ?? '');
  const [message, setMessage] = useState(promo?.message ?? '');
  const [startsOn, setStartsOn] = useState(promo?.startsOn ?? today);
  const [endsOn, setEndsOn] = useState(promo?.endsOn ?? today);
  const [points, setPoints] = useState(String(promo?.points ?? 250));
  const [bannerUrl, setBannerUrl] = useState(promo?.bannerUrl ?? '');
  const [bannerName, setBannerName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const pointsNumber = Number(points);
  const status = promoStatus({ startsOn, endsOn }, today);
  const claimCount = promo?.claimCount ?? 0;

  /** Same checks as the server, so the admin sees them before saving. */
  const check = (): string | null => {
    if (!title.trim()) return t('adminStore.promos.form.errors.titleRequired');
    if (endsOn < startsOn) return t('adminStore.promos.form.errors.endBeforeStart');
    if (!Number.isInteger(pointsNumber) || pointsNumber < 1 || pointsNumber > MAX_POINTS) {
      return t('adminStore.promos.form.errors.points');
    }
    return null;
  };

  const save = async () => {
    const problem = check();
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError(null);
    try {
      await savePromo(promo?.id ?? null, {
        title: title.trim(), message: message.trim(), startsOn, endsOn, points: pointsNumber, bannerUrl,
      });
      onSaved();
    } catch (err) {
      setError(serverError(err) || t('adminStore.promos.form.errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const preview = () => {
    if (!title.trim()) { setError(t('adminStore.promos.form.errors.titleRequired')); return; }
    setError(null);
    setPreviewing(true);
  };

  const pickBanner = async (file: File) => {
    setError(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError(t('adminStore.dealForm.imageUploadTypeError'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError(t('adminStore.dealForm.imageUploadSizeError'));
      return;
    }
    setUploading(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      setBannerUrl(await uploadBanner(dataUri));
      setBannerName(file.name);
    } catch (err) {
      setError(serverError(err) || t('adminStore.dealForm.imageUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const note = status === 'live'
    ? [t('adminStore.promos.form.noteLiveLead'), t('adminStore.promos.form.noteLive', { n: formatPoints(claimCount, lang) })]
    : status === 'scheduled'
      ? [t('adminStore.promos.form.noteScheduledLead'), t('adminStore.promos.form.noteScheduled', { date: formatPromoDay(startsOn, lang) })]
      : [t('adminStore.promos.form.noteEndedLead', { date: formatPromoDay(endsOn, lang) }), t('adminStore.promos.form.noteEnded', { n: formatPoints(claimCount, lang) })];

  return (
    <>
      <div className="pm-ov open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="pm-dlg" role="dialog" aria-modal="true" aria-labelledby="pm-editor-title">
          <div className="pm-dlg-h">
            <div className="pm-dlg-t" id="pm-editor-title">
              {promo ? t('adminStore.promos.form.editTitle') : t('adminStore.promos.form.newTitle')}
            </div>
            <button type="button" className="pm-dlg-x" onClick={onClose} aria-label={t('adminStore.promos.form.cancel')}>×</button>
          </div>

          <div className="pm-dlg-b">
            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-title">{t('adminStore.promos.form.title')}</label>
              <input id="pm-title" className="pm-in" maxLength={60} value={title}
                placeholder={t('adminStore.promos.form.titlePlaceholder')}
                onChange={e => setTitle(e.target.value)} autoFocus />
            </div>

            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-text">{t('adminStore.promos.form.message')}</label>
              <textarea id="pm-text" className="pm-ta" maxLength={400} value={message}
                placeholder={t('adminStore.promos.form.messagePlaceholder')}
                onChange={e => setMessage(e.target.value)} />
            </div>

            <div className="pm-row pm-two">
              <div>
                <label className="pm-l" htmlFor="pm-start">{t('adminStore.promos.form.starts')}</label>
                <input id="pm-start" type="date" className="pm-in" value={startsOn} onChange={e => setStartsOn(e.target.value)} />
              </div>
              <div>
                <label className="pm-l" htmlFor="pm-end">{t('adminStore.promos.form.ends')}</label>
                <input id="pm-end" type="date" className="pm-in" value={endsOn} onChange={e => setEndsOn(e.target.value)} />
              </div>
            </div>

            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-points">
                {t('adminStore.promos.form.points')} <span>{t('adminStore.promos.form.pointsHint')}</span>
              </label>
              <div className="pm-pts-row">
                <input id="pm-points" type="number" className="pm-in" min={1} max={MAX_POINTS} step={50}
                  value={points} onChange={e => setPoints(e.target.value)} />
                <div className="pm-quick">
                  {QUICK_POINTS.map(v => (
                    <button key={v} type="button" className={`pm-chip${pointsNumber === v ? ' on' : ''}`}
                      onClick={() => setPoints(String(v))}>
                      {formatPoints(v, lang)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pm-row">
              <label className="pm-l">
                {t('adminStore.promos.form.banner')} <span>{t('adminStore.promos.form.bannerHint')}</span>
              </label>
              <div className="pm-drop" role="button" tabIndex={0}
                onClick={() => !uploading && fileInput.current?.click()}
                onKeyDown={e => { if (e.key === 'Enter' && !uploading) fileInput.current?.click(); }}>
                {bannerUrl ? (
                  <div className="pm-prev">
                    <img src={bannerUrl} alt="" />
                    <div className="pm-prev-x" role="button" aria-label={t('adminStore.promos.form.removeBanner')}
                      onClick={e => { e.stopPropagation(); setBannerUrl(''); setBannerName(''); }}>×</div>
                    {bannerName && <div className="pm-prev-n">{bannerName}</div>}
                  </div>
                ) : (
                  <div className="pm-drop-empty">
                    <div className="pm-drop-i">
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#0a0a0a" strokeWidth="1.4" aria-hidden="true">
                        <rect x="1.8" y="3" width="12.4" height="10" /><path d="M1.8 10.5l3.4-3 2.6 2.3 2.8-3 3.6 3.7" /><circle cx="5.6" cy="6.2" r="1.1" />
                      </svg>
                    </div>
                    <div className="pm-drop-t">
                      {uploading ? t('adminStore.promos.form.uploading') : t('adminStore.promos.form.uploadBanner')}
                    </div>
                    <div className="pm-drop-s">{t('adminStore.promos.form.uploadHint')}</div>
                  </div>
                )}
              </div>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickBanner(f); }} />
            </div>

            <div className="pm-status-note"><b>{note[0]}</b> {note[1]}</div>
            {error && <div className="pm-form-error" role="alert">{error}</div>}
          </div>

          <div className="pm-dlg-f">
            <button type="button" className="pm-btn" onClick={preview}>{t('adminStore.promos.form.preview')}</button>
            <div style={{ flex: 1 }} />
            <button type="button" className="pm-btn" onClick={onClose}>{t('adminStore.promos.form.cancel')}</button>
            <button type="button" className="pm-btn-primary" onClick={save} disabled={saving || uploading}>
              {saving ? t('adminStore.promos.form.saving') : t('adminStore.promos.form.save')}
            </button>
          </div>
        </div>
      </div>

      {previewing && (
        <PromoDialog
          preview
          promo={{
            id: promo?.id ?? 'preview', title: title.trim(), message: message.trim(),
            startsOn, endsOn, points: Number.isFinite(pointsNumber) ? pointsNumber : 0, bannerUrl,
          }}
          onClose={() => setPreviewing(false)}
        />
      )}
    </>
  );
}
```

- [ ] **Step 5: Create `admin/PromoClaims.tsx`**

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatPoints, formatPromoDay, localeFor } from '../promo';
import PromoStatusBadge from './PromoStatusBadge';
import { type AdminPromo, fetchClaims, type PromoClaim } from './promoAdminApi';

interface Props {
  promo: AdminPromo;
  memberCount: number;
  onClose: () => void;
  onEdit: () => void;
}

export default function PromoClaims({ promo, memberCount, onClose, onEdit }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [claims, setClaims] = useState<PromoClaim[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchClaims(promo.id)
      .then(rows => { if (!cancelled) setClaims(rows); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [promo.id]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (claims || []).filter(c => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }, [claims, query]);

  const rate = memberCount ? Math.round((promo.claimCount / memberCount) * 1000) / 10 : 0;
  const eyebrow = promo.status === 'ended'
    ? t('adminStore.promos.endedOn', { date: formatPromoDay(promo.endsOn, lang) })
    : t(`adminStore.promos.status.${promo.status}`);
  const stat = (value: string, label: string) => (
    <div className="pc-s"><div className="pc-s-v">{value}</div><div className="pc-s-l">{label}</div></div>
  );

  return (
    <div className="pm-ov open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pm-dlg wide" role="dialog" aria-modal="true" aria-labelledby="pc-dialog-title">
        <div className="pm-dlg-h">
          <div>
            <div className="pm-dlg-eyebrow">{eyebrow}</div>
            <div className="pm-dlg-t" id="pc-dialog-title">{promo.title} <PromoStatusBadge status={promo.status} /></div>
          </div>
          <button type="button" className="pm-dlg-x" onClick={onClose} aria-label={t('adminStore.promos.claims.done')}>×</button>
        </div>

        <div className="pm-dlg-b">
          <div className="pc-top">
            {promo.bannerUrl && <img src={promo.bannerUrl} alt="" />}
            <div className="pc-top-t">
              {promo.message || t('adminStore.promos.claims.noText')}<br />
              <b>{t('adminStore.promos.window', { start: formatPromoDay(promo.startsOn, lang), end: formatPromoDay(promo.endsOn, lang) })}</b>
              {' · '}{t('adminStore.promos.claims.pointsPerMember', { points: formatPoints(promo.points, lang) })}
            </div>
          </div>

          <div className="pc-stats">
            {stat(formatPoints(promo.claimCount, lang), t('adminStore.promos.claims.statClaimed'))}
            {stat(formatPoints(promo.pointsGiven, lang), t('adminStore.promos.claims.statPointsGiven'))}
            {stat(`${rate.toLocaleString(localeFor(lang))}%`, t('adminStore.promos.claims.statOfMembers'))}
            {stat(promo.status === 'scheduled' ? '–' : formatPoints(promo.points, lang), t('adminStore.promos.claims.statEach'))}
          </div>

          <div className="pc-head">
            <div className="pm-sub">{t('adminStore.promos.claims.who')}</div>
            <input className="pm-in pc-search" value={query} placeholder={t('adminStore.promos.claims.search')}
              onChange={e => setQuery(e.target.value)} />
          </div>

          <div className="pc-table-wrap">
            <table className="pc-table">
              <thead>
                <tr>
                  <th>{t('adminStore.promos.claims.member')}</th>
                  <th>{t('adminStore.promos.claims.email')}</th>
                  <th>{t('adminStore.promos.claims.date')}</th>
                  <th className="r">{t('adminStore.promos.claims.points')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={`${c.email}-${c.claimedAt}-${i}`}>
                    <td className="m">{c.name}</td>
                    <td className="e">{c.email}</td>
                    <td>{new Date(c.claimedAt).toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="r">+{formatPoints(c.points, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {failed && <div className="pc-empty show">{t('adminStore.promos.claims.loadFailed')}</div>}
          {!failed && claims === null && <div className="pc-empty show">{t('adminStore.common.loading')}</div>}
          {!failed && claims !== null && rows.length === 0 && (
            <div className="pc-empty show">
              {claims.length === 0 ? t('adminStore.promos.claims.none') : t('adminStore.promos.claims.noMatch')}
            </div>
          )}
        </div>

        <div className="pm-dlg-f">
          <div style={{ flex: 1 }} />
          <button type="button" className="pm-btn" onClick={onEdit}>{t('adminStore.promos.claims.edit')}</button>
          <button type="button" className="pm-btn-primary" onClick={onClose}>{t('adminStore.promos.claims.done')}</button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create `admin/PromoManager.tsx`**

```tsx
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatPoints, formatPromoDay, PROMO_SHOWN_KEY } from '../promo';
import PromoClaims from './PromoClaims';
import PromoEditor from './PromoEditor';
import PromoStatusBadge from './PromoStatusBadge';
import { type AdminPromo, fetchPromos, removePromo } from './promoAdminApi';
import './promoAdmin.css';

export default function PromoManager() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [promos, setPromos] = useState<AdminPromo[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState<AdminPromo | 'new' | null>(null);
  const [viewing, setViewing] = useState<AdminPromo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const data = await fetchPromos();
      setPromos(data.promos);
      setMemberCount(data.memberCount);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (p: AdminPromo) => {
    if (!window.confirm(t('adminStore.promos.removeConfirm', { title: p.title }))) return;
    setNotice(null);
    try {
      await removePromo(p.id);
      await load();
    } catch {
      setNotice(t('adminStore.promos.removeFailed'));
    }
  };

  /** Lets the admin see the popup again in this tab. It cannot undo a claim. */
  const resetSeen = () => {
    try { sessionStorage.removeItem(PROMO_SHOWN_KEY); } catch { /* storage blocked */ }
    setNotice(t('adminStore.promos.resetSeenDone'));
  };

  const live = promos.filter(p => p.status === 'live').length;

  return (
    <div className="pm-scope">
      <div className="pm-bar">
        <div className="pm-count">{t('adminStore.promos.count', { count: promos.length, live })}</div>
        <div className="pm-bar-actions">
          <button type="button" className="pm-btn" onClick={resetSeen}>{t('adminStore.promos.resetSeen')}</button>
          <button type="button" className="pm-btn-primary" onClick={() => { setNotice(null); setEditing('new'); }}>
            {t('adminStore.promos.new')}
          </button>
        </div>
      </div>

      {notice && <div className="pm-notice" role="status">{notice}</div>}
      {loading && <div className="pm-empty">{t('adminStore.common.loading')}</div>}
      {!loading && loadFailed && <div className="pm-empty">{t('adminStore.promos.loadFailed')}</div>}
      {!loading && !loadFailed && promos.length === 0 && <div className="pm-empty">{t('adminStore.promos.empty')}</div>}

      <div className="pm-list">
        {promos.map(p => (
          <div key={p.id} className={`pm-arow${p.status === 'live' ? ' live' : ''}`} role="button" tabIndex={0}
            onClick={() => setViewing(p)} onKeyDown={e => { if (e.key === 'Enter') setViewing(p); }}>
            <div className="pm-athumb">
              {p.bannerUrl ? <img src={p.bannerUrl} alt="" /> : (
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#6a6a6a" strokeWidth="1.3" aria-hidden="true">
                  <rect x="1.8" y="3" width="12.4" height="10" /><path d="M1.8 10.5l3.4-3 2.6 2.3 2.8-3 3.6 3.7" />
                </svg>
              )}
            </div>
            <div className="pm-ainfo">
              <div className="pm-aname">{p.title}<PromoStatusBadge status={p.status} /></div>
              <div className="pm-ameta">
                {t('adminStore.promos.window', { start: formatPromoDay(p.startsOn, lang), end: formatPromoDay(p.endsOn, lang) })}
                {' · '}{t('adminStore.promos.pointsEach', { points: formatPoints(p.points, lang) })}
              </div>
            </div>
            <div className="pm-aclaims"><b>{formatPoints(p.claimCount, lang)}</b><span>{t('adminStore.promos.claimed')}</span></div>
            <div className="pm-aactions" onClick={e => e.stopPropagation()}>
              <button type="button" className="pm-btn" onClick={() => { setNotice(null); setEditing(p); }}>{t('adminStore.promos.edit')}</button>
              <button type="button" className="pm-btn danger" onClick={() => remove(p)}>{t('adminStore.promos.remove')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="pm-hint">{t('adminStore.promos.hint')}</div>

      {editing && (
        <PromoEditor
          promo={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      {viewing && (
        <PromoClaims
          promo={viewing}
          memberCount={memberCount}
          onClose={() => setViewing(null)}
          onEdit={() => { const p = viewing; setViewing(null); setEditing(p); }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 7: Add the tab to `AdminStore.tsx`**

- Add `import PromoManager from '../Promo/admin/PromoManager';` after the `usePendingOrders` import.
- Change the tab state type to `useState<'deals' | 'collectibles' | 'media' | 'points' | 'orders' | 'promos'>('deals')`.
- In the tab array, after `{ key: 'points', label: t('adminStore.tabs.points') },` add `{ key: 'promos', label: t('adminStore.tabs.promos') },`.
- After `{tab === 'media' && <MediaManager />}` add `{tab === 'promos' && <PromoManager />}`.

- [ ] **Step 8: Add the admin strings to all five locales**

Save as `D:\Temp\claude\88bd4d06330df84e\ace768d3-93c1-4bbf-a98b-593a61dfd18d\scratchpad\promo-i18n-admin.mjs` and run `node <that path>` from the repo root. It sets `adminStore.tabs.promos`, replaces `adminStore.header.subtitle`, and adds `adminStore.promos`.

```js
import fs from 'fs';

const t = {
  en: {
    tab: 'Promo Management',
    subtitle: 'Manage deals, collectible drops, media stories, orders and promo campaigns.',
    promos: {
      count: 'Promos: {{count}} · live: {{live}}',
      resetSeen: 'Reset seen flag',
      resetSeenDone: 'Done. Reload the club in this tab to see the popup again.',
      new: '+ New promo',
      hint: 'Click a promo to see who claimed it. The popup appears when a member opens the club inside the date window and comes back at each new visit until they accept, or the window closes. Accepting adds the points to their balance and their activity.',
      empty: 'No promos yet. Create one with “+ New promo”.',
      loadFailed: 'The promos could not be loaded.',
      removeFailed: 'The promo could not be removed.',
      status: { live: 'Live now', scheduled: 'Scheduled', ended: 'Ended' },
      endedOn: 'Ended {{date}}',
      window: '{{start}} to {{end}}',
      pointsEach: '{{points}} points each',
      claimed: 'claimed',
      edit: 'Edit',
      remove: 'Remove',
      removeConfirm: 'Remove “{{title}}”? Members will no longer see it. Points already given stay on their balance.',
      form: {
        newTitle: 'New promo', editTitle: 'Edit promo',
        title: 'Title of the promo', titlePlaceholder: 'The lifts are turning',
        message: 'Text of the promo', messagePlaceholder: 'Tell members what you are celebrating and what they are getting.',
        starts: 'Starts', ends: 'Ends',
        points: 'Points to give', pointsHint: 'each member, once',
        banner: 'Banner image', bannerHint: '1320 × 550 or wider',
        uploadBanner: 'Upload a banner', uploadHint: 'JPG, PNG or WebP, shown at the top of the popup',
        uploading: 'Uploading…', removeBanner: 'Remove the banner',
        preview: 'Preview popup', cancel: 'Cancel', save: 'Save promo', saving: 'Saving…',
        noteLiveLead: 'Live now.',
        noteLive: 'Members who open the club today see this popup, and anyone who closes it without accepting sees it again on their next visit. {{n}} have claimed it so far.',
        noteScheduledLead: 'Scheduled.',
        noteScheduled: 'Nothing shows to members until {{date}}.',
        noteEndedLead: 'Ended {{date}}.',
        noteEnded: '{{n}} members claimed it. Moving the dates makes it run again for members who have not claimed it.',
        errors: {
          titleRequired: 'Give the promo a title first.',
          endBeforeStart: 'The end date is before the start date.',
          points: 'Points must be a whole number from 1 to 100,000.',
          saveFailed: 'The promo could not be saved.',
        },
      },
      claims: {
        pointsPerMember: '{{points}} points per member', noText: 'No text yet.',
        statClaimed: 'Claimed', statPointsGiven: 'Points given', statOfMembers: 'Of members', statEach: 'Each',
        who: 'Who claimed it', search: 'Search a member',
        member: 'Member', email: 'Email', date: 'Claimed', points: 'Points',
        none: 'Nobody has claimed this one yet.', noMatch: 'No member matches that search.',
        loadFailed: 'The claims could not be loaded.',
        edit: 'Edit this promo', done: 'Done',
      },
    },
  },
  de: {
    tab: 'Promo-Verwaltung',
    subtitle: 'Verwalten Sie Angebote, Sammelkarten-Drops, Medienbeiträge, Bestellungen und Promo-Aktionen.',
    promos: {
      count: 'Promos: {{count}} · live: {{live}}',
      resetSeen: '„Gesehen“ zurücksetzen',
      resetSeenDone: 'Erledigt. Laden Sie den Club in diesem Tab neu, um das Popup wieder zu sehen.',
      new: '+ Neue Promo',
      hint: 'Klicken Sie auf eine Promo, um zu sehen, wer sie eingelöst hat. Das Popup erscheint, wenn ein Mitglied den Club im Aktionszeitraum öffnet, und kommt bei jedem neuen Besuch wieder, bis es angenommen wird oder der Zeitraum endet. Beim Annehmen werden die Punkte dem Guthaben und den Aktivitäten des Mitglieds gutgeschrieben.',
      empty: 'Noch keine Promos. Erstellen Sie eine mit „+ Neue Promo“.',
      loadFailed: 'Die Promos konnten nicht geladen werden.',
      removeFailed: 'Die Promo konnte nicht entfernt werden.',
      status: { live: 'Jetzt live', scheduled: 'Geplant', ended: 'Beendet' },
      endedOn: 'Beendet am {{date}}',
      window: '{{start}} bis {{end}}',
      pointsEach: '{{points}} Punkte pro Mitglied',
      claimed: 'eingelöst',
      edit: 'Bearbeiten',
      remove: 'Entfernen',
      removeConfirm: '„{{title}}“ entfernen? Mitglieder sehen sie dann nicht mehr. Bereits vergebene Punkte bleiben im Guthaben.',
      form: {
        newTitle: 'Neue Promo', editTitle: 'Promo bearbeiten',
        title: 'Titel der Promo', titlePlaceholder: 'Die Lifte laufen',
        message: 'Text der Promo', messagePlaceholder: 'Erzählen Sie den Mitgliedern, was Sie feiern und was sie erhalten.',
        starts: 'Beginn', ends: 'Ende',
        points: 'Zu vergebende Punkte', pointsHint: 'pro Mitglied, einmal',
        banner: 'Bannerbild', bannerHint: '1320 × 550 oder breiter',
        uploadBanner: 'Banner hochladen', uploadHint: 'JPG, PNG oder WebP, oben im Popup angezeigt',
        uploading: 'Wird hochgeladen…', removeBanner: 'Banner entfernen',
        preview: 'Popup-Vorschau', cancel: 'Abbrechen', save: 'Promo speichern', saving: 'Wird gespeichert…',
        noteLiveLead: 'Jetzt live.',
        noteLive: 'Mitglieder, die heute den Club öffnen, sehen dieses Popup. Wer es ohne Annehmen schliesst, sieht es beim nächsten Besuch wieder. Bisher eingelöst: {{n}}.',
        noteScheduledLead: 'Geplant.',
        noteScheduled: 'Mitglieder sehen nichts vor dem {{date}}.',
        noteEndedLead: 'Beendet am {{date}}.',
        noteEnded: 'Eingelöst von {{n}} Mitgliedern. Wenn Sie die Daten verschieben, läuft die Promo erneut für Mitglieder, die sie noch nicht eingelöst haben.',
        errors: {
          titleRequired: 'Geben Sie der Promo zuerst einen Titel.',
          endBeforeStart: 'Das Enddatum liegt vor dem Startdatum.',
          points: 'Die Punkte müssen eine ganze Zahl von 1 bis 100’000 sein.',
          saveFailed: 'Die Promo konnte nicht gespeichert werden.',
        },
      },
      claims: {
        pointsPerMember: '{{points}} Punkte pro Mitglied', noText: 'Noch kein Text.',
        statClaimed: 'Eingelöst', statPointsGiven: 'Vergebene Punkte', statOfMembers: 'Der Mitglieder', statEach: 'Pro Mitglied',
        who: 'Wer sie eingelöst hat', search: 'Mitglied suchen',
        member: 'Mitglied', email: 'E-Mail', date: 'Eingelöst', points: 'Punkte',
        none: 'Noch niemand hat diese Promo eingelöst.', noMatch: 'Kein Mitglied entspricht dieser Suche.',
        loadFailed: 'Die Einlösungen konnten nicht geladen werden.',
        edit: 'Diese Promo bearbeiten', done: 'Fertig',
      },
    },
  },
  fr: {
    tab: 'Gestion des promos',
    subtitle: 'Gérez les offres, les collectibles, les récits, les commandes et les campagnes promotionnelles.',
    promos: {
      count: 'Promos : {{count}} · en cours : {{live}}',
      resetSeen: 'Réinitialiser « vu »',
      resetSeenDone: 'C’est fait. Rechargez le club dans cet onglet pour revoir la fenêtre.',
      new: '+ Nouvelle promo',
      hint: 'Cliquez sur une promo pour voir qui l’a réclamée. La fenêtre s’affiche lorsqu’un membre ouvre le club pendant la période et revient à chaque nouvelle visite jusqu’à ce qu’il accepte, ou que la période se termine. En acceptant, les points sont ajoutés à son solde et à son activité.',
      empty: 'Aucune promo pour l’instant. Créez-en une avec « + Nouvelle promo ».',
      loadFailed: 'Les promos n’ont pas pu être chargées.',
      removeFailed: 'La promo n’a pas pu être retirée.',
      status: { live: 'En cours', scheduled: 'Programmée', ended: 'Terminée' },
      endedOn: 'Terminée le {{date}}',
      window: 'Du {{start}} au {{end}}',
      pointsEach: '{{points}} points chacun',
      claimed: 'réclamées',
      edit: 'Modifier',
      remove: 'Retirer',
      removeConfirm: 'Retirer « {{title}} » ? Les membres ne la verront plus. Les points déjà donnés restent sur leur solde.',
      form: {
        newTitle: 'Nouvelle promo', editTitle: 'Modifier la promo',
        title: 'Titre de la promo', titlePlaceholder: 'Les remontées tournent',
        message: 'Texte de la promo', messagePlaceholder: 'Dites aux membres ce que vous célébrez et ce qu’ils reçoivent.',
        starts: 'Début', ends: 'Fin',
        points: 'Points à offrir', pointsHint: 'par membre, une fois',
        banner: 'Image de bannière', bannerHint: '1320 × 550 ou plus large',
        uploadBanner: 'Importer une bannière', uploadHint: 'JPG, PNG ou WebP, affichée en haut de la fenêtre',
        uploading: 'Importation…', removeBanner: 'Retirer la bannière',
        preview: 'Aperçu de la fenêtre', cancel: 'Annuler', save: 'Enregistrer la promo', saving: 'Enregistrement…',
        noteLiveLead: 'En cours.',
        noteLive: 'Les membres qui ouvrent le club aujourd’hui voient cette fenêtre, et ceux qui la ferment sans accepter la revoient à leur prochaine visite. Réclamée {{n}} fois jusqu’ici.',
        noteScheduledLead: 'Programmée.',
        noteScheduled: 'Rien ne s’affiche aux membres avant le {{date}}.',
        noteEndedLead: 'Terminée le {{date}}.',
        noteEnded: 'Réclamée par {{n}} membres. Déplacer les dates la relance pour les membres qui ne l’ont pas réclamée.',
        errors: {
          titleRequired: 'Donnez d’abord un titre à la promo.',
          endBeforeStart: 'La date de fin est antérieure à la date de début.',
          points: 'Les points doivent être un nombre entier de 1 à 100 000.',
          saveFailed: 'La promo n’a pas pu être enregistrée.',
        },
      },
      claims: {
        pointsPerMember: '{{points}} points par membre', noText: 'Pas encore de texte.',
        statClaimed: 'Réclamées', statPointsGiven: 'Points donnés', statOfMembers: 'Des membres', statEach: 'Chacun',
        who: 'Qui l’a réclamée', search: 'Rechercher un membre',
        member: 'Membre', email: 'E-mail', date: 'Réclamée le', points: 'Points',
        none: 'Personne ne l’a encore réclamée.', noMatch: 'Aucun membre ne correspond à cette recherche.',
        loadFailed: 'Les réclamations n’ont pas pu être chargées.',
        edit: 'Modifier cette promo', done: 'Terminé',
      },
    },
  },
  cs: {
    tab: 'Správa promo akcí',
    subtitle: 'Spravujte nabídky, sběratelské dropy, mediální příběhy, objednávky a promo akce.',
    promos: {
      count: 'Promo akce: {{count}} · aktivní: {{live}}',
      resetSeen: 'Resetovat „zobrazeno“',
      resetSeenDone: 'Hotovo. Znovu načtěte klub v této záložce a okno se zobrazí znovu.',
      new: '+ Nová promo akce',
      hint: 'Kliknutím na promo akci zobrazíte, kdo ji uplatnil. Okno se zobrazí, když člen otevře klub v období akce, a při každé další návštěvě se vrací, dokud dárek nepřijme nebo období neskončí. Přijetím se body připíší k jeho zůstatku a do jeho aktivity.',
      empty: 'Zatím žádné promo akce. Vytvořte jednu tlačítkem „+ Nová promo akce“.',
      loadFailed: 'Promo akce se nepodařilo načíst.',
      removeFailed: 'Promo akci se nepodařilo odstranit.',
      status: { live: 'Právě běží', scheduled: 'Naplánováno', ended: 'Skončeno' },
      endedOn: 'Skončeno {{date}}',
      window: '{{start}} – {{end}}',
      pointsEach: '{{points}} bodů pro každého',
      claimed: 'uplatněno',
      edit: 'Upravit',
      remove: 'Odstranit',
      removeConfirm: 'Odstranit „{{title}}“? Členové ji už neuvidí. Již udělené body jim zůstanou.',
      form: {
        newTitle: 'Nová promo akce', editTitle: 'Upravit promo akci',
        title: 'Název promo akce', titlePlaceholder: 'Lanovky jezdí',
        message: 'Text promo akce', messagePlaceholder: 'Napište členům, co slavíte a co dostanou.',
        starts: 'Začátek', ends: 'Konec',
        points: 'Body k udělení', pointsHint: 'každému členovi, jednou',
        banner: 'Obrázek banneru', bannerHint: '1320 × 550 nebo širší',
        uploadBanner: 'Nahrát banner', uploadHint: 'JPG, PNG nebo WebP, zobrazí se nahoře v okně',
        uploading: 'Nahrávání…', removeBanner: 'Odstranit banner',
        preview: 'Náhled okna', cancel: 'Zrušit', save: 'Uložit promo akci', saving: 'Ukládání…',
        noteLiveLead: 'Právě běží.',
        noteLive: 'Členové, kteří dnes otevřou klub, uvidí toto okno, a kdo ho zavře bez přijetí, uvidí ho znovu při příští návštěvě. Zatím uplatněno: {{n}}.',
        noteScheduledLead: 'Naplánováno.',
        noteScheduled: 'Členům se nic nezobrazí před {{date}}.',
        noteEndedLead: 'Skončeno {{date}}.',
        noteEnded: 'Uplatněno členy: {{n}}. Posunutím dat se akce znovu spustí pro členy, kteří ji neuplatnili.',
        errors: {
          titleRequired: 'Nejprve zadejte název promo akce.',
          endBeforeStart: 'Datum konce je před datem začátku.',
          points: 'Body musí být celé číslo od 1 do 100 000.',
          saveFailed: 'Promo akci se nepodařilo uložit.',
        },
      },
      claims: {
        pointsPerMember: '{{points}} bodů na člena', noText: 'Zatím bez textu.',
        statClaimed: 'Uplatněno', statPointsGiven: 'Uděleno bodů', statOfMembers: 'Ze členů', statEach: 'Každému',
        who: 'Kdo ji uplatnil', search: 'Hledat člena',
        member: 'Člen', email: 'E-mail', date: 'Uplatněno', points: 'Body',
        none: 'Zatím ji nikdo neuplatnil.', noMatch: 'Hledání neodpovídá žádný člen.',
        loadFailed: 'Uplatnění se nepodařilo načíst.',
        edit: 'Upravit tuto promo akci', done: 'Hotovo',
      },
    },
  },
  zh: {
    tab: '促销管理',
    subtitle: '管理优惠活动、收藏卡系列、媒体报道、订单和促销活动。',
    promos: {
      count: '促销活动：{{count}} · 进行中：{{live}}',
      resetSeen: '重置“已显示”标记',
      resetSeenDone: '完成。在此标签页重新加载俱乐部即可再次看到弹窗。',
      new: '+ 新建促销',
      hint: '点击促销可查看领取人。会员在活动期间打开俱乐部时会看到弹窗，每次新访问都会再次出现，直到领取或活动结束。领取后积分会添加到其余额和动态中。',
      empty: '暂无促销。点击“+ 新建促销”创建。',
      loadFailed: '无法加载促销。',
      removeFailed: '无法移除该促销。',
      status: { live: '进行中', scheduled: '已排期', ended: '已结束' },
      endedOn: '已于 {{date}} 结束',
      window: '{{start}} 至 {{end}}',
      pointsEach: '每人 {{points}} 积分',
      claimed: '已领取',
      edit: '编辑',
      remove: '移除',
      removeConfirm: '移除“{{title}}”？会员将不再看到它。已发放的积分保留在其余额中。',
      form: {
        newTitle: '新建促销', editTitle: '编辑促销',
        title: '促销标题', titlePlaceholder: '缆车开动了',
        message: '促销文案', messagePlaceholder: '告诉会员您在庆祝什么，以及他们将获得什么。',
        starts: '开始', ends: '结束',
        points: '赠送积分', pointsHint: '每位会员一次',
        banner: '横幅图片', bannerHint: '1320 × 550 或更宽',
        uploadBanner: '上传横幅', uploadHint: 'JPG、PNG 或 WebP，显示在弹窗顶部',
        uploading: '上传中…', removeBanner: '移除横幅',
        preview: '预览弹窗', cancel: '取消', save: '保存促销', saving: '保存中…',
        noteLiveLead: '进行中。',
        noteLive: '今天打开俱乐部的会员会看到此弹窗，未领取就关闭的会员下次访问时会再次看到。目前已领取 {{n}} 次。',
        noteScheduledLead: '已排期。',
        noteScheduled: '{{date}} 之前不会向会员显示。',
        noteEndedLead: '已于 {{date}} 结束。',
        noteEnded: '共有 {{n}} 位会员领取。调整日期后，未领取的会员将再次看到它。',
        errors: {
          titleRequired: '请先填写促销标题。',
          endBeforeStart: '结束日期早于开始日期。',
          points: '积分必须是 1 到 100,000 之间的整数。',
          saveFailed: '无法保存促销。',
        },
      },
      claims: {
        pointsPerMember: '每位会员 {{points}} 积分', noText: '暂无文案。',
        statClaimed: '已领取', statPointsGiven: '已发放积分', statOfMembers: '会员占比', statEach: '每人',
        who: '领取人', search: '搜索会员',
        member: '会员', email: '邮箱', date: '领取时间', points: '积分',
        none: '还没有人领取。', noMatch: '没有匹配的会员。',
        loadFailed: '无法加载领取记录。',
        edit: '编辑此促销', done: '完成',
      },
    },
  },
};

for (const [lang, s] of Object.entries(t)) {
  const path = `apps/frontend/src/i18n/locales/${lang}.json`;
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  data.adminStore.tabs.promos = s.tab;
  data.adminStore.header.subtitle = s.subtitle;
  data.adminStore.promos = s.promos;
  fs.writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  console.log('updated', path);
}
```

Note on `count`: in `adminStore.promos.count` i18next treats `count` as a plural selector and, with no `_one`/`_other` keys present, falls back to the plain key — intended. `noteLive`/`noteEnded` use `{{n}}` instead because they receive an already formatted string ("1’480").

- [ ] **Step 9: Type check and build**

From `apps/frontend`:
Run: `node node_modules/typescript/bin/tsc --noEmit -p .` → Expected: exit 0.
Run: `node node_modules/vite/bin/vite.js build` → Expected: `✓ built in …`.

- [ ] **Step 10: Commit**

```bash
git add apps/frontend/src/components/Promo/admin apps/frontend/src/components/Pages/AdminStore.tsx apps/frontend/src/services/api.ts apps/frontend/src/i18n/locales
git commit -m "Add Promo Management to Store & Content"
```

---

### Task 6: Check it end to end on a local copy

No code unless a defect is found (fix it in the task where it belongs, re-run that task's checks, commit with a message describing the fix). The controller runs this, not a subagent, because it drives the browser.

**Files:** none (scratch only).

- [ ] **Step 1: Start a local Zai against the test database**

The test container from Task 2 is the database. Build the frontend (`node node_modules/vite/bin/vite.js build` in `apps/frontend`, output `apps/frontend/dist`, git-ignored). Start the server from the repo root in the background with test-only values (never real secrets):

```bash
DATABASE_URL=postgres://zai:zai@127.0.0.1:55440/zai_test JWT_SECRET=local-only-test-secret-0123456789abcdef0123456789abcdef0123456789ab PORT=3100 node server.js
```

Expected: `[ZAI] Server running on port 3100`; `curl -s localhost:3100/api/health` answers.

- [ ] **Step 2: Create a local admin and a member session**

```bash
docker exec zai-test-pg psql -U zai -d zai_test -c "INSERT INTO user_profiles (user_id, name, email) VALUES ('local-admin','Local Admin','admin@example.com'),('local-member','Local Member','member@example.com') ON CONFLICT DO NOTHING; INSERT INTO user_roles (user_id, role) VALUES ('local-admin','admin') ON CONFLICT (user_id) DO UPDATE SET role='admin';"
```

Mint tokens with the same test secret (repo root):

```bash
JWT_SECRET=local-only-test-secret-0123456789abcdef0123456789abcdef0123456789ab node -e "const j=require('jsonwebtoken');for(const id of ['local-admin','local-member'])console.log(id, j.sign({userId:id},process.env.JWT_SECRET,{expiresIn:'8h'}))"
```

In the in-app browser at `http://localhost:3100`, set `localStorage.zai_token` to the admin token and `localStorage.zai_user` to `{"id":"local-admin","role":"admin","name":"Local Admin","email":"admin@example.com","language":"en"}`, then reload.

- [ ] **Step 3: Admin checks (desktop width, then 390 px)**

At `/admin/store` → **Promo Management**:
- Empty list shows the empty text; **+ New promo** opens the editor with today's dates and 250 points; chips set the points.
- Save with no title → "Give the promo a title first."; end before start → the date error.
- Upload is expected to fail locally (no Pinata key) with the server's message — confirm the error shows and the editor stays usable.
- **Preview popup** shows the popup with "Preview ·", Accept shows "This is where it lands" and no ledger row is written (`SELECT count(*) FROM points_ledger WHERE type='promo_gift'` → 0).
- Save → the row shows "Live now", "0 claimed"; a second promo dated in the future shows "Scheduled" below it; one in the past shows "Ended" last.
- Row click opens the claims window: stats 0 / 0 / 0% / 250, "Nobody has claimed this one yet."; **Edit this promo** opens the editor.
- Remove asks for confirmation and the row disappears.
- Switch the language to German and French: tab label, list, editor and claims window are translated.

- [ ] **Step 4: Member checks**

Switch the browser session to `local-member` (token + `zai_user` with `"role":"member"`), clear sessionStorage, open `/dashboard`:
- The popup appears after about a second; navigating to another page does not show it again.
- Close with × → nothing written. Open a new tab (new session) → the popup is back.
- **Accept the gift** → "Points are yours" with the balance (250 if the member had none); the dashboard activity shows "Promo gift: <title>" with +250 and the gold dot; Rewards and the points store show the new balance without a reload.
- New tab again → no popup (claimed). Admin list now shows "1 claimed", the claims window lists Local Member with today's date.
- At 390 px wide the popup is a centred card and the button stays visible.

- [ ] **Step 5: Clean up**

Stop the server (by its PID, never by process name), and remove the container when finished with all tasks: `docker rm -f zai-test-pg`. Delete `apps/frontend/dist` if it did not exist before.
