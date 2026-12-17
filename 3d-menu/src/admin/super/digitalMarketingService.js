// PhoneMenu Digital Marketing & More Offers Marketing Backend Service
// Live Supabase Storage + Atomic Daily Limit & Impression/Click Tracking + Zero-Dummy-Data
import { supabase } from '../../lib/supabaseClient';
import { getRestaurantFeaturedSlidersFromStore, fetchAllPlatformOffers } from '../../data/menuStore';

const STORE_ROW_ID = 'digital_marketing_store_v1';
const LOCAL_CACHE_KEY = 'dgm_digital_marketing_store_v1';
const LOCAL_ROTATION_KEY = 'dgm_more_offers_rotation_offset';

export const DEFAULT_TIMEZONE = 'Asia/Dhaka';

const createEmptyStore = () => ({
  version: 1,
  campaigns: [],
  dailyStats: {}, // { [campaignId]: { [dateKey]: { impressions: 0, clicks: 0, visitors: [] } } }
  offerStats: {}, // { [campaignId]: { [offerId]: { title, impressions: 0, clicks: 0 } } }
  sourceStats: {}, // { [campaignId]: { [sourceRestoId]: { name, impressions: 0, clicks: 0 } } }
  payments: [],
  activityLogs: [],
  sessionImpressions: {} // lightweight recent session dedup keys `${dateKey}:${modalSessionId}:${campaignId}:${offerId}`
});

export const getDateKeyInTimezone = (timezone = DEFAULT_TIMEZONE, date = new Date()) => {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
};

export const getDefaultPlatformTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

export const getCampaignDaysCount = (startDate, endDate) => {
  if (!startDate || !endDate) return 0;
  const s = Date.parse(`${startDate}T00:00:00Z`);
  const e = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
};

/**
 * Resolves effective campaign status based on manual overrides (Draft/Paused/Cancelled)
 * and real-time calendar dates in the campaign's configured timezone.
 */
export const resolveEffectiveCampaignStatus = (campaign) => {
  if (!campaign) return 'Draft';
  const manual = campaign.status || 'Draft';
  if (manual === 'Draft' || manual === 'Paused' || manual === 'Cancelled') {
    return manual;
  }
  const todayKey = getDateKeyInTimezone(campaign.timezone || DEFAULT_TIMEZONE);
  if (campaign.startDate && todayKey < campaign.startDate) {
    return 'Scheduled';
  }
  if (campaign.endDate && todayKey > campaign.endDate) {
    return 'Completed';
  }
  return campaign.paymentStatus === 'verified_paid' ? 'Running' : 'Draft';
};

const readLocalStoreCache = () => {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...createEmptyStore(), ...parsed };
    }
  } catch {}
  return createEmptyStore();
};

const writeLocalStoreCache = (store) => {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(store));
  } catch {}
};

// Keep store compact for zero-egress Supabase storage (prune session dedup keys older than today)
const compactStorePayload = (store) => {
  const todayUtc = getDateKeyInTimezone(DEFAULT_TIMEZONE);
  const yesterday = getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(Date.now() - 86400000));
  const nextSessions = {};
  Object.entries(store.sessionImpressions || {}).forEach(([k, v]) => {
    if (k.startsWith(todayUtc) || k.startsWith(yesterday)) {
      nextSessions[k] = v;
    }
  });
  return {
    ...store,
    sessionImpressions: nextSessions,
    activityLogs: Array.isArray(store.activityLogs) ? store.activityLogs.slice(0, 120) : []
  };
};

const STORE_TTL_MS = 15000; // 15s in-memory cache to protect Supabase 5GB/month egress
let memStoreCache = null;
let memStoreFetchedAt = 0;
let mutationQueue = Promise.resolve();

const enqueueStoreMutation = (taskFn) => {
  const next = mutationQueue.then(taskFn, taskFn);
  mutationQueue = next.catch(() => {});
  return next;
};

export const loadDigitalMarketingStore = async (forceRefresh = false) => {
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
      const merged = { ...createEmptyStore(), ...parsed };
      memStoreCache = merged;
      memStoreFetchedAt = now;
      writeLocalStoreCache(merged);
      return merged;
    }
  } catch (err) {
    console.warn('Digital marketing store fetch warning:', err);
  }
  const fallback = readLocalStoreCache();
  memStoreCache = fallback;
  memStoreFetchedAt = now;
  return fallback;
};

const saveDigitalMarketingStore = async (store) => {
  const compacted = compactStorePayload(store);
  memStoreCache = compacted;
  memStoreFetchedAt = Date.now();
  writeLocalStoreCache(compacted);
  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert([{
        id: STORE_ROW_ID,
        platform_name: JSON.stringify(compacted),
        updated_at: new Date().toISOString()
      }]);
    if (error) {
      console.warn('Digital marketing store save warning:', error);
      return false;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('digital_marketing_updated'));
    }
    return true;
  } catch (err) {
    console.warn('Digital marketing store save exception:', err);
    return false;
  }
};

