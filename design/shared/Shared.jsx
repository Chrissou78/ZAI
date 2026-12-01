const { useEffect, useRef, useState } = React;

/* ---------- Nav ---------- */
function Nav({ current = "home", onNav }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const mainLinks = [
    { id: "home", label: "Home", href: "Home.html" },
    { id: "ski", label: "Collection", href: "Shop.html" },
    { id: "events", label: "Events", href: "Events.html" },
    { id: "about", label: "About", href: "About.html" },
    { id: "story", label: "Journal", href: "Story.html" },
  ];
  const experience = { id: "experience", label: "zai Experience Club", href: "#" };

  const showLogo = current !== "home";
  const logoSrc = (window.__resources && window.__resources.logoStacked) || "assets/zai-logo-stacked.svg";

  return (
    <header className={`nav ${scrolled ? "nav--scrolled" : ""} ${showLogo ? "nav--with-logo" : ""}`}>
      <div className="nav__inner container">
        <nav className="nav__links nav__links--left">
          {mainLinks.map((l) => (
            <a key={l.id} href={l.href} className={`nav__link ${current === l.id ? "is-active" : ""}`}>
              <span className="nav__link-label">{l.label}</span>
            </a>
          ))}
        </nav>

        {showLogo && (
          <a href="Home.html" className="nav__brand" aria-label="zai — home">
            <img src={logoSrc} alt="zai" />
          </a>
        )}

        <div className="nav__right">
          <a href={experience.href} className={`nav__link nav__link--cta ${current === experience.id ? "is-active" : ""}`}>
            <span className="nav__link-label">{experience.label}</span>
          </a>
          <button className="nav__icon" aria-label="Search">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="7" cy="7" r="5"/><path d="M11 11l4 4"/></svg>
          </button>
          <button className="nav__icon" aria-label="Cart">
            <span className="mono">Bag (0)</span>
          </button>
          <button className="nav__hamb" onClick={() => setOpen(!open)} aria-label="Menu">
            <span/><span/>
          </button>
        </div>
      </div>
      {open && (
        <div className="nav__mobile">
          {[...mainLinks, experience].map(l => (
            <a key={l.id} href={l.href} className="nav__mobile-link display" style={{ fontSize: "var(--step-3)" }}>
              {l.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__hero">
          <div className="eyebrow" style={{ color: "var(--fg-2)" }}>Newsletter · zai view</div>
          <h2 className="display" style={{ fontSize: "var(--step-3)", margin: "24px 0 24px", maxWidth: "18ch" }}>
            Be a part of our <em className="editorial" style={{ color: "#ffffff" }}>innovations</em>.
          </h2>
          <p style={{ maxWidth: "60ch", margin: "0 0 36px", color: "var(--fg-2)", fontSize: "var(--step-0)", lineHeight: 1.6 }}>
            Do you share our passion for ski, snow and mountains? Discover the zai view and receive inside news from the zai ski world. Never miss an innovation or an event.
          </p>
          <form className="footer__form" onSubmit={e => e.preventDefault()}>
            <input type="email" placeholder="your@address" />
            <button className="btn btn--accent" type="submit">Subscribe →</button>
          </form>
        </div>

        <div className="footer__grid">
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Visit</div>
            <p style={{ lineHeight: 1.7, margin: 0, color: "var(--fg-2)" }}>
              zai AG<br/>
              Kesselstrasse 15, 8957 Spreitenbach<br/>
              Crott 4, 7603 Vicosoprano · CH<br/>
              <span className="mono" style={{ display: "inline-block", marginTop: 8 }}>Bregaglia · Graubünden</span>
            </p>
            <img className="footer__logo" src={(window.__resources && window.__resources.logo) || "assets/zai-logo.svg"} alt="zai" />
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Collection</div>
            <ul><li>Titan</li><li>Stone Marble</li><li>Summit</li><li>Spada</li><li>Apparel</li><li>Accessories</li></ul>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Atelier</div>
            <ul><li>About</li><li>Process</li><li>Journal</li><li>Events</li><li>Experience Card</li><li>Contact</li></ul>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 18 }}>Index</div>
            <ul><li>Instagram</li><li>YouTube</li><li>LinkedIn</li><li>Terms</li><li>Privacy</li></ul>
          </div>
        </div>

        <div className="footer__big">
          <div className="footer__meta mono">© MMXXVI · crafted in Switzerland · all rights reserved</div>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Reveal on scroll (rAF loop — bulletproof) ---------- */
function useReveal() {
  useEffect(() => {
    let raf;
    const loop = () => {
      const vh = window.innerHeight;
      const t = vh * 0.92;
      document.querySelectorAll(".reveal:not(.in)").forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.top < t && r.bottom > 0) el.classList.add("in");
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

/* ---------- Magnetic button (subtle) ---------- */
function Magnetic({ children, strength = 0.08 }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onMove = e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      // Cap displacement to ±6px so motion stays understated
      const tx = Math.max(-6, Math.min(6, x * strength));
      const ty = Math.max(-6, Math.min(6, y * strength));
      el.style.transform = `translate(${tx}px, ${ty}px)`;
    };
    const onLeave = () => { el.style.transform = ""; };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => { el.removeEventListener("mousemove", onMove); el.removeEventListener("mouseleave", onLeave); };
  }, [strength]);
  return <span ref={ref} className="magnet">{children}</span>;
}

/* ---------- Marquee ---------- */
function Marquee({ items, className = "" }) {
  return (
    <div className={`marquee ${className}`}>
      <div className="marquee__track">
        {[...items, ...items].map((it, i) => (
          <span key={i} className="marquee__item">{it}</span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Placeholder image ---------- */
function Placeholder({ label, ratio = "4/5", tone = "auto", children, style, className = "" }) {
  const toneStyle = tone === "dark"
    ? { backgroundColor: "#162440", color: "#a8b1c4" }
    : tone === "glacier"
    ? { backgroundColor: "#8fb0c9", color: "#0a0a0a" }
    : tone === "ochre"
    ? { backgroundColor: "#d4a574", color: "#3a2a0f" }
    : tone === "ivory"
    ? { backgroundColor: "#ece6d6", color: "#4a5368" }
    : {};
  return (
    <div className={`ph ${className}`} style={{ aspectRatio: ratio, ...toneStyle, ...style }}>
      {label && <span className="ph__label">{label}</span>}
      {children}
    </div>
  );
}

/* ---------- Back to top ---------- */
function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const click = () => window.scrollTo({ top: 0, behavior: "smooth" });
  return (
    <button
      type="button"
      className={`back-to-top ${visible ? "is-on" : ""}`}
      onClick={click}
      aria-label="Back to top"
      title="Back to top"
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="20" x2="12" y2="5" />
        <polyline points="6 11 12 5 18 11" />
      </svg>
      <span className="mono back-to-top__l">top</span>
    </button>
  );
}

/* ---------- Tweaks panel ---------- */
function TweaksPanel({ tweaks, setTweaks }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data;
      if (!d || typeof d !== "object") return;
      if (d.type === "__activate_edit_mode") setVisible(true);
      if (d.type === "__deactivate_edit_mode") setVisible(false);
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "__edit_mode_available" }, "*");
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const update = (k, v) => {
    const next = { ...tweaks, [k]: v };
    setTweaks(next);
    window.parent.postMessage({ type: "__edit_mode_set_keys", edits: { [k]: v } }, "*");
  };

  if (!visible) return null;

  const accents = [
    { name: "Ochre", val: "#d4a574" },
    { name: "Glacier", val: "#5b8fb9" },
    { name: "Rust", val: "#c5502a" },
    { name: "Moss", val: "#4a5d3f" },
    { name: "Cobalt", val: "#2e4ba0" },
  ];

  return (
    <div className={`tweaks ${open ? "tweaks--open" : ""}`}>
      <button className="tweaks__toggle" onClick={() => setOpen(!open)}>
        <span className="mono">Tweaks</span>
        <span className="tweaks__chev">{open ? "↓" : "↑"}</span>
      </button>
      {open && (
        <div className="tweaks__body">
          <div className="tweaks__row">
            <label className="mono">Accent</label>
            <div className="tweaks__swatches">
              {accents.map(a => (
                <button key={a.val}
                  className={`tweaks__sw ${tweaks.accent === a.val ? "is-on" : ""}`}
                  style={{ background: a.val }}
                  title={a.name}
                  onClick={() => update("accent", a.val)} />
              ))}
            </div>
          </div>
          <div className="tweaks__row">
            <label className="mono">Theme</label>
            <div className="tweaks__seg">
              {["light", "dark"].map(t => (
                <button key={t}
                  className={`tweaks__seg-btn ${tweaks.theme === t ? "is-on" : ""}`}
                  onClick={() => update("theme", t)}>{t}</button>
              ))}
            </div>
          </div>
          <div className="tweaks__row">
            <label className="mono">Hero</label>
            <div className="tweaks__seg">
              {["video", "split", "type"].map(t => (
                <button key={t}
                  className={`tweaks__seg-btn ${tweaks.hero === t ? "is-on" : ""}`}
                  onClick={() => update("hero", t)}>{t}</button>
              ))}
            </div>
          </div>
          <div className="tweaks__row">
            <label className="mono">Type</label>
            <div className="tweaks__seg">
              {["default", "editorial", "swiss", "mixed"].map(t => (
                <button key={t}
                  className={`tweaks__seg-btn ${tweaks.type === t ? "is-on" : ""}`}
                  onClick={() => update("type", t)}>{t}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Apply tweaks globally ---------- */
function useApplyTweaks(tweaks) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", tweaks.theme || "light");
    root.setAttribute("data-type", tweaks.type || "default");
    if (tweaks.accent) {
      root.style.setProperty("--accent", tweaks.accent);
    }
  }, [tweaks]);
}

/* export */
Object.assign(window, { Nav, Footer, useReveal, Magnetic, Marquee, Placeholder, TweaksPanel, useApplyTweaks, BackToTop });
