// PhoneMenu Ads Pricing & Package Building Service
// Live Supabase Storage (`platform_settings` row: `ads_pricing_settings_v1`) + Realtime Sync + Egress-safe Cache
import { supabase } from '../../lib/supabaseClient';

const STORE_ROW_ID = 'ads_pricing_settings_v1';
const LOCAL_CACHE_KEY = 'phonemenu_ads_pricing_settings_v1';
const STORE_TTL_MS = 15000;

let memCache = null;
let memFetchedAt = 0;
let mutationQueue = Promise.resolve();

const enqueueMutation = (taskFn) => {
  const next = mutationQueue.then(taskFn, taskFn);
  mutationQueue = next.catch(() => {});
  return next;
};

export const ADS_CURRENCY_OPTIONS = [
  { symbol: '৳', code: 'BDT', label: 'BDT (৳)', country: 'Bangladesh', rateFromBdt: 1 },
  { symbol: '$', code: 'USD', label: 'USD ($)', country: 'United States / Global', rateFromBdt: 1 / 120 },
  { symbol: '€', code: 'EUR', label: 'EUR (€)', country: 'Europe', rateFromBdt: 1 / 130 },
  { symbol: '£', code: 'GBP', label: 'GBP (£)', country: 'United Kingdom', rateFromBdt: 1 / 150 },
  { symbol: '₹', code: 'INR', label: 'INR (₹)', country: 'India', rateFromBdt: 1 / 1.4 },
  { symbol: 'AED', code: 'AED', label: 'AED (د.إ)', country: 'UAE', rateFromBdt: 1 / 32.7 },
  { symbol: 'SAR', code: 'SAR', label: 'SAR (﷼)', country: 'Saudi Arabia', rateFromBdt: 1 / 32 }
];

export const getCurrencyMeta = (currencyInput = '৳') => {
  const raw = String(currencyInput || '৳').trim();
  const upper = raw.toUpperCase();
  return (
    ADS_CURRENCY_OPTIONS.find(
      c => c.symbol === raw || c.code === upper
    ) || ADS_CURRENCY_OPTIONS[0]
  );
};

export const convertBdtAmount = (bdtAmount, currencyInput = '৳') => {
  const val = Math.max(0, Number(bdtAmount || 0));
  const meta = getCurrencyMeta(currencyInput);
  if (meta.code === 'BDT' || meta.rateFromBdt === 1) {
    return val >= 10 || Number.isInteger(val) ? Math.round(val * 100) / 100 : Number(val.toFixed(2));
  }
  const converted = val * meta.rateFromBdt;
  if (converted >= 10) return Math.round(converted);
  if (val > 0 && converted < 0.01) return 0.01;
  return Number(converted.toFixed(2));
};

export const createDefaultNotificationPackages = () => ([
  {
    id: 'npkg_starter',
    name: 'Starter',
    validityDays: 7,
    sendingSessions: 1,
    audienceLimitPerSession: 100,
    rateSnapshot: 0.5,
    version: 1,
    active: true
  },
  {
    id: 'npkg_basic',
    name: 'Basic',
    validityDays: 7,
    sendingSessions: 2,
    audienceLimitPerSession: 250,
    rateSnapshot: 0.5,
    version: 1,
    active: true
  },
  {
    id: 'npkg_growth',
    name: 'Growth',
    validityDays: 7,
    sendingSessions: 3,
    audienceLimitPerSession: 500,
    rateSnapshot: 0.5,
    version: 1,
    active: true
  },
  {
    id: 'npkg_business',
    name: 'Business',
    validityDays: 7,
    sendingSessions: 5,
    audienceLimitPerSession: 1000,
    rateSnapshot: 0.5,
    version: 1,
    active: true
  }
]);

export const computeNotificationPackagePricing = (pkg, ratePerNotification = 0.5) => {
  const sendingSessions = Math.max(1, Math.round(Number(pkg?.sendingSessions || 1)));
  const audienceLimitPerSession = Math.max(1, Math.round(Number(pkg?.audienceLimitPerSession || 100)));
  const maxNotifications = sendingSessions * audienceLimitPerSession;
  const rateMinor = Math.max(0, Math.round(Number(ratePerNotification ?? pkg?.rateSnapshot ?? 0.5) * 100));
  const maxBudgetMinor = maxNotifications * rateMinor;
  const maxBudget = Math.round(maxBudgetMinor) / 100;
  return {
    sendingSessions,
    audienceLimitPerSession,
    maxNotifications,
    rateMinor,
    ratePerNotification: rateMinor / 100,
    maxBudgetMinor,
    maxBudget,
    price: maxBudget
  };
};

