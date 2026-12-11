import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Home,
  Layers,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react';

function MiniSparkline({ color = '#f97316' }) {
  return (
    <svg
      viewBox="0 0 64 24"
      className="w-[54px] h-[20px] shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 19 C11 19, 14 11, 22 13 C30 15, 34 6, 43 8 C51 10, 56 4, 62 3"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getOrderStatusBadge(status, isDark) {
  const raw = String(status || 'pending').toLowerCase();
  if (raw === 'completed') {
    return isDark
      ? 'bg-[#173d32] text-[#61dfb0]'
      : 'bg-[#e5f9ef] text-[#00845c]';
  }
  if (raw === 'preparing') {
    return isDark
      ? 'bg-blue-950/70 text-blue-300'
      : 'bg-blue-50 text-[#1D63D0]';
  }
  if (raw === 'confirmed') {
    return isDark
      ? 'bg-emerald-950/60 text-emerald-300'
      : 'bg-emerald-50 text-emerald-700';
  }
  if (raw === 'cancelled') {
    return isDark
      ? 'bg-rose-950/70 text-rose-300'
      : 'bg-[#ffe6ed] text-[#bd2450]';
  }
  return isDark
    ? 'bg-amber-950/60 text-amber-300'
    : 'bg-[#fff1e3] text-[#c25400]';
}

export default function RestaurantDashboardView({
  metrics = {
    todaySales: 0,
    totalSales: 0,
    totalPublishedItems: 0,
    totalOrders: 0,
    todayOrders: 0,
    unpublishedItems: 0,
  },
  displayOrders = [],
  foods = [],
  currency = '৳',
  isDark = false,
  restaurantName = '',
  hasOrderManageAccess = false,
  onNavigateTab,
}) {
  const [mobileView, setMobileView] = useState('overview'); // 'overview' | 'orders' | 'analytics'
  const [orderFilter, setOrderFilter] = useState('active'); // 'active' | 'pending' | 'confirmed' | 'all'

  const handleMobileTabSwitch = (nextView) => {
    setMobileView(nextView);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const livePendingOrders = useMemo(
    () =>
      (displayOrders || []).filter((o) => {
        if (!Array.isArray(o.items) || o.items.length === 0) return false;
        const st = String(o.orderStatus || 'pending').toLowerCase();
        return st === 'pending' || st === 'confirmed';
      }),
    [displayOrders]
  );

  const filteredMobileOrders = useMemo(() => {
    const list = (displayOrders || []).filter(
      (o) => Array.isArray(o.items) && o.items.length > 0
    );
    if (orderFilter === 'pending') {
      return list.filter((o) => String(o.orderStatus || 'pending').toLowerCase() === 'pending');
    }
    if (orderFilter === 'confirmed') {
      return list.filter((o) => String(o.orderStatus || 'pending').toLowerCase() === 'confirmed');
    }
    if (orderFilter === 'all') {
      return list.slice(0, 20);
    }
    return livePendingOrders;
  }, [displayOrders, livePendingOrders, orderFilter]);

  const statusSummary = useMemo(() => {
    const list = displayOrders || [];
    let pending = 0;
    let confirmedOrPreparing = 0;
    let completed = 0;
    let cancelled = 0;

    list.forEach((o) => {
      const st = String(o.orderStatus || 'pending').toLowerCase();
      if (st === 'completed') completed += 1;
      else if (st === 'cancelled') cancelled += 1;
      else if (st === 'confirmed' || st === 'preparing') confirmedOrPreparing += 1;
      else pending += 1;
    });

    const nonCancelledCount = Math.max(0, list.length - cancelled);
    const avgOrderValue =
      nonCancelledCount > 0 ? Number(metrics.totalSales || 0) / nonCancelledCount : 0;
    const totalCount = Math.max(list.length, Number(metrics.totalOrders || 0));
    const completionRate = totalCount > 0 ? Math.round((completed / totalCount) * 100) : 0;

    return {
      pending,
      confirmedOrPreparing,
      completed,
      cancelled,
      totalCount: list.length,
      nonCancelledCount,
      avgOrderValue,
      completionRate,
    };
  }, [displayOrders, metrics.totalSales, metrics.totalOrders]);

  const publishedRatio = useMemo(() => {
    const published = Number(metrics.totalPublishedItems || 0);
    const total = Math.max(
      foods.length,
      published + Number(metrics.unpublishedItems || 0),
      1
    );
    return Math.round((published / total) * 100);
  }, [foods.length, metrics.totalPublishedItems, metrics.unpublishedItems]);

  const mobileCardBg = isDark
    ? 'bg-[#192537] border-[#334155] text-[#edf2fa]'
    : 'bg-white border-[#e4e8ed] text-[#101829] shadow-[0_2px_4px_rgba(23,36,59,0.025)]';
  const mobileSubBg = isDark
    ? 'bg-[#111b2a] border-[#334155]'
    : 'bg-[#f8fafc] border-[#e4e8ed]';
  const mobileMuted = isDark ? 'text-[#a8b5c8]' : 'text-[#637082]';

  const renderMobileOrderCard = (order) => {
    const rawSt = String(order.orderStatus || 'pending').toLowerCase();
    const badgeCls = getOrderStatusBadge(rawSt, isDark);
    const payStatusLabel =
      String(order.paymentStatus || 'pending').toLowerCase() === 'paid'
        ? 'Paid'
        : 'Pending';

    return (
      <article
        key={order.id}
        className={`p-[13px] rounded-[11px] border ${mobileCardBg}`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[13px] font-extrabold text-[#ff5b00]">
                {order.orderNumber}
              </span>
              <span
                className={`text-[10.5px] font-semibold px-2 py-[2px] rounded-[5px] border ${mobileSubBg}`}
              >
                {order.tableNumber || 'Customer QR'}
              </span>
            </div>
          </div>
          <span
            className={`text-[10.5px] leading-[1.4] px-[8px] py-[2px] rounded-full font-bold capitalize whitespace-nowrap shrink-0 ${badgeCls}`}
          >
            {rawSt}
          </span>
        </div>

        <div className={`rounded-[8px] border px-2.5 py-2 space-y-1 ${mobileSubBg}`}>
          {Array.isArray(order.items) && order.items.length > 0 ? (
            order.items.map((it, idx) => (
              <div
                key={idx}
                className="text-[12px] leading-[1.35] flex items-start justify-between gap-2"
              >
                <span className="font-medium break-words">
                  {it.quantity || 1}x {it.name || it.title || 'Item'}{' '}
                  <span className={mobileMuted}>({it.portion || 'Standard'})</span>
                  {it.addons ? <span className={mobileMuted}> · {it.addons}</span> : null}
                </span>
              </div>
            ))
          ) : (
            <span className={`text-[12px] italic ${mobileMuted}`}>Awaiting items</span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="font-semibold">{order.paymentMethod || 'Cash'}</span>
            <span className={mobileMuted}>•</span>
            <span
              className={`font-bold ${
                payStatusLabel === 'Paid'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {payStatusLabel}
            </span>
          </div>
          <span className="font-mono text-[15px] font-extrabold tabular-nums">
            {currency}
            {Number(order.totalAmount || 0).toFixed(2)}
          </span>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* MOBILE APP LAYOUT (< 768px) — Native App Screen Style                */}
      {/* =================================================================== */}
      <div className="md:hidden pb-[88px]">
        {/* Mobile Tab 1: Overview */}
        {mobileView === 'overview' && (
          <div className="space-y-3.5 animate-[fadeIn_0.16s_ease-out]">
            {/* Warm Hero Revenue Summary Card */}
            <div
              className={`p-3.5 rounded-[12px] border ${
                isDark
                  ? 'bg-[#30291f] border-[#4a3c28] text-[#edf2fa]'
                  : 'bg-[#fff8f1] border-[#f5e7d9] text-[#101829]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-[36px] h-[36px] rounded-[9px] grid place-items-center shrink-0 ${
                      isDark
                        ? 'bg-[#45311c] text-[#ff8e2b]'
                        : 'bg-[#fff1e3] text-[#ee780c]'
                    }`}
                  >
                    <TrendingUp className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <span className={`text-[11px] font-semibold block ${mobileMuted}`}>
                      Today&apos;s Sales {restaurantName ? `· ${restaurantName}` : ''}
                    </span>
                    <strong className="text-[24px] font-extrabold tracking-tight tabular-nums leading-tight block">
                      {currency}
                      {Number(metrics.todaySales || 0).toFixed(2)}
                    </strong>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-[3px] rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live updated
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-orange-500/15">
                <div className={`px-2.5 py-2 rounded-[9px] border ${mobileCardBg}`}>
                  <span className={`text-[10.5px] font-medium block ${mobileMuted}`}>
                    Today&apos;s Orders
                  </span>
                  <strong className="text-[16px] font-extrabold text-[#ff5b00] tabular-nums">
                    {metrics.todayOrders}
                  </strong>
                </div>
                <div className={`px-2.5 py-2 rounded-[9px] border ${mobileCardBg}`}>
                  <span className={`text-[10.5px] font-medium block ${mobileMuted}`}>
                    Total Sales
                  </span>
                  <strong className="text-[16px] font-extrabold tabular-nums">
                    {currency}
                    {Number(metrics.totalSales || 0).toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Compact 2x2 KPI Grid */}
            <div className="grid grid-cols-2 gap-[9px]">
              {[
                {
                  key: 'publishedItems',
                  label: 'Published Items',
                  value: metrics.totalPublishedItems,
                  sub: 'Active on menu',
                  subCls: isDark
                    ? 'bg-[#173d32] text-[#61dfb0]'
                    : 'bg-[#e5f9ef] text-[#00845c]',
                  Icon: BookOpen,
                  lineColor: '#16a34a',
                },
                {
                  key: 'totalOrders',
                  label: 'Total Orders',
                  value: metrics.totalOrders,
                  sub: 'Lifetime orders',
                  subCls: isDark
                    ? 'bg-[#111b2a] text-[#a8b5c8]'
                    : 'bg-[#f8fafc] text-[#637082]',
                  Icon: ShoppingCart,
                  lineColor: '#f97316',
                },
                {
                  key: 'todayOrders',
                  label: "Today's Orders",
                  value: metrics.todayOrders,
                  sub: 'Since 12:00 AM',
                  subCls: isDark
                    ? 'bg-amber-950/60 text-amber-300'
                    : 'bg-[#fff1e3] text-[#c25400]',
                  Icon: Calendar,
                  lineColor: '#ff5b00',
                },
                {
                  key: 'unpublishedItems',
                  label: 'Unpublished Items',
                  value: metrics.unpublishedItems,
                  sub: 'Draft / Offline',
                  subCls: isDark
                    ? 'bg-[#111b2a] text-[#a8b5c8]'
                    : 'bg-[#f8fafc] text-[#637082]',
                  Icon: FileText,
                  lineColor: '#94a3b8',
                },
              ].map((card) => {
                const Icon = card.Icon;
                return (
                  <div
                    key={card.key}
                    className={`p-[10px] rounded-[10px] border min-w-0 ${mobileCardBg}`}
                  >
                    <div className="flex items-center gap-[6px] text-[11px] font-bold min-h-[26px]">
                      <Icon className="w-[16px] h-[16px] text-[#ed8a19] shrink-0" />
                      <span className="leading-tight truncate">{card.label}</span>
                    </div>
                    <div className="flex items-center justify-between my-[2px]">
                      <strong className="text-[22px] font-bold leading-[1.2] tabular-nums">
                        {Number(card.value || 0).toLocaleString('en-US')}
                      </strong>
                      <MiniSparkline color={card.lineColor} />
                    </div>
                    <small
                      className={`inline-block text-[10px] px-1.5 py-[2px] rounded-[4px] font-medium ${card.subCls}`}
                    >
                      {card.sub}
                    </small>
                  </div>
                );
              })}
            </div>

            {/* Quick App Shortcut Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  hasOrderManageAccess && onNavigateTab
                    ? onNavigateTab('orders')
                    : handleMobileTabSwitch('orders')
                }
                className="min-h-[42px] rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99] transition-transform shadow-xs"
              >
                <ClipboardList className="w-4 h-4" />
                <span>Order Manager</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab('foods')}
                className={`min-h-[42px] rounded-[9px] border font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99] transition-transform ${mobileCardBg}`}
              >
                <Utensils className="w-4 h-4 text-[#ff5b00]" />
                <span>Menu Items</span>
              </button>
            </div>

            {/* Live Customer Orders Preview */}
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[16px] font-bold tracking-[-0.3px]">
                    Live Customer Orders
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Auto-Refreshed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleMobileTabSwitch('orders')}
                  className="text-[12px] font-semibold text-[#ff5b00] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {livePendingOrders.length === 0 ? (
                <div
                  className={`text-center py-[26px] px-[15px] rounded-[11px] border ${mobileCardBg}`}
                >
                  <ClipboardList className={`w-7 h-7 mx-auto mb-1.5 ${mobileMuted}`} />
                  <h3 className="text-[13.5px] font-bold mb-1">
                    No pending live orders right now
                  </h3>
                  <p className={`text-[11.5px] ${mobileMuted}`}>
                    New customer orders will appear here automatically in real-time.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {livePendingOrders.slice(0, 3).map(renderMobileOrderCard)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Tab 2: Live Orders */}
        {mobileView === 'orders' && (
          <div className="space-y-3 animate-[fadeIn_0.16s_ease-out]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[17px] font-bold tracking-[-0.4px]">
                  Live Customer Orders
                </h2>
                <p className={`text-[11.5px] ${mobileMuted}`}>
                  Tap Open Order Manager to update fulfillment statuses
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'active', label: `Active (${livePendingOrders.length})` },
                { id: 'pending', label: `Pending (${statusSummary.pending})` },
                {
                  id: 'confirmed',
                  label: `Confirmed (${
                    (displayOrders || []).filter(
                      (o) => String(o.orderStatus || '').toLowerCase() === 'confirmed'
                    ).length
                  })`,
                },
                { id: 'all', label: `All Recent (${(displayOrders || []).length})` },
              ].map((pill) => {
                const active = orderFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setOrderFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ff5b00] border-[#ff5b00] text-white'
                        : `${mobileCardBg} ${mobileMuted}`
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {filteredMobileOrders.length === 0 ? (
              <div
                className={`text-center py-[30px] px-[15px] rounded-[11px] border ${mobileCardBg}`}
              >
                <ClipboardList className={`w-8 h-8 mx-auto mb-2 ${mobileMuted}`} />
                <h3 className="text-[14px] font-bold mb-1">No matching orders</h3>
                <p className={`text-[12px] ${mobileMuted}`}>
                  Try another filter or wait for incoming customer orders.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredMobileOrders.map(renderMobileOrderCard)}
              </div>
            )}

            {hasOrderManageAccess && onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('orders')}
                className="w-full mt-2 min-h-[44px] rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
              >
                <span>Open Full Order Manager</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Mobile Tab 3: Analytics */}
        {mobileView === 'analytics' && (
          <div className="space-y-3.5 animate-[fadeIn_0.16s_ease-out]">
            <div>
              <h2 className="text-[17px] font-bold tracking-[-0.4px]">
                Performance &amp; Menu Health
              </h2>
              <p className={`text-[11.5px] ${mobileMuted}`}>
                Live revenue insights and order fulfillment metrics
              </p>
            </div>

            {/* Sales & Order Insights Card */}
            <div className={`p-3.5 rounded-[11px] border ${mobileCardBg}`}>
              <div className="flex items-center gap-2 mb-3">
                <span
                  className={`w-8 h-8 rounded-[8px] grid place-items-center ${
                    isDark
                      ? 'bg-[#45311c] text-[#ff8e2b]'
                      : 'bg-[#fff1e3] text-[#ee780c]'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[13.5px] font-bold">Sales &amp; Order Insights</h3>
                  <span className={`text-[11px] ${mobileMuted}`}>
                    Computed from non-cancelled orders
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className={`p-2.5 rounded-[9px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Today&apos;s Sales
                  </span>
                  <strong className="text-[16px] font-extrabold tabular-nums">
                    {currency}
                    {Number(metrics.todaySales || 0).toFixed(2)}
                  </strong>
                </div>
                <div className={`p-2.5 rounded-[9px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Total Sales
                  </span>
                  <strong className="text-[16px] font-extrabold tabular-nums">
                    {currency}
                    {Number(metrics.totalSales || 0).toFixed(2)}
                  </strong>
                </div>
                <div className={`p-2.5 rounded-[9px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Avg Order Value
                  </span>
                  <strong className="text-[16px] font-extrabold text-[#ff5b00] tabular-nums">
                    {currency}
                    {statusSummary.avgOrderValue.toFixed(2)}
                  </strong>
                </div>
                <div className={`p-2.5 rounded-[9px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Completion Rate
                  </span>
                  <strong className="text-[16px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {statusSummary.completionRate}%
                  </strong>
                </div>
              </div>
            </div>

            {/* Live Order Status Breakdown */}
            <div className={`p-3.5 rounded-[11px] border ${mobileCardBg}`}>
              <h3 className="text-[13.5px] font-bold mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#ff5b00]" />
                <span>Order Status Breakdown</span>
              </h3>

              <div className="space-y-2.5">
                {[
                  {
                    label: 'Pending',
                    count: statusSummary.pending,
                    barCls: 'bg-[#E57B00]',
                    Icon: Clock,
                  },
                  {
                    label: 'Confirmed / Preparing',
                    count: statusSummary.confirmedOrPreparing,
                    barCls: 'bg-[#1D63D0]',
                    Icon: ClipboardList,
                  },
                  {
                    label: 'Completed',
                    count: statusSummary.completed,
                    barCls: 'bg-[#16A34A]',
                    Icon: CheckCircle2,
                  },
                  {
                    label: 'Cancelled',
                    count: statusSummary.cancelled,
                    barCls: 'bg-rose-600',
                    Icon: XCircle,
                  },
                ].map((row) => {
                  const pct =
                    statusSummary.totalCount > 0
                      ? Math.round((row.count / statusSummary.totalCount) * 100)
                      : 0;
                  const RowIcon = row.Icon;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <RowIcon className="w-3.5 h-3.5 text-[#ed8a19]" />
                          {row.label}
                        </span>
                        <span className="font-mono font-bold">
                          {row.count}{' '}
                          <span className={`font-normal ${mobileMuted}`}>({pct}%)</span>
                        </span>
                      </div>
                      <div
                        className={`h-2 rounded-full overflow-hidden ${
                          isDark ? 'bg-[#111b2a]' : 'bg-slate-100'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full transition-all ${row.barCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Menu Publishing Health Card */}
            <div className={`p-3.5 rounded-[11px] border ${mobileCardBg}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-[13.5px] font-bold flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#ff5b00]" />
                  <span>Menu Publishing Health</span>
                </h3>
                <span className="text-[12px] font-extrabold text-emerald-600 dark:text-emerald-400">
                  {publishedRatio}% Live
                </span>
              </div>

              <div
                className={`h-2.5 rounded-full overflow-hidden mb-3 ${
                  isDark ? 'bg-[#111b2a]' : 'bg-slate-100'
                }`}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${publishedRatio}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className={`p-2 rounded-[8px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Published Items
                  </span>
                  <strong className="text-[15px] font-bold text-emerald-600 dark:text-emerald-400">
                    {metrics.totalPublishedItems}
                  </strong>
                </div>
                <div className={`p-2 rounded-[8px] border ${mobileSubBg}`}>
                  <span className={`text-[10.5px] block ${mobileMuted}`}>
                    Draft / Unpublished
                  </span>
                  <strong className="text-[15px] font-bold">
                    {metrics.unpublishedItems}
                  </strong>
                </div>
              </div>

              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('foods')}
                  className={`w-full min-h-[40px] rounded-[9px] border border-[#ff710b] text-[#e65909] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-[#111b2a]' : 'bg-white'
                  }`}
                >
                  <span>Manage Menu Items</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fixed 3-Tab Bottom Navigation Bar (Mobile App Only) matching attached Image 1 */}
      <nav
        aria-label="Dashboard sections"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-3 border-t px-[5px] pt-[5px] pb-[max(5px,env(safe-area-inset-bottom))] shadow-[0_-3px_10px_rgba(32,48,64,0.06)] ${
          isDark ? 'bg-[#192537] border-[#334155]' : 'bg-white border-[#e4e8ed]'
        }`}
      >
        {[
          { id: 'overview', label: 'Overview', icon: Home, badge: 0 },
          {
            id: 'orders',
            label: 'Live Orders',
            icon: ClipboardList,
            badge: livePendingOrders.length,
          },
          { id: 'analytics', label: 'Analytics', icon: BarChart3, badge: 0 },
        ].map((tab) => {
          const TabIcon = tab.icon;
          const isActive = mobileView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : 'false'}
              onClick={() => handleMobileTabSwitch(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-[3px] min-h-[50px] p-1 text-[11.5px] cursor-pointer transition-colors ${
                isActive
                  ? 'text-[#ff5b00] font-bold'
                  : isDark
                  ? 'text-[#a8b5c8] font-normal'
                  : 'text-[#637082] font-normal'
              }`}
            >
              <div className="relative">
                <TabIcon className="w-[21px] h-[21px]" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-2 px-1 rounded-full bg-[#ed253b] text-white text-[9px] font-bold leading-[14px]">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* =================================================================== */}
      {/* DESKTOP LAYOUT (>= 768px) — Existing Dashboard Preserved Intact     */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-6">
        {/* 6 Modern SaaS KPI Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4">
          {[
            {
              key: 'todaySales',
              label: "Today's Sales",
              value: `${currency}${metrics.todaySales.toFixed(2)}`,
              valueColor: isDark ? 'text-white' : 'text-slate-900',
              subtext: 'Live updated',
              subtextIcon: true,
              subtextColor:
                'text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1',
              Icon: TrendingUp,
            },
            {
              key: 'totalSales',
              label: 'Total Sales',
              value: `${currency}${metrics.totalSales.toFixed(2)}`,
              valueColor: isDark ? 'text-white' : 'text-slate-900',
              subtext: 'All completed',
              subtextColor: 'text-slate-500 dark:text-slate-400 font-medium',
              Icon: Wallet,
            },
            {
              key: 'publishedItems',
              label: 'Published Items',
              value: metrics.totalPublishedItems,
              valueColor: 'text-emerald-600 dark:text-emerald-400',
              subtext: 'Active on menu',
              subtextColor: 'text-slate-500 dark:text-slate-400 font-medium',
              Icon: BookOpen,
            },
            {
              key: 'totalOrders',
              label: 'Total Orders',
              value: metrics.totalOrders,
              valueColor: isDark ? 'text-white' : 'text-slate-900',
              subtext: 'Lifetime orders',
              subtextColor: 'text-slate-500 dark:text-slate-400 font-medium',
              Icon: ShoppingCart,
            },
            {
              key: 'todayOrders',
              label: "Today's Orders",
              value: metrics.todayOrders,
              valueColor: 'text-orange-600',
              subtext: 'Since 12:00 AM',
              subtextColor: 'text-slate-500 dark:text-slate-400 font-medium',
              Icon: Calendar,
            },
            {
              key: 'unpublishedItems',
              label: 'Unpublished Items',
              value: metrics.unpublishedItems,
              valueColor: 'text-slate-400',
              subtext: 'Draft / Offline',
              subtextColor: 'text-slate-500 dark:text-slate-400 font-medium',
              Icon: FileText,
            },
          ].map(
            ({
              key,
              label,
              value,
              valueColor,
              subtext,
              subtextIcon,
              subtextColor,
              Icon,
            }) => (
              <div
                key={key}
                className={`group p-4 sm:p-5 rounded-2xl border flex flex-col justify-between transition-all duration-300 cursor-default hover:-translate-y-1 ${
                  isDark
                    ? 'bg-[#111827] border-slate-800 hover:border-orange-500/60 hover:shadow-[0_12px_28px_-6px_rgba(234,88,12,0.22)]'
                    : 'bg-white border-slate-200/90 shadow-xs hover:border-orange-400/80 hover:shadow-[0_12px_28px_-6px_rgba(234,88,12,0.16)]'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/50 flex items-center justify-center text-orange-600 mb-3 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-orange-500 group-hover:text-white group-hover:border-orange-500 group-hover:shadow-md group-hover:shadow-orange-500/25">
                  <Icon className="w-4.5 h-4.5 transition-transform duration-300 group-hover:scale-110" />
                </div>
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {label}
                </span>
                <div className="my-1.5">
                  <span
                    className={`text-xl sm:text-2xl font-extrabold tracking-tight ${valueColor}`}
                  >
                    {value}
                  </span>
                </div>
                <span className={`text-[13px] ${subtextColor}`}>
                  {subtextIcon && <TrendingUp className="w-3.5 h-3.5" />} {subtext}
                </span>
              </div>
            )
          )}
        </div>

        {/* Live Customer Orders Table */}
        <div
          className={`rounded-2xl border overflow-hidden ${
            isDark
              ? 'bg-[#111827] border-slate-800'
              : 'bg-white border-slate-200/90 shadow-xs'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex items-center justify-between ${
              isDark
                ? 'border-slate-800 bg-[#0B0F19]/60'
                : 'border-slate-200/80 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/50 flex items-center justify-center text-orange-600">
                <ClipboardList className="w-4 h-4" />
              </div>
              <h3
                className={`text-sm sm:text-base font-extrabold tracking-tight ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                Live Customer Orders Table
              </h3>
            </div>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Auto-Refreshed
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead
                className={`border-b uppercase text-[13px] font-bold tracking-wider ${
                  isDark
                    ? 'bg-[#0B0F19] text-slate-400 border-slate-800'
                    : 'bg-slate-50/90 text-slate-500 border-slate-200/80'
                }`}
              >
                <tr>
                  <th className="px-5 py-3.5">Order No</th>
                  <th className="px-5 py-3.5">Table / Mode</th>
                  <th className="px-5 py-3.5">Customer Items</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Payment</th>
                  <th className="px-5 py-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  isDark ? 'divide-slate-800' : 'divide-slate-100'
                }`}
              >
                {livePendingOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-xs sm:text-sm text-slate-500"
                    >
                      No pending live orders right now.
                    </td>
                  </tr>
                ) : (
                  livePendingOrders.slice(0, 5).map((order) => {
                    const rawSt = String(order.orderStatus || 'pending').toLowerCase();
                    const stBadge =
                      rawSt === 'completed'
                        ? 'bg-[#16A34A] text-white'
                        : rawSt === 'preparing'
                        ? 'bg-[#1D63D0] text-white'
                        : rawSt === 'cancelled'
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#E57B00] text-white';
                    const payStatusLabel =
                      String(order.paymentStatus || 'pending').toLowerCase() === 'paid'
                        ? 'Paid'
                        : 'Pending';

                    return (
                      <tr
                        key={order.id}
                        className={
                          isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-5 py-3.5 font-mono font-extrabold text-orange-600 whitespace-nowrap">
                          {order.orderNumber}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              isDark ? 'text-slate-100' : 'text-slate-800'
                            }`}
                          >
                            {order.tableNumber || 'Customer QR'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="space-y-0.5 max-w-md">
                            {Array.isArray(order.items) && order.items.length > 0 ? (
                              order.items.map((it, idx) => (
                                <div
                                  key={idx}
                                  className={`text-sm truncate ${
                                    isDark ? 'text-slate-300' : 'text-slate-600'
                                  }`}
                                >
                                  {it.quantity || 1}x {it.name || it.title || 'Item'} (
                                  {it.portion || 'Standard'})
                                  {it.addons ? ` · ${it.addons}` : ''}
                                </div>
                              ))
                            ) : (
                              <span className="text-sm text-slate-400 italic">
                                Awaiting items
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-sm sm:text-base font-extrabold whitespace-nowrap">
                          {currency}
                          {Number(order.totalAmount || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`font-bold block text-xs ${
                              isDark ? 'text-slate-200' : 'text-slate-800'
                            }`}
                          >
                            {order.paymentMethod || 'Cash'}
                          </span>
                          <span
                            className={`text-[13px] font-semibold ${
                              payStatusLabel === 'Paid'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {payStatusLabel}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold capitalize ${stBadge}`}
                          >
                            {rawSt}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
