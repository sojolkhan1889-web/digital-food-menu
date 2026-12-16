// PhoneMenu Digital Ads Request & Unified Restaurant Monitoring Service
// Connects Restaurant Panel "Digital Ads" seamlessly with Existing More Offers & Notification Marketing Engines
// Strictly live Supabase database integration + idempotent approval + zero duplicate counters
import { supabase } from '../../lib/supabaseClient';
import {
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone,
  loadDigitalMarketingStore,
  enrichCampaigns,
  getCampaignAnalytics,
  createOrUpdateMarketingCampaign
} from './digitalMarketingService';
import {
  loadNotificationMarketingStore,
  enrichNotificationCampaigns,
  getNowInDhaka,
  createOrUpdateNotificationCampaign,
  getWeeklyNotificationUsage,
  reserveNotificationSlots,
  releaseNotificationSlots,
  getDhakaWeekStart
} from './notificationMarketingService';
import {
  loadAdsPricingSettings,
  resolvePricingForCurrency
} from './adsPricingService';

const REQUEST_STORE_ROW_ID = 'digital_ad_requests_store_v1';
const LOCAL_REQ_CACHE_KEY = 'phonemenu_digital_ad_requests_v1';
const STORE_TTL_MS = 10000;

let memReqStore = null;
let memReqFetchedAt = 0;
let reqMutationQueue = Promise.resolve();
const autoApproveTimers = new Map();
let isAutoApproveRunning = false;

const AUTO_APPROVE_FREE_NATIVE_DELAY_MS = 20000;

export const isFreeNativeNotificationRequest = (r) =>
  Boolean(
    r &&
    r.channel === 'notification' &&
    (r.audienceType === 'native' || (!r.audienceType && r.audienceTarget !== 'all')) &&
    Number(r.estimatedBudget || 0) === 0
  );

const getAutoApproveDueMs = (r) => {
  if (!r) return NaN;
  if (r.autoApproveAt) return new Date(r.autoApproveAt).getTime();
  const baseMs = new Date(r.submittedAt || r.createdAt || 0).getTime();
  return Number.isNaN(baseMs) ? NaN : baseMs + AUTO_APPROVE_FREE_NATIVE_DELAY_MS;
};

const scheduleAutoApproveTimer = (requestId, delayMs = AUTO_APPROVE_FREE_NATIVE_DELAY_MS) => {
  if (typeof window === 'undefined' || !requestId) return;
  if (autoApproveTimers.has(requestId)) {
    clearTimeout(autoApproveTimers.get(requestId));
  }
  const waitMs = Math.max(0, Number(delayMs || 0));
  const timerId = setTimeout(async () => {
    autoApproveTimers.delete(requestId);
    await processDueAutoApproveFreeNotificationRequests();
  }, waitMs);
  autoApproveTimers.set(requestId, timerId);
};

const schedulePendingAutoApprovals = (requests = []) => {
  const now = Date.now();
  (requests || []).forEach(r => {
    if (r?.status === 'Pending Approval' && isFreeNativeNotificationRequest(r)) {
      const dueMs = getAutoApproveDueMs(r);
      if (!Number.isNaN(dueMs) && dueMs > now) {
        scheduleAutoApproveTimer(r.id, dueMs - now + 100);
      }
    }
  });
};

const enqueueReqMutation = (taskFn) => {
  const next = reqMutationQueue.then(taskFn, taskFn);
  reqMutationQueue = next.catch(() => {});
  return next;
};

const createEmptyRequestsStore = () => ({
  version: 1,
  requests: [],
  activityLogs: []
});

const readLocalReqCache = () => {
  try {
    const raw = localStorage.getItem(LOCAL_REQ_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...createEmptyRequestsStore(), ...parsed };
      }
    }
  } catch {}
  return createEmptyRequestsStore();
};

const writeLocalReqCache = (store) => {
  try {
    localStorage.setItem(LOCAL_REQ_CACHE_KEY, JSON.stringify(store));
  } catch {}
};

export const loadAdRequestsStore = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && memReqStore && (now - memReqFetchedAt < STORE_TTL_MS)) {
    return memReqStore;
  }
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('id, platform_name')
      .eq('id', REQUEST_STORE_ROW_ID)
      .maybeSingle();

    if (!error && data?.platform_name) {
      const parsed = JSON.parse(data.platform_name);
      const merged = { ...createEmptyRequestsStore(), ...parsed };
      memReqStore = merged;
      memReqFetchedAt = now;
      writeLocalReqCache(merged);
      return merged;
    }
  } catch (err) {
    console.warn('Digital ad requests store load warning:', err);
  }
  const fallback = readLocalReqCache();
  memReqStore = fallback;
  memReqFetchedAt = now;
  return fallback;
};

const saveAdRequestsStore = async (store) => {
  const compacted = {
    version: 1,
    requests: Array.isArray(store.requests) ? store.requests.slice(0, 300) : [],
    activityLogs: Array.isArray(store.activityLogs) ? store.activityLogs.slice(0, 150) : []
  };
  memReqStore = compacted;
  memReqFetchedAt = Date.now();
  writeLocalReqCache(compacted);

  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert([{
        id: REQUEST_STORE_ROW_ID,
        platform_name: JSON.stringify(compacted),
        updated_at: new Date().toISOString()
      }]);
    if (error) {
      console.warn('Digital ad requests store save warning:', error);
      return false;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('digital_ad_requests_updated'));
      window.dispatchEvent(new CustomEvent('digital_marketing_updated'));
    }
    return true;
  } catch (err) {
    console.warn('Digital ad requests store save caught:', err);
    return false;
  }
};

