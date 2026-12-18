import { describe, expect, it } from 'vitest'
import { isWalletTwoOrigin, readWalletTwoMessage } from '../src/auth/walletTwo'

describe('WalletTwo frame messages', () => {
  it('accepts wallettwo.com and its subdomains only', () => {
    expect(isWalletTwoOrigin('https://wallet.wallettwo.com')).toBe(true)
    expect(isWalletTwoOrigin('https://wallettwo.com')).toBe(true)
    expect(isWalletTwoOrigin('https://evilwallettwo.com')).toBe(false)
    expect(isWalletTwoOrigin('https://wallettwo.com.evil.io')).toBe(false)
    expect(isWalletTwoOrigin('null')).toBe(false)
  })
  it('ignores auth steps and messages without a token', () => {
    expect(readWalletTwoMessage({ type: 'pin_required', token: 'x' })).toBeNull()
    expect(readWalletTwoMessage({ type: 'ready' })).toBeNull()
    expect(readWalletTwoMessage('hello')).toBeNull()
  })
  it('reads the token under any of its names', () => {
    expect(readWalletTwoMessage({ code: 'c', userId: 'u', wallet: '0xA' })).toEqual({ token: 'c', userId: 'u', wallet: '0xA' })
    expect(readWalletTwoMessage({ access_token: 'a', address: '0xB' })).toEqual({ token: 'a', userId: '0xB', wallet: '0xB' })
    expect(readWalletTwoMessage({ accessToken: 't', id: 'i' })).toEqual({ token: 't', userId: 'i', wallet: undefined })
  })
})
