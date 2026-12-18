# design v2: what changes for the port

This compares three things:

- **v2**: `design-v2/app.compiled.js` and `design-v2/css/*.css`.
- **old**: `design/pages/*`, `design/shared/*`. This is the design the current site was ported from.
- **port**: `src/`, the live Next.js app on branch `shop-backend`.

Line numbers like `L1234` refer to `app.compiled.js`. "Port" means the current file in `src/`.

Effort: **S** is under 1 h, **M** is a few hours, **L** is a day or more.

**DECISION** marks a place where v2 conflicts with live behaviour, or hardcodes data the port takes from the club DB or API. Each one says what the port uses today and what the choice is.

Port deviations that stay as they are:

- **Catalogue:** from the club API (`src/lib/catalog.ts`, `shopApi.ts`), with `catalog.data.json` as a snapshot.
- **Events and journal:** from the club API.
- **Shopping:** bag drawer, `/bag` and Stripe checkout (`src/components/bag`, `src/app/checkout`).
- **Account panel:** WalletTwo login (`src/components/account`).
- **Club link:** `clubUrl()` (`src/lib/club.ts`).
- **Drag-to-bag:** product cards can be dragged into the bag (`DragAdd`).

---

## 1. Overview

### New pages and routes

| v2 page | Component | Proposed route | Linked from (v2) |
|---|---|---|---|
| Dealer | `DealerPage` L6138 | `/dealers` | Footer › Service |
| Shipping | `ShippingPage` L6335 | `/shipping` | Footer › Service |
| Experience | `ExperiencePage` L6417 | `/experience` | Nav CTA "zai Experience Club" and Footer › Explore |

Three more targets are new:

- `/collection#skiservice` is a new section on an existing page.
- `/collection#quiz` replaces Home `#quiz`.
- `/events#event-<id>` is a new deep link that opens an event's modal.

The port has no `/terms` or `/privacy`. v2 links both from the footer, as `#`.

### Removed in v2

- **Tweaks panel:** the `TweaksPanel` component and all `.tweaks*` CSS are gone. `useApplyTweaks` is still called but does nothing. The port never had it, so nothing to do.
- **Marquee:**
  - The `Marquee` component and the `.marquee`, `.marquee__track`, `@keyframes marquee` and `.marquee__item` CSS are removed from base.
  - The Home ticker band is removed, along with its `.ticker` CSS.
  - Port: delete `src/components/site/Marquee.tsx` (unused already), `TickerBand` in `src/app/page.tsx`, the marquee rules in `src/styles/tokens.css` L202-205 and `shared.css` L256-264, and the `.ticker` rules in `home.css` L89-93.
