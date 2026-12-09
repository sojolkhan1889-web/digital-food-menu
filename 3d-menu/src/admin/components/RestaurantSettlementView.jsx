import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Calendar,
  Coins,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Download,
  Search,
  Eye,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  Receipt,
  FileText,
  Info,
  RotateCcw,
  Home
} from 'lucide-react';
import { formatDhakaDate, formatDhakaDateTime } from '../super/revenueSettlementService';

const formatCurrency = (val) => `৳${Number(val || 0).toFixed(2)}`;

const getStatusBadgeConfig = (cycle) => {
  if (cycle.displayStatus === 'payment_submitted') {
    return {
      label: 'Payment Submitted',
      sub: 'Awaiting verification',
      bg: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60'
    };
  }
  if (cycle.displayStatus === 'payment_rejected') {
    return {
      label: 'Payment Rejected',
      sub: 'Resubmit required',
      bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
    };
  }
  switch (cycle.status) {
    case 'in_progress':
      return {
        label: 'In Progress',
        sub: null,
        bg: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60'
      };
    case 'pending':
      return {
        label: 'Pending',
        sub: `${cycle.graceDaysRemaining}d left`,
        bg: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60'
      };
    case 'overdue':
      return {
        label: 'Overdue',
        sub: `${cycle.daysOverdue} day${cycle.daysOverdue === 1 ? '' : 's'} overdue`,
        bg: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60'
      };
    case 'settled':
      return {
        label: 'Settled',
        sub: cycle.paidLate ? 'Paid Late' : null,
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
      };
    default:
      return {
        label: String(cycle.status || 'Unknown'),
        sub: null,
        bg: 'bg-slate-100 text-slate-700 border-slate-200'
      };
  }
};

const getPaymentStatusBadge = (status) => {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
      };
    case 'pending_verification':
      return {
        label: 'Pending Verification',
        cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60'
      };
    case 'rejected':
      return {
        label: 'Rejected',
        cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800/60'
      };
    case 'reversed':
      return {
        label: 'Reversed',
        cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
      };
    default:
      return {
        label: String(status || 'Unknown'),
        cls: 'bg-slate-100 text-slate-700 border-slate-200'
      };
  }
};

