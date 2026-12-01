import type { ReactNode } from 'react'

export default function Marquee({ items, className = '' }: { items: ReactNode[]; className?: string }) {
  return (
    <div className={`marquee ${className}`}>
      <div className="marquee__track">
        {[0, 1].flatMap((copy) =>
          items.map((it, i) => (
            <span key={`${copy}-${i}`} className="marquee__item">{it}</span>
          )),
        )}
      </div>
    </div>
  )
}
