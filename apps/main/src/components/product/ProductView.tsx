'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useBag } from '@/components/bag/BagProvider'
import Magnetic from '@/components/site/Magnetic'
import { makeVariant, validVariant } from '@/lib/bag'
import type { Product } from '@/lib/catalog'

const GLOSS = {
  waist: 'The width of the ski underfoot. Narrower gets on edge faster; wider floats better in soft snow.',
  radius: 'The arc the sidecut wants to carve. A smaller number turns tighter; a larger one holds a longer, faster line.',
  weight: 'As published in the zai collection booklet.',
  shoveltail: 'Width at the tip and at the tail. A wider shovel starts the turn earlier; a wider tail finishes it with more grip.',
}

const price = (n: number) => `CHF ${n.toLocaleString('de-CH')}`

interface Choice {
  len: number | null
  size: string
  colour: string
}

/** The short inline prompt for whatever the visitor still has to choose, or null when the choice is complete. */
function missingPrompt(p: Product, c: Choice): string | null {
  if (validVariant(p, makeVariant(p, { length: c.len ?? undefined, size: c.size, colour: c.colour }))) return null
  if (p.group === 'ski') return 'Choose a length'
  const needSize = !!p.sizes?.length && !c.size
  const needColour = !!p.colours?.length && !c.colour
  if (needSize && needColour) return 'Choose a size and a colour'
  return needSize ? 'Choose a size' : 'Choose a colour'
}

export default function ProductView({ p, related }: { p: Product; related: Product[] }) {
  const { add, open } = useBag()
  const [len, setLen] = useState<number | null>(() => (p.table ? p.table[Math.floor(p.table.length / 2)].l : null))
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [tried, setTried] = useState(false)

  const choice: Choice = { len, size, colour }
  const variant = makeVariant(p, { length: len ?? undefined, size, colour })
  const msg = missingPrompt(p, choice)

  const addToBag = () => {
    if (msg) {
      setTried(true)
      document.querySelector('.ph2__actions')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    add({ slug: p.slug, variant, qty: 1 })
    open()
  }

  return (
    <>
      <ProductHero p={p} len={len} setLen={setLen} size={size} setSize={setSize} colour={colour} setColour={setColour} msg={tried ? msg : null} onAdd={addToBag} />
      <ProductStory p={p} />
      <TechData p={p} len={len} setLen={setLen} />
      <Included p={p} />
      <RelatedSkis related={related} />
      <BuyBar p={p} variant={variant} msg={msg} onAdd={addToBag} />
    </>
  )
}

function ProductHero(props: {
  p: Product
  len: number | null
  setLen: (n: number) => void
  size: string
  setSize: (s: string) => void
  colour: string
  setColour: (s: string) => void
  msg: string | null
  onAdd: () => void
}) {
  const { p } = props
  return p.table?.length ? <HeroSki {...props} /> : <HeroSoft {...props} />
}

function HeroShell({ p, strip, config, variants, msg, onAdd }: { p: Product; strip: { k: string; v: string }[]; config?: React.ReactNode; variants?: React.ReactNode; msg: string | null; onAdd: () => void }) {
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
              <span className="display ph2__price-v">{price(p.price)}</span>
            </div>
            {variants}
            <div className="ph2__actions">
              <Magnetic><button type="button" className="btn btn--solid ph2__cta" onClick={onAdd}>Add to bag</button></Magnetic>
              <Link className="btn ph2__cta" href="/events">{p.group === 'ski' ? 'Test it at an event →' : 'Meet us at an event →'}</Link>
            </div>
            {msg && <p className="mono ph2__msg" role="alert">{msg}</p>}
          </div>
          <div className={`ph2__visual${p.img.endsWith('.jpg') ? ' ph2__visual--photo' : ''}`}>
            <img src={p.img} alt={p.name} className="ph2__img" />
          </div>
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

function Pills({ label, options, value, onPick }: { label: string; options: string[]; value: string; onPick: (v: string) => void }) {
  return (
    <div>
      <span className="mono pd-cfg__label">{label}</span>
      <div className="pd-cfg__pills">
        {options.map((o) => (
          <button key={o} type="button" className={`pd-pill${o === value ? ' is-on' : ''}`} onClick={() => onPick(o)} aria-pressed={o === value}>{o}</button>
        ))}
      </div>
    </div>
  )
}

function HeroSoft({ p, size, setSize, colour, setColour, msg, onAdd }: { p: Product; size: string; setSize: (s: string) => void; colour: string; setColour: (s: string) => void; msg: string | null; onAdd: () => void }) {
  const hasChoice = !!p.sizes?.length || !!p.colours?.length
  return (
    <HeroShell
      p={p}
      strip={stripSpecs(p)}
      msg={msg}
      onAdd={onAdd}
      variants={hasChoice ? (
        <div className="pd-var">
          {!!p.sizes?.length && <Pills label="size" options={p.sizes} value={size} onPick={setSize} />}
          {!!p.colours?.length && <Pills label="colour" options={p.colours} value={colour} onPick={setColour} />}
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

function HeroSki({ p, len, setLen, msg, onAdd }: { p: Product; len: number | null; setLen: (n: number) => void; msg: string | null; onAdd: () => void }) {
  const table = p.table!
  const row = table.find((r) => r.l === len) || table[0]
  const one = table.length === 1
  return (
    <HeroShell
      p={p}
      strip={[]}
      msg={msg}
      onAdd={onAdd}
      config={(
        <div className="pd-cfg">
          <div className="pd-cfg__lengths">
            <span className="mono pd-cfg__label">length{one ? '' : ' — cm'}</span>
            {one ? (
              <p className="pd-cfg__single">Built in one length only — {row.l} cm.</p>
            ) : (
              <div className="pd-cfg__pills">
                {table.map((r) => (
                  <button key={r.l} type="button" className={`pd-pill${r.l === row.l ? ' is-on' : ''}`} onClick={() => setLen(r.l)} aria-pressed={r.l === row.l}>{r.l}</button>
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

function BuyBar({ p, variant, msg, onAdd }: { p: Product; variant: string; msg: string | null; onAdd: () => void }) {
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
  return (
    <div className={`pd-bar${on ? ' is-on' : ''}`} aria-hidden={!on}>
      <div className="container pd-bar__in">
        <div className="pd-bar__id">
          <span className="display pd-bar__name">{p.name}</span>
          {variant ? <span className="mono pd-bar__len">{variant}</span> : msg && <span className="mono pd-bar__len pd-bar__msg">{msg}</span>}
        </div>
        <div className="pd-bar__end">
          <span className="mono pd-bar__price">{price(p.price)}</span>
          <button type="button" className="btn btn--accent pd-bar__cta" tabIndex={on ? 0 : -1} onClick={onAdd}>Add to bag</button>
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
            {p.source !== false && <span className="mono pd-tech__src">zai collection 2025/26</span>}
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
  return (
    <section className="section pd-tech">
      <div className="container">
        <div className="pd-tech__head">
          <h2 className="display pd-tech__title">Technical data</h2>
          <span className="mono pd-tech__src">zai collection 2025/26</span>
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
                <tr key={r.l} className={r.l === len ? 'is-on' : ''} onClick={() => setLen(r.l)}>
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
