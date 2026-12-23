import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Banknote,
  Globe,
  CreditCard,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  QrCode,
  Copy,
  Check,
  Upload,
  Trash2,
  Info,
  Send,
  X,
  AlertCircle,
  Hash,
  ZoomIn
} from 'lucide-react';
import { compressImage } from '../lib/imageCompressor';
import { resolveMediaUrl, uploadMediaFile } from '../lib/mediaStorageService';
import {
  PAYMENT_STATUS,
  PAYMENT_TYPES,
  createCheckoutPaymentIntent,
  formatMoney,
  getProviderVisualMeta
} from '../data/customerPaymentService';
import { t, toBengaliDigits } from '../utils/translations';

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const ACCEPTED_SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected screenshot.'));
    reader.readAsDataURL(file);
  });
}

export default function CustomerPaymentModal({
  isOpen,
  onClose,
  restaurantId,
  currency = '৳',
  grandTotal = 0,
  settings = {},
  providers = [],
  checkoutCapabilities = null,
  existingOrder = null, // non-null for 'addon_update' or 'resubmit'
  modalMode = 'checkout', // 'checkout' | 'addon_update' | 'resubmit'
  language = 'en',
  onCompleteCashOrder,
  onCompleteOnlinePayment
}) {
  const isBn = language === 'bn';
  const formatLocalizedMoney = (amt) => {
    const formatted = formatMoney(amt, currency);
    return isBn ? toBengaliDigits(formatted) : formatted;
  };
  const localizedFontClass = isBn ? 'font-bengali' : '';
  const effectiveMode =
    modalMode || (existingOrder ? 'resubmit' : 'checkout');
  const activeProviders = useMemo(
    () => (providers || []).filter((p) => p && p.is_active !== false && !p.is_archived),
    [providers]
  );

  // V2 dynamic categories from Global Payment Methods permission engine
  const useV2Categories = Boolean(
    checkoutCapabilities?.hasV2Permissions &&
      Array.isArray(checkoutCapabilities?.categories) &&
      checkoutCapabilities.categories.length > 0
  );
  const v2Categories = useMemo(() => {
    if (!useV2Categories) return [];
    return (checkoutCapabilities.categories || []).filter((cat) => {
      if (effectiveMode === 'resubmit') {
        return cat.mode === 'GATEWAY_ENABLED' && (cat.checkoutEligibleProviders || []).length > 0;
      }
      return true;
    });
  }, [useV2Categories, checkoutCapabilities, effectiveMode]);

  // Cash is allowed on fresh checkout AND on additional item updates ('addon_update'), disabled only when resubmitting a rejected online proof
  const cashEnabled = Boolean(settings?.cash_enabled) && effectiveMode !== 'resubmit';
  const onlineEnabled = Boolean(settings?.online_qr_enabled) && activeProviders.length > 0;

  const [step, setStep] = useState('select'); // 'select' | 'online_form' | 'success'
  const [selectedMethod, setSelectedMethod] = useState(''); // 'cash' | 'online' | cat.id
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedDirectProvider, setSelectedDirectProvider] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [qrZoomed, setQrZoomed] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState(false);

  const [customerPaymentNumber, setCustomerPaymentNumber] = useState('');
  const [externalTransactionId, setExternalTransactionId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [isUploadingScreenshot, setIsUploadingScreenshot] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [intentId, setIntentId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successResult, setSuccessResult] = useState(null);

  // Reset modal state cleanly every time it opens
  useEffect(() => {
    if (!isOpen) return;
    setStep('select');
    setSelectedMethod(useV2Categories ? (v2Categories.length === 1 ? v2Categories[0].id : '') : (onlineEnabled && !cashEnabled ? 'online' : ''));
    setSelectedCategory(useV2Categories && v2Categories.length === 1 ? v2Categories[0] : null);
    setSelectedDirectProvider(null);
    setSelectedProvider(null);
    setQrZoomed(false);
    setCopiedNumber(false);
    setCustomerPaymentNumber('');
    setExternalTransactionId('');
    setScreenshotUrl('');
    setScreenshotName('');
    setIsUploadingScreenshot(false);
    setIsSubmitting(false);
    setErrorMsg('');
    setSuccessResult(null);
    setIntentId(null);
    setIdempotencyKey(`pay_${restaurantId || 'r'}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  }, [isOpen, restaurantId, cashEnabled, onlineEnabled]);

  if (!isOpen) return null;

  const handlePickProvider = async (prov) => {
    setErrorMsg('');
    setSelectedMethod('online');
    setSelectedProvider(prov);
    setQrZoomed(false);
    setCopiedNumber(false);
    setStep('online_form');

    try {
      const intent = await createCheckoutPaymentIntent({
        restaurantId,
        idempotencyKey,
        paymentType: PAYMENT_TYPES.ONLINE_QR,
        provider: prov,
        currency,
        expectedAmount: grandTotal
      });
      if (intent?.id) {
        setIntentId(intent.id);
      }
    } catch (err) {
      console.warn('Payment intent warning:', err.message);
    }
  };

  const handleCopyMerchantNumber = async () => {
    const val = String(selectedProvider?.merchant_number || '').trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 1800);
    } catch {
      window.prompt('Copy merchant payment number:', val);
    }
  };

  const handleScreenshotChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    if (!ACCEPTED_SCREENSHOT_TYPES.includes(file.type)) {
      setErrorMsg(t('err_invalid_screenshot_type', language));
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setErrorMsg(t('err_screenshot_too_large', language));
      return;
    }

    setIsUploadingScreenshot(true);
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      let optimizedDataUrl = rawDataUrl;
      // Preserve native pixel sharpness for receipts <= 2 MB so small Trx IDs & digits stay crystal clear
      if (file.size > 2 * 1024 * 1024) {
        try {
          const compressed = await compressImage(rawDataUrl, {
            maxWidth: 2000,
            maxHeight: 4000,
            quality: 0.96
          });
          optimizedDataUrl =
            typeof compressed === 'string'
              ? compressed || rawDataUrl
              : compressed?.dataUrl || rawDataUrl;
        } catch {
          optimizedDataUrl = rawDataUrl;
        }
      }
      const uploaded = await uploadMediaFile(optimizedDataUrl, {
        filename: `pay_proof_${Date.now()}`,
        folder: 'payment-evidence'
      });
      if (!uploaded?.url) {
        throw new Error('Could not process screenshot.');
      }
      setScreenshotUrl(uploaded.url);
      setScreenshotName(file.name || 'payment-screenshot.jpg');
    } catch (err) {
      setErrorMsg(err.message || t('err_screenshot_upload_failed', language));
    } finally {
      setIsUploadingScreenshot(false);
      e.target.value = '';
    }
  };

  const renderV2CategoryIcon = (cat) => {
    if (cat?.logo_url) {
      return (
        <img
          src={resolveMediaUrl(cat.logo_url)}
          alt={cat.name}
          className="w-7 h-7 rounded-md object-contain bg-white p-0.5 shrink-0"
        />
      );
    }
    const key = String(cat?.icon_key || cat?.name || '').toLowerCase();
    if (key.includes('cash')) return <Banknote className="w-6 h-6 text-amber-400 shrink-0" />;
    if (key.includes('qr')) return <QrCode className="w-6 h-6 text-amber-400 shrink-0" />;
    if (key.includes('pos') || key.includes('card')) return <CreditCard className="w-6 h-6 text-amber-400 shrink-0" />;
    if (key.includes('online')) return <Globe className="w-6 h-6 text-amber-400 shrink-0" />;
    return <Wallet className="w-6 h-6 text-amber-400 shrink-0" />;
  };

  const handleCategoryOnlyConfirm = async (category, subcategory = null) => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    const label = subcategory?.provider_name || category?.name || t('cash_payment', language);
    try {
      const res = await onCompleteCashOrder({ idempotencyKey, category, subcategory });
      setSuccessResult({
        type: 'category_only',
        orderNumber: res?.orderNumber || existingOrder?.orderNumber || '',
        paymentLabel: label,
        message: `${label} selected. Pay directly to the restaurant when served or at the counter.`
      });
      setStep('success');
    } catch (err) {
      setErrorMsg(err.message || t('err_cash_order_failed', language));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCashConfirm = async () => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const res = await onCompleteCashOrder({ idempotencyKey });
      const ordNum = res?.orderNumber || existingOrder?.orderNumber || 'DGM Order';
      setSuccessResult({
        orderNumber: ordNum,
        paymentLabel: t('cash_payment', language),
        paymentStatus: PAYMENT_STATUS.AWAITING_COLLECTION,
        summaryText:
          effectiveMode === 'addon_update'
            ? t('cash_addon_summary', language, {
                order: ordNum,
                amount: formatLocalizedMoney(grandTotal)
              })
            : t('cash_order_summary', language, {
                order: ordNum,
                amount: formatLocalizedMoney(grandTotal)
              })
      });
      setStep('success');
    } catch (err) {
      setErrorMsg(err.message || t('err_cash_order_failed', language));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOnlineSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isUploadingScreenshot) return;
    setErrorMsg('');

    const cleanCustomerNum = String(customerPaymentNumber || '').trim();
    if (!cleanCustomerNum) {
      setErrorMsg(
        t('err_enter_payment_number', language, {
          provider: selectedProvider?.provider_name || t('payment_label', language)
        })
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onCompleteOnlinePayment({
        intentId,
        idempotencyKey,
        provider: selectedProvider,
        customerPaymentNumber: cleanCustomerNum,
        externalTransactionId: String(externalTransactionId || '').trim(),
        paymentScreenshotUrl: screenshotUrl || null
      });
      const ordNum = res?.orderNumber || existingOrder?.orderNumber || 'DGM Order';
      setSuccessResult({
        orderNumber: ordNum,
        paymentLabel: selectedProvider?.provider_name || t('online_payment', language),
        paymentStatus: PAYMENT_STATUS.PENDING_VERIFICATION,
        summaryText:
          effectiveMode === 'addon_update'
            ? t('online_addon_summary', language, {
                order: ordNum,
                provider: selectedProvider?.provider_name || t('online_payment', language)
              })
            : t('online_order_summary', language, {
                order: ordNum,
                provider: selectedProvider?.provider_name || t('online_payment', language)
              })
      });
      setStep('success');
    } catch (err) {
      setErrorMsg(err.message || t('err_online_submit_failed', language));
    } finally {
      setIsSubmitting(false);
    }
  };

  const providerSummarySubtitle =
    activeProviders.length > 0
      ? t('pay_with_providers', language, {
          providers: activeProviders.map((p) => p.provider_name).join(', ')
        })
      : t('pay_via_merchant_qr', language);

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xl flex items-center justify-center p-3 sm:p-4"
      onClick={() => !isSubmitting && onClose && onClose()}
    >
      <div
        className={`w-full max-w-[410px] max-h-[92dvh] overflow-y-auto no-scrollbar rounded-[24px] border border-white/20 text-white shadow-[0_24px_80px_rgba(0,0,0,0.85)] ${localizedFontClass}`}
        style={{
          background:
            'radial-gradient(ellipse at 0 4%, rgba(147, 62, 23, 0.16), transparent 34%), linear-gradient(135deg, #10111Bf2, #090B15f5)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {step !== 'success' ? (
          <div className="p-4 sm:p-5">
            {/* Modal Header */}
            <div className="flex items-center gap-3 pb-3.5 mb-3.5 border-b border-white/15">
              {step === 'online_form' && selectedProvider?.logo_url ? (
                <img
                  src={resolveMediaUrl(selectedProvider.logo_url)}
                  alt={selectedProvider.provider_name}
                  className="w-10 h-10 rounded-xl object-contain bg-white/95 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-400 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight uppercase leading-tight">
                  {step === 'online_form'
                    ? t('provider_payment_title', language, {
                        provider: selectedProvider?.provider_name || t('online_payment', language)
                      })
                    : effectiveMode === 'addon_update'
                    ? t('additional_payment_title', language)
                    : effectiveMode === 'resubmit'
                    ? t('resubmit_payment_title', language)
                    : t('payment_method_title', language)}
                </h2>
                <p className="text-xs text-slate-300/80 truncate mt-0.5">
                  {step === 'online_form'
                    ? t('scan_and_pay_sub', language, {
                        provider: selectedProvider?.provider_name || ''
                      })
                    : effectiveMode === 'addon_update'
                    ? t('pay_only_added_items', language, {
                        order: existingOrder?.orderNumber || ''
                      })
                    : effectiveMode === 'resubmit'
                    ? t('submit_updated_proof', language, {
                        order: existingOrder?.orderNumber || ''
                      })
                    : t('how_would_you_like_to_pay', language)}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                aria-label="Close payment modal"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Amount Banner */}
            <div className="px-4 py-3 rounded-2xl border border-amber-400/25 bg-white/[0.04] flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-slate-200">
                {step === 'online_form' ? t('payable_amount', language) : t('total_to_pay', language)}
              </span>
              <strong className="text-xl sm:text-2xl font-extrabold text-amber-400 font-mono tracking-tight">
                {formatLocalizedMoney(grandTotal)}
              </strong>
            </div>

            {errorMsg && (
              <div className="mb-3.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: Dynamic Global Categories (V2) OR Legacy Cash / Online QR */}
            {step === 'select' && useV2Categories && (
              <div className="space-y-3">
                {v2Categories.map((cat) => {
                  const isSelected = selectedMethod === cat.id;
                  const allProvs = Array.isArray(cat.checkoutProviders)
                    ? cat.checkoutProviders
                    : Array.isArray(cat.checkoutEligibleProviders)
                    ? cat.checkoutEligibleProviders.map((p) => ({ ...p, hasActiveGateway: true }))
                    : [];
                  const visibleProvs =
                    effectiveMode === 'resubmit'
                      ? allProvs.filter((p) => p.hasActiveGateway)
                      : allProvs;
                  const hasProvs = visibleProvs.length > 0;
                  const provSubtitle = hasProvs
                    ? visibleProvs.map((p) => p.provider_name).join(' · ')
                    : cat.description || 'Direct payment to the restaurant';

                  return (
                    <div
                      key={cat.id}
                      className={`rounded-2xl border transition-all ${
                        isSelected
                          ? 'border-orange-500/80 bg-gradient-to-r from-orange-500/15 to-white/[0.03]'
                          : 'border-white/15 bg-white/[0.04] hover:border-white/25'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMethod(cat.id);
                          setSelectedCategory(cat);
                          if (selectedCategory?.id !== cat.id) {
                            setSelectedDirectProvider(null);
                          }
                        }}
                        className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {renderV2CategoryIcon(cat)}
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-bold text-white truncate">
                              {cat.name}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5 truncate">
                              {provSubtitle}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                            isSelected ? 'border-orange-500 bg-orange-500' : 'border-white/40'
                          }`}
                        >
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </button>

                      {isSelected && hasProvs && (
                        <div className="mx-3.5 pb-3.5 pt-3 border-t border-white/10 grid grid-cols-2 gap-2.5">
                          {visibleProvs.map((prov) => {
                            const meta = getProviderVisualMeta(prov.provider_name);
                            const isDirectSelected =
                              !prov.hasActiveGateway &&
                              selectedDirectProvider?.payment_option_id === prov.payment_option_id;
                            return (
                              <button
                                key={prov.id || prov.payment_option_id}
                                type="button"
                                onClick={() => {
                                  setSelectedCategory(cat);
                                  if (prov.hasActiveGateway) {
                                    setSelectedDirectProvider(null);
                                    handlePickProvider(prov);
                                  } else {
                                    // Gateway Setup is OFF — select directly without opening QR gateway screen!
                                    setSelectedDirectProvider(prov);
                                  }
                                }}
                                className={`min-h-[56px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-sm font-bold text-white cursor-pointer transition-all ${
                                  isDirectSelected
                                    ? 'bg-orange-500/20 border-orange-500 ring-1 ring-orange-500/50'
                                    : 'bg-[#10121C] hover:bg-[#171B2A] border-white/20 hover:border-orange-500/60'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {prov.logo_url ? (
                                    <img
                                      src={resolveMediaUrl(prov.logo_url)}
                                      alt={prov.provider_name}
                                      className="w-9 h-9 rounded-lg object-contain shrink-0"
                                    />
                                  ) : meta.logoDataUri ? (
                                    <img
                                      src={meta.logoDataUri}
                                      alt=""
                                      className="w-9 h-9 rounded-lg shrink-0"
                                    />
                                  ) : (
                                    <span
                                      className="w-9 h-9 rounded-lg text-xs font-extrabold text-white flex items-center justify-center shrink-0"
                                      style={{ backgroundColor: meta.color }}
                                    >
                                      {meta.initials}
                                    </span>
                                  )}
                                  <span className="truncate font-bold">{prov.provider_name}</span>
                                </div>
                                {prov.hasActiveGateway ? (
                                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                                ) : (
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center ${
                                      isDirectSelected
                                        ? 'border-orange-500 bg-orange-500'
                                        : 'border-white/40'
                                    }`}
                                  >
                                    {isDirectSelected && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                    )}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {selectedCategory &&
                  (() => {
                    const catProvs = Array.isArray(selectedCategory.checkoutProviders)
                      ? selectedCategory.checkoutProviders
                      : Array.isArray(selectedCategory.checkoutEligibleProviders)
                      ? selectedCategory.checkoutEligibleProviders.map((p) => ({
                          ...p,
                          hasActiveGateway: true
                        }))
                      : [];
                    const hasAnyProvs = catProvs.length > 0;

                    if (hasAnyProvs && selectedDirectProvider) {
                      return (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() =>
                            handleCategoryOnlyConfirm(selectedCategory, selectedDirectProvider)
                          }
                          className="w-full mt-2 min-h-[48px] px-5 rounded-full bg-gradient-to-r from-[#FF7715] to-[#EC5607] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_7px_24px_rgba(255,97,5,0.28)] cursor-pointer disabled:opacity-60"
                        >
                          <Send className="w-4 h-4" />
                          <span>
                            {isSubmitting
                              ? t('confirming_order', language)
                              : `Confirm Order (${selectedDirectProvider.provider_name})`}
                          </span>
                        </button>
                      );
                    }

                    if (!hasAnyProvs) {
                      return (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleCategoryOnlyConfirm(selectedCategory, null)}
                          className="w-full mt-2 min-h-[48px] px-5 rounded-full bg-gradient-to-r from-[#FF7715] to-[#EC5607] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_7px_24px_rgba(255,97,5,0.28)] cursor-pointer disabled:opacity-60"
                        >
                          <Send className="w-4 h-4" />
                          <span>
                            {isSubmitting
                              ? t('confirming_order', language)
                              : `Confirm Order (${selectedCategory.name})`}
                          </span>
                        </button>
                      );
                    }
                    return null;
                  })()}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full min-h-[43px] px-4 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{t('back_to_order_list', language)}</span>
                </button>
              </div>
            )}

            {/* STEP 1 (Legacy fallback when V2 permissions not assigned yet) */}
            {step === 'select' && !useV2Categories && (
              <div className="space-y-3">
                {cashEnabled && (
                  <div
                    className={`rounded-2xl border transition-all ${
                      selectedMethod === 'cash'
                        ? 'border-orange-500/80 bg-gradient-to-r from-orange-500/15 to-white/[0.03]'
                        : 'border-white/15 bg-white/[0.04] hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('cash')}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Banknote className="w-6 h-6 text-amber-400 shrink-0" />
                        <div>
                          <div className="text-sm sm:text-base font-bold text-white">{t('cash_payment', language)}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{t('pay_at_restaurant', language)}</div>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                          selectedMethod === 'cash'
                            ? 'border-orange-500 bg-orange-500'
                            : 'border-white/40'
                        }`}
                      >
                        {selectedMethod === 'cash' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  </div>
                )}

                {onlineEnabled && (
                  <div
                    className={`rounded-2xl border transition-all ${
                      selectedMethod === 'online'
                        ? 'border-orange-500/80 bg-gradient-to-r from-orange-500/15 to-white/[0.03]'
                        : 'border-white/15 bg-white/[0.04] hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('online')}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Smartphone className="w-6 h-6 text-amber-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-bold text-white">{t('online_payment', language)}</div>
                          <div className="text-xs text-slate-400 mt-0.5 truncate">
                            {providerSummarySubtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                          selectedMethod === 'online'
                            ? 'border-orange-500 bg-orange-500'
                            : 'border-white/40'
                        }`}
                      >
                        {selectedMethod === 'online' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>

                    {selectedMethod === 'online' && (
                      <div className="mx-3.5 pb-3.5 pt-3 border-t border-white/10 grid grid-cols-2 gap-2.5">
                        {activeProviders.map((prov) => {
                          const meta = getProviderVisualMeta(prov.provider_name);
                          return (
                            <button
                              key={prov.id}
                              type="button"
                              onClick={() => handlePickProvider(prov)}
                              className="min-h-[56px] px-3 py-2 rounded-xl bg-[#10121C] hover:bg-[#171B2A] border border-white/20 hover:border-orange-500/60 flex items-center justify-between gap-2 text-sm font-bold text-white cursor-pointer transition-all"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {prov.logo_url ? (
                                  <img
                                    src={resolveMediaUrl(prov.logo_url)}
                                    alt={prov.provider_name}
                                    className="w-9 h-9 rounded-lg object-contain shrink-0"
                                  />
                                ) : meta.logoDataUri ? (
                                  <img
                                    src={meta.logoDataUri}
                                    alt=""
                                    className="w-9 h-9 rounded-lg shrink-0"
                                  />
                                ) : (
                                  <span
                                    className="w-9 h-9 rounded-lg text-xs font-extrabold text-white flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: meta.color }}
                                  >
                                    {meta.initials}
                                  </span>
                                )}
                                <span className="truncate font-bold">{prov.provider_name}</span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {selectedMethod === 'cash' && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleCashConfirm}
                    className="w-full mt-2 min-h-[48px] px-5 rounded-full bg-gradient-to-r from-[#FF7715] to-[#EC5607] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_7px_24px_rgba(255,97,5,0.28)] cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? t('confirming_order', language)
                        : effectiveMode === 'addon_update'
                        ? t('confirm_cash_payment', language)
                        : t('confirm_cash_order', language)}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full min-h-[43px] px-4 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{t('back_to_order_list', language)}</span>
                </button>
              </div>
            )}

            {/* STEP 2: Online Provider QR + Submission Form */}
            {step === 'online_form' && selectedProvider && (
              <form onSubmit={handleOnlineSubmit} className="space-y-3.5">
                {/* Merchant QR & Copy Number Card */}
                <div
                  className={`p-3 rounded-2xl border border-white/15 bg-white/[0.05] grid gap-3.5 items-center ${
                    qrZoomed ? 'grid-cols-1 text-center' : 'grid-cols-[42%_1fr]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setQrZoomed((prev) => !prev)}
                    className={`bg-white rounded-xl p-1.5 cursor-pointer relative group ${
                      qrZoomed ? 'max-w-[240px] mx-auto w-full' : 'w-full'
                    }`}
                    title={qrZoomed ? 'Tap to shrink QR' : 'Tap to enlarge QR'}
                  >
                    <img
                      src={resolveMediaUrl(selectedProvider.qr_image_url)}
                      alt={`${selectedProvider.provider_name} Merchant QR`}
                      className="w-full aspect-square object-contain rounded-lg"
                    />
                    <span className="mt-1 inline-flex items-center justify-center gap-1 text-[10px] font-bold text-slate-600">
                      <ZoomIn className="w-3 h-3" />
                      <span>{qrZoomed ? t('tap_to_minimize_qr', language) : t('tap_to_zoom_qr', language)}</span>
                    </span>
                  </button>

                  <div className="min-w-0">
                    <div className="text-xs text-slate-300">
                      {t('provider_merchant_number', language, {
                        provider: selectedProvider.provider_name
                      })}
                    </div>
                    <div className="text-base sm:text-lg font-extrabold font-mono text-white tracking-wide my-1 break-all select-all">
                      {selectedProvider.merchant_number}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyMerchantNumber}
                      className="w-full min-h-[36px] px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedNumber ? t('copied_label', language) : t('copy_number', language)}</span>
                    </button>
                  </div>
                </div>

                {/* Required Customer Payment Number */}
                <div>
                  <label className="block text-xs sm:text-[13px] font-bold text-slate-100 mb-1.5">
                    {t('your_provider_number', language, {
                      provider: selectedProvider.provider_name
                    })}{' '}
                    <span className="text-amber-400">*</span>
                  </label>
                  <div className="flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl bg-white/[0.04] border border-white/15 focus-within:border-amber-400">
                    <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      required
                      value={customerPaymentNumber}
                      onChange={(e) => setCustomerPaymentNumber(e.target.value)}
                      placeholder={t('enter_paid_number_placeholder', language)}
                      maxLength={80}
                      className="w-full bg-transparent text-white text-sm sm:text-base outline-none placeholder:text-slate-400/80 py-2"
                    />
                  </div>
                </div>

                {/* Optional Transaction ID */}
                <div>
                  <label className="block text-xs sm:text-[13px] font-bold text-slate-100 mb-1.5">
                    {t('transaction_id_label', language)}{' '}
                    <span className="font-normal text-slate-400">{t('optional_label', language)}</span>
                  </label>
                  <div className="flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl bg-white/[0.04] border border-white/15 focus-within:border-amber-400">
                    <Hash className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={externalTransactionId}
                      onChange={(e) => setExternalTransactionId(e.target.value)}
                      placeholder={t('enter_trx_id_placeholder', language)}
                      maxLength={60}
                      className="w-full bg-transparent text-white text-sm sm:text-base outline-none placeholder:text-slate-400/80 py-2 uppercase"
                    />
                  </div>
                </div>

                {/* Optional Screenshot Upload */}
                <div>
                  <label className="block text-xs sm:text-[13px] font-bold text-slate-100 mb-1.5">
                    {t('payment_screenshot_label', language)}{' '}
                    <span className="font-normal text-slate-400">{t('optional_label', language)}</span>
                  </label>
                  {screenshotUrl ? (
                    <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/15 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={resolveMediaUrl(screenshotUrl)}
                          alt="Payment proof"
                          className="w-11 h-11 rounded-lg object-cover border border-white/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {screenshotName || t('screenshot_uploaded', language)}
                          </div>
                          <div className="text-[11px] text-emerald-400">{t('ready_to_submit', language)}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setScreenshotUrl('');
                          setScreenshotName('');
                        }}
                        className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                        title="Remove screenshot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="min-h-[46px] px-4 py-2.5 rounded-xl border border-dashed border-white/25 bg-white/[0.04] hover:border-amber-400/60 flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-200 cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{isUploadingScreenshot ? t('uploading_screenshot', language) : t('upload_screenshot', language)}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleScreenshotChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <p className="text-xs text-slate-300/80 flex items-start gap-2 pt-0.5">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{t('payment_verify_note', language)}</span>
                </p>

                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingScreenshot}
                  className="w-full min-h-[48px] px-5 rounded-full bg-gradient-to-r from-[#FF7715] to-[#EC5607] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_7px_24px_rgba(255,97,5,0.3)] cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSubmitting ? t('submitting_payment', language) : t('payment_done', language)}</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setErrorMsg('');
                    setStep('select');
                  }}
                  className="w-full min-h-[42px] px-4 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{t('change_payment_method', language)}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          /* STEP 3: Order Confirmed! */
          <div className="px-6 py-8 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-400 flex items-center justify-center mx-auto mb-4 shadow-[0_0_24px_rgba(16,185,129,0.28)]">
              <Check className="w-7 h-7 stroke-[2.5]" />
            </div>
            <h2 className="text-xl font-extrabold text-white">
              {effectiveMode === 'addon_update'
                ? t('order_updated_title', language)
                : t('order_confirmed_title', language)}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-[290px] mx-auto leading-relaxed">
              {successResult?.summaryText}
            </p>

            <div className="mt-5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2 text-left text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t('order_id_label', language)}</span>
                <span className="font-mono font-bold text-amber-400">{successResult?.orderNumber}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t('payment_method_label', language)}</span>
                <span className="font-bold text-white">{successResult?.paymentLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t('payment_status_label', language)}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35 font-bold">
                  {successResult?.paymentStatus === PAYMENT_STATUS.AWAITING_COLLECTION
                    ? t('pay_status_awaiting_collection', language)
                    : t('pay_status_pending_verification', language)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full mt-6 min-h-[46px] rounded-full bg-gradient-to-r from-[#FF7715] to-[#EC5607] hover:brightness-110 text-white font-extrabold text-sm cursor-pointer shadow-lg"
            >
              {t('done_label', language)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
