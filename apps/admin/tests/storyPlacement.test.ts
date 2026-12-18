import { describe, expect, it } from 'vitest'
import { placementFlags, placementOf } from '../src/sections/content/storyUtil'

describe('story placement', () => {
  it('reads club, main or both from the two flags', () => {
    expect(placementOf({ show_on_main: false, show_in_club: true })).toBe('club')
    expect(placementOf({ show_on_main: true, show_in_club: false })).toBe('main')
    expect(placementOf({ show_on_main: true, show_in_club: true })).toBe('both')
    // Older rows: no show_in_club means in the club; no show_on_main means not on the main site.
    expect(placementOf({ show_on_main: true })).toBe('both')
    expect(placementOf({})).toBe('club')
  })

  it('turns a choice back into the two flags', () => {
    expect(placementFlags('club')).toEqual({ showInClub: true, showOnMain: false })
    expect(placementFlags('main')).toEqual({ showInClub: false, showOnMain: true })
    expect(placementFlags('both')).toEqual({ showInClub: true, showOnMain: true })
  })
})