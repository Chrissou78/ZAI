# zai — Project Briefing

This project is a **concept website redesign for zai** (zai-ski.com), a real Swiss luxury ski manufacturer. The user is an OnchainLabs designer building a "wow factor" modernization of zai's existing (white-dominant, dated-looking) site to pitch to the client.

## CRITICAL — Brand context

- **zai is a REAL company**, not fictional. Their email domain is onchainlabs.ch, which is a partner — they have permission to recreate the brand.
- **Never fabricate facts** about zai. If you don't know something, ask. Early in the project I invented "62 hours per pair", fake founder names ("Simon Jacomet", "Christian Seiler"), and a Disentis-only location story. ALL of this was wrong and was caught by the user. Real facts:
  - Founded 2003 in Disentis
  - Since 2018 manufactured in Appenzell with **Timbaer** (ski builders Andreas Dobler, Dano Waldburger)
  - **zai Lab in Spreitenbach** near Zurich, working with IWK Rapperswil + Aargau Innovation Center
  - CEO is **Benedikt Germanier**
  - Disruptor is co-built with **Blossom Ski** (Gordona, Italy)
  - Apparel made with **Polychromlab** (Serfaus, Austria) + Loro Piana wool + Zimmerli baselayer
  - Beanie knit by **Herr Urs** in Turgi (Switzerland) — Corvatsch topography
  - Home mountain: **Corvatsch** (Engadin, 3,303 m)
  - First stone ski in the world: **2007**
  - Official ski of FIS Alpine World Championships: **2011**
  - Couture collabs: **Hublot · Bentley · Moncler · Saint Laurent · Zegna**
  - Proprietary materials: green slate, Rofna porphyry gneiss, vulcanized rubber, **zaiíra®** (their own carbon composite), paper + titanal (Blade)
  - Experience Card: NFC, **powered by OnchainLabs**, included with purchases ≥ CHF 500 (never mention NFT)
- The user has a separate "zai Experience Club" site — that's the visual reference for tone (warm, sunset alpine photo, not blue/cold).

## Real catalog (14 skis, 2025–26)

| Ski | Family | Price (CHF) |
|---|---|---|
| The Moncler Zai | collab | 12,500 |
| Zegna | collab | 11,500 |
| Onza | onza | 9,800 (Rofna porphyry & zaiíra®) |
| Blade | blade | 7,900 (paper & titanal) |
| Stone Slate | stone | 5,900 (green slate) |
| Stone Black Marble | stone | 5,900 |
| Stone Marble | stone | 5,900 |
| Laisa | laisa | 4,900 (touring) |
| Spada Rubber | spada | 3,460 (vulcanized rubber) |
| Wood Smoked Oak | wood | 3,260 |
| Titan | titan | 2,960 (titanal + paulownia/beech) |
| Summit | summit | 1,960 (freeride) |
| Disruptor Black | disruptor | 1,950 (Blossom-built) |
| Disruptor Orange | disruptor | 1,950 |

Prices marked above without source notes (Moncler, Zegna, Laisa, Spada Rubber) are estimates — confirm with user before finalizing.

## File structure

```
/
├── Home.html        # Index — hero, ticker, collections, philosophy, horizontal scroll story, featured Titan, stats, journal, experience CTA
├── Shop.html        # Collection — ski + apparel + accessories sections w/ right-rail quicknav
├── Product.html     # Titan deep-dive — 3D-style ski scene, configurator, anatomy diagram, specs, reviews
- **About.html**       # About zai — origin, development, research, manufactory, apparel, growth + zai philosophy + Visit
├── Story.html       # Editorial journal article
├── Home_standalone_src.html  # source for standalone export (has ext-resource-dependency meta tags)
├── zai - Standalone.html     # bundled offline-ready Home page
├── pages/{Home,Shop,Product,About,Story}.{jsx,css}
├── shared/
│   ├── Shared.jsx   # Nav, Footer, Magnetic, Marquee, Placeholder, TweaksPanel, useReveal, useApplyTweaks
│   ├── tokens.css   # design tokens, type scale, alt type pairings
│   ├── shared.css   # nav, footer, tweaks panel, marquee
│   └── fonts.html   # Google Fonts link (Montserrat only)
└── assets/
    ├── zai-logo.svg                  # OnchainLabs-provided zai logo
    ├── ski-titan.png                 # Real Titan photo (auto-cropped to remove padding)
    ├── ski-moncler-zai.png
    ├── ski-stone-black-marble.png
    └── ski-summit.png
```

