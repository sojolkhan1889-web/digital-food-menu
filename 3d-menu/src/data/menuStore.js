// Menu Data Store with Local Storage persistence & Supabase Sync capabilities
import { initialFoods, initialCategories } from './initialFoods';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/supabaseClient';
import { initialCategoryTranslations } from '../utils/translations';
import { uploadMediaFile } from '../lib/mediaStorageService';

const FOODS_KEY = 'dgm_restaurant_foods';
const FOODS_VERSION_KEY = 'dgm_foods_cache_version';
const CURRENT_FOODS_VERSION = 'v5_optimized_fast_cloud';
const SETTLEMENT_KEY = 'dgm_due_settlement_balance';
const SETTLEMENT_PAID_KEY = 'dgm_restaurant_due_settled';
const CATEGORIES_KEY = 'dgm_restaurant_categories';
const ORDERS_KEY = 'dgm_restaurant_orders';
const PAYMENTS_KEY = 'dgm_restaurant_payments';
const AUTH_KEY = 'dgm_restaurant_auth';
const THEME_KEY = 'dgm_restaurant_theme';

export const initialOrders = [
  {
    id: 'ord_1',
    orderNumber: '#ORD-8423',
    tableNumber: 'Table 04',
    customerName: 'Customer #4',
    diningMode: 'dine-in',
    items: [
      { title: 'Double Flame Cheeseburger', portion: 'Royale Triple Stack', quantity: 1, price: 19.49 },
      { title: 'Iced Caramel Macchiato', portion: 'Grande Jar', quantity: 1, price: 8.00 }
    ],
    totalAmount: 27.49,
    subtotal: 24.20,
    vat: 1.29,
    serviceFee: 2.00,
    paymentMethod: 'bKash',
    paymentStatus: 'paid',
    orderStatus: 'pending',
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    displayTime: '12 mins ago'
  },
  {
    id: 'ord_2',
    orderNumber: '#ORD-8422',
    tableNumber: 'Table 02',
    customerName: 'Customer #2',
    diningMode: 'dine-in',
    items: [
      { title: 'Artisan Wood-Fired Pizza', portion: '14" Family Stonebake', quantity: 1, price: 24.00 }
    ],
    totalAmount: 26.20,
    subtotal: 24.00,
    vat: 1.20,
    serviceFee: 1.00,
    paymentMethod: 'Credit Card',
    paymentStatus: 'paid',
    orderStatus: 'preparing',
    createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    displayTime: '35 mins ago'
  },
  {
    id: 'ord_3',
    orderNumber: '#ORD-8421',
    tableNumber: 'Table 07',
    customerName: 'Customer #7',
    diningMode: 'dine-in',
    items: [
      { title: 'Korean Gochujang Crisp Chicken', portion: '10 Pcs Party Box', quantity: 1, price: 22.50 },
      { title: 'Royal Pistachio Kunafa', portion: 'Family Platter', quantity: 1, price: 18.00 }
    ],
    totalAmount: 43.50,
    subtotal: 40.50,
    vat: 2.00,
    serviceFee: 1.00,
    paymentMethod: 'Nagad',
    paymentStatus: 'paid',
    orderStatus: 'completed',
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    displayTime: '1.5 hrs ago'
  },
  {
    id: 'ord_4',
    orderNumber: '#ORD-8419',
    tableNumber: 'Table 01',
    customerName: 'Customer #1',
    diningMode: 'takeaway',
    items: [
      { title: 'Double Flame Cheeseburger', portion: 'Regular Double Stack', quantity: 1, price: 15.99 }
    ],
    totalAmount: 17.79,
    subtotal: 15.99,
    vat: 0.80,
    serviceFee: 1.00,
    paymentMethod: 'Cash',
    paymentStatus: 'unpaid',
    orderStatus: 'cancelled',
    createdAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    displayTime: '4 hrs ago'
  }
];

export const initialPayments = [
  {
    id: 'pay_1',
    transactionId: 'TXN-98421-BK',
    orderNumber: '#ORD-8423',
    amount: 27.49,
    paymentMethod: 'bKash',
    status: 'completed',
    customer: 'Customer #4 (Table 04)',
    date: 'Today, 01:12 PM'
  },
  {
    id: 'pay_2',
    transactionId: 'TXN-98420-CC',
    orderNumber: '#ORD-8422',
    amount: 26.20,
    paymentMethod: 'Credit Card (Visa)',
    status: 'completed',
    customer: 'Customer #2 (Table 02)',
    date: 'Today, 12:48 PM'
  },
  {
    id: 'pay_3',
    transactionId: 'TXN-98418-NG',
    orderNumber: '#ORD-8421',
    amount: 43.50,
    paymentMethod: 'Nagad',
    status: 'completed',
    customer: 'Customer #7 (Table 07)',
    date: 'Today, 11:30 AM'
  }
];

// --- Foods Management with Supabase Sync & High-Speed Cache ---
const IDB_NAME = 'DGM_Database';
const IDB_STORE = 'foods_cache';

const openIDB = () => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported'));
    }
    const request = window.indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveFoodsToIndexedDB = async (foods) => {
  try {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    foods.forEach(food => {
      store.put({ ...food, id: String(food.id) });
    });
  } catch (e) {
    // Ignore in unsupported environments
  }
};

