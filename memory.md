# 🧠 Project Memory & System Architecture Contract (`memory.md`)
> **Project:** 3D Universal Digital Food Menu & Multi-Tenant SaaS Platform  
> **Last Updated:** November 22, 2026  
> **Purpose:** Single Source of Truth (SSOT) capturing the entire design system, UI/UX specifications, functional architectures, active features, and strict non-regression rules.  
> **Audience:** AI Assistants, Frontend/Backend Developers, and DevOps Engineers.

---

## 🛑 1. Core Operating Directive & Inviolable Rules (অপরিবর্তনীয় নীতিমালা)

When working on any future task, you **MUST** strictly adhere to the following rules:

1. **Strict Scope Confinement (অনুরোধ ছাড়া অন্য কোথাও পরিবর্তন সম্পূর্ণ নিষিদ্ধ):**
   - You must **ONLY** modify the exact component, function, or section specifically requested by the user.
   - **NEVER** "refactor", "modernize", or "clean up" adjacent components, styles, or functions that were not asked for.
2. **Zero Visual & Design Drift (ডিজাইন, বাটন, বা কালার পরিবর্তন সম্পূর্ণ নিষিদ্ধ):**
   - **NEVER** alter the current design, layout, color codes, border radius, typography, or UI tokens.
   - Do **NOT** replace existing buttons, badges, icons, or visual hierarchies with new or alternate styles.
3. **Preserve Existing Multi-Language & Native Mode (বহুভাষিক সমর্থন অক্ষুণ্ণ রাখা):**
   - Food titles, descriptions, categories, sub-categories, badges, and sliders support bilingual fields (English + Native Language, e.g., Bengali `bn`).
   - Bengali digits (`toBengaliDigits`) are used when in native language mode. This behavior must never be broken.
4. **Preserve Database Egress Protection (ব্যান্ডউইডথ নিরাপত্তা বজায় রাখা):**
   - Never write raw Base64 image payloads (>30 KB) into Supabase PostgreSQL columns.
   - Always route uploaded media through the `/api/media/upload` engine to save files to `/uploads/` and store only the lightweight URL path.
5. **No Regression Verification:**
   - Always verify that the project builds cleanly (`npm --prefix 3d-menu run build`) and the dev server runs without syntax or runtime errors.

---

## 🎨 2. Visual Design System & UI/UX Tokens

### 2.1 Restaurant Manager Portal (`/:slug/admin`)
- **Theme Support:** Clean, high-contrast Light and Dark mode.
- **Corner Radius:** **Strictly `5px` (`rounded-[5px]`)** across all buttons, cards, modals, inputs, badges, and tables. No oversized rounded corners (`rounded-2xl` or `rounded-3xl` are strictly prohibited in the admin portal).
- **Styling Aesthetic:** Enterprise Solid Flat (No artificial glassmorphism, no blurry gimmicks).
- **Color Palette:**
  - **Primary Brand Accent:** `#EA580C` (`orange-600`)
  - **Brand Accent Hover:** `#F97316` (`orange-500`)
  - **Success / Publish:** `#059669` / `#10B981` (`emerald-600` / `emerald-500`)
  - **Danger / Delete:** `#DC2626` (`red-600`)
  - **Dark Theme Background:** `#0B0F19` (App shell base)
  - **Dark Theme Card / Panel:** `#111827` / `#161F30` (Solid surface)
  - **Dark Theme Border:** `border-slate-800` / `border-slate-700`
  - **Light Theme Background:** `#F8FAFC` (`slate-50`)
  - **Light Theme Card / Panel:** `#FFFFFF` (`white`)
  - **Light Theme Border:** `border-slate-200` / `border-slate-300`

### 2.2 Customer 3D Digital Menu (`/:slug`)
- **Visual Style:** Immersive Cyber-Gastronomy with Hologram Glassmorphism (`hologram-glass`).
- **Base Background:** Deep Dark `#07090e` with ambient radial food glow (`ambientGlow`).
- **Corner Radius:** Mobile-first ergonomic soft pill shapes (`rounded-2xl`, `rounded-[28px]` for bottom sheets).
- **Food Display Stage:**
  - Dynamic 3D/2D rotating stage with realistic drop shadows (`drop-shadow-[0_32px_50px_rgba(0,0,0,0.92)]`).
  - Subtle steam animation shimmer (`animate-steam`) for hot dishes.
  - Interactive touch rotation and autoplay floating animation (`animate-food-live`).
- **Typography:**
  - Primary UI: Enterprise Sans-Serif (`font-sans`, Inter / Plus Jakarta Sans).
  - Bengali Typography: `font-bengali` (`Noto Sans Bengali`, followed by `Hind Siliguri`) with custom word-spacing (`[word-spacing:0.16em]`). `Noto Sans Bengali` is strictly prioritized first so that the Bengali numeral '১' (Ek) renders with an open, distinct circular loop rather than a collapsed dot/comma at small font sizes (10px–14px).

---

## 🏛️ 3. Application Architecture & Multi-Tenant Routing

```mermaid
flowchart TD
    A["URL Routing Entry Point"] --> B{"Route Pattern"}
    B -->|/:slug| C["Customer 3D Digital Menu (App.jsx)"]
    B -->|/:slug/admin| D["Restaurant Manager Portal (RestaurantPanel.jsx)"]
    B -->|/superadmin| E["Master SaaS Portal (SuperAdminPanel.jsx)"]

    subgraph Multi-Tenant Tenants
        F["resto_001 (Default Prototype)"]
        G["resto_002 (Hungry Bite Café - hungry-bite)"]
        H["resto_003 (Sultans Dine - sultans-dine)"]
    end
    
    C --> F & G & H
    D --> F & G & H
```

### Routing Table:
| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/:slug` (e.g. `/hungry-bite`) | [`3d-menu/src/App.jsx`](file:///f:/Project%20Digital%20Menu/3d-menu/src/App.jsx) | Customer 3D AR menu view for that restaurant. |
| `/:slug/admin` | [`3d-menu/src/admin/RestaurantPanel.jsx`](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/RestaurantPanel.jsx) | Restaurant Manager backend (protected by login). |
| `/superadmin` | [`3d-menu/src/admin/super/SuperAdminPanel.jsx`](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/super/SuperAdminPanel.jsx) | SaaS Platform master management. |

---

## ⚡ 4. Working Systems & Feature Catalog

### 4.1 Customer Digital Menu Features
1. **Interactive 3D Stage & Carousel:**
   - Swiping or tapping left/right arrows cycles through dishes.
   - Shows active food title, price in active currency, category, and promotional tag.
2. **"Menu & Specials" Modal Drawer:**
   - **Featured Specials Hero Carousel:** Displays active promotional slider offers with autoplay, custom badge, and combo inclusions.
   - **Menu Categories List:** Displays category list starting strictly with **"All Items"** (`সকল আইটেম`), followed by custom drag-and-drop ordered categories.
3. **Food Customization Sheet (Portions & Add-ons):**
   - Portions with independent regular and discounted prices.
   - Optional add-ons (extra dips, cheese, drinks) with price calculation.
   - Total settlement bar dynamically calculating base price + selected options.
4. **Order Cart & Bill Sheet:**
   - Table visit ordering, review selected items, increment/decrement quantities, delete items.
   - Dine-in / Takeaway selection and order placement.
5. **Multi-Language Switcher:**
   - One-click toggle between English (`EN`) and Native Bengali (`বাংলা`).
   - Translates categories, item titles, descriptions, portions, add-ons, badges, and numerals.

### 4.2 Restaurant Manager Portal Features
1. **Universal Menu Engine (`tab=foods`):**
   - **Modern Food Item Cards (Target UI Specs):**
     - Container: `rounded-[28px]` with clean border, soft shadow, and hover elevation.
     - Top Image Box: `h-64 sm:h-72` subtle cool gradient background, `BEST SELLER` orange pill badge top-left, `★ 4.9` white card rating badge top-right, and large centered food cutout.
     - Body: Prominent 2-line title, big bold orange price (`৳380.00`), `Category / Subcategory` with slash separator, clean 2-line description, and pill badges for Portions (`[ ☲ x sizes ]`) and Add-ons (`[ ⊕ x add-ons ]`).
     - Footer: Status pill `Live on menu` with green `CheckCircle2` toggle, and minimalist outline Pencil (Edit) and Trash2 (Delete) action icons.
   - Publish/unpublish toggles, edit modal, delete actions.
   - **`AddFoodWizard.jsx` (Redesigned 4-Step Modern Wizard):**
     - **Typography Standards:** Sans-serif base with `Inter` family (`font-menu-builder`), Headings: Inter Bold 700, Labels & Buttons: Inter SemiBold 600 (`text-slate-700 dark:text-slate-200`), Descriptions: Inter Regular 400 (`text-slate-500 dark:text-slate-400`), Bengali text: `Noto Sans Bengali` (`font-noto-bengali`).
     - **Header & Stepper:** Numbered circle step nodes (1-4) with green completed checks, orange active indicator, and step labels.
     - **Step 1 (Food Details):** 2-column layout. Left column has "Food information" (bilingual names, category, subcategory, bilingual descriptions, and promotional badge dropdown). Right column has "Food photo" with live preview, "Change photo", "Remove", 1200x1200px guidelines accordion.
     - **Step 2 (Size & Price):** Currency selector, Single price vs Multiple sizes segmented toggle. Subtitle "Set your price and optional discount.". Single price includes MRP, discount type (None/Percent/Flat), real-time calculation formula banner (`৳420 - ৳40 = ৳380`), and 3-column green result card (`Selling price` | `Customer saves` | `Regular price`). Multiple sizes includes bulk discount toolbar with Reset button strictly in `#f54900`, default size selector with radio indicator, individual discounts, and "+ Add size".
     - **Step 3 (Extra Choices):** Modern ON/OFF toggle. When OFF: clean empty state ("No extras for this item"). When ON: selection settings (Group name, One option / Multiple options, Maximum selections) and high-contrast reorderable extra items table with drag grip, bilingual names, and prominent currency symbol in `Extra price (৳) *` header and row inputs.
     - **Step 4 (Review & Preview):** 2-column balanced layout with increased preview size (`max-w-5xl` modal). Left column has "Customer preview" with English/Native language switcher (`English` / `বাংলা`), dark PhoneMenu mobile device container (`h-44 sm:h-48` image), header strictly displaying `PhoneMenu` across both English and Bengali modes, 100% authentic frontend localized preview (bilingual food title, description, category, `PORTION` -> `পরিমাণ সাইজ`, `Half` -> `হাফ`, Bengali digits `toBengaliDigits` for prices `৳১৮০`, `EXTRAS` -> `অতিরিক্ত আইটেম`, `+৳৩০`, and total settlement bar). Right column has "Item summary" cards (Food details, Sizes & pricing, Extra choices) with high-contrast sharp labels (`Name`, `Category`, `Food description`, `Group`, `Selection`, `Maximum`), crisp prominent currency symbols using `font-noto-bengali font-bold text-sm sm:text-base` for complete readability, and orange "Edit" pencil jump links.
     - **Quick Update on Step 1, 2, 3:** Admin can click green `Update Food Item` directly on any step to instantly persist changes without stepping through all 4 screens.
     - **Zero-Egress Integration:** Automatic client-side 1080p WebP optimization and upload to zero-egress static server storage (`/uploads/`).