export const formatShortPeriod = (start, end) => {
  if (!start && !end) return '—';
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    if (start && end && start !== end) {
      return `${fmt.format(new Date(`${start}T00:00:00`))} – ${fmt.format(new Date(`${end}T00:00:00`))}`;
    }
    const target = start || end;
    return fmt.format(new Date(`${target}T00:00:00`));
  } catch {
    return end && end !== start ? `${start} – ${end}` : (start || end);
  }
};

export const addDaysToDateKey = (dateKey, daysToAdd) => {
  if (!dateKey) return '';
  const ms = Date.parse(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(ms)) return dateKey;
  return new Date(ms + daysToAdd * 86400000).toISOString().slice(0, 10);
};

// 1. Restaurant Owner: Submit / Save Draft Ad Request (V2 Notification Quota & Atomic Slot Reservation)
export const submitAdRequest = async ({
  existingId = null,
  restaurantId,
  restaurantName,
  restaurantSlug = '',
  restaurantLogo = '',
  currency = '৳',
  channel = 'more_offers', // 'more_offers' | 'notification'
  campaignName,
  selectedOffers = [],
  preferredStartDate,
  durationDays = 7,
  preferredSendTime = '18:00',
  audienceTarget = 'native',
  audienceType = null, // 'native' | 'paid'
  dailyBudget = 500,
  pricingMode = 'custom',
  packageId = null,
  packageName = '',
  packageVersion = 1,
  sendingSessions = 1,
  audienceLimitPerSession = 0,
  maxNotifications = 0,
  ratePerNotification = 0.5,
  scheduledWeekStart = '',
  selectedSlots = [],
  estimatedBudgetOverride = null,
  estimatedImpressions = null,
  notes = '',
  mode = 'submit' // 'draft' | 'submit'
}) => {
  if (!restaurantId) throw new Error('Restaurant identity is required.');
  return enqueueReqMutation(async () => {
    const store = await loadAdRequestsStore(true);
    const nowIso = new Date().toISOString();
    const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
    const startKey = preferredStartDate || todayKey;
    const cleanDuration = channel === 'notification' ? 1 : Math.max(1, Number(durationDays || 7));
    const endKey = channel === 'notification' ? startKey : addDaysToDateKey(startKey, cleanDuration - 1);
    const cleanDaily = Math.max(0, Number(dailyBudget || 0));

    const existing = existingId
      ? (store.requests || []).find(r => r.id === existingId && String(r.restaurantId) === String(restaurantId))
      : null;

    if (mode === 'submit' && existing && !['Draft', 'Changes Requested'].includes(existing.status)) {
      throw new Error('This ad request has already been submitted.');
    }

    if (mode === 'submit' && channel === 'more_offers' && pricingMode === 'custom') {
      const pricingData = await loadAdsPricingSettings(true);
      const resolvedPricing = resolvePricingForCurrency(pricingData, currency);
      const minDaily = Number(resolvedPricing?.rates?.minDailyBudget || 0);
      if (minDaily > 0 && cleanDaily < minDaily) {
        const sym = resolvedPricing?.currencyMeta?.symbol || currency || '৳';
        throw new Error(`Minimum daily budget is ${sym}${minDaily.toLocaleString('en-US')}. Please enter at least ${sym}${minDaily.toLocaleString('en-US')} or select an ad package.`);
      }
    }

    const effAudienceType = channel === 'notification'
      ? (audienceType || (audienceTarget === 'all' ? 'paid' : 'native'))
      : 'cross_restaurant';
    const isNotifPaid = channel === 'notification' && effAudienceType === 'paid';
    const effAudienceTarget = channel === 'notification'
      ? (isNotifPaid ? 'all' : 'native')
      : 'cross_restaurant';

    const cleanWeekStart = channel === 'notification'
      ? (scheduledWeekStart ? getDhakaWeekStart(scheduledWeekStart) : getDhakaWeekStart(startKey))
      : '';

    const normalizedSlots = (Array.isArray(selectedSlots) ? selectedSlots : []).map(s => {
      if (typeof s === 'string') {
        const [dk, t24] = s.split('_');
        return { slotId: s, dateKey: dk || '', time24: t24 || '' };
      }
      return {
        slotId: s.slotId || `${s.dateKey}_${s.time24}`,
        dateKey: s.dateKey,
        time24: s.time24
      };
    });

    const cleanSessionsCount = channel === 'notification'
      ? (isNotifPaid ? Math.max(1, Number(sendingSessions || normalizedSlots.length || 1)) : 1)
      : 1;

    const year = todayKey.slice(0, 4);
    const nextNum = (store.requests || []).length + 1;
    const reqId = existing?.id || `REQ-${year}-${String(nextNum).padStart(3, '0')}`;
    const nextStatus = mode === 'draft' ? 'Draft' : 'Pending Approval';

    // V2 Notification Request Quota & Atomic Slot Reservation (ONLY on submit, never on draft)
    if (mode === 'submit' && channel === 'notification') {
      const otherRequests = (store.requests || []).filter(r => r.id !== reqId);
      const usage = await getWeeklyNotificationUsage(restaurantId, cleanWeekStart, otherRequests, true);

      if (!isNotifPaid) {
        if (usage.free.available < 1) {
          throw new Error('Weekly free sending limit reached for this week. Select All Followers (Paid) or schedule for next week.');
        }
        const freeDailyLimit = Number(usage.free.dailyLimit ?? 1);
        const usedOnDate = Number(usage.free.usedByDate?.[startKey] || 0);
        if (freeDailyLimit > 0 && usedOnDate >= freeDailyLimit) {
          throw new Error(`Daily free sending limit (${freeDailyLimit} session/day) already used for ${startKey}. Please choose another day.`);
        }
      } else {
        if (!packageId) {
          throw new Error('Please select a Notification Package.');
        }
        if (usage.paid.available < cleanSessionsCount) {
          throw new Error(`Weekly paid sending limit exceeded (${usage.paid.available} sessions left, ${cleanSessionsCount} required).`);
        }
        if (normalizedSlots.length !== cleanSessionsCount) {
          throw new Error(`Please select ${cleanSessionsCount} available sending ${cleanSessionsCount === 1 ? 'slot' : 'slots'}.`);
        }
        await reserveNotificationSlots({
          weekStart: cleanWeekStart,
          slotIds: normalizedSlots.map(s => s.slotId),
          restaurantId,
          requestId: reqId,
          status: 'Reserved'
        });
      }
    }

    const estimatedBudget = channel === 'notification'
      ? (isNotifPaid ? Math.max(0, Number(estimatedBudgetOverride ?? 0)) : 0)
      : ((estimatedBudgetOverride !== null && estimatedBudgetOverride !== undefined)
        ? Math.max(0, Number(estimatedBudgetOverride))
        : cleanDaily * cleanDuration);

    const sanitizedOffers = (selectedOffers || []).map(off => ({
      id: String(off.id),
      title: off.title || 'Featured Offer',
      title_bn: off.title_bn || off.title_native || '',
      price: Number(off.price || 0),
      originalPrice: off.originalPrice || null,
      image: (typeof off.image === 'string' && !off.image.startsWith('data:')) ? off.image : '',
      foodId: String(off.foodId || ''),
      badge: off.badge || '',
      subtitle: off.subtitle || ''
    }));

    const firstSlot = normalizedSlots[0] || null;
    const record = {
      id: reqId,
      restaurantId: String(restaurantId),
      restaurantName: restaurantName || 'Restaurant',
      restaurantSlug: restaurantSlug || '',
      restaurantLogo: (typeof restaurantLogo === 'string' && !restaurantLogo.startsWith('data:')) ? restaurantLogo : '',
      currency: currency || '৳',
      channel,
      campaignName: (campaignName || `${restaurantName || 'Restaurant'} Promo`).trim(),
      selectedOffers: sanitizedOffers,
      preferredStartDate: isNotifPaid && firstSlot?.dateKey ? firstSlot.dateKey : startKey,
      preferredEndDate: isNotifPaid && normalizedSlots.length > 0
        ? normalizedSlots[normalizedSlots.length - 1].dateKey
        : endKey,
      durationDays: cleanDuration,
      preferredSendTime: channel === 'notification'
        ? (isNotifPaid && firstSlot?.time24 ? firstSlot.time24 : (preferredSendTime || '18:00'))
        : '',
      audienceTarget: effAudienceTarget,
      audienceType: effAudienceType,
      dailyBudget: channel === 'notification' ? 0 : cleanDaily,
      estimatedBudget,
      pricingMode: channel === 'notification' ? (isNotifPaid ? 'package' : 'free') : (pricingMode || 'custom'),
      packageId: channel === 'notification' ? (isNotifPaid ? packageId : null) : (packageId || null),
      packageName: channel === 'notification' ? (isNotifPaid ? packageName : 'Free') : (packageName || ''),
      packageVersion: channel === 'notification' && isNotifPaid ? Number(packageVersion || 1) : null,
      sendingSessions: cleanSessionsCount,
      audienceLimitPerSession: isNotifPaid ? Number(audienceLimitPerSession || 0) : null,
      maxNotifications: channel === 'notification'
        ? (isNotifPaid ? Number(maxNotifications || cleanSessionsCount * Number(audienceLimitPerSession || 0)) : null)
        : null,
      ratePerNotification: isNotifPaid ? Number(ratePerNotification ?? 0.5) : 0,
      scheduledWeekStart: cleanWeekStart,
      selectedSlots: isNotifPaid ? normalizedSlots : [],
      estimatedImpressions: estimatedImpressions !== null && estimatedImpressions !== undefined ? Number(estimatedImpressions) : null,
      notes: (notes || '').trim(),
      status: nextStatus,
      adminNotes: existing?.adminNotes || '',
      rejectionReason: '',
      proposedChanges: null,
      approvedCampaignId: existing?.approvedCampaignId || null,
      paymentStatus: isNotifPaid ? (existing?.paymentStatus || 'unpaid') : (channel === 'notification' ? 'free' : (existing?.paymentStatus || 'unpaid')),
      autoApproveAt: (mode === 'submit' && channel === 'notification' && !isNotifPaid)
        ? new Date(Date.now() + AUTO_APPROVE_FREE_NATIVE_DELAY_MS).toISOString()
        : null,
      submittedAt: mode === 'draft' ? (existing?.submittedAt || null) : nowIso,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso
    };

    const nextRequests = existing
      ? (store.requests || []).map(r => (r.id === reqId ? record : r))
      : [record, ...(store.requests || [])];

    await saveAdRequestsStore({
      ...store,
      requests: nextRequests,
      activityLogs: [
        {
          id: `rlog_${Date.now()}`,
          requestId: reqId,
          restaurantId: String(restaurantId),
          action: mode === 'draft' ? 'Saved Ad Request Draft' : 'Submitted Ad Request for Approval',
          actor: restaurantName || 'Restaurant Owner',
          createdAt: nowIso
        },
        ...(store.activityLogs || [])
      ]
    });

    if (record.autoApproveAt) {
      scheduleAutoApproveTimer(record.id, AUTO_APPROVE_FREE_NATIVE_DELAY_MS);
    }

    return record;
  });
};

