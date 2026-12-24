import { supabase } from '../lib/supabaseClient';

export const PAYMENT_STATUS = {
  AWAITING_COLLECTION: 'awaiting_collection',
  PENDING_VERIFICATION: 'pending_verification',
  COLLECTED: 'collected',
  VERIFIED: 'verified',
  REJECTED: 'rejected'
};

export const PAYMENT_TYPES = {
  CASH: 'cash',
  ONLINE_QR: 'online_qr',
  CATEGORY_ONLY: 'category_only'
};

export {
  PAYMENT_MODES,
  PAYMENT_COUNTRIES,
  getCountryMeta,
  findReadyGatewayForOption,
  hasAnyReadyGateway,
  fetchGlobalPaymentCatalog,
  createGlobalPaymentOption,
  updateGlobalPaymentOption,
  assignPaymentOptionToRestaurants,
  updateRestaurantPaymentPermission,
  removeRestaurantPaymentPermission,
  updateRestaurantCountryCode,
  resolveRestaurantPaymentCapabilities,
  saveRestaurantOptionSettings,
  fetchCustomerCheckoutPaymentMethods,
  verifyCategoryOnlyPayment,
  rejectCategoryOnlyPayment
} from './globalPaymentService';

export const PAYMENT_SOURCES = {
  CUSTOMER_CHECKOUT: 'customer_checkout',
  MANUAL_ENTRY: 'manual_entry',
  STAFF_COLLECTION: 'staff_collection'
};

