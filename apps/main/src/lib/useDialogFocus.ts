'use client'

import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

function focusables(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]') && el.getClientRects().length > 0)
}

/**
 * Focus handling for a modal dialog: on open, focus moves to the panel's first focusable element (or the panel itself),
 * Tab and Shift+Tab stay inside it, and on close focus goes back to whatever opened it (or `returnFocusRef`).
 */
export function useDialogFocus(isOpen: boolean, panelRef: RefObject<HTMLElement | null>, returnFocusRef?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!isOpen) return
    const panel = panelRef.current
    if (!panel) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const moveIn = () => {
      if (panel.contains(document.activeElement)) return
      const first = focusables(panel)[0]
      if (first) first.focus()
      else {
        panel.tabIndex = -1
        panel.focus()
      }
    }
    moveIn()
    // The panel may still be un-inerted/transitioning on the first frame.
    const raf = requestAnimationFrame(moveIn)

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const items = focusables(panel)
      if (!items.length) {
        e.preventDefault()
        panel.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!panel.contains(active)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey)
      const target = returnFocusRef?.current ?? opener
      if (target && target.isConnected && target !== document.body) target.focus()
    }
  }, [isOpen, panelRef, returnFocusRef])
}
