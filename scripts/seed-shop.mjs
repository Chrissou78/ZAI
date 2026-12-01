/*
 * Seeds the main-site shop from the design catalogue
 * (apps/main/src/lib/catalog.data.json, exported once from catalog.ts).
 *
 *   DATABASE_URL=... node scripts/seed-shop.mjs      (or: npm run seed:shop)
 *
 * Safe to run repeatedly:
 *  - a product is upserted by slug, but never touched again once someone
 *    edited it (updated_at more than 1 s after created_at);
 *  - variants are inserted only for a new product or one with no variants, so
 *    stock, labels and variants removed in the admin survive; stock is 0;
 *  - events are added only when no event has the same title, stories only
 *    when no story has the same slug, both with show_on_main = true.
 * Everything runs in one transaction; invalid data aborts it.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateProductInput, validateVariantInput } from '../api/_lib/shop.js';

const DATA_URL = new URL('../apps/main/src/lib/catalog.data.json', import.meta.url);

export function loadCatalogData() {
  return JSON.parse(readFileSync(DATA_URL, 'utf8'));
}

const token = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The variants a product is sold in, per the seed rules; each passes validateVariantInput. */
export function variantsFor(p) {
  const prefix = token(p.slug);
  const sizes = p.sizes ?? [];
  const colours = p.colours ?? [];
  let list;
  if (p.grp === 'ski' && Array.isArray(p.techTable) && p.techTable.length) {
    list = p.techTable.map((row) => ({
      sku: `${prefix}-${row.l}`, label: `${row.l} cm`, lengthCm: row.l,
    }));
  } else if (sizes.length && colours.length) {
    list = sizes.flatMap((size) => colours.map((colour) => ({
      sku: `${prefix}-${token(size)}-${token(colour)}`, label: `${size} · ${colour}`, size, colour,
    })));
  } else if (sizes.length) {
    list = sizes.map((size) => ({ sku: `${prefix}-${token(size)}`, label: size, size }));
  } else if (colours.length) {
    list = colours.map((colour) => ({ sku: `${prefix}-${token(colour)}`, label: colour, colour }));
  } else {
    list = [{ sku: prefix, label: '—' }];
  }
  return list.map((v, i) => {
    const r = validateVariantInput({ ...v, position: i });
    if (!r.ok) throw new Error(`Variant ${v.sku} of ${p.slug}: ${r.error}`);
    return r.value;
  });
}

async function seedProduct(client, raw, counts) {
  const r = validateProductInput(raw);
  if (!r.ok) throw new Error(`Product ${raw.slug}: ${r.error}`);
  const i = r.value;
  const res = await client.query(`
    INSERT INTO shop_products AS p
      (id, slug, grp, family, status, position, name, tagline, surface, core, lead,
       body, specs, strip, extra, tech_table, binding, pack, note, source,
       price_chf, image_url, card)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
            $17, $18, $19, $20, $21, $22, $23)
    ON CONFLICT (slug) DO UPDATE SET
      grp = EXCLUDED.grp, family = EXCLUDED.family, status = EXCLUDED.status,
      position = EXCLUDED.position, name = EXCLUDED.name, tagline = EXCLUDED.tagline,
      surface = EXCLUDED.surface, core = EXCLUDED.core, lead = EXCLUDED.lead,
      body = EXCLUDED.body, specs = EXCLUDED.specs, strip = EXCLUDED.strip,
      extra = EXCLUDED.extra, tech_table = EXCLUDED.tech_table, binding = EXCLUDED.binding,
      pack = EXCLUDED.pack, note = EXCLUDED.note, source = EXCLUDED.source,
      price_chf = EXCLUDED.price_chf, image_url = EXCLUDED.image_url, card = EXCLUDED.card
      WHERE p.updated_at <= p.created_at + INTERVAL '1 second'
    RETURNING id, (xmax = 0) AS inserted
  `, [
    randomUUID(), i.slug, i.grp, i.family, i.status, i.position, i.name, i.tagline,
    i.surface, i.core, i.lead, JSON.stringify(i.body), JSON.stringify(i.specs),
    i.strip == null ? null : JSON.stringify(i.strip), JSON.stringify(i.extra),
    i.techTable == null ? null : JSON.stringify(i.techTable),
    i.binding, i.pack, i.note, i.source, i.priceChf, i.imageUrl, JSON.stringify(i.card),
  ]);
  if (!res.rows[0]) { counts.productsSkipped++; return; }
  const inserted = res.rows[0].inserted;
  counts[inserted ? 'productsAdded' : 'productsUpdated']++;
  // Only a new product, or one with no variants at all, gets variants: a variant
  // removed in the admin must not come back on the next run.
  if (!inserted) {
    const has = await client.query('SELECT 1 FROM shop_variants WHERE product_id = $1 LIMIT 1', [res.rows[0].id]);
    if (has.rowCount) return;
  }
  for (const v of variantsFor(raw)) {
    const vr = await client.query(`
      INSERT INTO shop_variants (id, product_id, sku, length_cm, size, colour, label, price_chf, position, active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, $8, TRUE)
      ON CONFLICT DO NOTHING
    `, [randomUUID(), res.rows[0].id, v.sku, v.lengthCm, v.size, v.colour, v.label, v.position]);
    counts.variantsAdded += vr.rowCount;
  }
}

/** Seed products, events and stories from `data` in one transaction; returns what changed. */
export async function seedShop(pool, data = loadCatalogData()) {
  const counts = {
    productsAdded: 0, productsUpdated: 0, productsSkipped: 0, variantsAdded: 0,
    eventsAdded: 0, storiesAdded: 0,
  };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of data.products ?? []) await seedProduct(client, p, counts);
    for (const e of data.events ?? []) {
      const r = await client.query(`
        INSERT INTO events (id, title, tag, location, date, description, image_url, tier, max_attendees, show_on_main)
        SELECT $1, $2::text, $3, $4, $5, $6, $7, $8, $9, TRUE
         WHERE NOT EXISTS (SELECT 1 FROM events WHERE title = $2::text)
      `, [randomUUID(), e.title, e.tag, e.location, e.date, e.description, e.imageUrl,
        e.tier ?? 'all', e.maxAttendees ?? 0]);
      counts.eventsAdded += r.rowCount;
    }
    for (const s of data.stories ?? []) {
      const r = await client.query(`
        INSERT INTO media_stories (id, title, media_type, category, description, thumbnail_url,
                                   published_at, featured, slug, body, show_on_main, active)
        VALUES ($1, $2, 'article', $3, $4, $5, $6, $7, $8, $9, TRUE, TRUE)
        ON CONFLICT (slug) WHERE slug IS NOT NULL DO NOTHING
      `, [randomUUID(), s.title, s.category, s.description, s.thumbnailUrl, s.publishedAt,
        s.featured ?? false, s.slug, JSON.stringify(s.body ?? [])]);
      counts.storiesAdded += r.rowCount;
    }
    await client.query('COMMIT');
    return counts;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let pool;
  try {
    const { getPool, initDB } = await import('../api/db.js');
    pool = getPool();
    await initDB();
    const counts = await seedShop(pool);
    console.log('[seed:shop]', JSON.stringify(counts));
  } catch (e) {
    console.error('[seed:shop] failed:', e.message);
    process.exitCode = 1;
  } finally {
    if (pool) await pool.end().catch(() => {});
  }
}
