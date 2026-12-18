const { useEffect, useRef, useState } = React;

/* Technical data below is taken from the zai 2025/26 collection booklet. */

const STONE_TABLE = [
  { l: 155, w: [119, 72, 98], r: ["7/9", "16", "14"], g: 1850 },
  { l: 166, w: [123, 74, 100], r: ["8/9", "16/17.5", "15.3"], g: 1950 },
  { l: 174, w: [125, 75, 105], r: ["8/9", "16/19", "15"], g: 2050 },
];

const STONE_PACKAGE = "The full zai package: bindings, zai carbon poles, zai Ski-Fix, a zai ski bag cut to the length of the model, and a two-year warranty and insurance — activated via a specialist retailer or directly with the zai Experience Card.";

const WARRANTY_ONLY = "A two-year warranty and insurance are included — activated through a specialist retailer or directly with the zai Experience Card.";

const PRODUCTS = {
  "onza-black": {
    name: "zai Onza Black", price: 9800, tagline: "Gneiss over zaiíra®",
    img: "assets/ski-onza.png", family: "onza",
    surface: "Rofna porphyry gneiss", core: "zaiíra® carbon composite",
    lead: "Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    body: ["Rofna porphyry gneiss is quarried in the Alps and brought to the surface of the ski, where its grain makes every pair unmistakably its own.", "Underneath sits zaiíra®, zai's own carbon composite."],
    specs: [], strip: null, source: false,
    note: "The Onza does not appear in the zai 2025/26 collection booklet — lengths, widths, radius and weight are not published here. Ask us for the current data sheet.",
    binding: "zai by Tyrolia binding system.",
    pack: "",
  },
  "onza-white": {
    name: "zai Onza White", price: 9800, tagline: "Gneiss over zaiíra®",
    img: "assets/ski-onza.png", family: "onza",
    surface: "Rofna porphyry gneiss", core: "zaiíra® carbon composite",
    lead: "The Onza in white. Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    body: ["Rofna porphyry gneiss is quarried in the Alps and brought to the surface of the ski, where its grain makes every pair unmistakably its own.", "Underneath sits zaiíra®, zai's own carbon composite."],
    specs: [], strip: null, source: false,
    note: "The Onza does not appear in the zai 2025/26 collection booklet — lengths, widths, radius and weight are not published here. Ask us for the current data sheet.",
    binding: "zai by Tyrolia binding system.",
    pack: "",
  },
  blade: {
    name: "zai Blade", price: 7900, tagline: "Razor sharp",
    img: "assets/ski-blade.png", family: "blade",
    surface: "Paper (cellulose) & titanal", core: "Cellulose damping layer",
    lead: "Your line. A vector in the ice — crystal clear, straight, razor sharp.",
    body: ["The conical tip is directed consistently into the fall line. The sweeping sidecut shows no-frills elegance and holds incomparably stable thanks to its geometry.", "With the Blade, zai set out to replace what had been an unsurpassed carbon construction. Extra-soft paper, in the form of cellulose, takes over the damping and is complemented by the strength of titanal — a symbiosis that manages to be softer and stronger at the same time. CNC-milled, with its own production technology and a new type of construction."],
    table: [{ l: 172, w: [120, 69, 105], r: ["14.5", "14.5", "14.5"], g: 2115 }],
    extra: [{ k: "terrain", v: "Piste" }, { k: "character", v: "Stable, razor sharp" }],
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
    note: "Built in one length only: 172 cm, radius 14.5 m.",
  },
  "stone-slate": {
    name: "zai Stone Slate", price: 5900, tagline: "The mountain in the ski",
    img: "assets/ski-stone-slate.png", family: "stone",
    surface: "Green slate", core: "Stone upper chord",
    lead: "zai has been building skis out of stone since 2007 — the only ski in the world with an upper chord made of stone.",
    body: ["Stone Slate carries a surface of green slate. The green-greyish stone is pressure-resistant, cushioning and flexible: a ski that is easy to turn, with incomparable smoothness and grip.", "Every ski is one of a kind — no two slabs of slate run the same way. Performance, robustness and simple aesthetics characterise it, and its true greatness comes into its own on hard slopes."],
    extra: [{ k: "terrain", v: "Piste · hard slopes" }, { k: "character", v: "Easy to turn, smooth, grippy" }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
  },
  "stone-black-marble": {
    name: "zai Stone Black Marble", price: 5900, tagline: "Nature and technology, as one",
    img: "assets/ski-stone-black-marble.png", family: "stone",
    surface: "Black natural stone", core: "Stone upper chord",
    lead: "zai has always sought the extraordinary in the elementary. With black marble it shows how nature and technology can become one.",
    body: ["An upper chord of dark natural stone gives this ski its unmistakable aesthetic and its particular performance: cushioning, flexibility and pressure stability together. Vibrations are noticeably reduced — what remains is a smooth, supple ride with direct contact to the snow, even at high speeds.", "Agility and precise grip are retained, especially on hard slopes. The individual grain of the stone makes every ski unique."],
    extra: [{ k: "terrain", v: "Piste · hard slopes" }, { k: "character", v: "Smooth and supple, damped" }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
  },
  "stone-white-marble": {
    name: "zai Stone White Marble", price: 5900, tagline: "Precious performance",
    img: "assets/ski-stone-marble.png", family: "stone",
    surface: "White marble", core: "Stone upper chord",
    lead: "With Stone Marble, zai captured the properties of a precious stone.",
    body: ["Marble is a soft stone, valued here for its cushioning and flexibility. Those properties reduce vibration significantly and lead to a feeling of absolute connection with the snow — especially at high speed. The turn-friendly ski has incomparable suppleness and outstanding grip.", "Unlike earlier processes, the base material can be sanded off without leaving any residue, so only the natural stone remains. The surface is unique to each ski."],
    extra: [{ k: "terrain", v: "Hard slopes at speed" }, { k: "character", v: "Supple, outstanding grip" }],
    table: STONE_TABLE,
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
  },
  "wood-smoked-oak": {
    name: "zai Wood Smoked Oak", price: 3260, tagline: "Every ski unique",
    img: "assets/ski-wood-smoked-oak.png", family: "wood",
    surface: "Smoked oak", core: "Pre-stressed wood, steel & titanal",
    lead: "The zai classic — an elegant wooden surface over a high-tech interior.",
    body: ["The soft, unidirectional fibre structure of oak gives every ski its individual look. Behind the timeless design, a pre-stressed wood core combined with steel and titanal delivers effortless handling and maximum control across a wide range of snow conditions.", "Both wood and steel can be refurbished and polished, for timeless beauty. Also available in light ash wood on request."],
    extra: [{ k: "terrain", v: "A wide range of snow conditions" }, { k: "character", v: "Effortless handling, full control" }, { k: "also", v: "Light ash wood on request" }],
    table: [
      { l: 155, w: [119, 72, 98], r: ["7/9", "16", "14"], g: 1700 },
      { l: 166, w: [123, 74, 100], r: ["8/9", "17.5", "15.3"], g: 1800 },
      { l: 174, w: [130, 80, 110], r: ["8/9", "16/19", "15"], g: 1950 },
    ],
    binding: "zai by Tyrolia binding system.",
    pack: STONE_PACKAGE,
  },
  titan: {
    name: "zai Titan", price: 2960, tagline: "The glacier in the ski",
    img: "assets/ski-titan.png", family: "titan",
    surface: "Titanal", core: "Paulownia & beech",
    lead: "Developed for agility and lightning-fast response.",
    body: ["The Titan owes its name to Greek mythology, in which Titans ruled with unmatched strength — and to the element titanium itself: light, tough, temperature- and corrosion-resistant, with the perfect balance of strength and flexibility.", "A sporty ski with an elegant design whose surface reflects the structure of glacier ice. The metallic-shimmering titanal top sheet provides stability, grip and noticeable hardness. Inside, a dynamic wood core of paulownia and beech does the work. Its energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes."],
    table: [
      { l: 155, w: [122, 67, 103], r: ["11", "11", "11"], g: 1860 },
      { l: 160, w: [123, 67, 104], r: ["12", "12", "12"], g: 1910 },
      { l: 165, w: [123, 67, 104], r: ["13.5", "13.5", "13.5"], g: 1970 },
      { l: 170, w: [123, 67, 104], r: ["14", "14", "14"], g: 2020 },
    ],
    extra: [{ k: "terrain", v: "Piste · steepest slopes" }, { k: "character", v: "Agile, lightning-fast response" }, { k: "turn", v: "Short to medium radius" }],
    binding: "zai by Tyrolia binding system. As a sporty option, the EVO raceplate with the ST14 Tyrolia binding is also available.",
    pack: WARRANTY_ONLY,
  },
  summit: {
    name: "zai Summit", price: 1960, tagline: "Beyond the piste",
    img: "assets/ski-summit.png", family: "summit",
    surface: "Vulcanized rubber", core: "Rubber, paulownia/beech & titanal",
    lead: "You go beyond the piste — powder, firn, wet snow, hard snow. Narrow couloirs, steep and wide slopes are your terrain.",
    body: ["Summit is the newest model in the Disruptor family and the outlier within it: an all-mountain ski for every kind of terrain and snow, exciting in all conditions on piste and especially off it.", "The rubber surface gives stability, cushioning and composure at high speed. A clean set-up gives maximum float in powder and full control on the groomed piste, and a slight tip rocker keeps it easy to turn in any terrain. Available in black or orange."],
    table: [
      { l: 166, w: [131, 85, 112], r: ["15.5", "15.5", "15.5"], g: 1625 },
      { l: 172, w: [131, 85, 112], r: ["17", "17", "17"], g: 1780 },
      { l: 178, w: [131, 85, 112], r: ["18", "18", "18"], g: 1845 },
      { l: 184, w: [131, 85, 112], r: ["19.5", "19.5", "19.5"], g: 1980 },
    ],
    extra: [{ k: "terrain", v: "All-mountain · on and off-piste" }, { k: "character", v: "Float in powder, control on piste" }, { k: "rocker", v: "Slight tip rocker" }, { k: "colours", v: "Black or orange" }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY,
  },
  "disruptor-black": {
    name: "zai Disruptor Black", price: 1950, tagline: "A dynamic entry",
    img: "assets/ski-disruptor-black.png", family: "disruptor",
    surface: "Vulcanized rubber", core: "Rubber, paulownia/beech & titanal",
    lead: "You stand by your character. You go your own way — not differently because of others, but because it suits you.",
    body: ["Then the Disruptor — aka zai Rubber — is your ski: the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy. Robustness and simple elegance characterise it. All models are built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.", "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core, agile and grippy. The 176 and 181 cm lengths are harder, and therefore race-oriented."],
    table: [
      { l: 145, w: [119, 71, 104], r: ["9", "9", "9"], g: 1495 },
      { l: 151, w: [121, 71, 106], r: ["10", "10", "10"], g: 1580 },
      { l: 158, w: [121, 71, 106], r: ["11", "11", "11"], g: 1630 },
      { l: 164, w: [121, 71, 106], r: ["13", "13", "13"], g: 1680 },
      { l: 170, w: [121, 71, 106], r: ["14", "14", "14"], g: 1810 },
      { l: 176, w: [121, 71, 106], r: ["16", "16", "16"], g: 1860 },
      { l: 181, w: [121, 71, 106], r: ["17", "17", "17"], g: 1910 },
    ],
    extra: [{ k: "terrain", v: "Piste — the entry into zai" }, { k: "character", v: "Easy to turn, smooth, grippy" }, { k: "core", v: "145–158 supple · 164–170 medium · 176–181 hard" }, { k: "colours", v: "Black or orange" }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY,
  },
  "disruptor-orange": {
    name: "zai Disruptor Orange", price: 1950, tagline: "A dynamic entry",
    img: "assets/ski-disruptor-orange.png", family: "disruptor",
    surface: "Vulcanized rubber", core: "Rubber, paulownia/beech & titanal",
    lead: "The Disruptor in orange. You stand by your character, and you go your own way.",
    body: ["The Disruptor — aka zai Rubber — is the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy, built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.", "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core. The 176 and 181 cm lengths are harder, and therefore race-oriented."],
    table: [
      { l: 145, w: [119, 71, 104], r: ["9", "9", "9"], g: 1495 },
      { l: 151, w: [121, 71, 106], r: ["10", "10", "10"], g: 1580 },
      { l: 158, w: [121, 71, 106], r: ["11", "11", "11"], g: 1630 },
      { l: 164, w: [121, 71, 106], r: ["13", "13", "13"], g: 1680 },
      { l: 170, w: [121, 71, 106], r: ["14", "14", "14"], g: 1810 },
      { l: 176, w: [121, 71, 106], r: ["16", "16", "16"], g: 1860 },
      { l: 181, w: [121, 71, 106], r: ["17", "17", "17"], g: 1910 },
    ],
    extra: [{ k: "terrain", v: "Piste — the entry into zai" }, { k: "character", v: "Easy to turn, smooth, grippy" }, { k: "core", v: "145–158 supple · 164–170 medium · 176–181 hard" }, { k: "colours", v: "Black or orange" }],
    binding: "zai by Tyrolia binding system.",
    pack: WARRANTY_ONLY,
  },
};

Object.keys(PRODUCTS).forEach(k => { PRODUCTS[k].group = "ski"; });
Object.assign(PRODUCTS, window.ZAI_SOFT || {});

const SKI_ORDER = ["onza-black", "onza-white", "blade", "stone-slate", "stone-black-marble", "stone-white-marble", "wood-smoked-oak", "titan", "summit", "disruptor-black", "disruptor-orange"];
const ORDER = Object.keys(PRODUCTS);

function currentId() {
  const q = new URLSearchParams(window.location.search).get("ski");
  return PRODUCTS[q] ? q : "titan";
}

function ProductPage() {
  const [tweaks, setTweaks] = useState(window.__TWEAKS__);
  useApplyTweaks(tweaks);
  useReveal();
  const id = currentId();
  const p = PRODUCTS[id];
  const [len, setLen] = useState(() => p.table ? p.table[Math.floor(p.table.length / 2)].l : null);

  useEffect(() => { document.title = `${p.name} — zai`; }, [p.name]);

  return (
    <div className="pd">
      <Nav current="product" />
      <ProductHero p={p} len={len} setLen={setLen} />
      <ProductStory p={p} />
      <TechData p={p} len={len} setLen={setLen} />
      <Included p={p} />
      <RelatedSkis id={id} />
      <Footer />
      <BuyBar p={p} len={len} />
      <BackToTop />
      <TweaksPanel tweaks={tweaks} setTweaks={setTweaks} />
    </div>
  );
}

function ProductHero({ p, len, setLen }) {
  return p.table ? <HeroSki p={p} len={len} setLen={setLen} /> : <HeroSoft p={p} />;
}

function HeroShell({ p, strip, config }) {
  return (
    <section className="ph2">
      <div className="container">
        <a className="mono ph2__back" href={p.group === "apparel" ? "Shop.html#apparel" : p.group === "acc" ? "Shop.html#accessories" : "Shop.html#ski"}>← Collection</a>
        <div className="ph2__grid">
          <div className="ph2__text">
            <h1 className="display ph2__name">{p.name}</h1>
            <p className="ph2__tag editorial">{p.tagline}</p>
            <p className="ph2__lead">{p.lead}</p>
            <div className="ph2__price">
              <span className="mono ph2__price-k">from</span>
              <span className="display ph2__price-v">CHF {p.price.toLocaleString("de-CH")}</span>
            </div>
            <div className="ph2__actions">
              <Magnetic><a className="btn btn--solid ph2__cta" href="mailto:info@zai.ch?subject=Enquiry">Enquire</a></Magnetic>
              <a className="btn ph2__cta" href="Events.html">{p.group === "ski" ? "Test it at an event →" : "Meet us at an event →"}</a>
            </div>
          </div>
          <div className={`ph2__visual${p.img.endsWith(".jpg") ? " ph2__visual--photo" : ""}`}>
            <img src={p.img} alt={p.name} className="ph2__img" />
          </div>
        </div>
        {config}
        {!config && strip.length > 1 && (
          <div className="ph2__strip" style={{ gridTemplateColumns: `repeat(${strip.length}, minmax(0,1fr))` }}>
            {strip.map(s => <div key={s.k}><span className="mono">{s.k}</span><b>{s.v}</b></div>)}
          </div>
        )}
      </div>
    </section>
  );
}

function stripSpecs(p) {
  if (!p.strip) return [];
  return p.strip.map(k => p.specs.find(s => s.k === k)).filter(Boolean);
}

function HeroSoft({ p }) {
  return <HeroShell p={p} strip={stripSpecs(p)} />;
}

const GLOSS = {
  waist: "The width of the ski underfoot. Narrower gets on edge faster; wider floats better in soft snow.",
  radius: "The arc the sidecut wants to carve. A smaller number turns tighter; a larger one holds a longer, faster line.",
  weight: "As published in the zai collection booklet.",
  shoveltail: "Width at the tip and at the tail. A wider shovel starts the turn earlier; a wider tail finishes it with more grip.",
};

function Spec({ k, v, tip }) {
  return (
    <div className="pd-read__item">
      <span className="mono pd-read__k">{k}{tip && <i className="pd-tip" tabIndex="0" role="note"><span className="pd-tip__b">{tip}</span></i>}</span>
      <b className="pd-read__v">{v}</b>
    </div>
  );
}

function HeroSki({ p, len, setLen }) {
  const row = p.table.find(r => r.l === len) || p.table[0];
  const one = p.table.length === 1;
  return <HeroShell p={p} strip={[]} config={(
    <div className="pd-cfg">
      <div className="pd-cfg__lengths">
        <span className="mono pd-cfg__label">length{one ? "" : " — cm"}</span>
        {one ? (
          <p className="pd-cfg__single">Built in one length only — {row.l} cm.</p>
        ) : (
          <div className="pd-cfg__pills">
            {p.table.map(r => (
              <button key={r.l} type="button" className={`pd-pill${r.l === row.l ? " is-on" : ""}`} onClick={() => setLen(r.l)} aria-pressed={r.l === row.l}>{r.l}</button>
            ))}
          </div>
        )}
        {!one && <a className="mono pd-cfg__help" href={`mailto:info@zai.ch?subject=Length advice — ${p.name}`}>Not sure which length? Ask us →</a>}
      </div>
      <div className="pd-read">
        <Spec k="waist" v={`${row.w[1]} mm`} tip={GLOSS.waist} />
        <Spec k="radius" v={`${row.r[1]} m`} tip={GLOSS.radius} />
        <Spec k="weight" v={`${row.g} g`} tip={GLOSS.weight} />
        <Spec k="shovel / tail" v={`${row.w[0]} / ${row.w[2]} mm`} tip={GLOSS.shoveltail} />
      </div>
    </div>
  )} />;
}

function BuyBar({ p, len }) {
  const [on, setOn] = useState(false);
  const st = useRef(false);
  useEffect(() => {
    let raf;
    const loop = () => {
      const v = window.scrollY > window.innerHeight * 0.85;
      if (v !== st.current) { st.current = v; setOn(v); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className={`pd-bar${on ? " is-on" : ""}`} aria-hidden={!on}>
      <div className="container pd-bar__in">
        <div className="pd-bar__id">
          <span className="display pd-bar__name">{p.name}</span>
          {len && <span className="mono pd-bar__len">{len} cm</span>}
        </div>
        <div className="pd-bar__end">
          <span className="mono pd-bar__price">CHF {p.price.toLocaleString("de-CH")}</span>
          <a className="btn btn--accent pd-bar__cta" href={`mailto:info@zai.ch?subject=Enquiry — ${p.name}${len ? " " + len + " cm" : ""}`}>Enquire</a>
        </div>
      </div>
    </div>
  );
}

function ProductStory({ p }) {
  return (
    <section className="section section--dark pd-story">
      <div className="container pd-story__grid">
        <div className="pd-story__side">
          <div className="pd-story__kv"><span className="mono">surface</span><b>{p.surface}</b></div>
          <div className="pd-story__kv"><span className="mono">construction</span><b>{p.core}</b></div>
          {(p.extra || []).map(x => <div key={x.k} className="pd-story__kv"><span className="mono">{x.k}</span><b>{x.v}</b></div>)}
        </div>
        <div className="pd-story__body reveal">
          {p.body.map((t, i) => <p key={i}>{t}</p>)}
          {p.note && <p className="pd-story__note mono">{p.note}</p>}
        </div>
      </div>
    </section>
  );
}

function TechData({ p, len, setLen }) {
  if (!p.table) {
    const rows = p.specs.filter(s => !(p.strip || []).includes(s.k));
    if (!rows.length) return null;
    return (
    <section className="section pd-tech">
      <div className="container">
        <div className="pd-tech__head">
          <h2 className="display pd-tech__title">Details</h2>
          {p.source !== false && <span className="mono pd-tech__src">zai collection 2025/26</span>}
        </div>
        <dl className="pd-spec">
          {rows.map(s => (
            <div key={s.k} className="pd-spec__row">
              <dt className="mono">{s.k}</dt>
              <dd>{s.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
    );
  }
  return (
    <section className="section pd-tech">
      <div className="container">
        <div className="pd-tech__head">
          <h2 className="display pd-tech__title">Technical data</h2>
          <span className="mono pd-tech__src">zai collection 2025/26</span>
        </div>
        <div className="pd-tech__scroll">
          <table className="pd-tech__table">
            <thead>
              <tr>
                <th className="mono">length</th>
                <th className="mono">width front</th>
                <th className="mono">width centre</th>
                <th className="mono">width end</th>
                <th className="mono">radius front</th>
                <th className="mono">radius centre</th>
                <th className="mono">radius end</th>
                <th className="mono">weight</th>
              </tr>
            </thead>
            <tbody>
              {p.table.map(r => (
                <tr key={r.l} className={r.l === len ? "is-on" : ""} onClick={() => setLen(r.l)}>
                  <td>{r.l} cm</td>
                  <td>{r.w[0]} mm</td>
                  <td>{r.w[1]} mm</td>
                  <td>{r.w[2]} mm</td>
                  <td>{r.r[0]} m</td>
                  <td>{r.r[1]} m</td>
                  <td>{r.r[2]} m</td>
                  <td>{r.g} g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Included({ p }) {
  if (!p.binding && !p.pack) return null;
  return (
    <section className="section pd-inc">
      <div className="container pd-inc__grid">
        {p.binding && (
          <div>
            <span className="mono pd-inc__k">binding</span>
            <p>{p.binding}</p>
          </div>
        )}
        {p.pack && (
          <div>
            <span className="mono pd-inc__k">{p.group === "ski" ? "included" : "good to know"}</span>
            <p>{p.pack}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function RelatedSkis({ id }) {
  const g = PRODUCTS[id].group;
  const seen = new Set([PRODUCTS[id].family]);
  const others = ORDER.filter(k => PRODUCTS[k].group === g).filter(k => {
    const f = PRODUCTS[k].family;
    if (k === id || seen.has(f)) return false;
    seen.add(f);
    return true;
  });
  const spread = [others[0], others[Math.floor(others.length / 2)], others[others.length - 1]].filter((k, i, a) => k && a.indexOf(k) === i).slice(0, 3);
  return (
    <section className="section section--dark pd-rel">
      <div className="container">
        <h2 className="display pd-rel__title">Also in the collection</h2>
        <div className="pd-rel__grid">
          {spread.map(k => {
            const o = PRODUCTS[k];
            return (
              <a key={k} className="pd-rel__card reveal" href={`Product.html?ski=${k}`}>
                <div className={`pd-rel__img${o.img.endsWith(".jpg") ? " pd-rel__img--photo" : ""}`}><img src={o.img} alt={o.name} /></div>
                <div className="pd-rel__row">
                  <h3 className="display pd-rel__name">{o.name}</h3>
                  <span className="mono">CHF {o.price.toLocaleString("de-CH")}</span>
                </div>
                <p className="pd-rel__tag editorial">{o.tagline}</p>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { ProductPage });
