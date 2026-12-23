import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiError, errorText } from '../../lib/errors'
import { mainAsset } from '../../lib/mainAsset'
import { DateTimeField } from '../../ui/DateTimeField'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { imageProblem } from '../club/dealUtil'
import { readAsDataUri, saveStory, uploadStoryImage, type Story, type StoryInput } from './storiesApi'
import { bodyToText, parseBody, placementFlags, placementOf, slugValid, toLocalInput, type Placement } from './storyUtil'
import './content.css'

const TYPES = [
  ['article', 'article'],
  ['video', 'video'],
  ['photo', 'photo'],
  ['product_launch', 'productLaunch'],
] as const
const PLACEMENTS: Placement[] = ['club', 'main', 'both']
const CATEGORIES = [
  ['editorial', 'editorial'],
  ['behind_the_scenes', 'behindTheScenes'],
  ['tech', 'tech'],
  ['lifestyle', 'lifestyle'],
  ['product', 'product'],
] as const

interface Draft {
  title: string
  media_type: string
  category: string
  description: string
  media_url: string
  thumbnail_url: string
  duration: string
  exclusive: boolean
  featured: boolean
  published_at: string | null
  placement: Placement
  slug: string
  bodyText: string
}

function toDraft(s: Story | null): Draft {
  return {
    title: s?.title ?? '',
    media_type: s?.media_type || 'article',
    category: s?.category || 'editorial',
    description: s?.description ?? '',
    media_url: s?.media_url ?? '',
    thumbnail_url: s?.thumbnail_url ?? '',
    duration: s?.duration ?? '',
    exclusive: s ? s.exclusive !== false : true,
    featured: s?.featured === true,
    published_at: s?.published_at ?? new Date().toISOString(),
    placement: s ? placementOf(s) : 'club',
    slug: s?.slug || '',
    bodyText: bodyToText(s?.body),
  }
}

