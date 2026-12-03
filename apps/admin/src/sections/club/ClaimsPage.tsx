import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { Dialog } from '../../ui/Dialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table, type Column } from '../../ui/Table'
import ClaimReviewDialog from './ClaimReviewDialog'
import { CLAIM_FILTERS, claimError, fetchCatalog, fetchClaims, type CatalogProduct, type ClaimFilter, type ClaimRequest } from './claimsApi'
import { claimTone } from './claimUtil'
import ProductOrderDialog from './ProductOrderDialog'
import ProductThumb from './ProductThumb'
import ProofImage from './ProofImage'
import '../main/main.css'
import './claims.css'

const PAGE_SIZE = 20

export default function ClaimsPage() {
  const { t, i18n } = useTranslation()
  const [filter, setFilter] = useState<ClaimFilter>('pending')
  const [page, setPage] = useState(1)
  const [claims, setClaims] = useState<ClaimRequest[]>([])
  const [catalog, setCatalog] = useState<CatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  // The claim under review is kept as a snapshot: a reload may drop it from the list
  // (e.g. it is no longer pending) while its dialog still shows an error.
  const [review, setReview] = useState<ClaimRequest | null>(null)
  const [zoomId, setZoomId] = useState<string | null>(null)
  const [ordering, setOrdering] = useState(false)
  const seq = useRef(0)
  const filterRef = useRef(filter)
  filterRef.current = filter

  /**
   * Always loads the current filter. A full load takes a new sequence number, so only the
   * latest one may write state and the spinner always clears. A quiet reload (after a review)
   * takes none: it is dropped if a full load started meanwhile or the filter changed, and it
   * keeps the old list on failure.
   */
  const load = useCallback(async (quiet = false) => {
    const f = filterRef.current
    const mine = quiet ? seq.current : ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadError(null)
    }
    try {
      const rows = await fetchClaims(f)
      if (mine === seq.current && f === filterRef.current) setClaims(rows)
    } catch (e) {
      if (mine === seq.current && !quiet) setLoadError(claimError(e, t('admin.errors.failedToLoadClaims')))
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setPage(1)
    load()
  }, [filter, load])

  // Pictures for the claimed products. Optional: without them the rows show a placeholder.
  useEffect(() => {
    let cancelled = false
    fetchCatalog()
      .then((list) => {
        if (!cancelled) setCatalog(list)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const imageFor = useMemo(() => {
    const byId = new Map<string, string>()
    const byName = new Map<string, string>()
    for (const p of catalog) {
      if (p.id && p.image) byId.set(p.id, p.image)
      if (p.name && p.image) byName.set(p.name.toLowerCase(), p.image)
    }
    return (claim: ClaimRequest): string => {
      if (claim.productId && byId.has(claim.productId)) return byId.get(claim.productId)!
      const name = (claim.productName || '').toLowerCase()
      if (name && byName.has(name)) return byName.get(name)!
      if (name) {
        for (const p of catalog) {
          const other = p.name.toLowerCase()
          if (p.image && (other.includes(name) || name.includes(other))) return p.image
        }
      }
      return ''
    }
  }, [catalog])

  const totalPages = Math.max(1, Math.ceil(claims.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const rows = useMemo(() => claims.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), [claims, current])

  const when = (iso: string) => {
    const d = new Date(iso)
    return isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  }

  const columns: Column<ClaimRequest>[] = [
    {
      key: 'product',
      header: t('admin.list.product'),
      render: (c) => (
        <span className="c-cell">
          <ProductThumb src={imageFor(c)} name={c.productName} size={40} />
          <span className="c-cell__text">
            <span className="m-pname">{c.productName || t('admin.list.unnamedProduct')}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'member',
      header: t('admin.claim.submittedBy'),
      render: (c) => <span>{c.userName || c.userId}</span>,
    },
    { key: 'submitted', header: t('admin.list.submittedHeader'), nowrap: true, render: (c) => <span className="m-dim">{when(c.createdAt)}</span> },
    { key: 'status', header: t('admin.claim.statusHeader'), render: (c) => <Badge tone={claimTone(c.status)}>{t(`admin.status.${c.status}`)}</Badge> },
    {
      key: 'proof',
      header: t('admin.claim.proofOfPurchase'),
      render: (c) => <ProofImage claimId={c.id} alt={t('admin.list.proofAlt')} className="c-rowproof" />,
    },
  ]

  const ready = !loading && !loadError

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.club')}
        title={t('admin.header.title')}
        subtitle={t('admin.header.subtitle')}
        actions={
          <button type="button" className="btn" onClick={() => setOrdering(true)}>
            ⠿ {t('admin.productOrder.button')}
          </button>
        }
      />

      <div className="m-bar">
        <p className="m-count">{ready && claims.length > 0 ? t('admin.filters.count', { count: claims.length }) : ''}</p>
        <div className="m-chips" role="tablist" aria-label={t('admin.filters.label')}>
          {CLAIM_FILTERS.map((f) => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} className="m-chip" onClick={() => setFilter(f)}>
              {t(`admin.filters.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <p className="m-dim" role="status">
          {t('admin.loading')}
        </p>
      )}
      {!loading && loadError && <LoadError onRetry={() => load()} message={loadError} />}
      {ready && claims.length === 0 && (
        <EmptyState title={filter === 'all' ? t('admin.empty.noClaimsAll') : t('admin.empty.noClaimsFiltered', { status: t(`admin.status.${filter}`) })} />
      )}

      {ready && claims.length > 0 && (
        <>
          <Table columns={columns} rows={rows} rowKey={(c) => c.id} onRowClick={setReview} selectedKey={review?.id} maxHeight="none" />

          {totalPages > 1 && (
            <nav className="c-pager" aria-label={t('admin.pagination.label')}>
              <button type="button" className="btn btn--sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                {t('admin.pagination.prev')}
              </button>
              <span className="m-dim" aria-live="polite">
                {t('admin.pagination.pageOf', { page: current, total: totalPages })}
              </span>
              <button type="button" className="btn btn--sm" disabled={current >= totalPages} onClick={() => setPage(current + 1)}>
                {t('admin.pagination.next')}
              </button>
            </nav>
          )}
        </>
      )}

      {review && (
        <ClaimReviewDialog
          key={review.id}
          claim={review}
          productImage={imageFor(review)}
          onClose={() => setReview(null)}
          onZoom={() => setZoomId(review.id)}
          onChanged={(close) => {
            if (close) setReview(null)
            load(true)
          }}
        />
      )}

      {zoomId && (
        <Dialog wide title={t('admin.claim.proofOfPurchase')} onClose={() => setZoomId(null)}>
          <div className="c-zoom">
            <ProofImage claimId={zoomId} alt={t('admin.claim.proofAlt')} className="c-zoom__img" priority />
          </div>
        </Dialog>
      )}

      {ordering && <ProductOrderDialog onClose={() => setOrdering(false)} />}
    </>
  )
}
