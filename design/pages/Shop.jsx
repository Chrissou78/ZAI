const { useEffect, useRef, useState, useMemo } = React;

function ShopPage() {
  const [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();

  const [family, setFamily] = useState("all");
  const [sort, setSort] = useState("featured");
  const [active, setActive] = useState("ski");
  const [scrolled, setScrolled] = useState(false);
  const [navH, setNavH] = useState(66);

  useEffect(() => {
    const ids = ["ski", "apparel", "accessories"];
    const onScroll = () => {
      const y = window.scrollY + window.innerHeight * 0.35;
      let cur = "ski";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) cur = id;
      }
      setActive(cur);
      setScrolled(window.scrollY > 40);
      const nav = document.querySelector(".nav");
      if (nav) setNavH(nav.offsetHeight);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  return (
    <div className="shop">
      <Nav current="ski" />
      <ShopHero scrolled={scrolled} />
      <QuickBar active={active} visible={scrolled} top={navH} />

      <section id="ski" className="cat-section">
        <SectionHeader n="01" eyebrow="Hard goods" title="Ski" lede="zai skis embrace piste, powder, and all-mountain ability. Together they embody the purest expression of the zai philosophy: quality, innovation, and performance. Combining natural and high-tech materials such as wood, stone, natural rubber, and unique carbons with visionary approaches and pioneering technology is the foundation for following your own line on the mountain." count={SKIS.length} />
        <ProductGrid items={SKIS} sort={sort} />
        <div className="soon-band">
          <div className="container">
            <div className="soon-band__head">
              <span className="eyebrow">New skis 2026/27</span>
              <p className="mono soon-band__note">from mid October</p>
            </div>
          </div>
          <ProductGrid items={SKIS_SOON} sort="none" />
        </div>
      </section>

      <section id="apparel" className="cat-section">
        <SectionHeader n="02" eyebrow="Soft goods" title="Apparel" lede="With Polychromlab in Serfaus and Loro Piana in Italy. Outer, mid and base layers in wool, silk and cashmere — built for the mountain, made to last." count={APPAREL.length} />
        <ProductGrid items={APPAREL} sort={sort} />
        <div className="soon-band">
          <div className="container">
            <div className="soon-band__head">
              <span className="eyebrow">New clothing 2026/27</span>
              <p className="mono soon-band__note">from mid October</p>
            </div>
          </div>
          <ProductGrid items={APPAREL_SOON} sort="none" />
        </div>
      </section>

      <section id="accessories" className="cat-section">
        <SectionHeader n="03" eyebrow="Tools of the descent" title="Accessories" lede="Helmet with KASK, goggles with KOO, zai carbon poles, the Corvatsch beanie, and the Engadine lip-balm tin. Built to last as long as the skis." count={ACCESSORIES.length} />
        <ProductGrid items={ACCESSORIES} sort={sort} />
        <div className="soon-band">
          <div className="container">
            <div className="soon-band__head">
              <span className="eyebrow">New accessories 2026/27</span>
              <p className="mono soon-band__note">from mid October</p>
            </div>
          </div>
          <ProductGrid items={ACCESSORIES_SOON} sort="none" />
        </div>
      </section>

      <Quiz />
      <Footer />
      <BackToTop />
      <TweaksPanel tweaks={tweaks} setTweaks={setTweaks} />
    </div>
  );
}

function ShopHero({ scrolled }) {
  return (
    <section className="ctex-hero" style={{ "--ctex-bg": "url('assets/ski-stone-slate-binding.jpg')", "--ctex-pos": "center 40%", "--ctex-size": "130%" }}>
      <div className="ctex-hero__bg" aria-hidden="true"></div>
      <div className="container ctex-hero__inner">
        <div className="ctex-hero__top">
          <span>Collection · MMXXVI</span>
          <span className={`ctex-hero__jumps${scrolled ? " is-away" : ""}`}>
            <a href="#ski" onClick={(e) => { e.preventDefault(); document.getElementById("ski")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Ski</a>
            <span aria-hidden="true"> · </span>
            <a href="#apparel" onClick={(e) => { e.preventDefault(); document.getElementById("apparel")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Apparel</a>
            <span aria-hidden="true"> · </span>
            <a href="#accessories" onClick={(e) => { e.preventDefault(); document.getElementById("accessories")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Accessories</a>
          </span>
        </div>
        <div className="ctex-hero__row">
          <div>
            <h1 className="ctex-hero__title reveal"><em>zai</em> collection</h1>
            <div className="ctex-hero__strap">— go beyond the mountains, head-to-toe in zai</div>
          </div>
        </div>
      </div>
    </section>
  );
}

const QUICK_ITEMS = [
  { id: "ski", label: "Ski" },
  { id: "apparel", label: "Apparel" },
  { id: "accessories", label: "Accessories" },
];

// Scroll to a section, clearing the fixed nav and the jump bar under it
function quickScrollTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const nav = document.querySelector(".nav");
  const bar = document.querySelector(".quickbar");
  const barH = bar ? bar.offsetHeight : 0;
  const offset = (nav ? nav.offsetHeight : 66) + barH + 4;
  window.scrollTo({ top: el.offsetTop - offset, behavior: "smooth" });
}

// Slim jump bar docked under the main nav
function QuickBar({ active, visible, top }) {
  return (
    <nav className={`quickbar${visible ? " is-visible" : ""}`} style={{ top }} aria-label="Section navigation" aria-hidden={!visible}>
      <div className="container quickbar__inner">
        {QUICK_ITEMS.map(it => (
          <button key={it.id} className={`mono quickbar__btn${active === it.id ? " is-on" : ""}`} tabIndex={visible ? 0 : -1} onClick={() => quickScrollTo(it.id)}>
            {it.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

function SectionHeader({ n, eyebrow, title, lede, count }) {
  return (
    <div className="cat-head">
      <div className="container cat-head__grid">
        <div className="cat-head__center">
          <h2 className="display cat-head__title">{title}</h2>
          <p className="cat-head__lede">{lede}</p>
        </div>
        <div className="cat-head__right">
          <span className="mono">{String(count).padStart(2, "0")} objects</span>
        </div>
      </div>
    </div>
  );
}

function Filters({ family, setFamily, sort, setSort }) {
  const fams = [
    { id: "all", name: "All", count: 11 },
    { id: "onza", name: "Onza", count: 2 },
    { id: "blade", name: "Blade", count: 1 },
    { id: "stone", name: "Stone", count: 3 },
    { id: "wood", name: "Wood", count: 1 },
    { id: "titan", name: "Titan", count: 1 },
    { id: "summit", name: "Summit", count: 1 },
    { id: "disruptor", name: "Disruptor", count: 2 },
  ];
  return (
    <section className="filters">
      <div className="container filters__inner">
        <div className="filters__tabs">
          {fams.map(f => (
            <button key={f.id} className={`filters__tab ${family === f.id ? "is-on" : ""}`} onClick={() => setFamily(f.id)}>
              <span className="editorial">{f.name}</span>
              <sup className="mono">{String(f.count).padStart(2, "0")}</sup>
            </button>
          ))}
        </div>
        <div className="filters__right">
          <span className="mono">Sort</span>
          <select className="filters__sort mono" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="asc">Price · ascending</option>
            <option value="desc">Price · descending</option>
            <option value="new">New in</option>
          </select>
        </div>
      </div>
    </section>
  );
}

const SKIS = [
  { id: "onza-black", name: "Onza Black", family: "onza", price: 9800, kicker: "Rofna porphyry gneiss over zaiíra®", terrain: "all-mountain", tone: "dark", new: true, img: "assets/ski-onza.png" },
  { id: "onza-white", name: "Onza White", family: "onza", price: 9800, kicker: "Rofna porphyry gneiss over zaiíra®", terrain: "all-mountain", tone: "ivory", new: true, img: "assets/ski-onza.png" },
  { id: "blade", name: "Blade", family: "blade", price: 7900, kicker: "paper & titanal — a vector in the ice", terrain: "piste / carve", tone: "ivory", new: true, img: "assets/ski-blade.png" },
  { id: "stone-slate", name: "Stone Slate", family: "stone", price: 5900, kicker: "green slate — the mountain in the ski", terrain: "hard piste", tone: "dark", img: "assets/ski-stone-slate.png" },
  { id: "stone-black-marble", name: "Stone Black Marble", family: "stone", price: 5900, kicker: "dark natural stone, smooth ride", terrain: "hard piste", tone: "dark", img: "assets/ski-stone-black-marble.png" },
  { id: "stone-white-marble", name: "Stone White Marble", family: "stone", price: 5900, kicker: "precious performance", terrain: "all-mountain", tone: "ivory", img: "assets/ski-stone-marble.png" },
  { id: "wood-smoked-oak", name: "Wood Smoked Oak", family: "wood", price: 3260, kicker: "every ski unique, also in ash", terrain: "all-mountain", tone: "ochre", img: "assets/ski-wood-smoked-oak.png" },
  { id: "titan", name: "Titan", family: "titan", price: 2960, kicker: "the glacier in the ski", terrain: "piste / carve", tone: "dark", new: true, img: "assets/ski-titan.png" },
  { id: "summit", name: "Summit", family: "summit", price: 1960, kicker: "beyond the piste", terrain: "all-mountain / off-piste", tone: "glacier", img: "assets/ski-summit.png" },
  { id: "disruptor-black", name: "Disruptor Black", family: "disruptor", price: 1950, kicker: "a dynamic entry, built with Blossom", terrain: "piste", tone: "dark", img: "assets/ski-disruptor-black.png" },
  { id: "disruptor-orange", name: "Disruptor Orange", family: "disruptor", price: 1950, kicker: "the bright spark, built with Blossom", terrain: "piste", tone: "ochre", img: "assets/ski-disruptor-orange.png" },
];

const SKIS_SOON = [
  { id: "disruptor-white", name: "Disruptor White", family: "disruptor", price: 0, kicker: "new for 2026/27", terrain: "from mid October", tone: "ivory", soon: true, img: "assets/ski-disruptor-black.png" },
  { id: "summit-pro", name: "Summit PRO", family: "summit", price: 0, kicker: "new for 2026/27", terrain: "from mid October", tone: "glacier", soon: true, img: "assets/ski-disruptor-black.png" },
  { id: "blade-ii", name: "Blade II", family: "blade", price: 0, kicker: "new for 2026/27", terrain: "from mid October", tone: "dark", soon: true, img: "assets/ski-disruptor-black.png" },
];

const APPAREL = [
  { id: "ski-suit-men", name: "zai Ski Suit Men", family: "outer", price: 4900, kicker: "Loro Piana fabric, produced in Italy.", terrain: "men · XS – XXL", tone: "ivory", new: true, img: "assets/apparel-ski-suit-men.jpg" },
  { id: "ski-suit-women", name: "zai Ski Suit Women", family: "outer", price: 4900, kicker: "Loro Piana fabric, produced in Italy.", terrain: "women · XS – XXL", tone: "dark", new: true, img: "assets/apparel-ski-suit-women.jpg" },
  { id: "midlayer", name: "zai Midlayer", family: "mid", price: 960, kicker: "Loro Piana cashmere wool — optimal heat retention.", terrain: "anthracite · brown · black", tone: "ochre", img: "assets/apparel-midlayer.jpg" },
  { id: "gilet", name: "zai Gilet", family: "mid", price: 960, kicker: "Loro Piana cashmere wool — optimal heat retention.", terrain: "brown · black · XXS – XXL", tone: "dark", img: "assets/apparel-gilet.jpg" },
  { id: "hoodie", name: "zai Hoodie", family: "casual", price: 250, kicker: "100% premium cotton — style meets the everyday.", terrain: "Switzerland exclusive · S – XL", tone: "ochre", img: "assets/apparel-hoodie.jpg" },
  { id: "zimmerli-men-ss-round", name: "zai by Zimmerli — Men SS Round", family: "base", price: 199, kicker: "70% wool / 30% silk, single jersey. Merino warmth.", terrain: "short sleeve · men", tone: "ivory", new: true, img: "assets/apparel-zimmerli-men-ss-round.jpg" },
  { id: "zimmerli-men-ls-round", name: "zai by Zimmerli — Men LS Round", family: "base", price: 229, kicker: "70% wool / 30% silk, single jersey. Merino warmth.", terrain: "long sleeve · men", tone: "ivory", img: "assets/apparel-zimmerli-men-ls-round.jpg" },
  { id: "zimmerli-ladies-ss-round", name: "zai by Zimmerli — Ladies SS Round", family: "base", price: 199, kicker: "70% wool / 30% silk, single jersey. Merino warmth.", terrain: "short sleeve · women", tone: "ivory", img: "assets/apparel-zimmerli-ladies-ss-round.jpg" },
  { id: "zimmerli-men-ss-vneck", name: "zai by Zimmerli — Men SS V-neck", family: "base", price: 249, kicker: "70% wool / 30% silk, single jersey. Merino warmth.", terrain: "short sleeve · men", tone: "dark", new: true, img: "assets/apparel-zimmerli-men-ss-vneck.jpg" },
  { id: "zimmerli-ladies-ls-round", name: "zai by Zimmerli — Ladies LS Round", family: "base", price: 229, kicker: "70% wool / 30% silk, single jersey. Merino warmth.", terrain: "long sleeve · women", tone: "ivory", img: "assets/apparel-zimmerli-ladies-ls-round.jpg" },
];

const APPAREL_SOON = [
  { id: "ski-jacket", name: "zai Ski Jacket", family: "outer", price: 0, kicker: "light beige · navy blue", terrain: "from mid October", tone: "ivory", soon: true, img: "assets/apparel-ski-suit-men.jpg" },
  { id: "ski-pant", name: "zai Ski Pant", family: "outer", price: 0, kicker: "light beige · navy blue", terrain: "from mid October", tone: "dark", soon: true, img: "assets/apparel-ski-suit-men.jpg" },
];

const ACCESSORIES = [
  { id: "helmet", name: "zai Helmet by KASK", family: "safety", price: 650, kicker: "Matt shell, double-lens photochromic visor, OTG fit — co-designed with KASK in Italy.", terrain: "unisex · 51 – 63 cm", tone: "dark", new: true, img: "assets/keyed/acc-helmet-kask.png" },
  { id: "goggles", name: "zai Goggles by KOO", family: "safety", price: 260, kicker: "Zeiss optics for optimal vision, with an easy lens-exchange system.", terrain: "S3 + S1 lens included", tone: "ivory", img: "assets/keyed/acc-goggles-koo.png" },
  { id: "beanie", name: "zai Beanie Corvatsch", family: "casual", price: 95, kicker: "Knitted in Switzerland by Herr Urs in Turgi.", terrain: "Corvatsch topography knit", tone: "ochre", img: "assets/keyed/acc-beanie-corvatsch.png" },
  { id: "pole-carbon", name: "zai Carbon", family: "tools", price: 260, kicker: "100% carbon, with an ergonomic leather grip.", terrain: "fixed length · piste", tone: "ivory", img: "assets/keyed/acc-pole-carbon.png" },
  { id: "pole-teleskop", name: "zai Carbon Teleskop", family: "tools", price: 260, kicker: "100% carbon, with an ergonomic leather grip.", terrain: "adjustable · all-mountain", tone: "ochre", img: "assets/keyed/acc-pole-teleskop.png" },
  { id: "pole-turas", name: "zai Carbon Turas", family: "tools", price: 260, kicker: "100% carbon, with an ergonomic leather grip.", terrain: "alpine touring", tone: "dark", img: "assets/keyed/acc-pole-turas.png" },
  { id: "pole-freeride", name: "zai Carbon Freeride", family: "tools", price: 260, kicker: "100% carbon, with an ergonomic leather grip.", terrain: "freeride · powder basket", tone: "ivory", img: "assets/keyed/acc-pole-freeride.png" },
  { id: "lip-balm", name: "zai Lip Balm", family: "care", price: 15, kicker: "An age-old Engadine family recipe in a zai tin.", terrain: "Engadine craft · 15 ml", tone: "ochre", img: "assets/keyed/acc-lip-balm.png" },
];
const ACCESSORIES_SOON = [
  { id: "helmet-visor", name: "zai Helmet with Visor", family: "head", price: 0, kicker: "by KASK · black", terrain: "from mid October", tone: "dark", soon: true, img: "assets/keyed/acc-helmet-kask.png" },
  { id: "helmet-no-visor", name: "zai Helmet without Visor", family: "head", price: 0, kicker: "by KASK · black", terrain: "from mid October", tone: "dark", soon: true, img: "assets/keyed/acc-helmet-kask.png" },
  { id: "goggles-new", name: "zai Ski Goggles", family: "head", price: 0, kicker: "by KOO · new model", terrain: "from mid October", tone: "glacier", soon: true, img: "assets/keyed/acc-goggles-koo.png" },
  { id: "carbon-teleskop-new", name: "zai Carbon Teleskop", family: "poles", price: 0, kicker: "new version", terrain: "from mid October", tone: "ivory", soon: true, img: "assets/keyed/acc-pole-teleskop.png" },
  { id: "carbon-freeride-new", name: "zai Carbon Freeride", family: "poles", price: 0, kicker: "new for 2026/27", terrain: "from mid October", tone: "dark", soon: true, img: "assets/keyed/acc-pole-freeride.png" },
  { id: "beanie-bernina", name: "zai Beanie Bernina", family: "head", price: 0, kicker: "knitted in Switzerland", terrain: "from mid October", tone: "ochre", soon: true, img: "assets/keyed/acc-beanie-corvatsch.png" },
];


function ProductGrid({ items, family, sort, useFamily }) {
  const filtered = useMemo(() => {
    let list = (useFamily && family && family !== "all") ? items.filter(p => p.family === family) : items;
    if (sort === "asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sort === "new") list = [...list].sort((a, b) => (b.new ? 1 : 0) - (a.new ? 1 : 0));
    return list;
  }, [items, family, sort, useFamily]);

  return (
    <section className="section grid-sec">
      <div className="container">
        <div className="grid-sec__grid">
          {filtered.map((p, i) => <PGCard key={p.id} p={p} index={i} />)}
        </div>
      </div>
    </section>
  );
}

function PGCard({ p, index }) {
  const [hover, setHover] = useState(false);
  const ref = useRef(null);
  const [mx, setMx] = useState({ x: 0, y: 0 });

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    setMx({ x: ((e.clientX - r.left) / r.width - 0.5) * 20, y: ((e.clientY - r.top) / r.height - 0.5) * 20 });
  };

  const price = p.soon ? "Coming soon" : p.price === 0 ? "Included" : `CHF ${p.price.toLocaleString("de-CH")}`;

  return (
    <a href={p.soon ? undefined : `Product.html?ski=${p.id}`} className={`pg-card reveal${p.soon ? " pg-card--soon" : ""}`}
       ref={ref}
       onMouseEnter={() => setHover(true)}
       onMouseLeave={() => { setHover(false); setMx({x:0,y:0}); }}
       onMouseMove={onMove}
       style={{ transitionDelay: `${(index % 3) * 60}ms` }}>
      <div className="pg-card__frame">
        {p.soon && p.img ? (
          <div className={`pg-card__img-wrap pg-card__soon-wrap ${p.img.endsWith(".jpg") ? "pg-card__img-wrap--photo pg-card__soon-wrap--photo" : ""}`} data-fit={p.img.endsWith(".png") ? "contain" : undefined} style={{ aspectRatio: "5/7" }}>
            <img src={p.img} alt="" aria-hidden="true" className={`pg-card__img pg-card__img--soon${p.img.endsWith(".png") ? " pg-card__img--soon-obj" : ""}`} />
            <span className="mono pg-card__soon-tag">coming soon</span>
          </div>
        ) : p.img ? (
          <div
            className={`pg-card__img-wrap ${(p.img.includes("/apparel-") || p.img.includes("/acc-")) ? "pg-card__img-wrap--photo" : ""}`}
            data-fit={p.img.includes("/acc-") && p.img.endsWith(".png") ? "contain" : undefined}
            style={{ aspectRatio: "5/7" }}>
            <img src={p.img} alt={p.name} className="pg-card__img" />
          </div>
        ) : p.soon ? (
          <div className="pg-card__soon" style={{ aspectRatio: "5/7" }}><span className="mono">coming soon</span></div>
        ) : (
          <Placeholder label={p.name} ratio="5/7" tone={p.tone} />
        )}
        {p.new && !p.soon && <span className="pg-card__new mono">new</span>}
      </div>
      <div className="pg-card__body">
        <div className="pg-card__head">
          <h3 className="display pg-card__name">
            {p.name.includes(" — ") ? (
              <>
                <span className="pg-card__name-line1">{p.name.split(" — ")[0]}</span>
                <span className="pg-card__name-line2">{p.name.split(" — ").slice(1).join(" — ")}</span>
              </>
            ) : p.name}
          </h3>
          <div className="mono pg-card__price">{price}</div>
        </div>
        <div className="pg-card__kicker editorial">{p.kicker}</div>
        <div className="pg-card__meta">
          <span className="mono pg-card__arrow">→</span>
        </div>
      </div>
    </a>
  );
}

Object.assign(window, { ShopPage });