export const loadFoodsFromIndexedDB = async () => {
  try {
    const db = await openIDB();
    return new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = req.result;
        if (Array.isArray(items) && items.length > 0) {
          const cleaned = items.filter(f => String(f.title || '').trim().toLowerCase() !== 'kacchi');
          resolve(cleaned.map(mapFoodItem));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    return null;
  }
};

export const resolveFoodImage = (image, fallback) => {
  if (!image) return fallback?.image || '/Food.gif';
  const clean = String(image).trim();
  // Valid Base64 Data URL, Blob, or external HTTP/HTTPS URL
  if (clean.startsWith('data:image/') || clean.startsWith('blob:') || clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  // All static paths including /uploads/, /assets/, /models/
  if (clean.startsWith('/uploads/') || clean.startsWith('/assets/') || clean.startsWith('/models/')) {
    return clean;
  }
  if (clean.startsWith('/src/assets/')) {
    return clean.replace('/src/assets/', '/');
  }
  return clean;
};

const mapFoodItem = (item) => {
  const fallback = initialFoods.find(f => String(f.id) === String(item.id) || f.title === item.title);
  return {
    ...item,
    id: String(item.id),
    title: item.title,
    price: Number(item.price || 0),
    oldPrice: item.oldPrice ? Number(item.oldPrice) : undefined,
    category: item.category || (fallback ? fallback.category : 'Main Course'),
    subcategory: item.subcategory || (fallback ? fallback.subcategory : undefined),
    image: resolveFoodImage(item.image, fallback),
    is_published: item.is_published !== false && item.status !== 'unpublished' && item.status !== 'draft',
    status: item.status || (item.is_published === false ? 'unpublished' : 'published'),
    ambientGlow: item.ambientGlow || (fallback ? fallback.ambientGlow : 'rgba(234, 88, 12, 0.45)'),
    themeColor: item.themeColor || (fallback ? fallback.themeColor : '#EA580C'),
    gradient: item.gradient || (fallback ? fallback.gradient : 'from-orange-500/25 via-red-500/15 to-transparent'),
    ingredients: Array.isArray(item.ingredients) ? item.ingredients : (fallback ? fallback.ingredients : ['Fresh Ingredients', 'Chef Selected Spices']),
    customizable: item.customizable || (fallback ? fallback.customizable : undefined)
  };
};

export const getStoredFoods = (restaurantId = null) => {
  try {
    const version = localStorage.getItem(FOODS_VERSION_KEY);
    const storageKey = restaurantId ? `${FOODS_KEY}_${restaurantId}` : FOODS_KEY;
    const data = localStorage.getItem(storageKey);
    if (data) {
      let parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // 1. Immediately eliminate any ghost 'Kacchi' item
        let cleaned = parsed.filter(item => {
          const t = String(item.title || '').trim().toLowerCase();
          return t !== 'kacchi' && String(item.id).toLowerCase() !== 'kacchi';
        });

        // 2. Check if KACCHI BIRYANI exists in cleaned (only for resto_001 default)
        const hasBiryani = cleaned.some(item => 
          String(item.title || '').trim().toUpperCase() === 'KACCHI BIRYANI'
        );

        if (cleaned.length > 0 && (!restaurantId || restaurantId === 'resto_001')) {
          if (version === CURRENT_FOODS_VERSION && hasBiryani && cleaned.length >= 8) {
            return cleaned.map(mapFoodItem);
          }
        } else if (cleaned.length > 0) {
          return cleaned.map(mapFoodItem);
        }

        // 4. If cache is outdated or missing items, merge missing items from initialFoods
        const cleanedIds = new Set(cleaned.map(i => String(i.id)));
        const missing = initialFoods.filter(i => !cleanedIds.has(String(i.id)));
        const merged = [...cleaned, ...missing];

        saveStoredFoods(merged, restaurantId);
        localStorage.setItem(FOODS_VERSION_KEY, CURRENT_FOODS_VERSION);
        return merged.map(mapFoodItem);
      }
    }
  } catch (e) {
    console.error('Error reading foods from storage:', e);
  }

  // Fallback to initialFoods (all 8 official dishes)
  saveStoredFoods(initialFoods, restaurantId);
  try {
    localStorage.setItem(FOODS_VERSION_KEY, CURRENT_FOODS_VERSION);
  } catch (e) {}
  return initialFoods.map(mapFoodItem);
};

export const saveStoredFoods = (foods, restaurantId = null) => {
  if (!Array.isArray(foods)) return;

  // Filter out any stale 'Kacchi'
  const filtered = foods.filter(item => {
    const t = String(item.title || '').trim().toLowerCase();
    return t !== 'kacchi' && String(item.id).toLowerCase() !== 'kacchi';
  });

  // Asynchronously cache to IndexedDB (supports unlimited storage for high-res images)
  saveFoodsToIndexedDB(filtered);

  // Safely save to localStorage
  try {
    const storageKey = restaurantId ? `${FOODS_KEY}_${restaurantId}` : FOODS_KEY;
    localStorage.setItem(storageKey, JSON.stringify(filtered));
    if (restaurantId && restaurantId === 'resto_001') {
      localStorage.setItem(FOODS_KEY, JSON.stringify(filtered));
    }
    localStorage.setItem(FOODS_VERSION_KEY, CURRENT_FOODS_VERSION);
  } catch (e) {
    console.warn('Quota safe save fallback triggered:', e);
    try {
      const safePayload = filtered.map(item => {
        if (item.image && typeof item.image === 'string' && item.image.startsWith('data:') && item.image.length > 250000) {
          const fallback = initialFoods.find(f => String(f.id) === String(item.id) || f.title === item.title);
          return {
            ...item,
            image: fallback ? fallback.image : item.image
          };
        }
        return item;
      });
      localStorage.setItem(FOODS_KEY, JSON.stringify(safePayload));
    } catch (e2) {}
  }
};

// --- Platform Due Settlement Management ---
export const getStoredSettlementDue = (todayFees = 0) => {
  try {
    const isSettled = localStorage.getItem(SETTLEMENT_PAID_KEY) === 'true';
    if (isSettled) return 0;
    const stored = localStorage.getItem(SETTLEMENT_KEY);
    if (stored !== null) {
      const num = Number(stored);
      if (!isNaN(num) && num >= todayFees) return num;
    }
  } catch (e) {}
  return todayFees;
};

export const saveStoredSettlementDue = (amount) => {
  try {
    localStorage.setItem(SETTLEMENT_KEY, String(amount));
    localStorage.setItem(SETTLEMENT_PAID_KEY, amount === 0 ? 'true' : 'false');
  } catch (e) {}
};

export const settlePlatformDues = () => {
  try {
    localStorage.setItem(SETTLEMENT_KEY, '0');
    localStorage.setItem(SETTLEMENT_PAID_KEY, 'true');
  } catch (e) {}
  return 0;
};

export const resetPlatformDues = (amount = 0) => {
  try {
    localStorage.setItem(SETTLEMENT_KEY, String(amount));
    localStorage.setItem(SETTLEMENT_PAID_KEY, 'false');
  } catch (e) {}
  return amount;
};

// --- Fetch and Record Settlements via Supabase for Restaurants ---
export const fetchRestaurantSettlementsFromSupabase = async (restaurantId = 'resto_001') => {
  try {
    const { data, error } = await supabase
      .from('settlements')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('cleared_at', { ascending: false });

    if (!error && data) {
      return data.map(s => ({
        id: s.id,
        restaurantId: s.restaurant_id,
        amount: Number(s.amount || 0),
        feePerBill: Number(s.fee_per_bill || 5.0),
        ordersCount: Number(s.orders_count || 0),
        paymentMethod: s.payment_method || 'bKash/Bank Transfer',
        transactionRef: s.transaction_ref || '',
        status: s.status || 'cleared',
        periodStart: s.period_start,
        periodEnd: s.period_end,
        notes: s.notes || '',
        clearedAt: s.cleared_at,
        createdAt: s.created_at
      }));
    }
  } catch (err) {
    console.warn('Supabase fetch restaurant settlements caught:', err);
  }
  return [];
};

export const recordRestaurantSettlementInSupabase = async (restaurantId, amount, notes = '') => {
  try {
    const payload = {
      id: `stl_${Date.now()}`,
      restaurant_id: restaurantId,
      amount: Number(amount || 0),
      fee_per_bill: 5.0,
      orders_count: Math.round(Number(amount || 0) / 5),
      payment_method: 'Digital Payment / Settle Due',
      transaction_ref: `TXN_${Date.now()}`,
      status: 'cleared',
      notes: notes || 'Settled from Restaurant Panel',
      cleared_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    };
    const { error } = await supabase.from('settlements').insert([payload]);
    if (error) console.warn('Supabase insert settlement error:', error);
    return payload;
  } catch (err) {
    console.warn('Supabase record restaurant settlement caught:', err);
    return null;
  }
};

export const parseDateTime = (input) => {
  if (!input) return null;
  if (input instanceof Date) return isNaN(input.getTime()) ? null : input;
  try {
    let d = new Date(input);
    if (!isNaN(d.getTime())) return d;
    if (typeof input === 'string') {
      const fixed = input.replace(' ', 'T').replace(/\+00$/, 'Z').replace(/\+00:00$/, 'Z');
      d = new Date(fixed);
      if (!isNaN(d.getTime())) return d;
    }
  } catch {}
  return null;
};

// --- Universal Date Comparison (Strict Local Calendar Day from 00:00:00 to 23:59:59) ---
export const isSameCalendarDay = (dateInput) => {
  const d = parseDateTime(dateInput);
  if (!d) return false;
  const now = new Date();
  // Exact local calendar day comparison (Venue/Browser local timezone: same year, month, date)
  return d.getFullYear() === now.getFullYear() &&
         d.getMonth() === now.getMonth() &&
         d.getDate() === now.getDate();
};

// --- Live Menu Scans Tracking (Real Cloud & Local Customer Engagement) ---
const SCANS_STORAGE_KEY = 'dgm_menu_scans_data';

export const recordMenuScan = async (restaurantId = 'resto_001', tableNumber = 'Table 04') => {
  const now = new Date().toISOString();
  // 1. Save locally for instant offline cache
  try {
    const key = `${SCANS_STORAGE_KEY}_${restaurantId}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    list.push(now);
    if (list.length > 500) list = list.slice(-500);
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}

  // 2. Direct Sync to Supabase menu_scans table so scans count across ALL devices & panels
  try {
    const userAgent = typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 120) : 'Web Client';
    await supabase.from('menu_scans').insert([{
      restaurant_id: restaurantId,
      table_number: tableNumber,
      device_info: userAgent,
      scanned_at: now
    }]);
  } catch (err) {
    console.warn('Could not sync scan to Supabase:', err);
  }
};

export const fetchLiveMenuScansFromSupabase = async (restaurantId = null) => {
  try {
    // 1. Exact total scans count using lightweight head request (~0 KB egress)
    let totalQuery = supabase.from('menu_scans').select('*', { count: 'exact', head: true });
    if (restaurantId) {
      totalQuery = totalQuery.eq('restaurant_id', restaurantId);
    }
    const totalRes = await safeQuery(totalQuery);
    const totalScans = (totalRes && typeof totalRes.count === 'number') ? totalRes.count : 0;

    // 2. Today's scans count strictly filtered by local midnight (~0 KB egress)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let todayQuery = supabase.from('menu_scans')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', today.toISOString());
    if (restaurantId) {
      todayQuery = todayQuery.eq('restaurant_id', restaurantId);
    }
    const todayRes = await safeQuery(todayQuery);
    const todayScans = (todayRes && typeof todayRes.count === 'number') ? todayRes.count : 0;

    // Cache latest counts strictly matching true database state
    try {
      localStorage.setItem(`dgm_live_scans_${restaurantId || 'all'}`, JSON.stringify({ totalScans, todayScans }));
    } catch {}

    return { totalScans, todayScans };
  } catch (e) {
    return getMenuScans(restaurantId || 'resto_001');
  }
};

export const getMenuScans = (restaurantId = 'resto_001', ordersCount = 0) => {
  try {
    const cached = localStorage.getItem(`dgm_live_scans_${restaurantId}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (typeof parsed.totalScans === 'number') {
        return parsed;
      }
    }
    const key = `${SCANS_STORAGE_KEY}_${restaurantId}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];

    const totalScans = list.length;
    const todayList = list.filter(ts => isSameCalendarDay(ts));

    return {
      totalScans,
      todayScans: todayList.length
    };
  } catch (e) {
    return { totalScans: 0, todayScans: 0 };
  }
};

// --- Real Restaurant Followers & Loyal Diners ---
const FOLLOWERS_STORAGE_KEY = 'dgm_followers_data';

export const VAPID_PUBLIC_KEY = 'BLeOyg044EnEgMYHv1QmYzYQw3EybOMt2aehrhmSKm0ATCSUceZHUDN4LifSVnZ_8hOwHelLzQJ3G3GjcPJ3x80';

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const isCustomerFollowingRestaurant = (restaurantId = 'resto_001') => {
  try {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(`dgm_following_${restaurantId}`) === 'true';
  } catch (e) {
    return false;
  }
};

export const isCustomerFollowingAnyRestaurant = () => {
  try {
    if (typeof window === 'undefined') return false;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('dgm_following_') && localStorage.getItem(k) === 'true') {
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
};

export const syncCustomerFollowStatusFromSupabase = async (restaurantId = 'resto_001') => {
  if (typeof window === 'undefined') return false;
  try {
    const customerId = localStorage.getItem('dgm_customer_device_id') || '';
    if (!customerId) {
      return isCustomerFollowingRestaurant(restaurantId);
    }

    const { data, error } = await supabase
      .from('restaurant_followers')
      .select('id')
      .eq('customer_id', customerId)
      .eq('restaurant_id', restaurantId)
      .limit(1);

    if (!error && Array.isArray(data)) {
      const dbFollowed = data.length > 0;
      if (dbFollowed) {
        localStorage.setItem(`dgm_following_${restaurantId}`, 'true');
      } else {
        localStorage.removeItem(`dgm_following_${restaurantId}`);
      }
      return dbFollowed;
    }
  } catch (err) {
    console.warn('Supabase follow status sync warning:', err);
  }
  return isCustomerFollowingRestaurant(restaurantId);
};

export const ensurePushSubscriptionSync = async (restaurantId = 'resto_001') => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return null;
  }
  if (Notification.permission !== 'granted') return null;

  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    }
    if (!reg.active) {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(res => setTimeout(res, 2500))
      ]);
      reg = (await navigator.serviceWorker.getRegistration()) || reg;
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });
    }

    if (sub) {
      const subJson = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
      let customerId = localStorage.getItem('dgm_customer_device_id') || '';
      if (!customerId) {
        customerId = `cust_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        localStorage.setItem('dgm_customer_device_id', customerId);
      }
      localStorage.setItem(`dgm_following_${restaurantId}`, 'true');

      const userAgent = typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 150) : '';

      // Check if existing follower row exists in Supabase
      const { data: existingRows } = await supabase
        .from('restaurant_followers')
        .select('id')
        .eq('customer_id', customerId)
        .eq('restaurant_id', restaurantId);

      if (existingRows && existingRows.length > 0) {
        await supabase
          .from('restaurant_followers')
          .update({
            subscription: subJson,
            notification_status: 'granted',
            device_info: userAgent
          })
          .eq('customer_id', customerId)
          .eq('restaurant_id', restaurantId);
      } else {
        await supabase.from('restaurant_followers').insert([{
          id: `flw_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          restaurant_id: restaurantId,
          customer_id: customerId,
          device_info: userAgent,
          notification_status: 'granted',
          subscription: subJson,
          followed_at: new Date().toISOString(),
          created_at: new Date().toISOString()
        }]);
      }
      return subJson;
    }
  } catch (e) {
    console.warn('ensurePushSubscriptionSync warning:', e);
  }
  return null;
};

export const recordRestaurantFollow = async (restaurantId = 'resto_001') => {
  const now = new Date().toISOString();
  let customerId = '';
  try {
    customerId = localStorage.getItem('dgm_customer_device_id') || '';
    if (!customerId) {
      customerId = `cust_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      localStorage.setItem('dgm_customer_device_id', customerId);
    }
  } catch (e) {
    console.warn('Customer device id init warning:', e);
    customerId = `cust_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  }

  // Request browser Notification permission & Web Push Subscription (For closed browser / locked screen push)
  let notifStatus = 'default';
  let pushSubscription = null;

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'default') {
        notifStatus = await Notification.requestPermission();
      } else {
        notifStatus = Notification.permission;
      }

      // If granted, obtain PushManager subscription for Android/FCM background notifications
      if (notifStatus === 'granted' && 'serviceWorker' in navigator && 'PushManager' in window) {
        try {
          let reg = await navigator.serviceWorker.getRegistration();
          if (!reg) {
            reg = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
          }
          if (!reg.active) {
            await Promise.race([
              navigator.serviceWorker.ready,
              new Promise(res => setTimeout(res, 2500))
            ]);
            reg = (await navigator.serviceWorker.getRegistration()) || reg;
          }

          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
          }
          if (sub) {
            pushSubscription = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
          }
        } catch (subErr) {
          console.warn('PushManager subscribe caught:', subErr);
        }
      }
    } catch (err) {
      console.warn('Notification permission caught:', err);
    }
  }

  // Sync to Supabase restaurant_followers table with push subscription & preferred language tag
  let customerLang = 'en';
  try {
    customerLang = localStorage.getItem(`dgm_customer_lang_${restaurantId}`) || localStorage.getItem('dgm_customer_lang') || 'en';
  } catch (_) {}
  const baseUa = typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 130) : '';
  const userAgent = `[lang:${customerLang}] ${baseUa}`.slice(0, 150);
  const { data: existingRows, error: queryError } = await supabase
    .from('restaurant_followers')
    .select('id')
    .eq('customer_id', customerId)
    .eq('restaurant_id', restaurantId);

  if (queryError) {
    throw queryError;
  }

  if (existingRows && existingRows.length > 0) {
    const { error: updateError } = await supabase
      .from('restaurant_followers')
      .update({
        device_info: userAgent,
        notification_status: notifStatus,
        subscription: pushSubscription,
        followed_at: now
      })
      .eq('customer_id', customerId)
      .eq('restaurant_id', restaurantId);

    if (updateError) {
      throw updateError;
    }
  } else {
    const { error: insertError } = await supabase.from('restaurant_followers').insert([{
      id: `flw_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      restaurant_id: restaurantId,
      customer_id: customerId,
      device_info: userAgent,
      notification_status: notifStatus,
      subscription: pushSubscription,
      followed_at: now,
      created_at: now
    }]);

    if (insertError) {
      throw insertError;
    }
  }

  // Persist local cache only after database save succeeds
  try {
    localStorage.setItem(`dgm_following_${restaurantId}`, 'true');
    const key = `${FOLLOWERS_STORAGE_KEY}_${restaurantId}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    if (!list.some(f => (typeof f === 'object' && f.customerId === customerId))) {
      list.push({ customerId, date: now, followed_at: now });
      localStorage.setItem(key, JSON.stringify(list));
    }
  } catch (e) {
    console.warn('Local follow save warning:', e);
  }

  return { customerId, notifStatus, pushSubscription };
};

export const fetchLiveFollowersFromSupabase = async (restaurantId = 'resto_001') => {
  try {
    const { data, error } = await supabase
      .from('restaurant_followers')
      .select('customer_id, followed_at, created_at')
      .eq('restaurant_id', restaurantId);

    if (!error && Array.isArray(data)) {
      const uniqueFollowerIds = new Set(data.map(f => f.customer_id || f.id));
      const todayFollowers = data.filter(f => isSameCalendarDay(f.followed_at || f.created_at)).length;
      return {
        totalFollowers: uniqueFollowerIds.size,
        todayFollowers,
        followersList: data
      };
    }
  } catch (err) {
    console.warn('Supabase fetch followers caught:', err);
  }
  return null;
};

export const getRestaurantFollowers = (restaurantId = 'resto_001', ordersList = []) => {
  try {
    const key = `${FOLLOWERS_STORAGE_KEY}_${restaurantId}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];

    const totalFollowers = list.length;
    const todayFollowers = list.filter(f => isSameCalendarDay(f.date || f.followed_at || f)).length;

    return {
      totalFollowers,
      todayFollowers
    };
  } catch (e) {
    return { totalFollowers: 0, todayFollowers: 0 };
  }
};

