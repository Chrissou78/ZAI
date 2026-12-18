import { describe, expect, it } from 'vitest'
import { buildFixture } from './fixtures/shop-api.mjs'
import { toProduct } from '@/lib/shopApi'
import { ZAI_QUESTIONS, ZAI_SKIS, pickZaiSki, quizProducts } from '@/components/quiz/quizData'

const products = buildFixture().products.map(toProduct)
const answers = Object.fromEntries(ZAI_QUESTIONS.map((q) => [q.id, q.opts[0].v]))

describe('quiz', () => {
  it('recommends only live catalogue products, with the catalogue name, price and image', () => {
    const qp = quizProducts(products)
    expect(qp.map((p) => p.slug).sort()).toEqual(ZAI_SKIS.map((s) => s.slug).sort())
    const r = pickZaiSki(answers, qp)!
    const p = products.find((x) => x.slug === r.pick.slug)!
    expect(r.pick).toMatchObject({ name: p.name, price: p.price, img: p.img })
    expect(p.soon).toBe(false)
  })

  it('skips a ski the catalogue no longer has', () => {
    const qp = quizProducts(products)
    const first = pickZaiSki(answers, qp)!.pick.slug
    const again = pickZaiSki(answers, qp.filter((p) => p.slug !== first))!
    expect(again.pick.slug).not.toBe(first)
    expect(pickZaiSki(answers, [])).toBeNull()
  })

  it('keeps product facts out of the quiz table', () => {
    for (const s of ZAI_SKIS) expect(Object.keys(s)).not.toEqual(expect.arrayContaining(['name']))
    for (const s of ZAI_SKIS) expect(s).not.toHaveProperty('price')
  })
})
