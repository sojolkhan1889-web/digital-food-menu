-- ============================================================================
-- PhoneMenu: Digital Marketing & More Offers Paid Ads — PostgreSQL Migration
-- Phase 01 (Supports Phase 02 Notification Marketing & Phase 03 Banner Ads)
-- ============================================================================

-- 1. Marketing Campaigns Master Table
CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id TEXT PRIMARY KEY,
  campaign_type TEXT NOT NULL DEFAULT 'more_offers' CHECK (campaign_type IN ('more_offers', 'notification', 'banner_ads')),
  restaurant_id TEXT NOT NULL,
  restaurant_name TEXT NOT NULL,
  campaign_name TEXT NOT NULL,
  daily_impression_limit INTEGER NOT NULL CHECK (daily_impression_limit > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
  ad_placement TEXT NOT NULL DEFAULT 'other_restaurants_more_offers',
  campaign_fee NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (campaign_fee >= 0),
  currency TEXT NOT NULL DEFAULT '৳',
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'verified_paid', 'refunded')),
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Scheduled', 'Running', 'Paused', 'Completed', 'Cancelled')),
  total_impressions INTEGER NOT NULL DEFAULT 0,
  total_clicks INTEGER NOT NULL DEFAULT 0,
  created_by TEXT DEFAULT 'Super Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_status_dates
  ON public.marketing_campaigns (campaign_type, status, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_restaurant
  ON public.marketing_campaigns (restaurant_id);

-- 2. Campaign Selected Featured Offers Table (Links to live featured_sliders)
CREATE TABLE IF NOT EXISTS public.marketing_campaign_offers (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  slider_id TEXT NOT NULL,
  offer_title TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketing_campaign_offers_uniq
  ON public.marketing_campaign_offers (campaign_id, slider_id);

-- 3. Daily Aggregated Counters Table (Timezone-aware date_key + Atomic Limit Guard)
CREATE TABLE IF NOT EXISTS public.marketing_daily_stats (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  date_key DATE NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  unique_visitors INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketing_daily_stats_campaign_date
  ON public.marketing_daily_stats (campaign_id, date_key);

-- 4. Ad Impressions Event Log (With Session & Day Deduplication Support)
CREATE TABLE IF NOT EXISTS public.marketing_impressions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  offer_id TEXT NOT NULL,
  advertiser_restaurant_id TEXT NOT NULL,
  source_restaurant_id TEXT NOT NULL,
  visitor_token TEXT NOT NULL,
  modal_session_id TEXT NOT NULL,
  date_key DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketing_impressions_session_dedup
  ON public.marketing_impressions (campaign_id, offer_id, modal_session_id);
CREATE INDEX IF NOT EXISTS idx_marketing_impressions_campaign_date
  ON public.marketing_impressions (campaign_id, date_key);

-- 5. Ad Clicks Event Log
CREATE TABLE IF NOT EXISTS public.marketing_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  offer_id TEXT NOT NULL,
  advertiser_restaurant_id TEXT NOT NULL,
  source_restaurant_id TEXT NOT NULL,
  visitor_token TEXT NOT NULL,
  action_type TEXT NOT NULL DEFAULT 'explore_offer' CHECK (action_type IN ('explore_offer', 'view_menu')),
  date_key DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketing_clicks_campaign_date
  ON public.marketing_clicks (campaign_id, date_key);

-- 6. Ad Payment Records Table (Strictly Separate from Weekly ৳5 Settlements)
CREATE TABLE IF NOT EXISTS public.marketing_payments (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT '৳',
  payment_method TEXT NOT NULL DEFAULT 'Manual',
  transaction_ref TEXT,
  status TEXT NOT NULL DEFAULT 'verified_paid' CHECK (status IN ('pending', 'verified_paid', 'refunded')),
  verified_by TEXT DEFAULT 'Super Admin',
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

-- 7. Marketing Activity Audit Logs
CREATE TABLE IF NOT EXISTS public.marketing_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id TEXT REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Super Admin',
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Permissive RLS matching existing application multi-tenant pattern
ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_campaign_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_impressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_activity_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'marketing_campaigns',
    'marketing_campaign_offers',
    'marketing_daily_stats',
    'marketing_impressions',
    'marketing_clicks',
    'marketing_payments',
    'marketing_activity_logs'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow all %I" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "Allow all %I" ON public.%I FOR ALL USING (true) WITH CHECK (true);', tbl, tbl);
  END LOOP;
END $$;

-- ============================================================================
-- Atomic Backend Functions (RPCs)
-- ============================================================================

-- A. Get selected restaurant's active featured sliders
CREATE OR REPLACE FUNCTION public.get_restaurant_featured_sliders(p_restaurant_id TEXT)
RETURNS SETOF public.featured_sliders
LANGUAGE sql STABLE AS $$
  SELECT *
  FROM public.featured_sliders
  WHERE restaurant_id = p_restaurant_id
    AND COALESCE(is_active, true) = true
  ORDER BY display_order ASC;
$$;

-- B. Atomic Record Ad Impression (With Daily Limit Lock & Session Deduplication)
CREATE OR REPLACE FUNCTION public.record_ad_impression(
  p_campaign_id TEXT,
  p_offer_id TEXT,
  p_source_restaurant_id TEXT,
  p_visitor_token TEXT,
  p_modal_session_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  v_camp RECORD;
  v_date_key DATE;
  v_stats RECORD;
  v_inserted UUID;
BEGIN
  SELECT * INTO v_camp
  FROM public.marketing_campaigns
  WHERE id = p_campaign_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'campaign_not_found');
  END IF;

  IF v_camp.advertiser_restaurant_id IS NOT DISTINCT FROM p_source_restaurant_id
     OR v_camp.restaurant_id = p_source_restaurant_id THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'self_impression_excluded');
  END IF;

  IF v_camp.status <> 'Running' OR v_camp.payment_status <> 'verified_paid' THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'campaign_not_delivering');
  END IF;

  v_date_key := (NOW() AT TIME ZONE COALESCE(NULLIF(v_camp.timezone, ''), 'Asia/Dhaka'))::DATE;

  IF v_date_key < v_camp.start_date OR v_date_key > v_camp.end_date THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'outside_campaign_dates');
  END IF;

  INSERT INTO public.marketing_daily_stats (id, campaign_id, date_key, impressions, clicks, unique_visitors)
  VALUES (p_campaign_id || '_' || v_date_key::TEXT, p_campaign_id, v_date_key, 0, 0, 0)
  ON CONFLICT (campaign_id, date_key) DO NOTHING;

  SELECT * INTO v_stats
  FROM public.marketing_daily_stats
  WHERE campaign_id = p_campaign_id AND date_key = v_date_key
  FOR UPDATE;

  IF v_stats.impressions >= v_camp.daily_impression_limit THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'daily_limit_reached', 'today_impressions', v_stats.impressions);
  END IF;

  INSERT INTO public.marketing_impressions (
    campaign_id, offer_id, advertiser_restaurant_id, source_restaurant_id, visitor_token, modal_session_id, date_key
  ) VALUES (
    p_campaign_id, p_offer_id, v_camp.restaurant_id, p_source_restaurant_id, p_visitor_token, p_modal_session_id, v_date_key
  )
  ON CONFLICT (campaign_id, offer_id, modal_session_id) DO NOTHING
  RETURNING id INTO v_inserted;

  IF v_inserted IS NULL THEN
    RETURN jsonb_build_object('recorded', false, 'reason', 'duplicate_session_impression');
  END IF;

  UPDATE public.marketing_daily_stats
  SET impressions = impressions + 1, updated_at = NOW()
  WHERE id = v_stats.id;

  UPDATE public.marketing_campaigns
  SET total_impressions = total_impressions + 1, updated_at = NOW()
  WHERE id = p_campaign_id;

  RETURN jsonb_build_object('recorded', true, 'date_key', v_date_key, 'today_impressions', v_stats.impressions + 1);
