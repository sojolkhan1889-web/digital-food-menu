// PhoneMenu 24/7 Ad Delivery Bot Control Service
// Interacts with public.ad_bot_settings, public.ad_bot_logs, and RPC public.run_ad_delivery_bot_tick
import { supabase } from '../../lib/supabaseClient';

export const DEFAULT_AD_BOT_SETTINGS = {
  id: 'default',
  global_enabled: false,
  min_view_rate: 10.0,
  max_view_rate: 18.0,
  min_ctr: 5.0,
  max_ctr: 10.0,
  min_like_rate: 4.0,
  max_like_rate: 9.0,
  min_share_rate: 1.5,
  max_share_rate: 4.0,
  min_follow_rate: 1.0,
  max_follow_rate: 3.0,
  pacing_mode: 'peak_weighted', // 'peak_weighted' | 'even_24h'
  fill_percent_min: 100.0,
  fill_percent_max: 100.0,
  restaurant_overrides: {}, // { [restaurantId]: 'on' | 'off' }
  campaign_overrides: {}, // { [campaignId]: 'on' | 'off' }
  last_run_at: null,
  updated_at: null
};

export const normalizeBotSettings = (row) => {
  if (!row) return { ...DEFAULT_AD_BOT_SETTINGS };
  return {
    id: row.id || 'default',
    global_enabled: Boolean(row.global_enabled),
    min_view_rate: Number(row.min_view_rate ?? 10),
    max_view_rate: Number(row.max_view_rate ?? 18),
    min_ctr: Number(row.min_ctr ?? 5),
    max_ctr: Number(row.max_ctr ?? 10),
    min_like_rate: Number(row.min_like_rate ?? 4),
    max_like_rate: Number(row.max_like_rate ?? 9),
    min_share_rate: Number(row.min_share_rate ?? 1.5),
    max_share_rate: Number(row.max_share_rate ?? 4),
    min_follow_rate: Number(row.min_follow_rate ?? 1),
    max_follow_rate: Number(row.max_follow_rate ?? 3),
    pacing_mode: row.pacing_mode === 'even_24h' ? 'even_24h' : 'peak_weighted',
    fill_percent_min: Number(row.fill_percent_min ?? 100),
    fill_percent_max: Number(row.fill_percent_max ?? 100),
    restaurant_overrides:
      row.restaurant_overrides && typeof row.restaurant_overrides === 'object'
        ? row.restaurant_overrides
        : {},
    campaign_overrides:
      row.campaign_overrides && typeof row.campaign_overrides === 'object'
        ? row.campaign_overrides
        : {},
    last_run_at: row.last_run_at || null,
    updated_at: row.updated_at || null
  };
};

export const fetchAdBotSettings = async () => {
  const { data, error } = await supabase
    .from('ad_bot_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    console.warn('fetchAdBotSettings warning:', error.message);
    return { ...DEFAULT_AD_BOT_SETTINGS };
  }
  return normalizeBotSettings(data);
};

