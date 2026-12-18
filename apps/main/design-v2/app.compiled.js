/* zai events — one list shared by the Events page and the Home "Next event" card.
   start/end are ISO dates (end = start for one-day events). */
window.ZAI_EVENTS = [
  {
    id: "courchevel-test-days",
    start: "2026-10-21", end: "2026-10-21",
    d: "21", m: "Oct", cat: "Test days", full: "Wednesday, October 21, 2026", short: "21.10.2026",
    title: "zai Ski Test Days in Courchevel",
    place: "Courchevel, France",
    body: "",
    img: "assets/alps-peak.jpg",
  },
  {
    id: "samnaun-experience-days",
    start: "2026-12-07", end: "2026-12-10",
    d: "7", m: "Dec", cat: "Community", full: "07.–10.12.2026", short: "07.–10.12.2026",
    title: "zai Ski Experience Days in Samnaun",
    place: "Samnaun, Switzerland",
    venue: "at Hotel Chasa Montana*****",
    body: "zai presents its new designs featuring innovative material combinations and creative construction concepts. Together, we will spend the day searching for our own individual lines on the mountain — playfully in the snow, like jackdaws in the sky.",
    meta: "07.–10.12.2026 · Hotel Chasa Montana*****",
    img: "assets/quiz-corvatsch.jpg",
  },
  {
    id: "spindleruv-mlyn-test-days",
    start: "2026-12-30", end: "2026-12-30",
    d: "30", m: "Dec", cat: "Test days", full: "Wednesday, December 30, 2026", short: "30.12.2026",
    title: "zai Ski Test Days in Špindlerův Mlýn",
    place: "Špindlerův Mlýn, Czech Republic",
    body: "",
    img: "assets/exp-carve.jpg",
  },
];

/* The next event: the first one that hasn't ended yet (today's local date), else the last one listed */
window.zaiNextEvent = function () {
  const now = new Date();
  const today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const list = window.ZAI_EVENTS.slice().sort((a, b) => a.start.localeCompare(b.start));
  return list.find(e => e.end >= today) || list[list.length - 1];
};

var {
  useEffect,
  useRef,
  useState
} = React;

/* ---------- Nav ---------- */
function Nav({
  current = "home",
  onNav
}) {
  var [open, setOpen] = useState(false);
  var [scrolled, setScrolled] = useState(false);
  var [cart, setCart] = useState(false);
  useEffect(() => {
    var onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  var mainLinks = [{
    id: "home",
    label: "Home",
    href: "Home.html"
  }, {
    id: "ski",
    label: "Collection",
    href: "Shop.html"
  }, {
    id: "events",
    label: "Events",
    href: "Events.html"
  }, {
    id: "about",
    label: "About",
    href: "About.html"
  }, {
    id: "story",
    label: "Journal",
    href: "Story.html"
  }];
  var experience = {
    id: "experience",
    label: "zai Experience Club",
    href: "Experience.html"
  };
  var showLogo = current !== "home";
  var logoSrc = window.__resources && window.__resources.logoStacked || "assets/zai-logo-stacked.svg";
  return /*#__PURE__*/React.createElement("header", {
    className: `nav ${scrolled ? "nav--scrolled" : ""} ${showLogo ? "nav--with-logo" : ""}`
  }, /*#__PURE__*/React.createElement("div", {
    className: "nav__inner container"
  }, /*#__PURE__*/React.createElement("nav", {
    className: "nav__links nav__links--left"
  }, mainLinks.map(l => /*#__PURE__*/React.createElement("a", {
    key: l.id,
    href: l.href,
    className: `nav__link ${current === l.id ? "is-active" : ""}`
  }, /*#__PURE__*/React.createElement("span", {
    className: "nav__link-label"
  }, l.label)))), showLogo && /*#__PURE__*/React.createElement("a", {
    href: "Home.html",
    className: "nav__brand",
    "aria-label": "zai \u2014 home"
  }, /*#__PURE__*/React.createElement("img", {
    src: logoSrc,
    alt: "zai"
  })), /*#__PURE__*/React.createElement("div", {
    className: "nav__right"
  }, /*#__PURE__*/React.createElement("a", {
    href: experience.href,
    className: `nav__link nav__link--cta ${current === experience.id ? "is-active" : ""}`
  }, /*#__PURE__*/React.createElement("span", {
    className: "nav__link-label"
  }, experience.label)), /*#__PURE__*/React.createElement("button", {
    className: "nav__icon",
    "aria-label": "Search"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "16",
    height: "16",
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.4"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "7",
    cy: "7",
    r: "5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M11 11l4 4"
  }))), /*#__PURE__*/React.createElement("button", {
    className: "nav__icon",
    "aria-label": "Cart",
    onClick: () => setCart(true)
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "Bag (0)")), /*#__PURE__*/React.createElement("button", {
    className: "nav__hamb",
    onClick: () => setOpen(!open),
    "aria-label": "Menu"
  }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", null)))), open && /*#__PURE__*/React.createElement("div", {
    className: "nav__mobile"
  }, [...mainLinks, experience].map(l => /*#__PURE__*/React.createElement("a", {
    key: l.id,
    href: l.href,
    className: "nav__mobile-link display",
    style: {
      fontSize: "var(--step-3)"
    }
  }, l.label))), /*#__PURE__*/React.createElement(CartDrawer, {
    open: cart,
    onClose: () => setCart(false)
  }));
}

/* ---------- Cart side panel ---------- */
function CartDrawer({
  open,
  onClose
}) {
  useEffect(() => {
    if (!open) return;
    var onKey = e => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    var prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);
  return ReactDOM.createPortal(/*#__PURE__*/React.createElement("div", {
    className: `cart${open ? " is-open" : ""}`,
    "aria-hidden": !open
  }, /*#__PURE__*/React.createElement("div", {
    className: "cart__veil",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("aside", {
    className: "cart__panel",
    role: "dialog",
    "aria-label": "Your cart"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cart__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "cart__title"
  }, "Your cart"), /*#__PURE__*/React.createElement("button", {
    className: "cart__x",
    "aria-label": "Close",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("svg", {
    width: "16",
    height: "16",
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.4"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3 3l10 10M13 3L3 13"
  })))), /*#__PURE__*/React.createElement("div", {
    className: "cart__empty"
  }, /*#__PURE__*/React.createElement("p", null, "You haven\u2019t added any products"), /*#__PURE__*/React.createElement("a", {
    className: "cart__btn",
    href: "Shop.html",
    onClick: onClose
  }, "Browse products")))), document.body);
}

/* ---------- Footer ---------- */
function Footer() {
  return /*#__PURE__*/React.createElement("footer", {
    className: "footer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "footer__hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "footer__news"
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      color: "var(--fg-2)"
    }
  }, "Newsletter \xB7 zai view"), /*#__PURE__*/React.createElement("h2", {
    className: "display",
    style: {
      fontSize: "var(--step-3)",
      margin: "24px 0 24px"
    }
  }, "Be a part of our innovations."), /*#__PURE__*/React.createElement("p", {
    style: {
      maxWidth: "60ch",
      margin: "0 0 36px",
      color: "var(--fg-2)",
      fontSize: "var(--step-0)",
      lineHeight: 1.6
    }
  }, "Inside news from the zai ski world: innovations and events."), /*#__PURE__*/React.createElement("form", {
    className: "footer__form",
    onSubmit: e => e.preventDefault()
  }, /*#__PURE__*/React.createElement("input", {
    type: "email",
    placeholder: "your@address"
  }), /*#__PURE__*/React.createElement("button", {
    className: "btn btn--accent",
    type: "submit"
  }, "Subscribe \u2192"))), /*#__PURE__*/React.createElement("img", {
    className: "footer__logo",
    src: window.__resources && window.__resources.logo || "assets/zai-logo.svg",
    alt: "zai"
  })), /*#__PURE__*/React.createElement("div", {
    className: "footer__grid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 18
    }
  }, "Visit"), /*#__PURE__*/React.createElement("p", {
    className: "footer__visit",
    style: {
      lineHeight: 1.7,
      margin: 0,
      color: "var(--fg-2)"
    }
  }, "zai AG", /*#__PURE__*/React.createElement("br", null), "Kesselstrasse 15, 8957 Spreitenbach", /*#__PURE__*/React.createElement("br", null), "Crott 4, 7603 Vicosoprano \xB7 CH", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
    className: "mono",
    style: {
      display: "inline-block",
      marginTop: 8
    }
  }, "Bregaglia \xB7 Graub\xFCnden"))), /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Footer"
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 18
    }
  }, "Explore"), /*#__PURE__*/React.createElement("ul", null, /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Shop.html"
  }, "Collection")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Events.html"
  }, "Events")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "About.html"
  }, "About")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Story.html"
  }, "Journal")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Experience.html"
  }, "zai Experience Club")))), /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Service"
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 18
    }
  }, "Service"), /*#__PURE__*/React.createElement("ul", null, /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Dealer.html"
  }, "Dealers")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Shop.html#skiservice"
  }, "Ski service")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "Shipping.html"
  }, "Shipping")))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 18
    }
  }, "Socials"), /*#__PURE__*/React.createElement("ul", null, /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "https://www.instagram.com/zaiski",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Instagram")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "https://www.facebook.com/zaiski/",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Facebook")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "https://www.linkedin.com/company/zai-ski",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "LinkedIn")), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("a", {
    href: "https://www.youtube.com/user/ZaiDisentis",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "YouTube"))))), /*#__PURE__*/React.createElement("div", {
    className: "footer__bottom mono"
  }, /*#__PURE__*/React.createElement("div", {
    className: "footer__legal"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#"
  }, "Terms"), /*#__PURE__*/React.createElement("a", {
    href: "#"
  }, "Privacy")), /*#__PURE__*/React.createElement("div", {
    className: "footer__meta"
  }, "\xA9 MMXXVI \xB7 crafted in Switzerland \xB7 all rights reserved"))));
}

