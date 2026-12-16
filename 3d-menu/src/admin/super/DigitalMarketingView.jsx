import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Megaphone,
  CalendarDays,
  Tag,
  Eye,
  MousePointerClick,
  Coins,
  Users,
  Store,
  Bell,
  Send,
  Image as ImageIcon,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
  UserPlus,
  Plus,
  Search,
  Info,
  CheckCircle2,
  Clock3,
  Play,
  Pause,
  Edit3,
  X,
  BarChart3,
  Sparkles,
  Utensils,
  CreditCard,
  ShieldCheck,
  Ban,
  Layers,
  Wallet
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import {
  fetchDigitalMarketingOverview,
  getRestaurantFeaturedSliders,
  createOrUpdateMarketingCampaign,
  updateCampaignStatus,
  getCampaignAnalytics,
  getCampaignDaysCount,
  getDateKeyInTimezone
} from './digitalMarketingService';
import NotificationMarketingView from './NotificationMarketingView';
import TablePagination from '../components/TablePagination';
import {
  fetchNotificationMarketingOverview,
  processDueScheduledNotificationCampaigns,
  formatTime12h,
  formatWeekRangeLabel
} from './notificationMarketingService';
import {
  getAllAdRequests,
  processDueAutoApproveFreeNotificationRequests,
  updateAdRequestByAdmin,
  rejectAdRequest,
  approveAdRequest,
  formatShortPeriod,
  addDaysToDateKey
} from './digitalAdsRequestService';
import {
  createDefaultAdsPricingSettings,
  loadAdsPricingSettings,
  computeCustomBudgetMetrics
} from './adsPricingService';

const STATUS_BADGE_MAP = {
  Running: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  Completed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200'
};

const formatPeriodLabel = (start, end) => {
  if (!start || !end) return '—';
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' });
    const s = fmt.format(new Date(`${start}T00:00:00`));
    const e = fmt.format(new Date(`${end}T00:00:00`));
    return `${s} – ${e}`;
  } catch {
    return `${start} – ${end}`;
  }
};

