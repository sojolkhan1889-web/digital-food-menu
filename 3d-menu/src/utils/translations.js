// Multi-Language Localization System for Digital Menu
// Supports English, Bengali, and easily expandable to other international languages

export const AVAILABLE_LANGUAGES = [
  { code: 'bn', name: 'Bengali', country: 'Bangladesh', nativeName: 'বাংলা', subtitle: 'আপনার পছন্দের ভাষা বেছে নিন', optionalLabel: 'ঐচ্ছিক', flag: '🇧🇩', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', country: 'Pakistan', nativeName: 'اُردُو', subtitle: 'اپنی پسندیدہ زبان منتخب کریں', optionalLabel: 'اختیاری', flag: '🇵🇰', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', country: 'India', nativeName: 'हिन्दी', subtitle: 'अपनी पसंदीदा भाषा चुनें', optionalLabel: 'वैकल्पिक', flag: '🇮🇳', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', country: 'Saudi Arabia / UAE', nativeName: 'العربية', subtitle: 'اختر لغتك المفضلة', optionalLabel: 'اختياري', flag: '🇸🇦', dir: 'rtl' },
  { code: 'ms', name: 'Malay', country: 'Malaysia', nativeName: 'Bahasa Melayu', subtitle: 'Pilih bahasa pilihan anda', optionalLabel: 'Pilihan', flag: '🇲🇾', dir: 'ltr' },
  { code: 'id', name: 'Indonesian', country: 'Indonesia', nativeName: 'Bahasa Indonesia', subtitle: 'Pilih bahasa pilihan Anda', optionalLabel: 'Opsional', flag: '🇮🇩', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', country: 'Turkey', nativeName: 'Türkçe', subtitle: 'Tercih ettiğiniz dili seçin', optionalLabel: 'İsteğe bağlı', flag: '🇹🇷', dir: 'ltr' },
  { code: 'es', name: 'Spanish', country: 'Spain / LatAm', nativeName: 'Español', subtitle: 'Elige tu idioma preferido', optionalLabel: 'Opcional', flag: '🇪🇸', dir: 'ltr' },
  { code: 'fr', name: 'French', country: 'France', nativeName: 'Français', subtitle: 'Choisissez votre langue préférée', optionalLabel: 'Optionnel', flag: '🇫🇷', dir: 'ltr' },
  { code: 'de', name: 'German', country: 'Germany', nativeName: 'Deutsch', subtitle: 'Wählen Sie Ihre bevorzugte Sprache', optionalLabel: 'Optional', flag: '🇩🇪', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', country: 'China', nativeName: '中文', subtitle: '选择您偏好的语言', optionalLabel: '可选', flag: '🇨🇳', dir: 'ltr' },
  { code: 'th', name: 'Thai', country: 'Thailand', nativeName: 'ไทย', subtitle: 'เลือกภาษาที่คุณต้องการ', optionalLabel: 'ไม่บังคับ', flag: '🇹🇭', dir: 'ltr' },
  { code: 'ne', name: 'Nepali', country: 'Nepal', nativeName: 'नेपाली', subtitle: 'आफ्नो मनपर्ने भाषा छान्नुहोस्', optionalLabel: 'ऐच्छिक', flag: '🇳🇵', dir: 'ltr' },
  { code: 'ta', name: 'Tamil', country: 'Sri Lanka / India', nativeName: 'தமிழ்', subtitle: 'உங்கள் விருப்பமான மொழியைத் தேர்ந்தெடுக்கவும்', optionalLabel: 'விருப்பம்', flag: '🇱🇰', dir: 'ltr' },
  { code: 'en', name: 'English', country: 'International', nativeName: 'English', subtitle: 'Choose your preferred language', optionalLabel: 'Optional', flag: '🇺🇸', dir: 'ltr' },
];

export const getQuickCategorySuggestions = (langCode = 'bn') => {
  const presets = {
    bn: [
      { en: 'Main Course', native: 'প্রধান খাবার' },
      { en: 'Appetizers', native: 'অ্যাপেটাইজার' },
      { en: 'Beverages', native: 'পানীয়' },
      { en: 'Dessert', native: 'ডেজার্ট' },
      { en: 'Chef Specials', native: 'শেফ স্পেশাল' },
      { en: 'Seafood', native: 'সামুদ্রিক খাবার' },
      { en: 'Snacks', native: 'স্ন্যাক্স' },
      { en: 'Fast Food', native: 'ফাস্ট ফুড' }
    ],
    ur: [
      { en: 'Main Course', native: 'مین کورس' },
      { en: 'Appetizers', native: 'اسٹارٹرز' },
      { en: 'Beverages', native: 'مشروبات' },
      { en: 'Dessert', native: 'میٹھا' },
      { en: 'Chef Specials', native: 'شیف اسپیشل' },
      { en: 'Seafood', native: 'سی فوڈ' },
      { en: 'Snacks', native: 'اسنیکس' },
      { en: 'Fast Food', native: 'فاسٹ فوڈ' }
    ],
    hi: [
      { en: 'Main Course', native: 'मुख्य भोजन' },
      { en: 'Appetizers', native: 'स्टार्टर्स' },
      { en: 'Beverages', native: 'पेय पदार्थ' },
      { en: 'Dessert', native: 'मिठाई' },
      { en: 'Chef Specials', native: 'शेफ स्पेशल' },
      { en: 'Seafood', native: 'सीफूड' },
      { en: 'Snacks', native: 'स्नैक्स' },
      { en: 'Fast Food', native: 'फास्ट फूड' }
    ],
    ar: [
      { en: 'Main Course', native: 'الطبق الرئيسي' },
      { en: 'Appetizers', native: 'المقبلات' },
      { en: 'Beverages', native: 'المشروبات' },
      { en: 'Dessert', native: 'الحلويات' },
      { en: 'Chef Specials', native: 'أطباق الشيف' },
      { en: 'Seafood', native: 'المأكولات البحرية' },
      { en: 'Snacks', native: 'وجبات خفيفة' },
      { en: 'Fast Food', native: 'وجبات سريعة' }
    ]
  };
  if (presets[langCode]) return presets[langCode];
  return [
    { en: 'Main Course', native: '' },
    { en: 'Appetizers', native: '' },
    { en: 'Beverages', native: '' },
    { en: 'Dessert', native: '' },
    { en: 'Chef Specials', native: '' },
    { en: 'Seafood', native: '' },
    { en: 'Snacks', native: '' },
    { en: 'Fast Food', native: '' }
  ];
};

export const getCommonFoodTypeSuggestions = (langCode = 'bn') => {
  const presets = {
    bn: [
      { en: 'Biryani & Rice', native: 'বিরিয়ানি ও রাইস' },
      { en: 'Burgers', native: 'বার্গার' },
      { en: 'Sourdough Pizza', native: 'সাওয়ারডাফ পিজ্জা' },
      { en: 'Crispy Chicken', native: 'ক্রিস্পি চিকেন' },
      { en: 'Chilled Coffee', native: 'কোল্ড কফি' },
      { en: 'Mocktails', native: 'মকটেল' },
      { en: 'Kunafa & Sweets', native: 'কুনাফা ও সুইটস' },
      { en: 'Artisan Gelato', native: 'আর্টিসান জেলাটো' }
    ],
    ur: [
      { en: 'Biryani & Rice', native: 'بریانی اور چاول' },
      { en: 'Burgers', native: 'برگرز' },
      { en: 'Sourdough Pizza', native: 'پیزا' },
      { en: 'Crispy Chicken', native: 'کرسپی چکن' },
      { en: 'Chilled Coffee', native: 'کولڈ کافی' },
      { en: 'Mocktails', native: 'موکٹیلز' },
      { en: 'Kunafa & Sweets', native: 'کنافہ اور مٹھائیاں' },
      { en: 'Artisan Gelato', native: 'آئس کریم' }
    ],
    hi: [
      { en: 'Biryani & Rice', native: 'बिरयानी और चावल' },
      { en: 'Burgers', native: 'बर्गर' },
      { en: 'Sourdough Pizza', native: 'पिज़्ज़ा' },
      { en: 'Crispy Chicken', native: 'क्रिस्पी चिकन' },
      { en: 'Chilled Coffee', native: 'कोल्ड कॉफ़ी' },
      { en: 'Mocktails', native: 'मॉकटेल' },
      { en: 'Kunafa & Sweets', native: 'कुनाफ़ा और मिठाई' },
      { en: 'Artisan Gelato', native: 'जिलेटो' }
    ],
    ar: [
      { en: 'Biryani & Rice', native: 'برياني وأرز' },
      { en: 'Burgers', native: 'برجر' },
      { en: 'Sourdough Pizza', native: 'بيتزا' },
      { en: 'Crispy Chicken', native: 'دجاج مقرمش' },
      { en: 'Chilled Coffee', native: 'قهوة باردة' },
      { en: 'Mocktails', native: 'موكتيل' },
      { en: 'Kunafa & Sweets', native: 'كنافة وحلويات' },
      { en: 'Artisan Gelato', native: 'جيلاتو' }
    ]
  };
  if (presets[langCode]) return presets[langCode];
  return [
    { en: 'Biryani & Rice', native: '' },
    { en: 'Burgers', native: '' },
    { en: 'Sourdough Pizza', native: '' },
    { en: 'Crispy Chicken', native: '' },
    { en: 'Chilled Coffee', native: '' },
    { en: 'Mocktails', native: '' },
    { en: 'Kunafa & Sweets', native: '' },
    { en: 'Artisan Gelato', native: '' }
  ];
};

export const getRestaurantPrimaryLanguage = (profile, restaurant) => {
  // 1. Explicit native language selected in Restaurant Panel Settings (highest priority)
  const explicitCode =
    profile?.nativeLanguage ||
    profile?.native_language ||
    profile?.language ||
    restaurant?.nativeLanguage ||
    restaurant?.native_language ||
    restaurant?.language;

  if (explicitCode) {
    const found = AVAILABLE_LANGUAGES.find(l => l.code === explicitCode);
    if (found) return found;
  }

  const country = (profile?.country || restaurant?.country || '').toLowerCase();
  const phone = (profile?.phone || restaurant?.phone || '').trim();
  const currency = (profile?.currency || restaurant?.currency || '').trim();
  const address = (profile?.address || restaurant?.address || '').toLowerCase();

  // Pakistan
  if (country.includes('pakistan') || phone.startsWith('+92')) {
    return AVAILABLE_LANGUAGES.find(l => l.code === 'ur');
  }

  // Bangladesh (default for current accounts)
  if (
    country.includes('bangla') ||
    country.includes('bd') ||
    phone.startsWith('+880') ||
    currency === '৳' ||
    address.includes('dhaka') ||
    address.includes('banani') ||
    address.includes('chattogram') ||
    address.includes('uttara')
  ) {
    return AVAILABLE_LANGUAGES.find(l => l.code === 'bn');
  }

  // India
  if (country.includes('india') || phone.startsWith('+91') || currency === '₹') {
    return AVAILABLE_LANGUAGES.find(l => l.code === 'hi');
  }

  // Middle East / Arabic
  if (
    country.includes('saudi') ||
    country.includes('uae') ||
    country.includes('dubai') ||
    phone.startsWith('+966') ||
    phone.startsWith('+971') ||
    currency === '﷼' ||
    currency === 'AED' ||
    currency === 'SAR'
  ) {
    return AVAILABLE_LANGUAGES.find(l => l.code === 'ar');
  }

  // Default to Bengali for legacy restaurants without explicit native_language
  return AVAILABLE_LANGUAGES.find(l => l.code === 'bn');
};

export const translations = {
  en: {
    // Language Modal
    choose_language: 'Choose your language',
    choose_language_sub: 'Choose your preferred language',
    other_languages: 'Other languages',
    search_languages: 'Search languages',
    continue: 'Continue',

    // Header & Brand
    welcome_guest: 'Welcome, Our Dear Guest',
    location: 'Location',
    open_in_maps: 'Open In Maps',
    menu: 'MENU',
    table: 'Table',
    following: 'FOLLOWING',
    follow: '+ FOLLOW',
    follow_restaurant: 'Follow this restaurant',
    follow_desc: 'Get offers & discounts',
    following_desc: "You'll receive exclusive VIP offers!",

    // Stage & Bottom Card
    details: 'Details',
    limited_deal: 'Limited Deal',
    view_order_list: 'VIEW YOUR ORDER LIST',
    order_list_count: '({count})',

    // Menu Modal
    menu_and_specials: 'Menu & Specials',
    more_offers: 'More Offers',
    back_to_more_offers: 'Back to More Offers',
    special_offers: 'Special Offers',
    sponsored_label: 'Sponsored',
    view_menu: 'View Menu',
    explore_offer: 'Explore Offer',
    no_more_offers: 'No active offers available right now.',
    loading_offers: 'Loading live restaurant offers...',
    featured_specials: 'FEATURED SPECIALS',
    explore_combo: 'Explore combo',
    menu_categories: 'Menu Categories',
    all_items: 'ALL ITEMS',
    items_available: 'Items available',
    item_available: 'Item available',
    scroll_for_more: 'SCROLL FOR MORE',

    // Product Details Modal
    combo_includes: 'Combo includes',
    whats_included: "What's included",
    item_total_amount: 'Item Total amount',
    add_to_order_list: 'ADD TO ORDER LIST',
    update_order_list: 'UPDATE ORDER LIST',
    portion_size: 'Portion Size',
    addons: 'Add-ons',
    best_seller: 'BEST SELLER',
    dhamaka_offer: 'DHAMAKA OFFER',
    weekend_special: 'WEEKEND SPECIAL',

    // Waiter Auto Confirmation Dialog
    ordered_with_waiter_single: 'Have you ordered this item with the waiter?',
    ordered_with_waiter_multi: 'Have you ordered these items with the waiter?',
    waiter_prompt_note: 'Please tap an answer below. Your response helps us improve PhoneMenu for everyone! 😊',
    yes_ordered: 'Yes, I ordered',
    not_yet_keep_browsing: 'Not yet — Keep browsing',

    // Selected Items / Order List Modal
    your_order_list: 'YOUR ORDER LIST',
    dishes_in_list: '{count} dish{plural} in your list',
    no_items_selected: 'No items selected yet',
    no_items_desc: 'Browse our digital menu and tap "+ ADD TO ORDER LIST" on any food item to add it here.',
    empty_order_list_title: 'Your order list is empty',
    empty_order_list_desc: 'Add your favorite food from the menu to place an order.',
    browse_menu: 'Browse Menu',
    included: 'Included',
    like_offer: 'Like offer',
    like_short: 'Like',
    share_offer: 'Share offer',
    share_short: 'Share',
    follow_short: 'Follow',
    offer_copied_toast: 'Offer invite & link copied! Paste to share.',
    offer_shared_toast: 'Offer shared successfully!',
    live_price_summary: 'Live Price Summary',
    subtotal: 'Subtotal',
    vat: 'VAT',
    service_charge: 'Service Charge',
    grand_total: 'Grand Total',
    table_order_confirmed: 'Table Order Confirmed',
    table_confirmed_desc: 'An order has already been confirmed for {table}. You can continue browsing dishes!',
    close_keep_browsing: 'Close & Keep Browsing',
    back_to_menu: 'Back to Menu',
    portion_label: 'PORTION',
    addons_label: 'ADDONS',
    extra_addons_label: 'EXTRA ADD-ONS',
    item_total: 'Item total',
    confirm_your_order: 'Confirm Your Order',
    placing_order: 'Placing Order...',
    update_your_order: 'Update Your Order',
    updating_order: 'Updating Order...',
    order_placed_success: 'Order Placed Successfully!',
    order_sent_to_restaurant: 'Your order has been sent to the restaurant.',
    order_updated_success: 'Order Updated Successfully!',
    order_updated_sent: 'Your updated order has been synced with the restaurant.',
    order_id_label: 'Order ID',
    order_status_label: 'Order Status',
    placed_at_label: 'Placed At',
    status_pending: 'Pending',
    status_preparing: 'Preparing',
    status_completed: 'Completed',
    status_cancelled: 'Cancelled',
    just_now: 'Just now',

    // Cart Modal (if enabled)
    your_cart: 'YOUR CART',
    empty_cart: 'Your cart is empty',
    kitchen_notes: 'Special Kitchen Notes (e.g. Less spicy, no onions)',
    place_order_now: 'PLACE ORDER NOW',

    // Category translations
    cat_all: 'ALL ITEMS',
    cat_fast_food: 'Fast Food Items',
    cat_smash_burgers: 'Smash Burgers',
    cat_main_course: 'Main Course',
    cat_appetizers: 'Appetizers',
    cat_beverages: 'Beverages',
    cat_drinks: 'Drinks',
    cat_dessert: 'Dessert',
    cat_chinese: 'Chinese',
  },

  bn: {
    // Language Modal
    choose_language: 'Choose your language',
    choose_language_sub: 'আপনার পছন্দের ভাষা বেছে নিন',
    other_languages: 'অন্যান্য ভাষা',
    search_languages: 'ভাষা খুঁজুন',
    continue: 'Continue',

    // Header & Brand
    welcome_guest: 'স্বাগতম, আমাদের সম্মানিত অতিথি',
    location: 'লোকেশন',
    open_in_maps: 'ম্যাপে দেখুন',
    menu: 'মেনু',
    table: 'টেবিল',
    following: 'ফলো করছেন',
    follow: '+ ফলো',
    follow_restaurant: 'রেস্তোরাঁটি ফলো করুন',
    follow_desc: 'অফার ও ডিসকাউন্ট পেতে',
    following_desc: 'আপনি বিশেষ ভিআইপি অফার পাবেন!',

    // Stage & Bottom Card
    details: 'বিস্তারিত',
    limited_deal: 'সীমিত সময়ের অফার',
    view_order_list: 'অর্ডার তালিকা দেখুন',
    order_list_count: '({count})',

    // Menu Modal
    menu_and_specials: 'মেনু ও স্পেশাল',
    more_offers: 'আরও অফার',
    back_to_more_offers: 'আরও অফারে ফিরুন',
    special_offers: 'স্পেশাল অফার',
    sponsored_label: 'স্পন্সরড',
    view_menu: 'মেনু দেখুন',
    explore_offer: 'অফার দেখুন',
    no_more_offers: 'এই মুহূর্তে কোনো সক্রিয় অফার পাওয়া যায়নি।',
    loading_offers: 'রেস্টুরেন্টের অফারগুলো লোড হচ্ছে...',
    featured_specials: 'ফিচার্ড স্পেশাল',
    explore_combo: 'কম্বো দেখুন',
    menu_categories: 'মেনু ক্যাটাগরি',
    all_items: 'সব আইটেম',
    items_available: 'টি আইটেম রয়েছে',
    item_available: 'টি আইটেম রয়েছে',
    scroll_for_more: 'আরও দেখতে স্ক্রোল করুন',

    // Product Details Modal
    combo_includes: 'কম্বোতে যা থাকছে',
    whats_included: 'যা যা অন্তর্ভুক্ত',
    item_total_amount: 'আইটেমের মোট মূল্য',
    add_to_order_list: '+ অর্ডার তালিকায় যোগ করুন',
    update_order_list: 'অর্ডার তালিকা আপডেট করুন',
    portion_size: 'পরিমাণ সাইজ বেছে নিন',
    addons: 'অতিরিক্ত আইটেম (অ্যাড-অন)',
    best_seller: 'বেস্ট সেলার',
    dhamaka_offer: 'ধামাকা অফার',
    weekend_special: 'উইকেন্ড স্পেশাল',

    // Waiter Auto Confirmation Dialog
    ordered_with_waiter_single: 'আপনি কি ওয়েটারের কাছে এই খাবারটি অর্ডার করেছেন?',
    ordered_with_waiter_multi: 'আপনি কি ওয়েটারের কাছে এই খাবারগুলো অর্ডার করেছেন?',
    waiter_prompt_note: 'নিচে একটি উত্তর সিলেক্ট করুন। আপনার মতামত আমাদের সেবার মান বাড়াতে সাহায্য করে! 😊',
    yes_ordered: 'হ্যাঁ, আমি অর্ডার করেছি',
    not_yet_keep_browsing: 'না, এখনো করিনি — মেনু দেখতে থাকুন',

    // Selected Items / Order List Modal
    your_order_list: 'আপনার অর্ডার তালিকা',
    dishes_in_list: '{count}টি খাবার তালিকায় রয়েছে',
    no_items_selected: 'এখনও কোনো খাবার নির্বাচন করা হয়নি',
    no_items_desc: 'আমাদের ডিজিটাল মেনু ঘুরে দেখুন এবং পছন্দের খাবারের "+ অর্ডার তালিকায় যোগ করুন" চাপুন।',
    empty_order_list_title: 'আপনার অর্ডার লিস্ট খালি',
    empty_order_list_desc: 'অর্ডার করতে মেনু থেকে আপনার পছন্দের খাবার যোগ করুন।',
    browse_menu: 'মেনু দেখুন',
    included: 'অন্তর্ভুক্ত',
    like_offer: 'লাইক দিন',
    like_short: 'লাইক',
    share_offer: 'শেয়ার করুন',
    share_short: 'শেয়ার',
    follow_short: 'ফলো করুন',
    offer_copied_toast: 'অফার ও লিংক কপি হয়েছে! শেয়ার করতে পেস্ট করুন।',
    offer_shared_toast: 'অফারটি শেয়ার করা হয়েছে!',
    live_price_summary: 'লাইভ মূল্য বিবরণী',
    subtotal: 'সাবটোটাল',
    vat: 'ভ্যাট',
    service_charge: 'সার্ভিস চার্জ',
    grand_total: 'সর্বমোট মূল্য',
    table_order_confirmed: 'টেবিল অর্ডার কনফার্ম হয়েছে',
    table_confirmed_desc: '{table} এর জন্য ইতিমধ্যে অর্ডার কনফার্ম হয়েছে। আপনি নতুন খাবার ব্রাউজ করতে পারেন!',
    close_keep_browsing: 'বন্ধ করুন ও দেখতে থাকুন',
    back_to_menu: 'মেনুতে ফিরে যান',
    portion_label: 'পরিমাণ',
    addons_label: 'অ্যাড-অন',
    extra_addons_label: 'অতিরিক্ত অ্যাড-অন',
    item_total: 'আইটেম মোট',
    confirm_your_order: 'আপনার অর্ডার নিশ্চিত করুন',
    placing_order: 'অর্ডার পাঠানো হচ্ছে...',
    update_your_order: 'আপনার অর্ডার আপডেট করুন',
    updating_order: 'অর্ডার আপডেট হচ্ছে...',
    order_placed_success: 'অর্ডার সফলভাবে সম্পন্ন হয়েছে!',
    order_sent_to_restaurant: 'আপনার অর্ডারটি রেস্টুরেন্টে পাঠানো হয়েছে।',
    order_updated_success: 'অর্ডার সফলভাবে আপডেট হয়েছে!',
    order_updated_sent: 'আপনার আপডেট করা অর্ডারটি রেস্টুরেন্টে পাঠানো হয়েছে।',
    order_id_label: 'অর্ডার আইডি',
    order_status_label: 'অর্ডার স্ট্যাটাস',
    placed_at_label: 'অর্ডারের সময়',
    status_pending: 'পেন্ডিং',
    status_preparing: 'প্রস্তুত হচ্ছে',
    status_completed: 'সম্পন্ন হয়েছে',
    status_cancelled: 'বাতিল হয়েছে',
    just_now: 'এইমাত্র',

    // Cart Modal (if enabled)
    your_cart: 'আপনার কার্ট',
    empty_cart: 'আপনার কার্ট খালি',
    kitchen_notes: 'বিশেষ কিচেন নোট (যেমন: কম ঝাল, পেঁয়াজ ছাড়া)',
    place_order_now: 'এখনই অর্ডার নিশ্চিত করুন',

    // Category translations
    cat_all: 'সব আইটেম',
    cat_fast_food: 'ফাস্ট ফুড',
    cat_smash_burgers: 'স্ম্যাশ বার্গার',
    cat_main_course: 'মেইন কোর্স',
    cat_appetizers: 'অ্যাপেটাইজার',
    cat_beverages: 'পানীয় ও ড্রিংকস',
    cat_drinks: 'ড্রিংকস',
    cat_dessert: 'ডেজার্ট ও মিষ্টি',
    cat_chinese: 'চাইনিজ',
  },
  ur: {
    choose_language: 'Choose your language',
    choose_language_sub: 'اپنی پسندیدہ زبان منتخب کریں',
    other_languages: 'دیگر زبانیں',
    search_languages: 'زبان تلاش کریں',
    continue: 'جاری رکھیں',
    welcome_guest: 'خوش آمدید، معزز مہمان',
    location: 'لوکیشن',
    open_in_maps: 'میپ پر دیکھیں',
    menu: 'مینو',
    table: 'ٹیبل',
    following: 'فالو کیا گیا',
    follow: '+ فالو',
    follow_restaurant: 'اس ریسٹورنٹ کو فالو کریں',
    follow_desc: 'آفرز اور ڈسکاؤنٹ حاصل کریں',
    following_desc: 'آپ کو خصوصی وی آئی پی آفرز ملیں گی!',
    details: 'تفصیلات',
    limited_deal: 'محدود آفر',
    view_order_list: 'اپنی آرڈر لسٹ دیکھیں',
    menu_and_specials: 'مینو اور اسپیشل',
    more_offers: 'مزید آفرز',
    back_to_more_offers: 'مزید آفرز پر واپس جائیں',
    special_offers: 'خصوصی آفرز',
    sponsored_label: 'اسپانسرڈ',
    view_menu: 'مینو دیکھیں',
    explore_offer: 'آفر دیکھیں',
    no_more_offers: 'اس وقت کوئی فعال آفر دستیاب نہیں ہے۔',
    loading_offers: 'لائیو ریسٹورنٹ آفرز لوڈ ہو رہی ہیں...',
    featured_specials: 'خصوصی آفرز',
    explore_combo: 'کومبو دیکھیں',
    menu_categories: 'مینو کیٹیگریز',
    all_items: 'تمام آئٹمز',
    items_available: 'آئٹمز دستیاب ہیں',
    item_available: 'آئٹم دستیاب ہے',
    scroll_for_more: 'مزید دیکھنے کے لیے اسکرول کریں',
    combo_includes: 'کومبو میں شامل',
    whats_included: 'اس میں کیا شامل ہے',
    item_total_amount: 'آئٹم کی کل رقم',
    add_to_order_list: 'آرڈر لسٹ میں شامل کریں',
    update_order_list: 'آرڈر لسٹ اپڈیٹ کریں',
    portion_size: 'سائز منتخب کریں',
    addons: 'ایڈ آنز',
    best_seller: 'سب سے زیادہ فروخت',
    dhamaka_offer: 'دھماکہ آفر',
    weekend_special: 'ویک اینڈ اسپیشل',
    ordered_with_waiter_single: 'کیا آپ نے ویٹر کو یہ آئٹم آرڈر کر دیا ہے؟',
    ordered_with_waiter_multi: 'کیا آپ نے ویٹر کو یہ آئٹمز آرڈر کر دیے ہیں؟',
    waiter_prompt_note: 'براہ کرم نیچے ایک جواب منتخب کریں۔ آپ کی رائے ہمیں بہتر بنانے میں مدد کرتی ہے! 😊',
    yes_ordered: 'جی ہاں، آرڈر کر دیا',
    not_yet_keep_browsing: 'ابھی نہیں — مینو دیکھتے رہیں',
    your_order_list: 'آپ کی آرڈر لسٹ',
    dishes_in_list: 'آپ کی لسٹ میں {count} ڈشز',
    no_items_selected: 'ابھی کوئی آئٹم منتخب نہیں کیا گیا',
    no_items_desc: 'مینو دیکھیں اور کسی بھی کھانے پر "+ آرڈر لسٹ میں شامل کریں" پر ٹیپ کریں۔',
    empty_order_list_title: 'آپ کی آرڈر لسٹ خالی ہے',
    empty_order_list_desc: 'آرڈر دینے کے لیے مینو سے اپنا پسندیدہ کھانا شامل کریں۔',
    browse_menu: 'مینو دیکھیں',
    included: 'شامل',
    like_offer: 'آفر پسند کریں',
    like_short: 'پسند',
    share_offer: 'آفر شیئر کریں',
    share_short: 'شیئر',
    follow_short: 'فالو کریں',
    offer_copied_toast: 'آفر اور لنک کاپی ہو گیا! شیئر کرنے کے لیے پیسٹ کریں۔',
    offer_shared_toast: 'آفر کامیابی سے شیئر ہو گئی!',
    live_price_summary: 'کل بل کی تفصیل',
    subtotal: 'سب ٹوٹل',
    vat: 'ویٹ',
    service_charge: 'سروس چارج',
    grand_total: 'کل رقم',
    table_order_confirmed: 'ٹیبل آرڈر کنفرم ہو گیا',
    table_confirmed_desc: '{table} کے لیے آرڈر پہلے ہی کنفرم ہو چکا ہے۔ آپ مزید کھانے دیکھ سکتے ہیں!',
    close_keep_browsing: 'بند کریں اور دیکھتے رہیں',
    back_to_menu: 'مینو پر واپس',
    portion_label: 'سائز',
    addons_label: 'ایڈ آنز',
    extra_addons_label: 'اضافی ایڈ آنز',
    item_total: 'آئٹم کل',
    confirm_your_order: 'آرڈر کنفرم کریں',
    placing_order: 'آرڈر بھیجا جا رہا ہے...',
    update_your_order: 'آرڈر اپڈیٹ کریں',
    updating_order: 'آرڈر اپڈیٹ ہو رہا ہے...',
    order_placed_success: 'آرڈر کامیابی سے مکمل ہو گیا!',
    order_sent_to_restaurant: 'آپ کا آرڈر ریسٹورنٹ کو بھیج دیا گیا ہے۔',
    order_updated_success: 'آرڈر کامیابی سے اپڈیٹ ہو گیا!',
    order_updated_sent: 'آپ کا اپڈیٹ شدہ آرڈر ریسٹورنٹ کے ساتھ مطابقت پذیر ہو گیا ہے۔',
    order_id_label: 'آرڈر آئی ڈی',
    order_status_label: 'آرڈر اسٹیٹس',
    placed_at_label: 'آرڈر کا وقت',
    status_pending: 'پینڈنگ',
    status_preparing: 'تیار ہو رہا ہے',
    status_completed: 'مکمل ہو گیا',
    status_cancelled: 'منسوخ',
    just_now: 'ابھی ابھی',
    your_cart: 'آپ کی کارٹ',
    empty_cart: 'آپ کی کارٹ خالی ہے',
    kitchen_notes: 'کچن کے لیے خاص ہدایات (مثلاً کم مرچ)',
    place_order_now: 'ابھی آرڈر کریں',
    cat_all: 'تمام آئٹمز',
    cat_fast_food: 'فاسٹ فوڈ',
    cat_smash_burgers: 'سمیش برگر',
    cat_main_course: 'مین کورس',
    cat_appetizers: 'اسٹارٹرز',
    cat_beverages: 'مشروبات',
    cat_drinks: 'ڈرنکس',
    cat_dessert: 'میٹھا',
    cat_chinese: 'چائنیز',
  },
  ar: {
    choose_language: 'Choose your language',
    choose_language_sub: 'اختر لغتك المفضلة',
    other_languages: 'لغات أخرى',
    search_languages: 'ابحث عن اللغة',
    continue: 'متابعة',
    welcome_guest: 'أهلاً بك، ضيفنا العزيز',
    location: 'الموقع',
    open_in_maps: 'افتح في الخرائط',
    menu: 'القائمة',
    table: 'طاولة',
    following: 'تتابع',
    follow: '+ متابعة',
    follow_restaurant: 'تابع هذا المطعم',
    follow_desc: 'احصل على العروض والخصومات',
    following_desc: 'ستتلقى عروض VIP حصرية!',
    details: 'التفاصيل',
    limited_deal: 'عرض محدود',
    view_order_list: 'عرض قائمة طلباتك',
    menu_and_specials: 'القائمة والعروض',
    more_offers: 'المزيد من العروض',
    back_to_more_offers: 'العودة إلى العروض',
    special_offers: 'عروض خاصة',
    sponsored_label: 'مُموَّل',
    view_menu: 'عرض القائمة',
    explore_offer: 'استكشف العرض',
    no_more_offers: 'لا توجد عروض نشطة متاحة حالياً.',
    loading_offers: 'جاري تحميل عروض المطعم...',
    featured_specials: 'عروض مميزة',
    explore_combo: 'استكشف العرض',
    menu_categories: 'فئات القائمة',
    all_items: 'جميع الأصناف',
    items_available: 'أصناف متوفرة',
    item_available: 'صنف متوفر',
    scroll_for_more: 'مرر للمزيد',
    combo_includes: 'يشمل العرض',
    whats_included: 'ما يتضمنه العرض',
    item_total_amount: 'إجمالي الصنف',
    add_to_order_list: 'أضف إلى قائمة الطلب',
    update_order_list: 'تحديث قائمة الطلب',
    portion_size: 'الحجم',
    addons: 'الإضافات',
    best_seller: 'الأكثر مبيعاً',
    dhamaka_offer: 'عرض مذهل',
    weekend_special: 'عرض نهاية الأسبوع',
    ordered_with_waiter_single: 'هل طلبت هذا الصنف من النادل؟',
    ordered_with_waiter_multi: 'هل طلبت هذه الأصناف من النادل؟',
    waiter_prompt_note: 'يرجى اختيار إجابة أدناه. رأيك يساعدنا على تحسين الخدمة! 😊',
    yes_ordered: 'نعم، طلبت',
    not_yet_keep_browsing: 'ليس بعد — متابعة التصفح',
    your_order_list: 'قائمة طلباتك',
    dishes_in_list: '{count} أطباق في قائمتك',
    no_items_selected: 'لم يتم اختيار أي أصناف بعد',
    no_items_desc: 'تصفح القائمة واضغط على "+ أضف إلى قائمة الطلب".',
    empty_order_list_title: 'قائمة طلباتك فارغة',
    empty_order_list_desc: 'أضف طعامك المفضل من القائمة لتقديم طلب.',
    browse_menu: 'تصفح القائمة',
    included: 'مشمول',
    like_offer: 'إعجاب بالعرض',
    like_short: 'إعجاب',
    share_offer: 'مشاركة العرض',
    share_short: 'مشاركة',
    follow_short: 'متابعة',
    offer_copied_toast: 'تم نسخ العرض والرابط! الصق للمشاركة.',
    offer_shared_toast: 'تمت مشاركة العرض بنجاح!',
    live_price_summary: 'ملخص السعر المباشر',
    subtotal: 'المجموع الفرعي',
    vat: 'الضريبة',
    service_charge: 'رسوم الخدمة',
    grand_total: 'الإجمالي الكلي',
    table_order_confirmed: 'تم تأكيد طلب الطاولة',
    table_confirmed_desc: 'تم تأكيد طلب لـ {table} بالفعل. يمكنك متابعة تصفح الأطباق!',
    close_keep_browsing: 'إغلاق ومتابعة التصفح',
    back_to_menu: 'العودة للقائمة',
    portion_label: 'الحجم',
    addons_label: 'الإضافات',
    extra_addons_label: 'إضافات إضافية',
    item_total: 'إجمالي الصنف',
    confirm_your_order: 'تأكيد الطلب',
    placing_order: 'جاري إرسال الطلب...',
    update_your_order: 'تحديث الطلب',
    updating_order: 'جاري تحديث الطلب...',
    order_placed_success: 'تم تقديم الطلب بنجاح!',
    order_sent_to_restaurant: 'تم إرسال طلبك إلى المطعم.',
    order_updated_success: 'تم تحديث الطلب بنجاح!',
    order_updated_sent: 'تمت مزامنة طلبك المحدث مع المطعم.',
    order_id_label: 'رقم الطلب',
    order_status_label: 'حالة الطلب',
    placed_at_label: 'وقت الطلب',
    status_pending: 'قيد الانتظار',
    status_preparing: 'قيد التحضير',
    status_completed: 'مكتمل',
    status_cancelled: 'ملغي',
    just_now: 'الآن',
    your_cart: 'سلتك',
    empty_cart: 'سلتك فارغة',
    kitchen_notes: 'ملاحظات المطبخ',
    place_order_now: 'اطلب الآن',
    cat_all: 'جميع الأصناف',
    cat_fast_food: 'وجبات سريعة',
    cat_smash_burgers: 'سماش برجر',
    cat_main_course: 'الطبق الرئيسي',
    cat_appetizers: 'المقبلات',
    cat_beverages: 'المشروبات',
    cat_drinks: 'مشروبات',
    cat_dessert: 'الحلويات',
    cat_chinese: 'صيني',
  },
  hi: {
    choose_language: 'Choose your language',
    choose_language_sub: 'अपनी पसंदीदा भाषा चुनें',
    other_languages: 'अन्य भाषाएँ',
    search_languages: 'भाषा खोजें',
    continue: 'आगे बढ़ें',
    welcome_guest: 'स्वागत है, प्रिय अतिथि',
    location: 'लोकेशन',
    open_in_maps: 'मैप में खोलें',
    menu: 'मेनू',
    table: 'टेबल',
    following: 'फ़ॉलो किया गया',
    follow: '+ फ़ॉलो करें',
    follow_restaurant: 'इस रेस्टोरेंट को फ़ॉलो करें',
    follow_desc: 'ऑफ़र और छूट प्राप्त करें',
    following_desc: 'आपको विशेष VIP ऑफ़र मिलेंगे!',
    details: 'विवरण',
    limited_deal: 'सीमित ऑफ़र',
    view_order_list: 'अपनी ऑर्डर सूची देखें',
    menu_and_specials: 'मेनू और स्पेशल',
    more_offers: 'और ऑफ़र',
    back_to_more_offers: 'और ऑफ़र पर वापस',
    special_offers: 'विशेष ऑफ़र',
    sponsored_label: 'प्रायोजित',
    view_menu: 'मेनू देखें',
    explore_offer: 'ऑफ़र देखें',
    no_more_offers: 'इस समय कोई सक्रिय ऑफ़र उपलब्ध नहीं है।',
    loading_offers: 'रेस्टोरेंट ऑफ़र लोड हो रहे हैं...',
    featured_specials: 'विशेष ऑफ़र',
    explore_combo: 'कॉम्बो देखें',
    menu_categories: 'मेनू श्रेणियाँ',
    all_items: 'सभी आइटम',
    items_available: 'आइटम उपलब्ध',
    item_available: 'आइटम उपलब्ध',
    scroll_for_more: 'और देखने के लिए स्क्रॉल करें',
    combo_includes: 'कॉम्बो में शामिल',
    whats_included: 'इसमें क्या शामिल है',
    item_total_amount: 'कुल राशि',
    add_to_order_list: 'ऑर्डर सूची में जोड़ें',
    update_order_list: 'ऑर्डर सूची अपडेट करें',
    portion_size: 'साइज़ चुनें',
    addons: 'ऐड-ऑन',
    best_seller: 'बेस्ट सेलर',
    dhamaka_offer: 'धमाका ऑफ़र',
    weekend_special: 'वीकेंड स्पेशल',
    ordered_with_waiter_single: 'क्या आपने वेटर को यह आइटम ऑर्डर किया है?',
    ordered_with_waiter_multi: 'क्या आपने वेटर को ये आइटम ऑर्डर किए हैं?',
    waiter_prompt_note: 'कृपया नीचे एक उत्तर चुनें। आपकी प्रतिक्रिया हमारी सेवा बेहतर बनाने में मदद करती है! 😊',
    yes_ordered: 'हाँ, ऑर्डर किया है',
    not_yet_keep_browsing: 'अभी नहीं — मेनू देखते रहें',
    your_order_list: 'आपकी ऑर्डर सूची',
    dishes_in_list: 'आपकी सूची में {count} व्यंजन',
    no_items_selected: 'अभी तक कोई आइटम नहीं चुना गया',
    no_items_desc: 'मेनू देखें और किसी भी व्यंजन पर "+ ऑर्डर सूची में जोड़ें" दबाएँ।',
    empty_order_list_title: 'आपकी ऑर्डर सूची खाली है',
    empty_order_list_desc: 'ऑर्डर करने के लिए मेनू से अपना पसंदीदा खाना जोड़ें।',
    browse_menu: 'मेनू देखें',
    included: 'शामिल',
    like_offer: 'ऑफ़र पसंद करें',
    like_short: 'लाइक',
    share_offer: 'ऑफ़र शेयर करें',
    share_short: 'शेयर',
    follow_short: 'फ़ॉलो करें',
    offer_copied_toast: 'ऑफ़र और लिंक कॉपी हो गया! शेयर करने के लिए पेस्ट करें।',
    offer_shared_toast: 'ऑफ़र सफलतापूर्वक शेयर हो गया!',
    live_price_summary: 'लाइव मूल्य सारांश',
    subtotal: 'उप-योग',
    vat: 'वैट',
    service_charge: 'सर्विस चार्ज',
    grand_total: 'कुल योग',
    table_order_confirmed: 'टेबल ऑर्डर कन्फर्म हुआ',
    table_confirmed_desc: '{table} के लिए ऑर्डर पहले ही कन्फर्म हो चुका है। आप आगे भी मेनू देख सकते हैं!',
    close_keep_browsing: 'बंद करें और देखते रहें',
    back_to_menu: 'मेनू पर वापस',
    portion_label: 'साइज़',
    addons_label: 'ऐड-ऑन',
    extra_addons_label: 'अतिरिक्त ऐड-ऑन',
    item_total: 'आइटम कुल',
    confirm_your_order: 'ऑर्डर कन्फर्म करें',
    placing_order: 'ऑर्डर भेजा जा रहा है...',
    update_your_order: 'ऑर्डर अपडेट करें',
    updating_order: 'ऑर्डर अपडेट हो रहा है...',
    order_placed_success: 'ऑर्डर सफलतापूर्वक हो गया!',
    order_sent_to_restaurant: 'आपका ऑर्डर रेस्टोरेंट को भेज दिया गया है।',
    order_updated_success: 'ऑर्डर सफलतापूर्वक अपडेट हो गया!',
    order_updated_sent: 'आपका अपडेट किया गया ऑर्डर रेस्टोरेंट से सिंक हो गया है।',
    order_id_label: 'ऑर्डर आईडी',
    order_status_label: 'ऑर्डर स्थिति',
    placed_at_label: 'ऑर्डर समय',
    status_pending: 'पेंडिंग',
    status_preparing: 'तैयार हो रहा है',
    status_completed: 'पूर्ण',
    status_cancelled: 'रद्द',
    just_now: 'अभी-अभी',
    your_cart: 'आपकी कार्ट',
    empty_cart: 'आपकी कार्ट खाली है',
    kitchen_notes: 'विशेष किचन नोट्स',
    place_order_now: 'अभी ऑर्डर करें',
    cat_all: 'सभी आइटम',
    cat_fast_food: 'फास्ट फूड',
    cat_smash_burgers: 'स्मश बर्गर',
    cat_main_course: 'मुख्य भोजन',
    cat_appetizers: 'स्टार्टर्स',
    cat_beverages: 'पेय पदार्थ',
    cat_drinks: 'ड्रिंक्स',
    cat_dessert: 'मिठाई',
    cat_chinese: 'चाइनीज',
  },
  ms: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Pilih bahasa pilihan anda',
    continue: 'Teruskan',
    welcome_guest: 'Selamat Datang, Tetamu Kami',
    location: 'Lokasi',
    open_in_maps: 'Buka di Peta',
    menu: 'MENU',
    table: 'Meja',
    following: 'MENGIKUTI',
    follow: '+ IKUT',
    follow_restaurant: 'Ikuti restoran ini',
    follow_desc: 'Dapatkan tawaran & diskaun',
    following_desc: 'Anda akan menerima tawaran VIP eksklusif!',
    details: 'Butiran',
    limited_deal: 'Tawaran Terhad',
    view_order_list: 'LIHAT SENARAI PESANAN',
    menu_and_specials: 'Menu & Istimewa',
    more_offers: 'Lagi Tawaran',
    back_to_more_offers: 'Kembali ke Lagi Tawaran',
    special_offers: 'Tawaran Istimewa',
    sponsored_label: 'Ditaja',
    view_menu: 'Lihat Menu',
    explore_offer: 'Lihat Tawaran',
    no_more_offers: 'Tiada tawaran aktif buat masa ini.',
    loading_offers: 'Memuatkan tawaran restoran...',
    featured_specials: 'ISTIMEWA PILIHAN',
    explore_combo: 'Lihat kombo',
    menu_categories: 'Kategori Menu',
    all_items: 'SEMUA ITEM',
    items_available: 'Item tersedia',
    item_available: 'Item tersedia',
    scroll_for_more: 'SKROL UNTUK LAGI',
    combo_includes: 'Kombo termasuk',
    whats_included: 'Apa yang termasuk',
    item_total_amount: 'Jumlah Item',
    add_to_order_list: 'TAMBAH KE SENARAI PESANAN',
    update_order_list: 'KEMAS KINI SENARAI PESANAN',
    portion_size: 'Saiz Hidangan',
    addons: 'Tambahan',
    best_seller: 'TERLARIS',
    dhamaka_offer: 'TAWARAN HEBAT',
    weekend_special: 'ISTIMEWA HUJUNG MINGGU',
    your_order_list: 'SENARAI PESANAN ANDA',
    dishes_in_list: '{count} hidangan dalam senarai anda',
    empty_order_list_title: 'Senarai pesanan anda kosong',
    empty_order_list_desc: 'Tambahkan makanan kegemaran anda dari menu untuk membuat pesanan.',
    browse_menu: 'Lihat Menu',
    included: 'Termasuk',
    like_offer: 'Suka tawaran',
    like_short: 'Suka',
    share_offer: 'Kongsi tawaran',
    share_short: 'Kongsi',
    follow_short: 'Ikut',
    offer_copied_toast: 'Tawaran & pautan disalin! Tampal untuk kongsi.',
    offer_shared_toast: 'Tawaran berjaya dikongsi!',
    live_price_summary: 'Ringkasan Harga Langsung',
    subtotal: 'Subjumlah',
    vat: 'Cukai (VAT)',
    service_charge: 'Caj Perkhidmatan',
    grand_total: 'Jumlah Besar',
    back_to_menu: 'Kembali ke Menu',
    portion_label: 'SAIZ',
    addons_label: 'TAMBAHAN',
    extra_addons_label: 'TAMBAHAN EKSTRA',
    item_total: 'Jumlah item',
    confirm_your_order: 'Sahkan Pesanan Anda',
    placing_order: 'Menghantar Pesanan...',
    update_your_order: 'Kemas Kini Pesanan Anda',
    updating_order: 'Mengemas Kini Pesanan...',
    order_placed_success: 'Pesanan Berjaya Dihantar!',
    order_sent_to_restaurant: 'Pesanan anda telah dihantar ke restoran.',
    order_updated_success: 'Pesanan Berjaya Dikemas Kini!',
    order_updated_sent: 'Pesanan anda yang dikemas kini telah diselaraskan.',
    status_pending: 'Menunggu',
    status_preparing: 'Sedang Disediakan',
    status_completed: 'Selesai',
    status_cancelled: 'Dibatalkan',
    just_now: 'Baru sahaja',
  },
  id: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Pilih bahasa pilihan Anda',
    continue: 'Lanjutkan',
    welcome_guest: 'Selamat Datang, Tamu Kami',
    location: 'Lokasi',
    open_in_maps: 'Buka di Peta',
    menu: 'MENU',
    table: 'Meja',
    following: 'MENGIKUTI',
    follow: '+ IKUTI',
    follow_restaurant: 'Ikuti restoran ini',
    follow_desc: 'Dapatkan promo & diskon',
    following_desc: 'Anda akan menerima penawaran VIP eksklusif!',
    details: 'Detail',
    limited_deal: 'Promo Terbatas',
    view_order_list: 'LIHAT DAFTAR PESANAN',
    menu_and_specials: 'Menu & Spesial',
    more_offers: 'Promo Lainnya',
    back_to_more_offers: 'Kembali ke Promo Lainnya',
    special_offers: 'Promo Spesial',
    sponsored_label: 'Disponsori',
    view_menu: 'Lihat Menu',
    explore_offer: 'Lihat Promo',
    no_more_offers: 'Tidak ada promo aktif saat ini.',
    loading_offers: 'Memuat promo restoran...',
    featured_specials: 'SPESIAL PILIHAN',
    explore_combo: 'Lihat kombo',
    menu_categories: 'Kategori Menu',
    all_items: 'SEMUA ITEM',
    items_available: 'Item tersedia',
    item_available: 'Item tersedia',
    scroll_for_more: 'GULIR UNTUK LAINNYA',
    combo_includes: 'Kombo termasuk',
    whats_included: 'Yang termasuk',
    item_total_amount: 'Total Harga Item',
    add_to_order_list: 'TAMBAH KE DAFTAR PESANAN',
    update_order_list: 'PERBARUI DAFTAR PESANAN',
    portion_size: 'Ukuran Porsi',
    addons: 'Tambahan',
    best_seller: 'TERLARIS',
    dhamaka_offer: 'PROMO SPESIAL',
    weekend_special: 'SPESIAL AKHIR PEKAN',
    your_order_list: 'DAFTAR PESANAN ANDA',
    dishes_in_list: '{count} menu di daftar Anda',
    empty_order_list_title: 'Daftar pesanan Anda kosong',
    empty_order_list_desc: 'Tambahkan makanan favorit Anda dari menu untuk memesan.',
    browse_menu: 'Lihat Menu',
    included: 'Termasuk',
    like_offer: 'Sukai promo',
    like_short: 'Suka',
    share_offer: 'Bagikan promo',
    share_short: 'Bagikan',
    follow_short: 'Ikuti',
    offer_copied_toast: 'Promo & tautan disalin! Tempel untuk berbagi.',
    offer_shared_toast: 'Promo berhasil dibagikan!',
    live_price_summary: 'Ringkasan Harga Langsung',
    subtotal: 'Subtotal',
    vat: 'Pajak (VAT)',
    service_charge: 'Biaya Layanan',
    grand_total: 'Total Keseluruhan',
    back_to_menu: 'Kembali ke Menu',
    portion_label: 'PORSI',
    addons_label: 'TAMBAHAN',
    extra_addons_label: 'TAMBAHAN EKSTRA',
    item_total: 'Total item',
    confirm_your_order: 'Konfirmasi Pesanan Anda',
    placing_order: 'Mengirim Pesanan...',
    update_your_order: 'Perbarui Pesanan Anda',
    updating_order: 'Memperbarui Pesanan...',
    order_placed_success: 'Pesanan Berhasil Dibuat!',
    order_sent_to_restaurant: 'Pesanan Anda telah dikirim ke restoran.',
    order_updated_success: 'Pesanan Berhasil Diperbarui!',
    order_updated_sent: 'Pesanan terbaru Anda telah disinkronkan.',
    status_pending: 'Menunggu',
    status_preparing: 'Sedang Disiapkan',
    status_completed: 'Selesai',
    status_cancelled: 'Dibatalkan',
    just_now: 'Baru saja',
  },
  tr: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Tercih ettiğiniz dili seçin',
    continue: 'Devam Et',
    welcome_guest: 'Hoş Geldiniz, Değerli Misafirimiz',
    location: 'Konum',
    open_in_maps: 'Haritada Aç',
    menu: 'MENÜ',
    table: 'Masa',
    following: 'TAKİP EDİLİYOR',
    follow: '+ TAKİP ET',
    follow_restaurant: 'Bu restoranı takip et',
    follow_desc: 'Fırsat ve indirimlerden yararlanın',
    following_desc: 'Özel VIP fırsatları alacaksınız!',
    details: 'Detaylar',
    limited_deal: 'Sınırlı Fırsat',
    view_order_list: 'SİPARİŞ LİSTESİNİ GÖR',
    menu_and_specials: 'Menü ve Fırsatlar',
    more_offers: 'Daha Fazla Fırsat',
    back_to_more_offers: 'Fırsatlara Dön',
    special_offers: 'Özel Fırsatlar',
    sponsored_label: 'Sponsorlu',
    view_menu: 'Menüyü Gör',
    explore_offer: 'Fırsatı İncele',
    no_more_offers: 'Şu anda aktif fırsat bulunmamaktadır.',
    loading_offers: 'Restoran fırsatları yükleniyor...',
    featured_specials: 'ÖNE ÇIKAN FIRSATLAR',
    explore_combo: 'Menüyü incele',
    menu_categories: 'Menü Kategorileri',
    all_items: 'TÜM ÜRÜNLER',
    items_available: 'Ürün mevcut',
    item_available: 'Ürün mevcut',
    scroll_for_more: 'DAHA FAZLASI İÇİN KAYDIRIN',
    combo_includes: 'Menü içeriği',
    whats_included: 'İçindekiler',
    item_total_amount: 'Ürün Toplamı',
    add_to_order_list: 'SİPARİŞ LİSTESİNE EKLE',
    update_order_list: 'SİPARİŞ LİSTESİNİ GÜNCELLE',
    portion_size: 'Porsiyon Boyutu',
    addons: 'Ekstralar',
    best_seller: 'EN ÇOK SATAN',
    dhamaka_offer: 'BÜYÜK FIRSAT',
    weekend_special: 'HAFTA SONU ÖZEL',
    your_order_list: 'SİPARİŞ LİSTENİZ',
    dishes_in_list: 'Listenizde {count} ürün',
    empty_order_list_title: 'Sipariş listeniz boş',
    empty_order_list_desc: 'Sipariş vermek için menüden favori yemeğinizi ekleyin.',
    browse_menu: 'Menüyü İncele',
    included: 'Dahil',
    like_offer: 'Beğen',
    like_short: 'Beğen',
    share_offer: 'Paylaş',
    share_short: 'Paylaş',
    follow_short: 'Takip Et',
    offer_copied_toast: 'Fırsat ve bağlantı kopyalandı!',
    offer_shared_toast: 'Fırsat başarıyla paylaşıldı!',
    live_price_summary: 'Canlı Fiyat Özeti',
    subtotal: 'Ara Toplam',
    vat: 'KDV',
    service_charge: 'Servis Ücreti',
    grand_total: 'Genel Toplam',
    back_to_menu: 'Menüye Dön',
    portion_label: 'PORSİYON',
    addons_label: 'EKSTRALAR',
    extra_addons_label: 'EKSTRA SEÇENEKLER',
    item_total: 'Ürün toplamı',
    confirm_your_order: 'Siparişi Onayla',
    placing_order: 'Sipariş Gönderiliyor...',
    update_your_order: 'Siparişi Güncelle',
    updating_order: 'Sipariş Güncelleniyor...',
    status_pending: 'Beklemede',
    status_preparing: 'Hazırlanıyor',
    status_completed: 'Tamamlandı',
    status_cancelled: 'İptal Edildi',
    just_now: 'Şimdi',
  },
  es: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Elige tu idioma preferido',
    continue: 'Continuar',
    welcome_guest: 'Bienvenido, Estimado Invitado',
    location: 'Ubicación',
    open_in_maps: 'Abrir en Mapas',
    menu: 'MENÚ',
    table: 'Mesa',
    following: 'SIGUIENDO',
    follow: '+ SEGUIR',
    follow_restaurant: 'Sigue este restaurante',
    follow_desc: 'Obtén ofertas y descuentos',
    following_desc: '¡Recibirás ofertas VIP exclusivas!',
    details: 'Detalles',
    limited_deal: 'Oferta Limitada',
    view_order_list: 'VER LISTA DE PEDIDO',
    menu_and_specials: 'Menú y Especiales',
    more_offers: 'Más Ofertas',
    back_to_more_offers: 'Volver a Ofertas',
    special_offers: 'Ofertas Especiales',
    sponsored_label: 'Patrocinado',
    view_menu: 'Ver Menú',
    explore_offer: 'Ver Oferta',
    no_more_offers: 'No hay ofertas activas en este momento.',
    loading_offers: 'Cargando ofertas...',
    featured_specials: 'ESPECIALES DESTACADOS',
    explore_combo: 'Explorar combo',
    menu_categories: 'Categorías del Menú',
    all_items: 'TODOS LOS PLATOS',
    items_available: 'Platos disponibles',
    item_available: 'Plato disponible',
    scroll_for_more: 'DESLIZA PARA MÁS',
    combo_includes: 'El combo incluye',
    whats_included: 'Qué incluye',
    item_total_amount: 'Total del plato',
    add_to_order_list: 'AÑADIR AL PEDIDO',
    update_order_list: 'ACTUALIZAR PEDIDO',
    portion_size: 'Tamaño',
    addons: 'Extras',
    best_seller: 'MÁS VENDIDO',
    your_order_list: 'TU LISTA DE PEDIDO',
    dishes_in_list: '{count} plato(s) en tu lista',
    empty_order_list_title: 'Tu lista de pedido está vacía',
    empty_order_list_desc: 'Agrega tu comida favorita del menú para realizar un pedido.',
    browse_menu: 'Explorar Menú',
    included: 'Incluido',
    like_short: 'Me gusta',
    share_short: 'Compartir',
    follow_short: 'Seguir',
    live_price_summary: 'Resumen de Precios',
    subtotal: 'Subtotal',
    vat: 'IVA',
    service_charge: 'Cargo por Servicio',
    grand_total: 'Total General',
    back_to_menu: 'Volver al Menú',
    portion_label: 'PORCIÓN',
    addons_label: 'EXTRAS',
    extra_addons_label: 'EXTRAS ADICIONALES',
    item_total: 'Total plato',
    confirm_your_order: 'Confirmar Pedido',
    update_your_order: 'Actualizar Pedido',
    status_pending: 'Pendiente',
    status_preparing: 'Preparando',
    status_completed: 'Completado',
    status_cancelled: 'Cancelado',
    just_now: 'Ahora mismo',
  },
  fr: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Choisissez votre langue préférée',
    continue: 'Continuer',
    welcome_guest: 'Bienvenue, Cher Client',
    location: 'Emplacement',
    open_in_maps: 'Ouvrir dans Maps',
    menu: 'MENU',
    table: 'Table',
    following: 'ABONNÉ',
    follow: '+ SUIVRE',
    follow_restaurant: 'Suivre ce restaurant',
    follow_desc: 'Recevez offres et réductions',
    following_desc: 'Vous recevrez des offres VIP exclusives !',
    details: 'Détails',
    limited_deal: 'Offre Limitée',
    view_order_list: 'VOIR MA COMMANDE',
    menu_and_specials: 'Menu & Spécialités',
    more_offers: "Plus d'offres",
    back_to_more_offers: 'Retour aux offres',
    special_offers: 'Offres Spéciales',
    sponsored_label: 'Sponsorisé',
    view_menu: 'Voir le Menu',
    explore_offer: "Voir l'offre",
    no_more_offers: 'Aucune offre active pour le moment.',
    loading_offers: 'Chargement des offres...',
    featured_specials: 'SPÉCIALITÉS DU CHEF',
    explore_combo: 'Voir le combo',
    menu_categories: 'Catégories du Menu',
    all_items: 'TOUS LES PLATS',
    items_available: 'Plats disponibles',
    item_available: 'Plat disponible',
    scroll_for_more: 'DÉFILER POUR PLUS',
    combo_includes: 'Le combo inclut',
    whats_included: 'Inclus',
    item_total_amount: 'Total du plat',
    add_to_order_list: 'AJOUTER À LA COMMANDE',
    update_order_list: 'METTRE À JOUR',
    portion_size: 'Portion',
    addons: 'Suppléments',
    best_seller: 'MEILLEURE VENTE',
    your_order_list: 'VOTRE COMMANDE',
    dishes_in_list: '{count} plat(s) dans votre liste',
    empty_order_list_title: 'Votre liste est vide',
    empty_order_list_desc: 'Ajoutez vos plats préférés depuis le menu pour commander.',
    browse_menu: 'Parcourir le Menu',
    included: 'Inclus',
    like_short: "J'aime",
    share_short: 'Partager',
    follow_short: 'Suivre',
    live_price_summary: 'Résumé des Prix',
    subtotal: 'Sous-total',
    vat: 'TVA',
    service_charge: 'Frais de Service',
    grand_total: 'Total Général',
    back_to_menu: 'Retour au Menu',
    portion_label: 'PORTION',
    addons_label: 'SUPPLÉMENTS',
    extra_addons_label: 'SUPPLÉMENTS EXTRA',
    item_total: 'Total plat',
    confirm_your_order: 'Confirmer la Commande',
    update_your_order: 'Mettre à jour la Commande',
    status_pending: 'En attente',
    status_preparing: 'En préparation',
    status_completed: 'Terminé',
    status_cancelled: 'Annulé',
    just_now: "À l'instant",
  },
  de: {
    choose_language: 'Choose your language',
    choose_language_sub: 'Wählen Sie Ihre bevorzugte Sprache',
    continue: 'Weiter',
    welcome_guest: 'Willkommen, Lieber Gast',
    location: 'Standort',
    open_in_maps: 'In Karten öffnen',
    menu: 'MENÜ',
    table: 'Tisch',
    following: 'FOLGE ICH',
    follow: '+ FOLGEN',
    follow_restaurant: 'Diesem Restaurant folgen',
    follow_desc: 'Angebote & Rabatte erhalten',
    details: 'Details',
    limited_deal: 'Begrenztes Angebot',
    view_order_list: 'BESTELLLISTE ANSEHEN',
    menu_and_specials: 'Menü & Specials',
    more_offers: 'Mehr Angebote',
    special_offers: 'Sonderangebote',
    sponsored_label: 'Gesponsert',
    view_menu: 'Menü ansehen',
    explore_offer: 'Angebot ansehen',
    no_more_offers: 'Derzeit keine aktiven Angebote verfügbar.',
    featured_specials: 'HIGHLIGHTS',
    explore_combo: 'Combo ansehen',
    menu_categories: 'Menü-Kategorien',
    all_items: 'ALLE GERICHTE',
    items_available: 'Gerichte verfügbar',
    item_available: 'Gericht verfügbar',
    scroll_for_more: 'FÜR MEHR SCROLLEN',
    combo_includes: 'Combo beinhaltet',
    item_total_amount: 'Gesamtbetrag',
    add_to_order_list: 'ZUR BESTELLUNG HINZUFÜGEN',
    update_order_list: 'BESTELLUNG AKTUALISIEREN',
    portion_size: 'Portionsgröße',
    addons: 'Extras',
    your_order_list: 'IHRE BESTELLLISTE',
    dishes_in_list: '{count} Gericht(e) auf Ihrer Liste',
    empty_order_list_title: 'Ihre Bestellliste ist leer',
    empty_order_list_desc: 'Fügen Sie Ihr Lieblingsessen aus dem Menü hinzu.',
    browse_menu: 'Menü durchsuchen',
    included: 'Inklusive',
    like_short: 'Gefällt mir',
    share_short: 'Teilen',
    follow_short: 'Folgen',
    live_price_summary: 'Preisübersicht',
    subtotal: 'Zwischensumme',
    vat: 'MwSt.',
    service_charge: 'Servicegebühr',
    grand_total: 'Gesamtsumme',
    back_to_menu: 'Zurück zum Menü',
    confirm_your_order: 'Bestellung bestätigen',
    update_your_order: 'Bestellung aktualisieren',
    just_now: 'Gerade eben',
  },
  zh: {
    choose_language: 'Choose your language',
    choose_language_sub: '选择您偏好的语言',
    continue: '继续',
    welcome_guest: '欢迎光临，尊贵的客人',
    location: '位置',
    open_in_maps: '在地图中打开',
    menu: '菜单',
    table: '桌号',
    following: '已关注',
    follow: '+ 关注',
    follow_restaurant: '关注此餐厅',
    follow_desc: '获取优惠与折扣',
    details: '详情',
    limited_deal: '限时优惠',
    view_order_list: '查看点餐清单',
    menu_and_specials: '菜单与特惠',
    more_offers: '更多优惠',
    special_offers: '特别优惠',
    sponsored_label: '赞助',
    view_menu: '查看菜单',
    explore_offer: '查看优惠',
    no_more_offers: '目前暂无有效优惠。',
    featured_specials: '特色推荐',
    explore_combo: '查看套餐',
    menu_categories: '菜单分类',
    all_items: '全部菜品',
    items_available: '道菜品可选',
    item_available: '道菜品可选',
    scroll_for_more: '向下滑动查看更多',
    combo_includes: '套餐包含',
    item_total_amount: '菜品总价',
    add_to_order_list: '加入点餐清单',
    update_order_list: '更新点餐清单',
    portion_size: '份量大小',
    addons: '加料',
    your_order_list: '您的点餐清单',
    dishes_in_list: '清单中有 {count} 道菜',
    empty_order_list_title: '您的点餐清单为空',
    empty_order_list_desc: '请从菜单中添加您喜欢的菜品以下单。',
    browse_menu: '浏览菜单',
    included: '已包含',
    like_short: '点赞',
    share_short: '分享',
    follow_short: '关注',
    live_price_summary: '价格明细',
    subtotal: '小计',
    vat: '税费',
    service_charge: '服务费',
    grand_total: '总计',
    back_to_menu: '返回菜单',
    confirm_your_order: '确认下单',
    update_your_order: '更新订单',
    just_now: '刚刚',
  },
  th: {
    choose_language: 'Choose your language',
    choose_language_sub: 'เลือกภาษาที่คุณต้องการ',
    continue: 'ดำเนินการต่อ',
    welcome_guest: 'ยินดีต้อนรับ แขกผู้มีเกียรติ',
    location: 'ที่ตั้ง',
    open_in_maps: 'เปิดในแผนที่',
    menu: 'เมนู',
    table: 'โต๊ะ',
    following: 'กำลังติดตาม',
    follow: '+ ติดตาม',
    follow_restaurant: 'ติดตามร้านอาหารนี้',
    follow_desc: 'รับข้อเสนอและส่วนลด',
    details: 'รายละเอียด',
    limited_deal: 'ดีลจำกัดเวลา',
    view_order_list: 'ดูรายการสั่งอาหาร',
    menu_and_specials: 'เมนูและโปรโมชั่น',
    more_offers: 'โปรโมชั่นเพิ่มเติม',
    special_offers: 'ข้อเสนอพิเศษ',
    sponsored_label: 'สนับสนุน',
    view_menu: 'ดูเมนู',
    explore_offer: 'ดูโปรโมชั่น',
    no_more_offers: 'ยังไม่มีโปรโมชั่นในขณะนี้',
    featured_specials: 'เมนูแนะนำพิเศษ',
    explore_combo: 'ดูชุดคอมโบ',
    menu_categories: 'หมวดหมู่เมนู',
    all_items: 'รายการทั้งหมด',
    items_available: 'รายการ',
    item_available: 'รายการ',
    scroll_for_more: 'เลื่อนเพื่อดูเพิ่มเติม',
    combo_includes: 'ในชุดประกอบด้วย',
    item_total_amount: 'ราคารวม',
    add_to_order_list: 'เพิ่มลงรายการสั่ง',
    update_order_list: 'อัปเดตรายการสั่ง',
    portion_size: 'ขนาด',
    addons: 'เพิ่มเติม',
    your_order_list: 'รายการสั่งอาหารของคุณ',
    dishes_in_list: '{count} รายการในลิสต์ของคุณ',
    empty_order_list_title: 'รายการสั่งอาหารของคุณว่างเปล่า',
    empty_order_list_desc: 'เพิ่มอาหารจานโปรดจากเมนูเพื่อสั่งอาหาร',
    browse_menu: 'ดูเมนูอาหาร',
    included: 'รวมอยู่ด้วย',
    like_short: 'ถูกใจ',
    share_short: 'แชร์',
    follow_short: 'ติดตาม',
    live_price_summary: 'สรุปราคา',
    subtotal: 'ยอดรวมย่อย',
    vat: 'ภาษี',
    service_charge: 'ค่าบริการ',
    grand_total: 'ยอดรวมทั้งหมด',
    back_to_menu: 'กลับไปที่เมนู',
    confirm_your_order: 'ยืนยันคำสั่งซื้อ',
    update_your_order: 'อัปเดตคำสั่งซื้อ',
    just_now: 'เมื่อสักครู่',
  },
  ne: {
    choose_language: 'Choose your language',
    choose_language_sub: 'आफ्नो मनपर्ने भाषा छान्नुहोस्',
    continue: 'अगाडि बढ्नुहोस्',
    welcome_guest: 'स्वागत छ, आदरणीय अतिथि',
    location: 'स्थान',
    open_in_maps: 'नक्सामा हेर्नुहोस्',
    menu: 'मेनु',
    table: 'टेबल',
    following: 'फलो गरिएको',
    follow: '+ फलो',
    follow_restaurant: 'यो रेस्टुरेन्ट फलो गर्नुहोस्',
    follow_desc: 'अफर र छुट पाउनुहोस्',
    details: 'विवरण',
    limited_deal: 'सीमित अफर',
    view_order_list: 'अर्डर सूची हेर्नुहोस्',
    menu_and_specials: 'मेनु र विशेष',
    more_offers: 'थप अफरहरू',
    special_offers: 'विशेष अफरहरू',
    sponsored_label: 'प्रायोजित',
    view_menu: 'मेनु हेर्नुहोस्',
    explore_offer: 'अफर हेर्नुहोस्',
    no_more_offers: 'अहिले कुनै सक्रिय अफर उपलब्ध छैन।',
    featured_specials: 'विशेष परिकारहरू',
    explore_combo: 'कम्बो हेर्नुहोस्',
    menu_categories: 'मेनु वर्गहरू',
    all_items: 'सबै परिकार',
    items_available: 'परिकार उपलब्ध',
    item_available: 'परिकार उपलब्ध',
    scroll_for_more: 'थप हेर्न स्क्रोल गर्नुहोस्',
    combo_includes: 'कम्बोमा समावेश',
    item_total_amount: 'जम्मा रकम',
    add_to_order_list: 'अर्डर सूचीमा थप्नुहोस्',
    update_order_list: 'अर्डर सूची अपडेट गर्नुहोस्',
    portion_size: 'साइज',
    addons: 'थप परिकार',
    your_order_list: 'तपाईंको अर्डर सूची',
    dishes_in_list: 'तपाईंको सूचीमा {count} परिकार',
    empty_order_list_title: 'तपाईंको अर्डर सूची खाली छ',
    empty_order_list_desc: 'अर्डर गर्न मेनुबाट आफ्नो मनपर्ने खाना थप्नुहोस्।',
    browse_menu: 'मेनु हेर्नुहोस्',
    included: 'समावेश',
    like_short: 'मनपर्यो',
    share_short: 'सेयर',
    follow_short: 'फलो गर्नुहोस्',
    live_price_summary: 'मूल्य विवरण',
    subtotal: 'उप-जम्मा',
    vat: 'भ्याट',
    service_charge: 'सेवा शुल्क',
    grand_total: 'कुल जम्मा',
    back_to_menu: 'मेनुमा फर्कनुहोस्',
    confirm_your_order: 'अर्डर पक्का गर्नुहोस्',
    update_your_order: 'अर्डर अपडेट गर्नुहोस्',
    just_now: 'भर्खरै',
  },
  ta: {
    choose_language: 'Choose your language',
    choose_language_sub: 'உங்கள் விருப்பமான மொழியைத் தேர்ந்தெடுக்கவும்',
    continue: 'தொடரவும்',
    welcome_guest: 'நல்வரவு, அன்பான விருந்தினர்',
    location: 'இடம்',
    open_in_maps: 'வரைபடத்தில் திறக்கவும்',
    menu: 'பட்டியல்',
    table: 'மேசை',
    following: 'பின்தொடர்கிறீர்கள்',
    follow: '+ பின்தொடர்',
    follow_restaurant: 'இந்த உணவகத்தை பின்தொடரவும்',
    follow_desc: 'சலுகைகள் & தள்ளுபடிகளைப் பெறுங்கள்',
    details: 'விவரங்கள்',
    limited_deal: 'வரையறுக்கப்பட்ட சலுகை',
    view_order_list: 'ஆர்டர் பட்டியலைப் பார்க்கவும்',
    menu_and_specials: 'பட்டியல் & சிறப்பு',
    more_offers: 'மேலும் சலுகைகள்',
    special_offers: 'சிறப்பு சலுகைகள்',
    sponsored_label: 'விளம்பரம்',
    view_menu: 'பட்டியல் காண்க',
    explore_offer: 'சலுகையைப் பார்',
    no_more_offers: 'தற்போது செயலில் உள்ள சலுகைகள் இல்லை.',
    featured_specials: 'சிறப்பு சலுகைகள்',
    explore_combo: 'காம்போ காண்க',
    menu_categories: 'பட்டியல் வகைகள்',
    all_items: 'அனைத்து உணவுகள்',
    items_available: 'உணவுகள் உள்ளன',
    item_available: 'உணவு உள்ளது',
    scroll_for_more: 'மேலும் பார்க்க உருட்டவும்',
    combo_includes: 'காம்போவில் உள்ளவை',
    item_total_amount: 'மொத்த தொகை',
    add_to_order_list: 'ஆர்டர் பட்டியலில் சேர்',
    update_order_list: 'பட்டியலைப் புதுப்பி',
    portion_size: 'அளவு',
    addons: 'கூடுதல்',
    your_order_list: 'உங்கள் ஆர்டர் பட்டியல்',
    dishes_in_list: 'பட்டியலில் {count} உணவுகள்',
    empty_order_list_title: 'உங்கள் ஆர்டர் பட்டியல் காலியாக உள்ளது',
    empty_order_list_desc: 'ஆர்டர் செய்ய பட்டியலிலிருந்து உங்களுக்குப் பிடித்த உணவைச் சேர்க்கவும்.',
    browse_menu: 'பட்டியல் காண்க',
    included: 'இணைக்கப்பட்டது',
    like_short: 'விருப்பம்',
    share_short: 'பகிர்',
    follow_short: 'பின்தொடர்',
    live_price_summary: 'விலை விவரம்',
    subtotal: 'கூட்டுத்தொகை',
    vat: 'வரி (VAT)',
    service_charge: 'சேவைக் கட்டணம்',
    grand_total: 'மொத்த தொகை',
    back_to_menu: 'பட்டியலுக்குத் திரும்பு',
    confirm_your_order: 'ஆர்டரை உறுதி செய்',
    update_your_order: 'ஆர்டரைப் புதுப்பி',
    just_now: 'இப்போது',
  }
};

