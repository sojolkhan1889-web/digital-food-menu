import React, { useMemo, useState } from 'react';
import RestaurantDashboardMobileTabletView from './RestaurantDashboardMobileTabletView';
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
  customerPayments = [],
  settlementDueCount = 0,
  onOpenVerifyPayment,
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
      {/* MOBILE & TABLET LAYOUT (< 1280px) — Approved HTML Template          */}
      {/* =================================================================== */}
      <div className="xl:hidden">
        <RestaurantDashboardMobileTabletView
          metrics={metrics}
          displayOrders={displayOrders}
          customerPayments={customerPayments}
          currency={currency}
          isDark={isDark}
          settlementDueCount={settlementDueCount}
          hasOrderManageAccess={hasOrderManageAccess}
          onOpenVerifyPayment={onOpenVerifyPayment}
          onNavigateTab={onNavigateTab}
        />
      </div>

      {/* =================================================================== */}
      {/* DESKTOP LAYOUT (>= 1280px) — Existing Dashboard Preserved Intact    */}
      {/* =================================================================== */}
      <div className="hidden xl:block space-y-6">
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