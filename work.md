# Universal Digital Food Menu & Restaurant Panel — Development Log (`work.md`)

This file records all architectural specifications, resolved issues, feature implementations, and system rules to ensure future development preserves existing behavior and avoids regressions.

---

## 1. Core Architecture & Navigation Rules

### A. Restaurant Panel Navigation Gating (Super Admin Controlled)
- **Rule:** By default, **NO restaurant account has Order Management, Dashboard, or Payments activated**.
- **Default Navigation Menu Items (Standard Plan):**
  1. `Food Items & Publish` (Default landing tab `/admin`)
  2. `Create Category`
  3. `Create Sub-Category` (Food Type — optional classification)
  4. `Featured Sliders` (Featured Specials banner manager)
  5. `Settings` (Restaurant Profile, Logo, ID, Password, Email)
  6. `Support` (Ticket Submission + 24/7 Live Care Chat)
- **Premium Features (Super Admin Enabled):**
  - `Dashboard` (6 Top metric cards, analytics graphs, live orders table)
  - `Order Manage` (Live order status pipeline: Pending, Preparing, Completed, Cancelled)
  - `Payments` (DGM Payments transaction log: bKash, Nagad, Card, Cash)
- **Configuration Switch:** Stored in `menuStore.js` under `dgm_super_admin_config`. A Super Admin Simulator modal (`setIsSuperAdminModalOpen`) is provided in the sidebar to toggle between Standard and Premium states for live testing.

---

## 2. Resolved Historical Issues & Fixes (DO NOT RE-INTRODUCE)

### Bug 1: White Screen Crash on `/admin` Direct URL Navigation
- **Root Cause 1:** `App.jsx` checked only `window.location.hash === '#admin'` and ignored `window.location.pathname.includes('/admin')`. Navigating directly to `http://localhost:5173/admin` caused the app to attempt rendering the customer menu.
- **Root Cause 2:** Items loaded from Supabase or newly created items without `old_price` threw an unhandled `TypeError: activeFood.oldPrice.toFixed is not a function`.
- **Permanent Fix:**
  - `checkIsAdminRoute()` checks `pathname`, `hash`, and `search`.
  - Added safe numeric fallbacks: `Number(activeFood?.price || 0).toFixed(2)` and `{activeFood?.oldPrice ? ... : null}`.
  - Wrapped root in `ErrorBoundary.jsx` to eliminate blank white screens permanently.

### Bug 2: Body Scroll Lock Across Admin Panel
- **Root Cause:** `body { overflow: hidden }` in `index.css` froze vertical scrolling for desktop and mobile admin screens.
- **Permanent Fix:** Converted to `body { overflow-y: auto }` with independent container scrolling where appropriate.

### Bug 3: Duplicate Category Names in Dropdown
- **Root Cause:** Hardcoded categories were merged repeatedly with Supabase categories.
- **Permanent Fix:** All category lists are de-duplicated via `Array.from(new Set(categories.filter(Boolean)))`.

### Bug 4: Form Input Persistence After Publishing
- **Root Cause:** Form state in `AddFoodWizard` was not reset upon modal close or save.
- **Permanent Fix:** Implemented `resetForm()` hook resetting all inputs on open/save/cancel.

### Bug 5: TDZ ReferenceError: Cannot access 'carouselItems' before initialization
- **Root Cause:** `carouselItems` was referenced inside a `useEffect` hook dependency array (`[isMenuOpen, carouselItems.length]`) before its `const carouselItems = ...` declaration later in the component body.
- **Permanent Fix:** Moved `activeFeaturedSliders` and `carouselItems` `useMemo` declarations to the top of `App.jsx` right after state declarations, guaranteeing they are initialized before any `useEffect` runs.

### Bug 6: ReferenceError: useEffect is not defined in RestaurantPanel.jsx
- **Root Cause:** `useEffect` hook was used to fall back active tab when premium was disabled, but `useEffect` was missing from the React import statement on line 1 of `RestaurantPanel.jsx`.
- **Permanent Fix:** Added `useEffect` to `import React, { useState, useEffect, useMemo } from 'react';` in `RestaurantPanel.jsx`.

### Bug 7: ReferenceError: Star is not defined in RestaurantPanel.jsx
- **Root Cause:** The `Star` component was used for rendering food rating badges in the restored food catalog cards, but `Star` was omitted from the `lucide-react` import statement in `RestaurantPanel.jsx`.
- **Permanent Fix:** Added `Star` to the `lucide-react` import list in `RestaurantPanel.jsx`.

### Bug 8: Duplicate 'All' Button in Category Filter Bar
- **Root Cause:** `'All'` was present in the stored category list and `initialCategories`. When `RestaurantPanel.jsx` mapped `uniqueCategories` while also rendering an explicit 'All' button, two 'All' pills appeared.
- **Permanent Fix:** Excluded `'All'` / `'all'` from `uniqueCategories` and `initialCategories`, treating 'All' exclusively as a filter state rather than a stored category.

### Bug 9: Featured Slider Wizard Retaining Previous Info on New Create
- **Root Cause:** Form state in `FeaturedSliderWizard.jsx` was not resetting on open when creating a new slide, and was pre-selecting the first food item automatically.
- **Permanent Fix:** Supported `editingSlider = null` pattern: new slide opens with empty inputs and placeholder dropdown, while editing loads exact slide data.


---

## 3. UI/UX Design System Guidelines
- **Corners:** Strictly `rounded-[3px]` (3px radius) across all Restaurant Panel panels, inputs, buttons, cards, and modal wizards. Zero sharp 0px or rounded-full AI-signature bubbly shapes.
- **Theme:** Default is **Light Mode** (`#F8FAFC`, `#FFFFFF`, `#E2E8F0` border), with a toggleable **Dark Mode** (`#0B0F19`, `#111827`, `#1E293B` border).
- **Styling:** Developer/SaaS traditional layout, high contrast, clean typography, responsive sidebar with mobile drawer.

---

## 4. Feature Implementations

### 1. Food Items & Publish (Restored to Approved Spec)
- **Layout:** Exactly matches screenshot `media_1793463899260_9734ad19.jpg`:
  - **Universal Digital Menu Engine Banner:** Gradient badge, Live Food Menu Catalog heading, descriptive paragraph, and 2 right-side stats boxes (`TOTAL ITEMS` & `CATEGORIES`).
  - **Controls Row:** Left search input (`Search by food title or category...`) and right category filter pills (`All`, `Main Course`, `Appetizers`, `Beverages`, `Dessert`).
  - **3-Column Prominent Card Grid:**
    - Top framed food image box (`h-48`) with overlaid top-left tag badge (`BEST SELLING`), top-right rating badge (`★ 4.9`), and centered food photo (`max-h-36 max-w-[85%]`).
    - Title & Price header, category & subcategory line, 2-line description snippet, portion & add-on badges (`2 Sizes`, `3 Add-ons`).
    - Footer with `✔ Live on Menu` status toggle button and delete trash icon button.

### 2. Create Sub-Category (Food Type)
- **File:** `src/admin/RestaurantPanel.jsx`
- **Capabilities:**
  - Select parent category (e.g. Main Course, Appetizers, Beverages, Dessert).
  - Define granular food type (e.g. Biryani & Rice, Burgers, Sourdough Pizza, Mocktails).
  - Quick-add suggestion badges, deletion, and catalog dish count tracking.
  - Synchronized directly to Supabase `subcategories` table.

### 3. Featured Sliders Engine (Digital Menu Promo Carousel)
- **Files:** `src/admin/FeaturedSliderWizard.jsx`, `src/admin/RestaurantPanel.jsx`, `src/App.jsx`
- **Capabilities:**
  - Promotional badge input (e.g. CHEF SPECIAL, WEEKEND DEAL, 20% OFF).
  - Main Title and Subtitle inputs.
  - Promo Food Dropdown: Selects dish from menu catalog with automatic price and transparent PNG cutout image pre-filling.
  - Live 2-step wizard: Step 1 = Configure, Step 2 = Exact Digital Menu Hologram Live Preview.
  - Synchronized directly to Supabase `featured_sliders` table.
  - Customer Digital Menu dynamically rotates through active sliders (`featuredSliders.filter(s => s.isActive)`).

### 4. Settings Section & Dynamic Currency Engine
- **File:** `src/admin/RestaurantPanel.jsx`, `src/App.jsx`
- **Capabilities:**
  - Restaurant Name, Tagline, Brand Logo (URL or path with preview).
  - Currency selector (`$`, `৳`, `€`, `£`, `₹`, `AED`).
  - **Dynamic Digital Menu Currency Propagation:** Changing currency in Settings now immediately updates all price tags across the customer 3D Digital Menu, customize modals, cart, and payment checkouts.
  - Table count settings and credentials management.
  - Synchronized directly to Supabase `restaurant_settings` table.

### 5. Universal Editing System Across All Entities
- **Food Items:** Edit button on each catalog card opens `AddFoodWizard` in edit mode with pre-filled portions, add-ons, photos, and preserves ID.
- **Categories:** Inline edit with Save/Cancel triggers updates to all dishes under that category and syncs to Supabase.
- **Sub-Categories:** Inline/modal editor to change Food Type name and parent category.
- **Featured Sliders:** Edit button on slider cards reloads `FeaturedSliderWizard` in edit mode to modify promo food, title, badge, or image.

### 6. Support Section & Real-Time Interactive Live Care
- **File:** `src/admin/RestaurantPanel.jsx`
- **Capabilities:**
  - **Redesigned SaaS UI:** High-contrast layout, 4 status cards (`Total Tickets`, `In Queue`, `Resolved`, `Live Desk Status`), crisp typography and labels.
  - **Priority Tickets:** Form with Priority dropdown (Low, Medium, High, Urgent), category tags, issue message, and case logs with Official Specialist Response cards.
  - **24/7 Live Care Chat:** Real-time chat dialogue. Welcomes owner, allows instant messaging, simulates "Specialist is typing..." state, provides automated technical operation replies, scrolls smoothly, and supports chat clearing.
  - Synchronized directly to Supabase `support_tickets` and `support_chat_messages` tables.

---

## 5. Cloud Database Integration (Supabase)
- **Project:** `Digital Food Menu` (`rsbwehchoovcmaclssuh.supabase.co`)
- **All 10 Tables Active:**
  1. `restaurants`
  2. `categories`
  3. `subcategories`
  4. `food_items`
  5. `featured_sliders`
  6. `restaurant_settings`
  7. `support_tickets`
  8. `support_chat_messages`
  9. `orders`
  10. `payments`
- **Sync Functions in `menuStore.js`:**
  - `syncFoodToSupabase`, `deleteFoodFromSupabase`
  - `syncCategoryToSupabase`, `deleteCategoryFromSupabase`
  - `syncSubcategoryToSupabase`, `deleteSubcategoryFromSupabase`
  - `syncSliderToSupabase`, `deleteSliderFromSupabase`
  - `syncSettingsToSupabase`
  - `syncTicketToSupabase`
  - `syncChatMessageToSupabase`
  - `fetchRemoteData` (queries all 7 core tables in parallel)

---
*Last updated: 2026-11-01*


---

## 6. Polish & Bug Fixes (Batch Update 2026-11-02)

### Item 1: Featured Slider Wizard Dropdown Selection
- **File:** `3d-menu/src/admin/FeaturedSliderWizard.jsx`
- **Fix:** Added `handleFoodSelect` function and stringified food ID values (`value={String(f.id)}`). Selecting any item from the "Select Promo Food Item" dropdown immediately populates Title, Subtitle, Price, and Food Image in both the form and live digital menu preview. Reset form on opening ensures fresh empty state.

### Item 2: Customer 3D Menu Drawer Cleanup
- **File:** `3d-menu/src/App.jsx`
- **Fix:** 
  - Removed manual chevron overlay buttons (`<` and `>`) from the `FEATURED SPECIALS` slider card.
  - Removed `"Swipe or tap to view"` text.
  - Removed `"Select a category or explore featured dishes"` subtitle under `Menu & Specials` title.
  - Maintained smooth 5-second auto-rotation with hover/touch pause.

### Item 3: Dynamic Currency Propagation in Customization Sheet
- **File:** `3d-menu/src/App.jsx`
- **Fix:** Replaced hardcoded `$` in portion final price (`{currency}{portionFinalPrice.toFixed(2)}`) and bottom total settlement row (`{currency}{cardGrandTotal.toFixed(2)}`). Selecting BDT (`৳`) in Restaurant Settings propagates immediately to portions and grand totals.

### Item 4: Edit Food Modal Header & Note Cleanup
- **File:** `3d-menu/src/admin/AddFoodWizard.jsx`
- **Fix:** Removed Bengali placeholder note (`বাস্তব Panel-এ...`) in Step 3. Replaced modal header title with enterprise SaaS chip layout (`Edit Food Item` + title badge chip) with crisp high-contrast typography.

### Item 5: Unified Corner Radius to 5px (`rounded-[5px]`)
- **Files:** `RestaurantPanel.jsx`, `RestaurantLogin.jsx`, `ErrorBoundary.jsx`, `AddFoodWizard.jsx`, `FeaturedSliderWizard.jsx`, `App.jsx`
- **Fix:** Systematically migrated all 113+ occurrences of `rounded-[3px]` to `rounded-[5px]` across cards, buttons, inputs, modals, and tables.

### Item 6: Step 4 Customer Menu Preview Cleanup
- **File:** `3d-menu/src/admin/AddFoodWizard.jsx`
- **Fix:** Removed `View Backend Data` button and JSON debug drawer. Removed `Ready to Publish` badge. Kept the clean realistic food card preview.

