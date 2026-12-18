import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import StockDialog from './StockDialog'
import { createVariant, deleteVariant, describeError, updateVariant, type AdminVariant, type VariantInput } from './shopApi'
import './main.css'

interface Row {
  key: string
  id: string | null
  sku: string
  label: string
  lengthCm: string
  size: string
  colour: string
  priceChf: string
  active: boolean
  stock: number
  position: number
  dirty: boolean
  busy: boolean
  error: string | null
}

const SKU_RE = /^[A-Z0-9-]{2,40}$/

const fromVariant = (v: AdminVariant): Row => ({
  key: v.id,
  id: v.id,
  sku: v.sku,
  label: v.label,
  lengthCm: v.lengthCm === null ? '' : String(v.lengthCm),
  size: v.size ?? '',
  colour: v.colour ?? '',
  priceChf: v.priceChf === null ? '' : String(v.priceChf),
  active: v.active,
  stock: v.stock,
  position: v.position,
  dirty: false,
  busy: false,
  error: null,
})

interface Props {
  productId: string
  productName: string
  variants: AdminVariant[]
  /** The grid keeps its own rows; this tells the manager when stock or rows changed. */
  onChanged: () => void
}

export default function VariantGrid({ productId, productName, variants, onChanged }: Props) {
  const { t } = useTranslation()
  const [rows, setRows] = useState<Row[]>(() => variants.map(fromVariant))
  const [adjusting, setAdjusting] = useState<Row | null>(null)
  const [removing, setRemoving] = useState<Row | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const patch = (key: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const edit = (key: string, p: Partial<Row>) => patch(key, { ...p, dirty: true, error: null })

  const toInput = (r: Row): VariantInput | string => {
    const sku = r.sku.trim().toUpperCase()
    if (!SKU_RE.test(sku)) return t('adminStore.shop.variants.errors.sku')
    if (!r.label.trim() || r.label.trim().length > 60) return t('adminStore.shop.variants.errors.label')
    let lengthCm: number | null = null
    if (r.lengthCm.trim() !== '') {
      lengthCm = Number(r.lengthCm)
      if (!Number.isInteger(lengthCm) || lengthCm < 50 || lengthCm > 250) return t('adminStore.shop.variants.errors.length')
    }
    let priceChf: number | null = null
    if (r.priceChf.trim() !== '') {
      priceChf = Number(r.priceChf)
      if (!Number.isFinite(priceChf) || priceChf < 0 || priceChf > 1_000_000 || Math.abs(priceChf * 100 - Math.round(priceChf * 100)) > 1e-6) {
        return t('adminStore.shop.variants.errors.price')
      }
    }
    if (r.size.length > 40 || r.colour.length > 40) return t('adminStore.shop.variants.errors.text')
    return {
      sku,
      label: r.label.trim(),
      lengthCm,
      size: r.size.trim() || null,
      colour: r.colour.trim() || null,
      priceChf,
      position: r.position,
      active: r.active,
    }
  }

  const save = async (r: Row) => {
    const input = toInput(r)
    if (typeof input === 'string') {
      patch(r.key, { error: input })
      return
    }
    patch(r.key, { busy: true, error: null })
    try {
      const saved = r.id ? await updateVariant(r.id, input) : await createVariant(productId, input)
      setRows((rs) => rs.map((x) => (x.key === r.key ? fromVariant(saved) : x)))
      onChanged()
    } catch (e) {
      patch(r.key, { busy: false, error: describeError(e, t) })
    }
  }

  const remove = (r: Row) => {
    if (!r.id) {
      setRows((rs) => rs.filter((x) => x.key !== r.key))
      return
    }
    setRemoving(r)
  }

  /** Runs after the admin confirmed; every failure is shown on the row, none escapes. */
  const doRemove = async (r: Row) => {
    setRemoving(null)
    if (!r.id) return
    patch(r.key, { busy: true, error: null })
    try {
      const result = await deleteVariant(r.id)
      if (result === 'deactivated') {
        patch(r.key, { busy: false, active: false, dirty: false })
        setNote(t('adminStore.shop.variants.deactivated', { sku: r.sku }))
      } else {
        setRows((rs) => rs.filter((x) => x.key !== r.key))
        setNote(null)
      }
      onChanged()
    } catch (e) {
      patch(r.key, { busy: false, error: describeError(e, t, 'admin.errors.removeFailed') })
    }
  }

  const add = () => {
    setRows((rs) => [
      ...rs,
      {
        key: `new-${Date.now()}-${rs.length}`,
        id: null,
        sku: '',
        label: '',
        lengthCm: '',
        size: '',
        colour: '',
        priceChf: '',
        active: true,
        stock: 0,
        position: rs.reduce((m, x) => Math.max(m, x.position + 1), 0),
        dirty: true,
        busy: false,
        error: null,
      },
    ])
  }

  return (
    <div className="m-stack">
      <div className="m-vgrid">
        <div className="m-vhead">
          <span>{t('adminStore.shop.variants.sku')}</span>
          <span>{t('adminStore.shop.variants.label')}</span>
          <span>{t('adminStore.shop.variants.length')}</span>
          <span>{t('adminStore.shop.variants.size')}</span>
          <span>{t('adminStore.shop.variants.colour')}</span>
          <span>{t('adminStore.shop.variants.price')}</span>
          <span>{t('adminStore.shop.variants.active')}</span>
          <span>{t('adminStore.shop.variants.stock')}</span>
          <span />
        </div>
        {rows.length === 0 && <EmptyState title={t('adminStore.shop.variants.empty')} />}
        {rows.map((r) => (
          <div key={r.key} className={`m-vrow${r.active ? '' : ' m-vrow--off'}`}>
            <input className="control" aria-label={t('adminStore.shop.variants.sku')} value={r.sku} maxLength={40} onChange={(e) => edit(r.key, { sku: e.target.value.toUpperCase() })} />
            <input className="control" aria-label={t('adminStore.shop.variants.label')} value={r.label} maxLength={60} onChange={(e) => edit(r.key, { label: e.target.value })} />
            <input className="control" aria-label={t('adminStore.shop.variants.length')} inputMode="numeric" value={r.lengthCm} onChange={(e) => edit(r.key, { lengthCm: e.target.value })} />
            <input className="control" aria-label={t('adminStore.shop.variants.size')} value={r.size} maxLength={40} onChange={(e) => edit(r.key, { size: e.target.value })} />
            <input className="control" aria-label={t('adminStore.shop.variants.colour')} value={r.colour} maxLength={40} onChange={(e) => edit(r.key, { colour: e.target.value })} />
            <input
              className="control"
              aria-label={t('adminStore.shop.variants.price')}
              inputMode="decimal"
              value={r.priceChf}
              placeholder={t('adminStore.shop.variants.priceDefault')}
              onChange={(e) => edit(r.key, { priceChf: e.target.value })}
            />
            <label className="m-vcheck" title={t('adminStore.shop.variants.active')}>
              <input type="checkbox" aria-label={t('adminStore.shop.variants.active')} checked={r.active} onChange={(e) => edit(r.key, { active: e.target.checked })} />
            </label>
            <div className="m-stockcell">
              <b className={r.id && r.stock <= 2 ? (r.stock === 0 ? 'm-neg' : 'm-low') : ''}>{r.stock}</b>
              <button
                type="button"
                className="btn btn--sm"
                disabled={!r.id || r.dirty || r.busy}
                title={r.dirty ? t('adminStore.shop.variants.saveFirst') : undefined}
                onClick={() => setAdjusting(r)}
              >
                {t('adminStore.shop.variants.adjust')}
              </button>
            </div>
            <div className="m-vact">
              {r.dirty && (
                <button type="button" className="btn btn--sm btn--primary" disabled={r.busy} onClick={() => save(r)}>
                  {t('adminStore.shop.variants.save')}
                </button>
              )}
              <button type="button" className="btn btn--sm" style={{ color: 'var(--danger)' }} disabled={r.busy} onClick={() => remove(r)}>
                {t('adminStore.common.remove')}
              </button>
            </div>
            {r.error && (
              <p className="m-error m-vrow-err" role="alert">
                {r.error}
              </p>
            )}
          </div>
        ))}
      </div>
      {note && (
        <p className="m-note" role="status">
          {note}
        </p>
      )}
      <div>
        <button type="button" className="btn" onClick={add}>
          {t('adminStore.shop.variants.add')}
        </button>
      </div>

      {adjusting && adjusting.id && (
        <StockDialog
          variant={{
            id: adjusting.id,
            productId,
            sku: adjusting.sku,
            label: adjusting.label,
            lengthCm: null,
            size: null,
            colour: null,
            priceChf: null,
            price: 0,
            stock: adjusting.stock,
            position: adjusting.position,
            active: adjusting.active,
          }}
          productName={productName}
          onClose={() => setAdjusting(null)}
          onAdjusted={(id, stock) => {
            patch(id, { stock })
            onChanged()
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          danger
          title={t('adminStore.common.remove')}
          body={t('adminStore.shop.variants.deleteConfirm', { sku: removing.sku })}
          confirmLabel={t('adminStore.common.remove')}
          onCancel={() => setRemoving(null)}
          onConfirm={() => doRemove(removing)}
        />
      )}
    </div>
  )
}
