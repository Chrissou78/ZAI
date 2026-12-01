'use client'

import { useState, type DragEvent } from 'react'
import { DRAG_TYPE } from '@/lib/drop'
import { useBag } from './BagProvider'

const isZaiDrag = (e: DragEvent) => Array.from(e.dataTransfer.types).includes(DRAG_TYPE)

/**
 * Makes an element a drop target for dragged product cards. Spread `props` on it and add
 * `is-drop` to its class while `over` is true.
 */
export function useBagDrop() {
  const { drop, dragging } = useBag()
  // Only a drag that started on one of our cards counts (not one from another window).
  const isProduct = (e: DragEvent) => dragging && isZaiDrag(e)
  const [over, setOver] = useState(false)

  const props = {
    onDragEnter(e: DragEvent) {
      if (!isProduct(e)) return
      e.preventDefault()
      setOver(true)
    },
    onDragOver(e: DragEvent) {
      if (!isProduct(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      if (!over) setOver(true)
    },
    onDragLeave(e: DragEvent) {
      // Moving onto a child of the target is not leaving it.
      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
      setOver(false)
    },
    onDrop(e: DragEvent) {
      if (!isProduct(e)) return
      e.preventDefault()
      setOver(false)
      drop(e.dataTransfer.getData(DRAG_TYPE))
    },
  }
  return { over, props }
}
