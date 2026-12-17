'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useBag } from '@/components/bag/BagProvider'
import Magnetic from '@/components/site/Magnetic'
import { lineFor } from '@/lib/bag'
import { addableVariant, choose, findVariant, galleryImages, pillSoldOut, soldOut, variantDims, variantLengths, type Choice, type Product, type Variant } from '@/lib/product'

const GLOSS = {
  waist: 'The width of the ski underfoot. Narrower gets on edge faster; wider floats better in soft snow.',
  radius: 'The arc the sidecut wants to carve. A smaller number turns tighter; a larger one holds a longer, faster line.',
  weight: 'As published in the zai collection booklet.',
  shoveltail: 'Width at the tip and at the tail. A wider shovel starts the turn earlier; a wider tail finishes it with more grip.',
}

const price = (n: number) => `CHF ${n.toLocaleString('de-CH')}`

/** zai does not sell skis online: a ski is asked for through the ski request form. */
const inquireHref = (p: Product) => `/ski-request?ski=${encodeURIComponent(p.slug)}`

/** The short inline prompt for whatever the visitor still has to choose, or null when the choice is complete. */
function missingPrompt(p: Product, c: Choice): string | null {
  if (findVariant(p, c)) return null
  const dims = variantDims(p)
  if (dims.includes('length')) return 'Choose a length'
  const needSize = dims.includes('size') && !c.size
  const needColour = dims.includes('colour') && !c.colour
  if (needSize && needColour) return 'Choose a size and a colour'
  return needSize ? 'Choose a size' : 'Choose a colour'
}

/** The middle length, or the in-stock length nearest to it. */
function defaultLength(p: Product): number | null {
  const lengths = variantLengths(p)
  if (!lengths.length) return null
  const mid = Math.floor(lengths.length / 2)
  const byDistance = lengths.map((l, i) => ({ l, d: Math.abs(i - mid) })).sort((a, b) => a.d - b.d)
  return (byDistance.find(({ l }) => !pillSoldOut(p, 'length', l)) ?? byDistance[0]).l
}

/** The price to show: the chosen variant's, else the lowest on offer, else the product's. */
function shownPrice(p: Product, v: Variant | undefined): number {
  if (v) return v.price
  return p.variants.length ? Math.min(...p.variants.map((x) => x.price)) : p.price
}

