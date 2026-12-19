// PhoneMenu Incoming Order Voice Notification Service & Speech/Chime Engine
// Persists config in public.platform_settings (id = 'voice_order_alert_config_v1') with localStorage fallback.
import { supabase } from '../../lib/supabaseClient';

const VOICE_CONFIG_ID = 'voice_order_alert_config_v1';
const VOICE_LOCAL_KEY = 'dgm_voice_order_alert_config_v1';
const CACHE_TTL_MS = 15000;

export const VOICE_LANGUAGE_PRESETS = [
  {
    code: 'en-US',
    label: 'English (Default)',
    singular: 'Sir, 1 new incoming order arrived',
    plural: 'Sir, {count} new incoming orders arrived'
  },
  {
    code: 'bn-BD',
    label: 'Bengali (বাংলা)',
    singular: 'স্যার, ১টি নতুন অর্ডার এসেছে',
    plural: 'স্যার, {count}টি নতুন অর্ডার এসেছে'
  },
  {
    code: 'hi-IN',
    label: 'Hindi (हिन्दी)',
    singular: 'सर, 1 नया ऑर्डर आया है',
    plural: 'सर, {count} नए ऑर्डर आए हैं'
  },
  {
    code: 'ar-SA',
    label: 'Arabic (العربية)',
    singular: 'سيدي، وصل طلب جديد',
    plural: 'سيدي، وصل {count} طلبات جديدة'
  },
  {
    code: 'ur-PK',
    label: 'Urdu (اردو)',
    singular: 'سر، 1 نیا آرڈر آیا ہے',
    plural: 'سر، {count} نئے آرڈر آئے ہیں'
  },
  {
    code: 'ms-MY',
    label: 'Malay (Bahasa Melayu)',
    singular: 'Tuan, 1 pesanan baharu diterima',
    plural: 'Tuan, {count} pesanan baharu diterima'
  },
  {
    code: 'es-ES',
    label: 'Spanish (Español)',
    singular: 'Señor, ha llegado 1 nuevo pedido',
    plural: 'Señor, han llegado {count} nuevos pedidos'
  },
  {
    code: 'fr-FR',
    label: 'French (Français)',
    singular: 'Monsieur, 1 nouvelle commande est arrivée',
    plural: 'Monsieur, {count} nouvelles commandes sont arrivées'
  }
];

export const DEFAULT_VOICE_ALERT_CONFIG = {
  globalEnabled: true,
  repeatIntervalSeconds: 5,
  volume: 1.0,
  speechRate: 0.96,
  speechPitch: 1.08,
  chimeBeforeVoice: true,
  defaultLanguage: 'en-US',
  defaultSingularText: 'Sir, 1 new incoming order arrived',
  defaultPluralText: 'Sir, {count} new incoming orders arrived',
  restaurants: {}
  // restaurants[restoId] = { rule: 'inherit' | 'on' | 'off', language: 'en-US', customText: '', customAudioDataUrl: '', customAudioName: '' }
};

let memoryCache = null;
let memoryCacheAt = 0;

export const normalizeVoiceAlertConfig = (raw) => {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    globalEnabled: src.globalEnabled !== undefined ? Boolean(src.globalEnabled) : true,
    repeatIntervalSeconds: Math.max(3, Math.min(60, Number(src.repeatIntervalSeconds ?? 5))),
    volume: Math.max(0.1, Math.min(1, Number(src.volume ?? 1))),
    speechRate: Math.max(0.7, Math.min(1.4, Number(src.speechRate ?? 0.96))),
    speechPitch: Math.max(0.8, Math.min(1.4, Number(src.speechPitch ?? 1.08))),
    chimeBeforeVoice: src.chimeBeforeVoice !== undefined ? Boolean(src.chimeBeforeVoice) : true,
    defaultLanguage: src.defaultLanguage || 'en-US',
    defaultSingularText: src.defaultSingularText || 'Sir, 1 new incoming order arrived',
    defaultPluralText: src.defaultPluralText || 'Sir, {count} new incoming orders arrived',
    restaurants: src.restaurants && typeof src.restaurants === 'object' ? src.restaurants : {}
  };
};

