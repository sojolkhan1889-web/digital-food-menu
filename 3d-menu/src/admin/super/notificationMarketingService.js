// Notification Marketing Service — Phase 02
// Strictly 100% live Supabase database integration (Zero dummy/static campaign records)
import { supabase } from '../../lib/supabaseClient';
import {
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone,
  getRestaurantFeaturedSliders
} from './digitalMarketingService';
import { broadcastRestaurantNotification } from '../../data/menuStore';

const STORE_ROW_ID = 'notification_marketing_store_v1';
const LOCAL_CACHE_KEY = 'phonemenu_notification_marketing_cache_v1';
const STORE_TTL_MS = 15000;

let memStoreCache = null;
let memStoreFetchedAt = 0;
let mutationQueue = Promise.resolve();
let schedulerRunning = false;

const enqueueStoreMutation = (taskFn) => {
  const next = mutationQueue.then(taskFn, taskFn);
  mutationQueue = next.catch(() => { });
  return next;
};

const createEmptyNotificationStore = () => ({
  campaigns: [],
  trackingTokens: {},
  recipientHistory: {},
  payments: [],
  activityLogs: []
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

  return {
    campaigns: Array.isArray(store.campaigns) ? store.campaigns : [],
    dailyStats: store.dailyStats && typeof store.dailyStats === 'object' ? store.dailyStats : {},
    trackingTokens: nextTokens,
    recipientHistory: nextHistory,
    payments: Array.isArray(store.payments) ? store.payments.slice(-200) : [],
    activityLogs: Array.isArray(store.activityLogs) ? store.activityLogs.slice(0, 100) : []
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

// 1. Live Audience Stats & Eligible Recipients from Supabase restaurant_followers
// Supports BOTH restaurant-specific ('native', 'en', 'bn', 'recent', 'inactive') and platform-wide ('all') followers
export const fetchNotificationAudienceStats = async (restaurantId) => {
  const empty = {
    totalFollowers: 0,
    totalPlatformFollowers: 0,
    native: 0,
    all: 0,
    en: 0,
    bn: 0,
    recent: 0,
    inactive: 0,
    allRestaurantIds: restaurantId ? [String(restaurantId)] : [],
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

    // A. Platform-wide All Followers across all registered restaurants
    const uniqueAllFollowers = dedupByCustomer(data);
    const allRestaurantIdSet = new Set([String(restaurantId)]);
    const allEligibleIds = [];
    uniqueAllFollowers.forEach(row => {
      if (!isEligibleRow(row)) return;
      allEligibleIds.push(String(row.customer_id || row.id));
    });
    data.forEach(row => {
      if (isEligibleRow(row) && row.restaurant_id) {
        allRestaurantIdSet.add(String(row.restaurant_id));
      }
    });

    // B. Native Followers (only followers of this specific restaurant)
    const nativeRows = data.filter(row => String(row.restaurant_id) === String(restaurantId));
    const uniqueNativeFollowers = dedupByCustomer(nativeRows);
    const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const segments = {
      native: [],
      all: allEligibleIds,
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
      native: segments.native.length,
      all: segments.all.length,
      en: segments.en.length,
      bn: segments.bn.length,
      recent: segments.recent.length,
      inactive: segments.inactive.length,
      allRestaurantIds: Array.from(allRestaurantIdSet),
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

// 3. Enrich notification campaigns with today counts & computed CTR
export const enrichNotificationCampaigns = (store, restaurantsMap = new Map()) => {
  const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
  const tokens = Object.values(store.trackingTokens || {});

  return (store.campaigns || []).map(c => {
    const resto = restaurantsMap.get(String(c.restaurantId));
    const metrics = c.metrics || {};
    const sent = Number(metrics.sent || 0);
    const delivered = (metrics.delivered !== undefined && metrics.delivered !== null)
      ? Number(metrics.delivered)
      : (sent > 0 ? sent : 0);
    const clicks = Number(metrics.clicks || 0);
    const opened = Number(metrics.opened ?? metrics.offerViews ?? 0);
    const offerViews = Number(metrics.offerViews ?? metrics.opened ?? 0);
    const failed = Number(metrics.failed || 0);
    const skipped = Number(metrics.skipped || 0);
    const targetRecipients = Number(metrics.targetRecipients || c.estimatedRecipients || 0);

    const ctrDenom = delivered > 0 ? delivered : sent;
    const ctr = ctrDenom > 0 ? Number(((clicks / ctrDenom) * 100).toFixed(1)) : null;
    const ctrType = delivered > 0 ? 'Delivered-based CTR' : 'Sent-based CTR';

    const todayBucket = store.dailyStats?.[c.id]?.[todayKey] || {};
    const sentTokensToday = tokens.filter(t => t.campaignId === c.id && t.dayKey === todayKey).length;
    const sentOnTodayDate = c.sentAt && getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(c.sentAt)) === todayKey ? sent : 0;
    const todaySent = Math.max(Number(todayBucket.sent || 0), sentTokensToday, sentOnTodayDate);
    const todayClicksFromTokens = tokens.filter(t => t.campaignId === c.id && t.clicked && t.clickDay === todayKey).length;
    const todayViewsFromTokens = tokens.filter(t => t.campaignId === c.id && t.landed && t.landingDay === todayKey).length;

    return {
      ...c,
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

  const activeCampaigns = enriched.filter(c => c.status === 'Sending' || c.status === 'Scheduled');
  const scheduledCampaigns = enriched.filter(c => c.status === 'Scheduled');
  const sentToday = enriched.reduce((s, c) => s + c.todaySent, 0);
  const offerViewsToday = enriched.reduce((s, c) => s + c.todayOfferViews, 0);
  const clicksToday = enriched.reduce((s, c) => s + c.todayClicks, 0);
  const totalAdRevenue = enriched
    .filter(c => c.billingType === 'paid' && c.paymentStatus === 'verified_paid')
    .reduce((s, c) => s + Number(c.campaignFee || 0), 0);

  const launchedStatuses = new Set(['Scheduled', 'Sending', 'Completed', 'Paused']);
  const restaurantsUsingNotifications = new Set(
    enriched.filter(c => launchedStatuses.has(c.status)).map(c => String(c.restaurantId))
  ).size;

  return {
    store,
    campaigns: enriched,
    payments: store.payments || [],
    activityLogs: store.activityLogs || [],
    kpis: {
      activeCampaigns: activeCampaigns.length,
      scheduledSends: scheduledCampaigns.length,
      totalNotificationCampaigns: enriched.length,
      notificationsSentToday: sentToday,
      todayOfferViews: offerViewsToday,
      todayClicks: clicksToday,
      totalAdRevenue,
      restaurantsUsingNotifications
    }
  };
};

// 5. Create or Update a Notification Campaign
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
  audienceTarget = 'all',
  estimatedRecipients = 0,
  deliveryType = 'schedule',
  scheduledDate = '',
  scheduledTime = '',
  frequencyLimit = 1,
  content,
  billingType = 'paid',
  campaignFee = 0,
  paymentStatus = 'unpaid',
  paymentMethod = 'Manual',
  transactionRef = '',
  paymentNotes = '',
  campaignSource = 'admin_direct',
  requestId = null,
  actionType = 'launch' // 'draft' | 'launch'
}) => {
  const createdOrUpdated = await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const nowIso = new Date().toISOString();
    const { dateKey: dhakaToday, timeStr: dhakaNowTime } = getNowInDhaka();

    const isFree = billingType === 'free';
    const effectivePaymentStatus = isFree ? 'not_required' : paymentStatus;
    const isPaidVerified = isFree || effectivePaymentStatus === 'verified_paid';

    let nextStatus = 'Draft';
    if (actionType === 'launch' && isPaidVerified) {
      if (deliveryType === 'now') nextStatus = 'Sending';
      else if (deliveryType === 'approval') nextStatus = 'Awaiting Approval';
      else nextStatus = 'Scheduled';
    }

    const existing = existingId ? (store.campaigns || []).find(c => c.id === existingId) : null;
    const nextNum = (store.campaigns || []).length + 1;
    const campaignId = existing?.id || `NT-${dhakaToday.slice(0, 4)}-${String(nextNum).padStart(3, '0')}`;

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
      audienceTarget,
      estimatedRecipients: Number(estimatedRecipients || 0),
      deliveryType,
      scheduledDate: deliveryType === 'schedule' ? scheduledDate : (deliveryType === 'now' ? dhakaToday : ''),
      scheduledTime: deliveryType === 'schedule' ? scheduledTime : (deliveryType === 'now' ? dhakaNowTime : ''),
      timezone: DEFAULT_TIMEZONE,
      frequencyLimit: Math.max(0, Number(frequencyLimit ?? 1)),
      content: content || buildDefaultNotificationContent(offerSnapshot, restaurantName, currency),
      billingType,
      campaignFee: isFree ? 0 : Math.max(0, Number(campaignFee || 0)),
      paymentStatus: effectivePaymentStatus,
      paymentMethod: effectivePaymentStatus === 'verified_paid' ? (paymentMethod || 'Manual') : '',
      transactionRef: transactionRef || '',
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
    if (!isFree && effectivePaymentStatus === 'verified_paid') {
      const alreadyLogged = nextPayments.some(p => p.campaignId === campaignId && Number(p.amount) === record.campaignFee);
      if (!alreadyLogged) {
        nextPayments.unshift({
          id: `NPAY-${Date.now()}`,
          campaignId,
          campaignType: 'notification',
          restaurantId: String(restaurantId),
          restaurantName,
          amount: record.campaignFee,
          currency,
          method: record.paymentMethod || 'Manual',
          transactionRef: record.transactionRef || `N-REF-${campaignId}`,
          notes: record.paymentNotes || 'Notification Marketing payment verified by Super Admin',
          status: 'verified_paid',
          paidAt: nowIso
        });
      }
    }

    const nextLogs = [
      {
        id: `nlog_${Date.now()}`,
        campaignId,
        action: existing ? `Updated (${nextStatus})` : `Created (${nextStatus})`,
        actor: 'Super Admin',
        createdAt: nowIso
      },
      ...(store.activityLogs || [])
    ];

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      payments: nextPayments,
      activityLogs: nextLogs
    });

    return record;
  });

  // If "Send Now", immediately trigger live delivery through the Existing Push Engine
  if (createdOrUpdated?.status === 'Sending') {
    return await dispatchNotificationCampaign(createdOrUpdated.id);
  }

  return createdOrUpdated;
};

// 6. Dispatch Notification Campaign via Existing Push Engine + Unique Token Generation
export const dispatchNotificationCampaign = async (campaignId) => {
  if (!campaignId) return null;

  // Step A: Pre-flight validation (outside queue to avoid holding lock across network queries)
  const preStore = await loadNotificationMarketingStore(true);
  const preCamp = (preStore.campaigns || []).find(c => c.id === campaignId);
  if (!preCamp) return null;
  if (preCamp.status === 'Paused' || preCamp.status === 'Cancelled' || preCamp.status === 'Completed') {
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
        updatedCamp = {
          ...c,
          status: 'Failed',
          failureReason: restoRow?.status === 'suspended' ? 'Restaurant suspended' : 'Selected Featured Slider inactive or removed',
          updatedAt: nowIso
        };
        return updatedCamp;
      });
      await saveNotificationMarketingStore({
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
      });
      return updatedCamp;
    });
  }

  // Step B: Atomically reserve eligible recipients, enforce 24h Frequency Guard, & mint unique tokens
  const reservation = await enqueueStoreMutation(async () => {
    const store = await loadNotificationMarketingStore(true);
    const c = (store.campaigns || []).find(x => x.id === campaignId);
    if (!c || c.status === 'Paused' || c.status === 'Cancelled' || c.status === 'Completed') {
      return { abort: true, campaign: c };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const oneDayAgoMs = nowMs - 24 * 60 * 60 * 1000;
    const { dateKey: dhakaToday, timeStr: dhakaNowTime } = getNowInDhaka();

    const targetKey = c.audienceTarget || 'native';
    const isGlobalCampaign = targetKey === 'all';
    const poolIds = isGlobalCampaign
      ? (audienceStats.recipientsBySegment.all || [])
      : (audienceStats.recipientsBySegment[targetKey] || audienceStats.recipientsBySegment.native || []);
    const existingTokensList = Object.values(store.trackingTokens || {}).filter(t => t.campaignId === campaignId);
    const alreadySentIds = new Set(existingTokensList.map(t => String(t.recipientId)));

    const freqLimit = Math.max(0, Number(c.frequencyLimit ?? 1));
    const recipientHistory = { ...(store.recipientHistory || {}) };
    const trackingTokens = { ...(store.trackingTokens || {}) };

    const eligibleIds = [];
    const recipientTokenMap = {};
    let skippedCount = 0;

    poolIds.forEach(cid => {
      if (alreadySentIds.has(cid)) {
        skippedCount++;
        return;
      }
      const recentSends = (recipientHistory[cid] || []).filter(ts => Number(ts) >= oneDayAgoMs);
      if (freqLimit > 0 && recentSends.length >= freqLimit) {
        skippedCount++;
        return;
      }
      const token = generateTrackingToken();
      eligibleIds.push(cid);
      recipientTokenMap[cid] = token;
      trackingTokens[token] = {
        token,
        campaignId,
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
      recipientHistory[cid] = [...recentSends, nowMs];
    });

    const sentCount = eligibleIds.length;
    const primaryToken = eligibleIds.length > 0 ? recipientTokenMap[eligibleIds[0]] : generateTrackingToken();

    // Update campaign as Sending -> Completed
    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const prevBucket = campDaily[dhakaToday] || { sent: 0, delivered: 0, opened: 0, offerViews: 0, clicks: 0, failed: 0 };
    campDaily[dhakaToday] = {
      ...prevBucket,
      sent: Number(prevBucket.sent || 0) + sentCount
    };
    dailyStats[campaignId] = campDaily;

    const prevMetrics = c.metrics || {};
    const noEligibleRecipients = sentCount === 0 && skippedCount === 0;
    const nextMetrics = {
      ...prevMetrics,
      targetRecipients: poolIds.length || Number(prevMetrics.targetRecipients || 0),
      sent: Number(prevMetrics.sent || 0) + sentCount,
      delivered: Number(prevMetrics.delivered || 0) + sentCount,
      failed: Number(prevMetrics.failed || 0) + (noEligibleRecipients ? Math.max(1, Number(prevMetrics.targetRecipients || 0)) : 0),
      skipped: Number(prevMetrics.skipped || 0) + skippedCount
    };

    let updatedCamp = null;
    const nextCampaigns = (store.campaigns || []).map(item => {
      if (item.id !== campaignId) return item;
      updatedCamp = {
        ...item,
        status: noEligibleRecipients ? 'Failed' : 'Completed',
        scheduledDate: item.scheduledDate || dhakaToday,
        scheduledTime: item.scheduledTime || dhakaNowTime,
        sentAt: nowIso,
        updatedAt: nowIso,
        metrics: nextMetrics
      };
      return updatedCamp;
    });

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
      trackingTokens,
      recipientHistory,
      dailyStats,
      activityLogs: [
        {
          id: `nlog_${Date.now()}`,
          campaignId,
          action: `Dispatched (${sentCount} sent, ${skippedCount} skipped)`,
          actor: 'Push Worker',
          createdAt: nowIso
        },
        ...(store.activityLogs || [])
      ]
    });

    return {
      abort: false,
      campaign: updatedCamp,
      eligibleIds,
      recipientTokenMap,
      primaryToken,
      isGlobalCampaign,
      targetRestaurantIds: isGlobalCampaign ? (audienceStats.allRestaurantIds || [String(c.restaurantId)]) : [String(c.restaurantId)]
    };
  });

  if (reservation?.abort || !reservation?.campaign) {
    return reservation?.campaign || null;
  }

  // Step C: Trigger the existing PhoneMenu Push Notification Engine if at least 1 recipient is eligible
  const camp = reservation.campaign;
  if (reservation.eligibleIds.length > 0) {
    const enContent = camp.content?.en || buildDefaultNotificationContent(activeSlider, camp.restaurantName, camp.restaurantCurrency).en;
    const bnContent = camp.content?.bn || buildDefaultNotificationContent(activeSlider, camp.restaurantName, camp.restaurantCurrency).bn;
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
      languageContent: { en: enContent, bn: bnContent },
      sliderId: activeSlider.id,
      foodId: activeSlider.foodId || '',
      title: enContent.title,
      body: enContent.message,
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

    const nextCampaigns = (store.campaigns || []).map(c => {
      if (c.id !== campaignId) return c;
      let nextStatus = c.status;
      if (nextAction === 'Pause') nextStatus = 'Paused';
      else if (nextAction === 'Cancel') nextStatus = 'Cancelled';
      else if (nextAction === 'Resume') {
        nextStatus = c.deliveryType === 'schedule' ? 'Scheduled' : 'Sending';
      }
      updatedTarget = { ...c, status: nextStatus, updatedAt: nowIso };
      return updatedTarget;
    });

    await saveNotificationMarketingStore({
      ...store,
      campaigns: nextCampaigns,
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
    });

    return updatedTarget;
  });
};