// 1. Load ONLY the selected restaurant's published & active Featured Specials sliders
export const getRestaurantFeaturedSliders = async (restaurantId) => {
  if (!restaurantId) return [];
  return getRestaurantFeaturedSlidersFromStore(restaurantId);
};

// Enrich campaign objects with today's impressions/clicks, status, CTR, and analytics
export const enrichCampaigns = (store, restaurantsMap = new Map()) => {
  const campaigns = Array.isArray(store.campaigns) ? store.campaigns : [];
  return campaigns.map(c => {
    const tz = c.timezone || DEFAULT_TIMEZONE;
    const todayKey = getDateKeyInTimezone(tz);
    const campDaily = store.dailyStats?.[c.id] || {};
    const todayBucket = campDaily[todayKey] || { impressions: 0, clicks: 0, visitors: [] };
    const effectiveStatus = resolveEffectiveCampaignStatus(c);

    let totalImpressions = 0;
    let totalViews = 0;
    let totalClicks = 0;
    let totalLikes = 0;
    let totalShares = 0;
    let totalFollows = 0;
    let totalBotImpressions = 0;
    let totalBotViews = 0;
    let totalBotClicks = 0;
    let totalBotLikes = 0;
    let totalBotShares = 0;
    let totalBotFollows = 0;
    const todayVisitors = new Set(Array.isArray(todayBucket.visitors) ? todayBucket.visitors : []);
    Object.values(campDaily).forEach(b => {
      totalImpressions += Number(b?.impressions || 0);
      totalViews += Number(b?.views || 0);
      totalClicks += Number(b?.clicks || 0);
      totalLikes += Number(b?.likes || 0);
      totalShares += Number(b?.shares || 0);
      totalFollows += Number(b?.follows || 0);
      totalBotImpressions += Number(b?.botImpressions || 0);
      totalBotViews += Number(b?.botViews || 0);
      totalBotClicks += Number(b?.botClicks || 0);
      totalBotLikes += Number(b?.botLikes || 0);
      totalBotShares += Number(b?.botShares || 0);
      totalBotFollows += Number(b?.botFollows || 0);
    });

    const todayImpressions = Number(todayBucket.impressions || 0);
    const todayViews = Number(todayBucket.views || 0);
    const todayClicks = Number(todayBucket.clicks || 0);
    const todayLikes = Number(todayBucket.likes || 0);
    const todayShares = Number(todayBucket.shares || 0);
    const todayFollows = Number(todayBucket.follows || 0);
    const todayBotImpressions = Number(todayBucket.botImpressions || 0);
    const todayBotViews = Number(todayBucket.botViews || 0);
    const todayBotClicks = Number(todayBucket.botClicks || 0);
    const todayGenuineImpressions = Math.max(0, todayImpressions - todayBotImpressions);
    const totalGenuineImpressions = Math.max(0, totalImpressions - totalBotImpressions);
    const totalGenuineViews = Math.max(0, totalViews - totalBotViews);
    const totalGenuineClicks = Math.max(0, totalClicks - totalBotClicks);
    const totalGenuineLikes = Math.max(0, totalLikes - totalBotLikes);
    const totalGenuineShares = Math.max(0, totalShares - totalBotShares);
    const totalGenuineFollows = Math.max(0, totalFollows - totalBotFollows);
    const dailyLimit = Math.max(1, Number(c.dailyImpressionLimit || 1));
    const ctr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(1)) : (totalClicks > 0 ? 100 : null);
    const restoMeta = restaurantsMap.get(String(c.restaurantId));

    return {
      ...c,
      restaurantName: restoMeta?.name || c.restaurantName || 'Restaurant',
      restaurantLogo: restoMeta?.logo || c.restaurantLogo || '/monkey_bhai_logo.png',
      restaurantCurrency: restoMeta?.currency || c.currency || '৳',
      effectiveStatus,
      todayKey,
      todayImpressions,
      todayViews,
      todayClicks,
      todayLikes,
      todayShares,
      todayFollows,
      todayBotImpressions,
      todayBotViews,
      todayBotClicks,
      todayGenuineImpressions,
      todayUniqueVisitors: todayVisitors.size,
      totalImpressions,
      totalViews,
      totalClicks,
      totalLikes,
      totalShares,
      totalFollows,
      totalBotImpressions,
      totalBotViews,
      totalBotClicks,
      totalBotLikes,
      totalBotShares,
      totalBotFollows,
      totalGenuineImpressions,
      totalGenuineViews,
      totalGenuineClicks,
      totalGenuineLikes,
      totalGenuineShares,
      totalGenuineFollows,
      ctr,
      isDailyLimitReached: effectiveStatus === 'Running' && todayImpressions >= dailyLimit
    };
  });
};

