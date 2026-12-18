import { describe, expect, it } from 'vitest'
import { skiRequestProblems, WHATSAPP_URL } from '@/lib/skiRequest'

const good = { name: 'Ria Test', email: 'ria@example.ch', phone: '+41 79 111 22 33', ski: 'titan' }

describe('ski request checks', () => {
  it('accepts a complete request', () => {
    expect(skiRequestProblems(good)).toEqual([])
  })

  it('names every missing or bad field, in form order', () => {
    expect(skiRequestProblems({ name: ' ', email: 'nope', phone: 'call me', ski: '' })).toEqual(['name', 'email', 'phone', 'ski'])
    expect(skiRequestProblems({ ...good, phone: '12' })).toEqual(['phone'])
    expect(skiRequestProblems({ ...good, name: 'n'.repeat(121) })).toEqual(['name'])
    expect(skiRequestProblems({ ...good, ski: 'Bad Slug' })).toEqual(['ski'])
  })

  it('calls the zai WhatsApp number', () => {
    expect(WHATSAPP_URL).toBe('https://wa.me/41819364455')
  })
})