/* ---------- Reveal on scroll (rAF loop — bulletproof) ---------- */
function useReveal() {
  useEffect(() => {
    var raf;
    var loop = () => {
      var vh = window.innerHeight;
      var t = vh * 0.92;
      document.querySelectorAll(".reveal:not(.in)").forEach(el => {
        var r = el.getBoundingClientRect();
        if (r.top < t && r.bottom > 0) el.classList.add("in");
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}

/* ---------- Magnetic button (subtle) ---------- */
function Magnetic({
  children,
  strength = 0.08
}) {
  var ref = useRef(null);
  useEffect(() => {
    var el = ref.current;
    if (!el) return;
    var onMove = e => {
      var r = el.getBoundingClientRect();
      var x = e.clientX - r.left - r.width / 2;
      var y = e.clientY - r.top - r.height / 2;
      // Cap displacement to ±6px so motion stays understated
      var tx = Math.max(-6, Math.min(6, x * strength));
      var ty = Math.max(-6, Math.min(6, y * strength));
      el.style.transform = `translate(${tx}px, ${ty}px)`;
    };
    var onLeave = () => {
      el.style.transform = "";
    };
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [strength]);
  return /*#__PURE__*/React.createElement("span", {
    ref: ref,
    className: "magnet"
  }, children);
}
function Placeholder({
  label,
  ratio = "4/5",
  tone = "auto",
  children,
  style,
  className = ""
}) {
  var toneStyle = tone === "dark" ? {
    backgroundColor: "#162440",
    color: "rgba(245,241,232,0.7)"
  } : tone === "glacier" ? {
    backgroundColor: "#8fb0c9",
    color: "#0a0a0a"
  } : tone === "ochre" ? {
    backgroundColor: "#d4a574",
    color: "#3a2a0f"
  } : tone === "ivory" ? {
    backgroundColor: "#ece6d6",
    color: "#4a5368"
  } : {};
  return /*#__PURE__*/React.createElement("div", {
    className: `ph ${className}`,
    style: {
      aspectRatio: ratio,
      ...toneStyle,
      ...style
    }
  }, label && /*#__PURE__*/React.createElement("span", {
    className: "ph__label"
  }, label), children);
}

/* ---------- Back to top ---------- */
function BackToTop() {
  var [visible, setVisible] = useState(false);
  useEffect(() => {
    var onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  var click = () => window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: `back-to-top ${visible ? "is-on" : ""}`,
    onClick: click,
    "aria-label": "Back to top",
    title: "Back to top"
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "14",
    height: "14",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, /*#__PURE__*/React.createElement("line", {
    x1: "12",
    y1: "20",
    x2: "12",
    y2: "5"
  }), /*#__PURE__*/React.createElement("polyline", {
    points: "6 11 12 5 18 11"
  })), /*#__PURE__*/React.createElement("span", {
    className: "mono back-to-top__l"
  }, "top"));
}

/* ---------- Tweaks panel ---------- */
function useApplyTweaks(tweaks) {
  useEffect(() => {
    var root = document.documentElement;
    root.setAttribute("data-theme", tweaks.theme || "light");
    root.setAttribute("data-type", tweaks.type || "default");
    if (tweaks.accent) {
      root.style.setProperty("--accent", tweaks.accent);
    }
  }, [tweaks]);
}

/* export */
Object.assign(window, {
  Nav,
  Footer,
  useReveal,
  Magnetic,
  Placeholder,
  useApplyTweaks,
  BackToTop
});
/* ======= SKI MATCHMAKER — deterministic scoring over the real 2025/26 catalogue =======
   Specs and positioning taken from the zai Booklet 25/26. Onza is excluded (no published specs). */

var ZAI_SKIS = [{
  id: "titan",
  name: "zai Titan",
  price: 2960,
  href: "Product.html",
  img: "assets/ski-titan.png",
  spec: "155–170 cm · 67 mm waist · radius 11–14 m · 1860–2020 g",
  build: "Titanal top sheet over a paulownia and beech core.",
  line: "The glacier in the ski.",
  why: "Energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes.",
  w: {
    terrain: {
      piste: 3,
      hard: 2,
      all: 1,
      deep: 0
    },
    level: {
      begin: 0,
      inter: 1,
      adv: 3,
      expert: 3,
      racer: 2
    },
    pace: {
      measured: 1,
      fast: 3,
      flatout: 2,
      varies: 2
    },
    feel: {
      damp: 1,
      agile: 3,
      line: 2,
      float: 0
    },
    character: {
      unique: 1,
      radical: 3,
      classic: 1,
      honest: 1
    },
    surface: {
      metal: 3,
      paper: 1,
      stone: 0,
      wood: 0,
      rubber: 0
    }
  }
}, {
  id: "onza",
  name: "zai Onza Black",
  price: 9800,
  href: "Shop.html",
  img: "assets/ski-onza.png",
  spec: "160 / 174 cm · 73–80 mm waist · radius 16–19 m · 1550 g",
  build: "Rofna porphyry gneiss over zaiíra®, zai's own carbon composite. Black or white.",
  line: "Gneiss over zaiíra®.",
  why: "The lightest ski in the collection at 1550 g, on the widest stone platform zai builds — a long-radius, wide-waisted stone ski that stays light underfoot all day.",
  w: {
    terrain: {
      piste: 2,
      hard: 3,
      all: 3,
      deep: 1
    },
    level: {
      begin: 0,
      inter: 1,
      adv: 3,
      expert: 3,
      racer: 2
    },
    pace: {
      measured: 2,
      fast: 3,
      flatout: 2,
      varies: 3
    },
    feel: {
      damp: 3,
      agile: 2,
      line: 2,
      float: 2
    },
    character: {
      unique: 3,
      radical: 3,
      classic: 1,
      honest: 0
    },
    surface: {
      stone: 3,
      metal: 1,
      wood: 0,
      rubber: 0,
      paper: 0
    }
  }
}, {
  id: "blade",
  name: "zai Blade",
  price: 7900,
  href: "Shop.html",
  img: "assets/ski-blade.png",
  spec: "172 cm only · 69 mm waist · radius 14.5 m · 2115 g",
  build: "Cellulose paper for damping, harmonised with the strength of titanal. CNC-milled.",
  line: "Razor sharp.",
  why: "The conical tip is directed into the fall line and the sidecut holds incomparably stable — softer and stronger at the same time.",
  w: {
    terrain: {
      piste: 3,
      hard: 3,
      all: 1,
      deep: 0
    },
    level: {
      begin: 0,
      inter: 0,
      adv: 2,
      expert: 3,
      racer: 3
    },
    pace: {
      measured: 2,
      fast: 3,
      flatout: 3,
      varies: 1
    },
    feel: {
      damp: 2,
      agile: 1,
      line: 3,
      float: 0
    },
    character: {
      unique: 2,
      radical: 3,
      classic: 0,
      honest: 1
    },
    surface: {
      paper: 3,
      metal: 2,
      stone: 0,
      wood: 0,
      rubber: 0
    }
  }
}, {
  id: "slate",
  name: "zai Stone Slate",
  price: 5900,
  href: "Shop.html",
  img: "assets/ski-stone-slate.png",
  spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
  build: "Upper chord of green slate — pressure-resistant, cushioning, flexible.",
  line: "The mountain in the ski.",
  why: "Easy to turn with incomparable smoothness and grip; its true greatness comes into its own on hard slopes. Every ski is one of a kind.",
  w: {
    terrain: {
      piste: 2,
      hard: 3,
      all: 2,
      deep: 0
    },
    level: {
      begin: 1,
      inter: 1,
      adv: 3,
      expert: 2,
      racer: 1
    },
    pace: {
      measured: 3,
      fast: 2,
      flatout: 1,
      varies: 2
    },
    feel: {
      damp: 3,
      agile: 2,
      line: 2,
      float: 1
    },
    character: {
      unique: 3,
      radical: 2,
      classic: 2,
      honest: 1
    },
    surface: {
      stone: 3,
      wood: 0,
      metal: 0,
      rubber: 0,
      paper: 0
    }
  }
}, {
  id: "blackmarble",
  name: "zai Stone Black Marble",
  price: 5900,
  href: "Shop.html",
  img: "assets/ski-stone-black-marble.png",
  spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
  build: "Upper chord of dark natural stone — cushioning, flexible, pressure-stable.",
  line: "Nature and technology become one.",
  why: "Vibrations are noticeably reduced; what remains is a smooth, supple ride with direct snow contact even at high speeds, and precise grip on hard slopes.",
  w: {
    terrain: {
      piste: 2,
      hard: 3,
      all: 2,
      deep: 0
    },
    level: {
      begin: 0,
      inter: 1,
      adv: 3,
      expert: 3,
      racer: 1
    },
    pace: {
      measured: 2,
      fast: 3,
      flatout: 2,
      varies: 2
    },
    feel: {
      damp: 3,
      agile: 2,
      line: 2,
      float: 1
    },
    character: {
      unique: 3,
      radical: 2,
      classic: 2,
      honest: 1
    },
    surface: {
      stone: 3,
      wood: 0,
      metal: 0,
      rubber: 0,
      paper: 0
    }
  }
}, {
  id: "marble",
  name: "zai Stone White Marble",
  price: 5900,
  href: "Shop.html",
  img: "assets/ski-stone-marble.png",
  spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
  build: "Marble upper chord, sanded without residue so only the stone remains.",
  line: "Precious performance.",
  why: "Cushioning and flexibility cut vibration significantly — a feeling of absolute connection with the snow, turn-friendly and outstandingly grippy.",
  w: {
    terrain: {
      piste: 2,
      hard: 3,
      all: 2,
      deep: 0
    },
    level: {
      begin: 1,
      inter: 2,
      adv: 3,
      expert: 2,
      racer: 1
    },
    pace: {
      measured: 3,
      fast: 3,
      flatout: 1,
      varies: 2
    },
    feel: {
      damp: 3,
      agile: 3,
      line: 2,
      float: 1
    },
    character: {
      unique: 3,
      radical: 1,
      classic: 2,
      honest: 1
    },
    surface: {
      stone: 3,
      wood: 0,
      metal: 0,
      rubber: 0,
      paper: 0
    }
  }
}, {
  id: "wood",
  name: "zai Wood Smoked Oak",
  price: 3260,
  href: "Shop.html",
  img: "assets/ski-wood-smoked-oak.png",
  spec: "155–174 cm · 72–80 mm waist · 1700–1950 g",
  build: "Pre-stressed wood core with steel and titanal; oak surface, refurbishable.",
  line: "Every ski unique.",
  why: "Effortless handling and maximum control across a wide range of snow conditions — the zai classic, and both wood and steel can be polished back to new.",
  w: {
    terrain: {
      piste: 2,
      hard: 2,
      all: 3,
      deep: 1
    },
    level: {
      begin: 2,
      inter: 2,
      adv: 3,
      expert: 2,
      racer: 1
    },
    pace: {
      measured: 3,
      fast: 2,
      flatout: 1,
      varies: 3
    },
    feel: {
      damp: 2,
      agile: 2,
      line: 2,
      float: 2
    },
    character: {
      unique: 2,
      radical: 0,
      classic: 3,
      honest: 2
    },
    surface: {
      wood: 3,
      stone: 0,
      metal: 0,
      rubber: 0,
      paper: 0
    }
  }
}, {
  id: "summit",
  name: "zai Summit",
  price: 1960,
  href: "Shop.html",
  img: "assets/ski-summit.png",
  spec: "166–184 cm · 85 mm waist · radius 15.5–19.5 m · from 1625 g",
  build: "Rubber surface, clean set-up, slight tip rocker. Black or orange.",
  line: "Beyond the piste.",
  why: "An allmountain ski for all types of terrain and snow: maximum float in powder, perfect control on the groomed piste, easy to turn in narrow couloirs.",
  w: {
    terrain: {
      piste: 1,
      hard: 1,
      all: 3,
      deep: 3
    },
    level: {
      begin: 1,
      inter: 2,
      adv: 3,
      expert: 3,
      racer: 1
    },
    pace: {
      measured: 2,
      fast: 2,
      flatout: 2,
      varies: 3
    },
    feel: {
      damp: 2,
      agile: 1,
      line: 1,
      float: 3
    },
    character: {
      unique: 1,
      radical: 1,
      classic: 1,
      honest: 3
    },
    surface: {
      rubber: 3,
      wood: 0,
      stone: 0,
      metal: 0,
      paper: 0
    }
  }
}, {
  id: "disruptor",
  name: "zai Disruptor Black",
  price: 1950,
  href: "Shop.html",
  img: "assets/ski-disruptor-black.png",
  spec: "145–181 cm · 71 mm waist · radius 9–17 m · from 1495 g",
  build: "Rubber, paulownia/beech and titanal in sandwich construction. Black or orange.",
  line: "A dynamic entry.",
  why: "Core hardness follows the length — 145–158 cm supple and playful, 164–170 cm agile and grippy, 176–181 cm harder and race-oriented.",
  w: {
    terrain: {
      piste: 3,
      hard: 2,
      all: 2,
      deep: 1
    },
    level: {
      begin: 3,
      inter: 3,
      adv: 2,
      expert: 1,
      racer: 2
    },
    pace: {
      measured: 2,
      fast: 2,
      flatout: 2,
      varies: 3
    },
    feel: {
      damp: 1,
      agile: 3,
      line: 1,
      float: 1
    },
    character: {
      unique: 1,
      radical: 2,
      classic: 1,
      honest: 3
    },
    surface: {
      rubber: 3,
      wood: 0,
      stone: 0,
      metal: 0,
      paper: 0
    }
  }
}];
var ZAI_QUESTIONS = [{
  id: "terrain",
  label: "Terrain",
  q: "Where do you ski most of the time?",
  opts: [{
    v: "piste",
    t: "Groomed piste"
  }, {
    v: "hard",
    t: "Hard slopes and ice"
  }, {
    v: "all",
    t: "On and off piste"
  }, {
    v: "deep",
    t: "Powder and couloirs"
  }]
}, {
  id: "level",
  label: "Level",
  q: "How would you describe your skiing?",
  opts: [{
    v: "begin",
    t: "Beginner, first own pair"
  }, {
    v: "inter",
    t: "Intermediate, gaining ground"
  }, {
    v: "adv",
    t: "Advanced, I commit"
  }, {
    v: "expert",
    t: "Expert, any day"
  }, {
    v: "racer",
    t: "Race-trained"
  }]
}, {
  id: "pace",
  label: "Pace",
  q: "How fast do you like to go?",
  opts: [{
    v: "measured",
    t: "Measured, about the line"
  }, {
    v: "fast",
    t: "Fast, on edge"
  }, {
    v: "flatout",
    t: "Flat out"
  }, {
    v: "varies",
    t: "Depends on the day"
  }]
}, {
  id: "feel",
  label: "Behaviour",
  q: "What should the ski do for you?",
  opts: [{
    v: "damp",
    t: "Smooth at speed"
  }, {
    v: "agile",
    t: "Short, quick turns"
  }, {
    v: "line",
    t: "Hold one line"
  }, {
    v: "float",
    t: "Float, go anywhere"
  }]
}, {
  id: "character",
  label: "Character",
  q: "And the ski itself — what should it be?",
  opts: [{
    v: "unique",
    t: "One of a kind"
  }, {
    v: "radical",
    t: "Radical, uncompromising"
  }, {
    v: "classic",
    t: "A lasting classic"
  }, {
    v: "honest",
    t: "Robust, unpretentious"
  }]
}, {
  id: "surface",
  label: "Surface",
  q: "Which surface belongs under your feet?",
  opts: [{
    v: "stone",
    t: "Natural stone"
  }, {
    v: "metal",
    t: "Titanal, glacier ice"
  }, {
    v: "wood",
    t: "Oak, the classic"
  }, {
    v: "rubber",
    t: "Rubber, quiet"
  }, {
    v: "paper",
    t: "Paper and titanal"
  }]
}];
function pickZaiSki(a) {
  var scored = ZAI_SKIS.map(s => {
    var score = 0;
    for (var q of ZAI_QUESTIONS) {
      var table = s.w[q.id];
      var v = a[q.id];
      if (table && v && table[v] != null) score += table[v];
    }
    return {
      s,
      score
    };
  });
  scored.sort((x, y) => y.score - x.score);
  return {
    pick: scored[0].s,
    runnerUp: scored[1] ? scored[1].s : null,
    max: scored[0].score
  };
}
function Quiz({
  eyebrow = "Matchmaker",
  title = null,
  intro = null
}) {
  var {
    useState
  } = React;
  var [step, setStep] = useState(0);
  var [answers, setAnswers] = useState({});
  var [result, setResult] = useState(null);
  var questions = ZAI_QUESTIONS;
  var next = v => {
    var q = questions[step];
    var na = {
      ...answers,
      [q.id]: v
    };
    setAnswers(na);
    if (step < questions.length - 1) setStep(step + 1);else finish(na);
  };
  var back = () => setStep(Math.max(0, step - 1));
  var reset = () => {
    setStep(0);
    setAnswers({});
    setResult(null);
  };
  var finish = a => {
    var {
      pick,
      runnerUp
    } = pickZaiSki(a);
    setStep(questions.length);
    var base = {
      ski: pick.name,
      spec: pick.spec,
      href: pick.href,
      price: pick.price,
      img: pick.img,
      poeticLine: pick.line,
      reason: pick.why,
      alt: runnerUp ? runnerUp.name : null
    };
    setResult(base);
  };
  var roman = ["I", "II", "III", "IV", "V", "VI"];
  var answeredText = qq => {
    var v = answers[qq.id];
    if (!v) return null;
    var o = qq.opts.find(x => x.v === v);
    return o ? o.t : null;
  };
  var cur = questions[step];
  return /*#__PURE__*/React.createElement("section", {
    className: "quizE quizE--enter",
    id: "quiz"
  }, /*#__PURE__*/React.createElement("div", {
    className: "quizE__bg",
    style: {
      backgroundImage: `url(${window.__resources && window.__resources.quizCorvatsch || "assets/quiz-corvatsch.jpg"})`
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "quizE__veil"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container quizE__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "quizE__left"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow quizE__eyebrow"
  }, eyebrow), /*#__PURE__*/React.createElement("h2", {
    className: "display quizE__title"
  }, title || /*#__PURE__*/React.createElement(React.Fragment, null, "Six questions. One pair.")), /*#__PURE__*/React.createElement("p", {
    className: "quizE__intro"
  }, intro || "Our atelier's bespoke fitting questionnaire — six questions, ninety seconds."), /*#__PURE__*/React.createElement("ol", {
    className: "quizE__index"
  }, questions.map((qq, i) => /*#__PURE__*/React.createElement("li", {
    key: qq.id,
    className: "quizE__ix" + (i === step && !result ? " is-current" : "") + (answers[qq.id] ? " is-done" : "")
  }, /*#__PURE__*/React.createElement("span", {
    className: "quizE__ix-n"
  }, roman[i]), /*#__PURE__*/React.createElement("span", {
    className: "quizE__ix-l"
  }, qq.label), /*#__PURE__*/React.createElement("span", {
    className: "quizE__ix-a"
  }, answeredText(qq)))))), /*#__PURE__*/React.createElement("div", {
    className: "quizE__right"
  }, step < questions.length && /*#__PURE__*/React.createElement("div", {
    className: "quizE__pane",
    key: step
  }, /*#__PURE__*/React.createElement("div", {
    className: "quizE__q-meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, roman[step], " \xB7 ", cur.label), step > 0 && /*#__PURE__*/React.createElement("button", {
    className: "quizE__back mono",
    onClick: back
  }, "\u2190 back")), /*#__PURE__*/React.createElement("h3", {
    className: "display quizE__q"
  }, cur.q), /*#__PURE__*/React.createElement("div", {
    className: "quizE__opts"
  }, cur.opts.map((o, i) => /*#__PURE__*/React.createElement("button", {
    key: o.v,
    className: "quizE__opt",
    onClick: () => next(o.v)
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono quizE__opt-k"
  }, String.fromCharCode(65 + i)), /*#__PURE__*/React.createElement("span", {
    className: "quizE__opt-t"
  }, o.t), /*#__PURE__*/React.createElement("span", {
    className: "quizE__opt-arrow"
  }, "\u2192"))))), result && /*#__PURE__*/React.createElement("div", {
    className: "quizE__pane quizE__result"
  }, /*#__PURE__*/React.createElement("img", {
    className: "quizE__result-img",
    src: result.img,
    alt: result.ski
  }), /*#__PURE__*/React.createElement("span", {
    className: "mono quizE__result-k"
  }, "\u2014 your ski"), /*#__PURE__*/React.createElement("h3", {
    className: "display quizE__result-ski"
  }, result.ski), /*#__PURE__*/React.createElement("p", {
    className: "editorial quizE__result-line"
  }, "\u201C", result.poeticLine, "\u201D"), /*#__PURE__*/React.createElement("div", {
    className: "mono quizE__result-spec"
  }, result.spec, " \xB7 CHF ", result.price.toLocaleString("de-CH").replace(/\./g, "'")), /*#__PURE__*/React.createElement("p", {
    className: "quizE__result-reason"
  }, result.reason), /*#__PURE__*/React.createElement("div", {
    className: "quizE__result-cta"
  }, /*#__PURE__*/React.createElement("a", {
    className: "quizE__link",
    href: result.href
  }, "See ", result.ski, " \u2192"), result.alt && /*#__PURE__*/React.createElement("span", {
    className: "mono quizE__result-alt"
  }, "runner-up \xB7 ", result.alt), /*#__PURE__*/React.createElement("button", {
    className: "quizE__retake mono",
    onClick: reset
  }, "re-take"))))));
}
Object.assign(window, {
  Quiz
});

;(function(){
var {
  useEffect,
  useRef,
  useState
} = React;
function Home() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "home"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "home"
  }), /*#__PURE__*/React.createElement(Hero, null), /*#__PURE__*/React.createElement(Collections, null), /*#__PURE__*/React.createElement(Experience, null), /*#__PURE__*/React.createElement(FeaturedSki, null), /*#__PURE__*/React.createElement(Philosophy, null), /*#__PURE__*/React.createElement(Journal, null), /*#__PURE__*/React.createElement(Social, null), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}

/* ================= HERO ================= */
function Hero() {
  var heroRef = useRef(null);
  var [scroll, setScroll] = useState(0);
  useEffect(() => {
    var onScroll = () => setScroll(window.scrollY);
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return /*#__PURE__*/React.createElement(HeroVideo, {
    scroll: scroll,
    heroRef: heroRef
  });
}
function HeroVideo({
  scroll,
  heroRef
}) {
  // Subtext is never wider than the headline's longest line
  var titleRef = useRef(null);
  var [titleW, setTitleW] = useState(null);
  useEffect(() => {
    var el = titleRef.current;
    if (!el) return;
    var measure = () => setTitleW(el.getBoundingClientRect().width);
    var ro = new ResizeObserver(measure);
    ro.observe(el);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
    return () => ro.disconnect();
  }, []);
  var p1 = scroll * 0.25;
  var p2 = scroll * 0.45;
  var p3 = scroll * 0.15;
  return /*#__PURE__*/React.createElement("section", {
    className: "hero hero--video",
    ref: heroRef
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero__bg",
    style: {
      transform: `translateY(${p1}px) scale(${1 + scroll * 0.0004})`
    }
  }, /*#__PURE__*/React.createElement("video", {
    ref: v => {
      if (v) {
        v.muted = true;
        v.play && v.play().catch(() => {});
      }
    },
    className: "alpine alpine--photo",
    src: "assets/hero.mp4",
    poster: window.__resources && window.__resources.heroImg || "assets/hero-alps.jpg",
    autoPlay: true,
    muted: true,
    loop: true,
    playsInline: true,
    preload: "auto",
    "aria-hidden": "true"
  })), /*#__PURE__*/React.createElement("div", {
    className: "hero__vignette"
  }), /*#__PURE__*/React.createElement("div", {
    className: "hero__content container"
  }, /*#__PURE__*/React.createElement("a", {
    href: "Home.html",
    className: "hero__logo",
    "aria-label": "zai"
  }, /*#__PURE__*/React.createElement("img", {
    src: window.__resources && window.__resources.logoStacked || "assets/zai-logo-stacked.svg",
    alt: "zai",
    className: "hero__logo-img"
  })), /*#__PURE__*/React.createElement("h1", {
    ref: titleRef,
    className: "display hero__title hero__title--fit",
    style: {
      transform: `translateY(${-p2 * 0.5}px)`
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "hero__line"
  }, "The world's"), /*#__PURE__*/React.createElement("span", {
    className: "hero__line"
  }, "finest ski,"), /*#__PURE__*/React.createElement("span", {
    className: "hero__line"
  }, "carved by hand"), /*#__PURE__*/React.createElement("span", {
    className: "hero__line"
  }, "in the Swiss Alps.")), /*#__PURE__*/React.createElement("div", {
    className: "hero__foot",
    style: {
      transform: `translateY(${-p3}px)`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "hero__lede"
  }, /*#__PURE__*/React.createElement("p", {
    style: titleW ? {
      maxWidth: titleW
    } : undefined
  }, "It\u2019s about living motion, experiencing freedom in movement, and being free to play in the snow like the jackdaws in the sky."), /*#__PURE__*/React.createElement("div", {
    className: "hero__btns",
    style: {
      display: "flex",
      gap: 12,
      marginTop: 56
    }
  }, /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--accent",
    href: "Shop.html"
  }, "Discover Collection \u2192")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn",
    href: "About.html",
    style: {
      color: "var(--ivory)",
      borderColor: "var(--ivory)"
    }
  }, "Explore zai")))))), /*#__PURE__*/React.createElement("div", {
    className: "hero__scroll mono",
    "aria-hidden": "true",
    style: {
      opacity: Math.max(0, 1 - scroll / 200)
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "hero__scroll-line"
  })));
}
/* Alpine — B&W with cold blue hue, dramatic & majestic */
function AlpinePainting() {
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 1600 900",
    preserveAspectRatio: "xMidYMid slice",
    className: "alpine"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "sky",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#0d1620"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.45",
    stopColor: "#1a2838"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#3a5066"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m1",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#10171f"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#1c2935"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m2",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#2a3a4a"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#3e5163"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m3",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#5a6f82"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#7b8c9d"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "snow",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#ecf1f6"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#c7d2dd"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "rockface",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#0e1620"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.5",
    stopColor: "#1b2630"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0e1620"
  })), /*#__PURE__*/React.createElement("radialGradient", {
    id: "moonglow",
    cx: "0.72",
    cy: "0.32",
    r: "0.4"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#9bb3c9",
    stopOpacity: "0.45"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#9bb3c9",
    stopOpacity: "0"
  })), /*#__PURE__*/React.createElement("filter", {
    id: "grain"
  }, /*#__PURE__*/React.createElement("feTurbulence", {
    type: "fractalNoise",
    baseFrequency: "0.9",
    numOctaves: "2",
    stitchTiles: "stitch"
  }), /*#__PURE__*/React.createElement("feColorMatrix", {
    values: "0 0 0 0 0.55  0 0 0 0 0.65  0 0 0 0 0.78  0 0 0 0.18 0"
  }))), /*#__PURE__*/React.createElement("rect", {
    width: "1600",
    height: "900",
    fill: "url(#sky)"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "1600",
    height: "900",
    fill: "url(#moonglow)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "1150",
    cy: "270",
    r: "50",
    fill: "#e6edf3",
    opacity: "0.92"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "1150",
    cy: "270",
    r: "130",
    fill: "#cbd5e0",
    opacity: "0.08"
  }), /*#__PURE__*/React.createElement("g", {
    fill: "#cbd5e0",
    opacity: "0.7"
  }, Array.from({
    length: 60
  }).map((_, i) => {
    var x = i * 137 % 1600;
    var y = i * 53 % 380;
    var r = i % 7 === 0 ? 1.6 : i % 3 === 0 ? 1 : 0.6;
    return /*#__PURE__*/React.createElement("circle", {
      key: i,
      cx: x,
      cy: y,
      r: r
    });
  })), /*#__PURE__*/React.createElement("path", {
    d: "M0 620 L120 560 L240 600 L380 500 L520 580 L680 460 L840 540 L1000 480 L1180 530 L1340 470 L1500 520 L1600 490 L1600 900 L0 900 Z",
    fill: "url(#m3)",
    opacity: "0.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M0 760 L140 580 L260 700 L420 460 L560 640 L740 420 L920 600 L1100 500 L1280 660 L1440 540 L1600 620 L1600 900 L0 900 Z",
    fill: "url(#m2)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M400 480 L420 460 L470 530 L420 545 Z M720 440 L740 420 L800 510 L740 525 Z M1080 520 L1100 500 L1160 580 L1100 595 Z M1420 560 L1440 540 L1480 600 L1440 615 Z",
    fill: "url(#snow)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M540 900 L540 780 L720 540 L820 320 L880 280 L940 340 L1020 540 L1180 760 L1180 900 Z",
    fill: "url(#m1)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M820 320 L880 280 L940 340 L900 360 L880 320 L860 360 Z",
    fill: "url(#snow)",
    opacity: "0.95"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M860 360 L880 320 L900 360 L890 460 L870 480 Z",
    fill: "url(#snow)",
    opacity: "0.5"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M820 420 L850 410 L860 470 L840 500 Z M920 410 L950 420 L940 480 L920 500 Z",
    fill: "url(#snow)",
    opacity: "0.35"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M760 600 L780 680 L770 750 M860 600 L865 720 M980 580 L995 700",
    stroke: "#0a1218",
    strokeWidth: "2",
    fill: "none",
    opacity: "0.6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M0 900 L0 800 L160 720 L320 820 L460 690 L600 800 L760 720 L900 820 L1080 730 L1240 820 L1400 740 L1600 800 L1600 900 Z",
    fill: "#0a1218"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "0",
    y: "640",
    width: "1600",
    height: "200",
    fill: "#5a6f82",
    opacity: "0.18"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "0",
    y: "700",
    width: "1600",
    height: "160",
    fill: "#3e5163",
    opacity: "0.22"
  }), /*#__PURE__*/React.createElement("rect", {
    width: "1600",
    height: "900",
    filter: "url(#grain)",
    opacity: "0.5"
  }));
}
function _AlpineOld() {
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 1600 900",
    preserveAspectRatio: "xMidYMid slice",
    className: "alpine"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "sky",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#1a2b4a"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.5",
    stopColor: "#2e4670"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#d4a574"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m1",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#0a0a0a"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#1f1f1f"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m2",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#262626"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#2e4670"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "m3",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#5b8fb9"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#8fb0c9"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "snow",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#f5f1e8"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#ece6d6"
  }))), /*#__PURE__*/React.createElement("rect", {
    width: "1600",
    height: "900",
    fill: "url(#sky)"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "1100",
    cy: "480",
    r: "90",
    fill: "#f5d9a8",
    opacity: "0.85"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "1100",
    cy: "480",
    r: "150",
    fill: "#f5d9a8",
    opacity: "0.18"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M0 700 L180 520 L320 620 L480 460 L640 580 L820 420 L1000 540 L1180 480 L1360 560 L1600 460 L1600 900 L0 900 Z",
    fill: "url(#m3)",
    opacity: "0.6"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M0 780 L160 580 L280 680 L440 500 L560 640 L720 460 L900 600 L1080 520 L1260 640 L1420 540 L1600 620 L1600 900 L0 900 Z",
    fill: "url(#m2)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M420 520 L440 500 L470 540 L440 550 Z M700 480 L720 460 L760 500 L720 510 Z M1060 540 L1080 520 L1120 560 L1080 570 Z M1400 560 L1420 540 L1450 580 L1420 585 Z",
    fill: "url(#snow)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M0 900 L0 740 L200 640 L380 760 L540 600 L720 720 L900 580 L1080 700 L1260 600 L1440 720 L1600 640 L1600 900 Z",
    fill: "url(#m1)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M520 620 L540 600 L580 640 L540 650 Z M880 600 L900 580 L940 620 L900 630 Z M1240 620 L1260 600 L1300 640 L1260 650 Z",
    fill: "url(#snow)",
    opacity: "0.85"
  }), /*#__PURE__*/React.createElement("g", {
    opacity: "0.9"
  }, Array.from({
    length: 26
  }).map((_, i) => {
    var x = i * 64 + (i % 2 ? 20 : 0);
    var y = 820 + i % 3 * 8;
    return /*#__PURE__*/React.createElement("polygon", {
      key: i,
      points: `${x},${y} ${x + 8},${y - 22} ${x + 16},${y}`,
      fill: "#0a0a0a"
    });
  })), /*#__PURE__*/React.createElement("g", {
    fill: "#0a0a0a",
    opacity: "0.6"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M820 340 q6 -6 12 0 q6 -6 12 0"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M870 310 q5 -5 10 0 q5 -5 10 0"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M920 360 q5 -5 10 0 q5 -5 10 0"
  })), /*#__PURE__*/React.createElement("rect", {
    width: "1600",
    height: "900",
    fill: "url(#m1)",
    opacity: "0"
  }));
}

/* ================= COLLECTIONS ================= */
function Collections() {
  var items = [{
    label: "01",
    id: "ski",
    title: "Ski",
    img: "Onza on glacier ridge",
    tone: "glacier",
    src: window.__resources && window.__resources.colSki || "assets/ski-stone-slate-binding.jpg"
  }, {
    label: "02",
    id: "apparel",
    title: "Apparel",
    img: "Ski jacket and pants",
    tone: "ivory",
    src: window.__resources && window.__resources.colApparel || "assets/apparel-cuff.jpg"
  }, {
    label: "03",
    id: "accessories",
    title: "Accessories",
    img: "Helmet and goggles",
    tone: "ochre",
    src: window.__resources && window.__resources.colAcc || "assets/accessories-helmet-goggles.jpg",
    filter: "brightness(0.88) contrast(0.95) saturate(0.78)"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section collections"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "collections__head"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display reveal",
    style: {
      fontSize: "var(--step-5)",
      maxWidth: "18ch",
      margin: "16px 0 0"
    }
  }, "Three collections", /*#__PURE__*/React.createElement("br", null), "One philosophy")), /*#__PURE__*/React.createElement("div", {
    className: "collections__grid"
  }, items.map((it, i) => /*#__PURE__*/React.createElement("a", {
    key: it.label,
    className: "col-card reveal",
    style: {
      transitionDelay: `${i * 80}ms`
    },
    href: `Shop.html#${it.id}`
  }, it.src ? /*#__PURE__*/React.createElement("div", {
    className: "col-card__img",
    style: {
      aspectRatio: "3/3.6"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: it.src,
    alt: it.img,
    style: it.filter ? {
      filter: it.filter
    } : undefined
  })) : /*#__PURE__*/React.createElement(Placeholder, {
    label: it.img,
    ratio: "3/4",
    tone: it.tone
  }), /*#__PURE__*/React.createElement("div", {
    className: "col-card__over"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "display col-card__title"
  }, it.title), /*#__PURE__*/React.createElement("span", {
    className: "col-card__cta mono"
  }, "Explore \u2192")))))));
}

/* ================= PHILOSOPHY (scroll-driven sticky carousel) ================= */
function Philosophy() {
  var pillars = [{
    n: "01",
    title: "Innovation & Design",
    body: "Our visionary approach to product development is unparalleled. By pioneering new construction methods and combining traditional skills with cutting-edge technology, we redefine the limits of ski design.",
    img: window.__resources && window.__resources.philoMaterials || "assets/philo-materials.jpg",
    alt: "zai development bench — a ski core clamped for shaping"
  }, {
    n: "02",
    title: "Materials & Quality",
    body: "We use the finest natural and high-tech materials in innovative ways. Wood, stone, natural rubber and unique carbons are selected for durability and performance. A simple, functional, long-lasting aesthetic is created.",
    img: window.__resources && window.__resources.philoStone || "assets/philo-materials-stone.jpg",
    alt: "Two stone skis resting on cut granite blocks"
  }, {
    n: "03",
    title: "Performance & Movement",
    body: "We put movement at the heart of our innovations. The goal is always to optimize the energy flow and to create a symbiosis of people, movement, and external conditions. Our skis allow skiers to follow their own line on the mountain.",
    img: window.__resources && window.__resources.philoBg || "assets/philosophy-defender.jpg",
    alt: "zai skis lined up against a Defender at the trailhead"
  }];
  var wrapRef = React.useRef(null);
  var [idx, setIdx] = React.useState(0);
  var [prog, setProg] = React.useState(0);
  React.useEffect(() => {
    var raf,
      cur = -1;
    var navH = () => {
      var n = document.querySelector(".nav");
      return n ? n.offsetHeight : 58;
    };
    var tick = () => {
      var el = wrapRef.current;
      if (el) {
        var nh = navH();
        var pane = el.querySelector(".philo");
        var paneH = pane ? pane.offsetHeight : window.innerHeight - nh;
        var r = el.getBoundingClientRect();
        var y = -r.top;
        var y0 = paneH - window.innerHeight;
        var y1 = r.height - paneH - nh;
        var p = y1 > y0 ? Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) : 0;
        setProg(p);
        var i = Math.min(pillars.length - 1, Math.floor(p * pillars.length * 0.999));
        if (i !== cur) {
          cur = i;
          setIdx(i);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  var jumpTo = i => {
    var el = wrapRef.current;
    if (!el) return;
    var n = document.querySelector(".nav");
    var nh = n ? n.offsetHeight : 58;
    var pane = el.querySelector(".philo");
    var paneH = pane ? pane.offsetHeight : window.innerHeight - nh;
    var y0 = paneH - window.innerHeight;
    var y1 = el.offsetHeight - paneH - nh;
    var y = el.offsetTop + y0 + (y1 - y0) * ((i + 0.5) / pillars.length);
    window.scrollTo({
      top: y,
      behavior: "smooth"
    });
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "philo-wrap",
    ref: wrapRef
  }, /*#__PURE__*/React.createElement("section", {
    className: "section section--dark philo"
  }, pillars.map((p, i) => /*#__PURE__*/React.createElement("img", {
    key: p.n,
    src: p.img,
    alt: "",
    "aria-hidden": "true",
    className: "philo__bg" + (i === idx ? " is-active" : "")
  })), /*#__PURE__*/React.createElement("div", {
    className: "container philo__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "philo__top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "philo__head"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display philo__title"
  }, "Reduction to the essential,", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
    className: "philo__title-l2"
  }, "in pursuit of natural balance.")), /*#__PURE__*/React.createElement("p", {
    className: "philo__lede"
  }, "We consistently go our own way in design, materials, and construction. We design skis for you to find your own line on the mountain."), /*#__PURE__*/React.createElement("p", {
    className: "mono philo__facts"
  }, "Founded in Disentis 2003", /*#__PURE__*/React.createElement("br", null), "First stone ski in the world 2007", /*#__PURE__*/React.createElement("br", null), "Official ski of the FIS Alpine World Championships 2011")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn philo__more",
    href: "About.html"
  }, "more about zai \u2192"))), /*#__PURE__*/React.createElement("div", {
    className: "philo__steps"
  }, pillars.map((p, i) => /*#__PURE__*/React.createElement("button", {
    key: p.n,
    type: "button",
    className: "philo__step" + (i === idx ? " is-active" : ""),
    onClick: () => jumpTo(i)
  }, /*#__PURE__*/React.createElement("span", {
    className: "philo__step-bar"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      transform: `scaleX(${i === idx ? Math.max(0.06, prog * pillars.length - i) : i < idx ? 1 : 0})`
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "mono philo__step-n"
  }, p.n), /*#__PURE__*/React.createElement("span", {
    className: "editorial philo__step-title"
  }, p.title), /*#__PURE__*/React.createElement("span", {
    className: "philo__step-body"
  }, p.body)))))));
}

