# Admin and site requests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the seven owner requests of 2026-12-17 (spec
`docs/superpowers/specs/2026-12-17-admin-and-site-requests-design.md`) on the preview.

**Architecture:** Club API (`api/`, Node ESM + pg, served by `server.js`), admin app
(`apps/admin`, React/Vite), main site (`apps/main`, Next.js 16). Each task is shipped on its own:
tests, push to `shop-backend`, Dokploy autodeploys zai-club / zai-admin / zai-main.

**Tech Stack:** Node 22 ESM, PostgreSQL, React 18 + react-i18next, Next.js 16, Vitest.

## Global Constraints

- Preview only: never touch the live club (branch `main`, experience.zai.ch) or its database.
- Admin texts in all five locales (`apps/admin/src/i18n/{en,de,fr,cs,zh}.json`); `tests/i18n.test.ts` requires identical key sets.
- Schema changes go in `initDB()` in `api/db.js` as `ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS`, guarded like the existing main-site columns.
- Commands (PowerShell): root API tests `$env:TEST_DATABASE_URL='postgres://zai:zai@127.0.0.1:55440/zai_test'; node node_modules\vitest\vitest.mjs run <file>`; admin `cd apps\admin; node ..\..\node_modules\vitest\vitest.mjs run`, `node node_modules\typescript\bin\tsc --noEmit -p .`, `node node_modules\vite\bin\vite.js build`; main `cd apps\main; node node_modules\vitest\vitest.mjs run`.
- Plans for tasks 2–7 are appended here when each task starts (they depend on what the previous one leaves in place).

---

### Task 1: Upload button for event images

**Files:**
- Create: `apps/admin/src/sections/main/ImageField.tsx` — preview + address field + Upload button, reusable (Task 4 uses it for the 5 product image slots).
- Modify: `apps/admin/src/sections/main/EventsPage.tsx:263-265` — use `ImageField` for the event image.
- Modify: `apps/admin/src/sections/main/ProductEditor.tsx:286-307` — use `ImageField` for the main image (same behaviour as today).

**Interfaces:**
- Produces: `ImageField({ label, value, onChange, onError, onBusy?, placeholder? })` — `value`/`onChange` is the image address string; `onError(msg)` receives an already-translated upload error; `onBusy(b)` lets the form disable Save while uploading.

- [ ] **Step 1: Write `ImageField.tsx`**

```tsx
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Field } from '../../ui/Field'
import { mainAsset } from '../../lib/mainAsset'
import { describeError, readAsDataUri, uploadImage } from './shopApi'

/** An image address with a preview and an Upload button (JPG/PNG/WebP up to 8 MB). */
export function ImageField({ label, value, onChange, onError, onBusy, placeholder }: {
  label: string
  value: string
  onChange: (url: string) => void
  onError: (message: string) => void
  onBusy?: (busy: boolean) => void
  placeholder?: string
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const mark = (b: boolean) => { setBusy(b); onBusy?.(b) }

  const upload = async (file: File | undefined) => {
    if (!file) return
    mark(true)
    try {
      onChange(await uploadImage(await readAsDataUri(file)))
    } catch (e) {
      onError(describeError(e, t, 'adminStore.dealForm.imageUploadFailed'))
    } finally {
      mark(false)
    }
  }

  return (
    <div className="m-imgrow">
      <div className="m-imgprev">{value ? <img src={mainAsset(value)} alt="" /> : <span>{t('adminStore.shop.editor.noImage')}</span>}</div>
      <div className="m-imgfields">
        <Field label={label}>
          <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label={t('adminStore.shop.editor.upload')}
          onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="btn btn--sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? t('adminStore.shop.editor.uploading') : t('adminStore.shop.editor.upload')}
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Use it in EventsPage** — replace the image `Field` with
`<ImageField label={t('adminStore.mainSite.events.fields.image')} value={draft.image_url} placeholder="https://..." onChange={(u) => set({ image_url: u })} onError={setError} onBusy={setUploading} />`, add `const [uploading, setUploading] = useState(false)` and `disabled={saving || uploading}` on Save.

- [ ] **Step 3: Use it in ProductEditor** for the main image (`onBusy={setUploading}`, `onError={setError}`), removing the inline file input for it.

- [ ] **Step 4: Verify** — admin tests, `tsc`, build; then in the local admin (vite on 3312 + local API) upload a file on an event and on a product: preview shows, address filled, Save enabled after upload.

- [ ] **Step 5: Commit and push** — `git add apps/admin/src/sections/main && git commit -m "Add an Upload image button to the event form"`, push `shop-backend`, check zai-admin.