2. **Category Management (`tab=categories`):**
   - Add new category with English name and optional Native Language (Bengali) name.
   - **Drag-and-Drop Reordering:** Allows reordering active menu categories by dragging or using up/down controls.
   - Atomic sync to Supabase (`syncCategoriesOrderToSupabase`) writing sequential `display_order` (`10, 20, 30...`).
3. **Sub-Category / Food Type Management (`tab=subcategories`):**
   - Create granular food sub-types (e.g. Smash Burgers, Sourdough Pizza) with bilingual fields.
4. **Featured Sliders Management (`tab=sliders`):**
   - Promotional slider builder (`FeaturedSliderWizard.jsx`) with live mobile preview.
   - Bilingual fields for badge, main title, section heading, and combo item list.
5. **Table QR Management (`tab=tables`):**
   - Generates high-res QR codes for 24 tables with direct table deep-links (`/?table=04`).
6. **Support & Live Chat (`tab=support`):**
   - Ticket submission and real-time chat with Super Admin.

### 4.3 Super Admin Portal Features
1. **Tenant Operations:** Add, edit, activate, or suspend restaurant accounts.
2. **Global Food Catalog:** Centralized table view of dishes across all tenants with image fallback resolver.
3. **Revenue & Settlements:** Settlement tracking, platform commission fees, payment clearances.

---

## 💾 5. Database & Zero-Egress Media Architecture

### 5.1 Supabase Database Configuration
- **Platform:** Supabase Cloud PostgreSQL 15+
- **Project URL:** `https://rsbwehchoovcmaclssuh.supabase.co`
- **Store Module:** [`3d-menu/src/data/menuStore.js`](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/menuStore.js)
- **Egress Limit:** Free tier 5 GB monthly.
- **Current Table Size Status (Fully Optimized):**
  - `food_items` (16 rows): **11.72 KB** (reduced from 303.79 KB, **-96.1%**)
  - `featured_sliders` (7 rows): **3.51 KB** (reduced from 301.29 KB, **-98.8%**)
  - `menu_scans` (764+ rows): **~0.1 KB** per query (uses PostgreSQL Head Requests `{ count: 'exact', head: true }`).

### 5.2 Zero-Egress Media Pipeline (Plug-and-Play)
1. **Client-Side HD WebP Optimizer (`imageCompressor.js`):**
   - Resizes photos to max 1080x1080px (85% sharpness, preserving full alpha transparency).
   - Generates compact WebP blobs (60 KB – 95 KB) instead of raw 2MB–10MB files.