/* ================= LATEST ARRIVALS (3-up compact) ================= */
function FeaturedSki() {
  // Phones: the grid becomes a swipeable carousel; dots follow the card in view
  var trackRef = useRef(null);
  var [slide, setSlide] = useState(0);
  var onTrackScroll = () => {
    var t = trackRef.current;
    if (!t || !t.children.length) return;
    var w = t.children[0].getBoundingClientRect().width + 14;
    setSlide(Math.max(0, Math.min(t.children.length - 1, Math.round(t.scrollLeft / w))));
  };
  var arrivals = [{
    id: "titan",
    title: "zai Titan",
    desc: "The glacier in the ski – developed for agility and lightning-fast response.",
    img: window.__resources && window.__resources.skiTitan || "assets/ski-titan.png",
    href: "Product.html",
    tint: "var(--glacier)"
  }, {
    id: "stone-black-marble",
    title: "zai Stone Black Marble",
    desc: "The latest member of the zai Stone ski family – a unique, natural character.",
    img: window.__resources && window.__resources.skiStoneBlackMarble || "assets/ski-stone-black-marble.png",
    href: "Shop.html",
    tint: "var(--ink)"
  }, {
    id: "summit",
    title: "zai Summit",
    desc: "Beyond the piste. An allmountain ski for all types of terrain and snow.",
    img: window.__resources && window.__resources.skiSummit || "assets/ski-summit.png",
    href: "Shop.html",
    tint: "var(--ochre)"
  }, {
    id: "moncler-zai",
    title: "The Moncler Zai",
    desc: "Couture collaboration. Moncler design meets zai's stone-ski craftsmanship.",
    img: window.__resources && window.__resources.skiMoncler || "assets/ski-moncler-zai.png",
    href: "Shop.html",
    tint: "var(--rust)"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section arrivals"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "arrivals__head reveal"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display arrivals__title"
  }, "Latest arrivals of the season")), /*#__PURE__*/React.createElement("div", {
    className: "arrivals__grid",
    ref: trackRef,
    onScroll: onTrackScroll
  }, arrivals.map((a, i) => /*#__PURE__*/React.createElement("a", {
    key: a.id,
    href: a.href,
    className: "arrival reveal",
    style: {
      transitionDelay: `${i * 80}ms`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "arrival__visual",
    style: {
      "--tint": a.tint
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: a.img,
    alt: a.title,
    className: "arrival__ski"
  })), /*#__PURE__*/React.createElement("div", {
    className: "arrival__meta"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "display arrival__name"
  }, a.title), /*#__PURE__*/React.createElement("p", {
    className: "arrival__desc"
  }, a.desc), /*#__PURE__*/React.createElement("span", {
    className: "mono arrival__cta"
  }, "Discover \u2192"))))), /*#__PURE__*/React.createElement("div", {
    className: "arrivals__dots",
    "aria-hidden": "true"
  }, arrivals.map((a, i) => /*#__PURE__*/React.createElement("span", {
    key: a.id,
    className: i === slide ? "is-on" : ""
  })))));
}
function SkiPair() {
  return /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 400 700",
    className: "skipair",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("linearGradient", {
    id: "skitop",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#0a0a0a"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "0.5",
    stopColor: "#1f1f1f"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#0a0a0a"
  })), /*#__PURE__*/React.createElement("linearGradient", {
    id: "skiedge",
    x1: "0",
    y1: "0",
    x2: "1",
    y2: "0"
  }, /*#__PURE__*/React.createElement("stop", {
    offset: "0",
    stopColor: "#b8864f"
  }), /*#__PURE__*/React.createElement("stop", {
    offset: "1",
    stopColor: "#d4a574"
  }))), /*#__PURE__*/React.createElement("g", {
    transform: "translate(100 0)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 Q 80 620 65 670 L 25 670 Q 10 620 5 400 Z",
    fill: "url(#skitop)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 L 78 400 L 72 30 Q 65 10 55 10 L 35 10 Q 25 10 18 30 L 12 400 L 5 400 Z",
    fill: "url(#skiedge)"
  }), /*#__PURE__*/React.createElement("text", {
    x: "45",
    y: "180",
    textAnchor: "middle",
    fontFamily: "var(--ff-display)",
    fontSize: "18",
    fill: "#d4a574"
  }, "zai"), /*#__PURE__*/React.createElement("text", {
    x: "45",
    y: "220",
    textAnchor: "middle",
    fontFamily: "var(--ff-mono)",
    fontSize: "8",
    fill: "rgba(245,241,232,0.62)",
    letterSpacing: "2"
  }, "TITAN III"), /*#__PURE__*/React.createElement("rect", {
    x: "30",
    y: "320",
    width: "30",
    height: "60",
    fill: "#d4a574"
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "45",
    cy: "350",
    r: "4",
    fill: "#0a0a0a"
  })), /*#__PURE__*/React.createElement("g", {
    transform: "translate(220 20)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 Q 80 620 65 670 L 25 670 Q 10 620 5 400 Z",
    fill: "url(#skitop)",
    opacity: "0.92"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M 10 30 Q 20 0 35 0 L 55 0 Q 70 0 80 30 L 85 400 L 78 400 L 72 30 Q 65 10 55 10 L 35 10 Q 25 10 18 30 L 12 400 L 5 400 Z",
    fill: "url(#skiedge)"
  }), /*#__PURE__*/React.createElement("text", {
    x: "45",
    y: "180",
    textAnchor: "middle",
    fontFamily: "var(--ff-display)",
    fontSize: "18",
    fill: "#d4a574"
  }, "zai"), /*#__PURE__*/React.createElement("text", {
    x: "45",
    y: "220",
    textAnchor: "middle",
    fontFamily: "var(--ff-mono)",
    fontSize: "8",
    fill: "rgba(245,241,232,0.62)",
    letterSpacing: "2"
  }, "TITAN III")));
}

/* ================= STATS ================= */
/* ================= JOURNAL ================= */
function Journal() {
  // Phones: the cards become a swipeable carousel; dots follow the card in view
  var jTrackRef = useRef(null);
  var [jSlide, setJSlide] = useState(0);
  var onJScroll = () => {
    var t = jTrackRef.current;
    if (!t || !t.children.length) return;
    var w = t.children[0].getBoundingClientRect().width + 14;
    setJSlide(Math.max(0, Math.min(t.children.length - 1, Math.round(t.scrollLeft / w))));
  };
  var stories = [{
    cat: "Insights",
    date: "NOV 20, 2025",
    title: "Three questions for Christian Seiler",
    img: "Christian Seiler and Benedikt in the zai LAB",
    tone: "ivory",
    src: window.__resources && window.__resources.journalSeiler || "assets/seiler-benedikt-lab.jpg"
  }, {
    cat: "Research",
    date: "OCT 03, 2025",
    title: "The natural power of wool",
    img: "zai wool collection on the mountain",
    tone: "glacier",
    src: "assets/journal-wool-group.jpg"
  }, {
    cat: "Anniversary",
    date: "AUG 12, 2025",
    title: "zai — a pioneer for 20 years",
    img: "Two skis in the atelier press",
    tone: "ochre",
    src: "assets/journal-20-years.jpg"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section journal"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "journal__head"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display reveal",
    style: {
      fontSize: "var(--step-4)",
      marginTop: 12
    }
  }, "Stories from the atelier"), /*#__PURE__*/React.createElement("a", {
    href: "Story.html",
    className: "mono journal__all"
  }, "All stories \u2192")), /*#__PURE__*/React.createElement("div", {
    className: "journal__grid",
    ref: jTrackRef,
    onScroll: onJScroll
  }, stories.map((s, i) => /*#__PURE__*/React.createElement("a", {
    key: i,
    className: "j-card reveal",
    style: {
      transitionDelay: `${i * 80}ms`
    },
    href: "Story.html"
  }, s.src ? /*#__PURE__*/React.createElement("div", {
    className: "j-card__img",
    style: {
      aspectRatio: "4/3.1"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: s.src,
    alt: s.img
  })) : /*#__PURE__*/React.createElement(Placeholder, {
    label: s.img,
    ratio: "4/4.2",
    tone: s.tone
  }), /*#__PURE__*/React.createElement("div", {
    className: "j-card__body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono j-card__meta"
  }, /*#__PURE__*/React.createElement("span", null, s.cat), /*#__PURE__*/React.createElement("span", null, s.date)), /*#__PURE__*/React.createElement("h3", {
    className: "editorial j-card__title"
  }, s.title), /*#__PURE__*/React.createElement("span", {
    className: "mono j-card__cta"
  }, "Read \u2192"))))), /*#__PURE__*/React.createElement("div", {
    className: "journal__dots",
    "aria-hidden": "true"
  }, stories.map((st, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    className: i === jSlide ? "is-on" : ""
  })))));
}

/* ================= EXPERIENCE CTA ================= */
function Experience() {
  var next = window.zaiNextEvent();
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark exp"
  }, /*#__PURE__*/React.createElement("img", {
    src: window.__resources && window.__resources.expBg || "assets/exp-carve.jpg",
    alt: "",
    "aria-hidden": "true",
    className: "exp__bg"
  }), /*#__PURE__*/React.createElement("div", {
    className: "exp__veil"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container exp__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "exp__left reveal"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display",
    style: {
      fontSize: "var(--step-5)",
      marginTop: 16,
      maxWidth: "14ch"
    }
  }, "Try a pair on the mountain"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: "var(--step-1)",
      marginTop: 24,
      maxWidth: "42ch"
    }
  }, "Join us at a zai ski events to test our ski collection or come and visit us in our lab to experience the zai spirit."), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 32,
      display: "flex",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid",
    href: "Events.html",
    style: {
      background: "#7D1E2C",
      color: "var(--ivory)",
      borderColor: "#7D1E2C"
    }
  }, "See events \u2192")))), /*#__PURE__*/React.createElement("div", {
    className: "exp__right reveal"
  }, /*#__PURE__*/React.createElement("div", {
    className: "exp__card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      marginBottom: 12,
      opacity: 0.7
    }
  }, "Next event"), /*#__PURE__*/React.createElement("div", {
    className: "mono",
    style: {
      color: "var(--ivory)",
      letterSpacing: "0.12em"
    }
  }, next.short), /*#__PURE__*/React.createElement("div", {
    className: "display",
    style: {
      fontSize: "var(--step-2)",
      color: "var(--ivory)",
      marginTop: 8,
      lineHeight: 1.15
    }
  }, next.title), /*#__PURE__*/React.createElement("div", {
    className: "editorial",
    style: {
      fontSize: "var(--step-0)",
      margin: "8px 0 20px",
      color: "#ffffff"
    }
  }, next.venue || next.place), next.body && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: "0.92rem",
      lineHeight: 1.65,
      color: "rgba(245,241,232,0.85)",
      margin: 0
    }
  }, next.body), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn",
    href: `Events.html#event-${next.id}`,
    style: {
      marginTop: 24,
      background: "#7D1E2C",
      color: "var(--ivory)",
      borderColor: "#7D1E2C",
      width: "100%",
      justifyContent: "center"
    }
  }, "Register for event \u2192"))))));
}

/* ================= INSTAGRAM (same as About) ================= */
function Social() {
  var shots = [{
    src: "assets/journal-wool-group.jpg",
    alt: "Skiers resting on rocks with zai skis",
    span: "tall"
  }, {
    src: "assets/philo-innovation.jpg",
    alt: "Slate elements laid out on a workbench"
  }, {
    src: "assets/quiz-corvatsch.jpg",
    alt: "Ski tourers on the Corvatsch ridge"
  }, {
    src: "assets/ski-stone-slate-binding.jpg",
    alt: "Stone Slate binding detail",
    span: "tall"
  }, {
    src: "assets/journal-marble-2.jpg",
    alt: "Marble ski surface"
  }, {
    src: "assets/event-corvatsch-carve.jpg",
    alt: "A skier carving through deep snow"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section social"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "social__head reveal"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "mono social__eyebrow"
  }, "Instagram \xB7 @zaiski"), /*#__PURE__*/React.createElement("h2", {
    className: "display social__title"
  }, "Follow us on Instagram")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid social__cta",
    href: "https://www.instagram.com/zaiski",
    target: "_blank",
    rel: "noreferrer"
  }, "Follow zai \u2192"))), /*#__PURE__*/React.createElement("div", {
    className: "social__grid"
  }, shots.map((s, i) => /*#__PURE__*/React.createElement("a", {
    key: i,
    className: "social__cell reveal" + (s.span === "tall" ? " social__cell--tall" : ""),
    style: {
      transitionDelay: `${i * 50}ms`
    },
    href: "https://www.instagram.com/zaiski",
    target: "_blank",
    rel: "noreferrer"
  }, /*#__PURE__*/React.createElement("img", {
    src: s.src,
    alt: s.alt,
    loading: "lazy"
  }))))));
}
Object.assign(window, {
  Home
});
})();

;(function(){
var {
  useEffect,
  useRef,
  useState,
  useMemo
} = React;
function ShopPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  var [family, setFamily] = useState("all");
  var [sort, setSort] = useState("featured");
  var [active, setActive] = useState("ski");
  var [scrolled, setScrolled] = useState(false);
  var [navH, setNavH] = useState(66);
  useEffect(() => {
    var ids = ["ski", "apparel", "accessories", "skiservice", "quiz"];
    var onScroll = () => {
      var y = window.scrollY + window.innerHeight * 0.35;
      var cur = "ski";
      for (var id of ids) {
        var el = document.getElementById(id);
        if (el && el.offsetTop <= y) cur = id;
      }
      setActive(cur);
      setScrolled(window.scrollY > 40);
      var nav = document.querySelector(".nav");
      if (nav) setNavH(nav.offsetHeight);
    };
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Deep links from other pages (e.g. Shop.html#apparel): land on that section once the page has laid out
  useEffect(() => {
    var ok = ["ski", "apparel", "accessories", "skiservice", "quiz"];
    var cur = () => {
      var id = (window.location.hash || "").slice(1);
      return ok.includes(id) ? id : null;
    };
    var go = () => {
      var id = cur();
      if (id) quickScrollTo(id, "auto");
    };
    var onHash = () => {
      var id = cur();
      if (id) quickScrollTo(id);
    };
    var t1 = setTimeout(go, 80);
    var t2 = setTimeout(go, 700);
    window.addEventListener("load", go);
    window.addEventListener("hashchange", onHash);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("load", go);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: "shop"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "ski"
  }), /*#__PURE__*/React.createElement(ShopHero, {
    scrolled: scrolled
  }), /*#__PURE__*/React.createElement(QuickBar, {
    active: active,
    visible: scrolled,
    top: navH
  }), /*#__PURE__*/React.createElement("section", {
    id: "ski",
    className: "cat-section"
  }, /*#__PURE__*/React.createElement(FilteredSection, {
    kind: "ski",
    items: SKIS,
    sort: sort,
    title: "Ski",
    lede: "zai skis embrace piste, powder, and all-mountain ability. Together they embody the purest expression of the zai philosophy: quality, innovation, and performance. Combining natural and high-tech materials such as wood, stone, natural rubber, and unique carbons with visionary approaches and pioneering technology is the foundation for following your own line on the mountain."
  }), /*#__PURE__*/React.createElement("div", {
    className: "soon-band"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "soon-band__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "New skis 2026/27"), /*#__PURE__*/React.createElement("p", {
    className: "mono soon-band__note"
  }, "from mid October"))), /*#__PURE__*/React.createElement(ProductGrid, {
    items: SKIS_SOON,
    sort: "none"
  }))), /*#__PURE__*/React.createElement("section", {
    id: "apparel",
    className: "cat-section"
  }, /*#__PURE__*/React.createElement(FilteredSection, {
    kind: "apparel",
    items: APPAREL,
    sort: sort,
    title: "Apparel",
    lede: "With Polychromlab in Serfaus and Loro Piana in Italy. Outer, mid and base layers in wool, silk and cashmere \u2014 built for the mountain, made to last."
  }), /*#__PURE__*/React.createElement("div", {
    className: "soon-band"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "soon-band__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "New clothing 2026/27"), /*#__PURE__*/React.createElement("p", {
    className: "mono soon-band__note"
  }, "from mid October"))), /*#__PURE__*/React.createElement(ProductGrid, {
    items: APPAREL_SOON,
    sort: "none"
  }))), /*#__PURE__*/React.createElement("section", {
    id: "accessories",
    className: "cat-section"
  }, /*#__PURE__*/React.createElement(FilteredSection, {
    kind: "acc",
    items: ACCESSORIES,
    sort: sort,
    title: "Accessories",
    lede: "Helmet with KASK, goggles with KOO, zai carbon poles, the Corvatsch beanie, and the Engadine lip-balm tin. Built to last as long as the skis."
  }), /*#__PURE__*/React.createElement("div", {
    className: "soon-band"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "soon-band__head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "New accessories 2026/27"), /*#__PURE__*/React.createElement("p", {
    className: "mono soon-band__note"
  }, "from mid October"))), /*#__PURE__*/React.createElement(ProductGrid, {
    items: ACCESSORIES_SOON,
    sort: "none"
  }))), /*#__PURE__*/React.createElement(SkiService, null), /*#__PURE__*/React.createElement(Quiz, {
    eyebrow: "Matchmaker",
    title: "Find the ski that is yours.",
    intro: "Tell us how you ski and we'll tell you which zai belongs under your feet. Six questions, and every answer is weighed against the whole collection."
  }), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null), /*#__PURE__*/React.createElement(MatchmakerPop, null));
}
function ShopHero({
  scrolled
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero",
    style: {
      "--ctex-bg": "url('assets/ski-stone-slate-binding.jpg')",
      "--ctex-pos": "center 40%",
      "--ctex-size": "130%"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__bg",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "Collection \xB7 MMXXVI"), /*#__PURE__*/React.createElement("span", {
    className: `ctex-hero__jumps${scrolled ? " is-away" : ""}`
  }, /*#__PURE__*/React.createElement("a", {
    href: "#ski",
    onClick: e => {
      e.preventDefault();
      document.getElementById("ski")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }, "Ski"), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, " \xB7 "), /*#__PURE__*/React.createElement("a", {
    href: "#apparel",
    onClick: e => {
      e.preventDefault();
      document.getElementById("apparel")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }, "Apparel"), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, " \xB7 "), /*#__PURE__*/React.createElement("a", {
    href: "#accessories",
    onClick: e => {
      e.preventDefault();
      document.getElementById("accessories")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }, "Accessories"))), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "zai collection"), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 go beyond the mountains, head-to-toe in zai")))));
}

// Further down the page: shown at the right end of the bar
var QUICK_EXTRAS = [{
  id: "skiservice",
  label: "Ski service"
}, {
  id: "quiz",
  label: "Ski matchmaker"
}];
var QUICK_ITEMS = [{
  id: "ski",
  label: "Ski"
}, {
  id: "apparel",
  label: "Apparel"
}, {
  id: "accessories",
  label: "Accessories"
}];

// Scroll to a section, clearing the fixed nav and the jump bar under it
function quickScrollTo(id, behavior = "smooth") {
  var el = document.getElementById(id);
  if (!el) return;
  var nav = document.querySelector(".nav");
  var bar = document.querySelector(".quickbar");
  var barH = bar ? bar.offsetHeight : 0;
  var offset = (nav ? nav.offsetHeight : 66) + barH + 4;
  window.scrollTo({
    top: el.offsetTop - offset,
    behavior
  });
}

// Slim jump bar docked under the main nav
function QuickBar({
  active,
  visible,
  top
}) {
  return /*#__PURE__*/React.createElement("nav", {
    className: `quickbar${visible ? " is-visible" : ""}`,
    style: {
      top
    },
    "aria-label": "Section navigation",
    "aria-hidden": !visible
  }, /*#__PURE__*/React.createElement("div", {
    className: "container quickbar__inner"
  }, QUICK_ITEMS.map(it => /*#__PURE__*/React.createElement("button", {
    key: it.id,
    className: `mono quickbar__btn${active === it.id ? " is-on" : ""}`,
    tabIndex: visible ? 0 : -1,
    onClick: () => quickScrollTo(it.id)
  }, it.label)), /*#__PURE__*/React.createElement("span", {
    className: "quickbar__extra"
  }, QUICK_EXTRAS.map(it => /*#__PURE__*/React.createElement("button", {
    key: it.id,
    className: `mono quickbar__btn${active === it.id ? " is-on" : ""}`,
    tabIndex: visible ? 0 : -1,
    onClick: () => quickScrollTo(it.id)
  }, it.label)))));
}

// Ski service — reached from the footer (Shop.html#skiservice)
function SkiService() {
  return /*#__PURE__*/React.createElement("section", {
    id: "skiservice",
    className: "section skiservice"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container skiservice__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "skiservice__text reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "skiservice__rule",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("h2", {
    className: "display skiservice__title"
  }, "Care and love for your ski"), /*#__PURE__*/React.createElement("p", null, "Yes, even though our skis are consumer products, we intend to manufacture them to last a lifetime. zai ski service means that we take care of your ski with heart and hand."), /*#__PURE__*/React.createElement("p", null, "Even if last winter didn\u2019t demand that much from your ski, surfaces still need care and attention. We understand service in every aspect as caring for something dear to us, a complete upgrade. We look after your base, structure, edges and surface. And now, we can even touch up acetate. Rubber and wood have always been our thing."), /*#__PURE__*/React.createElement("p", null, "With the latest Montana machine, we can tame your ski or convert it to a racing machine. You tell us what you want."), /*#__PURE__*/React.createElement("a", {
    className: "btn btn--accent skiservice__cta",
    href: "mailto:info@zai.ch?subject=Ski%20service"
  }, "Contact us for details")), /*#__PURE__*/React.createElement("div", {
    className: "skiservice__media reveal"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/skiservice.jpg",
    alt: "Hands tuning the edge of a zai ski at the workbench",
    className: "skiservice__img"
  }))));
}

