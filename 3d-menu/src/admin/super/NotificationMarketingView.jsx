import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  Info,
  List,
  Megaphone,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Store,
  Utensils,
  X
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import { DEFAULT_TIMEZONE, getRestaurantFeaturedSliders } from './digitalMarketingService';
import {
  buildDefaultNotificationContent,
  createOrUpdateNotificationCampaign,
  fetchNotificationAudienceStats,
  fetchNotificationMarketingOverview,
  getNowInDhaka,
  processDueScheduledNotificationCampaigns,
  updateNotificationCampaignStatus
} from './notificationMarketingService';

const STATUS_BADGE_MAP = {
  Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  'Awaiting Approval': 'bg-amber-50 text-amber-800 border-amber-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Sending: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200'
};

const TARGET_LABELS = {
  native: 'Native Followers',
  all: 'All Followers',
  en: 'English Users',
  bn: 'Bangla Users',
  recent: 'Recent Followers (30d)',
  inactive: 'Inactive Followers (30d)'
};

const formatScheduleDisplay = (dateStr, timeStr) => {
  if (!dateStr) return 'Not scheduled';
  try {
    const dt = new Date(`${dateStr}T00:00:00Z`);
    const dateLabel = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
    if (!timeStr) return dateLabel;
    const [hh, mm] = String(timeStr).split(':').map(Number);
    const suffix = hh >= 12 ? 'PM' : 'AM';
    const hour12 = hh % 12 || 12;
    return `${dateLabel} · ${hour12}:${String(mm || 0).padStart(2, '0')} ${suffix}`;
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
      'Campaign ID', 'Restaurant', 'Offer', 'Status', 'Target', 'Sent', 'Delivered',
      'Opened', 'Unique Clicks', 'Offer Views', 'Failed', 'Skipped', 'CTR', 'CTR Type',
      'Fee BDT', 'Payment Status', 'Scheduled Date', 'Scheduled Time (Asia/Dhaka)'
    ],
    ...campaignsList.map(c => [
      c.id,
      c.restaurantName,
      c.offerSnapshot?.title || 'Unavailable',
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
      c.ctrType || 'Sent-based CTR',
      c.campaignFee || 0,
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
  const [loadingOverview, setLoadingOverview] = useState(true);
  const hasLoadedOnceRef = useRef(false);

  const activeRestaurants = useMemo(
    () => (restaurants || []).filter(r => r && r.status !== 'suspended'),
    [restaurants]
  );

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
  const [audienceTarget, setAudienceTarget] = useState('native');

  const [deliveryType, setDeliveryType] = useState('schedule'); // 'now' | 'schedule' | 'approval'
  const [scheduledDate, setScheduledDate] = useState(() => getNowInDhaka().dateKey);
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [frequencyLimit, setFrequencyLimit] = useState(1);

  const [contentLang, setContentLang] = useState('en');
  const [content, setContent] = useState({
    en: { title: '', message: '', cta: 'View Offer' },
    bn: { title: '', message: '', cta: 'অফার দেখুন' }
  });

  const [billingType, setBillingType] = useState('paid'); // 'paid' | 'free'
  const [campaignFee, setCampaignFee] = useState(100);
  const [paymentStatus, setPaymentStatus] = useState('unpaid'); // 'unpaid' | 'verified_paid'
  const [paymentMethod, setPaymentMethod] = useState('bKash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modals & Filters
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReviewLaunchOpen, setIsReviewLaunchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [restaurantFilter, setRestaurantFilter] = useState('All Restaurants');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [detailsCampaignId, setDetailsCampaignId] = useState(initialDetailsId || null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const dueTriggerRef = useRef(false);

  const hasScheduledCampaign = useMemo(
    () => (overview.campaigns || []).some(c => c.status === 'Scheduled'),
    [overview.campaigns]
  );

  useEffect(() => {
    if (!hasScheduledCampaign) return;
    dueTriggerRef.current = false;
    const tickId = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      const anyDue = (overview.campaigns || []).some(c => {
        if (c.status !== 'Scheduled' || !c.scheduledDate || !c.scheduledTime) return false;
        const tMs = Date.parse(`${c.scheduledDate}T${c.scheduledTime}:00+06:00`);
        return !Number.isNaN(tMs) && tMs <= now;
      });
      if (anyDue && !dueTriggerRef.current) {
        dueTriggerRef.current = true;
        processDueScheduledNotificationCampaigns().then(ran => {
          if (ran && ran.length > 0) loadOverviewData(true, true);
        });
      }
    }, 1000);
    return () => clearInterval(tickId);
  }, [hasScheduledCampaign, overview.campaigns]);

  const loadOverviewData = async (silent = false, forceRefresh = false) => {
    if (!silent && !hasLoadedOnceRef.current) setLoadingOverview(true);
    try {
      const data = await fetchNotificationMarketingOverview(restaurants, forceRefresh);
      hasLoadedOnceRef.current = true;
      setOverview(data);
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
      .channel('realtime_notification_marketing_store')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings',
        filter: 'id=eq.notification_marketing_store_v1'
      }, () => {
        loadOverviewData(true, true);
      })
      .subscribe();

    const handleCustomUpdate = () => loadOverviewData(true, true);
    window.addEventListener('notification_marketing_updated', handleCustomUpdate);

    // Background scheduler tick every 30s while Super Admin panel is open
    const schedInterval = setInterval(() => {
      processDueScheduledNotificationCampaigns().then(ran => {
        if (ran && ran.length > 0) loadOverviewData(true, true);
      });
    }, 30000);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('notification_marketing_updated', handleCustomUpdate);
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

  const selectedRestaurant = useMemo(
    () => activeRestaurants.find(r => String(r.id) === String(selectedRestoId)) || activeRestaurants[0] || null,
    [activeRestaurants, selectedRestoId]
  );

  // Load selected restaurant's live active Featured Sliders & eligible Followers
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
      fetchNotificationAudienceStats(selectedRestaurant.id)
    ]).then(([sliders, stats]) => {
      if (!mounted) return;
      const list = sliders || [];
      setAvailableSliders(list);
      setAudienceStats(stats || { totalFollowers: 0, totalPlatformFollowers: 0, native: 0, all: 0, en: 0, bn: 0, recent: 0, inactive: 0 });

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

  const selectedOffer = useMemo(
    () => availableSliders.find(s => String(s.id) === String(selectedOfferId)) || null,
    [availableSliders, selectedOfferId]
  );

  const estimatedAudienceCount = Number(audienceStats?.[audienceTarget] ?? 0);
  const currency = selectedRestaurant?.currency || '৳';

  const handleSelectOffer = (slider) => {
    setSelectedOfferId(String(slider.id));
    setContent(buildDefaultNotificationContent(slider, selectedRestaurant?.name || '', currency));
    if (!editingCampaignId) {
      setCampaignName(`${selectedRestaurant?.name || 'Restaurant'} – ${slider.title}`);
    }
  };

  const resetFormToNew = () => {
    setEditingCampaignId(null);
    const first = activeRestaurants[0];
    if (first) {
      setSelectedRestoId(first.id);
      setCampaignName(`${first.name} — Special Offer`);
    }
    setAudienceTarget('native');
    setDeliveryType('schedule');
    setScheduledDate(getNowInDhaka().dateKey);
    setScheduledTime('18:00');
    setFrequencyLimit(1);
    setContentLang('en');
    setBillingType('paid');
    setCampaignFee(100);
    setPaymentStatus('unpaid');
    setTransactionRef('');
    setPaymentNotes('');
  };

  const isScheduleValid = useMemo(() => {
    if (deliveryType !== 'schedule') return true;
    if (!scheduledDate || !scheduledTime) return false;
    const { dateTimeKey } = getNowInDhaka();
    return `${scheduledDate}T${scheduledTime}` >= dateTimeKey;
  }, [deliveryType, scheduledDate, scheduledTime]);

  const hasBilingualContent = Boolean(
    content.en.title.trim() &&
    content.en.message.trim() &&
    content.bn.title.trim() &&
    content.bn.message.trim()
  );

  const isLaunchReady = Boolean(
    selectedRestaurant &&
    selectedOffer &&
    campaignName.trim() &&
    estimatedAudienceCount > 0 &&
    hasBilingualContent &&
    isScheduleValid &&
    (billingType === 'free' || (Number(campaignFee) > 0 && paymentStatus === 'verified_paid'))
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
      if (!hasBilingualContent) {
        onShowToast && onShowToast('Please complete both English (EN) and Bangla (বাংলা) notification Title and Message.', 'error');
        return;
      }
      if (!isScheduleValid) {
        onShowToast && onShowToast('Scheduled Date & Time (Asia/Dhaka) must be current or in the future.', 'error');
        return;
      }
      if (billingType === 'paid' && (Number(campaignFee) <= 0 || paymentStatus !== 'verified_paid')) {
        onShowToast && onShowToast('Paid campaign requires a positive fee and verified payment before launching.', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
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
        audienceTarget,
        estimatedRecipients: estimatedAudienceCount,
        deliveryType,
        scheduledDate,
        scheduledTime,
        frequencyLimit,
        content,
        billingType,
        campaignFee: billingType === 'free' ? 0 : Number(campaignFee || 0),
        paymentStatus: billingType === 'free' ? 'not_required' : paymentStatus,
        paymentMethod,
        transactionRef,
        paymentNotes,
        actionType: mode
      });

      setIsReviewLaunchOpen(false);
      await loadOverviewData(true, true);

      if (mode === 'draft') {
        onShowToast && onShowToast(`Notification campaign "${saved.id}" saved as Draft.`, 'success');
      } else if (saved.status === 'Failed') {
        onShowToast && onShowToast(`Campaign "${saved.id}" failed (${saved.metrics?.failed || 0} failed).`, 'error');
      } else if (saved.metrics?.sent === 0 && saved.metrics?.skipped > 0) {
        onShowToast && onShowToast(`0 sent — ${saved.metrics.skipped} followers skipped by 24h Frequency Guard. Set Frequency Guard to Unlimited to resend within 24h.`, 'info');
      } else if (saved.status === 'Completed' || saved.status === 'Sending') {
        onShowToast && onShowToast(`Push notification delivered to ${saved.metrics?.sent || 0} eligible followers!`, 'success');
      } else if (saved.status === 'Awaiting Approval') {
        onShowToast && onShowToast(`Campaign "${saved.id}" saved for Super Admin approval.`, 'success');
      } else {
        onShowToast && onShowToast(`Campaign "${saved.id}" scheduled for ${formatScheduleDisplay(saved.scheduledDate, saved.scheduledTime)}.`, 'success');
      }
      setEditingCampaignId(null);
      setSubTab('manage');
    } catch (err) {
      console.warn('Save notification campaign error:', err);
      onShowToast && onShowToast('Failed to save notification campaign.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditCampaign = async (camp) => {
    setEditingCampaignId(camp.id);
    setSelectedRestoId(camp.restaurantId);
    setCampaignName(camp.campaignName || '');
    setSelectedOfferId(String(camp.offerId || ''));
    setAudienceTarget(camp.audienceTarget || 'all');
    setDeliveryType(camp.deliveryType || 'schedule');
    setScheduledDate(camp.scheduledDate || getNowInDhaka().dateKey);
    setScheduledTime(camp.scheduledTime || '18:00');
    setFrequencyLimit(Number(camp.frequencyLimit || 1));
    setContent(camp.content || buildDefaultNotificationContent(camp.offerSnapshot, camp.restaurantName, camp.restaurantCurrency));
    setBillingType(camp.billingType || 'paid');
    setCampaignFee(Number(camp.campaignFee || 0));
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

  const activeContent = content[contentLang] || content.en;
  const displayPreviewTime = (() => {
    const [hh, mm] = String(scheduledTime || '18:00').split(':').map(Number);
    return `${hh % 12 || 12}:${String(mm || 0).padStart(2, '0')}`;
  })();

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
            Send and schedule promotional push notifications exclusively to eligible restaurant followers.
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
          { label: 'Scheduled Sends', value: overview.kpis.scheduledSends, sub: 'Upcoming notifications', Icon: CalendarDays, iconBg: 'bg-sky-50 text-sky-600' },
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
      {/* TAB 1: CREATE NOTIFICATION CAMPAIGN                                 */}
      {/* =================================================================== */}
      {subTab === 'create' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Form Column */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-[10px] overflow-hidden divide-y divide-slate-200">
            <div className="px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-[#f76b00]" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {editingCampaignId ? `Edit Notification Campaign (${editingCampaignId})` : 'Create Notification Campaign'}
                  </h3>
                  <p className="text-sm text-slate-500">Choose a restaurant, select one published offer and configure delivery.</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-[5px] bg-[#fff4e9] border border-[#f7d8bd] text-[#a95512] text-xs font-bold">
                Super Admin Only
              </span>
            </div>

            {/* Step 1: Select Restaurant & Campaign Name */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">1</span>
                <span>Select Restaurant</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Restaurant <span className="text-orange-600">*</span></label>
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
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm bg-white disabled:bg-slate-100"
                  >
                    {activeRestaurants.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Campaign Name <span className="text-orange-600">*</span></label>
                  <input
                    type="text"
                    maxLength={100}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. Hungry Bite – Burger Offer"
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Select Featured Specials Slider (Single Select) */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">2</span>
                  <span>Select Featured Specials Slider</span>
                </div>
                <span className="text-sm font-bold text-[#a96109]">{selectedOffer ? '1 selected' : '0 selected'}</span>
              </div>
              <p className="text-sm text-slate-500">
                Select one published &amp; active offer from {selectedRestaurant?.name || 'selected restaurant'}. Price and image load directly from live data.
              </p>

              {loadingSliders ? (
                <div className="p-4 rounded-[8px] border border-slate-200 bg-slate-50 text-xs text-slate-500 text-center">
                  Loading published Featured Specials sliders...
                </div>
              ) : availableSliders.length === 0 ? (
                <div className="p-4 rounded-[8px] border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 text-center">
                  No active published Featured Specials found for this restaurant.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {availableSliders.map(slide => {
                    const isChosen = String(slide.id) === String(selectedOfferId);
                    return (
                      <label
                        key={slide.id}
                        className={`p-2.5 rounded-[7px] border flex items-center gap-3 cursor-pointer transition-colors ${
                          isChosen ? 'border-[#fa8c3a] bg-[#fff9f3]' : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="notif_offer"
                          checked={isChosen}
                          onChange={() => handleSelectOffer(slide)}
                          className="accent-[#f76b00] w-4 h-4 shrink-0"
                        />
                        <img
                          src={resolveMediaUrl(slide.image, '/Food.gif')}
                          alt={slide.title}
                          className="w-14 h-12 rounded-[5px] object-cover bg-slate-900 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{slide.title}</div>
                          <div className="text-sm font-extrabold text-[#bf4d00] tabular-nums">
                            {currency}{Number(slide.price || 0).toFixed(2)}
                          </div>
                          <div className="text-xs text-emerald-700 font-semibold">Published · Active</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Audience Selection */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">3</span>
                <span>Audience Selection</span>
              </div>
              <p className="text-sm text-slate-500">
                Choose <strong>Native Followers</strong> to notify only {selectedRestaurant?.name || 'this restaurant'}&apos;s followers, or <strong>All Followers</strong> to reach eligible followers across all registered restaurants on the platform.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {Object.entries(TARGET_LABELS).map(([key, label]) => {
                  const checked = audienceTarget === key;
                  const count = Number(audienceStats?.[key] ?? 0);
                  return (
                    <label
                      key={key}
                      className={`px-3 py-2 rounded-[6px] border flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer ${
                        checked ? 'border-[#f89c59] bg-[#fff6ec] text-[#bf4d00]' : 'border-slate-200 text-slate-700 bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="radio"
                          name="notif_audience"
                          checked={checked}
                          onChange={() => setAudienceTarget(key)}
                          className="accent-[#f76b00]"
                        />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="font-bold tabular-nums shrink-0">{count.toLocaleString('en-US')}</span>
                    </label>
                  );
                })}
              </div>

              <div className="px-3.5 py-2.5 rounded-[7px] border border-[#dce9e2] bg-[#f2faf6] flex items-center justify-between text-sm text-[#176546]">
                <span>
                  Estimated eligible audience ·{' '}
                  <strong>
                    {loadingAudience
                      ? 'Syncing followers...'
                      : audienceTarget === 'all'
                        ? `${Number(audienceStats.totalPlatformFollowers || audienceStats.all || 0).toLocaleString('en-US')} platform-wide followers`
                        : `${Number(audienceStats.totalFollowers || 0).toLocaleString('en-US')} native followers`}
                  </strong>
                </span>
                <strong className="text-base font-extrabold text-[#08764c] tabular-nums">
                  {estimatedAudienceCount.toLocaleString('en-US')}
                </strong>
              </div>
            </div>

            {/* Step 4: Delivery Type & Schedule */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">4</span>
                <span>Delivery Type &amp; Schedule</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'now', label: 'Send Now' },
                  { id: 'schedule', label: 'Schedule' },
                  { id: 'approval', label: 'Auto Send on Approval' }
                ].map(opt => (
                  <label
                    key={opt.id}
                    className={`px-3 py-2 rounded-[6px] border flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                      deliveryType === opt.id ? 'border-[#f89c59] bg-[#fff6ec] text-[#bf4d00]' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="notif_delivery"
                      checked={deliveryType === opt.id}
                      onChange={() => setDeliveryType(opt.id)}
                      className="accent-[#f76b00]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {deliveryType === 'schedule' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Scheduled Date <span className="text-orange-600">*</span></label>
                      <input
                        type="date"
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Scheduled Time <span className="text-orange-600">*</span></label>
                      <input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                      />
                    </div>
                  </>
                )}
                <div className={deliveryType === 'schedule' ? '' : 'sm:col-span-3'}>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Notification Frequency Guard</label>
                  <select
                    value={frequencyLimit}
                    onChange={(e) => setFrequencyLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    <option value={1}>Max. 1 notification per user / 24h (Recommended)</option>
                    <option value={2}>Max. 2 notifications per user / 24h</option>
                    <option value={3}>Max. 3 notifications per user / 24h</option>
                    <option value={0}>Unlimited / No Guard (Testing &amp; Urgent)</option>
                  </select>
                </div>
              </div>

              <div className="p-2.5 rounded-[6px] bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs text-slate-600">
                <Info className="w-4 h-4 shrink-0 text-slate-500" />
                <span>
                  {deliveryType === 'approval'
                    ? 'Saved as Awaiting Approval — sends once when Super Admin clicks Approve & Send. Slider edits never trigger broadcasts.'
                    : `Timezone: ${DEFAULT_TIMEZONE} (UTC+6) · Platform-wide frequency guard prevents notification fatigue.`}
                </span>
              </div>
            </div>

            {/* Step 5: Bilingual Notification Content */}
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                  <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">5</span>
                  <span>Notification Content</span>
                </div>
                <div className="inline-flex p-0.5 rounded-[6px] bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setContentLang('en')}
                    className={`px-3 py-1 rounded-[5px] text-xs font-bold cursor-pointer ${
                      contentLang === 'en' ? 'bg-white text-[#bf4d00] shadow-2xs' : 'text-slate-500'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentLang('bn')}
                    className={`px-3 py-1 rounded-[5px] text-xs font-bold cursor-pointer ${
                      contentLang === 'bn' ? 'bg-white text-[#bf4d00] shadow-2xs' : 'text-slate-500'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Notification Title ({contentLang === 'en' ? 'EN' : 'বাংলা'}) <span className="text-orange-600">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={activeContent.title}
                    onChange={(e) => setContent(prev => ({ ...prev, [contentLang]: { ...prev[contentLang], title: e.target.value } }))}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">CTA Label</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={activeContent.cta}
                    onChange={(e) => setContent(prev => ({ ...prev, [contentLang]: { ...prev[contentLang], cta: e.target.value } }))}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Notification Message ({contentLang === 'en' ? 'EN' : 'বাংলা'}) <span className="text-orange-600">*</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={activeContent.message}
                  onChange={(e) => setContent(prev => ({ ...prev, [contentLang]: { ...prev[contentLang], message: e.target.value } }))}
                  className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm"
                />
                <div className="text-right text-xs text-slate-500">{activeContent.message.length} / 180</div>
              </div>
            </div>

            {/* Step 6: Campaign Summary & Billing */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                <span className="w-6 h-6 rounded-[5px] bg-[#fff0e2] border border-[#ffdec4] text-[#bf4d00] text-xs font-extrabold grid place-items-center">6</span>
                <span>Campaign Summary &amp; Billing</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Billing Type</label>
                  <select
                    value={billingType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBillingType(val);
                      setPaymentStatus('unpaid');
                    }}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm bg-white"
                  >
                    <option value="paid">Paid Campaign</option>
                    <option value="free">Free Campaign</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Campaign Fee ({currency})</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    disabled={billingType === 'free'}
                    value={billingType === 'free' ? 0 : campaignFee}
                    onChange={(e) => {
                      setCampaignFee(Number(e.target.value));
                      setPaymentStatus('unpaid');
                    }}
                    className="w-full px-3 py-2 rounded-[6px] border border-slate-300 text-xs sm:text-sm disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ad Payment Status</label>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1.5 rounded-[5px] border text-xs font-bold ${
                        billingType === 'free' || paymentStatus === 'verified_paid'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {billingType === 'free' ? 'Free · Not required' : (paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid')}
                    </span>
                    {billingType === 'paid' && (
                      <button
                        type="button"
                        onClick={() => setIsPaymentModalOpen(true)}
                        className="px-3 py-1.5 rounded-[6px] border border-slate-300 hover:border-orange-400 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Review Payment
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-[6px] bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Ad payments are stored separately in Digital Marketing Revenue and never mixed with weekly ৳5 platform fee settlements.</span>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-5 py-4 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSubTab('manage')}
                className="px-4 py-2 rounded-[7px] border border-slate-200 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting || !selectedOffer || !campaignName.trim()}
                  onClick={() => handleSaveCampaign('draft')}
                  className="px-4 py-2 rounded-[7px] border border-slate-200 bg-white hover:border-orange-400 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={submitting || !isLaunchReady}
                  onClick={() => setIsReviewLaunchOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7px] bg-[#f76b00] hover:bg-[#e05d00] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {deliveryType === 'now' ? <Send className="w-3.5 h-3.5" /> : <CalendarDays className="w-3.5 h-3.5" />}
                  <span>
                    {deliveryType === 'now'
                      ? 'Send Notification'
                      : deliveryType === 'approval'
                      ? 'Save for Approval'
                      : 'Schedule Campaign'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Live Preview & Summary Column */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-[10px] overflow-hidden divide-y divide-slate-200 xl:sticky xl:top-4">
            <div className="px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#f76b00]" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Live Preview</h3>
                  <p className="text-xs text-slate-500">Customer mobile notification &amp; summary</p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-[5px] bg-slate-100 text-slate-600 text-xs font-bold">
                {contentLang === 'en' ? 'English' : 'বাংলা'}
              </span>
            </div>

            {/* OS Push Tray Preview */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                <Smartphone className="w-4 h-4 text-[#f76b00]" />
                <span>Push Notification Preview</span>
              </div>
              <div className="p-3 rounded-[10px] bg-slate-100 border border-slate-200">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <strong className="text-base text-slate-800">{displayPreviewTime}</strong>
                  <span>Notification tray · Preview</span>
                </div>
                <div className="p-3 rounded-[9px] bg-white border border-slate-200 shadow-xs">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5">
                    <span className="w-5 h-5 rounded-[4px] bg-[#ff7900] text-white grid place-items-center">
                      <Utensils className="w-3 h-3" />
                    </span>
                    <strong className="text-slate-800">PhoneMenu</strong>
                    <span className="ml-auto">now</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 truncate">
                        {activeContent.title || 'Notification title'}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug line-clamp-2">
                        {activeContent.message || 'Notification message'}
                      </p>
                    </div>
                    {selectedOffer?.image && (
                      <img
                        src={resolveMediaUrl(selectedOffer.image, '/Food.gif')}
                        alt={selectedOffer.title}
                        className="w-12 h-12 rounded-[6px] object-cover shrink-0 bg-slate-900"
                      />
                    )}
                  </div>
                  <div className="text-xs font-bold text-[#bf4d00] mt-2">
                    {activeContent.cta || 'View Offer'}
                  </div>
                </div>
              </div>
            </div>

            {/* In-App Notification Preview */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                <Bell className="w-4 h-4 text-[#f76b00]" />
                <span>In-App Notification Preview</span>
              </div>
              <div className="p-3 rounded-[12px] bg-[#0d1018] text-slate-100 border border-slate-700">
                <div className="flex justify-between text-xs text-slate-400 mb-2">
                  <span>{displayPreviewTime}</span>
                  <span>PhoneMenu Live</span>
                </div>
                <div className="p-2.5 rounded-[8px] bg-[#1b160f] border border-[#8d641a] flex items-center gap-2.5">
                  {selectedOffer?.image && (
                    <img
                      src={resolveMediaUrl(selectedOffer.image, '/Food.gif')}
                      alt={selectedOffer.title}
                      className="w-12 h-12 rounded-[6px] object-cover shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-amber-400 truncate">
                      {selectedRestaurant?.name || 'Restaurant'}
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {activeContent.title || 'Notification title'}
                    </div>
                    <div className="text-xs text-slate-300 line-clamp-2 mt-0.5">
                      {activeContent.message || 'Notification message'}
                    </div>
                    <div className="text-xs font-bold text-amber-400 mt-1">
                      {activeContent.cta || 'View Offer'} →
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Summary */}
            <div className="p-4 space-y-2 text-sm">
              <div className="font-extrabold text-slate-900 mb-1">Campaign Summary</div>
              <div className="flex justify-between"><span className="text-slate-500">Restaurant</span><strong>{selectedRestaurant?.name || '—'}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Selected Offer</span><strong className="truncate max-w-[60%]">{selectedOffer?.title || 'None'}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Target Audience</span><strong>{TARGET_LABELS[audienceTarget]}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Eligible Recipients</span><strong>{estimatedAudienceCount.toLocaleString('en-US')}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Delivery Time</span><strong>{deliveryType === 'now' ? 'Immediately' : deliveryType === 'approval' ? 'After Approval' : formatScheduleDisplay(scheduledDate, scheduledTime)}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Frequency Guard</span><strong>{frequencyLimit} / user / 24h</strong></div>
              <div className="border-t border-slate-200 my-1.5" />
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Campaign Fee</span>
                <strong className="text-base font-extrabold text-[#bf4d00]">
                  {currency}{(billingType === 'free' ? 0 : Number(campaignFee || 0)).toFixed(2)}
                </strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Payment Status</span>
                <strong className={billingType === 'free' || paymentStatus === 'verified_paid' ? 'text-emerald-700' : 'text-amber-700'}>
                  {billingType === 'free' ? 'Free (Not required)' : paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'}
                </strong>
              </div>
            </div>
          </div>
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
                <p className="text-sm text-slate-500">Search, monitor, schedule, pause and track notification campaign engagement.</p>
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
                    <th className="px-3.5 py-3">Restaurant / Campaign ID</th>
                    <th className="px-3.5 py-3">Selected Offer</th>
                    <th className="px-3.5 py-3">Target / Audience</th>
                    <th className="px-3.5 py-3">Scheduled Time</th>
                    <th className="px-3.5 py-3">Sent</th>
                    <th className="px-3.5 py-3">Delivered</th>
                    <th className="px-3.5 py-3">Clicks</th>
                    <th className="px-3.5 py-3">Failed</th>
                    <th className="px-3.5 py-3">CTR</th>
                    <th className="px-3.5 py-3">Fee / Payment</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {loadingOverview ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                        Loading notification campaigns from Supabase...
                      </td>
                    </tr>
                  ) : filteredCampaigns.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                        No notification campaigns found. Click <strong>Create Notification Campaign</strong> to launch one.
                      </td>
                    </tr>
                  ) : (
                    filteredCampaigns.map(c => {
                      const isScheduledRow = c.status === 'Scheduled';
                      const liveCountdown = isScheduledRow ? formatLiveCountdown(c.scheduledDate, c.scheduledTime, nowTick) : null;
                      return (
                      <tr
                        key={c.id}
                        className={
                          isScheduledRow
                            ? 'bg-sky-50/90 hover:bg-sky-100/80 border-l-4 border-l-sky-500 transition-colors'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-slate-900">{c.restaurantName}</div>
                          <div className="text-xs text-slate-600">{c.id}</div>
                        </td>
                        <td className="px-3.5 py-3 font-medium text-slate-800 max-w-[170px] truncate">
                          {c.offerSnapshot?.title || 'Unavailable'}
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-slate-900 tabular-nums">{(c.metrics?.targetRecipients || 0).toLocaleString('en-US')}</div>
                          <div className="text-xs text-slate-600">{TARGET_LABELS[c.audienceTarget] || 'All Followers'}</div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-slate-700">
                          <div className="text-xs sm:text-[13px] font-medium">{formatScheduleDisplay(c.scheduledDate, c.scheduledTime)}</div>
                          {liveCountdown && (
                            <div className="text-xs font-bold text-sky-700 tabular-nums mt-0.5">
                              ⏱ {liveCountdown}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-bold tabular-nums">{(c.metrics?.sent || 0).toLocaleString('en-US')}</td>
                        <td className="px-3.5 py-3 tabular-nums text-slate-600">
                          {c.metrics?.delivered === null || c.metrics?.delivered === undefined ? 'N/A' : c.metrics.delivered.toLocaleString('en-US')}
                        </td>
                        <td className="px-3.5 py-3 font-bold tabular-nums">{(c.metrics?.clicks || 0).toLocaleString('en-US')}</td>
                        <td className="px-3.5 py-3 tabular-nums text-rose-600">{(c.metrics?.failed || 0).toLocaleString('en-US')}</td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900">{c.ctr !== null ? `${c.ctr}%` : '—'}</div>
                          <div className="text-xs text-slate-500">{c.metrics?.sent ? c.ctrType.replace(' CTR', '') : '—'}</div>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 tabular-nums">
                            {c.restaurantCurrency}{Number(c.campaignFee || 0).toFixed(2)}
                          </div>
                          <div className={`text-xs font-bold ${c.billingType === 'free' || c.paymentStatus === 'verified_paid' ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {c.billingType === 'free' ? 'Free' : (c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid')}
                          </div>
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
                            {c.status === 'Sending' && (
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

            <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Showing {filteredCampaigns.length} of {(overview.campaigns || []).length} notification campaigns</span>
              <span>Timezone: {DEFAULT_TIMEZONE}</span>
            </div>
          </div>

          {/* Metric Definitions Box */}
          <div className="bg-white border border-slate-200 rounded-[10px] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-bold text-slate-900">Sent &amp; Failed / Skipped</div>
              <p className="text-slate-500 mt-1">Sent = accepted by PhoneMenu Push Engine. Skipped = filtered out by frequency guard, opt-out, or duplicate idempotency.</p>
            </div>
            <div>
              <div className="font-bold text-slate-900">Opened / Offer Views (Unique Token)</div>
              <p className="text-slate-500 mt-1">Each customer notification carries a unique cryptographically bound token. Both Opened &amp; Offer Views increment +1 once when the customer lands on the offer modal.</p>
            </div>
            <div>
              <div className="font-bold text-slate-900">Unique Clicks &amp; Notification CTR</div>
              <p className="text-slate-500 mt-1">Unique Clicks ÷ Confirmed Deliveries (or Sent-based CTR when provider delivery webhook is unavailable).</p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: NOTIFICATION CAMPAIGN PERFORMANCE (Step 08)                 */}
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
        const unconfirmed = known ? Math.max(0, sent - delivered) : sent;
        const remaining = Math.max(0, target - sent - failed - skipped);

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
                {c.status === 'Sending' && (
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
                {['Draft', 'Scheduled', 'Awaiting Approval', 'Sending', 'Paused'].includes(c.status) && (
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
                ['Campaign Status', c.status, null],
                ['Target Audience', TARGET_LABELS[c.audienceTarget] || 'All Followers', null],
                ['Delivery Time', formatScheduleDisplay(c.scheduledDate, c.scheduledTime), c.status === 'Scheduled' ? formatLiveCountdown(c.scheduledDate, c.scheduledTime, nowTick) : null],
                ['Campaign Fee', `${c.restaurantCurrency}${Number(c.campaignFee || 0).toFixed(2)}`, null],
                ['Payment Status', c.billingType === 'free' ? 'Free' : (c.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Unpaid'), null],
                ['Frequency Guard', c.frequencyLimit === 0 ? 'Unlimited / No Guard' : `${c.frequencyLimit || 1} / user / 24h`, null]
              ].map(([k, v, subLive]) => (
                <div key={k} className={`p-3 rounded-[8px] border ${subLive ? 'bg-sky-50/70 border-sky-200' : 'bg-white border-slate-200'}`}>
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className="text-sm font-bold text-slate-900 mt-1 truncate">{v}</div>
                  {subLive && <div className="text-xs font-bold text-sky-700 tabular-nums mt-0.5">⏱ {subLive}</div>}
                </div>
              ))}
            </div>

            {/* Overview KPI Cards + Progress Bars */}
            <div className="bg-white border border-slate-200 rounded-[10px] p-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                {[
                  ['Target Recipients', target.toLocaleString('en-US'), 'Estimated eligible', false],
                  ['Total Sent', sent.toLocaleString('en-US'), 'Accepted by push engine', false],
                  ['Delivered', known ? delivered.toLocaleString('en-US') : 'N/A', known ? 'Confirmed device delivery' : 'Not available', false],
                  ['Failed to Send', failed.toLocaleString('en-US'), 'Permanent send failures', false],
                  ['Unique Clicks', clicks.toLocaleString('en-US'), 'Notification interactions', false],
                  [c.ctrType || 'Notification CTR', c.ctr !== null ? `${c.ctr}%` : '—', 'Unique clicks / sent', true]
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Notification Performance</h4>
                  {[
                    ['Target Recipients', target, 'Eligible audience at dispatch', 'bg-slate-500'],
                    ['Sent', sent, 'Accepted by PhoneMenu Push Engine', 'bg-sky-600'],
                    ['Unique Clicks', clicks, 'Token-deduplicated click events', 'bg-[#f76b00]'],
                    ['Opened / Offer Views', offerViews, 'Token-verified offer modal landings', 'bg-violet-600']
                  ].map(([title, val, sub, color]) => {
                    const w = target > 0 ? Math.min(100, Math.round((val / target) * 100)) : 0;
                    return (
                      <div key={title}>
                        <div className="flex justify-between text-sm font-bold text-slate-800">
                          <span>{title}</span>
                          <span className="tabular-nums">{val.toLocaleString('en-US')}</span>
                        </div>
                        <div className="text-xs text-slate-500 mb-1">{sub}</div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full ${color}`} style={{ width: `${w}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">Delivery Status Breakdown</h4>
                  <div className="p-4 rounded-[8px] bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
                    <div className="flex justify-between"><span className="text-slate-600">Confirmed Delivered</span><strong>{known ? delivered.toLocaleString('en-US') : 'N/A'}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-600">{known ? 'Unconfirmed' : 'Sent · Delivery tracking unavailable'}</span><strong>{unconfirmed.toLocaleString('en-US')}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-600">Failed</span><strong className="text-rose-600">{failed.toLocaleString('en-US')}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-600">Skipped (Frequency Guard / Unfollowed)</span><strong>{skipped.toLocaleString('en-US')}</strong></div>
                    <div className="flex justify-between"><span className="text-slate-600">Remaining</span><strong>{remaining.toLocaleString('en-US')}</strong></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Offer & Engagement Card (Never shows N/A for Opened!) */}
            <div className="bg-white border border-slate-200 rounded-[10px] p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-slate-900">Offer &amp; Engagement</h4>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <img
                  src={resolveMediaUrl(c.offerSnapshot?.image, '/Food.gif')}
                  alt={c.offerSnapshot?.title || 'Offer'}
                  className="w-24 h-20 rounded-[8px] object-cover bg-slate-900 shrink-0"
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <div className="text-base font-extrabold text-slate-900">{c.offerSnapshot?.title || 'Offer'}</div>
                    <div className="text-sm text-slate-500">
                      {c.restaurantName} · {c.restaurantCurrency}{Number(c.offerSnapshot?.price || 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div>
                      <div className="text-xs text-slate-500">Opened</div>
                      <div className="text-lg font-extrabold text-slate-900 tabular-nums">{opened.toLocaleString('en-US')}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Offer Views</div>
                      <div className="text-lg font-extrabold text-slate-900 tabular-nums">{offerViews.toLocaleString('en-US')}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Skipped Recipients</div>
                      <div className="text-lg font-extrabold text-slate-900 tabular-nums">{skipped.toLocaleString('en-US')}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-[7px] bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  Unique token-based engagement tracking: <strong>Opened</strong> and <strong>Offer Views</strong> both increment +1 once when a customer clicks the notification and lands on this offer modal with a valid token. Repeat refreshes do not duplicate counts.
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
                <span className="text-slate-600 font-semibold">Notification Campaign Fee</span>
                <strong className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {currency}{Number(campaignFee || 0).toFixed(2)}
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
                  placeholder="Verified bKash payment from restaurant owner"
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
              <p className="text-slate-500 mb-2">Confirm the selected Featured Offer and eligible follower audience before dispatching.</p>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Restaurant</span><strong>{selectedRestaurant?.name}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Offer</span><strong>{selectedOffer?.title}</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Audience</span><strong>{estimatedAudienceCount.toLocaleString('en-US')} eligible followers</strong></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Delivery</span><strong>{deliveryType === 'now' ? 'Send Now' : deliveryType === 'approval' ? 'After Approval' : formatScheduleDisplay(scheduledDate, scheduledTime)}</strong></div>
              <div className="flex justify-between py-1"><span className="text-slate-500">Campaign Fee</span><strong className="text-emerald-700">{currency}{(billingType === 'free' ? 0 : Number(campaignFee || 0)).toFixed(2)}</strong></div>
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
                <span>
                  {submitting
                    ? 'Processing...'
                    : deliveryType === 'now'
                    ? 'Confirm & Send'
                    : deliveryType === 'approval'
                    ? 'Confirm Approval Request'
                    : 'Confirm Schedule'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
