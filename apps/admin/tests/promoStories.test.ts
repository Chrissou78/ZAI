import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiError: () => null,
}))

import { api } from '../src/lib/api'
import { fetchClaims, fetchPromos, removePromo, savePromo, uploadBanner } from '../src/sections/club/promoApi'
import { promoProblem } from '../src/sections/club/PromoEditor'
import { formatPromoDay, promoStatus, zurichToday } from '../src/sections/club/promoUtil'
import { archiveStory, fetchStories, saveStory, storyPayload, uploadStoryImage, type StoryInput } from '../src/sections/content/storiesApi'
import { bodyToText, filterStories, isScheduled, parseBody, slugValid } from '../src/sections/content/storyUtil'

const ok = (data?: unknown, extra: object = {}) => ({ data: { success: true, data, ...extra } })
const mocked = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>

beforeEach(() => {
  for (const fn of Object.values(mocked)) fn.mockReset()
})

const promoInput = { title: 'T', message: 'line 1\n\nline 2', startsOn: '2026-12-01', endsOn: '2026-12-24', points: 250, bannerUrl: '' }

describe('promo requests', () => {
  it('lists promos with the member count', async () => {
    mocked.get.mockResolvedValue(ok({ promos: [{ id: 'p1' }], memberCount: 42 }))
    await expect(fetchPromos()).resolves.toEqual({ promos: [{ id: 'p1' }], memberCount: 42 })
    expect(mocked.get).toHaveBeenCalledWith('/store/admin/promos')
  })

  it('creates with POST and updates with PUT on the encoded id, sending the text as typed', async () => {
    mocked.post.mockResolvedValue(ok({ id: 'new' }))
    mocked.put.mockResolvedValue(ok({ id: 'p 1' }))
    await savePromo(null, promoInput)
    expect(mocked.post).toHaveBeenCalledWith('/store/admin/promos', promoInput)
    await savePromo('p 1', promoInput)
    expect(mocked.put).toHaveBeenCalledWith('/store/admin/promos/p%201', promoInput)
  })

  it('removes with DELETE', async () => {
    mocked.delete.mockResolvedValue(ok())
    await removePromo('p1')
    expect(mocked.delete).toHaveBeenCalledWith('/store/admin/promos/p1')
  })

  it('reads the claims of one promo', async () => {
    mocked.get.mockResolvedValue(ok([{ name: 'A', email: 'a@x.ch', claimedAt: '2026-12-02T10:00:00Z', points: 250 }]))
    await expect(fetchClaims('p/1')).resolves.toHaveLength(1)
    expect(mocked.get).toHaveBeenCalledWith('/store/admin/promos/p%2F1/claims')
    mocked.get.mockResolvedValue(ok(undefined))
    await expect(fetchClaims('p1')).resolves.toEqual([])
  })

  it('throws the server message on a refusal', async () => {
    mocked.post.mockResolvedValue({ data: { success: false, error: 'nope' } })
    await expect(savePromo(null, promoInput)).rejects.toThrow('nope')
    mocked.delete.mockResolvedValue({ data: { success: false } })
    await expect(removePromo('p1')).rejects.toThrow('remove failed')
  })

  it('uploads the banner as a data URI and returns its url', async () => {
    mocked.post.mockResolvedValue(ok({ url: 'https://img/b.png' }))
    await expect(uploadBanner('data:image/png;base64,AA')).resolves.toBe('https://img/b.png')
    expect(mocked.post).toHaveBeenCalledWith('/store/deals/admin/upload-image', { image: 'data:image/png;base64,AA' })
  })
})