// Pop-up shown on arrival, inviting visitors to the Ski matchmaker
function MatchmakerPop() {
  var [show, setShow] = useState(false);
  var [gone, setGone] = useState(false);
  useEffect(() => {
    var t = setTimeout(() => setShow(true), 1200);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  var close = () => {
    setShow(false);
    setTimeout(() => setGone(true), 350);
  };
  return /*#__PURE__*/React.createElement("div", {
    className: `mm-pop${show ? " is-on" : ""}`,
    role: "dialog",
    "aria-label": "Ski matchmaker"
  }, /*#__PURE__*/React.createElement("button", {
    className: "mm-pop__x",
    "aria-label": "Close",
    onClick: close
  }, "\xD7"), /*#__PURE__*/React.createElement("p", {
    className: "mm-pop__text"
  }, "Would you like to find the ski that is best for you?"), /*#__PURE__*/React.createElement("a", {
    href: "#quiz",
    className: "mm-pop__btn",
    onClick: e => {
      e.preventDefault();
      close();
      quickScrollTo("quiz");
    }
  }, "Take the ski matchmaker \u2192"));
}

// ---------- Per-section filters ----------
var ID = (...ids) => p => ids.includes(p.id);
var FILTERS = {
  ski: [{
    k: "Terrain",
    opts: [{
      id: "piste",
      label: "Piste",
      test: p => /piste|carve/.test(p.terrain) && !/all-mountain/.test(p.terrain)
    }, {
      id: "all",
      label: "All-mountain",
      test: p => /all-mountain/.test(p.terrain)
    }, {
      id: "off",
      label: "Off-piste",
      test: p => /off-piste/.test(p.terrain)
    }]
  }, {
    k: "Surface",
    opts: [{
      id: "stone",
      label: "Stone",
      test: p => p.family === "onza" || p.family === "stone"
    }, {
      id: "wood",
      label: "Wood",
      test: p => p.family === "wood"
    }, {
      id: "titanal",
      label: "Titanal",
      test: ID("blade", "titan")
    }, {
      id: "rubber",
      label: "Rubber",
      test: p => p.family === "summit" || p.family === "disruptor"
    }]
  }, {
    k: "Collab",
    opts: [{
      id: "blossom",
      label: "Blossom",
      test: p => p.family === "disruptor"
    }]
  }, {
    k: "Season",
    opts: [{
      id: "new",
      label: "New",
      test: p => !!p.new
    }]
  }],
  apparel: [{
    k: "Layer",
    opts: [{
      id: "outer",
      label: "Outer",
      test: p => p.family === "outer"
    }, {
      id: "mid",
      label: "Mid",
      test: p => p.family === "mid"
    }, {
      id: "base",
      label: "Base",
      test: p => p.family === "base"
    }, {
      id: "casual",
      label: "Casual",
      test: p => p.family === "casual"
    }]
  }, {
    k: "For",
    opts: [{
      id: "men",
      label: "Men",
      test: p => /\bmen\b/i.test(p.terrain)
    }, {
      id: "women",
      label: "Women",
      test: p => /women/i.test(p.terrain)
    }]
  }, {
    k: "Collab",
    opts: [{
      id: "loro",
      label: "Loro Piana",
      test: p => /Loro Piana/.test(p.kicker)
    }, {
      id: "zimmerli",
      label: "Zimmerli",
      test: p => /Zimmerli/.test(p.name)
    }]
  }, {
    k: "Season",
    opts: [{
      id: "new",
      label: "New",
      test: p => !!p.new
    }]
  }],
  acc: [{
    k: "Type",
    opts: [{
      id: "helmet",
      label: "Helmet",
      test: ID("helmet")
    }, {
      id: "goggles",
      label: "Goggles",
      test: ID("goggles")
    }, {
      id: "poles",
      label: "Poles",
      test: p => p.family === "tools"
    }, {
      id: "other",
      label: "Other",
      test: ID("beanie", "lip-balm")
    }]
  }, {
    k: "Collab",
    opts: [{
      id: "kask",
      label: "KASK",
      test: p => /KASK/.test(p.name)
    }, {
      id: "koo",
      label: "KOO",
      test: p => /KOO/.test(p.name)
    }]
  }, {
    k: "Season",
    opts: [{
      id: "new",
      label: "New",
      test: p => !!p.new
    }]
  }]
};
function FilteredSection({
  kind,
  items,
  title,
  lede
}) {
  var groups = FILTERS[kind];
  var [open, setOpen] = useState(false);
  var [sel, setSel] = useState({}); // { groupKey: [optId, ...] }
  var [order, setOrder] = useState("featured");
  var toggle = (g, id) => setSel(s => {
    var cur = s[g] || [];
    return {
      ...s,
      [g]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
    };
  });
  var active = Object.values(sel).reduce((n, a) => n + a.length, 0);
  var clear = () => {
    setSel({});
    setOrder("featured");
  };
  // OR inside a group, AND across groups
  var list = useMemo(() => {
    var l = items.filter(p => groups.every(g => {
      var on = sel[g.k] || [];
      return !on.length || g.opts.some(o => on.includes(o.id) && o.test(p));
    }));
    if (order === "asc") l = [...l].sort((a, b) => a.price - b.price);
    if (order === "desc") l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [items, sel, order]);
  var filterUI = /*#__PURE__*/React.createElement("div", {
    className: `pf${open ? " is-open" : ""}`,
    "aria-hidden": !open
  }, /*#__PURE__*/React.createElement("div", {
    className: "pf__inner"
  }, groups.map(g => /*#__PURE__*/React.createElement("div", {
    key: g.k,
    className: "pf__group"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono pf__k"
  }, g.k), /*#__PURE__*/React.createElement("div", {
    className: "pf__chips"
  }, g.opts.map(o => {
    var on = (sel[g.k] || []).includes(o.id);
    return /*#__PURE__*/React.createElement("button", {
      key: o.id,
      type: "button",
      tabIndex: open ? 0 : -1,
      className: `pf__chip${on ? " is-on" : ""}`,
      onClick: () => toggle(g.k, o.id)
    }, o.label);
  })))), /*#__PURE__*/React.createElement("div", {
    className: "pf__group"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono pf__k"
  }, "Sort"), /*#__PURE__*/React.createElement("div", {
    className: "pf__chips"
  }, [["featured", "Featured"], ["asc", "Price ↑"], ["desc", "Price ↓"]].map(([id, label]) => /*#__PURE__*/React.createElement("button", {
    key: id,
    type: "button",
    tabIndex: open ? 0 : -1,
    className: `pf__chip${order === id ? " is-on" : ""}`,
    onClick: () => setOrder(id)
  }, label)))), (active > 0 || order !== "featured") && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "mono pf__clear",
    onClick: clear
  }, "Clear all")));
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SectionHeader, {
    title: title,
    lede: lede,
    count: list.length,
    filterBtn: /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: `mono pf__toggle${open ? " is-open" : ""}`,
      onClick: () => setOpen(o => !o),
      "aria-expanded": open
    }, "Filter", active ? ` (${active})` : "", " ", /*#__PURE__*/React.createElement("span", {
      className: "pf__plus",
      "aria-hidden": "true"
    }, "+")),
    filterUI: filterUI
  }), list.length ? /*#__PURE__*/React.createElement(ProductGrid, {
    items: list,
    sort: "none"
  }) : /*#__PURE__*/React.createElement("div", {
    className: "container pf__none"
  }, /*#__PURE__*/React.createElement("p", null, "No models match these filters."), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "mono pf__clear",
    onClick: clear
  }, "Clear all")));
}
function SectionHeader({
  n,
  eyebrow,
  title,
  lede,
  count,
  filterBtn,
  filterUI
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "cat-head"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container cat-head__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cat-head__center"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display cat-head__title"
  }, title), /*#__PURE__*/React.createElement("p", {
    className: "cat-head__lede"
  }, lede)), /*#__PURE__*/React.createElement("div", {
    className: "cat-head__right"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, String(count).padStart(2, "0"), " models"), filterBtn), filterUI));
}
function Filters({
  family,
  setFamily,
  sort,
  setSort
}) {
  var fams = [{
    id: "all",
    name: "All",
    count: 11
  }, {
    id: "onza",
    name: "Onza",
    count: 2
  }, {
    id: "blade",
    name: "Blade",
    count: 1
  }, {
    id: "stone",
    name: "Stone",
    count: 3
  }, {
    id: "wood",
    name: "Wood",
    count: 1
  }, {
    id: "titan",
    name: "Titan",
    count: 1
  }, {
    id: "summit",
    name: "Summit",
    count: 1
  }, {
    id: "disruptor",
    name: "Disruptor",
    count: 2
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "filters"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container filters__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "filters__tabs"
  }, fams.map(f => /*#__PURE__*/React.createElement("button", {
    key: f.id,
    className: `filters__tab ${family === f.id ? "is-on" : ""}`,
    onClick: () => setFamily(f.id)
  }, /*#__PURE__*/React.createElement("span", {
    className: "editorial"
  }, f.name), /*#__PURE__*/React.createElement("sup", {
    className: "mono"
  }, String(f.count).padStart(2, "0"))))), /*#__PURE__*/React.createElement("div", {
    className: "filters__right"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "Sort"), /*#__PURE__*/React.createElement("select", {
    className: "filters__sort mono",
    value: sort,
    onChange: e => setSort(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "featured"
  }, "Featured"), /*#__PURE__*/React.createElement("option", {
    value: "asc"
  }, "Price \xB7 ascending"), /*#__PURE__*/React.createElement("option", {
    value: "desc"
  }, "Price \xB7 descending"), /*#__PURE__*/React.createElement("option", {
    value: "new"
  }, "New in")))));
}
var SKIS = [{
  id: "onza-black",
  name: "Onza Black",
  family: "onza",
  price: 9800,
  kicker: "Rofna porphyry gneiss over zaiíra®",
  terrain: "all-mountain",
  tone: "dark",
  new: true,
  img: "assets/ski-onza.png"
}, {
  id: "onza-white",
  name: "Onza White",
  family: "onza",
  price: 9800,
  kicker: "Rofna porphyry gneiss over zaiíra®",
  terrain: "all-mountain",
  tone: "ivory",
  new: true,
  img: "assets/ski-onza.png"
}, {
  id: "blade",
  name: "Blade",
  family: "blade",
  price: 7900,
  kicker: "paper & titanal — a vector in the ice",
  terrain: "piste / carve",
  tone: "ivory",
  new: true,
  img: "assets/ski-blade.png"
}, {
  id: "stone-slate",
  name: "Stone Slate",
  family: "stone",
  price: 5900,
  kicker: "green slate — the mountain in the ski",
  terrain: "hard piste",
  tone: "dark",
  img: "assets/ski-stone-slate.png"
}, {
  id: "stone-black-marble",
  name: "Stone Black Marble",
  family: "stone",
  price: 5900,
  kicker: "dark natural stone, smooth ride",
  terrain: "hard piste",
  tone: "dark",
  img: "assets/ski-stone-black-marble.png"
}, {
  id: "stone-white-marble",
  name: "Stone White Marble",
  family: "stone",
  price: 5900,
  kicker: "precious performance",
  terrain: "all-mountain",
  tone: "ivory",
  img: "assets/ski-stone-marble.png"
}, {
  id: "wood-smoked-oak",
  name: "Wood Smoked Oak",
  family: "wood",
  price: 3260,
  kicker: "every ski unique, also in ash",
  terrain: "all-mountain",
  tone: "ochre",
  img: "assets/ski-wood-smoked-oak.png"
}, {
  id: "titan",
  name: "Titan",
  family: "titan",
  price: 2960,
  kicker: "the glacier in the ski",
  terrain: "piste / carve",
  tone: "dark",
  new: true,
  img: "assets/ski-titan.png"
}, {
  id: "summit",
  name: "Summit",
  family: "summit",
  price: 1960,
  kicker: "beyond the piste",
  terrain: "all-mountain / off-piste",
  tone: "glacier",
  img: "assets/ski-summit.png"
}, {
  id: "disruptor-black",
  name: "Disruptor Black",
  family: "disruptor",
  price: 1950,
  kicker: "a dynamic entry, built with Blossom",
  terrain: "piste",
  tone: "dark",
  img: "assets/ski-disruptor-black.png"
}, {
  id: "disruptor-orange",
  name: "Disruptor Orange",
  family: "disruptor",
  price: 1950,
  kicker: "the bright spark, built with Blossom",
  terrain: "piste",
  tone: "ochre",
  img: "assets/ski-disruptor-orange.png"
}];
var SKIS_SOON = [{
  id: "disruptor-white",
  name: "Disruptor White",
  family: "disruptor",
  price: 0,
  kicker: "new for 2026/27",
  terrain: "from mid October",
  tone: "ivory",
  soon: true,
  img: "assets/ski-disruptor-black.png"
}, {
  id: "summit-pro",
  name: "Summit PRO",
  family: "summit",
  price: 0,
  kicker: "new for 2026/27",
  terrain: "from mid October",
  tone: "glacier",
  soon: true,
  img: "assets/ski-disruptor-black.png"
}, {
  id: "blade-ii",
  name: "Blade II",
  family: "blade",
  price: 0,
  kicker: "new for 2026/27",
  terrain: "from mid October",
  tone: "dark",
  soon: true,
  img: "assets/ski-disruptor-black.png"
}];
var APPAREL = [{
  id: "ski-suit-men",
  name: "zai Ski Suit Men",
  family: "outer",
  price: 4900,
  kicker: "Loro Piana fabric, produced in Italy.",
  terrain: "men · XS – XXL",
  tone: "ivory",
  new: true,
  img: "assets/apparel-ski-suit-men.jpg"
}, {
  id: "ski-suit-women",
  name: "zai Ski Suit Women",
  family: "outer",
  price: 4900,
  kicker: "Loro Piana fabric, produced in Italy.",
  terrain: "women · XS – XXL",
  tone: "dark",
  new: true,
  img: "assets/apparel-ski-suit-women.jpg"
}, {
  id: "midlayer",
  name: "zai Midlayer",
  family: "mid",
  price: 960,
  kicker: "Loro Piana cashmere wool — optimal heat retention.",
  terrain: "anthracite · brown · black",
  tone: "ochre",
  img: "assets/apparel-midlayer.jpg"
}, {
  id: "gilet",
  name: "zai Gilet",
  family: "mid",
  price: 960,
  kicker: "Loro Piana cashmere wool — optimal heat retention.",
  terrain: "brown · black · XXS – XXL",
  tone: "dark",
  img: "assets/apparel-gilet.jpg"
}, {
  id: "hoodie",
  name: "zai Hoodie",
  family: "casual",
  price: 250,
  kicker: "100% premium cotton — style meets the everyday.",
  terrain: "Switzerland exclusive · S – XL",
  tone: "ochre",
  img: "assets/apparel-hoodie.jpg"
}, {
  id: "zimmerli-men-ss-round",
  name: "zai by Zimmerli — Men SS Round",
  family: "base",
  price: 199,
  kicker: "70% wool / 30% silk, single jersey. Merino warmth.",
  terrain: "short sleeve · men",
  tone: "ivory",
  new: true,
  img: "assets/apparel-zimmerli-men-ss-round.jpg"
}, {
  id: "zimmerli-men-ls-round",
  name: "zai by Zimmerli — Men LS Round",
  family: "base",
  price: 229,
  kicker: "70% wool / 30% silk, single jersey. Merino warmth.",
  terrain: "long sleeve · men",
  tone: "ivory",
  img: "assets/apparel-zimmerli-men-ls-round.jpg"
}, {
  id: "zimmerli-ladies-ss-round",
  name: "zai by Zimmerli — Ladies SS Round",
  family: "base",
  price: 199,
  kicker: "70% wool / 30% silk, single jersey. Merino warmth.",
  terrain: "short sleeve · women",
  tone: "ivory",
  img: "assets/apparel-zimmerli-ladies-ss-round.jpg"
}, {
  id: "zimmerli-men-ss-vneck",
  name: "zai by Zimmerli — Men SS V-neck",
  family: "base",
  price: 249,
  kicker: "70% wool / 30% silk, single jersey. Merino warmth.",
  terrain: "short sleeve · men",
  tone: "dark",
  new: true,
  img: "assets/apparel-zimmerli-men-ss-vneck.jpg"
}, {
  id: "zimmerli-ladies-ls-round",
  name: "zai by Zimmerli — Ladies LS Round",
  family: "base",
  price: 229,
  kicker: "70% wool / 30% silk, single jersey. Merino warmth.",
  terrain: "long sleeve · women",
  tone: "ivory",
  img: "assets/apparel-zimmerli-ladies-ls-round.jpg"
}];
var APPAREL_SOON = [{
  id: "ski-jacket",
  name: "zai Ski Jacket",
  family: "outer",
  price: 0,
  kicker: "light beige · navy blue",
  terrain: "from mid October",
  tone: "ivory",
  soon: true,
  img: "assets/apparel-ski-suit-men.jpg"
}, {
  id: "ski-pant",
  name: "zai Ski Pant",
  family: "outer",
  price: 0,
  kicker: "light beige · navy blue",
  terrain: "from mid October",
  tone: "dark",
  soon: true,
  img: "assets/apparel-ski-suit-men.jpg"
}];
var ACCESSORIES = [{
  id: "helmet",
  name: "zai Helmet by KASK",
  family: "safety",
  price: 650,
  kicker: "Matt shell, double-lens photochromic visor, OTG fit — co-designed with KASK in Italy.",
  terrain: "unisex · 51 – 63 cm",
  tone: "dark",
  new: true,
  img: "assets/keyed/acc-helmet-kask.png"
}, {
  id: "goggles",
  name: "zai Goggles by KOO",
  family: "safety",
  price: 260,
  kicker: "Zeiss optics for optimal vision, with an easy lens-exchange system.",
  terrain: "S3 + S1 lens included",
  tone: "ivory",
  img: "assets/keyed/acc-goggles-koo.png"
}, {
  id: "beanie",
  name: "zai Beanie Corvatsch",
  family: "casual",
  price: 95,
  kicker: "Knitted in Switzerland by Herr Urs in Turgi.",
  terrain: "Corvatsch topography knit",
  tone: "ochre",
  img: "assets/keyed/acc-beanie-corvatsch.png"
}, {
  id: "pole-carbon",
  name: "zai Carbon",
  family: "tools",
  price: 260,
  kicker: "100% carbon, with an ergonomic leather grip.",
  terrain: "fixed length · piste",
  tone: "ivory",
  img: "assets/keyed/acc-pole-carbon.png"
}, {
  id: "pole-teleskop",
  name: "zai Carbon Teleskop",
  family: "tools",
  price: 260,
  kicker: "100% carbon, with an ergonomic leather grip.",
  terrain: "adjustable · all-mountain",
  tone: "ochre",
  img: "assets/keyed/acc-pole-teleskop.png"
}, {
  id: "pole-turas",
  name: "zai Carbon Turas",
  family: "tools",
  price: 260,
  kicker: "100% carbon, with an ergonomic leather grip.",
  terrain: "alpine touring",
  tone: "dark",
  img: "assets/keyed/acc-pole-turas.png"
}, {
  id: "pole-freeride",
  name: "zai Carbon Freeride",
  family: "tools",
  price: 260,
  kicker: "100% carbon, with an ergonomic leather grip.",
  terrain: "freeride · powder basket",
  tone: "ivory",
  img: "assets/keyed/acc-pole-freeride.png"
}, {
  id: "lip-balm",
  name: "zai Lip Balm",
  family: "care",
  price: 15,
  kicker: "An age-old Engadine family recipe in a zai tin.",
  terrain: "Engadine craft · 15 ml",
  tone: "ochre",
  img: "assets/keyed/acc-lip-balm.png"
}];
var ACCESSORIES_SOON = [{
  id: "helmet-visor",
  name: "zai Helmet with Visor",
  family: "head",
  price: 0,
  kicker: "by KASK · black",
  terrain: "from mid October",
  tone: "dark",
  soon: true,
  img: "assets/keyed/acc-helmet-kask.png"
}, {
  id: "helmet-no-visor",
  name: "zai Helmet without Visor",
  family: "head",
  price: 0,
  kicker: "by KASK · black",
  terrain: "from mid October",
  tone: "dark",
  soon: true,
  img: "assets/keyed/acc-helmet-kask.png"
}, {
  id: "goggles-new",
  name: "zai Ski Goggles",
  family: "head",
  price: 0,
  kicker: "by KOO · new model",
  terrain: "from mid October",
  tone: "glacier",
  soon: true,
  img: "assets/keyed/acc-goggles-koo.png"
}, {
  id: "carbon-teleskop-new",
  name: "zai Carbon Teleskop",
  family: "poles",
  price: 0,
  kicker: "new version",
  terrain: "from mid October",
  tone: "ivory",
  soon: true,
  img: "assets/keyed/acc-pole-teleskop.png"
}, {
  id: "carbon-freeride-new",
  name: "zai Carbon Freeride",
  family: "poles",
  price: 0,
  kicker: "new for 2026/27",
  terrain: "from mid October",
  tone: "dark",
  soon: true,
  img: "assets/keyed/acc-pole-freeride.png"
}, {
  id: "beanie-bernina",
  name: "zai Beanie Bernina",
  family: "head",
  price: 0,
  kicker: "knitted in Switzerland",
  terrain: "from mid October",
  tone: "ochre",
  soon: true,
  img: "assets/keyed/acc-beanie-corvatsch.png"
}];
function ProductGrid({
  items,
  family,
  sort,
  useFamily
}) {
  var filtered = useMemo(() => {
    var list = useFamily && family && family !== "all" ? items.filter(p => p.family === family) : items;
    if (sort === "asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sort === "new") list = [...list].sort((a, b) => (b.new ? 1 : 0) - (a.new ? 1 : 0));
    return list;
  }, [items, family, sort, useFamily]);
  return /*#__PURE__*/React.createElement("section", {
    className: "section grid-sec"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "grid-sec__grid"
  }, filtered.map((p, i) => /*#__PURE__*/React.createElement(PGCard, {
    key: p.id,
    p: p,
    index: i
  })))));
}
function PGCard({
  p,
  index
}) {
  var [hover, setHover] = useState(false);
  var ref = useRef(null);
  var [mx, setMx] = useState({
    x: 0,
    y: 0
  });
  var onMove = e => {
    var r = ref.current.getBoundingClientRect();
    setMx({
      x: ((e.clientX - r.left) / r.width - 0.5) * 20,
      y: ((e.clientY - r.top) / r.height - 0.5) * 20
    });
  };
  var price = p.soon ? "Coming soon" : p.price === 0 ? "Included" : `CHF ${p.price.toLocaleString("de-CH")}`;
  return /*#__PURE__*/React.createElement("a", {
    href: p.soon ? undefined : `Product.html?ski=${p.id}`,
    className: `pg-card reveal${p.soon ? " pg-card--soon" : ""}`,
    ref: ref,
    onMouseEnter: () => setHover(true),
    onMouseLeave: () => {
      setHover(false);
      setMx({
        x: 0,
        y: 0
      });
    },
    onMouseMove: onMove,
    style: {
      transitionDelay: `${index % 3 * 60}ms`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "pg-card__frame"
  }, p.soon && p.img ? /*#__PURE__*/React.createElement("div", {
    className: `pg-card__img-wrap pg-card__soon-wrap ${p.img.endsWith(".jpg") ? "pg-card__img-wrap--photo pg-card__soon-wrap--photo" : ""}`,
    "data-fit": p.img.endsWith(".png") ? "contain" : undefined,
    style: {
      aspectRatio: "5/7"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: p.img,
    alt: "",
    "aria-hidden": "true",
    className: `pg-card__img pg-card__img--soon${p.img.endsWith(".png") ? " pg-card__img--soon-obj" : ""}`
  }), /*#__PURE__*/React.createElement("span", {
    className: "mono pg-card__soon-tag"
  }, "coming soon")) : p.img ? /*#__PURE__*/React.createElement("div", {
    className: `pg-card__img-wrap ${p.img.includes("/apparel-") || p.img.includes("/acc-") ? "pg-card__img-wrap--photo" : ""}`,
    "data-fit": p.img.includes("/acc-") && p.img.endsWith(".png") ? "contain" : undefined,
    style: {
      aspectRatio: "5/7"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: p.img,
    alt: p.name,
    className: "pg-card__img"
  })) : p.soon ? /*#__PURE__*/React.createElement("div", {
    className: "pg-card__soon",
    style: {
      aspectRatio: "5/7"
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "coming soon")) : /*#__PURE__*/React.createElement(Placeholder, {
    label: p.name,
    ratio: "5/7",
    tone: p.tone
  }), p.new && !p.soon && /*#__PURE__*/React.createElement("span", {
    className: "pg-card__new mono"
  }, "new")), /*#__PURE__*/React.createElement("div", {
    className: "pg-card__body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pg-card__head"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "display pg-card__name"
  }, p.name.includes(" — ") ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    className: "pg-card__name-line1"
  }, p.name.split(" — ")[0]), /*#__PURE__*/React.createElement("span", {
    className: "pg-card__name-line2"
  }, p.name.split(" — ").slice(1).join(" — "))) : p.name), /*#__PURE__*/React.createElement("div", {
    className: "mono pg-card__price"
  }, price)), /*#__PURE__*/React.createElement("div", {
    className: "pg-card__kicker editorial"
  }, p.kicker), /*#__PURE__*/React.createElement("div", {
    className: "pg-card__meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono pg-card__arrow"
  }, "\u2192"))));
}
Object.assign(window, {
  ShopPage
});
})();

