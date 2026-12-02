import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import { getPool, initDB } from '../../api/db.js';
import { loadCatalogData, seedShop, variantsFor } from '../../scripts/seed-shop.mjs';
import { updateProduct, validateProductInput, validateVariantInput } from '../../api/_lib/shop.js';

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

afterAll(async () => {
  if (url) { await wipe(); await getPool().end(); }
});

const data = loadCatalogData();

async function wipe() {
  const db = getPool();
  await db.query('DELETE FROM shop_order_lines');
  await db.query('DELETE FROM shop_orders');
  await db.query('DELETE FROM shop_products');
  await db.query('DELETE FROM events WHERE title = ANY($1::text[])', [data.events.map(e => e.title)]);
  await db.query('DELETE FROM media_stories WHERE slug = ANY($1::text[])', [data.stories.map(s => s.slug)]);
}

async function snapshot() {
  const db = getPool();
  const p = await db.query(`SELECT slug, grp, status, position, name, price_chf, card, tech_table, body, specs,
                                   strip, extra, source, image_url, created_at, updated_at
                              FROM shop_products ORDER BY slug`);
  const v = await db.query(`SELECT p.slug, v.sku, v.label, v.length_cm, v.size, v.colour, v.stock, v.position, v.active
                              FROM shop_variants v JOIN shop_products p ON p.id = v.product_id ORDER BY v.sku`);
  const e = await db.query(`SELECT title, tag, location, date, show_on_main FROM events
                             WHERE title = ANY($1::text[]) ORDER BY title`, [data.events.map(x => x.title)]);
  const s = await db.query(`SELECT slug, title, category, published_at, show_on_main, active, body FROM media_stories
                             WHERE slug = ANY($1::text[]) ORDER BY slug`, [data.stories.map(x => x.slug)]);
  return { p: p.rows, v: v.rows, e: e.rows, s: s.rows };
}

describe('catalogue data', () => {
  it('has every product valid and the design counts', () => {
    expect(data.products).toHaveLength(40);
    for (const p of data.products) {
      expect(validateProductInput(p).ok, p.slug).toBe(true);
    }
    const n = (grp, status) => data.products.filter(p => p.grp === grp && p.status === status).length;
    expect([n('ski', 'live'), n('apparel', 'live'), n('acc', 'live')]).toEqual([11, 10, 8]);
    expect([n('ski', 'soon'), n('apparel', 'soon'), n('acc', 'soon')]).toEqual([3, 2, 6]);
    expect(new Set(data.products.map(p => p.slug)).size).toBe(40);
  });
  it('generates valid, unique SKUs and labels for every variant', () => {
    const skus = new Set();
    for (const p of data.products) {
      for (const v of variantsFor(p)) {
        expect(validateVariantInput(v).ok, v.sku).toBe(true);
        expect(skus.has(v.sku), `duplicate ${v.sku}`).toBe(false);
        skus.add(v.sku);
      }
    }
  });
  it('builds the variant rules', () => {
    const by = (slug) => variantsFor(data.products.find(p => p.slug === slug));
    expect(by('titan')).toHaveLength(4);
    expect(by('titan').every(v => v.sku === `TITAN-${v.lengthCm}` && v.label === `${v.lengthCm} cm`)).toBe(true);
    expect(by('ski-suit-men')[0]).toMatchObject({ sku: 'SKI-SUIT-MEN-XS-SAND', label: 'XS · Sand' });
    expect(by('ski-suit-men').map(v => v.sku)).toContain('SKI-SUIT-MEN-XXL-BROWN-BLUE');
    expect(by('hoodie')[0].label).toBe('S · Dark red');
    expect(by('helmet')).toEqual([expect.objectContaining({ sku: 'HELMET', label: '—' })]);
  });
});

