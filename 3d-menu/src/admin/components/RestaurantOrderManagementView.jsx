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
  Wallet,
  RefreshCw,
  SlidersHorizontal,
  ArrowRight,
  Check,
  Maximize2,
  ArrowUpRight
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  buildOrderPaymentLookup,
  getProviderVisualMeta,
  resolveLiveProviderLogo,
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

const getOrderCardBorderClasses = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'completed':
      return 'border-2 border-emerald-500/85 dark:border-emerald-500/75';
    case 'preparing':
      return 'border-2 border-[#1D63D0] order-border-blink-preparing';
    case 'cancelled':
      return 'border-2 border-rose-500/85 dark:border-rose-500/75';
    default:
      return 'border-2 border-[#E57B00] order-border-blink-pending';
  }
};

/**
 * Fixed-height scrollable food items box with subtle bottom fade and
 * floating "N more item(s)" indicator when content overflows.
 */
function ScrollableOrderItemsBox({ items = [], renderItem, isDark = false, onViewAll }) {
  const scrollRef = useRef(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const canScroll = el.scrollHeight > el.clientHeight + 8;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 10;
    setHasMoreBelow(canScroll && !atBottom);
  };

  useEffect(() => {
    const id = setTimeout(checkScroll, 30);
    return () => clearTimeout(id);
  }, [items?.length]);

  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';
  const highContrastText = isDark ? 'text-white' : 'text-black';
  const moreCount = Math.max(1, (items?.length || 1) - 1);

  return (
    <div className="space-y-2">
      {/* Sub-header row: Order items (N) + View all */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className={`text-sm sm:text-[15px] font-extrabold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
          Order items ({items?.length || 0})
        </span>
        {Array.isArray(items) && items.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-[#EA580C] hover:text-[#C2410C] cursor-pointer transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>View all</span>
          </button>
        )}
      </div>

      {/* Fixed-height Scrollable Container */}
      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="h-[260px] overflow-y-auto order-items-scroll pr-1.5 space-y-2.5"
        >
          {Array.isArray(items) && items.length > 0 ? (
            items.map((it, idx) => renderItem(it, idx))
          ) : (
            <div className={`text-sm italic py-4 ${subtleText}`}>
              QR session active — awaiting food item selection
            </div>
          )}
        </div>

        {/* Bottom fade & Floating "more item" indicator */}
        {hasMoreBelow && (
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 flex items-end justify-center pb-1.5 bg-gradient-to-t ${
              isDark
                ? 'from-[#111827] via-[#111827]/80 to-transparent'
                : 'from-white via-white/85 to-transparent'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                scrollRef.current?.scrollBy({ top: 140, behavior: 'smooth' });
              }}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold shadow-sm cursor-pointer transition-transform hover:scale-[1.02] ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-orange-300 hover:bg-slate-700'
                  : 'bg-white border-slate-200 text-[#EA580C] hover:bg-orange-50'
              }`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>
                {moreCount} more item{moreCount > 1 ? 's' : ''}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RestaurantOrderManagementView({
  orders = [],
  foods = [],
  currency = '৳',
  isDark = false,
  customerPayments = [],
  configuredProviders = [],
  paymentCapabilities = null,
  hasPaymentsAccess = false,
  restaurantId = '',
  actorName = 'Restaurant Staff',
  initialPaymentToVerify = null,
  onConsumedInitialPayment,
  onUpdateOrderStatus,
  onPaymentUpdated,
  onRefreshOrders
}) {
  const availablePaymentMethods = useMemo(() => {
    const names = [];
    for (const cat of paymentCapabilities?.authorizedCategories || []) {
      if (cat?.name) names.push(cat.name);
      for (const ch of cat?.authorizedProviders || []) {
        if (ch?.name) names.push(ch.name);
      }
    }
    for (const prov of configuredProviders || []) {
      if (prov?.provider_name) names.push(prov.provider_name);
    }
    return Array.from(new Set(names));
  }, [paymentCapabilities, configuredProviders]);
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
  const [selectedOrderPayments, setSelectedOrderPayments] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);

  useEffect(() => {
    if (initialPaymentToVerify) {
      setSelectedPayment(initialPaymentToVerify);
      if (typeof onConsumedInitialPayment === 'function') {
        onConsumedInitialPayment();
      }
    }
  }, [initialPaymentToVerify, onConsumedInitialPayment]);
  const [collectingPaymentId, setCollectingPaymentId] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [paymentFilter, setPaymentFilter] = useState('all'); // 'all' | 'pending_verification' | 'awaiting_collection' | 'verified' | 'unpaid'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'oldest' | 'highest' | 'lowest'
  const pageSize = 6;

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        onRefreshOrders ? onRefreshOrders() : Promise.resolve(),
        onPaymentUpdated ? onPaymentUpdated() : Promise.resolve(),
        new Promise((resolve) => setTimeout(resolve, 400))
      ]);
    } catch (err) {
      console.error('Order Management refresh error:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const activeFilterCount = (paymentFilter !== 'all' ? 1 : 0) + (sortBy !== 'newest' ? 1 : 0);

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

  // Reusable Food Item sub-card (matches structured timeline design with SIZE / PORTION & EXTRA ADD-ONS + bumped readable typography)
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
                <span className={`font-extrabold text-[15px] sm:text-base leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {it.name || it.title || 'Item'}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-xs sm:text-[13px] font-extrabold whitespace-nowrap ${
                    isDark
                      ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                      : 'bg-[#FFF7ED] border-[#FDBA74]/80 text-[#EA580C]'
                  }`}
                >
                  Qty {qty}
                </span>
              </div>
              <span className={`font-mono font-extrabold text-base sm:text-[17px] shrink-0 ${isDark ? 'text-white' : 'text-slate-900'}`}>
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
              <div className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-wider mb-1 ${highContrastText}`}>
                SIZE / PORTION
              </div>
              {portions.map((p, pIdx) => (
                <div key={pIdx} className="relative flex items-center justify-between gap-2 py-0.5">
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full bg-[#F97316] absolute -left-[16px] top-1/2 -translate-y-1/2 ring-2 ${dotRingClass}`}
                  />
                  <span className={`text-sm sm:text-[15px] font-semibold truncate ${highContrastText}`}>
                    {p.name}{p.quantity > 1 ? ` ×${p.quantity}` : ''}
                  </span>
                  {p.totalPrice !== null && (
                    <span className={`font-mono font-bold text-sm sm:text-[15px] shrink-0 ${highContrastText}`}>
                      {currency}{Number(p.totalPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              ))}

              {/* EXTRA ADD-ONS */}
              {addons.length > 0 && (
                <>
                  <div className={`text-[11px] sm:text-xs font-extrabold uppercase tracking-wider mt-2 mb-1 ${highContrastText}`}>
                    EXTRA ADD-ONS
                  </div>
                  {addons.map((addon, aIdx) => (
                    <div key={aIdx} className="relative flex items-center justify-between gap-2 py-0.5">
                      <span
                        aria-hidden="true"
                        className={`w-2.5 h-2.5 rounded-full bg-[#F97316] absolute -left-[16px] top-1/2 -translate-y-1/2 ring-2 ${dotRingClass}`}
                      />
                      <span className={`text-sm sm:text-[15px] font-semibold truncate ${highContrastText}`}>
                        {addon.name}{' '}
                        <span className={`font-mono ${highContrastText}`}>
                          ×{addon.quantity}
                        </span>
                      </span>
                      {addon.totalPrice !== null && (
                        <span className={`font-mono font-bold text-sm sm:text-[15px] shrink-0 ${highContrastText}`}>
                          +{currency}{Number(addon.totalPrice).toFixed(2)}
                        </span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Individual Item Total Summary Bar */}
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
              <span className={`text-xs sm:text-[13px] font-bold ${highContrastText}`}>
                Item Total
              </span>
              <span className="font-mono font-extrabold text-[15px] sm:text-base text-[#EA580C]">
                {currency}{lineTotal.toFixed(2)}
              </span>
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

  // Filter by status tab, search query, payment status & sort order
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = validOrders.filter((o) => {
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
      if (paymentFilter !== 'all') {
        const ordPays = orderPaymentLookup.getAllForOrder(o) || [];
        if (paymentFilter === 'unpaid') {
          if (ordPays.length > 0) return false;
        } else if (paymentFilter === 'verified') {
          const hasSettled = ordPays.some(
            (p) =>
              p.payment_status === PAYMENT_STATUS.VERIFIED ||
              p.payment_status === PAYMENT_STATUS.COLLECTED
          );
          if (!hasSettled) return false;
        } else if (paymentFilter === 'pending_verification') {
          if (!ordPays.some((p) => p.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION)) {
            return false;
          }
        } else if (paymentFilter === 'awaiting_collection') {
          if (!ordPays.some((p) => p.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION)) {
            return false;
          }
        }
      }
      return true;
    });

    if (sortBy === 'oldest') {
      return [...list].reverse();
    }
    if (sortBy === 'highest') {
      return [...list].sort((a, b) => Number(b.totalAmount || 0) - Number(a.totalAmount || 0));
    }
    if (sortBy === 'lowest') {
      return [...list].sort((a, b) => Number(a.totalAmount || 0) - Number(b.totalAmount || 0));
    }
    return list;
  }, [validOrders, statusFilter, searchQuery, paymentFilter, sortBy, orderPaymentLookup]);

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
  const highContrastText = isDark ? 'text-white' : 'text-black';

  const renderFilterPanel = () => {
    if (!isFilterOpen) return null;
    return (
      <div className={`rounded-2xl border p-4 shadow-xs space-y-3 ${cardSurface}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#EA580C]">
            Filter &amp; Sort Orders
          </span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setPaymentFilter('all');
                setSortBy('newest');
                setPage(1);
              }}
              className="text-xs sm:text-sm font-bold text-[#EA580C] hover:underline cursor-pointer"
            >
              Reset all
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className={`text-xs font-bold uppercase tracking-wider ${subtleText}`}>
            Payment Status
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'all', label: 'All' },
              { key: 'pending_verification', label: 'Pending Verify' },
              { key: 'awaiting_collection', label: 'Awaiting Cash' },
              { key: 'verified', label: 'Verified / Collected' },
              { key: 'unpaid', label: 'No Payment Yet' }
            ].map((opt) => {
              const active = paymentFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setPaymentFilter(opt.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EA580C] border-[#EA580C] text-white'
                      : isDark
                      ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className={`text-xs font-bold uppercase tracking-wider ${subtleText}`}>
            Sort By
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'newest', label: 'Newest First' },
              { key: 'oldest', label: 'Oldest First' },
              { key: 'highest', label: 'Highest Amount' },
              { key: 'lowest', label: 'Lowest Amount' }
            ].map((opt) => {
              const active = sortBy === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSortBy(opt.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EA580C] border-[#EA580C] text-white'
                      : isDark
                      ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderProviderLogoBox = (ordPay, boxSizeClass = 'w-9 h-9', imgSizeClass = 'w-6 h-6') => {
    const provMeta = getProviderVisualMeta(ordPay?.provider_name_snapshot);
    const isCash = ordPay?.payment_type === PAYMENT_TYPES.CASH;
    const liveLogo = resolveLiveProviderLogo(ordPay, configuredProviders);

    return (
      <div
        className={`${boxSizeClass} rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs`}
      >
        {isCash ? (
          <Banknote className="w-4 h-4 text-emerald-600" />
        ) : liveLogo ? (
          <img
            src={resolveMediaUrl(liveLogo)}
            alt={ordPay.provider_name_snapshot || 'Provider'}
            className={`${imgSizeClass} rounded-md object-contain`}
          />
        ) : provMeta.logoDataUri ? (
          <img src={provMeta.logoDataUri} alt="" className={`${imgSizeClass} rounded-md`} />
        ) : (
          <span
            className={`${imgSizeClass} rounded-md text-[10px] font-extrabold text-white flex items-center justify-center`}
            style={{ backgroundColor: provMeta.color }}
          >
            {provMeta.initials}
          </span>
        )}
      </div>
    );
  };

  // Fixed-height compact payment strip supporting 0, 1, or 2+ payments on equal-height order cards
  const renderCompactPaymentStrip = (ord, ordPayments) => {
    if (!ordPayments || ordPayments.length === 0) {
      const ordPayMethod = String(ord?.paymentMethod || ord?.payment_method || '').trim();
      const ordPayStatus = String(ord?.paymentStatus || ord?.payment_status || '').toLowerCase();
      if (ordPayMethod && ordPayMethod.toLowerCase() !== 'unpaid') {
        return (
          <div
            className={`w-full min-h-[62px] px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
              isDark
                ? 'bg-[#35261E]/50 border-orange-500/25 text-slate-200'
                : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0] text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Wallet className="w-[18px] h-[18px] shrink-0 text-[#EA580C]" />
              <div className="min-w-0">
                <div className="text-[13px] sm:text-sm font-extrabold truncate">{ordPayMethod}</div>
                <div className="text-[11px] font-medium opacity-75">
                  Syncing payment record...
                </div>
              </div>
            </div>
            {ordPayStatus && <PaymentStatusPill status={ordPayStatus} />}
          </div>
        );
      }
      return (
        <div
          className={`w-full min-h-[62px] px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 ${
            isDark
              ? 'bg-slate-900/60 border-slate-800 text-slate-400'
              : 'bg-slate-50/90 border-slate-200/80 text-slate-500'
          }`}
        >
          <Wallet className="w-[18px] h-[18px] shrink-0 opacity-70" />
          <span className="text-[13px] sm:text-sm font-semibold">No payment details</span>
        </div>
      );
    }

    if (ordPayments.length === 1) {
      const ordPay = ordPayments[0];
      const displayLabel = ordPay.actual_payment_method || ordPay.provider_name_snapshot;
      const categoryLabel =
        ordPay.payment_category_name_snapshot ||
        (ordPay.payment_type === PAYMENT_TYPES.CASH ? 'Cash Payment' : 'Online Payment');
      const prefDiffers =
        ordPay.actual_payment_method &&
        ordPay.preferred_payment_method &&
        ordPay.actual_payment_method.toLowerCase() !== ordPay.preferred_payment_method.toLowerCase();
      const provMeta = getProviderVisualMeta(displayLabel);
      const isOnlinePending = ordPay.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
      const isCashAwaiting = ordPay.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
      const payAmt = Number(ordPay.verified_amount ?? ordPay.expected_amount ?? 0);

      return (
        <div
          className={`w-full min-h-[62px] px-3 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
            isDark
              ? 'bg-[#35261E]/60 border-orange-500/30'
              : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {renderProviderLogoBox(ordPay, 'w-9 h-9', 'w-6 h-6')}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[13px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {categoryLabel}
                </span>
                <span className="font-mono font-extrabold text-[13px] text-[#EA580C]">
                  · {currency}{payAmt.toFixed(2)}
                </span>
              </div>
              <div className="text-[13px] sm:text-sm font-extrabold truncate" style={{ color: provMeta.color }}>
                {displayLabel}
                {prefDiffers && (
                  <span className={`ml-1.5 text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    (Pref: {ordPay.preferred_payment_method})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            <PaymentStatusPill status={ordPay.payment_status} />

            {isOnlinePending || isCashAwaiting ? (
              <button
                type="button"
                onClick={() => setSelectedPayment(ordPay)}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 text-white text-[13px] sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Verify</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedPayment(ordPay)}
                className={`px-3 py-1.5 rounded-lg border text-[13px] sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Wallet className="w-4 h-4 text-[#EA580C]" />
                <span>Payment Details</span>
                <ChevronRight className="w-3.5 h-3.5 opacity-70" />
              </button>
            )}
          </div>
        </div>
      );
    }

    // 2+ Payments Compact Summary Strip (matches Reference Image 1)
    const anyOnlinePending = ordPayments.some(
      (p) => p.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION
    );
    const anyCashAwaiting = ordPayments.some(
      (p) => p.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION
    );
    const anyRejected = ordPayments.some((p) => p.payment_status === PAYMENT_STATUS.REJECTED);
    const allSettled = ordPayments.every(
      (p) =>
        p.payment_status === PAYMENT_STATUS.VERIFIED ||
        p.payment_status === PAYMENT_STATUS.COLLECTED
    );
    const providerSummaryNames = ordPayments
      .map((p) => p.provider_name_snapshot)
      .filter(Boolean)
      .join(' + ');

    return (
      <div
        className={`w-full min-h-[62px] px-3 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
          isDark
            ? 'bg-[#35261E]/60 border-orange-500/30'
            : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            {ordPayments.slice(0, 3).map((p) => (
              <React.Fragment key={p.id}>
                {renderProviderLogoBox(p, 'w-8 h-8', 'w-5 h-5')}
              </React.Fragment>
            ))}
          </div>
          <div className="min-w-0">
            <div className={`text-[13px] sm:text-sm font-extrabold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {ordPayments.length} payments
            </div>
            <div className={`text-xs sm:text-[13px] font-semibold truncate max-w-[140px] sm:max-w-[175px] ${subtleText}`}>
              {providerSummaryNames}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap ml-auto">
          {anyOnlinePending ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs sm:text-[13px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Pending Verify
            </span>
          ) : anyCashAwaiting ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs sm:text-[13px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              Awaiting Cash
            </span>
          ) : allSettled ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs sm:text-[13px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Verified</span>
            </span>
          ) : anyRejected ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs sm:text-[13px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              Needs Action
            </span>
          ) : (
            <PaymentStatusPill status={ordPayments[0].payment_status} />
          )}

          <button
            type="button"
            onClick={() => setSelectedOrderPayments({ order: ord, payments: ordPayments })}
            className={`px-3 py-1.5 rounded-lg border text-[13px] sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              anyOnlinePending
                ? 'bg-gradient-to-r from-[#FF7400] to-[#EE5200] border-transparent text-white shadow-xs'
                : isDark
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Wallet className={`w-4 h-4 ${anyOnlinePending ? 'text-white' : 'text-[#EA580C]'}`} />
            <span>Payment Details</span>
            <ChevronRight className="w-3.5 h-3.5 opacity-80" />
          </button>
        </div>
      </div>
    );
  };

  // Equal Fixed-Height Order Card shared cleanly across Desktop, Tablet, and Mobile
  const renderOrderCard = (ord) => {
    const st = String(ord.orderStatus || 'pending').toLowerCase();
    const selectVal = st === 'confirmed' ? 'pending' : st;
    const ordPayments = orderPaymentLookup.getAllForOrder(ord) || [];

    return (
      <div
        key={ord.id}
        className={`h-full rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs transition-all hover:shadow-md ${
          isDark ? 'bg-[#111827] text-slate-100' : 'bg-white text-slate-900'
        } ${getOrderCardBorderClasses(selectVal)}`}
      >
        <div className="space-y-3">
          {/* Card Top Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-mono font-extrabold text-[#EA580C] text-base sm:text-[17px] tracking-tight">
                {ord.orderNumber}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className={`inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-medium ${subtleText}`}>
                <User className="w-4 h-4 shrink-0" />
                <span>{ord.tableNumber || 'Customer QR'}</span>
              </span>
              <span className={`inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-medium ${subtleText}`}>
                <Clock className="w-4 h-4 shrink-0" />
                <span>{ord.displayTime || 'Recent'}</span>
              </span>
            </div>

            {/* Status Pill Dropdown */}
            <div className="relative inline-block shrink-0">
              <select
                value={selectVal}
                onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                className={`appearance-none pl-3.5 pr-7 py-1.5 rounded-lg border text-xs sm:text-[13px] font-bold focus:outline-none cursor-pointer transition-colors ${getStatusPillClasses(selectVal)}`}
              >
                <option value="pending" className="bg-white text-slate-900">Pending</option>
                <option value="preparing" className="bg-white text-slate-900">Preparing</option>
                <option value="completed" className="bg-white text-slate-900">Completed</option>
                <option value="cancelled" className="bg-white text-slate-900">Cancelled</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-white absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Scrollable Fixed-Height Food List */}
          <ScrollableOrderItemsBox
            items={ord.items}
            renderItem={renderFoodItemSubCard}
            isDark={isDark}
            onViewAll={() => setSelectedOrder(ord)}
          />
        </div>

        {/* Fixed Bottom Anchored Section: Total Amount + Payment Strip + Footer */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
            <span className="text-sm sm:text-[15px] font-extrabold">Total Amount</span>
            <span className="text-[#EA580C] font-mono font-extrabold text-base sm:text-[17px]">
              {currency}{Number(ord.totalAmount || 0).toFixed(2)}
            </span>
          </div>

          {renderCompactPaymentStrip(ord, ordPayments)}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setSelectedOrder(ord)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-[13px] sm:text-sm font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>View Details</span>
            </button>

            {selectVal === 'completed' ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-[18px] h-[18px]" />
                <span>Order completed &amp; fulfilled</span>
              </span>
            ) : selectVal === 'cancelled' ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] sm:text-sm font-semibold text-rose-500">
                <XCircle className="w-[18px] h-[18px]" />
                <span>Order cancelled</span>
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1.5 text-[13px] sm:text-sm italic ${subtleText}`}>
                <Info className="w-[18px] h-[18px]" />
                <span>Update status to continue workflow</span>
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Compact Mobile & Tablet Order Card (matches concise single/two-column app design)
  const renderCompactMobileOrderCard = (ord) => {
    const st = String(ord.orderStatus || 'pending').toLowerCase();
    const selectVal = st === 'confirmed' ? 'pending' : st;
    const ordPayments = orderPaymentLookup.getAllForOrder(ord) || [];
    const items = Array.isArray(ord.items) ? ord.items : [];
    const firstItemTitle = items[0]?.name || items[0]?.title || 'Order item';

    const anyOnlinePending = ordPayments.some(
      (p) => p.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION
    );
    const anyCashAwaiting = ordPayments.some(
      (p) => p.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION
    );
    const anyRejected = ordPayments.some((p) => p.payment_status === PAYMENT_STATUS.REJECTED);
    const allCollected =
      ordPayments.length > 0 &&
      ordPayments.every((p) => p.payment_status === PAYMENT_STATUS.COLLECTED);
    const allSettled =
      ordPayments.length > 0 &&
      ordPayments.every(
        (p) =>
          p.payment_status === PAYMENT_STATUS.VERIFIED ||
          p.payment_status === PAYMENT_STATUS.COLLECTED
      );

    const singlePay = ordPayments.length === 1 ? ordPayments[0] : null;
    const providerLabel = ordPayments
      .map((p) => p.provider_name_snapshot)
      .filter(Boolean)
      .join(' + ');

    return (
      <div
        key={ord.id}
        className={`rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 shadow-xs transition-all ${
          isDark ? 'bg-[#111827] text-white' : 'bg-white text-black'
        } ${getOrderCardBorderClasses(selectVal)}`}
      >
        {/* Row 1: Compact Single-Line Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span className="font-mono font-extrabold text-[#EA580C] text-[15px] tracking-tight shrink-0">
              {ord.orderNumber}
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className={`inline-flex items-center gap-1 text-xs sm:text-[13px] font-semibold truncate ${highContrastText}`}>
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{ord.tableNumber || 'Customer QR'}</span>
            </span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className={`inline-flex items-center gap-1 text-xs sm:text-[13px] font-semibold shrink-0 ${highContrastText}`}>
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{ord.displayTime || 'Recent'}</span>
            </span>
          </div>

          <div className="relative inline-block shrink-0">
            <select
              value={selectVal}
              onChange={(e) => handleStatusChange(ord.id, e.target.value)}
              className={`appearance-none pl-2.5 pr-6 py-1 rounded-lg border text-xs font-extrabold focus:outline-none cursor-pointer transition-colors ${getStatusPillClasses(selectVal)}`}
            >
              <option value="pending" className="bg-white text-slate-900">Pending</option>
              <option value="preparing" className="bg-white text-slate-900">Preparing</option>
              <option value="completed" className="bg-white text-slate-900">Completed</option>
              <option value="cancelled" className="bg-white text-slate-900">Cancelled</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-white absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Row 2: Compact Food Thumbnails + Items Count Summary + View All */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center shrink-0">
              {items.slice(0, 2).map((it, idx) => (
                <img
                  key={idx}
                  src={getOrderItemImage(it)}
                  alt={it.name || it.title || 'Food item'}
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = '/Food.gif'; }}
                  className={`w-9 h-9 rounded-lg object-cover border shadow-2xs ${
                    idx > 0 ? '-ml-1.5' : ''
                  } ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                />
              ))}
            </div>
            <div className={`text-[13px] sm:text-sm font-extrabold truncate ${highContrastText}`}>
              {items.length} {items.length === 1 ? 'item' : 'items'} · {firstItemTitle}
              {items.length > 1 ? ` +${items.length - 1}` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedOrder(ord)}
            className="inline-flex items-center gap-0.5 text-xs sm:text-[13px] font-extrabold text-[#EA580C] hover:text-[#C2410C] shrink-0 cursor-pointer"
          >
            <span>View All</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Row 3: Compact Payment Provider(s) + Status Pill + Total Amount */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            {ordPayments.length === 0 ? (
              <span className={`inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold ${ord?.paymentMethod || ord?.payment_method ? highContrastText : subtleText}`}>
                <Wallet className="w-4 h-4 opacity-70 shrink-0" />
                <span>{ord?.paymentMethod || ord?.payment_method || 'No payment details'}</span>
              </span>
            ) : (
              <>
                <div className="flex items-center gap-1 shrink-0">
                  {ordPayments.slice(0, 2).map((p) => (
                    <React.Fragment key={p.id}>
                      {renderProviderLogoBox(p, 'w-6 h-6', 'w-4 h-4')}
                    </React.Fragment>
                  ))}
                </div>
                <span className={`text-xs sm:text-[13px] font-bold truncate max-w-[125px] ${highContrastText}`}>
                  {providerLabel}
                </span>
                {anyOnlinePending ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60">
                    Pending
                  </span>
                ) : anyCashAwaiting ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60">
                    Awaiting
                  </span>
                ) : allSettled ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>{allCollected ? 'Collected' : 'Verified'}</span>
                  </span>
                ) : anyRejected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-700/60">
                    Rejected
                  </span>
                ) : null}
              </>
            )}
          </div>

          <span className="font-mono font-extrabold text-[15px] sm:text-base text-[#EA580C] shrink-0">
            {currency}{Number(ord.totalAmount || 0).toFixed(2)}
          </span>
        </div>

        {/* Row 4: Action Buttons Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedOrder(ord)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 bg-slate-800/80 text-white hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-black hover:bg-slate-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Details</span>
            </button>

            {ordPayments.length > 0 && (
              singlePay && singlePay.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION ? (
                <button
                  type="button"
                  onClick={() => setSelectedPayment(singlePay)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#FF7400] to-[#EE5200] text-white text-xs font-extrabold cursor-pointer shadow-2xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verify</span>
                </button>
              ) : singlePay && singlePay.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION ? (
                <button
                  type="button"
                  disabled={collectingPaymentId === singlePay.id}
                  onClick={async () => {
                    setCollectingPaymentId(singlePay.id);
                    try {
                      await markCashPaymentCollected({
                        paymentId: singlePay.id,
                        restaurantId: restaurantId || singlePay.restaurant_id,
                        collectedBy: actorName
                      });
                      onPaymentUpdated && onPaymentUpdated();
                    } catch (err) {
                      console.error(err);
                      setSelectedPayment(singlePay);
                    } finally {
                      setCollectingPaymentId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{collectingPaymentId === singlePay.id ? '...' : 'Collect'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (ordPayments.length > 1) {
                      setSelectedOrderPayments({ order: ord, payments: ordPayments });
                    } else {
                      setSelectedPayment(ordPayments[0]);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                    anyOnlinePending
                      ? 'bg-gradient-to-r from-[#FF7400] to-[#EE5200] border-transparent text-white shadow-2xs'
                      : isDark
                      ? 'border-slate-700 bg-slate-800/80 text-white hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-black hover:bg-slate-100'
                  }`}
                >
                  <Wallet className={`w-3.5 h-3.5 ${anyOnlinePending ? 'text-white' : 'text-[#EA580C]'}`} />
                  <span>Payment Details</span>
                </button>
              )
            )}
          </div>

          {selectVal === 'completed' ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              <span>Fulfilled</span>
            </span>
          ) : selectVal === 'cancelled' ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 shrink-0">
              <XCircle className="w-4 h-4" />
              <span>Cancelled</span>
            </span>
          ) : (
            <span className={`inline-flex items-center gap-1 text-xs font-semibold italic shrink-0 ${subtleText}`}>
              <Info className="w-3.5 h-3.5" />
              <span>Update status</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* ===================================================================== */}
      {/* MOBILE & TABLET APP-STYLE LAYOUT (< 1280px)                            */}
      {/* ===================================================================== */}
      <div className="xl:hidden space-y-3.5">
        {/* App Title Header + Refresh Button */}
        <div className="flex items-center justify-between gap-3">
          <h2 className={`text-[22px] md:text-[26px] font-extrabold tracking-tight leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Order Management
          </h2>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh orders"
            aria-label="Refresh orders"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-2xs ${
              isDark
                ? 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200/90 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#EA580C]' : ''}`} />
          </button>
        </div>

        {/* Search Input + Filter Button Row */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className={`w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 ${highContrastText}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search order ID, table or item"
              className={`w-full pl-10 pr-8 py-2.5 rounded-xl border text-[15px] md:text-base font-medium outline-none focus:ring-2 focus:ring-orange-500/30 shadow-2xs ${
                isDark
                  ? 'bg-[#111827] border-slate-800 text-white placeholder:text-white'
                  : 'bg-white border-slate-200/90 text-black placeholder:text-black'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md cursor-pointer ${highContrastText}`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen((v) => !v)}
            aria-label="Filter and sort orders"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 relative cursor-pointer transition-colors shadow-2xs ${
              isFilterOpen || activeFilterCount > 0
                ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FDBA74] dark:border-orange-700 text-[#EA580C]'
                : isDark
                ? 'bg-[#111827] border-slate-800 text-white hover:bg-slate-800'
                : 'bg-white border-slate-200/90 text-black hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EA580C] text-white text-[9px] font-extrabold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Collapsible Filter & Sort Panel */}
        {renderFilterPanel()}

        {/* 5 Order Status Tabs: Mobile 5-Tile Count Grid */}
        <div className="grid grid-cols-5 gap-1.5 md:hidden">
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
                className={`rounded-xl py-2.5 px-1 text-center transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#EA580C] border-[#EA580C] text-white shadow-xs'
                    : isDark
                    ? 'bg-[#111827] border-slate-800 text-white hover:bg-slate-800'
                    : 'bg-white border-slate-200/90 text-black hover:bg-slate-50'
                }`}
              >
                <div className={`text-base font-extrabold leading-none tabular-nums ${isActive ? 'text-white' : highContrastText}`}>
                  {count}
                </div>
                <div className={`text-xs font-bold mt-1 truncate ${isActive ? 'text-white' : highContrastText}`}>
                  {tab.label}
                </div>
              </button>
            );
          })}
        </div>

        {/* 5 Order Status Tabs: Tablet Horizontal Pills */}
        <div className="hidden md:flex items-center gap-2 flex-wrap">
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
                className={`px-3.5 py-1.5 rounded-full text-[15px] font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#EA580C] text-white shadow-xs'
                    : isDark
                    ? 'text-white hover:bg-slate-800'
                    : 'text-black hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[13px] font-extrabold tabular-nums ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : isDark
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-200/80 text-black'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Single-Column Mobile / Two-Column Tablet Compact Order Cards Grid */}
        {paginatedOrders.length === 0 ? (
          <div className={`rounded-2xl border p-10 text-center shadow-xs ${cardSurface}`}>
            <ShoppingBag className={`w-10 h-10 mx-auto mb-3 opacity-40 ${subtleText}`} />
            <p className="font-extrabold text-base">No orders match the selected filter.</p>
            <p className={`text-xs sm:text-sm mt-1.5 ${subtleText}`}>
              New customer table orders will appear here automatically in real time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
            {paginatedOrders.map((ord) => renderCompactMobileOrderCard(ord))}
          </div>
        )}

        {/* Centered App-Style Pagination */}
        <div className="pt-2 space-y-2">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer ${
                isDark ? 'border-slate-700 bg-[#111827] hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <ChevronLeft className="w-[18px] h-[18px]" />
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pNum = idx + 1;
              const active = pNum === currentPage;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-9 h-9 rounded-xl text-sm font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EA580C] text-white shadow-xs'
                      : isDark
                      ? 'border border-slate-700 bg-[#111827] text-slate-300 hover:bg-slate-800'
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
              className={`w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer ${
                isDark ? 'border-slate-700 bg-[#111827] hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <ChevronRight className="w-[18px] h-[18px]" />
            </button>
          </div>

          <div className={`text-center text-xs sm:text-sm font-medium ${subtleText}`}>
            Showing{' '}
            <strong>
              {filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredOrders.length)}
            </strong>{' '}
            of <strong>{filteredOrders.length}</strong> orders
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP LAYOUT (>= 1280px) - FIXED-HEIGHT CARDS + BUMPED TYPOGRAPHY   */}
      {/* ===================================================================== */}
      <div className="hidden xl:block space-y-4">
        {/* Header Banner */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-center text-orange-600 shrink-0 shadow-xs">
              <ShoppingBag className="w-[22px] h-[22px]" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight leading-tight">
                Order Management
              </h2>
              <p className={`text-sm sm:text-[15px] mt-0.5 ${subtleText}`}>
                Track, fulfill, and monitor customer table orders
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh orders"
            aria-label="Refresh orders"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-xs ${
              isDark
                ? 'bg-[#111827] border-slate-800 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200/90 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-[18px] h-[18px] ${isRefreshing ? 'animate-spin text-[#EA580C]' : ''}`} />
          </button>
        </div>

        {/* Status Tabs & Search + Filter Bar */}
        <div className={`rounded-2xl border p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${cardSurface}`}>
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
                  className={`px-4 py-2 rounded-xl text-sm sm:text-[15px] font-bold transition-all cursor-pointer ${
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

          <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
            <div className="relative w-full lg:w-72">
              <Search className={`w-[18px] h-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 ${subtleText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search order ID, table, item name..."
                className={`w-full pl-10 pr-8 py-2.5 rounded-xl border text-sm sm:text-[15px] outline-none focus:ring-2 focus:ring-orange-500/30 ${
                  isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                    : 'bg-slate-50/70 border-slate-200 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md cursor-pointer ${subtleText} hover:text-slate-900 dark:hover:text-white`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFilterOpen((v) => !v)}
              aria-label="Filter and sort orders"
              title="Filter & sort orders"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 relative cursor-pointer transition-colors ${
                isFilterOpen || activeFilterCount > 0
                  ? 'bg-[#FFF7ED] dark:bg-orange-950/50 border-[#FDBA74] dark:border-orange-700 text-[#EA580C]'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-[18px] h-[18px]" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#EA580C] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Filter & Sort Panel */}
        {renderFilterPanel()}

        {/* 2-Column Equal-Height Order Cards Grid */}
        {paginatedOrders.length === 0 ? (
          <div className={`rounded-2xl border p-12 text-center shadow-xs ${cardSurface}`}>
            <ShoppingBag className={`w-11 h-11 mx-auto mb-3 opacity-40 ${subtleText}`} />
            <p className="font-extrabold text-base sm:text-lg">No orders match the selected filter.</p>
            <p className={`text-sm sm:text-[15px] mt-1.5 ${subtleText}`}>
              New customer table orders will appear here automatically in real time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {paginatedOrders.map((ord) => renderOrderCard(ord))}
          </div>
        )}

        {/* Pagination Footer */}
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-sm sm:text-[15px] ${subtleText}`}>
          <div>
            Showing{' '}
            <strong>
              {filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredOrders.length)}
            </strong>{' '}
            of <strong>{filteredOrders.length}</strong> orders
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer ${
                isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <ChevronLeft className="w-[18px] h-[18px]" />
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pNum = idx + 1;
              const active = pNum === currentPage;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-9 h-9 rounded-xl text-sm font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EA580C] text-white shadow-xs'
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
              className={`w-9 h-9 rounded-xl border flex items-center justify-center disabled:opacity-40 cursor-pointer ${
                isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <ChevronRight className="w-[18px] h-[18px]" />
            </button>
          </div>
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
              <div className="flex items-center gap-3">
                <Receipt className="w-6 h-6 text-[#EA580C] shrink-0" />
                <div>
                  <h3 className={`font-extrabold text-lg sm:text-[19px] font-mono leading-tight ${highContrastText}`}>
                    {selectedOrder.orderNumber}
                  </h3>
                  <p className={`text-sm mt-0.5 font-medium ${highContrastText}`}>
                    {selectedOrder.tableNumber || 'Customer QR'} · {selectedOrder.displayTime || 'Recent'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${highContrastText}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-sm sm:text-[15px]">
              <div className="flex items-center justify-between">
                <span className={`font-semibold ${highContrastText}`}>Workflow Status</span>
                <div className="relative inline-block">
                  <select
                    value={String(selectedOrder.orderStatus || 'pending').toLowerCase() === 'confirmed' ? 'pending' : String(selectedOrder.orderStatus || 'pending').toLowerCase()}
                    onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                    className={`appearance-none pl-3.5 pr-8 py-2 rounded-lg border text-sm font-bold cursor-pointer focus:outline-none ${getStatusPillClasses(selectedOrder.orderStatus)}`}
                  >
                    <option value="pending" className="bg-white text-slate-900">Pending</option>
                    <option value="preparing" className="bg-white text-slate-900">Preparing</option>
                    <option value="completed" className="bg-white text-slate-900">Completed</option>
                    <option value="cancelled" className="bg-white text-slate-900">Cancelled</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-white absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs sm:text-[13px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                  Ordered Dishes ({selectedOrder.items?.length || 0})
                </div>
                {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                  selectedOrder.items.map((it, idx) => renderFoodItemSubCard(it, idx))
                ) : (
                  <div className={`text-sm italic ${highContrastText}`}>No food items recorded yet.</div>
                )}
              </div>

              <div className="space-y-2 pt-1 text-sm sm:text-[15px]">
                <div className="flex justify-between">
                  <span className={highContrastText}>Subtotal</span>
                  <span className={`font-mono font-semibold ${highContrastText}`}>{currency}{Number(selectedOrder.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={highContrastText}>VAT</span>
                  <span className={`font-mono font-semibold ${highContrastText}`}>{currency}{Number(selectedOrder.vat || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={highContrastText}>Service Fee</span>
                  <span className={`font-mono font-semibold ${highContrastText}`}>{currency}{Number(selectedOrder.serviceFee || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-200 dark:border-slate-800 font-extrabold text-base sm:text-lg">
                  <span className={highContrastText}>Total Amount</span>
                  <span className="font-mono text-[#EA580C]">{currency}{Number(selectedOrder.totalAmount || 0).toFixed(2)}</span>
                </div>
              </div>

              {(() => {
                const detailPays = orderPaymentLookup.getAllForOrder(selectedOrder);
                if (!detailPays || detailPays.length === 0) return null;
                return (
                  <div className="space-y-2.5">
                    {detailPays.map((detailPay, idx) => (
                      <div
                        key={detailPay.id}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                          isDark
                            ? 'bg-[#35261E]/60 border-orange-500/30'
                            : 'bg-[#FFF6E9] border-[#FFDBB0]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {renderProviderLogoBox(detailPay, 'w-10 h-10', 'w-7 h-7')}
                          <div className="min-w-0">
                            <div className={`text-[13px] sm:text-sm font-semibold ${highContrastText}`}>
                              {detailPays.length > 1 ? `Payment #${idx + 1} · ` : 'Payment · '}
                              {detailPay.provider_name_snapshot} ·{' '}
                              <span className="font-mono font-extrabold text-[#EA580C]">
                                {currency}{Number(detailPay.verified_amount ?? detailPay.expected_amount ?? 0).toFixed(2)}
                              </span>
                            </div>
                            <div className="mt-1.5">
                              <PaymentStatusPill status={detailPay.payment_status} />
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(null);
                            setSelectedPayment(detailPay);
                          }}
                          className="w-full sm:w-auto text-center px-4 py-2.5 sm:py-2 rounded-lg bg-[#EA580C] hover:bg-[#D44E06] text-white text-[13px] sm:text-sm font-bold cursor-pointer shrink-0 transition-colors"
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
                className={`px-5 py-2 rounded-xl border text-sm font-bold cursor-pointer ${
                  isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Payment Breakdown Modal (opened from compact multi-payment summary strip) */}
      {selectedOrderPayments && (
        <div
          className="fixed inset-0 z-[82] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedOrderPayments(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${cardSurface}`}
          >
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <Wallet className="w-5 h-5 text-[#EA580C]" />
                <div>
                  <h3 className="font-extrabold text-base">
                    Order Payments ({selectedOrderPayments.payments.length})
                  </h3>
                  <p className={`text-xs ${subtleText}`}>
                    {selectedOrderPayments.order.orderNumber} · Total {currency}
                    {Number(selectedOrderPayments.order.totalAmount || 0).toFixed(2)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderPayments(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5 max-h-[65vh] overflow-y-auto">
              {selectedOrderPayments.payments.map((pay, idx) => {
                const provMeta = getProviderVisualMeta(pay.provider_name_snapshot);
                const isOnlinePending = pay.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
                const isCashAwaiting = pay.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
                const isCash = pay.payment_type === PAYMENT_TYPES.CASH;
                const payAmt = Number(pay.verified_amount ?? pay.expected_amount ?? 0);

                return (
                  <div
                    key={pay.id}
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 ${
                      isDark
                        ? 'bg-[#35261E]/60 border-orange-500/30'
                        : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderProviderLogoBox(pay, 'w-10 h-10', 'w-6 h-6')}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-orange-600/15 text-[#EA580C] dark:text-orange-300 font-mono text-xs font-extrabold">
                            Payment #{idx + 1} · {currency}{payAmt.toFixed(2)}
                          </span>
                          <span className={`text-xs font-bold ${subtleText}`}>
                            {isCash ? 'Cash' : 'Online'}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold mt-0.5 truncate" style={{ color: provMeta.color }}>
                          {pay.provider_name_snapshot}
                        </div>
                        <div className="mt-1">
                          <PaymentStatusPill status={pay.payment_status} />
                        </div>
                      </div>
                    </div>

                    <div className="ml-auto">
                      {isOnlinePending ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderPayments(null);
                            setSelectedPayment(pay);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 text-white text-xs sm:text-[13px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>Verify Payment</span>
                        </button>
                      ) : isCashAwaiting ? (
                        <button
                          type="button"
                          disabled={collectingPaymentId === pay.id}
                          onClick={async () => {
                            setCollectingPaymentId(pay.id);
                            try {
                              await markCashPaymentCollected({
                                paymentId: pay.id,
                                restaurantId: restaurantId || pay.restaurant_id,
                                collectedBy: actorName
                              });
                              onPaymentUpdated && onPaymentUpdated();
                              setSelectedOrderPayments(null);
                            } catch (err) {
                              console.error(err);
                              setSelectedOrderPayments(null);
                              setSelectedPayment(pay);
                            } finally {
                              setCollectingPaymentId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-[13px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{collectingPaymentId === pay.id ? 'Collecting...' : 'Mark Collected'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderPayments(null);
                            setSelectedPayment(pay);
                          }}
                          className={`px-3 py-1.5 rounded-lg border text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isDark
                              ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Wallet className="w-4 h-4 text-[#EA580C]" />
                          <span>Payment Details</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={`px-5 py-3.5 border-t flex justify-end ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setSelectedOrderPayments(null)}
                className={`px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer ${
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
        configuredProviders={configuredProviders}
        availablePaymentMethods={availablePaymentMethods}
        onClose={() => setSelectedPayment(null)}
        onSuccess={() => {
          onPaymentUpdated && onPaymentUpdated();
        }}
      />
    </div>
  );
}
