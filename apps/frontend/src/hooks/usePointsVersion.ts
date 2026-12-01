import { useEffect, useState } from 'react';
import { POINTS_UPDATED_EVENT } from '../components/Promo/promo';

/**
 * A number that goes up each time points are credited elsewhere in the app
 * (the promo popup). Add it to the dependencies of an effect that loads a
 * balance so the page re-fetches without a reload.
 */
export function usePointsVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion(v => v + 1);
    window.addEventListener(POINTS_UPDATED_EVENT, bump);
    return () => window.removeEventListener(POINTS_UPDATED_EVENT, bump);
  }, []);
  return version;
}
