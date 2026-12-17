# Admin and site requests (December 2026) — design

Seven independent changes requested by the owner on 2026-12-17. All of them land on branch
`shop-backend` and go to the Dokploy preview only (zai-main, zai-expe, zai-admin on qwilon).
The live Experience Club (experience.zai.ch, branch `main`, its own database) is not touched.

Build order, smallest first; each item is tested, pushed and checked on the preview on its own:
1. Event image upload · 2. Date-time picker with Done · 3. Story placement · 4. Up to 5 product
images · 5. Latest arrivals · 6. Inquire ski · 7. Club events managed in the admin.

---

## 1. Upload button for event images

**Now:** the admin's Events form has only an "Image address" field.
**Change:** add the same "Upload image" button the product editor has, next to the field, with
a preview. It reuses `uploadImage()` (`/api/store/deals/admin/upload-image`, JPG/PNG/WebP up to
8 MB) and fills in the address. Typing an address still works.

## 2. Date and time picker with Done

**Now:** `<input type="datetime-local">` on Events, Deals and Stories; the popup is the
browser's own, so no button can be added to it.
**Change:** one admin component `DateTimeField` (value: the same local `YYYY-MM-DDTHH:mm` string
the forms use today) replacing the three inputs. The field shows the formatted date and time;
clicking it opens a popover with a month calendar (Mon-first, month navigation) and hour and
minute lists (minutes in steps of 5, plus the current value if it is not a multiple of 5), and
three buttons: **Clear**, **Today**, **Done**. Changes apply only on Done; Escape or clicking
outside cancels. Keyboard: arrows move the day, Enter = Done. Labels in the five admin
languages.

## 3. Where a story appears

**Now:** every active story shows in the club; "Show on the main site" adds the main site.
**Change:** a three-way choice **Experience Club only / Main site only / Both** replacing the
checkbox. Database: new `media_stories.show_in_club BOOLEAN NOT NULL DEFAULT true` (existing
stories keep showing in the club; `show_on_main` keeps its value). The choice maps to the two
booleans; at least one is always true.
- Club routes (`/api/store/media...`) add `AND show_in_club`.
- Club-only fields (Exclusive, media link, the members-only warning) are hidden when "Main site
  only" is picked; main-site fields (slug, main-site text) are hidden for "Experience Club only".
- **Main site waits for Published At:** `mainStories()`/`mainStory()` add
  `AND published_at <= NOW()`, as the club already does.

## 4. Up to 5 images per product

**Now:** one `image_url`; the product page gallery (`galleryImages`) is ready for more but the
API always sends `gallery: []`.
**Change:** new `shop_products.gallery JSONB NOT NULL DEFAULT '[]'` holding up to 4 extra image
addresses (validated like `image_url`). The editor's Image section shows 5 slots: slot 1 is the
main image (`image_url`), slots 2–5 the gallery; each has a preview, address field, Upload and
Remove, and slots can be moved left/right. Empty slots are dropped on save. The main site maps
`gallery` into `Product.gallery`; the product page shows thumbnails only for filled images and
none when there is only one. Cards (collection, home) keep using the main image.

## 5. Latest arrivals on the home page

**Now:** three slugs and their texts plus a fixed Moncler card are hard-coded in
`apps/main/src/app/page.tsx`.
**Change:** a per-product setting **Latest arrivals: Automatic / Always show / Never show**
(`shop_products.arrivals TEXT NOT NULL DEFAULT 'auto' CHECK (arrivals IN ('auto','always','never'))`).
The home section shows:
1. every live product set to **Always**, in collection order — all of them, rows of 4;
2. if fewer than 4 so far, filled up to 4 with the newest live **Automatic** products
   (`created_at DESC`, then collection order — the current products were imported together, so
   until new ones arrive the collection order decides);
3. **Never** products never appear.
Card text = the product's tagline. The hard-coded list and the Moncler card are removed; to keep
Moncler, the team adds it as a product and sets it to Always. The products list in the admin
shows the setting as a small badge.

## 6. Inquire ski instead of selling skis

