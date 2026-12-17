import pg from 'pg';

const { Pool } = pg;

let pool;
let dbReady = false;

// Main-site columns added to existing club tables by initDB. They start false
// and turn true only once the column is known to exist (the ALTER succeeded or
// information_schema shows it), so the club's own routes never touch a column
// that is not there.
let mediaMainCols = false;
let eventsMainCol = false;
let mediaClubCol = false;
let eventsClubCols = false;
let shopTables = false;

/** True when media_stories has show_on_main, slug and body. */
export function mediaMainColumns() { return mediaMainCols; }

/** True when media_stories has show_in_club (false = the story is on the main site only). */
export function mediaClubColumn() { return mediaClubCol; }

/** True when events has show_on_main. */
export function eventsMainColumn() { return eventsMainCol; }

/** True when events has the club columns (show_in_club, prices, program, gallery …): club events come from this table. */
export function eventsClubColumns() { return eventsClubCols; }

/** True once initDB created (or found) the shop tables. */
export function shopTablesReady() { return shopTables; }

/** Tests only: simulate a database where the main-site columns or shop tables could not be added. */
export function setSchemaFlagsForTests({ media, events, shop } = {}) {
  if (shop !== undefined) shopTables = shop;
  if (media !== undefined) { mediaMainCols = media; mediaClubCol = media; }
  if (events !== undefined) { eventsMainCol = events; eventsClubCols = events; }
}

/**
 * ALTER on a busy club table: give up after 3 s instead of queueing behind a
 * long transaction (and making every later query on the table queue behind
 * us). Rolls back and rethrows on any error.
 */