describe.skipIf(!url)('seedShop (database)', () => {
  beforeAll(async () => { await initDB(); }, 60_000);
  beforeEach(wipe);

  it('seeds the design catalogue with the right counts', async () => {
    const counts = await seedShop(getPool(), data);
    expect(counts).toMatchObject({ productsAdded: 40, productsSkipped: 0, eventsAdded: 3, storiesAdded: 9 });
    const q = async (sql, args = []) => (await getPool().query(sql, args)).rows;
    const groups = await q('SELECT grp, status, COUNT(*)::int AS n FROM shop_products GROUP BY 1, 2 ORDER BY 1, 2');
    expect(groups).toEqual([
      { grp: 'acc', status: 'live', n: 8 }, { grp: 'acc', status: 'soon', n: 6 },
      { grp: 'apparel', status: 'live', n: 10 }, { grp: 'apparel', status: 'soon', n: 2 },
      { grp: 'ski', status: 'live', n: 11 }, { grp: 'ski', status: 'soon', n: 3 },
    ]);
    const count = async (slug) => (await q(
      'SELECT COUNT(*)::int AS n FROM shop_variants v JOIN shop_products p ON p.id = v.product_id WHERE p.slug = $1',
      [slug]))[0].n;
    expect(await count('titan')).toBe(4);
    expect(await count('ski-suit-men')).toBe(18);
    expect(await count('helmet')).toBe(1);
    expect((await q('SELECT COUNT(*)::int AS n FROM shop_variants WHERE stock <> 0'))[0].n).toBe(0);
    expect((await q('SELECT COUNT(*)::int AS n FROM shop_stock_moves'))[0].n).toBe(0);
    const ev = await q('SELECT show_on_main, date FROM events WHERE title = $1', ['zai Ski Experience Days in Samnaun']);
    expect(ev[0].show_on_main).toBe(true);
    expect(ev[0].date.toISOString().slice(0, 10)).toBe('2026-12-07');
    const st = await q('SELECT * FROM media_stories WHERE slug = $1', ['three-questions-for-christian-seiler']);
    expect(st[0]).toMatchObject({ show_on_main: true, active: true, media_type: 'article', featured: true });
  });

  it('is idempotent: a second run leaves identical rows', async () => {
    await seedShop(getPool(), data);
    const first = await snapshot();
    const second = await seedShop(getPool(), data);
    expect(second).toMatchObject({ productsAdded: 0, productsUpdated: 40, variantsAdded: 0, eventsAdded: 0, storiesAdded: 0 });
    expect(await snapshot()).toEqual(first);
  });

  it('never overwrites a product an admin edited', async () => {
    await seedShop(getPool(), data);
    const db = getPool();
    const { rows: [t] } = await db.query("SELECT id FROM shop_products WHERE slug = 'titan'");
    await new Promise(r => setTimeout(r, 1200));
    const edited = validateProductInput({ ...data.products.find(p => p.slug === 'titan'), name: 'Titan (edited)', priceChf: 1 });
    await updateProduct(db, t.id, edited.value);
    const counts = await seedShop(db, data);
    expect(counts.productsSkipped).toBe(1);
    const { rows: [after] } = await db.query("SELECT name, price_chf FROM shop_products WHERE slug = 'titan'");
    expect(after.name).toBe('Titan (edited)');
    expect(Number(after.price_chf)).toBe(1);
  }, 20_000);

  it('keeps stock, and leaves existing events untouched', async () => {
    await seedShop(getPool(), data);
    const db = getPool();
    await db.query("UPDATE shop_variants SET stock = 5 WHERE sku = 'TITAN-170'");
    await db.query("UPDATE events SET show_on_main = FALSE, description = 'mine' WHERE title = 'zai Ski Test Days in Courchevel'");
    await seedShop(db, data);
    expect((await db.query("SELECT stock FROM shop_variants WHERE sku = 'TITAN-170'")).rows[0].stock).toBe(5);
    const e = (await db.query("SELECT show_on_main, description FROM events WHERE title = 'zai Ski Test Days in Courchevel'")).rows;
    expect(e).toEqual([{ show_on_main: false, description: 'mine' }]);
  });

  it('does not bring back a variant removed in the admin', async () => {
    await seedShop(getPool(), data);
    const db = getPool();
    await db.query("DELETE FROM shop_variants WHERE sku = 'TITAN-170'");
    const counts = await seedShop(db, data);
    expect(counts.variantsAdded).toBe(0);
    const n = await db.query(
      "SELECT COUNT(*)::int AS n FROM shop_variants v JOIN shop_products p ON p.id = v.product_id WHERE p.slug = 'titan'");
    expect(n.rows[0].n).toBe(3);
  });

  it('rolls back everything when the data is invalid', async () => {
    const bad = { ...data, products: [...data.products.slice(0, 3), { ...data.products[3], slug: 'Bad Slug' }] };
    await expect(seedShop(getPool(), bad)).rejects.toThrow(/Slug/);
    expect((await getPool().query('SELECT COUNT(*)::int AS n FROM shop_products')).rows[0].n).toBe(0);
  });
});
