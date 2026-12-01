/*
 * Promo campaigns: an admin-set gift of points that a member claims once from
 * a popup in the club.
 *
 * A claim IS its points_ledger row (type 'promo_gift', related_id = campaign
 * id). There is no separate claims table, so the balance, the activity feeds
 * and the admin's claim list read the same rows and can never disagree.
 *
 * Campaign days are calendar days in Zurich, start and end inclusive.
 */

export const PROMO_TITLE_MAX = 60;
export const PROMO_MESSAGE_MAX = 400;
export const PROMO_POINTS_MAX = 100_000;
export const PROMO_TIME_ZONE = 'Europe/Zurich';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's calendar day in Zurich, as YYYY-MM-DD. */
export function zurichToday(now = new Date()) {
  // en-CA formats a date as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PROMO_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** 'scheduled' | 'live' | 'ended' for a campaign on `today`. Days compare as strings. */
export function promoStatus(campaign, today) {
  if (today < campaign.startsOn) return 'scheduled';
  if (today > campaign.endsOn) return 'ended';
  return 'live';
}

function isRealDay(s) {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  // Rejects days that roll over, e.g. 2026-02-30 → 2026-03-02.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Check an admin's create/update body; returns the cleaned value or an error. */
export function validatePromoInput(body) {
  const b = body || {};
  const title = String(b.title ?? '').trim();
  const message = String(b.message ?? '').trim();
  const { startsOn, endsOn } = b;
  const points = b.points;
  const bannerUrl = String(b.bannerUrl ?? '').trim();

  if (!title) return { ok: false, error: 'Title is required' };
  if (title.length > PROMO_TITLE_MAX) {
    return { ok: false, error: `Title must be at most ${PROMO_TITLE_MAX} characters` };
  }
  if (message.length > PROMO_MESSAGE_MAX) {
    return { ok: false, error: `Message must be at most ${PROMO_MESSAGE_MAX} characters` };
  }
  if (!isRealDay(startsOn) || !isRealDay(endsOn)) {
    return { ok: false, error: 'Dates must be real days written as YYYY-MM-DD' };
  }
  if (endsOn < startsOn) return { ok: false, error: 'The end date is before the start date' };
  if (!Number.isInteger(points) || points < 1 || points > PROMO_POINTS_MAX) {
    return { ok: false, error: `Points must be a whole number from 1 to ${PROMO_POINTS_MAX}` };
  }
  if (bannerUrl && !/^https:\/\//.test(bannerUrl)) {
    return { ok: false, error: 'The banner must be an https URL' };
  }
  return { ok: true, value: { title, message, startsOn, endsOn, points, bannerUrl } };
}
