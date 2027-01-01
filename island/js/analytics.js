// Small, privacy-first event counter. Keeps totals in localStorage and, only
// when an https analyticsUrl is configured and DNT is off, sends a bare beacon.

const KEY = 'mc-island-stats';
const ALLOWED = new Set(['landing', 'play', 'first-quest', '5-min', 'buy-click', 'photo-export']);
const ONCE = new Set(['first-quest', '5-min']);

let endpoint = '';
let fallback = {};

function httpsUrl(raw) {
  if (typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function readStats() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return { ...fallback };
  }
}

function writeStats(stats) {
  fallback = stats;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(stats));
  } catch {
    // Storage may be blocked in private browsing or strict embeds.
  }
}

function sendBeacon(event, at) {
  if (!endpoint) return;
  try {
    const nav = globalThis.navigator;
    if (!nav || nav.doNotTrack === '1' || typeof nav.sendBeacon !== 'function') return;
    nav.sendBeacon(endpoint, JSON.stringify({ event, at }));
  } catch {
    // Ignore beacon failures so gameplay is never interrupted.
  }
}

export function configure(config = {}) {
  endpoint = httpsUrl(config?.analyticsUrl);
}

export function track(name, more = {}) {
  void more;
  if (!ALLOWED.has(name)) return;
  const stats = readStats();
  const prev = stats[name];
  if (ONCE.has(name) && prev && prev.n >= 1) return;

  const at = new Date().toISOString();
  const n = prev && Number.isFinite(prev.n) ? prev.n + 1 : 1;
  const first = prev && typeof prev.first === 'string' ? prev.first : at;
  stats[name] = { n, first, last: at };
  writeStats(stats);
  sendBeacon(name, at);
}

export function counts() {
  const stats = readStats();
  const out = {};
  for (const [k, v] of Object.entries(stats)) {
    if (ALLOWED.has(k) && v && typeof v === 'object') {
      out[k] = { n: v.n, first: v.first, last: v.last };
    }
  }
  return out;
}
