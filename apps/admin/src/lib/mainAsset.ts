/**
 * Main-site images are stored as paths on the main site ("/assets/ski-onza.png").
 * On the admin's own address those paths would load the admin app instead of the
 * picture, so they are pointed at the main site (VITE_MAIN_SITE_URL, set at build).
 * Full URLs (uploads on IPFS, other hosts) are left as they are.
 */
const MAIN_SITE_URL = String(import.meta.env.VITE_MAIN_SITE_URL || '').trim()

export function mainAsset(url: string | null | undefined, base: string = MAIN_SITE_URL): string {
  const u = (url ?? '').trim()
  const b = base.trim().replace(/\/+$/, '')
  if (!u || !b || !u.startsWith('/') || u.startsWith('//')) return u
  return b + u
}