// 2. Fetch full Super Admin Digital Marketing Dashboard state (Live database, zero dummy data)
export const fetchDigitalMarketingOverview = async (restaurantsList = [], forceRefresh = false) => {
  const store = await loadDigitalMarketingStore(forceRefresh);
  const restaurantsMap = new Map();
  (restaurantsList || []).forEach(r => restaurantsMap.set(String(r.id), r));

  const enriched = enrichCampaigns(store, restaurantsMap)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  const activeCampaigns = enriched.filter(c => c.effectiveStatus === 'Running');
  const scheduledCampaigns = enriched.filter(c => c.effectiveStatus === 'Scheduled');
  const moreOffersCampaigns = enriched.filter(c => (c.campaignType || 'more_offers') === 'more_offers');

  const todayImpressions = enriched.reduce((sum, c) => sum + c.todayImpressions, 0);
  const todayClicks = enriched.reduce((sum, c) => sum + c.todayClicks, 0);
  const totalAdRevenue = enriched
    .filter(c => c.paymentStatus === 'verified_paid')
    .reduce((sum, c) => sum + Number(c.campaignFee || 0), 0);

  // Unique visitors reached today across all active/delivering campaigns
  const todayVisitorTokens = new Set();
  enriched.forEach(c => {
    const todayBucket = store.dailyStats?.[c.id]?.[c.todayKey];
    if (Array.isArray(todayBucket?.visitors)) {
      todayBucket.visitors.forEach(tok => todayVisitorTokens.add(tok));
    }
  });

  const promotingRestaurantsCount = new Set(activeCampaigns.map(c => String(c.restaurantId))).size;

  return {
    store,
    campaigns: enriched,
    payments: store.payments || [],
    activityLogs: store.activityLogs || [],
    kpis: {
      activeCampaigns: activeCampaigns.length,
      scheduledCampaigns: scheduledCampaigns.length,
      moreOffersCampaigns: moreOffersCampaigns.length,
      todayImpressions,
      todayClicks,
      totalAdRevenue,
      campaignReach: todayVisitorTokens.size,
      restaurantsPromoting: promotingRestaurantsCount
    }
  };
};

// 3. Create or Update a More Offers Campaign
export const createOrUpdateMarketingCampaign = async ({
  existingId = null,
  campaignType = 'more_offers',
  restaurantId,
  restaurantName,
  restaurantSlug,
  restaurantLogo,
  currency = '৳',
  campaignName,
  selectedOfferIds = [],
  selectedOfferSnapshots = [],
  dailyImpressionLimit,
  startDate,
  endDate,
  timezone = DEFAULT_TIMEZONE,
  campaignFee,
  paymentStatus = 'unpaid',
  paymentMethod = 'Manual',
  transactionRef = '',
  paymentNotes = '',
  actionType = 'launch' // 'draft' | 'launch'
}) => {
  const store = await loadDigitalMarketingStore();
  const nowIso = new Date().toISOString();
  const todayKey = getDateKeyInTimezone(timezone);

  const isLaunching = actionType === 'launch' && paymentStatus === 'verified_paid';
  let status = 'Draft';
  if (isLaunching) {
    if (startDate > todayKey) status = 'Scheduled';
    else if (endDate < todayKey) status = 'Completed';
    else status = 'Running';
  }

  let updatedCampaigns = [...(store.campaigns || [])];
  let savedCampaign = null;

  if (existingId) {
    updatedCampaigns = updatedCampaigns.map(c => {
      if (c.id !== existingId) return c;
      savedCampaign = {
        ...c,
        restaurantId: String(restaurantId),
        restaurantName,
        restaurantSlug,
        restaurantLogo,
        currency,
        campaignName: campaignName.trim(),
        offerIds: selectedOfferIds.map(String),
        offerSnapshots: selectedOfferSnapshots,
        dailyImpressionLimit: Math.max(1, Number(dailyImpressionLimit)),
        startDate,
        endDate,
        timezone: timezone || c.timezone || DEFAULT_TIMEZONE,
        campaignFee: Math.max(0, Number(campaignFee)),
        paymentStatus,
        paymentMethod,
        transactionRef,
        status,
        updatedAt: nowIso
      };
      return savedCampaign;
    });
  } else {
    const year = new Date().getFullYear();
    const seq = String(updatedCampaigns.length + 1).padStart(3, '0');
    const newId = `MO-${year}-${seq}`;
    savedCampaign = {
      id: newId,
      campaignType,
      restaurantId: String(restaurantId),
      restaurantName,
      restaurantSlug,
      restaurantLogo,
      currency,
      campaignName: campaignName.trim(),
      adPlacement: "Other restaurants' More Offers",
      offerIds: selectedOfferIds.map(String),
      offerSnapshots: selectedOfferSnapshots,
      dailyImpressionLimit: Math.max(1, Number(dailyImpressionLimit)),
      startDate,
      endDate,
      timezone: timezone || DEFAULT_TIMEZONE,
      campaignFee: Math.max(0, Number(campaignFee)),
      paymentStatus,
      paymentMethod,
      transactionRef,
      status,
      createdBy: 'Super Admin',
      createdAt: nowIso,
      updatedAt: nowIso
    };
    updatedCampaigns.unshift(savedCampaign);
  }

  const nextPayments = [...(store.payments || [])];
  if (paymentStatus === 'verified_paid' && savedCampaign) {
    const alreadyHasVerified = nextPayments.some(p => p.campaignId === savedCampaign.id && p.status === 'verified_paid');
    if (!alreadyHasVerified) {
      nextPayments.unshift({
        id: `ADPAY-${Date.now().toString().slice(-6)}`,
        campaignId: savedCampaign.id,
        restaurantId: String(restaurantId),
        restaurantName,
        amount: Number(campaignFee || 0),
        currency,
        paymentMethod: paymentMethod || 'Manual',
        transactionRef: transactionRef || `MAN-${savedCampaign.id}`,
        notes: paymentNotes || 'Verified ad payment recorded by Super Admin',
        status: 'verified_paid',
        verifiedAt: nowIso
      });
    }
  }

  const nextLogs = [
    {
      id: `log_${Date.now()}`,
      campaignId: savedCampaign?.id,
      action: existingId ? `Campaign Updated (${status})` : `Campaign Created (${status})`,
      actor: 'Super Admin',
      createdAt: nowIso
    },
    ...(store.activityLogs || [])
  ];

  await saveDigitalMarketingStore({
    ...store,
    campaigns: updatedCampaigns,
    payments: nextPayments,
    activityLogs: nextLogs
  });

  return savedCampaign;
};

