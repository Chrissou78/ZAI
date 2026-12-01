import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import BackToTop from '@/components/site/BackToTop'
import Footer from '@/components/site/Footer'
import Nav from '@/components/site/Nav'
import Reveal from '@/components/site/Reveal'
import ProductView from '@/components/product/ProductView'
import { getProduct, getProducts, type Product } from '@/lib/catalog'
import '@/styles/pages/product.css'

export const dynamicParams = false

export function generateStaticParams() {
  return getProducts().map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = getProduct(slug)
  return { title: p ? `${p.name} — zai` : 'Collection — zai' }
}

/** Up to three others of the same group, one per family, spread across the range (as the design does). */
function relatedTo(p: Product): Product[] {
  const seen = new Set([p.family])
  const others = getProducts(p.group).filter((o) => {
    if (o.slug === p.slug || seen.has(o.family)) return false
    seen.add(o.family)
    return true
  })
  return [others[0], others[Math.floor(others.length / 2)], others[others.length - 1]]
    .filter((o, i, a): o is Product => !!o && a.indexOf(o) === i)
    .slice(0, 3)
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = getProduct(slug)
  if (!p) notFound()
  return (
    <div className="pd">
      <Reveal />
      <Nav />
      <ProductView p={p} related={relatedTo(p)} />
      <Footer />
      <BackToTop />
    </div>
  )
}
