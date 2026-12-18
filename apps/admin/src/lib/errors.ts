/*
 * Turns a failed API call into something an admin can read in their own language.
 * Kept apart from lib/api.ts (no axios instance, no interceptors) so it is easy to test
 * and so tests that mock the api client still get the real translator.
 */

type Translate = (key: string) => string

/**
 * The server's error code, if the failure carried one: `error` in the JSON answer, or the
 * code a section's unwrap() threw for a { success: false, error } answer. Never axios' own
 * English message ("Network Error", "Request failed with status code 500").
 */
export function apiError(err: unknown): string | null {
  const e = err as any
  const data = e?.response?.data
  if (data && typeof data === 'object' && typeof data.error === 'string' && data.error) return data.error
  const fromAxios = Boolean(e?.isAxiosError || e?.response)
  if (err instanceof Error && !fromAxios && /^[a-z][a-z0-9_]*$/i.test(err.message)) return err.message
  return null
}

const UNREACHABLE_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT', 'ERR_NETWORK', 'ECONNREFUSED', 'ECONNRESET'])

/** The admin.errors key for the common failures, or null when nothing general applies. */
export function errorKey(err: unknown): string | null {
  const e = err as any
  const status: number | undefined = e?.response?.status
  const code = (apiError(err) || '').toLowerCase()

  if (code === 'api_unreachable' || UNREACHABLE_CODES.has(e?.code) || (e?.isAxiosError && !e?.response)) {
    return 'admin.errors.unreachable'
  }
  if (code === 'unauthorized' || code === 'forbidden' || status === 401 || status === 403) return 'admin.errors.forbidden'
  if (code === 'not_found' || status === 404) return 'admin.errors.notFound'
  if (code === 'conflict' || status === 409) return 'admin.errors.conflict'
  if (code === 'rate_limited' || code === 'too_many_requests' || status === 429) return 'admin.errors.tooMany'
  if (code === 'internal_error' || (status !== undefined && status >= 500)) return 'admin.errors.server'
  return null
}

/**
 * A localized message for a failed call: the common failures by code or status, otherwise
 * the section's own fallback (e.g. adminStore.common.saveFailed). Sections that know their
 * own codes map those first and call this for the rest.
 */
export function errorText(err: unknown, t: Translate, fallbackKey: string): string {
  return t(errorKey(err) ?? fallbackKey)
}
