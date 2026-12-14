'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { useDialogFocus } from '@/lib/useDialogFocus'
import { BagCheckout, BagEmpty, BagList } from './BagLines'
import { useBagDrop } from './BagDropTarget'
import { useBag, useRefreshLines } from './BagProvider'
import QuickChooser from './QuickChooser'
import './bag.css'

export default function BagDrawer() {
  const { lines, count, isOpen, close, pending } = useBag()
  const target = useBagDrop()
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
      <aside ref={panel} className={`bag-drawer__panel${target.over ? ' is-drop' : ''}`} {...target.props} role="dialog" aria-modal="true" aria-label="Your bag" inert={!isOpen}>
        <header className="bag-drawer__head">
          <span className="mono">Bag ({count})</span>
          <button type="button" className="bag-drawer__close" onClick={close} aria-label="Close bag">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
          </button>
        </header>
        <div className="bag-drawer__body">
          {pending && <QuickChooser key={pending.product.slug} product={pending.product} soldOut={pending.kind === 'soldout'} />}
          {lines.length ? <BagList onNavigate={close} /> : <BagEmpty onNavigate={close} />}
        </div>
        {lines.length > 0 && (
          <footer className="bag-drawer__foot">
            <BagCheckout onNavigate={close}>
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