export default function StoryEditor({
  story,
  mainSiteFields,
  onClose,
  onSaved,
}: {
  /** null = a new story */
  story: Story | null
  /** Whether the server has the main-site columns; without them that section is not shown or sent. */
  mainSiteFields: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [d, setD] = useState<Draft>(() => toDraft(story))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const set = <K extends keyof Draft>(key: K, val: Draft[K]) => {
    setError(null)
    setD((p) => ({ ...p, [key]: val }))
  }

  const save = async () => {
    const slug = d.slug.trim()
    if (mainSiteFields && slug && !slugValid(slug)) {
      setError(t('adminStore.mainSite.story.slugInvalid'))
      return
    }
    const input: StoryInput = {
      title: d.title,
      media_type: d.media_type,
      category: d.category,
      description: d.description,
      media_url: d.media_url,
      thumbnail_url: d.thumbnail_url,
      duration: d.duration,
      exclusive: d.exclusive,
      featured: d.featured,
      published_at: d.published_at,
      // Without the main-site columns these are not sent, so saving never changes them.
      ...(mainSiteFields ? { ...placementFlags(d.placement), slug, body: parseBody(d.bodyText) } : {}),
    }
    setSaving(true)
    setError(null)
    try {
      await saveStory(story?.id ?? null, input)
      onSaved()
    } catch (e) {
      if (!mounted.current) return
      const code = apiError(e)
      setError(code === 'conflict' ? t('adminStore.mainSite.story.slugTaken') : errorText(e, t, 'adminStore.common.saveFailed'))
    } finally {
      if (mounted.current) setSaving(false)
    }
  }

  const upload = async (file: File) => {
    setError(null)
    const problem = imageProblem(file)
    if (problem) {
      setError(t(`adminStore.dealForm.${problem}`))
      return
    }
    setUploading(true)
    try {
      const url = await uploadStoryImage(await readAsDataUri(file))
      if (mounted.current) set('thumbnail_url', url)
    } catch (e) {
      if (mounted.current) setError(errorText(e, t, 'adminStore.dealForm.imageUploadFailed'))
    } finally {
      if (mounted.current) setUploading(false)
    }
  }

  return (
    <Dialog
      wide
      title={story ? t('adminStore.mediaForm.editTitle') : t('adminStore.mediaForm.newTitle')}
      onClose={onClose}
      footer={
        <>
          {error && (
            <p className="s-error s-foot-msg" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t('adminStore.common.cancel')}
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving || uploading || !d.title.trim()}>
            {saving ? t('adminStore.common.saving') : story ? t('adminStore.common.update') : t('adminStore.common.create')}
          </button>
        </>
      }
    >
      <div className="s-stack">
        <Field label={t('adminStore.mediaForm.title')}>
          <input value={d.title} onChange={(e) => set('title', e.target.value)} placeholder={t('adminStore.mediaForm.titlePlaceholder')} />
        </Field>
        <div className="s-grid2">
          <Field label={t('adminStore.mediaForm.type')}>
            <select value={d.media_type} onChange={(e) => set('media_type', e.target.value)}>
              {TYPES.map(([value, key]) => (
                <option key={value} value={value}>
                  {t(`adminStore.mediaForm.typeOptions.${key}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('adminStore.mediaForm.category')}>
            <select value={d.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map(([value, key]) => (
                <option key={value} value={value}>
                  {t(`adminStore.mediaForm.categoryOptions.${key}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t('adminStore.mediaForm.description')} hint={mainSiteFields ? t('adminStore.mediaForm.descriptionHint') : undefined}>
          <textarea value={d.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        {/* The article is the same in the club and on the main site, so it does not depend on where the story appears. */}
        {mainSiteFields && (
          <Field label={t('adminStore.mainSite.story.body')} hint={t('adminStore.mainSite.story.bodyHint')}>
            <textarea className="c-body" value={d.bodyText} onChange={(e) => set('bodyText', e.target.value)} />
          </Field>
        )}
        <Field label={t('adminStore.mediaForm.mediaUrl')}>
          <input value={d.media_url} onChange={(e) => set('media_url', e.target.value)} placeholder="https://..." />
        </Field>

        <div>
          <Field label={t('adminStore.mediaForm.thumbnailUrl')}>
            <input value={d.thumbnail_url} onChange={(e) => set('thumbnail_url', e.target.value)} placeholder="https://..." />
          </Field>
          <div className="s-inline" style={{ marginTop: 8 }}>
            <span className="btn s-upload" aria-disabled={uploading || undefined} style={uploading ? { opacity: 0.6 } : undefined}>
              {uploading ? t('adminStore.dealForm.imageUploading') : t('adminStore.dealForm.imageUploadButton')}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading}
                aria-label={t('adminStore.dealForm.imageUploadButton')}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void upload(f)
                }}
              />
            </span>
            <span className="s-dim">{t('adminStore.dealForm.imageUploadHint')}</span>
          </div>
          {d.thumbnail_url && <img className="s-preview" src={mainAsset(d.thumbnail_url)} alt="" />}
        </div>

        <div className="s-grid2">
          <Field label={t('adminStore.mediaForm.duration')}>
            <input value={d.duration} onChange={(e) => set('duration', e.target.value)} placeholder="4:32" />
          </Field>
          <Field label={t('adminStore.mediaForm.publishedAt')} hint={t('adminStore.stories.scheduleHint')}>
            <DateTimeField value={toLocalInput(d.published_at)} onChange={(v) => set('published_at', v ? new Date(v).toISOString() : null)} />
          </Field>
        </div>

        <div className="c-checks">
          <label className="s-check">
            <input type="checkbox" checked={d.exclusive} onChange={(e) => set('exclusive', e.target.checked)} />
            {t('adminStore.mediaForm.exclusive')}
          </label>
          <label className="s-check">
            <input type="checkbox" checked={d.featured} onChange={(e) => set('featured', e.target.checked)} />
            {t('adminStore.common.featured')}
          </label>
        </div>

        {mainSiteFields && (
          <fieldset className="c-main">
            <legend>{t('adminStore.stories.placement.label')}</legend>
            <div className="c-place" role="radiogroup" aria-label={t('adminStore.stories.placement.label')}>
              {PLACEMENTS.map((p) => (
                <label key={p} className="c-place__opt">
                  <input type="radio" name="story-placement" value={p} checked={d.placement === p} onChange={() => set('placement', p)} />
                  <span>{t(`adminStore.stories.placement.${p}`)}</span>
                </label>
              ))}
            </div>
            {d.placement !== 'club' && d.exclusive && (
              <p className="s-error" role="note">
                {t('adminStore.mainSite.story.exclusiveWarning')}
              </p>
            )}
            {d.placement !== 'club' && (
              <Field
                label={t('adminStore.mainSite.story.slug')}
                error={!d.slug.trim() ? t('adminStore.mainSite.story.slugNeeded') : undefined}
              >
                <input value={d.slug} onChange={(e) => set('slug', e.target.value.toLowerCase())} placeholder="my-story" />
              </Field>
            )}
          </fieldset>
        )}
      </div>
    </Dialog>
  )
}
