import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(__dirname, '../src/i18n')
const load = (l: string) => JSON.parse(readFileSync(join(dir, `${l}.json`), 'utf8'))
const flat = (o: any, p = ''): Record<string, string> =>
  Object.entries(o).reduce((acc, [k, v]) => (typeof v === 'object' && v ? { ...acc, ...flat(v, `${p}${k}.`) } : { ...acc, [`${p}${k}`]: String(v) }), {})

describe('locales', () => {
  const en = flat(load('en'))
  for (const l of ['de', 'fr', 'cs', 'zh']) {
    it(`${l} has exactly the English keys`, () => {
      expect(Object.keys(flat(load(l))).sort()).toEqual(Object.keys(en).sort())
    })
    it(`${l} translates the shell`, () => {
      const t = flat(load(l))
      const same = Object.keys(en).filter(k => /^admin\.(app|nav)\./.test(k) && t[k] === en[k] && !/^(zai|OK)$/i.test(en[k]))
      expect(same).toEqual([])
    })
  }
})