// Resolve which token record in store.trackingTokens represents this customer/device for this campaign.
// Web Push notifications sent via Edge Function may carry the campaign's shared primaryToken in the URL,
// so when different followers/devices click and land, we resolve their own recipient token (or scoped actor token)
// instead of blocking them as duplicates of the first customer.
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

  // 1. Check if any token in this campaign already recorded this actor for this event
  if (actorCandidates.length > 0) {
    for (const [k, tok] of Object.entries(tokensMap)) {
      if (!tok || tok.campaignId !== campaignId) continue;
      const recordedBy = tok[actorField] ? String(tok[actorField]) : '';
      if (recordedBy && actorCandidates.includes(recordedBy) && tok[flagKey]) {
        return { status: 'duplicate' };
      }
      if (tok.recipientId && actorCandidates.includes(String(tok.recipientId))) {
        if (!tok[flagKey]) {
          return { status: 'ok', tokenKey: k, tokenRecord: tok, actorId: primaryActor };
        }
        // Only treat as duplicate if recordedBy is missing or matches this actor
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

  // 3. baseToken was already used by a different customer/device (shared URL from push worker).
  //    Never steal another follower's reserved token; allocate a per-actor scoped token instead.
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

// 10. Automatic Scheduled Campaign Background Worker (runs without keeping creator tab open)
export const processDueScheduledNotificationCampaigns = async () => {
  if (schedulerRunning) return [];
  schedulerRunning = true;
  try {
    const store = await loadNotificationMarketingStore(false);
    const { dateTimeKey } = getNowInDhaka();
    const dueIds = (store.campaigns || [])
      .filter(c => c.status === 'Scheduled' && c.scheduledDate && c.scheduledTime && `${c.scheduledDate}T${c.scheduledTime}` <= dateTimeKey)
      .map(c => c.id);

    const results = [];
    for (const id of dueIds) {
      const res = await dispatchNotificationCampaign(id);
      if (res) results.push(res);
    }
    return results;
  } catch (err) {
    console.warn('Scheduled notification worker warning:', err);
    return [];
  } finally {
    schedulerRunning = false;
  }
};
