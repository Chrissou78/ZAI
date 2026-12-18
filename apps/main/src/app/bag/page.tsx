import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import BagView from './BagView'
import './bag.css'

export const metadata: Metadata = { title: 'Your bag — zai' }

export default function BagPage() {
  return (
    <>
      <main className="page-bag">
        <div className="container">
          <div className="page-bag__head">
            <span className="eyebrow">zai</span>
            <h1 className="display page-bag__title">Your bag</h1>
          </div>
          <BagView />
        </div>
      </main>
      <BackToTop />
    </>
  )
}
