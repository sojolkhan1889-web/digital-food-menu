import React, { useMemo, useState } from 'react';
import {
  Layers,
  LayoutGrid,
  QrCode,
  BarChart3,
  ShoppingBag,
  ShoppingCart,
  Coins,
  CreditCard,
  Users,
  UserPlus,
  Search,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  CheckCircle2,
  Star,
  Utensils,
  X,
  Wallet,
  Megaphone
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import './dashboardMobileTablet.css';
import './foodItemsMobileTablet.css';

function SparklineMini() {
  return (
    <svg
      className="pm-food-spark"
      aria-hidden="true"
      viewBox="0 0 62 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    >
      <path d="M2 17 C9 12 12 21 21 14 S32 15 38 13 S45 18 60 3" />
    </svg>
  );
}

export default function RestaurantFoodItemsMobileTabletView({
  foods = [],
  uniqueCategories = [],
  metrics = {},
  scansData = { totalScans: 0, todayScans: 0 },
  followersData = { totalFollowers: 0, todayFollowers: 0 },
  todayFeesAmount = 0,
  totalPayableDue = 0,
  settlementDueCount = 0,
  currency = '৳',
  isDark = false,
  onEditFood,
  onDeleteFood,
  onToggleFoodStatus,
  onAddFood,
  onNavigateTab
}) {
  const [statsOpen, setStatsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [detailFood, setDetailFood] = useState(null);

  const statsItems = [
    { id: 'total_items', label: 'Total Items', value: foods.length, icon: Layers },
    { id: 'categories', label: 'Categories', value: uniqueCategories.length, icon: LayoutGrid },
    { id: 'total_scans', label: 'Total Scans', value: scansData?.totalScans ?? 0, icon: QrCode },
    { id: 'today_scans', label: 'Today Scans', value: scansData?.todayScans ?? 0, icon: BarChart3 },
    { id: 'total_dgm', label: 'Total DGM Orders', value: metrics?.totalOrders ?? 0, icon: ShoppingBag },
    { id: 'today_dgm', label: 'Today DGM Orders', value: metrics?.todayOrders ?? 0, icon: ShoppingCart },
    { id: 'today_fees', label: 'Today Fees', value: `${currency}${todayFeesAmount ?? 0}`, icon: Coins },
    {
      id: 'total_due',
      label: 'Total Due',
      value: `${currency}${totalPayableDue ?? 0}`,
      icon: CreditCard,
      onClick: () => onNavigateTab && onNavigateTab('settlement')
    },
    { id: 'total_followers', label: 'Total Followers', value: followersData?.totalFollowers ?? 0, icon: Users },
    { id: 'today_followers', label: 'Today Followers', value: followersData?.todayFollowers ?? 0, icon: UserPlus }
  ];

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (foods || []).filter((food) => {
      if (selectedCategory !== 'All' && food.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${food.title || ''} ${food.category || ''} ${food.subcategory || ''} ${food.description || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [foods, selectedCategory, searchQuery]);

  const isPublished = (food) =>
    food?.is_published !== false && food?.status !== 'draft' && food?.status !== 'unpublished';

  const getPortionNames = (food) => {
    const portions = food?.customizable?.portions;
    if (!Array.isArray(portions) || portions.length === 0) return 'Standard';
    return portions.map((p) => p.label || p.name || p.size || 'Size').join(', ');
  };

  const getAddonNames = (food) => {
    const addons = food?.customizable?.addons;
    if (!Array.isArray(addons) || addons.length === 0) return 'None';
    return addons.map((a) => a.label || a.name || 'Add-on').join(', ');
  };

  // Exact same 5-tab bottom navigation bar as Dashboard Mobile/Tablet
  const bottomNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'orders', label: 'Order Manage', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    {
      id: 'settlement',
      label: 'Settlement',
      icon: Wallet,
      badge: settlementDueCount > 0 ? settlementDueCount : null
    },
    { id: 'digital-ads', label: 'Digital Ads', icon: Megaphone }
  ];

  return (
    <div className={`pm-food-mt ${isDark ? '' : 'pm-food-mt--light'}`}>
      {/* Live Food Menu Catalog Heading */}
      <h2 className="pm-food-section">
        <span className="pm-food-dot" />
        <span>Live Food Menu Catalog</span>
      </h2>

      {/* 10 Expandable Stats Cards */}
      <div className={`pm-food-stats ${statsOpen ? 'is-open' : ''}`}>
        {statsItems.map((st) => {
          const IconComp = st.icon;
          return (
            <div
              key={st.id}
              onClick={st.onClick}
              role={st.onClick ? 'button' : undefined}
              tabIndex={st.onClick ? 0 : undefined}
              className={`pm-food-stat ${st.onClick ? 'is-clickable' : ''}`}
            >
              <IconComp />
              <div>
                <b>{st.label}</b>
                <strong>{st.value}</strong>
              </div>
              <SparklineMini />
            </div>
          );
        })}
      </div>

      {/* Expand / Collapse Stats Toggle — exact text "View Fewer Stats" & balanced top/bottom gap */}
      <button
        type="button"
        aria-expanded={statsOpen}
        className="pm-food-stats-toggle"
        onClick={() => setStatsOpen((prev) => !prev)}
      >
        <span>{statsOpen ? 'View Fewer Stats' : 'View all stats'}</span>
        {statsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {/* Search & Category Chips */}
      <div className="pm-food-tools">
        <label className="pm-food-search">
          <Search size={18} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search food or category..."
            aria-label="Search food or category"
          />
        </label>

        <div className="pm-food-chips">
          {['All', ...uniqueCategories].map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              className={selectedCategory === cat ? 'is-active' : ''}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Food Items Grid */}
      <div className="pm-food-grid">
        {filteredFoods.length === 0 ? (
          <div className="pm-food-empty">
            <Utensils size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
            <p style={{ margin: 0, fontWeight: 600 }}>No food items found.</p>
            {searchQuery || selectedCategory !== 'All' ? (
              <button
                type="button"
                className="pm-food-sheet-btn is-outline"
                style={{ maxWidth: 180, margin: '12px auto 0' }}
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                className="pm-food-sheet-btn is-primary"
                style={{ maxWidth: 180, margin: '12px auto 0' }}
                onClick={() => onAddFood && onAddFood()}
              >
                Add New Food
              </button>
            )}
          </div>
        ) : (
          filteredFoods.map((food) => {
            const isPub = isPublished(food);
            const portionCount = food.customizable?.portions?.length || 1;
            const addonCount = food.customizable?.addons?.length || 0;
            const ratingVal = food.rating ? Number(food.rating).toFixed(1) : '4.9';
            const tagText = food.tag || 'BEST SELLER';

            return (
              <article
                key={food.id}
                tabIndex={0}
                className="pm-food-card"
                onClick={() => setDetailFood(food)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailFood(food);
                  }
                }}
              >
                <div className="pm-food-photo">
                  {food.image ? (
                    <img
                      src={resolveMediaUrl(food.image)}
                      alt={food.title}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.target.src = '/Food.gif';
                      }}
                    />
                  ) : (
                    <Utensils size={34} style={{ opacity: 0.35 }} />
                  )}
                  <span className="pm-food-tag">{tagText}</span>
                  <span className="pm-food-rating">
                    <Star size={13} fill="#ffc026" color="#ffc026" />
                    {ratingVal}
                  </span>
                </div>

                <div className="pm-food-info">
                  <div className="pm-food-title-row">
                    <h3>{food.title}</h3>
                    <span className="pm-food-rating-inline">
                      <Star size={12} fill="#ffc026" color="#ffc026" />
                      {ratingVal}
                    </span>
                  </div>
                  <strong className="pm-food-price">
                    {currency}
                    {Number(food.price || 0).toFixed(2)}
                  </strong>
                  <div className="pm-food-extra">
                    <small>
                      {food.category}
                      {food.subcategory ? ` / ${food.subcategory}` : ''}
                    </small>
                    <p>{food.description || 'Prepared fresh with premium quality ingredients.'}</p>
                    <div className="pm-food-meta">
                      <span>
                        {portionCount} {portionCount === 1 ? 'size' : 'sizes'}
                      </span>
                      <span>
                        {addonCount} {addonCount === 1 ? 'add-on' : 'add-ons'}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className="pm-food-foot"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className={`pm-food-pill ${isPub ? '' : 'is-draft'}`}
                    onClick={() => onToggleFoodStatus && onToggleFoodStatus(food.id)}
                  >
                    {isPub && <CheckCircle2 size={13} />}
                    <span>{isPub ? 'Live on menu' : 'Unpublished'}</span>
                  </button>
                  <div className="pm-food-actions">
                    <button
                      type="button"
                      className="pm-food-icon-btn"
                      aria-label={`Edit ${food.title}`}
                      onClick={() => onEditFood && onEditFood(food)}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      type="button"
                      className="pm-food-icon-btn is-danger"
                      aria-label={`Delete ${food.title}`}
                      onClick={() => onDeleteFood && onDeleteFood(food)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Food Details Bottom Sheet (Mobile) / Modal (Tablet) */}
      {detailFood && (
        <div
          className="pm-food-sheet-backdrop"
          onClick={() => setDetailFood(null)}
        >
          <div
            className="pm-food-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pm-food-sheet-head">
              <h2>{detailFood.title}</h2>
              <button
                type="button"
                className="pm-food-icon-btn"
                aria-label="Close"
                onClick={() => setDetailFood(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="pm-food-photo" style={{ height: 196, borderRadius: 14, marginBottom: 12 }}>
              {detailFood.image ? (
                <img src={resolveMediaUrl(detailFood.image)} alt={detailFood.title} />
              ) : (
                <Utensils size={40} style={{ opacity: 0.35 }} />
              )}
              <span className="pm-food-tag">{detailFood.tag || 'BEST SELLER'}</span>
              <span className="pm-food-rating">
                <Star size={13} fill="#ffc026" color="#ffc026" />
                {detailFood.rating ? Number(detailFood.rating).toFixed(1) : '4.9'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <strong className="pm-food-price" style={{ margin: 0 }}>
                {currency}
                {Number(detailFood.price || 0).toFixed(2)}
              </strong>
              <span className={`pm-food-pill ${isPublished(detailFood) ? '' : 'is-draft'}`}>
                {isPublished(detailFood) && <CheckCircle2 size={13} />}
                {isPublished(detailFood) ? 'Live on menu' : 'Unpublished'}
              </span>
            </div>

            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
              {detailFood.category}
              {detailFood.subcategory ? ` / ${detailFood.subcategory}` : ''}
            </div>
            <p style={{ fontSize: 13, color: 'var(--dim)', lineHeight: 1.5, margin: '0 0 10px' }}>
              {detailFood.description || 'Prepared fresh with premium quality ingredients.'}
            </p>
            <p style={{ fontSize: 12.5, color: 'var(--dim)', margin: '0 0 4px' }}>
              <strong>Sizes:</strong> {getPortionNames(detailFood)}
            </p>
            <p style={{ fontSize: 12.5, color: 'var(--dim)', margin: '0 0 14px' }}>
              <strong>Add-ons:</strong> {getAddonNames(detailFood)}
            </p>

            <button
              type="button"
              className="pm-food-sheet-btn is-primary"
              onClick={() => {
                const target = detailFood;
                setDetailFood(null);
                onEditFood && onEditFood(target);
              }}
            >
              <Pencil size={16} />
              <span>Edit Food</span>
            </button>
            <button
              type="button"
              className="pm-food-sheet-btn is-outline"
              onClick={() => {
                onToggleFoodStatus && onToggleFoodStatus(detailFood.id);
                setDetailFood(null);
              }}
            >
              {isPublished(detailFood) ? 'Unpublish' : 'Publish'}
            </button>
          </div>
        </div>
      )}

      {/* Fixed 5-Tab Bottom Navigation Bar — Identical to Dashboard */}
      <nav className="pm-dash-bottom-nav" aria-label="Quick access">
        <div>
          {bottomNavItems.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateTab && onNavigateTab(item.id)}
              >
                <span className="pm-dash-nav-icon">
                  <IconComp size={22} />
                  {item.badge ? <i className="pm-dash-nav-badge">{item.badge}</i> : null}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
