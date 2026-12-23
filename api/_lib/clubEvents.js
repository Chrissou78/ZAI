import { randomUUID } from 'crypto';
import { TIERS } from '../points.js';

/*
 * Club events kept in the club database (no longer read from Engage/WalletTwo).
 * One `events` table feeds both sites: show_in_club / show_on_main say where an
 * event appears. Registrations live in event_registrations; paid places still
 * go through Stripe and event_payments (api/events/[...path].js).
 */

export const GALLERY_MAX = 4;
const IMAGE_RE = /^(https:\/\/|\/)\S+$/;
const TIER_KEYS = TIERS.map((t) => t.key);

/* ── text ─────────────────────────────────────────────────── */

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * The plain description as the HTML the club page shows (it renders it as HTML):
 * escaped, line breaks kept, a blank line as a paragraph gap.
 */
export function plainToHtml(text) {
  if (!text) return '';
  return String(text).replace(/\r\n/g, '\n').trim()
    .split(/\n{2,}/)
    .map((p) => escapeHtml(p).replace(/\n/g, '<br/>'))
    .join('<br/><br/>');
}

/** Engage stored text as BlockNote JSON; this keeps its words as plain paragraphs. */
export function blockNoteToPlain(raw) {
  if (!raw) return '';
  if (typeof raw === 'string' && !raw.trim().startsWith('[')) return raw.trim();
  let blocks;
  try {
    blocks = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return String(raw).trim();
  }
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((b) => {
      const text = Array.isArray(b?.content) ? b.content.map((c) => c?.text || '').join('').trim() : '';
      if (!text) return '';
      return b.type === 'bulletListItem' ? `• ${text}` : text;
    })
    .filter(Boolean)
    .join('\n\n');
}

/** Program lines: one item per line. */
export const programLines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);

/* ── tiers ────────────────────────────────────────────────── */

export const tierName = (key) => TIERS.find((t) => t.key === key)?.name ?? key;

/**
 * True when a member with this many points may register. 'all' (and any value
 * that is not a tier, from before tiers were checked) lets everyone in.
 */
export function tierAllows(eventTier, points) {
  const need = TIER_KEYS.indexOf(eventTier);
  if (need < 0) return true;
  const n = Number(points) || 0;
  return n >= TIERS[need].min;
}

/** The member's points balance (same sum as the store's getBalance). */
export async function pointsOf(db, userId) {
  const r = await db.query('SELECT COALESCE(SUM(amount), 0)::int AS balance FROM points_ledger WHERE user_id = $1', [userId]);
  return r.rows[0].balance;
}

/* ── admin input ──────────────────────────────────────────── */

const money = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000 ? Math.round(v * 100) / 100 : null);