;(function(){
/* Apparel + accessories product data — text and specs from the zai 2025/26 collection booklet. */

var P_SUIT_BODY = ["zai has always relied on wool fabrics woven in Italy by Loro Piana for its outer layer. Wool has protected people from the cold for several thousand years; spun into yarn and woven, it remains the first choice for clothing meant to keep you warm.", "The collection was developed with designer Michele Stinco of Polychromlab in Serfaus, Austria. The suit is built from several layers — outer fabric, membrane and microfibre lining — which together with a functionally designed hood form an ingenious symbiosis. Thanks to the fulling process the fabric is virtually airtight, highly water-repellent, durable and excellently insulating, while jacket and pants keep the freedom of movement uncompromising skiing needs."];
var P_SUIT_SPECS = [{
  k: "composition",
  v: "90% wool · 5% silk · 3% elastane · 2% rubber"
}, {
  k: "construction",
  v: "Outer fabric, membrane and microfibre lining"
}, {
  k: "colours",
  v: "Sand · black · brown-blue"
}, {
  k: "sizes",
  v: "XS / S / M / L / XL / XXL"
}, {
  k: "made with",
  v: "Loro Piana (IT) · Polychromlab, Serfaus (AT)"
}];
var P_SUIT_STRIP = ["composition", "sizes", "made with"];
var P_POLE_BODY = ["zai poles are made of 100% carbon, which makes them robust and hard-wearing despite their low weight. Each pole carries an ergonomic leather grip.", "They are part of the zai package — skis, bindings, poles, ski fix, ski bag and a two-year warranty and insurance — and are also available individually."];
var P_POLE_SPECS = [{
  k: "material",
  v: "100% carbon"
}, {
  k: "grip",
  v: "Ergonomic leather"
}, {
  k: "lengths",
  v: "Eight lengths, 105–140 cm"
}];
var P_POLE_STRIP = ["material", "grip", "lengths"];
window.ZAI_SOFT = {
  "ski-suit-men": {
    name: "zai Ski Suit Men",
    price: 4900,
    tagline: "For all conditions",
    group: "apparel",
    family: "outer",
    img: "assets/apparel-ski-suit-men.jpg",
    surface: "90% wool, woven by Loro Piana",
    core: "Three-layer construction",
    lead: "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    body: P_SUIT_BODY,
    specs: P_SUIT_SPECS,
    strip: P_SUIT_STRIP,
    pack: "Jacket and pants are sold separately. The zai Experience Card is included with purchases from CHF 500."
  },
  "ski-suit-women": {
    name: "zai Ski Suit Women",
    price: 4900,
    tagline: "For all conditions",
    group: "apparel",
    family: "outer",
    img: "assets/apparel-ski-suit-women.jpg",
    surface: "90% wool, woven by Loro Piana",
    core: "Three-layer construction",
    lead: "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    body: P_SUIT_BODY,
    specs: P_SUIT_SPECS,
    strip: P_SUIT_STRIP,
    pack: "Jacket and pants are sold separately. The zai Experience Card is included with purchases from CHF 500."
  },
  midlayer: {
    name: "zai Midlayer",
    price: 960,
    tagline: "A strong core",
    group: "apparel",
    family: "mid",
    img: "assets/apparel-midlayer.jpg",
    surface: "90% wool, 10% cashmere",
    core: "Cashmere and merino from Loro Piana",
    lead: "Your body works. It achieves a lot. The way down is not just a descent — it is the challenge of the day.",
    body: ["An insulation layer developed for special achievements on the mountain. Cashmere and merino from Loro Piana store body heat so you don't freeze, and when it turns warm the merino balances the temperature.", "The cut is elegant but also anatomical, slightly longer at the back. The hood protects the cold-sensitive neck area and allows a new kind of movement, and the fitted cuffs keep your hands warm. Precision and craftsmanship show in the lightness and minimalism of the design."],
    specs: [{
      k: "composition",
      v: "90% wool · 10% cashmere"
    }, {
      k: "colours",
      v: "Anthracite · brown · black"
    }, {
      k: "sizes",
      v: "XXS / XS / S / M / L / XL / XXL"
    }, {
      k: "detail",
      v: "Hood, fitted cuffs, longer back"
    }, {
      k: "made with",
      v: "Loro Piana (IT)"
    }],
    strip: ["composition", "sizes", "colours"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  gilet: {
    name: "zai Gilet",
    price: 960,
    tagline: "Layering up",
    group: "apparel",
    family: "mid",
    img: "assets/apparel-gilet.jpg",
    surface: "Wool and cashmere",
    core: "Windproof, breathable layer",
    lead: "The ideal garment for cold days or alpine tours.",
    body: ["Worn over the zai Ski Suit, the Gilet protects against cold and storms. Wool and cashmere keep the top layer breathable and create a pleasant body climate, while the combination does not let the wind through.", "Style and function in one piece."],
    specs: [{
      k: "composition",
      v: "Wool and cashmere"
    }, {
      k: "colours",
      v: "Brown · black"
    }, {
      k: "sizes",
      v: "XXS / XS / S / M / L / XL / XXL"
    }, {
      k: "worn",
      v: "Over the zai Ski Suit"
    }],
    strip: ["composition", "sizes", "colours"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  hoodie: {
    name: "zai Hoodie",
    price: 250,
    tagline: "For everyday life",
    group: "apparel",
    family: "casual",
    img: "assets/apparel-hoodie.jpg",
    surface: "100% premium cotton",
    core: "460 GSM heavy construction",
    lead: "The blend of style and functionality for your everyday needs.",
    body: ["Crafted from 100% premium cotton with a heavy, solid construction for maximum durability: a yarn count of 28/1Ne, a gauge of 16 and a weight of 460 GSM.", "An ideal choice for leisure and work, and for keeping you comfortable between seasons. Exclusively available in Switzerland."],
    specs: [{
      k: "composition",
      v: "100% premium cotton"
    }, {
      k: "weight",
      v: "460 GSM · yarn 28/1Ne · gauge 16"
    }, {
      k: "colour",
      v: "Dark red"
    }, {
      k: "sizes",
      v: "S / M / L / XL"
    }, {
      k: "availability",
      v: "Switzerland exclusive"
    }],
    strip: ["composition", "weight", "sizes"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "zimmerli-men-ss-round": {
    name: "zai by Zimmerli — Men SS Round",
    price: 199,
    tagline: "Close to the body",
    group: "apparel",
    family: "base",
    img: "assets/apparel-zimmerli-men-ss-round.jpg",
    surface: "70% merino wool, 30% silk",
    core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: ["Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.", "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."],
    specs: [{
      k: "composition",
      v: "70% merino wool · 30% silk"
    }, {
      k: "cut",
      v: "Short sleeve, round neck · men"
    }, {
      k: "made with",
      v: "Zimmerli of Switzerland"
    }, {
      k: "finish",
      v: "Handmade, each piece unique"
    }],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "zimmerli-men-ls-round": {
    name: "zai by Zimmerli — Men LS Round",
    price: 229,
    tagline: "Close to the body",
    group: "apparel",
    family: "base",
    img: "assets/apparel-zimmerli-men-ls-round.jpg",
    surface: "70% merino wool, 30% silk",
    core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: ["Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.", "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."],
    specs: [{
      k: "composition",
      v: "70% merino wool · 30% silk"
    }, {
      k: "cut",
      v: "Long sleeve, round neck · men"
    }, {
      k: "made with",
      v: "Zimmerli of Switzerland"
    }, {
      k: "finish",
      v: "Handmade, each piece unique"
    }],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "zimmerli-ladies-ss-round": {
    name: "zai by Zimmerli — Ladies SS Round",
    price: 199,
    tagline: "Close to the body",
    group: "apparel",
    family: "base",
    img: "assets/apparel-zimmerli-ladies-ss-round.jpg",
    surface: "70% merino wool, 30% silk",
    core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: ["Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.", "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."],
    specs: [{
      k: "composition",
      v: "70% merino wool · 30% silk"
    }, {
      k: "cut",
      v: "Short sleeve, round neck · women"
    }, {
      k: "made with",
      v: "Zimmerli of Switzerland"
    }, {
      k: "finish",
      v: "Handmade, each piece unique"
    }],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "zimmerli-ladies-ls-round": {
    name: "zai by Zimmerli — Ladies LS Round",
    price: 229,
    tagline: "Close to the body",
    group: "apparel",
    family: "base",
    img: "assets/apparel-zimmerli-ladies-ls-round.jpg",
    surface: "70% merino wool, 30% silk",
    core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: ["Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.", "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."],
    specs: [{
      k: "composition",
      v: "70% merino wool · 30% silk"
    }, {
      k: "cut",
      v: "Long sleeve, round neck · women"
    }, {
      k: "made with",
      v: "Zimmerli of Switzerland"
    }, {
      k: "finish",
      v: "Handmade, each piece unique"
    }],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "zimmerli-men-ss-vneck": {
    name: "zai by Zimmerli — Men SS V-neck",
    price: 249,
    tagline: "Close to the body",
    group: "apparel",
    family: "base",
    img: "assets/apparel-zimmerli-men-ss-vneck.jpg",
    surface: "70% merino wool, 30% silk",
    core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: ["Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.", "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."],
    specs: [{
      k: "composition",
      v: "70% merino wool · 30% silk"
    }, {
      k: "cut",
      v: "Short sleeve, V-neck · men"
    }, {
      k: "made with",
      v: "Zimmerli of Switzerland"
    }, {
      k: "finish",
      v: "Handmade, each piece unique"
    }],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  helmet: {
    name: "zai Helmet by KASK",
    price: 650,
    tagline: "Safety and elegance combined",
    group: "acc",
    family: "safety",
    img: "assets/acc-helmet-kask.png",
    surface: "Matt shell",
    core: "Photochromic double-lens visor",
    lead: "Developed in collaboration with the Italian manufacturer KASK.",
    body: ["The double-lens visor is OTG-compatible — Over the Glass — and therefore suitable for spectacle wearers. An integrated active ventilation system lets the cooling airflow be adapted to the wearer's needs.", "Inner padding and ear flaps are made from an odour-neutral natural fibre developed with REDA, an Italian market leader in merino wool production. It is highly breathable, washable, and guarantees incomparable comfort."],
    specs: [{
      k: "visor",
      v: "Photochromic, adapts to ambient light"
    }, {
      k: "light transmission",
      v: "VLT 31% – 24%"
    }, {
      k: "light absorption",
      v: "76% – 69%"
    }, {
      k: "protection level",
      v: "S2"
    }, {
      k: "padding",
      v: "Odour-neutral merino fibre, developed with REDA"
    }, {
      k: "fit",
      v: "Unisex · 51–63 cm"
    }, {
      k: "made with",
      v: "KASK (IT)"
    }],
    strip: ["protection level", "fit", "made with"],
    pack: "Other visor colours and protection classes are optionally available."
  },
  goggles: {
    name: "zai Goggles by KOO",
    price: 260,
    tagline: "Quick change for a good view",
    group: "acc",
    family: "safety",
    img: "assets/acc-goggles-koo.jpg",
    surface: "Toric Iridium Mirror lens",
    core: "Zeiss optics",
    lead: "Optimum vision in all conditions, thanks to a Zeiss lens and a sliding system with locking mechanism for quick lens changes.",
    body: ["The pressure-reducing design, three-layer foam and silicone strap make the goggles extremely comfortable to wear, and the ventilation system keeps vision clear and fog-free.", "The toric Iridium Mirror lens carries protection level S3 — 100% UV protection, glacier-compatible. An additional bad-weather lens with protection level S1 is included."],
    specs: [{
      k: "optics",
      v: "Zeiss lens, toric Iridium Mirror"
    }, {
      k: "protection level",
      v: "S3 · 100% UV, glacier-compatible"
    }, {
      k: "second lens",
      v: "Bad-weather lens, S1, included"
    }, {
      k: "lens change",
      v: "Sliding system with locking mechanism"
    }, {
      k: "comfort",
      v: "3-layer foam, silicone strap"
    }, {
      k: "made with",
      v: "KOO (IT)"
    }],
    strip: ["optics", "protection level", "made with"],
    pack: "The bad-weather lens is included in the box."
  },
  "pole-carbon": {
    name: "zai Carbon",
    price: 260,
    tagline: "Travelin' light",
    group: "acc",
    family: "tools",
    img: "assets/acc-pole-carbon.png",
    surface: "100% carbon",
    core: "Ergonomic leather grip",
    lead: "The fixed-length carbon pole — part of the zai package, and available on its own.",
    body: P_POLE_BODY,
    specs: P_POLE_SPECS,
    strip: P_POLE_STRIP,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models."
  },
  "pole-teleskop": {
    name: "zai Carbon Teleskop",
    price: 260,
    tagline: "Travelin' light",
    group: "acc",
    family: "tools",
    img: "assets/acc-pole-teleskop.png",
    surface: "100% carbon",
    core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Teleskop version.",
    body: P_POLE_BODY,
    specs: P_POLE_SPECS,
    strip: P_POLE_STRIP,
    source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models."
  },
  "pole-turas": {
    name: "zai Carbon Turas",
    price: 260,
    tagline: "Travelin' light",
    group: "acc",
    family: "tools",
    img: "assets/acc-pole-turas.png",
    surface: "100% carbon",
    core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Turas version.",
    body: P_POLE_BODY,
    specs: P_POLE_SPECS,
    strip: P_POLE_STRIP,
    source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models."
  },
  "pole-freeride": {
    name: "zai Carbon Freeride",
    price: 260,
    tagline: "Travelin' light",
    group: "acc",
    family: "tools",
    img: "assets/acc-pole-freeride.png",
    surface: "100% carbon",
    core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Freeride version.",
    body: P_POLE_BODY,
    specs: P_POLE_SPECS,
    strip: P_POLE_STRIP,
    source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models."
  },
  beanie: {
    name: "zai Beanie Corvatsch",
    price: 95,
    tagline: "The home mountain, knitted",
    group: "acc",
    family: "casual",
    img: "assets/acc-beanie-corvatsch.jpg",
    surface: "Knitted cotton",
    core: "Corvatsch topography pattern",
    lead: "Knitted in Switzerland, patterned after the topography of Corvatsch.",
    body: ["The Corvatsch in the Engadin is zai's home mountain. Its contour lines are knitted into the band of the beanie.", "Knitted in Switzerland by Herr Urs in Turgi."],
    specs: [{
      k: "pattern",
      v: "Corvatsch topography"
    }, {
      k: "knitted by",
      v: "Herr Urs, Turgi (CH)"
    }],
    strip: null,
    source: false,
    pack: "The zai Experience Card is included with purchases from CHF 500."
  },
  "lip-balm": {
    name: "zai Lip Balm",
    price: 15,
    tagline: "Engadine craft",
    group: "acc",
    family: "care",
    img: "assets/acc-lip-balm.png",
    surface: "Engadine family recipe",
    core: "zai tin",
    lead: "An age-old Engadine family recipe, in a zai tin.",
    body: ["Small enough for a jacket pocket, made for the hours between the first lift and the last run."],
    specs: [{
      k: "format",
      v: "Tin"
    }],
    source: false,
    pack: ""
  }
};
var {
  useEffect,
  useRef,
  useState
} = React;

/* Technical data below is taken from the zai 2025/26 collection booklet. */

var STONE_TABLE = [{
  l: 155,
  w: [119, 72, 98],
  r: ["7/9", "16", "14"],
  g: 1850
}, {
  l: 166,
  w: [123, 74, 100],
  r: ["8/9", "16/17.5", "15.3"],
  g: 1950
}, {
  l: 174,
  w: [125, 75, 105],
  r: ["8/9", "16/19", "15"],
  g: 2050
}];
var STONE_PACKAGE = "The full zai package: bindings, zai carbon poles, zai Ski-Fix, a zai ski bag cut to the length of the model, and a two-year warranty and insurance — activated via a specialist retailer or directly with the zai Experience Card.";
var WARRANTY_ONLY = "A two-year warranty and insurance are included — activated through a specialist retailer or directly with the zai Experience Card.";
var PRODUCTS = {
  "onza-black": {
    name: "zai Onza Black",
    price: 9800,
    tagline: "Gneiss over zaiíra®",
    img: "assets/ski-onza.png",
    family: "onza",
    surface: "Rofna porphyry gneiss",
    core: "zaiíra® carbon composite",
    lead: "Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    body: ["Rofna porphyry gneiss is quarried in the Alps and brought to the surface of the ski, where its grain makes every pair unmistakably its own.", "Underneath sits zaiíra®, zai's own carbon composite."],
    specs: [],
    strip: null,
    source: false,
    note: "The Onza does not appear in the zai 2025/26 collection booklet — lengths, widths, radius and weight are not published here. Ask us for the current data sheet.",
    binding: "zai by Tyrolia binding system.",
    pack: ""
  },
  "onza-white": {
    name: "zai Onza White",
    price: 9800,
    tagline: "Gneiss over zaiíra®",
    img: "assets/ski-onza.png",
    family: "onza",
    surface: "Rofna porphyry gneiss",
    core: "zaiíra® carbon composite",
    lead: "The Onza in white. Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    body: ["Rofna porphyry gneiss is quarried in the Alps and brought to the surface of the ski, where its grain makes every pair unmistakably its own.", "Underneath sits zaiíra®, zai's own carbon composite."],
    specs: [],
    strip: null,
    source: false,
    note: "The Onza does not appear in the zai 2025/26 collection booklet — lengths, widths, radius and weight are not published here. Ask us for the current data sheet.",
    binding: "zai by Tyrolia binding system.",
    pack: ""
  },
  blade: {
    name: "zai Blade",
    price: 7900,
    tagline: "Razor sharp",
    img: "assets/ski-blade.png",
    family: "blade",
    surface: "Paper (cellulose) & titanal",
    core: "Cellulose damping layer",
    lead: "Your line. A vector in the ice — crystal clear, straight, razor sharp.",
    body: ["The conical tip is directed consistently into the fall line. The sweeping sidecut shows no-frills elegance and holds incomparably stable thanks to its geometry.", "With the Blade, zai set out to replace what had been an unsurpassed carbon construction. Extra-soft paper, in the form of cellulose, takes over the damping and is complemented by the strength of titanal — a symbiosis that manages to be softer and stronger at the same time. CNC-milled, with its own production technology and a new type of construction."],
    table: [{
      l: 172,
      w: [120, 69, 105],
      r: ["14.5", "14.5", "14.5"],
      g: 2115
    }],
    extra: [{
      k: "terrain",
      v: "Piste"
    }, {
      k: "character",
      v: "Stable, razor sharp"
    }],
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
    note: "Built in one length only: 172 cm, radius 14.5 m."
  },
  "stone-slate": {
    name: "zai Stone Slate",
    price: 5900,
    tagline: "The mountain in the ski",
    img: "assets/ski-stone-slate.png",
    family: "stone",
    surface: "Green slate",
    core: "Stone upper chord",
    lead: "zai has been building skis out of stone since 2007 — the only ski in the world with an upper chord made of stone.",
    body: ["Stone Slate carries a surface of green slate. The green-greyish stone is pressure-resistant, cushioning and flexible: a ski that is easy to turn, with incomparable smoothness and grip.", "Every ski is one of a kind — no two slabs of slate run the same way. Performance, robustness and simple aesthetics characterise it, and its true greatness comes into its own on hard slopes."],
    extra: [{
      k: "terrain",
      v: "Piste · hard slopes"
    }, {
      k: "character",
      v: "Easy to turn, smooth, grippy"
    }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE
  },
  "stone-black-marble": {
    name: "zai Stone Black Marble",
    price: 5900,
    tagline: "Nature and technology, as one",
    img: "assets/ski-stone-black-marble.png",
    family: "stone",
    surface: "Black natural stone",
    core: "Stone upper chord",
    lead: "zai has always sought the extraordinary in the elementary. With black marble it shows how nature and technology can become one.",
    body: ["An upper chord of dark natural stone gives this ski its unmistakable aesthetic and its particular performance: cushioning, flexibility and pressure stability together. Vibrations are noticeably reduced — what remains is a smooth, supple ride with direct contact to the snow, even at high speeds.", "Agility and precise grip are retained, especially on hard slopes. The individual grain of the stone makes every ski unique."],
    extra: [{
      k: "terrain",
      v: "Piste · hard slopes"
    }, {
      k: "character",
      v: "Smooth and supple, damped"
    }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE
  },
  "stone-white-marble": {
    name: "zai Stone White Marble",
    price: 5900,
    tagline: "Precious performance",
    img: "assets/ski-stone-marble.png",
    family: "stone",
    surface: "White marble",
    core: "Stone upper chord",
    lead: "With Stone Marble, zai captured the properties of a precious stone.",
    body: ["Marble is a soft stone, valued here for its cushioning and flexibility. Those properties reduce vibration significantly and lead to a feeling of absolute connection with the snow — especially at high speed. The turn-friendly ski has incomparable suppleness and outstanding grip.", "Unlike earlier processes, the base material can be sanded off without leaving any residue, so only the natural stone remains. The surface is unique to each ski."],
    extra: [{
      k: "terrain",
      v: "Hard slopes at speed"
    }, {
      k: "character",
      v: "Supple, outstanding grip"
    }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE
  },
  "wood-smoked-oak": {
    name: "zai Wood Smoked Oak",
    price: 3260,
    tagline: "Every ski unique",
    img: "assets/ski-wood-smoked-oak.png",
    family: "wood",
    surface: "Smoked oak",
    core: "Pre-stressed wood, steel & titanal",
    lead: "The zai classic — an elegant wooden surface over a high-tech interior.",
    body: ["The soft, unidirectional fibre structure of oak gives every ski its individual look. Behind the timeless design, a pre-stressed wood core combined with steel and titanal delivers effortless handling and maximum control across a wide range of snow conditions.", "Both wood and steel can be refurbished and polished, for timeless beauty. Also available in light ash wood on request."],
    extra: [{
      k: "terrain",
      v: "A wide range of snow conditions"
    }, {
      k: "character",
      v: "Effortless handling, full control"
    }, {
      k: "also",
      v: "Light ash wood on request"
    }],
    table: [{
      l: 155,
      w: [119, 72, 98],
      r: ["7/9", "16", "14"],
      g: 1700
    }, {
      l: 166,
      w: [123, 74, 100],
      r: ["8/9", "17.5", "15.3"],
      g: 1800
    }, {
      l: 174,
      w: [130, 80, 110],
      r: ["8/9", "16/19", "15"],
      g: 1950
    }],
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE
  },
  titan: {
    name: "zai Titan",
    price: 2960,
    tagline: "The glacier in the ski",
    img: "assets/ski-titan.png",
    family: "titan",
    surface: "Titanal",
    core: "Paulownia & beech",
    lead: "Developed for agility and lightning-fast response.",
    body: ["The Titan owes its name to Greek mythology, in which Titans ruled with unmatched strength — and to the element titanium itself: light, tough, temperature- and corrosion-resistant, with the perfect balance of strength and flexibility.", "A sporty ski with an elegant design whose surface reflects the structure of glacier ice. The metallic-shimmering titanal top sheet provides stability, grip and noticeable hardness. Inside, a dynamic wood core of paulownia and beech does the work. Its energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes."],
    table: [{
      l: 155,
      w: [122, 67, 103],
      r: ["11", "11", "11"],
      g: 1860
    }, {
      l: 160,
      w: [123, 67, 104],
      r: ["12", "12", "12"],
      g: 1910
    }, {
      l: 165,
      w: [123, 67, 104],
      r: ["13.5", "13.5", "13.5"],
      g: 1970
    }, {
      l: 170,
      w: [123, 67, 104],
      r: ["14", "14", "14"],
      g: 2020
    }],
    extra: [{
      k: "terrain",
      v: "Piste · steepest slopes"
    }, {
      k: "character",
      v: "Agile, lightning-fast response"
    }, {
      k: "turn",
      v: "Short to medium radius"
    }],
    binding: "zai by Tyrolia binding system. As a sporty option, the EVO raceplate with the ST14 Tyrolia binding is also available.",
    pack: WARRANTY_ONLY
  },
  summit: {
    name: "zai Summit",
    price: 1960,
    tagline: "Beyond the piste",
    img: "assets/ski-summit.png",
    family: "summit",
    surface: "Vulcanized rubber",
    core: "Rubber, paulownia/beech & titanal",
    lead: "You go beyond the piste — powder, firn, wet snow, hard snow. Narrow couloirs, steep and wide slopes are your terrain.",
    body: ["Summit is the newest model in the Disruptor family and the outlier within it: an all-mountain ski for every kind of terrain and snow, exciting in all conditions on piste and especially off it.", "The rubber surface gives stability, cushioning and composure at high speed. A clean set-up gives maximum float in powder and full control on the groomed piste, and a slight tip rocker keeps it easy to turn in any terrain. Available in black or orange."],
    table: [{
      l: 166,
      w: [131, 85, 112],
      r: ["15.5", "15.5", "15.5"],
      g: 1625
    }, {
      l: 172,
      w: [131, 85, 112],
      r: ["17", "17", "17"],
      g: 1780
    }, {
      l: 178,
      w: [131, 85, 112],
      r: ["18", "18", "18"],
      g: 1845
    }, {
      l: 184,
      w: [131, 85, 112],
      r: ["19.5", "19.5", "19.5"],
      g: 1980
    }],
    extra: [{
      k: "terrain",
      v: "All-mountain · on and off-piste"
    }, {
      k: "character",
      v: "Float in powder, control on piste"
    }, {
      k: "rocker",
      v: "Slight tip rocker"
    }, {
      k: "colours",
      v: "Black or orange"
    }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY
  },
  "disruptor-black": {
    name: "zai Disruptor Black",
    price: 1950,
    tagline: "A dynamic entry",
    img: "assets/ski-disruptor-black.png",
    family: "disruptor",
    surface: "Vulcanized rubber",
    core: "Rubber, paulownia/beech & titanal",
    lead: "You stand by your character. You go your own way — not differently because of others, but because it suits you.",
    body: ["Then the Disruptor — aka zai Rubber — is your ski: the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy. Robustness and simple elegance characterise it. All models are built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.", "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core, agile and grippy. The 176 and 181 cm lengths are harder, and therefore race-oriented."],
    table: [{
      l: 145,
      w: [119, 71, 104],
      r: ["9", "9", "9"],
      g: 1495
    }, {
      l: 151,
      w: [121, 71, 106],
      r: ["10", "10", "10"],
      g: 1580
    }, {
      l: 158,
      w: [121, 71, 106],
      r: ["11", "11", "11"],
      g: 1630
    }, {
      l: 164,
      w: [121, 71, 106],
      r: ["13", "13", "13"],
      g: 1680
    }, {
      l: 170,
      w: [121, 71, 106],
      r: ["14", "14", "14"],
      g: 1810
    }, {
      l: 176,
      w: [121, 71, 106],
      r: ["16", "16", "16"],
      g: 1860
    }, {
      l: 181,
      w: [121, 71, 106],
      r: ["17", "17", "17"],
      g: 1910
    }],
    extra: [{
      k: "terrain",
      v: "Piste — the entry into zai"
    }, {
      k: "character",
      v: "Easy to turn, smooth, grippy"
    }, {
      k: "core",
      v: "145–158 supple · 164–170 medium · 176–181 hard"
    }, {
      k: "colours",
      v: "Black or orange"
    }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY
  },
  "disruptor-orange": {
    name: "zai Disruptor Orange",
    price: 1950,
    tagline: "A dynamic entry",
    img: "assets/ski-disruptor-orange.png",
    family: "disruptor",
    surface: "Vulcanized rubber",
    core: "Rubber, paulownia/beech & titanal",
    lead: "The Disruptor in orange. You stand by your character, and you go your own way.",
    body: ["The Disruptor — aka zai Rubber — is the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy, built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.", "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core. The 176 and 181 cm lengths are harder, and therefore race-oriented."],
    table: [{
      l: 145,
      w: [119, 71, 104],
      r: ["9", "9", "9"],
      g: 1495
    }, {
      l: 151,
      w: [121, 71, 106],
      r: ["10", "10", "10"],
      g: 1580
    }, {
      l: 158,
      w: [121, 71, 106],
      r: ["11", "11", "11"],
      g: 1630
    }, {
      l: 164,
      w: [121, 71, 106],
      r: ["13", "13", "13"],
      g: 1680
    }, {
      l: 170,
      w: [121, 71, 106],
      r: ["14", "14", "14"],
      g: 1810
    }, {
      l: 176,
      w: [121, 71, 106],
      r: ["16", "16", "16"],
      g: 1860
    }, {
      l: 181,
      w: [121, 71, 106],
      r: ["17", "17", "17"],
      g: 1910
    }],
    extra: [{
      k: "terrain",
      v: "Piste — the entry into zai"
    }, {
      k: "character",
      v: "Easy to turn, smooth, grippy"
    }, {
      k: "core",
      v: "145–158 supple · 164–170 medium · 176–181 hard"
    }, {
      k: "colours",
      v: "Black or orange"
    }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY
  }
};
Object.keys(PRODUCTS).forEach(k => {
  PRODUCTS[k].group = "ski";
});
Object.assign(PRODUCTS, window.ZAI_SOFT || {});
var SKI_ORDER = ["onza-black", "onza-white", "blade", "stone-slate", "stone-black-marble", "stone-white-marble", "wood-smoked-oak", "titan", "summit", "disruptor-black", "disruptor-orange"];
var ORDER = Object.keys(PRODUCTS);
function currentId() {
  var q = new URLSearchParams((window.__route && window.__route.search || "")).get("ski");
  return PRODUCTS[q] ? q : "titan";
}
function ProductPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  var id = currentId();
  var p = PRODUCTS[id];
  var [len, setLen] = useState(() => p.table ? p.table[Math.floor(p.table.length / 2)].l : null);
  useEffect(() => {
    document.title = `${p.name} — zai`;
  }, [p.name]);
  return /*#__PURE__*/React.createElement("div", {
    className: "pd"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "product"
  }), /*#__PURE__*/React.createElement(ProductHero, {
    p: p,
    len: len,
    setLen: setLen
  }), /*#__PURE__*/React.createElement(ProductStory, {
    p: p
  }), /*#__PURE__*/React.createElement(TechData, {
    p: p,
    len: len,
    setLen: setLen
  }), /*#__PURE__*/React.createElement(Included, {
    p: p
  }), /*#__PURE__*/React.createElement(RelatedSkis, {
    id: id
  }), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BuyBar, {
    p: p,
    len: len
  }), /*#__PURE__*/React.createElement(BackToTop, null));
}
function ProductHero({
  p,
  len,
  setLen
}) {
  return p.table ? /*#__PURE__*/React.createElement(HeroSki, {
    p: p,
    len: len,
    setLen: setLen
  }) : /*#__PURE__*/React.createElement(HeroSoft, {
    p: p
  });
}

// Product images: the main image plus two more slots.
// Add images per product with  gallery: ["assets/....jpg", "assets/....jpg"]
function HeroGallery({
  p
}) {
  var imgs = [p.img, ...(p.gallery || [])];
  while (imgs.length < 3) imgs.push(null);
  var [cur, setCur] = useState(0);
  var src = imgs[cur];
  var isPhoto = u => u && u.endsWith(".jpg");
  return /*#__PURE__*/React.createElement("div", {
    className: "ph2__media"
  }, /*#__PURE__*/React.createElement("div", {
    className: `ph2__visual${isPhoto(src) ? " ph2__visual--photo" : ""}${!src ? " ph2__visual--empty" : ""}`
  }, src ? /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: p.name,
    className: "ph2__img"
  }) : /*#__PURE__*/React.createElement("span", {
    className: "mono ph2__empty"
  }, "image ", String(cur + 1).padStart(2, "0"))), /*#__PURE__*/React.createElement("div", {
    className: "ph2__thumbs"
  }, imgs.map((u, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    className: `ph2__thumb${i === cur ? " is-on" : ""}${isPhoto(u) ? " ph2__thumb--photo" : ""}`,
    onClick: () => setCur(i),
    "aria-label": `Image ${i + 1}`
  }, u ? /*#__PURE__*/React.createElement("img", {
    src: u,
    alt: ""
  }) : /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, String(i + 1).padStart(2, "0"))))));
}
function HeroShell({
  p,
  strip,
  config
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "ph2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("a", {
    className: "mono ph2__back",
    href: p.group === "apparel" ? "Shop.html#apparel" : p.group === "acc" ? "Shop.html#accessories" : "Shop.html#ski"
  }, "\u2190 Collection"), /*#__PURE__*/React.createElement("div", {
    className: "ph2__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ph2__text"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "display ph2__name"
  }, p.name), /*#__PURE__*/React.createElement("p", {
    className: "ph2__tag editorial"
  }, p.tagline), /*#__PURE__*/React.createElement("p", {
    className: "ph2__lead"
  }, p.lead), /*#__PURE__*/React.createElement("div", {
    className: "ph2__price"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono ph2__price-k"
  }, "from"), /*#__PURE__*/React.createElement("span", {
    className: "display ph2__price-v"
  }, "CHF ", p.price.toLocaleString("de-CH"))), /*#__PURE__*/React.createElement("div", {
    className: "ph2__actions"
  }, /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid ph2__cta",
    href: "mailto:info@zai.ch?subject=Enquiry"
  }, "Enquire")), /*#__PURE__*/React.createElement("a", {
    className: "btn ph2__cta",
    href: "Events.html"
  }, p.group === "ski" ? "Test it at an event →" : "Meet us at an event →"))), /*#__PURE__*/React.createElement(HeroGallery, {
    key: p.name,
    p: p
  })), config, !config && strip.length > 1 && /*#__PURE__*/React.createElement("div", {
    className: "ph2__strip",
    style: {
      gridTemplateColumns: `repeat(${strip.length}, minmax(0,1fr))`
    }
  }, strip.map(s => /*#__PURE__*/React.createElement("div", {
    key: s.k
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, s.k), /*#__PURE__*/React.createElement("b", null, s.v))))));
}
function stripSpecs(p) {
  if (!p.strip) return [];
  return p.strip.map(k => p.specs.find(s => s.k === k)).filter(Boolean);
}
function HeroSoft({
  p
}) {
  return /*#__PURE__*/React.createElement(HeroShell, {
    p: p,
    strip: stripSpecs(p)
  });
}
var GLOSS = {
  waist: "The width of the ski underfoot. Narrower gets on edge faster; wider floats better in soft snow.",
  radius: "The arc the sidecut wants to carve. A smaller number turns tighter; a larger one holds a longer, faster line.",
  weight: "As published in the zai collection booklet.",
  shoveltail: "Width at the tip and at the tail. A wider shovel starts the turn earlier; a wider tail finishes it with more grip."
};
function Spec({
  k,
  v,
  tip
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "pd-read__item"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono pd-read__k"
  }, k, tip && /*#__PURE__*/React.createElement("i", {
    className: "pd-tip",
    tabIndex: "0",
    role: "note"
  }, /*#__PURE__*/React.createElement("span", {
    className: "pd-tip__b"
  }, tip))), /*#__PURE__*/React.createElement("b", {
    className: "pd-read__v"
  }, v));
}
function HeroSki({
  p,
  len,
  setLen
}) {
  var row = p.table.find(r => r.l === len) || p.table[0];
  var one = p.table.length === 1;
  return /*#__PURE__*/React.createElement(HeroShell, {
    p: p,
    strip: [],
    config: /*#__PURE__*/React.createElement("div", {
      className: "pd-cfg"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pd-cfg__lengths"
    }, /*#__PURE__*/React.createElement("span", {
      className: "mono pd-cfg__label"
    }, "length", one ? "" : " — cm"), one ? /*#__PURE__*/React.createElement("p", {
      className: "pd-cfg__single"
    }, "Built in one length only \u2014 ", row.l, " cm.") : /*#__PURE__*/React.createElement("div", {
      className: "pd-cfg__pills"
    }, p.table.map(r => /*#__PURE__*/React.createElement("button", {
      key: r.l,
      type: "button",
      className: `pd-pill${r.l === row.l ? " is-on" : ""}`,
      onClick: () => setLen(r.l),
      "aria-pressed": r.l === row.l
    }, r.l))), !one && /*#__PURE__*/React.createElement("a", {
      className: "mono pd-cfg__help",
      href: `mailto:info@zai.ch?subject=Length advice — ${p.name}`
    }, "Not sure which length? Ask us \u2192")), /*#__PURE__*/React.createElement("div", {
      className: "pd-read"
    }, /*#__PURE__*/React.createElement(Spec, {
      k: "waist",
      v: `${row.w[1]} mm`,
      tip: GLOSS.waist
    }), /*#__PURE__*/React.createElement(Spec, {
      k: "radius",
      v: `${row.r[1]} m`,
      tip: GLOSS.radius
    }), /*#__PURE__*/React.createElement(Spec, {
      k: "weight",
      v: `${row.g} g`,
      tip: GLOSS.weight
    }), /*#__PURE__*/React.createElement(Spec, {
      k: "shovel / tail",
      v: `${row.w[0]} / ${row.w[2]} mm`,
      tip: GLOSS.shoveltail
    })))
  });
}
function BuyBar({
  p,
  len
}) {
  var [on, setOn] = useState(false);
  var st = useRef(false);
  useEffect(() => {
    var raf;
    var loop = () => {
      var v = window.scrollY > window.innerHeight * 0.85;
      if (v !== st.current) {
        st.current = v;
        setOn(v);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    className: `pd-bar${on ? " is-on" : ""}`,
    "aria-hidden": !on
  }, /*#__PURE__*/React.createElement("div", {
    className: "container pd-bar__in"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-bar__id"
  }, /*#__PURE__*/React.createElement("span", {
    className: "display pd-bar__name"
  }, p.name), len && /*#__PURE__*/React.createElement("span", {
    className: "mono pd-bar__len"
  }, len, " cm")), /*#__PURE__*/React.createElement("div", {
    className: "pd-bar__end"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono pd-bar__price"
  }, "CHF ", p.price.toLocaleString("de-CH")), /*#__PURE__*/React.createElement("a", {
    className: "btn btn--accent pd-bar__cta",
    href: `mailto:info@zai.ch?subject=Enquiry — ${p.name}${len ? " " + len + " cm" : ""}`
  }, "Enquire"))));
}
function ProductStory({
  p
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark pd-story"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container pd-story__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-story__side"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-story__kv"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "surface"), /*#__PURE__*/React.createElement("b", null, p.surface)), /*#__PURE__*/React.createElement("div", {
    className: "pd-story__kv"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "construction"), /*#__PURE__*/React.createElement("b", null, p.core)), (p.extra || []).map(x => /*#__PURE__*/React.createElement("div", {
    key: x.k,
    className: "pd-story__kv"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, x.k), /*#__PURE__*/React.createElement("b", null, x.v)))), /*#__PURE__*/React.createElement("div", {
    className: "pd-story__body reveal"
  }, p.body.map((t, i) => /*#__PURE__*/React.createElement("p", {
    key: i
  }, t)), p.note && /*#__PURE__*/React.createElement("p", {
    className: "pd-story__note mono"
  }, p.note))));
}
function TechData({
  p,
  len,
  setLen
}) {
  if (!p.table) {
    var rows = p.specs.filter(s => !(p.strip || []).includes(s.k));
    if (!rows.length) return null;
    return /*#__PURE__*/React.createElement("section", {
      className: "section pd-tech"
    }, /*#__PURE__*/React.createElement("div", {
      className: "container"
    }, /*#__PURE__*/React.createElement("div", {
      className: "pd-tech__head"
    }, /*#__PURE__*/React.createElement("h2", {
      className: "display pd-tech__title"
    }, "Details"), p.source !== false && /*#__PURE__*/React.createElement("span", {
      className: "mono pd-tech__src"
    }, "zai collection 2025/26")), /*#__PURE__*/React.createElement("dl", {
      className: "pd-spec"
    }, rows.map(s => /*#__PURE__*/React.createElement("div", {
      key: s.k,
      className: "pd-spec__row"
    }, /*#__PURE__*/React.createElement("dt", {
      className: "mono"
    }, s.k), /*#__PURE__*/React.createElement("dd", null, s.v))))));
  }
  return /*#__PURE__*/React.createElement("section", {
    className: "section pd-tech"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-tech__head"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display pd-tech__title"
  }, "Technical data"), /*#__PURE__*/React.createElement("span", {
    className: "mono pd-tech__src"
  }, "zai collection 2025/26")), /*#__PURE__*/React.createElement("div", {
    className: "pd-tech__scroll"
  }, /*#__PURE__*/React.createElement("table", {
    className: "pd-tech__table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "length"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "width front"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "width centre"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "width end"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "radius front"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "radius centre"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "radius end"), /*#__PURE__*/React.createElement("th", {
    className: "mono"
  }, "weight"))), /*#__PURE__*/React.createElement("tbody", null, p.table.map(r => /*#__PURE__*/React.createElement("tr", {
    key: r.l,
    className: r.l === len ? "is-on" : "",
    onClick: () => setLen(r.l)
  }, /*#__PURE__*/React.createElement("td", null, r.l, " cm"), /*#__PURE__*/React.createElement("td", null, r.w[0], " mm"), /*#__PURE__*/React.createElement("td", null, r.w[1], " mm"), /*#__PURE__*/React.createElement("td", null, r.w[2], " mm"), /*#__PURE__*/React.createElement("td", null, r.r[0], " m"), /*#__PURE__*/React.createElement("td", null, r.r[1], " m"), /*#__PURE__*/React.createElement("td", null, r.r[2], " m"), /*#__PURE__*/React.createElement("td", null, r.g, " g"))))))));
}
function Included({
  p
}) {
  if (!p.binding && !p.pack) return null;
  return /*#__PURE__*/React.createElement("section", {
    className: "section pd-inc"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container pd-inc__grid"
  }, p.binding && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "mono pd-inc__k"
  }, "binding"), /*#__PURE__*/React.createElement("p", null, p.binding)), p.pack && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "mono pd-inc__k"
  }, p.group === "ski" ? "included" : "good to know"), /*#__PURE__*/React.createElement("p", null, p.pack))));
}
function RelatedSkis({
  id
}) {
  var g = PRODUCTS[id].group;
  var seen = new Set([PRODUCTS[id].family]);
  var others = ORDER.filter(k => PRODUCTS[k].group === g).filter(k => {
    var f = PRODUCTS[k].family;
    if (k === id || seen.has(f)) return false;
    seen.add(f);
    return true;
  });
  var spread = [others[0], others[Math.floor(others.length / 2)], others[others.length - 1]].filter((k, i, a) => k && a.indexOf(k) === i).slice(0, 3);
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark pd-rel"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display pd-rel__title"
  }, "Also in the collection"), /*#__PURE__*/React.createElement("div", {
    className: "pd-rel__grid"
  }, spread.map(k => {
    var o = PRODUCTS[k];
    return /*#__PURE__*/React.createElement("a", {
      key: k,
      className: "pd-rel__card reveal",
      href: `Product.html?ski=${k}`
    }, /*#__PURE__*/React.createElement("div", {
      className: `pd-rel__img${o.img.endsWith(".jpg") ? " pd-rel__img--photo" : ""}`
    }, /*#__PURE__*/React.createElement("img", {
      src: o.img,
      alt: o.name
    })), /*#__PURE__*/React.createElement("div", {
      className: "pd-rel__row"
    }, /*#__PURE__*/React.createElement("h3", {
      className: "display pd-rel__name"
    }, o.name), /*#__PURE__*/React.createElement("span", {
      className: "mono"
    }, "CHF ", o.price.toLocaleString("de-CH"))), /*#__PURE__*/React.createElement("p", {
      className: "pd-rel__tag editorial"
    }, o.tagline));
  }))));
}
Object.assign(window, {
  ProductPage
});
})();