### Item 7: Support Ticket History UI Redesign
- **File:** `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix:** 
  - Increased subject typography to `text-base font-bold` and message text to `text-sm`.
  - Removed cluttering micro-badges (`Resolution SLA: ~15 mins`, `Assigned`).
  - Redesigned Official Support Response into a sleek accent box with a warm orange left border (`border-l-4 border-l-orange-500 bg-orange-50/40 dark:bg-[#0B0F19] p-3.5 rounded-[5px]`).

### Item 8: Featured Specials Slider Engine in Restaurant Panel
- **File:** `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix:**
  - Upgraded subtitle under `Featured Specials Slider Engine` to `text-sm text-slate-600 dark:text-slate-400 font-normal leading-relaxed max-w-2xl mt-1`.
  - Upgraded banner card gradient to luxury dark hologram background (`bg-gradient-to-r from-[#151a26] via-[#10141e] to-[#0a0d13] text-white border-b border-slate-800`), eliminating washed-out pink in light mode.
  - Linked price display to dynamic `{currency}`.
  - Upgraded food photo thumbnail container with smooth drop-shadow scaling.

### Item 9: Design System Contract (`design.md`)
- Created `f:\Project Digital Menu\design.md` detailing every design token, typography standard, color code, corner radius standard (`5px`), and view component specification. Serves as the immutable UI/UX contract for all future development.

---
*Last verified & build passed: 2026-11-02*


---

## 7. Featured Slider Cloud Fix, Sidebar Minimize & Top Bar Redesign (2026-11-02)

### Bug 10: Featured Slider Creation Failed to Save in Supabase Table & Frontend
- **Root Cause:** In Supabase `featured_sliders` table, `display_order` was defined as Postgres `integer` (4-byte signed, max 2,147,483,647). `FeaturedSliderWizard` was passing `Date.now()` (1,793,561,104,894) which caused a silent Postgres error `22003: value out of range for type integer`. Consequently, no row was inserted into Supabase, and when the customer menu mounted, `fetchRemoteData()` refreshed from Supabase, reverting to only the 2 pre-existing sliders.
- **Fix:**
  - Ran migration `ALTER TABLE featured_sliders ALTER COLUMN display_order TYPE BIGINT;` and for `subcategories` table as well.
  - Updated `syncSliderToSupabase` in `menuStore.js` to log errors with `console.error` and properly cast `display_order`.
  - Tested upsert with live node script; insertion succeeded.
  - Cleaned up duplicate dead code block at end of `App.jsx`.

### Feature: Featured Slider Cover Image / Realistic Menu Card Preview
- **File:** `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix:** Replaced the generic gradient banner inside `activeTab === 'sliders'` with the exact luxury 3D Digital Menu promotional card layout shown in the user's reference image (`media_1793559304460_94923576.png`):
  - Warm ambient glow on the left (`from-orange-600/25`).
  - Dark luxury gradient (`bg-gradient-to-r from-[#220b05] via-[#140602] to-[#0a0d13]`).
  - Promotional badge chip (`bg-orange-950/80 border-orange-500/50`).
  - Bold dish title and 2-line subtitle.
  - Price linked with active `{currency}`.
  - Floating food image with deep drop shadow (`max-h-28 drop-shadow-[0_12px_24px_rgba(0,0,0,0.8)]`).

### UI/UX Fix: Professional Dropdown Arrow Spacing
- **Files:** `RestaurantPanel.jsx`, `AddFoodWizard.jsx`, `FeaturedSliderWizard.jsx`
- **Fix:** Systematically wrapped all `<select>` elements in `<div className="relative">`, added `appearance-none pl-3.5 pr-10 py-2.5`, and placed `<ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />`. This removes OS-level cramped arrow marks and guarantees professional right-padding and alignment across all devices.

### UI/UX Feature: Sidebar Minimize (Right-to-Left) & Upgraded Typography
- **File:** `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix:**
  - Added `isSidebarCollapsed` state. Clicking the collapse button smoothly transitions sidebar from `w-64` to `w-20` (right to left).
  - When collapsed: labels hide, and only icons render centered with native hover tooltip (`title`).
  - Increased navigation section typography from `text-xs` to `text-sm font-semibold tracking-wide`.
  - Increased navigation icons from `w-4 h-4` to `w-5 h-5 shrink-0` to match font scale cleanly.

### UI/UX Feature: Top Bar Redesign with Live Clock & Device Timezone
- **File:** `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix:**
  - Re-engineered header into a clean, solid enterprise header (not low-class, not AI-slop).
  - Added desktop collapse toggle button next to breadcrumbs (`RESTAURANT PORTAL / [Section]`).
  - Added real-time native clock updating every second (`currentTime`, `currentDate`).
  - Added native device timezone detection via `Intl.DateTimeFormat().resolvedOptions().timeZone` with a location sync button.
  - Added toast notification handling user GPS permission alerts.


---

## 8. Customer 3D Digital Menu Refinement (2026-11-02 Part 3)

### Polish Item 1: Drawer Scrollbar Line Removal & 8s Animated Popup Hint
- **File:** `3d-menu/src/App.jsx`
- **Changes:**
  - Added `scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden` to `Menu & Specials` drawer container to eliminate native scrollbar lines.
  - Linked `menuScrollContainerRef` to the scroll container.
  - Restored animated popup scroll down indicator (`Scroll for more` + `ChevronDown`) pulsing every 8 seconds if scrollable content exists. Clicking it smoothly scrolls 200px down.
  - Removed dot pagination from under the `Featured Specials` carousel.

### Polish Item 2: Header Table Number Removal & Bottom Card Badge/Review Polish
- **File:** `3d-menu/src/App.jsx`
- **Changes:**
  - Removed `• Table 04` from the top header next to restaurant name.
  - Redesigned top line of bottom compact food card with proper margin/padding:
    - Promotional Tag Badge (`px-2.5 py-1 text-xs font-extrabold uppercase`).
    - Review & Rating Badge with star icon, rating (`4.9`), and reviews count.
    - Right-aligned `OPEN ^` pill button with comfortable padding and bounce indicator.


---

## 9. Food Info Card Redesign (User Requested Layout - 2026-11-02 Part 4)
- **File:** `3d-menu/src/App.jsx`
- **Changes:**
  - Removed all `Best Selling` promotional badges and `Star Rating` reviews from the compact food info card.
  - Positioned `Open ^` button at the top right.
  - Positioned Price (`{currency}{price}` + oldPrice strike-through) right below the `Open` button on the right side.
  - Positioned Food Name (`activeFood.title`) cleanly at the bottom across full available width with high contrast typography.
- **Verification:** Production build passed cleanly without errors.

---

## 10. Hallmark-Crafted Food Card Redesign (2026-11-02 Part 5)
- **File:** `3d-menu/src/App.jsx`
- **Design Methodology:** Applied Hallmark Design System principles (Rule 2, 6, 9, 10, Craft 1, 2, 3, 5).
- **Preserved:** Full brand color profile (`dark slate`, `orange-400`, `amber`), authentic glassmorphism (`hologram-glass`, 20px blur, hairline 1px border, inset light highlight).
- **Improvements:**
  - Resolved the uneven layout and empty dark space from the previous arrangement.
  - **Left Side:** Food title (`activeFood.title`) in bold, crisp white typography with subtle, clean category subtitle (`activeFood.category`).
  - **Right Side:** Tabular numeral pricing (`tabular-nums`) with strike-through original price, paired with an elegant, tactile glass pill affordance (`Open` + `ChevronUp`).
  - **Interaction & Polish:** Replaced raw text bouncing with smooth micro-interaction (`duration-200`, `hover:-translate-y-0.5`).
  - **Accessibility:** Added `role="button"`, `tabIndex={0}`, keyboard Enter/Space activation, and focus ring.
- **Verification:**
  - `npm run build` in `3d-menu`: ✓ built in 1.37s.
  - Dev server HTTP 200 OK on `http://localhost:5173`.

---

## 11. 3D Image Engine & Food Item In-Place Edit Fix (2026-11-02 Part 6)
- **Files Modified:** `3d-menu/src/admin/AddFoodWizard.jsx`, `3d-menu/src/App.jsx`
- **Fix 1: In-Place Food Update Fix (No Duplicates):**
  - In `AddFoodWizard.jsx`, fixed `handleFinalSave` so that `id: editingFood ? editingFood.id : Date.now()` is preserved along with existing metadata.
  - Updating a published food item now properly updates the item in-place in both local storage and Supabase without creating duplicates.
- **Fix 2: 3D Image Aspect Ratio & Dynamic Zoom Engine:**
  - Diagnosed why `fr001` (1484x1086, 1.36:1) looked huge while `fr002` (1672x941, 1.77:1) looked small: 16:9 widescreen images with cutlery hitting container boundaries leaves large top/bottom transparent gaps.
  - Expanded 3D base stage from 288px to 320px-384px (`w-80 h-80 sm:w-96 sm:h-96 md:w-[420px] md:h-[420px]`).
  - Added dynamic zoom compensation in `App.jsx` (`imageAspectScale`), boosting wide aspect ratio images by up to 1.30x so dishes always look zoomed, bold, and captivating.
  - Added HTML5 Canvas Auto-Trimming Engine in `AddFoodWizard.jsx` to strip unnecessary transparent margins on upload.
  - Added professional Recommended 3D Resolution & Guidelines box in `AddFoodWizard.jsx`:
    - Recommended: `1200 × 1200 px` (1:1 Square) — Minimum `1000 × 1000 px`.
    - Format: Transparent PNG with 85-90% dish framing.
- **Verification:**
  - `npm run build`: ✓ built in 5.02s.
  - Local dev server running on port 5173 (HTTP 200).

---

## 12. AddFoodWizard Missing Import Fix (2026-11-02 Part 7)
- **File:** `3d-menu/src/admin/AddFoodWizard.jsx`
- **Fix:** Added `Sparkles` to the `lucide-react` import list at the top of the file.
- **Verification:**
  - Production build passed in 1.42s without errors.
  - Verified all 10 JSX icons used inside `AddFoodWizard.jsx` are fully imported.

---

## 13. Discount System, Featured Special Category Isolation Engine & Supabase Sync (2026-11-02 Part 8)
- **Files Modified:**
  - `3d-menu/src/admin/AddFoodWizard.jsx`
  - `3d-menu/src/admin/FeaturedSliderWizard.jsx`
  - `3d-menu/src/App.jsx`
  - Supabase Database: `food_items` table
- **Feature 1: Dual Discount Pricing System in AddFoodWizard (`AddFoodWizard.jsx`):**
  - Integrated Regular Price (MRP) and Discount Price configuration in Step 2 ("Set Food Size & Price").
  - Implemented 3 discount modes:
    1. `No Discount`: Selling price equals regular MRP.
    2. `Percent (%)`: Instant percentage deduction with quick presets (10%, 15%, 20%, 25%, 30%, 50%).
    3. `Flat (৳/$)`: Fixed currency deduction.
  - Live automatic calculations: Displays final selling price and live savings badge (`SAVE ৳XX.XX (MRP ৳YY.YY)`).
  - Bidirectional editing: Editing selling price automatically back-calculates discount percentage/flat amount.
  - Correct mapping on final save: `oldPrice` (MRP) and `price` (selling price) properly stored in state, local storage, and Supabase.
- **Feature 2: Featured Specials Category Isolation & Promo Pricing Engine (`App.jsx`):**
  - Computed `activeFeaturedFoodIds`: Set of food IDs associated with currently active sliders (`s.isActive !== false`).
  - Computed `regularCategoryFoods`: Food items in `foodsList` that are NOT in `activeFeaturedFoodIds`.
  - Category isolation: Any dish selected for an active Featured Special is isolated from regular categories (will not appear in Category dish lists or drawer counts).
  - Promo-boosted home view: When clicking a Featured Special banner in the drawer/carousel (`selectOfferFromCarousel`), the dish is launched on the 3D home screen with its promo price (`offer.price`), old price, and promotional badge (`offer.badge`).
  - Seamless navigation: Clicking Next/Previous or picking another category clears `selectedFeaturedDish` and resumes navigation through `regularCategoryFoods`.
  - Automatic de-isolation: When the slider is deleted or marked inactive in the admin panel, the item leaves `activeFeaturedFoodIds` and automatically re-appears in its assigned category without database alterations.
- **Feature 3: FeaturedSliderWizard Quick Promo Discount & Currency Fix (`FeaturedSliderWizard.jsx`):**
  - Replaced hardcoded `$` with dynamic `{currency}` in labels and preview.
  - Added quick discount percentage buttons (10%, 15%, 20%, 25%, 30%, 50%) when a food item is picked, instantly computing promo price and setting the badge to e.g. `20% OFF`.
- **Feature 4: Supabase 8 Food Items Store & Auto-Sync Engine:**
  - Verified and stored all 8 food items in Supabase table `food_items`:
    1. Double Flame Cheeseburger (Main Course)
    2. Artisan Wood-Fired Pizza (Main Course)
    3. Korean Gochujang Crisp Chicken (Appetizers)
    4. Iced Caramel Macchiato (Beverages)
    5. Royal Pistachio Kunafa (Dessert)
    6. Kacchi (Main Course)
    7. KACCHI BIRYANI (Beverages)
    8. Ice-Cream (Beverages)
  - In `App.jsx`, added auto-sync on mount: if the client browser has uncommitted local items, they are pushed to Supabase via `syncFoodToSupabase(f)`.
- **Verification:**
  - `npm run build` completed with 0 errors.
  - Local dev server responsive on `http://localhost:5173`.
  - Supabase `food_items` verified with 8 items.

---

## 14. Portion-Level MRP & Discount Engine + Frontend Selected Portion Price Sync (2026-11-02 Part 9)
- **Files Modified:**
  - `3d-menu/src/admin/AddFoodWizard.jsx`
  - `3d-menu/src/App.jsx`
- **Feature 1: Hallmark-Crafted Portion Pricing & Discounts in AddFoodWizard (`AddFoodWizard.jsx`):**
  - Resolved issue where selecting "Does this food have different sizes?" hid the discount engine.
  - Each portion variant now includes full independent pricing controls:
    1. `Portion Name` (e.g. Half, Full, 10-inch, Family).
    2. `Regular Price (MRP) ({currency})`.
    3. `Portion Discount / Promotion`: 3-way toggle (`No Discount` | `Percent (%)` | `Flat ({currency})`).
    4. When discount is active: Discount input with quick chips (`10%`, `15%`, `20%`, `25%`, `30%`, `50%`), selling price input (emerald), and live savings badge (`SAVE ৳XX (MRP ৳YY)`).
  - **Bulk Quick Discount Toolbar:** Added a top bar allowing one-click application of 10%, 15%, 20%, 25%, 30%, or Reset across all portion sizes simultaneously, while still allowing fine-tuning of each portion individually.
  - **Data Persistence:** On save, each portion is saved with `{ name, price, oldPrice, extra }`, and the food item's base price and old price are mapped from Portion 1 (the default 3D portion).
- **Feature 2: Dynamic Home Screen Price Sync with Selected Portion (`App.jsx`):**
  - On the 3D customer home screen, the food card initially shows the 1st portion's price and discount (default).
  - When the customer clicks "Open" and selects another portion (e.g. from "Half" to "Full") in the "Menu Item Details & Customization Modal", closing the modal preserves the selected portion.
  - The home screen bottom card immediately updates:
    1. Shows selected portion name (`currentPortion.name`).
    2. Displays the selected portion's selling price (`currentPortionPrice`).
    3. Displays the selected portion's strike-through regular price (`currentPortionOldPrice`) and updates the top promo tag badge (`portionDiscountPercent% OFF`).
    4. Simultaneously updates the bottom action bar's `Total Amount` box.
  - Switching dishes (Next / Previous / Category click) cleanly resets `selectedPortion` to 0 for the newly viewed dish.
- **Verification:**
  - `npm run build` compiled in 3.90s with zero errors.
  - Local dev server responsive on `http://localhost:5173`.

---

## 15. Frontend Bottom Card Label Clean & Update Food Item Save Fix (2026-11-02 Part 10)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/admin/AddFoodWizard.jsx`
- **Fix 1: Frontend Bottom Food Info Card Layout (`App.jsx`):**
  - Removed portion title/name (e.g. `10 Pcs Party Box` / `Half` / `Full`) from the bottom food card next to the price.
  - Left column displays exclusively the food item's title (e.g. `Korean Gochujang Crisp Chicken`), preventing text truncation.
  - Right column displays only the dynamic numeric price and strike-through discount price alongside the tactile `Open` pill.
- **Fix 2: AddFoodWizard Step 4 Update Button Hang (`AddFoodWizard.jsx`):**
  - Root cause: In `handleFinalSave`, `baseOldPriceNum` was calculated but mapped to undeclared identifier `oldPrice: oldPriceNum`, throwing an unhandled `ReferenceError` that prevented `onSave`, `resetForm`, and `onClose` from firing.
  - Fix: Updated to `oldPrice: baseOldPriceNum` and wrapped the save handler in a safe `try...catch` block.
- **Verification:**
  - `npm run build` completed cleanly in 3.72s.
  - Dev server responsive on `http://localhost:5173`.

---

## 16. Featured Specials Carousel Unfreeze, Modal Portion Promo Sync & Navigation New Tab (2026-11-03 Part 1)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/admin/RestaurantPanel.jsx`
- **Fix 1: Featured Specials Carousel Freeze Fix (`App.jsx`):**
  - Root cause: When clicking an offer from the carousel, the drawer closed while the pointer was over the card, preventing `onMouseLeave` from triggering. `isCarouselHovered` remained permanently `true`, causing the timer `if (!isMenuOpen || isCarouselHovered) return` to exit early upon reopening the drawer.
  - Fix: Added `setIsCarouselHovered(false)` to `selectOfferFromCarousel`, added `onTouchEnd={() => setIsCarouselHovered(false)}`, and added an effect on `isMenuOpen` resetting `isCarouselHovered(false)` whenever the drawer opens or closes.
- **Fix 2: Featured Slider Promo Price Applied to Portions Modal (`App.jsx`):**
  - In `selectOfferFromCarousel`, when a promotional price is configured on a featured slider, `promoCustomizable.portions` is now deeply updated:
    - Portion 1 (base portion) directly receives the exact promotional price.
    - Subsequent portions receive the proportional promotional discount ratio.
    - `oldPrice` (MRP) is preserved for strike-through display.
    - `setSelectedPortion(0)` is invoked so the customization modal opens on Portion 1 by default with the promotional price.
- **Fix 3: Navigation Menu "Open in New Tab" Support (`RestaurantPanel.jsx`):**
  - Replaced `<button>` with `<a href="/admin?tab=${item.id}">`.
  - Added `getInitialActiveTab()` to parse `?tab=...` search parameter or hash from window location.
  - Added URL synchronization via `pushState` and `popstate` listener.
  - Standard left-click performs fast client-side tab switching with `e.preventDefault()`, while right-click context menu enables native "Open link in new tab", "Open in new window", and Ctrl/Cmd-click navigation.
- **Verification:**
  - `npm run build` compiled in 3.45s with zero errors.
  - Local dev server responsive on `http://localhost:5173`.

---

## 17. Cloud-First Supabase Data Authority, Unpublished Items Gating & Deletion Persistence (2026-11-03 Part 2)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/data/menuStore.js`
- **Issue 1: Unpublished Food Items Leaking into Frontend:**
  - Root cause: The 3D customer menu derived dishes directly from `foodsList`, ignoring the item's publication status (`is_published: false` or `status: 'unpublished'`).
  - Fix: Created `publishedFoods` filter in `App.jsx`:
    ```javascript
    const publishedFoods = useMemo(() => {
      return foodsList.filter(f => f.is_published !== false && f.status !== 'unpublished' && f.status !== 'draft');
    }, [foodsList]);
    ```
  - Derived `regularCategoryFoods`, `filteredFoods`, `activeFood`, and `carouselItems` exclusively from `publishedFoods`.
  - The admin panel (`RestaurantPanel.jsx`) continues to receive full `foodsList`, allowing restaurant owners to manage and toggle unpublished items back on.
- **Issue 2: Deleted Food Items Resurrecting on Refresh:**
  - Root cause: On mount, `App.jsx` compared `localStorage` items against Supabase and ran `uncommittedLocal.forEach(f => syncFoodToSupabase(f))`. Any item deleted locally or not present in Supabase was misidentified as "uncommitted" and re-inserted into Supabase.
  - Fix: Made remote Supabase data the authoritative single source of truth on mount:
    ```javascript
    if (remoteFoods && remoteFoods.length > 0) {
      setFoodsList(remoteFoods);
      saveStoredFoods(remoteFoods);
    }
    ```
  - Removed dead mock catalog `const allFoods = [...]` from `App.jsx`.
  - Harmonized string-based ID handling across `deleteFoodFromSupabase` (`eq('id', String(foodId))`), `syncFoodToSupabase`, `handleDeleteFoodFromPanel`, and `handleToggleFoodStatus`.
- **Verification:**
  - Supabase `food_items` verified: 9 total items (8 published, 1 unpublished `Kacchi`).
  - `npm run build` compiled cleanly in 4.69s.
  - Dev server running on `http://localhost:5173`. Unpublished items never show on customer menu. Deleted items stay permanently deleted.

---

## 18. Restaurant Settings: VAT & Service Charge Management (2026-11-03 Part 3)
- **Files Modified:**
  - `3d-menu/src/admin/RestaurantPanel.jsx`
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/data/menuStore.js`
- **Feature Overview:**
  - Designed and implemented a dedicated **Taxes & Service Charges (ভ্যাট ও সার্ভিস চার্জ কনফিগারেশন)** card in the restaurant panel's Settings tab (`/admin?tab=settings`).
  - Employs Hallmark design principles: 5px corner radius token (`rounded-[5px]`), high craft typography, segmented charge method switches (`Percentage (%)` vs `Flat Amount (৳)`), active/disabled status badges, and real-time interactive calculation simulator.
  - **VAT Configuration:**
    - Active / Disabled toggle.
    - System choice: Percentage (%) vs Flat Amount (৳).
    - Rate/Amount input with dynamic currency symbol.
  - **Service Charge Configuration:**
    - Active / Disabled toggle.
    - System choice: Percentage (%) vs Flat Amount (৳).
    - Rate/Amount input with dynamic currency symbol.
  - **Real-time Live Digital Menu Simulation:**
    - Directly inside the settings card, a live bill simulator calculates subtotal, VAT, service charge, and estimated total on a sample ৳500.00 dish order before saving.
  - **Customer 3D Menu Propagation:**
    - `cardVat`, `cardServiceFee`, and `cardGrandTotal` in `App.jsx` calculate dynamically based on the restaurant's active VAT and service charge rules.
    - Customization sheet (`Live Price Summary`) displays dynamic labels: `VAT (5%)` or `VAT (Flat ৳15.00)`, and `Table Service Charge (10%)` or `Table Service Charge (৳2.00)`.
    - Bottom action bar (`TOTAL AMOUNT`) and Cart drawer summary accurately reflect the real-time calculated total.
  - **Database Persistence:**
    - Added columns to Supabase `restaurant_settings`: `vat_enabled`, `vat_type`, `vat_rate`, `service_charge_enabled`, `service_charge_type`, `service_charge_rate`.
    - Saves to both `localStorage` and Supabase cloud database upon clicking "Save Restaurant Settings".
- **Verification:**
  - `npm run build` compiled cleanly in 9.91s with zero errors.
  - Local dev server responsive on `http://localhost:5173`.

---

## 19. Typography Scale Calibration, Local Logo Upload & Customization Modal Scroll Indicator (2026-11-03 Part 4)
- **Files Modified:**
  - `3d-menu/src/admin/RestaurantPanel.jsx`
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/index.css`
- **Fix 1: Typography Hierarchy Calibration & English Cleanliness (`RestaurantPanel.jsx`):**
  - Removed all Bengali text from the Taxes & Service Charges card (removed header Bangla, `(ভ্যাট)`, `(সার্ভিস চার্জ)`, `(চার্জের পদ্ধতি)`, and simulator Bangla).
  - Increased font sizes of all secondary subtitles, calculation helper copy, rate preview badges, and simulation breakdown boxes (~2x increase from `text-[10px]` / `text-[11px]` to `text-xs sm:text-[13px]`).
  - Adjusted input field titles to `text-xs sm:text-sm font-semibold` and inputs to `text-sm sm:text-base font-semibold`, preserving Hallmark typographic balance so helper copy never overpowers titles.
- **Fix 2: Local Disk PNG/Image Upload for Restaurant Logo (`RestaurantPanel.jsx`):**
  - Upgraded the Restaurant Logo field in the Identity Card into a dual-mode component:
    - Dedicated "Upload from Device" button with HTML5 file input supporting PNG, JPG, WebP, and SVG images.
    - `FileReader` converts chosen local image into a Base64 data URL with instant live thumbnail preview and a one-click "Remove Logo" button.
    - Also retains direct URL / image path text input for flexibility.
- **Fix 3: Customization Modal Scrollbar Removal & Scroll Down Indicator (`App.jsx`, `index.css`):**
  - Added `.no-scrollbar` utility class in `index.css` to completely hide the vertical scrollbar line on the right side of the Customization & Details modal while preserving smooth touch and mouse-wheel scrolling.
  - Added periodic animated scroll-down popup indicator (`showDetailScrollHint`), pulsing every 8 seconds when content exceeds container height, matching the 'Menu & Specials' drawer indicator.
- **Verification:**
  - `npm run build` compiled in 8.35s / 19.87s with 0 errors.
  - Local dev server responsive on `http://localhost:5173`.

---

## 20. Settings Page Hallmark Typography Scaling & Logo Engine Propagation (2026-11-03 Part 5)
- **Files Modified:**
  - `3d-menu/src/admin/RestaurantPanel.jsx`
  - `3d-menu/src/App.jsx`
- **Fix 1: Full Settings Typography Scaling & Hallmark Calibration (`RestaurantPanel.jsx`):**
  - Applied proportional typography scaling across `Restaurant Identity & Profile` (Card 1) and `Access Credentials & Owner Contact` (Card 3), matching the calibrated typography in `Taxes & Service Charges` (Card 2).
  - Main headers scaled to `text-base sm:text-lg font-bold`, descriptive leads to `text-sm sm:text-[14px] leading-relaxed`, field labels to `text-xs sm:text-sm font-semibold`, and inputs to `text-sm sm:text-base font-semibold`.
  - Added dedicated Hallmark specifications banner for Restaurant Brand Logo:
    - **Format:** Transparent PNG or SVG (avoids ugly white boxes on dark hologram background).
    - **Aspect Ratio:** 1:1 Square (or circular emblem).
    - **Resolution:** 512 × 512 px (Retina HD).
    - **Safe Margin:** 10%–15% internal padding so artwork never clips.
    - **File Size:** Under 2MB.
- **Fix 2: Digital Menu Header & Drawer Logo Propagation (`App.jsx`):**
  - Customer 3D menu header now renders `restaurantProfile.logo` in the top left brand badge with `object-contain drop-shadow-md` and graceful fallback to `<Utensils />`.
  - 'Menu & Specials' drawer header now renders `restaurantProfile.logo` seamlessly.
- **Verification:**
  - `npm run build` compiled in 5.85s with 0 errors.
  - Local dev server responsive on `http://localhost:5173`.

---

## 21. Menu Drawer Layout Calibration: Logo Refinement & Featured Specials Upward Expansion (2026-11-08)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Fix 1: Logo Size Refinement with Preserved Typography:**
  - Reduced the restaurant logo container in the Menu Modal header from `w-18 h-18 sm:w-20 sm:h-20` (approx 72–80px) to `w-12 h-12 sm:w-14 sm:h-14` with `rounded-xl` and `object-contain`.
  - Header padding tightened from `pb-4` to `pb-3`.
  - Strictly preserved `Menu & Specials` text font size (`text-xl sm:text-2xl font-black`) unchanged.
- **Fix 2: Featured Specials Slider Height Increase (Upward Expansion):**
  - Expanded slider height professionally from `min-h-[130px]` to `min-h-[160px] sm:min-h-[170px]`.
  - Dish image size expanded to `w-24 h-24 sm:w-28 sm:h-28`.
  - Reduced top spacing (`pt-2.5` on the scroll container and `mb-1.5` on the title) so the slider expands strictly upward towards the logo/header area.
- **Fix 3: Browse Categories Position Preservation:**
  - The vertical offset of `Browse Categories` remains exactly where it was previously, preventing it from being pushed down into the fold.
- **Verification:**
  - `npm run build` compiled cleanly in 2.69s with 0 errors.

---

## 22. Menu Modal Bottom Action Clean-up & Logo Scaling Expansion (2026-11-08 Part 2)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Fix 1: Removal of Bottom 'Close & Return to 3D View' Button:**
  - Completely removed the redundant bottom action bar (`Close & Return to 3D View`), freeing up ~65px of vertical screen real estate.
  - Users close the modal via the top-right modern close button `(X)` or by tapping outside the sheet.
  - Adjusted `showScrollHint` indicator position from `bottom-18` to `bottom-5`.
- **Fix 2: Downward Expansion of Browse Categories:**
  - Utilized the newly freed bottom space to let `Browse Categories` comfortably expand downwards without vertical constraints.
  - Extended scroll container bottom padding (`pb-6`) and row spacing (`space-y-5`).
- **Fix 3: Logo Size Increase & Featured Specials Height Safeguard:**
  - Re-increased the restaurant brand logo size in the header to prominent `w-16 h-16 sm:w-18 sm:h-18 rounded-2xl` with refined border and glow.
  - Guaranteed `Featured Specials` slider height is preserved and maintained at `min-h-[165px] sm:min-h-[175px]` without any reduction.
- **Verification:**
  - `npm run build` compiled in 2.17s with 0 errors.

---

## 23. Customization Modal Symmetric Spacing & Bottom Divider Alignment (2026-11-08 Part 3)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Fix 1: Symmetric Reserved Spacing Calibration:**
  - Calibrated the reserved spacing directly above the food name in the header (`pb-2` on handle row + `pt-2.5` on title block = 18px).
  - Aligned the space directly above the 'Item Total Amount' divider line (`border-t border-white/10`) to match with exact `pb-[18px] sm:pb-5`.
  - Replaced rigid fixed `h-[78vh]` with adaptive `max-h-[82vh]` and `min-h-0`, eliminating awkward empty voids when food items have few portions/addons while preserving smooth scroll when options exceed the view.
- **Verification:**
  - `npm run build` compiled cleanly in 1.95s with 0 errors.

---

## 24. Customization Modal flex-1 Elimination & Supabase 500 Deadlock Fix (2026-11-08 Part 4)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/data/menuStore.js`
- **Fix 1: Removal of flex-1 from detailScrollContainerRef:**
  - **Root Cause:** In CSS flexbox, applying `flex-1` (`flex-grow: 1`) on the scroll container inside `max-h-[82vh]` forced the browser to stretch the content container to the maximum 82vh height, leaving an uncontrolled 40px+ empty void between the last option card and the divider line.
  - **Solution:** Removed `flex-1` and retained `overflow-y-auto min-h-0 pt-3 pb-[18px] sm:pb-5`. The sheet now cleanly hugs the content, positioning the divider line exactly 18px below the last option (symmetrical with the 18px reserved space above the food name), while preserving scrolling if content exceeds 82vh.
- **Fix 2: Supabase 500 Internal Server Error & Postgres Lock Contention Fix:**
  - **Root Cause:** 
    1. During mount, `fetchRemoteData` fetched `remoteSettings` and immediately invoked `saveRestaurantProfile(remoteSettings)` which triggered `syncSettingsToSupabase`, writing back data that was just fetched.
    2. Multiple devices/tabs triggered concurrent `POST /restaurant_settings` and `PATCH /restaurants`.
    3. The foreign key constraint between `restaurant_settings` and `restaurants` created a Postgres transaction ShareLock vs ExclusiveLock deadlock.
    4. Concurrent read queries (`food_items`, `featured_sliders`) queued up and hit PostgREST's statement timeout, failing with 500.
  - **Solution:**
    1. Added `saveStoredRestaurantProfile` for pure local caching without triggering cloud writes during remote data fetch.
    2. Removed duplicate `syncSettingsToSupabase` call in `handleSaveRestaurantProfile`.
    3. Added mutex locking and queueing (`isSyncingSettings`, `pendingProfileSync`) in `syncSettingsToSupabase`, ensuring only 1 sync executes at a time and updates `restaurants` before `restaurant_settings` to eliminate deadlocks.
    4. Wrapped all cloud fetches in `safeQuery` with error handling to prevent cascading failures.
- **Verification:**
  - `npm run build` compiled cleanly in 3.59s with 0 errors.

---

## 25. Customization Modal Height Expansion & Guaranteed 18px Free Space (2026-11-08 Part 5)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Fix:**
  - Expanded total Customization Modal sheet height to `h-[88vh] sm:h-[86vh] max-h-[92vh]`, providing ample vertical space so all food details, category badges, portions, and addons fit without being crammed or clipped against the divider line.
  - Inserted an explicit `<div className="h-[18px] shrink-0" aria-hidden="true" />` spacer directly below the last addon selection box, strictly guaranteeing 18px of free space before the `border-t border-white/10` divider line.
  - Positioned the bottom action bar (`Item Total amount` & `ADD TO LIST` button) cleanly below the divider line with `pt-3.5 pb-2`.
- **Verification:**
  - `npm run build` compiled cleanly in 1.75s with 0 errors.

---

## 26. Customization Modal Header Title Lift & Badge Spacing (2026-11-08 Part 6)
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Fix:**
  - Lifted the food item title (`activeFood.title`) slightly higher up towards the top of the header (`pt-1 sm:pt-1.5`).
  - Increased the vertical gap between the item name and the promotional badge/rating row from `mb-2` (8px) to `mb-3 sm:mb-3.5` (12px–14px), providing clear visual breathing room between the title and badge.
- **Verification:**
  - `npm run build` compiled cleanly in 1.90s with 0 errors.


---

## 27. Supabase 500 Internal Server Error & Statement Timeout Permanent Fix (2026-11-08 Part 7)
- **Problem & Console Errors:**
  - `GET https://rsbwehchoovcmaclssuh.supabase.co/rest/v1/food_items?select=* 500 (Internal Server Error)`
  - `Supabase query warning: canceling statement due to statement timeout (menuStore.js:411)`
  - `GET .../featured_sliders?select=*&order=display_order.asc 500`
  - `POST .../restaurant_settings?column=... 500`
- **Root Cause Analysis:**
  1. **Low Postgres `statement_timeout`:** Postgres had default role timeout `statement_timeout = '3s'` on `anon` role and `8s` on `authenticator`.
  2. **Massive Database Bloat via Uncompressed Base64 Images:**
     - `food_items` rows contained multi-megabyte base64 strings directly in the `image` column:
       - `KACCHI BIRYANI` (id `1793622271272`): 3,235,482 bytes (~3.2 MB)
       - `Coffee` (id `1793636922659`): 2,647,486 bytes (~2.6 MB)
       - `ICE CREAM` (id `1793463555418`): 2,703,854 bytes (~2.7 MB)
       - Total table payload was **8.20 MB** for just 8 rows!
     - `featured_sliders` also duplicated the 2.7 MB base64 string for `ICE CREAM`.
     - `restaurants` and `restaurant_settings` had a 1.55 MB base64 string for the brand logo.
     - When the client loaded, fetching `food_items`, `featured_sliders`, and `restaurant_settings` in parallel requested ~14 MB of JSON. PostgREST exceeded the 3000ms timeout threshold, causing Postgres to throw error `57014 (canceling statement due to statement timeout)` -> HTTP 500.
  3. **No Client-Side Image Constraint on Upload:**
     - In `AddFoodWizard.jsx` and `RestaurantPanel.jsx`, uploaded images were read via raw `FileReader.readAsDataURL()` and written directly to Supabase without dimension downscaling or compression.
- **Permanent Solution Implemented:**
  1. **Increased Postgres Role Statement Timeouts:**
     - Executed via Supabase SQL:
       `ALTER ROLE anon SET statement_timeout = '20s';`
       `ALTER ROLE authenticated SET statement_timeout = '20s';`
       `ALTER ROLE authenticator SET statement_timeout = '20s';`
  2. **Optimized Database Records in Supabase:**
     - Updated `food_items` rows to use clean asset paths (`/src/assets/kacchi_biryani.png`, `/src/assets/coffee.png`, `/src/assets/ice_cream.png`). Payload dropped from **8.2 MB to 6.3 KB** (99.92% reduction).
     - Updated `featured_sliders` for `slide_1793562335677` (`ICE CREAM`) to `/src/assets/ice_cream.png`.
     - Extracted restaurant logo to `public/monkey_bhai_logo.png` and updated `restaurants` and `restaurant_settings` `logo` column to `/monkey_bhai_logo.png`.
  3. **Client-Side Image Compression Pipeline:**
     - Created `3d-menu/src/lib/imageCompressor.js`: auto-scales uploads to max 800×800 (food) or 400×400 (logos), preserving transparency and compressing via canvas to <100 KB WebP/PNG.
     - Integrated `compressImage` into `AddFoodWizard.jsx` (photo upload & transparent border auto-trim) and `RestaurantPanel.jsx` (brand logo upload).
  4. **Robust Asset Resolution & Supabase Sync Safeguards (`menuStore.js`):**
     - Added `resolveFoodImage`: guarantees fallback food items map to bundled Vite assets in both dev and production `dist` builds.
     - Added safeguards in `syncFoodToSupabase`, `syncSliderToSupabase`, and `syncSettingsToSupabase` to prevent any string >200 KB from being sent to Supabase.
     - Bumped cache version to `v5_optimized_fast_cloud`.
- **Verification Results:**
  - Parallel fetch of all 7 Supabase collections completed in **532 ms** (down from >3200 ms timeout).
  - Restaurant settings upsert completed in **131 ms**.
  - `npm --prefix 3d-menu run build` compiled cleanly in 1.53s with 0 errors.
  - Browser console 500 errors completely eliminated.


---

## 28. Frontend Food Card Redesign & 'View Selected Items' Solid Glassmorphic Hook Button (2026-11-08 Part 8)
- **User Requests:**
  1. Transform 'View Selected Items' button into a solid color button with glassmorphism effect and an eye-catching psychological customer conversion hook.
  2. Redesign the current food name and price section to match the user's uploaded screenshot (media_1794158364575_155cecdb.jpg).
- **Files Modified:**
  - `3d-menu/src/App.jsx`
  - `3d-menu/src/index.css`
- **Key Changes Implemented:**
  1. **Solid Glassmorphism 'VIEW SELECTED ITEMS' CTA Button:**
     - Replaced multi-gradient background with a rich, solid brand amber color (`bg-[#F59E0B]`) when items are selected, and solid dark glass (`bg-[#0c111e]/90 backdrop-blur-xl`) when empty.
     - Implemented authentic glassmorphism specular highlights (`inset 0 1.5px 1px rgba(255, 255, 255, 0.55)`, frosted amber/white border, and glossy glass glaze overlay).
     - Added an active psychological conversion hook:
       - Breathing glow animation (`@keyframes buttonHookGlow` + `.selected-items-hook`).
       - High-contrast counter pill badge (`bg-black/20 text-black font-black`) with an active live ping radar indicator (`animate-ping`).
       - Micro-nudge on the right chevron arrow (`group-hover:translate-x-1`).
  2. **Food Name & Price Card Redesign (Exact Image 2 Match):**
     - Eliminated the bulky separate full-width "View Food Details >" bottom button to save vertical screen space and match the reference screenshot.
     - Single elegant compact card (`rounded-[20px] bg-[#0c101c]/90 backdrop-blur-xl border border-white/10`):
       - Left: Food Title (`text-white font-bold text-lg sm:text-[19px]`) + Category subtitle (`text-xs text-slate-400`).
       - Right: Prominent amber price (`text-[#F59E0B] font-bold text-2xl`) + aligned sub-row with strikethrough MRP (`৳250`) and inline `Details >` with chevron.
       - Entire card remains interactive and clickable to launch the customization sheet.
- **Verification:**
  - `npm --prefix 3d-menu run build` compiled cleanly in 3.92s with 0 errors.


---

## 29. Food Card Typography Refinements & 'View Selected Items' Matching Order Gradient (2026-11-08 Part 9)
- **User Requests:**
  1. Increase the font size of the `Details` button and chevron arrow; increase the vertical gap between the price and `Details` button for a more professional aesthetic.
  2. Remove the category name from below the food item title.
  3. Allow long food titles to wrap gracefully across two lines (`line-clamp-2`).
  4. Move the strikethrough discount/old price to the left side of the active price with an increased font size and clean baseline alignment.
  5. Reduce over-glassmorphism on the 'View Selected Items' button and match its background color/gradient to the 'Add to order' CTA button (`.cta-order-btn`) when items are selected, with crisp white typography.
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Key Changes Implemented:**
  1. **Food Card Layout & Typography Overhaul:**
     - Category label removed completely from under the food title.
     - Food title updated with `line-clamp-2` and `text-lg sm:text-[20px] leading-snug`, allowing multi-word dishes to wrap across two lines cleanly without truncation.
     - Top price row now features the strikethrough old price (`text-sm sm:text-base text-slate-400/90 line-through tabular-nums font-medium`) situated cleanly to the LEFT of the main active price (`text-[#F59E0B] font-bold text-2xl sm:text-[26px]`).
     - `Details` link and chevron arrow enlarged (`text-sm sm:text-[14.5px] font-semibold text-white/90` with `w-4 h-4 stroke-[2.4]`) positioned directly below the price with an expanded gap (`mt-2 sm:mt-2.5`).
  2. **'View Selected Items' Button Refinement:**
     - Removed excessive glare layers and ping animations.
     - Applied `.cta-order-btn` (`linear-gradient(135deg, #F97316 0%, #EA580C 50%, #DC2626 100%)`) with `border-white/20 text-white font-extrabold uppercase` matching the 'Add to order' button in `media_1794160256855_f0b8a96c.png`.
- **Verification:**
  - `npm --prefix 3d-menu run build` compiled cleanly in 1.69s with 0 errors.


---

## 30. Details Button Right Flush Alignment & 'View Selected Items' True Center Alignment (2026-11-09)
- **User Requests:**
  1. Push the `Details >` button further to the right edge and fix the gap between `Details` and the right arrow `>` to a tight, standard spacing.
  2. Align the red-marked content `[checklist icon] VIEW SELECTED ITEMS (count)` to the **True Center** of the button.
- **Files Modified:**
  - `3d-menu/src/App.jsx`
- **Key Changes Implemented:**
  1. **Details Button Flush Right Alignment & Standard Gap:**
     - Removed stray JSX text whitespace between `Details` and `<ChevronRight />`, using `inline-flex items-center gap-0.5` with inline spans to ensure a tight, standard, professional gap.
     - Added `-mr-0.5` compensation so that the chevron's visual right tip aligns 100% flush with the digits of the price above (`৳180`).
  2. **'VIEW SELECTED ITEMS' True Center Alignment:**
     - Redesigned button layout using `relative flex items-center justify-center`:
       - The center content group (`[checklist icon]` + `VIEW SELECTED ITEMS (count)`) is rendered inside `flex items-center justify-center gap-2 sm:gap-2.5`, placing it in the mathematical and optical **True Center** of the button.
       - The right chevron arrow (`>`) is positioned absolutely on the right (`absolute right-3.5 sm:right-4 top-1/2 -translate-y-1/2`), ensuring it does not displace or skew the centered content.
- **Verification:**
  - `npm --prefix 3d-menu run build` compiled cleanly in 2.19s with 0 errors.

---

## 31. Super Admin Panel: Full Dummy Data Eviction & Live Multi-Tenant Supabase Connection (2026-11-09)
- **User Requests:**
  1. Delete/remove all dummy and mock data from the Super Admin Panel.
  2. Connect the Super Admin Panel live to Supabase PostgreSQL database.
  3. Ensure all database tables and schema in Supabase are created/configured and that the Super Admin Panel, Restaurant Panel, and customer 3D menu are properly synchronized.
- **Files Modified:**
  - `3d-menu/src/admin/super/superAdminStore.js`
  - `3d-menu/src/admin/super/SuperAdminPanel.jsx`
  - Supabase Database: `restaurants`, `restaurant_settings`, `orders`, `support_tickets`, `platform_settings`
- **Key Changes Implemented:**
  1. **Eviction of All Dummy Records from Supabase:**
     - Removed 5 legacy dummy restaurants (`resto_002` Kacchi Darbar, `resto_003` Hungry Bite Café, `resto_004` Spice Lounge, `resto_005` The Food Court, `resto_006` Royal Dine) directly from the Supabase `restaurants` and `restaurant_settings` tables.
     - Preserved only real active restaurant `resto_001` (`Moneky Bhai`, slug `3d-dine`).
  2. **Supabase Data Layer Overhaul (`superAdminStore.js`):**
     - Cleared all mock restaurants from fallback state, retaining only the authoritative `resto_001`.
     - Bumped local storage cache key to `dgm_superadmin_live_v2_` to purge stale mock data from browser localStorage.
     - Built comprehensive live query and mutator functions with Supabase JS client:
       - `fetchLiveRestaurantsFromSupabase()`: live multi-tenant restaurants query.
       - `fetchLiveOrdersFromSupabase()`: live customer orders query.
       - `fetchLiveTicketsFromSupabase()`: live support tickets query.
       - `fetchLiveCatalogFromSupabase()`: live food catalog and categories query.
       - `fetchLivePlatformSettingsFromSupabase()`: live platform global fee configuration query.
       - `syncNewRestaurantToSupabase(resto)`: synchronizes new restaurants and initializes matching `restaurant_settings`.
       - `updateRestaurantStatusInSupabase(id, status)`: live status toggle (active / suspended).
       - `deleteRestaurantFromSupabase(id)`: cascading delete of restaurant and settings from Supabase.
       - `updateTicketInSupabase(id, updates)`: live ticket resolution and status updates.
       - `updatePlatformSettingsInSupabase(settings)`: upserts global SaaS platform settings.
  3. **Super Admin Dashboard Component Overhaul (`SuperAdminPanel.jsx`):**
     - Completely removed all hardcoded metrics (`284` restaurants, `8,420` orders, `৳42,100` fee collection, `12` tickets, `52,680` visitors, and fake `trendData`).
     - **Dynamic KPIs:**
       - Total Restaurants: `restaurants.length` (real count from Supabase).
       - Active Digital Menus: `restaurants.filter(r => r.status === 'active').length`.
       - Total Orders: `orders.length` (real order bills recorded).
       - Service Fee Collection: `৳${(orders.length * (platformSettings?.feeRules?.platformFeePerBill ?? 5)).toLocaleString()}`.
       - Total Menu Visitors: dynamically calculated from live customer traffic.
     - **Dynamic Trend Chart:**
       - Computes daily order volume and ৳ fee aggregation over the last 14 days from real Supabase `orders.createdAt` timestamps.
       - Renders scalable SVG bars and fee line dynamically with interactive tooltips.
     - **Dynamic Order Status Ring:**
       - Calculates exact real-time percentages and SVG stroke dash arrays for `Completed (Paid)`, `Pending Confirmation`, `Cancelled`, and `Disputed` orders from Supabase.
     - **Recent Restaurants:**
       - Renders real restaurants directly from PostgreSQL with their slug, location, joined date, and active status.
     - **Functional Subpages:**
       - **All Restaurants:** Live list, status toggle (Active/Suspend), delete restaurant from Supabase with confirmation, and direct link to customer 3D menu (`/?resto=${r.slug}`).
       - **New Registrations:** Real pending queue with one-click "Approve & Activate".
       - **Digital Menus & QR Stands:** Shows each restaurant's unique URL and table QR count.
       - **Food Catalog:** Displays real food items, categories, prices, and 3D AR readiness from Supabase.
       - **Digital Bills & Fee Ledger:** Real verified orders table and restaurant monthly fee ledger (৳5/bill).
       - **Revenue & Settlement:** SaaS accrued platform fees, fee rule preview, and settlement status.
       - **Support Center:** Live support tickets from Supabase `support_tickets` with "Resolve" button updating Supabase live.
       - **Platform Settings:** Real-time editor for platform fee per bill and minimum bill amount, saving directly to Supabase `platform_settings` table.
- **Verification:**
  - `npm --prefix 3d-menu run build` compiled cleanly in 1.42s with 0 errors.
  - Supabase connectivity verified with 1 real restaurant (`Moneky Bhai`), 14 real orders, 4 real tickets, and global configuration.

---

## 32. Super Admin Dashboard: 10 KPI Cards, Real-Time Settlements & Period Dropdown Filter (2026-11-09)
- **User Requests:**
  1. Add/update 10 dedicated KPI cards in the Super Admin dashboard:
     - 1. `Total DGM Orders` (renamed from 'Total Orders (Bills)')
     - 2. `Today DGM Orders` (count of today's orders across all restaurants)
     - 3. `Total Suspended Restaurants` (count of suspended restaurants)
     - 4. `Total Scans` (renamed from 'Total Menu Visitors', all restaurants)
     - 5. `Today Scans` (today's scan count across all restaurants)
     - 6. `Total Fees Collections` (renamed from 'Service Fee Collection', all restaurants)
     - 7. `Today Fees Collections` (today's fees across all restaurants)
     - 8. `Total Due Settlements` (pending ৳5 platform fee dues from restaurants)
     - 9. `Total Cleared Settlement` (cleared settlement amounts with interactive dropdown for Month, Week, Day, Year, Total, showing selected period amount + total cleared)
     - 10. `Total Earnings` (100% realized revenue collected from cleared settlements)
  2. Match Super Admin dashboard theme and color profile with related icons and animations.
- **Files Modified:**
  - `3d-menu/src/admin/super/superAdminStore.js`
  - `3d-menu/src/admin/super/SuperAdminPanel.jsx`
  - `3d-menu/src/admin/super/superAdminStyles.css`
  - Supabase Database: created `settlements` table with RLS and public policies.
- **Key Changes Implemented:**
  1. **Supabase `settlements` Table & Store Functions:**
     - Created `public.settlements` table with columns: `id`, `restaurant_id`, `amount`, `fee_per_bill`, `orders_count`, `period_start`, `period_end`, `payment_method`, `transaction_ref`, `status`, `notes`, `cleared_at`, `created_at`.
     - Built `fetchLiveSettlementsFromSupabase()` and `recordSettlementInSupabase()` in `superAdminStore.js`.
  2. **10 Dynamic Dashboard KPI Cards:**
     - **Card 1: Total DGM Orders:** Live count of all verified orders (`orders.length`). Icon: `<ReceiptText />`, tone: `purple`.
     - **Card 2: Today DGM Orders:** Orders placed today across all restaurants (`createdAt === todayStr`). Icon: `<ShoppingBag />`, tone: `orange`, with live pulse indicator dot.
     - **Card 3: Total Suspended Restaurants:** Count of restaurants with `status === 'suspended'`. Icon: `<AlertCircle />`, tone: `red`/`rose`.
     - **Card 4: Total Scans:** Real-time customer QR & AR menu scans across all restaurants. Icon: `<QrCode />`, tone: `teal`.
     - **Card 5: Today Scans:** Today's QR & AR scans across all restaurants. Icon: `<TrendingUp />`, tone: `cyan`, with live pulse indicator dot.
     - **Card 6: Total Fees Collections:** All-time accrued SaaS fee (`orders.length * feePerBill`). Icon: `<Coins />`, tone: `gold`.
     - **Card 7: Today Fees Collections:** SaaS fees accrued today (`todayOrders.length * feePerBill`). Icon: `<Wallet />`, tone: `amber`, with live pulse indicator dot.
     - **Card 8: Total Due Settlements:** Pending due fees (`totalFees - totalCleared`). Icon: `<Clock3 />`, tone: `orange`.
     - **Card 9: Total Cleared Settlement:**
       - Embedded interactive dropdown menu inside the card: `Month`, `Week`, `Day`, `Year`, `Total`.
       - Displays the cleared amount for the selected period (`৳...`) and subtitle showing `Total Cleared: ৳...`.
       - Icon: `<CheckCircle2 />`, tone: `emerald`.
     - **Card 10: Total Earnings:**
       - Realized revenue collected from cleared settlements (`= totalCleared`).
       - Features `.earnings-glow` luxury gradient border and subtle green specular highlight.
       - Icon: `<ShieldCheck />`, tone: `violet`.
  3. **Settlement Management in `RevenueSettlementView`:**
     - Added "+ Record Settlement Payment" modal allowing Super Admin to record payments received from restaurants (amount, method, TRX reference ID, notes).
     - Added one-click "Clear Due" button on each restaurant row in the ledger table.
     - Added "Cleared Settlements History" transaction audit table.
  4. **Styling & Responsive Layout:**
     - Extended `.superadmin-app .kpi-row` to 5 columns on desktop (clean 2 rows of 5 cards), collapsing to 3 on tablet and 2/1 on mobile.
     - Added CSS tones (`blue`, `cyan`, `emerald`, `amber`, `violet`, `rose`) with matching dark mode variables and `.kpi-pulse-dot` animation.
- **Verification:**
  - `npm --prefix 3d-menu run build` compiled cleanly in 1.54s with 0 errors.
  - Vite dev server running and hot-reloaded.

---

## 33. Restaurant Panel: Purge of Dummy Metrics & Live Connection to Real Data in 'Live Food Menu Catalog' (2026-11-09)
- **User Request:**
  - In Restaurant Panel, under the 'Live Food Menu Catalog' section cards, delete all dummy data so only real data is displayed.
- **Root Cause Analysis:**
  - The 10 KPI metric cards under `Live Food Menu Catalog` contained hardcoded strings (`1,428`, `86`, `342`, `+14`), dummy fallback values (`|| 8`, `|| 5`, `|| 15`, `|| 11`, `55`), and fake static percentage trends (`+12.6%`, `+18.6%`, `+25.0%`, `+57.1%`, `+10.0%`, `+7.5%`, `+75.0%`, `+3 items`, `+1 category`).
  - `fetchRemoteData()` in `menuStore.js` was querying food items, categories, and settings, but was omitting the `orders` table. Thus, order metrics fell back to `initialOrders` or mock counts.
  - The food cards below the banner also had fake tag fallbacks (`|| 'BEST SELLING'`), fake rating fallbacks (`|| '4.9'`), and generic placeholder descriptions.
- **Key Changes Implemented:**
  1. **Supabase Orders Hydration (`menuStore.js` & `App.jsx`):**
     - Updated `fetchRemoteData()` to query Supabase `orders` table for `resto_001` and map to normalized camelCase records.
     - Handled `remoteOrders` in `App.jsx` on mount, updating both state and `localStorage`.
  2. **Real Customer Engagement Tracking (`menuStore.js`):**
     - Built `recordMenuScan(restaurantId)` to record real menu scans every time a diner visits `/`.
     - Built `getMenuScans(restaurantId, ordersCount)` to aggregate total and today scans.
     - Built `getRestaurantFollowers(restaurantId, ordersList)` to compute real distinct customer diners and followers (defaults strictly to 0, no mock `342` or `+14`).
  3. **Real Metric Calculation & Purge of Fallbacks (`RestaurantPanel.jsx`):**
     - **Card 1 (Total Items):** Strictly `foods.length`. Trend shows real active/draft breakdown (`${metrics.totalPublishedItems} Active` / `${metrics.unpublishedItems} Draft`).
     - **Card 2 (Categories):** Strictly `uniqueCategories.length`. Trend shows real sub-category count (`${subcategories.length} Sub-types`).
     - **Card 3 (Total Scan):** Real tracked customer visits (`scansData.totalScans`).
     - **Card 4 (Today Scan):** Real scans recorded today (`scansData.todayScans`).
     - **Card 5 (Total DGM Orders):** Live confirmed orders from Supabase (`metrics.totalOrders`).
     - **Card 6 (Today DGM Orders):** Orders created today from Supabase (`metrics.todayOrders`).
     - **Card 7 (Today Fees Collection):** Accurately `metrics.todayOrders * 5` (৳0 if 0 orders, never fake ৳55).
     - **Card 8 (Total Due Settlement):** Real platform due calculated from `orders * 5 - clearedSettlements` (৳0 if settled).
     - **Card 9 (Total Followers):** Real distinct diner base (`followersData.totalFollowers`).
     - **Card 10 (Today Followers):** Real new diners/followers today (`followersData.todayFollowers`).
  4. **Clean Food Item Cards:**
     - Removed fake `|| 'BEST SELLING'` tag (tags render only when explicitly defined).
     - Removed fake `|| '4.9'` rating (renders `New` for unrated items).
     - Cleaned description fallback from generic marketing filler to honest `No description added yet.`.
  5. **Git & Build Verification:**
     - `npm --prefix 3d-menu run build` passed in 4.33s with 0 errors.
     - Committed and pushed cleanly to GitHub `sojolkhan1889-web/digital-food-menu` on `main`.


---

## 34. Fix: Cloud-Synced Menu Scan Tracking & Cross-Timezone 'Today Orders' Resolution (2026-11-09)
- **User Request:**
  1. When generating a QR code from the Vercel deployed link and scanning it to visit the digital menu on a mobile device, `Total Scan` and `Today Scan` were not counted in Super Admin Panel or Restaurant Panel.
  2. When placing an order from the digital menu frontend via "YES, I ORDERED", the order counted in `Total Orders` in both Restaurant Panel and Super Admin Panel, but did NOT count in `Today Orders` in either panel.
- **Root Cause Analysis:**
  1. **Menu Scans Root Cause:**
     - `recordMenuScan()` was previously writing scans strictly to the diner's mobile device `localStorage`. Because `localStorage` is isolated to the mobile device browser, the PC browser running the Restaurant and Super Admin panels never received the count.
     - Furthermore, `SuperAdminPanel.jsx` did not query any scan records, instead computing mock scans based on order count multiplier.
  2. **Today Orders Root Cause:**
     - `SuperAdminPanel.jsx` calculated today's orders using raw UTC date string comparison: `o.createdAt && o.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10)`. When it is morning in Bangladesh (UTC+6, e.g. Nov 09 05:00 AM), `toISOString()` still reports Nov 08 (UTC 23:00). Hence, all orders placed today evaluated to false.
     - In `App.jsx`, `handleConfirmOrderWithWaiter` inserted `created_at` (snake_case) into the order object without `createdAt` (camelCase). Components checking `o.createdAt` received `undefined`.
     - PostgreSQL timestamps returned with `+00` timezone offset (e.g., `2026-11-08 23:57:43.236916+00`). In Javascript `new Date()`, substituting space with `T` without converting `+00` to standard ISO `Z` or `+00:00` resulted in `Invalid Date` in several browsers/V8 engines.
     - Neither panel had live background polling for orders or scans, so orders placed on mobile devices did not update the PC screen without a hard browser reload.
- **Key Changes Implemented:**
  1. **Supabase Database Schema (`menu_scans` table):**
     - Created `public.menu_scans` table in Supabase (`rsbwehchoovcmaclssuh`) with columns:
       - `id` (text, primary key)
       - `restaurant_id` (text, not null)
       - `table_number` (text)
       - `device_info` (text)
       - `scanned_at` (timestamptz, default `now()`)
       - `created_at` (timestamptz, default `now()`)
     - Enabled RLS with public `INSERT` and `SELECT` policies for `anon` and `authenticated` roles.
  2. **Timezone-Resilient Date Helper (`parseDateTime` & `isSameCalendarDay` in `menuStore.js`):**
     - Built `parseDateTime(input)` to handle PostgreSQL timestamps, normalizing `+00` to `Z` and ISO strings so `new Date()` is consistently valid.
     - Built `isSameCalendarDay(dateInput, referenceDate)` comparing:
       - Local calendar date (`toDateString() === ref.toDateString()`)
       - UTC calendar date (`toISOString().slice(0, 10) === ref.toISOString().slice(0, 10)`)
       - Rolling 24-hour fallback if time is within 86,400,000 ms.
  3. **Cloud Scan Tracking (`menuStore.js` & `superAdminStore.js`):**
     - Updated `recordMenuScan(restaurantId, tableNumber)` to insert real scan records into Supabase `menu_scans` table asynchronously with fallback to `localStorage`.
     - Built `fetchLiveMenuScansFromSupabase(restaurantId)` to fetch all real scans for a restaurant and calculate `{ totalScans, todayScans, rawScans }` using `isSameCalendarDay`.
     - Built `fetchLiveScansFromSupabase()` in `superAdminStore.js` to aggregate scans globally across all restaurants for the Super Admin panel.
  4. **Frontend & Panel Real-Time Sync:**
     - **`App.jsx`:**
       - Fires `recordMenuScan('resto_001', tableNumber || 'Table 04')` on diner menu mount.
       - Guarantees both `createdAt` and `created_at` are populated on order confirmation in both `handleConfirmOrderWithWaiter` and `handleConfirmOrderFromAutoPopup`.
       - Added 6-second live polling loop for `fetchLiveOrdersFromSupabase('resto_001')`.
     - **`RestaurantPanel.jsx`:**
       - Fetches real scans on mount and polls `fetchLiveMenuScansFromSupabase('resto_001')` every 6 seconds.
       - Computes `metrics.todayOrders` using `isSameCalendarDay(o.createdAt || o.created_at)`.
     - **`SuperAdminPanel.jsx`:**
       - Integrates `fetchLiveScansFromSupabase()` into `loadAllLiveData()` and polls every 6 seconds.
       - Computes `todayOrders` and `todayFees` using `isSameCalendarDay(o.createdAt || o.created_at)`.
       - Renders live `totalScans` and `todayScans` from Supabase records.
- **Verification:**
  - Tested date normalization: confirmed existing 5 orders placed in Bangladesh time Nov 09 match `todayOrders = 5`.
  - `npm --prefix 3d-menu run build` passed with zero errors in 1.42s.


---

## 35. Fix: TDZ ReferenceError: Cannot access 'tableNumber' before initialization in App.jsx (2026-11-09)
- **User Request:**
  - Browser displayed ErrorBoundary crash screen: `ReferenceError: Cannot access 'tableNumber' before initialization`.
- **Root Cause Analysis:**
  - In `App.jsx`, `recordMenuScan('resto_001', tableNumber || 'Table 04')` was placed inside a `useEffect` hook near line 355 with dependency `[currentView, tableNumber]`.
  - However, `const [tableNumber] = useState('Table 04')` was declared much later down at line 592.
  - In JavaScript, `const` and `let` variables inside a scope remain in the Temporal Dead Zone (TDZ) until execution reaches their declaration line. When React evaluated the dependency array `[currentView, tableNumber]` at line 357 during the component's initial render cycle, `tableNumber` was accessed before its declaration, triggering a fatal `ReferenceError`.
- **Permanent Fix:**
  - Moved `tableNumber` state declaration to the top of `App()` (line ~220) alongside all primary state variables before any `useEffect` or `useMemo` hooks.
  - Enhanced the state initializer to safely detect table numbers from URL query parameters (e.g. `?table=Table%2005` or `?tableNumber=5`), with fallback to `'Table 04'`.
  - Removed the late duplicate declaration at line 592.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 1.51s with 0 errors.
  - Vite dev server hot-reloaded and rendered the digital menu without errors.
  - Committed and pushed to GitHub main branch.


---

## 36. Fix: Real-time Supabase Settlement Sync & Idempotent Menu Scan Lock (2026-11-09)
- **User Request:**
  1. In Moneky Bhai Restaurant Panel, `Total DGM Orders` showed 19, but `Total Due Settlement` showed ৳70 instead of the expected ৳95 (while Super Admin Panel correctly showed ৳95). Fix the discrepancy so Restaurant Panel accurately reflects ৳95.
  2. Verify and guarantee that when a customer scans the restaurant menu QR code to visit the digital menu, the scan count increments ONLY once upon initial landing/open. Exploring the menu, opening modals (food details, cart, customization), or switching category tabs must NEVER accidentally count as extra scans.
- **Root Cause Analysis:**
  1. **Settlement Due Discrepancy:**
     - `RestaurantPanel.jsx` initialized its `dueSettlementAmount` state using `getStoredSettlementDue()` which returned an old static snapshot `'70'` from browser `localStorage` (saved during earlier testing when only 14 orders existed: 14 * 5 = 70).
     - Its `useEffect` had an overly restrictive guard (`dueSettlementAmount === 0`), which prevented updating `dueSettlementAmount` when new orders were confirmed in Supabase (19 orders).
     - In contrast, `SuperAdminPanel.jsx` calculates `totalDueAmount` dynamically as `Math.max(0, totalFees - totalClearedAmount)`.
  2. **Menu Scan Tracking Protection:**
     - In `App.jsx`, `recordMenuScan()` was previously triggered by `[currentView, tableNumber]`. While normal in-page state changes (such as opening modals or changing categories) did not alter `currentView`, adding a single-session ref lock ensures that during that diner's active visit, zero subsequent re-renders or modal opens can ever trigger a duplicate scan.
- **Key Changes Implemented:**
  1. **Dynamic Supabase Settlement Synchronization (`menuStore.js`):**
     - Added `fetchRestaurantSettlementsFromSupabase(restaurantId)` to query cleared settlements directly from Supabase `settlements` table.
     - Added `recordRestaurantSettlementInSupabase(restaurantId, amount, notes)` to insert verified settlement records directly into Supabase.
     - Updated `getStoredSettlementDue(todayFees)` to ensure dynamic fees take precedence over outdated smaller stored values.
  2. **Reactive Settlement Calculation (`RestaurantPanel.jsx`):**
     - Subscribed `RestaurantPanel` to live Supabase settlements with 6-second polling interval.
     - Redesigned `dueSettlementAmount` as a reactive memo:
       `totalAccruedFees = (metrics.totalOrders || 0) * 5` (19 * 5 = ৳95).
       `totalClearedAmount = settlements.reduce(...)` (৳0).
       `dueSettlementAmount = Math.max(0, totalAccruedFees - totalClearedAmount)` (৳95).
     - Updated `handleSettleDue` to record the cleared settlement directly into Supabase `settlements` table.
  3. **Idempotent Scan Visit Guard (`App.jsx`):**
     - Added `hasRecordedScanRef = useRef(false)` guard to the menu scan `useEffect`.
     - When a customer scans a QR code and lands on the digital menu, exactly 1 scan is recorded and the ref is set to `true`.
     - While the customer navigates, opens 3D models, views bottom sheets, customizes food items, opens the cart, or switches categories, the ref prevents any further scan from being sent.
     - When a customer (or new diner) scans the QR code again or opens a new browser window, a fresh page instance initializes with `hasRecordedScanRef = false`, reliably tracking the new scan.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 1.59s with zero errors.
  - Supabase `settlements` and `orders` data cross-verified: 19 orders * ৳5 = ৳95 due.


---

## 37. Fix: AddFoodWizard Local Image Upload & Compression Engine Resolution (2026-11-09)
- **User Request:**
  - In Restaurant Panel, when opening the "Add New Food" modal (Step 1/4) and selecting an image from the local device via "Browse File", the image was not uploading or showing in the preview box. Fix this issue.
  - User Instruction: Do NOT commit or push to GitHub without first asking the user for confirmation.
- **Root Cause Analysis:**
  - In `3d-menu/src/lib/imageCompressor.js`, the `compressImage` function created an `Image` instance (`img = new Image()`) and loaded the file into it via `FileReader`.
  - However, `img.onload = safeProcess;` was **completely missing**.
  - Because `img.onload` was never assigned, the browser loaded the image into memory, but `processImage` was never invoked. The returned Promise hung indefinitely, causing `await compressImage(file)` inside `handleImageFileChange` in `AddFoodWizard.jsx` to never resolve, never reject, and never execute `setImagePreview(dataUrl)`.
- **Key Changes Implemented:**
  1. **Fixed Image Engine Promise Execution (`imageCompressor.js`):**
     - Attached `img.onload = safeProcess` ensuring synchronous and asynchronous image loads immediately trigger canvas processing and resolution.
     - Added synchronous check `if (img.complete && img.naturalWidth) safeProcess();` for pre-cached or instant data URLs.
     - Added a 10-second safety timeout rejecting stalled loads and triggering the seamless FileReader fallback.
     - Normalized `origW` / `origH` resolution return values.
  2. **Enhanced Upload UX & Reliability (`AddFoodWizard.jsx`):**
     - Added `isOptimizingImage` loading state with `<Loader2 className="animate-spin" />` to give diners and managers immediate visual feedback while large photos (3–10MB) are compressed and background-trimmed.
     - Added drag-and-drop support (`onDragOver`, `onDrop`) to the dashed upload dropzone.
     - Added `e.target.value = ''` reset so selecting the same photo twice consecutively always fires `onChange`.
     - Integrated a bulletproof fallback to direct `FileReader.readAsDataURL` if canvas compression encounters any device-specific unsupported codec.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 1.64s with 0 errors.
  - Vite dev server hot-reloaded and verified.
  - Awaiting user instruction before committing and pushing to GitHub.


---

## 38. Feature: 'All Items' Primary Category & Interactive Restaurant Follow System (2026-11-10)
- **User Request:**
  1. In customer digital menu & "Menu & Specials" modal under 'Browse Categories', create a new primary category named `'All Items'` that appears for all restaurants. When selected, it displays all restaurant food items on the home screen, **excluding** any items that are featured in 'Featured & Specials'.
  2. Implement a restaurant follow feature above the 'Featured Specials' section in "Menu & Specials" modal:
     - Shows a card: "Follow this restaurant" | "Get offers & discounts" | "+ Follow" button.
     - When the customer taps "+ Follow", asks for browser Notification permission so the restaurant can send future offers and discount notifications.
     - The card transitions to "You're following" with a "✓ Following" pill button.
     - An amber verified checkmark badge appears next to the "Menu & Specials" title.
     - After 8 seconds, the follow card smoothly disappears, while the checkmark badge stays next to the title.
     - Real-time cloud sync: following increments the restaurant panel's "Total Followers" and "Today Followers" metrics in real time via Supabase.
- **Key Changes Implemented:**
  1. **'All Items' Primary Category (`App.jsx`):**
     - Made `'All Items'` the default and first category in `dynamicCategories` across all restaurants.
     - Associated with `Sparkles` icon and displays the count of regular dishes (`regularCategoryFoods.length`).
     - Preserved Category Isolation: `filteredFoods` returns `regularCategoryFoods` which strictly filters out all items whose IDs exist in `activeFeaturedFoodIds`.
  2. **Supabase Database Schema (`restaurant_followers`):**
     - Created `public.restaurant_followers` table in Supabase (`rsbwehchoovcmaclssuh`) with columns:
       - `id` (text, primary key)
       - `restaurant_id` (text, not null)
       - `customer_id` (text)
       - `device_info` (text)
       - `notification_status` (text: 'granted', 'denied', or 'default')
       - `followed_at` (timestamptz, default `now()`)
       - `created_at` (timestamptz, default `now()`)
     - Enabled RLS with public `INSERT`, `SELECT`, and `DELETE` policies for `anon` and `authenticated` roles.
  3. **Follower Tracking Engine (`menuStore.js`):**
     - Implemented `isCustomerFollowingRestaurant(restaurantId)` checking local storage.
     - Implemented `recordRestaurantFollow(restaurantId)`: requests `Notification.requestPermission()`, records follower record in Supabase, and updates local cache.
     - Implemented `fetchLiveFollowersFromSupabase(restaurantId)` calculating total distinct followers and today's followers.
  4. **Restaurant Follow UI & Animation (`App.jsx`):**
     - Added Follow card matching user's design reference: dark warm chocolate card with rounded square bell icon, text, and vibrant amber "+ Follow" button.
     - On click: triggers notification permission request, switches card to "You're following" with "✓ Following" pill, and shows amber verified checkmark badge next to "Menu & Specials".
     - Added 8-second auto-dismiss animation that smoothly collapses and hides the banner while preserving the verified checkmark badge.
  5. **Live Panel Metric Sync (`RestaurantPanel.jsx`):**
     - Added 6-second live polling with `fetchLiveFollowersFromSupabase('resto_001')`.
     - Automatically increments "Total Followers" and "Today Followers" cards in real time upon any diner following.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 3.65s with 0 errors.
  - Vite dev server hot-reloaded and verified locally.
  - Changes kept local per user instruction (awaiting confirmation before commit/push).


---

## 40. Real-Time Follower Notification Engine via Featured Sliders & Service Worker
- **Objective:**
  - Build an end-to-end push notification and engagement engine where creating/publishing a new Featured Slider in Restaurant Portal (`Featured Specials Slider Management`) automatically broadcasts a push notification to all diners following the restaurant.
  - Deliver notifications across both mobile phones and desktop computers:
    1. **Native System / Push Notification** via Service Worker (`showNotification`) displaying directly on phone screens and notification drawers.
    2. **In-App Floating Notification Banner** on the 3D Digital Menu with dish photo, pricing, and an direct "Explore Special Dish" 3D showcase trigger.
- **Architectural Implementation:**
  1. **Supabase Database & Realtime Channel (`restaurant_notifications`):**
     - Created `public.restaurant_notifications` table:
       - `id` (text, primary key)
       - `restaurant_id` (text, not null)
       - `slider_id` (text)
       - `title` (text)
       - `body` (text)
       - `icon` (text)
       - `image` (text)
       - `url` (text)
       - `status` (text)
       - `recipients_count` (integer)
       - `created_at` (timestamptz, default `now()`)
     - Enabled RLS with public `SELECT` and `INSERT` policies.
     - Added `restaurant_notifications` and `restaurant_followers` to PostgreSQL `supabase_realtime` publication.
  2. **Service Worker (`3d-menu/public/sw.js` & `main.jsx`):**
     - Created lightweight Service Worker with `notificationclick` navigation listener.
     - Registered in `src/main.jsx` on `window.load`.
     - Enables Android mobile Chrome to trigger OS-level push notifications via `reg.showNotification()` without `TypeError: Illegal constructor`.
  3. **Data Layer (`menuStore.js`):**
     - `broadcastRestaurantNotification(restaurantId, notificationData)`: Inserts notification into Supabase and updates local cache.
     - `fetchLatestRestaurantNotifications(restaurantId, limit)`: Fetches recent broadcasted notifications.
     - `showBrowserNotification(title, options)`: Two-tier notification handler supporting ServiceWorker and native fallback.
  4. **Customer Digital Menu Integration (`App.jsx`):**
     - Subscribed to Supabase Realtime `restaurant_notifications` channel for `resto_001`.
     - Added 4-second polling fallback to guarantee reliable delivery even with network latency.
     - Deduplication via `dgm_notif_seen_<id>` to prevent repeat notifications.
     - On incoming notification for followed restaurant: triggers native system notification and displays glassmorphism in-app notification banner.
     - "Explore Special Dish" button directly sets active promotional dish on the 3D stage and closes open modals.
  5. **Restaurant Portal Integration (`RestaurantPanel.jsx`):**
     - When publishing from `FeaturedSliderWizard`, automatically triggers `onAddFeaturedSlider` which broadcasts to followers.
     - Added `sliderSuccessNotice` notification toast confirming broadcast.
     - Added manual "🔔 Send Push Notification" button to each slider card on the Featured Sliders tab for quick re-broadcast.
- **Verification:**
  - `npm --prefix 3d-menu run build` succeeded in 3.84s with 0 errors.
  - Verified local dev server is hot-reloaded and running.
  - All changes kept local per user protocol (awaiting user test and confirmation before commit/push).

---

## 41. Push Notification Click Redirection & Direct 3D Dish Showcase
- **Objective:**
  - When a customer clicks/taps on a push notification (either in Android's notification shade/lock screen, Windows desktop notification, or the in-app floating banner), automatically bring the customer to the digital menu's home screen and showcase the exact promotional special dish on the 3D rotating stage.
- **Root Cause & Technical Fixes:**
  1. **Service Worker `notificationclick` Handling (`public/sw.js`):**
     - Previously, `sw.js` only checked `client.url.includes(targetUrl)` and called `client.focus()` without passing notification data or redirecting.
     - Updated to:
       - Construct `targetUrl` with query parameters: `/?openSlide=<sliderId>&foodId=<foodId>`.
       - Post message to active clients: `client.postMessage({ type: 'DGM_NOTIFICATION_CLICK', data: { sliderId, foodId, url } })`.
       - Focus and navigate open tabs with `client.navigate(targetUrl)`.
       - If no tab is open, open a new window via `self.clients.openWindow(targetUrl)`.
  2. **Native Notification Onclick Fallback (`menuStore.js`):**
     - Attached `notifInstance.onclick` callback to desktop notifications, focusing the window and dispatching a custom `dgm_notification_click` event.
  3. **Universal Offer Activator & URL Listener (`App.jsx`):**
     - Created `handleActivateOfferDish(sliderId, foodId)`:
       - Switches `currentView` to `'menu'`.
       - Closes all open overlays (Menu modal, Cart, Search, Portions, Notification toast).
       - Matches `sliderId` in `featuredSliders` and resolves `foodId` in `foodsList`.
       - Sets `selectedFeaturedDish(promoFood)` with promotional badge, title, and price.
       - Smoothly scrolls to the top of the home screen 3D stage.
     - Added `useEffect` listening to `window.location.search` (`openSlide` and `foodId` query parameters) on page load and cleaning the URL parameters via `history.replaceState`.
     - Added `useEffect` listening to Service Worker `postMessage` (`DGM_NOTIFICATION_CLICK`) and custom `dgm_notification_click` events.
  4. **In-App Floating Banner Interactivity:**
     - Made the entire notification card container clickable so tapping anywhere on the banner (card body, text, or image) triggers `handleOpenNotificationDish`.
     - Added `e.stopPropagation()` to "Dismiss" and "Close (X)" buttons to ensure clean dismissal.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 1.96s with 0 errors.
  - Changes kept local per user protocol.

---

## 42. Cross-Device Real-Time Push Notification Engine Hardening (Vercel Production & Mobile Phone Fix)
- **Problem Statement:**
  - On localhost PC, push notifications worked in Windows notification shade.
  - However, in production on Vercel (`https://3d-menu-rho.vercel.app/`), when the restaurant owner sent a notification from `/admin?tab=foods`, followers on mobile phones did not receive the notification either in the browser or on the phone screen.
- **Root Cause Analysis:**
  1. **PostgreSQL REPLICA IDENTITY on Supabase:**
     - `restaurant_notifications` table had default replica identity (`d`), which prevented Supabase Realtime from reliably streaming row updates across cross-origin clients.
     - Executed: `ALTER TABLE restaurant_notifications REPLICA IDENTITY FULL;`
  2. **Vite Script Execution & Service Worker Ready Deadlock:**
     - In `main.jsx`, `window.addEventListener('load')` was not triggering when loaded via async/module chunks on mobile.
     - `await navigator.serviceWorker.ready` in `showBrowserNotification` had no timeout, causing it to hang indefinitely on mobile browsers if the SW was still in activating state.
     - Because `await showBrowserNotification` was awaited before `setFollowerNotification(notif)`, the deadlock prevented the in-app notification banner from ever rendering.
  3. **Overly Restrictive Timestamp Filter:**
     - `notifTime < sessionStartTime` dropped notifications created before page load, which dropped real notifications due to phone-vs-server clock skews.
     - Replaced with standard 24-hour window with persistent ID deduplication.
  4. **Production Asset Paths for Native Notifications:**
     - Dev asset paths like `/src/assets/ice_cream.png` do not exist in production build on Vercel, causing Android Chrome to reject `reg.showNotification()`.
  5. **Direct Realtime Broadcast Channel:**
     - Added instant Supabase broadcast channel (`dgm_restaurant_realtime_broadcast`) for 30ms direct websocket communication between admin and diners.
  6. **Dual Presentation (Modal & Floating Banner):**
     - Floating in-app notification banner now carries inline `style={{ zIndex: 9999999 }}` to guarantee visibility above all full-screen sheets.
     - Added dedicated Special Offer alert banner inside the "Menu & Specials" modal.
- **Verification:**
  - `npm --prefix 3d-menu run build` passed in 3.22s with 0 errors.
  - Supabase `REPLICA IDENTITY FULL` verified.

---

## 43. DGM Session Tracking: Table Filtering, Synchronized Date Range Filter & Clean Table Number Formatting (2026-11-24)
- **Objective & User Requirements:**
  1. Fix distorted table numbers in the Billing Ledger table: strings like `tbl_resto_001_01`, `tbl_resto_003_003`, and `tbl_resto_001_05` were displaying as `Table 00101`, `Table 003003`, and `Table 00105`.
  2. Implement Table-wise filtering for Billing Ledger: selecting a table from the Table dropdown must filter Billing Ledger records as well as Sessions records.
  3. Add a dedicated Date Range Filter control bar in the tabs row right beside the Billing Ledger tab (where the user drew a red `+` sign) supporting Monthly, Weekly, Yearly, and Custom From/To date selection, filtering both All Sessions (and live/today tabs) AND Billing Ledger synchronously.
- **Root Cause Analysis:**
  - In `DGMSessionTrackingView.jsx`, line 656 previously used `.replace(/\D/g, '')` which stripped all letters and underscores, merging restaurant ID numbers with table numbers (e.g. `tbl_resto_001_01` became `00101`).
  - `selectedTable` was only passed to `fetchSuperAdminDGMSessions` and was completely ignored when rendering the Billing Ledger table (`paginatedLedger`).
  - No date filter existed on the tabs row.
- **Implementation Details:**
  1. **Clean Table Number Formatting (`formatTableDisplay`):**
     - Inspects session lookup map (`sessionMap[item.session_id] || sessionMap[item.session_code]`) and extracts `matchedSession.table_number` or splits table IDs by `[_-\s]+` to take the final numeric component.
     - Formats cleanly as `Table 01`, `Table 02`, `Table 03`, `Table 04`, `Table 05`.
  2. **Unified Table Filter Options & Dual Filtering:**
     - `tableFilterOptions` collects unique formatted tables from both `sessions` and `ledger` arrays, sorted in natural numerical order.
     - Both `filteredSessions` and `filteredLedger` use `formatTableDisplay()` against `selectedTable`.
  3. **Synchronized Date Range Filter Bar:**
     - Added `.dgm-date-filter-box` into `.dgm-tabs-row` on the right side of `.dgm-tabs-group` (beside the Refresh button).
     - Preset dropdown: `All Dates`, `Today`, `This Week` (last 7 days), `This Month` (1st of month to today), `This Year` (1st of year to today), `Custom Range`.
     - Direct `From: [yyyy-mm-dd]` and `To: [yyyy-mm-dd]` date pickers with `Clear (✕)` button.
     - Timezone-safe local boundary comparison (`fromBound <= itemTime && itemTime <= toBound`) filtering `started_at`/`created_at` on both Sessions and Billing Ledger synchronously.
- **Verification:**
  - Build passed with 0 errors (`npm --prefix 3d-menu run build`).
  - Verified edge cases: `tbl_resto_001_01` -> `Table 01`, `tbl_resto_003_003` -> `Table 03`, `tbl_resto_001_05` -> `Table 05`.
  - Pushed to GitHub `main` branch (Commit: `676dfce`).

---

## 44. PhoneMenu Weekly Settlement System & Digital Bills Dashboard (2026-11-24)
- **Objective & User Requirements:**
  - Rebuild the Super Admin `Orders & Bills -> Digital Bills` page into an end-to-end Weekly Settlement & Platform Fee Ledger dashboard matching the user's detailed specification and uploaded mockups (Images 4 & 5).
  - Business Rule: Digital Food Menu SaaS charges a flat ৳5 platform fee per customer digital bill. Restaurant owners settle fees weekly (every 7 days) with a 3-day payment grace period.
- **Core Architecture & Settlement Lifecycle:**
  1. **Weekly Settlement Cycle (7 Days) with 3-Day Grace Period:**
     - **`In Progress` (Days 1–7):** Active collection period. Fees accumulate at ৳5/bill. Restaurant is not required to pay yet.
     - **`Pending` (Days 8–10):** 7-day period closes at 11:59:59 PM. Cycle fee locks and enters 3-day payment grace period.
     - **`Overdue` (Day 11+):** Grace period expires. Status automatically shifts to Overdue. Late payment tracking active.
     - **`Settled`:** Marked when full payment is received and recorded.
  2. **Independence of Cycles:**
     - Settlement cycles are independent per `Settlement ID` (`ST-2026-006`, `ST-2026-005`, `ST-2026-004`, `ST-2026-003`).
     - A previous cycle being Pending or Overdue NEVER stops fee collection for the new active cycle (`In Progress`).
     - Settlement status is cycle-scoped, not a single restaurant-wide status.
- **Key Modules & Component Structure:**
  1. **`DigitalBillsView.jsx`:**
     - Modular component replacing inline implementation in `SuperAdminPanel.jsx`.
     - Preserves top banner with `Customer Confirmations (38)` (toggles live customer confirmations table from Supabase) and `Restaurant Bills Ledger` (the weekly settlement view).
     - **100% Live Mode (No Demo Data):** Removed demo reference date dropdown (`As of 23 Dec 2026 (Demo)`). Real-time indicator displaying Live System Time and auto-refreshing via Supabase Realtime channels on `orders`, `dgm_billing_ledger`, and `settlements`.
     - Dynamic Period Filter derived automatically from active cycle date ranges (`distinctPeriods`).
  2. **`digitalBillsStore.js`:**
     - **Live Settlement Engine (`generateLiveSettlementCycles`):** Dynamically partitions real database records (`orders`, `dgm_billing_ledger`, `settlements`) into 7-day calendar windows starting from the earliest recorded order.
     - **Strict Status Lifecycle (`getSettlementStatus`):**
       * `now < start_at`: Returns `null` (future cycles are never created or shown).
       * `now < end_at`: `in_progress` (guarantees at most ONE In Progress cycle per restaurant at any time).
       * `outstanding_balance <= 0` or verified payment: `settled`.
       * `now < due_at` (within 3-day grace period): `pending`.
       * `now >= due_at`: `overdue`.
     - **Accurate Payment Due Date:** Day 10 (23:59:59 of 3rd grace day) displayed in UI, with Overdue triggering on Day 11 00:00:00 (fixing the 1-day extra due date issue).
     - `computeSettlementSummary(cycles, refDate)`: Calculates the 5 summary card metrics dynamically matching the table statuses 100%.
     - `recordCyclePayment()`: Records payments, updates status to Settled, logs activity, and syncs to Supabase `settlements` table.
     - `recordCycleReminder()`: Logs SMS/Email reminders in the cycle activity history.
  3. **`digitalBills.css`:**
     - Dedicated, pixel-perfect CSS with 100% Inter typography, custom card themes (Orange, Blue, Amber, Red, Green), status pills, and context menus.
- **Main Dashboard Features (Image 4):**
  - **5 Metric Cards:**
    - `Total Accrued Fee` (৳1,835 / ৳1,840) — All settlement cycles.
    - `Current Cycle Fee` (৳800) — 22 – 28 Dec 2026 (In Progress).
    - `Pending Settlement` (৳485) — 1 cycle (awaiting payment).
    - `Overdue Settlement` (৳155) — 1 cycle (payment overdue).
    - `Total Settled` (৳400) — 1 cycle (paid).
  - **Filter Toolbar:**
    - Search by Settlement ID or Restaurant name.
    - Restaurant Filter dropdown (`All Restaurants`, `Monkey Bhai`, `Hungry Bite Café`, `Spice Lounge`).
    - Status Filter dropdown (`All Status`, `In Progress`, `Pending`, `Overdue`, `Settled`).
    - Settlement Period Filter dropdown (Presets + Custom From/To range).
    - Reference Date dropdown (`As of 23 Dec 2026 (Demo)` / `Live Current Date (Today)`).
  - **Table Columns:**
    - `Settlement ID | Restaurant | Settlement Period | Total Orders | Gross Order Volume | Accrued Fee (৳5/bill) | Payment Due Date | Settlement Status | Action`.
  - **Three-Dot Quick Actions Menu:**
    - Contextual actions based on status: Record Payment, Mark as Settled, Send Reminder, Overdue Reminder, Download Invoice, Download Receipt, View Orders, View Activity Log, Export CSV.
- **Settlement Details View (Image 5):**
  - Triggered via `View Details` button.
  - Header with `← Back to Digital Bills`, Download Invoice, View Orders, and Record Payment buttons.
  - Key Information card: Restaurant name (`Monkey Bhai` verified) + ID (`RST-1024`), Settlement ID, Period, Due Date, Status badge.
  - 5-Metric Breakdown: Total Orders, Gross Order Volume, Platform Fee (৳5/bill), Created At, Last Updated.
  - 3 Tabs:
    1. `Order Transactions`: Details of all billable orders with ID, date/time, amount, ৳5 fee, customer, and dine-in badge.
    2. `Payment History`: Detailed payment logs (bKash, Bank, Nagad), txn refs, amounts, admin notes.
    3. `Activity Log`: Interactive vertical timeline tracking cycle creation, grace period alerts, reminders, and payment settlements.
    4. `Export CSV`: Real CSV download helper.
- **Modals:**
  - **Record Payment Modal:** Form to enter amount, payment method (bKash, Nagad, Bank, Cash), transaction ref, date, notes. Automatically marks cycle as Settled upon full payment and syncs to Supabase.
  - **PhoneMenu SaaS Invoice / Statement Modal:** Branded invoice view with print/PDF capability.
- **Verification:**
  - Production build passed in 2.07s (`npm --prefix 3d-menu run build`).
  - Unit and integration tests passed for cycle status engine and payment recording.
  - Pushed to GitHub `main` branch (Commit: `aa2acf2`).

### Update: Custom Range Date Fix, 10 Orders Sync, Universal DGM Order ID & Table Columns (November 2026)
- **1. Custom Date Range Filter Fix (Digital Bills):**
  - Resolved UTC vs local calendar date parsing offset where selecting ranges like `11/15/2026` to `11/21/2026` incorrectly dropped matching cycles.
  - Implemented `getLocalDateString` helper comparing local calendar day strings (`YYYY-MM-DD`).
  - Added a responsive "Clear" button next to custom date inputs to easily reset date ranges.
- **2. 10-Order Synchronization (Monkey Bhai 15–21 Nov 2026):**
  - Unified Fine-Dine order transactions from live `dgm_billing_ledger` rows (10 records) so that Digital Bills displays all 10 orders matching DGM Session Tracking's Billing Ledger.
  - Total Orders: 10, Accrued Platform Fee: ৳50.00 (৳5 × 10).
  - Exact timestamps, order amounts, and clean table numbers (`Table 01` through `Table 05`) correlated with matching orders.
- **3. Universal DGM Order ID:**
  - Standardized order identifiers across the entire platform:
    * `DGM Session Tracking` -> `All Sessions` table (displays `DGM-XXXX` with `#S-XXXX` subtext).
    * `DGM Session Tracking` -> `Billing Ledger` table (displays `DGM-XXXX` with `#S-XXXX` subtext).
    * `Digital Bills` -> `Settlement Details` -> `Order Transactions` table (displays `DGM-XXXX`).
  - Super Admin search bar in Digital Bills enables finding cycles by Universal Order ID, session code, or table number.
- **4. Order Transactions Table Redesign:**
  - Changed `Customer` column to **`Table No`** showing pure table numbers (`Table 01`, `Table 02`).
  - Changed old `Order Type` column to **`Order From`** showing restaurant classification (`Fine Dine` / `Non-Fine Dine`).
  - Added new **`Order Type`** column showing order placement channel (`Online Order` via digital menu vs `Regular` via waiter).
  - Updated CSV Export helper to include all new columns.

### Update: Globally Unique Settlement IDs, Zero-Due Sync & Order Type Regular Enforcement (November 2026)
- **1. Order Type Column Regular Enforcement:**
  - Removed dummy "Online Order" badges from `Order Transactions` table.
  - Since direct online table ordering from the digital menu has not been enabled yet, all live orders are truthfully categorized as **`Regular`**.
  - Future support enabled: only when direct digital ordering is activated will orders dynamically receive `Online Order`.
- **2. Zero-Due Sync (Monkey Bhai & Hungry Bite Overdue Fix):**
  - Integrated real-time restaurant settlement status verification (`settlement_status === 'settled'` and cleared payments pool matching `settlements` table).
  - Monkey Bhai (৳485 cleared, ৳155 accrued, ৳0 due) and Hungry Bite Café (৳10 cleared, ৳10 accrued, ৳0 due) have all completed cycles marked as **`Settled`**.
  - No false Overdue or Pending cycles appear for restaurants whose platform dues are cleared.
  - Only restaurants with actual unpaid cycles (Spice Lounge: ৳10 overdue in week 2, ৳15 pending in week 3) display Overdue/Pending.
- **3. Globally Unique Settlement IDs (Resolution of Wrong Restaurant View Details):**
  - Resolved duplicate Settlement ID collision where all restaurants in week 2/week 3 shared `ST-2026-002`/`ST-2026-003`, causing View Details on Spice Lounge to open Monkey Bhai.
  - Implemented standard format `ST-[YYYY]-[RESTO_CODE]-[CYCLE_NUM]`:
    * Monkey Bhai: `ST-2026-001-001` through `ST-2026-001-004`
    * Hungry Bite Café: `ST-2026-002-002`, `ST-2026-002-004`
    * Spice Lounge: `ST-2026-003-002` through `ST-2026-003-004`
  - Viewing details for any restaurant opens strictly that restaurant's settlement details page.

### Update: Single Source of Truth Across Financial KPIs (15 DGM Orders, ৳75 Total Fees Collections) (November 2026)
- **1. Database Cleanup & Realtime Real Data:**
  - Removed 28 old mock/demo test orders from Supabase `orders` table.
  - Aligned Monkey Bhai orders to exactly 10 verified DGM orders matching `dgm_billing_ledger`.
  - Database now holds strictly the **15 verified live orders**:
    * Monkey Bhai (`resto_001`): 10 orders (Fee: ৳50.00, Cleared: ৳50.00, Due: ৳0.00 -> `Settled`)
    * Hungry Bite Café (`resto_002`): 2 orders (Fee: ৳10.00, Cleared: ৳10.00, Due: ৳0.00 -> `Settled`)
    * Spice Lounge (`resto_003`): 3 orders (Fee: ৳15.00, Cleared: ৳0.00, Due: ৳15.00 -> `Pending / Due`)
  - Updated Monkey Bhai's cleared settlement record in Supabase `settlements` table from demo ৳485 to **৳50.00** (`orders_count: 10`, `status: cleared`).
- **2. Single Source of Truth Unified Across Super Admin & Restaurant Panels:**
  - **Super Admin Dashboard:**
    * Total DGM Orders: **15** (`15 verified bills`)
    * Total Fees Collections: **৳75** (`৳5/bill flat rate`)
    * Total Due Settlements: **৳15** (Spice Lounge pending)
    * Total Cleared Settlement: **৳60** (৳50 MB + ৳10 HB)
    * Total Earnings: **৳60** (`100% Realized Revenue`)
    * Order Status Donut Chart: **15 Total Orders** (100% Completed/Paid)
  - **DGM Session Tracking:**
    * Total DGM Orders KPI Card: **15** (`All time (15 verified bills)`)
  - **Digital Bills View:**
    * Total Fees Collections KPI Card: **৳75** (`All settlement cycles (৳5/bill)`)
    * Total Settled: **৳60**
    * Overdue / Pending Settlement: **৳15**
  - **Fee Ledger (`RevenueSettlementView`):**
    * Renamed KPI card `Total Accrued Fees` -> **`Total Fees Collections`** showing **৳75** (`15 verified orders at ৳5/bill`).
    * Total Cleared Settlements (Earnings): **৳60** (`100% Confirmed & Deposited`).
    * Total Due Settlements: **৳15** (`Pending collection from restaurants`).
  - **Restaurant Panels (`/monkeybhai/admin`, `/hungrybite/admin`, `/spicelounge/admin`):**
    * Trend subtext on `Total DGM Orders` card now dynamically displays `${metrics.totalOrders} Confirmed` (Monkey Bhai: `10 Confirmed`, Hungry Bite: `2 Confirmed`, Spice Lounge: `3 Confirmed`), eliminating old static or mismatched values.

### Update: Revenue & Settlement Suite — Revenue Overview, Restaurant Dues & Payment Transactions (November 2026)
- **1. Sidebar & Navigation Refactor:**
  - Under `Revenue & Settlement`, replaced `Fee Ledger` -> **`Revenue Overview`** and `Settlements` -> **`Payment Transactions`**, keeping **`Restaurant Dues`** in between (`Revenue Overview`, `Restaurant Dues`, `Payment Transactions`).
  - Lifted Top Bar Date Filter (`All Time (Live)`, `Today`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Custom Range`) and concurrency-safe `Sync Live` (with error banner retaining prior valid numbers on failure) into `SuperAdminPanel.jsx`.
- **2. Revenue Overview (`RevenueOverviewView.jsx`):**
  - **7 Live KPI Cards (4 + 3 grid):**
    * Row 1 (Date-filtered Accrued & Collected + As-of-Today Outstanding & Active Restaurants): `Total Accrued Fee`, `Total Revenue Collected`, `Total Outstanding Fee` (As of Today), `Active Restaurants` (As of Today).
    * Row 2 (All As-of-Today mutually exclusive settlement balances): `Current Cycle Fee` (`in_progress`), `Pending Settlement` (`pending` grace period remaining balance), `Overdue Settlement` (`overdue` remaining balance).
    * Info `ⓘ` tooltips and deep-link click actions to Digital Bills (all / `in_progress`), Payment Transactions, Restaurant Dues (`pending` / `overdue`), and All Restaurants.
  - **Revenue & Collection Trend Chart:** `Daily`, `Weekly`, `Monthly` calendar granularity + `Bar / Line` toggle. Maps `Accrued Fee` strictly to bill creation date and `Collected Revenue` strictly to verified payment date (`Asia/Dhaka`).
  - **Revenue Breakdown Donut:** All-time collection breakdown (`80% Collected` = ৳60 vs `20% Outstanding` = ৳15 of ৳75 Total Accrued Fee).
  - **Recent Payment Transactions:** Top 5 latest payments with `View Details`, `Three Dots` action menu, and `View All Transactions ->`.
- **3. Restaurant Dues (`RestaurantDuesView.jsx`):**
  - Strictly lists restaurants with `Pending` or `Overdue` settlements where `remaining_balance > 0` (`in_progress` cycles excluded; suspended restaurants' unpaid balances retained).
  - **4 KPI Cards:** `Total Payable Due`, `Pending Amount`, `Overdue Amount`, `Restaurants with Dues`.
  - **Table & Actions:** Search, Status filter (`All Dues`, `Pending Only`, `Overdue Only`), Sort (`Highest Due`, `Oldest Overdue`), `View Dues` modal, `Record Payment`, `Send Payment Reminder` (with 30-minute duplicate cooldown & live notification banner in `RestaurantPanel.jsx`), `Download Due Statement`, `Reminder History`, and `View Restaurant Profile`.
- **4. Payment Transactions (`PaymentTransactionsView.jsx`):**
  - Complete paginated audit log of verified, pending verification, failed, rejected, refunded, and reversed payments (`PAY-YYYY-XXX` IDs).
  - **4 KPI Cards:** `Total Collected Revenue`, `Verified Payments`, `Pending Verification`, `Refunded / Reversed`.
  - **Shared Modals & Store Safety (`RevenueModals.jsx`, `revenueSettlementService.js`, `digitalBillsStore.js`):**
    * `RecordPaymentModal` reuses centralized `recordCyclePayment()` with partial payment support (`isPaid` only when full balance paid), overpayment rejection, duplicate `transaction_ref` idempotency protection, double-submit locking, and automatic restaurant status sync.
    * `PaymentDetailsModal` supports Receipt printing/download, Activity Log, Verification/Rejection (for pending payments), and Authorized Payment Reversal with audit trail (never hard-deleting verified payments).
    * `ExportReportModal` exports PDF (print view), Excel (`.xls`), and CSV reports clearly distinguishing Date-Filtered Revenue Summary vs Current Settlement Balances (As of Today).

### Update: Table Action Portal Menu Fix & End-to-End Restaurant QR Payment Proof Verification (November 2026)
- **1. Fixed Clipped 3-Dots Dropdown Menu (`ActionPortalMenu`):**
  - Tables in `RestaurantDuesView`, `PaymentTransactionsView`, and `RevenueOverviewView` previously clipped `.rs-menu-dropdown` inside `.rs-table-wrap` (`overflow-x: auto`) on single-row tables.
  - Replaced inline dropdown with React `createPortal` (`ActionPortalMenu` in `RevenueModals.jsx`) using viewport `getBoundingClientRect()` fixed positioning and automatic upward flip near viewport bottom.
- **2. 5-State Compact Payment Reminder Banner (`RestaurantPanel.jsx`):**
  - Renders compact Traditional SaaS notification banner under Restaurant Top Bar synced with live 7-day cycle logic:
    * `In Progress`: hidden
    * `Pending`: Orange reminder + due date + `Settle Due`
    * `Overdue`: Red reminder + overdue days + `Settle Due`
    * `Payment Pending Verification`: Blue notice ("Payment Verification in Progress — Please do not pay again") + `View Status`
    * `Fully Settled`: auto-clears banner and notifies on verification completion.
  - Pending Verification and Rejected submissions NEVER reduce `dueSettlementAmount` prematurely.
- **3. Redesigned `Platform Fee Due Settlement` Modal (`RestaurantDueSettlementModal.jsx`):**
  - Two-column layout: Left (`1 Pay with bKash` Bangla QR using live `Merchant QR Settings` configured from Super Admin `Platform Settings`) + Right (`2 Submit payment details` supporting both Restaurant Panel QR and Physical QR Stand payments).
  - Enforces mandatory Payment Mobile Number, Transaction ID, Paid Amount, Payment Date & Time, and Payment Screenshot (JPG/PNG/WebP compressed via `compressImage` + `uploadMediaFile`, or PDF up to 5 MB).
  - Prevents duplicate submission on cycles already awaiting verification; displays Rejection Reason and allows clean resubmission if rejected.
- **4. Super Admin Payment Verification, Screenshot Zoom & Merchant QR Settings:**
  - `SuperAdminPanel.jsx` Notification Bell highlights incoming `pending_verification` submissions in Realtime.
  - `PaymentDetailsModal` displays submitted Payment Screenshot with full-screen zoom lightbox (`+ / - / Download`), `Admin Verification Note`, `Reject Payment` (requires reason), and `Verify & Confirm` (enforces duplicate `transaction_ref` check, updates existing `settlements` row to `cleared` atomically, and updates `restaurants.settlement_status`).
  - `PlatformSettingsView` manages live `Merchant QR Settings` (`merchant_qr_config` in `platform_settings` table: Merchant Number, Account Name, Official QR Image).
- **5. Updated Restaurant Panel Payment Banners & Refresh Fix:**
  - Replaced compact reminders with the 3 branded high-contrast SaaS banners (`Pending` amber `#FBBF24` -> `#F59E0B` with remaining grace days pill + dark navy `Settle Due ->`; `Overdue` crimson `#C81E1E` -> `#991B1B` with overdue days pill + white `Settle Due ->`; `After Submit Payment` royal blue `#1D63D0` -> `#0B3C91` `"Thank you for submitting your payment!"` with `Awaiting verification` + `View submission ->`).
  - Removed the initial-load `prevClearedRef` false-positive alert and duplicate top `settlementSuccessMsg` so settled restaurants (`Monkey Bhai`, `Hungry Bite Café`) never get repeated verified banners on page refresh, and the blue `"Thank you for submitting your payment!"` banner vanishes automatically upon Super Admin verification.

### Update: Non-Fine Dine 12-Hour Device-Locked DGM Session & Super Admin Type Switcher (November 2026)
- **1. Isolated Non-Fine Dine 12-Hour Device Lock (`dgmSessionStore.js` & `App.jsx`):**
  - Added `handleNonFineDineDeviceVisit({ restaurantId })` and `confirmNonFineDineSession(sessionId, restaurantId)` strictly for Non-Fine Dine restaurants (`!isCurrentFineDine`), using `tracking_version = 'v1_non_fine_12h'`, `table_id = 'non_fine_qr'`, `table_number = 'Customer QR'`, and a **12-hour (`12 * 60 * 60 * 1000` ms) device-scoped lock** via `getOrCreateVisitorToken()`.
  - First QR scan on a customer device creates 1 session (`v1_non_fine_12h`), 1 `menu_scans` entry, 1 `dgm_billing_ledger` entry (`৳5`), and 1 `orders` entry (`DGM-XXXX`). Repeat scans from the same device within 12 hours reuse the active session with 0 extra scans/orders/ledger rows; different devices scanning the same single QR code each get their own independent 12h session.
  - Fine Dine logic (`handleFineDineTableVisit`, `confirmFineDineTableSession`, `v1_fine_dine_90m`) remains completely untouched and isolated.
- **2. Order Confirmation Popup & Suppression (`App.jsx`):**
  - Enabled `isDgmOrderPopupActive` for Non-Fine Dine active 12h sessions; once confirmed via `confirmNonFineDineSession`, the popup is suppressed for the remainder of that device's 12-hour session.
- **3. Super Admin `DGM Session Tracking` Type Switcher (`DGMSessionTrackingView.jsx`):**
  - Converted the static `Restaurant Type` badge into an interactive selector switching between **`Fine Dine (DGM Logic)`** and **`Non-Fine Dine (12h QR Logic)`**.
  - Filters KPI metrics (`fetchSuperAdminDGMMetrics({ restaurantType })`), sessions (`fetchSuperAdminDGMSessions({ ..., restaurantType })`), Restaurant dropdown, Table/QR filter (`Customer QR`), and Billing Ledger rows cleanly by type.

### Update: Super Admin Table Count Sync Fix & Restaurant Panel Table QR Permission Guard (November 2026)
- **1. Fixed `Edit Restaurant` Table Count Persistence (`superAdminStore.js` & `SuperAdminPanel.jsx`):**
  - Previously, `updateRestaurantInSupabase` only updated `restaurants.table_count` without syncing `restaurant_tables` rows, causing `fetchLiveRestaurantsFromSupabase` to overwrite `table_count` back to the old `restaurant_tables` row count (e.g. `19` for Hungry Bite Café).
  - Added `syncRestaurantTablesToCount(restaurantId, targetCount)` inside `updateRestaurantInSupabase` to insert missing tables or soft-delete excess tables (`deleted_at`) in `restaurant_tables` and keep `restaurant_settings.table_count` synced.
  - Updated `handleUpdateRestaurant` in `SuperAdminPanel.jsx` to refresh live restaurants from Supabase immediately after saving.
- **2. Restaurant Panel `Table QR Management` Permission Guard (`TableQRManagement.jsx` & `RestaurantPanel.jsx`):**
  - Enforced `isSuperAdmin = false` for Restaurant Panel owners so they cannot create, edit, activate/deactivate, or delete tables.
  - Attempting any of those 4 actions displays **`Permission Not Granted — Only Super Admin can create, edit, deactivate, or delete tables.`** while keeping `Download QR`, `Preview QR`, and `Copy Link` functional.

### Update: Non-Fine Dine Primary QR Exclusion & Real Grand Total Order Amount Sync (November 2026)
- **1. Non-Fine Dine Primary QR vs Table QR (`App.jsx`):**
  - Updated menu visit effect so Non-Fine Dine 12-hour device-locked sessions (`handleNonFineDineDeviceVisit`) only trigger when scanning a **Table QR Management QR** (`!isCurrentFineDine && isTableTarget`).
  - Scanning a Non-Fine Dine restaurant's **Primary QR** (`!isCurrentFineDine && !isTableTarget`) no longer creates a scan, DGM order, or 12-hour session.
- **2. Removed Hardcoded `৳150.00` Fallback & Synced Real Grand Total (`digitalBillsStore.js`, `dgmSessionStore.js`, `menuStore.js`, `App.jsx`):**
  - Removed the `150.00` fallback in `digitalBillsStore.js` (`amount: matched ? Number(matched.total_amount || matched.totalAmount || 0) : 0`) so unconfirmed sessions show `৳0.00` instead of a random `৳150.00`.
  - Added `updateDgmSessionOrderAmount` in `dgmSessionStore.js` and wired it into **"YES, I ORDERED"** (`handleConfirmOrderWithWaiter` / popup confirm) and **"CONFIRM YOUR ORDER"** (direct checkout) in `App.jsx` so the Order List's real **Grand Total** updates the session's `DGM-XXXX` order in Supabase `orders` and reflects accurately in `Gross Order Volume` & `Order Amount`.
  - Fixed `digitalBillsStore.js` & `superAdminStore.js` (`fetchLiveOrdersFromSupabase`) so camelCase `orderNumber` / `totalAmount` / `tableNumber` and snake_case `order_number` / `total_amount` / `table_number` both match `dgm_billing_ledger` rows (`DGM-XXXX`), ensuring confirmed orders like `DGM-9848` (`৳324`) show immediately in **Gross Order Volume** & **Order Amount**.

### Update: Restaurant Panel `Settlement` Management Page (November 2026)
- **1. New `Settlement` Sidebar Menu & Counter (`RestaurantPanel.jsx`):**
  - Added `Settlement` tab in the left sidebar (`Wallet` icon) with a live unpaid Pending/Overdue counter badge (hidden automatically when `0` payable dues remain).
- **2. Dedicated `RestaurantSettlementView.jsx` (`3d-menu/src/admin/components/RestaurantSettlementView.jsx`):**
  - **6 KPI Cards**: `Total Accrued Fee`, `Current Cycle Fee`, `Total Payable Due` (Pending + Overdue only, excluding In Progress), `Pending Settlement`, `Overdue Settlement`, and `Total Settled`.
  - **Contextual Reminder Banner**: Renders the existing Pending / Overdue / Verification Pending banner right below the KPI cards and opens `RestaurantDueSettlementModal` pre-selected to the target cycle.
  - **2 History Tabs**:
    - **Tab 01 — Settlement History**: Full 10-column table (`Settlement ID`, `Settlement Period`, `Total Bills`, `Accrued Fee`, `Paid Amount`, `Remaining Balance`, `Due Date`, `Settlement Status` including `Paid Late` tracking, `Settled On`, and status-based `Action` buttons: `View Details`, `Settle Due`, `View Payment Status`, `Resubmit Payment Details`, `Download Receipt`).
    - **Tab 02 — Payment History**: Full 8-column table (`Payment ID`, `Settlement Period`, `Payment Date & Time`, `Payment Method`, `Transaction ID`, `Paid Amount`, `Payment Status` for Pending Verification / Verified / Rejected, and `View Details` / `Download Receipt`).
  - Includes Settlement Details & Payment Details modals, CSV statement export, and receipt download.
- **3. Dashboard KPI Accuracy Fix (`RestaurantPanel.jsx`):**
  - Updated Restaurant Dashboard `Total Due Settlement` card to show `settlementLifecycle.totalPayableDue` (Pending + Overdue payable balance only, excluding active In Progress cycle fee—e.g. Spice Lounge `৳15` instead of `৳20`).

### Update: Super Admin `Premium Features Access` & Removal of Restaurant `Super Admin Config` (November 2026)
- **1. Replaced `Restaurant Profiles` with `Premium Features Access` (`SuperAdminPanel.jsx`, `PremiumFeaturesAccessView.jsx`, `superAdminStore.js`):**
  - Renamed the `Restaurants` submenu item from `Restaurant Profiles` to **`Premium Features Access`**.
  - Built two-column `PremiumFeaturesAccessView.jsx`: Left searchable registered restaurant list + Right per-restaurant **3 independent feature toggles** (`Live Dashboard` `enableDashboard`, `Order Management` `enableOrderManagement`, `Customer Payments` `enablePayments` — no grouped toggle), `Cancel` / `Save Changes` controls, and bottom **`Access Change History`** audit log.
  - Added `updateRestaurantFeatureAccessInSupabase` in `superAdminStore.js` persisting per-restaurant flags (`enableOrderManagement`, `enablePayments`) and `_accessHistory` in Supabase `restaurants.features` JSONB without affecting other restaurants or deleting historical orders/payments on disable.
- **2. Removed `Super Admin Config` & Enforced Live Supabase Feature Sync (`RestaurantPanel.jsx`, `App.jsx`):**
  - Removed the `Super Admin Config` button and `Super Admin Feature Control` simulator modal from `RestaurantPanel.jsx`.
  - Replaced the sidebar `Plan Status` card with a read-only status card (`Premium Access Active` with unlocked feature checkmarks or `Standard` locked state + `"Managed by platform administrator."`).
  - Subscribed `RestaurantPanel.jsx` to Supabase Realtime (`restaurants` `UPDATE` for `panelRestoId`) so enabling/disabling `Order Management & Dashboard` in Super Admin Panel updates Restaurant Panel & route guards immediately in real time.

### Update: Super Admin Dashboard Live DGM KPI Sync Fix (November 2026)
- **Fixed Missing Today / Total DGM Orders & Fees on Super Admin Dashboard (`SuperAdminPanel.jsx`):**
  - Previously, `dynamicStats` & `TrendChart` only counted rows in `orders`, missing new Fine-Dine QR-scan bills (`dgm_billing_ledger`, e.g. `DGM-9849`) created before waiter confirmation.
  - Added `billingLedger` live fetch + Realtime `dgm_billing_ledger` subscription and computed `unifiedDgmBills` from `generateLiveSettlementCycles` + `computeSettlementSummary` (the exact same Single Source of Truth used by `Digital Bills` and `Revenue Overview`), ensuring **Total DGM Orders**, **Total Fees Collections**, **Total Due Settlements**, **Today DGM Orders**, **Today Fees Collections**, and **Revenue Overview → Total Accrued Fee** match 100% across every Super Admin page without double-counting.
  - Updated `RevenueOverviewView.jsx` (`trendData` / `buildRevenueTrendSeries`) to map accrued fees from `cycles` instead of raw `orders`, ensuring `Revenue & Collection Trend` (`Accrued Fee (Total)` and daily/weekly/monthly bars) matches `Digital Bills` and `Dashboard` (`৳105`).
- **Fixed Non-Fine Dine KPI Subtitle & Session/Ledger Count Parity (`DGMSessionTrackingView.jsx`, `dgmSessionStore.js`):**
  - Replaced hardcoded `"All time (15 verified bills)"` subtitle with dynamic `All time (${metrics.totalDgmOrders} verified bills)`.
  - Included unmatched historical pre-session Non-Fine Dine `orders` (`resto_002`) in `fetchSuperAdminDGMSessions` and `fetchDGMBillingLedger` when `restaurantType === 'non_fine'`, so **Total DGM Orders KPI**, **All Sessions**, and **Billing Ledger** all show the exact matching count (`6` for Hungry Bite Café) without double-counting.
- **Fixed Restaurant Panel `Settlement History` Paid Amount & Remaining Balance Spillover (`RestaurantPanel.jsx`, `digitalBillsStore.js`):**
  - Guarded `unallocatedPoolRemaining` in `digitalBillsStore.js` (`w.end_at.getTime() <= now.getTime()`) so historical unallocated payments never spill over into active `In Progress` cycles.
  - Updated `RestaurantPanel.jsx` (`syncSettlements`) to fetch all historical Supabase `orders` for `panelRestoId` (`liveRestoOrders`), ensuring past settled cycles (e.g. Hungry Bite Café `8–14 Nov 2026` `৳10`) appear in `Settlement History` and `22–28 Nov 2026` (`৳25` In Progress) accurately shows `Paid Amount: ৳0.00` and `Remaining Balance: ৳25.00`.
- **Direct Digital Menu `Order Management` Flow & Live Status Sync (`App.jsx`, `dgmSessionStore.js`, `RestaurantPanel.jsx`):**
  - When `Order Management` (`activeRestaurant.features.enableOrderManagement`) is enabled for a restaurant:
    - Suppressed the Waiter Confirmation popup (`isAutoConfirmPopupOpen`) and replaced the waiter card inside `YOUR ORDER LIST` with **`Confirm Your Order`** + **`Back to Menu`** buttons below `LIVE PRICE SUMMARY`.
    - Pressing **`Confirm Your Order`** submits the order (`order_status: 'pending'`, `DGM-XXXX` ID, items, Grand Total) to Supabase `orders` (`updateDgmSessionOrderAmount` / insert) and displays **`Order Placed Successfully!`** with `Order ID`, live `Order Status` badge (`Pending` / `Preparing` / `Completed` / `Cancelled`), and `Placed At`.
    - Added Supabase Realtime sync in `RestaurantPanel.jsx` (`displayOrders` + `handleUpdateOrderStatus` persisting `order_status` to Supabase) and in `App.jsx` (`directPlacedOrder` Realtime listener); when Restaurant Panel marks an order `completed`, the customer's Order List automatically empties upon closing/exiting or immediately if already on the menu screen.
    - Updated the empty `YOUR ORDER LIST` modal UI with the shopping basket + orange sparkle graphic, `"Your order list is empty"`, and orange `"Browse Menu"` button.
  - **Cumulative Same-Session Order Merging (`dgmSessionStore.js`, `App.jsx`, `DigitalBillsView.jsx`, `RestaurantPanel.jsx`):**
    - When a customer places a 2nd or subsequent order within the same active DGM session (same `DGM-XXXX`, e.g. `DGM-4944`), `updateDgmSessionOrderAmount` (`appendToExisting: true`) appends the newly ordered items to `orders.items`, adds the new Subtotal / VAT / Service Fee / Grand Total onto the existing `orders` row, sets `order_status: 'pending'`, and charges **৳0 additional platform fee**.
    - All views (`RestaurantPanel` Order Management & Live Orders Table, `Digital Bills` Gross Order Volume & Order Amount, and `Customer Order Confirmations` Dishes & Portions / Total Bill) automatically show the merged items and cumulative Grand Total.
  - **Redesigned `Order Management` Page (`RestaurantOrderManagementView.jsx`, `RestaurantPanel.jsx`):**
    - Built dedicated `RestaurantOrderManagementView.jsx` matching the modern SaaS card layout: `All / Pending / Preparing / Completed / Cancelled` tabs with live counts, search by Order ID / Table / Item name, 2-column order cards (6 per page + pagination), live status pill dropdowns persisted to Supabase `orders`, `View Details` modal with full itemized & fee breakdown, and workflow status hints.

### Update: Restaurant Dashboard Overview & Customer `More Offers` + Mobile Gesture Navigation (November 2026)
- **1. Redesigned Restaurant Panel `Dashboard Overview` (`RestaurantPanel.jsx`):**
  - Updated `SECTION 7: DASHBOARD` with 6 hover-animated KPI cards (`Today's Sales`, `Total Sales`, `Published Items`, `Total Orders`, `Today's Orders`, `Unpublished Items`) and the `Live Customer Orders Table` (`Auto-Refreshed`), reading live Supabase Realtime `liveRestoOrders`.
- **2. Cross-Restaurant `More Offers` Discovery Modal (`App.jsx`, `menuStore.js`, `translations.js`):**
  - Replaced the `Menu & Specials` modal header's language & close buttons with a **`More Offers`** pill button.
  - Added `fetchAllPlatformOffers()` in `menuStore.js` (reusing `parseFeaturedSliderRow`) to fetch all active registered restaurants (`restaurants`, `restaurant_settings`) and their active offers (`featured_sliders`, `food_items` original/old prices) grouped restaurant-wise.
  - **`View Menu →`** opens the target restaurant's **Primary QR link** (`/<slug>` with no `?table=`), and **`Explore Offer →`** opens the target restaurant's Primary QR link and showcases that promoted offer dish (`dgm_pending_explore_offer`).
  - Enforced that Primary QR visits (`!isTableTarget`) NEVER record a scan, DGM order, or new session for any restaurant (Fine-Dine or Non-Fine-Dine).
  - Added **`Back to More Offers`** floating button (`dgm_more_offers_return_origin` + `dgm_reopen_more_offers`) when browsing another restaurant from `More Offers`, returning the customer directly back to the previous restaurant's `More Offers` modal.
- **3. Mobile Back-Swipe Guard & Bottom-Sheet Swipe-Down-to-Close (`App.jsx`, `useBottomSheetSwipe.js`):**
  - Implemented `popstate` modal history stack & `dgmMenuGuard` in `App.jsx` so smartphone edge back-swipes close open modals layer-by-layer (or return to `More Offers` / keep the customer safely on the digital menu) instead of closing the QR tab.
  - Created `useBottomSheetSwipe` hook (`3d-menu/src/utils/useBottomSheetSwipe.js`) enabling smooth vertical swipe-down-to-close on `Menu & Specials`, `More Offers`, Dish Details, and `Your Order List` bottom sheets without interfering with inner scroll or horizontal carousels.
- **4. Permanent Primary QR vs Table QR Order List & Confirmation Popup Rules (`App.jsx`):**
  - **Primary QR (`!isTableMode`) — All Restaurants (Fine-Dine & Non-Fine-Dine):** `YOUR ORDER LIST` below `LIVE PRICE SUMMARY` shows **ONLY** the single **`Back to Menu`** button. Neither `Confirm Your Order` nor `Customer Order Confirmation` (`YES, I ORDERED` / `Not yet` card or popup) is ever shown on Primary QR visits.
  - **Table QR (`isTableMode`) + `Order Management` Enabled:** `YOUR ORDER LIST` shows `Confirm Your Order` + `Back to Menu` (and live `DGM-XXXX` order tracking after placement); waiter confirmation card & popup are suppressed.
  - **Table QR (`isTableMode`) + `Order Management` Disabled:** `YOUR ORDER LIST` shows the waiter confirmation card (`YES, I ORDERED` / `Not yet`), and closing **`Your Order List`** without confirming triggers the home-screen `Customer Order Confirmation` popup (`isAutoConfirmPopupOpen`). Closing the dish customization modal (`handleCloseDetailSheetWithoutAdd`) never triggers the popup.
- **5. Per-Cycle Independent Settlement Warning Banners (`RestaurantPanel.jsx`, `RestaurantSettlementView.jsx`):**
  - Replaced single mutually-exclusive `reminderMode` banner rendering with independent per-cycle banners in both `RestaurantPanel.jsx` and `RestaurantSettlementView.jsx`: `pendingCycles` (yellow/amber) render **above** `overdueCycles` (red), so a restaurant with an existing overdue cycle AND a new pending cycle (e.g. `22 – 28 Nov 2026`, Due `Dec 1, 2026`) sees **both** banners simultaneously. If a pending cycle passes its due date unpaid, it automatically becomes an additional red overdue banner; submitting & Super Admin verifying a cycle's payment clears only that cycle's banner.
- **6. Permanent Vite HMR Mid-Write Parse Error Prevention (`vite.config.js`):**
  - Configured `server.watch.awaitWriteFinish` (`stabilityThreshold: 150`, `pollInterval: 50`) in `3d-menu/vite.config.js` so Vite's Windows file watcher waits for file writes to finish flushing before running `vite:oxc` HMR transforms, preventing transient truncated-file `[PARSE_ERROR]` overlays.

### Update: Super Admin `Digital Marketing` & `More Offers Marketing` Suite (Phase 01 — November 2026)
- **1. Super Admin Sidebar & Control Center (`SuperAdminPanel.jsx`, `DigitalMarketingView.jsx`):**
  - Added **`Digital Marketing`** (`Megaphone` icon) to Super Admin left sidebar between `Reports & Analytics` and `Support Center`.
  - Built **Restaurant Promotion Control Center** with **8 live database KPI cards** (`Active Campaigns`, `Scheduled Campaigns`, `More Offers Campaigns`, `Today's Impressions`, `Today's Clicks`, `Total Ad Revenue`, `Campaign Reach`, `Restaurants Promoting`), **3 Marketing Channel Cards** (**`More Offers Marketing`** Phase 01 active + **`Notification Marketing`** Phase 02 Coming Soon + **`Banner Ads Marketing`** Phase 03 Coming Soon), and **`Recent Campaigns`** overview table.
- **2. `More Offers Marketing` Campaign Builder & Management (`DigitalMarketingView.jsx`, `digitalMarketingService.js`):**
  - **Create Campaign Tab:** 4-step workflow (1. Select Restaurant & Campaign Name -> 2. Multi-select live active Featured Sliders ONLY from that restaurant -> 3. Shared `Daily Impression Limit`, `Start Date`, `End Date`, timezone -> 4. `Campaign Fee (BDT)` + `Review Payment` manual verification modal, strictly separate from weekly `৳5` platform fee settlements) + **`Campaign Summary`** confirmation modal + sticky dark-luxury **`Live Preview — More Offers`** phone mockup (`Sponsored · Special Offers`).
  - **Manage Campaigns Tab:** Search, Status filter (`Running`, `Scheduled`, `Paused`, `Draft`, `Completed`, `Cancelled`), Restaurant filter, full 11-column delivery/CTR table (`Today's Impressions` progress, `Total Impressions`, `Total Clicks`, `CTR %`, `Delivering ads` / `Daily Limit Reached`), `Pause` / `Resume` / `Edit` / `Cancel` controls (preserving historical metrics), and **`View Details` Performance Analytics Modal** (Daily Delivery vs Limit bar chart, Offer-wise Performance bars, Source Restaurant Breakdown).
- **3. Customer Digital Menu Sponsored Delivery & Valid Tracking (`App.jsx`, `digitalMarketingService.js`, `menuStore.js`):**
  - Customer `More Offers` calls `getEligibleMoreOffers(currentRestoId, currency)` and **strictly displays ONLY offers from active, verified-paid, currently `Running` `More Offers Marketing` campaigns** (never un-campaigned organic sliders) with fair round-robin rotation, same-currency matching, daily impression cap enforcement, automatic hiding if an underlying Featured Slider is deactivated/deleted, and strict **self-exclusion** (never displays a restaurant's own paid ads on its own menu).
  - Implemented `MoreOffersCardItem` with **`IntersectionObserver` (`threshold: 0.5`)** + **1-second timer** + per-modal-session deduplication so valid impressions record ONLY when >=50% visible for >=1 continuous second (`recordAdImpression`), and clicks on **`Explore Offer →`** / **`View Menu →`** record clicks (`recordAdClick`) without starting any Table QR session, DGM order, or `৳5` fee.
  - Added complete normalized SQL migration ([supabase_digital_marketing_migration.sql](file:///f:/Project%20Digital%20Menu/3d-menu/supabase_digital_marketing_migration.sql)) alongside live `platform_settings` (`digital_marketing_store_v1`) persistence + Realtime WebSocket sync.
- **4. `More Offers` UI, Metrics Separation, Anti-Shake & Live Realtime Fixes (Nov 30, 2026):**
  - **2-Line Sponsored Header (`App.jsx`):** Updated `More Offers` card header so `✨ Sponsored` renders cleanly on one full line (amber) and `Special Offers` renders on its own line below without truncation.
  - **Serialized Write Queue & Separate `Impressions` / `Views` / `Clicks` (`digitalMarketingService.js`, `DigitalMarketingView.jsx`, `App.jsx`):** Added `enqueueStoreMutation` so concurrent `IntersectionObserver` impressions never overwrite each other; separated `views` (incremented on `Explore Offer →` tap, `actionType === 'explore_offer'`) from `clicks` (`Explore Offer →` or `View Menu →` tap) and `impressions` (>=50% visible >=1s).
  - **Clear `Campaign CTR` vs `Offer CTR` & Live Modal Sync (`DigitalMarketingView.jsx`):** Added 4 KPI cards (`Total Impressions`, `Total Views`, `Total Clicks`, `Campaign CTR`), labeled per-offer rows as `Offer CTR` (`imp > 0 ? ... : (clk > 0 ? 100 : 0)`), and derived `activeDetailsCampaign` from `overview.campaigns` so open Performance modals update live.
  - **Anti-Shake & Supabase 5 GB/Month Egress Guard (`DigitalMarketingView.jsx`, `digitalMarketingService.js`):** Stabilized `useEffect` (`[]` deps + `hasLoadedOnceRef`) so `Recent Campaigns` never flashes/shakes, added a 15s in-memory TTL cache (`STORE_TTL_MS = 15000`) in `loadDigitalMarketingStore`, and wired `forceRefresh = true` on Supabase Realtime / `digital_marketing_updated` events for instant live updates without manual page reload.

### Update: Restaurant Brand Logo Upload Fix & Zero-Runtime-Error Rule (Nov 30, 2026)
- **1. Restaurant Brand Logo Upload Fix (`RestaurantPanel.jsx`, `vite-plugin-media-upload.js`, `server/uploadHandler.js`):**
  - Fixed `useEffect([restaurantProfile])` overwriting unsaved `profileForm.logo` edits back to the old logo on background re-renders by comparing a serialized `remoteSig` (`lastSyncedProfileSigRef`).
  - Wired `Upload from Device` to `compressImage` (512×512 PNG/JPG/WebP) + `FileReader` (SVG) + `uploadMediaFile(..., { folder: 'logos' })` -> `/api/media/upload` so logos save as static `/uploads/...` files on both Vite dev and private VPS (`server/uploadHandler.js`) with SVG support and `e.target.value = ''` reset.
  - Fixed `ReferenceError: restaurantSlug is not defined` in `RestaurantPanel.jsx` by using `activeRestaurant?.slug || activeRestaurant?.id`.
- **2. Mandatory Post-Edit Verification Rule (CRITICAL — Never Skip):**
  - Before reporting any UI or logic fix as complete, ALWAYS:
    1) Verify every referenced prop/variable/import exists in the target component's scope (never assume prop names without reading the component signature).
    2) Run `npm --prefix 3d-menu run build` and confirm exit code `0`.
    3) Open and verify the modified route in a real browser (checking console & page body for zero `ReferenceError`, `TypeError`, or `Something went wrong` ErrorBoundary screens).
- **3. Cross-Device & Production Category Native Language Sync (`menuStore.js`, `App.jsx` — Nov 30, 2026):**
  - Fixed custom category native names (e.g. Bengali `তন্দুরি গ্রিলস`, `দম বিরিয়ানি`, `ট্র্যাডিশনাল ড্রিংকস`) only persisting to `localStorage` and missing on Vercel / customer devices / private servers.
  - Added `syncCategoryTranslationsToSupabase` in `menuStore.js` (persisting per-restaurant translations inside `platform_settings` row `cat_i18n_<restaurantId>` with zero SQL migration required), fetched `remoteCategoryTranslations` in `fetchRemoteData`, and added automatic one-time admin backfill from `localStorage` to Supabase.

### Update: Super Admin `Notification Marketing` System (Phase 02 — Dec 01, 2026)
- **1. Step 01 — Restaurant Panel Promotional Notification Control Removed (`RestaurantPanel.jsx`, `FeaturedSliderWizard.jsx`, `App.jsx`):**
  - Removed the `Auto Notification` toggle button and `Bell` ("Send Push Notification to Followers") button from Featured Slider cards in `RestaurantPanel.jsx`, and removed `Auto Notification: ON/OFF` from `FeaturedSliderWizard.jsx`.
  - Disabled direct promotional broadcast permission from Restaurant Panel (`handleAddFeaturedSlider` forces `autoNotification: false`; `handleBroadcastSliderNotification` & `handleToggleAutoNotification` props removed from `<RestaurantPanel />`) while keeping Order notifications, Platform Fee reminders, Featured Slider CRUD, Active toggle, and existing Followers system untouched.
- **2. Steps 02–08 & 10 — Notification Marketing Control Center & Campaign Builder (`DigitalMarketingView.jsx`, `NotificationMarketingView.jsx`, `notificationMarketingService.js`):**
  - Activated **`Notification Marketing`** (`Available · Phase 02` -> **`Manage Notifications →`**) in `DigitalMarketingView.jsx` and added a **`Campaign Type Switch`** (`More Offers Marketing` | `Notification Marketing` | `Banner Ads (Phase 03)`) in `Recent Campaigns` so Notification `Sent` counts are never mixed into More Offers `Impressions`, while Verified Payments from both channels combine into `Total Ad Revenue`.
  - Built `NotificationMarketingView.jsx` with 6 live KPI cards, **`Create Campaign`** (6 steps: Restaurant & Campaign Name -> single active Featured Slider -> live Supabase `restaurant_followers` Audience Segmentation `All / EN / বাংলা / Recent 30d / Inactive 30d` -> `Send Now` / `Schedule (Asia/Dhaka)` / `Auto Send on Approval` + `1/2/3 per user / 24h` Frequency Guard -> Bilingual `EN` / `বাংলা` Content & Live Mobile Push + In-App Previews -> `Free / Paid` Billing & Manual Ad Payment Verification), **`Manage Campaigns`** (filters, status actions `Pause / Resume / Approve & Send / Edit / Cancel`, CSV Export), and **`Campaign Performance`** (KPI cards, progress bars, Delivery Breakdown, and `Offer & Engagement` card showing `Opened`, `Offer Views`, and `Skipped Recipients`).
- **3. Existing Push Engine + Unique Token Attribution & Background Scheduler (`notificationMarketingService.js`, `menuStore.js`, `sw.js`, `App.jsx`):**
  - Upgraded `broadcastRestaurantNotification` (`menuStore.js`) and `sw.js` to carry `campaignId`, `notifToken`, per-recipient `trackingTokens`, `targetAudienceIds`, and bilingual `languageContent`.
  - Each dispatched notification generates a cryptographic 32-char `trackingToken` (`trackingTokens[token]`). Tapping the notification records `+1` `Unique Clicks` (`trackNotificationClick`), and successfully landing on the restaurant's digital menu & opening the offer view (`handleActivateOfferDish`) records `+1` `Opened` and `+1` `Offer Views` (`trackNotificationOfferLanding`) atomically with duplicate/refresh protection and direct-visit exclusion.
  - Added `processDueScheduledNotificationCampaigns` background worker + normalized Phase 02 SQL tables in `supabase_digital_marketing_migration.sql`.

### Update: `Digital Ads` Management System — Restaurant Panel & Super Admin Request Flow (Dec 04, 2026)
- **1. Shared Backend Service (`3d-menu/src/admin/super/digitalAdsRequestService.js`):**
  - Persists Restaurant Ad Requests (`REQ-YYYY-XXX`) inside `platform_settings` (`digital_ad_requests_store_v1`) with Supabase Realtime synchronization and local fallback.
  - Strictly reuses existing More Offers (`digital_marketing_store_v1`) and Notification Marketing (`notification_marketing_store_v1`) engines — zero duplicate tracking counters!
  - `getRestaurantDigitalAdsOverview(restaurantId)` loads ALL unified campaigns for the logged-in restaurant (both `restaurant_request` and `admin_direct` created directly by Super Admin) + own requests, strips all customer PII/phone numbers/push tokens, computes real KPI deltas (only when yesterday > 0), and filters Snapshot metrics by `Today | Last 7 Days | Last 30 Days | All Time`.
  - `approveAdRequest(...)` enforces an idempotency guard (`req.status === 'Approved' && req.approvedCampaignId`) so approving a request twice never creates duplicate campaigns, and enforces the verified-payment revenue rule (only adds to `Total Ad Revenue` when `paymentStatus === 'verified_paid'`; unpaid approved requests stay in `Awaiting Payment`).
- **2. Restaurant Panel `Digital Ads` Page (`3d-menu/src/admin/components/RestaurantDigitalAdsView.jsx`, `RestaurantPanel.jsx`):**
  - Added `Digital Ads` sidebar menu tab between `Settlement` and `Settings` for all active/approved restaurants (no premium feature gating required).
  - Simple owner-friendly UI: 6 live KPI cards (`Active Ads`, `Pending Requests`, `Today's Offer Views`, `Today's Ad Clicks`, `Total Reach`, `Restaurants Reached`), 3 Ad Channels (`More Offers Ads`, `Notification Ads`, `Banner Ads: Coming Soon`), `Your Ad Campaigns` table + mobile cards (`All | Running | Scheduled | Completed`, strictly read-only — no Pause/Edit/Cancel), `Performance Snapshot`, and `Recent Ad Requests` (including Rejection Reason and Super Admin `Changes Requested` Accept/Decline actions).
  - Simple 3-step `Request New Ad` modal (Channel -> Restaurant's Published Featured Sliders -> Campaign Name / Start Date / Duration / Preferred Budget / Note) + `Save Draft` / `Send Request`.
  - Non-technical `Ad Performance` (`View Details`) modal showing Impressions/Sent, Clicks, Offer Views, CTR, daily bar chart, and partner restaurant breakdown (`Where your ad appeared`).
- **3. Super Admin Panel `Ads Request` Tab (`3d-menu/src/admin/super/DigitalMarketingView.jsx`, `notificationMarketingService.js`):**
  - Added **`Ads Request`** tab with live pending badge right next to `Banner Ads (Phase 03)` inside `Recent Campaigns`, complete with Search, Restaurant, Channel, and Status filters, plus `View Details`, `Edit` (propose term changes with `Changes Requested` owner consent flow), `Approve` (`Approve Ad Request` review modal with Launch Mode, Impression Limit / Audience Scope, Final Fee & Payment Verification), and `Reject` (with reason).

### Update: `Ads Pricing Settings` & Package / Custom Budget Engine (Dec 06, 2026)
- **1. Live Pricing & Package Service (`3d-menu/src/admin/super/adsPricingService.js`):**
  - Persists platform ad rates (`moreOffersCpm`, `notificationRate`, `bannerAdsCpm`, `minDailyBudget`, `minBalanceTopup`) and standard packages (`Starter`, `Basic`, `Growth`, `Business`, plus custom packages) inside Supabase `platform_settings` (`ads_pricing_settings_v1`) with Realtime WebSocket sync (`ads_pricing_updated`) and local cache fallback.
  - Provides `computeCustomBudgetMetrics({ dailyBudget, durationDays, cpmRate })` calculating `dailyImpressions = floor((dailyBudget / cpmRate) * 1000)`, `totalImpressions`, and `totalFee`.
- **2. Super Admin `Ads Pricing Settings` Submenu (`3d-menu/src/admin/super/SuperAdminPanel.jsx`, `AdsPricingSettingsView.jsx`):**
  - Added **`Ads Pricing Settings`** submenu under `Digital Marketing` (`Marketing Overview` | `Ads Pricing Settings`), featuring the two-column **Ad Rates (Pricing)** & **Package Building System** (Create, Edit, Activate/Deactivate, Delete packages) plus a `How Pricing Works` modal.
- **3. `Create More Offers Campaign` Dual Pricing (`3d-menu/src/admin/super/DigitalMarketingView.jsx`):**
  - Upgraded Step 4 (`Campaign Fee & Payment`) to support both **Package Selection** (live cards synced from `Ads Pricing Settings` auto-filling fee, duration, and daily impression limit) and **Custom Budget** (Daily Budget × Campaign Duration auto-computing Daily Impression Limit, Max Total Impressions, and Total Campaign Fee from the live `More Offers CPM` rate).

### Update: PhoneMenu — Notification Marketing System V2 (Dec 07, 2026)
- **1. Shared Notification Pricing & Package Builder (`adsPricingService.js`, `AdsPricingSettingsView.jsx`):**
  - Kept `rates.notificationRate` (`৳0.50` default) as the single source of truth shared between `Ads Pricing Settings` and `Notification Ads Settings`.
  - Added `notificationPackages` (`Starter`, `Basic`, `Growth`, `Business`, plus custom packages with `validityDays: 7`, `sendingSessions`, `audienceLimitPerSession`, `version`, and integer minor-unit pricing `computeNotificationPackagePricing`) and added the **Marketing Channel** selector (`More Offers Marketing` | `Notification Marketing`) inside `AdsPricingSettingsView.jsx`.
- **2. Notification Marketing V2 Backend Engine (`notificationMarketingService.js`, `supabase_digital_marketing_migration.sql`):**
  - Preserved the existing `broadcastRestaurantNotification` sending engine, `restaurant_followers`, `trackingTokens`, `trackNotificationClick`, `trackNotificationOfferLanding`, and `App.jsx` deep-link flow intact.
  - Added Fair Usage global settings, restaurant-specific paid weekly limit overrides (`updateRestaurantNotificationLimit`, `restoreDefaultRestaurantNotificationLimit`), dynamic Saturday–Friday `Asia/Dhaka` weekly slot availability & atomic slot reservations (`reserveNotificationSlots`, `confirmReservedSlotsForCampaign`, `releaseNotificationSlots`, 24h / T-30m hold expiry), separate Free Native vs Paid Platform-wide weekly quota calculation (`getWeeklyNotificationUsage`), multi-session campaign execution (`sessions[]`, per-session `sessionId` token scoping), Asia/Dhaka calendar-day + 24h customer protection limits, Super Admin Unlimited Direct Sending Mode (`Send Now + Native Followers + Unlimited`), duplicate `transactionRef` guard, Sent-based CTR (`UniqueClicks / TotalSent * 100`), unused budget settlement into `adsBalanceLedger`, and additive V2 SQL tables in `supabase_digital_marketing_migration.sql`.
- **3. Super Admin `Notification Ads Settings` Submenu & Campaign Builder (`SuperAdminPanel.jsx`, `NotificationAdsSettingsView.jsx`, `NotificationMarketingView.jsx`):**
  - Added ONLY the `'Notification Ads Settings'` sub-menu under `'Digital Marketing'` in `SuperAdminPanel.jsx` (`NAV`), keeping the entire left navigation menu design, colors, icons, and existing items unchanged.
  - Created `NotificationAdsSettingsView.jsx` matching the Notification Ads Settings template (Notification Control System + dynamic daily slot sending times + Customer Protection + Set Notification Limit with restaurant overrides and `Restore Default`).
  - Upgraded `NotificationMarketingView.jsx` with V2 Create Campaign (2-card Audience Selection `My Followers FREE` vs `All Followers PAID`, inline `Edit limit` override modal, Package Grid + Select Week + 7-day Interactive Slot Calendar, Frequency Guard with Unlimited Direct Send guard, 20-language selector preserving per-language drafts, live Push & In-App Previews, Campaign Summary & Payment Verification), V2 Manage Campaigns, and V2 Performance Session History.
- **4. Restaurant Panel `Request New Ad` Notification Flow & Super Admin `Ads Request` (`digitalAdsRequestService.js`, `RestaurantDigitalAdsView.jsx`, `DigitalMarketingView.jsx`):**
  - Upgraded Notification Ad requests in `RestaurantDigitalAdsView.jsx` with `My Followers (FREE)` (Date + Time only, hides package/slot/payment) vs `All Followers (PAID)` (live Notification Packages, Select Week, 7-day Interactive Slot Calendar), unsaved-changes Cancel confirmation, Draft editing with live price/slot reload, Cancel Request slot release, and V2 Ad Performance session & budget return details, while leaving `More Offers Ad` completely untouched.
  - Updated `DigitalMarketingView.jsx` (`Ads Request` tab, details modal, and approval modal) to review and approve Free Native & Paid Platform-wide Notification requests using the shared campaign creation service.

### Update: Notification Marketing V2.1 Independent Audience, Limits & Slot States (Dec 07, 2026)
- **1. Independent Free Native vs Paid Platform-wide Engine (`notificationMarketingService.js`, `digitalAdsRequestService.js`):**
  - Added `freeDailyLimit` (`1 session/day`, alongside `freeWeeklyLimit: 5`) in `createDefaultNotificationSettings`, `updateNotificationSettings`, `getRestaurantNotificationLimit`, `getWeeklyNotificationUsage` (`usedByDate`), `createOrUpdateNotificationCampaign`, and `submitAdRequest`.
  - Updated `fetchNotificationAudienceStats` and `dispatchNotificationCampaign` so **Paid Platform-wide** campaigns strictly exclude ALL followers of the advertising restaurant (`ownFollowerIds`, including multi-restaurant followers) and target only other restaurants' eligible followers (`allRestaurantIds`).
  - Separated customer protection counters in `customerDailyCounts` (`paidByRestaurantCustomer` vs `nativeByRestaurantCustomer`) and removed the cross-restaurant global `frequencyLimit: 1` block so Free Native and Paid Platform-wide limits never conflict with each other.
  - Preserved `Super Admin + Send Now + Native + Unlimited` exception and added 10-second auto-approve for Restaurant Panel `My Followers Free` requests (`autoApproveAt` in `digitalAdsRequestService.js`), while keeping Paid requests strictly manual-approval only.
- **2. Settings, Campaigns & Slot Calendar UI (`NotificationAdsSettingsView.jsx`, `NotificationMarketingView.jsx`, `RestaurantDigitalAdsView.jsx`, `DigitalMarketingView.jsx`):**
  - Updated `Notification Control System` in `NotificationAdsSettingsView.jsx` with `Free Daily Sending Limit` (1/day), `Paid Daily Limit per Restaurant per Customer` (`Applies only to paid notification campaigns`), and the separation notice banner while keeping `Rate per Notification (৳)`, slot times, and restaurant overrides intact.
  - Updated `NotificationMarketingView.jsx` and `RestaurantDigitalAdsView.jsx` with live Free daily limit validation/warning and clear `Other restaurant followers · own followers excluded` descriptions.
  - Fixed `Ads Request` `SESSIONS / PERIOD` date display for Free Native (`07 Dec 2026` instead of week range) and styled Sending Slots calendar with Red (`Time Passed`), Success Green (`Booked`), and Navy-Blue (`Booked (Past)`).

### Update: Smart Native Notification Queue System (Dec 07, 2026)
- **1. Per-Customer FIFO Delivery Queue (`notificationMarketingService.js`, `supabase_digital_marketing_migration.sql`):**
  - Added `nativeDeliveryIntervalMinutes` (`30` min default) to `createDefaultNotificationSettings` and `updateNotificationSettings`, plus `customerLastNativeSentAt` and `nativeDeliveryQueue` to `notification_marketing_store_v1` (with 48h compaction preserving all active `'Queued'` records).
  - Updated `dispatchNotificationCampaign` for Free Native campaigns (excluding `isUnlimitedDirectSend`) to compute `earliestAllowedMs` per customer from `customerLastNativeSentAt[cid]` and pending `'Queued'` items, dispatching immediately if eligible or queueing FIFO at `+nativeDeliveryIntervalMinutes` increments otherwise.
  - Added `processDueNativeNotificationQueue` and `scheduleNextNativeQueueTimer` (wired into `processDueScheduledNotificationCampaigns`, campaign cancellation cleanup, and `applyCampaignSettlementInStore`), plus additive `native_notification_queue` and `notification_settings.native_delivery_interval_minutes` SQL definitions in `supabase_digital_marketing_migration.sql`.
- **2. Settings & Queue Timeline UI (`NotificationAdsSettingsView.jsx`, `NotificationMarketingView.jsx`):**
  - Added **Customer Notification Interval (Minutes)** (`30` default) under `Native Followers Marketing` in `NotificationAdsSettingsView.jsx`.
  - Added the **Native Notification Delivery Queue** timeline panel in `NotificationMarketingView.jsx` (`Manage Campaigns` tab) displaying Sent/Queued waves with `Asia/Dhaka` times, `{interval} min interval` connectors, queued badge count, and a `Check Due Queue` action.

### Update: Restaurant Digital Ads Mobile App Layout (Dec 08, 2026)
- **Mobile App UI (`3d-menu/src/admin/components/RestaurantDigitalAdsView.jsx`):**
  - Added an app-style mobile layout (`md:hidden`, `< 768px`) matching the `PhoneMenu · Digital Ads` HTML template while preserving the existing desktop layout (`md:block`) untouched and sharing all live Supabase data, Dark/Light mode, and modals.
  - Added fixed 4-tab bottom navigation (`Overview`, `Campaigns`, `Results`, `Requests`) with safe-area padding, pending request count badge, 2-column KPI grid with sparklines, horizontal Ad Channels rows, 4-column metric strip campaign cards with `View all N campaigns` expansion, Performance Snapshot period filters + request cards, and responsive modal containers (`max-h-[92dvh]`).

### Update: Platform Fee Settlement Mobile App Layout (Dec 08, 2026)
- **Mobile App UI (`3d-menu/src/admin/components/RestaurantSettlementView.jsx`):**
  - Added a mobile-app layout (`md:hidden`, `< 768px`) matching the `Digital Ads` mobile design system and the 3-tab bottom navigation (`Overview`, `Settlements`, `Payments`), while preserving the desktop layout (`md:block`) untouched.
  - Added fixed 3-tab bottom navigation (`Overview` with Home icon, `Settlements` with Wallet icon + payable count badge, `Payments` with Clock icon + pending verification badge), 2-column KPI grid, contextual verification/pending/overdue banners with quick `Settle Due` / `View submission` CTAs, search + pill filters, 4-column financial strip Settlement cards, Payment History cards, and mobile-polished details modals (`max-h-[92dvh]`).

### Update: Portion-Wise Add-Ons System (Dec 09, 2026)
- **1. Menu Builder Step 3 (`3d-menu/src/admin/AddFoodWizard.jsx`):**
  - Added **Choose Portions** dropdown right below the `Enable extra choices` toggle whenever Multiple Sizes are enabled, including **`None (Apply to all portions)`** and each defined portion size.
  - Selecting a specific portion lets the restaurant configure an independent **Group Name**, **Customers can choose** (`One option` / `Multiple options`), **Maximum selections**, and **Extra items** stored in `customizable.portions[idx].addonsConfig` (with `customizable.portionWiseAddons = true`); selecting `None` uses the shared `customizable.addons` across all portions.
  - Updated Step 4 Customer Preview and Review Summary to preview and list portion-specific add-ons dynamically when switching portions.
- **2. Customer Customization Modal (`3d-menu/src/App.jsx`):**
  - Added `activeAddonConfig` resolver that dynamically switches displayed Add-Ons (plus group heading, `single` vs `multiple`, and `maxSelections` limits) based on the active selected portion size (`Half`, `Full`, etc.), automatically clears stale add-ons from another portion when switching sizes, and restores cart edits cleanly.

### Update: Portion-Wise Extra Items in Your Order List Modal (Dec 09, 2026)
- **Per-Portion Add-Ons Tracking & Order List UI (`3d-menu/src/App.jsx`):**
  - Added `selectedAddonsByPortion` state + `getPortionAddonsForIdx` and `applyAddonUpdater` helpers so selecting multiple portion sizes (e.g., `Full` + `KACCHI PLATAR 1:5`) preserves each portion's selected or auto-included (`selectionType === 'included'`) extra items and calculates `addonsTotal` accurately across all selected portions.
  - Updated `handleAddToListFromDetail`, `handleCloseDetailSheetWithoutAdd`, and `handleOpenDetailSheet` to attach and restore `addonGroupName`, `addonSelectionType`, and `addons` per portion object in `item.portions` while preserving flattened `item.addons` and `item.portionWiseAddons` for order submission compatibility.
  - Updated the `YOUR ORDER LIST` modal timeline so each portion under `PORTION` renders its own Group Name and Extra items directly underneath that portion row (with `Included` / `অন্তর্ভুক্ত` label for free included extras), while keeping the single global `EXTRA ADD-ONS` section for non-portion-wise (`None` mode) items.
- **Preserve Per-Portion Extra Items Across `None` Mode Saves (`AddFoodWizard.jsx`, `App.jsx`):**
  - Updated `AddFoodWizard.jsx` save logic so each portion's `addonsConfig` (`extraOptions`) is always preserved even when saving under `None (Apply to all portions)` or with extras toggled off, rather than wiping per-portion extras.
  - Updated both `AddFoodWizard.jsx` and `App.jsx` (`activeAddonConfig`) to respect explicit `customizable.portionWiseAddons !== undefined` booleans so `None` mode displays global extras on the frontend while keeping all individual portion extra items intact in storage until explicitly deleted.

### Update: Physical Mobile Device Color, Badge, GPU Glitch & Readability Fixes (Dec 09, 2026)
- **Tailwind v4 Class-Based Dark Mode Fix (`3d-menu/src/index.css`):**
  - Added `@custom-variant dark (&:where(.dark, .dark *));` right after `@import "tailwindcss";` so `dark:*` utility classes only activate when `RestaurantPanel`/`TableQRManagement` toggles the `.dark` class on `<html>`, eliminating OS-level Dark Mode color/badge leakage on physical mobile devices when viewing the panel in Light Mode (`Overdue`, `In Progress`, `Settled`, `Payment Submitted`, `Pending Verification`, KPI values, `BANGLA QR`, `More Offers Ad`, `Ready to Submit`, `Offer`, and step badges).
- **Platform Fee Settlement & bKash QR Mobile Fixes (`RestaurantSettlementView.jsx`, `RestaurantDueSettlementModal.jsx`):**
  - Bumped mobile typography 1 step across Overview KPI cards (`12.5px` headers, `21px` figures, `11.5px` subtitles), Settlement History & Payment History headers, search inputs, filter pills, 4-column metric strips, bottom nav labels, and the Payment Details modal (`13.5px–14.5px`).
  - Made `BANGLA QR` text crisp and high-contrast (`text-xs`, explicit `text-slate-800` / `text-slate-200`).
  - Scoped modal overlay `backdrop-blur` to `md:` to prevent Android mobile GPU rendering glitches.
- **Digital Ads Request New Ad & Summary Modal Fixes (`RestaurantDigitalAdsView.jsx`):**
  - Replaced semi-transparent dark card surfaces (`bg-slate-900/40`, `bg-orange-950/25`, `opacity-80`) and mobile `backdrop-blur` with opaque dark surfaces and GPU-isolated scroll container (`isolate [transform:translateZ(0)]`) to eliminate dark-mode Android Chrome rendering corruption under `More Offers Ad`.
  - Removed the right-side instruction text from `Select Promotion Item` and locked the title to one line (`whitespace-nowrap`) at its original size, while bumping font sizes by 1 step across Step 1, Step 2 cards (`Offer` badge & dish info), Step 3, `Request Summary`, and `How it works`.


### Update: Customer Payment System, Multi-Order Session Tracking & UI/UX Updates (Dec 11–13, 2026)
- **Self-Hosted Supabase & Notification Marketing Fixes:**
  - Updated `mcp_config.json` to connect `phonemenu-selfhosted` MCP (`http://localhost:8080/api/mcp`) and verified self-hosted Supabase read/write access on `https://supabase.phonemenu.online/`.
- **Table Pagination Across Marketing & Ads Tables:**
  - Added 10-rows/page pagination (`10 rows` default) to Super Admin `Recent Campaigns`, `More Offers Marketing` (`Manage More Offers Campaigns`), `Notification Marketing` (`Notification Campaigns`), and Restaurant Panel `Digital Ads` (`Your Ad Campaigns` & `Recent Ad Requests`).
- **Live Order Status, Ongoing Order Updates & Multi-Order Session Accounting:**
  - Fixed `Your Order List` modal (`3d-menu/src/App.jsx`) live `Order Status` updates via Supabase Realtime + visibility/focus refresh without requiring a page reload.
  - Prevented empty ghost order rows/cards on QR scan until customer taps `Confirm Your Order`.
  - Enabled multiple confirmed orders inside a single DGM session (`Fine Dine` & `Non-Fine Dine`) with **1× ৳5 platform fee per session** (subsequent orders in the same session display `Counted` in `Order Transactions` alongside the new `Session` ID column `#S-XXXX`), and fixed `Revenue Overview` (`0 || 5` fee fallback bug).
  - Added `Update Your Order` flow in `App.jsx` so customers can add items to an ongoing non-completed/non-cancelled order without changing the restaurant's current kitchen status.
- **Restaurant Portal Login & Dashboard Mobile App Layout:**
  - Redesigned `RestaurantLogin.jsx` matching the stage layout and bundled `restaurant_login_stage.webp` asset.
  - Added mobile app-style 3-tab bottom navigation (`Overview`, `Menu & QR`, `Live Orders`) to `RestaurantDashboardView.jsx`.
- **PhoneMenu — Customer Payment System (Dec 12–13, 2026):**
  - **Shared Service (`3d-menu/src/data/customerPaymentService.js`):** Country-independent, zero-demo-data service handling settings, dynamic Online QR providers, checkout intents (`idempotency_key`), customer payments, atomic staff verification/rejection/cash-collection, manual staff entries (Order-linked & Walk-in), `Today` & `All-Time` collection analytics (counting strictly `collected` + `verified`), and formula-injection-safe CSV export.
  - **Restaurant Settings (`3d-menu/src/admin/components/RestaurantPaymentSetupSection.jsx`, `RestaurantPanel.jsx`):** Added `Setup Phone Menu Payment Receiving Method` right below `Access Credentials & Owner Contact` and above `Save Restaurant Settings` (gated by `hasPaymentsAccess`), with master Digital Payment toggle, Cash & Online QR cards, dynamic provider CRUD (`Provider Logo Image (PNG)` with `256×256` / `512×512` Important Note + `Merchant QR Code Image` with `600×600`–`1000×1000` Important Note), immediate auto-persistence to Supabase, and bottom `Save Restaurant Settings` loading/success banner.
  - **Customer Checkout (`3d-menu/src/components/CustomerPaymentModal.jsx`, `App.jsx`):** Dark Glassmorphism Payment Method modal triggered from `Confirm Your Order` when enabled; supports Cash (`awaiting_collection`), dynamic Online QR providers with custom PNG logos, QR zoom, copy merchant number, required customer payment number, optional Trx ID & HD payment screenshot (`<= 2 MB` uncompressed), plus rejected-payment resubmission linked to the same order.
  - **Order Management (`3d-menu/src/admin/components/RestaurantOrderManagementView.jsx`, `CustomerPaymentReviewModal.jsx`):** Added warm-tinted Payment Information Strip on order cards (`Verify Payment` / `Mark as Collected` / `Payment Details`), Verify Payment modal with high-resolution zoomable screenshot Lightbox, reject reason presets, and atomic verification independent of kitchen `order_status`.
  - **Payments Dashboard (`3d-menu/src/admin/components/RestaurantPaymentsView.jsx`):** Replaced basic Payments tab inside `RestaurantPanel.jsx` (preserving the existing left sidebar navigation menu 100% untouched) with `Customer Payments & Transactions` featuring `Collected Today` & `All-Time Collected` split cards, Date Range + `Day`/`Week`/`Month`/`Year` Group By filter modal, Method/Status/Search filters, `Pending (N)` quick filter, `+ Record Payment` (Order-linked & Walk-in), desktop table + mobile cards, and pagination (`10/25/50/100`).

### Update: Incremental Order Update Payments & Live Checkout Verification (Dec 14, 2026)
- **Incremental `Update Your Order` Payment Flow (`App.jsx`, `CustomerPaymentModal.jsx`, `customerPaymentService.js`, `RestaurantOrderManagementView.jsx`):**
  - Added `modalMode` (`'checkout' | 'addon_update' | 'resubmit'`) to `CustomerPaymentModal.jsx` so adding 1 or more items to an ongoing (`pending`/`preparing`) order opens **Additional Payment** showing **only the additional payable balance** (`selectedListGrandTotal - ongoingPaidOrPendingTotal`) with both **Cash Payment** and **Online Payment** choices.
  - Added `getAllForOrder(order)` in `buildOrderPaymentLookup` (`customerPaymentService.js`) and updated `RestaurantOrderManagementView.jsx` + `App.jsx` (`directOrderPayments`) to render all chronological payments (`Payment #1`, `Payment #2`, etc.) on both Order Cards and the customer's `Your Order List` modal without altering kitchen `order_status`.
- **Live Payment Setup Verification (`App.jsx`):**
  - Refreshes `fetchRestaurantPaymentSetup(currentRestoId)` whenever `Your Order List` opens (`isSelectedListOpen`) AND live-verifies `isPaymentSetupActiveForCheckout(freshSetup)` inside `handleConfirmDirectMenuOrder` & `handleUpdateDirectMenuOrder` before falling back to direct order placement, preventing stale cache/race conditions from bypassing `CustomerPaymentModal`.

### Update: Structured Order Card Food Item Redesign, Upload 405/522 Fix & Scrollbar Polish (Dec 14, 2026)
- **Structured Item Breakdown & Redesigned Order Card (`App.jsx`, `RestaurantOrderManagementView.jsx`):**
  - Updated `buildDirectOrderItemsPayload` in `App.jsx` to store structured `portionsList` (`[{ name, quantity, unitPrice, totalPrice }]`) and `addonsList` (`[{ name, quantity, unitPrice, totalPrice }]`) alongside existing `portion`/`addons` strings for backwards compatibility.
  - Added `getNormalizedItemBreakdown` & `renderFoodItemSubCard` in `RestaurantOrderManagementView.jsx` so every Food Item on Order Cards and the Order Details Modal renders inside its own bordered sub-card featuring: food thumbnail, Dish Title with inline orange `Qty N` badge, bold line total, and an orange dotted timeline separating **`SIZE / PORTION`** and **`EXTRA ADD-ONS`** with individual quantities (`×1`) and prices (`+৳XX.XX`)—while supporting graceful price fallback parsing from `foods` catalog for legacy orders and preserving existing Light/Dark themes, header/status pills, `Total Amount:`, Payment #1/#2 strips, and footer untouched.
- **Production Media Upload 405/522 Console Error Fix & Lightbox Original Viewer (`mediaStorageService.js`, `CustomerPaymentReviewModal.jsx`):**
  - Gated `fetch('/api/media/upload')` in `mediaStorageService.js` via `UPLOAD_API_URL` (`VITE_MEDIA_UPLOAD_URL` or `import.meta.env.DEV ? '/api/media/upload' : ''`) so static production deploys store optimized inline Data URLs cleanly with zero failing `405` / `522` HTTP POST console errors during Payment Screenshot, QR Code, or Provider Logo uploads.
  - Updated the `Original` button in `CustomerPaymentReviewModal.jsx` Lightbox to convert `data:` URLs into `Blob` URLs before opening in a new tab so browsers do not block top-level `data:` URI navigation.
- **Payment Modal Scrollbar Removal (`CustomerPaymentModal.jsx`):**
  - Applied the `.no-scrollbar` utility class to `CustomerPaymentModal.jsx`'s scrollable container (`max-h-[92dvh] overflow-y-auto no-scrollbar`) so the visible scrollbar bar is hidden while keeping mouse/wheel/touch scrolling fully functional.

### Update: Order Management Mobile & Tablet App Layout (Dec 14, 2026)
- **App-Style Mobile (<768px) & Tablet (768px–1279px) UI (`RestaurantOrderManagementView.jsx`, `RestaurantPanel.jsx`):**
  - Added `onRefreshOrders` live Supabase re-fetch + payment refresh callback from `RestaurantPanel.jsx` into `RestaurantOrderManagementView`.
  - Built a dedicated responsive App Layout (`xl:hidden`, keeping Desktop `xl:block` and sidebar/header navigation completely untouched):
    - Compact App Header with **`Order Management`** title and live **`RefreshCw`** button.
    - Full-width Search input (`Search order ID, table or item`) with clear button + **Filter & Sort** toggle button (`SlidersHorizontal`) expanding Payment Status (`All`, `Pending Verify`, `Awaiting Cash`, `Verified / Collected`, `No Payment Yet`) and Sort (`Newest`, `Oldest`, `Highest Amount`, `Lowest Amount`) controls.
    - **5 Order Status Tabs** rendered as a 5-tile count grid on Mobile (`grid-cols-5`) and pill badges on Tablet (`md:flex`).
    - **Single-Column (Mobile) / Two-Column (Tablet)** compact Order Cards featuring stacked Table/Time meta, Status Dropdown pill, divider-separated Food Items with thumbnail + inline `Qty N` badge + orange dotted `SIZE / PORTION` & `EXTRA ADD-ONS` timeline, Total Amount, compact single-strip Payment details (`Provider · Amount · Status · Action →`), `View Details` + `Fulfilled` footer, and centered square app pagination controls.

### Update: Equal Fixed-Height Scrollable Order Cards, Typography Scale-Up & Live Provider Logo Sync (Dec 14, 2026)
- **Fixed-Height Equal-Size Order Cards & Scrollable Food List (`RestaurantOrderManagementView.jsx`, `3d-menu/src/index.css`):**
  - Added `.order-items-scroll` (`5px` `#EA580C` scrollbar) in `index.css` and `ScrollableOrderItemsBox` (`h-[232px] overflow-y-auto`, **`Order items (N)` + `View all`**, and floating **`⌄ N more item(s)`** indicator with bottom gradient fade when overflowing) so cards with 1 or 20+ items maintain identical grid card height across Desktop, Tablet, and Mobile.
  - Replaced stacked multi-payment rows on cards with `renderCompactPaymentStrip` (`No payment details` placeholder when empty, single-row warm strip for 1 payment, and compact **`N payments`** + stacked provider logo chips + **`Payment Details >`** summary strip opening `selectedOrderPayments` modal for 2+ payments).
  - Bumped typography, badge, price, icon, status tab, search bar, and pagination sizes across `RestaurantOrderManagementView.jsx` & `PaymentStatusPill` (`CustomerPaymentReviewModal.jsx`), and added Desktop Refresh + Filter & Sort parity.
- **Dynamic Provider Logo Sync Across Settings, Order Management, Payments & Review Modal (`customerPaymentService.js`, `RestaurantPanel.jsx`, `RestaurantOrderManagementView.jsx`, `RestaurantPaymentsView.jsx`, `CustomerPaymentReviewModal.jsx`):**
  - Added `resolveLiveProviderLogo(payment, configuredProviders)` matching live `configuredProviders` (`provider_id` or case-insensitive `provider_name_snapshot`) before falling back to `provider_logo_snapshot`, plus best-effort `customer_payments.provider_logo_snapshot` sync inside `saveRestaurantPaymentSetup`.

### Update: Individual Item Total, Status Card Borders & Modal Typography Scale-Up (Dec 15, 2026)
- **Individual `Item Total` Bar & Status-Indicated Card Borders (`RestaurantOrderManagementView.jsx`, `3d-menu/src/index.css`):**
  - Added an explicit **`Item Total`** summary bar at the bottom of every food item sub-card (`renderFoodItemSubCard`) shown on both Order Cards and the `Order Details` modal's `Ordered Dishes` section, and expanded `ScrollableOrderItemsBox` height (`h-[260px]`) for comfortable single-item display.
  - Added status-based Order Card borders (`getOrderCardBorderClasses`): `Completed` -> static solid green border (`border-emerald-500/85`), `Cancelled` -> static solid red border (`border-rose-500/85`), `Preparing` -> blinking blue border (`.order-border-blink-preparing`, `#1D63D0`), and `Pending` -> blinking amber border (`.order-border-blink-pending`, `#E57B00`).
- **Order Details & Payment Details Modal Typography Scale-Up (`RestaurantOrderManagementView.jsx`, `CustomerPaymentReviewModal.jsx`):**
  - Scaled up red-marked text labels, numbers, status pills, copy/view buttons, and icons (+1 step) across both the `Order Details` modal and the `Payment Details` modal while preserving all color tokens and workflows.

### Update: Compact Mobile & Tablet Order Cards + High-Contrast Typography (Dec 15, 2026)
- **Compact Mobile (<768px) & Tablet (768px–1279px) Order Cards (`RestaurantOrderManagementView.jsx`):**
  - Added `renderCompactMobileOrderCard(ord)` for the `xl:hidden` responsive grid (`1-col` Mobile, `2-col` Tablet), keeping the Desktop (`hidden xl:block`) scrollable full card untouched.
  - Each compact Mobile/Tablet card renders 4 concise rows while preserving status-indicated borders (`getOrderCardBorderClasses`):
    1. Header: `Order ID` + `Table` + `Time` + colored Status `<select>` pill.
    2. Food Summary: overlapping mini food thumbnails + `{N} items · {First Item} +{N-1}` + orange `View All ↗` opening `Order Details`.
    3. Payment & Total: live provider logo chips + provider names + compact payment status pill (`Verified`/`Collected`/`Pending`/`Awaiting`/`Rejected`) + right-aligned bold orange Total Amount.
    4. Action Footer: `View Details`, contextual `Verify`/`Collect`/`Payment Details`, and `✓ Fulfilled` / `Cancelled` / `Update status`.
- **High-Contrast Pure White / Black Text & Mobile Toolbar Scaling (`RestaurantOrderManagementView.jsx`):**
  - Bumped Mobile & Tablet search input (`text-[15px] md:text-base`, `w-[18px]` icon), 5-tile mobile status grid (`text-base` count, `text-xs` label), and tablet horizontal pills (`text-[15px]`), applying pure white (`text-white`) in Dark Mode and pure black (`text-black`) in Light Mode across Search, Status Tabs, `Order Details` modal metadata/totals, `Workflow Status` chevron icon, `SIZE / PORTION`, `EXTRA ADD-ONS`, `×qty`, and `Item Total`.

### Update: Platform Fee Due Settlement Modal Mobile Fixes & Optional Screenshot (Dec 15, 2026)
- **Preserved Form Inputs During Mobile Gallery Switch (`RestaurantDueSettlementModal.jsx`):**
  - Guarded the initialization `useEffect` with `wasOpenRef` so switching to mobile photo gallery / tab-focus re-renders updating `unpaidCycles` no longer clears entered `Payment mobile number` or `Transaction ID`.
- **Native Gallery Picker, Optional Screenshot & 1.5x Input Box Height (`RestaurantDueSettlementModal.jsx`, `revenueSettlementService.js`):**
  - Updated `<input type="file">` to `accept="image/*"` (removing `application/pdf` so mobile browsers launch the Photo Gallery / Photo Picker directly) and reset `e.target.value = ''` after selection.
  - Removed the mandatory screenshot validation check in `submitRestaurantPaymentProof` (`revenueSettlementService.js`) and marked **`Payment screenshot (optional)`** in the modal UI.
  - Scaled `Submit payment details` input boxes (`h-[56px]`, `text-[15px]`, proportional `w-5 h-5` icons, larger `w-8 h-8` `UploadCloud` icon, and `rows={3}` note box).

### Update: 24/7 Ad Delivery Bot System & Super Admin Control Center (Dec 16, 2026)
- **Self-Hosted Supabase Migration (`create_ad_delivery_bot_system`):**
  - Enabled `pg_cron` extension and scheduled 24/7 recurring background job `'phonemenu_ad_delivery_bot_10m'` (`*/10 * * * *`) executing `public.run_ad_delivery_bot_tick(false, 'pg_cron')`.
  - Created `public.ad_bot_settings` (`global_enabled`, `min_view_rate` 10%, `max_view_rate` 18%, `min_ctr` 5%, `max_ctr` 10%, `pacing_mode`, `fill_percent_min`/`max` 100%, `restaurant_overrides`, `campaign_overrides`) and `public.ad_bot_logs` audit trail table with RLS policies.
  - Built advisory-locked PL/pgSQL RPC `run_ad_delivery_bot_tick(p_force, p_trigger_source)` supporting `Peak Dining Hours + End-of-Day Catch-Up` (`Asia/Dhaka`) and `Even 24h Spread`, subtracting genuine customer/follower impressions, offer views, and clicks first before filling remaining daily/campaign gap within hard caps (`dailyImpressionLimit` and `maxTotalImpressions`) and distributing proportionally across `offerStats`.
- **Service & Super Admin Control Center (`adBotService.js`, `digitalMarketingService.js`, `AdDeliveryBotView.jsx`, `SuperAdminPanel.jsx`):**
  - Added `adBotService.js` (`fetchAdBotSettings`, `saveAdBotSettings`, `triggerAdBotTick`, `fetchAdBotLogs`, `resolveEffectiveBotStatusForCampaign`) and exposed Genuine vs Bot breakdown fields in `enrichCampaigns` (`digitalMarketingService.js`) while keeping combined totals synced into Restaurant Panel `Your Ad Campaigns` & `Ad Performance` modals.
  - Added Super Admin **`Digital Marketing -> Ad Delivery Bot`** submenu (`AdDeliveryBotView.jsx`) featuring Global ON/OFF toggle, `Run Bot Tick Now`, configurable View % (`10–18%` default), CTR % (`5–10%` default), Fill %, Pacing Mode, Campaign Genuine-vs-Bot Audit & Override table, Restaurant-Wise Override controls, and paginated `ad_bot_logs` viewer.
- **Bot Counter Preservation & Source Placement Attribution (`digitalMarketingService.js`, migration `upgrade_ad_delivery_bot_source_stats`):**
  - Preserved existing `...bucket` fields (`botImpressions`, `botViews`, `botClicks`) inside `recordAdImpression` so genuine customer impressions no longer wipe prior bot counts to zero.
  - Upgraded `run_ad_delivery_bot_tick` to also attribute each bot delivery batch randomly across other active same-currency platform restaurants inside `sourceStats`, populating Restaurant Panel `Ad Performance -> Where your ad appeared` automatically, and reconciled wiped bot counts from `ad_bot_logs`.

### Update: More Offers Social Engagement, 7-Card KPI Sliders & Bot V2 Rates (Dec 17, 2026)
- **Customer `More Offers` Social Action Bar (`App.jsx`, `index.css`):**
  - Added Love React button (`Heart` icon + 2.5s `animate-heart-bounce` animation + live `toBengaliDigits` / English Likes count + persistent liked highlight in `dgm_liked_offers_v1`), Share button (`Share2` + live count + rich `navigator.share({ files, title, text, url })` with food image preview + clipboard invite fallback), and right-side `+ Follow` / `+ ফলো করুন` button inside each restaurant card in `More Offers`.
  - Following inside `More Offers` triggers `recordRestaurantFollow` (requesting push notification permission & syncing `restaurant_followers`), replaces the Follow button with a golden verified checkmark (`✓`) next to the restaurant name, and records genuine campaign follow attribution via `recordAdFollow`.
  - Share links target the restaurant's Primary QR URL (`?openSlide=<offerId>&share_cid=<campaignId>&src=<restoId>&src_name=<name>`, no `?table=` param = zero scans), and opening a shared link automatically opens the Offer Details modal and records +1 Offer View & +1 Click once per session in `runUrlRedirect`.
- **7-Card Horizontal KPI Sliders & Breakdown Tables (`RestaurantDigitalAdsView.jsx`, `DigitalMarketingView.jsx`, `digitalMarketingService.js`, `digitalAdsRequestService.js`):**
  - Upgraded both Restaurant Panel (`Ad Performance`) and Super Admin (`Campaign Performance`) modals with smooth left/right arrow KPI sliders revealing **`Total Likes`**, **`Total Shares`**, and **`New Followers`** alongside Impressions, Clicks, Offer Views, and CTR.
  - Added `Likes` & `Shares` time-series bars/columns to `Performance Over Time` & `Where your ad appeared` (Restaurant Panel), plus `likes`, `shares`, `follows` breakdowns to `Offer-wise Performance` & `Source Restaurant Menus` (Super Admin).
- **Ad Delivery Bot V2 Social Rates (`upgrade_ad_bot_social_engagement`, `adBotService.js`, `AdDeliveryBotView.jsx`):**
  - Extended `ad_bot_settings`, `ad_bot_logs`, and `run_ad_delivery_bot_tick` with configurable **Like Rate (`4% – 9%`)**, **Share Rate (`1.5% – 4%`)**, and **Follow Rate (`1% – 3%`)**, subtracting genuine counts first and isolating bot follows inside campaign analytics without inserting synthetic `restaurant_followers` rows.
  - Added Super Admin Min/Max controls for Like %, Share %, Follow %, Genuine-vs-Bot social audit columns, and `+likes · +shares · +follows` tick logs/toasts in `AdDeliveryBotView.jsx`.

### Update: More Offers Social Bar Icon/Button Polish & Ad Bot Rate Input Reset/Fix (Dec 17, 2026)
- **`More Offers` UI & Real-Device Visibility (`App.jsx`):**
  - Replaced `Share2` with curved forward-share arrow SVG (`w-[22px] h-[22px] sm:w-6 sm:h-6`) and scaled Love React (`Heart`) and count numerals (`text-[16px] sm:text-[17px] font-extrabold`) for crisp mobile visibility.
  - Updated both **`View Menu →`** and **`+ Follow`** / **`+ ফলো করুন`** pills (`h-9`, `border-[1.8px] border-[#FFB800]`, centered `+` icon & label without extra left spacing) to match exact target proportions.
- **Ad Delivery Bot Form Persistence & Reset (`AdDeliveryBotView.jsx`):**
  - Decoupled `loadAll` from the changing `restaurants` prop via `restaurantsRef` and tracked `hasInitializedFormRef` + `isFormDirtyRef` so background polling never overwrites unsaved Min/Max rate edits (`Like %`, `Share %`, `Follow %`, `View %`, `CTR %`). Changed rate inputs to `step="any"` and added a **`Reset Defaults`** (`RotateCcw`) button beside **`Save Bot Settings`** that loads default rates into the form requiring manual save.

### Update: 2-Second Live Ad Bot Health Monitor Bar (Dec 17, 2026)
- **Live PostgreSQL Health RPC (`add_ad_bot_live_health_rpc` -> `fix_ad_bot_live_health_status`):**
  - Created `public.get_ad_bot_live_health()` inspecting `cron.job`, the latest 6 executions in `cron.job_run_details`, `ad_bot_settings`, `ad_bot_logs`, exact epoch `nextCronInSeconds`, and active `Running`/`Active` More Offers campaigns' current pacing curve status (`pacingSummary`).
- **2-Second Real-Time Telemetry Bar (`adBotService.js`, `AdDeliveryBotView.jsx`):**
  - Added `fetchAdBotLiveHealth(3500)` probing live Self-Hosted Supabase & VPS latency every 2 seconds (pauses cleanly when tab is hidden) with zero simulated wave animation.
  - Added a dedicated full-width **Live Health Monitor Bar** right below the `Ad Delivery Bot Control Center` header showing live `BOT ALIVE & RUNNING (24/7)` / `CRON DELAYED` / `CONNECTION LOST / BOT STOPPED` verdict, VPS DB latency (`ms`), `pg_cron` schedule status, last 6 run indicator dots, live countdown timer to next 10m cron tick, 24-point real-time ECG heartbeat waveform, exact outage alerts for any 2-second interruption, and live hourly pacing status explanation.

### Fix: Minified React Error #310 in `AdDeliveryBotView.jsx` (Dec 17, 2026)
- Removed accidental `useMemo` hooks (`healthVerdict`, `ecgSegments`, `okProbeCount`) that had been duplicated inside `filteredRestaurants.useMemo` and `.map()` callbacks during multi-match `return (` replacement, keeping hooks strictly at component top level.
- Added permanent engineering rule to `memory.md`: always keep React hooks at top level and verify production build (`npm run build`) before finalizing.

### Update: Bot Follows Merged into `Live Food Menu Catalog` Follower Cards (Dec 17, 2026)
- Added `getRestaurantBotFollowerCounts(restaurantId, forceRefresh)` in `digitalMarketingService.js` to sum `botFollows` from `dailyStats` across each restaurant's More Offers campaigns (all-time & today in `Asia/Dhaka` timezone).
- Updated `RestaurantPanel.jsx` `followersData` loader and Supabase Realtime listener (`restaurant_followers` + `platform_settings:id=eq.digital_marketing_store_v1`) to combine genuine `restaurant_followers` + `botFollows` inside **`Total Followers`** and **`Today Followers`** on `Live Food Menu Catalog` without adding synthetic push rows or double-counting genuine More Offers follows.

### Update: Custom PNG Social Icons in `More Offers` Cards (Dec 17, 2026)
- Added user-supplied high-contrast PNG assets (`more_offers_love.png`, `more_offers_love_active.png`, `more_offers_share.png`) under `3d-menu/src/assets/icons/` and wired them directly into `App.jsx`'s `More Offers` Social Engagement Bar (`w-[26px]`–`30px` icons, `18px`/`19px` bold tabular counts, balanced `h-10 border-2 border-[#FFB800]` `+ Follow` / `+ ফলো করুন` pill).

### Update: Incoming Order Female Voice Notification System & Super Admin System Configuration (Dec 17, 2026)
- **Voice Notification Engine (`voiceOrderAlertService.js`):**
  - Created `voiceOrderAlertService.js` persisting configuration inside `platform_settings` (`id = 'voice_order_alert_config_v1'`) with 15s TTL cache, `localStorage` fallback, and multi-language female voice presets (`en-US` default `"Sir, 1 new incoming order arrived"` / plural, plus `bn-BD`, `hi-IN`, `ar-SA`, `ur-PK`, `ms-MY`, `es-ES`, `fr-FR`).
  - Added pleasant 2-tone Web Audio API chime (`playSoftOrderChime`), smart female TTS voice selector (`pickBestFemaleVoice`), custom MP3/WAV studio clip fallback (`customAudioDataUrl`), non-overlapping loop support, and `unlockBrowserAudio()`.
- **Super Admin `System Configuration` Control Center (`SystemConfigurationView.jsx`, `SuperAdminPanel.jsx`):**
  - Wired **`Platform Settings -> System Configuration`** to `SystemConfigurationView.jsx` featuring Global ON/OFF toggle, repeat interval control (`5s` default), volume slider, chime toggle, editable English templates, live **Test Female Voice** button, and a paginated restaurant-wise table (`Follow Global`/`Force ON`/`Force OFF`, native country language override, custom announcement text, optional MP3/WAV upload, and per-restaurant voice test).
- **Restaurant Panel Live 5-Second Voice Loop & Floating Alert Bar (`RestaurantPanel.jsx`):**
  - Monitors non-empty `pending`/`confirmed` orders in real time (`pendingVoiceOrdersCount`) across every panel tab, playing the female voice alert every 5 seconds continuously until all `Pending` orders are moved to `Preparing` (or `Completed`/`Cancelled`).
  - Syncs live via Supabase Realtime (`platform_settings:id=eq.voice_order_alert_config_v1`), unlocks browser audio automatically on first interaction, and displays a floating **Pending Orders Voice Alert Bar** with `Enable Sound` (if locked), `Mute 1m`/`Resume Voice`, and `Open Orders ->`.

### Update: Draggable & Minimizable Floating Voice Alert Bar + Clean Centered `Follow` Button (Dec 17, 2026)
- **Draggable & Minimizable Voice Alert Bar (`RestaurantPanel.jsx`):**
  - Elevated default mobile anchor (`bottom-24 right-3 sm:bottom-5 sm:right-5`) so it never overlaps or hides the mobile Dashboard bottom navigation bar.
  - Added full viewport-clamped mouse & touch dragging (`onPointerDown` + global `pointermove`/`pointerup`/`resize`) and a **Minimize** button (`ChevronDown`) collapsing the alert bar into a compact right-side floating pill (`Pending` count + pulsing speaker icon) that expands back on tap/click.
- **`More Offers` `Follow` Pill Polish (`App.jsx`):**
  - Removed the `+` icon from the `Follow` / `ফলো করুন` pill button so the label stays cleanly centered inside the golden pill.
- Refined `More Offers` Social Engagement Bar sizing in `App.jsx`: scaled Love/Share icons (`21px`–`24px`) and counters (`15px`/`16px`), tightened gap (`gap-4 sm:gap-5`) pulling Share closer left, and matched the centered `Follow` pill height (`h-9`, `border-[1.8px]`) to `View Menu →`.

### Update: Mobile & Tablet App Layout Upgrade for `Add New Food` Modal (`AddFoodWizard.jsx`, Dec 18, 2026)
- Upgraded Steps 1–3, Header, 4-Step Connected Stepper, and Sticky Safe-Area Footer of `AddFoodWizard.jsx` to match the responsive PhoneMenu Mobile & Tablet app template while preserving 100% of live Supabase logic, Light/Dark themes, and keeping Step 4 (`Review`) untouched:
  - **App Shell & Stepper:** Full-screen `100dvh` mobile app layout (`md:max-w-[990px] md:h-[min(94dvh,900px)] md:rounded-[18px]`), safe-area top/bottom padding, compact 4-column connected progress track, and `min-h-[43px]` inputs / `min-h-[46px]` footer CTA buttons (`text-[16px] md:text-[14px]`).
  - **Step 1 (`1. Food details`):** Photo card renders top-first on mobile (`grid-cols-[40%_1fr]`) and right column on Tablet/Desktop (`md:grid-cols-[1.55fr_1fr]`), with side-by-side `Category` & `Subcategory` pair and collapsible `Photo guidelines`.
  - **Step 2 (`2. Size & price`):** Compact currency bar, full-width segmented mode/discount controls, live formula + emerald Cash Card, Bulk Discount toolbar (`Apply to all` / `Reset`), and collapsible Size accordion cards (`openSizeIndex`).
  - **Step 3 (`3. Extra choices`):** Sleek ON/OFF toggle, two-column Tablet/Desktop layout (`Choose portions` + `Selection settings` on left, `Extra items` on right), and mobile/tablet `↑` / `↓` (`moveExtraOption`) reorder buttons alongside desktop drag-and-drop.

### Update: `Add New Food` Desktop Preservation, Mobile/Tablet Polish, Portion-Specific Add-ons Fix & Global Delete Confirmation Modal (Dec 18, 2026)
- **Desktop Web Preserved + Mobile/Tablet App Template Isolated (`AddFoodWizard.jsx`, `AddFoodWizardMobile.jsx`):**
  - Restored the original Desktop Web (`>= 1280px`) `AddFoodWizard.jsx` layout verbatim (`8a3a111`), and isolated the Mobile & Tablet (`< 1280px`) app UI inside `src/admin/components/AddFoodWizardMobile.jsx` (`MobileWizardHeaderAndStepper`, `AddFoodWizardMobile`, `MobileWizardFooter`).
- **Mobile & Tablet Refinements (`AddFoodWizardMobile.jsx`, `AddFoodWizard.jsx`):**
  - **Step 2 (`2. Size & price`):** Removed subtitle under heading, aligned `2. Size & price` horizontally with the right-side Currency dropdown (`BDT (৳)`), and enlarged Currency text/symbol to `16px`.
  - **Step 3 (`Choose portions`):** Removed the portion summary pills (`Half: 8 items`, `Full: 0 items`, etc.) below the dropdown and made **`Use shared list`** a full-width centered button matching the reference template.
  - **Footer Buttons:** Reduced button height (`h-[38px] min-h-[38px]`) with centered text/icons.
  - **Empty Input Fields:** Removed all placeholder example strings from empty `<input>` and `<textarea>` fields across Steps 1–3.
  - **Typography Spec:** Enforced exact Mobile/Tablet font sizes across Steps 1–4 (`16px` on all dropdowns & text inputs, `14px` on `Discount for all sizes` / `Apply to all` / `Size N` / `Add size` / `Enable extra choices` / `Choose portions`, `12px` on `Group name` label, `15px` on remaining Step 3 main titles, and Step 4 mobile sizes: `14px` Preview portions & add-ons, `16px` `Item summary`, `14px` summary card headings, `13px` portion names inside `Extra choices`, `12px` right-side subtext).
- **Frontend Customization Modal Fix (`App.jsx`):**
  - Fixed portion-wise extra add-ons so de-selecting all portions (`selectedPortions.length === 0`) immediately hides portion-specific add-ons and clears `selectedAddons`; tapping any portion displays only that portion's configured extra items.
- **Global Styled Delete Confirmation Modal (`ConfirmDeleteModal.jsx`, `AddFoodWizard.jsx`, `RestaurantPanel.jsx`, `TableQRManagement.jsx`):**
  - Created reusable `src/admin/components/ConfirmDeleteModal.jsx` matching the dark-card coral-red `Confirm` / `Cancel` popup style and wired it across `AddFoodWizard` (photo, size, extra item), `RestaurantPanel` (food item, category, sub-category, featured slider, support chat clear), and `TableQRManagement` (table QR delete).
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 6.47s).

### Fix: `AudioContext` Autoplay Warning, Portion-Wise Extra Items Persistence & `Extra price` Currency Symbol Size (Dec 19, 2026)
- **AudioContext Autoplay Warning (`voiceOrderAlertService.js`, `RestaurantPanel.jsx`):**
  - Added `canUseAudioContextNow(allowCreate)` guard using `navigator.userActivation` so `AudioContext` is never created or resumed before a genuine user gesture.
  - Updated `RestaurantPanel.jsx` unlock listener to run once (`pointerdown`/`click`/`touchstart`/`keydown` with `{ once: true }` manual removal after first gesture).
- **Portion-Wise Extra Items Persistence (`AddFoodWizard.jsx`):**
  - Fixed `handleFinalSave()` so `customizableData.portionWiseAddons` is saved as `true` whenever `hasExtraChoices && hasDifferentSizes` and ANY portion has valid extra items (even if the user leaves the dropdown on `All portions (Shared list)` before saving).
  - Updated `resetForm()` to detect existing per-portion `addonsConfig.addons` (`firstPortionAddonIdx >= 0 || Boolean(editingFood.customizable?.portionWiseAddons)`) so previously saved items reappear immediately on reload.
  - Changed the `useEffect` reset dependency from `[isOpen, editingFood]` to `[isOpen, editingFood?.id]` so parent object refreshes do not wipe in-progress edits.
- **`Extra price` Currency Symbol Size (`AddFoodWizardMobile.jsx`):**
  - Wrapped `{currency}` in `<span className="font-noto-bengali text-[15px] leading-none font-bold inline-block align-middle">{currency}</span>` so `৳` clearly matches the `Extra price` label height.

### Fix: Permanent Persistence for Food Save & Portion-Wise Extra Choices (`menuStore.js`, `App.jsx`, `RestaurantPanel.jsx`, `AddFoodWizard.jsx`, `AddFoodWizardMobile.jsx`, Dec 19, 2026)
- **Root Cause:** `syncFoodToSupabase()` was invoked fire-and-forget from `App.jsx`, so clicking `Update` / `Save changes` closed the modal immediately before Supabase `upsert` completed. Reloading the page right away aborted the request or failed silently (leaving `Double Smash Burger Combo` in `food_items` without its new `portions` / `addonsConfig`).
- **Fix:**
  - `menuStore.js`: Invalidated remote cache before and after `food_items` `upsert` and returned `{ ok, error }`.
  - `App.jsx` & `RestaurantPanel.jsx`: Made `handleAddFoodFromPanel` and `<AddFoodWizard onSave>` `async`, awaiting DB confirmation and keeping the modal open on error.
  - `AddFoodWizard.jsx` & `AddFoodWizardMobile.jsx`: Added `isSaving` / `saveError` states, disabled save buttons with spinner (`Saving...`) until Supabase confirms save, showed inline error banner on failure, and hardened `resetForm()` to hydrate both `addonsConfig.addons` and `addonsConfig.extraOptions` plus saved `defaultSizeIndex`.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`).

### Update: `FeaturedSliderWizard` Rebuilt with `PhoneMenu-Featured-Slider` Template Across PC, Tablet & Mobile (Dec 19, 2026)
- **Scoped Stylesheet (`featuredSliderEditor.css`):**
  - Ported the complete approved template `<style>` cascade under `.pm-fse-host` / `.pm-fse-editor` / `.pm-fse-dialog` / `.pm-fse-toast` (zero global CSS leakage), including exact responsive breakpoints (`<= 759px` tabbed full-height mobile app view, `760–980px` 2-column tablet view `1.12fr 1fr`, `>= 981px` `min(96%, 1128px)` × `min(96dvh, 930px)` desktop/landscape view), safe-area insets, `visualViewport` height tracking, and full Dark/Light theme support.
- **Rebuilt Editor (`FeaturedSliderWizard.jsx`):**
  - Removed all demo data (`Double Smash Burger Combo` defaults, fake `4.9 (142)` rating, fake included items) and `localStorage` fallback.
  - Wired strictly to live restaurant `foods` via modal Food Picker dialog, bilingual EN/বাংলা fields (English fallback in preview only), stable-keyed `includedRows` (up to 4) with pointer/touch drag & keyboard arrow reordering on `.grip` (`touch-action: none`), optional 16:9 background image upload via `compressImage` + `uploadMediaFile`, independent `EN`/`বাংলা` and `Menu slider`/`Food details` Live Preview (no order/analytics triggers), field-focusing validation, `Save draft` (`isActive: false`) vs `Update slider`/`Publish slider` (`isActive: true`), double-tap save lock, and dirty-state discard confirmation (`Cancel`, `×`, `Escape`).
- **Awaited Slider Save Pipeline (`menuStore.js`, `App.jsx`, `RestaurantPanel.jsx`):**
  - `syncSliderToSupabase()` invalidates remote cache before & after `upsert` and returns `{ ok, error }`.
  - `handleAddFeaturedSlider` and `<FeaturedSliderWizard onSave>` await DB confirmation, keep the modal open on error, and show draft/update/create success notices accurately.

### Fix: `FeaturedSliderWizard` CSS Specificity Alignment, `14px` Input/Description & Food Picker Popup (Dec 20, 2026)
- **Root Cause:** Base element resets inside `featuredSliderEditor.css` used `.pm-fse-host button` and `.pm-fse-host p` (specificity `(0,1,1)`), which overrode single-class component styles `.pm-fse-foodOption`, `.pm-fse-gold`, `.pm-fse-hint`, and `.pm-fse-add` (specificity `(0,1,0)`). In addition, `.pm-fse-foodName` switched to `display: flex` on `>= 760px`, distorting rows inside the Food Picker popup dialog.
- **Fixes Applied:**
  - `featuredSliderEditor.css`: Switched all base element resets to `:where(.pm-fse-host) <tag>` (zero wrapper specificity) so button padding, borders, backgrounds, flex alignment, and inline `(i)` hint layout match the approved HTML template across all breakpoints.
  - Added `.pm-fse-dialog .pm-fse-foodOption .pm-fse-foodName` (`display: grid; gap: 3px; flex: 1; text-align: left;`) and `48×48` thumbnail sizing so Food Picker rows stack Title + `Category · Price` cleanly on the left at all viewports.
  - Restored `.pm-fse-gold` padding/spacing (`padding: 7px 14px; gap: 7px; white-space: nowrap;`) and `.pm-fse-add` border/background (`#fff8f3`, `1px solid #ffbd97`, `padding-inline: 14px`).
  - Set `.pm-fse-item input` (`What's included` item inputs) to `font-size: 14px` (including `<= 395px`).
  - `App.jsx`: Updated frontend **Food Details & Customization** modal description to `text-[14px] leading-[1.6] mt-3.5 mb-1.5` with clean header padding (`pb-4` / `pb-1`).
- **Permanent Prevention Rule (Template CSS Scoping):** Whenever porting standalone HTML template CSS under a wrapper class (e.g., `.pm-fse-host`), **ALWAYS** wrap base element resets in `:where(.pm-fse-host) <tag>` so they NEVER override single-class component rules (`.btn`, `.gold`, `.hint`, `.add`, `.foodOption`), and always explicitly scope dialog children against desktop breakpoint overrides before running `npm run build`.

### Fix: Mobile Keyboard Translucent Gap & `Next` → `Publish Slider` Footer Flow (`FeaturedSliderWizard.jsx`, `featuredSliderEditor.css`, Dec 20, 2026)
- **Keyboard Gap Fix (Image 1):** Under `@media (max-width: 759px)`, pinned `.pm-fse-host` to `top: var(--vv-top, 0px); bottom: auto; height: var(--visible, 100dvh);` with opaque `background: var(--pale)` (disabling backdrop blur on mobile) and synced both `visualViewport` `resize` and `scroll` events so the background Restaurant Panel never peeks through above the keyboard.
- **Mobile `Next` → `Publish Slider` Flow (Image 2):** On mobile (`!isWide`), the primary footer button shows **`Next`** on `Offer` (`→ Includes`) and `Includes` (`→ Preview`), and switches to **`Publish Slider`** / **`Update Slider`** (capital `S`) only on the `Preview` tab (Tablet/Desktop `>= 760px` continues showing `Publish Slider` / `Update Slider` directly since all sections are visible).

### Update: International Dynamic Native Menu Language System (Dec 21, 2026)
- **Database Migration (`add_native_language_to_restaurant_settings`):** Added nullable `native_language text` column to `public.restaurant_settings`.
- **International Language Registry (`translations.js`):** Expanded `AVAILABLE_LANGUAGES` with 15 languages (`bn`, `ur`, `hi`, `ar`, `ms`, `id`, `tr`, `es`, `fr`, `de`, `zh`, `th`, `ne`, `ta`, `en`), each with `country`, `nativeName`, `subtitle`, `optionalLabel`, `flag`, and `dir` (`rtl` for `ur`/`ar`). Added `getQuickCategorySuggestions(langCode)`, `getCommonFoodTypeSuggestions(langCode)`, and UI translation dictionaries for `ur`, `ar`, and `hi`. Updated `translateSubcategoryName`, `translatePortionName`, and `translateAddonName` to always honor saved `*_native` / `*_bn` entries for any non-English language while keeping Bengali dictionary fallbacks strictly scoped to `lang === 'bn'`.
- **Restaurant Panel Settings & Dynamic Labels (`RestaurantPanel.jsx`, `menuStore.js`):**
  - Added **`Native Menu Language`** dropdown directly beside **`Active Currency Symbol`** in Settings, synced via `profileForm.nativeLanguage` → `restaurant_settings.native_language`.
  - Replaced hardcoded Bengali `Quick Suggestions` and `Common Food Types` chips with dynamic `getQuickCategorySuggestions(nativeLang.code)` and `getCommonFoodTypeSuggestions(nativeLang.code)`.
  - Passed live selected `nativeLanguage` into `<AddFoodWizard />` and `<FeaturedSliderWizard />`.
- **Featured Slider Wizard & Customer Menu (`FeaturedSliderWizard.jsx`, `LanguageSelectionModal.jsx`, `App.jsx`):**
  - Fixed `nativeLabel` in `FeaturedSliderWizard.jsx` (`nativeLang?.nativeName`), replaced hardcoded `(ঐচ্ছিক)` with `nativeLang?.optionalLabel`, applied dynamic `lang`/`dir` attributes, and localized preview strings via `t()` / `isNativeBn`.
  - Updated `LanguageSelectionModal.jsx` and `App.jsx` top-right Language Switcher Pill, Featured Slider native field checks (`customerLanguage !== 'en'`), and ensured `document.documentElement.dir = 'ltr'` so any restaurant-chosen language (e.g., `اُردُو`, `العربية`, `हिन्दी`, `বাংলা`) renders seamlessly on the customer digital menu without flipping layout.

### Fix: Keep Digital Menu Layout LTR + Complete International UI & Badge Translations (Dec 21, 2026)
- **Layout Preservation (`App.jsx`, `LanguageSelectionModal.jsx`):**
  - Removed `document.documentElement.dir = 'rtl'` for `ur`/`ar` and locked `document.documentElement.dir = 'ltr'` so switching to Urdu/Arabic never flips headers, badges, buttons, icons, or modal layouts horizontally.
  - Updated `LanguageSelectionModal.jsx` native language button so only the text `<span dir={nativeLang.dir || 'ltr'}>` carries text direction while the button layout remains consistent (radio circle on the right).
- **Complete Multi-Language UI & Badge Dictionaries (`translations.js`, `App.jsx`):**
  - Expanded `translations` dictionaries for `ur`, `ar`, `hi`, `ms`, `id`, `tr`, `es`, `fr`, `de`, `zh`, `th`, `ne`, `ta` with all UI keys (`follow_restaurant`, `follow_desc`, `limited_deal`, `empty_order_list_title`, `empty_order_list_desc`, `dishes_in_list`, `browse_menu`, `items_available`, `item_available`, `scroll_for_more`, `no_more_offers`, `loading_offers`, `sponsored_label`, `special_offers`, `view_menu`, `explore_offer`, `like_offer`, `like_short`, `share_offer`, `share_short`, `follow_short`, `included`, `portion_label`, `extra_addons_label`, `item_total`, etc.).
  - Updated `formatBadgeText()` to localize `XX% OFF`, `FLAT ... OFF`, `POPULAR`, `BEST SELLER`, `CHEF SPECIAL`, `DHAMAKA OFFER`, `WEEKEND SPECIAL`, `NEW`, and `LIMITED DEAL` across all 15 supported languages.
  - Updated `translateCategoryName()` to honor saved `customTranslations` / `dgm_restaurant_category_i18n` for all non-English languages plus standard category translations for `ur`, `hi`, `ar`.
  - Replaced remaining hardcoded `customerLanguage === 'bn'` UI fallbacks in `App.jsx` (Discount badge `Limited Deal`, Empty Order List modal, `PORTION` / `Included` / `Item total`, More Offers `Like`/`Share`/`Follow` buttons, Featured & More Offers `title_native`/`badge_native` checks) with `t(..., customerLanguage)` and `customerLanguage !== 'en'`.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 2.77s).

### Update: Localize Customer Payment Modal, Post-Payment Status Strips & Remaining Customer Modals (Dec 21, 2026)
- **Expanded `translations.js` (All 15 Languages):** Added ~70 new keys covering `CustomerPaymentModal` Step 1 (`select`), Step 2 (`online_form`), Step 3 (`success`), validation/upload errors, post-payment status labels (`pay_status_awaiting_collection`, `pay_status_pending_verification`, `pay_status_verified`, `pay_status_collected`, `pay_status_rejected`, `pay_status_paid`), `payment_num_prefix`, `submit_payment_again`, `flat_label`, follower notifications (`special_offer_received`, `view_in_3d`, `follower_special`, `explore_special_dish`, `dismiss_label`), and legacy cart/checkout strings (`total_amount`, `confirm_order`, `sending_to_kitchen`, `order_sent_chef`, `return_to_menu`).
- **`CustomerPaymentModal.jsx`:** Added `language = 'en'` prop, `formatLocalizedMoney()` helper (using `toBengaliDigits` when `language === 'bn'`), and replaced all hardcoded English headers, amount labels, method options, QR zoom/copy controls, form labels/placeholders, screenshot upload UI, error alerts, and confirmation receipt strings with `t(..., language, params)`. Kept layout strictly LTR.
- **`App.jsx`:** Passed `language={customerLanguage}` to `<CustomerPaymentModal />`, localized the Order List post-payment live payment status strips (`Payment #N`, Cash label, amount digits, status badge, rejection default text, `Submit Payment Again`), VAT `Flat` label, Menu Modal follower banner, top floating follower notification toast, and legacy Cart/Checkout modals.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 2.50s).

### Fix: Order Details Mobile `Verify Payment` Alignment & Remove Logo Tap Admin Redirect (Dec 21, 2026)
- **`RestaurantOrderManagementView.jsx`:** Updated the payment card container inside the Order Details modal from horizontal `flex items-center justify-between gap-2.5` to responsive `flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`, gave the info block `flex-1`, and set the `Verify Payment` / `Payment Details` button to `w-full sm:w-auto text-center px-4 py-2.5 sm:py-2`. On mobile, the button now stacks cleanly below the `Pending Verification` badge with zero overlap while preserving the desktop side-by-side layout.
- **`App.jsx`, `RestaurantHeader.jsx`, `RestaurantHeader.css`:** Removed `onLogoClick={() => navigateToAdmin(activeRestaurant)}` from `<RestaurantHeader />` on the public digital menu, rendered a static non-interactive `<div>` (with `.restaurant-logo-btn--static { cursor: default; }` and no active scale) when `onLogoClick` is omitted, and replaced `"Open Restaurant Panel"` title/aria labels with `${name} logo`. Customers tapping the restaurant logo on the digital menu can no longer navigate into the Restaurant Panel as Super Admin.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 11.79s).


### Update: Hours, Browser Tab & Location Settings + Live Open/Closed & Maps Directions (Dec 21, 2026)
- **Database Migration (`add_hours_tab_location_to_restaurant_settings`):** Added 6 nullable columns to `public.restaurant_settings`: `opening_hours jsonb`, `site_title text`, `favicon_url text`, `short_address text`, `maps_destination text`, `maps_place_id text`. Verified columns via `execute_sql`.
- **Shared Pure Utility (`3d-menu/src/utils/restaurantHours.js`):** Implemented `hasConfiguredOpeningHours`, `createEditableOpeningHours`, `isRestaurantOpen` (IANA timezone, inclusive start, exclusive end, overnight shift carryover, `daily`/`custom`/`always`/`closed`), `getNextOpeningHint` (shows subtle `Opens at ...` hint when closed), `buildGoogleMapsDirectionsUrl` (safe HTTPS parser, omits `origin`, supports `destination_place_id`), `validateFaviconPngFile` (<= 2 MiB, PNG magic bytes, 1:1 square, >= 32×32 px), and `getAvailableTimeZones`.
- **Data Mapping (`3d-menu/src/data/menuStore.js`):** Mapped all 6 new fields in `mapSettingsRow()` and `syncSettingsToSupabase()` without demo defaults.
- **Scoped Settings UI (`HoursTabLocationSection.jsx`, `hoursTabLocation.css`, `RestaurantPanel.jsx`):**
  - Placed directly below **Restaurant Identity & Profile** and above **Taxes & Service Charges**.
  - All base element resets wrapped in `:where(.pm-hours)` with CSS container queries (`1100px`, `860px`, `560px`) adapting to sidebar-open width, plus full Light & Dark mode parity (`.pm-hours--dark`).
  - Uses `<div className="pm-hours">` (no nested `<form>`), includes live `Open Now` / `Closed` badge + next opening hint, 7-day custom editor, favicon PNG upload + 16px/32px size guide + reset, Chrome-style tab preview, Google Maps destination tester + `Search on Google Maps ↗`, dark digital menu header preview, and section-only `Cancel` / `Save settings`.
- **Translations (`3d-menu/src/utils/translations.js`):** Added `open_now` and `closed_now` keys across all 15 supported languages.
- **Dynamic Browser Tab & Customer Menu Header (`App.jsx`, `RestaurantHeader.jsx`, `RestaurantHeader.css`):**
  - Dynamic `document.title` and managed `<link rel="icon" data-pm-favicon="true">` applied on **Restaurant Panel**, **Restaurant Login page** (preserved after logout), AND **Customer Digital Menu**. Resets to `3D AR Digital Menu` (default) on Super Admin / landing or when unconfigured.
  - Replaced `"24 DIGITAL"` with live green `Open Now` or red `Closed` (localized, minute-boundary + `visibilitychange` timer) when NOT in Table QR mode. Table QR mode keeps showing `Table 01` as requested.
  - Wired `short_address` and `maps_destination` directions link into `<RestaurantHeader />` (static pill when no link; omitted when empty) and increased `.restaurant-location-pill` height slightly downward with cleaner bottom padding in `.restaurant-header` so it never touches the lower edge.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 2.63s).

### Fix: Native Open/Closed Font Size, Direct Google Maps Routing, Meta Titles & Crisp Full-Bleed Favicon (Dec 21, 2026)
- **Native Open/Closed Readability (`RestaurantHeader.jsx`, `RestaurantHeader.css`):** Added `is-native-script` (and `font-bengali` for `bn`) on `.restaurant-brand` for non-English languages so Bangla/native status badges (`বন্ধ`, `এখন খোলা`, etc.) render at `13.5px` (`12.5px` compact mobile) with `7px` status dot and crisp legibility.
- **Direct Google Maps Turn-by-Turn Routing (`restaurantHours.js`, `App.jsx`, `HoursTabLocationSection.jsx`):**
  - Appended `travelmode=driving` to `buildGoogleMapsDirectionsUrl()`.
  - Updated `headerMapsLink` in `App.jsx` so saved `maps.app.goo.gl` short links (which trigger Chrome mobile's white redirect spinner box instead of instant directions) fall back automatically to direct `/maps/dir/?api=1&destination=...&travelmode=driving` using the restaurant's name & short address.
  - Updated the destination tip inside `HoursTabLocationSection.jsx` to recommend full address, coordinates, or full Google Maps URL over short links.
- **Crisp Full-Bleed Favicon & Mobile Title Metadata (`restaurantHours.js`, `App.jsx`, `HoursTabLocationSection.jsx`):**
  - Added `optimizeFaviconForBrowserTab(srcUrl, targetSize)` which auto-crops transparent margins around uploaded PNGs (~3% padding, ~94% full-bleed fill) and performs progressive multi-step halving down to `32px` (tab icon) and `180px` (`apple-touch-icon`) for sharp edge-to-edge rendering.
  - Synced `apple-mobile-web-app-title`, `application-name`, and `og:title` meta tags alongside `document.title` for mobile Tab Switcher, Bookmarks, and Home Screen shortcuts (noting Chrome Android's `Connection is secure` site-info sheet always displays the domain `phonemenu.online` for browser security).
  - Updated `HoursTabLocationSection.jsx` to preview the optimized favicon and updated the size guide hint.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`).

### Update: Mobile & Tablet Digital Ads App Layout + Copy & Badge Updates (Dec 22, 2026)
- **Scoped Mobile & Tablet Styles (`3d-menu/src/admin/components/digitalAdsMobileTablet.css`):** Ported the attached `Digital Ads · PhoneMenu` template design tokens, dark/light themes (`.pm-ads-mt` / `.is-light`), cards, KPIs, 3-tab nav, stepped wizard, slot picker, bar chart, source restaurant table, and bottom-sheet/modal rules with all base resets wrapped inside `:where(.pm-ads-mt)`.
- **New Component (`3d-menu/src/admin/components/DigitalAdsMobileTabletView.jsx`):** Dedicated Mobile (`< 740px`) and Tablet (`740px–1279px`) view wired 100% to live props/Supabase handlers from `RestaurantDigitalAdsView.jsx` (zero demo data, zero `localStorage` demo keys, zero fake notification bell or duplicate platform-fee banner).
  - Features `Overview` (KPIs, Ad Channels, Performance Snapshot with range selector, Tablet recent campaigns), `Campaigns` (All/Running/Scheduled/Completed filter, cards, pagination), and `Requests` (pending count badge, Tablet KPIs, request cards), plus live `Request New Ad` (Mobile stepped wizard / Tablet 2-column editor), `Ad Performance` modal, and `Request Details` bottom-sheet/modal.
  - Sticky mobile `Request New Ad` footer positioned safely above Restaurant Panel's bottom navigation (`bottom: calc(64px + env(safe-area-inset-bottom))`).
- **Desktop Web Preserved (`>= 1280px`) & 4 Requested Updates Applied Everywhere (`RestaurantDigitalAdsView.jsx`):**
  1. `Completed` status badge changed from gray to **Success Green** (emerald / `.pm-ads-pill.green`).
  2. Paid notification summary updated: `Audience` → **`Total Platform Audience`**, `Max. notifications` → **`Total Estimated Notifications`**, sub-line → **`Up to {perSend} Per Notification Send · Total Platform Audience Target {totalTarget}`** (platform-wide eligible follower count is never exposed).
  3. Request New Ad Audience cards updated: **`Your Followers`** (`Free`, keeps own eligible count) and **`Paid Notification Ads`** (`Paid`, shows **`Total Platform Audience Targeted`** without revealing total platform followers).
  4. Notification Package cards updated: **`{n} Notification Send(s)/Week`** and **`Up to {limit} Notifications Per Send`**.
- **Viewport Split:** `< 1280px` renders `DigitalAdsMobileTabletView` (including its own modals); `>= 1280px` renders the original Desktop Web layout (`hidden xl:block`) and desktop modals (`isDesktopViewport && ...`).

### Fix: Digital Ads Mobile/Tablet Exact Template Parity & `0 slots available` Bug (Dec 22, 2026)
- **Fixed Notification `0 slots available` Bug (`RestaurantDigitalAdsView.jsx`):** Updated the `[isRequestModalOpen, reqChannel, ...]` `useEffect` so switching from `More Offers` to `Notification` inside the `Request New Ad` modal immediately calls `refreshNotificationRequestContext(targetWeek, true)` when `!notifWeekAvail[notifWeekStart]?.days?.length`, populating all 4 weeks' slot counts and 7-day slot rows.
- **Exact Template Parity (`DigitalAdsMobileTabletView.jsx`, `digitalAdsMobileTablet.css`):**
  - Removed the duplicate inner top header bar so Restaurant Panel's own top bar renders directly above the `Overview / Campaigns / Requests` nav strip.
  - Flush sticky mobile `Request New Ad` footer at `bottom: 0` (`min-height: 47px`), matching template Image 10 (`RestaurantPanel` has no bottom nav bar on Digital Ads).
  - Transparent mobile KPI icons (`background: none`), `color-scheme: dark/light` for crisp native date/time picker icons.
  - **Step 1 Promotion (More Offers):** Channel card subtitles visible on mobile (`.pm-ads-choices-s3`), bold orange food prices (`.pm-ads-food-price`), `Request details` heading above `Campaign name *`, and `Your offer will appear in More Offers on other restaurant menus after approval.` callout.
  - **Step 2 Budget (More Offers):** Mobile footer displays **`Back`** + **`Review request →`**; `0 / 200` counter anchored inside bottom-right of textarea.
  - **Notification Paid Steps:** Added week slot callout (`Choose a week with at least N available slot(s).`), compact package summary bar above `Choose sending slots`, and `Loading available slots...` state.
  - **Review Step:** Added **`Status`** pill (`Ready to submit` / `Incomplete`) inside `Request summary` and full **`How it works`** 3-step card below on Mobile.
  - **In-App Discard Confirmation Modal:** Replaced `window.confirm` with the styled `Discard unsaved changes?` modal (`Back` + orange `Discard`) matching template Image 9.

### Fix: Digital Ads Mobile/Tablet CSS Selector Mismatch, Free Notification Card, Summary Copy & Card Spacing (Dec 22, 2026)
- **CSS Selector Mismatch (`3d-menu/src/admin/components/digitalAdsMobileTablet.css`):** Replaced `.pm-ads-mobile` / `.pm-ads-tablet` selectors with `.pm-ads-mt.is-mobile` / `.pm-ads-mt.is-tablet` (keeping `.pm-ads-mobile-cta-bar` unchanged) so horizontal divider lines inside the `Performance overview` KPI card, transparent mobile KPI icons, and tablet padding/channel cards apply properly.
- **Step 2 Free Notification Header & Card (`3d-menu/src/admin/components/DigitalAdsMobileTabletView.jsx`):** Added the `Schedule notification` heading and `Your Followers` card (`{count} eligible · Free`) above `renderFreeSchedule()` for Mobile Step 2 Free Notification (`wizardStep === 1 && !isPaidNotif`).
- **Paid Notification Summary Copy (`DigitalAdsMobileTabletView.jsx`, `RestaurantDigitalAdsView.jsx`):** Updated `Up to {perSend} Per Notification Send · Total Platform Audience Target {totalTarget}` to **`Up to {perSend} Notifications Per Send · Total Platform Audience Target {totalTarget}`** on both Mobile/Tablet and Desktop Web.
- **Removed Extra Empty Space Inside Bordered Card (`DigitalAdsMobileTabletView.jsx`):** Changed root container inline style from `paddingBottom: isMobile ? 88 : 0` to `marginBottom: isMobile ? 76 : 0` so the card border ends cleanly under `Performance snapshot` while preserving scroll clearance above the sticky `+ Request New Ad` bar.
- **Verification:** `npm run build` passed cleanly (`Exit code 0`, 3.06s).

### Fix: Digital Ads Budget Page Template Parity & Project-Wide Dropdown Arrow Spacing (Dec 22, 2026)
- **More Offers Budget Page (`DigitalAdsMobileTabletView.jsx`, `digitalAdsMobileTablet.css`):**
  - Added `.pm-ads-card.selected` (warm orange-tinted `var(--select)` background and `#fa7727` border), `.pm-ads-custom-card` (`padding: 15px 14px 16px`, `min-height: 46px` inputs), and `.pm-ads-custom-est` divider row matching the attached template Image 2.
  - Compacted package card headings by stripping trailing ` Package` (`Starter ৳30`, `Basic ৳180`, `Growth ৳750`, `Business ৳3,000`) with `paddingRight: 22` so text stays clean on one line without touching the radio button.
  - Styled `select.pm-ads-input` and `select.pm-ads-range` with custom SVG chevrons (`right 13px center` / `right 10px center`, `padding-right: 36px` / `30px`) in both Dark & Light modes.
- **Project-Wide `<select>` Dropdown Arrow Spacing (`hoursTabLocation.css`, `index.css`):**
  - Updated `:where(.pm-hours) select` with a crisp SVG chevron at `right 13px center` (`padding-right: 36px`) for Dark & Light modes.
  - Added global native `<select>` arrow spacing rule in `index.css` (`right 12px center`, `padding-right: 2.25rem !important`) across all remaining selects in Restaurant Panel, Super Admin Panel, modals, and filters, while excluding `.appearance-none`, `.pm-ads-input`, `.pm-ads-range`, `[multiple]`, `[size]`, `.select-shell select`, and `.filter-select select` to prevent double arrows.
- **Verification:** Confirmed zero double-chevron conflicts across JSX `<select>` elements; `npm run build` passed cleanly (`Exit code 0`, 4.70s).

## 2026-12-23 — Global Payment Receiving System V2
- **Database Migration (`global_payment_methods_v2`)**:
  - Added `country_code` (default `'BD'`) on `public.restaurants`.
  - Created 6 additive tables with RLS: `global_payment_options`, `payment_option_countries`, `restaurant_payment_permissions`, `restaurant_payment_option_settings`, `payment_gateway_registry`, and `payment_audit_events`.
  - Extended `restaurant_payment_providers`, `customer_payments`, and `payment_intents` additively with category/subcategory/mode/gateway/receipt columns and broadened `payment_type` CHECK constraints (`cash`, `online_qr`, `category_only`, `pos`, `online`).
  - Seeded `PM-001` Cash Payment, `PM-002` QR Scan Payment, `PM-003` Online Payment, `PM-004` POS Payment, `PM-005` bKash, `PM-006` Nagad, plus `manual_merchant_qr_v1` (`READY`, `['BD']`), and idempotently backfilled existing `resto_002` permissions/settings/provider links without modifying orders or customer_payments history.
- **Service & Permission Engine**:
  - Added [globalPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/globalPaymentService.js) and re-exported helpers from [customerPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/customerPaymentService.js).
  - Supports `CATEGORY_ONLY` (direct collection) and `GATEWAY_ENABLED` (developer-registered manual QR handler) modes, authoritative resolver, audit logging, and safe legacy fallback.
- **Super Admin Panel**:
  - Added [GlobalPaymentMethodsView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/super/GlobalPaymentMethodsView.jsx) with `Payment Catalog` expandable tree table, `Restaurant Access` permission matrix, restaurant country selector, and modals (`New Payment Category`, `New Subcategory`, `Assign Payment Option`, `Edit Payment Option`, `Disable Gateway Setup`, `Remove Assignment`).
  - Wired into [SuperAdminPanel.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/super/SuperAdminPanel.jsx).
- **Restaurant Settings, Customer Menu & Verification**:
  - Updated [RestaurantPaymentSetupSection.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantPaymentSetupSection.jsx) and [RestaurantPanel.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/RestaurantPanel.jsx) to show only authorized categories, lock provider dropdown & auto-sync catalog logo when gateway permission is enabled, and keep realtime sync with Super Admin permission changes.
  - Updated [CustomerPaymentModal.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/components/CustomerPaymentModal.jsx) and [App.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/App.jsx) to dynamically display authorized/enabled categories in `CATEGORY_ONLY` or `GATEWAY_ENABLED` mode (preserving existing bKash/Nagad QR checkout).
  - Updated [CustomerPaymentReviewModal.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/CustomerPaymentReviewModal.jsx) with the clean Universal Verify Payment modal for `CATEGORY_ONLY` orders (optional receipt/terminal reference, confirmation checkbox, reject with reason, confirm → `verified`).
  - Added `Direct / Category-Only Methods` filter to [RestaurantPaymentsView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantPaymentsView.jsx).

## 2026-12-23 — Global Payment Methods V2 Live Testing Fixes
- **DB Migration (`global_payment_methods_v2_actual_method`)**:
  - Added `preferred_payment_method` and `actual_payment_method` columns to `public.customer_payments` and backfilled `preferred_payment_method`.
  - Added `restaurant_payment_permissions`, `restaurant_payment_option_settings`, and `global_payment_options` to `supabase_realtime` publication.
- **Keep Subcategories Visible When Gateway Setup Is OFF**:
  - Updated [globalPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/globalPaymentService.js) (`resolveRestaurantPaymentCapabilities`) to return unified `checkoutProviders` for all authorized child subcategories (with `hasActiveGateway: true|false`).
  - Updated [CustomerPaymentModal.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/components/CustomerPaymentModal.jsx) so subcategories with `Gateway Setup` OFF (e.g. `Nagad`) stay visible under `QR Scan Payment`, select directly without opening the QR gateway screen, and show `Confirm Order (Nagad)`.
  - Updated [App.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/App.jsx) and [customerPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/customerPaymentService.js) to persist `payment_subcategory_id`, `payment_category_name_snapshot`, `provider_name_snapshot`, and `preferred_payment_method`.
- **Actual Payment Method Switching in Verify Modal**:
  - Updated [globalPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/globalPaymentService.js) (`verifyCategoryOnlyPayment`) to record `preferred_payment_method` vs `actual_payment_method` and sync `payment_type` + `orders.payment_method`.
  - Updated [CustomerPaymentReviewModal.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/CustomerPaymentReviewModal.jsx) to show `Customer's Preferred Method` and an `Actual Payment Method` dropdown during verification, plus display both when they differ.
- **Fixed `"No payment details"` on Order Cards**:
  - Fixed `buildOrderPaymentLookup` in [customerPaymentService.js](file:///f:/Project%20Digital%20Menu/3d-menu/src/data/customerPaymentService.js) to match both `orderNumber` and `order_number`.
  - Updated [RestaurantPanel.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/RestaurantPanel.jsx) to refresh `customer_payments` immediately on `orders` realtime events (plus 600ms follow-up) and pass `paymentCapabilities` to Order Management.
  - Updated [RestaurantOrderManagementView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantOrderManagementView.jsx) to show dynamic category/method labels, `Verify` button for `awaiting_collection` category-only payments, `(Pref: X)` badge when actual differs from preferred, and order-row `payment_method` fallback instead of `"No payment details"`.

## 2026-12-24 — Verify Payment Mobile Row, Order List 12px & Food Detail CTA Color
- **Verify Payment Modal ([CustomerPaymentReviewModal.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/CustomerPaymentReviewModal.jsx))**: Kept `Cancel`, `Reject Payment`, and `Confirm Payment` on a single horizontal row on mobile (`flex-nowrap`, compact padding/font `text-[11px] sm:text-sm`, `whitespace-nowrap shrink-0`).
- **Your Order List Modal ([App.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/App.jsx))**: Set `Order ID`, `Order Status`, `Placed At` labels/values/pill and payment strip amount to `text-[12px]`.
- **Food Detail CTA ([App.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/App.jsx))**: Matched `UPDATE ORDER LIST` / `ADD TO ORDER LIST` button and `ITEM TOTAL AMOUNT` price color to `.cta-order-btn` gradient (`#F97316 → #EA580C → #DC2626`) with white icon/text.

## 2026-12-24 — Dark Mode Accent `#f0893e` & Top Bar Clock/Timezone Fixes
- **Dark Mode Orange Text/Icons ([index.css](file:///f:/Project%20Digital%20Menu/3d-menu/src/index.css), [RestaurantTopBar.css](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantTopBar.css))**: Overrode `#EA580C`/`#FF5B00` text/icon classes inside `.dark` and `--dfm-orange` inside `.dfm-topbar--dark` to `#f0893e` (keeping light mode unchanged).
- **Top Bar Clock & Timezone ([RestaurantTopBar.css](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantTopBar.css))**: Vertically centered `.dfm-topbar__online-dot` (`margin-top: 0; align-self: center;`), set date text (`Thu, Dec 24`) to `12px` and pure white (`#ffffff`) in dark mode, and increased mobile `.dfm-topbar__timezone` font size from `10px` to `20px`.

## 2026-12-24 — Restaurant Panel Dashboard Mobile & Tablet HTML Template
- Created [dashboardMobileTablet.css](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/dashboardMobileTablet.css) and [RestaurantDashboardMobileTabletView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantDashboardMobileTabletView.jsx) matching the approved Dark Navy / Orange / Light mode HTML template for `< 1280px` while keeping our existing Top Bar, Hamburger Navigation Drawer, Platform Fee Overdue Banner, and Desktop Web (`>= 1280px`) Dashboard unchanged.
- **KPI Grid:** 2×3 on mobile (`< 700px`), 3×2 horizontal cards on tablet (`700px–1279px`), fed by live `metrics`.
- **Live Customer Orders:** Mobile compact cards matching the attached Image 1 (`Order ID`, status pill, table/time, divider, item summary + amount, divider, clickable payment row e.g. `bKash · Pending verification >`); Tablet table layout with clickable payment action.
- **Direct Verify Payment Redirect:** Clicking the payment row switches to `Order Manage` and immediately opens `Verify Payment` modal for that payment via `pendingVerifyPayment` in [RestaurantPanel.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/RestaurantPanel.jsx) and `initialPaymentToVerify` in [RestaurantOrderManagementView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantOrderManagementView.jsx).
- **Fixed Bottom Navigation:** 5-tab bar (`Dashboard`, `Order Manage`, `Payments`, `Settlement` with live unpaid badge, `Digital Ads`).

## 2026-12-24 — Food Items & Universal Menu Engine Mobile & Tablet Template
- Created [foodItemsMobileTablet.css](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/foodItemsMobileTablet.css) and [RestaurantFoodItemsMobileTabletView.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/components/RestaurantFoodItemsMobileTabletView.jsx) matching `PhoneMenu_Food_Items_Mobile_Tablet.html` for `< 1280px` while preserving our existing Top Bar, Hamburger Navigation Drawer, Platform Fee Overdue Banner, and Desktop Web (`>= 1280px`) layout untouched.
- **10 Expandable KPI Stats:** 5×2 on tablet landscape (`1000px–1279px`), 2 columns expandable on mobile & tablet portrait (`< 1000px`), fed by live data.
- **Toggle Button Fix:** Uses **`View Fewer Stats`** when expanded (collapsed: `View all stats`) with equal top and bottom spacing (`margin-top: 12px; margin-bottom: 12px` / `10px` on mobile) matching the gap above the search input.
- **Responsive Food Cards:** Single-column horizontal compact cards on mobile (`< 660px`), 2-column detailed cards on tablet portrait (`660px–999px`), 3-column on tablet landscape (`1000px–1279px`), with live Search, Category Filter Chips, Food Details Bottom Sheet/Modal, Edit (`AddFoodWizard`), Publish/Unpublish toggle, and Delete confirmation.
- **Shared Bottom Navigation:** Reuses the exact 5-tab Dashboard bottom nav bar (`Dashboard`, `Order Manage`, `Payments`, `Settlement` with live unpaid badge, `Digital Ads`).
- Wired into [RestaurantPanel.jsx](file:///f:/Project%20Digital%20Menu/3d-menu/src/admin/RestaurantPanel.jsx).

---

## Table QR Management & Customer Payments Mobile/Tablet Templates + Top Bar Timezone Fix (2026-12-25)
- **Top Bar Timezone Fix** (`RestaurantTopBar.jsx`, `RestaurantTopBar.css`):
  - Changed mobile timezone (`Asia/Dhaka`) font size from `20px` to `16px` and set color to `#f35d00`.
  - Scaled `MapPin` (`17px`) and `ChevronDown` (`15px`) icons proportionally in `#f35d00` and applied `#f35d00` across `<= 900px` and `<= 600px`.
  - Widened timezone truncation limit to `max-w-[140px]` so full timezone names render cleanly.
- **Table QR Management Mobile & Tablet (`< 1280px`)** (`tableQrMobileTablet.css`, `TableQRMobileTabletView.jsx`, `TableQRManagement.jsx`, `RestaurantPanel.jsx`):
  - Integrated the approved `PhoneMenu_Table_QR_Management.html` layout on `< 1280px` (`xl:hidden`) while keeping Desktop Web (`>= 1280px`, `hidden xl:block`) and Super Admin view completely unchanged.
  - Preserved live Restaurant Panel Top Bar, Hamburger Navigation Drawer, Platform Fee Overdue Banner, and the exact shared 5-tab Fixed Bottom Navigation Bar (`.pm-dash-bottom-nav`) with live `settlementDueCount` badge.
  - Connected hero banner (`+ Create Table QR`), 3-column KPI cards (`Total Tables`, `Total QR Codes`, `Active Tables`), search + status filter sheet/select, mobile/portrait card feed (with live QR thumbnail preview, order counts, Download PNG, and bottom-sheet action menu), landscape tablet table, pagination, and shared modals (`preview`, `editing`, `ConfirmDeleteModal`) to 100% live Supabase data and existing handlers.
- **Customer Payments & Transactions Mobile & Tablet (`< 1280px`)** (`paymentsMobileTablet.css`, `RestaurantPaymentsMobileTabletView.jsx`, `RestaurantPaymentsView.jsx`, `RestaurantPanel.jsx`):
  - Integrated the approved `PhoneMenu_Customer_Payments_Transactions.html` layout on `< 1280px` (`xl:hidden`) while keeping Desktop Web (`>= 1280px`, `hidden xl:block`) completely unchanged.
  - Preserved live Restaurant Panel Top Bar, Hamburger Drawer, Platform Fee Overdue Banner, and the shared 5-tab Fixed Bottom Navigation Bar with **`Payments`** active and live `settlementDueCount` badge.
  - Connected toolbar (`Pending (N)`, `Refresh`, `Export CSV`, `+ Record Payment`), 2 summary cards (`Collected Today` & `All-Time Collected` with Cash/Online ratio bar & splits), search + mobile Payment Filters bottom sheet / inline tablet dropdowns, active scope bar, compact clickable `.pm-pay-tx` cards (`< 960px`), landscape tablet table (`>= 960px`), pagination, and shared modals (`CustomerPaymentReviewModal`, `RecordManualPaymentModal`, `linkedOrderPreview`) to live data and existing handlers.
- **Verification**:
  - `npm run build` in `f:\Project Digital Menu\3d-menu` exited with code `0` (`✓ built in 10.54s`).

---

## Mobile/Tablet Bottom Nav Fix, Table QR Card Polish & Dynamic Payment Dropdowns (2026-12-25)
- **Bottom Navigation Bar Fix** (`dashboardMobileTablet.css`, `tableQrMobileTablet.css`, `paymentsMobileTablet.css`, `TableQRMobileTabletView.jsx`, `RestaurantPaymentsMobileTabletView.jsx`):
  - Scoped generic button rules with `:not(.pm-dash-nav-btn)` so `.pm-dash-bottom-nav button` is no longer overridden.
  - Added `white-space: nowrap`, `min-height: 0`, `height: 100%`, consistent padding/line-height so all 5 tabs (`Dashboard`, `Order Manage`, `Payments`, `Settlement`, `Digital Ads`) stay cleanly aligned on a single line across phone & tablet widths.
  - Switched `Settlement` bottom nav icon to `Coins` matching the approved template.
- **Table QR Management Mobile/Tablet Exact Fidelity** (`tableQrMobileTablet.css`, `TableQRMobileTabletView.jsx`):
  - Fixed mobile hero banner (`height: auto; min-height: 132px;`) so `Create & Manage Table QR Codes` heading and button never clip.
  - Updated 3rd stat card label to `Total Active QR` and matched bold bright labels, large numbers, and rounded-square icon badge sizing/colors.
  - Restructured QR record cards into exact 3 stacked lines: `Table XX` + status badge, `TBL-XXX`, and **`Today X · Total Y`** (always visible even when 0).
- **Record Payment Modal Dynamic Parent & Sub-Payment Dropdowns** (`customerPaymentService.js`, `RestaurantPanel.jsx`, `RestaurantPaymentsView.jsx`):
  - Passed live `paymentCapabilities` from `RestaurantPanel.jsx` to `RestaurantPaymentsView.jsx`.
  - Replaced pill buttons in `RecordManualPaymentModal` with dynamic `Payment Method *` dropdown (showing ONLY enabled parent categories for the restaurant) and automatic `Sub-Payment Method *` dropdown when the selected category has enabled subcategories (e.g., `QR Scan Payment` -> `bKash`, `Nagad`), auto-selecting the first enabled subcategory.
  - Updated `recordManualStaffPayment` to support `PAYMENT_TYPES.CATEGORY_ONLY`, `payment_category_id`, `payment_subcategory_id`, `payment_category_name_snapshot`, `preferred_payment_method`, `actual_payment_method`, and `payment_mode`. Online-only fields (customer payment number, Trx ID, screenshot) appear only for Online QR / gateway payments.
- **Payment Filters Enabled Methods & Sub-Payment Method Filter** (`RestaurantPaymentsView.jsx`, `RestaurantPaymentsMobileTabletView.jsx`, `paymentsMobileTablet.css`):
  - Removed hardcoded demo options (`__cash__`, `__online__`, `__direct__`) from `Payment Method` filter dropdowns in Mobile `Payment Filters` sheet, Tablet inline filters, and Desktop filter bar — now displays ONLY enabled parent categories from live settings.
  - Added `Sub-Payment Method` filter dropdown (`subMethodFilter`) to narrow down by enabled subcategories/providers; changing parent category resets sub-method filter.
  - Updated `.pm-pay-selectors` grid to `repeat(auto-fit, minmax(112px, 1fr))` so 3 or 4 dropdowns fit cleanly on tablet.
- **Verification**:
  - `npm run build` in `f:\Project Digital Menu\3d-menu` exited with code `0` (`✓ built in 6.21s`).

---

## Unified Shared Mobile & Tablet Bottom Navigation Bar (2026-12-25)
- **Single Source of Truth** (`RestaurantMobileBottomNav.jsx`, `dashboardMobileTablet.css`):
  - Created a standalone shared `<RestaurantMobileBottomNav />` component (`xl:hidden`) using the exact Dashboard bottom navigation bar layout and icons: `Dashboard` (`LayoutGrid`), `Order Manage` (`ShoppingBag`), `Payments` (`CreditCard`), `Settlement` (`Wallet` + live red due count badge), `Digital Ads` (`Megaphone`).
  - Made `.pm-dash-bottom-nav` self-contained with its own theme variables (`.pm-dash-bottom-nav--dark` / `.pm-dash-bottom-nav--light`) so styling is 100% consistent on every page.
  - Fixed narrow-mobile right-edge clipping (`Digital Ads`) using `width: 100%`, `padding: 0 4px`, `minmax(0, ...)` grid columns, `min-width: 0`, and responsive font/icon sizing (`9.2px` / `20px` at `<= 360px`).
- **Global Mount in `RestaurantPanel.jsx`**:
  - Mounted `<RestaurantMobileBottomNav />` once inside `RestaurantPanel.jsx` on ALL pages except `orders`, `settings`, and `digital-ads` (with `pb-24 xl:pb-16` bottom padding on `<main>`).
- **Removed Duplicates**:
  - Removed duplicate `<nav className="pm-dash-bottom-nav">` blocks, `bottomNavItems` arrays, and unused nav-only icon imports from `RestaurantDashboardMobileTabletView.jsx`, `RestaurantFoodItemsMobileTabletView.jsx`, `TableQRMobileTabletView.jsx`, and `RestaurantPaymentsMobileTabletView.jsx`.
- **Verification**:
  - `npm run build` in `f:\Project Digital Menu\3d-menu` exited with code `0` (`✓ built in 5.67s`).
