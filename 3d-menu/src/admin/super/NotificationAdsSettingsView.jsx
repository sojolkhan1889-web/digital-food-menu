import React, { useEffect, useMemo, useState } from 'react';
import { Check, Info, Save, Users } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import {
  getNotificationSettings,
  updateNotificationSettings,
  getRestaurantNotificationLimit,
  updateRestaurantNotificationLimit,
  restoreDefaultRestaurantNotificationLimit
} from './notificationMarketingService';

const DEFAULT_SLOT_POOL = ['12:00', '18:00', '20:30', '15:00', '10:00', '21:30'];

export default function NotificationAdsSettingsView({
  restaurants = [],
  onShowToast,
  onNavigateDigitalMarketing
}) {
  const activeRestaurants = useMemo(
    () => (restaurants || []).filter(r => r && r.status !== 'suspended'),
    [restaurants]
  );

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [controlError, setControlError] = useState('');
  const [saveStatusText, setSaveStatusText] = useState('No unsaved changes');

  const [form, setForm] = useState({
    freeWeeklyLimit: '5',
    freeDailyLimit: '1',
    nativeDeliveryIntervalMinutes: '30',
    paidWeeklyLimit: '5',
    notificationRate: '0.50',
    dailyPaidSlots: '2',
    slotTimes: ['12:00', '18:00'],
    dailyLimitPerRestaurantPerCustomer: '2'
  });

  const [savedDefaults, setSavedDefaults] = useState({
    freeWeeklyLimit: 5,
    paidWeeklyLimit: 5
  });

  // Restaurant-specific override state
  const [selectedRestoId, setSelectedRestoId] = useState(() => activeRestaurants[0]?.id || '');
  const [restoLimitInfo, setRestoLimitInfo] = useState({
    defaultFreeLimit: 5,
    defaultPaidLimit: 5,
    customPaidLimit: null,
    effectivePaidLimit: 5,
    isCustom: false,
    reason: ''
  });
  const [customLimitInput, setCustomLimitInput] = useState('5');
  const [overrideReason, setOverrideReason] = useState('');
  const [limitError, setLimitError] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);

  useEffect(() => {
    if (!selectedRestoId && activeRestaurants.length > 0) {
      setSelectedRestoId(activeRestaurants[0].id);
    }
  }, [activeRestaurants, selectedRestoId]);

  const loadSettingsFromBackend = async (forceRefresh = false) => {
    try {
      const s = await getNotificationSettings(forceRefresh);
      setForm({
        freeWeeklyLimit: String(s.freeWeeklyLimit ?? 5),
        freeDailyLimit: String(s.freeDailyLimit ?? 1),
        nativeDeliveryIntervalMinutes: String(s.nativeDeliveryIntervalMinutes ?? 30),
        paidWeeklyLimit: String(s.paidWeeklyLimit ?? 5),
        notificationRate: Number(s.notificationRate ?? 0.5).toFixed(2),
        dailyPaidSlots: String(s.dailyPaidSlots ?? 2),
        slotTimes: Array.isArray(s.slotTimes) && s.slotTimes.length > 0 ? s.slotTimes : ['12:00', '18:00'],
        dailyLimitPerRestaurantPerCustomer: String(s.dailyLimitPerRestaurantPerCustomer ?? 2)
      });
      setSavedDefaults({
        freeWeeklyLimit: Number(s.freeWeeklyLimit ?? 5),
        paidWeeklyLimit: Number(s.paidWeeklyLimit ?? 5)
      });
      setSettingsDirty(false);
      setSaveStatusText('Synced with live settings');
    } finally {
      setLoading(false);
    }
  };

  const loadRestaurantOverride = async (restoId, forceRefresh = false) => {
    if (!restoId) return;
    const info = await getRestaurantNotificationLimit(restoId, forceRefresh);
    setRestoLimitInfo(info);
    setCustomLimitInput(String(info.isCustom ? info.customPaidLimit : info.defaultPaidLimit));
    setOverrideReason(info.reason || '');
    setLimitError('');
  };

  useEffect(() => {
    loadSettingsFromBackend(false);

    const channel = supabase
      .channel('realtime_notification_ads_settings')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'platform_settings'
      }, (payload) => {
        const id = payload?.new?.id || '';
        if (id === 'notification_marketing_store_v1' || id === 'ads_pricing_settings_v1') {
          loadSettingsFromBackend(true);
          if (selectedRestoId) loadRestaurantOverride(selectedRestoId, true);
        }
      })
      .subscribe();

    const onUpdated = () => {
      loadSettingsFromBackend(true);
      if (selectedRestoId) loadRestaurantOverride(selectedRestoId, true);
    };
    window.addEventListener('notification_marketing_updated', onUpdated);
    window.addEventListener('ads_pricing_updated', onUpdated);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('notification_marketing_updated', onUpdated);
      window.removeEventListener('ads_pricing_updated', onUpdated);
    };
  }, []);

  useEffect(() => {
    if (selectedRestoId) {
      loadRestaurantOverride(selectedRestoId, false);
    }
  }, [selectedRestoId]);

  const handleFieldChange = (key, value) => {
    setSettingsDirty(true);
    setSaveStatusText('Unsaved changes');
    setControlError('');
    if (key === 'dailyPaidSlots') {
      const count = Math.max(0, Math.min(8, Number.isInteger(Number(value)) && value !== '' ? Number(value) : 0));
      setForm(prev => {
        const nextTimes = [...(prev.slotTimes || [])];
        while (nextTimes.length < count) {
          const cand = DEFAULT_SLOT_POOL.find(t => !nextTimes.includes(t)) || `${String(10 + nextTimes.length).padStart(2, '0')}:00`;
          nextTimes.push(cand);
        }
        return {
          ...prev,
          dailyPaidSlots: value,
          slotTimes: nextTimes.slice(0, count)
        };
      });
      return;
    }
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleSlotTimeChange = (idx, timeVal) => {
    setSettingsDirty(true);
    setSaveStatusText('Unsaved changes');
    setControlError('');
    setForm(prev => {
      const next = [...(prev.slotTimes || [])];
      next[idx] = timeVal;
      return { ...prev, slotTimes: next };
    });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setControlError('');

    const freeVal = Number(form.freeWeeklyLimit);
    const freeDailyVal = Number(form.freeDailyLimit);
    const intervalVal = Number(form.nativeDeliveryIntervalMinutes);
    const paidVal = Number(form.paidWeeklyLimit);
    const rateVal = Number(form.notificationRate);
    const slotsVal = Number(form.dailyPaidSlots);
    const perRestoVal = Number(form.dailyLimitPerRestaurantPerCustomer);

    const intChecks = [
      ['Free Weekly Sending Limit', form.freeWeeklyLimit, freeVal],
      ['Free Daily Sending Limit', form.freeDailyLimit, freeDailyVal],
      ['Customer Notification Interval (Minutes)', form.nativeDeliveryIntervalMinutes, intervalVal],
      ['Default Weekly Sending Limit', form.paidWeeklyLimit, paidVal],
      ['Daily Platform-wide Slots', form.dailyPaidSlots, slotsVal],
      ['Paid Daily Limit per Restaurant per Customer', form.dailyLimitPerRestaurantPerCustomer, perRestoVal]
    ];
    for (const [label, raw, num] of intChecks) {
      if (raw === '' || !Number.isInteger(num) || num < 0) {
        setControlError(`Enter a non-negative whole number for ${label}.`);
        return;
      }
    }
    if (
      form.notificationRate === '' ||
      !Number.isFinite(rateVal) ||
      rateVal < 0 ||
      Math.abs(rateVal * 100 - Math.round(rateVal * 100)) > 0.0001
    ) {
      setControlError('Enter a non-negative Rate per Notification with up to 2 decimal places.');
      return;
    }
    if (slotsVal > 0) {
      const activeTimes = (form.slotTimes || []).slice(0, slotsVal);
      if (activeTimes.length !== slotsVal || activeTimes.some(t => !/^\d{2}:\d{2}$/.test(t))) {
        setControlError('Please set a valid sending time for every daily platform-wide slot.');
        return;
      }
      if (new Set(activeTimes).size !== activeTimes.length) {
        setControlError('Daily slot sending times must be distinct.');
        return;
      }
    }

    setSavingSettings(true);
    try {
      const saved = await updateNotificationSettings({
        freeWeeklyLimit: freeVal,
        freeDailyLimit: freeDailyVal,
        nativeDeliveryIntervalMinutes: intervalVal,
        paidWeeklyLimit: paidVal,
        notificationRate: rateVal,
        dailyPaidSlots: slotsVal,
        slotTimes: form.slotTimes.slice(0, slotsVal),
        dailyLimitPerRestaurantPerCustomer: perRestoVal,
        platformDailyCustomerLimit: perRestoVal
      });
      setForm(prev => ({
        ...prev,
        notificationRate: Number(saved.notificationRate).toFixed(2),
        slotTimes: saved.slotTimes || prev.slotTimes
      }));
      setSavedDefaults({ freeWeeklyLimit: freeVal, paidWeeklyLimit: paidVal });
      if (selectedRestoId) await loadRestaurantOverride(selectedRestoId, true);
      setSettingsDirty(false);
      setSaveStatusText('Saved to database');
      onShowToast && onShowToast('Notification Ads Settings saved and synced across the platform.');
    } catch (err) {
      setControlError(err?.message || 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateRestaurantLimit = async (e) => {
    e.preventDefault();
    setLimitError('');
    const num = Number(customLimitInput);
    if (customLimitInput === '' || !Number.isInteger(num) || num < 0) {
      setLimitError('Enter a weekly limit of 0 or more, using a whole number.');
      return;
    }
    if (!overrideReason.trim()) {
      setLimitError('Add a reason for this custom limit.');
      return;
    }
    setSavingLimit(true);
    try {
      const updated = await updateRestaurantNotificationLimit(selectedRestoId, {
        limit: num,
        reason: overrideReason.trim()
      });
      setRestoLimitInfo(updated);
      const rName = activeRestaurants.find(r => String(r.id) === String(selectedRestoId))?.name || 'Restaurant';
      onShowToast && onShowToast(`${rName} updated to ${num} paid sends per week.`);
    } catch (err) {
      setLimitError(err?.message || 'Failed to update restaurant limit.');
    } finally {
      setSavingLimit(false);
    }
  };

  const handleRestoreDefault = async () => {
    if (!selectedRestoId) return;
    setSavingLimit(true);
    setLimitError('');
    try {
      const updated = await restoreDefaultRestaurantNotificationLimit(selectedRestoId);
      setRestoLimitInfo(updated);
      setCustomLimitInput(String(updated.defaultPaidLimit));
      setOverrideReason('');
      onShowToast && onShowToast('Default paid weekly limit restored.');
    } catch (err) {
      setLimitError(err?.message || 'Failed to restore default limit.');
    } finally {
      setSavingLimit(false);
    }
  };

  const handleCancelOverrideEdit = () => {
    setCustomLimitInput(String(restoLimitInfo.isCustom ? restoLimitInfo.customPaidLimit : restoLimitInfo.defaultPaidLimit));
    setOverrideReason(restoLimitInfo.reason || '');
    setLimitError('');
    onShowToast && onShowToast('Unsaved restaurant changes discarded.');
  };

  const parsedSlots = Number(form.dailyPaidSlots);
  const weeklySlotsDisplay =
    form.dailyPaidSlots !== '' && Number.isInteger(parsedSlots) && parsedSlots >= 0
      ? parsedSlots * 7
      : '—';

  return (
    <div className="space-y-5 text-[#152234]">
      {/* Breadcrumb */}
      <div className="text-xs text-[#6c7989] flex items-center gap-2">
        <button
          type="button"
          onClick={() => onNavigateDigitalMarketing && onNavigateDigitalMarketing()}
          className="hover:text-[#ff710b] font-semibold cursor-pointer"
        >
          Digital Marketing
        </button>
        <span>/</span>
        <span className="font-semibold text-[#c45b10]">Notification Ads Settings</span>
      </div>

      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#152234]">
            Notification Ads Settings
          </h1>
          <p className="text-sm text-[#6c7989] mt-1">
            Control notification allowances and set restaurant-specific limits.
          </p>
        </div>
        <span className="text-xs border border-[#e1e5eb] bg-white rounded-[6px] px-2.5 py-1.5 text-[#6c7989] self-start sm:self-auto">
          Live Database · Asia/Dhaka (UTC+6)
        </span>
      </div>

      {/* Two-Column Grid matching template */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.12fr_1fr] gap-5 items-start">
        {/* LEFT CARD: Notification Control System */}
        <form
          onSubmit={handleSaveSettings}
          noValidate
          className="border border-[#e0e5eb] bg-white rounded-[13px] overflow-hidden shadow-2xs"
        >
          <div className="flex items-center gap-3 px-6 py-5 border-b border-[#e6eaf0]">
            <div className="w-10 h-10 rounded-[10px] grid place-items-center bg-[#fff0e2] text-[#ef6e0d] shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#152234] leading-snug">
                Notification Control System
              </h2>
              <p className="text-xs text-[#6c7989] mt-0.5">
                Default limits, notification rates and customer protection.
              </p>
            </div>
          </div>

          <div className="px-6 divide-y divide-[#e6eaf0]">
            {/* Group 1: Native Followers Marketing */}
            <section className="py-5 space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#152234]">Native Followers Marketing</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-[4px] font-bold tracking-wide bg-[#e9f8f0] text-[#168356]">
                  FREE
                </span>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="free-weekly-limit" className="block font-semibold text-[13px] text-[#152234]">
                    Free Weekly Sending Limit
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Maximum sessions per restaurant / week
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="free-weekly-limit"
                    type="number"
                    min="0"
                    step="1"
                    value={form.freeWeeklyLimit}
                    onChange={e => handleFieldChange('freeWeeklyLimit', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="free-daily-limit" className="block font-semibold text-[13px] text-[#152234]">
                    Free Daily Sending Limit
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Maximum sessions per restaurant / day
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="free-daily-limit"
                    type="number"
                    min="0"
                    step="1"
                    value={form.freeDailyLimit}
                    onChange={e => handleFieldChange('freeDailyLimit', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="native-delivery-interval" className="block font-semibold text-[13px] text-[#152234]">
                    Customer Notification Interval (Minutes)
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Minimum delivery gap per customer (FIFO queue)
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="native-delivery-interval"
                    type="number"
                    min="0"
                    step="1"
                    value={form.nativeDeliveryIntervalMinutes}
                    onChange={e => handleFieldChange('nativeDeliveryIntervalMinutes', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center text-[13px]">
                <span className="text-[#152234]">Campaign Fee</span>
                <strong className="text-[#198857] font-bold">Free</strong>
              </div>
            </section>

            {/* Group 2: Platform-wide Notification Marketing */}
            <section className="py-5 space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#152234]">Platform-wide Notification Marketing</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-[4px] font-bold tracking-wide bg-[#fff0df] text-[#af580d]">
                  PAID
                </span>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="paid-weekly-limit" className="block font-semibold text-[13px] text-[#152234]">
                    Default Weekly Sending Limit
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Maximum paid sends per restaurant
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="paid-weekly-limit"
                    type="number"
                    min="0"
                    step="1"
                    value={form.paidWeeklyLimit}
                    onChange={e => handleFieldChange('paidWeeklyLimit', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="notif-rate" className="block font-semibold text-[13px] text-[#152234]">
                    Rate per Notification (৳)
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Per accepted push notification (synced with Ads Pricing Settings)
                  </small>
                </div>
                <div className="relative w-[106px] shrink-0">
                  <span className="absolute left-3 top-2.5 text-[#6c7989] font-semibold">৳</span>
                  <input
                    id="notif-rate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.notificationRate}
                    onChange={e => handleFieldChange('notificationRate', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] pl-6 pr-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="daily-slots" className="block font-semibold text-[13px] text-[#152234]">
                    Daily Platform-wide Slots
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Available paid advertising slots
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="daily-slots"
                    type="number"
                    min="0"
                    max="8"
                    step="1"
                    value={form.dailyPaidSlots}
                    onChange={e => handleFieldChange('dailyPaidSlots', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              {parsedSlots > 0 && (
                <div className="rounded-[9px] border border-[#e6eaf0] bg-[#fafbfc] p-3 space-y-2">
                  <div className="text-xs font-semibold text-[#152234]">
                    Daily Slot Sending Times (Asia/Dhaka)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {Array.from({ length: Math.min(8, parsedSlots) }, (_, idx) => (
                      <div key={idx} className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#6c7989]">
                          Slot {idx + 1}
                        </label>
                        <input
                          type="time"
                          value={form.slotTimes[idx] || '12:00'}
                          onChange={e => handleSlotTimeChange(idx, e.target.value)}
                          className="w-full h-9 rounded-[7px] border border-[#dfe5eb] bg-white px-2 text-xs font-semibold text-[#152234] focus:outline-none focus:border-[#ff710b]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center bg-[#fff8f0] border border-[#ffead6] rounded-[8px] px-3 py-2.5 text-[13px]">
                <span className="text-[#152234]">Total Weekly Slots</span>
                <strong className="text-[#e1690b] font-bold">
                  {weeklySlotsDisplay} Slots
                </strong>
              </div>
            </section>

            {/* Group 3: Customer Protection */}
            <section className="py-5 space-y-4">
              <h3 className="text-sm font-bold text-[#152234]">Customer Protection</h3>

              <div className="flex items-center justify-between gap-5">
                <div>
                  <label htmlFor="protection-resto" className="block font-semibold text-[13px] text-[#152234]">
                    Paid Daily Limit per Restaurant per Customer
                  </label>
                  <small className="block text-xs text-[#6c7989] mt-0.5">
                    Applies only to paid notification campaigns.
                  </small>
                </div>
                <div className="w-[90px] shrink-0">
                  <input
                    id="protection-resto"
                    type="number"
                    min="0"
                    step="1"
                    value={form.dailyLimitPerRestaurantPerCustomer}
                    onChange={e => handleFieldChange('dailyLimitPerRestaurantPerCustomer', e.target.value)}
                    className="w-full text-center h-10 bg-[#fafbfc] border border-[#dfe5eb] rounded-[8px] px-2 text-[#152234] font-semibold focus:outline-none focus:border-[#ff710b]"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-[9px] bg-[#fff8f0] border border-[#ffead6] px-3.5 py-2.5 text-xs text-[#6c7989]">
                <Info className="w-4 h-4 text-[#ef6e0d] shrink-0 mt-0.5" />
                <span>Native follower notifications are counted separately and do not consume paid notification limits.</span>
              </div>

              <div className="flex justify-between items-center text-[13px]">
                <span>Weekly Reset Day</span>
                <strong>Saturday</strong>
              </div>
              <p className="text-xs text-[#6c7989]">Timezone: Asia/Dhaka (UTC+6)</p>
            </section>

            {controlError && (
              <p className="py-2 text-xs font-semibold text-[#b53f30]" role="alert">
                {controlError}
              </p>
            )}
          </div>

          <div className="px-6 py-4 bg-[#fafbfc] border-t border-[#e6eaf0] flex items-center justify-between gap-4">
            <span className="text-xs text-[#6c7989]">
              {loading ? 'Loading settings...' : settingsDirty ? 'Unsaved changes' : saveStatusText}
            </span>
            <button
              type="submit"
              disabled={savingSettings || loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[#ff710b] hover:bg-[#eb6306] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>

        {/* RIGHT COLUMN: Set Notification Limit + Hint */}
        <div>
          <form
            onSubmit={handleUpdateRestaurantLimit}
            noValidate
            className="border border-[#e0e5eb] bg-white rounded-[13px] overflow-hidden shadow-2xs"
          >
            <div className="flex items-center gap-3 px-6 py-5 border-b border-[#e6eaf0]">
              <div className="w-10 h-10 rounded-[10px] grid place-items-center bg-[#fff0e2] text-[#ef6e0d] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[17px] font-bold text-[#152234] leading-snug">
                  Set Notification Limit
                </h2>
                <p className="text-xs text-[#6c7989] mt-0.5">
                  Customize the paid weekly limit for one restaurant.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <label htmlFor="limit-restaurant" className="block text-[13px] font-semibold text-[#152234]">
                  Select Restaurant
                </label>
                <select
                  id="limit-restaurant"
                  value={selectedRestoId}
                  onChange={e => setSelectedRestoId(e.target.value)}
                  className="w-full h-11 border border-[#dfe5eb] rounded-[8px] bg-white px-3 text-sm text-[#152234] focus:outline-none focus:border-[#ff710b]"
                >
                  {activeRestaurants.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="border border-[#dcefe5] rounded-[9px] p-3.5 bg-[#f3fbf6]">
                  <span className="block text-xs text-[#697786]">Default Free Limit</span>
                  <strong className="text-2xl font-bold text-[#178553] inline-block my-1">
                    {savedDefaults.freeWeeklyLimit}
                  </strong>
                  <small className="text-xs text-[#6c7989] ml-1.5">sends / week</small>
                </div>
                <div className="border border-[#f7e8d9] rounded-[9px] p-3.5 bg-[#fff8f0]">
                  <span className="block text-xs text-[#697786]">Default Paid Limit</span>
                  <strong className="text-2xl font-bold text-[#e57012] inline-block my-1">
                    {savedDefaults.paidWeeklyLimit}
                  </strong>
                  <small className="text-xs text-[#6c7989] ml-1.5">sends / week</small>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 bg-[#f7f9fb] border border-[#e6eaf0] rounded-[8px] p-3">
                <div>
                  <span className="block text-xs text-[#6c7989]">Current Paid Weekly Limit</span>
                  <b className="text-sm text-[#152234]">
                    {restoLimitInfo.effectivePaidLimit} sends / week
                  </b>
                </div>
                <span className="text-[11px] border border-[#e1e6eb] bg-white rounded-[5px] px-2 py-1 font-semibold">
                  {restoLimitInfo.isCustom ? 'Custom limit' : 'Default limit'}
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-limit-input" className="block text-[13px] font-semibold text-[#152234]">
                  Custom Paid Weekly Limit
                </label>
                <input
                  id="custom-limit-input"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={customLimitInput}
                  onChange={e => setCustomLimitInput(e.target.value)}
                  className="w-full h-11 border border-[#dfe5eb] rounded-[8px] bg-white px-3 text-sm font-semibold text-[#152234] focus:outline-none focus:border-[#ff710b]"
                />
                <small className="block text-xs text-[#6c7989]">
                  Maximum paid notification sends allowed each week.
                </small>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="override-reason" className="block text-[13px] font-semibold text-[#152234]">
                  Reason for Override <span className="text-[#e56a0c]">*</span>
                </label>
                <textarea
                  id="override-reason"
                  maxLength={300}
                  value={overrideReason}
                  onChange={e => setOverrideReason(e.target.value)}
                  placeholder="e.g. Approved promotional campaign."
                  className="w-full min-h-[82px] border border-[#dfe5eb] rounded-[8px] bg-white p-3 text-sm text-[#152234] focus:outline-none focus:border-[#ff710b]"
                />
              </div>

              {limitError && (
                <div className="text-xs font-semibold text-[#b53f30]" role="alert">
                  {limitError}
                </div>
              )}

              <div className="text-xs text-[#6c7989]">
                {restoLimitInfo.isCustom
                  ? 'A custom limit is active for this restaurant.'
                  : 'This restaurant currently uses the default paid limit.'}
              </div>
            </div>

            <div className="px-6 py-4 bg-[#fafbfc] border-t border-[#e6eaf0] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={!restoLimitInfo.isCustom || savingLimit}
                onClick={handleRestoreDefault}
                className="text-xs font-medium text-[#b45a18] underline disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Restore Default
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCancelOverrideEdit}
                  className="px-4 py-2 rounded-[8px] border border-[#dde3e9] bg-white text-[#152234] text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLimit || !selectedRestoId}
                  className="px-4 py-2 rounded-[8px] bg-[#ff710b] hover:bg-[#eb6306] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {savingLimit ? 'Updating...' : 'Update Limit'}
                </button>
              </div>
            </div>
          </form>

          <div className="mt-5 p-3.5 bg-[#fff9f2] border border-[#fae8d1] rounded-[9px] text-xs text-[#80613c] flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#ef6e0d]" />
            <div>
              <b className="text-[#152234]">Weekly limits do not replace paid packages.</b>
              <p className="mt-1">
                The restaurant still needs a paid package and available sending slots. Customer protection limits continue to apply.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Note */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-[#7b8795]">
        <span>Changes affect future sends. Existing bookings remain unchanged.</span>
        <span>Rate per notification syncs automatically with Ads Pricing Settings</span>
      </div>
    </div>
  );
}
