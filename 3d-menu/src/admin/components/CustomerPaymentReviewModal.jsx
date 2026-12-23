import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Receipt,
  Check,
  X,
  Copy,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Info,
  AlertCircle,
  Banknote,
  ExternalLink
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  PAYMENT_SOURCES,
  formatMoney,
  getPaymentStatusMeta,
  getProviderVisualMeta,
  resolveLiveProviderLogo,
  verifyOnlinePayment,
  rejectOnlinePayment,
  markCashPaymentCollected,
  verifyCategoryOnlyPayment,
  rejectCategoryOnlyPayment
} from '../../data/customerPaymentService';

const REJECT_REASONS = [
  'Payment not received',
  'Incorrect amount',
  'Invalid Transaction ID',
  'Unclear screenshot',
  'Duplicate submission'
];

export function PaymentStatusPill({ status, className = '' }) {
  const meta = getPaymentStatusMeta(status);
  const toneClasses =
    meta.tone === 'emerald'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700/60'
      : meta.tone === 'rose'
      ? 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700/60'
      : meta.tone === 'orange'
      ? 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-700/60'
      : 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700/60';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs sm:text-[13px] font-bold border whitespace-nowrap ${toneClasses} ${className}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          meta.tone === 'emerald'
            ? 'bg-emerald-500'
            : meta.tone === 'rose'
            ? 'bg-rose-500'
            : meta.tone === 'orange'
            ? 'bg-orange-500'
            : 'bg-amber-500'
        }`}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function formatPaymentDateTime(iso) {
  if (!iso) return 'Just now';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export default function CustomerPaymentReviewModal({
  payment,
  isDark = false,
  currency = '৳',
  restaurantId,
  actorName = 'Restaurant Staff',
  configuredProviders = [],
  availablePaymentMethods = [],
  initialReviewMode = false,
  onClose,
  onSuccess,
  onViewOrder
}) {
  const [copiedKey, setCopiedKey] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [receiptReference, setReceiptReference] = useState('');
  const [confirmedFullReceipt, setConfirmedFullReceipt] = useState(false);
  const [actualPaymentMethod, setActualPaymentMethod] = useState('');

  useEffect(() => {
    setCopiedKey('');
    setIsRejecting(false);
    setRejectReason(REJECT_REASONS[0]);
    setCustomReason('');
    setIsSubmitting(false);
    setErrorMsg('');
    setIsLightboxOpen(false);
    setIsZoomed(false);
    setReceiptReference(payment?.receipt_reference || '');
    setConfirmedFullReceipt(false);
    const defaultPref =
      payment?.actual_payment_method ||
      payment?.preferred_payment_method ||
      payment?.provider_name_snapshot ||
      payment?.payment_category_name_snapshot ||
      'Cash Payment';
    setActualPaymentMethod(defaultPref);
  }, [payment?.id, initialReviewMode]);

  if (!payment) return null;

  const isPendingOnline = payment.payment_status === PAYMENT_STATUS.PENDING_VERIFICATION;
  const isAwaitingCash = payment.payment_status === PAYMENT_STATUS.AWAITING_COLLECTION;
  const isCash = payment.payment_type === PAYMENT_TYPES.CASH;
  const isCategoryOnly =
    payment.payment_mode === 'CATEGORY_ONLY' ||
    isCash ||
    payment.payment_type === PAYMENT_TYPES.CATEGORY_ONLY ||
    (isAwaitingCash &&
      !payment.customer_payment_number &&
      !payment.external_transaction_id &&
      !payment.payment_screenshot_url);
  const preferredMethodName =
    payment.preferred_payment_method ||
    payment.provider_name_snapshot ||
    payment.payment_category_name_snapshot ||
    'Direct Payment';
  const displayMethodName =
    payment.actual_payment_method || preferredMethodName;
  const methodOptions = Array.from(
    new Set(
      [
        preferredMethodName,
        ...(Array.isArray(availablePaymentMethods) ? availablePaymentMethods : []),
        'Cash Payment',
        'QR Scan Payment',
        'bKash',
        'Nagad',
        'POS Payment',
        'Online Payment'
      ].filter(Boolean)
    )
  );
  const provMeta = getProviderVisualMeta(payment.provider_name_snapshot);
  const effectiveCurrency = payment.currency || currency || '৳';
  const amountValue = payment.verified_amount ?? payment.expected_amount ?? 0;

  const copyValue = async (key, text) => {
    const val = String(text || '').trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1600);
    } catch {
      window.prompt('Copy value:', val);
    }
  };

  const handleConfirmOnline = async () => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const updated = await verifyOnlinePayment({
        paymentId: payment.id,
        restaurantId: restaurantId || payment.restaurant_id,
        verifiedBy: actorName
      });
      onSuccess && onSuccess(updated, 'verified');
      onClose && onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not confirm payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReject = async () => {
    if (isSubmitting) return;
    setErrorMsg('');
    const finalReason = rejectReason === 'Other' ? customReason.trim() : rejectReason;
    if (!finalReason) {
      setErrorMsg('Please select or enter a rejection reason.');
      return;
    }
    setIsSubmitting(true);
    try {
      const updated = await rejectOnlinePayment({
        paymentId: payment.id,
        restaurantId: restaurantId || payment.restaurant_id,
        rejectedBy: actorName,
        rejectionReason: finalReason
      });
      onSuccess && onSuccess(updated, 'rejected');
      onClose && onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not reject payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCollectCash = async () => {
    if (isSubmitting) return;
    if (isCategoryOnly && !confirmedFullReceipt) {
      setErrorMsg('Please confirm that you have received the full payment.');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const updated = isCategoryOnly
        ? await verifyCategoryOnlyPayment({
            paymentId: payment.id,
            restaurantId: restaurantId || payment.restaurant_id,
            verifiedBy: actorName,
            actualPaymentMethod: actualPaymentMethod || preferredMethodName,
            receiptReference: receiptReference.trim() || null
          })
        : await markCashPaymentCollected({
            paymentId: payment.id,
            restaurantId: restaurantId || payment.restaurant_id,
            collectedBy: actorName
          });
      onSuccess && onSuccess(updated, 'verified');
      onClose && onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not confirm payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectCategoryOnly = async () => {
    if (isSubmitting) return;
    const finalReason = rejectReason === 'Other' ? customReason.trim() : rejectReason;
    if (!finalReason) {
      setErrorMsg('Please select or enter a rejection reason.');
      return;
    }
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const updated = await rejectCategoryOnlyPayment({
        paymentId: payment.id,
        restaurantId: restaurantId || payment.restaurant_id,
        rejectedBy: actorName,
        rejectionReason: finalReason
      });
      onSuccess && onSuccess(updated, 'rejected');
      onClose && onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not reject payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = isPendingOnline || isAwaitingCash
    ? 'Verify Payment'
    : 'Payment Details';

  return (
    <>
      <div
        className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        onClick={() => !isSubmitting && onClose && onClose()}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-[500px] max-h-[90dvh] overflow-y-auto rounded-2xl border shadow-2xl ${
            isDark
              ? 'bg-[#182134] border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="p-5">
            {/* Modal Header */}
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-200 dark:border-slate-700/80">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-orange-950/50 text-orange-400' : 'bg-[#FFF2E3] text-[#EF5800]'
                }`}
              >
                {isCash ? <Banknote className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">{modalTitle}</h3>
                <p className={`text-sm font-mono mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {payment.public_transaction_id}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className={`p-2 rounded-xl cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Warm Amount Summary */}
            <div
              className={`px-4 py-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                isDark
                  ? 'bg-[#35261E]/70 border-orange-500/30'
                  : 'bg-gradient-to-r from-[#FFF6E9] to-[#FFFAF4] border-[#FFDBB0]'
              }`}
            >
              <div>
                <div className={`text-sm font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Payment Amount
                </div>
                <strong className="text-2xl sm:text-[30px] font-mono font-extrabold text-[#EA580C] tracking-tight leading-tight block">
                  {formatMoney(amountValue, effectiveCurrency)}
                </strong>
              </div>
              <PaymentStatusPill status={payment.payment_status} className="!text-sm !px-3 !py-1.5" />
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Metadata List */}
            <dl className="mt-3 divide-y divide-slate-200/80 dark:divide-slate-700/80 text-sm sm:text-[15px]">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Transaction ID</dt>
                <dd className="font-mono font-bold flex items-center gap-2">
                  <span>{payment.public_transaction_id}</span>
                  <button
                    type="button"
                    onClick={() => copyValue('pub', payment.public_transaction_id)}
                    className="p-1.5 rounded-md border border-orange-300/60 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 text-xs font-bold cursor-pointer"
                  >
                    {copiedKey === 'pub' ? 'Copied' : <Copy className="w-4 h-4" />}
                  </button>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>DGM Order ID</dt>
                <dd className="font-mono font-bold text-[#EA580C]">
                  {payment.order_number || 'Walk-in Payment'}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Customer / Table</dt>
                <dd className="font-bold text-right">
                  {payment.customer_name || 'Customer'}
                  {payment.table_number ? ` · ${payment.table_number}` : ''}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                  {isCategoryOnly ? "Customer's Preferred Method" : 'Payment Method'}
                </dt>
                <dd className="font-bold flex items-center gap-2">
                  {(() => {
                    const liveLogo = resolveLiveProviderLogo(payment, configuredProviders);
                    if (liveLogo) {
                      return (
                        <img
                          src={resolveMediaUrl(liveLogo)}
                          alt={preferredMethodName}
                          className="w-8 h-8 rounded-md object-contain"
                        />
                      );
                    }
                    if (!isCategoryOnly && provMeta.logoDataUri) {
                      return <img src={provMeta.logoDataUri} alt="" className="w-8 h-8 rounded-md" />;
                    }
                    return (
                      <span
                        className="w-7 h-7 rounded-md text-xs font-extrabold text-white flex items-center justify-center"
                        style={{ backgroundColor: provMeta.color }}
                      >
                        {String(preferredMethodName || provMeta.initials).slice(0, 2).toUpperCase()}
                      </span>
                    );
                  })()}
                  <span>{preferredMethodName}</span>
                </dd>
              </div>

              {payment.actual_payment_method &&
                payment.actual_payment_method.toLowerCase() !== preferredMethodName.toLowerCase() && (
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Actual Payment Method</dt>
                    <dd className="font-extrabold text-emerald-600 dark:text-emerald-400 text-right">
                      {payment.actual_payment_method}
                    </dd>
                  </div>
                )}

              {isCategoryOnly && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Collection method</dt>
                  <dd className="font-bold text-right">Direct to restaurant</dd>
                </div>
              )}

              {!isCategoryOnly && !isCash && payment.merchant_number_snapshot && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Merchant Account</dt>
                  <dd className="font-mono font-bold">{payment.merchant_number_snapshot}</dd>
                </div>
              )}

              {!isCategoryOnly && !isCash && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Customer Payment Number</dt>
                  <dd className="font-mono font-bold flex items-center gap-1.5">
                    <span>{payment.customer_payment_number || 'Not provided'}</span>
                    {payment.customer_payment_number && (
                      <button
                        type="button"
                        onClick={() => copyValue('custnum', payment.customer_payment_number)}
                        className="px-2.5 py-1 rounded-md border border-orange-300/70 dark:border-orange-500/40 bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-300 text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === 'custnum' ? (
                          <span>Copied!</span>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </dd>
                </div>
              )}

              {!isCategoryOnly && !isCash && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Provider Trx ID</dt>
                  <dd className="font-mono font-bold flex items-center gap-1.5">
                    <span>{payment.external_transaction_id || 'Not provided'}</span>
                    {payment.external_transaction_id && (
                      <button
                        type="button"
                        onClick={() => copyValue('trx', payment.external_transaction_id)}
                        className="p-1.5 rounded-md border border-orange-300/60 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 cursor-pointer"
                      >
                        {copiedKey === 'trx' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    )}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Payment Date &amp; Time</dt>
                <dd className="font-semibold">{formatPaymentDateTime(payment.payment_at || payment.created_at)}</dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Source / Recorded by</dt>
                <dd className="font-semibold">
                  {payment.recorded_by || 'Customer'}
                  {payment.payment_source === PAYMENT_SOURCES.MANUAL_ENTRY ? ' · Manual' : ''}
                </dd>
              </div>

              {payment.verified_by && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Reviewed by</dt>
                  <dd className="font-semibold text-right">
                    {payment.verified_by} · {formatPaymentDateTime(payment.verified_at || payment.collected_at)}
                  </dd>
                </div>
              )}

              {payment.rejection_reason && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-rose-500 font-semibold">Rejection Reason</dt>
                  <dd className="font-bold text-rose-500 text-right">{payment.rejection_reason}</dd>
                </div>
              )}

              {payment.note && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className={isDark ? 'text-slate-400' : 'text-slate-500'}>Note</dt>
                  <dd className="font-medium text-right">{payment.note}</dd>
                </div>
              )}
            </dl>

            {/* Screenshot Proof Section for Online QR */}
            {!isCategoryOnly && !isCash && (
              <div className="mt-4">
                <h4 className="text-sm sm:text-[15px] font-extrabold mb-2">Payment Screenshot</h4>
                {payment.payment_screenshot_url ? (
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isDark
                        ? 'bg-slate-900/60 border-slate-700 hover:border-orange-500/60'
                        : 'bg-[#F9FAFC] border-slate-200 hover:border-orange-400'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={resolveMediaUrl(payment.payment_screenshot_url)}
                        alt="Customer payment receipt"
                        className="w-14 h-16 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                      />
                      <span className="text-sm font-bold truncate">payment-receipt.jpg</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#EA580C] shrink-0">
                      <Maximize2 className="w-4 h-4" />
                      <span>View full image</span>
                    </span>
                  </button>
                ) : (
                  <p className={`text-xs italic ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    No screenshot submitted.
                  </p>
                )}
              </div>
            )}

            {/* Reject Reason Panel */}
            {isPendingOnline && isRejecting && (
              <div
                className={`mt-4 p-3.5 rounded-xl border space-y-2.5 ${
                  isDark ? 'bg-rose-950/30 border-rose-500/40' : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="text-xs font-bold text-rose-600 dark:text-rose-300">
                  Select reason for rejecting payment proof
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...REJECT_REASONS, 'Other'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRejectReason(r)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        rejectReason === r
                          ? 'bg-rose-600 text-white border-rose-600'
                          : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                {rejectReason === 'Other' && (
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Enter specific reason..."
                    maxLength={200}
                    className={`w-full px-3 py-2 rounded-lg border text-xs outline-none ${
                      isDark
                        ? 'bg-slate-900 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                )}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setIsRejecting(false)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmReject}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? 'Rejecting...' : 'Confirm Reject'}
                  </button>
                </div>
              </div>
            )}

            {/* Action Footer */}
            {isPendingOnline ? (
              <>
                <p className={`mt-4 text-xs flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  <Info className="w-4 h-4 shrink-0" />
                  <span>Match the details with your merchant account before confirming.</span>
                </p>
                {!isRejecting && (
                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setIsRejecting(true)}
                      className="min-h-[44px] px-3 rounded-xl border border-rose-500 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      Reject Payment
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmOnline}
                      className="min-h-[44px] px-3 rounded-xl bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-sm"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isSubmitting ? 'Confirming...' : 'Confirm Payment'}</span>
                    </button>
                  </div>
                )}
              </>
            ) : isAwaitingCash ? (
              <div className="mt-4 space-y-3.5">
                {isCategoryOnly && !isRejecting && (
                  <>
                    <div>
                      <label className={`block text-xs sm:text-sm font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        Actual Payment Method
                      </label>
                      <select
                        value={actualPaymentMethod}
                        onChange={(e) => setActualPaymentMethod(e.target.value)}
                        className={`w-full h-11 px-3.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 ${
                          isDark
                            ? 'bg-[#0B0F19] border-slate-700 text-white'
                            : 'bg-white border-slate-200 text-slate-900'
                        }`}
                      >
                        {methodOptions.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      {actualPaymentMethod.toLowerCase() !== preferredMethodName.toLowerCase() && (
                        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1">
                          Preferred was &ldquo;{preferredMethodName}&rdquo; — recording actual payment as &ldquo;{actualPaymentMethod}&rdquo;.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={`block text-xs sm:text-sm font-bold mb-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                        Receipt / terminal reference (optional)
                      </label>
                      <input
                        type="text"
                        value={receiptReference}
                        onChange={(e) => setReceiptReference(e.target.value)}
                        placeholder="Enter reference"
                        className={`w-full h-11 px-3.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 ${
                          isDark
                            ? 'bg-[#0B0F19] border-slate-700 text-white placeholder:text-slate-500'
                            : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400'
                        }`}
                      />
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs sm:text-sm">
                      <input
                        type="checkbox"
                        checked={confirmedFullReceipt}
                        onChange={(e) => setConfirmedFullReceipt(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#F97316] shrink-0"
                      />
                      <span className={isDark ? 'text-slate-200' : 'text-slate-800'}>
                        I have confirmed actual receipt of the full payment.
                      </span>
                    </label>

                    <div
                      className={`p-3 rounded-xl border text-xs leading-relaxed ${
                        isDark
                          ? 'bg-sky-950/25 border-sky-500/30 text-sky-200'
                          : 'bg-[#F0F7FF] border-[#CFE3FF] text-[#334155]'
                      }`}
                    >
                      Restaurant staff must verify payment in their actual merchant account or terminal before confirming.
                    </div>
                  </>
                )}

                {isRejecting ? (
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700/80">
                    <div>
                      <label className="block text-xs font-bold mb-1">Reason for rejection</label>
                      <select
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className={`w-full h-10 px-3 rounded-xl border text-xs sm:text-sm ${
                          isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        {REJECT_REASONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    {rejectReason === 'Other' && (
                      <input
                        type="text"
                        value={customReason}
                        onChange={(e) => setCustomReason(e.target.value)}
                        placeholder="Enter reason..."
                        className={`w-full h-10 px-3 rounded-xl border text-xs sm:text-sm ${
                          isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsRejecting(false)}
                        className={`min-h-[40px] px-4 rounded-xl border text-xs font-bold cursor-pointer ${
                          isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleRejectCategoryOnly}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {isSubmitting ? 'Rejecting...' : 'Confirm Reject'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={onClose}
                      className={`min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-4 rounded-xl border text-[11px] sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setIsRejecting(true)}
                      className="min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-4 rounded-xl border border-rose-300 dark:border-rose-500/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Reject Payment
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || (isCategoryOnly && !confirmedFullReceipt)}
                      onClick={handleCollectCash}
                      className="min-h-[40px] sm:min-h-[42px] px-3 sm:px-5 rounded-xl bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 text-white text-[11px] sm:text-sm font-extrabold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span>{isSubmitting ? 'Confirming...' : 'Confirm Payment'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-end gap-2.5">
                {onViewOrder && payment.order_number && (
                  <button
                    type="button"
                    onClick={() => onViewOrder(payment)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      isDark
                        ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Order</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-[#FF7400] to-[#EE5200] text-white text-sm font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Size High-Resolution Screenshot Lightbox with Zoom */}
      {isLightboxOpen && payment.payment_screenshot_url && (
        <div
          className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl rounded-2xl border p-4 shadow-2xl flex flex-col max-h-[92dvh] ${
              isDark ? 'bg-[#111827] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-slate-700 shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#EA580C]" />
                <h4 className="text-sm font-extrabold">Payment Screenshot</h4>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsZoomed((z) => !z)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span>{isZoomed ? 'Reset Zoom' : 'Zoom In'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const resolved = resolveMediaUrl(payment.payment_screenshot_url);
                    if (!resolved) return;
                    if (resolved.startsWith('data:')) {
                      try {
                        const res = await fetch(resolved);
                        const blob = await res.blob();
                        const blobUrl = URL.createObjectURL(blob);
                        window.open(blobUrl, '_blank', 'noopener,noreferrer');
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                        return;
                      } catch {
                        // Fallback if fetch fails
                      }
                    }
                    window.open(resolved, '_blank', 'noopener,noreferrer');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Original</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto rounded-xl bg-slate-100 dark:bg-slate-900 p-2 flex items-start justify-center">
              <img
                src={resolveMediaUrl(payment.payment_screenshot_url)}
                alt="Full payment receipt"
                onClick={() => setIsZoomed((z) => !z)}
                className={`rounded-lg transition-all cursor-zoom-in ${
                  isZoomed
                    ? 'w-[165%] max-w-none h-auto cursor-zoom-out'
                    : 'w-auto max-w-full max-h-[78dvh] object-contain'
                }`}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