// --- Restaurant Follower Notifications System ---
export const broadcastRestaurantNotification = async (restaurantId = 'resto_001', notificationData = {}) => {
  const notifId = `ntf_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const now = new Date().toISOString();
  const sliderId = notificationData.sliderId || '';
  const foodId = notificationData.foodId || '';
  const campaignId = notificationData.campaignId || '';
  const notifToken = notificationData.notifToken || '';
  const tokenQuery = `${campaignId ? `&notif_cid=${encodeURIComponent(campaignId)}` : ''}${notifToken ? `&notif_token=${encodeURIComponent(notifToken)}` : ''}`;
  const targetUrl = notificationData.url || (sliderId ? `/?openSlide=${encodeURIComponent(sliderId)}${foodId ? `&foodId=${encodeURIComponent(foodId)}` : ''}${tokenQuery}` : '/');

  // Guard against massive base64 in database row to preserve database bandwidth
  let safeImage = notificationData.image || null;
  if (typeof safeImage === 'string' && (safeImage.startsWith('data:') || safeImage.length > 500)) {
    safeImage = '/burger_combo.jpg';
  }
  let safeIcon = notificationData.icon || '/monkey_bhai_logo.png';
  if (typeof safeIcon === 'string' && (safeIcon.startsWith('data:') || safeIcon.length > 500)) {
    safeIcon = '/monkey_bhai_logo.png';
  }

  const payload = {
    id: notifId,
    restaurant_id: restaurantId,
    slider_id: sliderId || null,
    title: notificationData.title || '🔥 New Special Offer!',
    body: notificationData.body || 'Check out our new special dish on the digital menu.',
    icon: safeIcon,
    image: safeImage,
    url: targetUrl,
    status: 'sent',
    recipients_count: Number(notificationData.recipientsCount || 0),
    created_at: now
  };

  // Realtime & push runtime metadata (not inserted into restaurant_notifications DB columns to avoid schema mismatches)
  const audienceTarget = notificationData.audienceTarget || 'native';
  const isGlobalCampaign = Boolean(notificationData.isGlobalCampaign || audienceTarget === 'all');
  const targetRestoIds = Array.from(new Set(
    (Array.isArray(notificationData.targetRestaurantIds) && notificationData.targetRestaurantIds.length > 0)
      ? notificationData.targetRestaurantIds.map(String)
      : [String(restaurantId)]
  ));

  const runtimePayload = {
    ...payload,
    food_id: foodId || '',
    campaignId: campaignId || '',
    notifToken: notifToken || '',
    trackingTokens: notificationData.trackingTokens || null,
    targetAudienceIds: notificationData.targetAudienceIds || null,
    audienceTarget,
    isGlobalCampaign,
    languageContent: notificationData.languageContent || null
  };

  // 1. Sync directly to Supabase restaurant_notifications table
  try {
    const { error } = await supabase.from('restaurant_notifications').insert([payload]);
    if (error) console.warn('Supabase broadcast notification error:', error);
  } catch (err) {
    console.warn('broadcastRestaurantNotification caught:', err);
  }

  // 2. Direct broadcast over restaurant-scoped & platform-wide Realtime channel(s)
  try {
    const channelsToSend = targetRestoIds.map(rId => `dgm_restaurant_realtime_broadcast_${rId}`);
    if (isGlobalCampaign) channelsToSend.push('dgm_platform_realtime_broadcast');
    channelsToSend.forEach(channelName => {
      try {
        const bChannel = supabase.channel(channelName);
        bChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            bChannel.send({
              type: 'broadcast',
              event: 'new_slider_notif',
              payload: runtimePayload
            });
          }
        });
      } catch (_) {}
    });
  } catch (err) {
    console.warn('Realtime broadcast error:', err);
  }

  // 3. Dispatch real OS background Web Push via Supabase Edge Function (Wakes up phones when Chrome is closed / screen is locked)
  let edgePushAccepted = false;
  try {
    const pushResults = await Promise.all(
      targetRestoIds.map(async (targetRId) => {
        try {
          const edgePushUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_EDGE_PUSH_URL) || `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/send-web-push`;
          const pushRes = await fetch(edgePushUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': SUPABASE_ANON_KEY,
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
            },
            body: JSON.stringify({
              restaurant_id: targetRId,
              source_restaurant_id: restaurantId,
              title: payload.title,
              body: payload.body,
              icon: safeIcon,
              image: safeImage,
              url: payload.url,
              sliderId: payload.slider_id,
              foodId: foodId || '',
              campaignId: campaignId || '',
              notifToken: notifToken || '',
              tag: campaignId ? `dgm_camp_${campaignId}` : undefined,
              trackingTokens: notificationData.trackingTokens || undefined
            })
          });
          return Boolean(pushRes && pushRes.ok);
        } catch (_) {
          return false;
        }
      })
    );
    edgePushAccepted = pushResults.some(Boolean);
  } catch (edgeErr) {
    console.warn('send-web-push Edge Function dispatch caught:', edgeErr);
  }

  // 4. Save locally for instant cache
  try {
    const key = `dgm_notifications_${restaurantId}`;
    const raw = localStorage.getItem(key);
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    list.unshift(runtimePayload);
    if (list.length > 50) list = list.slice(0, 50);
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}

  return { ...runtimePayload, edgePushAccepted };
};

export const fetchLatestRestaurantNotifications = async (restaurantId = 'resto_001', limit = 5) => {
  try {
    const { data, error } = await supabase
      .from('restaurant_notifications')
      .select('id, restaurant_id, slider_id, title, body, icon, image, url, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (!error && Array.isArray(data)) {
      return data;
    }
  } catch (err) {
    console.warn('fetchLatestRestaurantNotifications caught:', err);
  }

  // Fallback to local storage
  try {
    const key = `dgm_notifications_${restaurantId}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const showBrowserNotification = async (title, options = {}) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const notifOptions = {
    icon: '/monkey_bhai_logo.png',
    badge: '/favicon.svg',
    vibrate: [200, 100, 200],
    ...options
  };

  // Strip invalid dev assets path in production to prevent mobile notification drops
  if (notifOptions.image && typeof notifOptions.image === 'string' && notifOptions.image.startsWith('/src/assets/')) {
    delete notifOptions.image;
  }

  // 1. Service Worker showNotification (Works on Android Mobile Chrome & Desktop)
  if ('serviceWorker' in navigator) {
    try {
      let reg = null;
      try {
        reg = await navigator.serviceWorker.getRegistration();
      } catch (e) {}

      if (!reg) {
        reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise(res => setTimeout(() => res(null), 1500))
        ]);
      }

      if (reg && reg.showNotification) {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    } catch (swErr) {
      console.warn('ServiceWorker showNotification failed:', swErr);
    }
  }

  // 2. Native window.Notification fallback (Desktop browsers)
  try {
    const notifInstance = new Notification(title, notifOptions);
    notifInstance.onclick = (e) => {
      e.preventDefault();
      window.focus();
      if (typeof options.onClick === 'function') {
        options.onClick();
      }
      window.dispatchEvent(new CustomEvent('dgm_notification_click', {
        detail: notifOptions.data || {}
      }));
    };
    return true;
  } catch (err) {
    console.warn('Native Notification fallback error:', err);
  }

  return false;
};

export const syncFoodToSupabase = async (food, restaurantId) => {
  try {
    const isPub = food.is_published !== false && food.status !== 'unpublished' && food.status !== 'draft';
    let imageToSync = food.image || null;
    if (typeof imageToSync === 'string' && imageToSync.startsWith('/src/assets/')) {
      imageToSync = imageToSync.replace('/src/assets/', '/');
    }

    // Auto-upload dataUrl images to zero-egress storage so database payload stays minimal
    if (typeof imageToSync === 'string' && imageToSync.startsWith('data:image/')) {
      try {
        const uploadRes = await uploadMediaFile(imageToSync, { filename: `food_${food.id || Date.now()}` });
        if (uploadRes?.url) {
          imageToSync = uploadRes.url;
        }
      } catch (e) {
        console.warn('[SupabaseSync] Auto media upload caught:', e);
      }
    }

    const payload = {
      id: String(food.id),
      restaurant_id: restaurantId || food.restaurant_id || food.restaurantId || 'resto_001',
      category_name: food.category || 'Main Course',
      subcategory: food.subcategory || null,
      title: food.title,
      tag: food.tag || 'Best Selling',
      rating: Number(food.rating || 5.0),
      rating_count: Number(food.ratingCount || 1),
      price: Number(food.price || 0),
      old_price: food.oldPrice ? Number(food.oldPrice) : null,
      description: food.description || null,
      image: imageToSync,
      is_published: isPub,
      status: food.status || (isPub ? 'published' : 'unpublished'),
      customizable: {
        ...(food.customizable || {}),
        title_bn: food.title_bn || food.name_native || food.customizable?.title_bn,
        name_native: food.name_native || food.title_bn || food.customizable?.name_native,
        description_bn: food.description_bn || food.description_native || food.customizable?.description_bn,
        description_native: food.description_native || food.description_bn || food.customizable?.description_native,
        discountMode: food.discountMode || food.customizable?.discountMode,
        discountType: food.discountType || food.customizable?.discountType,
        discountValue: food.discountValue || food.customizable?.discountValue,
      }
    };

    invalidateRemoteDataCache(payload.restaurant_id);
    const { error } = await supabase.from('food_items').upsert([payload]);
    if (error) {
      console.warn('Supabase food sync warning:', error);
      return { ok: false, error: error.message || 'Database save failed' };
    }
    invalidateRemoteDataCache(payload.restaurant_id);
    return { ok: true, error: null };
  } catch (err) {
    console.warn('Supabase food sync caught:', err);
    return { ok: false, error: err?.message || 'Network error while saving food item' };
  }
};

