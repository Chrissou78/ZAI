import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { stripeFor } from '../../lib/stripe';
import { useAppContext } from '../../context/AppContext';
import { apiService } from '../../services/api';

// ─── Types ───

interface Event {
  id: string;
  title: string;
  name?: string;
  tag: string;
  location: string;
  date: string;
  startDate?: string;
  endDate?: string;
  description: string;
  program?: string | string[];
  coverImage?: string | null;
  galleryImages?: string[];
  imageUrl?: string;
  tier: string;
  status: 'upcoming' | 'past';
  registered: boolean;
  maxAttendees?: number | null;
  totalAttendees?: number;
  price?: number;
  currency?: string;
  discountPrice?: number | null;
  discountPercentage?: number | null;
  contractRequiredToAttend?: string[];
  contractRequiredToDiscount?: string[];
  chainId?: number | null;
}

// ─── Design tokens ───

const C = {
  black: '#0a0a0a', white: '#f5f4f0', red: '#7A222E', burgundy: '#7D1E2C',
  gray: '#1a1a1a', mid: '#2e2e2e', muted: '#6a6a6a', border: '#e0ddd6',
  borderDark: '#2a2a2a', surface: '#f0ede6', surface2: '#e8e5de', pureWhite: '#ffffff',
  cardBody: '#f7f7f5',
};

const bdr = `1px solid ${C.border}`;

const lbl: React.CSSProperties = {
  fontSize: '10px', letterSpacing: '0.2em', textTransform: 'uppercase',
  color: C.muted, fontWeight: 500,
};

const sectionLabel: React.CSSProperties = {
  fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase',
  fontWeight: 600,
};

const EVENT_DOT_COLORS = ['#7A222E', '#f59e0b', '#2563eb', '#10b981', '#8b5cf6', '#ec4899'];

/* ── Carousel side-arrow style ── */
const sideArrowBase: React.CSSProperties = {
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  zIndex: 10,
  width: 36,
  height: 36,
  borderRadius: '50%',
  border: 'none',
  background: 'rgba(255,255,255,0.92)',
  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontSize: 18,
  color: C.mid,
  transition: 'all 0.2s',
  padding: 0,
};

// ─── Shimmer & Description styles ───

const SHIMMER_ID = 'zai-events-shimmer';
const DESC_CSS_ID = 'zai-events-desc-style';

function ensureShimmer() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(SHIMMER_ID)) return;
  const s = document.createElement('style');
  s.id = SHIMMER_ID;
  s.textContent = `@keyframes zaiShimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}`;
  document.head.appendChild(s);
}

function ensureDescStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(DESC_CSS_ID)) return;
  const s = document.createElement('style');
  s.id = DESC_CSS_ID;
  s.textContent = `
    .zai-desc p { margin: 0; }
    .zai-desc h1, .zai-desc h2, .zai-desc h3 { margin: 0.6em 0 0.2em; font-weight: 600; }
    .zai-desc h1 { font-size: 1.3em; }
    .zai-desc h2 { font-size: 1.15em; }
    .zai-desc h3 { font-size: 1.05em; }
    .zai-desc li { margin: 0; padding: 0; list-style: disc inside; }
    .zai-desc strong { font-weight: 600; }
    .zai-desc code { background: rgba(0,0,0,0.06); padding: 1px 4px; border-radius: 3px; font-size: 0.9em; }
    .zai-desc a { color: #7A222E; text-decoration: underline; }
  `;
  document.head.appendChild(s);
}

const shimmer: React.CSSProperties = {
  background: `linear-gradient(90deg,${C.surface} 25%,${C.surface2} 50%,${C.surface} 75%)`,
  backgroundSize: '800px 100%', animation: 'zaiShimmer 1.6s infinite ease-in-out',
};
const Sk: React.FC<{w?:string;h?:string;s?:React.CSSProperties}> = ({w='100%',h='14px',s}) =>
  <div style={{...shimmer,width:w,height:h,...s}} />;

// ─── Helpers ───

// The event API returns prices as strings ("1800.00") even though the Event
// interface types them as number — TS types don't validate a response body. Any
// arithmetic coerced silently, but `.toFixed()` did not: applying a voucher
// rendered the price breakdown and crashed the page white with
// "toFixed is not a function". Coerce at every read instead of trusting the type.
function toNum(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
}

function parseDate(dateStr: string) {
  try {
    const date = new Date(dateStr);
    return {
      day: date.getDate(),
      month: date.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
      year: date.getFullYear(),
      full: date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
      short: `${date.getDate()} ${date.toLocaleString('en-US', { month: 'long' })} ${date.getFullYear()}`,
    };
  } catch {
    return { day: '?', month: '?', year: '', full: dateStr, short: dateStr };
  }
}

function getTagLabel(tag: string, tFn: (key: string) => string) {
  const lower = tag?.toLowerCase() || '';
  if (lower.includes('demo')) return tFn('events.tag.demoDay');
  if (lower.includes('factory')) return tFn('events.tag.factoryInviteOnly');
  if (lower.includes('partner')) return tFn('events.tag.partnerEvent');
  if (lower.includes('community')) return tFn('events.tag.community');
  return tag?.toUpperCase() || tFn('events.tag.fallback');
}

function getTagColor(tag: string) {
  const t = tag?.toLowerCase() || '';
  if (t.includes('demo')) return C.red;
  if (t.includes('factory')) return C.muted;
  if (t.includes('partner')) return '#f59e0b';
  return C.muted;
}

/* ── Parse BlockNote JSON → simple HTML ── */

