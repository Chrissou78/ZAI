'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { useDialogFocus } from '@/lib/useDialogFocus'
import { BagCheckout, BagEmpty, BagList } from './BagLines'
import { useBag, useRefreshLines } from './BagProvider'
import './bag.css'

export default function BagDrawer() {
  const { lines, count, isOpen, close } = useBag()
  const panel = useRef<HTMLElement>(null)
  useDialogFocus(isOpen, panel)
  useRefreshLines(isOpen)

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [isOpen, close])

  return (
    <div className={`bag-drawer ${isOpen ? 'is-open' : ''}`}>
      <div className="bag-drawer__scrim" onClick={close} />
      <aside ref={panel} className="bag-drawer__panel" role="dialog" aria-modal="true" aria-label="Your bag" inert={!isOpen}>
        <header className="bag-drawer__head">
          <span className="mono">Bag ({count})</span>
          <button type="button" className="bag-drawer__close mono" onClick={close} aria-label="Close bag">
            Close
          </button>
        </header>
        <div className="bag-drawer__body">{lines.length ? <BagList onNavigate={close} /> : <BagEmpty onNavigate={close} />}</div>
        {lines.length > 0 && (
          <footer className="bag-drawer__foot">
            <BagCheckout>
              <Link href="/bag" className="btn" onClick={close}>
                View bag
              </Link>
            </BagCheckout>
          </footer>
        )}
      </aside>
    </div>
  )
}
