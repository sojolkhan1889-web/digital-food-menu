import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Download,
  Eye,
  Globe,
  Info,
  Layers,
  List,
  Megaphone,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  Utensils,
  Wallet,
  X,
  Zap
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import { DEFAULT_TIMEZONE, getRestaurantFeaturedSliders } from './digitalMarketingService';
import TablePagination from '../components/TablePagination';
import { processDueAutoApproveFreeNotificationRequests } from './digitalAdsRequestService';
import {
  createDefaultAdsPricingSettings,
  loadAdsPricingSettings,
  resolvePricingForCurrency
} from './adsPricingService';
import {
  buildDefaultNotificationContent,
  createDefaultNotificationSettings,
  createOrUpdateNotificationCampaign,
  fetchNotificationAudienceStats,
  fetchNotificationMarketingOverview,
  findNextAvailableWeek,
  formatTime12h,
  getDhakaWeekStart,
  getNotificationSettings,
  getNotificationWeeksList,
  getNowInDhaka,
  getRestaurantNotificationLimit,
  getWeeklyNotificationUsage,
  getWeeklySlotAvailability,
  processDueNativeNotificationQueue,
  processDueScheduledNotificationCampaigns,
  restoreDefaultRestaurantNotificationLimit,
  updateNotificationCampaignStatus,
  updateRestaurantNotificationLimit
} from './notificationMarketingService';

const STATUS_BADGE_MAP = {
  Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  'Awaiting Approval': 'bg-amber-50 text-amber-800 border-amber-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Running: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Sending: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Queued: 'bg-amber-50 text-amber-800 border-amber-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200'
};

const TARGET_LABELS = {
  native: 'My Followers',
  all: 'All Followers',
  en: 'English Users',
  bn: 'Bangla Users',
  recent: 'Recent Followers (30d)',
  inactive: 'Inactive Followers (30d)'
};

const NOTIFICATION_LANGUAGES = [
  ['en', 'English'],
  ['bn', 'বাংলা (Bangla)'],
  ['ar', 'العربية (Arabic)'],
  ['hi', 'हिन्दी (Hindi)'],
  ['ur', 'اردو (Urdu)'],
  ['ms', 'Bahasa Melayu'],
  ['id', 'Bahasa Indonesia'],
  ['fr', 'Français'],
  ['es', 'Español'],
  ['de', 'Deutsch'],
  ['zh', '中文'],
  ['ja', '日本語'],
  ['ko', '한국어'],
  ['pt', 'Português'],
  ['ru', 'Русский'],
  ['tr', 'Türkçe'],
  ['it', 'Italiano'],
  ['ta', 'தமிழ்'],
  ['th', 'ไทย'],
  ['vi', 'Tiếng Việt']
];

const formatScheduleDisplay = (dateStr, timeStr) => {
  if (!dateStr) return 'Not scheduled';
  try {
    const dt = new Date(`${dateStr}T00:00:00Z`);
    const dateLabel = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
    if (!timeStr) return dateLabel;
    return `${dateLabel} · ${formatTime12h(timeStr)}`;
  } catch {
    return `${dateStr} ${timeStr || ''}`.trim();
  }
};

