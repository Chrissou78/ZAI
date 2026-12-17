import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { loadClubOrdersCount } from '../layout/badgeMath'
import { Badge } from '../ui/Badge'
import { LoadError } from '../ui/LoadError'
import { PageHeader } from '../ui/PageHeader'
import { fetchProducts, fetchSkiRequests, isShopUnavailable, type AdminProduct } from './main/shopApi'
import './overview.css'

type State<T> = { status: 'loading' } | { status: 'error' } | { status: 'unavailable' } | { status: 'ok'; value: T }

/** One independent load: a card that fails never takes the others with it. */
function useCard<T>(load: () => Promise<T>, shop = false) {
  const [state, setState] = useState<State<T>>({ status: 'loading' })
  const run = useCallback(() => {
    setState({ status: 'loading' })
    load().then(
      (value) => setState({ status: 'ok', value }),
      (e) => setState({ status: shop && isShopUnavailable(e) ? 'unavailable' : 'error' }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(run, [run])
  return [state, run] as const
}

const asCount = (v: unknown): number => {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v
  throw new Error('bad count')
}

const loadClaims = async () => asCount((await api.get('/products/admin/pending-count')).data?.count)
const loadMainOrders = async () => {
  const list = (await api.get('/shop/admin/orders', { params: { filter: 'to_ship' } })).data?.data
  if (!Array.isArray(list)) throw new Error('bad list')
  return list.length
}
// The club's pending count includes main-site orders; only a not-set-up shop counts as zero of them.
const loadClubOrders = () =>
  loadClubOrdersCount(async () => asCount((await api.get('/store/admin/orders/pending-count')).data?.count), loadMainOrders, isShopUnavailable)

const loadSkiRequests = async () => (await fetchSkiRequests()).filter((r) => !r.handledAt).length

export const isLowStock = (p: AdminProduct) => p.status === 'live' && (p.lowVariants > 0 || p.totalStock === 0)
const loadLow = async () => (await fetchProducts()).filter(isLowStock)

function CountCard({ label, to, state, onRetry }: { label: string; to: string; state: State<number>; onRetry: () => void }) {
  const { t } = useTranslation()
  let body: ReactNode
  if (state.status === 'loading') body = <span className="ov-card__hint">{t('admin.app.loading')}</span>
  else if (state.status === 'unavailable') body = <span className="ov-card__hint">{t('admin.app.shopUnavailable')}</span>
  else if (state.status === 'error') body = <LoadError onRetry={onRetry} />
  else
    body = (
      <>
        <span className={`ov-card__value${state.value > 0 ? ' is-alert' : ''}`}>{state.value}</span>
        <span className="ov-card__hint">{state.value > 0 ? t('admin.overview.open') : t('admin.overview.allClear')}</span>
      </>
    )
  // The retry button must not sit inside a link, so only a loaded card links.
  const inner = (
    <>
      <span className="ov-card__label">{label}</span>
      {body}
    </>
  )
  return state.status === 'ok' ? (
    <Link to={to} className="ov-card">
      {inner}
    </Link>
  ) : (
    <div className="ov-card">{inner}</div>
  )
}

const LOW_LIMIT = 8

export default function Overview() {
  const { t } = useTranslation()
  const [claims, retryClaims] = useCard(loadClaims)
  const [clubOrders, retryClub] = useCard(loadClubOrders)
  const [mainOrders, retryMain] = useCard(loadMainOrders, true)
  const [low, retryLow] = useCard(loadLow, true)
  const [ski, retrySki] = useCard(loadSkiRequests, true)

  return (
    <>
      <PageHeader title={t('admin.nav.overview')} subtitle={t('admin.overview.subtitle')} />
      <div className="ov-grid">
        <CountCard label={t('admin.overview.claims')} to="/club/claims" state={claims} onRetry={retryClaims} />
        <CountCard label={t('admin.overview.clubOrders')} to="/club/orders" state={clubOrders} onRetry={retryClub} />
        <CountCard label={t('admin.overview.mainOrders')} to="/main/orders" state={mainOrders} onRetry={retryMain} />
        <CountCard label={t('admin.overview.skiRequests')} to="/main/ski-requests" state={ski} onRetry={retrySki} />
      </div>

      <section className="ov-low" aria-labelledby="ov-low-title">
        <h2 id="ov-low-title">{t('admin.overview.lowStock')}</h2>
        {low.status === 'loading' && <p className="ov-card__hint">{t('admin.app.loading')}</p>}
        {low.status === 'unavailable' && <p className="ov-card__hint">{t('admin.app.shopUnavailable')}</p>}
        {low.status === 'error' && <LoadError onRetry={retryLow} />}
        {low.status === 'ok' && low.value.length === 0 && <p className="ov-card__hint">{t('admin.overview.lowNone')}</p>}
        {low.status === 'ok' && low.value.length > 0 && (
          <>
            <ul>
              {low.value.slice(0, LOW_LIMIT).map((p) => (
                <li key={p.id}>
                  <Link to="/main/products">
                    <span className="ov-low__name">{p.name}</span>
                    {p.totalStock === 0 ? (
                      <Badge tone="danger">{t('admin.overview.outOfStock')}</Badge>
                    ) : (
                      <Badge tone="warn">{t('admin.overview.lowVariants', { count: p.lowVariants })}</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            {low.value.length > LOW_LIMIT && (
              <p className="ov-low__more">{t('admin.overview.more', { count: low.value.length - LOW_LIMIT })}</p>
            )}
          </>
        )}
      </section>
    </>
  )
}