// 4. Pause, Resume, or Cancel Campaign (Never resets historical impressions/clicks)
export const updateCampaignStatus = async (campaignId, nextAction) => {
  const store = await loadDigitalMarketingStore();
  const nowIso = new Date().toISOString();
  let updatedTarget = null;

  const updatedCampaigns = (store.campaigns || []).map(c => {
    if (c.id !== campaignId) return c;
    let nextStatus = c.status;
    if (nextAction === 'Pause') nextStatus = 'Paused';
    else if (nextAction === 'Cancel') nextStatus = 'Cancelled';
    else if (nextAction === 'Resume') {
      const todayKey = getDateKeyInTimezone(c.timezone || DEFAULT_TIMEZONE);
      if (c.endDate && todayKey > c.endDate) nextStatus = 'Completed';
      else if (c.startDate && todayKey < c.startDate) nextStatus = 'Scheduled';
      else nextStatus = c.paymentStatus === 'verified_paid' ? 'Running' : 'Draft';
    }
    updatedTarget = { ...c, status: nextStatus, updatedAt: nowIso };
    return updatedTarget;
  });

  const nextLogs = [
    {
      id: `log_${Date.now()}`,
      campaignId,
      action: `Status changed to ${updatedTarget?.status || nextAction}`,
      actor: 'Super Admin',
      createdAt: nowIso
    },
    ...(store.activityLogs || [])
  ];

  await saveDigitalMarketingStore({
    ...store,
    campaigns: updatedCampaigns,
    activityLogs: nextLogs
  });

  return updatedTarget;
};

