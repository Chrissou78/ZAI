import { describe, expect, it } from 'vitest'
import { getProduct } from '@/lib/catalog'
import { ZAI_SKIS } from '@/components/quiz/quizData'

describe('quiz', () => {
  it('only recommends live catalogue products at the catalogue price', () => {
    for (const s of ZAI_SKIS) {
      const p = getProduct(s.slug)
      expect(p, s.slug).toBeDefined()
      expect(p!.soon, s.slug).toBeFalsy()
      expect(p!.price, s.slug).toBe(s.price)
    }
  })
})
