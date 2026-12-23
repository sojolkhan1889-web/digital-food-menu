import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  Pencil,
  MoreHorizontal,
  X,
  Upload,
  Banknote,
  QrCode,
  Globe,
  CreditCard,
  Wallet,
  AlertTriangle,
  Trash2,
  EyeOff,
  Store,
  Info,
  Layers,
  GitBranch,
  RefreshCw,
  Check
} from 'lucide-react';
import {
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
  updateRestaurantCountryCode
} from '../../data/globalPaymentService';
import { resolveMediaUrl, uploadMediaFile } from '../../lib/mediaStorageService';

const MAX_LOGO_BYTES = 1 * 1024 * 1024; // 1 MB

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function OptionIcon({ option, size = 36 }) {
  const logoSrc = option?.logo_url ? resolveMediaUrl(option.logo_url) : null;
  if (logoSrc) {
    return (
      <div
        className="shrink-0 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden"
        style={{ width: size, height: size }}
      >
        <img
          src={logoSrc}
          alt={option.name || 'Logo'}
          className="w-full h-full object-contain p-0.5"
        />
      </div>
    );
  }

  const key = String(option?.icon_key || option?.name || '').toLowerCase();
  if (key.includes('cash')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white"
        style={{ width: size, height: size, backgroundColor: '#16A34A' }}
      >
        <Banknote size={Math.round(size * 0.52)} />
      </div>
    );
  }
  if (key.includes('qr')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white"
        style={{ width: size, height: size, backgroundColor: '#F97316' }}
      >
        <QrCode size={Math.round(size * 0.52)} />
      </div>
    );
  }
  if (key.includes('online')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white"
        style={{ width: size, height: size, backgroundColor: '#2563EB' }}
      >
        <Globe size={Math.round(size * 0.52)} />
      </div>
    );
  }
  if (key.includes('pos') || key.includes('card')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white"
        style={{ width: size, height: size, backgroundColor: '#7C3AED' }}
      >
        <CreditCard size={Math.round(size * 0.52)} />
      </div>
    );
  }
  if (key.includes('bkash')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white font-bold text-xs"
        style={{ width: size, height: size, backgroundColor: '#E2136E' }}
      >
        bK
      </div>
    );
  }
  if (key.includes('nagad')) {
    return (
      <div
        className="shrink-0 rounded-lg flex items-center justify-center text-white font-bold text-xs"
        style={{ width: size, height: size, backgroundColor: '#ED4E13' }}
      >
        NG
      </div>
    );
  }
  return (
    <div
      className="shrink-0 rounded-lg flex items-center justify-center text-white"
      style={{ width: size, height: size, backgroundColor: '#475569' }}
    >
      <Wallet size={Math.round(size * 0.52)} />
    </div>
  );
}

