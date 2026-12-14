// Anonymous events: a bounded local queue, sent to the Worker only when one is configured.

const KEY = 'mc-events';
const SEEN = 'mc-partners-seen';
const LIMIT = 50;
const BATCH = 10;
const INTERVAL = 10000;
const CONFIGURED = (document.querySelector('meta[name="metacity-api"]')?.content || '').trim();
const ENDPOINT = CONFIGURED.replace(/\/+$/, '');
let SAME_ORIGIN = false;
try { SAME_ORIGIN = !!ENDPOINT && new URL(ENDPOINT, location.href).origin === location.origin; }
catch { SAME_ORIGIN = false; }

const sessionStart = Date.now();
const districts = new Set();
let queue = [];
let seen = new Set();
let timer = 0;
let sending = false;

function load() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    queue = Array.isArray(stored) ? stored.slice(-LIMIT) : [];
    const marked = JSON.parse(sessionStorage.getItem(SEEN) || '[]');
    seen = new Set(Array.isArray(marked) ? marked : []);
  } catch { queue = []; seen = new Set(); }
}

function save() {
  try { sessionStorage.setItem(KEY, JSON.stringify(queue)); }
  catch { /* storage can be disabled */ }
}

export function track(name, props = {}) {
  try {
    if (name === 'preview_open' && props.district) districts.add(props.district);
    queue.push({ name, props, t: Date.now() });
    if (queue.length > LIMIT) queue = queue.slice(-LIMIT);
    save();
    if (queue.length >= BATCH) flush();
  } catch { /* analytics never breaks the interface */ }
}

// One partner impression per district and per session, even if the card is shown again.
export function partnerImpression(district) {
  if (!district || seen.has(district)) return;
  try {
    seen.add(district);
    sessionStorage.setItem(SEEN, JSON.stringify([...seen]));
  } catch { /* storage can be disabled */ }
  track('partner_impression', { district });
}

function accepted(events) {
  queue = queue.filter(event => !events.includes(event));
  save();
}

export function flush() {
  if (!ENDPOINT || !queue.length || sending) return;   // no Worker: keep everything for later
  const events = queue.slice();
  sending = true;
  fetch(`${ENDPOINT}/api/events`, {
    method: 'POST',
    body: JSON.stringify(events),
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    keepalive: true,
  }).then(response => {
    if (response.ok) accepted(events);
    else { queue = queue.slice(-LIMIT); save(); }      // keep the queue intact on failure
  }).catch(() => {
    if (SAME_ORIGIN && navigator.sendBeacon) {
      try {
        if (navigator.sendBeacon(`${ENDPOINT}/api/events`, new Blob([JSON.stringify(events)], { type: 'text/plain;charset=UTF-8' }))) {
          accepted(events);
          return;
        }
      } catch { /* fall through */ }
    }
    queue = queue.slice(-LIMIT); save();                // network error: keep the last 50
  }).finally(() => { sending = false; });
}

export function sessionEnd() {
  track('session_end', { duration: Math.round((Date.now() - sessionStart) / 1000), districts: districts.size });
  flush();
}

export function startAnalytics() {
  load();
  timer = setInterval(() => flush(), INTERVAL);
  timer?.unref?.();
  for (const type of ['pagehide', 'visibilitychange']) {
    window.addEventListener(type, () => {
      if (type === 'visibilitychange' && !document.hidden) return;
      sessionEnd();
    });
  }
}
