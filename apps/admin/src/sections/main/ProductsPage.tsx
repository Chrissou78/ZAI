import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { mainAsset } from '../../lib/mainAsset'
import { Badge, type Tone } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import ProductEditor from './ProductEditor'
import { fetchProducts, isShopUnavailable, reorderProducts, SHOP_GROUPS, type AdminProduct, type ShopGroup, type ShopStatus } from './shopApi'
import './main.css'

type Filter = 'all' | ShopStatus
const FILTERS: Filter[] = ['all', 'live', 'soon', 'draft', 'archived']
const STATUS_TONE: Record<ShopStatus, Tone> = { live: 'ok', soon: 'warn', draft: 'muted', archived: 'muted' }

export default function ProductsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<{ product: AdminProduct | null; group: ShopGroup } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  /** Resolves true when the list was refreshed. A quiet reload keeps the old list on failure. */
  const load = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true)
      setUnavailable(false)
    }
    setLoadFailed(false)
    try {
      setProducts(await fetchProducts())
      setUnavailable(false)
      return true
    } catch (e) {
      if (!quiet) {
        if (isShopUnavailable(e)) setUnavailable(true)
        else setLoadFailed(true)
      }
      return false
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF', maximumFractionDigits: 2 }).format(n)

  const drop = async (target: AdminProduct) => {
    const dragged = products.find((p) => p.id === dragId)
    setDragId(null)
    setOverId(null)
    if (!dragged || dragged.id === target.id || dragged.grp !== target.grp || dragged.status === 'archived' || target.status === 'archived') return

    const before = products
    const ids = products.filter((p) => p.grp === dragged.grp && p.status !== 'archived').map((p) => p.id)
    ids.splice(ids.indexOf(dragged.id), 1)
    ids.splice(ids.indexOf(target.id), 0, dragged.id)
    // Optimistic: show the new order now, put the old one back if the server refuses.
    // Only the group's non-archived slots take the new order; archived products
    // were not part of the drag and keep their place.
    const byId = new Map(products.map((p) => [p.id, p]))
    const reordered = ids.map((id) => byId.get(id)!)
    let k = 0
    setProducts(products.map((p) => (p.grp === dragged.grp && p.status !== 'archived' ? reordered[k++] : p)))
    try {
      await reorderProducts(dragged.grp, ids)
    } catch {
      setProducts(before)
      toast(t('adminStore.shop.list.reorderFailed'), 'error')
      return
    }
    if (!(await load(true))) toast(t('adminStore.shop.list.reloadFailed'), 'error')
  }

  const visible = (p: AdminProduct) => (filter === 'all' ? p.status !== 'archived' : p.status === filter)
  const total = products.filter((p) => p.status !== 'archived').length
  const ready = !loading && !loadFailed && !unavailable

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.mainSite')}
        title={t('admin.nav.products')}
        actions={
          ready && (
            <button type="button" className="btn btn--primary" onClick={() => setEditing({ product: null, group: 'ski' })}>
              {t('adminStore.shop.list.new')}
            </button>
          )
        }
      />

      {loading && (
        <p className="m-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.shop.list.loadFailed')} />}
      {!loading && unavailable && <EmptyState title={t('admin.app.shopUnavailable')} />}

      {ready && (
        <>
          <div className="m-bar">
            <p className="m-count">{t('adminStore.shop.list.count', { count: total })}</p>
            <div className="m-chips" role="tablist" aria-label={t('adminStore.shop.list.filter')}>
              {FILTERS.map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} className="m-chip" onClick={() => setFilter(f)}>
                  {f === 'all' ? t('adminStore.shop.list.all') : t(`adminStore.shop.status.${f}`)}
                </button>
              ))}
            </div>
          </div>

          {total === 0 && <EmptyState title={t('adminStore.shop.list.empty')} />}

          {SHOP_GROUPS.map((g) => {
              const all = products.filter((p) => p.grp === g)
              const rows = all.filter(visible)
              return (
                <section key={g} className="m-group" aria-labelledby={`grp-${g}`}>
                  <div className="m-ghead">
                    <h2 id={`grp-${g}`}>{t(`adminStore.shop.groups.${g}`)}</h2>
                    <span className="m-dim">{all.filter((p) => p.status !== 'archived').length}</span>
                    <button type="button" className="btn btn--sm" onClick={() => setEditing({ product: null, group: g })}>
                      {t('adminStore.shop.list.newInGroup')}
                    </button>
                  </div>
                  {rows.length === 0 ? (
                    <p className="m-dim">{t('adminStore.shop.list.groupEmpty')}</p>
                  ) : (
                    <Table maxHeight="none" className="m-table">
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: 36 }}>
                            <span className="visually-hidden">{t('adminStore.shop.list.drag')}</span>
                          </th>
                          <th scope="col" style={{ width: 72 }} />
                          <th scope="col">{t('adminStore.shop.editor.name')}</th>
                          <th scope="col" className="is-right">
                            {t('adminStore.shop.editor.price')}
                          </th>
                          <th scope="col">{t('adminStore.shop.variants.stock')}</th>
                          <th scope="col" style={{ width: 80 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((p) => {
                          const thumb = mainAsset(p.imageUrl || p.card?.img || '')
                          const classes = [dragId === p.id && 'is-dragging', overId === p.id && dragId !== p.id && 'is-over'].filter(Boolean).join(' ')
                          return (
                            <tr
                              key={p.id}
                              className={classes || undefined}
                              onDragOver={(e) => {
                                const d = products.find((x) => x.id === dragId)
                                if (d && d.grp === p.grp) {
                                  e.preventDefault()
                                  setOverId(p.id)
                                }
                              }}
                              onDragLeave={() => setOverId((o) => (o === p.id ? null : o))}
                              onDrop={(e) => {
                                e.preventDefault()
                                drop(p)
                              }}
                            >
                              <td>
                                <span
                                  className="m-handle"
                                  draggable
                                  title={t('adminStore.shop.list.drag')}
                                  aria-label={t('adminStore.shop.list.drag')}
                                  onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = 'move'
                                    e.dataTransfer.setData('text/plain', p.id)
                                    setDragId(p.id)
                                  }}
                                  onDragEnd={() => {
                                    setDragId(null)
                                    setOverId(null)
                                  }}
                                >
                                  ⋮⋮
                                </span>
                              </td>
                              <td>
                                <div className="m-thumb">{thumb ? <img src={thumb} alt="" /> : null}</div>
                              </td>
                              <td>
                                <div className="m-pname">
                                  {p.name} <Badge tone={STATUS_TONE[p.status]}>{t(`adminStore.shop.status.${p.status}`)}</Badge>
                                  {p.arrivals === 'always' && <Badge tone="accent">{t('adminStore.shop.arrivals.badgeAlways')}</Badge>}
                                  {p.arrivals === 'never' && <Badge tone="muted">{t('adminStore.shop.arrivals.badgeNever')}</Badge>}
                                </div>
                                <div className="m-pmeta">
                                  {p.slug} · {t('adminStore.shop.list.variantsCount', { count: p.variants.length })}
                                </div>
                              </td>
                              <td className="is-right is-nowrap">{chf(p.priceChf)}</td>
                              <td>
                                <div className="m-stock">
                                  <b className="tabular">{p.totalStock}</b>
                                  <span className="m-dim">{t('adminStore.shop.list.inStock')}</span>
                                  {p.lowVariants > 0 && (
                                    <span title={t('adminStore.shop.list.lowTitle', { count: p.lowVariants })}>
                                      <Badge tone="warn">{t('adminStore.shop.list.low', { count: p.lowVariants })}</Badge>
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="is-right">
                                <button type="button" className="btn btn--sm" onClick={() => setEditing({ product: p, group: p.grp })}>
                                  {t('adminStore.common.edit')}
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </Table>
                  )}
                </section>
              )
            })}

          <p className="m-hint">{t('adminStore.shop.list.hint')}</p>
        </>
      )}

      {editing && (
        <ProductEditor
          key={editing.product?.id ?? 'new'}
          product={editing.product}
          defaultGroup={editing.group}
          onClose={() => setEditing(null)}
          onChanged={(close) => {
            if (close) setEditing(null)
            load(true)
          }}
        />
      )}
    </>
  )
}
