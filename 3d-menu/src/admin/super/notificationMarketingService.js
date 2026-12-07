// Notification Marketing Service — Phase 02
// Strictly 100% live Supabase database integration (Zero dummy/static campaign records)
import { supabase } from '../../lib/supabaseClient';
import {
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone,
  getRestaurantFeaturedSliders
} from './digitalMarketingService';
import {
  loadAdsPricingSettings,
  updateSharedNotificationRate
} from './adsPricingService';
import { broadcastRestaurantNotification } from '../../data/menuStore';

const STORE_ROW_ID = 'notification_marketing_store_v1';
const LOCAL_CACHE_KEY = 'phonemenu_notification_marketing_cache_v1';
const STORE_TTL_MS = 15000;
const DEFAULT_SLOT_TIME_POOL = ['12:00', '18:00', '20:30', '15:00', '10:00', '21:30'];

let memStoreCache = null;
let memStoreFetchedAt = 0;
let mutationQueue = Promise.resolve();
let schedulerRunning = false;
let nativeQueueRunning = false;
let nativeQueueTimerId = null;

const enqueueStoreMutation = (taskFn) => {
  const next = mutationQueue.then(taskFn, taskFn);
  mutationQueue = next.catch(() => { });
  return next;
};

export const createDefaultNotificationSettings = () => ({
  freeWeeklyLimit: 5,
  freeDailyLimit: 1,
  nativeDeliveryIntervalMinutes: 30,
  paidWeeklyLimit: 5,
  dailyPaidSlots: 2,
  slotTimes: ['12:00', '18:00'],
  dailyLimitPerRestaurantPerCustomer: 2,
  platformDailyCustomerLimit: 2,
  weeklyResetDay: 'Saturday',
  timezone: DEFAULT_TIMEZONE,
  reservationHoldHours: 24,
  updatedAt: null
});

const createEmptyNotificationStore = () => ({
  campaigns: [],
  trackingTokens: {},
  recipientHistory: {},
  payments: [],
  activityLogs: [],
  settings: createDefaultNotificationSettings(),
  restaurantLimits: {},
  slotReservations: [],
  adsBalanceLedger: [],
  customerDailyCounts: {},
  customerLastNativeSentAt: {},
  nativeDeliveryQueue: []
});

const readLocalCache = () => {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...createEmptyNotificationStore(), ...parsed };
      }
    }
  } catch (_) { }
  return createEmptyNotificationStore();
};

const writeLocalCache = (store) => {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(store));
  } catch (_) { }
};

const compactNotificationStore = (store) => {
  const now = Date.now();
  const twoDaysAgo = now - 48 * 60 * 60 * 1000;
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

  // Prune frequency history older than 48h to keep payload tiny
  const nextHistory = {};
  if (store.recipientHistory && typeof store.recipientHistory === 'object') {
    Object.entries(store.recipientHistory).forEach(([cid, timestamps]) => {
      const recent = (Array.isArray(timestamps) ? timestamps : []).filter(ts => Number(ts) >= twoDaysAgo);
      if (recent.length > 0) nextHistory[cid] = recent.slice(-20);
    });
  }

  // Keep tracking tokens for active/recent campaigns (up to 30 days / max 4000 tokens)
  const nextTokens = {};
  if (store.trackingTokens && typeof store.trackingTokens === 'object') {
    const entries = Object.entries(store.trackingTokens).filter(([, t]) => {
      const sentMs = Date.parse(t?.sentAt || '') || now;
      return sentMs >= thirtyDaysAgo;
    });
    entries.slice(-4000).forEach(([tok, val]) => {
      nextTokens[tok] = val;
    });
  }

  // Prune daily customer protection counts older than 48h (keep Asia/Dhaka today + yesterday)
  const nextDailyCounts = {};
  if (store.customerDailyCounts && typeof store.customerDailyCounts === 'object') {
    const cutoffDate = new Date(now - 48 * 60 * 60 * 1000).toISOString().slice(0, 10);
    Object.entries(store.customerDailyCounts).forEach(([dk, val]) => {
      if (dk >= cutoffDate && val && typeof val === 'object') {
        nextDailyCounts[dk] = val;
      }
    });
  }

  // Prune customerLastNativeSentAt older than 48h
  const nextLastNative = {};
  if (store.customerLastNativeSentAt && typeof store.customerLastNativeSentAt === 'object') {
    Object.entries(store.customerLastNativeSentAt).forEach(([cid, ts]) => {
      const ms = Number(ts || 0);
      if (ms >= twoDaysAgo) nextLastNative[cid] = ms;
    });
  }

  // Prune nativeDeliveryQueue: preserve ALL active 'Queued' items, plus last 150 completed/cancelled within 48h
  const rawQueue = Array.isArray(store.nativeDeliveryQueue) ? store.nativeDeliveryQueue : [];
  const activeQueuedItems = rawQueue.filter(q => q && q.status === 'Queued');
  const historicalQueueItems = rawQueue
    .filter(q => q && q.status !== 'Queued')
    .filter(q => (Date.parse(q.sentAt || q.createdAt || '') || now) >= twoDaysAgo)
    .slice(-150);

  const defSettings = createDefaultNotificationSettings();
  const mergedSettings = {
    ...defSettings,
    ...(store.settings && typeof store.settings === 'object' ? store.settings : {})
  };

  return {
    campaigns: Array.isArray(store.campaigns) ? store.campaigns : [],
    dailyStats: store.dailyStats && typeof store.dailyStats === 'object' ? store.dailyStats : {},
    trackingTokens: nextTokens,
    recipientHistory: nextHistory,
    payments: Array.isArray(store.payments) ? store.payments.slice(-300) : [],
    activityLogs: Array.isArray(store.activityLogs) ? store.activityLogs.slice(0, 200) : [],
    settings: mergedSettings,
    restaurantLimits: store.restaurantLimits && typeof store.restaurantLimits === 'object' ? store.restaurantLimits : {},
    slotReservations: Array.isArray(store.slotReservations) ? store.slotReservations.slice(-500) : [],
    adsBalanceLedger: Array.isArray(store.adsBalanceLedger) ? store.adsBalanceLedger.slice(-500) : [],
    customerDailyCounts: nextDailyCounts,
    customerLastNativeSentAt: nextLastNative,
    nativeDeliveryQueue: [...historicalQueueItems, ...activeQueuedItems]
  };
};

export const loadNotificationMarketingStore = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && memStoreCache && (now - memStoreFetchedAt < STORE_TTL_MS)) {
    return memStoreCache;
  }
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('id, platform_name')
      .eq('id', STORE_ROW_ID)
      .maybeSingle();

    if (!error && data?.platform_name) {
      const parsed = JSON.parse(data.platform_name);
      const merged = { ...createEmptyNotificationStore(), ...parsed };
      memStoreCache = merged;
      memStoreFetchedAt = now;
      writeLocalCache(merged);
      return merged;
    }
  } catch (err) {
    console.warn('Notification marketing store load warning:', err);
  }
  const fallback = readLocalCache();
  memStoreCache = fallback;
  memStoreFetchedAt = now;
  return fallback;
};

const saveNotificationMarketingStore = async (store) => {
  const compacted = compactNotificationStore(store);
  memStoreCache = compacted;
  memStoreFetchedAt = Date.now();
  writeLocalCache(compacted);
  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert([{
        id: STORE_ROW_ID,
        platform_name: JSON.stringify(compacted),
        updated_at: new Date().toISOString()
      }]);
    if (error) {
      console.warn('Notification marketing store save warning:', error);
      return false;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('notification_marketing_updated'));
      window.dispatchEvent(new CustomEvent('digital_marketing_updated'));
    }
    return true;
  } catch (err) {
    console.warn('Notification marketing store save caught:', err);
    return false;
  }
};

export const generateTrackingToken = () => {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) { }
  return `tok_${Date.now().toString(16)}_${Math.random().toString(16).slice(2, 14)}`;
};

export const getNowInDhaka = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date());

  const map = {};
  parts.forEach(p => { map[p.type] = p.value; });
  const dateKey = `${map.year}-${map.month}-${map.day}`;
  const hh = map.hour === '24' ? '00' : map.hour;
  const timeStr = `${hh}:${map.minute}`;
  return { dateKey, timeStr, dateTimeKey: `${dateKey}T${timeStr}` };
};

export const addDaysToDateKey = (dateKey, daysToAdd) => {
  if (!dateKey) return '';
  const ms = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(ms)) return dateKey;
  return new Date(ms + Number(daysToAdd || 0) * 86400000).toISOString().slice(0, 10);
};

// Saturday–Friday weekly cycle in Asia/Dhaka
export const getDhakaWeekStart = (dateKeyInput = null) => {
  const dateKey = dateKeyInput || getNowInDhaka().dateKey;
  const dt = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return getNowInDhaka().dateKey;
  const dow = dt.getUTCDay(); // 0=Sun ... 6=Sat
  const daysSinceSaturday = (dow + 1) % 7;
  return addDaysToDateKey(dateKey, -daysSinceSaturday);
};

export const formatWeekRangeLabel = (weekStart) => {
  try {
    const startDt = new Date(`${weekStart}T00:00:00Z`);
    const endKey = addDaysToDateKey(weekStart, 6);
    const endDt = new Date(`${endKey}T00:00:00Z`);
    const sameMonth = startDt.getUTCMonth() === endDt.getUTCMonth() && startDt.getUTCFullYear() === endDt.getUTCFullYear();
    const sDay = startDt.getUTCDate();
    const eDay = endDt.getUTCDate();
    const sMonth = startDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const eMonth = endDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const year = endDt.getUTCFullYear();
    return sameMonth
      ? `${sDay}–${eDay} ${eMonth} ${year}`
      : `${sDay} ${sMonth}–${eDay} ${eMonth} ${year}`;
  } catch {
    return weekStart;
  }
};

export const formatTime12h = (time24 = '12:00') => {
  const [hhRaw, mmRaw] = String(time24 || '12:00').split(':');
  const hh = Number(hhRaw || 0);
  const mm = Number(mmRaw || 0);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
};

export const buildSlotId = (dateKey, time24) => `${dateKey}_${time24}`;

export const getNotificationWeeksList = (count = 4) => {
  const { dateKey: todayKey } = getNowInDhaka();
  const baseStart = getDhakaWeekStart(todayKey);
  return Array.from({ length: Math.max(1, count) }, (_, wIdx) => {
    const weekStart = addDaysToDateKey(baseStart, wIdx * 7);
    const weekEnd = addDaysToDateKey(weekStart, 6);
    const days = Array.from({ length: 7 }, (_, dIdx) => {
      const dk = addDaysToDateKey(weekStart, dIdx);
      const dt = new Date(`${dk}T00:00:00Z`);
      return {
        dateKey: dk,
        dayShort: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][dIdx],
        dayNum: dt.getUTCDate(),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        dayLabel: `${dt.getUTCDate()} ${dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}`
      };
    });
    return {
      weekStart,
      weekEnd,
      label: formatWeekRangeLabel(weekStart),
      days
    };
  });
};

const normalizeSlotTimes = (dailyPaidSlots, rawTimes = []) => {
  const count = Math.max(0, Math.round(Number(dailyPaidSlots ?? 2)));
  if (count === 0) return [];
  const valid = (Array.isArray(rawTimes) ? rawTimes : [])
    .map(t => String(t || '').trim())
    .filter(t => /^\d{2}:\d{2}$/.test(t));
  const out = [];
  for (let i = 0; i < count; i++) {
    if (valid[i] && !out.includes(valid[i])) {
      out.push(valid[i]);
    } else {
      const fallback = DEFAULT_SLOT_TIME_POOL.find(cand => !out.includes(cand)) || `${String(10 + i).padStart(2, '0')}:00`;
      out.push(fallback);
    }
  }
  return out.sort();
};

const expireStaleSlotReservationsInStore = (store) => {
  const nowMs = Date.now();
  const { dateTimeKey } = getNowInDhaka();
  let changed = false;
  const nextReservations = (store.slotReservations || []).map(res => {
    if (!res) return res;
    if (res.status === 'Reserved') {
      const expMs = res.expiresAt ? Date.parse(res.expiresAt) : NaN;
      const slotDtKey = `${res.dateKey}T${res.time24}`;
      if ((!Number.isNaN(expMs) && expMs <= nowMs) || slotDtKey <= dateTimeKey) {
        changed = true;
        return { ...res, status: 'Expired', updatedAt: new Date(nowMs).toISOString() };
      }
    }
    return res;
  });
  return changed ? { ...store, slotReservations: nextReservations } : store;
};

// ============================================================================
// V2 GLOBAL SETTINGS & RESTAURANT-SPECIFIC PAID LIMIT OVERRIDES
// ============================================================================
export const getNotificationSettings = async (forceRefresh = false) => {
  const [store, pricing] = await Promise.all([
    loadNotificationMarketingStore(forceRefresh),
    loadAdsPricingSettings(forceRefresh)
  ]);
  const s = { ...createDefaultNotificationSettings(), ...(store.settings || {}) };
  const rate = Number(pricing?.rates?.notificationRate ?? 0.5);
  const slotTimes = normalizeSlotTimes(s.dailyPaidSlots, s.slotTimes);
  return {
    ...s,
    slotTimes,
    notificationRate: rate,
    totalWeeklySlots: Number(s.dailyPaidSlots || 0) * 7
  };
};

