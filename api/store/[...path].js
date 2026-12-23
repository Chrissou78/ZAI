import { randomUUID } from 'crypto';
import { getPool, initDB, requireAdmin, isAdmin, mediaClubColumn, mediaMainColumns, shopTablesReady } from '../db.js';
import { onPaymentSucceeded } from '../_lib/shopCheckout.js';
import { countOrdersToShip } from '../_lib/shopOrders.js';
import { pointsForAmount, chfForPoints, categoryEarnsPoints, pointsToCoverCHF, TIERS, VOUCHER_VALID_YEARS, tierForPoints, effectivePriceCHF } from '../points.js';
import { applyCors, authenticate } from '../middleware.js';
import { notifyOrder, notifyMember, mailStatus, SALES_COPY_TO } from '../_lib/mailer.js';
import { envReport } from '../_lib/envcheck.js';
import { stripeAccountStatus } from '../_lib/stripecheck.js';
import { getStripe, chargeContext, applyChargeRouting, onPaymentAccount, DIRECT_CHARGES } from '../_lib/stripe.js';
import {
  findActivePromo, claimPromo, listPromos, createPromo, updatePromo, removePromo,
  listClaims, validatePromoInput,
} from '../_lib/promos.js';
import { validateStoryMainFields, notifyMain } from '../_lib/shop.js';

// ══════════════════════════════════════════════════════════
// TIERS — the table lives in api/points.js (single source of truth,
// shared with the vouchers logic). These shims keep the existing
// rewards-balance response shape working against the new 5-tier scheme.
// Note there is now no tier below the first threshold, so tierFor() can
// return null and callers must handle it.
// ══════════════════════════════════════════════════════════
function tierFor(points) {
  return tierForPoints(points);
}

/** Upper bound of a tier = one below the next tier's floor, or null. */
function tierCeiling(tier) {
  if (!tier) return TIERS[0] ? TIERS[0].min - 1 : null;
  const idx = TIERS.findIndex(t => t.key === tier.key);
  return idx >= 0 && idx < TIERS.length - 1 ? TIERS[idx + 1].min - 1 : null;
}

function nextTier(current) {
  if (!current) return TIERS[0] || null;
  const idx = TIERS.findIndex(t => t.key === current.key);
  return idx >= 0 && idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
}

// ══════════════════════════════════════════════════════════
// POINTS HELPERS (also used by products route via import)
// ══════════════════════════════════════════════════════════
export async function getBalance(userId) {
  const r = await getPool().query(
    'SELECT COALESCE(SUM(amount), 0)::int AS balance FROM points_ledger WHERE user_id = $1',
    [userId]
  );
  return r.rows[0].balance;
}

export async function addPoints(userId, amount, type, description, relatedId) {
  const id = randomUUID();
  await getPool().query(
    `INSERT INTO points_ledger (id, user_id, amount, type, description, related_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, userId, amount, type, description || '', relatedId || '']
  );
  return id;
}

export async function spendPoints(userId, amount, type, description, relatedId) {
  const bal = await getBalance(userId);
  if (bal < amount) throw new Error('INSUFFICIENT_POINTS');
  return addPoints(userId, -amount, type, description, relatedId);
}

// Kept as a named export because api/products imports it. Delegates to the
// shared economics module so the earn rate lives in exactly one place.
export function pointsFromCHF(priceCHF) {
  return pointsForAmount(priceCHF);
}

export async function logPurchase(userId, { source, itemId, itemTitle, itemImage, category, amountCHF, pointsUsed, pointsEarned }) {
  const id = randomUUID();
  await getPool().query(
    `INSERT INTO purchase_history (id, user_id, source, item_id, item_title, item_image, category, amount_chf, points_used, points_earned)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, userId, source, itemId, itemTitle || '', itemImage || '', category || '',
     amountCHF || 0, pointsUsed || 0, pointsEarned || 0]
  );
  return id;
}

// ══════════════════════════════════════════════════════════
// RAW BODY HELPER (for Stripe webhook)
// ══════════════════════════════════════════════════════════
async function rawBuffer(readable) {
  const chunks = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

// ══════════════════════════════════════════════════════════
// SUB-HANDLERS
// ══════════════════════════════════════════════════════════

// ── REWARDS ─────────────────────────────────────────────
async function handleRewards(req, res, segments, method, userId) {

  // GET /api/store/rewards/balance
  if (method === 'GET' && segments[0] === 'balance') {
    const balance = await getBalance(userId);
    const tier = tierFor(balance);
    const next = nextTier(tier);
    // `tier` is null below the first threshold — there is no entry tier in
    // the new scheme, so callers get nulls rather than a fabricated "Blue".
    return res.json({
      success: true,
      data: {
        balance,
        tier: tier ? tier.name : null,
        tierKey: tier ? tier.key : null,
        tierFloor: tier ? tier.min : null,
        tierCeiling: tierCeiling(tier),
        voucherCHF: tier ? tier.voucherCHF : null,
        nextTier: next ? next.name : null,
        nextTierFloor: next ? next.min : null,
        pointsToNext: next ? Math.max(0, next.min - balance) : 0,
      },
    });
  }

  // GET /api/store/rewards/history?page=1&limit=20
  if (method === 'GET' && segments[0] === 'history') {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const [rows, countRes] = await Promise.all([
      getPool().query(
        `SELECT id, amount, type, description, related_id, created_at
         FROM points_ledger WHERE user_id = $1
         ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      ),
      getPool().query(
        'SELECT COUNT(*)::int AS total FROM points_ledger WHERE user_id = $1',
        [userId]
      ),
    ]);

    return res.json({
      success: true,
      data: rows.rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  }

  // GET /api/store/rewards/tiers
  if (method === 'GET' && segments[0] === 'tiers') {
    return res.json({
      success: true,
      data: TIERS.map(t => ({
        key: t.key,
        name: t.name,
        floor: t.min,
        ceiling: tierCeiling(t),
        voucherCHF: t.voucherCHF,
      })),
    });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── DEALS ───────────────────────────────────────────────
// ── Shared deal-redemption fulfillment ──────────────────
// Called from two places: the Stripe webhook (payment_intent.succeeded /
// checkout.session.completed) AND a client-triggered confirm endpoint below.
// The client-triggered path exists because webhook delivery is not
// guaranteed to reach every deployment (misconfigured/unregistered webhook,
// signing-secret mismatch, network issues) — without it a customer can pay
// successfully in the Stripe UI and never actually receive their points
// deduction or their product, which is exactly the "paid but nothing
// happened" bug this was written to close. Both callers are guarded by the
// same idempotency check, so whichever one runs first "wins" and the other
// becomes a no-op.
async function fulfillDealRedemption({ redemptionId, dealId, userId, pointsUsed, amountCHF, stripePaymentIntentId }) {
  const already = await getPool().query(
    `SELECT status FROM deal_redemptions WHERE id = $1`, [redemptionId]
  );
  if (!already.rows.length) {
    return { ok: false, reason: 'not_found' };
  }
  if (already.rows[0].status === 'paid') {
    return { ok: true, alreadyProcessed: true };
  }

  const pts = parseInt(pointsUsed) || 0;

  // Deduct points used as discount
  if (pts > 0) {
    try {
      await spendPoints(userId, pts, 'deal_redeem', `Deal purchase: ${dealId}`, redemptionId);
    } catch (e) {
      console.error('[deal-fulfill] Points deduction failed:', e.message);
    }
  }

  // Update redemption status, reading back the delivery address for the
  // team's notification below.
  const paidRes = await getPool().query(
    `UPDATE deal_redemptions SET status = 'paid', stripe_payment_intent = $2, updated_at = NOW()
    WHERE id = $1
    RETURNING ${SHIP_COLS}`,
    [redemptionId, stripePaymentIntentId || null]
  );
  const shipping = shipFromRow(paidRes.rows[0]);

  // Decrement spots
  await getPool().query(
    `UPDATE deals SET spots_left = GREATEST(0, spots_left - 1), updated_at = NOW()
    WHERE id = $1 AND spots_total > 0`,
    [dealId]
  );

  // The deal row is loaded BEFORE awarding points because the award now
  // depends on its category: only physical zai goods earn. Events,
  // services and anything not on the allowlist earn nothing.
  const dealRes = await getPool().query(
    'SELECT title, contract_address, image_url, category FROM deals WHERE id = $1', [dealId]
  );
  const deal = dealRes.rows[0];

  // Award loyalty points — 1 point per unit of currency spent, physical only.
  let earnedPts = 0;
  if (categoryEarnsPoints(deal?.category)) {
    earnedPts = pointsForAmount(amountCHF);
    if (earnedPts > 0) {
      await addPoints(userId, earnedPts, 'purchase', `Deal purchase: ${dealId}`, redemptionId);
    }
  } else {
    console.log(`[deal-fulfill] No points awarded for deal ${dealId} — category "${deal?.category || 'unknown'}" is not point-earning`);
  }

  try {
    await logPurchase(userId, {
      source: 'deal', itemId: dealId, itemTitle: deal?.title, itemImage: deal?.image_url,
      category: deal?.category, amountCHF: amountCHF, pointsUsed: pts, pointsEarned: earnedPts,
    });
  } catch (logErr) {
    console.error('[deal-fulfill] Failed to log purchase history (non-fatal):', logErr.message);
  }

  // Tell the zai team a paid order came in. Not awaited: a mail failure must
  // never affect a purchase that has already been paid for and fulfilled.
  buyerLine(userId).then(({ who, email }) => notifyOrder({
    subject: `New deal purchase — ${deal?.title || dealId}`,
    cc: SALES_COPY_TO,
    title: 'A member purchased a deal',
    rows: [
      ['Item', deal?.title || dealId],
      ['Member', who],
      ['Email', email || '—'],
      ...shippingRows(shipping),
      ['Paid', `CHF ${Number(amountCHF || 0).toFixed(2)}`],
      ['Points applied', pts > 0 ? `${pts} pts` : 'none'],
      ['Points earned', earnedPts > 0 ? `${earnedPts} pts` : 'none'],
      ['Category', deal?.category || '—'],
      ['Redemption ID', redemptionId],
    ],
    footNote: 'Sent automatically when a deal purchase is confirmed.',
  })).catch(() => {});

  // And the member's own receipt. They have just been charged, so they should
  // have something in writing from zai and not only a line on their statement.
  buyerLine(userId).then(({ who, email }) => notifyMember({
    to: email,
    subject: `Your zai order — ${deal?.title || dealId}`,
    title: 'Thank you for your order',
    greeting: who && who !== userId ? `Hi ${who},` : 'Hi,',
    rows: [
      ['Item', deal?.title || dealId],
      ['Paid', `CHF ${Number(amountCHF || 0).toFixed(2)}`],
      ...(pts > 0 ? [['Points applied', `${pts} pts`]] : []),
      ...(earnedPts > 0 ? [['Points earned', `${earnedPts} pts`]] : []),
      ['Order reference', redemptionId],
    ],
    footNote: 'We will be in touch about delivery. Keep this reference if you need to contact us about the order.',
  })).catch(() => {});

  // ── Auto-mint NFT for the deal (non-fatal if it fails) ──
  let minted = false;
  try {
    if (deal?.contract_address) {
      const userRes = await getPool().query(
        'SELECT wallet FROM user_profiles WHERE user_id = $1', [userId]
      );
      const wallet = userRes.rows[0]?.wallet;

      if (wallet) {
        const RWA_BASE = 'https://rwa.onchainlabs.ch/v1/api';
        const apiKey = process.env.WALLETTWO_API_KEY;

        const rwaListRes = await fetch(`${RWA_BASE}/rwa?limit=200`, {
          headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        });
        const rwaList = await rwaListRes.json();
        const rwas = Array.isArray(rwaList) ? rwaList : (rwaList.rwas || rwaList.data || rwaList.result || []);
        const rwa = rwas.find(r =>
          (r.smartContractAddress || '').toLowerCase() === deal.contract_address.toLowerCase()
        );

        if (rwa) {
          const mintRes = await fetch(`${RWA_BASE}/rwa/${rwa.id}/mint`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
            body: JSON.stringify({ wallet, address: wallet }),
          });
          const mintData = await mintRes.json();
          const mintOk = mintRes.ok && mintData?.success !== false;

          try {
            await getPool().query(
              `INSERT INTO mint_attempts (id, source, user_id, rwa_id, product_name, requested_wallet, http_status, ok, error_detail, nft_snapshot, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
              [randomUUID(), 'deal-fulfill', userId, rwa.id, deal.title || '', wallet,
               mintRes.status, mintOk, mintOk ? null : (mintData?.message || mintData?.error || 'Unknown error'),
               mintData?.nft ? JSON.stringify(mintData.nft) : null]
            );
          } catch (logErr) {
            console.error('[MINT-DEBUG] Failed to log mint attempt:', logErr.message);
          }

          if (mintOk) {
            try {
              await getPool().query(
                `INSERT INTO product_claims (id, user_id, product_id, claimed_at)
                VALUES ($1, $2, $3, NOW())
                ON CONFLICT (user_id, product_id) DO NOTHING`,
                [randomUUID(), userId, rwa.id]
              );
              console.log(`[deal-fulfill] ✓ NFT minted for deal ${dealId} → ${wallet} (RWA: ${rwa.id})`);
              minted = true; // only set once the claim record is actually persisted
            } catch (claimWriteErr) {
              console.error('[deal-fulfill] Mint succeeded but product_claims write failed:', claimWriteErr.message);
            }
          } else {
            console.error('[deal-fulfill] NFT mint failed:', mintData?.message || mintData?.error || 'Unknown error');
          }
        } else {
          console.error(`[deal-fulfill] No RWA found for contract ${deal.contract_address}`);
        }
      } else {
        console.error(`[deal-fulfill] No wallet found for user ${userId}`);
      }
    }
  } catch (mintErr) {
    console.error('[deal-fulfill] NFT mint error (non-fatal):', mintErr.message);
  }

  console.log(`[deal-fulfill] ✓ Redemption ${redemptionId} paid — ${pts}pts spent, ${earnedPts}pts earned, CHF ${amountCHF}`);

  return { ok: true, alreadyProcessed: false, pointsDeducted: pts, pointsEarned: earnedPts, minted };
}