export const fetchVoiceOrderAlertConfig = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && memoryCache && now - memoryCacheAt < CACHE_TTL_MS) {
    return memoryCache;
  }

  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('platform_name')
      .eq('id', VOICE_CONFIG_ID)
      .maybeSingle();

    if (!error && data?.platform_name) {
      const parsed = JSON.parse(data.platform_name);
      const norm = normalizeVoiceAlertConfig(parsed);
      memoryCache = norm;
      memoryCacheAt = now;
      try {
        localStorage.setItem(VOICE_LOCAL_KEY, JSON.stringify(norm));
      } catch {}
      return norm;
    }
  } catch (err) {
    console.warn('fetchVoiceOrderAlertConfig fallback:', err?.message || err);
  }

  try {
    const localRaw = localStorage.getItem(VOICE_LOCAL_KEY);
    if (localRaw) {
      const norm = normalizeVoiceAlertConfig(JSON.parse(localRaw));
      memoryCache = norm;
      memoryCacheAt = now;
      return norm;
    }
  } catch {}

  const def = normalizeVoiceAlertConfig(DEFAULT_VOICE_ALERT_CONFIG);
  memoryCache = def;
  memoryCacheAt = now;
  return def;
};

export const saveVoiceOrderAlertConfig = async (nextConfig) => {
  const norm = normalizeVoiceAlertConfig(nextConfig);
  const payloadStr = JSON.stringify(norm);

  const { error } = await supabase
    .from('platform_settings')
    .upsert(
      [
        {
          id: VOICE_CONFIG_ID,
          platform_name: payloadStr,
          updated_at: new Date().toISOString()
        }
      ],
      { onConflict: 'id' }
    );

  if (error) {
    throw new Error(error.message || 'Could not save voice alert configuration.');
  }

  memoryCache = norm;
  memoryCacheAt = Date.now();
  try {
    localStorage.setItem(VOICE_LOCAL_KEY, payloadStr);
  } catch {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('voice_order_alert_config_updated', { detail: norm }));
  }
  return norm;
};

export const resolveRestaurantVoiceConfig = (config, restaurantId) => {
  const base = normalizeVoiceAlertConfig(config);
  const rid = String(restaurantId || '');
  const override = base.restaurants?.[rid] || {};
  const rule = override.rule || 'inherit';
  const enabled = rule === 'on' ? true : rule === 'off' ? false : Boolean(base.globalEnabled);
  const language = override.language || base.defaultLanguage || 'en-US';
  const preset =
    VOICE_LANGUAGE_PRESETS.find((p) => p.code === language) || VOICE_LANGUAGE_PRESETS[0];

  return {
    enabled,
    rule,
    language,
    preset,
    customText: String(override.customText || '').trim(),
    customAudioDataUrl: String(override.customAudioDataUrl || ''),
    customAudioName: String(override.customAudioName || ''),
    repeatIntervalSeconds: base.repeatIntervalSeconds,
    volume: base.volume,
    speechRate: base.speechRate,
    speechPitch: base.speechPitch,
    chimeBeforeVoice: base.chimeBeforeVoice,
    defaultSingularText: base.defaultSingularText,
    defaultPluralText: base.defaultPluralText
  };
};

export const buildVoiceAnnouncementText = (effectiveCfg, pendingCount = 1) => {
  const count = Math.max(1, Number(pendingCount || 1));
  if (effectiveCfg?.customText) {
    return effectiveCfg.customText.replace(/\{count\}/gi, String(count));
  }
  const preset = effectiveCfg?.preset || VOICE_LANGUAGE_PRESETS[0];
  if (effectiveCfg?.language === 'en-US') {
    const singular = effectiveCfg.defaultSingularText || preset.singular;
    const plural = effectiveCfg.defaultPluralText || preset.plural;
    return (count === 1 ? singular : plural).replace(/\{count\}/gi, String(count));
  }
  return (count === 1 ? preset.singular : preset.plural).replace(/\{count\}/gi, String(count));
};

// AudioContext & Chime Engine
let sharedAudioCtx = null;
let activeAudioElement = null;
let activeSafetyTimer = null;

const canUseAudioContextNow = (allowCreate = false) => {
  if (typeof window === 'undefined') return false;
  if (sharedAudioCtx) return true;
  if (!allowCreate) return false;
  if (typeof navigator !== 'undefined' && navigator.userActivation) {
    return navigator.userActivation.hasBeenActive || navigator.userActivation.isActive;
  }
  return true;
};

const getAudioContext = ({ allowCreate = false } = {}) => {
  if (typeof window === 'undefined') return null;
  if (!canUseAudioContextNow(allowCreate)) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};

