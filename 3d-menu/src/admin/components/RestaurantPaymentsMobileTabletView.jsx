import React, { useState } from 'react';
import {
  Wallet,
  Calendar,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Download,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  X,
  LayoutGrid,
  ShoppingBag,
  CreditCard,
  Coins,
  Megaphone
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  formatMoney,
  getProviderVisualMeta,
  resolveLiveProviderLogo
} from '../../data/customerPaymentService';
import { PaymentStatusPill, formatPaymentDateTime } from './CustomerPaymentReviewModal';
import './dashboardMobileTablet.css';
import './paymentsMobileTablet.css';

function getLocalDateStr(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDateStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return getLocalDateStr(new Date(y, m - 1, d + deltaDays));
}

function buildPresetRange(preset) {
  const today = getLocalDateStr();
  if (preset === 'today') return { from: today, to: today, label: 'Today', group: '' };
  if (preset === 'yesterday') {
    const y = shiftDateStr(today, -1);
    return { from: y, to: y, label: 'Yesterday', group: '' };
  }
  if (preset === '7d') return { from: shiftDateStr(today, -6), to: today, label: 'Last 7 Days', group: '' };
  if (preset === '30d') return { from: shiftDateStr(today, -29), to: today, label: 'Last 30 Days', group: '' };
  return { from: '', to: '', label: 'All Dates', group: '' };
}

function detectPresetKey(dateRange) {
  if (!dateRange?.from && !dateRange?.to) return 'all';
  if (dateRange.label === 'Today') return 'today';
  if (dateRange.label === 'Yesterday') return 'yesterday';
  if (dateRange.label === 'Last 7 Days') return '7d';
  if (dateRange.label === 'Last 30 Days') return '30d';
  return 'custom';
}

function ProviderLogoBadge({ payment, configuredProviders }) {
  const liveLogo = resolveLiveProviderLogo(payment, configuredProviders);
  const provMeta = getProviderVisualMeta(payment?.provider_name_snapshot);
  const nameLower = String(payment?.provider_name_snapshot || '').toLowerCase();
  const cls =
    payment?.payment_type === PAYMENT_TYPES.CASH || nameLower.includes('cash')
      ? 'is-cash'
      : nameLower.includes('bkash')
      ? 'is-bk'
      : '';

  return (
    <span className={`pm-pay-logo ${cls}`}>
      {liveLogo ? (
        <img src={resolveMediaUrl(liveLogo)} alt="" />
      ) : provMeta.logoDataUri ? (
        <img src={provMeta.logoDataUri} alt="" />
      ) : (
        provMeta.initials
      )}
    </span>
  );
}

