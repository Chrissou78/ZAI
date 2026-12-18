import { describe, expect, it } from 'vitest'
import { mainAsset } from '../src/lib/mainAsset'

const BASE = 'https://zai-main.qwilon.com'

describe('mainAsset', () => {
  it('points a main-site path at the main site', () => {
    expect(mainAsset('/assets/ski-onza.png', BASE)).toBe('https://zai-main.qwilon.com/assets/ski-onza.png')
  })
  it('drops a trailing slash on the base', () => {
    expect(mainAsset('/assets/a.jpg', BASE + '/')).toBe('https://zai-main.qwilon.com/assets/a.jpg')
  })
  it('leaves full URLs alone', () => {
    expect(mainAsset('https://gateway.pinata.cloud/ipfs/abc', BASE)).toBe('https://gateway.pinata.cloud/ipfs/abc')
    expect(mainAsset('//cdn.example.com/a.png', BASE)).toBe('//cdn.example.com/a.png')
  })
  it('leaves paths alone when no main site is set', () => {
    expect(mainAsset('/assets/a.jpg', '')).toBe('/assets/a.jpg')
  })
  it('returns empty for empty input', () => {
    expect(mainAsset('', BASE)).toBe('')
    expect(mainAsset(null, BASE)).toBe('')
    expect(mainAsset(undefined, BASE)).toBe('')
  })
})