export const createDefaultAdsPricingSettings = () => ({
  version: 1,
  rates: {
    moreOffersCpm: 100,
    notificationRate: 0.5,
    bannerAdsCpm: 150,
    minDailyBudget: 10,
    minBalanceTopup: 50
  },
  packages: [
    {
      id: 'pkg_starter',
      name: 'Starter Package',
      price: 30,
      durationDays: 3,
      impressionsLimit: 300,
      active: true
    },
    {
      id: 'pkg_basic',
      name: 'Basic Package',
      price: 175,
      durationDays: 7,
      impressionsLimit: 1750,
      active: true
    },
    {
      id: 'pkg_growth',
      name: 'Growth Package',
      price: 750,
      durationDays: 15,
      impressionsLimit: 7500,
      active: true
    },
    {
      id: 'pkg_business',
      name: 'Business Package',
      price: 3000,
      durationDays: 30,
      impressionsLimit: 30000,
      active: true
    }
  ],
  notificationPackages: createDefaultNotificationPackages(),
  currencyOverrides: {},
  updatedAt: null
});

const mergeWithDefaults = (raw) => {
  const def = createDefaultAdsPricingSettings();
  if (!raw || typeof raw !== 'object') return def;
  return {
    version: 1,
    rates: {
      ...def.rates,
      ...(raw.rates || {})
    },
    packages: Array.isArray(raw.packages) && raw.packages.length > 0 ? raw.packages : def.packages,
    notificationPackages: Array.isArray(raw.notificationPackages) && raw.notificationPackages.length > 0
      ? raw.notificationPackages
      : def.notificationPackages,
    currencyOverrides: raw.currencyOverrides && typeof raw.currencyOverrides === 'object' ? raw.currencyOverrides : {},
    updatedAt: raw.updatedAt || null
  };
};

export const resolvePricingForCurrency = (settings, currencyInput = '৳') => {
  const base = mergeWithDefaults(settings);
  const meta = getCurrencyMeta(currencyInput);
  if (meta.code === 'BDT') {
    const bdtRate = Number(base.rates.notificationRate ?? 0.5);
    const enrichedNotifPkgs = (base.notificationPackages || []).map(p => {
      const calc = computeNotificationPackagePricing(p, bdtRate);
      return {
        ...p,
        validityDays: 7,
        sendingSessions: calc.sendingSessions,
        audienceLimitPerSession: calc.audienceLimitPerSession,
        maxNotifications: calc.maxNotifications,
        ratePerNotification: calc.ratePerNotification,
        rateMinor: calc.rateMinor,
        maxBudget: calc.maxBudget,
        maxBudgetMinor: calc.maxBudgetMinor,
        price: calc.maxBudget
      };
    });
    return {
      currencyMeta: meta,
      rates: base.rates,
      packages: base.packages,
      notificationPackages: enrichedNotifPkgs,
      isCustomOverride: false
    };
  }

  const autoRates = {
    moreOffersCpm: convertBdtAmount(base.rates.moreOffersCpm, meta.symbol),
    notificationRate: convertBdtAmount(base.rates.notificationRate, meta.symbol),
    bannerAdsCpm: convertBdtAmount(base.rates.bannerAdsCpm, meta.symbol),
    minDailyBudget: convertBdtAmount(base.rates.minDailyBudget, meta.symbol),
    minBalanceTopup: convertBdtAmount(base.rates.minBalanceTopup, meta.symbol)
  };
  const autoPackages = (base.packages || []).map(p => ({
    ...p,
    price: convertBdtAmount(p.price, meta.symbol)
  }));

  const override = base.currencyOverrides?.[meta.code];
  const effectiveRates = override && typeof override === 'object'
    ? { ...autoRates, ...(override.rates || {}) }
    : autoRates;
  const rawNotifPkgs = (override && Array.isArray(override.notificationPackages) && override.notificationPackages.length > 0)
    ? override.notificationPackages
    : base.notificationPackages;
  const resolvedNotifPkgs = (rawNotifPkgs || []).map(p => {
    const calc = computeNotificationPackagePricing(p, effectiveRates.notificationRate);
    return {
      ...p,
      validityDays: 7,
      sendingSessions: calc.sendingSessions,
      audienceLimitPerSession: calc.audienceLimitPerSession,
      maxNotifications: calc.maxNotifications,
      ratePerNotification: calc.ratePerNotification,
      rateMinor: calc.rateMinor,
      maxBudget: calc.maxBudget,
      maxBudgetMinor: calc.maxBudgetMinor,
      price: calc.maxBudget
    };
  });

  if (!override || typeof override !== 'object') {
    return {
      currencyMeta: meta,
      rates: autoRates,
      packages: autoPackages,
      notificationPackages: resolvedNotifPkgs,
      isCustomOverride: false
    };
  }

  return {
    currencyMeta: meta,
    rates: effectiveRates,
    packages: Array.isArray(override.packages) && override.packages.length > 0 ? override.packages : autoPackages,
    notificationPackages: resolvedNotifPkgs,
    isCustomOverride: true
  };
};