function blockNoteToHtml(raw: any): string {
  if (!raw) return '';
  if (typeof raw === 'string' && !raw.trim().startsWith('[')) return raw;

  try {
    const blocks = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(blocks)) return typeof raw === 'string' ? raw : '';

    const lines: string[] = [];

    blocks.forEach((block: any) => {
      const text = (block.content && Array.isArray(block.content))
        ? block.content.map((c: any) => {
            let t = c.text || '';
            if (!t) return '';
            t = t.replace(/\n/g, '<br/>');
            if (c.styles?.bold) t = `<strong>${t}</strong>`;
            if (c.styles?.italic) t = `<em>${t}</em>`;
            if (c.styles?.underline) t = `<u>${t}</u>`;
            if (c.styles?.strikethrough) t = `<s>${t}</s>`;
            if (c.styles?.code) t = `<code>${t}</code>`;
            if (c.type === 'link' && c.href) t = `<a href="${c.href}" target="_blank" rel="noopener">${t}</a>`;
            return t;
          }).join('')
        : '';

      // Empty block = skip entirely
      if (!text.trim()) return;

      switch (block.type) {
        case 'heading': {
          const level = block.props?.level || 3;
          lines.push(`<h${level}>${text}</h${level}>`);
          break;
        }
        case 'bulletListItem':
          lines.push(`<li>${text}</li>`);
          break;
        case 'numberedListItem':
          lines.push(`<li>${text}</li>`);
          break;
        case 'checkListItem': {
          const checked = block.props?.checked ? '☑' : '☐';
          lines.push(`${checked} ${text}`);
          break;
        }
        default:
          lines.push(text);
          break;
      }
    });

    return lines.join('<br/>');
  } catch {
    return typeof raw === 'string' ? raw : '';
  }
}

/* ── Check if a string is BlockNote JSON ── */

function isBlockNoteJson(val: any): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed.startsWith('[')) return false;
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) && parsed.length > 0 && parsed[0].type != null;
  } catch {
    return false;
  }
}

/* ── Strip HTML/BlockNote to plain text (for card previews) ── */

function blockNoteToPlainText(raw: any): string {
  if (!raw) return '';
  if (typeof raw === 'string' && !raw.trim().startsWith('[')) {
    // Already plain or pre-rendered HTML — strip tags
    return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  try {
    const blocks = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(blocks)) return typeof raw === 'string' ? raw : '';
    return blocks
      .map((block: any) =>
        (block.content && Array.isArray(block.content))
          ? block.content.map((c: any) => c.text || '').join('')
          : ''
      )
      .filter((line: string) => line.trim() !== '')
      .join(' ');
  } catch {
    return typeof raw === 'string' ? raw : '';
  }
}

