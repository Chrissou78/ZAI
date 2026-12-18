import type { Metadata } from 'next'
import { getProducts } from '@/lib/catalog'
import SkiRequestForm, { type SkiOption } from './SkiRequestForm'
import '../checkout/checkout.css'
import './ski-request.css'

export const metadata: Metadata = { title: 'Ski request — zai' }

export default async function SkiRequestPage({ searchParams }: { searchParams: Promise<{ ski?: string | string[] }> }) {
  const { ski } = await searchParams
  const skis: SkiOption[] = (await getProducts('ski').catch(() => []))
    .map((p) => ({ slug: p.slug, name: p.name, img: p.img }))
  const wanted = typeof ski === 'string' ? ski : ''
  const preset = skis.some((s) => s.slug === wanted) ? wanted : ''
  return (
    <main className="page-co page-ski">
      <div className="container">
        <div className="page-co__head">
          <span className="eyebrow">ski request</span>
          <h1 className="display page-co__title page-ski__title">YES, I would like to purchase a zai ski.</h1>
          <p className="page-ski__intro">
            zai skis are available only through an exclusive network of specialized retailers.
            Let us assist you with your purchase by submitting this form.
          </p>
        </div>
        <SkiRequestForm skis={skis} preset={preset} />
      </div>
    </main>
  )
}