const readLocalCache = () => {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch {}
  return createDefaultAdsPricingSettings();
};

const writeLocalCache = (settings) => {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(settings));
  } catch {}
};

export const loadAdsPricingSettings = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && memCache && (now - memFetchedAt < STORE_TTL_MS)) {
    return memCache;
  }
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('id, platform_name')
      .eq('id', STORE_ROW_ID)
      .maybeSingle();

    if (!error && data?.platform_name) {
      const merged = mergeWithDefaults(JSON.parse(data.platform_name));
      memCache = merged;
      memFetchedAt = now;
      writeLocalCache(merged);
      return merged;
    }
  } catch (err) {
    console.warn('loadAdsPricingSettings warning:', err);
  }
  const fallback = readLocalCache();
  memCache = fallback;
  memFetchedAt = now;
  return fallback;
};

const saveAdsPricingSettings = async (settings) => {
  const payload = {
    ...mergeWithDefaults(settings),
    updatedAt: new Date().toISOString()
  };
  memCache = payload;
  memFetchedAt = Date.now();
  writeLocalCache(payload);

  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert([{
        id: STORE_ROW_ID,
        platform_name: JSON.stringify(payload),
        updated_at: payload.updatedAt
      }]);
    if (error) {
      console.warn('saveAdsPricingSettings warning:', error);
      return { ok: false, settings: payload };
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ads_pricing_updated', { detail: payload }));
    }
    return { ok: true, settings: payload };
  } catch (err) {
    console.warn('saveAdsPricingSettings caught:', err);
    return { ok: false, settings: payload };
  }
};

export const saveAdRates = async (nextRates, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const cleaned = {
      moreOffersCpm: Math.max(0.01, Number(nextRates?.moreOffersCpm ?? resolved.rates.moreOffersCpm ?? 100)),
      notificationRate: Math.max(0, Number(nextRates?.notificationRate ?? resolved.rates.notificationRate ?? 0.5)),
      bannerAdsCpm: Math.max(0.01, Number(nextRates?.bannerAdsCpm ?? resolved.rates.bannerAdsCpm ?? 150)),
      minDailyBudget: Math.max(0.01, Number(nextRates?.minDailyBudget ?? resolved.rates.minDailyBudget ?? 10)),
      minBalanceTopup: Math.max(0.01, Number(nextRates?.minBalanceTopup ?? resolved.rates.minBalanceTopup ?? 50))
    };
    if (meta.code === 'BDT') {
      const prevRate = Number(cur.rates?.notificationRate ?? 0.5);
      const rateChanged = Math.abs(prevRate - cleaned.notificationRate) > 0.00001;
      const nowIso = new Date().toISOString();
      const nextNotifPkgs = rateChanged
        ? (cur.notificationPackages || []).map(p => ({
            ...p,
            rateSnapshot: cleaned.notificationRate,
            version: Number(p.version || 1) + 1,
            updatedAt: nowIso
          }))
        : (cur.notificationPackages || createDefaultNotificationPackages());
      return await saveAdsPricingSettings({
        ...cur,
        rates: cleaned,
        notificationPackages: nextNotifPkgs
      });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: {
          ...prevOverride,
          rates: cleaned
        }
      }
    });
  });
};

export const saveAdPackage = async (pkgInput, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const currentPkgs = resolved.packages || [];
    const isExisting = Boolean(pkgInput?.id);
    const cleanPkg = {
      id: pkgInput?.id || `pkg_${Date.now()}`,
      name: String(pkgInput?.name || 'Custom Package').trim(),
      price: Math.max(0, Number(pkgInput?.price || 0)),
      durationDays: Math.max(1, Math.round(Number(pkgInput?.durationDays || 7))),
      impressionsLimit: Math.max(1, Math.round(Number(pkgInput?.impressionsLimit || 1000))),
      active: pkgInput?.active !== false
    };

    const nextPackages = isExisting && currentPkgs.some(p => p.id === cleanPkg.id)
      ? currentPkgs.map(p => (p.id === cleanPkg.id ? cleanPkg : p))
      : [...currentPkgs, cleanPkg];

    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({
        ...cur,
        packages: nextPackages
      });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: {
          ...prevOverride,
          packages: nextPackages
        }
      }
    });
  });
};

export const toggleAdPackageStatus = async (packageId, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const nextPackages = (resolved.packages || []).map(p =>
      p.id === packageId ? { ...p, active: !p.active } : p
    );
    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({ ...cur, packages: nextPackages });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: { ...prevOverride, packages: nextPackages }
      }
    });
  });
};

export const deleteAdPackage = async (packageId, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const nextPackages = (resolved.packages || []).filter(p => p.id !== packageId);
    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({ ...cur, packages: nextPackages });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: { ...prevOverride, packages: nextPackages }
      }
    });
  });
};

