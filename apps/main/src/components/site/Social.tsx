import Magnetic from '@/components/site/Magnetic'

const INSTAGRAM = 'https://www.instagram.com/zaiski'

const SHOTS = [
  { src: '/assets/journal-wool-group.jpg', alt: 'Skiers resting on rocks with zai skis', span: 'tall' },
  { src: '/assets/philo-innovation.jpg', alt: 'Slate elements laid out on a workbench' },
  { src: '/assets/quiz-corvatsch.jpg', alt: 'Ski tourers on the Corvatsch ridge' },
  { src: '/assets/ski-stone-slate-binding.jpg', alt: 'Stone Slate binding detail', span: 'tall' },
  { src: '/assets/journal-marble-2.jpg', alt: 'Marble ski surface' },
  { src: '/assets/event-corvatsch-carve.jpg', alt: 'A skier carving through deep snow' },
]

/** The Instagram block at the end of Home and About. */
export default function Social() {
  return (
    <section className="section social">
      <div className="container">
        <div className="social__head reveal">
          <div>
            <span className="mono social__eyebrow">Instagram · @zaiski</span>
            <h2 className="display social__title">Follow us on Instagram</h2>
          </div>
          <Magnetic><a className="btn btn--solid social__cta" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Follow zai →</a></Magnetic>
        </div>
        <div className="social__grid">
          {SHOTS.map((s, i) => (
            <a key={i} className={'social__cell reveal' + (s.span === 'tall' ? ' social__cell--tall' : '')} style={{ transitionDelay: `${i * 50}ms` }} href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              <img src={s.src} alt={s.alt} loading="lazy" decoding="async" />
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
