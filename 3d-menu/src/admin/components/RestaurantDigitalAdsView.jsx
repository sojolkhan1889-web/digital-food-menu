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
  MessageSquare,
  ClipboardList,
  Zap,
  Activity,
  Headphones,
  Wallet
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import {
  DEFAULT_TIMEZONE,
  getDateKeyInTimezone
} from '../super/digitalMarketingService';
import {
  getRestaurantDigitalAdsOverview,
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
  const [snapshotRange, setSnapshotRange] = useState('all'); // 'today' | '7d' | '30d' | 'all'

  // Modals
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestSuccessRecord, setRequestSuccessRecord] = useState(null);
  const [detailsCampaign, setDetailsCampaign] = useState(null);
  const [detailsRequest, setDetailsRequest] = useState(null);

  // Request Modal Form State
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
  const [reqNotes, setReqNotes] = useState('');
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

    return () => {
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

  const openRequestModal = (channel = 'more_offers') => {
    setReqChannel(channel);
    setRequestSuccessRecord(null);
    setReqError('');
    const firstSlider = activePublishedSliders[0] || null;
    setSelectedSliderIds(firstSlider ? [String(firstSlider.id)] : []);
    setReqCampaignName(
      firstSlider
        ? `${firstSlider.title} Promo`
        : `${restaurantName} Special Offer`
    );
    setReqStartDate(getDateKeyInTimezone(DEFAULT_TIMEZONE));
    setReqDurationDays(channel === 'notification' ? 1 : 7);
    const defaultDaily = channel === 'notification'
      ? convertBdtAmount(300, currency)
      : Math.max(minDailyBudget, convertBdtAmount(500, currency));
    setReqDailyBudget(String(defaultDaily));
    setReqPricingMode('custom');
    setReqPackageId(null);
    setReqSendTime('18:00');
    setReqAudienceTarget('native');
    setReqNotes('');
    setIsRequestModalOpen(true);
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
    if (reqChannel === 'notification') return Math.max(0, Number(reqDailyBudget || 0));
    if (reqPricingMode === 'package' && selectedPackage) {
      return Math.max(0, Number(selectedPackage.price || 0));
    }
    return Math.max(0, Number(customBudgetMetrics.totalFee || 0));
  }, [reqChannel, reqDailyBudget, reqPricingMode, selectedPackage, customBudgetMetrics]);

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

    setReqSubmitting(true);
    try {
      const saved = await submitAdRequest({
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
        audienceTarget: reqAudienceTarget,
        dailyBudget: reqChannel === 'more_offers' && reqPricingMode === 'package' && selectedPackage
          ? Math.round(Number(selectedPackage.price || 0) / Math.max(1, Number(selectedPackage.durationDays || 1)))
          : Number(reqDailyBudget || 0),
        pricingMode: reqChannel === 'more_offers' ? reqPricingMode : 'custom',
        packageId: reqChannel === 'more_offers' && selectedPackage ? selectedPackage.id : null,
        packageName: reqChannel === 'more_offers' && selectedPackage ? selectedPackage.name : '',
        estimatedBudgetOverride: estimatedBudget,
        estimatedImpressions: reqChannel === 'more_offers'
          ? (selectedPackage ? Number(selectedPackage.impressionsLimit || 0) : customBudgetMetrics.totalImpressions)
          : null,
        notes: reqNotes,
        mode
      });
      await loadData(true, true);
      if (mode === 'submit') {
        setRequestSuccessRecord(saved);
      } else {
        setIsRequestModalOpen(false);
      }
    } catch (err) {
      setReqError(err?.message || 'Could not submit request. Please try again.');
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

  return (
    <div className="space-y-5">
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
        {[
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
        ].map(card => {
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
                filteredCampaigns.map(c => {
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
            filteredCampaigns.map(c => (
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
                overview.requests.map(req => (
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
                      {req.currency}{Number(req.estimatedBudget || 0).toLocaleString('en-US')}
                    </td>
                    <td className={`px-4 py-3.5 text-xs whitespace-nowrap ${mutedText}`}>
                      {formatSubmittedDateTime(req.submittedAt || req.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${REQUEST_STATUS_STYLE[req.status] || REQUEST_STATUS_STYLE['Pending Approval']}`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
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
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: REQUEST NEW AD MODAL (EXACT DESIGN MATCH TO IMAGE 2)       */}
      {/* =================================================================== */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-[2px]">
          <div
            ref={modalScrollRef}
            className={`w-[96vw] max-w-[1380px] max-h-[97vh] overflow-y-auto rounded-[22px] border shadow-2xl ${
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
                onClick={() => setIsRequestModalOpen(false)}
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
                    Your ad request (<strong>{requestSuccessRecord.id}</strong>) has been sent to PhoneMenu. You will be notified once your request is reviewed and approved.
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
                          <span className="w-6 h-6 rounded-[8px] bg-[#FFEBD9] dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 text-xs font-extrabold grid place-items-center">
                            1
                          </span>
                          <span className="text-sm sm:text-[15px] font-extrabold">Choose Ad Channel</span>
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
                            className={`relative p-3.5 rounded-[14px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                              reqChannel === 'more_offers'
                                ? isDark
                                  ? 'border-[#F97316] bg-orange-950/25 shadow-xs'
                                  : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                : isDark
                                  ? 'border-slate-700/90 bg-slate-900/40 hover:border-slate-600'
                                  : 'border-slate-200/90 bg-white hover:border-slate-300'
                            }`}
                          >
                            <Layers className="w-6 h-6 text-[#F97316] shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-xs sm:text-[13px] font-extrabold leading-snug whitespace-nowrap">More Offers Ad</div>
                              <div className={`text-[11px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Show your offer in More Offers.</div>
                            </div>
                            <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                              reqChannel === 'more_offers'
                                ? 'bg-[#F97316] text-white shadow-2xs'
                                : 'border border-slate-300 dark:border-slate-600'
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
                              setReqDailyBudget(String(convertBdtAmount(300, currency)));
                              if (selectedSliderIds.length > 1) {
                                setSelectedSliderIds([selectedSliderIds[0]]);
                              }
                            }}
                            className={`relative p-3.5 rounded-[14px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                              reqChannel === 'notification'
                                ? isDark
                                  ? 'border-[#F97316] bg-orange-950/25 shadow-xs'
                                  : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                : isDark
                                  ? 'border-slate-700/90 bg-slate-900/40 hover:border-slate-600'
                                  : 'border-slate-200/90 bg-white hover:border-slate-300'
                            }`}
                          >
                            <Bell className="w-6 h-6 text-[#F97316] shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-xs sm:text-[13px] font-extrabold leading-snug whitespace-nowrap">Notification Ad</div>
                              <div className={`text-[11px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Send your offer to followers.</div>
                            </div>
                            <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                              reqChannel === 'notification'
                                ? 'bg-[#F97316] text-white shadow-2xs'
                                : 'border border-slate-300 dark:border-slate-600'
                            }`}>
                              {reqChannel === 'notification' && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>

                          {/* Banner Ad (Coming Soon) */}
                          <button
                            type="button"
                            onClick={() => setReqError('Banner Ads channel is coming soon — please select More Offers Ad or Notification Ad.')}
                            className={`relative p-3.5 rounded-[14px] border text-left transition-all flex items-center gap-3 opacity-80 cursor-not-allowed ${
                              isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200/90 bg-white'
                            }`}
                            title="Banner Ads — Coming Soon"
                          >
                            <ImageIcon className="w-6 h-6 text-[#F97316] shrink-0" />
                            <div className="min-w-0 flex-1 pr-5">
                              <div className="text-xs sm:text-[13px] font-extrabold leading-snug whitespace-nowrap">Banner Ad</div>
                              <div className={`text-[11px] mt-0.5 leading-snug whitespace-nowrap ${mutedText}`}>Banner across PhoneMenu.</div>
                            </div>
                            <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600" />
                          </button>
                        </div>
                      </div>

                      {/* Step 2: Select Promotion Item */}
                      <div className={`pb-5 border-b space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-[8px] bg-[#FFEBD9] dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 text-xs font-extrabold grid place-items-center">
                              2
                            </span>
                            <span className="text-base sm:text-[17px] font-extrabold">Select Promotion Item</span>
                          </div>
                          {reqChannel === 'more_offers' && activePublishedSliders.length > 1 && (
                            <span className={`text-xs font-medium ${mutedText}`}>Tap to select one or multiple offers</span>
                          )}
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
                                  className={`relative p-3 rounded-[14px] border flex items-center gap-3 text-left transition-all cursor-pointer ${
                                    isPicked
                                      ? isDark
                                        ? 'border-[#F97316] bg-orange-950/25 shadow-xs'
                                        : 'border-[1.5px] border-[#F97316] bg-[#FFF9F3] shadow-[0_2px_10px_rgba(249,115,22,0.08)]'
                                      : isDark
                                        ? 'border-slate-700/90 bg-slate-900/40 hover:border-slate-600'
                                        : 'border-slate-200/90 bg-white hover:border-slate-300'
                                  }`}
                                >
                                  <img
                                    src={resolveMediaUrl(slide.image, '/Food.gif')}
                                    alt={slide.title}
                                    className="w-15 h-15 rounded-[10px] object-cover bg-slate-900 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1 pr-5">
                                    <div className="text-xs font-extrabold leading-snug line-clamp-2">{slide.title}</div>
                                    <div className="flex items-center gap-2 mt-1.5 whitespace-nowrap">
                                      <span className="text-sm font-black text-[#EA580C] tabular-nums">
                                        {currency}{Number(slide.price || 0).toLocaleString('en-US')}
                                      </span>
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                        Offer
                                      </span>
                                    </div>
                                  </div>
                                  <span className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                    isPicked
                                      ? 'bg-[#F97316] text-white shadow-2xs'
                                      : 'border border-slate-300 dark:border-slate-600'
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
                          <span className="w-6 h-6 rounded-[8px] bg-[#FFEBD9] dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 text-xs font-extrabold grid place-items-center">
                            3
                          </span>
                          <span className="text-sm sm:text-[15px] font-extrabold">Request Details</span>
                        </div>

                        {/* Campaign Name */}
                        <div>
                          <label className="block text-sm font-bold mb-1.5">
                            Campaign Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={reqCampaignName}
                            onChange={e => setReqCampaignName(e.target.value)}
                            placeholder="e.g. Burger Combo Special – Dec"
                            className={`w-full px-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                              isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                            }`}
                          />
                        </div>

                        {/* Preferred Start Date + Run For / Preferred Send Time */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-sm font-bold mb-1.5">
                              {reqChannel === 'notification' ? 'Preferred Sending Date' : 'Preferred Start Date'} <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <CalendarDays className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                              <input
                                type="date"
                                value={reqStartDate}
                                onChange={e => setReqStartDate(e.target.value)}
                                className={`w-full pl-10 pr-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                                  isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                }`}
                              />
                            </div>
                          </div>

                          {reqChannel === 'more_offers' ? (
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
                          ) : (
                            <div>
                              <label className="block text-sm font-bold mb-1.5">
                                Preferred Send Time <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="time"
                                value={reqSendTime}
                                onChange={e => setReqSendTime(e.target.value)}
                                className={`w-full px-3.5 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] ${
                                  isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                }`}
                              />
                            </div>
                          )}
                        </div>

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
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label className="block text-sm font-bold mb-1.5">
                                Daily Budget or Package <span className="text-red-500">*</span>
                              </label>
                              <div className="relative">
                                <Layers className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                                <select
                                  value={(() => {
                                    const nativePresets = BUDGET_PRESETS.map(v => convertBdtAmount(v, currency));
                                    return nativePresets.includes(Number(reqDailyBudget)) ? Number(reqDailyBudget) : nativePresets[0];
                                  })()}
                                  onChange={e => setReqDailyBudget(String(e.target.value))}
                                  className={`w-full appearance-none pl-10 pr-9 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] cursor-pointer ${
                                    isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                  }`}
                                >
                                  {BUDGET_PRESETS.map(val => {
                                    const nativeVal = convertBdtAmount(val, currency);
                                    return (
                                      <option key={val} value={nativeVal}>
                                        {currency}{nativeVal.toLocaleString('en-US')} package
                                      </option>
                                    );
                                  })}
                                </select>
                                <ChevronDown className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                              </div>
                            </div>
                            <div>
                              <label className="block text-sm font-bold mb-1.5">Audience</label>
                              <div className="relative">
                                <select
                                  value={reqAudienceTarget}
                                  onChange={e => setReqAudienceTarget(e.target.value)}
                                  className={`w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-[11px] border text-sm font-semibold focus:outline-none focus:border-[#F97316] cursor-pointer ${
                                    isDark ? 'bg-[#0B0F19] border-slate-700 text-white' : 'bg-slate-50/70 border-slate-200/90 text-slate-900'
                                  }`}
                                >
                                  <option value="native">Native Followers</option>
                                  <option value="all">All Followers (Platform-wide)</option>
                                </select>
                                <ChevronDown className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${mutedText}`} />
                              </div>
                            </div>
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
                          <div className="w-7 h-7 rounded-lg bg-[#FFE8D4] dark:bg-orange-950/70 flex items-center justify-center text-[#EA580C]">
                            <ClipboardList className="w-4 h-4" />
                          </div>
                          <h4 className="text-base font-extrabold">Request Summary</h4>
                        </div>

                        <div className={`px-4 divide-y text-sm ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                          {/* Selected Channel */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <Layers className="w-4 h-4 text-[#F97316]" />
                              Selected Channel
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF2E5] dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-300 font-bold text-xs">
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
                              <span className={`font-semibold text-xs ${mutedText}`}>None selected</span>
                            ) : (
                              <div className="flex items-center gap-2 min-w-0">
                                {selectedOfferObjects[0]?.image && (
                                  <img
                                    src={resolveMediaUrl(selectedOfferObjects[0].image, '/Food.gif')}
                                    alt={selectedOfferObjects[0].title}
                                    className="w-8 h-8 rounded-lg object-cover bg-slate-900 shrink-0"
                                  />
                                )}
                                <span className="font-extrabold text-right text-xs sm:text-[13px] leading-tight line-clamp-2 max-w-[140px]">
                                  {selectedOfferObjects.length === 1
                                    ? selectedOfferObjects[0].title
                                    : `${selectedOfferObjects[0].title} +${selectedOfferObjects.length - 1}`}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Start Date */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <CalendarDays className="w-4 h-4 text-[#F97316]" />
                              Start Date
                            </span>
                            <span className="font-extrabold">{formatSummaryDate(reqStartDate)}</span>
                          </div>

                          {/* Duration / Send Time */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <Clock3 className="w-4 h-4 text-[#F97316]" />
                              {reqChannel === 'notification' ? 'Send Time' : 'Duration'}
                            </span>
                            <span className="font-extrabold">
                              {reqChannel === 'notification' ? reqSendTime : `${effectiveDurationDays} days`}
                            </span>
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
                              {reqChannel === 'more_offers' && (
                                <div className={`text-xs mt-0.5 ${mutedText}`}>
                                  {reqPricingMode === 'package' && selectedPackage
                                    ? `${selectedPackage.name} · Up to ${Number(selectedPackage.impressionsLimit || 0).toLocaleString('en-US')} impr.`
                                    : `(${currency}${Number(reqDailyBudget || 0)} per day × ${reqDurationDays} days)`}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Status */}
                          <div className="py-3 flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-2 ${mutedText}`}>
                              <Activity className="w-4 h-4 text-[#F97316]" />
                              Status
                            </span>
                            {isBelowMinDailyBudget ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-xs font-bold">
                                <span className="w-2 h-2 rounded-full bg-rose-500" />
                                Below Min. Budget
                              </span>
                            ) : selectedOfferObjects.length > 0 && reqCampaignName.trim() ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Ready to Submit
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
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
                            <div key={num} className="flex items-start gap-3 text-sm relative">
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
                                <div className={`text-xs leading-snug mt-0.5 ${mutedText}`}>{desc}</div>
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
                  <button
                    type="button"
                    onClick={() => setIsRequestModalOpen(false)}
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
                    disabled={reqSubmitting}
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
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-[2px]">
          <div className={`w-full max-w-[720px] max-h-[92vh] overflow-y-auto rounded-2xl border shadow-2xl ${cardSurface}`}>
            <div className={`px-5 sm:px-6 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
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

              {/* 4 Core Performance Boxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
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

                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <MousePointerClick className="w-3.5 h-3.5 text-amber-500" />
                    <span>Total Clicks</span>
                  </div>
                  <div className="text-xl font-black tabular-nums mt-2">
                    {Number(detailsCampaign.clicks || 0).toLocaleString('en-US')}
                  </div>
                  <div className={`text-[11px] mt-1 ${mutedText}`}>Valid interactions</div>
                </div>

                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Tag className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>{detailsCampaign.channel === 'notification' ? 'Opened / Views' : 'Offer Views'}</span>
                  </div>
                  <div className="text-xl font-black tabular-nums mt-2">
                    {Number(detailsCampaign.offerViews || 0).toLocaleString('en-US')}
                  </div>
                  <div className={`text-[11px] mt-1 ${mutedText}`}>Offer details opened</div>
                </div>

                <div className={`rounded-xl border p-3.5 ${subSurface}`}>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Click-Through Rate</span>
                  </div>
                  <div className="text-xl font-black tabular-nums mt-2 text-emerald-600">
                    {detailsCampaign.ctr !== null ? `${detailsCampaign.ctr}%` : '—'}
                  </div>
                  <div className={`text-[11px] mt-1 ${mutedText}`}>{detailsCampaign.ctrLabel}</div>
                </div>
              </div>

              {/* Performance Over Time Bar Chart */}
              <div className={`rounded-2xl border p-4 space-y-3 ${subSurface}`}>
                <div className="flex items-center justify-between">
                  <div className="text-xs sm:text-sm font-extrabold">Performance Over Time</div>
                  <div className="flex items-center gap-4 text-[11px]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                      {detailsCampaign.channel === 'more_offers' ? 'Ad Impressions' : 'Notifications Sent'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Offer Views
                    </span>
                  </div>
                </div>

                {(!detailsCampaign.analytics?.dailySeries || detailsCampaign.analytics.dailySeries.length === 0) ? (
                  <div className={`py-8 text-center text-xs ${mutedText}`}>
                    No daily delivery activity yet.
                  </div>
                ) : (() => {
                  const series = detailsCampaign.analytics.dailySeries.slice(-10);
                  const maxVal = Math.max(1, ...series.map(d => Math.max(d.impressions || 0, d.views || 0)));
                  return (
                    <div className="h-40 flex items-end justify-around gap-2 pt-4 px-2 border-b border-slate-200 dark:border-slate-700">
                      {series.map(d => {
                        const impH = Math.max(d.impressions > 0 ? 8 : 0, Math.round(((d.impressions || 0) / maxVal) * 100));
                        const viewH = Math.max(d.views > 0 ? 8 : 0, Math.round(((d.views || 0) / maxVal) * 100));
                        return (
                          <div key={d.dateKey} className="flex-1 flex flex-col items-center gap-1.5 max-w-[54px]">
                            <div className="w-full h-28 flex items-end justify-center gap-1.5">
                              <div
                                className="w-3.5 sm:w-4 rounded-t-md bg-[#F97316] transition-all"
                                style={{ height: `${impH}%` }}
                                title={`${d.impressions} ${detailsCampaign.primaryVolumeLabel}`}
                              />
                              <div
                                className="w-3.5 sm:w-4 rounded-t-md bg-emerald-500 transition-all"
                                style={{ height: `${viewH}%` }}
                                title={`${d.views} Offer Views`}
                              />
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
                    <table className="w-full text-left text-xs">
                      <thead className={`${isDark ? 'text-slate-400' : 'text-slate-500'} border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                        <tr>
                          <th className="px-4 py-2.5">Restaurant</th>
                          <th className="px-4 py-2.5 text-right">Impressions</th>
                          <th className="px-4 py-2.5 text-right">Views</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200/70'}`}>
                        {detailsCampaign.analytics.whereAppeared.map(src => (
                          <tr key={src.restaurantId}>
                            <td className="px-4 py-2.5 font-semibold">{src.name}</td>
                            <td className="px-4 py-2.5 text-right font-bold tabular-nums">{Number(src.impressions || 0).toLocaleString('en-US')}</td>
                            <td className="px-4 py-2.5 text-right font-bold tabular-nums">{Number(src.views || 0).toLocaleString('en-US')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Campaign Information */}
              <div className={`rounded-2xl border p-4 space-y-2 text-xs ${subSurface}`}>
                <div className="text-xs sm:text-sm font-extrabold mb-1">Campaign Information</div>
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
                  <span className={mutedText}>Campaign fee</span>
                  <span className="font-bold tabular-nums">
                    {detailsCampaign.currency}{Number(detailsCampaign.campaignFee || 0).toLocaleString('en-US')}
                    {' · '}
                    <span className={detailsCampaign.paymentStatus === 'verified_paid' ? 'text-emerald-600' : mutedText}>
                      {detailsCampaign.paymentStatus === 'free' ? 'Free' : detailsCampaign.paymentStatus === 'verified_paid' ? 'Verified Paid' : 'Pending'}
                    </span>
                  </span>
                </div>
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
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-[2px]">
          <div className={`w-full max-w-[540px] rounded-2xl border shadow-2xl overflow-hidden ${cardSurface}`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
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
                <span className={mutedText}>Estimated Budget</span>
                <span className="font-extrabold text-[#EA580C]">
                  {detailsRequest.currency}{Number(detailsRequest.estimatedBudget || 0).toLocaleString('en-US')}
                </span>
              </div>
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