export function toMinorUnits(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

export function fromMinorUnits(minor, fallbackAmount = 0) {
  if (Number.isFinite(Number(minor)) && Number(minor) > 0) {
    return Number(minor) / 100;
  }
  return Number(fallbackAmount || 0);
}

export function formatMoney(amount, currency = '৳') {
  const sym = currency || '৳';
  const num = Number(amount || 0);
  return `${sym}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function generateId(prefix = 'cp') {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
    }
  } catch {
    // Fallback below
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function generatePublicTransactionId(prefix = 'PAY') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}

export function getProviderVisualMeta(providerName = '') {
  const clean = String(providerName || '').trim();
  const lower = clean.toLowerCase();

  if (lower === 'cash') {
    return {
      label: 'Cash',
      color: '#16A34A',
      bgTint: 'rgba(22, 163, 74, 0.12)',
      initials: 'CA',
      logoDataUri: null
    };
  }
  if (lower.includes('bkash')) {
    return {
      label: clean,
      color: '#E2136E',
      bgTint: 'rgba(226, 19, 110, 0.12)',
      initials: 'bK',
      logoDataUri:
        'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iOCIgZmlsbD0iI2UyMTA2NiIvPjxwYXRoIGZpbGw9IndoaXRlIiBkPSJNNCA2bDE1IDctNCA4ek0xNiAyMWw0LTggNy0zLTUgOXpNMjIgMTlsNC02IDMgMXpNMTQgMjFsLTUgNiA4LTV6TTE2IDIzbDUtMi0xIDR6Ii8+PC9zdmc+'
    };
  }
  if (lower.includes('nagad')) {
    return {
      label: clean,
      color: '#ED4E13',
      bgTint: 'rgba(237, 78, 19, 0.12)',
      initials: 'NG',
      logoDataUri:
        'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiI+PHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iOCIgZmlsbD0id2hpdGUiLz48Y2lyY2xlIGZpbGw9IiNmNTgyMjAiIGN4PSIxNiIgY3k9IjE2IiByPSIxMSIvPjxjaXJjbGUgZmlsbD0iI2U1MjYyNSIgY3g9IjE2IiBjeT0iMTYiIHI9IjgiLz48cGF0aCBmaWxsPSJ3aGl0ZSIgZD0iTTYgMTdROSA2IDIzIDE0UTExIDExIDYgMjBaTTkgMjFRMTQgMTMgMjYgMTVRMTYgMTYgOSAyNFoiLz48L3N2Zz4='
    };
  }
  if (lower.includes('rocket')) {
    return {
      label: clean,
      color: '#8C3494',
      bgTint: 'rgba(140, 52, 148, 0.12)',
      initials: 'RK',
      logoDataUri: null
    };
  }
  if (lower.includes('upay')) {
    return {
      label: clean,
      color: '#0056A3',
      bgTint: 'rgba(0, 86, 163, 0.12)',
      initials: 'UP',
      logoDataUri: null
    };
  }
  if (lower.includes('paypay')) {
    return {
      label: clean,
      color: '#FF0033',
      bgTint: 'rgba(255, 0, 51, 0.12)',
      initials: 'PP',
      logoDataUri: null
    };
  }
  if (lower.includes('upi') || lower.includes('gpay') || lower.includes('phonepe')) {
    return {
      label: clean,
      color: '#1D63D0',
      bgTint: 'rgba(29, 99, 208, 0.12)',
      initials: clean.slice(0, 2).toUpperCase(),
      logoDataUri: null
    };
  }

  return {
    label: clean || 'Online QR',
    color: '#EA580C',
    bgTint: 'rgba(234, 88, 12, 0.12)',
    initials: (clean || 'QR').slice(0, 2).toUpperCase(),
    logoDataUri: null
  };
}

/**
 * Resolve the latest configured logo URL for a payment record so updated provider logos
 * in Restaurant Settings immediately reflect across Order Management, Payments, and Modals.
 */
export function resolveLiveProviderLogo(payment, configuredProviders = []) {
  if (Array.isArray(configuredProviders) && configuredProviders.length > 0) {
    const provId = payment?.provider_id ? String(payment.provider_id) : '';
    const snapName = String(payment?.provider_name_snapshot || '').trim().toLowerCase();
    const liveMatch =
      configuredProviders.find((p) => provId && p?.id && String(p.id) === provId) ||
      configuredProviders.find(
        (p) => snapName && String(p?.provider_name || '').trim().toLowerCase() === snapName
      );
    if (liveMatch && liveMatch.logo_url) {
      return liveMatch.logo_url;
    }
  }
  return payment?.provider_logo_snapshot || '';
}

export function getPaymentStatusMeta(status) {
  switch (String(status || '').toLowerCase()) {
    case PAYMENT_STATUS.VERIFIED:
      return {
        key: PAYMENT_STATUS.VERIFIED,
        label: 'Verified',
        tone: 'emerald',
        isCollectedSuccess: true
      };
    case PAYMENT_STATUS.COLLECTED:
      return {
        key: PAYMENT_STATUS.COLLECTED,
        label: 'Collected',
        tone: 'emerald',
        isCollectedSuccess: true
      };
    case PAYMENT_STATUS.PENDING_VERIFICATION:
      return {
        key: PAYMENT_STATUS.PENDING_VERIFICATION,
        label: 'Pending Verification',
        tone: 'amber',
        isCollectedSuccess: false
      };
    case PAYMENT_STATUS.AWAITING_COLLECTION:
      return {
        key: PAYMENT_STATUS.AWAITING_COLLECTION,
        label: 'Awaiting Collection',
        tone: 'orange',
        isCollectedSuccess: false
      };
    case PAYMENT_STATUS.REJECTED:
      return {
        key: PAYMENT_STATUS.REJECTED,
        label: 'Rejected',
        tone: 'rose',
        isCollectedSuccess: false
      };
    default:
      return {
        key: String(status || 'pending'),
        label: String(status || 'Pending'),
        tone: 'slate',
        isCollectedSuccess: false
      };
  }
}

export function isSuccessfulCollectionStatus(status) {
  const s = String(status || '').toLowerCase();
  return s === PAYMENT_STATUS.COLLECTED || s === PAYMENT_STATUS.VERIFIED;
}

/**
 * Fetch a restaurant's payment receiving configuration and active providers.
 * Always defaults to disabled with empty provider list if not yet configured.
 */
export async function fetchRestaurantPaymentSetup(restaurantId) {
  if (!restaurantId) {
    return {
      settings: {
        restaurant_id: '',
        enabled: false,
        cash_enabled: false,
        online_qr_enabled: false,
        currency: '৳',
        country: null,
        settings_version: 1
      },
      providers: []
    };
  }

  const [{ data: settingsRow, error: settingsErr }, { data: providerRows, error: provErr }] =
    await Promise.all([
      supabase
        .from('restaurant_payment_settings')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .maybeSingle(),
      supabase
        .from('restaurant_payment_providers')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_archived', false)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
    ]);

  if (settingsErr) {
    console.warn('Error fetching restaurant_payment_settings:', settingsErr.message);
  }
  if (provErr) {
    console.warn('Error fetching restaurant_payment_providers:', provErr.message);
  }

  return {
    settings: settingsRow || {
      restaurant_id: restaurantId,
      enabled: false,
      cash_enabled: false,
      online_qr_enabled: false,
      currency: '৳',
      country: null,
      settings_version: 1
    },
    providers: providerRows || []
  };
}

/**
 * Validate and persist payment settings + dynamic Online QR providers for a restaurant.
 */
export async function saveRestaurantPaymentSetup(
  restaurantId,
  { settings, providers = [], archivedProviderIds = [], currency = '৳', country = null, actor = 'Restaurant Owner' }
) {
  if (!restaurantId) {
    throw new Error('Restaurant ID is required.');
  }

  const enabled = Boolean(settings?.enabled);
  const cashEnabled = Boolean(settings?.cash_enabled);
  const onlineQrEnabled = Boolean(settings?.online_qr_enabled);

  const normalizedProviders = (providers || [])
    .filter((p) => !p.is_archived)
    .map((p, index) => ({
      id: p.id || generateId('prov'),
      restaurant_id: restaurantId,
      payment_type: 'online_qr',
      provider_name: String(p.provider_name || '').trim(),
      merchant_number: String(p.merchant_number || '').trim(),
      qr_image_url: String(p.qr_image_url || '').trim(),
      logo_url: String(p.logo_url || '').trim() || null,
      country: p.country || country || null,
      currency: p.currency || currency || '৳',
      sort_order: Number.isFinite(Number(p.sort_order)) ? Number(p.sort_order) : index,
      is_active: p.is_active !== false,
      is_archived: false,
      version: Math.max(1, Number(p.version || 1)),
      payment_option_id: p.payment_option_id || null,
      gateway_registry_id: p.gateway_registry_id || null
    }));

  // Validate active providers
  const seenKeys = new Set();
  for (const prov of normalizedProviders) {
    if (!prov.provider_name) {
      throw new Error('Provider name is required for every Online QR method.');
    }
    if (!prov.merchant_number) {
      throw new Error(`Merchant number / payment ID is required for ${prov.provider_name}.`);
    }
    if (!prov.qr_image_url) {
      throw new Error(`Please upload the merchant QR code image for ${prov.provider_name}.`);
    }
    const dupKey = `${prov.provider_name.toLowerCase()}::${prov.merchant_number}`;
    if (seenKeys.has(dupKey)) {
      throw new Error(`Duplicate provider and merchant number: ${prov.provider_name} (${prov.merchant_number}).`);
    }
    seenKeys.add(dupKey);
  }

  if (enabled) {
    const hasAnyDynamic = Array.isArray(settings?.authorizedCategories)
      ? settings.authorizedCategories.some((c) => c.isEnabled)
      : false;
    if (!cashEnabled && !onlineQrEnabled && !hasAnyDynamic && !settings?.skipLegacyMethodCheck) {
      throw new Error('Enable at least one payment method before saving.');
    }
    const activeProviders = normalizedProviders.filter((p) => p.is_active);
    if (onlineQrEnabled && activeProviders.length === 0 && !settings?.skipLegacyQrProviderCheck) {
      throw new Error('Add at least one Online QR payment provider when Online QR Payment is enabled.');
    }
  }

  const nowIso = new Date().toISOString();
  const nextVersion = Math.max(1, Number(settings?.settings_version || 1)) + 1;

  const { data: savedSettings, error: settingsError } = await supabase
    .from('restaurant_payment_settings')
    .upsert(
      [
        {
          restaurant_id: restaurantId,
          enabled,
          cash_enabled: cashEnabled,
          online_qr_enabled: onlineQrEnabled,
          currency: currency || settings?.currency || '৳',
          country: country || settings?.country || null,
          settings_version: nextVersion,
          updated_by: actor,
          updated_at: nowIso
        }
      ],
      { onConflict: 'restaurant_id' }
    )
    .select()
    .single();

  if (settingsError) {
    throw new Error(settingsError.message || 'Failed to save payment settings.');
  }

  // Soft-archive deleted providers so historical customer payments keep intact snapshots
  const cleanArchivedIds = (archivedProviderIds || []).filter(Boolean);
  if (cleanArchivedIds.length > 0) {
    const { error: archErr } = await supabase
      .from('restaurant_payment_providers')
      .update({
        is_archived: true,
        is_active: false,
        updated_at: nowIso
      })
      .eq('restaurant_id', restaurantId)
      .in('id', cleanArchivedIds);
    if (archErr) {
      throw new Error(archErr.message || 'Failed to archive removed QR payment providers.');
    }
  }

  // Upsert remaining active providers
  let savedProviders = [];
  if (normalizedProviders.length > 0) {
    const rowsToUpsert = normalizedProviders.map((p) => ({
      ...p,
      updated_at: nowIso
    }));
    const { data: provData, error: provUpsertErr } = await supabase
      .from('restaurant_payment_providers')
      .upsert(rowsToUpsert, { onConflict: 'id' })
      .select();

    if (provUpsertErr) {
      throw new Error(provUpsertErr.message || 'Failed to save Online QR payment providers.');
    }
    savedProviders = provData || rowsToUpsert;

    // Best-effort sync of updated provider logo snapshots onto existing customer_payments rows
    try {
      for (const sp of savedProviders) {
        if (!sp?.logo_url) continue;
        if (sp.id) {
          await supabase
            .from('customer_payments')
            .update({ provider_logo_snapshot: sp.logo_url, updated_at: nowIso })
            .eq('restaurant_id', restaurantId)
            .eq('provider_id', sp.id);
        }
        if (sp.provider_name) {
          await supabase
            .from('customer_payments')
            .update({ provider_logo_snapshot: sp.logo_url, updated_at: nowIso })
            .eq('restaurant_id', restaurantId)
            .ilike('provider_name_snapshot', String(sp.provider_name).trim());
        }
      }
    } catch (syncErr) {
      console.warn('Provider logo snapshot sync warning:', syncErr?.message || syncErr);
    }
  }

  // Record audit log (non-blocking)
  try {
    await supabase.from('payment_activity_logs').insert([
      {
        id: generateId('pal'),
        restaurant_id: restaurantId,
        entity_type: 'restaurant_payment_settings',
        entity_id: restaurantId,
        action: 'settings_updated',
        actor,
        details: {
          enabled,
          cash_enabled: cashEnabled,
          online_qr_enabled: onlineQrEnabled,
          provider_count: normalizedProviders.length,
          archived_count: cleanArchivedIds.length
        },
        created_at: nowIso
      }
    ]);
  } catch (e) {
    console.warn('Payment activity log warning:', e.message);
  }

  return {
    settings: savedSettings,
    providers: savedProviders
  };
}

/**
 * Lock checkout intent before showing merchant QR details.
 */
export async function createCheckoutPaymentIntent({
  restaurantId,
  idempotencyKey,
  paymentType,
  provider = null,
  currency = '৳',
  expectedAmount = 0
}) {
  if (!restaurantId) throw new Error('Restaurant ID missing.');
  const cleanAmt = Number(expectedAmount || 0);
  const minor = toMinorUnits(cleanAmt);
  const key = idempotencyKey || generateId('idem');

  const { data: existing } = await supabase
    .from('payment_intents')
    .select('*')
    .eq('idempotency_key', key)
    .maybeSingle();

  if (existing) {
    return existing;
  }

  const intentRow = {
    id: generateId('pi'),
    restaurant_id: restaurantId,
    order_id: null,
    idempotency_key: key,
    payment_type: paymentType === PAYMENT_TYPES.CASH ? PAYMENT_TYPES.CASH : PAYMENT_TYPES.ONLINE_QR,
    provider_id: provider?.id || null,
    provider_name_snapshot:
      paymentType === PAYMENT_TYPES.CASH ? 'Cash' : provider?.provider_name || 'Online QR',
    merchant_number_snapshot:
      paymentType === PAYMENT_TYPES.CASH ? null : provider?.merchant_number || null,
    provider_version: provider?.version || null,
    currency: currency || '৳',
    expected_amount: cleanAmt,
    expected_amount_minor: minor,
    status: 'open',
    expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('payment_intents')
    .insert([intentRow])
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Could not create payment checkout intent.');
  }
  return data;
}

/**
 * Record customer checkout payment after order creation.
 * Idempotent on idempotencyKey.
 * NEVER creates platform fees, QR scans, or DGM billing ledger entries.
 */
export async function recordCustomerCheckoutPayment({
  restaurantId,
  orderId,
  orderNumber,
  tableNumber,
  customerName,
  checkoutIntentId = null,
  idempotencyKey,
  paymentType,
  provider = null,
  currency = '৳',
  expectedAmount = 0,
  customerPaymentNumber = null,
  externalTransactionId = null,
  paymentScreenshotUrl = null,
  note = null,
  paymentCategoryId = null,
  paymentSubcategoryId = null,
  paymentCategoryNameSnapshot = null,
  providerNameSnapshot = null,
  preferredPaymentMethod = null,
  paymentCategoryLogo = null,
  paymentMode = null,
  gatewayRegistryId = null
}) {
  if (!restaurantId || !orderId) {
    throw new Error('Restaurant and Order details are required to record payment.');
  }

  const cleanKey = idempotencyKey || `order_${orderId}_${Date.now()}`;
  const { data: existing } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('idempotency_key', cleanKey)
    .maybeSingle();

  if (existing) {
    return existing;
  }

  const isCash = paymentType === PAYMENT_TYPES.CASH;
  const isCategoryOnly =
    isCash ||
    paymentType === PAYMENT_TYPES.CATEGORY_ONLY ||
    paymentMode === 'CATEGORY_ONLY';
  const cleanAmount = Number(expectedAmount || 0);
  const minor = toMinorUnits(cleanAmount);
  const nowIso = new Date().toISOString();

  const resolvedCategoryName =
    paymentCategoryNameSnapshot || (isCash ? 'Cash Payment' : 'QR Scan Payment');
  const resolvedProviderName = providerNameSnapshot
    ? String(providerNameSnapshot).trim()
    : isCategoryOnly
    ? (paymentCategoryNameSnapshot || (isCash ? 'Cash' : 'Direct Payment'))
    : String(provider?.provider_name || 'Online QR').trim();
  const resolvedPreferred = String(preferredPaymentMethod || resolvedProviderName).trim();
  const resolvedLogo = isCategoryOnly
    ? (paymentCategoryLogo || null)
    : (String(provider?.logo_url || '').trim() || null);
  const resolvedPaymentType = isCash
    ? PAYMENT_TYPES.CASH
    : isCategoryOnly
    ? PAYMENT_TYPES.CATEGORY_ONLY
    : PAYMENT_TYPES.ONLINE_QR;

  const paymentRow = {
    id: generateId('cpay'),
    public_transaction_id: generatePublicTransactionId('PAY'),
    restaurant_id: restaurantId,
    order_id: orderId,
    order_number: orderNumber || null,
    table_number: tableNumber || null,
    customer_name: customerName || (tableNumber ? `Customer (${tableNumber})` : 'Customer'),
    checkout_intent_id: checkoutIntentId || null,
    idempotency_key: cleanKey,
    payment_source: PAYMENT_SOURCES.CUSTOMER_CHECKOUT,
    payment_type: resolvedPaymentType,
    payment_category_id: paymentCategoryId || (isCash ? 'gpo_cash' : 'gpo_qr'),
    payment_subcategory_id: paymentSubcategoryId || (isCategoryOnly ? null : provider?.payment_option_id || null),
    payment_category_name_snapshot: resolvedCategoryName,
    preferred_payment_method: resolvedPreferred,
    payment_mode: paymentMode || (isCategoryOnly ? 'CATEGORY_ONLY' : 'GATEWAY_ENABLED'),
    gateway_registry_id: isCategoryOnly ? null : (gatewayRegistryId || provider?.gateway_registry_id || null),
    provider_id: isCategoryOnly ? null : provider?.id || null,
    provider_name_snapshot: resolvedProviderName,
    provider_logo_snapshot: resolvedLogo,
    merchant_number_snapshot: isCategoryOnly ? null : String(provider?.merchant_number || '').trim(),
    provider_version: isCategoryOnly ? null : Number(provider?.version || 1),
    currency: currency || '৳',
    expected_amount: cleanAmount,
    expected_amount_minor: minor,
    reported_amount: cleanAmount,
    reported_amount_minor: minor,
    verified_amount: null,
    verified_amount_minor: null,
    customer_payment_number: isCategoryOnly ? null : String(customerPaymentNumber || '').trim(),
    external_transaction_id: isCategoryOnly
      ? null
      : (String(externalTransactionId || '').trim().toUpperCase() || null),
    payment_screenshot_url: isCategoryOnly ? null : paymentScreenshotUrl || null,
    payment_status: isCategoryOnly
      ? PAYMENT_STATUS.AWAITING_COLLECTION
      : PAYMENT_STATUS.PENDING_VERIFICATION,
    payment_at: nowIso,
    submitted_at: nowIso,
    recorded_by: customerName || `Customer (${tableNumber || 'QR'})`,
    note: String(note || '').trim() || null,
    created_at: nowIso,
    updated_at: nowIso
  };

  const { data, error } = await supabase
    .from('customer_payments')
    .insert([paymentRow])
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to save customer payment record.');
  }

  // Mark intent consumed if present
  if (checkoutIntentId) {
    try {
      await supabase
        .from('payment_intents')
        .update({ order_id: orderId, status: 'consumed' })
        .eq('id', checkoutIntentId);
    } catch {
      // Non-fatal
    }
  }

  // Keep orders.payment_method & orders.payment_status informative without auto-verifying
  try {
    await supabase
      .from('orders')
      .update({
        payment_method: isCash ? 'Cash' : (isCategoryOnly ? resolvedProviderName : paymentRow.provider_name_snapshot),
        payment_status: paymentRow.payment_status
      })
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId);
  } catch {
    // Non-fatal
  }

  // Insert audit status history
  try {
    await supabase.from('payment_status_history').insert([
      {
        id: generateId('psh'),
        restaurant_id: restaurantId,
        payment_id: data.id,
        from_status: null,
        to_status: data.payment_status,
        actor: 'Customer Checkout',
        reason: isCash
          ? 'Customer selected Cash at table'
          : isCategoryOnly
          ? `Customer selected ${resolvedProviderName}`
          : 'Customer submitted Online QR proof',
        created_at: nowIso
      }
    ]);
  } catch {
    // Non-fatal
  }

  return data;
}

/**
 * Re-submit payment evidence when a previous online payment attempt was rejected.
 * Links cleanly to the same order without creating a duplicate DGM order.
 */
export async function resubmitRejectedCustomerPayment({
  restaurantId,
  orderId,
  orderNumber,
  tableNumber,
  customerName,
  paymentType = PAYMENT_TYPES.ONLINE_QR,
  provider = null,
  currency = '৳',
  expectedAmount = 0,
  customerPaymentNumber = null,
  externalTransactionId = null,
  paymentScreenshotUrl = null,
  note = null
}) {
  return recordCustomerCheckoutPayment({
    restaurantId,
    orderId,
    orderNumber,
    tableNumber,
    customerName,
    idempotencyKey: `resubmit_${orderId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    paymentType,
    provider,
    currency,
    expectedAmount,
    customerPaymentNumber,
    externalTransactionId,
    paymentScreenshotUrl
  });
}