- **Old home hero variants:** the split and type variants and `.hero__stats`/`.hero__stat` are gone. The port had already dropped them.
- **Home sections:** the Stats/Milestones section (`StatsSection`) and the Home Quiz are removed. The quiz moves to the collection page.
- **"Chapter" eyebrows:** every "Chapter I…VII" eyebrow on Home is removed.
- **Italic emphasis words:** v2 has **no `<em>` anywhere**. Every "ochre italic emphasis word" is gone ("*finest* ski", "*zai* collection", "*One* philosophy" and so on). The port has 19 of them (plus the ticker's `<em>·</em>`), listed in §4.
- **Card quiz layout:** the matchmaker's `variant="card"` and all of its `.quiz__head/.quiz__card/.quiz__progress/.quiz__opt…` CSS are removed. Only the full-bleed photo layout (`.quizE`) remains.
- **Footer:** the "Collection" column is gone, which removes the catalogue-driven ski links. The "Atelier" column is gone, along with the dead "Process", "Experience Card" and "Contact" items. `.footer__big` and `.footer__big-word` are removed.

### Global changes

- **Colours:** muted-blue greys become warm translucent ivory everywhere.
  - `#8a95ad` → `rgba(245,241,232,0.62)`.
  - `#cfd5e0` → `rgba(245,241,232,0.85)`.
  - `#a8b1c4` → `rgba(245,241,232,0.7)`. This is dark-theme `--fg-2` and the `Placeholder` "dark" tone.
  - `#a9b3c4` → `rgba(…,0.72)`.
  - `#5f6a7d` → `rgba(…,0.5)`.
  - `#c2c9d6` → `rgba(…,0.88)`.
  - `#e6e9f0` → `#f5f1e8`.
  - The port still has 44 of these in 12 files: `tokens.css` ×2, `shared.css` ×2, `quiz.css` ×20, `home.css` ×4, `product.css` ×8, `shop.css` ×2, `events.css` ×1, `Placeholder.tsx`, `Philosophy.tsx`, `Quiz.tsx`, `app/page.tsx`, `events/page.tsx`.
- **Tokens:** no change apart from the colours above. The port's `tokens.css` differs from the old one only in the `var(--font-montserrat)` font stacks. Keep that.
- **Home hero:** a looping, muted, grayscale video (`assets/hero.mp4`, 3.1 MB) replaces the still photo. `hero-alps.jpg` becomes the poster.
- **Nav:**
  - The "zai Experience Club" CTA now goes to an internal page (`Experience.html`). In the old design it went to `#`; the port links straight to the club.
  - The mobile menu panel is repositioned (see §2 Nav).
- **Footer:** new four-column layout (Visit / Explore / Service / Socials). The newsletter and a large logo now share the top row. A new bottom bar holds Terms, Privacy and ©. Details in §5.
- **Cart drawer:** v2 adds a design for the bag drawer (`CartDrawer`, `.cart*`). The port already has a working `BagDrawer`. Details in §2.
- **Mobile carousels:** on phones, Home "Latest arrivals" and Home "Journal" become swipe carousels with dots.
- **Mobile page banner:** on phones, the `.ctex-hero` page banner is lighter (`__base.css` L411-419). It uses padding `80px 0 22px`, hides every item of `.ctex-hero__top` after the first, and uses a smaller top line and strap. Port: `src/styles/shared.css`. Effort S.
- **Instagram handle:** `@zai_ski` becomes `@zaiski` everywhere (see DECISION in §5).

---

## 2. Changes by page and component

### Shared CSS (`css/__base.css` = old tokens.css + shared.css + quiz.css) → `src/styles/tokens.css`, `shared.css`, `quiz.css`

These were checked with a diff against the old three files merged.

- **Colours:** dark `--fg-2` and `.section--dark --fg-2`, `.footer --fg-2`, and all `.quizE__*` colours. Changed, effort S.
- **Marquee and tweaks CSS:** removed, effort S.
- **Card-quiz CSS** (`.quiz__head` … `.quiz__result-reason`, old quiz.css top half): removed. Remove it from `src/styles/quiz.css` once the port's card variant is gone (see Quiz below). Effort S.
- **`.nav__mobile`:** changed, effort S.
  - Was `position: fixed; inset: 70px 0 0 0`. Now `position:absolute; top:100%; height: calc(100dvh - 60px); overflow-y:auto; background: var(--paper); border-top`.
  - v2's comment gives the reason: the header's `backdrop-filter` makes it the containing block, so a fixed panel is clipped. The port likely has the same bug, so take this.
- **Footer CSS:** rewritten (see §5). Changed, effort S.
  - The new and changed rules are `.footer__hero` (flex row), `.footer__grid` (`1fr repeat(3, auto)`), `.footer__logo` (`clamp(220px,24vw,420px)`, now inside the hero row), `.footer__visit`, `.footer__grid a`, `.footer__bottom`, `.footer__legal`, and the phone grid at ≤760px.
  - `.footer__big`, `.footer__big-word` and the absolute `.footer__meta` are removed.
- **`.cart*` (new):** styles for the v2 cart drawer. Optional, see Cart drawer below.
- **`.ctex-hero` mobile rules (new):** see §1. Effort S.

### Nav (`Nav` L50-157) → `src/components/site/Nav.tsx`

- **Main links:** unchanged (Home, Collection, Events, About, Journal).
- **Experience CTA:** changed, effort S.
  - v2: `Experience.html`, with an active state (`current === "experience"`).
  - Port: `href: clubUrl()`, with no active state.
  - **DECISION (Nav/Footer target):**
    - (a) Follow v2. Add `/experience`, point the Nav CTA, the mobile menu and Footer › Explore at it, and add `experience` to `currentFor()`. The page then links out to the club through `clubUrl()`.
    - (b) Keep the direct link to the club and use `/experience` only from the footer.
    - Recommendation: (a). The owner's rule that "the main site is the main site" fits a page that describes the club and sends people there.
- **Bag button:** v2 `"Bag (0)"` opens `CartDrawer`. The port's live `Bag (n)` button opens the drop target and `BagDrawer`. Keep the port. No change.
- **Account button:** v2 has none. The port's `<AccountButton />` is a deliberate deviation. Keep it, no change.
- **Search icon:** non-functional in both. No change.
- **Mobile menu:** v2 lists the Experience link like the others, inside the same map. The port renders it separately as an external `<a>`. If (a) is chosen, it becomes a `<Link>` that closes the menu. Effort S.

### Footer (`Footer` L214-337) → `src/components/site/Footer.tsx`, `Newsletter.tsx`

The full link lists are in §5.

- **Top row restructure:** the newsletter block is wrapped in `.footer__news`. The big `zai-logo.svg` moves from the Visit column to the right of the newsletter. Changed, effort S.
- **Newsletter copy:** changed, effort S.
  - The heading loses its emphasis: "Be a part of our innovations."
  - The paragraph is shortened to "Inside news from the zai ski world: innovations and events."
  - `maxWidth: 18ch` is dropped from the h2.
- **Newsletter sign-up:** v2 still only calls `preventDefault`. The port's `Newsletter.tsx` (local "thank you" state) stays.
- **Columns:** Visit / Explore / Service / Socials. "Collection" and "Atelier" are removed. Changed, effort M.
  - Dropping "Collection" removes the port's `footerSkis()` call to the catalogue, so the Footer no longer needs to be an async server component. This simplifies `layout.tsx` and removes an API call on every page.
- **Bottom bar:** new `.footer__bottom` with "Terms" and "Privacy" (`href="#"` in v2) plus the © line. Effort S.
  - **DECISION (legal pages):** the port has no terms or privacy page, but it sells through Stripe checkout.
    - (a) Hide the links until the owner supplies the texts.
    - (b) Link the legal pages on zai's existing site.
    - (c) Build `/terms` and `/privacy` from owner-supplied text.
    - v2's `#` placeholders should not ship.
- **Social links:** Facebook, LinkedIn and YouTube URLs are new (§5). See the DECISION on social URLs in §5.

### Cart drawer (`CartDrawer` L160-211, `.cart*` in `__base.css`) → `src/components/bag/BagDrawer.tsx`, `BagLines.tsx`, `bag.css`

- **v2 is a static mock of an empty cart:**
  - A white panel, `min(420px,88vw)` wide, at z-index 200.
  - The title "Your cart" and a close ✕ icon.
  - Empty state: "You haven't added any products", with a burgundy `#7D1E2C` button "Browse products" → Shop.
- **Port:** a full bag on the `var(--bg)` panel, `min(440px,100vw)` wide, at z-index 300.
  - Header "Bag (n)" with a "Close" text button.
  - QuickChooser, lines, checkout footer, drag-drop target.
  - Empty state: "Your bag is empty." with "Browse the collection".
- **DECISION:** keep the port's drawer and logic. Optionally adopt v2's look, effort S:
  - white panel;
  - ✕ icon instead of "Close";
  - burgundy primary button;
  - title.
- **Wording:** keep "Bag" for consistency with the nav button, which v2 also labels "Bag". Do not switch to "cart" and "products".

### Quiz / matchmaker (`ZAI_SKIS` L490, `ZAI_QUESTIONS` L941, `pickZaiSki` L1050, `Quiz` L1070-1207) → `src/components/quiz/Quiz.tsx`, `quizData.ts`, `src/styles/quiz.css`

- **Data:** `ZAI_SKIS` (9 skis) and `ZAI_QUESTIONS` were evaluated and are **identical** to old `design/shared/Quiz.jsx`. No data change.
  - The port's `quizProducts(products)` overlays live catalogue names, prices, images and slugs. Keep that.
  - **DECISION (none needed):** ignore v2's hardcoded `href`/`price`/`img`.
- **Card layout removed:** v2's `Quiz` has no `variant` prop and always renders the full-bleed photo layout (`.quizE`).
  - In the port, `/collection` currently renders the card variant (`<Quiz products=… />` at `src/app/collection/page.tsx:73`).
  - Change it to the photo layout, then delete the card branch (`Quiz.tsx` L131-183) and its CSS. Changed/removed, effort S.
- **Default title:** "Six questions. *One* pair." → "Six questions. One pair." (no `<em>`). Copy, effort S.
- **Placement:** removed from Home and added at the end of the collection page, with eyebrow "Matchmaker", title "Find the ski that is yours." and the old Home intro. See Shop.
- **Colours in `.quizE__*`:** see Shared CSS. Effort S.

### BackToTop, Magnetic, Placeholder, useReveal → `src/components/site/*`

- `BackToTop`, `Magnetic` and `useReveal`: identical, no change.
- `Placeholder`: the "dark" tone text colour changes `#a8b1c4` → `rgba(245,241,232,0.7)`. Effort S.

---

### Home (`Home` L1218-1227, CSS `css/Home.css`) → `src/app/page.tsx`, `src/components/home/Hero.tsx`, `Philosophy.tsx`, `src/styles/pages/home.css`

The port's `home.css` is the old file nested under `.home { … }`. Put the new rules inside that nesting.

**Section order:**

| | Sections |
|---|---|
| old and port | Hero · Ticker · Collections · Philosophy · Quiz · Latest arrivals · Stats · Journal · Experience |
| v2 | Hero · Collections · **Experience** · Latest arrivals · Philosophy · Journal · **Social** |

Restructure `Home()` in `page.tsx`. Changed, effort S.

- **Hero video:** `HeroVideo` L1245-1352, `.alpine--photo`, `.hero__bg` → `Hero.tsx`. New, effort M.
  - `<img>` becomes `<video src="assets/hero.mp4" poster="hero-alps.jpg" autoPlay muted loop playsInline preload="auto" aria-hidden>`. A ref callback forces `muted` and `play()`.
  - The asset is new (`design-v2/assets-new/hero.mp4`, 3,136,364 bytes) and goes to `public/assets/hero.mp4`.
  - Suggestions:
    - `preload="metadata"`, so the poster carries the first paint.
    - Under `prefers-reduced-motion`, keep the poster only.
    - Keep `alt` text off the video, since it is decorative.
  - The grayscale filter still applies. Brightness changes 0.85 → 1.05, and the `.hero__bg::after` and `.hero__vignette` gradients are lighter (0.55 → 0.45 and 0.32).
- **Hero headline fit:** `titleRef` plus a `ResizeObserver` sets the lede `maxWidth` to the measured title width, and `.hero__title--fit { width: fit-content }`. New, effort S.
- **Hero copy:** changed, effort S.
  - Title: no `<em>`.
  - Lede: the first two sentences are dropped ("zai means "tough" in Romansh, resilient, robust, cool. But zai also means being free."). It keeps "It's about living motion…".
  - The "Scroll to begin" text is removed. The scroll indicator is just the line, `aria-hidden`, moved out of `.hero__content` to the end of the section, with `z-index:1` and `bottom: 28px`.
- **Hero buttons:** a `.hero__btns` class is added. Below 600px the buttons sit on one compact row (`Home.css` "Mobile only" block), and `.hero--video` aligns to the top. On phones ≤900px `.hero__logo` gets `margin-bottom: 44px`. `.hero__foot` loses its top border. New, effort S.
- **Ticker removed:** `TickerBand` and the `.ticker` CSS are removed (see §1). Effort S.
- **Collections:** `Collections` L1680-1748. Changed, effort S.
  - The eyebrow "Chapter I · Collections" is removed.
  - Title: "Three collections / One philosophy" with no em.
  - Cards drop the "— 01" label. `.col-card__over` changes to `1fr auto` and `.col-card__cta` to `justify-self:end; font-size .62rem`.
  - The cards now **deep-link**: `Shop.html#ski`, `#apparel` and `#accessories` become `/collection#ski` and so on. This needs the collection hash handling (see Shop).
- **Experience / Next event:** `Experience` L2136-2228. The section moves to third place. Changed, effort M.
  - The eyebrow is removed and the title is "Try a pair on the mountain" with no em.
  - The card is now **data-driven**: `window.zaiNextEvent()` fills the date (`next.short`), `next.title`, `next.venue || next.place` and `next.body`.
  - "Register for event →" now goes to `Events.html#event-${next.id}` instead of the mailto.
  - Port: hardcoded Samnaun card plus a mailto (`page.tsx` L201-234).
  - **DECISION (next event):** the port has events from the club API (`getEvents()`).
    - Use the first upcoming event. Link to `/events#event-<id>`.
    - When there is no upcoming event, hide the card or show a "new dates follow soon" line.
    - Do not port `window.ZAI_EVENTS`.
    - The API event has a single `date` and no `venue`. Show the API's date, or add `endDate`/`venue` fields to the club event model (see Events).
- **Latest arrivals:** `FeaturedSki` L1870-1952. Changed, effort S.
  - The eyebrow "Chapter IV" is removed. Title: "Latest arrivals of the season".
  - **New phone carousel:** `trackRef`, `onTrackScroll`, `.arrivals__dots`, and `Home.css` `.arrivals__grid` as a horizontal scroll-snap flex at ≤820px, with cards at 84% width. It replaces the stacked one-column layout.
  - v2's `arrivals` list is hardcoded and identical to the old one. The port already picks it by slug from the catalogue, with the Moncler teaser, plus DragAdd.
  - **DECISION (none):** keep the port's catalogue source. Do not use v2's names ("zai Titan" …) or hrefs.
- **Philosophy:** `Philosophy` L1751-1867 → `Philosophy.tsx`. Changed, effort M.
  - It moves after Arrivals.
  - The eyebrow "Chapter II · Philosophy" is removed.
  - Title: "Reduction to the essential," / `<span class="philo__title-l2">in pursuit of natural balance.</span>`. No em; nowrap ≥900px.
  - Lede shortened: it drops "At zai, our goal is reduction to the essential in the quest for natural balance."
  - **New `.philo__facts` line** (mono): "Founded in Disentis 2003 / First stone ski in the world 2007 / Official ski of the FIS Alpine World Championships 2011". This replaces the Stats section; all three facts are in DESIGN-NOTES.
  - **Layout:**
    - The pane is now full height: `min-height: calc(100vh - nav)` and `justify-content:center`, with `vh`-based padding and title size.
    - `.philo__step` `min-height` 210 → 0.
  - **Phones:** one still background (the first image at 0.3 opacity), no scroll animation, every step fully readable, step bars hidden.
- **Stats removed:** `StatsSection` and the `.stat*` CSS are removed. Its facts move into `.philo__facts`. The fourth stat, "Couture collaborations — four houses: Hublot · Bentley · Moncler · Saint Laurent", disappears. That is fine, because DESIGN-NOTES lists five houses (with Zegna), so the old "four" was wrong anyway. Effort S.
- **Journal:** `Journal` L2048-2133. Changed, effort S.
  - Now a **light** section: `section journal` instead of `section--dark`.
  - `.journal__all`, `.j-card`, `.j-card__body`, `.j-card__meta` and `.j-card__cta` switch to `var(--fg)`, `var(--fg-2)` and `var(--line)`.
  - The eyebrow is removed. Title: "Stories from the atelier", no em.
  - New phone carousel at ≤600px with `.journal__dots`.
  - The 3 stories are hardcoded in v2, identical to old. The port uses `getStories()`, the newest 3 with images, linking to `/journal/[slug]`.
  - **DECISION (none):** keep the API.
- **Social:** `Social` L2231-2284, `.social*` CSS added to `Home.css`. New, effort S.
  - An Instagram block at the end of Home, identical to the About page's `Social`: same six shots, same CSS.
  - The port's About already has it (`src/app/about/page.tsx` L136-166, CSS in `about.css` L91+).
  - Move it to a shared component, e.g. `src/components/site/Social.tsx`, and move its CSS out of `about.css` to `shared.css`, or duplicate it into `home.css`.
  - Handle: see the DECISION on social URLs in §5.
- **Quiz removed from Home:** the port's `<Quiz variant="editorial" eyebrow="Chapter III · Matchmaker" …>` (`page.tsx` L245-251) moves to `/collection`. Events' "Find your ski" link must follow (see Events). Effort S.
- **Colour-only, `Home.css`:**
  - `.philo__lede` `#cfd5e0` → `rgba(…,.85)`.
  - `.exp__list .mono` `#8a95ad` → `.62`.
  - The phone `.philo__step-body` `#c2c9d6` is removed.
  - Plus the inline `#8a95ad` eyebrows in `page.tsx` and `Philosophy.tsx`, which go away with the eyebrows.
  - Effort S.

### Shop / collection (`ShopPage` L2297-2438, CSS `css/Shop.css`) → `src/app/collection/page.tsx`, `src/components/shop/*`, `src/styles/pages/shop.css`

**Data check:** v2 `SKIS`, `SKIS_SOON`, `APPAREL`, `APPAREL_SOON`, `ACCESSORIES` and `ACCESSORIES_SOON` (L2952-3337) were evaluated and deep-compared with old `Shop.jsx`. They are identical in items, fields and order. `PGCard` and `ProductGrid` are unchanged. The port keeps reading the catalogue from the club API, so no data migration is needed.

The port's `shop.css` is the old file nested under `.shop { … }`. Add the new rules inside that nesting.

- **Ski service (new section):** `SkiService` L2562-2585, `.skiservice*` → new `src/components/shop/SkiService.tsx`, rendered after Accessories. New, effort S.
  - Content: the heading "Care and love for your ski", three paragraphs (L2575), and "Contact us for details" → `mailto:info@zai.ch?subject=Ski%20service`.
  - It needs the **new asset** `skiservice.jpg` (WebP, 500×522), shown at `aspect-ratio: 500/522`.
  - The Footer links to it as `/collection#skiservice`.
  - **DECISION (facts):** the copy says "the latest Montana machine" and "we can even touch up acetate". Neither DESIGN-NOTES nor the booklet mentions ski service, Montana or acetate. Get the owner to confirm before shipping.
- **Matchmaker moves here:** `ShopPage` L2433-2436 renders `<Quiz eyebrow="Matchmaker" title="Find the ski that is yours." intro="Tell us how you ski…">` after Ski service, in the **photo layout**, which is the only layout v2 has.
  - Port: `<Quiz products=…/>` uses the card variant. Switch it to the photo layout, pass the title and intro, and keep `products={quizProducts(products)}`.
  - Repoint every `/#quiz` link to `/collection#quiz`.
  - Changed, effort S.
- **Matchmaker pop-up (new):** `MatchmakerPop` L2588-2619, `.mm-pop*` → new client component on `/collection`. New, effort S.
  - A fixed card at bottom-left, at z-index 90, appears 1.2 s after load.
  - Text: "Would you like to find the ski that is best for you?" with "Take the ski matchmaker →", which scrolls to `#quiz`.
  - It does not remember being closed. Suggest remembering that in `sessionStorage`.
  - No clash with BackToTop (bottom-right) or the bag drawer (z-index 300).
- **Quick bar extras:** `QUICK_EXTRAS` L2499-2505 adds "Ski service" and "Ski matchmaker" after a divider (`.quickbar__extra`). The scroll-spy ids become `ski, apparel, accessories, skiservice, quiz` (L2307). Goes in `ShopTop.tsx`. Changed, effort S.
- **Quick bar restyle:** `.quickbar__btn` changes from an underlined tab to a padded button with a solid burgundy `#7D1E2C` fill and white text when active. Gap 32 → 4px, font .68 → .78rem, horizontal scroll with the scrollbar hidden. Changed, effort S.
- **Hash deep links (new):** L2332-2356. On load (timers at 80 ms and 700 ms, plus `load`) and on `hashchange`, the page scrolls to `#ski`, `#apparel`, `#accessories`, `#skiservice` or `#quiz`. `quickScrollTo(id, behavior)` offsets for the nav and the bar.
  - The port has no equivalent, so `/collection#apparel` (Footer, product back-link, Home Collections) lands under the fixed nav today.
  - Goes in `ShopTop.tsx`. New, effort S.
- **Per-section filters (new):** `FILTERS` L2623-2760, `FilteredSection` L2761-2855, `.pf*`. New, effort M.
  - Each section header gets a "Filter (n) +" toggle that opens chip groups: OR inside a group, AND across groups.
  - Sort chips: Featured, Price ↑, Price ↓. "New in" is gone.
  - "Clear all" button. Empty state: "No models match these filters."
  - Groups:
    - Ski: Terrain (Piste, All-mountain, Off-piste), Surface (Stone, Wood, Titanal, Rubber), Collab (Blossom), Season (New).
    - Apparel: Layer (Outer, Mid, Base, Casual), For (Men, Women), Collab (Loro Piana, Zimmerli), Season.
    - Accessories: Type (Helmet, Goggles, Poles, Other), Collab (KASK, KOO), Season.
  - It needs a client wrapper around `ProductGrid`. `collection/page.tsx` is a server component today.
  - **DECISION (filter source):** the predicates are hardcoded against v2 ids and strings, for example `ID("blade","titan")`, `ID("helmet")`, `p.family==="tools"`, a regex on `terrain`, `/Loro Piana/` on the kicker and `/Zimmerli/` on the name.
    - The port gets `slug`, `family`, `cardTerrain`, `cardKicker`/`tagline` and `isNew` from the club API. Today's slugs and strings match v2 exactly, as checked against `catalog.data.json`. A product added later in the club admin would silently miss a Surface or Type chip.
    - (a) Port the FILTERS as they are, mapped to port fields. Cheap, but brittle.
    - (b) Add filter tags or a material field per product in the club admin/API, and build the chips from them. This touches the club repo.
- **Section header:** `SectionHeader` L2856-2880. Changed, effort S.
  - Title and count on one row, lede full width below (`grid-template-areas: "title count" "lede lede"`). The count area also holds the Filter button.
  - Title `clamp(54px,9vw,140px)` → `clamp(40px,4.6vw,76px)`. Lede max-width 88ch → none.
  - Tighter spacing: `.cat-section` padding-top 60 → 0, `.cat-head` 40/24 → 44/8, `.grid-sec` padding-top 60 → 20.
  - The count shows the filtered length. Label: "NN objects" → "NN models".
- **Coming-soon bands:** structure unchanged. They sit outside the filters. The port renders them only when the API returns `soon` items. No change.
- **Product cards:** v2 `PGCard` still links `Product.html?ski=`. Keep the port's `DragAdd` cards and `/collection/[slug]`. No change.
- **Colour-only, `Shop.css`:** `.shop-hero__meta` → `.62` and `.shop-hero__jumps a` → `.85`. Effort S.

### Product (`ProductPage` L4335-4747, CSS `css/Product.css`) → `src/app/collection/[slug]/page.tsx`, `src/components/product/ProductView.tsx`, `src/styles/pages/product.css`

**Data check:** v2 `PRODUCTS` (11 skis), `STONE_TABLE`, `STONE_PACKAGE`, `WARRANTY_ONLY`, `window.ZAI_SOFT` (18 entries) and `P_SUIT_*`/`P_POLE_*` were deep-compared with old `Product.jsx`/`ProductSoft.jsx`. **All are identical.**

`SKI_ORDER`, `GLOSS`, `Spec`, `HeroSki`, `BuyBar`, `ProductStory`, `TechData`, `Included` and `RelatedSkis` are unchanged. The port keeps `getProduct(slug)` from the API. There are no copy changes on this page.

- **Image gallery with thumbnails:** `HeroGallery` L4384-4416, used in `HeroShell` L4453 → `HeroShell` in `ProductView.tsx`. New, effort M.
  - `.ph2__visual` becomes `.ph2__media`: the main image plus a row of 72px thumbnails (`.ph2__thumbs`/`.ph2__thumb`, active border burgundy).
  - The images are `[p.img, ...p.gallery]`, padded to 3 slots. An empty slot shows "image 02"/"image 03" (`.ph2__visual--empty`).
  - On phones the media block comes first and thumbnails shrink to 60px.
  - **DECISION (gallery data):** no v2 product has `gallery`, so v2 shows two empty placeholder slots on every product. The port's `ApiProduct` carries only `imageUrl`.
    - (a) Add an image list per product in the club admin/API and map it in `toProduct`. This touches the club repo.
    - (b) Port the component but render thumbnails only when there is more than one real image. Never show "image 0N" placeholders.
- **BuyBar and hero CTA:** v2 still has "Enquire" → `mailto:info@zai.ch?subject=Enquiry…` (L4447-4450, L4588-4591).
  - The port deliberately replaced these with "Add to bag", variant pills, sold-out and low-stock states, and Stripe checkout.
  - **DECISION:** keep the port's bag flow and ignore v2's mailto.
  - The gallery must also fit beside the port's extra hero content (variant pills, messages). That is layout only.
- **Colour-only, `Product.css`:**
  - `#8a95ad` → `.62` on `.pd-bar__len`, `.pd-story__kv .mono`, `.pd-story__note`, `.pd-rel__row .mono` and `.pd-rel__tag`.
  - `.pd-story__body p` → `.85`. `.pd-tip__b` → `#f5f1e8`.
  - Also apply this to the port-only `.pd-bar__msg` (product.css L130).
  - Effort S.

### Events (`EventsPage` L4748-4963, `window.ZAI_EVENTS`/`zaiNextEvent` L1-41, CSS `css/Events.css`) → `src/app/events/page.tsx`, `src/components/events/Upcoming.tsx`, `src/lib/shopApi.ts` (`toEvent`, `toPastEvent`), `src/lib/content.ts`, `src/styles/pages/events.css`

- **Events become a shared global:** `window.ZAI_EVENTS` L3-33. Each event adds `id`, `start`, `end`, `short` (e.g. "21.10.2026") and `venue` ("at Hotel Chasa Montana*****"). `zaiNextEvent()` returns the first event not yet ended, else the last. It is read by Events `Upcoming` (L4781) and Home `Experience` (L2137). Changed, effort M.
  - **DECISION (event source):** the port gets events from the club API (`getEvents()` → `ApiEvent {id,title,tag,location,date,description,imageUrl}`). Keep the API and do not port `ZAI_EVENTS`.
    - (a) Derive `short` from `date` and take `venue` from the description, following the port's current `meta` convention.
    - (b) Add `endDate` and `venue` to the club event model. Multi-day ranges like "07.–10.12.2026" need (b).
- **Deep link `#event-<id>` opens the modal:** `Upcoming` effect L4794-4803 reads the hash and listens for `hashchange`. Closing clears the hash with `history.replaceState` (L4804-4807). Port ids are club ids, so `/events#event-<club id>` works. Keep the port's `useDialogFocus` and scroll lock. Goes in `Upcoming.tsx`. New, effort S.
- **Event modal two-column on desktop:** `Events.css` L66-73, `@media (min-width:900px)`. The box is `min(980px,100%)` with `grid-template-columns: 1.05fr 1fr` (image left, details right), and gets new `.ev-modal__visual`, `__body`, `__title` and `__text` sizes. Goes in `events.css` inside `.events {}`. Changed, effort S.
- **Past events:** v2 `pastEvents` L4782-4790 is the same hardcoded list as before.
  - **DECISION (none):** keep the port's API source (last 12 months, section hidden when empty).
- **"Find your ski" target:** `EventsCta` L4955 changes `Home.html#quiz` → `Shop.html#quiz`. The port's `href="/#quiz"` (`events/page.tsx:65`) becomes `/collection#quiz`. Changed, effort S.
- **Port-only behaviour to keep:** the port uses `key={e.id}` (v2 still uses the title) and shows a "New dates follow soon." empty state (v2 has none). Keep both.
- **Colour-only:** `.ev-past__meta` and the inline "Past events" eyebrow (`#8a95ad`) → `.62`. Effort S.

### About (`AboutPage` L4970-5245, CSS `css/About.css`) → `src/app/about/page.tsx`, `src/styles/pages/about.css`

- **Structure:** unchanged (Hero → 6 `SectionRow`s → Visit → Social). The six sections' text, images, alt text and object positions are identical (L5004-5052). The unused `Philosophy` tenets component is still defined and not rendered, as before.
- **Instagram:** `@zai_ski` → `@zaiski`, `https://www.instagram.com/zai_ski/` → `https://www.instagram.com/zaiski` (L5216, 5220, 5231), in `about/page.tsx` L151, 154 and 158. Copy/link change, effort S. See the DECISION on social URLs in §5.
- **Visit "Next event":** `Visit` L5146-5185 is still hardcoded in v2 ("Next event · 07.–10.12.2026 / zai Ski Experience Days / Hotel Chasa Montana, Samnaun"). In the port it is `Visit` L110-134.
  - **DECISION:** it is already stale against the API. Either wire it to the first upcoming event (effort S), as on Home, or keep it static as v2 does.
- **Colour-only:** `.about-hero2__meta` → `.62`. The port dropped that block, so this is a no-op.

### Journal / Story (`StoryPage` L5251-5443, CSS `css/Story.css`) → `src/app/journal/page.tsx`, `src/app/journal/[slug]/page.tsx`, `src/styles/pages/story.css`

- **Structure:** unchanged (Hero → Featured → Archive).
- **Data:** v2 `FEATURED` and `ARCHIVE` are the same hardcoded data as before: 8 stories, the "Lea Hartmann" byline, "no. 048", and `href="#"`.
  - **DECISION (none):** keep the club API (`getStories()`, featured flag or newest story, `/journal/[slug]`).
  - Do not bring back the byline or the issue number. DESIGN-NOTES says the Seiler name and interview are invented.
- **Article page:** v2 has none. The port's `/journal/[slug]` and `.jp-article` CSS stay.
- **CSS:** `Story.css` differs only in `.jp-hero__meta` → `.62`, which is a no-op in the port.

---

## 3. New pages

### New page: Dealers → `/dealers` (`css/Dealer.css`)

- **Code:** IIFE L5449-6329.
  - `DEALERS` L5454-6120: a hardcoded array of **74 dealers** with fields `r` region, `c` country, `n` name, `a` street, `city`, `w` website, `e` email, `p` phone.
    - Europe 61: CH 28, AT 6, CZ 6, DE 5, IT 5, FR 4, BG 3, NL 3, UK 1.
    - North America 10: US 8, CA 2.
    - Asia 3: AZ, HK, KR.
    - 68 have a website, 12 an email, 71 a phone. "Skiis & Biikes" appears twice.
  - `REGIONS` L6121 = Europe, North America, Asia.
  - `slug()` L6122 builds the anchor ids `r-<region>` and `c-<country>`.
  - `stickyOffset()` and `jumpTo()` L6125-6137 smooth-scroll, offset by the nav height plus the jump bar height.
- **Sections (`DealerPage` L6138-6325):**
  1. **Hero** L6230-6242 (`.ctex-hero`): "Dealers · worldwide" / "find a zai dealer" / strap "— You can purchase zai skis at different ski stores around the world".
  2. **Sticky country bar** L6242-6286 (`nav.dealer__jump`, `top` = measured nav height).
     - Region buttons expand into a horizontal strip of countries.
     - Scroll-spy (L6159-6187) highlights the country in view, in burgundy.
     - L6194-6225 keeps the active chip visible, waiting 560 ms after a region change.
  3. **Region sections** L6286-6324: region h2, then per country an h3 plus a 2-digit count, then a 3-column card grid (name, address, website `https://<w>` in a new tab, `mailto:`, phone).
- **Data:** nothing in the port or the club has dealers.
- **External URLs:** 54 unique dealer websites across 68 entries, all rendered as `https://` + `w`, plus 12 dealer `mailto:` addresses. The full list is only in `DEALERS` L5454-6120. Copy it from there, don't retype it. Examples: www.sport-gruber.at, www.strolz.at, www.zegg.ch, www.snowandrock.com, www.gorsuch.com, www.ogasaka.kr, summit-sport.cz.
- **CSS:**
  - `Dealer.css` is **byte-identical to `Shipping.css`** (SHA-256 8B55618B…), headed "Footer-only info pages: Dealers, Shipping". Port it once, e.g. as `src/styles/pages/info.css`. Dealers uses lines 4-68 and Shipping lines 70-94.
  - `.dealer__jump-region sup` is unused.
  - It relies on `.ctex-hero*`, which the port already has in `shared.css`.
- **Assets:** none.
- **Effort:** M. The page is static, but the sticky bar's scroll-spy and auto-scroll need a client component and testing at 390px.
- **DECISION (dealer list):** v2 hardcodes 74 third-party businesses.
  - (a) Ship them as a static `src/lib/dealers.ts`. The owner must confirm the list is current.
  - (b) Add a dealers table and endpoint to the club API, like the catalogue and events. More work, and it touches the club repo.
  - Recommendation: (a), with the owner checking the list.
  - Also check that the dealer sites serve HTTPS, since v2 forces `https://`.

### New page: Shipping → `/shipping` (`css/Shipping.css`, identical to Dealer.css)

- **Code:** IIFE L6331-6410, `ShippingPage` L6335-6406. Fully static, in a 2-column `ship__grid` (mono label, then body).
- **Sections:**
  1. **Hero** L6343-6355: "Service · shipping" / "shipping" / "— delivery, costs and tracking".
  2. **Carriers** L6359-6375: "Who delivers your order". In Switzerland, Planzer Paketdienst or Swiss Post. Outside Switzerland, Würth.
  3. **Good to know** L6376-6381:
     - no delivery to PO boxes;
     - on partial shipments, shipping is charged once;
     - orders are processed and shipped Monday to Friday, 08:00-17:00, excluding public holidays.
  4. **Costs and times table** L6382-6391:

     | Destination | Carrier | Charge | Free from | Delivery |
     |---|---|---|---|---|
     | Switzerland | Planzer and Swiss Post | CHF 9.– up to CHF 499.– | CHF 500.– | ≤ 7 days |
     | Europe | Würth Logistik | CHF 35.– up to CHF 499.– | CHF 500.– | ≤ 7 days |
     | Outside Europe | Würth Logistik | CHF 50.– up to CHF 1,199.– | CHF 1,200.– | ≤ 14 days |

  5. **Tracking** L6392-6397: an email with the tracking number once the order ships; status available 1-2 h later.
  6. **Questions** L6398-6405: `mailto:info@zai.ch`.
- **Data:** none fetched. **External URLs:** `mailto:info@zai.ch` only. **Assets:** none.
- **Effort:** S for the page. The DECISION below may add work to checkout.
- **DECISION (shipping terms vs checkout):** the port's checkout is **Switzerland-only**, and it shows **"Delivery: Free"** for every order.
  - Where: `CheckoutView.tsx:235` has a fixed country; `checkout.ts` requires a 4-digit postcode; `CheckoutView.tsx:306` shows "Free"; `DoneView.tsx:179` shows `order.shipping` or "Free".
  - v2 advertises CHF 9 below CHF 500 and international delivery, which the shop neither charges nor allows.
  - (a) Publish the page as is and extend checkout and the club's order pricing with international addresses and fees by destination and threshold. Effort L, touches the club API.
  - (b) Publish only the Switzerland row, and make checkout charge CHF 9 below CHF 500, unless the owner confirms delivery is free.
  - (c) Hold the cost table until the owner confirms.
  - The carriers, hours, PO-box rule and tracking text are factual claims that need owner confirmation.
  - The CHF 500 free-shipping threshold matches the Experience Card threshold (`checkout.ts:144 includesCard`). That is consistent but coincidental.

### New page: Experience Club → `/experience` (`css/Experience.css`)

- **Code:** IIFE L6412-6641, with `CLUB_URL = "https://experience.zai.ch/"` at L6416. `ExperiencePage` L6417-6426 renders the sections below under the root class `.xc`.
- **Sections:**
  1. **XcHero** L6427-6458: a full-bleed `hero-alps.jpg` (CSS grayscale) with a veil.
     - Eyebrow "zai Experience Club". h1 "Your world. / Beyond the mountain."
     - Lede: "Claim your products, sign up for zai events, and manage your personal zai ski collection all in one place."
     - CTAs: "Join the club →" (CLUB_URL, new tab, Magnetic) and "How it works" (`#xc-how`).
     - Facts: "Free to join" · "Exclusive events" · "Points and rewards".
  2. **ExpCard** L6459-6465: `<img src="assets/zai-member-card.png" alt="zai Experience Club member card">`.
  3. **XcCard** L6466-6489: "zai experience card" / "Your key to everything zai".
     - Lede: open to everyone, no purchase needed; register products "to earn points and unlock more".
     - Three numbered steps (create an account; register products to earn points; earn points, join events, unlock privileges), with the card image on the right.
  4. **XcSteps** L6490-6530 (`#xc-how`, dark): "How it works / Get your zai experience card", in 4 steps.
     - Tap the card with your phone. Claiming it as a new client gives a yearly chance to "win a weekend getaway for two, revealed through a mystery box".
     - Select your purchased items in the portal.
     - Unlock benefits: free ski insurance, events, factory tours, quarry visits, meet-and-greets.
     - Experience zai: events and lab visits.
  5. **XcBenefits** L6531-6565: "Exclusive benefits / What you unlock", with 3 cards: Free Ski Insurance, Exclusive Events, Your Collection.
  6. **XcTiers** L6566-6621 (dark): "Loyalty tiers / Points & tiers", with 5 tiers and an event voucher each:

     | Tier | Points | Voucher |
     |---|---|---|
     | White | 500-2,499 | CHF 25 |
     | Blue | 2,500-4,999 | CHF 50 |
     | Red | 5,000-9,999 | CHF 100 |
     | Black | 10,000-14,999 | CHF 200 |
     | Diamond | 15,000+ | CHF 300 |

     The note says each voucher is one-time, valid two years, one per member per tier.
  7. **XcJoin** L6622-6637: "Join the club / Free to join, no purchase needed." plus "Sign up / Log in →" (CLUB_URL, new tab).
  8. Then Footer and BackToTop.
- **Data:** static copy. It mostly matches the club's own copy:
  - The tier thresholds match the club's `Rewards.tsx`.
  - The CHF 25 and CHF 300 vouchers and the Free Ski Insurance text appear in the club's `en.json`.
  - **No source was found** for the "weekend getaway for two … mystery box" claim.
- **External URLs:** `https://experience.zai.ch/` (two CTAs). Internal anchor `#xc-how`.
- **CSS:**
  - `Experience.css` (87 lines) overrides `.xc .btn--accent` to burgundy. The tier colours are at L54-58.
  - Lines 28-34 (`.xc-ecard*`, a CSS-drawn card) are dead, because the image is styled by `.xc-ecard-img` at L85. Skip them.
- **Assets:**
  - `assets-new/zai-member-card.png` is new. It is WebP data despite the .png name, 1024×644. Rename it to `.webp` or re-encode it.
  - `hero-alps.jpg` already exists in the port.
- **Effort:** M. Six static sections plus the Nav/Footer re-pointing.
- **DECISION (club URL):** v2 hardcodes `https://experience.zai.ch/`. The port uses `clubUrl()`: env `NEXT_PUBLIC_CLUB_URL`, default `https://zai.onchainlabs.ch`.
  - Use `clubUrl()` for every CTA. Change only the env value, and only once experience.zai.ch is live.
  - Only OS systems AG can add zai.ch subdomains, so check the subdomain exists first.
- **DECISION (points and tiers copy on the main site):** the page implements no points, account linking or NFT minting. Its CTAs only link out, and there is no NFT, wallet or mint wording (checked by grep). But it **promotes** points, tiers, vouchers and "register/claim products":
  - the XcHero fact "Points and rewards";
  - the XcCard steps;
  - XcSteps;
  - all of XcTiers.

  The owner should decide whether this description of the club belongs on the main site. If not, drop XcTiers and the "earn points" lines, and the page becomes card + events + insurance.
- **DECISION (unverified claim):** "weekend getaway for two … mystery box" (L6493) needs the owner to confirm it, or it comes out.
- **Consistency:**
  - The page never states the ≥ CHF 500 card rule. Its "no purchase needed" refers to club membership.
  - Keep the port's done-page line "Your zai Experience Card is in the parcel".
  - The checkout done-page CTA "Discover the Experience Club" (`DoneView.tsx:202`) could point to `/experience` or stay on `clubUrl()`.
  - Avoid duplicating the AccountPanel's "Open the Experience Club" button in a confusing way.

---

## 4. Copy changes in existing components

| Where | Old (and port) | v2 |
|---|---|---|
| Home hero title (`Hero.tsx`) | The world's *finest* ski, … in the *Swiss Alps*. | same words, no italics |
| Home hero lede | "zai means "tough" in Romansh, resilient, robust, cool. But zai also means being free. It's about living motion…" | starts at "It's about living motion…" |
| Home hero scroll hint | "Scroll to begin" | removed (line only) |
| Home Collections | eyebrow "Chapter I · Collections"; "Three collections / *One* philosophy"; card label "— 01" | no eyebrow, no italics, no number label |
| Home Philosophy | eyebrow "Chapter II · Philosophy"; "Reduction to the *essential,*…"; lede starts "At zai, our goal is reduction to the essential in the quest for natural balance." | no eyebrow, no italics; that first lede sentence is dropped; new facts line "Founded in Disentis 2003 / First stone ski in the world 2007 / Official ski of the FIS Alpine World Championships 2011" |
| Home Quiz | "Chapter III · Matchmaker" / "Find the ski that is *yours*." | moved to `/collection`, eyebrow "Matchmaker", "Find the ski that is yours." |
| Home Arrivals | "Chapter IV" / "Latest arrivals *of the season*" | no eyebrow, "Latest arrivals of the season" |
| Home Stats | "Chapter V · Milestones" plus 4 stats | removed |
| Home Journal | "Chapter VI · Journal" / "Stories from the *atelier*" | no eyebrow, "Stories from the atelier" |
| Home Experience | "Chapter VII · Experience" / "Try a *pair* on the mountain"; hardcoded Samnaun card | no eyebrow, no italics; card from the next event |
| Home Social (new) | – | "Instagram · @zaiski" / "Follow us on Instagram" / "Follow zai →" |
| Quiz default title | "Six questions. *One* pair." | "Six questions. One pair." |
| Collection hero (`ShopTop.tsx`) | "*zai* collection" | "zai collection" |
| Collection count | "NN objects" | "NN models" |
| Collection quiz intro | (none, card default "Our atelier's fitting questionnaire…") | "Tell us how you ski and we'll tell you which zai belongs under your feet. Six questions, and every answer is weighed against the whole collection." |
| Collection new strings | – | Quick bar "Ski service", "Ski matchmaker"; Filter / Clear all / "No models match these filters."; pop-up "Would you like to find the ski that is best for you?" / "Take the ski matchmaker →"; Ski service text L2575 |
| Events hero | "zai *events.*" | "zai events." |
| Events Upcoming | "Exclusive zai *experiences*" | "Exclusive zai experiences" |
| Events CTA | "Not sure which pair to *test*?" | "Not sure which pair to test?" |
| About hero | "about *zai.*" | "about zai." |
| About Visit | "Try a *pair* on the mountain" | "Try a pair on the mountain" |
| About Social | "Instagram · @zai_ski" | "Instagram · @zaiski" |
| Journal hero | "the zai *journal.*" | "the zai journal." |
| Journal archive | "All *stories*" | "All stories" |
| Footer newsletter | "Be a part of our *innovations*." / "Do you share our passion for ski, snow and mountains? Discover the zai view and receive inside news from the zai ski world. Never miss an innovation or an event." | "Be a part of our innovations." / "Inside news from the zai ski world: innovations and events." |
| Cart drawer | port: "Bag (n)" / "Your bag is empty." / "Browse the collection" | v2: "Your cart" / "You haven't added any products" / "Browse products". Keep the port's wording, see Cart drawer |

Product page: no copy changes. About sections and Journal stories: no copy changes.

---

## 5. Nav and footer link lists

### Nav

| Label | old design | port | v2 → proposed port route |
|---|---|---|---|
| Home | Home.html | `/` | `/` |
| Collection | Shop.html | `/collection` | `/collection` |
| Events | Events.html | `/events` | `/events` |
| About | About.html | `/about` | `/about` |
| Journal | Story.html | `/journal` | `/journal` |
| zai Experience Club (CTA) | `#` | `clubUrl()` (external) | Experience.html → **`/experience`** (DECISION §2 Nav) |
| Search icon | no-op | no-op | no-op |
| Account | – | `AccountButton` (port only, keep) | – |
| Bag | "Bag (0)" no-op | `Bag (n)` → BagDrawer | "Bag (0)" → CartDrawer (keep port) |
| Mobile menu | 5 links + Experience | same, Experience external | same, Experience → `/experience` |

### Footer

| Column | old design | port | v2 → proposed port route |
|---|---|---|---|
| Visit | zai AG, Kesselstrasse 15, 8957 Spreitenbach, Crott 4, 7603 Vicosoprano · CH, "Bregaglia · Graubünden", plus logo | same | same text, no logo (the logo moves to the newsletter row) |
| Collection | Titan, Stone Marble, Summit, Spada, Apparel, Accessories (no links) | Titan, Stone White Marble, Summit (catalogue → `/collection/<slug>`), Apparel (`/collection#apparel`), Accessories (`/collection#accessories`) | **removed** |
| Atelier | About, Process, Journal, Events, Experience Card, Contact (no links) | About `/about`, Process (–), Journal `/journal`, Events `/events`, Experience Card (–), Contact (–) | **removed** |
| Explore (new) | – | – | Collection `/collection` · Events `/events` · About `/about` · Journal `/journal` · zai Experience Club `/experience` |
| Service (new) | – | – | Dealers `/dealers` · Ski service `/collection#skiservice` · Shipping `/shipping` |
| Index / Socials | Index: Instagram, YouTube, LinkedIn, Terms, Privacy (no links) | Index: Instagram → `instagram.com/zai_ski/`; YouTube, LinkedIn, Terms, Privacy (no links) | **Socials**: Instagram `https://www.instagram.com/zaiski` · Facebook `https://www.facebook.com/zaiski/` · LinkedIn `https://www.linkedin.com/company/zai-ski` · YouTube `https://www.youtube.com/user/ZaiDisentis` (all new tab) |
| Bottom bar | © MMXXVI · crafted in Switzerland · all rights reserved | same | Terms (`#`) · Privacy (`#`), then the same © line |

- **DECISION (social URLs):** four handles are new facts. Instagram changes `zai_ski` → `zaiski`, and the Facebook `zaiski`, LinkedIn `zai-ski` and YouTube `ZaiDisentis` links are new. DESIGN-NOTES does not list them. Check that each account exists and is zai's before publishing.
- **DECISION (legal pages):** see §2 Footer.
- **Route dependency:** link Dealers, Shipping and Experience only once those pages exist, so the footer doesn't ship dead links.

All external URLs in v2, apart from the 74 dealers:

- the four socials above;
- `https://experience.zai.ch/`;
- `mailto:info@zai.ch`, with the subjects "Ski service", "Enquiry", "Length", and "Registration — <title>".

---

## 6. Asset check

All 67 v2 assets were matched by exact path under `public/assets/`. Dimensions were read from the WebP headers of the original v2 assets and from the public PNG/JPEG headers, with a script outside the repo (`D:\Temp\claude\…\scratchpad\assetcheck\check.js`).

**No image has a different aspect ratio (within 1%), so v2 does not swap in a different photo or crop anywhere.** The differences are only v2's downscaled WebP re-encoding. Keep the port's larger originals.

| v2 asset(s) | v2 size | public size | verdict |
|---|---|---|---|
| about-apparel / -development / -growth / -manufactory / -origin / -research .jpg | 800×808, 1248×1236, 1248×1260, 1248×1236 ×3 | identical | SAME |
| acc-goggles-koo.jpg, keyed/acc-goggles-koo.png | 500×571 | 500×571 | SAME |
| acc-beanie-corvatsch.jpg | 963×1100 | 2234×2553 | rescaled |
| acc-helmet-kask, acc-lip-balm, acc-pole-carbon/-freeride/-teleskop/-turas .png | 963×1100 | 1576×1800 (lip-balm 2234×2551) | rescaled |
| keyed/ beanie, helmet-kask, lip-balm, 4 poles .png | 963×1100 | 1575-2234 wide | rescaled |
| accessories-helmet-goggles.jpg | 989×1400 | 989×1400 | SAME |
| alps-peak.jpg, bundle/alps-peak.jpg | 1200×1600 | 1200×1600 | SAME |
| apparel-cuff.jpg | **1270×1800** | 988×1400 | rescaled; **v2 is larger** |
| apparel-gilet.jpg, 5× apparel-zimmerli-*.jpg | 500×571 | 500×571 | SAME |
| apparel-hoodie / -midlayer / -ski-suit-women .jpg | 800×914 | 800×914 | SAME |
| apparel-ski-suit-men.jpg | 1576×1800 | 2234×2551 | rescaled |
| event-corvatsch-carve.jpg | 1800×1253 | 2400×1670 | rescaled |
| exp-carve.jpg | 1800×1258 | 2400×1677 | rescaled |
| hero-alps.jpg | 1800×1200 | 1800×1200 | SAME |
| journal-20-years.jpg | 1800×1201 | 2000×1334 | rescaled |
| journal-cellulose / -marble-2 / -wool-group / -wool .jpg | 800×450 | 800×450 | SAME |
| philo-innovation.jpg | 1248×1236 | same | SAME |
| philo-materials-stone.jpg, philo-materials.jpg | 1080×1080 | same | SAME |
| philosophy-defender.jpg | 1800×1279 | same | SAME |
| quiz-corvatsch.jpg | 1800×1208 | 2400×1611 | rescaled |
| seiler-benedikt-lab.jpg | 1143×642 | same | SAME |
| ski-stone-slate-binding.jpg | 1120×1400 | same | SAME |
| ski-blade, -disruptor-black/-orange, -moncler-zai, -onza, -stone-black-marble, -stone-marble, -summit, -titan .png | …×1400 | …×1800 | rescaled |
| ski-stone-slate.png | 355×1400 | 597×2353 | rescaled |
| ski-wood-smoked-oak.png | 339×1400 | 564×2328 | rescaled |
| zai-logo.svg, zai-logo-stacked.svg | svg | svg (a few bytes different) | SAME |

- **apparel-cuff.jpg:** the only case where v2's copy has more pixels than the public file. Ask the designer for the higher-resolution original.

**New assets** (in `design-v2/assets-new/`, missing from `public/`):

| asset | content | used by |
|---|---|---|
| `hero.mp4` | MP4, 3,136,364 bytes | Home hero video |
| `skiservice.jpg` | **WebP**, 500×522, 31 KB | Collection › Ski service |
| `zai-member-card.png` | **WebP**, 1024×644, 10 KB | Experience › ExpCard |

Copy them to `public/assets/`. Rename the two images to `.webp` or re-encode them, because some tools trust the extension.

**Public images v2 no longer lists:**

- `ski-laisa.png`, `ski-spada-rubber.png`, `ski-zegna.png`. These are not referenced in `src`, but they may be served by image URLs from the club DB. Check before deleting.
- `bundle/accessories-helmet-goggles.jpg`, `bundle/apparel-cuff.jpg`, `bundle/hero-alps.jpg`, `bundle/philosophy-defender.jpg`, `bundle/seiler-benedikt-lab.jpg`, `bundle/ski-stone-slate-binding.jpg`. Not referenced in `src`. v2 keeps only `bundle/alps-peak.jpg`, which `home.css` uses.

---

## 7. Suggested order of work

Before starting, get answers on the DECISION items that block work:

- Shipping terms;
- social handles;
- legal links;
- Experience page points copy;
- ski-service facts;
- dealer list;
- the "mystery box" claim.

The rest of the DECISION items keep the port's current data sources and need no answer.

1. **Foundation (S, about 2 h)**
   - Colour swap across `tokens.css`, `shared.css`, `quiz.css` and the page CSS, plus inline colours.
   - Remove the marquee, ticker and card-quiz CSS.
   - The `.nav__mobile` fix and the `.ctex-hero` mobile banner.
   - Strip all 19 `<em>` emphasis words and the "Chapter" eyebrows.
   - Delete `Marquee.tsx`.
2. **Assets (S, 15 min)**
   - Add `hero.mp4`, `skiservice.webp` and `zai-member-card.webp` to `public/assets/`.
   - Optionally take the larger `apparel-cuff.jpg`.
3. **Home (M-L, about 1 day)**
   - Hero video and copy.
   - New section order.
   - Collections deep links.
   - Philosophy facts and layout, including the phone fallback.
   - Arrivals and Journal phone carousels, with Journal as a light section.
   - Shared `Social` component (taken from About).
   - Next-event card from `getEvents()`.
   - Remove the Stats and Quiz sections.
4. **Collection (M-L, about 1 day)**
   - Hash deep-link handling and the quick bar extras and restyle (do these first, because Home and Footer link into them).
   - Quiz in the photo layout at the bottom.
   - Ski service section.
   - Matchmaker pop-up.
   - Section header layout and the "models" count.
   - Filters (M) once the filter-source DECISION is made.
5. **Events, About and Journal (S-M, about half a day)**
   - `#event-<id>` deep link and the two-column modal.
   - "Find your ski" → `/collection#quiz`.
   - Instagram handle.
   - About Visit wired to the next event (optional).
   - Copy without italics.
6. **Product (M, about half a day)**
   - Gallery with thumbnails, gated on real images (DECISION).
   - Colour tweaks.
7. **New pages (M, about 1 day)**
   - Shared `info.css`.
   - `/shipping` (S, content per the DECISION).
   - `/dealers` (M, static `dealers.ts` plus the sticky scroll-spy bar).
   - `/experience` (M, `clubUrl()` for every CTA, points copy per the DECISION).
8. **Nav and Footer (M, about half a day; after 7)**
   - New footer layout and columns.
   - Drop the catalogue fetch from the Footer.
   - Socials, legal bar per the DECISION, and the Service links.
   - Nav CTA → `/experience` with an active state.
   - Optional: the v2 look for the bag drawer (S).

**Total:** about 4-5 days of front-end work. Allow extra for (a) any club-API additions (dealers, gallery images, event end date and venue, filter tags) and (b) checkout shipping fees, if the owner confirms the v2 shipping table. The shipping fees alone are about L.

## What could not be determined

- Which Instagram, Facebook, LinkedIn and YouTube accounts are zai's real ones.
- Whether `experience.zai.ch` resolves or is live.
- Whether the 74 dealers are current.
- The real shipping rates, carriers and countries.
- The source of the ski-service claims (Montana machine, acetate).
- The source of the "weekend getaway / mystery box" claim.
- Whether the club event model can carry an end date and a venue.
