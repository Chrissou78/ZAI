import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ProductEditor from './ProductEditor';
import ShopOrders from './ShopOrders';
import {
  fetchProducts, reorderProducts, SHOP_GROUPS, type AdminProduct, type ShopGroup, type ShopStatus,
} from './shopAdminApi';
import './shopAdmin.css';

type Filter = 'all' | ShopStatus;
const FILTERS: Filter[] = ['all', 'live', 'soon', 'draft', 'archived'];

export default function ShopManager() {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<{ product: AdminProduct | null; group: ShopGroup } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  /** Resolves true when the list was refreshed. A quiet reload keeps the old list on failure. */
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setLoadFailed(false);
    try {
      setProducts(await fetchProducts());
      return true;
    } catch {
      if (!quiet) setLoadFailed(true);
      return false;
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF', maximumFractionDigits: 2 }).format(n);

  const drop = async (target: AdminProduct) => {
    const dragged = products.find(p => p.id === dragId);
    setDragId(null);
    setOverId(null);
    if (!dragged || dragged.id === target.id || dragged.grp !== target.grp
      || dragged.status === 'archived' || target.status === 'archived') return;

    const before = products;
    const ids = products.filter(p => p.grp === dragged.grp && p.status !== 'archived').map(p => p.id);
    ids.splice(ids.indexOf(dragged.id), 1);
    ids.splice(ids.indexOf(target.id), 0, dragged.id);
    // Optimistic: show the new order now, put the old one back if the server refuses.
    // Only the group's non-archived slots take the new order; archived products
    // were not part of the drag and keep their place.
    const byId = new Map(products.map(p => [p.id, p]));
    const reordered = ids.map(id => byId.get(id)!);
    let k = 0;
    setProducts(products.map(p => (p.grp === dragged.grp && p.status !== 'archived' ? reordered[k++] : p)));
    setNotice(null);
    try {
      await reorderProducts(dragged.grp, ids);
    } catch {
      setProducts(before);
      setNotice(t('adminStore.shop.list.reorderFailed'));
      return;
    }
    if (!(await load(true))) setNotice(t('adminStore.shop.list.reloadFailed'));
  };

  const visible = (p: AdminProduct) => (filter === 'all' ? p.status !== 'archived' : p.status === filter);
  const total = products.filter(p => p.status !== 'archived').length;

  const switcher = (
    <div className="sa-filters sa-views" role="tablist" aria-label={t('adminStore.shop.views.label')}>
      {(['products', 'orders'] as const).map(v => (
        <button key={v} type="button" role="tab" aria-selected={view === v}
          className={`sa-chip${view === v ? ' on' : ''}`} onClick={() => setView(v)}>
          {t(`adminStore.shop.views.${v}`)}
        </button>
      ))}
    </div>
  );

  if (view === 'orders') {
    return <div className="sa-scope">{switcher}<ShopOrders /></div>;
  }

  return (
    <div className="sa-scope">
      {switcher}
      <div className="sa-bar">
        <div className="sa-count">{t('adminStore.shop.list.count', { count: total })}</div>
        <div className="sa-filters" role="tablist" aria-label={t('adminStore.shop.list.filter')}>
          {FILTERS.map(f => (
            <button key={f} type="button" role="tab" aria-selected={filter === f}
              className={`sa-chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>
              {f === 'all' ? t('adminStore.shop.list.all') : t(`adminStore.shop.status.${f}`)}
            </button>
          ))}
        </div>
        <button type="button" className="sa-btn-primary"
          onClick={() => { setNotice(null); setEditing({ product: null, group: 'ski' }); }}>
          {t('adminStore.shop.list.new')}
        </button>
      </div>

      {notice && <div className="sa-notice" role="status">{notice}</div>}
      {loading && <div className="sa-empty">{t('adminStore.common.loading')}</div>}
      {!loading && loadFailed && <div className="sa-empty">{t('adminStore.shop.list.loadFailed')}</div>}
      {!loading && !loadFailed && total === 0 && <div className="sa-empty">{t('adminStore.shop.list.empty')}</div>}

      {!loading && !loadFailed && SHOP_GROUPS.map(g => {
        const all = products.filter(p => p.grp === g);
        const rows = all.filter(visible);
        return (
          <section key={g} className="sa-group">
            <div className="sa-ghead">
              <h3>{t(`adminStore.shop.groups.${g}`)}</h3>
              <span className="sa-dim">{all.filter(p => p.status !== 'archived').length}</span>
              <button type="button" className="sa-btn sa-btn-sm sa-push"
                onClick={() => { setNotice(null); setEditing({ product: null, group: g }); }}>
                {t('adminStore.shop.list.newInGroup')}
              </button>
            </div>
            {rows.length === 0 && <div className="sa-empty sa-empty-sm">{t('adminStore.shop.list.groupEmpty')}</div>}
            {rows.map(p => {
              const thumb = p.imageUrl || p.card?.img || '';
              return (
                <div key={p.id}
                  className={`sa-prow${dragId === p.id ? ' dragging' : ''}${overId === p.id && dragId !== p.id ? ' over' : ''}`}
                  onDragOver={e => {
                    const d = products.find(x => x.id === dragId);
                    if (d && d.grp === p.grp) { e.preventDefault(); setOverId(p.id); }
                  }}
                  onDragLeave={() => setOverId(o => (o === p.id ? null : o))}
                  onDrop={e => { e.preventDefault(); drop(p); }}>
                  <span className="sa-handle" draggable title={t('adminStore.shop.list.drag')}
                    aria-label={t('adminStore.shop.list.drag')}
                    onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); setDragId(p.id); }}
                    onDragEnd={() => { setDragId(null); setOverId(null); }}>⋮⋮</span>
                  <div className="sa-thumb">{thumb ? <img src={thumb} alt="" /> : null}</div>
                  <div className="sa-pinfo">
                    <div className="sa-pname">{p.name}<span className={`sa-badge ${p.status}`}>{t(`adminStore.shop.status.${p.status}`)}</span></div>
                    <div className="sa-pmeta">{p.slug} · {t('adminStore.shop.list.variantsCount', { count: p.variants.length })}</div>
                  </div>
                  <div className="sa-pprice">{chf(p.priceChf)}</div>
                  <div className="sa-pstock">
                    <b>{p.totalStock}</b>
                    <span>{t('adminStore.shop.list.inStock')}</span>
                    {p.lowVariants > 0 && (
                      <span className="sa-lowflag" title={t('adminStore.shop.list.lowTitle', { count: p.lowVariants })}>
                        {t('adminStore.shop.list.low', { count: p.lowVariants })}
                      </span>
                    )}
                  </div>
                  <button type="button" className="sa-btn sa-btn-sm"
                    onClick={() => { setNotice(null); setEditing({ product: p, group: p.grp }); }}>
                    {t('adminStore.common.edit')}
                  </button>
                </div>
              );
            })}
          </section>
        );
      })}

      <div className="sa-hint">{t('adminStore.shop.list.hint')}</div>

      {editing && (
        <ProductEditor
          key={editing.product?.id ?? 'new'}
          product={editing.product}
          defaultGroup={editing.group}
          onClose={() => setEditing(null)}
          onChanged={close => { if (close) setEditing(null); load(true); }}
        />
      )}
    </div>
  );
}
