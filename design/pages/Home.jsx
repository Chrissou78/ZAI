const { useEffect, useRef, useState } = React;

function Home() {
  const [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();

  return (
    <div className="home">
      <Nav current="home" />
      <Hero variant={tweaks.hero} />
      <TickerBand />
      <Collections />
      <Philosophy />
      <Quiz variant="editorial" eyebrow="Chapter III · Matchmaker" title={<>Find the ski that is <em className="editorial">yours</em>.</>} intro="Tell us how you ski and we'll tell you which zai belongs under your feet. Six questions, and every answer is weighed against the whole collection." />
      <FeaturedSki />
      <StatsSection />
      <Journal />
      <Experience />
      <Footer />
      <BackToTop />
      <TweaksPanel tweaks={tweaks} setTweaks={setTweaks} />
    </div>
  );
}

/* ================= HERO ================= */
function Hero({ variant = "video" }) {
  const heroRef = useRef(null);
  const [scroll, setScroll] = useState(0);
  useEffect(() => {
    const onScroll = () => setScroll(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (variant === "split") return <HeroSplit scroll={scroll} />;
  if (variant === "type") return <HeroType scroll={scroll} />;
  return <HeroVideo scroll={scroll} heroRef={heroRef} />;
}

function HeroVideo({ scroll, heroRef }) {
  const p1 = scroll * 0.25;
  const p2 = scroll * 0.45;
  const p3 = scroll * 0.15;
  return (
    <section className="hero hero--video" ref={heroRef}>
      <div className="hero__bg" style={{ transform: `translateY(${p1}px) scale(${1 + scroll * 0.0004})` }}>
        <img
          className="alpine alpine--photo"
          src={(window.__resources && window.__resources.heroImg) || "assets/hero-alps.jpg"}
          alt="Snowy alpine peaks"
        />
      </div>
      <div className="hero__vignette" />
      <div className="hero__content container">
        <a href="Home.html" className="hero__logo" aria-label="zai">
          <img src={(window.__resources && window.__resources.logoStacked) || "assets/zai-logo-stacked.svg"} alt="zai" className="hero__logo-img" />
        </a>
        <h1 className="display hero__title" style={{ transform: `translateY(${-p2 * 0.5}px)` }}>
          <span className="hero__line">The world's</span>
          <span className="hero__line"><em className="editorial">finest</em> ski,</span>
          <span className="hero__line">carved by hand</span>
          <span className="hero__line">in the <em className="editorial" style={{ color: "#ffffff" }}>Swiss Alps</em>.</span>
        </h1>
        <div className="hero__foot" style={{ transform: `translateY(${-p3}px)` }}>
          <div className="hero__lede">
            <p>zai means "tough" in Romansh, resilient, robust, cool. But zai also means being free. It's about living motion, experiencing freedom in movement, and being free to play in the snow like the jackdaws in the sky.</p>
            <div style={{ display: "flex", gap: 12, marginTop: 56 }}>
              <Magnetic><a className="btn btn--accent" href="Shop.html">Discover Collection →</a></Magnetic>
              <Magnetic><a className="btn" href="About.html" style={{ color: "var(--ivory)", borderColor: "var(--ivory)" }}>Explore zai</a></Magnetic>
            </div>
          </div>
        </div>
        <div className="hero__scroll mono" style={{ opacity: Math.max(0, 1 - scroll / 200) }}>
          <span>Scroll to begin</span>
          <span className="hero__scroll-line" />
        </div>
      </div>
    </section>
  );
}
function HeroStat({ k, v }) {
  return (
    <div className="hero__stat">
      <div className="mono" style={{ opacity: 0.6 }}>{k}</div>
      <div className="editorial" style={{ fontSize: "1.4rem" }}>{v}</div>
    </div>
  );
}
function HeroSplit({ scroll }) {
  return (
    <section className="hero hero--split">
      <div className="hero__split-left">
        <div className="hero__split-content container">
          <span className="eyebrow" style={{ color: "var(--ivory)" }}>Winter · MMXXVI</span>
          <h1 className="display hero__title" style={{ marginTop: 20, fontSize: "var(--step-6)" }}>
            <span>Made</span>
            <span><em className="editorial" style={{ color: "#ffffff" }}>tough.</em></span>
            <span>Rides</span>
            <span className="editorial">quiet.</span>
          </h1>
          <p style={{ maxWidth: 420, marginTop: 32, color: "#cfd5e0" }}>
Built as good as <em>necessary</em>. Not as good as <em>possible</em>. Skis of stone, paper, titanal — in the disciplined triangle of aesthetics, quality, and performance.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
            <a className="btn btn--accent" href="Shop.html">Shop collection</a>
            <a className="btn" href="About.html" style={{ color: "var(--ivory)", borderColor: "var(--ivory)" }}>Explore zai</a>
          </div>
        </div>
      </div>
      <div className="hero__split-right">
        <div className="hero__split-img" style={{ transform: `translateY(${scroll * -0.1}px)` }}>
          <img
            className="alpine alpine--photo"
            src={(window.__resources && window.__resources.heroImg) || "assets/hero-alps.jpg"}
            alt="Snowy alpine peaks"
          />
        </div>
      </div>
    </section>
  );
}
function HeroType({ scroll }) {
  return (
    <section className="hero hero--type">
      <div className="container" style={{ position: "relative", zIndex: 2 }}>
        <div className="hero__type-meta">
          <span className="mono">zai · disentis 2003 · appenzell · spreitenbach</span>
          <span className="mono">winter / MMXXVI</span>
        </div>
        <h1 className="display hero__type-title" style={{ transform: `translateY(${scroll * -0.2}px)` }}>
          t<em className="editorial" style={{ color: "#ffffff" }}>ø</em>ugh
        </h1>
        <div className="hero__type-caption" style={{ transform: `translateY(${scroll * -0.05}px)` }}>
          <em className="editorial">tough</em> · <span className="mono">romansh. adj.</span> enduring; timeless; of the alps. The philosophy of every pair we make.
        </div>
        <div className="hero__type-actions">
          <Magnetic><a className="btn btn--solid" href="Shop.html">Collection →</a></Magnetic>
          <Magnetic><a className="btn" href="About.html">Explore zai</a></Magnetic>
        </div>
      </div>
    </section>
  );
}

/* Alpine — B&W with cold blue hue, dramatic & majestic */
function AlpinePainting() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="alpine">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1620"/>
          <stop offset="0.45" stopColor="#1a2838"/>
          <stop offset="1" stopColor="#3a5066"/>
        </linearGradient>
        <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10171f"/>
          <stop offset="1" stopColor="#1c2935"/>
        </linearGradient>
        <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a3a4a"/>
          <stop offset="1" stopColor="#3e5163"/>
        </linearGradient>
        <linearGradient id="m3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a6f82"/>
          <stop offset="1" stopColor="#7b8c9d"/>
        </linearGradient>
        <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ecf1f6"/>
          <stop offset="1" stopColor="#c7d2dd"/>
        </linearGradient>
        <linearGradient id="rockface" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0e1620"/>
          <stop offset="0.5" stopColor="#1b2630"/>
          <stop offset="1" stopColor="#0e1620"/>
        </linearGradient>
        <radialGradient id="moonglow" cx="0.72" cy="0.32" r="0.4">
          <stop offset="0" stopColor="#9bb3c9" stopOpacity="0.45"/>
          <stop offset="1" stopColor="#9bb3c9" stopOpacity="0"/>
        </radialGradient>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/>
          <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.65  0 0 0 0 0.78  0 0 0 0.18 0"/>
        </filter>
      </defs>

      {/* Sky */}
      <rect width="1600" height="900" fill="url(#sky)"/>
      {/* Moon glow */}
      <rect width="1600" height="900" fill="url(#moonglow)"/>
      <circle cx="1150" cy="270" r="50" fill="#e6edf3" opacity="0.92"/>
      <circle cx="1150" cy="270" r="130" fill="#cbd5e0" opacity="0.08"/>

      {/* Stars */}
      <g fill="#cbd5e0" opacity="0.7">
        {Array.from({length: 60}).map((_, i) => {
          const x = (i * 137) % 1600;
          const y = ((i * 53) % 380);
          const r = (i % 7 === 0) ? 1.6 : (i % 3 === 0) ? 1 : 0.6;
          return <circle key={i} cx={x} cy={y} r={r}/>
        })}
      </g>

      {/* Far ridges */}
      <path d="M0 620 L120 560 L240 600 L380 500 L520 580 L680 460 L840 540 L1000 480 L1180 530 L1340 470 L1500 520 L1600 490 L1600 900 L0 900 Z" fill="url(#m3)" opacity="0.5"/>

      {/* Mid mountains with snow */}
      <path d="M0 760 L140 580 L260 700 L420 460 L560 640 L740 420 L920 600 L1100 500 L1280 660 L1440 540 L1600 620 L1600 900 L0 900 Z" fill="url(#m2)"/>
      <path d="M400 480 L420 460 L470 530 L420 545 Z M720 440 L740 420 L800 510 L740 525 Z M1080 520 L1100 500 L1160 580 L1100 595 Z M1420 560 L1440 540 L1480 600 L1440 615 Z" fill="url(#snow)"/>

      {/* Dominant near peak (centerpiece — Matterhorn-like) */}
      <path d="M540 900 L540 780 L720 540 L820 320 L880 280 L940 340 L1020 540 L1180 760 L1180 900 Z" fill="url(#m1)"/>
      {/* Snow streaks on near peak */}
      <path d="M820 320 L880 280 L940 340 L900 360 L880 320 L860 360 Z" fill="url(#snow)" opacity="0.95"/>
      <path d="M860 360 L880 320 L900 360 L890 460 L870 480 Z" fill="url(#snow)" opacity="0.5"/>
      <path d="M820 420 L850 410 L860 470 L840 500 Z M920 410 L950 420 L940 480 L920 500 Z" fill="url(#snow)" opacity="0.35"/>
      {/* Rock crevasses */}
      <path d="M760 600 L780 680 L770 750 M860 600 L865 720 M980 580 L995 700" stroke="#0a1218" strokeWidth="2" fill="none" opacity="0.6"/>

      {/* Near foreground silhouette ridge */}
      <path d="M0 900 L0 800 L160 720 L320 820 L460 690 L600 800 L760 720 L900 820 L1080 730 L1240 820 L1400 740 L1600 800 L1600 900 Z" fill="#0a1218"/>

      {/* Mist layer */}
      <rect x="0" y="640" width="1600" height="200" fill="#5a6f82" opacity="0.18"/>
      <rect x="0" y="700" width="1600" height="160" fill="#3e5163" opacity="0.22"/>

      {/* Grain */}
      <rect width="1600" height="900" filter="url(#grain)" opacity="0.5"/>
    </svg>
  );
}

function _AlpineOld() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="alpine">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2b4a"/>
          <stop offset="0.5" stopColor="#2e4670"/>
          <stop offset="1" stopColor="#d4a574"/>
        </linearGradient>
        <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0a0a"/>
          <stop offset="1" stopColor="#1f1f1f"/>
        </linearGradient>
        <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262626"/>
          <stop offset="1" stopColor="#2e4670"/>
        </linearGradient>
        <linearGradient id="m3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b8fb9"/>
          <stop offset="1" stopColor="#8fb0c9"/>
        </linearGradient>
        <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5f1e8"/>
          <stop offset="1" stopColor="#ece6d6"/>
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)"/>
      {/* Sun */}
      <circle cx="1100" cy="480" r="90" fill="#f5d9a8" opacity="0.85"/>
      <circle cx="1100" cy="480" r="150" fill="#f5d9a8" opacity="0.18"/>
      {/* Far mountains */}
      <path d="M0 700 L180 520 L320 620 L480 460 L640 580 L820 420 L1000 540 L1180 480 L1360 560 L1600 460 L1600 900 L0 900 Z" fill="url(#m3)" opacity="0.6"/>
      {/* Mid mountains with snow caps */}
      <path d="M0 780 L160 580 L280 680 L440 500 L560 640 L720 460 L900 600 L1080 520 L1260 640 L1420 540 L1600 620 L1600 900 L0 900 Z" fill="url(#m2)"/>
      <path d="M420 520 L440 500 L470 540 L440 550 Z M700 480 L720 460 L760 500 L720 510 Z M1060 540 L1080 520 L1120 560 L1080 570 Z M1400 560 L1420 540 L1450 580 L1420 585 Z" fill="url(#snow)"/>
      {/* Near mountain */}
      <path d="M0 900 L0 740 L200 640 L380 760 L540 600 L720 720 L900 580 L1080 700 L1260 600 L1440 720 L1600 640 L1600 900 Z" fill="url(#m1)"/>
      <path d="M520 620 L540 600 L580 640 L540 650 Z M880 600 L900 580 L940 620 L900 630 Z M1240 620 L1260 600 L1300 640 L1260 650 Z" fill="url(#snow)" opacity="0.85"/>
      {/* Trees silhouette */}
      <g opacity="0.9">
        {Array.from({length: 26}).map((_, i) => {
          const x = i * 64 + (i % 2 ? 20 : 0);
          const y = 820 + (i % 3) * 8;
          return <polygon key={i} points={`${x},${y} ${x+8},${y-22} ${x+16},${y}`} fill="#0a0a0a"/>
        })}
      </g>
      {/* Birds */}
      <g fill="#0a0a0a" opacity="0.6">
        <path d="M820 340 q6 -6 12 0 q6 -6 12 0"/>
        <path d="M870 310 q5 -5 10 0 q5 -5 10 0"/>
        <path d="M920 360 q5 -5 10 0 q5 -5 10 0"/>
      </g>
      {/* Grain */}
      <rect width="1600" height="900" fill="url(#m1)" opacity="0" />
    </svg>
  );
}

