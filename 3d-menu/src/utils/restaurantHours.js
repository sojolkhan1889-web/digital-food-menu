export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const VALID_SCHEDULES = ['daily', 'custom', 'always', 'closed'];
const VALID_DAY_MODES = ['timed', 'always', 'closed'];
const MAX_FAVICON_BYTES = 2 * 1024 * 1024; // 2 MiB
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Returns true if the restaurant has saved a valid opening hours configuration.
 */
export function hasConfiguredOpeningHours(hours) {
  return Boolean(
    hours &&
      typeof hours === 'object' &&
      VALID_SCHEDULES.includes(hours.schedule)
  );
}

/**
 * Converts a raw opening_hours record (possibly null) into a controlled editable shape.
 */
export function createEditableOpeningHours(raw, fallbackZone = 'Asia/Dhaka') {
  const safeZone = (raw && typeof raw.zone === 'string' && raw.zone.trim())
    ? raw.zone.trim()
    : (fallbackZone || 'Asia/Dhaka');
  const start = (raw && typeof raw.start === 'string' && /^\d{2}:\d{2}$/.test(raw.start))
    ? raw.start
    : '10:00';
  const end = (raw && typeof raw.end === 'string' && /^\d{2}:\d{2}$/.test(raw.end))
    ? raw.end
    : '23:00';
  const schedule = (raw && VALID_SCHEDULES.includes(raw.schedule))
    ? raw.schedule
    : 'daily';

  const days = DAY_NAMES.map((_, i) => {
    const src = Array.isArray(raw?.days) ? raw.days[i] : null;
    const mode = src && VALID_DAY_MODES.includes(src.mode) ? src.mode : 'timed';
    const dStart = (src && typeof src.start === 'string' && /^\d{2}:\d{2}$/.test(src.start))
      ? src.start
      : start;
    const dEnd = (src && typeof src.end === 'string' && /^\d{2}:\d{2}$/.test(src.end))
      ? src.end
      : end;
    return { mode, start: dStart, end: dEnd };
  });

  return { schedule, start, end, zone: safeZone, days };
}

/**
 * Safely reads weekday index (0=Sun..6=Sat) and HH:mm time in the given IANA timezone.
 */
function getZonedDayAndTime(now, timeZone) {
  const safeDate = now instanceof Date ? now : new Date(now);
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'UTC',
      weekday: 'long',
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit'
    }).formatToParts(safeDate);
  } catch {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      weekday: 'long',
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit'
    }).formatToParts(safeDate);
  }
  const map = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const dayIndex = Math.max(0, DAY_NAMES.indexOf(map.weekday));
  const hour = map.hour === '24' ? '00' : map.hour;
  const time = `${hour}:${map.minute}`;
  return { dayIndex, time };
}

function getDayRule(hours, dayIndex) {
  if (hours.schedule === 'custom') {
    const r = Array.isArray(hours.days) ? hours.days[dayIndex] : null;
    return {
      mode: r && VALID_DAY_MODES.includes(r.mode) ? r.mode : 'closed',
      start: r?.start || '',
      end: r?.end || ''
    };
  }
  return {
    mode: hours.schedule === 'always' ? 'always' : hours.schedule === 'closed' ? 'closed' : 'timed',
    start: hours.start || '',
    end: hours.end || ''
  };
}

/**
 * Pure function determining whether a restaurant is open right now in its configured timezone.
 * - Opening time is inclusive, closing time is exclusive.
 * - Supports overnight shifts (start > end), including checking the previous day's shift even if today is closed.
 * - Global 'closed' (Temporarily closed) overrides everything.
 * - Equal start === end is treated as invalid (closed).
 */
export function isRestaurantOpen(hours, now = new Date()) {
  if (!hasConfiguredOpeningHours(hours)) return false;
  if (hours.schedule === 'closed') return false;
  if (hours.schedule === 'always') return true;

  const { dayIndex, time } = getZonedDayAndTime(now, hours.zone);

  const checkShift = (dIdx, previous) => {
    const r = getDayRule(hours, dIdx);
    if (r.mode === 'always') return !previous;
    if (r.mode === 'closed' || !r.start || !r.end || r.start === r.end) return false;
    if (previous) return r.start > r.end && time < r.end;
    return time >= r.start && (r.start > r.end || time < r.end);
  };

  return checkShift(dayIndex, false) || checkShift((dayIndex + 6) % 7, true);
}

function formatTime12Hour(hhmm) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

/**
 * Returns a human-friendly next opening hint (e.g. "Opens at 10:00 AM" or "Opens Mon at 10:00 AM")
 * when the restaurant is currently closed on a timed schedule. Returns '' otherwise.
 */
