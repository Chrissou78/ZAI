/* Ski matchmaker data and scoring, ported from design/shared/Quiz.jsx.
   Specs and positioning taken from the zai Booklet 25/26. The scoring table and the quiz copy
   (spec line, build, line, why) are the matchmaker's own; names, prices and images come from
   the catalogue, joined by `slug`. */
import type { Product } from '@/lib/product'

export interface ZaiSki {
  id: string
  slug: string
  spec: string
  build: string
  line: string
  why: string
  w: Record<string, Record<string, number>>
}
export interface ZaiQuestion {
  id: string
  label: string
  q: string
  opts: { v: string; t: string }[]
}

export const ZAI_SKIS: ZaiSki[] = [
  {
    id: "titan", slug: "titan",
    spec: "155–170 cm · 67 mm waist · radius 11–14 m · 1860–2020 g",
    build: "Titanal top sheet over a paulownia and beech core.",
    line: "The glacier in the ski.",
    why: "Energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes.",
    w: {
      terrain: { piste: 3, hard: 2, all: 1, deep: 0 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 2 },
      pace: { measured: 1, fast: 3, flatout: 2, varies: 2 },
      feel: { damp: 1, agile: 3, line: 2, float: 0 },
      character: { unique: 1, radical: 3, classic: 1, honest: 1 },
      surface: { metal: 3, paper: 1, stone: 0, wood: 0, rubber: 0 },
    },
  },
  {
    id: "onza", slug: "onza-black",
    spec: "160 / 174 cm · 73–80 mm waist · radius 16–19 m · 1550 g",
    build: "Rofna porphyry gneiss over zaiíra®, zai's own carbon composite. Black or white.",
    line: "Gneiss over zaiíra®.",
    why: "The lightest ski in the collection at 1550 g, on the widest stone platform zai builds — a long-radius, wide-waisted stone ski that stays light underfoot all day.",
    w: {
      terrain: { piste: 2, hard: 3, all: 3, deep: 1 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 2 },
      pace: { measured: 2, fast: 3, flatout: 2, varies: 3 },
      feel: { damp: 3, agile: 2, line: 2, float: 2 },
      character: { unique: 3, radical: 3, classic: 1, honest: 0 },
      surface: { stone: 3, metal: 1, wood: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "blade", slug: "blade",
    spec: "172 cm only · 69 mm waist · radius 14.5 m · 2115 g",
    build: "Cellulose paper for damping, harmonised with the strength of titanal. CNC-milled.",
    line: "Razor sharp.",
    why: "The conical tip is directed into the fall line and the sidecut holds incomparably stable — softer and stronger at the same time.",
    w: {
      terrain: { piste: 3, hard: 3, all: 1, deep: 0 },
      level: { begin: 0, inter: 0, adv: 2, expert: 3, racer: 3 },
      pace: { measured: 2, fast: 3, flatout: 3, varies: 1 },
      feel: { damp: 2, agile: 1, line: 3, float: 0 },
      character: { unique: 2, radical: 3, classic: 0, honest: 1 },
      surface: { paper: 3, metal: 2, stone: 0, wood: 0, rubber: 0 },
    },
  },
  {
    id: "slate", slug: "stone-slate",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Upper chord of green slate — pressure-resistant, cushioning, flexible.",
    line: "The mountain in the ski.",
    why: "Easy to turn with incomparable smoothness and grip; its true greatness comes into its own on hard slopes. Every ski is one of a kind.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 1, inter: 1, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 2, flatout: 1, varies: 2 },
      feel: { damp: 3, agile: 2, line: 2, float: 1 },
      character: { unique: 3, radical: 2, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "blackmarble", slug: "stone-black-marble",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Upper chord of dark natural stone — cushioning, flexible, pressure-stable.",
    line: "Nature and technology become one.",
    why: "Vibrations are noticeably reduced; what remains is a smooth, supple ride with direct snow contact even at high speeds, and precise grip on hard slopes.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 1 },
      pace: { measured: 2, fast: 3, flatout: 2, varies: 2 },
      feel: { damp: 3, agile: 2, line: 2, float: 1 },
      character: { unique: 3, radical: 2, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "marble", slug: "stone-white-marble",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Marble upper chord, sanded without residue so only the stone remains.",
    line: "Precious performance.",
    why: "Cushioning and flexibility cut vibration significantly — a feeling of absolute connection with the snow, turn-friendly and outstandingly grippy.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 1, inter: 2, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 3, flatout: 1, varies: 2 },
      feel: { damp: 3, agile: 3, line: 2, float: 1 },
      character: { unique: 3, radical: 1, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "wood", slug: "wood-smoked-oak",
    spec: "155–174 cm · 72–80 mm waist · 1700–1950 g",
    build: "Pre-stressed wood core with steel and titanal; oak surface, refurbishable.",
    line: "Every ski unique.",
    why: "Effortless handling and maximum control across a wide range of snow conditions — the zai classic, and both wood and steel can be polished back to new.",
    w: {
      terrain: { piste: 2, hard: 2, all: 3, deep: 1 },
      level: { begin: 2, inter: 2, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 2, flatout: 1, varies: 3 },
      feel: { damp: 2, agile: 2, line: 2, float: 2 },
      character: { unique: 2, radical: 0, classic: 3, honest: 2 },
      surface: { wood: 3, stone: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "summit", slug: "summit",
    spec: "166–184 cm · 85 mm waist · radius 15.5–19.5 m · from 1625 g",
    build: "Rubber surface, clean set-up, slight tip rocker. Black or orange.",
    line: "Beyond the piste.",
    why: "An allmountain ski for all types of terrain and snow: maximum float in powder, perfect control on the groomed piste, easy to turn in narrow couloirs.",
    w: {
      terrain: { piste: 1, hard: 1, all: 3, deep: 3 },
      level: { begin: 1, inter: 2, adv: 3, expert: 3, racer: 1 },
      pace: { measured: 2, fast: 2, flatout: 2, varies: 3 },
      feel: { damp: 2, agile: 1, line: 1, float: 3 },
      character: { unique: 1, radical: 1, classic: 1, honest: 3 },
      surface: { rubber: 3, wood: 0, stone: 0, metal: 0, paper: 0 },
    },
  },
  {
    id: "disruptor", slug: "disruptor-black",
    spec: "145–181 cm · 71 mm waist · radius 9–17 m · from 1495 g",
    build: "Rubber, paulownia/beech and titanal in sandwich construction. Black or orange.",
    line: "A dynamic entry.",
    why: "Core hardness follows the length — 145–158 cm supple and playful, 164–170 cm agile and grippy, 176–181 cm harder and race-oriented.",
    w: {
      terrain: { piste: 3, hard: 2, all: 2, deep: 1 },
      level: { begin: 3, inter: 3, adv: 2, expert: 1, racer: 2 },
      pace: { measured: 2, fast: 2, flatout: 2, varies: 3 },
      feel: { damp: 1, agile: 3, line: 1, float: 1 },
      character: { unique: 1, radical: 2, classic: 1, honest: 3 },
      surface: { rubber: 3, wood: 0, stone: 0, metal: 0, paper: 0 },
    },
  },
];

export const ZAI_QUESTIONS: ZaiQuestion[] = [
  { id: "terrain", label: "Terrain", q: "Where do you ski most of the time?", opts: [
    { v: "piste", t: "Groomed piste" },
    { v: "hard", t: "Hard slopes and ice" },
    { v: "all", t: "On and off piste" },
    { v: "deep", t: "Powder and couloirs" },
  ]},
  { id: "level", label: "Level", q: "How would you describe your skiing?", opts: [
    { v: "begin", t: "Beginner, first own pair" },
    { v: "inter", t: "Intermediate, gaining ground" },
    { v: "adv", t: "Advanced, I commit" },
    { v: "expert", t: "Expert, any day" },
    { v: "racer", t: "Race-trained" },
  ]},
  { id: "pace", label: "Pace", q: "How fast do you like to go?", opts: [
    { v: "measured", t: "Measured, about the line" },
    { v: "fast", t: "Fast, on edge" },
    { v: "flatout", t: "Flat out" },
    { v: "varies", t: "Depends on the day" },
  ]},
  { id: "feel", label: "Behaviour", q: "What should the ski do for you?", opts: [
    { v: "damp", t: "Smooth at speed" },
    { v: "agile", t: "Short, quick turns" },
    { v: "line", t: "Hold one line" },
    { v: "float", t: "Float, go anywhere" },
  ]},
  { id: "character", label: "Character", q: "And the ski itself — what should it be?", opts: [
    { v: "unique", t: "One of a kind" },
    { v: "radical", t: "Radical, uncompromising" },
    { v: "classic", t: "A lasting classic" },
    { v: "honest", t: "Robust, unpretentious" },
  ]},
  { id: "surface", label: "Surface", q: "Which surface belongs under your feet?", opts: [
    { v: "stone", t: "Natural stone" },
    { v: "metal", t: "Titanal, glacier ice" },
    { v: "wood", t: "Oak, the classic" },
    { v: "rubber", t: "Rubber, quiet" },
    { v: "paper", t: "Paper and titanal" },
  ]},
];

/** What the quiz needs of a catalogue product. */
export interface QuizProduct {
  slug: string
  name: string
  price: number
  img: string
}
export type QuizPick = ZaiSki & QuizProduct

/** The live catalogue products the quiz can recommend (only the fields it shows). */
export function quizProducts(products: Product[]): QuizProduct[] {
  const slugs = new Set(ZAI_SKIS.map((s) => s.slug))
  return products
    .filter((p) => !p.soon && slugs.has(p.slug))
    .map((p) => ({ slug: p.slug, name: p.name, price: p.price, img: p.img }))
}

/** Scores the skis that are in the catalogue; null when none is. */
export function pickZaiSki(a: Record<string, string>, products: QuizProduct[]): { pick: QuizPick; runnerUp: QuizPick | null; max: number } | null {
  const bySlug = new Map(products.map((p) => [p.slug, p]))
  const scored = ZAI_SKIS.filter((s) => bySlug.has(s.slug)).map((s) => {
    let score = 0
    for (const q of ZAI_QUESTIONS) {
      const table = s.w[q.id]
      const v = a[q.id]
      if (table && v && table[v] != null) score += table[v]
    }
    return { s: { ...s, ...bySlug.get(s.slug)! }, score }
  })
  if (!scored.length) return null
  scored.sort((x, y) => y.score - x.score)
  return { pick: scored[0].s, runnerUp: scored[1] ? scored[1].s : null, max: scored[0].score }
}
