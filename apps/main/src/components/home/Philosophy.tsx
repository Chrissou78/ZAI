'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import Magnetic from '@/components/site/Magnetic'

const PILLARS = [
  {
    n: '01',
    title: 'Innovation & Design',
    body: 'Our visionary approach to product development is unparalleled. By pioneering new construction methods and combining traditional skills with cutting-edge technology, we redefine the limits of ski design.',
    img: '/assets/philo-materials.jpg',
  },
  {
    n: '02',
    title: 'Materials & Quality',
    body: 'We use the finest natural and high-tech materials in innovative ways. Wood, stone, natural rubber and unique carbons are selected for durability and performance. A simple, functional, long-lasting aesthetic is created.',
    img: '/assets/philo-materials-stone.jpg',
  },
  {
    n: '03',
    title: 'Performance & Movement',
    body: 'We put movement at the heart of our innovations. The goal is always to optimize the energy flow and to create a symbiosis of people, movement, and external conditions. Our skis allow skiers to follow their own line on the mountain.',
    img: '/assets/philosophy-defender.jpg',
  },
]

/** Scroll-driven sticky carousel. */
export default function Philosophy() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const [prog, setProg] = useState(0)

  useEffect(() => {
    let raf = 0
    let cur = -1
    const navH = () => {
      const n = document.querySelector<HTMLElement>('.nav')
      return n ? n.offsetHeight : 58
    }
    const tick = () => {
      const el = wrapRef.current
      if (el) {
        const nh = navH()
        const pane = el.querySelector<HTMLElement>('.philo')
        const paneH = pane ? pane.offsetHeight : window.innerHeight - nh
        const r = el.getBoundingClientRect()
        const y = -r.top
        const y0 = paneH - window.innerHeight
        const y1 = r.height - paneH - nh
        const p = y1 > y0 ? Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) : 0
        setProg(p)
        const i = Math.min(PILLARS.length - 1, Math.floor(p * PILLARS.length * 0.999))
        if (i !== cur) { cur = i; setIdx(i) }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const jumpTo = (i: number) => {
    const el = wrapRef.current
    if (!el) return
    const n = document.querySelector<HTMLElement>('.nav')
    const nh = n ? n.offsetHeight : 58
    const pane = el.querySelector<HTMLElement>('.philo')
    const paneH = pane ? pane.offsetHeight : window.innerHeight - nh
    const y0 = paneH - window.innerHeight
    const y1 = el.offsetHeight - paneH - nh
    const y = el.offsetTop + y0 + (y1 - y0) * ((i + 0.5) / PILLARS.length)
    window.scrollTo({ top: y, behavior: 'smooth' })
  }

  return (
    <div className="philo-wrap" ref={wrapRef}>
      <section className="section section--dark philo">
        {PILLARS.map((p, i) => (
          <img loading="lazy" decoding="async" key={p.n} src={p.img} alt="" aria-hidden="true" className={'philo__bg' + (i === idx ? ' is-active' : '')} />
        ))}
        <div className="container philo__inner">
          <div className="philo__top">
            <div className="philo__head">
              <h2 className="display philo__title">
                Reduction to the essential,<br /><span className="philo__title-l2">in pursuit of natural balance.</span>
              </h2>
              <p className="philo__lede">
                We consistently go our own way in design, materials, and construction. We design skis for you to find your own line on the mountain.
              </p>
              <p className="mono philo__facts">
                Founded in Disentis 2003<br />
                First stone ski in the world 2007<br />
                Official ski of the FIS Alpine World Championships 2011
              </p>
            </div>
            <Magnetic><Link className="btn philo__more" href="/about">more about zai →</Link></Magnetic>
          </div>
          <div className="philo__steps">
            {PILLARS.map((p, i) => (
              <button key={p.n} type="button" className={'philo__step' + (i === idx ? ' is-active' : '')} onClick={() => jumpTo(i)}>
                <span className="philo__step-bar"><span style={{ transform: `scaleX(${i === idx ? Math.max(0.06, prog * PILLARS.length - i) : (i < idx ? 1 : 0)})` }} /></span>
                <span className="mono philo__step-n">{p.n}</span>
                <span className="editorial philo__step-title">{p.title}</span>
                <span className="philo__step-body">{p.body}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