export const updateNotificationSettings = async (nextInput, actor = 'Super Admin') => {
  const freeWeeklyLimit = Number(nextInput?.freeWeeklyLimit);
  const freeDailyLimit = Number(nextInput?.freeDailyLimit ?? 1);
  const nativeDeliveryIntervalMinutes = Number(nextInput?.nativeDeliveryIntervalMinutes ?? 30);
  const paidWeeklyLimit = Number(nextInput?.paidWeeklyLimit);
  const dailyPaidSlots = Number(nextInput?.dailyPaidSlots);
  const dailyLimitPerRestaurantPerCustomer = Number(nextInput?.dailyLimitPerRestaurantPerCustomer);
  const platformDailyCustomerLimit = Number(nextInput?.platformDailyCustomerLimit ?? dailyLimitPerRestaurantPerCustomer);
  const notificationRate = Number(nextInput?.notificationRate);

  const ints = [
    freeWeeklyLimit,
    freeDailyLimit,
    nativeDeliveryIntervalMinutes,
    paidWeeklyLimit,
    dailyPaidSlots,
    dailyLimitPerRestaurantPerCustomer,
    platformDailyCustomerLimit
  ];
  if (ints.some(v => !Number.isInteger(v) || v < 0)) {
    throw new Error('All limits and daily slot counts must be non-negative whole numbers.');
  }
  if (!Number.isFinite(notificationRate) || notificationRate < 0 || Math.abs(notificationRate * 100 - Math.round(notificationRate * 100)) > 0.0001) {
    throw new Error('Rate per notification must be a non-negative number with up to 2 decimal places.');
  }

  const slotTimes = normalizeSlotTimes(dailyPaidSlots, nextInput?.slotTimes);
  if (dailyPaidSlots > 0 && slotTimes.length !== dailyPaidSlots) {
    throw new Error('Each daily paid slot must have a valid sending time.');
  }

  // Sync shared notificationRate to Ads Pricing Settings (single source of truth)
  await updateSharedNotificationRate(notificationRate);

  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    const prevSettings = store.settings || createDefaultNotificationSettings();
    const updatedSettings = {
      ...prevSettings,
      freeWeeklyLimit,
      freeDailyLimit,
      nativeDeliveryIntervalMinutes,
      paidWeeklyLimit,
      dailyPaidSlots,
      slotTimes,
      dailyLimitPerRestaurantPerCustomer,
      platformDailyCustomerLimit,
      weeklyResetDay: 'Saturday',
      timezone: DEFAULT_TIMEZONE,
      reservationHoldHours: Number(nextInput?.reservationHoldHours ?? prevSettings.reservationHoldHours ?? 24),
      updatedAt: nowIso
    };

    const nextLogs = [
      {
        id: `nlog_${Date.now()}`,
        campaignId: 'SETTINGS',
        action: `Updated Notification Ads Settings (Free: ${freeWeeklyLimit}/wk & ${freeDailyLimit}/day, Queue Interval: ${nativeDeliveryIntervalMinutes}m, Paid: ${paidWeeklyLimit}/wk, Rate: ৳${notificationRate.toFixed(2)}, Slots: ${dailyPaidSlots}/day, Paid Protection: ${dailyLimitPerRestaurantPerCustomer}/resto/customer)`,
        actor,
        createdAt: nowIso
      },
      ...(store.activityLogs || [])
    ];

    await saveNotificationMarketingStore({
      ...store,
      settings: updatedSettings,
      activityLogs: nextLogs
    });

    return {
      ...updatedSettings,
      notificationRate,
      totalWeeklySlots: dailyPaidSlots * 7
    };
  });
};

export const getRestaurantNotificationLimit = async (restaurantId, forceRefresh = false) => {
  const [store, settings] = await Promise.all([
    loadNotificationMarketingStore(forceRefresh),
    getNotificationSettings(forceRefresh)
  ]);
  const key = restaurantId ? String(restaurantId) : '';
  const override = key ? store.restaurantLimits?.[key] || null : null;
  const defaultFreeLimit = Number(settings.freeWeeklyLimit ?? 5);
  const defaultFreeDailyLimit = Number(settings.freeDailyLimit ?? 1);
  const defaultPaidLimit = Number(settings.paidWeeklyLimit ?? 5);
  const isCustom = Boolean(override && Number.isInteger(Number(override.limit)));
  const effectivePaidLimit = isCustom ? Math.max(0, Number(override.limit)) : defaultPaidLimit;
  return {
    restaurantId: key,
    defaultFreeLimit,
    defaultFreeDailyLimit,
    defaultPaidLimit,
    customPaidLimit: isCustom ? effectivePaidLimit : null,
    effectivePaidLimit,
    isCustom,
    reason: override?.reason || '',
    updatedAt: override?.updatedAt || null
  };
};

export const updateRestaurantNotificationLimit = async (restaurantId, { limit, reason, actor = 'Super Admin' }) => {
  if (!restaurantId) throw new Error('Select a restaurant first.');
  const numLimit = Number(limit);
  const cleanReason = String(reason || '').trim();
  if (!Number.isInteger(numLimit) || numLimit < 0) {
    throw new Error('Enter a weekly limit of 0 or more, using a whole number.');
  }
  if (!cleanReason) {
    throw new Error('Add a reason for this custom limit.');
  }
  if (cleanReason.length > 300) {
    throw new Error('Override reason must be 300 characters or fewer.');
  }

  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    const key = String(restaurantId);
    const nextLimits = {
      ...(store.restaurantLimits || {}),
      [key]: {
        limit: numLimit,
        reason: cleanReason,
        updatedBy: actor,
        updatedAt: nowIso
      }
    };
    const nextLogs = [
      {
        id: `nlog_${Date.now()}`,
        campaignId: `LIMIT_${key}`,
        action: `Set custom paid weekly limit for restaurant ${key} to ${numLimit} (${cleanReason})`,
        actor,
        createdAt: nowIso
      },
      ...(store.activityLogs || [])
    ];
    await saveNotificationMarketingStore({
      ...store,
      restaurantLimits: nextLimits,
      activityLogs: nextLogs
    });
    return await getRestaurantNotificationLimit(key, false);
  });
};

export const restoreDefaultRestaurantNotificationLimit = async (restaurantId, actor = 'Super Admin') => {
  if (!restaurantId) throw new Error('Select a restaurant first.');
  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    const key = String(restaurantId);
    const nextLimits = { ...(store.restaurantLimits || {}) };
    delete nextLimits[key];
    const nextLogs = [
      {
        id: `nlog_${Date.now()}`,
        campaignId: `LIMIT_${key}`,
        action: `Restored default paid weekly limit for restaurant ${key}`,
        actor,
        createdAt: nowIso
      },
      ...(store.activityLogs || [])
    ];
    await saveNotificationMarketingStore({
      ...store,
      restaurantLimits: nextLimits,
      activityLogs: nextLogs
    });
    return await getRestaurantNotificationLimit(key, false);
  });
};

// ============================================================================
// V2 WEEKLY SLOT INVENTORY, AVAILABILITY & ATOMIC RESERVATIONS
// ============================================================================
export const getWeeklySlotAvailability = async (weekStartInput = null, forceRefresh = false) => {
  const [rawStore, settings] = await Promise.all([
    loadNotificationMarketingStore(forceRefresh),
    getNotificationSettings(forceRefresh)
  ]);
  const store = expireStaleSlotReservationsInStore(rawStore);
  const weekStart = weekStartInput ? getDhakaWeekStart(weekStartInput) : getDhakaWeekStart();
  const weekEnd = addDaysToDateKey(weekStart, 6);
  const slotTimes = normalizeSlotTimes(settings.dailyPaidSlots, settings.slotTimes);
  const { dateTimeKey } = getNowInDhaka();

  const activeBySlot = new Map();
  (store.slotReservations || []).forEach(res => {
    if (!res || res.weekStart !== weekStart) return;
    if (['Reserved', 'Booked', 'Processing', 'Completed'].includes(res.status)) {
      activeBySlot.set(res.slotId, res);
    }
  });

  // Backward compatibility: respect any legacy scheduled paid campaigns on exact slot times
  (store.campaigns || []).forEach(c => {
    if (!c || c.billingType !== 'paid' || c.isUnlimitedDirectSend) return;
    if (!['Scheduled', 'Running', 'Sending', 'Completed'].includes(c.status)) return;
    if (Array.isArray(c.sessions) && c.sessions.length > 0) {
      c.sessions.forEach(s => {
        if (s.slotId && s.weekStart === weekStart && !['Cancelled', 'Released', 'Expired'].includes(s.status)) {
          if (!activeBySlot.has(s.slotId)) {
            activeBySlot.set(s.slotId, {
              slotId: s.slotId,
              status: s.status === 'Completed' ? 'Completed' : 'Booked',
              restaurantId: c.restaurantId,
              campaignId: c.id
            });
          }
        }
      });
    } else if (c.scheduledDate && c.scheduledTime && getDhakaWeekStart(c.scheduledDate) === weekStart) {
      const sid = buildSlotId(c.scheduledDate, c.scheduledTime);
      if (slotTimes.includes(c.scheduledTime) && !activeBySlot.has(sid)) {
        activeBySlot.set(sid, {
          slotId: sid,
          status: c.status === 'Completed' ? 'Completed' : 'Booked',
          restaurantId: c.restaurantId,
          campaignId: c.id
        });
      }
    }
  });

  let bookedCount = 0;
  let reservedCount = 0;
  let availableCount = 0;

  const days = Array.from({ length: 7 }, (_, dIdx) => {
    const dk = addDaysToDateKey(weekStart, dIdx);
    const dt = new Date(`${dk}T00:00:00Z`);
    const dayShort = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][dIdx];
    const dayLabel = `${dt.getUTCDate()} ${dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })}`;

    const slots = slotTimes.map(time24 => {
      const slotId = buildSlotId(dk, time24);
      const slotDtKey = `${dk}T${time24}`;
      const existing = activeBySlot.get(slotId);
      let status = 'Available';
      if (existing) {
        status = existing.status === 'Reserved' ? 'Reserved' : 'Booked';
        if (status === 'Reserved') reservedCount++;
        else bookedCount++;
      } else if (slotDtKey <= dateTimeKey) {
        status = 'Past';
      } else {
        availableCount++;
      }
      return {
        slotId,
        dateKey: dk,
        time24,
        timeLabel: formatTime12h(time24),
        label: `${dayLabel}, ${formatTime12h(time24)}`,
        status,
        isPast: slotDtKey <= dateTimeKey,
        restaurantId: existing?.restaurantId || null,
        campaignId: existing?.campaignId || null,
        requestId: existing?.requestId || null
      };
    });

    return {
      dateKey: dk,
      dayShort,
      dayNum: dt.getUTCDate(),
      monthShort: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
      dayLabel,
      slots
    };
  });

  return {
    weekStart,
    weekEnd,
    label: formatWeekRangeLabel(weekStart),
    totalSlots: 7 * slotTimes.length,
    bookedCount,
    reservedCount,
    availableCount,
    days
  };
};

export const findNextAvailableWeek = async (requiredSlots = 1, forceRefresh = false) => {
  const weeks = getNotificationWeeksList(4);
  const availabilities = await Promise.all(weeks.map(w => getWeeklySlotAvailability(w.weekStart, forceRefresh)));
  return availabilities.find(a => a.availableCount >= requiredSlots) || availabilities[0];
};

const computeSlotHoldExpiryIso = (selectedSlots = [], holdHours = 24) => {
  const nowMs = Date.now();
  const maxHoldMs = nowMs + Math.max(1, Number(holdHours || 24)) * 3600000;
  let earliestMs = maxHoldMs;
  selectedSlots.forEach(s => {
    const dtMs = Date.parse(`${s.dateKey}T${s.time24}:00+06:00`);
    if (!Number.isNaN(dtMs)) {
      const cutoff = dtMs - 30 * 60000;
      if (cutoff < earliestMs) earliestMs = cutoff;
    }
  });
  return new Date(Math.max(nowMs + 60000, earliestMs)).toISOString();
};

const parseSlotIdParts = (slotId) => {
  const [dateKey, time24] = String(slotId || '').split('_');
  return { dateKey: dateKey || '', time24: time24 || '' };
};

export const reserveNotificationSlots = async ({
  weekStart,
  slotIds = [],
  restaurantId,
  requestId = null,
  campaignId = null,
  status = 'Reserved' // 'Reserved' | 'Booked'
}) => {
  if (!restaurantId) throw new Error('Restaurant ID is required.');
  const cleanWeekStart = getDhakaWeekStart(weekStart);
  const uniqueIds = Array.from(new Set((slotIds || []).map(String).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Please select the required sending slots.');
  }

  return enqueueStoreMutation(async () => {
    const rawStore = await loadNotificationMarketingStore(true);
    const store = expireStaleSlotReservationsInStore(rawStore);
    const settings = { ...createDefaultNotificationSettings(), ...(store.settings || {}) };
    const slotTimes = normalizeSlotTimes(settings.dailyPaidSlots, settings.slotTimes);
    const { dateTimeKey } = getNowInDhaka();
    const nowIso = new Date().toISOString();

    // Release any previous Reserved holds belonging to this exact requestId before re-reserving
    const cleanedReservations = (store.slotReservations || []).map(r => {
      if (requestId && r.requestId === requestId && r.status === 'Reserved') {
        return { ...r, status: 'Released', updatedAt: nowIso };
      }
      return r;
    });

    const activeSlotMap = new Map();
    cleanedReservations.forEach(r => {
      if (['Reserved', 'Booked', 'Processing', 'Completed'].includes(r.status)) {
        activeSlotMap.set(r.slotId, r);
      }
    });

    // Atomic validation of ALL slots before writing ANY slot
    const parsedSlots = [];
    for (const sid of uniqueIds) {
      const { dateKey, time24 } = parseSlotIdParts(sid);
      if (!dateKey || !time24 || getDhakaWeekStart(dateKey) !== cleanWeekStart || !slotTimes.includes(time24)) {
        throw new Error('Selected slot does not belong to the chosen week.');
      }
      if (`${dateKey}T${time24}` <= dateTimeKey) {
        throw new Error('This time slot is no longer available. Please select another slot.');
      }
      if (activeSlotMap.has(sid)) {
        throw new Error('This time slot is no longer available. Please select another slot.');
      }
      parsedSlots.push({ slotId: sid, dateKey, time24 });
    }

    const expiresAt = status === 'Reserved'
      ? computeSlotHoldExpiryIso(parsedSlots, settings.reservationHoldHours)
      : null;

    const newRows = parsedSlots.map((p, idx) => ({
      id: `sres_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      slotId: p.slotId,
      weekStart: cleanWeekStart,
      dateKey: p.dateKey,
      time24: p.time24,
      restaurantId: String(restaurantId),
      requestId: requestId || null,
      campaignId: campaignId || null,
      sessionId: null,
      status,
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso
    }));

    await saveNotificationMarketingStore({
      ...store,
      slotReservations: [...cleanedReservations, ...newRows]
    });

    return newRows;
  });
};

export const confirmReservedSlotsForCampaign = async ({
  requestId = null,
  campaignId,
  weekStart,
  slotIds = [],
  restaurantId
}) => {
  const cleanWeekStart = getDhakaWeekStart(weekStart);
  const uniqueIds = Array.from(new Set((slotIds || []).map(String).filter(Boolean)));
  return enqueueStoreMutation(async () => {
    const rawStore = await loadNotificationMarketingStore(true);
    const store = expireStaleSlotReservationsInStore(rawStore);
    const settings = { ...createDefaultNotificationSettings(), ...(store.settings || {}) };
    const slotTimes = normalizeSlotTimes(settings.dailyPaidSlots, settings.slotTimes);
    const { dateTimeKey } = getNowInDhaka();
    const nowIso = new Date().toISOString();

    const updatedIds = new Set();
    const activeConflicts = new Set();
    (store.slotReservations || []).forEach(r => {
      if (['Reserved', 'Booked', 'Processing', 'Completed'].includes(r.status)) {
        const ownedByReq = requestId && r.requestId === requestId;
        const ownedByCamp = campaignId && r.campaignId === campaignId;
        if (!ownedByReq && !ownedByCamp) {
          activeConflicts.add(r.slotId);
        }
      }
    });

    for (const sid of uniqueIds) {
      const { dateKey, time24 } = parseSlotIdParts(sid);
      if (!dateKey || !time24 || getDhakaWeekStart(dateKey) !== cleanWeekStart || !slotTimes.includes(time24)) {
        throw new Error('Selected slot does not belong to the chosen week.');
      }
      if (`${dateKey}T${time24}` <= dateTimeKey) {
        throw new Error('This time slot is no longer available. Please select another slot.');
      }
      if (activeConflicts.has(sid)) {
        throw new Error('This time slot is no longer available. Please select another slot.');
      }
    }

    const nextReservations = (store.slotReservations || []).map(r => {
      const matchesOwn = (requestId && r.requestId === requestId) || (campaignId && r.campaignId === campaignId);
      if (matchesOwn && uniqueIds.includes(r.slotId) && ['Reserved', 'Booked'].includes(r.status)) {
        updatedIds.add(r.slotId);
        return {
          ...r,
          campaignId,
          status: 'Booked',
          expiresAt: null,
          updatedAt: nowIso
        };
      }
      return r;
    });

    uniqueIds.forEach((sid, idx) => {
      if (!updatedIds.has(sid)) {
        const { dateKey, time24 } = parseSlotIdParts(sid);
        nextReservations.push({
          id: `sres_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          slotId: sid,
          weekStart: cleanWeekStart,
          dateKey,
          time24,
          restaurantId: String(restaurantId),
          requestId: requestId || null,
          campaignId,
          sessionId: null,
          status: 'Booked',
          expiresAt: null,
          createdAt: nowIso,
          updatedAt: nowIso
        });
      }
    });

    await saveNotificationMarketingStore({
      ...store,
      slotReservations: nextReservations
    });
    return true;
  });
};

