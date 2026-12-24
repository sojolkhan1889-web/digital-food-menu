import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Banknote,
  Smartphone,
  Search,
  Calendar,
  ChevronDown,
  RefreshCw,
  Download,
  Plus,
  Eye,
  ShieldCheck,
  CheckCircle2,
  X,
  Upload,
  Trash2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Check,
  Receipt
} from 'lucide-react';
import { compressImage } from '../../lib/imageCompressor';
import { resolveMediaUrl, uploadMediaFile } from '../../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  PAYMENT_SOURCES,
  computeCollectionMetrics,
  exportCustomerPaymentsCsv,
  formatMoney,
  getProviderVisualMeta,
  resolveLiveProviderLogo,
  isSuccessfulCollectionStatus,
  recordManualStaffPayment
} from '../../data/customerPaymentService';
import CustomerPaymentReviewModal, {
  PaymentStatusPill,
  formatPaymentDateTime
} from './CustomerPaymentReviewModal';
import RestaurantPaymentsMobileTabletView from './RestaurantPaymentsMobileTabletView';

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ACCEPTED_SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function getLocalDateStr(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalDateTimeInputStr(dateObj = new Date()) {
  const dPart = getLocalDateStr(dateObj);
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  return `${dPart}T${hh}:${mm}`;
}

function shiftDateStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateStr(dt);
}

function getWeekStartStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun
  dt.setDate(dt.getDate() - day);
  return getLocalDateStr(dt);
}

function formatDayShort(dateStr) {
  if (!dateStr) return '';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(new Date(y, m - 1, d));
  } catch {
    return dateStr;
  }
}

function getGroupKey(isoStamp, groupBy) {
  if (!groupBy || !isoStamp) return '';
  const dStr = getLocalDateStr(new Date(isoStamp));
  if (groupBy === 'Day') return formatDayShort(dStr);
  if (groupBy === 'Week') {
    const ws = getWeekStartStr(dStr);
    return `${formatDayShort(ws)} – ${formatDayShort(shiftDateStr(ws, 6))}`;
  }
  if (groupBy === 'Month') {
    const [y, m] = dStr.split('-').map(Number);
    return new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(
      new Date(y, m - 1, 1)
    );
  }
  if (groupBy === 'Year') return dStr.slice(0, 4);
  return '';
}

function summarizeRows(rows = []) {
  let amount = 0;
  let cash = 0;
  let online = 0;
  let collectedCount = 0;
  for (const r of rows) {
    if (!isSuccessfulCollectionStatus(r.payment_status)) continue;
    const val = Number(r.verified_amount ?? r.expected_amount ?? 0);
    amount += val;
    collectedCount += 1;
    if (r.payment_type === PAYMENT_TYPES.CASH) cash += val;
    else online += val;
  }
  return { amount, cash, online, collectedCount };
}

