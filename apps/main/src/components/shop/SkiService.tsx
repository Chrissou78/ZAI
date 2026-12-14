/* Ski service: reached from the footer (/collection#skiservice) and the quick bar. */
export default function SkiService() {
  return (
    <section id="skiservice" className="section skiservice">
      <div className="container skiservice__grid">
        <div className="skiservice__text reveal">
          <span className="skiservice__rule" aria-hidden="true" />
          <h2 className="display skiservice__title">Care and love for your ski</h2>
          <p>Yes, even though our skis are consumer products, we intend to manufacture them to last a lifetime. zai ski service means that we take care of your ski with heart and hand.</p>
          <p>Even if last winter didn’t demand that much from your ski, surfaces still need care and attention. We understand service in every aspect as caring for something dear to us, a complete upgrade. We look after your base, structure, edges and surface. And now, we can even touch up acetate. Rubber and wood have always been our thing.</p>
          <p>With the latest Montana machine, we can tame your ski or convert it to a racing machine. You tell us what you want.</p>
          <a className="btn btn--accent skiservice__cta" href="mailto:info@zai.ch?subject=Ski%20service">Contact us for details</a>
        </div>
        <div className="skiservice__media reveal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/skiservice.webp" alt="" className="skiservice__img" loading="lazy" decoding="async" />
        </div>
      </div>
    </section>
  )
}
