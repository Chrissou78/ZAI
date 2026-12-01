import BackToTop from '@/components/site/BackToTop'
import Footer from '@/components/site/Footer'
import Nav from '@/components/site/Nav'

// Temporary placeholder: a later task replaces this with the real home page.
export default function Home() {
  return (
    <>
      <Nav />
      <main style={{ minHeight: '60vh' }} />
      <Footer />
      <BackToTop />
    </>
  )
}
