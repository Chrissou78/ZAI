# Promo popup and Promo Management

Date: 2026-12-01. Source: the client brief (promo popup + admin tab) and the design
`zai_experience_v2.promo.html` (sections PROMO POPUP, PROMO ADMIN, editor and claims modals).

## Goal

Admins run time-boxed gift campaigns. A member who opens the club while a campaign is live sees a
popup offering a points gift. Accepting credits the points once; closing it without accepting brings
it back on the member's next visit, until they accept or the campaign ends.

## Decisions taken with the owner

- **"Once per sign-in" means once per visit.** The club keeps members signed in for days, so the popup
  shows once per browser session (a new tab or window after closing the club), never on every page.
- **Promo text is single-language.** Title and message show exactly as the admin typed them. All
  surrounding UI (button, date window, confirmation, admin screens) is translated in the 5 locales
  (en, de, fr, cs, zh).
- **Web club only.** The Expo app (`apps/mobile`) is out of scope.
- **Gift points are ordinary points.** They count toward tiers and the tier vouchers like any other
  points (a 500-point gift takes a new member to White). No warning in the editor (owner, 2026-12-01).

## Data

### New table `promo_campaigns` (in `initDB()`, `api/db.js`)

| column | type | notes |
|---|---|---|
| id | TEXT PK | `randomUUID()`, like other tables |
| title | TEXT NOT NULL | 1–60 characters |
| message | TEXT NOT NULL DEFAULT '' | up to 400 characters |
| starts_on | DATE NOT NULL | first day, inclusive |
| ends_on | DATE NOT NULL | last day, inclusive; `ends_on >= starts_on` |
| points | INT NOT NULL | 1–100,000 |
| banner_url | TEXT DEFAULT '' | IPFS gateway URL from the existing upload |
| active | BOOLEAN DEFAULT TRUE | Remove sets false (soft delete) |
| created_by | TEXT | admin user id |
| created_at / updated_at | TIMESTAMPTZ DEFAULT NOW() | |

Dates are calendar days in **Europe/Zurich**. "Today" is computed in Node with
`Intl.DateTimeFormat` in that time zone (`zurichToday()` in `api/_lib/promos.js`) and passed to the
queries, so the offer and the claim use the same day. Status: `scheduled` before `starts_on`, `live` from
`starts_on` to `ends_on`, `ended` after `ends_on`.

### Claims live in `points_ledger`

A claim is the ledger row it creates; there is no separate claims table.

- `type = 'promo_gift'`, `related_id = <campaign id>`, `amount = <campaign points at claim time>`,
  `description = 'Promo gift: <title>'` (the activity feeds show the amount beside it, giving
  "Promo gift: Christmas in the Alps · +500 pts").
- New partial unique index, created like `idx_points_admin_grant_once`:
  `idx_points_promo_once ON points_ledger(user_id, related_id) WHERE type = 'promo_gift'`.
  This makes a second claim by the same member a no-op, even with two tabs or a double click.

The balance, dashboard activity and Rewards history already read `points_ledger`, so the gift appears
there with no change to those queries. The dashboard's type-to-dot-colour mapping gets a
`promo_gift` entry (gold, as in the design).

## API (all under `api/store/[...path].js`; no new top-level route)

### Member (any signed-in user)

- `GET /api/store/promos/active` → `{ success: true, data: { id, title, message, startsOn, endsOn, points, bannerUrl } | null }`.
  The live, active campaign this member has not claimed, earliest `starts_on` first (ties: oldest
  `created_at`). One promo at a time; a second live one shows on a later visit after the first is
  claimed.
- `POST /api/store/promos/:id/claim` → in one transaction on a pool client:
  1. load the campaign; 404 if missing or inactive, 409 `not_live` if outside its window;
  2. `INSERT ... ON CONFLICT DO NOTHING RETURNING id` into `points_ledger`;
  3. `COMMIT`, then return `{ success: true, data: { claimed, points, balance } }` (`claimed: false`
     means it was already claimed; still 200 so the client simply shows the confirmation with the real
     balance).

`/store/promos` is added to `NO_CACHE_PATTERNS` in `apps/frontend/src/services/api.ts` so the active
promo is never served from the sessionStorage cache.

### Admin (inside `handleStoreAdmin`, so `requireAdmin` already applies)

A non-admin gets 403: the store router now maps `requireAdmin`'s `FORBIDDEN` to 403 instead of the
generic 500.


- `GET /api/store/admin/promos` → every active campaign with `status`, `claimCount`, `pointsGiven`,
  plus `memberCount` (for the "of members" rate).
