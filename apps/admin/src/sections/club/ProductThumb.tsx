import { useEffect, useState } from 'react'

/** A small product picture; a plain hexagon when there is none or it fails to load. */
export default function ProductThumb({ src, name, size = 36 }: { src?: string; name?: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])

  return (
    <span className="c-thumb" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {src && !failed ? <img src={src} alt={name || ''} onError={() => setFailed(true)} loading="lazy" /> : <span aria-hidden="true">&#x2B21;</span>}
    </span>
  )
}
