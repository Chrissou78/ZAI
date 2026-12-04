import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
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

// Why the last refresh failed, when the club did not answer with a refusal (restart, rate
// limit, network): the original request is rejected with this so the section shows its
// normal error instead of a sign-out.
let refreshFailure: unknown = null
const postRefresh = async (url: string, body: unknown) => {
  refreshFailure = null
  try {
    const r = await bare.post(url, body)
    if (r.status !== 200) {
      refreshFailure = new AxiosError(`Refresh failed with status code ${r.status}`, undefined, r.config, r.request, r)
    }
    return { status: r.status, data: r.data }
  } catch (e) {
    refreshFailure = e
    throw e
  }
}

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
        // The refresh token is still stored: the club could not answer (restart, 429,
        // network), it did not refuse us. Stay signed in and let the section show the error.
        if (readSession().refresh) return Promise.reject(refreshFailure ?? error)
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

export { apiError, errorText } from './errors'
