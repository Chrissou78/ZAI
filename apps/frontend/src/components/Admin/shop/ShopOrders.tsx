import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { describeError, fetchOrders, setShipped, type OrderFilter, type ShopOrder } from './shopAdminApi';
import './shopAdmin.css';

const FILTERS: OrderFilter[] = ['to_ship', 'shipped', 'pending', 'expired', 'cancelled', 'all'];

export default function ShopOrders() {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<OrderFilter>('to_ship');
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const seq = useRef(0);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  /**
   * Always loads the current filter. A full load takes a new sequence number, so only the
   * latest one may write state and the spinner always clears. A quiet reload (after shipping)
   * never takes a number: it is dropped if a full load started meanwhile or the filter changed,
   * and it keeps the old list on failure.
   */
  const load = useCallback(async (quiet = false) => {
    const f = filterRef.current;
    const mine = quiet ? seq.current : ++seq.current;
    if (!quiet) { setLoading(true); setLoadFailed(false); }
    try {
      const rows = await fetchOrders(f);
      if (mine === seq.current && f === filterRef.current) setOrders(rows);
    } catch {
      if (mine === seq.current && !quiet) setLoadFailed(true);
    } finally {
      if (mine === seq.current && !quiet) setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [filter, load]);

  const country = (code: string) => {
    try { return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(code) || code; } catch { return code; }
  };

  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF', maximumFractionDigits: 2 }).format(n);
  const when = (iso: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  const toggle = async (o: ShopOrder) => {
    setBusyId(o.id);
    setErrors(e => { const { [o.id]: _gone, ...rest } = e; return rest; });
    try {
      await setShipped(o.id, o.fulfilmentStatus !== 'shipped');
      await load(true);
    } catch (err) {
      setErrors(e => ({ ...e, [o.id]: describeError(err, t as (key: string) => string) }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="sa-bar">
        <div className="sa-count">{!loading && !loadFailed ? t('adminStore.shop.orders.count', { count: orders.length }) : ''}</div>
        <div className="sa-filters" role="tablist" aria-label={t('adminStore.shop.orders.filterLabel')}>
          {FILTERS.map(f => (
            <button key={f} type="button" role="tab" aria-selected={filter === f}
              className={`sa-chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>
              {t(`adminStore.shop.orders.filters.${f}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="sa-hint" style={{ marginTop: 0, marginBottom: 14 }}>{t('adminStore.shop.orders.refundHint')}</div>

      {loading && <div className="sa-empty">{t('adminStore.common.loading')}</div>}
      {!loading && loadFailed && (
        <div className="sa-empty">
          {t('adminStore.shop.orders.loadFailed')}{' '}
          <button type="button" className="sa-btn sa-btn-sm" onClick={() => load()}>{t('adminStore.shop.orders.retry')}</button>
        </div>
      )}
      {!loading && !loadFailed && orders.length === 0 && <div className="sa-empty">{t('adminStore.shop.orders.empty')}</div>}

      {!loading && !loadFailed && orders.map(o => (
        <div key={o.id} className="sa-ocard">
          <div className="sa-ocol">
            <div className="sa-ohead">
              <b>{o.orderRef}</b>
              <span className={`sa-badge ${o.status}`}>{t(`adminStore.shop.orders.status.${o.status}`)}</span>
              {o.status === 'paid' && o.fulfilmentStatus === 'shipped' && (
                <span className="sa-badge shipped">{t('adminStore.shop.orders.status.shipped')}</span>
              )}
              {o.userId && <span className="sa-badge member">{t('adminStore.shop.orders.member')}</span>}
              {o.stockConflict && <span className="sa-conflict">{t('adminStore.shop.orders.stockConflict')}</span>}
            </div>
            <div>{o.firstName} {o.familyName}</div>
            <div><a href={`mailto:${o.email}`}>{o.email}</a></div>
            {o.phone && <div><a href={`tel:${o.phone}`}>{o.phone}</a></div>}
            <div className="sa-card-sub">{t('adminStore.shop.orders.delivery')}</div>
            <div>{o.street}, {o.postcode} {o.city}, {country(o.country)}</div>
          </div>
          <div className="sa-ocol">
            <ul className="sa-olines">
              {o.lines.map(l => (
                <li key={l.variantId}>
                  {l.qty} × {l.productName}{l.label ? ` (${l.label})` : ''} — {l.sku} — {chf(l.unitPrice * l.qty)}
                </li>
              ))}
            </ul>
            <div className="sa-ototal">{t('adminStore.shop.orders.total')}: {chf(o.total)}</div>
            {o.paidAt && <div className="sa-card-sub">{t('adminStore.shop.orders.paidAt')}: {when(o.paidAt)}</div>}
            {o.paymentIntentId && (
              <div className="sa-card-sub">{t('adminStore.shop.orders.payment')}: <span className="sa-mono">{o.paymentIntentId}</span></div>
            )}
          </div>
          {o.status === 'paid' && (
            <div className="sa-oact">
              <button type="button" className={o.fulfilmentStatus === 'shipped' ? 'sa-btn sa-btn-sm' : 'sa-btn-primary sa-btn-sm'}
                disabled={busyId === o.id} onClick={() => toggle(o)}>
                {o.fulfilmentStatus === 'shipped' ? t('adminStore.shop.orders.undoShipped') : t('adminStore.shop.orders.markShipped')}
              </button>
              {errors[o.id] && <div className="sa-error" role="alert">{errors[o.id]}</div>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