function ToggleSwitch({ checked, disabled = false, title = '', onChange }) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
      } ${checked ? 'bg-[#16A34A]' : 'bg-slate-300'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function StatusPill({ variant = 'active', label }) {
  const styles = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    enabled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    disabled: 'bg-slate-100 text-slate-600 border-slate-200',
    blocked: 'bg-slate-100 text-slate-600 border-slate-200',
    archived: 'bg-rose-50 text-rose-700 border-rose-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200'
  };
  const dotColors = {
    active: 'bg-emerald-500',
    enabled: 'bg-emerald-500',
    ready: 'bg-emerald-500',
    disabled: 'bg-slate-400',
    blocked: 'bg-slate-400',
    archived: 'bg-rose-500',
    warning: 'bg-amber-500'
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${
        styles[variant] || styles.disabled
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant] || dotColors.disabled}`} />
      {label}
    </span>
  );
}

export default function GlobalPaymentMethodsView({ onShowToast, onSyncLive }) {
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'access'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [catalog, setCatalog] = useState({
    options: [],
    countries: [],
    gatewayRegistry: [],
    permissions: [],
    optionSettings: [],
    restaurants: [],
    masterSettings: [],
    providers: []
  });

  // Catalog filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCountry, setFilterCountry] = useState('ALL');
  const [filterRestaurant, setFilterRestaurant] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [expandedParents, setExpandedParents] = useState({ gpo_qr: true });

  // Restaurant Access tab selectors
  const [accessCountry, setAccessCountry] = useState('BD');
  const [accessRestaurantId, setAccessRestaurantId] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuContainerRef = useRef(null);

  // Modals
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [showNewSubModal, setShowNewSubModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [editingOption, setEditingOption] = useState(null);
  const [confirmDisableGateway, setConfirmDisableGateway] = useState(null);
  const [confirmRemovePerm, setConfirmRemovePerm] = useState(null);

  // New Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catLogoUrl, setCatLogoUrl] = useState('');
  const [catLogoFileName, setCatLogoFileName] = useState('');
  const [catUploading, setCatUploading] = useState(false);
  const [catSubmitting, setCatSubmitting] = useState(false);

  // New Subcategory form state
  const [subParentId, setSubParentId] = useState('');
  const [subName, setSubName] = useState('');
  const [subLogoUrl, setSubLogoUrl] = useState('');
  const [subLogoFileName, setSubLogoFileName] = useState('');
  const [subUploading, setSubUploading] = useState(false);
  const [subSubmitting, setSubSubmitting] = useState(false);

  // Assign Payment Option form state
  const [assignOptionId, setAssignOptionId] = useState('');
  const [assignCountry, setAssignCountry] = useState('BD');
  const [assignSearch, setAssignSearch] = useState('');
  const [assignSelectedRestos, setAssignSelectedRestos] = useState([]);
  const [assignPayAccess, setAssignPayAccess] = useState(true);
  const [assignGwAccess, setAssignGwAccess] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // Edit Option form state
  const [editName, setEditName] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editStatus, setEditStatus] = useState('active');
  const [editUploading, setEditUploading] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);

  const [busyPermId, setBusyPermId] = useState(null);

  const toast = (msg, type = 'success') => {
    if (typeof onShowToast === 'function') {
      onShowToast(msg, type);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchGlobalPaymentCatalog();
      setCatalog(data);
      // Expand parents that have children by default
      const nextExp = {};
      for (const opt of data.options) {
        if (!opt.parent_id && data.options.some((c) => c.parent_id === opt.id)) {
          nextExp[opt.id] = true;
        }
      }
      setExpandedParents((prev) => ({ ...nextExp, ...prev }));
      // Auto-pick first restaurant in selected country if none selected
      setAccessRestaurantId((prev) => {
        if (prev && data.restaurants.some((r) => r.id === prev)) return prev;
        const firstInCountry =
          data.restaurants.find((r) => r.country_code === 'BD') || data.restaurants[0];
        if (firstInCountry) {
          setAccessCountry(firstInCountry.country_code || 'BD');
          return firstInCountry.id;
        }
        return '';
      });
    } catch (err) {
      setLoadError(err.message || 'Could not load Global Payment Methods.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Close row dropdown menu on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const rootOptions = useMemo(
    () => catalog.options.filter((o) => !o.parent_id),
    [catalog.options]
  );

  const activeRootOptions = useMemo(
    () => rootOptions.filter((o) => o.status === 'active'),
    [rootOptions]
  );

  const childrenByParent = useMemo(() => {
    const map = {};
    for (const opt of catalog.options) {
      if (opt.parent_id) {
        if (!map[opt.parent_id]) map[opt.parent_id] = [];
        map[opt.parent_id].push(opt);
      }
    }
    return map;
  }, [catalog.options]);

  // Dependent restaurant list for Catalog Filter bar
  const catalogFilterRestaurants = useMemo(() => {
    if (filterCountry === 'ALL') return catalog.restaurants;
    return catalog.restaurants.filter((r) => r.country_code === filterCountry);
  }, [catalog.restaurants, filterCountry]);

  // Countries that have registered restaurants OR assigned payment options
  const availableCountries = useMemo(() => {
    const set = new Set();
    catalog.restaurants.forEach((r) => set.add(r.country_code || 'BD'));
    catalog.countries.forEach((c) => set.add(String(c.country_code || 'BD').toUpperCase()));
    return PAYMENT_COUNTRIES.filter((c) => set.has(c.code));
  }, [catalog.restaurants, catalog.countries]);

  // Filtered options tree for Catalog table
  const filteredParents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchesOption = (opt) => {
      if (filterStatus !== 'ALL' && opt.status !== filterStatus) return false;
      if (filterCountry !== 'ALL') {
        const hasC = catalog.countries.some(
          (c) => c.payment_option_id === opt.id && c.country_code === filterCountry && c.is_active
        );
        if (!hasC) return false;
      }
      if (filterRestaurant !== 'ALL') {
        const hasR = catalog.permissions.some(
          (p) => p.payment_option_id === opt.id && p.restaurant_id === filterRestaurant
        );
        if (!hasR) return false;
      }
      if (q) {
        const hay = `${opt.name} ${opt.option_code} ${opt.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const list = [];
    for (const parent of rootOptions) {
      const children = (childrenByParent[parent.id] || []).filter(matchesOption);
      if (matchesOption(parent) || children.length > 0) {
        list.push({ parent, children: matchesOption(parent) ? (childrenByParent[parent.id] || []).filter((c) => filterStatus === 'ALL' || c.status === filterStatus) : children });
      }
    }
    return list;
  }, [rootOptions, childrenByParent, searchQuery, filterCountry, filterRestaurant, filterStatus, catalog.countries, catalog.permissions]);

  const totalDisplayedOptions = useMemo(
    () =>
      filteredParents.reduce((sum, item) => sum + 1 + item.children.length, 0),
    [filteredParents]
  );

  // Restaurants in selected Access Country
  const accessRestaurants = useMemo(() => {
    return catalog.restaurants.filter((r) => r.country_code === accessCountry);
  }, [catalog.restaurants, accessCountry]);

  useEffect(() => {
    if (accessCountry && accessRestaurants.length > 0) {
      if (!accessRestaurants.some((r) => r.id === accessRestaurantId)) {
        setAccessRestaurantId(accessRestaurants[0].id);
      }
    }
  }, [accessCountry, accessRestaurants, accessRestaurantId]);

  const selectedRestaurant = useMemo(
    () => catalog.restaurants.find((r) => r.id === accessRestaurantId) || null,
    [catalog.restaurants, accessRestaurantId]
  );

  // Build rows for Restaurant Access tab
  const accessRows = useMemo(() => {
    if (!selectedRestaurant) return [];
    const permByOpt = new Map(
      catalog.permissions
        .filter((p) => p.restaurant_id === selectedRestaurant.id)
        .map((p) => [p.payment_option_id, p])
    );
    const setByOpt = new Map(
      catalog.optionSettings
        .filter((s) => s.restaurant_id === selectedRestaurant.id)
        .map((s) => [s.payment_option_id, s])
    );
    const master = catalog.masterSettings.find((m) => m.restaurant_id === selectedRestaurant.id);
    const restoProviders = catalog.providers.filter((p) => p.restaurant_id === selectedRestaurant.id);

    const rows = [];
    for (const parent of rootOptions) {
      const pPerm = permByOpt.get(parent.id);
      if (!pPerm) continue;
      const pSetting = setByOpt.get(parent.id);
      const pEnabled = pSetting
        ? Boolean(pSetting.is_enabled)
        : parent.id === 'gpo_cash'
        ? Boolean(master?.cash_enabled)
        : parent.id === 'gpo_qr'
        ? Boolean(master?.online_qr_enabled)
        : false;

      let pStatus = { variant: 'disabled', label: 'Not enabled' };
      if (parent.status !== 'active') {
        pStatus = { variant: 'disabled', label: 'Catalog disabled' };
      } else if (!pPerm.payment_access_enabled) {
        pStatus = { variant: 'disabled', label: 'Access off' };
      } else if (pEnabled) {
        pStatus = { variant: 'enabled', label: 'Enabled' };
      }

      const childRows = [];
      for (const child of childrenByParent[parent.id] || []) {
        const cPerm = permByOpt.get(child.id);
        if (!cPerm) continue;
        const readyGw = findReadyGatewayForOption(
          child.id,
          selectedRestaurant.country_code,
          catalog.gatewayRegistry
        );
        const provConfig = restoProviders.find(
          (pr) =>
            pr.payment_option_id === child.id ||
            String(pr.provider_name || '').toLowerCase() === String(child.name || '').toLowerCase()
        );
        const cSetting = setByOpt.get(child.id);
        const cEnabled = cSetting ? Boolean(cSetting.is_enabled) : Boolean(provConfig?.is_active);

        let cStatus = { variant: 'disabled', label: 'Not enabled' };
        if (parent.status !== 'active' || !pPerm.payment_access_enabled) {
          cStatus = { variant: 'disabled', label: 'Parent disabled' };
        } else if (!cPerm.payment_access_enabled) {
          cStatus = { variant: 'disabled', label: 'Access off' };
        } else if (readyGw && !cPerm.gateway_access_enabled) {
          cStatus = { variant: 'blocked', label: 'Setup blocked' };
        } else if (readyGw && cPerm.gateway_access_enabled && !provConfig) {
          cStatus = { variant: 'warning', label: 'Setup pending' };
        } else if (cEnabled) {
          cStatus = { variant: 'active', label: 'Active' };
        }

        childRows.push({
          option: child,
          permission: cPerm,
          readyGateway: readyGw,
          status: cStatus,
          isChild: true,
          parentOption: parent
        });
      }

      rows.push({
        option: parent,
        permission: pPerm,
        readyGateway: findReadyGatewayForOption(
          parent.id,
          selectedRestaurant.country_code,
          catalog.gatewayRegistry
        ),
        status: pStatus,
        isChild: false,
        children: childRows
      });
    }
    return rows;
  }, [selectedRestaurant, rootOptions, childrenByParent, catalog]);

  // Restaurants matching Assign modal country + search
  const assignEligibleRestaurants = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return catalog.restaurants.filter((r) => {
      if (r.country_code !== assignCountry) return false;
      if (!q) return true;
      return `${r.name} ${r.address || ''} ${r.display_id || ''}`.toLowerCase().includes(q);
    });
  }, [catalog.restaurants, assignCountry, assignSearch]);

  const assignSelectedOption = useMemo(
    () => catalog.options.find((o) => o.id === assignOptionId) || null,
    [catalog.options, assignOptionId]
  );

  const assignReadyGateway = useMemo(
    () =>
      findReadyGatewayForOption(assignOptionId, assignCountry, catalog.gatewayRegistry),
    [assignOptionId, assignCountry, catalog.gatewayRegistry]
  );

  // Image upload helper for PNG logos
  const handlePngUpload = async (file, { setUrl, setFileName, setUploading }) => {
    if (!file) return;
    const isPng = file.type === 'image/png' || String(file.name || '').toLowerCase().endsWith('.png');
    if (!isPng) {
      toast('Logo must be a PNG file (.png).', 'error');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast('Logo file must be 1 MB or smaller.', 'error');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      let finalUrl = dataUrl;
      try {
        const uploaded = await uploadMediaFile({
          dataUrl,
          folder: 'payment-logos',
          fileName: file.name
        });
        if (uploaded?.url) finalUrl = uploaded.url;
        else if (typeof uploaded === 'string') finalUrl = uploaded;
      } catch {
        // Fallback to dataUrl if storage bucket unavailable
      }
      setUrl(finalUrl);
      if (setFileName) setFileName(file.name);
    } catch (err) {
      toast(err.message || 'Failed to read logo file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  // Submit New Category
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!catName.trim()) return toast('Enter a category name.', 'error');
    setCatSubmitting(true);
    try {
      await createGlobalPaymentOption({
        name: catName,
        description: catDesc,
        logoUrl: catLogoUrl || null,
        iconKey: 'online',
        actorId: 'Super Admin'
      });
      toast(`Payment category "${catName.trim()}" created.`);
      setShowNewCatModal(false);
      setCatName('');
      setCatDesc('');
      setCatLogoUrl('');
      setCatLogoFileName('');
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to create category.', 'error');
    } finally {
      setCatSubmitting(false);
    }
  };

  // Submit New Subcategory
  const handleCreateSubcategory = async (e) => {
    e.preventDefault();
    if (!subParentId) return toast('Select a parent category.', 'error');
    if (!subName.trim()) return toast('Enter a subcategory name.', 'error');
    setSubSubmitting(true);
    try {
      await createGlobalPaymentOption({
        parentId: subParentId,
        name: subName,
        logoUrl: subLogoUrl || null,
        iconKey: 'wallet',
        actorId: 'Super Admin'
      });
      toast(`Subcategory "${subName.trim()}" created.`);
      setExpandedParents((prev) => ({ ...prev, [subParentId]: true }));
      setShowNewSubModal(false);
      setSubParentId('');
      setSubName('');
      setSubLogoUrl('');
      setSubLogoFileName('');
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to create subcategory.', 'error');
    } finally {
      setSubSubmitting(false);
    }
  };

  // Open Assign modal prefilled with an option
  const openAssignModal = (optId = '') => {
    const defaultOpt = optId || activeRootOptions[0]?.id || catalog.options[0]?.id || '';
    setAssignOptionId(defaultOpt);
    setAssignCountry(accessCountry || 'BD');
    setAssignSearch('');
    setAssignSelectedRestos([]);
    setAssignPayAccess(true);
    setAssignGwAccess(false);
    setShowAssignModal(true);
    setOpenMenuId(null);
  };

  // Submit Assign Payment Option
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignOptionId) return toast('Select a payment option.', 'error');
    if (assignSelectedRestos.length === 0) return toast('Select at least one restaurant.', 'error');
    setAssignSubmitting(true);
    try {
      await assignPaymentOptionToRestaurants({
        paymentOptionId: assignOptionId,
        countryCode: assignCountry,
        restaurantIds: assignSelectedRestos,
        paymentAccessEnabled: assignPayAccess,
        gatewayAccessEnabled: assignReadyGateway ? assignGwAccess : false,
        actorId: 'Super Admin'
      });
      toast(
        `Assigned "${assignSelectedOption?.name || 'Option'}" to ${assignSelectedRestos.length} restaurant${assignSelectedRestos.length === 1 ? '' : 's'}.`
      );
      setShowAssignModal(false);
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to assign payment option.', 'error');
    } finally {
      setAssignSubmitting(false);
    }
  };

  // Open Edit Option modal
  const openEditModal = (opt) => {
    setEditingOption(opt);
    setEditName(opt.name || '');
    setEditLogoUrl(opt.logo_url || '');
    setEditStatus(opt.status || 'active');
    setOpenMenuId(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingOption) return;
    setEditSubmitting(true);
    try {
      await updateGlobalPaymentOption(editingOption.id, {
        name: editName,
        logoUrl: editLogoUrl || null,
        status: editStatus,
        actorId: 'Super Admin'
      });
      toast(`Updated "${editName.trim()}".`);
      setEditingOption(null);
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to update payment option.', 'error');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Toggle Payment Access on Restaurant Access tab
  const handleTogglePaymentAccess = async (row) => {
    const perm = row.permission;
    setBusyPermId(perm.id);
    try {
      await updateRestaurantPaymentPermission(perm.id, {
        paymentAccessEnabled: !perm.payment_access_enabled,
        actorId: 'Super Admin'
      });
      toast(
        `${row.option.name} access turned ${!perm.payment_access_enabled ? 'ON' : 'OFF'} for ${selectedRestaurant?.name}.`
      );
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to update payment access.', 'error');
    } finally {
      setBusyPermId(null);
    }
  };

  // Toggle Gateway Setup Access on Restaurant Access tab
  const handleToggleGatewayAccess = async (row, nextVal) => {
    if (!nextVal) {
      // Ask confirmation before disabling gateway setup
      setConfirmDisableGateway({ row, restaurant: selectedRestaurant });
      return;
    }
    const perm = row.permission;
    setBusyPermId(perm.id);
    try {
      await updateRestaurantPaymentPermission(perm.id, {
        gatewayAccessEnabled: true,
        actorId: 'Super Admin'
      });
      toast(`Gateway setup enabled for ${row.option.name} at ${selectedRestaurant?.name}.`);
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to enable gateway setup.', 'error');
    } finally {
      setBusyPermId(null);
    }
  };

  const confirmDisableGatewayAction = async () => {
    if (!confirmDisableGateway) return;
    const { row, restaurant } = confirmDisableGateway;
    setBusyPermId(row.permission.id);
    try {
      await updateRestaurantPaymentPermission(row.permission.id, {
        gatewayAccessEnabled: false,
        actorId: 'Super Admin'
      });
      toast(`Gateway setup disabled for ${row.option.name} at ${restaurant?.name}.`);
      setConfirmDisableGateway(null);
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to disable gateway setup.', 'error');
    } finally {
      setBusyPermId(null);
    }
  };

  const confirmRemovePermissionAction = async () => {
    if (!confirmRemovePerm) return;
    const { row, restaurant } = confirmRemovePerm;
    setBusyPermId(row.permission.id);
    try {
      await removeRestaurantPaymentPermission(row.permission.id, {
        actorId: 'Super Admin'
      });
      toast(`Removed ${row.option.name} assignment from ${restaurant?.name}.`);
      setConfirmRemovePerm(null);
      await loadData();
    } catch (err) {
      toast(err.message || 'Failed to remove assignment.', 'error');
    } finally {
      setBusyPermId(null);
    }
  };

  const handleChangeRestaurantCountry = async (restoId, nextCountry) => {
    try {
      await updateRestaurantCountryCode(restoId, nextCountry, 'Super Admin');
      toast(`Updated restaurant country to ${getCountryMeta(nextCountry).name}.`);
      setAccessCountry(nextCountry);
      await loadData();
      if (typeof onSyncLive === 'function') onSyncLive();
    } catch (err) {
      toast(err.message || 'Failed to update restaurant country.', 'error');
    }
  };

  const jumpToOptionRestaurants = (opt) => {
    const firstPerm = catalog.permissions.find((p) => p.payment_option_id === opt.id);
    if (firstPerm) {
      const resto = catalog.restaurants.find((r) => r.id === firstPerm.restaurant_id);
      if (resto) {
        setAccessCountry(resto.country_code || 'BD');
        setAccessRestaurantId(resto.id);
      }
    }
    setActiveTab('access');
  };

  const renderCountriesCell = (optId) => {
    const assignedCodes = Array.from(
      new Set(
        catalog.countries
          .filter((c) => c.payment_option_id === optId && c.is_active)
          .map((c) => String(c.country_code).toUpperCase())
      )
    );
    if (assignedCodes.length === 0) {
      return <span className="text-xs text-slate-400">Unassigned</span>;
    }
    if (assignedCodes.length === 1) {
      const meta = getCountryMeta(assignedCodes[0]);
      return (
        <span className="inline-flex items-center gap-1.5 text-sm text-slate-700 whitespace-nowrap">
          <span className="text-base leading-none">{meta.flag}</span>
          <span>{meta.name}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-sm text-slate-700 whitespace-nowrap">
        {assignedCodes.slice(0, 2).map((code) => (
          <span key={code} className="text-base leading-none" title={getCountryMeta(code).name}>
            {getCountryMeta(code).flag}
          </span>
        ))}
        {assignedCodes.length > 2 && (
          <span className="text-xs font-semibold text-slate-500 ml-0.5">
            +{assignedCodes.length - 2}
          </span>
        )}
      </span>
    );
  };

  const renderRestaurantsCount = (opt) => {
    const count = new Set(
      catalog.permissions
        .filter((p) => p.payment_option_id === opt.id)
        .map((p) => p.restaurant_id)
    ).size;
    if (count === 0) {
      return (
        <button
          type="button"
          onClick={() => openAssignModal(opt.id)}
          className="text-xs font-semibold text-orange-600 hover:underline whitespace-nowrap"
        >
          Assign now
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => jumpToOptionRestaurants(opt)}
        className="text-sm font-medium text-blue-600 hover:underline whitespace-nowrap"
      >
        {count} restaurant{count === 1 ? '' : 's'}
      </button>
    );
  };

  return (
    <div className="space-y-5 p-1 sm:p-2" ref={menuContainerRef}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#0F172A] tracking-tight">
            Global Payment Methods
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage payment options, country availability and restaurant access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSubParentId(activeRootOptions[0]?.id || '');
              setSubName('');
              setSubLogoUrl('');
              setSubLogoFileName('');
              setShowNewSubModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#F97316] bg-white text-[#EA580C] text-sm font-bold hover:bg-orange-50 transition-colors cursor-pointer"
          >
            <Plus size={16} />
            New Subcategory
          </button>
          <button
            type="button"
            onClick={() => {
              setCatName('');
              setCatDesc('');
              setCatLogoUrl('');
              setCatLogoFileName('');
              setShowNewCatModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F97316] text-white text-sm font-bold shadow-sm hover:bg-[#EA580C] transition-colors cursor-pointer"
          >
            <Plus size={16} />
            New Payment Category
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'catalog'
              ? 'border-[#F97316] text-[#EA580C]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Payment Catalog
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('access')}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'access'
              ? 'border-[#F97316] text-[#EA580C]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Restaurant Access
        </button>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
          >
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {/* TAB 1: PAYMENT CATALOG */}
      {activeTab === 'catalog' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold text-[#0F172A]">Available Payment Options</h2>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                {catalog.options.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadData}
                title="Refresh"
                className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                onClick={() => openAssignModal('')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] transition-colors cursor-pointer"
              >
                <Plus size={16} />
                Assign Payment Option
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-3.5 bg-slate-50/70 border-b border-slate-200">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or ID"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
              />
            </div>

            <select
              value={filterCountry}
              onChange={(e) => {
                setFilterCountry(e.target.value);
                setFilterRestaurant('ALL');
              }}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            >
              <option value="ALL">All countries</option>
              {PAYMENT_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterRestaurant}
              onChange={(e) => setFilterRestaurant(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            >
              <option value="ALL">All restaurants</option>
              {catalogFilterRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.country_code})
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            >
              <option value="ALL">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          {/* Expandable Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Payment option</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4">Countries</th>
                  <th className="py-3 px-4">Restaurants</th>
                  <th className="py-3 px-4">Gateway</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && catalog.options.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-slate-400">
                      Loading global payment catalog...
                    </td>
                  </tr>
                ) : filteredParents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                      No payment options match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredParents.map(({ parent, children }) => {
                    const isExpanded = Boolean(expandedParents[parent.id]);
                    const hasChildren = children.length > 0;
                    const parentGw = hasAnyReadyGateway(parent.id, catalog.gatewayRegistry);
                    return (
                      <React.Fragment key={parent.id}>
                        <tr className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2.5">
                              {hasChildren ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedParents((prev) => ({
                                      ...prev,
                                      [parent.id]: !prev[parent.id]
                                    }))
                                  }
                                  className="w-6 h-6 rounded-md hover:bg-slate-200/70 flex items-center justify-center text-slate-500 cursor-pointer"
                                >
                                  {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                </button>
                              ) : (
                                <span className="w-6 shrink-0" />
                              )}
                              <OptionIcon option={parent} size={36} />
                              <div>
                                <div className="text-sm font-bold text-[#0F172A]">{parent.name}</div>
                                <div className="text-xs font-medium text-slate-400">
                                  {parent.option_code}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-sm text-slate-600 whitespace-nowrap">
                            {formatShortDate(parent.created_at)}
                          </td>
                          <td className="py-3.5 px-4">{renderCountriesCell(parent.id)}</td>
                          <td className="py-3.5 px-4">{renderRestaurantsCount(parent)}</td>
                          <td className="py-3.5 px-4">
                            {parentGw ? (
                              <StatusPill variant="ready" label="Ready" />
                            ) : (
                              <span className="text-slate-400 text-sm">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusPill
                              variant={parent.status}
                              label={
                                parent.status === 'active'
                                  ? 'Active'
                                  : parent.status === 'disabled'
                                  ? 'Disabled'
                                  : 'Archived'
                              }
                            />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1 relative">
                              <button
                                type="button"
                                onClick={() => openEditModal(parent)}
                                title="Edit payment option"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId(openMenuId === parent.id ? null : parent.id)
                                }
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                              >
                                <MoreHorizontal size={16} />
                              </button>
                              {openMenuId === parent.id && (
                                <div className="absolute right-0 top-9 z-30 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 text-left">
                                  <button
                                    type="button"
                                    onClick={() => openAssignModal(parent.id)}
                                    className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Store size={14} /> Assign to Restaurants
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(parent)}
                                    className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Pencil size={14} /> Edit Option
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded &&
                          children.map((child, idx) => {
                            const childGw = hasAnyReadyGateway(child.id, catalog.gatewayRegistry);
                            return (
                              <tr key={child.id} className="bg-slate-50/35 hover:bg-slate-50 transition-colors">
                                <td className="py-3 px-5">
                                  <div className="flex items-center gap-2.5 pl-9 relative">
                                    <span
                                      className="absolute left-7 top-0 w-px bg-slate-200"
                                      style={{ height: idx === children.length - 1 ? '50%' : '100%' }}
                                    />
                                    <span className="absolute left-7 top-1/2 w-3.5 h-px bg-slate-200" />
                                    <OptionIcon option={child} size={32} />
                                    <div>
                                      <div className="text-sm font-bold text-[#0F172A]">{child.name}</div>
                                      <div className="text-xs font-medium text-slate-400">
                                        {child.option_code}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-sm text-slate-600 whitespace-nowrap">
                                  {formatShortDate(child.created_at)}
                                </td>
                                <td className="py-3 px-4">{renderCountriesCell(child.id)}</td>
                                <td className="py-3 px-4">{renderRestaurantsCount(child)}</td>
                                <td className="py-3 px-4">
                                  {childGw ? (
                                    <StatusPill variant="ready" label="Ready" />
                                  ) : (
                                    <span
                                      className="text-slate-400 text-xs"
                                      title="No coded gateway developed yet"
                                    >
                                      —
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <StatusPill
                                    variant={child.status}
                                    label={
                                      child.status === 'active'
                                        ? 'Active'
                                        : child.status === 'disabled'
                                        ? 'Disabled'
                                        : 'Archived'
                                    }
                                  />
                                </td>
                                <td className="py-3 px-5 text-right">
                                  <div className="inline-flex items-center gap-1 relative">
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(child)}
                                      title="Edit provider"
                                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                                    >
                                      <Pencil size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenMenuId(openMenuId === child.id ? null : child.id)
                                      }
                                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                                    >
                                      <MoreHorizontal size={16} />
                                    </button>
                                    {openMenuId === child.id && (
                                      <div className="absolute right-0 top-9 z-30 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 text-left">
                                        <button
                                          type="button"
                                          onClick={() => openAssignModal(child.id)}
                                          className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                        >
                                          <Store size={14} /> Assign to Restaurants
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openEditModal(child)}
                                          className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                        >
                                          <Pencil size={14} /> Edit Provider
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-500">
            Showing {totalDisplayedOptions} of {catalog.options.length}
          </div>
        </div>
      )}

      {/* TAB 2: RESTAURANT ACCESS */}
      {activeTab === 'access' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 px-5 py-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Country</label>
                <select
                  value={accessCountry}
                  onChange={(e) => setAccessCountry(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  {availableCountries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                  {PAYMENT_COUNTRIES.filter((c) => !availableCountries.some((a) => a.code === c.code)).map(
                    (c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Restaurant</label>
                <select
                  value={accessRestaurantId}
                  onChange={(e) => setAccessRestaurantId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  {accessRestaurants.length === 0 ? (
                    <option value="">No restaurants in this country</option>
                  ) : (
                    accessRestaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              {selectedRestaurant && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Registered Country (Update)
                  </label>
                  <select
                    value={selectedRestaurant.country_code || 'BD'}
                    onChange={(e) => handleChangeRestaurantCountry(selectedRestaurant.id, e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    {PAYMENT_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openAssignModal('')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] transition-colors shrink-0 cursor-pointer"
            >
              <Plus size={16} />
              Assign Payment Option
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Payment option</th>
                  <th className="py-3 px-4 text-center">Payment access</th>
                  <th className="py-3 px-4 text-center">Gateway setup</th>
                  <th className="py-3 px-4">Restaurant status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!selectedRestaurant ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-slate-500">
                      Select a country and restaurant to manage payment permissions.
                    </td>
                  </tr>
                ) : accessRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-slate-500">
                      No payment methods assigned to <strong>{selectedRestaurant.name}</strong> yet.
                      Click <strong>+ Assign Payment Option</strong> to grant access.
                    </td>
                  </tr>
                ) : (
                  accessRows.map((row) => {
                    const renderRow = (item) => {
                      const isBusy = busyPermId === item.permission.id;
                      const menuKey = `acc_${item.permission.id}`;
                      return (
                        <tr
                          key={item.permission.id}
                          className={`${
                            item.isChild ? 'bg-slate-50/40' : ''
                          } hover:bg-slate-50 transition-colors`}
                        >
                          <td className="py-3.5 px-5">
                            <div
                              className={`flex items-center gap-2.5 relative ${
                                item.isChild ? 'pl-9' : ''
                              }`}
                            >
                              {item.isChild && (
                                <>
                                  <span className="absolute left-5 top-0 bottom-1/2 w-px bg-slate-200" />
                                  <span className="absolute left-5 top-1/2 w-3 h-px bg-slate-200" />
                                </>
                              )}
                              <OptionIcon option={item.option} size={item.isChild ? 30 : 34} />
                              <div>
                                <div className="text-sm font-bold text-[#0F172A]">
                                  {item.option.name}
                                </div>
                                <div className="text-xs text-slate-400">
                                  {item.option.option_code}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <ToggleSwitch
                              checked={Boolean(item.permission.payment_access_enabled)}
                              disabled={isBusy}
                              onChange={() => handleTogglePaymentAccess(item)}
                            />
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {item.readyGateway ? (
                              <ToggleSwitch
                                checked={Boolean(item.permission.gateway_access_enabled)}
                                disabled={isBusy || !item.permission.payment_access_enabled}
                                title={
                                  item.permission.payment_access_enabled
                                    ? 'Toggle merchant gateway setup permission'
                                    : 'Enable payment access first'
                                }
                                onChange={(val) => handleToggleGatewayAccess(item, val)}
                              />
                            ) : (
                              <span
                                className="text-slate-400 text-sm cursor-help"
                                title="No gateway developed for this option/country yet"
                              >
                                —
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusPill variant={item.status.variant} label={item.status.label} />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMenuId(openMenuId === menuKey ? null : menuKey)
                                }
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer"
                              >
                                <MoreHorizontal size={16} />
                              </button>
                              {openMenuId === menuKey && (
                                <div className="absolute right-0 top-9 z-30 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 text-left">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item.option)}
                                    className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Pencil size={14} /> Edit option
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleTogglePaymentAccess(item);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <EyeOff size={14} />
                                    {item.permission.payment_access_enabled
                                      ? 'Disable access'
                                      : 'Enable access'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setConfirmRemovePerm({
                                        row: item,
                                        restaurant: selectedRestaurant
                                      });
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 size={14} /> Remove assignment
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    };
                    return (
                      <React.Fragment key={row.permission.id}>
                        {renderRow(row)}
                        {row.children.map((ch) => renderRow(ch))}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center gap-2 text-xs text-slate-500">
            <Info size={14} className="shrink-0 text-slate-400" />
            <span>Gateway access allows merchant setup. Restaurants publish their own payment methods.</span>
          </div>
        </div>
      )}

      {/* MODAL: NEW PAYMENT CATEGORY */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCategory}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Layers size={18} />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">New Payment Category</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Category name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. QR Scan Payment"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Short description
                </label>
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Shown to restaurants & customers"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Category logo (PNG, max 1 MB)
                </label>
                <div className="rounded-xl border-2 border-dashed border-slate-200 p-4 flex flex-col items-center justify-center gap-2 text-center bg-slate-50/50">
                  {catLogoUrl ? (
                    <img
                      src={resolveMediaUrl(catLogoUrl)}
                      alt="Preview"
                      className="w-16 h-16 object-contain rounded-lg border border-slate-200 bg-white p-1"
                    />
                  ) : (
                    <Upload size={22} className="text-slate-400" />
                  )}
                  {catLogoFileName && (
                    <span className="text-xs text-slate-600 font-medium">{catLogoFileName}</span>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload size={13} />
                    {catUploading ? 'Uploading...' : catLogoUrl ? 'Replace' : 'Upload PNG'}
                    <input
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={(e) =>
                        handlePngUpload(e.target.files?.[0], {
                          setUrl: setCatLogoUrl,
                          setFileName: setCatLogoFileName,
                          setUploading: setCatUploading
                        })
                      }
                    />
                  </label>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase mb-1.5">Preview</div>
                <div className="rounded-xl border border-slate-200 px-3 py-2.5 flex items-center gap-2.5 bg-slate-50/40">
                  <OptionIcon
                    option={{ name: catName || 'New Category', logo_url: catLogoUrl, icon_key: 'online' }}
                    size={32}
                  />
                  <span className="text-sm font-bold text-[#0F172A]">
                    {catName.trim() || 'Category Name'}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={catSubmitting || catUploading}
                className="px-5 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {catSubmitting ? 'Adding...' : 'Add Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NEW SUBCATEGORY */}
      {showNewSubModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubcategory}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <GitBranch size={18} />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">New Subcategory</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewSubModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Parent category <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={subParentId}
                  onChange={(e) => setSubParentId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="">Select parent category</option>
                  {activeRootOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.option_code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Subcategory name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. bKash, PayPay, Rocket"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Provider logo (PNG, max 1 MB)
                </label>
                <div className="rounded-xl border-2 border-dashed border-slate-200 p-4 flex flex-col items-center justify-center gap-2 text-center bg-slate-50/50">
                  {subLogoUrl ? (
                    <img
                      src={resolveMediaUrl(subLogoUrl)}
                      alt="Preview"
                      className="w-20 h-16 object-contain rounded-lg border border-slate-200 bg-white p-1"
                    />
                  ) : (
                    <Upload size={22} className="text-slate-400" />
                  )}
                  {subLogoFileName && (
                    <span className="text-xs text-slate-600 font-medium">{subLogoFileName}</span>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload size={13} />
                    {subUploading ? 'Uploading...' : subLogoUrl ? 'Replace' : 'Upload PNG'}
                    <input
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={(e) =>
                        handlePngUpload(e.target.files?.[0], {
                          setUrl: setSubLogoUrl,
                          setFileName: setSubLogoFileName,
                          setUploading: setSubUploading
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setShowNewSubModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={subSubmitting || subUploading}
                className="px-5 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {subSubmitting ? 'Adding...' : 'Add Subcategory'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ASSIGN PAYMENT OPTION */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleAssignSubmit}
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Store size={18} />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">Assign Payment Option</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Payment option
                  </label>
                  <select
                    value={assignOptionId}
                    onChange={(e) => {
                      setAssignOptionId(e.target.value);
                      setAssignGwAccess(false);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    {rootOptions.map((p) => (
                      <React.Fragment key={p.id}>
                        <option value={p.id}>{p.name}</option>
                        {(childrenByParent[p.id] || []).map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {p.name} / {ch.name}
                          </option>
                        ))}
                      </React.Fragment>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Country</label>
                  <select
                    value={assignCountry}
                    onChange={(e) => {
                      setAssignCountry(e.target.value);
                      setAssignSelectedRestos([]);
                      setAssignGwAccess(false);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    {PAYMENT_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold text-[#0F172A]">Select restaurants</span>
                  <span className="text-xs font-bold text-emerald-600">
                    {assignSelectedRestos.length} selected
                  </span>
                </div>
                <div className="relative mb-2">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={assignSearch}
                    onChange={(e) => setAssignSearch(e.target.value)}
                    placeholder="Search restaurants"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {assignEligibleRestaurants.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      No registered restaurants found in {getCountryMeta(assignCountry).name}.
                    </div>
                  ) : (
                    <>
                      <label className="flex items-center gap-3 px-3.5 py-2.5 bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={
                            assignEligibleRestaurants.length > 0 &&
                            assignEligibleRestaurants.every((r) =>
                              assignSelectedRestos.includes(r.id)
                            )
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssignSelectedRestos(assignEligibleRestaurants.map((r) => r.id));
                            } else {
                              setAssignSelectedRestos([]);
                            }
                          }}
                          className="w-4 h-4 accent-[#F97316] rounded"
                        />
                        <span className="text-xs font-bold text-slate-700">Select all</span>
                      </label>
                      {assignEligibleRestaurants.map((r) => {
                        const checked = assignSelectedRestos.includes(r.id);
                        return (
                          <label
                            key={r.id}
                            className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-orange-50/40 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAssignSelectedRestos((prev) => [...prev, r.id]);
                                } else {
                                  setAssignSelectedRestos((prev) =>
                                    prev.filter((id) => id !== r.id)
                                  );
                                }
                              }}
                              className="w-4 h-4 accent-[#F97316] rounded"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#0F172A] truncate">
                                {r.name}
                              </div>
                              <div className="text-xs text-slate-400 truncate">
                                {r.address || r.country_code}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-slate-200 px-3.5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">Payment Option Access</div>
                    <div className="text-xs text-slate-500">
                      Show {assignSelectedOption?.name || 'option'} in restaurant settings.
                    </div>
                  </div>
                  <ToggleSwitch checked={assignPayAccess} onChange={setAssignPayAccess} />
                </div>
                <div className="rounded-xl border border-slate-200 px-3.5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">Gateway Setup Access</div>
                    <div className="text-xs text-slate-500">
                      {assignReadyGateway
                        ? 'Allow restaurants to set up their merchant QR.'
                        : 'No gateway developed yet for this option/country.'}
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={Boolean(assignReadyGateway && assignGwAccess)}
                    disabled={!assignReadyGateway || !assignPayAccess}
                    title={
                      assignReadyGateway
                        ? 'Allow merchant gateway setup'
                        : 'No gateway developed yet'
                    }
                    onChange={setAssignGwAccess}
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={assignSubmitting || assignSelectedRestos.length === 0}
                className="px-5 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {assignSubmitting
                  ? 'Assigning...'
                  : `Assign to ${assignSelectedRestos.length} Restaurant${
                      assignSelectedRestos.length === 1 ? '' : 's'
                    }`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: EDIT PAYMENT OPTION */}
      {editingOption && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <Pencil size={18} className="text-slate-600" />
                <h3 className="text-lg font-extrabold text-[#0F172A]">Edit Payment Option</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingOption(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Payment ID</label>
                <input
                  type="text"
                  readOnly
                  value={editingOption.option_code}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-600"
                />
              </div>
              {editingOption.parent_id && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Parent category
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={
                      catalog.options.find((o) => o.id === editingOption.parent_id)?.name || ''
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-600"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Logo</label>
                <div className="flex items-center gap-3">
                  <OptionIcon
                    option={{ ...editingOption, name: editName, logo_url: editLogoUrl }}
                    size={48}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload size={14} />
                    {editUploading ? 'Uploading...' : 'Replace PNG'}
                    <input
                      type="file"
                      accept="image/png"
                      className="hidden"
                      onChange={(e) =>
                        handlePngUpload(e.target.files?.[0], {
                          setUrl: setEditLogoUrl,
                          setUploading: setEditUploading
                        })
                      }
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Catalog status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setEditingOption(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSubmitting || editUploading}
                className="px-5 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {editSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM: DISABLE GATEWAY SETUP */}
      {confirmDisableGateway && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={22} className="text-orange-500 shrink-0" />
                <h3 className="text-lg font-extrabold text-[#0F172A]">Disable Gateway Setup?</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDisableGateway(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              <strong>{confirmDisableGateway.restaurant?.name}</strong> will no longer offer{' '}
              <strong>{confirmDisableGateway.row.option.name}</strong> at checkout. Pending payments
              can still be verified.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisableGateway(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDisableGatewayAction}
                className="px-5 py-2 rounded-xl bg-[#F97316] text-white text-sm font-bold hover:bg-[#EA580C] cursor-pointer"
              >
                Disable Gateway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM: REMOVE ASSIGNMENT */}
      {confirmRemovePerm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trash2 size={22} className="text-rose-500 shrink-0" />
                <h3 className="text-lg font-extrabold text-[#0F172A]">Remove Assignment?</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmRemovePerm(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Remove <strong>{confirmRemovePerm.row.option.name}</strong> from{' '}
              <strong>{confirmRemovePerm.restaurant?.name}</strong>? Existing transactions will be
              kept.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemovePerm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRemovePermissionAction}
                className="px-5 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 cursor-pointer"
              >
                Remove Assignment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
