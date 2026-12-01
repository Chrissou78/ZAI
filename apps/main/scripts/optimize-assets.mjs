// Build-time image optimisation: design/src-assets/project/assets/** -> public/assets/**
// JPEG: <= 2400 px wide, q80, progressive. PNG: <= 1800 px long side, compressed, alpha kept.
// SVG: copied. Where assets/bundle/<name> exists it is the source for <name>.
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'design', 'src-assets', 'project', 'assets')
const outDir = path.join(root, 'public', 'assets')

async function walk(dir) {
  const out = []
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(p)))
    else out.push(p)
  }
  return out
}

const files = await walk(srcDir)
const rel = (f) => path.relative(srcDir, f).split(path.sep).join('/')
// map output path -> source path; bundle/<name> overrides <name> (top level only)
const plan = new Map()
for (const f of files) {
  const r = rel(f)
  if (r.startsWith('bundle/')) continue
  plan.set(r, f)
}
for (const f of files) {
  const r = rel(f)
  if (!r.startsWith('bundle/')) continue
  const name = r.slice('bundle/'.length)
  if (plan.has(name)) plan.set(name, f) // bundle variant wins
  else console.log(`note: bundle/${name} has no top-level original; also kept as assets/bundle/${name}`)
  plan.set(r, f) // keep bundle/ copies too: the design references assets/bundle/*
}

let before = 0
let after = 0
let count = 0
for (const [outRel, src] of [...plan].sort()) {
  const dest = path.join(outDir, outRel)
  await fs.mkdir(path.dirname(dest), { recursive: true })
  const size = (await fs.stat(src)).size
  const ext = path.extname(src).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') {
    await sharp(src).rotate().resize({ width: 2400, withoutEnlargement: true })
      .jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(dest)
  } else if (ext === '.png') {
    await sharp(src).resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9, effort: 10, palette: false }).toFile(dest)
  } else {
    await fs.copyFile(src, dest)
  }
  const o = (await fs.stat(dest)).size
  // never make a file bigger than its source
  if (o > size && (ext === '.jpg' || ext === '.jpeg' || ext === '.png')) await fs.copyFile(src, dest)
  before += size
  after += Math.min(o, size)
  count++
}
const mb = (n) => (n / 1024 / 1024).toFixed(1)
console.log(`${count} files, ${mb(before)} MB -> ${mb(after)} MB`)