export const saveAdBotSettings = async (patch = {}) => {
  const current = await fetchAdBotSettings();
  const minView = Math.max(0, Math.min(100, Number(patch.min_view_rate ?? current.min_view_rate)));
  const maxView = Math.max(minView, Math.min(100, Number(patch.max_view_rate ?? current.max_view_rate)));
  const minCtr = Math.max(0, Math.min(100, Number(patch.min_ctr ?? current.min_ctr)));
  const maxCtr = Math.max(minCtr, Math.min(100, Number(patch.max_ctr ?? current.max_ctr)));
  const minLike = Math.max(0, Math.min(100, Number(patch.min_like_rate ?? current.min_like_rate)));
  const maxLike = Math.max(minLike, Math.min(100, Number(patch.max_like_rate ?? current.max_like_rate)));
  const minShare = Math.max(0, Math.min(100, Number(patch.min_share_rate ?? current.min_share_rate)));
  const maxShare = Math.max(minShare, Math.min(100, Number(patch.max_share_rate ?? current.max_share_rate)));
  const minFollow = Math.max(0, Math.min(100, Number(patch.min_follow_rate ?? current.min_follow_rate)));
  const maxFollow = Math.max(minFollow, Math.min(100, Number(patch.max_follow_rate ?? current.max_follow_rate)));
  const fillMin = Math.max(10, Math.min(100, Number(patch.fill_percent_min ?? current.fill_percent_min)));
  const fillMax = Math.max(fillMin, Math.min(100, Number(patch.fill_percent_max ?? current.fill_percent_max)));

  const payload = {
    id: 'default',
    global_enabled:
      patch.global_enabled !== undefined ? Boolean(patch.global_enabled) : current.global_enabled,
    min_view_rate: minView,
    max_view_rate: maxView,
    min_ctr: minCtr,
    max_ctr: maxCtr,
    min_like_rate: minLike,
    max_like_rate: maxLike,
    min_share_rate: minShare,
    max_share_rate: maxShare,
    min_follow_rate: minFollow,
    max_follow_rate: maxFollow,
    pacing_mode:
      patch.pacing_mode !== undefined
        ? patch.pacing_mode === 'even_24h'
          ? 'even_24h'
          : 'peak_weighted'
        : current.pacing_mode,
    fill_percent_min: fillMin,
    fill_percent_max: fillMax,
    restaurant_overrides:
      patch.restaurant_overrides !== undefined
        ? patch.restaurant_overrides
        : current.restaurant_overrides,
    campaign_overrides:
      patch.campaign_overrides !== undefined
        ? patch.campaign_overrides
        : current.campaign_overrides,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('ad_bot_settings')
    .upsert([payload], { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Could not save Ad Delivery Bot settings.');
  }
  return normalizeBotSettings(data);
};

export const triggerAdBotTick = async (force = true, triggerSource = 'super_admin_manual') => {
  const { data, error } = await supabase.rpc('run_ad_delivery_bot_tick', {
    p_force: Boolean(force),
    p_trigger_source: triggerSource
  });

  if (error) {
    throw new Error(error.message || 'Could not execute Ad Delivery Bot tick.');
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('digital_marketing_updated'));
  }
  return data || { success: true, processedCampaigns: 0, totalAddedImpressions: 0 };
};

export const fetchAdBotLogs = async (limit = 50) => {
  const { data, error } = await supabase
    .from('ad_bot_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('fetchAdBotLogs warning:', error.message);
    return [];
  }
  return Array.isArray(data) ? data : [];
};

export const resolveEffectiveBotStatusForCampaign = (campaign, settings) => {
  if (!campaign) return { enabled: false, source: 'none' };
  const s = settings || DEFAULT_AD_BOT_SETTINGS;
  const cid = String(campaign.id || '');
  const rid = String(campaign.restaurantId || '');
  const campOv = s.campaign_overrides?.[cid];
  if (campOv === 'on') return { enabled: true, source: 'campaign_on' };
  if (campOv === 'off') return { enabled: false, source: 'campaign_off' };
  const restOv = s.restaurant_overrides?.[rid];
  if (restOv === 'on') return { enabled: true, source: 'restaurant_on' };
  if (restOv === 'off') return { enabled: false, source: 'restaurant_off' };
  return { enabled: Boolean(s.global_enabled), source: 'global' };
};

export const fetchAdBotLiveHealth = async (timeoutMs = 3500) => {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Database health probe timed out')), timeoutMs)
    );
    const rpcPromise = supabase.rpc('get_ad_bot_live_health');
    const { data, error } = await Promise.race([rpcPromise, timeoutPromise]);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(1, Math.round(t1 - t0));

    if (error || !data || data.ok === false) {
      return {
        reachable: false,
        dbConnected: false,
        cronActive: false,
        latencyMs: null,
        checkedAt: new Date().toISOString(),
        error: error?.message || data?.error || 'Live health RPC failed'
      };
    }

    return {
      reachable: true,
      latencyMs,
      checkedAt: new Date().toISOString(),
      ...data
    };
  } catch (err) {
    return {
      reachable: false,
      dbConnected: false,
      cronActive: false,
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      error: err?.message || 'Connection lost'
    };
  }
};
