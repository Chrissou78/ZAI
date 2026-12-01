'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { addLine, bagCount, BAG_KEY, loadBag, removeLine, setQty as setLineQty, type Bag, type BagLine } from '@/lib/bag'
import BagDrawer from './BagDrawer'

interface BagContextValue {
  lines: Bag
  /** Total number of items (sum of quantities). */
  count: number
  /** Adds a line (merges same slug + variant, qty capped at 9). Does not open the drawer. */
  add: (line: BagLine) => void
  setQty: (slug: string, variant: string, qty: number) => void
  remove: (slug: string, variant: string) => void
  open: () => void
  close: () => void
  isOpen: boolean
  /** False until the stored bag has been read (after mount). */
  ready: boolean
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

export default function BagProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Bag>([])
  const [ready, setReady] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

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

  const add = useCallback((line: BagLine) => setLines((b) => addLine(b, line)), [])
  const setQty = useCallback((slug: string, variant: string, qty: number) => setLines((b) => setLineQty(b, slug, variant, qty)), [])
  const remove = useCallback((slug: string, variant: string) => setLines((b) => removeLine(b, slug, variant)), [])
  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => setIsOpen(false), [])

  const value = useMemo<BagContextValue>(
    () => ({ lines, count: bagCount(lines), add, setQty, remove, open, close, isOpen, ready }),
    [lines, add, setQty, remove, open, close, isOpen, ready],
  )

  return (
    <BagContext.Provider value={value}>
      {children}
      <BagDrawer />
    </BagContext.Provider>
  )
}