/**
 * Helper to translate a key into the target language.
 * Falls back to English if the translation is missing.
 */
export const t = (key, lang = 'en', params = {}) => {
  const targetDict = translations[lang] || translations.en;
  let text = targetDict[key] || translations.en[key] || key;

  if (params && typeof params === 'object') {
    Object.keys(params).forEach(paramKey => {
      text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), params[paramKey]);
    });
  }

  return text;
};

/**
 * Helper to convert English digits to Bengali digits
 */
export const toBengaliDigits = (num) => {
  if (num === null || num === undefined) return '';
  const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(num).replace(/[0-9]/g, (d) => bengaliDigits[Number(d)]);
};

/**
 * Formats and localizes badge texts (e.g. "14% OFF", "FLAT ৳10 OFF", "BEST SELLER")
 */
export const formatBadgeText = (badgeText, lang = 'en') => {
  if (!badgeText) return '';
  if (lang === 'en') return badgeText;

  // Percentage OFF e.g. "14% OFF", "20% OFF"
  const pctMatch = badgeText.match(/^(\d+)%\s*OFF$/i);
  if (pctMatch) {
    const pct = pctMatch[1];
    const pctTemplates = {
      bn: `${toBengaliDigits(pct)}% ছাড়`,
      ur: `${pct}% چھوٹ`,
      hi: `${pct}% छूट`,
      ar: `خصم ${pct}%`,
      ms: `DISKAUN ${pct}%`,
      id: `DISKON ${pct}%`,
      tr: `%${pct} İNDİRİM`,
      es: `${pct}% DTO.`,
      fr: `-${pct}%`,
      de: `${pct}% RABATT`,
      zh: `${pct}% 折扣`,
      th: `ลด ${pct}%`,
      ne: `${pct}% छुट`,
      ta: `${pct}% தள்ளுபடி`,
    };
    return pctTemplates[lang] || badgeText;
  }

  // Flat discount e.g. "FLAT ৳10 OFF", "FLAT $5 OFF"
  const flatMatch = badgeText.match(/^FLAT\s+(.+)\s+OFF$/i);
  if (flatMatch) {
    const rawAmount = flatMatch[1];
    const bnAmount = rawAmount.replace(/[0-9]/g, (d) => toBengaliDigits(d));
    const flatTemplates = {
      bn: `ফ্ল্যাট ${bnAmount} ছাড়`,
      ur: `فلیٹ ${rawAmount} چھوٹ`,
      hi: `फ्लैट ${rawAmount} छूट`,
      ar: `خصم ${rawAmount}`,
      ms: `DISKAUN ${rawAmount}`,
      id: `DISKON ${rawAmount}`,
      tr: `${rawAmount} İNDİRİM`,
      es: `${rawAmount} DTO.`,
      fr: `-${rawAmount}`,
      de: `${rawAmount} RABATT`,
      zh: `立减 ${rawAmount}`,
      th: `ลด ${rawAmount}`,
      ne: `फ्ल्याट ${rawAmount} छुट`,
      ta: `${rawAmount} தள்ளுபடி`,
    };
    return flatTemplates[lang] || badgeText;
  }

  // Standard promotional badges
  const lower = badgeText.trim().toLowerCase();
  const badgeMap = {
    'best seller': {
      bn: 'বেস্ট সেলার', ur: 'سب سے زیادہ فروخت', hi: 'बेस्ट सेलर', ar: 'الأكثر مبيعاً',
      ms: 'TERLARIS', id: 'TERLARIS', tr: 'EN ÇOK SATAN', es: 'MÁS VENDIDO',
      fr: 'MEILLEURE VENTE', de: 'BESTSELLER', zh: '热销爆款', th: 'ขายดี', ne: 'बेस्ट सेलर', ta: 'சிறந்த விற்பனை'
    },
    'best selling': {
      bn: 'বেস্ট সেলার', ur: 'سب سے زیادہ فروخت', hi: 'बेस्ट सेलर', ar: 'الأكثر مبيعاً',
      ms: 'TERLARIS', id: 'TERLARIS', tr: 'EN ÇOK SATAN', es: 'MÁS VENDIDO',
      fr: 'MEILLEURE VENTE', de: 'BESTSELLER', zh: '热销爆款', th: 'ขายดี', ne: 'बेस्ट सेलर', ta: 'சிறந்த விற்பனை'
    },
    'chef special': {
      bn: 'শেফ স্পেশাল', ur: 'شیف اسپیشل', hi: 'शेफ़ स्पेशल', ar: 'طبق الشيف',
      ms: 'ISTIMEWA CHEF', id: 'SPESIAL KOKI', tr: 'ŞEFİN ÖZELİ', es: 'ESPECIAL DEL CHEF',
      fr: 'SPÉCIALITÉ DU CHEF', de: 'CHEF-SPEZIAL', zh: '主厨推荐', th: 'เมนูพิเศษเชฟ', ne: 'सेफ स्पेशल', ta: 'சமையல்காரர் சிறப்பு'
    },
    'dhamaka offer': {
      bn: 'ধামাকা অফার', ur: 'دھماکہ آفر', hi: 'धमाका ऑफ़र', ar: 'عرض مذهل',
      ms: 'TAWARAN HEBAT', id: 'PROMO HEBAT', tr: 'BÜYÜK FIRSAT', es: 'GRAN OFERTA',
      fr: 'OFFRE CHOC', de: 'TOP-ANGEBOT', zh: '超值特惠', th: 'โปรแรง', ne: 'धमाका अफर', ta: 'அதிரடி சலுகை'
    },
    'weekend special': {
      bn: 'উইকেন্ড স্পেশাল', ur: 'ویک اینڈ اسپیشل', hi: 'वीकेंड स्पेशल', ar: 'عرض نهاية الأسبوع',
      ms: 'ISTIMEWA HUJUNG MINGGU', id: 'SPESIAL AKHIR PEKAN', tr: 'HAFTA SONU ÖZEL', es: 'ESPECIAL FIN DE SEMANA',
      fr: 'SPÉCIAL WEEK-END', de: 'WOCHENEND-SPECIAL', zh: '周末特惠', th: 'พิเศษสุดสัปดาห์', ne: 'विकएन्ड स्पेशल', ta: 'வார இறுதி சிறப்பு'
    },
    'new': {
      bn: 'নতুন', ur: 'نیا', hi: 'नया', ar: 'جديد',
      ms: 'BARU', id: 'BARU', tr: 'YENİ', es: 'NUEVO',
      fr: 'NOUVEAU', de: 'NEU', zh: '新品', th: 'ใหม่', ne: 'नयाँ', ta: 'புதியது'
    },
    'popular': {
      bn: 'জনপ্রিয়', ur: 'مقبول', hi: 'लोकप्रिय', ar: 'شائع',
      ms: 'POPULAR', id: 'POPULER', tr: 'POPÜLER', es: 'POPULAR',
      fr: 'POPULAIRE', de: 'BELIEBT', zh: '人气推荐', th: 'ยอดนิยม', ne: 'लोकप्रिय', ta: 'பிரபலமானது'
    },
    'limited deal': {
      bn: 'সীমিত অফার', ur: 'محدود آفر', hi: 'सीमित ऑफ़र', ar: 'عرض محدود',
      ms: 'TAWARAN TERHAD', id: 'PROMO TERBATAS', tr: 'SINIRLI FIRSAT', es: 'OFERTA LIMITADA',
      fr: 'OFFRE LIMITÉE', de: 'BEGRENZTES ANGEBOT', zh: '限时优惠', th: 'ดีลจำกัดเวลา', ne: 'सीमित अफर', ta: 'வரையறுக்கப்பட்ட சலுகை'
    }
  };

  if (badgeMap[lower] && badgeMap[lower][lang]) {
    return badgeMap[lower][lang];
  }

  return badgeText;
};

