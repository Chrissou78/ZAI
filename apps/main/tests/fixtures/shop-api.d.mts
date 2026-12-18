import type { ApiEvent, ApiProduct, ApiStory } from '../../src/lib/shopApi'

export const SOLD_OUT: string[]
export const LOW: string[]
export function buildFixture(now?: Date): {
  products: (ApiProduct & { id: string; variants: NonNullable<ApiProduct['variants']> })[]
  events: { upcoming: ApiEvent[]; past: ApiEvent[] }
  stories: (ApiStory & { id: string })[]
}
export function answer(pathname: string, search?: string): [number, unknown?]