// 5. Customer-facing: Get Eligible Sponsored More Offers (plus rotation & currency matching)
export const getEligibleMoreOffers = async (viewerRestaurantId, viewerCurrency = '৳') => {
  const [store, platformGroups] = await Promise.all([
    loadDigitalMarketingStore(),
    fetchAllPlatformOffers()
  ]);

  // Index live active published offers per restaurant so unpublished/deleted sliders NEVER deliver
  const liveGroupsByResto = new Map();
  (platformGroups || []).forEach(g => {
    liveGroupsByResto.set(String(g.restaurant.id), g);
  });

  const campaigns = Array.isArray(store.campaigns) ? store.campaigns : [];
  const eligibleSponsoredGroups = [];
  const sponsoredOfferKeySet = new Set();

  campaigns.forEach(c => {
    if ((c.campaignType || 'more_offers') !== 'more_offers') return;
    const advRestoId = String(c.restaurantId || '');

    // Strict rule: Never show a restaurant's own Paid Ads inside its own More Offers modal
    if (!advRestoId || advRestoId === String(viewerRestaurantId || '')) return;

    // Only Verified Paid + currently Running campaigns within active dates
    if (c.paymentStatus !== 'verified_paid') return;
    if (resolveEffectiveCampaignStatus(c) !== 'Running') return;

    // Same country/currency isolation
    if (viewerCurrency && c.currency && c.currency !== viewerCurrency) return;

    // Daily Impression Limit guard
    const todayKey = getDateKeyInTimezone(c.timezone || DEFAULT_TIMEZONE);
    const todayImpressions = Number(store.dailyStats?.[c.id]?.[todayKey]?.impressions || 0);
    if (todayImpressions >= Math.max(1, Number(c.dailyImpressionLimit || 0))) return;

    // Verify advertiser restaurant & its selected featured_sliders are still live & active
    const liveGroup = liveGroupsByResto.get(advRestoId);
    if (!liveGroup) return;

    const selectedSet = new Set((c.offerIds || []).map(String));
    const eligibleOffers = (liveGroup.offers || []).filter(off => selectedSet.has(String(off.id)));
    if (eligibleOffers.length === 0) return;

    const offerSocialCounts = {};
    const campOfferStats = store.offerStats?.[c.id] || {};
    eligibleOffers.forEach(off => {
      const oIdStr = String(off.id);
      sponsoredOfferKeySet.add(`${advRestoId}::${oIdStr}`);
      const oStat = campOfferStats[oIdStr] || {};
      offerSocialCounts[oIdStr] = {
        likes: Number(oStat.likes || 0),
        shares: Number(oStat.shares || 0)
      };
    });

    const campDailyAll = Object.values(store.dailyStats?.[c.id] || {});
    const campaignLikes = campDailyAll.reduce((s, b) => s + Number(b?.likes || 0), 0);
    const campaignShares = campDailyAll.reduce((s, b) => s + Number(b?.shares || 0), 0);

    eligibleSponsoredGroups.push({
      campaignId: c.id,
      campaignTimezone: c.timezone || DEFAULT_TIMEZONE,
      isSponsored: true,
      restaurant: liveGroup.restaurant,
      offers: eligibleOffers,
      offerSocialCounts,
      campaignLikes,
      campaignShares
    });
  });

  // Fair round-robin rotation across eligible campaigns so one restaurant doesn't monopolize top slot
  let rotatedSponsored = eligibleSponsoredGroups;
  if (eligibleSponsoredGroups.length > 1) {
    try {
      const prevOffset = Number(localStorage.getItem(LOCAL_ROTATION_KEY) || 0);
      const offset = prevOffset % eligibleSponsoredGroups.length;
      rotatedSponsored = [
        ...eligibleSponsoredGroups.slice(offset),
        ...eligibleSponsoredGroups.slice(0, offset)
      ];
      localStorage.setItem(LOCAL_ROTATION_KEY, String((prevOffset + 1) % eligibleSponsoredGroups.length));
    } catch {}
  }

  // Strict Phase 01 Business Rule: More Offers modal ONLY displays offers from active,
  // verified-paid, currently Running More Offers Marketing campaigns (no organic/un-campaigned sliders).
  return rotatedSponsored;
};

// 6. Record Valid Impression (Serialized queue prevents concurrent overwrite + 50%+1s + session dedup)
export const recordAdImpression = async ({
  campaignId,
  offerId,
  offerTitle = '',
  sourceRestaurantId,
  sourceRestaurantName = '',
  visitorToken = 'anon_visitor',
  modalSessionId = 'default_session'
}) => {
  if (!campaignId || !offerId) return { recorded: false, reason: 'missing_ids' };

  return enqueueStoreMutation(async () => {
    const store = await loadDigitalMarketingStore(false);
    const campaign = (store.campaigns || []).find(c => c.id === campaignId);
    if (!campaign) return { recorded: false, reason: 'campaign_not_found' };
    if (String(campaign.restaurantId) === String(sourceRestaurantId)) {
      return { recorded: false, reason: 'self_excluded' };
    }
    if (campaign.paymentStatus !== 'verified_paid' || resolveEffectiveCampaignStatus(campaign) !== 'Running') {
      return { recorded: false, reason: 'not_running' };
    }

    const tz = campaign.timezone || DEFAULT_TIMEZONE;
    const dateKey = getDateKeyInTimezone(tz);
    if (dateKey < campaign.startDate || dateKey > campaign.endDate) {
      return { recorded: false, reason: 'outside_dates' };
    }

    const dedupKey = `${dateKey}:${modalSessionId}:${campaignId}:${offerId}`;
    if (store.sessionImpressions?.[dedupKey]) {
      return { recorded: false, reason: 'duplicate_modal_session' };
    }

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const bucket = campDaily[dateKey] || { impressions: 0, views: 0, clicks: 0, visitors: [] };

    if (Number(bucket.impressions || 0) >= Math.max(1, Number(campaign.dailyImpressionLimit || 1))) {
      return { recorded: false, reason: 'daily_limit_reached' };
    }

    const nextVisitors = new Set(Array.isArray(bucket.visitors) ? bucket.visitors : []);
    if (visitorToken) nextVisitors.add(String(visitorToken).slice(0, 48));

    campDaily[dateKey] = {
      ...bucket,
      impressions: Number(bucket.impressions || 0) + 1,
      views: Number(bucket.views || 0),
      clicks: Number(bucket.clicks || 0),
      visitors: Array.from(nextVisitors).slice(-500)
    };
    dailyStats[campaignId] = campDaily;

    const offerStats = { ...(store.offerStats || {}) };
    const campOffers = { ...(offerStats[campaignId] || {}) };
    const prevOff = campOffers[offerId] || { title: offerTitle || offerId, impressions: 0, views: 0, clicks: 0 };
    campOffers[offerId] = {
      ...prevOff,
      title: offerTitle || prevOff.title,
      impressions: Number(prevOff.impressions || 0) + 1,
      views: Number(prevOff.views || 0),
      clicks: Number(prevOff.clicks || 0)
    };
    offerStats[campaignId] = campOffers;

    const srcKey = String(sourceRestaurantId || 'unknown');
    const sourceStats = { ...(store.sourceStats || {}) };
    const campSources = { ...(sourceStats[campaignId] || {}) };
    const prevSrc = campSources[srcKey] || { name: sourceRestaurantName || srcKey, impressions: 0, views: 0, clicks: 0 };
    campSources[srcKey] = {
      ...prevSrc,
      name: sourceRestaurantName || prevSrc.name,
      impressions: Number(prevSrc.impressions || 0) + 1,
      views: Number(prevSrc.views || 0),
      clicks: Number(prevSrc.clicks || 0)
    };
    sourceStats[campaignId] = campSources;

    const sessionImpressions = { ...(store.sessionImpressions || {}), [dedupKey]: 1 };

    await saveDigitalMarketingStore({
      ...store,
      dailyStats,
      offerStats,
      sourceStats,
      sessionImpressions
    });

    return { recorded: true, dateKey, todayImpressions: campDaily[dateKey].impressions };
  });
};

