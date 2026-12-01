import { useCallback, useEffect, useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { apiService } from '../../services/api';
import PromoDialog from './PromoDialog';
import { PROMO_SHOWN_KEY, type Promo } from './promo';

/**
 * Offers the live promo once per visit. "Visit" is this tab's session: the
 * flag lives in sessionStorage, so the offer returns when the member opens the
 * club again, and never on mere page changes. Claiming is what stops it for good.
 */
export default function PromoPopup() {
  const { user } = useAppContext();
  const [promo, setPromo] = useState<Promo | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let alreadyShown = false;
    try { alreadyShown = sessionStorage.getItem(PROMO_SHOWN_KEY) === '1'; } catch { /* storage blocked */ }
    if (alreadyShown) return;

    let cancelled = false;
    let timer: number | undefined;
    (async () => {
      try {
        const r = await apiService.get<Promo | null>('/store/promos/active');
        const active = r.data?.success ? r.data.data : null;
        if (cancelled || !active) return;
        try { sessionStorage.setItem(PROMO_SHOWN_KEY, '1'); } catch { /* storage blocked */ }
        // A short pause so the page is on screen before the popup.
        timer = window.setTimeout(() => { if (!cancelled) setPromo(active); }, 900);
      } catch {
        // No promo is better than an error over the club.
      }
    })();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [user?.id]);

  const close = useCallback(() => setPromo(null), []);
  if (!promo) return null;
  return <PromoDialog promo={promo} onClose={close} />;
}
