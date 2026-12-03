import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { Field } from '../../ui/Field'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import {
  attemptFor,
  fetchMembers,
  fetchPointsHistory,
  grantKey,
  grantPoints,
  newBatchId,
  storeError,
  type Attempt,
  type Member,
  type PointsEntry,
} from './storeApi'
import './store.css'

/*
 * Awards points outside the normal earn paths (an investor allocation, a goodwill correction).
 * The ledger is append-only, so a grant is a positive row and a deduction a negative one.
 */
export default function PointsPage() {
  const { t, i18n } = useTranslation()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [history, setHistory] = useState<PointsEntry[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyFailed, setHistoryFailed] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ granted: number; skipped: number; amount: number } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const membersSeq = useRef(0)
  const historySeq = useRef(0)
  // The batch id of the submission in flight or last failed: a retry of the same one reuses it.
  const attempt = useRef<Attempt | null>(null)

  const loadMembers = useCallback(async () => {
    const mine = ++membersSeq.current
    setLoading(true)
    setLoadFailed(false)
    try {
      const rows = await fetchMembers()
      if (mine === membersSeq.current) setMembers(rows)
    } catch {
      if (mine === membersSeq.current) setLoadFailed(true)
    } finally {
      if (mine === membersSeq.current) setLoading(false)
    }
  }, [])

  const loadHistory = useCallback(async () => {
    const mine = ++historySeq.current
    setHistoryLoading(true)
    setHistoryFailed(false)
    try {
      const rows = await fetchPointsHistory()
      if (mine === historySeq.current) setHistory(rows)
    } catch {
      if (mine === historySeq.current) setHistoryFailed(true)
    } finally {
      if (mine === historySeq.current) setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMembers()
    loadHistory()
  }, [loadMembers, loadHistory])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
  }, [members, search])

  const amountNum = Number(amount)
  const amountValid = amount.trim() !== '' && Number.isInteger(amountNum) && amountNum !== 0 && Math.abs(amountNum) <= 1000000
  const canReview = selected.size > 0 && amountValid

  const fmt = (n: number) => n.toLocaleString(i18n.language)
  const when = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const allShown = filtered.length > 0 && filtered.every((m) => selected.has(m.user_id))
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (allShown) filtered.forEach((m) => next.delete(m.user_id))
      else filtered.forEach((m) => next.add(m.user_id))
      return next
    })

  /** Never rejects: the confirm dialog stays usable and the failure is shown on the page. */
  const submit = async () => {
    const userIds = [...selected]
    const trimmed = note.trim()
    attempt.current = attemptFor(attempt.current, grantKey(userIds, amountNum, trimmed), newBatchId)
    setError(null)
    try {
      const d = await grantPoints({ userIds, amount: amountNum, note: trimmed, batchId: attempt.current.batchId })
      attempt.current = null
      setResult({ granted: d?.granted ?? 0, skipped: d?.skippedAsDuplicate ?? 0, amount: d?.amount ?? amountNum })
      setSelected(new Set())
      setAmount('')
      setNote('')
      loadMembers()
      loadHistory()
    } catch (e) {
      // The attempt is kept on purpose: retrying the same grant must not award twice.
      setError(storeError(e, t('adminStore.points.grantFailed')))
    } finally {
      setConfirming(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow={t('admin.nav.club')} title={t('admin.nav.points')} subtitle={t('adminStore.points.intro')} />

      {result && (
        <div className="s-alert s-alert--ok" role="status">
          {t('adminStore.points.granted', { count: result.granted, amount: fmt(result.amount) })}
          {result.skipped > 0 && ` ${t('adminStore.points.skippedDuplicate', { count: result.skipped })}`}
        </div>
      )}

      <div className="s-stack">
        <div className="s-grid2">
          <Field label={t('adminStore.points.amountLabel')} hint={t('adminStore.points.amountHint')}>
            <input
              type="number"
              step="1"
              value={amount}
              placeholder="5000"
              onChange={(e) => {
                setAmount(e.target.value)
                setResult(null)
              }}
            />
          </Field>
          <Field label={t('adminStore.points.noteLabel')} hint={t('adminStore.points.noteHint')}>
            <input value={note} placeholder={t('adminStore.points.notePlaceholder')} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        <Field label={t('adminStore.points.membersLabel')}>
          <input type="search" value={search} placeholder={t('adminStore.points.searchPlaceholder')} onChange={(e) => setSearch(e.target.value)} />
        </Field>

        {loading && (
          <p className="s-dim" role="status">
            {t('adminStore.common.loading')}
          </p>
        )}
        {!loading && loadFailed && <LoadError onRetry={loadMembers} message={t('adminStore.points.loadFailed')} />}
        {!loading && !loadFailed && (
          <div className="s-members" role="group" aria-label={t('adminStore.points.membersLabel')}>
            <label className="s-member s-member--all">
              <input type="checkbox" checked={allShown} onChange={toggleAll} />
              <span>{t('adminStore.points.selectAll', { count: filtered.length })}</span>
            </label>
            {filtered.length === 0 && <p className="s-dim" style={{ padding: 16, textAlign: 'center' }}>{t('adminStore.points.noMembers')}</p>}
            {filtered.map((m) => (
              <label key={m.user_id} className={`s-member${selected.has(m.user_id) ? ' s-member--on' : ''}`}>
                <input type="checkbox" checked={selected.has(m.user_id)} onChange={() => toggle(m.user_id)} />
                <span className="s-member__text">
                  <span className="s-member__name">{m.name}</span>
                  {m.email && m.email !== m.name && <span className="s-member__mail">{m.email}</span>}
                </span>
                <span className="s-member__bal">{t('adminStore.points.balance', { points: fmt(m.balance) })}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p className="s-error" role="alert" style={{ marginTop: 14 }}>
          {error}
        </p>
      )}

      <div className="s-submit">
        <button type="button" className="btn btn--primary" disabled={!canReview} onClick={() => { setResult(null); setConfirming(true) }}>
          {t('adminStore.points.reviewButton')}
        </button>
        <span className="s-dim">{t('adminStore.points.selectedCount', { count: selected.size })}</span>
      </div>

      <section className="s-section" aria-labelledby="points-history-title">
        <h2 id="points-history-title">{t('adminStore.points.history.title')}</h2>
        <p className="s-dim">{t('adminStore.points.history.hint')}</p>
        {historyLoading && (
          <p className="s-dim" role="status">
            {t('adminStore.common.loading')}
          </p>
        )}
        {!historyLoading && historyFailed && <LoadError onRetry={loadHistory} message={t('adminStore.points.history.loadFailed')} />}
        {!historyLoading && !historyFailed && history.length === 0 && <EmptyState title={t('adminStore.points.history.empty')} />}
        {!historyLoading && !historyFailed && history.length > 0 && (
          <Table
            maxHeight="none"
            rows={history}
            rowKey={(h) => h.id}
            columns={[
              { key: 'date', header: t('adminStore.points.history.date'), nowrap: true, render: (h) => when(h.created_at) },
              { key: 'member', header: t('adminStore.points.history.member'), render: (h) => h.name },
              {
                key: 'amount',
                header: t('adminStore.points.history.amount'),
                align: 'right',
                nowrap: true,
                render: (h) => <span className={h.amount < 0 ? 's-neg' : 's-pos'}>{`${h.amount < 0 ? '−' : '+'}${fmt(Math.abs(h.amount))}`}</span>,
              },
              { key: 'note', header: t('adminStore.points.history.note'), render: (h) => <span className="s-reason">{h.description || '—'}</span> },
            ]}
          />
        )}
      </section>

      {confirming && (
        <ConfirmDialog
          danger={amountNum < 0}
          title={t('adminStore.points.reviewButton')}
          body={
            <>
              <p>
                {t('adminStore.points.confirmLine', { count: selected.size, amount: fmt(amountNum), total: fmt(Math.abs(amountNum) * selected.size) })}
              </p>
              <p className="s-dim" style={{ marginTop: 6 }}>
                {amountNum < 0 ? t('adminStore.points.confirmDeduct') : t('adminStore.points.confirmAward')}
              </p>
            </>
          }
          confirmLabel={t('adminStore.points.confirmButton')}
          onConfirm={submit}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  )
}
