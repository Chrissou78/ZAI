import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { useToast } from '../../ui/Toast'
import { fetchClaimable, saveClaimableOrder, type ClaimableProduct } from './claimsApi'
import ProductThumb from './ProductThumb'
import './claims.css'

/**
 * Arrange the products in the members' "Claim a Product" picker, and switch off the
 * ones that should no longer be offered.
 *
 * A product is dragged by its handle (mouse or finger); with a mouse the whole row can
 * be grabbed. The handle also moves with the arrow keys. Nothing is stored until Save,
 * which sends the complete order: the server replaces the previous one wholesale.
 *
 * Written with pointer events rather than a drag-and-drop library: HTML5 drag and drop
 * does not work on touch screens, and this is one list.
 */

interface OrderItem {
  contractAddress: string
  name: string
  image: string
  createdAt: string
  sortPosition: number | null
  /** Switched off: kept in the list here, left out of the member's picker. */
  hidden: boolean
}

function toItem(p: ClaimableProduct): OrderItem {
  return {
    contractAddress: p.contractAddress,
    name: p.name,
    image: p.image,
    createdAt: p.createdAt || '',
    sortPosition: p.sortPosition ?? null,
    hidden: p.hidden === true,
  }
}

/** Within this many px of the list's top or bottom edge, a held row scrolls it. */
const EDGE = 56
/** Scroll speed at the very edge, in px per frame. */
const MAX_SCROLL = 14

