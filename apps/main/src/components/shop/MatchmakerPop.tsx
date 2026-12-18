'use client'

import { useEffect, useRef, useState } from 'react'
import { quickScrollTo } from './useHashScroll'

const KEY = 'zai_mm_pop'

function seen(): boolean {
  try { return sessionStorage.getItem(KEY) === '1' } catch { return false }
}

/** Invites visitors to the ski matchmaker, once per session. */
export default function MatchmakerPop() {
  const [show, setShow] = useState(false)
  const [gone, setGone] = useState(true) // until we know it was not dismissed
  const [inQuiz, setInQuiz] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (seen()) return
    setGone(false)
    const t = setTimeout(() => setShow(true), 1200)
    return () => clearTimeout(t)
  }, [])

  // Hide while the matchmaker itself is on screen
  useEffect(() => {
    const quiz = document.getElementById('quiz')
    if (!quiz || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInQuiz(e.isIntersecting), { threshold: 0.15 })
    io.observe(quiz)
    return () => io.disconnect()
  }, [])

  const close = () => {
    try { sessionStorage.setItem(KEY, '1') } catch { /* private mode: it just may show again */ }
    setShow(false)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    timer.current = setTimeout(() => setGone(true), reduce ? 0 : 350)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (!show) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show])

  if (gone) return null
  return (
    <aside className={`mm-pop${show && !inQuiz ? ' is-on' : ''}`} aria-label="Ski matchmaker" inert={!show || inQuiz}>
      <button type="button" className="mm-pop__x" aria-label="Close" onClick={close}>×</button>
      <p className="mm-pop__text">Would you like to find the ski that is best for you?</p>
      <a
        href="#quiz"
        className="mm-pop__btn"
        onClick={(e) => { e.preventDefault(); close(); quickScrollTo('quiz') }}
      >
        Take the ski matchmaker →
      </a>
    </aside>
  )
}
