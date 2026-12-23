import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { testDatabaseUrl } from './testDb.js';

const mail = vi.hoisted(() => ({ notifyOrder: vi.fn(async () => true), notifyMember: vi.fn(async () => true) }));
vi.mock('../../api/_lib/mailer.js', async (orig) => ({ ...(await orig()), ...mail }));

const stripe = vi.hoisted(() => ({
  retrieve: vi.fn(),
  refund: vi.fn(),
  create: vi.fn(),
}));
vi.mock('../../api/_lib/stripe.js', () => ({
  getStripe: async () => ({
    paymentIntents: { retrieve: stripe.retrieve, create: stripe.create },
    refunds: { create: stripe.refund },
  }),
  onPaymentAccount: (fn) => fn(undefined),
  chargeContext: () => undefined,
  applyChargeRouting: () => {},
}));

const members = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../../api/_lib/companyMembers.js', () => ({ companyMembers: members.list, resetCompanyMembersCacheForTests: () => {} }));

const url = testDatabaseUrl();
const SECRET = 'test-only-secret-for-club-event-tests-0123456789abcdef0123456789ab';
let handler; let getPool; let lib;
const tok = (userId) => jwt.sign({ userId }, SECRET);
const ADMIN = 'test-ev-admin';
const ANNA = 'test-ev-anna';
const BEN = 'test-ev-ben';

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
const A = (body) => ({ token: tok(ADMIN), body });

const DAY = 86_400_000;
const future = (d = 30) => new Date(Date.now() + d * DAY).toISOString();
const past = (d = 30) => new Date(Date.now() - d * DAY).toISOString();

async function event(over = {}) {
  const e = {
    id: `test-ev-${Math.random().toString(36).slice(2, 10)}`, title: 'Test event', date: future(),
    show_in_club: true, show_on_main: false, price_chf: 0, discount_price_chf: null, max_attendees: 0,
    tier: 'all', description: 'Line one\n\nLine <b>two</b>', program: '09:00 Breakfast\n10:00 Skiing', ...over,
  };
  await getPool().query(
    `INSERT INTO events (id, title, date, show_in_club, show_on_main, price_chf, discount_price_chf,
                         max_attendees, tier, description, program, image_url, gallery)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)`,
    [e.id, e.title, e.date, e.show_in_club, e.show_on_main, e.price_chf, e.discount_price_chf,
     e.max_attendees, e.tier, e.description, e.program, e.image_url ?? null, JSON.stringify(e.gallery ?? [])]);
  return e;
}
const points = (userId, amount) => getPool().query(
  `INSERT INTO points_ledger (id, user_id, amount, type, description, related_id) VALUES ($1,$2,$3,'test','','')`,
  [`test-ev-pts-${Math.random()}`, userId, amount]);
const regs = async (eventId) => (await getPool().query(
  'SELECT user_id FROM event_registrations WHERE event_id = $1 ORDER BY user_id', [eventId])).rows.map(r => r.user_id);

