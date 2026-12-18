import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { describeError, fetchOrders, isShopUnavailable, setShipped, type OrderFilter, type ShopOrder } from './shopApi'
import './main.css'

const FILTERS: OrderFilter[] = ['to_ship', 'shipped', 'pending', 'expired', 'cancelled', 'all']
const STATUS_TONE: Record<ShopOrder['status'], Tone> = { paid: 'ok', pending: 'warn', expired: 'muted', cancelled: 'danger' }

export default function OrdersPage() {
  const { t, i18n } = useTranslation()
  const [filter, setFilter] = useState<OrderFilter>('to_ship')
  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const seq = useRef(0)
  const filterRef = useRef(filter)
  filterRef.current = filter

  /**
   * Always loads the current filter. A full load takes a new sequence number, so only the
   * latest one may write state and the spinner always clears. A quiet reload (after shipping)
   * never takes a number: it is dropped if a full load started meanwhile or the filter changed,
   * and it keeps the old list on failure.
   */
  const load = useCallback(async (quiet = false) => {
    const f = filterRef.current
    const mine = quiet ? seq.current : ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadFailed(false)
      setUnavailable(false)
    }
    try {
      const rows = await fetchOrders(f)
      if (mine === seq.current && f === filterRef.current) {
        setOrders(rows)
        setUnavailable(false)
      }
    } catch (e) {
      if (mine === seq.current && !quiet) {
        if (isShopUnavailable(e)) setUnavailable(true)
        else setLoadFailed(true)
      }
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [filter, load])

  const country = (code: string) => {
    try {
      return new Intl.DisplayNames([i18n.language], { type: 'region' }).of(code) || code
    } catch {
      return code
    }
  }

  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF', maximumFractionDigits: 2 }).format(n)
  const when = (iso: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

  const toggle = async (o: ShopOrder) => {
    setBusyId(o.id)
    setErrors((e) => {
      const { [o.id]: _gone, ...rest } = e
      return rest
    })
    try {
      await setShipped(o.id, o.fulfilmentStatus !== 'shipped')
      await load(true)
    } catch (err) {
      setErrors((e) => ({ ...e, [o.id]: describeError(err, t as (key: string) => string) }))
    } finally {
      setBusyId(null)
    }
  }

  const ready = !loading && !loadFailed && !unavailable

  return (
    <>
      <PageHeader eyebrow={t('admin.nav.mainSite')} title={t('admin.nav.orders')} subtitle={t('adminStore.shop.orders.refundHint')} />

      {!unavailable && (
        <div className="m-bar">
          <p className="m-count">{ready ? t('adminStore.shop.orders.count', { count: orders.length }) : ''}</p>
          <div className="m-chips" role="tablist" aria-label={t('adminStore.shop.orders.filterLabel')}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className="m-chip" onClick={() => setFilter(f)}>
                {t(`adminStore.shop.orders.filters.${f}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <p className="m-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.shop.orders.loadFailed')} />}
      {!loading && unavailable && <EmptyState title={t('admin.app.shopUnavailable')} />}
      {ready && orders.length === 0 && <EmptyState title={t('adminStore.shop.orders.empty')} />}

      {ready &&
        orders.map((o) => (
          <div key={o.id} className="m-ocard">
            <div className="m-ocol">
              <div className="m-ohead">
                <b>{o.orderRef}</b>
                <Badge tone={STATUS_TONE[o.status]}>{t(`adminStore.shop.orders.status.${o.status}`)}</Badge>
                {o.status === 'paid' && o.fulfilmentStatus === 'shipped' && <Badge tone="ok">{t('adminStore.shop.orders.status.shipped')}</Badge>}
                {o.userId && <Badge tone="accent">{t('adminStore.shop.orders.member')}</Badge>}
                {o.stockConflict && <Badge tone="danger">{t('adminStore.shop.orders.stockConflict')}</Badge>}
                {o.status === 'paid' && o.includesCard && <Badge tone="accent">{t('adminStore.shop.orders.experienceCard')}</Badge>}
              </div>
              <div>
                {o.firstName} {o.familyName}
              </div>
              <div>
                <a href={`mailto:${o.email}`}>{o.email}</a>
              </div>
              {o.phone && (
                <div>
                  <a href={`tel:${o.phone}`}>{o.phone}</a>
                </div>
              )}
              <div className="m-dim">{t('adminStore.shop.orders.delivery')}</div>
              <div>
                {o.street}, {o.postcode} {o.city}, {country(o.country)}
              </div>
            </div>
            <div className="m-ocol">
              <ul className="m-olines">
                {o.lines.map((l) => (
                  <li key={l.variantId}>
                    {l.qty} × {l.productName}
                    {l.label ? ` (${l.label})` : ''} — {l.sku} — {chf(l.unitPrice * l.qty)}
                  </li>
                ))}
              </ul>
              <div className="m-ototal">
                {t('adminStore.shop.orders.deliveryFee')}: {o.shipping > 0 ? chf(o.shipping) : t('adminStore.shop.orders.deliveryFree')}
                {' · '}
                {t('adminStore.shop.orders.total')}: {chf(o.total)}
              </div>
              {o.paidAt && (
                <div className="m-dim">
                  {t('adminStore.shop.orders.paidAt')}: {when(o.paidAt)}
                </div>
              )}
              {o.paymentIntentId && (
                <div className="m-dim">
                  {t('adminStore.shop.orders.payment')}: <span className="m-mono">{o.paymentIntentId}</span>
                </div>
              )}
            </div>
            {o.status === 'paid' && (
              <div className="m-oact">
                <button
                  type="button"
                  className={`btn btn--sm${o.fulfilmentStatus === 'shipped' ? '' : ' btn--primary'}`}
                  disabled={busyId === o.id}
                  onClick={() => toggle(o)}
                >
                  {o.fulfilmentStatus === 'shipped' ? t('adminStore.shop.orders.undoShipped') : t('adminStore.shop.orders.markShipped')}
                </button>
                {errors[o.id] && (
                  <p className="m-error" role="alert">
                    {errors[o.id]}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
    </>
  )
}
