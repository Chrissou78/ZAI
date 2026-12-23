import jwt from 'jsonwebtoken';
import { applyCors } from '../middleware.js';
import { randomUUID } from 'crypto';
import { getPool, initDB, requireAdmin, eventsMainColumn, eventsClubColumns } from '../db.js';
import { notifyMain } from '../_lib/shop.js';
import { getStripe, chargeContext, applyChargeRouting, onPaymentAccount } from '../_lib/stripe.js';
import { notifyOrder, notifyMember } from '../_lib/mailer.js';
import { companyMembers } from '../_lib/companyMembers.js';
import {
  deleteEvent, validateEventInput, listClubEvents, clubEventRow, toClubEvent, listPrice, tierAllows, tierName, pointsOf,
  addRegistration, isRegistered, removeRegistration, listAttendees, importFromEngage,
} from '../_lib/clubEvents.js';

/*
 * Club events. Since December 2026 they live in the club database (events,
 * event_registrations) and are managed in the admin; Engage/WalletTwo is only
 * read once, by the admin's "Import events from Engage". See _lib/clubEvents.js.
 */

const JWT_SECRET = process.env.JWT_SECRET;
const EVENTS_BASE = 'https://api.wallettwo.com/event/v1/api';
const EVENT_CANCELLATION_FEE_PERCENT = parseFloat(process.env.EVENT_CANCELLATION_FEE_PERCENT || '20');

/* ── helpers ─────────────────────────────────────────────── */

function authenticate(req) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(auth.slice(7), JWT_SECRET);
  } catch {
    return null;
  }
}

function parsePath(url) {
  const clean = url.split('?')[0].replace(/\/api\/events\/?/, '');
  return clean.split('/').filter(Boolean);
}

function parseQuery(url) {
  const idx = url.indexOf('?');
  if (idx === -1) return {};
  return Object.fromEntries(new URLSearchParams(url.slice(idx)));
}

