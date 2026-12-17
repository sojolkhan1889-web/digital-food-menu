import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Save,
  RotateCcw,
  Play,
  Square,
  Bell,
  Sliders,
  Globe,
  Search,
  Store,
  Upload,
  Trash2,
  Info,
  CheckCircle2,
  Clock
} from 'lucide-react';
import TablePagination from '../components/TablePagination';
import {
  DEFAULT_VOICE_ALERT_CONFIG,
  VOICE_LANGUAGE_PRESETS,
  fetchVoiceOrderAlertConfig,
  saveVoiceOrderAlertConfig,
  resolveRestaurantVoiceConfig,
  speakIncomingOrderAlert,
  stopIncomingOrderAlert,
  unlockBrowserAudio
} from './voiceOrderAlertService';

export default function SystemConfigurationView({ restaurants = [], onShowToast }) {
  const [config, setConfig] = useState(DEFAULT_VOICE_ALERT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [testingKey, setTestingKey] = useState(null);
  const pageSize = 10;

  const hasLoadedRef = useRef(false);
  const isDirtyRef = useRef(false);

  const loadConfig = useCallback(async (forceRefresh = false) => {
    try {
      const cfg = await fetchVoiceOrderAlertConfig(forceRefresh);
      if (!hasLoadedRef.current || !isDirtyRef.current) {
        setConfig(cfg);
        hasLoadedRef.current = true;
      }
    } catch (err) {
      console.warn('loadConfig warning:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig(true);
    return () => {
      stopIncomingOrderAlert();
    };
  }, [loadConfig]);

  const updateGlobalField = (field, value) => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  const updateRestaurantOverride = (restaurantId, patch) => {
    const rid = String(restaurantId);
    isDirtyRef.current = true;
    setIsDirty(true);
    setConfig((prev) => {
      const currentResto = prev.restaurants?.[rid] || {
        rule: 'inherit',
        language: prev.defaultLanguage || 'en-US',
        customText: '',
        customAudioDataUrl: '',
        customAudioName: ''
      };
      return {
        ...prev,
        restaurants: {
          ...(prev.restaurants || {}),
          [rid]: {
            ...currentResto,
            ...patch
          }
        }
      };
    });
  };

  const handleSaveAll = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveVoiceOrderAlertConfig(config);
      setConfig(saved);
      isDirtyRef.current = false;
      setIsDirty(false);
      onShowToast?.('Voice Notification settings saved and synced live to all restaurant panels', 'success');
    } catch (err) {
      onShowToast?.(err?.message || 'Could not save voice settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaster = async () => {
    const nextVal = !config.globalEnabled;
    const updated = { ...config, globalEnabled: nextVal };
    setConfig(updated);
    setSaving(true);
    try {
      const saved = await saveVoiceOrderAlertConfig(updated);
      setConfig(saved);
      isDirtyRef.current = false;
      setIsDirty(false);
      onShowToast?.(
        saved.globalEnabled
          ? 'Global Incoming Order Voice Alerts ACTIVATED'
          : 'Global Incoming Order Voice Alerts PAUSED',
        'success'
      );
    } catch (err) {
      onShowToast?.(err?.message || 'Failed to update global voice switch', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setConfig((prev) => ({
      ...DEFAULT_VOICE_ALERT_CONFIG,
      restaurants: prev.restaurants || {}
    }));
    onShowToast?.('Global voice defaults loaded into form. Click "Save All Settings" to apply.', 'info');
  };

  const handleTestVoice = async (key, effectiveCfg) => {
    await unlockBrowserAudio();
    if (testingKey === key) {
      stopIncomingOrderAlert();
      setTestingKey(null);
      return;
    }
    setTestingKey(key);
    await speakIncomingOrderAlert({
      effectiveCfg: { ...effectiveCfg, enabled: true },
      pendingCount: 1,
      onEnd: () => {
        setTestingKey((cur) => (cur === key ? null : cur));
      }
    });
  };

  const handleAudioUpload = (restaurantId, file) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      onShowToast?.('Audio clip must be under 500 KB (MP3/WAV/OGG).', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateRestaurantOverride(restaurantId, {
        customAudioDataUrl: String(reader.result || ''),
        customAudioName: file.name || 'voice-alert.mp3'
      });
      onShowToast?.(`Loaded custom audio "${file.name}". Click Save All Settings to sync.`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return restaurants || [];
    return (restaurants || []).filter(
      (r) =>
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.slug || '').toLowerCase().includes(q) ||
        String(r.id || '').toLowerCase().includes(q)
    );
  }, [restaurants, searchQuery]);

  const pagedRestaurants = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRestaurants.slice(start, start + pageSize);
  }, [filteredRestaurants, currentPage]);

  const activeRestaurantsCount = useMemo(() => {
    return (restaurants || []).filter((r) => resolveRestaurantVoiceConfig(config, r.id).enabled).length;
  }, [restaurants, config]);

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#EA580C] shrink-0">
            <Volume2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                System Configuration — Voice Order Alerts
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Bell className="w-3.5 h-3.5" />
                <span>{activeRestaurantsCount} / {(restaurants || []).length} Restaurants Active</span>
              </span>
              {isDirty && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Controls the female voice loop in Restaurant Panels (&quot;Sir, 1 new incoming order arrived&quot;) while Pending orders remain unaccepted.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleToggleMaster}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all shadow-xs border ${
              config.globalEnabled
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600'
                : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-800'
            }`}
          >
            {config.globalEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>Global Voice: {config.globalEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF7400] to-[#EE5200] hover:brightness-105 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
          </button>
        </div>
      </div>

      {/* Global Defaults Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Global Voice Loop &amp; Default English Announcement
              </h2>
              <p className="text-xs text-slate-500">
                Applies to all restaurants set to &quot;Follow Global&quot;. Stops automatically once Pending orders move to Preparing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTestVoice('__global__', resolveRestaurantVoiceConfig(config, '__none__'))}
            className="px-3.5 py-1.5 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-[#EA580C] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            {testingKey === '__global__' ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{testingKey === '__global__' ? 'Stop Test' : 'Test Default Female Voice'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
              <Clock className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>Repeat Interval (Seconds)</span>
            </label>
            <input
              type="number"
              min="3"
              max="60"
              step="1"
              value={config.repeatIntervalSeconds}
              onChange={(e) => updateGlobalField('repeatIntervalSeconds', e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900"
            />
            <p className="text-[11px] text-slate-500">Default: every 5 seconds while Pending.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="flex items-center justify-between text-xs font-extrabold text-slate-700">
              <span>Voice Volume</span>
              <span className="text-[#EA580C]">{Math.round((config.volume ?? 1) * 100)}%</span>
            </label>
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.05"
              value={config.volume}
              onChange={(e) => updateGlobalField('volume', Number(e.target.value))}
              className="w-full accent-[#EA580C] cursor-pointer mt-2"
            />
            <p className="text-[11px] text-slate-500">Controls both bell chime &amp; speaker.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              <span>Default Platform Language</span>
            </label>
            <select
              value={config.defaultLanguage}
              onChange={(e) => updateGlobalField('defaultLanguage', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 cursor-pointer"
            >
              {VOICE_LANGUAGE_PRESETS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">English recommended as global default.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div className="text-xs font-extrabold text-slate-700">Soft Chime Before Voice</div>
            <label className="inline-flex items-center gap-2.5 mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(config.chimeBeforeVoice)}
                onChange={(e) => updateGlobalField('chimeBeforeVoice', e.target.checked)}
                className="w-4 h-4 accent-[#EA580C] rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-700">
                Play 2-tone restaurant bell chime first
              </span>
            </label>
            <p className="text-[11px] text-slate-500 mt-1">Helps catch attention in busy kitchens.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              English Singular Message (1 Pending Order)
            </label>
            <input
              type="text"
              value={config.defaultSingularText}
              onChange={(e) => updateGlobalField('defaultSingularText', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-1">
              English Plural Message (Multiple Pending — use {'{count}'})
            </label>
            <input
              type="text"
              value={config.defaultPluralText}
              onChange={(e) => updateGlobalField('defaultPluralText', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-900"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs text-slate-700 flex items-start gap-2">
          <Info className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
          <span>
            <strong>Native Voice &amp; Studio MP3 Support:</strong> By default every restaurant announces in English, or you can switch any restaurant below to its native country language (e.g. Bengali, Hindi, Arabic, Urdu) or upload a custom female studio MP3/WAV clip.
          </span>
        </div>
      </div>

      {/* Restaurant-Wise Voice Notification Control Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Restaurant-Wise Voice &amp; Language Controls
              </h2>
              <p className="text-xs text-slate-500">
                Enable/disable per restaurant, set native country language, customize phrase, or upload studio audio.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search restaurant..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-orange-500/30"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Restaurant</th>
                <th className="py-3 px-3">Voice Rule</th>
                <th className="py-3 px-3">Native Language</th>
                <th className="py-3 px-3">Custom Text / Studio MP3</th>
                <th className="py-3 px-4 text-right">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pagedRestaurants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No restaurants match your search.
                  </td>
                </tr>
              ) : (
                pagedRestaurants.map((r) => {
                  const rid = String(r.id);
                  const ov = config.restaurants?.[rid] || {};
                  const eff = resolveRestaurantVoiceConfig(config, rid);
                  const preset = VOICE_LANGUAGE_PRESETS.find((p) => p.code === eff.language) || VOICE_LANGUAGE_PRESETS[0];
                  const rowTestKey = `resto_${rid}`;

                  return (
                    <tr key={rid} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={r.logo || '/monkey_bhai_logo.png'}
                            alt={r.name}
                            className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-extrabold text-slate-900">{r.name}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  eff.enabled
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                {eff.enabled ? 'VOICE ON' : 'VOICE OFF'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <select
                          value={ov.rule || 'inherit'}
                          onChange={(e) => updateRestaurantOverride(rid, { rule: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          <option value="inherit">Follow Global</option>
                          <option value="on">Force ON</option>
                          <option value="off">Force OFF</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-3">
                        <select
                          value={eff.language}
                          onChange={(e) => updateRestaurantOverride(rid, { language: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          {VOICE_LANGUAGE_PRESETS.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-3 space-y-2 min-w-[260px]">
                        <input
                          type="text"
                          value={ov.customText || ''}
                          onChange={(e) => updateRestaurantOverride(rid, { customText: e.target.value })}
                          placeholder={preset.singular}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer">
                            <Upload className="w-3 h-3 text-[#EA580C]" />
                            <span>{ov.customAudioName ? 'Change MP3' : 'Upload MP3/WAV'}</span>
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                handleAudioUpload(rid, e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {ov.customAudioDataUrl && (
                            <button
                              type="button"
                              onClick={() => updateRestaurantOverride(rid, { customAudioDataUrl: '', customAudioName: '' })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{ov.customAudioName || 'Custom Audio'}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleTestVoice(rowTestKey, eff)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer transition-all ${
                            testingKey === rowTestKey
                              ? 'border-rose-300 bg-rose-50 text-rose-700'
                              : 'border-orange-200 bg-orange-50 hover:bg-orange-100 text-[#EA580C]'
                          }`}
                        >
                          {testingKey === rowTestKey ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Test</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={filteredRestaurants.length}
          currentPage={currentPage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          itemLabel="restaurants"
        />
      </div>
    </form>
  );
}