// 2. Restaurant Owner: Accept or Cancel after Super Admin "Changes Requested" / Cancel Pending
export const restaurantRespondToAdRequest = async (requestId, restaurantId, action = 'cancel') => {
  return enqueueReqMutation(async () => {
    const store = await loadAdRequestsStore(true);
    const nowIso = new Date().toISOString();
    let updated = null;

    const nextRequests = (store.requests || []).map(r => {
      if (r.id !== requestId || String(r.restaurantId) !== String(restaurantId)) return r;
      if (r.status === 'Approved') return r; // Locked once approved

      if (action === 'accept_changes' && r.status === 'Changes Requested') {
        const patch = r.proposedChanges || {};
        updated = {
          ...r,
          ...patch,
          proposedChanges: null,
          status: 'Pending Approval',
          updatedAt: nowIso
        };
      } else if (action === 'cancel') {
        updated = {
          ...r,
          status: 'Cancelled',
          updatedAt: nowIso
        };
      } else {
        return r;
      }
      return updated;
    });

    if (updated) {
      if (action === 'cancel' && updated.channel === 'notification') {
        await releaseNotificationSlots({ requestId });
      }
      await saveAdRequestsStore({
        ...store,
        requests: nextRequests,
        activityLogs: [
          {
            id: `rlog_${Date.now()}`,
            requestId,
            restaurantId: String(restaurantId),
            action: action === 'accept_changes' ? 'Restaurant accepted revised terms' : 'Restaurant cancelled request',
            actor: 'Restaurant Owner',
            createdAt: nowIso
          },
          ...(store.activityLogs || [])
        ]
      });
    }
    return updated;
  });
};

