import { useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { mainAsset } from '../../lib/mainAsset'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { EmptyState } from '../../ui/EmptyState'
import { Field } from '../../ui/Field'
import { useToast } from '../../ui/Toast'
import { draftToTech, KvListEditor, StringListEditor, TechTableEditor, techToDraft, type TechDraft } from './ListEditors'
import { ImageField } from './ImageField'
import VariantGrid from './VariantGrid'
import {
  ARRIVALS_SETTINGS,
  archiveProduct,
  describeError,
  readAsDataUri,
  saveProduct,
  SHOP_GROUPS,
  SHOP_STATUSES,
  uploadImage,
  type AdminProduct,
  type Kv,
  type ProductCard,
  type ProductInput,
  type ShopGroup,
  type ArrivalsSetting,
  type ShopStatus,
} from './shopApi'
import './main.css'

/** Extra images besides the main one; the server takes at most 4 (5 in all). */
const GALLERY_MAX = 4

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const TEXT_MAX = 2000
const CARD_MAX = 500
const isImageUrl = (u: string) => u === '' || /^\/assets\/\S+$/.test(u) || /^https:\/\/\S+$/.test(u)

interface Props {
  /** null starts a new product. */
  product: AdminProduct | null
  defaultGroup: ShopGroup
  onClose: () => void
  /** The list should reload; `close` says whether the editor should also close. */
  onChanged: (close: boolean) => void
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}

export default function ProductEditor({ product, defaultGroup, onClose, onChanged }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const [current, setCurrent] = useState<AdminProduct | null>(product)

  const [slug, setSlug] = useState(product?.slug ?? '')
  const [name, setName] = useState(product?.name ?? '')
  const [grp, setGrp] = useState<ShopGroup>(product?.grp ?? defaultGroup)
  const [status, setStatus] = useState<ShopStatus>(product?.status ?? 'draft')
  const [family, setFamily] = useState(product?.family ?? '')
  const [price, setPrice] = useState(String(product?.priceChf ?? 0))
  const [position, setPosition] = useState(String(product?.position ?? 0))
  const [tagline, setTagline] = useState(product?.tagline ?? '')
  const [surface, setSurface] = useState(product?.surface ?? '')
  const [core, setCore] = useState(product?.core ?? '')
  const [lead, setLead] = useState(product?.lead ?? '')
  const [binding, setBinding] = useState(product?.binding ?? '')
  const [pack, setPack] = useState(product?.pack ?? '')
  const [note, setNote] = useState(product?.note ?? '')
  const [source, setSource] = useState(product?.source ?? '')
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '')
  const [gallery, setGallery] = useState<string[]>(product?.gallery ?? [])
  const [arrivals, setArrivals] = useState<ArrivalsSetting>(product?.arrivals ?? 'auto')
  const [galleryBusy, setGalleryBusy] = useState(0)
  const [body, setBody] = useState<string[]>(product?.body ?? [])
  const [specs, setSpecs] = useState<Kv[]>(product?.specs ?? [])
  const [extra, setExtra] = useState<Kv[]>(product?.extra ?? [])
  const [tech, setTech] = useState<TechDraft[]>(techToDraft(product?.techTable ?? null))
  const [strip, setStrip] = useState(product?.strip === null || product?.strip === undefined ? '' : JSON.stringify(product.strip, null, 2))
  const [card, setCard] = useState<ProductCard>(product?.card ?? {})

  const [uploading, setUploading] = useState(false)
  const [cardUploading, setCardUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const cardFileInput = useRef<HTMLInputElement>(null)

  const setCardField = (k: keyof ProductCard, v: string | boolean) => setCard((c) => ({ ...c, [k]: v }))

  const upload = async (file: File | undefined, apply: (url: string) => void, busy: (b: boolean) => void) => {
    if (!file) return
    busy(true)
    setError(null)
    try {
      apply(await uploadImage(await readAsDataUri(file)))
    } catch (e) {
      setError(describeError(e, t, 'adminStore.dealForm.imageUploadFailed'))
    } finally {
      busy(false)
    }
  }

  /** The same checks as the server, so the admin sees them before saving. */
  const build = (): ProductInput | string => {
    const e = (k: string) => t(`adminStore.shop.editor.errors.${k}`)
    const s = slug.trim()
    if (!s || s.length > 80 || !SLUG_RE.test(s)) return e('slug')
    if (!name.trim() || name.trim().length > 120) return e('name')
    const priceChf = Number(price)
    if (price.trim() === '' || !Number.isFinite(priceChf) || priceChf < 0 || priceChf > 1_000_000 || Math.abs(priceChf * 100 - Math.round(priceChf * 100)) > 1e-6) {
      return e('price')
    }
    const pos = Number(position)
    if (!Number.isInteger(pos) || pos < 0 || pos > 100_000) return e('position')
    for (const v of [family, tagline, surface, core, lead, binding, pack, note, source]) {
      if (v.length > TEXT_MAX) return e('textLong')
    }
    if (!isImageUrl(imageUrl.trim())) return e('image')
    const extras = gallery.map((u) => u.trim()).filter(Boolean)
    if (!extras.every(isImageUrl)) return e('image')
    if (!isImageUrl((card.img ?? '').trim())) return e('cardImage')
    for (const k of ['name', 'img', 'kicker', 'terrain', 'tone'] as const) {
      if ((card[k] ?? '').length > CARD_MAX) return e('cardLong')
    }
    if (specs.some((x) => !x.k.trim()) || extra.some((x) => !x.k.trim())) return e('kvKey')
    const techTable = tech.length ? draftToTech(tech) : null
    if (tech.length && !techTable) return e('tech')
    let stripValue: unknown = null
    if (strip.trim()) {
      try {
        stripValue = JSON.parse(strip)
      } catch {
        return e('strip')
      }
      // A list of spec names, as the server requires (null clears it).
      if (stripValue !== null && !(Array.isArray(stripValue) && stripValue.length <= 100 && stripValue.every((k) => typeof k === 'string' && k.length >= 1 && k.length <= 200))) {
        return e('strip')
      }
    }
    return {
      slug: s,
      name: name.trim(),
      grp,
      status,
      family: family.trim(),
      priceChf,
      position: pos,
      tagline: tagline.trim(),
      surface: surface.trim(),
      core: core.trim(),
      lead: lead.trim(),
      binding: binding.trim(),
      pack: pack.trim(),
      note: note.trim(),
      source: source.trim(),
      imageUrl: imageUrl.trim(),
      gallery: extras,
      arrivals,
      body: body.map((x) => x.trim()).filter(Boolean),
      specs,
      extra,
      techTable,
      strip: stripValue,
      card: { ...card, img: (card.img ?? '').trim() },
    }
  }

  const save = async () => {
    const input = build()
    if (typeof input === 'string') {
      setError(input)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const result = await saveProduct(current?.id ?? null, input)
      toast(t('admin.app.saved'))
      if (current) {
        onChanged(true)
      } else {
        // Stay open: variants can only be added to a product that exists.
        setCurrent({ ...result, variants: result.variants ?? [] })
        setSaved(true)
        onChanged(false)
      }
    } catch (e) {
      setError(describeError(e, t))
    } finally {
      setSaving(false)
    }
  }

  /** Errors stay on the editor; the confirm dialog always closes afterwards. */
  const archive = async () => {
    if (!current) return
    setSaving(true)
    setError(null)
    try {
      await archiveProduct(current.id)
      setArchiving(false)
      onChanged(true)
    } catch (e) {
      setArchiving(false)
      setError(describeError(e, t, 'admin.errors.removeFailed'))
      setSaving(false)
    }
  }

  const text = (label: string, value: string, set: (v: string) => void, opts?: { area?: boolean; max?: number; mono?: boolean }) => (
    <Field label={label}>
      {opts?.area ? (
        <textarea className={opts.mono ? 'm-ta-mono' : undefined} value={value} maxLength={opts.max ?? TEXT_MAX} onChange={(e) => set(e.target.value)} spellCheck={opts.mono ? false : undefined} />
      ) : (
        <input value={value} maxLength={opts?.max ?? TEXT_MAX} onChange={(e) => set(e.target.value)} />
      )}
    </Field>
  )

  const L = (k: string) => t(`adminStore.shop.editor.${k}`)

  return (
    <Dialog
      wide
      title={current ? t('adminStore.shop.editor.editTitle', { name: current.name }) : L('newTitle')}
      onClose={onClose}
      footer={
        <>
          {error && (
            <p className="m-error m-foot-msg" role="alert">
              {error}
            </p>
          )}
          {current && current.status !== 'archived' && (
            <button type="button" className="btn" style={{ color: 'var(--danger)', marginRight: error ? 0 : 'auto' }} onClick={() => setArchiving(true)} disabled={saving}>
              {L('archive')}
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t('adminStore.common.cancel')}
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving || uploading || cardUploading || galleryBusy > 0}>
            {saving ? t('adminStore.common.saving') : current ? t('adminStore.common.update') : t('adminStore.common.create')}
          </button>
        </>
      }
    >
      {saved && (
        <p className="m-note" role="status" style={{ marginBottom: 16 }}>
          {L('createdNotice')}
        </p>
      )}

      <Section title={L('basics')}>
        <div className="m-grid3">
          {text(L('name'), name, setName, { max: 120 })}
          {text(L('slug'), slug, (v) => setSlug(v.toLowerCase()), { max: 80 })}
          {text(L('family'), family, setFamily)}
        </div>
        <div className="m-grid4">
          <Field label={L('group')}>
            <select value={grp} onChange={(e) => setGrp(e.target.value as ShopGroup)}>
              {SHOP_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {t(`adminStore.shop.groups.${g}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={L('status')}>
            <select value={status} onChange={(e) => setStatus(e.target.value as ShopStatus)}>
              {SHOP_STATUSES.filter((s) => s !== 'archived' || current?.status === 'archived').map((s) => (
                <option key={s} value={s}>
                  {t(`adminStore.shop.status.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={L('price')}>
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={L('position')}>
            <input inputMode="numeric" value={position} onChange={(e) => setPosition(e.target.value)} />
          </Field>
        </div>
        {text(L('tagline'), tagline, setTagline)}
        {text(L('lead'), lead, setLead, { area: true })}
        <Field label={t('adminStore.shop.arrivals.label')} hint={t('adminStore.shop.arrivals.hint')}>
          <select value={arrivals} onChange={(e) => setArrivals(e.target.value as ArrivalsSetting)}>
            {ARRIVALS_SETTINGS.map((a) => (
              <option key={a} value={a}>
                {t(`adminStore.shop.arrivals.${a}`)}
              </option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title={L('image')}>
        <div className="m-imglist">
        <p className="m-imghint">{L('imagesHint')}</p>
        <ImageField label={L('mainImage')} value={imageUrl} onChange={setImageUrl} onError={setError} onBusy={setUploading} />
        {gallery.map((u, i) => (
          <ImageField
            key={i}
            label={t('adminStore.shop.editor.imageN', { n: i + 2 })}
            value={u}
            onChange={(v) => setGallery((g) => g.map((x, j) => (j === i ? v : x)))}
            onError={setError}
            onBusy={(b) => setGalleryBusy((n) => n + (b ? 1 : -1))}
            onRemove={() => setGallery((g) => g.filter((_, j) => j !== i))}
          />
        ))}
        {gallery.length < GALLERY_MAX && (
          <button type="button" className="btn btn--sm" onClick={() => setGallery((g) => [...g, ''])}>
            {t('adminStore.shop.editor.addImage', { n: gallery.length + 1, max: GALLERY_MAX + 1 })}
          </button>
        )}        </div>

      </Section>

      <Section title={L('story')}>
        <p className="m-label">{L('body')}</p>
        <StringListEditor value={body} onChange={setBody} addLabel={L('addParagraph')} />
        <p className="m-label">{L('specs')}</p>
        <KvListEditor value={specs} onChange={setSpecs} addLabel={L('addSpec')} />
        <p className="m-label">{L('extra')}</p>
        <KvListEditor value={extra} onChange={setExtra} addLabel={L('addSpec')} />
        <p className="m-label">{L('techTable')}</p>
        <TechTableEditor value={tech} onChange={setTech} addLabel={L('addTechRow')} />
      </Section>

      <Section title={L('details')}>
        <div className="m-grid2">
          {text(L('surface'), surface, setSurface)}
          {text(L('core'), core, setCore)}
          {text(L('binding'), binding, setBinding)}
          {text(L('pack'), pack, setPack)}
          {text(L('note'), note, setNote)}
          {text(L('source'), source, setSource)}
        </div>
        {text(L('strip'), strip, setStrip, { area: true, mono: true, max: 100_000 })}
      </Section>

      <Section title={L('card')}>
        <div className="m-grid2">
          {text(L('cardName'), card.name ?? '', (v) => setCardField('name', v), { max: CARD_MAX })}
          {text(L('cardKicker'), card.kicker ?? '', (v) => setCardField('kicker', v), { max: CARD_MAX })}
          {text(L('cardTerrain'), card.terrain ?? '', (v) => setCardField('terrain', v), { max: CARD_MAX })}
          {text(L('cardTone'), card.tone ?? '', (v) => setCardField('tone', v), { max: CARD_MAX })}
        </div>
        <div className="m-imgrow">
          <div className="m-imgprev m-imgprev--sm">{card.img ? <img src={mainAsset(card.img)} alt="" /> : <span>{L('noImage')}</span>}</div>
          <div className="m-imgfields">
            {text(L('cardImage'), card.img ?? '', (v) => setCardField('img', v), { max: CARD_MAX })}
            <input
              ref={cardFileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              aria-label={L('upload')}
              onChange={(e) => {
                upload(e.target.files?.[0], (u) => setCardField('img', u), setCardUploading)
                e.target.value = ''
              }}
            />
            <button type="button" className="btn btn--sm" disabled={cardUploading} onClick={() => cardFileInput.current?.click()}>
              {cardUploading ? L('uploading') : L('upload')}
            </button>
          </div>
        </div>
        <label className="m-check" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={card.isNew === true} onChange={(e) => setCardField('isNew', e.target.checked)} />
          {L('cardNew')}
        </label>
      </Section>

      <Section title={L('variants')}>
        {current ? (
          <VariantGrid productId={current.id} productName={current.name} variants={current.variants} onChanged={() => onChanged(false)} />
        ) : (
          <EmptyState title={L('variantsAfterSave')} />
        )}
      </Section>

      {archiving && current && (
        <ConfirmDialog
          danger
          title={L('archive')}
          body={t('adminStore.shop.editor.archiveConfirm', { name: current.name })}
          confirmLabel={L('archive')}
          onCancel={() => setArchiving(false)}
          onConfirm={archive}
        />
      )}
    </Dialog>
  )
}