## Tech stack

- **No build step.** HTML + React 18 via inline Babel (`<script type="text/babel">`).
- Use exact pinned + integrity-hashed React/Babel script tags (see existing HTML).
- Each page's JSX file exports its component via `Object.assign(window, { ComponentName })` at the bottom, then the inline `<script type="text/babel">` in the HTML renders it.
- Avoid `const styles = {...}` — name styles objects uniquely per component to prevent collisions across babel scripts.

## Design system — LOCKED IN

- **Font:** Montserrat across the board, 100% — display weight 200, italic light, body regular, mono-replacement uses weight 500 with wide letter-spacing (0.16em) + uppercase. **No second typeface.**
- **Palette:**
  - `--ink: #0a1628` (deep midnight navy)
  - `--ivory: #f5f1e8` / `--paper: #faf7f0`
  - `--ochre: #d4a574` (primary accent)
  - `--glacier: #5b8fb9` (secondary accent)
  - `--rust: #c5502a`, `--moss: #4a5d3f`
  - **Burgundy = `#7D1E2C`** (when user says "burgundy", this is the color — used for active nav link, etc.)
- **No gradient backgrounds** as decorative fills. Avoid AI-slop tropes.
- **No emoji.**
- **Hero photo treatment:** warm sunset/golden hour snowy alps (currently photo-1605540436563-5bca919ae766 from Unsplash). User explicitly rejected cold-blue B&W. Match the zai Experience Club site's mood.
- **Sections alternate** dark (`section--dark`) and light for rhythm. Accent sections (`section--accent` = ochre, `section--glacier` = blue) are sparing.
- **Type:** big display ExtraLight Montserrat, all lowercase aesthetic, ochre italic for emphasis word ("*zai* collection", "*finest* ski").
- **Tweaks panel** is wired up — accent, theme (light/dark), hero variant (video/split/type), typography weight. Persists via `__edit_mode_set_keys` to the EDITMODE-BEGIN/END JSON block in Home.html.

## Patterns that have worked

- **Real product photos** with auto-cropped transparent padding (see `run_script` cropAndSave pattern used for ski-titan, ski-summit, etc).
- **Hover zoom** on ski cards: `transform: scale(2.2)` with `transform-origin: center bottom` to reveal binding/tail. **No** "Quick look" overlay — the user removed that.
- **Right-rail quick nav** on Shop page tracks scroll, dot fills with ochre when active section.
- **useReveal** uses a continuous rAF loop (NOT IntersectionObserver) — earlier IO-based versions had reliability issues.
- **Marquee** keys must be unique per item — using `r + "a"` etc. with index collision is a recurring bug.

## Recurring user feedback themes

- "Make it less zoomed in" — when in doubt, reduce font sizes on hero/page titles.
- "Top nav should always show what buttons are" — keep label visible, not hover-revealed.
- "Don't break design" — when adding new content, reduce existing sizes to fit, don't let things overflow.
- The user is **direct and pragmatic** — short responses, no hedging, no over-explaining. They notice when you skip steps or add unrequested content.

## Standalone export

The standalone export pipeline uses `super_inline_html` on `Home_standalone_src.html` which contains:
- `ext-resource-dependency` meta tags for code-referenced assets (logo, ski-titan, hero image)
- A `__bundler_thumbnail` template
- The actual JSX files read `window.__resources.{id} || "<fallback path>"` so both the regular project view and the bundled file work
- Output: `zai - Standalone.html` (note: hyphen-minus, not em-dash — the FS strips em-dashes)

## What's NOT done yet

- Real photos for the other 11 skis on the Collection page
- Real photos for apparel + accessories
- Product detail page still uses generic "Titan III" SVG mockup, not real photo + real specs
- About page Research / Manufactory / Growth sections use Placeholder cards — supply real photos when available
- Story page interview is still fabricated text — user knows, ok'd as placeholder editorial

## Communication style

Be brief. Match the user's pragmatic tone. No filler ("Great question!", "Absolutely!"). Confirm what changed in 1–3 short bullets after edits. Ask before adding unrequested content.