export function getNextOpeningHint(hours, now = new Date()) {
  if (!hasConfiguredOpeningHours(hours)) return '';
  if (hours.schedule === 'closed' || hours.schedule === 'always') return '';
  if (isRestaurantOpen(hours, now)) return '';

  const { dayIndex, time } = getZonedDayAndTime(now, hours.zone);

  for (let offset = 0; offset < 7; offset += 1) {
    const dIdx = (dayIndex + offset) % 7;
    const r = getDayRule(hours, dIdx);
    if (r.mode === 'always') {
      return offset === 0
        ? 'Opens today (24h)'
        : `Opens ${SHORT_DAY_NAMES[dIdx]} (24h)`;
    }
    if (r.mode === 'timed' && r.start && r.end && r.start !== r.end) {
      if (offset === 0) {
        if (time < r.start) {
          return `Opens at ${formatTime12Hour(r.start)}`;
        }
      } else {
        return `Opens ${SHORT_DAY_NAMES[dIdx]} at ${formatTime12Hour(r.start)}`;
      }
    }
  }

  return '';
}

/**
 * Validates and builds a safe Google Maps Directions URL omitting `origin` so Google Maps
 * routes from the customer's current location.
 */
export function buildGoogleMapsDirectionsUrl(rawDest, placeId = '') {
  let q = String(rawDest || '').trim();
  let id = String(placeId || '').trim();
  if (!q) return null;

  if (/^(?:https?:|www\.|maps\.|goo\.gl|google\.)/i.test(q)) {
    try {
      const u = new URL(/^https?:/i.test(q) ? q : `https://${q}`);
      const host = u.hostname.toLowerCase();
      const path = decodeURIComponent(u.pathname);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;

      if (
        (host === 'maps.app.goo.gl' && path.length > 1) ||
        (host === 'goo.gl' && path.startsWith('/maps/'))
      ) {
        return { url: u.href, short: true };
      }

      if (!/^(www\.|maps\.)?google\.(com|com\.bd|co\.uk|co\.in|ae|ca|com\.au)$/.test(host)) {
        return null;
      }

      const s = u.searchParams;
      const coords = path.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
      id = s.get('destination_place_id') || s.get('query_place_id') || id;
      q =
        s.get('destination') ||
        s.get('daddr') ||
        s.get('query') ||
        s.get('q') ||
        (coords && coords.slice(1).join(',')) ||
        path.match(/\/place\/([^/]+)/)?.[1]?.replace(/\+/g, ' ') ||
        path.match(/\/dir\/[^/]*\/([^/]+)/)?.[1]?.replace(/\+/g, ' ') ||
        '';

      if (!q || q.startsWith('@')) return null;
    } catch {
      return null;
    }
  } else if (/^[a-z]+:|:\/\//i.test(q)) {
    return null;
  }

  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', q);
  if (id) url.searchParams.set('destination_place_id', id);
  return { url: url.href };
}

/**
 * Validates a favicon file before upload:
 * - File size <= 2 MiB
 * - Valid PNG magic signature bytes
 * - Decoded dimensions are 1:1 square and >= 32x32 px
 */
export async function validateFaviconPngFile(file) {
  if (!file) return { ok: false, error: 'Please select a PNG image file.' };

  if (file.size > MAX_FAVICON_BYTES) {
    return { ok: false, error: 'Favicon file must be 2 MB or smaller.' };
  }

  try {
    const headerBuf = await file.slice(0, 8).arrayBuffer();
    const header = new Uint8Array(headerBuf);
    const isPng =
      header.length === 8 &&
      PNG_SIGNATURE.every((byte, idx) => header[idx] === byte);
    if (!isPng) {
      return { ok: false, error: 'Only valid PNG (.png) files are allowed for favicons.' };
    }
  } catch {
    return { ok: false, error: 'Could not read the selected file.' };
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image data'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!dataUrl) {
    return { ok: false, error: 'Failed to load favicon preview.' };
  }

  const dims = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });

  if (!dims || !dims.width || !dims.height) {
    return { ok: false, error: 'Invalid or corrupted PNG image.' };
  }

  if (dims.width < 32 || dims.height < 32) {
    return { ok: false, error: `Image is too small (${dims.width}×${dims.height}px). Minimum is 32×32 px.` };
  }

  if (dims.width !== dims.height) {
    return { ok: false, error: `Favicon must be a 1:1 square image (got ${dims.width}×${dims.height}px).` };
  }

  return { ok: true, width: dims.width, height: dims.height, dataUrl };
}

/**
 * Returns the curated list of IANA timezones with Asia/Dhaka, UTC, and device zone prioritized.
 */
export function getAvailableTimeZones(deviceZone = 'Asia/Dhaka') {
  const base = ['Asia/Dhaka', 'UTC'];
  if (deviceZone) base.push(deviceZone);
  try {
    if (typeof Intl.supportedValuesOf === 'function') {
      const supported = Intl.supportedValuesOf('timeZone');
      return Array.from(new Set([...base, ...supported]));
    }
  } catch {
    // Fallback below
  }
  return Array.from(
    new Set([
      ...base,
      'Asia/Dubai',
      'Asia/Kolkata',
      'Asia/Karachi',
      'Asia/Riyadh',
      'Asia/Kuala_Lumpur',
      'Asia/Jakarta',
      'Europe/London',
      'Europe/Berlin',
      'Europe/Paris',
      'Europe/Istanbul',
      'America/New_York',
      'America/Los_Angeles'
    ])
  );
}