export default function ProductOrderDialog({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [items, setItems] = useState<OrderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [discarding, setDiscarding] = useState(false)

  const listRef = useRef<HTMLDivElement>(null)
  const rowRefs = useRef(new Map<string, HTMLDivElement>())
  const handleRefs = useRef(new Map<string, HTMLButtonElement>())
  const itemsRef = useRef(items)
  itemsRef.current = items
  // grab: where in the row it was picked up, so the row doesn't jump to the pointer.
  const drag = useRef<{ key: string; grab: number; clientY: number; raf: number } | null>(null)
  const stopDrag = useRef<(() => void) | null>(null)

  const load = () => {
    setLoading(true)
    setLoadFailed(false)
    return fetchClaimable()
      .then((list) => setItems(list.map(toItem)))
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    fetchClaimable()
      .then((list) => {
        if (!cancelled) setItems(list.map(toItem))
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
      stopDrag.current?.()
    }
  }, [])

  /** Pointer position within the list's content, so it holds while the list scrolls. */
  const contentY = (clientY: number) => {
    const el = listRef.current!
    return clientY - el.getBoundingClientRect().top + el.scrollTop
  }

  /** Keep the held row under the pointer. offsetTop ignores transforms, so this is exact. */
  const followPointer = () => {
    const d = drag.current
    const row = d && rowRefs.current.get(d.key)
    if (!d || !row || !listRef.current) return
    row.style.transform = `translateY(${contentY(d.clientY) - d.grab - row.offsetTop}px)`
  }

  const touch = () => {
    setDirty(true)
    setError(null)
  }

  /** Move the held row past any neighbour whose midpoint its own midpoint has crossed. */
  const step = () => {
    const d = drag.current
    if (!d || !listRef.current) return
    const list = itemsRef.current
    const i = list.findIndex((x) => x.contractAddress === d.key)
    const row = rowRefs.current.get(d.key)
    if (i < 0 || !row) return

    const centre = contentY(d.clientY) - d.grab + row.offsetHeight / 2
    const mid = (k: number) => {
      const r = rowRefs.current.get(list[k].contractAddress)
      return r ? r.offsetTop + r.offsetHeight / 2 : NaN
    }
    let j = i
    while (j > 0 && centre < mid(j - 1)) j--
    while (j < list.length - 1 && centre > mid(j + 1)) j++

    if (j !== i) {
      const next = [...list]
      const [moved] = next.splice(i, 1)
      next.splice(j, 0, moved)
      itemsRef.current = next
      setItems(next)
      touch()
    }
    followPointer()
  }

  // After a reorder renders, the held row sits in a new slot: re-anchor it.
  useLayoutEffect(() => {
    followPointer()
  }, [items])

  /** While a row is held near the top or bottom edge, scroll the list. */
  const autoScroll = () => {
    const d = drag.current
    const el = listRef.current
    if (!d || !el) return
    const r = el.getBoundingClientRect()
    let dy = 0
    if (d.clientY < r.top + EDGE) dy = -MAX_SCROLL * Math.min(1, (r.top + EDGE - d.clientY) / EDGE)
    else if (d.clientY > r.bottom - EDGE) dy = MAX_SCROLL * Math.min(1, (d.clientY - (r.bottom - EDGE)) / EDGE)
    if (dy) {
      el.scrollTop += dy
      step()
    }
    d.raf = requestAnimationFrame(autoScroll)
  }

  const startDrag = (e: ReactPointerEvent, key: string) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (drag.current || saving) return
    e.preventDefault()
    e.stopPropagation()
    const row = rowRefs.current.get(key)
    if (!row || !listRef.current) return

    const pointerId = e.pointerId
    drag.current = { key, grab: contentY(e.clientY) - row.offsetTop, clientY: e.clientY, raf: 0 }
    setDragKey(key)

    // On window, not the element: React may move the held row's node while
    // reordering, which would drop a pointer capture taken on it.
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId || !drag.current) return
      ev.preventDefault()
      drag.current.clientY = ev.clientY
      step()
    }
    const end = (ev?: PointerEvent) => {
      if (ev && ev.pointerId !== pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (drag.current) cancelAnimationFrame(drag.current.raf)
      const held = rowRefs.current.get(key)
      if (held) held.style.transform = ''
      drag.current = null
      stopDrag.current = null
      setDragKey(null)
    }
    stopDrag.current = () => end()
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    drag.current.raf = requestAnimationFrame(autoScroll)
  }

  const moveBy = (key: string, delta: number) => {
    const list = itemsRef.current
    const i = list.findIndex((x) => x.contractAddress === key)
    const j = i + delta
    if (i < 0 || j < 0 || j >= list.length) return
    const next = [...list]
    const [moved] = next.splice(i, 1)
    next.splice(j, 0, moved)
    setItems(next)
    touch()
    // Keep focus on the handle so repeated presses keep moving the same product.
    requestAnimationFrame(() => {
      const h = handleRefs.current.get(key)
      h?.focus()
      h?.scrollIntoView?.({ block: 'nearest' })
    })
  }

  const toggleHidden = (key: string) => {
    setItems((prev) => prev.map((p) => (p.contractAddress === key ? { ...p, hidden: !p.hidden } : p)))
    touch()
  }

  const sortNewestFirst = () => {
    setItems((prev) => [...prev].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    touch()
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await saveClaimableOrder(
        items.map((p) => p.contractAddress),
        items.filter((p) => p.hidden).map((p) => p.contractAddress),
      )
      toast(t('admin.productOrder.saved'))
      setDirty(false)
      onClose()
    } catch {
      setError(t('admin.productOrder.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const requestClose = () => {
    if (saving) return
    if (dirty) setDiscarding(true)
    else onClose()
  }

  const formatDay = (iso: string) => {
    const d = new Date(iso)
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })
  }

  const hasNew = items.some((p) => p.sortPosition === null)

  return (
    <>
      <Dialog
        title={t('admin.productOrder.title')}
        onClose={requestClose}
        footer={
          <>
            {error && (
              <p className="m-error c-foot-msg" role="alert">
                {error}
              </p>
            )}
            <button type="button" className="btn" onClick={requestClose} disabled={saving}>
              {t('admin.productOrder.cancel')}
            </button>
            <button type="button" className="btn btn--primary" onClick={save} disabled={!dirty || saving || loading}>
              {saving ? t('admin.productOrder.saving') : t('admin.productOrder.save')}
            </button>
          </>
        }
      >
        <p className="m-dim c-intro">{t('admin.productOrder.subtitle')}</p>
        <p className="m-dim c-intro">{t('admin.productOrder.switchHint')}</p>

        {loading && (
          <p className="m-dim c-center" role="status">
            {t('admin.productOrder.loading')}
          </p>
        )}
        {!loading && loadFailed && (
          <div className="c-center">
            <p className="m-error" role="alert">
              {t('admin.productOrder.loadFailed')}
            </p>
            <button type="button" className="btn btn--sm" onClick={load}>
              {t('admin.app.retry')}
            </button>
          </div>
        )}

        {!loading && items.length > 0 && (
          <>
            <div className="c-ordertools">
              <span className="m-dim">{hasNew ? t('admin.productOrder.newHint') : ''}</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={sortNewestFirst} disabled={saving}>
                {t('admin.productOrder.newestFirst')}
              </button>
            </div>

            {/* Scroll container and offsetParent of the rows: no border or padding on
                the list itself, so offsetTop and contentY share an origin. */}
            <div className="c-orderbox">
              <div ref={listRef} className="c-orderlist">
                {items.map((p, i) => {
                  const held = dragKey === p.contractAddress
                  return (
                    <div
                      key={p.contractAddress}
                      ref={(el) => {
                        if (el) rowRefs.current.set(p.contractAddress, el)
                        else rowRefs.current.delete(p.contractAddress)
                      }}
                      className={`c-orderrow${held ? ' is-held' : ''}${p.hidden ? ' is-off' : ''}`}
                      onPointerDown={(e) => {
                        if (e.pointerType === 'mouse') startDrag(e, p.contractAddress)
                      }}
                      onDragStart={(e) => e.preventDefault()}
                    >
                      <button
                        type="button"
                        ref={(el) => {
                          if (el) handleRefs.current.set(p.contractAddress, el)
                          else handleRefs.current.delete(p.contractAddress)
                        }}
                        className="c-handle"
                        aria-label={t('admin.productOrder.dragHandle', { name: p.name })}
                        onPointerDown={(e) => startDrag(e, p.contractAddress)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowUp') {
                            e.preventDefault()
                            moveBy(p.contractAddress, -1)
                          }
                          if (e.key === 'ArrowDown') {
                            e.preventDefault()
                            moveBy(p.contractAddress, 1)
                          }
                        }}
                      >
                        ⠿
                      </button>
                      <span className="c-orderpos">{i + 1}</span>
                      <span className="c-orderthumb">
                        <ProductThumb src={p.image} name={p.name} size={36} />
                      </span>
                      <div className="c-ordertext">
                        <p className="c-ordername">{p.name}</p>
                        <p className="c-ordermeta">
                          <span className="m-dim">{formatDay(p.createdAt)}</span>
                          {p.sortPosition === null && <Badge tone="warn">{t('admin.productOrder.newBadge')}</Badge>}
                          {p.hidden && <Badge tone="muted">{t('admin.productOrder.disabledBadge')}</Badge>}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!p.hidden}
                        aria-label={t('admin.productOrder.toggleLabel', { name: p.name })}
                        title={t('admin.productOrder.toggleLabel', { name: p.name })}
                        className="c-switch"
                        // Not a drag: with a mouse the whole row starts one.
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => toggleHidden(p.contractAddress)}
                        disabled={saving}
                      >
                        <span className="c-switch__track">
                          <span className="c-switch__knob" />
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </Dialog>

      {discarding && (
        <ConfirmDialog
          danger
          title={t('admin.productOrder.discardTitle')}
          body={t('admin.productOrder.discardConfirm')}
          confirmLabel={t('admin.productOrder.discard')}
          onConfirm={onClose}
          onCancel={() => setDiscarding(false)}
        />
      )}
    </>
  )
}
