'use client'

import Link from 'next/link'

/** Shown when a page could not load its data (e.g. the shop API is unreachable and nothing is cached yet). */
export default function PageLoadError() {
  return (
    <main style={{ padding: '160px 0 120px', minHeight: '70vh' }}>
      <div className="container">
        <span className="eyebrow">One moment</span>
        <h1 className="display" style={{ fontSize: 'var(--step-4)', margin: '16px 0 32px', maxWidth: '18ch' }}>
          This page could not be loaded.
        </h1>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--solid" onClick={() => window.location.reload()}>
            Try again
          </button>
          <Link href="/" className="btn">
            Back to the home page
          </Link>
        </div>
      </div>
    </main>
  )
}