/** Validate an admin events body. Returns { ok, value } or { ok:false, error }. */
export function validateEventInput(b, { partial }) {
  const o = b || {};
  const v = {};
  const bad = (error) => ({ ok: false, error });
  const text = (k, max) => {
    if (o[k] === undefined) return true;
    if (typeof o[k] !== 'string' || o[k].length > max) return false;
    v[k] = o[k].trim();
    return true;
  };
  if (!text('title', 200) || !text('location', 300) || !text('description', 10000)
      || !text('tag', 40) || !text('tier', 40) || !text('program', 5000)) return bad('Text fields are too long or not text');
  if (v.tier !== undefined) {
    if (!v.tier) v.tier = 'all';
    if (v.tier !== 'all' && !TIER_KEYS.includes(v.tier)) return bad('Unknown tier');
  }
  if (o.image_url !== undefined) {
    if (o.image_url === null || o.image_url === '') v.image_url = null;
    else if (typeof o.image_url !== 'string' || !IMAGE_RE.test(o.image_url)) {
      return bad('Image must be an https URL or a path');
    } else v.image_url = o.image_url;
  }
  if (o.gallery !== undefined) {
    if (!Array.isArray(o.gallery) || o.gallery.some((g) => typeof g !== 'string')) return bad('Gallery must be a list of images');
    const g = o.gallery.map((s) => s.trim()).filter(Boolean);
    if (g.length > GALLERY_MAX) return bad(`At most ${GALLERY_MAX} extra images`);
    if (g.some((s) => !IMAGE_RE.test(s))) return bad('Image must be an https URL or a path');
    v.gallery = g;
  }
  const when = (k) => {
    if (o[k] === undefined) return true;
    if (k === 'end_date' && (o[k] === null || o[k] === '')) { v[k] = null; return true; }
    const d = new Date(o[k]);
    if (typeof o[k] !== 'string' || Number.isNaN(d.getTime())) return false;
    v[k] = d.toISOString();
    return true;
  };
  if (!when('date')) return bad('Date is not valid');
  if (!when('end_date')) return bad('End date is not valid');
  if (v.end_date && v.date && v.end_date < v.date) return bad('The end is before the start');
  if (o.max_attendees !== undefined) {
    if (!Number.isInteger(o.max_attendees) || o.max_attendees < 0 || o.max_attendees > 100000) {
      return bad('Max attendees must be a whole number');
    }
    v.max_attendees = o.max_attendees;
  }
  for (const k of ['show_on_main', 'show_in_club']) {
    if (o[k] === undefined) continue;
    if (typeof o[k] !== 'boolean') return bad(`${k} must be true or false`);
    v[k] = o[k];
  }
  if (o.price_chf !== undefined) {
    const p = money(o.price_chf);
    if (p === null) return bad('Price must be a number of francs, 0 for free');
    v.price_chf = p;
  }
  if (o.discount_price_chf !== undefined) {
    if (o.discount_price_chf === null) v.discount_price_chf = null;
    else {
      const d = money(o.discount_price_chf);
      if (d === null || d <= 0) return bad('Discount price must be above 0');
      v.discount_price_chf = d;
    }
  }
  if (v.discount_price_chf != null) {
    if (v.price_chf === undefined) return bad('Send the price with the discount price');
    if (v.discount_price_chf >= v.price_chf) return bad('The discount price must be below the price');
  }
  if (!partial && (!v.title || !v.date)) return bad('Title and date are required');
  if (partial && v.title === '') return bad('Title cannot be empty');
  return { ok: true, value: v };
}

/* ── club response ────────────────────────────────────────── */

const num = (v) => (v == null ? null : Number(v));
const iso = (d) => (d ? new Date(d).toISOString() : null);

/** A row (with registered / attendees) in the shape the club's Events page reads. */
export function toClubEvent(row) {
  const start = iso(row.date);
  const max = Number(row.max_attendees) || 0;
  const attendees = Number(row.attendees) || 0;
  return {
    id: row.id,
    title: row.title,
    name: row.title,
    description: plainToHtml(row.description),
    program: programLines(row.program),
    location: row.location || '',
    date: start,
    startDate: start,
    endDate: iso(row.end_date),
    status: new Date(row.date) > new Date() ? 'upcoming' : 'past',
    tag: row.tag || 'community',
    tier: row.tier || 'all',
    coverImage: row.image_url || null,
    galleryImages: Array.isArray(row.gallery) ? row.gallery : [],
    maxAttendees: max || null,
    totalAttendees: attendees,
    full: max > 0 && attendees >= max,
    price: num(row.price_chf) || 0,
    currency: 'CHF',
    discountPrice: num(row.discount_price_chf),
    discountPercentage: null,
    contractRequiredToAttend: [],
    contractRequiredToDiscount: [],
    chainId: null,
    registered: row.registered === true,
  };
}

/** What a member pays before a voucher: the discount price when there is one. */
export const listPrice = (row) => Number(row.discount_price_chf ?? row.price_chf ?? 0) || 0;

const CLUB_SELECT = `
  SELECT e.*,
         (SELECT COUNT(*)::int FROM event_registrations r WHERE r.event_id = e.id) AS attendees,
         EXISTS (SELECT 1 FROM event_registrations r WHERE r.event_id = e.id AND r.user_id = $1) AS registered
    FROM events e`;

/** Club-visible events: upcoming soonest first, then past most recent first. */
export async function listClubEvents(db, userId) {
  const r = await db.query(`${CLUB_SELECT} WHERE e.show_in_club ORDER BY e.date`, [userId || '']);
  const rows = r.rows.map(toClubEvent);
  const up = rows.filter((e) => e.status === 'upcoming');
  const past = rows.filter((e) => e.status === 'past').reverse();
  return [...up, ...past];
}