// ── TIER EVENT VOUCHERS ───────────────────────────────────
// One voucher per member per tier, unlocked by reaching that tier's point
// threshold. Codes are minted on claim rather than up front, so unclaimed
// tiers hold no dormant codes. The UNIQUE(user_id, tier_key) constraint —
// not an application-level check — is what makes claiming idempotent under
// concurrent requests.
const VOUCHER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1

function makeVoucherCode(tierKey, amountCHF) {
  let block = '';
  for (let i = 0; i < 4; i++) {
    block += VOUCHER_CODE_ALPHABET[Math.floor(Math.random() * VOUCHER_CODE_ALPHABET.length)];
  }
  return `ZAI-${tierKey.slice(0, 3).toUpperCase()}${amountCHF}-${block}`;
}

/**
 * Coerce a client-supplied money/points value to a number, or null if it is
 * not one. The admin form sends price_chf straight through, and it used to go
 * unchecked into a numeric column — so a display-formatted value like "1'950"
 * surfaced as a raw Postgres "invalid input syntax for type numeric" error.
 * Tolerates the grouping characters a formatted price can carry.
 */
/** Buyer details for an order notification. Never throws. */
async function buyerLine(userId) {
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

function toNumberOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let cleaned = String(v)
    .replace(/['’  \s]/g, '')
    .replace(/[A-Za-z]+/g, '');
  // A lone comma is a decimal point in de-CH/fr-CH input; commas alongside
  // a dot are grouping and drop out.
  if (cleaned.includes(',') && !cleaned.includes('.')) cleaned = cleaned.replace(',', '.');
  else cleaned = cleaned.replace(/,/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Shipping details captured at checkout. Stored on the order rather than read
 * from the profile at fulfilment time, so a later profile edit cannot silently
 * change where an already-placed order was meant to go.
 */
function readShipping(body) {
  const f = (v) => String(v ?? '').trim();
  return {
    firstName:  f(body?.shipping?.firstName),
    familyName: f(body?.shipping?.familyName),
    street:     f(body?.shipping?.street),
    postcode:   f(body?.shipping?.postcode),
    city:       f(body?.shipping?.city),
    country:    f(body?.shipping?.country),
    phone:      f(body?.shipping?.phone),
  };
}

const SHIP_COLS = `ship_first_name, ship_family_name, ship_street,
                   ship_postcode, ship_city, ship_country, ship_phone`;
const shipValues = (sh) => [sh.firstName, sh.familyName, sh.street,
                            sh.postcode, sh.city, sh.country, sh.phone];

/**
 * Delivery details as mail rows for the zai team, so an order can be handled
 * straight from the email without opening the admin. Takes the readShipping()
 * shape; shipFromRow() converts a deal_redemptions row into it.
 */
function shippingRows(sh) {
  const name = [sh.firstName, sh.familyName].filter(Boolean).join(' ');
  const town = [sh.postcode, sh.city].filter(Boolean).join(' ');
  const address = [name, sh.street, town, sh.country].filter(Boolean).join(', ');
  return [
    ['Delivery address', address || '—'],
    ['Phone', sh.phone || '—'],
  ];
}
const shipFromRow = (r = {}) => ({
  firstName: r.ship_first_name, familyName: r.ship_family_name, street: r.ship_street,
  postcode: r.ship_postcode, city: r.ship_city, country: r.ship_country, phone: r.ship_phone,
});

/** Copy the address onto the profile when the member ticks "save as default". */
async function maybeSaveDefaultAddress(userId, sh, save) {
  if (!save) return;
  try {
    await getPool().query(
      `UPDATE user_profiles
          SET given_name   = COALESCE(NULLIF($2,''), given_name),
              family_name  = COALESCE(NULLIF($3,''), family_name),
              address      = COALESCE(NULLIF($4,''), address),
              postal_code  = COALESCE(NULLIF($5,''), postal_code),
              city         = COALESCE(NULLIF($6,''), city),
              country      = COALESCE(NULLIF($7,''), country),
              phone_number = COALESCE(NULLIF($8,''), phone_number),
              updated_at   = NOW()
        WHERE user_id = $1`,
      [userId, sh.firstName, sh.familyName, sh.street, sh.postcode, sh.city, sh.country, sh.phone]
    );
  } catch (e) {
    // Never fail a purchase because the convenience copy did not stick.
    console.error('[orders] saving default address failed (non-fatal):', e.message);
  }
}

// ── ADMIN: manual points grants ──────────────────────────
// zai award points outside the normal earn paths (an investor allocation, a
// goodwill correction). points_ledger is append-only and getBalance() sums it,
// so a grant is simply a positive row — granted points spend on the deals page
// straight away with no extra plumbing.
const MAX_GRANT = 1_000_000;

async function handleStoreAdmin(req, res, segments, method, decoded) {
  await requireAdmin(decoded);

  if (segments[0] === 'promos') {
    return handlePromoAdmin(req, res, segments.slice(1), method, decoded);
  }

  // GET /api/store/admin/members — the picker's options, with live balances so
  // an admin can see what someone already holds before topping them up.
  if (method === 'GET' && segments[0] === 'members') {
    const rows = (await getPool().query(`
      SELECT p.user_id,
             COALESCE(NULLIF(TRIM(p.name), ''),
                      NULLIF(TRIM(CONCAT_WS(' ', p.given_name, p.family_name)), ''),
                      p.email, p.user_id) AS name,
             COALESCE(p.email, '') AS email,
             COALESCE((SELECT SUM(amount) FROM points_ledger l WHERE l.user_id = p.user_id), 0)::int AS balance
        FROM user_profiles p
       ORDER BY name ASC
    `)).rows;
    return res.json({ success: true, data: rows });
  }

  // POST /api/store/admin/points/grant  { userIds[], amount, note, batchId }
  if (method === 'POST' && segments[0] === 'points' && segments[1] === 'grant') {
    const b = req.body || {};
    const userIds = Array.isArray(b.userIds) ? [...new Set(b.userIds.filter(Boolean))] : [];
    const amount = Number(b.amount);
    const note = String(b.note || '').trim();
    // The client sends one id per confirmed submission. Retrying the same
    // submission re-sends the same id, so the unique index turns it into a
    // no-op instead of a second award.
    const batchId = String(b.batchId || '').trim();

    if (!userIds.length) {
      return res.status(400).json({ success: false, error: 'Select at least one member' });
    }
    if (!Number.isInteger(amount) || amount === 0) {
      return res.status(400).json({ success: false, error: 'Amount must be a whole number and not zero' });
    }
    if (Math.abs(amount) > MAX_GRANT) {
      return res.status(400).json({ success: false, error: `Amount must be between -${MAX_GRANT} and ${MAX_GRANT}` });
    }
    if (!batchId) {
      return res.status(400).json({ success: false, error: 'Missing batchId' });
    }

    // Deducting more than someone holds would leave a negative balance, which
    // no other code path can produce — refuse rather than create one.
    if (amount < 0) {
      const short = (await getPool().query(`
        SELECT p.user_id,
               COALESCE((SELECT SUM(l.amount) FROM points_ledger l WHERE l.user_id = p.user_id), 0)::int AS balance
          FROM user_profiles p WHERE p.user_id = ANY($1)
      `, [userIds])).rows.filter(r => r.balance + amount < 0);
      if (short.length) {
        return res.status(400).json({
          success: false, error: 'Deduction exceeds balance',
          detail: `${short.length} of ${userIds.length} selected member(s) hold fewer than ${Math.abs(amount)} points.`,
        });
      }
    }

    const description = note || (amount > 0 ? 'Points awarded by zai' : 'Points adjusted by zai');
    const client = await getPool().connect();
    const granted = [];
    try {
      await client.query('BEGIN');
      for (const uid of userIds) {
        const r = await client.query(
          `INSERT INTO points_ledger (id, user_id, amount, type, description, related_id)
           VALUES ($1, $2, $3, 'admin_grant', $4, $5)
           ON CONFLICT DO NOTHING
           RETURNING user_id`,
          [randomUUID(), uid, amount, description, batchId]
        );
        if (r.rowCount) granted.push(uid);
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    const balances = (await getPool().query(`
      SELECT user_id, COALESCE(SUM(amount), 0)::int AS balance
        FROM points_ledger WHERE user_id = ANY($1) GROUP BY user_id
    `, [userIds])).rows;

    console.log(`[points-grant] ${decoded.userId} granted ${amount} to ${granted.length}/${userIds.length} (batch ${batchId})`);
    return res.json({
      success: true,
      data: {
        amount,
        requested: userIds.length,
        granted: granted.length,
        // A repeat submission lands here: nothing written, balances unchanged.
        skippedAsDuplicate: userIds.length - granted.length,
        balances,
      },
    });
  }

  // GET /api/store/admin/notifications/status — can we actually send mail?
  if (method === 'GET' && segments[0] === 'notifications' && segments[1] === 'status') {
    return res.json({ success: true, data: await mailStatus() });
  }

  // GET /api/store/admin/diagnostics — what is configured on whichever
  // deployment answered this request, plus a live SMTP check.
  //
  // Names and set/missing only, never a value: enough to see that a variable
  // did not reach the running process, which is the failure this exists for.
  // Admin-gated by requireAdmin() above, like everything else on this router.
  if (method === 'GET' && segments[0] === 'diagnostics') {
    const [mail, stripe] = await Promise.all([mailStatus(), stripeAccountStatus()]);
    return res.json({ success: true, data: { env: envReport(), mail, stripe } });
  }

  // GET /api/store/admin/orders/pending-count — just the number, for the
  // indicator dots. Deliberately separate from the list above: the sidebar
  // polls this once a minute and has no use for 500 rows of order detail.
  if (method === 'GET' && segments[0] === 'orders' && segments[1] === 'pending-count') {
    const r = await getPool().query(
      `SELECT COUNT(*)::int AS count FROM deal_redemptions
        WHERE status = 'paid' AND COALESCE(fulfilment_status, 'to_process') = 'to_process'`
    );
    // The shop count is extra: when it fails, the deal count still answers.
    const shopCount = shopTablesReady()
      ? await countOrdersToShip(getPool()).catch(e => { console.error('[store] shop pending count failed:', e.message); return 0; })
      : 0;
    return res.json({ success: true, count: r.rows[0].count + shopCount });
  }

  // GET /api/store/admin/orders — everything the fulfilment team needs.
  // Deal orders only: event registrations have nothing to ship.
  if (method === 'GET' && segments[0] === 'orders' && segments.length === 1) {
    const rows = (await getPool().query(`
      SELECT r.id, r.order_ref, r.status, r.fulfilment_status, r.shipped_at,
             r.points_used, r.amount_chf, r.points_only, r.created_at,
             r.ship_first_name, r.ship_family_name, r.ship_street,
             r.ship_postcode, r.ship_city, r.ship_country, r.ship_phone,
             d.title AS item_title, d.category AS item_category, d.image_url AS item_image,
             p.user_id AS member_id,
             COALESCE(NULLIF(TRIM(p.name), ''),
                      NULLIF(TRIM(CONCAT_WS(' ', p.given_name, p.family_name)), ''),
                      p.email, r.user_id) AS member_name,
             COALESCE(p.email, '') AS member_email,
             -- Fall back to the profile for orders placed before checkout
             -- captured an address, so the team still has somewhere to ship.
             p.address AS profile_street, p.postal_code AS profile_postcode,
             p.city AS profile_city, p.country AS profile_country,
             p.phone_number AS profile_phone
        FROM deal_redemptions r
        LEFT JOIN deals d ON d.id = r.deal_id
        LEFT JOIN user_profiles p ON p.user_id = r.user_id
       WHERE r.status = 'paid'
       ORDER BY r.created_at DESC
       LIMIT 500
    `)).rows;
    return res.json({ success: true, data: rows });
  }

  // POST /api/store/admin/orders/:id/ship  { shipped: boolean }
  if (method === 'POST' && segments[0] === 'orders' && segments[2] === 'ship') {
    const shipped = req.body?.shipped !== false;
    const r = await getPool().query(
      `UPDATE deal_redemptions
          SET fulfilment_status = $2,
              shipped_at = CASE WHEN $2 = 'shipped' THEN NOW() ELSE NULL END,
              updated_at = NOW()
        WHERE id = $1
        RETURNING id, order_ref, fulfilment_status, shipped_at`,
      [segments[1], shipped ? 'shipped' : 'to_process']
    );
    if (!r.rowCount) return res.status(404).json({ success: false, error: 'Order not found' });
    return res.json({ success: true, data: r.rows[0] });
  }

  // GET /api/store/admin/points/history — what has been awarded by hand
  if (method === 'GET' && segments[0] === 'points' && segments[1] === 'history') {
    const rows = (await getPool().query(`
      SELECT l.id, l.user_id, l.amount, l.description, l.related_id, l.created_at,
             COALESCE(NULLIF(TRIM(p.name), ''), p.email, l.user_id) AS name
        FROM points_ledger l
        LEFT JOIN user_profiles p ON p.user_id = l.user_id
       WHERE l.type = 'admin_grant'
       ORDER BY l.created_at DESC
       LIMIT 100
    `)).rows;
    return res.json({ success: true, data: rows });
  }

  return res.status(404).json({ error: 'Not found' });
}

async function handleVouchers(req, res, segments, method, userId) {
  // GET /api/store/vouchers
  if (method === 'GET' && segments.length === 0) {
    const balance = await getBalance(userId);
    const rows = (await getPool().query(
      'SELECT tier_key, amount_chf, code, expires_at, redeemed_at FROM tier_vouchers WHERE user_id = $1',
      [userId]
    )).rows;
    const byTier = Object.fromEntries(rows.map(r => [r.tier_key, r]));
    const current = tierForPoints(balance);

    return res.json({
      success: true,
      data: {
        balance,
        currentTier: current ? current.key : null,
        tiers: TIERS.map(t => {
          const claimed = byTier[t.key];
          return {
            key: t.key,
            name: t.name,
            minPoints: t.min,
            amountCHF: t.voucherCHF,
            unlocked: balance >= t.min,
            claimed: !!claimed,
            code: claimed ? claimed.code : null,
            expiresAt: claimed ? claimed.expires_at : null,
            redeemedAt: claimed ? claimed.redeemed_at : null,
          };
        }),
      },
    });
  }

  // POST /api/store/vouchers/validate  { code }
  // Read-only check used by checkout UIs before taking payment. It never
  // marks the voucher as used — redemption happens only once a payment is
  // actually confirmed, so an abandoned checkout can't burn a voucher.
  if (method === 'POST' && segments.length === 1 && segments[0] === 'validate') {
    const raw = (req.body && req.body.code) || '';
    const code = String(raw).trim().toUpperCase();
    if (!code) return res.status(400).json({ success: false, error: 'Voucher code is required' });

    // Scoped to this user: a valid code belonging to someone else must look
    // exactly like a code that does not exist, or the endpoint becomes an
    // oracle for guessing other members' vouchers.
    const v = (await getPool().query(
      `SELECT tier_key, amount_chf, expires_at, redeemed_at
         FROM tier_vouchers WHERE user_id = $1 AND code = $2`,
      [userId, code]
    )).rows[0];

    if (!v) return res.status(404).json({ success: false, error: 'Voucher code not found' });
    if (v.redeemed_at) {
      return res.status(409).json({ success: false, error: 'Voucher has already been used', redeemedAt: v.redeemed_at });
    }
    if (v.expires_at && new Date(v.expires_at) < new Date()) {
      return res.status(410).json({ success: false, error: 'Voucher has expired', expiresAt: v.expires_at });
    }

    return res.json({
      success: true,
      data: { code, tierKey: v.tier_key, amountCHF: Number(v.amount_chf), expiresAt: v.expires_at },
    });
  }

  // POST /api/store/vouchers/:tierKey/claim
  if (method === 'POST' && segments.length === 2 && segments[1] === 'claim') {
    const tierKey = segments[0];
    const tier = TIERS.find(t => t.key === tierKey);
    if (!tier) return res.status(404).json({ error: 'Unknown tier' });

    const balance = await getBalance(userId);
    if (balance < tier.min) {
      return res.status(403).json({
        error: 'Tier not reached',
        required: tier.min,
        balance,
      });
    }

    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + VOUCHER_VALID_YEARS);

    // Let the UNIQUE(user_id, tier_key) constraint arbitrate rather than
    // pre-checking, so two simultaneous claims can't both succeed.
    try {
      const code = makeVoucherCode(tier.key, tier.voucherCHF);
      const r = await getPool().query(
        `INSERT INTO tier_vouchers (id, user_id, tier_key, amount_chf, code, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING code, expires_at`,
        [randomUUID(), userId, tier.key, tier.voucherCHF, code, expires.toISOString()]
      );
      return res.json({
        success: true,
        data: { tierKey: tier.key, amountCHF: tier.voucherCHF, code: r.rows[0].code, expiresAt: r.rows[0].expires_at },
      });
    } catch (e) {
      if (e && e.code === '23505') { // unique_violation
        const existing = (await getPool().query(
          'SELECT code, expires_at FROM tier_vouchers WHERE user_id = $1 AND tier_key = $2',
          [userId, tier.key]
        )).rows[0];
        // Idempotent: hand back the code they already hold.
        return res.json({
          success: true,
          alreadyClaimed: true,
          data: { tierKey: tier.key, amountCHF: tier.voucherCHF, code: existing?.code || null, expiresAt: existing?.expires_at || null },
        });
      }
      throw e;
    }
  }

  return res.status(404).json({ error: 'Not found' });
}

// Points may cover a deal's full price, so the redeemable cap is derived from
// the price at read time rather than trusted from max_points_discount. Keeping
// the stored column authoritative was what made points look broken: values
// like 1,000 (CHF 10) sat against a CHF 1,950 ski. Points-only items are left
// alone — they are priced in points already.

/**
 * Create a PaymentIntent, falling back if zai's account cannot settle it yet.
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
    // In direct mode there is nothing to fall back TO — the charge is created
    // on zai's account, so the platform is not an alternative home for it. The
    // error is rethrown and the capability has to be fixed in the Dashboard.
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

function withDerivedPointsCap(rows) {
  return rows.map(d => {
    if (d.points_only) return d;
    const effective = effectivePriceCHF(d.price_chf, d.discount_percent);
    // The stored cap is what the admin set: 0 means this deal does not accept
    // points at all. It used to be overwritten with the full price on every
    // read, which forced every deal to accept points and made the admin field
    // impossible to change. Only the ceiling is enforced — a cap above the
    // payable price would let points pay more than the deal costs.
    const stored = Math.max(0, parseInt(d.max_points_discount, 10) || 0);
    return {
      ...d,
      effective_price_chf: effective,
      max_points_discount: Math.min(stored, pointsToCoverCHF(effective)),
    };
  });
}

// Which of these deals the caller has already redeemed. Applied to BOTH the
// admin and member responses from one place: it previously decorated only the
// member branch, so an admin — who takes the other branch — never saw claimed
// state and could keep clicking Redeem until the database rejected them.
async function decorateDeals(rows, userId) {
  const withCap = withDerivedPointsCap(rows);
  const mine = await getPool().query(
    `SELECT DISTINCT deal_id FROM deal_redemptions WHERE user_id = $1 AND status = 'paid'`,
    [userId]
  );
  const redeemed = new Set(mine.rows.map(x => x.deal_id));
  return withCap.map(d => ({ ...d, alreadyRedeemed: redeemed.has(d.id) }));
}

async function handleDeals(req, res, segments, method, userId, decoded) {

  // GET /api/store/deals
  if (method === 'GET' && segments.length === 0) {
    const adminUser = await isAdmin(decoded).catch(() => false);

    if (adminUser) {
      const r = await getPool().query(
        `SELECT id, title, description, category, price_chf, max_points_discount,
                image_url, ends_at, spots_total, spots_left, members_only, featured, active,
                points_only, points_price, discount_percent,
                created_at,
                CASE
                  WHEN active = false THEN 'archived'
                  WHEN ends_at IS NOT NULL AND ends_at < NOW() THEN 'expired'
                  WHEN spots_total > 0 AND spots_left <= 0 THEN 'sold_out'
                  ELSE 'active'
                END AS deal_status
         FROM deals
         ORDER BY
           CASE WHEN active = true AND (ends_at IS NULL OR ends_at > NOW()) THEN 0 ELSE 1 END,
           featured DESC, created_at DESC`
      );
      return res.json({ success: true, data: await decorateDeals(r.rows, userId) });
    } else {
      const r = await getPool().query(
        // NOTE: these two lists enumerate columns explicitly, so a new column on
        // `deals` has to be added here as well or it silently never reaches the
        // client — which is exactly how discount_percent came to be saved on
        // create and then shown as 0 on the next read.
        `SELECT id, title, description, category, price_chf, max_points_discount,
                image_url, ends_at, spots_total, spots_left, members_only, featured,
                points_only, points_price, discount_percent
         FROM deals
         WHERE active = true
           AND (ends_at IS NULL OR ends_at > NOW())
           AND (spots_total = 0 OR spots_left > 0)
         ORDER BY featured DESC, created_at DESC`
      );
      return res.json({ success: true, data: await decorateDeals(r.rows, userId) });
    }
  }

  // GET /api/store/deals/:id
  if (method === 'GET' && segments.length === 1 && segments[0] !== 'admin') {
    const r = await getPool().query(
      'SELECT * FROM deals WHERE id = $1 AND active = true', [segments[0]]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Deal not found' });
    return res.json({ success: true, data: (await decorateDeals(r.rows, userId))[0] });
  }

  // POST /api/store/deals/:id/redeem
  if (method === 'POST' && segments.length === 2 && segments[1] === 'redeem') {
    const dealId = segments[0];
    const { pointsToUse = 0 } = req.body || {};
    const shipping = readShipping(req.body);

    const dr = await getPool().query(
      'SELECT * FROM deals WHERE id = $1 AND active = true', [dealId]
    );
    if (!dr.rows.length) return res.status(404).json({ error: 'Deal not found' });
    const deal = dr.rows[0];

    if (deal.spots_total > 0 && deal.spots_left <= 0)
      return res.status(400).json({ error: 'Sold out' });
    if (deal.ends_at && new Date(deal.ends_at) < new Date())
      return res.status(400).json({ error: 'Deal has expired' });

    // Points may cover the entire price, so the cap is derived from the price
    // rather than read from max_points_discount — those stored values had
    // drifted badly (CHF 10 off a CHF 1,950 ski) and would silently re-cap
    // members here even though the UI offered more.
    // The list price is struck through on the card; this is what is charged.
    const listCHF = Number(deal.price_chf) || 0;
    const payableCHF = effectivePriceCHF(listCHF, deal.discount_percent);
    // Same rule as the listing: the admin's cap, never more than the price.
    const storedCap = Math.max(0, parseInt(deal.max_points_discount, 10) || 0);
    const maxPts = Math.min(storedCap, pointsToCoverCHF(payableCHF));
    const pts = Math.max(0, Math.min(parseInt(pointsToUse) || 0, maxPts));
    // 1 point = CHF 0.01 (see api/points.js).
    const discountCHF = chfForPoints(pts);
    const finalCHF = Math.max(0, payableCHF - discountCHF);

    const bal = await getBalance(userId);
    if (pts > bal) return res.status(400).json({ error: 'Insufficient points' });

    const redemptionId = randomUUID();

    // ── Fully covered by points: settle without Stripe ──
    // Points may now cover 100% of a price, which leaves nothing to charge.
    // Stripe rejects a zero-amount PaymentIntent, so routing this through the
    // card flow would hard-fail on exactly the most attractive path. Settle it
    // here instead and reuse the shared fulfilment helper, so a points-only
    // settlement deducts points, marks the redemption paid, decrements spots,
    // logs history and mints identically to a paid one — and stays idempotent.
    if (finalCHF <= 0) {
      await getPool().query(
        `INSERT INTO deal_redemptions (id, deal_id, user_id, points_used, amount_chf,
                                       stripe_session_id, status, order_ref, ${SHIP_COLS})
         VALUES ($1, $2, $3, $4, 0, '', 'pending',
                 'ZAI-' || nextval('deal_order_ref_seq'), $5,$6,$7,$8,$9,$10,$11)`,
        [redemptionId, dealId, userId, pts, ...shipValues(shipping)]
      );
      await maybeSaveDefaultAddress(userId, shipping, req.body?.saveAddress === true);

      const result = await fulfillDealRedemption({
        redemptionId, dealId, userId, pointsUsed: pts,
        amountCHF: 0, stripePaymentIntentId: null,
      });

      if (!result.ok) {
        return res.status(500).json({ error: 'Could not complete points redemption', detail: result.reason });
      }

      return res.json({
        success: true,
        data: {
          clientSecret: null,
          redemptionId,
          amount: 0,
          pointsUsed: pts,
          fullyCoveredByPoints: true,
          balance: await getBalance(userId),
        },
      });
    }

    const stripe = await getStripe();
    const PLATFORM_FEE_PERCENT = parseFloat(process.env.PLATFORM_FEE_PERCENT || '5');

    // ── Create a PaymentIntent (embedded payment, no redirect) ──
    const piConfig = {
      amount: Math.round(finalCHF * 100),
      currency: 'chf',
      // allow_redirects: 'never' keeps card, Apple Pay and Google Pay, and drops
      // every method that leaves the page to pay — Klarna, iDEAL, Bancontact,
      // EPS, BLIK. Those were switched on in zai's Stripe dashboard, not by us,
      // and Klarna did not complete properly inside the embedded checkout.
      // Filtering here means the dashboard settings cannot bring them back.
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      metadata: { redemptionId, dealId, userId, pointsUsed: String(pts) },
    };

    // Fee, destination and merchant of record — see api/_lib/stripe.js. In
    // direct mode the charge is created ON zai's account below, so zai takes
    // the full amount and our commission returns as the application fee.
    applyChargeRouting(piConfig, Math.round(finalCHF * 100), PLATFORM_FEE_PERCENT);

    const paymentIntent = await createPaymentIntent(stripe, piConfig, chargeContext());

    await getPool().query(
      `INSERT INTO deal_redemptions (id, deal_id, user_id, points_used, amount_chf,
                                     stripe_session_id, status, order_ref, ${SHIP_COLS})
       VALUES ($1, $2, $3, $4, $5, $6, 'pending',
               'ZAI-' || nextval('deal_order_ref_seq'), $7,$8,$9,$10,$11,$12,$13)`,
      [redemptionId, dealId, userId, pts, finalCHF, paymentIntent.id, ...shipValues(shipping)]
    );
    await maybeSaveDefaultAddress(userId, shipping, req.body?.saveAddress === true);

    return res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        redemptionId,
        amount: finalCHF,
        // In direct mode the PaymentIntent lives on zai's account, and
        // Stripe.js must be told so or it cannot find it to confirm.
        stripeAccount: chargeContext()?.stripeAccount || null,
      },
    });
  }

  // POST /api/store/deals/redemptions/:id/confirm
  // Client-triggered fallback fulfillment. The Stripe Elements flow already
  // confirms the payment succeeded client-side; this endpoint double-checks
  // that with Stripe directly (using the secret key, so it can't be spoofed
  // from the browser) and then runs the same points/mint fulfillment the
  // webhook would run. This is what makes purchases work correctly even if
  // the Stripe webhook isn't reachable/registered for this deployment.
  if (method === 'POST' && segments[0] === 'redemptions' && segments.length === 3 && segments[2] === 'confirm') {
    const redemptionId = segments[1];

    const rr = await getPool().query(
      'SELECT * FROM deal_redemptions WHERE id = $1', [redemptionId]
    );
    if (!rr.rows.length) return res.status(404).json({ error: 'Redemption not found' });
    const redemption = rr.rows[0];

    if (redemption.user_id !== userId) {
      return res.status(403).json({ error: 'Not your redemption' });
    }

    if (redemption.status === 'paid') {
      const balance = await getBalance(userId);
      return res.json({ success: true, data: { alreadyProcessed: true, balance } });
    }

    const stripe = await getStripe();

    let pi;
    try {
      // Must name the same account the charge was created on, or Stripe
      // reports it as not found rather than as belonging elsewhere.
      pi = await onPaymentAccount(opts => stripe.paymentIntents.retrieve(redemption.stripe_session_id, {}, opts));
    } catch (e) {
      return res.status(502).json({ error: 'Could not verify payment with Stripe' });
    }

    if (pi.status !== 'succeeded') {
      return res.status(400).json({ error: `Payment not completed yet (status: ${pi.status})` });
    }

    const result = await fulfillDealRedemption({
      redemptionId,
      dealId: redemption.deal_id,
      userId,
      pointsUsed: redemption.points_used,
      amountCHF: parseFloat(redemption.amount_chf) || (pi.amount || 0) / 100,
      stripePaymentIntentId: pi.id,
    });

    if (!result.ok) {
      return res.status(404).json({ error: 'Redemption not found' });
    }

    const balance = await getBalance(userId);
    return res.json({
      success: true,
      data: {
        alreadyProcessed: !!result.alreadyProcessed,
        pointsDeducted: result.pointsDeducted || 0,
        pointsEarned: result.pointsEarned || 0,
        minted: !!result.minted,
        balance,
      },
    });
  }

  // ── ADMIN CRUD ──

  // POST /api/store/deals/:id/redeem-points
  // Points-only redemption. Deliberately shares nothing with the Stripe
  // path: there is no PaymentIntent, no redemption-confirm round trip and
  // no money, so the whole thing settles in one request. spendPoints()
  // throws INSUFFICIENT_POINTS, which is caught below and surfaced as a
  // 400 rather than a 500.
  if (method === 'POST' && segments.length === 2 && segments[1] === 'redeem-points') {
    const dealId = segments[0];
    const dRes = await getPool().query('SELECT * FROM deals WHERE id = $1 AND active = true', [dealId]);
    const deal = dRes.rows[0];
    if (!deal) return res.status(404).json({ error: 'Deal not found' });
    if (!deal.points_only) {
      return res.status(400).json({ error: 'This item is not a points-only redemption' });
    }
    if (deal.ends_at && new Date(deal.ends_at) < new Date()) {
      return res.status(400).json({ error: 'Deal has expired' });
    }
    if (deal.spots_total > 0 && deal.spots_left <= 0) {
      return res.status(400).json({ error: 'Sold out' });
    }

    const cost = parseInt(deal.points_price) || 0;
    if (cost <= 0) return res.status(400).json({ error: 'Item has no points price set' });
    const shipping = readShipping(req.body);

    // One per member. Without this a points reward could be redeemed
    // repeatedly — the seeded items have spots_total 0, so the spots
    // decrement is a no-op and nothing else stopped a second claim. It also
    // reappeared as available after a re-login because the catalogue never
    // consulted the member's own redemption history.
    const prior = await getPool().query(
      `SELECT 1 FROM deal_redemptions
        WHERE user_id = $1 AND deal_id = $2 AND status = 'paid' LIMIT 1`,
      [userId, dealId]
    );
    if (prior.rows.length) {
      return res.status(409).json({ error: 'You have already redeemed this reward', alreadyRedeemed: true });
    }

    const balance = await getBalance(userId);
    if (balance < cost) {
      return res.status(400).json({
        error: 'Not enough points',
        required: cost,
        balance,
        shortfall: cost - balance,
      });
    }

    const redemptionId = randomUUID();

    // Claim the redemption row BEFORE spending points, so the unique index
    // (idx_redemptions_points_once) is what arbitrates concurrency rather than
    // the check above. The previous order spent the points first, which meant a
    // row rejected by the index would have already debited the member.
    try {
      // Points-only rewards are physical goods too, so they carry a reference
      // and an address like any other order — that is what makes the Orders
      // list complete rather than money purchases only.
      await getPool().query(
        `INSERT INTO deal_redemptions (id, deal_id, user_id, points_used, amount_chf,
                                       stripe_session_id, status, points_only, order_ref, ${SHIP_COLS})
         VALUES ($1,$2,$3,$4,0,'',$5,true,
                 'ZAI-' || nextval('deal_order_ref_seq'), $6,$7,$8,$9,$10,$11,$12)`,
        [redemptionId, dealId, userId, cost, 'paid', ...shipValues(shipping)]
      );
      await maybeSaveDefaultAddress(userId, shipping, req.body?.saveAddress === true);
    } catch (e) {
      if (e && e.code === '23505') { // unique_violation — lost the race
        return res.status(409).json({ error: 'You have already redeemed this reward', alreadyRedeemed: true });
      }
      throw e;
    }

    // Now debit. If this fails the claim is released, so the member is neither
    // charged nor left holding a reward they didn't pay for.
    try {
      await spendPoints(userId, cost, 'redeem', `Points redemption: ${deal.title}`, redemptionId);
    } catch (e) {
      await getPool().query('DELETE FROM deal_redemptions WHERE id = $1', [redemptionId]).catch(() => {});
      if (String(e.message) === 'INSUFFICIENT_POINTS') {
        return res.status(400).json({ error: 'Not enough points', required: cost, balance });
      }
      throw e;
    }

    await getPool().query(
      `UPDATE deals SET spots_left = GREATEST(0, spots_left - 1), updated_at = NOW()
       WHERE id = $1 AND spots_total > 0`, [dealId]
    );

    try {
      // pointsEarned is 0 by design: spending points does not earn points.
      await logPurchase(userId, {
        source: 'points_redemption', itemId: dealId, itemTitle: deal.title,
        itemImage: deal.image_url, category: deal.category,
        amountCHF: 0, pointsUsed: cost, pointsEarned: 0,
      });
    } catch (logErr) {
      console.error('[points-redeem] purchase history log failed (non-fatal):', logErr.message);
    }

    // These need fulfilling by hand — the member was told the team would be in
    // touch within two working days, so the team has to hear about it.
    buyerLine(userId).then(({ who, email }) => notifyOrder({
      subject: `Points redemption — ${deal.title}`,
      cc: SALES_COPY_TO,
      title: 'A member redeemed a reward with points',
      rows: [
        ['Item', deal.title],
        ['Member', who],
        ['Email', email || '—'],
        ...shippingRows(shipping),
        ['Points spent', `${cost} pts`],
        ['Category', deal.category || '—'],
        ['Redemption ID', redemptionId],
      ],
      footNote: 'This reward is fulfilled manually. The member was told the team would be in touch within two working days.',
    })).catch(() => {});

    // The member was promised contact within two working days on screen; say
    // the same in writing so the promise survives the page being closed.
    buyerLine(userId).then(({ who, email }) => notifyMember({
      to: email,
      subject: `Your redemption — ${deal.title}`,
      title: 'Your points redemption is confirmed',
      greeting: who && who !== userId ? `Hi ${who},` : 'Hi,',
      rows: [
        ['Item', deal.title],
        ['Points spent', `${cost} pts`],
        ['Reference', redemptionId],
      ],
      footNote: 'Our team will contact you within two working days to arrange delivery. Points have already been deducted from your balance.',
    })).catch(() => {});

    return res.json({
      success: true,
      data: { redemptionId, pointsSpent: cost, balance: await getBalance(userId) },
    });
  }

  // POST /api/store/deals/admin/upload-image
  // Pins a deal image to our own Pinata account and hands back a URL to store
  // in image_url. Deal images had been pasted in from third-party image hosts,
  // whose free tiers reap unreferenced uploads — so cards silently lost their
  // photos days later. Pinned IPFS content stays as long as the pin does.
  // Must be matched before the create route below, which also has one segment.
  if (method === 'POST' && segments[0] === 'admin' && segments[1] === 'upload-image') {
    await requireAdmin(decoded);

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { image } = body;
    if (!image) return res.status(400).json({ success: false, error: 'Image is required (base64 data URI)' });

    const mimeMatch = String(image).match(/^data:(image\/[a-zA-Z+]+);base64,/);
    if (!mimeMatch) return res.status(400).json({ success: false, error: 'Expected a base64 data URI' });
    const mimeType = mimeMatch[1];
    const extFor = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!extFor[mimeType]) {
      return res.status(400).json({ success: false, error: 'Only JPG, PNG and WebP images are allowed' });
    }

    const buffer = Buffer.from(String(image).replace(/^data:image\/[a-zA-Z+]+;base64,/, ''), 'base64');
    if (!buffer.length) return res.status(400).json({ success: false, error: 'Image data was empty' });
    if (buffer.length > 8 * 1024 * 1024) {
      return res.status(400).json({ success: false, error: 'Image must be under 8 MB' });
    }
    if (!process.env.PINATA_JWT) {
      return res.status(500).json({ success: false, error: 'Image hosting is not configured (PINATA_JWT missing)' });
    }

    const boundary = '----PinataFormBoundary' + Date.now().toString(36);
    const fileName = `deal-${Date.now()}.${extFor[mimeType]}`;
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\n`
        + `Content-Type: ${mimeType}\r\n\r\n`, 'utf-8'),
      buffer,
      Buffer.from(`\r\n--${boundary}--\r\n`, 'utf-8'),
    ]);

    try {
      const pinRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.PINATA_JWT}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body: multipartBody,
      });
      if (!pinRes.ok) {
        const detail = await pinRes.text().catch(() => '');
        return res.status(502).json({ success: false, error: 'Image host rejected the upload', detail: detail.slice(0, 300) });
      }
      const { IpfsHash: cid } = await pinRes.json();
      if (!cid) return res.status(502).json({ success: false, error: 'Image host returned no CID' });

      const gateway = process.env.PINATA_GATEWAY || 'gateway.pinata.cloud';
      return res.json({ success: true, data: { url: `https://${gateway}/ipfs/${cid}`, cid } });
    } catch (e) {
      return res.status(502).json({ success: false, error: 'Could not reach the image host', detail: e.message });
    }
  }

  // POST /api/store/deals/admin
  if (method === 'POST' && segments[0] === 'admin' && segments.length === 1) {
    await requireAdmin(decoded);
    const { title, description, category, price_chf, max_points_discount, discount_percent,
            image_url, ends_at, spots_total, members_only, featured, contract_address,
            points_only, points_price } = req.body;
    const id = randomUUID();
    const spotsVal = parseInt(spots_total) || 0;

    // Reject a non-numeric price with a clear message instead of letting the
    // numeric column raise "invalid input syntax" at the admin.
    const priceVal = points_only === true ? 0 : toNumberOrNull(price_chf);
    const discountVal = points_only === true ? 0 : (toNumberOrNull(max_points_discount) ?? 0);
    if (points_only !== true && (priceVal === null || priceVal < 0)) {
      return res.status(400).json({
        success: false, error: 'Invalid price',
        detail: `Price must be a number. Received: ${JSON.stringify(price_chf)}`,
      });
    }
    // A points-only item has no money path: force price_chf to 0 and ignore
    // any money-discount cap, so it can never accidentally be charged for.
    const isPointsOnly = points_only === true;
    const ptsPrice = isPointsOnly ? Math.max(0, parseInt(points_price) || 0) : 0;
    await getPool().query(
      `INSERT INTO deals (id, title, description, category, price_chf, max_points_discount,
                          image_url, ends_at, spots_total, spots_left, members_only, featured, contract_address,
                          points_only, points_price, discount_percent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [id, title, description || '', category || 'accessories',
       isPointsOnly ? 0 : priceVal, isPointsOnly ? 0 : Math.trunc(discountVal), image_url || '',
       ends_at || null, spotsVal, spotsVal,
       members_only !== false, featured === true, contract_address || '',
       isPointsOnly, ptsPrice,
       isPointsOnly ? 0 : Math.min(100, Math.max(0, parseInt(discount_percent, 10) || 0))]
    );
    return res.json({ success: true, data: { id } });
  }

  // PUT /api/store/deals/admin/:id
  if (method === 'PUT' && segments[0] === 'admin' && segments.length === 2) {
    await requireAdmin(decoded);
    const b = req.body;

    const fields = [];
    const values = [segments[1]];
    let idx = 2;

    const set = (col, val) => {
      if (val !== undefined) {
        fields.push(`${col} = $${idx}`);
        values.push(val);
        idx++;
      }
    };

    set('title', b.title);
    set('description', b.description);
    set('category', b.category);
    // Same coercion as create: a formatted string must never reach numeric.
    if (b.price_chf !== undefined) {
      const p = toNumberOrNull(b.price_chf);
      if (p === null || p < 0) {
        return res.status(400).json({
          success: false, error: 'Invalid price',
          detail: `Price must be a number. Received: ${JSON.stringify(b.price_chf)}`,
        });
      }
      set('price_chf', p);
    }
    if (b.max_points_discount !== undefined) {
      set('max_points_discount', Math.trunc(toNumberOrNull(b.max_points_discount) ?? 0));
    }
    if (b.discount_percent !== undefined) {
      const pct = Math.min(100, Math.max(0, parseInt(b.discount_percent, 10) || 0));
      set('discount_percent', pct);
    }
    set('points_only', b.points_only);
    set('points_price', b.points_price);
    set('image_url', b.image_url);
    set('spots_total', b.spots_total);
    set('spots_left', b.spots_left);
    set('members_only', b.members_only);
    set('featured', b.featured);
    set('active', b.active);
    set('contract_address', b.contract_address);

    if (b.ends_at !== undefined) {
      fields.push(`ends_at = $${idx}`);
      values.push(b.ends_at);
      idx++;
    }

    if (fields.length === 0) return res.json({ success: true });

    fields.push('updated_at = NOW()');
    await getPool().query(
      `UPDATE deals SET ${fields.join(', ')} WHERE id = $1`,
      values
    );
    return res.json({ success: true });
  }

  // DELETE /api/store/deals/admin/:id (soft-delete = archive)
  if (method === 'DELETE' && segments[0] === 'admin' && segments.length === 2) {
    await requireAdmin(decoded);
    await getPool().query(
      'UPDATE deals SET active = false, updated_at = NOW() WHERE id = $1', [segments[1]]
    );
    return res.json({ success: true });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── PURCHASE HISTORY ────────────────────────────────────
async function handlePurchases(req, res, segments, method, userId) {

  // GET /api/store/purchases?page=1&limit=20
  if (method === 'GET' && segments.length === 0) {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const [rows, countRes] = await Promise.all([
      getPool().query(
        `SELECT id, source, item_id, item_title, item_image, category,
                amount_chf, points_used, points_earned, created_at
         FROM purchase_history WHERE user_id = $1
         ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      ),
      getPool().query(
        'SELECT COUNT(*)::int AS total FROM purchase_history WHERE user_id = $1',
        [userId]
      ),
    ]);

    return res.json({
      success: true,
      data: rows.rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── COLLECTIBLES ────────────────────────────────────────
async function handleCollectibles(req, res, segments, method, userId) {

  // GET /api/store/collectibles/series
  if (method === 'GET' && segments[0] === 'series') {
    const seriesRes = await getPool().query(
      'SELECT * FROM collectible_series WHERE active = true ORDER BY created_at DESC'
    );

    const result = [];
    for (const series of seriesRes.rows) {
      const cardsRes = await getPool().query(
        `SELECT c.*,
                EXISTS(SELECT 1 FROM collectible_claims cc WHERE cc.card_id = c.id AND cc.user_id = $2) AS claimed
         FROM collectible_cards c
         WHERE c.series_id = $1 AND c.active = true
         ORDER BY c.card_number ASC`,
        [series.id, userId]
      );

      const cards = [];
      for (const card of cardsRes.rows) {
        let locked = false;
        let lock_reason = null;

        if (card.requires_product_contract) {
          const owns = await getPool().query(
            'SELECT 1 FROM product_claims WHERE user_id = $1 AND product_id = $2 LIMIT 1',
            [userId, card.requires_product_contract]
          );
          if (!owns.rows.length) {
            locked = true;
            lock_reason = card.requires_product_name
              ? `Requires ${card.requires_product_name}` : 'Requires product ownership';
          }
        }
        if (card.requires_event_id) {
          const attended = await getPool().query(
            'SELECT 1 FROM event_registrations WHERE user_id = $1 AND event_id = $2 LIMIT 1',
            [userId, card.requires_event_id]
          );
          if (!attended.rows.length) {
            locked = true;
            lock_reason = 'Requires event participation';
          }
        }
        if (card.available_from && new Date(card.available_from) > new Date()) {
          locked = true;
          lock_reason = 'Not yet released';
        }

        cards.push({
          id: card.id, cardNumber: card.card_number, name: card.name,
          rarity: card.rarity, pointsReward: card.points_reward,
          imageUrl: card.image_url, editionClosed: card.edition_closed,
          availableFrom: card.available_from, claimed: card.claimed,
          locked, lockReason: lock_reason,
        });
      }

      result.push({
        id: series.id, name: series.name, season: series.season,
        totalCards: series.total_cards, description: series.description,
        claimedCount: cards.filter(c => c.claimed).length, cards,
      });
    }

    return res.json({ success: true, data: result });
  }

  // POST /api/store/collectibles/:cardId/claim
  if (method === 'POST' && segments.length === 2 && segments[1] === 'claim') {
    const cardId = segments[0];

    const cr = await getPool().query(
      'SELECT * FROM collectible_cards WHERE id = $1 AND active = true', [cardId]
    );
    if (!cr.rows.length) return res.status(404).json({ error: 'Card not found' });
    const card = cr.rows[0];

    if (card.edition_closed) return res.status(400).json({ error: 'Edition closed' });
    if (card.available_from && new Date(card.available_from) > new Date())
      return res.status(400).json({ error: 'Not yet available' });

    if (card.requires_product_contract) {
      const owns = await getPool().query(
        'SELECT 1 FROM product_claims WHERE user_id = $1 AND product_id = $2 LIMIT 1',
        [userId, card.requires_product_contract]
      );
      if (!owns.rows.length) return res.status(403).json({ error: 'Product ownership required' });
    }
    if (card.requires_event_id) {
      const attended = await getPool().query(
        'SELECT 1 FROM event_registrations WHERE user_id = $1 AND event_id = $2 LIMIT 1',
        [userId, card.requires_event_id]
      );
      if (!attended.rows.length) return res.status(403).json({ error: 'Event participation required' });
    }

    const existing = await getPool().query(
      'SELECT 1 FROM collectible_claims WHERE card_id = $1 AND user_id = $2', [cardId, userId]
    );
    if (existing.rows.length) return res.status(400).json({ error: 'Already claimed' });

    // Digital collectibles no longer award points — only physical zai goods
    // do (see EARNING_CATEGORIES in api/points.js). The card's points_reward
    // column and admin field are left intact so existing data and the admin
    // UI keep working, but nothing is credited to the member's balance and
    // the claim is recorded as earning zero.
    const claimId = randomUUID();
    await getPool().query(
      `INSERT INTO collectible_claims (id, card_id, user_id, points_earned)
       VALUES ($1, $2, $3, $4)`,
      [claimId, cardId, userId, 0]
    );

    try {
      await logPurchase(userId, {
        source: 'collectible', itemId: cardId, itemTitle: card.name, itemImage: card.image_url,
        category: card.rarity, amountCHF: 0, pointsUsed: 0, pointsEarned: 0,
      });
    } catch (logErr) {
      console.error('[collectible-claim] Failed to log purchase history (non-fatal):', logErr.message);
    }

    buyerLine(userId).then(({ who, email }) => notifyOrder({
      subject: `Collectible claimed — ${card.name}`,
      title: 'A member claimed a collectible',
      rows: [
        ['Collectible', card.name],
        ['Member', who],
        ['Email', email || '—'],
        ['Rarity', card.rarity || '—'],
        ['Claim ID', claimId],
      ],
    })).catch(() => {});

    buyerLine(userId).then(({ who, email }) => notifyMember({
      to: email,
      subject: `Collectible claimed — ${card.name}`,
      title: 'Your collectible is claimed',
      greeting: who && who !== userId ? `Hi ${who},` : 'Hi,',
      rows: [
        ['Collectible', card.name],
        ['Rarity', card.rarity || '—'],
        ['Reference', claimId],
      ],
      footNote: 'It is now in your collection in the zai Experience Club.',
    })).catch(() => {});

    return res.json({
      success: true,
      data: { claimId, pointsEarned: 0 },
    });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── MEDIA ───────────────────────────────────────────────
// The club's own story columns. show_on_main, slug and body are added by initDB
// on a best-effort basis, so they are only read or written when
// mediaMainColumns() says they exist. body is the article text, the same in the
// club and on the main site; members never get show_on_main and slug.
const MEDIA_COLUMNS = `id, title, media_type, category, description, media_url,
              thumbnail_url, duration, exclusive, published_at, featured`;
const articleColumn = () => (mediaMainColumns() ? ', body' : '');
// A story placed on the main site only is hidden from members.
const inClub = () => (mediaClubColumn() ? ' AND show_in_club' : '');

async function handleMedia(req, res, segments, method, decoded) {

  // GET /api/store/media
  if (method === 'GET' && segments.length === 0) {
    const r = await getPool().query(
      `SELECT ${MEDIA_COLUMNS}${articleColumn()}
       FROM media_stories
       WHERE active = true AND published_at <= NOW()${inClub()}
       ORDER BY featured DESC, published_at DESC`
    );
    return res.json({ success: true, data: r.rows });
  }

  // GET /api/store/media/admin — every active story, scheduled ones too, with
  // the main-site fields when the database has them.
  if (method === 'GET' && segments.length === 1 && segments[0] === 'admin') {
    await requireAdmin(decoded);
    const r = await getPool().query(
      `SELECT ${MEDIA_COLUMNS}${mediaMainColumns() ? ', slug, show_on_main, body' : ''}${mediaClubColumn() ? ', show_in_club' : ''}
       FROM media_stories
       WHERE active = true
       ORDER BY featured DESC, published_at DESC`
    );
    return res.json({ success: true, data: r.rows, mainSiteFields: mediaMainColumns() });
  }

  // GET /api/store/media/:id
  if (method === 'GET' && segments.length === 1 && segments[0] !== 'admin') {
    const r = await getPool().query(
      `SELECT ${MEDIA_COLUMNS}${articleColumn()}, active, created_at FROM media_stories WHERE id = $1 AND active = true${inClub()}`,
      [segments[0]]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Not found' });
    return res.json({ success: true, data: r.rows[0] });
  }

  // POST /api/store/media/admin
  if (method === 'POST' && segments[0] === 'admin' && segments.length === 1) {
    await requireAdmin(decoded);
    const { title, media_type, category, description, media_url,
            thumbnail_url, duration, exclusive, published_at, featured } = req.body;
    const main = validateStoryMainFields(req.body);
    if (!main.ok) return res.status(400).json({ success: false, error: main.error });
    const id = randomUUID();
    const cols = ['id', 'title', 'media_type', 'category', 'description', 'media_url',
                  'thumbnail_url', 'duration', 'exclusive', 'published_at', 'featured'];
    const vals = [id, title, media_type || 'article', category || 'editorial',
                  description || '', media_url || '', thumbnail_url || '',
                  duration || '', exclusive !== false, published_at || new Date().toISOString(),
                  featured === true];
    if (mediaMainColumns()) {
      cols.push('show_on_main', 'slug', 'body');
      vals.push(main.value.showOnMain === true, main.value.slug ?? null,
                JSON.stringify(main.value.body ?? []));
    }
    if (mediaClubColumn()) {
      cols.push('show_in_club');
      vals.push(main.value.showInClub !== false);
    }
    const placeholders = cols.map((c, i) => `$${i + 1}${c === 'body' ? '::jsonb' : ''}`);
    try {
      await getPool().query(
        `INSERT INTO media_stories (${cols.join(', ')}) VALUES (${placeholders.join(', ')})`,
        vals
      );
    } catch (e) {
      if (e?.code === '23505') return res.status(409).json({ success: false, error: 'conflict' });
      throw e;
    }
    notifyMain().catch(() => {});
    return res.json({ success: true, data: { id } });
  }

  // PUT /api/store/media/admin/:id
  if (method === 'PUT' && segments[0] === 'admin' && segments.length === 2) {
    await requireAdmin(decoded);
    const { title, media_type, category, description, media_url,
            thumbnail_url, duration, exclusive, published_at, featured, active } = req.body;
    const main = validateStoryMainFields(req.body);
    if (!main.ok) return res.status(400).json({ success: false, error: main.error });
    const m = main.value;
    const params = [segments[1], title, media_type, category, description, media_url,
                    thumbnail_url, duration, exclusive, published_at, featured, active];
    let mainSet = '';
    if (mediaMainColumns()) {
      params.push(m.showOnMain ?? null, m.slug !== undefined, m.slug ?? null,
                  m.body ? JSON.stringify(m.body) : null);
      mainSet = `,
           show_on_main = COALESCE($13, show_on_main),
           slug = CASE WHEN $14::boolean THEN $15 ELSE slug END,
           body = COALESCE($16::jsonb, body)`;
    }
    if (mediaClubColumn()) {
      params.push(m.showInClub ?? null);
      mainSet += `,
           show_in_club = COALESCE($${params.length}, show_in_club)`;
    }
    try {
      await getPool().query(
        `UPDATE media_stories SET
           title = COALESCE($2, title), media_type = COALESCE($3, media_type),
           category = COALESCE($4, category), description = COALESCE($5, description),
           media_url = COALESCE($6, media_url), thumbnail_url = COALESCE($7, thumbnail_url),
           duration = COALESCE($8, duration), exclusive = COALESCE($9, exclusive),
           published_at = COALESCE($10, published_at), featured = COALESCE($11, featured),
           active = COALESCE($12, active)${mainSet}
         WHERE id = $1`,
        params
      );
    } catch (e) {
      if (e?.code === '23505') return res.status(409).json({ success: false, error: 'conflict' });
      throw e;
    }
    notifyMain().catch(() => {});
    return res.json({ success: true });
  }

  // DELETE /api/store/media/admin/:id
  if (method === 'DELETE' && segments[0] === 'admin' && segments.length === 2) {
    await requireAdmin(decoded);
    await getPool().query('UPDATE media_stories SET active = false WHERE id = $1', [segments[1]]);
    notifyMain().catch(() => {});
    return res.json({ success: true });
  }

  return res.status(404).json({ error: 'Not found' });
}

// ── STRIPE WEBHOOK ──────────────────────────────────────
async function handleStripe(req, res, segments) {

  // GET /api/store/stripe/oauth/callback?code=ac_...
  // Where Stripe sends zai's owner back after they approve connecting their
  // own Stripe account to our platform (Settings → Connect → Onboarding
  // options → OAuth must list this URL as a redirect). The authorisation code
  // is short-lived and single-use, so it is exchanged here at once instead of
  // being copied out of the address bar and relayed.
  //
  // It only records and reports the connection. Payments move to the account
  // when STRIPE_CONNECTED_ACCOUNT_ID and STRIPE_DIRECT_CHARGES are set on the
  // server — a deliberate step, so nobody can redirect zai's sales by
  // approving a connection.
  if (req.method === 'GET' && segments[0] === 'oauth' && segments[1] === 'callback') {
    const url = new URL(req.url, 'http://localhost');
    const code = url.searchParams.get('code');
    const oauthError = url.searchParams.get('error_description') || url.searchParams.get('error');
    const page = (title, body) => res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>`
      + `<body style="font-family:Helvetica,Arial,sans-serif;background:#f4f2ee;color:#111;padding:48px 20px;"><div style="max-width:520px;margin:0 auto;background:#fff;padding:32px;border-radius:10px;">`
      + `<div style="font-size:10px;letter-spacing:.3em;color:#7a222e;margin-bottom:10px;">ZAI EXPERIENCE CLUB · STRIPE</div>${body}</div></body></html>`
    );
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    if (oauthError || !code) {
      console.warn('[stripe-oauth] not connected:', oauthError || 'no code');
      return page('Not connected', `<h1 style="font-weight:300;">Not connected</h1><p>${esc(oauthError || 'Stripe did not return an authorisation code.')}</p><p>Nothing was changed.</p>`);
    }
    try {
      const stripe = await getStripe();
      const token = await stripe.oauth.token({ grant_type: 'authorization_code', code });
      const acct = await stripe.accounts.retrieve(token.stripe_user_id);
      const name = acct.business_profile?.name || acct.settings?.dashboard?.display_name || acct.company?.name || '';
      const cards = acct.capabilities?.card_payments || 'none';
      console.log('[stripe-oauth] connected', token.stripe_user_id, name, 'card_payments=' + cards, 'charges=' + acct.charges_enabled);
      return page('Connected', `<h1 style="font-weight:300;">Stripe account connected</h1>`
        + `<p><b>${esc(name || 'Account')}</b><br><code>${esc(token.stripe_user_id)}</code></p>`
        + `<p>Card payments: <b>${esc(cards)}</b> · Charges: <b>${acct.charges_enabled ? 'enabled' : 'not enabled'}</b></p>`
        + `<p style="color:#6a6a6a;font-size:13px;">Payments are not moved yet. The OnChain Labs team switches them over once this connection is confirmed. You can close this page.</p>`);
    } catch (e) {
      console.error('[stripe-oauth] exchange failed:', e.message);
      return page('Not connected', `<h1 style="font-weight:300;">Not connected</h1><p>${esc(e.message)}</p><p>Nothing was changed. The link can be opened again.</p>`);
    }
  }

  // POST /api/store/stripe/webhook
  if (req.method === 'POST' && segments[0] === 'webhook') {
    const stripe = await getStripe();
    const sig = req.headers['stripe-signature'];
    const buf = await rawBuffer(req);

    // With direct charges the events are raised on zai's account and arrive
    // through a Connect endpoint, which Stripe signs with its OWN secret. Both
    // are accepted so the switch does not need the two to be changed in
    // lockstep, and so a redeploy mid-migration cannot strand an event.
    const secrets = [
      process.env.STRIPE_WEBHOOK_SECRET,
      process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
    ].filter(Boolean);

    let event = null;
    let sigError = null;
    for (const secret of secrets) {
      try {
        event = stripe.webhooks.constructEvent(buf, sig, secret);
        break;
      } catch (err) {
        sigError = err;
      }
    }
    if (!event) {
      console.error('[stripe] Webhook sig failed against %d secret(s):', secrets.length, sigError?.message);
      return res.status(400).json({ error: 'Invalid signature' });
    }

    // Fulfillment can genuinely throw — spendPoints() raises
    // INSUFFICIENT_POINTS, and every DB write here can fail. handleStripe is
    // invoked BEFORE the outer try/catch in the main handler, so any throw
    // used to escape as an unhandled rejection: the function crashed with no
    // context logged, Stripe saw a 5xx, and retried a blind failure. Catch it
    // here so the cause is always logged. We still answer non-2xx so Stripe
    // retries (fulfillDealRedemption is idempotent — guarded on
    // status === 'paid' — so a retry is safe, and a genuinely stuck
    // paid-but-unfulfilled order SHOULD keep alerting rather than be silently
    // swallowed with a 200).
    try {
    // Main-site shop orders carry shopOrderId; they never reach the deal flow.
    if (event.type === 'payment_intent.succeeded' && event.data.object?.metadata?.shopOrderId) {
      if (shopTablesReady()) await onPaymentSucceeded(getPool(), event.data.object);
      return res.json({ received: true });
    }

    // ── Handle PaymentIntent succeeded (embedded payment flow) ──
    // Fulfillment logic lives in the shared fulfillDealRedemption() helper —
    // the exact same function the client-triggered /redemptions/:id/confirm
    // endpoint calls, so this webhook and that fallback path can never
    // disagree or double-process (both are guarded by the same idempotency
    // check inside the helper).
    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object;
      const { redemptionId, dealId, userId, pointsUsed } = pi.metadata || {};
      if (!redemptionId) return res.json({ received: true });

      await fulfillDealRedemption({
        redemptionId,
        dealId,
        userId,
        pointsUsed,
        amountCHF: (pi.amount || 0) / 100,
        stripePaymentIntentId: pi.id,
      });
    }

    // ── Keep backward compat for any existing Checkout Sessions ──
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const { redemptionId, dealId, userId, pointsUsed } = session.metadata || {};
      if (!redemptionId) return res.json({ received: true });

      await fulfillDealRedemption({
        redemptionId,
        dealId,
        userId,
        pointsUsed,
        amountCHF: (session.amount_total || 0) / 100,
        stripePaymentIntentId: session.payment_intent || null,
      });
    }

    return res.json({ received: true });
    } catch (fulfillErr) {
      console.error(
        `[stripe] Fulfillment failed for event ${event.id} (${event.type}):`,
        fulfillErr && fulfillErr.stack ? fulfillErr.stack : fulfillErr
      );
      return res.status(500).json({
        error: 'Fulfillment failed',
        eventId: event.id,
        detail: fulfillErr && fulfillErr.message ? fulfillErr.message : String(fulfillErr),
      });
    }
  }

  return res.status(404).json({ error: 'Not found' });
}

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

// ══════════════════════════════════════════════════════════
// MAIN ROUTER
// ══════════════════════════════════════════════════════════
export const config = {
  api: { bodyParser: false },
};

export default async function handler(req, res) {
  // Shared allowlist rather than '*', so every handler agrees on which
  // origins may call the API and the set can be changed in one place.
  if (applyCors(req, res)) return;

  try { await initDB(); } catch (e) {
    console.error('[store] DB init failed:', e.message);
    return res.status(500).json({ error: 'DB init failed', detail: e.message });
  }

  // ── Parse path from req.url ──
  const fullPath = req.url.split('?')[0].replace(/^\/api\/store\/?/, '').replace(/\/$/, '');
  const allSegments = fullPath.split('/').filter(Boolean);
  const domain = allSegments[0];
  const segments = allSegments.slice(1);
  const method = req.method;

  // Parse JSON body for non-Stripe routes
  if (domain !== 'stripe' && !req.body && method !== 'GET') {
    try {
      const buf = await rawBuffer(req);
      req.body = JSON.parse(buf.toString());
    } catch {
      req.body = {};
    }
  }

  // Stripe webhook doesn't need auth
  if (domain === 'stripe') {
    return handleStripe(req, res, segments);
  }

  // Everything else requires auth
  let decoded;
  try {
    decoded = authenticate(req);
  } catch (e) {
    console.error('[store] authenticate threw:', e.message);
    return res.status(401).json({ error: 'Auth failed', detail: e.message });
  }
  if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
  const userId = decoded.userId || decoded.sub;

  try {
    switch (domain) {
      case 'rewards':      return await handleRewards(req, res, segments, method, userId);
      case 'deals':        return await handleDeals(req, res, segments, method, userId, decoded);
      case 'collectibles': return await handleCollectibles(req, res, segments, method, userId);
      case 'purchases':    return await handlePurchases(req, res, segments, method, userId);
      case 'media':        return await handleMedia(req, res, segments, method, decoded);
      case 'referrals':    return await handleReferrals(req, res, segments, method, userId, decoded);
      case 'vouchers':     return await handleVouchers(req, res, segments, method, userId);
      case 'promos':       return await handlePromos(req, res, segments, method, userId);
      case 'admin':        return await handleStoreAdmin(req, res, segments, method, decoded);
      default:             return res.status(404).json({ error: 'Not found', path: fullPath });
    }
  } catch (err) {
    // requireAdmin throws FORBIDDEN; that is a refusal, not a server fault.
    if (err?.message === 'FORBIDDEN') {
      console.warn(`[store] refused admin call ${req.method} ${fullPath} for ${userId}`);
      return res.status(403).json({ error: 'Forbidden' });
    }
    console.error(`[store] ${domain} error:`, err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}

// ── REFERRALS ───────────────────────────────────────────
const REFERRER_BONUS = 200;
const REFERRED_BONUS = 100;

function generateReferralCode(name) {
  const clean = (name || 'ZAI')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 8) || 'ZAI';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ZAI-${clean}-${num}`;
}

async function handleReferrals(req, res, segments, method, userId, decoded) {

  // GET /api/store/referrals/code
  if (method === 'GET' && segments[0] === 'code') {
    let r = await getPool().query(
      'SELECT code FROM referral_codes WHERE user_id = $1', [userId]
    );

    if (!r.rows.length) {
      const userRes = await getPool().query(
        'SELECT given_name, family_name, name FROM user_profiles WHERE user_id = $1',
        [userId]
      );
      const u = userRes.rows[0] || {};
      const name = u.given_name || u.name || '';

      let code;
      let attempts = 0;
      while (attempts < 5) {
        code = generateReferralCode(name);
        try {
          await getPool().query(
            'INSERT INTO referral_codes (user_id, code) VALUES ($1, $2)',
            [userId, code]
          );
          break;
        } catch (e) {
          if (e.code === '23505') { attempts++; continue; }
          throw e;
        }
      }

      r = await getPool().query(
        'SELECT code FROM referral_codes WHERE user_id = $1', [userId]
      );
    }

    return res.json({ success: true, data: { code: r.rows[0]?.code || '' } });
  }

  // GET /api/store/referrals/stats
  if (method === 'GET' && segments[0] === 'stats') {
    const [codeRes, statsRes] = await Promise.all([
      getPool().query('SELECT code FROM referral_codes WHERE user_id = $1', [userId]),
      getPool().query(
        `SELECT
           COUNT(*)::int AS total_referrals,
           COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_referrals,
           COALESCE(SUM(referrer_points) FILTER (WHERE status = 'completed'), 0)::int AS bonus_points
         FROM referrals WHERE referrer_id = $1`,
        [userId]
      ),
    ]);

    const stats = statsRes.rows[0];
    const valueCHF = (stats.bonus_points / 100).toFixed(0);

    return res.json({
      success: true,
      data: {
        code: codeRes.rows[0]?.code || '',
        referralsSent: stats.total_referrals,
        completedReferrals: stats.completed_referrals,
        bonusPoints: stats.bonus_points,
        valueUnlockedCHF: valueCHF,
      },
    });
  }

  // POST /api/store/referrals/apply
  if (method === 'POST' && segments[0] === 'apply') {
    const { code } = req.body || {};
    if (!code) return res.status(400).json({ error: 'Code required' });

    const codeRes = await getPool().query(
      'SELECT user_id FROM referral_codes WHERE code = $1', [code.toUpperCase().trim()]
    );
    if (!codeRes.rows.length) return res.status(404).json({ error: 'Invalid referral code' });

    const referrerId = codeRes.rows[0].user_id;

    if (referrerId === userId) return res.status(400).json({ error: 'Cannot use your own code' });

    const existing = await getPool().query(
      'SELECT 1 FROM referrals WHERE referred_id = $1', [userId]
    );
    if (existing.rows.length) return res.status(400).json({ error: 'Already used a referral code' });

    const id = randomUUID();
    await getPool().query(
      `INSERT INTO referrals (id, referrer_id, referred_id, referrer_points, referred_points, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')`,
      [id, referrerId, userId, REFERRER_BONUS, REFERRED_BONUS]
    );

    return res.json({ success: true, data: { referralId: id } });
  }

  return res.status(404).json({ error: 'Not found' });
}