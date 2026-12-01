import { randomUUID } from 'crypto';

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

    // Read on this client, not pool: holding it while asking the pool for
    // another connection can deadlock once more claims run than the pool has.
    const bal = await client.query(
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
