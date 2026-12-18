import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import ProductView from '@/components/product/ProductView'
import { getProduct, getProducts, productSlugs, type Product } from '@/lib/catalog'
import '@/styles/pages/product.css'

// New products appear without a rebuild; pages are cached and refreshed through the "shop" tag.
export const dynamicParams = true

export function generateStaticParams() {
  return productSlugs()
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = await getProduct(slug).catch(() => undefined)
  return { title: p ? `${p.name} — zai` : 'Collection — zai' }
}

/** Up to three others of the same group, one per family, spread across the range (as the design does). */
async function relatedTo(p: Product): Promise<Product[]> {
  const seen = new Set([p.family])
  const others = (await getProducts(p.group)).filter((o) => {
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
  const p = await getProduct(slug)
  if (!p) notFound()
  return (
    <div className="pd">
      <Reveal />
      <ProductView p={p} related={await relatedTo(p)} />
      <BackToTop />
    </div>
  )
}
