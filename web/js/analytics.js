// Anonymous events: a bounded local queue, flushed to /api/events when the endpoint exists.

const KEY = 'mc-events';
const LIMIT = 50;
const BATCH = 10;
const INTERVAL = 10000;
const ENDPOINT = '/api/events';

const sessionStart = Date.now();
const districts = new Set();
let queue = [];
let timer = 0;
let endpoint = null;

function load() {
  try { queue = JSON.parse(sessionStorage.getItem(KEY) || '[]').slice(-LIMIT); }
  catch { queue = []; }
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

export function flush() {
  if (!queue.length) return;
  const events = queue;
  queue = [];
  save();
  if (!endpoint) return;                       // no backend: drop silently, keep the viewer fast
  try {
    const body = JSON.stringify(events);
    if (navigator.sendBeacon) {
      if (!navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }))) return;
    } else {
      fetch(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    }
  } catch { /* a failed beacon must never surface */ }
}

export function sessionEnd() {
  track('session_end', { duration: Math.round((Date.now() - sessionStart) / 1000), districts: districts.size });
  flush();
}

export function startAnalytics() {
  load();
  probeEndpoint();
  timer = setInterval(() => flush(), INTERVAL);
  timer?.unref?.();
  for (const type of ['pagehide', 'visibilitychange']) {
    window.addEventListener(type, () => {
      if (type === 'visibilitychange' && !document.hidden) return;
      sessionEnd();
    });
  }
}

// Probe once in the background; a 404 or any offline error simply disables sending.
function probeEndpoint() {
  fetch(ENDPOINT, { method: 'OPTIONS' }).then(response => {
    if (response.ok) endpoint = ENDPOINT;
  }).catch(() => {});
}