export const releaseNotificationSlots = async ({ requestId = null, campaignId = null } = {}) => {
  if (!requestId && !campaignId) return false;
  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    let changed = false;
    const nextReservations = (store.slotReservations || []).map(r => {
      const matches = (requestId && r.requestId === requestId) || (campaignId && r.campaignId === campaignId);
      if (matches && ['Reserved', 'Booked'].includes(r.status)) {
        changed = true;
        return { ...r, status: 'Released', updatedAt: nowIso };
      }
      return r;
    });
    if (changed) {
      await saveNotificationMarketingStore({ ...store, slotReservations: nextReservations });
    }
    return changed;
  });
};

// ============================================================================
// V2 WEEKLY QUOTA / ALLOWANCE COUNTING (FREE NATIVE & PAID PLATFORM-WIDE)
// ============================================================================
const readPendingNotificationRequestsForQuota = async (forceRefresh = false) => {
  try {
    if (!forceRefresh) {
      const cached = localStorage.getItem('phonemenu_digital_ad_requests_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed?.requests)) return parsed.requests;
      }
    }
    const { data, error } = await supabase
      .from('platform_settings')
      .select('id, platform_name')
      .eq('id', 'digital_ad_requests_store_v1')
      .maybeSingle();
    if (!error && data?.platform_name) {
      const parsed = JSON.parse(data.platform_name);
      if (Array.isArray(parsed?.requests)) return parsed.requests;
    }
  } catch (_) {}
  return [];
};

export const getWeeklyNotificationUsage = async (restaurantId, weekStartInput = null, extraRequests = null, forceRefresh = false) => {
  const weekStart = weekStartInput ? getDhakaWeekStart(weekStartInput) : getDhakaWeekStart();
  const [rawStore, limitInfo, requestsList] = await Promise.all([
    loadNotificationMarketingStore(forceRefresh),
    getRestaurantNotificationLimit(restaurantId, forceRefresh),
    Array.isArray(extraRequests) ? Promise.resolve(extraRequests) : readPendingNotificationRequestsForQuota(forceRefresh)
  ]);

  const store = expireStaleSlotReservationsInStore(rawStore);
  const restoKey = String(restaurantId || '');
  const nowMs = Date.now();

  let freeUsed = 0;
  let freeReserved = 0;
  let paidUsed = 0;
  let paidReserved = 0;
  const freeUsedByDate = {};
  const linkedRequestIds = new Set();

  (store.campaigns || []).forEach(c => {
    if (!c || String(c.restaurantId) !== restoKey) return;
    if (c.isUnlimitedDirectSend || c.countsTowardQuota === false) return;
    if (['Cancelled', 'Failed', 'Draft'].includes(c.status)) return;
    if (c.requestId) linkedRequestIds.add(c.requestId);

    const isPaid = c.billingType === 'paid' || c.audienceType === 'paid' || c.audienceTarget === 'all';
    const sessions = Array.isArray(c.sessions) && c.sessions.length > 0 ? c.sessions : null;

    if (sessions) {
      sessions.forEach(s => {
        const sWeek = s.weekStart || (s.dateKey ? getDhakaWeekStart(s.dateKey) : getDhakaWeekStart(c.scheduledDate || c.createdAt?.slice(0, 10)));
        if (sWeek !== weekStart) return;
        if (['Cancelled', 'Released', 'Expired', 'Failed'].includes(s.status)) return;
        const isUsed = ['Processing', 'Completed', 'Skipped'].includes(s.status);
        if (isPaid) {
          if (isUsed) paidUsed += 1;
          else paidReserved += 1;
        } else {
          if (isUsed) freeUsed += 1;
          else freeReserved += 1;
          const dKey = s.dateKey || c.scheduledDate || c.createdAt?.slice(0, 10);
          if (dKey) freeUsedByDate[dKey] = Number(freeUsedByDate[dKey] || 0) + 1;
        }
      });
    } else {
      const cWeek = c.scheduledWeekStart || getDhakaWeekStart(c.scheduledDate || c.createdAt?.slice(0, 10));
      if (cWeek !== weekStart) return;
      const isUsed = ['Sending', 'Running', 'Completed'].includes(c.status);
      if (isPaid) {
        if (isUsed) paidUsed += 1;
        else paidReserved += 1;
      } else {
        if (isUsed) freeUsed += 1;
        else freeReserved += 1;
        const dKey = c.scheduledDate || c.createdAt?.slice(0, 10);
        if (dKey) freeUsedByDate[dKey] = Number(freeUsedByDate[dKey] || 0) + 1;
      }
    }
  });

  // Include active pending restaurant requests not yet converted to campaigns
  (requestsList || []).forEach(req => {
    if (!req || req.channel !== 'notification' || String(req.restaurantId) !== restoKey) return;
    if (!['Pending Approval', 'Changes Requested', 'Awaiting Payment'].includes(req.status)) return;
    if (req.approvedCampaignId || linkedRequestIds.has(req.id)) return;
    // If paid request has expired slot reservations, don't count expired holds
    const rWeek = req.scheduledWeekStart || getDhakaWeekStart(req.preferredStartDate);
    if (rWeek !== weekStart) return;
    const isPaid = req.audienceType === 'paid' || req.audienceTarget === 'all';
    if (isPaid) {
      const reqHolds = (store.slotReservations || []).filter(sr => sr.requestId === req.id);
      const allExpired = reqHolds.length > 0 && reqHolds.every(sr => ['Expired', 'Released'].includes(sr.status));
      if (allExpired && req.status === 'Pending Approval') {
        const createdMs = Date.parse(req.submittedAt || req.createdAt || '') || nowMs;
        if (nowMs - createdMs > 24 * 3600000) return;
      }
      paidReserved += Math.max(1, Number(req.sendingSessions || req.selectedSlots?.length || 1));
    } else {
      freeReserved += 1;
      const rDate = req.preferredStartDate || req.createdAt?.slice(0, 10);
      if (rDate) freeUsedByDate[rDate] = Number(freeUsedByDate[rDate] || 0) + 1;
    }
  });

  const freeLimit = Math.max(0, Number(limitInfo.defaultFreeLimit ?? 5));
  const freeDailyLimit = Math.max(0, Number(limitInfo.defaultFreeDailyLimit ?? 1));
  const paidLimit = Math.max(0, Number(limitInfo.effectivePaidLimit ?? 5));

  return {
    weekStart,
    weekLabel: formatWeekRangeLabel(weekStart),
    free: {
      limit: freeLimit,
      dailyLimit: freeDailyLimit,
      used: freeUsed,
      reserved: freeReserved,
      consumed: freeUsed + freeReserved,
      available: Math.max(0, freeLimit - freeUsed - freeReserved),
      usedByDate: freeUsedByDate
    },
    paid: {
      limit: paidLimit,
      defaultLimit: limitInfo.defaultPaidLimit,
      isCustomOverride: limitInfo.isCustom,
      used: paidUsed,
      reserved: paidReserved,
      consumed: paidUsed + paidReserved,
      available: Math.max(0, paidLimit - paidUsed - paidReserved)
    }
  };
};

// 1. Live Audience Stats & Eligible Recipients from Supabase restaurant_followers
// Supports BOTH restaurant-specific ('native', 'en', 'bn', 'recent', 'inactive') and platform-wide ('all') followers
export const fetchNotificationAudienceStats = async (restaurantId) => {
  const empty = {
    totalFollowers: 0,
    totalPlatformFollowers: 0,
    otherRestaurantFollowers: 0,
    native: 0,
    all: 0,
    en: 0,
    bn: 0,
    recent: 0,
    inactive: 0,
    allRestaurantIds: [],
    recipientsBySegment: { native: [], all: [], en: [], bn: [], recent: [], inactive: [] }
  };
  if (!restaurantId) return empty;

  try {
    const { data, error } = await supabase
      .from('restaurant_followers')
      .select('id, restaurant_id, customer_id, device_info, notification_status, subscription, followed_at, created_at');

    if (error || !Array.isArray(data)) return empty;

    const dedupByCustomer = (rows) => {
      const byCustomer = new Map();
      rows.forEach(row => {
        const cid = String(row.customer_id || row.id);
        const prev = byCustomer.get(cid);
        const curMs = Date.parse(row.followed_at || row.created_at || 0) || 0;
        const prevMs = prev ? (Date.parse(prev.followed_at || prev.created_at || 0) || 0) : -1;
        if (!prev || curMs >= prevMs) {
          byCustomer.set(cid, row);
        }
      });
      return Array.from(byCustomer.values());
    };

    const isEligibleRow = (row) => {
      const hasPermission = row.notification_status === 'granted' || Boolean(row.subscription);
      const optedOut = row.notification_status === 'denied' || row.notification_status === 'unsubscribed';
      return hasPermission && !optedOut;
    };

    // Strictly identify ALL followers of THIS restaurant (even if they also follow other restaurants)
    // Paid Platform-wide campaigns MUST exclude all own followers to avoid wasting budget
    const nativeRows = data.filter(row => String(row.restaurant_id) === String(restaurantId));
    const uniqueNativeFollowers = dedupByCustomer(nativeRows);
    const ownFollowerIds = new Set(nativeRows.map(row => String(row.customer_id || row.id)));

    // A. Paid Platform-wide Followers: unique eligible followers across OTHER restaurants excluding ownFollowerIds
    const uniqueAllFollowers = dedupByCustomer(data);
    const otherRows = data.filter(row => String(row.restaurant_id) !== String(restaurantId));
    const uniqueOtherFollowers = dedupByCustomer(otherRows);
    const otherRestaurantIdSet = new Set();
    const paidEligibleIds = [];
    uniqueOtherFollowers.forEach(row => {
      if (!isEligibleRow(row)) return;
      const cid = String(row.customer_id || row.id);
      if (ownFollowerIds.has(cid)) return;
      paidEligibleIds.push(cid);
    });
    otherRows.forEach(row => {
      if (isEligibleRow(row) && row.restaurant_id) {
        otherRestaurantIdSet.add(String(row.restaurant_id));
      }
    });

    // B. Native Followers (only followers of this specific restaurant)
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const segments = {
      native: [],
      all: paidEligibleIds,
      en: [],
      bn: [],
      recent: [],
      inactive: []
    };

    uniqueNativeFollowers.forEach(row => {
      if (!isEligibleRow(row)) return;
      const cid = String(row.customer_id || row.id);
      segments.native.push(cid);

      const ua = String(row.device_info || '').toLowerCase();
      if (ua.includes('[lang:bn]')) {
        segments.bn.push(cid);
      } else {
        segments.en.push(cid);
      }

      const followedMs = Date.parse(row.followed_at || row.created_at || '') || 0;
      if (followedMs >= thirtyDaysAgoMs) {
        segments.recent.push(cid);
      } else {
        segments.inactive.push(cid);
      }
    });

    return {
      totalFollowers: uniqueNativeFollowers.length,
      totalPlatformFollowers: uniqueAllFollowers.length,
      otherRestaurantFollowers: segments.all.length,
      native: segments.native.length,
      all: segments.all.length,
      en: segments.en.length,
      bn: segments.bn.length,
      recent: segments.recent.length,
      inactive: segments.inactive.length,
      allRestaurantIds: Array.from(otherRestaurantIdSet),
      recipientsBySegment: segments
    };
  } catch (err) {
    console.warn('fetchNotificationAudienceStats caught:', err);
    return empty;
  }
};

// 2. Build bilingual default notification content from a Featured Specials Slider
export const buildDefaultNotificationContent = (slider, restaurantName = '', currency = '৳') => {
  if (!slider) {
    return {
      en: { title: '', message: '', cta: 'View Offer' },
      bn: { title: '', message: '', cta: 'অফার দেখুন' }
    };
  }
  const priceNum = Number(slider.price || 0);
  const formattedPrice = Number.isInteger(priceNum) ? String(priceNum) : priceNum.toFixed(2);
  const toBnDigits = (v) => String(v).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const titleEn = slider.title || 'Special Offer';
  const titleBn = slider.title_bn || slider.title_native || titleEn;

  return {
    en: {
      title: `${titleEn}`,
      message: `Enjoy ${titleEn} for ${currency}${formattedPrice} at ${restaurantName || 'our restaurant'}. Tap to explore this offer!`,
      cta: 'View Offer'
    },
    bn: {
      title: `${titleBn}`,
      message: `মাত্র ${currency}${toBnDigits(formattedPrice)} টাকায় ${restaurantName || 'আমাদের রেস্টুরেন্টের'} ${titleBn} উপভোগ করুন!`,
      cta: 'অফার দেখুন'
    }
  };
};

