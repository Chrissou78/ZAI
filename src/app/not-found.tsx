import Link from 'next/link'

export default function NotFound() {
  return (
    <main style={{ padding: '160px 0 120px', minHeight: '70vh' }}>
      <div className="container">
        <span className="eyebrow">404</span>
        <h1 className="display" style={{ fontSize: 'var(--step-4)', margin: '16px 0 32px', maxWidth: '18ch' }}>
          This page does not exist.
        </h1>
        <Link href="/collection" className="btn">
          Back to the collection
        </Link>
      </div>
    </main>
  )
}