export default function DigitalMarketingView({
  restaurants = [],
  onShowToast
}) {
  const activeRestaurants = useMemo(
    () => (restaurants || []).filter(r => String(r.status || 'active').toLowerCase() !== 'suspended'),
    [restaurants]
  );

  // Page sub-navigation: 'overview' | 'create' | 'manage'
  const [subView, setSubView] = useState('overview');
  const [overview, setOverview] = useState({
    store: null,
    campaigns: [],
    payments: [],
    activityLogs: [],
    kpis: {
      activeCampaigns: 0,
      scheduledCampaigns: 0,
      moreOffersCampaigns: 0,
      todayImpressions: 0,
      todayClicks: 0,
      totalAdRevenue: 0,
      campaignReach: 0,
      restaurantsPromoting: 0
    }
  });
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Create / Edit Campaign Form State
  const [editingCampaignId, setEditingCampaignId] = useState(null);
  const [selectedRestoId, setSelectedRestoId] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [isNameEditedManually, setIsNameEditedManually] = useState(false);
  const [availableSliders, setAvailableSliders] = useState([]);
  const [loadingSliders, setLoadingSliders] = useState(false);
  const [selectedOfferIds, setSelectedOfferIds] = useState([]);
  const [dailyLimit, setDailyLimit] = useState('1000');
  const [startDate, setStartDate] = useState(() => getDateKeyInTimezone('Asia/Dhaka'));
  const [endDate, setEndDate] = useState(() => getDateKeyInTimezone('Asia/Dhaka', new Date(Date.now() + 6 * 86400000)));
  const [campaignTimezone, setCampaignTimezone] = useState('Asia/Dhaka');
  const [campaignFee, setCampaignFee] = useState('175');
  const [pricingSettings, setPricingSettings] = useState(createDefaultAdsPricingSettings);
  const [pricingMode, setPricingMode] = useState('package'); // 'package' | 'custom'
  const [selectedPackageId, setSelectedPackageId] = useState('pkg_basic');
  const [customDailyBudget, setCustomDailyBudget] = useState('');
  const [customDurationDays, setCustomDurationDays] = useState(3);
  const [paymentStatus, setPaymentStatus] = useState('unpaid'); // 'unpaid' | 'verified_paid'
  const [paymentMethod, setPaymentMethod] = useState('bKash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Manage Campaigns filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [restaurantFilter, setRestaurantFilter] = useState('All Restaurants');

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReviewLaunchOpen, setIsReviewLaunchOpen] = useState(false);
  const [detailsCampaign, setDetailsCampaign] = useState(null);

  // Notification Marketing (Phase 02) & Campaign Type Switch state
  const [notifOverview, setNotifOverview] = useState({
    campaigns: [],
    kpis: {
      activeCampaigns: 0,
      scheduledSends: 0,
      totalNotificationCampaigns: 0,
      notificationsSentToday: 0,
      todayOfferViews: 0,
      todayClicks: 0,
      totalAdRevenue: 0,
      restaurantsUsingNotifications: 0
    }
  });
  const [recentChannelTab, setRecentChannelTab] = useState('more_offers'); // 'more_offers' | 'notification' | 'banner_ads' | 'ads_request'
  const [notifInitialTab, setNotifInitialTab] = useState('create');
  const [notifInitialDetailsId, setNotifInitialDetailsId] = useState(null);

  // Restaurant Ad Requests (Bridges Restaurant Panel "Digital Ads" <-> Super Admin Marketing Engines)
  const [adRequests, setAdRequests] = useState([]);
  const [reqSearchQuery, setReqSearchQuery] = useState('');
  const [reqRestoFilter, setReqRestoFilter] = useState('All Restaurants');
  const [reqChannelFilter, setReqChannelFilter] = useState('All Channels');
  const [reqStatusFilter, setReqStatusFilter] = useState('All Status');
  const [recentMoreOffersPage, setRecentMoreOffersPage] = useState(1);
  const [recentNotifPage, setRecentNotifPage] = useState(1);
  const [recentAdsReqPage, setRecentAdsReqPage] = useState(1);
  const [manageMoreOffersPage, setManageMoreOffersPage] = useState(1);

  useEffect(() => {
    setRecentAdsReqPage(1);
  }, [reqSearchQuery, reqRestoFilter, reqChannelFilter, reqStatusFilter]);

  useEffect(() => {
    setManageMoreOffersPage(1);
  }, [searchQuery, statusFilter, restaurantFilter]);
  const [viewReqItem, setViewReqItem] = useState(null);
  const [editReqItem, setEditReqItem] = useState(null);
  const [editReqForm, setEditReqForm] = useState({ campaignName: '', preferredStartDate: '', durationDays: 7, dailyBudget: 500, adminNotes: '', askConsent: true });
  const [approveReqItem, setApproveReqItem] = useState(null);
  const [approveForm, setApproveForm] = useState({
    dailyLimit: '1000',
    launchMode: 'immediate', // 'immediate' | 'start_date'
    audienceTarget: 'native',
    campaignFee: '0',
    paymentVerified: true,
    paymentMethod: 'bKash',
    transactionRef: '',
    adminNotes: ''
  });
  const [rejectReqItem, setRejectReqItem] = useState(null);
  const [rejectReasonText, setRejectReasonText] = useState('');
  const [reqActionBusy, setReqActionBusy] = useState(false);
  const campaignKpiSliderRef = useRef(null);

  const slideCampaignKpiCards = (dir) => {
    if (!campaignKpiSliderRef.current) return;
    campaignKpiSliderRef.current.scrollBy({
      left: dir * 320,
      behavior: 'smooth'
    });
  };

  const pendingAdRequestsCount = useMemo(
    () => (adRequests || []).filter(r => r.status === 'Pending Approval' || r.status === 'Changes Requested' || r.status === 'Awaiting Payment').length,
    [adRequests]
  );

  const filteredAdRequests = useMemo(() => {
    const q = reqSearchQuery.trim().toLowerCase();
    return (adRequests || []).filter(r => {
      if (reqRestoFilter !== 'All Restaurants' && r.restaurantName !== reqRestoFilter) return false;
      if (reqChannelFilter !== 'All Channels' && r.channel !== reqChannelFilter) return false;
      if (reqStatusFilter !== 'All Status' && r.status !== reqStatusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.restaurantName} ${r.campaignName} ${(r.selectedOffers || []).map(o => o.title).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adRequests, reqSearchQuery, reqRestoFilter, reqChannelFilter, reqStatusFilter]);

  const hasLoadedOnceRef = React.useRef(false);

  const loadOverviewData = async (silent = false, forceRefresh = false) => {
    if (!silent && !hasLoadedOnceRef.current) setLoadingOverview(true);
    try {
      const [moreData, notifData, reqData, pricingData] = await Promise.all([
        fetchDigitalMarketingOverview(restaurants, forceRefresh),
        fetchNotificationMarketingOverview(restaurants, forceRefresh),
        getAllAdRequests(forceRefresh),
        loadAdsPricingSettings(forceRefresh)
      ]);
      hasLoadedOnceRef.current = true;
      setOverview(moreData);
      if (notifData) setNotifOverview(notifData);
      if (reqData?.requests) setAdRequests(reqData.requests);
      if (pricingData) setPricingSettings(pricingData);
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    loadOverviewData(false, false);
    processDueScheduledNotificationCampaigns().then(ran => {
      if (ran && ran.length > 0) loadOverviewData(true, true);
    });

    const channel = supabase
      .channel('realtime_digital_marketing_store')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings',
        filter: 'id=eq.digital_marketing_store_v1'
      }, () => {
        loadOverviewData(true, true);
      })
      .subscribe();

    const notifChannel = supabase
      .channel('realtime_digital_marketing_notif_store')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings',
        filter: 'id=eq.notification_marketing_store_v1'
      }, () => {
        loadOverviewData(true, true);
      })
      .subscribe();

    const reqChannel = supabase
      .channel('realtime_digital_ad_requests_store')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings',
        filter: 'id=eq.digital_ad_requests_store_v1'
      }, () => {
        loadOverviewData(true, true);
      })
      .subscribe();

    const handleCustomUpdate = () => loadOverviewData(true, true);
    window.addEventListener('digital_marketing_updated', handleCustomUpdate);
    window.addEventListener('notification_marketing_updated', handleCustomUpdate);
    window.addEventListener('digital_ad_requests_updated', handleCustomUpdate);
    window.addEventListener('ads_pricing_updated', handleCustomUpdate);

    processDueAutoApproveFreeNotificationRequests().then(ran => {
      if (ran && ran.length > 0) loadOverviewData(true, true);
    });
    const autoApproveInterval = setInterval(() => {
      processDueAutoApproveFreeNotificationRequests().then(ran => {
        if (ran && ran.length > 0) loadOverviewData(true, true);
      });
    }, 5000);

    return () => {
      clearInterval(autoApproveInterval);
      supabase.removeChannel(channel);
      supabase.removeChannel(notifChannel);
      supabase.removeChannel(reqChannel);
      window.removeEventListener('digital_marketing_updated', handleCustomUpdate);
      window.removeEventListener('notification_marketing_updated', handleCustomUpdate);
      window.removeEventListener('digital_ad_requests_updated', handleCustomUpdate);
      window.removeEventListener('ads_pricing_updated', handleCustomUpdate);
    };
  }, []);

  const openEditRequestModal = (req) => {
    setEditReqItem(req);
    setEditReqForm({
      campaignName: req.campaignName || '',
      preferredStartDate: req.preferredStartDate || getDateKeyInTimezone('Asia/Dhaka'),
      durationDays: req.durationDays || 7,
      dailyBudget: req.dailyBudget || 500,
      adminNotes: req.adminNotes || '',
      askConsent: true
    });
  };

  const handleSaveEditRequest = async () => {
    if (!editReqItem) return;
    setReqActionBusy(true);
    try {
      await updateAdRequestByAdmin(editReqItem.id, {
        campaignName: editReqForm.campaignName,
        preferredStartDate: editReqForm.preferredStartDate,
        durationDays: editReqForm.durationDays,
        dailyBudget: editReqForm.dailyBudget,
        adminNotes: editReqForm.adminNotes,
        requestOwnerConfirmation: editReqForm.askConsent
      });
      setEditReqItem(null);
      await loadOverviewData(true, true);
      onShowToast && onShowToast(editReqForm.askConsent ? 'Updated terms sent to restaurant for consent.' : 'Request details updated.');
    } finally {
      setReqActionBusy(false);
    }
  };

  const openApproveRequestModal = (req) => {
    setApproveReqItem(req);
    const isNotifFree = req.channel === 'notification' && (req.audienceType === 'native' || (!req.audienceType && req.audienceTarget !== 'all' && Number(req.estimatedBudget || 0) === 0));
    const isMultiSessNotif = req.channel === 'notification' && !isNotifFree && Number(req.sendingSessions || req.selectedSlots?.length || 1) > 1;
    setApproveForm({
      dailyLimit: '1000',
      launchMode: (req.channel === 'notification' && (isMultiSessNotif || (req.preferredStartDate && req.preferredStartDate > getDateKeyInTimezone('Asia/Dhaka'))))
        ? 'start_date'
        : 'immediate',
      audienceTarget: req.audienceTarget || 'native',
      campaignFee: isNotifFree ? '0' : String(req.estimatedBudget ?? 0),
      paymentVerified: req.channel === 'more_offers' ? true : (isNotifFree ? false : req.paymentStatus === 'verified_paid'),
      paymentMethod: 'bKash',
      transactionRef: '',
      adminNotes: ''
    });
  };

  const handleConfirmApproveRequest = async () => {
    if (!approveReqItem) return;
    setReqActionBusy(true);
    try {
      const isNotifFree = approveReqItem.channel === 'notification' && (approveReqItem.audienceType === 'native' || (!approveReqItem.audienceType && approveReqItem.audienceTarget !== 'all' && Number(approveReqItem.estimatedBudget || 0) === 0));
      const feeNum = isNotifFree ? 0 : Number(approveForm.campaignFee || 0);
      const todayKey = getDateKeyInTimezone('Asia/Dhaka');
      const sDate = approveForm.launchMode === 'immediate' ? todayKey : (approveReqItem.preferredStartDate || todayKey);
      const res = await approveAdRequest({
        requestId: approveReqItem.id,
        dailyImpressionLimit: Number(approveForm.dailyLimit || 1000),
        startDate: sDate,
        endDate: undefined,
        deliveryType: approveForm.launchMode === 'immediate' ? 'now' : 'schedule',
        scheduledDate: sDate,
        scheduledTime: approveReqItem.preferredSendTime || '18:00',
        audienceTarget: approveForm.audienceTarget,
        campaignFee: feeNum,
        paymentStatus: isNotifFree || feeNum <= 0 ? 'free' : (approveForm.paymentVerified ? 'verified_paid' : 'unpaid'),
        paymentMethod: approveForm.paymentMethod,
        transactionRef: approveForm.transactionRef,
        adminNotes: approveForm.adminNotes
      });
      setApproveReqItem(null);
      await loadOverviewData(true, true);
      if (res?.duplicatePrevented) {
        onShowToast && onShowToast(`Request already approved as campaign ${res.campaignId}.`);
      } else if (res?.awaitingPayment) {
        onShowToast && onShowToast('Request marked Awaiting Payment until payment is verified.');
      } else {
        onShowToast && onShowToast(`Campaign ${res.campaignId} approved and launched!`);
      }
    } catch (err) {
      onShowToast && onShowToast(err?.message || 'Approval failed.', 'error');
    } finally {
      setReqActionBusy(false);
    }
  };

  const handleConfirmRejectRequest = async () => {
    if (!rejectReqItem) return;
    setReqActionBusy(true);
    try {
      await rejectAdRequest(rejectReqItem.id, rejectReasonText || 'Declined by Super Admin');
      setRejectReqItem(null);
      setRejectReasonText('');
      await loadOverviewData(true, true);
      onShowToast && onShowToast('Ad request rejected.');
    } finally {
      setReqActionBusy(false);
    }
  };

  // Keep selected restaurant initialized cleanly
  useEffect(() => {
    if (!selectedRestoId && activeRestaurants.length > 0) {
      const first = activeRestaurants[0];
      setSelectedRestoId(first.id);
      setCampaignName(`${first.name} - More Offers`);
    }
  }, [activeRestaurants, selectedRestoId]);

  const selectedRestaurant = useMemo(
    () => activeRestaurants.find(r => String(r.id) === String(selectedRestoId)) || activeRestaurants[0] || null,
    [activeRestaurants, selectedRestoId]
  );

  // Load ONLY the selected restaurant's published & active Featured Specials sliders
  useEffect(() => {
    if (!selectedRestaurant?.id) {
      setAvailableSliders([]);
      return;
    }
    let mounted = true;
    setLoadingSliders(true);
    getRestaurantFeaturedSliders(selectedRestaurant.id)
      .then(sliders => {
        if (!mounted) return;
        setAvailableSliders(sliders || []);
        if (!editingCampaignId) {
          // Default: clear previous restaurant's selections or auto-select active ones cleanly
          setSelectedOfferIds(prev => {
            const validSet = new Set((sliders || []).map(s => String(s.id)));
            const kept = prev.filter(id => validSet.has(String(id)));
            return kept;
          });
        }
      })
      .finally(() => {
        if (mounted) setLoadingSliders(false);
      });
    return () => {
      mounted = false;
    };
  }, [selectedRestaurant?.id]);

  const activePricingPackages = useMemo(
    () => (pricingSettings?.packages || []).filter(p => p.active !== false),
    [pricingSettings]
  );

  const selectedPackageObj = useMemo(
    () => (pricingMode === 'package' ? activePricingPackages.find(p => p.id === selectedPackageId) || null : null),
    [pricingMode, activePricingPackages, selectedPackageId]
  );

  const moreOffersCpmRate = Number(pricingSettings?.rates?.moreOffersCpm || 100);
  const customCalc = useMemo(
    () => computeCustomBudgetMetrics({
      dailyBudget: customDailyBudget,
      durationDays: customDurationDays,
      cpmRate: moreOffersCpmRate
    }),
    [customDailyBudget, customDurationDays, moreOffersCpmRate]
  );

  const handleSelectPackageOption = (pkg) => {
    setPricingMode('package');
    setSelectedPackageId(pkg.id);
    const days = Math.max(1, Number(pkg.durationDays || 7));
    const perDay = Math.max(1, Math.ceil(Number(pkg.impressionsLimit || 1000) / days));
    setDailyLimit(String(perDay));
    setEndDate(addDaysToDateKey(startDate, days - 1));
    setCampaignFee(String(pkg.price || 0));
  };

  const handleSelectCustomBudget = (nextDaily = customDailyBudget, nextDays = customDurationDays) => {
    setPricingMode('custom');
    setSelectedPackageId('');
    setCustomDailyBudget(nextDaily);
    setCustomDurationDays(nextDays);
    const calc = computeCustomBudgetMetrics({
      dailyBudget: nextDaily,
      durationDays: nextDays,
      cpmRate: moreOffersCpmRate
    });
    setEndDate(addDaysToDateKey(startDate, calc.durationDays - 1));
    setDailyLimit(String(Math.max(0, calc.dailyImpressions)));
    setCampaignFee(String(calc.totalFee));
  };

  const handleOpenCreateNew = () => {
    const first = activeRestaurants[0] || null;
    setEditingCampaignId(null);
    if (first) {
      setSelectedRestoId(first.id);
      setCampaignName(`${first.name} - More Offers`);
    }
    setIsNameEditedManually(false);
    setSelectedOfferIds([]);
    const today = getDateKeyInTimezone(campaignTimezone);
    setStartDate(today);
    const defaultPkg = activePricingPackages[1] || activePricingPackages[0] || null;
    if (defaultPkg) {
      setPricingMode('package');
      setSelectedPackageId(defaultPkg.id);
      setCustomDailyBudget('');
      setCustomDurationDays(defaultPkg.durationDays);
      setEndDate(addDaysToDateKey(today, Math.max(1, defaultPkg.durationDays) - 1));
      setDailyLimit(String(Math.max(1, Math.ceil(defaultPkg.impressionsLimit / Math.max(1, defaultPkg.durationDays)))));
      setCampaignFee(String(defaultPkg.price));
    } else {
      setPricingMode('custom');
      setSelectedPackageId('');
      setCustomDailyBudget('');
      setCustomDurationDays(3);
      setEndDate(addDaysToDateKey(today, 2));
      setDailyLimit('0');
      setCampaignFee('0');
    }
    setPaymentStatus('unpaid');
    setPaymentMethod('bKash');
    setTransactionRef('');
    setPaymentNotes('');
    setSubView('create');
  };

  const handleRestaurantChange = (nextId) => {
    const resto = activeRestaurants.find(r => String(r.id) === String(nextId));
    setSelectedRestoId(nextId);
    setSelectedOfferIds([]);
    if (!isNameEditedManually && resto) {
      setCampaignName(`${resto.name} - More Offers`);
    }
  };

  const toggleOfferSelection = (sliderId) => {
    const idStr = String(sliderId);
    setSelectedOfferIds(prev =>
      prev.includes(idStr) ? prev.filter(x => x !== idStr) : [...prev, idStr]
    );
  };

  const selectedOffersObjects = useMemo(
    () => availableSliders.filter(s => selectedOfferIds.includes(String(s.id))),
    [availableSliders, selectedOfferIds]
  );

  const campaignDays = useMemo(
    () => getCampaignDaysCount(startDate, endDate),
    [startDate, endDate]
  );

  const numericLimit = Number(dailyLimit);
  const numericFee = Number(campaignFee);
  const maxImpressions = useMemo(
    () => (campaignDays > 0 && Number.isInteger(numericLimit) && numericLimit > 0 ? campaignDays * numericLimit : 0),
    [campaignDays, numericLimit]
  );

  const isFormValid = Boolean(
    selectedRestaurant &&
    campaignName.trim() &&
    selectedOffersObjects.length > 0 &&
    Number.isInteger(numericLimit) &&
    numericLimit > 0 &&
    campaignDays > 0 &&
    Number.isFinite(numericFee) &&
    numericFee > 0
  );

  const handleSaveCampaign = async (mode = 'launch') => {
    if (!isFormValid) {
      if (onShowToast) onShowToast('Please select a restaurant, at least 1 featured special, valid dates, limit, and fee.', 'warning');
      return;
    }
    if (mode === 'launch' && paymentStatus !== 'verified_paid') {
      if (onShowToast) onShowToast('Please review & verify ad payment before running this campaign.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createOrUpdateMarketingCampaign({
        existingId: editingCampaignId,
        campaignType: 'more_offers',
        restaurantId: selectedRestaurant.id,
        restaurantName: selectedRestaurant.name,
        restaurantSlug: selectedRestaurant.slug,
        restaurantLogo: selectedRestaurant.logo,
        currency: selectedRestaurant.currency || '৳',
        campaignName,
        selectedOfferIds: selectedOffersObjects.map(o => String(o.id)),
        selectedOfferSnapshots: selectedOffersObjects.map(o => ({
          id: o.id,
          title: o.title,
          price: o.price,
          oldPrice: o.oldPrice
        })),
        dailyImpressionLimit: numericLimit,
        startDate,
        endDate,
        timezone: campaignTimezone,
        campaignFee: numericFee,
        paymentStatus,
        paymentMethod,
        transactionRef,
        paymentNotes,
        actionType: mode
      });

      await loadOverviewData(true);
      setIsReviewLaunchOpen(false);
      setEditingCampaignId(null);
      setSubView('manage');
      if (onShowToast) {
        onShowToast(
          mode === 'draft'
            ? `Saved campaign "${saved?.campaignName || campaignName}" as Draft.`
            : `Campaign "${saved?.campaignName || campaignName}" is now ${saved?.status}!`,
          'success'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCampaignRowAction = async (camp, action) => {
    if (action === 'Edit') {
      setEditingCampaignId(camp.id);
      setSelectedRestoId(camp.restaurantId);
      setCampaignName(camp.campaignName);
      setIsNameEditedManually(true);
      setSelectedOfferIds((camp.offerIds || []).map(String));
      setDailyLimit(String(camp.dailyImpressionLimit || 1000));
      setStartDate(camp.startDate);
      setEndDate(camp.endDate);
      setCampaignTimezone(camp.timezone || 'Asia/Dhaka');
      setCampaignFee(String(camp.campaignFee || 1000));
      setPaymentStatus(camp.paymentStatus || 'unpaid');
      setPaymentMethod(camp.paymentMethod || 'bKash');
      setTransactionRef(camp.transactionRef || '');
      setSubView('create');
      return;
    }

    const updated = await updateCampaignStatus(camp.id, action);
    await loadOverviewData(true);
    if (detailsCampaign?.id === camp.id && updated) {
      setDetailsCampaign(prev => prev ? { ...prev, ...updated, effectiveStatus: action === 'Pause' ? 'Paused' : action === 'Cancel' ? 'Cancelled' : prev.effectiveStatus } : null);
    }
    if (onShowToast) {
      onShowToast(`Campaign ${camp.id} updated (${action}). Historical stats preserved.`, 'success');
    }
  };

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (overview.campaigns || []).filter(c => {
      if (statusFilter !== 'All Status' && c.effectiveStatus !== statusFilter) return false;
      if (restaurantFilter !== 'All Restaurants' && String(c.restaurantId) !== String(restaurantFilter)) return false;
      if (q) {
        const hay = `${c.id} ${c.campaignName} ${c.restaurantName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.campaigns, searchQuery, statusFilter, restaurantFilter]);

  const activeDetailsCampaign = useMemo(
    () => (detailsCampaign ? (overview.campaigns.find(c => c.id === detailsCampaign.id) || detailsCampaign) : null),
    [detailsCampaign, overview.campaigns]
  );

  const detailsAnalytics = useMemo(
    () => (activeDetailsCampaign ? getCampaignAnalytics(overview.store, activeDetailsCampaign) : null),
    [activeDetailsCampaign, overview.store]
  );

  const currency = selectedRestaurant?.currency || '৳';

  return (
    <div className="space-y-5">
      {subView === 'notifications' && (
        <NotificationMarketingView
          restaurants={restaurants}
          initialTab={notifInitialTab}
          initialDetailsId={notifInitialDetailsId}
          onBackToDigitalMarketing={() => {
            setSubView('overview');
            loadOverviewData(true, true);
          }}
          onShowToast={onShowToast}
        />
      )}

      {/* =================================================================== */}
      {/* VIEW 1: DIGITAL MARKETING OVERVIEW (Control Center)                 */}
      {/* =================================================================== */}
      {subView === 'overview' && (
        <>
          {/* Hero Promotion Control Center Banner */}
          <div className="p-5 sm:p-6 rounded-[12px] bg-[#fff5eb] border border-[#f6d9c2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-[10px] bg-[#ffe4ce] text-[#ed6900] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  Restaurant Promotion Control Center
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Create, schedule and track paid restaurant campaigns across PhoneMenu.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateNew}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create Campaign</span>
            </button>
          </div>

          {/* 10 Live KPI Cards (All Channels Overview, strictly keeping Notification Sent separate from Impressions) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
            {[
              {
                label: 'Active Campaigns',
                value: overview.kpis.activeCampaigns + (notifOverview.kpis.activeCampaigns || 0),
                sub: 'All channels · currently active',
                Icon: Megaphone,
                iconBg: 'bg-emerald-50 text-emerald-600'
              },
              {
                label: 'Scheduled Campaigns',
                value: overview.kpis.scheduledCampaigns + (notifOverview.kpis.scheduledSends || 0),
                sub: 'Upcoming start dates',
                Icon: CalendarDays,
                iconBg: 'bg-sky-50 text-sky-600'
              },
              {
                label: 'More Offers Campaigns',
                value: overview.kpis.moreOffersCampaigns,
                sub: 'Phase 01 records',
                Icon: Tag,
                iconBg: 'bg-orange-50 text-orange-600'
              },
              {
                label: 'Notification Campaigns',
                value: notifOverview.kpis.totalNotificationCampaigns || 0,
                sub: 'Phase 02 records',
                Icon: Bell,
                iconBg: 'bg-violet-50 text-violet-600'
              },
              {
                label: 'Total Ad Revenue',
                value: `৳${Number((overview.kpis.totalAdRevenue || 0) + (notifOverview.kpis.totalAdRevenue || 0)).toLocaleString('en-US')}`,
                sub: notifOverview.kpis.earnedAdRevenue > 0
                  ? `Collected · Earned notif: ৳${Number(notifOverview.kpis.earnedAdRevenue).toLocaleString('en-US')}`
                  : 'Verified ad payments (All channels)',
                Icon: Coins,
                iconBg: 'bg-emerald-50 text-emerald-600'
              },
              {
                label: "Today's Impressions",
                value: overview.kpis.todayImpressions.toLocaleString('en-US'),
                sub: 'More Offers only',
                Icon: Eye,
                iconBg: 'bg-orange-50 text-orange-600'
              },
              {
                label: "Today's Ad Clicks",
                value: overview.kpis.todayClicks.toLocaleString('en-US'),
                sub: 'More Offers clicks today',
                Icon: MousePointerClick,
                iconBg: 'bg-violet-50 text-violet-600'
              },
              {
                label: 'Notifications Sent Today',
                value: (notifOverview.kpis.notificationsSentToday || 0).toLocaleString('en-US'),
                sub: 'Notification Marketing only',
                Icon: Send,
                iconBg: 'bg-sky-50 text-sky-600'
              },
              {
                label: 'Notification Clicks Today',
                value: (notifOverview.kpis.todayClicks || 0).toLocaleString('en-US'),
                sub: 'Unique push clicks today',
                Icon: MousePointerClick,
                iconBg: 'bg-violet-50 text-violet-600'
              },
              {
                label: 'Restaurants Promoting',
                value: overview.kpis.restaurantsPromoting + (notifOverview.kpis.restaurantsUsingNotifications || 0),
                sub: 'Across marketing channels',
                Icon: Store,
                iconBg: 'bg-orange-50 text-orange-600'
              }
            ].map(({ label, value, sub, Icon, iconBg }) => (
              <div
                key={label}
                className="group bg-white border border-slate-200 hover:border-orange-300 rounded-[10px] p-4 flex items-start gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
              >
                <div className={`w-10 h-10 rounded-[9px] flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-3 ${iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-500">{label}</div>
                  <div className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5 tabular-nums">
                    {value}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Marketing Channels Panel */}
          <div className="bg-white border border-slate-200 rounded-[10px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">Marketing Channels</h3>
            </div>
            <div className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-3.5">
              {/* Phase 01: More Offers Marketing (Active) */}
              <div className="rounded-[9px] border border-[#f5bc89] bg-[#fffaf5] p-4 flex flex-col justify-between min-h-[160px]">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-[9px] bg-[#ffead9] text-[#ec6900] flex items-center justify-center shrink-0">
                    <Tag className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900">More Offers Marketing</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Promote published featured specials in other restaurants&apos; More Offers modal.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-4 mt-auto">
                  <span className="text-[11px] font-bold text-emerald-700">Available · Phase 01</span>
                  <button
                    type="button"
                    onClick={() => setSubView('manage')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span>Manage Ads</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Phase 02: Notification Marketing (Active) */}
              <div className="rounded-[9px] border border-[#f5bc89] bg-[#fffaf5] p-4 flex flex-col justify-between min-h-[160px]">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-[9px] bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900">Notification Marketing</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Send promotional notifications to eligible followers of a selected restaurant.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-4 mt-auto">
                  <span className="text-[11px] font-bold text-emerald-700">Available · Phase 02</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifInitialTab('create');
                      setNotifInitialDetailsId(null);
                      setSubView('notifications');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span>Manage Notifications</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Phase 03: Banner Ads Marketing (Coming Soon) */}
              <div className="rounded-[9px] border border-slate-200 bg-white p-4 flex flex-col justify-between min-h-[160px]">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-[9px] bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900">Banner Ads Marketing</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Display sponsored promotional banners on other restaurants&apos; digital menus.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-4 mt-auto">
                  <span className="text-[11px] font-semibold text-slate-400">Phase 03</span>
                  <button
                    type="button"
                    onClick={() => onShowToast && onShowToast('Banner Ads Marketing (Phase 03) is planned after Notification Marketing.', 'info')}
                    className="px-3 py-1.5 rounded-[6px] bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer hover:bg-slate-200 transition-colors"
                  >
                    Coming Soon
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Campaigns Table with Campaign Type Switch Button (PDF Step 10) */}
          <div className="bg-white border border-slate-200 rounded-[10px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Recent Campaigns</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {recentChannelTab === 'more_offers'
                    ? 'More Offers Marketing · Current campaign delivery'
                    : recentChannelTab === 'notification'
                      ? 'Notification Marketing · Promotional push campaigns'
                      : recentChannelTab === 'ads_request'
                        ? 'Ads Request · Review, edit, approve or reject restaurant requests'
                        : 'Banner Ads Marketing · Phase 03 (Coming Soon)'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Campaign Type Switch Button */}
                <div className="inline-flex flex-wrap p-1 rounded-[8px] bg-slate-100 border border-slate-200 gap-1">
                  {[
                    { id: 'more_offers', label: 'More Offers Marketing' },
                    { id: 'notification', label: 'Notification Marketing' },
                    { id: 'banner_ads', label: 'Banner Ads (Phase 03)' },
                    { id: 'ads_request', label: 'Ads Request', count: pendingAdRequestsCount }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRecentChannelTab(tab.id)}
                      className={`px-3 py-1.5 rounded-[6px] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${recentChannelTab === tab.id
                          ? tab.id === 'ads_request'
                            ? 'bg-[#f76b00] text-white shadow-2xs'
                            : 'bg-white text-[#e66000] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      <span>{tab.label}</span>
                      {tab.id === 'ads_request' && tab.count > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${recentChannelTab === 'ads_request' ? 'bg-white text-[#e66000]' : 'bg-[#f76b00] text-white'
                          }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (recentChannelTab === 'notification') {
                      setNotifInitialTab('manage');
                      setNotifInitialDetailsId(null);
                      setSubView('notifications');
                    } else {
                      setSubView('manage');
                    }
                  }}
                  className="text-xs font-bold text-[#e66000] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All Campaigns</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {recentChannelTab === 'more_offers' && (
              <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Restaurant / Campaign</th>
                      <th className="px-4 py-3">Selected Offers</th>
                      <th className="px-4 py-3">Today&apos;s Impressions</th>
                      <th className="px-4 py-3">Today&apos;s Clicks</th>
                      <th className="px-4 py-3">Campaign Period</th>
                      <th className="px-4 py-3">Campaign Fee</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                    {loadingOverview ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                          Loading live campaigns...
                        </td>
                      </tr>
                    ) : overview.campaigns.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                          No More Offers campaigns created yet. Click <strong>+ Create Campaign</strong> to launch your first ad.
                        </td>
                      </tr>
                    ) : (
                      (() => {
                        const totalPages = Math.max(1, Math.ceil(overview.campaigns.length / 10));
                        const safePage = Math.min(recentMoreOffersPage, totalPages);
                        return overview.campaigns.slice((safePage - 1) * 10, safePage * 10);
                      })().map(c => {
                        const pct = Math.min(100, (c.todayImpressions / Math.max(1, c.dailyImpressionLimit)) * 100);
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-900">{c.restaurantName}</div>
                              <div className="text-[11px] text-slate-500">{c.campaignName}</div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-700">
                              {(c.offerIds || []).length}
                            </td>
                            <td className="px-4 py-3 min-w-[140px]">
                              <div className="font-bold text-slate-800 tabular-nums">
                                {c.todayImpressions.toLocaleString('en-US')} / {Number(c.dailyImpressionLimit || 0).toLocaleString('en-US')}
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200 mt-1.5 overflow-hidden max-w-[120px]">
                                <div className="h-full bg-[#f76b00] rounded-full transition-all" style={{ width: `${pct}%` }} />
                              </div>
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-800 tabular-nums">
                              {c.todayClicks.toLocaleString('en-US')}
                            </td>
                            <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                              {formatPeriodLabel(c.startDate, c.endDate)}
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              {c.restaurantCurrency}{Number(c.campaignFee || 0).toLocaleString('en-US')}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={`inline-block px-2.5 py-0.5 rounded-[5px] border text-[11px] font-bold ${STATUS_BADGE_MAP[c.effectiveStatus] || STATUS_BADGE_MAP.Draft}`}>
                                {c.effectiveStatus}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailsCampaign(c)}
                                  className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                                >
                                  View Details
                                </button>
                                {c.effectiveStatus === 'Running' && (
                                  <button
                                    type="button"
                                    onClick={() => handleCampaignRowAction(c, 'Pause')}
                                    className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                                  >
                                    Pause
                                  </button>
                                )}
                                {c.effectiveStatus === 'Paused' && (
                                  <button
                                    type="button"
                                    onClick={() => handleCampaignRowAction(c, 'Resume')}
                                    className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-emerald-400 text-emerald-700 text-[11px] font-semibold cursor-pointer bg-white"
                                  >
                                    Resume
                                  </button>
                                )}
                                {(c.effectiveStatus === 'Scheduled' || c.effectiveStatus === 'Draft') && (
                                  <button
                                    type="button"
                                    onClick={() => handleCampaignRowAction(c, 'Edit')}
                                    className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                                  >
                                    Edit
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
                currentPage={recentMoreOffersPage}
                totalItems={overview.campaigns.length}
                pageSize={10}
                onPageChange={setRecentMoreOffersPage}
                itemLabel="campaigns"
              />
            </>
            )}

            {recentChannelTab === 'notification' && (
              <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Restaurant / Campaign</th>
                      <th className="px-4 py-3">Selected Offer</th>
                      <th className="px-4 py-3">Sent / Target</th>
                      <th className="px-4 py-3">Clicks</th>
                      <th className="px-4 py-3">Offer Views</th>
                      <th className="px-4 py-3">Campaign Fee</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                    {(notifOverview.campaigns || []).length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                          No Notification Marketing campaigns yet. Open <strong>Manage Notifications →</strong> to create one.
                        </td>
                      </tr>
                    ) : (
                      (() => {
                        const list = notifOverview.campaigns || [];
                        const totalPages = Math.max(1, Math.ceil(list.length / 10));
                        const safePage = Math.min(recentNotifPage, totalPages);
                        return list.slice((safePage - 1) * 10, safePage * 10);
                      })().map(nc => (
                        <tr
                          key={nc.id}
                          className={
                            nc.status === 'Scheduled'
                              ? 'bg-sky-50/90 hover:bg-sky-100/80 border-l-4 border-l-sky-500 transition-colors'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{nc.restaurantName}</div>
                            <div className="text-[11px] text-slate-500">{nc.id} · {nc.campaignName}</div>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-700">
                            {nc.offerSnapshot?.title || 'Offer'}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800 tabular-nums">
                            {(nc.metrics?.sent || 0).toLocaleString('en-US')} / {(nc.metrics?.targetRecipients || 0).toLocaleString('en-US')}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800 tabular-nums">
                            {(nc.metrics?.clicks || 0).toLocaleString('en-US')}
                          </td>
                          <td className="px-4 py-3 font-bold text-violet-700 tabular-nums">
                            {(nc.metrics?.offerViews || 0).toLocaleString('en-US')}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {nc.restaurantCurrency}{Number(nc.campaignFee || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="inline-block px-2.5 py-0.5 rounded-[5px] border text-[11px] font-bold bg-violet-50 text-violet-700 border-violet-200">
                              {nc.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setNotifInitialTab('performance');
                                setNotifInitialDetailsId(nc.id);
                                setSubView('notifications');
                              }}
                              className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                currentPage={recentNotifPage}
                totalItems={(notifOverview.campaigns || []).length}
                pageSize={10}
                onPageChange={setRecentNotifPage}
                itemLabel="notification campaigns"
              />
            </>
            )}

            {recentChannelTab === 'banner_ads' && (
              <div className="p-10 text-center text-xs sm:text-sm text-slate-500">
                <strong>Banner Ads Marketing (Phase 03)</strong> is planned after Notification Marketing testing is completed.
              </div>
            )}

            {recentChannelTab === 'ads_request' && (
              <div>
                {/* Search & Filters */}
                <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={reqSearchQuery}
                      onChange={e => setReqSearchQuery(e.target.value)}
                      placeholder="Search request ID, restaurant or campaign..."
                      className="w-full pl-9 pr-3 py-2 rounded-[7px] border border-slate-200 bg-white text-xs text-slate-800"
                    />
                  </div>
                  <select
                    value={reqRestoFilter}
                    onChange={e => setReqRestoFilter(e.target.value)}
                    className="px-3 py-2 rounded-[7px] border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                  >
                    <option value="All Restaurants">All Restaurants</option>
                    {activeRestaurants.map(r => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                  <select
                    value={reqChannelFilter}
                    onChange={e => setReqChannelFilter(e.target.value)}
                    className="px-3 py-2 rounded-[7px] border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                  >
                    <option value="All Channels">All Channels</option>
                    <option value="more_offers">More Offers</option>
                    <option value="notification">Notification</option>
                  </select>
                  <select
                    value={reqStatusFilter}
                    onChange={e => setReqStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-[7px] border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                  >
                    <option value="All Status">All Status</option>
                    {['Pending Approval', 'Changes Requested', 'Awaiting Payment', 'Approved', 'Rejected', 'Cancelled', 'Draft'].map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                {/* Ads Request Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Request ID</th>
                        <th className="px-4 py-3">Restaurant / Campaign</th>
                        <th className="px-4 py-3">Channel</th>
                        <th className="px-4 py-3">Audience / Package</th>
                        <th className="px-4 py-3">Sessions / Period</th>
                        <th className="px-4 py-3">Maximum Budget</th>
                        <th className="px-4 py-3">Submitted Date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                      {filteredAdRequests.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                            No restaurant ad requests match your filters yet.
                          </td>
                        </tr>
                      ) : (
                        (() => {
                          const totalPages = Math.max(1, Math.ceil(filteredAdRequests.length / 10));
                          const safePage = Math.min(recentAdsReqPage, totalPages);
                          return filteredAdRequests.slice((safePage - 1) * 10, safePage * 10);
                        })().map(req => {
                          const canReview = req.status !== 'Approved' && req.status !== 'Rejected' && req.status !== 'Cancelled' && req.status !== 'Draft';
                          const isNotif = req.channel === 'notification';
                          const isNotifFree = isNotif && (req.audienceType === 'native' || (!req.audienceType && req.audienceTarget !== 'all' && Number(req.estimatedBudget || 0) === 0));
                          return (
                            <tr key={req.id} className={req.status === 'Pending Approval' ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50/70'}>
                              <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">{req.id}</td>
                              <td className="px-4 py-3">
                                <div className="font-bold text-slate-900">{req.restaurantName}</div>
                                <div className="text-[11px] text-slate-500 truncate max-w-[200px]">{req.campaignName}</div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-700">
                                {isNotif ? 'Notification Ad' : 'More Offers'}
                              </td>
                              <td className="px-4 py-3 text-slate-700">
                                {isNotif ? (
                                  <div>
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isNotifFree ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'}`}>
                                      {isNotifFree ? 'Native' : 'Platform-wide'}
                                    </span>
                                    <span className="ml-1.5 text-xs font-semibold">
                                      {isNotifFree ? 'Free' : (req.packageName || 'Package')}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="truncate max-w-[180px] inline-block">
                                    {(req.selectedOffers || []).map(o => o.title).join(', ') || '—'}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                {isNotif ? (
                                  <div>
                                    <div className="font-semibold text-slate-800">{req.sendingSessions || 1} {Number(req.sendingSessions || 1) === 1 ? 'session' : 'sessions'}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {!isNotifFree && req.scheduledWeekStart
                                        ? formatWeekRangeLabel(req.scheduledWeekStart)
                                        : formatShortPeriod(req.preferredStartDate, req.preferredEndDate)}
                                    </div>
                                  </div>
                                ) : (
                                  formatShortPeriod(req.preferredStartDate, req.preferredEndDate)
                                )}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                {isNotifFree ? (
                                  <span className="text-emerald-700">৳0</span>
                                ) : (
                                  `${req.currency}${Number(req.estimatedBudget || 0).toLocaleString('en-US')}`
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                                {req.submittedAt ? new Date(req.submittedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Draft'}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-0.5 rounded-[5px] border text-[11px] font-bold ${req.status === 'Approved'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : req.status === 'Rejected'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : req.status === 'Changes Requested'
                                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}>
                                  {req.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setViewReqItem(req)}
                                    className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                                  >
                                    View Details
                                  </button>
                                  {canReview && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openEditRequestModal(req)}
                                        className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-sky-400 text-slate-700 text-[11px] font-semibold cursor-pointer bg-white"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => { setRejectReqItem(req); setRejectReasonText(''); }}
                                        className="px-2.5 py-1 rounded-[5px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                                      >
                                        Reject
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openApproveRequestModal(req)}
                                        className="px-2.5 py-1 rounded-[5px] bg-[#16a34a] hover:bg-[#15803d] text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                    </>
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
                  currentPage={recentAdsReqPage}
                  totalItems={filteredAdRequests.length}
                  pageSize={10}
                  onPageChange={setRecentAdsReqPage}
                  itemLabel="ad requests"
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* =================================================================== */}
      {/* VIEW 2 & 3 HEADER: MORE OFFERS MARKETING SUBPAGE                    */}
      {/* =================================================================== */}
      {(subView === 'manage' || subView === 'create') && (
        <div className="space-y-4">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('overview')}
              className="text-[#e66000] font-bold hover:underline cursor-pointer"
            >
              Digital Marketing
            </button>
            <span>/</span>
            <span className="font-bold text-slate-800">More Offers Marketing</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                More Offers Marketing
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Promote existing featured specials on other restaurants&apos; digital menus.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubView('overview')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] border border-slate-200 hover:border-orange-400 bg-white text-slate-800 text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Marketing Overview</span>
            </button>
          </div>

          {/* Subpage Tabs */}
          <div className="flex items-center gap-6 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setSubView('create')}
              className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${subView === 'create'
                  ? 'border-[#ff7200] text-[#e75e00]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
            >
              Create Campaign
            </button>
            <button
              type="button"
              onClick={() => setSubView('manage')}
              className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${subView === 'manage'
                  ? 'border-[#ff7200] text-[#e75e00]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
            >
              Manage Campaigns ({overview.campaigns.length})
            </button>
          </div>

          {/* =============================================================== */}
          {/* TAB 1: CREATE MORE OFFERS CAMPAIGN                              */}
          {/* =============================================================== */}
          {subView === 'create' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left Form Column */}
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-[10px] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
                  <Megaphone className="w-5 h-5 text-[#f76b00] shrink-0" />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingCampaignId ? `Edit Campaign (${editingCampaignId})` : 'Create More Offers Campaign'}
                    </h3>
                    <p className="text-xs text-slate-500">Choose restaurant, offers, delivery settings and verified payment.</p>
                  </div>
                </div>

                {/* Step 1: Select Restaurant */}
                <div className="p-5 border-b border-slate-100 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span className="w-6 h-6 rounded-[6px] bg-[#fff0e2] text-[#e45e00] border border-[#ffddbf] flex items-center justify-center text-xs font-extrabold">1</span>
                    <span>Select Restaurant</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Restaurant <span className="text-[#e55a00]">*</span>
                      </label>
                      <select
                        value={selectedRestoId}
                        onChange={(e) => handleRestaurantChange(e.target.value)}
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-orange-500"
                      >
                        {activeRestaurants.map(r => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Campaign Name <span className="text-[#e55a00]">*</span>
                      </label>
                      <input
                        type="text"
                        value={campaignName}
                        onChange={(e) => {
                          setIsNameEditedManually(true);
                          setCampaignName(e.target.value);
                        }}
                        placeholder="e.g. Hungry Bite - More Offers"
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2: Select Featured Specials */}
                <div className="p-5 border-b border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="w-6 h-6 rounded-[6px] bg-[#fff0e2] text-[#e45e00] border border-[#ffddbf] flex items-center justify-center text-xs font-extrabold">2</span>
                      <span>Select Featured Specials</span>
                    </div>
                    <span className="text-xs font-bold text-[#bd4b00]">
                      {selectedOffersObjects.length} of {availableSliders.length} selected
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Published offers loaded live from {selectedRestaurant?.name || 'selected restaurant'}&apos;s Featured Specials Slider Management.
                  </p>

                  {loadingSliders ? (
                    <div className="py-6 text-center text-xs text-slate-500">Loading active featured sliders...</div>
                  ) : availableSliders.length === 0 ? (
                    <div className="p-4 rounded-[8px] bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                      This restaurant has no active published Featured Sliders yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {availableSliders.map(offer => {
                        const checked = selectedOfferIds.includes(String(offer.id));
                        return (
                          <label
                            key={offer.id}
                            className={`p-2.5 rounded-[8px] border flex items-center gap-3 cursor-pointer transition-all ${checked
                                ? 'border-[#fb8a32] bg-[#fffaf5] shadow-2xs'
                                : 'border-slate-200 hover:border-orange-300 bg-white'
                              }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOfferSelection(offer.id)}
                              className="w-4 h-4 accent-[#f76b00] shrink-0 self-start mt-1 cursor-pointer"
                            />
                            <div className="w-16 h-14 rounded-[6px] bg-[#140e09] overflow-hidden shrink-0 flex items-center justify-center">
                              {offer.image ? (
                                <img src={offer.image} alt={offer.title} className="w-full h-full object-contain p-1" />
                              ) : (
                                <Utensils className="w-5 h-5 text-amber-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                                {offer.title}
                              </div>
                              <div className="flex items-baseline gap-1.5 mt-1">
                                {offer.oldPrice && offer.oldPrice > offer.price && (
                                  <del className="text-[11px] text-slate-400 tabular-nums">
                                    {currency}{offer.oldPrice}
                                  </del>
                                )}
                                <span className="text-sm font-extrabold text-[#e96400] tabular-nums">
                                  {currency}{offer.price}
                                </span>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Step 3: Campaign Settings */}
                <div className="p-5 border-b border-slate-100 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <span className="w-6 h-6 rounded-[6px] bg-[#fff0e2] text-[#e45e00] border border-[#ffddbf] flex items-center justify-center text-xs font-extrabold">3</span>
                    <span>Campaign Settings</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Daily Impression Limit <span className="text-[#e55a00]">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={dailyLimit}
                        onChange={(e) => setDailyLimit(e.target.value)}
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Ad Placement</label>
                      <input
                        type="text"
                        readOnly
                        value="Other restaurants' More Offers"
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-200 bg-slate-50 text-sm text-slate-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Start Date <span className="text-[#e55a00]">*</span>
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        End Date <span className="text-[#e55a00]">*</span>
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-[6px] border border-slate-300 bg-white text-sm text-slate-800 focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-[7px] bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
                    <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      Daily limit is shared across all selected offers. Delivery pauses automatically at the daily limit and resumes after midnight in campaign timezone (<strong>{campaignTimezone}</strong>).
                    </span>
                  </div>
                </div>

                {/* Step 4: Campaign Fee & Payment (Packages + Custom Budget CPM Engine) */}
                <div className="p-5 border-b border-slate-100 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="w-6 h-6 rounded-[6px] bg-[#fff0e2] text-[#e45e00] border border-[#ffddbf] flex items-center justify-center text-xs font-extrabold">4</span>
                      <span>Campaign Fee &amp; Payment</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Choose a Package or Custom Budget
                    </span>
                  </div>

                  {/* Option 1: Active Packages Grid (Loaded live from Ads Pricing Settings) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {activePricingPackages.map(pkg => {
                      const isPicked = pricingMode === 'package' && selectedPackageId === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => handleSelectPackageOption(pkg)}
                          className={`relative p-3 rounded-[10px] border text-left transition-all cursor-pointer ${isPicked
                              ? 'border-[1.5px] border-[#f76b00] bg-[#fffaf5] shadow-2xs'
                              : 'border-slate-200 hover:border-orange-300 bg-white'
                            }`}
                        >
                          <div className="flex items-start gap-2 pr-5">
                            <Layers className="w-4 h-4 text-[#f76b00] shrink-0 mt-0.5" />
                            <div>
                              <div className="text-xs font-bold text-slate-900 leading-tight">{pkg.name}</div>
                              <div className="text-base font-black text-slate-900 tabular-nums mt-0.5">
                                ৳{Number(pkg.price || 0).toLocaleString('en-US')}
                              </div>
                            </div>
                          </div>
                          <span className={`absolute top-2.5 right-2.5 w-4 h-4 rounded-full border flex items-center justify-center ${isPicked ? 'border-[#f76b00] bg-[#f76b00]' : 'border-slate-300'
                            }`}>
                            {isPicked && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                            <div className="flex items-center gap-1.5">
                              <CalendarDays className="w-3 h-3 text-[#f76b00]" />
                              <span>{pkg.durationDays} days</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Eye className="w-3 h-3 text-[#f76b00]" />
                              <span>Up to {Number(pkg.impressionsLimit || 0).toLocaleString('en-US')} impressions</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Option 2: Custom Budget Card (CPM-driven live calculation) */}
                  <div
                    onClick={() => {
                      if (pricingMode !== 'custom') {
                        handleSelectCustomBudget(customDailyBudget || String(pricingSettings?.rates?.minDailyBudget || 100), customDurationDays);
                      }
                    }}
                    className={`rounded-[11px] border p-4 space-y-3 transition-all cursor-pointer ${pricingMode === 'custom'
                        ? 'border-[1.5px] border-[#f76b00] bg-[#fffaf5]'
                        : 'border-slate-200 hover:border-orange-300 bg-white'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-[8px] bg-[#fff0e2] flex items-center justify-center text-[#f76b00] shrink-0">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900">Custom Budget</div>
                          <div className="text-[11px] text-slate-500">Set the amount to spend each day and how long the campaign will run.</div>
                        </div>
                      </div>
                      <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${pricingMode === 'custom' ? 'border-[#f76b00] bg-[#f76b00]' : 'border-slate-300'
                        }`}>
                        {pricingMode === 'custom' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end" onClick={e => e.stopPropagation()}>
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Daily Budget (BDT) <span className="text-[#e55a00]">*</span>
                        </label>
                        <div className="flex items-center h-10 rounded-[7px] border border-slate-300 bg-white px-2.5 focus-within:border-orange-500">
                          <span className="text-xs font-bold text-slate-500 mr-1.5">৳</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={customDailyBudget}
                            onFocus={() => {
                              if (pricingMode !== 'custom') handleSelectCustomBudget(customDailyBudget, customDurationDays);
                            }}
                            onChange={(e) => handleSelectCustomBudget(e.target.value, customDurationDays)}
                            className="w-full text-sm font-bold text-slate-900 focus:outline-none tabular-nums"
                          />
                          <span className="text-[11px] text-slate-400 ml-1 shrink-0">/ day</span>
                        </div>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Campaign Duration <span className="text-[#e55a00]">*</span>
                        </label>
                        <select
                          value={customDurationDays}
                          onChange={(e) => handleSelectCustomBudget(customDailyBudget, Number(e.target.value))}
                          className="w-full h-10 px-2.5 rounded-[7px] border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-orange-500 cursor-pointer"
                        >
                          {[3, 5, 7, 10, 15, 30].map(d => (
                            <option key={d} value={d}>{d} days</option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 sm:pl-2 sm:border-l border-slate-200">
                        <div className="text-[11px] text-slate-500">Daily Impression Limit</div>
                        <div className="text-base font-black text-[#e65c00] tabular-nums mt-0.5">
                          {(pricingMode === 'custom' ? customCalc.dailyImpressions : numericLimit || 0).toLocaleString('en-US')}
                        </div>
                      </div>

                      <div className="sm:col-span-3 sm:pl-2 sm:border-l border-slate-200">
                        <div className="text-[11px] text-slate-500">Maximum Total Impressions</div>
                        <div className="text-base font-black text-[#e65c00] tabular-nums mt-0.5">
                          {(pricingMode === 'custom' ? customCalc.totalImpressions : maxImpressions).toLocaleString('en-US')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Rate: ৳{moreOffersCpmRate.toLocaleString('en-US')} per 1,000 valid impressions. Actual delivery depends on customer traffic.
                      </span>
                    </div>
                  </div>

                  {/* Ad Payment Status Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-700 shrink-0 sm:w-36">Ad Payment Status</span>
                    <div className={`flex-1 h-10 px-3 rounded-[7px] border flex items-center justify-between text-xs font-bold ${paymentStatus === 'verified_paid'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}>
                      <span>{paymentStatus === 'verified_paid' ? '✓ Verified Paid' : 'Unpaid / Not verified'}</span>
                      <span className="text-[11px] font-medium opacity-80">{paymentMethod}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPaymentModalOpen(true)}
                      className="h-10 px-3.5 rounded-[7px] border border-slate-200 hover:border-orange-400 bg-white text-slate-700 text-xs font-bold cursor-pointer shrink-0"
                    >
                      Review Payment
                    </button>
                  </div>

                  {/* Pricing Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 rounded-[9px] bg-[#fff7ef] border border-[#f4dcc7] py-3">
                    <div className="px-3.5 sm:border-r border-[#edd6c1]">
                      <div className="text-[11px] text-slate-500">Pricing Option</div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">
                        {pricingMode === 'package' && selectedPackageObj ? selectedPackageObj.name : 'Custom Budget'}
                      </div>
                    </div>
                    <div className="px-3.5 sm:border-r border-[#edd6c1]">
                      <div className="text-[11px] text-slate-500">Daily Budget</div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                        {pricingMode === 'package'
                          ? 'Package Rate'
                          : `৳${Number(customCalc.dailyBudget || 0).toLocaleString('en-US')}`}
                      </div>
                    </div>
                    <div className="px-3.5 sm:border-r border-[#edd6c1]">
                      <div className="text-[11px] text-slate-500">Campaign Days</div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                        {campaignDays} days
                      </div>
                    </div>
                    <div className="px-3.5 sm:border-r border-[#edd6c1]">
                      <div className="text-[11px] text-slate-500">Max. Impressions</div>
                      <div className="text-sm font-extrabold text-[#e76500] mt-0.5 tabular-nums">
                        {maxImpressions.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="px-3.5">
                      <div className="text-[11px] text-slate-500">Total Campaign Fee</div>
                      <div className="text-sm font-extrabold text-[#e76500] mt-0.5 tabular-nums">
                        ৳{Number(numericFee || 0).toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="px-5 py-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSubView('overview')}
                    className="px-4 py-2 rounded-[7px] border border-slate-200 hover:border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer mr-auto"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!isFormValid || submitting}
                    onClick={() => handleSaveCampaign('draft')}
                    className="px-4 py-2 rounded-[7px] border border-slate-200 hover:border-orange-400 bg-white text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={!isFormValid || paymentStatus !== 'verified_paid' || submitting}
                    onClick={() => setIsReviewLaunchOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Run Campaign</span>
                  </button>
                </div>
              </div>

              {/* Right Live Preview Column */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-[10px] overflow-hidden xl:sticky xl:top-4">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
                  <Eye className="w-5 h-5 text-[#f76b00] shrink-0" />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Live Preview — More Offers</h3>
                    <p className="text-xs text-slate-500">How selected offers appear to customers on other restaurants&apos; menus.</p>
                  </div>
                </div>

                <div className="p-5 bg-slate-50/70 space-y-4">
                  {/* Dark Luxury Customer Phone Mockup */}
                  <div className="max-w-[360px] mx-auto bg-[#0b0e15] text-white border border-slate-700 rounded-[20px] p-3.5 shadow-xl">
                    <div className="w-10 h-1 bg-slate-600 rounded-full mx-auto mb-3" />
                    <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
                      <ArrowLeft className="w-4 h-4 text-white" />
                      <span className="text-base font-extrabold">More Offers</span>
                    </div>

                    <div className="mt-3 rounded-[14px] bg-[#11141b] border border-white/15 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-white border border-amber-500/40 overflow-hidden shrink-0 flex items-center justify-center">
                            {selectedRestaurant?.logo ? (
                              <img src={selectedRestaurant.logo} alt={selectedRestaurant.name} className="w-full h-full object-contain" />
                            ) : (
                              <Utensils className="w-4 h-4 text-amber-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {selectedRestaurant?.name || 'Restaurant'}
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5 text-[#F59E0B]" />
                              <span className="text-[#F59E0B] font-semibold">Sponsored</span>
                              <span>· Special Offers</span>
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full border border-[#F59E0B]/70 text-[#F59E0B] text-[10px] font-bold shrink-0">
                          View Menu →
                        </span>
                      </div>

                      {selectedOffersObjects.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                          Select offers on the left to preview sponsored ad cards.
                        </div>
                      ) : (
                        selectedOffersObjects.map(off => (
                          <div
                            key={off.id}
                            className="rounded-[12px] bg-gradient-to-r from-[#19130c] to-[#120d08] border border-[#ac760b] p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 space-y-1.5">
                              <div className="text-xs font-extrabold text-white line-clamp-2">{off.title}</div>
                              <div className="flex items-baseline gap-1.5">
                                {off.oldPrice && off.oldPrice > off.price && (
                                  <del className="text-[11px] text-slate-400 tabular-nums">
                                    {currency}{off.oldPrice}
                                  </del>
                                )}
                                <span className="text-base font-black text-[#ffa500] tabular-nums">
                                  {currency}{off.price}
                                </span>
                              </div>
                              <span className="inline-block px-2.5 py-1 rounded-full bg-[#ffa500] text-black text-[10px] font-extrabold">
                                Explore Offer →
                              </span>
                            </div>
                            {off.image && (
                              <img
                                src={off.image}
                                alt={off.title}
                                className="w-20 h-16 object-contain shrink-0 drop-shadow-md"
                              />
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Summary List */}
                  <div className="max-w-[360px] mx-auto border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected restaurant</span>
                      <strong className="text-slate-900">{selectedRestaurant?.name || '—'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Daily impression limit</span>
                      <strong className="text-slate-900">{Number(dailyLimit || 0).toLocaleString('en-US')}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Campaign duration</span>
                      <strong className="text-slate-900">{campaignDays} days</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Campaign fee</span>
                      <strong className="text-slate-900">{currency}{Number(campaignFee || 0).toLocaleString('en-US')}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Payment</span>
                      <strong className={paymentStatus === 'verified_paid' ? 'text-emerald-700' : 'text-amber-700'}>
                        {paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: MANAGE MORE OFFERS CAMPAIGNS                             */}
          {/* =============================================================== */}
          {subView === 'manage' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-[10px] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Manage More Offers Campaigns</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Monitor ad delivery, performance and campaign controls.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreateNew}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Campaign</span>
                  </button>
                </div>

                {/* Filters */}
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search campaign ID, name or restaurant..."
                      className="w-full h-9 pl-9 pr-3 rounded-[6px] border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 px-3 rounded-[6px] border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    <option>All Status</option>
                    <option>Running</option>
                    <option>Scheduled</option>
                    <option>Paused</option>
                    <option>Draft</option>
                    <option>Completed</option>
                    <option>Cancelled</option>
                  </select>
                  <select
                    value={restaurantFilter}
                    onChange={(e) => setRestaurantFilter(e.target.value)}
                    className="h-9 px-3 rounded-[6px] border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    <option value="All Restaurants">All Restaurants</option>
                    {restaurants.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                {/* Full Campaign Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3.5 py-3">Campaign ID / Restaurant</th>
                        <th className="px-3.5 py-3">Offers</th>
                        <th className="px-3.5 py-3">Daily Limit</th>
                        <th className="px-3.5 py-3">Today&apos;s Impressions</th>
                        <th className="px-3.5 py-3">Total Impressions</th>
                        <th className="px-3.5 py-3">Total Clicks</th>
                        <th className="px-3.5 py-3">CTR</th>
                        <th className="px-3.5 py-3">Campaign Period</th>
                        <th className="px-3.5 py-3">Campaign Fee</th>
                        <th className="px-3.5 py-3">Status / Delivery</th>
                        <th className="px-3.5 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredCampaigns.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                            No campaigns match the current filters.
                          </td>
                        </tr>
                      ) : (
                        (() => {
                          const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / 10));
                          const safePage = Math.min(manageMoreOffersPage, totalPages);
                          return filteredCampaigns.slice((safePage - 1) * 10, safePage * 10);
                        })().map(c => {
                          const pct = Math.min(100, (c.todayImpressions / Math.max(1, c.dailyImpressionLimit)) * 100);
                          return (
                            <tr key={c.id} className="hover:bg-slate-50/70">
                              <td className="px-3.5 py-3">
                                <div className="font-bold text-slate-900">{c.restaurantName}</div>
                                <div className="text-[11px] text-slate-500">{c.id} · {c.campaignName}</div>
                              </td>
                              <td className="px-3.5 py-3 font-semibold">{(c.offerIds || []).length}</td>
                              <td className="px-3.5 py-3 tabular-nums">{Number(c.dailyImpressionLimit || 0).toLocaleString('en-US')}</td>
                              <td className="px-3.5 py-3 min-w-[120px]">
                                <div className="font-bold text-slate-800 tabular-nums">
                                  {c.todayImpressions.toLocaleString('en-US')} / {Number(c.dailyImpressionLimit || 0).toLocaleString('en-US')}
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-200 mt-1 overflow-hidden">
                                  <div className="h-full bg-[#f76b00] rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                              </td>
                              <td className="px-3.5 py-3 tabular-nums font-semibold">{c.totalImpressions.toLocaleString('en-US')}</td>
                              <td className="px-3.5 py-3 tabular-nums font-semibold">{c.totalClicks.toLocaleString('en-US')}</td>
                              <td className="px-3.5 py-3 tabular-nums font-semibold text-emerald-700">
                                {c.ctr !== null ? `${c.ctr}%` : '—'}
                              </td>
                              <td className="px-3.5 py-3 whitespace-nowrap text-slate-600">
                                {formatPeriodLabel(c.startDate, c.endDate)}
                              </td>
                              <td className="px-3.5 py-3 whitespace-nowrap">
                                <div className="font-bold text-slate-900">{c.restaurantCurrency}{Number(c.campaignFee || 0).toLocaleString('en-US')}</div>
                                <div className={`text-[10.5px] font-bold ${c.paymentStatus === 'verified_paid' ? 'text-emerald-700' : 'text-amber-600'}`}>
                                  {c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'}
                                </div>
                              </td>
                              <td className="px-3.5 py-3 whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-0.5 rounded-[5px] border text-[11px] font-bold ${STATUS_BADGE_MAP[c.effectiveStatus] || STATUS_BADGE_MAP.Draft}`}>
                                  {c.effectiveStatus}
                                </span>
                                {c.effectiveStatus === 'Running' && (
                                  <div className={`text-[10.5px] mt-1 font-medium ${c.isDailyLimitReached ? 'text-amber-600' : 'text-slate-500'}`}>
                                    {c.isDailyLimitReached ? 'Daily Limit Reached' : 'Delivering ads'}
                                  </div>
                                )}
                              </td>
                              <td className="px-3.5 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setDetailsCampaign(c)}
                                    className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 bg-white text-slate-700 text-[11px] font-semibold cursor-pointer"
                                  >
                                    View Details
                                  </button>
                                  {c.effectiveStatus === 'Running' && (
                                    <button
                                      type="button"
                                      onClick={() => handleCampaignRowAction(c, 'Pause')}
                                      className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-amber-400 bg-white text-slate-700 text-[11px] font-semibold cursor-pointer"
                                    >
                                      Pause
                                    </button>
                                  )}
                                  {c.effectiveStatus === 'Paused' && (
                                    <button
                                      type="button"
                                      onClick={() => handleCampaignRowAction(c, 'Resume')}
                                      className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-emerald-400 bg-white text-emerald-700 text-[11px] font-semibold cursor-pointer"
                                    >
                                      Resume
                                    </button>
                                  )}
                                  {(c.effectiveStatus === 'Scheduled' || c.effectiveStatus === 'Draft') && (
                                    <button
                                      type="button"
                                      onClick={() => handleCampaignRowAction(c, 'Edit')}
                                      className="px-2.5 py-1 rounded-[5px] border border-slate-200 hover:border-orange-400 bg-white text-slate-700 text-[11px] font-semibold cursor-pointer"
                                    >
                                      Edit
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
                  currentPage={manageMoreOffersPage}
                  totalItems={filteredCampaigns.length}
                  pageSize={10}
                  onPageChange={setManageMoreOffersPage}
                  itemLabel="campaigns"
                  rightExtra="Live Supabase Sync Active"
                />
              </div>

              {/* Campaign Delivery Rules Card */}
              <div className="bg-white border border-slate-200 rounded-[10px] p-4">
                <h4 className="text-sm font-extrabold text-slate-900 mb-1">Campaign Delivery Rules</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Daily limit reached: campaign remains <strong>Running</strong>, but delivery pauses until the next day in the campaign timezone.
                  Pausing or resuming never resets historical impressions or clicks. Only verified, paid, active campaigns are delivered on other restaurants&apos; menus.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: REVIEW & VERIFY AD PAYMENT                                 */}
      {/* =================================================================== */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsPaymentModalOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#f76b00]" />
                <h3 className="text-base font-extrabold text-slate-900">Review Campaign Ad Payment</h3>
              </div>
              <button type="button" onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              <div className="p-3 rounded-[8px] bg-orange-50 border border-orange-200 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Campaign Fee Amount</span>
                <strong className="text-lg font-extrabold text-[#e66000]">{currency}{Number(campaignFee || 0).toLocaleString('en-US')}</strong>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-9 px-3 rounded-[6px] border border-slate-300 bg-white text-slate-800 font-semibold"
                >
                  <option value="bKash">bKash Merchant / Personal</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash Collected</option>
                  <option value="Manual">Manual Adjustment</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Transaction Reference / TrxID</label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. TRX984210 or Cash Receipt #12"
                  className="w-full h-9 px-3 rounded-[6px] border border-slate-300 bg-white text-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Verification Notes (Optional)</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Verified separate from ৳5 platform fee settlement"
                  className="w-full h-9 px-3 rounded-[6px] border border-slate-300 bg-white text-slate-800"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentStatus('unpaid');
                  setIsPaymentModalOpen(false);
                }}
                className="px-3.5 py-2 rounded-[7px] border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Mark Unpaid
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentStatus('verified_paid');
                  setIsPaymentModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Confirm Verified Paid</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: REVIEW CAMPAIGN SUMMARY & RUN                              */}
      {/* =================================================================== */}
      {isReviewLaunchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsReviewLaunchOpen(false)}>
          <div className="w-full max-w-lg bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Campaign Summary</h3>
                <p className="text-xs text-slate-500">Review your campaign before launching.</p>
              </div>
              <button type="button" onClick={() => setIsReviewLaunchOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-xs sm:text-sm divide-y divide-slate-100">
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Campaign Name</span>
                <strong className="text-slate-900">{campaignName}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Restaurant</span>
                <strong className="text-slate-900">{selectedRestaurant?.name}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Selected Offers</span>
                <strong className="text-slate-900">{selectedOffersObjects.length}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Daily Impression Limit</span>
                <strong className="text-slate-900">{numericLimit.toLocaleString('en-US')}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Campaign Duration</span>
                <strong className="text-slate-900">{formatPeriodLabel(startDate, endDate)} ({campaignDays} days)</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Maximum Impressions</span>
                <strong className="text-slate-900">{maxImpressions.toLocaleString('en-US')}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Ad Placement</span>
                <strong className="text-slate-900">Other Restaurants</strong>
              </div>
              <div className="flex justify-between py-2 pt-3">
                <span className="text-slate-600 font-semibold">Campaign Fee</span>
                <strong className="text-base font-extrabold text-slate-900">{currency}{numericFee.toLocaleString('en-US')}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-600 font-semibold">Ad Payment Status</span>
                <strong className="text-emerald-600">✓ Verified Paid ({paymentMethod})</strong>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setIsReviewLaunchOpen(false)} className="px-4 py-2 rounded-[7px] border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSaveCampaign('launch')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{submitting ? 'Launching...' : 'Confirm & Run'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: CAMPAIGN PERFORMANCE ANALYTICS (PDF Step 07)               */}
      {/* =================================================================== */}
      {activeDetailsCampaign && detailsAnalytics && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setDetailsCampaign(null)}>
          <div className="w-full max-w-2xl bg-white rounded-[12px] border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Campaign Performance — {activeDetailsCampaign.restaurantName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDetailsCampaign.id} · {formatPeriodLabel(activeDetailsCampaign.startDate, activeDetailsCampaign.endDate)} ·{' '}
                  <span className="font-bold">{activeDetailsCampaign.effectiveStatus}</span>
                </p>
              </div>
              <button type="button" onClick={() => setDetailsCampaign(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Top 7 Performance Cards Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Performance KPIs (Slide for Likes, Shares &amp; Follows)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => slideCampaignKpiCards(-1)}
                      className="w-7 h-7 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="Previous KPI cards"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => slideCampaignKpiCards(1)}
                      className="w-7 h-7 rounded-[6px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="Next KPI cards"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div
                  ref={campaignKpiSliderRef}
                  className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                >
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Total Impressions</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                      {activeDetailsCampaign.totalImpressions.toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Total Views</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                      {(activeDetailsCampaign.totalViews || 0).toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-slate-50 border border-slate-200">
                    <div className="text-xs text-slate-500">Total Clicks</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                      {activeDetailsCampaign.totalClicks.toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-emerald-50 border border-emerald-200">
                    <div className="text-xs text-emerald-700">Campaign CTR</div>
                    <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                      {activeDetailsCampaign.ctr !== null ? `${activeDetailsCampaign.ctr}%` : '0.0%'}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-rose-50 border border-rose-200">
                    <div className="flex items-center gap-1 text-xs text-rose-700 font-semibold">
                      <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                      <span>Total Likes</span>
                    </div>
                    <div className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">
                      {(activeDetailsCampaign.totalLikes || 0).toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-sky-50 border border-sky-200">
                    <div className="flex items-center gap-1 text-xs text-sky-700 font-semibold">
                      <Share2 className="w-3.5 h-3.5 text-sky-600" />
                      <span>Total Shares</span>
                    </div>
                    <div className="text-2xl font-extrabold text-sky-700 mt-1 tabular-nums">
                      {(activeDetailsCampaign.totalShares || 0).toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="min-w-[47%] sm:min-w-[23.5%] shrink-0 snap-start p-3.5 rounded-[8px] bg-amber-50 border border-amber-200">
                    <div className="flex items-center gap-1 text-xs text-amber-800 font-semibold">
                      <UserPlus className="w-3.5 h-3.5 text-amber-600" />
                      <span>New Followers</span>
                    </div>
                    <div className="text-2xl font-extrabold text-amber-800 mt-1 tabular-nums">
                      {(activeDetailsCampaign.totalFollows || 0).toLocaleString('en-US')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Daily Delivery Bar */}
              <div className="p-4 rounded-[8px] border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-2">
                  <strong className="text-slate-800">Today&apos;s Delivery ({activeDetailsCampaign.todayKey})</strong>
                  <span className="font-bold text-slate-700 tabular-nums">
                    {activeDetailsCampaign.todayImpressions.toLocaleString('en-US')} / {Number(activeDetailsCampaign.dailyImpressionLimit || 0).toLocaleString('en-US')}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#f76b00] rounded-full"
                    style={{ width: `${Math.min(100, (activeDetailsCampaign.todayImpressions / Math.max(1, activeDetailsCampaign.dailyImpressionLimit)) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Daily Impressions vs Daily Limit Chart */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                  Daily Impressions vs Daily Limit
                </h4>
                <div className="p-4 rounded-[8px] bg-slate-50 border border-slate-200">
                  <div className="flex items-end gap-2 h-32 border-b border-slate-300 pb-1">
                    {detailsAnalytics.dailySeries.map(d => {
                      const maxVal = Math.max(1, Number(activeDetailsCampaign.dailyImpressionLimit || 1));
                      const impPct = Math.min(100, (d.impressions / maxVal) * 100);
                      return (
                        <div key={d.dateKey} className="flex-1 flex flex-col items-center gap-1 min-w-[24px]" title={`${d.label}: ${d.impressions} / ${d.limit} (${d.clicks} clicks)`}>
                          <div className="w-full flex items-end justify-center gap-1 h-24">
                            <div className="w-3 bg-sky-500 rounded-t-[3px] transition-all" style={{ height: `${Math.max(impPct, d.impressions > 0 ? 6 : 2)}%` }} />
                            <div className="w-3 bg-emerald-200 rounded-t-[3px] h-full" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 mt-1.5">
                    {detailsAnalytics.dailySeries.map(d => (
                      <div key={`lbl_${d.dateKey}`} className="flex-1 text-center text-[10px] text-slate-500 truncate">
                        {d.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Offer-wise Performance */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                  Offer-wise Performance
                </h4>
                <div className="space-y-2.5">
                  {detailsAnalytics.offerBreakdown.map(ob => {
                    const maxImp = Math.max(1, ...detailsAnalytics.offerBreakdown.map(x => x.impressions));
                    const w = Math.round((ob.impressions / maxImp) * 100);
                    return (
                      <div key={ob.id} className="p-3 rounded-[8px] border border-slate-200 bg-white">
                        <div className="flex justify-between text-xs font-bold text-slate-800 mb-1.5">
                          <span>{ob.title}</span>
                          <span className="tabular-nums text-slate-600">
                            {ob.impressions.toLocaleString('en-US')} imp · {(ob.views || 0).toLocaleString('en-US')} views · {ob.clicks.toLocaleString('en-US')} clicks · {(ob.likes || 0).toLocaleString('en-US')} likes · {(ob.shares || 0).toLocaleString('en-US')} shares ({ob.ctr}% Offer CTR)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-[#f76b00] rounded-full" style={{ width: `${w}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Source Restaurant Breakdown */}
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-2">
                  Source Restaurant Menus (Where Impressions &amp; Clicks Came From)
                </h4>
                {detailsAnalytics.sourceBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3 rounded-[8px] bg-slate-50 border border-slate-200">
                    No customer traffic recorded for this campaign yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {detailsAnalytics.sourceBreakdown.map(sb => (
                      <div key={sb.restaurantId} className="p-3 rounded-[8px] border border-slate-200 flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800">{sb.name}</span>
                        <span className="text-slate-600 tabular-nums text-right">
                          {sb.impressions} imp · {sb.views || 0} views · {sb.clicks} clicks · {sb.likes || 0} likes · {sb.shares || 0} shares · {sb.follows || 0} follows
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeDetailsCampaign.effectiveStatus === 'Running' && (
                  <button
                    type="button"
                    onClick={() => handleCampaignRowAction(activeDetailsCampaign, 'Pause')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                )}
                {activeDetailsCampaign.effectiveStatus === 'Paused' && (
                  <button
                    type="button"
                    onClick={() => handleCampaignRowAction(activeDetailsCampaign, 'Resume')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                )}
                {activeDetailsCampaign.effectiveStatus !== 'Cancelled' && activeDetailsCampaign.effectiveStatus !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() => handleCampaignRowAction(activeDetailsCampaign, 'Cancel')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailsCampaign(null)}
                className="px-4 py-2 rounded-[7px] border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* AD REQUEST REVIEW / EDIT / APPROVE / REJECT MODALS                   */}
      {/* =================================================================== */}
      {viewReqItem && (
        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] border border-slate-200 w-full max-w-[520px] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Ad Request Details — {viewReqItem.id}</h3>
                <p className="text-xs text-slate-500">{viewReqItem.restaurantName} · {viewReqItem.channel === 'more_offers' ? 'More Offers' : 'Notification'}</p>
              </div>
              <button type="button" onClick={() => setViewReqItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm text-slate-700">
              <div className="flex justify-between"><span>Campaign Name</span><strong className="text-slate-900">{viewReqItem.campaignName}</strong></div>
              <div className="flex justify-between"><span>Requested Period</span><strong>{formatShortPeriod(viewReqItem.preferredStartDate, viewReqItem.preferredEndDate)} ({viewReqItem.durationDays || 1}d)</strong></div>
              <div className="flex justify-between"><span>Maximum Budget</span><strong className="text-[#bf4d00]">{viewReqItem.channel === 'notification' && (viewReqItem.audienceType === 'native' || Number(viewReqItem.estimatedBudget || 0) === 0) ? 'Free (৳0)' : `${viewReqItem.currency}${Number(viewReqItem.estimatedBudget || 0).toLocaleString('en-US')}`}</strong></div>
              {viewReqItem.channel === 'notification' && (
                <>
                  <div className="flex justify-between">
                    <span>Audience &amp; Package</span>
                    <strong>{viewReqItem.audienceType === 'paid' ? `Platform-wide · ${viewReqItem.packageName || 'Paid'}` : 'Native Followers (Free)'}</strong>
                  </div>
                  {Array.isArray(viewReqItem.selectedSlots) && viewReqItem.selectedSlots.length > 0 && (
                    <div>
                      <div className="text-slate-500 mb-1">Reserved Sending Slots ({viewReqItem.selectedSlots.length})</div>
                      <div className="flex flex-wrap gap-1.5">
                        {viewReqItem.selectedSlots.map((sl, idx) => (
                          <span key={idx} className="px-2 py-1 rounded bg-orange-50 border border-orange-200 text-orange-800 text-xs font-semibold">
                            {sl.dateKey} · {formatTime12h(sl.time24)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              <div>
                <div className="text-slate-500 mb-1">Selected Offers</div>
                <div className="flex flex-wrap gap-1.5">
                  {(viewReqItem.selectedOffers || []).map(o => (
                    <span key={o.id} className="px-2.5 py-1 rounded bg-slate-100 text-slate-800 text-xs font-semibold">{o.title}</span>
                  ))}
                </div>
              </div>
              {viewReqItem.notes && (
                <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs">
                  <strong>Owner Note:</strong> {viewReqItem.notes}
                </div>
              )}
              {viewReqItem.approvedCampaignId && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  Approved Campaign ID: <strong>{viewReqItem.approvedCampaignId}</strong>
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setViewReqItem(null)} className="px-4 py-2 rounded-[7px] border border-slate-200 bg-white text-xs font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {editReqItem && (
        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] border border-slate-200 w-full max-w-[500px] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit Ad Request ({editReqItem.id})</h3>
              <button type="button" onClick={() => setEditReqItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Campaign Name</label>
                <input type="text" value={editReqForm.campaignName} onChange={e => setEditReqForm(p => ({ ...p, campaignName: e.target.value }))} className="w-full px-3 py-2 rounded border border-slate-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Date</label>
                  <input type="date" value={editReqForm.preferredStartDate} onChange={e => setEditReqForm(p => ({ ...p, preferredStartDate: e.target.value }))} className="w-full px-3 py-2 rounded border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Duration (Days)</label>
                  <input type="number" min="1" value={editReqForm.durationDays} onChange={e => setEditReqForm(p => ({ ...p, durationDays: Number(e.target.value) }))} className="w-full px-3 py-2 rounded border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{editReqItem.channel === 'more_offers' ? 'Daily Budget' : 'Campaign Fee'}</label>
                <input type="number" min="0" value={editReqForm.dailyBudget} onChange={e => setEditReqForm(p => ({ ...p, dailyBudget: Number(e.target.value) }))} className="w-full px-3 py-2 rounded border border-slate-300" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Note for Restaurant</label>
                <textarea rows={2} value={editReqForm.adminNotes} onChange={e => setEditReqForm(p => ({ ...p, adminNotes: e.target.value }))} className="w-full px-3 py-2 rounded border border-slate-300" placeholder="Explain any budget or schedule adjustment..." />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={editReqForm.askConsent} onChange={e => setEditReqForm(p => ({ ...p, askConsent: e.target.checked }))} />
                <span>Require restaurant confirmation (Changes Requested)</span>
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setEditReqItem(null)} className="px-4 py-2 rounded border border-slate-200 bg-white text-xs font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={reqActionBusy} onClick={handleSaveEditRequest} className="px-4 py-2 rounded bg-[#f76b00] text-white text-xs font-bold cursor-pointer">
                {reqActionBusy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {approveReqItem && (
        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] border border-slate-200 w-full max-w-[540px] max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Approve Ad Request</h3>
                  <p className="text-xs text-slate-500">Review campaign settings before approval.</p>
                </div>
              </div>
              <button type="button" onClick={() => setApproveReqItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="flex justify-between"><span className="text-slate-500">Request ID</span><strong>{approveReqItem.id}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Restaurant</span><strong>{approveReqItem.restaurantName}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Ad Channel</span><strong>{approveReqItem.channel === 'more_offers' ? 'More Offers Marketing' : 'Notification Marketing'}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Selected Offer</span><strong className="truncate max-w-[60%]">{(approveReqItem.selectedOffers || []).map(o => o.title).join(', ')}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Campaign Duration</span><strong>{approveReqItem.durationDays || 1} Days</strong></div>
              </div>

              {approveReqItem.channel === 'more_offers' ? (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Daily Impression Limit</label>
                  <input type="number" min="50" value={approveForm.dailyLimit} onChange={e => setApproveForm(p => ({ ...p, dailyLimit: e.target.value }))} className="w-full px-3 py-2 rounded border border-slate-300" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="rounded-lg border border-orange-200 bg-[#fffaf5] p-3 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Audience Type</span>
                      <strong>{approveReqItem.audienceType === 'paid' ? 'All Followers (Platform-wide)' : 'My Followers (Native Free)'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Package &amp; Sessions</span>
                      <strong>
                        {approveReqItem.audienceType === 'paid'
                          ? `${approveReqItem.packageName || 'Package'} · ${approveReqItem.sendingSessions || 1} sessions`
                          : 'Free Native (1 session)'}
                      </strong>
                    </div>
                    {approveReqItem.scheduledWeekStart && (
                      <div className="flex justify-between">
                        <span className="text-slate-600">Scheduled Week</span>
                        <strong>{formatWeekRangeLabel(approveReqItem.scheduledWeekStart)}</strong>
                      </div>
                    )}
                    {Array.isArray(approveReqItem.selectedSlots) && approveReqItem.selectedSlots.length > 0 && (
                      <div className="pt-1">
                        <div className="text-slate-600 mb-1">Reserved Sending Slots</div>
                        <div className="flex flex-wrap gap-1">
                          {approveReqItem.selectedSlots.map((sl, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-white border border-orange-200 text-[11px] font-bold text-[#bd540b]">
                              {sl.dateKey} · {formatTime12h(sl.time24)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-700">Campaign Launch</div>
                {!(approveReqItem.channel === 'notification' && approveReqItem.audienceType === 'paid' && Number(approveReqItem.sendingSessions || 1) > 1) && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" checked={approveForm.launchMode === 'immediate'} onChange={() => setApproveForm(p => ({ ...p, launchMode: 'immediate' }))} />
                    <span>Run immediately after approval</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={approveForm.launchMode === 'start_date'} onChange={() => setApproveForm(p => ({ ...p, launchMode: 'start_date' }))} />
                  <span>
                    {approveReqItem.channel === 'notification' && approveReqItem.audienceType === 'paid'
                      ? 'Run on booked weekly slots'
                      : `Run on agreed start date (${approveReqItem.preferredStartDate})`}
                  </span>
                </label>
              </div>

              <div className="rounded-lg border border-slate-200 p-3.5 space-y-3">
                {approveReqItem.channel === 'notification' && (approveReqItem.audienceType === 'native' || (!approveReqItem.audienceType && approveReqItem.audienceTarget !== 'all' && Number(approveReqItem.estimatedBudget || 0) === 0)) ? (
                  <div className="flex items-center justify-between text-emerald-700 font-bold">
                    <span>Free Native Campaign</span>
                    <span>৳0 · No payment required</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Final Campaign Fee ({approveReqItem.currency})</span>
                      <input type="number" min="0" value={approveForm.campaignFee} onChange={e => setApproveForm(p => ({ ...p, campaignFee: e.target.value }))} className="w-28 px-2.5 py-1.5 rounded border border-slate-300 text-right font-extrabold text-slate-900" />
                    </div>
                    {Number(approveForm.campaignFee || 0) > 0 && (
                      <>
                        <label className="flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                          <input type="checkbox" checked={approveForm.paymentVerified} onChange={e => setApproveForm(p => ({ ...p, paymentVerified: e.target.checked }))} />
                          <span>Campaign payment received and verified</span>
                        </label>
                        {approveForm.paymentVerified && (
                          <div className="grid grid-cols-2 gap-2">
                            <input type="text" value={approveForm.paymentMethod} onChange={e => setApproveForm(p => ({ ...p, paymentMethod: e.target.value }))} placeholder="Method (e.g. bKash)" className="px-2.5 py-1.5 rounded border border-slate-300" />
                            <input type="text" value={approveForm.transactionRef} onChange={e => setApproveForm(p => ({ ...p, transactionRef: e.target.value }))} placeholder="Transaction ID (Optional)" className="px-2.5 py-1.5 rounded border border-slate-300" />
                          </div>
                        )}
                        {!approveForm.paymentVerified && (
                          <div className="text-[11px] text-amber-700">
                            Payment verification is required before adding to Total Ad Revenue or launching paid campaigns.
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setApproveReqItem(null)} className="px-4 py-2 rounded border border-slate-200 bg-white text-xs font-bold cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={reqActionBusy}
                onClick={handleConfirmApproveRequest}
                className="px-4 py-2 rounded bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{reqActionBusy ? 'Processing...' : (approveForm.paymentVerified || Number(approveForm.campaignFee || 0) <= 0 ? 'Approve & Run Campaign' : 'Approve (Awaiting Payment)')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectReqItem && (
        <div className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-[12px] border border-slate-200 w-full max-w-[440px] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Reject Ad Request ({rejectReqItem.id})</h3>
              <button type="button" onClick={() => setRejectReqItem(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block font-bold text-slate-700">Reason for Rejection (visible to Restaurant Owner)</label>
              <textarea
                rows={3}
                value={rejectReasonText}
                onChange={e => setRejectReasonText(e.target.value)}
                placeholder="e.g. Please adjust offer pricing or choose another start date..."
                className="w-full px-3 py-2 rounded border border-slate-300"
              />
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setRejectReqItem(null)} className="px-4 py-2 rounded border border-slate-200 bg-white text-xs font-bold cursor-pointer">Cancel</button>
              <button type="button" disabled={reqActionBusy} onClick={handleConfirmRejectRequest} className="px-4 py-2 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer">
                {reqActionBusy ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
