function EventsPage() {
  const [tweaks, setTweaks] = React.useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();

  return (
    <div className="events">
      <Nav current="events" />
      <EventsHero />
      <Upcoming />
      <Past />
      <EventsCta />
      <Footer />
      <BackToTop />
      <TweaksPanel tweaks={tweaks} setTweaks={setTweaks} />
    </div>
  );
}

function EventsHero() {
  return (
    <section className="ctex-hero" style={{ "--ctex-bg": "url('assets/exp-carve.jpg')", "--ctex-pos": "center 60%", "--ctex-size": "130%" }}>
      <div className="ctex-hero__bg" aria-hidden="true"></div>
      <div className="container ctex-hero__inner">
        <div className="ctex-hero__top">
          <span>Events · season 2026</span>
          <span>experience days · community · test days</span>
        </div>
        <div className="ctex-hero__row">
          <div>
            <h1 className="ctex-hero__title reveal">zai <em>events.</em></h1>
            <div className="ctex-hero__strap">— where the zai community comes together</div>
          </div>
        </div>
      </div>
    </section>
  );
}

const zaiEvents = [
  {
    d: "21", m: "Oct", cat: "Test days", full: "Wednesday, October 21, 2026",
    title: "zai Ski Test Days in Courchevel",
    place: "Courchevel, France",
    body: "",
    img: "assets/alps-peak.jpg",
  },
  {
    d: "7", m: "Dec", cat: "Community", full: "07.–10.12.2026",
    title: "zai Ski Experience Days in Samnaun",
    place: "Samnaun, Switzerland",
    body: "zai presents its new designs featuring innovative material combinations and creative construction concepts. Together, we will spend the day searching for our own individual lines on the mountain — playfully in the snow, like jackdaws in the sky.",
    meta: "07.–10.12.2026 · Hotel Chasa Montana*****",
    img: "assets/quiz-corvatsch.jpg",
  },
  {
    d: "30", m: "Dec", cat: "Test days", full: "Wednesday, December 30, 2026",
    title: "zai Ski Test Days in Špindlerův Mlýn",
    place: "Špindlerův Mlýn, Czech Republic",
    body: "",
    img: "assets/exp-carve.jpg",
  },
];

const pastEvents = [
  { title: "zai Experience Days Germany", date: "3 June 2026", place: "Germany" },
  { title: "zai Experience Day Zurich", date: "24 July 2026", place: "Zurich" },
];

function Upcoming() {
  const [open, setOpen] = React.useState(null);
  React.useEffect(() => {
    const onKey = (ev) => { if (ev.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <section className="section ev-section">
      <div className="container">
        <div className="ev-head">
          <span className="eyebrow">Upcoming events</span>
          <h2 className="display ev-head__title">Exclusive zai <em className="editorial">experiences</em></h2>
          <p className="ev-head__lede">Exclusive zai events, open by registration only. Each one is an invitation to come together with the zai community on the mountain.</p>
        </div>
        <div className="ev-grid">
          {zaiEvents.map((e, i) => (
            <article key={e.title} className="ev-card reveal" style={{ transitionDelay: `${i * 80}ms` }} onClick={() => setOpen(e)}>
              <div className="ev-card__visual">
                <img src={e.img} alt="" aria-hidden="true" />
                <div className="ev-card__date"><span className="ev-card__d">{e.d}</span><span className="ev-card__m">{e.m}</span></div>
                <img className="ev-card__mark" src={(window.__resources && window.__resources.logoStacked) || "assets/zai-logo-stacked.svg"} alt="zai" />
              </div>
              <div className="ev-card__body">
                <span className="mono ev-card__cat">{e.cat}</span>
                <h3 className="ev-card__title">{e.title}</h3>
                <div className="ev-card__place"><i /> {e.place}</div>
                {e.meta && <div className="mono ev-card__meta">{e.meta}</div>}
                {e.body && <p className="ev-card__text">{e.body}</p>}
                <button className="ev-card__go" onClick={(ev) => { ev.stopPropagation(); setOpen(e); }} aria-label={`Open ${e.title}`}>→</button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {open && <EventModal e={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function EventModal({ e, onClose }) {
  return (
    <div className="ev-modal" onClick={onClose}>
      <div className="ev-modal__box" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={e.title}>
        <button className="ev-modal__x" onClick={onClose} aria-label="Close">×</button>
        <div className="ev-modal__visual">
          <img src={e.img} alt="" aria-hidden="true" />
          <img className="ev-modal__mark" src={(window.__resources && window.__resources.logoStacked) || "assets/zai-logo-stacked.svg"} alt="zai" />
          <div className="ev-modal__poster">
            <div className="ev-modal__poster-1">{e.title.replace(/^zai /, "")}</div>
            <div className="ev-modal__poster-2">{e.full}</div>
          </div>
        </div>
        <div className="ev-modal__body">
          <span className="mono ev-modal__cat">{e.cat}</span>
          <h3 className="ev-modal__title">{e.title}</h3>
          <div className="ev-modal__meta"><i /> {e.full} <span>{e.place}</span></div>
          {e.body && <p className="ev-modal__text">{e.body}</p>}
          <a className="ev-modal__btn" href={`mailto:info@zai.ch?subject=Registration%20%E2%80%94%20${encodeURIComponent(e.title)}`}>Register</a>
        </div>
      </div>
    </div>
  );
}

function Past() {
  return (
    <section className="section section--dark ev-past">
      <div className="container">
        <span className="eyebrow" style={{ color: "#8a95ad" }}>Past events</span>
        <ul className="ev-past__list">
          {pastEvents.map((p) => (
            <li key={p.title} className="ev-past__row">
              <i />
              <div>
                <div className="ev-past__title">{p.title}</div>
                <div className="mono ev-past__meta">{p.date} · {p.place}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function EventsCta() {
  return (
    <section className="section ev-cta">
      <div className="container ev-cta__inner">
        <div>
          <h2 className="display ev-cta__title">Not sure which pair to <em className="editorial">test</em>?</h2>
          <p className="ev-cta__lede">Answer six questions and we'll name the ski our craftsmen would hand you — then come and ski it.</p>
        </div>
        <Magnetic><a className="btn btn--solid ev-cta__btn" href="Home.html#quiz">Find your ski →</a></Magnetic>
      </div>
    </section>
  );
}

Object.assign(window, { EventsPage });