// 3. Enrich notification campaigns with today counts & Sent-based CTR (V2 compatible)
export const enrichNotificationCampaigns = (store, restaurantsMap = new Map()) => {
  const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
  const tokens = Object.values(store.trackingTokens || {});

  return (store.campaigns || []).map(c => {
    const resto = restaurantsMap.get(String(c.restaurantId));
    const metrics = c.metrics || {};
    const sent = Number(metrics.sent || 0);
    // Preserve delivered only if explicitly provided by push engine; otherwise null -> UI shows N/A
    const delivered = (metrics.delivered !== undefined && metrics.delivered !== null && Number(metrics.delivered) > 0 && c.hasProviderDeliveryReceipt)
      ? Number(metrics.delivered)
      : null;
    const clicks = Number(metrics.clicks || 0);
    const opened = Number(metrics.opened ?? metrics.offerViews ?? 0);
    const offerViews = Number(metrics.offerViews ?? metrics.opened ?? 0);
    const failed = Number(metrics.failed || 0);
    const skipped = Number(metrics.skipped || 0);
    const targetRecipients = Number(metrics.targetRecipients || c.estimatedRecipients || 0);

    // Per V2 spec Section 32: Sent-based CTR = (UniqueClicks / Sent) * 100; null if sent === 0
    const ctr = sent > 0 ? Number(((clicks / sent) * 100).toFixed(1)) : null;
    const ctrType = 'Sent-based CTR';

    const todayBucket = store.dailyStats?.[c.id]?.[todayKey] || {};
    const sentTokensToday = tokens.filter(t => t.campaignId === c.id && t.dayKey === todayKey).length;
    const sentOnTodayDate = c.sentAt && getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(c.sentAt)) === todayKey ? sent : 0;
    const todaySent = Math.max(Number(todayBucket.sent || 0), sentTokensToday, sentOnTodayDate);
    const todayClicksFromTokens = tokens.filter(t => t.campaignId === c.id && t.clicked && t.clickDay === todayKey).length;
    const todayViewsFromTokens = tokens.filter(t => t.campaignId === c.id && t.landed && t.landingDay === todayKey).length;

    const audienceType = c.audienceType || (c.billingType === 'free' || c.audienceTarget === 'native' ? 'native' : 'paid');
    const maxBudget = Number(c.maxBudget ?? c.campaignFee ?? 0);
    const ratePerNotification = Number(c.ratePerNotification ?? 0.5);
    const actualSpent = c.actualSpent !== undefined
      ? Number(c.actualSpent)
      : (audienceType === 'free' || c.billingType === 'free'
        ? 0
        : (c.sessions ? Math.min(maxBudget, Math.round(sent * ratePerNotification * 100) / 100) : maxBudget));
    const unusedBudgetReturned = Number(c.unusedBudgetReturned ?? 0);

    return {
      ...c,
      audienceType,
      maxBudget,
      actualSpent,
      unusedBudgetReturned,
      ratePerNotification,
      sessions: Array.isArray(c.sessions) ? c.sessions : [],
      restaurantName: resto?.name || c.restaurantName || 'Restaurant',
      restaurantSlug: resto?.slug || c.restaurantSlug || '',
      restaurantCurrency: resto?.currency || c.restaurantCurrency || '৳',
      metrics: {
        targetRecipients,
        sent,
        delivered,
        opened,
        offerViews,
        clicks,
        failed,
        skipped
      },
      todayKey,
      todaySent,
      todayClicks: Math.max(Number(todayBucket.clicks || 0), todayClicksFromTokens),
      todayOfferViews: Math.max(Number(todayBucket.offerViews || 0), todayViewsFromTokens),
      ctr,
      ctrType
    };
  });
};

// 4. Fetch full Notification Marketing overview for Super Admin
export const fetchNotificationMarketingOverview = async (restaurantsList = [], forceRefresh = false) => {
  const store = await loadNotificationMarketingStore(forceRefresh);
  const restaurantsMap = new Map();
  (restaurantsList || []).forEach(r => restaurantsMap.set(String(r.id), r));

  const enriched = enrichNotificationCampaigns(store, restaurantsMap)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  const activeCampaigns = enriched.filter(c => ['Sending', 'Running', 'Scheduled'].includes(c.status));
  const scheduledSends = enriched.reduce((sum, c) => {
    if (Array.isArray(c.sessions) && c.sessions.length > 0) {
      return sum + c.sessions.filter(s => s.status === 'Scheduled').length;
    }
    return sum + (c.status === 'Scheduled' ? 1 : 0);
  }, 0);
  const sentToday = enriched.reduce((s, c) => s + c.todaySent, 0);
  const offerViewsToday = enriched.reduce((s, c) => s + c.todayOfferViews, 0);
  const clicksToday = enriched.reduce((s, c) => s + c.todayClicks, 0);

  const collectedAdPayments = enriched
    .filter(c => c.billingType === 'paid' && c.paymentStatus === 'verified_paid')
    .reduce((s, c) => s + Number(c.maxBudget ?? c.campaignFee ?? 0), 0);

  const earnedAdRevenue = enriched
    .filter(c => c.billingType === 'paid' && c.paymentStatus === 'verified_paid')
    .reduce((s, c) => s + Number(c.actualSpent ?? 0), 0);

  const launchedStatuses = new Set(['Scheduled', 'Running', 'Sending', 'Completed', 'Paused']);
  const restaurantsUsingNotifications = new Set(
    enriched.filter(c => launchedStatuses.has(c.status)).map(c => String(c.restaurantId))
  ).size;

  return {
    store,
    campaigns: enriched,
    payments: store.payments || [],
    activityLogs: store.activityLogs || [],
    settings: store.settings || createDefaultNotificationSettings(),
    slotReservations: store.slotReservations || [],
    adsBalanceLedger: store.adsBalanceLedger || [],
    nativeDeliveryQueue: store.nativeDeliveryQueue || [],
    kpis: {
      activeCampaigns: activeCampaigns.length,
      scheduledSends,
      totalNotificationCampaigns: enriched.length,
      notificationsSentToday: sentToday,
      todayOfferViews: offerViewsToday,
      todayClicks: clicksToday,
      collectedAdPayments,
      earnedAdRevenue,
      totalAdRevenue: collectedAdPayments,
      restaurantsUsingNotifications
    }
  };
};

// Helper: Settle campaign status & unused budget into Ads Balance Ledger
const applyCampaignSettlementInStore = (store, campaignId) => {
  const nowIso = new Date().toISOString();
  let settledCamp = null;
  const nextLedger = [...(store.adsBalanceLedger || [])];

  const nextCampaigns = (store.campaigns || []).map(c => {
    if (c.id !== campaignId) return c;
    const sessions = Array.isArray(c.sessions) ? c.sessions : [];
    const hasPendingNativeQueue = (store.nativeDeliveryQueue || []).some(
      q => q && q.campaignId === campaignId && q.status === 'Queued'
    );
    const terminalStatuses = new Set(['Completed', 'Skipped', 'Failed', 'Cancelled', 'Expired']);
    const allTerminal = !hasPendingNativeQueue && sessions.length > 0 && sessions.every(s => terminalStatuses.has(s.status));
    const anyActiveScheduled = hasPendingNativeQueue || sessions.some(s => s.status === 'Scheduled' || s.status === 'Reserved' || s.status === 'Queued');

    const totalAccepted = sessions.length > 0
      ? sessions.reduce((acc, s) => acc + Number(s.acceptedCount || 0), 0)
      : Number(c.metrics?.sent || 0);
    const rate = Number(c.ratePerNotification ?? 0.5);
    const maxBudget = Number(c.maxBudget ?? c.campaignFee ?? 0);
    const isFree = c.billingType === 'free' || c.audienceType === 'native';
    const actualSpent = isFree ? 0 : Math.min(maxBudget, Math.round(totalAccepted * rate * 100) / 100);

    let nextStatus = c.status;
    if (sessions.length > 0) {
      if (allTerminal) {
        const anySucceeded = sessions.some(s => s.status === 'Completed' || s.status === 'Skipped');
        nextStatus = anySucceeded ? 'Completed' : (c.status === 'Cancelled' ? 'Cancelled' : 'Failed');
      } else if (anyActiveScheduled && c.status !== 'Paused' && c.status !== 'Cancelled') {
        nextStatus = 'Running';
      }
    } else if (hasPendingNativeQueue && c.status !== 'Paused' && c.status !== 'Cancelled') {
      nextStatus = 'Running';
    }

    let unusedBudgetReturned = Number(c.unusedBudgetReturned || 0);
    let billingSettled = Boolean(c.billingSettled);

    if (allTerminal && !isFree && c.paymentStatus === 'verified_paid' && !billingSettled) {
      const unused = Math.max(0, Math.round((maxBudget - actualSpent) * 100) / 100);
      unusedBudgetReturned = unused;
      billingSettled = true;
      if (actualSpent > 0) {
        nextLedger.unshift({
          id: `led_${Date.now()}_sp`,
          restaurantId: String(c.restaurantId),
          campaignId: c.id,
          type: 'debit_spent',
          amountMinor: Math.round(actualSpent * 100),
          amount: actualSpent,
          currency: c.restaurantCurrency || '৳',
          note: `Actual ad spend (${totalAccepted} accepted × ${c.restaurantCurrency || '৳'}${rate.toFixed(2)})`,
          createdAt: nowIso
        });
      }
      if (unused > 0) {
        nextLedger.unshift({
          id: `led_${Date.now()}_ret`,
          restaurantId: String(c.restaurantId),
          campaignId: c.id,
          type: 'credit_unused_return',
          amountMinor: Math.round(unused * 100),
          amount: unused,
          currency: c.restaurantCurrency || '৳',
          note: `Unused prepaid campaign budget returned to Ads Balance`,
          createdAt: nowIso
        });
      }
    }

    settledCamp = {
      ...c,
      status: nextStatus,
      actualSpent,
      unusedBudgetReturned,
      billingSettled,
      updatedAt: nowIso
    };
    return settledCamp;
  });

  return {
    ...store,
    campaigns: nextCampaigns,
    adsBalanceLedger: nextLedger,
    _settledCamp: settledCamp
  };
};

export const settleNotificationCampaign = async (campaignId) => {
  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const updated = applyCampaignSettlementInStore(store, campaignId);
    const { _settledCamp, ...cleanStore } = updated;
    await saveNotificationMarketingStore(cleanStore);
    return _settledCamp;
  });
};

