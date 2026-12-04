import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { apiError, errorText } from '../src/lib/errors'

const t = (key: string) => key
const FALLBACK = 'adminStore.common.saveFailed'
const answer = (status: number, data: unknown = {}) => ({ isAxiosError: true, message: `Request failed with status code ${status}`, response: { status, data } })

describe('apiError', () => {
  it('returns the server error code, never axios’ English message', () => {
    expect(apiError(answer(409, { error: 'conflict' }))).toBe('conflict')
    expect(apiError(answer(500, { message: 'Something broke' }))).toBeNull()
    expect(apiError({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' })).toBeNull()
    expect(apiError(new AxiosError('timeout of 20000ms exceeded', 'ECONNABORTED'))).toBeNull()
    expect(apiError(undefined)).toBeNull()
  })
  it('reads the code a section threw for a { success: false } answer', () => {
    expect(apiError(new Error('not_found'))).toBe('not_found')
    expect(apiError(new Error('load failed'))).toBeNull()
  })
})

describe('errorText', () => {
  it('network failure → unreachable', () => {
    expect(errorText(new AxiosError('Network Error', 'ERR_NETWORK'), t, FALLBACK)).toBe('admin.errors.unreachable')
    expect(errorText({ isAxiosError: true, message: 'Network Error' }, t, FALLBACK)).toBe('admin.errors.unreachable')
  })
  it('timeout (ECONNABORTED) → unreachable', () => {
    expect(errorText(new AxiosError('timeout of 20000ms exceeded', 'ECONNABORTED'), t, FALLBACK)).toBe('admin.errors.unreachable')
  })
  it('502 api_unreachable from the proxy → unreachable', () => {
    expect(errorText(answer(502, { error: 'api_unreachable' }), t, FALLBACK)).toBe('admin.errors.unreachable')
  })
  it('401 / 403 → forbidden', () => {
    expect(errorText(answer(401, { error: 'Unauthorized' }), t, FALLBACK)).toBe('admin.errors.forbidden')
    expect(errorText(answer(403, { error: 'Forbidden' }), t, FALLBACK)).toBe('admin.errors.forbidden')
  })
  it('404 not_found → notFound', () => {
    expect(errorText(answer(404, { error: 'not_found' }), t, FALLBACK)).toBe('admin.errors.notFound')
    expect(errorText(answer(404, { error: 'Deal not found' }), t, FALLBACK)).toBe('admin.errors.notFound')
  })
  it('409 → conflict', () => {
    expect(errorText(answer(409, { error: 'Voucher has already been used' }), t, FALLBACK)).toBe('admin.errors.conflict')
    expect(errorText(new Error('conflict'), t, FALLBACK)).toBe('admin.errors.conflict')
  })
  it('429 → tooMany', () => {
    expect(errorText(answer(429), t, FALLBACK)).toBe('admin.errors.tooMany')
  })
  it('500 / internal_error → server', () => {
    expect(errorText(answer(500, { error: 'internal_error' }), t, FALLBACK)).toBe('admin.errors.server')
    expect(errorText(answer(503), t, FALLBACK)).toBe('admin.errors.server')
  })
  it('an unknown code or English sentence → the fallback key', () => {
    expect(errorText(answer(400, { error: 'weird_code' }), t, FALLBACK)).toBe(FALLBACK)
    expect(errorText(answer(400, { error: 'Title is required' }), t, 'adminStore.promos.form.errors.saveFailed')).toBe('adminStore.promos.form.errors.saveFailed')
    expect(errorText(new Error('read failed'), t, FALLBACK)).toBe(FALLBACK)
    expect(errorText(undefined, t, FALLBACK)).toBe(FALLBACK)
  })
})
