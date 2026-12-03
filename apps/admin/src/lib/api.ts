import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { readSession, refreshAccessToken } from './session'

/*
 * Always same-origin /api: the admin's own server forwards it to the club API,
 * so no API address is baked into the build and there is no CORS.
 */
export const api = axios.create({
  baseURL: '/api',
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
})

// A bare client for the refresh call itself, so it never runs through the
// interceptors below (no stale Authorization, no recursive refresh).
const bare = axios.create({ baseURL: '/api', timeout: 20_000, validateStatus: () => true })
const postRefresh = (url: string, body: unknown) => bare.post(url, body).then((r) => ({ status: r.status, data: r.data }))

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean }

export const SIGNED_OUT_EVENT = 'zai-admin:signed-out'
export const NO_ACCESS_EVENT = 'zai-admin:no-access'

api.interceptors.request.use((config) => {
  const { token } = readSession()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status
    const config = error.config as RetryConfig | undefined
    const url = config?.url || ''

    if (status === 401 && config && !/\/auth\/(login|refresh)\b/.test(url)) {
      if (!config._retried) {
        config._retried = true
        const token = await refreshAccessToken(postRefresh)
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
          return api(config)
        }
      }
      // Refresh failed, or the fresh token was refused too: the session is over.
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
      return Promise.reject(error)
    }

    if (status === 403 && /\/admin(\/|\?|$)/.test(url)) {
      window.dispatchEvent(new Event(NO_ACCESS_EVENT))
    }
    return Promise.reject(error)
  },
)

/** The server's error code or message, if the failure carried one. */
export function apiError(err: unknown): string | null {
  const e = err as AxiosError<any> | undefined
  const data = e?.response?.data
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string' && data.error) return data.error
    if (typeof data.message === 'string' && data.message) return data.message
  }
  if (e && typeof (e as any).message === 'string' && (e as any).message) return (e as any).message
  return null
}
