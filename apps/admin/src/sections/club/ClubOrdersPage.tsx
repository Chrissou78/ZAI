import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { Dialog } from '../../ui/Dialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import { fetchClubOrders, fetchMailStatus, setClubOrderShipped, shipTo, storeError, type ClubOrder, type MailStatus } from './storeApi'
import './store.css'

type Filter = 'all' | 'to_process' | 'shipped'
const FILTERS: Filter[] = ['all', 'to_process', 'shipped']

export default function ClubOrdersPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [orders, setOrders] = useState<ClubOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mail, setMail] = useState<MailStatus | null>(null)
  const seq = useRef(0)

  /** A full load takes a new number; a quiet reload (after shipping) keeps the old list if it fails. */
  const load = useCallback(async (quiet = false) => {
    const mine = ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadFailed(false)
    }
    try {
      const rows = await fetchClubOrders()
      if (mine === seq.current) setOrders(rows)
    } catch {
      if (mine === seq.current && !quiet) setLoadFailed(true)
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    // Order emails skip silently when mail is not set up, so say so where the orders are.
    fetchMailStatus().then(setMail, () => setMail(null))
  }, [load])

  const open = orders.find((o) => o.id === openId) ?? null
  const visible = orders.filter((o) => filter === 'all' || o.fulfilment_status === filter)
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: '2-digit', month: 'short', year: 'numeric' })
  const money = (v: string) => `CHF ${Number(v || 0).toLocaleString('de-CH', { minimumFractionDigits: 0 })}`
  const statusLabel = (s: string) => t(`adminStore.orders.status.${s === 'shipped' ? 'shipped' : 'to_process'}`)

  const setShipped = async (o: ClubOrder, shipped: boolean) => {
    setBusy(true)
    setError(null)
    try {
      await setClubOrderShipped(o.id, shipped)
      // Reflect it at once; the reload then confirms it against the server.
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, fulfilment_status: shipped ? 'shipped' : 'to_process' } : x)))
      toast(t('admin.app.saved'))
      load(true)
    } catch (e) {
      setError(storeError(e, t('adminStore.orders.updateFailed')))
    } finally {
      setBusy(false)
    }
  }

  const copyAddress = (o: ClubOrder) => {
    const a = shipTo(o)
    const text = [a.name, a.street, `${a.postcode} ${a.city}`.trim(), a.country, a.phone].filter(Boolean).join('\n')
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => {
        /* clipboard blocked: the address is on screen anyway */
      })
  }

  const ready = !loading && !loadFailed
  const addr = open ? shipTo(open) : null
  const addrLines = addr ? [addr.name, addr.street, `${addr.postcode} ${addr.city}`.trim(), addr.country, addr.phone].filter(Boolean) : []

  return (
    <>
      <PageHeader eyebrow={t('admin.nav.club')} title={t('admin.nav.orders')} />

      {mail && !mail.verified && (
        <div className="s-alert" role="status">
          <strong>{t('adminStore.orders.mailOff')}</strong> {t('adminStore.orders.mailOffDetail', { inbox: mail.inbox })}
          {mail.configured === false && ` ${t('adminStore.orders.mailOffUnset')}`}
          {mail.error && <div>{mail.error}</div>}
          {mail.hint && (
            <div>
              <strong>{mail.hint}</strong>
            </div>
          )}
        </div>
      )}

      {loading && (
        <p className="s-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.orders.loadFailed')} />}

      {ready && (
        <div className="s-bar">
          <p className="s-count">{t('adminStore.orders.count', { count: visible.length })}</p>
          <div className="s-chips" role="tablist" aria-label={t('adminStore.orders.statusLabel')}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className="s-chip" onClick={() => setFilter(f)}>
                {t(`adminStore.orders.filters.${f}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      {ready && visible.length === 0 && <EmptyState title={t('adminStore.orders.empty')} />}

      {ready && visible.length > 0 && (
        <Table
          maxHeight="none"
          rows={visible}
          rowKey={(o) => o.id}
          columns={[
            {
              key: 'ref',
              header: t('adminStore.orders.orderLabel'),
              nowrap: true,
              render: (o) => (
                <>
                  <div className="s-ordertitle">{o.order_ref}</div>
                  <div className="s-ordermeta">{fmtDate(o.created_at)}</div>
                </>
              ),
            },
            {
              key: 'item',
              header: t('adminStore.orders.item'),
              render: (o) => (
                <>
                  <div className="s-ordertitle">{o.item_title || '—'}</div>
                  <div className="s-ordermeta">{o.member_name}</div>
                </>
              ),
            },
            {
              key: 'paid',
              header: t('adminStore.orders.paid'),
              align: 'right',
              nowrap: true,
              render: (o) => (
                <>
                  <div>{o.points_only ? t('adminStore.orders.pointsOnly') : money(o.amount_chf)}</div>
                  {o.points_used > 0 && <div className="s-ordermeta">{t('adminStore.orders.pointsApplied', { points: o.points_used.toLocaleString('de-CH') })}</div>}
                </>
              ),
            },
            {
              key: 'status',
              header: t('adminStore.orders.statusLabel'),
              nowrap: true,
              render: (o) => <Badge tone={o.fulfilment_status === 'shipped' ? 'ok' : 'warn'}>{statusLabel(o.fulfilment_status)}</Badge>,
            },
            {
              key: 'view',
              header: <span className="visually-hidden">{t('adminStore.orders.view')}</span>,
              align: 'right',
              render: (o) => (
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    setCopied(false)
                    setError(null)
                    setOpenId(o.id)
                  }}
                >
                  {t('adminStore.orders.view')}
                </button>
              ),
            },
          ]}
        />
      )}

      {open && addr && (
        <Dialog
          title={`${open.order_ref} · ${open.item_title || '—'}`}
          onClose={() => setOpenId(null)}
          footer={
            <>
              {error && (
                <p className="s-error s-foot-msg" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn" onClick={() => setOpenId(null)}>
                {t('admin.app.close')}
              </button>
              {open.fulfilment_status === 'shipped' ? (
                <button type="button" className="btn" disabled={busy} onClick={() => setShipped(open, false)}>
                  {busy ? t('adminStore.common.saving') : t('adminStore.orders.markToProcess')}
                </button>
              ) : (
                <button type="button" className="btn btn--primary" disabled={busy} onClick={() => setShipped(open, true)}>
                  {busy ? t('adminStore.common.saving') : t('adminStore.orders.markShipped')}
                </button>
              )}
            </>
          }
        >
          <p className="s-dim" style={{ marginBottom: 14 }}>
            {fmtDate(open.created_at)}
          </p>

          <div className="s-box">
            <div className="s-boxhead">
              <span>{t('adminStore.orders.shipTo')}</span>
              <button type="button" className="s-linkbtn" onClick={() => copyAddress(open)}>
                {copied ? t('adminStore.orders.copied') : t('adminStore.orders.copyAddress')}
              </button>
            </div>
            {addrLines.length <= 1 ? (
              <p className="s-dim">{t('adminStore.orders.noAddress')}</p>
            ) : (
              <div className="s-addr">
                {addrLines.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
                {!addr.captured && <p className="s-dim" style={{ marginTop: 8, fontStyle: 'italic' }}>{t('adminStore.orders.fromProfile')}</p>}
              </div>
            )}
          </div>

          <div className="s-box">
            <div className="s-boxhead">
              <span>{t('adminStore.orders.orderLabel')}</span>
            </div>
            <dl>
              {(
                [
                  [t('adminStore.orders.member'), `${open.member_name}${open.member_email ? '\n' + open.member_email : ''}`],
                  [t('adminStore.orders.item'), open.item_title || '—'],
                  [t('adminStore.orders.type'), open.points_only ? t('adminStore.orders.typePoints') : t('adminStore.orders.typeDeal')],
                  [t('adminStore.orders.paid'), open.points_only ? t('adminStore.orders.pointsOnly') : money(open.amount_chf)],
                  [t('adminStore.orders.pointsAppliedLabel'), open.points_used > 0 ? t('adminStore.points.balance', { points: open.points_used.toLocaleString('de-CH') }) : '—'],
                  [t('adminStore.orders.statusLabel'), statusLabel(open.fulfilment_status)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="s-kv">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Dialog>
      )}
    </>
  )
}
