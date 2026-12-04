// api/products/[...path].js
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { sendMail, ADMIN_INBOX } from '../_lib/mailer.js';
import { claimReceivedEmail } from '../_lib/emails/claimReceived.js';
import { adminReviewUrl } from '../_lib/adminUrl.js';
import {
  applyCors,
  authenticate,
  applyRateLimit,
  signToken,
  sanitizeString,
  checkBodySize,
  JWT_SECRET,
} from '../middleware.js';

// Complimentary ski insurance is only available for recent purchases.
// Client-confirmed window; mirrored in the Products UI date picker.
export const INSURANCE_ELIGIBILITY_DAYS = 30;

let dbModule = null;
async function getDB() {
  if (!dbModule) {
    try {
      dbModule = await import('../db.js');
    } catch (e) {
      console.error('DB module import failed:', e.message);
    }
  }
  return dbModule;
}

/**
 * The admin's arrangement of the claim picker:
 * contract address -> { position, hidden }.
 * Empty when nothing has been arranged or the database is unreachable — the
 * picker then falls back to newest first, everything shown, rather than
 * failing over its order.
 */
async function getClaimOrder() {
  try {
    const db = await getDB();
    if (!db) return new Map();
    await db.initDB();
    const { rows } = await db.getPool().query('SELECT contract_address, position, hidden FROM product_sort_order');
    return new Map(rows.map(r => [r.contract_address, { position: r.position, hidden: r.hidden === true }]));
  } catch (err) {
    console.error('[PRODUCTS] claim order unavailable:', err.message);
    return new Map();
  }
}

let currencyCache = null;
let currencyCacheTime = 0;

async function getCurrencyMap() {
  if (currencyCache && Date.now() - currencyCacheTime < 3600000) return currencyCache;
  try {
    const { status, data } = await apiFetch(BLOCKCHAIN_BASE, '/currencies');
    if (status === 200 && data) {
      const map = {};
      const currencies = Array.isArray(data) ? data : (data.data || data.currencies || []);
      for (const c of currencies) {
        if (c.id && c.code) map[c.id] = c.code;
        if (c.id && c.symbol) map[c.id] = c.symbol;
      }
      currencyCache = map;
      currencyCacheTime = Date.now();
      console.log('[PRODUCTS] Currency map loaded:', Object.keys(map).length, 'entries');
      return map;
    }
  } catch (err) {
    console.error('[PRODUCTS] Currency API failed:', err.message);
  }
  return { 'b60f590b-2855-4b3c-a78a-8cac203e4768': 'CHF' };
}

// ── Encrypt/decrypt helpers ──
function encryptBuffer(buffer) {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const result = Buffer.concat([iv, authTag, encrypted]);
  return {
    encryptedBuffer: result,
    keyHex: key.toString('hex'),
  };
}

function decryptBuffer(encryptedBuffer, keyHex) {
  const key = Buffer.from(keyHex, 'hex');
  const iv = encryptedBuffer.subarray(0, 12);
  const authTag = encryptedBuffer.subarray(12, 28);
  const data = encryptedBuffer.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

/* ─────────────────────────────────────────────────────────
 * ZAI RWA map — caches FULL RWA objects keyed by contract
 * address so we can fall back to catalog data when the
 * blockchain-embedded metadata or token_uri is missing.
 * ───────────────────────────────────────────────────────── */
let zaiRwaCache = null;
let zaiRwaCacheTime = 0;
// Five minutes, not an hour: zai edit products in Engage (names, photos,
// prices, categories, new products) and expect to see the change here. An
// hour left a recategorised ski filed under Apparel long after it was fixed.
// One small request per five minutes is nothing for the RWA API.
const ZAI_RWA_TTL_MS = 5 * 60 * 1000;

async function getZaiRwaMap() {
  if (zaiRwaCache && Date.now() - zaiRwaCacheTime < ZAI_RWA_TTL_MS) return zaiRwaCache;
  try {
    const { status, data } = await apiFetch(RWA_BASE, '/rwa?limit=200');
    if (status === 200 && data) {
      const rwas = Array.isArray(data) ? data : (data.rwas || data.data || data.result || []);
      const map = new Map();
      for (const rwa of rwas) {
        if (rwa.smartContractAddress) {
          map.set(rwa.smartContractAddress.toLowerCase(), rwa);
        }
      }
      zaiRwaCache = map;
      zaiRwaCacheTime = Date.now();
      console.log('[PRODUCTS] ZAI RWA map loaded:', map.size, 'entries');
      return map;
    }
  } catch (err) {
    console.error('[PRODUCTS] RWA fetch failed:', err.message);
  }
  return new Map();
}

function getZaiContractsFromMap(rwaMap) {
  return new Set(rwaMap.keys());
}

// ── Known proof images (fallback when DB record exists but image URL needs resolution) ──
const KNOWN_PROOF_IMAGES = {
  'mpxr986qj1gvv250': 'https://ipfs.io/ipfs/QmfFQJEE9X9uKGGwDRf6fDZ8hPsKLKJUjwXLjVeYvjrAR7',
};

const API_KEY = () => process.env.WALLETTWO_API_KEY;
const BLOCKCHAIN_BASE = 'https://api.wallettwo.com/blockchain/v1/api';
const RWA_BASE = 'https://rwa.onchainlabs.ch/v1/api';
const CHAIN_ID = () => process.env.CHAIN_ID || '137';
// Proof-of-purchase images are pinned to our own Pinata account. The dedicated
// gateway is much faster when it works (~2-4s vs ipfs.io's ~0.2-8s, and it
// avoids ipfs.io's occasional full timeout) — but a full sweep of every claim
// found the dedicated gateway returns 403 for ~15% of existing CIDs (likely a
// Pinata gateway-restriction setting unrelated to this app), while ipfs.io
// served all but one. Neither is reliable alone, so fetch tries the fast one
// first and falls back to the broadly-reliable one on any failure.
const PINATA_GATEWAY = () => process.env.PINATA_GATEWAY || 'gateway.pinata.cloud';
const ipfsUrlFor = (cid) => `https://${PINATA_GATEWAY()}/ipfs/${cid}`;
const publicIpfsUrlFor = (cid) => `https://ipfs.io/ipfs/${cid}`;

async function fetchProofImage(cid, timeoutMs = 15000) {
  for (const url of [ipfsUrlFor(cid), publicIpfsUrlFor(cid)]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) return res;
      console.error(`[PRODUCTS] proof image gateway returned ${res.status} for ${url}`);
    } catch (err) {
      clearTimeout(timeout);
      console.error(`[PRODUCTS] proof image gateway failed for ${url}:`, err.message);
    }
  }
  return null;
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/**
 * Everything that must happen once a mint is confirmed: record the claim, mark
 * the request validated, award points, complete referrals, notify the user.
 *
 * Safe to call more than once for the same request — the claim insert is a
 * no-op on conflict and the status update is guarded, so a duplicate webhook
 * delivery or a retry cannot double-award points or re-send the email.
 *
 * Returns true when this call is the one that performed the transition.
 */
async function finalizeValidatedClaim(pool, claimReq, rwaId, adminNote) {
  const claimed = await pool.query(
    `INSERT INTO product_claims (id, user_id, product_id, claimed_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id, product_id) DO NOTHING`,
    [genId(), claimReq.user_id, rwaId]
  );

  // Only transition out of a non-validated state; concurrent deliveries lose here.
  const transitioned = await pool.query(
    `UPDATE product_claim_requests
     SET status = 'validated', admin_note = COALESCE($1, admin_note), updated_at = NOW()
     WHERE id = $2 AND status <> 'validated'
     RETURNING id`,
    [adminNote ?? null, claimReq.id]
  );

  if (transitioned.rowCount === 0) {
    console.log(`[PRODUCTS] claim ${claimReq.id} already validated — skipping side effects`);
    return false;
  }

  // ── Award loyalty points: 2.7× CHF price ──
  try {
    const { addPoints, pointsFromCHF } = await import('../store/[...path].js');
    let priceCHF = 0;
    try {
      const rwaMap = await getZaiRwaMap();
      for (const [, rwa] of rwaMap) {
        if (rwa.id === rwaId) {
          priceCHF = parseFloat(rwa.data?.price?.value || 0);
          break;
        }
      }
    } catch {}
    const pts = pointsFromCHF(priceCHF);
    if (pts > 0) {
      await addPoints(claimReq.user_id, pts, 'product_claim', `Claimed: ${claimReq.product_name}`, claimReq.id);
      console.log(`[REWARDS] +${pts}pts → ${claimReq.user_id} for ${claimReq.product_name} (CHF ${priceCHF})`);
    }
  } catch (e) {
    console.error('[REWARDS] Failed to award points:', e.message);
  }

  // ── Complete pending referral (first product claim triggers bonus) ──
  try {
    const { addPoints: addPts } = await import('../store/[...path].js');
    const refRes = await pool.query(
      `SELECT id, referrer_id, referrer_points, referred_points
       FROM referrals WHERE referred_id = $1 AND status = 'pending' LIMIT 1`,
      [claimReq.user_id]
    );
    if (refRes.rows.length) {
      const ref = refRes.rows[0];
      await addPts(ref.referrer_id, ref.referrer_points, 'referral', `Referral bonus: friend claimed a product`, ref.id);
      await addPts(claimReq.user_id, ref.referred_points, 'referral', `Welcome bonus: referred by a friend`, ref.id);
      await pool.query(
        `UPDATE referrals SET status = 'completed', completed_at = NOW() WHERE id = $1`,
        [ref.id]
      );
      console.log(`[REFERRAL] ✓ ${ref.referrer_id} +${ref.referrer_points}pts, ${claimReq.user_id} +${ref.referred_points}pts`);
    }
  } catch (e) {
    console.error('[REFERRAL] Failed:', e.message);
  }

  await notifyClaimValidated(claimReq.user_email, claimReq.user_name, claimReq.product_name);
  return true;
}

/**
 * Catch up on mints whose completion event never arrived.
 *
 * The mint itself is asynchronous and the `rwaMinted` event is delivered by the
 * organization's workflow — if no workflow is configured, or a delivery is
 * dropped, the request would sit in 'minting' forever. Asking the RWA service
 * directly makes this app self-sufficient rather than dependent on that event.
 *
 * Best-effort and idempotent; failures here must not break the calling request.
 */
async function reconcileStuckMinting(pool, { userId = null, staleSeconds = 20, limit = 5 } = {}) {
  const results = [];
  try {
    const params = [staleSeconds, limit];
    let userFilter = '';
    if (userId) {
      params.push(userId);
      userFilter = ` AND user_id = $${params.length}`;
    }

    const stuck = await pool.query(
      `SELECT * FROM product_claim_requests
       WHERE status = 'minting' AND nft_id IS NOT NULL
         AND updated_at < NOW() - ($1 || ' seconds')::interval${userFilter}
       ORDER BY updated_at ASC LIMIT $2`,
      params
    );

    for (const claimReq of stuck.rows) {
      try {
        const { status, data } = await apiFetch(RWA_BASE, `/nft/${claimReq.nft_id}`);
        if (status < 200 || status >= 300 || !data) {
          results.push({ id: claimReq.id, action: 'skipped', detail: `lookup failed (HTTP ${status})` });
          continue;
        }

        if (data.isClaimed || data.mintedTx) {
          await pool.query(
            `UPDATE product_claim_requests SET mint_tx = $1, updated_at = NOW() WHERE id = $2`,
            [data.mintedTx || null, claimReq.id]
          );
          const finalized = await finalizeValidatedClaim(pool, claimReq, claimReq.product_id, null);
          console.log(`[RECONCILE] ${claimReq.id} (${claimReq.product_name}) -> validated`);
          results.push({ id: claimReq.id, action: finalized ? 'finalized' : 'already-finalized' });
        } else {
          results.push({ id: claimReq.id, action: 'still-minting' });
        }
      } catch (rowErr) {
        console.error(`[RECONCILE] ${claimReq.id} failed:`, rowErr.message);
        results.push({ id: claimReq.id, action: 'error', detail: rowErr.message });
      }
    }
  } catch (err) {
    console.error('[RECONCILE] query failed:', err.message);
  }
  return results;
}