/**
 * Translates or localizes food dish titles when browsing in Bengali / Native Language
 */
export const translateFoodTitle = (foodOrTitle, lang = 'en') => {
  if (!foodOrTitle) return '';
  const isObj = typeof foodOrTitle === 'object' && foodOrTitle !== null;
  const defaultTitle = isObj
    ? (foodOrTitle.title || foodOrTitle.name || '')
    : String(foodOrTitle);

  if (lang === 'en') return defaultTitle;

  // 1. If explicit native or Bengali name exists on the food object, ALWAYS prioritize it
  if (isObj) {
    if (lang === 'bn' && (foodOrTitle.featuredOffer?.title_bn || foodOrTitle.featuredOffer?.title_native)) {
      return foodOrTitle.featuredOffer.title_bn || foodOrTitle.featuredOffer.title_native;
    }
    if (lang === 'bn' && (foodOrTitle.title_bn || foodOrTitle.name_bn || foodOrTitle.promoTitle_bn)) {
      return foodOrTitle.title_bn || foodOrTitle.name_bn || foodOrTitle.promoTitle_bn;
    }
    if (foodOrTitle.name_native || foodOrTitle.title_native) {
      return foodOrTitle.name_native || foodOrTitle.title_native;
    }
    if (foodOrTitle.customizable?.title_bn || foodOrTitle.customizable?.name_native) {
      return foodOrTitle.customizable.title_bn || foodOrTitle.customizable.name_native;
    }
  }

  // If language is Bengali, check known dictionary translations
  if (lang === 'bn') {
    const clean = defaultTitle.trim();
    const lower = clean.toLowerCase();

    // Known catalog & customer dishes
    if (lower === 'loaded cheesy beef fries' || lower.includes('cheesy beef fries')) return 'লোডেড চিজি বিফ ফ্রাইস';
    if (lower === 'spicy zinger crunch burger' || lower.includes('spicy zinger')) return 'স্পাইসি জিঙ্গার ক্রাঞ্চি বার্গার';
    if (lower === 'double flame cheeseburger') return 'ডাবল ফ্লেম চিজবার্গার';
    if (lower === 'artisan wood-fired pizza' || lower === 'wood-fired pizza') return 'উড-ফায়ার্ড পিজ্জা';
    if (lower === 'korean gochujang crisp chicken' || lower.includes('gochujang crisp chicken')) return 'কোরিয়ান ক্রিস্প চিকেন';
    if (lower === 'double smash burger combo') return 'ডাবল স্ম্যাশ বার্গার কম্বো';
    if (lower === 'double smash burger') return 'ডাবল স্ম্যাশ বার্গার';
    if (lower === 'smash burger') return 'স্ম্যাশ বার্গার';
    if (lower === 'oreo thick shake') return 'ওরিও থিক শেক';
    if (lower === 'iced caramel macchiato') return 'আইসড ক্যারামেল ম্যাকিয়াটো';
    if (lower === 'signature kacchi biryani' || lower === 'kacchi biryani') return 'কাচ্চি বিরিয়ানি';
    if (lower === 'artisan espresso') return 'আর্টিসান এসপ্রেসো';
    if (lower === 'belgian chocolate sundae') return 'বেলজিয়ান চকলেট সানডে';
    if (lower === 'crispy fries' || lower === 'french fries') return 'ক্রিস্পি ফ্রাইস';
    if (lower === 'beef burger') return 'বিফ বার্গার';
    if (lower === 'chicken burger') return 'চিকেন বার্গার';
    if (lower.startsWith('coke') || lower.includes('coca cola') || lower.includes('coke •')) return 'কোক • ৩৫০ মিলি';
    if (lower.includes('pepsi')) return 'পেপসি';
    if (lower.includes('cold drink') || lower.includes('soft drink')) return 'কোল্ড ড্রিংক';

    return clean;
  }

  return defaultTitle;
};