export const unlockBrowserAudio = async () => {
  try {
    const ctx = getAudioContext({ allowCreate: true });
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
    return Boolean(ctx && ctx.state === 'running') || (typeof window !== 'undefined' && Boolean(window.speechSynthesis));
  } catch {
    return false;
  }
};

export const playSoftOrderChime = (volume = 1.0) => {
  return new Promise((resolve) => {
    try {
      const ctx = getAudioContext({ allowCreate: false });
      if (!ctx || ctx.state !== 'running') {
        resolve();
        return;
      }
      const now = ctx.currentTime;
      const gainLevel = Math.max(0.05, Math.min(0.45, Number(volume || 1) * 0.25));

      const playTone = (freq, startAt, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(gainLevel, startAt + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + dur + 0.02);
      };

      // Pleasant 2-note restaurant bell ding-dong
      playTone(880, now, 0.18);
      playTone(1174.66, now + 0.16, 0.26);
      setTimeout(resolve, 440);
    } catch {
      resolve();
    }
  });
};

const FEMALE_VOICE_HINTS = [
  'female',
  'woman',
  'zira',
  'jenny',
  'aria',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'veena',
  'lekha',
  'kalpana',
  'heera',
  'swara',
  'tanisha',
  'nisha',
  'susan',
  'hazel',
  'libby',
  'sonia',
  'natasha',
  'claire',
  'monica',
  'amelie',
  'aurelie',
  'salma',
  'rana',
  'hoda',
  'laila',
  'fatima',
  'uzma',
  'yasmin',
  'google us english',
  'google uk english female'
];

export const pickBestFemaleVoice = (langCode = 'en-US') => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const targetLower = String(langCode || 'en-US').toLowerCase();
  const baseLang = targetLower.split('-')[0];

  const langMatched = voices.filter((v) => {
    const vl = String(v.lang || '').toLowerCase();
    return vl === targetLower || vl.startsWith(`${baseLang}-`) || vl === baseLang;
  });

  const pool = langMatched.length > 0 ? langMatched : voices;
  const femaleMatch = pool.find((v) => {
    const nm = String(v.name || '').toLowerCase();
    return FEMALE_VOICE_HINTS.some((hint) => nm.includes(hint));
  });

  return femaleMatch || pool[0] || null;
};

export const stopIncomingOrderAlert = () => {
  if (activeSafetyTimer) {
    clearTimeout(activeSafetyTimer);
    activeSafetyTimer = null;
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {}
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
};

export const speakIncomingOrderAlert = async ({
  effectiveCfg,
  pendingCount = 1,
  onEnd
}) => {
  stopIncomingOrderAlert();

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (activeSafetyTimer) {
      clearTimeout(activeSafetyTimer);
      activeSafetyTimer = null;
    }
    onEnd?.();
  };

  if (effectiveCfg?.chimeBeforeVoice) {
    await playSoftOrderChime(effectiveCfg.volume ?? 1.0);
  }

  // Prefer uploaded studio audio clip if configured for this restaurant
  if (effectiveCfg?.customAudioDataUrl) {
    try {
      const audio = new Audio(effectiveCfg.customAudioDataUrl);
      audio.volume = Math.max(0.1, Math.min(1, Number(effectiveCfg.volume ?? 1)));
      activeAudioElement = audio;
      audio.onended = finish;
      audio.onerror = finish;
      activeSafetyTimer = setTimeout(finish, 12000);
      await audio.play();
      return;
    } catch {
      activeAudioElement = null;
      // Fallback seamlessly to female TTS if custom audio playback fails
    }
  }

  if (typeof window === 'undefined' || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance === 'undefined') {
    finish();
    return;
  }

  try {
    const text = buildVoiceAnnouncementText(effectiveCfg, pendingCount);
    const utter = new window.SpeechSynthesisUtterance(text);
    const targetLang = effectiveCfg?.language || 'en-US';
    utter.lang = targetLang;
    utter.volume = Math.max(0.1, Math.min(1, Number(effectiveCfg?.volume ?? 1)));
    utter.rate = Number(effectiveCfg?.speechRate ?? 0.96);
    utter.pitch = Number(effectiveCfg?.speechPitch ?? 1.08);

    const bestVoice = pickBestFemaleVoice(targetLang);
    if (bestVoice) {
      utter.voice = bestVoice;
    }

    utter.onend = finish;
    utter.onerror = finish;
    activeSafetyTimer = setTimeout(finish, 9000);
    window.speechSynthesis.speak(utter);
  } catch {
    finish();
  }
};