// 5. Create or Update a Notification Campaign (Shared Server-side Policy Validation)
export const createOrUpdateNotificationCampaign = async ({
  existingId = null,
  restaurantId,
  restaurantName,
  restaurantSlug,
  restaurantLogo,
  currency = '৳',
  campaignName,
  offerId,
  offerSnapshot,
  audienceTarget = 'native', // 'native' | 'all' | legacy segment keys
  audienceType = null, // 'native' | 'paid'
  estimatedRecipients = 0,
  deliveryType = 'schedule', // 'now' | 'schedule' | 'approval'
  scheduledDate = '',
  scheduledTime = '',
  scheduledWeekStart = '',
  selectedSlots = [], // [{ slotId, dateKey, time24 }]
  packageId = null,
  packageName = '',
  packageVersion = 1,
  sendingSessionsLimit = 1,
  audienceLimitPerSession = 0,
  ratePerNotification = null,
  frequencyLimit = 1,
  notificationLanguage = 'en',
  content,
  billingType = 'free', // 'free' | 'paid'
  campaignFee = 0,
  paymentStatus = 'unpaid',
  paymentMethod = 'Manual',
  transactionRef = '',
  paymentNotes = '',
  campaignSource = 'admin_direct',
  requestId = null,
  actorRole = 'super_admin',
  isUnlimitedDirectSend = false,
  actionType = 'launch' // 'draft' | 'launch'
}) => {
  const effectiveAudienceType = audienceType || (billingType === 'free' || audienceTarget !== 'all' ? 'native' : 'paid');
  const isFree = effectiveAudienceType === 'native';
  const effectiveBillingType = isFree ? 'free' : 'paid';
  const effectiveAudienceTarget = isFree ? (audienceTarget === 'all' ? 'native' : audienceTarget) : 'all';

  // Strict server-side authorization for Unlimited Direct Send Mode (Section 17)
  const allowUnlimited = Boolean(
    isUnlimitedDirectSend &&
    actorRole === 'super_admin' &&
    effectiveAudienceType === 'native' &&
    deliveryType === 'now' &&
    Number(frequencyLimit) === 0
  );

  if (Number(frequencyLimit) === 0 && !allowUnlimited) {
    throw new Error('Unlimited / No Guard is only allowed for Super Admin Send Now campaigns targeting Native Followers.');
  }

  // Load settings, pricing & pending requests before mutation lock for policy validation
  const [notifSettings, pricingSettings, pendingRequests] = await Promise.all([
    getNotificationSettings(true),
    loadAdsPricingSettings(true),
    readPendingNotificationRequestsForQuota(true)
  ]);

  const effectiveRate = ratePerNotification !== null && ratePerNotification !== undefined
    ? Math.max(0, Number(ratePerNotification))
    : Number(notifSettings.notificationRate ?? pricingSettings?.rates?.notificationRate ?? 0.5);

  const sessionsLimit = isFree ? 1 : Math.max(1, Number(sendingSessionsLimit || selectedSlots?.length || 1));
  const cleanWeekStart = scheduledWeekStart
    ? getDhakaWeekStart(scheduledWeekStart)
    : (scheduledDate ? getDhakaWeekStart(scheduledDate) : getDhakaWeekStart());

  // Paid campaign customer protection cap (independent of Free Native; Unlimited Direct Send bypasses)
  const cleanFreqLimit = allowUnlimited
    ? 0
    : (isFree ? 0 : Math.max(0, Number(notifSettings.dailyLimitPerRestaurantPerCustomer ?? 2)));

  const createdOrUpdated = await enqueueStoreMutation(async () => {
    const rawStore = await loadNotificationMarketingStore(true);
    const store = expireStaleSlotReservationsInStore(rawStore);
    const nowIso = new Date().toISOString();
    const { dateKey: dhakaToday, timeStr: dhakaNowTime, dateTimeKey } = getNowInDhaka();

    const effectivePaymentStatus = isFree ? 'not_required' : paymentStatus;
    const isPaidVerified = isFree || effectivePaymentStatus === 'verified_paid';
    const existing = existingId ? (store.campaigns || []).find(c => c.id === existingId) : null;

    // Duplicate payment transaction reference protection (Section 26)
    const cleanTxnRef = String(transactionRef || '').trim();
    if (!isFree && effectivePaymentStatus === 'verified_paid' && cleanTxnRef) {
      const dupPay = (store.payments || []).find(
        p => p.transactionRef && p.transactionRef.toLowerCase() === cleanTxnRef.toLowerCase() && p.campaignId !== existing?.id
      );
      if (dupPay) {
        throw new Error(`Transaction reference "${cleanTxnRef}" has already been used for campaign ${dupPay.campaignId}.`);
      }
    }

    // Policy & Quota Validation on launch (unless Unlimited Direct Send)
    const computedMaxBudget = isFree
      ? 0
      : Math.max(0, Number(campaignFee || Math.round(sessionsLimit * Number(audienceLimitPerSession || 0) * effectiveRate * 100) / 100));

    if (actionType === 'launch' && !allowUnlimited) {
      // Weekly & Daily Free quota check (excluding current requestId or existing campaign if updating)
      const filteredReqs = (pendingRequests || []).filter(r => r.id !== requestId);
      const targetDateKey = deliveryType === 'now' ? dhakaToday : (scheduledDate || dhakaToday);
      const usage = await (async () => {
        const restoKey = String(restaurantId);
        const override = store.restaurantLimits?.[restoKey];
        const freeLimit = Number(store.settings?.freeWeeklyLimit ?? notifSettings.freeWeeklyLimit ?? 5);
        const freeDailyLimit = Number(store.settings?.freeDailyLimit ?? notifSettings.freeDailyLimit ?? 1);
        const paidLimit = override ? Number(override.limit) : Number(store.settings?.paidWeeklyLimit ?? notifSettings.paidWeeklyLimit ?? 5);
        let fUsed = 0, fDayUsed = 0, pUsed = 0;
        (store.campaigns || []).forEach(c => {
          if (c.id === existing?.id || String(c.restaurantId) !== restoKey || c.isUnlimitedDirectSend || ['Cancelled', 'Failed', 'Draft'].includes(c.status)) return;
          const isP = c.billingType === 'paid' || c.audienceType === 'paid';
          if (Array.isArray(c.sessions) && c.sessions.length > 0) {
            c.sessions.forEach(s => {
              if (!['Cancelled', 'Released', 'Expired', 'Failed'].includes(s.status)) {
                if ((s.weekStart || cleanWeekStart) === cleanWeekStart) {
                  if (isP) pUsed += 1;
                  else fUsed += 1;
                }
                const sDate = s.dateKey || c.scheduledDate || c.createdAt?.slice(0, 10);
                if (!isP && sDate === targetDateKey) fDayUsed += 1;
              }
            });
          } else {
            const cDate = c.scheduledDate || c.createdAt?.slice(0, 10);
            if ((c.scheduledWeekStart || getDhakaWeekStart(cDate)) === cleanWeekStart) {
              if (isP) pUsed += 1;
              else fUsed += 1;
            }
            if (!isP && cDate === targetDateKey) fDayUsed += 1;
          }
        });
        filteredReqs.forEach(r => {
          if (r.channel !== 'notification' || String(r.restaurantId) !== restoKey || r.approvedCampaignId) return;
          if (!['Pending Approval', 'Changes Requested', 'Awaiting Payment'].includes(r.status)) return;
          const isP = r.audienceType === 'paid' || r.audienceTarget === 'all';
          if ((r.scheduledWeekStart || getDhakaWeekStart(r.preferredStartDate)) === cleanWeekStart) {
            if (isP) pUsed += Math.max(1, Number(r.sendingSessions || 1));
            else fUsed += 1;
          }
          if (!isP && (r.preferredStartDate || r.createdAt?.slice(0, 10)) === targetDateKey) {
            fDayUsed += 1;
          }
        });
        return {
          freeAvail: Math.max(0, freeLimit - fUsed),
          freeDailyLimit,
          freeDayUsed: fDayUsed,
          paidAvail: Math.max(0, paidLimit - pUsed)
        };
      })();

      if (isFree && !existing && usage.freeAvail < 1) {
        throw new Error(`Free weekly sending limit (${Number(store.settings?.freeWeeklyLimit ?? notifSettings.freeWeeklyLimit ?? 5)} sessions/week) reached for this week. Please select a paid package or next week.`);
      }
      if (isFree && !existing && usage.freeDailyLimit > 0 && usage.freeDayUsed >= usage.freeDailyLimit) {
        throw new Error(`Daily free sending limit (${usage.freeDailyLimit} session/day) reached for ${targetDateKey}. Please choose another day.`);
      }
      if (!isFree) {
        if (!packageId) throw new Error('A Notification Package is required for Platform-wide campaigns.');
        if (effectivePaymentStatus !== 'verified_paid') {
          throw new Error('Verified payment is required before launching a Paid Platform-wide campaign.');
        }
        if (!existing && usage.paidAvail < sessionsLimit) {
          throw new Error(`Insufficient weekly paid sending limit (${usage.paidAvail} remaining, ${sessionsLimit} required).`);
        }
        if (sessionsLimit > 1 && deliveryType !== 'schedule') {
          throw new Error('Multi-session paid packages must be scheduled across their weekly sending slots.');
        }
        if (deliveryType === 'schedule') {
          if (!Array.isArray(selectedSlots) || selectedSlots.length !== sessionsLimit) {
            throw new Error(`Please select exactly ${sessionsLimit} available sending ${sessionsLimit === 1 ? 'slot' : 'slots'}.`);
          }
        } else if (deliveryType === 'now') {
          if (sessionsLimit !== 1) {
            throw new Error('Send Now is only permitted for single-session packages.');
          }
          if (!Array.isArray(selectedSlots) || selectedSlots.length !== 1) {
            throw new Error('Please select a valid paid slot before dispatching a Platform-wide Send Now campaign.');
          }
        }
      }
    }

    let nextStatus = 'Draft';
    if (actionType === 'launch' && isPaidVerified) {
      if (deliveryType === 'now') nextStatus = 'Sending';
      else if (deliveryType === 'approval') nextStatus = 'Awaiting Approval';
      else nextStatus = 'Scheduled';
    }

    const nextNum = (store.campaigns || []).length + 1;
    const campaignId = existing?.id || `NT-${dhakaToday.slice(0, 4)}-${String(nextNum).padStart(3, '0')}`;

    // Build V2 Sessions array
    const normalizedSlots = (Array.isArray(selectedSlots) ? selectedSlots : []).map(s => {
      if (typeof s === 'string') {
        const parts = parseSlotIdParts(s);
        return { slotId: s, dateKey: parts.dateKey, time24: parts.time24 };
      }
      return {
        slotId: s.slotId || buildSlotId(s.dateKey, s.time24),
        dateKey: s.dateKey,
        time24: s.time24
      };
    });

    // Atomic slot confirmation for Paid campaigns on launch
    let nextReservations = [...(store.slotReservations || [])];
    if (!isFree && actionType === 'launch' && isPaidVerified && normalizedSlots.length > 0) {
      const activeConflicts = new Set();
      nextReservations.forEach(r => {
        if (['Reserved', 'Booked', 'Processing', 'Completed'].includes(r.status)) {
          const ownedByReq = requestId && r.requestId === requestId;
          const ownedByCamp = r.campaignId === campaignId;
          if (!ownedByReq && !ownedByCamp) activeConflicts.add(r.slotId);
        }
      });
      for (const sl of normalizedSlots) {
        if (activeConflicts.has(sl.slotId) || (deliveryType === 'schedule' && `${sl.dateKey}T${sl.time24}` <= dateTimeKey)) {
          throw new Error('This time slot is no longer available. Please select another slot.');
        }
      }
      const bookedIds = new Set();
      nextReservations = nextReservations.map(r => {
        const matchesOwn = (requestId && r.requestId === requestId) || (r.campaignId === campaignId);
        if (matchesOwn && normalizedSlots.some(sl => sl.slotId === r.slotId) && ['Reserved', 'Booked'].includes(r.status)) {
          bookedIds.add(r.slotId);
          return { ...r, campaignId, status: 'Booked', expiresAt: null, updatedAt: nowIso };
        }
        return r;
      });
      normalizedSlots.forEach((sl, idx) => {
        if (!bookedIds.has(sl.slotId)) {
          nextReservations.push({
            id: `sres_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            slotId: sl.slotId,
            weekStart: cleanWeekStart,
            dateKey: sl.dateKey,
            time24: sl.time24,
            restaurantId: String(restaurantId),
            requestId: requestId || null,
            campaignId,
            sessionId: null,
            status: 'Booked',
            expiresAt: null,
            createdAt: nowIso,
            updatedAt: nowIso
          });
        }
      });
    }

    const sessions = (() => {
      if (existing?.sessions && existing.sessions.length > 0 && actionType !== 'launch') {
        return existing.sessions;
      }
      if (!isFree && normalizedSlots.length > 0) {
        return normalizedSlots
          .slice()
          .sort((a, b) => `${a.dateKey}T${a.time24}`.localeCompare(`${b.dateKey}T${b.time24}`))
          .map((sl, idx) => ({
            sessionId: `${campaignId}_S${idx + 1}`,
            sessionNumber: idx + 1,
            campaignId,
            restaurantId: String(restaurantId),
            slotId: sl.slotId,
            audienceType: effectiveAudienceType,
            weekStart: cleanWeekStart,
            dateKey: sl.dateKey,
            time24: sl.time24,
            audienceLimit: Number(audienceLimitPerSession || 0) || null,
            acceptedCount: 0,
            failedCount: 0,
            skippedCount: 0,
            status: actionType === 'launch'
              ? (deliveryType === 'now' ? 'Processing' : (deliveryType === 'approval' ? 'Reserved' : 'Scheduled'))
              : 'Reserved',
            startedAt: null,
            completedAt: null
          }));
      }
      const sDate = deliveryType === 'schedule' ? (scheduledDate || dhakaToday) : dhakaToday;
      const sTime = deliveryType === 'schedule' ? (scheduledTime || '18:00') : dhakaNowTime;
      return [{
        sessionId: `${campaignId}_S1`,
        sessionNumber: 1,
        campaignId,
        restaurantId: String(restaurantId),
        slotId: null,
        audienceType: effectiveAudienceType,
        weekStart: getDhakaWeekStart(sDate),
        dateKey: sDate,
        time24: sTime,
        audienceLimit: isFree ? null : (Number(audienceLimitPerSession || 0) || null),
        acceptedCount: 0,
        failedCount: 0,
        skippedCount: 0,
        status: actionType === 'launch'
          ? (deliveryType === 'now' ? 'Processing' : (deliveryType === 'approval' ? 'Reserved' : 'Scheduled'))
          : 'Reserved',
        startedAt: null,
        completedAt: null
      }];
    })();

    const firstSession = sessions[0];
    const record = {
      id: campaignId,
      campaignType: 'notification',
      restaurantId: String(restaurantId),
      restaurantName,
      restaurantSlug: restaurantSlug || '',
      restaurantLogo: (typeof restaurantLogo === 'string' && !restaurantLogo.startsWith('data:')) ? restaurantLogo : '',
      restaurantCurrency: currency || '৳',
      campaignName: (campaignName || `${restaurantName} — Notification`).trim(),
      offerId: String(offerId || ''),
      offerSnapshot: offerSnapshot || null,
      audienceTarget: effectiveAudienceTarget,
      audienceType: effectiveAudienceType,
      estimatedRecipients: Number(estimatedRecipients || 0),
      packageId: isFree ? null : packageId,
      packageName: isFree ? 'Free Native' : (packageName || 'Notification Package'),
      packageVersion: isFree ? null : Number(packageVersion || 1),
      sendingSessionsLimit: sessionsLimit,
      audienceLimitPerSession: isFree ? null : Number(audienceLimitPerSession || 0),
      ratePerNotification: isFree ? 0 : effectiveRate,
      scheduledWeekStart: cleanWeekStart,
      selectedSlots: normalizedSlots,
      sessions,
      deliveryType,
      scheduledDate: firstSession?.dateKey || (deliveryType === 'schedule' ? scheduledDate : (deliveryType === 'now' ? dhakaToday : '')),
      scheduledTime: firstSession?.time24 || (deliveryType === 'schedule' ? scheduledTime : (deliveryType === 'now' ? dhakaNowTime : '')),
      timezone: DEFAULT_TIMEZONE,
      frequencyLimit: cleanFreqLimit,
      isUnlimitedDirectSend: allowUnlimited,
      countsTowardQuota: !allowUnlimited,
      notificationLanguage: notificationLanguage || 'en',
      content: content || buildDefaultNotificationContent(offerSnapshot, restaurantName, currency),
      billingType: effectiveBillingType,
      campaignFee: computedMaxBudget,
      maxBudget: computedMaxBudget,
      actualSpent: existing?.actualSpent ?? 0,
      unusedBudgetReturned: existing?.unusedBudgetReturned ?? 0,
      billingSettled: existing?.billingSettled ?? false,
      paymentStatus: effectivePaymentStatus,
      paymentMethod: effectivePaymentStatus === 'verified_paid' ? (paymentMethod || 'Manual') : '',
      transactionRef: cleanTxnRef,
      paymentNotes: paymentNotes || '',
      campaignSource: existing?.campaignSource || campaignSource || 'admin_direct',
      requestId: existing?.requestId || requestId || null,
      status: nextStatus,
      metrics: existing?.metrics || {
        targetRecipients: Number(estimatedRecipients || 0),
        sent: 0,
        delivered: null,
        opened: 0,
        offerViews: 0,
        clicks: 0,
        failed: 0,
        skipped: 0
      },
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    const nextCampaigns = existing
      ? (store.campaigns || []).map(c => (c.id === campaignId ? record : c))
      : [record, ...(store.campaigns || [])];

    const nextPayments = [...(store.payments || [])];
    const nextLedger = [...(store.adsBalanceLedger || [])];
    if (!isFree && effectivePaymentStatus === 'verified_paid') {
      const alreadyLogged = nextPayments.some(p => p.campaignId === campaignId && Number(p.amount) === computedMaxBudget);
      if (!alreadyLogged) {
        nextPayments.unshift({
          id: `NPAY-${Date.now()}`,
          campaignId,
          campaignType: 'notification',
          restaurantId: String(restaurantId),
          restaurantName,
          amount: computedMaxBudget,
          currency,
          method: record.paymentMethod || 'Manual',
          transactionRef: record.transactionRef || `N-REF-${campaignId}`,
          notes: record.paymentNotes || 'Notification Marketing payment verified by Super Admin',
          status: 'verified_paid',
          paidAt: nowIso
        });
        nextLedger.unshift({
          id: `led_${Date.now()}_res`,
          restaurantId: String(restaurantId),
          campaignId,
          type: 'debit_reserve',
          amountMinor: Math.round(computedMaxBudget * 100),
          amount: computedMaxBudget,
          currency,
          note: `Prepaid budget reserved for ${record.packageName} (${record.campaignName})`,
          createdAt: nowIso
        });
      }
    }

    const nextLogs = [
      {
        id: `nlog_${Date.now()}`,
        campaignId,
        action: existing
          ? `Updated (${nextStatus})`
          : `Created (${nextStatus})${allowUnlimited ? ' [Unlimited Direct Send]' : ''}`,
        actor: actorRole === 'super_admin' ? 'Super Admin' : 'System',
        createdAt: nowIso
      },
      ...(store.activityLogs || [])
    ];

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      slotReservations: nextReservations,
      payments: nextPayments,
      adsBalanceLedger: nextLedger,
      activityLogs: nextLogs
    });

    return record;
  });

  // If "Send Now", immediately trigger live delivery through the Existing Push Engine
  if (createdOrUpdated?.status === 'Sending') {
    const firstSessId = createdOrUpdated.sessions?.[0]?.sessionId || null;
    return await dispatchNotificationCampaign(createdOrUpdated.id, firstSessId);
  }

  return createdOrUpdated;
};

// 6. Dispatch Notification Campaign (or a specific Session) via Existing Push Engine + Unique Token Generation
export const dispatchNotificationCampaign = async (campaignId, targetSessionId = null) => {
  if (!campaignId) return null;

  // Step A: Pre-flight validation (outside queue to avoid holding lock across network queries)
  const preStore = await loadNotificationMarketingStore(true);
  const preCamp = (preStore.campaigns || []).find(c => c.id === campaignId);
  if (!preCamp) return null;
  if (['Paused', 'Cancelled', 'Completed'].includes(preCamp.status)) {
    return preCamp;
  }

  // Re-verify restaurant status and active published featured slider
  const [restoRowRes, liveSliders, audienceStats] = await Promise.all([
    supabase.from('restaurants').select('id, status, name, slug, logo, currency').eq('id', preCamp.restaurantId).maybeSingle(),
    getRestaurantFeaturedSliders(preCamp.restaurantId),
    fetchNotificationAudienceStats(preCamp.restaurantId)
  ]);

  const restoRow = restoRowRes?.data;
  const activeSlider = (liveSliders || []).find(s => String(s.id) === String(preCamp.offerId));

  // If restaurant suspended or slider deleted/unpublished, fail cleanly
  if (restoRow?.status === 'suspended' || !activeSlider) {
    return await enqueueStoreMutation(async () => {
      const store = await loadNotificationMarketingStore(true);
      const nowIso = new Date().toISOString();
      let updatedCamp = null;
      const nextCampaigns = (store.campaigns || []).map(c => {
        if (c.id !== campaignId) return c;
        const nextSessions = (c.sessions || []).map(s => (
          ['Scheduled', 'Reserved', 'Processing'].includes(s.status)
            ? { ...s, status: 'Failed', completedAt: nowIso }
            : s
        ));
        updatedCamp = {
          ...c,
          status: 'Failed',
          sessions: nextSessions,
          failureReason: restoRow?.status === 'suspended' ? 'Restaurant suspended' : 'Selected Featured Slider inactive or removed',
          updatedAt: nowIso
        };
        return updatedCamp;
      });
      const settledStore = applyCampaignSettlementInStore({
        ...store,
        campaigns: nextCampaigns,
        activityLogs: [
          {
            id: `nlog_${Date.now()}`,
            campaignId,
            action: 'Failed pre-send validation',
            actor: 'System Worker',
            createdAt: nowIso
          },
          ...(store.activityLogs || [])
        ]
      }, campaignId);
      const { _settledCamp, ...cleanStore } = settledStore;
      await saveNotificationMarketingStore(cleanStore);
      return _settledCamp || updatedCamp;
    });
  }

  // Step B: Atomically reserve eligible recipients, enforce Customer Protection + 24h Frequency Guard, & mint unique session tokens
  const reservation = await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const c = (store.campaigns || []).find(x => x.id === campaignId);
    if (!c || ['Paused', 'Cancelled', 'Completed'].includes(c.status)) {
      return { abort: true, campaign: c };
    }

    const sessionsList = Array.isArray(c.sessions) ? c.sessions : [];
    const { dateKey: dhakaToday, timeStr: dhakaNowTime, dateTimeKey } = getNowInDhaka();

    // Identify which session is being dispatched
    let activeSession = null;
    if (sessionsList.length > 0) {
      if (targetSessionId) {
        activeSession = sessionsList.find(s => s.sessionId === targetSessionId);
      } else {
        activeSession = sessionsList.find(s => s.status === 'Processing' || s.status === 'Reserved')
          || sessionsList.find(s => s.status === 'Scheduled' && `${s.dateKey}T${s.time24}` <= dateTimeKey)
          || sessionsList.find(s => s.status === 'Scheduled');
      }
      if (!activeSession || ['Completed', 'Skipped', 'Failed', 'Cancelled'].includes(activeSession.status)) {
        return { abort: true, campaign: c };
      }
    }

    // Paid campaign payment verification guard (never dispatch unpaid paid campaigns)
    const isPaidCamp = c.billingType === 'paid' || c.audienceType === 'paid';
    if (isPaidCamp && c.paymentStatus !== 'verified_paid') {
      return { abort: true, campaign: c };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const oneDayAgoMs = nowMs - 24 * 60 * 60 * 1000;

    const targetKey = c.audienceTarget || (isPaidCamp ? 'all' : 'native');
    const isGlobalCampaign = isPaidCamp || targetKey === 'all' || c.audienceType === 'paid';
    const ownFollowerSet = new Set((audienceStats.recipientsBySegment.native || []).map(String));
    const rawPoolIds = isGlobalCampaign
      ? (audienceStats.recipientsBySegment.all || []).filter(cid => !ownFollowerSet.has(String(cid)))
      : (audienceStats.recipientsBySegment[targetKey] || audienceStats.recipientsBySegment.native || []);

    // Dedup within THIS session (same customer CAN receive Session 1 & Session 2 independently!)
    const activeSessId = activeSession?.sessionId || `${campaignId}_S1`;
    const existingSessionTokens = Object.values(store.trackingTokens || {}).filter(
      t => t.campaignId === campaignId && (!t.sessionId || t.sessionId === activeSessId)
    );
    const alreadySentInSession = new Set(existingSessionTokens.map(t => String(t.recipientId)));

    const recipientHistory = { ...(store.recipientHistory || {}) };
    const customerDailyCounts = { ...(store.customerDailyCounts || {}) };
    const todayCounts = {
      byCustomer: { ...(customerDailyCounts[dhakaToday]?.byCustomer || {}) },
      byRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.byRestaurantCustomer || {}) },
      paidByRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.paidByRestaurantCustomer || {}) },
      nativeByRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.nativeByRestaurantCustomer || {}) }
    };

    const settings = { ...createDefaultNotificationSettings(), ...(store.settings || {}) };
    const perRestoPaidLimit = Math.max(0, Number(settings.dailyLimitPerRestaurantPerCustomer ?? 2));
    const nativeIntervalMins = Math.max(0, Number(settings.nativeDeliveryIntervalMinutes ?? 30));
    const nativeIntervalMs = nativeIntervalMins * 60 * 1000;
    const bypassProtection = Boolean(c.isUnlimitedDirectSend);

    const customerLastNativeSentAt = { ...(store.customerLastNativeSentAt || {}) };
    const nativeDeliveryQueue = [...(store.nativeDeliveryQueue || [])];

    // Pre-build localized payload content so queued native deliveries are self-contained
    const chosenLang = c.notificationLanguage || 'en';
    const fallbackContent = buildDefaultNotificationContent(activeSlider, c.restaurantName, c.restaurantCurrency);
    const chosenContent = c.content?.[chosenLang] || c.content?.en || fallbackContent.en;
    const enContent = c.content?.en || chosenContent || fallbackContent.en;
    const bnContent = c.content?.bn || chosenContent || fallbackContent.bn;
    const campSlug = c.restaurantSlug || restoRow?.slug || '3d-dine';
    const campIcon = c.restaurantLogo || restoRow?.logo || '/monkey_bhai_logo.png';
    const campLangContent = {
      ...(c.content || {}),
      en: chosenLang === 'en' ? chosenContent : enContent,
      bn: chosenLang === 'bn' ? chosenContent : bnContent,
      [chosenLang]: chosenContent
    };

    // Prioritize less-recently-notified Paid recipients for Platform-wide campaigns
    const sortedPool = isGlobalCampaign
      ? [...rawPoolIds].sort((a, b) => {
          const aRecent = (recipientHistory[a] || []).filter(ts => Number(ts) >= oneDayAgoMs).length;
          const bRecent = (recipientHistory[b] || []).filter(ts => Number(ts) >= oneDayAgoMs).length;
          return aRecent - bRecent;
        })
      : rawPoolIds;

    const sessionCap = activeSession?.audienceLimit || c.audienceLimitPerSession || null;
    const trackingTokens = { ...(store.trackingTokens || {}) };
    const eligibleIds = [];
    const recipientTokenMap = {};
    let skippedCount = 0;
    let queuedCount = 0;

    for (const cid of sortedPool) {
      if (sessionCap && eligibleIds.length >= sessionCap) {
        break;
      }
      if (alreadySentInSession.has(cid)) {
        skippedCount++;
        continue;
      }
      const recentSends = (recipientHistory[cid] || []).filter(ts => Number(ts) >= oneDayAgoMs);

      if (!bypassProtection && isPaidCamp) {
        const rcKey = `${String(c.restaurantId)}_${cid}`;
        const paidSentByRestoToday = Number(todayCounts.paidByRestaurantCustomer[rcKey] || 0);
        if (perRestoPaidLimit > 0 && paidSentByRestoToday >= perRestoPaidLimit) {
          skippedCount++;
          continue;
        }
      }

      const token = generateTrackingToken();
      trackingTokens[token] = {
        token,
        campaignId,
        sessionId: activeSessId,
        recipientId: cid,
        restaurantId: String(c.restaurantId),
        sliderId: String(activeSlider.id),
        foodId: String(activeSlider.foodId || ''),
        dayKey: dhakaToday,
        sentAt: nowIso,
        clicked: false,
        landed: false,
        opened: false,
        viewed: false,
        clickedAt: null,
        landedAt: null
      };

      const rcKey = `${String(c.restaurantId)}_${cid}`;
      if (isPaidCamp) {
        eligibleIds.push(cid);
        recipientTokenMap[cid] = token;
        recipientHistory[cid] = [...recentSends, nowMs];
        todayCounts.paidByRestaurantCustomer[rcKey] = Number(todayCounts.paidByRestaurantCustomer[rcKey] || 0) + 1;
        todayCounts.byRestaurantCustomer[rcKey] = Number(todayCounts.byRestaurantCustomer[rcKey] || 0) + 1;
        todayCounts.byCustomer[cid] = Number(todayCounts.byCustomer[cid] || 0) + 1;
      } else if (bypassProtection) {
        // Super Admin Unlimited + Send Now bypasses Smart Native Queue & Interval
        eligibleIds.push(cid);
        recipientTokenMap[cid] = token;
        todayCounts.nativeByRestaurantCustomer[rcKey] = Number(todayCounts.nativeByRestaurantCustomer[rcKey] || 0) + 1;
        customerLastNativeSentAt[cid] = nowMs;
      } else {
        // Smart Native Notification Queue (Per-Customer FIFO Interval)
        const cidStr = String(cid);
        const lastNativeMs = Number(customerLastNativeSentAt[cidStr] || 0);
        let latestQueuedMs = 0;
        nativeDeliveryQueue.forEach(q => {
          if (q && q.customerId === cidStr && q.status === 'Queued') {
            const qMs = Number(q.scheduledForMs || 0);
            if (qMs > latestQueuedMs) latestQueuedMs = qMs;
          }
        });
        const earliestAllowedMs = Math.max(
          lastNativeMs > 0 ? lastNativeMs + nativeIntervalMs : 0,
          latestQueuedMs > 0 ? latestQueuedMs + nativeIntervalMs : 0
        );
        const itemUrl = `/${campSlug}?openSlide=${encodeURIComponent(activeSlider.id)}${activeSlider.foodId ? `&foodId=${encodeURIComponent(activeSlider.foodId)}` : ''}&notif_cid=${encodeURIComponent(campaignId)}&notif_token=${encodeURIComponent(token)}`;

        if (nativeIntervalMs > 0 && nowMs < earliestAllowedMs) {
          nativeDeliveryQueue.push({
            id: `nq_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
            campaignId,
            campaignName: c.campaignName || '',
            sessionId: activeSessId,
            restaurantId: String(c.restaurantId),
            restaurantName: c.restaurantName,
            restaurantSlug: campSlug,
            restaurantLogo: campIcon,
            customerId: cidStr,
            token,
            sliderId: String(activeSlider.id),
            foodId: String(activeSlider.foodId || ''),
            title: chosenContent.title || enContent.title,
            body: chosenContent.message || enContent.message,
            icon: campIcon,
            image: activeSlider.image || null,
            url: itemUrl,
            languageContent: campLangContent,
            status: 'Queued',
            scheduledForMs: earliestAllowedMs,
            scheduledForIso: new Date(earliestAllowedMs).toISOString(),
            createdAt: nowIso,
            sentAt: null
          });
          queuedCount++;
        } else {
          eligibleIds.push(cid);
          recipientTokenMap[cid] = token;
          todayCounts.nativeByRestaurantCustomer[rcKey] = Number(todayCounts.nativeByRestaurantCustomer[rcKey] || 0) + 1;
          customerLastNativeSentAt[cidStr] = nowMs;
          nativeDeliveryQueue.push({
            id: `nq_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
            campaignId,
            campaignName: c.campaignName || '',
            sessionId: activeSessId,
            restaurantId: String(c.restaurantId),
            restaurantName: c.restaurantName,
            restaurantSlug: campSlug,
            restaurantLogo: campIcon,
            customerId: cidStr,
            token,
            sliderId: String(activeSlider.id),
            foodId: String(activeSlider.foodId || ''),
            title: chosenContent.title || enContent.title,
            body: chosenContent.message || enContent.message,
            icon: campIcon,
            image: activeSlider.image || null,
            url: itemUrl,
            languageContent: campLangContent,
            status: 'Sent',
            scheduledForMs: nowMs,
            scheduledForIso: nowIso,
            createdAt: nowIso,
            sentAt: nowIso
          });
        }
      }
    }

    customerDailyCounts[dhakaToday] = todayCounts;

    const sentCount = eligibleIds.length;
    const primaryToken = eligibleIds.length > 0 ? recipientTokenMap[eligibleIds[0]] : generateTrackingToken();

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const prevBucket = campDaily[dhakaToday] || { sent: 0, delivered: 0, opened: 0, offerViews: 0, clicks: 0, failed: 0 };
    campDaily[dhakaToday] = {
      ...prevBucket,
      sent: Number(prevBucket.sent || 0) + sentCount
    };
    dailyStats[campaignId] = campDaily;

    const prevMetrics = c.metrics || {};
    const noEligibleRecipients = sentCount === 0 && skippedCount === 0 && queuedCount === 0;
    const nextMetrics = {
      ...prevMetrics,
      targetRecipients: rawPoolIds.length || Number(prevMetrics.targetRecipients || 0),
      sent: Number(prevMetrics.sent || 0) + sentCount,
      queued: Number(prevMetrics.queued || 0) + queuedCount,
      delivered: prevMetrics.delivered ?? null,
      failed: Number(prevMetrics.failed || 0) + (noEligibleRecipients && sessionsList.length <= 1 ? Math.max(1, Number(prevMetrics.targetRecipients || 0)) : 0),
      skipped: Number(prevMetrics.skipped || 0) + skippedCount
    };

    const nextSessions = sessionsList.length > 0
      ? sessionsList.map(s => {
          if (s.sessionId !== activeSessId) return s;
          return {
            ...s,
            acceptedCount: Number(s.acceptedCount || 0) + sentCount,
            queuedCount: Number(s.queuedCount || 0) + queuedCount,
            skippedCount: Number(s.skippedCount || 0) + skippedCount,
            failedCount: Number(s.failedCount || 0),
            status: queuedCount > 0 ? 'Queued' : (sentCount === 0 ? 'Skipped' : 'Completed'),
            startedAt: s.startedAt || nowIso,
            completedAt: queuedCount > 0 ? null : nowIso
          };
        })
      : [];

    // Update matching slot reservation to Completed
    const nextSlotReservations = (store.slotReservations || []).map(sr => {
      if (activeSession?.slotId && sr.slotId === activeSession.slotId && sr.campaignId === campaignId && ['Booked', 'Processing', 'Reserved'].includes(sr.status)) {
        return { ...sr, sessionId: activeSessId, status: 'Completed', updatedAt: nowIso };
      }
      return sr;
    });

    const nextCampaigns = (store.campaigns || []).map(item => {
      if (item.id !== campaignId) return item;
      return {
        ...item,
        sessions: nextSessions.length > 0 ? nextSessions : item.sessions,
        status: nextSessions.length > 0 ? item.status : (queuedCount > 0 ? 'Running' : (noEligibleRecipients ? 'Failed' : 'Completed')),
        scheduledDate: item.scheduledDate || dhakaToday,
        scheduledTime: item.scheduledTime || dhakaNowTime,
        sentAt: nowIso,
        updatedAt: nowIso,
        metrics: nextMetrics
      };
    });

    const settledStore = applyCampaignSettlementInStore({
      ...store,
      campaigns: nextCampaigns,
      trackingTokens,
      recipientHistory,
      customerDailyCounts,
      customerLastNativeSentAt,
      nativeDeliveryQueue,
      slotReservations: nextSlotReservations,
      dailyStats,
      activityLogs: [
        {
          id: `nlog_${Date.now()}`,
          campaignId,
          action: `Dispatched ${activeSessId} (${sentCount} sent${queuedCount > 0 ? `, ${queuedCount} queued @ ${nativeIntervalMins}m interval` : ''}, ${skippedCount} skipped)${bypassProtection ? ' [Unlimited Mode]' : ''}`,
          actor: bypassProtection ? 'Super Admin (Direct)' : 'Push Worker',
          createdAt: nowIso
        },
        ...(store.activityLogs || [])
      ]
    }, campaignId);

    const { _settledCamp, ...cleanStore } = settledStore;
    await saveNotificationMarketingStore(cleanStore);
    if (queuedCount > 0) {
      scheduleNextNativeQueueTimer(cleanStore.nativeDeliveryQueue);
    }

    return {
      abort: false,
      campaign: _settledCamp,
      eligibleIds,
      recipientTokenMap,
      primaryToken,
      isGlobalCampaign,
      targetRestaurantIds: isGlobalCampaign ? (audienceStats.allRestaurantIds || []) : [String(c.restaurantId)]
    };
  });

  if (reservation?.abort || !reservation?.campaign) {
    return reservation?.campaign || null;
  }

  // Step C: Trigger the existing PhoneMenu Push Notification Engine if at least 1 recipient is eligible
  const camp = reservation.campaign;
  if (reservation.eligibleIds.length > 0) {
    const chosenLang = camp.notificationLanguage || 'en';
    const fallbackContent = buildDefaultNotificationContent(activeSlider, camp.restaurantName, camp.restaurantCurrency);
    const chosenContent = camp.content?.[chosenLang] || camp.content?.en || fallbackContent.en;
    const enContent = camp.content?.en || chosenContent || fallbackContent.en;
    const bnContent = camp.content?.bn || chosenContent || fallbackContent.bn;
    const slug = camp.restaurantSlug || restoRow?.slug || '3d-dine';
    const targetUrl = `/${slug}?openSlide=${encodeURIComponent(activeSlider.id)}${activeSlider.foodId ? `&foodId=${encodeURIComponent(activeSlider.foodId)}` : ''}&notif_cid=${encodeURIComponent(camp.id)}&notif_token=${encodeURIComponent(reservation.primaryToken)}`;

    await broadcastRestaurantNotification(camp.restaurantId, {
      campaignId: camp.id,
      notifToken: reservation.primaryToken,
      trackingTokens: reservation.recipientTokenMap,
      targetAudienceIds: reservation.eligibleIds,
      audienceTarget: camp.audienceTarget || 'native',
      isGlobalCampaign: Boolean(reservation.isGlobalCampaign),
      targetRestaurantIds: reservation.targetRestaurantIds,
      languageContent: {
        ...(camp.content || {}),
        en: chosenLang === 'en' ? chosenContent : enContent,
        bn: chosenLang === 'bn' ? chosenContent : bnContent,
        [chosenLang]: chosenContent
      },
      sliderId: activeSlider.id,
      foodId: activeSlider.foodId || '',
      title: chosenContent.title || enContent.title,
      body: chosenContent.message || enContent.message,
      icon: camp.restaurantLogo || restoRow?.logo || '/monkey_bhai_logo.png',
      image: activeSlider.image || null,
      url: targetUrl,
      recipientsCount: reservation.eligibleIds.length
    });
  }

  return camp;
};

// 7. Pause / Resume / Approve & Send / Cancel Campaign
export const updateNotificationCampaignStatus = async (campaignId, nextAction) => {
  if (nextAction === 'Approve & Send') {
    await enqueueStoreMutation(async () => {
      const store = await loadNotificationMarketingStore(true);
      const nextCampaigns = (store.campaigns || []).map(c => (
        c.id === campaignId ? { ...c, status: 'Sending', updatedAt: new Date().toISOString() } : c
      ));
      await saveNotificationMarketingStore({ ...store, campaigns: nextCampaigns });
    });
    return await dispatchNotificationCampaign(campaignId);
  }

  return await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    let updatedTarget = null;

    let nextSlotReservations = [...(store.slotReservations || [])];
    let nextNativeQueue = [...(store.nativeDeliveryQueue || [])];
    const nextCampaigns = (store.campaigns || []).map(c => {
      if (c.id !== campaignId) return c;
      let nextStatus = c.status;
      let nextSessions = c.sessions;
      if (nextAction === 'Pause') nextStatus = 'Paused';
      else if (nextAction === 'Cancel') {
        nextStatus = 'Cancelled';
        if (Array.isArray(c.sessions)) {
          nextSessions = c.sessions.map(s => (
            ['Scheduled', 'Reserved', 'Queued'].includes(s.status) ? { ...s, status: 'Cancelled', completedAt: nowIso } : s
          ));
        }
        nextSlotReservations = nextSlotReservations.map(sr => (
          sr.campaignId === campaignId && ['Reserved', 'Booked'].includes(sr.status)
            ? { ...sr, status: 'Released', updatedAt: nowIso }
            : sr
        ));
        nextNativeQueue = nextNativeQueue.map(q => (
          q.campaignId === campaignId && q.status === 'Queued'
            ? { ...q, status: 'Cancelled', updatedAt: nowIso }
            : q
        ));
      } else if (nextAction === 'Resume') {
        const hasPendingQueue = nextNativeQueue.some(q => q.campaignId === campaignId && q.status === 'Queued');
        const hasPendingSess = Array.isArray(c.sessions) && c.sessions.some(s => s.status === 'Scheduled' || s.status === 'Queued');
        nextStatus = hasPendingQueue ? 'Running' : ((c.deliveryType === 'schedule' || hasPendingSess) ? 'Scheduled' : 'Sending');
      }
      updatedTarget = { ...c, status: nextStatus, sessions: nextSessions, updatedAt: nowIso };
      return updatedTarget;
    });

    let finalStore = {
      ...store,
      campaigns: nextCampaigns,
      slotReservations: nextSlotReservations,
      nativeDeliveryQueue: nextNativeQueue,
      activityLogs: [
        {
          id: `nlog_${Date.now()}`,
          campaignId,
          action: `Status changed to ${updatedTarget?.status || nextAction}`,
          actor: 'Super Admin',
          createdAt: nowIso
        },
        ...(store.activityLogs || [])
      ]
    };

    if (nextAction === 'Cancel') {
      const settled = applyCampaignSettlementInStore(finalStore, campaignId);
      const { _settledCamp, ...clean } = settled;
      finalStore = clean;
      if (_settledCamp) updatedTarget = _settledCamp;
    }

    await saveNotificationMarketingStore(finalStore);
    return updatedTarget;
  });
};

// Resolve which token record in store.trackingTokens represents this customer/device for this campaign/session.
const resolveActorTrackingToken = (store, { token, campaignId, restaurantId, sliderId = '', customerId = '', visitorId = '', eventType = 'land' }) => {
  const tokensMap = store.trackingTokens || {};
  const baseToken = tokensMap[token];
  const camp = (store.campaigns || []).find(x => x.id === campaignId);
  if (!baseToken || !camp) return { status: 'invalid' };
  if (String(baseToken.campaignId) !== String(campaignId) || String(baseToken.restaurantId) !== String(restaurantId)) {
    return { status: 'invalid' };
  }
  if (sliderId && baseToken.sliderId && String(baseToken.sliderId) !== String(sliderId) && String(baseToken.foodId) !== String(sliderId)) {
    return { status: 'invalid' };
  }

  const primaryActor = String(customerId || visitorId || '').trim();
  const actorCandidates = [customerId, visitorId].map(v => String(v || '').trim()).filter(Boolean);
  const flagKey = eventType === 'click' ? 'clicked' : 'landed';
  const actorField = eventType === 'click' ? 'clickedBy' : 'landedBy';
  const targetSessionId = baseToken.sessionId || '';

  // 1. Check if any token in this campaign (and same session, if multi-session) already recorded this actor
  if (actorCandidates.length > 0) {
    for (const [k, tok] of Object.entries(tokensMap)) {
      if (!tok || tok.campaignId !== campaignId) continue;
      if (targetSessionId && tok.sessionId && tok.sessionId !== targetSessionId) continue;
      const recordedBy = tok[actorField] ? String(tok[actorField]) : '';
      if (recordedBy && actorCandidates.includes(recordedBy) && tok[flagKey]) {
        return { status: 'duplicate' };
      }
      if (tok.recipientId && actorCandidates.includes(String(tok.recipientId))) {
        if (!tok[flagKey]) {
          return { status: 'ok', tokenKey: k, tokenRecord: tok, actorId: primaryActor };
        }
        if (!recordedBy || actorCandidates.includes(recordedBy)) {
          return { status: 'duplicate' };
        }
      }
    }
  }

  // 2. If baseToken hasn't fired this event yet, use baseToken
  if (!baseToken[flagKey]) {
    return { status: 'ok', tokenKey: token, tokenRecord: baseToken, actorId: primaryActor };
  }

  // 3. Shared URL fallback: allocate a per-actor scoped token
  if (actorCandidates.length > 0) {
    const cleanActor = primaryActor.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const virtualKey = `${token}_${cleanActor}`;
    const existingVirtual = tokensMap[virtualKey];
    if (existingVirtual) {
      if (existingVirtual[flagKey]) return { status: 'duplicate' };
      return { status: 'ok', tokenKey: virtualKey, tokenRecord: existingVirtual, actorId: primaryActor };
    }
    return {
      status: 'ok',
      tokenKey: virtualKey,
      tokenRecord: {
        ...baseToken,
        token: virtualKey,
        parentToken: token,
        recipientId: primaryActor,
        clicked: false,
        landed: false,
        opened: false,
        viewed: false,
        clickedAt: null,
        landedAt: null,
        clickDay: null,
        landingDay: null,
        clickedBy: '',
        landedBy: ''
      },
      actorId: primaryActor
    };
  }

  return { status: 'duplicate' };
};

// 8. Unique Token Tracking: Click Event (Step 08)
export const trackNotificationClick = async ({ token, campaignId, restaurantId, sliderId = '', customerId = '', visitorId = '' }) => {
  if (!token || !campaignId || !restaurantId) return { status: 'invalid' };
  return await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const resolved = resolveActorTrackingToken(store, {
      token, campaignId, restaurantId, sliderId, customerId, visitorId, eventType: 'click'
    });
    if (resolved.status !== 'ok') return { status: resolved.status };

    const { tokenKey, tokenRecord: t, actorId } = resolved;
    const nowIso = new Date().toISOString();
    const { dateKey: dhakaToday } = getNowInDhaka();

    const nextTokens = {
      ...(store.trackingTokens || {}),
      [tokenKey]: {
        ...t,
        clicked: true,
        clickedAt: nowIso,
        clickDay: dhakaToday,
        clickedBy: actorId || t.clickedBy || t.recipientId || ''
      }
    };

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const prevB = campDaily[dhakaToday] || { sent: 0, delivered: 0, opened: 0, offerViews: 0, clicks: 0, failed: 0 };
    campDaily[dhakaToday] = { ...prevB, clicks: Number(prevB.clicks || 0) + 1 };
    dailyStats[campaignId] = campDaily;

    const nextCampaigns = (store.campaigns || []).map(item => {
      if (item.id !== campaignId) return item;
      const m = item.metrics || {};
      return {
        ...item,
        metrics: { ...m, clicks: Number(m.clicks || 0) + 1 }
      };
    });

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      trackingTokens: nextTokens,
      dailyStats
    });
    return { status: 'counted' };
  });
};

// 9. Unique Token Tracking: Customer Lands on Digital Menu & Offer Modal Opens Successfully (+1 Opened & +1 Offer View)
export const trackNotificationOfferLanding = async ({ token, campaignId, restaurantId, sliderId = '', customerId = '', visitorId = '', modalLoaded = true }) => {
  if (!token || !campaignId || !restaurantId || !modalLoaded) return { status: 'not_loaded' };
  return await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const resolved = resolveActorTrackingToken(store, {
      token, campaignId, restaurantId, sliderId, customerId, visitorId, eventType: 'land'
    });
    if (resolved.status !== 'ok') return { status: resolved.status };

    const { tokenKey, tokenRecord: t, actorId } = resolved;
    const nowIso = new Date().toISOString();
    const { dateKey: dhakaToday } = getNowInDhaka();
    const shouldCountClick = !t.clicked;

    const nextTokens = {
      ...(store.trackingTokens || {}),
      [tokenKey]: {
        ...t,
        clicked: true,
        clickedAt: t.clickedAt || nowIso,
        clickDay: t.clickDay || dhakaToday,
        clickedBy: t.clickedBy || actorId || t.recipientId || '',
        landed: true,
        opened: true,
        viewed: true,
        landedAt: nowIso,
        landingDay: dhakaToday,
        landedBy: actorId || t.recipientId || ''
      }
    };

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const prevB = campDaily[dhakaToday] || { sent: 0, delivered: 0, opened: 0, offerViews: 0, clicks: 0, failed: 0 };
    campDaily[dhakaToday] = {
      ...prevB,
      opened: Number(prevB.opened || 0) + 1,
      offerViews: Number(prevB.offerViews || 0) + 1,
      clicks: Number(prevB.clicks || 0) + (shouldCountClick ? 1 : 0)
    };
    dailyStats[campaignId] = campDaily;

    const nextCampaigns = (store.campaigns || []).map(item => {
      if (item.id !== campaignId) return item;
      const m = item.metrics || {};
      return {
        ...item,
        metrics: {
          ...m,
          opened: Number(m.opened || 0) + 1,
          offerViews: Number(m.offerViews || 0) + 1,
          clicks: Number(m.clicks || 0) + (shouldCountClick ? 1 : 0)
        }
      };
    });

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      trackingTokens: nextTokens,
      dailyStats
    });
    return { status: 'counted' };
  });
};

// Verify payment for an existing Paid Notification Campaign (with duplicate transactionRef check)
export const verifyNotificationCampaignPayment = async ({
  campaignId,
  paymentMethod = 'bKash',
  transactionRef = '',
  paymentNotes = ''
}) => {
  const cleanTxn = String(transactionRef || '').trim();
  return enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const camp = (store.campaigns || []).find(c => c.id === campaignId);
    if (!camp) throw new Error('Campaign not found.');
    if (camp.billingType === 'free' || camp.audienceType === 'native') {
      throw new Error('Free campaigns do not require payment.');
    }
    if (cleanTxn) {
      const dup = (store.payments || []).find(
        p => p.transactionRef && p.transactionRef.toLowerCase() === cleanTxn.toLowerCase() && p.campaignId !== campaignId
      );
      if (dup) {
        throw new Error(`Transaction reference "${cleanTxn}" was already used on campaign ${dup.campaignId}.`);
      }
    }
    const nowIso = new Date().toISOString();
    const amount = Number(camp.maxBudget ?? camp.campaignFee ?? 0);
    const nextCampaigns = (store.campaigns || []).map(c => (
      c.id === campaignId
        ? {
            ...c,
            paymentStatus: 'verified_paid',
            paymentMethod,
            transactionRef: cleanTxn || c.transactionRef || `N-REF-${campaignId}`,
            paymentNotes: paymentNotes || c.paymentNotes || '',
            updatedAt: nowIso
          }
        : c
    ));
    const nextPayments = [...(store.payments || [])];
    if (!nextPayments.some(p => p.campaignId === campaignId)) {
      nextPayments.unshift({
        id: `NPAY-${Date.now()}`,
        campaignId,
        campaignType: 'notification',
        restaurantId: String(camp.restaurantId),
        restaurantName: camp.restaurantName,
        amount,
        currency: camp.restaurantCurrency || '৳',
        method: paymentMethod,
        transactionRef: cleanTxn || `N-REF-${campaignId}`,
        notes: paymentNotes || 'Verified by Super Admin',
        status: 'verified_paid',
        paidAt: nowIso
      });
    }
    const nextLedger = [
      {
        id: `led_${Date.now()}_res`,
        restaurantId: String(camp.restaurantId),
        campaignId,
        type: 'debit_reserve',
        amountMinor: Math.round(amount * 100),
        amount,
        currency: camp.restaurantCurrency || '৳',
        note: `Prepaid budget verified & reserved for ${camp.campaignName}`,
        createdAt: nowIso
      },
      ...(store.adsBalanceLedger || [])
    ];
    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      payments: nextPayments,
      adsBalanceLedger: nextLedger,
      activityLogs: [
        {
          id: `nlog_${Date.now()}`,
          campaignId,
          action: `Payment verified (${camp.restaurantCurrency || '৳'}${amount})`,
          actor: 'Super Admin',
          createdAt: nowIso
        },
        ...(store.activityLogs || [])
      ]
    });
    return nextCampaigns.find(c => c.id === campaignId);
  });
};

// 10. Smart Native Notification Queue Timer & FIFO Worker
const scheduleNextNativeQueueTimer = (queue = []) => {
  if (typeof window === 'undefined') return;
  if (nativeQueueTimerId) {
    clearTimeout(nativeQueueTimerId);
    nativeQueueTimerId = null;
  }
  const queued = (queue || []).filter(q => q && q.status === 'Queued' && Number(q.scheduledForMs || 0) > 0);
  if (queued.length === 0) return;
  const earliestMs = Math.min(...queued.map(q => Number(q.scheduledForMs)));
  const delayMs = Math.max(500, Math.min(earliestMs - Date.now() + 250, 2147483647));
  nativeQueueTimerId = setTimeout(() => {
    nativeQueueTimerId = null;
    processDueNativeNotificationQueue();
  }, delayMs);
};

export const processDueNativeNotificationQueue = async () => {
  if (nativeQueueRunning) return [];
  nativeQueueRunning = true;
  const dispatchedItems = [];

  try {
    const mutationRes = await enqueueStoreMutation(async () => {
      const store = await loadNotificationMarketingStore(true);
      const rawQueue = Array.isArray(store.nativeDeliveryQueue) ? [...store.nativeDeliveryQueue] : [];
      const hasQueued = rawQueue.some(q => q && q.status === 'Queued');
      if (!hasQueued) {
        return { changed: false, dispatched: [], nextQueue: rawQueue };
      }

      const settings = { ...createDefaultNotificationSettings(), ...(store.settings || {}) };
      const intervalMs = Math.max(0, Number(settings.nativeDeliveryIntervalMinutes ?? 30)) * 60 * 1000;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const { dateKey: dhakaToday } = getNowInDhaka();

      const campById = new Map((store.campaigns || []).map(c => [c.id, c]));
      const customerLastNativeSentAt = { ...(store.customerLastNativeSentAt || {}) };
      const customerDailyCounts = { ...(store.customerDailyCounts || {}) };
      const todayCounts = {
        byCustomer: { ...(customerDailyCounts[dhakaToday]?.byCustomer || {}) },
        byRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.byRestaurantCustomer || {}) },
        paidByRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.paidByRestaurantCustomer || {}) },
        nativeByRestaurantCustomer: { ...(customerDailyCounts[dhakaToday]?.nativeByRestaurantCustomer || {}) }
      };
      const dailyStats = { ...(store.dailyStats || {}) };
      const trackingTokens = { ...(store.trackingTokens || {}) };

      // Process FIFO strictly by scheduledForMs, then createdAt
      const indexed = rawQueue
        .map((q, idx) => ({ q, idx }))
        .filter(x => x.q && x.q.status === 'Queued')
        .sort((a, b) => (Number(a.q.scheduledForMs || 0) - Number(b.q.scheduledForMs || 0)) || ((Date.parse(a.q.createdAt || '') || 0) - (Date.parse(b.q.createdAt || '') || 0)));

      const sentDeltaByCampaign = {};
      const sentDeltaBySession = {};
      let changed = false;

      for (const { q, idx } of indexed) {
        if (nowMs < Number(q.scheduledForMs || 0)) continue;

        const parentCamp = campById.get(q.campaignId);
        if (!parentCamp || parentCamp.status === 'Cancelled') {
          rawQueue[idx] = { ...q, status: 'Cancelled', updatedAt: nowIso };
          changed = true;
          continue;
        }
        if (parentCamp.status === 'Paused') continue;

        // Enforce per-customer spacing even if worker woke up late
        const cid = String(q.customerId);
        const lastMs = Number(customerLastNativeSentAt[cid] || 0);
        if (intervalMs > 0 && lastMs > 0 && nowMs < lastMs + intervalMs) {
          const postponedMs = lastMs + intervalMs;
          rawQueue[idx] = {
            ...q,
            scheduledForMs: postponedMs,
            scheduledForIso: new Date(postponedMs).toISOString()
          };
          changed = true;
          continue;
        }

        // Dispatch this queued item now!
        rawQueue[idx] = {
          ...q,
          status: 'Sent',
          sentAt: nowIso
        };
        changed = true;
        customerLastNativeSentAt[cid] = nowMs;
        const rcKey = `${String(q.restaurantId)}_${cid}`;
        todayCounts.nativeByRestaurantCustomer[rcKey] = Number(todayCounts.nativeByRestaurantCustomer[rcKey] || 0) + 1;

        if (q.token && trackingTokens[q.token]) {
          trackingTokens[q.token] = { ...trackingTokens[q.token], sentAt: nowIso, dayKey: dhakaToday };
        }

        const cDaily = { ...(dailyStats[q.campaignId] || {}) };
        const prevB = cDaily[dhakaToday] || { sent: 0, delivered: 0, opened: 0, offerViews: 0, clicks: 0, failed: 0 };
        cDaily[dhakaToday] = { ...prevB, sent: Number(prevB.sent || 0) + 1 };
        dailyStats[q.campaignId] = cDaily;

        sentDeltaByCampaign[q.campaignId] = (sentDeltaByCampaign[q.campaignId] || 0) + 1;
        if (q.sessionId) {
          const sk = `${q.campaignId}::${q.sessionId}`;
          sentDeltaBySession[sk] = (sentDeltaBySession[sk] || 0) + 1;
        }
        dispatchedItems.push(rawQueue[idx]);
      }

      if (!changed) {
        return { changed: false, dispatched: [], nextQueue: rawQueue };
      }

      customerDailyCounts[dhakaToday] = todayCounts;
      const touchedCampaignIds = new Set(Object.keys(sentDeltaByCampaign));
      const remainingQueuedByCampaign = new Set(
        rawQueue.filter(q => q && q.status === 'Queued').map(q => q.campaignId)
      );
      const remainingQueuedBySession = new Set(
        rawQueue.filter(q => q && q.status === 'Queued' && q.sessionId).map(q => `${q.campaignId}::${q.sessionId}`)
      );

      let nextCampaigns = (store.campaigns || []).map(c => {
        const delta = sentDeltaByCampaign[c.id] || 0;
        const hasRemCamp = remainingQueuedByCampaign.has(c.id);
        const sessions = Array.isArray(c.sessions) ? c.sessions : [];
        const hasQueuedSession = sessions.some(s => s.status === 'Queued');
        if (delta === 0 && !hasQueuedSession) return c;

        touchedCampaignIds.add(c.id);
        const nextSessions = sessions.map(s => {
          const sk = `${c.id}::${s.sessionId}`;
          const sDelta = sentDeltaBySession[sk] || 0;
          const stillQueued = remainingQueuedBySession.has(sk);
          if (sDelta === 0 && (s.status !== 'Queued' || stillQueued)) return s;
          return {
            ...s,
            acceptedCount: Number(s.acceptedCount || 0) + sDelta,
            queuedCount: Math.max(0, Number(s.queuedCount || 0) - sDelta),
            status: stillQueued ? 'Queued' : (Number(s.acceptedCount || 0) + sDelta > 0 ? 'Completed' : 'Skipped'),
            completedAt: stillQueued ? null : nowIso
          };
        });

        const prevM = c.metrics || {};
        return {
          ...c,
          sessions: nextSessions,
          metrics: {
            ...prevM,
            sent: Number(prevM.sent || 0) + delta,
            queued: Math.max(0, Number(prevM.queued || 0) - delta)
          },
          status: hasRemCamp ? (c.status === 'Paused' ? 'Paused' : 'Running') : c.status,
          updatedAt: nowIso
        };
      });

      let workingStore = {
        ...store,
        campaigns: nextCampaigns,
        nativeDeliveryQueue: rawQueue,
        customerLastNativeSentAt,
        customerDailyCounts,
        dailyStats,
        trackingTokens,
        activityLogs: dispatchedItems.length > 0
          ? [
              {
                id: `nlog_${Date.now()}`,
                campaignId: dispatchedItems[0].campaignId,
                action: `Native Queue delivered ${dispatchedItems.length} queued notification${dispatchedItems.length === 1 ? '' : 's'}`,
                actor: 'Native Queue Worker',
                createdAt: nowIso
              },
              ...(store.activityLogs || [])
            ]
          : (store.activityLogs || [])
      };

      touchedCampaignIds.forEach(cid => {
        const { _settledCamp, ...rest } = applyCampaignSettlementInStore(workingStore, cid);
        workingStore = rest;
      });

      await saveNotificationMarketingStore(workingStore);
      return { changed: true, dispatched: dispatchedItems, nextQueue: workingStore.nativeDeliveryQueue };
    });

    scheduleNextNativeQueueTimer(mutationRes?.nextQueue || []);

    if (mutationRes?.dispatched?.length > 0) {
      await Promise.all(
        mutationRes.dispatched.map(item =>
          broadcastRestaurantNotification(item.restaurantId, {
            campaignId: item.campaignId,
            notifToken: item.token,
            trackingTokens: { [item.customerId]: item.token },
            targetAudienceIds: [item.customerId],
            audienceTarget: 'native',
            isGlobalCampaign: false,
            targetRestaurantIds: [item.restaurantId],
            languageContent: item.languageContent,
            sliderId: item.sliderId,
            foodId: item.foodId || '',
            title: item.title,
            body: item.body,
            icon: item.icon || '/monkey_bhai_logo.png',
            image: item.image || null,
            url: item.url,
            recipientsCount: 1
          }).catch(err => console.warn('Native queue push error:', err))
        )
      );
    }
    return mutationRes?.dispatched || [];
  } catch (err) {
    console.warn('Native queue worker error:', err);
    return [];
  } finally {
    nativeQueueRunning = false;
  }
};

// 11. Automatic Scheduled Campaign & Multi-Session Background Worker
export const processDueScheduledNotificationCampaigns = async () => {
  if (schedulerRunning) return [];
  schedulerRunning = true;
  try {
    const store = await loadNotificationMarketingStore(false);
    const { dateTimeKey } = getNowInDhaka();
    const dueDispatches = [];

    (store.campaigns || []).forEach(c => {
      if (!c || ['Paused', 'Cancelled', 'Completed', 'Failed', 'Draft'].includes(c.status)) return;
      if (c.billingType === 'paid' && c.paymentStatus !== 'verified_paid') return;

      if (Array.isArray(c.sessions) && c.sessions.length > 0) {
        c.sessions.forEach(s => {
          if (s.status === 'Scheduled' && s.dateKey && s.time24 && `${s.dateKey}T${s.time24}` <= dateTimeKey) {
            dueDispatches.push({ campaignId: c.id, sessionId: s.sessionId });
          }
        });
      } else if (c.status === 'Scheduled' && c.scheduledDate && c.scheduledTime && `${c.scheduledDate}T${c.scheduledTime}` <= dateTimeKey) {
        dueDispatches.push({ campaignId: c.id, sessionId: null });
      }
    });

    const results = [];
    for (const item of dueDispatches) {
      const res = await dispatchNotificationCampaign(item.campaignId, item.sessionId);
      if (res) results.push(res);
    }

    const queueDispatched = await processDueNativeNotificationQueue();
    scheduleNextNativeQueueTimer(store.nativeDeliveryQueue || []);
    return [...results, ...queueDispatched];
  } catch (err) {
    console.warn('Scheduled notification worker warning:', err);
    return [];
  } finally {
    schedulerRunning = false;
  }
};
