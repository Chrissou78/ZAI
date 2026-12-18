import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { describeError, fetchSkiRequests, isShopUnavailable, setSkiRequestHandled, type SkiRequest } from './shopApi'
import './main.css'

type Filter = 'open' | 'handled' | 'all'
const FILTERS: Filter[] = ['open', 'handled', 'all']

export const filterSkiRequests = (rows: SkiRequest[], f: Filter) =>
  f === 'all' ? rows : rows.filter((r) => (f === 'open' ? !r.handledAt : !!r.handledAt))

export default function SkiRequestsPage() {
  const { t, i18n } = useTranslation()
  const [filter, setFilter] = useState<Filter>('open')
  const [rows, setRows] = useState<SkiRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true)
    setLoadFailed(false)
    setUnavailable(false)
    try {
      const list = await fetchSkiRequests()
      if (mine === seq.current) setRows(list)
    } catch (e) {
      if (mine === seq.current) {
        if (isShopUnavailable(e)) setUnavailable(true)
        else setLoadFailed(true)
      }
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const when = (iso: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

  const toggle = async (r: SkiRequest) => {
    setBusyId(r.id)
    setErrors((e) => {
      const { [r.id]: _gone, ...rest } = e
      return rest
    })
    try {
      const updated = await setSkiRequestHandled(r.id, !r.handledAt)
      setRows((list) => list.map((x) => (x.id === updated.id ? updated : x)))
    } catch (err) {
      setErrors((e) => ({ ...e, [r.id]: describeError(err, t as (key: string) => string) }))
    } finally {
      setBusyId(null)
    }
  }

  const ready = !loading && !loadFailed && !unavailable
  const shown = filterSkiRequests(rows, filter)

  return (
    <>
      <PageHeader eyebrow={t('admin.nav.mainSite')} title={t('admin.nav.skiRequests')} subtitle={t('adminStore.shop.skiRequests.subtitle')} />

      {!unavailable && (
        <div className="m-bar">
          <p className="m-count">{ready ? t('adminStore.shop.skiRequests.count', { count: shown.length }) : ''}</p>
          <div className="m-chips" role="tablist" aria-label={t('adminStore.shop.skiRequests.filterLabel')}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className="m-chip" onClick={() => setFilter(f)}>
                {t(`adminStore.shop.skiRequests.filters.${f}`)}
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
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.shop.skiRequests.loadFailed')} />}
      {!loading && unavailable && <EmptyState title={t('admin.app.shopUnavailable')} />}
      {ready && shown.length === 0 && <EmptyState title={t('adminStore.shop.skiRequests.empty')} />}

      {ready &&
        shown.map((r) => (
          <div key={r.id} className="m-ocard">
            <div className="m-ocol">
              <div className="m-ohead">
                <b>{r.name}</b>
                {r.handledAt && <Badge tone="ok">{t('adminStore.shop.skiRequests.handled')}</Badge>}
              </div>
              <div>
                <a href={`mailto:${r.email}`}>{r.email}</a>
              </div>
              <div>
                <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`}>{r.phone}</a>
              </div>
            </div>
            <div className="m-ocol">
              <div>
                <b>{r.productName}</b>
                {!r.productSlug && <span className="m-dim"> ({t('adminStore.shop.skiRequests.productGone')})</span>}
              </div>
              <div className="m-dim">
                {t('adminStore.shop.skiRequests.received')}: {when(r.createdAt)}
              </div>
              {r.handledAt && (
                <div className="m-dim">
                  {t('adminStore.shop.skiRequests.handled')}: {when(r.handledAt)}
                </div>
              )}
            </div>
            <div className="m-oact">
              <button
                type="button"
                className={`btn btn--sm${r.handledAt ? '' : ' btn--primary'}`}
                disabled={busyId === r.id}
                onClick={() => toggle(r)}
              >
                {r.handledAt ? t('adminStore.shop.skiRequests.undoHandled') : t('adminStore.shop.skiRequests.markHandled')}
              </button>
              {errors[r.id] && (
                <p className="m-error" role="alert">
                  {errors[r.id]}
                </p>
              )}
            </div>
          </div>
        ))}
    </>
  )
}