export default function RestaurantPaymentsMobileTabletView({
  currency = '৳',
  isDark = false,
  metrics = { today: { totalAmount: 0, totalCount: 0, cashAmount: 0, cashCount: 0, onlineAmount: 0, onlineCount: 0, cashPct: 0, onlinePct: 0 }, allTime: { totalAmount: 0, totalCount: 0, cashAmount: 0, cashCount: 0, onlineAmount: 0, onlineCount: 0, cashPct: 0, onlinePct: 0 }, pendingVerificationCount: 0 },
  paginatedRows = [],
  totalFiltered = 0,
  filteredSummary = { amount: 0, collectedCount: 0 },
  configuredProviders = [],
  enabledCategories = [],
  searchQuery = '',
  methodFilter = '',
  subMethodFilter = '',
  statusFilter = '',
  dateRange = { from: '', to: '', label: 'All Dates', group: '' },
  hasAnyActiveFilter = false,
  page = 1,
  pageSize = 10,
  totalPages = 1,
  isRefreshing = false,
  settlementDueCount = 0,
  onSearchChange,
  onMethodChange,
  onSubMethodChange,
  onStatusChange,
  onDateRangeChange,
  onResetFilters,
  onPageChange,
  onRefresh,
  onExportCsv,
  onOpenRecord,
  onOpenReview,
  onNavigateTab
}) {
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(dateRange.from || '');
  const [draftTo, setDraftTo] = useState(dateRange.to || '');
  const [draftPreset, setDraftPreset] = useState(detectPresetKey(dateRange));
  const [draftMethod, setDraftMethod] = useState(methodFilter);
  const [draftSubMethod, setDraftSubMethod] = useState(subMethodFilter);
  const [draftStatus, setDraftStatus] = useState(statusFilter);

  const getSubOptionsForCatId = (catId) => {
    if (catId) {
      const found = enabledCategories.find((c) => c.id === catId);
      return found?.subOptions || [];
    }
    const seen = new Set();
    const list = [];
    enabledCategories.forEach((c) => {
      (c.subOptions || []).forEach((s) => {
        const key = String(s.name || '').trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          list.push(s);
        }
      });
    });
    return list;
  };

  const inlineSubOptions = getSubOptionsForCatId(methodFilter);
  const draftSubOptions = getSubOptionsForCatId(draftMethod);

  const openFilterSheet = () => {
    setDraftPreset(detectPresetKey(dateRange));
    setDraftFrom(dateRange.from || '');
    setDraftTo(dateRange.to || '');
    setDraftMethod(methodFilter);
    setDraftSubMethod(subMethodFilter);
    setDraftStatus(statusFilter);
    setFilterSheetOpen(true);
  };

  const applyFilterSheet = () => {
    if (draftPreset === 'custom') {
      onDateRangeChange &&
        onDateRangeChange({
          from: draftFrom,
          to: draftTo,
          label: draftFrom || draftTo ? `${draftFrom || 'Start'} – ${draftTo || 'Now'}` : 'All Dates',
          group: ''
        });
    } else {
      onDateRangeChange && onDateRangeChange(buildPresetRange(draftPreset));
    }
    onMethodChange && onMethodChange(draftMethod);
    onSubMethodChange && onSubMethodChange(draftSubMethod);
    onStatusChange && onStatusChange(draftStatus);
    onPageChange && onPageChange(1);
    setFilterSheetOpen(false);
  };

  const isPendingActive = statusFilter === PAYMENT_STATUS.PENDING_VERIFICATION;
  const activeFilterCount =
    (dateRange.from || dateRange.to ? 1 : 0) +
    (methodFilter ? 1 : 0) +
    (subMethodFilter ? 1 : 0) +
    (statusFilter ? 1 : 0);

  const first = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalFiltered);

  const renderSummaryCard = (title, IconComp, bucket) => {
    const cashPct = bucket.totalAmount > 0 ? bucket.cashPct : 0;
    const onlinePct = bucket.totalAmount > 0 ? bucket.onlinePct : 0;
    return (
      <article className="pm-pay-summary">
        <div className="pm-pay-summary-head">
          <IconComp size={20} />
          <h2>{title}</h2>
          <span>{bucket.totalCount} payment{bucket.totalCount === 1 ? '' : 's'}</span>
        </div>
        <div className="pm-pay-sum">{formatMoney(bucket.totalAmount, currency)}</div>
        <div className="pm-pay-ratio">
          {bucket.totalAmount > 0 && (
            <>
              <div className="pm-pay-ratio-cash" style={{ width: `${cashPct}%` }} />
              <div className="pm-pay-ratio-online" style={{ width: `${onlinePct}%` }} />
            </>
          )}
        </div>
        <div className="pm-pay-split">
          <div>
            <b>Cash ({bucket.cashCount})</b>
            <strong>{formatMoney(bucket.cashAmount, currency)}</strong>
          </div>
          <div>
            <b>Online ({bucket.onlineCount})</b>
            <strong>{formatMoney(bucket.onlineAmount, currency)}</strong>
          </div>
        </div>
      </article>
    );
  };

  const bottomNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'orders', label: 'Order Manage', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard, active: true },
    {
      id: 'settlement',
      label: 'Settlement',
      icon: Coins,
      badge: settlementDueCount > 0 ? settlementDueCount : null
    },
    { id: 'digital-ads', label: 'Digital Ads', icon: Megaphone }
  ];

  return (
    <div className={`pm-pay-mt ${isDark ? '' : 'pm-pay-mt--light'}`}>
      {/* Toolbar Row */}
      <div className="pm-pay-toolbar">
        <button
          type="button"
          className="pm-pay-outline pm-pay-amber"
          aria-pressed={isPendingActive}
          onClick={() => {
            onStatusChange && onStatusChange(isPendingActive ? '' : PAYMENT_STATUS.PENDING_VERIFICATION);
            onPageChange && onPageChange(1);
          }}
        >
          Pending ({metrics.pendingVerificationCount})
        </button>

        <button
          type="button"
          className="pm-pay-outline"
          disabled={isRefreshing}
          onClick={() => onRefresh && onRefresh()}
          aria-label="Refresh"
        >
          <RefreshCw size={17} className={isRefreshing ? 'animate-spin' : ''} />
          <span className="pm-pay-hide-xs">Refresh</span>
        </button>

        <button
          type="button"
          className="pm-pay-outline"
          disabled={totalFiltered === 0}
          onClick={() => onExportCsv && onExportCsv()}
          aria-label="Export CSV"
        >
          <Download size={17} />
          <span className="pm-pay-hide-xs">Export CSV</span>
        </button>

        <button
          type="button"
          className="pm-pay-primary"
          onClick={() => onOpenRecord && onOpenRecord()}
        >
          <Plus size={17} />
          <span>Record Payment</span>
        </button>
      </div>

      {/* 2 Summary Cards */}
      <section className="pm-pay-summary-grid" aria-label="Collections">
        {renderSummaryCard('Collected Today', Calendar, metrics.today)}
        {renderSummaryCard('All-Time Collected', Wallet, metrics.allTime)}
      </section>

      {/* Filter & Results Panel */}
      <section className="pm-pay-panel">
        <div className="pm-pay-tools">
          <label className="pm-pay-search">
            <Search size={17} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange && onSearchChange(e.target.value);
                onPageChange && onPageChange(1);
              }}
              placeholder="Search ID, order, customer..."
              aria-label="Search ID, order, customer, phone or reference"
            />
          </label>

          <button
            type="button"
            className={`pm-pay-outline pm-pay-filter-btn ${activeFilterCount > 0 ? 'is-active' : ''}`}
            onClick={openFilterSheet}
            aria-label="Payment filters"
          >
            <SlidersHorizontal size={18} />
          </button>

          <div className="pm-pay-selectors">
            <div className="pm-pay-select-wrap">
              <select
                className="pm-pay-select"
                value={detectPresetKey(dateRange)}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    openFilterSheet();
                  } else {
                    onDateRangeChange && onDateRangeChange(buildPresetRange(val));
                    onPageChange && onPageChange(1);
                  }
                }}
                aria-label="Date range"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                {detectPresetKey(dateRange) === 'custom' && (
                  <option value="custom">{dateRange.label}</option>
                )}
              </select>
              <ChevronDown size={14} className="pm-pay-select-arrow" />
            </div>

            <div className="pm-pay-select-wrap">
              <select
                className="pm-pay-select"
                value={methodFilter}
                onChange={(e) => {
                  onMethodChange && onMethodChange(e.target.value);
                  onSubMethodChange && onSubMethodChange('');
                  onPageChange && onPageChange(1);
                }}
                aria-label="Payment method"
              >
                <option value="">All Methods</option>
                {enabledCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pm-pay-select-arrow" />
            </div>

            {inlineSubOptions.length > 0 && (
              <div className="pm-pay-select-wrap">
                <select
                  className="pm-pay-select"
                  value={subMethodFilter}
                  onChange={(e) => {
                    onSubMethodChange && onSubMethodChange(e.target.value);
                    onPageChange && onPageChange(1);
                  }}
                  aria-label="Sub-payment method"
                >
                  <option value="">All Sub-Methods</option>
                  {inlineSubOptions.map((sub) => (
                    <option key={sub.id} value={String(sub.name || '').trim().toLowerCase()}>
                      {sub.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pm-pay-select-arrow" />
              </div>
            )}

            <div className="pm-pay-select-wrap">
              <select
                className="pm-pay-select"
                value={statusFilter}
                onChange={(e) => {
                  onStatusChange && onStatusChange(e.target.value);
                  onPageChange && onPageChange(1);
                }}
                aria-label="Payment status"
              >
                <option value="">All Statuses</option>
                <option value={PAYMENT_STATUS.PENDING_VERIFICATION}>Pending Verification</option>
                <option value={PAYMENT_STATUS.AWAITING_COLLECTION}>Awaiting Collection</option>
                <option value={PAYMENT_STATUS.VERIFIED}>Verified</option>
                <option value={PAYMENT_STATUS.COLLECTED}>Collected</option>
                <option value={PAYMENT_STATUS.REJECTED}>Rejected</option>
              </select>
              <ChevronDown size={14} className="pm-pay-select-arrow" />
            </div>
          </div>
        </div>

        {/* Active Filter Scope Bar */}
        {hasAnyActiveFilter && (
          <div className="pm-pay-scope">
            <span>
              {totalFiltered} result{totalFiltered === 1 ? '' : 's'} ·{' '}
              <strong>{formatMoney(filteredSummary.amount, currency)}</strong> collected
            </span>
            <button type="button" onClick={() => onResetFilters && onResetFilters()}>
              Reset
            </button>
          </div>
        )}

        {/* Empty or List */}
        {paginatedRows.length === 0 ? (
          <div className="pm-pay-empty">
            <Wallet size={30} style={{ margin: '0 auto 8px', opacity: 0.45 }} />
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--fg)' }}>No payment transactions found.</p>
            <p style={{ margin: '4px 0 0', fontSize: 12.5 }}>
              Customer checkouts and recorded payments will appear here.
            </p>
            {hasAnyActiveFilter && (
              <button
                type="button"
                className="pm-pay-outline"
                style={{ marginTop: 12 }}
                onClick={() => onResetFilters && onResetFilters()}
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile & Portrait Tablet Compact Clickable Cards */}
            <div className="pm-pay-cards">
              {paginatedRows.map((r) => {
                const displayAmt = r.verified_amount ?? r.expected_amount ?? 0;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="pm-pay-tx"
                    onClick={() => onOpenReview && onOpenReview(r)}
                  >
                    <ProviderLogoBadge payment={r} configuredProviders={configuredProviders} />
                    <div className="pm-pay-tx-body">
                      <strong>{r.provider_name_snapshot || 'Payment'}</strong>
                      <small>
                        {r.order_number || 'Walk-in'}
                        {r.table_number ? ` · ${r.table_number}` : ''}
                      </small>
                      <small>{formatPaymentDateTime(r.payment_at || r.created_at)}</small>
                    </div>
                    <div className="pm-pay-tx-end">
                      <strong>{formatMoney(displayAmt, r.currency || currency)}</strong>
                      <PaymentStatusPill status={r.payment_status} />
                    </div>
                    <ChevronRight size={17} className="pm-pay-tx-chev" />
                  </button>
                );
              })}
            </div>

            {/* Landscape Tablet Table */}
            <div className="pm-pay-table-wrap">
              <table className="pm-pay-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Order / Table</th>
                    <th>Method</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date &amp; Time</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.map((r) => {
                    const displayAmt = r.verified_amount ?? r.expected_amount ?? 0;
                    const isPending = r.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
                    const isAwaiting = r.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
                    return (
                      <tr key={r.id}>
                        <td className="pm-pay-table-id">{r.public_transaction_id}</td>
                        <td>
                          <div className="pm-pay-table-order">{r.order_number || 'Walk-in'}</div>
                          {r.table_number && (
                            <div style={{ fontSize: 11.5, color: 'var(--dim)' }}>{r.table_number}</div>
                          )}
                        </td>
                        <td>
                          <div className="pm-pay-method-cell">
                            <ProviderLogoBadge payment={r} configuredProviders={configuredProviders} />
                            <span>{r.provider_name_snapshot}</span>
                          </div>
                        </td>
                        <td style={{ fontWeight: 800, color: 'var(--fg)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                          {formatMoney(displayAmt, r.currency || currency)}
                        </td>
                        <td><PaymentStatusPill status={r.payment_status} /></td>
                        <td style={{ color: 'var(--dim)', fontSize: 12, whiteSpace: 'nowrap' }}>
                          {formatPaymentDateTime(r.payment_at || r.created_at)}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`pm-pay-table-btn ${isPending ? 'is-pending' : isAwaiting ? 'is-cash' : ''}`}
                            onClick={() => onOpenReview && onOpenReview(r)}
                          >
                            {isPending ? 'Verify' : isAwaiting ? 'Collect' : 'Details'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="pm-pay-pager">
          <span>
            {totalFiltered === 0 ? '0 transactions' : `Showing ${first}–${last} of ${totalFiltered}`}
          </span>
          <div className="pm-pay-pager-btns">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange && onPageChange(Math.max(1, page - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <strong>{page} / {totalPages}</strong>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange && onPageChange(Math.min(totalPages, page + 1))}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Mobile Payment Filters Bottom Sheet */}
      {filterSheetOpen && (
        <div className="pm-pay-backdrop" onClick={() => setFilterSheetOpen(false)}>
          <div
            className="pm-pay-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Payment filters"
          >
            <div className="pm-pay-modal-head">
              <h3>Payment Filters</h3>
              <button
                type="button"
                className="pm-pay-modal-close"
                onClick={() => setFilterSheetOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <label>
              Date Range
              <select
                className="pm-pay-field"
                value={draftPreset}
                onChange={(e) => setDraftPreset(e.target.value)}
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="custom">Custom Date Range</option>
              </select>
            </label>

            {draftPreset === 'custom' && (
              <div className="pm-pay-pair">
                <label>
                  From
                  <input
                    type="date"
                    className="pm-pay-field"
                    value={draftFrom}
                    onChange={(e) => setDraftFrom(e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    type="date"
                    className="pm-pay-field"
                    value={draftTo}
                    onChange={(e) => setDraftTo(e.target.value)}
                  />
                </label>
              </div>
            )}

            <label>
              Payment Method
              <select
                className="pm-pay-field"
                value={draftMethod}
                onChange={(e) => {
                  setDraftMethod(e.target.value);
                  setDraftSubMethod('');
                }}
              >
                <option value="">All Payment Methods</option>
                {enabledCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </label>

            {draftSubOptions.length > 0 && (
              <label>
                Sub-Payment Method
                <select
                  className="pm-pay-field"
                  value={draftSubMethod}
                  onChange={(e) => setDraftSubMethod(e.target.value)}
                >
                  <option value="">All Sub-Payment Methods</option>
                  {draftSubOptions.map((sub) => (
                    <option key={sub.id} value={String(sub.name || '').trim().toLowerCase()}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              Status
              <select
                className="pm-pay-field"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
              >
                <option value="">All Payment Statuses</option>
                <option value={PAYMENT_STATUS.PENDING_VERIFICATION}>Pending Verification</option>
                <option value={PAYMENT_STATUS.AWAITING_COLLECTION}>Awaiting Collection</option>
                <option value={PAYMENT_STATUS.VERIFIED}>Verified</option>
                <option value={PAYMENT_STATUS.COLLECTED}>Collected</option>
                <option value={PAYMENT_STATUS.REJECTED}>Rejected</option>
              </select>
            </label>

            <div className="pm-pay-modal-foot">
              <button
                type="button"
                className="pm-pay-outline"
                onClick={() => {
                  setDraftPreset('all');
                  setDraftFrom('');
                  setDraftTo('');
                  setDraftMethod('');
                  setDraftSubMethod('');
                  setDraftStatus('');
                  onResetFilters && onResetFilters();
                  setFilterSheetOpen(false);
                }}
              >
                Reset
              </button>
              <button type="button" className="pm-pay-primary" onClick={applyFilterSheet}>
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-Tab Bottom Navigation Bar — Payments Active */}
      <nav className="pm-dash-bottom-nav" aria-label="Quick access">
        <div>
          {bottomNavItems.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`pm-dash-nav-btn${item.active ? ' is-active' : ''}`}
                onClick={() => onNavigateTab && onNavigateTab(item.id)}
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