/**
 * Staff verifies an Online QR payment.
 * Atomic single-transition guard prevents double verification or race conditions.
 * Independent from kitchen order fulfillment status.
 */
export async function verifyOnlinePayment({
  paymentId,
  restaurantId,
  verifiedBy = 'Restaurant Owner',
  note = null
}) {
  if (!paymentId || !restaurantId) {
    throw new Error('Payment ID and Restaurant ID are required.');
  }

  const { data: current, error: fetchErr } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  if (fetchErr || !current) {
    throw new Error('Payment record could not be found.');
  }
  if (current.payment_status !== PAYMENT_STATUS.PENDING_VERIFICATION) {
    throw new Error(`This payment is already "${getPaymentStatusMeta(current.payment_status).label}". Please refresh.`);
  }

  // Prevent reusing the same external Trx ID for another verified payment on the same merchant number
  const cleanTrx = String(current.external_transaction_id || '').trim().toUpperCase();
  if (cleanTrx) {
    let dupQuery = supabase
      .from('customer_payments')
      .select('id, public_transaction_id, order_number')
      .eq('restaurant_id', restaurantId)
      .eq('payment_status', PAYMENT_STATUS.VERIFIED)
      .ilike('external_transaction_id', cleanTrx)
      .neq('id', paymentId);
    if (current.merchant_number_snapshot) {
      dupQuery = dupQuery.eq('merchant_number_snapshot', current.merchant_number_snapshot);
    }
    const { data: dups } = await dupQuery;
    if (dups && dups.length > 0) {
      throw new Error(
        `Transaction ID "${cleanTrx}" has already been verified on ${dups[0].public_transaction_id || dups[0].order_number}.`
      );
    }
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from('customer_payments')
    .update({
      payment_status: PAYMENT_STATUS.VERIFIED,
      verified_amount: current.expected_amount,
      verified_amount_minor: current.expected_amount_minor,
      verified_at: nowIso,
      verified_by: verifiedBy,
      note: note !== null && note !== undefined ? note : current.note,
      updated_at: nowIso
    })
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .eq('payment_status', PAYMENT_STATUS.PENDING_VERIFICATION)
    .select()
    .maybeSingle();

  if (updErr) {
    if (String(updErr.message || '').toLowerCase().includes('uq_cp_verified_external_trx')) {
      throw new Error('This Transaction ID was already verified for another payment.');
    }
    throw new Error(updErr.message || 'Failed to verify payment.');
  }
  if (!updated) {
    throw new Error('Payment state changed concurrently. Please refresh and check again.');
  }

  if (updated.order_id) {
    try {
      await supabase
        .from('orders')
        .update({ payment_status: 'paid' })
        .eq('id', updated.order_id)
        .eq('restaurant_id', restaurantId);
    } catch {
      // Non-fatal
    }
  }

  try {
    await Promise.all([
      supabase.from('payment_status_history').insert([
        {
          id: generateId('psh'),
          restaurant_id: restaurantId,
          payment_id: paymentId,
          from_status: PAYMENT_STATUS.PENDING_VERIFICATION,
          to_status: PAYMENT_STATUS.VERIFIED,
          actor: verifiedBy,
          reason: 'Staff confirmed payment receipt in merchant account',
          created_at: nowIso
        }
      ]),
      supabase.from('payment_activity_logs').insert([
        {
          id: generateId('pal'),
          restaurant_id: restaurantId,
          entity_type: 'customer_payment',
          entity_id: paymentId,
          action: 'payment_verified',
          actor: verifiedBy,
          details: {
            public_transaction_id: updated.public_transaction_id,
            order_number: updated.order_number,
            amount: updated.expected_amount
          },
          created_at: nowIso
        }
      ])
    ]);
  } catch {
    // Non-fatal
  }

  return updated;
}

/**
 * Staff rejects a pending Online QR payment.
 * Retains screenshot & order record untouched so evidence is preserved.
 */
export async function rejectOnlinePayment({
  paymentId,
  restaurantId,
  rejectedBy = 'Restaurant Owner',
  rejectionReason = 'Payment not received in merchant account'
}) {
  if (!paymentId || !restaurantId) {
    throw new Error('Payment ID and Restaurant ID are required.');
  }
  const cleanReason = String(rejectionReason || '').trim() || 'Payment could not be verified';
  const nowIso = new Date().toISOString();

  const { data: updated, error } = await supabase
    .from('customer_payments')
    .update({
      payment_status: PAYMENT_STATUS.REJECTED,
      rejection_reason: cleanReason,
      verified_at: nowIso,
      verified_by: rejectedBy,
      updated_at: nowIso
    })
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .eq('payment_status', PAYMENT_STATUS.PENDING_VERIFICATION)
    .select()
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to reject payment.');
  }
  if (!updated) {
    throw new Error('This payment has already been reviewed. Please refresh.');
  }

  if (updated.order_id) {
    try {
      await supabase
        .from('orders')
        .update({ payment_status: 'rejected' })
        .eq('id', updated.order_id)
        .eq('restaurant_id', restaurantId);
    } catch {
      // Non-fatal
    }
  }

  try {
    await Promise.all([
      supabase.from('payment_status_history').insert([
        {
          id: generateId('psh'),
          restaurant_id: restaurantId,
          payment_id: paymentId,
          from_status: PAYMENT_STATUS.PENDING_VERIFICATION,
          to_status: PAYMENT_STATUS.REJECTED,
          actor: rejectedBy,
          reason: cleanReason,
          created_at: nowIso
        }
      ]),
      supabase.from('payment_activity_logs').insert([
        {
          id: generateId('pal'),
          restaurant_id: restaurantId,
          entity_type: 'customer_payment',
          entity_id: paymentId,
          action: 'payment_rejected',
          actor: rejectedBy,
          details: {
            public_transaction_id: updated.public_transaction_id,
            order_number: updated.order_number,
            reason: cleanReason
          },
          created_at: nowIso
        }
      ])
    ]);
  } catch {
    // Non-fatal
  }

  return updated;
}

