import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Clock,
  Calendar,
  Globe,
  Upload,
  Info,
  ChevronDown,
  ChevronRight,
  X,
  MapPin,
  Search,
  ExternalLink,
  Eye,
  UserPlus,
  Menu,
  Check,
  Utensils
} from 'lucide-react';
import {
  DAY_NAMES,
  createEditableOpeningHours,
  isRestaurantOpen,
  getNextOpeningHint,
  buildGoogleMapsDirectionsUrl,
  validateFaviconPngFile,
  getAvailableTimeZones,
  optimizeFaviconForBrowserTab
} from '../../utils/restaurantHours';
import { resolveMediaUrl, uploadMediaFile } from '../../lib/mediaStorageService';
import './hoursTabLocation.css';

export default function HoursTabLocationSection({
  isDark = false,
  profileForm,
  savedProfile,
  onChangeProfile,
  onSaveSection,
  isSaving = false,
  deviceTimeZone = 'Asia/Dhaka',
  restaurantSlug = 'restaurant',
  restaurantLogo = '',
  restaurantName = ''
}) {
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [showGuide, setShowGuide] = useState(false);
  const [fileError, setFileError] = useState('');
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [localNote, setLocalNote] = useState({ text: '', isError: false });
  const [optimizedFaviconPreview, setOptimizedFaviconPreview] = useState('');
  const fileInputRef = useRef(null);

  // Minute-boundary + visibilitychange timer for live Open Now / Closed indicator
  useEffect(() => {
    let timeoutId;
    const scheduleNext = () => {
      const msUntilNextMinute = 60000 - (Date.now() % 60000) + 50;
      timeoutId = window.setTimeout(() => {
        setNowTick(Date.now());
        scheduleNext();
      }, msUntilNextMinute);
    };
    scheduleNext();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowTick(Date.now());
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const hours = useMemo(
    () => createEditableOpeningHours(profileForm?.openingHours, deviceTimeZone),
    [profileForm?.openingHours, deviceTimeZone]
  );

  const timeZones = useMemo(
    () => getAvailableTimeZones(deviceTimeZone),
    [deviceTimeZone]
  );

  const liveDate = useMemo(() => new Date(nowTick), [nowTick]);
  const openNow = useMemo(() => isRestaurantOpen(hours, liveDate), [hours, liveDate]);
  const nextOpeningHint = useMemo(() => getNextOpeningHint(hours, liveDate), [hours, liveDate]);

  const siteTitle = profileForm?.siteTitle ?? '';
  const faviconUrl = profileForm?.faviconUrl ?? '';
  const shortAddress = profileForm?.shortAddress ?? '';
  const mapsDestination = profileForm?.mapsDestination ?? '';
  const mapsPlaceId = profileForm?.mapsPlaceId ?? '';

  const savedDest = (savedProfile?.mapsDestination || '').trim();
  const routeResult = useMemo(
    () => buildGoogleMapsDirectionsUrl(mapsDestination, mapsPlaceId),
    [mapsDestination, mapsPlaceId]
  );

  const resolvedFavicon = faviconUrl ? resolveMediaUrl(faviconUrl, '') : '';
  const resolvedBrandLogo = restaurantLogo ? resolveMediaUrl(restaurantLogo, '') : '';
  const rawPreviewIconSrc = resolvedFavicon || resolvedBrandLogo || '';

  useEffect(() => {
    let cancelled = false;
    if (!rawPreviewIconSrc) {
      setOptimizedFaviconPreview('');
      return () => { cancelled = true; };
    }
    optimizeFaviconForBrowserTab(rawPreviewIconSrc, 64).then((optUrl) => {
      if (!cancelled) setOptimizedFaviconPreview(optUrl || rawPreviewIconSrc);
    });
    return () => {
      cancelled = true;
    };
  }, [rawPreviewIconSrc]);

  const previewIconSrc = optimizedFaviconPreview || rawPreviewIconSrc;

  const updateHours = (patch) => {
    setLocalNote({ text: '', isError: false });
    const next = { ...hours, ...patch };
    onChangeProfile({ openingHours: next });
  };

  const updateDayRow = (dayIndex, patch) => {
    setLocalNote({ text: '', isError: false });
    const nextDays = hours.days.map((row, idx) =>
      idx === dayIndex ? { ...row, ...patch } : row
    );
    onChangeProfile({ openingHours: { ...hours, days: nextDays } });
  };

  const handleFaviconChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileError('');
    setLocalNote({ text: '', isError: false });

    const validation = await validateFaviconPngFile(file);
    if (!validation.ok) {
      setFileError(validation.error);
      return;
    }

    setFaviconUploading(true);
    try {
      const uploadRes = await uploadMediaFile(validation.dataUrl, {
        filename: `${restaurantSlug || 'restaurant'}_favicon_${Date.now()}`,
        folder: 'restaurant-favicons'
      });
      const finalUrl = uploadRes?.url || validation.dataUrl;
      onChangeProfile({ faviconUrl: finalUrl });
    } catch (err) {
      setFileError(err?.message || 'Could not upload favicon. Please try again.');
    } finally {
      setFaviconUploading(false);
    }
  };

  const handleResetFavicon = () => {
    setFileError('');
    setLocalNote({ text: '', isError: false });
    onChangeProfile({ faviconUrl: '' });
  };

  const handleCancelSection = () => {
    setFileError('');
    setLocalNote({ text: 'Changes reverted.', isError: false });
    onChangeProfile({
      openingHours: savedProfile?.openingHours || null,
      siteTitle: savedProfile?.siteTitle || '',
      faviconUrl: savedProfile?.faviconUrl || '',
      shortAddress: savedProfile?.shortAddress || '',
      mapsDestination: savedProfile?.mapsDestination || '',
      mapsPlaceId: savedProfile?.mapsPlaceId || ''
    });
    window.setTimeout(() => setLocalNote({ text: '', isError: false }), 2500);
  };

  const validateBeforeSave = () => {
    if (hours.schedule === 'daily') {
      if (!hours.start || !hours.end || hours.start === hours.end) {
        return 'Opening and closing times must be set and cannot be equal. Use "Open 24 hours" for all-day service.';
      }
    }
    if (hours.schedule === 'custom') {
      for (let i = 0; i < DAY_NAMES.length; i += 1) {
        const r = hours.days[i];
        if (r.mode === 'timed' && (!r.start || !r.end || r.start === r.end)) {
          return `${DAY_NAMES[i]}: opening and closing times cannot be empty or equal.`;
        }
      }
    }
    if (mapsDestination.trim() && !routeResult) {
      return 'Enter a valid address, coordinates, or HTTPS Google Maps link for the destination.';
    }
    return '';
  };

  const handleSaveClick = async () => {
    if (isSaving || faviconUploading) return;
    const err = validateBeforeSave();
    if (err) {
      setLocalNote({ text: err, isError: true });
      return;
    }

    setLocalNote({ text: '', isError: false });
    const ok = await onSaveSection?.({
      openingHours: hours,
      siteTitle: siteTitle.trim(),
      faviconUrl: faviconUrl.trim(),
      shortAddress: shortAddress.trim(),
      mapsDestination: mapsDestination.trim(),
      mapsPlaceId: mapsPlaceId.trim()
    });
    if (ok !== false) {
      setLocalNote({ text: 'Saved', isError: false });
      window.setTimeout(() => setLocalNote({ text: '', isError: false }), 3000);
    } else {
      setLocalNote({ text: 'Could not save settings. Please try again.', isError: true });
    }
  };

  const showLookupLink =
    Boolean(routeResult) &&
    mapsDestination.trim() !== savedDest &&
    !mapsDestination.includes('://');

  const isDailyOvernight =
    hours.schedule === 'daily' &&
    Boolean(hours.start && hours.end && hours.start > hours.end);

  const destinationTip = (() => {
    if (!mapsDestination.trim()) {
      return 'Search for your restaurant or paste a Google Maps link.';
    }
    if (!routeResult) {
      return 'Enter a valid address, coordinates, or Google Maps HTTPS link.';
    }
    if (routeResult.short) {
      return 'Short links (maps.app.goo.gl) open a loading popup on mobile instead of direct turn-by-turn routes. Paste your full address, coordinates (e.g. 23.8759, 90.3795), or the full Google Maps URL for exact instant routing.';
    }
    return 'Search for your restaurant or paste a Google Maps link.';
  })();

  const displayBrandName = restaurantName || 'Restaurant Name';

  return (
    <div className={`pm-hours ${isDark ? 'pm-hours--dark' : ''}`}>
      <div className="pm-hours-title">
        <span className="pm-hours-title-icon" aria-hidden="true">
          <SlidersHorizontal />
        </span>
        <span>Hours, Browser Tab &amp; Location</span>
      </div>

      {/* 1. Opening Hours */}
      <div className="pm-hours-section">
        <h2 className="pm-hours-heading">
          <Clock aria-hidden="true" />
          <span>Opening Hours</span>
          <span className={`pm-hours-status ${openNow ? '' : 'is-closed'}`}>
            {openNow ? 'Open Now' : 'Closed'}
          </span>
          {!openNow && nextOpeningHint ? (
            <span className="pm-hours-next-hint">{nextOpeningHint}</span>
          ) : null}
        </h2>
        <p className="pm-hours-sub">
          Your menu switches between Open Now and Closed automatically.
        </p>

        <div className="pm-hours-grid pm-hours-grid-hours">
          <div>
            <label className="pm-hours-label" htmlFor="pm-schedule">Schedule</label>
            <select
              id="pm-schedule"
              value={hours.schedule}
              onChange={(e) => updateHours({ schedule: e.target.value })}
            >
              <option value="daily">Every day</option>
              <option value="custom">Custom by day</option>
              <option value="always">Open 24 hours</option>
              <option value="closed">Temporarily closed</option>
            </select>
          </div>

          <div>
            <label className="pm-hours-label" htmlFor="pm-start">Opening time</label>
            <input
              id="pm-start"
              type="time"
              value={hours.start}
              disabled={hours.schedule !== 'daily'}
              onChange={(e) => updateHours({ start: e.target.value })}
            />
          </div>

          <div>
            <label className="pm-hours-label" htmlFor="pm-end">Closing time</label>
            <input
              id="pm-end"
              type="time"
              value={hours.end}
              disabled={hours.schedule !== 'daily'}
              onChange={(e) => updateHours({ end: e.target.value })}
            />
          </div>

          <div>
            <label className="pm-hours-label" htmlFor="pm-zone">Time zone</label>
            <select
              id="pm-zone"
              value={hours.zone}
              onChange={(e) => updateHours({ zone: e.target.value })}
            >
              {timeZones.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>
        </div>

        {hours.schedule !== 'custom' && (
          <button
            type="button"
            className="pm-hours-btn-bare"
            onClick={() => updateHours({ schedule: 'custom' })}
          >
            <Calendar aria-hidden="true" />
            <span>Customize hours by day</span>
          </button>
        )}

        {hours.schedule === 'custom' && (
          <div className="pm-hours-panel">
            <div className="pm-hours-week-hint">
              Set each day&apos;s hours. An earlier closing time means the next morning.
            </div>
            <div>
              {DAY_NAMES.map((dayName, idx) => {
                const row = hours.days[idx] || { mode: 'timed', start: hours.start, end: hours.end };
                return (
                  <div className="pm-hours-weekrow" key={dayName}>
                    <strong>{dayName}</strong>
                    <select
                      aria-label={`${dayName} schedule`}
                      value={row.mode}
                      onChange={(e) => updateDayRow(idx, { mode: e.target.value })}
                    >
                      <option value="timed">Set hours</option>
                      <option value="closed">Closed</option>
                      <option value="always">24 hours</option>
                    </select>
                    <input
                      aria-label={`${dayName} opening`}
                      type="time"
                      value={row.start}
                      disabled={row.mode !== 'timed'}
                      onChange={(e) => updateDayRow(idx, { start: e.target.value })}
                    />
                    <input
                      aria-label={`${dayName} closing`}
                      type="time"
                      value={row.end}
                      disabled={row.mode !== 'timed'}
                      onChange={(e) => updateDayRow(idx, { end: e.target.value })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isDailyOvernight && (
          <span className="pm-hours-hint-sm">Closes the next morning.</span>
        )}
      </div>

      {/* 2. Browser Tab */}
      <div className="pm-hours-section">
        <h2 className="pm-hours-heading">
          <Globe aria-hidden="true" />
          <span>Browser Tab</span>
        </h2>
        <p className="pm-hours-sub">
          Shown in the browser tab when you open your restaurant panel, login page, and digital menu.
        </p>

        <div className="pm-hours-grid pm-hours-grid-brand">
          <div>
            <span className="pm-hours-label">Favicon</span>
            <div className="pm-hours-upload">
              <div className="pm-hours-logo-box">
                {previewIconSrc ? (
                  <img src={previewIconSrc} alt="Favicon preview" />
                ) : (
                  <Globe style={{ width: 28, height: 28, opacity: 0.45 }} />
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <button
                  type="button"
                  className="pm-hours-btn pm-hours-btn-primary"
                  disabled={faviconUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload aria-hidden="true" />
                  <span>{faviconUploading ? 'Uploading...' : 'Upload favicon'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png"
                  hidden
                  onChange={handleFaviconChange}
                />
                <span className="pm-hours-hint-sm">
                  512 × 512 px · Square PNG · Max 2 MB
                </span>
                <button
                  type="button"
                  className="pm-hours-btn-bare"
                  aria-expanded={showGuide}
                  onClick={() => setShowGuide((prev) => !prev)}
                >
                  <Info aria-hidden="true" />
                  <span>Favicon size guide</span>
                  <ChevronDown
                    aria-hidden="true"
                    style={{
                      transform: showGuide ? 'rotate(180deg)' : 'none',
                      transition: 'transform 150ms ease'
                    }}
                  />
                </button>
              </div>
            </div>

            {showGuide && (
              <div className="pm-hours-panel pm-hours-guide">
                Use a 512 × 512 transparent PNG (minimum 32 × 32). Favicons are automatically edge-trimmed and sharpened for 16 px / 32 px browser tabs so they appear larger and clearer. Bold, simple full-bleed emblems look clearest at small sizes.
                <div className="pm-hours-guide-samples">
                  <span className="pm-hours-guide-sample">
                    {previewIconSrc && (
                      <img src={previewIconSrc} width="16" height="16" alt="16px preview" />
                    )}
                    16 px
                  </span>
                  <span className="pm-hours-guide-sample">
                    {previewIconSrc && (
                      <img src={previewIconSrc} width="32" height="32" alt="32px preview" />
                    )}
                    32 px
                  </span>
                  {faviconUrl && (
                    <button
                      type="button"
                      className="pm-hours-btn-bare"
                      style={{ marginTop: 0 }}
                      onClick={handleResetFavicon}
                    >
                      Use default icon
                    </button>
                  )}
                </div>
              </div>
            )}

            {fileError && (
              <span className="pm-hours-hint-err" role="alert">
                {fileError}
              </span>
            )}
          </div>

          <div>
            <label className="pm-hours-label" htmlFor="pm-site-title">Site title</label>
            <input
              id="pm-site-title"
              type="text"
              maxLength={100}
              placeholder="3D AR Digital Menu"
              value={siteTitle}
              onChange={(e) => {
                setLocalNote({ text: '', isError: false });
                onChangeProfile({ siteTitle: e.target.value });
              }}
            />
          </div>

          <div>
            <span className="pm-hours-label">Tab preview</span>
            <div className="pm-hours-browser">
              <div className="pm-hours-tab">
                {previewIconSrc ? (
                  <img src={previewIconSrc} alt="" />
                ) : (
                  <Globe style={{ width: 18, height: 18, flex: 'none' }} />
                )}
                <span>{siteTitle.trim() || '3D AR Digital Menu'}</span>
                <X aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Restaurant Location */}
      <div className="pm-hours-section">
        <h2 className="pm-hours-heading">
          <MapPin aria-hidden="true" />
          <span>Restaurant Location</span>
        </h2>

        <div className="pm-hours-grid pm-hours-grid-location">
          <div>
            <div className="pm-hours-addr-wrap">
              <label className="pm-hours-label" htmlFor="pm-short-addr">Short address</label>
              <input
                id="pm-short-addr"
                type="text"
                maxLength={60}
                placeholder="e.g. Uttara, Dhaka"
                value={shortAddress}
                onChange={(e) => {
                  setLocalNote({ text: '', isError: false });
                  onChangeProfile({ shortAddress: e.target.value });
                }}
              />
            </div>

            <label className="pm-hours-label" htmlFor="pm-maps-dest">
              Google Maps destination
            </label>
            <div className="pm-hours-line">
              <div className="pm-hours-search">
                <Search aria-hidden="true" />
                <input
                  id="pm-maps-dest"
                  type="text"
                  placeholder="Address, coordinates or Maps link"
                  value={mapsDestination}
                  onChange={(e) => {
                    setLocalNote({ text: '', isError: false });
                    onChangeProfile({ mapsDestination: e.target.value });
                  }}
                />
              </div>
              {routeResult ? (
                <a
                  className="pm-hours-btn pm-hours-btn-outline"
                  href={routeResult.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Test directions</span>
                  <ExternalLink aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  className="pm-hours-btn pm-hours-btn-outline"
                  disabled
                >
                  <span>Test directions</span>
                  <ExternalLink aria-hidden="true" />
                </button>
              )}
            </div>

            <span className={`pm-hours-hint-sm ${mapsDestination.trim() && !routeResult ? 'pm-hours-hint-err' : ''}`}>
              {destinationTip}
            </span>

            {showLookupLink && (
              <a
                className="pm-hours-lookup"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsDestination.trim())}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Search on Google Maps ↗
              </a>
            )}
          </div>

          <div>
            <h3 className="pm-hours-label pm-hours-label-flex">
              <Eye aria-hidden="true" />
              <span>Digital menu preview</span>
            </h3>
            <div className="pm-hours-preview">
              {resolvedBrandLogo ? (
                <img
                  className="pm-hours-preview-logo"
                  src={resolvedBrandLogo}
                  alt={displayBrandName}
                />
              ) : (
                <div className="pm-hours-preview-logo pm-hours-preview-logo--fallback">
                  <Utensils style={{ width: 24, height: 24 }} />
                </div>
              )}

              <div className="pm-hours-preview-info">
                <span className={`pm-hours-flag ${openNow ? '' : 'is-closed'}`}>
                  {openNow ? 'Open Now' : 'Closed'}
                </span>
                <div className="pm-hours-preview-name">
                  <span>{displayBrandName}</span>
                  <UserPlus aria-hidden="true" />
                </div>
                {(shortAddress.trim() || routeResult) && (
                  routeResult ? (
                    <a
                      href={routeResult.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pm-hours-preview-map"
                    >
                      <MapPin aria-hidden="true" />
                      <span className="pm-hours-preview-addr">
                        {shortAddress.trim() || 'Location'}
                      </span>
                      <span>Open In Maps</span>
                      <ChevronRight aria-hidden="true" style={{ width: 12, height: 12, marginLeft: -2 }} />
                    </a>
                  ) : (
                    <div className="pm-hours-preview-map">
                      <MapPin aria-hidden="true" />
                      <span className="pm-hours-preview-addr no-cta">
                        {shortAddress.trim()}
                      </span>
                    </div>
                  )
                )}
              </div>

              <span className="pm-hours-preview-menu">
                <Menu aria-hidden="true" />
                <span>MENU</span>
              </span>
            </div>
            <span className="pm-hours-hint-sm">
              Open In Maps shows directions from the customer&apos;s location.
            </span>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pm-hours-footer">
        <span
          role="status"
          className={`pm-hours-note ${localNote.isError ? 'is-error' : ''}`}
        >
          {localNote.text}
        </span>
        <button
          type="button"
          className="pm-hours-btn"
          disabled={isSaving || faviconUploading}
          onClick={handleCancelSection}
        >
          Cancel
        </button>
        <button
          type="button"
          className="pm-hours-btn pm-hours-btn-primary"
          disabled={isSaving || faviconUploading}
          onClick={handleSaveClick}
        >
          <Check aria-hidden="true" />
          <span>{isSaving ? 'Saving...' : 'Save settings'}</span>
        </button>
      </div>
    </div>
  );
}
