import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Megaphone,
  Layers,
  Bell,
  Image as ImageIcon,
  Eye,
  MousePointerClick,
  Users,
  Store,
  Clock3,
  Tag,
  Plus,
  ArrowRight,
  CheckCircle2,
  X,
  BarChart3,
  CalendarDays,
  Send,
  Sparkles,
  AlertCircle,
  Save,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
  UserPlus,
  MessageSquare,
  ClipboardList,
  Zap,
  Activity,
  Headphones,
  Wallet,
  Globe,
  Info,
  Pencil,
  Home
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import TablePagination from './TablePagination';
import {
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone
} from '../super/digitalMarketingService';
import {
  fetchNotificationAudienceStats,
  findNextAvailableWeek,
  formatTime12h,
  getDhakaWeekStart,
  getNotificationWeeksList,
  getNowInDhaka,
  getWeeklyNotificationUsage,
  getWeeklySlotAvailability
} from '../super/notificationMarketingService';
import {
  getRestaurantDigitalAdsOverview,
  processDueAutoApproveFreeNotificationRequests,
  submitAdRequest,
  restaurantRespondToAdRequest,
  formatShortPeriod
} from '../super/digitalAdsRequestService';
import {
  createDefaultAdsPricingSettings,
  loadAdsPricingSettings,
  computeCustomBudgetMetrics,
  convertBdtAmount,
  resolvePricingForCurrency
} from '../super/adsPricingService';

const CAMPAIGN_STATUS_STYLE = {
  Running: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  Sending: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  Scheduled: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  Completed: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60'
};

const REQUEST_STATUS_STYLE = {
  Draft: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  'Pending Approval': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  'Changes Requested': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  'Awaiting Payment': 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
  Cancelled: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
};

const DURATION_OPTIONS = [
  { days: 3, label: '3 days' },
  { days: 5, label: '5 days' },
  { days: 7, label: '7 days' },
  { days: 10, label: '10 days' },
  { days: 15, label: '15 days' },
  { days: 30, label: '30 days' }
];

const BUDGET_PRESETS = [300, 500, 1000, 1500, 2000];

const MiniSparkline = ({ color = '#f97316' }) => (
  <svg viewBox="0 0 64 20" className="w-16 h-5 shrink-0" fill="none" aria-hidden="true">
    <path
      d="M2 16 C 12 15, 20 12, 30 13 C 42 14, 50 7, 62 3"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const formatSubmittedDateTime = (iso) => {
  if (!iso) return 'Draft (not submitted)';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 16);
  }
};

const formatSummaryDate = (dateKey) => {
  if (!dateKey) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric'
    }).format(new Date(`${dateKey}T00:00:00`));
  } catch {
    return dateKey;
  }
};

