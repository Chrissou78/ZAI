import { describe, expect, it } from 'vitest'
import { currentFor } from '@/components/site/navCurrent'

describe('currentFor', () => {
  it('marks the Experience Club page', () => {
    expect(currentFor('/experience')).toBe('experience')
  })
  it('keeps the other sections', () => {
    expect(currentFor('/')).toBe('home')
    expect(currentFor('/collection/titan')).toBe('ski')
    expect(currentFor('/events')).toBe('events')
    expect(currentFor('/about')).toBe('about')
    expect(currentFor('/journal/x')).toBe('story')
  })
  it('has no active link elsewhere', () => {
    expect(currentFor('/dealers')).toBeNull()
  })
})
