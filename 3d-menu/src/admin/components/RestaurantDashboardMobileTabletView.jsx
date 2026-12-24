import React, { useMemo } from 'react';
import {
  TrendingUp,
  Wallet,
  ShoppingCart,
  Calendar,
  BookOpen,
  FileText,
  ClipboardList,
  ReceiptText,
  ChevronRight,
  LayoutGrid,
  ShoppingBag,
  CreditCard,
  Megaphone
} from 'lucide-react';
import {
  buildOrderPaymentLookup,
  getPaymentStatusMeta
} from '../../data/customerPaymentService';
import './dashboardMobileTablet.css';

function formatMoneySimple(amt, currency = '৳') {
  const num = Number(amt || 0);
  return `${currency}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatOrderTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return '';
  }
}

export default function RestaurantDashboardMobileTabletView({
  metrics = {
    todaySales: 0,
    totalSales: 0,
    totalPublishedItems: 0,
    totalOrders: 0,
    todayOrders: 0,
    unpublishedItems: 0
  },
  displayOrders = [],
  customerPayments = [],
  currency = '৳',
  isDark = false,
  settlementDueCount = 0,
  hasOrderManageAccess = true,
  onNavigateTab,
  onOpenVerifyPayment
}) {
  const orderPaymentLookup = useMemo(
    () => buildOrderPaymentLookup(customerPayments),
    [customerPayments]
  );

  const liveOrders = useMemo(() => {
    return (displayOrders || [])
      .filter((o) => {
        if (!Array.isArray(o.items) || o.items.length === 0) return false;
        const st = String(o.orderStatus || o.order_status || 'pending').toLowerCase();
        return st === 'pending' || st === 'preparing' || st === 'confirmed';
      })
      .sort((a, b) => {
        const tA = new Date(a.createdAt || a.created_at || a.placedAt || 0).getTime();
        const tB = new Date(b.createdAt || b.created_at || b.placedAt || 0).getTime();
        return tB - tA;
      });
  }, [displayOrders]);

  const kpiTiles = [
    {
      label: "Today's Sales",
      value: formatMoneySimple(metrics.todaySales, currency),
      sub: 'Live updated',
      icon: TrendingUp,
      showSubIcon: true
    },
    {
      label: 'Total Sales',
      value: formatMoneySimple(metrics.totalSales, currency),
      sub: 'All completed',
      icon: Wallet
    },
    {
      label: "Today's Orders",
      value: String(metrics.todayOrders ?? 0),
      sub: 'Since 12:00 AM',
      icon: ShoppingCart
    },
    {
      label: 'Total Orders',
      value: String(metrics.totalOrders ?? 0),
      sub: 'Lifetime orders',
      icon: Calendar
    },
    {
      label: 'Published Items',
      value: String(metrics.totalPublishedItems ?? 0),
      sub: 'Active on menu',
      icon: BookOpen
    },
    {
      label: 'Unpublished Items',
      value: String(metrics.unpublishedItems ?? 0),
      sub: 'Draft / Offline',
      icon: FileText
    }
  ];

  const getOrderItemsSummary = (ord) => {
    const items = Array.isArray(ord.items) ? ord.items : [];
    if (items.length === 0) return 'Order items';
    const first = items[0];
    const qty = Number(first.quantity || 1);
    const title = first.name || first.title || 'Item';
    return items.length > 1 ? `${qty} × ${title} +${items.length - 1}` : `${qty} × ${title}`;
  };

  const getPaymentDisplay = (ord) => {
    const payRec = orderPaymentLookup.getForOrder(ord);
    if (payRec) {
      const methodLabel =
        payRec.actual_payment_method ||
        payRec.provider_name_snapshot ||
        payRec.payment_category_name_snapshot ||
        'Payment';
      const statusMeta = getPaymentStatusMeta(payRec.payment_status);
      return {
        payRec,
        methodLabel,
        statusLabel: statusMeta.label || payRec.payment_status || 'Pending',
        text: `${methodLabel} · ${statusMeta.label || payRec.payment_status || 'Pending'}`
      };
    }
    const fallbackMethod = String(ord.paymentMethod || ord.payment_method || '').trim() || 'Payment';
    const fallbackStatus = String(ord.paymentStatus || ord.payment_status || 'awaiting_collection');
    const meta = getPaymentStatusMeta(fallbackStatus);
    return {
      payRec: null,
      methodLabel: fallbackMethod,
      statusLabel: meta.label,
      text: `${fallbackMethod} · ${meta.label}`
    };
  };

  const handlePaymentClick = (payRec, ord) => {
    if (typeof onOpenVerifyPayment === 'function') {
      onOpenVerifyPayment(payRec, ord);
    } else if (typeof onNavigateTab === 'function' && hasOrderManageAccess) {
      onNavigateTab('orders');
    }
  };

  const bottomNavItems = [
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
    <div className={`pm-dash-mt ${isDark ? '' : 'pm-dash-mt--light'}`}>
      {/* 6 Responsive KPI Cards */}
      <section className="pm-dash-grid" aria-label="Performance">
        {kpiTiles.map((tile) => {
          const IconComp = tile.icon;
          return (
            <article key={tile.label} className="pm-dash-tile">
              <span className="pm-dash-mark">
                <IconComp size={20} />
              </span>
              <div>
                <b>{tile.label}</b>
                <strong>{tile.value}</strong>
                <small>
                  {tile.showSubIcon && <TrendingUp size={13} />}
                  {tile.sub}
                </small>
              </div>
            </article>
          );
        })}
      </section>

      {/* Live Customer Orders Section */}
      <section className="pm-dash-live">
        <div className="pm-dash-line">
          <h2>
            <span className="pm-dash-mark">
              <ClipboardList size={18} />
            </span>
            Live Customer Orders
          </h2>
          <span className="pm-dash-status">Auto-refresh</span>
        </div>

        {liveOrders.length === 0 ? (
          <div className="pm-dash-empty">
            <ReceiptText size={44} />
            <span>No pending live orders right now.</span>
          </div>
        ) : (
          <>
            {/* Mobile Compact Cards (< 700px) — matches attached Image 1 */}
            <div className="pm-dash-orders-mobile">
              {liveOrders.map((ord) => {
                const orderNum = ord.orderNumber || ord.order_number || ord.id;
                const statusRaw = String(ord.orderStatus || ord.order_status || 'pending').toLowerCase();
                const tableLabel = ord.tableNumber || ord.table_number || 'Customer QR';
                const placedTime = formatOrderTime(ord.createdAt || ord.created_at || ord.placedAt);
                const amount = Number(ord.totalAmount ?? ord.total_amount ?? 0);
                const payInfo = getPaymentDisplay(ord);

                return (
                  <article key={ord.id} className="pm-dash-order-card">
                    <div
                      className="pm-dash-order-top"
                      onClick={() => hasOrderManageAccess && onNavigateTab && onNavigateTab('orders')}
                    >
                      <div className="pm-dash-order-head">
                        <span className="pm-dash-order-id">{orderNum}</span>
                        <span className={`pm-dash-order-pill pm-dash-order-pill--${statusRaw}`}>
                          {statusRaw}
                        </span>
                      </div>
                      <div className="pm-dash-order-meta">
                        {tableLabel}
                        {placedTime ? ` · ${placedTime}` : ''}
                      </div>
                    </div>

                    <div
                      className="pm-dash-order-items"
                      onClick={() => hasOrderManageAccess && onNavigateTab && onNavigateTab('orders')}
                    >
                      <span className="pm-dash-order-items-text">{getOrderItemsSummary(ord)}</span>
                      <span className="pm-dash-order-amount">{formatMoneySimple(amount, currency)}</span>
                    </div>

                    <button
                      type="button"
                      className="pm-dash-pay-row"
                      onClick={() => handlePaymentClick(payInfo.payRec, ord)}
                    >
                      <span className="pm-dash-pay-left">
                        <Wallet size={17} />
                        <span className="pm-dash-pay-text">{payInfo.text}</span>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Tablet Table Format (700px - 1279px) */}
            <div className="pm-dash-orders-tablet">
              <div className="pm-dash-columns">
                <span>Order No</span>
                <span>Table / Mode</span>
                <span>Customer Items</span>
                <span>Amount</span>
                <span>Payment</span>
                <span>Status</span>
              </div>
              {liveOrders.map((ord) => {
                const orderNum = ord.orderNumber || ord.order_number || ord.id;
                const statusRaw = String(ord.orderStatus || ord.order_status || 'pending').toLowerCase();
                const tableLabel = ord.tableNumber || ord.table_number || 'Customer QR';
                const amount = Number(ord.totalAmount ?? ord.total_amount ?? 0);
                const payInfo = getPaymentDisplay(ord);

                return (
                  <div key={ord.id} className="pm-dash-order-row">
                    <strong>{orderNum}</strong>
                    <span style={{ color: 'var(--sub)' }}>{tableLabel}</span>
                    <span>{getOrderItemsSummary(ord)}</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatMoneySimple(amount, currency)}
                    </strong>
                    <button
                      type="button"
                      className="pm-dash-table-pay-btn"
                      onClick={() => handlePaymentClick(payInfo.payRec, ord)}
                      title="Open Verify Payment"
                    >
                      <Wallet size={15} />
                      <span>{payInfo.text}</span>
                      <ChevronRight size={14} />
                    </button>
                    <span className={`pm-dash-order-pill pm-dash-order-pill--${statusRaw}`}>
                      {statusRaw}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Fixed Bottom Navigation */}
      <nav className="pm-dash-bottom-nav" aria-label="Quick access">
        <div>
          {bottomNavItems.map((item) => {
            const IconComp = item.icon;
            const isActive = item.id === 'dashboard';
            return (
              <button
                key={item.id}
                type="button"
                className={isActive ? 'is-active' : ''}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  if (item.id === 'dashboard') {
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
    </div>
  );
}