;(function(){
function EventsPage() {
  var [tweaks, setTweaks] = React.useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "events"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "events"
  }), /*#__PURE__*/React.createElement(EventsHero, null), /*#__PURE__*/React.createElement(Upcoming, null), /*#__PURE__*/React.createElement(Past, null), /*#__PURE__*/React.createElement(EventsCta, null), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
function EventsHero() {
  return /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero",
    style: {
      "--ctex-bg": "url('assets/exp-carve.jpg')",
      "--ctex-pos": "center 60%",
      "--ctex-size": "130%"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__bg",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "Events \xB7 season 2026"), /*#__PURE__*/React.createElement("span", null, "experience days \xB7 community \xB7 test days")), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "zai events."), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 where the zai community comes together")))));
}
var zaiEvents = window.ZAI_EVENTS;
var pastEvents = [{
  title: "zai Experience Days Germany",
  date: "3 June 2026",
  place: "Germany"
}, {
  title: "zai Experience Day Zurich",
  date: "24 July 2026",
  place: "Zurich"
}];
function Upcoming() {
  var [open, setOpen] = React.useState(null);
  // Events.html#event-<id> opens that event's details (used by the Home "Next event" card)
  React.useEffect(() => {
    var fromHash = () => {
      var h = (window.location.hash || "").replace(/^#event-/, "");
      var e = zaiEvents.find(x => x.id === h);
      if (e) setOpen(e);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  var close = () => {
    setOpen(null);
    if (/^#event-/.test(window.location.hash)) history.replaceState(null, "", window.location.pathname + (window.__route && window.__route.search || ""));
  };
  React.useEffect(() => {
    var onKey = ev => {
      if (ev.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return /*#__PURE__*/React.createElement("section", {
    className: "section ev-section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Upcoming events"), /*#__PURE__*/React.createElement("h2", {
    className: "display ev-head__title"
  }, "Exclusive zai experiences"), /*#__PURE__*/React.createElement("p", {
    className: "ev-head__lede"
  }, "Exclusive zai events, open by registration only. Each one is an invitation to come together with the zai community on the mountain.")), /*#__PURE__*/React.createElement("div", {
    className: "ev-grid"
  }, zaiEvents.map((e, i) => /*#__PURE__*/React.createElement("article", {
    key: e.title,
    className: "ev-card reveal",
    style: {
      transitionDelay: `${i * 80}ms`
    },
    onClick: () => setOpen(e)
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev-card__visual"
  }, /*#__PURE__*/React.createElement("img", {
    src: e.img,
    alt: "",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ev-card__date"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ev-card__d"
  }, e.d), /*#__PURE__*/React.createElement("span", {
    className: "ev-card__m"
  }, e.m)), /*#__PURE__*/React.createElement("img", {
    className: "ev-card__mark",
    src: window.__resources && window.__resources.logoStacked || "assets/zai-logo-stacked.svg",
    alt: "zai"
  })), /*#__PURE__*/React.createElement("div", {
    className: "ev-card__body"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono ev-card__cat"
  }, e.cat), /*#__PURE__*/React.createElement("h3", {
    className: "ev-card__title"
  }, e.title), /*#__PURE__*/React.createElement("div", {
    className: "ev-card__place"
  }, /*#__PURE__*/React.createElement("i", null), " ", e.place), e.meta && /*#__PURE__*/React.createElement("div", {
    className: "mono ev-card__meta"
  }, e.meta), e.body && /*#__PURE__*/React.createElement("p", {
    className: "ev-card__text"
  }, e.body), /*#__PURE__*/React.createElement("button", {
    className: "ev-card__go",
    onClick: ev => {
      ev.stopPropagation();
      setOpen(e);
    },
    "aria-label": `Open ${e.title}`
  }, "\u2192")))))), open && /*#__PURE__*/React.createElement(EventModal, {
    e: open,
    onClose: close
  }));
}
function EventModal({
  e,
  onClose
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "ev-modal",
    onClick: onClose
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__box",
    onClick: ev => ev.stopPropagation(),
    role: "dialog",
    "aria-label": e.title
  }, /*#__PURE__*/React.createElement("button", {
    className: "ev-modal__x",
    onClick: onClose,
    "aria-label": "Close"
  }, "\xD7"), /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__visual"
  }, /*#__PURE__*/React.createElement("img", {
    src: e.img,
    alt: "",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("img", {
    className: "ev-modal__mark",
    src: window.__resources && window.__resources.logoStacked || "assets/zai-logo-stacked.svg",
    alt: "zai"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__poster"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__poster-1"
  }, e.title.replace(/^zai /, "")), /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__poster-2"
  }, e.full))), /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__body"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono ev-modal__cat"
  }, e.cat), /*#__PURE__*/React.createElement("h3", {
    className: "ev-modal__title"
  }, e.title), /*#__PURE__*/React.createElement("div", {
    className: "ev-modal__meta"
  }, /*#__PURE__*/React.createElement("i", null), " ", e.full, " ", /*#__PURE__*/React.createElement("span", null, e.place)), e.body && /*#__PURE__*/React.createElement("p", {
    className: "ev-modal__text"
  }, e.body), /*#__PURE__*/React.createElement("a", {
    className: "ev-modal__btn",
    href: `mailto:info@zai.ch?subject=Registration%20%E2%80%94%20${encodeURIComponent(e.title)}`
  }, "Register"))));
}
function Past() {
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark ev-past"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow",
    style: {
      color: "rgba(245,241,232,0.62)"
    }
  }, "Past events"), /*#__PURE__*/React.createElement("ul", {
    className: "ev-past__list"
  }, pastEvents.map(p => /*#__PURE__*/React.createElement("li", {
    key: p.title,
    className: "ev-past__row"
  }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "ev-past__title"
  }, p.title), /*#__PURE__*/React.createElement("div", {
    className: "mono ev-past__meta"
  }, p.date, " \xB7 ", p.place)))))));
}
function EventsCta() {
  return /*#__PURE__*/React.createElement("section", {
    className: "section ev-cta"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container ev-cta__inner"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    className: "display ev-cta__title"
  }, "Not sure which pair to test?"), /*#__PURE__*/React.createElement("p", {
    className: "ev-cta__lede"
  }, "Answer six questions and we'll name the ski our craftsmen would hand you \u2014 then come and ski it.")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid ev-cta__btn",
    href: "Shop.html#quiz"
  }, "Find your ski \u2192"))));
}
Object.assign(window, {
  EventsPage
});
})();

;(function(){
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
var {
  useEffect,
  useRef,
  useState
} = React;
function AboutPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "about"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "about"
  }), /*#__PURE__*/React.createElement(AboutHero, null), /*#__PURE__*/React.createElement(AboutSections, null), /*#__PURE__*/React.createElement(Visit, null), /*#__PURE__*/React.createElement(Social, null), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