**Rule:** skis (`grp = 'ski'`) are shown with their price but cannot be bought online.
- **Product page (ski):** "Add to bag" and the buy bar become **Inquire ski** (→
  `/ski-request?ski=<slug>`) and **Find a zai dealer** (→ `/dealers`). Apparel and accessories
  are unchanged. The home "drag to bag" is disabled for skis.
- **Server:** the checkout refuses order lines whose product is a ski (400, `ski_not_sold`), so
  skis cannot be bought through the API either; a ski already sitting in a visitor's bag is
  dropped from the bag with a note.
- **New page `/ski-request`** (layout as zai.ch/ski-request: form left, ski photo right):
  heading "YES, I would like to purchase a zai ski.", the zai.ch intro text, fields full name,
  e-mail, phone, ski (select of live skis, preselected from `?ski=`), **Inquire ski** and
  **Give us a call** (→ `https://wa.me/41819364455`). After sending: "Thank you! Your submission
  has been received!" in place of the form. Validation messages per field; a hidden honeypot
  field and a rate limit (5 per IP per 10 minutes) against spam.
- **Club API `POST /api/shop/ski-requests`:** validates, stores in new table `ski_requests`
  (id, name, email, phone, product_id, product_name, created_at, handled_at), e-mails the order
  inbox (`ZAI_ORDERS_INBOX`, same as order mails) with the details, and sends the customer a
  short confirmation ("we received your request for <ski> and will be in touch"). A mail failure
  is logged and does not fail the request (it is stored).
- **Admin:** new screen **Main site → Ski requests**: list (newest first) with date, name,
  e-mail, phone, ski, and a "Handled" toggle; open requests counted in the overview.

## 7. Club events managed in the admin (no longer from Engage/WalletTwo)

**Now:** the club's events, attendees and registrations live in WalletTwo
(`api.wallettwo.com/event/v1/api`); the admin's Events list (local `events` table) feeds only
the main site.
**Change:** the local `events` table becomes the single source for both sites.
- **Placement:** the same three-way choice as stories — **Experience Club only / Main site
  only / Both** (new `events.show_in_club BOOLEAN NOT NULL DEFAULT false`, existing
  `show_on_main`).
- **Free or paid** (owner request, 2026-12-17): the editor has a **Free / Paid** choice. Free
  hides the price fields and saves `price_chf = 0`; Paid shows them and requires a price above
  0. The event list shows a Free or the price badge.
- **New event fields:** `end_date`, `price_chf` (0 = free), `discount_price_chf` (optional),
  `program` (one line per item), `gallery` (up to 4 extra images, as products). Existing:
  title, tag, location, date, description, image, tier (who may register), max attendees.
- **Who can register:** members whose tier is at least the event's tier (`all` = everyone).
  Tier vouchers keep working on the price. No NFT/card checks.
- **Club API (`/api/events`)** keeps its response shape, so the club's Events page needs no
  redesign, but reads the local tables: list and detail from `events` (club-visible only),
  `registered` and `totalAttendees` from `event_registrations`; free registration, paid
  registration (existing Stripe flow and `event_payments`) and cancellation (existing refund
  rule) write `event_registrations` instead of calling WalletTwo. Full events refuse new
  registrations (409). Registration e-mails stay as they are.
- **Admin, per event — Attendees panel:** list (name, e-mail, registered at, amount paid),
  **Export CSV**, **Remove** (paid ones: a note that the refund is done in Stripe), **Add a
  member** (pick from the WalletTwo member list, as on the Admins screen).
- **One-time import:** an admin-only action "Import events from Engage" copies the current
  WalletTwo events (same ids, so existing `event_payments` still match; description converted to
  plain paragraphs; cover image address kept) and their attendees into the local tables, marked
  "Experience Club only". Running it again skips events already imported.
- WalletTwo is still used for sign-in and the member list; only events stop using it.

---

## Testing

Each item: failing test first (API tests with the test database for new tables and routes,
admin and main-site unit tests for logic such as the arrivals pick, placement mapping, gallery
slots, date-time picker value handling), then the full suites, `tsc`, admin build, main-site
build, and a check on the preview after the push.

## Not in scope

The live Experience Club (experience.zai.ch); moving WalletTwo sign-in or members; payments for
ski requests; translations of the main site (it is English only).