async function alterWithLockTimeout(client, sql) {
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout = '3s'");
    await client.query(sql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}

async function columnsExist(db, table, columns) {
  try {
    const r = await db.query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = $1 AND column_name = ANY($2::text[])`,
      [table, columns]);
    return r.rowCount === columns.length;
  } catch {
    return false;
  }
}

// ── Contract addresses ──
export const ZAI_PRODUCTS_CONTRACT = '0xedd1a9446a2c0e50a8287c9527bf2a7498bfbc55';
export const ZAI_EXPERIENCE_CARD_CONTRACT = '0x3ec471e2a68238ee75b395eff068e04b6b5da5d';

export function getPool() {
  if (!pool) {
    const useSSL = process.env.DATABASE_SSL === 'true';
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSSL ? { rejectUnauthorized: false } : false,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export async function isAdmin(decoded) {
  if (!decoded?.userId && !decoded?.wallet) return false;
  try {
    const res = await getPool().query(
      'SELECT role FROM user_roles WHERE user_id = $1 OR LOWER(wallet) = LOWER($2)',
      [decoded.userId || '', decoded.wallet || '']
    );
    const role = res.rows[0]?.role;
    return role === 'owner' || role === 'admin';
  } catch {
    return false;
  }
}

export async function requireAdmin(decoded) {
  const admin = await isAdmin(decoded);
  if (!admin) throw new Error('FORBIDDEN');
  return true;
}

export async function getUserRole(userId, wallet) {
  try {
    const res = await getPool().query(
      'SELECT role FROM user_roles WHERE user_id = $1 OR LOWER(wallet) = LOWER($2)',
      [userId || '', wallet || '']
    );
    return res.rows[0]?.role || 'member';
  } catch {
    return 'member';
  }
}

// Auto-grant admin when a user's email is on the allowlist (the admin_emails
// table or the ZAI_ADMIN_EMAILS env var). Lets you designate admins by email
// before they have ever signed in; the grant happens on their first login.
// Never downgrades an existing owner. Returns true if the user is now admin.
export async function ensureAdminFromEmail(userId, email) {
  const e = (email || '').trim().toLowerCase();
  if (!userId || !e) return false;
  try {
    const envList = (process.env.ZAI_ADMIN_EMAILS || '')
      .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    let allowed = envList.includes(e);
    if (!allowed) {
      const r = await getPool().query(
        'SELECT 1 FROM admin_emails WHERE LOWER(email) = $1 LIMIT 1',
        [e]
      );
      allowed = r.rows.length > 0;
    }
    if (!allowed) return false;
    await getPool().query(
      `INSERT INTO user_roles (user_id, role)
       VALUES ($1, 'admin')
       ON CONFLICT (user_id) DO UPDATE SET role = 'admin', updated_at = NOW()
       WHERE user_roles.role <> 'owner'`,
      [userId]
    );
    return true;
  } catch (err) {
    console.error('[DB] ensureAdminFromEmail failed:', err.message);
    return false;
  }
}

// The schema setup in flight, shared by concurrent callers. A fresh process gets its first
// requests in parallel; two setups at once deadlock in Postgres (40P01) and one request 500s.
// Cleared on failure so the next request retries.
let initRun = null;

export function initDB() {
  if (dbReady) return Promise.resolve();
  if (!initRun) {
    initRun = runInitDB().finally(() => { initRun = null; });
  }
  return initRun;
}

async function runInitDB() {
  const client = await getPool().connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id TEXT PRIMARY KEY,
        wallet TEXT,
        name TEXT DEFAULT '',
        given_name TEXT DEFAULT '',
        family_name TEXT DEFAULT '',
        email TEXT DEFAULT '',
        phone_number TEXT DEFAULT '',
        address TEXT DEFAULT '',
        city TEXT DEFAULT '',
        country TEXT DEFAULT '',
        postal_code TEXT DEFAULT '',
        birthdate TEXT,
        is_public BOOLEAN DEFAULT false,
        image TEXT,
        salutation INT DEFAULT 0,
        language TEXT DEFAULT 'en',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY REFERENCES user_profiles(user_id) ON DELETE CASCADE,
        notifications JSONB DEFAULT '{"eventInvitations":true,"membershipUpdates":true,"productLaunches":false,"partnerOffers":false,"productUpdates":true,"eventReminders":true}',
        privacy JSONB DEFAULT '{"partnerDataSharing":true,"analytics":false,"profileVisibility":true,"communityVisibility":false}',
        card JSONB DEFAULT '{"nfcActive":true,"autoLoginOnTap":true}',
        region JSONB DEFAULT '{"country":"Switzerland","currency":"CHF","language":"English"}',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        cid TEXT NOT NULL,
        url TEXT NOT NULL,
        caption TEXT DEFAULT '',
        author_id TEXT NOT NULL,
        author_name TEXT DEFAULT 'Member',
        tagged_members TEXT[] DEFAULT '{}',
        comment_count INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS photo_comments (
        id TEXT PRIMARY KEY,
        photo_id TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT DEFAULT 'Member',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT DEFAULT 'Member',
        recipient_id TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        tag TEXT DEFAULT 'community',
        location TEXT DEFAULT '',
        date TIMESTAMPTZ NOT NULL,
        description TEXT DEFAULT '',
        image_url TEXT,
        tier TEXT DEFAULT 'all',
        max_attendees INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS event_registrations (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        registered_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(event_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS insurance_registrations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        sas_transaction_id INT,
        sas_certificate_id INT,
        sas_status TEXT DEFAULT 'pending',
        customer_data JSONB,
        device_data JSONB,
        products_data JSONB,
        error_detail TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS product_claims (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        wallet TEXT,
        product_name TEXT DEFAULT '',
        claimed_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, product_id)
      );

      CREATE TABLE IF NOT EXISTS blocked_members (
        user_id TEXT PRIMARY KEY,
        blocked_by TEXT NOT NULL,
        reason TEXT DEFAULT '',
        blocked_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS user_roles (
        user_id TEXT PRIMARY KEY,
        role TEXT NOT NULL DEFAULT 'member',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS admin_emails (
        email TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS mint_attempts (
        id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        user_id TEXT,
        rwa_id TEXT,
        product_name TEXT DEFAULT '',
        requested_wallet TEXT,
        http_status INT,
        ok BOOLEAN NOT NULL DEFAULT false,
        error_detail TEXT,
        nft_snapshot JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_mint_attempts_created ON mint_attempts(created_at DESC);

      CREATE TABLE IF NOT EXISTS product_claim_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT DEFAULT '',
        user_email TEXT DEFAULT '',
        rwa_id TEXT,
        product_name TEXT DEFAULT '',
        proof_image_url TEXT NOT NULL,
        proof_image_cid TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT DEFAULT '',
        reviewed_by TEXT,
        reviewed_at TIMESTAMPTZ,
        nft_id TEXT,
        mint_tx TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_photo_comments_photo ON photo_comments(photo_id);
      CREATE INDEX IF NOT EXISTS idx_photos_created ON photos(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_chat_created ON chat_messages(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_chat_dm ON chat_messages(author_id, recipient_id);
      CREATE INDEX IF NOT EXISTS idx_events_date ON events(date DESC);
      CREATE INDEX IF NOT EXISTS idx_event_regs_event ON event_registrations(event_id);
      CREATE INDEX IF NOT EXISTS idx_event_regs_user ON event_registrations(user_id);
      CREATE INDEX IF NOT EXISTS idx_insurance_user ON insurance_registrations(user_id);
      CREATE INDEX IF NOT EXISTS idx_insurance_product ON insurance_registrations(product_id);
      CREATE INDEX IF NOT EXISTS idx_claims_user ON product_claims(user_id);
      CREATE INDEX IF NOT EXISTS idx_claims_product ON product_claims(product_id);
      CREATE INDEX IF NOT EXISTS idx_claim_requests_user ON product_claim_requests(user_id);
      CREATE INDEX IF NOT EXISTS idx_claim_requests_status ON product_claim_requests(status);
    `);

    await client.query(`
      ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS salutation INT DEFAULT 0;

      -- One-time welcome-gift modal shown to new members on the dashboard.
      -- Stored on the account rather than localStorage so it does not
      -- reappear after a cache clear, in incognito, or on another device.
      ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS welcome_gift_seen BOOLEAN DEFAULT false;
      ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en';
      ALTER TABLE product_claim_requests ADD COLUMN IF NOT EXISTS product_id TEXT;
      ALTER TABLE product_claim_requests ADD COLUMN IF NOT EXISTS encryption_key TEXT DEFAULT '';
      ALTER TABLE product_claim_requests ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '';
      ALTER TABLE product_claim_requests ADD COLUMN IF NOT EXISTS wallet TEXT DEFAULT '';
      ALTER TABLE product_claim_requests ALTER COLUMN proof_image_url DROP NOT NULL;
    `);

    // ══════════════════════════════════════════════════════════
    // REWARDS, DEALS, COLLECTIBLES, MEDIA
    // ══════════════════════════════════════════════════════════

    await client.query(`
      -- ── Points ledger ──
      CREATE TABLE IF NOT EXISTS points_ledger (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        amount INT NOT NULL,
        type TEXT NOT NULL,
        description TEXT DEFAULT '',
        related_id TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_points_user ON points_ledger(user_id);
      CREATE INDEX IF NOT EXISTS idx_points_created ON points_ledger(created_at DESC);

      -- ── Deals (admin-managed) ──
      CREATE TABLE IF NOT EXISTS deals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        category TEXT DEFAULT 'accessories',
        price_chf NUMERIC(10,2) NOT NULL,
        max_points_discount INT DEFAULT 0,
        image_url TEXT DEFAULT '',
        ends_at TIMESTAMPTZ,
        spots_total INT DEFAULT 0,
        spots_left INT DEFAULT 0,
        members_only BOOLEAN DEFAULT true,
        featured BOOLEAN DEFAULT false,
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_deals_active ON deals(active, ends_at);

      -- ── Deal redemptions ──
      CREATE TABLE IF NOT EXISTS deal_redemptions (
        id TEXT PRIMARY KEY,
        deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        points_used INT DEFAULT 0,
        amount_chf NUMERIC(10,2) NOT NULL,
        stripe_session_id TEXT DEFAULT '',
        stripe_payment_intent TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_redemptions_user ON deal_redemptions(user_id);
      CREATE INDEX IF NOT EXISTS idx_redemptions_deal ON deal_redemptions(deal_id);
      CREATE INDEX IF NOT EXISTS idx_redemptions_stripe ON deal_redemptions(stripe_session_id);

      -- Marks a redemption as having been settled with points alone. Recorded
      -- on the redemption itself so a unique index can single these out: a
      -- points reward is once-per-member, whereas a money deal may legitimately
      -- be bought more than once, and an index over (user_id, deal_id) cannot
      -- tell the two apart without this flag.
      ALTER TABLE deal_redemptions ADD COLUMN IF NOT EXISTS points_only BOOLEAN DEFAULT false;

      -- Points-only redemptions. Rather than a parallel table, a deal can be
      -- flagged points_only: it is then bought with points alone and has no
      -- money path at all (price_chf stays 0 and Stripe is never involved).
      -- Reuses the whole existing deals admin/listing pipeline.
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS points_only BOOLEAN DEFAULT false;

      -- Backfill for rows written before the flag existed.
      UPDATE deal_redemptions r SET points_only = true
        FROM deals d
       WHERE d.id = r.deal_id AND d.points_only = true
         AND r.points_only IS DISTINCT FROM true;
      ALTER TABLE deals ADD COLUMN IF NOT EXISTS contract_address TEXT DEFAULT '';

      ALTER TABLE deals ADD COLUMN IF NOT EXISTS points_price INT DEFAULT 0;

      -- One event voucher per member per tier, unlocked by reaching that
      -- tier's point threshold. The code is generated on claim (not up
      -- front) so unclaimed tiers hold no dormant codes. UNIQUE(user,tier)
      -- is what makes claiming idempotent and prevents double-issue.
      -- Auto-granted Experience Club cards. Membership is no longer gated,
      -- so every registered user gets a card without applying or supplying
      -- proof. user_id as PRIMARY KEY is what makes the grant idempotent:
      -- concurrent calls can't double-mint, since the second insert loses.
      CREATE TABLE IF NOT EXISTS experience_card_grants (
        user_id TEXT PRIMARY KEY,
        rwa_id TEXT,
        wallet TEXT,
        mint_queued BOOLEAN DEFAULT false,
        error_detail TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS tier_vouchers (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        tier_key TEXT NOT NULL,
        amount_chf INT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        claimed_at TIMESTAMPTZ DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        redeemed_at TIMESTAMPTZ,
        redeemed_event_id TEXT,
        UNIQUE(user_id, tier_key)
      );

      -- ── Collectible drops (metadata; NFT itself lives on Engage) ──
      CREATE TABLE IF NOT EXISTS collectible_series (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        season INT DEFAULT 1,
        total_cards INT DEFAULT 6,
        description TEXT DEFAULT '',
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS collectible_cards (
        id TEXT PRIMARY KEY,
        series_id TEXT NOT NULL REFERENCES collectible_series(id) ON DELETE CASCADE,
        card_number INT NOT NULL,
        name TEXT NOT NULL,
        rarity TEXT DEFAULT 'common',
        points_reward INT DEFAULT 0,
        image_url TEXT DEFAULT '',
        engage_rwa_id TEXT DEFAULT '',
        requires_product_contract TEXT DEFAULT '',
        requires_product_name TEXT DEFAULT '',
        requires_event_id TEXT DEFAULT '',
        available_from TIMESTAMPTZ,
        edition_closed BOOLEAN DEFAULT false,
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_cards_series ON collectible_cards(series_id);

      CREATE TABLE IF NOT EXISTS collectible_claims (
        id TEXT PRIMARY KEY,
        card_id TEXT NOT NULL REFERENCES collectible_cards(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        points_earned INT DEFAULT 0,
        claimed_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(card_id, user_id)
      );
      CREATE INDEX IF NOT EXISTS idx_cclaims_user ON collectible_claims(user_id);

      -- ── Media stories (admin-managed) ──
      CREATE TABLE IF NOT EXISTS media_stories (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        media_type TEXT NOT NULL DEFAULT 'article',
        category TEXT DEFAULT 'editorial',
        description TEXT DEFAULT '',
        media_url TEXT DEFAULT '',
        thumbnail_url TEXT DEFAULT '',
        duration TEXT DEFAULT '',
        exclusive BOOLEAN DEFAULT true,
        published_at TIMESTAMPTZ DEFAULT NOW(),
        featured BOOLEAN DEFAULT false,
        active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_media_published ON media_stories(published_at DESC);

        -- ── Referral codes ──
      CREATE TABLE IF NOT EXISTS referral_codes (
        user_id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_code ON referral_codes(code);

      -- ── Referral tracking ──
      CREATE TABLE IF NOT EXISTS referrals (
        id TEXT PRIMARY KEY,
        referrer_id TEXT NOT NULL,
        referred_id TEXT NOT NULL,
        referrer_points INT DEFAULT 200,
        referred_points INT DEFAULT 100,
        status TEXT DEFAULT 'pending',
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(referred_id)
      );
      CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_id);

      -- ── Purchase history (deals + collectibles) ──
      CREATE TABLE IF NOT EXISTS purchase_history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        source TEXT NOT NULL,
        item_id TEXT NOT NULL,
        item_title TEXT DEFAULT '',
        item_image TEXT DEFAULT '',
        category TEXT DEFAULT '',
        amount_chf NUMERIC(10,2) DEFAULT 0,
        points_used INT DEFAULT 0,
        points_earned INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_purchase_history_user ON purchase_history(user_id, created_at DESC);

      -- ── Event payments (paid event registrations) ──
      CREATE TABLE IF NOT EXISTS event_payments (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        event_title TEXT DEFAULT '',
        amount_chf NUMERIC(10,2) NOT NULL,
        currency TEXT DEFAULT 'chf',
        stripe_payment_intent TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        refund_amount_chf NUMERIC(10,2),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- A tier voucher applied to this checkout. Recorded here rather than
      -- marking the voucher used at PaymentIntent creation, so abandoning
      -- checkout does not burn it — redemption happens on confirm.
      ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS voucher_code TEXT;
      ALTER TABLE event_payments ADD COLUMN IF NOT EXISTS voucher_discount_chf NUMERIC(10,2) DEFAULT 0;
      CREATE INDEX IF NOT EXISTS idx_event_payments_user ON event_payments(user_id);
      CREATE INDEX IF NOT EXISTS idx_event_payments_event ON event_payments(event_id);

      -- ── Claim picker order, arranged by drag and drop in the admin ──
      -- Keyed by contract address because the products themselves live in the
      -- RWA service, not in this database. A product with no row here has not
      -- been placed yet and shows above the arranged ones, newest first.
      CREATE TABLE IF NOT EXISTS product_sort_order (
        contract_address TEXT PRIMARY KEY,
        position INTEGER NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      -- Switched off in the admin: no longer offered in the member's claim
      -- picker. Claims already made for it are untouched.
      ALTER TABLE product_sort_order ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false;
    `);

    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_product_claims_user_product ON product_claims(user_id, product_id)`);

    // Enforces one points redemption per member per reward at the database
    // level, closing the race an application-side check-then-insert leaves
    // open. Partial, so money deals are untouched and can still be bought
    // repeatedly.
    //
    // Guarded separately because this is the one statement here that can fail
    // on existing data: if duplicates predate it, CREATE UNIQUE INDEX errors,
    // and initDB() throwing would make every store request 500. Better to log
    // loudly and keep serving with the application-level check still in place.
    try {
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_redemptions_points_once
          ON deal_redemptions(user_id, deal_id)
          WHERE points_only = true AND status = 'paid'
      `);
    } catch (idxErr) {
      console.error(
        '[DB] Could not create idx_redemptions_points_once — duplicate paid points ' +
        'redemptions likely already exist and need deduplicating. Falling back to ' +
        'the application-level check only. Detail:', idxErr.message
      );
    }

    // Percentage off the list price, shown on the card as a struck-through
    // original next to the new price. Stored as the percent rather than the
    // discounted amount so the two can never disagree after a price change.
    await pool.query(`
      ALTER TABLE deals
        ADD COLUMN IF NOT EXISTS discount_percent INTEGER DEFAULT 0
    `);

    // ── Orders: shipping details, a human reference, fulfilment state ──
    // Every deal order gets a reference, points-only redemptions included, so
    // the team has one way to refer to an order regardless of how it was paid.
    // A sequence rather than a count of rows: a count would reuse a number
    // after a deletion and two concurrent checkouts could read the same value.
    await pool.query(`CREATE SEQUENCE IF NOT EXISTS deal_order_ref_seq START 1000`);
    await pool.query(`
      ALTER TABLE deal_redemptions
        ADD COLUMN IF NOT EXISTS order_ref          TEXT,
        ADD COLUMN IF NOT EXISTS ship_first_name    TEXT,
        ADD COLUMN IF NOT EXISTS ship_family_name   TEXT,
        ADD COLUMN IF NOT EXISTS ship_street        TEXT,
        ADD COLUMN IF NOT EXISTS ship_postcode      TEXT,
        ADD COLUMN IF NOT EXISTS ship_city          TEXT,
        ADD COLUMN IF NOT EXISTS ship_country       TEXT,
        ADD COLUMN IF NOT EXISTS ship_phone         TEXT,
        ADD COLUMN IF NOT EXISTS fulfilment_status  TEXT DEFAULT 'to_process',
        ADD COLUMN IF NOT EXISTS shipped_at         TIMESTAMPTZ
    `);

    // Backfill references for orders placed before this existed, oldest first
    // so the numbering follows the order they were actually placed.
    await pool.query(`
      WITH numbered AS (
        SELECT id, 'ZAI-' || nextval('deal_order_ref_seq') AS ref
          FROM (SELECT id FROM deal_redemptions WHERE order_ref IS NULL
                 ORDER BY created_at ASC NULLS LAST) q
      )
      UPDATE deal_redemptions d SET order_ref = n.ref
        FROM numbered n WHERE d.id = n.id
    `);

    try {
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_deal_redemptions_order_ref
          ON deal_redemptions(order_ref) WHERE order_ref IS NOT NULL
      `);
    } catch (idxErr) {
      console.error(
        '[DB] Could not create idx_deal_redemptions_order_ref — duplicate order ' +
        'references may exist. Detail:', idxErr.message
      );
    }

    // A manual points grant carries the admin's batch id in related_id. This
    // index is what makes a double-submitted grant a no-op rather than double
    // points — a mis-click on a 5,000 point award is expensive to unpick by
    // hand. Guarded like the index above: initDB throwing would 500 every
    // store request, and the endpoint also passes ON CONFLICT DO NOTHING.
    try {
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_points_admin_grant_once
          ON points_ledger(user_id, related_id)
          WHERE type = 'admin_grant'
      `);
    } catch (idxErr) {
      console.error(
        '[DB] Could not create idx_points_admin_grant_once — a repeated manual ' +
        'grant could double-credit. Detail:', idxErr.message
      );
    }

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

    // isAdmin()/getUserRole() also match by wallet. Older databases got this
    // column outside initDB; create it here so a fresh database works too. Kept
    // out of the big batch: if user_roles has another owner, Postgres raises
    // "must be owner" even though the column exists, and that would roll back
    // the whole batch.
    try {
      await pool.query('ALTER TABLE user_roles ADD COLUMN IF NOT EXISTS wallet TEXT');
    } catch (err) {
      console.error('[DB] Could not add user_roles.wallet — admin checks by wallet may fail on a fresh database. Detail:', err.message);
    }

    // ── Shop (main site): products, variants, stock audit; main-site flags on events/stories ──
    // Guarded: a failure here must not stop the club from starting. The shop
    // routes answer 503 shop_unavailable while shopTablesReady() is false.
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS shop_products (
          id TEXT PRIMARY KEY,
          slug TEXT UNIQUE NOT NULL,
          grp TEXT NOT NULL CHECK (grp IN ('ski','apparel','acc')),
          family TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','soon','archived')),
          position INT NOT NULL DEFAULT 0,
          name TEXT NOT NULL,
          tagline TEXT DEFAULT '', surface TEXT DEFAULT '', core TEXT DEFAULT '', lead TEXT DEFAULT '',
          body JSONB NOT NULL DEFAULT '[]', specs JSONB NOT NULL DEFAULT '[]', strip JSONB,
          extra JSONB NOT NULL DEFAULT '[]', tech_table JSONB,
          binding TEXT DEFAULT '', pack TEXT DEFAULT '', note TEXT DEFAULT '', source TEXT DEFAULT '',
          price_chf NUMERIC(10,2) NOT NULL DEFAULT 0,
          image_url TEXT DEFAULT '',
          card JSONB NOT NULL DEFAULT '{}',
          created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS gallery JSONB NOT NULL DEFAULT '[]';
        ALTER TABLE shop_products ADD COLUMN IF NOT EXISTS arrivals TEXT NOT NULL DEFAULT 'auto'
          CHECK (arrivals IN ('auto','always','never'));
        CREATE TABLE IF NOT EXISTS ski_requests (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
          product_id TEXT REFERENCES shop_products(id) ON DELETE SET NULL,
          product_name TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          handled_at TIMESTAMPTZ
        );
        CREATE INDEX IF NOT EXISTS idx_ski_requests_created ON ski_requests(created_at DESC);
        CREATE TABLE IF NOT EXISTS shop_variants (
          id TEXT PRIMARY KEY,
          product_id TEXT NOT NULL REFERENCES shop_products(id) ON DELETE CASCADE,
          sku TEXT UNIQUE NOT NULL,
          length_cm INT, size TEXT, colour TEXT,
          label TEXT NOT NULL,
          price_chf NUMERIC(10,2),
          stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
          position INT NOT NULL DEFAULT 0,
          active BOOLEAN NOT NULL DEFAULT true
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_variant_key
          ON shop_variants(product_id, COALESCE(length_cm, -1), COALESCE(size, ''), COALESCE(colour, ''));
        CREATE TABLE IF NOT EXISTS shop_stock_moves (
          id TEXT PRIMARY KEY,
          variant_id TEXT NOT NULL REFERENCES shop_variants(id) ON DELETE CASCADE,
          delta INT NOT NULL, reason TEXT NOT NULL, admin_id TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_shop_moves_variant ON shop_stock_moves(variant_id, created_at DESC);
        ALTER TABLE shop_stock_moves ADD COLUMN IF NOT EXISTS order_id TEXT;
        CREATE SEQUENCE IF NOT EXISTS shop_order_ref_seq START 1001;
        CREATE TABLE IF NOT EXISTS shop_orders (
          id TEXT PRIMARY KEY,
          order_ref TEXT UNIQUE NOT NULL,
          token TEXT NOT NULL,
          user_id TEXT,
          email TEXT NOT NULL, first_name TEXT NOT NULL, family_name TEXT NOT NULL,
          street TEXT NOT NULL, postcode TEXT NOT NULL, city TEXT NOT NULL, phone TEXT NOT NULL,
          country TEXT NOT NULL DEFAULT 'CH',
          subtotal_chf NUMERIC(10,2) NOT NULL, shipping_chf NUMERIC(10,2) NOT NULL DEFAULT 0,
          total_chf NUMERIC(10,2) NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('pending','paid','expired','cancelled')),
          fulfilment_status TEXT NOT NULL DEFAULT 'to_process' CHECK (fulfilment_status IN ('to_process','shipped')),
          stock_conflict BOOLEAN NOT NULL DEFAULT false,
          stripe_payment_intent TEXT,
          expires_at TIMESTAMPTZ NOT NULL,
          paid_at TIMESTAMPTZ, shipped_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_shop_orders_status ON shop_orders(status, expires_at);
        CREATE INDEX IF NOT EXISTS idx_shop_orders_email ON shop_orders(email, status);
        CREATE TABLE IF NOT EXISTS shop_order_lines (
          id TEXT PRIMARY KEY,
          order_id TEXT NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,
          variant_id TEXT NOT NULL REFERENCES shop_variants(id),
          sku TEXT NOT NULL, product_name TEXT NOT NULL, label TEXT NOT NULL,
          unit_price_chf NUMERIC(10,2) NOT NULL,
          qty INT NOT NULL CHECK (qty BETWEEN 1 AND 9)
        );
        CREATE INDEX IF NOT EXISTS idx_shop_order_lines_order ON shop_order_lines(order_id);
      `);
      shopTables = true;
    } catch (err) {
      shopTables = false;
      console.error('[DB] Could not create the shop tables — the main-site shop API will fail; the club is unaffected. Detail:', err.message);
    }
    // Guarded apart from the batch: Postgres checks table ownership before
    // IF NOT EXISTS, so a database where these tables have another owner would
    // otherwise roll back the shop tables too.
    // The club's routes read mediaMainColumns()/eventsMainColumn() and leave
    // these columns out of their SQL while the flags are false.
    try {
      await alterWithLockTimeout(client, `
        ALTER TABLE events ADD COLUMN IF NOT EXISTS show_on_main BOOLEAN NOT NULL DEFAULT false
      `);
      eventsMainCol = true;
    } catch (err) {
      eventsMainCol = await columnsExist(pool, 'events', ['show_on_main']);
      console.error('[DB] Could not add main-site columns to events/media_stories — the main site will not show events/stories. Detail:', err.message);
    }
    try {
      await alterWithLockTimeout(client, `
        ALTER TABLE media_stories
          ADD COLUMN IF NOT EXISTS show_on_main BOOLEAN NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS slug TEXT,
          ADD COLUMN IF NOT EXISTS body JSONB NOT NULL DEFAULT '[]'
      `);
      mediaMainCols = true;
    } catch (err) {
      mediaMainCols = await columnsExist(pool, 'media_stories', ['show_on_main', 'slug', 'body']);
      console.error('[DB] Could not add main-site columns to events/media_stories — the main site will not show events/stories. Detail:', err.message);
    }
    // Where a story shows: the club (show_in_club), the main site (show_on_main), or both.
    // Its own ALTER, so a failure here never hides the main-site columns above.
    // Club events managed in the admin (no longer read from Engage): where an
    // event shows, its price, program and gallery, and who registered.
    if (eventsMainCol) {
      try {
        await alterWithLockTimeout(client, `
          ALTER TABLE events ADD COLUMN IF NOT EXISTS show_in_club BOOLEAN NOT NULL DEFAULT false;
          ALTER TABLE events ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;
          ALTER TABLE events ADD COLUMN IF NOT EXISTS price_chf NUMERIC(10,2) NOT NULL DEFAULT 0;
          ALTER TABLE events ADD COLUMN IF NOT EXISTS discount_price_chf NUMERIC(10,2);
          ALTER TABLE events ADD COLUMN IF NOT EXISTS program TEXT NOT NULL DEFAULT '';
          ALTER TABLE events ADD COLUMN IF NOT EXISTS gallery JSONB NOT NULL DEFAULT '[]';
          ALTER TABLE events ADD COLUMN IF NOT EXISTS imported_from TEXT;
          ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
          ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
          ALTER TABLE event_registrations ADD COLUMN IF NOT EXISTS added_by TEXT;
        `);
        eventsClubCols = true;
      } catch (err) {
        eventsClubCols = await columnsExist(pool, 'events', ['show_in_club', 'end_date', 'price_chf', 'discount_price_chf', 'program', 'gallery', 'imported_from'])
          && await columnsExist(pool, 'event_registrations', ['name', 'email', 'added_by']);
        console.error('[DB] Could not add the club columns to events — the club shows no events. Detail:', err.message);
      }
    }
    if (mediaMainCols) {
      try {
        await alterWithLockTimeout(client, `
          ALTER TABLE media_stories ADD COLUMN IF NOT EXISTS show_in_club BOOLEAN NOT NULL DEFAULT true
        `);
        mediaClubCol = true;
      } catch (err) {
        mediaClubCol = await columnsExist(pool, 'media_stories', ['show_in_club']);
        console.error('[DB] Could not add media_stories.show_in_club — every story stays in the club. Detail:', err.message);
      }
    }
    if (mediaMainCols) {
      try {
        await pool.query(`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_media_stories_slug
            ON media_stories(slug) WHERE slug IS NOT NULL
        `);
      } catch (idxErr) {
        console.error('[DB] Could not create idx_media_stories_slug — story slugs are not enforced unique. Detail:', idxErr.message);
      }
    }

    // ── Seed owner role from env var (no hardcoded ID) ──
    const OWNER_USER_ID = process.env.ZAI_OWNER_USER_ID;
    if (OWNER_USER_ID) {
      await pool.query(`
        INSERT INTO user_roles (user_id, role)
        VALUES ($1, 'owner')
        ON CONFLICT (user_id) DO NOTHING
      `, [OWNER_USER_ID]);
    } else {
      console.warn('[DB] ZAI_OWNER_USER_ID env var not set — skipping owner seed.');
    }

    dbReady = true;
  } finally {
    client.release();
  }
}

export async function tryInitDB() {
  try {
    await initDB();
    return true;
  } catch (err) {
    console.error('DB init failed (non-fatal):', err.message);
    return false;
  }
}