export default function RestaurantDigitalAdsView({
  restaurantId,
  restaurantName = 'Restaurant',
  restaurantSlug = '',
  restaurantLogo = '',
  currency = '৳',
  featuredSliders = [],
  isDark = false,
  openRequestSignal = 0
}) {
  const [overview, setOverview] = useState({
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
    requests: []
  });
  const [loading, setLoading] = useState(true);
  const [campaignFilter, setCampaignFilter] = useState('All'); // 'All' | 'Running' | 'Scheduled' | 'Completed'
  const [campaignsPage, setCampaignsPage] = useState(1);
  const [requestsPage, setRequestsPage] = useState(1);
  const [snapshotRange, setSnapshotRange] = useState('all'); // 'today' | '7d' | '30d' | 'all'

  useEffect(() => {
    setCampaignsPage(1);
  }, [campaignFilter]);
  const [mobileView, setMobileView] = useState('overview'); // 'overview' | 'campaigns' | 'results' | 'requests'
  const [mobileCampaignsExpanded, setMobileCampaignsExpanded] = useState(false);

  // Modals
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestSuccessRecord, setRequestSuccessRecord] = useState(null);
  const [detailsCampaign, setDetailsCampaign] = useState(null);
  const [detailsRequest, setDetailsRequest] = useState(null);
  const perfKpiSliderRef = useRef(null);

  const slidePerfKpiCards = (dir) => {
    if (!perfKpiSliderRef.current) return;
    perfKpiSliderRef.current.scrollBy({
      left: dir * 320,
      behavior: 'smooth'
    });
  };

  // Request Modal Form State
  const [editingRequestId, setEditingRequestId] = useState(null);
  const [reqChannel, setReqChannel] = useState('more_offers'); // 'more_offers' | 'notification'
  const [selectedSliderIds, setSelectedSliderIds] = useState([]);
  const [reqCampaignName, setReqCampaignName] = useState('');
  const [reqStartDate, setReqStartDate] = useState(() => getDateKeyInTimezone(DEFAULT_TIMEZONE));
  const [reqDurationDays, setReqDurationDays] = useState(7);
  const [reqDailyBudget, setReqDailyBudget] = useState(500);
  const [reqPricingMode, setReqPricingMode] = useState('custom'); // 'package' | 'custom'
  const [reqPackageId, setReqPackageId] = useState(null);
  const [adsPricing, setAdsPricing] = useState(() => createDefaultAdsPricingSettings());
  const [reqSendTime, setReqSendTime] = useState('18:00');
  const [reqAudienceTarget, setReqAudienceTarget] = useState('native');
  // V2 Notification Request State
  const [notifAudienceType, setNotifAudienceType] = useState('native'); // 'native' | 'paid'
  const [notifPackageId, setNotifPackageId] = useState('npkg_basic');
  const [notifWeeksList] = useState(() => getNotificationWeeksList(4));
  const [notifWeekStart, setNotifWeekStart] = useState(() => getDhakaWeekStart());
  const [notifWeekAvail, setNotifWeekAvail] = useState({});
  const [notifSelectedSlots, setNotifSelectedSlots] = useState([]); // slotId strings
  const [notifWeeklyUsage, setNotifWeeklyUsage] = useState({
    free: { limit: 5, used: 0, reserved: 0, consumed: 0, available: 5 },
    paid: { limit: 5, used: 0, reserved: 0, consumed: 0, available: 5 }
  });
  const [notifAudienceCounts, setNotifAudienceCounts] = useState({ native: 0, all: 0 });
  const [reqNotes, setReqNotes] = useState('');
  const [reqDirty, setReqDirty] = useState(false);
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState('');
  const modalScrollRef = useRef(null);

  const activePublishedSliders = useMemo(
    () => (featuredSliders || []).filter(s => s.isActive !== false && s.is_active !== false),
    [featuredSliders]
  );

  const loadData = async (silent = false, forceRefresh = false) => {
    if (!restaurantId) return;
    if (!silent) setLoading(true);
    try {
      const [data, pricingData] = await Promise.all([
        getRestaurantDigitalAdsOverview(restaurantId, forceRefresh),
        loadAdsPricingSettings(forceRefresh)
      ]);
      if (data) setOverview(data);
      if (pricingData) setAdsPricing(pricingData);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(false, false);

    // Real-time synchronization from Supabase across both Super Admin & Restaurant actions
    const channel = supabase
      .channel(`resto_digital_ads_${restaurantId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings'
      }, (payload) => {
        const id = payload?.new?.id || '';
        if (
          id === 'digital_ad_requests_store_v1' ||
          id === 'digital_marketing_store_v1' ||
          id === 'notification_marketing_store_v1' ||
          id === 'ads_pricing_settings_v1'
        ) {
          loadData(true, true);
        }
      })
      .subscribe();

    const handleLocalUpdate = () => loadData(true, true);
    window.addEventListener('digital_ad_requests_updated', handleLocalUpdate);
    window.addEventListener('digital_marketing_updated', handleLocalUpdate);
    window.addEventListener('notification_marketing_updated', handleLocalUpdate);
    window.addEventListener('ads_pricing_updated', handleLocalUpdate);

    const autoApproveInterval = setInterval(() => {
      processDueAutoApproveFreeNotificationRequests().then(ran => {
        if (ran && ran.length > 0) loadData(true, true);
      });
    }, 5000);

    return () => {
      clearInterval(autoApproveInterval);
      supabase.removeChannel(channel);
      window.removeEventListener('digital_ad_requests_updated', handleLocalUpdate);
      window.removeEventListener('digital_marketing_updated', handleLocalUpdate);
      window.removeEventListener('notification_marketing_updated', handleLocalUpdate);
      window.removeEventListener('ads_pricing_updated', handleLocalUpdate);
    };
  }, [restaurantId]);

  const resolvedPricing = useMemo(
    () => resolvePricingForCurrency(adsPricing, currency),
    [adsPricing, currency]
  );

  const currencyMeta = resolvedPricing.currencyMeta;
  const minDailyBudget = Number(resolvedPricing?.rates?.minDailyBudget ?? 0);
  const moreOffersCpm = Number(resolvedPricing?.rates?.moreOffersCpm ?? 100);
  const activeNotifPackages = useMemo(
    () => (resolvedPricing?.notificationPackages || []).filter(p => p.active !== false),
    [resolvedPricing]
  );
  const selectedNotifPackage = useMemo(
    () => activeNotifPackages.find(p => String(p.id) === String(notifPackageId)) || activeNotifPackages[0] || null,
    [activeNotifPackages, notifPackageId]
  );

  const refreshNotificationRequestContext = async (targetWeek = notifWeekStart, forceRefresh = true) => {
    if (!restaurantId) return;
    const [usage, audStats, ...weekRes] = await Promise.all([
      getWeeklyNotificationUsage(restaurantId, targetWeek, null, forceRefresh),
      fetchNotificationAudienceStats(restaurantId),
      ...notifWeeksList.map(w => getWeeklySlotAvailability(w.weekStart, forceRefresh))
    ]);
    if (usage) setNotifWeeklyUsage(usage);
    if (audStats) setNotifAudienceCounts({ native: audStats.native || 0, all: audStats.all || 0 });
    const availMap = {};
    notifWeeksList.forEach((w, idx) => {
      availMap[w.weekStart] = weekRes[idx];
    });
    setNotifWeekAvail(availMap);
    return availMap;
  };

  useEffect(() => {
    if (!isRequestModalOpen || reqChannel !== 'notification' || !restaurantId) return;
    const targetWeek = notifAudienceType === 'native'
      ? getDhakaWeekStart(reqStartDate || getNowInDhaka().dateKey)
      : notifWeekStart;
    getWeeklyNotificationUsage(restaurantId, targetWeek, null, false).then(u => {
      if (u) setNotifWeeklyUsage(u);
    });
  }, [isRequestModalOpen, reqChannel, notifAudienceType, notifWeekStart, reqStartDate, restaurantId]);

  const openRequestModal = (channel = 'more_offers', draftReq = null) => {
    setEditingRequestId(draftReq?.id || null);
    setReqChannel(channel);
    setRequestSuccessRecord(null);
    setReqError('');
    setReqDirty(false);

    if (draftReq) {
      const draftOfferIds = (draftReq.selectedOffers || []).map(o => String(o.id)).filter(Boolean);
      setSelectedSliderIds(draftOfferIds.length > 0 ? draftOfferIds : (activePublishedSliders[0] ? [String(activePublishedSliders[0].id)] : []));
      setReqCampaignName(draftReq.campaignName || '');
      setReqStartDate(draftReq.preferredStartDate || getDateKeyInTimezone(DEFAULT_TIMEZONE));
      setReqDurationDays(Number(draftReq.durationDays || 7));
      setReqDailyBudget(String(draftReq.dailyBudget || Math.max(minDailyBudget, convertBdtAmount(500, currency))));
      setReqPricingMode(draftReq.pricingMode || 'custom');
      setReqPackageId(draftReq.packageId || null);
      setReqSendTime(draftReq.preferredSendTime || '18:00');
      const dAud = draftReq.audienceType || (draftReq.audienceTarget === 'all' ? 'paid' : 'native');
      setNotifAudienceType(dAud);
      setReqAudienceTarget(dAud === 'paid' ? 'all' : 'native');
      if (draftReq.packageId) setNotifPackageId(draftReq.packageId);
      const dWeek = draftReq.scheduledWeekStart || getDhakaWeekStart();
      setNotifWeekStart(dWeek);
      setNotifSelectedSlots((draftReq.selectedSlots || []).map(s => s.slotId || s).filter(Boolean));
      setReqNotes(draftReq.notes || '');
      setIsRequestModalOpen(true);
      loadData(true, true);
      if (channel === 'notification') {
        refreshNotificationRequestContext(dWeek, true).then(availMap => {
          // Prune any draft slot that was booked by someone else while draft sat idle
          const wAvail = availMap?.[dWeek];
          if (wAvail) {
            const availIds = new Set(wAvail.days.flatMap(d => d.slots.filter(s => s.status === 'Available').map(s => s.slotId)));
            setNotifSelectedSlots(prev => prev.filter(sid => availIds.has(sid)));
          }
        });
      }
      return;
    }

    const firstSlider = activePublishedSliders[0] || null;
    setSelectedSliderIds(firstSlider ? [String(firstSlider.id)] : []);
    setReqCampaignName(
      firstSlider
        ? `${firstSlider.title} Promo`
        : `${restaurantName} Special Offer`
    );
    setReqStartDate(getDateKeyInTimezone(DEFAULT_TIMEZONE));
    setReqDurationDays(channel === 'notification' ? 1 : 7);
    const defaultDaily = Math.max(minDailyBudget, convertBdtAmount(500, currency));
    setReqDailyBudget(String(defaultDaily));
    setReqPricingMode('custom');
    setReqPackageId(null);
    setReqSendTime('18:00');
    setReqAudienceTarget('native');
    setNotifAudienceType('native');
    setNotifPackageId(activeNotifPackages[1]?.id || activeNotifPackages[0]?.id || 'npkg_basic');
    const curWeek = getDhakaWeekStart();
    setNotifWeekStart(curWeek);
    setNotifSelectedSlots([]);
    setReqNotes('');
    setIsRequestModalOpen(true);
    if (channel === 'notification') {
      refreshNotificationRequestContext(curWeek, true);
    }
  };

  useEffect(() => {
    if (openRequestSignal > 0) {
      openRequestModal('more_offers');
    }
  }, [openRequestSignal]);

  const toggleSliderSelection = (sliderId) => {
    const idStr = String(sliderId);
    if (reqChannel === 'notification') {
      setSelectedSliderIds([idStr]);
      return;
    }
    setSelectedSliderIds(prev => (
      prev.includes(idStr)
        ? (prev.length > 1 ? prev.filter(x => x !== idStr) : prev)
        : [...prev, idStr]
    ));
  };

  const selectedOfferObjects = useMemo(
    () => activePublishedSliders.filter(s => selectedSliderIds.includes(String(s.id))),
    [activePublishedSliders, selectedSliderIds]
  );

  const activePackages = useMemo(
    () => (resolvedPricing?.packages || []).filter(pkg => pkg.active !== false),
    [resolvedPricing]
  );

  const selectedPackage = useMemo(
    () => (reqPricingMode === 'package' && reqPackageId
      ? activePackages.find(p => String(p.id) === String(reqPackageId)) || null
      : null),
    [reqPricingMode, reqPackageId, activePackages]
  );

  const customBudgetMetrics = useMemo(
    () => computeCustomBudgetMetrics({
      dailyBudget: reqDailyBudget,
      durationDays: reqDurationDays,
      cpmRate: moreOffersCpm
    }),
    [reqDailyBudget, reqDurationDays, moreOffersCpm]
  );

  const isBelowMinDailyBudget = useMemo(
    () => (
      reqChannel === 'more_offers' &&
      reqPricingMode === 'custom' &&
      minDailyBudget > 0 &&
      Number(reqDailyBudget || 0) < minDailyBudget
    ),
    [reqChannel, reqPricingMode, minDailyBudget, reqDailyBudget]
  );

  const effectiveDurationDays = useMemo(() => {
    if (reqChannel === 'notification') return 1;
    if (reqPricingMode === 'package' && selectedPackage) {
      return Math.max(1, Number(selectedPackage.durationDays || 7));
    }
    return Math.max(1, Number(reqDurationDays || 7));
  }, [reqChannel, reqPricingMode, selectedPackage, reqDurationDays]);

  const estimatedBudget = useMemo(() => {
    if (reqChannel === 'notification') {
      if (notifAudienceType === 'native') return 0;
      return Math.max(0, Number(selectedNotifPackage?.maxBudget ?? selectedNotifPackage?.price ?? 0));
    }
    if (reqPricingMode === 'package' && selectedPackage) {
      return Math.max(0, Number(selectedPackage.price || 0));
    }
    return Math.max(0, Number(customBudgetMetrics.totalFee || 0));
  }, [reqChannel, notifAudienceType, selectedNotifPackage, reqPricingMode, selectedPackage, customBudgetMetrics]);

  const currentNotifWeekAvail = notifWeekAvail[notifWeekStart] || {
    weekStart: notifWeekStart,
    label: notifWeeksList[0]?.label || '',
    availableCount: 0,
    days: []
  };

  const notifFreeDailyLimit = Number(notifWeeklyUsage.free?.dailyLimit ?? 1);
  const notifFreeUsedOnDate = Number(notifWeeklyUsage.free?.usedByDate?.[reqStartDate] || 0);
  const notifFreeDailyBlocked =
    reqChannel === 'notification' &&
    notifAudienceType === 'native' &&
    notifFreeDailyLimit > 0 &&
    notifFreeUsedOnDate >= notifFreeDailyLimit;

  const isNotifReady = useMemo(() => {
    if (reqChannel !== 'notification') return true;
    if (selectedOfferObjects.length === 0 || !reqCampaignName.trim()) return false;
    if (notifAudienceType === 'native') {
      return Boolean(
        reqStartDate &&
        reqStartDate >= getNowInDhaka().dateKey &&
        reqSendTime &&
        notifWeeklyUsage.free.available >= 1 &&
        !notifFreeDailyBlocked
      );
    }
    if (!selectedNotifPackage) return false;
    return (
      notifWeeklyUsage.paid.available >= selectedNotifPackage.sendingSessions &&
      notifSelectedSlots.length === selectedNotifPackage.sendingSessions
    );
  }, [reqChannel, selectedOfferObjects.length, reqCampaignName, notifAudienceType, reqStartDate, reqSendTime, notifWeeklyUsage, notifFreeDailyBlocked, selectedNotifPackage, notifSelectedSlots]);

  const handleToggleNotifSlot = (slotObj) => {
    if (!selectedNotifPackage || slotObj.status !== 'Available') return;
    setReqDirty(true);
    setReqError('');
    const reqCount = Number(selectedNotifPackage.sendingSessions || 1);
    setNotifSelectedSlots(prev => {
      if (prev.includes(slotObj.slotId)) {
        return prev.filter(id => id !== slotObj.slotId);
      }
      if (prev.length >= reqCount) {
        setReqError(`All ${reqCount} ${reqCount === 1 ? 'slot' : 'slots'} selected. Tap a selected slot to deselect it.`);
        return prev;
      }
      return [...prev, slotObj.slotId];
    });
  };

  const handleCloseRequestModal = () => {
    if (reqDirty && !requestSuccessRecord && !reqSubmitting) {
      if (typeof window !== 'undefined' && !window.confirm('You have unsaved changes. Discard and close?')) {
        return;
      }
    }
    setIsRequestModalOpen(false);
  };

  const handleSelectPackage = (pkg) => {
    setReqError('');
    setReqPricingMode('package');
    setReqPackageId(pkg.id);
    setReqDurationDays(Math.max(1, Number(pkg.durationDays || 7)));
  };

  const scrollModalTop = () => {
    modalScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitRequest = async (mode = 'submit') => {
    setReqError('');
    if (selectedOfferObjects.length === 0) {
      setReqError('Please publish and select at least one Featured Offer first.');
      scrollModalTop();
      return;
    }
    if (!reqCampaignName.trim()) {
      setReqError('Please enter a campaign name.');
      scrollModalTop();
      return;
    }
    if (reqChannel === 'more_offers' && reqPricingMode === 'custom') {
      const parsedDaily = Number(reqDailyBudget || 0);
      if (parsedDaily <= 0) {
        setReqError('Please enter a valid daily budget or select an ad package.');
        scrollModalTop();
        return;
      }
      if (mode === 'submit' && minDailyBudget > 0 && parsedDaily < minDailyBudget) {
        setReqError(
          `Minimum daily budget is ${currency}${minDailyBudget.toLocaleString('en-US')}. Please enter at least ${currency}${minDailyBudget.toLocaleString('en-US')} or select an ad package.`
        );
        scrollModalTop();
        return;
      }
    }

    if (reqChannel === 'notification' && mode === 'submit') {
      if (notifAudienceType === 'native') {
        if (!reqStartDate || reqStartDate < getNowInDhaka().dateKey || !reqSendTime) {
          setReqError('Please select a valid future sending date and time.');
          scrollModalTop();
          return;
        }
        if (notifWeeklyUsage.free.available < 1) {
          setReqError('Weekly free sending limit (5 sessions/week) reached. Please select All Followers (Paid) or another week.');
          scrollModalTop();
          return;
        }
        if (notifFreeDailyBlocked) {
          setReqError(`Daily free sending limit (${notifFreeDailyLimit} session/day) already used for ${reqStartDate}. Please choose another day.`);
          scrollModalTop();
          return;
        }
      } else {
        if (!selectedNotifPackage) {
          setReqError('Please select a Notification Package.');
          scrollModalTop();
          return;
        }
        if (notifWeeklyUsage.paid.available < selectedNotifPackage.sendingSessions) {
          setReqError(`Only ${notifWeeklyUsage.paid.available} paid sessions remaining this week (${selectedNotifPackage.sendingSessions} required).`);
          scrollModalTop();
          return;
        }
        if (notifSelectedSlots.length !== selectedNotifPackage.sendingSessions) {
          setReqError(`Please select ${selectedNotifPackage.sendingSessions} available sending ${selectedNotifPackage.sendingSessions === 1 ? 'slot' : 'slots'}.`);
          scrollModalTop();
          return;
        }
      }
    }

    setReqSubmitting(true);
    try {
      const slotPayload = notifSelectedSlots.map(sid => {
        const [dk, t24] = sid.split('_');
        return { slotId: sid, dateKey: dk, time24: t24 };
      });
      const saved = await submitAdRequest({
        existingId: editingRequestId,
        restaurantId,
        restaurantName,
        restaurantSlug,
        restaurantLogo,
        currency,
        channel: reqChannel,
        campaignName: reqCampaignName.trim(),
        selectedOffers: selectedOfferObjects,
        preferredStartDate: reqStartDate,
        durationDays: effectiveDurationDays,
        preferredSendTime: reqSendTime,
        audienceTarget: reqChannel === 'notification' ? (notifAudienceType === 'paid' ? 'all' : 'native') : reqAudienceTarget,
        audienceType: reqChannel === 'notification' ? notifAudienceType : null,
        dailyBudget: reqChannel === 'more_offers' && reqPricingMode === 'package' && selectedPackage
          ? Math.round(Number(selectedPackage.price || 0) / Math.max(1, Number(selectedPackage.durationDays || 1)))
          : Number(reqDailyBudget || 0),
        pricingMode: reqChannel === 'more_offers' ? reqPricingMode : (notifAudienceType === 'paid' ? 'package' : 'free'),
        packageId: reqChannel === 'more_offers'
          ? (selectedPackage ? selectedPackage.id : null)
          : (notifAudienceType === 'paid' && selectedNotifPackage ? selectedNotifPackage.id : null),
        packageName: reqChannel === 'more_offers'
          ? (selectedPackage ? selectedPackage.name : '')
          : (notifAudienceType === 'paid' && selectedNotifPackage ? selectedNotifPackage.name : 'Free'),
        packageVersion: reqChannel === 'notification' && notifAudienceType === 'paid' && selectedNotifPackage
          ? (selectedNotifPackage.version || 1)
          : 1,
        sendingSessions: reqChannel === 'notification' && notifAudienceType === 'paid' && selectedNotifPackage
          ? Number(selectedNotifPackage.sendingSessions || 1)
          : 1,
        audienceLimitPerSession: reqChannel === 'notification' && notifAudienceType === 'paid' && selectedNotifPackage
          ? Number(selectedNotifPackage.audienceLimitPerSession || 0)
          : 0,
        maxNotifications: reqChannel === 'notification' && notifAudienceType === 'paid' && selectedNotifPackage
          ? Number(selectedNotifPackage.maxNotifications || 0)
          : 0,
        ratePerNotification: reqChannel === 'notification' && notifAudienceType === 'paid'
          ? Number(resolvedPricing?.rates?.notificationRate ?? 0.5)
          : 0,
        scheduledWeekStart: reqChannel === 'notification'
          ? (notifAudienceType === 'paid' ? notifWeekStart : getDhakaWeekStart(reqStartDate))
          : '',
        selectedSlots: reqChannel === 'notification' && notifAudienceType === 'paid' ? slotPayload : [],
        estimatedBudgetOverride: estimatedBudget,
        estimatedImpressions: reqChannel === 'more_offers'
          ? (selectedPackage ? Number(selectedPackage.impressionsLimit || 0) : customBudgetMetrics.totalImpressions)
          : null,
        notes: reqNotes,
        mode
      });
      setReqDirty(false);
      setEditingRequestId(null);
      await loadData(true, true);
      if (mode === 'submit') {
        setRequestSuccessRecord(saved);
      } else {
        setIsRequestModalOpen(false);
      }
    } catch (err) {
      setReqError(err?.message || 'Could not submit request. Please try again.');
      scrollModalTop();
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleOwnerRespond = async (reqId, action) => {
    await restaurantRespondToAdRequest(reqId, restaurantId, action);
    setDetailsRequest(null);
    await loadData(true, true);
  };

  // Filtered campaigns list for Your Ad Campaigns
  const filteredCampaigns = useMemo(() => {
    return (overview.campaigns || []).filter(c => {
      if (campaignFilter === 'All') return true;
      if (campaignFilter === 'Running') return c.status === 'Running' || c.status === 'Sending';
      return c.status === campaignFilter;
    });
  }, [overview.campaigns, campaignFilter]);

  // Dynamic Snapshot metrics filtered by Today | Last 7 Days | Last 30 Days | All Time
  const snapshotStats = useMemo(() => {
    const todayKey = getDateKeyInTimezone(DEFAULT_TIMEZONE);
    const cutoffKey = (() => {
      if (snapshotRange === 'today') return todayKey;
      if (snapshotRange === '7d') return getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(Date.now() - 6 * 86400000));
      if (snapshotRange === '30d') return getDateKeyInTimezone(DEFAULT_TIMEZONE, new Date(Date.now() - 29 * 86400000));
      return '';
    })();

    const computeChannel = (channelKey) => {
      let views = 0;
      let impressionsOrSent = 0;
      let clicks = 0;
      (overview.campaigns || [])
        .filter(c => c.channel === channelKey && c.status !== 'Scheduled')
        .forEach(c => {
          if (snapshotRange === 'all') {
            views += Number(c.offerViews || 0);
            impressionsOrSent += Number(c.primaryVolume || 0);
            clicks += Number(c.clicks || 0);
          } else {
            Object.entries(c.dailyStatsMap || {}).forEach(([dk, b]) => {
              if (!cutoffKey || dk >= cutoffKey) {
                views += Number(b.views ?? b.offerViews ?? b.opened ?? 0);
                impressionsOrSent += Number(channelKey === 'more_offers' ? (b.impressions || 0) : (b.sent || 0));
                clicks += Number(b.clicks || 0);
              }
            });
          }
        });
      const ctr = impressionsOrSent > 0
        ? Number(((clicks / impressionsOrSent) * 100).toFixed(1))
        : (clicks > 0 ? 100 : null);
      return { views, impressionsOrSent, clicks, ctr };
    };

    return {
      moreOffers: computeChannel('more_offers'),
      notifications: computeChannel('notification')
    };
  }, [overview.campaigns, snapshotRange]);

  const cardSurface = isDark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';
  const subSurface = isDark ? 'bg-[#0B0F19] border-slate-800' : 'bg-slate-50/80 border-slate-200/80';

  const kpis = overview.kpis || {};

  const handleMobileTabSwitch = (nextView) => {
    setMobileView(nextView);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const kpiCards = [
    {
      label: 'Active Ads',
      value: kpis.activeAds || 0,
      sub: kpis.activeAds > 0 ? `${kpis.activeAds} Running` : 'No running ads',
      subTone: kpis.activeAds > 0 ? 'emerald' : 'slate',
      icon: Layers,
      iconBg: 'bg-orange-500/10 text-[#F97316]',
      lineColor: '#f97316'
    },
    {
      label: 'Pending Requests',
      value: kpis.pendingRequests || 0,
      sub: 'Awaiting approval',
      subTone: kpis.pendingRequests > 0 ? 'amber' : 'slate',
      icon: Clock3,
      iconBg: 'bg-amber-500/10 text-amber-600',
      lineColor: '#d97706'
    },
    {
      label: "Today's Offer Views",
      value: kpis.todayOfferViews || 0,
      sub: (kpis.todayOfferViews > 0 && kpis.todayOfferViewsDelta !== null)
        ? `${kpis.todayOfferViewsDelta >= 0 ? '+' : ''}${kpis.todayOfferViewsDelta}% vs yesterday`
        : 'Offer details viewed today',
      subTone: (kpis.todayOfferViews > 0 && kpis.todayOfferViewsDelta !== null && kpis.todayOfferViewsDelta >= 0) ? 'emerald' : 'slate',
      icon: Eye,
      iconBg: 'bg-orange-500/10 text-orange-600',
      lineColor: '#f97316'
    },
    {
      label: "Today's Ad Clicks",
      value: kpis.todayAdClicks || 0,
      sub: (kpis.todayAdClicks > 0 && kpis.todayAdClicksDelta !== null)
        ? `${kpis.todayAdClicksDelta >= 0 ? '+' : ''}${kpis.todayAdClicksDelta}% vs yesterday`
        : 'Ad interactions today',
      subTone: (kpis.todayAdClicks > 0 && kpis.todayAdClicksDelta !== null && kpis.todayAdClicksDelta >= 0) ? 'emerald' : 'slate',
      icon: MousePointerClick,
      iconBg: 'bg-orange-500/10 text-orange-600',
      lineColor: '#ea580c'
    },
    {
      label: 'Total Reach',
      value: kpis.totalReach || 0,
      sub: 'Unique customers reached',
      subTone: 'slate',
      icon: Users,
      iconBg: 'bg-amber-500/10 text-amber-600',
      lineColor: '#f59e0b'
    },
    {
      label: 'Restaurants Reached',
      value: kpis.restaurantsReached || 0,
      sub: 'Other restaurant menus',
      subTone: 'slate',
      icon: Store,
      iconBg: 'bg-orange-500/10 text-[#F97316]',
      lineColor: '#f97316'
    }
  ];

  const mobileCardBg = isDark
    ? 'bg-[#192537] border-[#334155] text-[#edf2fa]'
    : 'bg-white border-[#e4e8ed] text-[#101829] shadow-[0_2px_4px_rgba(23,36,59,0.025)]';
  const mobileSubBg = isDark ? 'bg-[#111b2a] border-[#334155]' : 'bg-[#f8fafc] border-[#e4e8ed]';
  const mobileMuted = isDark ? 'text-[#a8b5c8]' : 'text-[#637082]';

  const mobileVisibleCampaigns = (!mobileCampaignsExpanded && campaignFilter === 'All')
    ? filteredCampaigns.slice(0, 4)
    : filteredCampaigns;

  const renderMobileRequestCards = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2.5 mt-[17px] mb-[10px]">
        <h2 className="text-[17px] font-bold tracking-[-0.4px]">Recent Ad Requests</h2>
        <small className={`text-[11px] ${mobileMuted}`}>
          {overview.requests.length} total request{overview.requests.length === 1 ? '' : 's'}
        </small>
      </div>

      {overview.requests.length === 0 ? (
        <div className={`text-center py-[30px] px-[15px] rounded-[10px] border ${mobileCardBg}`}>
          <h3 className="text-[14px] font-bold mb-1.5">No ad requests yet</h3>
          <p className={`text-xs ${mobileMuted}`}>Tap Request New Ad below to promote your restaurant offers.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {overview.requests.map(req => {
            const rThumb = req.selectedOffers?.[0]?.image;
            const isFreeReq = req.channel === 'notification' && (req.audienceType === 'native' || Number(req.estimatedBudget || 0) === 0);
            const isApproved = req.status === 'Approved';
            const isRejected = req.status === 'Rejected' || req.status === 'Cancelled';
            const badgeClass = isApproved
              ? (isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]')
              : isRejected
              ? 'bg-[#ffe6ed] text-[#bd2450]'
              : (REQUEST_STATUS_STYLE[req.status] || (isDark ? 'bg-slate-800 text-slate-300' : 'bg-[#edf1f5] text-[#536074]'));

            return (
              <article key={req.id} className={`p-[13px] rounded-[11px] border ${mobileCardBg}`}>
                <div className="flex items-start gap-[10px]">
                  {rThumb ? (
                    <img
                      src={resolveMediaUrl(rThumb, '/Food.gif')}
                      alt={req.campaignName}
                      className="w-[44px] h-[44px] rounded-[9px] object-cover shrink-0 bg-slate-900"
                    />
                  ) : (
                    <div className="w-[44px] h-[44px] rounded-[9px] bg-[#fff1e3] text-[#ee780c] grid place-items-center shrink-0">
                      {req.channel === 'more_offers' ? <Tag className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[13px] font-bold leading-[1.35] truncate">{req.campaignName}</h3>
                    <p className={`text-[10px] mt-[1px] ${mobileMuted}`}>
                      {req.id} · {formatShortPeriod(req.preferredStartDate, req.preferredEndDate)}
                    </p>
                    <p className="flex items-center gap-[7px] text-[11px] mt-2">
                      {req.channel === 'more_offers' ? (
                        <Tag className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                      ) : (
                        <Bell className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                      )}
                      <span>{req.channel === 'more_offers' ? 'More Offers' : 'Notification'}</span>
                    </p>
                    <p className="flex items-center gap-[7px] text-[11px] mt-1.5">
                      <Layers className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                      <span>
                        Est. Budget:{' '}
                        <b className={isFreeReq ? 'text-[#00845c] dark:text-[#61dfb0]' : ''}>
                          {isFreeReq ? 'Free' : `${req.currency}${Number(req.estimatedBudget || 0).toLocaleString('en-US')}`}
                        </b>
                      </span>
                    </p>
                    <p className="flex items-center gap-[7px] text-[11px] mt-1.5">
                      <CalendarDays className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                      <span>Submitted: {formatSubmittedDateTime(req.submittedAt || req.createdAt)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-[10px]">
                  <span className={`text-[10px] leading-[1.4] px-[6px] py-[2px] rounded-[5px] font-semibold whitespace-nowrap ${badgeClass}`}>
                    {req.status}
                  </span>
                  <div className="flex items-center gap-3">
                    {req.status === 'Draft' && (
                      <button
                        type="button"
                        onClick={() => openRequestModal(req.channel || 'more_offers', req)}
                        className="text-xs font-bold text-[#ff5b00] cursor-pointer min-h-[38px] px-1"
                      >
                        Edit Draft
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailsRequest(req)}
                      className="text-[#ff5b00] font-semibold text-[12px] inline-flex items-center gap-1.5 min-h-[38px] px-1 cursor-pointer"
                    >
                      <span>View Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => openRequestModal('more_offers')}
        className="w-full mt-[22px] min-h-[44px] rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
      >
        <Plus className="w-4 h-4" />
        <span>Request New Ad</span>
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* =================================================================== */}
      {/* MOBILE APP LAYOUT (< 768px) — Matches Digital Ads Mobile Template    */}
      {/* =================================================================== */}
      <div className="md:hidden pb-[88px]">
        {/* Mobile Tab 1: Overview */}
        {mobileView === 'overview' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <button
              type="button"
              onClick={() => openRequestModal('more_offers')}
              className="w-full min-h-[44px] rounded-[9px] bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white font-semibold text-[14px] inline-flex items-center justify-center gap-2 mb-[13px] cursor-pointer active:scale-[0.99] transition-transform shadow-xs"
            >
              <Plus className="w-5 h-5" />
              <span>Request New Ad</span>
            </button>

            <div className={`flex items-center gap-[11px] p-3 rounded-[10px] border mb-[11px] ${
              isDark ? 'bg-[#30291f] border-[#4a3c28]' : 'bg-[#fff8f1] border-[#f5e7d9]'
            }`}>
              <span className={`w-[34px] h-[34px] rounded-[8px] grid place-items-center shrink-0 ${
                isDark ? 'bg-[#45311c] text-[#ff8e2b]' : 'bg-[#fff1e3] text-[#ee780c]'
              }`}>
                <Megaphone className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[14px] font-bold leading-[1.35]">Restaurant Ads Performance Center</h3>
                <p className={`text-[12px] leading-[1.35] mt-[3px] ${mobileMuted}`}>
                  Request promotions for your restaurant and monitor live results from one place.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-[9px]">
              {kpiCards.map(card => {
                const Icon = card.icon;
                const badgeCls =
                  card.subTone === 'emerald'
                    ? (isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]')
                    : card.subTone === 'amber'
                    ? (isDark ? 'bg-amber-950/60 text-amber-300' : 'bg-amber-50 text-amber-700')
                    : (isDark ? 'bg-[#111b2a] text-[#a8b5c8]' : 'bg-[#f8fafc] text-[#637082]');

                return (
                  <div key={`m_${card.label}`} className={`p-[10px] rounded-[10px] border min-w-0 ${mobileCardBg}`}>
                    <div className="flex items-center gap-[6px] text-[11px] font-bold min-h-[27px]">
                      <Icon className="w-[17px] h-[17px] text-[#ed8a19] shrink-0" />
                      <span className="leading-tight truncate">{card.label}</span>
                    </div>
                    <div className="flex items-center justify-between my-[2px]">
                      <strong className="text-[23px] font-bold leading-[1.2] tabular-nums">
                        {Number(card.value || 0).toLocaleString('en-US')}
                      </strong>
                      <MiniSparkline color={card.lineColor} />
                    </div>
                    <small className={`inline-block text-[10px] px-1 py-[2px] rounded-[4px] ${badgeCls}`}>
                      {card.sub}
                    </small>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-[10px] mt-[17px] mb-[10px]">
              <h2 className="text-[17px] font-bold tracking-[-0.4px]">Ad Channels</h2>
            </div>

            <div className="space-y-2">
              {[
                {
                  key: 'more_offers',
                  title: 'More Offers Ads',
                  desc: 'Show offers in other restaurant menus.',
                  icon: Tag,
                  available: true
                },
                {
                  key: 'notification',
                  title: 'Notification Ads',
                  desc: 'Send offers to eligible followers.',
                  icon: Bell,
                  available: true
                },
                {
                  key: 'banner',
                  title: 'Banner Ads',
                  desc: 'Promote through banner placements.',
                  icon: ImageIcon,
                  available: false
                }
              ].map(ch => {
                const ChIcon = ch.icon;
                return (
                  <div key={ch.key} className={`flex items-center gap-[10px] py-[11px] px-[9px] rounded-[10px] border ${mobileCardBg}`}>
                    <span className={`w-[34px] h-[34px] rounded-[8px] grid place-items-center shrink-0 ${
                      ch.available
                        ? (isDark ? 'bg-[#45311c] text-[#ff8e2b]' : 'bg-[#fff1e3] text-[#ee780c]')
                        : (isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-400')
                    }`}>
                      <ChIcon className="w-5 h-5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[12px] font-bold leading-[1.35]">{ch.title}</h3>
                      <p className={`text-[10px] mt-[3px] ${mobileMuted}`}>{ch.desc}</p>
                    </div>
                    <div className="grid justify-items-end gap-1 shrink-0">
                      {ch.available ? (
                        <>
                          <span className={`text-[10px] leading-[1.4] px-[6px] py-[2px] rounded-[5px] whitespace-nowrap font-semibold ${
                            isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]'
                          }`}>
                            ● Available
                          </span>
                          <button
                            type="button"
                            onClick={() => openRequestModal(ch.key)}
                            className="bg-gradient-to-r from-[#ff7b0a] to-[#ff6500] text-white rounded-[9px] text-[10px] font-semibold min-h-[36px] px-[9px] py-[6px] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>Request Ad</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className={`text-[10px] leading-[1.4] px-[6px] py-[2px] rounded-[5px] whitespace-nowrap font-semibold ${
                          isDark ? 'bg-slate-800 text-slate-400' : 'bg-[#edf1f5] text-[#536074]'
                        }`}>
                          Coming Soon
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile Tab 2: Campaigns */}
        {mobileView === 'campaigns' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <div className="flex items-center justify-between gap-[10px] mb-[10px]">
              <h2 className="text-[17px] font-bold tracking-[-0.4px]">Your Ad Campaigns</h2>
              <small className="text-[11px] font-semibold text-[#00845c] dark:text-[#61dfb0] whitespace-nowrap">
                ● Live results
              </small>
            </div>

            <div className="flex gap-[6px] my-[11px] overflow-x-auto scrollbar-none">
              {['All', 'Running', 'Scheduled', 'Completed'].map(tab => {
                const isActive = campaignFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setCampaignFilter(tab)}
                    className={`flex-1 whitespace-nowrap min-h-[36px] px-2 py-[7px] rounded-[9px] border text-[11px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#ff710b] text-white border-[#ff710b] font-bold'
                        : `${mobileCardBg} font-normal`
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className={`text-center py-[30px] px-[15px] rounded-[10px] border ${mobileCardBg}`}>
                <p className={`text-xs ${mobileMuted}`}>Loading your campaigns...</p>
              </div>
            ) : mobileVisibleCampaigns.length === 0 ? (
              <div className={`text-center py-[30px] px-[15px] rounded-[10px] border ${mobileCardBg}`}>
                <h3 className="text-[14px] font-bold mb-1.5">
                  No {campaignFilter === 'All' ? '' : campaignFilter.toLowerCase()} campaigns
                </h3>
                <p className={`text-xs ${mobileMuted}`}>Campaigns with this status will appear here.</p>
              </div>
            ) : (
              <div className="space-y-[9px]">
                {mobileVisibleCampaigns.map(c => {
                  const thumb = c.selectedOffers?.[0]?.image;
                  const isCancelled = c.status === 'Cancelled';
                  return (
                    <article key={`mc_${c.id}`} className={`p-[11px] rounded-[11px] border ${mobileCardBg}`}>
                      <div className="flex items-start gap-[10px]">
                        {thumb ? (
                          <img
                            src={resolveMediaUrl(thumb, '/Food.gif')}
                            alt={c.campaignName}
                            className="w-[44px] h-[44px] rounded-[9px] object-cover shrink-0 bg-slate-900"
                          />
                        ) : (
                          <div className="w-[44px] h-[44px] rounded-[9px] bg-[#fff1e3] text-[#ee780c] grid place-items-center shrink-0">
                            <Megaphone className="w-5 h-5" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="text-[13px] font-bold leading-[1.35] truncate">{c.campaignName}</h3>
                          <p className={`text-[10px] mt-[1px] ${mobileMuted}`}>{c.id}</p>
                          <div className="flex items-center gap-[7px] text-[11px] mt-[5px] flex-wrap">
                            {c.channel === 'notification' ? (
                              <Bell className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                            ) : (
                              <Tag className="w-[14px] h-[14px] text-[#dc8c10] shrink-0" />
                            )}
                            <span>{c.channelLabel}</span>
                            <span className={`text-[10px] leading-[1.4] px-[6px] py-[2px] rounded-[5px] font-semibold whitespace-nowrap ${
                              isCancelled
                                ? 'bg-[#ffe6ed] text-[#bd2450]'
                                : (isDark ? 'bg-slate-800 text-slate-300' : 'bg-[#edf1f5] text-[#536074]')
                            }`}>
                              • {c.status}
                            </span>
                          </div>
                          <p className={`text-[10px] flex items-center gap-[5px] mt-1 ${mobileMuted}`}>
                            <CalendarDays className="w-[13px] h-[13px] shrink-0" />
                            <span>Period: {c.periodLabel}</span>
                          </p>
                        </div>
                      </div>

                      <div className={`grid grid-cols-4 rounded-[7px] mt-[11px] mb-2 py-[6px] text-center border ${mobileSubBg}`}>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[9px] ${mobileMuted}`}>
                            {c.channel === 'notification' ? 'Sent' : 'Impressions'}
                          </small>
                          <b className="block text-[16px] leading-[1.3] mt-[3px] tabular-nums">
                            {Number(c.primaryVolume || 0).toLocaleString('en-US')}
                          </b>
                        </div>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[9px] ${mobileMuted}`}>Offer Views</small>
                          <b className="block text-[16px] leading-[1.3] mt-[3px] tabular-nums">
                            {Number(c.offerViews || 0).toLocaleString('en-US')}
                          </b>
                        </div>
                        <div className={`border-r ${isDark ? 'border-[#334155]' : 'border-[#e4e8ed]'}`}>
                          <small className={`block text-[9px] ${mobileMuted}`}>Clicks</small>
                          <b className="block text-[16px] leading-[1.3] mt-[3px] tabular-nums">
                            {Number(c.clicks || 0).toLocaleString('en-US')}
                          </b>
                        </div>
                        <div>
                          <small className={`block text-[9px] ${mobileMuted}`}>CTR</small>
                          <b className="block text-[16px] leading-[1.3] mt-[3px] tabular-nums">
                            {c.ctr !== null ? (
                              <span className={`inline-block text-[12px] px-1.5 py-[1px] rounded-[5px] ${
                                isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]'
                              }`}>
                                {c.ctr}%
                              </span>
                            ) : (
                              <span className={`inline-block text-[12px] px-1.5 py-[1px] rounded-[5px] ${
                                isDark ? 'bg-slate-800 text-slate-400' : 'bg-[#edf1f5] text-[#536074]'
                              }`}>
                                —
                              </span>
                            )}
                          </b>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailsCampaign(c)}
                        className={`w-full min-h-[34px] py-[5px] rounded-[9px] border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          isDark ? 'border-slate-600 text-slate-200 hover:bg-slate-800' : 'border-[#bdc7d0] text-[#101829] bg-white'
                        }`}
                      >
                        <span>View Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            {campaignFilter === 'All' && filteredCampaigns.length > 4 && (
              <button
                type="button"
                onClick={() => setMobileCampaignsExpanded(prev => !prev)}
                className={`w-full mt-2.5 min-h-[39px] rounded-[9px] border border-[#ff710b] text-[#e65909] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-[#192537]' : 'bg-white'
                }`}
              >
                <span>
                  {mobileCampaignsExpanded
                    ? 'Show featured campaigns'
                    : `View all ${filteredCampaigns.length} campaigns`}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Mobile Tab 3: Results */}
        {mobileView === 'results' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            <div className="flex items-center justify-between gap-[10px] mb-[10px]">
              <h2 className="text-[17px] font-bold tracking-[-0.4px]">Performance Snapshot</h2>
            </div>

            <div className="flex gap-[6px] my-[11px] overflow-x-auto scrollbar-none">
              {[
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'all', label: 'All Time' }
              ].map(r => {
                const isActive = snapshotRange === r.id;
                return (
                  <button
                    key={`mp_${r.id}`}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSnapshotRange(r.id)}
                    className={`flex-1 whitespace-nowrap min-h-[36px] px-2 py-[7px] rounded-[9px] border text-[11px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#ff710b] text-white border-[#ff710b] font-bold'
                        : `${mobileCardBg} font-normal`
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-[10px]">
              <article className={`flex items-center gap-3 py-[15px] px-3 rounded-[11px] border ${mobileCardBg}`}>
                <span className={`w-[34px] h-[34px] rounded-[8px] grid place-items-center shrink-0 ${
                  isDark ? 'bg-[#45311c] text-[#ff8e2b]' : 'bg-[#fff1e3] text-[#ee780c]'
                }`}>
                  <Tag className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13px] font-bold mb-[5px]">More Offers</h3>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <strong className="text-[22px] font-bold tabular-nums leading-none">
                      {snapshotStats.moreOffers.views.toLocaleString('en-US')}
                    </strong>
                    <small className={`text-[12px] ${mobileMuted}`}>views</small>
                    <span className={`ml-1 text-[10px] font-bold px-[6px] py-[2px] rounded-[5px] ${
                      isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]'
                    }`}>
                      {snapshotStats.moreOffers.ctr !== null ? `${snapshotStats.moreOffers.ctr}% CTR` : '— CTR'}
                    </span>
                  </div>
                </div>
                <MiniSparkline color="#ed810a" />
              </article>

              <article className={`flex items-center gap-3 py-[15px] px-3 rounded-[11px] border ${mobileCardBg}`}>
                <span className={`w-[34px] h-[34px] rounded-[8px] grid place-items-center shrink-0 ${
                  isDark ? 'bg-[#45311c] text-[#ff8e2b]' : 'bg-[#fff1e3] text-[#ee780c]'
                }`}>
                  <Bell className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13px] font-bold mb-[5px]">Notifications</h3>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <strong className="text-[22px] font-bold tabular-nums leading-none">
                      {snapshotStats.notifications.views.toLocaleString('en-US')}
                    </strong>
                    <small className={`text-[12px] ${mobileMuted}`}>views</small>
                    <span className={`ml-1 text-[10px] font-bold px-[6px] py-[2px] rounded-[5px] ${
                      isDark ? 'bg-[#173d32] text-[#61dfb0]' : 'bg-[#e5f9ef] text-[#00845c]'
                    }`}>
                      {snapshotStats.notifications.ctr !== null ? `${snapshotStats.notifications.ctr}% Sent CTR` : '— CTR'}
                    </span>
                  </div>
                </div>
                <MiniSparkline color="#ed810a" />
              </article>

              <article className={`flex items-center gap-3 py-[15px] px-3 rounded-[11px] border opacity-85 ${mobileCardBg}`}>
                <span className={`w-[34px] h-[34px] rounded-[8px] grid place-items-center shrink-0 ${
                  isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-400'
                }`}>
                  <ImageIcon className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[13px] font-bold mb-[5px]">Banner Ads</h3>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <strong className="text-[22px] font-bold leading-none">—</strong>
                    <small className={`text-[12px] ${mobileMuted}`}>Coming Soon</small>
                    <span className={`ml-1 text-[10px] font-bold px-[6px] py-[2px] rounded-[5px] ${
                      isDark ? 'bg-slate-800 text-slate-400' : 'bg-[#edf1f5] text-[#536074]'
                    }`}>
                      Not yet available
                    </span>
                  </div>
                </div>
              </article>
            </div>

            {renderMobileRequestCards()}
          </div>
        )}

        {/* Mobile Tab 4: Requests */}
        {mobileView === 'requests' && (
          <div className="animate-[fadeIn_0.16s_ease-out]">
            {renderMobileRequestCards()}
          </div>
        )}
      </div>

      {/* Fixed Bottom Navigation Bar (Mobile App Only) */}
      <nav
        aria-label="Digital Ads sections"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t px-[5px] pt-[5px] pb-[max(5px,env(safe-area-inset-bottom))] shadow-[0_-3px_10px_rgba(32,48,64,0.06)] ${
          isDark ? 'bg-[#192537] border-[#334155]' : 'bg-white border-[#e4e8ed]'
        }`}
      >
        {[
          { id: 'overview', label: 'Overview', icon: Home },
          { id: 'campaigns', label: 'Campaigns', icon: Layers },
          { id: 'results', label: 'Results', icon: BarChart3 },
          { id: 'requests', label: 'Requests', icon: Bell, badge: kpis.pendingRequests > 0 ? kpis.pendingRequests : 0 }
        ].map(tab => {
          const TabIcon = tab.icon;
          const isActive = mobileView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : 'false'}
              onClick={() => handleMobileTabSwitch(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-[3px] min-h-[48px] p-1 text-[10px] cursor-pointer transition-colors ${
                isActive
                  ? 'text-[#ff5b00] font-bold'
                  : (isDark ? 'text-[#a8b5c8] font-normal' : 'text-[#637082] font-normal')
              }`}
            >
              <div className="relative">
                <TabIcon className="w-[21px] h-[21px]" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-2 px-1 rounded-full bg-[#ed253b] text-white text-[9px] font-bold leading-[14px]">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* =================================================================== */}
      {/* DESKTOP LAYOUT (>= 768px) — Existing UI Preserved Intact            */}
      {/* =================================================================== */}
      <div className="hidden md:block space-y-5">
      {/* Top Hero Banner */}
      <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden ${
        isDark
          ? 'bg-gradient-to-r from-[#1e1510] via-[#171210] to-[#111827] border-orange-900/40'
          : 'bg-gradient-to-r from-[#FFF7F0] via-[#FFFBF7] to-white border-orange-200/80 shadow-xs'
      }`}>
        <div className="flex items-center gap-3.5 relative z-10">
          <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-400/30 flex items-center justify-center text-[#F97316] shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className={`text-base sm:text-lg font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Restaurant Ads Performance Center
            </h2>
            <p className={`text-sm sm:text-base mt-0.5 ${mutedText}`}>
              Request promotions for your restaurant and monitor live results from one place.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openRequestModal('more_offers')}
          className="px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all shrink-0 relative z-10"
        >
          <Plus className="w-4 h-4" />
          <span>Request New Ad</span>
        </button>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpiCards.map(card => {
          const Icon = card.icon;
          const badgeCls =
            card.subTone === 'emerald'
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : card.subTone === 'amber'
              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              : `${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'}`;

          return (
            <div
              key={card.label}
              className={`group rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-md ${cardSurface}`}
            >
              <div className="flex items-center gap-2 mb-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-3 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-xs font-bold truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  {card.label}
                </span>
              </div>

              <div className="flex items-end justify-between gap-2">
                <span className={`text-2xl font-black tracking-tight tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {Number(card.value || 0).toLocaleString('en-US')}
                </span>
                <MiniSparkline color={card.lineColor} />
              </div>

              <div className="mt-2.5">
                <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md ${badgeCls}`}>
                  {card.sub}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ad Channels Section */}
      <div className="space-y-3">
        <h3 className={`text-sm sm:text-base font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
          Ad Channels
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* More Offers Ads */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors hover:border-orange-300 ${cardSurface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-[#F97316] shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">More Offers Ads</h4>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                    Show your special offers to customers browsing other restaurants.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Available
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openRequestModal('more_offers')}
                className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              >
                <span>Request Ad</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Notification Ads */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors hover:border-orange-300 ${cardSurface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">Notification Ads</h4>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                    Send your special offers directly to your eligible followers.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Available
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openRequestModal('notification')}
                className="px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              >
                <span>Request Ad</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Banner Ads (Coming Soon) */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 opacity-85 ${cardSurface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-500/10 border border-slate-400/20 flex items-center justify-center text-slate-400 shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">Banner Ads</h4>
                  <p className={`text-xs mt-1 leading-relaxed ${mutedText}`}>
                    Promote your restaurant through banner placements.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 text-[11px] font-bold shrink-0">
                Coming Soon
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled
                className={`px-4 py-2 rounded-lg text-xs font-bold cursor-not-allowed ${
                  isDark ? 'bg-slate-800 text-slate-500' : 'bg-slate-100 text-slate-400'
                }`}
              >
                Coming Soon
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Your Ad Campaigns (Unified Live, Scheduled & Completed) */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${isDark ? 'border-slate-800' : 'border-slate-200/80'}`}>
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight">Your Ad Campaigns</h3>
            <div className={`inline-flex p-1 rounded-xl border gap-1 ${subSurface}`}>
              {['All', 'Running', 'Scheduled', 'Completed'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCampaignFilter(tab)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    campaignFilter === tab
                      ? 'bg-[#F97316] text-white shadow-2xs'
                      : `${mutedText} hover:text-orange-600`
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live results
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className={`border-b text-[11px] font-bold uppercase tracking-wider ${
              isDark ? 'bg-[#0B0F19] text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}>
              <tr>
                <th className="px-5 py-3">Campaign Name</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Impressions / Sent</th>
                <th className="px-4 py-3">Offer Views</th>
                <th className="px-4 py-3">Clicks</th>
                <th className="px-4 py-3">CTR</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-xs sm:text-sm ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {loading ? (
                <tr>
                  <td colSpan={9} className={`px-5 py-10 text-center text-xs ${mutedText}`}>
                    Loading your campaigns...
                  </td>
                </tr>
              ) : filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={9} className={`px-5 py-10 text-center text-xs ${mutedText}`}>
                    No {campaignFilter === 'All' ? '' : campaignFilter.toLowerCase()} campaigns yet. Send an ad request to launch your promotion.
                  </td>
                </tr>
              ) : (
                (() => {
                  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / 10));
                  const safePage = Math.min(campaignsPage, totalPages);
                  return filteredCampaigns.slice((safePage - 1) * 10, safePage * 10);
                })().map(c => {
                  const thumb = c.selectedOffers?.[0]?.image;
                  return (
                    <tr key={c.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={resolveMediaUrl(thumb, '/Food.gif')}
                              alt={c.campaignName}
                              className="w-10 h-9 rounded-lg object-cover bg-slate-900 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-9 rounded-lg bg-orange-500/10 flex items-center justify-center text-[#F97316] shrink-0">
                              <Megaphone className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold truncate max-w-[340px]">{c.campaignName}</div>
                            <div className={`text-xs ${mutedText}`}>{c.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                          {c.channel === 'more_offers' ? (
                            <Tag className="w-4 h-4 text-[#F97316]" />
                          ) : (
                            <Bell className="w-4 h-4 text-amber-500" />
                          )}
                          {c.channelLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${CAMPAIGN_STATUS_STYLE[c.status] || CAMPAIGN_STATUS_STYLE.Completed}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${c.status === 'Running' || c.status === 'Sending' ? 'bg-emerald-500' : c.status === 'Scheduled' ? 'bg-amber-500' : 'bg-slate-400'}`} />
                          {c.status}
                        </span>
                      </td>
                      <td className={`px-4 py-3.5 whitespace-nowrap text-sm ${mutedText}`}>{c.periodLabel}</td>
                      <td className="px-4 py-3.5 font-bold text-sm sm:text-base tabular-nums">
                        {Number(c.primaryVolume || 0).toLocaleString('en-US')}
                        <span className={`text-xs font-medium ml-1 ${mutedText}`}>{c.primaryVolumeLabel}</span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-base sm:text-lg tabular-nums">{Number(c.offerViews || 0).toLocaleString('en-US')}</td>
                      <td className="px-4 py-3.5 font-bold text-base sm:text-lg tabular-nums">{Number(c.clicks || 0).toLocaleString('en-US')}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {c.ctr !== null ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-sm font-bold tabular-nums">
                            {c.ctr}%
                          </span>
                        ) : (
                          <span className={`text-sm ${mutedText}`}>—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailsCampaign(c)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isDark
                              ? 'border-slate-700 bg-slate-800/70 hover:border-orange-500 text-slate-200'
                              : 'border-slate-200 bg-white hover:border-orange-400 text-slate-700'
                          }`}
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden p-4 space-y-3">
          {filteredCampaigns.length === 0 ? (
            <div className={`text-center py-6 text-xs ${mutedText}`}>
              No {campaignFilter === 'All' ? '' : campaignFilter.toLowerCase()} campaigns yet.
            </div>
          ) : (
            (() => {
              const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / 10));
              const safePage = Math.min(campaignsPage, totalPages);
              return filteredCampaigns.slice((safePage - 1) * 10, safePage * 10);
            })().map(c => (
              <div key={c.id} className={`rounded-xl border p-3.5 space-y-3 ${subSurface}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{c.campaignName}</div>
                    <div className={`text-xs mt-0.5 ${mutedText}`}>{c.channelLabel} · {c.periodLabel}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${CAMPAIGN_STATUS_STYLE[c.status] || CAMPAIGN_STATUS_STYLE.Completed}`}>
                    {c.status}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div className={`text-[10px] ${mutedText}`}>{c.primaryVolumeLabel}</div>
                    <div className="text-sm font-extrabold tabular-nums">{Number(c.primaryVolume || 0).toLocaleString('en-US')}</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${mutedText}`}>Offer Views</div>
                    <div className="text-sm font-extrabold tabular-nums">{Number(c.offerViews || 0).toLocaleString('en-US')}</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${mutedText}`}>Clicks</div>
                    <div className="text-sm font-extrabold tabular-nums">{Number(c.clicks || 0).toLocaleString('en-US')}</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${mutedText}`}>CTR</div>
                    <div className="text-sm font-extrabold text-emerald-600 tabular-nums">{c.ctr !== null ? `${c.ctr}%` : '—'}</div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDetailsCampaign(c)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <TablePagination
          currentPage={campaignsPage}
          totalItems={filteredCampaigns.length}
          pageSize={10}
          onPageChange={setCampaignsPage}
          itemLabel="campaigns"
          isDark={isDark}
        />
      </div>

      {/* Performance Snapshot Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={`text-sm sm:text-base font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Performance Snapshot
          </h3>

          <div className={`inline-flex p-1 rounded-xl border gap-1 ${subSurface}`}>
            {[
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: 'all', label: 'All Time' }
            ].map(r => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSnapshotRange(r.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  snapshotRange === r.id
                    ? 'bg-white dark:bg-slate-800 text-[#EA580C] shadow-2xs'
                    : mutedText
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* More Offers */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-3 ${cardSurface}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-[#F97316] shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold">More Offers</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl font-black tabular-nums">{snapshotStats.moreOffers.views.toLocaleString('en-US')}</span>
                  <span className={`text-xs ${mutedText}`}>views</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold tabular-nums">
                    {snapshotStats.moreOffers.ctr !== null ? `${snapshotStats.moreOffers.ctr}% CTR` : '— CTR'}
                  </span>
                </div>
              </div>
            </div>
            <MiniSparkline color="#f97316" />
          </div>

          {/* Notifications */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-3 ${cardSurface}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold">Notifications</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl font-black tabular-nums">{snapshotStats.notifications.views.toLocaleString('en-US')}</span>
                  <span className={`text-xs ${mutedText}`}>views</span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold tabular-nums">
                    {snapshotStats.notifications.ctr !== null ? `${snapshotStats.notifications.ctr}% Sent CTR` : '— CTR'}
                  </span>
                </div>
              </div>
            </div>
            <MiniSparkline color="#d97706" />
          </div>

          {/* Banner Ads (Coming Soon) */}
          <div className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-3 opacity-75 ${cardSurface}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-500/10 flex items-center justify-center text-slate-400 shrink-0">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold">Banner Ads</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl font-black">—</span>
                  <span className={`text-xs ${mutedText}`}>Coming Soon</span>
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-500">
              Not yet available
            </span>
          </div>
        </div>
      </div>

      {/* Recent Ad Requests Section */}
      <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200/80'}`}>
          <h3 className="text-sm sm:text-base font-extrabold tracking-tight">Recent Ad Requests</h3>
          <span className={`text-xs ${mutedText}`}>
            {overview.requests.length} total request{overview.requests.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className={`border-b text-[11px] font-bold uppercase tracking-wider ${
              isDark ? 'bg-[#0B0F19] text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-500 border-slate-200'
            }`}>
              <tr>
                <th className="px-5 py-3">Request Name</th>
                <th className="px-4 py-3">Requested Channel</th>
                <th className="px-4 py-3">Est. Budget</th>
                <th className="px-4 py-3">Submitted Date</th>
                <th className="px-4 py-3">Current Status</th>
                <th className="px-5 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-xs sm:text-sm ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {overview.requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className={`px-5 py-8 text-center text-xs ${mutedText}`}>
                    No ad requests submitted yet. Click <strong>+ Request New Ad</strong> above to request a promotion.
                  </td>
                </tr>
              ) : (
                (() => {
                  const list = overview.requests || [];
                  const totalPages = Math.max(1, Math.ceil(list.length / 10));
                  const safePage = Math.min(requestsPage, totalPages);
                  return list.slice((safePage - 1) * 10, safePage * 10);
                })().map(req => (
                  <tr key={req.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'}>
                    <td className="px-5 py-3.5">
                      <div className="font-bold">{req.campaignName}</div>
                      <div className={`text-[11px] ${mutedText}`}>{req.id} · {formatShortPeriod(req.preferredStartDate, req.preferredEndDate)}</div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        {req.channel === 'more_offers' ? (
                          <Tag className="w-3.5 h-3.5 text-[#F97316]" />
                        ) : (
                          <Bell className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        {req.channel === 'more_offers' ? 'More Offers' : 'Notification'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums whitespace-nowrap">
                      {req.channel === 'notification' && (req.audienceType === 'native' || Number(req.estimatedBudget || 0) === 0)
                        ? <span className="text-emerald-600">Free</span>
                        : `${req.currency}${Number(req.estimatedBudget || 0).toLocaleString('en-US')}`}
                    </td>
                    <td className={`px-4 py-3.5 text-xs whitespace-nowrap ${mutedText}`}>
                      {formatSubmittedDateTime(req.submittedAt || req.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${REQUEST_STATUS_STYLE[req.status] || REQUEST_STATUS_STYLE['Pending Approval']}`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                      {req.status === 'Draft' && (
                        <button
                          type="button"
                          onClick={() => openRequestModal(req.channel || 'more_offers', req)}
                          className="text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-[#EA580C] cursor-pointer"
                        >
                          Edit Draft
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailsRequest(req)}
                        className="text-xs font-bold text-[#EA580C] hover:underline cursor-pointer"
                      >
                        View Details →
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          currentPage={requestsPage}
          totalItems={(overview.requests || []).length}
          pageSize={10}
          onPageChange={setRequestsPage}
          itemLabel="requests"
          isDark={isDark}
        />
      </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: REQUEST NEW AD MODAL (EXACT DESIGN MATCH TO IMAGE 2)       */}
      {/* =================================================================== */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-black/70 md:bg-black/60 md:backdrop-blur-[2px]">
          <div
            ref={modalScrollRef}
            className={`isolate [transform:translateZ(0)] [backface-visibility:hidden] w-[96vw] max-w-[1380px] max-h-[92dvh] sm:max-h-[97vh] overflow-y-auto rounded-[18px] sm:rounded-[22px] border shadow-2xl ${
            isDark ? 'bg-[#111827] border-slate-700 text-slate-100' : 'bg-white border-slate-200/90 text-slate-900'
          }`}>
            {/* Header with soft warm peach wave */}
            <div className={`px-6 sm:px-7 py-5 border-b flex items-center justify-between relative overflow-hidden ${
              isDark
                ? 'bg-gradient-to-r from-[#1c1410] via-[#151822] to-[#1f1610] border-slate-800'
                : 'bg-gradient-to-r from-[#FFFDFB] via-[#FFF9F4] to-[#FFEFE2] border-orange-100/90'
            }`}>
              <div className="flex items-center gap-3.5 relative z-10">
                <div className="w-12 h-12 rounded-[14px] bg-gradient-to-br from-[#FF7B1C] to-[#F95700] flex items-center justify-center text-white shadow-[0_4px_12px_rgba(249,87,0,0.28)] shrink-0">
                  <Megaphone className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">Request New Ad</h3>
                  <p className={`text-sm sm:text-base ${mutedText}`}>
                    Choose your ad type and send a simple request to PhoneMenu.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseRequestModal}
                className={`w-9 h-9 rounded-[10px] border flex items-center justify-center cursor-pointer transition-colors relative z-10 ${
                  isDark
                    ? 'border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-slate-300'
                    : 'border-slate-200/80 bg-white/85 hover:bg-white text-slate-600 shadow-2xs'
                }`}
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {requestSuccessRecord ? (
              <div className="p-8 sm:p-10 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-lg sm:text-xl font-extrabold">Ad Request Submitted!</h4>
                  <p className={`text-xs sm:text-sm mt-1 max-w-md mx-auto ${mutedText}`}>
                    Your {requestSuccessRecord.channel === 'notification' ? 'notification ad' : 'ad'} request (<strong>{requestSuccessRecord.id}</strong>) has been sent to PhoneMenu. We will notify you once it has been reviewed.
                  </p>
                </div>
                <span className="inline-block px-3.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                  Pending Approval
                </span>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRequestModalOpen(false)}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#F95700] hover:from-[#EA580C] hover:to-[#E04F00] text-white text-sm font-bold cursor-pointer shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="p-6 sm:p-7">
                  {reqError && (
                    <div className="mb-4 p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{reqError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 sm:gap-7 items-start">
                    {/* LEFT COLUMN — Clean 3-Step Flow */}
                    <div className="space-y-6">
                      {/* Step 1: Choose Ad Channel */}
                      <div className={`pb-5 border-b space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                        <div className="flex items-center gap-2.5">
                          <span className={`w-6 h-6 rounded-[8px] text-xs font-extrabold grid place-items-center ${
                            isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-[#FFEBD9] text-[#EA580C]'
                          }`}>
                            1
                          </span>
                          <span className="text-[15.5px] sm:text-[16px] font-extrabold">Choose Ad Channel</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {/* More Offers Ad */}
                          <button
                            type="button"
                            onClick={() => {
                              setReqError('');
                              setReqChannel('more_offers');
                              setReqDurationDays(7);
                              setReqDailyBudget(String(Math.max(minDailyBudget, convertBdtAmount(500, currency))));
                            }}
                            className={`relative p-3.5 rounded-[14px] border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                              reqChannel === 'more_offers'
                                ? isDark
                                  ? 'border-[#F97316] bg-[#211711] shadow-xs'
                                  : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                : isDark
                                  ? 'border-slate-700 bg-[#161f30] hover:border-slate-600'
                                  : 'border-slate-200/90 bg-white hover:border-slate-300'
                            }`}
                          >
                            <Layers className="w-6 h-6 text-[#F97316] shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-[13.5px] sm:text-[14px] font-extrabold leading-snug whitespace-nowrap">More Offers Ad</div>
                              <div className={`text-[12.5px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Show your offer in More Offers.</div>
                            </div>
                            <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                              reqChannel === 'more_offers'
                                ? 'bg-[#F97316] text-white shadow-2xs'
                                : isDark ? 'border border-slate-600' : 'border border-slate-300'
                            }`}>
                              {reqChannel === 'more_offers' && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>

                          {/* Notification Ad */}
                          <button
                            type="button"
                            onClick={() => {
                              setReqError('');
                              setReqChannel('notification');
                              setReqDurationDays(1);
                              setReqDirty(true);
                              if (selectedSliderIds.length > 1) {
                                setSelectedSliderIds([selectedSliderIds[0]]);
                              }
                              refreshNotificationRequestContext(notifWeekStart, true);
                            }}
                            className={`relative p-3.5 rounded-[14px] border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                              reqChannel === 'notification'
                                ? isDark
                                  ? 'border-[#F97316] bg-[#211711] shadow-xs'
                                  : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                : isDark
                                  ? 'border-slate-700 bg-[#161f30] hover:border-slate-600'
                                  : 'border-slate-200/90 bg-white hover:border-slate-300'
                            }`}
                          >
                            <Bell className="w-6 h-6 text-[#F97316] shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-[13.5px] sm:text-[14px] font-extrabold leading-snug whitespace-nowrap">Notification Ad</div>
                              <div className={`text-[12.5px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Send your offer to followers.</div>
                            </div>
                            <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                              reqChannel === 'notification'
                                ? 'bg-[#F97316] text-white shadow-2xs'
                                : isDark ? 'border border-slate-600' : 'border border-slate-300'
                            }`}>
                              {reqChannel === 'notification' && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>

                          {/* Banner Ad (Coming Soon) */}
                          <button
                            type="button"
                            onClick={() => setReqError('Banner Ads channel is coming soon — please select More Offers Ad or Notification Ad.')}
                            className={`relative p-3.5 rounded-[14px] border text-left transition-colors flex items-center gap-3 cursor-not-allowed ${
                              isDark ? 'border-slate-800 bg-[#141c2b] text-slate-400' : 'border-slate-200/90 bg-slate-50/70 text-slate-500'
                            }`}
                            title="Banner Ads — Coming Soon"
                          >
                            <ImageIcon className="w-6 h-6 text-[#F97316]/75 shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-[13.5px] sm:text-[14px] font-extrabold leading-snug whitespace-nowrap">Banner Ad</div>
                              <div className={`text-[12.5px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Banner across PhoneMenu.</div>
                            </div>
                            <span className={`absolute top-2.5 right-2.5 w-4 h-4 rounded-full border ${isDark ? 'border-slate-600' : 'border-slate-300'}`} />
                          </button>
                        </div>
                      </div>

                      {/* Step 2: Select Promotion Item */}
                      <div className={`pb-5 border-b space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-6 h-6 rounded-[8px] text-xs font-extrabold grid place-items-center shrink-0 ${
                              isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-[#FFEBD9] text-[#EA580C]'
                            }`}>
                              2
                            </span>
                            <span className="text-base sm:text-[17px] font-extrabold whitespace-nowrap">Select Promotion Item</span>
                          </div>
                        </div>

                        {activePublishedSliders.length === 0 ? (
                          <div className={`p-4 rounded-xl border border-dashed text-center text-xs ${mutedText} ${subSurface}`}>
                            No active Featured Sliders published yet. Please publish a Featured Special slider first.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {activePublishedSliders.map(slide => {
                              const isPicked = selectedSliderIds.includes(String(slide.id));
                              return (
                                <button
                                  key={slide.id}
                                  type="button"
                                  onClick={() => toggleSliderSelection(slide.id)}
                                  className={`relative p-3 rounded-[14px] border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                    isPicked
                                      ? isDark
                                        ? 'border-[#F97316] bg-[#211711] shadow-xs'
                                        : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                      : isDark
                                        ? 'border-slate-700 bg-[#161f30] hover:border-slate-600'
                                        : 'border-slate-200/90 bg-white hover:border-slate-300'
                                  }`}
                                >
                                  <img
                                    src={resolveMediaUrl(slide.image, '/Food.gif')}
                                    alt={slide.title}
                                    className="w-15 h-15 rounded-[10px] object-cover bg-slate-900 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1 pr-5">
                                    <div className="text-[13.5px] font-extrabold leading-snug line-clamp-2">{slide.title}</div>
                                    <div className="flex items-center gap-2 mt-1.5 whitespace-nowrap">
                                      <span className="text-[15px] font-black text-[#EA580C] tabular-nums">
                                        {currency}{Number(slide.price || 0).toLocaleString('en-US')}
                                      </span>
                                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                        isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                      }`}>
                                        Offer
                                      </span>
                                    </div>
                                  </div>
                                  <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                    isPicked
                                      ? 'bg-[#F97316] text-white shadow-2xs'
                                      : isDark ? 'border border-slate-600' : 'border border-slate-300'
                                  }`}>
                                    {isPicked && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Step 3: Request Details */}
                      <div className="space-y-4">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-6 h-6 rounded-[8px] text-xs font-extrabold grid place-items-center ${
                            isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-[#FFEBD9] text-[#EA580C]'
                          }`}>
                            3
                          </span>
                          <span className="text-[15.5px] sm:text-[16px] font-extrabold">Request Details</span>
                        </div>

                        {/* Campaign Name */}
                        <div>
                          <label className="block text-sm font-bold mb-1.5">
                            Campaign Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={reqCampaignName}
                            onChange={e => { setReqCampaignName(e.target.value); setReqDirty(true); }}
                            placeholder="e.g. Royal Kacchi Biryani Feast Promo"
                            className={`w-full px-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                              isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                            }`}
                          />
                        </div>

                        {reqChannel === 'more_offers' && (
                        /* Preferred Start Date + Run For (More Offers) */
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-sm font-bold mb-1.5">
                              Preferred Start Date <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <CalendarDays className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                              <input
                                type="date"
                                value={reqStartDate}
                                onChange={e => { setReqStartDate(e.target.value); setReqDirty(true); }}
                                className={`w-full pl-10 pr-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                                  isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                }`}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-sm font-bold mb-1.5">
                              Run For <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <select
                                value={effectiveDurationDays}
                                onChange={e => {
                                  setReqPricingMode('custom');
                                  setReqPackageId(null);
                                  setReqDurationDays(Number(e.target.value));
                                  setReqDirty(true);
                                }}
                                className={`w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] cursor-pointer ${
                                  isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                }`}
                              >
                                {DURATION_OPTIONS.map(opt => (
                                  <option key={opt.days} value={opt.days}>{opt.label}</option>
                                ))}
                              </select>
                              <ChevronDown className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                            </div>
                          </div>
                        </div>
                        )}

                        {/* Daily Budget or Package */}
                        {reqChannel === 'more_offers' ? (
                          <div className="space-y-3">
                            <label className="block text-sm font-bold">
                              Daily Budget or Package <span className="text-red-500">*</span>
                            </label>

                            {/* 4-column Package Selection Grid */}
                            {activePackages.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                                {activePackages.map(pkg => {
                                  const isSelected = reqPricingMode === 'package' && String(reqPackageId) === String(pkg.id);
                                  return (
                                    <button
                                      key={pkg.id}
                                      type="button"
                                      onClick={() => handleSelectPackage(pkg)}
                                      className={`text-left rounded-[14px] border p-3 transition-all cursor-pointer ${
                                        isSelected
                                          ? (isDark
                                            ? 'border-orange-500 bg-orange-950/30 ring-1 ring-orange-500/40'
                                            : 'border-[#F97316] bg-[#FFF8F1] ring-1 ring-[#F97316]/30')
                                          : (isDark
                                            ? 'border-slate-700 bg-[#0B0F19] hover:border-slate-600'
                                            : 'border-slate-200/90 bg-white hover:border-orange-300')
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                                        <div className="flex items-start gap-2 min-w-0">
                                          <Layers className="w-4 h-4 text-[#F97316] mt-0.5 shrink-0" />
                                          <div className="min-w-0">
                                            <div className="text-xs font-extrabold leading-tight truncate">
                                              {pkg.name}
                                            </div>
                                            <div className="text-lg font-black tabular-nums leading-tight mt-0.5">
                                              {currency}{Number(pkg.price || 0).toLocaleString('en-US')}
                                            </div>
                                          </div>
                                        </div>
                                        <span
                                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                            isSelected
                                              ? 'bg-[#F97316] border-[#F97316] text-white'
                                              : (isDark ? 'border-slate-600' : 'border-slate-300')
                                          }`}
                                        >
                                          {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                        </span>
                                      </div>

                                      <div className={`pt-2 space-y-1 text-[11px] font-medium ${mutedText}`}>
                                        <div className="flex items-center gap-1.5">
                                          <CalendarDays className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                                          <span>{pkg.durationDays} days</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <Eye className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                                          <span className="whitespace-nowrap">
                                            Up to {Number(pkg.impressionsLimit || 0).toLocaleString('en-US')} impressions
                                          </span>
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* Custom Budget (Budget & Duration) Card */}
                            <div
                              onClick={() => {
                                if (reqPricingMode !== 'custom') {
                                  setReqPricingMode('custom');
                                  setReqPackageId(null);
                                }
                              }}
                              className={`rounded-[14px] border p-3.5 transition-all ${
                                reqPricingMode === 'custom'
                                  ? (isDark
                                    ? 'border-orange-500/70 bg-[#0B0F19] ring-1 ring-orange-500/20'
                                    : 'border-orange-300 bg-[#FFFCFA] ring-1 ring-orange-200/60')
                                  : (isDark
                                    ? 'border-slate-800 bg-[#0B0F19] hover:border-slate-700'
                                    : 'border-slate-200/90 bg-white hover:border-orange-200')
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-[#FFF0E3] dark:bg-orange-950/60 text-[#F97316] flex items-center justify-center shrink-0">
                                    <Wallet className="w-4 h-4" />
                                  </div>
                                  <div className="space-y-1">
                                    <div className="text-sm font-extrabold leading-snug">
                                      Custom Budget (Budget &amp; Duration)
                                    </div>
                                    <div className={`text-xs leading-snug ${mutedText}`}>
                                      Set your own daily budget and campaign duration.
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 lg:grid-cols-[175px_165px_1fr] gap-3 items-end">
                                {/* Daily Budget Input */}
                                <div>
                                  <label className="block text-xs font-bold mb-1">
                                    Daily Budget ({currencyMeta.code}) <span className="text-red-500">*</span>
                                  </label>
                                  <div className="relative">
                                    <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold pointer-events-none ${mutedText}`}>
                                      {currency}
                                    </span>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={reqDailyBudget}
                                      onFocus={() => {
                                        setReqPricingMode('custom');
                                        setReqPackageId(null);
                                      }}
                                      onChange={e => {
                                        setReqError('');
                                        setReqPricingMode('custom');
                                        setReqPackageId(null);
                                        const raw = e.target.value.replace(/[^0-9.]/g, '');
                                        const parts = raw.split('.');
                                        const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                                        const normalized = sanitized === ''
                                          ? ''
                                          : (sanitized.includes('.') ? sanitized.replace(/^0+(\d)/, '$1') : String(Number(sanitized)));
                                        setReqDailyBudget(normalized);
                                      }}
                                      placeholder={String(minDailyBudget || 500)}
                                      className={`w-full pl-7 pr-3 py-2 rounded-[10px] border text-sm font-bold tabular-nums focus:outline-none ${
                                        isBelowMinDailyBudget
                                          ? 'border-rose-500 focus:border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300'
                                          : isDark
                                            ? 'bg-[#111827] border-slate-700 text-white focus:border-[#F97316]'
                                            : 'bg-white border-slate-200 text-slate-900 focus:border-[#F97316]'
                                      }`}
                                    />
                                  </div>
                                  {minDailyBudget > 0 && (
                                    <div className={`text-[11px] mt-1 font-semibold ${
                                      isBelowMinDailyBudget
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : mutedText
                                    }`}>
                                      {isBelowMinDailyBudget
                                        ? `Min. daily budget is ${currency}${minDailyBudget.toLocaleString('en-US')}`
                                        : `Min. ${currency}${minDailyBudget.toLocaleString('en-US')}/day`}
                                    </div>
                                  )}
                                </div>

                                {/* Campaign Duration Select */}
                                <div>
                                  <label className="block text-xs font-bold mb-1">
                                    Campaign Duration <span className="text-red-500">*</span>
                                  </label>
                                  <div className="relative">
                                    <select
                                      value={reqDurationDays}
                                      onFocus={() => {
                                        setReqPricingMode('custom');
                                        setReqPackageId(null);
                                      }}
                                      onChange={e => {
                                        setReqPricingMode('custom');
                                        setReqPackageId(null);
                                        setReqDurationDays(Number(e.target.value));
                                      }}
                                      className={`w-full appearance-none pl-3 pr-8 py-2 rounded-[10px] border text-sm font-bold focus:outline-none focus:border-[#F97316] cursor-pointer ${
                                        isDark ? 'bg-[#111827] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                                      }`}
                                    >
                                      {DURATION_OPTIONS.map(opt => (
                                        <option key={opt.days} value={opt.days}>{opt.label}</option>
                                      ))}
                                    </select>
                                    <ChevronDown className={`w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                                  </div>
                                </div>

                                {/* Right Metrics Strip */}
                                <div className={`rounded-[12px] border px-3.5 py-2 grid grid-cols-1 sm:grid-cols-[0.85fr_1.15fr_1.35fr] gap-3 items-center ${
                                  isDark ? 'border-slate-800 bg-[#111827]' : 'border-slate-200/80 bg-white'
                                }`}>
                                  <div className="min-w-0">
                                    <div className={`flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap ${mutedText}`}>
                                      <CalendarDays className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                                      <span>Total Days</span>
                                    </div>
                                    <div className="text-sm font-black tabular-nums mt-0.5 whitespace-nowrap">
                                      {reqDurationDays} days
                                    </div>
                                  </div>

                                  <div className="min-w-0 sm:border-l border-slate-200/70 dark:border-slate-800 sm:pl-3">
                                    <div className={`flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap ${mutedText}`}>
                                      <Eye className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                                      <span>Est. Impressions</span>
                                    </div>
                                    <div className="text-sm font-black tabular-nums mt-0.5 whitespace-nowrap">
                                      Up to {customBudgetMetrics.totalImpressions.toLocaleString('en-US')}
                                    </div>
                                  </div>

                                  <div className={`min-w-0 rounded-[9px] px-3 py-1.5 ${
                                    isDark ? 'bg-orange-950/50' : 'bg-[#FFF3E8]'
                                  }`}>
                                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#C2410C] dark:text-orange-300 whitespace-nowrap">
                                      <Layers className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                                      <span>Total Campaign Fee</span>
                                    </div>
                                    <div className="text-base font-black text-[#F97316] tabular-nums leading-tight mt-0.5 whitespace-nowrap">
                                      {currency}{customBudgetMetrics.totalFee.toLocaleString('en-US')}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* V2 NOTIFICATION AD REQUEST DETAILS (MATCHES RESTAURANT HTML TEMPLATE) */
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-bold mb-2">
                                Audience <span className="text-red-500">*</span>
                              </label>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifAudienceType('native');
                                    setReqAudienceTarget('native');
                                    setReqError('');
                                    setReqDirty(true);
                                  }}
                                  className={`relative p-3.5 rounded-[11px] border text-left transition-all cursor-pointer flex items-start gap-3 ${
                                    notifAudienceType === 'native'
                                      ? (isDark ? 'border-[#F97316] bg-orange-950/25' : 'border-[#f58a3d] bg-[#fff9f2]')
                                      : (isDark ? 'border-slate-700 bg-[#0B0F19]' : 'border-[#e1e6ea] bg-white hover:border-orange-300')
                                  }`}
                                >
                                  <Users className="w-5 h-5 text-[#f76c12] shrink-0 mt-0.5" />
                                  <div className="flex-1 min-w-0 pr-5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <strong className="text-sm font-bold">My Followers</strong>
                                      <span className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold bg-[#e8f7ee] text-[#087b51]">
                                        FREE
                                      </span>
                                    </div>
                                    <small className={`block text-xs mt-0.5 ${mutedText}`}>
                                      Your own restaurant followers ({Number(notifAudienceCounts.native || 0).toLocaleString('en-US')} eligible).
                                    </small>
                                    <div className="text-[11px] mt-1 font-semibold text-[#11845e]">
                                      {notifWeeklyUsage.free.consumed} of {notifWeeklyUsage.free.limit} used · {notifWeeklyUsage.free.available} left
                                    </div>
                                  </div>
                                  <span className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border shrink-0 ${
                                    notifAudienceType === 'native' ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                                  }`}>
                                    {notifAudienceType === 'native' && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifAudienceType('paid');
                                    setReqAudienceTarget('all');
                                    setReqError('');
                                    setReqDirty(true);
                                  }}
                                  className={`relative p-3.5 rounded-[11px] border text-left transition-all cursor-pointer flex items-start gap-3 ${
                                    notifAudienceType === 'paid'
                                      ? (isDark ? 'border-[#F97316] bg-orange-950/25' : 'border-[#f58a3d] bg-[#fff9f2]')
                                      : (isDark ? 'border-slate-700 bg-[#0B0F19]' : 'border-[#e1e6ea] bg-white hover:border-orange-300')
                                  }`}
                                >
                                  <Globe className="w-5 h-5 text-[#f76c12] shrink-0 mt-0.5" />
                                  <div className="flex-1 min-w-0 pr-5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <strong className="text-sm font-bold">All Followers (Platform-wide)</strong>
                                      <span className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold bg-[#fff0df] text-[#c76512]">
                                        PAID
                                      </span>
                                    </div>
                                    <small className={`block text-xs mt-0.5 ${mutedText}`}>
                                      Other restaurant followers · own followers excluded ({Number(notifAudienceCounts.all || 0).toLocaleString('en-US')} eligible).
                                    </small>
                                    <div className={`text-[11px] mt-1 font-semibold ${notifWeeklyUsage.paid.available > 0 ? 'text-[#11845e]' : 'text-rose-600'}`}>
                                      {notifWeeklyUsage.paid.consumed} of {notifWeeklyUsage.paid.limit} used · {notifWeeklyUsage.paid.available} left
                                    </div>
                                  </div>
                                  <span className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border shrink-0 ${
                                    notifAudienceType === 'paid' ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                                  }`}>
                                    {notifAudienceType === 'paid' && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {notifAudienceType === 'native' ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                  <label className="block text-sm font-bold mb-1.5">
                                    Preferred Sending Date <span className="text-red-500">*</span>
                                  </label>
                                  <input
                                    type="date"
                                    min={getNowInDhaka().dateKey}
                                    value={reqStartDate}
                                    onChange={e => { setReqStartDate(e.target.value); setReqDirty(true); }}
                                    className={`w-full px-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                                      isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                    }`}
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-bold mb-1.5">
                                    Preferred Send Time <span className="text-red-500">*</span>
                                  </label>
                                  <input
                                    type="time"
                                    value={reqSendTime}
                                    onChange={e => { setReqSendTime(e.target.value); setReqDirty(true); }}
                                    className={`w-full px-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                                      isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                    }`}
                                  />
                                </div>
                                <div className={`sm:col-span-2 flex items-center gap-2 text-xs ${mutedText}`}>
                                  <Info className="w-3.5 h-3.5 shrink-0" />
                                  <span>Free to send (max {notifFreeDailyLimit}/day, {notifWeeklyUsage.free.limit}/week). Weekly allowance resets every Saturday.</span>
                                </div>
                                {notifFreeDailyBlocked && (
                                  <div className={`sm:col-span-2 p-2.5 rounded-[10px] border text-xs font-semibold ${
                                    isDark ? 'bg-amber-950/35 border-amber-800/70 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800'
                                  }`}>
                                    Daily free sending limit ({notifFreeDailyLimit} session/day) already used for {reqStartDate}. Please select another day.
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <div className="space-y-2">
                                  <label className="block text-sm font-bold">
                                    Notification Package <span className="text-red-500">*</span>
                                  </label>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                    {activeNotifPackages.map(pkg => {
                                      const isSel = selectedNotifPackage?.id === pkg.id;
                                      return (
                                        <button
                                          key={pkg.id}
                                          type="button"
                                          onClick={() => {
                                            setNotifPackageId(pkg.id);
                                            setNotifSelectedSlots(prev => prev.slice(0, pkg.sendingSessions));
                                            setReqError('');
                                            setReqDirty(true);
                                          }}
                                          className={`relative p-3.5 rounded-[10px] border text-left transition-all cursor-pointer ${
                                            isSel
                                              ? (isDark ? 'border-[#f77b1d] bg-orange-950/25 ring-1 ring-[#f77b1d]' : 'border-[#f77b1d] bg-[#fff7ee] ring-1 ring-[#f77b1d]')
                                              : (isDark ? 'border-slate-700 bg-[#0B0F19]' : 'border-[#dfe4e9] bg-white hover:border-orange-300')
                                          }`}
                                        >
                                          <div className="flex items-center justify-between">
                                            <strong className="text-sm font-bold">{pkg.name}</strong>
                                            <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                              isSel ? 'bg-[#f77b1d] border-[#f77b1d] text-white' : 'border-[#d7dce1]'
                                            }`}>
                                              {isSel && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                            </span>
                                          </div>
                                          <div className="text-xl font-extrabold my-2 tabular-nums">
                                            {currency}{Number(pkg.maxBudget ?? pkg.price ?? 0).toLocaleString('en-US')}
                                          </div>
                                          <div className={`text-xs leading-relaxed ${mutedText}`}>
                                            <div>{pkg.sendingSessions} {pkg.sendingSessions === 1 ? 'send' : 'sends'} / week</div>
                                            <div>Up to {Number(pkg.audienceLimitPerSession || 0).toLocaleString('en-US')} per send</div>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  <label className="block text-sm font-bold">
                                    Select Week <span className="text-red-500">*</span>
                                  </label>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {notifWeeksList.slice(0, 2).map(w => {
                                      const wAvail = notifWeekAvail[w.weekStart];
                                      const availCount = wAvail ? wAvail.availableCount : 0;
                                      const needed = Number(selectedNotifPackage?.sendingSessions || 1);
                                      const insufficient = wAvail && availCount < needed;
                                      const isSel = notifWeekStart === w.weekStart;
                                      return (
                                        <button
                                          key={w.weekStart}
                                          type="button"
                                          onClick={() => {
                                            setNotifWeekStart(w.weekStart);
                                            setNotifSelectedSlots([]);
                                            setReqError('');
                                            setReqDirty(true);
                                          }}
                                          className={`flex items-center gap-3 p-3 rounded-[10px] border text-left transition-all cursor-pointer ${
                                            isSel
                                              ? (isDark ? 'border-[#f77b1d] bg-orange-950/25 ring-1 ring-[#f77b1d]' : 'border-[#f77b1d] bg-[#fff7ee] ring-1 ring-[#f77b1d]')
                                              : (isDark ? 'border-slate-700 bg-[#0B0F19]' : 'border-[#dfe4e9] bg-white hover:border-orange-300')
                                          }`}
                                        >
                                          <CalendarDays className="w-4.5 h-4.5 text-[#f76c12] shrink-0" />
                                          <div className="flex-1 min-w-0">
                                            <div className="text-xs sm:text-sm font-bold">{w.label}</div>
                                            <div className={`text-xs mt-0.5 ${insufficient ? 'text-amber-600 font-semibold' : mutedText}`}>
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
                                  {notifWeeksList.length > 2 && (
                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                      <span className={`text-xs ${mutedText}`}>More weeks:</span>
                                      {notifWeeksList.slice(2).map(w => (
                                        <button
                                          key={w.weekStart}
                                          type="button"
                                          onClick={() => {
                                            setNotifWeekStart(w.weekStart);
                                            setNotifSelectedSlots([]);
                                            setReqDirty(true);
                                          }}
                                          className={`px-2.5 py-1 rounded-[6px] border text-xs font-semibold cursor-pointer ${
                                            notifWeekStart === w.weekStart
                                              ? 'border-[#f77b1d] bg-[#fff7ee] text-[#bd540b]'
                                              : (isDark ? 'border-slate-700 text-slate-300' : 'border-[#dfe4e9] bg-white text-[#687686]')
                                          }`}
                                        >
                                          {w.label} ({notifWeekAvail[w.weekStart]?.availableCount ?? 0} free)
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {selectedNotifPackage && (
                                  <div className={`rounded-[12px] border p-4 space-y-3 ${isDark ? 'border-slate-800 bg-[#0B0F19]' : 'border-[#e4e8ec] bg-[#fafbfc]'}`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div>
                                        <strong className="text-sm">Choose Sending Slots</strong>
                                        <p className={`text-xs mt-0.5 ${mutedText}`}>
                                          Tap {selectedNotifPackage.sendingSessions} available time {selectedNotifPackage.sendingSessions === 1 ? 'slot' : 'slots'}. Tap again to deselect.
                                        </p>
                                      </div>
                                      <span className="px-2.5 py-1 rounded-[6px] bg-[#fff0e0] text-[#aa510d] text-xs font-bold">
                                        {notifSelectedSlots.length} of {selectedNotifPackage.sendingSessions} selected
                                      </span>
                                    </div>

                                    {currentNotifWeekAvail.availableCount < selectedNotifPackage.sendingSessions && (
                                      <div className="p-2.5 rounded-[8px] bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
                                        <span>Not enough slots in this week for this package.</span>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            const nw = await findNextAvailableWeek(selectedNotifPackage.sendingSessions, true);
                                            if (nw?.weekStart) {
                                              setNotifWeekStart(nw.weekStart);
                                              setNotifSelectedSlots([]);
                                            }
                                          }}
                                          className="px-2.5 py-1 rounded-[6px] bg-white border border-amber-300 font-bold text-amber-900 cursor-pointer"
                                        >
                                          Select Next Week
                                        </button>
                                      </div>
                                    )}

                                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                                      {(currentNotifWeekAvail.days || []).map(day => (
                                        <div key={day.dateKey} className="text-center min-w-0">
                                          <div className={`text-xs ${mutedText}`}>{day.dayShort}</div>
                                          <strong className="block text-xs font-bold mt-0.5 mb-2">{day.dayLabel}</strong>
                                          <div className="space-y-1.5">
                                            {(day.slots || []).map(slot => {
                                              const isOn = notifSelectedSlots.includes(slot.slotId);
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
                                                  onClick={() => handleToggleNotifSlot(slot)}
                                                  className={`w-full py-2 px-1 rounded-[7px] text-[11px] font-bold border transition-all flex items-center justify-center gap-1 ${
                                                    isOn
                                                      ? 'bg-[#f77712] text-white border-[#f77712] shadow-xs cursor-pointer'
                                                      : isAvailable
                                                      ? (isDark ? 'bg-slate-900 text-slate-200 border-slate-700 hover:border-[#f77712] cursor-pointer' : 'bg-white text-[#101d30] border-[#dfe4e9] hover:border-[#f77712] cursor-pointer')
                                                      : isBookedPast
                                                      ? (isDark ? 'bg-[#172554]/80 text-blue-200 border-blue-800 line-through cursor-not-allowed' : 'bg-[#1e3a8a]/15 text-[#1e3a8a] border-[#1e3a8a]/40 line-through cursor-not-allowed')
                                                      : isBooked
                                                      ? (isDark ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800 cursor-not-allowed' : 'bg-emerald-50 text-emerald-700 border-emerald-300 cursor-not-allowed')
                                                      : (isDark ? 'bg-rose-950/50 text-rose-300 border-rose-800 line-through cursor-not-allowed' : 'bg-rose-50 text-rose-600 border-rose-200 line-through cursor-not-allowed')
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

                                    <div className={`flex flex-wrap items-center justify-between gap-2 pt-1 text-xs ${mutedText}`}>
                                      <div className="flex flex-wrap items-center gap-3.5">
                                        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] border border-[#dce2e7] bg-white inline-block" /> Available</span>
                                        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#f77712] inline-block" /> Selected</span>
                                        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500 inline-block" /> Booked</span>
                                        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-[#1e3a8a] inline-block" /> Booked (Past)</span>
                                        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-rose-500 inline-block" /> Time Passed</span>
                                      </div>
                                      <span>Asia/Dhaka (UTC+6) · Up to {Number(selectedNotifPackage.audienceLimitPerSession || 0).toLocaleString('en-US')} customers per send.</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Short Note (optional) with inline icon + live counter */}
                        <div>
                          <label className="block text-sm font-bold mb-1.5">
                            Short Note <span className={`font-normal ${mutedText}`}>(optional)</span>
                          </label>
                          <div className="relative">
                            <MessageSquare className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                            <input
                              type="text"
                              maxLength={200}
                              value={reqNotes}
                              onChange={e => setReqNotes(e.target.value)}
                              placeholder="Any special instructions for your promotion..."
                              className={`w-full pl-10 pr-16 py-2.5 rounded-[11px] border text-sm font-medium focus:outline-none focus:border-[#F97316] ${
                                isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                              }`}
                            />
                            <span className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium tabular-nums ${mutedText}`}>
                              {reqNotes.length} / 200
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN — Request Summary & How it works */}
                    <div className="space-y-4">
                      {/* Request Summary Card */}
                      <div className={`rounded-[16px] border overflow-hidden ${
                        isDark ? 'border-slate-800 bg-[#0B0F19]' : 'border-orange-100/90 bg-white shadow-2xs'
                      }`}>
                        <div className={`px-4 py-3.5 flex items-center gap-2.5 border-b ${
                          isDark ? 'bg-orange-950/30 border-slate-800' : 'bg-[#FFF6EE] border-orange-100/80'
                        }`}>
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                            isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-[#FFE8D4] text-[#EA580C]'
                          }`}>
                            <ClipboardList className="w-4 h-4" />
                          </div>
                          <h4 className="text-[17px] font-extrabold">Request Summary</h4>
                        </div>

                        <div className={`px-4 divide-y text-[15px] ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                          {/* Selected Channel */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <Layers className="w-4 h-4 text-[#F97316]" />
                              Selected Channel
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full font-bold text-[13px] ${
                              isDark ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' : 'bg-[#FFF2E5] text-[#EA580C] border border-orange-200/70'
                            }`}>
                              {reqChannel === 'more_offers' ? 'More Offers Ad' : 'Notification Ad'}
                            </span>
                          </div>

                          {/* Selected Promotion with Thumbnail */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 shrink-0 ${mutedText}`}>
                              <Headphones className="w-4 h-4 text-[#F97316]" />
                              Selected Promotion
                            </span>
                            {selectedOfferObjects.length === 0 ? (
                              <span className={`font-semibold text-[13px] ${mutedText}`}>None selected</span>
                            ) : (
                              <div className="flex items-center gap-2 min-w-0">
                                {selectedOfferObjects[0]?.image && (
                                  <img
                                    src={resolveMediaUrl(selectedOfferObjects[0].image, '/Food.gif')}
                                    alt={selectedOfferObjects[0].title}
                                    className="w-8 h-8 rounded-lg object-cover bg-slate-900 shrink-0"
                                  />
                                )}
                                <span className="font-extrabold text-right text-[13.5px] sm:text-[14px] leading-tight line-clamp-2 max-w-[155px]">
                                  {selectedOfferObjects.length === 1
                                    ? selectedOfferObjects[0].title
                                    : `${selectedOfferObjects[0].title} +${selectedOfferObjects.length - 1}`}
                                </span>
                              </div>
                            )}
                          </div>

                          {reqChannel === 'more_offers' ? (
                            <>
                              {/* Start Date */}
                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <CalendarDays className="w-4 h-4 text-[#F97316]" />
                                  Start Date
                                </span>
                                <span className="font-extrabold">{formatSummaryDate(reqStartDate)}</span>
                              </div>

                              {/* Duration */}
                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <Clock3 className="w-4 h-4 text-[#F97316]" />
                                  Duration
                                </span>
                                <span className="font-extrabold">{effectiveDurationDays} days</span>
                              </div>

                              {/* Estimated Budget */}
                              <div className="py-3 flex items-start justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 mt-0.5 ${mutedText}`}>
                                  <Layers className="w-4 h-4 text-[#F97316]" />
                                  Estimated Budget
                                </span>
                                <div className="text-right">
                                  <div className="text-base font-black tabular-nums">
                                    {currency}{estimatedBudget.toLocaleString('en-US')}
                                  </div>
                                  <div className={`text-[13px] mt-0.5 ${mutedText}`}>
                                    {reqPricingMode === 'package' && selectedPackage
                                      ? `${selectedPackage.name} · Up to ${Number(selectedPackage.impressionsLimit || 0).toLocaleString('en-US')} impr.`
                                      : `(${currency}${Number(reqDailyBudget || 0)} per day × ${reqDurationDays} days)`}
                                  </div>
                                </div>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <Users className="w-4 h-4 text-[#F97316]" />
                                  Audience
                                </span>
                                <span className="font-extrabold">
                                  {notifAudienceType === 'native' ? 'My Followers' : 'All Followers'}
                                </span>
                              </div>

                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <Layers className="w-4 h-4 text-[#F97316]" />
                                  {notifAudienceType === 'native' ? 'Sending Sessions' : 'Package'}
                                </span>
                                <span className="font-extrabold">
                                  {notifAudienceType === 'native' ? '1 free send' : `${selectedNotifPackage?.name || ''} Package`}
                                </span>
                              </div>

                              {notifAudienceType === 'native' ? (
                                <>
                                  <div className="py-3 flex items-center justify-between gap-2">
                                    <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                      <CalendarDays className="w-4 h-4 text-[#F97316]" />
                                      Sending Date
                                    </span>
                                    <span className="font-extrabold">{formatSummaryDate(reqStartDate)}</span>
                                  </div>
                                  <div className="py-3 flex items-center justify-between gap-2">
                                    <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                      <Clock3 className="w-4 h-4 text-[#F97316]" />
                                      Send Time
                                    </span>
                                    <span className="font-extrabold">{formatTime12h(reqSendTime)}</span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="py-3 flex items-center justify-between gap-2">
                                    <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                      <CalendarDays className="w-4 h-4 text-[#F97316]" />
                                      Selected Week
                                    </span>
                                    <span className="font-extrabold">{currentNotifWeekAvail.label}</span>
                                  </div>
                                  <div className="py-3 flex items-center justify-between gap-2">
                                    <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                      <Clock3 className="w-4 h-4 text-[#F97316]" />
                                      Sending Slots
                                    </span>
                                    <span className="font-extrabold">
                                      {notifSelectedSlots.length} of {selectedNotifPackage?.sendingSessions || 1} selected
                                    </span>
                                  </div>
                                </>
                              )}

                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <Bell className="w-4 h-4 text-[#F97316]" />
                                  Max. Notifications
                                </span>
                                <span className="font-extrabold tabular-nums">
                                  {notifAudienceType === 'native'
                                    ? Number(notifAudienceCounts.native || 0).toLocaleString('en-US')
                                    : Number(selectedNotifPackage?.maxNotifications || 0).toLocaleString('en-US')}
                                </span>
                              </div>

                              <div className="py-3 flex items-center justify-between gap-2">
                                <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                                  <Wallet className="w-4 h-4 text-[#F97316]" />
                                  {notifAudienceType === 'native' ? 'Campaign Fee' : 'Maximum Budget'}
                                </span>
                                <span className="text-lg font-black text-[#e86b11] tabular-nums">
                                  {currency}{estimatedBudget.toLocaleString('en-US')}
                                </span>
                              </div>
                            </>
                          )}

                          {/* Status */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <Activity className="w-4 h-4 text-[#F97316]" />
                              Status
                            </span>
                            {isBelowMinDailyBudget ? (
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[13px] font-bold ${
                                isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-rose-700 border-rose-200/80'
                              }`}>
                                <span className="w-2 h-2 rounded-full bg-rose-500" />
                                Below Min. Budget
                              </span>
                            ) : selectedOfferObjects.length > 0 && reqCampaignName.trim() && isNotifReady ? (
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[13px] font-bold ${
                                isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              }`}>
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Ready to Submit
                              </span>
                            ) : (
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[13px] font-bold ${
                                isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200/80'
                              }`}>
                                Incomplete
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* How it works Card with Dashed Vertical Stepper */}
                      <div className={`rounded-[16px] border p-4 space-y-3.5 ${
                        isDark ? 'bg-[#0B0F19] border-slate-800' : 'bg-[#FFF9F4] border-orange-100/90'
                      }`}>
                        <div className="flex items-center gap-2 text-base font-extrabold">
                          <Zap className="w-4 h-4 text-[#F97316]" />
                          <span>How it works</span>
                        </div>

                        <div className="space-y-3.5 relative">
                          {[
                            ['1', 'Send request', 'Fill in the details and send your ad request.'],
                            ['2', 'PhoneMenu review', 'Our team will quickly review and approve it.'],
                            ['3', 'Campaign goes live', 'Once approved, your ad will go live on PhoneMenu.']
                          ].map(([num, title, desc], idx) => (
                            <div key={num} className="flex items-start gap-3 text-[15px] relative">
                              {idx < 2 && (
                                <span
                                  className="absolute left-[11px] top-6 bottom-[-16px] border-l border-dashed border-orange-300 dark:border-orange-800"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="w-6 h-6 rounded-full bg-[#FF9838] text-white text-xs font-extrabold grid place-items-center shrink-0 relative z-10 shadow-2xs">
                                {num}
                              </span>
                              <div>
                                <div className="font-extrabold">{title}</div>
                                <div className={`text-[13.5px] leading-snug mt-0.5 ${mutedText}`}>{desc}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className={`px-6 py-4 border-t flex flex-wrap items-center justify-end gap-3 ${
                  isDark ? 'border-slate-800 bg-[#0B0F19]/60' : 'border-slate-200/80 bg-slate-50/40'
                }`}>
                  {reqChannel === 'notification' && (
                    <span className={`mr-auto inline-flex items-center gap-1.5 text-xs ${mutedText}`}>
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {notifAudienceType === 'native'
                          ? 'Free weekly allowance applies.'
                          : 'No money is deducted on request submission.'}
                      </span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseRequestModal}
                    className={`px-5 py-2.5 rounded-[11px] border text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={reqSubmitting}
                    onClick={() => handleSubmitRequest('draft')}
                    className={`px-5 py-2.5 rounded-[11px] border text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                      isDark ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    disabled={reqSubmitting || (reqChannel === 'notification' && !isNotifReady)}
                    onClick={() => handleSubmitRequest('submit')}
                    className="px-6 py-2.5 rounded-[11px] bg-gradient-to-r from-[#FF6B00] to-[#F95700] hover:from-[#EA580C] hover:to-[#E04F00] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-[0_4px_12px_rgba(249,87,0,0.28)] transition-all"
                  >
                    <Send className="w-4 h-4" />
                    <span>{reqSubmitting ? 'Sending...' : 'Send Request'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: AD PERFORMANCE DETAILS MODAL (NON-TECHNICAL OWNER VIEW)     */}
      {/* =================================================================== */}
      {detailsCampaign && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-black/70 md:bg-black/65 md:backdrop-blur-[2px]">
          <div className={`w-full max-w-[720px] max-h-[92dvh] sm:max-h-[92vh] overflow-y-auto rounded-[16px] sm:rounded-2xl border shadow-2xl ${cardSurface}`}>
            <div className={`px-4 sm:px-6 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-500/15 flex items-center justify-center text-[#F97316]">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold">Ad Performance</h3>
                  <p className={`text-xs ${mutedText}`}>Understand your advertising results.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailsCampaign(null)}
                className={`p-1.5 rounded-lg cursor-pointer ${isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Offer Header Strip */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {detailsCampaign.selectedOffers?.[0]?.image && (
                    <img
                      src={resolveMediaUrl(detailsCampaign.selectedOffers[0].image, '/Food.gif')}
                      alt={detailsCampaign.campaignName}
                      className="w-12 h-11 rounded-xl object-cover bg-slate-900 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-extrabold truncate">{detailsCampaign.campaignName}</div>
                    <div className={`text-xs ${mutedText}`}>
                      {restaurantName} · {detailsCampaign.channelLabel} · {detailsCampaign.id}
                    </div>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full border text-xs font-bold shrink-0 ${CAMPAIGN_STATUS_STYLE[detailsCampaign.status] || CAMPAIGN_STATUS_STYLE.Completed}`}>
                  {detailsCampaign.status}
                </span>
              </div>

              {/* Horizontal KPI Cards Slider (7 Cards on More Offers / 4 Cards on Others) */}
              <div className="space-y-2">
                {detailsCampaign.channel === 'more_offers' && (
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
                      Campaign Metrics (Slide for Likes, Shares &amp; Follows)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => slidePerfKpiCards(-1)}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${isDark ? 'border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}`}
                        aria-label="Previous KPI cards"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => slidePerfKpiCards(1)}
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${isDark ? 'border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200' : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'}`}
                        aria-label="Next KPI cards"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                <div
                  ref={perfKpiSliderRef}
                  className={
                    detailsCampaign.channel === 'more_offers'
                      ? 'flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden'
                      : 'grid grid-cols-2 sm:grid-cols-4 gap-3'
                  }
                >
                  <div className={`rounded-xl border p-3.5 ${subSurface} ${detailsCampaign.channel === 'more_offers' ? 'min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start' : ''}`}>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Eye className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>{detailsCampaign.channel === 'more_offers' ? 'Ad Impressions' : 'Notifications Sent'}</span>
                    </div>
                    <div className="text-xl font-black tabular-nums mt-2">
                      {Number(detailsCampaign.primaryVolume || 0).toLocaleString('en-US')}
                    </div>
                    <div className={`text-[11px] mt-1 ${mutedText}`}>
                      {detailsCampaign.channel === 'more_offers' ? 'Times your ad appeared' : 'Accepted by push engine'}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${subSurface} ${detailsCampaign.channel === 'more_offers' ? 'min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start' : ''}`}>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <MousePointerClick className="w-3.5 h-3.5 text-amber-500" />
                      <span>Total Clicks</span>
                    </div>
                    <div className="text-xl font-black tabular-nums mt-2">
                      {Number(detailsCampaign.clicks || 0).toLocaleString('en-US')}
                    </div>
                    <div className={`text-[11px] mt-1 ${mutedText}`}>Valid interactions</div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${subSurface} ${detailsCampaign.channel === 'more_offers' ? 'min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start' : ''}`}>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Tag className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>{detailsCampaign.channel === 'notification' ? 'Opened / Views' : 'Offer Views'}</span>
                    </div>
                    <div className="text-xl font-black tabular-nums mt-2">
                      {Number(detailsCampaign.offerViews || 0).toLocaleString('en-US')}
                    </div>
                    <div className={`text-[11px] mt-1 ${mutedText}`}>Offer details opened</div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${subSurface} ${detailsCampaign.channel === 'more_offers' ? 'min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start' : ''}`}>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Click-Through Rate</span>
                    </div>
                    <div className="text-xl font-black tabular-nums mt-2 text-emerald-600">
                      {detailsCampaign.ctr !== null ? `${detailsCampaign.ctr}%` : '—'}
                    </div>
                    <div className={`text-[11px] mt-1 ${mutedText}`}>{detailsCampaign.ctrLabel}</div>
                  </div>

                  {detailsCampaign.channel === 'more_offers' && (
                    <>
                      <div className={`rounded-xl border p-3.5 min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start ${subSurface}`}>
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                          <span>Total Likes</span>
                        </div>
                        <div className="text-xl font-black tabular-nums mt-2 text-rose-500">
                          {Number(detailsCampaign.likes || 0).toLocaleString('en-US')}
                        </div>
                        <div className={`text-[11px] mt-1 ${mutedText}`}>Offer reactions</div>
                      </div>

                      <div className={`rounded-xl border p-3.5 min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start ${subSurface}`}>
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Share2 className="w-3.5 h-3.5 text-sky-500" />
                          <span>Total Shares</span>
                        </div>
                        <div className="text-xl font-black tabular-nums mt-2 text-sky-500">
                          {Number(detailsCampaign.shares || 0).toLocaleString('en-US')}
                        </div>
                        <div className={`text-[11px] mt-1 ${mutedText}`}>Offer link shares</div>
                      </div>

                      <div className={`rounded-xl border p-3.5 min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start ${subSurface}`}>
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <UserPlus className="w-3.5 h-3.5 text-amber-500" />
                          <span>New Followers</span>
                        </div>
                        <div className="text-xl font-black tabular-nums mt-2 text-amber-500">
                          {Number(detailsCampaign.follows || 0).toLocaleString('en-US')}
                        </div>
                        <div className={`text-[11px] mt-1 ${mutedText}`}>From this campaign</div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Performance Over Time Bar Chart */}
              <div className={`rounded-2xl border p-4 space-y-3 ${subSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-extrabold">Performance Over Time</div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                      {detailsCampaign.channel === 'more_offers' ? 'Ad Impressions' : 'Notifications Sent'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Offer Views
                    </span>
                    {detailsCampaign.channel === 'more_offers' && (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                          Likes
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                          Shares
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {(!detailsCampaign.analytics?.dailySeries || detailsCampaign.analytics.dailySeries.length === 0) ? (
                  <div className={`py-8 text-center text-xs ${mutedText}`}>
                    No daily delivery activity yet.
                  </div>
                ) : (() => {
                  const series = detailsCampaign.analytics.dailySeries.slice(-10);
                  const maxVal = Math.max(1, ...series.map(d => Math.max(d.impressions || 0, d.views || 0, d.likes || 0, d.shares || 0)));
                  return (
                    <div className="h-40 flex items-end justify-around gap-2 pt-4 px-2 border-b border-slate-200 dark:border-slate-700">
                      {series.map(d => {
                        const impH = Math.max(d.impressions > 0 ? 8 : 0, Math.round(((d.impressions || 0) / maxVal) * 100));
                        const viewH = Math.max(d.views > 0 ? 8 : 0, Math.round(((d.views || 0) / maxVal) * 100));
                        const likeH = Math.max((d.likes || 0) > 0 ? 8 : 0, Math.round(((d.likes || 0) / maxVal) * 100));
                        const shareH = Math.max((d.shares || 0) > 0 ? 8 : 0, Math.round(((d.shares || 0) / maxVal) * 100));
                        return (
                          <div key={d.dateKey} className="flex-1 flex flex-col items-center gap-1.5 max-w-[58px]">
                            <div className="w-full h-28 flex items-end justify-center gap-1">
                              <div
                                className="w-2.5 sm:w-3 rounded-t-md bg-[#F97316] transition-all"
                                style={{ height: `${impH}%` }}
                                title={`${d.impressions} ${detailsCampaign.primaryVolumeLabel}`}
                              />
                              <div
                                className="w-2.5 sm:w-3 rounded-t-md bg-emerald-500 transition-all"
                                style={{ height: `${viewH}%` }}
                                title={`${d.views} Offer Views`}
                              />
                              {detailsCampaign.channel === 'more_offers' && (
                                <>
                                  <div
                                    className="w-2 sm:w-2.5 rounded-t-md bg-rose-500 transition-all"
                                    style={{ height: `${likeH}%` }}
                                    title={`${d.likes || 0} Likes`}
                                  />
                                  <div
                                    className="w-2 sm:w-2.5 rounded-t-md bg-sky-500 transition-all"
                                    style={{ height: `${shareH}%` }}
                                    title={`${d.shares || 0} Shares`}
                                  />
                                </>
                              )}
                            </div>
                            <span className={`text-[10px] font-semibold whitespace-nowrap ${mutedText}`}>{d.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Where Your Ad Appeared (More Offers Only — Zero Customer PII) */}
              {detailsCampaign.channel === 'more_offers' && (
                <div className={`rounded-2xl border overflow-hidden ${subSurface}`}>
                  <div className={`px-4 py-3 border-b text-xs sm:text-sm font-extrabold ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    Where your ad appeared
                  </div>
                  {(!detailsCampaign.analytics?.whereAppeared || detailsCampaign.analytics.whereAppeared.length === 0) ? (
                    <div className={`p-4 text-xs ${mutedText}`}>No partner restaurant impressions recorded yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className={`${isDark ? 'text-slate-400' : 'text-slate-500'} border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                          <tr>
                            <th className="px-4 py-2.5">Restaurant</th>
                            <th className="px-3 py-2.5 text-right">Impressions</th>
                            <th className="px-3 py-2.5 text-right">Views</th>
                            <th className="px-3 py-2.5 text-right">Total Likes</th>
                            <th className="px-4 py-2.5 text-right">Total Shares</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200/70'}`}>
                          {detailsCampaign.analytics.whereAppeared.map(src => (
                            <tr key={src.restaurantId}>
                              <td className="px-4 py-2.5 font-semibold whitespace-nowrap">{src.name}</td>
                              <td className="px-3 py-2.5 text-right font-bold tabular-nums">{Number(src.impressions || 0).toLocaleString('en-US')}</td>
                              <td className="px-3 py-2.5 text-right font-bold tabular-nums">{Number(src.views || 0).toLocaleString('en-US')}</td>
                              <td className="px-3 py-2.5 text-right font-bold tabular-nums text-rose-500">{Number(src.likes || 0).toLocaleString('en-US')}</td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums text-sky-500">{Number(src.shares || 0).toLocaleString('en-US')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Sending Session History (Notification Campaigns) */}
              {detailsCampaign.channel === 'notification' && Array.isArray(detailsCampaign.sessions) && detailsCampaign.sessions.length > 0 && (
                <div className={`rounded-2xl border overflow-hidden ${subSurface}`}>
                  <div className={`px-4 py-3 border-b text-xs sm:text-sm font-extrabold ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                    Sending Session History
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className={`${isDark ? 'text-slate-400' : 'text-slate-500'} border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                      <tr>
                        <th className="px-4 py-2.5">Session</th>
                        <th className="px-4 py-2.5">Scheduled Slot</th>
                        <th className="px-4 py-2.5 text-right">Accepted</th>
                        <th className="px-4 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200/70'}`}>
                      {detailsCampaign.sessions.map((s, idx) => (
                        <tr key={s.sessionId || idx}>
                          <td className="px-4 py-2.5 font-semibold">Session {s.sessionNumber || idx + 1}</td>
                          <td className="px-4 py-2.5">{formatSummaryDate(s.dateKey)} · {formatTime12h(s.time24)}</td>
                          <td className="px-4 py-2.5 text-right font-bold tabular-nums">{Number(s.acceptedCount || 0).toLocaleString('en-US')}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{s.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Campaign Information */}
              <div className={`rounded-2xl border p-4 space-y-2 text-xs ${subSurface}`}>
                <div className="text-xs sm:text-sm font-extrabold mb-1">Campaign Information</div>
                {detailsCampaign.channel === 'notification' && (
                  <div className="flex justify-between">
                    <span className={mutedText}>Audience &amp; Package</span>
                    <span className="font-bold">
                      {detailsCampaign.audienceType === 'native' ? 'My Followers (Free)' : `Platform-wide · ${detailsCampaign.packageName || 'Paid'}`}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className={mutedText}>Campaign period</span>
                  <span className="font-bold">{detailsCampaign.periodLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedText}>Selected offers</span>
                  <span className="font-bold text-right">
                    {(detailsCampaign.selectedOffers || []).map(o => o.title).join(', ') || detailsCampaign.campaignName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={mutedText}>{detailsCampaign.channel === 'notification' ? 'Amount Spent' : 'Campaign fee'}</span>
                  <span className="font-bold tabular-nums">
                    {detailsCampaign.paymentStatus === 'free'
                      ? 'Free (৳0)'
                      : `${detailsCampaign.currency}${Number(detailsCampaign.channel === 'notification' ? (detailsCampaign.actualSpent ?? detailsCampaign.campaignFee ?? 0) : (detailsCampaign.campaignFee || 0)).toLocaleString('en-US')}`}
                    {' · '}
                    <span className={detailsCampaign.paymentStatus === 'verified_paid' || detailsCampaign.paymentStatus === 'free' ? 'text-emerald-600' : mutedText}>
                      {detailsCampaign.paymentStatus === 'free' ? 'Free' : detailsCampaign.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Pending'}
                    </span>
                  </span>
                </div>
                {detailsCampaign.channel === 'notification' && Number(detailsCampaign.unusedBudgetReturned || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className={mutedText}>Unused Budget Returned to Ads Balance</span>
                    <span className="font-bold text-emerald-600 tabular-nums">
                      {detailsCampaign.currency}{Number(detailsCampaign.unusedBudgetReturned).toLocaleString('en-US')}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailsCampaign(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: REQUEST DETAILS / ADMIN FEEDBACK / CHANGES CONSENT          */}
      {/* =================================================================== */}
      {detailsRequest && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-2.5 sm:p-4 bg-black/70 md:bg-black/65 md:backdrop-blur-[2px]">
          <div className={`w-full max-w-[540px] max-h-[92dvh] overflow-y-auto rounded-[16px] sm:rounded-2xl border shadow-2xl ${cardSurface}`}>
            <div className={`px-4 sm:px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div>
                <h3 className="text-base font-extrabold">{detailsRequest.campaignName}</h3>
                <p className={`text-xs ${mutedText}`}>{detailsRequest.id} · {detailsRequest.channel === 'more_offers' ? 'More Offers Ad' : 'Notification Ad'}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsRequest(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className={mutedText}>Status</span>
                <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${REQUEST_STATUS_STYLE[detailsRequest.status] || ''}`}>
                  {detailsRequest.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedText}>Requested Period</span>
                <span className="font-bold">{formatShortPeriod(detailsRequest.preferredStartDate, detailsRequest.preferredEndDate)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={mutedText}>{detailsRequest.channel === 'notification' && (detailsRequest.audienceType === 'native' || Number(detailsRequest.estimatedBudget || 0) === 0) ? 'Campaign Fee' : 'Estimated Budget'}</span>
                <span className="font-extrabold text-[#EA580C]">
                  {detailsRequest.channel === 'notification' && (detailsRequest.audienceType === 'native' || Number(detailsRequest.estimatedBudget || 0) === 0)
                    ? 'Free (৳0)'
                    : `${detailsRequest.currency}${Number(detailsRequest.estimatedBudget || 0).toLocaleString('en-US')}`}
                </span>
              </div>
              {detailsRequest.channel === 'notification' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className={mutedText}>Audience &amp; Package</span>
                    <span className="font-bold">
                      {detailsRequest.audienceType === 'paid' ? `All Followers · ${detailsRequest.packageName || 'Paid'}` : 'My Followers (Free)'}
                    </span>
                  </div>
                  {Array.isArray(detailsRequest.selectedSlots) && detailsRequest.selectedSlots.length > 0 && (
                    <div>
                      <div className={`mb-1 ${mutedText}`}>Reserved Sending Slots ({detailsRequest.selectedSlots.length})</div>
                      <div className="flex flex-wrap gap-1.5">
                        {detailsRequest.selectedSlots.map((sl, idx) => (
                          <span key={idx} className={`px-2 py-1 rounded-lg border text-xs font-semibold ${subSurface}`}>
                            {formatSummaryDate(sl.dateKey)} · {formatTime12h(sl.time24)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              <div>
                <div className={`mb-1 ${mutedText}`}>Selected Promotion Items</div>
                <div className="flex flex-wrap gap-1.5">
                  {(detailsRequest.selectedOffers || []).map(o => (
                    <span key={o.id} className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${subSurface}`}>
                      {o.title}
                    </span>
                  ))}
                </div>
              </div>

              {detailsRequest.status === 'Rejected' && detailsRequest.rejectionReason && (
                <div className="p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  <strong>Rejection Reason:</strong> {detailsRequest.rejectionReason}
                </div>
              )}

              {detailsRequest.status === 'Changes Requested' && detailsRequest.proposedChanges && (
                <div className="p-3.5 rounded-xl border border-sky-300 bg-sky-50 dark:bg-sky-950/40 dark:border-sky-800 text-xs space-y-2">
                  <div className="font-bold text-sky-800 dark:text-sky-300">Super Admin Proposed Updated Terms:</div>
                  <div>Proposed Budget: <strong>{detailsRequest.currency}{Number(detailsRequest.proposedChanges.estimatedBudget || 0).toLocaleString('en-US')}</strong></div>
                  <div>Proposed Schedule: <strong>{formatShortPeriod(detailsRequest.proposedChanges.preferredStartDate, detailsRequest.proposedChanges.preferredEndDate)}</strong></div>
                  {detailsRequest.adminNotes && <div>Note: {detailsRequest.adminNotes}</div>}
                </div>
              )}

              <div className="pt-2 flex flex-wrap justify-end gap-2">
                {detailsRequest.status === 'Draft' && (
                  <button
                    type="button"
                    onClick={() => {
                      const req = detailsRequest;
                      setDetailsRequest(null);
                      openRequestModal(req.channel || 'more_offers', req);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Draft</span>
                  </button>
                )}
                {detailsRequest.status === 'Pending Approval' && (
                  <button
                    type="button"
                    onClick={() => handleOwnerRespond(detailsRequest.id, 'cancel')}
                    className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-bold cursor-pointer"
                  >
                    Cancel Request
                  </button>
                )}
                {detailsRequest.status === 'Changes Requested' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOwnerRespond(detailsRequest.id, 'cancel')}
                      className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs font-bold cursor-pointer"
                    >
                      Decline Request
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOwnerRespond(detailsRequest.id, 'accept_changes')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Accept Changes
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setDetailsRequest(null)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${isDark ? 'border-slate-700 text-slate-200' : 'border-slate-300 text-slate-700'}`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
