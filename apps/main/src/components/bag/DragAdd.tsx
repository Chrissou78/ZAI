'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { DRAG_TYPE, type DropProduct } from '@/lib/drop'
import { useBag } from './BagProvider'

/**
 * A product card link that can be dragged into the bag on pointer devices (mouse, trackpad).
 * Touch and keyboard are unaffected: the link behaves as before and the Add-to-bag buttons stay.
 * Without a product (skis, which are not sold online) it is a plain link.
 */
export default function DragAdd({ product, href, className, style, children }: {
  product?: DropProduct
  href: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const { startDrag, endDrag } = useBag()
  const [fine, setFine] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    const sync = () => setFine(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const onDragStart = (e: DragEvent<HTMLAnchorElement>) => {
    if (!product) return
    e.dataTransfer.setData(DRAG_TYPE, product.slug)
    e.dataTransfer.effectAllowed = 'copy'
    const shot = e.currentTarget.querySelector('img')
    if (shot) e.dataTransfer.setDragImage(shot, shot.clientWidth / 2, shot.clientHeight / 2)
    startDrag(product)
  }

  return (
    <Link
      href={href}
      className={className}
      style={style}
      {...(fine && product ? { draggable: true, onDragStart, onDragEnd: endDrag } : {})}
    >
      {children}
    </Link>
  )
}
