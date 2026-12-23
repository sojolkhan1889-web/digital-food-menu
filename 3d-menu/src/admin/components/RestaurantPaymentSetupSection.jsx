import React, { useState } from 'react';
import {
  Wallet,
  Banknote,
  QrCode,
  Globe,
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Check,
  X,
  AlertCircle,
  Eye,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Info,
  Image as ImageIcon
} from 'lucide-react';
import { compressImage } from '../../lib/imageCompressor';
import { resolveMediaUrl, uploadMediaFile } from '../../lib/mediaStorageService';
import { generateId, getProviderVisualMeta } from '../../data/customerPaymentService';

const MAX_QR_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_LOGO_BYTES = 1 * 1024 * 1024; // 1 MB
const ACCEPTED_QR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function extractCompressedDataUrl(compressed, fallback = '') {
  if (typeof compressed === 'string') return compressed || fallback;
  if (compressed && typeof compressed.dataUrl === 'string' && compressed.dataUrl) {
    return compressed.dataUrl;
  }
  return fallback;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export default function RestaurantPaymentSetupSection({
  isDark = false,
  settings,
  providers = [],
  capabilities = null,
  optionSettings = {},
  errorMsg = '',
  isSaving = false,
  lastSavedAt = '',
  onChangeSettings,
  onChangeOptionSettings,
  onChangeProviders,
  onArchiveProviderId
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [providerName, setProviderName] = useState('');
  const [merchantNumber, setMerchantNumber] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [qrImageUrl, setQrImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingQr, setIsUploadingQr] = useState(false);
  const [formError, setFormError] = useState('');
  const [previewQr, setPreviewQr] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const hasV2 = Boolean(capabilities?.hasV2Permissions);
  const authorizedCategories = capabilities?.authorizedCategories || [];
  const gatewayPermittedProviders = capabilities?.gatewayPermittedProviders || [];
  const hasGatewayPermission = gatewayPermittedProviders.length > 0;

  const enabled = Boolean(settings?.enabled);
  const cashEnabled = Boolean(settings?.cash_enabled);
  const onlineQrEnabled = Boolean(settings?.online_qr_enabled);

  // Check if any authorized category that has gateway-permitted providers is currently enabled
  const enabledGatewayParentCategory = hasV2
    ? authorizedCategories.find((cat) => {
        const isCatOn =
          optionSettings && optionSettings[cat.id] !== undefined
            ? Boolean(optionSettings[cat.id])
            : Boolean(cat.isEnabled);
        return isCatOn && (cat.gatewayPermittedProviders || []).length > 0;
      })
    : null;
  const showGatewayProvidersSection = hasV2
    ? Boolean(enabledGatewayParentCategory && hasGatewayPermission)
    : onlineQrEnabled;

  const renderCategoryIcon = (cat, isOn) => {
    const logoSrc = cat?.logo_url ? resolveMediaUrl(cat.logo_url) : null;
    if (logoSrc) {
      return (
        <div className="w-10 h-10 rounded-[5px] bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
          <img src={logoSrc} alt={cat.name} className="w-full h-full object-contain p-1" />
        </div>
      );
    }
    const key = String(cat?.icon_key || cat?.name || '').toLowerCase();
    const IconComp = key.includes('cash')
      ? Banknote
      : key.includes('qr')
      ? QrCode
      : key.includes('pos') || key.includes('card')
      ? CreditCard
      : key.includes('online')
      ? Globe
      : Wallet;
    const onBg = key.includes('cash')
      ? 'bg-emerald-600 text-white'
      : key.includes('qr')
      ? 'bg-orange-600 text-white'
      : key.includes('pos') || key.includes('card')
      ? 'bg-purple-600 text-white'
      : 'bg-blue-600 text-white';
    return (
      <div
        className={`w-10 h-10 rounded-[5px] flex items-center justify-center shrink-0 ${
          isOn
            ? onBg
            : isDark
            ? 'bg-slate-800 text-slate-400'
            : 'bg-white border border-slate-200 text-slate-500'
        }`}
      >
        <IconComp className="w-5 h-5" />
      </div>
    );
  };

  const handleToggleDynamicCategory = (cat) => {
    const currentOn =
      optionSettings && optionSettings[cat.id] !== undefined
        ? Boolean(optionSettings[cat.id])
        : Boolean(cat.isEnabled);
    const nextOn = !currentOn;
    const nextMap = {
      ...(optionSettings || {}),
      [cat.id]: nextOn
    };
    const nextSettings = {
      ...settings,
      ...(cat.id === 'gpo_cash' ? { cash_enabled: nextOn } : {}),
      ...(cat.id === 'gpo_qr' ? { online_qr_enabled: nextOn } : {})
    };
    if (onChangeOptionSettings) {
      onChangeOptionSettings(nextMap, nextSettings);
    } else if (onChangeSettings) {
      onChangeSettings(nextSettings);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    const firstAllowed = gatewayPermittedProviders[0] || null;
    setSelectedOptionId(firstAllowed?.id || '');
    setProviderName(firstAllowed?.name || '');
    setMerchantNumber('');
    setLogoUrl(firstAllowed?.logo_url || '');
    setQrImageUrl('');
    setIsActive(true);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (prov) => {
    setEditingId(prov.id);
    const matchedOpt =
      gatewayPermittedProviders.find(
        (g) =>
          g.id === prov.payment_option_id ||
          String(g.name || '').toLowerCase() === String(prov.provider_name || '').toLowerCase()
      ) || null;
    setSelectedOptionId(matchedOpt?.id || prov.payment_option_id || '');
    setProviderName(prov.provider_name || matchedOpt?.name || '');
    setMerchantNumber(prov.merchant_number || '');
    setLogoUrl(matchedOpt?.logo_url || prov.logo_url || '');
    setQrImageUrl(prov.qr_image_url || '');
    setIsActive(prov.is_active !== false);
    setFormError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');

    const isPng = file.type === 'image/png' || String(file.name || '').toLowerCase().endsWith('.png');
    if (!isPng) {
      setFormError('Provider logo must be a PNG file (.png).');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFormError('Provider logo image must be 1 MB or smaller.');
      e.target.value = '';
      return;
    }

    setIsUploadingLogo(true);
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      let optimizedDataUrl = rawDataUrl;
      // Preserve crisp original PNG edges & trim excess transparent margins
      if (file.size > 350 * 1024) {
        try {
          const compressed = await compressImage(rawDataUrl, {
            maxWidth: 512,
            maxHeight: 512,
            quality: 1.0,
            autoTrimTransparency: true,
            preferWebP: false
          });
          optimizedDataUrl = extractCompressedDataUrl(compressed, rawDataUrl);
        } catch {
          optimizedDataUrl = rawDataUrl;
        }
      }
      const uploaded = await uploadMediaFile(optimizedDataUrl, {
        filename: `provider_logo_${Date.now()}`,
        folder: 'payment-logos'
      });
      if (!uploaded?.url) {
        throw new Error('Could not process provider logo image.');
      }
      setLogoUrl(uploaded.url);
    } catch (err) {
      setFormError(err.message || 'Failed to upload provider logo.');
    } finally {
      setIsUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleQrFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');

    if (!ACCEPTED_QR_TYPES.includes(file.type)) {
      setFormError('Invalid file format. Please upload a PNG, JPG, or WebP QR code image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_QR_BYTES) {
      setFormError('QR code image must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }

    setIsUploadingQr(true);
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      let optimizedDataUrl = rawDataUrl;
      try {
        const compressed = await compressImage(rawDataUrl, {
          maxWidth: 1000,
          maxHeight: 1000,
          quality: 0.92
        });
        optimizedDataUrl = extractCompressedDataUrl(compressed, rawDataUrl);
      } catch {
        optimizedDataUrl = rawDataUrl;
      }
      const uploaded = await uploadMediaFile(optimizedDataUrl, {
        filename: `merchant_qr_${Date.now()}`,
        folder: 'payment-qr'
      });
      if (!uploaded?.url) {
        throw new Error('Could not process QR code image.');
      }
      setQrImageUrl(uploaded.url);
    } catch (err) {
      setFormError(err.message || 'Failed to upload QR image.');
    } finally {
      setIsUploadingQr(false);
      e.target.value = '';
    }
  };

  const handleSaveProvider = () => {
    setFormError('');
    const allowedOpt = hasV2
      ? gatewayPermittedProviders.find((g) => g.id === selectedOptionId) || null
      : null;
    const cleanName = String(allowedOpt?.name || providerName || '').trim();
    const cleanNumber = String(merchantNumber || '').trim();
    const cleanLogo = String(allowedOpt?.logo_url || logoUrl || '').trim() || null;
    const cleanQr = String(qrImageUrl || '').trim();

    if (hasV2 && !allowedOpt) {
      setFormError('Select an authorized payment provider from the dropdown.');
      return;
    }
    if (!cleanName) {
      setFormError('Enter the payment provider name.');
      return;
    }
    if (!cleanNumber) {
      setFormError('Enter the merchant payment number or account ID.');
      return;
    }
    if (!cleanQr) {
      setFormError('Please upload your merchant QR code image.');
      return;
    }

    const duplicate = (providers || []).find(
      (p) =>
        p.id !== editingId &&
        String(p.provider_name || '').trim().toLowerCase() === cleanName.toLowerCase() &&
        String(p.merchant_number || '').trim() === cleanNumber
    );
    if (duplicate) {
      setFormError(`"${cleanName}" with merchant number "${cleanNumber}" already exists.`);
      return;
    }

    if (editingId) {
      const next = (providers || []).map((p) => {
        if (p.id !== editingId) return p;
        const numberOrQrChanged =
          String(p.merchant_number || '').trim() !== cleanNumber ||
          String(p.qr_image_url || '').trim() !== cleanQr;
        return {
          ...p,
          provider_name: cleanName,
          merchant_number: cleanNumber,
          logo_url: cleanLogo,
          qr_image_url: cleanQr,
          payment_option_id: allowedOpt?.id || p.payment_option_id || null,
          gateway_registry_id: allowedOpt?.readyGateway?.id || p.gateway_registry_id || null,
          is_active: isActive,
          version: Number(p.version || 1) + (numberOrQrChanged ? 1 : 0)
        };
      });
      const nextSettings = !onlineQrEnabled ? { ...settings, online_qr_enabled: true } : settings;
      if (!onlineQrEnabled) {
        onChangeSettings && onChangeSettings(nextSettings, next);
      }
      onChangeProviders && onChangeProviders(next, nextSettings);
    } else {
      const newProv = {
        id: generateId('prov'),
        payment_type: 'online_qr',
        provider_name: cleanName,
        merchant_number: cleanNumber,
        logo_url: cleanLogo,
        qr_image_url: cleanQr,
        payment_option_id: allowedOpt?.id || null,
        gateway_registry_id: allowedOpt?.readyGateway?.id || null,
        sort_order: (providers || []).length,
        is_active: isActive,
        is_archived: false,
        version: 1
      };
      const next = [...(providers || []), newProv];
      const nextSettings = !onlineQrEnabled ? { ...settings, online_qr_enabled: true } : settings;
      if (!onlineQrEnabled) {
        onChangeSettings && onChangeSettings(nextSettings, next);
      }
      onChangeProviders && onChangeProviders(next, nextSettings);
    }
    closeForm();
  };

  const handleConfirmDeleteProvider = () => {
    if (!deleteTarget) return;
    const next = (providers || []).filter((p) => p.id !== deleteTarget.id);
    onChangeProviders && onChangeProviders(next);
    onArchiveProviderId && onArchiveProviderId(deleteTarget.id);
    if (editingId === deleteTarget.id) {
      closeForm();
    }
    setDeleteTarget(null);
  };

  const toggleProviderActive = (id) => {
    const next = (providers || []).map((p) =>
      p.id === id ? { ...p, is_active: p.is_active === false } : p
    );
    onChangeProviders && onChangeProviders(next);
  };

  return (
    <div
      className={`p-6 rounded-[5px] border ${
        isDark ? 'bg-[#111827] border-slate-800' : 'bg-white border-slate-300 shadow-sm'
      }`}
    >
      {/* Header + Master Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Wallet className="w-5 h-5 text-orange-600" />
            <h3 className={`text-base sm:text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Setup Phone Menu Payment Receiving Method
            </h3>
          </div>
          <p className={`text-sm sm:text-[14px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Allow customers to choose Cash or your configured Online QR wallets directly after confirming their table order.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {isSaving ? (
            <span className="px-2.5 py-1 rounded-[5px] text-[11px] font-bold bg-orange-500/15 text-orange-600 dark:text-orange-400">
              Saving...
            </span>
          ) : lastSavedAt ? (
            <span className="px-2.5 py-1 rounded-[5px] text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
              <Check className="w-3 h-3" />
              <span>Saved</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={() =>
              onChangeSettings &&
              onChangeSettings({
                ...settings,
                enabled: !enabled
              })
            }
            className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-[5px] border text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
              enabled
                ? 'bg-emerald-600/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                : isDark
                ? 'bg-slate-800 border-slate-700 text-slate-300'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            {enabled ? (
              <ToggleRight className="w-5 h-5 text-emerald-500" />
            ) : (
              <ToggleLeft className="w-5 h-5 text-slate-400" />
            )}
            <span>{enabled ? 'Digital Payment Enabled' : 'Digital Payment Disabled'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-4 p-3 rounded-[5px] bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!enabled ? (
        <div
          className={`mt-5 p-4 rounded-[5px] border border-dashed text-xs sm:text-sm ${
            isDark
              ? 'bg-[#0B0F19] border-slate-700 text-slate-400'
              : 'bg-slate-50 border-slate-300 text-slate-600'
          }`}
        >
          Customer Payment checkout is currently turned <strong>OFF</strong> for your digital menu. When a customer confirms an order, it will go directly to Order Management without showing the Payment Method screen. Your saved Online QR providers remain safely stored.
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {/* Payment Type Selection Cards — Dynamic from Global Payment Methods V2 when assigned */}
          <div>
            <p className={`text-xs font-bold uppercase tracking-wider mb-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Select Active Payment Methods
            </p>
            {hasV2 ? (
              authorizedCategories.length === 0 ? (
                <div
                  className={`p-4 rounded-[5px] border border-dashed text-xs sm:text-sm ${
                    isDark ? 'bg-[#0B0F19] border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-300 text-slate-600'
                  }`}
                >
                  No payment methods are currently assigned to your restaurant. Contact PhoneMenu support to enable payment options.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {authorizedCategories.map((cat) => {
                    const isCatOn =
                      optionSettings && optionSettings[cat.id] !== undefined
                        ? Boolean(optionSettings[cat.id])
                        : Boolean(cat.isEnabled);
                    const isQrTone = String(cat.icon_key || cat.name).toLowerCase().includes('qr');
                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleToggleDynamicCategory(cat)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleToggleDynamicCategory(cat);
                          }
                        }}
                        className={`p-4 rounded-[5px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                          isCatOn
                            ? isQrTone
                              ? isDark
                                ? 'bg-orange-950/25 border-orange-500/60'
                                : 'bg-orange-50/60 border-orange-500'
                              : isDark
                              ? 'bg-emerald-950/25 border-emerald-500/60'
                              : 'bg-emerald-50/60 border-emerald-500'
                            : isDark
                            ? 'bg-[#0B0F19] border-slate-700 hover:border-slate-600'
                            : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {renderCategoryIcon(cat, isCatOn)}
                          <div>
                            <div className={`text-sm font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              <span>{cat.name}</span>
                              {cat.hasGatewayPermission && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-500/15 text-orange-600 dark:text-orange-400">
                                  Gateway Ready
                                </span>
                              )}
                            </div>
                            <p className={`text-xs mt-0.5 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              {cat.description || 'Customers select this method when confirming their order.'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold shrink-0 ${
                            isCatOn
                              ? isQrTone
                                ? 'bg-orange-600 text-white'
                                : 'bg-emerald-600 text-white'
                              : isDark
                              ? 'bg-slate-800 text-slate-400'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isCatOn ? 'Enabled' : 'Off'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Cash Payment Card */}
              <div
                onClick={() =>
                  onChangeSettings &&
                  onChangeSettings({ ...settings, cash_enabled: !cashEnabled })
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChangeSettings &&
                      onChangeSettings({ ...settings, cash_enabled: !cashEnabled });
                  }
                }}
                className={`p-4 rounded-[5px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  cashEnabled
                    ? isDark
                      ? 'bg-emerald-950/25 border-emerald-500/60'
                      : 'bg-emerald-50/60 border-emerald-500'
                    : isDark
                    ? 'bg-[#0B0F19] border-slate-700 hover:border-slate-600'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-[5px] flex items-center justify-center shrink-0 ${
                      cashEnabled
                        ? 'bg-emerald-600 text-white'
                        : isDark
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-white border border-slate-200 text-slate-500'
                    }`}
                  >
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div>
                    <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Cash Payment
                    </div>
                    <p className={`text-xs mt-0.5 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      Customers pay cash at the table or counter. Orders start as Awaiting Collection until staff marks Cash Collected.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold shrink-0 ${
                    cashEnabled
                      ? 'bg-emerald-600 text-white'
                      : isDark
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {cashEnabled ? 'Enabled' : 'Off'}
                </span>
              </div>

              {/* Online QR Payment Card */}
              <div
                onClick={() =>
                  onChangeSettings &&
                  onChangeSettings({ ...settings, online_qr_enabled: !onlineQrEnabled })
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChangeSettings &&
                      onChangeSettings({ ...settings, online_qr_enabled: !onlineQrEnabled });
                  }
                }}
                className={`p-4 rounded-[5px] border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  onlineQrEnabled
                    ? isDark
                      ? 'bg-orange-950/25 border-orange-500/60'
                      : 'bg-orange-50/60 border-orange-500'
                    : isDark
                    ? 'bg-[#0B0F19] border-slate-700 hover:border-slate-600'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-[5px] flex items-center justify-center shrink-0 ${
                      onlineQrEnabled
                        ? 'bg-orange-600 text-white'
                        : isDark
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-white border border-slate-200 text-slate-500'
                    }`}
                  >
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Online QR Payment
                    </div>
                    <p className={`text-xs mt-0.5 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      Show your merchant QR &amp; payment number for local wallets or bank QR apps and verify customer submissions.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold shrink-0 ${
                    onlineQrEnabled
                      ? 'bg-orange-600 text-white'
                      : isDark
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {onlineQrEnabled ? 'Enabled' : 'Off'}
                </span>
              </div>
            </div>
            )}
          </div>

          {/* Online QR / Gateway-Permitted Providers Section */}
          {showGatewayProvidersSection && (
            <div
              className={`p-4 sm:p-5 rounded-[5px] border ${
                isDark ? 'bg-[#0B0F19] border-slate-800' : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h4 className={`text-sm sm:text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Online QR Payment Providers ({providers.length})
                  </h4>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Add any payment wallet or bank QR used in your country. Only your configured providers are shown to customers.
                  </p>
                </div>

                {!isFormOpen && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="px-4 py-2 rounded-[5px] bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Online QR Payment</span>
                  </button>
                )}
              </div>

              {/* Create / Edit Provider Form */}
              {isFormOpen && (
                <div
                  className={`mb-5 p-4 sm:p-5 rounded-[5px] border ${
                    isDark ? 'bg-[#111827] border-orange-500/40' : 'bg-white border-orange-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-orange-600" />
                      <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {editingId ? 'Update QR Payment Provider' : 'Create Online QR Payment'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={closeForm}
                      className={`p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {formError && (
                    <div className="mb-4 p-2.5 rounded-[5px] bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={`text-xs font-semibold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        {hasV2 ? 'Select Payment Provider' : 'Provider Name'} <span className="text-orange-600">*</span>
                      </label>
                      {hasV2 ? (
                        <select
                          value={selectedOptionId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedOptionId(nextId);
                            const opt = gatewayPermittedProviders.find((g) => g.id === nextId);
                            if (opt) {
                              setProviderName(opt.name);
                              setLogoUrl(opt.logo_url || '');
                            }
                          }}
                          className={`w-full px-3 py-2 rounded-[5px] border text-sm font-semibold focus:outline-none focus:border-orange-500 ${
                            isDark
                              ? 'bg-[#0B0F19] border-slate-700 text-white'
                              : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          {gatewayPermittedProviders.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={providerName}
                          onChange={(e) => setProviderName(e.target.value)}
                          placeholder="e.g. bKash, Nagad, PayPay, UPI, PayNow, Zelle"
                          maxLength={60}
                          className={`w-full px-3 py-2 rounded-[5px] border text-sm font-semibold focus:outline-none focus:border-orange-500 ${
                            isDark
                              ? 'bg-[#0B0F19] border-slate-700 text-white'
                              : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={`text-xs font-semibold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Merchant Number / Payment ID <span className="text-orange-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={merchantNumber}
                        onChange={(e) => setMerchantNumber(e.target.value)}
                        placeholder="e.g. 01XXXXXXXXX, +65XXXXXXXX, merchant@upi"
                        maxLength={80}
                        className={`w-full px-3 py-2 rounded-[5px] border text-sm font-mono font-semibold focus:outline-none focus:border-orange-500 ${
                          isDark
                            ? 'bg-[#0B0F19] border-slate-700 text-white'
                            : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* 1. Provider Logo Image — Auto-loaded from Global Catalog in V2 */}
                  <div className="mt-4">
                    <label className={`text-xs font-semibold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Provider Logo Image{' '}
                      <span className="text-[11px] font-normal text-slate-500">
                        {hasV2
                          ? '(Managed automatically from Global Payment Catalog)'
                          : '(PNG format only · Shown on Customer Menu)'}
                      </span>
                    </label>

                    {hasV2 ? (
                      <div className={`p-3 rounded-[5px] border flex items-center gap-3 ${isDark ? 'bg-[#0B0F19] border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                        {logoUrl ? (
                          <img
                            src={resolveMediaUrl(logoUrl)}
                            alt={providerName}
                            className="w-12 h-12 rounded-[5px] object-contain bg-white border border-slate-300 p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-[5px] bg-orange-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {String(providerName || '?').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="text-xs">
                          <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {providerName || 'Selected Provider'}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            Logo is synced automatically from Super Admin Global Payment Methods.
                          </div>
                        </div>
                      </div>
                    ) : (
                    <>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      {logoUrl ? (
                        <div className="relative shrink-0 flex flex-col items-center">
                          <img
                            src={resolveMediaUrl(logoUrl)}
                            alt="Provider Logo Preview"
                            className="w-20 h-20 rounded-[5px] object-contain bg-white border border-slate-300 p-1.5"
                          />
                          <button
                            type="button"
                            onClick={() => setLogoUrl('')}
                            className="mt-1 text-[11px] font-semibold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      ) : null}

                      <label
                        className={`flex-1 w-full sm:w-auto px-4 py-4 rounded-[5px] border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                          isDark
                            ? 'border-slate-700 hover:border-orange-500 bg-[#0B0F19] text-slate-300'
                            : 'border-slate-300 hover:border-orange-500 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <ImageIcon className="w-5 h-5 text-orange-600 mb-1" />
                        <span className="text-xs font-bold">
                          {isUploadingLogo
                            ? 'Uploading Provider Logo...'
                            : logoUrl
                            ? 'Click to replace Provider PNG Logo'
                            : 'Click to upload Provider PNG Logo'}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          PNG file only (.png) · Crisp icon for checkout cards
                        </span>
                        <input
                          type="file"
                          accept="image/png,.png"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Simple Important Note for Provider Logo */}
                    <div
                      className={`mt-2.5 p-3 rounded-[5px] border text-xs leading-relaxed ${
                        isDark
                          ? 'bg-orange-950/20 border-orange-500/30 text-orange-200'
                          : 'bg-orange-50/70 border-orange-200 text-slate-700'
                      }`}
                    >
                      <div className="font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5 mb-1">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>Important Note — Provider Logo Upload Guide:</span>
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5 text-[11px] sm:text-xs">
                        <li><strong>File Format:</strong> Strictly <strong>PNG (.png)</strong> square app icon (no wide empty white borders).</li>
                        <li><strong>Recommended Logo Size:</strong> <strong>256 × 256 px</strong> or <strong>512 × 512 px</strong> (1:1 full-bleed square icon, max <strong>1 MB</strong>) so it fills the customer payment button clearly without looking small or blurry.</li>
                      </ul>
                    </div>
                    </>
                    )}
                  </div>

                  {/* 2. Merchant QR Code Image Upload */}
                  <div className="mt-4">
                    <label className={`text-xs font-semibold block mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      Merchant QR Code Image <span className="text-orange-600">*</span>{' '}
                      <span className="text-[11px] font-normal text-slate-500">(PNG, JPG, or WebP · Max 2 MB)</span>
                    </label>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      {qrImageUrl ? (
                        <div className="relative group shrink-0">
                          <img
                            src={resolveMediaUrl(qrImageUrl)}
                            alt="Merchant QR Preview"
                            className="w-28 h-28 rounded-[5px] object-contain bg-white border border-slate-300 p-1"
                          />
                          <button
                            type="button"
                            onClick={() => setPreviewQr({ name: providerName || 'Merchant QR', url: qrImageUrl })}
                            className="mt-1.5 w-full text-[11px] font-semibold text-orange-600 hover:underline flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Enlarge</span>
                          </button>
                        </div>
                      ) : null}

                      <label
                        className={`flex-1 w-full sm:w-auto px-4 py-5 rounded-[5px] border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                          isDark
                            ? 'border-slate-700 hover:border-orange-500 bg-[#0B0F19] text-slate-300'
                            : 'border-slate-300 hover:border-orange-500 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <Upload className="w-5 h-5 text-orange-600 mb-1.5" />
                        <span className="text-xs font-bold">
                          {isUploadingQr
                            ? 'Uploading QR code...'
                            : qrImageUrl
                            ? 'Click to replace Merchant QR image'
                            : 'Click to upload Merchant QR code'}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          Ensure your QR is crisp and clearly scannable
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleQrFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Simple Important Note for QR Code Image */}
                    <div
                      className={`mt-2.5 p-3 rounded-[5px] border text-xs leading-relaxed ${
                        isDark
                          ? 'bg-sky-950/20 border-sky-500/30 text-sky-200'
                          : 'bg-sky-50/70 border-sky-200 text-slate-700'
                      }`}
                    >
                      <div className="font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1.5 mb-1">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>Important Note — Merchant QR Code Upload Guide:</span>
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5 text-[11px] sm:text-xs">
                        <li><strong>Recommended QR Size:</strong> <strong>600 × 600 px</strong> to <strong>1000 × 1000 px</strong> (1:1 square, PNG/JPG/WebP, max <strong>2 MB</strong>).</li>
                        <li><strong>Scanning Tip:</strong> Crop tightly around the QR box keeping a clean white margin. Avoid blurry screenshots, shadows, or tilted photos so customers can scan immediately.</li>
                      </ul>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="rounded border-slate-400 text-orange-600 focus:ring-orange-500"
                      />
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                        Active for customer checkout
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={closeForm}
                        className={`px-3.5 py-2 rounded-[5px] border text-xs font-bold cursor-pointer ${
                          isDark
                            ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isUploadingQr || isUploadingLogo}
                        onClick={handleSaveProvider}
                        className="px-4 py-2 rounded-[5px] bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{editingId ? 'Update QR Payment' : 'Save QR Provider'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Provider Cards List */}
              {providers.length === 0 ? (
                <div
                  className={`p-6 rounded-[5px] border border-dashed text-center ${
                    isDark ? 'border-slate-700 bg-[#111827]' : 'border-slate-300 bg-white'
                  }`}
                >
                  <QrCode className="w-8 h-8 text-orange-500/70 mx-auto mb-2" />
                  <p className={`text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    No Online QR Payment Provider Configured
                  </p>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Click &ldquo;Create Online QR Payment&rdquo; above to upload your restaurant&apos;s QR code and merchant number.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {providers.map((prov) => {
                    const meta = getProviderVisualMeta(prov.provider_name);
                    return (
                      <div
                        key={prov.id}
                        className={`p-3.5 rounded-[5px] border flex items-center justify-between gap-3 ${
                          isDark ? 'bg-[#111827] border-slate-700' : 'bg-white border-slate-200 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewQr({ name: prov.provider_name, url: prov.qr_image_url })}
                            className="w-14 h-14 rounded-[5px] bg-white border border-slate-200 p-1 shrink-0 cursor-pointer hover:border-orange-500 transition-colors"
                            title="Click to preview full QR code"
                          >
                            <img
                              src={resolveMediaUrl(prov.qr_image_url)}
                              alt={`${prov.provider_name} QR`}
                              className="w-full h-full object-contain"
                            />
                          </button>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              {prov.logo_url ? (
                                <img
                                  src={resolveMediaUrl(prov.logo_url)}
                                  alt=""
                                  className="w-7 h-7 rounded-md object-contain bg-white border border-slate-200 shrink-0"
                                />
                              ) : meta.logoDataUri ? (
                                <img src={meta.logoDataUri} alt="" className="w-6 h-6 rounded-md shrink-0" />
                              ) : (
                                <span
                                  className="w-4 h-4 rounded-xs text-[9px] font-extrabold text-white inline-flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: meta.color }}
                                >
                                  {meta.initials}
                                </span>
                              )}
                              <span className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {prov.provider_name}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleProviderActive(prov.id)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                  prov.is_active !== false
                                    ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-slate-500/15 text-slate-500'
                                }`}
                              >
                                {prov.is_active !== false ? 'Active' : 'Paused'}
                              </button>
                            </div>
                            <div className={`text-xs font-mono mt-1 truncate ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                              {prov.merchant_number}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(prov)}
                            className={`p-2 rounded-[5px] border text-xs font-bold cursor-pointer ${
                              isDark
                                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                            title="Edit provider"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(prov)}
                            className="p-2 rounded-[5px] border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            title="Delete provider"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className={`text-[11px] mt-3 flex items-center gap-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                <ShieldCheck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <span>Remember to click &ldquo;Save Restaurant Settings&rdquo; below to publish changes to your customer menu.</span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Full QR Lightbox Preview */}
      {previewQr && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewQr(null)}
        >
          <div
            className={`w-full max-w-sm rounded-xl border p-5 ${
              isDark ? 'bg-[#111827] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold">{previewQr.name} · Merchant QR</h4>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                className="p-1 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white rounded-lg p-3 border border-slate-200">
              <img
                src={resolveMediaUrl(previewQr.url)}
                alt={previewQr.name}
                className="w-full max-h-80 object-contain mx-auto"
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className={`w-full max-w-md rounded-xl border p-5 shadow-xl ${
              isDark ? 'bg-[#111827] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-bold">Remove {deleteTarget.provider_name}?</h4>
            <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              This removes <strong>{deleteTarget.provider_name} ({deleteTarget.merchant_number})</strong> from active checkout options after you save settings. Existing historical payment records remain preserved.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className={`px-4 py-2 rounded-[5px] border text-xs font-bold cursor-pointer ${
                  isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProvider}
                className="px-4 py-2 rounded-[5px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Remove Provider
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