- `POST /api/store/admin/promos` / `PUT /api/store/admin/promos/:id` → validate title, message
  length, dates (`ends_on >= starts_on`), points range; return the campaign.
- `DELETE /api/store/admin/promos/:id` → `active = false`. Points already given stay.
- `GET /api/store/admin/promos/:id/claims` → `[{ name, email, claimedAt, points }]`, newest first,
  joined from `points_ledger` and `users`.
- Banner upload reuses the existing `POST /api/store/deals/admin/upload-image` (JPG/PNG/WebP, 8 MB,
  Pinata).

Editing a campaign never touches existing claims: changing points affects future claims only; moving
the dates of an ended campaign makes it run again for members who never claimed it.

## Frontend

### Member popup — `components/Promo/PromoPopup.tsx`

- Mounted once in `Layout/MainLayout.tsx`, next to `OnboardingWidget`, for signed-in users.
- On mount: if sessionStorage `zai_promo_shown` is not set, fetch `/store/promos/active`; if a promo is
  returned, set the flag and open the popup after ~900 ms.
- Layout as the design: banner (or the star placeholder when there is no banner), date window in small
  type, title, message, gift box "+500 points" with the "click the button" line, one **Accept the gift**
  button, × in the corner. Backdrop click, × and Escape close it and record nothing.
- Accept: button shows a busy state, POSTs the claim, then the popup switches to the confirmation
  ("Points are yours", new balance, **Back to the club**); the club has no toast component, so the
  confirmation is the acknowledgement. On error the popup stays open with a short translated error and the button re-enabled.
- After a successful claim it dispatches `window` event `zai:points-updated`. Dashboard, Rewards,
  PointsStore, Profile and Updates listen for it and re-fetch their balance (and the dashboard its
  activity), following the existing `zai:experience-card-updated` pattern.
- z-index above the OnboardingWidget (see the notes at the top of `OnboardingWidget.tsx`); styles in
  the club's existing style approach, matching the design's `pr-*` rules.
- `preview` prop: used by the admin; Accept calls nothing and shows "This is where it lands" with the
  explanatory line from the design.

### Admin tab — `PromoManager` in `components/Pages/AdminStore.tsx`

- New tab key `promos`, label "Promo Management", added to the tab union, tab list and render switch.
- List (design `pm-arow`): live first, then scheduled, then ended (newest start first within each);
  thumbnail, title + status badge, "date to date · N points each", claimed count, Edit and Remove.
  Header shows "N promos · M live", **Reset seen flag** (clears `zai_promo_shown` in this browser only)
  and **+ New promo**. Hint text under the list as in the design.
- Editor modal: title (60), text (400), Starts / Ends date inputs, points with quick chips
  100 / 250 / 500 / 1,000, banner drop zone with preview and ×, status note (live / scheduled / ended
  wording from the design), **Preview popup**, **Cancel**, **Save promo**. Client-side checks mirror
  the server: title required, end not before start.
- Remove asks for confirmation (it hides a campaign members may still be shown).
- Claims modal (opens on row click): eyebrow status, title, banner + text + window, stats
  (Claimed, Points given, Of members %, Each), "Who claimed it" with search on name/email, table
  Member / Email / Claimed / Points, empty states "Nobody has claimed this one yet." / "No member
  matches that search.", **Edit this promo**, **Done**.

### i18n

All new strings get keys in `en`, `de`, `fr`, `cs`, `zh` (`apps/frontend/src/i18n/locales/*.json`).
Dates are formatted in the member's locale.

## Errors and edge cases

- Claim after the window closes (popup left open over midnight on the end day): 409 → translated
  "This gift is no longer available", popup closes on the next click.
- Campaign removed while open: 404 → same message.
- Two tabs accept at once: the unique index makes one insert a no-op; both show the same final balance.
- If the unique index cannot be created (logged like the admin-grant index), the claim still checks
  for an existing `promo_gift` row for that user and campaign inside the transaction before inserting.
- Admins are members too and see live promos like anyone else.

## Testing

The repo has no automated tests today. This work adds a minimal Vitest setup for the API logic:

- Date window: status for before / first day / last day / after, in Europe/Zurich.
- Claim: first claim credits once; second claim returns `claimed: false` with no new ledger row;
  two concurrent claims produce exactly one row; inactive → 404; outside window → 409.

The claim tests run against a disposable Postgres given by `TEST_DATABASE_URL` and are skipped when it
is not set. End to end, on a local run: popup appears on a new visit, not on page changes; closing
brings it back on the next visit; Accept updates balance and activity on every page; admin list,
editor, preview (no points), claims modal and Remove all work, at desktop and phone widths.