export const deleteFoodFromSupabase = async (foodId, restaurantId = null) => {
  try {
    await supabase.from('food_items').delete().eq('id', String(foodId));
    invalidateRemoteDataCache(restaurantId);
  } catch (err) {
    console.warn('Supabase food delete caught:', err);
  }
};

// --- Categories Management with Supabase Sync ---
export const getStoredCategories = (restaurantId = null) => {
  try {
    if (restaurantId) {
      const tenantKey = `${CATEGORIES_KEY}_${restaurantId}`;
      const tenantData = localStorage.getItem(tenantKey);
      if (tenantData) {
        const parsed = JSON.parse(tenantData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set(parsed.filter(c => Boolean(c) && String(c).toLowerCase() !== 'all' && String(c).toLowerCase() !== 'all items')));
        }
      }
    }
    const globalData = localStorage.getItem(CATEGORIES_KEY);
    if (globalData) {
      const parsed = JSON.parse(globalData);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return Array.from(new Set(parsed.filter(c => Boolean(c) && String(c).toLowerCase() !== 'all' && String(c).toLowerCase() !== 'all items')));
      }
    }
  } catch (e) {
    console.error('Error reading categories from storage:', e);
  }
  return Array.from(new Set(initialCategories.filter(c => Boolean(c) && String(c).toLowerCase() !== 'all' && String(c).toLowerCase() !== 'all items')));
};

export const saveStoredCategories = (categories, restaurantId = null) => {
  try {
    const unique = Array.from(new Set(categories.filter(c => Boolean(c) && String(c).toLowerCase() !== 'all' && String(c).toLowerCase() !== 'all items')));
    if (restaurantId) {
      localStorage.setItem(`${CATEGORIES_KEY}_${restaurantId}`, JSON.stringify(unique));
    }
    if (!restaurantId || restaurantId === 'resto_001') {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(unique));
    }
  } catch (e) {
    console.error('Error saving categories to storage:', e);
  }
};

const CATEGORY_TRANSLATIONS_KEY = 'dgm_restaurant_category_i18n';

export const getStoredCategoryTranslations = (restaurantId) => {
  try {
    const targetKey = restaurantId ? `${CATEGORY_TRANSLATIONS_KEY}_${restaurantId}` : null;
    const raw = (targetKey && localStorage.getItem(targetKey)) || localStorage.getItem(CATEGORY_TRANSLATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        return { ...initialCategoryTranslations, ...parsed };
      }
    }
  } catch (e) {
    console.error('Error reading category translations:', e);
  }
  return initialCategoryTranslations;
};

export const syncCategoryTranslationsToSupabase = async (translations, restaurantId = 'resto_001') => {
  if (!restaurantId || !translations || typeof translations !== 'object') return;
  try {
    const { error } = await supabase.from('platform_settings').upsert([{
      id: `cat_i18n_${restaurantId}`,
      platform_name: JSON.stringify(translations),
      updated_at: new Date().toISOString()
    }]);
    if (error) console.warn('Supabase category translations sync warning:', error);
    else invalidateRemoteDataCache(restaurantId);
  } catch (err) {
    console.warn('Supabase category translations sync caught:', err);
  }
};

export const saveStoredCategoryTranslations = (translations, restaurantId, options = {}) => {
  try {
    const targetKey = restaurantId ? `${CATEGORY_TRANSLATIONS_KEY}_${restaurantId}` : null;
    localStorage.setItem(CATEGORY_TRANSLATIONS_KEY, JSON.stringify(translations));
    if (targetKey) {
      localStorage.setItem(targetKey, JSON.stringify(translations));
    }
    if (restaurantId && !options.skipRemoteSync) {
      syncCategoryTranslationsToSupabase(translations, restaurantId);
    }
  } catch (e) {
    console.error('Error saving category translations:', e);
  }
};

export const syncCategoryToSupabase = async (catName, restaurantId = 'resto_001', displayOrder = 10) => {
  try {
    const slug = catName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const { error } = await supabase.from('categories').upsert([{
      id: `cat_${restaurantId}_${slug}`,
      restaurant_id: restaurantId,
      name: catName,
      is_published: true,
      display_order: Number(displayOrder) || 10
    }]);
    if (error) console.warn('Supabase category sync warning:', error);
    else invalidateRemoteDataCache(restaurantId);
  } catch (err) {
    console.warn('Supabase category sync caught:', err);
  }
};

export const syncCategoriesOrderToSupabase = async (orderedCategories, restaurantId = 'resto_001') => {
  try {
    if (!Array.isArray(orderedCategories) || orderedCategories.length === 0) return;
    const records = orderedCategories
      .filter(c => Boolean(c) && c !== 'All' && c !== 'All Items')
      .map((catName, index) => {
        const slug = catName.toLowerCase().replace(/[^a-z0-9]/g, '_');
        return {
          id: `cat_${restaurantId}_${slug}`,
          restaurant_id: restaurantId,
          name: catName,
          is_published: true,
          display_order: (index + 1) * 10
        };
      });
    const { error } = await supabase.from('categories').upsert(records);
    if (error) console.warn('Supabase categories batch order sync warning:', error);
    else invalidateRemoteDataCache(restaurantId);
  } catch (err) {
    console.warn('Supabase categories batch order sync caught:', err);
  }
};

export const deleteCategoryFromSupabase = async (catName, restaurantId = 'resto_001') => {
  try {
    await supabase.from('categories').delete().eq('name', catName).eq('restaurant_id', restaurantId);
  } catch (err) {
    console.warn('Supabase category delete caught:', err);
  }
};

// --- Safe query helper to prevent Promise.all failure cascades ---
const safeQuery = async (promise) => {
  try {
    const res = await promise;
    if (res?.error) {
      console.warn('Supabase query warning:', res.error.message || res.error);
      return { data: null, error: res.error };
    }
    return res || { data: null, error: null };
  } catch (err) {
    console.warn('Supabase query network exception:', err);
    return { data: null, error: err };
  }
};

// --- Shared Featured Slider Parser ---
const parseFeaturedSliderRow = (sl, fallbackFood = null) => {
  let parsedImage = sl.image;
  let parsedBgImage = null;
  let parsedIncludedType = 'list';
  let parsedIncludedHeading = 'Combo includes';
  let parsedIncludedHeadingNative = null;
  let parsedIncludedItems = [];
  let parsedIncludedItemsNative = null;
  let parsedBadgeNative = null;
  let parsedTitleNative = null;
  let parsedSubtitleNative = null;
  let parsedAutoNotification = false;

  if (typeof sl.image === 'string' && sl.image.startsWith('{"')) {
    try {
      const parsed = JSON.parse(sl.image);
      parsedImage = parsed.cutout || sl.image;
      parsedBgImage = parsed.bg || null;
      parsedIncludedType = parsed.includedType || 'list';
      parsedIncludedHeading = parsed.includedHeading || 'Combo includes';
      parsedIncludedHeadingNative = parsed.includedHeading_native || parsed.includedHeading_bn || null;
      parsedIncludedItems = Array.isArray(parsed.includedItems) ? parsed.includedItems : [];
      parsedIncludedItemsNative = Array.isArray(parsed.includedItems_native) ? parsed.includedItems_native : (Array.isArray(parsed.includedItems_bn) ? parsed.includedItems_bn : null);
      parsedBadgeNative = parsed.badge_native || parsed.badge_bn || null;
      parsedTitleNative = parsed.title_native || parsed.title_bn || null;
      parsedSubtitleNative = parsed.subtitle_native || parsed.subtitle_bn || null;
      parsedAutoNotification = Boolean(parsed.autoNotification);
    } catch (e) {}
  }

  if (parsedIncludedItems.length === 0 && sl.subtitle) {
    const lines = sl.subtitle
      .split(/\n|\+/)
      .map(s => s.trim().replace(/^[-•*]\s*/, ''))
      .filter(Boolean);
    if (lines.length > 0) {
      parsedIncludedItems = lines;
    }
  }

  const offerPrice = Number(sl.price || fallbackFood?.price || 0);
  const rawOld = Number(fallbackFood?.old_price || fallbackFood?.oldPrice || 0);
  const rawMenuPrice = Number(fallbackFood?.price || 0);
  const oldPrice = rawOld > offerPrice ? rawOld : (rawMenuPrice > offerPrice ? rawMenuPrice : undefined);

  return {
    id: sl.id,
    restaurantId: sl.restaurant_id,
    badge: sl.badge,
    badge_native: parsedBadgeNative || sl.badge_native || sl.badge_bn,
    badge_bn: parsedBadgeNative || sl.badge_bn || sl.badge_native,
    title: sl.title,
    title_native: parsedTitleNative || sl.title_native || sl.title_bn,
    title_bn: parsedTitleNative || sl.title_bn || sl.title_native,
    subtitle: sl.subtitle,
    subtitle_native: parsedSubtitleNative || sl.subtitle_native || sl.subtitle_bn,
    subtitle_bn: parsedSubtitleNative || sl.subtitle_bn || sl.subtitle_native,
    includedType: parsedIncludedType,
    includedHeading: parsedIncludedHeading,
    includedHeading_native: parsedIncludedHeadingNative,
    includedHeading_bn: parsedIncludedHeadingNative,
    includedItems: parsedIncludedItems,
    includedItems_native: parsedIncludedItemsNative,
    includedItems_bn: parsedIncludedItemsNative,
    foodId: sl.food_id,
    foodTitle: sl.food_title,
    price: offerPrice,
    oldPrice,
    image: resolveFoodImage(parsedImage, fallbackFood),
    bgImage: parsedBgImage,
    isPng: sl.is_png,
    isActive: sl.is_active,
    autoNotification: parsedAutoNotification,
    displayOrder: sl.display_order
  };
};

// --- Fetch All Active Registered Restaurants & Their Live Offers (Platform-wide) ---
export const fetchAllPlatformOffers = async () => {
  try {
    const [restosRes, settingsRes, slidersRes, foodsRes] = await Promise.all([
      safeQuery(supabase.from('restaurants').select('id, name, slug, status, currency, logo, display_id').order('display_id', { ascending: true, nullsFirst: false })),
      safeQuery(supabase.from('restaurant_settings').select('id, restaurant_id, name, logo, currency')),
      safeQuery(supabase.from('featured_sliders').select('*').order('display_order', { ascending: true })),
      safeQuery(supabase.from('food_items').select('id, restaurant_id, title, price, old_price, image'))
    ]);

    const restos = Array.isArray(restosRes.data) ? restosRes.data : [];
    const settingsList = Array.isArray(settingsRes.data) ? settingsRes.data : [];
    const sliders = Array.isArray(slidersRes.data) ? slidersRes.data : [];
    const foods = Array.isArray(foodsRes.data) ? foodsRes.data : [];

    // Index restaurant settings by restaurant_id
    const settingsByResto = new Map();
    settingsList.forEach(s => {
      const rId = s.restaurant_id || (s.id ? String(s.id).replace(/^set_/, '') : '');
      if (rId) settingsByResto.set(String(rId), s);
    });

    // Index food items by restaurant_id for fallback image and strikethrough original price lookup
    const foodsByResto = new Map();
    foods.forEach(f => {
      const rId = String(f.restaurant_id || '');
      if (!rId) return;
      if (!foodsByResto.has(rId)) foodsByResto.set(rId, []);
      foodsByResto.get(rId).push(f);
    });

    // Group active sliders by restaurant_id
    const slidersByResto = new Map();
    sliders.forEach(sl => {
      if (sl.is_active === false) return;
      const rId = String(sl.restaurant_id || '');
      if (!rId) return;
      const rFoods = foodsByResto.get(rId) || [];
      const linkedFood =
        rFoods.find(f => String(f.id) === String(sl.food_id)) ||
        rFoods.find(f => String(f.title || '').toLowerCase() === String(sl.food_title || sl.title || '').toLowerCase()) ||
        initialFoods.find(f => String(f.id) === String(sl.food_id) || f.title === sl.food_title);
      const parsedOffer = parseFeaturedSliderRow(sl, linkedFood);
      if (!slidersByResto.has(rId)) slidersByResto.set(rId, []);
      slidersByResto.get(rId).push(parsedOffer);
    });

    const groups = [];
    restos.forEach(r => {
      const statusLower = String(r.status || 'active').toLowerCase();
      if (statusLower === 'suspended' || statusLower === 'inactive') return;

      const rId = String(r.id);
      const offers = slidersByResto.get(rId) || [];
      if (offers.length === 0) return;

      const settings = settingsByResto.get(rId);
      const nameSlug = r.name ? String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
      const fallbackSlug = rId === 'resto_002' ? 'hungry-bite' : rId === 'resto_003' ? 'spice-lounge' : rId === 'resto_001' ? '3d-dine' : (nameSlug || rId);

      groups.push({
        restaurant: {
          id: rId,
          name: settings?.name || r.name || 'Restaurant',
          slug: r.slug || fallbackSlug,
          logo: settings?.logo || r.logo || '/monkey_bhai_logo.png',
          currency: settings?.currency || r.currency || '৳'
        },
        offers
      });
    });

    return groups;
  } catch (err) {
    console.warn('Error fetching all platform offers:', err);
    return [];
  }
};