/**
 * Staff marks a Cash order as physically Collected.
 */
export async function markCashPaymentCollected({
  paymentId,
  restaurantId,
  collectedBy = 'Restaurant Staff',
  note = null
}) {
  if (!paymentId || !restaurantId) {
    throw new Error('Payment ID and Restaurant ID are required.');
  }

  const { data: current, error: fetchErr } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  if (fetchErr || !current) {
    throw new Error('Cash payment record not found.');
  }
  if (current.payment_status !== PAYMENT_STATUS.AWAITING_COLLECTION) {
    throw new Error(`Cash payment is already "${getPaymentStatusMeta(current.payment_status).label}".`);
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from('customer_payments')
    .update({
      payment_status: PAYMENT_STATUS.COLLECTED,
      verified_amount: current.expected_amount,
      verified_amount_minor: current.expected_amount_minor,
      collected_at: nowIso,
      verified_at: nowIso,
      verified_by: collectedBy,
      note: note !== null && note !== undefined ? note : current.note,
      updated_at: nowIso
    })
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .eq('payment_status', PAYMENT_STATUS.AWAITING_COLLECTION)
    .select()
    .maybeSingle();

  if (updErr || !updated) {
    throw new Error(updErr?.message || 'Could not mark cash payment as collected.');
  }

  if (updated.order_id) {
    try {
      await supabase
        .from('orders')
        .update({ payment_status: 'paid' })
        .eq('id', updated.order_id)
        .eq('restaurant_id', restaurantId);
    } catch {
      // Non-fatal
    }
  }

  try {
    await supabase.from('payment_status_history').insert([
      {
        id: generateId('psh'),
        restaurant_id: restaurantId,
        payment_id: paymentId,
        from_status: PAYMENT_STATUS.AWAITING_COLLECTION,
        to_status: PAYMENT_STATUS.COLLECTED,
        actor: collectedBy,
        reason: 'Cash collected by restaurant staff',
        created_at: nowIso
      }
    ]);
  } catch {
    // Non-fatal
  }

  return updated;
}

/**
 * Staff manually records a payment (Order-linked or Walk-in) from Customer Payments Dashboard.
 * Walk-in payments have order_id = null and NEVER generate fake DGM orders or QR scans.
 */
export async function recordManualStaffPayment({
  restaurantId,
  mode = 'walkin', // 'order' | 'walkin'
  order = null,
  tableNumber = '',
  customerName = '',
  amount = 0,
  currency = '৳',
  paymentType = PAYMENT_TYPES.CASH,
  paymentCategoryId = null,
  paymentCategoryName = '',
  paymentSubcategoryId = null,
  paymentMode = null,
  provider = null,
  customProviderName = '',
  customerPaymentNumber = '',
  externalTransactionId = '',
  paymentScreenshotUrl = null,
  paymentAt = null,
  verifiedNow = false,
  note = '',
  recordedBy = 'Restaurant Owner'
}) {
  if (!restaurantId) throw new Error('Restaurant ID missing.');

  const isOrderLinked = mode === 'order' && order && order.id;
  if (mode === 'order' && !order?.id) {
    throw new Error('Please choose a DGM order from the list or switch to Walk-in Payment.');
  }

  const finalAmount = isOrderLinked ? Number(order.totalAmount || 0) : Number(amount || 0);
  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
    throw new Error('Please enter a positive payment amount.');
  }

  const minor = toMinorUnits(finalAmount);
  const nowIso = new Date().toISOString();
  const effectivePaymentAt = paymentAt ? new Date(paymentAt).toISOString() : nowIso;
  if (new Date(effectivePaymentAt).getTime() > Date.now() + 60 * 1000) {
    throw new Error('Payment date & time cannot be in the future.');
  }

  const isCash = paymentType === PAYMENT_TYPES.CASH;
  const isCategoryOnly = paymentType === PAYMENT_TYPES.CATEGORY_ONLY;
  const resolvedCategoryName = String(
    paymentCategoryName || (isCash ? 'Cash Payment' : isCategoryOnly ? customProviderName || 'Direct Payment' : 'Online QR Payment')
  ).trim();
  const providerName = isCash
    ? 'Cash'
    : isCategoryOnly
    ? String(provider?.provider_name || customProviderName || resolvedCategoryName).trim()
    : String(provider?.provider_name || customProviderName || resolvedCategoryName || 'Online QR').trim();
  const cleanTrx = isCash ? null : (String(externalTransactionId || '').trim().toUpperCase() || null);
  const cleanCustomerNum = isCash ? null : (String(customerPaymentNumber || '').trim() || null);

  if (!isCash && !isCategoryOnly && !providerName) {
    throw new Error('Please select or enter an online payment provider.');
  }
  if (!isCash && !isCategoryOnly && !cleanCustomerNum) {
    throw new Error('Please enter the customer payment number / account ID.');
  }

  // Prevent duplicate active payment on the same order
  if (isOrderLinked) {
    const { data: existingForOrder } = await supabase
      .from('customer_payments')
      .select('id, public_transaction_id, payment_status')
      .eq('restaurant_id', restaurantId)
      .eq('order_id', order.id)
      .neq('payment_status', PAYMENT_STATUS.REJECTED);

    if (existingForOrder && existingForOrder.length > 0) {
      throw new Error(
        `Order ${order.orderNumber} already has an active payment (${existingForOrder[0].public_transaction_id}).`
      );
    }
  }

  const finalStatus = isCash || isCategoryOnly
    ? PAYMENT_STATUS.COLLECTED
    : verifiedNow
    ? PAYMENT_STATUS.VERIFIED
    : PAYMENT_STATUS.PENDING_VERIFICATION;

  if (!isCash && cleanTrx && finalStatus === PAYMENT_STATUS.VERIFIED) {
    let dupQuery = supabase
      .from('customer_payments')
      .select('id, public_transaction_id')
      .eq('restaurant_id', restaurantId)
      .eq('payment_status', PAYMENT_STATUS.VERIFIED)
      .ilike('external_transaction_id', cleanTrx);
    if (provider?.merchant_number) {
      dupQuery = dupQuery.eq('merchant_number_snapshot', provider.merchant_number);
    }
    const { data: dups } = await dupQuery;
    if (dups && dups.length > 0) {
      throw new Error(`Transaction ID "${cleanTrx}" is already recorded on ${dups[0].public_transaction_id}.`);
    }
  }

  const paymentRow = {
    id: generateId('cpay'),
    public_transaction_id: generatePublicTransactionId('MAN'),
    restaurant_id: restaurantId,
    order_id: isOrderLinked ? order.id : null,
    order_number: isOrderLinked ? order.orderNumber : null,
    table_number: isOrderLinked ? order.tableNumber || null : (String(tableNumber || '').trim() || null),
    customer_name: isOrderLinked
      ? order.customerName || `Customer (${order.tableNumber || 'QR'})`
      : String(customerName || '').trim() || 'Walk-in customer',
    idempotency_key: `manual_${restaurantId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    payment_source: PAYMENT_SOURCES.MANUAL_ENTRY,
    payment_type: isCash ? PAYMENT_TYPES.CASH : isCategoryOnly ? PAYMENT_TYPES.CATEGORY_ONLY : PAYMENT_TYPES.ONLINE_QR,
    payment_category_id: paymentCategoryId || (isCash ? 'gpo_cash' : isCategoryOnly ? null : 'gpo_qr'),
    payment_subcategory_id: paymentSubcategoryId || (isCash ? null : provider?.payment_option_id || null),
    payment_category_name_snapshot: resolvedCategoryName,
    preferred_payment_method: providerName,
    actual_payment_method: isSuccessfulCollectionStatus(finalStatus) ? providerName : null,
    payment_mode: paymentMode || (isCategoryOnly || isCash ? 'CATEGORY_ONLY' : 'GATEWAY_ENABLED'),
    provider_id: isCash || isCategoryOnly ? null : provider?.id || null,
    provider_name_snapshot: providerName,
    provider_logo_snapshot: isCash ? null : (String(provider?.logo_url || '').trim() || null),
    merchant_number_snapshot: isCash ? null : provider?.merchant_number || null,
    provider_version: isCash ? null : provider?.version || null,
    currency: currency || '৳',
    expected_amount: finalAmount,
    expected_amount_minor: minor,
    reported_amount: finalAmount,
    reported_amount_minor: minor,
    verified_amount: isSuccessfulCollectionStatus(finalStatus) ? finalAmount : null,
    verified_amount_minor: isSuccessfulCollectionStatus(finalStatus) ? minor : null,
    customer_payment_number: cleanCustomerNum,
    external_transaction_id: cleanTrx,
    payment_screenshot_url: isCash ? null : paymentScreenshotUrl || null,
    payment_status: finalStatus,
    payment_at: effectivePaymentAt,
    submitted_at: nowIso,
    verified_at: finalStatus === PAYMENT_STATUS.VERIFIED ? nowIso : null,
    collected_at: finalStatus === PAYMENT_STATUS.COLLECTED ? nowIso : null,
    recorded_by: recordedBy,
    verified_by: isSuccessfulCollectionStatus(finalStatus) ? recordedBy : null,
    note: String(note || '').trim() || null,
    created_at: nowIso,
    updated_at: nowIso
  };

  const { data, error } = await supabase
    .from('customer_payments')
    .insert([paymentRow])
    .select()
    .single();

  if (error) {
    if (String(error.message || '').toLowerCase().includes('uq_cp_verified_external_trx')) {
      throw new Error('This Transaction ID was already verified for another payment.');
    }
    throw new Error(error.message || 'Failed to save manual payment.');
  }

  if (isOrderLinked) {
    try {
      await supabase
        .from('orders')
        .update({
          payment_method: providerName,
          payment_status: isSuccessfulCollectionStatus(finalStatus) ? 'paid' : finalStatus
        })
        .eq('id', order.id)
        .eq('restaurant_id', restaurantId);
    } catch {
      // Non-fatal
    }
  }

  try {
    await supabase.from('payment_status_history').insert([
      {
        id: generateId('psh'),
        restaurant_id: restaurantId,
        payment_id: data.id,
        from_status: null,
        to_status: finalStatus,
        actor: recordedBy,
        reason: isOrderLinked
          ? `Manual staff entry for ${order.orderNumber}`
          : 'Manual walk-in payment entry',
        created_at: nowIso
      }
    ]);
  } catch {
    // Non-fatal
  }

  return data;
}

/**
 * Fetch all customer payments for a restaurant ordered newest first.
 */
export async function fetchRestaurantCustomerPayments(restaurantId) {
  if (!restaurantId) return [];
  const { data, error } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('payment_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('Error fetching customer_payments:', error.message);
    return [];
  }
  return data || [];
}

/**
 * Build fast lookup map from order_id and order_number to the most recent payment record.
 */
export function buildOrderPaymentLookup(customerPayments = []) {
  const byOrderId = new Map();
  const byOrderNumber = new Map();
  const listByOrderId = new Map();
  const listByOrderNumber = new Map();

  // Sort newest created_at/submitted_at first so resubmissions take precedence in single lookup
  const sortedNewest = [...(customerPayments || [])].sort((a, b) => {
    const tA = new Date(a.submitted_at || a.created_at || 0).getTime();
    const tB = new Date(b.submitted_at || b.created_at || 0).getTime();
    return tB - tA;
  });

  for (const p of sortedNewest) {
    if (p.order_id && !byOrderId.has(String(p.order_id))) {
      byOrderId.set(String(p.order_id), p);
    }
    if (p.order_number && !byOrderNumber.has(String(p.order_number))) {
      byOrderNumber.set(String(p.order_number), p);
    }
  }

  // Chronological oldest-first lists so 1st Payment, 2nd Payment, etc. display in order
  const sortedOldest = [...sortedNewest].reverse();
  for (const p of sortedOldest) {
    if (p.order_id) {
      const k = String(p.order_id);
      if (!listByOrderId.has(k)) listByOrderId.set(k, []);
      listByOrderId.get(k).push(p);
    }
    if (p.order_number) {
      const k = String(p.order_number);
      if (!listByOrderNumber.has(k)) listByOrderNumber.set(k, []);
      listByOrderNumber.get(k).push(p);
    }
  }

  return {
    getForOrder(order) {
      if (!order) return null;
      const ordNum = order.orderNumber || order.order_number;
      return (
        (order.id ? byOrderId.get(String(order.id)) : null) ||
        (ordNum ? byOrderNumber.get(String(ordNum)) : null) ||
        null
      );
    },
    getAllForOrder(order) {
      if (!order) return [];
      const ordNum = order.orderNumber || order.order_number;
      const fromId = order.id ? listByOrderId.get(String(order.id)) || [] : [];
      const fromNum = ordNum ? listByOrderNumber.get(String(ordNum)) || [] : [];
      const merged = [...fromId];
      const seen = new Set(merged.map((p) => p.id));
      for (const p of fromNum) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          merged.push(p);
        }
      }
      return merged.sort((a, b) => {
        const tA = new Date(a.submitted_at || a.created_at || 0).getTime();
        const tB = new Date(b.submitted_at || b.created_at || 0).getTime();
        return tA - tB;
      });
    }
  };
}

/**
 * Compute collection metrics strictly counting verified (online) + collected (cash).
 * Pending verification, awaiting collection, and rejected payments are NEVER included in collected totals.
 */
export function computeCollectionMetrics(payments = []) {
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();

  const initBucket = () => ({
    totalAmount: 0,
    totalCount: 0,
    cashAmount: 0,
    cashCount: 0,
    onlineAmount: 0,
    onlineCount: 0,
    cashPct: 0,
    onlinePct: 0
  });

  const today = initBucket();
  const allTime = initBucket();
  let pendingVerificationCount = 0;
  let awaitingCollectionCount = 0;

  for (const p of payments || []) {
    const status = String(p.payment_status || '').toLowerCase();
    if (status === PAYMENT_STATUS.PENDING_VERIFICATION) pendingVerificationCount += 1;
    if (status === PAYMENT_STATUS.AWAITING_COLLECTION) awaitingCollectionCount += 1;

    if (!isSuccessfulCollectionStatus(status)) continue;

    const amt = Number(p.verified_amount ?? p.expected_amount ?? 0);
    const isCash = p.payment_type === PAYMENT_TYPES.CASH || String(p.provider_name_snapshot || '').toLowerCase() === 'cash';

    allTime.totalAmount += amt;
    allTime.totalCount += 1;
    if (isCash) {
      allTime.cashAmount += amt;
      allTime.cashCount += 1;
    } else {
      allTime.onlineAmount += amt;
      allTime.onlineCount += 1;
    }

    const dt = new Date(p.payment_at || p.created_at || 0);
    if (dt.getFullYear() === todayY && dt.getMonth() === todayM && dt.getDate() === todayD) {
      today.totalAmount += amt;
      today.totalCount += 1;
      if (isCash) {
        today.cashAmount += amt;
        today.cashCount += 1;
      } else {
        today.onlineAmount += amt;
        today.onlineCount += 1;
      }
    }
  }

  const finalizePct = (b) => {
    if (b.totalAmount > 0) {
      b.cashPct = Math.round((b.cashAmount / b.totalAmount) * 100);
      b.onlinePct = 100 - b.cashPct;
    }
    return b;
  };

  return {
    today: finalizePct(today),
    allTime: finalizePct(allTime),
    pendingVerificationCount,
    awaitingCollectionCount
  };
}

/**
 * Formula-injection safe CSV export scoped strictly to visible restaurant rows.
 */
export function exportCustomerPaymentsCsv(payments = [], currency = '৳', filenamePrefix = 'PhoneMenu-Payments') {
  const csvCell = (value) => {
    let text = String(value ?? '');
    if (/^\s*[=+\-@]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replaceAll('"', '""')}"`;
  };

  const headers = [
    'Transaction ID',
    'DGM Order ID',
    'Customer',
    'Table',
    'Payment Type',
    'Provider',
    'Merchant Number',
    'Currency',
    'Amount',
    'Status',
    'Payment Date & Time',
    'Customer Payment Number',
    'Provider Trx ID',
    'Source',
    'Recorded By',
    'Reviewed By',
    'Rejection Reason',
    'Note'
  ];

  const rows = [headers];
  for (const r of payments) {
    rows.push([
      r.public_transaction_id || r.id,
      r.order_number || 'Walk-in',
      r.customer_name || 'Customer',
      r.table_number || '',
      r.payment_type === PAYMENT_TYPES.CASH ? 'Cash Payment' : 'Online Payment',
      r.provider_name_snapshot || '',
      r.merchant_number_snapshot || '',
      r.currency || currency,
      Number(r.verified_amount ?? r.expected_amount ?? 0).toFixed(2),
      getPaymentStatusMeta(r.payment_status).label,
      r.payment_at || r.created_at || '',
      r.customer_payment_number || '',
      r.external_transaction_id || '',
      r.payment_source === PAYMENT_SOURCES.MANUAL_ENTRY ? 'Manual Entry' : 'Customer Checkout',
      r.recorded_by || '',
      r.verified_by || '',
      r.rejection_reason || '',
      r.note || ''
    ]);
  }

  const csvContent = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff', csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${todayStr}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