describe('event helpers', () => {
  beforeAll(async () => { lib = await import('../../api/_lib/clubEvents.js'); });

  it('escapes the description and keeps its paragraphs', () => {
    expect(lib.plainToHtml('A <b>\nB\n\nC & D')).toBe('A &lt;b&gt;<br/>B<br/><br/>C &amp; D');
    expect(lib.plainToHtml('')).toBe('');
  });

  it('turns Engage text blocks into plain paragraphs', () => {
    const raw = JSON.stringify([
      { type: 'heading', content: [{ text: 'Day one' }] },
      { type: 'paragraph', content: [{ text: 'Ski ' }, { text: 'all day', styles: { bold: true } }] },
      { type: 'paragraph', content: [] },
      { type: 'bulletListItem', content: [{ text: 'Lunch' }] },
    ]);
    expect(lib.blockNoteToPlain(raw)).toBe('Day one\n\nSki all day\n\n• Lunch');
    expect(lib.blockNoteToPlain('Already plain')).toBe('Already plain');
    expect(lib.blockNoteToPlain(null)).toBe('');
  });

  it('lets a member register from the event tier up', () => {
    expect(lib.tierAllows('all', 0)).toBe(true);
    expect(lib.tierAllows('blue', 2499)).toBe(false);
    expect(lib.tierAllows('blue', 2500)).toBe(true);
    expect(lib.tierAllows('blue', 20000)).toBe(true);
    expect(lib.tierAllows('something-old', 0)).toBe(true);
  });

  it('checks admin input, including Free and Paid', () => {
    const ok = lib.validateEventInput({ title: 'X', date: future(), price_chf: 120, discount_price_chf: 90,
      end_date: future(31), program: 'a\nb', gallery: ['https://x.test/a.jpg'], tier: 'red', show_in_club: true },
    { partial: false });
    expect(ok.ok).toBe(true);
    expect(ok.value).toMatchObject({ price_chf: 120, discount_price_chf: 90, tier: 'red', show_in_club: true, gallery: ['https://x.test/a.jpg'] });
    const bad = (b) => lib.validateEventInput({ title: 'X', date: future(), ...b }, { partial: false }).ok;
    expect(bad({ price_chf: -1 })).toBe(false);
    expect(bad({ price_chf: 'ten' })).toBe(false);
    expect(bad({ price_chf: 100, discount_price_chf: 100 })).toBe(false);
    expect(bad({ price_chf: 0, discount_price_chf: 5 })).toBe(false);
    expect(bad({ tier: 'gold' })).toBe(false);
    expect(bad({ gallery: ['a', 'b'] })).toBe(false);
    expect(bad({ gallery: Array(5).fill('https://x.test/a.jpg') })).toBe(false);
    expect(bad({ end_date: past() })).toBe(false);
    expect(bad({ show_in_club: 'yes' })).toBe(false);
    expect(lib.validateEventInput({ title: 'X', date: future(), discount_price_chf: null }, { partial: false }).value.discount_price_chf).toBeNull();
  });
});