// --- Fetch Active Featured Sliders for a Single Restaurant (Digital Marketing Selector) ---
export const getRestaurantFeaturedSlidersFromStore = async (restaurantId) => {
  const targetId = String(restaurantId || '');
  if (!targetId) return [];
  try {
    const [slidersRes, foodsRes] = await Promise.all([
      safeQuery(supabase.from('featured_sliders').select('*').eq('restaurant_id', targetId).order('display_order', { ascending: true })),
      safeQuery(supabase.from('food_items').select('id, restaurant_id, title, price, old_price, image').eq('restaurant_id', targetId))
    ]);

    const sliders = Array.isArray(slidersRes.data) ? slidersRes.data : [];
    const foods = Array.isArray(foodsRes.data) ? foodsRes.data : [];

    return sliders
      .filter(sl => sl.is_active !== false)
      .map(sl => {
        const linkedFood =
          foods.find(f => String(f.id) === String(sl.food_id)) ||
          foods.find(f => String(f.title || '').toLowerCase() === String(sl.food_title || sl.title || '').toLowerCase()) ||
          initialFoods.find(f => String(f.id) === String(sl.food_id) || f.title === sl.food_title);
        return parseFeaturedSliderRow(sl, linkedFood);
      });
  } catch (err) {
    console.warn('Error loading restaurant featured sliders:', err);
    return [];
  }
};

// --- In-Memory Cache for Supabase Egress Protection ---
const remoteDataCache = new Map();
const CACHE_TTL_MS = 25000; // 25 seconds throttle for repeat views

export const invalidateRemoteDataCache = (restaurantId = null) => {
  if (restaurantId) {
    for (const key of remoteDataCache.keys()) {
      if (key.startsWith(`${restaurantId}_`)) {
        remoteDataCache.delete(key);
      }
    }
  } else {
    remoteDataCache.clear();
  }
};

// --- Remote Fetch Scoped to Restaurant Tenant ---
export const fetchRemoteData = async (restaurantId = 'resto_001', options = { includeAdminData: false }) => {
  const targetId = restaurantId || 'resto_001';
  const cacheKey = `${targetId}_${Boolean(options?.includeAdminData)}`;
  const now = Date.now();
  const cached = remoteDataCache.get(cacheKey);
  if (cached && (now - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }

  try {
    const baseQueries = [
      safeQuery(supabase.from('food_items').select('*').eq('restaurant_id', targetId)),
      safeQuery(supabase.from('categories').select('*').eq('restaurant_id', targetId).order('display_order', { ascending: true })),
      safeQuery(supabase.from('subcategories').select('*').eq('restaurant_id', targetId).order('display_order', { ascending: true })),
      safeQuery(supabase.from('featured_sliders').select('*').eq('restaurant_id', targetId).order('display_order', { ascending: true })),
      safeQuery(supabase.from('restaurant_settings').select('*').or(`id.eq.set_${targetId},restaurant_id.eq.${targetId}`).single()),
      safeQuery(supabase.from('platform_settings').select('platform_name').eq('id', `cat_i18n_${targetId}`).maybeSingle())
    ];

    const [foodsRes, catsRes, subsRes, slidersRes, settingsRes, catI18nRes] = await Promise.all(baseQueries);

    let ticketsRes = { data: null };
    let chatRes = { data: null };
    let ordersRes = { data: null };

    // Only query admin tables if requested by Restaurant Portal or Super Admin
    if (options?.includeAdminData) {
      const [tRes, cRes, oRes] = await Promise.all([
        safeQuery(supabase.from('support_tickets').select('*').eq('restaurant_id', targetId).order('created_at', { ascending: false }).limit(20)),
        safeQuery(supabase.from('support_chat_messages').select('*').eq('restaurant_id', targetId).order('created_at', { ascending: true }).limit(50)),
        safeQuery(supabase.from('orders').select('*').eq('restaurant_id', targetId).order('created_at', { ascending: false }).limit(50))
      ]);
      ticketsRes = tRes;
      chatRes = cRes;
      ordersRes = oRes;
    }

    let remoteFoods = null;
    let remoteCategories = null;
    let remoteSubcategories = null;
    let remoteSliders = null;
    let remoteSettings = null;
    let remoteTickets = null;
    let remoteChat = null;
    let remoteOrders = null;

    if (foodsRes.data && foodsRes.data.length > 0) {
      remoteFoods = foodsRes.data
        .filter(item => {
          const t = String(item.title || '').trim().toLowerCase();
          return t !== 'kacchi' && String(item.id).toLowerCase() !== 'kacchi';
        })
        .map(item => {
          const fallback = initialFoods.find(f => String(f.id) === String(item.id) || f.title === item.title);
          return {
            id: String(item.id),
            title: item.title,
            title_bn: item.title_bn || item.customizable?.title_bn || item.customizable?.name_native || (fallback ? fallback.title_bn : undefined),
            name_bn: item.name_bn || item.customizable?.name_bn || item.customizable?.name_native || (fallback ? fallback.name_bn : undefined),
            name_native: item.name_native || item.customizable?.name_native || item.customizable?.title_bn,
            tag: item.tag || (fallback ? fallback.tag : 'Best Selling'),
            rating: Number(item.rating || 5.0),
            ratingCount: Number(item.rating_count || (fallback ? fallback.ratingCount : 1)),
            category: item.category_name || (fallback ? fallback.category : 'Main Course'),
            subcategory: item.subcategory || (fallback ? fallback.subcategory : undefined),
            price: Number(item.price || 0),
            oldPrice: item.old_price ? Number(item.old_price) : (fallback ? fallback.oldPrice : undefined),
            discountMode: item.discount_mode || item.discountMode || item.customizable?.discountMode,
            discountType: item.discount_type || item.discountType || item.customizable?.discountType,
            discountValue: item.discount_value || item.discountValue || item.customizable?.discountValue,
            description: item.description || (fallback ? fallback.description : ''),
            description_bn: item.description_bn || item.customizable?.description_bn || item.customizable?.description_native || (fallback ? fallback.description_bn : undefined),
            description_native: item.description_native || item.customizable?.description_native || item.customizable?.description_bn,
            image: resolveFoodImage(item.image, fallback),
            isPng: true,
            is_published: item.is_published !== false && item.status !== 'unpublished' && item.status !== 'draft',
            status: item.status || (item.is_published === false ? 'unpublished' : 'published'),
            customizable: item.customizable || (fallback ? fallback.customizable : undefined),
            themeColor: item.theme_color || (fallback ? fallback.themeColor : '#EA580C'),
            ambientGlow: item.ambient_glow || (fallback ? fallback.ambientGlow : 'rgba(234, 88, 12, 0.45)'),
            gradient: item.gradient || (fallback ? fallback.gradient : 'from-orange-500/25 via-red-500/15 to-transparent'),
            ingredients: Array.isArray(item.ingredients) ? item.ingredients : (fallback ? fallback.ingredients : ['Fresh Ingredients', 'Chef Selected Spices'])
          };
        });
    }

    if (catsRes.data && catsRes.data.length > 0) {
      const sorted = [...catsRes.data].sort((a, b) => Number(a.display_order ?? 10) - Number(b.display_order ?? 10));
      remoteCategories = Array.from(new Set(sorted.map(c => c.name).filter(c => Boolean(c) && String(c).toLowerCase() !== 'all' && String(c).toLowerCase() !== 'all items')));
    }

    if (subsRes.data && subsRes.data.length > 0) {
      remoteSubcategories = subsRes.data.map(s => {
        const fallback = initialSubcategories.find(is => is.id === s.id || is.name === s.name);
        return {
          id: s.id,
          category: s.category_name,
          name: s.name,
          name_native: s.name_native || s.name_bn || fallback?.name_native || undefined,
          name_bn: s.name_bn || s.name_native || fallback?.name_bn || undefined,
          displayOrder: s.display_order
        };
      });
    }

    if (slidersRes.data && slidersRes.data.length > 0) {
      remoteSliders = slidersRes.data.map(sl => {
        const fallbackFood = initialFoods.find(f => String(f.id) === String(sl.food_id) || f.title === sl.food_title);
        return parseFeaturedSliderRow(sl, fallbackFood);
      });
    }

    if (settingsRes.data) {
      remoteSettings = mapSettingsRow(settingsRes.data);
    }

    if (ticketsRes.data && ticketsRes.data.length > 0) {
      remoteTickets = ticketsRes.data.map(t => ({
        id: t.id,
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        message: t.message,
        lastReply: t.last_reply,
        createdAt: new Date(t.created_at).toLocaleDateString()
      }));
    }

    if (chatRes.data && chatRes.data.length > 0) {
      remoteChat = chatRes.data.map(m => ({
        id: m.id,
        sender: m.sender,
        name: m.name,
        text: m.text,
        time: m.time
      }));
    }

    if (ordersRes.data && ordersRes.data.length > 0) {
      remoteOrders = ordersRes.data.map(o => ({
        id: String(o.id),
        orderNumber: o.order_number || `DGM-${String(o.id).slice(-4)}`,
        tableNumber: o.table_number || 'Table 01',
        customerName: o.customer_name || 'Customer',
        customerPhone: o.customer_phone || '',
        diningMode: o.dining_mode || 'dine-in',
        items: Array.isArray(o.items) ? o.items : [],
        subtotal: Number(o.subtotal || 0),
        vat: Number(o.vat || 0),
        serviceFee: Number(o.service_fee || 0),
        totalAmount: Number(o.total_amount || 0),
        paymentMethod: o.payment_method || 'Cash',
        paymentStatus: o.payment_status || 'unpaid',
        orderStatus: o.order_status || 'confirmed',
        createdAt: o.created_at
      }));
    }

    let remoteCategoryTranslations = null;
    if (catI18nRes?.data?.platform_name) {
      try {
        const parsedI18n = JSON.parse(catI18nRes.data.platform_name);
        if (parsedI18n && typeof parsedI18n === 'object') {
          remoteCategoryTranslations = { ...initialCategoryTranslations, ...parsedI18n };
        }
      } catch (parseErr) {
        console.warn('Category translations parse warning:', parseErr);
      }
    }

    const result = {
      remoteFoods,
      remoteCategories,
      remoteSubcategories,
      remoteSliders,
      remoteSettings,
      remoteCategoryTranslations,
      remoteTickets,
      remoteChat,
      remoteOrders
    };

    remoteDataCache.set(cacheKey, { timestamp: now, data: result });

    return result;
  } catch (err) {
    console.warn('Remote fetch error (using local cache):', err);
    return {
      remoteFoods: null,
      remoteCategories: null,
      remoteSubcategories: null,
      remoteSliders: null,
      remoteSettings: null,
      remoteTickets: null,
      remoteChat: null,
      remoteOrders: null
    };
  }
};

// --- Orders ---
export const getStoredOrders = () => {
  try {
    const data = localStorage.getItem(ORDERS_KEY);
    if (data) return JSON.parse(data);
  } catch (e) {
    console.error('Error reading orders from storage:', e);
  }
  return initialOrders;
};

export const saveStoredOrders = (orders) => {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch (e) {
    console.error('Error saving orders to storage:', e);
  }
};

export const addStoredOrder = (newOrder) => {
  try {
    const nowIso = new Date().toISOString();
    const normalized = {
      ...newOrder,
      createdAt: newOrder.createdAt || newOrder.created_at || nowIso,
      created_at: newOrder.created_at || newOrder.createdAt || nowIso
    };
    const existing = getStoredOrders();
    const updated = [normalized, ...existing];
    saveStoredOrders(updated);

    if (normalized.paymentStatus === 'paid') {
      const existingPayments = getStoredPayments();
      const newPayment = {
        id: `pay_${Date.now()}`,
        transactionId: `TXN-${Math.floor(10000 + Math.random() * 90000)}-DGM`,
        orderNumber: normalized.orderNumber,
        amount: normalized.totalAmount,
        paymentMethod: normalized.paymentMethod,
        status: 'completed',
        customer: `${normalized.customerName || 'Customer'} (${normalized.tableNumber})`,
        date: 'Just now'
      };
      saveStoredPayments([newPayment, ...existingPayments]);
    }

    // Async sync to Supabase with created_at explicitly passed (unless caller already synced session order)
    if (!newOrder._skipSupabaseInsert) {
      supabase.from('orders').insert([{
        id: String(normalized.id || `ord_${Date.now()}`),
        restaurant_id: normalized.restaurantId || 'resto_001',
        order_number: normalized.orderNumber,
        table_number: normalized.tableNumber,
        customer_name: normalized.customerName || 'Customer',
        customer_phone: normalized.customerPhone || '',
        dining_mode: normalized.diningMode || 'dine-in',
        items: normalized.items,
        subtotal: normalized.subtotal,
        vat: normalized.vat,
        service_fee: normalized.serviceFee,
        total_amount: normalized.totalAmount,
        payment_method: normalized.paymentMethod,
        payment_status: normalized.paymentStatus,
        order_status: normalized.orderStatus,
        created_at: normalized.created_at
      }]).then(() => {}).catch(err => console.warn('Supabase order insert error:', err));
    }

    return updated;
  } catch (e) {
    console.error('Error adding order:', e);
    return getStoredOrders();
  }
};

export const fetchLiveOrdersFromSupabase = async (restaurantId = 'resto_001', limit = 50) => {
  try {
    let query = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(limit);
    if (restaurantId) {
      query = query.eq('restaurant_id', restaurantId);
    }
    const { data, error } = await safeQuery(query);
    if (error || !Array.isArray(data)) {
      return getStoredOrders();
    }
    const mapped = data.map(o => ({
      id: String(o.id),
      orderNumber: o.order_number || `DGM-${String(o.id).slice(-4)}`,
      tableNumber: o.table_number || 'Table 01',
      customerName: o.customer_name || 'Customer',
      customerPhone: o.customer_phone || '',
      diningMode: o.dining_mode || 'dine-in',
      items: Array.isArray(o.items) ? o.items : [],
      subtotal: Number(o.subtotal || 0),
      vat: Number(o.vat || 0),
      serviceFee: Number(o.service_fee || 0),
      totalAmount: Number(o.total_amount || 0),
      paymentMethod: o.payment_method || 'Cash',
      paymentStatus: o.payment_status || 'unpaid',
      orderStatus: o.order_status || 'confirmed',
      createdAt: o.created_at || new Date().toISOString(),
      created_at: o.created_at || new Date().toISOString()
    }));
    saveStoredOrders(mapped);
    return mapped;
  } catch (e) {
    return getStoredOrders();
  }
};

// --- Payments ---
export const getStoredPayments = () => {
  try {
    const data = localStorage.getItem(PAYMENTS_KEY);
    if (data) return JSON.parse(data);
  } catch (e) {
    console.error('Error reading payments from storage:', e);
  }
  return initialPayments;
};

export const saveStoredPayments = (payments) => {
  try {
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));
  } catch (e) {
    console.error('Error saving payments to storage:', e);
  }
};