// 3. Super Admin: Load All Ad Requests (also processes due 10s Free Native auto-approvals)
export const processDueAutoApproveFreeNotificationRequests = async () => {
  if (isAutoApproveRunning) return [];
  isAutoApproveRunning = true;
  const approvedIds = [];
  try {
    const store = await loadAdRequestsStore(true);
    const now = Date.now();
    const dueRequests = (store.requests || []).filter(r => {
      if (r?.status !== 'Pending Approval') return false;
      if (!isFreeNativeNotificationRequest(r)) return false;
      const dueMs = getAutoApproveDueMs(r);
      return !Number.isNaN(dueMs) && now >= dueMs;
    });

    for (const r of dueRequests) {
      try {
        await approveAdRequest({
          requestId: r.id,
          deliveryType: 'schedule',
          scheduledDate: r.preferredStartDate,
          scheduledTime: r.preferredSendTime || '18:00',
          audienceTarget: 'native',
          campaignFee: 0,
          paymentStatus: 'free',
          paymentMethod: 'Free',
          adminNotes: 'Auto-approved after 20s (My Followers Free)'
        });
        approvedIds.push(r.id);
      } catch (err) {
        console.warn(`Auto-approve failed for ${r.id}:`, err);
      }
    }
  } finally {
    isAutoApproveRunning = false;
  }
  return approvedIds;
};

export const getAllAdRequests = async (forceRefresh = false) => {
  let store = await loadAdRequestsStore(forceRefresh);
  const now = Date.now();
  const hasDue = (store.requests || []).some(
    r => r?.status === 'Pending Approval' && isFreeNativeNotificationRequest(r) && now >= getAutoApproveDueMs(r)
  );
  if (hasDue) {
    const ran = await processDueAutoApproveFreeNotificationRequests();
    if (ran.length > 0) {
      store = await loadAdRequestsStore(true);
    }
  }
  schedulePendingAutoApprovals(store.requests || []);
  return {
    requests: [...(store.requests || [])].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)),
    activityLogs: store.activityLogs || []
  };
};