// 7. Record Ad Click (All Action Buttons) & View (When tapping Explore Offer to view Offer Details)
export const recordAdClick = async ({
  campaignId,
  offerId,
  offerTitle = '',
  sourceRestaurantId,
  sourceRestaurantName = '',
  actionType = 'explore_offer' // 'explore_offer' | 'view_menu'
}) => {
  if (!campaignId) return { recorded: false };

  return enqueueStoreMutation(async () => {
    const store = await loadDigitalMarketingStore(false);
    const campaign = (store.campaigns || []).find(c => c.id === campaignId);
    if (!campaign || String(campaign.restaurantId) === String(sourceRestaurantId)) {
      return { recorded: false };
    }

    const tz = campaign.timezone || DEFAULT_TIMEZONE;
    const dateKey = getDateKeyInTimezone(tz);
    const isExploreView = actionType === 'explore_offer';

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const bucket = campDaily[dateKey] || { impressions: 0, views: 0, clicks: 0, visitors: [] };
    campDaily[dateKey] = {
      ...bucket,
      views: Number(bucket.views || 0) + (isExploreView ? 1 : 0),
      clicks: Number(bucket.clicks || 0) + 1
    };
    dailyStats[campaignId] = campDaily;

    const offerStats = { ...(store.offerStats || {}) };
    if (offerId) {
      const campOffers = { ...(offerStats[campaignId] || {}) };
      const prevOff = campOffers[offerId] || { title: offerTitle || offerId, impressions: 0, views: 0, clicks: 0 };
      campOffers[offerId] = {
        ...prevOff,
        title: offerTitle || prevOff.title,
        impressions: Number(prevOff.impressions || 0),
        views: Number(prevOff.views || 0) + (isExploreView ? 1 : 0),
        clicks: Number(prevOff.clicks || 0) + 1
      };
      offerStats[campaignId] = campOffers;
    }

    const srcKey = String(sourceRestaurantId || 'unknown');
    const sourceStats = { ...(store.sourceStats || {}) };
    const campSources = { ...(sourceStats[campaignId] || {}) };
    const prevSrc = campSources[srcKey] || { name: sourceRestaurantName || srcKey, impressions: 0, views: 0, clicks: 0 };
    campSources[srcKey] = {
      ...prevSrc,
      name: sourceRestaurantName || prevSrc.name,
      impressions: Number(prevSrc.impressions || 0),
      views: Number(prevSrc.views || 0) + (isExploreView ? 1 : 0),
      clicks: Number(prevSrc.clicks || 0) + 1
    };
    sourceStats[campaignId] = campSources;

    await saveDigitalMarketingStore({
      ...store,
      dailyStats,
      offerStats,
      sourceStats
    });

    return { recorded: true, dateKey };
  });
};