// --- Authentication Session ---
export const getAdminAuthSession = () => {
  try {
    return localStorage.getItem(AUTH_KEY) === 'true';
  } catch {
    return false;
  }
};

export const setAdminAuthSession = (isAuthenticated) => {
  try {
    if (isAuthenticated) {
      localStorage.setItem(AUTH_KEY, 'true');
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch (e) {
    console.error('Error setting auth session:', e);
  }
};

// --- Theme Preference (Default = light) ---
export const getAdminTheme = () => {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light') return t;
  } catch {}
  return 'light'; // Default is light mode as requested
};

export const setAdminTheme = (theme) => {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    console.error('Error saving theme:', e);
  }
};

// ========================================================
// 1. RESTAURANT PROFILE & SETTINGS
// ========================================================
const PROFILE_KEY = 'dgm_restaurant_profile';

export const defaultRestaurantProfile = {
  name: 'Moneky Bhai',
  tagline: 'Universal AR Digital Dining Experience',
  logo: '/monkey_bhai_logo.png',
  loginId: 'admin',
  password: 'admin123',
  email: 'owner@3ddine.com',
  phone: '+880 1711-234567',
  address: 'Road 11, Block D, Banani, Dhaka',
  currency: '৳',
  tableCount: 12,
  vatEnabled: true,
  vatType: 'percentage', // 'percentage' | 'flat'
  vatRate: 5.0,
  serviceChargeEnabled: true,
  serviceChargeType: 'flat', // 'percentage' | 'flat'
  serviceChargeRate: 2.0
};

export const getRestaurantProfile = (restaurantId = 'resto_001') => {
  try {
    const targetKey = restaurantId ? `${PROFILE_KEY}_${restaurantId}` : null;
    const raw = (targetKey && localStorage.getItem(targetKey)) || localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultRestaurantProfile,
        ...parsed,
        vatEnabled: parsed.vatEnabled !== undefined ? Boolean(parsed.vatEnabled) : (parsed.vat_enabled !== undefined ? Boolean(parsed.vat_enabled) : true),
        serviceChargeEnabled: parsed.serviceChargeEnabled !== undefined ? Boolean(parsed.serviceChargeEnabled) : (parsed.service_charge_enabled !== undefined ? Boolean(parsed.service_charge_enabled) : true)
      };
    }
  } catch (e) {
    console.error('Error reading restaurant profile:', e);
  }
  return defaultRestaurantProfile;
};

export const saveStoredRestaurantProfile = (profile, restaurantId) => {
  if (!profile) return;
  try {
    const targetId = restaurantId || profile?.restaurant_id || profile?.restaurantId;
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    if (targetId) {
      localStorage.setItem(`${PROFILE_KEY}_${targetId}`, JSON.stringify(profile));
    }
  } catch (e) {
    console.error('Error saving stored restaurant profile:', e);
  }
};

export const saveRestaurantProfile = (profile, restaurantId) => {
  if (!profile) return;
  try {
    saveStoredRestaurantProfile(profile, restaurantId);
    syncSettingsToSupabase(profile, restaurantId);
  } catch (e) {
    console.error('Error saving restaurant profile:', e);
  }
};

export const mapSettingsRow = (row) => {
  if (!row) return null;
  return {
    name: row.name || 'Moneky Bhai',
    tagline: row.tagline || 'Universal AR Digital Dining Experience',
    logo: row.logo || '/monkey_bhai_logo.png',
    loginId: row.login_id,
    email: row.email,
    phone: row.phone,
    currency: row.currency,
    nativeLanguage: row.native_language || undefined,
    language: row.native_language || undefined,
    tableCount: row.table_count,
    vatEnabled: row.vat_enabled === false ? false : (row.vat_enabled !== undefined ? Boolean(row.vat_enabled) : true),
    vatType: row.vat_type || 'percentage',
    vatRate: Number(row.vat_rate ?? 5.0),
    serviceChargeEnabled: row.service_charge_enabled === false ? false : (row.service_charge_enabled !== undefined ? Boolean(row.service_charge_enabled) : true),
    serviceChargeType: row.service_charge_type || 'flat',
    serviceChargeRate: Number(row.service_charge_rate ?? 2.0),
    openingHours: row.opening_hours || null,
    siteTitle: row.site_title || '',
    faviconUrl: row.favicon_url || '',
    shortAddress: row.short_address || '',
    mapsDestination: row.maps_destination || '',
    mapsPlaceId: row.maps_place_id || ''
  };
};

export const fetchLiveSettingsFromSupabase = async (restaurantId = 'resto_001') => {
  try {
    const { data, error } = await supabase
      .from('restaurant_settings')
      .select('*')
      .or(`id.eq.set_${restaurantId},restaurant_id.eq.${restaurantId}`)
      .single();
    if (!error && data) return mapSettingsRow(data);
  } catch (err) {
    console.warn('Supabase live settings fetch caught:', err);
  }
  return null;
};

let isSyncingSettings = false;
let pendingProfileSync = null;

export const syncSettingsToSupabase = async (profile, restaurantId) => {
  if (!profile) return;
  pendingProfileSync = { profile, restaurantId };
  if (isSyncingSettings) return;

  isSyncingSettings = true;
  try {
    while (pendingProfileSync) {
      const item = pendingProfileSync;
      const current = item.profile;
      const targetRestoId = item.restaurantId || current.restaurant_id || current.restaurantId || 'resto_001';
      pendingProfileSync = null;

      const safeLogo = (current.logo && typeof current.logo === 'string' && current.logo.length > 200000)
        ? '/monkey_bhai_logo.png'
        : (current.logo || '/monkey_bhai_logo.png');

      // 1. Update restaurants table first to avoid foreign-key lock conflicts
      try {
        const { error: restoErr } = await supabase.from('restaurants').update({
          name: current.name,
          login_id: current.loginId || 'admin',
          email: current.email || '',
          tagline: current.tagline || '',
          logo: safeLogo,
          currency: current.currency || '৳',
          table_count: Number(current.tableCount || 12)
        }).eq('id', targetRestoId);
        if (restoErr) console.warn('Supabase restaurants update warning:', restoErr);
      } catch (rErr) {
        console.warn('Supabase restaurants update caught:', rErr);
      }

      // 2. Upsert restaurant_settings (must use exact Postgres snake_case column names)
      try {
        const { error: settingsErr } = await supabase.from('restaurant_settings').upsert([{
          id: `set_${targetRestoId}`,
          restaurant_id: targetRestoId,
          name: current.name,
          tagline: current.tagline || '',
          logo: safeLogo,
          login_id: current.loginId || 'admin',
          email: current.email || '',
          phone: current.phone || '',
          currency: current.currency || '৳',
          native_language: current.nativeLanguage || current.language || null,
          table_count: Number(current.tableCount || 12),
          vat_enabled: current.vatEnabled === false ? false : (current.vat_enabled === false ? false : (current.vatEnabled !== undefined ? Boolean(current.vatEnabled) : true)),
          vat_type: current.vatType || 'percentage',
          vat_rate: Number(current.vatRate ?? 5.0),
          service_charge_enabled: current.serviceChargeEnabled === false ? false : (current.service_charge_enabled === false ? false : (current.serviceChargeEnabled !== undefined ? Boolean(current.serviceChargeEnabled) : true)),
          service_charge_type: current.serviceChargeType || 'flat',
          service_charge_rate: Number(current.serviceChargeRate ?? 2.0),
          opening_hours: current.openingHours || null,
          site_title: (current.siteTitle || '').trim() || null,
          favicon_url: (current.faviconUrl || '').trim() || null,
          short_address: (current.shortAddress || '').trim() || null,
          maps_destination: (current.mapsDestination || '').trim() || null,
          maps_place_id: (current.mapsPlaceId || '').trim() || null,
          updated_at: new Date().toISOString()
        }]);
        if (settingsErr) console.warn('Supabase restaurant_settings upsert warning:', settingsErr);
      } catch (sErr) {
        console.warn('Supabase restaurant_settings upsert caught:', sErr);
      }
    }
  } catch (err) {
    console.warn('Supabase settings sync caught:', err);
  } finally {
    isSyncingSettings = false;
  }
};

