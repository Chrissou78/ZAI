import type { Metadata } from 'next'
import BackToTop from '@/components/site/BackToTop'
import Reveal from '@/components/site/Reveal'
import Quiz from '@/components/quiz/Quiz'
import ProductGrid from '@/components/shop/ProductGrid'
import ShopTop from '@/components/shop/ShopTop'
import SkiService from '@/components/shop/SkiService'
import MatchmakerPop from '@/components/shop/MatchmakerPop'
import { quizProducts } from '@/components/quiz/quizData'
import { allProducts, type Group } from '@/lib/catalog'
import { modelsLabel } from '@/lib/shopScroll'
import '@/styles/pages/shop.css'

export const metadata: Metadata = { title: 'Collection — zai' }

function SectionHeader({ title, lede, count }: { title: string; lede: string; count: number }) {
  return (
    <div className="cat-head">
      <div className="container cat-head__grid">
        <div className="cat-head__center">
          <h2 className="display cat-head__title">{title}</h2>
          <p className="cat-head__lede">{lede}</p>
        </div>
        <div className="cat-head__right">
          <span className="mono">{modelsLabel(count)}</span>
        </div>
      </div>
    </div>
  )
}

const SECTIONS: { id: string; group: Group; title: string; soonLabel: string; lede: string }[] = [
  {
    id: 'ski', group: 'ski', title: 'Ski', soonLabel: 'New skis 2026/27',
    lede: 'zai skis embrace piste, powder, and all-mountain ability. Together they embody the purest expression of the zai philosophy: quality, innovation, and performance. Combining natural and high-tech materials such as wood, stone, natural rubber, and unique carbons with visionary approaches and pioneering technology is the foundation for following your own line on the mountain.',
  },
  {
    id: 'apparel', group: 'apparel', title: 'Apparel', soonLabel: 'New clothing 2026/27',
    lede: 'With Polychromlab in Serfaus and Loro Piana in Italy. Outer, mid and base layers in wool, silk and cashmere — built for the mountain, made to last.',
  },
  {
    id: 'accessories', group: 'acc', title: 'Accessories', soonLabel: 'New accessories 2026/27',
    lede: 'Helmet with KASK, goggles with KOO, zai carbon poles, the Corvatsch beanie, and the Engadine lip-balm tin. Built to last as long as the skis.',
  },
]

export default async function CollectionPage() {
  const products = await allProducts()
  return (
    <div className="shop">
      <Reveal />
      <ShopTop />

      {SECTIONS.map((s) => {
        const live = products.filter((p) => p.group === s.group && !p.soon)
        const soon = products.filter((p) => p.group === s.group && p.soon)
        return (
          <section key={s.id} id={s.id} className="cat-section">
            <SectionHeader title={s.title} lede={s.lede} count={live.length} />
            <ProductGrid items={live} sort="featured" />
            {soon.length > 0 && (
              <div className="soon-band">
                <div className="container">
                  <div className="soon-band__head">
                    <span className="eyebrow">{s.soonLabel}</span>
                    <p className="mono soon-band__note">from mid October</p>
                  </div>
                </div>
                <ProductGrid items={soon} sort="none" />
              </div>
            )}
          </section>
        )
      })}

      <SkiService />
      <Quiz
        eyebrow="Matchmaker"
        title="Find the ski that is yours."
        intro="Tell us how you ski and we'll tell you which zai belongs under your feet. Six questions, and every answer is weighed against the whole collection."
        products={quizProducts(products)}
      />
      <BackToTop />
      <MatchmakerPop />
    </div>
  )
}
