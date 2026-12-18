/* ======= SKI MATCHMAKER — deterministic scoring over the real 2025/26 catalogue =======
   Specs and positioning taken from the zai Booklet 25/26. Onza is excluded (no published specs). */

const ZAI_SKIS = [
  {
    id: "titan", name: "zai Titan", price: 2960, href: "Product.html",
    img: "assets/ski-titan.png",
    spec: "155–170 cm · 67 mm waist · radius 11–14 m · 1860–2020 g",
    build: "Titanal top sheet over a paulownia and beech core.",
    line: "The glacier in the ski.",
    why: "Energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes.",
    w: {
      terrain: { piste: 3, hard: 2, all: 1, deep: 0 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 2 },
      pace: { measured: 1, fast: 3, flatout: 2, varies: 2 },
      feel: { damp: 1, agile: 3, line: 2, float: 0 },
      character: { unique: 1, radical: 3, classic: 1, honest: 1 },
      surface: { metal: 3, paper: 1, stone: 0, wood: 0, rubber: 0 },
    },
  },
  {
    id: "onza", name: "zai Onza Black", price: 9800, href: "Shop.html",
    img: "assets/ski-onza.png",
    spec: "160 / 174 cm · 73–80 mm waist · radius 16–19 m · 1550 g",
    build: "Rofna porphyry gneiss over zaiíra®, zai's own carbon composite. Black or white.",
    line: "Gneiss over zaiíra®.",
    why: "The lightest ski in the collection at 1550 g, on the widest stone platform zai builds — a long-radius, wide-waisted stone ski that stays light underfoot all day.",
    w: {
      terrain: { piste: 2, hard: 3, all: 3, deep: 1 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 2 },
      pace: { measured: 2, fast: 3, flatout: 2, varies: 3 },
      feel: { damp: 3, agile: 2, line: 2, float: 2 },
      character: { unique: 3, radical: 3, classic: 1, honest: 0 },
      surface: { stone: 3, metal: 1, wood: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "blade", name: "zai Blade", price: 7900, href: "Shop.html",
    img: "assets/ski-blade.png",
    spec: "172 cm only · 69 mm waist · radius 14.5 m · 2115 g",
    build: "Cellulose paper for damping, harmonised with the strength of titanal. CNC-milled.",
    line: "Razor sharp.",
    why: "The conical tip is directed into the fall line and the sidecut holds incomparably stable — softer and stronger at the same time.",
    w: {
      terrain: { piste: 3, hard: 3, all: 1, deep: 0 },
      level: { begin: 0, inter: 0, adv: 2, expert: 3, racer: 3 },
      pace: { measured: 2, fast: 3, flatout: 3, varies: 1 },
      feel: { damp: 2, agile: 1, line: 3, float: 0 },
      character: { unique: 2, radical: 3, classic: 0, honest: 1 },
      surface: { paper: 3, metal: 2, stone: 0, wood: 0, rubber: 0 },
    },
  },
  {
    id: "slate", name: "zai Stone Slate", price: 5900, href: "Shop.html",
    img: "assets/ski-stone-slate.png",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Upper chord of green slate — pressure-resistant, cushioning, flexible.",
    line: "The mountain in the ski.",
    why: "Easy to turn with incomparable smoothness and grip; its true greatness comes into its own on hard slopes. Every ski is one of a kind.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 1, inter: 1, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 2, flatout: 1, varies: 2 },
      feel: { damp: 3, agile: 2, line: 2, float: 1 },
      character: { unique: 3, radical: 2, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "blackmarble", name: "zai Stone Black Marble", price: 5900, href: "Shop.html",
    img: "assets/ski-stone-black-marble.png",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Upper chord of dark natural stone — cushioning, flexible, pressure-stable.",
    line: "Nature and technology become one.",
    why: "Vibrations are noticeably reduced; what remains is a smooth, supple ride with direct snow contact even at high speeds, and precise grip on hard slopes.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 0, inter: 1, adv: 3, expert: 3, racer: 1 },
      pace: { measured: 2, fast: 3, flatout: 2, varies: 2 },
      feel: { damp: 3, agile: 2, line: 2, float: 1 },
      character: { unique: 3, radical: 2, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "marble", name: "zai Stone White Marble", price: 5900, href: "Shop.html",
    img: "assets/ski-stone-marble.png",
    spec: "155–174 cm · 72–75 mm waist · radius 14–16 m",
    build: "Marble upper chord, sanded without residue so only the stone remains.",
    line: "Precious performance.",
    why: "Cushioning and flexibility cut vibration significantly — a feeling of absolute connection with the snow, turn-friendly and outstandingly grippy.",
    w: {
      terrain: { piste: 2, hard: 3, all: 2, deep: 0 },
      level: { begin: 1, inter: 2, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 3, flatout: 1, varies: 2 },
      feel: { damp: 3, agile: 3, line: 2, float: 1 },
      character: { unique: 3, radical: 1, classic: 2, honest: 1 },
      surface: { stone: 3, wood: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "wood", name: "zai Wood Smoked Oak", price: 3260, href: "Shop.html",
    img: "assets/ski-wood-smoked-oak.png",
    spec: "155–174 cm · 72–80 mm waist · 1700–1950 g",
    build: "Pre-stressed wood core with steel and titanal; oak surface, refurbishable.",
    line: "Every ski unique.",
    why: "Effortless handling and maximum control across a wide range of snow conditions — the zai classic, and both wood and steel can be polished back to new.",
    w: {
      terrain: { piste: 2, hard: 2, all: 3, deep: 1 },
      level: { begin: 2, inter: 2, adv: 3, expert: 2, racer: 1 },
      pace: { measured: 3, fast: 2, flatout: 1, varies: 3 },
      feel: { damp: 2, agile: 2, line: 2, float: 2 },
      character: { unique: 2, radical: 0, classic: 3, honest: 2 },
      surface: { wood: 3, stone: 0, metal: 0, rubber: 0, paper: 0 },
    },
  },
  {
    id: "summit", name: "zai Summit", price: 1960, href: "Shop.html",
    img: "assets/ski-summit.png",
    spec: "166–184 cm · 85 mm waist · radius 15.5–19.5 m · from 1625 g",
    build: "Rubber surface, clean set-up, slight tip rocker. Black or orange.",
    line: "Beyond the piste.",
    why: "An allmountain ski for all types of terrain and snow: maximum float in powder, perfect control on the groomed piste, easy to turn in narrow couloirs.",
    w: {
      terrain: { piste: 1, hard: 1, all: 3, deep: 3 },
      level: { begin: 1, inter: 2, adv: 3, expert: 3, racer: 1 },
      pace: { measured: 2, fast: 2, flatout: 2, varies: 3 },
      feel: { damp: 2, agile: 1, line: 1, float: 3 },
      character: { unique: 1, radical: 1, classic: 1, honest: 3 },
      surface: { rubber: 3, wood: 0, stone: 0, metal: 0, paper: 0 },
    },
  },
  {
    id: "disruptor", name: "zai Disruptor Black", price: 1950, href: "Shop.html",
    img: "assets/ski-disruptor-black.png",
    spec: "145–181 cm · 71 mm waist · radius 9–17 m · from 1495 g",
    build: "Rubber, paulownia/beech and titanal in sandwich construction. Black or orange.",
    line: "A dynamic entry.",
    why: "Core hardness follows the length — 145–158 cm supple and playful, 164–170 cm agile and grippy, 176–181 cm harder and race-oriented.",
    w: {
      terrain: { piste: 3, hard: 2, all: 2, deep: 1 },
      level: { begin: 3, inter: 3, adv: 2, expert: 1, racer: 2 },
      pace: { measured: 2, fast: 2, flatout: 2, varies: 3 },
      feel: { damp: 1, agile: 3, line: 1, float: 1 },
      character: { unique: 1, radical: 2, classic: 1, honest: 3 },
      surface: { rubber: 3, wood: 0, stone: 0, metal: 0, paper: 0 },
    },
  },
];

const ZAI_QUESTIONS = [
  { id: "terrain", label: "Terrain", q: "Where do you ski most of the time?", opts: [
    { v: "piste", t: "Groomed piste" },
    { v: "hard", t: "Hard slopes and ice" },
    { v: "all", t: "On and off piste" },
    { v: "deep", t: "Powder and couloirs" },
  ]},
  { id: "level", label: "Level", q: "How would you describe your skiing?", opts: [
    { v: "begin", t: "Beginner, first own pair" },
    { v: "inter", t: "Intermediate, gaining ground" },
    { v: "adv", t: "Advanced, I commit" },
    { v: "expert", t: "Expert, any day" },
    { v: "racer", t: "Race-trained" },
  ]},
  { id: "pace", label: "Pace", q: "How fast do you like to go?", opts: [
    { v: "measured", t: "Measured, about the line" },
    { v: "fast", t: "Fast, on edge" },
    { v: "flatout", t: "Flat out" },
    { v: "varies", t: "Depends on the day" },
  ]},
  { id: "feel", label: "Behaviour", q: "What should the ski do for you?", opts: [
    { v: "damp", t: "Smooth at speed" },
    { v: "agile", t: "Short, quick turns" },
    { v: "line", t: "Hold one line" },
    { v: "float", t: "Float, go anywhere" },
  ]},
  { id: "character", label: "Character", q: "And the ski itself — what should it be?", opts: [
    { v: "unique", t: "One of a kind" },
    { v: "radical", t: "Radical, uncompromising" },
    { v: "classic", t: "A lasting classic" },
    { v: "honest", t: "Robust, unpretentious" },
  ]},
  { id: "surface", label: "Surface", q: "Which surface belongs under your feet?", opts: [
    { v: "stone", t: "Natural stone" },
    { v: "metal", t: "Titanal, glacier ice" },
    { v: "wood", t: "Oak, the classic" },
    { v: "rubber", t: "Rubber, quiet" },
    { v: "paper", t: "Paper and titanal" },
  ]},
];

function pickZaiSki(a) {
  const scored = ZAI_SKIS.map((s) => {
    let score = 0;
    for (const q of ZAI_QUESTIONS) {
      const table = s.w[q.id];
      const v = a[q.id];
      if (table && v && table[v] != null) score += table[v];
    }
    return { s, score };
  });
  scored.sort((x, y) => y.score - x.score);
  return { pick: scored[0].s, runnerUp: scored[1] ? scored[1].s : null, max: scored[0].score };
}

function Quiz({ eyebrow = "Matchmaker", title = null, intro = null, variant = "card" }) {
  const { useState } = React;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const questions = ZAI_QUESTIONS;

  const next = (v) => {
    const q = questions[step];
    const na = { ...answers, [q.id]: v };
    setAnswers(na);
    if (step < questions.length - 1) setStep(step + 1);
    else finish(na);
  };
  const back = () => setStep(Math.max(0, step - 1));
  const reset = () => { setStep(0); setAnswers({}); setResult(null); };

  const finish = (a) => {
    const { pick, runnerUp } = pickZaiSki(a);
    setStep(questions.length);
    const base = {
      ski: pick.name, spec: pick.spec, href: pick.href, price: pick.price, img: pick.img,
      poeticLine: pick.line, reason: pick.why, alt: runnerUp ? runnerUp.name : null,
    };
    setResult(base);
  };

  const roman = ["I", "II", "III", "IV", "V", "VI"];
  const answeredText = (qq) => {
    const v = answers[qq.id];
    if (!v) return null;
    const o = qq.opts.find((x) => x.v === v);
    return o ? o.t : null;
  };

  if (variant === "editorial") {
    const cur = questions[step];
    return (
      <section className="quizE quizE--enter" id="quiz">
        <div className="quizE__bg" style={{ backgroundImage: `url(${(window.__resources && window.__resources.quizCorvatsch) || "assets/quiz-corvatsch.jpg"})` }} />
        <div className="quizE__veil" />
        <div className="container quizE__grid">
          <div className="quizE__left">
            <span className="eyebrow quizE__eyebrow">{eyebrow}</span>
            <h2 className="display quizE__title">{title || <>Six questions. <em className="editorial">One</em> pair.</>}</h2>
            <p className="quizE__intro">{intro || "Our atelier's bespoke fitting questionnaire — six questions, ninety seconds."}</p>
            <ol className="quizE__index">
              {questions.map((qq, i) => (
                <li key={qq.id} className={"quizE__ix" + (i === step && !result ? " is-current" : "") + (answers[qq.id] ? " is-done" : "")}>
                  <span className="quizE__ix-n">{roman[i]}</span>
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
                  <span className="mono">{roman[step]} · {cur.label}</span>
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
                <img className="quizE__result-img" src={result.img} alt={result.ski} />
                <span className="mono quizE__result-k">— your ski</span>
                <h3 className="display quizE__result-ski">{result.ski}</h3>
                <p className="editorial quizE__result-line">“{result.poeticLine}”</p>
                <div className="mono quizE__result-spec">{result.spec} · CHF {result.price.toLocaleString("de-CH").replace(/\./g, "'")}</div>
                <p className="quizE__result-reason">{result.reason}</p>
                <div className="quizE__result-cta">
                  <a className="quizE__link" href={result.href}>See {result.ski} →</a>
                  {result.alt && <span className="mono quizE__result-alt">runner-up · {result.alt}</span>}
                  <button className="quizE__retake mono" onClick={reset}>re-take</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section quiz" id="quiz">
      <div className="container">
        <div className="quiz__head">
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="display" style={{ fontSize: "var(--step-4)", marginTop: 12, maxWidth: "18ch" }}>
            {title || <>Six questions. <em className="editorial">One</em> pair.</>}
          </h2>
          <p style={{ maxWidth: "52ch", marginTop: 16, color: "var(--fg-2)" }}>
            {intro || "Our atelier's fitting questionnaire, scored against the 2025/26 collection."}
          </p>
        </div>

        <div className="quiz__card">
          {step < questions.length && (
            <>
              <div className="quiz__progress">
                <span className="mono">Question {step + 1} of {questions.length}</span>
                <div className="quiz__bar">
                  <div className="quiz__bar-fill" style={{ width: `${(step / questions.length) * 100}%` }}/>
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
              <div className="mono" style={{ color: "var(--accent)" }}>— your ski</div>
              <h3 className="display quiz__result-ski">{result.ski}</h3>
              <div className="editorial" style={{ fontSize: "var(--step-2)", color: "var(--accent)", margin: "8px 0 12px" }}>"{result.poeticLine}"</div>
              <div className="mono" style={{ color: "#8a95ad", marginBottom: 20 }}>{result.spec} · CHF {result.price.toLocaleString("de-CH").replace(/\./g, "'")}</div>
              <p className="quiz__result-reason">{result.reason}</p>
              <div style={{ display: "flex", gap: 12, marginTop: 32, flexWrap: "wrap" }}>
                <Magnetic><a className="btn btn--accent" href={result.href}>See {result.ski} →</a></Magnetic>
                <Magnetic><button className="btn" onClick={reset}>Re-take</button></Magnetic>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

Object.assign(window, { Quiz });
