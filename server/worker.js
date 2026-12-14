// Anonymous telemetry and demo leads for MetaCity Preview. D1 is the only storage.

const MAX_BODY = 32 * 1024;
const MAX_EVENTS = 50;
const MAX_NAME = 64;
const ALLOWED = ['https://noeplantier.github.io', 'http://localhost:8017'];
const PARTNERS = ['Canggu', 'LeMarais', 'Shibuya'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cors(request, env, extra = {}) {
  const origin = request.headers.get('Origin') || '';
  const configured = (env.ALLOWED_ORIGIN || '').trim();
  const allowed = ALLOWED.includes(origin) || (configured && origin === configured) ? origin : ALLOWED[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    ...extra,
  };
}

function reply(request, env, body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors(request, env, { 'Content-Type': 'application/json; charset=utf-8' }) });
}

function reject(request, env, error, status) {
  return reply(request, env, { ok: false, error }, status);
}

async function readJSON(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return undefined; }
}

function normalizeEvent(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) return null;
  if (typeof event.name !== 'string') return null;
  const name = event.name.trim();
  if (!name || name.length > MAX_NAME) return null;
  const raw = event.props;
  const props = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return { name, props: JSON.stringify(props) };
}

function field(value, max) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.length > max) return null;
  return value.trim();
}

function normalizeLead(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const email = field(body.email, 254);
  const message = field(body.message, 2000);
  if (!email || message === null || !EMAIL.test(email) || body.consent !== true) return null;
  return {
    email,
    name: field(body.name, 100) ?? '',
    venue: field(body.venue, 120) ?? '',
    city: field(body.city, 80) ?? '',
    type: field(body.type, 40) ?? '',
    message,
    consent: 1,
  };
}

function sameToken(given, expected) {
  if (typeof given !== 'string' || typeof expected !== 'string' || !expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function eventsRoute(request, env) {
  const body = await readJSON(request);
  if (body === null) return reject(request, env, 'Payload too large', 413);
  if (body === undefined || !Array.isArray(body) || body.length < 1 || body.length > MAX_EVENTS) {
    return reject(request, env, 'Expected between 1 and 50 events', 400);
  }
  const events = body.map(normalizeEvent);
  if (events.some(event => !event)) return reject(request, env, 'Invalid event', 400);
  const statement = env.DB.prepare('INSERT INTO events (name, props) VALUES (?, ?)');
  await env.DB.batch(events.map(event => statement.bind(event.name, event.props)));
  return reply(request, env, { ok: true, count: events.length }, 201);
}

async function leadsRoute(request, env) {
  const body = await readJSON(request);
  if (body === null) return reject(request, env, 'Payload too large', 413);
  const lead = normalizeLead(body);
  if (!lead) return reject(request, env, 'Invalid lead', 400);
  await env.DB.prepare('INSERT INTO leads (email, name, venue, city, type, message, consent) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(lead.email, lead.name, lead.venue, lead.city, lead.type, lead.message, lead.consent).run();
  // Only an aggregate counter is kept for the funnel; no lead detail enters the event stream.
  await env.DB.prepare('INSERT INTO events (name, props) VALUES (?, ?)').bind('lead_submit', '{}').run();
  return reply(request, env, { ok: true }, 201);
}

async function statsRoute(request, env, url) {
  const auth = request.headers.get('Authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : url.searchParams.get('token') || '';
  if (!sameToken(given, env.STATS_TOKEN)) return reject(request, env, 'Unauthorized', 401);
  const since = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
  const events = { preview_open: 0, booking_click: 0, lead_submit: 0 };
  const counts = await env.DB.prepare('SELECT name, COUNT(*) AS n FROM events WHERE created_at >= ? GROUP BY name').all(since);
  for (const row of counts.results || []) if (row.name in events) events[row.name] = row.n;
  const partners = Object.fromEntries(PARTNERS.map(name => [name, 0]));
  const clicks = await env.DB.prepare("SELECT json_extract(props, '$.partner') AS partner, COUNT(*) AS n FROM events WHERE name = 'booking_click' AND created_at >= ? GROUP BY partner").all(since);
  for (const row of clicks.results || []) if (row.partner in partners) partners[row.partner] = row.n;
  const leadRows = await env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?').all(since);
  const districts = await env.DB.prepare("SELECT json_extract(props, '$.district') AS district, COUNT(*) AS n FROM events WHERE name = 'preview_open' AND created_at >= ? AND json_extract(props, '$.district') IS NOT NULL GROUP BY district ORDER BY n DESC LIMIT 10").all(since);
  return reply(request, env, {
    days: 30,
    events,
    partners,
    leads: leadRows.results?.[0]?.n || 0,
    top_districts: (districts.results || []).map(row => ({ district: row.district, count: row.n })),
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request, env) });
      if (url.pathname === '/api/health' && request.method === 'GET') return reply(request, env, { ok: true });
      if (url.pathname === '/api/events' && request.method === 'POST') return await eventsRoute(request, env);
      if (url.pathname === '/api/leads' && request.method === 'POST') return await leadsRoute(request, env);
      if (url.pathname === '/api/stats' && request.method === 'GET') return await statsRoute(request, env, url);
      return reject(request, env, 'Not found', 404);
    } catch (error) {
      console.error('worker error:', error?.message || 'unknown');
      return reject(request, env, 'Internal error', 500);
    }
  },
};