// 7B. Record Customer React / Like (deduped per visitor+offer+campaign)
export const recordAdLike = async ({
  campaignId,
  offerId,
  offerTitle = '',
  sourceRestaurantId,
  sourceRestaurantName = '',
  visitorToken = 'anon_visitor'
}) => {
  if (!campaignId) return { recorded: false };

  return enqueueStoreMutation(async () => {
    const store = await loadDigitalMarketingStore(false);
    const campaign = (store.campaigns || []).find(c => c.id === campaignId);
    if (!campaign || String(campaign.restaurantId) === String(sourceRestaurantId)) {
      return { recorded: false };
    }

    const likeKey = `${campaignId}:${offerId || 'default'}:${String(visitorToken || 'anon').slice(0, 48)}`;
    const likedKeys = { ...(store.likedKeys || {}) };
    if (likedKeys[likeKey]) {
      return { recorded: false, alreadyLiked: true };
    }
    likedKeys[likeKey] = 1;

    const tz = campaign.timezone || DEFAULT_TIMEZONE;
    const dateKey = getDateKeyInTimezone(tz);

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const bucket = campDaily[dateKey] || { impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0, follows: 0, visitors: [] };
    campDaily[dateKey] = {
      ...bucket,
      likes: Number(bucket.likes || 0) + 1
    };
    dailyStats[campaignId] = campDaily;

    const offerStats = { ...(store.offerStats || {}) };
    if (offerId) {
      const campOffers = { ...(offerStats[campaignId] || {}) };
      const prevOff = campOffers[offerId] || { title: offerTitle || offerId, impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0 };
      campOffers[offerId] = {
        ...prevOff,
        title: offerTitle || prevOff.title,
        likes: Number(prevOff.likes || 0) + 1
      };
      offerStats[campaignId] = campOffers;
    }

    const srcKey = String(sourceRestaurantId || 'unknown');
    const sourceStats = { ...(store.sourceStats || {}) };
    const campSources = { ...(sourceStats[campaignId] || {}) };
    const prevSrc = campSources[srcKey] || { name: sourceRestaurantName || srcKey, impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0 };
    campSources[srcKey] = {
      ...prevSrc,
      name: sourceRestaurantName || prevSrc.name,
      likes: Number(prevSrc.likes || 0) + 1
    };
    sourceStats[campaignId] = campSources;

    await saveDigitalMarketingStore({
      ...store,
      dailyStats,
      offerStats,
      sourceStats,
      likedKeys
    });

    return { recorded: true, dateKey };
  });
};

// 7C. Record Offer Share (each share tap logs genuine share count)
export const recordAdShare = async ({
  campaignId,
  offerId,
  offerTitle = '',
  sourceRestaurantId,
  sourceRestaurantName = ''
}) => {
  if (!campaignId) return { recorded: false };

  return enqueueStoreMutation(async () => {
    const store = await loadDigitalMarketingStore(false);
    const campaign = (store.campaigns || []).find(c => c.id === campaignId);
    if (!campaign || String(campaign.restaurantId) === String(sourceRestaurantId)) {
      return { recorded: false };
    }

    const tz = campaign.timezone || DEFAULT_TIMEZONE;
    const dateKey = getDateKeyInTimezone(tz);

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const bucket = campDaily[dateKey] || { impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0, follows: 0, visitors: [] };
    campDaily[dateKey] = {
      ...bucket,
      shares: Number(bucket.shares || 0) + 1
    };
    dailyStats[campaignId] = campDaily;

    const offerStats = { ...(store.offerStats || {}) };
    if (offerId) {
      const campOffers = { ...(offerStats[campaignId] || {}) };
      const prevOff = campOffers[offerId] || { title: offerTitle || offerId, impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0 };
      campOffers[offerId] = {
        ...prevOff,
        title: offerTitle || prevOff.title,
        shares: Number(prevOff.shares || 0) + 1
      };
      offerStats[campaignId] = campOffers;
    }

    const srcKey = String(sourceRestaurantId || 'unknown');
    const sourceStats = { ...(store.sourceStats || {}) };
    const campSources = { ...(sourceStats[campaignId] || {}) };
    const prevSrc = campSources[srcKey] || { name: sourceRestaurantName || srcKey, impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0 };
    campSources[srcKey] = {
      ...prevSrc,
      name: sourceRestaurantName || prevSrc.name,
      shares: Number(prevSrc.shares || 0) + 1
    };
    sourceStats[campaignId] = campSources;

    await saveDigitalMarketingStore({
      ...store,
      dailyStats,
      offerStats,
      sourceStats
    });

    return { recorded: true, dateKey };
  });
};