export default function ProductView({ p, related }: { p: Product; related: Product[] }) {
  const { add, open } = useBag()
  const [len, setLen] = useState<number | null>(() => defaultLength(p))
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [tried, setTried] = useState(false)

  const choice: Choice = { length: len, size, colour }
  const variant = findVariant(p, choice)
  // Skis are inquired about, not bought: stock and "choose a length" do not apply.
  const inquire = p.group === 'ski'
  const out = !inquire && soldOut(p)
  const msg = out || inquire ? null : missingPrompt(p, choice) ?? (variant && !variant.inStock ? 'Sold out — choose another' : null)

  const addToBag = () => {
    const v = addableVariant(p, choice)
    if (!v) {
      if (out) return
      setTried(true)
      document.querySelector('.ph2__actions')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    add(lineFor(p, v))
    open()
  }

  /** Picks a size or colour; a now-impossible value of the other dimension is cleared (see choose). */
  const pickSoft = (dim: 'size' | 'colour', value: string) => {
    const next = choose(p, choice, dim, value)
    setSize(next.size ?? '')
    setColour(next.colour ?? '')
  }

  const hero: HeroProps = { p, variant, out, len, setLen, size, colour, pickSoft, msg: tried ? msg : null, onAdd: addToBag, inquire }
  return (
    <>
      <ProductHero {...hero} />
      <ProductStory p={p} />
      <TechData p={p} len={len} setLen={setLen} />
      <Included p={p} />
      <RelatedSkis related={related} />
      <BuyBar p={p} variant={variant} out={out} msg={msg} onAdd={addToBag} inquire={inquire} />
    </>
  )
}

interface HeroProps {
  p: Product
  variant: Variant | undefined
  /** Nothing of this product is in stock. */
  out: boolean
  len: number | null
  setLen: (n: number) => void
  size: string
  colour: string
  pickSoft: (dim: 'size' | 'colour', value: string) => void
  msg: string | null
  onAdd: () => void
  /** A ski: Inquire ski and Find a zai dealer instead of Add to bag. */
  inquire: boolean
}

function ProductHero(props: HeroProps) {
  const { p } = props
  return p.table?.length && variantLengths(p).length ? <HeroSki {...props} /> : <HeroSoft {...props} />
}

/** The main image, with a row of thumbnails once the product has more than one image. */
function HeroGallery({ p }: { p: Product }) {
  const imgs = galleryImages(p)
  const [cur, setCur] = useState(0)
  const src = imgs[Math.min(cur, imgs.length - 1)] ?? p.img
  const isPhoto = (u: string) => u.endsWith('.jpg')
  return (
    <div className="ph2__media">
      <div className={`ph2__visual${isPhoto(src) ? ' ph2__visual--photo' : ''}`}>
        <img src={src} alt={p.name} className="ph2__img" />
      </div>
      {imgs.length > 1 && (
        <div className="ph2__thumbs">
          {imgs.map((u, i) => (
            <button
              key={u}
              type="button"
              className={`ph2__thumb${u === src ? ' is-on' : ''}${isPhoto(u) ? ' ph2__thumb--photo' : ''}`}
              onClick={() => setCur(i)}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={u === src}
            >
              <img src={u} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function HeroShell({ p, variant, out, strip, config, variants, msg, onAdd, inquire }: Pick<HeroProps, 'p' | 'variant' | 'out' | 'msg' | 'onAdd' | 'inquire'> & { strip: { k: string; v: string }[]; config?: React.ReactNode; variants?: React.ReactNode }) {
  const back = p.group === 'apparel' ? '/collection#apparel' : p.group === 'acc' ? '/collection#accessories' : '/collection#ski'
  return (
    <section className="ph2">
      <div className="container">
        <Link className="mono ph2__back" href={back}>← Collection</Link>
        <div className="ph2__grid">
          <div className="ph2__text">
            <h1 className="display ph2__name">{p.name}</h1>
            <p className="ph2__tag editorial">{p.tagline}</p>
            <p className="ph2__lead">{p.lead}</p>
            <div className="ph2__price">
              <span className="mono ph2__price-k">from</span>
              <span className="display ph2__price-v">{price(shownPrice(p, variant))}</span>
            </div>
            {!inquire && variant?.inStock && variant.low && <p className="mono ph2__low">only a few left</p>}
            {variants}
            <div className="ph2__actions">
              {inquire ? (
                <>
                  <Magnetic><Link className="btn btn--solid ph2__cta" href={inquireHref(p)}>Inquire ski</Link></Magnetic>
                  <Link className="btn ph2__cta" href="/dealers">Find a zai dealer →</Link>
                </>
              ) : (
                <>
                  <Magnetic><button type="button" className="btn btn--solid ph2__cta" onClick={onAdd} disabled={out}>{out ? 'Sold out' : 'Add to bag'}</button></Magnetic>
                  <Link className="btn ph2__cta" href="/events">Meet us at an event →</Link>
                </>
              )}
            </div>
            {inquire && <Link className="mono ph2__event" href="/events">Test it at an event →</Link>}
            {msg && <p className="mono ph2__msg" role="alert">{msg}</p>}
          </div>
          <HeroGallery p={p} />
        </div>
        {config}
        {!config && strip.length > 1 && (
          <div className="ph2__strip" style={{ gridTemplateColumns: `repeat(${strip.length}, minmax(0,1fr))` }}>
            {strip.map((s) => <div key={s.k}><span className="mono">{s.k}</span><b>{s.v}</b></div>)}
          </div>
        )}
      </div>
    </section>
  )
}

function stripSpecs(p: Product) {
  if (!p.strip) return []
  const specs = p.specs ?? []
  return p.strip.map((k) => specs.find((s) => s.k === k)).filter((s): s is { k: string; v: string } => !!s)
}

/** A variant pill; a value with nothing left in stock in any combination is disabled and says so. */
function Pill({ on, out, onPick, children }: { on: boolean; out: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`pd-pill${on ? ' is-on' : ''}`} onClick={onPick} aria-pressed={on} disabled={out}>
      {children}{out && <span className="pd-pill__out">sold out</span>}
    </button>
  )
}

function Pills({ label, options, value, isOut, onPick }: { label: string; options: string[]; value: string; isOut: (o: string) => boolean; onPick: (v: string) => void }) {
  return (
    <div>
      <span className="mono pd-cfg__label">{label}</span>
      <div className="pd-cfg__pills">
        {options.map((o) => (
          <Pill key={o} on={o === value} out={isOut(o)} onPick={() => onPick(o)}>{o}</Pill>
        ))}
      </div>
    </div>
  )
}

function HeroSoft({ p, variant, out, size, colour, pickSoft, msg, onAdd, inquire }: HeroProps) {
  const hasChoice = !!p.sizes?.length || !!p.colours?.length
  return (
    <HeroShell
      p={p}
      variant={variant}
      out={out}
      strip={stripSpecs(p)}
      msg={msg}
      onAdd={onAdd}
      inquire={inquire}
      variants={hasChoice ? (
        <div className="pd-var">
          {!!p.sizes?.length && <Pills label="size" options={p.sizes} value={size} isOut={(o) => pillSoldOut(p, 'size', o)} onPick={(o) => pickSoft('size', o)} />}
          {!!p.colours?.length && <Pills label="colour" options={p.colours} value={colour} isOut={(o) => pillSoldOut(p, 'colour', o)} onPick={(o) => pickSoft('colour', o)} />}
        </div>
      ) : undefined}
    />
  )
}

function Spec({ k, v, tip }: { k: string; v: string; tip?: string }) {
  return (
    <div className="pd-read__item">
      <span className="mono pd-read__k">{k}{tip && <i className="pd-tip" tabIndex={0} role="note"><span className="pd-tip__b">{tip}</span></i>}</span>
      <b className="pd-read__v">{v}</b>
    </div>
  )
}

function HeroSki({ p, variant, out, len, setLen, msg, onAdd, inquire }: HeroProps) {
  const table = p.table!
  const lengths = variantLengths(p)
  const row = table.find((r) => r.l === len) || table[0]
  const one = lengths.length === 1
  return (
    <HeroShell
      p={p}
      variant={variant}
      out={out}
      strip={[]}
      msg={msg}
      onAdd={onAdd}
      inquire={inquire}
      config={(
        <div className="pd-cfg">
          <div className="pd-cfg__lengths">
            <span className="mono pd-cfg__label">length{one ? '' : ' — cm'}</span>
            {one ? (
              <p className="pd-cfg__single">Built in one length only — {lengths[0]} cm.</p>
            ) : (
              <div className="pd-cfg__pills">
                {lengths.map((l) => (
                  <Pill key={l} on={l === len} out={!inquire && pillSoldOut(p, 'length', l)} onPick={() => setLen(l)}>{l}</Pill>
                ))}
              </div>
            )}
            {!one && <a className="mono pd-cfg__help" href={`mailto:info@zai.ch?subject=${encodeURIComponent(`Length advice — ${p.name}`)}`}>Not sure which length? Ask us →</a>}
          </div>
          <div className="pd-read">
            <Spec k="waist" v={`${row.w[1]} mm`} tip={GLOSS.waist} />
            <Spec k="radius" v={`${row.r[1]} m`} tip={GLOSS.radius} />
            <Spec k="weight" v={`${row.g} g`} tip={GLOSS.weight} />
            <Spec k="shovel / tail" v={`${row.w[0]} / ${row.w[2]} mm`} tip={GLOSS.shoveltail} />
          </div>
        </div>
      )}
    />
  )
}

function BuyBar({ p, variant, out, msg, onAdd, inquire }: { p: Product; variant: Variant | undefined; out: boolean; msg: string | null; onAdd: () => void; inquire: boolean }) {
  const [on, setOn] = useState(false)
  const st = useRef(false)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const v = window.scrollY > window.innerHeight * 0.85
      if (v !== st.current) { st.current = v; setOn(v) }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  const label = variant && (inquire || variant.inStock) && variant.label !== '—' ? variant.label : ''
  return (
    <div className={`pd-bar${on ? ' is-on' : ''}`} aria-hidden={!on}>
      <div className="container pd-bar__in">
        <div className="pd-bar__id">
          <span className="display pd-bar__name">{p.name}</span>
          {out ? <span className="mono pd-bar__len pd-bar__msg">sold out</span>
            : label ? <span className="mono pd-bar__len">{label}</span>
              : msg && <span className="mono pd-bar__len pd-bar__msg">{msg}</span>}
        </div>
        <div className="pd-bar__end">
          <span className="mono pd-bar__price">{price(shownPrice(p, variant))}</span>
          {inquire ? (
            <Link className="btn btn--accent pd-bar__cta" tabIndex={on ? 0 : -1} href={inquireHref(p)}>Inquire ski</Link>
          ) : (
            <button type="button" className="btn btn--accent pd-bar__cta" tabIndex={on ? 0 : -1} onClick={onAdd} disabled={out}>{out ? 'Sold out' : 'Add to bag'}</button>
          )}
        </div>
      </div>
    </div>
  )
}

function ProductStory({ p }: { p: Product }) {
  return (
    <section className="section section--dark pd-story">
      <div className="container pd-story__grid">
        <div className="pd-story__side">
          <div className="pd-story__kv"><span className="mono">surface</span><b>{p.surface}</b></div>
          <div className="pd-story__kv"><span className="mono">construction</span><b>{p.core}</b></div>
          {(p.extra || []).map((x) => <div key={x.k} className="pd-story__kv"><span className="mono">{x.k}</span><b>{x.v}</b></div>)}
        </div>
        <div className="pd-story__body reveal">
          {p.body.map((t, i) => <p key={i}>{t}</p>)}
          {p.note && <p className="pd-story__note mono">{p.note}</p>}
        </div>
      </div>
    </section>
  )
}

function TechData({ p, len, setLen }: { p: Product; len: number | null; setLen: (n: number) => void }) {
  if (!p.table?.length) {
    const rows = (p.specs ?? []).filter((s) => !(p.strip || []).includes(s.k))
    if (!rows.length) return null
    return (
      <section className="section pd-tech">
        <div className="container">
          <div className="pd-tech__head">
            <h2 className="display pd-tech__title">Details</h2>
            {p.source && <span className="mono pd-tech__src">{p.source}</span>}
          </div>
          <dl className="pd-spec">
            {rows.map((s) => (
              <div key={s.k} className="pd-spec__row">
                <dt className="mono">{s.k}</dt>
                <dd>{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    )
  }
  const lengths = variantLengths(p)
  // A row selects its length when that length is on sale and in stock.
  const pick = (l: number) => { if (lengths.includes(l) && !pillSoldOut(p, 'length', l)) setLen(l) }
  return (
    <section className="section pd-tech">
      <div className="container">
        <div className="pd-tech__head">
          <h2 className="display pd-tech__title">Technical data</h2>
          {p.source && <span className="mono pd-tech__src">{p.source}</span>}
        </div>
        <div className="pd-tech__scroll">
          <table className="pd-tech__table">
            <thead>
              <tr>
                <th className="mono">length</th>
                <th className="mono">width front</th>
                <th className="mono">width centre</th>
                <th className="mono">width end</th>
                <th className="mono">radius front</th>
                <th className="mono">radius centre</th>
                <th className="mono">radius end</th>
                <th className="mono">weight</th>
              </tr>
            </thead>
            <tbody>
              {p.table.map((r) => (
                <tr key={r.l} className={r.l === len ? 'is-on' : ''} onClick={() => pick(r.l)}>
                  <td>{r.l} cm</td>
                  <td>{r.w[0]} mm</td>
                  <td>{r.w[1]} mm</td>
                  <td>{r.w[2]} mm</td>
                  <td>{r.r[0]} m</td>
                  <td>{r.r[1]} m</td>
                  <td>{r.r[2]} m</td>
                  <td>{r.g} g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

function Included({ p }: { p: Product }) {
  if (!p.binding && !p.pack) return null
  return (
    <section className="section pd-inc">
      <div className="container pd-inc__grid">
        {p.binding && (
          <div>
            <span className="mono pd-inc__k">binding</span>
            <p>{p.binding}</p>
          </div>
        )}
        {p.pack && (
          <div>
            <span className="mono pd-inc__k">{p.group === 'ski' ? 'included' : 'good to know'}</span>
            <p>{p.pack}</p>
          </div>
        )}
      </div>
    </section>
  )
}

function RelatedSkis({ related }: { related: Product[] }) {
  return (
    <section className="section section--dark pd-rel">
      <div className="container">
        <h2 className="display pd-rel__title">Also in the collection</h2>
        <div className="pd-rel__grid">
          {related.map((o) => (
            <Link key={o.slug} className="pd-rel__card reveal" href={`/collection/${o.slug}`}>
              <div className={`pd-rel__img${o.img.endsWith('.jpg') ? ' pd-rel__img--photo' : ''}`}><img loading="lazy" decoding="async" src={o.img} alt={o.name} /></div>
              <div className="pd-rel__row">
                <h3 className="display pd-rel__name">{o.name}</h3>
                <span className="mono">{price(o.price)}</span>
              </div>
              <p className="pd-rel__tag editorial">{o.tagline}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
