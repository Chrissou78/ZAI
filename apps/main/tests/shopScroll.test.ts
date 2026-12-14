import { describe, it, expect } from 'vitest'
import { stickyOffset, activeSection, modelsLabel } from '@/lib/shopScroll'

describe('stickyOffset', () => {
  it('adds nav, quick bar and a small gap', () => expect(stickyOffset(66, 48)).toBe(122))
  it('treats a missing bar or nav as zero', () => {
    expect(stickyOffset(66, null)).toBe(74)
    expect(stickyOffset(null, null)).toBe(8)
  })
})

describe('activeSection', () => {
  const ids = ['ski', 'apparel', 'accessories', 'skiservice', 'quiz']
  const tops = { ski: 600, apparel: 2000, accessories: 3400, skiservice: 4800, quiz: 5600 }
  it('starts on the first id above every section', () => expect(activeSection(ids, tops, 0, 'ski')).toBe('ski'))
  it('picks the last section whose top has passed the line', () => {
    expect(activeSection(ids, tops, 2100, 'ski')).toBe('apparel')
    expect(activeSection(ids, tops, 5700, 'ski')).toBe('quiz')
  })
  it('skips ids that are not on the page', () => expect(activeSection(ids, { ski: 600 }, 9000, 'ski')).toBe('ski'))
})

describe('modelsLabel', () => {
  it('pads to two digits', () => expect(modelsLabel(3)).toBe('03 models'))
  it('keeps two-digit counts', () => expect(modelsLabel(12)).toBe('12 models'))
  it('keeps the plural label as in the design', () => expect(modelsLabel(1)).toBe('01 models'))
})
