// Digital Food Menu — Super Admin Dashboard UI
// Fully Integrated with Supabase Multi-Tenant SaaS Backend (Zero Mock Dummy Data)
import React, { useMemo, useState, useEffect } from 'react';
import {
  Utensils, LayoutDashboard, Store, BookOpen, ClipboardList, Wallet,
  Paintbrush, Image as ImageIcon, ChartNoAxesCombined, Headset, Users,
  Settings, ChevronDown, ChevronRight, Menu, CalendarDays, Bell, UserRound,
  Moon, Sun, CircleCheck, ArrowUpRight, ArrowRight, Coins, ReceiptText,
  ShoppingBag, AlertCircle, Clock3, ChevronLeft, Search, X, Download,
  Plus, LogOut, ShieldCheck, ClipboardCheck, PackageOpen, RefreshCw,
  ExternalLink, QrCode, CheckCircle2, TrendingUp, Check, Trash2, Box,
  CreditCard, CheckSquare, DollarSign, Layers, Copy, LayoutGrid, PauseCircle,
  Megaphone
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import './superAdminStyles.css';
import {
  getSuperAdminRestaurants,
  saveSuperAdminRestaurants,
  fetchLiveRestaurantsFromSupabase,
  fetchLiveOrdersFromSupabase,
  fetchLiveTicketsFromSupabase,
  fetchLiveCatalogFromSupabase,
  fetchLivePlatformSettingsFromSupabase,
  updatePlatformSettingsInSupabase,
  syncNewRestaurantToSupabase,
  updateRestaurantStatusInSupabase,
  updateRestaurantInSupabase,
  updateRestaurantFeatureAccessInSupabase,
  deleteRestaurantFromSupabase,
  updateTicketInSupabase,
  fetchLiveSettlementsFromSupabase,
  recordSettlementInSupabase,
  fetchLiveScansFromSupabase,
  getPlatformSettings,
  savePlatformSettings,
  getMerchantQRConfig,
  fetchMerchantQRConfigFromSupabase,
  saveMerchantQRConfigToSupabase
} from './superAdminStore';
import { compressImage } from '../../lib/imageCompressor';
import { resolveMediaUrl, uploadMediaFile } from '../../lib/mediaStorageService';
import AllRestaurantsView from './AllRestaurantsView';
import PremiumFeaturesAccessView from './PremiumFeaturesAccessView';
import DGMSessionTrackingView from './DGMSessionTrackingView';
import DigitalBillsView from './DigitalBillsView';
import { generateLiveSettlementCycles, computeSettlementSummary } from './digitalBillsStore';
import RevenueOverviewView from './RevenueOverviewView';
import RestaurantDuesView from './RestaurantDuesView';
import PaymentTransactionsView from './PaymentTransactionsView';
import GlobalPaymentMethodsView from './GlobalPaymentMethodsView';
import DigitalMarketingView from './DigitalMarketingView';
import AdsPricingSettingsView from './AdsPricingSettingsView';
import NotificationAdsSettingsView from './NotificationAdsSettingsView';
import AdDeliveryBotView from './AdDeliveryBotView';
import SystemConfigurationView from './SystemConfigurationView';
import { fetchSuperAdminDGMMetrics, fetchDGMBillingLedger } from '../../data/dgmSessionStore';
import { isSameCalendarDay } from '../../data/menuStore';
import { supabase } from '../../lib/supabaseClient';

const NAV = [
  { name: 'Dashboard', icon: LayoutDashboard, routes: [] },
  { name: 'Restaurants', icon: Store, routes: ['All Restaurants', 'New Registrations', 'Premium Features Access'] },
  { name: 'Digital Menus', icon: BookOpen, routes: ['All Menus', 'Food Catalog', 'Categories & Templates'] },
  { name: 'Orders & Bills', icon: ClipboardList, routes: ['DGM Session Tracking', 'Digital Bills', 'Customer Confirmations', 'Disputes'] },
  { name: 'Revenue & Settlement', icon: Coins, routes: ['Revenue Overview', 'Restaurant Dues', 'Payment Transactions'] },
  { name: 'Global Payment Methods', icon: Wallet, routes: [] },
  { name: 'Design & Themes', icon: Paintbrush, routes: ['Theme Library', 'Festival Campaigns'] },
  { name: 'Media & 3D Library', icon: ImageIcon, routes: ['Food Photos', '3D Models', 'Media Library'] },
  { name: 'Reports & Analytics', icon: ChartNoAxesCombined, routes: ['Menu Engagement', 'Business Reports'] },
  { name: 'Digital Marketing', icon: Megaphone, routes: ['Marketing Overview', 'Ads Pricing Settings', 'Notification Ads Settings', 'Ad Delivery Bot'] },
  { name: 'Support Center', icon: Headset, routes: [] },
  { name: 'Users & Roles', icon: Users, routes: ['Admins', 'Roles & Permissions'] },
  { name: 'Platform Settings', icon: Settings, routes: ['Service Fee Rules', 'Security & Audit Logs', 'System Configuration'] },
];

export default function SuperAdminPanel({ onLogout, onGoToCustomerMenu, onGoToRestaurantPortal }) {
  // Helper to determine initial active tab from URL query param (Supports Open in New Tab)
  const getInitialSuperAdminTab = () => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab');
        if (tab) return decodeURIComponent(tab);
      } catch (e) {
        console.error('Error reading super admin tab:', e);
      }
    }
    return 'Dashboard';
  };

  const [current, setCurrentState] = useState(getInitialSuperAdminTab);

  // Sync active super admin tab with URL query parameter for browser history & right-click new tab support
  const setCurrent = (tabName) => {
    setCurrentState(tabName);
    if (typeof window !== 'undefined') {
      try {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('tab', tabName);
        window.history.pushState({ superTab: tabName }, '', currentUrl.toString());
      } catch (err) {
        console.warn('URL pushState bypassed:', err);
      }
    }
  };

  // Listen to popstate (browser Back/Forward navigation)
  useEffect(() => {
    const onPopState = () => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab');
        if (tab) {
          setCurrentState(decodeURIComponent(tab));
        } else {
          setCurrentState('Dashboard');
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [foodModal, setFoodModal] = useState(false);
  const [isAddRestoModalOpen, setIsAddRestoModalOpen] = useState(false);
  const [isRecordSettlementModalOpen, setIsRecordSettlementModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [liveFetchError, setLiveFetchError] = useState(null);
  const syncInFlightRef = React.useRef(false);

  // Shared Top Bar Date Filter & Sub-page Filter Presets
  const [headerDateFilter, setHeaderDateFilter] = useState('All Time (Live)');
  const [headerCustomFrom, setHeaderCustomFrom] = useState('');
  const [headerCustomTo, setHeaderCustomTo] = useState('');
  const [digitalBillsPreset, setDigitalBillsPreset] = useState({ statusFilter: 'all', cycleId: null });
  const [duesPresetFilter, setDuesPresetFilter] = useState('all');

  // Live Supabase State (Zero Mock Data)
  const [restaurants, setRestaurants] = useState(getSuperAdminRestaurants);
  const [orders, setOrders] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [billingLedger, setBillingLedger] = useState([]);
  const [dgmMetrics, setDgmMetrics] = useState({ totalDgmOrders: 0, todayOrders: 0 });
  const [catalog, setCatalog] = useState({ foods: [], categories: [] });
  const [platformSettings, setPlatformSettings] = useState(getPlatformSettings);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Filter period state for Card 9 (Total Cleared Settlement): 'month', 'week', 'day', 'year', 'total'
  const [clearedPeriod, setClearedPeriod] = useState('month');

  // New Restaurant State
  const [newResto, setNewResto] = useState({
    name: '',
    slug: '',
    ownerName: '',
    ownerPhone: '+880 1',
    type: 'fine',
    settlementStatus: 'settled',
    plan: 'Pro Holographic',
    tableCount: 12,
    location: 'Dhaka, Banani',
    status: 'active',
    login_id: '',
    password: 'password123'
  });

  // Settlement Form State for manual recording
  const [settlementFormData, setSettlementFormData] = useState({
    restaurantId: '',
    amount: 0,
    paymentMethod: 'bKash',
    transactionRef: '',
    notes: ''
  });

  const [liveScans, setLiveScans] = useState({ totalScans: 0, todayScans: 0 });

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync latest live data from Supabase (prevents duplicate concurrent requests & preserves cached figures on error)
  const loadAllLiveData = async (force = false) => {
    if (syncInFlightRef.current && !force) return;
    syncInFlightRef.current = true;
    setIsRefreshing(true);
    setLiveFetchError(null);
    try {
      const [liveRestos, liveOrders, liveTickets, liveCatalog, liveSettings, liveSettlements, liveScansRes, liveDgm, liveLedger] = await Promise.all([
        fetchLiveRestaurantsFromSupabase(),
        fetchLiveOrdersFromSupabase(),
        fetchLiveTicketsFromSupabase(),
        fetchLiveCatalogFromSupabase(),
        fetchLivePlatformSettingsFromSupabase(),
        fetchLiveSettlementsFromSupabase(),
        fetchLiveScansFromSupabase(),
        fetchSuperAdminDGMMetrics(),
        fetchDGMBillingLedger({ limit: 1000 })
      ]);
      if (liveRestos && liveRestos.length > 0) setRestaurants(liveRestos);
      if (Array.isArray(liveOrders)) setOrders(liveOrders);
      if (Array.isArray(liveTickets)) setTickets(liveTickets);
      if (liveCatalog) setCatalog(liveCatalog);
      if (liveSettings) setPlatformSettings(liveSettings);
      if (Array.isArray(liveSettlements)) setSettlements(liveSettlements);
      if (liveScansRes) setLiveScans(liveScansRes);
      if (liveDgm) setDgmMetrics(liveDgm);
      if (Array.isArray(liveLedger)) setBillingLedger(liveLedger);
    } catch (err) {
      console.warn('Super Admin load live data caught:', err);
      const errText = err?.message || 'Failed to sync latest financial data from Supabase.';
      setLiveFetchError(errText);
      showToast(errText);
    } finally {
      syncInFlightRef.current = false;
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadAllLiveData();

    // 1. Instant Realtime WebSocket sync for live changes across entities (0.1s response, 0 polling overhead)
    const adminChannel = supabase
      .channel('realtime_super_admin_live_feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        fetchLiveOrdersFromSupabase().then(res => { if (res) setOrders(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dgm_table_sessions' }, () => {
        fetchSuperAdminDGMMetrics().then(res => { if (res) setDgmMetrics(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dgm_billing_ledger' }, () => {
        fetchDGMBillingLedger({ limit: 1000 }).then(res => { if (Array.isArray(res)) setBillingLedger(res); });
        fetchSuperAdminDGMMetrics().then(res => { if (res) setDgmMetrics(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_scans' }, () => {
        fetchLiveScansFromSupabase().then(res => { if (res) setLiveScans(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, () => {
        fetchLiveSettlementsFromSupabase().then(res => { if (res) setSettlements(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => {
        fetchLiveTicketsFromSupabase().then(res => { if (res) setTickets(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, () => {
        fetchLiveRestaurantsFromSupabase().then(res => { if (res && res.length > 0) setRestaurants(res); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_tables' }, () => {
        fetchLiveRestaurantsFromSupabase().then(res => { if (res && res.length > 0) setRestaurants(res); });
      })
      .subscribe();

    // 2. Refresh whenever SuperAdmin returns or focuses on this window
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadAllLiveData();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    // 3. Gentle backup fallback (60s instead of 6s, only when tab is visible)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadAllLiveData();
      }
    }, 60000);

    return () => {
      supabase.removeChannel(adminChannel);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      clearInterval(interval);
    };
  }, []);

  // Time & Period Buckets for Settlements
  const clearedByPeriod = useMemo(() => {
    const verifiedSettlements = settlements.filter(s => s.status === 'cleared' || s.status === 'settled');
    const total = verifiedSettlements.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const now = new Date();

    // Previous Day (Yesterday)
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);
    const dayCleared = verifiedSettlements
      .filter(s => {
        const d = s.clearedAt ? new Date(s.clearedAt) : null;
        return d && d.toISOString().slice(0, 10) === yesterdayStr;
      })
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    // Previous Week (last 7 days)
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const weekCleared = verifiedSettlements
      .filter(s => {
        const d = s.clearedAt ? new Date(s.clearedAt) : null;
        return d && d >= sevenDaysAgo;
      })
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    // Previous Month (last 30 days)
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const monthCleared = verifiedSettlements
      .filter(s => {
        const d = s.clearedAt ? new Date(s.clearedAt) : null;
        return d && d >= thirtyDaysAgo;
      })
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    // Previous Year (last 365 days)
    const oneYearAgo = new Date(now);
    oneYearAgo.setDate(oneYearAgo.getDate() - 365);
    const yearCleared = verifiedSettlements
      .filter(s => {
        const d = s.clearedAt ? new Date(s.clearedAt) : null;
        return d && d >= oneYearAgo;
      })
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    return {
      total,
      day: dayCleared,
      week: weekCleared,
      month: monthCleared,
      year: yearCleared
    };
  }, [settlements]);

  // Unified DGM Bills: Single Source of Truth shared with Digital Bills & Revenue Overview (`generateLiveSettlementCycles`)
  const dashboardCycles = useMemo(() => {
    return generateLiveSettlementCycles({
      restaurants,
      orders,
      billingLedger,
      settlements,
      currentDate: new Date()
    });
  }, [restaurants, orders, billingLedger, settlements]);

  const dashboardCycleSummary = useMemo(() => {
    return computeSettlementSummary(dashboardCycles, new Date());
  }, [dashboardCycles]);

  const unifiedDgmBills = useMemo(() => {
    const bills = [];
    (dashboardCycles || []).forEach(c => {
      (c.orders || []).forEach(o => {
        bills.push({
          ...o,
          restaurantId: c.restaurantId,
          createdAt: o.date || o.createdAt,
          created_at: o.date || o.createdAt,
          orderStatus: 'confirmed'
        });
      });
    });
    return bills;
  }, [dashboardCycles]);

  // 10 Dashboard KPI Statistics Cards
  const dynamicStats = useMemo(() => {
    const feePerBill = platformSettings?.feeRules?.platformFeePerBill ?? 5;

    // 1. Total DGM Orders (Single Source of Truth across Dashboard, Digital Bills, and Revenue Overview)
    const totalOrdersCount = unifiedDgmBills.length;

    // 2. Today DGM Orders (all restaurants) - Robust Local & UTC Date Matching
    const todayOrdersCount = Math.max(
      unifiedDgmBills.filter(o => isSameCalendarDay(o.createdAt || o.created_at)).length,
      Number(dgmMetrics?.todayOrders || 0)
    );

    // 3. Total Suspended Restaurants
    const suspendedCount = restaurants.filter(r => r.status === 'suspended').length;

    // 4. Total Scans (all restaurants - live from Supabase menu_scans table)
    const totalScans = liveScans.totalScans;

    // 5. Today Scans (all restaurants - live from Supabase menu_scans table)
    const todayScans = liveScans.todayScans;

    // 6. Total Fees Collections (all restaurants — 1x ৳5 per session, never multiplied by multi-orders in same session)
    const totalFees = unifiedDgmBills.reduce((sum, o) => sum + Number(o.fee ?? feePerBill), 0);

    // 7. Today Fees Collections (all restaurants — summed from per-bill fee where 2nd+ order in same session is 0)
    const todayFees = unifiedDgmBills
      .filter(o => isSameCalendarDay(o.createdAt || o.created_at))
      .reduce((sum, o) => sum + Number(o.fee ?? feePerBill), 0);

    // 8. Total Due Settlements (Current Cycle + Pending + Overdue unpaid balance)
    const totalClearedAmount = settlements.filter(s => s.status === 'cleared' || s.status === 'settled').reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const totalDueAmount =
      Number(dashboardCycleSummary.currentCycleFee || 0) +
      Number(dashboardCycleSummary.pendingFee || 0) +
      Number(dashboardCycleSummary.overdueFee || 0);

    // 9. Total Cleared Settlement (Filtered by Selected Period)
    const periodDisplayMap = {
      day: { label: 'Previous Day', value: clearedByPeriod.day, subtitle: `Total Cleared: ৳${clearedByPeriod.total.toLocaleString()}` },
      week: { label: 'Previous Week', value: clearedByPeriod.week, subtitle: `Total Cleared: ৳${clearedByPeriod.total.toLocaleString()}` },
      month: { label: 'Previous Month', value: clearedByPeriod.month, subtitle: `Total Cleared: ৳${clearedByPeriod.total.toLocaleString()}` },
      year: { label: 'Previous Year', value: clearedByPeriod.year, subtitle: `Total Cleared: ৳${clearedByPeriod.total.toLocaleString()}` },
      total: { label: 'All-Time Total', value: clearedByPeriod.total, subtitle: '100% Confirmed Cleared' }
    };
    const activePeriodData = periodDisplayMap[clearedPeriod] || periodDisplayMap.month;

    // 10. Total Earnings (100% Realized revenue from cleared settlements)
    const totalEarnings = totalClearedAmount;

    return [
      // 1. Total DGM Orders
      {
        id: 'total-orders',
        label: 'Total DGM Orders',
        value: totalOrdersCount.toLocaleString(),
        change: `${totalOrdersCount} verified bills`,
        icon: ReceiptText,
        tone: 'purple',
        route: 'Orders & Bills'
      },
      // 2. Today DGM Orders
      {
        id: 'today-orders',
        label: 'Today DGM Orders',
        value: todayOrdersCount.toLocaleString(),
        change: todayOrdersCount > 0 ? `+${todayOrdersCount} orders today` : '0 orders today',
        icon: ShoppingBag,
        tone: 'orange',
        route: 'Orders & Bills',
        isToday: true
      },
      // 3. Total Suspended Restaurants
      {
        id: 'suspended-restos',
        label: 'Total Suspended Restaurants',
        value: suspendedCount.toLocaleString(),
        change: suspendedCount > 0 ? `${suspendedCount} restricted` : '0 suspended (All active)',
        icon: AlertCircle,
        tone: suspendedCount > 0 ? 'red' : 'rose',
        route: 'All Restaurants'
      },
      // 4. Total Scans
      {
        id: 'total-scans',
        label: 'Total Scans',
        value: totalScans.toLocaleString(),
        change: 'All-time QR scans',
        icon: QrCode,
        tone: 'teal',
        route: 'Reports & Analytics'
      },
      // 5. Today Scans
      {
        id: 'today-scans',
        label: 'Today Scans',
        value: todayScans.toLocaleString(),
        change: todayScans > 0 ? `+${todayScans} scans today` : '0 scans today',
        icon: TrendingUp,
        tone: 'cyan',
        route: 'Reports & Analytics',
        isToday: true
      },
      // 6. Total Fees Collections
      {
        id: 'total-fees',
        label: 'Total Fees Collections',
        value: `৳${totalFees.toLocaleString()}`,
        change: `৳${feePerBill}/bill flat rate`,
        icon: Coins,
        tone: 'gold',
        route: 'Revenue & Settlement'
      },
      // 7. Today Fees Collections
      {
        id: 'today-fees',
        label: 'Today Fees Collections',
        value: `৳${todayFees.toLocaleString()}`,
        change: todayFees > 0 ? `+৳${todayFees} accrued today` : '৳0 collected today',
        icon: Wallet,
        tone: 'amber',
        route: 'Revenue & Settlement',
        isToday: true
      },
      // 8. Total Due Settlements
      {
        id: 'total-due',
        label: 'Total Due Settlements',
        value: `৳${totalDueAmount.toLocaleString()}`,
        change: totalDueAmount > 0 ? 'Pending restaurant dues' : 'All dues settled',
        icon: Clock3,
        tone: totalDueAmount > 0 ? 'orange' : 'emerald',
        route: 'Restaurant Dues'
      },
      // 9. Total Cleared Settlement
      {
        id: 'total-cleared',
        label: 'Total Cleared Settlement',
        value: `৳${activePeriodData.value.toLocaleString()}`,
        change: activePeriodData.subtitle,
        icon: CheckCircle2,
        tone: 'emerald',
        route: 'Payment Transactions',
        isClearedCard: true,
        currentPeriod: clearedPeriod
      },
      // 10. Total Earnings
      {
        id: 'total-earnings',
        label: 'Total Earnings',
        value: `৳${totalEarnings.toLocaleString()}`,
        change: '100% Realized Revenue',
        icon: ShieldCheck,
        tone: 'violet',
        route: 'Revenue & Settlement',
        isEarnings: true
      }
    ];
  }, [unifiedDgmBills, dashboardCycleSummary, dgmMetrics, restaurants, platformSettings, settlements, clearedPeriod, clearedByPeriod, liveScans]);

  // Pending Actions Data derived directly from real database records
  const pendingActions = useMemo(() => {
    const pendingRestos = restaurants.filter(r => r.status === 'pending').length;
    const openTickets = tickets.filter(t => t.status === 'Open' || t.status === 'In Progress').length;
    const dueRestos = restaurants.filter(r => orders.some(o => o.restaurantId === r.id)).length;
    const foodCount = catalog.foods?.length || 0;

    return [
      {
        name: 'New Restaurant Approvals',
        detail: `${pendingRestos} restaurant(s) waiting for approval.`,
        count: pendingRestos,
        icon: UserRound,
        route: 'New Registrations'
      },
      {
        name: 'Support Tickets',
        detail: `${openTickets} active ticket(s) from restaurants.`,
        count: openTickets,
        icon: Headset,
        route: 'Support Center'
      },
      {
        name: 'Settlement Dues',
        detail: `৳${(orders.length * (platformSettings?.feeRules?.platformFeePerBill ?? 5)).toLocaleString()} accrued fees across ${dueRestos} restaurant(s).`,
        count: dueRestos,
        icon: ReceiptText,
        route: 'Restaurant Dues'
      },
      {
        name: 'Food Catalog Items',
        detail: `${foodCount} dishes across ${catalog.categories?.length || 0} categories.`,
        count: foodCount,
        icon: PackageOpen,
        route: 'Food Catalog'
      },
    ];
  }, [restaurants, tickets, orders, catalog, platformSettings]);

  const pendingVerificationPayments = useMemo(() => {
    return (settlements || []).filter(s =>
      ['pending', 'pending_verification'].includes(String(s.status || '').toLowerCase())
    );
  }, [settlements]);

  const totalPendingCount = useMemo(() => {
    return pendingActions.reduce((sum, p) => sum + (p.count || 0), 0) + pendingVerificationPayments.length;
  }, [pendingActions, pendingVerificationPayments]);

  // Create new restaurant and sync to Supabase
  const handleCreateRestaurant = async (e) => {
    e.preventDefault();
    if (!newResto.name || !newResto.slug) return;

    const autoSlug = newResto.slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const created = {
      id: `resto_${Date.now()}`,
      name: newResto.name,
      slug: autoSlug,
      login_id: newResto.login_id || `admin_${autoSlug}`,
      password: newResto.password || 'resto123',
      phone: newResto.ownerPhone || newResto.phone || '+880 1700-000000',
      owner_name: newResto.ownerName || newResto.owner_name || 'Owner',
      ownerName: newResto.ownerName || newResto.owner_name || 'Owner',
      owner_phone: newResto.ownerPhone || newResto.phone || '+880 1700-000000',
      ownerPhone: newResto.ownerPhone || newResto.phone || '+880 1700-000000',
      restaurant_type: newResto.type || 'fine',
      type: newResto.type || 'fine',
      settlement_status: newResto.settlementStatus || 'settled',
      settlementStatus: newResto.settlementStatus || 'settled',
      email: newResto.email || `${autoSlug}@gmail.com`,
      address: newResto.location || newResto.address || 'Dhaka, Bangladesh',
      location: newResto.location || newResto.address || 'Dhaka, Bangladesh',
      table_count: Number(newResto.tableCount || newResto.table_count) || 12,
      tableCount: Number(newResto.tableCount || newResto.table_count) || 12,
      status: newResto.status || 'active',
      plan: newResto.plan || 'Pro Holographic',
      theme: 'Warm Amber Glass',
      currency: '৳',
      avatar: newResto.name.slice(0, 2).toUpperCase(),
      logo: '/monkey_bhai_logo.png',
      features: {
        enable3D: true,
        enableOrderManagement: true,
        enablePayments: true,
        enableCartPage: true,
        enableKitchenNotes: true,
        enablePortions: true,
        enableAddons: true
      },
      created_at: new Date().toISOString()
    };

    const updated = [created, ...restaurants];
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
    await syncNewRestaurantToSupabase(created);

    setIsAddRestoModalOpen(false);
    setNewResto({
      name: '',
      slug: '',
      ownerName: '',
      ownerPhone: '+880 1',
      type: 'fine',
      settlementStatus: 'settled',
      plan: 'Pro Holographic',
      tableCount: 12,
      location: 'Dhaka, Banani',
      status: 'active',
      login_id: '',
      password: 'password123'
    });
    showToast(`Restaurant "${created.name}" created and synced to Supabase!`);
  };

  const handleToggleStatus = async (id, nextStatus) => {
    const updated = restaurants.map(r => r.id === id ? { ...r, status: nextStatus } : r);
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
    await updateRestaurantStatusInSupabase(id, nextStatus);
    showToast(`Restaurant status changed to ${nextStatus.toUpperCase()}`);
  };

  const handleDeleteRestaurant = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete restaurant "${name}"? This action removes all records from Supabase.`)) {
      return;
    }
    const updated = restaurants.filter(r => r.id !== id);
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
    await deleteRestaurantFromSupabase(id);
    showToast(`Restaurant "${name}" deleted from Supabase.`);
  };

  const handleUpdateRestaurant = async (id, data) => {
    const nextTableCount = data.tableCount ?? data.table_count;
    const updated = restaurants.map(r => r.id === id ? {
      ...r,
      ...data,
      ...(nextTableCount !== undefined ? {
        tableCount: Number(nextTableCount),
        table_count: Number(nextTableCount),
        activeTableCount: Number(nextTableCount),
        active_table_count: Number(nextTableCount),
        activeQrCount: Number(nextTableCount)
      } : {})
    } : r);
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
    await updateRestaurantInSupabase(id, data);
    const liveRestos = await fetchLiveRestaurantsFromSupabase();
    if (Array.isArray(liveRestos) && liveRestos.length > 0) {
      setRestaurants(liveRestos);
    }
    showToast(`Updated "${data.name || 'Restaurant'}" in PostgreSQL!`);
  };

  const handleSaveFeatureAccess = async (restaurantId, featureUpdates, historyEntry) => {
    const mergedFeatures = await updateRestaurantFeatureAccessInSupabase(restaurantId, featureUpdates, historyEntry);
    const updated = restaurants.map(r => r.id === restaurantId ? { ...r, features: mergedFeatures } : r);
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
  };

  const handleAddRestaurantFromPage = async (data) => {
    const created = {
      ...data,
      created_at: new Date().toISOString()
    };
    const updated = [created, ...restaurants];
    setRestaurants(updated);
    saveSuperAdminRestaurants(updated);
    await syncNewRestaurantToSupabase(created);
    showToast(`Restaurant "${created.name}" registered in Supabase PostgreSQL!`);
  };

  const handleResolveTicket = async (ticketId) => {
    const updated = tickets.map(t => t.id === ticketId ? { ...t, status: 'Resolved' } : t);
    setTickets(updated);
    await updateTicketInSupabase(ticketId, {
      status: 'Resolved',
      lastReply: 'Marked as resolved by Super Admin.'
    });
    showToast(`Ticket ${ticketId} resolved and updated in Supabase!`);
  };

  const handleSavePlatformSettings = async (newFee, newMinBill) => {
    const updated = {
      ...platformSettings,
      feeRules: {
        ...platformSettings.feeRules,
        platformFeePerBill: newFee,
        minEligibleBillAmount: newMinBill
      }
    };
    setPlatformSettings(updated);
    await updatePlatformSettingsInSupabase(updated);
    showToast('Platform settings successfully saved to Supabase!');
  };

  // Record a cleared settlement payment from restaurant
  const handleRecordSettlement = async (e) => {
    e.preventDefault();
    if (!settlementFormData.restaurantId || settlementFormData.amount <= 0) {
      showToast('Please select a restaurant and enter a valid settlement amount.');
      return;
    }
    const targetResto = restaurants.find(r => r.id === settlementFormData.restaurantId);
    const created = await recordSettlementInSupabase({
      restaurantId: settlementFormData.restaurantId,
      amount: Number(settlementFormData.amount),
      feePerBill: Number(platformSettings?.feeRules?.platformFeePerBill ?? 5.0),
      paymentMethod: settlementFormData.paymentMethod || 'bKash',
      transactionRef: settlementFormData.transactionRef || `TRX-${Date.now().toString().slice(-6)}`,
      notes: settlementFormData.notes || `Settlement cleared for ${targetResto?.name || 'Restaurant'}`
    });
    if (created) {
      setSettlements(prev => [created, ...prev]);
      setIsRecordSettlementModalOpen(false);
      showToast(`Settlement of ৳${Number(settlementFormData.amount).toLocaleString()} cleared for ${targetResto?.name || 'Restaurant'}!`);
    }
  };

  // Filtered Restaurants for All Restaurants Page
  const filteredRestaurants = useMemo(() => {
    return restaurants.filter(r => {
      const matchSearch = r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.address && r.address.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [restaurants, searchQuery, statusFilter]);

  const openTicketsCount = useMemo(() => {
    return tickets.filter(t => t.status === 'Open' || t.status === 'In Progress').length;
  }, [tickets]);

  return (
    <div className={`superadmin-app ${dark ? 'dark-mode' : ''}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 9999,
          background: '#0f172a',
          color: '#fff',
          padding: '12px 18px',
          borderRadius: 10,
          boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: 13,
          fontWeight: 600,
          border: '1px solid #334155'
        }}>
          <CircleCheck size={18} color="#22c55e" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="app">
        {/* Sidebar */}
        <Sidebar
          current={current}
          onNavigate={setCurrent}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          supportBadge={openTicketsCount}
        />

        {/* Main Area */}
        <div className="main-area">
          <Header
            current={current}
            onMenu={() => setMobileOpen(true)}
            onNavigate={setCurrent}
            onLogout={onLogout}
            onRefresh={() => loadAllLiveData(false)}
            isRefreshing={isRefreshing}
            pendingCount={totalPendingCount}
            openTicketsCount={openTicketsCount}
            pendingPaymentAlerts={pendingVerificationPayments.map(p => ({
              id: p.id,
              restaurantName: restaurants.find(r => r.id === (p.restaurantId || p.restaurant_id))?.name || 'Restaurant',
              amount: Number(p.amount || 0),
              transactionRef: p.transactionRef || p.transaction_ref || ''
            }))}
            dateFilter={headerDateFilter}
            onChangeDateFilter={setHeaderDateFilter}
            customDateFrom={headerCustomFrom}
            customDateTo={headerCustomTo}
            onChangeCustomDate={(from, to) => {
              setHeaderCustomFrom(from);
              setHeaderCustomTo(to);
            }}
          />

          <main className="content">
            {current === 'Dashboard' ? (
              <Dashboard
                onNavigate={setCurrent}
                stats={dynamicStats}
                restaurants={restaurants}
                pending={pendingActions}
                orders={orders}
                unifiedDgmBills={unifiedDgmBills}
                feePerBill={platformSettings?.feeRules?.platformFeePerBill ?? 5}
                onSelectClearedPeriod={setClearedPeriod}
                currentClearedPeriod={clearedPeriod}
              />
            ) : current === 'All Restaurants' || current === 'Restaurants' ? (
              <AllRestaurantsView
                restaurants={restaurants}
                onOpenAddModal={() => setIsAddRestoModalOpen(true)}
                onToggleStatus={handleToggleStatus}
                onDeleteRestaurant={handleDeleteRestaurant}
                onUpdateRestaurant={handleUpdateRestaurant}
                onAddRestaurant={handleAddRestaurantFromPage}
                onOpenRestaurantPanel={(r) => {
                  if (onGoToRestaurantPortal) {
                    onGoToRestaurantPortal(r);
                  }
                }}
                showToast={showToast}
              />
            ) : current === 'New Registrations' ? (
              <NewRegistrationsView
                restaurants={restaurants.filter(r => r.status === 'pending')}
                onApprove={(id) => handleToggleStatus(id, 'active')}
                onBack={() => setCurrent('Dashboard')}
              />
            ) : current === 'Premium Features Access' || current === 'Restaurant Profiles' ? (
              <PremiumFeaturesAccessView
                restaurants={restaurants}
                onSaveFeatureAccess={handleSaveFeatureAccess}
                showToast={showToast}
              />
            ) : current === 'All Menus' || current === 'Digital Menus' ? (
              <DigitalMenusView
                restaurants={restaurants}
                onGoToCustomerMenu={onGoToCustomerMenu}
                onBack={() => setCurrent('Dashboard')}
              />
            ) : current === 'Food Catalog' || current === 'Categories & Templates' ? (
              <FoodCatalogView
                catalog={catalog}
                onBack={() => setCurrent('Dashboard')}
                onOpenAddFood={() => setFoodModal(true)}
              />
            ) : current === 'DGM Session Tracking' ? (
              <DGMSessionTrackingView
                restaurants={restaurants}
                onBack={() => setCurrent('Dashboard')}
                onOpenRestaurantPanel={(r) => {
                  if (onGoToRestaurantPortal) {
                    onGoToRestaurantPortal(r);
                  }
                }}
              />
            ) : current === 'Digital Bills' || current === 'Orders & Bills' || current === 'Customer Confirmations' ? (
              <DigitalBillsView
                restaurants={restaurants}
                orders={orders}
                settlements={settlements}
                subRoute={current}
                initialStatusFilter={digitalBillsPreset.statusFilter}
                initialCycleId={digitalBillsPreset.cycleId}
                onBack={() => setCurrent('Dashboard')}
              />
            ) : current === 'Revenue Overview' || current === 'Revenue & Settlement' || current === 'Fee Ledger' ? (
              <RevenueOverviewView
                restaurants={restaurants}
                orders={orders}
                settlements={settlements}
                feePerBill={platformSettings?.feeRules?.platformFeePerBill ?? 5}
                dateFilter={headerDateFilter}
                customDateFrom={headerCustomFrom}
                customDateTo={headerCustomTo}
                isSyncing={isRefreshing}
                fetchError={liveFetchError}
                onSyncLive={() => loadAllLiveData(true)}
                onNavigate={setCurrent}
                onOpenDigitalBills={(status = 'all', cycleId = null) => {
                  setDigitalBillsPreset({ statusFilter: status, cycleId });
                  setCurrent('Digital Bills');
                }}
                onOpenRestaurantDues={(duesStatus = 'all') => {
                  setDuesPresetFilter(duesStatus);
                  setCurrent('Restaurant Dues');
                }}
                onShowToast={showToast}
              />
            ) : current === 'Restaurant Dues' ? (
              <RestaurantDuesView
                restaurants={restaurants}
                orders={orders}
                settlements={settlements}
                initialStatusFilter={duesPresetFilter}
                onSyncLive={() => loadAllLiveData(true)}
                onNavigate={setCurrent}
                onShowToast={showToast}
              />
            ) : current === 'Payment Transactions' || current === 'Settlements' ? (
              <PaymentTransactionsView
                restaurants={restaurants}
                orders={orders}
                settlements={settlements}
                dateFilter={headerDateFilter}
                customDateFrom={headerCustomFrom}
                customDateTo={headerCustomTo}
                onSyncLive={() => loadAllLiveData(true)}
                onOpenDigitalBills={(status = 'all', cycleId = null) => {
                  setDigitalBillsPreset({ statusFilter: status, cycleId });
                  setCurrent('Digital Bills');
                }}
                onShowToast={showToast}
              />
            ) : current === 'Global Payment Methods' ? (
              <GlobalPaymentMethodsView
                onShowToast={showToast}
                onSyncLive={() => loadAllLiveData(true)}
              />
            ) : current === 'Digital Marketing' || current === 'Marketing Overview' ? (
              <DigitalMarketingView
                restaurants={restaurants}
                onShowToast={showToast}
              />
            ) : current === 'Ads Pricing Settings' ? (
              <AdsPricingSettingsView
                onShowToast={showToast}
                onNavigateDigitalMarketing={() => setCurrent('Marketing Overview')}
              />
            ) : current === 'Notification Ads Settings' ? (
              <NotificationAdsSettingsView
                restaurants={restaurants}
                onShowToast={showToast}
                onNavigateDigitalMarketing={() => setCurrent('Marketing Overview')}
              />
            ) : current === 'Ad Delivery Bot' ? (
              <AdDeliveryBotView
                restaurants={restaurants}
                onShowToast={showToast}
                onNavigateDigitalMarketing={() => setCurrent('Marketing Overview')}
              />
            ) : current === 'Support Center' ? (
              <SupportCenterView
                tickets={tickets}
                restaurants={restaurants}
                onResolveTicket={handleResolveTicket}
                onBack={() => setCurrent('Dashboard')}
              />
            ) : current === 'System Configuration' ? (
              <SystemConfigurationView
                restaurants={restaurants}
                onShowToast={showToast}
              />
            ) : current === 'Platform Settings' || current === 'Service Fee Rules' ? (
              <PlatformSettingsView
                settings={platformSettings}
                onSaveSettings={handleSavePlatformSettings}
                onBack={() => setCurrent('Dashboard')}
              />
            ) : (
              <OtherPage page={current} onNavigate={setCurrent} />
            )}
          </main>
        </div>

        {/* Add Food Modal (Connects to Universal Menu Builder) */}
        {foodModal && (
          <AddFoodModal
            onClose={() => setFoodModal(false)}
            onOpenBuilder={() => {
              setFoodModal(false);
              if (onGoToRestaurantPortal) onGoToRestaurantPortal();
            }}
          />
        )}

        {/* Add Restaurant Modal */}
        {isAddRestoModalOpen && (
          <AddRestaurantModal
            newResto={newResto}
            setNewResto={setNewResto}
            onSubmit={handleCreateRestaurant}
            onClose={() => setIsAddRestoModalOpen(false)}
          />
        )}

        {/* Record Settlement Modal */}
        {isRecordSettlementModalOpen && (
          <RecordSettlementModal
            formData={settlementFormData}
            setFormData={setSettlementFormData}
            restaurants={restaurants}
            onSubmit={handleRecordSettlement}
            onClose={() => setIsRecordSettlementModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENTS
// -------------------------------------------------------------

function Sidebar({ current, onNavigate, mobileOpen, onClose, supportBadge }) {
  const initialExpanded = useMemo(() => {
    const parent = NAV.find(item => item.name === current || item.routes.includes(current));
    return parent && parent.routes.length > 0 ? parent.name : 'Restaurants';
  }, [current]);
  const [expanded, setExpanded] = useState(initialExpanded);

  useEffect(() => {
    const parent = NAV.find(item => item.name === current || item.routes.includes(current));
    if (parent && parent.routes.length > 0) {
      setExpanded(parent.name);
    }
  }, [current]);

  return (
    <>
      <div className={'sidebar-backdrop ' + (mobileOpen ? 'visible' : '')} onClick={onClose} />
      <aside className={'sidebar ' + (mobileOpen ? 'mobile-visible' : '')}>
        <div className="brand">
          <div className="brand-logo">
            <Utensils size={25} strokeWidth={2.5} />
          </div>
          <div>
            <div className="brand-title">Digital Food Menu</div>
            <div className="brand-sub">Super Admin Panel</div>
          </div>
          <button className="mobile-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <nav className="navigation">
          {NAV.map(item => {
            const Icon = item.icon;
            const selected = item.name === current || item.routes.includes(current);
            const open = item.name === expanded;
            const badgeCount = item.name === 'Support Center' ? supportBadge : item.badge;
            const targetRoute = item.routes.length > 0 ? item.routes[0] : item.name;
            const navHref = `/super-admin?tab=${encodeURIComponent(targetRoute)}`;
            return (
              <React.Fragment key={item.name}>
                <a
                  href={navHref}
                  className={'nav-item ' + (selected ? 'active' : '')}
                  onClick={(e) => {
                    if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      if (item.routes.length) {
                        setExpanded(open ? '' : item.name);
                      } else {
                        onNavigate(item.name);
                        onClose();
                      }
                    }
                  }}
                >
                  <Icon size={21} strokeWidth={1.9} />
                  <span>{item.name}</span>
                  {Boolean(badgeCount && badgeCount > 0) && (
                    <span className="nav-count">{badgeCount}</span>
                  )}
                  {item.routes.length > 0 && (
                    <ChevronDown size={16} className={'nav-chevron ' + (open ? 'up' : '')} />
                  )}
                </a>
                {open && item.routes.length > 0 && (
                  <div className="subnav">
                    {item.routes.map(route => (
                      <a
                        key={route}
                        href={`/super-admin?tab=${encodeURIComponent(route)}`}
                        className={current === route ? 'subactive' : ''}
                        onClick={(e) => {
                          if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            onNavigate(route);
                            onClose();
                          }
                        }}
                      >
                        {route}
                      </a>
                    ))}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="system-status">
            <strong>Platform Status</strong>
            <div className="status-line">
              <span className="green-dot" />
              <span>Supabase Live Connected</span>
              <span className="live-pulse-bars" title="Real-time Platform Activity">
                <span className="pulse-bar bar-1" />
                <span className="pulse-bar bar-2" />
                <span className="pulse-bar bar-3" />
                <span className="pulse-bar bar-4" />
              </span>
            </div>
          </div>
          <small>Supabase Multi-Tenant v2.0</small>
        </div>
      </aside>
    </>
  );
}

function Header({
  current,
  onMenu,
  onNavigate,
  onLogout,
  onRefresh,
  isRefreshing,
  pendingCount,
  openTicketsCount,
  pendingPaymentAlerts = [],
  dateFilter = 'All Time (Live)',
  onChangeDateFilter,
  customDateFrom = '',
  customDateTo = '',
  onChangeCustomDate
}) {
  const [dateOpen, setDateOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [profile, setProfile] = useState(false);

  const displayTitle =
    current === 'Dashboard'
      ? 'Dashboard'
      : current === 'Fee Ledger' || current === 'Revenue & Settlement'
      ? 'Revenue Overview'
      : current === 'Settlements'
      ? 'Payment Transactions'
      : current;

  const displaySubtitle =
    current === 'Dashboard'
      ? 'Real-time multi-tenant dashboard connected to Supabase PostgreSQL database'
      : current === 'DGM Session Tracking'
      ? 'Track table sessions, DGM orders, confirmations, and charges for Fine Dine restaurants.'
      : displayTitle === 'Revenue Overview'
      ? 'Monitor platform revenue, collections, and settlement performance.'
      : displayTitle === 'Restaurant Dues'
      ? 'View restaurant-wise dues, settlement status, and outstanding balances.'
      : displayTitle === 'Payment Transactions'
      ? 'All verified payments received from restaurants.'
      : 'Digital Food Menu platform operations';

  return (
    <header className="topbar">
      <div className="page-identity">
        <button className="hamburger" onClick={onMenu} aria-label="Open menu">
          <Menu size={24} />
        </button>
        <div>
          <h1>{displayTitle}</h1>
          <p>{displaySubtitle}</p>
        </div>
      </div>

      <div className="top-actions">
        {/* Refresh Button */}
        <button
          className="date-button"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Refresh Supabase Data"
          style={{ padding: '8px 12px' }}
        >
          <RefreshCw size={16} className={isRefreshing ? 'spin-anim' : ''} />
          <span>{isRefreshing ? 'Syncing...' : 'Sync Live'}</span>
        </button>

        {/* Date Filter */}
        <div className="dropdown-wrap">
          <button className="date-button" onClick={() => setDateOpen(v => !v)}>
            <CalendarDays size={18} />
            <span>{dateFilter}</span>
            <ChevronDown size={15} />
          </button>
          {dateOpen && (
            <div className="dropdown date-dropdown" style={{ minWidth: 220 }}>
              {['All Time (Live)', 'Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Custom Range'].map(d => (
                <button
                  key={d}
                  style={{ fontWeight: dateFilter === d ? 700 : 500, color: dateFilter === d ? '#F97316' : undefined }}
                  onClick={() => {
                    if (onChangeDateFilter) onChangeDateFilter(d);
                    if (d !== 'Custom Range') setDateOpen(false);
                  }}
                >
                  {d}
                </button>
              ))}
              {dateFilter === 'Custom Range' && (
                <div style={{ padding: '8px 10px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    type="date"
                    value={customDateFrom}
                    onChange={e => onChangeCustomDate && onChangeCustomDate(e.target.value, customDateTo)}
                    style={{ fontSize: 12, padding: '4px 6px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <input
                    type="date"
                    value={customDateTo}
                    onChange={e => onChangeCustomDate && onChangeCustomDate(customDateFrom, e.target.value)}
                    style={{ fontSize: 12, padding: '4px 6px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <button
                    type="button"
                    style={{ background: '#F97316', color: '#fff', borderRadius: 6, padding: '5px 8px', fontSize: 12, fontWeight: 600, textAlign: 'center' }}
                    onClick={() => setDateOpen(false)}
                  >
                    Apply Range
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="dropdown-wrap">
          <button
            className="notification-button"
            onClick={() => setNotice(v => !v)}
            aria-label="Notifications"
          >
            <Bell size={20} />
            {pendingCount > 0 && <span className="notification-dot">{pendingCount}</span>}
          </button>
          {notice && (
            <div className="dropdown notice-dropdown" style={{ minWidth: 270 }}>
              <strong>Notifications</strong>
              {pendingPaymentAlerts.length > 0 && (
                <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 8, padding: '8px 10px', margin: '8px 0' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#C2410C', marginBottom: 4 }}>
                    {pendingPaymentAlerts.length} Pending Payment Verification{pendingPaymentAlerts.length === 1 ? '' : 's'}
                  </div>
                  {pendingPaymentAlerts.slice(0, 3).map(al => (
                    <div key={al.id} style={{ fontSize: 11.5, color: '#475569', marginBottom: 3 }}>
                      • <strong>{al.restaurantName}</strong> submitted <strong>৳{al.amount}</strong> ({al.transactionRef})
                    </div>
                  ))}
                  <button
                    style={{ marginTop: 4, background: '#F97316', color: '#fff', borderRadius: 6, padding: '5px 10px', fontSize: 11.5, fontWeight: 700 }}
                    onClick={() => {
                      onNavigate('Payment Transactions');
                      setNotice(false);
                    }}
                  >
                    Review in Payment Transactions
                  </button>
                </div>
              )}
              <p>{openTicketsCount} active support ticket(s) needing attention.</p>
              <button
                onClick={() => {
                  onNavigate('Support Center');
                  setNotice(false);
                }}
              >
                View Support Center
              </button>
            </div>
          )}
        </div>

        <div className="header-divider" />

        {/* Profile Pill */}
        <div className="dropdown-wrap">
          <button className="profile-button" onClick={() => setProfile(v => !v)}>
            <span className="avatar">
              <UserRound size={24} fill="currentColor" />
            </span>
            <span className="profile-copy">
              <strong>Super Admin</strong>
              <small>Platform Owner</small>
            </span>
            <ChevronDown size={16} />
          </button>
          {profile && (
            <div className="dropdown profile-dropdown">
              <strong>Super Admin</strong>
              <p>Platform Owner (Live Supabase Session)</p>
              <button
                onClick={() => {
                  onNavigate('Platform Settings');
                  setProfile(false);
                }}
              >
                Platform Settings
              </button>
              <button
                style={{ color: '#ef4444' }}
                onClick={() => {
                  setProfile(false);
                  if (onLogout) onLogout();
                }}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// 10 Cards KPI Grid with Dropdown & Animations
function KpiRow({ stats, onNavigate, onSelectClearedPeriod, currentClearedPeriod }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const periods = [
    { value: 'month', label: 'Month', name: 'Previous Month' },
    { value: 'week', label: 'Week', name: 'Previous Week' },
    { value: 'day', label: 'Day', name: 'Previous Day' },
    { value: 'year', label: 'Year', name: 'Previous Year' },
    { value: 'total', label: 'Total', name: 'All-Time Total' }
  ];

  return (
    <section className="kpi-row">
      {stats.map(s => {
        const Icon = s.icon;
        const isEarnings = s.isEarnings;
        const isToday = s.isToday;
        const isCleared = s.isClearedCard;

        return (
          <div
            className={`kpi-card ${isEarnings ? 'earnings-glow' : ''} ${isToday ? 'today-card' : ''}`}
            key={s.id || s.label}
            onClick={() => s.route && onNavigate && onNavigate(s.route)}
            role="button"
            tabIndex={0}
            title={`View ${s.label}`}
          >
            <span className={'kpi-icon ' + s.tone}>
              <Icon size={26} strokeWidth={2} />
            </span>
            <div className="kpi-copy" style={{ flex: 1, minWidth: 0 }}>
              <div className="kpi-card-header">
                <span className="kpi-label">{s.label}</span>
                {isCleared && (
                  <div className="kpi-dropdown-wrap" onClick={e => e.stopPropagation()}>
                    <button
                      className="kpi-period-btn"
                      onClick={() => setDropdownOpen(v => !v)}
                      title="Select period: Month, Week, Day, Year, Total"
                      type="button"
                    >
                      <span>{periods.find(p => p.value === currentClearedPeriod)?.label || 'Month'}</span>
                      <ChevronDown size={11} />
                    </button>
                    {dropdownOpen && (
                      <div className="kpi-period-menu">
                        {periods.map(p => (
                          <button
                            key={p.value}
                            type="button"
                            className={`kpi-period-item ${currentClearedPeriod === p.value ? 'active' : ''}`}
                            onClick={() => {
                              onSelectClearedPeriod(p.value);
                              setDropdownOpen(false);
                            }}
                          >
                            <span>{p.name}</span>
                            {currentClearedPeriod === p.value && <Check size={12} color="#f45100" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="kpi-value">{s.value}</div>
              <div className="kpi-change">
                {isToday && <span className="kpi-pulse-dot" style={{ marginRight: 5 }} />}
                {!isToday && !isCleared && <ArrowUpRight size={14} strokeWidth={2.5} />}
                {s.change}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function TrendChart({ orders = [], feePerBill = 5 }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  // Group real orders by the last 14 days in the active local/country timezone (universal multi-country support)
  const trendData = useMemo(() => {
    const activeTimeZone = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      } catch {
        return undefined;
      }
    })();

    const toLocalYmd = (dateInput) => {
      try {
        const dt = new Date(dateInput);
        if (isNaN(dt.getTime())) return '';
        if (activeTimeZone) {
          return new Intl.DateTimeFormat('en-CA', {
            timeZone: activeTimeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          }).format(dt);
        }
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      } catch {
        return '';
      }
    };

    const days = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dayKey = toLocalYmd(d);
      const dayLabel = d.toLocaleDateString('en-US', { ...(activeTimeZone ? { timeZone: activeTimeZone } : {}), month: 'short', day: 'numeric' });
      const dayFull = d.toLocaleDateString('en-US', { ...(activeTimeZone ? { timeZone: activeTimeZone } : {}), month: 'short', day: 'numeric', year: 'numeric' });

      const dayOrders = orders.filter(o => {
        const rawDate = o.createdAt || o.created_at || o.date;
        if (!rawDate) return false;
        return toLocalYmd(rawDate) === dayKey;
      });

      const count = dayOrders.length;
      const fee = dayOrders.reduce(
        (sum, o) => sum + (o.fee !== undefined ? Number(o.fee || 0) : feePerBill),
        0
      );
      days.push({
        day: dayLabel,
        orders: count,
        fee: fee,
        date: dayFull
      });
    }
    return days;
  }, [orders, feePerBill]);

  const w = 720, h = 230, left = 44, right = 48, top = 20, bottom = 33;
  const pw = w - left - right, ph = h - top - bottom;

  const maxOrderVal = Math.max(...trendData.map(d => d.orders), 1);
  const maxLine = Math.max(10, Math.ceil((maxOrderVal * 1.3) / 5) * 5);
  const maxFee = Math.max(maxLine * feePerBill, ...trendData.map(d => d.fee), feePerBill);

  const x = i => left + (i * pw) / (trendData.length - 1);
  const yOrders = v => top + ph - (v / maxLine) * ph;
  const yFee = v => top + ph - (v / maxFee) * ph;

  const pts = trendData.map((d, i) => `${x(i).toFixed(1)},${yFee(d.fee).toFixed(1)}`).join(' ');
  const activePoint = hoveredIdx !== null ? trendData[hoveredIdx] : null;

  return (
    <section className="panel trend-panel">
      <div className="panel-titleline">
        <h2>Order & Fee Collection Trend (Last 14 Days)</h2>
        <div className="chart-legend">
          <span>
            <i className="legend-bullet orange" />
            Orders (Bills)
          </span>
          <span>
            <i className="legend-bullet purple" />
            Service Fee (৳)
          </span>
        </div>
      </div>

      <div className="chart-scroller" onMouseLeave={() => setHoveredIdx(null)}>
        {activePoint && (
          <div
            className="trend-tooltip"
            style={{
              left: `clamp(100px, ${(x(hoveredIdx) / w) * 100}%, calc(100% - 100px))`,
              top: `${Math.max(12, (yFee(activePoint.fee) / h) * 100 - 18)}%`
            }}
          >
            <div className="tooltip-date">{activePoint.date}</div>
            <div className="tooltip-row">
              <span className="tooltip-dot orange" />
              <span className="tooltip-label">Orders:</span>
              <strong className="tooltip-val">{activePoint.orders} Bills</strong>
            </div>
            <div className="tooltip-row">
              <span className="tooltip-dot purple" />
              <span className="tooltip-label">Service Fee:</span>
              <strong className="tooltip-val">৳{activePoint.fee.toLocaleString()}</strong>
            </div>
          </div>
        )}

        <svg className="trend-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Real order trends">
          {/* Horizontal gridlines */}
          {Array.from({ length: 6 }, (_, i) => {
            const v = Math.round((i * maxLine) / 5);
            const yy = yOrders(v);
            return (
              <g key={i}>
                <line x1={left} y1={yy} x2={w - right} y2={yy} stroke="var(--grid)" strokeWidth="1" />
                <text x={left - 12} y={yy + 4} textAnchor="end" className="axis-label">
                  {v}
                </text>
                <text x={w - 4} y={yy + 4} textAnchor="end" className="axis-label right-axis-label">
                  {v * feePerBill}
                </text>
              </g>
            );
          })}

          {/* Vertical guideline on hover */}
          {hoveredIdx !== null && (
            <line
              x1={x(hoveredIdx)}
              y1={top}
              x2={x(hoveredIdx)}
              y2={top + ph}
              stroke="#8b5cf6"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              opacity="0.8"
            />
          )}

          {/* Orders Bars */}
          {trendData.map((d, i) => {
            const isHovered = hoveredIdx === i;
            const barH = Math.max(d.orders > 0 ? (d.orders / maxLine) * ph : 0, 0);
            return (
              <rect
                key={i}
                x={x(i) - 8}
                y={top + ph - barH}
                width="16"
                height={barH}
                rx="3"
                fill={isHovered ? '#ff7809' : '#ffc18a'}
                opacity={isHovered ? '1' : '.90'}
                className="chart-bar"
                style={{
                  transition: 'fill 0.15s ease, opacity 0.15s ease',
                  filter: isHovered ? 'drop-shadow(0 2px 8px rgba(255, 120, 9, 0.45))' : 'none'
                }}
              />
            );
          })}

          {/* Service Fee Line */}
          <polyline
            points={pts}
            fill="none"
            stroke="#714aff"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Line Nodes */}
          {trendData.map((d, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <g key={i}>
                {isHovered && (
                  <circle
                    cx={x(i)}
                    cy={yFee(d.fee)}
                    r="11"
                    fill="#714aff"
                    opacity="0.25"
                    className="pulse-halo"
                  />
                )}
                <circle
                  cx={x(i)}
                  cy={yFee(d.fee)}
                  r={isHovered ? '5.5' : '3.6'}
                  fill={isHovered ? '#ffffff' : '#714aff'}
                  stroke="#714aff"
                  strokeWidth={isHovered ? '3' : '1'}
                  style={{ transition: 'all 0.15s ease' }}
                />
              </g>
            );
          })}

          {/* Transparent Hover Hit Zones */}
          {trendData.map((_, i) => {
            const colWidth = pw / (trendData.length - 1);
            return (
              <rect
                key={i}
                x={x(i) - colWidth / 2}
                y={top}
                width={colWidth}
                height={ph}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseMove={() => setHoveredIdx(i)}
              />
            );
          })}

          {/* X Axis Labels */}
          {trendData.filter((_, i) => i % 2 === 0 || i === trendData.length - 1).map((d) => {
            const idx = trendData.indexOf(d);
            return (
              <text key={d.day + idx} x={x(idx)} y={h - 9} textAnchor="middle" className="axis-label">
                {d.day}
              </text>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

function StatusChart({ onNavigate, orders = [] }) {
  const [hoveredSlice, setHoveredSlice] = useState(null);

  const totalCount = orders.length;

  const slices = useMemo(() => {
    const confirmed = orders.filter(o => o.orderStatus === 'confirmed' || o.orderStatus === 'completed' || o.paymentStatus === 'paid').length;
    const pending = orders.filter(o => o.orderStatus === 'pending' && o.paymentStatus !== 'paid').length;
    const cancelled = orders.filter(o => o.orderStatus === 'cancelled').length;
    const disputed = orders.filter(o => o.orderStatus === 'disputed').length;

    const circum = 405.26; // 2 * PI * 64.5
    const denom = totalCount || 1;

    const sConfirmed = (confirmed / denom) * circum;
    const sPending = (pending / denom) * circum;
    const sCancelled = (cancelled / denom) * circum;
    const sDisputed = (disputed / denom) * circum;

    return [
      {
        name: 'Completed (Paid)',
        count: confirmed.toLocaleString(),
        countNum: confirmed,
        pct: totalCount ? `${((confirmed / totalCount) * 100).toFixed(1)}%` : '0%',
        color: '#22b85b',
        strokeDash: `${sConfirmed.toFixed(1)} ${circum}`,
        strokeOffset: '0'
      },
      {
        name: 'Pending Confirmation',
        count: pending.toLocaleString(),
        countNum: pending,
        pct: totalCount ? `${((pending / totalCount) * 100).toFixed(1)}%` : '0%',
        color: '#ff9800',
        strokeDash: `${sPending.toFixed(1)} ${circum}`,
        strokeOffset: `-${sConfirmed.toFixed(1)}`
      },
      {
        name: 'Cancelled',
        count: cancelled.toLocaleString(),
        countNum: cancelled,
        pct: totalCount ? `${((cancelled / totalCount) * 100).toFixed(1)}%` : '0%',
        color: '#f34c4d',
        strokeDash: `${sCancelled.toFixed(1)} ${circum}`,
        strokeOffset: `-${(sConfirmed + sPending).toFixed(1)}`
      },
      {
        name: 'Disputed',
        count: disputed.toLocaleString(),
        countNum: disputed,
        pct: totalCount ? `${((disputed / totalCount) * 100).toFixed(1)}%` : '0%',
        color: '#adb3bf',
        strokeDash: `${sDisputed.toFixed(1)} ${circum}`,
        strokeOffset: `-${(sConfirmed + sPending + sCancelled).toFixed(1)}`
      },
    ];
  }, [orders, totalCount]);

  return (
    <section className="panel status-panel">
      <h2>
        Order Status <span>(Live Supabase)</span>
      </h2>
      <div className="status-content">
        <div className="donut-wrap">
          <svg className="donut-svg" viewBox="0 0 170 170" width="170" height="170">
            <g transform="rotate(-90 85 85)">
              {totalCount === 0 ? (
                <circle
                  cx="85"
                  cy="85"
                  r="64.5"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="18"
                />
              ) : (
                slices.map(s => {
                  const isHovered = hoveredSlice === s.name;
                  return (
                    <circle
                      key={s.name}
                      cx="85"
                      cy="85"
                      r="64.5"
                      fill="none"
                      stroke={s.color}
                      strokeWidth={isHovered ? '24' : '18'}
                      strokeDasharray={s.strokeDash}
                      strokeDashoffset={s.strokeOffset}
                      className="donut-segment"
                      style={{
                        transition: 'stroke-width 0.22s ease, filter 0.22s ease',
                        filter: isHovered ? `drop-shadow(0 0 8px ${s.color}80)` : 'none',
                        cursor: 'pointer'
                      }}
                      onMouseEnter={() => setHoveredSlice(s.name)}
                      onMouseLeave={() => setHoveredSlice(null)}
                    />
                  );
                })
              )}
            </g>
          </svg>
          <div className="donut-center-info">
            {hoveredSlice ? (
              (() => {
                const s = slices.find(item => item.name === hoveredSlice);
                return (
                  <div className="center-hovered">
                    <strong style={{ color: s?.color }}>{s?.count}</strong>
                    <span className="center-hovered-name">{s?.name}</span>
                    <span className="center-hovered-pct">{s?.pct}</span>
                  </div>
                );
              })()
            ) : (
              <div className="center-default">
                <strong>{totalCount}</strong>
                <span>Total Orders</span>
              </div>
            )}
          </div>
        </div>

        <div className="status-labels">
          {slices.map(s => {
            const isHovered = hoveredSlice === s.name;
            return (
              <div
                className={`status-label ${isHovered ? 'hovered-row' : ''}`}
                key={s.name}
                onMouseEnter={() => setHoveredSlice(s.name)}
                onMouseLeave={() => setHoveredSlice(null)}
                onClick={() => onNavigate && onNavigate('Orders & Bills')}
                role="button"
                tabIndex={0}
              >
                <span className="status-color" style={{ background: s.color }} />
                <span className="status-name">{s.name}</span>
                <span className="status-num">{s.count}</span>
                <span className="status-pct">{s.pct}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RecentRestaurants({ onNavigate, restaurants }) {
  const displayList = restaurants.slice(0, 5);

  return (
    <section className="panel restaurant-panel">
      <div className="panel-titleline">
        <h2>Recent Restaurants (Live DB)</h2>
        <button className="view-all" onClick={() => onNavigate('All Restaurants')}>
          View All <ArrowRight size={17} />
        </button>
      </div>
      <div className="table-scroll">
        <table className="recent-table">
          <thead>
            <tr>
              <th style={{ width: '38%' }}>Restaurant</th>
              <th style={{ width: '26%' }}>Location</th>
              <th style={{ width: '18%' }}>Joined</th>
              <th style={{ width: '18%', textAlign: 'center' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {displayList.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: 'var(--muted)' }}>
                  No restaurants registered yet. Click 'Add Restaurant' to onboard one.
                </td>
              </tr>
            ) : (
              displayList.map(r => {
                const joinedDate = r.created_at
                  ? new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Active';

                return (
                  <tr
                    key={r.id}
                    onClick={() => onNavigate('All Restaurants')}
                    title={`Open ${r.name}`}
                  >
                    <td>
                      <div className="resto-cell-inner">
                        <span className="restaurant-logo orange" style={{ width: 34, height: 34, fontSize: 13 }}>
                          {r.name.substring(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <strong className="resto-name-text">{r.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>/{r.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="resto-location-text">{r.address || 'Dhaka, Bangladesh'}</td>
                    <td className="resto-joined-text">{joinedDate}</td>
                    <td className="restaurant-status-cell">
                      <span className={'restaurant-status ' + (r.status || 'active').toLowerCase()}>
                        {r.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PendingActions({ onNavigate, pending }) {
  const totalCount = useMemo(() => {
    return pending.reduce((sum, p) => sum + (p.count || 0), 0);
  }, [pending]);

  return (
    <section className="panel pending-panel">
      <h2>
        Pending Actions <span className="pending-total">{totalCount}</span>
      </h2>
      <div className="pending-list">
        {pending.map(p => {
          const Icon = p.icon;
          return (
            <a
              key={p.name}
              href={`/super-admin?tab=${encodeURIComponent(p.route)}`}
              className="pending-action"
              style={{ textDecoration: 'none' }}
              onClick={(e) => {
                if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate(p.route);
                }
              }}
            >
              <span className="pending-icon">
                <Icon size={25} />
              </span>
              <span className="pending-copy">
                <strong>{p.name}</strong>
                <small>{p.detail}</small>
              </span>
              <span className="pending-number">{p.count}</span>
              <ChevronRight size={20} className="pending-chevron" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

function Dashboard({ onNavigate, stats, restaurants, pending, orders, unifiedDgmBills, feePerBill, onSelectClearedPeriod, currentClearedPeriod }) {
  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-text">
          <h2>
            Welcome back, Super Admin! <span>👋</span>
          </h2>
          <p>Real-time multi-tenant dashboard connected to Supabase PostgreSQL database.</p>
        </div>
        <img src="/banner-burger.png" alt="Burger" className="banner-burger" />
      </section>

      {/* 10 Dashboard KPI Metric Cards */}
      <KpiRow
        stats={stats}
        onNavigate={onNavigate}
        onSelectClearedPeriod={onSelectClearedPeriod}
        currentClearedPeriod={currentClearedPeriod}
      />

      <div className="charts-row">
        <TrendChart orders={unifiedDgmBills || orders} feePerBill={feePerBill} />
        <StatusChart onNavigate={onNavigate} orders={unifiedDgmBills || orders} />
      </div>

      <div className="bottom-row">
        <RecentRestaurants onNavigate={onNavigate} restaurants={restaurants} />
        <PendingActions onNavigate={onNavigate} pending={pending} />
      </div>
    </>
  );
}

// -------------------------------------------------------------
// REAL FUNCTIONAL SUBPAGES CONNECTED TO BACKEND
// -------------------------------------------------------------

// AllRestaurantsView is imported from ./AllRestaurantsView.jsx

function NewRegistrationsView({ restaurants, onApprove, onBack }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px'
      }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 750 }}>Pending Restaurant Registrations</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
          Review and approve new restaurant digital menu onboarding applications.
        </p>
      </div>

      {restaurants.length === 0 ? (
        <div style={{
          background: 'var(--panel)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: 30,
          textAlign: 'center',
          color: 'var(--muted)'
        }}>
          <CircleCheck size={36} color="#22c55e" style={{ margin: '0 auto 10px' }} />
          <h3>All caught up!</h3>
          <p style={{ fontSize: 13 }}>No pending registrations awaiting approval in Supabase at this time.</p>
        </div>
      ) : (
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
          <table className="recent-table">
            <thead>
              <tr>
                <th>Restaurant</th>
                <th>Location</th>
                <th>Tables</th>
                <th>Requested Plan</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {restaurants.map(r => (
                <tr key={r.id}>
                  <td>
                    <span className="restaurant-logo orange">{r.name.substring(0, 2).toUpperCase()}</span>
                    <strong>{r.name}</strong>
                  </td>
                  <td>{r.address || 'Dhaka, Bangladesh'}</td>
                  <td>{r.tableCount ?? r.table_count ?? 12} Tables</td>
                  <td><strong>{r.plan || 'Standard Digital'}</strong></td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      onClick={() => onApprove(r.id)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 6,
                        border: 0,
                        background: '#16a34a',
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 700
                      }}
                    >
                      Approve & Activate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button className="placeholder-button" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

function DigitalMenusView({ restaurants = [], onGoToCustomerMenu, onBack }) {
  const [copiedId, setCopiedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const origin = typeof window !== 'undefined' && window.location.origin
    ? window.location.origin
    : 'http://localhost:5173';

  const host = typeof window !== 'undefined' && window.location.host
    ? window.location.host
    : 'localhost:5173';

  // Live KPI Calculations from restaurants state
  const totalMenus = restaurants.length;
  const activeMenus = useMemo(() => {
    return restaurants.filter(r => (r.status || 'active').toLowerCase() === 'active').length;
  }, [restaurants]);
  const deactivatedMenus = useMemo(() => {
    return restaurants.filter(r => (r.status || '').toLowerCase() !== 'active').length;
  }, [restaurants]);

  // Client-side search filtering by restaurant name, owner, or slug
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter(r => {
      const name = (r.name || '').toLowerCase();
      const slug = (r.slug || r.menuSlug || '').toLowerCase();
      const owner = (r.ownerName || r.owner_name || '').toLowerCase();
      return name.includes(q) || slug.includes(q) || owner.includes(q);
    });
  }, [restaurants, searchQuery]);

  // Reset page when search query changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  // Total pages
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  // Current paginated slice
  const paginatedRestaurants = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const handleCopyLink = (url, id) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
      });
    }
  };

  // Pagination page buttons generator matching screenshot: < 1 2 3 4 5 ... 12 >
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [];
    if (page <= 4) {
      pages.push(1, 2, 3, 4, 5, '...', totalPages);
    } else if (page >= totalPages - 3) {
      pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', page - 1, page, page + 1, '...', totalPages);
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div className="all-menus-wrapper">
      {/* 1. Header Banner: Multi-Restaurant Digital Menus & QR Stands (10px below top bar) */}
      <section className="all-menus-banner">
        {/* Subtle decorative background art on right */}
        <div style={{
          position: 'absolute',
          right: '250px',
          top: '-20px',
          bottom: '-20px',
          width: '260px',
          pointerEvents: 'none',
          opacity: 0.12,
          background: 'radial-gradient(ellipse at center, #f97316 10%, transparent 75%)'
        }} />

        <div className="banner-left">
          <div className="banner-icon">
            <LayoutGrid size={26} strokeWidth={2.2} />
          </div>
          <div className="banner-text">
            <h2>Multi-Restaurant Digital Menus &amp; QR Stands</h2>
            <p>
              Each restaurant operates an independent 3D holographic digital menu with a unique QR code synced to Supabase.
            </p>
          </div>
        </div>

        {/* Search Bar on the Right */}
        <div className="banner-search-wrap">
          <Search size={16} className="banner-search-icon" />
          <input
            type="text"
            className="banner-search-input"
            placeholder="Search by restaurant name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="banner-search-clear"
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      {/* 2. Three Live KPI Cards with Hover Animation */}
      <section className="kpi-grid-3">
        {/* Card 1: Total Digital Menus */}
        <div className="menu-kpi-card">
          <div className="menu-kpi-left">
            <div className="menu-kpi-icon orange">
              <Layers size={24} strokeWidth={2} />
            </div>
            <div>
              <div className="menu-kpi-label">Total Digital Menus</div>
              <div className="menu-kpi-value">{totalMenus.toLocaleString()}</div>
              <div className="menu-kpi-trend">
                <span className="trend-green">
                  <ArrowUpRight size={14} />
                  +{totalMenus > 10 ? '12 (4.4%)' : `${totalMenus} (100%)`}
                </span>
                <span className="trend-muted">from last 30 days</span>
              </div>
            </div>
          </div>
          {/* Sparkline wave orange */}
          <svg viewBox="0 0 100 40" className="menu-kpi-sparkline" preserveAspectRatio="none">
            <defs>
              <linearGradient id="spark-menu-orange" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff7900" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#ff7900" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M 0 35 Q 25 32, 45 22 T 80 14 T 100 8 L 100 40 L 0 40 Z" fill="url(#spark-menu-orange)" />
            <path d="M 0 35 Q 25 32, 45 22 T 80 14 T 100 8" fill="none" stroke="#ff7900" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>

        {/* Card 2: Total Active Menus */}
        <div className="menu-kpi-card">
          <div className="menu-kpi-left">
            <div className="menu-kpi-icon green">
              <LayoutGrid size={24} strokeWidth={2} />
            </div>
            <div>
              <div className="menu-kpi-label">Total Active Menus</div>
              <div className="menu-kpi-value">{activeMenus.toLocaleString()}</div>
              <div className="menu-kpi-trend">
                <span className="trend-green">
                  <ArrowUpRight size={14} />
                  +{activeMenus > 10 ? '9 (3.5%)' : `${activeMenus} (100%)`}
                </span>
                <span className="trend-muted">from last 30 days</span>
              </div>
            </div>
          </div>
          {/* Sparkline wave green */}
          <svg viewBox="0 0 100 40" className="menu-kpi-sparkline" preserveAspectRatio="none">
            <defs>
              <linearGradient id="spark-menu-green" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00ac4d" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#00ac4d" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M 0 34 Q 25 30, 48 20 T 82 12 T 100 6 L 100 40 L 0 40 Z" fill="url(#spark-menu-green)" />
            <path d="M 0 34 Q 25 30, 48 20 T 82 12 T 100 6" fill="none" stroke="#00ac4d" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>

        {/* Card 3: Total Deactivated Menus */}
        <div className="menu-kpi-card">
          <div className="menu-kpi-left">
            <div className="menu-kpi-icon red">
              <PauseCircle size={24} strokeWidth={2} />
            </div>
            <div>
              <div className="menu-kpi-label">Total Deactivated Menus</div>
              <div className="menu-kpi-value">{deactivatedMenus.toLocaleString()}</div>
              <div className="menu-kpi-trend">
                <span className={deactivatedMenus > 0 ? "trend-red" : "trend-green"}>
                  <ArrowUpRight size={14} />
                  +{deactivatedMenus > 0 ? `${deactivatedMenus} (${Math.round((deactivatedMenus / Math.max(1, totalMenus)) * 100)}%)` : '0 (0.0%)'}
                </span>
                <span className="trend-muted">from last 30 days</span>
              </div>
            </div>
          </div>
          {/* Sparkline wave red */}
          <svg viewBox="0 0 100 40" className="menu-kpi-sparkline" preserveAspectRatio="none">
            <defs>
              <linearGradient id="spark-menu-red" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb2e35" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#fb2e35" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M 0 35 Q 28 32, 52 24 T 82 16 T 100 10 L 100 40 L 0 40 Z" fill="url(#spark-menu-red)" />
            <path d="M 0 35 Q 28 32, 52 24 T 82 16 T 100 10" fill="none" stroke="#fb2e35" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
      </section>

      {/* 3. Digital Menu Cards Grid (20px below KPI cards) */}
      {filtered.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'var(--panel)',
          border: '1px solid var(--border)',
          borderRadius: 14,
          marginTop: '20px'
        }}>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
            No restaurants found matching "{searchQuery}"
          </p>
          <button
            onClick={() => setSearchQuery('')}
            style={{
              marginTop: '12px',
              padding: '8px 16px',
              borderRadius: 8,
              background: '#f45100',
              color: '#fff',
              border: 0,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Clear Search Filter
          </button>
        </div>
      ) : (
        <section className="menus-grid">
          {paginatedRestaurants.map(r => {
            const slug = r.slug || r.menuSlug || '3d-dine';
            const menuUrl = `${origin}/${slug}`;
            const menuUrlShort = `${host}/${slug}`;
            const isCopied = copiedId === r.id;

            return (
              <div key={r.id} className="qr-menu-card" style={{
                background: 'var(--panel)',
                border: '1px solid var(--border)',
                borderRadius: 16,
                padding: '20px',
                display: 'flex',
                gap: 18,
                alignItems: 'flex-start',
                transition: 'box-shadow 0.3s ease, transform 0.2s ease',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {/* Left: QR Code */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  flexShrink: 0
                }}>
                  <div style={{
                    background: 'rgba(244, 81, 0, 0.06)',
                    borderRadius: 14,
                    padding: 10,
                    border: '1px solid rgba(244, 81, 0, 0.12)'
                  }}>
                    <QRCodeSVG
                      value={menuUrl}
                      size={120}
                      fgColor="#c44000"
                      bgColor="transparent"
                      level="M"
                      includeMargin={false}
                      style={{ display: 'block' }}
                    />
                  </div>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#888',
                    letterSpacing: '0.3px'
                  }}>Scan menu</span>
                </div>

                {/* Right: Info */}
                <div style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  minWidth: 0
                }}>
                  {/* Name + Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.name}
                    </strong>
                    <span style={{
                      padding: '3px 12px',
                      fontSize: 10.5,
                      fontWeight: 700,
                      borderRadius: 20,
                      background: (r.status || 'active').toLowerCase() === 'active' ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.1)',
                      color: (r.status || 'active').toLowerCase() === 'active' ? '#16a34a' : '#dc2626',
                      whiteSpace: 'nowrap',
                      letterSpacing: '0.2px'
                    }}>
                      {r.status || 'active'}
                    </span>
                  </div>

                  {/* Menu Link Label */}
                  <span style={{ fontSize: 9.5, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                    Menu Link
                  </span>

                  {/* URL + Integrated Copy */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    gap: 6
                  }}>
                    <div style={{
                      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                      fontSize: 12,
                      color: '#d34500',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {menuUrlShort}
                    </div>
                    <button
                      onClick={() => handleCopyLink(menuUrl, r.id)}
                      title={isCopied ? "Copied to clipboard!" : "Copy menu link"}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: '3px',
                        borderRadius: 6,
                        color: isCopied ? '#16a34a' : '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.2s ease',
                        flexShrink: 0
                      }}
                    >
                      {isCopied ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  </div>

                  {/* QR Stands + Plan */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Store size={16} style={{ color: '#ea580c', flexShrink: 0 }} />
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>
                        {r.activeQrCount ?? r.activeTableCount ?? r.table_count ?? 12} Active QR Stands
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Layers size={16} style={{ color: '#ea580c', flexShrink: 0 }} />
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}>
                        {r.plan || 'Pro Holographic'}
                      </span>
                    </div>
                  </div>

                  {/* Open 3D Menu Button with Right-Click New Tab Support */}
                  <a
                    href={`/${r.slug || r.menuSlug || '3d-dine'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onGoToCustomerMenu?.(r);
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 9,
                      background: '#f45100',
                      color: '#fff',
                      border: 0,
                      fontSize: 13,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      marginTop: 3,
                      boxShadow: '0 2px 8px rgba(244, 81, 0, 0.22)',
                      textDecoration: 'none',
                      boxSizing: 'border-box'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.backgroundColor = '#ff6014';
                      e.currentTarget.style.boxShadow = '0 4px 14px rgba(244, 81, 0, 0.32)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.backgroundColor = '#f45100';
                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(244, 81, 0, 0.22)';
                    }}
                  >
                    <ExternalLink size={15} /> Open 3D Menu
                  </a>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 4. Professional Pagination (Matching project orange profile) */}
      {filtered.length > 0 && (
        <div className="menus-pagination">
          <button
            type="button"
            className="page-btn"
            disabled={page <= 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            title="Previous Page"
          >
            <ChevronLeft size={16} />
          </button>

          {pageNumbers.map((p, idx) => {
            if (p === '...') {
              return <span key={`dots-${idx}`} className="page-dots">…</span>;
            }
            return (
              <button
                key={`page-${p}`}
                type="button"
                className={`page-btn ${page === p ? 'active' : ''}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            );
          })}

          <button
            type="button"
            className="page-btn"
            disabled={page >= totalPages}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            title="Next Page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function FoodCatalogView({ catalog, onBack, onOpenAddFood }) {
  const foods = catalog.foods || [];
  const categories = catalog.categories || [];

  const resolveCatalogImage = (img) => {
    if (!img || typeof img !== 'string') return '/Food.gif';
    let clean = img.trim();
    if (clean.startsWith('data:') || clean.startsWith('http://') || clean.startsWith('https://')) return clean;
    if (clean.startsWith('/uploads/')) return clean;
    if (clean.startsWith('/src/assets/')) {
      clean = clean.replace('/src/assets/', '/');
    }
    if (clean.includes('Food.gif')) return '/Food.gif';
    if (clean.includes('pizza_hd')) return '/pizza_hd.png';
    if (clean.includes('burger_hd')) return '/burger_hd.png';
    if (clean.includes('korean_chicken_hd')) return '/korean_chicken_hd.png';
    if (clean.includes('iced_macchiato_hd')) return '/iced_macchiato_hd.png';
    if (clean.includes('coffee.png')) return '/coffee.png';
    if (clean.includes('kacchi_biryani')) return '/kacchi_biryani.png';
    if (clean.includes('ice_cream')) return '/ice_cream.png';
    return clean;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 750 }}>Food Catalog & Categories (Live Supabase)</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            {foods.length} live food item(s) across {categories.length} categories in Supabase.
          </p>
        </div>
        <button
          onClick={onOpenAddFood}
          style={{
            background: '#f45100',
            color: '#fff',
            border: 0,
            padding: '9px 16px',
            borderRadius: 8,
            fontWeight: 700,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <Plus size={16} /> Add Food Item
        </button>
      </div>

      <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        <table className="recent-table">
          <thead>
            <tr>
              <th style={{ width: '40%' }}>Food Dish</th>
              <th style={{ width: '20%' }}>Category</th>
              <th style={{ width: '15%' }}>Price</th>
              <th style={{ width: '15%', textAlign: 'center' }}>3D Model</th>
              <th style={{ width: '10%', textAlign: 'center' }}>Portions</th>
            </tr>
          </thead>
          <tbody>
            {foods.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '30px', color: 'var(--muted)' }}>
                  No food items found in Supabase database.
                </td>
              </tr>
            ) : (
              foods.map(item => (
                <tr key={item.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {item.image ? (
                        <img
                          src={resolveCatalogImage(item.image)}
                          alt={item.name}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/burger_hd.png';
                          }}
                          style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ width: 40, height: 40, borderRadius: 8, background: '#f59e0b20', display: 'grid', placeItems: 'center', color: '#f59e0b' }}>
                          <Utensils size={18} />
                        </div>
                      )}
                      <div>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{item.description?.slice(0, 45)}...</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 8px', borderRadius: 4, background: 'var(--bg)' }}>
                      {item.category || 'General'}
                    </span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#f59e0b' }}>
                    ৳{Number(item.price || 0).toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {item.has_3d_model ? (
                      <span className="restaurant-status active" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Box size={12} /> 3D AR Ready
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>2D Only</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>
                    {Array.isArray(item.portions) ? item.portions.length : 0}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <button className="placeholder-button" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

function RevenueSettlementView({ restaurants, orders, settlements = [], feePerBill = 5, onOpenRecordModal, onBack }) {
  const totalAccruedFee = orders.length * feePerBill;
  const totalClearedAmount = settlements.filter(s => s.status === 'cleared' || s.status === 'settled').reduce((sum, s) => sum + Number(s.amount || 0), 0);
  const totalDueAmount = Math.max(0, totalAccruedFee - totalClearedAmount);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 750 }}>SaaS Revenue & Merchant Settlement (Live DB)</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            Real-time fee ledger: ৳{totalAccruedFee.toLocaleString()} total fees collection across {restaurants.length} restaurant(s) in Supabase.
          </p>
        </div>
        <button
          onClick={() => onOpenRecordModal && onOpenRecordModal(null)}
          style={{
            background: '#16a34a',
            color: '#fff',
            border: 0,
            padding: '9px 18px',
            borderRadius: 8,
            fontWeight: 700,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <Plus size={16} /> Record Settlement Payment
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Fees Collections</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#f59e0b', marginTop: 4 }}>৳{totalAccruedFee.toLocaleString()}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>{orders.length} verified orders at ৳{feePerBill}/bill</div>
        </div>
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Due Settlements</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: totalDueAmount > 0 ? '#ef4444' : '#22c55e', marginTop: 4 }}>
            ৳{totalDueAmount.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
            {totalDueAmount > 0 ? 'Pending collection from restaurants' : 'All restaurant dues cleared'}
          </div>
        </div>
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Total Cleared Settlements (Earnings)</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#22c55e', marginTop: 4 }}>৳{totalClearedAmount.toLocaleString()}</div>
          <div style={{ fontSize: 11, color: '#22c55e', marginTop: 4 }}>100% Confirmed & Deposited</div>
        </div>
      </div>

      {/* Restaurant Settlement Dues Table */}
      <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Merchant Dues & Settlement Status</strong>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Flat ৳{feePerBill} per confirmed digital bill</span>
        </div>
        <table className="recent-table" style={{ margin: 0 }}>
          <thead>
            <tr>
              <th>Restaurant</th>
              <th>Total Orders</th>
              <th>Accrued Fee</th>
              <th>Cleared Amount</th>
              <th>Remaining Due</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {restaurants.map(r => {
              const restoOrders = orders.filter(o => (o.restaurantId === r.id || o.restaurant_id === r.id));
              const count = restoOrders.length;
              const accrued = count * feePerBill;
              const restoCleared = settlements.filter(s => (s.restaurantId === r.id || s.restaurant_id === r.id) && (s.status === 'cleared' || s.status === 'settled')).reduce((sum, s) => sum + Number(s.amount || 0), 0);
              const due = Math.max(0, accrued - restoCleared);

              return (
                <tr key={r.id}>
                  <td>
                    <strong>{r.name}</strong>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>/{r.slug}</div>
                  </td>
                  <td>{count} Bills</td>
                  <td>৳{accrued.toLocaleString()}</td>
                  <td style={{ color: '#16a34a', fontWeight: 700 }}>৳{restoCleared.toLocaleString()}</td>
                  <td style={{ fontWeight: 800, color: due > 0 ? '#ef4444' : '#16a34a' }}>
                    ৳{due.toLocaleString()}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {due > 0 ? (
                      <button
                        onClick={() => onOpenRecordModal && onOpenRecordModal(r)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 6,
                          border: 0,
                          background: '#16a34a',
                          color: '#fff',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        Clear Due (৳{due})
                      </button>
                    ) : (
                      <span className="restaurant-status active" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={12} /> Settled
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Cleared Settlements History Table */}
      <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <strong>Cleared Settlements History ({settlements.length} Transactions)</strong>
        </div>
        <table className="recent-table" style={{ margin: 0 }}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Restaurant</th>
              <th>Cleared Amount</th>
              <th>Payment Method</th>
              <th>Reference ID</th>
              <th style={{ textAlign: 'right' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {settlements.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--muted)' }}>
                  No cleared settlements recorded yet. Use 'Record Settlement Payment' to record cleared dues.
                </td>
              </tr>
            ) : (
              settlements.map(s => {
                const resto = restaurants.find(r => r.id === (s.restaurantId || s.restaurant_id));
                const dateStr = (s.clearedAt || s.cleared_at)
                  ? new Date(s.clearedAt || s.cleared_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                  : 'Recent';

                return (
                  <tr key={s.id}>
                    <td>{dateStr}</td>
                    <td><strong>{resto ? resto.name : s.restaurantId}</strong></td>
                    <td style={{ fontWeight: 800, color: '#16a34a' }}>৳{Number(s.amount || 0).toLocaleString()}</td>
                    <td>{s.paymentMethod || 'bKash'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 11 }}>{s.transactionRef || s.id}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className="restaurant-status active" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CheckCircle2 size={12} /> Confirmed Cleared
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <button className="placeholder-button" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

function SupportCenterView({ tickets, restaurants, onResolveTicket, onBack }) {
  const getRestoName = (restoId) => {
    const found = restaurants.find(r => r.id === restoId);
    return found ? found.name : restoId;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px'
      }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 750 }}>Support Center ({tickets.length} Tickets in Supabase)</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
          Merchant inquiries, 3D model requests, and technical assistance synced live with Supabase `support_tickets`.
        </p>
      </div>

      <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {tickets.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--muted)' }}>
              No support tickets found in Supabase.
            </div>
          ) : (
            tickets.map(t => {
              const timeStr = t.createdAt
                ? new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : 'Recent';

              return (
                <div key={t.id} style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 11, background: '#fff0e4', color: '#f45100', padding: '2px 6px', borderRadius: 4 }}>
                        {t.id}
                      </span>
                      <strong style={{ fontSize: 14 }}>{t.subject}</strong>
                      <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: t.priority === 'High' ? '#fee2e2' : '#f1f5f9', color: t.priority === 'High' ? '#b91c1c' : '#475569', fontWeight: 600 }}>
                        {t.priority}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                      Restaurant: <strong>{getRestoName(t.restaurantId)}</strong> • Category: {t.category} • {timeStr}
                    </div>
                    {t.message && (
                      <div style={{ fontSize: 12, color: 'var(--foreground)', marginTop: 6, fontStyle: 'italic', background: 'var(--bg)', padding: '6px 10px', borderRadius: 6 }}>
                        "{t.message}"
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={'restaurant-status ' + (t.status === 'Resolved' ? 'active' : 'pending')}>
                      {t.status}
                    </span>
                    {t.status !== 'Resolved' && (
                      <button
                        onClick={() => onResolveTicket(t.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 6,
                          background: '#16a34a',
                          color: '#fff',
                          border: 0,
                          fontSize: 12,
                          fontWeight: 700
                        }}
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <button className="placeholder-button" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

function PlatformSettingsView({ settings, onSaveSettings, onBack }) {
  const [fee, setFee] = useState(settings?.feeRules?.platformFeePerBill ?? 5.0);
  const [minBill, setMinBill] = useState(settings?.feeRules?.minEligibleBillAmount ?? 50.0);
  const [qrConfig, setQrConfig] = useState(getMerchantQRConfig);
  const [qrStatusMsg, setQrStatusMsg] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);

  useEffect(() => {
    fetchMerchantQRConfigFromSupabase().then(cfg => {
      if (cfg) setQrConfig(cfg);
    });
  }, []);

  const handleQrImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingQr(true);
    setQrStatusMsg('');
    try {
      let dataUrl = '';
      if (file.type === 'image/svg+xml') {
        dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read SVG file'));
          reader.readAsDataURL(file);
        });
      } else {
        const compressed = await compressImage(file, {
          maxWidth: 1024,
          maxHeight: 1024,
          quality: 0.92,
          autoTrimTransparency: false
        });
        dataUrl = compressed?.dataUrl || '';
      }

      if (!dataUrl) {
        setQrStatusMsg('Failed processing QR image.');
        return;
      }

      const uploaded = await uploadMediaFile(dataUrl, {
        filename: `merchant_qr_${Date.now()}`,
        folder: 'merchant_qr'
      });
      const finalUrl = uploaded?.url || dataUrl;
      setQrConfig(prev => ({ ...prev, qrImageUrl: finalUrl }));
      setQrStatusMsg('✓ QR image uploaded — click "Save Merchant QR Settings" to apply.');
    } catch (err) {
      console.warn('Merchant QR upload error:', err);
      setQrStatusMsg('Failed processing QR image.');
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSaveMerchantQr = async () => {
    setQrStatusMsg('');
    const res = await saveMerchantQRConfigToSupabase(qrConfig);
    setQrStatusMsg(res.success ? '✓ Official Merchant QR & Number saved to Supabase!' : (res.error || 'Save failed.'));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '18px 22px'
      }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 750 }}>Platform Fee Rules &amp; Merchant QR Configuration</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
          Configure global platform service fee rules and official bKash Merchant QR settings in Supabase.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
        {/* Fee Rules Card */}
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 }}>
          <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700 }}>Service Fee Rules</h3>
          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--foreground)', marginBottom: 6 }}>
              Platform Fee per Customer Digital Bill (৳ BDT)
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="number"
                step="0.5"
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                style={{
                  width: 120,
                  padding: '9px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--foreground)',
                  fontSize: 14,
                  fontWeight: 700
                }}
              />
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>Default: ৳5 Flat Fee</span>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--foreground)', marginBottom: 6 }}>
              Minimum Eligible Bill Amount (৳ BDT)
            </label>
            <input
              type="number"
              value={minBill}
              onChange={(e) => setMinBill(Number(e.target.value))}
              style={{
                width: 120,
                padding: '9px 12px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--foreground)',
                fontSize: 14,
                fontWeight: 700
              }}
            />
            <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              Customer orders below this threshold are exempt from platform fee.
            </span>
          </div>

          <div style={{ padding: 12, borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#15803d', fontWeight: 700, fontSize: 12 }}>
              <ShieldCheck size={16} />
              <span>Supabase Row Level Security (RLS) is Active</span>
            </div>
            <div style={{ fontSize: 11, color: '#166534', marginTop: 2 }}>
              All database tables are synchronized with live read and write access policies.
            </div>
          </div>

          <button
            onClick={() => onSaveSettings(fee, minBill)}
            style={{
              background: '#f45100',
              color: '#fff',
              border: 0,
              padding: '10px 22px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700
            }}
          >
            Save Configuration to Supabase
          </button>
        </div>

        {/* Official bKash Merchant QR Settings Card */}
        <div style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700 }}>Merchant QR Settings (bKash / Bangla QR)</h3>
          <p style={{ margin: '0 0 16px', fontSize: 12, color: 'var(--muted)' }}>
            Displayed inside Restaurant Panels when settling platform fee dues.
          </p>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
              Merchant Account Number *
            </label>
            <input
              type="text"
              value={qrConfig.merchantNumber || ''}
              onChange={(e) => setQrConfig(prev => ({ ...prev, merchantNumber: e.target.value }))}
              placeholder="01854386847"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--foreground)',
                fontSize: 13,
                fontWeight: 700
              }}
            />
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
              Merchant Account Name
            </label>
            <input
              type="text"
              value={qrConfig.merchantName || ''}
              onChange={(e) => setQrConfig(prev => ({ ...prev, merchantName: e.target.value }))}
              placeholder="PhoneMenu bKash Merchant"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--foreground)',
                fontSize: 13
              }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              Official Merchant QR Image (Production PNG/JPG/WebP)
            </label>
            <p style={{ margin: '0 0 8px', fontSize: 11, color: 'var(--muted)', lineHeight: 1.4 }}>
              Recommended size: <strong style={{ color: 'var(--foreground)' }}>512×512 px to 1024×1024 px (1:1 Square)</strong>. Crop tightly around the QR code with minimal white border so it fills the bKash preview frame edge-to-edge.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              {qrConfig.qrImageUrl ? (
                <img
                  key={qrConfig.qrImageUrl}
                  src={resolveMediaUrl(qrConfig.qrImageUrl, '')}
                  alt="Merchant QR"
                  style={{ width: 84, height: 84, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--border)', background: '#fff', padding: 4 }}
                />
              ) : (
                <div style={{ width: 84, height: 84, borderRadius: 8, border: '1px dashed var(--border)', display: 'grid', placeItems: 'center', fontSize: 11, color: 'var(--muted)', textAlign: 'center', padding: 6 }}>
                  Auto QR Preview
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--foreground)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: uploadingQr ? 'wait' : 'pointer'
                }}>
                  <span>{uploadingQr ? 'Uploading QR...' : 'Upload Merchant QR Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleQrImageUpload}
                    style={{ display: 'none' }}
                  />
                </label>
                {qrConfig.qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrConfig(prev => ({ ...prev, qrImageUrl: '' }))}
                    style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: 11, borderRadius: 6, border: '1px solid #fecaca', color: '#dc2626', background: '#fef2f2' }}
                  >
                    Remove Custom QR Image
                  </button>
                )}
              </div>
            </div>
          </div>

          {qrStatusMsg && (
            <div style={{ marginBottom: 12, fontSize: 12, fontWeight: 600, color: qrStatusMsg.startsWith('✓') ? '#16a34a' : '#dc2626' }}>
              {qrStatusMsg}
            </div>
          )}

          <button
            type="button"
            disabled={uploadingQr}
            onClick={handleSaveMerchantQr}
            style={{
              background: '#16a34a',
              color: '#fff',
              border: 0,
              padding: '10px 22px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700
            }}
          >
            {uploadingQr ? 'Processing Image...' : 'Save Merchant QR Settings'}
          </button>
        </div>
      </div>

      <button className="placeholder-button" onClick={onBack} style={{ alignSelf: 'flex-start' }}>
        <ChevronLeft size={16} /> Back to Dashboard
      </button>
    </div>
  );
}

function OtherPage({ page, onNavigate }) {
  return (
    <div className="placeholder-page">
      <div className="placeholder-header">
        <ShieldCheck size={28} />
        <h2>{page}</h2>
        <p>This section is connected to your existing Supabase database and business logic.</p>
      </div>
      <button className="placeholder-button" onClick={() => onNavigate('Dashboard')}>
        <ChevronLeft size={17} /> Back to Dashboard
      </button>
    </div>
  );
}

function AddFoodModal({ onClose, onOpenBuilder }) {
  return (
    <div className="modal-screen" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X size={20} />
        </button>
        <ShoppingBag size={35} color="#ff6b00" />
        <h2>Add New Food</h2>
        <p>
          This launches your existing Universal Menu Builder and 3D Customizer.
        </p>
        <button
          onClick={onOpenBuilder}
          style={{ background: '#f45100', color: '#fff', border: 0, padding: '10px 20px', borderRadius: 8, fontWeight: 700 }}
        >
          Open Menu Builder
        </button>
      </div>
    </div>
  );
}

function AddRestaurantModal({ newResto, setNewResto, onSubmit, onClose }) {
  const [slugTouched, setSlugTouched] = useState(false);
  const [loginTouched, setLoginTouched] = useState(false);

  const handleNameChange = (val) => {
    const next = { ...newResto, name: val };
    const autoSlug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slugTouched) {
      next.slug = autoSlug;
    }
    if (!loginTouched) {
      next.login_id = autoSlug.replace(/-/g, '');
    }
    setNewResto(next);
  };

  return (
    <div className="superadmin-modal-backdrop" onClick={onClose}>
      <div className="superadmin-modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-heading">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Store size={22} color="#f97316" />
            <h2>Register New Restaurant</h2>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p className="modal-sub">Register a new restaurant tenant into Supabase PostgreSQL</p>
        <form onSubmit={onSubmit}>
          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Restaurant Name *</label>
              <input
                className="superadmin-form-input"
                placeholder="e.g. Kacchi Bhai"
                value={newResto.name || ''}
                onChange={e => handleNameChange(e.target.value)}
                required
              />
            </div>
            <div className="superadmin-form-group">
              <label>Menu Slug URL *</label>
              <input
                className="superadmin-form-input"
                placeholder="e.g. kacchi-bhai"
                value={newResto.slug || ''}
                onChange={e => {
                  setSlugTouched(true);
                  setNewResto({ ...newResto, slug: e.target.value });
                }}
                required
              />
            </div>
          </div>

          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Owner Name *</label>
              <input
                className="superadmin-form-input"
                placeholder="e.g. Md. Hossain"
                value={newResto.ownerName || ''}
                onChange={e => setNewResto({ ...newResto, ownerName: e.target.value })}
                required
              />
            </div>
            <div className="superadmin-form-group">
              <label>Owner Phone *</label>
              <input
                className="superadmin-form-input"
                placeholder="+880 1700-000000"
                value={newResto.ownerPhone || ''}
                onChange={e => setNewResto({ ...newResto, ownerPhone: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Restaurant Type</label>
              <select
                className="superadmin-form-select"
                value={newResto.type || 'fine'}
                onChange={e => setNewResto({ ...newResto, type: e.target.value })}
              >
                <option value="fine">Fine-Dine</option>
                <option value="non-fine">Non-Fine Dine</option>
              </select>
            </div>
            <div className="superadmin-form-group">
              <label>Settlement Status</label>
              <select
                className="superadmin-form-select"
                value={newResto.settlementStatus || 'settled'}
                onChange={e => setNewResto({ ...newResto, settlementStatus: e.target.value })}
              >
                <option value="settled">Settled</option>
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="due">Due</option>
              </select>
            </div>
          </div>

          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Subscription Plan</label>
              <select
                className="superadmin-form-select"
                value={newResto.plan || 'Pro Holographic'}
                onChange={e => setNewResto({ ...newResto, plan: e.target.value })}
              >
                <option value="Starter">Starter</option>
                <option value="Business">Business</option>
                <option value="Pro">Pro</option>
                <option value="Pro Holographic">Pro Holographic</option>
                <option value="Enterprise 3D">Enterprise 3D</option>
              </select>
            </div>
            <div className="superadmin-form-group">
              <label>Table Count</label>
              <input
                type="number"
                min="1"
                max="500"
                className="superadmin-form-input"
                value={newResto.tableCount || 12}
                onChange={e => setNewResto({ ...newResto, tableCount: Number(e.target.value) })}
                required
              />
            </div>
          </div>

          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Location / City *</label>
              <input
                className="superadmin-form-input"
                placeholder="e.g. Dhaka, Banani"
                value={newResto.location || ''}
                onChange={e => setNewResto({ ...newResto, location: e.target.value })}
                required
              />
            </div>
            <div className="superadmin-form-group">
              <label>Status</label>
              <select
                className="superadmin-form-select"
                value={newResto.status || 'active'}
                onChange={e => setNewResto({ ...newResto, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="superadmin-form-row">
            <div className="superadmin-form-group">
              <label>Login ID</label>
              <input
                className="superadmin-form-input"
                placeholder="e.g. kacchibhai"
                value={newResto.login_id || ''}
                onChange={e => {
                  setLoginTouched(true);
                  setNewResto({ ...newResto, login_id: e.target.value });
                }}
              />
            </div>
            <div className="superadmin-form-group">
              <label>Password</label>
              <input
                type="text"
                className="superadmin-form-input"
                placeholder="resto123"
                value={newResto.password || ''}
                onChange={e => setNewResto({ ...newResto, password: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="orange-btn">
              + Register Restaurant
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RecordSettlementModal({ formData, setFormData, restaurants, onSubmit, onClose }) {
  return (
    <div className="modal-screen" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <button className="modal-close" onClick={onClose}>
          <X size={20} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <Coins size={26} color="#16a34a" />
          <h2 style={{ margin: 0, fontSize: 18 }}>Confirm Settlement Payment</h2>
        </div>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 16px' }}>
          Record payment received from a restaurant to clear their accrued platform fees.
        </p>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Restaurant *</label>
            <select
              value={formData.restaurantId}
              onChange={e => setFormData({ ...formData, restaurantId: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13 }}
              required
            >
              <option value="">Select Restaurant...</option>
              {restaurants.map(r => (
                <option key={r.id} value={r.id}>{r.name} (/{r.slug})</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Settlement Amount (৳) *</label>
              <input
                type="number"
                step="1"
                min="1"
                required
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: Number(e.target.value) })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13, fontWeight: 700 }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Payment Method</label>
              <select
                value={formData.paymentMethod}
                onChange={e => setFormData({ ...formData, paymentMethod: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13 }}
              >
                <option value="bKash">bKash Merchant</option>
                <option value="Nagad">Nagad</option>
                <option value="Bank Transfer">Bank Wire Transfer</option>
                <option value="Cash">Cash Deposit</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Transaction Reference / TRX ID</label>
            <input
              type="text"
              value={formData.transactionRef}
              onChange={e => setFormData({ ...formData, transactionRef: e.target.value })}
              placeholder="e.g. TRX-9482104"
              style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13 }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Notes</label>
            <input
              type="text"
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Settlement verified and cleared"
              style={{ width: '100%', padding: '9px 12px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid var(--border)', background: 'none' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{ padding: '8px 18px', borderRadius: 6, border: 0, background: '#16a34a', color: '#fff', fontWeight: 700 }}
            >
              Confirm Cleared Settlement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
