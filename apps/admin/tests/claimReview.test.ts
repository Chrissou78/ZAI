import { describe, expect, it } from 'vitest'
import type { ClaimStatus } from '../src/sections/club/claimsApi'
import {
  canRetryValidate,
  canValidate,
  claimActions,
  initialRwaId,
  isStuckMinting,
  mintFailureText,
  rejectErrorText,
  validateErrorText,
} from '../src/sections/club/claimUtil'
import { createJobQueue } from '../src/sections/club/jobQueue'

const options = [{ rwaId: 'r1' }, { rwaId: 'r2' }]
const plain = { productId: 'r2', productName: 'Ski jacket' }
const cardClaim = { productId: 'stale', productName: 'zai Experience Club Card' }

describe('initialRwaId', () => {
  it('keeps the claim product when it is among the options', () => {
    expect(initialRwaId(plain, options, null)).toBe('r2')
  })
  it('is empty when the claim product is not an option', () => {
    expect(initialRwaId({ ...plain, productId: 'gone' }, options, null)).toBe('')
    expect(initialRwaId({ ...plain, productId: null }, options, null)).toBe('')
  })
  it('is empty when no options loaded', () => {
    expect(initialRwaId(plain, [], null)).toBe('')
  })
  it('uses the resolved card for an Experience Card claim, never the stale id', () => {
    expect(initialRwaId(cardClaim, [], { rwaId: 'card1' })).toBe('card1')
    expect(initialRwaId(cardClaim, [], null)).toBe('')
  })
})

describe('canValidate', () => {
  const base = { isCard: false, rwaId: 'r1', options, card: null, busy: false }
  it('needs a selected product that is visible among the options', () => {
    expect(canValidate(base)).toBe(true)
    expect(canValidate({ ...base, rwaId: 'hidden' })).toBe(false)
    expect(canValidate({ ...base, rwaId: '' })).toBe(false)
    expect(canValidate({ ...base, options: [] })).toBe(false)
  })
  it('is off while busy', () => {
    expect(canValidate({ ...base, busy: true })).toBe(false)
  })
  it('needs the resolved card for an Experience Card claim', () => {
    expect(canValidate({ ...base, isCard: true, rwaId: 'card1', card: { rwaId: 'card1' } })).toBe(true)
    expect(canValidate({ ...base, isCard: true, rwaId: 'card1', card: null })).toBe(false)
  })
  it('is off while held after a validate that did not queue a mint', () => {
    expect(canValidate({ ...base, held: true })).toBe(false)
    expect(canValidate({ ...base, held: false })).toBe(true)
  })
})

describe('claimActions', () => {
  const now = Date.parse('2026-12-04T12:00:00Z')
  const ago = (min: number) => new Date(now - min * 60_000).toISOString()
  const claimAt = (status: ClaimStatus, updatedAt: string, nftId: string | null = null) => ({ status, updatedAt, nftId })

  it('offers validate and reject for a pending claim', () => {
    expect(claimActions(claimAt('pending', ago(1)), now)).toEqual({ validate: true, reject: true })
  })
  it('offers nothing for a fresh minting claim: its mint may still land', () => {
    expect(claimActions(claimAt('minting', ago(1)), now)).toEqual({ validate: false, reject: false })
    expect(claimActions(claimAt('minting', ago(15)), now)).toEqual({ validate: false, reject: false })
  })
  it('offers only reject for a claim stuck in minting (no NFT id, over 15 minutes)', () => {
    expect(claimActions(claimAt('minting', ago(16)), now)).toEqual({ validate: false, reject: true })
    expect(isStuckMinting(claimAt('minting', ago(60)), now)).toBe(true)
  })
  it('offers nothing for a minting claim whose mint was queued (it has an NFT id), however old', () => {
    expect(claimActions(claimAt('minting', ago(600), 'nft-1'), now)).toEqual({ validate: false, reject: false })
  })
  it('offers nothing when the minting time is unknown', () => {
    expect(claimActions(claimAt('minting', 'not a date'), now)).toEqual({ validate: false, reject: false })
  })
  it('offers nothing for validated, rejected or error claims', () => {
    for (const s of ['validated', 'rejected', 'error'] as const) expect(claimActions(claimAt(s, ago(600)), now)).toEqual({ validate: false, reject: false })
  })
})

describe('rejectErrorText', () => {
  const t = (key: string) => key
  it('explains a reject refused because the mint is in progress', () => {
    expect(rejectErrorText({ response: { status: 409, data: { error: 'mint_in_progress' } } }, t)).toBe('admin.errors.mintInProgress')
  })
  it('translates other failures with the rejection fallback', () => {
    expect(rejectErrorText({ response: { status: 400, data: { error: 'Claim is already rejected' } } }, t)).toBe('admin.errors.rejectionFailed')
    expect(rejectErrorText({ response: { status: 500 } }, t)).toBe('admin.errors.server')
  })
})