/** Shown on either site: the club or the main site. Hidden events take no registrations. */
const SHOWN = '(show_in_club OR show_on_main)';

/**
 * One event row (with attendees / registered) that members may register for, or null:
 * a club event or a main-site event (the main site registers its visitors through these routes).
 */
export async function clubEventRow(db, id, userId) {
  const r = await db.query(`${CLUB_SELECT} WHERE e.id = $2 AND (e.show_in_club OR e.show_on_main)`, [userId || '', id]);
  return r.rows[0] ?? null;
}

/* ── registrations ────────────────────────────────────────── */

/**
 * Adds a registration. The event row is locked so two members cannot both take
 * the last place. Returns 'ok' | 'already' | 'full' | 'not_found'.
 * `ignoreCapacity`: a confirmed payment or a team member adding someone.
 * `shownOnly`: only an event shown on the club or the main site (false: a hidden one too).
 */
export async function addRegistration(db, eventId, userId, { name = '', email = '', addedBy = null, ignoreCapacity = false, shownOnly = true } = {}) {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const e = (await c.query(
      `SELECT max_attendees FROM events WHERE id = $1 ${shownOnly ? `AND ${SHOWN}` : ''} FOR UPDATE`, [eventId])).rows[0];
    if (!e) { await c.query('ROLLBACK'); return 'not_found'; }
    const has = await c.query('SELECT 1 FROM event_registrations WHERE event_id = $1 AND user_id = $2', [eventId, userId]);
    if (has.rowCount) { await c.query('ROLLBACK'); return 'already'; }
    const max = Number(e.max_attendees) || 0;
    if (max > 0 && !ignoreCapacity) {
      const n = (await c.query('SELECT COUNT(*)::int AS n FROM event_registrations WHERE event_id = $1', [eventId])).rows[0].n;
      if (n >= max) { await c.query('ROLLBACK'); return 'full'; }
    }
    await c.query(
      `INSERT INTO event_registrations (id, event_id, user_id, name, email, added_by) VALUES ($1,$2,$3,$4,$5,$6)`,
      [randomUUID(), eventId, userId, name, email, addedBy]);
    await c.query('COMMIT');
    return 'ok';
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

export async function isRegistered(db, eventId, userId) {
  return (await db.query('SELECT 1 FROM event_registrations WHERE event_id = $1 AND user_id = $2', [eventId, userId])).rowCount > 0;
}

/** True when a row was removed. */
export async function removeRegistration(db, eventId, userId) {
  return (await db.query('DELETE FROM event_registrations WHERE event_id = $1 AND user_id = $2', [eventId, userId])).rowCount > 0;
}

/**
 * Deletes an event for good, with its registrations; payment records stay.
 * Refused while someone still registered has paid ('paid': their money would be left
 * without an event) or while a collectible is reserved for its attendees ('collectible').
 * The row is locked, as in addRegistration, so nobody registers in between.
 * Returns 'ok' | 'not_found' | 'paid' | 'collectible'.
 */
export async function deleteEvent(db, id) {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    const stop = async (why) => { await c.query('ROLLBACK'); return why; };
    if (!(await c.query('SELECT 1 FROM events WHERE id = $1 FOR UPDATE', [id])).rowCount) return await stop('not_found');
    const paid = await c.query(
      `SELECT 1 FROM event_registrations r JOIN event_payments p ON p.event_id = r.event_id AND p.user_id = r.user_id
        WHERE r.event_id = $1 AND p.status IN ('paid', 'refund_failed') LIMIT 1`, [id]);
    if (paid.rowCount) return await stop('paid');
    const card = await c.query('SELECT 1 FROM collectible_cards WHERE requires_event_id = $1 LIMIT 1', [id]);
    if (card.rowCount) return await stop('collectible');
    await c.query('DELETE FROM events WHERE id = $1', [id]);   // registrations go with it (ON DELETE CASCADE)
    await c.query('COMMIT');
    return 'ok';
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** The attendee list for the admin: profile names first, then what was saved at registration. */
export async function listAttendees(db, eventId) {
  const r = await db.query(`
    SELECT r.user_id, r.registered_at, r.added_by,
           COALESCE(NULLIF(TRIM(p.name), ''), NULLIF(TRIM(CONCAT(p.given_name, ' ', p.family_name)), ''), NULLIF(r.name, '')) AS name,
           COALESCE(NULLIF(p.email, ''), NULLIF(r.email, '')) AS email,
           (SELECT amount_chf FROM event_payments x
             WHERE x.event_id = r.event_id AND x.user_id = r.user_id AND x.status IN ('paid', 'refund_failed')
             ORDER BY x.created_at DESC LIMIT 1) AS paid
      FROM event_registrations r
      LEFT JOIN user_profiles p ON p.user_id = r.user_id
     WHERE r.event_id = $1
     ORDER BY r.registered_at, r.user_id`, [eventId]);
  return r.rows.map((x) => ({
    userId: x.user_id,
    name: x.name || '',
    email: x.email || '',
    registeredAt: iso(x.registered_at),
    amountPaid: num(x.paid) || 0,
    addedBy: x.added_by || null,
  }));
}

/* ── one-time import from Engage (WalletTwo) ──────────────── */

const httpsImage = (s) => typeof s === 'string' && /^https:\/\/\S+$/.test(s.trim());

/**
 * Copies Engage's events (same ids, so existing event_payments still match) and
 * their attendees, marked Experience Club only. Events already here are skipped.
 * `w2` is (path) => { status, data }. `people` maps a user id to { name, email }.
 */
export async function importFromEngage(db, w2, people = new Map()) {
  const list = await w2('/event');
  if (list.status >= 400 || !Array.isArray(list.data?.events)) {
    const err = new Error('engage_unavailable');
    err.code = 'engage_unavailable';
    throw err;
  }
  let imported = 0; let skipped = 0; let attendees = 0;
  for (const e of list.data.events) {
    if (!e?.id || !e.startDate) { skipped++; continue; }
    const exists = await db.query('SELECT 1 FROM events WHERE id = $1', [String(e.id)]);
    if (exists.rowCount) { skipped++; continue; }
    const price = Math.max(0, Number(e.price) || 0);
    const discount = Number(e.discountPrice) > 0 && Number(e.discountPrice) < price ? Number(e.discountPrice) : null;
    const gallery = (Array.isArray(e.galleryImages) ? e.galleryImages : []).filter(httpsImage).slice(0, GALLERY_MAX);
    const program = Array.isArray(e.program) ? e.program.join('\n') : blockNoteToPlain(e.program).replace(/\n\n/g, '\n');
    await db.query(
      `INSERT INTO events (id, title, tag, location, date, end_date, description, program, image_url, gallery,
                           tier, max_attendees, price_chf, discount_price_chf, show_in_club, show_on_main, imported_from)
       VALUES ($1,$2,'community',$3,$4,$5,$6,$7,$8,$9::jsonb,'all',$10,$11,$12,true,false,'engage')`,
      [String(e.id), String(e.name || 'Event').slice(0, 200), String(e.location || '').slice(0, 300),
       new Date(e.startDate).toISOString(), e.endDate ? new Date(e.endDate).toISOString() : null,
       blockNoteToPlain(e.description).slice(0, 10000), program.slice(0, 5000),
       httpsImage(e.coverImage) ? e.coverImage.trim() : null, JSON.stringify(gallery),
       Math.max(0, parseInt(e.maxAttendees, 10) || 0), price, discount]);
    imported++;
    const att = await w2(`/event/${encodeURIComponent(e.id)}/attendees`);
    for (const a of Array.isArray(att.data?.attendees) ? att.data.attendees : []) {
      const uid = String(a?.attendeeId || '');
      if (!uid) continue;
      const who = people.get(uid) || {};
      const ins = await db.query(
        `INSERT INTO event_registrations (id, event_id, user_id, name, email)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (event_id, user_id) DO NOTHING`,
        [randomUUID(), String(e.id), uid, who.name || '', who.email || '']);
      attendees += ins.rowCount;
    }
  }
  return { imported, skipped, attendees };
}
