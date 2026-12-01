'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import Magnetic from '@/components/site/Magnetic'
import { ZAI_QUESTIONS, pickZaiSki, type QuizProduct } from './quizData'

interface QuizResult {
  ski: string
  spec: string
  href: string
  price: number
  img: string
  poeticLine: string
  reason: string
  alt: string | null
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

const chf = (n: number) => n.toLocaleString('de-CH').replace(/\./g, "'")

export default function Quiz({
  eyebrow = 'Matchmaker',
  title = null,
  intro = null,
  variant = 'card',
  products,
}: {
  eyebrow?: string
  title?: ReactNode
  intro?: string | null
  variant?: 'card' | 'editorial'
  /** The catalogue skis the quiz may recommend (names, prices, images). */
  products: QuizProduct[]
}) {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<QuizResult | null>(null)
  const questions = ZAI_QUESTIONS

  const finish = (a: Record<string, string>) => {
    const r = pickZaiSki(a, products)
    if (!r) return
    const { pick, runnerUp } = r
    setStep(questions.length)
    setResult({
      ski: pick.name, spec: pick.spec, href: `/collection/${pick.slug}`, price: pick.price, img: pick.img,
      poeticLine: pick.line, reason: pick.why, alt: runnerUp ? runnerUp.name : null,
    })
  }
  const next = (v: string) => {
    const q = questions[step]
    const na = { ...answers, [q.id]: v }
    setAnswers(na)
    if (step < questions.length - 1) setStep(step + 1)
    else finish(na)
  }
  const back = () => setStep(Math.max(0, step - 1))
  const reset = () => { setStep(0); setAnswers({}); setResult(null) }

  const answeredText = (qq: (typeof questions)[number]) => {
    const v = answers[qq.id]
    if (!v) return null
    const o = qq.opts.find((x) => x.v === v)
    return o ? o.t : null
  }

  if (variant === 'editorial') {
    const cur = questions[step]
    return (
      <section className="quizE quizE--enter" id="quiz">
        <div className="quizE__bg" style={{ backgroundImage: 'url(/assets/quiz-corvatsch.jpg)' }} />
        <div className="quizE__veil" />
        <div className="container quizE__grid">
          <div className="quizE__left">
            <span className="eyebrow quizE__eyebrow">{eyebrow}</span>
            <h2 className="display quizE__title">{title || <>Six questions. <em className="editorial">One</em> pair.</>}</h2>
            <p className="quizE__intro">{intro || "Our atelier's bespoke fitting questionnaire — six questions, ninety seconds."}</p>
            <ol className="quizE__index">
              {questions.map((qq, i) => (
                <li key={qq.id} className={'quizE__ix' + (i === step && !result ? ' is-current' : '') + (answers[qq.id] ? ' is-done' : '')}>
                  <span className="quizE__ix-n">{ROMAN[i]}</span>
                  <span className="quizE__ix-l">{qq.label}</span>
                  <span className="quizE__ix-a">{answeredText(qq)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="quizE__right">
            {step < questions.length && (
              <div className="quizE__pane" key={step}>
                <div className="quizE__q-meta">
                  <span className="mono">{ROMAN[step]} · {cur.label}</span>
                  {step > 0 && <button className="quizE__back mono" onClick={back}>← back</button>}
                </div>
                <h3 className="display quizE__q">{cur.q}</h3>
                <div className="quizE__opts">
                  {cur.opts.map((o, i) => (
                    <button key={o.v} className="quizE__opt" onClick={() => next(o.v)}>
                      <span className="mono quizE__opt-k">{String.fromCharCode(65 + i)}</span>
                      <span className="quizE__opt-t">{o.t}</span>
                      <span className="quizE__opt-arrow">→</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {result && (
              <div className="quizE__pane quizE__result">
                <img loading="lazy" decoding="async" className="quizE__result-img" src={result.img} alt={result.ski} />
                <span className="mono quizE__result-k">— your ski</span>
                <h3 className="display quizE__result-ski">{result.ski}</h3>
                <p className="editorial quizE__result-line">“{result.poeticLine}”</p>
                <div className="mono quizE__result-spec">{result.spec} · CHF {chf(result.price)}</div>
                <p className="quizE__result-reason">{result.reason}</p>
                <div className="quizE__result-cta">
                  <Link className="quizE__link" href={result.href}>See {result.ski} →</Link>
                  {result.alt && <span className="mono quizE__result-alt">runner-up · {result.alt}</span>}
                  <button className="quizE__retake mono" onClick={reset}>re-take</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="section quiz" id="quiz">
      <div className="container">
        <div className="quiz__head">
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="display" style={{ fontSize: 'var(--step-4)', marginTop: 12, maxWidth: '18ch' }}>
            {title || <>Six questions. <em className="editorial">One</em> pair.</>}
          </h2>
          <p style={{ maxWidth: '52ch', marginTop: 16, color: 'var(--fg-2)' }}>
            {intro || "Our atelier's fitting questionnaire, scored against the 2025/26 collection."}
          </p>
        </div>

        <div className="quiz__card">
          {step < questions.length && (
            <>
              <div className="quiz__progress">
                <span className="mono">Question {step + 1} of {questions.length}</span>
                <div className="quiz__bar">
                  <div className="quiz__bar-fill" style={{ width: `${(step / questions.length) * 100}%` }} />
                </div>
              </div>
              <h3 className="editorial quiz__q">{questions[step].q}</h3>
              <div className="quiz__opts">
                {questions[step].opts.map((o, i) => (
                  <button key={o.v} className="quiz__opt" onClick={() => next(o.v)}>
                    <span className="mono">{String.fromCharCode(65 + i)}</span>
                    <span>{o.t}</span>
                    <span className="quiz__opt-arrow">→</span>
                  </button>
                ))}
              </div>
              {step > 0 && <button className="quiz__back mono" onClick={back}>← back</button>}
            </>
          )}

          {result && (
            <div className="quiz__result">
              <div className="mono" style={{ color: 'var(--accent)' }}>— your ski</div>
              <h3 className="display quiz__result-ski">{result.ski}</h3>
              <div className="editorial" style={{ fontSize: 'var(--step-2)', color: 'var(--accent)', margin: '8px 0 12px' }}>&quot;{result.poeticLine}&quot;</div>
              <div className="mono" style={{ color: '#8a95ad', marginBottom: 20 }}>{result.spec} · CHF {chf(result.price)}</div>
              <p className="quiz__result-reason">{result.reason}</p>
              <div style={{ display: 'flex', gap: 12, marginTop: 32, flexWrap: 'wrap' }}>
                <Magnetic><Link className="btn btn--accent" href={result.href}>See {result.ski} →</Link></Magnetic>
                <Magnetic><button className="btn" onClick={reset}>Re-take</button></Magnetic>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
