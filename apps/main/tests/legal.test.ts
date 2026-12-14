import { describe, it, expect } from 'vitest'
import { legalBlocks } from '@/lib/legal'

describe('legalBlocks', () => {
  it('reads headings, paragraphs and list items from plain markdown', () => {
    expect(legalBlocks('## Scope\n\nThese terms apply.\nTo all orders.\n\n### Payment\n- Card\n- Twint\n')).toEqual([
      { kind: 'h2', text: 'Scope' },
      { kind: 'p', text: 'These terms apply. To all orders.' },
      { kind: 'h3', text: 'Payment' },
      { kind: 'li', text: 'Card' },
      { kind: 'li', text: 'Twint' },
    ])
  })
  it('is empty for blank text', () => expect(legalBlocks(' \n\n ')).toEqual([]))
})