/** Read-only Engage call, used by the one-time import only. */
async function w2Fetch(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${EVENTS_BASE}${path}`, {
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.WALLETTWO_API_KEY },
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } catch (err) {
    console.error(`w2Fetch ${path} failed:`, err.message);
    return { status: 503, data: null };
  } finally {
    clearTimeout(timeout);
  }
}

/** Name and e-mail to keep with a registration, so the attendee list can name people without a profile. */
async function whoIs(userId, members) {
  const p = (await getPool().query(
    `SELECT name, given_name, family_name, email FROM user_profiles WHERE user_id = $1`, [userId])).rows[0];
  const m = members?.find((x) => x.userId === userId);
  const name = (p?.name || `${p?.given_name || ''} ${p?.family_name || ''}`).trim() || m?.name || '';
  return { name, email: p?.email || m?.email || '' };
}

/**
 * The reason a member may not register, or null. Shared by free registration
 * and payment so a paid place is never taken that a free one would refuse.
 */
async function refusal(row, userId) {
  if (new Date(row.date) <= new Date()) return [400, 'This event has already taken place.'];
  if (!tierAllows(row.tier, await pointsOf(getPool(), userId))) {
    return [403, `This event is for ${tierName(row.tier)} members and above.`];
  }
  if (row.registered) return [409, 'You are already registered for this event.'];
  const max = Number(row.max_attendees) || 0;
  if (max > 0 && Number(row.attendees) >= max) return [409, 'This event is full.'];
  return null;
}
/* ── main handler ────────────────────────────────────────── */


/**
 * Create a PaymentIntent, falling back if zai's account cannot settle it yet.
 * (Same helper as the store route; these two files share no module.)
 *
 * on_behalf_of makes zai the merchant of record — its name on receipts, Apple
 * Pay, TWINT and bank statements instead of the platform's. It also switches
 * the payment-method configuration from the platform's to that account's, and
 * a connected account created purely as a payout destination has none. Stripe
 * then rejects every PaymentIntent with "No valid payment method types", which
 * a buyer meets as a dead checkout after typing in their address.
 *
 * Note this is not about whether zai accepts Swiss francs — it is about which
 * payment methods are switched on in that Stripe account. An account can be
 * perfectly able to receive payouts while having nothing enabled to charge
 * with.
 *
 * So: ask for zai as merchant of record, and if Stripe says that account
 * cannot take the payment, take it on the platform instead rather than losing
 * the sale. The moment the methods are enabled in the Dashboard the first
 * attempt starts succeeding, with no deploy and no env change.
 */
async function createPaymentIntent(stripe, piConfig, opts) {
  try {
    return await stripe.paymentIntents.create(piConfig, opts);
  } catch (err) {
    const noMethods = /no valid payment method types/i.test(err?.message || '');
    if (!noMethods || !piConfig.on_behalf_of) throw err;
    console.error(
      '[stripe] %s cannot settle this payment — no payment methods enabled on that '
      + 'connected account for %s. Charging on the platform account instead, so the '
      + 'buyer still sees the platform name. Enable card/TWINT on that account in the '
      + 'Stripe Dashboard to fix it properly.',
      piConfig.on_behalf_of, (piConfig.currency || '').toUpperCase()
    );
    const { on_behalf_of, ...withoutMerchant } = piConfig;
    return await stripe.paymentIntents.create(withoutMerchant, opts);
  }
}

/**
 * Name and email for a member, for the registration notifications.
 *
 * Mirrors buyerLine() in the store route. Never throws: a missing profile must
 * not cost someone their place at an event.
 */
async function attendeeLine(userId) {
  try {
    const r = await getPool().query(
      `SELECT name, given_name, family_name, email FROM user_profiles WHERE user_id = $1`,
      [userId]
    );
    const u = r.rows[0];
    if (!u) return { who: userId, email: '' };
    const name = (u.name || `${u.given_name || ''} ${u.family_name || ''}`).trim();
    return { who: name || userId, email: u.email || '' };
  } catch {
    return { who: userId, email: '' };
  }
}

/**
 * Tell the team and the attendee that a place is confirmed.
 *
 * Neither is awaited: this route previously sent no mail at all, and adding it
 * must not introduce a way for a confirmed registration to fail afterwards.
 */
function notifyCancellation({ userId, eventTitle, refundAmount, refundFailed }) {
  attendeeLine(userId).then(({ who, email }) => {
    notifyOrder({
      subject: refundFailed
        ? `REFUND FAILED — ${eventTitle}`
        : `Event cancellation — ${eventTitle}`,
      title: refundFailed ? 'A refund could not be issued' : 'A member cancelled a registration',
      rows: [
        ['Event', eventTitle],
        ['Member', who],
        ['Email', email || '—'],
        ['Refund', refundAmount != null ? `CHF ${Number(refundAmount).toFixed(2)}` : 'none (free event)'],
      ],
      footNote: refundFailed
        ? 'The place was released but Stripe refused the refund. This needs handling by hand.'
        : 'Sent automatically when a registration is cancelled.',
    }).catch(() => {});

    // Not told to the member when the refund failed: the team has to sort that
    // out first, and a confident "your refund is on its way" would be false.
    if (!refundFailed) {
      notifyMember({
        to: email,
        subject: `Cancellation confirmed — ${eventTitle}`,
        title: 'Your registration is cancelled',
        greeting: who && who !== userId ? `Hi ${who},` : 'Hi,',
        rows: [
          ['Event', eventTitle],
          ...(refundAmount != null ? [['Refund', `CHF ${Number(refundAmount).toFixed(2)}`]] : []),
        ],
        footNote: refundAmount != null
          ? 'The refund is on its way back to your original payment method and usually takes a few working days.'
          : 'Your place has been released.',
      }).catch(() => {});
    }
  }).catch(() => {});
}

function notifyRegistration({ userId, eventTitle, eventId, amountCHF, voucherCode, paymentId }) {
  const paid = amountCHF > 0 ? `CHF ${Number(amountCHF).toFixed(2)}` : 'Free event';
  attendeeLine(userId).then(({ who, email }) => {
    notifyOrder({
      subject: `Event registration — ${eventTitle}`,
      title: 'A member registered for an event',
      rows: [
        ['Event', eventTitle],
        ['Member', who],
        ['Email', email || '—'],
        ['Paid', paid],
        ...(voucherCode ? [['Voucher', voucherCode]] : []),
        ['Event ID', eventId],
        ...(paymentId ? [['Payment ID', paymentId]] : []),
      ],
      footNote: 'Sent automatically when a registration is confirmed.',
    }).catch(() => {});

    notifyMember({
      to: email,
      subject: `You are registered — ${eventTitle}`,
      title: 'Your place is confirmed',
      greeting: who && who !== userId ? `Hi ${who},` : 'Hi,',
      rows: [
        ['Event', eventTitle],
        ['Paid', paid],
        ...(voucherCode ? [['Voucher applied', voucherCode]] : []),
        ...(paymentId ? [['Reference', paymentId]] : []),
      ],
      footNote: 'We look forward to seeing you. Details and any changes will follow by email.',
    }).catch(() => {});
  }).catch(() => {});
}

async function handleAdminEvents(req, res, segments, adminId) {
  const db = getPool();
  const done = (status, body) => res.status(status).json(body);
  if (!eventsMainColumn() || !eventsClubColumns()) return done(503, { success: false, error: 'main_site_columns_missing' });
  const method = req.method;

  if (segments.length === 0 && method === 'GET') {
    const r = await db.query(`
      SELECT e.id, e.title, e.tag, e.location, e.date, e.end_date, e.description, e.program, e.image_url, e.gallery,
             e.tier, e.max_attendees, e.show_on_main, e.show_in_club, e.price_chf, e.discount_price_chf, e.imported_from,
             (SELECT COUNT(*)::int FROM event_registrations r WHERE r.event_id = e.id) AS attendees
        FROM events e ORDER BY e.date DESC, e.id`);
    const data = r.rows.map((x) => ({
      ...x,
      price_chf: Number(x.price_chf) || 0,
      discount_price_chf: x.discount_price_chf == null ? null : Number(x.discount_price_chf),
    }));
    return done(200, { success: true, data });
  }

  // GET /api/events/admin/members — the WalletTwo member list, to add someone to an event.
  if (segments.length === 1 && segments[0] === 'members' && method === 'GET') {
    try {
      const list = await companyMembers();
      return done(200, { success: true, data: list.map(({ userId, name, email }) => ({ userId, name: name || email || userId, email })) });
    } catch (e) {
      console.error('[events] member list failed:', e.message);
      return done(502, { success: false, error: 'members_unavailable' });
    }
  }

  // POST /api/events/admin/import-engage — one-time copy of the Engage events and attendees.
  if (segments.length === 1 && segments[0] === 'import-engage' && method === 'POST') {
    let people = new Map();
    try {
      people = new Map((await companyMembers()).map((m) => [m.userId, m]));
    } catch (e) {
      console.error('[events] import: member list unavailable, names come from profiles only:', e.message);
    }
    try {
      const result = await importFromEngage(db, w2Fetch, people);
      if (result.imported) notifyMain().catch(() => {});
      return done(200, { success: true, data: result });
    } catch (e) {
      if (e.code === 'engage_unavailable') return done(502, { success: false, error: 'engage_unavailable' });
      throw e;
    }
  }

  if (segments.length === 0 && method === 'POST') {
    const v = validateEventInput(req.body, { partial: false });
    if (!v.ok) return done(400, { success: false, error: v.error });
    const e = v.value;
    const id = randomUUID();
    await db.query(
      `INSERT INTO events (id, title, tag, location, date, end_date, description, program, image_url, gallery,
                           tier, max_attendees, show_on_main, show_in_club, price_chf, discount_price_chf)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16)`,
      [id, e.title, e.tag || 'community', e.location || '', e.date, e.end_date ?? null, e.description || '',
       e.program || '', e.image_url ?? null, JSON.stringify(e.gallery ?? []), e.tier || 'all', e.max_attendees ?? 0,
       e.show_on_main === true, e.show_in_club === true, e.price_chf ?? 0, e.discount_price_chf ?? null]);
    notifyMain().catch(() => {});
    return done(200, { success: true, data: { id } });
  }

  if (segments.length === 1 && method === 'PUT') {
    const v = validateEventInput(req.body, { partial: true });
    if (!v.ok) return done(400, { success: false, error: v.error });
    const e = v.value;
    // A price sent without a discount price clears the discount (Free, or a price change in the editor).
    const setDiscount = e.discount_price_chf !== undefined || e.price_chf !== undefined;
    const r = await db.query(
      `UPDATE events SET
         title = COALESCE($2, title), tag = COALESCE($3, tag), location = COALESCE($4, location),
         date = COALESCE($5, date), description = COALESCE($6, description),
         image_url = CASE WHEN $7::boolean THEN $8 ELSE image_url END,
         tier = COALESCE($9, tier), max_attendees = COALESCE($10, max_attendees),
         show_on_main = COALESCE($11, show_on_main), show_in_club = COALESCE($12, show_in_club),
         end_date = CASE WHEN $13::boolean THEN $14::timestamptz ELSE end_date END,
         program = COALESCE($15, program), gallery = COALESCE($16::jsonb, gallery),
         price_chf = COALESCE($17, price_chf),
         discount_price_chf = CASE WHEN $18::boolean THEN $19::numeric ELSE discount_price_chf END
       WHERE id = $1`,
      [segments[0], e.title ?? null, e.tag ?? null, e.location ?? null, e.date ?? null,
       e.description ?? null, e.image_url !== undefined, e.image_url ?? null, e.tier ?? null,
       e.max_attendees ?? null, e.show_on_main ?? null, e.show_in_club ?? null,
       e.end_date !== undefined, e.end_date ?? null, e.program ?? null,
       e.gallery ? JSON.stringify(e.gallery) : null, e.price_chf ?? null,
       setDiscount, e.discount_price_chf ?? null]);
    if (!r.rowCount) return done(404, { success: false, error: 'not_found' });
    notifyMain().catch(() => {});
    return done(200, { success: true });
  }

  // DELETE /api/events/admin/:id — for good; hiding (neither site) is the reversible way.
  if (segments.length === 1 && method === 'DELETE') {
    const r = await deleteEvent(db, segments[0]);
    if (r === 'not_found') return done(404, { success: false, error: 'not_found' });
    if (r !== 'ok') return done(409, { success: false, error: `event_${r}` });
    console.log(`[events] event ${segments[0]} deleted by ${adminId}`);
    notifyMain().catch(() => {});
    return done(200, { success: true });
  }

  // Attendees: /api/events/admin/:id/attendees[/:userId]
  if (segments.length >= 2 && segments[1] === 'attendees') {
    const eventId = segments[0];
    const exists = (await db.query('SELECT 1 FROM events WHERE id = $1', [eventId])).rowCount > 0;
    if (!exists) return done(404, { success: false, error: 'not_found' });
    if (segments.length === 2 && method === 'GET') {
      return done(200, { success: true, data: await listAttendees(db, eventId) });
    }
    if (segments.length === 2 && method === 'POST') {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      if (!userId) return done(400, { success: false, error: 'not_member' });
      let members;
      try {
        members = await companyMembers();
      } catch {
        return done(502, { success: false, error: 'members_unavailable' });
      }
      if (!members.some((m) => m.userId === userId)) return done(400, { success: false, error: 'not_member' });
      const who = await whoIs(userId, members);
      const r = await addRegistration(db, eventId, userId, { ...who, addedBy: adminId, ignoreCapacity: true, shownOnly: false });
      if (r === 'already') return done(409, { success: false, error: 'already_registered' });
      return done(200, { success: true });
    }
    if (segments.length === 3 && method === 'DELETE') {
      const userId = decodeURIComponent(segments[2]);
      const paid = (await db.query(
        `SELECT 1 FROM event_payments WHERE event_id = $1 AND user_id = $2 AND status IN ('paid', 'refund_failed')`,
        [eventId, userId])).rowCount > 0;
      if (!(await removeRegistration(db, eventId, userId))) return done(404, { success: false, error: 'not_found' });
      return done(200, { success: true, data: { paid } });
    }
  }
  return done(404, { success: false, error: 'not_found' });
}

export default async function handler(req, res) {
  // Shared allowlist rather than '*', so every handler agrees on which
  // origins may call the API and the set can be changed in one place.
  if (applyCors(req, res)) return;
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  try { await initDB(); } catch (e) {
    console.error('[events] DB init failed:', e.message);
    return res.status(500).json({ success: false, error: 'DB init failed' });
  }

  const segments = parsePath(req.url);
  const query = parseQuery(req.url);
  const db = getPool();

  try {
    /* ─── Admin: the one events list for the club and the main site ─── */
    if (segments[0] === 'admin') {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ success: false, error: 'unauthorized' });
      try { await requireAdmin(decoded); } catch {
        return res.status(403).json({ success: false, error: 'forbidden' });
      }
      return await handleAdminEvents(req, res, segments.slice(1), decoded.userId || decoded.id || null);
    }

    if (!eventsClubColumns()) {
      if (req.method === 'GET' && segments.length === 0) {
        return res.status(200).json({ success: true, data: [], stats: { total: 0, upcoming: 0, past: 0 }, _providerOffline: true });
      }
      return res.status(503).json({ success: false, error: 'Events are not available right now.' });
    }

    /* ─── GET /api/events ─── list the club's events ─── */
    if (req.method === 'GET' && segments.length === 0) {
      const decoded = authenticate(req);
      const userId = decoded?.userId || decoded?.id || null;
      let events = await listClubEvents(db, userId);
      if (query.status && query.status !== 'all') events = events.filter((e) => e.status === query.status);
      if (query.type && query.type !== 'all') events = events.filter((e) => e.tag === query.type);
      return res.status(200).json({
        success: true,
        data: events,
        stats: {
          total: events.length,
          upcoming: events.filter((e) => e.status === 'upcoming').length,
          past: events.filter((e) => e.status === 'past').length,
        },
      });
    }

    /* ─── GET /api/events/:eventId ─── single event ─── */
    if (req.method === 'GET' && segments.length === 1) {
      const decoded = authenticate(req);
      const userId = decoded?.userId || decoded?.id || null;
      const row = await clubEventRow(db, segments[0], userId);
      if (!row) return res.status(404).json({ success: false, error: 'Event not found' });
      return res.status(200).json({ success: true, data: toClubEvent(row) });
    }

    /* ─── POST /api/events/:eventId/register ─── (free events only) */
    if (req.method === 'POST' && segments.length === 2 && segments[1] === 'register') {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ success: false, error: 'Authentication required' });
      const eventId = segments[0];
      const userId = decoded.userId || decoded.id;

      const row = await clubEventRow(db, eventId, userId);
      if (!row) return res.status(404).json({ success: false, error: 'Event not found' });
      // Payable events must go through /payment-intent + /payments/:id/confirm, so a
      // paid event can't be registered for free by calling this endpoint directly.
      if (listPrice(row) > 0) {
        return res.status(400).json({ success: false, error: 'This event requires payment. Use the checkout flow.' });
      }
      const no = await refusal(row, userId);
      if (no) return res.status(no[0]).json({ success: false, error: no[1] });

      const r = await addRegistration(db, eventId, userId, await whoIs(userId));
      if (r === 'already') return res.status(409).json({ success: false, error: 'You are already registered for this event.' });
      if (r === 'full') return res.status(409).json({ success: false, error: 'This event is full.' });
      if (r === 'not_found') return res.status(404).json({ success: false, error: 'Event not found' });

      notifyRegistration({ userId, eventTitle: row.title, eventId, amountCHF: 0 });
      return res.status(200).json({ success: true, message: 'Registered successfully' });
    }

    /* ─── POST /api/events/:eventId/payment-intent ─── (payable events) */
    if (req.method === 'POST' && segments.length === 2 && segments[1] === 'payment-intent') {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ success: false, error: 'Authentication required' });
      const eventId = segments[0];
      const userId = decoded.userId || decoded.id;

      const row = await clubEventRow(db, eventId, userId);
      if (!row) return res.status(404).json({ success: false, error: 'Event not found' });
      const listAmount = listPrice(row);
      if (listAmount <= 0) {
        return res.status(400).json({ success: false, error: 'This event is free — register directly.' });
      }
      const no = await refusal(row, userId);
      if (no) return res.status(no[0]).json({ success: false, error: no[1] });
      const currency = 'chf';

      // ── Optional tier event voucher ──
      // Validated here (not trusted from the client) but NOT marked used —
      // that happens on confirm, so abandoning checkout doesn't burn it.
      // Scoped to this user so a valid code belonging to someone else is
      // indistinguishable from one that doesn't exist.
      let voucherCode = null;
      let voucherDiscount = 0;
      const rawVoucher = req.body && req.body.voucherCode;
      if (rawVoucher) {
        const code = String(rawVoucher).trim().toUpperCase();
        const v = (await db.query(
          `SELECT amount_chf, expires_at, redeemed_at FROM tier_vouchers
            WHERE user_id = $1 AND code = $2`,
          [userId, code]
        )).rows[0];
        if (!v) return res.status(404).json({ success: false, error: 'Voucher code not found' });
        if (v.redeemed_at) return res.status(409).json({ success: false, error: 'Voucher has already been used' });
        if (v.expires_at && new Date(v.expires_at) < new Date()) {
          return res.status(410).json({ success: false, error: 'Voucher has expired' });
        }
        voucherCode = code;
        // Never discount below zero; a CHF 300 voucher on a CHF 200 event
        // covers the event and the remainder is simply not carried over.
        voucherDiscount = Math.min(Number(v.amount_chf) || 0, listAmount);
      }

      const amount = Math.max(0, listAmount - voucherDiscount);

      // A voucher worth at least the full price leaves nothing to charge, and
      // Stripe rejects a zero-amount PaymentIntent. Redeem the voucher and
      // register the member here: the free route would refuse a priced event.
      if (amount <= 0) {
        const burn = await db.query(
          `UPDATE tier_vouchers SET redeemed_at = NOW(), redeemed_event_id = $3
            WHERE user_id = $1 AND code = $2 AND redeemed_at IS NULL`,
          [userId, voucherCode, eventId]
        );
        if (burn.rowCount === 0) {
          return res.status(409).json({ success: false, error: 'Voucher has already been used' });
        }
        const r = await addRegistration(db, eventId, userId, { ...(await whoIs(userId)), ignoreCapacity: true });
        if (r === 'ok') notifyRegistration({ userId, eventTitle: row.title, eventId, amountCHF: 0, voucherCode });
        return res.status(200).json({
          success: true,
          data: {
            clientSecret: null, paymentId: null, amount: 0, currency,
            listAmount, voucherCode, voucherDiscount, fullyCoveredByVoucher: true, registered: true,
          },
        });
      }

      const stripe = await getStripe();
      const PLATFORM_FEE_PERCENT = parseFloat(process.env.PLATFORM_FEE_PERCENT || '5');

      const paymentId = randomUUID();

      const piConfig = {
        amount: Math.round(amount * 100),
        currency,
        // allow_redirects: 'never' keeps card, Apple Pay and Google Pay, and drops
        // every method that leaves the page to pay — Klarna, iDEAL, Bancontact,
        // EPS, BLIK. Those were switched on in zai's Stripe dashboard, not by us,
        // and Klarna did not complete properly inside the embedded checkout.
        // Filtering here means the dashboard settings cannot bring them back.
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        metadata: { paymentId, eventId, userId },
      };

      // Fee, destination and merchant of record — see api/_lib/stripe.js.
      applyChargeRouting(piConfig, Math.round(amount * 100), PLATFORM_FEE_PERCENT);

      const paymentIntent = await createPaymentIntent(stripe, piConfig, chargeContext());

      await db.query(
        `INSERT INTO event_payments (id, event_id, user_id, event_title, amount_chf, currency, stripe_payment_intent, status, voucher_code, voucher_discount_chf)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9)`,
        [paymentId, eventId, userId, row.title || '', amount, currency, paymentIntent.id, voucherCode, voucherDiscount]
      );

      return res.status(200).json({
        success: true,
        data: {
          clientSecret: paymentIntent.client_secret, paymentId, amount, currency,
          listAmount, voucherCode, voucherDiscount,
          // Direct mode: the PaymentIntent lives on zai's account; Stripe.js
          // must be loaded for that account to confirm it.
          stripeAccount: chargeContext()?.stripeAccount || null,
        },
      });
    }

    /* ─── POST /api/events/payments/:paymentId/confirm ─── */
    if (req.method === 'POST' && segments.length === 3 && segments[0] === 'payments' && segments[2] === 'confirm') {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ success: false, error: 'Authentication required' });

      const paymentId = segments[1];
      const userId = decoded.userId || decoded.id;

      const pr = await db.query('SELECT * FROM event_payments WHERE id = $1', [paymentId]);
      if (!pr.rows.length) return res.status(404).json({ success: false, error: 'Payment not found' });
      const payment = pr.rows[0];

      if (payment.user_id !== userId) {
        return res.status(403).json({ success: false, error: 'Not your payment' });
      }

      if (payment.status === 'paid') {
        return res.status(200).json({ success: true, data: { alreadyProcessed: true } });
      }

      const stripe = await getStripe();

      let pi;
      try {
        pi = await onPaymentAccount(opts => stripe.paymentIntents.retrieve(payment.stripe_payment_intent, {}, opts));
      } catch (e) {
        return res.status(502).json({ success: false, error: 'Could not verify payment with Stripe' });
      }

      if (pi.status !== 'succeeded') {
        return res.status(400).json({ success: false, error: `Payment not completed yet (status: ${pi.status})` });
      }

      // Burn the voucher now that the payment has actually succeeded. The
      // conditional `redeemed_at IS NULL` is what makes this safe against a
      // voucher being applied to two checkouts at once: only one UPDATE can
      // match. A lost race is logged rather than failing the confirm — the
      // member has already paid the discounted amount, so refusing to
      // register them here would be the worse outcome.
      if (payment.voucher_code) {
        const burn = await db.query(
          `UPDATE tier_vouchers SET redeemed_at = NOW(), redeemed_event_id = $3
            WHERE user_id = $1 AND code = $2 AND redeemed_at IS NULL`,
          [userId, payment.voucher_code, payment.event_id]
        );
        if (burn.rowCount === 0) {
          console.error(
            `[events] Voucher ${payment.voucher_code} was already redeemed when confirming payment ${paymentId} — ` +
            `the discount was granted twice and needs manual review.`
          );
        }
      }

      await db.query(`UPDATE event_payments SET status = 'paid', updated_at = NOW() WHERE id = $1`, [paymentId]);

      // Paid is paid: the place is given even if the event filled up meanwhile.
      const reg = await addRegistration(db, payment.event_id, userId, {
        ...(await whoIs(userId)), ignoreCapacity: true, shownOnly: false,
      });
      if (reg === 'not_found') {
        console.error(`[events] Payment ${paymentId} succeeded but event ${payment.event_id} no longer exists.`);
        return res.status(502).json({
          success: false,
          error: 'Payment succeeded but we could not finalize your registration. Please contact support — your payment is safe.',
        });
      }

      notifyRegistration({
        userId,
        eventTitle: payment.event_title || payment.event_id,
        eventId: payment.event_id,
        amountCHF: parseFloat(payment.amount_chf) || 0,
        voucherCode: payment.voucher_code || null,
        paymentId,
      });

      return res.status(200).json({ success: true, message: 'Registered successfully' });
    }

    /* ─── DELETE /api/events/:eventId/register ─── */
    if (req.method === 'DELETE' && segments.length === 2 && segments[1] === 'register') {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ success: false, error: 'Authentication required' });

      const eventId = segments[0];
      const userId = decoded.userId || decoded.id;
      if (!(await isRegistered(db, eventId, userId))) {
        return res.status(404).json({ success: false, error: 'You are not registered for this event.' });
      }
      const title = (await db.query('SELECT title FROM events WHERE id = $1', [eventId])).rows[0]?.title || eventId;

      // If this registration was paid, refund (minus a cancellation fee) before unregistering.
      const pr = await db.query(
        `SELECT * FROM event_payments WHERE event_id = $1 AND user_id = $2 AND status = 'paid'
         ORDER BY created_at DESC LIMIT 1`,
        [eventId, userId]
      );
      // Kept so the notification afterwards can say what actually happened to the money.
      let refundedAmount = null;
      let refundDidFail = false;

      if (pr.rows.length) {
        const payment = pr.rows[0];
        const refundAmount = Math.round(parseFloat(payment.amount_chf) * (1 - EVENT_CANCELLATION_FEE_PERCENT / 100) * 100) / 100;
        try {
          const stripe = await getStripe();
          // The refund has to be issued on the account that holds the charge,
          // and in direct mode that is zai's — a refund attempted on the
          // platform simply cannot see the payment.
          // Bookings paid before the switch to direct charges live on the
          // platform; onPaymentAccount finds them there.
          await onPaymentAccount(opts => stripe.refunds.create({
            payment_intent: payment.stripe_payment_intent,
            amount: Math.round(refundAmount * 100),
          }, opts));
          await db.query(
            `UPDATE event_payments SET status = 'refunded', refund_amount_chf = $2, updated_at = NOW() WHERE id = $1`,
            [payment.id, refundAmount]
          );
          refundedAmount = refundAmount;
        } catch (e) {
          console.error(`[events] Refund failed for payment ${payment.id}:`, e.message);
          await db.query(
            `UPDATE event_payments SET status = 'refund_failed', updated_at = NOW() WHERE id = $1`,
            [payment.id]
          );
          refundDidFail = true;
        }
      }

      await removeRegistration(db, eventId, userId);

      notifyCancellation({
        userId,
        eventTitle: pr.rows[0]?.event_title || title,
        refundAmount: refundedAmount,
        refundFailed: refundDidFail,
      });

      return res.status(200).json({ success: true, message: 'Unregistered successfully' });
    }

    return res.status(404).json({ success: false, error: 'Endpoint not found' });

  } catch (err) {
    console.error('Events API error:', err);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}