import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Footer from '@/components/site/Footer'
import Nav from '@/components/site/Nav'
import BagView from './BagView'
import './bag.css'

export const metadata: Metadata = { title: 'Your bag — zai' }

export default function BagPage() {
  return (
    <>
      <Nav />
      <main className="page-bag">
        <div className="container">
          <div className="page-bag__head">
            <span className="eyebrow">zai</span>
            <h1 className="display page-bag__title">Your bag</h1>
          </div>
          <BagView />
        </div>
      </main>
      <Footer />
      <BackToTop />
    </>
  )
}
