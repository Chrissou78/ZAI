import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import PromoClaims from './PromoClaims'
import PromoEditor from './PromoEditor'
import PromoStatusBadge from './PromoStatusBadge'
import { errorText } from '../../lib/errors'
import { fetchPromos, removePromo, type AdminPromo } from './promoApi'
import { formatPoints, formatPromoDay } from './promoUtil'
import './store.css'
import './promos.css'

export default function PromosPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const toast = useToast()
  const [promos, setPromos] = useState<AdminPromo[]>([])
  const [memberCount, setMemberCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState<AdminPromo | 'new' | null>(null)
  const [viewing, setViewing] = useState<AdminPromo | null>(null)
  const [removing, setRemoving] = useState<AdminPromo | null>(null)
  const seq = useRef(0)

  /** Only the latest load may write state, so a slow older answer never overwrites a newer list. */
  const load = useCallback(async (quiet = false) => {
    const mine = ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadFailed(false)
    }
    try {
      const data = await fetchPromos()
      if (mine === seq.current) {
        setPromos(data.promos)
        setMemberCount(data.memberCount)
      }
    } catch {
      if (mine === seq.current && !quiet) setLoadFailed(true)
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const remove = async () => {
    const p = removing
    if (!p) return
    try {
      await removePromo(p.id)
      toast(t('adminStore.promos.removed'))
      load(true)
    } catch (e) {
      toast(errorText(e, t, 'adminStore.promos.removeFailed'), 'error')
    } finally {
      setRemoving(null)
    }
  }

  const live = promos.filter((p) => p.status === 'live').length
  const ready = !loading && !loadFailed

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.club')}
        title={t('admin.nav.promos')}
        actions={
          ready && (
            <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
              {t('adminStore.promos.new')}
            </button>
          )
        }
      />

      {loading && (
        <p className="s-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.promos.loadFailed')} />}
      {ready && promos.length === 0 && <EmptyState title={t('adminStore.promos.empty')} />}

      {ready && promos.length > 0 && (
        <>
          <p className="s-count" style={{ marginBottom: 12 }}>
            {t('adminStore.promos.count', { count: promos.length, live })} &middot; {t('adminStore.promos.members', { n: formatPoints(memberCount, lang) })}
          </p>
          <Table
            maxHeight="none"
            rows={promos}
            rowKey={(p) => p.id}
            onRowClick={setViewing}
            columns={[
              {
                key: 'promo',
                header: t('adminStore.promos.colPromo'),
                render: (p) => (
                  <div className="s-dealcell">
                    <span className="s-thumb">{p.bannerUrl && <img src={p.bannerUrl} alt="" />}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="s-badges">
                        <span className="s-dealname">{p.title}</span>
                        <PromoStatusBadge status={p.status} />
                      </div>
                      <div className="s-dim">{t('adminStore.promos.window', { start: formatPromoDay(p.startsOn, lang), end: formatPromoDay(p.endsOn, lang) })}</div>
                    </div>
                  </div>
                ),
              },
              { key: 'points', header: t('adminStore.promos.colPoints'), nowrap: true, render: (p) => t('adminStore.promos.pointsEach', { points: formatPoints(p.points, lang) }) },
              {
                key: 'claimed',
                header: t('adminStore.promos.colClaimed'),
                nowrap: true,
                render: (p) => (
                  <>
                    <strong>{formatPoints(p.claimCount, lang)}</strong> <span className="s-dim">{t('adminStore.promos.claimed')}</span>
                  </>
                ),
              },
              {
                key: 'actions',
                header: <span className="visually-hidden">{t('adminStore.promos.edit')}</span>,
                align: 'right',
                render: (p) => (
                  <div className="s-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <button type="button" className="btn btn--sm" onClick={() => setEditing(p)}>
                      {t('adminStore.promos.edit')}
                    </button>
                    <button type="button" className="btn btn--sm" onClick={() => setRemoving(p)}>
                      {t('adminStore.promos.remove')}
                    </button>
                  </div>
                ),
              },
            ]}
          />
          <p className="s-dim" style={{ marginTop: 16, lineHeight: 1.6 }}>
            {t('adminStore.promos.hint')}
          </p>
        </>
      )}

      {editing && (
        <PromoEditor
          key={editing === 'new' ? 'new' : editing.id}
          promo={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast(t('admin.app.saved'))
            load(true)
          }}
        />
      )}
      {viewing && (
        <PromoClaims
          promo={viewing}
          memberCount={memberCount}
          onClose={() => setViewing(null)}
          onEdit={() => {
            const p = viewing
            setViewing(null)
            setEditing(p)
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          danger
          title={t('adminStore.promos.removeTitle')}
          body={t('adminStore.promos.removeConfirm', { title: removing.title })}
          confirmLabel={t('adminStore.promos.remove')}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  )
}
