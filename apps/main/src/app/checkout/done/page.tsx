import type { Metadata } from 'next'
import { Suspense } from 'react'
import DoneView from './DoneView'
import '../checkout.css'

export const metadata: Metadata = { title: 'Order — zai', robots: { index: false } }

export default function DonePage() {
  return (
    <main className="page-co page-co--done">
      <div className="container">
        <Suspense>
          <DoneView />
        </Suspense>
      </div>
    </main>
  )
}
