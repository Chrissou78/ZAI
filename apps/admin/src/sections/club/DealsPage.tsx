import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import DealEditor from './DealEditor'
import { dealToDraft, emptyDeal } from './dealUtil'
import { archiveDeal, fetchCatalog, fetchDeals, storeError, type CatalogItem, type Deal, type DealDraft } from './storeApi'
import './store.css'

export default function DealsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [deals, setDeals] = useState<Deal[]>([])
  const [products, setProducts] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState<DealDraft | null>(null)
  const [removing, setRemoving] = useState<Deal | null>(null)
  const seq = useRef(0)

  /** Only the latest load may write state, so a slow older answer never overwrites a newer list. */
  const load = useCallback(async (quiet = false) => {
    const mine = ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadFailed(false)
    }
    try {
      const rows = await fetchDeals()
      if (mine === seq.current) setDeals(rows)
    } catch {
      if (mine === seq.current && !quiet) setLoadFailed(true)
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    // The catalog only feeds the product picker; without it a deal can still be written by hand.
    fetchCatalog().then(setProducts, () => {})
  }, [load])

  const remove = async () => {
    const d = removing
    if (!d) return
    try {
      await archiveDeal(d.id)
      toast(t('adminStore.list.removed'))
      load(true)
    } catch (e) {
      toast(storeError(e, t('adminStore.common.saveFailed')), 'error')
    } finally {
      setRemoving(null)
    }
  }

  const num = (n: number) => n.toLocaleString('de-CH')
  const day = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })
  const ready = !loading && !loadFailed

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.club')}
        title={t('admin.nav.deals')}
        actions={
          ready && (
            <button type="button" className="btn btn--primary" onClick={() => setEditing(emptyDeal())}>
              {t('adminStore.list.newDeal')}
            </button>
          )
        }
      />

      {loading && (
        <p className="s-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.list.loadFailed')} />}
      {ready && deals.length === 0 && <EmptyState title={t('adminStore.list.noDeals')} />}

      {ready && deals.length > 0 && (
        <>
          <p className="s-count" style={{ marginBottom: 12 }}>
            {t('adminStore.list.dealsCount', { count: deals.length })}
          </p>
          <Table
            maxHeight="none"
            rows={deals}
            rowKey={(d) => d.id}
            columns={[
              {
                key: 'deal',
                header: t('adminStore.dealForm.title'),
                render: (d) => (
                  <div className="s-dealcell">
                    {d.image_url && (
                      <span className="s-thumb">
                        <img src={d.image_url} alt="" />
                      </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="s-badges">
                        <span className="s-dealname">{d.title}</span>
                        {d.featured && <Badge tone="accent">{t('adminStore.common.featured')}</Badge>}
                        {d.contract_address && <Badge tone="ok">{t('adminStore.list.nft')}</Badge>}
                        {d.points_only && <Badge tone="muted">{t('adminStore.list.pointsOnly')}</Badge>}
                      </div>
                      <div className="s-dim">{d.category}</div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'price',
                header: t('adminStore.list.colPrice'),
                nowrap: true,
                // A points-only deal is stored with price_chf = 0; "CHF 0" would read as free, so show its points cost.
                render: (d) =>
                  d.points_only
                    ? t('adminStore.list.pointsCost', { points: num(parseInt(String(d.points_price), 10) || 0) })
                    : `CHF ${parseFloat(String(d.price_chf)).toLocaleString('de-CH')}`,
              },
              {
                key: 'availability',
                header: t('adminStore.list.colAvailability'),
                render: (d) => {
                  const parts = [
                    d.ends_at ? t('adminStore.list.endsOn', { date: day(d.ends_at) }) : '',
                    d.spots_total > 0 ? t('adminStore.list.spotsLeft', { left: d.spots_left, total: d.spots_total }) : '',
                  ].filter(Boolean)
                  return parts.length ? parts.join(' · ') : '—'
                },
              },
              {
                key: 'actions',
                header: <span className="visually-hidden">{t('adminStore.common.edit')}</span>,
                align: 'right',
                render: (d) => (
                  <div className="s-actions">
                    <button type="button" className="btn btn--sm" onClick={() => setEditing(dealToDraft(d))}>
                      {t('adminStore.common.edit')}
                    </button>
                    <button type="button" className="btn btn--sm" onClick={() => setRemoving(d)}>
                      {t('adminStore.common.remove')}
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {editing && (
        <DealEditor
          // A different deal gets a fresh form even if the dialog were reopened in place.
          key={editing.id ?? 'new'}
          initial={editing}
          products={products}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast(t('admin.app.saved'))
            load(true)
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          danger
          title={t('adminStore.dealForm.removeTitle')}
          body={
            <>
              <strong>{removing.title}</strong>
              <br />
              {t('adminStore.dealForm.confirmDeactivate')}
            </>
          }
          confirmLabel={t('adminStore.common.remove')}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  )
}
