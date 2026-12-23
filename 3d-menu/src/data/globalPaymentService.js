import { supabase } from '../lib/supabaseClient';

export const PAYMENT_MODES = {
  CATEGORY_ONLY: 'CATEGORY_ONLY',
  GATEWAY_ENABLED: 'GATEWAY_ENABLED',
  LEGACY_PAYMENT: 'LEGACY_PAYMENT'
};

export const PAYMENT_COUNTRIES = [
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩', defaultCurrency: '৳' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', defaultCurrency: 'CA$' },
  { code: 'US', name: 'United States', flag: '🇺🇸', defaultCurrency: '$' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', defaultCurrency: '£' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', defaultCurrency: 'AED' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', defaultCurrency: 'SAR' },
  { code: 'IN', name: 'India', flag: '🇮🇳', defaultCurrency: '₹' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰', defaultCurrency: 'PKR' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', defaultCurrency: 'S$' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', defaultCurrency: 'RM' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', defaultCurrency: 'A$' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵', defaultCurrency: '¥' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', defaultCurrency: '€' },
  { code: 'FR', name: 'France', flag: '🇫🇷', defaultCurrency: '€' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦', defaultCurrency: 'QAR' },
  { code: 'KW', name: 'Kuwait', flag: '🇰🇼', defaultCurrency: 'KWD' },
  { code: 'OM', name: 'Oman', flag: '🇴🇲', defaultCurrency: 'OMR' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷', defaultCurrency: '₺' }
];

export function getCountryMeta(code = 'BD') {
  const clean = String(code || 'BD').trim().toUpperCase();
  return (
    PAYMENT_COUNTRIES.find((c) => c.code === clean) || {
      code: clean,
      name: clean,
      flag: '🌍',
      defaultCurrency: '$'
    }
  );
}

function makeId(prefix = 'gpm') {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }
  } catch {
    // Fallback below
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function logPaymentAuditEvent({
  restaurantId = null,
  entityType,
  entityId,
  action,
  actorId = 'Super Admin',
  changeSummary = {}
}) {
  try {
    await supabase.from('payment_audit_events').insert([
      {
        id: makeId('pae'),
        restaurant_id: restaurantId,
        entity_type: entityType,
        entity_id: entityId,
        action,
        actor_id: actorId,
        change_summary: changeSummary,
        created_at: new Date().toISOString()
      }
    ]);
  } catch (err) {
    console.warn('payment_audit_events log warning:', err?.message || err);
  }
}

/**
 * Helper: find READY gateway registry row for a payment option + country.
 */
export function findReadyGatewayForOption(optionId, countryCode, gatewayRegistry = []) {
  if (!optionId) return null;
  const cleanCountry = String(countryCode || '').trim().toUpperCase();
  return (
    (gatewayRegistry || []).find(
      (g) =>
        g.payment_option_id === optionId &&
        String(g.status || '').toUpperCase() === 'READY' &&
        (!cleanCountry ||
          !Array.isArray(g.supported_countries) ||
          g.supported_countries.map((c) => String(c).toUpperCase()).includes(cleanCountry))
    ) || null
  );
}

/**
 * Helper: check if an option has ANY READY developer gateway registered (regardless of country filter).
 */
export function hasAnyReadyGateway(optionId, gatewayRegistry = []) {
  if (!optionId) return null;
  return (
    (gatewayRegistry || []).find(
      (g) =>
        g.payment_option_id === optionId &&
        String(g.status || '').toUpperCase() === 'READY'
    ) || null
  );
}

/**
 * Load the complete Global Payment catalog for Super Admin.
 */
export async function fetchGlobalPaymentCatalog() {
  const [optRes, countryRes, regRes, permRes, optSetRes, restoRes, masterSetRes, provRes] =
    await Promise.all([
      supabase
        .from('global_payment_options')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase.from('payment_option_countries').select('*'),
      supabase.from('payment_gateway_registry').select('*'),
      supabase.from('restaurant_payment_permissions').select('*'),
      supabase.from('restaurant_payment_option_settings').select('*'),
      supabase
        .from('restaurants')
        .select('id, name, address, currency, status, country_code, logo, display_id')
        .order('name', { ascending: true }),
      supabase.from('restaurant_payment_settings').select('restaurant_id, enabled, cash_enabled, online_qr_enabled'),
      supabase
        .from('restaurant_payment_providers')
        .select('id, restaurant_id, payment_option_id, provider_name, merchant_number, is_active, is_archived')
        .eq('is_archived', false)
    ]);

  if (optRes.error) throw new Error(optRes.error.message || 'Failed to load payment options.');

  return {
    options: optRes.data || [],
    countries: countryRes.data || [],
    gatewayRegistry: regRes.data || [],
    permissions: permRes.data || [],
    optionSettings: optSetRes.data || [],
    restaurants: (restoRes.data || []).map((r) => ({
      ...r,
      country_code: String(r.country_code || 'BD').toUpperCase()
    })),
    masterSettings: masterSetRes.data || [],
    providers: provRes.data || []
  };
}

/**
 * Generate the next immutable PM-xxx option code.
 */
function getNextOptionCode(existingOptions = []) {
  let maxNum = 0;
  for (const opt of existingOptions) {
    const match = String(opt.option_code || '').match(/PM-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `PM-${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Create a new root payment category or subcategory (2-level hierarchy only).
 * Does NOT auto-create country/restaurant grants or gateway registry entries.
 */
export async function createGlobalPaymentOption({
  name,
  parentId = null,
  logoUrl = null,
  description = '',
  iconKey = '',
  actorId = 'Super Admin'
}) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Payment option name is required.');

  const { data: allOpts, error: loadErr } = await supabase
    .from('global_payment_options')
    .select('*');
  if (loadErr) throw new Error(loadErr.message || 'Failed to validate existing payment options.');

  const cleanParentId = parentId || null;
  if (cleanParentId) {
    const parent = (allOpts || []).find((o) => o.id === cleanParentId);
    if (!parent) throw new Error('Selected parent category does not exist.');
    if (parent.parent_id) throw new Error('Only 2 levels are supported (Category → Subcategory).');
    if (parent.status !== 'active') throw new Error('Parent category must be active.');
  }

  const normalizedName = cleanName.toLowerCase();
  const duplicate = (allOpts || []).find(
    (o) =>
      (o.parent_id || null) === cleanParentId &&
      String(o.name || '').trim().toLowerCase() === normalizedName &&
      o.status !== 'archived'
  );
  if (duplicate) {
    throw new Error(`"${cleanName}" already exists under this level.`);
  }

  const peers = (allOpts || []).filter((o) => (o.parent_id || null) === cleanParentId);
  const optionCode = getNextOptionCode(allOpts || []);
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'opt';
  const newId = `gpo_${slug}_${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();

  const row = {
    id: newId,
    option_code: optionCode,
    name: cleanName,
    parent_id: cleanParentId,
    logo_url: logoUrl || null,
    description: String(description || '').trim() || (cleanParentId ? `Direct payment via ${cleanName}` : `Pay via ${cleanName}`),
    icon_key: iconKey || (cleanParentId ? 'wallet' : 'online'),
    status: 'active',
    sort_order: peers.length + 1,
    created_by: actorId,
    created_at: nowIso,
    updated_at: nowIso
  };

  const { data, error } = await supabase
    .from('global_payment_options')
    .insert([row])
    .select()
    .single();
  if (error) throw new Error(error.message || 'Failed to create payment option.');

  await logPaymentAuditEvent({
    entityType: 'global_payment_option',
    entityId: data.id,
    action: cleanParentId ? 'subcategory_created' : 'category_created',
    actorId,
    changeSummary: { option_code: optionCode, name: cleanName, parent_id: cleanParentId }
  });

  return data;
}

/**
 * Edit mutable fields of a global payment option (name, logo, description, status).
 * Never mutates option_code or historical transactions.
 */
export async function updateGlobalPaymentOption(
  id,
  { name, logoUrl, description, status, actorId = 'Super Admin' }
) {
  if (!id) throw new Error('Payment option ID is required.');
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Payment option name is required.');

  const validStatus = ['active', 'disabled', 'archived'].includes(status) ? status : 'active';
  const nowIso = new Date().toISOString();

  const patch = {
    name: cleanName,
    status: validStatus,
    updated_at: nowIso
  };
  if (logoUrl !== undefined) patch.logo_url = logoUrl || null;
  if (description !== undefined) patch.description = String(description || '').trim();

  const { data, error } = await supabase
    .from('global_payment_options')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message || 'Failed to update payment option.');

  await logPaymentAuditEvent({
    entityType: 'global_payment_option',
    entityId: id,
    action: 'option_updated',
    actorId,
    changeSummary: { name: cleanName, status: validStatus, logo_updated: logoUrl !== undefined }
  });

  return data;
}

/**
 * Assign a payment option to a country and explicitly selected restaurants.
 */
export async function assignPaymentOptionToRestaurants({
  paymentOptionId,
  countryCode,
  restaurantIds = [],
  paymentAccessEnabled = true,
  gatewayAccessEnabled = false,
  actorId = 'Super Admin'
}) {
  if (!paymentOptionId) throw new Error('Select a payment option.');
  const cleanCountry = String(countryCode || '').trim().toUpperCase();
  if (!cleanCountry) throw new Error('Select a country.');
  if (!Array.isArray(restaurantIds) || restaurantIds.length === 0) {
    throw new Error('Select at least one restaurant.');
  }

  const catalog = await fetchGlobalPaymentCatalog();
  const option = catalog.options.find((o) => o.id === paymentOptionId);
  if (!option) throw new Error('Selected payment option not found.');

  // Validate country match on selected restaurants
  const selectedRestos = catalog.restaurants.filter((r) => restaurantIds.includes(r.id));
  const invalidResto = selectedRestos.find((r) => String(r.country_code || 'BD').toUpperCase() !== cleanCountry);
  if (invalidResto) {
    throw new Error(`Restaurant "${invalidResto.name}" is not registered in ${getCountryMeta(cleanCountry).name}.`);
  }

  // Validate parent access when assigning a subcategory
  if (option.parent_id) {
    const parentCountryActive = catalog.countries.some(
      (c) => c.payment_option_id === option.parent_id && c.country_code === cleanCountry && c.is_active
    );
    if (!parentCountryActive) {
      const parent = catalog.options.find((o) => o.id === option.parent_id);
      throw new Error(
        `Assign parent category "${parent?.name || option.parent_id}" to ${getCountryMeta(cleanCountry).name} first.`
      );
    }
    for (const r of selectedRestos) {
      const hasParentPerm = catalog.permissions.some(
        (p) =>
          p.restaurant_id === r.id &&
          p.payment_option_id === option.parent_id &&
          p.payment_access_enabled
      );
      if (!hasParentPerm) {
        const parent = catalog.options.find((o) => o.id === option.parent_id);
        throw new Error(
          `Grant "${parent?.name || 'Parent Category'}" access to "${r.name}" before assigning "${option.name}".`
        );
      }
    }
  }

  // Validate gateway readiness before allowing gateway_access_enabled
  const readyGateway = findReadyGatewayForOption(paymentOptionId, cleanCountry, catalog.gatewayRegistry);
  const safeGatewayAccess = Boolean(gatewayAccessEnabled && readyGateway);
  const nowIso = new Date().toISOString();

  // Upsert country availability
  const { error: cErr } = await supabase.from('payment_option_countries').upsert(
    [
      {
        id: `poc_${paymentOptionId}_${cleanCountry.toLowerCase()}`,
        payment_option_id: paymentOptionId,
        country_code: cleanCountry,
        is_active: true,
        created_at: nowIso
      }
    ],
    { onConflict: 'payment_option_id,country_code' }
  );
  if (cErr) throw new Error(cErr.message || 'Failed to assign country availability.');

  // Upsert restaurant permissions
  const permRows = selectedRestos.map((r) => ({
    id: `rpp_${r.id}_${paymentOptionId}`,
    restaurant_id: r.id,
    payment_option_id: paymentOptionId,
    country_code: cleanCountry,
    payment_access_enabled: Boolean(paymentAccessEnabled),
    gateway_access_enabled: safeGatewayAccess,
    assigned_by: actorId,
    assigned_at: nowIso,
    updated_at: nowIso
  }));

  const { data: savedPerms, error: pErr } = await supabase
    .from('restaurant_payment_permissions')
    .upsert(permRows, { onConflict: 'restaurant_id,payment_option_id' })
    .select();
  if (pErr) throw new Error(pErr.message || 'Failed to assign payment option to restaurants.');

  await logPaymentAuditEvent({
    entityType: 'restaurant_payment_permissions',
    entityId: paymentOptionId,
    action: 'option_assigned',
    actorId,
    changeSummary: {
      country_code: cleanCountry,
      restaurant_ids: selectedRestos.map((r) => r.id),
      payment_access_enabled: Boolean(paymentAccessEnabled),
      gateway_access_enabled: safeGatewayAccess
    }
  });

  return savedPerms || permRows;
}

/**
 * Update Payment Access / Gateway Setup Access for a restaurant permission row.
 */
export async function updateRestaurantPaymentPermission(
  permissionId,
  { paymentAccessEnabled, gatewayAccessEnabled, actorId = 'Super Admin' }
) {
  if (!permissionId) throw new Error('Permission ID is required.');
  const { data: current, error: fetchErr } = await supabase
    .from('restaurant_payment_permissions')
    .select('*')
    .eq('id', permissionId)
    .maybeSingle();
  if (fetchErr || !current) throw new Error('Permission record not found.');

  let nextGateway = current.gateway_access_enabled;
  if (gatewayAccessEnabled !== undefined) {
    if (gatewayAccessEnabled) {
      const { data: regs } = await supabase
        .from('payment_gateway_registry')
        .select('*')
        .eq('payment_option_id', current.payment_option_id);
      const ready = findReadyGatewayForOption(current.payment_option_id, current.country_code, regs || []);
      if (!ready) {
        throw new Error('No READY gateway handler is developed for this option and country.');
      }
      nextGateway = true;
    } else {
      nextGateway = false;
    }
  }

  const nextPayment =
    paymentAccessEnabled !== undefined ? Boolean(paymentAccessEnabled) : current.payment_access_enabled;

  const { data: updated, error: updErr } = await supabase
    .from('restaurant_payment_permissions')
    .update({
      payment_access_enabled: nextPayment,
      gateway_access_enabled: nextPayment ? nextGateway : false,
      updated_at: new Date().toISOString()
    })
    .eq('id', permissionId)
    .select()
    .single();
  if (updErr) throw new Error(updErr.message || 'Failed to update permission.');

  await logPaymentAuditEvent({
    restaurantId: current.restaurant_id,
    entityType: 'restaurant_payment_permission',
    entityId: permissionId,
    action: 'permission_updated',
    actorId,
    changeSummary: {
      payment_option_id: current.payment_option_id,
      payment_access_enabled: updated.payment_access_enabled,
      gateway_access_enabled: updated.gateway_access_enabled
    }
  });

  return updated;
}

/**
 * Remove a specific restaurant assignment WITHOUT deleting historical transactions or providers.
 */
export async function removeRestaurantPaymentPermission(permissionId, { actorId = 'Super Admin' } = {}) {
  if (!permissionId) throw new Error('Permission ID is required.');
  const { data: current } = await supabase
    .from('restaurant_payment_permissions')
    .select('*')
    .eq('id', permissionId)
    .maybeSingle();

  if (current) {
    // Also remove any child permissions for this restaurant if removing a parent
    const { data: childOpts } = await supabase
      .from('global_payment_options')
      .select('id')
      .eq('parent_id', current.payment_option_id);
    if (childOpts && childOpts.length > 0) {
      await supabase
        .from('restaurant_payment_permissions')
        .delete()
        .eq('restaurant_id', current.restaurant_id)
        .in('payment_option_id', childOpts.map((c) => c.id));
    }
  }

  const { error } = await supabase
    .from('restaurant_payment_permissions')
    .delete()
    .eq('id', permissionId);
  if (error) throw new Error(error.message || 'Failed to remove assignment.');

  await logPaymentAuditEvent({
    restaurantId: current?.restaurant_id || null,
    entityType: 'restaurant_payment_permission',
    entityId: permissionId,
    action: 'assignment_removed',
    actorId,
    changeSummary: { payment_option_id: current?.payment_option_id || null }
  });
}

/**
 * Update a restaurant's registered country code (e.g. BD, CA, US, GB, AE).
 */
export async function updateRestaurantCountryCode(restaurantId, countryCode, actorId = 'Super Admin') {
  if (!restaurantId) throw new Error('Restaurant ID is required.');
  const cleanCountry = String(countryCode || 'BD').trim().toUpperCase();
  const { data, error } = await supabase
    .from('restaurants')
    .update({ country_code: cleanCountry })
    .eq('id', restaurantId)
    .select()
    .single();
  if (error) throw new Error(error.message || 'Failed to update restaurant country.');

  await logPaymentAuditEvent({
    restaurantId,
    entityType: 'restaurant',
    entityId: restaurantId,
    action: 'country_updated',
    actorId,
    changeSummary: { country_code: cleanCountry }
  });
  return data;
}

/**
 * Authoritative permission resolver for BOTH Restaurant Settings and Customer Checkout.
 */
export async function resolveRestaurantPaymentCapabilities(restaurantId) {
  if (!restaurantId) {
    return {
      restaurantId: null,
      countryCode: 'BD',
      currency: '৳',
      masterEnabled: false,
      hasV2Permissions: false,
      authorizedCategories: [],
      checkoutCategories: [],
      optionSettingsMap: {},
      gatewayPermittedProviders: []
    };
  }

  const [restoRes, masterRes, optRes, countryRes, permRes, optSetRes, regRes, provRes] =
    await Promise.all([
      supabase
        .from('restaurants')
        .select('id, name, country_code, currency')
        .eq('id', restaurantId)
        .maybeSingle(),
      supabase
        .from('restaurant_payment_settings')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .maybeSingle(),
      supabase
        .from('global_payment_options')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase.from('payment_option_countries').select('*').eq('is_active', true),
      supabase
        .from('restaurant_payment_permissions')
        .select('*')
        .eq('restaurant_id', restaurantId),
      supabase
        .from('restaurant_payment_option_settings')
        .select('*')
        .eq('restaurant_id', restaurantId),
      supabase.from('payment_gateway_registry').select('*'),
      supabase
        .from('restaurant_payment_providers')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_archived', false)
        .order('sort_order', { ascending: true })
    ]);

  const restaurant = restoRes.data || {};
  const countryCode = String(restaurant.country_code || 'BD').toUpperCase();
  const currency = restaurant.currency || masterRes.data?.currency || '৳';
  const masterEnabled = Boolean(masterRes.data?.enabled);

  const options = optRes.data || [];
  const countries = countryRes.data || [];
  const permissions = permRes.data || [];
  const optionSettings = optSetRes.data || [];
  const registry = regRes.data || [];
  const providers = provRes.data || [];

  const permByOpt = new Map(permissions.map((p) => [p.payment_option_id, p]));
  const settingByOpt = new Map(optionSettings.map((s) => [s.payment_option_id, s]));
  const optionSettingsMap = {};
  for (const s of optionSettings) {
    optionSettingsMap[s.payment_option_id] = Boolean(s.is_enabled);
  }

  const isCountryAllowed = (optId) =>
    countries.some((c) => c.payment_option_id === optId && String(c.country_code).toUpperCase() === countryCode);

  const rootOptions = options.filter((o) => !o.parent_id && o.status === 'active');
  const authorizedCategories = [];
  const allGatewayPermitted = [];

  for (const cat of rootOptions) {
    const perm = permByOpt.get(cat.id);
    if (!perm || !perm.payment_access_enabled || !isCountryAllowed(cat.id)) {
      continue;
    }

    const optSetting = settingByOpt.get(cat.id);
    // Fallback to legacy restaurant_payment_settings flags if no per-option setting row yet
    let isEnabled = optSetting ? Boolean(optSetting.is_enabled) : false;
    if (!optSetting && masterRes.data) {
      if (cat.id === 'gpo_cash') isEnabled = Boolean(masterRes.data.cash_enabled);
      if (cat.id === 'gpo_qr') isEnabled = Boolean(masterRes.data.online_qr_enabled);
    }

    const childOptions = options.filter((o) => o.parent_id === cat.id && o.status === 'active');
    const authorizedProviders = [];
    const gatewayPermittedProviders = [];
    const checkoutEligibleProviders = [];
    const checkoutProviders = [];

    for (const child of childOptions) {
      const childPerm = permByOpt.get(child.id);
      if (!childPerm || !childPerm.payment_access_enabled || !isCountryAllowed(child.id)) {
        continue;
      }

      const readyGateway = findReadyGatewayForOption(child.id, countryCode, registry);
      const canConfigureGateway = Boolean(childPerm.gateway_access_enabled && readyGateway);

      // Find restaurant merchant config row for this child provider
      const merchantConfig =
        providers.find(
          (p) =>
            p.payment_option_id === child.id ||
            (!p.payment_option_id &&
              String(p.provider_name || '').trim().toLowerCase() === String(child.name || '').trim().toLowerCase())
        ) || null;

      const childSetting = settingByOpt.get(child.id);
      const childEnabled = childSetting
        ? Boolean(childSetting.is_enabled)
        : Boolean(merchantConfig?.is_active);

      const enrichedChild = {
        ...child,
        parentId: cat.id,
        parentName: cat.name,
        permissionId: childPerm.id,
        gatewayAccessEnabled: Boolean(childPerm.gateway_access_enabled),
        readyGateway,
        canConfigureGateway,
        isEnabled: childEnabled,
        merchantConfig
      };

      authorizedProviders.push(enrichedChild);

      const hasCompleteGatewayConfig = Boolean(
        canConfigureGateway &&
          merchantConfig &&
          merchantConfig.is_active !== false &&
          String(merchantConfig.merchant_number || '').trim() &&
          String(merchantConfig.qr_image_url || '').trim()
      );

      if (canConfigureGateway) {
        gatewayPermittedProviders.push(enrichedChild);
        allGatewayPermitted.push(enrichedChild);
      }

      if (hasCompleteGatewayConfig) {
        const gwProvider = {
          ...merchantConfig,
          logo_url: child.logo_url || merchantConfig.logo_url || null,
          provider_name: merchantConfig.provider_name || child.name,
          payment_option_id: child.id,
          gateway_registry_id: readyGateway.id,
          gateway_key: readyGateway.gateway_key,
          gateway_type: readyGateway.gateway_type,
          hasActiveGateway: true,
          mode: PAYMENT_MODES.GATEWAY_ENABLED
        };
        checkoutEligibleProviders.push(gwProvider);
        checkoutProviders.push(gwProvider);
      } else {
        // Payment Access is ON, Gateway Setup is OFF (or incomplete/not developed):
        // Keep subcategory VISIBLE in Digital Menu as a Direct / Category-Only option!
        checkoutProviders.push({
          id: child.id,
          payment_option_id: child.id,
          provider_name: child.name,
          logo_url: child.logo_url || merchantConfig?.logo_url || null,
          gateway_registry_id: null,
          hasActiveGateway: false,
          mode: PAYMENT_MODES.CATEGORY_ONLY
        });
      }
    }

    const mode =
      checkoutEligibleProviders.length > 0
        ? PAYMENT_MODES.GATEWAY_ENABLED
        : PAYMENT_MODES.CATEGORY_ONLY;

    authorizedCategories.push({
      ...cat,
      permissionId: perm.id,
      isEnabled,
      mode,
      hasChildren: checkoutProviders.length > 0,
      hasGatewayPermission: gatewayPermittedProviders.length > 0,
      authorizedProviders,
      gatewayPermittedProviders,
      checkoutEligibleProviders,
      checkoutProviders
    });
  }

  const checkoutCategories = masterEnabled
    ? authorizedCategories.filter((c) => c.isEnabled)
    : [];

  return {
    restaurantId,
    countryCode,
    currency,
    masterEnabled,
    hasV2Permissions: permissions.length > 0,
    authorizedCategories,
    checkoutCategories,
    optionSettingsMap,
    gatewayPermittedProviders: allGatewayPermitted
  };
}

/**
 * Save per-option restaurant toggles to restaurant_payment_option_settings.
 */
export async function saveRestaurantOptionSettings(restaurantId, optionSettingsMap = {}) {
  if (!restaurantId) return;
  const entries = Object.entries(optionSettingsMap || {});
  if (entries.length === 0) return;

  const nowIso = new Date().toISOString();
  const rows = entries.map(([paymentOptionId, isEnabled], idx) => ({
    id: `rpos_${restaurantId}_${paymentOptionId}`,
    restaurant_id: restaurantId,
    payment_option_id: paymentOptionId,
    is_enabled: Boolean(isEnabled),
    sort_order: idx + 1,
    published_at: nowIso,
    updated_at: nowIso
  }));

  const { error } = await supabase
    .from('restaurant_payment_option_settings')
    .upsert(rows, { onConflict: 'restaurant_id,payment_option_id' });
  if (error) {
    console.warn('saveRestaurantOptionSettings warning:', error.message);
  }
}

/**
 * Customer checkout descriptor — returns authorized & enabled categories + eligible providers.
 * Includes safe legacy fallback if a restaurant has no V2 permissions assigned yet.
 */
export async function fetchCustomerCheckoutPaymentMethods(restaurantId) {
  const caps = await resolveRestaurantPaymentCapabilities(restaurantId);
  return {
    enabled: caps.masterEnabled && caps.checkoutCategories.length > 0,
    masterEnabled: caps.masterEnabled,
    hasV2Permissions: caps.hasV2Permissions,
    countryCode: caps.countryCode,
    currency: caps.currency,
    categories: caps.checkoutCategories
  };
}

/**
 * Verify a CATEGORY_ONLY (or Cash / POS / Online) payment record.
 * Transitions awaiting_collection -> verified so customer menu shows Verified badge immediately.
 */
export async function verifyCategoryOnlyPayment({
  paymentId,
  restaurantId,
  verifiedBy = 'Restaurant Staff',
  actualPaymentMethod = null,
  receiptReference = null,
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

  if (fetchErr || !current) throw new Error('Payment record not found.');
  if (
    current.payment_status !== 'awaiting_collection' &&
    current.payment_status !== 'pending_verification'
  ) {
    throw new Error(`Payment is already "${current.payment_status}".`);
  }

  const nowIso = new Date().toISOString();
  const cleanRef = String(receiptReference || '').trim() || null;
  const preferredMethod =
    String(
      current.preferred_payment_method ||
        current.provider_name_snapshot ||
        current.payment_category_name_snapshot ||
        'Cash Payment'
    ).trim();
  const cleanActual = String(actualPaymentMethod || preferredMethod).trim() || preferredMethod;
  const methodChanged = cleanActual.toLowerCase() !== preferredMethod.toLowerCase();
  const actualIsCash = cleanActual.toLowerCase().includes('cash');
  const nextPaymentType = methodChanged
    ? actualIsCash
      ? 'cash'
      : 'category_only'
    : current.payment_type;

  const { data: updated, error: updErr } = await supabase
    .from('customer_payments')
    .update({
      payment_status: 'verified',
      payment_type: nextPaymentType,
      preferred_payment_method: preferredMethod,
      actual_payment_method: cleanActual,
      verified_amount: current.expected_amount,
      verified_amount_minor: current.expected_amount_minor,
      collected_at: nowIso,
      verified_at: nowIso,
      verified_by: verifiedBy,
      receipt_reference: cleanRef || current.receipt_reference || null,
      external_transaction_id: cleanRef || current.external_transaction_id || null,
      note: note !== null && note !== undefined ? note : current.note,
      updated_at: nowIso
    })
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .select()
    .maybeSingle();

  if (updErr || !updated) {
    throw new Error(updErr?.message || 'Could not confirm payment.');
  }

  if (updated.order_id) {
    try {
      await supabase
        .from('orders')
        .update({ payment_status: 'paid', payment_method: cleanActual })
        .eq('id', updated.order_id)
        .eq('restaurant_id', restaurantId);
    } catch {
      // Non-fatal
    }
  }

  await logPaymentAuditEvent({
    restaurantId,
    entityType: 'customer_payment',
    entityId: paymentId,
    action: 'category_payment_verified',
    actorId: verifiedBy,
    changeSummary: {
      preferred_payment_method: preferredMethod,
      actual_payment_method: cleanActual,
      method_changed: methodChanged,
      receipt_reference: cleanRef,
      amount: current.expected_amount
    }
  });

  try {
    await supabase.from('payment_status_history').insert([
      {
        id: makeId('psh'),
        restaurant_id: restaurantId,
        payment_id: paymentId,
        from_status: current.payment_status,
        to_status: 'verified',
        actor: verifiedBy,
        reason: methodChanged
          ? `Payment verified via ${cleanActual} (Preferred: ${preferredMethod})${cleanRef ? ` · Ref: ${cleanRef}` : ''}`
          : cleanRef
          ? `Direct payment confirmed (Ref: ${cleanRef})`
          : 'Direct payment confirmed by restaurant staff',
        created_at: nowIso
      }
    ]);
  } catch {
    // Non-fatal
  }

  return updated;
}

/**
 * Reject an awaiting_collection or pending_verification category-only payment with reason.
 */
export async function rejectCategoryOnlyPayment({
  paymentId,
  restaurantId,
  rejectedBy = 'Restaurant Staff',
  rejectionReason = 'Payment not received'
}) {
  if (!paymentId || !restaurantId) {
    throw new Error('Payment ID and Restaurant ID are required.');
  }
  const cleanReason = String(rejectionReason || '').trim() || 'Payment not received';
  const nowIso = new Date().toISOString();

  const { data: current } = await supabase
    .from('customer_payments')
    .select('*')
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  if (!current) throw new Error('Payment record not found.');

  const { data: updated, error } = await supabase
    .from('customer_payments')
    .update({
      payment_status: 'rejected',
      rejection_reason: cleanReason,
      verified_at: nowIso,
      verified_by: rejectedBy,
      updated_at: nowIso
    })
    .eq('id', paymentId)
    .eq('restaurant_id', restaurantId)
    .select()
    .maybeSingle();

  if (error || !updated) {
    throw new Error(error?.message || 'Failed to reject payment.');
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

  await logPaymentAuditEvent({
    restaurantId,
    entityType: 'customer_payment',
    entityId: paymentId,
    action: 'category_payment_rejected',
    actorId: rejectedBy,
    changeSummary: { reason: cleanReason }
  });

  try {
    await supabase.from('payment_status_history').insert([
      {
        id: makeId('psh'),
        restaurant_id: restaurantId,
        payment_id: paymentId,
        from_status: current.payment_status,
        to_status: 'rejected',
        actor: rejectedBy,
        reason: cleanReason,
        created_at: nowIso
      }
    ]);
  } catch {
    // Non-fatal
  }

  return updated;
}
