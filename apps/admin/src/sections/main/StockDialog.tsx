import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { useToast } from '../../ui/Toast'
import { adjustStock, describeError, fetchMoves, type AdminVariant, type StockMove } from './shopApi'
import './main.css'

interface Props {
  variant: AdminVariant
  productName: string
  onClose: () => void
  /** Called with the new stock after a successful adjustment. */
  onAdjusted: (variantId: string, stock: number) => void
}

const MOVES_SHOWN = 20

export default function StockDialog({ variant, productName, onClose, onAdjusted }: Props) {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [stock, setStock] = useState(variant.stock)
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')
  const [moves, setMoves] = useState<StockMove[] | null>(null)
  const [movesFailed, setMovesFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadMoves = async () => {
    try {
      setMoves((await fetchMoves(variant.id)).slice(0, MOVES_SHOWN))
      setMovesFailed(false)
    } catch {
      setMovesFailed(true)
    }
  }
  useEffect(() => {
    loadMoves()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant.id])

  const deltaNumber = Number(delta)
  const check = (): string | null => {
    if (delta.trim() === '' || !Number.isInteger(deltaNumber) || deltaNumber === 0 || Math.abs(deltaNumber) > 10000) {
      return t('adminStore.shop.stock.errors.delta')
    }
    if (!reason.trim() || reason.trim().length > 200) return t('adminStore.shop.stock.errors.reason')
    if (stock + deltaNumber < 0) return t('adminStore.shop.errors.belowZero')
    return null
  }

  const save = async () => {
    const problem = check()
    if (problem) {
      setError(problem)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const next = await adjustStock(variant.id, deltaNumber, reason.trim())
      setStock(next)
      setDelta('')
      setReason('')
      onAdjusted(variant.id, next)
      toast(t('admin.app.saved'))
      await loadMoves()
    } catch (e) {
      setError(describeError(e, t))
    } finally {
      setSaving(false)
    }
  }

  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <Dialog
      title={
        <>
          {t('adminStore.shop.stock.title')}
          <span className="m-dim" style={{ display: 'block', fontWeight: 400, marginTop: 2 }}>
            {productName} · {variant.label} · {variant.sku}
          </span>
        </>
      }
      onClose={onClose}
      footer={
        <>
          {error && (
            <p className="m-error m-foot-msg" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t('adminStore.shop.stock.close')}
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving}>
            {saving ? t('adminStore.common.saving') : t('adminStore.shop.stock.apply')}
          </button>
        </>
      }
    >
      <p className="m-stockbig">
        {t('adminStore.shop.stock.current')} <b>{stock}</b>
      </p>

      <div className="m-grid2">
        <Field label={t('adminStore.shop.stock.delta')}>
          <input type="number" step={1} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+5 / -1" data-autofocus="" />
        </Field>
        <Field label={t('adminStore.shop.stock.reason')}>
          <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder={t('adminStore.shop.stock.reasonPlaceholder')} />
        </Field>
      </div>

      <p className="m-label" style={{ marginTop: 8 }}>
        {t('adminStore.shop.stock.history')}
      </p>
      {moves === null && !movesFailed && <p className="m-dim">{t('adminStore.common.loading')}</p>}
      {movesFailed && <p className="m-dim">{t('adminStore.shop.stock.historyFailed')}</p>}
      {moves && moves.length === 0 && <p className="m-dim">{t('adminStore.shop.stock.historyEmpty')}</p>}
      {moves && moves.length > 0 && (
        <table className="m-moves">
          <tbody>
            {moves.map((m) => (
              <tr key={m.id}>
                <td className={m.delta > 0 ? 'm-pos' : 'm-neg'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                <td>{m.reason}</td>
                <td className="m-dim">{fmt(m.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Dialog>
  )
}
