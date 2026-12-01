import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Sidebar from './Sidebar';
import OnboardingWidget from '../Onboarding/OnboardingWidget';
import PromoPopup from '../Promo/PromoPopup';
import { ZaiWordmark } from '../Icons/LogoIcons';
import { usePendingOrders } from '../../hooks/usePendingOrders';

const MainLayout: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  // The sidebar's badge is invisible while the menu is closed, so the button
  // that opens it carries the same signal.
  const pendingOrders = usePendingOrders();

  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
      if (window.innerWidth >= 1024) setSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  React.useEffect(() => setSidebarOpen(false), [location.pathname]);

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Mobile overlay */}
      {sidebarOpen && isMobile && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            zIndex: 99,
          }}
        />
      )}

      {/* Sidebar - hidden on mobile unless open */}
      <div
        style={{
          display: isMobile && !sidebarOpen ? 'none' : 'block',
          position: isMobile ? 'fixed' : 'relative',
          width: '220px',
          zIndex: 100,
        }}
      >
        <Sidebar />
      </div>

      {/* Main content */}
      <main
        style={{
          flex: 1,
          minHeight: '100vh',
          background: '#f5f4f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Mobile header */}
        {isMobile && (
          <div
            style={{
              padding: '1rem',
              background: '#0a0a0a',
              borderBottom: '1px solid #2a2a2a',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              zIndex: 50,
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={t(sidebarOpen ? 'layout.closeMenu' : 'layout.openMenu')}
              aria-expanded={sidebarOpen}
              style={{
                background: 'none',
                border: 'none',
                color: '#f5f4f0',
                fontSize: '24px',
                cursor: 'pointer',
                position: 'relative',
                lineHeight: 1,
              }}
            >
              ☰
              {pendingOrders > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-1px',
                    right: '-2px',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#7A222E',
                    border: '1px solid #0a0a0a',
                  }}
                />
              )}
            </button>
            {/* The wordmark rather than the plain word, so the mobile bar
                carries the same brand treatment as the sidebar it opens.
                Sized to keep the bar's original height. aria-label preserves
                the accessible name the text used to provide. */}
            <span role="img" aria-label={t('layout.brand')} style={{ display: 'flex' }}>
              <ZaiWordmark height={24} />
            </span>
          </div>
        )}

        {/* Page content */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          <Outlet />
        </div>
      </main>

      {/* Onboarding Widget */}
      <OnboardingWidget />
      {/* Promo gift popup (z-index 12500, above the onboarding widget) */}
      <PromoPopup />
    </div>
  );
};

export default MainLayout;
