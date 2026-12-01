import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const asset = (name: string) => path.join(__dirname, '..', 'public', 'assets', name)

describe('assets', () => {
  it('has the logo and hero image', () => {
    expect(existsSync(asset('zai-logo.svg'))).toBe(true)
    expect(existsSync(asset('hero-alps.jpg'))).toBe(true)
  })
})