export default function RestaurantPaymentsView({
  restaurantId = '',
  restaurantName = 'Restaurant',
  actorName = 'Restaurant Owner',
  currency = '৳',
  isDark = false,
  customerPayments = [],
  configuredProviders = [],
  orders = [],
  tableCount = 12,
  settlementDueCount = 0,
  onNavigateTab = null,
  onRefresh
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateRange, setDateRange] = useState({ from: '', to: '', label: 'All Dates', group: '' });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Modals
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState(dateRange);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [activeReviewPayment, setActiveReviewPayment] = useState(null);
  const [linkedOrderPreview, setLinkedOrderPreview] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const metrics = useMemo(() => computeCollectionMetrics(customerPayments), [customerPayments]);

  // Dynamically build available method filter options from restaurant's providers + existing records
  const availableMethodNames = useMemo(() => {
    const names = new Set();
    (configuredProviders || []).forEach((p) => {
      if (p?.provider_name && !p.is_archived) names.add(String(p.provider_name).trim());
    });
    (customerPayments || []).forEach((p) => {
      if (p?.provider_name_snapshot && String(p.provider_name_snapshot).toLowerCase() !== 'cash') {
        names.add(String(p.provider_name_snapshot).trim());
      }
    });
    return Array.from(names);
  }, [configuredProviders, customerPayments]);

  const filterPaymentsList = (period = dateRange) => {
    const q = searchQuery.trim().toLowerCase().replace(/[\s-]/g, '');
    return (customerPayments || []).filter((r) => {
      const localDate = getLocalDateStr(new Date(r.payment_at || r.created_at || Date.now()));
      if (period.from && localDate < period.from) return false;
      if (period.to && localDate > period.to) return false;

      if (methodFilter) {
        if (methodFilter === '__cash__') {
          if (r.payment_type !== PAYMENT_TYPES.CASH) return false;
        } else if (methodFilter === '__online__') {
          if (r.payment_type !== PAYMENT_TYPES.ONLINE_QR) return false;
        } else if (methodFilter === '__direct__') {
          if (r.payment_type !== PAYMENT_TYPES.CATEGORY_ONLY) return false;
        } else if (
          String(r.provider_name_snapshot || '').toLowerCase() !== methodFilter.toLowerCase() &&
          String(r.payment_category_name_snapshot || '').toLowerCase() !== methodFilter.toLowerCase()
        ) {
          return false;
        }
      }

      if (statusFilter && String(r.payment_status || '') !== statusFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          r.public_transaction_id,
          r.order_number,
          r.customer_name,
          r.customer_payment_number,
          r.external_transaction_id,
          r.table_number,
          r.provider_name_snapshot,
          r.payment_source === PAYMENT_SOURCES.MANUAL_ENTRY ? 'manual' : ''
        ]
          .filter(Boolean)
          .join('|')
          .toLowerCase()
          .replace(/[\s-]/g, '');
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  };

  const filteredPayments = useMemo(
    () => filterPaymentsList(dateRange),
    [customerPayments, dateRange, methodFilter, statusFilter, searchQuery]
  );

  const filteredSummary = useMemo(() => summarizeRows(filteredPayments), [filteredPayments]);

  const hasAnyActiveFilter = Boolean(
    dateRange.from || dateRange.to || dateRange.group || methodFilter || statusFilter || searchQuery.trim()
  );

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = filteredPayments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const groupTotalsMap = useMemo(() => {
    const map = new Map();
    if (!dateRange.group) return map;
    for (const r of filteredPayments) {
      const key = getGroupKey(r.payment_at || r.created_at, dateRange.group);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    return map;
  }, [filteredPayments, dateRange.group]);

  const handleResetFilters = () => {
    setDateRange({ from: '', to: '', label: 'All Dates', group: '' });
    setMethodFilter('');
    setStatusFilter('');
    setSearchQuery('');
    setPage(1);
  };

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      onRefresh && (await onRefresh());
      showToast('Customer payment records refreshed');
    } finally {
      setIsRefreshing(false);
    }
  };

  const surfaceCls = isDark
    ? 'bg-[#182134] border-slate-700/80 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';

  const renderCollectionCard = (title, IconComp, bucket, subtitleEmpty) => {
    const cashPct = bucket.totalAmount > 0 ? bucket.cashPct : 0;
    const onlinePct = bucket.totalAmount > 0 ? bucket.onlinePct : 0;

    return (
      <div className={`rounded-2xl border p-5 ${surfaceCls}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IconComp className="w-5 h-5 text-[#F65C00]" />
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight">{title}</h3>
          </div>
          <span className={`text-xs font-semibold ${subtleText}`}>
            {bucket.totalCount === 0
              ? subtitleEmpty
              : `${bucket.totalCount} successful payment${bucket.totalCount === 1 ? '' : 's'}`}
          </span>
        </div>

        <div className="mt-3 mb-3 flex items-baseline gap-3 flex-wrap">
          <strong className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight">
            {formatMoney(bucket.totalAmount, currency)}
          </strong>
          <span className={`text-xs font-semibold pl-3 border-l border-slate-200 dark:border-slate-700 ${subtleText}`}>
            Verified &amp; Collected
          </span>
        </div>

        {/* Cash vs Online Split Progress Bar */}
        <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex mb-3">
          {bucket.totalAmount > 0 ? (
            <>
              <div
                className="h-full bg-[#00A65B] transition-all duration-300"
                style={{ width: `${cashPct}%` }}
                title={`Cash: ${cashPct}%`}
              />
              <div
                className="h-full bg-[#FF7700] transition-all duration-300"
                style={{ width: `${onlinePct}%` }}
                title={`Online: ${onlinePct}%`}
              />
            </>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div
            className={`px-3 py-2 rounded-xl border ${
              isDark ? 'bg-slate-900/50 border-slate-700/70' : 'bg-[#F7F9FC] border-slate-200/70'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold text-[#008359] dark:text-[#66E5B6]">
              <span className="w-2 h-2 rounded-full bg-[#00A65B]" />
              <span>Cash ({bucket.cashCount})</span>
            </div>
            <div className="font-mono font-extrabold text-sm mt-0.5">
              {formatMoney(bucket.cashAmount, currency)}
            </div>
          </div>

          <div
            className={`px-3 py-2 rounded-xl border ${
              isDark ? 'bg-slate-900/50 border-slate-700/70' : 'bg-[#F7F9FC] border-slate-200/70'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold text-[#EA580C] dark:text-[#FF9949]">
              <span className="w-2 h-2 rounded-full bg-[#FF7700]" />
              <span>Online ({bucket.onlineCount})</span>
            </div>
            <div className="font-mono font-extrabold text-sm mt-0.5">
              {formatMoney(bucket.onlineAmount, currency)}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[100] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile & Tablet (< 1280px): Approved HTML Template */}
      <div className="xl:hidden">
        <RestaurantPaymentsMobileTabletView
          currency={currency}
          isDark={isDark}
          metrics={metrics}
          paginatedRows={paginatedRows}
          totalFiltered={filteredPayments.length}
          filteredSummary={filteredSummary}
          configuredProviders={configuredProviders}
          availableMethodNames={availableMethodNames}
          searchQuery={searchQuery}
          methodFilter={methodFilter}
          statusFilter={statusFilter}
          dateRange={dateRange}
          hasAnyActiveFilter={hasAnyActiveFilter}
          page={currentPage}
          pageSize={pageSize}
          totalPages={totalPages}
          isRefreshing={isRefreshing}
          settlementDueCount={settlementDueCount}
          onSearchChange={setSearchQuery}
          onMethodChange={setMethodFilter}
          onStatusChange={setStatusFilter}
          onDateRangeChange={setDateRange}
          onResetFilters={handleResetFilters}
          onPageChange={setPage}
          onRefresh={handleManualRefresh}
          onExportCsv={() => exportCustomerPaymentsCsv(filteredPayments, currency)}
          onOpenRecord={() => setIsRecordModalOpen(true)}
          onOpenReview={setActiveReviewPayment}
          onNavigateTab={onNavigateTab}
        />
      </div>

      {/* Desktop Web (>= 1280px): Existing Customer Payments Layout Unchanged */}
      <div className="hidden xl:block space-y-4">
      {/* Header Action Bar */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${surfaceCls}`}>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 flex items-center justify-center text-orange-600 shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
              Customer Payments &amp; Transactions
            </h2>
            <p className={`text-xs sm:text-sm ${subtleText}`}>
              Track table orders, walk-in collections &amp; online QR verifications
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const isAlreadyPending = statusFilter === PAYMENT_STATUS.PENDING_VERIFICATION;
              setStatusFilter(isAlreadyPending ? '' : PAYMENT_STATUS.PENDING_VERIFICATION);
              setPage(1);
            }}
            className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              statusFilter === PAYMENT_STATUS.PENDING_VERIFICATION
                ? 'bg-amber-500 text-white border-amber-500'
                : isDark
                ? 'bg-amber-950/40 border-amber-700/50 text-amber-300 hover:bg-amber-950/70'
                : 'bg-[#FFF0D6] border-amber-200 text-[#9B4900] hover:bg-amber-100'
            }`}
          >
            <span>Pending ({metrics.pendingVerificationCount})</span>
          </button>

          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleManualRefresh}
            className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            disabled={filteredPayments.length === 0}
            onClick={() => exportCustomerPaymentsCsv(filteredPayments, currency)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRecordModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FF7102] to-[#ED5100] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Top 2 Summary Cards: Collected Today & All-Time Collected */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderCollectionCard('Collected Today', Calendar, metrics.today, 'No collections today')}
        {renderCollectionCard('All-Time Collected', Wallet, metrics.allTime, 'No collections yet')}
      </div>

      {/* Filter Toolbar & Transactions Panel */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceCls}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${subtleText}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, order, customer, phone, Trx..."
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-orange-500/30 ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                  : 'bg-[#F7F9FC] border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>

          {/* Date Range Filter Modal Trigger */}
          <button
            type="button"
            onClick={() => {
              setFilterDraft(dateRange);
              setIsFilterModalOpen(true);
            }}
            className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-2 cursor-pointer ${
              dateRange.from || dateRange.to || dateRange.group
                ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30 text-[#EA580C] dark:text-orange-300'
                : isDark
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Calendar className="w-4 h-4 text-[#EA580C] shrink-0" />
              <span className="truncate">
                {dateRange.label}
                {dateRange.group ? ` · By ${dateRange.group}` : ''}
              </span>
            </span>
            <ChevronDown className="w-4 h-4 shrink-0" />
          </button>

          {/* Method Filter */}
          <select
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value);
              setPage(1);
            }}
            className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold outline-none cursor-pointer ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <option value="">All Payment Methods</option>
            <option value="__cash__">Cash Payment</option>
            <option value="__online__">All Online QR Methods</option>
            <option value="__direct__">Direct / Category-Only Methods</option>
            {availableMethodNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold outline-none cursor-pointer ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <option value="">All Payment Statuses</option>
            <option value={PAYMENT_STATUS.PENDING_VERIFICATION}>Pending Verification</option>
            <option value={PAYMENT_STATUS.AWAITING_COLLECTION}>Awaiting Collection</option>
            <option value={PAYMENT_STATUS.VERIFIED}>Verified</option>
            <option value={PAYMENT_STATUS.COLLECTED}>Collected</option>
            <option value={PAYMENT_STATUS.REJECTED}>Rejected</option>
          </select>
        </div>

        {/* Active Filter Strip */}
        {hasAnyActiveFilter && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDark
                ? 'bg-[#35261E]/50 border-orange-500/30 text-slate-200'
                : 'bg-[#FFF6E9] border-[#FFDBB0] text-slate-700'
            }`}
          >
            <div>
              {dateRange.from ? formatDayShort(dateRange.from) : 'Start'} –{' '}
              {dateRange.to ? formatDayShort(dateRange.to) : 'Present'} ·{' '}
              <strong>{formatMoney(filteredSummary.amount, currency)} collected</strong> ·{' '}
              {filteredSummary.collectedCount} paid · Cash {formatMoney(filteredSummary.cash, currency)} · Online{' '}
              {formatMoney(filteredSummary.online, currency)}
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-extrabold text-[#EA580C] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Clear filters</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Transactions Table (Desktop) & Stacked Cards (Mobile) */}
        {paginatedRows.length === 0 ? (
          <div className="py-12 text-center">
            <Wallet className={`w-10 h-10 mx-auto mb-2.5 opacity-40 ${subtleText}`} />
            <p className="text-sm sm:text-base font-extrabold">No payment transactions match your filters.</p>
            <p className={`text-xs sm:text-sm mt-1 ${subtleText}`}>
              Customer checkouts and manually recorded payments will appear here automatically.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
                <thead>
                  <tr
                    className={`border-b text-[11px] uppercase tracking-wider font-bold ${
                      isDark
                        ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                        : 'border-slate-200 text-slate-500 bg-[#F7F9FC]'
                    }`}
                  >
                    <th className="px-3.5 py-3">Transaction ID</th>
                    <th className="px-3.5 py-3">Order / Table</th>
                    <th className="px-3.5 py-3">Customer</th>
                    <th className="px-3.5 py-3">Method</th>
                    <th className="px-3.5 py-3">Amount</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3">Date &amp; Time</th>
                    <th className="px-3.5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {(() => {
                    let prevGroup = '';
                    return paginatedRows.map((r) => {
                      const groupKey = dateRange.group
                        ? getGroupKey(r.payment_at || r.created_at, dateRange.group)
                        : '';
                      const showGroupHeader = Boolean(dateRange.group && groupKey !== prevGroup);
                      if (showGroupHeader) prevGroup = groupKey;
                      const grpSummary = showGroupHeader
                        ? summarizeRows(groupTotalsMap.get(groupKey) || [])
                        : null;

                      const provMeta = getProviderVisualMeta(r.provider_name_snapshot);
                      const isPendingOnline = r.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
                      const isAwaitingCash = r.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
                      const displayAmt = r.verified_amount ?? r.expected_amount ?? 0;

                      return (
                        <React.Fragment key={r.id}>
                          {showGroupHeader && (
                            <tr className={isDark ? 'bg-slate-800/60' : 'bg-[#FFF6E9]/80'}>
                              <td colSpan={8} className="px-3.5 py-2 text-xs font-extrabold text-[#EA580C]">
                                {groupKey} · {grpSummary.collectedCount} collected ·{' '}
                                {formatMoney(grpSummary.amount, currency)}
                              </td>
                            </tr>
                          )}
                          <tr className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'}>
                            <td className="px-3.5 py-3 font-mono font-bold whitespace-nowrap">
                              <div>{r.public_transaction_id}</div>
                              {r.payment_source === PAYMENT_SOURCES.MANUAL_ENTRY && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                                  Manual
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap">
                              <div className="font-mono font-extrabold text-[#EA580C]">
                                {r.order_number || 'Walk-in'}
                              </div>
                              {r.table_number && (
                                <div className={`text-[11px] ${subtleText}`}>{r.table_number}</div>
                              )}
                            </td>
                            <td className="px-3.5 py-3">
                              <div className="font-semibold truncate max-w-[160px]">
                                {r.customer_name || 'Customer'}
                              </div>
                              {r.customer_payment_number && (
                                <div className={`text-[11px] font-mono ${subtleText}`}>
                                  {r.customer_payment_number}
                                </div>
                              )}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap">
                              <div className="inline-flex items-center gap-2 font-bold">
                                {(() => {
                                  const liveLogo = resolveLiveProviderLogo(r, configuredProviders);
                                  if (liveLogo) {
                                    return (
                                      <img
                                        src={resolveMediaUrl(liveLogo)}
                                        alt=""
                                        className="w-7 h-7 rounded-md object-contain"
                                      />
                                    );
                                  }
                                  if (provMeta.logoDataUri) {
                                    return <img src={provMeta.logoDataUri} alt="" className="w-6 h-6 rounded-md" />;
                                  }
                                  return (
                                    <span
                                      className="w-5 h-5 rounded-xs text-[9px] font-extrabold text-white inline-flex items-center justify-center"
                                      style={{ backgroundColor: provMeta.color }}
                                    >
                                      {provMeta.initials}
                                    </span>
                                  );
                                })()}
                                <span>{r.provider_name_snapshot}</span>
                              </div>
                            </td>
                            <td className="px-3.5 py-3 font-mono font-extrabold whitespace-nowrap">
                              {formatMoney(displayAmt, r.currency || currency)}
                            </td>
                            <td className="px-3.5 py-3 whitespace-nowrap">
                              <PaymentStatusPill status={r.payment_status} />
                            </td>
                            <td className={`px-3.5 py-3 text-xs whitespace-nowrap ${subtleText}`}>
                              {formatPaymentDateTime(r.payment_at || r.created_at)}
                            </td>
                            <td className="px-3.5 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setActiveReviewPayment(r)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                  isPendingOnline
                                    ? 'bg-[#EA580C] hover:bg-[#D44E06] text-white'
                                    : isAwaitingCash
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    : isDark
                                    ? 'border border-slate-700 text-slate-200 hover:bg-slate-800'
                                    : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {isPendingOnline ? (
                                  <>
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>Verify</span>
                                  </>
                                ) : isAwaitingCash ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Collect</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Details</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        </React.Fragment>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>

            {/* Mobile App-Style Payment Cards (Zero horizontal table scrolling) */}
            <div className="md:hidden space-y-3">
              {paginatedRows.map((r) => {
                const provMeta = getProviderVisualMeta(r.provider_name_snapshot);
                const isPendingOnline = r.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
                const isAwaitingCash = r.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
                const displayAmt = r.verified_amount ?? r.expected_amount ?? 0;

                return (
                  <div
                    key={r.id}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                      isDark ? 'bg-slate-900/50 border-slate-700/80' : 'bg-[#F7F9FC] border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs font-bold flex items-center gap-1.5">
                          <span>{r.public_transaction_id}</span>
                          {r.payment_source === PAYMENT_SOURCES.MANUAL_ENTRY && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                              Manual
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-extrabold text-[#EA580C] font-mono mt-0.5">
                          {r.order_number || 'Walk-in Payment'}
                          {r.table_number ? ` · ${r.table_number}` : ''}
                        </div>
                      </div>
                      <PaymentStatusPill status={r.payment_status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        {(() => {
                          const liveLogo = resolveLiveProviderLogo(r, configuredProviders);
                          if (liveLogo) {
                            return (
                              <img
                                src={resolveMediaUrl(liveLogo)}
                                alt=""
                                className="w-5 h-5 rounded-xs object-contain bg-white border border-slate-200 p-0.5"
                              />
                            );
                          }
                          if (provMeta.logoDataUri) {
                            return <img src={provMeta.logoDataUri} alt="" className="w-5 h-5 rounded-xs" />;
                          }
                          return (
                            <span
                              className="w-5 h-5 rounded-xs text-[9px] font-extrabold text-white inline-flex items-center justify-center"
                              style={{ backgroundColor: provMeta.color }}
                            >
                              {provMeta.initials}
                            </span>
                          );
                        })()}
                        <span>{r.provider_name_snapshot}</span>
                      </div>
                      <strong className="font-mono text-base font-extrabold">
                        {formatMoney(displayAmt, r.currency || currency)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={subtleText}>{formatPaymentDateTime(r.payment_at || r.created_at)}</span>
                      <button
                        type="button"
                        onClick={() => setActiveReviewPayment(r)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          isPendingOnline
                            ? 'bg-[#EA580C] text-white'
                            : isAwaitingCash
                            ? 'bg-emerald-600 text-white'
                            : isDark
                            ? 'border border-slate-700 bg-slate-800 text-slate-200'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {isPendingOnline ? 'Verify Payment' : isAwaitingCash ? 'Mark Collected' : 'View Details'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs ${subtleText}`}>
          <div className="flex items-center gap-3 flex-wrap">
            <span>
              {filteredPayments.length === 0
                ? '0 transactions'
                : `${(currentPage - 1) * pageSize + 1}–${Math.min(
                    currentPage * pageSize,
                    filteredPayments.length
                  )} of ${filteredPayments.length} transaction${filteredPayments.length === 1 ? '' : 's'}`}
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className={`px-2 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {[10, 25, 50, 100].map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>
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
            <span className="px-2 font-bold">
              Page {currentPage} of {totalPages}
            </span>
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
      </div>
      </div>

      {/* Date Range & Grouping Modal */}
      {isFilterModalOpen && (
        <DateFilterModal
          isDark={isDark}
          currency={currency}
          draft={filterDraft}
          setDraft={setFilterDraft}
          previewRows={filterPaymentsList(filterDraft)}
          onReset={() => setFilterDraft({ from: '', to: '', label: 'All Dates', group: '' })}
          onClose={() => setIsFilterModalOpen(false)}
          onApply={() => {
            setDateRange(filterDraft);
            setPage(1);
            setIsFilterModalOpen(false);
          }}
        />
      )}

      {/* Record Manual / Walk-In Payment Modal */}
      {isRecordModalOpen && (
        <RecordManualPaymentModal
          isDark={isDark}
          restaurantId={restaurantId}
          actorName={actorName}
          currency={currency}
          configuredProviders={configuredProviders}
          orders={orders}
          existingPayments={customerPayments}
          tableCount={tableCount}
          onClose={() => setIsRecordModalOpen(false)}
          onSaved={async (savedRow) => {
            setIsRecordModalOpen(false);
            onRefresh && (await onRefresh());
            showToast(`Payment saved · ${savedRow.public_transaction_id}`);
          }}
        />
      )}

      {/* Verify / View Details Modal */}
      <CustomerPaymentReviewModal
        payment={activeReviewPayment}
        isDark={isDark}
        currency={currency}
        restaurantId={restaurantId}
        actorName={actorName}
        configuredProviders={configuredProviders}
        onClose={() => setActiveReviewPayment(null)}
        onSuccess={async (_updated, action) => {
          onRefresh && (await onRefresh());
          showToast(
            action === 'verified'
              ? 'Payment verified successfully'
              : action === 'collected'
              ? 'Cash payment marked as collected'
              : 'Payment rejected'
          );
        }}
        onViewOrder={(pay) => {
          const found = (orders || []).find(
            (o) =>
              (pay.order_id && String(o.id) === String(pay.order_id)) ||
              (pay.order_number && String(o.orderNumber || o.order_number) === String(pay.order_number))
          );
          setLinkedOrderPreview({ payment: pay, order: found || null });
          setActiveReviewPayment(null);
        }}
      />

      {/* Linked Order Quick Preview Modal */}
      {linkedOrderPreview && (
        <div
          className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLinkedOrderPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${surfaceCls}`}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#EA580C]" />
                <h3 className="text-base font-extrabold font-mono text-[#EA580C]">
                  {linkedOrderPreview.payment.order_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLinkedOrderPreview(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {linkedOrderPreview.order?.items?.length > 0 ? (
              <div className="space-y-2 mb-4 max-h-60 overflow-y-auto text-xs sm:text-sm">
                {linkedOrderPreview.order.items.map((it, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/60 dark:border-slate-800">
                    <span>
                      {it.quantity || 1}x {it.name || it.title}
                    </span>
                    <span className="font-mono font-bold">
                      {formatMoney(it.price || 0, currency)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs mb-4 ${subtleText}`}>
                Order linked to {linkedOrderPreview.payment.table_number || 'Customer QR'}.
              </p>
            )}

            <div className="flex items-center justify-between text-xs sm:text-sm py-2 border-t border-slate-200 dark:border-slate-700 font-bold">
              <span>Order Total</span>
              <span className="font-mono text-[#EA580C]">
                {formatMoney(
                  linkedOrderPreview.order?.totalAmount ?? linkedOrderPreview.payment.expected_amount,
                  currency
                )}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = linkedOrderPreview.payment;
                  setLinkedOrderPreview(null);
                  setActiveReviewPayment(p);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Back to Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DateFilterModal({
  isDark,
  currency,
  draft,
  setDraft,
  previewRows,
  onReset,
  onClose,
  onApply
}) {
  const todayStr = getLocalDateStr();
  const yesterdayStr = shiftDateStr(todayStr, -1);
  const presets = [
    { label: 'All Dates', from: '', to: '' },
    { label: 'Today', from: todayStr, to: todayStr },
    { label: 'Yesterday', from: yesterdayStr, to: yesterdayStr },
    { label: 'Specific Date', from: draft.from || todayStr, to: draft.from || todayStr },
    { label: 'This Week', from: getWeekStartStr(todayStr), to: todayStr },
    { label: 'Last 7 Days', from: shiftDateStr(todayStr, -6), to: todayStr },
    { label: 'This Month', from: `${todayStr.slice(0, 7)}-01`, to: todayStr },
    { label: 'Last 30 Days', from: shiftDateStr(todayStr, -29), to: todayStr },
    { label: 'This Year', from: `${todayStr.slice(0, 4)}-01-01`, to: todayStr },
    {
      label: 'Custom Range',
      from: draft.from || shiftDateStr(todayStr, -6),
      to: draft.to || todayStr
    }
  ];

  const isInvalid = Boolean(draft.from && draft.to && draft.from > draft.to);
  const previewStats = summarizeRows(previewRows);

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl max-h-[90dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#182134] border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[#EA580C]" />
            <h3 className="text-base font-extrabold">Filter Payment History</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              Date Range
            </div>
            <div className="grid grid-cols-2 gap-2">
              {presets.map((p) => {
                const chosen = draft.label === p.label;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        label: p.label,
                        from: p.from,
                        to: p.to
                      }))
                    }
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer text-left ${
                      chosen
                        ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] dark:text-orange-300'
                        : isDark
                        ? 'border-slate-700 bg-slate-900/50 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {draft.label !== 'All Dates' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">
                  {draft.label === 'Specific Date' ? 'Date' : 'From'}
                </label>
                <input
                  type="date"
                  value={draft.from}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      from: val,
                      to: prev.label === 'Specific Date' ? val : prev.to,
                      label: prev.label === 'Specific Date' ? 'Specific Date' : 'Custom Range'
                    }));
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                  }`}
                />
              </div>

              {draft.label !== 'Specific Date' && (
                <div>
                  <label className="text-xs font-bold block mb-1">To</label>
                  <input
                    type="date"
                    value={draft.to}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        to: e.target.value,
                        label: 'Custom Range'
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              Group By
            </div>
            <div className="grid grid-cols-4 gap-2">
              {['Day', 'Week', 'Month', 'Year'].map((g) => {
                const chosen = draft.group === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, group: prev.group === g ? '' : g }))
                    }
                    className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      chosen
                        ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-[#EA580C] dark:text-orange-300'
                        : isDark
                        ? 'border-slate-700 bg-slate-900/50 text-slate-300'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border text-xs ${
              isInvalid
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-500 font-bold'
                : isDark
                ? 'bg-slate-900/50 border-slate-700 text-slate-300'
                : 'bg-[#FFF6E9] border-[#FFDBB0] text-slate-700'
            }`}
          >
            {isInvalid
              ? 'Choose an end date on or after the start date.'
              : `${previewStats.collectedCount} successful payment${
                  previewStats.collectedCount === 1 ? '' : 's'
                } · Total ${formatMoney(previewStats.amount, currency)} (Cash ${formatMoney(
                  previewStats.cash,
                  currency
                )} · Online ${formatMoney(previewStats.online, currency)})`}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onReset}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={isInvalid}
            onClick={onApply}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF7102] to-[#ED5100] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}

function RecordManualPaymentModal({
  isDark,
  restaurantId,
  actorName,
  currency,
  configuredProviders = [],
  orders = [],
  existingPayments = [],
  tableCount = 12,
  onClose,
  onSaved
}) {
  const activeProviders = useMemo(
    () => (configuredProviders || []).filter((p) => p && !p.is_archived && p.is_active !== false),
    [configuredProviders]
  );

  // Orders that have valid items and do NOT already have an active (non-rejected) payment
  const unpaidOrders = useMemo(() => {
    const paidOrderIds = new Set();
    const paidOrderNumbers = new Set();
    (existingPayments || []).forEach((p) => {
      if (p.payment_status !== PAYMENT_STATUS.REJECTED) {
        if (p.order_id) paidOrderIds.add(String(p.order_id));
        if (p.order_number) paidOrderNumbers.add(String(p.order_number));
      }
    });
    return (orders || [])
      .filter((o) => Array.isArray(o.items) && o.items.length > 0 && o.orderStatus !== 'cancelled')
      .filter(
        (o) =>
          !paidOrderIds.has(String(o.id)) &&
          !(o.orderNumber && paidOrderNumbers.has(String(o.orderNumber)))
      );
  }, [orders, existingPayments]);

  const [mode, setMode] = useState('walkin'); // 'walkin' | 'order'
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');

  const [methodKey, setMethodKey] = useState('__cash__'); // '__cash__' | provider.id | '__custom_online__'
  const [customProviderName, setCustomProviderName] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentAt, setPaymentAt] = useState(() => getLocalDateTimeInputStr());
  const [customerPaymentNumber, setCustomerPaymentNumber] = useState('');
  const [externalTransactionId, setExternalTransactionId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [verifiedNow, setVerifiedNow] = useState(false);
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isCash = methodKey === '__cash__';
  const pickedProvider = useMemo(
    () => activeProviders.find((p) => p.id === methodKey) || null,
    [activeProviders, methodKey]
  );

  const matchingOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return unpaidOrders.slice(0, 8);
    return unpaidOrders
      .filter(
        (o) =>
          String(o.orderNumber || '').toLowerCase().includes(q) ||
          String(o.tableNumber || '').toLowerCase().includes(q) ||
          String(o.customerName || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [unpaidOrders, orderSearch]);

  const handleSelectOrder = (ord) => {
    setSelectedOrder(ord);
    setMode('order');
    setOrderSearch(ord.orderNumber);
    setAmount(Number(ord.totalAmount || 0).toFixed(2));
    setCustomerName(ord.customerName || '');
    setTableNumber(ord.tableNumber || '');
  };

  const handleScreenshotUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (!ACCEPTED_SCREENSHOT_TYPES.includes(file.type)) {
      setErrorMsg('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setErrorMsg('Screenshot must be 5 MB or smaller.');
      return;
    }
    setIsUploading(true);
    try {
      const raw = await readFileAsDataUrl(file);
      let optimizedDataUrl = raw;
      if (file.size > 2 * 1024 * 1024) {
        try {
          const compressed = await compressImage(raw, { maxWidth: 2000, maxHeight: 4000, quality: 0.96 });
          optimizedDataUrl =
            typeof compressed === 'string'
              ? compressed || raw
              : compressed?.dataUrl || raw;
        } catch {
          optimizedDataUrl = raw;
        }
      }
      const res = await uploadMediaFile(optimizedDataUrl, {
        filename: `manual_pay_${Date.now()}`,
        folder: 'payment-evidence'
      });
      setScreenshotUrl(res.url);
      setScreenshotName(file.name);
    } catch (err) {
      setErrorMsg(err.message || 'Could not process screenshot.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving || isUploading) return;
    setErrorMsg('');
    setIsSaving(true);
    try {
      const saved = await recordManualStaffPayment({
        restaurantId,
        mode,
        order: mode === 'order' ? selectedOrder : null,
        tableNumber,
        customerName,
        amount: mode === 'order' ? selectedOrder?.totalAmount : Number(amount),
        currency,
        paymentType: isCash ? PAYMENT_TYPES.CASH : PAYMENT_TYPES.ONLINE_QR,
        provider: pickedProvider,
        customProviderName: methodKey === '__custom_online__' ? customProviderName : '',
        customerPaymentNumber,
        externalTransactionId,
        paymentScreenshotUrl: screenshotUrl || null,
        paymentAt,
        verifiedNow,
        note,
        recordedBy: actorName
      });
      onSaved && onSaved(saved);
    } catch (err) {
      setErrorMsg(err.message || 'Could not save manual payment.');
    } finally {
      setIsSaving(false);
    }
  };

  const tableOptions = Array.from({ length: Math.max(1, Number(tableCount || 12)) }, (_, i) => {
    const label = `Table ${String(i + 1).padStart(2, '0')}`;
    return label;
  });

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => !isSaving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl max-h-[92dvh] overflow-y-auto ${
          isDark
            ? 'bg-[#182134] border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h3 className="text-base font-extrabold leading-tight">Record Payment</h3>
              <p className="text-xs text-slate-500">Add a payment received by the restaurant</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          {/* Mode Toggle: Walk-in vs Order-linked */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setMode('walkin');
                setSelectedOrder(null);
                setOrderSearch('');
              }}
              className={`py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                mode === 'walkin'
                  ? 'bg-[#EA580C] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Walk-in Payment
            </button>
            <button
              type="button"
              onClick={() => setMode('order')}
              className={`py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                mode === 'order'
                  ? 'bg-[#EA580C] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Link to DGM Order ({unpaidOrders.length})
            </button>
          </div>

          {/* Unpaid DGM Order Picker */}
          {mode === 'order' && (
            <div className="space-y-2">
              <label className="text-xs font-bold block">Select Unpaid DGM Order *</label>
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  if (selectedOrder && e.target.value !== selectedOrder.orderNumber) {
                    setSelectedOrder(null);
                  }
                }}
                placeholder="Search order ID (e.g. DGM-9420) or table..."
                className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
              {!selectedOrder && (
                <div
                  className={`max-h-36 overflow-y-auto rounded-xl border divide-y ${
                    isDark
                      ? 'bg-slate-900 border-slate-700 divide-slate-800'
                      : 'bg-slate-50 border-slate-200 divide-slate-200'
                  }`}
                >
                  {matchingOrders.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500">
                      No matching unpaid DGM orders found.
                    </div>
                  ) : (
                    matchingOrders.map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => handleSelectOrder(ord)}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-orange-500/10 cursor-pointer"
                      >
                        <span className="font-mono font-bold text-[#EA580C]">
                          {ord.orderNumber} · {ord.tableNumber || 'Customer QR'}
                        </span>
                        <span className="font-mono font-extrabold">
                          {formatMoney(ord.totalAmount || 0, currency)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Customer & Table */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">
                Customer Name <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input
                type="text"
                readOnly={mode === 'order' && Boolean(selectedOrder)}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in customer"
                maxLength={60}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="text-xs font-bold block mb-1">
                Table <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <select
                disabled={mode === 'order' && Boolean(selectedOrder)}
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              >
                <option value="">Walk-in / Counter</option>
                {tableOptions.map((tbl) => (
                  <option key={tbl} value={tbl}>
                    {tbl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment Method Selection */}
          <div>
            <label className="text-xs font-bold block mb-1.5">
              Payment Method <span className="text-[#EA580C]">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMethodKey('__cash__')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  methodKey === '__cash__'
                    ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-[#EA580C]'
                    : isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-300'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Cash</span>
              </button>

              {activeProviders.map((prov) => (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => setMethodKey(prov.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    methodKey === prov.id
                      ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-[#EA580C]'
                      : isDark
                      ? 'border-slate-700 bg-slate-900 text-slate-300'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{prov.provider_name}</span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setMethodKey('__custom_online__')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  methodKey === '__custom_online__'
                    ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-[#EA580C]'
                    : isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-300'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Other Online</span>
              </button>
            </div>
          </div>

          {methodKey === '__custom_online__' && (
            <div>
              <label className="text-xs font-bold block mb-1">
                Online Provider Name <span className="text-[#EA580C]">*</span>
              </label>
              <input
                type="text"
                required
                value={customProviderName}
                onChange={(e) => setCustomProviderName(e.target.value)}
                placeholder="e.g. bKash, Nagad, PayPay, UPI, Card Terminal"
                maxLength={60}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
            </div>
          )}

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">
                Amount Received ({currency}) <span className="text-[#EA580C]">*</span>
              </label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                readOnly={mode === 'order' && Boolean(selectedOrder)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={`w-full px-3 py-2 rounded-xl border text-xs font-mono font-bold ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="text-xs font-bold block mb-1">
                Payment Date &amp; Time <span className="text-[#EA580C]">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={paymentAt}
                onChange={(e) => setPaymentAt(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
            </div>
          </div>

          {/* Online-only details */}
          {!isCash && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold block mb-1">
                    Customer Payment Number <span className="text-[#EA580C]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customerPaymentNumber}
                    onChange={(e) => setCustomerPaymentNumber(e.target.value)}
                    placeholder="Customer account / phone"
                    maxLength={80}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1">
                    Provider Trx ID <span className="font-normal text-slate-500">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={externalTransactionId}
                    onChange={(e) => setExternalTransactionId(e.target.value)}
                    placeholder="Enter Trx ID"
                    maxLength={60}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono uppercase ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold block mb-1">
                  Payment Screenshot <span className="font-normal text-slate-500">(optional)</span>
                </label>
                {screenshotUrl ? (
                  <div className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={resolveMediaUrl(screenshotUrl)}
                        alt="Proof"
                        className="w-10 h-10 rounded object-cover"
                      />
                      <span className="text-xs font-bold truncate">{screenshotName || 'Screenshot'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotUrl('');
                        setScreenshotName('');
                      }}
                      className="p-1.5 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label
                    className={`px-3 py-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-slate-300'
                        : 'border-slate-300 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Upload className="w-4 h-4 text-[#EA580C]" />
                    <span>{isUploading ? 'Uploading...' : 'Upload screenshot (JPG, PNG, WebP)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleScreenshotUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedNow}
                  onChange={(e) => setVerifiedNow(e.target.checked)}
                  className="mt-0.5 accent-[#EA580C]"
                />
                <span>
                  <strong className="block">I verified this payment in the merchant account.</strong>
                  <span className="text-slate-500">Leave unchecked to save as Pending Verification.</span>
                </span>
              </label>
            </>
          )}

          <div>
            <label className="text-xs font-bold block mb-1">
              Note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder="Optional payment note..."
              className={`w-full px-3 py-2 rounded-xl border text-xs ${
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300'
              }`}
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isUploading}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF7102] to-[#ED5100] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Payment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
