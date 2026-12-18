import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  draftToTech, KvListEditor, StringListEditor, TechTableEditor, techToDraft, type TechDraft,
} from './ListEditors';
import VariantGrid from './VariantGrid';
import {
  archiveProduct, describeError, readAsDataUri, saveProduct, SHOP_GROUPS, SHOP_STATUSES, uploadImage,
  type AdminProduct, type Kv, type ProductCard, type ProductInput, type ShopGroup, type ShopStatus,
} from './shopAdminApi';

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TEXT_MAX = 2000;
const CARD_MAX = 500;
const isImageUrl = (u: string) => u === '' || /^\/assets\/\S+$/.test(u) || /^https:\/\/\S+$/.test(u);

interface Props {
  /** null starts a new product. */
  product: AdminProduct | null;
  defaultGroup: ShopGroup;
  onClose: () => void;
  /** The list should reload; `close` says whether the editor should also close. */
  onChanged: (close: boolean) => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="sa-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export default function ProductEditor({ product, defaultGroup, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState<AdminProduct | null>(product);

  const [slug, setSlug] = useState(product?.slug ?? '');
  const [name, setName] = useState(product?.name ?? '');
  const [grp, setGrp] = useState<ShopGroup>(product?.grp ?? defaultGroup);
  const [status, setStatus] = useState<ShopStatus>(product?.status ?? 'draft');
  const [family, setFamily] = useState(product?.family ?? '');
  const [price, setPrice] = useState(String(product?.priceChf ?? 0));
  const [position, setPosition] = useState(String(product?.position ?? 0));
  const [tagline, setTagline] = useState(product?.tagline ?? '');
  const [surface, setSurface] = useState(product?.surface ?? '');
  const [core, setCore] = useState(product?.core ?? '');
  const [lead, setLead] = useState(product?.lead ?? '');
  const [binding, setBinding] = useState(product?.binding ?? '');
  const [pack, setPack] = useState(product?.pack ?? '');
  const [note, setNote] = useState(product?.note ?? '');
  const [source, setSource] = useState(product?.source ?? '');
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? '');
  const [body, setBody] = useState<string[]>(product?.body ?? []);
  const [specs, setSpecs] = useState<Kv[]>(product?.specs ?? []);
  const [extra, setExtra] = useState<Kv[]>(product?.extra ?? []);
  const [tech, setTech] = useState<TechDraft[]>(techToDraft(product?.techTable ?? null));
  const [strip, setStrip] = useState(
    product?.strip === null || product?.strip === undefined ? '' : JSON.stringify(product.strip, null, 2));
  const [card, setCard] = useState<ProductCard>(product?.card ?? {});

  const [uploading, setUploading] = useState(false);
  const [cardUploading, setCardUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cardFileInput = useRef<HTMLInputElement>(null);

  const setCardField = (k: keyof ProductCard, v: string | boolean) => setCard(c => ({ ...c, [k]: v }));

  const upload = async (file: File | undefined, apply: (url: string) => void, busy: (b: boolean) => void) => {
    if (!file) return;
    busy(true);
    setError(null);
    try {
      apply(await uploadImage(await readAsDataUri(file)));
    } catch (e) {
      setError((e as any)?.response?.data?.detail || describeError(e, t) || t('adminStore.dealForm.imageUploadFailed'));
    } finally { busy(false); }
  };

  /** The same checks as the server, so the admin sees them before saving. */
  const build = (): ProductInput | string => {
    const e = (k: string) => t(`adminStore.shop.editor.errors.${k}`);
    const s = slug.trim();
    if (!s || s.length > 80 || !SLUG_RE.test(s)) return e('slug');
    if (!name.trim() || name.trim().length > 120) return e('name');
    const priceChf = Number(price);
    if (price.trim() === '' || !Number.isFinite(priceChf) || priceChf < 0 || priceChf > 1_000_000
      || Math.abs(priceChf * 100 - Math.round(priceChf * 100)) > 1e-6) return e('price');
    const pos = Number(position);
    if (!Number.isInteger(pos) || pos < 0 || pos > 100_000) return e('position');
    for (const v of [family, tagline, surface, core, lead, binding, pack, note, source]) {
      if (v.length > TEXT_MAX) return e('textLong');
    }
    if (!isImageUrl(imageUrl.trim())) return e('image');
    if (!isImageUrl((card.img ?? '').trim())) return e('cardImage');
    for (const k of ['name', 'img', 'kicker', 'terrain', 'tone'] as const) {
      if ((card[k] ?? '').length > CARD_MAX) return e('cardLong');
    }
    if (specs.some(x => !x.k.trim()) || extra.some(x => !x.k.trim())) return e('kvKey');
    const techTable = tech.length ? draftToTech(tech) : null;
    if (tech.length && !techTable) return e('tech');
    let stripValue: unknown = null;
    if (strip.trim()) {
      try { stripValue = JSON.parse(strip); } catch { return e('strip'); }
      // A list of spec names, as the server requires (null clears it).
      if (stripValue !== null && !(Array.isArray(stripValue) && stripValue.length <= 100
        && stripValue.every(k => typeof k === 'string' && k.length >= 1 && k.length <= 200))) return e('strip');
    }
    return {
      slug: s, name: name.trim(), grp, status, family: family.trim(), priceChf, position: pos,
      tagline: tagline.trim(), surface: surface.trim(), core: core.trim(), lead: lead.trim(),
      binding: binding.trim(), pack: pack.trim(), note: note.trim(), source: source.trim(),
      imageUrl: imageUrl.trim(), body: body.map(x => x.trim()).filter(Boolean),
      specs, extra, techTable, strip: stripValue,
      card: { ...card, img: (card.img ?? '').trim() },
    };
  };

  const save = async () => {
    const input = build();
    if (typeof input === 'string') { setError(input); return; }
    setSaving(true);
    setError(null);
    try {
      const result = await saveProduct(current?.id ?? null, input);
      if (current) {
        onChanged(true);
      } else {
        // Stay open: variants can only be added to a product that exists.
        setCurrent({ ...result, variants: result.variants ?? [] });
        setSaved(true);
        onChanged(false);
      }
    } catch (e) {
      setError(describeError(e, t));
    } finally { setSaving(false); }
  };

  const archive = async () => {
    if (!current || !window.confirm(t('adminStore.shop.editor.archiveConfirm', { name: current.name }))) return;
    setSaving(true);
    setError(null);
    try {
      await archiveProduct(current.id);
      onChanged(true);
    } catch (e) {
      setError(describeError(e, t));
      setSaving(false);
    }
  };

  const text = (label: string, value: string, set: (v: string) => void, opts?: { area?: boolean; max?: number }) => (
    <label className="sa-field">
      <span className="sa-l">{label}</span>
      {opts?.area
        ? <textarea className="sa-in sa-ta" value={value} maxLength={opts.max ?? TEXT_MAX} onChange={e => set(e.target.value)} />
        : <input className="sa-in" value={value} maxLength={opts?.max ?? TEXT_MAX} onChange={e => set(e.target.value)} />}
    </label>
  );

  const L = (k: string) => t(`adminStore.shop.editor.${k}`);

  return (
    <div className="sa-ov" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sa-dialog" onClick={e => e.stopPropagation()}>
        <div className="sa-dhead">
          <div className="sa-dtitle">{current ? t('adminStore.shop.editor.editTitle', { name: current.name }) : L('newTitle')}</div>
          <button type="button" className="sa-x" onClick={onClose} aria-label={t('adminStore.common.cancel')}>×</button>
        </div>

        {saved && <div className="sa-notice" role="status">{L('createdNotice')}</div>}

        <Section title={L('basics')}>
          <div className="sa-three">
            {text(L('name'), name, setName, { max: 120 })}
            {text(L('slug'), slug, v => setSlug(v.toLowerCase()), { max: 80 })}
            {text(L('family'), family, setFamily)}
          </div>
          <div className="sa-four">
            <label className="sa-field">
              <span className="sa-l">{L('group')}</span>
              <select className="sa-in" value={grp} onChange={e => setGrp(e.target.value as ShopGroup)}>
                {SHOP_GROUPS.map(g => <option key={g} value={g}>{t(`adminStore.shop.groups.${g}`)}</option>)}
              </select>
            </label>
            <label className="sa-field">
              <span className="sa-l">{L('status')}</span>
              <select className="sa-in" value={status} onChange={e => setStatus(e.target.value as ShopStatus)}>
                {SHOP_STATUSES.filter(s => s !== 'archived' || current?.status === 'archived').map(s =>
                  <option key={s} value={s}>{t(`adminStore.shop.status.${s}`)}</option>)}
              </select>
            </label>
            <label className="sa-field">
              <span className="sa-l">{L('price')}</span>
              <input className="sa-in" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} />
            </label>
            <label className="sa-field">
              <span className="sa-l">{L('position')}</span>
              <input className="sa-in" inputMode="numeric" value={position} onChange={e => setPosition(e.target.value)} />
            </label>
          </div>
          {text(L('tagline'), tagline, setTagline)}
          {text(L('lead'), lead, setLead, { area: true })}
        </Section>

        <Section title={L('image')}>
          <div className="sa-imgrow">
            <div className="sa-imgprev">{imageUrl ? <img src={imageUrl} alt="" /> : <span>{L('noImage')}</span>}</div>
            <div className="sa-imgfields">
              {text(L('imageUrl'), imageUrl, setImageUrl)}
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden
                onChange={e => { upload(e.target.files?.[0], setImageUrl, setUploading); e.target.value = ''; }} />
              <button type="button" className="sa-btn sa-btn-sm" disabled={uploading} onClick={() => fileInput.current?.click()}>
                {uploading ? L('uploading') : L('upload')}
              </button>
            </div>
          </div>
        </Section>

        <Section title={L('story')}>
          <div className="sa-l">{L('body')}</div>
          <StringListEditor value={body} onChange={setBody} addLabel={L('addParagraph')} />
          <div className="sa-l sa-mt">{L('specs')}</div>
          <KvListEditor value={specs} onChange={setSpecs} addLabel={L('addSpec')} />
          <div className="sa-l sa-mt">{L('extra')}</div>
          <KvListEditor value={extra} onChange={setExtra} addLabel={L('addSpec')} />
          <div className="sa-l sa-mt">{L('techTable')}</div>
          <TechTableEditor value={tech} onChange={setTech} addLabel={L('addTechRow')} />
        </Section>

        <Section title={L('details')}>
          <div className="sa-two">
            {text(L('surface'), surface, setSurface)}
            {text(L('core'), core, setCore)}
            {text(L('binding'), binding, setBinding)}
            {text(L('pack'), pack, setPack)}
            {text(L('note'), note, setNote)}
            {text(L('source'), source, setSource)}
          </div>
          <label className="sa-field">
            <span className="sa-l">{L('strip')}</span>
            <textarea className="sa-in sa-ta sa-mono" value={strip} onChange={e => setStrip(e.target.value)} spellCheck={false} />
          </label>
        </Section>

        <Section title={L('card')}>
          <div className="sa-two">
            {text(L('cardName'), card.name ?? '', v => setCardField('name', v), { max: CARD_MAX })}
            {text(L('cardKicker'), card.kicker ?? '', v => setCardField('kicker', v), { max: CARD_MAX })}
            {text(L('cardTerrain'), card.terrain ?? '', v => setCardField('terrain', v), { max: CARD_MAX })}
            {text(L('cardTone'), card.tone ?? '', v => setCardField('tone', v), { max: CARD_MAX })}
          </div>
          <div className="sa-imgrow">
            <div className="sa-imgprev sa-imgprev-sm">{card.img ? <img src={card.img} alt="" /> : <span>{L('noImage')}</span>}</div>
            <div className="sa-imgfields">
              {text(L('cardImage'), card.img ?? '', v => setCardField('img', v), { max: CARD_MAX })}
              <input ref={cardFileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden
                onChange={e => { upload(e.target.files?.[0], u => setCardField('img', u), setCardUploading); e.target.value = ''; }} />
              <button type="button" className="sa-btn sa-btn-sm" disabled={cardUploading} onClick={() => cardFileInput.current?.click()}>
                {cardUploading ? L('uploading') : L('upload')}
              </button>
            </div>
          </div>
          <label className="sa-check-line">
            <input type="checkbox" checked={card.isNew === true} onChange={e => setCardField('isNew', e.target.checked)} />
            {L('cardNew')}
          </label>
        </Section>

        {error && <div className="sa-error" role="alert">{error}</div>}
        <div className="sa-actions">
          {current && current.status !== 'archived' && (
            <button type="button" className="sa-btn danger sa-push" onClick={archive} disabled={saving}>{L('archive')}</button>
          )}
          <button type="button" className="sa-btn" onClick={onClose}>{t('adminStore.common.cancel')}</button>
          <button type="button" className="sa-btn-primary" onClick={save} disabled={saving || uploading || cardUploading}>
            {saving ? t('adminStore.common.saving') : current ? t('adminStore.common.update') : t('adminStore.common.create')}
          </button>
        </div>

        <Section title={L('variants')}>
          {current ? (
            <VariantGrid productId={current.id} productName={current.name} variants={current.variants}
              onChanged={() => onChanged(false)} />
          ) : (
            <div className="sa-empty">{L('variantsAfterSave')}</div>
          )}
        </Section>
      </div>
    </div>
  );
}