/**
 * Translates or localizes food dish descriptions when browsing in Bengali / Native Language
 */
export const translateFoodDescription = (foodOrDesc, lang = 'en') => {
  if (!foodOrDesc) return '';
  const isObj = typeof foodOrDesc === 'object' && foodOrDesc !== null;
  const defaultDesc = isObj ? (foodOrDesc.description || '') : String(foodOrDesc);

  if (lang === 'en') return defaultDesc;

  // 1. If explicit native or Bengali description exists on the food object, ALWAYS prioritize it
  if (isObj) {
    if (lang === 'bn' && (foodOrDesc.description_bn || foodOrDesc.customizable?.description_bn)) {
      return foodOrDesc.description_bn || foodOrDesc.customizable?.description_bn;
    }
    if (foodOrDesc.description_native || foodOrDesc.customizable?.description_native) {
      return foodOrDesc.description_native || foodOrDesc.customizable?.description_native;
    }
    if (foodOrDesc.description_bn) {
      return foodOrDesc.description_bn;
    }
  }

  return defaultDesc;
};

export const initialCategoryTranslations = {
  'Main Course': 'মেইন কোর্স',
  'Appetizers': 'অ্যাপেটাইজার',
  'Beverages': 'পানীয় ও ড্রিংকস',
  'Dessert': 'ডেজার্ট',
  'Drinks': 'ড্রিংকস',
  'Fast Food Items': 'ফাস্ট ফুড আইটেম',
  'Fast Food': 'ফাস্ট ফুড',
  'Chef Specials': 'শেফ স্পেশাল',
  'Seafood': 'সিফুড',
  'Snacks': 'স্ন্যাকস',
  'Chinees': 'চাইনিজ',
  'Chinese': 'চাইনিজ',
  'Smash Burgers': 'স্ম্যাশ বার্গার',
  'LANUNCH ITEMS': 'লাঞ্চ আইটেমস',
  'Lanunch Items': 'লাঞ্চ আইটেমস',
  'Launch Items': 'লাঞ্চ আইটেমস',
  'Lunch Items': 'লাঞ্চ আইটেমস',
  'Lunch': 'লাঞ্চ'
};

