import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { cache } from 'react'

export type LegalDoc = 'terms' | 'privacy'
export type LegalBlock = { kind: 'h2' | 'h3' | 'p' | 'li'; text: string }

const DOCS: LegalDoc[] = ['terms', 'privacy']

/** Plain markdown subset: ## and ### headings, "- " list items, paragraphs split by blank lines. */
export function legalBlocks(md: string): LegalBlock[] {
  const blocks: LegalBlock[] = []
  for (const chunk of md.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
    if (!lines.length) continue
    let para: string[] = []
    const flush = () => {
      if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
      para = []
    }
    for (const line of lines) {
      if (line.startsWith('### ')) {
        flush()
        blocks.push({ kind: 'h3', text: line.slice(4).trim() })
      } else if (line.startsWith('## ')) {
        flush()
        blocks.push({ kind: 'h2', text: line.slice(3).trim() })
      } else if (line.startsWith('- ')) {
        flush()
        blocks.push({ kind: 'li', text: line.slice(2).trim() })
      } else para.push(line)
    }
    flush()
  }
  return blocks.filter((b) => b.text)
}

export async function readLegal(doc: LegalDoc): Promise<LegalBlock[] | null> {
  try {
    const md = await readFile(path.join(process.cwd(), 'content', 'legal', `${doc}.md`), 'utf8')
    const blocks = legalBlocks(md)
    return blocks.length ? blocks : null
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

/** Cached per request, so the Footer does not re-read the files on every render. */
export const legalAvailable = cache(async (): Promise<Record<LegalDoc, boolean>> => {
  const found = await Promise.all(DOCS.map(async (d) => [d, (await readLegal(d)) !== null] as const))
  return Object.fromEntries(found) as Record<LegalDoc, boolean>
})
