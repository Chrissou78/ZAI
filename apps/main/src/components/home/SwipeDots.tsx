'use client'

/** Dots under a phone carousel; shown by the page CSS only on phones. */
export default function SwipeDots({ count, active, onPick, className }: {
  count: number
  active: number
  onPick: (i: number) => void
  className?: string
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          className={i === active ? 'is-on' : undefined}
          aria-label={`Go to slide ${i + 1}`}
          aria-current={i === active ? 'true' : undefined}
          onClick={() => onPick(i)}
        />
      ))}
    </div>
  )
}
