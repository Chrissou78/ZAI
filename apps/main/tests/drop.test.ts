import { describe, it, expect } from 'vitest'
import { decideDrop, DRAG_TYPE, type DropProduct } from '@/lib/drop'

const v = (id: string, inStock: boolean) => ({ id, label: id, price: 100, inStock, low: false })
const p = (...variants: ReturnType<typeof v>[]): DropProduct => ({ slug: 'titan', name: 'zai Titan', img: '/a.png', variants })

describe('decideDrop', () => {
  it('adds a product with exactly one in-stock variant', () => {
    expect(decideDrop(p(v('a', true)))).toBe('add')
    expect(decideDrop(p(v('a', false), v('b', true), v('c', false)))).toBe('add')
  })
  it('lets the visitor choose when several variants are in stock', () => {
    expect(decideDrop(p(v('a', true), v('b', true)))).toBe('choose')
  })
  it('reports sold out when nothing is in stock or there are no variants', () => {
    expect(decideDrop(p(v('a', false), v('b', false)))).toBe('soldout')
    expect(decideDrop(p())).toBe('soldout')
  })
  it('uses the zai product mime type', () => {
    expect(DRAG_TYPE).toBe('application/x-zai-product')
  })
})