function AboutHero() {
  return /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero",
    style: {
      "--ctex-bg": "url('assets/about-development.jpg')",
      "--ctex-pos": "center 50%",
      "--ctex-size": "130%"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__bg",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "About \xB7 since 2003"), /*#__PURE__*/React.createElement("span", null, "Disentis \xB7 Appenzell \xB7 Spreitenbach")), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "about zai."), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 a pursuit of the essential")))));
}
function AboutSections() {
  var sections = [{
    id: "origin",
    title: "Origin",
    body: "zai was born from the dream of creating a ski that allows you to find your own line on the mountain. Since 2003, we pursue the idea of designing and manufacturing skis that allow you to experience a new kind of movement and a feeling of freedom in the snow — just like the jackdaws in the sky.",
    img: "assets/about-origin.jpg",
    imgAlt: "Bernina massif — black-and-white",
    side: "right",
    objectPosition: "center 50%"
  }, {
    id: "development",
    title: "Development",
    body: "In our zai Lab in Spreitenbach near Zurich, we constantly work on innovative materials, new shapes, and production processes. Exceptional materials such as green slate, Rofna porphyry gneiss, vulcanized pure natural rubber, and the zai-owned carbon fibre composite — protected as the brand zaiíra® — are used to manufacture zai skis.",
    img: "assets/about-development.jpg",
    imgAlt: "Hands arranging ski tip prototypes at the zai Lab",
    side: "left",
    objectPosition: "center 50%"
  }, {
    id: "research",
    title: "Research",
    body: "zai is on a quest to optimize ski performance and design. Together with the IWK at the HSR University of Applied Sciences in Rapperswil, Innosuisse, and the Aargau Innovation Center, zai drives technical innovation by combining product development with scientific research. We are building a data-driven snow model and let our data tell us what works best in the snow — future form coming directly from optimized function.",
    img: "assets/about-research.jpg",
    imgAlt: "Ski emerging from press in the zai Lab",
    side: "right",
    objectPosition: "center 50%"
  }, {
    id: "manufactory",
    title: "Manufactory",
    body: "Since 2018, zai skis are handcrafted in Appenzell under the leadership of Benedikt Germanier, with ski builders Andreas Dobler and Dano Waldburger from Timbaer — passionate skiers, all of them. In partnership with Blossom Ski from Gordona, Italy, zai manufactures its entry-level model, the zai Disruptor. Dual production with our joint-venture partner secures Swissness, local design, and expertise of the region's specialists.",
    img: "assets/about-manufactory.jpg",
    imgAlt: "CNC milling head shaping a zai ski",
    side: "left",
    objectPosition: "center 50%"
  }, {
    id: "apparel",
    title: "Apparel",
    body: "To complement our ski collection, we work with local producers and high-end designers to create ski clothing that combines style and function. With Polychromlab in Serfaus, Loro Piana wool, Zimmerli silk-and-merino baselayers, and the Herr Urs beanie knit in Turgi — every new zai product emerges from the smooth interplay between design, performance, and craftsmanship.",
    img: "assets/about-apparel.jpg",
    imgAlt: "zai outerwear sleeve detail",
    side: "right",
    objectPosition: "center 50%"
  }, {
    id: "growth",
    title: "Growth",
    body: "Collaborations with houses such as Saint Laurent, Moncler, Hublot, Bentley, and Zegna allow us to exchange experiences in design, material, and performance. Our collaborations have always been more like partnerships that allow both parties to develop their own competences in design and material expertise. In 2007, zai became the first ski brand in the world to manufacture skis from stone. In 2011, zai became the official ski of the FIS Alpine World Championships.",
    img: "assets/about-growth.jpg",
    imgAlt: "Saint Laurent × zai — skier with collab ski",
    side: "left",
    objectPosition: "center 30%"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "about-sections"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, sections.map((s, i) => /*#__PURE__*/React.createElement(SectionRow, _extends({
    key: s.id
  }, s, {
    index: i
  })))));
}
function SectionRow({
  id,
  title,
  body,
  img,
  imgAlt,
  side,
  placeholderLabel,
  placeholderTone,
  objectPosition,
  filter,
  index
}) {
  return /*#__PURE__*/React.createElement("article", {
    className: `abrow abrow--${side}`,
    id: id
  }, /*#__PURE__*/React.createElement("div", {
    className: "abrow__media reveal"
  }, img ? /*#__PURE__*/React.createElement("div", {
    className: "abrow__img"
  }, /*#__PURE__*/React.createElement("img", {
    src: img,
    alt: imgAlt,
    style: {
      objectPosition,
      filter
    }
  })) : /*#__PURE__*/React.createElement(Placeholder, {
    label: placeholderLabel,
    ratio: "1/1",
    tone: placeholderTone
  })), /*#__PURE__*/React.createElement("div", {
    className: "abrow__text reveal",
    style: {
      transitionDelay: "120ms"
    }
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display abrow__title"
  }, title), /*#__PURE__*/React.createElement("p", {
    className: "abrow__body"
  }, body)));
}
function Philosophy() {
  var tenets = [{
    n: "01",
    title: "Innovation & Design",
    body: "zai's visionary approach to product development is unparalleled. By pioneering new construction methods and combining traditional skills with cutting-edge technology, zai redefines the limits of ski design."
  }, {
    n: "02",
    title: "Materials & Quality",
    body: "zai uses the finest natural and high-tech materials in innovative ways. Wood, stone, natural rubber, and unique carbons are selected for durability and performance. A simple, functional, long-lasting aesthetic is created."
  }, {
    n: "03",
    title: "Performance & Movement",
    body: "zai puts movement at the heart of their innovations. The goal is always to optimize the energy flow and to create a symbiosis of people, movement, and external conditions. zai skis allow skiers to follow their own line on the mountain."
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section philosophy"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "philosophy__head reveal"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display philosophy__title"
  }, "zai philosophy")), /*#__PURE__*/React.createElement("div", {
    className: "philosophy__grid"
  }, tenets.map((t, i) => /*#__PURE__*/React.createElement("div", {
    key: t.n,
    className: "tenet reveal",
    style: {
      transitionDelay: `${i * 80}ms`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "display tenet__n"
  }, t.n), /*#__PURE__*/React.createElement("h3", {
    className: "tenet__t"
  }, t.title), /*#__PURE__*/React.createElement("p", {
    className: "tenet__b"
  }, t.body), /*#__PURE__*/React.createElement("div", {
    className: "tenet__rule",
    "aria-hidden": "true"
  }))))));
}
function Visit() {
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark exp"
  }, /*#__PURE__*/React.createElement("img", {
    src: "assets/exp-carve.jpg",
    alt: "",
    "aria-hidden": "true",
    className: "exp__bg"
  }), /*#__PURE__*/React.createElement("div", {
    className: "exp__veil"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container exp__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "exp__left reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow",
    style: {
      color: "var(--ivory)"
    }
  }, "Experience"), /*#__PURE__*/React.createElement("h2", {
    className: "display exp__title"
  }, "Try a pair on the mountain"), /*#__PURE__*/React.createElement("p", {
    className: "exp__lede"
  }, "Join us at a zai ski event to test our collection, or visit the lab to experience the zai spirit.")), /*#__PURE__*/React.createElement("div", {
    className: "exp__right reveal"
  }, /*#__PURE__*/React.createElement("div", {
    className: "exp__mini"
  }, /*#__PURE__*/React.createElement("div", {
    className: "exp__mini-info"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono exp__mini-k"
  }, "Next event \xB7 07.\u201310.12.2026"), /*#__PURE__*/React.createElement("div", {
    className: "display exp__mini-t"
  }, "zai Ski Experience Days"), /*#__PURE__*/React.createElement("div", {
    className: "editorial exp__mini-s"
  }, "Hotel Chasa Montana, Samnaun")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid exp__mini-cta",
    href: "Events.html"
  }, "See events \u2192"))))));
}
function Social() {
  var shots = [{
    src: "assets/journal-wool-group.jpg",
    alt: "Skiers resting on rocks with zai skis",
    span: "tall"
  }, {
    src: "assets/philo-innovation.jpg",
    alt: "Slate elements laid out on a workbench"
  }, {
    src: "assets/quiz-corvatsch.jpg",
    alt: "Ski tourers on the Corvatsch ridge"
  }, {
    src: "assets/ski-stone-slate-binding.jpg",
    alt: "Stone Slate binding detail",
    span: "tall"
  }, {
    src: "assets/journal-marble-2.jpg",
    alt: "Marble ski surface"
  }, {
    src: "assets/event-corvatsch-carve.jpg",
    alt: "A skier carving through deep snow"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section social"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "social__head reveal"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "mono social__eyebrow"
  }, "Instagram \xB7 @zaiski"), /*#__PURE__*/React.createElement("h2", {
    className: "display social__title"
  }, "Follow us on Instagram")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--solid social__cta",
    href: "https://www.instagram.com/zaiski",
    target: "_blank",
    rel: "noreferrer"
  }, "Follow zai \u2192"))), /*#__PURE__*/React.createElement("div", {
    className: "social__grid"
  }, shots.map((s, i) => /*#__PURE__*/React.createElement("a", {
    key: i,
    className: "social__cell reveal" + (s.span === "tall" ? " social__cell--tall" : ""),
    style: {
      transitionDelay: `${i * 50}ms`
    },
    href: "https://www.instagram.com/zaiski",
    target: "_blank",
    rel: "noreferrer"
  }, /*#__PURE__*/React.createElement("img", {
    src: s.src,
    alt: s.alt,
    loading: "lazy"
  }))))));
}
Object.assign(window, {
  AboutPage
});
})();

;(function(){
var {
  useEffect,
  useRef,
  useState
} = React;
function StoryPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "jp"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "story"
  }), /*#__PURE__*/React.createElement(JpHero, null), /*#__PURE__*/React.createElement(Featured, null), /*#__PURE__*/React.createElement(Archive, null), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
function JpHero() {
  return /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero",
    style: {
      "--ctex-bg": "url('assets/journal-cellulose.jpg')",
      "--ctex-pos": "center 45%",
      "--ctex-size": "130%"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__bg",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "Journal \xB7 MMXXVI")), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "the zai journal."), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 stories from the atelier")))));
}
var FEATURED = {
  cat: "Insights",
  date: "Nov 20, 2025",
  read: "6 min read",
  title: "Three Questions for Christian Seiler",
  dek: "On time, silence, and the next pair — a conversation in the zai Lab with one of the team's longest-standing voices. Christian sits on the long ash table, rolls a strip of titanal between his fingers, and reminds us why patience is a material like any other.",
  img: "assets/seiler-benedikt-lab.jpg",
  objectPos: "center 35%",
  author: "Lea Hartmann",
  no: "no. 048"
};
var ARCHIVE = [{
  id: "cellulose",
  cat: "Material",
  date: "Sep 04, 2025",
  title: "Cellulose instead of carbon: a new era in ski design",
  excerpt: "The lab in Spreitenbach tests a plant-based replacement for one of skiing's most reliable composites.",
  tone: "ivory",
  img: "assets/journal-cellulose.jpg"
}, {
  id: "20-years",
  cat: "Anniversary",
  date: "Aug 12, 2025",
  title: "zai — a pioneer for 20 years",
  excerpt: "Two decades, one philosophy. A short look back at where we started and what stayed the same.",
  tone: "dark",
  img: "assets/journal-20-years.jpg"
}, {
  id: "marble-2",
  cat: "Craft",
  date: "Jun 18, 2025",
  title: "A Ski from Marble (Part 2)",
  excerpt: "Bonding a slab of stone to a moving object. The press, the press, and the press again.",
  tone: "ochre",
  img: "assets/journal-marble-2.jpg"
}, {
  id: "wool",
  cat: "Apparel",
  date: "May 02, 2025",
  title: "The natural power of wool",
  excerpt: "Loro Piana, Zimmerli, Polychromlab — three houses, one idea. Why we keep returning to the fibre.",
  tone: "glacier",
  img: "assets/journal-wool.jpg"
}, {
  id: "culture",
  cat: "Community",
  date: "Mar 21, 2025",
  title: "Living the zai ski culture together",
  excerpt: "Notes from a season of zai owners' weekends — Corvatsch, Disentis, Andermatt.",
  tone: "ivory"
}, {
  id: "marble-1",
  cat: "Craft",
  date: "Feb 14, 2025",
  title: "A Ski from Marble (Part 1)",
  excerpt: "How a quarried block of Carrara becomes a chord. Beginning the most stubborn ski we make.",
  tone: "dark"
}, {
  id: "hint",
  cat: "Design",
  date: "Jan 09, 2025",
  title: "How do you create a hint of nothing?",
  excerpt: "Negative space, the absent edge, and the quiet line. A short essay on subtraction.",
  tone: "ochre"
}, {
  id: "perfect",
  cat: "Essay",
  date: "Dec 02, 2024",
  title: "The search for the perfect ski",
  excerpt: "A ski cannot be perfect. The search is the point. Twenty-two years of trying not to arrive.",
  tone: "glacier"
}];
function Featured() {
  return /*#__PURE__*/React.createElement("section", {
    className: "jp-featured"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-featured__head reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono jp-featured__tag"
  }, "\u2014 Featured story")), /*#__PURE__*/React.createElement("a", {
    className: "jp-featured__card reveal",
    href: "#"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-featured__img"
  }, /*#__PURE__*/React.createElement("img", {
    src: FEATURED.img,
    alt: FEATURED.title,
    style: {
      objectPosition: FEATURED.objectPos
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "jp-featured__body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-featured__meta mono"
  }, /*#__PURE__*/React.createElement("span", null, FEATURED.cat), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", null, FEATURED.date), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", null, FEATURED.read), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true"
  }, "\xB7"), /*#__PURE__*/React.createElement("span", null, FEATURED.no)), /*#__PURE__*/React.createElement("h2", {
    className: "display jp-featured__title"
  }, FEATURED.title), /*#__PURE__*/React.createElement("p", {
    className: "jp-featured__dek"
  }, FEATURED.dek), /*#__PURE__*/React.createElement("div", {
    className: "jp-featured__foot"
  }, /*#__PURE__*/React.createElement("span", {
    className: "editorial jp-featured__author"
  }, "By ", FEATURED.author), /*#__PURE__*/React.createElement("span", {
    className: "mono jp-featured__cta"
  }, "Read the story \u2192"))))));
}
function Archive() {
  return /*#__PURE__*/React.createElement("section", {
    className: "jp-archive"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-archive__head reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono jp-archive__tag"
  }, "\u2014 Archive \xB7 ", ARCHIVE.length, " stories"), /*#__PURE__*/React.createElement("h2", {
    className: "display jp-archive__title"
  }, "All stories")), /*#__PURE__*/React.createElement("div", {
    className: "jp-archive__grid"
  }, ARCHIVE.map((s, i) => /*#__PURE__*/React.createElement("a", {
    key: s.id,
    href: "#",
    className: "jp-card reveal",
    style: {
      transitionDelay: `${i % 4 * 80}ms`
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-card__img"
  }, s.img ? /*#__PURE__*/React.createElement("div", {
    className: "jp-card__photo",
    style: {
      aspectRatio: "4/3"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: s.img,
    alt: s.title
  })) : /*#__PURE__*/React.createElement(Placeholder, {
    label: s.title,
    ratio: "4/3",
    tone: s.tone
  })), /*#__PURE__*/React.createElement("div", {
    className: "jp-card__body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "jp-card__meta mono"
  }, /*#__PURE__*/React.createElement("span", null, s.cat), /*#__PURE__*/React.createElement("span", null, s.date)), /*#__PURE__*/React.createElement("h3", {
    className: "editorial jp-card__title"
  }, s.title), /*#__PURE__*/React.createElement("p", {
    className: "jp-card__excerpt"
  }, s.excerpt), /*#__PURE__*/React.createElement("span", {
    className: "mono jp-card__cta"
  }, "Read \u2192")))))));
}
Object.assign(window, {
  StoryPage
});
})();

;(function(){
var {
  useEffect,
  useState
} = React;
var DEALERS = [{
  "r": "Europe",
  "c": "Austria",
  "n": "Intersport Gruber / Arno Gruber Sport & Mode GmbH",
  "a": "Maibrunnenweg 2",
  "city": "AT-9546 Bad Kleinkirchheim",
  "w": "www.sport-gruber.at",
  "e": "",
  "p": "+43 4240 346 0"
}, {
  "r": "Europe",
  "c": "Austria",
  "n": "Sport Lohmann",
  "a": "Gurglerstrasse 108",
  "city": "AT-6456 Obergurgl/Tirol",
  "w": "www.sportlohmann.at",
  "e": "lohmann@lohmann.at",
  "p": "+43 664 22 68 450"
}, {
  "r": "Europe",
  "c": "Austria",
  "n": "Patscheider Sport GmbH",
  "a": "Untere Dorfstrasse 27",
  "city": "AT-6534 Serfaus",
  "w": "www.patscheider.com",
  "e": "",
  "p": "+43 5476 6202"
}, {
  "r": "Europe",
  "c": "Austria",
  "n": "Jennewein Pure Sports",
  "a": "Dorfstrasse 2",
  "city": "AT-6580 St. Anton",
  "w": "www.sport-jennewein.com",
  "e": "office@sport-jennewein.com",
  "p": "+43 5446 28 300"
}, {
  "r": "Europe",
  "c": "Austria",
  "n": "Strolz GmbH",
  "a": "Im Dorf 116",
  "city": "AT-6764 Lech",
  "w": "www.strolz.at",
  "e": "",
  "p": "+43 5583 2361-0"
}, {
  "r": "Europe",
  "c": "Austria",
  "n": "Nora Pure Sports",
  "a": "Hernalser Gürtel 33",
  "city": "AT-1170 Wien",
  "w": "www.norasports.at",
  "e": "",
  "p": "+43 1 403 44 93"
}, {
  "r": "Europe",
  "c": "Bulgaria",
  "n": "MAXSport (Hotel Kempinski Grand Arena)",
  "a": "",
  "city": "BG-2770 Bansko",
  "w": "www.maxsport-bg.com",
  "e": "",
  "p": "+359 0898 637651"
}, {
  "r": "Europe",
  "c": "Bulgaria",
  "n": "DIMU GROUP LTD",
  "a": "36 Kniaginia Klementina str - ap. 23",
  "city": "BG-1416 Sofia",
  "w": "",
  "e": "",
  "p": "+359 890309999"
}, {
  "r": "Europe",
  "c": "Bulgaria",
  "n": "Namaste 1992 Ltd.",
  "a": "Arch Yordan Milanov Street 26b",
  "city": "BG-1164 Sofia",
  "w": "",
  "e": "",
  "p": "+35 92 866 93 67"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "Harfa Sport Gerberos spol. S.r.o.",
  "a": "Ceskomoravska 44",
  "city": "CZ-19000 Praha 9",
  "w": "www.harfasport.cz",
  "e": "",
  "p": "+420 284 811 212"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "Montana Sport",
  "a": "Krizeneckého nám. 990",
  "city": "CZ-15200 Praha 5",
  "w": "www.montanasport.cz",
  "e": "",
  "p": "+420 222 741 430"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "Ski&Golf",
  "a": "Herspicka 814/5",
  "city": "CZ-63900 Brno",
  "w": "www.ski-golf.cz",
  "e": "",
  "p": "+420 543 214 421"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "zai boutique – Hotel Savoy",
  "a": "Bedrichov 21",
  "city": "CZ-54351 Spindleruv Mlyn",
  "w": "www.lyzezai.cz",
  "e": "",
  "p": "+420 734 490 736"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "Performance Sport Shop - Svaty Petr",
  "a": "Spindleruv Mlyn 281",
  "city": "CZ-543 51 Spindleruv Mlyn",
  "w": "summit-sport.cz",
  "e": "",
  "p": "+420 770 160 472"
}, {
  "r": "Europe",
  "c": "Czech Republic",
  "n": "Boutique Mountain Fashion - Center",
  "a": "Spindleruv Mlyn 152",
  "city": "CZ-543 51 Spindleruv Mlyn",
  "w": "summit-sport.cz",
  "e": "",
  "p": "+420 770 160 472"
}, {
  "r": "Europe",
  "c": "France",
  "n": "Chaudanne Sport",
  "a": "144 Rue des Jeux Olympiques",
  "city": "FR-73550 Meribel",
  "w": "www.chaudanne-sport.com",
  "e": "philippe@chaudanne.com",
  "p": ""
}, {
  "r": "Europe",
  "c": "France",
  "n": "Boutique zai (Hotel Les Suites de la Pontiniere)",
  "a": "Rue de Planteret",
  "city": "FR-73120 Courchevel",
  "w": "",
  "e": "",
  "p": "+33 4 79 08 23 51"
}, {
  "r": "Europe",
  "c": "France",
  "n": "Georges Mauduit",
  "a": "Gallerie des Gentianes",
  "city": "FR-73550 Meribel",
  "w": "www.mauduitsports.com",
  "e": "",
  "p": "+33 479 08 63 08"
}, {
  "r": "Europe",
  "c": "France",
  "n": "L'Atelier",
  "a": "Rue Park City",
  "city": "FR-73120 Courchevel",
  "w": "www.atelier-courchevel.com",
  "e": "",
  "p": "+33 687 82 13 19"
}, {
  "r": "Europe",
  "c": "Germany",
  "n": "Sport Armin",
  "a": "Lange Strasse 66-68",
  "city": "DE-79183 Waldkirch",
  "w": "www.sportarmin.de",
  "e": "",
  "p": "+49 7681 6237"
}, {
  "r": "Europe",
  "c": "Germany",
  "n": "SKI-MAN Sportfachversand",
  "a": "Pulvermühlweg 91½",
  "city": "DE-87439 Kempten (Allgäu)",
  "w": "www.ski-man.de",
  "e": "",
  "p": "+49 831 540944-1"
}, {
  "r": "Europe",
  "c": "Germany",
  "n": "Sport Förg Friedberg",
  "a": "Hans-Seemüller-Strasse 3",
  "city": "DE-86316 Friedberg",
  "w": "www.foerg.de",
  "e": "",
  "p": "+49 821 906 210"
}, {
  "r": "Europe",
  "c": "Germany",
  "n": "Sven Renz",
  "a": "Neuturmstraße 5",
  "city": "DE-80331 München",
  "w": "www.svenrenz.cc",
  "e": "",
  "p": "+49 89 622 8688 22"
}, {
  "r": "Europe",
  "c": "Germany",
  "n": "Schuh und Sport Konrad",
  "a": "Judengasse 6",
  "city": "DE-88422 Bad Buchau",
  "w": "www.sport-konrad.com",
  "e": "info@sport-konrad.de",
  "p": "+49 7582 8900"
}, {
  "r": "Europe",
  "c": "Italy",
  "n": "Polo Sport SRL",
  "a": "Via Piero Capponi 1",
  "city": "IT-20145 Milano",
  "w": "www.polosport.it",
  "e": "",
  "p": "+39 0248 003 261"
}, {
  "r": "Europe",
  "c": "Italy",
  "n": "Livio Sport",
  "a": "Piazza Cesare Battisti 2",
  "city": "IT-38035 Moena",
  "w": "www.liviosport.it",
  "e": "",
  "p": "+39 0462 573 368"
}, {
  "r": "Europe",
  "c": "Italy",
  "n": "Sport Kostner / NEXUS",
  "a": "Via Col Alt 90",
  "city": "IT-39033 Corvara / Badia",
  "w": "www.sportkostner.com",
  "e": "info@sportkostner.com",
  "p": "+39 0471 836933"
}, {
  "r": "Europe",
  "c": "Italy",
  "n": "VERTIGO",
  "a": "Via dala Gesa 555",
  "city": "IT-23030 Livigno",
  "w": "www.vertigolivigno.com",
  "e": "",
  "p": "+39 0342 997 468"
}, {
  "r": "Europe",
  "c": "Italy",
  "n": "Zinermann Sporting Soc. Heralc S.r.l",
  "a": "Via Plan 21/H",
  "city": "IT-23030 Livigno",
  "w": "www.zinermann.it",
  "e": "ermanno@zinermann.it",
  "p": ""
}, {
  "r": "Europe",
  "c": "Netherlands",
  "n": "Skicenter Edelweiss",
  "a": "Rinaldostraat 8",
  "city": "NL-6935 CP Dieren",
  "w": "www.skicenter-edelweiss.nl",
  "e": "info@skicenter-edelweiss.nl",
  "p": "+31 61 235 8596"
}, {
  "r": "Europe",
  "c": "Netherlands",
  "n": "Austria Sport Amsterdam",
  "a": "Koningin Wilhelminaplein 13",
  "city": "NL-1062 HH Amsterdam",
  "w": "www.austriasport.nl",
  "e": "info@austriasport.nl",
  "p": "+31 20 772 4960"
}, {
  "r": "Europe",
  "c": "Netherlands",
  "n": "Austria Sport Malden",
  "a": "Rijksweg 20",
  "city": "NL-6581 EK Malden",
  "w": "www.austriasport.nl",
  "e": "info@austriasport.nl",
  "p": "+31 24 323 6037"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Hari Sport",
  "a": "Dorfstrasse 17",
  "city": "CH-3715 Adelboden",
  "w": "www.harisport.ch",
  "e": "",
  "p": "+41 33 673 02 70"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Andermatt Sedrun Sport AG / Gleis 0 – Sports and Rental",
  "a": "Bahnhofplatz 3",
  "city": "CH-6490 Andermatt",
  "w": "www.andermatt-sedrun-disentis.ch",
  "e": "info@gleis0andermatt.ch",
  "p": "+41 58 211 67 10"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Alex Sports",
  "a": "Rue de Prado 31",
  "city": "CH-3963 Crans-sur-Sierre",
  "w": "www.alexsports.ch",
  "e": "",
  "p": "+41 27 481 40 61"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Oberlin Sport GmbH",
  "a": "Firststrasse 2",
  "city": "CH-8835 Feusisberg",
  "w": "www.oberlinsport.ch",
  "e": "",
  "p": "+41 44 784 00 20"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Hofstetter Sport SA",
  "a": "50 route de Thonon",
  "city": "CH-1222 Vésenaz",
  "w": "www.hofstetter-sport.ch",
  "e": "",
  "p": "+41 58 330 30 11"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Edelweiss Sport",
  "a": "Chalet Les Arcades",
  "city": "CH-3780 Gstaad",
  "w": "www.edelweisssport.ch",
  "e": "",
  "p": "+41 33 744 50 05"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Silver Sport, Alpina Gstaad",
  "a": "Alpinastrasse 23",
  "city": "CH-3780 Gstaad",
  "w": "www.silversport.ch",
  "e": "",
  "p": "+41 33 748 10 25"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Silver Sport, Gstaad Palace",
  "a": "Palacestrasse 28",
  "city": "CH-3780 Gstaad",
  "w": "www.silversport.ch",
  "e": "",
  "p": "+41 33 748 30 33"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Silver Sport, Grand Hotel Park",
  "a": "Wispilenstrasse 29",
  "city": "CH-3780 Gstaad",
  "w": "www.silversport.ch",
  "e": "",
  "p": "+41 33 748 17 30"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Premier Alpine Center",
  "a": "Complex Mer de Glace",
  "city": "CH-1997 Haute Nendaz",
  "w": "www.premieralpinecentre.com",
  "e": "",
  "p": "+41 79 290 62 75"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Lutz Sport GmbH",
  "a": "St. Gallerstrasse 53",
  "city": "CH-9100 Herisau",
  "w": "www.lutzsport.ch",
  "e": "",
  "p": "+41 71 352 36 77"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Bardill Sport",
  "a": "Landstrasse 185",
  "city": "CH-7250 Klosters",
  "w": "www.bardill-sport.ch",
  "e": "",
  "p": "+41 81 422 10 40"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Meini Sport und Mode",
  "a": "Via Murschetg 41 - Rocksresort",
  "city": "CH-7032 Laax",
  "w": "www.meini.ch",
  "e": "",
  "p": "+41 81 936 62 00"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Pesko Sport AG",
  "a": "Voa Principala 56",
  "city": "CH-7078 Lenzerheide",
  "w": "www.pesko.ch",
  "e": "",
  "p": "+41 81 385 10 10"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Balmelli Sport",
  "a": "Via Pioda 10",
  "city": "CH-6900 Lugano",
  "w": "",
  "e": "",
  "p": "+41 91 923 58 67"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Franco Cavegn",
  "a": "Im Zogg 1",
  "city": "CH-7304 Maienfeld",
  "w": "www.francocavegn.ch",
  "e": "",
  "p": "+41 79 231 31 32"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Silver Sport / Apto GmbH",
  "a": "Rue de Village 50",
  "city": "CH-1659 Rougemont",
  "w": "www.silversport.ch",
  "e": "",
  "p": "+41 26 925 80 50"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Zegg Geschäfte AG, Sport und Mode",
  "a": "Dorfstrasse 12",
  "city": "CH-7563 Samnaun Dorf",
  "w": "www.zegg.ch",
  "e": "",
  "p": "+41 81 868 57 57"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – Silvaplana-Surlej",
  "a": "Via dal Corvatsch 29",
  "city": "CH-7513 Silvaplana-Surlej",
  "w": "www.skiservice-corvatsch.ch",
  "e": "",
  "p": "+41 81 838 77 77"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – Kempinski Grand Hotel des Bains",
  "a": "Via Mezdi 27",
  "city": "CH-7500 St. Moritz",
  "w": "www.skiservice-corvatsch.ch",
  "e": "",
  "p": "+41 81 838 30 89"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – Engadin St. Moritz",
  "a": "Bergstation Corviglia",
  "city": "CH-7500 St. Moritz",
  "w": "www.skiservice-corvatsch.ch",
  "e": "",
  "p": "+41 81 832 18 41"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – St. Moritz",
  "a": "Via Stredas 11",
  "city": "CH-7500 St. Moritz",
  "w": "www.skiservice-corvatsch.ch",
  "e": "",
  "p": "+41 81 838 77 88"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – Badrutt's Palace Hotel",
  "a": "Via Serlas 27",
  "city": "CH-7500 St. Moritz",
  "w": "",
  "e": "",
  "p": "+41 81 833 75 85"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Skiservice Corvatsch – Hotel Carlton",
  "a": "Via J. Badrutt 11",
  "city": "CH-7500 St. Moritz",
  "w": "www.skiservice-corvatsch.ch",
  "e": "",
  "p": "+41 81 836 70 05"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Evasion Sport",
  "a": "Rte du Golf 1",
  "city": "CH-1939 Verbier",
  "w": "www.ski-shop.ch",
  "e": "",
  "p": "+41 27 771 20 47"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Molitor Sport",
  "a": "Dorfstrasse",
  "city": "CH-3823 Wengen",
  "w": "www.molitor.ch",
  "e": "",
  "p": "+41 33 855 21 31"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Bayard Sport und Fashion",
  "a": "Bahnhofstrasse 35",
  "city": "CH-3920 Zermatt",
  "w": "www.bayardzermatt.ch",
  "e": "",
  "p": "+41 27 966 49 60"
}, {
  "r": "Europe",
  "c": "Switzerland",
  "n": "Och Sport",
  "a": "Bahnhofstrasse 56",
  "city": "CH-8021 Zürich",
  "w": "www.ochsport.ch",
  "e": "",
  "p": "+41 44 215 21 21"
}, {
  "r": "Europe",
  "c": "United Kingdom",
  "n": "Snow and Rock Sports Ltd.",
  "a": "2 Thornberry Way",
  "city": "GB-GU1 1QB Guildford",
  "w": "www.snowandrock.com",
  "e": "",
  "p": "+44 0207 173 6476"
}, {
  "r": "North America",
  "c": "Canada",
  "n": "Skiis & Biikes",
  "a": "Marketplace",
  "city": "V0N 1B4 Whistler",
  "w": "www.skiisandbiikes.com",
  "e": "",
  "p": "+1 604 905 4100"
}, {
  "r": "North America",
  "c": "Canada",
  "n": "Skiis & Biikes",
  "a": "1945 Dundas Street East",
  "city": "L4X 2T8 Mississauga, Ontario",
  "w": "www.skiisandbiikes.com",
  "e": "",
  "p": "+1 905 896 1206"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Crosson Ski LLC",
  "a": "12628 Interurban Avenue South, Building C Suite 130",
  "city": "98168 Tukwila, WA",
  "w": "www.crossonski.com",
  "e": "info@theswissness.com",
  "p": "+1 206 488 1261"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Sun Valley Co. Pete Lanes River Run",
  "a": "520 Serenade Lane",
  "city": "83340 Ketchum, Idaho",
  "w": "www.sunvalley.com",
  "e": "",
  "p": "+1 888 490 5950"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Gorsuch Park City",
  "a": "355 Main Street",
  "city": "84060 Park City",
  "w": "www.gorsuch.com",
  "e": "",
  "p": "+1 435 731 8051"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Gorsuch Aspen",
  "a": "601 E. Dean Street",
  "city": "81611 Aspen",
  "w": "www.gorsuch.com",
  "e": "",
  "p": "+1 970 925 3203"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Performance Ski Aspen",
  "a": "408 S. Hunter Street",
  "city": "81611 Aspen",
  "w": "www.performancesports.net",
  "e": "",
  "p": "+1 970 925 8657"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Gorsuch Beaver Creek",
  "a": "Park Hyatt Promenade",
  "city": "81620 Beaver Creek",
  "w": "www.gorsuch.com",
  "e": "",
  "p": "+1 970 949 7115"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Gorsuch Vail",
  "a": "Gore Creek Drive",
  "city": "81657 Vail",
  "w": "www.gorsuch.com",
  "e": "bschoff@gorsuchltd.net",
  "p": "+1 970 476 2294"
}, {
  "r": "North America",
  "c": "United States",
  "n": "Gorsuch Keystone",
  "a": "Buffalo Lodge",
  "city": "80435 Keystone",
  "w": "www.gorsuch.com",
  "e": "",
  "p": "+1 970 262 0459"
}, {
  "r": "Asia",
  "c": "Azerbaijan",
  "n": "Rich Sport Azerbaijan",
  "a": "Tufandag Mountain Resort",
  "city": "AZ-1025 Qebele",
  "w": "",
  "e": "",
  "p": "+994 50 700 66 11"
}, {
  "r": "Asia",
  "c": "Hong Kong",
  "n": "GURUS Limited",
  "a": "8 Cheong Ming Street, Happy Valley",
  "city": "Hong Kong",
  "w": "www.gurus.hk",
  "e": "",
  "p": "+852 2891 0138"
}, {
  "r": "Asia",
  "c": "South Korea",
  "n": "OGASAKA KOREA Co. LTD",
  "a": "Bando B/D 129 Saimdang-ro 17-gil, Seocho-gu",
  "city": "06632 Seoul",
  "w": "www.ogasaka.kr",
  "e": "",
  "p": ""
}];
var REGIONS = ["Europe", "North America", "Asia"];
var slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Height of the fixed nav plus the sticky country bar
function stickyOffset() {
  var nav = document.querySelector(".nav");
  var bar = document.querySelector(".dealer__jump");
  return (nav ? nav.offsetHeight : 66) + (bar ? bar.offsetHeight : 0);
}
function jumpTo(id) {
  var el = document.getElementById(id);
  if (!el) return;
  window.scrollTo({
    top: el.getBoundingClientRect().top + window.scrollY - stickyOffset() - 8,
    behavior: "smooth"
  });
}
function DealerPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  var byRegion = REGIONS.map(r => {
    var list = DEALERS.filter(d => d.r === r);
    var countries = [...new Set(list.map(d => d.c))];
    return {
      r,
      countries: countries.map(c => ({
        c,
        items: list.filter(d => d.c === c)
      }))
    };
  });
  var allCountries = byRegion.flatMap(g => g.countries.map(x => x.c));
  var [active, setActive] = useState(allCountries[0]);
  var [navH, setNavH] = useState(66);
  var railRef = React.useRef(null);

  // Track the country in view; keep the sticky bar under the fixed nav
  useEffect(() => {
    var onScroll = () => {
      var nav = document.querySelector(".nav");
      if (nav) setNavH(nav.offsetHeight);
      var line = stickyOffset() + 40;
      var cur = allCountries[0];
      // In page order: a region heading opens that region (its first country), then each country
      for (var g of byRegion) {
        var rEl = document.getElementById("r-" + slug(g.r));
        if (rEl && rEl.getBoundingClientRect().top <= line) cur = g.countries[0].c;
        for (var {
          c
        } of g.countries) {
          var el = document.getElementById("c-" + slug(c));
          if (el && el.getBoundingClientRect().top <= line) cur = c;
        }
      }
      setActive(cur);
    };
    window.addEventListener("scroll", onScroll, {
      passive: true
    });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Region that is expanded in the bar: follows the country in view
  var regionOf = c => (DEALERS.find(d => d.c === c) || {}).r;
  var openRegion = regionOf(active);

  // Keep the active country visible inside the expanded region's strip
  var prevRegion = React.useRef(openRegion);
  useEffect(() => {
    // Wait for the expand/collapse animation when the region changes
    var wait = prevRegion.current !== openRegion ? 560 : 0;
    prevRegion.current = openRegion;
    var t = setTimeout(() => {
      var rail = railRef.current;
      var group = rail && rail.querySelector(".is-open");
      var strip = group && group.querySelector(".dealer__jump-countries");
      var btn = strip && strip.querySelector(".is-on");
      if (!btn) return;
      // Wide screens scroll the country strip; phones scroll the whole bar
      var sc = strip.scrollWidth > strip.clientWidth + 1 ? strip : rail;
      var isFirst = strip.querySelector(".dealer__jump-btn") === btn;
      var r = sc.getBoundingClientRect(),
        b = btn.getBoundingClientRect();
      var anchor = isFirst && sc === rail ? group.getBoundingClientRect() : b;
      if (isFirst && sc === strip) {
        strip.scrollTo({
          left: 0,
          behavior: "smooth"
        });
        return;
      }
      if (anchor.left >= r.left && b.right <= r.right - 32) return;
      sc.scrollTo({
        left: Math.max(0, sc.scrollLeft + (anchor.left - r.left) - 16),
        behavior: "smooth"
      });
    }, wait);
    return () => clearTimeout(t);
  }, [active]);
  return /*#__PURE__*/React.createElement("div", {
    className: "info dealer"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "dealer"
  }), /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "Dealers \xB7 worldwide")), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "find a zai dealer"), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 You can purchase zai skis at different ski stores around the world"))))), /*#__PURE__*/React.createElement("nav", {
    className: "dealer__jump",
    style: {
      top: navH
    },
    "aria-label": "Countries"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "dealer__jump-rail",
    ref: railRef
  }, byRegion.map(g => {
    var open = openRegion === g.r;
    return /*#__PURE__*/React.createElement("div", {
      key: g.r,
      className: `dealer__jump-group${open ? " is-open" : ""}`
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      className: "dealer__jump-region",
      "aria-expanded": open,
      onClick: () => jumpTo("r-" + slug(g.r))
    }, /*#__PURE__*/React.createElement("span", null, g.r), /*#__PURE__*/React.createElement("svg", {
      className: "dealer__jump-chev",
      width: "10",
      height: "10",
      viewBox: "0 0 10 10",
      "aria-hidden": "true"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M3.5 1.5 7 5l-3.5 3.5",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.2"
    }))), /*#__PURE__*/React.createElement("div", {
      className: "dealer__jump-countries",
      "aria-hidden": !open
    }, g.countries.map(({
      c
    }) => /*#__PURE__*/React.createElement("button", {
      key: c,
      type: "button",
      tabIndex: open ? 0 : -1,
      className: `dealer__jump-btn${active === c ? " is-on" : ""}`,
      onClick: () => jumpTo("c-" + slug(c))
    }, c))));
  })))), byRegion.map(g => /*#__PURE__*/React.createElement("section", {
    key: g.r,
    id: "r-" + slug(g.r),
    className: "section dealer__region"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "display dealer__region-title"
  }, g.r), g.countries.map(({
    c,
    items
  }) => /*#__PURE__*/React.createElement("div", {
    key: c,
    id: "c-" + slug(c),
    className: "dealer__country"
  }, /*#__PURE__*/React.createElement("div", {
    className: "dealer__country-head"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "dealer__country-title"
  }, c), /*#__PURE__*/React.createElement("span", {
    className: "mono dealer__count"
  }, String(items.length).padStart(2, "0"))), /*#__PURE__*/React.createElement("div", {
    className: "dealer__grid"
  }, items.map((d, i) => /*#__PURE__*/React.createElement("article", {
    key: c + i,
    className: "dealer__card"
  }, /*#__PURE__*/React.createElement("h4", {
    className: "dealer__name"
  }, d.n), /*#__PURE__*/React.createElement("p", {
    className: "dealer__addr"
  }, d.a && /*#__PURE__*/React.createElement(React.Fragment, null, d.a, /*#__PURE__*/React.createElement("br", null)), d.city), /*#__PURE__*/React.createElement("div", {
    className: "dealer__links"
  }, d.w && /*#__PURE__*/React.createElement("a", {
    href: "https://" + d.w.replace(/^https?:\/\//, ""),
    target: "_blank",
    rel: "noopener noreferrer"
  }, d.w.replace(/^www\./, "")), d.e && /*#__PURE__*/React.createElement("a", {
    href: "mailto:" + d.e
  }, d.e), d.p && /*#__PURE__*/React.createElement("span", null, d.p)))))))))), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
