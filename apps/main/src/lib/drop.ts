/*
 * Drag and drop of product cards into the bag. Client-safe: no catalogue import;
 * the cards pass the little they need as props.
 */

export const DRAG_TYPE = 'application/x-zai-product'

export interface DropVariant {
  id: string
  label: string
  price: number
  inStock: boolean
  low: boolean
}

/** What a draggable card knows about its product. */
export interface DropProduct {
  slug: string
  name: string
  img: string
  variants: DropVariant[]
}

export type DropDecision = 'add' | 'choose' | 'soldout'

/** What happens when this product is dropped on the bag. */
export function decideDrop(p: Pick<DropProduct, 'variants'>): DropDecision {
  const n = p.variants.filter((v) => v.inStock).length
  return n === 0 ? 'soldout' : n === 1 ? 'add' : 'choose'
}
