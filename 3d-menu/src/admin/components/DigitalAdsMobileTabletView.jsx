import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  Clock3,
  Eye,
  MousePointerClick,
  Users,
  Store,
  Tag,
  Bell,
  Image as ImageIcon,
  Plus,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CheckCircle2,
  Megaphone,
  X,
  Check,
  Send,
  Wallet,
  Globe,
  Info,
  Heart,
  Share2,
  UserPlus,
  BarChart3
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/mediaStorageService';
import { formatTime12h, getNowInDhaka } from '../super/notificationMarketingService';
import { formatShortPeriod } from '../super/digitalAdsRequestService';
import './digitalAdsMobileTablet.css';

const formatShortDate = (dateKey) => {
  if (!dateKey) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(`${dateKey}T00:00:00`));
  } catch {
    return String(dateKey);
  }
};

const formatSubmitted = (iso) => {
  if (!iso) return 'Draft (not submitted)';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 16);
  }
};

const getCampaignPillClass = (status) => {
  if (status === 'Running' || status === 'Sending' || status === 'Completed') return 'green';
  if (status === 'Scheduled' || status === 'Paused') return 'yellow';
  if (status === 'Cancelled') return 'warn';
  return '';
};

const getRequestPillClass = (status) => {
  if (status === 'Approved') return 'green';
  if (status === 'Pending Approval' || status === 'Awaiting Payment') return 'yellow';
  if (status === 'Rejected' || status === 'Cancelled') return 'warn';
  if (status === 'Changes Requested') return 'blue';
  return '';
};

