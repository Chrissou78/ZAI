import { api } from '../../lib/api'
import { readAsDataUri } from '../main/shopApi'

/*
 * The club's stories (members' updates) and, for the ones flagged, the main-site journal.
 * The main-site fields (show_on_main, slug, body) only exist when the API says so
 * (`mainSiteFields` in the list answer), exactly as the club's own admin handles it.
 */

export { readAsDataUri }

interface Envelope<T> { success?: boolean; data?: T; error?: string; mainSiteFields?: boolean }

const enc = encodeURIComponent

function unwrap<T>(r: { data?: Envelope<T> }, fallback: string): T {
  if (!r.data?.success) throw new Error(r.data?.error || fallback)
  return r.data.data as T
}

export interface Story {
  id: string
  title: string
  media_type: string
  category: string
  description: string
  media_url: string
  thumbnail_url: string
  duration: string
  exclusive: boolean
  /** ISO instant; in the future means scheduled. */
  published_at: string
  featured: boolean
  /** Only present when the database has the main-site columns. */
  show_on_main?: boolean
  /** false = on the main site only; absent on older databases (= in the club). */
  show_in_club?: boolean
  slug?: string | null
  body?: string[] | null
}

/** What a save carries. The three main-site fields are left out unless they are set. */
export interface StoryInput {
  title: string
  media_type: string
  category: string
  description: string
  media_url: string
  thumbnail_url: string
  duration: string
  exclusive: boolean
  published_at: string | null
  featured: boolean
  showOnMain?: boolean
  showInClub?: boolean
  slug?: string
  body?: string[]
}

/** Every active story, scheduled ones too, and whether the main-site fields exist. */
export async function fetchStories(): Promise<{ stories: Story[]; mainSiteFields: boolean }> {
  const r = await api.get<Envelope<Story[]>>('/store/media/admin')
  const stories = unwrap<Story[]>(r, 'load failed') || []
  return { stories, mainSiteFields: r.data?.mainSiteFields === true }
}

/** The request body: main-site fields only when the editor set them, so a save never changes what it did not show. */
export function storyPayload(input: StoryInput): Record<string, unknown> {
  const { showOnMain, showInClub, slug, body, ...rest } = input
  const out: Record<string, unknown> = { ...rest }
  if (showOnMain !== undefined) out.show_on_main = showOnMain
  if (showInClub !== undefined) out.show_in_club = showInClub
  if (slug !== undefined) out.slug = slug
  if (body !== undefined) out.body = body
  return out
}

export async function saveStory(id: string | null, input: StoryInput): Promise<void> {
  const payload = storyPayload(input)
  const r = id ? await api.put(`/store/media/admin/${enc(id)}`, payload) : await api.post('/store/media/admin', payload)
  unwrap(r, 'save failed')
}

/** Soft delete: the story is deactivated, not erased. */
export async function archiveStory(id: string): Promise<void> {
  unwrap(await api.delete(`/store/media/admin/${enc(id)}`), 'archive failed')
}

/** JPG/PNG/WebP up to 8 MB, hosted by the club. */
export async function uploadStoryImage(dataUri: string): Promise<string> {
  const r = await api.post('/store/deals/admin/upload-image', { image: dataUri })
  const url = (r.data as any)?.data?.url
  if (!url) throw new Error((r.data as any)?.error || 'no url')
  return url
}
