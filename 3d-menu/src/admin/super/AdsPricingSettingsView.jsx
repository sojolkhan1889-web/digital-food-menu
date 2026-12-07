import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  Settings,
  Tag,
  Bell,
  Image as ImageIcon,
  Wallet,
  CalendarDays,
  Eye,
  Plus,
  MoreVertical,
  Info,
  RotateCcw,
  Save,
  X,
  CheckCircle2,
  Trash2,
  Pencil,
  Globe
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import {
  ADS_CURRENCY_OPTIONS,
  computeNotificationPackagePricing,
  createDefaultAdsPricingSettings,
  loadAdsPricingSettings,
  resolvePricingForCurrency,
  saveAdRates,
  saveAdPackage,
  toggleAdPackageStatus,
  deleteAdPackage,
  saveNotificationPackage,
  toggleNotificationPackageStatus,
  deleteNotificationPackage,
  resetCurrencyOverride
} from './adsPricingService';

export default function AdsPricingSettingsView({
  onShowToast,
  onNavigateDigitalMarketing
}) {
  const [settings, setSettings] = useState(createDefaultAdsPricingSettings);
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState('BDT');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('rates'); // 'rates' | 'packages'
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);

  const resolvedView = useMemo(
    () => resolvePricingForCurrency(settings, selectedCurrencyCode),
    [settings, selectedCurrencyCode]
  );
  const activeCurrencyMeta = resolvedView.currencyMeta;
  const activePackages = resolvedView.packages || [];

  // Ad Rates form state
  const [ratesForm, setRatesForm] = useState(createDefaultAdsPricingSettings().rates);
  const [savingRates, setSavingRates] = useState(false);

  // Package Builder channel selector ('more_offers' | 'notification')
  const [pkgChannel, setPkgChannel] = useState('more_offers');

  // More Offers Package Builder form state
  const [editingPkgId, setEditingPkgId] = useState('pkg_basic');
  const [pkgForm, setPkgForm] = useState({
    id: 'pkg_basic',
    name: 'Basic Package',
    price: '175',
    durationDays: '7',
    impressionsLimit: '1750',
    active: true
  });
  const [savingPkg, setSavingPkg] = useState(false);
  const [openMenuPkgId, setOpenMenuPkgId] = useState(null);

  // Notification Package Builder form state
  const activeNotifPackages = resolvedView.notificationPackages || [];
  const [editingNotifPkgId, setEditingNotifPkgId] = useState('npkg_basic');
  const [notifPkgForm, setNotifPkgForm] = useState({
    id: 'npkg_basic',
    name: 'Basic',
    sendingSessions: '2',
    audienceLimitPerSession: '250',
    active: true
  });
  const [savingNotifPkg, setSavingNotifPkg] = useState(false);
  const [openNotifMenuId, setOpenNotifMenuId] = useState(null);

  const syncFromStore = async (forceRefresh = false, currencyOverrideCode = null) => {
    try {
      const data = await loadAdsPricingSettings(forceRefresh);
      setSettings(data);
      const code = currencyOverrideCode || selectedCurrencyCode;
      const view = resolvePricingForCurrency(data, code);
      setRatesForm(view.rates);

      // Keep selected package in sync if it exists
      const target = (view.packages || []).find(p => p.id === editingPkgId) || view.packages?.[0];
      if (target && !editingPkgId) {
        // leave empty if adding new
      } else if (target) {
        setEditingPkgId(target.id);
        setPkgForm({
          id: target.id,
          name: target.name,
          price: String(target.price),
          durationDays: String(target.durationDays),
          impressionsLimit: String(target.impressionsLimit),
          active: target.active !== false
        });
      }

      const notifTarget = (view.notificationPackages || []).find(p => p.id === editingNotifPkgId) || view.notificationPackages?.[0];
      if (notifTarget && editingNotifPkgId !== null) {
        setEditingNotifPkgId(notifTarget.id);
        setNotifPkgForm({
          id: notifTarget.id,
          name: notifTarget.name,
          sendingSessions: String(notifTarget.sendingSessions),
          audienceLimitPerSession: String(notifTarget.audienceLimitPerSession),
          active: notifTarget.active !== false
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCurrencyChange = (nextCode) => {
    setSelectedCurrencyCode(nextCode);
    const view = resolvePricingForCurrency(settings, nextCode);
    setRatesForm(view.rates);
    const target = (view.packages || []).find(p => p.id === editingPkgId) || view.packages?.[0];
    if (target) {
      setEditingPkgId(target.id);
      setPkgForm({
        id: target.id,
        name: target.name,
        price: String(target.price),
        durationDays: String(target.durationDays),
        impressionsLimit: String(target.impressionsLimit),
        active: target.active !== false
      });
    }
  };

  const handleResetCurrency = async () => {
    const res = await resetCurrencyOverride(selectedCurrencyCode);
    if (res?.settings) {
      setSettings(res.settings);
      const view = resolvePricingForCurrency(res.settings, selectedCurrencyCode);
      setRatesForm(view.rates);
      const target = (view.packages || []).find(p => p.id === editingPkgId) || view.packages?.[0];
      if (target) {
        setPkgForm({
          id: target.id,
          name: target.name,
          price: String(target.price),
          durationDays: String(target.durationDays),
          impressionsLimit: String(target.impressionsLimit),
          active: target.active !== false
        });
      }
    }
    onShowToast && onShowToast(`${activeCurrencyMeta.code} pricing reset to auto-converted from BDT.`);
  };

  useEffect(() => {
    syncFromStore(false);

    const channel = supabase
      .channel('realtime_ads_pricing_settings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings',
        filter: 'id=eq.ads_pricing_settings_v1'
      }, () => {
        syncFromStore(true);
      })
      .subscribe();

    const onUpdated = () => syncFromStore(true);
    window.addEventListener('ads_pricing_updated', onUpdated);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('ads_pricing_updated', onUpdated);
    };
  }, []);

  const handleSelectPackage = (pkg) => {
    setOpenMenuPkgId(null);
    setEditingPkgId(pkg.id);
    setPkgForm({
      id: pkg.id,
      name: pkg.name,
      price: String(pkg.price),
      durationDays: String(pkg.durationDays),
      impressionsLimit: String(pkg.impressionsLimit),
      active: pkg.active !== false
    });
  };

  const handleAddNewPackage = () => {
    setOpenMenuPkgId(null);
    setEditingPkgId(null);
    setPkgForm({
      id: '',
      name: '',
      price: '500',
      durationDays: '7',
      impressionsLimit: '5000',
      active: true
    });
  };

  const handleResetPackageForm = () => {
    if (editingPkgId) {
      const orig = activePackages.find(p => p.id === editingPkgId);
      if (orig) {
        handleSelectPackage(orig);
        return;
      }
    }
    handleAddNewPackage();
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    setSavingRates(true);
    try {
      const res = await saveAdRates(ratesForm, selectedCurrencyCode);
      if (res?.settings) {
        setSettings(res.settings);
        const view = resolvePricingForCurrency(res.settings, selectedCurrencyCode);
        setRatesForm(view.rates);
      }
      onShowToast && onShowToast(`Ad Rates (${activeCurrencyMeta.code}) saved and synced across the platform!`);
    } finally {
      setSavingRates(false);
    }
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    if (!pkgForm.name.trim()) {
      onShowToast && onShowToast('Please enter a Package Name.', 'warning');
      return;
    }
    setSavingPkg(true);
    try {
      const res = await saveAdPackage({
        id: editingPkgId || undefined,
        name: pkgForm.name.trim(),
        price: Number(pkgForm.price || 0),
        durationDays: Number(pkgForm.durationDays || 7),
        impressionsLimit: Number(pkgForm.impressionsLimit || 1000),
        active: pkgForm.active
      }, selectedCurrencyCode);
      if (res?.settings) {
        setSettings(res.settings);
        const view = resolvePricingForCurrency(res.settings, selectedCurrencyCode);
        const latest = editingPkgId
          ? view.packages.find(p => p.id === editingPkgId)
          : view.packages[view.packages.length - 1];
        if (latest) handleSelectPackage(latest);
      }
      onShowToast && onShowToast(editingPkgId ? `Package (${activeCurrencyMeta.code}) updated!` : 'New package created!');
    } finally {
      setSavingPkg(false);
    }
  };

  const handleSelectNotifPackage = (pkg) => {
    setOpenNotifMenuId(null);
    setEditingNotifPkgId(pkg.id);
    setNotifPkgForm({
      id: pkg.id,
      name: pkg.name,
      sendingSessions: String(pkg.sendingSessions || 1),
      audienceLimitPerSession: String(pkg.audienceLimitPerSession || 100),
      active: pkg.active !== false
    });
  };

  const handleAddNewNotifPackage = () => {
    setOpenNotifMenuId(null);
    setEditingNotifPkgId(null);
    setNotifPkgForm({
      id: '',
      name: '',
      sendingSessions: '2',
      audienceLimitPerSession: '250',
      active: true
    });
  };

  const handleResetNotifPackageForm = () => {
    if (editingNotifPkgId) {
      const orig = activeNotifPackages.find(p => p.id === editingNotifPkgId);
      if (orig) {
        handleSelectNotifPackage(orig);
        return;
      }
    }
    handleAddNewNotifPackage();
  };

  const handleSaveNotifPackage = async (e) => {
    e.preventDefault();
    if (!notifPkgForm.name.trim()) {
      onShowToast && onShowToast('Please enter a Notification Package Name.', 'warning');
      return;
    }
    setSavingNotifPkg(true);
    try {
      const res = await saveNotificationPackage({
        id: editingNotifPkgId || undefined,
        name: notifPkgForm.name.trim(),
        sendingSessions: Number(notifPkgForm.sendingSessions || 1),
        audienceLimitPerSession: Number(notifPkgForm.audienceLimitPerSession || 100),
        active: notifPkgForm.active
      }, selectedCurrencyCode);
      if (res?.settings) {
        setSettings(res.settings);
        const view = resolvePricingForCurrency(res.settings, selectedCurrencyCode);
        const latest = editingNotifPkgId
          ? view.notificationPackages.find(p => p.id === editingNotifPkgId)
          : view.notificationPackages[view.notificationPackages.length - 1];
        if (latest) handleSelectNotifPackage(latest);
      }
      onShowToast && onShowToast(editingNotifPkgId ? `Notification package (${activeCurrencyMeta.code}) updated!` : 'New notification package created!');
    } finally {
      setSavingNotifPkg(false);
    }
  };

  const handleToggleNotifPkg = async (pkgId) => {
    setOpenNotifMenuId(null);
    const res = await toggleNotificationPackageStatus(pkgId, selectedCurrencyCode);
    if (res?.settings) setSettings(res.settings);
    onShowToast && onShowToast('Notification package status updated.');
  };

  const handleDeleteNotifPkg = async (pkg) => {
    setOpenNotifMenuId(null);
    if (activeNotifPackages.length <= 1) {
      onShowToast && onShowToast('At least one notification package must remain.', 'warning');
      return;
    }
    const res = await deleteNotificationPackage(pkg.id, selectedCurrencyCode);
    if (res?.settings) {
      setSettings(res.settings);
      const view = resolvePricingForCurrency(res.settings, selectedCurrencyCode);
      if (editingNotifPkgId === pkg.id && view.notificationPackages[0]) {
        handleSelectNotifPackage(view.notificationPackages[0]);
      }
    }
    onShowToast && onShowToast(`Removed "${pkg.name}".`);
  };

  const liveNotifCalc = useMemo(() => computeNotificationPackagePricing({
    sendingSessions: notifPkgForm.sendingSessions,
    audienceLimitPerSession: notifPkgForm.audienceLimitPerSession
  }, resolvedView.rates?.notificationRate ?? 0.5), [notifPkgForm.sendingSessions, notifPkgForm.audienceLimitPerSession, resolvedView.rates]);

  const handleTogglePkg = async (pkgId) => {
    setOpenMenuPkgId(null);
    const res = await toggleAdPackageStatus(pkgId, selectedCurrencyCode);
    if (res?.settings) setSettings(res.settings);
    onShowToast && onShowToast('Package status updated.');
  };

  const handleDeletePkg = async (pkg) => {
    setOpenMenuPkgId(null);
    if (activePackages.length <= 1) {
      onShowToast && onShowToast('At least one package must remain active.', 'warning');
      return;
    }
    const res = await deleteAdPackage(pkg.id, selectedCurrencyCode);
    if (res?.settings) {
      setSettings(res.settings);
      if (editingPkgId === pkg.id && res.settings.packages[0]) {
        handleSelectPackage(res.settings.packages[0]);
      }
    }
    onShowToast && onShowToast(`Removed "${pkg.name}".`);
  };

  const rateRows = [
    {
      key: 'moreOffersCpm',
      label: 'More Offers CPM',
      sub: 'Per 1,000 impressions',
      icon: Tag,
      iconTone: 'bg-orange-50 text-[#f76b00] border-orange-200/80',
      step: '1'
    },
    {
      key: 'notificationRate',
      label: 'Notification Rate',
      sub: 'Per accepted notification',
      icon: Bell,
      iconTone: 'bg-violet-50 text-violet-600 border-violet-200/80',
      step: '0.05'
    },
    {
      key: 'bannerAdsCpm',
      label: 'Banner Ads CPM',
      sub: 'Per 1,000 impressions',
      icon: ImageIcon,
      iconTone: 'bg-sky-50 text-sky-600 border-sky-200/80',
      step: '1'
    },
    {
      key: 'minDailyBudget',
      label: 'Minimum Daily Budget',
      sub: 'For impression-based campaigns',
      icon: Layers,
      iconTone: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      step: '1'
    },
    {
      key: 'minBalanceTopup',
      label: 'Minimum Ads Balance Top-up',
      sub: 'Minimum prepaid deposit',
      icon: Wallet,
      iconTone: 'bg-rose-50 text-rose-600 border-rose-200/80',
      step: '1'
    }
  ];

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="text-xs text-slate-500 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onNavigateDigitalMarketing && onNavigateDigitalMarketing()}
          className="hover:text-[#e66000] font-semibold cursor-pointer"
        >
          Digital Marketing
        </button>
        <span>/</span>
        <span className="font-bold text-slate-800">Ads Pricing Settings</span>
      </div>

      {/* Top Hero Header */}
      <div className="rounded-[14px] border border-orange-100 bg-gradient-to-r from-[#fffdf9] via-[#fff8f0] to-[#ffefe2] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[12px] bg-[#fff0e2] border border-[#ffd8b8] flex items-center justify-center text-[#f76b00] shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
              Ads Pricing Settings
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Configure advertising rates and campaign packages for your platform.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] border border-orange-200 bg-white shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-[#f76b00] shrink-0" />
            <span className="text-[11px] font-bold text-slate-500">Currency:</span>
            <select
              value={selectedCurrencyCode}
              onChange={e => handleCurrencyChange(e.target.value)}
              className="text-xs font-extrabold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            >
              {ADS_CURRENCY_OPTIONS.map(opt => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}{opt.code === 'BDT' ? ' (Base)' : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedCurrencyCode !== 'BDT' && (
            resolvedView.isCustomOverride ? (
              <button
                type="button"
                onClick={handleResetCurrency}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-bold text-amber-800 cursor-pointer"
                title="Reset custom override to auto-convert from BDT"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Custom Override · Reset</span>
              </button>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1.5 rounded-[8px] bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                Auto-converted from BDT
              </span>
            )
          )}

          <button
            type="button"
            onClick={() => setIsHowItWorksOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-slate-200 bg-white hover:border-orange-300 text-xs font-bold text-slate-700 cursor-pointer shadow-2xs"
          >
            <Info className="w-3.5 h-3.5 text-slate-500" />
            <span>How Pricing Works</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-5 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('rates')}
          className={`pb-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'rates'
              ? 'border-[#f76b00] text-[#e65c00]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Ad Rates (Pricing)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('packages')}
          className={`pb-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-2 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'packages'
              ? 'border-[#f76b00] text-[#e65c00]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Packages ({pkgChannel === 'notification' ? activeNotifPackages.length : activePackages.length})</span>
        </button>
      </div>

      {/* Main Two-Column Grid (Always side-by-side on xl like Image 3, highlights active section) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT CARD: Ad Rates (Pricing) */}
        <form
          onSubmit={handleSaveRates}
          className={`xl:col-span-5 bg-white border rounded-[14px] overflow-hidden shadow-2xs transition-all ${
            activeTab === 'rates' ? 'border-slate-200' : 'border-slate-200/80 hidden xl:block'
          }`}
        >
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#fff0e2] border border-[#ffd8b8] flex items-center justify-center text-[#f76b00] shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Ad Rates (Pricing)</h3>
              <p className="text-xs text-slate-500">Configure advertising rates for each marketing channel.</p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {rateRows.map(row => {
              const Icon = row.icon;
              return (
                <div key={row.key} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-[9px] border flex items-center justify-center shrink-0 ${row.iconTone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">{row.label}</div>
                      <div className="text-[11px] text-slate-500 truncate">{row.sub}</div>
                    </div>
                  </div>

                  <div className="flex items-center rounded-[8px] border border-slate-200 bg-slate-50/70 overflow-hidden w-32 shrink-0 focus-within:border-[#f76b00]">
                    <span className="px-2.5 py-2 text-xs font-bold text-slate-500 border-r border-slate-200 bg-slate-100/70 shrink-0">
                      {activeCurrencyMeta.symbol}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step={row.step}
                      value={ratesForm[row.key] ?? ''}
                      onChange={e => setRatesForm(prev => ({ ...prev, [row.key]: e.target.value }))}
                      className="w-full px-2.5 py-2 text-xs sm:text-sm font-bold text-slate-900 bg-transparent focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/50 flex justify-center">
            <button
              type="submit"
              disabled={savingRates || loading}
              className="px-5 py-2.5 rounded-[9px] bg-[#f76b00] hover:bg-[#e05e00] disabled:opacity-55 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{savingRates ? 'Saving...' : 'Save Ad Rates'}</span>
            </button>
          </div>
        </form>

        {/* RIGHT CARD: Package Building System */}
        <div
          className={`xl:col-span-7 bg-white border rounded-[14px] overflow-hidden shadow-2xs ${
            activeTab === 'packages' ? 'border-slate-200' : 'border-slate-200/80 hidden xl:block'
          }`}
        >
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-[#fff0e2] border border-[#ffd8b8] flex items-center justify-center text-[#f76b00] shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Package Building System</h3>
                <p className="text-xs text-slate-500">Create and manage standard advertising packages by marketing channel.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Marketing Channel"
                value={pkgChannel}
                onChange={e => setPkgChannel(e.target.value)}
                className="px-3 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#f76b00] cursor-pointer"
              >
                <option value="more_offers">More Offers Marketing</option>
                <option value="notification">Notification Marketing</option>
              </select>

              <button
                type="button"
                onClick={pkgChannel === 'notification' ? handleAddNewNotifPackage : handleAddNewPackage}
                className="px-3.5 py-2 rounded-[8px] bg-[#f76b00] hover:bg-[#e05e00] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Package</span>
              </button>
            </div>
          </div>

          {pkgChannel === 'more_offers' ? (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Existing Packages List */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 mb-1">
                Existing Packages ({activePackages.length})
              </div>

              {activePackages.map(pkg => {
                const isSelected = editingPkgId === pkg.id;
                return (
                  <div
                    key={pkg.id}
                    onClick={() => handleSelectPackage(pkg)}
                    className={`relative rounded-[11px] border p-3.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[1.5px] border-[#f76b00] bg-[#fffaf5] shadow-2xs'
                        : 'border-slate-200 hover:border-orange-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-[9px] bg-[#fff0e2] flex items-center justify-center text-[#f76b00] shrink-0 mt-0.5">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-bold text-slate-900">{pkg.name}</div>
                          <div className="text-base sm:text-lg font-black text-[#e65c00] tabular-nums leading-tight mt-0.5">
                            {activeCurrencyMeta.symbol}{Number(pkg.price || 0).toLocaleString('en-US')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          pkg.active !== false
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${pkg.active !== false ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {pkg.active !== false ? 'Active' : 'Inactive'}
                        </span>

                        <div className="relative" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenMenuPkgId(prev => (prev === pkg.id ? null : pkg.id))}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            aria-label="Package actions"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openMenuPkgId === pkg.id && (
                            <div className="absolute right-0 top-7 z-30 w-36 rounded-lg border border-slate-200 bg-white shadow-lg py-1 text-xs">
                              <button
                                type="button"
                                onClick={() => handleSelectPackage(pkg)}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTogglePkg(pkg.id)}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> {pkg.active !== false ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePkg(pkg)}
                                className="w-full px-3 py-1.5 text-left hover:bg-rose-50 flex items-center gap-2 font-semibold text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-4 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-[#f76b00]" />
                        {pkg.durationDays} days
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-[#f76b00]" />
                        Up to {Number(pkg.impressionsLimit || 0).toLocaleString('en-US')} impressions
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add / Edit Package Form */}
            <form
              onSubmit={handleSavePackage}
              className="lg:col-span-5 rounded-[12px] border border-slate-200 bg-slate-50/50 p-4 space-y-3.5"
            >
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                {editingPkgId ? 'Add / Edit Package' : 'Create New Package'}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Package Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={pkgForm.name}
                  onChange={e => setPkgForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Basic Package"
                  className="w-full px-3 py-2 rounded-[8px] border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#f76b00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Price ({activeCurrencyMeta.code}) <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center rounded-[8px] border border-slate-300 bg-white overflow-hidden focus-within:border-[#f76b00]">
                    <span className="px-2 py-2 text-xs font-bold text-slate-500 bg-slate-50 border-r border-slate-200">{activeCurrencyMeta.symbol}</span>
                    <input
                      type="number"
                      min="0"
                      required
                      value={pkgForm.price}
                      onChange={e => setPkgForm(p => ({ ...p, price: e.target.value }))}
                      className="w-full px-2 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration (Days) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pkgForm.durationDays}
                    onChange={e => setPkgForm(p => ({ ...p, durationDays: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-[#f76b00] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Impressions Limit <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center rounded-[8px] border border-slate-300 bg-white overflow-hidden focus-within:border-[#f76b00]">
                  <span className="px-2.5 py-2 text-slate-400">
                    <Eye className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pkgForm.impressionsLimit}
                    onChange={e => setPkgForm(p => ({ ...p, impressionsLimit: e.target.value }))}
                    className="w-full pr-3 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Package Status</label>
                <button
                  type="button"
                  onClick={() => setPkgForm(p => ({ ...p, active: !p.active }))}
                  className="inline-flex items-center gap-2.5 cursor-pointer"
                >
                  <span className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                    pkgForm.active ? 'bg-[#f76b00] justify-end' : 'bg-slate-300 justify-start'
                  }`}>
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {pkgForm.active ? 'Active' : 'Inactive'}
                  </span>
                </button>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleResetPackageForm}
                  className="px-3 py-2 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="submit"
                  disabled={savingPkg}
                  className="px-3.5 py-2 rounded-[8px] bg-[#f76b00] hover:bg-[#e05e00] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingPkg ? 'Saving...' : 'Save Package'}</span>
                </button>
              </div>
            </form>
          </div>
          ) : (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Existing Notification Packages List */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 mb-1">
                Notification Packages ({activeNotifPackages.length})
              </div>

              {activeNotifPackages.map(pkg => {
                const isSelected = editingNotifPkgId === pkg.id;
                return (
                  <div
                    key={pkg.id}
                    onClick={() => handleSelectNotifPackage(pkg)}
                    className={`relative rounded-[11px] border p-3.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[1.5px] border-[#f76b00] bg-[#fffaf5] shadow-2xs'
                        : 'border-slate-200 hover:border-orange-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-[9px] bg-[#fff0e2] flex items-center justify-center text-[#f76b00] shrink-0 mt-0.5">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-slate-900">{pkg.name}</span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">v{pkg.version || 1}</span>
                          </div>
                          <div className="text-base sm:text-lg font-black text-[#e65c00] tabular-nums leading-tight mt-0.5">
                            {activeCurrencyMeta.symbol}{Number(pkg.maxBudget ?? pkg.price ?? 0).toLocaleString('en-US')}
                            <span className="text-[11px] font-semibold text-slate-500 ml-1.5">Maximum budget</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          pkg.active !== false
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${pkg.active !== false ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {pkg.active !== false ? 'Active' : 'Inactive'}
                        </span>

                        <div className="relative" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setOpenNotifMenuId(prev => (prev === pkg.id ? null : pkg.id))}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            aria-label="Notification package actions"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openNotifMenuId === pkg.id && (
                            <div className="absolute right-0 top-7 z-30 w-36 rounded-lg border border-slate-200 bg-white shadow-lg py-1 text-xs">
                              <button
                                type="button"
                                onClick={() => handleSelectNotifPackage(pkg)}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleNotifPkg(pkg.id)}
                                className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> {pkg.active !== false ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteNotifPkg(pkg)}
                                className="w-full px-3 py-1.5 text-left hover:bg-rose-50 flex items-center gap-2 font-semibold text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5 text-[#f76b00]" />
                        7 days validity
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bell className="w-3.5 h-3.5 text-[#f76b00]" />
                        {pkg.sendingSessions} {pkg.sendingSessions === 1 ? 'sending session' : 'sending sessions'} / week
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-[#f76b00]" />
                        Up to {Number(pkg.audienceLimitPerSession || 0).toLocaleString('en-US')} / send ({Number(pkg.maxNotifications || 0).toLocaleString('en-US')} max)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Create / Edit Notification Package Form */}
            <form
              onSubmit={handleSaveNotifPackage}
              className="lg:col-span-5 rounded-[12px] border border-slate-200 bg-slate-50/50 p-4 space-y-3.5"
            >
              <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                {editingNotifPkgId ? 'Edit Notification Package' : 'Create Notification Package'}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Marketing Channel
                </label>
                <input
                  type="text"
                  readOnly
                  value="Notification Marketing"
                  className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Package Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={notifPkgForm.name}
                  onChange={e => setNotifPkgForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Basic Package"
                  className="w-full px-3 py-2 rounded-[8px] border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#f76b00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Validity</label>
                  <input
                    type="text"
                    readOnly
                    value="7 Days"
                    className="w-full px-2.5 py-2 rounded-[8px] border border-slate-200 bg-slate-100 text-xs sm:text-sm font-bold text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Sending Sessions / Week <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={notifPkgForm.sendingSessions}
                    onChange={e => setNotifPkgForm(p => ({ ...p, sendingSessions: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-[#f76b00] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Customers / Send <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={notifPkgForm.audienceLimitPerSession}
                    onChange={e => setNotifPkgForm(p => ({ ...p, audienceLimitPerSession: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-[#f76b00] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rate per Notification</label>
                  <input
                    type="text"
                    readOnly
                    value={`${activeCurrencyMeta.symbol}${Number(resolvedView.rates?.notificationRate ?? 0.5).toFixed(2)}`}
                    className="w-full px-2.5 py-2 rounded-[8px] border border-slate-200 bg-slate-100 text-xs sm:text-sm font-bold text-slate-600 tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-[10px] border border-orange-200/80 bg-[#fff5eb] p-3 grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-slate-600">Maximum Notifications</div>
                  <div className="text-base font-black text-slate-900 tabular-nums">
                    {liveNotifCalc.maxNotifications.toLocaleString('en-US')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-600">Package Budget</div>
                  <div className="text-base font-black text-[#e65c00] tabular-nums">
                    {activeCurrencyMeta.symbol}{liveNotifCalc.maxBudget.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Package Status</label>
                <button
                  type="button"
                  onClick={() => setNotifPkgForm(p => ({ ...p, active: !p.active }))}
                  className="inline-flex items-center gap-2.5 cursor-pointer"
                >
                  <span className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                    notifPkgForm.active ? 'bg-[#f76b00] justify-end' : 'bg-slate-300 justify-start'
                  }`}>
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {notifPkgForm.active ? 'Active' : 'Inactive'}
                  </span>
                </button>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleResetNotifPackageForm}
                  className="px-3 py-2 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={savingNotifPkg}
                  className="px-3.5 py-2 rounded-[8px] bg-[#f76b00] hover:bg-[#e05e00] disabled:opacity-55 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingNotifPkg ? 'Saving...' : 'Save Package'}</span>
                </button>
              </div>
            </form>
          </div>
          )}
        </div>
      </div>

      {/* How Pricing Works Modal */}
      {isHowItWorksOpen && (
        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border border-slate-200 w-full max-w-[480px] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#f76b00]" />
                <h3 className="text-base font-extrabold text-slate-900">How Ads Pricing Works</h3>
              </div>
              <button type="button" onClick={() => setIsHowItWorksOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm text-slate-700">
              <div className="p-3 rounded-lg bg-orange-50/70 border border-orange-200/80">
                <div className="font-bold text-slate-900">1. Package Pricing</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Select a standard package in <strong>Create More Offers Campaign</strong> to auto-fill fixed Campaign Fee, Duration, and Impressions Limit.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900">2. Custom Budget (CPM Formula)</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Daily Impression Limit = <code>(Daily Budget ÷ More Offers CPM) × 1,000</code>.
                  Total Campaign Fee = <code>Daily Budget × Campaign Days</code>.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900">3. Live Realtime Sync</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Changes saved here sync instantly to Supabase and update campaign builders immediately.
                </p>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsHowItWorksOpen(false)}
                className="px-4 py-2 rounded-[8px] bg-[#f76b00] text-white text-xs font-bold cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