export default function DigitalAdsMobileTabletView({
  isDark = false,
  isMobile = true,
  restaurantName = 'Restaurant',
  restaurantLogo = '',
  currency = '৳',
  loading = false,
  overview,
  campaignFilter,
  setCampaignFilter,
  filteredCampaigns = [],
  snapshotRange,
  setSnapshotRange,
  snapshotStats,
  activePublishedSliders = [],
  // Modals & state
  isRequestModalOpen,
  setIsRequestModalOpen,
  openRequestModal,
  handleCloseRequestModal,
  requestSuccessRecord,
  setRequestSuccessRecord,
  detailsCampaign,
  setDetailsCampaign,
  detailsRequest,
  setDetailsRequest,
  // Request Form State
  reqChannel,
  setReqChannel,
  selectedSliderIds,
  toggleSliderSelection,
  selectedOfferObjects,
  reqCampaignName,
  setReqCampaignName,
  reqStartDate,
  setReqStartDate,
  reqDurationDays,
  setReqDurationDays,
  reqDailyBudget,
  setReqDailyBudget,
  reqPricingMode,
  setReqPricingMode,
  reqPackageId,
  handleSelectPackage,
  activePackages = [],
  selectedPackage,
  customBudgetMetrics,
  minDailyBudget = 0,
  effectiveDurationDays,
  estimatedBudget,
  reqSendTime,
  setReqSendTime,
  notifAudienceType,
  setNotifAudienceType,
  setReqAudienceTarget,
  notifPackageId,
  setNotifPackageId,
  activeNotifPackages = [],
  selectedNotifPackage,
  notifWeeksList = [],
  notifWeekStart,
  setNotifWeekStart,
  notifWeekAvail = {},
  currentNotifWeekAvail,
  notifSelectedSlots = [],
  setNotifSelectedSlots,
  handleToggleNotifSlot,
  notifWeeklyUsage,
  notifAudienceCounts,
  notifFreeDailyLimit = 1,
  notifFreeDailyBlocked = false,
  reqNotes,
  setReqNotes,
  reqDirty = false,
  setReqDirty,
  reqError,
  setReqError,
  reqSubmitting,
  handleSubmitRequest,
  handleOwnerRespond
}) {
  const [tab, setTab] = useState(0); // 0=Overview, 1=Campaigns, 2=Requests
  const [campPage, setCampPage] = useState(0);
  const [wizardStep, setWizardStep] = useState(0);
  const [showMoreWeeks, setShowMoreWeeks] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const requestCloseModal = () => {
    if (reqDirty && !requestSuccessRecord && !reqSubmitting) {
      setShowDiscardConfirm(true);
      return;
    }
    setIsRequestModalOpen(false);
  };

  // Reset wizard step whenever the Request modal opens or switches channel
  useEffect(() => {
    if (isRequestModalOpen) {
      setWizardStep(0);
      setShowMoreWeeks(false);
    }
  }, [isRequestModalOpen, reqChannel]);

  useEffect(() => {
    setCampPage(0);
  }, [campaignFilter, isMobile]);

  const kpis = overview?.kpis || {};
  const allCampaigns = overview?.campaigns || [];
  const allRequests = overview?.requests || [];
  const pendingCount = Number(kpis.pendingRequests || allRequests.filter(r => r.status === 'Pending Approval').length || 0);
  const savedDraft = useMemo(
    () => allRequests.find(r => r.status === 'Draft') || null,
    [allRequests]
  );

  const rootClass = `pm-ads-mt ${isMobile ? 'is-mobile' : 'is-tablet'} ${isDark ? '' : 'is-light'}`;

  const renderStatusBadge = (status, isReq = false) => (
    <span className={`pm-ads-pill ${isReq ? getRequestPillClass(status) : getCampaignPillClass(status)}`}>
      {status}
    </span>
  );

  const renderCampaignCard = (c) => {
    const isNotif = c.channel === 'notification';
    const firstImg = c.selectedOffers?.[0]?.image;
    return (
      <div className="pm-ads-card pm-ads-camp" key={c.id}>
        <div className="pm-ads-r pm-ads-bt" style={{ alignItems: 'flex-start' }}>
          <div className="pm-ads-r" style={{ gap: 9 }}>
            {isNotif && firstImg ? (
              <img
                src={resolveMediaUrl(firstImg, '/Food.gif')}
                alt=""
                width="40"
                height="40"
                style={{ borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
              />
            ) : (
              <div className="pm-ads-icon">
                {isNotif ? <Bell size={18} /> : <Megaphone size={18} />}
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <b style={{ display: 'block', fontSize: 14, overflowWrap: 'anywhere' }}>{c.campaignName}</b>
              <small>{c.id} · {isNotif ? 'Notification' : 'More Offers'}</small>
            </div>
          </div>
          {renderStatusBadge(c.status, false)}
        </div>

        <div className="pm-ads-g pm-ads-c4 pm-ads-stats">
          <div className="pm-ads-stat">
            <small>{isNotif ? 'Sent' : 'Impressions'}</small>
            <b>{Number(c.primaryVolume || 0).toLocaleString('en-US')}</b>
          </div>
          <div className="pm-ads-stat">
            <small>Offer views</small>
            <b>{Number(c.offerViews || 0).toLocaleString('en-US')}</b>
          </div>
          <div className="pm-ads-stat">
            <small>Clicks</small>
            <b>{Number(c.clicks || 0).toLocaleString('en-US')}</b>
          </div>
          <div className="pm-ads-stat">
            <small>CTR</small>
            <b className="pm-ads-ctr">{c.ctr !== null && c.ctr !== undefined ? `${c.ctr}%` : '—'}</b>
          </div>
        </div>

        <div className="pm-ads-r pm-ads-bt pm-ads-bottom">
          <span className="pm-ads-r pm-ads-muted" style={{ gap: 5 }}>
            <CalendarDays size={14} />
            <span>{c.periodLabel || '—'}</span>
          </span>
          <button
            type="button"
            className="pm-ads-link"
            onClick={() => setDetailsCampaign(c)}
          >
            View details <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  };

  const renderRequestCard = (r) => {
    const isFree = r.channel === 'notification' && (r.audienceType === 'native' || Number(r.estimatedBudget || 0) === 0);
    return (
      <div className="pm-ads-card pm-ads-req" key={r.id}>
        <div className="pm-ads-r pm-ads-bt" style={{ alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 14, overflowWrap: 'anywhere' }}>{r.campaignName}</b>
            <small>{r.id} · {r.channel === 'more_offers' ? 'More Offers' : 'Notification'}</small>
          </div>
          {renderStatusBadge(r.status, true)}
        </div>

        {isMobile ? (
          <div className="pm-ads-muted" style={{ marginTop: 8 }}>
            Requested for {formatShortPeriod(r.preferredStartDate, r.preferredEndDate)}
          </div>
        ) : (
          <div className="pm-ads-line" style={{ borderTop: 0, padding: '10px 0 0' }}>
            <span>Requested period</span>
            <b>{formatShortPeriod(r.preferredStartDate, r.preferredEndDate)}</b>
          </div>
        )}

        <div className="pm-ads-r pm-ads-bt pm-ads-bottom">
          <div>
            <b style={{ fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>
              {isFree ? 'Free' : `${r.currency || currency}${Number(r.estimatedBudget || 0).toLocaleString('en-US')}`}
            </b>
            <small>{formatSubmitted(r.submittedAt)}</small>
          </div>
          <button
            type="button"
            className="pm-ads-link"
            onClick={() => setDetailsRequest(r)}
          >
            View details <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  };

  // ====== OVERVIEW TAB ======
  const renderOverview = () => {
    const kpiData = [
      { icon: Layers, label: 'Active ads', value: kpis.activeAds || 0, cls: '' },
      { icon: Clock3, label: 'Pending requests', value: pendingCount, cls: 'warm' },
      { icon: Eye, label: "Today's offer views", value: kpis.todayOfferViews || 0, cls: '' },
      { icon: MousePointerClick, label: "Today's ad clicks", value: kpis.todayAdClicks || 0, cls: '' },
      { icon: Users, label: 'Total reach', value: kpis.totalReach || 0, cls: '' },
      { icon: Store, label: 'Restaurants reached', value: kpis.restaurantsReached || 0, cls: '' }
    ];

    const channels = [
      {
        key: 'more_offers',
        icon: Tag,
        title: 'More Offers Ads',
        sub: "Reach other restaurants' guests",
        comingSoon: false
      },
      {
        key: 'notification',
        icon: Bell,
        title: 'Notification Ads',
        sub: 'Send offers to eligible followers',
        comingSoon: false
      },
      {
        key: 'banner',
        icon: ImageIcon,
        title: 'Banner Ads',
        sub: 'Promote your restaurant',
        comingSoon: true
      }
    ];

    const moreSnap = snapshotStats?.moreOffers || { views: 0, ctr: null };
    const notifSnap = snapshotStats?.notifications || { views: 0, ctr: null };

    return (
      <>
        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Performance overview</h2>
          <span className="pm-ads-pill green">● Live</span>
        </div>

        <div className={`pm-ads-card pm-ads-g ${isMobile ? 'pm-ads-c2' : 'pm-ads-c3'} pm-ads-kpis`}>
          {kpiData.map(item => {
            const Icon = item.icon;
            return (
              <div className="pm-ads-r" key={item.label}>
                <div className={`pm-ads-icon ${item.cls}`}>
                  <Icon size={17} />
                </div>
                <div className="pm-ads-metric">
                  <b>{Number(item.value).toLocaleString('en-US')}</b>
                  <small>{item.label}</small>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Ad channels</h2>
        </div>

        {isMobile ? (
          <div className="pm-ads-card pm-ads-channels">
            {channels.map(ch => {
              const Icon = ch.icon;
              return (
                <div className="pm-ads-r pm-ads-bt pm-ads-channel" key={ch.key}>
                  <div className="pm-ads-r" style={{ gap: 9 }}>
                    <div className={`pm-ads-icon ${ch.comingSoon ? 'gray' : ''}`}>
                      <Icon size={18} />
                    </div>
                    <div>
                      <b style={{ display: 'block', fontSize: 13.5 }}>{ch.title}</b>
                      <small style={{ fontSize: 11 }}>{ch.sub}</small>
                    </div>
                  </div>
                  {ch.comingSoon ? (
                    <span className="pm-ads-pill">Coming soon</span>
                  ) : (
                    <button
                      type="button"
                      className="pm-ads-btn outline"
                      onClick={() => openRequestModal(ch.key)}
                    >
                      Request Ad <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="pm-ads-g pm-ads-c3">
            {channels.map(ch => {
              const Icon = ch.icon;
              return (
                <div className="pm-ads-card pm-ads-channel-card" key={ch.key}>
                  <div className="pm-ads-r" style={{ alignItems: 'flex-start' }}>
                    <div className={`pm-ads-icon ${ch.comingSoon ? 'gray' : ''}`}>
                      <Icon size={18} />
                    </div>
                    <div>
                      <b style={{ display: 'block', fontSize: 14 }}>{ch.title}</b>
                      <small style={{ fontSize: 11.5 }}>{ch.sub}</small>
                    </div>
                  </div>
                  {ch.comingSoon ? (
                    <span className="pm-ads-pill" style={{ width: 'max-content' }}>Coming soon</span>
                  ) : (
                    <button
                      type="button"
                      className="pm-ads-btn outline"
                      style={{ width: 'max-content' }}
                      onClick={() => openRequestModal(ch.key)}
                    >
                      Request Ad <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Performance snapshot</h2>
          <select
            className="pm-ads-range"
            aria-label="Snapshot period"
            value={snapshotRange}
            onChange={(e) => setSnapshotRange(e.target.value)}
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="all">All time</option>
          </select>
        </div>

        <div className="pm-ads-g pm-ads-c2">
          <div className="pm-ads-card">
            <div className="pm-ads-r" style={{ gap: 6, fontWeight: 700, fontSize: 13 }}>
              <Tag size={15} style={{ color: 'var(--or)' }} />
              <span>More Offers</span>
            </div>
            <div className="pm-ads-r pm-ads-bt" style={{ marginTop: 8 }}>
              <div><span className="pm-ads-snap-num">{Number(moreSnap.views || 0).toLocaleString('en-US')}</span> <span className="pm-ads-muted">views</span></div>
              <span className="pm-ads-pill green">{moreSnap.ctr !== null ? `${moreSnap.ctr}%` : '—'} CTR</span>
            </div>
          </div>

          <div className="pm-ads-card">
            <div className="pm-ads-r" style={{ gap: 6, fontWeight: 700, fontSize: 13 }}>
              <Bell size={15} style={{ color: 'var(--or)' }} />
              <span>Notifications</span>
            </div>
            <div className="pm-ads-r pm-ads-bt" style={{ marginTop: 8 }}>
              <div><span className="pm-ads-snap-num">{Number(notifSnap.views || 0).toLocaleString('en-US')}</span> <span className="pm-ads-muted">views</span></div>
              <span className="pm-ads-pill green">{notifSnap.ctr !== null ? `${notifSnap.ctr}%` : '—'} CTR</span>
            </div>
          </div>
        </div>

        {!isMobile && allCampaigns.length > 0 && (
          <>
            <div className="pm-ads-r pm-ads-bt pm-ads-sec">
              <h2>Your ad campaigns</h2>
              <button type="button" className="pm-ads-link" onClick={() => setTab(1)}>
                View all {allCampaigns.length} <ArrowRight size={14} />
              </button>
            </div>
            <div className="pm-ads-g pm-ads-c2">
              {allCampaigns.slice(0, 2).map(renderCampaignCard)}
            </div>
          </>
        )}
      </>
    );
  };

  // ====== CAMPAIGNS TAB ======
  const renderCampaigns = () => {
    const types = ['All', 'Running', 'Scheduled', 'Completed'];
    const perPage = isMobile ? 4 : 6;
    const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / perPage));
    const safePage = Math.min(campPage, totalPages - 1);
    const start = safePage * perPage;
    const slice = filteredCampaigns.slice(start, start + perPage);

    return (
      <>
        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Your ad campaigns</h2>
          <span className="pm-ads-pill green">{filteredCampaigns.length} total</span>
        </div>

        <div className="pm-ads-tabs" style={{ marginBottom: 12 }}>
          {types.map(t => (
            <button
              key={t}
              type="button"
              className={campaignFilter === t ? 'on' : ''}
              onClick={() => setCampaignFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {loading && allCampaigns.length === 0 ? (
          <div className="pm-ads-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            Loading campaigns...
          </div>
        ) : slice.length === 0 ? (
          <div className="pm-ads-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            No {campaignFilter === 'All' ? '' : `${campaignFilter.toLowerCase()} `}campaigns found.
          </div>
        ) : (
          <>
            <div className={`pm-ads-g ${isMobile ? '' : 'pm-ads-c2'}`}>
              {slice.map(renderCampaignCard)}
            </div>
            {filteredCampaigns.length > perPage && (
              <div className="pm-ads-r pm-ads-bt" style={{ marginTop: 14 }}>
                <small>
                  {start + 1}–{Math.min(filteredCampaigns.length, start + perPage)} of {filteredCampaigns.length} campaigns
                </small>
                <div className="pm-ads-r" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="pm-ads-btn mini"
                    disabled={safePage === 0}
                    onClick={() => setCampPage(p => Math.max(0, p - 1))}
                    aria-label="Previous"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="pm-ads-pill">{safePage + 1} / {totalPages}</span>
                  <button
                    type="button"
                    className="pm-ads-btn mini"
                    disabled={safePage + 1 >= totalPages}
                    onClick={() => setCampPage(p => Math.min(totalPages - 1, p + 1))}
                    aria-label="Next"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </>
    );
  };

  // ====== REQUESTS TAB ======
  const renderRequests = () => {
    const approvedCount = allRequests.filter(r => r.status === 'Approved').length;
    return (
      <>
        {!isMobile && (
          <>
            <div className="pm-ads-r pm-ads-bt pm-ads-sec">
              <h2>Request overview</h2>
            </div>
            <div className="pm-ads-card pm-ads-g pm-ads-c3 pm-ads-kpis">
              <div className="pm-ads-r">
                <div className="pm-ads-icon"><ClipboardList size={18} /></div>
                <div className="pm-ads-metric">
                  <b>{allRequests.length}</b>
                  <small>Total requests</small>
                </div>
              </div>
              <div className="pm-ads-r">
                <div className="pm-ads-icon warm"><Clock3 size={18} /></div>
                <div className="pm-ads-metric">
                  <b>{pendingCount}</b>
                  <small>Pending approval</small>
                </div>
              </div>
              <div className="pm-ads-r">
                <div className="pm-ads-icon ok"><CheckCircle2 size={18} /></div>
                <div className="pm-ads-metric">
                  <b>{approvedCount}</b>
                  <small>Approved</small>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Recent ad requests</h2>
          <span className="pm-ads-pill">{allRequests.length} requests</span>
        </div>

        {allRequests.length === 0 ? (
          <div className="pm-ads-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            No ad requests yet. Tap &quot;Request New Ad&quot; to get started.
          </div>
        ) : (
          <div className="pm-ads-g">
            {allRequests.map(renderRequestCard)}
          </div>
        )}
      </>
    );
  };

  // ====== REQUEST NEW AD WIZARD HELPERS ======
  const isNotif = reqChannel === 'notification';
  const isPaidNotif = isNotif && notifAudienceType === 'paid';
  const freeLeft = Number(notifWeeklyUsage?.free?.available ?? 5);
  const freeLimit = Number(notifWeeklyUsage?.free?.limit ?? 5);
  const paidLeft = Number(notifWeeklyUsage?.paid?.available ?? 5);
  const paidLimit = Number(notifWeeklyUsage?.paid?.limit ?? 5);

  const selectedPerSend = Number(selectedNotifPackage?.audienceLimitPerSession || 0);
  const selectedSessions = Number(selectedNotifPackage?.sendingSessions || 1);
  const selectedTotalTarget = Number(
    selectedNotifPackage?.maxNotifications || (selectedPerSend * selectedSessions)
  );

  const stepLabels = isNotif
    ? (isPaidNotif ? ['Promotion', 'Package', 'Slots', 'Review'] : ['Promotion', 'Schedule', 'Review'])
    : ['Promotion', 'Budget', 'Review'];
  const lastStepIdx = stepLabels.length - 1;

  const renderChannelAndPromo = () => (
    <>
      <div className="pm-ads-sec" style={{ marginTop: 14 }}><h2>Choose ad channel</h2></div>
      <div className="pm-ads-g pm-ads-c3 pm-ads-choices-s3">
        <button
          type="button"
          className={`pm-ads-choice ${reqChannel === 'more_offers' ? 'selected' : ''}`}
          style={{ flexDirection: 'column', gap: 6 }}
          onClick={() => { setReqChannel('more_offers'); setReqError(''); setReqDirty(true); }}
        >
          <Tag size={18} style={{ color: 'var(--or)' }} />
          <div>
            <b style={{ display: 'block', fontSize: 13 }}>More Offers</b>
            <small style={{ fontSize: 11 }}>Other menus</small>
          </div>
          <span className="pm-ads-radio">{reqChannel === 'more_offers' && <Check size={11} strokeWidth={3} />}</span>
        </button>

        <button
          type="button"
          className={`pm-ads-choice ${reqChannel === 'notification' ? 'selected' : ''}`}
          style={{ flexDirection: 'column', gap: 6 }}
          onClick={() => { setReqChannel('notification'); setReqError(''); setReqDirty(true); }}
        >
          <Bell size={18} style={{ color: 'var(--or)' }} />
          <div>
            <b style={{ display: 'block', fontSize: 13 }}>Notification</b>
            <small style={{ fontSize: 11 }}>Send alerts</small>
          </div>
          <span className="pm-ads-radio">{reqChannel === 'notification' && <Check size={11} strokeWidth={3} />}</span>
        </button>

        <button
          type="button"
          className="pm-ads-choice dim"
          style={{ flexDirection: 'column', gap: 6 }}
          disabled
        >
          <ImageIcon size={18} />
          <div>
            <b style={{ display: 'block', fontSize: 13 }}>Banner Ads</b>
            <small style={{ fontSize: 11 }}>Coming soon</small>
          </div>
        </button>
      </div>

      <div className="pm-ads-sec"><h2>Select promotion</h2></div>
      {activePublishedSliders.length === 0 ? (
        <div className="pm-ads-card" style={{ color: 'var(--muted)', fontSize: 13 }}>
          No published Featured Special Sliders found. Publish one from Menu Builder first.
        </div>
      ) : (
        <div className="pm-ads-g pm-ads-c2 pm-ads-foods">
          {activePublishedSliders.map(s => {
            const on = selectedSliderIds.includes(String(s.id));
            return (
              <button
                key={s.id}
                type="button"
                className={`pm-ads-choice ${on ? 'selected' : ''}`}
                onClick={() => { toggleSliderSelection(s.id); setReqDirty(true); }}
              >
                <img
                  src={resolveMediaUrl(s.image, '/Food.gif')}
                  alt=""
                  width="42"
                  height="42"
                  style={{ borderRadius: 9, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ minWidth: 0, paddingRight: 18 }}>
                  <b style={{ display: 'block', fontSize: 13, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{s.title}</b>
                  <span className="pm-ads-food-price">{currency}{Number(s.price || 0).toLocaleString('en-US')}</span>
                </div>
                <span className="pm-ads-radio">{on && <Check size={11} strokeWidth={3} />}</span>
              </button>
            );
          })}
        </div>
      )}

      {!isNotif && (
        <div className="pm-ads-sec" style={{ marginTop: 22 }}><h2>Request details</h2></div>
      )}

      <div className="pm-ads-field">
        <label htmlFor="pm-mt-name">Campaign name *</label>
        <input
          id="pm-mt-name"
          className="pm-ads-input"
          type="text"
          maxLength={90}
          value={reqCampaignName}
          onChange={e => { setReqCampaignName(e.target.value); setReqDirty(true); }}
        />
      </div>

      {!isNotif && (
        <>
          <div className="pm-ads-field">
            <label htmlFor="pm-mt-start">Preferred start date *</label>
            <input
              id="pm-mt-start"
              className="pm-ads-input"
              type="date"
              min={getNowInDhaka().dateKey}
              value={reqStartDate}
              onChange={e => { setReqStartDate(e.target.value); setReqDirty(true); }}
            />
          </div>
          {isMobile && (
            <div className="pm-ads-callout">
              <Info size={16} style={{ color: 'var(--or)' }} />
              <span>Your offer will appear in More Offers on other restaurant menus after approval.</span>
            </div>
          )}
        </>
      )}
    </>
  );

  const renderNoteField = () => (
    <div className="pm-ads-field">
      <label htmlFor="pm-mt-note">Short note · Optional</label>
      <div className="pm-ads-textarea-wrap">
        <textarea
          id="pm-mt-note"
          className="pm-ads-input"
          rows={2}
          maxLength={200}
          placeholder="Add instructions…"
          value={reqNotes}
          onChange={e => { setReqNotes(e.target.value); setReqDirty(true); }}
        />
        <span className="pm-ads-textarea-count">{(reqNotes || '').length} / 200</span>
      </div>
    </div>
  );

  const renderMoreOffersBudget = () => (
    <>
      <div className="pm-ads-sec"><h2>Budget &amp; duration</h2></div>
      <div className="pm-ads-g pm-ads-c2">
        {activePackages.map(pkg => {
          const on = reqPricingMode === 'package' && String(reqPackageId) === String(pkg.id);
          const displayPkgName = String(pkg.name || '').replace(/\s+package$/i, '').trim() || pkg.name;
          return (
            <button
              key={pkg.id}
              type="button"
              className={`pm-ads-choice ${on ? 'selected' : ''}`}
              style={{ flexDirection: 'column', gap: 4 }}
              onClick={() => { handleSelectPackage(pkg); setReqDirty(true); }}
            >
              <b style={{ fontSize: 13.5, paddingRight: 22 }}>
                {displayPkgName} <span style={{ color: 'var(--or)' }}>{currency}{Number(pkg.price || 0).toLocaleString('en-US')}</span>
              </b>
              <small style={{ fontSize: 11 }}>
                {pkg.durationDays} days · {Number(pkg.impressionsLimit || 0).toLocaleString('en-US')} impressions
              </small>
              <span className="pm-ads-radio">{on && <Check size={11} strokeWidth={3} />}</span>
            </button>
          );
        })}
      </div>

      <div className={`pm-ads-card pm-ads-custom-card ${reqPricingMode === 'custom' ? 'selected' : ''}`} style={{ marginTop: 12 }}>
        <button
          type="button"
          className="pm-ads-r pm-ads-bt"
          style={{ width: '100%', background: 'none', border: 0, padding: 0, color: 'var(--or)', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
          onClick={() => { setReqPricingMode('custom'); setReqError(''); setReqDirty(true); }}
        >
          <span className="pm-ads-r" style={{ gap: 7 }}><Wallet size={17} /> Custom budget</span>
          <span className="pm-ads-radio" style={{ position: 'static', background: reqPricingMode === 'custom' ? '#ff7623' : undefined, borderColor: reqPricingMode === 'custom' ? '#ff7623' : undefined }}>
            {reqPricingMode === 'custom' && <Check size={11} strokeWidth={3} />}
          </span>
        </button>

        {reqPricingMode === 'custom' && (
          <>
            <div className="pm-ads-g pm-ads-c2" style={{ marginTop: 14 }}>
              <div>
                <label htmlFor="pm-mt-daily">Daily budget ({currency})</label>
                <input
                  id="pm-mt-daily"
                  className="pm-ads-input"
                  type="number"
                  min={minDailyBudget || 0}
                  value={reqDailyBudget}
                  onChange={e => { setReqDailyBudget(e.target.value); setReqDirty(true); }}
                />
              </div>
              <div>
                <label htmlFor="pm-mt-days">Duration</label>
                <select
                  id="pm-mt-days"
                  className="pm-ads-input"
                  value={reqDurationDays}
                  onChange={e => { setReqDurationDays(Number(e.target.value)); setReqDirty(true); }}
                >
                  {[3, 5, 7, 10, 15, 30].map(d => (
                    <option key={d} value={d}>{d} days</option>
                  ))}
                </select>
              </div>
            </div>
            {minDailyBudget > 0 && (
              <small style={{ marginTop: 8 }}>Minimum {currency}{minDailyBudget.toLocaleString('en-US')} per day</small>
            )}
            <div className="pm-ads-r pm-ads-bt pm-ads-custom-est">
              <div>
                <b style={{ fontSize: 17 }}>Up to {Number(customBudgetMetrics?.totalImpressions || 0).toLocaleString('en-US')}</b>
                <small>Est. impressions</small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <b style={{ fontSize: 18, color: 'var(--or)' }}>{currency}{Number(customBudgetMetrics?.totalFee || 0).toLocaleString('en-US')}</b>
                <small>Total fee</small>
              </div>
            </div>
          </>
        )}
      </div>

      {renderNoteField()}
    </>
  );

  const renderAudienceChoice = () => (
    <>
      <div className="pm-ads-sec"><h2>Audience</h2></div>
      <div className={`pm-ads-g ${isMobile ? '' : 'pm-ads-c2'}`}>
        <button
          type="button"
          className={`pm-ads-choice ${notifAudienceType === 'native' ? 'selected' : ''}`}
          onClick={() => {
            setNotifAudienceType('native');
            setReqAudienceTarget('native');
            setReqError('');
            setReqDirty(true);
          }}
        >
          <Users size={19} style={{ color: 'var(--or)', flexShrink: 0, marginTop: 2 }} />
          <div style={{ paddingRight: 20 }}>
            <div className="pm-ads-r" style={{ gap: 6, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13.5 }}>Your Followers</b>
              <span className="pm-ads-pill green">Free</span>
            </div>
            <small>
              {Number(notifAudienceCounts?.native || 0).toLocaleString('en-US')} eligible · {freeLeft} of {freeLimit} sends left
            </small>
          </div>
          <span className="pm-ads-radio">{notifAudienceType === 'native' && <Check size={11} strokeWidth={3} />}</span>
        </button>

        <button
          type="button"
          className={`pm-ads-choice ${notifAudienceType === 'paid' ? 'selected' : ''}`}
          onClick={() => {
            setNotifAudienceType('paid');
            setReqAudienceTarget('all');
            setReqError('');
            setReqDirty(true);
          }}
        >
          <Globe size={19} style={{ color: 'var(--or)', flexShrink: 0, marginTop: 2 }} />
          <div style={{ paddingRight: 20 }}>
            <div className="pm-ads-r" style={{ gap: 6, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13.5 }}>Paid Notification Ads</b>
              <span className="pm-ads-pill yellow">Paid</span>
            </div>
            <small>
              Total Platform Audience Targeted<br />
              {paidLeft} of {paidLimit} sends left
            </small>
          </div>
          <span className="pm-ads-radio">{notifAudienceType === 'paid' && <Check size={11} strokeWidth={3} />}</span>
        </button>
      </div>
      <small style={{ marginTop: 6 }}>Weekly allowance resets every Saturday.</small>
    </>
  );

  const renderFreeSchedule = () => (
    <>
      <div className="pm-ads-g pm-ads-c2" style={{ marginTop: 14 }}>
        <div>
          <label htmlFor="pm-mt-send-date">Sending date *</label>
          <input
            id="pm-mt-send-date"
            className="pm-ads-input"
            type="date"
            min={getNowInDhaka().dateKey}
            value={reqStartDate}
            onChange={e => { setReqStartDate(e.target.value); setReqDirty(true); }}
          />
        </div>
        <div>
          <label htmlFor="pm-mt-send-time">Send time *</label>
          <input
            id="pm-mt-send-time"
            className="pm-ads-input"
            type="time"
            value={reqSendTime}
            onChange={e => { setReqSendTime(e.target.value); setReqDirty(true); }}
          />
        </div>
      </div>
      <small style={{ marginTop: 6 }}>Asia/Dhaka · Max {notifFreeDailyLimit} free send/day</small>
      {notifFreeDailyBlocked && (
        <div className="pm-ads-err">
          Daily free sending limit ({notifFreeDailyLimit} session/day) already used for {reqStartDate}. Please choose another day.
        </div>
      )}
    </>
  );

  const renderPaidPackage = () => {
    const visibleWeeks = showMoreWeeks ? notifWeeksList : notifWeeksList.slice(0, 2);
    return (
      <>
        <div className="pm-ads-sec"><h2>Notification package</h2></div>
        <div className="pm-ads-g pm-ads-c2">
          {activeNotifPackages.map(pkg => {
            const on = selectedNotifPackage?.id === pkg.id;
            const nSessions = Number(pkg.sendingSessions || 1);
            const perSend = Number(pkg.audienceLimitPerSession || 0);
            return (
              <button
                key={pkg.id}
                type="button"
                className={`pm-ads-choice ${on ? 'selected' : ''}`}
                style={{ flexDirection: 'column', gap: 4 }}
                onClick={() => {
                  setNotifPackageId(pkg.id);
                  setNotifSelectedSlots(prev => prev.slice(0, nSessions));
                  setReqError('');
                  setReqDirty(true);
                }}
              >
                <b style={{ fontSize: 13.5, paddingRight: 18 }}>
                  {pkg.name} <span style={{ color: 'var(--or)' }}>{currency}{Number(pkg.maxBudget ?? pkg.price ?? 0).toLocaleString('en-US')}</span>
                </b>
                <small style={{ fontSize: 11, lineHeight: 1.45 }}>
                  {nSessions} Notification {nSessions === 1 ? 'Send' : 'Sends'}/Week<br />
                  Up to {perSend.toLocaleString('en-US')} Notifications Per Send
                </small>
                <span className="pm-ads-radio">{on && <Check size={11} strokeWidth={3} />}</span>
              </button>
            );
          })}
        </div>

        <div className="pm-ads-r pm-ads-bt pm-ads-sec">
          <h2>Select week</h2>
          {notifWeeksList.length > 2 && (
            <button
              type="button"
              className="pm-ads-link"
              onClick={() => setShowMoreWeeks(p => !p)}
            >
              {showMoreWeeks ? 'Fewer weeks' : 'More weeks'}
            </button>
          )}
        </div>

        <div className="pm-ads-g pm-ads-c2">
          {visibleWeeks.map(w => {
            const avail = notifWeekAvail[w.weekStart]?.availableCount ?? 0;
            const on = notifWeekStart === w.weekStart;
            return (
              <button
                key={w.weekStart}
                type="button"
                className={`pm-ads-choice ${on ? 'selected' : ''}`}
                style={{ flexDirection: 'column', gap: 2 }}
                onClick={() => {
                  setNotifWeekStart(w.weekStart);
                  setNotifSelectedSlots([]);
                  setReqError('');
                  setReqDirty(true);
                }}
              >
                <b style={{ fontSize: 12.5, paddingRight: 18 }}>{w.label}</b>
                <small>{avail} slots available</small>
                <span className="pm-ads-radio">{on && <Check size={11} strokeWidth={3} />}</span>
              </button>
            );
          })}
        </div>

        <div className="pm-ads-callout">
          <Info size={16} style={{ color: 'var(--or)' }} />
          <span>Choose a week with at least {selectedSessions} available {selectedSessions === 1 ? 'slot' : 'slots'}.</span>
        </div>
      </>
    );
  };

  const renderPaidSlots = () => (
    <>
      {selectedNotifPackage && (
        <div className="pm-ads-compact-bar">
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 13.5 }}>
              {selectedNotifPackage.name} · {currency}{Number(estimatedBudget || 0).toLocaleString('en-US')}
            </b>
            <small>{currentNotifWeekAvail?.label || '—'}</small>
          </div>
          <span className="pm-ads-pill yellow">
            {selectedSessions} {selectedSessions === 1 ? 'send' : 'sends'}
          </span>
        </div>
      )}

      <div className="pm-ads-r pm-ads-bt pm-ads-sec">
        <h2>Choose sending slots</h2>
        <span className="pm-ads-pill yellow">
          {notifSelectedSlots.length} of {selectedSessions} selected
        </span>
      </div>

      <div className="pm-ads-card">
        <small style={{ marginBottom: 8 }}>Asia/Dhaka · Tap again to deselect.</small>
        {(!currentNotifWeekAvail?.days || currentNotifWeekAvail.days.length === 0) ? (
          <div style={{ padding: '18px 0', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
            Loading available slots...
          </div>
        ) : (
          currentNotifWeekAvail.days.map(day => (
            <div className="pm-ads-slotrow" key={day.dateKey}>
              <div>
                <b style={{ display: 'block', fontSize: 13 }}>{day.dayShort}</b>
                <small>{day.dayLabel}</small>
              </div>
              {(day.slots || []).map(slot => {
                const isOn = notifSelectedSlots.includes(slot.slotId);
                const isAvail = slot.status === 'Available';
                const isBooked = slot.status === 'Booked' || slot.status === 'Reserved';
                const isBookedPast = isBooked && Boolean(slot.isPast);
                const cls = isOn ? 'on' : isBookedPast ? 'old' : isBooked ? 'taken' : slot.status === 'Past' ? 'past' : '';
                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    disabled={!isAvail && !isOn}
                    className={`pm-ads-slot ${cls}`}
                    onClick={() => handleToggleNotifSlot(slot)}
                  >
                    {isOn && <Check size={13} />}
                    <span>{slot.timeLabel}</span>
                  </button>
                );
              })}
            </div>
          ))
        )}
        <div className="pm-ads-key">
          <span><i style={{ background: '#91a8c9' }} />Available</span>
          <span><i style={{ background: '#ff711e' }} />Selected</span>
          <span><i style={{ background: '#21bd91' }} />Booked</span>
          <span><i style={{ background: '#6875e3' }} />Booked (past)</span>
          <span><i style={{ background: '#f45472' }} />Time passed</span>
        </div>
      </div>
    </>
  );

  const renderSummaryCard = () => (
    <div className="pm-ads-card" style={{ marginTop: 14 }}>
      <div className="pm-ads-r" style={{ gap: 7, marginBottom: 10 }}>
        <ClipboardList size={18} style={{ color: 'var(--or)' }} />
        <h2>Request summary</h2>
      </div>

      <div className="pm-ads-line">
        <span>Selected channel</span>
        <b>{isNotif ? 'Notification Ad' : 'More Offers Ad'}</b>
      </div>

      {reqCampaignName.trim() && (
        <div className="pm-ads-line">
          <span>Campaign</span>
          <b>{reqCampaignName.trim()}</b>
        </div>
      )}

      {selectedOfferObjects.map(o => (
        <div className="pm-ads-r" style={{ padding: '8px 0', borderTop: '1px solid var(--st)' }} key={o.id}>
          <img
            src={resolveMediaUrl(o.image, '/Food.gif')}
            alt=""
            width="40"
            height="40"
            style={{ borderRadius: 9, objectFit: 'cover', flexShrink: 0 }}
          />
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 13 }}>{o.title}</b>
            <small>{currency}{Number(o.price || 0).toLocaleString('en-US')} · Featured offer</small>
          </div>
        </div>
      ))}

      {!isNotif ? (
        <>
          <div className="pm-ads-line">
            <span>Start date</span>
            <b>{formatShortDate(reqStartDate)}</b>
          </div>
          <div className="pm-ads-line">
            <span>Duration</span>
            <b>{effectiveDurationDays} days</b>
          </div>
          <div className="pm-ads-line">
            <span>{reqPricingMode === 'package' && selectedPackage ? 'Package' : 'Daily budget'}</span>
            <b>{reqPricingMode === 'package' && selectedPackage ? selectedPackage.name : `${currency}${Number(reqDailyBudget || 0).toLocaleString('en-US')}`}</b>
          </div>
          <div className="pm-ads-line">
            <span>Est. impressions</span>
            <b>Up to {Number(selectedPackage?.impressionsLimit ?? customBudgetMetrics?.totalImpressions ?? 0).toLocaleString('en-US')}</b>
          </div>
        </>
      ) : (
        <>
          <div className="pm-ads-line">
            <span>Audience</span>
            <b>{isPaidNotif ? 'Total Platform Audience' : 'Your Followers'}</b>
          </div>
          {isPaidNotif ? (
            <>
              <div className="pm-ads-line">
                <span>Package</span>
                <b>{selectedNotifPackage?.name || '—'}</b>
              </div>
              <div className="pm-ads-line">
                <span>Week</span>
                <b>{currentNotifWeekAvail?.label || '—'}</b>
              </div>
              <div className="pm-ads-line">
                <span>Sending sessions</span>
                <b>{selectedSessions} paid {selectedSessions === 1 ? 'send' : 'sends'}</b>
              </div>
              <div className="pm-ads-line">
                <span>Selected slots</span>
                <b>{notifSelectedSlots.length} of {selectedSessions} selected</b>
              </div>
              <div className="pm-ads-line">
                <span>Total Estimated Notifications</span>
                <b>{selectedTotalTarget.toLocaleString('en-US')}</b>
              </div>
              <small style={{ marginTop: 2, marginBottom: 8, lineHeight: 1.45 }}>
                Up to {selectedPerSend.toLocaleString('en-US')} Notifications Per Send · Total Platform Audience Target {selectedTotalTarget.toLocaleString('en-US')}
              </small>
            </>
          ) : (
            <>
              <div className="pm-ads-line">
                <span>Sending sessions</span>
                <b>1 free send</b>
              </div>
              <div className="pm-ads-line">
                <span>Sending date</span>
                <b>{formatShortDate(reqStartDate)}</b>
              </div>
              <div className="pm-ads-line">
                <span>Send time</span>
                <b>{formatTime12h(reqSendTime)}</b>
              </div>
              <div className="pm-ads-line">
                <span>Total Estimated Notifications</span>
                <b>{Number(notifAudienceCounts?.native || 0).toLocaleString('en-US')}</b>
              </div>
            </>
          )}
        </>
      )}

      <div className="pm-ads-line">
        <span>{isPaidNotif ? 'Maximum budget' : 'Campaign fee'}</span>
        <b style={{ fontSize: 17, color: 'var(--or)' }}>{currency}{Number(estimatedBudget || 0).toLocaleString('en-US')}</b>
      </div>

      <div className="pm-ads-line">
        <span>Status</span>
        {(() => {
          const incomplete =
            !selectedOfferObjects.length ||
            !reqCampaignName.trim() ||
            (isPaidNotif && notifSelectedSlots.length !== selectedSessions) ||
            (isNotif && !isPaidNotif && notifFreeDailyBlocked);
          return (
            <span className={`pm-ads-pill ${incomplete ? 'yellow' : 'green'}`}>
              {incomplete ? 'Incomplete' : 'Ready to submit'}
            </span>
          );
        })()}
      </div>
    </div>
  );

  const renderHowItWorksCard = () => (
    <div className="pm-ads-card" style={{ marginTop: 12 }}>
      <div className="pm-ads-r" style={{ gap: 7, marginBottom: 4 }}>
        <Info size={16} style={{ color: 'var(--or)' }} />
        <b style={{ fontSize: 14 }}>How it works</b>
      </div>
      {[
        ['Send request', 'Submit your campaign details.'],
        ['PhoneMenu review', 'Our team reviews your request.'],
        ['Campaign goes live', 'Your ad runs once approved.']
      ].map(([titleText, subText], i) => (
        <div className="pm-ads-how-row" key={titleText}>
          <span className="pm-ads-how-step">{i + 1}</span>
          <div>
            <b style={{ display: 'block', fontSize: 13.5 }}>{titleText}</b>
            <p className="pm-ads-how-sub">{subText}</p>
          </div>
        </div>
      ))}
    </div>
  );

  // ====== MAIN VIEW ======
  return (
    <div className={rootClass} style={{ marginBottom: isMobile ? 76 : 0 }}>
      {/* 3-Tab Nav (uses Restaurant Panel's own Top Bar above; no duplicate header bar) */}
      <div className="pm-ads-r pm-ads-bt pm-ads-tabs pm-ads-nav" style={{ paddingRight: !isMobile ? 16 : undefined }}>
        <div className="pm-ads-r" style={{ gap: isMobile ? 0 : 8, flex: isMobile ? 1 : 'none' }}>
          <button type="button" className={tab === 0 ? 'on' : ''} onClick={() => setTab(0)}>Overview</button>
          <button type="button" className={tab === 1 ? 'on' : ''} onClick={() => setTab(1)}>Campaigns</button>
          <button type="button" className={tab === 2 ? 'on' : ''} onClick={() => setTab(2)}>
            Requests {pendingCount > 0 && <em>{pendingCount}</em>}
          </button>
        </div>

        {!isMobile && (
          <div className="pm-ads-r" style={{ gap: 10 }}>
            <span className="pm-ads-r pm-ads-muted" style={{ gap: 5 }}>
              <Clock3 size={14} /> Asia/Dhaka
            </span>
            <button
              type="button"
              className="pm-ads-btn cta"
              style={{ minHeight: 36, fontSize: 13, padding: '0 14px' }}
              onClick={() => openRequestModal('more_offers')}
            >
              <Plus size={15} /> Request New Ad
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="pm-ads-body">
        {savedDraft && (
          <div className="pm-ads-card pm-ads-r pm-ads-bt pm-ads-draft-bar">
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 13 }}>Saved draft</b>
              <small>{savedDraft.campaignName || 'Untitled'}</small>
            </div>
            <button
              type="button"
              className="pm-ads-btn mini"
              onClick={() => openRequestModal(savedDraft.channel || 'more_offers', savedDraft)}
            >
              Resume
            </button>
          </div>
        )}

        {tab === 0 && renderOverview()}
        {tab === 1 && renderCampaigns()}
        {tab === 2 && renderRequests()}
      </div>

      {/* Mobile Sticky Bottom CTA */}
      {isMobile && (
        <div className={`pm-ads-mobile-cta-bar ${isDark ? '' : 'is-light'}`}>
          <button
            type="button"
            className="pm-ads-btn cta full"
            onClick={() => openRequestModal('more_offers')}
          >
            <Plus size={17} /> Request New Ad
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 1: REQUEST NEW AD (Mobile Stepped Wizard / Tablet 2-Column)  */}
      {/* ================================================================= */}
      {isRequestModalOpen && (
        <div className={`pm-ads-mt-overlay ${isMobile ? 'is-mobile' : ''}`} onClick={requestCloseModal}>
          <div
            className={`pm-ads-mt-modal ${rootClass} ${isMobile ? 'is-mobile' : ''}`}
            style={{ border: isMobile ? 0 : undefined }}
            onClick={e => e.stopPropagation()}
          >
            <div className="pm-ads-r pm-ads-bt pm-ads-heading">
              <div className="pm-ads-r">
                <div className="pm-ads-icon">{isNotif ? <Bell size={18} /> : <Megaphone size={18} />}</div>
                <h1>Request New Ad</h1>
              </div>
              <button
                type="button"
                className="pm-ads-btn square"
                aria-label="Close"
                onClick={requestCloseModal}
              >
                <X size={18} />
              </button>
            </div>

            {requestSuccessRecord ? (
              <div className="pm-ads-work" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 12, paddingTop: 32 }}>
                <div className="pm-ads-icon ok" style={{ width: 56, height: 56, borderRadius: 16 }}>
                  <CheckCircle2 size={28} />
                </div>
                <h2>Request submitted!</h2>
                <small style={{ maxWidth: 320, fontSize: 13 }}>
                  Your request <b>{requestSuccessRecord.id}</b> has been sent for review. You can track its status in the Requests tab.
                </small>
                <button
                  type="button"
                  className="pm-ads-btn cta"
                  style={{ marginTop: 8, minWidth: 160 }}
                  onClick={() => {
                    setRequestSuccessRecord(null);
                    setIsRequestModalOpen(false);
                    setTab(2);
                  }}
                >
                  View Requests
                </button>
              </div>
            ) : (
              <>
                {isMobile && (
                  <div className="pm-ads-r pm-ads-steps">
                    {stepLabels.map((lbl, idx) => (
                      <div
                        key={lbl}
                        className={`pm-ads-step-item ${idx === wizardStep ? 'active' : idx < wizardStep ? 'done' : ''}`}
                      >
                        <span className="pm-ads-step-dot">
                          {idx < wizardStep ? <Check size={12} strokeWidth={3} /> : idx + 1}
                        </span>
                        <span>{lbl}</span>
                      </div>
                    ))}
                  </div>
                )}

                {isMobile ? (
                  <div className="pm-ads-work">
                    {reqError && <div className="pm-ads-err" role="alert">{reqError}</div>}
                    {!isNotif ? (
                      <>
                        {wizardStep === 0 && renderChannelAndPromo()}
                        {wizardStep === 1 && renderMoreOffersBudget()}
                        {wizardStep === 2 && (
                          <>
                            {renderSummaryCard()}
                            {renderHowItWorksCard()}
                          </>
                        )}
                      </>
                    ) : !isPaidNotif ? (
                      <>
                        {wizardStep === 0 && (
                          <>
                            {renderChannelAndPromo()}
                            {renderAudienceChoice()}
                          </>
                        )}
                        {wizardStep === 1 && (
                          <>
                            <div className="pm-ads-sec"><h2>Schedule notification</h2></div>
                            <div className="pm-ads-card">
                              <div className="pm-ads-r">
                                <div className="pm-ads-icon"><Users size={18} /></div>
                                <div>
                                  <b style={{ display: 'block', fontSize: 14 }}>Your Followers</b>
                                  <small>{Number(notifAudienceCounts?.native || 0).toLocaleString('en-US')} eligible · Free</small>
                                </div>
                              </div>
                            </div>
                            {renderFreeSchedule()}
                            {renderNoteField()}
                          </>
                        )}
                        {wizardStep === 2 && (
                          <>
                            {renderSummaryCard()}
                            {renderHowItWorksCard()}
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        {wizardStep === 0 && (
                          <>
                            {renderChannelAndPromo()}
                            {renderAudienceChoice()}
                          </>
                        )}
                        {wizardStep === 1 && renderPaidPackage()}
                        {wizardStep === 2 && (
                          <>
                            {renderPaidSlots()}
                            {renderNoteField()}
                          </>
                        )}
                        {wizardStep === 3 && (
                          <>
                            {renderSummaryCard()}
                            {renderHowItWorksCard()}
                          </>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="pm-ads-columns">
                    <div className="pm-ads-work">
                      {reqError && <div className="pm-ads-err" role="alert">{reqError}</div>}
                      {renderChannelAndPromo()}
                      {isNotif ? (
                        <>
                          {renderAudienceChoice()}
                          {isPaidNotif ? (
                            <>
                              {renderPaidPackage()}
                              {renderPaidSlots()}
                            </>
                          ) : (
                            renderFreeSchedule()
                          )}
                          {renderNoteField()}
                        </>
                      ) : (
                        renderMoreOffersBudget()
                      )}
                    </div>
                    <div className="pm-ads-aside">
                      {renderSummaryCard()}
                      {renderHowItWorksCard()}
                    </div>
                  </div>
                )}

                <div className="pm-ads-footer">
                  {isMobile ? (
                    <>
                      {wizardStep > 0 && (
                        <button type="button" className="pm-ads-btn" onClick={() => setWizardStep(s => Math.max(0, s - 1))}>
                          Back
                        </button>
                      )}
                      {(!isNotif && wizardStep === 1) ? null : (
                        <button
                          type="button"
                          className="pm-ads-btn"
                          disabled={reqSubmitting}
                          onClick={() => handleSubmitRequest('draft')}
                        >
                          Save draft
                        </button>
                      )}
                      {wizardStep < lastStepIdx ? (
                        <button
                          type="button"
                          className="pm-ads-btn cta"
                          onClick={() => {
                            if (wizardStep === 0 && !selectedOfferObjects.length) {
                              setReqError('Please select at least one promotion.');
                              return;
                            }
                            if (wizardStep === 0 && !reqCampaignName.trim()) {
                              setReqError('Please enter a campaign name.');
                              return;
                            }
                            setReqError('');
                            setWizardStep(s => Math.min(lastStepIdx, s + 1));
                          }}
                        >
                          {!isNotif && wizardStep === 1 ? 'Review request' : wizardStep === lastStepIdx - 1 ? 'Review' : 'Continue'} <ArrowRight size={15} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="pm-ads-btn cta"
                          disabled={reqSubmitting}
                          onClick={() => handleSubmitRequest('submit')}
                        >
                          <Send size={15} /> {reqSubmitting ? 'Sending...' : 'Send request'}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button type="button" className="pm-ads-btn" onClick={requestCloseModal}>Cancel</button>
                      <button type="button" className="pm-ads-btn" disabled={reqSubmitting} onClick={() => handleSubmitRequest('draft')}>
                        Save draft
                      </button>
                      <button type="button" className="pm-ads-btn cta" disabled={reqSubmitting} onClick={() => handleSubmitRequest('submit')}>
                        <Send size={15} /> {reqSubmitting ? 'Sending...' : 'Send request'}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: AD PERFORMANCE REPORT                                     */}
      {/* ================================================================= */}
      {detailsCampaign && (() => {
        const isNotifCamp = detailsCampaign.channel === 'notification';
        const series = (detailsCampaign.analytics?.dailySeries || []).slice(-10);
        const maxVal = Math.max(1, ...series.map(d => Math.max(d.impressions || 0, d.views || 0, d.likes || 0, d.shares || 0)));
        const places = detailsCampaign.analytics?.whereAppeared || [];
        return (
          <div className={`pm-ads-mt-overlay ${isMobile ? 'is-mobile' : ''}`} onClick={() => setDetailsCampaign(null)}>
            <div className={`pm-ads-mt-modal is-report ${rootClass} ${isMobile ? 'is-mobile' : ''}`} onClick={e => e.stopPropagation()}>
              <div className="pm-ads-r pm-ads-bt pm-ads-heading">
                <div className="pm-ads-r">
                  <div className="pm-ads-icon"><BarChart3 size={18} /></div>
                  <h1>Ad Performance</h1>
                </div>
                <button type="button" className="pm-ads-btn square" aria-label="Close" onClick={() => setDetailsCampaign(null)}>
                  <X size={18} />
                </button>
              </div>

              <div className="pm-ads-work">
                <div className="pm-ads-r pm-ads-bt" style={{ margin: '16px 0 12px' }}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ display: 'block', fontSize: 17, overflowWrap: 'anywhere' }}>{detailsCampaign.campaignName}</b>
                    <small>{isNotifCamp ? 'Notification' : 'More Offers'} · {detailsCampaign.id}</small>
                  </div>
                  {renderStatusBadge(detailsCampaign.status, false)}
                </div>

                <div className="pm-ads-card">
                  <div className="pm-ads-g pm-ads-c4" style={{ marginBottom: 12 }}>
                    <div className="pm-ads-stat">
                      <small>{isNotifCamp ? 'Sent' : 'Impressions'}</small>
                      <b>{Number(detailsCampaign.primaryVolume || 0).toLocaleString('en-US')}</b>
                    </div>
                    <div className="pm-ads-stat">
                      <small>Clicks</small>
                      <b>{Number(detailsCampaign.clicks || 0).toLocaleString('en-US')}</b>
                    </div>
                    <div className="pm-ads-stat">
                      <small>Offer views</small>
                      <b>{Number(detailsCampaign.offerViews || 0).toLocaleString('en-US')}</b>
                    </div>
                    <div className="pm-ads-stat">
                      <small>CTR</small>
                      <b className="pm-ads-ctr">{detailsCampaign.ctr !== null ? `${detailsCampaign.ctr}%` : '—'}</b>
                    </div>
                  </div>

                  {!isNotifCamp && (
                    <div className="pm-ads-g pm-ads-c3" style={{ borderTop: '1px solid var(--st)', paddingTop: 12 }}>
                      <div className="pm-ads-soc">
                        <Heart size={16} style={{ color: '#ff6281' }} />
                        <div><b>{Number(detailsCampaign.likes || 0).toLocaleString('en-US')}</b><small>Likes</small></div>
                      </div>
                      <div className="pm-ads-soc">
                        <Share2 size={16} style={{ color: '#59bfff' }} />
                        <div><b>{Number(detailsCampaign.shares || 0).toLocaleString('en-US')}</b><small>Shares</small></div>
                      </div>
                      <div className="pm-ads-soc">
                        <UserPlus size={16} style={{ color: '#ffbf4d' }} />
                        <div><b>{Number(detailsCampaign.follows || 0).toLocaleString('en-US')}</b><small>New followers</small></div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pm-ads-card" style={{ marginTop: 12 }}>
                  <b style={{ display: 'block', fontSize: 14 }}>Performance over time</b>
                  <div className="pm-ads-r" style={{ flexWrap: 'wrap', gap: 10, marginTop: 10, fontSize: 11, color: 'var(--muted)' }}>
                    <span className="pm-ads-r" style={{ gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff812f', display: 'inline-block' }} />{isNotifCamp ? 'Sent' : 'Impressions'}</span>
                    <span className="pm-ads-r" style={{ gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: '#21c9a0', display: 'inline-block' }} />Offer views</span>
                    {!isNotifCamp && (
                      <>
                        <span className="pm-ads-r" style={{ gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: '#fa5172', display: 'inline-block' }} />Likes</span>
                        <span className="pm-ads-r" style={{ gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: '#42b4fd', display: 'inline-block' }} />Shares</span>
                      </>
                    )}
                  </div>
                  {series.length === 0 ? (
                    <small style={{ padding: '20px 0', textAlign: 'center' }}>No daily delivery activity yet.</small>
                  ) : (
                    <div className="pm-ads-plot">
                      {series.map(d => (
                        <div className="pm-ads-day" key={d.dateKey}>
                          <div className="pm-ads-bars">
                            <div style={{ height: `${Math.max(d.impressions > 0 ? 6 : 0, Math.round(((d.impressions || 0) / maxVal) * 100))}%`, background: '#ff812f' }} />
                            <div style={{ height: `${Math.max(d.views > 0 ? 6 : 0, Math.round(((d.views || 0) / maxVal) * 100))}%`, background: '#21c9a0' }} />
                            {!isNotifCamp && (
                              <>
                                <div style={{ height: `${Math.max((d.likes || 0) > 0 ? 6 : 0, Math.round(((d.likes || 0) / maxVal) * 100))}%`, background: '#fa5172' }} />
                                <div style={{ height: `${Math.max((d.shares || 0) > 0 ? 6 : 0, Math.round(((d.shares || 0) / maxVal) * 100))}%`, background: '#42b4fd' }} />
                              </>
                            )}
                          </div>
                          <small style={{ fontSize: 10 }}>{d.label}</small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {!isNotifCamp && places.length > 0 && (
                  <div className="pm-ads-card" style={{ marginTop: 12 }}>
                    <b style={{ display: 'block', fontSize: 14, marginBottom: 6 }}>Where your ad appeared</b>
                    <div className="pm-ads-tr" style={{ color: 'var(--muted)', fontWeight: 700 }}>
                      <div>Restaurant</div><div>Impr.</div><div>Views</div><div>Likes</div><div>Shares</div>
                    </div>
                    {places.map(p => (
                      <div className="pm-ads-tr" key={p.restaurantId}>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div>{Number(p.impressions || 0).toLocaleString('en-US')}</div>
                        <div>{Number(p.views || 0).toLocaleString('en-US')}</div>
                        <div>{Number(p.likes || 0).toLocaleString('en-US')}</div>
                        <div>{Number(p.shares || 0).toLocaleString('en-US')}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pm-ads-card" style={{ marginTop: 12 }}>
                  <b style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>Campaign information</b>
                  {isNotifCamp && (
                    <div className="pm-ads-line">
                      <span>Audience</span>
                      <b>{detailsCampaign.audienceType === 'native' ? 'Your Followers (Free)' : `Total Platform Audience · ${detailsCampaign.packageName || 'Paid'}`}</b>
                    </div>
                  )}
                  <div className="pm-ads-line">
                    <span>Period</span>
                    <b>{detailsCampaign.periodLabel}</b>
                  </div>
                  <div className="pm-ads-line">
                    <span>Offers</span>
                    <b>{(detailsCampaign.selectedOffers || []).map(o => o.title).join(', ') || detailsCampaign.campaignName}</b>
                  </div>
                  <div className="pm-ads-line">
                    <span>Fee</span>
                    <b>
                      {detailsCampaign.paymentStatus === 'free'
                        ? 'Free'
                        : `${detailsCampaign.currency || currency}${Number(detailsCampaign.campaignFee || 0).toLocaleString('en-US')}`}
                    </b>
                  </div>
                </div>
              </div>

              <div className="pm-ads-footer">
                <button type="button" className="pm-ads-btn full" onClick={() => setDetailsCampaign(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* MODAL 3: REQUEST DETAILS (Mobile Bottom Sheet / Tablet Modal)      */}
      {/* ================================================================= */}
      {detailsRequest && (
        <div className={`pm-ads-mt-overlay is-sheet ${isMobile ? 'is-mobile' : ''}`} onClick={() => setDetailsRequest(null)}>
          <div className={`pm-ads-mt-modal is-sheet-modal ${rootClass} ${isMobile ? 'is-mobile' : ''}`} style={{ height: 'auto' }} onClick={e => e.stopPropagation()}>
            {isMobile && <div className="pm-ads-handle" />}
            <div className="pm-ads-work" style={{ paddingTop: isMobile ? 0 : 18 }}>
              <div className="pm-ads-r pm-ads-bt" style={{ marginBottom: 14 }}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 17, overflowWrap: 'anywhere' }}>{detailsRequest.campaignName}</b>
                  <small>{detailsRequest.id} · {detailsRequest.channel === 'more_offers' ? 'More Offers' : 'Notification'} Ad</small>
                </div>
                <button type="button" className="pm-ads-btn square" aria-label="Close" onClick={() => setDetailsRequest(null)}>
                  <X size={18} />
                </button>
              </div>

              <div className="pm-ads-line"><span>Status</span>{renderStatusBadge(detailsRequest.status, true)}</div>
              <div className="pm-ads-line"><span>Requested period</span><b>{formatShortPeriod(detailsRequest.preferredStartDate, detailsRequest.preferredEndDate)}</b></div>
              <div className="pm-ads-line">
                <span>Estimated budget</span>
                <b style={{ color: 'var(--or)' }}>
                  {detailsRequest.channel === 'notification' && (detailsRequest.audienceType === 'native' || Number(detailsRequest.estimatedBudget || 0) === 0)
                    ? 'Free'
                    : `${detailsRequest.currency || currency}${Number(detailsRequest.estimatedBudget || 0).toLocaleString('en-US')}`}
                </b>
              </div>

              {detailsRequest.channel === 'notification' && (
                <div className="pm-ads-line">
                  <span>Audience</span>
                  <b>
                    {detailsRequest.audienceType === 'paid'
                      ? `Total Platform Audience · ${detailsRequest.packageName || 'Paid'}`
                      : 'Your Followers (Free)'}
                  </b>
                </div>
              )}

              {detailsRequest.notes && (
                <div className="pm-ads-line"><span>Note</span><b>{detailsRequest.notes}</b></div>
              )}

              {(detailsRequest.selectedOffers || []).length > 0 && (
                <>
                  <div className="pm-ads-sec" style={{ marginBottom: 6 }}><h2>Selected promotions</h2></div>
                  {(detailsRequest.selectedOffers || []).map(o => (
                    <div className="pm-ads-r" style={{ padding: '6px 0' }} key={o.id}>
                      {o.image && (
                        <img
                          src={resolveMediaUrl(o.image, '/Food.gif')}
                          alt=""
                          width="38"
                          height="38"
                          style={{ borderRadius: 9, objectFit: 'cover', flexShrink: 0 }}
                        />
                      )}
                      <div>
                        <b style={{ display: 'block', fontSize: 13 }}>{o.title}</b>
                        <small>{currency}{Number(o.price || 0).toLocaleString('en-US')}</small>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="pm-ads-footer">
              {detailsRequest.status === 'Draft' && (
                <button
                  type="button"
                  className="pm-ads-btn cta"
                  onClick={() => {
                    const draft = detailsRequest;
                    setDetailsRequest(null);
                    openRequestModal(draft.channel || 'more_offers', draft);
                  }}
                >
                  Resume draft
                </button>
              )}
              {(detailsRequest.status === 'Pending Approval' || detailsRequest.status === 'Draft') && (
                <button
                  type="button"
                  className="pm-ads-btn danger"
                  onClick={() => handleOwnerRespond(detailsRequest.id, 'cancel')}
                >
                  Cancel request
                </button>
              )}
              <button type="button" className="pm-ads-btn" onClick={() => setDetailsRequest(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
      {/* In-App Discard Unsaved Changes Modal (matches template Image 9) */}
      {showDiscardConfirm && (
        <div className="pm-ads-pop-overlay" onClick={() => setShowDiscardConfirm(false)}>
          <div className={`pm-ads-pop ${isDark ? '' : 'is-light'}`} role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <h2>Discard unsaved changes?</h2>
            <div className="pm-ads-pop-msg">Your saved draft will stay available.</div>
            <div className="pm-ads-pop-actions">
              <button
                type="button"
                className="pm-ads-btn"
                style={{ minHeight: 40 }}
                onClick={() => setShowDiscardConfirm(false)}
              >
                Back
              </button>
              <button
                type="button"
                className="pm-ads-btn cta"
                style={{ minHeight: 40 }}
                onClick={() => {
                  setShowDiscardConfirm(false);
                  setReqDirty(false);
                  setIsRequestModalOpen(false);
                }}
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