export const initialSubcategoryTranslations = {
  'Burgers': 'বার্গার',
  'Pizza': 'পিজ্জা',
  'Biryani & Rice': 'বিরিয়ানি ও রাইস',
  'Crispy Wings & Finger Food': 'ক্রিস্পি উইংস ও ফিঙ্গার ফুড',
  'Chilled Espresso & Cold Coffee': 'কোল্ড কফি ও এসপ্রেসো',
  'Mocktails & Sodas': 'মকটেল ও সোডা',
  'Kunafa & Middle Eastern Sweets': 'কুনাফা ও মিষ্টান্ন',
  'Artisan Gelato & Ice Cream': 'আর্টিসান জেলাটো ও আইসক্রিম',
  'Moctail': 'মকটেল',
  'Mocktail': 'মকটেল',
  'Mocktails': 'মকটেল',
  'Sourdough Pizza': 'সাওয়ারডাফ পিজ্জা',
  'Crispy Chicken': 'ক্রিস্পি চিকেন',
  'Chilled Coffee': 'কোল্ড কফি',
  'Kunafa & Sweets': 'কুনাফা ও সুইটস',
  'Artisan Gelato': 'আর্টিসান জেলাটো'
};

/**
 * Translates known standard category names dynamically
 */
export const translateCategoryName = (categoryName, lang = 'en', customTranslations = null) => {
  if (!categoryName) return '';
  if (lang === 'en') return categoryName;

  const clean = categoryName.trim();

  // 1. Direct match in provided custom translations (works for ALL native languages)
  if (customTranslations && customTranslations[clean]) {
    return customTranslations[clean];
  }

  // 2. Direct match in stored category translations
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem('dgm_restaurant_category_i18n');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed[clean]) return parsed[clean];
        const lowerKey = Object.keys(parsed).find(k => k.toLowerCase() === clean.toLowerCase());
        if (lowerKey && parsed[lowerKey]) return parsed[lowerKey];
      }
    }
  } catch (e) {}

  if (lang !== 'bn') {
    const lower = clean.toLowerCase();
    const multiCatMap = {
      'all items': { ur: 'تمام آئٹمز', hi: 'सभी आइटम', ar: 'جميع الأصناف' },
      'all': { ur: 'تمام آئٹمز', hi: 'सभी आइटम', ar: 'جميع الأصناف' },
      'fast food items': { ur: 'فاسٹ فوڈ آئٹمز', hi: 'फास्ट फूड आइटम', ar: 'الوجبات السريعة' },
      'fast food': { ur: 'فاسٹ فوڈ', hi: 'फास्ट फूड', ar: 'وجبات سريعة' },
      'main course': { ur: 'مین کورس', hi: 'मुख्य भोजन', ar: 'الطبق الرئيسي' },
      'appetizers': { ur: 'اسٹارٹرز', hi: 'स्टार्टर्स', ar: 'المقبلات' },
      'beverages': { ur: 'مشروبات', hi: 'पेय पदार्थ', ar: 'المشروبات' },
      'drinks': { ur: 'ڈرنکس', hi: 'ड्रिंक्स', ar: 'مشروبات' },
      'dessert': { ur: 'میٹھا', hi: 'मिठाई', ar: 'الحلويات' },
      'desserts': { ur: 'میٹھا', hi: 'मिठाई', ar: 'الحلويات' },
      'chef specials': { ur: 'شیف اسپیشل', hi: 'शेफ़ स्पेशल', ar: 'أطباق الشيف' },
      'seafood': { ur: 'سی فوڈ', hi: 'सीफूड', ar: 'المأكولات البحرية' },
      'snacks': { ur: 'اسنیکس', hi: 'स्नैक्स', ar: 'وجبات خفيفة' },
      'chinese': { ur: 'چائنیز', hi: 'चाइनीज', ar: 'صيني' },
      'chinees': { ur: 'چائنیز', hi: 'चाइनीज', ar: 'صيني' },
      'smash burgers': { ur: 'سمیش برگر', hi: 'स्मश बर्गर', ar: 'سماش برجر' },
      'lunch items': { ur: 'لنچ آئٹمز', hi: 'लंच आइटम', ar: 'وجبات الغداء' },
      'lanunch items': { ur: 'لنچ آئٹمز', hi: 'लंच आइटम', ar: 'وجبات الغداء' }
    };
    if (multiCatMap[lower] && multiCatMap[lower][lang]) {
      return multiCatMap[lower][lang];
    }
    return clean;
  }

  // 3. Check initial catalog translations (Bengali)
  if (initialCategoryTranslations[clean]) {
    return initialCategoryTranslations[clean];
  }

  // 4. Fallback dictionary translations
  const lower = clean.toLowerCase();
  if (lower === 'all items' || lower === 'all') return 'সব আইটেম';
  if (lower.includes('launch') || lower.includes('lanunch') || lower.includes('lunch')) return 'লাঞ্চ আইটেমস';
  if (lower === 'fast food items' || lower === 'fast food') return 'ফাস্ট ফুড আইটেম';
  if (lower === 'smash burgers' || lower === 'smash burger' || lower === 'burgers' || lower === 'burger') return 'স্ম্যাশ বার্গার';
  if (lower === 'main course') return 'মেইন কোর্স';
  if (lower === 'appetizers' || lower === 'appetizer' || lower === 'starter' || lower === 'starters') return 'অ্যাপেটাইজার';
  if (lower === 'beverages') return 'পানীয় ও ড্রিংকস';
  if (lower === 'drinks' || lower === 'drink' || lower === 'soft drinks') return 'ড্রিংকস';
  if (lower === 'dessert' || lower === 'desserts' || lower === 'ice cream') return 'ডেজার্ট';
  if (lower.startsWith('chinee') || lower.startsWith('chine') || lower === 'chinese' || lower === 'chinees' || lower === 'chineese') return 'চাইনিজ';
  if (lower === 'chef specials' || lower === 'chef special') return 'শেফ স্পেশাল';
  if (lower === 'seafood') return 'সিফুড';
  if (lower === 'snacks') return 'স্ন্যাকস';
  if (lower.includes('fries')) return 'ফ্রাইস';
  if (lower.includes('shake')) return 'শেক';
  if (lower.includes('pizza')) return 'পিজ্জা';
  if (lower.includes('biryani') || lower.includes('kacchi')) return 'বিরিয়ানি';
  if (lower.includes('chicken')) return 'চিকেন';
  if (lower.includes('beef')) return 'বিফ';
  if (lower.includes('pasta')) return 'পাস্তা';

  return clean;
};