describe.skipIf(!url)('club events from the local tables', () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = SECRET;
    ({ default: handler } = await import('../../api/events/[...path].js'));
    ({ getPool } = await import('../../api/db.js'));
    await call('GET', '/api/events');   // runs initDB()
  }, 60_000);
  const clean = async () => {
    const db = getPool();
    await db.query(`DELETE FROM event_payments WHERE event_id LIKE 'test-ev-%' OR event_id LIKE 'w2-%'`);
    await db.query(`DELETE FROM events WHERE id LIKE 'test-ev-%' OR id LIKE 'w2-%' OR title LIKE 'Test admin %'`);
    await db.query(`DELETE FROM points_ledger WHERE user_id LIKE 'test-ev-%'`);
    await db.query(`DELETE FROM tier_vouchers WHERE id LIKE 'test-ev-%'`);
    await db.query(`DELETE FROM user_profiles WHERE user_id LIKE 'test-ev-%'`);
    await db.query(`DELETE FROM user_roles WHERE user_id = $1`, [ADMIN]);
  };
  beforeEach(async () => {
    await clean();
    await getPool().query(`INSERT INTO user_roles (user_id, role) VALUES ($1,'admin')`, [ADMIN]);
    await getPool().query(`INSERT INTO user_profiles (user_id, name, email) VALUES ($1,'Anna Alp','anna@example.com')`, [ANNA]);
    for (const f of [...Object.values(mail), ...Object.values(stripe), members.list]) f.mockReset();
    mail.notifyOrder.mockResolvedValue(true);
    mail.notifyMember.mockResolvedValue(true);
    members.list.mockResolvedValue([
      { userId: ANNA, name: 'Anna Alp', email: 'anna@example.com' },
      { userId: BEN, name: 'Ben Berg', email: 'ben@example.com' },
    ]);
  });
  afterAll(async () => {
    if (!getPool) return;
    await clean();
    await getPool().end();
  });

  describe('member side', () => {
    it('lists only club events, in the shape the club page reads', async () => {
      const club = await event({ title: 'Club one', image_url: 'https://x.test/c.jpg', gallery: ['https://x.test/g.jpg'], max_attendees: 10, price_chf: 150, discount_price_chf: 120 });
      await event({ title: 'Main only', show_in_club: false, show_on_main: true });
      const old = await event({ title: 'Old one', date: past() });
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r1',$1,$2)`, [club.id, ANNA]);

      const r = await call('GET', '/api/events', { token: tok(ANNA) });
      expect(r.status).toBe(200);
      const mine = r.body.data.filter(e => e.id.startsWith('test-ev-'));
      expect(mine.map(e => e.title)).toEqual(['Club one', 'Old one']);
      expect(mine[0]).toMatchObject({
        id: club.id, name: 'Club one', status: 'upcoming', coverImage: 'https://x.test/c.jpg',
        galleryImages: ['https://x.test/g.jpg'], maxAttendees: 10, totalAttendees: 1, price: 150,
        discountPrice: 120, currency: 'CHF', registered: true, program: ['09:00 Breakfast', '10:00 Skiing'],
        description: 'Line one<br/><br/>Line &lt;b&gt;two&lt;/b&gt;', contractRequiredToAttend: [],
      });
      expect(mine[1]).toMatchObject({ id: old.id, status: 'past', registered: false, maxAttendees: null, discountPrice: null });
      const anon = await call('GET', '/api/events');
      expect(anon.body.data.find(e => e.id === club.id).registered).toBe(false);

      expect((await call('GET', `/api/events/${club.id}`, { token: tok(ANNA) })).body.data).toMatchObject({ id: club.id, registered: true, totalAttendees: 1 });
      // A main-site-only event is not listed in the club, but it can be looked up (the main site registers for it).
      const mainOnly = (await getPool().query(`SELECT id FROM events WHERE title = 'Main only' AND id LIKE 'test-ev-%'`)).rows[0].id;
      expect((await call('GET', `/api/events/${mainOnly}`, { token: tok(ANNA) })).body.data).toMatchObject({ id: mainOnly, registered: false });
      const hidden = await event({ show_in_club: false, show_on_main: false });
      expect((await call('GET', `/api/events/${hidden.id}`)).status).toBe(404);
    });

    it('registers for an event shown only on the main site', async () => {
      const e = await event({ show_in_club: false, show_on_main: true, max_attendees: 5 });
      expect((await call('POST', `/api/events/${e.id}/register`, { token: tok(ANNA) })).status).toBe(200);
      expect(await regs(e.id)).toEqual([ANNA]);
    });

    it('starts a payment for a paid event shown only on the main site', async () => {
      const e = await event({ show_in_club: false, show_on_main: true, price_chf: 80 });
      stripe.create.mockResolvedValue({ id: 'pi_test_main', client_secret: 'cs_main' });
      const r = await call('POST', `/api/events/${e.id}/payment-intent`, { token: tok(ANNA), body: {} });
      expect(r.status).toBe(200);
      expect(r.body.data).toMatchObject({ clientSecret: 'cs_main', amount: 80 });
    });

    it('registers for a free event once, and mails the team and the member', async () => {
      const e = await event({ title: 'Free day' });
      const r = await call('POST', `/api/events/${e.id}/register`, { token: tok(ANNA) });
      expect(r.status).toBe(200);
      expect(await regs(e.id)).toEqual([ANNA]);
      await vi.waitFor(() => expect(mail.notifyMember).toHaveBeenCalled());
      expect(mail.notifyOrder.mock.calls[0][0].subject).toContain('Free day');
      const again = await call('POST', `/api/events/${e.id}/register`, { token: tok(ANNA) });
      expect(again.status).toBe(409);
      expect(again.body.error).toMatch(/already registered/i);
      expect((await call('POST', `/api/events/${e.id}/register`)).status).toBe(401);
    });

    it('refuses full, past, paid, hidden and too-low-tier registrations', async () => {
      const full = await event({ max_attendees: 1 });
      expect((await call('POST', `/api/events/${full.id}/register`, { token: tok(ANNA) })).status).toBe(200);
      const r = await call('POST', `/api/events/${full.id}/register`, { token: tok(BEN) });
      expect(r.status).toBe(409);
      expect(r.body.error).toMatch(/full/i);

      const old = await event({ date: past() });
      expect((await call('POST', `/api/events/${old.id}/register`, { token: tok(ANNA) })).status).toBe(400);

      const paid = await event({ price_chf: 50 });
      expect((await call('POST', `/api/events/${paid.id}/register`, { token: tok(ANNA) })).status).toBe(400);

      const hidden = await event({ show_in_club: false, show_on_main: false });
      expect((await call('POST', `/api/events/${hidden.id}/register`, { token: tok(ANNA) })).status).toBe(404);

      const red = await event({ tier: 'red' });
      const low = await call('POST', `/api/events/${red.id}/register`, { token: tok(BEN) });
      expect(low.status).toBe(403);
      expect(low.body.error).toMatch(/Red/);
      await points(BEN, 5000);
      expect((await call('POST', `/api/events/${red.id}/register`, { token: tok(BEN) })).status).toBe(200);
      expect(mail.notifyMember).not.toHaveBeenCalledWith(expect.objectContaining({ subject: expect.stringContaining('full') }));
    });

    it('lets only one of two members take the last place', async () => {
      const e = await event({ max_attendees: 1 });
      const both = await Promise.all([ANNA, BEN].map(u => call('POST', `/api/events/${e.id}/register`, { token: tok(u) })));
      expect(both.map(r => r.status).sort()).toEqual([200, 409]);
      expect((await regs(e.id)).length).toBe(1);
    });

    it('cancels a free registration, and says so when there is none', async () => {
      const e = await event();
      await call('POST', `/api/events/${e.id}/register`, { token: tok(ANNA) });
      expect((await call('DELETE', `/api/events/${e.id}/register`, { token: tok(ANNA) })).status).toBe(200);
      expect(await regs(e.id)).toEqual([]);
      expect((await call('DELETE', `/api/events/${e.id}/register`, { token: tok(ANNA) })).status).toBe(404);
      expect(stripe.refund).not.toHaveBeenCalled();
    });

    it('checks place, tier and duplicates before taking a payment', async () => {
      const e = await event({ price_chf: 80, max_attendees: 1 });
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r2',$1,$2)`, [e.id, ANNA]);
      const dup = await call('POST', `/api/events/${e.id}/payment-intent`, { token: tok(ANNA), body: {} });
      expect(dup.status).toBe(409);
      const full = await call('POST', `/api/events/${e.id}/payment-intent`, { token: tok(BEN), body: {} });
      expect(full.status).toBe(409);
      expect(full.body.error).toMatch(/full/i);
      const black = await event({ price_chf: 80, tier: 'black' });
      expect((await call('POST', `/api/events/${black.id}/payment-intent`, { token: tok(BEN), body: {} })).status).toBe(403);
      expect(stripe.create).not.toHaveBeenCalled();
    });

    it('charges the discounted price and registers on a confirmed payment', async () => {
      const e = await event({ title: 'Paid day', price_chf: 100, discount_price_chf: 80 });
      stripe.create.mockResolvedValue({ id: 'pi_test_1', client_secret: 'cs_test' });
      const pi = await call('POST', `/api/events/${e.id}/payment-intent`, { token: tok(ANNA), body: {} });
      expect(pi.status).toBe(200);
      expect(pi.body.data).toMatchObject({ amount: 80, listAmount: 80 });
      expect(stripe.create.mock.calls[0][0].amount).toBe(8000);
      const pay = (await getPool().query('SELECT * FROM event_payments WHERE event_id = $1', [e.id])).rows[0];
      expect(pay).toMatchObject({ event_title: 'Paid day', status: 'pending' });

      stripe.retrieve.mockResolvedValue({ status: 'succeeded' });
      const ok = await call('POST', `/api/events/payments/${pay.id}/confirm`, { token: tok(ANNA) });
      expect(ok.status).toBe(200);
      expect(await regs(e.id)).toEqual([ANNA]);
      expect((await getPool().query('SELECT status FROM event_payments WHERE id = $1', [pay.id])).rows[0].status).toBe('paid');

      // Cancelling refunds the payment minus the fee.
      stripe.refund.mockResolvedValue({ id: 're_1' });
      expect((await call('DELETE', `/api/events/${e.id}/register`, { token: tok(ANNA) })).status).toBe(200);
      expect(stripe.refund).toHaveBeenCalledWith(expect.objectContaining({ payment_intent: 'pi_test_1', amount: 6400 }), undefined);
      expect(await regs(e.id)).toEqual([]);
    });

    it('registers the member when a voucher covers the whole price', async () => {
      const e = await event({ title: 'Voucher day', price_chf: 25 });
      await getPool().query(
        `INSERT INTO tier_vouchers (id, user_id, tier_key, amount_chf, code, expires_at)
         VALUES ('test-ev-v1', $1, 'white', 25, 'TESTEV-FREE', NOW() + INTERVAL '1 year')`, [ANNA]);
      const r = await call('POST', `/api/events/${e.id}/payment-intent`, { token: tok(ANNA), body: { voucherCode: 'testev-free' } });
      expect(r.status).toBe(200);
      expect(r.body.data).toMatchObject({ fullyCoveredByVoucher: true, registered: true, amount: 0 });
      expect(await regs(e.id)).toEqual([ANNA]);
      expect(stripe.create).not.toHaveBeenCalled();
      expect((await getPool().query(`SELECT redeemed_event_id FROM tier_vouchers WHERE id = 'test-ev-v1'`)).rows[0].redeemed_event_id).toBe(e.id);
    });

    it('registers a paid member even when the event filled up during payment', async () => {
      const e = await event({ price_chf: 30, max_attendees: 1 });
      await getPool().query(
        `INSERT INTO event_payments (id, event_id, user_id, event_title, amount_chf, stripe_payment_intent, status)
         VALUES ('test-ev-pay', $1, $2, 'x', 30, 'pi_test_2', 'pending')`, [e.id, BEN]);
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r3',$1,$2)`, [e.id, ANNA]);
      stripe.retrieve.mockResolvedValue({ status: 'succeeded' });
      expect((await call('POST', '/api/events/payments/test-ev-pay/confirm', { token: tok(BEN) })).status).toBe(200);
      expect(await regs(e.id)).toEqual([ANNA, BEN]);
    });
  });

  describe('admin side', () => {
    it('saves the new fields and lists attendee counts and placement', async () => {
      const c = await call('POST', '/api/events/admin', A({
        title: 'Test admin trip', date: future(), end_date: future(32), show_in_club: true, show_on_main: false,
        price_chf: 200, discount_price_chf: 150, program: 'Day 1\nDay 2', gallery: ['https://x.test/1.jpg'],
        tier: 'blue', max_attendees: 12,
      }));
      expect(c.status).toBe(200);
      const id = c.body.data.id;
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r4',$1,$2)`, [id, ANNA]);
      const list = await call('GET', '/api/events/admin', { token: tok(ADMIN) });
      expect(list.body.data.find(e => e.id === id)).toMatchObject({
        show_in_club: true, show_on_main: false, price_chf: 200, discount_price_chf: 150, program: 'Day 1\nDay 2',
        gallery: ['https://x.test/1.jpg'], tier: 'blue', max_attendees: 12, attendees: 1,
      });
      // An older client that sends no new fields keeps them.
      expect((await call('PUT', `/api/events/admin/${id}`, A({ title: 'Test admin trip 2' }))).status).toBe(200);
      const row = (await getPool().query('SELECT title, price_chf, gallery, show_in_club FROM events WHERE id = $1', [id])).rows[0];
      expect(row).toMatchObject({ title: 'Test admin trip 2', gallery: ['https://x.test/1.jpg'], show_in_club: true });
      expect(Number(row.price_chf)).toBe(200);
      // Free clears the discount.
      expect((await call('PUT', `/api/events/admin/${id}`, A({ price_chf: 0, discount_price_chf: null }))).status).toBe(200);
      const free = (await getPool().query('SELECT price_chf, discount_price_chf FROM events WHERE id = $1', [id])).rows[0];
      expect([Number(free.price_chf), free.discount_price_chf]).toEqual([0, null]);
      expect((await call('PUT', `/api/events/admin/${id}`, A({ price_chf: 10, discount_price_chf: 20 }))).status).toBe(400);
    });

    it('lists, adds and removes attendees, and names paid ones', async () => {
      const e = await event({ price_chf: 40, max_attendees: 1 });
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r5',$1,$2)`, [e.id, ANNA]);
      await getPool().query(
        `INSERT INTO event_payments (id, event_id, user_id, event_title, amount_chf, stripe_payment_intent, status)
         VALUES ('test-ev-pay2', $1, $2, 'x', 40, 'pi_3', 'paid')`, [e.id, ANNA]);
      expect((await call('GET', `/api/events/admin/${e.id}/attendees`, { token: tok(BEN) })).status).toBe(403);

      // Adding goes past the limit: the team decides.
      const add = await call('POST', `/api/events/admin/${e.id}/attendees`, A({ userId: BEN }));
      expect(add.status).toBe(200);
      expect((await call('POST', `/api/events/admin/${e.id}/attendees`, A({ userId: BEN }))).status).toBe(409);
      expect((await call('POST', `/api/events/admin/${e.id}/attendees`, A({ userId: 'test-ev-nobody' }))).status).toBe(400);

      const list = await call('GET', `/api/events/admin/${e.id}/attendees`, { token: tok(ADMIN) });
      expect(list.status).toBe(200);
      expect(list.body.data).toEqual([
        expect.objectContaining({ userId: ANNA, name: 'Anna Alp', email: 'anna@example.com', amountPaid: 40, addedBy: null }),
        expect.objectContaining({ userId: BEN, name: 'Ben Berg', email: 'ben@example.com', amountPaid: 0, addedBy: ADMIN }),
      ]);
      expect(list.body.data[0].registeredAt).toBeTruthy();

      const del = await call('DELETE', `/api/events/admin/${e.id}/attendees/${ANNA}`, { token: tok(ADMIN) });
      expect(del.status).toBe(200);
      expect(del.body.data).toEqual({ paid: true });
      expect(await regs(e.id)).toEqual([BEN]);
      expect((await call('DELETE', `/api/events/admin/${e.id}/attendees/${ANNA}`, { token: tok(ADMIN) })).status).toBe(404);
      expect(stripe.refund).not.toHaveBeenCalled();
    });

    it('deletes an event with its free registrations, for admins only', async () => {
      const e = await event();
      await call('POST', `/api/events/${e.id}/register`, { token: tok(ANNA) });
      expect((await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(BEN) })).status).toBe(403);
      expect((await call('DELETE', `/api/events/admin/${e.id}`)).status).toBe(401);
      expect(await regs(e.id)).toEqual([ANNA]);
      expect((await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) })).status).toBe(200);
      expect((await getPool().query('SELECT 1 FROM events WHERE id = $1', [e.id])).rowCount).toBe(0);
      expect(await regs(e.id)).toEqual([]);
      expect((await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) })).status).toBe(404);
    });

    it('keeps an event while someone on it has paid, and keeps the payment record afterwards', async () => {
      const e = await event({ price_chf: 80 });
      await getPool().query(`INSERT INTO event_registrations (id, event_id, user_id) VALUES ('test-ev-r-del',$1,$2)`, [e.id, ANNA]);
      await getPool().query(
        `INSERT INTO event_payments (id, event_id, user_id, event_title, amount_chf, status)
         VALUES ('test-ev-pay-del', $1, $2, 'x', 80, 'paid')`, [e.id, ANNA]);
      const no = await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) });
      expect(no).toMatchObject({ status: 409, body: { error: 'event_paid' } });
      expect(await regs(e.id)).toEqual([ANNA]);

      // Taken off the event (and refunded in Stripe) by the team: now it can go.
      await call('DELETE', `/api/events/admin/${e.id}/attendees/${ANNA}`, { token: tok(ADMIN) });
      expect((await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) })).status).toBe(200);
      expect((await getPool().query(`SELECT 1 FROM event_payments WHERE id = 'test-ev-pay-del'`)).rowCount).toBe(1);
    });

    it('keeps an event that a collectible needs', async () => {
      const e = await event();
      const db = getPool();
      try {
        await db.query(`INSERT INTO collectible_series (id, name) VALUES ('test-ev-series', 'Test series')`);
        await db.query(
          `INSERT INTO collectible_cards (id, series_id, card_number, name, requires_event_id)
           VALUES ('test-ev-card', 'test-ev-series', 1, 'Test card', $1)`, [e.id]);
        expect(await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) }))
          .toMatchObject({ status: 409, body: { error: 'event_collectible' } });
      } finally {
        await db.query(`DELETE FROM collectible_series WHERE id = 'test-ev-series'`);
      }
      expect((await call('DELETE', `/api/events/admin/${e.id}`, { token: tok(ADMIN) })).status).toBe(200);
    });

    it('offers the member list, and says when it cannot be read', async () => {
      const r = await call('GET', '/api/events/admin/members', { token: tok(ADMIN) });
      expect(r.body.data).toEqual([
        { userId: ANNA, name: 'Anna Alp', email: 'anna@example.com' },
        { userId: BEN, name: 'Ben Berg', email: 'ben@example.com' },
      ]);
      members.list.mockRejectedValue(new Error('down'));
      const down = await call('GET', '/api/events/admin/members', { token: tok(ADMIN) });
      expect(down.status).toBe(502);
      expect(down.body.error).toBe('members_unavailable');
    });

    it('imports the Engage events and attendees once, as club only', async () => {
      const w2 = {
        '/event': { events: [
          { id: 'w2-one', name: 'Engage day', startDate: future(10), endDate: future(11), location: 'Laax',
            description: JSON.stringify([{ type: 'paragraph', content: [{ text: 'Hello' }] }, { type: 'paragraph', content: [{ text: 'World' }] }]),
            program: JSON.stringify([{ type: 'paragraph', content: [{ text: '08:00 Meet' }] }]),
            coverImage: 'https://x.test/w2.jpg', galleryImages: ['https://x.test/w2a.jpg', 'not a url'],
            maxAttendees: 20, price: 90, discountPrice: 70, currency: 'CHF' },
          { id: 'w2-two', name: 'Free evening', startDate: past(5), price: 0 },
        ] },
        '/event/w2-one/attendees': { attendees: [{ attendeeId: ANNA }, { attendeeId: BEN }] },
        '/event/w2-two/attendees': { attendees: [] },
      };
      const realFetch = globalThis.fetch;
      globalThis.fetch = vi.fn(async (u) => {
        const path = String(u).replace('https://api.wallettwo.com/event/v1/api', '');
        return new Response(JSON.stringify(w2[path] ?? {}), { status: w2[path] ? 200 : 404 });
      });
      try {
        const r = await call('POST', '/api/events/admin/import-engage', { token: tok(ADMIN) });
        expect(r.status).toBe(200);
        expect(r.body.data).toEqual({ imported: 2, skipped: 0, attendees: 2 });
        const one = (await getPool().query('SELECT * FROM events WHERE id = $1', ['w2-one'])).rows[0];
        expect(one).toMatchObject({
          title: 'Engage day', location: 'Laax', description: 'Hello\n\nWorld', program: '08:00 Meet',
          image_url: 'https://x.test/w2.jpg', gallery: ['https://x.test/w2a.jpg'], max_attendees: 20,
          show_in_club: true, show_on_main: false, imported_from: 'engage',
        });
        expect([Number(one.price_chf), Number(one.discount_price_chf)]).toEqual([90, 70]);
        expect(await regs('w2-one')).toEqual([ANNA, BEN]);
        const names = (await getPool().query(`SELECT name, email FROM event_registrations WHERE user_id = $1 AND event_id = 'w2-one'`, [BEN])).rows[0];
        expect(names).toEqual({ name: 'Ben Berg', email: 'ben@example.com' });

        const again = await call('POST', '/api/events/admin/import-engage', { token: tok(ADMIN) });
        expect(again.body.data).toEqual({ imported: 0, skipped: 2, attendees: 0 });
      } finally {
        globalThis.fetch = realFetch;
      }
    });

    it('says when Engage cannot be read', async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = vi.fn(async () => new Response('{}', { status: 503 }));
      try {
        const r = await call('POST', '/api/events/admin/import-engage', { token: tok(ADMIN) });
        expect(r.status).toBe(502);
        expect(r.body.error).toBe('engage_unavailable');
      } finally {
        globalThis.fetch = realFetch;
      }
    });
  });
});