export const resetCurrencyOverride = async (currencyInput) => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    if (meta.code === 'BDT') return { ok: true, settings: cur };
    const nextOverrides = { ...(cur.currencyOverrides || {}) };
    delete nextOverrides[meta.code];
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: nextOverrides
    });
  });
};

export const saveNotificationPackage = async (pkgInput, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const currentPkgs = resolved.notificationPackages || [];
    const isExisting = Boolean(pkgInput?.id);
    const prevPkg = isExisting ? currentPkgs.find(p => p.id === pkgInput.id) : null;
    const rateSnapshot = Math.max(0, Number(resolved?.rates?.notificationRate ?? 0.5));
    const calc = computeNotificationPackagePricing({
      sendingSessions: pkgInput?.sendingSessions,
      audienceLimitPerSession: pkgInput?.audienceLimitPerSession
    }, rateSnapshot);
    const cleanPkg = {
      id: pkgInput?.id || `npkg_${Date.now()}`,
      name: String(pkgInput?.name || 'Custom Notification Package').trim(),
      validityDays: 7,
      sendingSessions: calc.sendingSessions,
      audienceLimitPerSession: calc.audienceLimitPerSession,
      rateSnapshot,
      version: prevPkg ? Number(prevPkg.version || 1) + 1 : 1,
      active: pkgInput?.active !== false,
      updatedAt: new Date().toISOString()
    };

    const nextPackages = isExisting && currentPkgs.some(p => p.id === cleanPkg.id)
      ? currentPkgs.map(p => (p.id === cleanPkg.id ? cleanPkg : p))
      : [...currentPkgs, cleanPkg];

    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({
        ...cur,
        notificationPackages: nextPackages
      });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: {
          ...prevOverride,
          notificationPackages: nextPackages
        }
      }
    });
  });
};

export const toggleNotificationPackageStatus = async (packageId, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const nextPackages = (resolved.notificationPackages || []).map(p =>
      p.id === packageId ? { ...p, active: !p.active, updatedAt: new Date().toISOString() } : p
    );
    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({ ...cur, notificationPackages: nextPackages });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: { ...prevOverride, notificationPackages: nextPackages }
      }
    });
  });
};

export const deleteNotificationPackage = async (packageId, currencyInput = 'BDT') => {
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const meta = getCurrencyMeta(currencyInput);
    const resolved = resolvePricingForCurrency(cur, meta.symbol);
    const nextPackages = (resolved.notificationPackages || []).filter(p => p.id !== packageId);
    if (meta.code === 'BDT') {
      return await saveAdsPricingSettings({ ...cur, notificationPackages: nextPackages });
    }
    const prevOverride = cur.currencyOverrides?.[meta.code] || {};
    return await saveAdsPricingSettings({
      ...cur,
      currencyOverrides: {
        ...(cur.currencyOverrides || {}),
        [meta.code]: { ...prevOverride, notificationPackages: nextPackages }
      }
    });
  });
};

export const updateSharedNotificationRate = async (rateValue) => {
  const numericRate = Math.max(0, Math.round(Number(rateValue || 0) * 100) / 100);
  return enqueueMutation(async () => {
    const cur = await loadAdsPricingSettings(true);
    const prevRate = Number(cur.rates?.notificationRate ?? 0.5);
    const rateChanged = Math.abs(prevRate - numericRate) > 0.00001;
    const nowIso = new Date().toISOString();
    const nextNotifPkgs = (cur.notificationPackages || []).map(p => (
      rateChanged
        ? { ...p, rateSnapshot: numericRate, version: Number(p.version || 1) + 1, updatedAt: nowIso }
        : p
    ));
    return await saveAdsPricingSettings({
      ...cur,
      rates: {
        ...(cur.rates || {}),
        notificationRate: numericRate
      },
      notificationPackages: nextNotifPkgs
    });
  });
};

// Pure formula helper for Custom Budget mode (uses live More Offers CPM from Ads Pricing Settings)
export const computeCustomBudgetMetrics = ({ dailyBudget = 0, durationDays = 3, cpmRate = 100 }) => {
  const cleanDaily = Math.max(0, Number(dailyBudget || 0));
  const cleanDays = Math.max(1, Math.round(Number(durationDays || 1)));
  const cleanCpm = Math.max(0.01, Number(cpmRate || 100));
  const dailyImpressions = cleanDaily > 0 ? Math.floor((cleanDaily / cleanCpm) * 1000) : 0;
  const totalImpressions = dailyImpressions * cleanDays;
  const totalFee = Math.round(cleanDaily * cleanDays * 100) / 100;
  return {
    dailyBudget: cleanDaily,
    durationDays: cleanDays,
    cpmRate: cleanCpm,
    dailyImpressions,
    totalImpressions,
    totalFee
  };
};