/**
 * Translates sub-category / food type names dynamically
 */
export const translateSubcategoryName = (subName, lang = 'en', subcategories = null) => {
  if (!subName) return '';
  if (lang === 'en') return subName;

  const clean = subName.trim();

  // 1. Direct match in provided subcategories array (works for ALL native languages)
  if (Array.isArray(subcategories)) {
    const found = subcategories.find(s => s && s.name && s.name.toLowerCase() === clean.toLowerCase());
    if (found && (found.name_native || found.name_bn)) {
      return found.name_native || found.name_bn;
    }
  }

  // 2. Direct match in stored subcategories
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem('dgm_restaurant_subcategories');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const found = parsed.find(s => s && s.name && s.name.toLowerCase() === clean.toLowerCase());
          if (found && (found.name_native || found.name_bn)) {
            return found.name_native || found.name_bn;
          }
        }
      }
    }
  } catch (e) {}

  // 3. Bengali dictionary fallback only when active language is Bengali
  if (lang === 'bn') {
    if (initialSubcategoryTranslations[clean]) {
      return initialSubcategoryTranslations[clean];
    }

    const lower = clean.toLowerCase();
    const lowerKey = Object.keys(initialSubcategoryTranslations).find(k => k.toLowerCase() === lower);
    if (lowerKey) return initialSubcategoryTranslations[lowerKey];
  }

  return clean;
};