// ========================================================
// 2. SUB-CATEGORIES / FOOD TYPES
// ========================================================
const SUBCATEGORIES_KEY = 'dgm_restaurant_subcategories';

export const initialSubcategories = [
  { id: 'sub_1', category: 'Main Course', name: 'Burgers', name_native: 'বার্গার', name_bn: 'বার্গার', displayOrder: 1 },
  { id: 'sub_2', category: 'Main Course', name: 'Pizza', name_native: 'পিজ্জা', name_bn: 'পিজ্জা', displayOrder: 2 },
  { id: 'sub_3', category: 'Main Course', name: 'Biryani & Rice', name_native: 'বিরিয়ানি ও রাইস', name_bn: 'বিরিয়ানি ও রাইস', displayOrder: 3 },
  { id: 'sub_4', category: 'Appetizers', name: 'Crispy Wings & Finger Food', name_native: 'ক্রিস্পি উইংস ও ফিঙ্গার ফুড', name_bn: 'ক্রিস্পি উইংস ও ফিঙ্গার ফুড', displayOrder: 4 },
  { id: 'sub_5', category: 'Beverages', name: 'Chilled Espresso & Cold Coffee', name_native: 'কোল্ড কফি ও এসপ্রেসো', name_bn: 'কোল্ড কফি ও এসপ্রেসো', displayOrder: 5 },
  { id: 'sub_6', category: 'Beverages', name: 'Mocktails & Sodas', name_native: 'মকটেল ও সোডা', name_bn: 'মকটেল ও সোডা', displayOrder: 6 },
  { id: 'sub_7', category: 'Dessert', name: 'Kunafa & Middle Eastern Sweets', name_native: 'কুনাফা ও মিষ্টান্ন', name_bn: 'কুনাফা ও মিষ্টান্ন', displayOrder: 7 },
  { id: 'sub_8', category: 'Dessert', name: 'Artisan Gelato & Ice Cream', name_native: 'আর্টিসান জেলাটো ও আইসক্রিম', name_bn: 'আর্টিসান জেলাটো ও আইসক্রিম', displayOrder: 8 }
];

export const getStoredSubcategories = () => {
  try {
    const data = localStorage.getItem(SUBCATEGORIES_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error reading subcategories:', e);
  }
  return initialSubcategories;
};

export const saveStoredSubcategories = (subcategories) => {
  try {
    localStorage.setItem(SUBCATEGORIES_KEY, JSON.stringify(subcategories));
  } catch (e) {
    console.error('Error saving subcategories:', e);
  }
};

export const syncSubcategoryToSupabase = async (sub, restaurantId = 'resto_001') => {
  try {
    await supabase.from('subcategories').upsert([{
      id: String(sub.id),
      restaurant_id: sub.restaurant_id || sub.restaurantId || restaurantId || 'resto_001',
      category_name: sub.category,
      name: sub.name,
      display_order: sub.displayOrder || 1
    }]);
  } catch (err) {
    console.warn('Supabase subcategory sync caught:', err);
  }
};

export const deleteSubcategoryFromSupabase = async (subId) => {
  try {
    await supabase.from('subcategories').delete().eq('id', String(subId));
  } catch (err) {
    console.warn('Supabase subcategory delete caught:', err);
  }
};

// ========================================================
// 3. FEATURED SPECIALS SLIDERS
// ========================================================
const FEATURED_SLIDERS_KEY = 'dgm_restaurant_featured_sliders';

export const initialFeaturedSliders = [
  {
    id: 'slide_1',
    badge: 'CHEF SPECIAL',
    badge_native: 'শেফ স্পেশাল',
    badge_bn: 'শেফ স্পেশাল',
    title: 'Double Flame Cheeseburger',
    title_native: 'ডাবল ফ্লেম চিজবার্গার',
    title_bn: 'ডাবল ফ্লেম চিজবার্গার',
    subtitle: 'Flame-grilled Angus patty with melted Wisconsin cheddar & secret sauce',
    subtitle_native: 'ফ্লেম-গ্রিলড অ্যাঙ্গাস প্যাটি, মেল্টেড উইসকনসিন চেডার ও সিক্রেট সস দিয়ে তৈরি',
    subtitle_bn: 'ফ্লেম-গ্রিলড অ্যাঙ্গাস প্যাটি, মেল্টেড উইসকনসিন চেডার ও সিক্রেট সস দিয়ে তৈরি',
    includedType: 'list',
    includedHeading: 'Combo includes',
    includedHeading_native: 'কম্বোতে যা থাকছে',
    includedHeading_bn: 'কম্বোতে যা থাকছে',
    includedItems: ['Flame-grilled Angus patty', 'Melted Wisconsin cheddar', 'Secret burger sauce'],
    includedItems_native: ['ফ্লেম-গ্রিলড অ্যাঙ্গাস প্যাটি', 'মেল্টেড উইসকনসিন চেডার', 'সিক্রেট বার্গার সস'],
    includedItems_bn: ['ফ্লেম-গ্রিলড অ্যাঙ্গাস প্যাটি', 'মেল্টেড উইসকনসিন চেডার', 'সিক্রেট বার্গার সস'],
    foodId: 1,
    foodTitle: 'Double Flame Cheeseburger',
    price: 15.99,
    image: '/src/assets/burger_hd.png',
    isPng: true,
    isActive: true,
    displayOrder: 1
  },
  {
    id: 'slide_2',
    badge: 'WOOD-FIRED CRUST',
    badge_native: 'উড-ফায়ার্ড ক্রাস্ট',
    badge_bn: 'উড-ফায়ার্ড ক্রাস্ট',
    title: 'Artisan Wood-Fired Pizza',
    title_native: 'আর্টিসান উড-ফায়ার্ড পিৎজা',
    title_bn: 'আর্টিসান উড-ফায়ার্ড পিৎজা',
    subtitle: 'San Marzano tomatoes, fresh buffalo mozzarella & aromatic sweet basil',
    subtitle_native: 'সান মারজানো টমেটো, ফ্রেশ বাফেলো মোজারেলা ও অ্যারোমেটিক সুইট বেসিল',
    subtitle_bn: 'সান মারজানো টমেটো, ফ্রেশ বাফেলো মোজারেলা ও অ্যারোমেটিক সুইট বেসিল',
    includedType: 'list',
    includedHeading: 'Combo includes',
    includedHeading_native: 'কম্বোতে যা থাকছে',
    includedHeading_bn: 'কম্বোতে যা থাকছে',
    includedItems: ['San Marzano tomato base', 'Fresh buffalo mozzarella', 'Aromatic sweet basil', 'Extra virgin olive oil'],
    includedItems_native: ['সান মারজানো টমেটো বেস', 'তাজা বাফেলো মোজারেলা', 'সুগন্ধি মিষ্টি তুলসী', 'এক্সট্রা ভার্জিন অলিভ অয়েল'],
    includedItems_bn: ['সান মারজানো টমেটো বেস', 'তাজা বাফেলো মোজারেলা', 'সুগন্ধি মিষ্টি তুলসী', 'এক্সট্রা ভার্জিন অলিভ অয়েল'],
    foodId: 2,
    foodTitle: 'Artisan Wood-Fired Pizza',
    price: 18.50,
    image: '/src/assets/pizza_hd.png',
    isPng: true,
    isActive: true,
    displayOrder: 2
  },
  {
    id: 'slide_3',
    badge: 'SWEET DELIGHT',
    badge_native: 'মিষ্টি উৎসব',
    badge_bn: 'মিষ্টি উৎসব',
    title: 'Royal Pistachio Kunafa',
    title_native: 'রয়্যাল পেস্তা কুনাফা',
    title_bn: 'রয়্যাল পেস্তা কুনাফা',
    subtitle: 'Golden kataifi pastry soaked in rose syrup & crushed Turkish pistachios',
    subtitle_native: 'গোলাপের সিরাপে ভেজানো সোনালী কাতাইফি প্যাস্ট্রি এবং ক্রাশ করা তুর্কি পেস্তা',
    subtitle_bn: 'গোলাপের সিরাপে ভেজানো সোনালী কাতাইফি প্যাস্ট্রি এবং ক্রাশ করা তুর্কি পেস্তা',
    includedType: 'list',
    includedHeading: 'Dessert includes',
    includedHeading_native: 'মিষ্টান্নে যা থাকছে',
    includedHeading_bn: 'মিষ্টান্নে যা থাকছে',
    includedItems: ['Crisp golden kataifi', 'Warm stretchy sweet cheese', 'Rose-cardamom syrup', 'Crushed Turkish pistachios'],
    includedItems_native: ['মচমচে সোনালী কাতাইফি', 'গরম স্ট্রেচি মিষ্টি চিজ', 'গোলাপ-এলাচ সিরাপ', 'গুঁড়া করা তুর্কি পেস্তা বাদাম'],
    includedItems_bn: ['মচমচে সোনালী কাতাইফি', 'গরম স্ট্রেচি মিষ্টি চিজ', 'গোলাপ-এলাচ সিরাপ', 'গুঁড়া করা তুর্কি পেস্তা বাদাম'],
    foodId: 5,
    foodTitle: 'Royal Pistachio Kunafa',
    price: 12.50,
    image: '/src/assets/Food.gif',
    isPng: false,
    isActive: true,
    displayOrder: 3
  }
];

export const getStoredFeaturedSliders = (restaurantId) => {
  try {
    const targetKey = restaurantId ? `${FEATURED_SLIDERS_KEY}_${restaurantId}` : null;
    const data = (targetKey && localStorage.getItem(targetKey)) || localStorage.getItem(FEATURED_SLIDERS_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Error reading featured sliders:', e);
  }
  return initialFeaturedSliders;
};

export const saveStoredFeaturedSliders = (sliders, restaurantId) => {
  try {
    const targetId = restaurantId || 'resto_001';
    localStorage.setItem(FEATURED_SLIDERS_KEY, JSON.stringify(sliders));
    if (targetId) {
      localStorage.setItem(`${FEATURED_SLIDERS_KEY}_${targetId}`, JSON.stringify(sliders));
    }
  } catch (e) {
    console.error('Error saving featured sliders:', e);
  }
};

export const syncSliderToSupabase = async (slider, restaurantId = 'resto_001') => {
  try {
    let sliderImg = slider.image || null;
    let bgImg = slider.bgImage || null;

    // Auto-upload dataUrl images to zero-egress storage so database payload stays minimal
    if (typeof sliderImg === 'string' && sliderImg.startsWith('data:image/')) {
      try {
        const up = await uploadMediaFile(sliderImg, { filename: `slider_cutout_${slider.id || Date.now()}` });
        if (up?.url) sliderImg = up.url;
      } catch (e) {
        console.warn('[SupabaseSync] Auto slider image upload caught:', e);
      }
    }

    if (typeof bgImg === 'string' && bgImg.startsWith('data:image/')) {
      try {
        const up = await uploadMediaFile(bgImg, { filename: `slider_bg_${slider.id || Date.now()}` });
        if (up?.url) bgImg = up.url;
      } catch (e) {
        console.warn('[SupabaseSync] Auto slider bg upload caught:', e);
      }
    }

    // Bundle cutout, bg, and all native/English included fields into image JSON payload so Supabase preserves everything
    sliderImg = JSON.stringify({
      cutout: sliderImg,
      bg: bgImg,
      includedType: slider.includedType || 'list',
      includedHeading: slider.includedHeading || 'Combo includes',
      includedHeading_native: slider.includedHeading_native || slider.includedHeading_bn || null,
      includedHeading_bn: slider.includedHeading_bn || slider.includedHeading_native || null,
      includedItems: Array.isArray(slider.includedItems) ? slider.includedItems : [],
      includedItems_native: Array.isArray(slider.includedItems_native) ? slider.includedItems_native : (Array.isArray(slider.includedItems_bn) ? slider.includedItems_bn : null),
      includedItems_bn: Array.isArray(slider.includedItems_bn) ? slider.includedItems_bn : (Array.isArray(slider.includedItems_native) ? slider.includedItems_native : null),
      badge_native: slider.badge_native || slider.badge_bn || null,
      badge_bn: slider.badge_bn || slider.badge_native || null,
      title_native: slider.title_native || slider.title_bn || null,
      title_bn: slider.title_bn || slider.title_native || null,
      subtitle_native: slider.subtitle_native || slider.subtitle_bn || null,
      subtitle_bn: slider.subtitle_bn || slider.subtitle_native || null,
      autoNotification: Boolean(slider.autoNotification)
    });

    const targetRestoId = slider.restaurant_id || slider.restaurantId || restaurantId || 'resto_001';
    invalidateRemoteDataCache(targetRestoId);
    const { error } = await supabase.from('featured_sliders').upsert([{
      id: String(slider.id),
      restaurant_id: targetRestoId,
      badge: slider.badge,
      title: slider.title,
      subtitle: slider.subtitle || null,
      food_id: String(slider.foodId || slider.id),
      food_title: slider.foodTitle || slider.title,
      price: Number(slider.price || 0),
      image: sliderImg,
      is_png: slider.isPng !== false,
      is_active: slider.isActive !== false,
      display_order: Number(slider.displayOrder || Date.now())
    }]);
    if (error) {
      console.error('Supabase slider sync error:', error);
      return { ok: false, error: error.message || 'Database save failed' };
    }
    invalidateRemoteDataCache(targetRestoId);
    return { ok: true, error: null };
  } catch (err) {
    console.warn('Supabase slider sync caught:', err);
    return { ok: false, error: err?.message || 'Network error while saving slider' };
  }
};

// --- Restaurant Tables Management & Supabase Sync ---
export const generateInitialTables = (restaurantId = 'resto_001', count = 24) => {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => {
    const num = i + 1;
    const padNum = String(num).padStart(2, '0');
    const tableId = `TBL-${String(num).padStart(3, '0')}`;
    const daysAgo = Math.floor(i / 2);
    const date = new Date(now - daysAgo * 86400000 - (i % 4) * 3600000 * 2.5);
    return {
      id: `tbl_${restaurantId}_${padNum}`,
      restaurantId,
      tableId,
      tableNumber: `Table ${padNum}`,
      status: num === 4 || num === 17 ? 'inactive' : 'active',
      createdAt: date.toISOString(),
      updatedAt: date.toISOString()
    };
  });
};

export const getStoredRestaurantTables = (restaurantId = 'resto_001') => {
  try {
    const key = `dgm_restaurant_tables_${restaurantId}`;
    const cached = localStorage.getItem(key);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Error reading stored tables:', e);
  }
  return null;
};

export const saveStoredRestaurantTables = (tables, restaurantId = 'resto_001') => {
  try {
    const key = `dgm_restaurant_tables_${restaurantId}`;
    localStorage.setItem(key, JSON.stringify(tables));
  } catch (e) {
    console.warn('Error saving stored tables:', e);
  }
};

export const fetchRestaurantTablesFromSupabase = async (restaurantId = 'resto_001') => {
  const targetId = restaurantId || 'resto_001';
  try {
    const { data, error } = await safeQuery(
      supabase
        .from('restaurant_tables')
        .select('*')
        .eq('restaurant_id', targetId)
        .order('table_id', { ascending: true })
    );

    if (data && data.length > 0) {
      const mapped = data.map(r => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        tableId: r.table_id,
        tableNumber: r.table_number,
        status: r.status || 'active',
        createdAt: r.created_at,
        updatedAt: r.updated_at
      }));
      saveStoredRestaurantTables(mapped, targetId);
      return mapped;
    }
  } catch (err) {
    console.warn('Supabase fetch tables exception:', err);
  }

  // Fallback to localStorage
  const cached = getStoredRestaurantTables(targetId);
  if (cached && cached.length > 0) {
    return cached;
  }

  // Default seed: 24 tables matching screenshot
  const initial = generateInitialTables(targetId, 24);
  saveStoredRestaurantTables(initial, targetId);

  // Sync initial seed to Supabase in background
  try {
    const rows = initial.map(t => ({
      id: t.id,
      restaurant_id: targetId,
      table_id: t.tableId,
      table_number: t.tableNumber,
      status: t.status,
      created_at: t.createdAt,
      updated_at: t.updatedAt
    }));
    supabase.from('restaurant_tables').upsert(rows).then(({ error }) => {
      if (error) console.warn('Seeding restaurant tables warning:', error);
    });
  } catch (seedErr) {
    console.warn('Seeding tables caught:', seedErr);
  }

  return initial;
};