const formatLiveCountdown = (dateStr, timeStr, nowMs) => {
  if (!dateStr || !timeStr) return null;
  const targetMs = Date.parse(`${dateStr}T${timeStr}:00+06:00`);
  if (Number.isNaN(targetMs)) return null;
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (diffSec <= 0) return 'Dispatching now...';
  const days = Math.floor(diffSec / 86400);
  const hrs = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `In ${days}d ${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
  if (hrs > 0) return `In ${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
  return `In ${pad(mins)}m ${pad(secs)}s`;
};

const csvEscape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;

const downloadNotificationCsv = (campaignsList, filename) => {
  const rows = [
    [
      'Campaign ID', 'Restaurant', 'Offer', 'Audience Type', 'Package', 'Status', 'Target',
      'Sent', 'Delivered', 'Opened', 'Unique Clicks', 'Offer Views', 'Failed', 'Skipped',
      'CTR (Sent-based)', 'Max Budget BDT', 'Actual Spent BDT', 'Unused Returned BDT',
      'Payment Status', 'Scheduled Date', 'Scheduled Time (Asia/Dhaka)'
    ],
    ...campaignsList.map(c => [
      c.id,
      c.restaurantName,
      c.offerSnapshot?.title || 'Unavailable',
      c.audienceType === 'native' ? 'Native Followers (Free)' : 'Platform-wide (Paid)',
      c.packageName || (c.audienceType === 'native' ? 'Free Native' : 'Package'),
      c.status,
      c.metrics?.targetRecipients || 0,
      c.metrics?.sent || 0,
      c.metrics?.delivered === null || c.metrics?.delivered === undefined ? 'N/A' : c.metrics.delivered,
      c.metrics?.opened || 0,
      c.metrics?.clicks || 0,
      c.metrics?.offerViews || 0,
      c.metrics?.failed || 0,
      c.metrics?.skipped || 0,
      c.ctr !== null ? `${c.ctr}%` : '—',
      Number(c.maxBudget ?? c.campaignFee ?? 0).toFixed(2),
      Number(c.actualSpent ?? 0).toFixed(2),
      Number(c.unusedBudgetReturned ?? 0).toFixed(2),
      c.billingType === 'free' ? 'Free' : (c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'),
      c.scheduledDate || '',
      c.scheduledTime || ''
    ])
  ];
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(csvEscape).join(',')).join('\n')], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function NotificationMarketingView({
  restaurants = [],
  initialTab = 'create', // 'create' | 'manage'
  initialDetailsId = null,
  onBackToDigitalMarketing,
  onShowToast
}) {
  const [subTab, setSubTab] = useState(initialDetailsId ? 'performance' : initialTab);
  const [overview, setOverview] = useState({
    store: { campaigns: [], trackingTokens: {}, payments: [], activityLogs: [] },
    campaigns: [],
    payments: [],
    activityLogs: [],
    nativeDeliveryQueue: [],
    kpis: {
      activeCampaigns: 0,
      scheduledSends: 0,
      totalNotificationCampaigns: 0,
      notificationsSentToday: 0,
      todayOfferViews: 0,
      todayClicks: 0,
      totalAdRevenue: 0,
      earnedAdRevenue: 0,
      restaurantsUsingNotifications: 0
    }
  });
  const [loadingOverview, setLoadingOverview] = useState(true);
  const hasLoadedOnceRef = useRef(false);

  const activeRestaurants = useMemo(
    () => (restaurants || []).filter(r => r && r.status !== 'suspended'),
    [restaurants]
  );

  // V2 Settings, Pricing & Weekly Slots State
  const [notifSettings, setNotifSettings] = useState(createDefaultNotificationSettings);
  const [adsPricing, setAdsPricing] = useState(createDefaultAdsPricingSettings);
  const [weeksList] = useState(() => getNotificationWeeksList(4));
  const [weekAvailabilities, setWeekAvailabilities] = useState({});
  const [selectedWeekStart, setSelectedWeekStart] = useState(() => getDhakaWeekStart());
  const [selectedSlots, setSelectedSlots] = useState([]); // slotId strings

  // Create / Edit Form State
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [selectedRestoId, setSelectedRestoId] = useState(() => activeRestaurants[0]?.id || '');
  const [campaignName, setCampaignName] = useState('');
  const [availableSliders, setAvailableSliders] = useState([]);
  const [loadingSliders, setLoadingSliders] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState('');
  const [audienceStats, setAudienceStats] = useState({
    totalFollowers: 0, totalPlatformFollowers: 0, native: 0, all: 0, en: 0, bn: 0, recent: 0, inactive: 0
  });
  const [loadingAudience, setLoadingAudience] = useState(false);
  const [audienceType, setAudienceType] = useState('native'); // 'native' | 'paid'
  const [weeklyUsage, setWeeklyUsage] = useState({
    free: { limit: 5, used: 0, reserved: 0, consumed: 0, available: 5 },
    paid: { limit: 5, defaultLimit: 5, isCustomOverride: false, used: 0, reserved: 0, consumed: 0, available: 5 }
  });
  const [restoLimitInfo, setRestoLimitInfo] = useState({
    defaultFreeLimit: 5,
    defaultPaidLimit: 5,
    customPaidLimit: null,
    effectivePaidLimit: 5,
    isCustom: false,
    reason: ''
  });
  const [selectedPackageId, setSelectedPackageId] = useState('npkg_basic');

  const [deliveryType, setDeliveryType] = useState('schedule'); // 'now' | 'schedule' | 'approval'
  const [scheduledDate, setScheduledDate] = useState(() => getNowInDhaka().dateKey);
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [frequencyLimit, setFrequencyLimit] = useState(1);

  const [contentLang, setContentLang] = useState('en');
  const [content, setContent] = useState({
    en: { title: '', message: '', cta: 'View Offer' },
    bn: { title: '', message: '', cta: 'অফার দেখুন' }
  });

  const [paymentStatus, setPaymentStatus] = useState('unpaid'); // 'unpaid' | 'verified_paid'
  const [paymentMethod, setPaymentMethod] = useState('bKash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modals & Filters
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReviewLaunchOpen, setIsReviewLaunchOpen] = useState(false);
  const [isOverrideModalOpen, setIsOverrideModalOpen] = useState(false);
  const [overrideInput, setOverrideInput] = useState('5');
  const [overrideReasonInput, setOverrideReasonInput] = useState('');
  const [overrideSaving, setOverrideSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('All Restaurants');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [notifPage, setNotifPage] = useState(1);

  useEffect(() => {
    setNotifPage(1);
  }, [searchQuery, restaurantFilter, statusFilter]);
  const [detailsCampaignId, setDetailsCampaignId] = useState(initialDetailsId || null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const dueTriggerRef = useRef(false);

  const selectedRestaurant = useMemo(
    () => activeRestaurants.find(r => String(r.id) === String(selectedRestoId)) || activeRestaurants[0] || null,
    [activeRestaurants, selectedRestoId]
  );

  const currency = selectedRestaurant?.currency || '৳';

  const resolvedPricing = useMemo(
    () => resolvePricingForCurrency(adsPricing, currency),
    [adsPricing, currency]
  );

  const activeNotifPackages = useMemo(
    () => (resolvedPricing?.notificationPackages || []).filter(p => p.active !== false),
    [resolvedPricing]
  );

  const selectedPackage = useMemo(
    () => activeNotifPackages.find(p => String(p.id) === String(selectedPackageId)) || activeNotifPackages[0] || null,
    [activeNotifPackages, selectedPackageId]
  );

  const isFree = audienceType === 'native';
  const maxAllowedProtection = Math.max(
    1,
    Number(notifSettings.dailyLimitPerRestaurantPerCustomer ?? 2)
  );
  const isUnlimitedMode = isFree && deliveryType === 'now' && Number(frequencyLimit) === 0;
  const targetFreeDate = deliveryType === 'now' ? getNowInDhaka().dateKey : scheduledDate;
  const freeDailyLimit = Number(weeklyUsage.free?.dailyLimit ?? notifSettings.freeDailyLimit ?? 1);
  const freeUsedOnTargetDate = Number(weeklyUsage.free?.usedByDate?.[targetFreeDate] || 0);
  const isFreeDailyBlocked = isFree && !isUnlimitedMode && !editingCampaignId && freeDailyLimit > 0 && freeUsedOnTargetDate >= freeDailyLimit;

  const hasActiveScheduled = useMemo(
    () => (overview.campaigns || []).some(c =>
      c.status === 'Scheduled' ||
      (c.status === 'Running' && Array.isArray(c.sessions) && c.sessions.some(s => s.status === 'Scheduled' || s.status === 'Queued'))
    ) || (overview.nativeDeliveryQueue || []).some(q => q && q.status === 'Queued'),
    [overview.campaigns, overview.nativeDeliveryQueue]
  );

  useEffect(() => {
    if (!hasActiveScheduled) return;
    dueTriggerRef.current = false;
    const tickId = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      const anyCampaignDue = (overview.campaigns || []).some(c => {
        if (['Paused', 'Cancelled', 'Completed', 'Failed', 'Draft'].includes(c.status)) return false;
        if (Array.isArray(c.sessions) && c.sessions.length > 0) {
          return c.sessions.some(s => s.status === 'Scheduled' && s.dateKey && s.time24 && Date.parse(`${s.dateKey}T${s.time24}:00+06:00`) <= now);
        }
        if (c.status !== 'Scheduled' || !c.scheduledDate || !c.scheduledTime) return false;
        const tMs = Date.parse(`${c.scheduledDate}T${c.scheduledTime}:00+06:00`);
        return !Number.isNaN(tMs) && tMs <= now;
      });
      const anyQueueDue = (overview.nativeDeliveryQueue || []).some(
        q => q && q.status === 'Queued' && Number(q.scheduledForMs || 0) <= now
      );
      if ((anyCampaignDue || anyQueueDue) && !dueTriggerRef.current) {
        dueTriggerRef.current = true;
        processDueScheduledNotificationCampaigns().then(ran => {
          if (ran && ran.length > 0) loadOverviewData(true, true);
          else dueTriggerRef.current = false;
        });
      }
    }, 1000);
    return () => clearInterval(tickId);
  }, [hasActiveScheduled, overview.campaigns, overview.nativeDeliveryQueue]);

  const loadSlotWeeks = async (forceRefresh = false) => {
    const entries = await Promise.all(
      weeksList.map(async w => [w.weekStart, await getWeeklySlotAvailability(w.weekStart, forceRefresh)])
    );
    setWeekAvailabilities(Object.fromEntries(entries));
  };

  const loadOverviewData = async (silent = false, forceRefresh = false) => {
    if (!silent && !hasLoadedOnceRef.current) setLoadingOverview(true);
    try {
      const [data, settingsData, pricingData] = await Promise.all([
        fetchNotificationMarketingOverview(restaurants, forceRefresh),
        getNotificationSettings(forceRefresh),
        loadAdsPricingSettings(forceRefresh)
      ]);
      hasLoadedOnceRef.current = true;
      setOverview(data);
      if (settingsData) setNotifSettings(settingsData);
      if (pricingData) setAdsPricing(pricingData);
      await loadSlotWeeks(forceRefresh);
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    loadOverviewData(false, false);
    processDueAutoApproveFreeNotificationRequests().then(ran => {
      if (ran && ran.length > 0) loadOverviewData(true, true);
    });
    processDueScheduledNotificationCampaigns().then(ran => {
      if (ran && ran.length > 0) loadOverviewData(true, true);
    });
    const autoApprovePoll = setInterval(() => {
      processDueAutoApproveFreeNotificationRequests().then(ran => {
        if (ran && ran.length > 0) loadOverviewData(true, true);
      });
    }, 5000);

    const channel = supabase
      .channel('realtime_notification_marketing_store')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings'
      }, (payload) => {
        const id = payload?.new?.id || '';
        if (
          id === 'notification_marketing_store_v1' ||
          id === 'ads_pricing_settings_v1' ||
          id === 'digital_ad_requests_store_v1'
        ) {
          loadOverviewData(true, true);
          if (selectedRestaurant?.id) refreshRestaurantQuotaAndLimit(selectedRestaurant.id, selectedWeekStart, true);
        }
      })
      .subscribe();

    const handleCustomUpdate = () => {
      loadOverviewData(true, true);
      if (selectedRestaurant?.id) refreshRestaurantQuotaAndLimit(selectedRestaurant.id, selectedWeekStart, true);
    };
    window.addEventListener('notification_marketing_updated', handleCustomUpdate);
    window.addEventListener('ads_pricing_updated', handleCustomUpdate);

    const schedInterval = setInterval(() => {
      processDueScheduledNotificationCampaigns().then(ran => {
        if (ran && ran.length > 0) loadOverviewData(true, true);
      });
    }, 30000);

    return () => {
      clearInterval(autoApprovePoll);
      supabase.removeChannel(channel);
      window.removeEventListener('notification_marketing_updated', handleCustomUpdate);
      window.removeEventListener('ads_pricing_updated', handleCustomUpdate);
      clearInterval(schedInterval);
    };
  }, []);

  useEffect(() => {
    if (initialDetailsId) {
      setDetailsCampaignId(initialDetailsId);
      setSubTab('performance');
    }
  }, [initialDetailsId]);

  useEffect(() => {
    if (!selectedRestoId && activeRestaurants.length > 0) {
      const first = activeRestaurants[0];
      setSelectedRestoId(first.id);
      setCampaignName(`${first.name} — Special Offer`);
    }
  }, [activeRestaurants, selectedRestoId]);

  const refreshRestaurantQuotaAndLimit = async (restoId, weekStart, forceRefresh = false) => {
    if (!restoId) return;
    const [usage, limitInfo] = await Promise.all([
      getWeeklyNotificationUsage(restoId, weekStart, null, forceRefresh),
      getRestaurantNotificationLimit(restoId, forceRefresh)
    ]);
    setWeeklyUsage(usage);
    setRestoLimitInfo(limitInfo);
  };

  // Load selected restaurant's published Featured Sliders, Followers & Weekly Limits
  useEffect(() => {
    if (!selectedRestaurant?.id) {
      setAvailableSliders([]);
      setAudienceStats({ totalFollowers: 0, totalPlatformFollowers: 0, native: 0, all: 0, en: 0, bn: 0, recent: 0, inactive: 0 });
      return;
    }
    let mounted = true;
    setLoadingSliders(true);
    setLoadingAudience(true);

    Promise.all([
      getRestaurantFeaturedSliders(selectedRestaurant.id),
      fetchNotificationAudienceStats(selectedRestaurant.id),
      getWeeklyNotificationUsage(selectedRestaurant.id, selectedWeekStart, null, false),
      getRestaurantNotificationLimit(selectedRestaurant.id, false)
    ]).then(([sliders, stats, usage, limitInfo]) => {
      if (!mounted) return;
      const list = sliders || [];
      setAvailableSliders(list);
      setAudienceStats(stats || { totalFollowers: 0, totalPlatformFollowers: 0, native: 0, all: 0, en: 0, bn: 0, recent: 0, inactive: 0 });
      if (usage) setWeeklyUsage(usage);
      if (limitInfo) setRestoLimitInfo(limitInfo);

      if (!editingCampaignId) {
        const firstSlider = list[0] || null;
        setSelectedOfferId(firstSlider ? String(firstSlider.id) : '');
        setContent(buildDefaultNotificationContent(firstSlider, selectedRestaurant.name, selectedRestaurant.currency || '৳'));
      }
    }).finally(() => {
      if (mounted) {
        setLoadingSliders(false);
        setLoadingAudience(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, [selectedRestaurant?.id]);

  // Refresh weekly usage when selectedWeekStart or scheduledDate changes
  useEffect(() => {
    if (!selectedRestaurant?.id) return;
    const targetWeek = isFree ? getDhakaWeekStart(scheduledDate || getNowInDhaka().dateKey) : selectedWeekStart;
    getWeeklyNotificationUsage(selectedRestaurant.id, targetWeek, null, false).then(u => {
      if (u) setWeeklyUsage(u);
    });
  }, [selectedRestaurant?.id, selectedWeekStart, scheduledDate, audienceType]);

  // Auto-guard frequency limit when switching away from Native + Send Now
  useEffect(() => {
    if (!(isFree && deliveryType === 'now') && Number(frequencyLimit) === 0) {
      setFrequencyLimit(1);
    }
    if (Number(frequencyLimit) > maxAllowedProtection && Number(frequencyLimit) !== 0) {
      setFrequencyLimit(maxAllowedProtection);
    }
  }, [isFree, deliveryType, maxAllowedProtection]);

  // Auto-trim selected slots if package changes
  useEffect(() => {
    if (!selectedPackage) return;
    const reqCount = Number(selectedPackage.sendingSessions || 1);
    if (selectedSlots.length > reqCount) {
      setSelectedSlots(prev => prev.slice(0, reqCount));
    }
    if (!isFree && reqCount > 1 && deliveryType !== 'schedule') {
      setDeliveryType('schedule');
    }
  }, [selectedPackage?.id, isFree]);

  const selectedOffer = useMemo(
    () => availableSliders.find(s => String(s.id) === String(selectedOfferId)) || null,
    [availableSliders, selectedOfferId]
  );

  const estimatedAudienceCount = isFree
    ? Number(audienceStats.native || 0)
    : Number(audienceStats.all || 0);

  const currentWeekAvailability = weekAvailabilities[selectedWeekStart] || {
    weekStart: selectedWeekStart,
    label: weeksList[0]?.label || '',
    totalSlots: Number(notifSettings.dailyPaidSlots || 2) * 7,
    availableCount: 0,
    days: []
  };

  const handleSelectOffer = (slider) => {
    setSelectedOfferId(String(slider.id));
    setContent(prev => ({
      ...prev,
      ...buildDefaultNotificationContent(slider, selectedRestaurant?.name || '', currency)
    }));
    if (!editingCampaignId) {
      setCampaignName(`${selectedRestaurant?.name || 'Restaurant'} – ${slider.title}`);
    }
  };

  const handleSwitchWeek = (nextWeekStart) => {
    setSelectedWeekStart(nextWeekStart);
    setSelectedSlots([]);
    setPaymentStatus('unpaid');
  };

  const handleToggleSlot = (slotObj) => {
    if (!selectedPackage) return;
    if (slotObj.status !== 'Available') return;
    const required = deliveryType === 'schedule' ? Number(selectedPackage.sendingSessions || 1) : 1;
    setSelectedSlots(prev => {
      if (prev.includes(slotObj.slotId)) {
        return prev.filter(id => id !== slotObj.slotId);
      }
      if (prev.length >= required) {
        onShowToast && onShowToast(`All ${required} ${required === 1 ? 'slot' : 'slots'} selected. Tap a selected slot to deselect it.`, 'info');
        return prev;
      }
      return [...prev, slotObj.slotId];
    });
  };

  const handleSelectNextAvailableWeek = async () => {
    const req = Number(selectedPackage?.sendingSessions || 1);
    const nextW = await findNextAvailableWeek(req, false);
    if (nextW?.weekStart) {
      handleSwitchWeek(nextW.weekStart);
    }
  };

  const resetFormToNew = () => {
    setEditingCampaignId(null);
    const first = activeRestaurants[0];
    if (first) {
      setSelectedRestoId(first.id);
      setCampaignName(`${first.name} — Special Offer`);
    }
    setAudienceType('native');
    setSelectedPackageId(activeNotifPackages[1]?.id || activeNotifPackages[0]?.id || 'npkg_basic');
    setSelectedWeekStart(getDhakaWeekStart());
    setSelectedSlots([]);
    setDeliveryType('schedule');
    setScheduledDate(getNowInDhaka().dateKey);
    setScheduledTime('18:00');
    setFrequencyLimit(1);
    setContentLang('en');
    setPaymentStatus('unpaid');
    setTransactionRef('');
    setPaymentNotes('');
  };

  const isScheduleValid = useMemo(() => {
    if (isFree) {
      if (deliveryType !== 'schedule') return true;
      if (!scheduledDate || !scheduledTime) return false;
      const { dateTimeKey } = getNowInDhaka();
      return `${scheduledDate}T${scheduledTime}` >= dateTimeKey;
    }
    if (!selectedPackage) return false;
    const reqSlots = Number(selectedPackage.sendingSessions || 1);
    if (deliveryType === 'schedule') {
      return selectedSlots.length === reqSlots;
    }
    if (deliveryType === 'now') {
      return reqSlots === 1 && selectedSlots.length === 1;
    }
    return reqSlots === 1 && selectedSlots.length === 1;
  }, [isFree, deliveryType, scheduledDate, scheduledTime, selectedPackage, selectedSlots]);

  const activeContent = content[contentLang] || { title: '', message: '', cta: 'View Offer' };

  const hasContentReady = Boolean(
    activeContent.title?.trim() &&
    activeContent.message?.trim() &&
    (activeContent.cta?.trim() || 'View Offer')
  );

  const computedCampaignFee = isFree ? 0 : Number(selectedPackage?.maxBudget ?? selectedPackage?.price ?? 0);
  const quotaOk = isUnlimitedMode
    ? true
    : (isFree
      ? (weeklyUsage.free.available >= 1 && !isFreeDailyBlocked)
      : weeklyUsage.paid.available >= Number(selectedPackage?.sendingSessions || 1));

  const isLaunchReady = Boolean(
    selectedRestaurant &&
    selectedOffer &&
    campaignName.trim() &&
    estimatedAudienceCount > 0 &&
    hasContentReady &&
    isScheduleValid &&
    (Boolean(editingCampaignId) || quotaOk) &&
    (isFree || paymentStatus === 'verified_paid')
  );

  const handleSaveCampaign = async (mode = 'launch') => {
    if (!selectedRestaurant) return;
    if (!selectedOffer) {
      onShowToast && onShowToast('Please select a published Featured Specials Slider first.', 'error');
      return;
    }
    if (!campaignName.trim()) {
      onShowToast && onShowToast('Please enter a Campaign Name.', 'error');
      return;
    }
    if (mode === 'launch') {
      if (estimatedAudienceCount <= 0) {
        onShowToast && onShowToast('No eligible followers with notification permission found for this audience.', 'error');
        return;
      }
      if (!hasContentReady) {
        onShowToast && onShowToast(`Please enter Notification Title and Message in ${NOTIFICATION_LANGUAGES.find(l => l[0] === contentLang)?.[1] || contentLang}.`, 'error');
        return;
      }
      if (!isScheduleValid) {
        onShowToast && onShowToast(isFree ? 'Scheduled Date & Time (Asia/Dhaka) must be current or in the future.' : `Please select ${selectedPackage?.sendingSessions || 1} available sending slots.`, 'error');
        return;
      }
      if (!editingCampaignId && !quotaOk) {
        onShowToast && onShowToast(
          isFree
            ? (isFreeDailyBlocked
              ? `Daily free sending limit (${freeDailyLimit} session/day) already used for ${targetFreeDate}. Choose another day or use Unlimited Direct Send.`
              : 'Weekly free sending limit reached for this week.')
            : 'Insufficient weekly paid sending limit for this package.',
          'error'
        );
        return;
      }
      if (!isFree && paymentStatus !== 'verified_paid') {
        onShowToast && onShowToast('Paid campaign requires verified payment before launching.', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      const slotPayload = selectedSlots.map(sid => {
        const [dk, t24] = sid.split('_');
        return { slotId: sid, dateKey: dk, time24: t24 };
      });
      const saved = await createOrUpdateNotificationCampaign({
        existingId: editingCampaignId,
        restaurantId: selectedRestaurant.id,
        restaurantName: selectedRestaurant.name,
        restaurantSlug: selectedRestaurant.slug,
        restaurantLogo: selectedRestaurant.logo,
        currency,
        campaignName: campaignName.trim(),
        offerId: selectedOffer.id,
        offerSnapshot: {
          id: selectedOffer.id,
          title: selectedOffer.title,
          title_bn: selectedOffer.title_bn || selectedOffer.title_native || '',
          price: Number(selectedOffer.price || 0),
          originalPrice: (selectedOffer.originalPrice && Number(selectedOffer.originalPrice) > Number(selectedOffer.price || 0))
            ? Number(selectedOffer.originalPrice)
            : null,
          image: selectedOffer.image || '',
          foodId: selectedOffer.foodId || '',
          badge: selectedOffer.badge || '',
          subtitle: selectedOffer.subtitle || ''
        },
        audienceTarget: isFree ? 'native' : 'all',
        audienceType,
        estimatedRecipients: estimatedAudienceCount,
        deliveryType,
        scheduledDate,
        scheduledTime,
        scheduledWeekStart: isFree ? getDhakaWeekStart(scheduledDate) : selectedWeekStart,
        selectedSlots: isFree ? [] : slotPayload,
        packageId: isFree ? null : selectedPackage?.id,
        packageName: isFree ? 'Free Native' : selectedPackage?.name,
        packageVersion: isFree ? 1 : (selectedPackage?.version || 1),
        sendingSessionsLimit: isFree ? 1 : Number(selectedPackage?.sendingSessions || 1),
        audienceLimitPerSession: isFree ? 0 : Number(selectedPackage?.audienceLimitPerSession || 0),
        ratePerNotification: isFree ? 0 : Number(resolvedPricing.rates?.notificationRate ?? 0.5),
        frequencyLimit: Number(frequencyLimit),
        notificationLanguage: contentLang,
        content,
        billingType: isFree ? 'free' : 'paid',
        campaignFee: computedCampaignFee,
        paymentStatus: isFree ? 'not_required' : paymentStatus,
        paymentMethod,
        transactionRef,
        paymentNotes,
        actorRole: 'super_admin',
        isUnlimitedDirectSend: isUnlimitedMode,
        actionType: mode
      });

      setIsReviewLaunchOpen(false);
      await loadOverviewData(true, true);
      await refreshRestaurantQuotaAndLimit(selectedRestaurant.id, selectedWeekStart, true);

      if (mode === 'draft') {
        onShowToast && onShowToast(`Notification campaign "${saved.id}" saved as Draft.`, 'success');
      } else if (saved.status === 'Failed') {
        onShowToast && onShowToast(`Campaign "${saved.id}" failed (${saved.failureReason || 'pre-send validation'}).`, 'error');
      } else if (saved.metrics?.sent === 0 && saved.metrics?.skipped > 0) {
        onShowToast && onShowToast(`0 sent — ${saved.metrics.skipped} followers skipped by Customer Protection / Frequency Guard.`, 'info');
      } else if (saved.status === 'Completed' || saved.status === 'Sending') {
        onShowToast && onShowToast(`Push notification delivered to ${saved.metrics?.sent || 0} eligible followers!`, 'success');
      } else if (saved.status === 'Awaiting Approval') {
        onShowToast && onShowToast(`Campaign "${saved.id}" saved for approval.`, 'success');
      } else {
        onShowToast && onShowToast(`Campaign "${saved.id}" scheduled (${saved.sessions?.length || 1} session${(saved.sessions?.length || 1) > 1 ? 's' : ''}).`, 'success');
      }
      setEditingCampaignId(null);
      setSubTab('manage');
    } catch (err) {
      console.warn('Save notification campaign error:', err);
      onShowToast && onShowToast(err?.message || 'Failed to save notification campaign.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditCampaign = async (camp) => {
    setEditingCampaignId(camp.id);
    setSelectedRestoId(camp.restaurantId);
    setCampaignName(camp.campaignName || '');
    setSelectedOfferId(String(camp.offerId || ''));
    const nextAudType = camp.audienceType || (camp.billingType === 'free' || camp.audienceTarget !== 'all' ? 'native' : 'paid');
    setAudienceType(nextAudType);
    if (camp.packageId) setSelectedPackageId(camp.packageId);
    if (camp.scheduledWeekStart) setSelectedWeekStart(camp.scheduledWeekStart);
    setSelectedSlots((camp.selectedSlots || []).map(s => s.slotId || s).filter(Boolean));
    setDeliveryType(camp.deliveryType || 'schedule');
    setScheduledDate(camp.scheduledDate || getNowInDhaka().dateKey);
    setScheduledTime(camp.scheduledTime || '18:00');
    setFrequencyLimit(Number(camp.frequencyLimit ?? 1));
    setContentLang(camp.notificationLanguage || 'en');
    setContent(camp.content || buildDefaultNotificationContent(camp.offerSnapshot, camp.restaurantName, camp.restaurantCurrency));
    setPaymentStatus(camp.paymentStatus === 'verified_paid' ? 'verified_paid' : 'unpaid');
    setPaymentMethod(camp.paymentMethod || 'bKash');
    setTransactionRef(camp.transactionRef || '');
    setPaymentNotes(camp.paymentNotes || '');
    setSubTab('create');
  };

  const handleRowAction = async (camp, action) => {
    if (action === 'Edit') {
      await handleEditCampaign(camp);
      return;
    }
    if (action === 'Approve & Send' && camp.billingType === 'paid' && camp.paymentStatus !== 'verified_paid') {
      onShowToast && onShowToast('Please verify ad payment before approving this paid campaign.', 'error');
      return;
    }
    const updated = await updateNotificationCampaignStatus(camp.id, action);
    await loadOverviewData(true, true);
    if (updated) {
      onShowToast && onShowToast(`Campaign "${camp.id}" updated to ${updated.status}.`, 'success');
    }
  };

  const handleOpenOverrideModal = () => {
    setOverrideInput(String(restoLimitInfo.isCustom ? restoLimitInfo.customPaidLimit : restoLimitInfo.defaultPaidLimit));
    setOverrideReasonInput(restoLimitInfo.reason || '');
    setIsOverrideModalOpen(true);
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!selectedRestaurant?.id) return;
    setOverrideSaving(true);
    try {
      await updateRestaurantNotificationLimit(selectedRestaurant.id, {
        limit: Number(overrideInput),
        reason: overrideReasonInput
      });
      await refreshRestaurantQuotaAndLimit(selectedRestaurant.id, selectedWeekStart, true);
      setIsOverrideModalOpen(false);
      onShowToast && onShowToast(`${selectedRestaurant.name} paid weekly limit updated.`, 'success');
    } catch (err) {
      onShowToast && onShowToast(err?.message || 'Failed to update limit.', 'error');
    } finally {
      setOverrideSaving(false);
    }
  };

  const handleRestoreOverride = async () => {
    if (!selectedRestaurant?.id) return;
    setOverrideSaving(true);
    try {
      await restoreDefaultRestaurantNotificationLimit(selectedRestaurant.id);
      await refreshRestaurantQuotaAndLimit(selectedRestaurant.id, selectedWeekStart, true);
      setIsOverrideModalOpen(false);
      onShowToast && onShowToast('Restored default paid weekly limit.', 'success');
    } finally {
      setOverrideSaving(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    return (overview.campaigns || []).filter(c => {
      if (restaurantFilter !== 'All Restaurants' && String(c.restaurantId) !== String(restaurantFilter)) return false;
      if (statusFilter !== 'All Status' && c.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hay = `${c.id} ${c.campaignName} ${c.restaurantName} ${c.offerSnapshot?.title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.campaigns, restaurantFilter, statusFilter, searchQuery]);

  const activeDetailsCampaign = useMemo(
    () => (detailsCampaignId ? (overview.campaigns || []).find(c => c.id === detailsCampaignId) || null : null),
    [detailsCampaignId, overview.campaigns]
  );

  const displayPreviewTime = (() => {
    const [hh, mm] = String(scheduledTime || '18:00').split(':').map(Number);
    return `${hh % 12 || 12}:${String(mm || 0).padStart(2, '0')}`;
  })();

  const selectedLanguageLabel = NOTIFICATION_LANGUAGES.find(l => l[0] === contentLang)?.[1] || 'English';
  const inputDir = ['ar', 'ur'].includes(contentLang) ? 'rtl' : 'auto';

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <button
          type="button"
          onClick={() => onBackToDigitalMarketing && onBackToDigitalMarketing()}
          className="inline-flex items-center gap-1 hover:text-[#e66000] font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Digital Marketing</span>
        </button>
        <ChevronRight className="w-4 h-4" />
        <span className="font-bold text-[#bf4d00]">Notification Marketing</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            Notification Marketing
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Create, schedule and monitor promotional notifications with Free Native &amp; Paid Platform-wide controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('manage')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] border border-slate-200 bg-white hover:border-orange-400 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <List className="w-4 h-4" />
            <span>Campaign List</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetFormToNew();
              setSubTab('create');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Notification Campaign</span>
          </button>
        </div>
      </div>

      {/* 6 Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Active Campaigns', value: overview.kpis.activeCampaigns, sub: 'Currently sending / scheduled', Icon: Bell, iconBg: 'bg-emerald-50 text-emerald-600' },
          { label: 'Scheduled Sends', value: overview.kpis.scheduledSends, sub: 'Upcoming sessions', Icon: CalendarDays, iconBg: 'bg-sky-50 text-sky-600' },
          { label: 'Notifications Sent Today', value: overview.kpis.notificationsSentToday.toLocaleString('en-US'), sub: 'Accepted by push engine', Icon: Send, iconBg: 'bg-orange-50 text-orange-600' },
          { label: "Today's Offer Views", value: overview.kpis.todayOfferViews.toLocaleString('en-US'), sub: 'Token-verified landings', Icon: Eye, iconBg: 'bg-violet-50 text-violet-600' },
          { label: 'Total Clicks Today', value: overview.kpis.todayClicks.toLocaleString('en-US'), sub: 'Unique campaign clicks', Icon: MousePointerClick, iconBg: 'bg-violet-50 text-violet-600' },
          { label: 'Restaurants Using Notifications', value: overview.kpis.restaurantsUsingNotifications, sub: 'With launched campaigns', Icon: Store, iconBg: 'bg-orange-50 text-orange-600' }
        ].map(({ label, value, sub, Icon, iconBg }) => (
          <div key={label} className="group bg-white border border-slate-200 hover:border-orange-300 rounded-[9px] p-3.5 flex items-start gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
            <div className={`w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-3 ${iconBg}`}>
              <Icon className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-600 leading-snug">{label}</div>
              <div className="text-xl font-extrabold text-slate-900 mt-0.5 tabular-nums">{value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setSubTab('create')}
            className={`py-2.5 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'create' ? 'border-[#f76b00] text-[#bf4d00]' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Create Campaign</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('manage')}
            className={`py-2.5 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'manage' || subTab === 'performance'
                ? 'border-[#f76b00] text-[#bf4d00]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="w-4 h-4" />
            <span>Manage Campaigns</span>
          </button>
        </div>
        <span className="text-xs text-slate-500 hidden sm:inline">Live Supabase · Timezone: Asia/Dhaka</span>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CREATE NOTIFICATION CAMPAIGN (V2)                            */}
      {/* =================================================================== */}
      {subTab === 'create' && (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-5 items-start">
          {/* Left Form Column (6 Sections matching HTML template) */}
          <div className="bg-white border border-slate-200 rounded-[12px] overflow-hidden divide-y divide-slate-200">
            <div className="px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-[#ff710b]" />
                <div>
                  <h3 className="text-base font-extrabold text-[#101d30]">
                    {editingCampaignId ? `Edit Notification Campaign (${editingCampaignId})` : 'Create Notification Campaign'}
                  </h3>
                  <p className="text-xs text-[#687686]">Choose a restaurant, offer, audience and schedule.</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-[5px] bg-[#fff4e9] border border-[#f7d8bd] text-[#a95512] text-xs font-bold">
                Super Admin Only
              </span>
            </div>

            {/* Section 1: Select Restaurant */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">1</span>
                <span>Select Restaurant</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                    Restaurant <span className="text-[#e66a25]">*</span>
                  </label>
                  <select
                    value={selectedRestaurant?.id || ''}
                    disabled={Boolean(editingCampaignId)}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedRestoId(nextId);
                      const nextR = activeRestaurants.find(x => String(x.id) === String(nextId));
                      if (nextR) setCampaignName(`${nextR.name} — Special Offer`);
                      setPaymentStatus('unpaid');
                    }}
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold text-[#101d30] disabled:opacity-60"
                  >
                    {activeRestaurants.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                    Campaign Name <span className="text-[#e66a25]">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. Royal Kacchi Biryani Feast Promo"
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold text-[#101d30]"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Select Featured Specials Slider (Single Select) */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                  <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">2</span>
                  <span>Select Featured Specials Slider</span>
                </div>
                <span className="text-xs font-bold text-[#a96109]">{selectedOffer ? '1 selected' : '0 selected'}</span>
              </div>

              {loadingSliders ? (
                <div className="p-4 rounded-[9px] border border-slate-200 bg-slate-50 text-xs text-slate-500 text-center">
                  Loading published Featured Specials sliders...
                </div>
              ) : availableSliders.length === 0 ? (
                <div className="p-4 rounded-[9px] border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 text-center">
                  No active published Featured Specials found for this restaurant.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {availableSliders.map(slide => {
                    const isChosen = String(slide.id) === String(selectedOfferId);
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => handleSelectOffer(slide)}
                        className={`relative p-2.5 rounded-[11px] border flex items-center gap-3 text-left transition-all cursor-pointer ${
                          isChosen ? 'border-[#f58a3d] bg-[#fff9f2]' : 'border-[#e1e6ea] hover:border-orange-300 bg-white'
                        }`}
                      >
                        <img
                          src={resolveMediaUrl(slide.image, '/Food.gif')}
                          alt={slide.title}
                          className="w-12 h-12 rounded-[8px] object-cover bg-slate-900 shrink-0"
                        />
                        <div className="min-w-0 flex-1 pr-5">
                          <div className="text-xs font-bold text-[#101d30] truncate">{slide.title}</div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-sm font-extrabold text-[#e96e17] tabular-nums">
                              {currency}{Number(slide.price || 0).toLocaleString('en-US')}
                            </span>
                            <span className="bg-[#e9f7ef] text-[#167c59] rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold">
                              Offer
                            </span>
                          </div>
                        </div>
                        <span className={`absolute top-2.5 right-2.5 w-4.5 h-4.5 rounded-full flex items-center justify-center border ${
                          isChosen ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1] bg-white'
                        }`}>
                          {isChosen && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Audience Selection (My Followers FREE vs All Followers PAID) */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">3</span>
                <span>Audience Selection</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Native Followers (FREE) */}
                <button
                  type="button"
                  onClick={() => {
                    setAudienceType('native');
                    setPaymentStatus('not_required');
                  }}
                  className={`relative flex items-start gap-3 p-3.5 rounded-[11px] border text-left transition-all cursor-pointer ${
                    audienceType === 'native'
                      ? 'border-[#f58a3d] bg-[#fff9f2]'
                      : 'border-[#e1e6ea] bg-white hover:border-orange-300'
                  }`}
                >
                  <Users className="w-5 h-5 text-[#f76c12] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 pr-5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong className="text-sm font-bold text-[#101d30]">My Followers</strong>
                      <span className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold bg-[#e8f7ee] text-[#087b51]">
                        FREE
                      </span>
                    </div>
                    <small className="block text-xs text-[#687686] mt-0.5">
                      Your own restaurant followers ({loadingAudience ? '...' : Number(audienceStats.native || 0).toLocaleString('en-US')} eligible).
                    </small>
                    <div className="text-[11px] mt-1.5 text-[#667585]">
                      <strong className="text-[#11845e]">
                        {weeklyUsage.free.consumed} of {weeklyUsage.free.limit} used · {weeklyUsage.free.available} left
                      </strong>
                    </div>
                  </div>
                  <span className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border shrink-0 ${
                    audienceType === 'native' ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1] bg-white'
                  }`}>
                    {audienceType === 'native' && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </button>

                {/* All Followers Platform-wide (PAID) */}
                <button
                  type="button"
                  onClick={() => {
                    setAudienceType('paid');
                    setPaymentStatus('unpaid');
                    if (Number(frequencyLimit) === 0) setFrequencyLimit(1);
                  }}
                  className={`relative flex items-start gap-3 p-3.5 rounded-[11px] border text-left transition-all cursor-pointer ${
                    audienceType === 'paid'
                      ? 'border-[#f58a3d] bg-[#fff9f2]'
                      : 'border-[#e1e6ea] bg-white hover:border-orange-300'
                  }`}
                >
                  <Globe className="w-5 h-5 text-[#f76c12] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 pr-5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <strong className="text-sm font-bold text-[#101d30]">All Followers (Platform-wide)</strong>
                      <span className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold bg-[#fff0df] text-[#c76512]">
                        PAID
                      </span>
                    </div>
                    <small className="block text-xs text-[#687686] mt-0.5">
                      Other restaurant followers · own followers excluded ({loadingAudience ? '...' : Number(audienceStats.all || 0).toLocaleString('en-US')} eligible).
                    </small>
                    <div className="text-[11px] mt-1.5 text-[#667585]">
                      <strong className={weeklyUsage.paid.available > 0 ? 'text-[#11845e]' : 'text-rose-600'}>
                        {weeklyUsage.paid.consumed} of {weeklyUsage.paid.limit} used · {weeklyUsage.paid.available} left
                      </strong>
                    </div>
                  </div>
                  <span className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border shrink-0 ${
                    audienceType === 'paid' ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1] bg-white'
                  }`}>
                    {audienceType === 'paid' && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#687686] pt-1">
                <div className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#687686]" />
                  <span>
                    Weekly paid limit: <strong>{restoLimitInfo.effectivePaidLimit} sessions</strong>
                    {restoLimitInfo.isCustom ? ' (Custom override active)' : ' (Default limit)'}.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenOverrideModal}
                  className="px-2.5 py-1 rounded-[6px] border border-[#dfe4e9] bg-white hover:border-orange-400 text-[#101d30] text-[11px] font-bold cursor-pointer"
                >
                  Edit limit
                </button>
              </div>
            </section>

            {/* Section 4: Delivery Type & Schedule */}
            <section className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">4</span>
                <span>Delivery Type &amp; Schedule</span>
              </div>

              {/* Delivery mode buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { id: 'now', label: 'Send Now', disabled: !isFree && Number(selectedPackage?.sendingSessions || 1) > 1 },
                  { id: 'schedule', label: 'Schedule', disabled: false },
                  { id: 'approval', label: 'Auto Send on Approval', disabled: !isFree && Number(selectedPackage?.sendingSessions || 1) > 1 }
                ].map(opt => {
                  const selected = deliveryType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => {
                        setDeliveryType(opt.id);
                        if (!isFree && opt.id !== 'schedule' && selectedSlots.length > 1) {
                          setSelectedSlots(prev => prev.slice(0, 1));
                        }
                      }}
                      className={`px-3 py-2.5 rounded-[9px] border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        selected
                          ? 'bg-[#fff7ee] text-[#bd540b] border-[#f77b1d]'
                          : 'bg-white text-[#101d30] border-[#dfe4e9] hover:border-orange-300'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        selected ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                      }`}>
                        {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Conditional Native Free vs Paid Platform-wide Schedule Controls */}
              {isFree ? (
                deliveryType === 'schedule' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                        Preferred Sending Date <span className="text-[#e66a25]">*</span>
                      </label>
                      <input
                        type="date"
                        min={getNowInDhaka().dateKey}
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                        Preferred Send Time <span className="text-[#e66a25]">*</span>
                      </label>
                      <input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-1.5 text-xs text-[#687686]">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>Free to send (max {freeDailyLimit}/day, {weeklyUsage.free.limit}/week). Own followers only; weekly allowance resets every Saturday.</span>
                    </div>
                    {isFreeDailyBlocked && (
                      <div className="sm:col-span-2 p-2.5 rounded-[9px] bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
                        Daily free sending limit ({freeDailyLimit} session/day) already used on {targetFreeDate}. Choose another day or enable Unlimited Direct Send.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#687686] p-3 rounded-[9px] bg-[#f8f9fa] border border-[#e6eaee]">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>
                        {deliveryType === 'now'
                          ? 'Send one notification immediately to eligible native followers.'
                          : 'Save campaign for approval and send once approved.'}
                      </span>
                    </div>
                    {isFreeDailyBlocked && (
                      <div className="p-2.5 rounded-[9px] bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
                        Daily free sending limit ({freeDailyLimit} session/day) already used on {targetFreeDate}. Choose another day or switch Frequency Guard to Unlimited.
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  {/* Notification Package 4-card Grid */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#101d30]">
                      Notification Package <span className="text-[#e66a25]">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {activeNotifPackages.map(p => {
                        const isSel = selectedPackage?.id === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedPackageId(p.id);
                              setSelectedSlots(prev => prev.slice(0, p.sendingSessions));
                              setPaymentStatus('unpaid');
                            }}
                            className={`relative p-3.5 rounded-[10px] border text-left transition-all cursor-pointer ${
                              isSel
                                ? 'border-[#f77b1d] bg-[#fff7ee] ring-1 ring-[#f77b1d]'
                                : 'border-[#dfe4e9] bg-white hover:border-orange-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <strong className="text-sm font-bold text-[#101d30]">{p.name}</strong>
                              <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                isSel ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                              }`}>
                                {isSel && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </span>
                            </div>
                            <div className="text-xl font-extrabold text-[#101d30] my-2 tabular-nums">
                              {currency}{Number(p.maxBudget ?? p.price ?? 0).toLocaleString('en-US')}
                            </div>
                            <div className="text-xs text-[#687686] leading-relaxed">
                              <div>{p.sendingSessions} {p.sendingSessions === 1 ? 'send' : 'sends'} / week</div>
                              <div>Up to {Number(p.audienceLimitPerSession || 0).toLocaleString('en-US')} per send</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Select Week Grid */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#101d30]">
                      Select Week <span className="text-[#e66a25]">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {weeksList.slice(0, 2).map(w => {
                        const avail = weekAvailabilities[w.weekStart];
                        const availCount = avail ? avail.availableCount : 0;
                        const needed = deliveryType === 'schedule' ? Number(selectedPackage?.sendingSessions || 1) : 1;
                        const insufficient = avail && availCount < needed;
                        const isSel = selectedWeekStart === w.weekStart;
                        return (
                          <button
                            key={w.weekStart}
                            type="button"
                            onClick={() => handleSwitchWeek(w.weekStart)}
                            className={`flex items-center gap-3 p-3 rounded-[10px] border text-left transition-all cursor-pointer ${
                              isSel ? 'border-[#f77b1d] bg-[#fff7ee] ring-1 ring-[#f77b1d]' : 'border-[#dfe4e9] bg-white hover:border-orange-300'
                            }`}
                          >
                            <CalendarDays className="w-4.5 h-4.5 text-[#f76c12] shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs sm:text-sm font-bold text-[#101d30]">{w.label}</div>
                              <div className={`text-xs mt-0.5 ${insufficient ? 'text-amber-700 font-semibold' : 'text-[#687686]'}`}>
                                {availCount} slots available{insufficient ? ' · Not enough for this package' : ''}
                              </div>
                            </div>
                            <span className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSel ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                            }`}>
                              {isSel && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {weeksList.length > 2 && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-xs text-[#687686]">More weeks:</span>
                        {weeksList.slice(2).map(w => (
                          <button
                            key={w.weekStart}
                            type="button"
                            onClick={() => handleSwitchWeek(w.weekStart)}
                            className={`px-2.5 py-1 rounded-[6px] border text-xs font-semibold cursor-pointer ${
                              selectedWeekStart === w.weekStart
                                ? 'border-[#f77b1d] bg-[#fff7ee] text-[#bd540b]'
                                : 'border-[#dfe4e9] bg-white text-[#687686]'
                            }`}
                          >
                            {w.label} ({weekAvailabilities[w.weekStart]?.availableCount ?? 0} free)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Interactive 7-day Slot Calendar */}
                  {selectedPackage && (
                    <div className="rounded-[12px] border border-[#e4e8ec] bg-[#fafbfc] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-sm text-[#101d30]">
                            {deliveryType === 'schedule' ? 'Choose Sending Slots' : 'Select Valid Paid Slot (Required)'}
                          </strong>
                          <p className="text-xs text-[#687686] mt-0.5">
                            Tap {deliveryType === 'schedule' ? selectedPackage.sendingSessions : 1} available time {(deliveryType === 'schedule' ? selectedPackage.sendingSessions : 1) === 1 ? 'slot' : 'slots'}. Tap again to deselect.
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-[6px] bg-[#fff0e0] text-[#aa510d] text-xs font-bold">
                          {selectedSlots.length} of {deliveryType === 'schedule' ? selectedPackage.sendingSessions : 1} selected
                        </span>
                      </div>

                      {currentWeekAvailability.availableCount < (deliveryType === 'schedule' ? selectedPackage.sendingSessions : 1) && (
                        <div className="p-2.5 rounded-[8px] bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
                          <span>Not enough slots in this week for this package.</span>
                          <button
                            type="button"
                            onClick={handleSelectNextAvailableWeek}
                            className="px-2.5 py-1 rounded-[6px] bg-white border border-amber-300 font-bold text-amber-900 cursor-pointer"
                          >
                            Select Next Week
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                        {(currentWeekAvailability.days || []).map(day => (
                          <div key={day.dateKey} className="text-center min-w-0">
                            <div className="text-xs text-[#687686]">{day.dayShort}</div>
                            <strong className="block text-xs font-bold text-[#101d30] mt-0.5 mb-2">{day.dayLabel}</strong>
                            <div className="space-y-1.5">
                              {(day.slots || []).map(slot => {
                                const isOn = selectedSlots.includes(slot.slotId);
                                const isAvailable = slot.status === 'Available';
                                const isBooked = slot.status === 'Booked' || slot.status === 'Reserved';
                                const isBookedPast = isBooked && Boolean(slot.isPast);
                                const isUnbookedPast = slot.status === 'Past';
                                const slotTitle = isBookedPast
                                  ? 'Booked & time passed'
                                  : isBooked
                                  ? 'Booked'
                                  : isUnbookedPast
                                  ? 'Time passed (unbooked)'
                                  : 'Available';
                                return (
                                  <button
                                    key={slot.slotId}
                                    type="button"
                                    title={slotTitle}
                                    disabled={!isAvailable}
                                    onClick={() => handleToggleSlot(slot)}
                                    className={`w-full py-2 px-1 rounded-[7px] text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                                      isOn
                                        ? 'bg-[#f77712] text-white border-[#f77712] shadow-xs cursor-pointer'
                                        : isAvailable
                                        ? 'bg-white text-[#101d30] border-[#dfe4e9] hover:border-[#f77712] cursor-pointer'
                                        : isBookedPast
                                        ? 'bg-[#1e3a8a]/15 text-[#1e3a8a] border-[#1e3a8a]/40 line-through cursor-not-allowed'
                                        : isBooked
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 cursor-not-allowed'
                                        : 'bg-rose-50 text-rose-600 border-rose-200 line-through cursor-not-allowed'
                                    }`}
                                  >
                                    {isOn && <Check className="w-3 h-3 shrink-0" />}
                                    <span>{slot.timeLabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#697786]">
                        <div className="flex flex-wrap items-center gap-3.5">
                          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] border border-[#dce2e7] bg-white inline-block" /> Available</span>
                          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#f77712] inline-block" /> Selected</span>
                          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500 inline-block" /> Booked</span>
                          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#1e3a8a] inline-block" /> Booked (Past)</span>
                          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-rose-500 inline-block" /> Time Passed</span>
                        </div>
                        <span>Asia/Dhaka (UTC+6) · Up to {Number(selectedPackage.audienceLimitPerSession || 0).toLocaleString('en-US')} customers per send.</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Notification Frequency Guard Row (Section 17 & 18) */}
              <div className="rounded-[10px] border border-[#e6e9ed] p-3.5 flex flex-col sm:flex-row sm:items-end gap-3.5">
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="notif-freq-guard" className="block text-xs font-bold text-[#101d30]">
                    Notification Frequency Guard
                  </label>
                  <select
                    id="notif-freq-guard"
                    value={frequencyLimit}
                    onChange={(e) => setFrequencyLimit(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold text-[#101d30]"
                  >
                    <option value={1}>Max. 1 notification per user / 24h (Recommended)</option>
                    <option value={2} disabled={maxAllowedProtection < 2}>
                      Max. 2 notifications per user / 24h {maxAllowedProtection < 2 ? '(Blocked by Global Protection)' : ''}
                    </option>
                    <option value={3} disabled={maxAllowedProtection < 3}>
                      Max. 3 notifications per user / 24h {maxAllowedProtection < 3 ? '(Disabled by Global Limit)' : ''}
                    </option>
                    <option value={0} disabled={!(isFree && deliveryType === 'now')}>
                      Unlimited / No Guard (Testing &amp; Urgent){!(isFree && deliveryType === 'now') ? ' — Send Now + Native Only' : ''}
                    </option>
                  </select>
                  <small className="block text-xs text-[#687686]">
                    {isFree
                      ? `Native follower sends are independent of Paid customer limits (limited by ${freeDailyLimit}/day and ${weeklyUsage.free.limit}/week).`
                      : `Paid daily limit per advertising restaurant: ${maxAllowedProtection} / customer / day (Asia/Dhaka).`}
                  </small>
                </div>

                {isFree && deliveryType === 'now' && (
                  <button
                    type="button"
                    disabled={submitting || !isLaunchReady}
                    onClick={() => setIsReviewLaunchOpen(true)}
                    className="px-4 py-2.5 rounded-[9px] bg-[#ff700b] hover:bg-[#e85f06] disabled:opacity-45 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send Now</span>
                  </button>
                )}
              </div>

              {isUnlimitedMode && (
                <div className="p-3 rounded-[9px] bg-[#fff8ef] border border-[#f5c795] flex items-start gap-2.5 text-xs text-[#9c570b]">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#f76c12]" />
                  <div>
                    <strong className="block text-[#101d30]">Unlimited Direct Sending Mode (Super Admin Only)</strong>
                    <span className="mt-0.5 block">
                      Weekly allowances, slot restrictions and notification frequency limits will not apply to this direct send. Customer permission, opt-out and valid push subscriptions remain enforced.
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Section 5: Notification Content & 20-Language Selector */}
            <section className="p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                  <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">5</span>
                  <span>Notification Content</span>
                </div>
                <select
                  aria-label="Notification language"
                  value={contentLang}
                  onChange={(e) => setContentLang(e.target.value)}
                  className="w-52 h-9 px-3 rounded-[9px] border border-[#e0e5e9] bg-white text-xs sm:text-sm font-semibold text-[#101d30]"
                >
                  {NOTIFICATION_LANGUAGES.map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>

              <p className="text-xs text-[#687686]">
                Followers receive the content in your selected language, regardless of their device language. Enter the title and message in that language (drafts per language are preserved).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                    Notification Title <span className="text-[#e66a25]">*</span>
                  </label>
                  <input
                    type="text"
                    dir={inputDir}
                    maxLength={80}
                    value={activeContent.title}
                    onChange={(e) => setContent(prev => ({
                      ...prev,
                      [contentLang]: { ...(prev[contentLang] || { cta: 'View Offer', message: '' }), title: e.target.value }
                    }))}
                    placeholder="Enter notification title..."
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                    CTA Label
                  </label>
                  <input
                    type="text"
                    dir={inputDir}
                    maxLength={24}
                    value={activeContent.cta}
                    onChange={(e) => setContent(prev => ({
                      ...prev,
                      [contentLang]: { ...(prev[contentLang] || { title: '', message: '' }), cta: e.target.value }
                    }))}
                    placeholder="View Offer"
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                  Notification Message <span className="text-[#e66a25]">*</span>
                </label>
                <textarea
                  rows={2}
                  dir={inputDir}
                  maxLength={180}
                  value={activeContent.message}
                  onChange={(e) => setContent(prev => ({
                    ...prev,
                    [contentLang]: { ...(prev[contentLang] || { title: '', cta: 'View Offer' }), message: e.target.value }
                  }))}
                  placeholder="Write your promotional notification message..."
                  className="w-full min-h-[76px] p-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-xs sm:text-sm"
                />
                <div className="text-right text-xs text-[#687686] mt-1">{(activeContent.message || '').length} / 180</div>
              </div>
            </section>

            {/* Section 6: Campaign Summary & Billing */}
            <section className="p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                <span className="w-6 h-6 rounded-[6px] bg-[#fff0e1] text-[#e87420] text-xs font-extrabold grid place-items-center">6</span>
                <span>Campaign Summary &amp; Billing</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">
                    {isFree ? 'Campaign Fee' : 'Maximum Campaign Budget'}
                  </label>
                  <input
                    readOnly
                    value={`${currency}${computedCampaignFee.toLocaleString('en-US')}`}
                    className="w-full h-10 px-3 rounded-[9px] border border-[#e0e5e9] bg-[#f8f9fa] text-sm font-extrabold text-[#101d30]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#101d30] mb-1.5">Ad Payment Status</label>
                  {isFree ? (
                    <div className="h-10 px-3 rounded-[9px] border border-[#c9ead7] bg-[#edf9f1] text-[#087d51] text-xs font-bold flex items-center">
                      Free · No payment required
                    </div>
                  ) : (
                    <div className={`h-10 px-3 rounded-[9px] border text-xs flex items-center justify-between gap-2 ${
                      paymentStatus === 'verified_paid'
                        ? 'border-[#c9ead7] bg-[#edf9f1] text-[#087d51]'
                        : 'border-[#f3dfad] bg-[#fff9e8] text-[#a16316]'
                    }`}>
                      <strong className="truncate">
                        {paymentStatus === 'verified_paid' ? `Verified Paid (${paymentMethod})` : 'Unpaid / Not verified'}
                      </strong>
                      <button
                        type="button"
                        onClick={() => setIsPaymentModalOpen(true)}
                        className="px-2.5 py-1 rounded-[6px] border border-[#dfe4e9] bg-white text-[#101d30] text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        {paymentStatus === 'verified_paid' ? 'Edit' : 'Review Payment'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs text-[#687686]">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>
                  {isFree
                    ? 'Free allowance and customer protection limits apply. Never mixed with weekly ৳5 platform fee settlements.'
                    : 'Only accepted notifications are charged. Unused budget returns to Ads Balance after all sessions complete.'}
                </span>
              </div>
            </section>

            {/* Footer */}
            <div className="px-5 py-4 bg-[#fafbfc] flex flex-wrap items-center justify-end gap-2.5">
              <span className="mr-auto flex items-center gap-1.5 text-xs text-[#687686]">
                <Info className="w-3.5 h-3.5" />
                <span>{isFree ? 'Free weekly allowance applies.' : 'Payment verification required before launch.'}</span>
              </span>
              <button
                type="button"
                onClick={() => setSubTab('manage')}
                className="px-4 py-2 rounded-[9px] border border-[#dfe4e9] bg-white text-[#101d30] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !selectedOffer || !campaignName.trim()}
                onClick={() => handleSaveCampaign('draft')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] border border-[#dfe4e9] bg-white hover:border-orange-400 text-[#101d30] text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                disabled={submitting || !isLaunchReady}
                onClick={() => setIsReviewLaunchOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] bg-[#ff700b] hover:bg-[#e85f06] text-white text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                {deliveryType === 'now' ? <Send className="w-3.5 h-3.5" /> : <CalendarDays className="w-3.5 h-3.5" />}
                <span>
                  {deliveryType === 'now'
                    ? 'Send Now'
                    : deliveryType === 'approval'
                    ? 'Create Campaign'
                    : 'Schedule Campaign'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Sticky Column: Live Preview + Campaign Summary + Fair Usage */}
          <aside className="space-y-4 xl:sticky xl:top-4">
            {/* Live Preview Card */}
            <div className="bg-white border border-[#e1e6ed] rounded-[13px] overflow-hidden">
              <div className="px-4 py-3 bg-[#fff9f3] border-b border-[#f1e8dc] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#f76c12]" />
                <h2 className="text-sm font-bold text-[#101d30]">Live Preview</h2>
              </div>

              <div className="p-3.5 bg-[#eaf0f6] m-3.5 rounded-[10px]">
                <div className="bg-white rounded-[8px] p-3 shadow-xs">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#687686] mb-2">
                    <Bell className="w-3.5 h-3.5 text-[#f76c12]" />
                    <span>PhoneMenu</span>
                    <span className="ml-auto">now</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <strong className="block text-xs font-bold text-[#101d30] truncate">
                        {activeContent.title || 'Notification title'}
                      </strong>
                      <p className="text-[11px] text-[#101d30] mt-1 leading-snug break-words">
                        {activeContent.message || 'Notification message'}
                      </p>
                      <p className="text-[11px] font-bold text-[#f76c12] mt-1.5">
                        {activeContent.cta || 'View Offer'} →
                      </p>
                    </div>
                    {selectedOffer?.image && (
                      <img
                        src={resolveMediaUrl(selectedOffer.image, '/Food.gif')}
                        alt={selectedOffer.title}
                        className="w-11 h-11 rounded-[6px] object-cover shrink-0 bg-slate-900"
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="px-3.5 pb-3.5">
                <p className="text-xs font-semibold text-[#687686] mb-2">In-App Notification Preview</p>
                <div className="bg-[#111923] rounded-[9px] p-3 text-white">
                  <div className="text-[11px] text-center mb-2 text-slate-300">Notifications</div>
                  <div className="border border-[#785526] rounded-[7px] p-2.5 bg-[#201c17] flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <strong className="block text-xs font-bold text-white truncate">
                        {activeContent.title || 'Notification title'}
                      </strong>
                      <p className="text-[10px] text-[#c7c7c7] mt-1 leading-snug break-words">
                        {activeContent.message || 'Notification message'}
                      </p>
                      <p className="text-[#f7a443] text-[11px] font-semibold mt-1.5">
                        {activeContent.cta || 'View Offer'} →
                      </p>
                    </div>
                    {selectedOffer?.image && (
                      <img
                        src={resolveMediaUrl(selectedOffer.image, '/Food.gif')}
                        alt={selectedOffer.title}
                        className="w-11 h-11 rounded-[6px] object-cover shrink-0"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Summary Card */}
            <div className="bg-white border border-[#e1e6ed] rounded-[13px] overflow-hidden">
              <div className="px-4 py-3 bg-[#fff6eb] border-b border-[#f1e8dc] flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#f76c12]" />
                <h2 className="text-sm font-bold text-[#101d30]">Campaign Summary</h2>
              </div>
              <div className="px-4 divide-y divide-[#eff0f2] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Store className="w-3.5 h-3.5 text-[#f76c12]" /> Restaurant</span>
                  <strong className="text-right font-bold text-[#101d30]">{selectedRestaurant?.name || '—'}</strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5 text-[#f76c12]" /> Selected Promotion</span>
                  <strong className="text-right font-bold text-[#101d30] truncate max-w-[160px]">{selectedOffer?.title || 'None'}</strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-[#f76c12]" /> Audience</span>
                  <strong className="text-right font-bold text-[#101d30]">{isFree ? 'My Followers' : 'All Followers'}</strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-[#f76c12]" /> {isFree ? 'Sending Sessions' : 'Package'}</span>
                  <strong className="text-right font-bold text-[#101d30]">{isFree ? '1 free send' : `${selectedPackage?.name || ''} Package`}</strong>
                </div>
                {isFree ? (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5 text-[#f76c12]" /> Delivery</span>
                    <strong className="text-right font-bold text-[#101d30]">
                      {deliveryType === 'now' ? 'Send Now' : deliveryType === 'approval' ? 'On approval' : formatScheduleDisplay(scheduledDate, scheduledTime)}
                    </strong>
                  </div>
                ) : (
                  <>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#6b7786] inline-flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-[#f76c12]" /> Selected Week</span>
                      <strong className="text-right font-bold text-[#101d30]">{currentWeekAvailability.label}</strong>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5 text-[#f76c12]" /> Sending Slots</span>
                      <strong className="text-right font-bold text-[#101d30]">
                        {selectedSlots.length} of {deliveryType === 'schedule' ? (selectedPackage?.sendingSessions || 1) : 1} selected
                      </strong>
                    </div>
                  </>
                )}
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Bell className="w-3.5 h-3.5 text-[#f76c12]" /> Max. Notifications</span>
                  <strong className="text-right font-bold text-[#101d30]">
                    {isFree ? estimatedAudienceCount.toLocaleString('en-US') : Number(selectedPackage?.maxNotifications || 0).toLocaleString('en-US')}
                  </strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-[#f76c12]" /> Language</span>
                  <strong className="text-right font-bold text-[#101d30]">{selectedLanguageLabel}</strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-[#f76c12]" /> Frequency Guard</span>
                  <strong className="text-right font-bold text-[#101d30]">{isUnlimitedMode ? 'Unlimited' : `${frequencyLimit} / user / 24h`}</strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5 text-[#f76c12]" /> {isFree ? 'Campaign Fee' : 'Maximum Budget'}</span>
                  <strong className="text-lg font-extrabold text-[#e86b11] tabular-nums">
                    {currency}{computedCampaignFee.toLocaleString('en-US')}
                  </strong>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6b7786] inline-flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-[#f76c12]" /> Status</span>
                  {isLaunchReady ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-[8px] bg-[#ecfaf4] text-[#07855d]">
                      ● Ready to {deliveryType === 'now' ? 'Send' : deliveryType === 'approval' ? 'Create' : 'Schedule'}
                    </span>
                  ) : !isFree && paymentStatus !== 'verified_paid' ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-[8px] bg-[#fff4db] text-[#9b6011]">
                      ● Awaiting Payment
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#687686]">Incomplete</span>
                  )}
                </div>
              </div>
            </div>

            {/* Fair Usage Card */}
            <div className="bg-[#fffaf5] border border-[#f1e6d6] rounded-[13px] p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#101d30]">
                <Info className="w-4 h-4 text-[#f76c12]" />
                <span>Fair usage</span>
              </div>
              <p className="text-xs text-[#687686] leading-relaxed">
                Free Native: {freeDailyLimit} session/day, {notifSettings.freeWeeklyLimit} sessions/week (independent counter). Paid Platform-wide: {notifSettings.paidWeeklyLimit} default sessions/week, own followers excluded, customer protection {maxAllowedProtection} Paid/day per restaurant. Only opted-in customers are eligible.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: MANAGE NOTIFICATION CAMPAIGNS                                */}
      {/* =================================================================== */}
      {subTab === 'manage' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-[10px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Notification Campaigns</h3>
                <p className="text-sm text-slate-500">Search, monitor, schedule, pause and track notification campaign sessions &amp; billing.</p>
              </div>
              <button
                type="button"
                onClick={() => downloadNotificationCsv(filteredCampaigns, 'PhoneMenu_Notification_Campaigns.csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border border-slate-200 bg-white hover:border-orange-400 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Report</span>
              </button>
            </div>

            {/* Filters */}
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-2.5 bg-slate-50/60">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search campaign ID, restaurant or offer..."
                  className="w-full pl-9 pr-3 py-2 rounded-[7px] border border-slate-300 bg-white text-xs sm:text-sm"
                />
              </div>
              <select
                value={restaurantFilter}
                onChange={(e) => setRestaurantFilter(e.target.value)}
                className="px-3 py-2 rounded-[7px] border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="All Restaurants">All Restaurants</option>
                {activeRestaurants.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-[7px] border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="All Status">All Status</option>
                {Object.keys(STATUS_BADGE_MAP).map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-3">Restaurant / Campaign</th>
                    <th className="px-3.5 py-3">Audience / Package</th>
                    <th className="px-3.5 py-3">Next / Scheduled Slot</th>
                    <th className="px-3.5 py-3">Sessions</th>
                    <th className="px-3.5 py-3">Sent</th>
                    <th className="px-3.5 py-3">Delivered</th>
                    <th className="px-3.5 py-3">Clicks</th>
                    <th className="px-3.5 py-3">CTR</th>
                    <th className="px-3.5 py-3">Spent / Budget</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {loadingOverview ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                        Loading notification campaigns from Supabase...
                      </td>
                    </tr>
                  ) : filteredCampaigns.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                        No notification campaigns found. Click <strong>Create Notification Campaign</strong> to launch one.
                      </td>
                    </tr>
                  ) : (
                    (() => {
                      const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / 10));
                      const safePage = Math.min(notifPage, totalPages);
                      return filteredCampaigns.slice((safePage - 1) * 10, safePage * 10);
                    })().map(c => {
                      const nextSess = (c.sessions || []).find(s => s.status === 'Scheduled') || null;
                      const dispDate = nextSess?.dateKey || c.scheduledDate;
                      const dispTime = nextSess?.time24 || c.scheduledTime;
                      const isScheduledRow = c.status === 'Scheduled' || (c.status === 'Running' && Boolean(nextSess));
                      const liveCountdown = isScheduledRow ? formatLiveCountdown(dispDate, dispTime, nowTick) : null;
                      const completedSessions = (c.sessions || []).filter(s => ['Completed', 'Skipped'].includes(s.status)).length;
                      const totalSessions = (c.sessions || []).length || 1;
                      return (
                        <tr
                          key={c.id}
                          className={
                            isScheduledRow
                              ? 'bg-sky-50/70 hover:bg-sky-100/70 border-l-4 border-l-sky-500 transition-colors'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-3.5 py-3">
                            <div className="font-bold text-slate-900">{c.restaurantName}</div>
                            <div className="text-xs text-slate-600">{c.id} · {c.offerSnapshot?.title || c.campaignName}</div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="flex items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                c.audienceType === 'native' || c.billingType === 'free'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-orange-50 text-orange-700'
                              }`}>
                                {c.audienceType === 'native' || c.billingType === 'free' ? 'Native · Free' : 'Platform-wide'}
                              </span>
                              {c.isUnlimitedDirectSend && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Unlimited</span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5">{c.packageName || 'Free Native'}</div>
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap text-slate-700">
                            <div className="text-xs sm:text-[13px] font-medium">{formatScheduleDisplay(dispDate, dispTime)}</div>
                            {liveCountdown && (
                              <div className="text-xs font-bold text-sky-700 tabular-nums mt-0.5">
                                ⏱ {liveCountdown}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-bold tabular-nums">
                            {completedSessions} / {totalSessions}
                          </td>
                          <td className="px-3.5 py-3 font-bold tabular-nums">{(c.metrics?.sent || 0).toLocaleString('en-US')}</td>
                          <td className="px-3.5 py-3 tabular-nums text-slate-600">
                            {c.metrics?.delivered === null || c.metrics?.delivered === undefined ? 'N/A' : c.metrics.delivered.toLocaleString('en-US')}
                          </td>
                          <td className="px-3.5 py-3 font-bold tabular-nums">{(c.metrics?.clicks || 0).toLocaleString('en-US')}</td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            <div className="font-bold text-slate-900">{c.ctr !== null ? `${c.ctr}%` : '—'}</div>
                            <div className="text-[11px] text-slate-500">{c.metrics?.sent ? 'Sent-based' : '—'}</div>
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            {c.billingType === 'free' || c.audienceType === 'native' ? (
                              <span className="text-xs font-bold text-emerald-700">Free (৳0)</span>
                            ) : (
                              <>
                                <div className="font-bold text-slate-900 tabular-nums">
                                  {c.restaurantCurrency}{Number(c.actualSpent || 0).toFixed(2)} / {Number(c.maxBudget ?? c.campaignFee ?? 0).toFixed(0)}
                                </div>
                                <div className={`text-[11px] font-bold ${c.paymentStatus === 'verified_paid' ? 'text-emerald-700' : 'text-amber-700'}`}>
                                  {c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'}
                                </div>
                              </>
                            )}
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            <span className={`inline-block px-2 py-0.5 rounded-[5px] border text-xs font-bold ${STATUS_BADGE_MAP[c.status] || STATUS_BADGE_MAP.Draft}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailsCampaignId(c.id);
                                  setSubTab('performance');
                                }}
                                className="px-2 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-xs font-semibold text-slate-700 bg-white cursor-pointer"
                              >
                                View Details
                              </button>
                              {['Draft', 'Scheduled', 'Awaiting Approval'].includes(c.status) && (
                                <button
                                  type="button"
                                  onClick={() => handleRowAction(c, 'Edit')}
                                  className="px-2 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-xs font-semibold text-slate-700 bg-white cursor-pointer"
                                >
                                  Edit
                                </button>
                              )}
                              {c.status === 'Awaiting Approval' && (
                                <button
                                  type="button"
                                  onClick={() => handleRowAction(c, 'Approve & Send')}
                                  className="px-2 py-1 rounded-[5px] border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold cursor-pointer"
                                >
                                  Approve &amp; Send
                                </button>
                              )}
                              {(c.status === 'Sending' || c.status === 'Running') && (
                                <button
                                  type="button"
                                  onClick={() => handleRowAction(c, 'Pause')}
                                  className="px-2 py-1 rounded-[5px] border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold cursor-pointer"
                                >
                                  Pause
                                </button>
                              )}
                              {c.status === 'Paused' && (
                                <button
                                  type="button"
                                  onClick={() => handleRowAction(c, 'Resume')}
                                  className="px-2 py-1 rounded-[5px] border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer"
                                >
                                  Resume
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
            </div>

            <TablePagination
              currentPage={notifPage}
              totalItems={filteredCampaigns.length}
              pageSize={10}
              onPageChange={setNotifPage}
              itemLabel="notification campaigns"
              rightExtra={`Timezone: ${DEFAULT_TIMEZONE}`}
            />
          </div>

          {/* Smart Native Notification Delivery Queue Timeline */}
          {(() => {
            const intervalMins = Number(notifSettings.nativeDeliveryIntervalMinutes ?? 30);
            const rawQ = (overview.nativeDeliveryQueue || []).filter(q => q && q.status !== 'Cancelled');
            const waveMap = new Map();
            rawQ.forEach(q => {
              const bucketMin = Math.floor(Number(q.scheduledForMs || 0) / 60000);
              const key = `${q.campaignId}::${bucketMin}::${q.status}`;
              const prev = waveMap.get(key);
              if (prev) {
                prev.count += 1;
              } else {
                waveMap.set(key, {
                  key,
                  campaignId: q.campaignId,
                  restaurantName: q.restaurantName || 'Restaurant',
                  status: q.status,
                  scheduledForMs: Number(q.scheduledForMs || 0),
                  count: 1
                });
              }
            });
            const waves = Array.from(waveMap.values())
              .sort((a, b) => a.scheduledForMs - b.scheduledForMs)
              .slice(-15);
            const activeQueuedTotal = rawQ.filter(q => q.status === 'Queued').length;

            return (
              <div className="bg-white border border-slate-200 rounded-[12px] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Native Notification Delivery Queue</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Minimum delivery interval: {intervalMins} {intervalMins === 1 ? 'minute' : 'minutes'} per customer
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-[7px] text-xs font-bold border ${
                      activeQueuedTotal > 0
                        ? 'bg-[#fff7ee] text-[#c76512] border-[#f8d7b6]'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}>
                      {activeQueuedTotal} Queued
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ran = await processDueNativeNotificationQueue();
                        await loadOverviewData(true, true);
                        onShowToast && onShowToast(
                          ran.length > 0
                            ? `Delivered ${ran.length} due queued notification(s).`
                            : (activeQueuedTotal === 0
                              ? 'Queue is empty — all native notifications have been delivered.'
                              : 'Queue checked — next intervals not yet due.')
                        );
                      }}
                      className="px-2.5 py-1 rounded-[7px] border border-slate-200 bg-white hover:border-orange-400 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Check Due Queue
                    </button>
                  </div>
                </div>

                {waves.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    No Native Follower notifications queued yet. When multiple restaurants send Native notifications to the same customer, they automatically line up here at {intervalMins}-minute intervals.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {waves.map((wave, idx) => {
                      const timeLabel = (() => {
                        try {
                          return new Intl.DateTimeFormat('en-US', {
                            timeZone: 'Asia/Dhaka',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          }).format(new Date(wave.scheduledForMs));
                        } catch {
                          return '—';
                        }
                      })();
                      const isSent = wave.status === 'Sent';
                      return (
                        <React.Fragment key={wave.key}>
                          <div className="flex items-center gap-4">
                            <span className="w-16 text-xs font-medium text-slate-500 tabular-nums shrink-0">
                              {timeLabel}
                            </span>
                            <div className="flex-1 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] border border-slate-100 bg-slate-50/70">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-9 h-9 rounded-[9px] bg-[#fff0e2] text-[#f76c12] grid place-items-center shrink-0">
                                  <Bell className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-slate-900 truncate">{wave.restaurantName}</div>
                                  <div className="text-xs text-slate-500">
                                    Native Notification · {wave.count} {wave.count === 1 ? 'recipient' : 'recipients'}
                                  </div>
                                </div>
                              </div>
                              <span className={`text-xs font-bold shrink-0 ${isSent ? 'text-[#0b8a58]' : 'text-slate-500'}`}>
                                {isSent ? 'Sent' : 'Queued'}
                              </span>
                            </div>
                          </div>
                          {idx < waves.length - 1 && (
                            <div className="flex items-center gap-4 py-0.5">
                              <span className="w-16 shrink-0" />
                              <div className="pl-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                                <span className="text-slate-400">↓</span>
                                <span>{intervalMins} min interval</span>
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="bg-white border border-slate-200 rounded-[10px] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-bold text-slate-900">Sent &amp; Failed / Skipped</div>
              <p className="text-slate-500 mt-1">Sent = accepted by PhoneMenu Push Engine. Failed/Skipped notifications are never charged.</p>
            </div>
            <div>
              <div className="font-bold text-slate-900">Opened / Offer Views (Unique Token)</div>
              <p className="text-slate-500 mt-1">Each session notification carries a unique token. Both Opened &amp; Offer Views increment +1 once when landed.</p>
            </div>
            <div>
              <div className="font-bold text-slate-900">Sent-based CTR &amp; Settlement</div>
              <p className="text-slate-500 mt-1">CTR = Unique Clicks ÷ Total Sent × 100. Unused paid campaign budget automatically returns to Ads Balance.</p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: NOTIFICATION CAMPAIGN PERFORMANCE (V2 SESSIONS & BILLING)   */}
      {/* =================================================================== */}
      {subTab === 'performance' && activeDetailsCampaign && (() => {
        const c = activeDetailsCampaign;
        const m = c.metrics || {};
        const target = Math.max(0, Number(m.targetRecipients || 0));
        const sent = Number(m.sent || 0);
        const delivered = m.delivered;
        const opened = Number(m.opened || 0);
        const offerViews = Number(m.offerViews || 0);
        const clicks = Number(m.clicks || 0);
        const failed = Number(m.failed || 0);
        const skipped = Number(m.skipped || 0);
        const known = delivered !== null && delivered !== undefined;
        const isFreeCamp = c.billingType === 'free' || c.audienceType === 'native';

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubTab('manage')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Campaign Performance — {c.restaurantName}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {c.id} · {c.offerSnapshot?.title || 'Offer'} · <strong className="text-slate-800">{c.status}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadNotificationCsv([c], `${c.id}_Performance_Report.csv`)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Report</span>
                </button>
                {(c.status === 'Sending' || c.status === 'Running') && (
                  <button
                    type="button"
                    onClick={() => handleRowAction(c, 'Pause')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                )}
                {c.status === 'Paused' && (
                  <button
                    type="button"
                    onClick={() => handleRowAction(c, 'Resume')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] border border-emerald-300 bg-emerald-50 text-emerald-700 text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                )}
                {c.status === 'Awaiting Approval' && (
                  <button
                    type="button"
                    onClick={() => handleRowAction(c, 'Approve & Send')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] bg-[#f76b00] text-white text-xs font-bold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Approve &amp; Send</span>
                  </button>
                )}
                {['Draft', 'Scheduled', 'Awaiting Approval', 'Sending', 'Running', 'Paused'].includes(c.status) && (
                  <button
                    type="button"
                    onClick={() => handleRowAction(c, 'Cancel')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[7px] border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Cancel Campaign</span>
                  </button>
                )}
              </div>
            </div>

            {/* Metadata Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              {[
                ['Campaign Status', c.status],
                ['Audience Type', isFreeCamp ? 'My Followers (Free)' : `Platform-wide (${c.packageName || 'Paid'})`],
                ['Actual Spent', isFreeCamp ? 'Free (৳0.00)' : `${c.restaurantCurrency}${Number(c.actualSpent || 0).toFixed(2)}`],
                ['Unused Budget Returned', isFreeCamp ? '—' : `${c.restaurantCurrency}${Number(c.unusedBudgetReturned || 0).toFixed(2)}`],
                ['Payment Status', isFreeCamp ? 'Free' : (c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid')],
                ['Frequency Guard', c.frequencyLimit === 0 ? 'Unlimited / Direct' : `${c.frequencyLimit || 1} / user / 24h`]
              ].map(([k, v]) => (
                <div key={k} className="p-3 rounded-[8px] border bg-white border-slate-200">
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className="text-sm font-bold text-slate-900 mt-1 truncate">{v}</div>
                </div>
              ))}
            </div>

            {/* KPIs */}
            <div className="bg-white border border-slate-200 rounded-[10px] p-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                {[
                  ['Target Recipients', target.toLocaleString('en-US'), 'Estimated eligible', false],
                  ['Total Sent', sent.toLocaleString('en-US'), 'Accepted by push engine', false],
                  ['Delivered', known ? delivered.toLocaleString('en-US') : 'N/A', known ? 'Confirmed device delivery' : 'Not available', false],
                  ['Opened / Views', offerViews.toLocaleString('en-US'), 'Token-verified landings', false],
                  ['Unique Clicks', clicks.toLocaleString('en-US'), 'Notification interactions', false],
                  ['Sent-based CTR', c.ctr !== null ? `${c.ctr}%` : '—', 'Unique clicks / total sent', true]
                ].map(([label, val, sub, em]) => (
                  <div
                    key={label}
                    className={`p-3 rounded-[8px] border ${
                      em ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="text-xs opacity-80">{label}</div>
                    <div className="text-xl font-extrabold mt-1 tabular-nums">{val}</div>
                    <div className="text-xs opacity-75 mt-0.5">{sub}</div>
                  </div>
                ))}
              </div>

              {/* Sending Session History Table */}
              {Array.isArray(c.sessions) && c.sessions.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    Sending Session History ({c.sessions.length})
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-[8px]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3.5 py-2.5">Session</th>
                          <th className="px-3.5 py-2.5">Scheduled Time</th>
                          <th className="px-3.5 py-2.5">Audience Cap</th>
                          <th className="px-3.5 py-2.5">Accepted</th>
                          <th className="px-3.5 py-2.5">Skipped</th>
                          <th className="px-3.5 py-2.5">Failed</th>
                          <th className="px-3.5 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {c.sessions.map((s, idx) => (
                          <tr key={s.sessionId || idx}>
                            <td className="px-3.5 py-2.5 font-bold text-slate-900">Session {s.sessionNumber || idx + 1}</td>
                            <td className="px-3.5 py-2.5 text-slate-700">{formatScheduleDisplay(s.dateKey, s.time24)}</td>
                            <td className="px-3.5 py-2.5 tabular-nums">{s.audienceLimit ? Number(s.audienceLimit).toLocaleString('en-US') : 'Eligible'}</td>
                            <td className="px-3.5 py-2.5 font-bold tabular-nums">{Number(s.acceptedCount || 0).toLocaleString('en-US')}</td>
                            <td className="px-3.5 py-2.5 tabular-nums">{Number(s.skippedCount || 0).toLocaleString('en-US')}</td>
                            <td className="px-3.5 py-2.5 tabular-nums text-rose-600">{Number(s.failedCount || 0).toLocaleString('en-US')}</td>
                            <td className="px-3.5 py-2.5">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{s.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-[7px] bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  Unique token-based engagement tracking: Opened ({opened}), Offer Views ({offerViews}), Failed ({failed}), Skipped ({skipped}).
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =================================================================== */}
      {/* MODAL 1: MANUAL AD PAYMENT VERIFICATION                             */}
      {/* =================================================================== */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsPaymentModalOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Verify Notification Ad Payment</h3>
              <button type="button" onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs sm:text-sm">
              <div className="p-3 rounded-[8px] bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Maximum Campaign Budget</span>
                <strong className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {currency}{computedCampaignFee.toFixed(2)}
                </strong>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-[7px] border border-slate-300 text-xs sm:text-sm bg-white"
                >
                  <option value="bKash">bKash Merchant / Manual</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash / Office Receipt</option>
                  <option value="Nagad">Nagad</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Transaction Reference</label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. TXN8829103"
                  className="w-full px-3 py-2 rounded-[7px] border border-slate-300 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Admin Notes</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Verified payment from restaurant owner"
                  className="w-full px-3 py-2 rounded-[7px] border border-slate-300 text-xs sm:text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setIsPaymentModalOpen(false)} className="px-4 py-2 rounded-[7px] border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentStatus('verified_paid');
                  setIsPaymentModalOpen(false);
                  onShowToast && onShowToast('Notification campaign payment marked Verified Paid.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark as Verified Paid</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: REVIEW & CONFIRM LAUNCH                                    */}
      {/* =================================================================== */}
      {isReviewLaunchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsReviewLaunchOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Review Notification Campaign</h3>
              <button type="button" onClick={() => setIsReviewLaunchOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-xs">
              <p className="text-slate-500 mb-2">Confirm the selected offer, audience and delivery schedule before dispatching.</p>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Restaurant</span><strong>{selectedRestaurant?.name}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Offer</span><strong>{selectedOffer?.title}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Audience</span><strong>{isFree ? `My Followers (${estimatedAudienceCount})` : `All Followers (${selectedPackage?.name})`}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Language</span><strong>{selectedLanguageLabel}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Delivery</span><strong>{deliveryType === 'now' ? 'Send Now' : deliveryType === 'approval' ? 'On Approval' : `${selectedSlots.length || 1} scheduled send(s)`}</strong></div>
              <div className="flex justify-between py-1"><span className="text-slate-500">{isFree ? 'Campaign Fee' : 'Maximum Budget'}</span><strong className="text-emerald-700">{currency}{computedCampaignFee.toFixed(2)}</strong></div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setIsReviewLaunchOpen(false)} className="px-4 py-2 rounded-[7px] border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSaveCampaign('launch')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Processing...' : deliveryType === 'now' ? 'Confirm & Send' : 'Confirm & Schedule'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: EDIT RESTAURANT WEEKLY PAID LIMIT OVERRIDE                 */}
      {/* =================================================================== */}
      {isOverrideModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsOverrideModalOpen(false)}>
          <form
            onSubmit={handleSaveOverride}
            className="w-full max-w-md bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Set Paid Weekly Limit</h3>
                <p className="text-xs text-slate-500">{selectedRestaurant?.name}</p>
              </div>
              <button type="button" onClick={() => setIsOverrideModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs sm:text-sm">
              <div className="p-3 rounded-[8px] bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600">Default Paid Limit</span>
                <strong>{restoLimitInfo.defaultPaidLimit} sends / week</strong>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Custom Paid Weekly Limit</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={overrideInput}
                  onChange={e => setOverrideInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-[7px] border border-slate-300 text-xs sm:text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Override <span className="text-orange-600">*</span></label>
                <textarea
                  rows={3}
                  maxLength={300}
                  required
                  value={overrideReasonInput}
                  onChange={e => setOverrideReasonInput(e.target.value)}
                  placeholder="e.g. Approved promotional campaign."
                  className="w-full px-3 py-2 rounded-[7px] border border-slate-300 text-xs sm:text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!restoLimitInfo.isCustom || overrideSaving}
                onClick={handleRestoreOverride}
                className="text-xs font-semibold text-[#b45a18] underline disabled:opacity-45 cursor-pointer"
              >
                Restore Default
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setIsOverrideModalOpen(false)} className="px-4 py-2 rounded-[7px] border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={overrideSaving}
                  className="px-4 py-2 rounded-[7px] bg-[#ff710b] hover:bg-[#e85f06] text-white text-xs font-bold cursor-pointer"
                >
                  {overrideSaving ? 'Updating...' : 'Update Limit'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