describe('after a validate that did not queue a mint', () => {
  const t = (key: string, opts?: Record<string, unknown>) => (opts ? `${key}(${opts.error})` : key)

  it('allows another validate only when the reloaded claim is pending', () => {
    expect(canRetryValidate('pending')).toBe(true)
    expect(canRetryValidate('minting')).toBe(false)
    expect(canRetryValidate('validated')).toBe(false)
    expect(canRetryValidate(null)).toBe(false)
    expect(canRetryValidate(undefined)).toBe(false)
  })

  it('says the mint may be running after a timeout, a lost connection, a gateway timeout or a conflict', () => {
    expect(validateErrorText({ isAxiosError: true, code: 'ECONNABORTED' }, t)).toBe('admin.errors.mintMayBeRunning')
    expect(validateErrorText({ isAxiosError: true, code: 'ERR_NETWORK' }, t)).toBe('admin.errors.mintMayBeRunning')
    expect(validateErrorText({ response: { status: 502, data: { error: 'api_unreachable' } } }, t)).toBe('admin.errors.mintMayBeRunning')
    expect(validateErrorText({ response: { status: 504 } }, t)).toBe('admin.errors.mintMayBeRunning')
    expect(validateErrorText({ response: { status: 409, data: { error: 'already_processing' } } }, t)).toBe('admin.errors.mintMayBeRunning')
  })

  it('says the claim changed when the mint was queued for a claim rejected meanwhile', () => {
    expect(validateErrorText({ response: { status: 409, data: { error: 'claim_changed' } } }, t)).toBe('admin.errors.claimChanged')
  })

  it('translates other validate failures, never showing the raw server text', () => {
    expect(validateErrorText({ response: { status: 500, data: { error: 'Failed to validate claim request' } } }, t)).toBe('admin.errors.server')
    expect(validateErrorText({ response: { status: 400, data: { error: 'Claim is already minting' } } }, t)).toBe('admin.errors.validationFailed')
  })

  it('describes a mint that did not start in the admin language, never the mint service text', () => {
    expect(mintFailureText({ uncertain: true, mintError: 'Mint service did not answer' }, t)).toBe('admin.errors.mintMayBeRunning')
    expect(mintFailureText({ mintError: 'No wallet on file for this user' }, t)).toBe('admin.errors.mintStartFailed(admin.errors.noWallet)')
    expect(mintFailureText({ mintError: 'RWA sold out', mintStatus: 400 }, t)).toBe('admin.errors.mintStartFailed(admin.errors.mintRejected)')
    expect(mintFailureText({ mintError: 'Unauthorized', mintStatus: 401 }, t)).toBe('admin.errors.mintStartFailed(admin.errors.mintRejected)')
    expect(mintFailureText({ mintError: 'busy', mintStatus: 429 }, t)).toBe('admin.errors.mintStartFailed(admin.errors.tooMany)')
    expect(mintFailureText({ mintError: 'Mint request failed (HTTP 500)', mintStatus: 500 }, t)).toBe('admin.errors.mintStartFailed(admin.errors.server)')
    expect(mintFailureText({}, t)).toBe('admin.errors.mintStartFailed(admin.errors.mintRejected)')
  })
})

describe('job queue', () => {
  const deferred = () => {
    let resolve!: (v: string) => void
    const promise = new Promise<string>((r) => (resolve = r))
    return { promise, resolve }
  }
  const tick = () => new Promise((r) => setTimeout(r, 0))

  it('runs at most max jobs, and a high-priority request jumps the waiting ones', async () => {
    const q = createJobQueue(1)
    const started: string[] = []
    const jobs: Record<string, ReturnType<typeof deferred>> = {}
    const run = (k: string) => () => {
      started.push(k)
      jobs[k] = deferred()
      return jobs[k].promise
    }
    q.request('a', run('a'))
    q.request('b', run('b'))
    q.request('c', run('c'))
    q.request('d', run('d'), true)
    expect(started).toEqual(['a'])
    jobs.a.resolve('a')
    await tick()
    expect(started).toEqual(['a', 'd'])
    jobs.d.resolve('d')
    await tick()
    expect(started).toEqual(['a', 'd', 'b'])
  })

  it('bumps an already waiting job when it is requested with priority', async () => {
    const q = createJobQueue(1)
    const started: string[] = []
    const jobs: Record<string, ReturnType<typeof deferred>> = {}
    const run = (k: string) => () => {
      started.push(k)
      jobs[k] = deferred()
      return jobs[k].promise
    }
    q.request('a', run('a'))
    q.request('b', run('b'))
    const c1 = q.request('c', run('c'))
    const c2 = q.request('c', run('c'), true)
    expect(c1.promise).toBe(c2.promise)
    jobs.a.resolve('a')
    await tick()
    expect(started).toEqual(['a', 'c'])
  })

  it('drops a waiting job once all its consumers released, but keeps it while one remains', async () => {
    const q = createJobQueue(1)
    const started: string[] = []
    const jobs: Record<string, ReturnType<typeof deferred>> = {}
    const run = (k: string) => () => {
      started.push(k)
      jobs[k] = deferred()
      return jobs[k].promise
    }
    q.request('a', run('a'))
    const b = q.request('b', run('b'))
    const c1 = q.request('c', run('c'))
    const c2 = q.request('c', run('c'))
    b.release()
    c1.release()
    await expect(b.promise).rejects.toThrow('cancelled')
    expect(q.size()).toBe(1)
    jobs.a.resolve('a')
    await tick()
    expect(started).toEqual(['a', 'c'])
    jobs.c.resolve('c')
    await expect(c2.promise).resolves.toBe('c')
  })
})