export default function RestaurantSettlementView({
  isDark = false,
  restaurantName = 'Restaurant',
  settlementLifecycle,
  onOpenSettleModal,
  onRefresh
}) {
  const [activeSubTab, setActiveSubTab] = useState('settlements'); // 'settlements' | 'payments'
  const [mobileView, setMobileView] = useState('overview'); // 'overview' | 'settlements' | 'payments'
  const [mobileCyclesExpanded, setMobileCyclesExpanded] = useState(false);
  const [mobilePaymentsExpanded, setMobilePaymentsExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [detailsCycle, setDetailsCycle] = useState(null);
  const [detailsPayment, setDetailsPayment] = useState(null);

  const pageSize = 8;

  const {
    allCycles = [],
    txns = [],
    currentCycle = null,
    totalAccruedFee = 0,
    currentCycleFee = 0,
    totalPayableDue = 0,
    pendingTotal = 0,
    overdueTotal = 0,
    pendingCycles = [],
    overdueCycles = [],
    totalSettledAmount = 0,
    reminderMode = 'none',
    maxDaysOverdue = 0,
    graceDaysRemaining = 3,
    primaryCycle = null,
    pendingVerificationTotal = 0,
    anyRejected = null
  } = settlementLifecycle || {};

  const handleRefreshClick = async () => {
    if (!onRefresh || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setIsRefreshing(false), 350);
    }
  };

  // Filtered Settlement History
  const filteredCycles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCycles.filter((c) => {
      if (q) {
        const matchId = String(c.id || '').toLowerCase().includes(q);
        const matchPeriod = String(c.periodLabel || '').toLowerCase().includes(q);
        if (!matchId && !matchPeriod) return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'payment_submitted' || statusFilter === 'payment_rejected') {
          if (c.displayStatus !== statusFilter) return false;
        } else if (c.status !== statusFilter) {
          return false;
        }
      }
      if (periodFilter === 'current' && c.status !== 'in_progress') return false;
      if (periodFilter === 'past' && c.status === 'in_progress') return false;
      return true;
    });
  }, [allCycles, searchQuery, statusFilter, periodFilter]);

  // Filtered Payment History
  const filteredTxns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return txns.filter((t) => {
      if (q) {
        const matchPayId = String(t.paymentId || '').toLowerCase().includes(q);
        const matchTrx = String(t.transactionRef || '').toLowerCase().includes(q);
        const matchPeriod = String(t.settlementPeriod || '').toLowerCase().includes(q);
        if (!matchPayId && !matchTrx && !matchPeriod) return false;
      }
      if (statusFilter !== 'all' && t.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [txns, searchQuery, statusFilter]);

  const activeRows = activeSubTab === 'settlements' ? filteredCycles : filteredTxns;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = activeRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleExportStatement = () => {
    const headers = [
      'Settlement ID',
      'Settlement Period',
      'Total Bills',
      'Accrued Fee (BDT)',
      'Paid Amount (BDT)',
      'Remaining Balance (BDT)',
      'Due Date',
      'Status',
      'Settled On'
    ];
    const rows = allCycles.map((c) => [
      c.id,
      c.periodLabel,
      c.totalOrders,
      Number(c.accruedFee || 0).toFixed(2),
      Number(c.paidAmount || 0).toFixed(2),
      Number(c.remainingDue || 0).toFixed(2),
      formatDhakaDate(c.paymentDueDate),
      c.paidLate ? `${c.status} (Paid Late)` : c.status,
      c.settledAt ? formatDhakaDate(c.settledAt) : '-'
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${restaurantName.replace(/\s+/g, '_')}_Settlement_Statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadReceipt = (item, type = 'cycle') => {
    const lines =
      type === 'payment'
        ? [
            'PHONEMENU PLATFORM FEE PAYMENT RECEIPT',
            '======================================',
            `Restaurant: ${restaurantName}`,
            `Payment ID: ${item.paymentId}`,
            `Settlement Period: ${item.settlementPeriod}`,
            `Payment Date & Time: ${formatDhakaDateTime(item.paymentDate)}`,
            `Payment Method: ${item.paymentMethod}`,
            `Transaction ID: ${item.transactionRef || '-'}`,
            `Paid Amount: ${formatCurrency(item.amount)}`,
            `Status: ${String(item.status || '').toUpperCase()}`,
            item.notes ? `Notes: ${item.notes}` : ''
          ]
        : [
            'PHONEMENU PLATFORM FEE SETTLEMENT RECEIPT',
            '=========================================',
            `Restaurant: ${restaurantName}`,
            `Settlement ID: ${item.id}`,
            `Settlement Period: ${item.periodLabel}`,
            `Total Bills: ${item.totalOrders}`,
            `Accrued Fee: ${formatCurrency(item.accruedFee)}`,
            `Paid Amount: ${formatCurrency(item.paidAmount)}`,
            `Remaining Balance: ${formatCurrency(item.remainingDue)}`,
            `Due Date: ${formatDhakaDate(item.paymentDueDate)}`,
            `Status: ${String(item.status || '').toUpperCase()}${item.paidLate ? ' (PAID LATE)' : ''}`,
            `Settled On: ${item.settledAt ? formatDhakaDate(item.settledAt) : '-'}`
          ];

    const blob = new Blob([lines.filter(Boolean).join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Receipt_${type === 'payment' ? item.paymentId : item.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const surfaceCard = isDark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-900';

  const subtleText = isDark ? 'text-slate-400' : 'text-slate-500';

  const mobileCardBg = isDark
    ? 'bg-[#192537] border-[#334155] text-[#edf2fa]'
    : 'bg-white border-[#e4e8ed] text-[#101829] shadow-[0_2px_4px_rgba(23,36,59,0.025)]';
  const mobileSubBg = isDark ? 'bg-[#111b2a] border-[#334155]' : 'bg-[#f8fafc] border-[#e4e8ed]';
  const mobileMuted = isDark ? 'text-[#a8b5c8]' : 'text-[#637082]';

  const handleMobileTabSwitch = (nextView) => {
    setMobileView(nextView);
    if (nextView === 'settlements' || nextView === 'payments') {
      setActiveSubTab(nextView);
      setStatusFilter('all');
      setSearchQuery('');
      setPage(1);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const payableCycleCount =
    pendingCycles.filter(c => c.submittableRemaining > 0).length +
    overdueCycles.filter(c => c.submittableRemaining > 0).length;

  const pendingVerificationCount = txns.filter(t => t.status === 'pending_verification').length;

  const mobileKpis = [
    {
      label: 'Total Accrued Fee',
      value: formatCurrency(totalAccruedFee),
      sub: 'All-time platform fees',
      icon: Coins,
      iconColor: 'text-[#ed8a19]',
      valueColor: '',
      subTone: 'slate'
    },
    {
      label: 'Current Cycle Fee',
      value: formatCurrency(currentCycleFee),
      sub: currentCycle?.periodLabel ? `${currentCycle.periodLabel}` : 'Active 7-day cycle',
      icon: Calendar,
      iconColor: 'text-sky-500',
      valueColor: 'text-sky-600 dark:text-sky-400',
      subTone: 'slate'
    },
    {
      label: 'Total Payable Due',
      value: formatCurrency(totalPayableDue),
      sub: 'Pending + overdue',
      icon: Wallet,
      iconColor: 'text-rose-500',
      valueColor: totalPayableDue > 0 ? 'text-rose-600 dark:text-rose-400' : '',
      subTone: totalPayableDue > 0 ? 'red' : 'slate'
    },
    {
      label: 'Pending Settlement',
      value: formatCurrency(pendingTotal),
      sub: `${pendingCycles.length} pending`,
      icon: Clock,
      iconColor: 'text-amber-500',
      valueColor: 'text-amber-600 dark:text-amber-400',
      subTone: pendingCycles.length > 0 ? 'amber' : 'slate'
    },
    {
      label: 'Overdue Settlement',
      value: formatCurrency(overdueTotal),
      sub: `${overdueCycles.length} overdue`,
      icon: AlertTriangle,
      iconColor: 'text-red-500',
      valueColor: overdueTotal > 0 ? 'text-red-600 dark:text-red-400' : '',
      subTone: overdueCycles.length > 0 ? 'red' : 'slate'
    },
    {
      label: 'Total Settled',
      value: formatCurrency(totalSettledAmount),
      sub: 'Verified payments',
      icon: CheckCircle2,
      iconColor: 'text-[#00845c] dark:text-[#61dfb0]',
      valueColor: 'text-[#00845c] dark:text-[#61dfb0]',
      subTone: 'green'
    }
  ];

  const mobileVisibleCycles = mobileCyclesExpanded ? filteredCycles : filteredCycles.slice(0, 6);
  const mobileVisibleTxns = mobilePaymentsExpanded ? filteredTxns : filteredTxns.slice(0, 6);

  return (
    <div className="space-y-5">
      {/* =================================================================== */}
      {/* MOBILE APP LAYOUT (< 768px) — Matches Digital Ads Mobile Experience */}
      {/* =================================================================== */}
      <div className="md:hidden pb-[88px]">
        {/* Mobile Tab 1: Overview */}
        {mobileView === 'overview' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <div className="grid grid-cols-2 gap-2 mb-[10px]">
              <button
                type="button"
                onClick={handleRefreshClick}
                className={`min-h-[40px] px-3 rounded-[9px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${mobileCardBg}`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-orange-500' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleExportStatement}
                className={`min-h-[40px] px-3 rounded-[9px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${mobileCardBg}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {totalPayableDue > 0 && (
              <button
                type="button"
                onClick={() => onOpenSettleModal && onOpenSettleModal(primaryCycle?.id || '')}
                className="w-full min-h-[44px] rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white font-semibold text-[14px] inline-flex items-center justify-center gap-2 mb-[11px] cursor-pointer active:scale-[0.99] transition-transform shadow-xs"
              >
                <Wallet className="w-4 h-4" />
                <span>Settle Due · {formatCurrency(totalPayableDue)}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {/* Mobile Contextual Banners */}
            {pendingVerificationTotal > 0 && (
              <div className="rounded-[11px] p-[13px] mb-[10px] bg-gradient-to-r from-[#1D63D0] via-[#1351B4] to-[#0B3C91] text-white shadow-xs">
                <div className="flex items-start gap-2.5">
                  <div className="p-1.5 rounded-[8px] bg-white/15 shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[14px] font-bold leading-snug">Thank you for submitting your payment!</h3>
                    <p className="text-[11px] text-blue-100 mt-0.5">We are verifying your transaction · Awaiting verification</p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/20 mt-2.5 pt-2">
                  <div>
                    <small className="block text-[10px] text-blue-100">Submitted amount</small>
                    <strong className="text-[19px] font-bold font-mono">{formatCurrency(pendingVerificationTotal)}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMobileTabSwitch('payments')}
                    className="px-3 min-h-[36px] rounded-[8px] bg-white text-[#0F172A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View submission</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {pendingCycles
              .filter(c => c.submittableRemaining > 0)
              .map(cycle => (
                <div
                  key={`m_pending_${cycle.id}`}
                  className="rounded-[11px] p-[13px] mb-[10px] bg-gradient-to-r from-[#FACC15] via-[#FBBF24] to-[#F59E0B] text-[#0F172A] shadow-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-[8px] bg-black/10 shrink-0">
                      <Clock className="w-4 h-4 text-[#0F172A]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-bold leading-snug">Platform fee payment pending</h3>
                      <p className="text-[11px] text-[#0F172A]/85 mt-0.5">
                        {cycle.periodLabel ? `${cycle.periodLabel} · ` : ''}Due {formatDhakaDate(cycle.paymentDueDate)} ·{' '}
                        <span className="px-1.5 py-[1px] rounded bg-black/10 text-[10px] font-bold">
                          {cycle.graceDaysRemaining}d remaining
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-black/15 mt-2.5 pt-2">
                    <div>
                      <small className="block text-[10px] text-[#0F172A]/80">Outstanding amount</small>
                      <strong className="text-[19px] font-bold font-mono">{formatCurrency(cycle.submittableRemaining)}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                      className="px-3 min-h-[36px] rounded-[8px] bg-[#0B1324] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Settle Due</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

            {overdueCycles
              .filter(c => c.submittableRemaining > 0)
              .map(cycle => (
                <div
                  key={`m_overdue_${cycle.id}`}
                  className="rounded-[11px] p-[13px] mb-[10px] bg-gradient-to-r from-[#d9262d] to-[#b61920] text-white shadow-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-[8px] bg-white/15 shrink-0">
                      <AlertTriangle className="w-4 h-4 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-bold leading-snug">Platform fee payment overdue</h3>
                      <p className="text-[11px] text-red-100 mt-0.5">
                        {cycle.periodLabel ? `${cycle.periodLabel} · ` : ''}Due {formatDhakaDate(cycle.paymentDueDate)} ·{' '}
                        <span className="px-1.5 py-[1px] rounded bg-white/20 text-[10px] font-bold">
                          {cycle.daysOverdue}d overdue
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/20 mt-2.5 pt-2">
                    <div>
                      <small className="block text-[10px] text-red-100">Outstanding amount</small>
                      <strong className="text-[19px] font-bold font-mono">{formatCurrency(cycle.submittableRemaining)}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                      className="px-3 min-h-[36px] rounded-[8px] bg-white text-[#111827] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Settle Due</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

            {/* 2-Column Mobile KPI Grid */}
            <div className="grid grid-cols-2 gap-[9px] mt-1">
              {mobileKpis.map(card => {
                const KIcon = card.icon;
                const pillCls =
                  card.subTone === 'green'
                    ? (isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]')
                    : card.subTone === 'red'
                    ? 'bg-[#ffe6ed] text-[#bd2450]'
                    : card.subTone === 'amber'
                    ? (isDark ? 'bg-amber-950/60 text-amber-300' : 'bg-amber-50 text-amber-700')
                    : (isDark ? 'bg-[#111b2a] text-[#a8b5c8]' : 'bg-[#f8fafc] text-[#637082]');

                return (
                  <div key={`ms_${card.label}`} className={`p-[11px] rounded-[10px] border min-w-0 ${mobileCardBg}`}>
                    <div className="flex items-center gap-[6px] text-[12.5px] font-bold min-h-[26px]">
                      <KIcon className={`w-[17px] h-[17px] shrink-0 ${card.iconColor}`} />
                      <span className="leading-tight truncate">{card.label}</span>
                    </div>
                    <div className="my-1">
                      <strong className={`text-[21px] font-extrabold leading-[1.2] tabular-nums ${card.valueColor}`}>
                        {card.value}
                      </strong>
                    </div>
                    <small className={`inline-block text-[11.5px] font-medium px-2 py-[2.5px] rounded-[5px] truncate max-w-full ${pillCls}`}>
                      {card.sub}
                    </small>
                  </div>
                );
              })}
            </div>

            {currentCycle && (
              <div className={`flex items-start gap-2.5 p-3 rounded-[10px] border mt-[11px] text-xs ${
                isDark ? 'bg-[#30291f] border-[#4a3c28] text-[#edf2fa]' : 'bg-[#fff8f1] border-[#f5e7d9] text-[#101829]'
              }`}>
                <Info className="w-4 h-4 text-[#ee780c] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Active Cycle: {currentCycle.periodLabel}</div>
                  <p className={`text-[11px] mt-0.5 ${mobileMuted}`}>
                    7-day cycle fees (৳5/order) become payable after close. Due date:{' '}
                    <strong>{formatDhakaDate(currentCycle.paymentDueDate)}</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleMobileTabSwitch('settlements')}
              className={`w-full mt-3 min-h-[40px] rounded-[9px] border border-[#ff710b] text-[#e65909] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-[#192537]' : 'bg-white'
              }`}
            >
              <span>View Settlement History ({allCycles.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Mobile Tab 2: Settlements */}
        {mobileView === 'settlements' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[18px] font-bold tracking-[-0.4px]">Settlement History</h2>
              <small className={`text-[12.5px] font-medium ${mobileMuted}`}>{filteredCycles.length} cycles</small>
            </div>

            <div className="relative mb-2.5">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${mobileMuted}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                placeholder="Search settlement ID or period..."
                className={`w-full pl-9 pr-3 min-h-[42px] rounded-[9px] border text-[13.5px] outline-none focus:border-[#ff710b] ${
                  isDark ? 'bg-[#192537] border-[#334155] text-white placeholder:text-slate-500' : 'bg-white border-[#e4e8ed] text-[#101829] placeholder:text-slate-400'
                }`}
              />
            </div>

            <div className="flex gap-[6px] mb-2 overflow-x-auto scrollbar-none">
              {[
                { id: 'all', label: 'All' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'pending', label: 'Pending' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'settled', label: 'Settled' },
                { id: 'payment_submitted', label: 'Submitted' },
                { id: 'payment_rejected', label: 'Rejected' }
              ].map(f => {
                const isActive = statusFilter === f.id;
                return (
                  <button
                    key={`msf_${f.id}`}
                    type="button"
                    onClick={() => { setStatusFilter(f.id); setPage(1); }}
                    className={`whitespace-nowrap min-h-[36px] px-3.5 rounded-[9px] border text-[12.5px] cursor-pointer ${
                      isActive ? 'bg-[#ff710b] text-white border-[#ff710b] font-bold' : `${mobileCardBg} font-medium`
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {[
                { id: 'all', label: 'All Periods' },
                { id: 'current', label: 'Current Cycle' },
                { id: 'past', label: 'Past Cycles' }
              ].map(pf => {
                const active = periodFilter === pf.id;
                return (
                  <button
                    key={`mpf_${pf.id}`}
                    type="button"
                    onClick={() => { setPeriodFilter(pf.id); setPage(1); }}
                    className={`min-h-[36px] rounded-[8px] border text-[12.5px] font-semibold cursor-pointer ${
                      active
                        ? (isDark ? 'bg-orange-950/50 border-[#ff710b] text-orange-300' : 'bg-[#fff8f1] border-[#ff710b] text-[#e65909]')
                        : mobileCardBg
                    }`}
                  >
                    {pf.label}
                  </button>
                );
              })}
            </div>

            {mobileVisibleCycles.length === 0 ? (
              <div className={`text-center py-[30px] px-[15px] rounded-[10px] border ${mobileCardBg}`}>
                <h3 className="text-[15px] font-bold mb-1">No matching settlements</h3>
                <p className={`text-[13px] ${mobileMuted}`}>Adjust your search or status filter above.</p>
              </div>
            ) : (
              <div className="space-y-[9px]">
                {mobileVisibleCycles.map(cycle => {
                  const badge = getStatusBadgeConfig(cycle);
                  return (
                    <article key={`mc_${cycle.id}`} className={`p-3.5 rounded-[11px] border ${mobileCardBg}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[14.5px] font-bold leading-snug truncate">{cycle.periodLabel}</h3>
                          <p className={`text-[11.5px] font-mono mt-0.5 ${mobileMuted}`}>{cycle.id}</p>
                        </div>
                        <span className={`inline-flex flex-col items-end px-2.5 py-1 rounded-[7px] border text-[11px] font-bold shrink-0 ${badge.bg}`}>
                          <span>{badge.label}</span>
                          {badge.sub && <span className="text-[10px] font-semibold opacity-90">{badge.sub}</span>}
                        </span>
                      </div>

                      <div className={`grid grid-cols-4 rounded-[8px] my-2.5 py-[7px] text-center border ${mobileSubBg}`}>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[11px] font-medium ${mobileMuted}`}>Bills</small>
                          <b className="block text-[14.5px] font-bold mt-0.5 tabular-nums">{cycle.totalOrders}</b>
                        </div>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[11px] font-medium ${mobileMuted}`}>Accrued</small>
                          <b className="block text-[14.5px] font-bold mt-0.5 tabular-nums">{formatCurrency(cycle.accruedFee)}</b>
                        </div>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[11px] font-medium ${mobileMuted}`}>Paid</small>
                          <b className="block text-[14.5px] font-bold mt-0.5 text-emerald-600 dark:text-emerald-400 tabular-nums">{formatCurrency(cycle.paidAmount)}</b>
                        </div>
                        <div>
                          <small className={`block text-[11px] font-medium ${mobileMuted}`}>Due</small>
                          <b className={`block text-[14.5px] font-bold mt-0.5 tabular-nums ${cycle.remainingDue > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                            {formatCurrency(cycle.remainingDue)}
                          </b>
                        </div>
                      </div>

                      <div className={`flex items-center justify-between text-[11.5px] mb-2.5 ${mobileMuted}`}>
                        <span>Due: {formatDhakaDate(cycle.paymentDueDate)}</span>
                        <span>Settled: {cycle.settledAt ? formatDhakaDate(cycle.settledAt) : '—'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailsCycle(cycle)}
                          className={`flex-1 min-h-[38px] px-2.5 rounded-[9px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            isDark ? 'border-slate-600 text-slate-200' : 'border-[#bdc7d0] text-[#101829] bg-white'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{cycle.displayStatus === 'payment_submitted' ? 'View Status' : 'View Details'}</span>
                        </button>

                        {cycle.displayStatus === 'payment_rejected' ? (
                          <button
                            type="button"
                            onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                            className="flex-1 min-h-[38px] px-2.5 rounded-[9px] bg-rose-600 text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Resubmit</span>
                          </button>
                        ) : (cycle.status === 'pending' || cycle.status === 'overdue') && cycle.submittableRemaining > 0 && cycle.displayStatus !== 'payment_submitted' ? (
                          <button
                            type="button"
                            onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                            className="flex-1 min-h-[38px] px-2.5 rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            <span>Settle Due</span>
                          </button>
                        ) : cycle.status === 'settled' ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(cycle, 'cycle')}
                            className={`flex-1 min-h-[38px] px-2.5 rounded-[9px] border text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                              isDark ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filteredCycles.length > 6 && (
              <button
                type="button"
                onClick={() => setMobileCyclesExpanded(p => !p)}
                className={`w-full mt-2.5 min-h-[39px] rounded-[9px] border border-[#ff710b] text-[#e65909] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-[#192537]' : 'bg-white'
                }`}
              >
                <span>{mobileCyclesExpanded ? 'Show fewer settlements' : `View all ${filteredCycles.length} settlements`}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Mobile Tab 3: Payments */}
        {mobileView === 'payments' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-[18px] font-bold tracking-[-0.4px]">Payment History</h2>
              <small className={`text-[12.5px] font-medium ${mobileMuted}`}>{filteredTxns.length} payments</small>
            </div>

            <div className="relative mb-2.5">
              <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${mobileMuted}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                placeholder="Search payment ID, TrxID, or period..."
                className={`w-full pl-9 pr-3 min-h-[42px] rounded-[9px] border text-[13.5px] outline-none focus:border-[#ff710b] ${
                  isDark ? 'bg-[#192537] border-[#334155] text-white placeholder:text-slate-500' : 'bg-white border-[#e4e8ed] text-[#101829] placeholder:text-slate-400'
                }`}
              />
            </div>

            <div className="flex gap-[6px] mb-3 overflow-x-auto scrollbar-none">
              {[
                { id: 'all', label: 'All' },
                { id: 'pending_verification', label: 'Pending' },
                { id: 'verified', label: 'Verified' },
                { id: 'rejected', label: 'Rejected' }
              ].map(f => {
                const isActive = statusFilter === f.id;
                return (
                  <button
                    key={`mpf_tab_${f.id}`}
                    type="button"
                    onClick={() => { setStatusFilter(f.id); setPage(1); }}
                    className={`flex-1 whitespace-nowrap min-h-[36px] px-3 rounded-[9px] border text-[12.5px] cursor-pointer ${
                      isActive ? 'bg-[#ff710b] text-white border-[#ff710b] font-bold' : `${mobileCardBg} font-medium`
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            {mobileVisibleTxns.length === 0 ? (
              <div className={`text-center py-[30px] px-[15px] rounded-[10px] border ${mobileCardBg}`}>
                <h3 className="text-[15px] font-bold mb-1">No payment records</h3>
                <p className={`text-[13px] ${mobileMuted}`}>Submitted fee settlement proofs will appear here.</p>
              </div>
            ) : (
              <div className="space-y-[9px]">
                {mobileVisibleTxns.map(txn => {
                  const pBadge = getPaymentStatusBadge(txn.status);
                  return (
                    <article key={`mtxn_${txn.id}`} className={`p-3.5 rounded-[11px] border ${mobileCardBg}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[14.5px] font-bold leading-snug truncate">{txn.settlementPeriod}</h3>
                          <p className={`text-[11.5px] font-mono mt-0.5 ${mobileMuted}`}>{txn.paymentId}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <strong className="block text-[16px] font-extrabold tabular-nums">{formatCurrency(txn.amount)}</strong>
                          <span className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-[6px] border text-[11px] font-bold ${pBadge.cls}`}>
                            {pBadge.label}
                          </span>
                        </div>
                      </div>

                      <div className={`mt-2.5 pt-2 border-t text-[12.5px] space-y-1.5 ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                        <div className="flex justify-between gap-2">
                          <span className={mobileMuted}>Date &amp; Time</span>
                          <span className="font-medium">{formatDhakaDateTime(txn.paymentDate)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className={mobileMuted}>Method</span>
                          <span className="font-medium">{txn.paymentMethod || 'bKash Merchant QR'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className={mobileMuted}>Transaction ID</span>
                          <span className="font-mono font-bold">{txn.transactionRef || '—'}</span>
                        </div>
                      </div>

                      {txn.rejectionReason && (
                        <div className="mt-2 p-2 rounded-[8px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px]">
                          <strong>Rejected:</strong> {txn.rejectionReason}
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailsPayment(txn)}
                          className={`flex-1 min-h-[36px] px-2.5 rounded-[9px] border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                            isDark ? 'border-slate-600 text-slate-200' : 'border-[#bdc7d0] text-[#101829] bg-white'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Details</span>
                        </button>
                        {txn.status === 'verified' && (
                          <button
                            type="button"
                            onClick={() => handleDownloadReceipt(txn, 'payment')}
                            className={`flex-1 min-h-[36px] px-2.5 rounded-[9px] border text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                              isDark ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {filteredTxns.length > 6 && (
              <button
                type="button"
                onClick={() => setMobilePaymentsExpanded(p => !p)}
                className={`w-full mt-2.5 min-h-[39px] rounded-[9px] border border-[#ff710b] text-[#e65909] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-[#192537]' : 'bg-white'
                }`}
              >
                <span>{mobilePaymentsExpanded ? 'Show fewer payments' : `View all ${filteredTxns.length} payments`}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Fixed 3-Tab Bottom Navigation Bar (Mobile App Only) matching attached reference */}
      <nav
        aria-label="Platform Fee Settlement sections"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-3 border-t px-[5px] pt-[5px] pb-[max(5px,env(safe-area-inset-bottom))] shadow-[0_-3px_10px_rgba(32,48,64,0.06)] ${
          isDark ? 'bg-[#192537] border-[#334155]' : 'bg-white border-[#e4e8ed]'
        }`}
      >
        {[
          { id: 'overview', label: 'Overview', icon: Home, badge: 0 },
          { id: 'settlements', label: 'Settlements', icon: Wallet, badge: payableCycleCount },
          { id: 'payments', label: 'Payments', icon: Clock, badge: pendingVerificationCount }
        ].map(tab => {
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
                  : (isDark ? 'text-[#a8b5c8] font-normal' : 'text-[#637082] font-normal')
              }`}
            >
              <div className="relative">
                <TabIcon className="w-[21px] h-[21px]" />
                {tab.badge > 0 && (
                  <span className={`absolute -top-1 -right-2 px-1 rounded-full text-white text-[9px] font-bold leading-[14px] ${
                    tab.id === 'payments' ? 'bg-blue-600' : 'bg-[#ed253b]'
                  }`}>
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
      {/* DESKTOP LAYOUT (>= 768px) — Existing UI Preserved Intact            */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
            Weekly Platform Fee Settlement
          </h2>
          <p className={`text-xs sm:text-sm ${subtleText}`}>
            7-day settlement cycles with a 3-day payment grace period · ৳5 per verified DGM order
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefreshClick}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-orange-500' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportStatement}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isDark
                ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Export Statement</span>
          </button>

          {totalPayableDue > 0 && (
            <button
              type="button"
              onClick={() => onOpenSettleModal && onOpenSettleModal(primaryCycle?.id || '')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span>Settle Due</span>
            </button>
          )}
        </div>
      </div>

      {/* 6 KPI Cards (3x2 on desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Total Accrued Fee */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Total Accrued Fee</div>
              <div className="text-2xl font-extrabold tracking-tight mt-0.5">{formatCurrency(totalAccruedFee)}</div>
              <div className={`text-[11px] mt-0.5 ${subtleText}`}>All-time platform fees</div>
            </div>
          </div>
        </div>

        {/* 2. Current Cycle Fee */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Current Cycle Fee</div>
              <div className="text-2xl font-extrabold tracking-tight text-sky-600 dark:text-sky-400 mt-0.5">
                {formatCurrency(currentCycleFee)}
              </div>
              <div className={`text-[11px] mt-0.5 truncate ${subtleText}`}>
                {currentCycle?.periodLabel ? `${currentCycle.periodLabel} · Not yet payable` : 'Active 7-day cycle'}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Total Payable Due */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Total Payable Due</div>
              <div className={`text-2xl font-extrabold tracking-tight mt-0.5 ${totalPayableDue > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                {formatCurrency(totalPayableDue)}
              </div>
              <div className={`text-[11px] mt-0.5 ${subtleText}`}>Pending + overdue balances</div>
            </div>
          </div>
        </div>

        {/* 4. Pending Settlement */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Pending Settlement</div>
              <div className="text-2xl font-extrabold tracking-tight text-amber-600 dark:text-amber-400 mt-0.5">
                {formatCurrency(pendingTotal)}
              </div>
              <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                {pendingCycles.length} pending settlement{pendingCycles.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        </div>

        {/* 5. Overdue Settlement */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Overdue Settlement</div>
              <div className={`text-2xl font-extrabold tracking-tight mt-0.5 ${overdueTotal > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                {formatCurrency(overdueTotal)}
              </div>
              <div className={`text-[11px] mt-0.5 ${subtleText}`}>
                {overdueCycles.length} overdue settlement{overdueCycles.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        </div>

        {/* 6. Total Settled */}
        <div className={`rounded-2xl border p-4 sm:p-5 shadow-xs ${surfaceCard}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-semibold ${subtleText}`}>Total Settled</div>
              <div className="text-2xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(totalSettledAmount)}
              </div>
              <div className={`text-[11px] mt-0.5 ${subtleText}`}>Verified settlement payments</div>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Cycle Contextual Reminder Banners (Pending above Overdue + Verification Pending) */}
      {pendingVerificationTotal > 0 && (
        <div className="px-4 sm:px-6 py-3.5 rounded-[12px] bg-gradient-to-r from-[#1D63D0] via-[#1351B4] to-[#0B3C91] text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-base sm:text-[18px] font-extrabold tracking-tight leading-snug">
                Thank you for submitting your payment!
              </div>
              <div className="text-xs sm:text-[13px] text-blue-100 mt-0.5 flex items-center flex-wrap gap-2">
                <span>We are verifying your transaction.</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[11px] font-bold">
                  Awaiting verification
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-5 sm:gap-6 shrink-0">
            <div className="hidden lg:block h-10 w-px bg-white/25" />
            <div>
              <div className="text-[11px] font-semibold text-blue-100">Submitted amount</div>
              <div className="text-xl sm:text-2xl font-extrabold font-mono leading-tight">
                {formatCurrency(pendingVerificationTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('payments');
                setStatusFilter('all');
                setPage(1);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-white hover:bg-slate-100 text-[#0F172A] text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors shrink-0"
            >
              <span>View submission</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {pendingCycles
        .filter(c => c.submittableRemaining > 0)
        .map(cycle => (
          <div
            key={`settlement_pending_banner_${cycle.id}`}
            className="px-4 sm:px-6 py-3.5 rounded-[12px] bg-gradient-to-r from-[#FACC15] via-[#FBBF24] to-[#F59E0B] text-[#0F172A] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[10px] bg-black/10 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6 text-[#0F172A]" />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-[18px] font-extrabold tracking-tight leading-snug text-[#0F172A]">
                  Platform fee payment pending
                </div>
                <div className="text-xs sm:text-[13px] text-[#0F172A]/85 mt-0.5 flex items-center flex-wrap gap-2">
                  <span>{cycle.periodLabel ? `${cycle.periodLabel} · ` : ''}Due {formatDhakaDate(cycle.paymentDueDate)} ·</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#0F172A]/45 bg-black/5 text-[#0F172A] text-[11px] font-bold">
                    {cycle.graceDaysRemaining} day{cycle.graceDaysRemaining === 1 ? '' : 's'} remaining
                  </span>
                </div>
                {cycle.latestRejectedTxn && (
                  <div className="mt-1 text-[11.5px] font-bold text-[#991B1B]">
                    Previous submission rejected ({cycle.latestRejectedTxn.transactionRef}): {cycle.latestRejectedTxn.rejectionReason}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-5 sm:gap-6 shrink-0">
              <div className="hidden lg:block h-10 w-px bg-black/15" />
              <div>
                <div className="text-[11px] font-semibold text-[#0F172A]/80">Outstanding amount</div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono leading-tight text-[#0F172A]">
                  {formatCurrency(cycle.submittableRemaining)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#0B1324] hover:bg-[#17233D] text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors shrink-0"
              >
                <span>Settle Due</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

      {overdueCycles
        .filter(c => c.submittableRemaining > 0)
        .map(cycle => (
          <div
            key={`settlement_overdue_banner_${cycle.id}`}
            className="px-4 sm:px-6 py-3.5 rounded-[12px] bg-gradient-to-r from-[#C81E1E] via-[#B91C1C] to-[#991B1B] text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[10px] bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-[18px] font-extrabold tracking-tight leading-snug">
                  Platform fee payment overdue
                </div>
                <div className="text-xs sm:text-[13px] text-red-100 mt-0.5 flex items-center flex-wrap gap-2">
                  <span>{cycle.periodLabel ? `${cycle.periodLabel} · ` : ''}Due {formatDhakaDate(cycle.paymentDueDate)} ·</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold">
                    {cycle.daysOverdue} day{cycle.daysOverdue === 1 ? '' : 's'} overdue
                  </span>
                </div>
                {cycle.latestRejectedTxn && (
                  <div className="mt-1 text-[11.5px] font-semibold text-amber-200">
                    Previous submission rejected ({cycle.latestRejectedTxn.transactionRef}): {cycle.latestRejectedTxn.rejectionReason}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-5 sm:gap-6 shrink-0">
              <div className="hidden lg:block h-10 w-px bg-white/25" />
              <div>
                <div className="text-[11px] font-semibold text-red-100">Outstanding amount</div>
                <div className="text-xl sm:text-2xl font-extrabold font-mono leading-tight">
                  {formatCurrency(cycle.submittableRemaining)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-white hover:bg-slate-100 text-[#0F172A] text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors shrink-0"
              >
                <span>Settle Due</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

      {/* Tabs + Table Card */}
      <div className={`rounded-2xl border shadow-xs overflow-hidden ${surfaceCard}`}>
        {/* Sub-Tabs */}
        <div className={`flex items-center gap-6 px-5 pt-4 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('settlements');
              setStatusFilter('all');
              setSearchQuery('');
              setPage(1);
            }}
            className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
              activeSubTab === 'settlements'
                ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                : `border-transparent ${subtleText} hover:text-slate-700 dark:hover:text-slate-200`
            }`}
          >
            Settlement History ({allCycles.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('payments');
              setStatusFilter('all');
              setSearchQuery('');
              setPage(1);
            }}
            className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
              activeSubTab === 'payments'
                ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                : `border-transparent ${subtleText} hover:text-slate-700 dark:hover:text-slate-200`
            }`}
          >
            Payment History ({txns.length})
          </button>
        </div>

        {/* Filters Row */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${subtleText}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                activeSubTab === 'settlements'
                  ? 'Search settlement ID or period...'
                  : 'Search payment ID, TrxID, or period...'
              }
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-orange-500/30 ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              <option value="all">All Status</option>
              {activeSubTab === 'settlements' ? (
                <>
                  <option value="in_progress">In Progress</option>
                  <option value="pending">Pending</option>
                  <option value="overdue">Overdue</option>
                  <option value="settled">Settled</option>
                  <option value="payment_submitted">Payment Submitted</option>
                  <option value="payment_rejected">Payment Rejected</option>
                </>
              ) : (
                <>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                </>
              )}
            </select>

            {activeSubTab === 'settlements' && (
              <select
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none cursor-pointer ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <option value="all">All Periods</option>
                <option value="current">Current Cycle</option>
                <option value="past">Past Cycles</option>
              </select>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {activeSubTab === 'settlements' ? (
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className={`border-y text-[11px] font-bold uppercase tracking-wider ${
                  isDark ? 'bg-slate-900/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}>
                  <th className="py-3 px-4">Settlement ID</th>
                  <th className="py-3 px-4">Settlement Period</th>
                  <th className="py-3 px-4 text-center">Total Bills</th>
                  <th className="py-3 px-4">Accrued Fee</th>
                  <th className="py-3 px-4">Paid Amount</th>
                  <th className="py-3 px-4">Remaining Balance</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Settlement Status</th>
                  <th className="py-3 px-4">Settled On</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs sm:text-sm ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className={`py-12 text-center ${subtleText}`}>
                      No settlement cycles match the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((cycle) => {
                    const badge = getStatusBadgeConfig(cycle);
                    return (
                      <tr key={cycle.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'}>
                        <td className="py-3.5 px-4 font-mono font-bold text-xs">{cycle.id}</td>
                        <td className="py-3.5 px-4 font-semibold">{cycle.periodLabel}</td>
                        <td className="py-3.5 px-4 text-center font-bold">{cycle.totalOrders}</td>
                        <td className="py-3.5 px-4 font-bold">{formatCurrency(cycle.accruedFee)}</td>
                        <td className="py-3.5 px-4 font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(cycle.paidAmount)}
                        </td>
                        <td className="py-3.5 px-4 font-bold">
                          {formatCurrency(cycle.remainingDue)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">{formatDhakaDate(cycle.paymentDueDate)}</td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex flex-col items-start px-2.5 py-1 rounded-lg border text-[11px] font-bold ${badge.bg}`}>
                            <span>{badge.label}</span>
                            {badge.sub && <span className="text-[10px] font-semibold opacity-85">{badge.sub}</span>}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                          {cycle.settledAt ? formatDhakaDate(cycle.settledAt) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {cycle.displayStatus === 'payment_submitted' ? (
                              <button
                                type="button"
                                onClick={() => setDetailsCycle(cycle)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Payment Status</span>
                              </button>
                            ) : cycle.displayStatus === 'payment_rejected' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setDetailsCycle(cycle)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                    isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View Details</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Resubmit Payment Details</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setDetailsCycle(cycle)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                    isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View Details</span>
                                </button>
                                {(cycle.status === 'pending' || cycle.status === 'overdue') && cycle.submittableRemaining > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSettleModal && onOpenSettleModal(cycle.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold cursor-pointer"
                                  >
                                    <span>Settle Due</span>
                                  </button>
                                )}
                                {cycle.status === 'settled' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadReceipt(cycle, 'cycle')}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                      isDark ? 'border-slate-700 text-emerald-400 hover:bg-slate-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download Receipt</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className={`border-y text-[11px] font-bold uppercase tracking-wider ${
                  isDark ? 'bg-slate-900/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}>
                  <th className="py-3 px-4">Payment ID</th>
                  <th className="py-3 px-4">Settlement Period</th>
                  <th className="py-3 px-4">Payment Date &amp; Time</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Paid Amount</th>
                  <th className="py-3 px-4">Payment Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y text-xs sm:text-sm ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className={`py-12 text-center ${subtleText}`}>
                      No payment records found.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((txn) => {
                    const pBadge = getPaymentStatusBadge(txn.status);
                    return (
                      <tr key={txn.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'}>
                        <td className="py-3.5 px-4 font-mono font-bold text-xs">{txn.paymentId}</td>
                        <td className="py-3.5 px-4 font-semibold">{txn.settlementPeriod}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs">{formatDhakaDateTime(txn.paymentDate)}</td>
                        <td className="py-3.5 px-4">{txn.paymentMethod || 'bKash Merchant QR'}</td>
                        <td className="py-3.5 px-4 font-mono text-xs">{txn.transactionRef || '—'}</td>
                        <td className="py-3.5 px-4 font-bold">{formatCurrency(txn.amount)}</td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold ${pBadge.cls}`}>
                            {pBadge.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailsPayment(txn)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Details</span>
                            </button>
                            {txn.status === 'verified' && (
                              <button
                                type="button"
                                onClick={() => handleDownloadReceipt(txn, 'payment')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                  isDark ? 'border-slate-700 text-emerald-400 hover:bg-slate-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download Receipt</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className={`px-5 py-3.5 border-t flex items-center justify-between text-xs ${
          isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
        }`}>
          <div>
            Showing <strong>{activeRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, activeRows.length)}</strong> of <strong>{activeRows.length}</strong>{' '}
            {activeSubTab === 'settlements' ? 'settlements' : 'payments'}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-orange-600 text-white font-bold">{currentPage}</span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Info Footer Note */}
      {currentCycle && (
        <div className={`flex items-center gap-2 text-xs px-1 ${subtleText}`}>
          <Info className="w-4 h-4 shrink-0" />
          <span>
            Current cycle fees ({currentCycle.periodLabel}) become payable after the 7-day cycle closes. Payment due date:{' '}
            <strong>{formatDhakaDate(currentCycle.paymentDueDate)}</strong>.
          </span>
        </div>
      )}
      </div>

      {/* Settlement Details Modal */}
      {detailsCycle && (
        <div className="fixed inset-0 z-[80] bg-black/70 md:bg-black/60 md:backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4" onClick={() => setDetailsCycle(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl max-h-[92dvh] flex flex-col rounded-[16px] sm:rounded-2xl border shadow-2xl overflow-hidden ${surfaceCard}`}
          >
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-orange-600" />
                <div>
                  <h3 className="font-extrabold text-base">Settlement Details · {detailsCycle.id}</h3>
                  <p className={`text-xs ${subtleText}`}>{detailsCycle.periodLabel}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailsCycle(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Total Bills</div>
                  <div className="text-base font-extrabold mt-0.5">{detailsCycle.totalOrders}</div>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Accrued Fee</div>
                  <div className="text-base font-extrabold mt-0.5">{formatCurrency(detailsCycle.accruedFee)}</div>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Paid Amount</div>
                  <div className="text-base font-extrabold text-emerald-600 mt-0.5">{formatCurrency(detailsCycle.paidAmount)}</div>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Remaining Balance</div>
                  <div className="text-base font-extrabold text-rose-600 mt-0.5">{formatCurrency(detailsCycle.remainingDue)}</div>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Due Date</div>
                  <div className="text-sm font-bold mt-0.5">{formatDhakaDate(detailsCycle.paymentDueDate)}</div>
                </div>
                <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`text-[11px] ${subtleText}`}>Settled On</div>
                  <div className="text-sm font-bold mt-0.5">
                    {detailsCycle.settledAt ? formatDhakaDate(detailsCycle.settledAt) : '—'}
                    {detailsCycle.paidLate && (
                      <span className="block text-[10px] text-amber-600 font-bold">Paid Late</span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider mb-2">
                  Related Payment History ({detailsCycle.matchingTxns?.length || 0})
                </h4>
                {(!detailsCycle.matchingTxns || detailsCycle.matchingTxns.length === 0) ? (
                  <div className={`p-4 rounded-xl border text-xs text-center ${subtleText} ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    No payment submissions recorded for this cycle yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detailsCycle.matchingTxns.map((t) => {
                      const pb = getPaymentStatusBadge(t.status);
                      return (
                        <div key={t.id} className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50'}`}>
                          <div className="min-w-0">
                            <div className="text-xs font-bold font-mono">{t.paymentId} · {t.transactionRef || 'No TrxID'}</div>
                            <div className={`text-[11px] ${subtleText}`}>
                              {formatDhakaDateTime(t.paymentDate)} · {t.paymentMethod}
                            </div>
                            {t.rejectionReason && (
                              <div className="text-[11px] text-rose-600 font-semibold mt-0.5">
                                Rejected: {t.rejectionReason}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-extrabold">{formatCurrency(t.amount)}</div>
                            <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold mt-0.5 ${pb.cls}`}>
                              {pb.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              {detailsCycle.status === 'settled' && (
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(detailsCycle, 'cycle')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  Download Receipt
                </button>
              )}
              {(detailsCycle.status === 'pending' || detailsCycle.status === 'overdue') && detailsCycle.submittableRemaining > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const cId = detailsCycle.id;
                    setDetailsCycle(null);
                    onOpenSettleModal && onOpenSettleModal(cId);
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold cursor-pointer"
                >
                  Settle Due
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailsCycle(null)}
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

      {/* Payment Details Modal */}
      {detailsPayment && (
        <div className="fixed inset-0 z-[80] bg-black/70 md:bg-black/60 md:backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4" onClick={() => setDetailsPayment(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[92dvh] flex flex-col rounded-[16px] sm:rounded-2xl border shadow-2xl overflow-hidden ${surfaceCard}`}
          >
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-orange-600" />
                <div>
                  <h3 className="font-extrabold text-[17px]">Payment Details · {detailsPayment.paymentId}</h3>
                  <p className={`text-[13.5px] ${subtleText}`}>{detailsPayment.settlementPeriod}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailsPayment(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-[13.5px] sm:text-[14.5px] max-h-[75vh] overflow-y-auto">
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <span className={subtleText}>Payment Status</span>
                <span className={`px-2.5 py-1 rounded-md border text-xs font-bold ${getPaymentStatusBadge(detailsPayment.status).cls}`}>
                  {getPaymentStatusBadge(detailsPayment.status).label}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <span className={subtleText}>Paid Amount</span>
                <span className="font-extrabold text-[15px]">{formatCurrency(detailsPayment.amount)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <span className={subtleText}>Payment Date &amp; Time</span>
                <span className="font-semibold">{formatDhakaDateTime(detailsPayment.paymentDate)}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <span className={subtleText}>Payment Method</span>
                <span className="font-semibold">{detailsPayment.paymentMethod || 'bKash Merchant QR'}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <span className={subtleText}>Transaction ID</span>
                <span className="font-mono font-bold">{detailsPayment.transactionRef || '—'}</span>
              </div>
              {detailsPayment.paymentMobile && (
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className={subtleText}>Sender Mobile</span>
                  <span className="font-mono font-semibold">{detailsPayment.paymentMobile}</span>
                </div>
              )}
              {detailsPayment.rejectionReason && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                  <strong>Rejection Reason:</strong> {detailsPayment.rejectionReason}
                </div>
              )}
              {detailsPayment.screenshotUrl && (
                <div className="pt-2">
                  <div className={`text-[13px] font-bold mb-1.5 ${subtleText}`}>Payment Screenshot</div>
                  <img
                    src={detailsPayment.screenshotUrl}
                    alt="Payment Proof"
                    className="w-full max-h-60 object-contain rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              )}
            </div>

            <div className={`px-5 py-3.5 border-t flex items-center justify-end gap-2.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              {detailsPayment.status === 'verified' && (
                <button
                  type="button"
                  onClick={() => handleDownloadReceipt(detailsPayment, 'payment')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  Download Receipt
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailsPayment(null)}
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
    </div>
  );
}
