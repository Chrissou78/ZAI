/** Date and time parts as the admin forms use them (local time, months 1–12). */
export interface DateTimeParts {
  y: number
  m: number
  d: number
  h: number
  min: number
}

export interface DayCell {
  y: number
  m: number
  d: number
  inMonth: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Reads a datetime-local value ("2026-12-18T13:14"); null when empty or not a real date. */
export function parseLocal(v: string): DateTimeParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v ?? '')
  if (!m) return null
  const [y, mo, d, h, min] = m.slice(1).map(Number)
  const date = new Date(y, mo - 1, d, h, min)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d || h > 23 || min > 59) return null
  return { y, m: mo, d, h, min }
}

export function formatLocal(p: DateTimeParts): string {
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`
}

export function shiftMonth(y: number, m: number, by: number): { y: number; m: number } {
  const i = y * 12 + (m - 1) + by
  return { y: Math.floor(i / 12), m: (i % 12) + 1 }
}

/** Six Monday-first weeks covering the month, with the neighbouring days greyed out. */
export function monthGrid(y: number, m: number): DayCell[] {
  const first = new Date(y, m - 1, 1)
  const lead = (first.getDay() + 6) % 7 // days before the 1st, Monday = 0
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(y, m - 1, 1 - lead + i)
    return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), inMonth: date.getMonth() === m - 1 }
  })
}

/** Minutes in steps of 5, plus the current minute when it is not one of them. */
export function minuteOptions(current: number | null): number[] {
  const steps = Array.from({ length: 12 }, (_, i) => i * 5)
  if (current === null || current % 5 === 0) return steps
  return [...steps, current].sort((a, b) => a - b)
}