/* ================= TICKER BAND ================= */
function TickerBand() {
  return (
    <section className="ticker">
      <div className="ticker__row">
        <div className="marquee">
          <div className="marquee__track">
            {Array.from({length: 6}).flatMap((_, r) => [
              <span key={r+"a"} className="marquee__item">made in switzerland</span>,
              <span key={r+"b"} className="marquee__item"><em>·</em></span>,
              <span key={r+"c"} className="marquee__item">skis · apparel · accessories</span>,
              <span key={r+"d"} className="marquee__item"><em>·</em></span>,
              <span key={r+"e"} className="marquee__item">official ski of the fis alpine world championships 2011</span>,
              <span key={r+"f"} className="marquee__item"><em>·</em></span>,
            ])}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================= COLLECTIONS ================= */
function Collections() {
  const items = [
    { label: "01", title: "Ski",         img: "Onza on glacier ridge",  tone: "glacier", src: (window.__resources && window.__resources.colSki)    || "assets/ski-stone-slate-binding.jpg" },
    { label: "02", title: "Apparel",     img: "Ski jacket and pants",  tone: "ivory",   src: (window.__resources && window.__resources.colApparel) || "assets/apparel-cuff.jpg" },
    { label: "03", title: "Accessories", img: "Helmet and goggles",     tone: "ochre",   src: (window.__resources && window.__resources.colAcc)     || "assets/accessories-helmet-goggles.jpg", filter: "brightness(0.88) contrast(0.95) saturate(0.78)" },
  ];
  return (
    <section className="section collections">
      <div className="container">
        <div className="collections__head">
          <span className="eyebrow reveal">Chapter I · Collections</span>
          <h2 className="display reveal" style={{ fontSize: "var(--step-5)", maxWidth: "18ch", margin: "16px 0 0" }}>
Three collections<br/><em className="editorial">One</em> philosophy
          </h2>
        </div>
        <div className="collections__grid">
          {items.map((it, i) => (
            <a key={it.label} className="col-card reveal" style={{ transitionDelay: `${i * 80}ms` }} href="Shop.html">
              {it.src ? (
                <div className="col-card__img" style={{ aspectRatio: "3/3.6" }}>
                  <img src={it.src} alt={it.img} style={it.filter ? { filter: it.filter } : undefined} />
                </div>
              ) : (
                <Placeholder label={it.img} ratio="3/4" tone={it.tone} />
              )}
              <div className="col-card__over">
                <span className="mono">— {it.label}</span>
                <h3 className="display col-card__title">{it.title}</h3>
                <span className="col-card__cta mono">Explore →</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================= PHILOSOPHY (scroll-driven sticky carousel) ================= */
function Philosophy() {
  const pillars = [
    {
      n: "01",
      title: "Innovation & Design",
      body: "Our visionary approach to product development is unparalleled. By pioneering new construction methods and combining traditional skills with cutting-edge technology, we redefine the limits of ski design.",
      img: (window.__resources && window.__resources.philoMaterials) || "assets/philo-materials.jpg",
      alt: "zai development bench — a ski core clamped for shaping"
    },
    {
      n: "02",
      title: "Materials & Quality",
      body: "We use the finest natural and high-tech materials in innovative ways. Wood, stone, natural rubber and unique carbons are selected for durability and performance. A simple, functional, long-lasting aesthetic is created.",
      img: (window.__resources && window.__resources.philoStone) || "assets/philo-materials-stone.jpg",
      alt: "Two stone skis resting on cut granite blocks"
    },
    {
      n: "03",
      title: "Performance & Movement",
      body: "We put movement at the heart of our innovations. The goal is always to optimize the energy flow and to create a symbiosis of people, movement, and external conditions. Our skis allow skiers to follow their own line on the mountain.",
      img: (window.__resources && window.__resources.philoBg) || "assets/philosophy-defender.jpg",
      alt: "zai skis lined up against a Defender at the trailhead"
    },
  ];
  const wrapRef = React.useRef(null);
  const [idx, setIdx] = React.useState(0);
  const [prog, setProg] = React.useState(0);
  React.useEffect(() => {
    let raf, cur = -1;
    const navH = () => {
      const n = document.querySelector(".nav");
      return n ? n.offsetHeight : 58;
    };
    const tick = () => {
      const el = wrapRef.current;
      if (el) {
        const nh = navH();
        const pane = el.querySelector(".philo");
        const paneH = pane ? pane.offsetHeight : window.innerHeight - nh;
        const r = el.getBoundingClientRect();
        const y = -r.top;
        const y0 = paneH - window.innerHeight;
        const y1 = r.height - paneH - nh;
        const p = y1 > y0 ? Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) : 0;
        setProg(p);
        const i = Math.min(pillars.length - 1, Math.floor(p * pillars.length * 0.999));
        if (i !== cur) { cur = i; setIdx(i); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const jumpTo = i => {
    const el = wrapRef.current;
    if (!el) return;
    const n = document.querySelector(".nav");
    const nh = n ? n.offsetHeight : 58;
    const pane = el.querySelector(".philo");
    const paneH = pane ? pane.offsetHeight : window.innerHeight - nh;
    const y0 = paneH - window.innerHeight;
    const y1 = el.offsetHeight - paneH - nh;
    const y = el.offsetTop + y0 + (y1 - y0) * ((i + 0.5) / pillars.length);
    window.scrollTo({ top: y, behavior: "smooth" });
  };
  return (
    <div className="philo-wrap" ref={wrapRef}>
      <section className="section section--dark philo">
        {pillars.map((p, i) => (
          <img key={p.n} src={p.img} alt="" aria-hidden="true" className={"philo__bg" + (i === idx ? " is-active" : "")} />
        ))}
        <div className="container philo__inner">
          <div className="philo__top">
            <div className="philo__head">
              <span className="eyebrow" style={{ color: "#8a95ad" }}>Chapter II · Philosophy</span>
              <h2 className="display philo__title">
                Reduction to the <em className="editorial">essential,</em><br/>in pursuit of natural balance.
              </h2>
              <p className="philo__lede">
                At zai, our goal is reduction to the essential in the quest for natural balance. We consistently go our own way in design, materials, and construction. We design skis for you to find your own line on the mountain.
              </p>
            </div>
            <Magnetic><a className="btn philo__more" href="About.html">more about zai →</a></Magnetic>
          </div>
          <div className="philo__steps">
            {pillars.map((p, i) => (
              <button key={p.n} type="button" className={"philo__step" + (i === idx ? " is-active" : "")} onClick={() => jumpTo(i)}>
                <span className="philo__step-bar"><span style={{ transform: `scaleX(${i === idx ? Math.max(0.06, prog * pillars.length - i) : (i < idx ? 1 : 0)})` }} /></span>
                <span className="mono philo__step-n">{p.n}</span>
                <span className="editorial philo__step-title">{p.title}</span>
                <span className="philo__step-body">{p.body}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ================= LATEST ARRIVALS (3-up compact) ================= */
function FeaturedSki() {
  const arrivals = [
    {
      id: "titan",
      title: "zai Titan",
      desc: "The glacier in the ski – developed for agility and lightning-fast response.",
      img: (window.__resources && window.__resources.skiTitan) || "assets/ski-titan.png",
      href: "Product.html",
      tint: "var(--glacier)",
    },
    {
      id: "stone-black-marble",
      title: "zai Stone Black Marble",
      desc: "The latest member of the zai Stone ski family – a unique, natural character.",
      img: (window.__resources && window.__resources.skiStoneBlackMarble) || "assets/ski-stone-black-marble.png",
      href: "Shop.html",
      tint: "var(--ink)",
    },
    {
      id: "summit",
      title: "zai Summit",
      desc: "Beyond the piste. An allmountain ski for all types of terrain and snow.",
      img: (window.__resources && window.__resources.skiSummit) || "assets/ski-summit.png",
      href: "Shop.html",
      tint: "var(--ochre)",
    },
    {
      id: "moncler-zai",
      title: "The Moncler Zai",
      desc: "Couture collaboration. Moncler design meets zai's stone-ski craftsmanship.",
      img: (window.__resources && window.__resources.skiMoncler) || "assets/ski-moncler-zai.png",
      href: "Shop.html",
      tint: "var(--rust)",
    },
  ];
  return (
    <section className="section arrivals">
      <div className="container">
        <div className="arrivals__head reveal">
          <span className="eyebrow" style={{ color: "var(--ink)" }}>Chapter IV</span>
          <h2 className="display arrivals__title">
            Latest arrivals <em className="editorial">of the season</em>
          </h2>
        </div>
        <div className="arrivals__grid">
          {arrivals.map((a, i) => (
            <a key={a.id} href={a.href} className="arrival reveal" style={{ transitionDelay: `${i * 80}ms` }}>
              <div className="arrival__visual" style={{ "--tint": a.tint }}>
                <img src={a.img} alt={a.title} className="arrival__ski" />
              </div>
              <div className="arrival__meta">
                <h3 className="display arrival__name">{a.title}</h3>
                <p className="arrival__desc">{a.desc}</p>
                <span className="mono arrival__cta">Discover →</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
function SkiPair() {
  return (
    <svg viewBox="0 0 400 700" className="skipair" aria-hidden="true">
      <defs>
        <linearGradient id="skitop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a0a0a"/>
          <stop offset="0.5" stopColor="#1f1f1f"/>
          <stop offset="1" stopColor="#0a0a0a"/>
        </linearGradient>
        <linearGradient id="skiedge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b8864f"/>
          <stop offset="1" stopColor="#d4a574"/>
        </linearGradient>
      </defs>
      <g transform="translate(100 0)">
        <path d="M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 Q 80 620 65 670 L 25 670 Q 10 620 5 400 Z" fill="url(#skitop)"/>
        <path d="M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 L 78 400 L 72 30 Q 65 10 55 10 L 35 10 Q 25 10 18 30 L 12 400 L 5 400 Z" fill="url(#skiedge)"/>
        <text x="45" y="180" textAnchor="middle" fontFamily="var(--ff-display)" fontSize="18" fill="#d4a574">zai</text>
        <text x="45" y="220" textAnchor="middle" fontFamily="var(--ff-mono)" fontSize="8" fill="#8a95ad" letterSpacing="2">TITAN III</text>
        <rect x="30" y="320" width="30" height="60" fill="#d4a574"/>
        <circle cx="45" cy="350" r="4" fill="#0a0a0a"/>
      </g>
      <g transform="translate(220 20)">
        <path d="M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 Q 80 620 65 670 L 25 670 Q 10 620 5 400 Z" fill="url(#skitop)" opacity="0.92"/>
        <path d="M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 L 78 400 L 72 30 Q 65 10 55 10 L 35 10 Q 25 10 18 30 L 12 400 L 5 400 Z" fill="url(#skiedge)"/>
        <text x="45" y="180" textAnchor="middle" fontFamily="var(--ff-display)" fontSize="18" fill="#d4a574">zai</text>
        <text x="45" y="220" textAnchor="middle" fontFamily="var(--ff-mono)" fontSize="8" fill="#8a95ad" letterSpacing="2">TITAN III</text>
      </g>
    </svg>
  );
}

/* ================= STATS ================= */
function StatsSection() {
  const stats = [
    { t: "Founded in Disentis", k: "2003", sub: "manufacturing in Appenzell since 2018, lab in Spreitenbach" },
    { t: "First stone ski in the world", k: "2007", sub: "the only brand with an upper chord of natural stone" },
    { t: "Official ski of the FIS", k: "2011", sub: "Alpine World Championships" },
    { t: "Couture collaborations", k: "four houses", sub: "Hublot · Bentley · Moncler · Saint Laurent" },
  ];
  return (
    <section className="section stats">
      <div className="container">
        <div className="stats__head reveal">
          <span className="eyebrow">Chapter V · Milestones</span>
        </div>
        <div className="stats__grid">
          {stats.map((s, i) => (
            <div key={i} className="stat reveal" style={{ transitionDelay: `${i * 60}ms` }}>
              <h3 className="display stat__t">{s.t}</h3>
              <div className="mono stat__sub"><span className="stat__k">{s.k}</span> — {s.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
function CountUp({ target, display }) {
  const ref = useRef(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(e => {
      if (e[0].isIntersecting) {
        let start = 0; const dur = 1400; const t0 = performance.now();
        const tick = (t) => {
          const p = Math.min(1, (t - t0) / dur);
          const e = 1 - Math.pow(1 - p, 3);
          setV(start + (target - start) * e);
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.disconnect();
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  const isDecimal = display.includes(".");
  return (
    <div ref={ref} className="display stat__n">
      {isDecimal ? v.toFixed(1) : Math.round(v)}
    </div>
  );
}

/* ================= JOURNAL ================= */
function Journal() {
  const stories = [
    { cat: "Insights", date: "NOV 20, 2025", title: "Three questions for Christian Seiler", img: "Christian Seiler and Benedikt in the zai LAB", tone: "ivory", src: (window.__resources && window.__resources.journalSeiler) || "assets/seiler-benedikt-lab.jpg" },
    { cat: "Research", date: "OCT 03, 2025", title: "The natural power of wool", img: "zai wool collection on the mountain", tone: "glacier", src: "assets/journal-wool-group.jpg" },
    { cat: "Anniversary", date: "AUG 12, 2025", title: "zai — a pioneer for 20 years", img: "Two skis in the atelier press", tone: "ochre", src: "assets/journal-20-years.jpg" },
  ];
  return (
    <section className="section section--dark journal">
      <div className="container">
        <div className="journal__head">
          <span className="eyebrow" style={{ color: "#8a95ad" }}>Chapter VI · Journal</span>
          <h2 className="display reveal" style={{ fontSize: "var(--step-4)", marginTop: 12 }}>
            Stories from the <em className="editorial" style={{ color: "#ffffff" }}>atelier</em>
          </h2>
          <a href="Story.html" className="mono journal__all">All stories →</a>
        </div>
        <div className="journal__grid">
          {stories.map((s, i) => (
            <a key={i} className="j-card reveal" style={{ transitionDelay: `${i * 80}ms` }} href="Story.html">
              {s.src ? (
                <div className="j-card__img" style={{ aspectRatio: "4/3.1" }}>
                  <img src={s.src} alt={s.img} />
                </div>
              ) : (
                <Placeholder label={s.img} ratio="4/4.2" tone={s.tone} />
              )}
              <div className="j-card__body">
                <div className="mono j-card__meta"><span>{s.cat}</span><span>{s.date}</span></div>
                <h3 className="editorial j-card__title">{s.title}</h3>
                <span className="mono j-card__cta">Read →</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================= EXPERIENCE CTA ================= */
function Experience() {
  return (
    <section className="section section--dark exp">
      <img src={(window.__resources && window.__resources.expBg) || "assets/exp-carve.jpg"} alt="" aria-hidden="true" className="exp__bg" />
      <div className="exp__veil" />
      <div className="container exp__grid">
        <div className="exp__left reveal">
          <span className="eyebrow" style={{ color: "var(--ivory)" }}>Chapter VII · Experience</span>
          <h2 className="display" style={{ fontSize: "var(--step-5)", marginTop: 16, maxWidth: "14ch" }}>
            Try a <em className="editorial">pair</em> on the mountain
          </h2>
          <p style={{ fontSize: "var(--step-1)", marginTop: 24, maxWidth: "42ch" }}>
Join us at a zai ski events to test our ski collection or come and visit us in our lab to experience the zai spirit.
          </p>
          <div style={{ marginTop: 32, display: "flex", gap: 12 }}>
            <Magnetic><a className="btn btn--solid" href="Events.html" style={{ background: "#7D1E2C", color: "var(--ivory)", borderColor: "#7D1E2C" }}>See events →</a></Magnetic>
          </div>
        </div>
        <div className="exp__right reveal">
          <div className="exp__card">
            <div className="mono" style={{ marginBottom: 12, opacity: 0.7 }}>Next event</div>
            <div className="mono" style={{ color: "var(--ivory)", letterSpacing: "0.12em" }}>07.–10.12.2026</div>
            <div className="display" style={{ fontSize: "var(--step-2)", color: "var(--ivory)", marginTop: 8, lineHeight: 1.15 }}>zai Ski Experience Days</div>
            <div className="editorial" style={{ fontSize: "var(--step-0)", margin: "8px 0 20px", color: "#ffffff" }}>at Hotel Chasa Montana***** in Samnaun</div>
            <p style={{ fontSize: "0.92rem", lineHeight: 1.65, color: "rgba(245,241,232,0.85)", margin: 0 }}>
              zai presents its new designs featuring innovative material combinations and creative construction concepts. Together, we will spend the day searching for our own individual lines on the mountain — playfully in the snow, like jackdaws in the sky.
            </p>
            <Magnetic><a className="btn" href="mailto:info@zai.ch?subject=Registration%20%E2%80%94%20zai%20Ski%20Experience%20Days%2C%20Samnaun" style={{ marginTop: 24, background: "#7D1E2C", color: "var(--ivory)", borderColor: "#7D1E2C", width: "100%", justifyContent: "center" }}>Register for event →</a></Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { Home });
