import { forwardRef, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { applyProduct, buildDealPayload, clampPercent, imageProblem, inferCategory, toNumericString } from './dealUtil'
import { readAsDataUri, saveDeal, storeError, uploadDealImage, type CatalogItem, type DealDraft } from './storeApi'
import './store.css'

const CATEGORIES = ['accessories', 'apparel', 'skis', 'event', 'experience'] as const

/** An ISO instant as the local value a datetime-local input wants. */
const toLocalInput = (iso: unknown) => {
  if (!iso) return ''
  const d = new Date(String(iso))
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const de = (n: number, min = 0) => n.toLocaleString('de-CH', { minimumFractionDigits: min })

/** Searchable product picker. Escape closes the list only; a second Escape closes the dialog. */
const ProductPicker = forwardRef<HTMLButtonElement, { id?: string; products: CatalogItem[]; selectedId: string | null; onSelect: (p: CatalogItem | null) => void; 'aria-describedby'?: string }>(
  function ProductPicker({ id, products, selectedId, onSelect, ...aria }, btnRef) {
    const { t } = useTranslation()
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState('')
    const root = useRef<HTMLDivElement>(null)
    const listId = useId()

    useEffect(() => {
      if (!open) return
      const away = (e: MouseEvent) => {
        if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
      }
      document.addEventListener('mousedown', away)
      return () => document.removeEventListener('mousedown', away)
    }, [open])

    const selected = products.find((p) => p.id === selectedId)
    const q = search.toLowerCase()
    const filtered = products.filter((p) => p.name.toLowerCase().includes(q))

    const onKey = (e: KeyboardEvent) => {
      if (open && e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }

    return (
      <div className="s-pick" ref={root} onKeyDown={onKey}>
        <button
          type="button"
          id={id}
          ref={btnRef}
          className="s-pick__btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-describedby={aria['aria-describedby']}
          onClick={() => setOpen((o) => !o)}
        >
          {selected ? (
            <>
              <img src={selected.image} alt="" />
              <span className="s-pick__name">{selected.name}</span>
              <span className="s-dim">CHF {selected.price}</span>
            </>
          ) : (
            <span className="s-pick__name s-dim">{t('adminStore.common.selectPlaceholder')}</span>
          )}
          <span className="s-pick__caret" aria-hidden="true">
            ▼
          </span>
        </button>
        {selected && (
          <button type="button" className="s-pick__clear" title={t('adminStore.common.clearSelection')} aria-label={t('adminStore.common.clearSelection')} onClick={() => onSelect(null)}>
            ×
          </button>
        )}
        {open && (
          <div className="s-pick__pop">
            <div className="s-pick__search">
              <input
                className="control"
                autoFocus
                aria-label={t('adminStore.common.searchPlaceholder')}
                placeholder={t('adminStore.common.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <ul className="s-pick__list" id={listId} role="listbox">
              {filtered.length === 0 && <li className="s-pick__empty">{t('adminStore.common.noProductsMatch', { search })}</li>}
              {filtered.map((p) => (
                <li key={p.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={p.id === selectedId}
                    className="s-pick__opt"
                    onClick={() => {
                      onSelect(p)
                      setOpen(false)
                      setSearch('')
                    }}
                  >
                    <img src={p.image} alt="" />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="s-pick__name" style={{ display: 'block', fontWeight: 500 }}>
                        {p.name}
                      </span>
                      <span className="s-dim">
                        CHF {p.price} · {inferCategory(p.name)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )
  },
)

export default function DealEditor({
  initial,
  products,
  onClose,
  onSaved,
}: {
  initial: DealDraft
  products: CatalogItem[]
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<DealDraft>(initial)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const set = (key: string, val: unknown) => {
    setFormError(null)
    setEditing((p) => ({ ...p, [key]: val }))
  }

  const pointsOnly = editing.points_only === true

  const save = async () => {
    const check = buildDealPayload(editing)
    if (!check.ok) {
      setFormError(t(`adminStore.dealForm.${check.error}`))
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      await saveDeal(editing.id || null, check.payload)
      onSaved()
    } catch (e) {
      // The raw server detail (for example a database message) is shown inline, never in an alert.
      if (mounted.current) setFormError(storeError(e, t('adminStore.common.saveFailed')))
    } finally {
      if (mounted.current) setSaving(false)
    }
  }

  const pickProduct = (product: CatalogItem | null) => {
    setFormError(null)
    if (!product) setEditing((p) => ({ ...p, product_id: null, contract_address: '' }))
    else setEditing((p) => applyProduct(p, product))
  }

  const upload = async (file: File) => {
    setUploadError(null)
    const problem = imageProblem(file)
    if (problem) {
      setUploadError(t(`adminStore.dealForm.${problem}`))
      return
    }
    setUploading(true)
    try {
      const url = await uploadDealImage(await readAsDataUri(file))
      if (mounted.current) set('image_url', url)
    } catch (err: any) {
      if (mounted.current) setUploadError(storeError(err, err?.message || t('adminStore.dealForm.imageUploadFailed')))
    } finally {
      if (mounted.current) setUploading(false)
    }
  }

  const list = Number(toNumericString(editing.price_chf)) || 0
  const pct = clampPercent(editing.discount_percent)
  const discounted = Math.round(list * (1 - pct / 100) * 100) / 100
  const setFromPrice = (raw: string) => {
    const val = Number(toNumericString(raw))
    if (!list || !Number.isFinite(val)) return set('discount_percent', 0)
    set('discount_percent', Math.min(100, Math.max(0, Math.round((1 - val / list) * 100))))
  }
  const full = Math.round(list * (1 - pct / 100) * 100)
  const cap = Math.max(0, parseInt(editing.max_points_discount, 10) || 0)
  const canSave = !saving && !uploading && !!editing.title && (pointsOnly || !!editing.price_chf)

  return (
    <Dialog
      wide
      title={editing.id ? t('adminStore.dealForm.editTitle') : t('adminStore.dealForm.newTitle')}
      onClose={onClose}
      footer={
        <>
          {formError && (
            <p className="s-error s-foot-msg" role="alert">
              {formError}
            </p>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t('adminStore.common.cancel')}
          </button>
          {/* A points-only deal has no CHF price to require; its points price is checked in save() so the admin gets a reason. */}
          <button type="button" className="btn btn--primary" onClick={save} disabled={!canSave}>
            {saving ? t('adminStore.common.saving') : editing.id ? t('adminStore.common.update') : t('adminStore.common.create')}
          </button>
        </>
      }
    >
      <div className="s-stack">
        <Field label={t('adminStore.dealForm.linkProduct')}>
          <ProductPicker products={products} selectedId={editing.product_id || null} onSelect={pickProduct} />
        </Field>

        {editing.product_id && editing.image_url && (
          <div className="s-inherit">
            <img src={editing.image_url} alt="" />
            <div style={{ minWidth: 0 }}>
              <div className="s-dim">{t('adminStore.dealForm.inheritedFrom')}</div>
              <div style={{ fontWeight: 500 }}>
                {editing.title} —{' '}
                {pointsOnly ? t('adminStore.list.pointsCost', { points: de(parseInt(editing.points_price, 10) || 0) }) : `CHF ${editing.price_chf}`}
              </div>
              <div className="s-dim">
                {editing.category}
                {editing.contract_address && <span style={{ color: 'var(--ok)' }}> · {t('adminStore.dealForm.nftAutoMint')}</span>}
              </div>
            </div>
          </div>
        )}

        <Field label={t('adminStore.dealForm.title')}>
          <input value={editing.title || ''} onChange={(e) => set('title', e.target.value)} placeholder={t('adminStore.dealForm.titlePlaceholder')} />
        </Field>
        <Field label={t('adminStore.dealForm.description')}>
          <textarea value={editing.description || ''} onChange={(e) => set('description', e.target.value)} />
        </Field>

        {/* Points-only deals have no money path, so the CHF price and points discount are removed while it is on. */}
        <div className={`s-mode${pointsOnly ? ' s-mode--on' : ''}`}>
          <label className="s-check">
            <input type="checkbox" checked={pointsOnly} onChange={(e) => set('points_only', e.target.checked)} />
            {t('adminStore.dealForm.pointsOnly')}
          </label>
          <p className="s-dim" style={{ marginTop: 6 }}>
            {pointsOnly ? t('adminStore.dealForm.pointsOnlyOnHint') : t('adminStore.dealForm.pointsOnlyOffHint')}
          </p>
        </div>

        <div className="s-grid2">
          <Field label={t('adminStore.dealForm.category')}>
            <select value={editing.category || 'accessories'} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`adminStore.dealForm.categoryOptions.${c}`)}
                </option>
              ))}
            </select>
          </Field>
          {pointsOnly ? (
            <Field label={t('adminStore.dealForm.pointsPrice')}>
              <input type="number" min="1" step="1" value={editing.points_price ?? ''} onChange={(e) => set('points_price', e.target.value)} placeholder="500" />
            </Field>
          ) : (
            <Field label={t('adminStore.dealForm.price')}>
              <input type="number" step="0.01" value={editing.price_chf || ''} onChange={(e) => set('price_chf', e.target.value)} />
            </Field>
          )}
        </div>

        {/* Percentage and resulting price are two views of one value; only the percentage is stored. */}
        {!pointsOnly && (
          <div className="s-grid2">
            <Field label={t('adminStore.dealForm.discountPercent')} hint={t('adminStore.dealForm.discountPercentHint')}>
              <input type="number" min="0" max="100" step="1" value={editing.discount_percent ?? 0} onChange={(e) => set('discount_percent', clampPercent(e.target.value))} />
            </Field>
            <Field
              label={t('adminStore.dealForm.discountedPrice')}
              hint={
                list
                  ? pct > 0
                    ? t('adminStore.dealForm.discountedPriceHint', { list: de(list, 2), pct })
                    : t('adminStore.dealForm.noDiscount')
                  : t('adminStore.dealForm.discountNeedsPrice')
              }
            >
              <input type="number" step="0.01" min="0" value={list ? discounted : ''} onChange={(e) => setFromPrice(e.target.value)} disabled={!list} />
            </Field>
          </div>
        )}

        <div className="s-grid2">
          {!pointsOnly && (
            <Field
              label={t('adminStore.dealForm.maxPointsDiscount')}
              hint={
                <span className="s-inline">
                  <span>{cap === 0 ? t('adminStore.dealForm.pointsOff') : t('adminStore.dealForm.pointsCapValue', { chf: de(Math.min(cap, full) / 100, 2) })}</span>
                  {full > 0 && cap !== full && (
                    <button type="button" className="s-linkbtn" onClick={() => set('max_points_discount', full)}>
                      {t('adminStore.dealForm.pointsCoverFull', { points: de(full) })}
                    </button>
                  )}
                  {cap > 0 && (
                    <button type="button" className="s-linkbtn s-linkbtn--muted" onClick={() => set('max_points_discount', 0)}>
                      {t('adminStore.dealForm.pointsTurnOff')}
                    </button>
                  )}
                </span>
              }
            >
              <input type="number" min="0" step="100" value={editing.max_points_discount ?? 0} onChange={(e) => set('max_points_discount', Math.max(0, parseInt(e.target.value, 10) || 0))} />
            </Field>
          )}
          <Field label={t('adminStore.dealForm.totalSpots')}>
            <input type="number" min="0" value={editing.spots_total || 0} onChange={(e) => set('spots_total', parseInt(e.target.value, 10) || 0)} />
          </Field>
        </div>

        <div>
          <Field label={t('adminStore.dealForm.imageUrl')}>
            <input value={editing.image_url || ''} onChange={(e) => set('image_url', e.target.value)} placeholder="https://..." />
          </Field>
          {/* Uploading pins the file to the club's own image host; a pasted third-party URL can expire later. */}
          <div className="s-inline" style={{ marginTop: 8 }}>
            <span className="btn s-upload" aria-disabled={uploading || undefined} style={uploading ? { opacity: 0.6 } : undefined}>
              {uploading ? t('adminStore.dealForm.imageUploading') : t('adminStore.dealForm.imageUploadButton')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                aria-label={t('adminStore.dealForm.imageUploadButton')}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void upload(file)
                }}
              />
            </span>
            <span className="s-dim">{t('adminStore.dealForm.imageUploadHint')}</span>
          </div>
          {uploadError && (
            <p className="s-error" role="alert" style={{ marginTop: 6 }}>
              {uploadError}
            </p>
          )}
          {editing.image_url && !editing.product_id && <img className="s-preview" src={editing.image_url} alt="" />}
        </div>

        <Field label={t('adminStore.dealForm.endsAt')}>
          <input type="datetime-local" value={toLocalInput(editing.ends_at)} onChange={(e) => set('ends_at', e.target.value ? new Date(e.target.value).toISOString() : null)} />
        </Field>
        <label className="s-check">
          <input type="checkbox" checked={editing.featured === true} onChange={(e) => set('featured', e.target.checked)} />
          {t('adminStore.common.featured')}
        </label>
      </div>
    </Dialog>
  )
}
