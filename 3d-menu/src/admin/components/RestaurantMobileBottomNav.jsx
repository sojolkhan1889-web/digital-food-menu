import React from 'react';
import {
  LayoutGrid,
  ShoppingBag,
  CreditCard,
  Wallet,
  Megaphone
} from 'lucide-react';
import './dashboardMobileTablet.css';

export default function RestaurantMobileBottomNav({
  activeTab = 'dashboard',
  isDark = false,
  settlementDueCount = 0,
  onNavigateTab
}) {
  const items = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'orders', label: 'Order Manage', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    {
      id: 'settlement',
      label: 'Settlement',
      icon: Wallet,
      badge: settlementDueCount > 0 ? settlementDueCount : null
    },
    { id: 'digital-ads', label: 'Digital Ads', icon: Megaphone }
  ];

  return (
    <nav
      className={`xl:hidden pm-dash-bottom-nav ${
        isDark ? 'pm-dash-bottom-nav--dark' : 'pm-dash-bottom-nav--light'
      }`}
      aria-label="Quick access"
    >
      <div>
        {items.map((item) => {
          const IconComp = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`pm-dash-nav-btn${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                if (item.id === activeTab) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (typeof onNavigateTab === 'function') {
                  onNavigateTab(item.id);
                }
              }}
            >
              <span className="pm-dash-nav-icon">
                <IconComp size={22} />
                {item.badge ? <i className="pm-dash-nav-badge">{item.badge}</i> : null}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
