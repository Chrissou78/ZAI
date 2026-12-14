import { describe, it, expect } from 'vitest'
import { stickyOffset, activeSection, modelsLabel, sameSectionHash } from '@/lib/shopScroll'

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

describe('sameSectionHash', () => {
  const ids = ['ski', 'apparel', 'quiz']
  const cur = { origin: 'https://zai.ch', pathname: '/collection' }
  it('matches a relative hash link on the same page', () => expect(sameSectionHash('/collection#apparel', cur, ids)).toBe('apparel'))
  it('matches a bare hash and an absolute same-origin url', () => {
    expect(sameSectionHash('#quiz', cur, ids)).toBe('quiz')
    expect(sameSectionHash('https://zai.ch/collection#ski', cur, ids)).toBe('ski')
  })
  it('ignores a trailing slash difference', () => expect(sameSectionHash('/collection/#ski', cur, ids)).toBe('ski'))
  it('rejects other pages, other origins, unknown ids and no hash', () => {
    expect(sameSectionHash('/events#ski', cur, ids)).toBeNull()
    expect(sameSectionHash('https://other.com/collection#ski', cur, ids)).toBeNull()
    expect(sameSectionHash('/collection#nope', cur, ids)).toBeNull()
    expect(sameSectionHash('/collection', cur, ids)).toBeNull()
  })
  it('survives a malformed url or hash', () => {
    expect(sameSectionHash('http://[bad', cur, ids)).toBeNull()
    expect(sameSectionHash('/collection#%E0%A4%A', cur, ids)).toBeNull()
  })
})

describe('modelsLabel', () => {
  it('pads to two digits', () => expect(modelsLabel(3)).toBe('03 models'))
  it('keeps two-digit counts', () => expect(modelsLabel(12)).toBe('12 models'))
  it('keeps the plural label as in the design', () => expect(modelsLabel(1)).toBe('01 models'))
})