/**
 * Translates portion and serving size names when browsing in Bengali / Native Language
 */
export const translatePortionName = (portionOrName, lang = 'en') => {
  if (!portionOrName) return '';
  const isObj = typeof portionOrName === 'object' && portionOrName !== null;
  const defaultName = isObj ? (portionOrName.name || '') : String(portionOrName);

  if (lang === 'en') return defaultName;

  // 1. If explicit native or Bengali name exists on the portion object, ALWAYS prioritize it
  if (isObj) {
    if (portionOrName.name_native || portionOrName.nameNative || portionOrName.name_bn) {
      return portionOrName.name_native || portionOrName.nameNative || portionOrName.name_bn;
    }
  }

  if (lang !== 'bn') return defaultName;

  const clean = defaultName.trim();
  const lower = clean.toLowerCase();

  // Pattern: "10 Pcs Party Box" -> "১০ পিস পার্টি বক্স"
  const pcsBoxMatch = clean.match(/^(\d+)\s*(pcs?|pieces?)\s*(party\s*box|box)$/i);
  if (pcsBoxMatch) {
    return `${toBengaliDigits(pcsBoxMatch[1])} পিস পার্টি বক্স`;
  }

  // Pattern: "10 Pcs", "20 Pcs", "6 Pcs", "1 Pc", "12 Pieces"
  const pcsMatch = clean.match(/^(\d+)\s*(pcs?|pieces?)$/i);
  if (pcsMatch) {
    return `${toBengaliDigits(pcsMatch[1])} পিস`;
  }

  // Pattern: "250 gm", "500 g", "100 grams"
  const gmMatch = clean.match(/^(\d+)\s*(gm|g|grams?)$/i);
  if (gmMatch) {
    return `${toBengaliDigits(gmMatch[1])} গ্রাম`;
  }

  // Pattern: "1 kg", "2 kilo"
  const kgMatch = clean.match(/^(\d+)\s*(kg|kilo|kilograms?)$/i);
  if (kgMatch) {
    return `${toBengaliDigits(kgMatch[1])} কেজি`;
  }

  // Pattern: "500 ml", "250 ml"
  const mlMatch = clean.match(/^(\d+)\s*(ml|milliliters?)$/i);
  if (mlMatch) {
    return `${toBengaliDigits(mlMatch[1])} মিলি`;
  }

  // Pattern: "1 l", "2 liter"
  const lMatch = clean.match(/^(\d+)\s*(l|litres?|liters?)$/i);
  if (lMatch) {
    return `${toBengaliDigits(lMatch[1])} লিটার`;
  }

  // Common sizes
  if (lower === 'half') return 'হাফ';
  if (lower === 'full') return 'ফুল';
  if (lower === 'quarter') return 'কোয়ার্টার';
  if (lower === 'regular') return 'রেগুলার';
  if (lower === 'small') return 'স্মল';
  if (lower === 'medium') return 'মিডিয়াম';
  if (lower === 'large') return 'লার্জ';
  if (lower === 'extra large' || lower === 'xl') return 'এক্সট্রা লার্জ';
  if (lower === 'family' || lower === 'family pack' || lower === 'family size') return 'ফ্যামিলি';
  if (lower === 'standard' || lower === 'standard portion') return 'স্ট্যান্ডার্ড';
  if (lower === 'single') return 'সিঙ্গেল';
  if (lower === 'double') return 'ডাবল';
  if (lower === 'triple') return 'ট্রিপল';

  return clean;
};