END;
$$;

-- C. Record Ad Click
CREATE OR REPLACE FUNCTION public.record_ad_click(
  p_campaign_id TEXT,
  p_offer_id TEXT,
  p_source_restaurant_id TEXT,
  p_visitor_token TEXT,
  p_action_type TEXT DEFAULT 'explore_offer'
) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  v_camp RECORD;
  v_date_key DATE;
BEGIN
  SELECT * INTO v_camp FROM public.marketing_campaigns WHERE id = p_campaign_id;
  IF NOT FOUND OR v_camp.restaurant_id = p_source_restaurant_id THEN
    RETURN jsonb_build_object('recorded', false);
  END IF;

  v_date_key := (NOW() AT TIME ZONE COALESCE(NULLIF(v_camp.timezone, ''), 'Asia/Dhaka'))::DATE;

  INSERT INTO public.marketing_clicks (
    campaign_id, offer_id, advertiser_restaurant_id, source_restaurant_id, visitor_token, action_type, date_key
  ) VALUES (
    p_campaign_id, p_offer_id, v_camp.restaurant_id, p_source_restaurant_id, p_visitor_token, COALESCE(p_action_type, 'explore_offer'), v_date_key
  );

  INSERT INTO public.marketing_daily_stats (id, campaign_id, date_key, impressions, clicks, unique_visitors)
  VALUES (p_campaign_id || '_' || v_date_key::TEXT, p_campaign_id, v_date_key, 0, 1, 0)
  ON CONFLICT (campaign_id, date_key) DO UPDATE SET clicks = public.marketing_daily_stats.clicks + 1, updated_at = NOW();

  UPDATE public.marketing_campaigns
  SET total_clicks = total_clicks + 1, updated_at = NOW()
  WHERE id = p_campaign_id;

  RETURN jsonb_build_object('recorded', true, 'date_key', v_date_key);
END;
$$;

-- ============================================================================
-- PHASE 02: NOTIFICATION MARKETING NORMALIZED SCHEMA (2026-12-01)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notification_campaign_settings (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  slider_id TEXT NOT NULL,
  audience_target TEXT NOT NULL DEFAULT 'all', -- 'all' | 'en' | 'bn' | 'recent' | 'inactive'
  delivery_type TEXT NOT NULL DEFAULT 'schedule', -- 'now' | 'schedule' | 'approval'
  scheduled_date DATE,
  scheduled_time TEXT,
  frequency_limit INTEGER NOT NULL DEFAULT 1,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  billing_type TEXT NOT NULL DEFAULT 'paid', -- 'paid' | 'free'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_recipients (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  recipient_id TEXT NOT NULL,
  tracking_token TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent', -- 'sent' | 'delivered' | 'failed' | 'skipped'
  clicked BOOLEAN NOT NULL DEFAULT FALSE,
  landed BOOLEAN NOT NULL DEFAULT FALSE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  clicked_at TIMESTAMPTZ,
  landed_at TIMESTAMPTZ,
  UNIQUE (campaign_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_notif_recipients_token
  ON public.notification_recipients(tracking_token);

CREATE TABLE IF NOT EXISTS public.notification_events (
  id BIGSERIAL PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  tracking_token TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'sent' | 'delivered' | 'click' | 'offer_landing' | 'failed'
  date_key DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tracking_token, event_type)
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  customer_id TEXT PRIMARY KEY,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  promotional_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