// 4. Super Admin: Edit Request Terms & Request Confirmation (or update before approval)
export const updateAdRequestByAdmin = async (requestId, {
  campaignName,
  preferredStartDate,
  durationDays,
  dailyBudget,
  estimatedBudget,
  adminNotes = '',
  requestOwnerConfirmation = true
}) => {
  return enqueueReqMutation(async () => {
    const store = await loadAdRequestsStore(true);
    const nowIso = new Date().toISOString();
    let updated = null;

    const nextRequests = (store.requests || []).map(r => {
      if (r.id !== requestId) return r;
      const startKey = preferredStartDate || r.preferredStartDate;
      const cleanDur = r.channel === 'notification' ? 1 : Math.max(1, Number(durationDays || r.durationDays || 7));
      const endKey = r.channel === 'notification' ? startKey : addDaysToDateKey(startKey, cleanDur - 1);
      const cleanDaily = dailyBudget !== undefined ? Number(dailyBudget) : Number(r.dailyBudget || 0);
      const nextEst = estimatedBudget !== undefined
        ? Number(estimatedBudget)
        : (r.channel === 'notification' ? cleanDaily : cleanDaily * cleanDur);

      const proposedChanges = {
        campaignName: campaignName || r.campaignName,
        preferredStartDate: startKey,
        preferredEndDate: endKey,
        durationDays: cleanDur,
        dailyBudget: cleanDaily,
        estimatedBudget: nextEst
      };

      updated = {
        ...r,
        ...(requestOwnerConfirmation ? { proposedChanges, status: 'Changes Requested' } : proposedChanges),
        adminNotes: adminNotes || r.adminNotes,
        updatedAt: nowIso
      };
      return updated;
    });

    if (updated) {
      await saveAdRequestsStore({
        ...store,
        requests: nextRequests,
        activityLogs: [
          {
            id: `rlog_${Date.now()}`,
            requestId,
            restaurantId: updated.restaurantId,
            action: requestOwnerConfirmation ? 'Super Admin proposed term changes' : 'Super Admin edited request details',
            actor: 'Super Admin',
            createdAt: nowIso
          },
          ...(store.activityLogs || [])
        ]
      });
    }
    return updated;
  });
};

// 5. Super Admin: Reject Ad Request with Reason
export const rejectAdRequest = async (requestId, rejectionReason = '') => {
  return enqueueReqMutation(async () => {
    const store = await loadAdRequestsStore(true);
    const nowIso = new Date().toISOString();
    let updated = null;

    const nextRequests = (store.requests || []).map(r => {
      if (r.id !== requestId || r.status === 'Approved') return r;
      updated = {
        ...r,
        status: 'Rejected',
        rejectionReason: (rejectionReason || 'Request declined by platform administrator.').trim(),
        updatedAt: nowIso
      };
      return updated;
    });

    if (updated) {
      if (updated.channel === 'notification') {
        await releaseNotificationSlots({ requestId });
      }
      await saveAdRequestsStore({
        ...store,
        requests: nextRequests,
        activityLogs: [
          {
            id: `rlog_${Date.now()}`,
            requestId,
            restaurantId: updated.restaurantId,
            action: `Rejected: ${updated.rejectionReason}`,
            actor: 'Super Admin',
            createdAt: nowIso
          },
          ...(store.activityLogs || [])
        ]
      });
    }
    return updated;
  });
};