/**
 * Translates extra addon and side choices when browsing in Bengali / Native Language
 */
export const translateAddonName = (addonOrName, lang = 'en') => {
  if (!addonOrName) return '';
  const isObj = typeof addonOrName === 'object' && addonOrName !== null;
  const defaultName = isObj ? (addonOrName.name || '') : String(addonOrName);

  if (lang === 'en') return defaultName;

  // 1. If explicit native or Bengali name exists on the addon object, ALWAYS prioritize it
  if (isObj) {
    if (addonOrName.name_native || addonOrName.nameNative || addonOrName.name_bn) {
      return addonOrName.name_native || addonOrName.nameNative || addonOrName.name_bn;
    }
  }

  if (lang !== 'bn') return defaultName;

  const clean = defaultName.trim();
  const lower = clean.toLowerCase();

  // Pattern for drinks: "Coke 500 ML", "Sprite 500 ML", "Pepsi 250 ML", "Fanta 500 ML", etc.
  const drinkMatch = clean.match(/^(coke|coca cola|pepsi|sprite|fanta|mirinda|mountain dew|7up|seven up)\s*(\d+)?\s*(ml|l|litre|liter)?$/i);
  if (drinkMatch) {
    const brand = drinkMatch[1].toLowerCase();
    const amount = drinkMatch[2];
    const unit = drinkMatch[3]?.toLowerCase();

    let brandBn = 'কোক';
    if (brand.includes('coke') || brand.includes('coca')) brandBn = 'কোক';
    else if (brand.includes('pepsi')) brandBn = 'পেপসি';
    else if (brand.includes('sprite')) brandBn = 'স্প্রাইট';
    else if (brand.includes('fanta')) brandBn = 'ফ্যান্টা';
    else if (brand.includes('mirinda')) brandBn = 'মিরিন্ডা';
    else if (brand.includes('mountain')) brandBn = 'মাউন্টেন ডিউ';
    else if (brand.includes('7up') || brand.includes('seven')) brandBn = 'সেভেন আপ';

    if (amount) {
      const unitBn = (unit === 'l' || unit === 'litre' || unit === 'liter') ? 'লিটার' : 'মিলি';
      return `${brandBn} ${toBengaliDigits(amount)} ${unitBn}`;
    }
    return brandBn;
  }

  // Exact known addons
  if (lower === 'extra dip sauce' || lower === 'dip sauce') return 'এক্সট্রা ডিপ সস';
  if (lower === 'extra cheese') return 'এক্সট্রা চিজ';
  if (lower === 'extra sauce') return 'এক্সট্রা সস';
  if (lower === 'extra egg') return 'এক্সট্রা ডিম';
  if (lower === 'extra meat') return 'এক্সট্রা মিট';
  if (lower === 'extra patty' || lower === 'extra beef patty') return 'এক্সট্রা প্যাটি';
  if (lower === 'extra chicken') return 'এক্সট্রা চিকেন';
  if (lower === 'extra bacon') return 'এক্সট্রা বেকন';
  if (lower === 'extra fries') return 'এক্সট্রা ফ্রাইস';
  if (lower === 'extra mayo' || lower === 'extra mayonnaise') return 'এক্সট্রা মেয়োনিজ';
  if (lower === 'mineral water' || lower === 'water') return 'মিনারেল ওয়াটার';

  // Generic "Extra {Item}" matching
  const extraMatch = clean.match(/^extra\s+(.+)$/i);
  if (extraMatch) {
    const item = extraMatch[1].toLowerCase().trim();
    if (item === 'dip sauce') return 'এক্সট্রা ডিপ সস';
    if (item === 'cheese') return 'এক্সট্রা চিজ';
    if (item === 'sauce') return 'এক্সট্রা সস';
    if (item === 'egg') return 'এক্সট্রা ডিম';
    if (item === 'meat') return 'এক্সট্রা মিট';
    if (item === 'patty') return 'এক্সট্রা প্যাটি';
    if (item === 'chicken') return 'এক্সট্রা চিকেন';
    if (item === 'bacon') return 'এক্সট্রা বেকন';
    if (item === 'fries') return 'এক্সট্রা ফ্রাইস';
    if (item === 'mayo' || item === 'mayonnaise') return 'এক্সট্রা মেয়োনিজ';
    return `এক্সট্রা ${extraMatch[1]}`;
  }

  return clean;
};
