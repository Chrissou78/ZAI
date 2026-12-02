'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addLine, bagCount, lineFor, BAG_KEY, loadBag, removeLine, setQty as setLineQty, type Bag, type BagLine, type Fresh } from '@/lib/bag'
import { decideDrop, type DropProduct } from '@/lib/drop'
import BagDrawer from './BagDrawer'

/** What the drawer shows after a drop that needs the visitor's attention. */
export interface PendingDrop {
  kind: 'choose' | 'soldout'
  product: DropProduct
}

interface BagContextValue {
  lines: Bag
  /** Total number of items (sum of quantities). */
  count: number
  /** Adds a line (merges the same variant, qty capped at 9). Does not open the drawer. */
  add: (line: BagLine) => void
  setQty: (variantId: string, qty: number) => void
  remove: (variantId: string) => void
  /** Empties the bag (after a paid order). */
  clear: () => void
  open: () => void
  close: () => void
  isOpen: boolean
  /** False until the stored bag has been read (after mount). */
  ready: boolean
  /** Current price and availability of the lines checked so far (see lineState). */
  fresh: Fresh
  /** Re-reads the details of these variants (see useRefreshLines). */
  refresh: (ids: string[]) => void
  /** A product card is being dragged (drop targets may show they are ready). */
  dragging: boolean
  startDrag: (p: DropProduct) => void
  endDrag: () => void
  /** A product card was dropped on the bag: adds it, or asks the drawer to choose / say sold out. */
  drop: (slug: string) => void
  pending: PendingDrop | null
  clearPending: () => void
}

const BagContext = createContext<BagContextValue | null>(null)

export function useBag(): BagContextValue {
  const ctx = useContext(BagContext)
  if (!ctx) throw new Error('useBag must be used inside <BagProvider>')
  return ctx
}

function readStorage(): Bag {
  try {
    return loadBag(window.localStorage.getItem(BAG_KEY))
  } catch {
    return []
  }
}

/** Asks the main site for the current details of these variants; null when that fails. */
async function fetchLines(ids: string[]): Promise<Fresh | null> {
  try {
    const res = await fetch(`/api/bag/lines?ids=${ids.map(encodeURIComponent).join(',')}`, { cache: 'no-store' })
    if (!res.ok) return null
    const body = (await res.json()) as { lines?: unknown }
    return body.lines && typeof body.lines === 'object' ? (body.lines as Fresh) : null
  } catch {
    return null
  }
}

/**
 * Re-reads the bag's prices and availability while `active` (drawer open, /bag shown),
 * and again whenever the set of lines changes. Keeps the last answer when the shop is unreachable.
 */
export function useRefreshLines(active: boolean) {
  const { lines, refresh } = useBag()
  const key = lines.map((l) => l.variantId).join(',')
  useEffect(() => {
    if (active && key) refresh(key.split(','))
  }, [active, key, refresh])
}

export default function BagProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Bag>([])
  const [ready, setReady] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [fresh, setFresh] = useState<Fresh>({})
  const pending = useRef('')
  const [dragging, setDragging] = useState(false)
  const [pendingDrop, setPending] = useState<PendingDrop | null>(null)
  const dragged = useRef<DropProduct | null>(null)

  // Load after mount so the server render and the first client render match.
  useEffect(() => {
    setLines(readStorage())
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key === BAG_KEY) setLines(readStorage())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(BAG_KEY, JSON.stringify(lines))
    } catch {
      /* storage unavailable */
    }
  }, [lines, ready])

  const refresh = useCallback(async (ids: string[]) => {
    const key = ids.join(',')
    if (pending.current === key) return // the same request is already on its way
    pending.current = key
    const got = await fetchLines(ids)
    if (pending.current === key) pending.current = ''
    if (got) setFresh((f) => ({ ...f, ...got }))
  }, [])

  const add = useCallback((line: BagLine) => setLines((b) => addLine(b, line)), [])
  const setQty = useCallback((variantId: string, qty: number) => setLines((b) => setLineQty(b, variantId, qty)), [])
  const remove = useCallback((variantId: string) => setLines((b) => removeLine(b, variantId)), [])
  const clear = useCallback(() => setLines([]), [])
  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => {
    setIsOpen(false)
    setPending(null)
  }, [])
  const startDrag = useCallback((p: DropProduct) => {
    dragged.current = p
    setDragging(true)
  }, [])
  const endDrag = useCallback(() => {
    dragged.current = null
    setDragging(false)
  }, [])
  const clearPending = useCallback(() => setPending(null), [])
  const drop = useCallback((slug: string) => {
    const p = dragged.current
    dragged.current = null
    setDragging(false)
    if (!p || p.slug !== slug) return
    const what = decideDrop(p)
    if (what === 'add') {
      const v = p.variants.find((x) => x.inStock)!
      setLines((b) => addLine(b, lineFor(p, v)))
      setPending(null)
    } else {
      setPending({ kind: what, product: p })
    }
    setIsOpen(true)
  }, [])

  const value = useMemo<BagContextValue>(
    () => ({ lines, count: bagCount(lines), add, setQty, remove, clear, open, close, isOpen, ready, fresh, refresh, dragging, startDrag, endDrag, drop, pending: pendingDrop, clearPending }),
    [lines, add, setQty, remove, clear, open, close, isOpen, ready, fresh, refresh, dragging, startDrag, endDrag, drop, pendingDrop, clearPending],
  )

  return (
    <BagContext.Provider value={value}>
      {children}
      <BagDrawer />
    </BagContext.Provider>
  )
}