// 6. Super Admin: Idempotent Approve & Launch into Existing Marketing Engine (More Offers / Notification)
export const approveAdRequest = async ({
  requestId,
  dailyImpressionLimit = 1000,
  startDate,
  endDate,
  deliveryType = 'now',
  scheduledDate,
  scheduledTime = '18:00',
  audienceTarget = 'native',
  campaignFee,
  paymentStatus = 'verified_paid', // 'verified_paid' | 'unpaid' | 'free'
  paymentMethod = 'bKash',
  transactionRef = '',
  adminNotes = ''
}) => {
  if (!requestId) throw new Error('Request ID is required.');

  const store = await loadAdRequestsStore(true);
  const req = (store.requests || []).find(r => r.id === requestId);
  if (!req) throw new Error('Ad request not found.');

  // Idempotency guard: prevent creating duplicate campaigns if clicked twice
  if (req.status === 'Approved' && req.approvedCampaignId) {
    return { request: req, campaignId: req.approvedCampaignId, duplicatePrevented: true };
  }

  const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
  const isFree = paymentStatus === 'free';
  const isVerifiedPaid = isFree || paymentStatus === 'verified_paid';

  // If paid request isn't verified paid yet, mark Awaiting Payment instead of launching unpaid ad
  if (!isVerifiedPaid) {
    return enqueueReqMutation(async () => {
      const latest = await loadAdRequestsStore(true);
      const nowIso = new Date().toISOString();
      let updated = null;
      const nextRequests = (latest.requests || []).map(r => {
        if (r.id !== requestId) return r;
        updated = {
          ...r,
          status: 'Awaiting Payment',
          paymentStatus: 'unpaid',
          adminNotes: adminNotes || 'Awaiting verified campaign payment before launch.',
          updatedAt: nowIso
        };
        return updated;
      });
      await saveAdRequestsStore({ ...latest, requests: nextRequests });
      return { request: updated, campaignId: null, awaitingPayment: true };
    });
  }

  // Build & launch campaign in the existing engine
  let createdCampaign = null;
  const effectiveFee = isFree ? 0 : Math.max(0, Number(campaignFee ?? req.estimatedBudget ?? 0));

  if (req.channel === 'more_offers') {
    const sDate = startDate || req.preferredStartDate || todayKey;
    const eDate = endDate || req.preferredEndDate || addDaysToDateKey(sDate, Math.max(0, Number(req.durationDays || 7) - 1));
    createdCampaign = await createOrUpdateMarketingCampaign({
      campaignType: 'more_offers',
      restaurantId: req.restaurantId,
      restaurantName: req.restaurantName,
      restaurantSlug: req.restaurantSlug,
      restaurantLogo: req.restaurantLogo,
      currency: req.currency || '৳',
      campaignName: req.campaignName,
      selectedOfferIds: (req.selectedOffers || []).map(o => o.id),
      selectedOfferSnapshots: (req.selectedOffers || []).map(o => ({
        id: o.id,
        title: o.title,
        price: Number(o.price || 0),
        oldPrice: o.originalPrice || null
      })),
      dailyImpressionLimit: Math.max(1, Number(dailyImpressionLimit || 1000)),
      startDate: sDate,
      endDate: eDate,
      timezone: DEFAULT_TIMEZONE,
      campaignFee: effectiveFee,
      paymentStatus: 'verified_paid',
      paymentMethod: isFree ? 'Free' : (paymentMethod || 'Manual'),
      transactionRef: transactionRef || `REQ-${req.id}`,
      paymentNotes: adminNotes || `Approved from Restaurant Ad Request ${req.id}`,
      campaignSource: 'restaurant_request',
      requestId: req.id,
      actionType: 'launch'
    });

    // Attach campaignSource & requestId metadata onto saved campaign cleanly
    if (createdCampaign?.id) {
      const dmStore = await loadDigitalMarketingStore(true);
      const patchedCampaigns = (dmStore.campaigns || []).map(c =>
        c.id === createdCampaign.id
          ? { ...c, campaignSource: 'restaurant_request', requestId: req.id }
          : c
      );
      await supabase.from('platform_settings').upsert([{
        id: 'digital_marketing_store_v1',
        platform_name: JSON.stringify({ ...dmStore, campaigns: patchedCampaigns }),
        updated_at: new Date().toISOString()
      }]);
    }
  } else if (req.channel === 'notification') {
    const primaryOffer = (req.selectedOffers || [])[0] || null;
    const { dateKey: dhakaToday } = getNowInDhaka();
    const isNativeReq = (req.audienceType === 'native' || (!req.audienceType && req.audienceTarget !== 'all')) && isFree;
    const isPaidNotif = !isNativeReq && (req.audienceType === 'paid' || req.audienceTarget === 'all' || !isFree);
    const targetDate = scheduledDate || req.preferredStartDate || dhakaToday;
    const reqSessions = isPaidNotif ? Math.max(1, Number(req.sendingSessions || req.selectedSlots?.length || 1)) : 1;
    const effDelivery = isPaidNotif && reqSessions > 1
      ? 'schedule'
      : (deliveryType === 'now'
        ? 'now'
        : (targetDate > dhakaToday ? 'schedule' : (deliveryType || 'schedule')));

    createdCampaign = await createOrUpdateNotificationCampaign({
      restaurantId: req.restaurantId,
      restaurantName: req.restaurantName,
      restaurantSlug: req.restaurantSlug,
      restaurantLogo: req.restaurantLogo,
      currency: req.currency || '৳',
      campaignName: req.campaignName,
      offerId: primaryOffer?.id || '',
      offerSnapshot: primaryOffer,
      audienceType: isPaidNotif ? 'paid' : 'native',
      audienceTarget: isPaidNotif ? 'all' : 'native',
      packageId: isPaidNotif ? req.packageId : null,
      packageName: isPaidNotif ? req.packageName : 'Free Native',
      packageVersion: isPaidNotif ? (req.packageVersion || 1) : 1,
      sendingSessionsLimit: reqSessions,
      audienceLimitPerSession: isPaidNotif ? Number(req.audienceLimitPerSession || 0) : 0,
      ratePerNotification: isPaidNotif ? Number(req.ratePerNotification ?? 0.5) : 0,
      scheduledWeekStart: req.scheduledWeekStart || getDhakaWeekStart(targetDate),
      selectedSlots: isPaidNotif ? (req.selectedSlots || []) : [],
      deliveryType: effDelivery,
      scheduledDate: targetDate,
      scheduledTime: scheduledTime || req.preferredSendTime || '18:00',
      frequencyLimit: 1,
      billingType: isPaidNotif ? 'paid' : 'free',
      campaignFee: isPaidNotif ? effectiveFee : 0,
      paymentStatus: isPaidNotif ? 'verified_paid' : 'not_required',
      paymentMethod: isPaidNotif ? (paymentMethod || 'Manual') : 'Free',
      transactionRef: transactionRef || `REQ-${req.id}`,
      paymentNotes: adminNotes || `Approved from Restaurant Ad Request ${req.id}`,
      campaignSource: 'restaurant_request',
      requestId: req.id,
      actorRole: 'super_admin',
      actionType: 'launch'
    });
  }

  // Finalize request status -> Approved inside atomic mutation lock
  return enqueueReqMutation(async () => {
    const latest = await loadAdRequestsStore(true);
    const nowIso = new Date().toISOString();
    let finalReq = null;
    const nextRequests = (latest.requests || []).map(r => {
      if (r.id !== requestId) return r;
      finalReq = {
        ...r,
        status: 'Approved',
        approvedCampaignId: createdCampaign?.id || null,
        paymentStatus: isFree ? 'free' : 'verified_paid',
        finalFee: effectiveFee,
        adminNotes: adminNotes || r.adminNotes,
        updatedAt: nowIso
      };
      return finalReq;
    });

    await saveAdRequestsStore({
      ...latest,
      requests: nextRequests,
      activityLogs: [
        {
          id: `rlog_${Date.now()}`,
          requestId,
          restaurantId: req.restaurantId,
          action: `Approved & Created Campaign ${createdCampaign?.id || ''}`,
          actor: 'Super Admin',
          createdAt: nowIso
        },
        ...(latest.activityLogs || [])
      ]
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('notification_marketing_updated'));
      window.dispatchEvent(new CustomEvent('digital_marketing_updated'));
    }

    return { request: finalReq, campaignId: createdCampaign?.id || null };
  });
};