Object.assign(window, {
  DealerPage
});
})();

;(function(){
var {
  useState
} = React;
function ShippingPage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "info shipping"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "shipping"
  }), /*#__PURE__*/React.createElement("section", {
    className: "ctex-hero"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container ctex-hero__inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__top"
  }, /*#__PURE__*/React.createElement("span", null, "Service \xB7 shipping")), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__row"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h1", {
    className: "ctex-hero__title reveal"
  }, "shipping"), /*#__PURE__*/React.createElement("div", {
    className: "ctex-hero__strap"
  }, "\u2014 delivery, costs and tracking"))))), /*#__PURE__*/React.createElement("section", {
    className: "section"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container ship__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ship__block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono ship__label"
  }, "Carriers"), /*#__PURE__*/React.createElement("div", {
    className: "ship__body"
  }, /*#__PURE__*/React.createElement("h2", null, "Who delivers your order"), /*#__PURE__*/React.createElement("div", {
    className: "ship__carriers"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ship__carrier"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "Within Switzerland"), /*#__PURE__*/React.createElement("div", null, "Planzer Paketdienst or Swiss Post")), /*#__PURE__*/React.createElement("div", {
    className: "ship__carrier"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "Outside Switzerland"), /*#__PURE__*/React.createElement("div", null, "W\xFCrth"))))), /*#__PURE__*/React.createElement("div", {
    className: "ship__block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono ship__label"
  }, "Good to know"), /*#__PURE__*/React.createElement("div", {
    className: "ship__body"
  }, /*#__PURE__*/React.createElement("h2", null, "Before you order"), /*#__PURE__*/React.createElement("p", null, "We do not deliver to post office boxes."), /*#__PURE__*/React.createElement("p", null, "For partial shipments, shipping costs are charged only once."), /*#__PURE__*/React.createElement("p", null, "Orders are processed and shipped ", /*#__PURE__*/React.createElement("strong", null, "Monday to Friday, 08:00 \u2013 17:00"), ", excluding public holidays."))), /*#__PURE__*/React.createElement("div", {
    className: "ship__block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono ship__label"
  }, "Costs & times"), /*#__PURE__*/React.createElement("div", {
    className: "ship__body"
  }, /*#__PURE__*/React.createElement("h2", null, "Delivery costs and times"), /*#__PURE__*/React.createElement("p", null, "The carriers available for your delivery country, with delivery charges and times:"), /*#__PURE__*/React.createElement("div", {
    className: "ship__table-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "ship__table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Destination"), /*#__PURE__*/React.createElement("th", null, "Carrier"), /*#__PURE__*/React.createElement("th", null, "Charges"), /*#__PURE__*/React.createElement("th", null, "Delivery time"))), /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Switzerland"), /*#__PURE__*/React.createElement("td", null, "Planzer Paketdienst & Swiss Post"), /*#__PURE__*/React.createElement("td", null, "CHF 9.\u2013 up to CHF 499.\u2013", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", null, "Free shipping from CHF 500.\u2013")), /*#__PURE__*/React.createElement("td", null, "Within 7 days")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Europe"), /*#__PURE__*/React.createElement("td", null, "W\xFCrth Logistik"), /*#__PURE__*/React.createElement("td", null, "CHF 35.\u2013 up to CHF 499.\u2013", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", null, "Free shipping from CHF 500.\u2013")), /*#__PURE__*/React.createElement("td", null, "Within 7 days")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Outside Europe"), /*#__PURE__*/React.createElement("td", null, "W\xFCrth Logistik"), /*#__PURE__*/React.createElement("td", null, "CHF 50.\u2013 up to CHF 1,199.\u2013", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", null, "Free shipping from CHF 1,200.\u2013")), /*#__PURE__*/React.createElement("td", null, "Within 14 days"))))))), /*#__PURE__*/React.createElement("div", {
    className: "ship__block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono ship__label"
  }, "Tracking"), /*#__PURE__*/React.createElement("div", {
    className: "ship__body"
  }, /*#__PURE__*/React.createElement("h2", null, "Follow your parcel"), /*#__PURE__*/React.createElement("p", null, "Once your order has shipped, you receive an email with a tracking number. One to two hours later, you can check the status of your shipment through the link in that email."))), /*#__PURE__*/React.createElement("div", {
    className: "ship__block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "mono ship__label"
  }, "Questions"), /*#__PURE__*/React.createElement("div", {
    className: "ship__body"
  }, /*#__PURE__*/React.createElement("h2", null, "Need help?"), /*#__PURE__*/React.createElement("p", null, "Write to us at ", /*#__PURE__*/React.createElement("a", {
    href: "mailto:info@zai.ch"
  }, "info@zai.ch"), "."))))), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
Object.assign(window, {
  ShippingPage
});
})();

;(function(){
var {
  useState
} = React;
var CLUB_URL = "https://experience.zai.ch/";
function ExperiencePage() {
  var [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  return /*#__PURE__*/React.createElement("div", {
    className: "xc"
  }, /*#__PURE__*/React.createElement(Nav, {
    current: "experience"
  }), /*#__PURE__*/React.createElement(XcHero, null), /*#__PURE__*/React.createElement(XcCard, null), /*#__PURE__*/React.createElement(XcSteps, null), /*#__PURE__*/React.createElement(XcBenefits, null), /*#__PURE__*/React.createElement(XcTiers, null), /*#__PURE__*/React.createElement(XcJoin, null), /*#__PURE__*/React.createElement(Footer, null), /*#__PURE__*/React.createElement(BackToTop, null));
}
function XcHero() {
  return /*#__PURE__*/React.createElement("section", {
    className: "xc-hero"
  }, /*#__PURE__*/React.createElement("img", {
    className: "xc-hero__bg",
    src: "assets/hero-alps.jpg",
    alt: "",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "xc-hero__veil"
  }), /*#__PURE__*/React.createElement("div", {
    className: "container xc-hero__inner"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow xc-hero__eyebrow"
  }, "zai Experience Club"), /*#__PURE__*/React.createElement("h1", {
    className: "display xc-hero__title"
  }, "Your world.", /*#__PURE__*/React.createElement("br", null), "Beyond the mountain."), /*#__PURE__*/React.createElement("p", {
    className: "xc-hero__lede"
  }, "Claim your products, sign up for zai events, and manage your personal zai ski collection all in one place."), /*#__PURE__*/React.createElement("div", {
    className: "xc-hero__cta"
  }, /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--accent",
    href: CLUB_URL,
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Join the club \u2192")), /*#__PURE__*/React.createElement("a", {
    className: "btn xc-btn-ghost",
    href: "#xc-how"
  }, "How it works")), /*#__PURE__*/React.createElement("ul", {
    className: "mono xc-hero__facts"
  }, /*#__PURE__*/React.createElement("li", null, "Free to join"), /*#__PURE__*/React.createElement("li", null, "Exclusive events"), /*#__PURE__*/React.createElement("li", null, "Points and rewards"))));
}
function ExpCard() {
  return /*#__PURE__*/React.createElement("img", {
    className: "xc-ecard-img",
    src: "assets/zai-member-card.png",
    alt: "zai Experience Club member card"
  });
}
function XcCard() {
  var steps = ["Create your account, free to join and open to all", "Register the zai products you own to earn points", "Start earning points, joining events, and unlocking member privileges"];
  return /*#__PURE__*/React.createElement("section", {
    className: "section xc-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container xc-card__grid"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "zai experience card"), /*#__PURE__*/React.createElement("h2", {
    className: "display xc-title"
  }, "Your key to everything zai"), /*#__PURE__*/React.createElement("p", {
    className: "xc-lede"
  }, "The zai Experience Club is open to everyone. Create an account and you are a member, no purchase needed. If you already own zai products, register them here to earn points and unlock more."), /*#__PURE__*/React.createElement("ol", {
    className: "xc-card__steps"
  }, steps.map((s, i) => /*#__PURE__*/React.createElement("li", {
    key: i
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, i + 1), /*#__PURE__*/React.createElement("span", null, s))))), /*#__PURE__*/React.createElement("div", {
    className: "xc-card__visual reveal"
  }, /*#__PURE__*/React.createElement(ExpCard, null))));
}
function XcSteps() {
  var steps = [{
    t: "Tap your experience card with your phone",
    b: "Tap your zai Experience Card with your phone and access the zai world after signing up. By successfully claiming your card as a new client, you will have the chance to win a weekend getaway for two, revealed through a mystery box, each year."
  }, {
    t: "Select your purchased items and get access",
    b: "Select your purchased zai items within the portal and access your zai Experience World to view exclusive benefits and track your collection."
  }, {
    t: "Unlock exclusive benefits",
    b: "Activate your free ski insurance, access exclusive events, skiing experiences, factory tours, quarry visits, personal meet-and-greets, and more. Additional benefits revealed over time."
  }, {
    t: "Experience zai",
    b: "Join us at a zai ski event to test our ski collection or come and visit us in our lab to experience the zai spirit."
  }];
  return /*#__PURE__*/React.createElement("section", {
    id: "xc-how",
    className: "section section--dark xc-steps"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "How it works"), /*#__PURE__*/React.createElement("h2", {
    className: "display xc-title"
  }, "Get your zai experience card")), /*#__PURE__*/React.createElement("div", {
    className: "xc-steps__grid"
  }, steps.map((s, i) => /*#__PURE__*/React.createElement("article", {
    key: i,
    className: "xc-step reveal",
    style: {
      transitionDelay: `${i * 70}ms`
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono xc-step__n"
  }, "Step ", String(i + 1).padStart(2, "0")), /*#__PURE__*/React.createElement("h3", {
    className: "xc-step__t"
  }, s.t), /*#__PURE__*/React.createElement("p", {
    className: "xc-step__b"
  }, s.b))))));
}
function XcBenefits() {
  var items = [{
    t: "Free Ski Insurance",
    b: "Activate complimentary insurance on every new zai ski purchase directly through your portal."
  }, {
    t: "Exclusive Events",
    b: "Priority access to ski demos, factory tours, quarry visits, and personal meet-and-greets."
  }, {
    t: "Your Collection",
    b: "Register the zai products you own and manage your personal zai ski collection all in one place."
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section xc-benefits"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Exclusive benefits"), /*#__PURE__*/React.createElement("h2", {
    className: "display xc-title"
  }, "What you unlock")), /*#__PURE__*/React.createElement("div", {
    className: "xc-benefits__grid"
  }, items.map((it, i) => /*#__PURE__*/React.createElement("article", {
    key: i,
    className: "xc-benefit reveal",
    style: {
      transitionDelay: `${i * 70}ms`
    }
  }, /*#__PURE__*/React.createElement("h3", {
    className: "xc-benefit__t"
  }, it.t), /*#__PURE__*/React.createElement("p", {
    className: "xc-benefit__b"
  }, it.b))))));
}
function XcTiers() {
  var tiers = [{
    n: "White",
    r: "500 – 2,499 points",
    v: "CHF 25"
  }, {
    n: "Blue",
    r: "2,500 – 4,999 points",
    v: "CHF 50"
  }, {
    n: "Red",
    r: "5,000 – 9,999 points",
    v: "CHF 100"
  }, {
    n: "Black",
    r: "10,000 – 14,999 points",
    v: "CHF 200"
  }, {
    n: "Diamond",
    r: "15,000+ points",
    v: "CHF 300"
  }];
  return /*#__PURE__*/React.createElement("section", {
    className: "section section--dark xc-tiers"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container"
  }, /*#__PURE__*/React.createElement("div", {
    className: "reveal"
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Loyalty tiers"), /*#__PURE__*/React.createElement("h2", {
    className: "display xc-title"
  }, "Points & tiers"), /*#__PURE__*/React.createElement("p", {
    className: "xc-lede"
  }, "Progress through tiers by claiming products and accumulating experience points.")), /*#__PURE__*/React.createElement("div", {
    className: "xc-tiers__grid"
  }, tiers.map((t, i) => /*#__PURE__*/React.createElement("div", {
    key: t.n,
    className: `xc-tier xc-tier--${t.n.toLowerCase()} reveal`,
    style: {
      transitionDelay: `${i * 60}ms`
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono xc-tier__i"
  }, String(i + 1).padStart(2, "0")), /*#__PURE__*/React.createElement("h3", {
    className: "xc-tier__n"
  }, t.n), /*#__PURE__*/React.createElement("div", {
    className: "xc-tier__r"
  }, t.r), /*#__PURE__*/React.createElement("div", {
    className: "xc-tier__v"
  }, /*#__PURE__*/React.createElement("span", {
    className: "mono"
  }, "Event voucher"), /*#__PURE__*/React.createElement("strong", null, t.v))))), /*#__PURE__*/React.createElement("p", {
    className: "xc-tiers__note"
  }, "Every tier unlocks a one-time event voucher, redeemable against any zai ski event purchase. Each voucher is valid for two years from the day you claim it, one per member, per tier.")));
}
function XcJoin() {
  return /*#__PURE__*/React.createElement("section", {
    className: "section xc-join"
  }, /*#__PURE__*/React.createElement("div", {
    className: "container xc-join__inner reveal"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    className: "display xc-title"
  }, "Join the club"), /*#__PURE__*/React.createElement("p", {
    className: "xc-lede"
  }, "Free to join, no purchase needed.")), /*#__PURE__*/React.createElement(Magnetic, null, /*#__PURE__*/React.createElement("a", {
    className: "btn btn--accent",
    href: CLUB_URL,
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Sign up / Log in \u2192"))));
}
Object.assign(window, {
  ExperiencePage
});
})();