export const saveRestaurantTableToSupabase = async (table, restaurantId = 'resto_001') => {
  const targetId = restaurantId || table.restaurantId || 'resto_001';
  const row = {
    id: table.id || `tbl_${targetId}_${Date.now()}`,
    restaurant_id: targetId,
    table_id: table.tableId,
    table_number: table.tableNumber,
    status: table.status || 'active',
    created_at: table.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  try {
    const { error } = await supabase.from('restaurant_tables').upsert([row]);
    if (error) console.warn('Supabase save table warning:', error);
  } catch (err) {
    console.warn('Supabase save table exception:', err);
  }

  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    tableNumber: row.table_number,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

export const deleteRestaurantTableFromSupabase = async (id, restaurantId = 'resto_001') => {
  const targetId = restaurantId || 'resto_001';
  try {
    const { error } = await supabase
      .from('restaurant_tables')
      .delete()
      .eq('id', id)
      .eq('restaurant_id', targetId);
    if (error) console.warn('Supabase delete table warning:', error);
  } catch (err) {
    console.warn('Supabase delete table exception:', err);
  }
};


export const deleteSliderFromSupabase = async (sliderId, restaurantId = null) => {
  try {
    await supabase.from('featured_sliders').delete().eq('id', String(sliderId));
    invalidateRemoteDataCache(restaurantId);
  } catch (err) {
    console.warn('Supabase slider delete caught:', err);
  }
};

// ========================================================
// 4. SUPPORT TICKETS & LIVE CHAT
// ========================================================
const TICKETS_KEY = 'dgm_restaurant_tickets';
const CHAT_KEY = 'dgm_restaurant_chat_messages';

export const initialTickets = [
  {
    id: 'TCK-8421',
    subject: 'Table 04 3D holographic rotation response inquiry',
    category: 'Technical',
    priority: 'Medium',
    status: 'Resolved',
    createdAt: 'Yesterday, 3:30 PM',
    lastReply: 'Technical team verified touch-manipulation sensitivity. All normal.'
  },
  {
    id: 'TCK-8422',
    subject: 'How to upload custom transparent PNG cutout for new dish',
    category: 'Menu Setup',
    priority: 'Low',
    status: 'In Progress',
    createdAt: 'Today, 11:20 AM',
    lastReply: 'Our specialist shared the 1000x1000 PNG transparent cutout guidelines.'
  }
];

export const getStoredTickets = () => {
  try {
    const data = localStorage.getItem(TICKETS_KEY);
    if (data) return JSON.parse(data);
  } catch (e) {
    console.error('Error reading tickets:', e);
  }
  return initialTickets;
};

export const saveStoredTickets = (tickets) => {
  try {
    localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets));
  } catch (e) {
    console.error('Error saving tickets:', e);
  }
};

export const syncTicketToSupabase = async (ticket, restaurantId = 'resto_001') => {
  try {
    await supabase.from('support_tickets').upsert([{
      id: String(ticket.id),
      restaurant_id: ticket.restaurant_id || ticket.restaurantId || restaurantId || 'resto_001',
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status || 'Open',
      message: ticket.message || '',
      last_reply: ticket.lastReply || null
    }]);
  } catch (err) {
    console.warn('Supabase ticket sync caught:', err);
  }
};

export const initialChatMessages = [
  {
    id: 'msg_1',
    sender: 'agent',
    name: 'Digital Menu Support',
    text: 'Hello! Welcome to 24/7 Digital Menu Partner Support. How can we assist your restaurant today?',
    time: '10:00 AM'
  },
  {
    id: 'msg_2',
    sender: 'owner',
    name: 'Restaurant Owner',
    text: 'Hello! I am configuring our Featured Specials slider and adding our new subcategories.',
    time: '10:02 AM'
  },
  {
    id: 'msg_3',
    sender: 'agent',
    name: 'Digital Menu Support',
    text: 'Great! You can add and publish Featured Sliders directly from the "Featured Sliders" tab. The live preview will show how it appears on your 3D digital menu.',
    time: '10:03 AM'
  }
];

export const getStoredChatMessages = () => {
  try {
    const data = localStorage.getItem(CHAT_KEY);
    if (data) return JSON.parse(data);
  } catch (e) {
    console.error('Error reading chat messages:', e);
  }
  return initialChatMessages;
};

export const saveStoredChatMessages = (messages) => {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
  } catch (e) {
    console.error('Error saving chat messages:', e);
  }
};

export const syncChatMessageToSupabase = async (msg, restaurantId = 'resto_001') => {
  try {
    await supabase.from('support_chat_messages').upsert([{
      id: String(msg.id),
      restaurant_id: msg.restaurant_id || msg.restaurantId || restaurantId || 'resto_001',
      sender: msg.sender,
      name: msg.name,
      text: msg.text,
      time: msg.time
    }]);
  } catch (err) {
    console.warn('Supabase chat sync caught:', err);
  }
};

// ========================================================
// 5. SUPER ADMIN CONFIGURATION (Feature Gating)
// ========================================================
const SUPER_ADMIN_CONFIG_KEY = 'dgm_super_admin_config';

export const defaultSuperAdminConfig = {
  // FALSE BY DEFAULT as requested!
  // Only enabled by Super Admin for subscribed restaurants
  enableOrderManagement: false,
  enablePayments: false,
  enableOrderButton: false,
  enableCartPage: false
};

export const getSuperAdminConfig = () => {
  try {
    const data = localStorage.getItem(SUPER_ADMIN_CONFIG_KEY);
    if (data) return { ...defaultSuperAdminConfig, ...JSON.parse(data) };
  } catch (e) {
    console.error('Error reading super admin config:', e);
  }
  return defaultSuperAdminConfig;
};

export const saveSuperAdminConfig = (cfg) => {
  try {
    localStorage.setItem(SUPER_ADMIN_CONFIG_KEY, JSON.stringify(cfg));
  } catch (e) {
    console.error('Error saving super admin config:', e);
  }
};