// 7. Restaurant Owner: Unified Digital Ads Overview (Reads directly from Existing Marketing Engines)
export const getRestaurantDigitalAdsOverview = async (restaurantId, forceRefresh = false) => {
  if (!restaurantId) {
    return {
      kpis: {
        activeAds: 0,
        pendingRequests: 0,
        todayOfferViews: 0,
        todayOfferViewsDelta: null,
        todayAdClicks: 0,
        todayAdClicksDelta: null,
        totalReach: 0,
        restaurantsReached: 0
      },
      campaigns: [],
      requests: [],
      snapshot: {
        moreOffers: { views: 0, impressions: 0, clicks: 0, ctr: null },
        notifications: { views: 0, sent: 0, clicks: 0, ctr: null }
      }
    };
  }

  let [reqStore, dmStore, notifStore] = await Promise.all([
    loadAdRequestsStore(forceRefresh),
    loadDigitalMarketingStore(forceRefresh),
    loadNotificationMarketingStore(forceRefresh)
  ]);

  const nowMs = Date.now();
  const hasDueAutoApprove = (reqStore.requests || []).some(
    r =>
      String(r.restaurantId) === String(restaurantId) &&
      r?.status === 'Pending Approval' &&
      isFreeNativeNotificationRequest(r) &&
      nowMs >= getAutoApproveDueMs(r)
  );
  if (hasDueAutoApprove) {
    const ran = await processDueAutoApproveFreeNotificationRequests();
    if (ran.length > 0) {
      [reqStore, notifStore] = await Promise.all([
        loadAdRequestsStore(true),
        loadNotificationMarketingStore(true)
      ]);
    }
  }
  schedulePendingAutoApprovals(
    (reqStore.requests || []).filter(r => String(r.restaurantId) === String(restaurantId))
  );

  const restoKey = String(restaurantId);
  const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
  const yesterdayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(Date.now() - 86400000));

  // Own requests only (strict tenant isolation)
  const myRequests = (reqStore.requests || [])
    .filter(r => String(r.restaurantId) === restoKey)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

  // Unify BOTH restaurant_request AND admin_direct campaigns belonging to this restaurant
  const enrichedMore = enrichCampaigns(dmStore)
    .filter(c => String(c.restaurantId) === restoKey && c.effectiveStatus !== 'Draft');

  const enrichedNotif = enrichNotificationCampaigns(notifStore)
    .filter(c => String(c.restaurantId) === restoKey && c.status !== 'Draft');

  const unifiedCampaigns = [];
  const uniqueReachActors = new Set();
  const reachedPartnerRestoIds = new Set();
  let todayOfferViews = 0;
  let yesterdayOfferViews = 0;
  let todayAdClicks = 0;
  let yesterdayAdClicks = 0;

  // Map More Offers Campaigns
  enrichedMore.forEach(c => {
    const analytics = getCampaignAnalytics(dmStore, c);
    const campDaily = dmStore.dailyStats?.[c.id] || {};
    const yBucket = campDaily[yesterdayKey] || {};
    const tBucket = campDaily[todayKey] || {};

    todayOfferViews += Number(tBucket.views || 0);
    yesterdayOfferViews += Number(yBucket.views || 0);
    todayAdClicks += Number(tBucket.clicks || 0);
    yesterdayAdClicks += Number(yBucket.clicks || 0);

    Object.values(campDaily).forEach(b => {
      if (Array.isArray(b?.visitors)) {
        b.visitors.forEach(v => uniqueReachActors.add(String(v)));
      }
    });

    (analytics?.sourceBreakdown || []).forEach(src => {
      if (src.restaurantId && Number(src.impressions || 0) > 0) {
        reachedPartnerRestoIds.add(String(src.restaurantId));
      }
    });

    // Zero out stats pre-start if Scheduled (per PDF rule)
    const isScheduled = c.effectiveStatus === 'Scheduled';

    unifiedCampaigns.push({
      id: c.id,
      channel: 'more_offers',
      channelLabel: 'More Offers',
      campaignName: c.campaignName || 'More Offers Ad',
      status: c.effectiveStatus,
      periodLabel: formatShortPeriod(c.startDate, c.endDate),
      startDate: c.startDate,
      endDate: c.endDate,
      primaryVolumeLabel: 'Impressions',
      primaryVolume: isScheduled ? 0 : c.totalImpressions,
      offerViews: isScheduled ? 0 : c.totalViews,
      clicks: isScheduled ? 0 : c.totalClicks,
      likes: isScheduled ? 0 : Number(c.totalLikes || 0),
      shares: isScheduled ? 0 : Number(c.totalShares || 0),
      follows: isScheduled ? 0 : Number(c.totalFollows || 0),
      ctr: isScheduled ? null : c.ctr,
      ctrLabel: 'Clicks / Impressions',
      campaignFee: Number(c.campaignFee || 0),
      currency: c.restaurantCurrency || '৳',
      paymentStatus: c.paymentStatus || 'verified_paid',
      campaignSource: c.campaignSource || 'admin_direct',
      requestId: c.requestId || null,
      selectedOffers: c.offerSnapshots || [],
      dailyStatsMap: campDaily,
      analytics: {
        dailySeries: isScheduled ? [] : (analytics?.dailySeries || []),
        whereAppeared: (analytics?.sourceBreakdown || []).map(s => ({
          restaurantId: s.restaurantId,
          name: s.name,
          impressions: s.impressions,
          views: s.views,
          likes: Number(s.likes || 0),
          shares: Number(s.shares || 0)
        }))
      },
      createdAt: c.createdAt
    });
  });

  // Map Notification Marketing Campaigns (sanitize out phone/customer IDs/tokens per PDF privacy rule)
  const tokensList = Object.values(notifStore.trackingTokens || {});
  enrichedNotif.forEach(c => {
    const campDaily = notifStore.dailyStats?.[c.id] || {};
    const yBucket = campDaily[yesterdayKey] || {};
    const tBucket = campDaily[todayKey] || {};

    todayOfferViews += Number(c.todayOfferViews || tBucket.offerViews || 0);
    yesterdayOfferViews += Number(yBucket.offerViews || 0);
    todayAdClicks += Number(c.todayClicks || tBucket.clicks || 0);
    yesterdayAdClicks += Number(yBucket.clicks || 0);

    tokensList.forEach(t => {
      if (t.campaignId === c.id && t.recipientId) {
        uniqueReachActors.add(String(t.recipientId));
      }
    });

    const isScheduled = c.status === 'Scheduled' || c.status === 'Awaiting Approval';
    const sent = isScheduled ? 0 : Number(c.metrics?.sent || 0);
    const offerViews = isScheduled ? 0 : Number(c.metrics?.offerViews || c.metrics?.opened || 0);
    const clicks = isScheduled ? 0 : Number(c.metrics?.clicks || 0);

    // Build clean daily time-series from dailyStats (or single dispatch day)
    const seriesKeys = Object.keys(campDaily).sort();
    const dailySeries = isScheduled ? [] : (seriesKeys.length > 0 ? seriesKeys : (c.scheduledDate ? [c.scheduledDate] : [])).map(dk => {
      const b = campDaily[dk] || {};
      const label = (() => {
        try {
          return new Date(`${dk}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
        } catch {
          return dk;
        }
      })();
      return {
        dateKey: dk,
        label,
        impressions: Number(b.sent || 0),
        views: Number(b.offerViews || b.opened || 0),
        clicks: Number(b.clicks || 0)
      };
    });

    unifiedCampaigns.push({
      id: c.id,
      channel: 'notification',
      channelLabel: 'Notification',
      campaignName: c.campaignName || c.offerSnapshot?.title || 'Notification Ad',
      audienceType: c.audienceType || (c.billingType === 'free' ? 'native' : 'paid'),
      packageName: c.packageName || (c.billingType === 'free' ? 'Free Native' : 'Package'),
      sendingSessionsLimit: c.sendingSessionsLimit || (c.sessions?.length || 1),
      sessions: Array.isArray(c.sessions) ? c.sessions : [],
      status: c.status,
      periodLabel: formatShortPeriod(c.scheduledDate, c.scheduledDate),
      startDate: c.scheduledDate,
      endDate: c.scheduledDate,
      primaryVolumeLabel: 'Sent',
      primaryVolume: sent,
      offerViews,
      clicks,
      ctr: isScheduled ? null : c.ctr,
      ctrLabel: 'Sent-based CTR',
      campaignFee: Number(c.maxBudget ?? c.campaignFee ?? 0),
      maxBudget: Number(c.maxBudget ?? c.campaignFee ?? 0),
      actualSpent: Number(c.actualSpent ?? 0),
      unusedBudgetReturned: Number(c.unusedBudgetReturned ?? 0),
      currency: c.restaurantCurrency || '৳',
      paymentStatus: c.billingType === 'free' ? 'free' : (c.paymentStatus || 'unpaid'),
      campaignSource: c.campaignSource || 'admin_direct',
      requestId: c.requestId || null,
      selectedOffers: c.offerSnapshot ? [c.offerSnapshot] : [],
      dailyStatsMap: campDaily,
      analytics: {
        dailySeries,
        whereAppeared: []
      },
      createdAt: c.createdAt
    });
  });

  unifiedCampaigns.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const activeAdsCount = unifiedCampaigns.filter(c => c.status === 'Running' || c.status === 'Sending').length;
  const pendingRequestsCount = myRequests.filter(r =>
    r.status === 'Pending Approval' || r.status === 'Changes Requested' || r.status === 'Awaiting Payment'
  ).length;

  // Genuine historical delta (null if yesterday was 0 so we never fake "+24% vs yesterday")
  const computePctDelta = (todayVal, yestVal) => {
    if (yestVal <= 0) return null;
    const pct = Math.round(((todayVal - yestVal) / yestVal) * 100);
    return pct;
  };

  return {
    kpis: {
      activeAds: activeAdsCount,
      pendingRequests: pendingRequestsCount,
      todayOfferViews,
      todayOfferViewsDelta: computePctDelta(todayOfferViews, yesterdayOfferViews),
      todayAdClicks,
      todayAdClicksDelta: computePctDelta(todayAdClicks, yesterdayAdClicks),
      totalReach: uniqueReachActors.size,
      restaurantsReached: reachedPartnerRestoIds.size
    },
    campaigns: unifiedCampaigns,
    requests: myRequests
  };
};