async function logMintAttempt(pool, { source, userId, rwaId, productName, requestedWallet, httpStatus, ok, errorDetail, nftSnapshot }) {
  try {
    await pool.query(
      `INSERT INTO mint_attempts (id, source, user_id, rwa_id, product_name, requested_wallet, http_status, ok, error_detail, nft_snapshot, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [genId(), source, userId || null, rwaId || null, productName || '', requestedWallet || null,
       httpStatus || null, !!ok, errorDetail || null, nftSnapshot ? JSON.stringify(nftSnapshot) : null]
    );
  } catch (logErr) {
    console.error('[MINT-DEBUG] Failed to log mint attempt:', logErr.message);
  }
}

async function apiFetch(base, path, opts = {}) {
  const controller = new AbortController();
  // Minting waits on a blockchain tx (the RWA service blocks up to 60s); aborting
  // earlier reports a failure for a mint that is still in flight and usually succeeds.
  const timeoutMs = opts.timeoutMs || 10000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `${base}${path}`;
    const res = await fetch(url, {
      ...opts,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY(),
        ...(opts.headers || {}),
      },
    });
    clearTimeout(timeout);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    return { status: res.status, data };
  } catch (err) {
    clearTimeout(timeout);
    console.error(`[API] ${base}${path} FAILED:`, err.message);
    // networkError: no answer came back (timeout, connection lost), so the
    // other side may still have acted on the request.
    return { status: 503, data: null, networkError: true };
  }
}

async function fetchTokenMetadata(tokenUri) {
  if (!tokenUri) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(tokenUri, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

const CURRENCY_MAP = {
  'b60f590b-2855-4b3c-a78a-8cac203e4768': 'CHF',
};

function resolveCurrency(raw, currencyMap) {
  if (!raw) return 'CHF';
  if (raw.length <= 5 && /^[A-Z]+$/.test(raw)) return raw;
  return currencyMap[raw] || 'CHF';
}

function formatPrice(raw) {
  if (!raw) return '';
  const num = parseFloat(raw);
  if (isNaN(num)) return raw;
  return num % 1 === 0
    ? num.toLocaleString('en-CH')
    : num.toLocaleString('en-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function isExperienceCardName(name) {
  const s = (name || '').toLowerCase();
  return s.includes('experience') && s.includes('card');
}

function parseNftToProduct(nft, currencyMap) {
  let meta = {};

  if (nft.metadata) {
    try {
      meta = typeof nft.metadata === 'string' ? JSON.parse(nft.metadata) : nft.metadata;
    } catch {}
  }

  const rwaData = meta.data || {};
  const tokenAddress = (nft.token_address || '').toLowerCase();
  const tokenId = nft.token_id || '';

  const rawImage = rwaData.image?.value || '';
  const rawDescription = rwaData.description?.value || '';
  const rawPrice = rwaData.price?.value || '';
  const rawCurrency = rwaData.currency?.value || '';
  const rawMaterials = rwaData.materials?.value || '';
  const rawCollection = rwaData.collection?.value || '';
  const rawInsurance = rwaData.insurance?.value || '';

  const name = meta.name || nft.name || 'ZAI Product';
  const type = meta.type || nft.contract_type || '';
  const serial = meta.serial || tokenId;
  const rwaId = meta.rwaId || null;
  const rwaName = meta.rwa?.name || nft.name || '';
  const isClaimed = meta.isClaimed || false;

  return {
    id: `${tokenAddress}-${tokenId}`,
    name,
    description: rawDescription,
    image: rawImage,
    price: formatPrice(rawPrice),
    priceRaw: rawPrice,
    currency: resolveCurrency(rawCurrency, currencyMap || CURRENCY_MAP),
    materials: rawMaterials,
    collection: rawCollection,
    hasInsurance: rawInsurance === '1' || rawInsurance === 'true',
    type,
    tokenAddress,
    tokenId,
    symbol: nft.symbol || '',
    serialNumber: serial,
    rwaId,
    rwaName,
    chainId: null,
    claimedAt: nft.block_timestamp || null,
    isClaimed,
    tokenUri: nft.token_uri || '',
    metadata: Object.fromEntries(
      Object.entries(rwaData).map(([k, v]) => {
        const val = v?.value || v;
        if (k === 'currency') return [k, resolveCurrency(val, currencyMap || CURRENCY_MAP)];
        return [k, val];
      })
    ),
  };
}

// SAS helpers
//
// NOTE: SAS restricts access by source IP, allowlisted to the production app
// server. A 401 from a developer machine therefore means "not on the
// allowlist", NOT bad or expired credentials — the same credentials
// authenticate fine from production. Test changes here from the server, or by
// reading insurance_registrations.error_detail, rather than by calling the API
// from a laptop and concluding the credentials are broken.
//
// It also makes the server's IP load-bearing: re-provisioning or migrating that
// host breaks insurance activation until SAS adds the new address, so it needs
// arranging with them in advance.
async function callSasApi(payload) {
  const sasUrl = process.env.SAS_API_URL;
  const sasUser = process.env.SAS_USERNAME;
  const sasPass = process.env.SAS_PASSWORD;
  if (!sasUrl || !sasUser || !sasPass) throw new Error('SAS API not configured');
  const basicAuth = Buffer.from(`${sasUser}:${sasPass}`).toString('base64');
  const response = await fetch(`${sasUrl}/postdata`, {
    method: 'POST',
    headers: { 'Authorization': `Basic ${basicAuth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  // Per API Documentation V0.4 §5, the response envelope is
  // { success: boolean, errors: [{ code, field, description }] } — there
  // is no "status" field and error objects have no "detail" field; both
  // were being checked here for a shape the API never actually returns.
  if (!response.ok || data.success === false) {
    const detail = (data.errors || [])
      .map(e => (e.field ? `${e.field}: ${e.description}` : e.description))
      .join('; ');
    throw new Error(detail || `SAS API error (HTTP ${response.status})`);
  }
  return data;
}

async function fetchSasMakes() {
  const sasUrl = process.env.SAS_API_URL;
  const sasUser = process.env.SAS_USERNAME;
  const sasPass = process.env.SAS_PASSWORD;
  if (!sasUrl || !sasUser || !sasPass) return [];
  const basicAuth = Buffer.from(`${sasUser}:${sasPass}`).toString('base64');
  const response = await fetch(`${sasUrl}/getMakes`, {
    headers: { 'Authorization': `Basic ${basicAuth}` },
  });
  if (!response.ok) return [];
  return response.json();
}

// ── Email notifications ──
// This route used to carry its own nodemailer transport, defaulting to Gmail
// and able to authenticate only with a password. When mail moved to Microsoft
// 365 with OAuth, SMTP_PASS stopped existing — so its guard skipped every send
// and all member-facing claim mail went silently nowhere. It now shares the
// one transport in _lib/mailer.js, which knows about OAuth, TLS and the rest.

// Sender address. Configurable because it is the lever that fixes deliverability
// without a code change: zai.ch's SPF record authorises Microsoft 365 and ends in
// -all, so mail sent through Google claiming to be From: no-reply@zai.ch fails SPF
// at any external receiver — including zai.ch's own Hornetsecurity gateway. Either
// send through M365, or send as a domain whose SPF covers the relay in use.
// Sender and club inbox both come from the shared module, so there is one
// answer to "who do we send as" and "where do admin copies land". This file
// previously hardcoded info@zai.ch and defaulted the sender to no-reply@zai.ch.
// Base for links we put in outgoing email. This used to read VITE_API_URL,
// which conflated two unrelated things: where the browser should send API
// calls, and where a member should be sent when they click a link in an email.
// Setting VITE_API_URL to empty is the correct fix for cross-origin API calls
// (each deployment serves its own /api) — but that silently pointed every
// email link at the Vercel fallback. PUBLIC_APP_URL names the canonical
// public address on its own, with the trailing slash stripped so links never
// come out with a double slash.
const FRONTEND = () => (
  process.env.PUBLIC_APP_URL
  || process.env.VITE_APP_URL
  || 'https://experience.zai.ch'
).replace(/\/+$/, '');

function emailWrap(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f4f0;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <div style="max-width:580px;margin:0 auto;padding:40px 20px;">
    <div style="text-align:center;margin-bottom:32px;">
      <div style="font-size:28px;font-weight:300;letter-spacing:0.15em;color:#0a0a0a;">zai</div>
      <div style="font-size:9px;letter-spacing:0.3em;text-transform:uppercase;color:#6a6a6a;margin-top:2px;">Experience Club</div>
    </div>
    <div style="background:#ffffff;border-radius:8px;padding:32px 28px;border:1px solid #e0ddd6;">
      <h1 style="font-size:20px;font-weight:400;color:#0a0a0a;margin:0 0 20px;">${title}</h1>
      ${body}
    </div>
    <div style="text-align:center;margin-top:28px;font-size:11px;color:#6a6a6a;">
      <p style="margin:0;">&copy; ${new Date().getFullYear()} zai Experience Club</p>
      <p style="margin:4px 0 0;">This is an automated notification — please do not reply.</p>
    </div>
  </div>
</body></html>`;
}

function emailTable(rows) {
  return `<table style="width:100%;border-collapse:collapse;background:#f0ede6;border-radius:6px;margin:16px 0;">
    ${rows.map(([l, v]) => `<tr>
      <td style="padding:8px 12px;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#6a6a6a;white-space:nowrap;vertical-align:top;">${l}</td>
      <td style="padding:8px 12px;font-size:13px;color:#0a0a0a;">${v}</td>
    </tr>`).join('')}
  </table>`;
}

function emailBtn(text, url) {
  return `<div style="text-align:center;margin:24px 0 8px;">
    <a href="${url}" style="display:inline-block;padding:14px 28px;background:#7A222E;color:#fff;text-decoration:none;font-size:11px;font-weight:600;letter-spacing:0.15em;text-transform:uppercase;border-radius:4px;">${text}</a>
  </div>`;
}

function emailP(text) {
  return `<p style="font-size:14px;color:#0a0a0a;line-height:1.6;margin:0 0 14px;">${text}</p>`;
}

async function sendEmail(to, subject, html) {
  await sendMail({ to, subject, html });
}

async function notifyAll(userEmail, subject, userHtml, adminHtml) {
  const sends = [sendEmail(ADMIN_INBOX, subject, adminHtml)];
  if (userEmail && userEmail !== ADMIN_INBOX) {
    sends.push(sendEmail(userEmail, subject, userHtml));
  }
  await Promise.all(sends).catch(() => {});
}

async function notifyClaimReceived(userEmail, userName, productName) {
  const safeName = sanitizeString(userName);
  const safeProduct = sanitizeString(productName) || 'Not specified';

  const adminBody =
    emailP(`<strong>${safeName}</strong> (${sanitizeString(userEmail) || 'no email'}) submitted a new product claim.`) +
    emailTable([
      ['Member', safeName],
      ['Email', sanitizeString(userEmail) || '—'],
      ['Product', safeProduct],
      ['Status', '<span style="color:#e6a817;font-weight:600;">Pending Review</span>'],
    ]) +
    emailBtn('Review Claims', adminReviewUrl(FRONTEND()));

  // The member's copy is zai's own designed template; the team's stays in
  // the standard shell, with the review link.
  const member = claimReceivedEmail({ name: userName, productName, baseUrl: FRONTEND() });
  const sends = [sendEmail(ADMIN_INBOX, `New claim — ${safeProduct}`, emailWrap('New Claim Submitted', adminBody))];
  if (userEmail && userEmail !== ADMIN_INBOX) sends.push(sendEmail(userEmail, member.subject, member.html));
  await Promise.all(sends).catch(() => {});
}

async function notifyClaimValidated(userEmail, userName, productName) {
  const safeName = sanitizeString(userName);
  const safeProduct = sanitizeString(productName);
  const isCard = isExperienceCardName(productName);

  const userBody =
    emailP(`Hi ${safeName},`) +
    emailP(`Great news — your claim for <strong>${safeProduct}</strong> has been approved! Your ${isCard ? 'Experience Card is now active' : 'product has been added to your collection'}.`) +
    emailTable([
      ['Product', safeProduct],
      ['Status', '<span style="color:#4caf7d;font-weight:600;">Validated ✓</span>'],
    ]) +
    emailBtn(isCard ? 'View Your Card' : 'View Your Collection', `${FRONTEND()}/${isCard ? 'dashboard' : 'products'}`);

  const adminBody =
    emailP(`Claim for <strong>${safeProduct}</strong> by <strong>${safeName}</strong> has been approved and minted.`) +
    emailTable([
      ['Member', safeName],
      ['Email', sanitizeString(userEmail) || '—'],
      ['Product', safeProduct],
      ['Status', '<span style="color:#4caf7d;font-weight:600;">Validated ✓</span>'],
    ]);

  await notifyAll(
    userEmail,
    `Claim approved — ${safeProduct}`,
    emailWrap('Claim Approved!', userBody),
    emailWrap('Claim Approved', adminBody)
  );
}

async function notifyClaimRejected(userEmail, userName, productName, adminNote) {
  const safeName = sanitizeString(userName);
  const safeProduct = sanitizeString(productName) || 'Not specified';
  const safeNote = sanitizeString(adminNote);

  const userRows = [
    ['Product', safeProduct],
    ['Status', '<span style="color:#7A222E;font-weight:600;">Rejected</span>'],
  ];
  if (safeNote) userRows.push(['Reason', safeNote]);

  const userBody =
    emailP(`Hi ${safeName},`) +
    emailP(`Unfortunately, your claim for <strong>${safeProduct}</strong> could not be validated.`) +
    emailTable(userRows) +
    emailP('<span style="color:#6a6a6a;font-size:13px;">If you believe this was a mistake, please submit again with a clearer proof of purchase image.</span>');

  const adminRows = [
    ['Member', safeName],
    ['Email', sanitizeString(userEmail) || '—'],
    ['Product', safeProduct],
    ['Status', '<span style="color:#7A222E;font-weight:600;">Rejected</span>'],
  ];
  if (safeNote) adminRows.push(['Reason', safeNote]);

  const adminBody =
    emailP(`Claim for <strong>${safeProduct}</strong> by <strong>${safeName}</strong> has been rejected.`) +
    emailTable(adminRows);

  await notifyAll(
    userEmail,
    `Claim update — ${safeProduct}`,
    emailWrap('Claim Not Approved', userBody),
    emailWrap('Claim Rejected', adminBody)
  );
}

// ── Helper: resolve proof image URL ──
function resolveProofImageUrl(claimRow) {
  if (claimRow.proof_image_url && claimRow.proof_image_url.startsWith('http')) {
    return claimRow.proof_image_url;
  }
  if (KNOWN_PROOF_IMAGES[claimRow.id]) {
    return KNOWN_PROOF_IMAGES[claimRow.id];
  }
  if (claimRow.proof_image_cid) {
    // This is a browser redirect, not a server-side fetch — there is no
    // retry-with-fallback available here, so use the gateway that tested
    // reliable across nearly every existing CID (see fetchProofImage above).
    return publicIpfsUrlFor(claimRow.proof_image_cid);
  }
  return '';
}

export default async function handler(req, res) {
  // Answers preflights and echoes an allowlisted origin. Must run before
  // any auth check, since a preflight carries no Authorization header.
  if (applyCors(req, res)) return;

  const fullPath = req.url.split('?')[0].replace(/^\/api\/products\/?/, '').replace(/\/$/, '');

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/user/:userId
  // ══════════════════════════════════════════════════════════════
  const userMatch = fullPath.match(/^user\/(.+)$/);
  if (userMatch && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'No token provided' });

    if (applyRateLimit(req, res, 'products:r1', 30, 60000)) return;

    try {
      const wallet = decoded.wallet;
      const chainId = CHAIN_ID();

      console.log('[PRODUCTS] userId:', decoded.userId, 'wallet:', wallet, 'chainId:', chainId);

      let pool = null;
      let dbReady = false;
      try {
        const db = await getDB();
        if (db) { await db.initDB(); pool = db.getPool(); dbReady = true; }
      } catch (dbErr) {
        console.error('[PRODUCTS] DB init failed:', dbErr.message);
      }

      if (!wallet) {
        return res.json({ success: true, data: [], stats: { totalProducts: 0 }, _debug: { error: 'No wallet in JWT' } });
      }

      if (dbReady && pool) {
        try {
          await pool.query(
            `UPDATE user_profiles SET wallet = $1, updated_at = NOW()
             WHERE user_id = $2 AND (wallet IS NULL OR wallet <> $1)`,
            [wallet, decoded.userId]
          );
        } catch (syncErr) {
          console.error('[PRODUCTS] wallet sync skipped:', syncErr.message);
        }
      }

      const [nftResult, zaiRwaMap, currencyMap] = await Promise.all([
        apiFetch(BLOCKCHAIN_BASE, `/nft?address=${wallet}&chainId=${chainId}`),
        getZaiRwaMap(),
        getCurrencyMap(),
      ]);

      const { status: nftStatus, data: nftData } = nftResult;
      // When WalletTwo's lookup fails, the list below is empty although the
      // member still owns everything on chain. Report that, so the app warns
      // instead of showing "0 products" (members took it as items being lost).
      const walletLookupFailed = !(nftStatus === 200 && Array.isArray(nftData?.result));
      const rawNfts = walletLookupFailed ? [] : nftData.result;
      console.log('[PRODUCTS] Blockchain returned', rawNfts.length, 'NFTs, status:', nftStatus,
        walletLookupFailed ? `LOOKUP FAILED: ${nftData?.message || 'no result'}` : '');

      const zaiContracts = getZaiContractsFromMap(zaiRwaMap);

      const zaiNfts = zaiContracts.size > 0
        ? rawNfts.filter(nft => zaiContracts.has((nft.token_address || '').toLowerCase()))
        : rawNfts;

      const asValueObj = (field, fallback) => {
        if (field && typeof field === 'object' && 'value' in field) return field;
        if (typeof field === 'string' && field) return { value: field };
        if (typeof fallback === 'string' && fallback) return { value: fallback };
        return { value: '' };
      };

      const needsIpfs = [];
      for (const nft of zaiNfts) {
        const addr = (nft.token_address || '').toLowerCase();
        const rwa = zaiRwaMap.get(addr);
        if (!nft.metadata && rwa) {
          const rwaData = rwa.data || {};
          nft.metadata = JSON.stringify({
            name: rwa.name || 'ZAI Product',
            rwaId: rwa.id,
            rwa: { name: rwa.name },
            data: {
              image:       asValueObj(rwaData.image,       rwa.image),
              description: asValueObj(rwaData.description, rwa.description),
              price:       asValueObj(rwaData.price,       ''),
              currency:    asValueObj(rwaData.currency,    rwa.currencyId),
              materials:   asValueObj(rwaData.materials,   ''),
              collection:  asValueObj(rwaData.collection,  ''),
              insurance:   asValueObj(rwaData.insurance,   ''),
            },
          });
        } else if (!nft.metadata && nft.token_uri) {
          needsIpfs.push(nft);
        }
      }

      if (needsIpfs.length > 0) {
        await Promise.all(
          needsIpfs.map(async (nft) => {
            const fetched = await fetchTokenMetadata(nft.token_uri);
            if (fetched) nft.metadata = JSON.stringify(fetched);
          })
        );
      }

      const products = zaiNfts.map(nft => parseNftToProduct(nft, currencyMap));
      console.log('[PRODUCTS DEBUG] Sample product data:', products.slice(0, 2).map(p => ({
        name: p.name,
        image: p.image,
        imageType: typeof p.image,
        imageLength: (p.image || '').length,
      })));
      console.log('[PRODUCTS DEBUG] Sample raw NFT metadata:', zaiNfts.slice(0, 1).map(nft => {
        try {
          const m = typeof nft.metadata === 'string' ? JSON.parse(nft.metadata) : nft.metadata;
          const img = m?.data?.image;
          return { imageField: img, imageType: typeof img, rwaImage: zaiRwaMap.get((nft.token_address || '').toLowerCase())?.image };
        } catch { return 'parse error'; }
      }));

      if (dbReady && pool) {
        try {
          const productIds = products.map(p => p.id);
          if (productIds.length > 0) {
            const insResult = await pool.query(
              `SELECT product_id, sas_status AS status,
                      sas_certificate_id, sas_transaction_id,
                      created_at, updated_at
                 FROM insurance_registrations
                WHERE user_id = $1 AND product_id = ANY($2)
                ORDER BY updated_at DESC NULLS LAST, created_at DESC`,
              [decoded.userId, productIds]
            );
            const insMap = {};
            for (const row of insResult.rows) {
              if (!insMap[row.product_id]) insMap[row.product_id] = row;
            }
            for (const p of products) {
              const row = insMap[p.id];
              // The client reads a nested object — insurance.active and
              // insurance.certificateId. Only the flat insuranceStatus /
              // insuranceDate fields were ever set, and nothing reads those,
              // so a genuinely activated policy (real SAS certificate stored
              // and all) still rendered as "Not Active" with the active count
              // stuck at 0. Always attach the object, so `active` is false
              // rather than undefined for an uninsured product.
              p.insurance = {
                active: row ? row.status === 'active' : false,
                status: row ? row.status : null,
                certificateId: row ? row.sas_certificate_id : null,
                transactionId: row ? row.sas_transaction_id : null,
                activatedAt: row ? (row.updated_at || row.created_at) : null,
              };
              if (row) {
                p.insuranceStatus = row.status;
                p.insuranceDate = row.created_at;
              }
            }

            const claimResult = await pool.query(
              `SELECT product_id, claimed_at FROM product_claims
               WHERE user_id = $1 AND product_id = ANY($2)`,
              [decoded.userId, productIds]
            );
            const claimMap = {};
            for (const row of claimResult.rows) {
              claimMap[row.product_id] = row.claimed_at;
            }
            for (const p of products) {
              if (claimMap[p.id]) p.claimedAt = claimMap[p.id];
            }
          }
        } catch (dbErr) {
          console.error('[PRODUCTS] DB enrichment failed:', dbErr.message);
        }
      }

      for (const p of products) {
        if (!p.claimedAt && p.metadata?.block_timestamp) {
          p.claimedAt = p.metadata.block_timestamp;
        }
      }

      console.log('[PRODUCTS] Returning', products.length, 'products for wallet', wallet);

      const experienceCard = products.find(p => isExperienceCardName(p.name)) || null;
      const collection = experienceCard
        ? products.filter(p => p.id !== experienceCard.id)
        : products;

      // Membership is no longer gated, and the auto-granted card is minted
      // asynchronously — the blockchain tx settles minutes later via
      // /mint-webhook. Deciding access purely on the on-chain NFT would
      // therefore lock a brand-new member out of the club they were just
      // granted, for as long as the tx takes. So a recorded grant counts as
      // holding a card: access is immediate, the NFT catches up when it
      // settles. `experienceCard` itself stays strictly on-chain so the UI
      // never renders a card object that doesn't exist yet.
      let cardGranted = !!experienceCard;
      if (!cardGranted && dbReady && pool) {
        try {
          const g = await pool.query(
            'SELECT 1 FROM experience_card_grants WHERE user_id = $1', [decoded.userId]
          );
          cardGranted = g.rows.length > 0;
        } catch (grantErr) {
          console.error('[PRODUCTS] grant lookup failed (non-fatal):', grantErr.message);
        }
      }

      return res.json({
        success: true,
        data: collection,
        experienceCard,
        walletLookupFailed,
        stats: {
          totalProducts: collection.length,
          hasExperienceCard: cardGranted,
          cardMintPending: cardGranted && !experienceCard,
        },
      });
    } catch (err) {
      console.error('[PRODUCTS] user products error:', err);
      return res.status(500).json({ error: 'Failed to fetch products', detail: err.message });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/:productId/activate-insurance
  // ══════════════════════════════════════════════════════════════
  const insuranceActivateMatch = fullPath.match(/^([^/]+)\/activate-insurance$/);
  if (insuranceActivateMatch && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r2', 5, 60000)) return;

    if (checkBodySize(req, res, 1 * 1024 * 1024)) return;

    const productId = insuranceActivateMatch[1];

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      // ── Eligibility: purchase must be within the last 30 days ──
      // Enforced here as well as in the UI date picker, because the client
      // check is trivially bypassable and this call creates a real insurance
      // policy with the external provider. Compared on calendar days in UTC
      // so the boundary can't drift with the caller's timezone.
      const DAY_MS = 24 * 60 * 60 * 1000;
      const rawDate = String(body.purchasingdate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
        return res.status(400).json({
          error: 'Invalid purchase date',
          detail: 'purchasingdate is required in YYYY-MM-DD format',
        });
      }
      const purchased = Date.parse(rawDate + 'T00:00:00Z');
      if (!isFinite(purchased)) {
        return res.status(400).json({ error: 'Invalid purchase date', detail: rawDate });
      }
      const now = new Date();
      const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      const ageDays = Math.floor((todayUTC - purchased) / DAY_MS);
      if (ageDays < 0) {
        return res.status(400).json({
          error: 'Purchase date is in the future',
          detail: `purchasingdate ${rawDate} is after today`,
        });
      }
      if (ageDays > INSURANCE_ELIGIBILITY_DAYS) {
        return res.status(400).json({
          error: 'Not eligible for insurance',
          detail: `Only purchases from the last ${INSURANCE_ELIGIBILITY_DAYS} days are eligible; this purchase is ${ageDays} days old.`,
          eligibilityDays: INSURANCE_ELIGIBILITY_DAYS,
          purchaseAgeDays: ageDays,
        });
      }

      const partnerId = Number(process.env.SAS_PARTNER_ID);

      // API Documentation V0.4 §4.4: "products must be a JSON array
      // containing exactly one object. Its ID must be the integer 14."
      // This is a fixed, non-negotiable part of the contract — it was
      // previously built from a comma-separated env var, which meant a
      // config typo/drift (extra id, wrong id) would silently produce a
      // payload the API is documented to reject.
      const products = [{ ID: 14 }];

      // API Documentation V0.4 §4.2: language must be DE, FR or IT — this
      // insurer has no English option. The frontend form no longer offers
      // "en" as a choice, but normalize defensively here too in case any
      // other caller (or a stale client) still sends it.
      const SAS_LANGUAGES = ['DE', 'FR', 'IT'];
      const requestedLanguage = sanitizeString(body.language || '').toUpperCase();
      const language = SAS_LANGUAGES.includes(requestedLanguage) ? requestedLanguage : 'DE';

      const customer = {
        salutation: Number(body.salutation) || 1,
        firstname: sanitizeString(body.firstname || ''),
        lastname: sanitizeString(body.lastname || ''),
        address1: sanitizeString(body.address1 || ''),
        zip: Number(body.zip) || 0,
        city: sanitizeString(body.city || ''),
        // §4.2: "Uppercase two-letter ISO code"
        country: sanitizeString(body.country || 'CH').toUpperCase(),
        language,
        email: sanitizeString(body.email || ''),
        phone: sanitizeString(body.phone || ''),
      };

      const device = {
        type: Number(body.deviceType) || 1,
        make: body.makeId ? { ID: Number(body.makeId) } : { name: sanitizeString(body.makeName || '') },
        model: sanitizeString(body.model || ''),
        serial: sanitizeString(body.serial || ''),
        price: Number(body.price) || 0,
        purchasingdate: sanitizeString(body.purchasingdate || ''),
      };
      if (body.length) device.length = Number(body.length);

      const existing = await pool.query(
        `SELECT id, sas_status FROM insurance_registrations
         WHERE user_id = $1 AND product_id = $2
         ORDER BY created_at DESC LIMIT 1`,
        [decoded.userId, productId]
      );

      let registrationId;
      if (existing.rows.length > 0) {
        registrationId = existing.rows[0].id;
        await pool.query(
          `UPDATE insurance_registrations
           SET sas_status = 'pending', customer_data = $1, device_data = $2, products_data = $3, error_detail = NULL, updated_at = NOW()
           WHERE id = $4`,
          [JSON.stringify(customer), JSON.stringify(device), JSON.stringify(products), registrationId]
        );
      } else {
        const insId = genId();
        await pool.query(
          `INSERT INTO insurance_registrations (id, user_id, product_id, sas_status, customer_data, device_data, products_data, created_at)
           VALUES ($1, $2, $3, 'pending', $4, $5, $6, NOW())`,
          [insId, decoded.userId, productId, JSON.stringify(customer), JSON.stringify(device), JSON.stringify(products)]
        );
        registrationId = insId;
      }

      // §4.1: "reference: ZAI reference for this registration" — the
      // example shows a unique per-order value; sending the same static
      // string for every registration would defeat its purpose if SAS
      // support ever needs to look one up.
      const partner = {
        ID: partnerId,
        reference: `ZAI-${registrationId}`,
        storename: 'zai Experience Club',
        storelocation: 'Online',
      };

      const sasPayload = { partner, customer, device, products };

      try {
        const sasResult = await callSasApi(sasPayload);
        await pool.query(
          `UPDATE insurance_registrations SET sas_status = 'active', sas_transaction_id = $1, sas_certificate_id = $2, updated_at = NOW() WHERE id = $3`,
          [sasResult.transactionid, sasResult.certificateid, registrationId]
        );
        return res.json({
          success: true,
          status: 'active',
          registrationId,
          transactionId: sasResult.transactionid,
          certificateId: sasResult.certificateid,
        });
      } catch (sasErr) {
        // Two very different failures arrive here and users need telling apart:
        // the provider rejecting the submitted data (fixable by the member —
        // callSasApi already formats those as "field: description"), versus the
        // provider being unreachable (nothing the member can do). Raw messages
        // like "fetch failed" tell a member nothing, so those get translated
        // while genuine validation feedback is passed through verbatim.
        const raw = sasErr.message || '';
        const isNetwork = /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|socket hang up|certificate|not configured/i.test(raw);
        await pool.query(
          `UPDATE insurance_registrations SET sas_status = 'error', error_detail = $1, updated_at = NOW() WHERE id = $2`,
          [raw, registrationId]
        );
        return res.status(502).json({
          error: 'Insurance activation failed',
          detail: isNetwork
            ? 'We could not reach the insurance provider. Your details look fine — this is on our side. Please try again in a few minutes.'
            : raw,
          retryable: isNetwork,
          // Keep the underlying message for support without showing it to members.
          diagnostic: raw,
        });
      }
    } catch (err) {
      console.error('[PRODUCTS] insurance activation error:', err);
      return res.status(500).json({ error: 'Internal error', detail: err.message });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/:productId/insurance
  // ══════════════════════════════════════════════════════════════
  const insuranceGetMatch = fullPath.match(/^([^/]+)\/insurance$/);
  if (insuranceGetMatch && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const productId = insuranceGetMatch[1];

    try {
      const db = await getDB();
      if (!db) return res.json({ success: true, data: null });
      await db.initDB();
      const pool = db.getPool();

      const result = await pool.query(
        `SELECT id, sas_status AS status, sas_transaction_id AS "transactionId", sas_certificate_id AS "certificateId",
                customer_data, device_data, products_data, error_detail, created_at, updated_at
         FROM insurance_registrations
         WHERE user_id = $1 AND product_id = $2
         ORDER BY created_at DESC LIMIT 1`,
        [decoded.userId, productId]
      );

      return res.json({ success: true, data: result.rows[0] || null });
    } catch (err) {
      console.error('[PRODUCTS] insurance fetch error:', err);
      return res.status(500).json({ error: 'Internal error' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/makes
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'makes' && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    try {
      const makes = await fetchSasMakes();
      return res.json({ success: true, data: makes });
    } catch (err) {
      console.error('[PRODUCTS] fetchSasMakes error:', err);
      return res.status(500).json({ error: 'Failed to fetch makes' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim — claim RWAs (batch store)
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claim' && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r3', 10, 60000)) return;

    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { claims } = body;

      if (!Array.isArray(claims) || claims.length === 0) {
        return res.status(400).json({ error: 'No claims provided' });
      }

      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const results = [];
      for (const claim of claims) {
        const claimId = genId();
        try {
          await pool.query(
            `INSERT INTO product_claims (id, user_id, product_id, claimed_at)
             VALUES ($1, $2, $3, NOW())
             ON CONFLICT (user_id, product_id) DO NOTHING`,
            [claimId, decoded.userId, sanitizeString(claim.productId || '')]
          );
          results.push({ productId: claim.productId, success: true });
        } catch (claimErr) {
          results.push({ productId: claim.productId, success: false, error: claimErr.message });
        }
      }

      return res.json({ success: true, results });
    } catch (err) {
      console.error('[PRODUCTS] claim error:', err);
      return res.status(500).json({ error: 'Failed to process claims' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/catalog
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'catalog' && req.method === 'GET') {
    try {
      const rwaMap = await getZaiRwaMap();
      const currencyMap = await getCurrencyMap();
      const catalog = [];

      for (const [addr, rwa] of rwaMap) {
        catalog.push({
          id: rwa.id,
          name: rwa.name || 'ZAI Product',
          contractAddress: addr,
          description: rwa.description || '',
          image: rwa.image || rwa.data?.image?.value || '',
          price: formatPrice(rwa.data?.price?.value || ''),
          currency: resolveCurrency(rwa.currencyId || rwa.data?.currency?.value || '', currencyMap),
        });
      }

      return res.json({ success: true, data: catalog });
    } catch (err) {
      console.error('[PRODUCTS] catalog error:', err);
      return res.status(500).json({ error: 'Failed to fetch catalog' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // ══════════════════════════════════════════════════════════════
  // POST /api/products/ensure-experience-card
  // ══════════════════════════════════════════════════════════════
  // Club membership is no longer gated: every registered user is entitled to
  // an Experience Club Card with no application and no proof of purchase.
  //
  // This is deliberately NOT wired into the login handler. Minting is an
  // external call to the RWA service that can be slow or down, and login is
  // the critical auth path — a failure there must never block sign-in. As a
  // separate idempotent endpoint the grant is instead safely retryable: the
  // client can call it after login and on every dashboard load.
  //
  // Idempotency comes from the experience_card_grants PRIMARY KEY on
  // user_id, not from a read-then-write check, so two concurrent calls
  // cannot both queue a mint.
  if (fullPath === 'ensure-experience-card' && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
    if (applyRateLimit(req, res, 'products:ensure-card', 10, 60000)) return;

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      // Claim the grant slot first. If the row already exists this user has
      // been granted a card before and there is nothing to do.
      const claimed = await pool.query(
        `INSERT INTO experience_card_grants (user_id) VALUES ($1)
         ON CONFLICT (user_id) DO NOTHING
         RETURNING user_id`,
        [decoded.userId]
      );
      if (claimed.rows.length === 0) {
        const existing = await pool.query(
          'SELECT rwa_id, mint_queued, error_detail FROM experience_card_grants WHERE user_id = $1',
          [decoded.userId]
        );
        return res.json({
          success: true,
          alreadyGranted: true,
          data: existing.rows[0] || null,
        });
      }

      // Resolve the member's wallet.
      let wallet = decoded.wallet;
      if (!wallet) {
        const w = await pool.query('SELECT wallet FROM user_profiles WHERE user_id = $1', [decoded.userId]);
        wallet = w.rows[0]?.wallet;
      }

      // Locate the Experience Card RWA in the zai catalogue.
      let cardRwaId = null;
      try {
        const rwaMap = await getZaiRwaMap();
        for (const [, rwa] of rwaMap) {
          if (isExperienceCardName(rwa.name)) { cardRwaId = rwa.id; break; }
        }
      } catch (lookupErr) {
        console.error('[ensure-card] RWA lookup failed:', lookupErr.message);
      }

      if (!wallet || !cardRwaId) {
        const detail = !wallet ? 'No wallet on file for this user' : 'Experience Card RWA not found in catalogue';
        // Release the slot so a later call can retry rather than the user
        // being permanently marked granted with nothing minted.
        await pool.query('DELETE FROM experience_card_grants WHERE user_id = $1', [decoded.userId]);
        return res.status(409).json({ success: false, error: 'Cannot grant card yet', detail });
      }

      let queued = false;
      let errorDetail = null;
      try {
        // async: true — the blockchain tx outlives this function; wt-rwa
        // settles it via /mint-webhook, same as the claim-validate path.
        const { status, data } = await apiFetch(RWA_BASE, `/rwa/${cardRwaId}/mint`, {
          method: 'POST',
          body: JSON.stringify({ wallet, address: wallet, async: true }),
        });
        queued = status >= 200 && status < 300 && data?.success !== false;
        if (!queued) errorDetail = data?.message || data?.error || `Mint request failed (HTTP ${status})`;

        await logMintAttempt(pool, {
          source: 'auto-grant', userId: decoded.userId, rwaId: cardRwaId,
          productName: 'zai Experience Club Card', requestedWallet: wallet,
          httpStatus: status, ok: queued, errorDetail,
          nftSnapshot: data?.nft || null,
        });
      } catch (mintErr) {
        errorDetail = mintErr.message;
        console.error('[ensure-card] mint failed:', mintErr.message);
      }

      if (!queued) {
        // Failed to queue — free the slot so the next call retries.
        await pool.query('DELETE FROM experience_card_grants WHERE user_id = $1', [decoded.userId]);
        return res.status(502).json({ success: false, error: 'Card mint could not be queued', detail: errorDetail });
      }

      await pool.query(
        `UPDATE experience_card_grants
         SET rwa_id = $2, wallet = $3, mint_queued = true, error_detail = NULL, updated_at = NOW()
         WHERE user_id = $1`,
        [decoded.userId, cardRwaId, wallet]
      );

      return res.json({ success: true, granted: true, data: { rwaId: cardRwaId, wallet, mintQueued: true } });
    } catch (err) {
      console.error('[PRODUCTS] ensure-experience-card error:', err);
      return res.status(500).json({ error: 'Internal error', detail: err.message });
    }
  }

  // GET /api/products/experience-card
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'experience-card' && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
    try {
      const rwaMap = await getZaiRwaMap();
      const currencyMap = await getCurrencyMap();
      let card = null;
      for (const [addr, rwa] of rwaMap) {
        if (isExperienceCardName(rwa.name)) {
          card = {
            id: rwa.id,
            rwaId: rwa.id,
            name: rwa.name || 'zai Experience Club Card',
            contractAddress: addr,
            description: rwa.description || rwa.data?.description?.value || '',
            image: rwa.image || rwa.data?.image?.value || '',
            price: formatPrice(rwa.data?.price?.value || ''),
            currency: resolveCurrency(rwa.currencyId || rwa.data?.currency?.value || '', currencyMap),
          };
          break;
        }
      }
      return res.json({ success: true, data: card });
    } catch (err) {
      console.error('[PRODUCTS] experience-card error:', err);
      return res.status(500).json({ error: 'Failed to fetch Experience Card' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/claimable
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claimable' && req.method === 'GET') {
    // ?all=1 also returns the products switched off in the admin, flagged
    // hidden: the order editor needs them to switch them back on, and the
    // claim review needs them so a claim made before a product was switched
    // off can still be validated. Admins only.
    const wantAll = new URL(req.url, 'http://localhost').searchParams.get('all') === '1';
    if (wantAll) {
      const decoded = authenticate(req);
      if (!decoded) return res.status(401).json({ error: 'Unauthorized' });
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database unavailable' });
      await db.initDB();
      if (!(await db.isAdmin(decoded))) return res.status(403).json({ error: 'Admin access required' });
    }

    try {
      const [rwaMap, currencyMap, order] = await Promise.all([
        getZaiRwaMap(), getCurrencyMap(), getClaimOrder(),
      ]);
      const claimable = [];

      for (const [addr, rwa] of rwaMap) {
        if (isExperienceCardName(rwa.name)) continue;

        claimable.push({
          id: rwa.id,
          rwaId: rwa.id,
          name: rwa.name || 'ZAI Product',
          contractAddress: addr,
          description: rwa.description || '',
          image: rwa.image || rwa.data?.image?.value || '',
          price: formatPrice(rwa.data?.price?.value || ''),
          priceRaw: rwa.data?.price?.value || '',
          currency: resolveCurrency(rwa.currencyId || rwa.data?.currency?.value || '', currencyMap),
          createdAt: rwa.createdAt || '',
          collection: rwa.data?.collection?.value || '',
          sortPosition: order.has(addr) ? order.get(addr).position : null,
          hidden: order.has(addr) ? order.get(addr).hidden : false,
        });
      }

      // The order zai arranged in the admin. Products not placed yet — usually
      // ones added since — go above the arranged ones, newest first, so a new
      // product is visible straight away rather than buried at the bottom.
      // ISO dates sort as strings, and the sort is stable, so products created
      // together keep the API's order.
      claimable.sort((a, b) => {
        const pa = a.sortPosition, pb = b.sortPosition;
        if (pa === null && pb === null) return b.createdAt.localeCompare(a.createdAt);
        if (pa === null) return -1;
        if (pb === null) return 1;
        return pa - pb;
      });

      return res.json({ success: true, data: wantAll ? claimable : claimable.filter(p => !p.hidden) });
    } catch (err) {
      console.error('[PRODUCTS] claimable error:', err);
      return res.status(500).json({ error: 'Failed to fetch claimable products' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/nft/:nftId — poll NFT mint status
  // ══════════════════════════════════════════════════════════════
  const nftStatusMatch = fullPath.match(/^nft\/(.+)$/);
  if (nftStatusMatch && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const nftId = nftStatusMatch[1];

    try {
      const { status, data } = await apiFetch(RWA_BASE, `/nft/${nftId}`);
      return res.status(status).json(data || { error: 'Not found' });
    } catch (err) {
      console.error('[PRODUCTS] nft status error:', err);
      return res.status(500).json({ error: 'Failed to check NFT status' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-request — proof-of-purchase submission
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claim-request' && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r5', 5, 60000)) return;

    if (checkBodySize(req, res, 10 * 1024 * 1024)) return;

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const {
        productId,
        productName,
        proofImage,
        proofImageCid,
        preUploadedCid,
        preUploadedKey,
        note,
      } = body;

      if (!proofImage && !proofImageCid && !preUploadedCid) {
        return res.status(400).json({ error: 'Proof of purchase is required' });
      }

      const safeProductName = sanitizeString(productName || '');
      const safeNote = sanitizeString(note || '');

      let userName = (decoded.name || `${decoded.givenName || ''} ${decoded.familyName || ''}`).trim();
      let userEmail = '';
      try {
        const up = await pool.query(
          `SELECT name, given_name, family_name, email FROM user_profiles WHERE user_id = $1`,
          [decoded.userId]
        );
        if (up.rows[0]) {
          userName = userName || up.rows[0].name || `${up.rows[0].given_name || ''} ${up.rows[0].family_name || ''}`.trim();
          userEmail = up.rows[0].email || '';
        }
      } catch { /* best effort */ }

      const claimId = genId();
      let imageCid = proofImageCid || preUploadedCid || '';
      let encryptionKey = preUploadedKey || '';
      let imageUrl = '';

      if (proofImage && !imageCid) {
        const imgBuffer = Buffer.from(proofImage.replace(/^data:image\/\w+;base64,/, ''), 'base64');

        const { encryptedBuffer, keyHex } = encryptBuffer(imgBuffer);
        encryptionKey = keyHex;

        const PINATA_JWT = process.env.PINATA_JWT;
        if (PINATA_JWT) {
          const formData = new FormData();
          const blob = new Blob([encryptedBuffer], { type: 'application/octet-stream' });
          formData.append('file', blob, `claim-${claimId}.enc`);
          formData.append('pinataMetadata', JSON.stringify({ name: `claim-proof-${claimId}` }));

          const pinRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${PINATA_JWT}` },
            body: formData,
          });

          if (pinRes.ok) {
            const pinData = await pinRes.json();
            imageCid = pinData.IpfsHash;
            imageUrl = publicIpfsUrlFor(imageCid);
          } else {
            console.error('[PRODUCTS] Pinata upload failed:', await pinRes.text());
          }
        }
      } else if (imageCid) {
        imageUrl = publicIpfsUrlFor(imageCid);
      }

      await pool.query(
        `INSERT INTO product_claim_requests
          (id, user_id, user_name, user_email, product_id, product_name, proof_image_cid, proof_image_url, encryption_key, note, wallet, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending', NOW())`,
        [
          claimId,
          decoded.userId,
          sanitizeString(userName || ''),
          sanitizeString(userEmail || ''),
          sanitizeString(productId || ''),
          safeProductName,
          sanitizeString(imageCid),
          sanitizeString(imageUrl),
          encryptionKey,
          safeNote,
          decoded.wallet || '',
        ]
      );

      // Notify user + info@zai.ch
      await notifyClaimReceived(userEmail, userName, safeProductName);

      return res.json({ success: true, claimId, status: 'pending' });
    } catch (err) {
      console.error('[PRODUCTS] claim-request error:', err);
      return res.status(500).json({ error: 'Failed to submit claim request', detail: err.message });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/mint-webhook — called by wt-rwa when a mint settles.
  // Authenticated by a shared secret, not a user session.
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'mint-webhook' && req.method === 'POST') {
    const expected = process.env.MINT_WEBHOOK_SECRET;
    if (!expected) {
      console.error('[MINT-WEBHOOK] MINT_WEBHOOK_SECRET not configured — rejecting');
      return res.status(503).json({ error: 'Webhook not configured' });
    }
    const provided = req.headers['x-webhook-secret'];
    if (provided !== expected) {
      console.warn('[MINT-WEBHOOK] rejected: bad secret');
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const raw = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      // Delivered by the wallet workflow system, which may forward the event
      // payload directly or nest it — accept either, and tolerate the event name
      // arriving as a body field or a header.
      const body = raw.data || raw.payload || raw;
      const event = raw.event || raw.eventName || body.event || body.eventName
        || req.headers['x-event-name'] || null;

      const nftId = body.nftId || body.nft?.id || null;
      const rwaId = body.rwaId || body.rwa?.id || body.nft?.rwaId || null;
      const owner = body.owner || null;
      const txHash = body.txHash || body.nft?.mintedTx || null;
      const mintError = body.error || null;

      // Treat it as a success when the event says so, or when a tx hash proves it.
      const succeeded = event
        ? /rwaMinted|mint\.succeeded/i.test(event) && !/failed/i.test(event)
        : !!txHash && !mintError;

      console.log(`[MINT-WEBHOOK] event=${event || '(none)'} nftId=${nftId} rwaId=${rwaId} tx=${txHash || '-'} succeeded=${succeeded}`);

      if (!nftId) return res.status(400).json({ error: 'nftId is required' });

      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const reqRes = await pool.query(
        `SELECT * FROM product_claim_requests WHERE nft_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [nftId]
      );
      if (reqRes.rows.length === 0) {
        // Not a claim-driven mint (e.g. a store purchase) — acknowledge so the
        // sender does not retry, but there is nothing to finalize.
        console.log(`[MINT-WEBHOOK] no claim request for nftId=${nftId} — ignoring`);
        return res.json({ success: true, matched: false });
      }
      const claimReq = reqRes.rows[0];

      await logMintAttempt(pool, {
        source: 'mint-webhook',
        userId: claimReq.user_id,
        rwaId: rwaId || claimReq.product_id,
        productName: claimReq.product_name,
        requestedWallet: owner,
        httpStatus: null,
        ok: succeeded,
        errorDetail: mintError || null,
        nftSnapshot: body,
      });

      if (succeeded) {
        await pool.query(
          `UPDATE product_claim_requests SET mint_tx = $1, updated_at = NOW() WHERE id = $2`,
          [txHash || null, claimReq.id]
        );
        const finalized = await finalizeValidatedClaim(
          pool, claimReq, rwaId || claimReq.product_id, null
        );
        return res.json({ success: true, matched: true, finalized });
      }

      // Mint failed — return the request to 'pending' so an admin can retry.
      await pool.query(
        `UPDATE product_claim_requests
         SET status = 'pending', admin_note = $1, updated_at = NOW()
         WHERE id = $2 AND status = 'minting'`,
        [`Mint failed: ${mintError || 'unknown error'}`, claimReq.id]
      );
      return res.json({ success: true, matched: true, finalized: false });
    } catch (err) {
      console.error('[MINT-WEBHOOK] error:', err);
      return res.status(500).json({ error: 'Webhook processing failed', detail: err.message });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-requests/reconcile-minting — safety net for
  // dropped webhooks. Re-checks every request stuck in 'minting' against the
  // RWA service and finalizes or releases it. Idempotent; safe to run often.
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claim-requests/reconcile-minting' && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const db = await getDB();
    if (!db) return res.status(503).json({ error: 'Database not available' });
    await db.initDB();
    const pool = db.getPool();

    const isAdminUser = await db.isAdmin(decoded);
    if (!isAdminUser) return res.status(403).json({ error: 'Admin access required' });

    if (applyRateLimit(req, res, 'products:r12', 10, 60000)) return;

    try {
      const results = await reconcileStuckMinting(pool, { staleSeconds: 20, limit: 25 });
      return res.json({ success: true, checked: results.length, results });
    } catch (err) {
      console.error('[PRODUCTS] reconcile-minting error:', err);
      return res.status(500).json({ error: 'Reconciliation failed', detail: err.message });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/mint-debug/recent — recent mint/claim attempts, for the
  // Ctrl+Shift+D debug popup. Admin only: the rows cover every user and include
  // wallet addresses and raw error text.
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'mint-debug/recent' && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r11', 30, 60000)) return;

    try {
      const db = await getDB();
      if (!db) return res.json({ success: true, data: [] });
      await db.initDB();
      const pool = db.getPool();

      const isAdminUser = await db.isAdmin(decoded);
      if (!isAdminUser) return res.status(403).json({ error: 'Admin access required' });

      const { searchParams } = new URL(req.url, `http://${req.headers.host}`);
      const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10) || 20, 100);

      const result = await pool.query(
        `SELECT id, source, user_id, rwa_id, product_name, requested_wallet,
                http_status, ok, error_detail, nft_snapshot, created_at
         FROM mint_attempts
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      );

      return res.json({ success: true, data: result.rows });
    } catch (err) {
      console.error('[PRODUCTS] mint-debug/recent error:', err);
      return res.status(500).json({ error: 'Failed to fetch mint attempts' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/claim-requests
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claim-requests' && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r6', 30, 60000)) return;

    try {
      const db = await getDB();
      if (!db) return res.json({ success: true, data: [] });
      await db.initDB();
      const pool = db.getPool();

      const { searchParams } = new URL(req.url, `http://${req.headers.host}`);
      const mine = searchParams.get('mine');
      const statusFilter = searchParams.get('status');

      let query;
      let params;

      const isAdminUser = await db.isAdmin(decoded);

      // The clients poll this endpoint, which makes it the natural place to
      // catch up any mint whose completion event never arrived. Scoped to the
      // caller (admins see everything) and capped so it stays cheap.
      await reconcileStuckMinting(pool, {
        userId: isAdminUser && mine !== 'true' ? null : decoded.userId,
      });

      if (mine === 'true' || !isAdminUser) {
        query = `SELECT * FROM product_claim_requests WHERE user_id = $1 ORDER BY created_at DESC`;
        params = [decoded.userId];
      } else {
        query = `SELECT * FROM product_claim_requests ORDER BY created_at DESC`;
        params = [];
      }

      if (statusFilter) {
        if (params.length > 0) {
          query = query.replace('ORDER BY', `AND status = $2 ORDER BY`);
        } else {
          query = query.replace('ORDER BY', `WHERE status = $1 ORDER BY`);
        }
        params.push(sanitizeString(statusFilter));
      }

      const result = await pool.query(query, params);

      const data = result.rows.map(row => {
        const item = {
          id: row.id,
          userId: row.user_id,
          userName: row.user_name || '',
          userEmail: row.user_email || '',
          productId: row.product_id,
          productName: row.product_name,
          note: row.note,
          status: row.status,
          adminNote: row.admin_note,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          // Set once the mint service queued the mint; lets the admin tell a
          // running mint from one that never started.
          nftId: row.nft_id || null,
          proofImageUrl: resolveProofImageUrl(row),
        };

        if (isAdminUser && row.encryption_key) {
          item.encryptionKey = row.encryption_key;
        }

        return item;
      });

      return res.json({ success: true, data });
    } catch (err) {
      console.error('[PRODUCTS] claim-requests error:', err);
      return res.status(500).json({ error: 'Failed to fetch claim requests' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/claim-proof/:claimId — admin fetches decrypted proof
  // ══════════════════════════════════════════════════════════════
  const proofMatch = fullPath.match(/^claim-proof\/(.+)$/);
  if (proofMatch && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const claimId = proofMatch[1];

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const result = await pool.query(
        `SELECT * FROM product_claim_requests WHERE id = $1`,
        [claimId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Claim not found' });
      }

      const claim = result.rows[0];

      const isAdminUser = await db.isAdmin(decoded);
      if (claim.user_id !== decoded.userId && !isAdminUser) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      if (!claim.encryption_key) {
        const url = resolveProofImageUrl(claim);
        if (url) return res.redirect(url);
        return res.status(404).json({ error: 'No proof image available' });
      }

      if (!claim.proof_image_cid && !claim.proof_image_url) {
        return res.status(404).json({ error: 'No proof image available' });
      }

      // Bound the gateway fetch — without this a slow gateway holds the
      // function open until the platform kills it, and the client spinner
      // never resolves. When a cid is available, try the fast dedicated
      // gateway first and fall back to the broadly-reliable public one.
      let imgRes;
      if (claim.proof_image_cid) {
        imgRes = await fetchProofImage(claim.proof_image_cid);
      } else {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
          imgRes = await fetch(claim.proof_image_url, { signal: controller.signal });
          if (!imgRes.ok) imgRes = null;
        } catch (fetchErr) {
          console.error('[PRODUCTS] proof image fetch failed:', fetchErr.message);
          imgRes = null;
        } finally {
          clearTimeout(timeout);
        }
      }

      if (!imgRes) {
        return res.status(502).json({ error: 'Failed to fetch proof image from any gateway' });
      }

      const encryptedBuffer = Buffer.from(await imgRes.arrayBuffer());
      const decryptedBuffer = decryptBuffer(encryptedBuffer, claim.encryption_key);

      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.send(decryptedBuffer);
    } catch (err) {
      console.error('[PRODUCTS] claim-proof error:', err);
      return res.status(500).json({ error: 'Failed to retrieve proof image' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-requests/:id/validate
  // ══════════════════════════════════════════════════════════════
  const validateMatch = fullPath.match(/^claim-requests\/([^/]+)\/validate$/);
  if (validateMatch && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const db = await getDB();
    if (!db) return res.status(503).json({ error: 'Database not available' });
    await db.initDB();
    const pool = db.getPool();

    const isAdminUser = await db.isAdmin(decoded);
    if (!isAdminUser) return res.status(403).json({ error: 'Admin access required' });

    if (applyRateLimit(req, res, 'products:r7', 20, 60000)) return;

    const requestId = validateMatch[1];

    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const adminNote = sanitizeString(body.adminNote || '');

      const claimResult = await pool.query(
        `SELECT * FROM product_claim_requests WHERE id = $1`,
        [requestId]
      );

      if (claimResult.rows.length === 0) {
        return res.status(404).json({ error: 'Claim request not found' });
      }

      const claimReq = claimResult.rows[0];

      if (claimReq.status !== 'pending') {
        return res.status(400).json({ error: `Claim is already ${claimReq.status}` });
      }

      const rwaIdToMint = (body.rwaId && String(body.rwaId).trim()) || claimReq.product_id || '';

      if (rwaIdToMint && rwaIdToMint !== claimReq.product_id) {
        await pool.query(
          `UPDATE product_claim_requests SET product_id = $1 WHERE id = $2 AND status = 'pending'`,
          [rwaIdToMint, requestId]
        );
      }

      let mintResult = null;
      let queued = false;
      let nftId = null;
      // Set once this request has taken the claim out of 'pending' to mint it.
      let claimedForMint = false;
      // The mint service gave no answer (timeout, connection lost): the mint may
      // be running, so the claim must not go back to 'pending'.
      let mintUncertain = false;
      if (rwaIdToMint) {
        try {
          let userWallet = claimReq.wallet;
          if (!userWallet) {
            const userResult = await pool.query(
              `SELECT wallet FROM user_profiles WHERE user_id = $1`,
              [claimReq.user_id]
            );
            userWallet = userResult.rows[0]?.wallet;
          }

          if (userWallet) {
            // Take the claim before minting, atomically: of two validations of
            // the same claim (double click, two admins) only one gets the row,
            // so the NFT can never be minted twice.
            const claimed = await pool.query(
              `UPDATE product_claim_requests SET status = 'minting', updated_at = NOW()
               WHERE id = $1 AND status = 'pending' RETURNING id`,
              [requestId]
            );
            if (claimed.rows.length === 0) {
              return res.status(409).json({ error: 'already_processing' });
            }
            claimedForMint = true;

            // Queue the mint and return immediately. The blockchain tx can take
            // longer than this function is allowed to run, so waiting inline
            // reports failures for mints that actually succeed. wt-rwa calls
            // /mint-webhook when the job settles.
            const { status: mintStatus, data: mintData, networkError } = await apiFetch(
              RWA_BASE,
              `/rwa/${rwaIdToMint}/mint`,
              {
                method: 'POST',
                body: JSON.stringify({ wallet: userWallet, address: userWallet, async: true }),
              }
            );

            const queuedOk = mintStatus >= 200 && mintStatus < 300 && mintData?.success !== false;
            // Only an answer that says the mint service refused rolls the claim
            // back. No answer at all, or a 5xx without a body of the mint
            // service's own saying so (a gateway's empty or HTML page), may mean
            // the request went through.
            const saysRefused = mintData && typeof mintData === 'object'
              && (mintData.success === false || typeof mintData.error === 'string' || typeof mintData.message === 'string');
            mintUncertain = !queuedOk && (!!networkError || (mintStatus >= 500 && !saysRefused));
            nftId = mintData?.nft?.id || null;
            mintResult = {
              success: queuedOk,
              status: mintStatus,
              data: mintData,
              error: queuedOk
                ? undefined
                : mintUncertain
                  ? 'Mint service did not answer; the mint may still be running'
                  : (mintData?.message || mintData?.error || `Mint request failed (HTTP ${mintStatus})`),
              ...(mintUncertain ? { uncertain: true } : {}),
            };

            await logMintAttempt(pool, {
              source: 'claim-validate',
              userId: claimReq.user_id,
              rwaId: rwaIdToMint,
              productName: claimReq.product_name,
              requestedWallet: userWallet,
              httpStatus: mintStatus,
              ok: queuedOk,
              errorDetail: mintResult.error,
              nftSnapshot: mintData?.nft || null,
            });

            queued = queuedOk;
          } else {
            mintResult = { success: false, error: 'No wallet on file for this user' };
          }
        } catch (mintErr) {
          console.error('[PRODUCTS] Auto-mint after validation failed:', mintErr.message);
          mintResult = { success: false, error: mintErr.message };
          // Once the claim was taken the mint may have been sent: do not release it.
          if (claimedForMint) {
            mintUncertain = true;
            mintResult.uncertain = true;
          }
        }
      } else {
        mintResult = { success: false, error: 'No product selected to mint' };
      }

      if (queued) {
        // Park the request in 'minting'. finalizeValidatedClaim() runs when the
        // webhook confirms the mint — that is what awards points and emails.
        const parked = await pool.query(
          `UPDATE product_claim_requests
           SET status = 'minting', admin_note = $1, nft_id = $2, updated_at = NOW()
           WHERE id = $3 AND status = 'minting'`,
          [adminNote, nftId, requestId]
        );
        if (parked.rowCount === 0) {
          // Rejected (or otherwise changed) while the mint call was in flight:
          // never put it back, the member has been told. The mint is queued anyway.
          console.error(
            `[claims] ALERT: mint queued for claim ${requestId} (nft ${nftId || '-'}, rwa ${rwaIdToMint}) ` +
            'but the claim changed meanwhile (e.g. rejected) — needs a person'
          );
          return res.status(409).json({ error: 'claim_changed' });
        }
      } else if (mintUncertain) {
        // Unknown outcome: the claim stays 'minting' so nobody mints it again;
        // an admin checks it (and rejects it if the mint never happened).
        await pool.query(
          `UPDATE product_claim_requests
           SET admin_note = $1, updated_at = NOW()
           WHERE id = $2`,
          [adminNote, requestId]
        );
        return res.status(202).json({
          success: true,
          status: 'minting',
          queued: false,
          nftId,
          mintResult,
        });
      } else if (claimedForMint) {
        // The mint service refused: give the claim back so it can be retried.
        await pool.query(
          `UPDATE product_claim_requests
           SET status = 'pending', admin_note = $1, updated_at = NOW()
           WHERE id = $2 AND status = 'minting'`,
          [adminNote, requestId]
        );
      } else {
        await pool.query(
          `UPDATE product_claim_requests
           SET admin_note = $1, updated_at = NOW()
           WHERE id = $2`,
          [adminNote, requestId]
        );
      }

      return res.json({
        success: true,
        status: queued ? 'minting' : 'pending',
        queued,
        nftId,
        mintResult,
      });
    } catch (err) {
      console.error('[PRODUCTS] validate error:', err);
      return res.status(500).json({ error: 'Failed to validate claim request' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-requests/:id/reject
  // ══════════════════════════════════════════════════════════════
  const rejectMatch = fullPath.match(/^claim-requests\/([^/]+)\/reject$/);
  if (rejectMatch && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const db = await getDB();
    if (!db) return res.status(503).json({ error: 'Database not available' });
    await db.initDB();
    const pool = db.getPool();

    const isAdminUser = await db.isAdmin(decoded);
    if (!isAdminUser) return res.status(403).json({ error: 'Admin access required' });

    if (applyRateLimit(req, res, 'products:r8', 20, 60000)) return;

    const requestId = rejectMatch[1];

    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const adminNote = sanitizeString(body.adminNote || body.reason || '');

      const result = await pool.query(
        `SELECT status, nft_id, user_email, user_name, product_name FROM product_claim_requests WHERE id = $1`,
        [requestId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Claim request not found' });
      }

      if (result.rows[0].status === 'rejected') {
        return res.status(400).json({ error: 'Claim is already rejected' });
      }

      // A queued mint (it has an NFT id) settles through the webhook, which would
      // turn a rejection into a validation if the mint lands. Wait for it.
      if (result.rows[0].status === 'minting' && result.rows[0].nft_id) {
        return res.status(409).json({ error: 'mint_in_progress' });
      }

      const updated = await pool.query(
        `UPDATE product_claim_requests
         SET status = 'rejected', admin_note = $1, updated_at = NOW()
         WHERE id = $2 AND NOT (status = 'minting' AND nft_id IS NOT NULL)`,
        [adminNote, requestId]
      );
      // The mint was queued between the read and the update.
      if (updated.rowCount === 0) {
        return res.status(409).json({ error: 'mint_in_progress' });
      }

      // Notify user + info@zai.ch
      const row = result.rows[0];
      await notifyClaimRejected(row.user_email, row.user_name, row.product_name, adminNote);

      return res.json({ success: true, status: 'rejected' });
    } catch (err) {
      console.error('[PRODUCTS] reject error:', err);
      return res.status(500).json({ error: 'Failed to reject claim request' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // PUT /api/products/admin/claimable-order
  //     { order: [contractAddress, ...], hidden: [contractAddress, ...] }
  // Saves the claim picker's order as arranged by drag and drop, and which
  // products are switched off. The whole list is replaced, so the admin always
  // sends every product in its new place.
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'admin/claimable-order' && req.method === 'PUT') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const db = await getDB();
    if (!db) return res.status(503).json({ error: 'Database unavailable' });
    await db.initDB();
    if (!(await db.isAdmin(decoded))) return res.status(403).json({ error: 'Admin access required' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const raw = Array.isArray(body.order) ? body.order : null;
    if (!raw || raw.length > 1000 || !raw.every(a => typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a))) {
      return res.status(400).json({ error: 'order must be a list of contract addresses' });
    }
    const order = [...new Set(raw.map(a => a.toLowerCase()))];
    const rawHidden = body.hidden === undefined ? [] : body.hidden;
    if (!Array.isArray(rawHidden) || !rawHidden.every(a => typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a))) {
      return res.status(400).json({ error: 'hidden must be a list of contract addresses' });
    }
    const hidden = rawHidden.map(a => a.toLowerCase());

    const client = await db.getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM product_sort_order');
      await client.query(
        `INSERT INTO product_sort_order (contract_address, position, hidden)
         SELECT addr, ord::int, addr = ANY($2::text[])
           FROM unnest($1::text[]) WITH ORDINALITY AS t(addr, ord)`,
        [order, hidden]
      );
      await client.query('COMMIT');
      return res.json({ success: true, count: order.length, hidden: hidden.filter(a => order.includes(a)).length });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[PRODUCTS] save claim order error:', err);
      return res.status(500).json({ error: 'Failed to save the product order' });
    } finally {
      client.release();
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/admin/pending-count
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'admin/pending-count' && req.method === 'GET') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    const db = await getDB();
    if (!db) return res.json({ success: true, count: 0 });
    await db.initDB();
    const pool = db.getPool();

    const isAdminUser = await db.isAdmin(decoded);
    if (!isAdminUser) return res.status(403).json({ error: 'Admin access required' });

    try {
      const result = await pool.query(
        `SELECT COUNT(*) as count FROM product_claim_requests WHERE status = 'pending'`
      );
      return res.json({ success: true, count: parseInt(result.rows[0].count, 10) });
    } catch (err) {
      console.error('[PRODUCTS] pending-count error:', err);
      return res.status(500).json({ error: 'Failed to get pending count' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-upload/create-token
  // ══════════════════════════════════════════════════════════════
  if (fullPath === 'claim-upload/create-token' && req.method === 'POST') {
    const decoded = authenticate(req);
    if (!decoded) return res.status(401).json({ error: 'Unauthorized' });

    if (applyRateLimit(req, res, 'products:r9', 10, 60000)) return;

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const token = crypto.randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await pool.query(
        `CREATE TABLE IF NOT EXISTS upload_tokens (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          status TEXT DEFAULT 'pending',
          proof_image_cid TEXT,
          encryption_key TEXT,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )`
      );

      await pool.query(`
        ALTER TABLE upload_tokens ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
        ALTER TABLE upload_tokens ADD COLUMN IF NOT EXISTS proof_image_cid TEXT;
        ALTER TABLE upload_tokens ADD COLUMN IF NOT EXISTS encryption_key TEXT;
      `);

      await pool.query(
        `INSERT INTO upload_tokens (token, user_id, expires_at) VALUES ($1, $2, $3)`,
        [token, decoded.userId, expiresAt]
      );

      const baseUrl = `https://${req.headers.host}`;

      return res.json({
        success: true,
        token,
        uploadUrl: `${baseUrl}/api/products/claim-upload/${token}`,
        pageUrl: `${baseUrl}/api/products/claim-upload/${token}/page`,
        expiresAt: expiresAt.toISOString(),
      });
    } catch (err) {
      console.error('[PRODUCTS] create-token error:', err);
      return res.status(500).json({ error: 'Failed to create upload token' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/claim-upload/:token/status
  // ══════════════════════════════════════════════════════════════
  const uploadStatusMatch = fullPath.match(/^claim-upload\/([^/]+)\/status$/);
  if (uploadStatusMatch && req.method === 'GET') {
    const token = uploadStatusMatch[1];

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const result = await pool.query(
        `SELECT status, proof_image_cid, encryption_key, expires_at FROM upload_tokens WHERE token = $1`,
        [token]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Token not found' });
      }

      const row = result.rows[0];

      if (new Date(row.expires_at) < new Date()) {
        return res.status(410).json({ error: 'Token expired' });
      }

      return res.json({
        success: true,
        status: row.status,
        proofImageCid: row.proof_image_cid || null,
        encryptionKey: row.encryption_key || null,
      });
    } catch (err) {
      console.error('[PRODUCTS] upload-status error:', err);
      return res.status(500).json({ error: 'Internal error' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // POST /api/products/claim-upload/:token — phone uploads encrypted image
  // ══════════════════════════════════════════════════════════════
  const uploadMatch = fullPath.match(/^claim-upload\/([^/]+)$/);
  if (uploadMatch && req.method === 'POST') {
    const token = uploadMatch[1];

    if (applyRateLimit(req, res, 'products:r10', 5, 60000)) return;

    if (checkBodySize(req, res, 10 * 1024 * 1024)) return;

    try {
      const db = await getDB();
      if (!db) return res.status(503).json({ error: 'Database not available' });
      await db.initDB();
      const pool = db.getPool();

      const tokenResult = await pool.query(
        `SELECT * FROM upload_tokens WHERE token = $1`,
        [token]
      );

      if (tokenResult.rows.length === 0) {
        return res.status(404).json({ error: 'Token not found' });
      }

      const tokenRow = tokenResult.rows[0];

      if (new Date(tokenRow.expires_at) < new Date()) {
        return res.status(410).json({ error: 'Token expired' });
      }

      if (tokenRow.status === 'completed') {
        return res.status(409).json({ error: 'Image already uploaded' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { image } = body;

      if (!image) return res.status(400).json({ error: 'image is required' });

      const imgBuffer = Buffer.from(image.replace(/^data:image\/\w+;base64,/, ''), 'base64');
      const { encryptedBuffer, keyHex } = encryptBuffer(imgBuffer);

      let cid = '';
      const PINATA_JWT = process.env.PINATA_JWT;

      if (PINATA_JWT) {
        const formData = new FormData();
        const blob = new Blob([encryptedBuffer], { type: 'application/octet-stream' });
        formData.append('file', blob, `upload-${token}.enc`);
        formData.append('pinataMetadata', JSON.stringify({ name: `claim-upload-${token}` }));

        const pinRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${PINATA_JWT}` },
          body: formData,
        });

        if (pinRes.ok) {
          const pinData = await pinRes.json();
          cid = pinData.IpfsHash;
        } else {
          console.error('[PRODUCTS] Pinata upload failed:', await pinRes.text());
          return res.status(502).json({ error: 'Image upload to IPFS failed' });
        }
      } else {
        return res.status(503).json({ error: 'IPFS upload not configured' });
      }

      await pool.query(
        `UPDATE upload_tokens
         SET status = 'completed', proof_image_cid = $1, encryption_key = $2
         WHERE token = $3`,
        [cid, keyHex, token]
      );

      return res.json({ success: true, cid });
    } catch (err) {
      console.error('[PRODUCTS] claim-upload error:', err);
      return res.status(500).json({ error: 'Failed to upload image' });
    }
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/claim-upload/:token/page — self-contained camera UI
  // ══════════════════════════════════════════════════════════════
  const uploadPageMatch = fullPath.match(/^claim-upload\/([^/]+)\/page$/);
  if (uploadPageMatch && req.method === 'GET') {
    const token = uploadPageMatch[1];

    try {
      const db = await getDB();
      if (db) {
        await db.initDB();
        const pool = db.getPool();
        const result = await pool.query(
          `SELECT expires_at, status FROM upload_tokens WHERE token = $1`,
          [token]
        );

        if (result.rows.length === 0) {
          res.setHeader('Content-Type', 'text/html');
          return res.status(404).send('<html><body><h1>Link expired or invalid</h1></body></html>');
        }

        if (new Date(result.rows[0].expires_at) < new Date()) {
          res.setHeader('Content-Type', 'text/html');
          return res.status(410).send('<html><body><h1>This upload link has expired</h1></body></html>');
        }

        if (result.rows[0].status === 'completed') {
          res.setHeader('Content-Type', 'text/html');
          return res.status(200).send('<html><body><h1>Image already uploaded</h1><p>You can close this page.</p></body></html>');
        }
      }
    } catch (err) {
      console.error('[PRODUCTS] upload-page token check failed:', err.message);
    }

    const uploadUrl = `https://${req.headers.host}/api/products/claim-upload/${token}`;

    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>ZAI – Upload Proof of Purchase</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #f5f4f0; color: #0a0a0a;
          display: flex; flex-direction: column; align-items: center;
          min-height: 100vh; padding: 32px 16px;
        }

        .logo {
          margin-bottom: 24px;
        }

        h1 {
          font-size: 18px; font-weight: 600; letter-spacing: 0.12em;
          text-transform: uppercase; margin-bottom: 6px; color: #0a0a0a;
        }
        p {
          font-size: 13px; color: #6a6a6a; margin-bottom: 24px;
          text-align: center; line-height: 1.5; max-width: 300px;
        }

        .preview {
          max-width: 100%; max-height: 280px; border-radius: 8px;
          margin-bottom: 20px; display: none;
          border: 1px solid #e0ddd6;
        }

        input[type=file] { display: none; }

        .btn-row {
          display: flex; gap: 12px; width: 100%; max-width: 340px;
          margin-bottom: 16px;
        }

        .pick-btn {
          flex: 1; display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          padding: 22px 12px; border: 2px dashed #e0ddd6; border-radius: 8px;
          background: #fff; cursor: pointer; transition: border-color 0.2s;
          text-decoration: none;
        }
        .pick-btn:hover, .pick-btn:active { border-color: #0a0a0a; }

        .pick-btn .icon { margin-bottom: 8px; }
        .pick-btn .label {
          font-size: 12px; font-weight: 600; color: #0a0a0a;
          letter-spacing: 0.04em;
        }
        .pick-btn .sub {
          font-size: 10px; color: #6a6a6a; margin-top: 2px;
        }

        .btn {
          display: inline-block; padding: 14px 32px; border-radius: 4px;
          font-size: 11px; font-weight: 600; border: none; cursor: pointer;
          letter-spacing: 0.15em; text-transform: uppercase;
          font-family: inherit; transition: background 0.2s;
        }
        .btn-primary { background: #0a0a0a; color: #f5f4f0; }
        .btn-primary:hover { background: #2e2e2e; }
        .btn-primary:disabled { background: #ccc; color: #999; cursor: not-allowed; }

        .btn-outline {
          background: transparent; color: #0a0a0a;
          border: 1px solid #e0ddd6; font-size: 11px;
          padding: 10px 20px; border-radius: 4px; cursor: pointer;
          letter-spacing: 0.1em; text-transform: uppercase;
          font-weight: 500; font-family: inherit; transition: all 0.2s;
        }
        .btn-outline:hover { border-color: #0a0a0a; }

        #uploadBtn { display: none; margin-top: 4px; }

        .status { margin-top: 20px; font-size: 13px; color: #6a6a6a; text-align: center; }
        .success { color: #0a0a0a; font-size: 15px; font-weight: 600; }
        .error { color: #7A222E; }

        .divider {
          width: 40px; height: 1px; background: #e0ddd6; margin: 0 0 24px;
        }
      </style>
    </head>
    <body>

      <!-- ZAI Mark -->
      <div class="logo">
        <svg width="36" height="36" viewBox="0 0 35 35" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M24.4032 15.5546C24.4032 14.215 25.4329 13.1253 26.7025 13.1253H32.6908C33.9604 13.1253 34.9901 14.215 34.9901 15.5546V19.4435C34.9901 20.7831 33.9604 21.8728 32.6908 21.8728H26.7025C25.4329 21.8728 24.4032 20.7831 24.4032 19.4435V15.5546ZM12.6665 2.29837C12.6665 1.02873 13.6962 -0.000976562 14.9658 -0.000976562H20.0344C21.304 -0.000976562 22.3337 1.02873 22.3337 2.29837V32.6897C22.3337 33.9593 21.304 34.989 20.0344 34.989H14.9658C13.6962 34.989 12.6665 33.9593 12.6665 32.6897V2.29837ZM0.00012207 21.8728L3.00926 16.3144C3.28918 15.8045 3.09924 15.3946 2.58938 15.3946H0.00012207C0.0201164 14.135 1.03983 13.1253 2.29947 13.1253H10.5871V13.1553L7.54797 18.7537C7.26805 19.2635 7.45799 19.6734 7.96785 19.6734H10.5871C10.5271 20.8931 9.5274 21.8728 8.28776 21.8728H0.00012207Z" fill="#0a0a0a"/>
        </svg>
      </div>

      <h1>Upload Proof</h1>
      <p>Take or select a photo of your proof of purchase to claim your product.</p>
      <div class="divider"></div>

      <img id="preview" class="preview" />

      <div class="btn-row" id="buttons">
        <!-- Camera button -->
        <label class="pick-btn" id="cameraLabel">
          <span class="icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2v11z" stroke="#0a0a0a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="12" cy="13" r="4" stroke="#0a0a0a" stroke-width="1.5"/>
            </svg>
          </span>
          <span class="label">Take Photo</span>
          <span class="sub">Open camera</span>
          <input type="file" id="cameraInput" accept="image/*" capture="environment" />
        </label>

        <!-- Gallery button -->
        <label class="pick-btn">
          <span class="icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="#0a0a0a" stroke-width="1.5"/>
              <circle cx="8.5" cy="8.5" r="1.5" fill="#0a0a0a"/>
              <polyline points="21 15 16 10 5 21" stroke="#0a0a0a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <span class="label">Gallery</span>
          <span class="sub">Choose image</span>
          <input type="file" id="galleryInput" accept="image/*" />
        </label>
      </div>

      <button id="uploadBtn" class="btn btn-primary">Submit Proof</button>
      <button id="retakeBtn" class="btn-outline" style="display:none; margin-top:8px;">Choose Another</button>
      <div id="status" class="status"></div>

      <script>
        const uploadUrl = "${uploadUrl}";
        let selectedFile = null;

        function handleFile(e) {
          const file = e.target.files[0];
          if (!file) return;
          selectedFile = file;
          const reader = new FileReader();
          reader.onload = (ev) => {
            document.getElementById('preview').src = ev.target.result;
            document.getElementById('preview').style.display = 'block';
            document.getElementById('buttons').style.display = 'none';
            document.getElementById('uploadBtn').style.display = 'inline-block';
            document.getElementById('retakeBtn').style.display = 'inline-block';
          };
          reader.readAsDataURL(file);
        }

        document.getElementById('cameraInput').addEventListener('change', handleFile);
        document.getElementById('galleryInput').addEventListener('change', handleFile);

        document.getElementById('retakeBtn').addEventListener('click', () => {
          selectedFile = null;
          document.getElementById('preview').style.display = 'none';
          document.getElementById('preview').src = '';
          document.getElementById('buttons').style.display = 'flex';
          document.getElementById('uploadBtn').style.display = 'none';
          document.getElementById('retakeBtn').style.display = 'none';
          document.getElementById('status').textContent = '';
          document.getElementById('cameraInput').value = '';
          document.getElementById('galleryInput').value = '';
        });

        document.getElementById('uploadBtn').addEventListener('click', async () => {
          if (!selectedFile) return;
          const btn = document.getElementById('uploadBtn');
          const status = document.getElementById('status');
          btn.disabled = true;
          btn.textContent = 'UPLOADING...';
          status.textContent = '';

          try {
            const reader = new FileReader();
            reader.onload = async (ev) => {
              try {
                const res = await fetch(uploadUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ image: ev.target.result }),
                });
                const data = await res.json();
                if (data.success) {
                  document.getElementById('buttons').style.display = 'none';
                  btn.style.display = 'none';
                  document.getElementById('retakeBtn').style.display = 'none';
                  status.innerHTML = \`
                    <div style="margin-top: 8px;">
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="margin-bottom: 8px;">
                        <circle cx="12" cy="12" r="10" stroke="#0a0a0a" stroke-width="1.5"/>
                        <polyline points="8 12 11 15 16 9" stroke="#0a0a0a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                      </svg>
                      <div class="success">Uploaded successfully</div>
                      <p style="font-size: 12px; color: #6a6a6a; margin-top: 6px;">You can close this page and return to your dashboard.</p>
                    </div>\`;
                } else {
                  throw new Error(data.error || 'Upload failed');
                }
              } catch (err) {
                status.innerHTML = '<span class="error">' + err.message + '</span>';
                btn.disabled = false;
                btn.textContent = 'SUBMIT PROOF';
              }
            };
            reader.readAsDataURL(selectedFile);
          } catch (err) {
            status.innerHTML = '<span class="error">' + err.message + '</span>';
            btn.disabled = false;
            btn.textContent = 'SUBMIT PROOF';
          }
        });
      </script>
    </body>
    </html>`;

    res.setHeader('Content-Type', 'text/html');
    return res.send(html);
  }

  // ══════════════════════════════════════════════════════════════
  // GET /api/products/:productId — simple product fetch (catch-all)
  // ══════════════════════════════════════════════════════════════
  if (fullPath && req.method === 'GET') {
    return res.json({ success: true, productId: fullPath });
  }

  // ── 404 fallback ──
  return res.status(404).json({ error: 'Not found', path: fullPath, method: req.method });
}