// 7D. Record Restaurant Follow from Sponsored Ad (deduped per campaign+visitorToken)
export const recordAdFollow = async ({
  campaignId,
  sourceRestaurantId,
  sourceRestaurantName = '',
  visitorToken = 'anon_visitor'
}) => {
  if (!campaignId) return { recorded: false };

  return enqueueStoreMutation(async () => {
    const store = await loadDigitalMarketingStore(false);
    const campaign = (store.campaigns || []).find(c => c.id === campaignId);
    if (!campaign || String(campaign.restaurantId) === String(sourceRestaurantId)) {
      return { recorded: false };
    }

    const followKey = `${campaignId}:${String(visitorToken || 'anon').slice(0, 48)}`;
    const followedKeys = { ...(store.followedKeys || {}) };
    if (followedKeys[followKey]) {
      return { recorded: false, alreadyFollowed: true };
    }
    followedKeys[followKey] = 1;

    const tz = campaign.timezone || DEFAULT_TIMEZONE;
    const dateKey = getDateKeyInTimezone(tz);

    const dailyStats = { ...(store.dailyStats || {}) };
    const campDaily = { ...(dailyStats[campaignId] || {}) };
    const bucket = campDaily[dateKey] || { impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0, follows: 0, visitors: [] };
    campDaily[dateKey] = {
      ...bucket,
      follows: Number(bucket.follows || 0) + 1
    };
    dailyStats[campaignId] = campDaily;

    const srcKey = String(sourceRestaurantId || 'unknown');
    const sourceStats = { ...(store.sourceStats || {}) };
    const campSources = { ...(sourceStats[campaignId] || {}) };
    const prevSrc = campSources[srcKey] || { name: sourceRestaurantName || srcKey, impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0, follows: 0 };
    campSources[srcKey] = {
      ...prevSrc,
      name: sourceRestaurantName || prevSrc.name,
      follows: Number(prevSrc.follows || 0) + 1
    };
    sourceStats[campaignId] = campSources;

    await saveDigitalMarketingStore({
      ...store,
      dailyStats,
      sourceStats,
      followedKeys
    });

    return { recorded: true, dateKey };
  });
};

// 8. Get Campaign Performance Analytics (Daily Series, Offer Breakdown, Source Restaurant Breakdown)
export const getCampaignAnalytics = (store, campaign) => {
  if (!campaign) return null;
  const campDaily = store?.dailyStats?.[campaign.id] || {};
  const daysCount = Math.max(1, getCampaignDaysCount(campaign.startDate, campaign.endDate));
  const dailySeries = [];

  if (campaign.startDate) {
    const startMs = Date.parse(`${campaign.startDate}T00:00:00Z`);
    for (let i = 0; i < Math.min(daysCount, 31); i++) {
      const d = new Date(startMs + i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
      const b = campDaily[key] || { impressions: 0, views: 0, clicks: 0, likes: 0, shares: 0, follows: 0 };
      dailySeries.push({
        dateKey: key,
        label,
        impressions: Number(b.impressions || 0),
        views: Number(b.views || 0),
        clicks: Number(b.clicks || 0),
        likes: Number(b.likes || 0),
        shares: Number(b.shares || 0),
        follows: Number(b.follows || 0),
        limit: Number(campaign.dailyImpressionLimit || 0)
      });
    }
  }

  const offerMap = store?.offerStats?.[campaign.id] || {};
  const offerBreakdown = (campaign.offerSnapshots || []).map(snap => {
    const s = offerMap[String(snap.id)] || {};
    const imp = Number(s.impressions || 0);
    const views = Number(s.views || 0);
    const clk = Number(s.clicks || 0);
    const likes = Number(s.likes || 0);
    const shares = Number(s.shares || 0);
    const ctr = imp > 0 ? Number(((clk / imp) * 100).toFixed(1)) : (clk > 0 ? 100 : 0);
    return {
      id: snap.id,
      title: snap.title || s.title || 'Offer',
      impressions: imp,
      views,
      clicks: clk,
      likes,
      shares,
      ctr
    };
  });

  const sourceMap = store?.sourceStats?.[campaign.id] || {};
  const sourceBreakdown = Object.entries(sourceMap).map(([rId, val]) => ({
    restaurantId: rId,
    name: val.name || rId,
    impressions: Number(val.impressions || 0),
    views: Number(val.views || 0),
    clicks: Number(val.clicks || 0),
    likes: Number(val.likes || 0),
    shares: Number(val.shares || 0),
    follows: Number(val.follows || 0)
  })).sort((a, b) => b.impressions - a.impressions);

  return {
    dailySeries,
    offerBreakdown,
    sourceBreakdown
  };
};

// 9. Get Bot-Delivered More Offers Follow Counts for a Restaurant (Total & Today)
export const getRestaurantBotFollowerCounts = async (restaurantId, forceRefresh = false) => {
  if (!restaurantId) return { totalBotFollows: 0, todayBotFollows: 0 };
  try {
    const store = await loadDigitalMarketingStore(forceRefresh);
    const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
    let totalBotFollows = 0;
    let todayBotFollows = 0;

    (store?.campaigns || []).forEach((camp) => {
      if (
        String(camp.restaurantId) === String(restaurantId) &&
        (camp.campaignType || 'more_offers') === 'more_offers'
      ) {
        const campDaily = store?.dailyStats?.[camp.id] || {};
        Object.entries(campDaily).forEach(([dk, bucket]) => {
          const bf = Number(bucket?.botFollows || 0);
          totalBotFollows += bf;
          if (dk === todayKey) {
            todayBotFollows += bf;
          }
        });
      }
    });

    return { totalBotFollows, todayBotFollows };
  } catch (err) {
    console.warn('getRestaurantBotFollowerCounts warning:', err?.message || err);
    return { totalBotFollows: 0, todayBotFollows: 0 };
  }
};