describe('promo rules', () => {
  it('checks title, dates and points like the server', () => {
    const base = { title: 'T', startsOn: '2026-12-01', endsOn: '2026-12-02', points: 100 }
    expect(promoProblem(base)).toBeNull()
    expect(promoProblem({ ...base, title: '  ' })).toBe('titleRequired')
    expect(promoProblem({ ...base, startsOn: '' })).toBe('datesRequired')
    expect(promoProblem({ ...base, endsOn: '2026-11-30' })).toBe('endBeforeStart')
    expect(promoProblem({ ...base, points: 0 })).toBe('points')
    expect(promoProblem({ ...base, points: 100_001 })).toBe('points')
    expect(promoProblem({ ...base, points: 1.5 })).toBe('points')
  })

  it('works out live, scheduled and ended with both days inclusive', () => {
    const p = { startsOn: '2026-12-10', endsOn: '2026-12-12' }
    expect(promoStatus(p, '2026-12-09')).toBe('scheduled')
    expect(promoStatus(p, '2026-12-10')).toBe('live')
    expect(promoStatus(p, '2026-12-12')).toBe('live')
    expect(promoStatus(p, '2026-12-13')).toBe('ended')
  })

  it('formats days and the Zurich day', () => {
    expect(formatPromoDay('2026-12-01', 'en')).toContain('2026')
    expect(formatPromoDay('bad', 'en')).toBe('bad')
    expect(zurichToday(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02')
  })
})

const storyInput: StoryInput = {
  title: 'S', media_type: 'article', category: 'editorial', description: '', media_url: '', thumbnail_url: '', duration: '',
  exclusive: true, featured: false, published_at: '2026-12-01T10:00:00.000Z',
}

describe('story requests', () => {
  it('lists every story and says whether the main-site fields exist', async () => {
    mocked.get.mockResolvedValue(ok([{ id: 's1' }], { mainSiteFields: true }))
    await expect(fetchStories()).resolves.toEqual({ stories: [{ id: 's1' }], mainSiteFields: true })
    expect(mocked.get).toHaveBeenCalledWith('/store/media/admin')
    mocked.get.mockResolvedValue(ok([]))
    await expect(fetchStories()).resolves.toEqual({ stories: [], mainSiteFields: false })
  })

  it('creates with POST and updates with PUT on the id', async () => {
    mocked.post.mockResolvedValue(ok({ id: 'n' }))
    mocked.put.mockResolvedValue(ok())
    await saveStory(null, storyInput)
    expect(mocked.post).toHaveBeenCalledWith('/store/media/admin', storyInput)
    await saveStory('s 1', storyInput)
    expect(mocked.put).toHaveBeenCalledWith('/store/media/admin/s%201', storyInput)
  })

  it('sends showOnMain, slug and body only when set', async () => {
    mocked.post.mockResolvedValue(ok())
    await saveStory(null, storyInput)
    const plain = mocked.post.mock.calls[0][1]
    expect(plain).not.toHaveProperty('show_on_main')
    expect(plain).not.toHaveProperty('slug')
    expect(plain).not.toHaveProperty('body')
    expect(plain).not.toHaveProperty('showOnMain')

    await saveStory(null, { ...storyInput, showOnMain: true, slug: 'my-story', body: ['one', 'two'] })
    expect(mocked.post.mock.calls[1][1]).toMatchObject({ show_on_main: true, slug: 'my-story', body: ['one', 'two'] })
    expect(mocked.post.mock.calls[1][1]).not.toHaveProperty('showOnMain')

    // An empty slug is "set": it clears the slug on the server.
    expect(storyPayload({ ...storyInput, showOnMain: false, slug: '', body: [] })).toMatchObject({ show_on_main: false, slug: '', body: [] })
  })

  it('archives with DELETE and uploads an image', async () => {
    mocked.delete.mockResolvedValue(ok())
    await archiveStory('s1')
    expect(mocked.delete).toHaveBeenCalledWith('/store/media/admin/s1')
    mocked.post.mockResolvedValue(ok({ url: 'https://img/s.png' }))
    await expect(uploadStoryImage('data:image/png;base64,AA')).resolves.toBe('https://img/s.png')
    expect(mocked.post).toHaveBeenLastCalledWith('/store/deals/admin/upload-image', { image: 'data:image/png;base64,AA' })
  })

  it('throws the server message when success is false', async () => {
    mocked.post.mockResolvedValue({ data: { success: false, error: 'conflict' } })
    await expect(saveStory(null, storyInput)).rejects.toThrow('conflict')
  })
})

describe('story helpers', () => {
  it('validates slugs like the server', () => {
    expect(slugValid('my-story-2')).toBe(true)
    expect(slugValid('My-Story')).toBe(false)
    expect(slugValid('a--b')).toBe(false)
    expect(slugValid('-a')).toBe(false)
    expect(slugValid('a'.repeat(81))).toBe(false)
  })

  it('turns blank-line separated text into paragraphs and back', () => {
    expect(parseBody('one\n\n\ntwo  \n\n  \n\nthree\nstill three')).toEqual(['one', 'two', 'three\nstill three'])
    expect(parseBody('')).toEqual([])
    expect(bodyToText(['a', 'b'])).toBe('a\n\nb')
    expect(bodyToText(null)).toBe('')
  })

  it('marks a future publish date as scheduled', () => {
    const now = Date.parse('2026-12-03T12:00:00Z')
    expect(isScheduled({ published_at: '2026-12-04T00:00:00Z' }, now)).toBe(true)
    expect(isScheduled({ published_at: '2026-12-03T11:00:00Z' }, now)).toBe(false)
  })

  it('filters on where a story appears, so a story on both is in each list', () => {
    const list = [
      { id: 'a', show_on_main: true },
      { id: 'b', show_on_main: false },
      { id: 'c' },
      { id: 'd', show_on_main: true, show_in_club: false },
    ] as any[]
    expect(filterStories(list, 'all')).toHaveLength(4)
    expect(filterStories(list, 'main').map((s) => s.id)).toEqual(['a', 'd'])
    expect(filterStories(list, 'club').map((s) => s.id)).toEqual(['a', 'b', 'c'])
  })

  it('sends show_in_club only when set', () => {
    expect(storyPayload({ ...storyInput, showInClub: false, showOnMain: true })).toMatchObject({ show_in_club: false, show_on_main: true })
    expect(storyPayload(storyInput)).not.toHaveProperty('show_in_club')
  })
})
