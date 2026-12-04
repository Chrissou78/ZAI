import { afterEach, describe, expect, it, vi } from 'vitest'
import { clubUrl } from '@/lib/club'

describe('clubUrl', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('uses NEXT_PUBLIC_CLUB_URL without a trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_CLUB_URL', 'https://zai-expe.qwilon.com/')
    expect(clubUrl()).toBe('https://zai-expe.qwilon.com')
  })
  it('falls back to the live club', () => {
    vi.stubEnv('NEXT_PUBLIC_CLUB_URL', '')
    expect(clubUrl()).toBe('https://zai.onchainlabs.ch')
  })
})