function DescriptionBlock({ value, style, clamp }: { value: string; style?: React.CSSProperties; clamp?: boolean }) {
  let html: string;

  if (isBlockNoteJson(value)) {
    html = blockNoteToHtml(value);
  } else {
    html = value.replace(/\n/g, '<br/>');
  }

  return (
    <div
      className="zai-desc"
      style={{
        ...style,
        ...(clamp ? {
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical' as const,
          overflow: 'hidden',
        } : {}),
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/* ── Price-summary line (original price / voucher discount / total) ── */

const SummaryRow: React.FC<{ label: string; value: string; accent?: boolean; strong?: boolean }> = ({
  label, value, accent, strong,
}) => (
  <div style={{
    display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
    gap: 12, padding: '3px 0',
  }}>
    <span style={{
      fontSize: strong ? 13 : 12, color: strong ? C.black : C.muted,
      fontWeight: strong ? 600 : 400, minWidth: 0, overflowWrap: 'anywhere',
    }}>{label}</span>
    <span style={{
      fontSize: strong ? 17 : 12, fontWeight: strong ? 600 : 500,
      color: accent ? C.red : (strong ? C.black : C.mid), whiteSpace: 'nowrap',
    }}>{value}</span>
  </div>
);

const parseProgramLines = (program: any): string[] => {
  if (!program) return [];
  if (Array.isArray(program)) return program.filter(Boolean);
  if (typeof program === 'string') {
    try {
      const blocks = JSON.parse(program);
      if (Array.isArray(blocks)) {
        return blocks
          .map((b: any) =>
            b.content && Array.isArray(b.content)
              ? b.content.map((c: any) => c.text || '').join('')
              : ''
          )
          .filter((line: string) => line.trim() !== '');
      }
    } catch {}
    return program.split('\n').filter(Boolean);
  }
  return [];
};

// ─── Inline event payment form ───
// Mirrors the Deals redemption flow (Updates.tsx): Stripe confirming payment
// client-side isn't the same as the registration actually going through with
// WalletTwo, so after Stripe confirms we call a server endpoint that
// verifies the payment with Stripe directly and only then registers the
// attendee. We don't show "registered" until that call comes back.
function EventPaymentForm({ amount, currency, paymentId, onSuccess, onBack }: {
  amount: number;
  currency: string;
  paymentId: string;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const confirmRegistration = async () => {
    const res = await apiService.post(`/events/payments/${paymentId}/confirm`);
    if (!res.data?.success) {
      throw new Error(res.data?.error || t('events.errors.finalizeRegistrationFailed'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements || loading) return;

    setLoading(true);
    setError('');

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setError(submitError.message || t('events.errors.checkPaymentDetails'));
        setLoading(false);
        return;
      }

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.origin + '/events?payment=success&paymentId=' + paymentId,
        },
        redirect: 'if_required',
      });

      if (confirmError) {
        setError(confirmError.message || t('events.errors.paymentFailed'));
        setLoading(false);
        return;
      }

      if (paymentIntent?.status === 'succeeded') {
        try {
          await confirmRegistration();
          localStorage.removeItem('zai_pending_event_payment');
          onSuccess();
        } catch (fulfillErr: any) {
          setError(fulfillErr?.message || t('events.errors.finalizeRegistrationFailedRetry'));
          setLoading(false);
        }
      } else {
        // 3D Secure / redirect payment methods — browser will navigate to
        // return_url; Events finishes confirmation there using the stashed id.
        onSuccess();
      }
    } catch (err: any) {
      setError(err?.message || t('events.errors.unexpected'));
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement onReady={() => setReady(true)} options={{ layout: 'tabs' }} />

      {!ready && (
        <div style={{ textAlign: 'center', padding: '20px 0', color: C.muted, fontSize: 13 }}>
          {t('events.payment.loading')}
        </div>
      )}

      {error && (
        <div style={{
          color: '#e53935', marginTop: 14, fontSize: 13, padding: '10px 14px',
          background: 'rgba(229,57,53,0.08)', borderRadius: 6,
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
        <button type="button" onClick={onBack} disabled={loading} style={{
          flex: 1, padding: '14px', border: bdr, background: C.pureWhite,
          color: C.black, cursor: 'pointer', fontSize: 12, fontWeight: 600,
          letterSpacing: '0.08em', textTransform: 'uppercase', borderRadius: 4,
          fontFamily: "'Inter',sans-serif", opacity: loading ? 0.5 : 1,
        }}>{t('events.payment.back')}</button>
        <button type="submit" disabled={!stripe || !ready || loading} style={{
          flex: 1, padding: '14px', border: 'none',
          background: (!stripe || !ready || loading) ? '#999' : C.red,
          color: '#fff', cursor: (!stripe || !ready || loading) ? 'default' : 'pointer',
          fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
          borderRadius: 4, fontFamily: "'Inter',sans-serif",
        }}>
          {loading ? t('events.payment.processing') : t('events.payment.pay', { currency: currency.toUpperCase(), amount: amount.toFixed(2) })}
        </button>
      </div>

      <div style={{ textAlign: 'center', fontSize: 11, color: C.muted, marginTop: 12 }}>
        {t('events.payment.securedByStripe')}
      </div>
    </form>
  );
}

// ═══════════════════════════════
//  COMPONENT
// ═══════════════════════════════

const Events: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAppContext();
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [registering, setRegistering] = useState(false);
  const [paymentData, setPaymentData] = useState<{
    clientSecret: string; amount: number; currency: string; paymentId: string;
    listAmount?: number; voucherCode?: string | null; voucherDiscount?: number;
    stripeAccount?: string | null;
  } | null>(null);

  // ─── Tier event voucher (see Rewards → "Tier event vouchers") ───
  // The applied voucher is only ever a *pre-check*: the server re-validates the
  // code when the payment intent is created and its numbers win over anything
  // computed here.
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [voucherInput, setVoucherInput] = useState('');
  const [voucherChecking, setVoucherChecking] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; amountCHF: number } | null>(null);
  // Set when a voucher covered the whole price: registration went through the
  // free path, no Stripe step at all.
  const [voucherCovered, setVoucherCovered] = useState<{ code: string; discount: number; currency: string } | null>(null);
  // Set when the voucher was already burned server-side but registration then
  // failed — retrying is pointless, so this says "contact support" instead.
  const [voucherFatal, setVoucherFatal] = useState('');

  // Mobile width tracking — content-area layout branches on this below
  // (sidebar/hamburger switch itself is handled by MainLayout, not here).
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  // Carousel state
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollPage, setScrollPage] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const totalUpcomingPages = useMemo(() => {
    const upcoming = events.filter(e => e.status === 'upcoming');
    return Math.max(1, Math.ceil(upcoming.length / 3));
  }, [events]);

  useEffect(() => { ensureShimmer(); ensureDescStyles(); }, []);
  useEffect(() => { fetchEvents(); }, []);

  // Voucher state belongs to one checkout only. Keyed on the event id so it is
  // wiped both when the modal closes (id → undefined) and when a different
  // event is opened — a code must never leak from one checkout into the next.
  useEffect(() => {
    setVoucherOpen(false);
    setVoucherInput('');
    setVoucherError('');
    setVoucherChecking(false);
    setAppliedVoucher(null);
    setVoucherCovered(null);
    setVoucherFatal('');
  }, [selectedEvent?.id]);

  // Finish confirmation after a 3D-Secure/redirect payment method — the
  // EventPaymentForm instance that started the payment is gone after the
  // redirect, so we complete it here using the paymentId stashed pre-redirect.
  useEffect(() => {
    const p = searchParams.get('payment');
    if (p === 'cancelled') {
      localStorage.removeItem('zai_pending_event_payment');
      return;
    }
    if (p !== 'success') return;

    const pendingId = searchParams.get('paymentId') || localStorage.getItem('zai_pending_event_payment');
    if (!pendingId) return;

    apiService.post(`/events/payments/${pendingId}/confirm`)
      .then(res => {
        localStorage.removeItem('zai_pending_event_payment');
        if (res.data?.success) {
          alert(t('events.alerts.paymentSuccessful'));
          fetchEvents();
        } else {
          alert(res.data?.error || t('events.errors.confirmPaymentFailed'));
        }
      })
      .catch(() => {
        alert(t('events.errors.confirmPaymentFailedServer'));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Scroll tracking
  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 5);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 5);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handleScroll = () => {
      const pageWidth = el.clientWidth;
      const page = Math.round(el.scrollLeft / pageWidth);
      setScrollPage(page);
      updateScrollButtons();
    };
    updateScrollButtons();
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [events, updateScrollButtons]);

  const scrollToPage = (page: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ left: page * el.clientWidth, behavior: 'smooth' });
  };

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' });
  };

  const fetchEvents = async () => {
    try {
      setIsLoading(true); setError(null);
      const response = await apiService.get('/events');
      setEvents(response.data?.data || []);
    } catch (err: any) {
      console.error('Error fetching events:', err);
      setError(err.response?.data?.error || t('events.errors.loadFailed'));
    } finally { setIsLoading(false); }
  };

  const elementsOptions = useMemo(() => paymentData ? {
    clientSecret: paymentData.clientSecret,
    appearance: {
      theme: 'stripe' as const,
      variables: { colorPrimary: C.red, colorText: C.black, fontFamily: "'Inter',sans-serif", borderRadius: '6px' },
      rules: {
        '.Input': { border: `1px solid ${C.border}`, boxShadow: 'none' },
        '.Input:focus': { border: `1px solid ${C.red}`, boxShadow: `0 0 0 1px ${C.red}` },
      },
    },
  } : null, [paymentData]);

  const upcomingEvents = useMemo(() => events.filter(e => e.status === 'upcoming'), [events]);
  const pastEvents = useMemo(() => events.filter(e => e.status === 'past'), [events]);

  const needsCarousel = upcomingEvents.length > 3;

  const markRegistered = (eventId: string) => {
    setEvents(prev => prev.map(e => e.id === eventId ? { ...e, registered: true, totalAttendees: (e.totalAttendees || 0) + 1 } : e));
    setSelectedEvent(prev => prev && prev.id === eventId ? { ...prev, registered: true, totalAttendees: (prev.totalAttendees || 0) + 1 } : prev);
  };

  // The voucher endpoints answer with a distinct status per failure mode; map
  // each one to its own inline message rather than a single generic string.
  const voucherErrorFor = (err: any): string | null => {
    const status = err?.response?.status;
    if (status === 404) return t('events.voucher.errors.notFound');
    if (status === 409) return t('events.voucher.errors.alreadyUsed');
    if (status === 410) return t('events.voucher.errors.expired');
    if (status === 400) return t('events.voucher.errors.invalid');
    return null;
  };

  const clearVoucher = () => {
    setAppliedVoucher(null);
    setVoucherError('');
    setVoucherInput('');
  };

  const handleApplyVoucher = async () => {
    const code = voucherInput.trim().toUpperCase();
    if (!code || voucherChecking) {
      if (!code) setVoucherError(t('events.voucher.errors.invalid'));
      return;
    }
    setVoucherChecking(true);
    setVoucherError('');
    try {
      const res = await apiService.post('/store/vouchers/validate', { code });
      const data: any = res.data?.data;
      if (res.data?.success && data) {
        setAppliedVoucher({ code: data.code || code, amountCHF: Number(data.amountCHF) || 0 });
        setVoucherInput('');
      } else {
        setVoucherError(t('events.voucher.errors.generic'));
      }
    } catch (err: any) {
      setVoucherError(
        voucherErrorFor(err) ||
        (err?.response ? t('events.voucher.errors.generic') : t('events.voucher.errors.network'))
      );
    } finally {
      setVoucherChecking(false);
    }
  };

  // The voucher paid for the whole ticket: the server has ALREADY burned it and
  // returned no client secret (Stripe rejects a zero-amount intent), so there
  // is no payment step — finish through the plain registration endpoint.
  const registerFullyCovered = async (eventId: string, data: any) => {
    const covered = {
      code: String(data.voucherCode || appliedVoucher?.code || ''),
      discount: Number(data.voucherDiscount) || 0,
      currency: String(data.currency || selectedEvent?.currency || 'CHF').toUpperCase(),
    };
    try {
      // The club registers the member itself when the voucher covers everything
      // (the free route refuses a priced event); older servers did not.
      const ok = data?.registered === true
        || (await apiService.post(`/events/${eventId}/register`)).data?.success;
      if (ok) {
        markRegistered(eventId);
        setAppliedVoucher(null);
        setVoucherOpen(false);
        setVoucherCovered(covered);
      } else {
        // Voucher already spent — do NOT invite a retry, it would come back
        // as "already used".
        setVoucherFatal(t('events.voucher.coveredRegistrationFailed', { code: covered.code }));
      }
    } catch {
      setVoucherFatal(t('events.voucher.coveredRegistrationFailed', { code: covered.code }));
    }
  };

  const handleRegister = async () => {
    if (!selectedEvent || !user?.id) return;

    const amount = selectedEvent.discountPrice ?? selectedEvent.price ?? 0;
    if (amount > 0) {
      // Payable event — start Stripe checkout instead of registering directly.
      const eventId = selectedEvent.id;
      setRegistering(true);
      setVoucherError('');
      setVoucherFatal('');
      try {
        const response = await apiService.post(
          `/events/${eventId}/payment-intent`,
          appliedVoucher ? { voucherCode: appliedVoucher.code } : undefined
        );
        if (response.data?.success) {
          const data: any = response.data.data;
          if (data?.fullyCoveredByVoucher) {
            await registerFullyCovered(eventId, data);
            return;
          }
          const { clientSecret, amount: amt, currency, paymentId, listAmount, voucherCode, voucherDiscount, stripeAccount } = data || {};
          if (!clientSecret) {
            // Never mount Stripe Elements without a client secret.
            alert(response.data?.error || t('events.errors.startCheckoutFailed'));
            return;
          }
          setPaymentData({
            clientSecret, amount: amt, currency, paymentId,
            listAmount: listAmount != null ? Number(listAmount) : undefined,
            voucherCode: voucherCode ?? null,
            voucherDiscount: voucherDiscount != null ? Number(voucherDiscount) : 0,
            stripeAccount: stripeAccount || null,
          });
          localStorage.setItem('zai_pending_event_payment', paymentId);
        } else {
          alert(response.data?.error || t('events.errors.startCheckoutFailed'));
        }
      } catch (err: any) {
        // The server re-validates the code, so a stale voucher surfaces here
        // too — show it against the voucher field, not as a checkout failure.
        const voucherMsg = appliedVoucher ? voucherErrorFor(err) : null;
        if (voucherMsg) {
          setAppliedVoucher(null);
          setVoucherOpen(true);
          setVoucherError(voucherMsg);
        } else {
          alert(err.response?.data?.error || t('events.errors.startCheckoutFailed'));
        }
      }
      finally { setRegistering(false); }
      return;
    }

    setRegistering(true);
    try {
      const response = await apiService.post(`/events/${selectedEvent.id}/register`);
      if (response.data?.success) {
        markRegistered(selectedEvent.id);
      }
    } catch (err: any) { alert(err.response?.data?.error || t('events.errors.registerFailed')); }
    finally { setRegistering(false); }
  };

  const handlePaymentSuccess = () => {
    if (selectedEvent) markRegistered(selectedEvent.id);
    setPaymentData(null);
    setAppliedVoucher(null);
    setVoucherOpen(false);
    alert(t('events.alerts.paymentSuccessful'));
  };

  const handleUnregister = async () => {
    if (selectedEvent && user?.id) {
      setRegistering(true);
      try {
        const response = await apiService.delete(`/events/${selectedEvent.id}/register`);
        if (response.data?.success) {
          setEvents(events.map(e => e.id === selectedEvent.id ? { ...e, registered: false, totalAttendees: Math.max((e.totalAttendees || 1) - 1, 0) } : e));
          setSelectedEvent(prev => prev ? { ...prev, registered: false, totalAttendees: Math.max((prev.totalAttendees || 1) - 1, 0) } : null);
        }
      } catch (err: any) { alert(err.response?.data?.error || t('events.errors.unregisterFailed')); }
      finally { setRegistering(false); }
    }
  };

  // ─── Event Card ───
  const EventCard = ({ event, isLast, stretch }: { event: Event; isLast: boolean; stretch?: boolean }) => {
    const d = parseDate(event.startDate || event.date);
    return (
      <div
        onClick={() => setSelectedEvent(event)}
        style={{
          flex: isMobile ? '1 1 100%' : (stretch ? '1 1 0%' : '0 0 calc(100% / 3)'),
          width: isMobile ? '100%' : undefined,
          minWidth: 0,
          background: C.pureWhite, cursor: 'pointer', overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
          borderRight: isMobile ? 'none' : (isLast ? 'none' : bdr),
          borderBottom: isMobile ? (isLast ? 'none' : bdr) : 'none',
          transition: 'background .15s',
          boxSizing: 'border-box',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = C.surface)}
        onMouseLeave={e => (e.currentTarget.style.background = C.pureWhite)}
      >
        {/* Cover image */}
        <div style={{ position: 'relative', aspectRatio: '16 / 9', background: C.black, overflow: 'hidden' }}>
          {event.coverImage ? (
            <img src={event.coverImage} alt={event.title} loading="lazy" decoding="async"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <div style={{
              width: '100%', height: '100%',
              background: `linear-gradient(135deg, ${C.gray} 0%, ${C.mid} 100%)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: '11px', color: '#555', letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                {getTagLabel(event.tag, t)}
              </span>
            </div>
          )}
          {/* Date badge */}
          <div style={{
            position: 'absolute', top: 12, left: 12,
            background: C.red, padding: '6px 10px', textAlign: 'center',
            minWidth: 38, borderRadius: 4,
          }}>
            <div style={{ fontSize: '18px', fontWeight: 600, lineHeight: 1, color: '#fff' }}>{d.day}</div>
            <div style={{ fontSize: '8px', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>{d.month}</div>
          </div>
          {/* Registered badge */}
          {event.registered && (
            <div style={{
              position: 'absolute', top: 12, right: 12,
              background: 'rgba(42,157,78,0.9)', color: '#fff',
              fontSize: '8px', fontWeight: 600, letterSpacing: '0.1em',
              padding: '4px 8px', textTransform: 'uppercase', borderRadius: 3,
            }}>{t('events.card.registered')}</div>
          )}
        </div>

        {/* Card body */}
        <div style={{ padding: isMobile ? '16px 16px' : '18px 20px', flex: 1, display: 'flex', flexDirection: 'column', background: C.cardBody }}>
          <div style={{
            fontSize: '9px', letterSpacing: '0.25em', textTransform: 'uppercase',
            color: getTagColor(event.tag), marginBottom: 8, fontWeight: 600,
          }}>
            {getTagLabel(event.tag, t)}
          </div>
          <h3 style={{ fontSize: '14px', fontWeight: 500, margin: '0 0 8px', lineHeight: 1.35, color: C.black }}>
            {event.title}
          </h3>
          <div style={{ fontSize: '11px', color: C.muted, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ color: C.red, fontSize: '6px' }}>●</span>
            {event.location}
          </div>
          <DescriptionBlock
            value={event.description}
            clamp
            style={{
              fontSize: '11px', color: C.muted, lineHeight: 1.65, flex: 1, margin: 0,
              fontWeight: 300,
            }}
          />
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: bdr }}>
            <span style={{ fontSize: '14px', color: C.muted }}>→</span>
          </div>
        </div>
      </div>
    );
  };

  // ─── Loading ───

  if (isLoading) {
    return (
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: isMobile ? '28px 16px 48px' : '48px 48px 80px', fontFamily: "'Inter',sans-serif" }}>
        <Sk w="120px" h="10px" s={{ marginBottom: 10 }} />
        <Sk w="min(320px, 80%)" h="38px" s={{ marginBottom: 8 }} />
        <Sk w="min(400px, 90%)" h="13px" s={{ marginBottom: 36 }} />
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', border: bdr, borderRadius: 8, overflow: 'hidden' }}>
          {[0,1,2].map(i => (
            <div key={i} style={{
              flex: '1 1 0%',
              borderRight: !isMobile && i < 2 ? bdr : 'none',
              borderBottom: isMobile && i < 2 ? bdr : 'none',
            }}>
              <div style={{ ...shimmer, width: '100%', height: 160 }} />
              <div style={{ padding: 20 }}>
                <Sk w="60%" h="10px" s={{ marginBottom: 8 }} />
                <Sk w="80%" h="14px" s={{ marginBottom: 6 }} />
                <Sk w="50%" h="11px" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ─── Group upcoming into pages (3 per page on desktop, 1 per page on
  // phone widths so a single card fills the viewport instead of 3 squeezed
  // side by side — only used for carousel mode) ───
  const cardsPerPage = isMobile ? 1 : 3;
  const upcomingPages: Event[][] = [];
  for (let i = 0; i < upcomingEvents.length; i += cardsPerPage) {
    upcomingPages.push(upcomingEvents.slice(i, i + cardsPerPage));
  }

  // ═══════════════════════════════
  //  RENDER
  // ═══════════════════════════════

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: isMobile ? '28px 16px 48px' : '48px 48px 80px', fontFamily: "'Inter',sans-serif", color: C.gray }}>

      {/* ══════ HEADER ══════ */}
      <div style={{
        marginBottom: '2.5rem', paddingBottom: '2rem', borderBottom: bdr,
      }}>
        <div style={{ ...sectionLabel, color: C.red, letterSpacing: '0.3em', marginBottom: 8, fontSize: '10px' }}>
          {t('events.header.eyebrow')}
        </div>
        <h1 style={{ fontSize: 'clamp(32px, 4vw, 40px)', fontWeight: 300, lineHeight: 1.15, margin: '0 0 8px', color: C.black }}>
          {t('events.header.title')}
        </h1>
        <p style={{ color: C.muted, fontSize: '13px', margin: 0, fontWeight: 300, maxWidth: 520 }}>
          {t('events.header.subtitle')}
        </p>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', background: 'rgba(200,16,46,0.06)', border: '1px solid rgba(200,16,46,0.15)', marginBottom: 20, fontSize: '13px', color: C.red, borderRadius: 6 }}>
          {error}
        </div>
      )}

      {/* ══════ UPCOMING EVENTS ══════ */}
      <div style={{ ...sectionLabel, color: C.black, marginBottom: 16, fontSize: '11px' }}>
        {t('events.sections.upcoming')}
      </div>

      {upcomingEvents.length === 0 ? (
        <div style={{ padding: '48px 24px', textAlign: 'center', background: C.surface, border: bdr, marginBottom: 48, borderRadius: 8 }}>
          <div style={{ fontSize: '15px', fontWeight: 300, color: C.black, marginBottom: 4 }}>{t('events.empty.upcomingTitle')}</div>
          <p style={{ color: C.muted, fontSize: '12px', margin: 0 }}>{t('events.empty.upcomingSubtitle')}</p>
        </div>
      ) : !needsCarousel ? (
        <div style={{ marginBottom: 48 }}>
          <div style={{
            display: 'flex', flexDirection: isMobile ? 'column' : 'row', border: bdr, borderRadius: 8, overflow: 'hidden',
          }}>
            {upcomingEvents.map((event, idx) => (
              <EventCard
                key={event.id}
                event={event}
                isLast={idx === upcomingEvents.length - 1}
                stretch
              />
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: 48, position: 'relative' }}>

          {/* LEFT ARROW */}
          {canScrollLeft && (
            <button
              onClick={() => scrollByPage(-1)}
              style={{ ...sideArrowBase, left: -18 }}
              onMouseEnter={e => { e.currentTarget.style.background = C.pureWhite; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.22)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.92)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)'; }}
              aria-label={t('events.card.scrollLeft')}
            >
              ‹
            </button>
          )}

          {/* RIGHT ARROW */}
          {canScrollRight && (
            <button
              onClick={() => scrollByPage(1)}
              style={{ ...sideArrowBase, right: -18 }}
              onMouseEnter={e => { e.currentTarget.style.background = C.pureWhite; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.22)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.92)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)'; }}
              aria-label={t('events.card.scrollRight')}
            >
              ›
            </button>
          )}

          <div
            ref={scrollRef}
            style={{
              display: 'flex', overflow: 'hidden', overflowX: 'auto',
              border: bdr, borderRadius: 8,
              scrollSnapType: 'x mandatory',
              scrollbarWidth: 'none',
            }}
          >
            {upcomingPages.map((page, pageIdx) => (
              <div
                key={pageIdx}
                style={{
                  display: 'flex', flex: '0 0 100%', scrollSnapAlign: 'start',
                }}
              >
                {page.map((event, idx) => {
                  const isLastInPage = idx === page.length - 1;
                  return (
                    <EventCard key={event.id} event={event} isLast={isLastInPage} />
                  );
                })}
                {page.length < cardsPerPage && Array.from({ length: cardsPerPage - page.length }).map((_, i) => (
                  <div key={`empty-${i}`} style={{ flex: isMobile ? '0 0 100%' : '0 0 calc(100% / 3)', background: C.cardBody }} />
                ))}
              </div>
            ))}
          </div>

          {/* Carousel dots */}
          {upcomingPages.length > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 16 }}>
              {upcomingPages.map((_, i) => (
                <button
                  key={i}
                  onClick={() => scrollToPage(i)}
                  style={{
                    width: scrollPage === i ? 24 : 8, height: 8,
                    borderRadius: 4, border: 'none', cursor: 'pointer',
                    background: scrollPage === i ? C.black : C.border,
                    transition: 'all .25s ease', padding: 0,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══════ PAST EVENTS ══════ */}
      <div style={{ ...sectionLabel, color: C.black, marginBottom: 16, fontSize: '11px' }}>
        {t('events.sections.past')}
      </div>

      {pastEvents.length === 0 ? (
        <div style={{
          border: bdr, borderRadius: 6, overflow: 'hidden',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 14,
            padding: '16px 20px', background: C.pureWhite,
          }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              background: C.border,
            }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 400, color: C.muted, fontStyle: 'italic' }}>
                {t('events.empty.pastTitle')}
              </div>
              <div style={{ fontSize: '10px', color: C.border, marginTop: 3 }}>
                {t('events.empty.pastSubtitle')}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ border: bdr, borderRadius: 6, overflow: 'hidden' }}>
          {pastEvents.map((event, idx) => {
            const d = parseDate(event.startDate || event.date);
            return (
              <div key={event.id} onClick={() => setSelectedEvent(event)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  padding: '16px 20px',
                  borderBottom: idx < pastEvents.length - 1 ? bdr : 'none',
                  cursor: 'pointer', background: C.pureWhite, transition: 'background .15s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = C.surface)}
                onMouseLeave={e => (e.currentTarget.style.background = C.pureWhite)}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                  background: EVENT_DOT_COLORS[idx % EVENT_DOT_COLORS.length],
                }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 500, color: C.black }}>{event.title}</div>
                  <div style={{ fontSize: '10px', color: C.muted, marginTop: 3 }}>
                    {d.short} · {event.location}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════ EVENT DETAIL MODAL ══════ */}
      {selectedEvent && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(10,10,10,0.8)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: isMobile ? '0.75rem' : '2rem',
        }}
          onClick={() => { setSelectedEvent(null); setPaymentData(null); }}>
          <div onClick={e => e.stopPropagation()}
            style={{
              background: C.white, maxWidth: 640, width: '100%', maxHeight: '90vh', overflowY: 'auto',
              boxShadow: '0 24px 80px rgba(0,0,0,0.5)', borderRadius: 8, position: 'relative',
            }}>
            {/* Close button — this modal fills nearly the whole screen on
                mobile, so tapping the (nonexistent) empty backdrop can't
                close it; without this an explicit control is the only way out. */}
            <button
              onClick={() => { setSelectedEvent(null); setPaymentData(null); }}
              aria-label={t('events.modal.close')}
              style={{
                position: 'absolute', top: 12, right: 12, zIndex: 2,
                width: 32, height: 32, borderRadius: '50%', border: 'none',
                background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 16, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >✕</button>

            {/* Cover */}
            {selectedEvent.coverImage && (
              <div style={{ overflow: 'hidden', borderRadius: '8px 8px 0 0', background: C.black }}>
                <img src={selectedEvent.coverImage} alt={selectedEvent.title} loading="lazy" decoding="async"
                  style={{ width: '100%', height: 'auto', display: 'block' }} />
              </div>
            )}

            {/* Content */}
            <div style={{ padding: isMobile ? '22px 18px 24px' : '28px 32px 32px' }}>
              <div style={{
                fontSize: '9px', letterSpacing: '0.25em', textTransform: 'uppercase',
                color: getTagColor(selectedEvent.tag), marginBottom: 6, fontWeight: 600,
              }}>
                {getTagLabel(selectedEvent.tag, t)}
              </div>

              <h2 style={{ fontSize: 22, fontWeight: 400, margin: '0 0 12px', color: C.black, lineHeight: 1.3 }}>
                {selectedEvent.title}
              </h2>

              <div style={{ display: 'flex', gap: 24, marginBottom: 20, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: C.red, fontSize: '8px' }}>●</span>
                  <span style={{ fontSize: 12, color: C.muted }}>
                    {parseDate(selectedEvent.startDate || selectedEvent.date).full}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: C.muted }}>{selectedEvent.location}</div>
              </div>

              <DescriptionBlock
                value={selectedEvent.description}
                style={{ fontSize: 13, lineHeight: 1.7, color: C.mid, margin: '0 0 20px', fontWeight: 300 }}
              />

              {/* Program */}
              {(() => {
                const lines = parseProgramLines(selectedEvent.program);
                if (lines.length === 0) return null;
                return (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ ...lbl, marginBottom: 10 }}>{t('events.modal.program')}</div>
                    <div style={{ background: C.surface, borderRadius: 6, padding: '14px 18px' }}>
                      {lines.map((line, i) => (
                        <div key={i} style={{
                          fontSize: 12, lineHeight: 1.6, color: C.mid,
                          padding: '4px 0', borderBottom: i < lines.length - 1 ? `1px solid ${C.border}` : 'none',
                        }}>
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Price section */}
              {selectedEvent.price != null && selectedEvent.price > 0 && (() => {
                const cur = (selectedEvent.currency || 'CHF').toUpperCase();
                const listAmount = toNum(selectedEvent.discountPrice ?? selectedEvent.price);
                // Pre-checkout estimate only — the payment intent's figures below
                // replace these once the server has re-validated the code.
                const estDiscount = appliedVoucher ? Math.min(appliedVoucher.amountCHF, listAmount) : 0;
                const estTotal = Math.max(0, listAmount - estDiscount);

                return (
                <div style={{
                  padding: '16px 20px', background: C.surface, borderRadius: 6, marginBottom: 20,
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    flexWrap: 'wrap', gap: 10,
                  }}>
                    <div>
                      <div style={lbl}>{t('events.modal.price')}</div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                        {selectedEvent.discountPrice != null ? (
                          <>
                            <span style={{ fontSize: 18, fontWeight: 600, color: C.red }}>
                              {selectedEvent.currency || 'CHF'} {selectedEvent.discountPrice}
                            </span>
                            <span style={{ fontSize: 13, color: C.muted, textDecoration: 'line-through' }}>
                              {selectedEvent.currency || 'CHF'} {selectedEvent.price}
                            </span>
                          </>
                        ) : (
                          <span style={{ fontSize: 18, fontWeight: 600, color: C.black }}>
                            {selectedEvent.currency || 'CHF'} {selectedEvent.price}
                          </span>
                        )}
                      </div>
                    </div>
                    {selectedEvent.discountPercentage != null && (
                      <div style={{
                        background: C.red, color: '#fff', padding: '4px 10px',
                        fontSize: 11, fontWeight: 600, borderRadius: 4,
                      }}>
                        -{selectedEvent.discountPercentage}%
                      </div>
                    )}
                  </div>

                  {/* ── Tier event voucher ──
                      Hidden once the payment intent exists: from that point the
                      server's own breakdown (below) is the single source of
                      truth and the code can no longer be changed in place. */}
                  {!selectedEvent.registered && !paymentData && !voucherCovered && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
                      {appliedVoucher ? (
                        <>
                          {/* Applied voucher chip */}
                          <div style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            background: C.pureWhite, border: bdr, borderRadius: 6, padding: '10px 12px',
                          }}>
                            <span style={{
                              width: 18, height: 18, borderRadius: '50%', background: C.red, color: '#fff',
                              fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                              flexShrink: 0,
                            }}>✓</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{
                                fontSize: 12, fontWeight: 600, color: C.black,
                                letterSpacing: '0.06em', overflowWrap: 'anywhere',
                              }}>{appliedVoucher.code}</div>
                              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                                {t('events.voucher.appliedAmount', { amount: appliedVoucher.amountCHF })}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={clearVoucher}
                              aria-label={t('events.voucher.remove')}
                              title={t('events.voucher.remove')}
                              style={{
                                border: 'none', background: 'transparent', color: C.muted,
                                cursor: 'pointer', fontSize: 13, padding: '4px 6px', flexShrink: 0,
                              }}
                            >✕</button>
                          </div>

                          {/* Breakdown: original price → voucher → total */}
                          <div style={{ marginTop: 12 }}>
                            <SummaryRow
                              label={t('events.voucher.breakdown.original')}
                              value={`${cur} ${listAmount.toFixed(2)}`}
                            />
                            <SummaryRow
                              label={t('events.voucher.breakdown.discount')}
                              value={`− ${cur} ${estDiscount.toFixed(2)}`}
                              accent
                            />
                            <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 8, paddingTop: 8 }}>
                              <SummaryRow
                                label={t('events.modal.totalToPay')}
                                value={`${cur} ${estTotal.toFixed(2)}`}
                                strong
                              />
                            </div>
                            {estTotal <= 0 && (
                              <div style={{ fontSize: 11, color: C.red, marginTop: 8, lineHeight: 1.5 }}>
                                {t('events.voucher.coversFullPrice')}
                              </div>
                            )}
                          </div>
                        </>
                      ) : voucherOpen ? (
                        <div>
                          <div style={{ ...lbl, marginBottom: 8 }}>{t('events.voucher.codeLabel')}</div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                            <input
                              value={voucherInput}
                              onChange={e => { setVoucherInput(e.target.value.toUpperCase()); setVoucherError(''); }}
                              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleApplyVoucher(); } }}
                              placeholder={t('events.voucher.placeholder')}
                              autoComplete="off"
                              spellCheck={false}
                              aria-label={t('events.voucher.codeLabel')}
                              style={{
                                flex: isMobile ? '1 1 100%' : 1, minWidth: 0,
                                padding: '11px 12px', border: voucherError ? '1px solid #e53935' : bdr,
                                borderRadius: 4, background: C.pureWhite, color: C.black,
                                fontSize: 13, letterSpacing: '0.08em', fontFamily: "'Inter',sans-serif",
                                textTransform: 'uppercase', outline: 'none',
                              }}
                            />
                            <button
                              type="button"
                              onClick={handleApplyVoucher}
                              disabled={voucherChecking || !voucherInput.trim()}
                              style={{
                                flex: isMobile ? '1 1 100%' : '0 0 auto',
                                padding: '11px 18px', border: 'none', borderRadius: 4,
                                background: (voucherChecking || !voucherInput.trim()) ? '#999' : C.black,
                                color: '#fff', fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                                textTransform: 'uppercase', fontFamily: "'Inter',sans-serif",
                                cursor: (voucherChecking || !voucherInput.trim()) ? 'default' : 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {voucherChecking ? t('events.voucher.checking') : t('events.voucher.apply')}
                            </button>
                          </div>
                          {voucherError ? (
                            <div style={{ fontSize: 11.5, color: '#e53935', marginTop: 8, lineHeight: 1.5 }}>
                              {voucherError}
                            </div>
                          ) : (
                            <div style={{ fontSize: 11, color: C.muted, marginTop: 8, lineHeight: 1.5 }}>
                              {t('events.voucher.hint')}
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setVoucherOpen(true)}
                          style={{
                            border: 'none', background: 'transparent', padding: 0,
                            color: C.red, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                            fontFamily: "'Inter',sans-serif", textDecoration: 'underline',
                            textUnderlineOffset: 3,
                          }}
                        >
                          {t('events.voucher.toggle')}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Voucher covered the whole ticket — no payment took place */}
                  {voucherCovered && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
                      <SummaryRow
                        label={t('events.voucher.breakdown.original')}
                        value={`${voucherCovered.currency} ${toNum(listAmount).toFixed(2)}`}
                      />
                      <SummaryRow
                        label={t('events.voucher.breakdown.discount')}
                        value={`− ${voucherCovered.currency} ${toNum(voucherCovered.discount).toFixed(2)}`}
                        accent
                      />
                      <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 8, paddingTop: 8 }}>
                        <SummaryRow
                          label={t('events.modal.totalToPay')}
                          value={`${voucherCovered.currency} 0.00`}
                          strong
                        />
                      </div>
                      <div style={{
                        marginTop: 10, fontSize: 11.5, lineHeight: 1.55, color: C.mid,
                        background: 'rgba(42,157,78,0.08)', borderRadius: 4, padding: '9px 11px',
                      }}>
                        {t('events.voucher.coveredConfirmed', { code: voucherCovered.code })}
                      </div>
                    </div>
                  )}
                </div>
                );
              })()}

              {/* Voucher was consumed but registration did not complete —
                  retrying would only report the voucher as already used. */}
              {voucherFatal && (
                <div style={{
                  padding: '12px 16px', marginBottom: 20, borderRadius: 6,
                  background: 'rgba(229,57,53,0.08)', border: '1px solid rgba(229,57,53,0.2)',
                  fontSize: 12, lineHeight: 1.6, color: '#b3261e',
                }}>
                  {voucherFatal}
                </div>
              )}

              {/* Attendees */}
              {selectedEvent.maxAttendees && (
                <div style={{ fontSize: 12, color: C.muted, marginBottom: 20 }}>
                  {t('events.modal.attendees', { count: selectedEvent.maxAttendees, current: selectedEvent.totalAttendees || 0, max: selectedEvent.maxAttendees })}
                </div>
              )}

              {/* Register / Unregister / Payment */}
              {paymentData && elementsOptions ? (
                <div style={{ borderTop: bdr, paddingTop: 20 }}>
                  {/* Totals come straight from the payment intent — the server
                      re-validates the voucher and its amount is authoritative. */}
                  <div style={{ border: bdr, borderRadius: 6, padding: '12px 16px', marginBottom: 16 }}>
                    {(paymentData.voucherDiscount ?? 0) > 0 && (
                      <div style={{ marginBottom: 8, paddingBottom: 8, borderBottom: bdr }}>
                        <SummaryRow
                          label={t('events.voucher.breakdown.original')}
                          value={`${paymentData.currency.toUpperCase()} ${toNum(paymentData.listAmount ?? paymentData.amount).toFixed(2)}`}
                        />
                        <SummaryRow
                          label={paymentData.voucherCode
                            ? t('events.voucher.breakdown.discountWithCode', { code: paymentData.voucherCode })
                            : t('events.voucher.breakdown.discount')}
                          value={`− ${paymentData.currency.toUpperCase()} ${toNum(paymentData.voucherDiscount).toFixed(2)}`}
                          accent
                        />
                      </div>
                    )}
                    <div style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      flexWrap: 'wrap', gap: 8,
                    }}>
                      <span style={{ fontSize: 13, color: C.muted }}>{t('events.modal.totalToPay')}</span>
                      <span style={{ fontSize: 18, fontWeight: 600 }}>{paymentData.currency.toUpperCase()} {toNum(paymentData.amount).toFixed(2)}</span>
                    </div>
                  </div>
                  <Elements stripe={stripeFor(paymentData.stripeAccount)} options={elementsOptions}>
                    <EventPaymentForm
                      amount={paymentData.amount}
                      currency={paymentData.currency}
                      paymentId={paymentData.paymentId}
                      onSuccess={handlePaymentSuccess}
                      onBack={() => { setPaymentData(null); localStorage.removeItem('zai_pending_event_payment'); }}
                    />
                  </Elements>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 12 }}>
                  {selectedEvent.registered ? (
                    <button
                      onClick={handleUnregister}
                      disabled={registering}
                      style={{
                        flex: 1, padding: '14px 24px', background: C.surface, border: bdr,
                        fontSize: 12, fontWeight: 600, cursor: registering ? 'wait' : 'pointer',
                        fontFamily: "'Inter',sans-serif", letterSpacing: '0.1em', textTransform: 'uppercase',
                        transition: 'all .15s',
                      }}
                    >
                      {registering ? t('events.modal.processing') : t('events.modal.cancelRegistration')}
                    </button>
                  ) : (
                    <button
                      onClick={handleRegister}
                      disabled={registering || !!voucherFatal}
                      style={{
                        flex: 1, padding: '14px 24px', background: voucherFatal ? '#999' : C.red, color: '#fff', border: 'none',
                        fontSize: 12, fontWeight: 600,
                        cursor: voucherFatal ? 'default' : (registering ? 'wait' : 'pointer'),
                        fontFamily: "'Inter',sans-serif", letterSpacing: '0.1em', textTransform: 'uppercase',
                        borderRadius: 4, transition: 'background .15s',
                      }}
                      onMouseEnter={e => { if (!voucherFatal) e.currentTarget.style.background = C.burgundy; }}
                      onMouseLeave={e => { if (!voucherFatal) e.currentTarget.style.background = C.red; }}
                    >
                      {registering ? t('events.modal.processing') : (() => {
                        const list = toNum(selectedEvent.discountPrice ?? selectedEvent.price);
                        // A voucher that swallows the whole price means there is
                        // nothing left to pay — don't promise a payment step.
                        const due = appliedVoucher ? Math.max(0, list - appliedVoucher.amountCHF) : list;
                        return due > 0 ? t('events.modal.registerAndPay') : t('events.modal.register');
                      })()}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Events;
