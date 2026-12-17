import { randomUUID } from 'crypto';
import { notifyMember, notifyOrder } from './mailer.js';

/*
 * "Inquire ski": zai does not sell skis online. A visitor asks for one through
 * the main site's /ski-request form; the request is stored for the admin's
 * Ski requests list, the team gets an e-mail (the order inbox) and the visitor
 * a short confirmation. A mail that fails never loses the request.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9 ().\/-]{5,40}$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** { ok, value } or { ok: false, fields } naming every bad field. */
export function validateSkiRequest(body) {
  const b = body && typeof body === 'object' ? body : {};
  const value = { name: str(b.name), email: str(b.email).toLowerCase(), phone: str(b.phone), ski: str(b.ski) };
  const fields = [];
  if (!value.name || value.name.length > 120) fields.push('name');
  if (!EMAIL_RE.test(value.email) || value.email.length > 200) fields.push('email');
  if (!PHONE_RE.test(value.phone) || (value.phone.match(/[0-9]/g) || []).length < 5) fields.push('phone');
  if (!value.ski || value.ski.length > 80 || !SLUG_RE.test(value.ski)) fields.push('ski');
  return fields.length ? { ok: false, fields } : { ok: true, value };
}

const COLUMNS = `r.id, r.name, r.email, r.phone, r.product_id AS "productId", r.product_name AS "productName",
  p.slug AS "productSlug", r.created_at AS "createdAt", r.handled_at AS "handledAt"`;

/** Stores a validated request for a live ski. { status: 'ok', request } or { status: 'unknown_ski' }. */
export async function createSkiRequest(db, v) {
  const p = (await db.query(
    `SELECT id, name FROM shop_products WHERE slug = $1 AND grp = 'ski' AND status = 'live'`, [v.ski])).rows[0];
  if (!p) return { status: 'unknown_ski' };
  const id = randomUUID();
  await db.query(
    `INSERT INTO ski_requests (id, name, email, phone, product_id, product_name) VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, v.name, v.email, v.phone, p.id, p.name]);
  const r = await db.query(`SELECT ${COLUMNS} FROM ski_requests r LEFT JOIN shop_products p ON p.id = r.product_id WHERE r.id = $1`, [id]);
  return { status: 'ok', request: r.rows[0] };
}

/** Newest first; the most recent 500 is plenty for a team inbox. */
export async function listSkiRequests(db) {
  const r = await db.query(`
    SELECT ${COLUMNS} FROM ski_requests r LEFT JOIN shop_products p ON p.id = r.product_id
     ORDER BY r.created_at DESC, r.id DESC LIMIT 500`);
  return r.rows;
}

/** The updated request, or null when there is no such id. */
export async function setSkiRequestHandled(db, id, handled) {
  const u = await db.query(
    `UPDATE ski_requests SET handled_at = CASE WHEN $2::boolean THEN COALESCE(handled_at, NOW()) ELSE NULL END
      WHERE id = $1 RETURNING id`, [id, handled]);
  if (!u.rowCount) return null;
  const r = await db.query(`SELECT ${COLUMNS} FROM ski_requests r LEFT JOIN shop_products p ON p.id = r.product_id WHERE r.id = $1`, [id]);
  return r.rows[0];
}

/** Open (not yet handled) requests, for the admin overview. */
export async function countOpenSkiRequests(db) {
  return (await db.query('SELECT COUNT(*)::int AS n FROM ski_requests WHERE handled_at IS NULL')).rows[0].n;
}

/** Team and customer mails. Never throws: the request is already stored. */
export async function sendSkiRequestMails(req) {
  const when = new Date(req.createdAt).toLocaleString('en-GB', { timeZone: 'Europe/Zurich', dateStyle: 'medium', timeStyle: 'short' });
  await Promise.allSettled([
    notifyOrder({
      subject: `Ski request: ${req.productName} — ${req.name}`,
      title: 'New ski request from the website',
      rows: [['Name', req.name], ['E-mail', req.email], ['Phone', req.phone], ['Ski', req.productName], ['Received', when]],
      footNote: 'Reply to the customer directly. Mark the request as handled in the admin: Main site → Ski requests.',
      brand: 'zai',
    }),
    notifyMember({
      to: req.email,
      subject: 'Your zai ski request',
      title: 'We received your request',
      greeting: `Hello ${req.name},`,
      rows: [['Ski', req.productName]],
      footNote: 'Thank you for your interest in zai. We will be in touch with you shortly.',
      brand: 'zai',
    }),
  ]).then((results) => {
    for (const r of results) {
      if (r.status === 'rejected') console.error('[ski-request] mail failed:', r.reason?.message || r.reason);
    }
  });
}
