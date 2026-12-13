import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ShoppingBag,
  Search,
  User,
  Clock,
  ChevronDown,
  Eye,
  Info,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Receipt,
  ShieldCheck,
  Banknote,
  Wallet
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  buildOrderPaymentLookup,
  getProviderVisualMeta,
  markCashPaymentCollected
} from '../../data/customerPaymentService';
import CustomerPaymentReviewModal, { PaymentStatusPill } from './CustomerPaymentReviewModal';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' }
];

const getStatusPillClasses = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'preparing':
      return 'bg-[#1D63D0] hover:bg-[#1751B0] text-white border-[#1D63D0]';
    case 'completed':
      return 'bg-[#16A34A] hover:bg-[#15803D] text-white border-[#16A34A]';
    case 'cancelled':
      return 'bg-rose-600 hover:bg-rose-500 text-white border-rose-600';
    case 'confirmed':
      return 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600';
    default:
      return 'bg-[#E57B00] hover:bg-[#CC6D00] text-white border-[#E57B00]';
  }
};

export default function RestaurantOrderManagementView({
  orders = [],
  foods = [],
  currency = '৳',
  isDark = false,
  customerPayments = [],
  hasPaymentsAccess = false,
  restaurantId = '',
  actorName = 'Restaurant Staff',
  onUpdateOrderStatus,
  onPaymentUpdated
}) {
  const validOrders = useMemo(
    () => (orders || []).filter((o) => Array.isArray(o.items) && o.items.length > 0),
    [orders]
  );

  const orderPaymentLookup = useMemo(
    () => buildOrderPaymentLookup(customerPayments),
    [customerPayments]
  );

  const hasUserSelectedTabRef = useRef(false);
  const [statusFilter, setStatusFilter] = useState(() => {
    const hasPending = validOrders.some((o) => {
      const st = String(o.orderStatus || 'pending').toLowerCase();
      return st === 'pending' || st === 'confirmed';
    });
    return hasPending ? 'pending' : 'all';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [collectingPaymentId, setCollectingPaymentId] = useState(null);
  const pageSize = 6;

  // Map food titles (lowercase) -> food record & resolved image URL for crisp thumbnails + legacy price lookup
  const { foodImageMap, foodByTitleMap } = useMemo(() => {
    const imgMap = {};
    const byTitle = {};
    (foods || []).forEach((f) => {
      const key = String(f?.title || f?.name || '').trim().toLowerCase();
      if (key) {
        byTitle[key] = f;
        if (f?.image) {
          imgMap[key] = resolveMediaUrl(f.image);
        }
      }
    });
    return { foodImageMap: imgMap, foodByTitleMap: byTitle };
  }, [foods]);

  const getOrderItemImage = (it) => {
    if (it?.image) return resolveMediaUrl(it.image);
    const rawName = String(it?.name || it?.title || '').trim().toLowerCase();
    if (rawName && foodImageMap[rawName]) return foodImageMap[rawName];
    // Partial fallback match for slight title variations
    const matchedKey = Object.keys(foodImageMap).find(
      (k) => rawName && (rawName.includes(k) || k.includes(rawName))
    );
    return matchedKey ? foodImageMap[matchedKey] : '/Food.gif';
  };

  // Normalize portion & extra add-on breakdown for both structured orders and legacy string-formatted orders
  const getNormalizedItemBreakdown = (it) => {
    const qty = Math.max(1, Number(it?.quantity || 1));
    const lineTotal = Number(it?.price || 0);
    const rawTitle = String(it?.name || it?.title || '').trim().toLowerCase();
    const matchedFood =
      foodByTitleMap[rawTitle] ||
      Object.values(foodByTitleMap).find((f) => {
        const ft = String(f?.title || f?.name || '').trim().toLowerCase();
        return rawTitle && ft && (rawTitle.includes(ft) || ft.includes(rawTitle));
      }) ||
      null;

    // Lookup map of addon name (lowercase) -> unit price from restaurant menu catalog (for legacy orders)
    const catalogAddonPriceMap = {};
    const registerAddons = (arr) => {
      (arr || []).forEach((a) => {
        const ak = String(a?.name || '').trim().toLowerCase();
        if (ak && a?.price !== undefined) {
          catalogAddonPriceMap[ak] = Number(a.price || 0);
        }
      });
    };
    if (matchedFood?.customizable) {
      registerAddons(matchedFood.customizable.addons);
      registerAddons(matchedFood.customizable.addonsConfig?.addons);
      (matchedFood.customizable.portions || []).forEach((p) => {
        registerAddons(p?.addonsConfig?.addons);
      });
    }

    // Resolve add-ons list
    let addons = [];
    if (Array.isArray(it?.addonsList) && it.addonsList.length > 0) {
      addons = it.addonsList.map((a) => {
        const aQty = Math.max(1, Number(a?.quantity || 1)) * qty;
        const unit = Number(a?.unitPrice ?? a?.price ?? 0);
        const total = a?.totalPrice !== undefined ? Number(a.totalPrice) * qty : unit * aQty;
        return {
          name: a?.name || 'Add-on',
          quantity: aQty,
          totalPrice: total
        };
      });
    } else if (typeof it?.addons === 'string' && it.addons.trim()) {
      addons = it.addons
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const m = part.match(/^(.*?)\s*\(x(\d+)\)\s*$/i);
          const name = (m ? m[1] : part).trim();
          const baseQty = m ? Math.max(1, Number(m[2])) : 1;
          const aQty = baseQty * qty;
          const unitPrice = catalogAddonPriceMap[name.toLowerCase()];
          return {
            name,
            quantity: aQty,
            totalPrice: unitPrice !== undefined ? unitPrice * aQty : null
          };
        });
    }

    const allAddonsPriced = addons.every((a) => a.totalPrice !== null && !Number.isNaN(a.totalPrice));
    const addonsSum = allAddonsPriced
      ? addons.reduce((sum, a) => sum + Number(a.totalPrice || 0), 0)
      : 0;

    // Resolve portions list
    let portions = [];
    if (Array.isArray(it?.portionsList) && it.portionsList.length > 0) {
      portions = it.portionsList.map((p) => {
        const pQty = Math.max(1, Number(p?.quantity || 1)) * qty;
        const unit = Number(p?.unitPrice || 0);
        const total = p?.totalPrice !== undefined ? Number(p.totalPrice) * qty : unit * pQty;
        return {
          name: p?.name || 'Standard Portion',
          quantity: pQty,
          totalPrice: total
        };
      });
    } else {
      const rawPortionStr = String(it?.portion || 'Standard Portion').trim();
      const parts = rawPortionStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedParts = (parts.length > 0 ? parts : ['Standard Portion']).map((part) => {
        const m = part.match(/^(.*?)\s*\(x(\d+)\)\s*$/i);
        const name = (m ? m[1] : part).trim() || 'Standard Portion';
        const baseQty = m ? Math.max(1, Number(m[2])) : 1;
        return { name, quantity: baseQty * qty };
      });

      if (parsedParts.length === 1 && (addons.length === 0 || allAddonsPriced)) {
        portions = [{
          ...parsedParts[0],
          totalPrice: Math.max(0, lineTotal - addonsSum)
        }];
      } else {
        const catalogPortions = matchedFood?.customizable?.portions || [];
        portions = parsedParts.map((pp) => {
          const matchedP = catalogPortions.find(
            (cp) => String(cp?.name || '').trim().toLowerCase() === pp.name.toLowerCase()
          );
          if (matchedP) {
            const pPrice = matchedP.price !== undefined
              ? Number(matchedP.price)
              : Number(matchedFood?.price || 0) + Number(matchedP.extra || 0);
            return { ...pp, totalPrice: pPrice * pp.quantity };
          }
          if (parsedParts.length === 1 && matchedFood?.price !== undefined) {
            return { ...pp, totalPrice: Number(matchedFood.price) * pp.quantity };
          }
          return { ...pp, totalPrice: null };
        });
      }
    }

    return { qty, lineTotal, portions, addons };
  };

  // Reusable Food Item sub-card (matches structured timeline design with SIZE / PORTION & EXTRA ADD-ONS)
  const renderFoodItemSubCard = (it, idx) => {
    const { qty, lineTotal, portions, addons } = getNormalizedItemBreakdown(it);
    const dotRingClass = isDark ? 'ring-slate-900' : 'ring-white';

    return (
      <div
        key={idx}
        className={`rounded-xl border p-3.5 transition-colors ${
          isDark
            ? 'bg-slate-900/50 border-slate-800'
            : 'bg-white border-slate-200/90'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <img
            src={getOrderItemImage(it)}
            alt={it.name || it.title || 'Food item'}
            loading="lazy"
            onError={(e) => { e.currentTarget.src = '/Food.gif'; }}
            className={`w-14 h-14 rounded-xl object-cover border shrink-0 shadow-2xs ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200/80'
            }`}
          />

          <div className="flex-1 min-w-0">
            {/* Title + Qty Badge + Item Total Price */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className={`font-extrabold text-[15px] leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {it.name || it.title || 'Item'}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-extrabold whitespace-nowrap ${
                    isDark
                      ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                      : 'bg-[#FFF7ED] border-[#FDBA74]/80 text-[#EA580C]'
                  }`}
                >
                  Qty {qty}
                </span>
              </div>
              <span className={`font-mono font-extrabold text-[15px] shrink-0 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {currency}{lineTotal.toFixed(2)}
              </span>
            </div>

            {/* Orange Dotted Timeline Breakdown */}
            <div className="mt-2.5 relative pl-4">
              <span
                aria-hidden="true"
                className="absolute left-[4px] top-1.5 bottom-2 border-l-2 border-dotted border-orange-400/90"
              />

              {/* SIZE / PORTION */}
              <div className={`text-[10px] font-extrabold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                SIZE / PORTION
              </div>
              {portions.map((p, pIdx) => (
                <div key={pIdx} className="relative flex items-center justify-between gap-2 py-0.5">
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full bg-[#F97316] absolute -left-[16px] top-1/2 -translate-y-1/2 ring-2 ${dotRingClass}`}
                  />
                  <span className={`text-[13px] font-semibold truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    {p.name}{p.quantity > 1 ? ` ×${p.quantity}` : ''}
                  </span>
                  {p.totalPrice !== null && (
                    <span className={`font-mono font-bold text-[13px] shrink-0 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {currency}{Number(p.totalPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              ))}

              {/* EXTRA ADD-ONS */}
              {addons.length > 0 && (
                <>
                  <div className={`text-[10px] font-extrabold uppercase tracking-wider mt-2 mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    EXTRA ADD-ONS
                  </div>
                  {addons.map((addon, aIdx) => (
                    <div key={aIdx} className="relative flex items-center justify-between gap-2 py-0.5">
                      <span
                        aria-hidden="true"
                        className={`w-2.5 h-2.5 rounded-full bg-[#F97316] absolute -left-[16px] top-1/2 -translate-y-1/2 ring-2 ${dotRingClass}`}
                      />
                      <span className={`text-[13px] font-semibold truncate ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        {addon.name}{' '}
                        <span className={`font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          ×{addon.quantity}
                        </span>
                      </span>
                      {addon.totalPrice !== null && (
                        <span className={`font-mono font-bold text-[13px] shrink-0 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          +{currency}{Number(addon.totalPrice).toFixed(2)}
                        </span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Live counts per status tab
  const statusCounts = useMemo(() => {
    const counts = { all: validOrders.length, pending: 0, preparing: 0, completed: 0, cancelled: 0 };
    validOrders.forEach((o) => {
      const st = String(o.orderStatus || 'pending').toLowerCase();
      if (st === 'pending' || st === 'confirmed') counts.pending += 1;
      else if (st === 'preparing') counts.preparing += 1;
      else if (st === 'completed') counts.completed += 1;
      else if (st === 'cancelled') counts.cancelled += 1;
    });
    return counts;
  }, [validOrders]);

  // Auto-select Pending when pending orders exist, otherwise All (until user manually chooses a tab)
  useEffect(() => {
    if (hasUserSelectedTabRef.current) return;
    setStatusFilter(statusCounts.pending > 0 ? 'pending' : 'all');
  }, [statusCounts.pending, validOrders.length]);

  // Filter by status tab & search query (Order ID, Table/QR, Customer, or Item Name)
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return validOrders.filter((o) => {
      const st = String(o.orderStatus || 'pending').toLowerCase();
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending') {
          if (st !== 'pending' && st !== 'confirmed') return false;
        } else if (st !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const matchOrderId = String(o.orderNumber || '').toLowerCase().includes(q);
        const matchTable = String(o.tableNumber || '').toLowerCase().includes(q);
        const matchCustomer = String(o.customerName || '').toLowerCase().includes(q);
        const matchItem = Array.isArray(o.items)
          ? o.items.some((it) =>
              String(it.name || it.title || '').toLowerCase().includes(q)
            )
          : false;
        if (!matchOrderId && !matchTable && !matchCustomer && !matchItem) return false;
      }
      return true;
    });
  }, [validOrders, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleStatusChange = (orderId, newStatus) => {
    if (onUpdateOrderStatus) {
      onUpdateOrderStatus(orderId, newStatus);
    }
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, orderStatus: newStatus } : prev));
    }
  };

  const cardSurface = isDark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900';

  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex items-center gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-center text-orange-600 shrink-0 shadow-xs">
          <ShoppingBag className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
            Order Management
          </h2>
          <p className={`text-xs sm:text-sm ${subtleText}`}>
            Track, fulfill, and monitor customer table orders
          </p>
        </div>
      </div>

      {/* Status Tabs & Search Bar */}
      <div className={`rounded-2xl border p-3 sm:p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.key;
            const count = statusCounts[tab.key] ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  hasUserSelectedTabRef.current = true;
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#EA580C] text-white shadow-xs'
                    : isDark
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${subtleText}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search order ID, table, item name..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-orange-500/30 ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                : 'bg-slate-50/70 border-slate-200 text-slate-900 placeholder:text-slate-400'
            }`}
          />
        </div>
      </div>

      {/* 2-Column Order Cards Grid */}
      {paginatedOrders.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center shadow-xs ${cardSurface}`}>
          <ShoppingBag className={`w-11 h-11 mx-auto mb-3 opacity-40 ${subtleText}`} />
          <p className="font-extrabold text-base sm:text-lg">No orders match the selected filter.</p>
          <p className={`text-sm sm:text-[15px] mt-1.5 ${subtleText}`}>
            New customer table orders will appear here automatically in real time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {paginatedOrders.map((ord) => {
            const st = String(ord.orderStatus || 'pending').toLowerCase();
            const selectVal = st === 'confirmed' ? 'pending' : st;

            return (
              <div
                key={ord.id}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs transition-all hover:shadow-md ${cardSurface}`}
              >
                {/* Card Top Header */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono font-extrabold text-[#EA580C] text-base tracking-tight">
                      {ord.orderNumber}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${subtleText}`}>
                      <User className="w-4 h-4" />
                      <span>{ord.tableNumber || 'Customer QR'}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${subtleText}`}>
                      <Clock className="w-4 h-4" />
                      <span>{ord.displayTime || 'Recent'}</span>
                    </span>
                  </div>

                  {/* Status Pill Dropdown */}
                  <div className="relative inline-block shrink-0">
                    <select
                      value={selectVal}
                      onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                      className={`appearance-none pl-3.5 pr-7 py-1.5 rounded-lg border text-xs font-bold focus:outline-none cursor-pointer transition-colors ${getStatusPillClasses(selectVal)}`}
                    >
                      <option value="pending" className="bg-white text-slate-900">Pending</option>
                      <option value="preparing" className="bg-white text-slate-900">Preparing</option>
                      <option value="completed" className="bg-white text-slate-900">Completed</option>
                      <option value="cancelled" className="bg-white text-slate-900">Cancelled</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-white absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Structured Food Item Sub-Cards */}
                <div className="space-y-3 min-h-[52px]">
                  {Array.isArray(ord.items) && ord.items.length > 0 ? (
                    ord.items.map((it, idx) => renderFoodItemSubCard(it, idx))
                  ) : (
                    <div className={`text-sm italic py-1 ${subtleText}`}>
                      QR session active — awaiting food item selection
                    </div>
                  )}
                </div>

                {/* Total Amount */}
                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                  <span className="text-xs sm:text-sm font-extrabold">Total Amount:</span>
                  <span className="text-[#EA580C] font-mono font-extrabold text-base">
                    {currency}{Number(ord.totalAmount || 0).toFixed(2)}
                  </span>
                </div>

                {/* Warm-Tinted Customer Payment Information Strips (1st Payment, 2nd Payment, etc.) */}
                {(() => {
                  const ordPayments = orderPaymentLookup.getAllForOrder(ord);
                  if (!ordPayments || ordPayments.length === 0) return null;

                  return (
                    <div className="space-y-2">
                      {ordPayments.map((ordPay, payIdx) => {
                        const provMeta = getProviderVisualMeta(ordPay.provider_name_snapshot);
                        const isOnlinePending = ordPay.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
                        const isCashAwaiting = ordPay.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
                        const isCash = ordPay.payment_type === PAYMENT_TYPES.CASH;
                        const payAmt = Number(ordPay.verified_amount ?? ordPay.expected_amount ?? 0);

                        return (
                          <div
                            key={ordPay.id}
                            className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 ${
                              isDark
                                ? 'bg-[#35261E]/60 border-orange-500/30'
                                : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs">
                                {isCash ? (
                                  <Banknote className="w-5 h-5 text-emerald-600" />
                                ) : ordPay.provider_logo_snapshot ? (
                                  <img
                                    src={resolveMediaUrl(ordPay.provider_logo_snapshot)}
                                    alt={ordPay.provider_name_snapshot}
                                    className="w-7 h-7 rounded-md object-contain"
                                  />
                                ) : provMeta.logoDataUri ? (
                                  <img src={provMeta.logoDataUri} alt="" className="w-7 h-7 rounded-md" />
                                ) : (
                                  <span
                                    className="w-7 h-7 rounded-md text-[10px] font-extrabold text-white flex items-center justify-center"
                                    style={{ backgroundColor: provMeta.color }}
                                  >
                                    {provMeta.initials}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {ordPayments.length > 1 && (
                                    <span className="px-1.5 py-0.5 rounded bg-orange-600/15 text-[#EA580C] dark:text-orange-300 font-mono text-[10px] font-extrabold">
                                      Payment #{payIdx + 1} · {currency}{payAmt.toFixed(2)}
                                    </span>
                                  )}
                                  <span className={`text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                                    {isCash ? 'Cash Payment' : 'Online Payment'}
                                  </span>
                                </div>
                                <div className="text-xs font-extrabold truncate" style={{ color: provMeta.color }}>
                                  {ordPay.provider_name_snapshot}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap ml-auto">
                              <PaymentStatusPill status={ordPay.payment_status} />

                              {isOnlinePending ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPayment(ordPay)}
                                  className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>Verify Payment</span>
                                </button>
                              ) : isCashAwaiting ? (
                                <button
                                  type="button"
                                  disabled={collectingPaymentId === ordPay.id}
                                  onClick={async () => {
                                    setCollectingPaymentId(ordPay.id);
                                    try {
                                      await markCashPaymentCollected({
                                        paymentId: ordPay.id,
                                        restaurantId: restaurantId || ordPay.restaurant_id,
                                        collectedBy: actorName
                                      });
                                      onPaymentUpdated && onPaymentUpdated();
                                    } catch (err) {
                                      console.error(err);
                                      setSelectedPayment(ordPay);
                                    } finally {
                                      setCollectingPaymentId(null);
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{collectingPaymentId === ordPay.id ? 'Collecting...' : 'Mark as Collected'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPayment(ordPay)}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                    isDark
                                      ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  <Wallet className="w-3.5 h-3.5 text-[#EA580C]" />
                                  <span>Payment Details</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Card Footer: View Details + Workflow Hint */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(ord)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      isDark
                        ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>

                  {selectVal === 'completed' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Order completed &amp; fulfilled</span>
                    </span>
                  ) : selectVal === 'cancelled' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-rose-500">
                      <XCircle className="w-4 h-4" />
                      <span>Order cancelled</span>
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1.5 text-xs sm:text-[13px] italic ${subtleText}`}>
                      <Info className="w-4 h-4" />
                      <span>Update status to continue workflow</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs ${subtleText}`}>
        <div>
          Showing{' '}
          <strong>
            {filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredOrders.length)}
          </strong>{' '}
          of <strong>{filteredOrders.length}</strong> orders
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className={`p-1.5 rounded-lg border disabled:opacity-40 cursor-pointer ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {Array.from({ length: totalPages }).map((_, idx) => {
            const pNum = idx + 1;
            const active = pNum === currentPage;
            return (
              <button
                key={pNum}
                type="button"
                onClick={() => setPage(pNum)}
                className={`w-7 h-7 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#EA580C] text-white'
                    : isDark
                    ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pNum}
              </button>
            );
          })}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className={`p-1.5 rounded-lg border disabled:opacity-40 cursor-pointer ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${cardSurface}`}
          >
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-[#EA580C]" />
                <div>
                  <h3 className="font-extrabold text-base font-mono">{selectedOrder.orderNumber}</h3>
                  <p className={`text-xs ${subtleText}`}>
                    {selectedOrder.tableNumber || 'Customer QR'} · {selectedOrder.displayTime || 'Recent'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className={subtleText}>Workflow Status</span>
                <select
                  value={String(selectedOrder.orderStatus || 'pending').toLowerCase() === 'confirmed' ? 'pending' : String(selectedOrder.orderStatus || 'pending').toLowerCase()}
                  onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${getStatusPillClasses(selectedOrder.orderStatus)}`}
                >
                  <option value="pending" className="bg-white text-slate-900">Pending</option>
                  <option value="preparing" className="bg-white text-slate-900">Preparing</option>
                  <option value="completed" className="bg-white text-slate-900">Completed</option>
                  <option value="cancelled" className="bg-white text-slate-900">Cancelled</option>
                </select>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                  Ordered Dishes ({selectedOrder.items?.length || 0})
                </div>
                {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((it, idx) => renderFoodItemSubCard(it, idx))
                ) : (
                  <div className={`text-xs italic ${subtleText}`}>No food items recorded yet.</div>
                )}
              </div>

              <div className="space-y-1.5 pt-1 text-xs sm:text-sm">
                <div className="flex justify-between">
                  <span className={subtleText}>Subtotal</span>
                  <span className="font-mono font-semibold">{currency}{Number(selectedOrder.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={subtleText}>VAT</span>
                  <span className="font-mono font-semibold">{currency}{Number(selectedOrder.vat || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={subtleText}>Service Fee</span>
                  <span className="font-mono font-semibold">{currency}{Number(selectedOrder.serviceFee || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-extrabold text-sm sm:text-base">
                  <span>Total Amount</span>
                  <span className="font-mono text-[#EA580C]">{currency}{Number(selectedOrder.totalAmount || 0).toFixed(2)}</span>
                </div>
              </div>

              {(() => {
                const detailPays = orderPaymentLookup.getAllForOrder(selectedOrder);
                if (!detailPays || detailPays.length === 0) return null;
                return (
                  <div className="space-y-2">
                    {detailPays.map((detailPay, idx) => (
                      <div
                        key={detailPay.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isDark
                            ? 'bg-[#35261E]/60 border-orange-500/30'
                            : 'bg-[#FFF6E9] border-[#FFDBB0]'
                        }`}
                      >
                        <div>
                          <div className={`text-[11px] font-semibold ${subtleText}`}>
                            {detailPays.length > 1 ? `Payment #${idx + 1} · ` : 'Payment · '}
                            {detailPay.provider_name_snapshot} ·{' '}
                            <span className="font-mono font-bold text-[#EA580C]">
                              {currency}{Number(detailPay.expected_amount || 0).toFixed(2)}
                            </span>
                          </div>
                          <div className="mt-1">
                            <PaymentStatusPill status={detailPay.payment_status} />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(null);
                            setSelectedPayment(detailPay);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#D44E06] text-white text-xs font-bold cursor-pointer"
                        >
                          {detailPay.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION
                            ? 'Verify Payment'
                            : 'Payment Details'}
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className={`px-5 py-3.5 border-t flex justify-end ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verify Payment / Payment Details Modal */}
      <CustomerPaymentReviewModal
        payment={selectedPayment}
        isDark={isDark}
        currency={currency}
        restaurantId={restaurantId}
        actorName={actorName}
        onClose={() => setSelectedPayment(null)}
        onSuccess={() => {
          onPaymentUpdated && onPaymentUpdated();
        }}
      />
    </div>
  );
}
