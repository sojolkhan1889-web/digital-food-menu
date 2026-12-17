import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  Bot,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  CheckCircle2,
  Power,
  Store,
  Layers,
  Eye,
  MousePointerClick,
  Activity,
  Clock,
  Sliders,
  Search,
  Info,
  Heart,
  Share2,
  UserPlus,
  HeartPulse,
  Server,
  Database,
  AlertTriangle,
  WifiOff,
  Timer
} from 'lucide-react';
import TablePagination from '../components/TablePagination';
import { fetchDigitalMarketingOverview } from './digitalMarketingService';
import {
  DEFAULT_AD_BOT_SETTINGS,
  fetchAdBotSettings,
  saveAdBotSettings,
  triggerAdBotTick,
  fetchAdBotLogs,
  fetchAdBotLiveHealth,
  resolveEffectiveBotStatusForCampaign
} from './adBotService';

const formatMmSs = (totalSec) => {
  if (totalSec === null || totalSec === undefined || Number.isNaN(Number(totalSec))) return '--:--';
  const s = Math.max(0, Math.floor(Number(totalSec)));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const formatAgeShort = (totalSec) => {
  if (totalSec === null || totalSec === undefined || Number.isNaN(Number(totalSec))) return 'N/A';
  const s = Math.max(0, Math.floor(Number(totalSec)));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s ago`;
};

const buildLiveEcgSegments = (history = []) => {
  if (!history || history.length === 0) return [];
  const slots = 24;
  const width = 360;
  const stepX = width / slots;
  const baseLineY = 28;
  const offset = slots - history.length;

  return history.map((pt, idx) => {
    const slotIdx = offset + idx;
    const x0 = slotIdx * stepX;
    const xMid = x0 + stepX * 0.5;
    const x1 = x0 + stepX;
    if (!pt.healthy) {
      return {
        key: `${pt.ts}_${idx}`,
        color: '#EF4444',
        d: `M ${x0.toFixed(1)} ${baseLineY} L ${xMid.toFixed(1)} 39 L ${x1.toFixed(1)} 39`,
        endX: x1,
        endY: 39,
        healthy: false
      };
    }
    const peakAmp = Math.max(12, Math.min(22, 23 - Math.round((pt.latencyMs || 40) / 45)));
    const qY = baseLineY + 5;
    const rY = baseLineY - peakAmp;
    const sY = baseLineY + 7;
    const xA = x0 + stepX * 0.25;
    const xQ = x0 + stepX * 0.38;
    const xR = x0 + stepX * 0.52;
    const xS = x0 + stepX * 0.66;
    const xB = x0 + stepX * 0.80;
    return {
      key: `${pt.ts}_${idx}`,
      color: pt.stalled ? '#F59E0B' : '#10B981',
      d: `M ${x0.toFixed(1)} ${baseLineY} L ${xA.toFixed(1)} ${baseLineY} L ${xQ.toFixed(1)} ${qY} L ${xR.toFixed(1)} ${rY} L ${xS.toFixed(1)} ${sY} L ${xB.toFixed(1)} ${baseLineY} L ${x1.toFixed(1)} ${baseLineY}`,
      endX: x1,
      endY: baseLineY,
      healthy: true,
      stalled: pt.stalled
    };
  });
};

const formatLogTime = (iso) => {
  if (!iso) return 'Never';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'Asia/Dhaka'
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
};

export default function AdDeliveryBotView({
  restaurants = [],
  onShowToast,
  onNavigateDigitalMarketing
}) {
  const [settings, setSettings] = useState(DEFAULT_AD_BOT_SETTINGS);
  const [formState, setFormState] = useState({
    min_view_rate: 10,
    max_view_rate: 18,
    min_ctr: 5,
    max_ctr: 10,
    min_like_rate: 4,
    max_like_rate: 9,
    min_share_rate: 1.5,
    max_share_rate: 4,
    min_follow_rate: 1,
    max_follow_rate: 3,
    pacing_mode: 'peak_weighted',
    fill_percent_min: 100,
    fill_percent_max: 100
  });
  const [campaigns, setCampaigns] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningTick, setRunningTick] = useState(false);

  const [campaignSearch, setCampaignSearch] = useState('');
  const [campaignPage, setCampaignPage] = useState(1);
  const [restoSearch, setRestoSearch] = useState('');
  const [restoPage, setRestoPage] = useState(1);
  const [logPage, setLogPage] = useState(1);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [liveHealth, setLiveHealth] = useState(null);
  const [pulseHistory, setPulseHistory] = useState([]);
  const [lastOutage, setLastOutage] = useState(null);
  const [countdownSec, setCountdownSec] = useState(null);
  const pageSize = 10;
  const lastCronStartRef = useRef(null);

  const restaurantsRef = useRef(restaurants);
  useEffect(() => {
    restaurantsRef.current = restaurants;
  }, [restaurants]);

  const hasInitializedFormRef = useRef(false);
  const isFormDirtyRef = useRef(false);

  const updateFormField = (field, value) => {
    isFormDirtyRef.current = true;
    setIsFormDirty(true);
    setFormState((s) => ({ ...s, [field]: value }));
  };

  const loadAll = useCallback(
    async (forceRefresh = false) => {
      try {
        const [botCfg, dmOverview, botLogs] = await Promise.all([
          fetchAdBotSettings(),
          fetchDigitalMarketingOverview(restaurantsRef.current, forceRefresh),
          fetchAdBotLogs(60)
        ]);
        setSettings(botCfg);
        if (!hasInitializedFormRef.current || !isFormDirtyRef.current) {
          setFormState({
            min_view_rate: botCfg.min_view_rate,
            max_view_rate: botCfg.max_view_rate,
            min_ctr: botCfg.min_ctr,
            max_ctr: botCfg.max_ctr,
            min_like_rate: botCfg.min_like_rate ?? 4,
            max_like_rate: botCfg.max_like_rate ?? 9,
            min_share_rate: botCfg.min_share_rate ?? 1.5,
            max_share_rate: botCfg.max_share_rate ?? 4,
            min_follow_rate: botCfg.min_follow_rate ?? 1,
            max_follow_rate: botCfg.max_follow_rate ?? 3,
            pacing_mode: botCfg.pacing_mode,
            fill_percent_min: botCfg.fill_percent_min,
            fill_percent_max: botCfg.fill_percent_max
          });
          hasInitializedFormRef.current = true;
        }
        const moreOffersOnly = (dmOverview?.campaigns || []).filter(
          (c) => (c.campaignType || 'more_offers') === 'more_offers'
        );
        setCampaigns(moreOffersOnly);
        setLogs(botLogs || []);
      } catch (err) {
        console.error('Load Ad Bot overview error:', err);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  // Real-time 2-second Live Bot Health & Database Heartbeat Probe
  useEffect(() => {
    let active = true;

    const runProbe = async () => {
      if (!active || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
        return;
      }
      const res = await fetchAdBotLiveHealth(3500);
      if (!active) return;

      setLiveHealth(res);
      if (typeof res.nextCronInSeconds === 'number') {
        setCountdownSec(res.nextCronInSeconds);
      }

      const isConnOk = Boolean(res.reachable && res.dbConnected && res.cronActive && res.lastCronStatus !== 'failed');
      const isStalled = isConnOk && res.secondsSinceLastCron !== null && res.secondsSinceLastCron > 780;

      if (res.lastCronStart && lastCronStartRef.current && res.lastCronStart !== lastCronStartRef.current) {
        loadAll(true);
      }
      if (res.lastCronStart) {
        lastCronStartRef.current = res.lastCronStart;
      }

      setPulseHistory((prev) => {
        const next = [
          ...prev,
          {
            ts: res.checkedAt || new Date().toISOString(),
            healthy: isConnOk,
            stalled: isStalled,
            latencyMs: res.latencyMs
          }
        ];
        return next.length > 24 ? next.slice(next.length - 24) : next;
      });

      if (!isConnOk || isStalled) {
        const reason = !res.reachable
          ? (res.error || 'Database unreachable')
          : !res.cronActive
          ? 'pg_cron job paused or missing'
          : res.lastCronStatus === 'failed'
          ? 'pg_cron tick failed'
          : 'pg_cron overdue (> 13m since last tick)';
        setLastOutage({ at: res.checkedAt || new Date().toISOString(), reason });
      }
    };

    runProbe();
    const probeTimer = setInterval(runProbe, 2000);
    const countdownTimer = setInterval(() => {
      setCountdownSec((prev) => (prev === null ? null : prev > 0 ? prev - 1 : 0));
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runProbe();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      active = false;
      clearInterval(probeTimer);
      clearInterval(countdownTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [loadAll]);

  const handleToggleGlobal = async () => {
    setSaving(true);
    try {
      const next = await saveAdBotSettings({ global_enabled: !settings.global_enabled });
      setSettings(next);
      onShowToast?.(
        next.global_enabled
          ? 'Ad Delivery Bot activated globally (24/7 pg_cron active)'
          : 'Global Ad Delivery Bot paused',
        'success'
      );
    } catch (err) {
      onShowToast?.(err.message || 'Failed to update Global Bot switch', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const next = await saveAdBotSettings({
        min_view_rate: Number(formState.min_view_rate),
        max_view_rate: Number(formState.max_view_rate),
        min_ctr: Number(formState.min_ctr),
        max_ctr: Number(formState.max_ctr),
        min_like_rate: Number(formState.min_like_rate),
        max_like_rate: Number(formState.max_like_rate),
        min_share_rate: Number(formState.min_share_rate),
        max_share_rate: Number(formState.max_share_rate),
        min_follow_rate: Number(formState.min_follow_rate),
        max_follow_rate: Number(formState.max_follow_rate),
        pacing_mode: formState.pacing_mode,
        fill_percent_min: Number(formState.fill_percent_min),
        fill_percent_max: Number(formState.fill_percent_max)
      });
      setSettings(next);
      setFormState({
        min_view_rate: next.min_view_rate,
        max_view_rate: next.max_view_rate,
        min_ctr: next.min_ctr,
        max_ctr: next.max_ctr,
        min_like_rate: next.min_like_rate ?? 4,
        max_like_rate: next.max_like_rate ?? 9,
        min_share_rate: next.min_share_rate ?? 1.5,
        max_share_rate: next.max_share_rate ?? 4,
        min_follow_rate: next.min_follow_rate ?? 1,
        max_follow_rate: next.max_follow_rate ?? 3,
        pacing_mode: next.pacing_mode,
        fill_percent_min: next.fill_percent_min,
        fill_percent_max: next.fill_percent_max
      });
      isFormDirtyRef.current = false;
      setIsFormDirty(false);
      onShowToast?.('Bot Engagement Rates (View, CTR, Like, Share, Follow) & Pacing saved', 'success');
    } catch (err) {
      onShowToast?.(err.message || 'Could not save Bot configuration', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    isFormDirtyRef.current = true;
    setIsFormDirty(true);
    setFormState({
      min_view_rate: DEFAULT_AD_BOT_SETTINGS.min_view_rate,
      max_view_rate: DEFAULT_AD_BOT_SETTINGS.max_view_rate,
      min_ctr: DEFAULT_AD_BOT_SETTINGS.min_ctr,
      max_ctr: DEFAULT_AD_BOT_SETTINGS.max_ctr,
      min_like_rate: DEFAULT_AD_BOT_SETTINGS.min_like_rate,
      max_like_rate: DEFAULT_AD_BOT_SETTINGS.max_like_rate,
      min_share_rate: DEFAULT_AD_BOT_SETTINGS.min_share_rate,
      max_share_rate: DEFAULT_AD_BOT_SETTINGS.max_share_rate,
      min_follow_rate: DEFAULT_AD_BOT_SETTINGS.min_follow_rate,
      max_follow_rate: DEFAULT_AD_BOT_SETTINGS.max_follow_rate,
      pacing_mode: DEFAULT_AD_BOT_SETTINGS.pacing_mode,
      fill_percent_min: DEFAULT_AD_BOT_SETTINGS.fill_percent_min,
      fill_percent_max: DEFAULT_AD_BOT_SETTINGS.fill_percent_max
    });
    onShowToast?.('Default rates loaded into form. Click "Save Bot Settings" to apply.', 'info');
  };

  const handleRunTickNow = async () => {
    if (runningTick) return;
    setRunningTick(true);
    try {
      const res = await triggerAdBotTick(true, 'super_admin_manual');
      await loadAll(true);
      onShowToast?.(
        `Bot tick complete: ${res.processedCampaigns || 0} campaign(s) updated (+${res.totalAddedImpressions || 0} imp, +${res.totalAddedViews || 0} views, +${res.totalAddedClicks || 0} clicks, +${res.totalAddedLikes || 0} likes, +${res.totalAddedShares || 0} shares, +${res.totalAddedFollows || 0} follows)`,
        'success'
      );
    } catch (err) {
      onShowToast?.(err.message || 'Bot tick execution failed', 'error');
    } finally {
      setRunningTick(false);
    }
  };

  const handleSetCampaignOverride = async (campaignId, mode) => {
    const nextOverrides = { ...(settings.campaign_overrides || {}) };
    if (mode === 'inherit') {
      delete nextOverrides[campaignId];
    } else {
      nextOverrides[campaignId] = mode;
    }
    try {
      const updated = await saveAdBotSettings({ campaign_overrides: nextOverrides });
      setSettings(updated);
      onShowToast?.('Campaign bot override updated', 'success');
    } catch (err) {
      onShowToast?.(err.message || 'Could not update campaign override', 'error');
    }
  };

  const handleSetRestaurantOverride = async (restaurantId, mode) => {
    const rid = String(restaurantId);
    const nextOverrides = { ...(settings.restaurant_overrides || {}) };
    if (mode === 'inherit') {
      delete nextOverrides[rid];
    } else {
      nextOverrides[rid] = mode;
    }
    try {
      const updated = await saveAdBotSettings({ restaurant_overrides: nextOverrides });
      setSettings(updated);
      onShowToast?.('Restaurant bot override updated', 'success');
    } catch (err) {
      onShowToast?.(err.message || 'Could not update restaurant override', 'error');
    }
  };

  const kpis = useMemo(() => {
    let runningCount = 0;
    let totalGenuineImp = 0;
    let totalBotImp = 0;
    let todayBotImp = 0;
    let todayGenuineImp = 0;

    campaigns.forEach((c) => {
      if (c.effectiveStatus === 'Running') runningCount += 1;
      totalGenuineImp += Number(c.totalGenuineImpressions || 0);
      totalBotImp += Number(c.totalBotImpressions || 0);
      todayBotImp += Number(c.todayBotImpressions || 0);
      todayGenuineImp += Number(c.todayGenuineImpressions || 0);
    });

    return {
      runningCount,
      totalGenuineImp,
      totalBotImp,
      totalCombinedImp: totalGenuineImp + totalBotImp,
      todayBotImp,
      todayGenuineImp
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = campaignSearch.trim().toLowerCase();
    if (!q) return campaigns;
    return campaigns.filter(
      (c) =>
        String(c.campaignName || '').toLowerCase().includes(q) ||
        String(c.restaurantName || '').toLowerCase().includes(q) ||
        String(c.id || '').toLowerCase().includes(q)
    );
  }, [campaigns, campaignSearch]);

  const pagedCampaigns = useMemo(() => {
    const start = (campaignPage - 1) * pageSize;
    return filteredCampaigns.slice(start, start + pageSize);
  }, [filteredCampaigns, campaignPage]);

  const filteredRestaurants = useMemo(() => {
    const q = restoSearch.trim().toLowerCase();
    if (!q) return restaurants || [];
    const healthVerdict = useMemo(() => {
    if (!liveHealth) return 'CHECKING';
    if (!liveHealth.reachable || !liveHealth.dbConnected || !liveHealth.cronActive || liveHealth.lastCronStatus === 'failed') {
      return 'OFFLINE';
    }
    if (liveHealth.secondsSinceLastCron !== null && liveHealth.secondsSinceLastCron !== undefined && liveHealth.secondsSinceLastCron > 780) {
      return 'STALLED';
    }
    return 'ALIVE';
  }, [liveHealth]);

  const ecgSegments = useMemo(() => buildLiveEcgSegments(pulseHistory), [pulseHistory]);
  const lastPulseSeg = ecgSegments.length > 0 ? ecgSegments[ecgSegments.length - 1] : null;
  const okProbeCount = useMemo(() => pulseHistory.filter((p) => p.healthy).length, [pulseHistory]);

  return (restaurants || []).filter(
      (r) =>
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.slug || '').toLowerCase().includes(q)
    );
  }, [restaurants, restoSearch]);

  const pagedRestaurants = useMemo(() => {
    const start = (restoPage - 1) * pageSize;
    return filteredRestaurants.slice(start, start + pageSize);
  }, [filteredRestaurants, restoPage]);

  const pagedLogs = useMemo(() => {
    const start = (logPage - 1) * pageSize;
    return logs.slice(start, start + pageSize);
  }, [logs, logPage]);

  const campaignNameMap = useMemo(() => {
    const map = new Map();
    campaigns.forEach((c) => map.set(String(c.id), c));
    return map;
  }, [campaigns]);

  const restaurantCampaignCountMap = useMemo(() => {
    const map = new Map();
    campaigns.forEach((c) => {
      if (c.effectiveStatus === 'Running') {
        const rid = String(c.restaurantId);
        map.set(rid, (map.get(rid) || 0) + 1);
      }
    });
    return map;
  }, [campaigns]);

  const healthVerdict = useMemo(() => {
    if (!liveHealth) return 'CHECKING';
    if (!liveHealth.reachable || !liveHealth.dbConnected || !liveHealth.cronActive || liveHealth.lastCronStatus === 'failed') {
      return 'OFFLINE';
    }
    if (liveHealth.secondsSinceLastCron !== null && liveHealth.secondsSinceLastCron !== undefined && liveHealth.secondsSinceLastCron > 780) {
      return 'STALLED';
    }
    return 'ALIVE';
  }, [liveHealth]);

  const ecgSegments = useMemo(() => buildLiveEcgSegments(pulseHistory), [pulseHistory]);
  const lastPulseSeg = ecgSegments.length > 0 ? ecgSegments[ecgSegments.length - 1] : null;
  const okProbeCount = useMemo(() => pulseHistory.filter((p) => p.healthy).length, [pulseHistory]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#EA580C] shrink-0">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Ad Delivery Bot Control Center
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Activity className="w-3.5 h-3.5" />
                <span>24/7 pg_cron (Every 10m)</span>
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Automatically measures genuine customer delivery first and fulfills remaining daily &amp; campaign targets across More Offers ads.
            </p>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Last tick: {formatLogTime(settings.last_run_at)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onNavigateDigitalMarketing && (
            <button
              type="button"
              onClick={onNavigateDigitalMarketing}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Marketing Overview
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleToggleGlobal}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all shadow-xs border ${
              settings.global_enabled
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600'
                : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-800'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>Global Bot: {settings.global_enabled ? 'ACTIVE' : 'PAUSED'}</span>
          </button>

          <button
            type="button"
            disabled={runningTick || loading}
            onClick={handleRunTickNow}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
          >
            {runningTick ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>{runningTick ? 'Running Tick...' : 'Run Bot Tick Now'}</span>
          </button>
        </div>
      </div>

      {/* Live 2-Second Background Bot Health & Connection Monitor Bar */}
      <div
        className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs space-y-3.5 transition-colors ${
          healthVerdict === 'OFFLINE'
            ? 'border-rose-300 ring-1 ring-rose-200'
            : healthVerdict === 'STALLED'
            ? 'border-amber-300 ring-1 ring-amber-200'
            : healthVerdict === 'ALIVE'
            ? 'border-emerald-200'
            : 'border-slate-200'
        }`}
      >
        {/* Monitor Top Row: Real Verdict + DB/VPS Latency + Cron History Dots + Next Tick Countdown */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {healthVerdict === 'ALIVE' ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <span>BOT ALIVE &amp; RUNNING (24/7)</span>
              </span>
            ) : healthVerdict === 'STALLED' ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-xs font-extrabold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                <span>CRON DELAYED (&gt;13m)</span>
              </span>
            ) : healthVerdict === 'OFFLINE' ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-300 text-rose-700 text-xs font-extrabold animate-pulse">
                <WifiOff className="w-3.5 h-3.5 text-rose-600" />
                <span>CONNECTION LOST / BOT STOPPED</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Connecting to Live Monitor...</span>
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700">
              <Database className={`w-3.5 h-3.5 ${liveHealth?.dbConnected ? 'text-emerald-600' : 'text-rose-500'}`} />
              <span>
                VPS DB:{' '}
                {liveHealth?.dbConnected ? `Connected (${liveHealth.latencyMs}ms)` : liveHealth ? 'Disconnected' : 'Checking'}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700">
              <Server className={`w-3.5 h-3.5 ${liveHealth?.cronActive ? 'text-emerald-600' : 'text-rose-500'}`} />
              <span>
                pg_cron: {liveHealth?.cronActive ? `${liveHealth.cronSchedule || '*/10 * * * *'} Active` : liveHealth ? 'Inactive' : '...'}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Last 6 Cron Runs Dots */}
            {Array.isArray(liveHealth?.recentRuns) && liveHealth.recentRuns.length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200" title="Last 6 pg_cron executions on Self-Hosted Postgres">
                <span className="text-[11px] font-bold text-slate-500">Last {liveHealth.recentRuns.length} Runs:</span>
                <div className="flex items-center gap-1">
                  {[...liveHealth.recentRuns].reverse().map((r, i) => (
                    <span
                      key={`${r.startTime}_${i}`}
                      className={`w-2 h-2 rounded-full ${r.status === 'succeeded' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      title={`${formatLogTime(r.startTime)} · ${r.status} (${r.durationMs}ms)`}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono font-bold text-slate-700 text-[11px]">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Last tick: {formatAgeShort(liveHealth?.secondsSinceLastCron)} ({liveHealth?.lastCronDurationMs ?? '--'}ms)
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-200 font-mono font-extrabold text-[#EA580C] text-[11px]">
              <Timer className="w-3.5 h-3.5" />
              <span>Next tick: {formatMmSs(countdownSec)}</span>
            </div>
          </div>
        </div>

        {/* Live Telemetry ECG Heartbeat Strip (Pure 2s Real RPC Pulse — Zero Fake Animation) */}
        <div className="rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex items-center gap-2 shrink-0">
              <HeartPulse
                className={`w-4 h-4 ${
                  healthVerdict === 'OFFLINE'
                    ? 'text-rose-500'
                    : healthVerdict === 'STALLED'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              />
              <div className="leading-tight">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Live Heartbeat
                </div>
                <div className="text-[11px] font-bold text-slate-200">2s Live Probe</div>
              </div>
            </div>

            <div className="flex-1 h-11 min-w-[160px] max-w-[460px] bg-slate-900/80 rounded-lg border border-slate-800/90 px-2 flex items-center overflow-hidden">
              {ecgSegments.length === 0 ? (
                <div className="w-full h-[2px] bg-slate-700/80" />
              ) : (
                <svg viewBox="0 0 360 44" className="w-full h-10 overflow-visible" preserveAspectRatio="none">
                  <line x1="0" y1="28" x2="360" y2="28" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                  {ecgSegments.map((seg) => (
                    <path
                      key={seg.key}
                      d={seg.d}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {lastPulseSeg && (
                    <circle
                      cx={lastPulseSeg.endX}
                      cy={lastPulseSeg.endY}
                      r="3.2"
                      fill={lastPulseSeg.healthy ? (lastPulseSeg.stalled ? '#F59E0B' : '#34D399') : '#F87171'}
                    />
                  )}
                </svg>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono shrink-0">
            <div>
              <span className="text-slate-500">PING: </span>
              <span className={liveHealth?.reachable ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {liveHealth?.latencyMs ? `${liveHealth.latencyMs}ms` : 'ERR'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">PROBES: </span>
              <span className="text-slate-200 font-bold">
                {okProbeCount}/{pulseHistory.length} OK
              </span>
            </div>
            <div>
              <span className="text-slate-500">DHAKA TIME: </span>
              <span className="text-slate-200 font-bold">{liveHealth?.dhakaTime || '--'}</span>
            </div>
          </div>
        </div>

        {/* Live Pacing Insight & Disconnection Alert Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 text-slate-600">
            <Info className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
            <span>
              <strong>Live Pacing Status:</strong>{' '}
              {liveHealth?.pacingSummary || 'Waiting for live telemetry from Self-Hosted Supabase...'}
              {liveHealth?.lastDeliveryAt ? ` (Last non-zero delivery logged: ${formatLogTime(liveHealth.lastDeliveryAt)})` : ''}
            </span>
          </div>

          {lastOutage && (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-[11px] shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>
                Outage detected ({formatLogTime(lastOutage.at)}): {lastOutage.reason}
              </span>
              <button
                type="button"
                onClick={() => setLastOutage(null)}
                className="underline font-bold cursor-pointer ml-1"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Running More Offers Ads</span>
            <Layers className="w-4 h-4 text-[#EA580C]" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {kpis.runningCount}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {campaigns.length} total campaigns tracked
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Total Impressions (Combined)</span>
            <Eye className="w-4 h-4 text-[#EA580C]" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {kpis.totalCombinedImp.toLocaleString('en-US')}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            <span className="text-emerald-600 font-bold">{kpis.totalGenuineImp.toLocaleString('en-US')} Genuine</span>
            {' · '}
            <span className="text-[#EA580C] font-bold">{kpis.totalBotImp.toLocaleString('en-US')} Bot</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Today&apos;s Delivery Split</span>
            <Bot className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-[#EA580C] mt-1 tabular-nums">
            +{(kpis.todayBotImp + kpis.todayGenuineImp).toLocaleString('en-US')}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {kpis.todayGenuineImp.toLocaleString('en-US')} genuine · {kpis.todayBotImp.toLocaleString('en-US')} bot today
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Active Bot Engagement Profile</span>
            <MousePointerClick className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-sm font-extrabold text-slate-900 mt-1.5">
            Views {settings.min_view_rate}%–{settings.max_view_rate}% · CTR {settings.min_ctr}%–{settings.max_ctr}%
          </div>
          <div className="text-[11px] font-bold text-slate-500 mt-1 leading-snug">
            Likes {settings.min_like_rate ?? 4}%–{settings.max_like_rate ?? 9}% · Shares {settings.min_share_rate ?? 1.5}%–{settings.max_share_rate ?? 4}% · Follows {settings.min_follow_rate ?? 1}%–{settings.max_follow_rate ?? 3}%
          </div>
        </div>
      </div>

      {/* Rate & Pacing Settings Card */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Bot View Rate, CTR &amp; Smart Pacing Rules
              </h2>
              <p className="text-xs text-slate-500">
                Bot calculates daily target minus genuine customer impressions/views/clicks, and fills the remaining gap cleanly.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isFormDirty && (
              <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold">
                Unsaved changes
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaults}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#D44E06] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Bot Settings'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">Offer View Rate (%)</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.min_view_rate}
                  onChange={(e) => updateFormField('min_view_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.max_view_rate}
                  onChange={(e) => updateFormField('max_view_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">Click Rate / CTR (%)</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.min_ctr}
                  onChange={(e) => updateFormField('min_ctr', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.max_ctr}
                  onChange={(e) => updateFormField('max_ctr', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800">
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              <span>Like Rate (%) — Def 4–9%</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.min_like_rate}
                  onChange={(e) => updateFormField('min_like_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.max_like_rate}
                  onChange={(e) => updateFormField('max_like_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-50/50 border border-sky-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-800">
              <Share2 className="w-3.5 h-3.5 text-sky-600" />
              <span>Share Rate (%) — Def 1.5–4%</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.min_share_rate}
                  onChange={(e) => updateFormField('min_share_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.max_share_rate}
                  onChange={(e) => updateFormField('max_share_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
              <UserPlus className="w-3.5 h-3.5 text-amber-600" />
              <span>Follow Rate (%) — Def 1–3%</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.min_follow_rate}
                  onChange={(e) => updateFormField('min_follow_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={formState.max_follow_rate}
                  onChange={(e) => updateFormField('max_follow_rate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-extrabold text-slate-700">Daily Target Fill (%)</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Min %</label>
                <input
                  type="number"
                  step="1"
                  min="10"
                  max="100"
                  value={formState.fill_percent_min}
                  onChange={(e) => updateFormField('fill_percent_min', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Max %</label>
                <input
                  type="number"
                  step="1"
                  min="10"
                  max="100"
                  value={formState.fill_percent_max}
                  onChange={(e) => updateFormField('fill_percent_max', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 sm:col-span-2">
            <div className="text-xs font-extrabold text-slate-700">Delivery Pacing Mode</div>
            <select
              value={formState.pacing_mode}
              onChange={(e) => updateFormField('pacing_mode', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900"
            >
              <option value="peak_weighted">Peak Dining Hours + EOD Catch-Up</option>
              <option value="even_24h">Even 24h Spread</option>
            </select>
            <p className="text-[11px] text-slate-500 leading-snug">
              Peak mode delivers ~66% between 11:30 AM – 10:00 PM &amp; catches up by 11:45 PM.
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs text-slate-700 flex items-start gap-2">
          <Info className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
          <span>
            <strong>Genuine First Guarantee:</strong> Genuine customer impressions, offer views, clicks, likes, shares, and follows are always subtracted first before adding bot pacing. Combined totals update More Offers cards &amp; analytics modals; bot follows stay isolated in campaign analytics without adding synthetic push rows.
          </span>
        </div>
      </form>

      {/* Campaigns Audit & Override Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              More Offers Campaigns — Genuine vs Bot Audit &amp; Overrides
            </h2>
            <p className="text-xs text-slate-500">
              Override bot activation per campaign (`Global`, `Force ON`, or `Force OFF`).
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={campaignSearch}
              onChange={(e) => {
                setCampaignSearch(e.target.value);
                setCampaignPage(1);
              }}
              placeholder="Search campaign or restaurant..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Campaign / Restaurant</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Today / Limit</th>
                <th className="py-3 px-3">Genuine vs Bot (Total)</th>
                <th className="py-3 px-3">Views / Clicks / CTR</th>
                <th className="py-3 px-3">Likes / Shares / Follows</th>
                <th className="py-3 px-4 text-right">Campaign Bot Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No More Offers campaigns found.
                  </td>
                </tr>
              ) : (
                pagedCampaigns.map((c) => {
                  const eff = resolveEffectiveBotStatusForCampaign(c, settings);
                  const ovVal = settings.campaign_overrides?.[c.id] || 'inherit';
                  const dailyLim = Math.max(1, Number(c.dailyImpressionLimit || 1));

                  const healthVerdict = useMemo(() => {
    if (!liveHealth) return 'CHECKING';
    if (!liveHealth.reachable || !liveHealth.dbConnected || !liveHealth.cronActive || liveHealth.lastCronStatus === 'failed') {
      return 'OFFLINE';
    }
    if (liveHealth.secondsSinceLastCron !== null && liveHealth.secondsSinceLastCron !== undefined && liveHealth.secondsSinceLastCron > 780) {
      return 'STALLED';
    }
    return 'ALIVE';
  }, [liveHealth]);

  const ecgSegments = useMemo(() => buildLiveEcgSegments(pulseHistory), [pulseHistory]);
  const lastPulseSeg = ecgSegments.length > 0 ? ecgSegments[ecgSegments.length - 1] : null;
  const okProbeCount = useMemo(() => pulseHistory.filter((p) => p.healthy).length, [pulseHistory]);

  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900">{c.campaignName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {c.restaurantName} · <span className="font-mono">{c.id}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            c.effectiveStatus === 'Running'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : c.effectiveStatus === 'Completed'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {c.effectiveStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">
                        {c.todayImpressions} / {dailyLim}
                        <div className="text-[10.5px] font-normal text-slate-500">
                          {c.startDate} → {c.endDate}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-extrabold text-slate-900">
                          Total: {Number(c.totalImpressions || 0).toLocaleString('en-US')}
                        </div>
                        <div className="text-[11px] mt-0.5">
                          <span className="text-emerald-600 font-bold">
                            Genuine {c.totalGenuineImpressions || 0}
                          </span>
                          {' · '}
                          <span className="text-[#EA580C] font-bold">
                            Bot {c.totalBotImpressions || 0}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <div>
                          Views: <strong>{c.totalViews || 0}</strong> · Clicks: <strong>{c.totalClicks || 0}</strong>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          CTR: <strong>{c.ctr !== null ? `${c.ctr}%` : '0%'}</strong>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div>
                          <span className="text-rose-600 font-bold">♥ {c.totalLikes || 0}</span>
                          {' · '}
                          <span className="text-sky-600 font-bold">↗ {c.totalShares || 0}</span>
                          {' · '}
                          <span className="text-amber-700 font-bold">+ {c.totalFollows || 0}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-500 mt-0.5">
                          Real ({c.totalGenuineLikes || 0}/{c.totalGenuineShares || 0}/{c.totalGenuineFollows || 0}) · Bot ({c.totalBotLikes || 0}/{c.totalBotShares || 0}/{c.totalBotFollows || 0})
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${
                              eff.enabled
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {eff.enabled ? 'BOT ON' : 'BOT OFF'}
                          </span>
                          <select
                            value={ovVal}
                            onChange={(e) => handleSetCampaignOverride(c.id, e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                          >
                            <option value="inherit">Follow Restaurant/Global</option>
                            <option value="on">Force ON</option>
                            <option value="off">Force OFF</option>
                          </select>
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
          totalItems={filteredCampaigns.length}
          currentPage={campaignPage}
          pageSize={pageSize}
          onPageChange={setCampaignPage}
          itemLabel="campaigns"
        />
      </div>

      {/* Restaurant-Wise Bot Control Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Restaurant-Wise Bot Control
              </h2>
              <p className="text-xs text-slate-500">
                Enable or disable Ad Delivery Bot independently for specific restaurants.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={restoSearch}
              onChange={(e) => {
                setRestoSearch(e.target.value);
                setRestoPage(1);
              }}
              placeholder="Search restaurant..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Restaurant</th>
                <th className="py-3 px-3">Running More Offers Ads</th>
                <th className="py-3 px-3">Effective Bot State</th>
                <th className="py-3 px-4 text-right">Override Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedRestaurants.map((r) => {
                const rid = String(r.id);
                const ov = settings.restaurant_overrides?.[rid] || 'inherit';
                const effOn =
                  ov === 'on' ? true : ov === 'off' ? false : Boolean(settings.global_enabled);
                const activeAdsCount = restaurantCampaignCountMap.get(rid) || 0;

                const healthVerdict = useMemo(() => {
    if (!liveHealth) return 'CHECKING';
    if (!liveHealth.reachable || !liveHealth.dbConnected || !liveHealth.cronActive || liveHealth.lastCronStatus === 'failed') {
      return 'OFFLINE';
    }
    if (liveHealth.secondsSinceLastCron !== null && liveHealth.secondsSinceLastCron !== undefined && liveHealth.secondsSinceLastCron > 780) {
      return 'STALLED';
    }
    return 'ALIVE';
  }, [liveHealth]);

  const ecgSegments = useMemo(() => buildLiveEcgSegments(pulseHistory), [pulseHistory]);
  const lastPulseSeg = ecgSegments.length > 0 ? ecgSegments[ecgSegments.length - 1] : null;
  const okProbeCount = useMemo(() => pulseHistory.filter((p) => p.healthy).length, [pulseHistory]);

  return (
                  <tr key={rid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={r.logo || '/monkey_bhai_logo.png'}
                          alt={r.name}
                          className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-extrabold text-slate-900">{r.name}</div>
                          <div className="text-[11px] text-slate-500">/{r.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-700">
                      {activeAdsCount} running campaign{activeAdsCount === 1 ? '' : 's'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          effOn
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{effOn ? 'Bot Active' : 'Bot Off'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={ov}
                        onChange={(e) => handleSetRestaurantOverride(rid, e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        <option value="inherit">Follow Global ({settings.global_enabled ? 'ON' : 'OFF'})</option>
                        <option value="on">Force ON for Restaurant</option>
                        <option value="off">Force OFF for Restaurant</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={filteredRestaurants.length}
          currentPage={restoPage}
          pageSize={pageSize}
          onPageChange={setRestoPage}
          itemLabel="restaurants"
        />
      </div>

      {/* Recent Bot Delivery Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Recent Ad Bot Delivery Logs
            </h2>
            <p className="text-xs text-slate-500">
              Audit trail of automatic pg_cron and manual bot deliveries (`ad_bot_logs`).
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAll(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Logs</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Time (Dhaka)</th>
                <th className="py-3 px-3">Campaign</th>
                <th className="py-3 px-3">Bot Added</th>
                <th className="py-3 px-3">Today Progress</th>
                <th className="py-3 px-4 text-right">Trigger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No bot delivery logs yet. Activate the bot and click &quot;Run Bot Tick Now&quot; or wait for the 10-minute cron tick.
                  </td>
                </tr>
              ) : (
                pagedLogs.map((log) => {
                  const camp = campaignNameMap.get(String(log.campaign_id));
                  const healthVerdict = useMemo(() => {
    if (!liveHealth) return 'CHECKING';
    if (!liveHealth.reachable || !liveHealth.dbConnected || !liveHealth.cronActive || liveHealth.lastCronStatus === 'failed') {
      return 'OFFLINE';
    }
    if (liveHealth.secondsSinceLastCron !== null && liveHealth.secondsSinceLastCron !== undefined && liveHealth.secondsSinceLastCron > 780) {
      return 'STALLED';
    }
    return 'ALIVE';
  }, [liveHealth]);

  const ecgSegments = useMemo(() => buildLiveEcgSegments(pulseHistory), [pulseHistory]);
  const lastPulseSeg = ecgSegments.length > 0 ? ecgSegments[ecgSegments.length - 1] : null;
  const okProbeCount = useMemo(() => pulseHistory.filter((p) => p.healthy).length, [pulseHistory]);

  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {formatLogTime(log.created_at)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">
                          {camp?.campaignName || log.campaign_id}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {camp?.restaurantName || log.restaurant_id} · {log.date_key}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#EA580C]">
                        <div>
                          +{log.added_impressions} imp · +{log.added_views} views · +{log.added_clicks} clicks
                        </div>
                        <div className="text-[10.5px] text-slate-500 font-semibold mt-0.5">
                          +{log.added_likes || 0} likes · +{log.added_shares || 0} shares · +{log.added_follows || 0} follows
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {log.total_impressions_after} / {log.daily_limit}{' '}
                        <span className="text-[11px] text-emerald-600">
                          ({log.genuine_impressions_at_tick} genuine)
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10.5px]">
                          {log.trigger_source}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={logs.length}
          currentPage={logPage}
          pageSize={pageSize}
          onPageChange={setLogPage}
          itemLabel="log entries"
        />
      </div>
    </div>
  );
}
