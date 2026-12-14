import { describe, it, expect } from 'vitest'
import { galleryImages, type Product } from '@/lib/product'
import { toProduct } from '@/lib/shopApi'

const p = (img: string, gallery: string[]) => ({ img, gallery } as unknown as Product)

describe('galleryImages', () => {
  it('lists the main image first and drops blanks and repeats', () => {
    expect(galleryImages(p('/a.png', ['/b.png', '', '/a.png']))).toEqual(['/a.png', '/b.png'])
  })
  it('is empty without images', () => expect(galleryImages(p('', []))).toEqual([]))
  it('tolerates a product without a gallery list', () => {
    expect(galleryImages({ img: '/a.png' } as unknown as Product)).toEqual(['/a.png'])
  })
  it('is empty gallery from the API today', () => {
    expect(toProduct({ slug: 'x', name: 'X', grp: 'acc', priceChf: 10, status: 'live', imageUrl: '/x.png' } as never).gallery).toEqual([])
  })
})