2. **Media Upload API (`/api/media/upload`):**
   - **In Development:** Handled by Vite dev server plugin ([`vite-plugin-media-upload.js`](file:///f:/Project%20Digital%20Menu/3d-menu/vite-plugin-media-upload.js)), saving files directly to [`3d-menu/public/uploads/`](file:///f:/Project%20Digital%20Menu/3d-menu/public/uploads).
   - **In Production VPS:** Handled by [`3d-menu/server/uploadHandler.js`](file:///f:/Project%20Digital%20Menu/3d-menu/server/uploadHandler.js), saving files to `/uploads/` with 1-year immutable cache headers.
   - **Database Storage:** Database rows **ONLY** store the 35-byte URL string (e.g. `"/uploads/dish_xxx.webp"`). Zero image bytes pass through Supabase!
3. **CDN Compatibility:**
   - Setting `VITE_CDN_URL=https://cdn.example.com` automatically routes all `/uploads/...` images through Cloudflare / CDN.
4. **Image Resolver Rule:**
   - `resolveFoodImage()` in `menuStore.js` must **NEVER** use hardcoded title matching to override `/uploads/...` paths. Any path starting with `/uploads/` is a genuine asset and must be preserved as-is.
5. **Static Hosting Asset Tracking (Vercel/Netlify):**
   - Media uploaded locally into `3d-menu/public/uploads/` during local development must be committed to Git so that static CI/CD builders like Vercel package those assets into `dist/uploads/`. If not committed, missing `/uploads/` files trigger the `onError` fallback, displaying `/Food.gif` (the default burger animation).

### 5.3 In-Memory Cache & Invalidation
- `remoteDataCache` caches tenant catalog fetches for 25 seconds to protect against rapid reload spikes.
- **Mandatory Rule:** Any data mutation (`syncFoodToSupabase`, `deleteFoodFromSupabase`, `syncSliderToSupabase`, `syncCategoryToSupabase`, `syncCategoriesOrderToSupabase`) **MUST** immediately invoke `invalidateRemoteDataCache(restaurantId)` so that page refreshes fetch 100% fresh data.

---

## 📜 6. Recent Update History & Changelog

| Date | Category | Key Implementation & Solved Issues |
| :--- | :--- | :--- |
| **2026-11-24** | **Weekly Settlement System & Digital Bills Dashboard (100% Live Engine)** | Rebuilt Super Admin 'Digital Bills' section (`DigitalBillsView.jsx`, `digitalBillsStore.js`, `digitalBills.css`) to run exclusively on live Supabase data: (1) Purged all mock December demo data and removed the `'As of 23 Dec 2026 (Demo)'` dropdown. Replaced with Live System Time sync indicator. (2) Implemented `generateLiveSettlementCycles` dynamically partitioning real orders (`orders`, `dgm_billing_ledger`, `settlements`) into 7-day cycles with 3-day grace periods. (3) Strict Status Lifecycle via `getSettlementStatus`: guarantees at most ONE In Progress cycle per restaurant at any time; future cycles (`now < start_at`) return `null` and are never shown; past cycles transition to `pending` during grace period, `overdue` thereafter, or `settled` if paid. (4) Fixed Payment Due Date display: Day 10 (last inclusive grace day) displayed in UI, with Overdue triggering on Day 11. (5) 5 Summary Metric Cards and Table sharing 100% unified status logic. (6) Context actions (Record Payment, Mark Settled, Send Reminder, Invoice Download, CSV Export) fully active and synced to Supabase `settlements`. |
| **2026-11-24** | **DGM Session Tracking: Table Filter, Date Range Filter & Clean Table Numbers** | In `DGMSessionTrackingView.jsx` and `dgmSessionTracking.css`: (1) Fixed Table column display in Billing Ledger from distorted `Table 00101` / `Table 003003` to clean `Table 01`, `Table 02`, `Table 03`, etc. via `formatTableDisplay()`. (2) Connected Table filter dropdown to filter Billing Ledger rows as well as Sessions rows simultaneously. (3) Added a dedicated Date Range Filter control bar right next to the tabs row (supporting presets: All Dates, Today, This Week, This Month, This Year, and Custom From/To date pickers with Reset/Clear button) filtering both All Sessions tabs and the Billing Ledger synchronously. |
| **2026-11-23** | **Vercel Media 404 & Launch Items Bengali Translation Fix** | Committed newly uploaded dish image `dish_loaded_cheesy_beef_fries_1795374475902.webp` to Git so Vercel includes it in static build (preventing 404 fallback to `/Food.gif` burger animation). Added `LANUNCH ITEMS`, `Launch Items`, and `Lunch Items` to `initialCategoryTranslations` and added regex in `translateCategoryName` in `translations.js` ensuring the category translates to 'লাঞ্চ আইটেমস' even for fresh visitors in Incognito mode with empty LocalStorage. |
| **2026-11-23** | **Top Bar Welcome Message 12px Font Size** | In `RestaurantHeader.css` and `RestaurantHeader.jsx`, updated `.restaurant-welcome` font size from 10px/11px to strictly **12px** across all screen sizes for both English ("Welcome, Our Dear Guest") and Bengali ("স্বাগতম, আমাদের সম্মানিত অতিথি") modes. |
| **2026-11-23** | **Wizard Dark Mode Formula Numbers & Frontend English 13px Titles** | Fixed invisible formula numbers in Dark Mode on Step 2 of `AddFoodWizard.jsx` by binding text color to `${isDark ? 'text-white' : 'text-slate-900'}` (previously suppressed under `dark:text-white` when parent lacked `.dark` class). In `App.jsx`, refined 'Featured Specials' and 'Menu Categories' header titles to strictly 13px (`text-[13px]`) in English mode while preserving 14px (`text-[14px] font-bengali`) in Bengali/Native mode. |
| **2026-11-23** | **Language Selection Modal Typography & Glowing Accent (#fd6e00)** | In `LanguageSelectionModal.jsx`, styled "Choose your language" title in `font-inter font-bold sm:font-extrabold` (700-800) and subtitle "আপনার পছন্দের ভাষা বেছে নিন" in `font-hind-siliguri font-medium sm:font-semibold` (500-600) with strictly 13px font size (`text-[13px]`). Upgraded Continue button to `#fd6e00` background with pure white text and arrow. Changed active language selection border, radio dot, and glowing outline aura from amber to vibrant `#fd6e00` (`border-[#fd6e00]`, `bg-[#fd6e00]/15`, `shadow-[0_0_18px_rgba(253,110,0,0.30)]`). |
| **2026-11-23** | **Bengali Digit '১' Legibility & Order Modal Typography** | Prioritized `Noto Sans Bengali` before `Hind Siliguri` across `@theme`, `[lang="bn"], .lang-bn, .font-bengali, :lang(bn)`, and `.bengali-title` in `index.css`, loaded Google Fonts weights up to 900 in `index.html` ensuring the Bengali numeral '১' (Ek) has an open, prominent circular loop and is clearly readable across all modals and views. In the 'অর্ডার তালিকা' (Order List) modal, increased 'পরিমাণ' and 'অতিরিক্ত অ্যাড-অন' sublist section labels from 10px to **11px** (`text-[11px]`), and 'আইটেম মোট' from 11px to **12px** (`text-[12px]`). |
| **2026-11-22** | **Native Mode Scroll Hint & Order Button Font** | Localized 'Scroll for more' button in 'Menu and Specials' modal to show 'আরও দেখতে স্ক্রোল করুন' in Bengali/native mode via `t('scroll_for_more', customerLanguage)`. Increased home screen 'অর্ডার তালিকা দেখুন' button font size to 14px (`text-[14px]`) specifically in Bengali/native language mode. |
| **2026-11-22** | **Universal Menu Cards & Modal Typography** | Redesigned Restaurant Panel Food Item Cards matching target screenshot (rounded-3xl, h-64/72 image box, BEST SELLER badge, rating pill, big orange price, slash category, Layers/PlusCircle pills, Live on menu pill). Refined frontend Menu & Specials modal: aligned Flame icon with Featured Specials (14px), increased slider badge (12px), matched Menu Category title to #F59E0B (14px), and increased item count subtext (12px). |
| **2026-11-22** | **AddFoodWizard Step 2-4 UI & Currency Precision** | Step 2 Single price matching Image 4 target specs (formula banner `৳420 - ৳40 = ৳380`, 3-column green card, subtitle "Set your price and optional discount."). Reset button strictly `#f54900`. Step 3 `Extra price (৳) *` header & input currency glyph fix. Step 4 PhoneMenu header strictly `PhoneMenu` in both English & Bengali; Item summary currency icons rendered in `font-noto-bengali font-bold` for crisp baseline visibility. |
| **2026-11-22** | **AddFoodWizard Typography & Preview** | Implemented exact typography specifications (Inter Bold 700 headings, SemiBold 600 labels & buttons, Regular 400 descriptions, Noto Sans Bengali). Fixed all low-contrast unreadable texts in Step 4 Item Summary. Increased Step 4 Customer Preview size and implemented 100% authentic live frontend localization in Bengali mode (bilingual title, description, category, Bengali digits `toBengaliDigits` for prices `৳১৮০`, `PORTION` -> `পরিমাণ সাইজ`, `EXTRAS` -> `অতিরিক্ত আইটেম`, `+৳৩০`, Total bar). |
| **2026-11-22** | **AddFoodWizard Redesign** | Fully redesigned all 4 steps of `AddFoodWizard.jsx` matching target UI specs: Numbered circle stepper, 2-column food info/photo with guidelines accordion, single/multiple sizes with bulk toolbar & default size radio, extra choices toggle ON/OFF with settings & table, and Step 4 PhoneMenu mobile preview with bilingual switch and summary cards with instant edit links. |
| **2026-11-22** | **Media Engine** | Solved food image revert bug by removing hardcoded `double_smash` override in `resolveFoodImage`. Verified `/uploads/` persistence upon browser refresh. |
| **2026-11-22** | **AddFoodWizard UI** | Added instant `UPDATE FOOD ITEM` button on Step 1, 2, and 3 so managers can update photos/names in 1 click without completing 4 wizard screens. |
| **2026-11-22** | **Zero-Egress Media** | Built high-definition 1080p WebP auto-compressor (`imageCompressor.js`), `/api/media/upload` Vite plugin, `/public/uploads/` storage, and `<OptimizedImage />` component. |
| **2026-11-22** | **Database Work Log** | Created [`Database_Work.md`](file:///f:/Project%20Digital%20Menu/Database_Work.md) documenting full Supabase table schemas, egress leak solutions, and SOP rules. |
| **2026-11-22** | **Egress Leak Solved** | Cut `food_items` table from 303 KB to 11 KB (-96.1%) and `featured_sliders` from 301 KB to 3.5 KB (-98.8%). Refactored `menu_scans` to Head Count queries. |
| **2026-11-22** | **SuperAdmin Catalog** | Fixed broken food images in Super Admin Food Catalog by resolving development paths (`/src/assets/`) to root public assets (`/Food.gif`, `/pizza_hd.png`). |
| **2026-11-21** | **Category Ordering** | Implemented drag-and-drop category reordering with batch atomic database sync (`syncCategoriesOrderToSupabase`), ensuring "All Items" stays at the top. |
| **2026-11-21** | **Bilingual Sliders** | Added native language input fields to `FeaturedSliderWizard.jsx` for badge, title, section heading, and combo item inclusions. |
| **2026-11-21** | **Bangla Numerals** | Implemented `toBengaliDigits` formatting across all prices, quantities, rating counters, and discount badges in native language mode. |

---

## 📋 7. Developer Checklist (Before Writing Any Code)

Before writing or editing code for any new task, verify:
- [ ] Did I understand the exact scope? Am I touching **ONLY** the requested file/feature?
- [ ] Am I keeping the corner radius `5px` on Admin Portal components?
- [ ] Am I keeping the `#EA580C` primary brand color and existing dark/light color palettes?
- [ ] Am I preserving bilingual (English + Native Bengali) field structures?
- [ ] Am I avoiding storing large Base64 images in database columns?
- [ ] If changing a database sync function, did I ensure `invalidateRemoteDataCache(restaurantId)` is called?
- [ ] Did I run `npm --prefix 3d-menu run build` to ensure 0 build errors?
- [ ] Did I record significant database changes in [`Database_Work.md`](file:///f:/Project%20Digital%20Menu/Database_Work.md)?

## Universal DGM Order ID & Digital Bills Sync Architecture (November 2026)
- **Universal Order ID**: Derived from `#S-XXXX` as `DGM-XXXX` (e.g. `#S-4738` -> `DGM-4738`). Displayed in:
  1. `DGM Session Tracking` -> `All Sessions` (Session column: `DGM-XXXX` + `#S-XXXX` subtext).
  2. `DGM Session Tracking` -> `Billing Ledger` (Session Code column: `DGM-XXXX` + `#S-XXXX` subtext).
  3. `Digital Bills` -> `Settlement Details` -> `Order Transactions` (Order ID column: `DGM-XXXX`).
- **Fine Dine Order Aggregation**: In Fine Dine restaurants, completed table visits are billed at ৳5 in `dgm_billing_ledger`. Settlement cycle orders map from ledger rows so order counts match the 10 ledger entries identically.
- **Transactions Table Columns**:
  - `Order ID` | `Order Date & Time` | `Table No` | `Order Amount` | `Platform Fee` | `Order From` | `Order Type`
  - `Table No`: Pure table string (e.g. `Table 01`).
  - `Order From`: `Fine Dine` / `Non-Fine Dine`.
  - `Order Type`: `Online Order` (placed via menu 'Confirm Your Order') vs `Regular` (placed via waiter).
- **Custom Date Range Filter**: Uses calendar day strings `getLocalDateString` (`YYYY-MM-DD`) to avoid UTC/BST timezone clipping.

## Settlement ID Uniqueness & Real-Time Due Sync Rules (November 2026)
- **Settlement ID Format**: `ST-[YYYY]-[RESTO_CODE]-[CYCLE_INDEX]` (e.g. `ST-2026-001-003`, `ST-2026-003-003`). Never emit identical settlement IDs across different restaurants.
- **Overdue Validation Rule**: Before marking any cycle as Overdue or Pending in Digital Bills, verify the restaurant's overall settlement clearance in Supabase (`settlement_status === 'settled'` or `clearedAmount >= accruedFee`). If a restaurant has ৳0 remaining due in Fee Ledger / Restaurant Panel, all their historical cycles are `Settled`.
- **Order Type Policy**: All live orders are `Regular` until direct digital menu ordering feature is officially rolled out.
- **Single Source of Truth Financial Metrics (Nov 2026)**:
  * Total DGM Orders across platform: exactly 15 verified live orders (Monkey Bhai: 10, Hungry Bite: 2, Spice Lounge: 3).
  * Total Fees Collections: ৳75 (15 orders × ৳5/bill).
  * Cleared Settlements: ৳60 (Monkey Bhai ৳50 + Hungry Bite ৳10).
  * Pending / Due Settlements: ৳15 (Spice Lounge 3 orders × ৳5).
  * Unified across Super Admin Dashboard, DGM Session Tracking, Digital Bills, Fee Ledger, and Restaurant Panels.
  * Fee Ledger KPI card renamed to `Total Fees Collections`.
- **Revenue & Settlement Suite (Nov 2026)**:
  * Sidebar submenu routes under `Revenue & Settlement` are: `Revenue Overview`, `Restaurant Dues`, `Payment Transactions`.
  * `Revenue Overview` splits date-filtered Revenue metrics (`Total Accrued Fee`, `Total Revenue Collected`, Trend Chart, Recent Transactions) from always-live As-of-Today balances (`Total Outstanding Fee`, `Current Cycle Fee`, `Pending Settlement`, `Overdue Settlement`, `Active Restaurants`, Revenue Breakdown Donut).
  * Trend Chart plots Accrued Fee on bill creation date and Collected Revenue strictly on payment date (`Asia/Dhaka`).
  * `Restaurant Dues` strictly excludes `in_progress` cycles and retains unpaid dues for suspended restaurants; supports duplicate-cooldown reminders synced to `RestaurantPanel.jsx`.
  * `Payment Transactions` provides full `PAY-YYYY-XXX` audit history, receipt download, pending verification/rejection, and authorized reversal (no hard-delete of verified payments).
  * Centralized `recordCyclePayment` enforces positive amounts, overpayment prevention, duplicate `transaction_ref` checks, and partial-payment balance tracking across all views.
- **Restaurant QR Payment Proof & Verification Rules (Nov 2026)**:
  * Both Restaurant Panel QR payments (`01854386847` default / Super Admin `merchant_qr_config`) and Physical QR Stand payments submit via `RestaurantDueSettlementModal` into `settlements` with `status: 'pending_verification'`.
  * `pending_verification` and `rejected` records MUST NOT reduce Restaurant `dueSettlementAmount` or Super Admin `Total Revenue Collected` / `Total Outstanding` until Super Admin clicks `Verify & Confirm`.
  * All table 3-dots dropdowns in Revenue & Settlement views render via React Portal (`ActionPortalMenu`) to prevent clipping in horizontal-scroll tables.
- **Non-Fine Dine 12h QR Session Rules (Nov 2026)**:
  * Non-Fine Dine restaurants have 1 single Customer QR Code for multiple customers and track sessions per device (`getOrCreateVisitorToken()`) with a **12-hour lock** (`tracking_version: 'v1_non_fine_12h'`, `table_id: 'non_fine_qr'`, `table_number: 'Customer QR'`).
  * Only 1 scan, 1 DGM order (`DGM-XXXX`), and 1 `৳5` billing ledger entry are recorded per device per 12h window; repeat scans from the same device within 12h reuse the active session.
  * Fine Dine (`v1_fine_dine_90m` / `handleFineDineTableVisit`) and Non-Fine Dine (`v1_non_fine_12h` / `handleNonFineDineDeviceVisit`) are strictly isolated in both `App.jsx` and `DGMSessionTrackingView.jsx` (`Fine Dine (DGM Logic)` vs `Non-Fine Dine (12h QR Logic)`).
- **Table QR Management Permission & Table Count Sync Rules (Nov 2026)**:
  * Only Super Admin can create, edit, activate/deactivate, or delete tables (`TableQRManagement` with `isSuperAdmin={false}` in `RestaurantPanel.jsx` shows `Permission Not Granted` on those actions; `Download QR`, `Preview QR`, and `Copy Link` remain allowed).
  * Super Admin `Edit Restaurant` table count updates sync `restaurant_tables` rows via `syncRestaurantTablesToCount` so `fetchLiveRestaurantsFromSupabase` never reverts `table_count`.
- **Non-Fine Dine Primary QR & Order Amount Rules (Nov 2026)**:
  * Non-Fine Dine Primary QR scans (`!isTableTarget`) MUST NOT count scans, DGM orders, or 12h sessions; only Table QR scans (`isTableTarget`) start a 12h device-locked session.
  * Unconfirmed DGM sessions default to `৳0.00` (never hardcoded `৳150.00`). Only when the customer taps `"YES, I ORDERED"` or `"CONFIRM YOUR ORDER"` does `updateDgmSessionOrderAmount` write the real Order List `Grand Total` into `orders.total_amount` for `Gross Order Volume` and `Order Amount`.
  * `fetchLiveOrdersFromSupabase` preserves both camelCase (`orderNumber`, `totalAmount`) and snake_case (`order_number`, `total_amount`) fields, and `digitalBillsStore.js` matches `dgm_billing_ledger` rows against both so confirmed orders always reflect in `Gross Order Volume`.
- **Restaurant Panel Settlement Page Rules (Nov 2026)**:
  * Restaurant Panel includes a dedicated `Settlement` sidebar tab (`RestaurantSettlementView.jsx`) scoped strictly to the logged-in restaurant's own cycles and `settlements` records, reusing `RestaurantDueSettlementModal`.
  * Restaurant Dashboard `Total Due Settlement` and Settlement Page `Total Payable Due` MUST exclude active `In Progress` cycle fees and only sum payable `Pending + Overdue` balances (e.g., Spice Lounge: `৳15` payable due, `৳5` current cycle fee, `৳20` total accrued fee).
  * `digitalBillsStore.js` MUST only apply `unallocatedPoolRemaining` to closed cycles (`w.end_at <= now`) — never to active `In Progress` cycles — and `RestaurantPanel.jsx` fetches full `liveRestoOrders` from Supabase so all past settled cycles appear accurately in `Settlement History`.
  * Restaurant Panel & Settlement Page (`RestaurantPanel.jsx`, `RestaurantSettlementView.jsx`) warning banners render **per unpaid cycle independently**: `pendingCycles` (amber) always render **above** `overdueCycles` (red), so existing overdue cycles never hide newer pending cycles; overdue due-date expiry automatically adds a new overdue banner, and each cycle's banner disappears once its payment is submitted/verified by Super Admin.
  * `3d-menu/vite.config.js` enforces `server.watch.awaitWriteFinish` (`stabilityThreshold: 150`, `pollInterval: 50`) to prevent Windows mid-write HMR `[PARSE_ERROR]` overlays.
- **Premium Features Access Rules (Nov 2026)**:
  * Controlled exclusively from Super Admin Panel → `Restaurants` → `Premium Features Access` (`PremiumFeaturesAccessView.jsx`), persisted per-restaurant in Supabase `restaurants.features` with **3 independent toggles**: `enableDashboard` (`Live Dashboard`), `enableOrderManagement` (`Order Management`), and `enablePayments` (`Customer Payments`), plus `_accessHistory`. Enabling/disabling one feature never auto-toggles the other two.
  * Restaurant Panel MUST NOT expose `Super Admin Config` or any self-service feature toggle; `Plan Status` is strictly read-only (`Managed by platform administrator.`) and synced via Supabase Realtime.
  * Disabling a premium feature locks/hides `Live Dashboard`, `Order Management`, and `Customer Payments` without deleting historical orders, payments, or settlement records.
  * When `enableOrderManagement` is enabled for a restaurant, the customer's Digital Menu suppresses the `"Have you ordered with the waiter?"` popup, renders **`Confirm Your Order`** inside `YOUR ORDER LIST`, shows **`Order Placed Successfully!`** with `Order ID` (`DGM-XXXX`) & live Realtime `Order Status` (`Pending` -> `Preparing` -> `Completed`), and auto-empties `selectedList` when marked `completed` on exit/menu return.
  * Placing a 2nd/subsequent direct order within the same active session (`DGM-XXXX`) merges the new `items` & sums `total_amount` onto that same `DGM-XXXX` row with `order_status: 'pending'` and **0 additional platform fee**, updating Order Management, Customer Confirmations, and Digital Bills Gross Order Volume / Order Amount in sync.
- **Super Admin Dashboard DGM KPI Sync Rule (Nov 2026)**:
  * `SuperAdminPanel.jsx`, `DigitalBillsView.jsx`, and `RevenueOverviewView.jsx` ALL derive `Total DGM Orders`, `Total Fees Collections` / `Total Accrued Fee`, `Total Due Settlements` / `Total Outstanding Fee`, and `TrendChart` / `Revenue & Collection Trend` from `generateLiveSettlementCycles` + `computeSettlementSummary` (Single Source of Truth) so all Super Admin financial KPIs match identically without double-counting between `orders` and `dgm_billing_ledger`. `TrendChart` groups dates dynamically using the active local/country timezone (`Intl.DateTimeFormat().resolvedOptions().timeZone`), never hardcoded UTC `toISOString()` or a single fixed country timezone.
  * `DGMSessionTrackingView.jsx` dynamically renders `All time (${metrics.totalDgmOrders} verified bills)` and includes unmatched legacy `resto_002` `orders` in `All Sessions` & `Billing Ledger` for `non_fine` mode so KPI cards and table row counts always match.
- **Permanent Primary QR vs Table QR Order List & Popup Rules (Nov 2026 — DO NOT CHANGE UNLESS EXPLICITLY INSTRUCTED)**:
  * **Primary QR (`!isTableMode`) for ALL restaurants (Fine-Dine & Non-Fine-Dine):** `YOUR ORDER LIST` below `LIVE PRICE SUMMARY` MUST show **ONLY** the single orange **`Back to Menu`** button. NEVER show `Confirm Your Order`, `YES, I ORDERED`, or the `Customer Order Confirmation` popup when browsing via Primary QR.
  * **Table QR (`isTableMode`) + `enableOrderManagement === true`:** `YOUR ORDER LIST` shows **`Confirm Your Order`** + **`Back to Menu`** (and live `DGM-XXXX` status after submission); waiter confirmation card & popup remain hidden.
  * **Table QR (`isTableMode`) + `enableOrderManagement === false`:** `YOUR ORDER LIST` shows the waiter confirmation card (`YES, I ORDERED` / `Not yet`), and closing **`Your Order List`** without confirming triggers the home-screen **`Customer Order Confirmation` Popup Modal** (`isAutoConfirmPopupOpen`). Closing the dish customization modal NEVER triggers the popup.
- **More Offers, Primary QR & Mobile Gesture Navigation Rules (Nov 2026)**:
  * `Menu & Specials` header displays the **`More Offers`** pill button; opening it fetches all active registered restaurants' live offers grouped restaurant-wise via `fetchAllPlatformOffers()`.
  * Both **`View Menu →`** and **`Explore Offer →`** navigate using the target restaurant's **Primary QR link** (`/<slug>`, zero `?table=` param). Primary QR visits (`!isTableTarget`) MUST NOT record `menu_scans`, create DGM orders, or start any Fine-Dine / Non-Fine-Dine session.
  * Cross-restaurant navigation from `More Offers` stores `dgm_more_offers_return_origin` and displays a **`Back to More Offers`** pill on the destination menu that returns to the previous restaurant with `More Offers` automatically reopened (`dgm_reopen_more_offers`).
  * Smartphone back-swipe (`popstate`) closes the topmost open modal (`dgmModal` stack) or returns to `More Offers` / stays guarded (`dgmMenuGuard`) instead of closing the digital menu tab; bottom-sheet modals support vertical swipe-down-to-close via `useBottomSheetSwipe`.
- **Digital Marketing & More Offers Paid Ads Rules (Phase 01 — Nov 2026)**:
  * Super Admin `Digital Marketing` (`DigitalMarketingView.jsx`) controls `More Offers Marketing` (`Phase 01`), while `Notification Marketing` (`Phase 02`) and `Banner Ads Marketing` (`Phase 03`) remain `Coming Soon`. Only Super Admin creates, edits, approves, pauses, or resumes campaigns.
  * Campaigns reuse existing published `featured_sliders` (`getRestaurantFeaturedSliders`) from the selected restaurant; unpublished/deleted sliders immediately stop delivering in `More Offers` without losing campaign analytics history.
  * **Paid Ad Delivery Rules:** `More Offers` modal ONLY displays offers belonging to active `More Offers Marketing` campaigns (`status === 'Running'`, `paymentStatus === 'verified_paid'`, current campaign-timezone date within `[startDate, endDate]`, `todayImpressions < dailyImpressionLimit`, same currency matches, and **never** on the advertiser restaurant's own digital menu). Un-campaigned organic sliders MUST NOT appear in `More Offers`. Multiple eligible campaigns rotate round-robin.
  * **Impression & Click Rules:** An impression (`recordAdImpression`) is valid ONLY when >=50% of a Sponsored offer card stays visible for >=1 continuous second (`IntersectionObserver`), deduplicated once per modal session. Pausing/resuming never resets historical impressions/clicks. Ad revenue (`campaignFee`) is tracked strictly separately from weekly `৳5` platform fee settlements.
  * **Impression, View & Click Separation + Serialized Writes (Nov 30, 2026):** `Impression` = >=50% card visible >=1s (serialized via `enqueueStoreMutation` so concurrent visible cards never drop counts); `View` = tapping **`Explore Offer →`** (`actionType === 'explore_offer'`); `Click` = tapping either **`Explore Offer →`** or **`View Menu →`**. Performance modal displays **`Campaign CTR`** (`Total Clicks / Total Impressions`) at the top and **`Offer CTR`** per offer row (`Offer Clicks / Offer Impressions`).
  * **Live Realtime Sync & Egress Guard (Nov 30, 2026):** `loadDigitalMarketingStore` uses a 15s in-memory TTL cache (`STORE_TTL_MS = 15000`) to protect Supabase's 5 GB/month free egress, while Realtime `postgres_changes` and `digital_marketing_updated` pass `forceRefresh = true` into `fetchDigitalMarketingOverview` and `activeDetailsCampaign` keeps open modals synced live without manual page reload.
- **Notification Marketing Rules (Phase 02 — Dec 01, 2026)**:
  * **Control Migration:** Restaurant Panel MUST NOT show `Auto Notification` toggles or `Bell` promotional broadcast buttons on Featured Sliders, nor call promotional notification broadcasts on slider create/edit. Only Super Admin creates, schedules, approves, pauses, or sends promotional notification campaigns via `Digital Marketing -> Notification Marketing`. (Order alerts, Platform Fee reminders, Featured Slider CRUD, and `restaurant_followers` remain intact.)
  * **Unique Token Tracking Logic:** Every notification dispatched to an eligible follower generates a unique `notif_token` bound to `(campaignId, recipientId, restaurantId, sliderId)` inside `notification_marketing_store_v1`. Clicking the notification triggers `trackNotificationClick` (`Unique Clicks +1`), and landing on the target restaurant's digital menu + successfully opening the offer view triggers `trackNotificationOfferLanding` (`Opened +1` & `Offer Views +1` together). Repeat opens/refreshes with the same token or direct non-token visits NEVER add counts.
- **Digital Ads Management System Rules (Dec 04, 2026)**:
  * **Unified Engine & Zero Duplicate Counters:** `RestaurantDigitalAdsView.jsx` (`Digital Ads` menu between `Settlement` and `Settings`, available to all approved restaurants without premium gating) reads directly from `digital_marketing_store_v1`, `notification_marketing_store_v1`, and `digital_ad_requests_store_v1` via `digitalAdsRequestService.js`. Shows both `restaurant_request` and `admin_direct` campaigns for `restaurantId`.
  * **Strict Control & Privacy Boundaries:** Restaurant Owner can ONLY submit/save ad requests (`Pending Approval`), respond to `Changes Requested`, and monitor read-only results (zero Pause/Edit/Cancel buttons on live campaigns, zero customer PII/phone numbers/push tokens exposed, Banner Ads stays `Coming Soon`). Only Super Admin reviews, edits, rejects, or idempotently approves requests via `Digital Marketing -> Ads Request` (`DigitalMarketingView.jsx`). Verified ad payment is required before launching paid campaigns or adding to `Total Ad Revenue`.
  * **Separation from More Offers Marketing:** Notification `Sent Count` MUST NEVER be added to More Offers `Impressions`. `Recent Campaigns` uses a `Campaign Type Switch` (`More Offers Marketing` | `Notification Marketing` | `Banner Ads`), while `Total Ad Revenue` sums verified paid campaign fees across both active channels separately from weekly `৳5` platform fee settlements.
- **Notification Marketing System V2 Rules (Dec 07, 2026)**:
  * **Dual Audience & Separate Weekly Allowances (Saturday–Friday, `Asia/Dhaka`):** `My Followers` (`native`, FREE, default 5 sessions/week, no package or paid slot required) and `All Followers (Platform-wide)` (`paid`, PAID, default 5 sessions/week, requires active Notification Package + available weekly paid slots + verified payment). Free and Paid weekly quotas are counted separately (`used + reserved`) and calculated from `weekStart` (historical records are never deleted).
  * **Single Shared Rate & Package Builder:** `rates.notificationRate` in `adsPricingService.js` (`ads_pricing_settings_v1`) is the single source of truth shared between `Ads Pricing Settings` (which now supports both `More Offers Marketing` and `Notification Marketing` packages) and `Notification Ads Settings`.
  * **Super Admin `Notification Ads Settings` Submenu:** Added under `Digital Marketing` (`Marketing Overview` | `Ads Pricing Settings` | `Notification Ads Settings`) in `SuperAdminPanel.jsx` (`NotificationAdsSettingsView.jsx`), preserving all existing left sidebar design/colors/icons/menu items untouched. Supports global limits, dynamic daily slot count + times, customer protection limits, and restaurant-specific paid weekly limit overrides (`updateRestaurantNotificationLimit` / `restoreDefaultRestaurantNotificationLimit`).
  * **Atomic Slot Reservation & Multi-Session Dispatch:** Paid slots (`Reserved` on request submit with 24h or T-30m hold expiry, `Booked` on approval, `Released` on reject/cancel) are reserved atomically with zero partial booking. Multi-session Paid Packages dispatch each session independently at its booked slot time with per-session unique tracking tokens (`resolveActorTrackingToken` scopes dedup per `sessionId`), Sent-based CTR (`UniqueClicks / TotalSent * 100`), `N/A` for unavailable `Delivered` counts, and unused prepaid budget return to `adsBalanceLedger`.
  * **Super Admin Unlimited Direct Sending Mode:** Allowed **ONLY** when `User Role = Super Admin AND Audience = Native Followers AND Delivery = Send Now AND Frequency Guard = Unlimited (0)`. Bypasses weekly quotas, slot validation, and marketing frequency caps while still enforcing follower consent, valid push subscriptions, tracking tokens, and recording sent timestamps into protection history.
  * **Independent Free Native vs Paid Platform-wide Rules (V2.1):**
    - **Free Native (`My Followers FREE`):** Sends strictly to a restaurant's own eligible followers (`1 session/day` via `freeDailyLimit`, `5 sessions/week` via `freeWeeklyLimit`, independent usage counter, zero customer-protection block from Paid campaigns or other restaurants). Restaurant Panel submissions auto-approve after 10 seconds (`autoApproveAt`).
    - **Paid Platform-wide (`All Followers PAID`):** Strictly excludes all followers of the advertising restaurant (`ownFollowerIds`, even if they also follow other restaurants) so budget only targets other restaurants' eligible followers. Requires manual Super Admin payment verification & slot approval. Enforces `dailyLimitPerRestaurantPerCustomer` (`2/day` per advertising restaurant, stored independently in `paidByRestaurantCustomer`) without blocking or being blocked by Free Native sends.
    - **Slot Calendar Color Legend:** `Available` (White), `Selected` (Orange), `Booked` upcoming (Success Green), `Booked (Past)` (Navy-Blue), `Time Passed` unbooked (Red).
  * **Smart Native Notification Queue System (Per-Customer FIFO):**
    - Multiple restaurants sending Free Native notifications to the same customer no longer burst simultaneously: `dispatchNotificationCampaign` checks per-customer `customerLastNativeSentAt[cid]` + existing `'Queued'` items in `nativeDeliveryQueue` and spaces deliveries strictly by `nativeDeliveryIntervalMinutes` (`30` minutes default, configurable by Super Admin in `NotificationAdsSettingsView.jsx`).
    - FIFO priority (`First Come, First Served` by `scheduledForMs` / `createdAt`). `processDueNativeNotificationQueue` + `scheduleNextNativeQueueTimer` deliver each due queued item to `[item.customerId]` via `broadcastRestaurantNotification` and settle the campaign once all queued items are sent or cancelled.
    - Completely isolated from Paid Platform-wide campaigns and bypassed by Super Admin `Unlimited + Send Now`.

- **Customer Payment System Rules (Dec 12–13, 2026)**:
  * **Strict Separation from PhoneMenu ৳5 Platform Fee Settlement:** Customer food payments (`customer_payments`, `payment_intents`, `restaurant_payment_settings`, `restaurant_payment_providers`) are completely isolated from `menu_scans`, `dgm_table_sessions`, `dgm_billing_ledger`, and `settlements`. Recording, verifying, rejecting, collecting, or manually adding a customer payment MUST NEVER generate QR scans, DGM orders (for walk-ins), or ৳5 platform fees.
  * **Existing Restaurant Panel Left Sidebar Preserved:** Never replace or alter `RestaurantPanel.jsx`'s existing left sidebar navigation menu design or items when updating Payments or other views.
  * **Dynamic Country-Independent Providers & Zero Demo Data:** Never hardcode default bKash/Nagad providers or enforce 11-digit country-specific phone regexes on `merchant_number` or `customer_payment_number`; preserve leading `0`, `+`, and alphanumeric handles.
  * **Independent Order & Payment Statuses:** `orders.order_status` (`pending`/`preparing`/`completed`/`cancelled`) and `customer_payments.payment_status` (`awaiting_collection`/`pending_verification`/`collected`/`verified`/`rejected`) are strictly independent. Only `collected` and `verified` count toward `Collected Today` and `All-Time Collected`.
  * **Image Processing & HD Receipt Preservation:** `compressImage()` in `3d-menu/src/lib/imageCompressor.js` returns `{ dataUrl, ... }` (always unwrap `.dataUrl` before calling `uploadMediaFile()`). Payment screenshots `<= 2 MB` must skip lossy compression so bank/wallet Trx IDs stay razor-sharp in the zoomable Lightbox.
  * **Self-Hosted PostgREST Schema Cache:** After applying DDL migrations on `phonemenu-selfhosted`, run `NOTIFY pgrst, 'reload schema';` so the REST API immediately recognizes new tables/columns.
  * **Incremental Order Update Payments (`Update Your Order`):** When a customer adds items to an ongoing order and `Customer Payments` is active, `CustomerPaymentModal` opens in `addon_update` mode charging only `selectedListGrandTotal - sum(non-rejected expected_amount)` and appends a separate `customer_payments` row (`Payment #2`, etc.) linked to the same `order_id` without altering `orders.order_status` or overwriting Payment #1.
  * **Live Checkout Payment Verification:** Always refresh/verify `fetchRestaurantPaymentSetup(currentRestoId)` when `Your Order List` opens and before direct order fallback in `handleConfirmDirectMenuOrder` / `handleUpdateDirectMenuOrder` so `CustomerPaymentModal` is never bypassed due to stale state.
  * **Order Card Sub-Cards & Structured Line Breakdown (`App.jsx`, `RestaurantOrderManagementView.jsx`):** `buildDirectOrderItemsPayload` saves structured `portionsList` & `addonsList` on new `orders.items` while retaining `portion`/`addons` strings; `RestaurantOrderManagementView` renders separate bordered food item sub-cards with inline `Qty N` badge and orange dotted `SIZE / PORTION` & `EXTRA ADD-ONS` timeline rows.
  * **Media Upload Production Guard & Payment UI Polish (`mediaStorageService.js`, `CustomerPaymentModal.jsx`, `CustomerPaymentReviewModal.jsx`):** Production builds without `VITE_MEDIA_UPLOAD_URL` return compressed inline Data URLs immediately without calling missing `/api/media/upload` (zero `405`/`522` console errors); `CustomerPaymentModal` uses `overflow-y-auto no-scrollbar`; Lightbox `Original` button opens `data:` URIs via `URL.createObjectURL(blob)`.
  * **Order Management Mobile & Tablet App Layout (`RestaurantOrderManagementView.jsx`, `RestaurantPanel.jsx`):** Uses `xl:hidden` for dedicated App UI (< 1280px: Mobile 1-col / Tablet 2-col cards, Refresh + Search + Payment/Sort Filter, 5-tile mobile / pill tablet status tabs, compact single-strip payments, centered square pagination) while keeping Desktop (`hidden xl:block`) and `RestaurantPanel` navigation intact.
  * **Fixed-Height Equal Order Cards & Live Provider Logo Sync:** `RestaurantOrderManagementView` uses `h-[260px]` `.order-items-scroll` (`ScrollableOrderItemsBox` with `Order items (N)`, `View all`, and floating `N more item(s)` pill), per-item `Item Total` footer bar on food item sub-cards, status-indicated card borders (static green `Completed`, static red `Cancelled`, blinking blue `Preparing`, blinking amber `Pending`), compact payment strip (`No payment details` / 1-payment strip / `N payments` modal), compact 4-row `renderCompactMobileOrderCard` for `< 1280px` Mobile/Tablet grids, pure white (`Dark`) / pure black (`Light`) high-contrast text across Mobile/Tablet Search/Tabs and `Order Details` modal (`Table`, `Workflow Status`, `SIZE/PORTION`, `EXTRA ADD-ONS`, `Item Total`, `Subtotal`/`VAT`/`Service Fee`), and `resolveLiveProviderLogo` + `saveRestaurantPaymentSetup` DB sync for live provider logos.
  * **Platform Fee Due Settlement Modal Rules (`RestaurantDueSettlementModal.jsx`, `revenueSettlementService.js`):** Guard initialization `useEffect` with `wasOpenRef` so background `unpaidCycles` updates while picking a mobile photo never wipe typed Mobile/Trx ID inputs; use `accept="image/*"` (no `application/pdf` or `capture`) so mobile devices open Gallery; payment screenshot is optional (`submitRestaurantPaymentProof` allows empty `screenshotUrl`).
  * **24/7 Ad Delivery Bot Rules (`ad_bot_settings`, `ad_bot_logs`, `run_ad_delivery_bot_tick`, `AdDeliveryBotView.jsx`):** Runs every 10 minutes via Self-Hosted Supabase `pg_cron` (`phonemenu_ad_delivery_bot_10m`) plus manual `Run Bot Tick Now`; only affects active `verified_paid` `More Offers` campaigns where `campaign_overrides -> restaurant_overrides -> global_enabled` evaluates ON; subtracts genuine customer impressions/views/clicks first before filling remaining daily/campaign gap within hard caps (`dailyImpressionLimit`, `maxTotalImpressions`) using configurable View Rate (`10–18%` default) & CTR (`5–10%` default); spreads `...bucket` inside `recordAdImpression` so genuine visits never wipe `botImpressions`/`botViews`/`botClicks`, and attributes bot batches into `sourceStats` across random active platform restaurants (`Where your ad appeared`).
  * **Documentation Rule:** Always append completed task summaries, DB migrations, and architectural invariants to `work.md`, `Database_Work.md`, and `memory.md` after completing a task.
  * **More Offers Social Engagement & Bot V2 Rules (`App.jsx`, `digitalMarketingService.js`, `adBotService.js`, `AdDeliveryBotView.jsx`):** Love React (`2.5s` `animate-heart-bounce`), rich Image Share (`openSlide` + `share_cid` Primary QR link with NO `table=` param = zero scans, +1 View & +1 Click on receiver open), and Follow (`recordRestaurantFollow` + golden `✓` badge) live in the `More Offers` card footer. Super Admin controls Bot V2 `Like Rate (4–9%)`, `Share Rate (1.5–4%)`, and `Follow Rate (1–3%)`; Bot `Follows` only increment campaign analytics (`dailyStats`/`sourceStats`) and NEVER insert synthetic rows into `restaurant_followers`. Both `Ad Performance` and `Campaign Performance` modals use a 7-card horizontal KPI slider with `<` / `>` controls for Likes, Shares, and New Followers.
  * **Ad Delivery Bot Form Dirty Guard & Reset (`AdDeliveryBotView.jsx`):** Keep `restaurantsRef` outside `loadAll` dependencies and guard `setFormState` with `isFormDirtyRef` so background `restaurants` polling never resets edited rate inputs (`Like %`, `Share %`, `Follow %`, `View %`, `CTR %`); `Reset Defaults` loads defaults into local form state only and requires clicking `Save Bot Settings`.
  * **Ad Delivery Bot 2s Live Health Monitor (`get_ad_bot_live_health`, `adBotService.js`, `AdDeliveryBotView.jsx`):** Probes `get_ad_bot_live_health()` every 2 seconds (never simulated, pauses when hidden) to verify live VPS/DB round-trip latency, `pg_cron` active schedule, last 6 `cron.job_run_details` runs, and exact hourly pacing curve state (`Active` or `Running` campaigns). In `peak_weighted` mode, if `todayImpressions` already leads the current hour's Dhaka curve (`e.g. 13/100 at 6 AM` vs ~`7%`), `pg_cron` runs cleanly and logs zero delivery until the hourly target curve catches up.
  * **React Hook & Production Verification Rule (`AdDeliveryBotView.jsx` / Global):** Never place `useMemo`, `useEffect`, or `useState` inside `.map()` callbacks or nested helper callbacks (causes Minified React Error `#310`). Always verify every component edit with `npm run build` (`Exit code 0`) and confirm hook order top-level before delivering final results.
  * **Live Food Menu Catalog Followers (`RestaurantPanel.jsx`, `digitalMarketingService.js`):** **`Total Followers`** and **`Today Followers`** sum genuine `restaurant_followers` + campaign `botFollows` via `getRestaurantBotFollowerCounts(panelRestoId)` with real-time updates on `platform_settings:id=eq.digital_marketing_store_v1`, ensuring bot follows show up in catalog KPIs with zero double-counting and zero synthetic push tokens.
  * **`More Offers` Social Assets (`3d-menu/src/assets/icons/`, `App.jsx`):** Uses the exact custom PNG assets (`more_offers_love.png`, `more_offers_love_active.png`, `more_offers_share.png`) sized symmetrically (`w-[26px]`–`30px`) with `text-[18px] sm:text-[19px] font-extrabold` counters and `h-10 border-2 border-[#FFB800]` `+ Follow` button.
  * **Incoming Order Voice Notification System (`voiceOrderAlertService.js`, `SystemConfigurationView.jsx`, `RestaurantPanel.jsx`):** Config persists in `platform_settings` (`id = 'voice_order_alert_config_v1'`) and syncs live via Realtime. `RestaurantPanel` monitors non-empty `pending`/`confirmed` orders across all tabs and runs a non-overlapping female voice loop (with optional 2-tone chime and optional uploaded studio MP3/WAV) every `repeatIntervalSeconds` (`5s` default) until all pending orders move to `Preparing`/`Completed`/`Cancelled`; browser autoplay is unlocked on first user gesture or via the floating alert bar's `Enable Sound` / `Mute 1m` / `Open Orders` controls.
  * **Floating Voice Alert Bar Mobile Safe-Zone & UX (`RestaurantPanel.jsx`):** Anchored at `bottom-24 right-3 sm:bottom-5 sm:right-5` (above mobile bottom nav bar), freely draggable via pointer events (`voiceBarDragRef` + viewport clamp), and minimizable to a compact right-side pill (`isVoiceBarMinimized`) that maximizes on tap.
  * **Menu Builder `Add New Food` Responsive App Layout (`AddFoodWizard.jsx`, `AddFoodWizardMobile.jsx`, `ConfirmDeleteModal.jsx`):**
    * **Strict Viewport Split (`< 1280px` vs `>= 1280px`):** Desktop Web (`>= 1280px`) renders the original `AddFoodWizard.jsx` layout verbatim; Mobile & Tablet (`< 1280px`) renders `AddFoodWizardMobile.jsx` (Steps 1–3, Header, Stepper, `h-[38px]` centered Footer, no empty input placeholders, full-width centered `Use shared list`, no portion pill highlights, horizontal `2. Size & price` + `16px` currency selector, and exact Step 1–4 typography scale).
    * **Global Delete Warning Popup (`ConfirmDeleteModal.jsx`):** All delete/remove actions across `AddFoodWizard.jsx`, `RestaurantPanel.jsx` (food, category, subcategory, slider, clear chat), and `TableQRManagement.jsx` use `ConfirmDeleteModal` instead of `window.confirm` or direct unconfirmed deletes.
    * **Customer Menu Portion-Wise Add-ons (`App.jsx`):** When `isPortionWise` is active and `selectedPortions.length === 0`, `activeAddonPortionIdx` is `-1` so portion-specific add-ons stay hidden until a portion is tapped/selected.
    * **Portion-Wise Extra Persistence (`AddFoodWizard.jsx`):** `isPortionWiseSave` checks `hasExtraChoices && hasDifferentSizes && portions.some(validOpts)` regardless of current dropdown selection, and `resetForm` prefers `firstPortionAddonIdx >= 0` so per-portion extras always persist across reloads. Save pipeline (`AddFoodWizard` -> `RestaurantPanel` -> `App` -> `menuStore.syncFoodToSupabase`) is fully `async`/`await`, returns `{ ok, error }`, invalidates remote cache before & after `upsert`, shows `Saving...` spinner while awaiting DB, and surfaces errors inline without closing the modal. `resetForm()` also restores saved `defaultSizeIndex` and reads both `addonsConfig.addons` and `addonsConfig.extraOptions`.
    * **AudioContext Autoplay Safety (`voiceOrderAlertService.js`, `RestaurantPanel.jsx`):** Only create/resume `AudioContext` inside a verified user gesture (`navigator.userActivation`), removing listeners immediately after first unlock.
  * **Featured Special Slider Editor (`FeaturedSliderWizard.jsx`, `featuredSliderEditor.css`):** Matches `PhoneMenu-Featured-Slider` template across Mobile (`<= 759px` tabbed), Tablet (`760–980px` 2-col), and Desktop/Landscape (`>= 981px` `1128×930`) with all styles scoped under `.pm-fse-host` (Light & Dark themes), zero demo data/localStorage fallback, live Food Picker dialog, pointer/keyboard drag reorder on `.grip`, existing `compressImage`+`uploadMediaFile` 16:9 background uploader, independent EN/বাংলা & Menu/Details live preview (never fires orders/analytics), discard guard, and awaited `syncSliderToSupabase()` returning `{ ok, error }`.
    * **CSS Scoping Rule (`:where()`):** Always write scoped template element resets as `:where(.wrapper) <tag>` so `(0,1,1)` resets never override single-class `(0,1,0)` component rules (`button`, `p`, `input`); keep `.pm-fse-item input` at `14px` and Food Details modal description in `App.jsx` at `text-[14px] leading-[1.6]`.
    * **Mobile Keyboard & Stepper CTA:** On `<= 759px`, `.pm-fse-host` tracks `visualViewport` `height` + `offsetTop` with opaque `background: var(--pale)` to prevent keyboard peek-through; primary button displays `Next` on `Offer`/`Includes` tabs and `Publish Slider`/`Update Slider` (capital `S`) only on `Preview` (and on `>= 760px`).
  * **International Native Menu Language (`translations.js`, `menuStore.js`, `RestaurantPanel.jsx`, `LanguageSelectionModal.jsx`, `FeaturedSliderWizard.jsx`, `CustomerPaymentModal.jsx`, `App.jsx`):** `restaurant_settings.native_language` stores each restaurant's chosen native language (15 options in `AVAILABLE_LANGUAGES`, `bn` default fallback for legacy BD rows). Changing the **Native Menu Language** dropdown beside **Active Currency Symbol** dynamically updates `Category Name (...)`, `Sub-Category Name (...)`, `Quick Suggestions`, `Common Food Types`, `AddFoodWizard`, `FeaturedSliderWizard` (`nativeLang.nativeName`, `optionalLabel`, `dir`, `lang`), the customer **`Choose your language`** modal, the top-right Language Switcher Pill, **`CustomerPaymentModal`** (all 3 steps + errors + receipt), Order List post-payment live payment status strips, follower notifications, and legacy cart/checkout modals. `document.documentElement.dir` is always kept `'ltr'` so switching to `ur`/`ar` translates text/badges/UI without flipping the digital menu layout, and `translations.js` + `formatBadgeText()` + `App.jsx` support all 15 languages without falling back to English.
  * **Public Menu Logo & Mobile Payment Details Safety:** Top-bar restaurant logo in `App.jsx` / `RestaurantHeader.jsx` MUST remain static (no `onLogoClick` redirect to `navigateToAdmin`). Order Details modal payment strip in `RestaurantOrderManagementView.jsx` stacks vertically on mobile (`flex-col sm:flex-row`) with `w-full sm:w-auto` button so `Verify Payment` never overlaps `Pending Verification`.
  * **Hours, Browser Tab & Location (`restaurantHours.js`, `HoursTabLocationSection.jsx`, `hoursTabLocation.css`, `RestaurantPanel.jsx`, `RestaurantHeader.jsx`, `App.jsx`):**
    * `restaurant_settings` columns: `opening_hours` (`jsonb`), `site_title`, `favicon_url`, `short_address`, `maps_destination`, `maps_place_id`. Never seed demo values or `localStorage` demo keys.
    * Dynamic `document.title` & managed `<link rel="icon" data-pm-favicon="true">` apply on Restaurant Panel (`/:slug/admin`), Restaurant Login page (preserved after logout), AND Customer Public Digital Menu (`/:slug`). Reset to `3D AR Digital Menu` on Super Admin / root landing / unconfigured tenants.
    * Customer header shows live green `Open Now` / red `Closed` (localized across 15 languages, minute-boundary + `visibilitychange` timer) ONLY when NOT in Table QR mode (`Table 01` stays unchanged). Status is strictly informational and never alters order, payment, QR session, or DGM billing logic.
    * Keep `.pm-hours` CSS resets wrapped in `:where(.pm-hours)` with container queries and `.pm-hours--dark` overrides; keep `.restaurant-location-pill` slightly taller with bottom padding inside `.restaurant-header` so it never touches the lower edge.
    * **Native Status Font Size, Direct Maps Routing & Crisp Favicon (`RestaurantHeader.css`, `restaurantHours.js`, `App.jsx`, `HoursTabLocationSection.jsx`):** Keep `.restaurant-brand.is-native-script` at `13.5px` (`12.5px` mobile). Always append `travelmode=driving` in `buildGoogleMapsDirectionsUrl()` and bypass `maps.app.goo.gl` short links in `headerMapsLink` (fallback to name + short address) so mobile never shows the white redirect spinner. Always run `optimizeFaviconForBrowserTab()` (alpha-trim + multi-step halving to `32px` & `180px`) and sync `apple-mobile-web-app-title` / `application-name` / `og:title` alongside `document.title`.
  * **Digital Ads Mobile & Tablet App Layout & Audience Privacy (`DigitalAdsMobileTabletView.jsx`, `digitalAdsMobileTablet.css`, `RestaurantDigitalAdsView.jsx`):**
    * `< 1280px` renders `DigitalAdsMobileTabletView` matching the `Digital Ads · PhoneMenu` template (`< 740px` Mobile single-col + stepped wizard + bottom-sheet Request Details + sticky CTA safely above bottom nav; `740px–1279px` Tablet 2-col cards + 2-col editor); `>= 1280px` keeps the original Desktop Web layout (`hidden xl:block`) and modals (`isDesktopViewport && ...`).
    * Never expose the platform-wide total eligible follower count (`notifAudienceCounts.all`) to restaurants in Paid Notification Ads UI or summaries: always show `Paid Notification Ads` / `Total Platform Audience Targeted` / `Total Platform Audience`, `Total Estimated Notifications`, and `Up to {perSend} Per Notification Send · Total Platform Audience Target {maxNotifications}`. Free `Your Followers` continues showing the restaurant's own eligible follower count.
    * `Completed` campaign status badge uses Success Green (`emerald` / `.pm-ads-pill.green`). Package cards use `{n} Notification Send(s)/Week` and `Up to {limit} Notifications Per Send`.
    * **Exact Template Parity & Slot Fetch Fix:** Always trigger `refreshNotificationRequestContext(targetWeek, true)` inside the `useEffect` when switching `reqChannel` to `'notification'` if `!notifWeekAvail[notifWeekStart]?.days?.length` so slots never stay at `0`. Keep the mobile sticky `Request New Ad` footer flush at `bottom: 0`, keep `RestaurantPanel`'s own top bar without a duplicate inner header, render `Request details` + More Offers callout, `How it works` + `Status` pill on Review, and the in-app `Discard unsaved changes?` modal (never `window.confirm`).
