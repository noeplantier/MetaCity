// Anonymous telemetry, demo leads and partner config for MetaCity Preview. D1 is the only storage.

const MAX_BODY = 32 * 1024;
const MAX_EVENTS = 50;
const MAX_NAME = 64;
const ALLOWED = ['https://noeplantier.github.io', 'http://localhost:8017'];
const PARTNERS = ['Canggu', 'LeMarais', 'Shibuya'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTML = /[<>]/;

function cors(request, env, extra = {}) {
  const origin = request.headers.get('Origin') || '';
  const configured = (env.ALLOWED_ORIGIN || '').trim();
  const allowed = ALLOWED.includes(origin) || (configured && origin === configured) ? origin : ALLOWED[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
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

function districtFromPath(pathname, prefix) {
  if (!pathname.startsWith(prefix)) return null;
  const raw = pathname.slice(prefix.length);
  if (!raw || raw.includes('/')) return null;
  try {
    const district = decodeURIComponent(raw).trim();
    if (!district || district.length > 64 || HTML.test(district)) return null;
    return district;
  } catch { return null; }
}

function cleanText(value, max, allowEmpty = true) {
  if (value === undefined || value === null) return allowEmpty ? '' : null;
  if (typeof value !== 'string' || value.length > max) return null;
  const text = value.trim();
  if (!allowEmpty && !text) return null;
  if (HTML.test(text)) return null;
  return text;
}

function normalizePartner(body, district) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const name = cleanText(body.name, 120, false);
  if (!name) return null;
  const category = cleanText(body.category, 80);
  const url = cleanText(body.url, 500);
  const cta = cleanText(body.cta, 120);
  const disclosure = cleanText(body.disclosure ?? 'Partenaire', 80);
  const utm = cleanText(body.utm, 300);
  const active = body.active === true || body.active === 1 ? 1 : body.active === false || body.active === 0 ? 0 : null;
  if ([category, url, cta, disclosure, utm].some(v => v === null) || active === null) return null;
  if (url && !url.startsWith('https://')) return null;
  return { district, active, name, category, url, cta, disclosure: disclosure || 'Partenaire', utm };
}

function partnerRow(row) {
  return {
    district: row.district,
    active: row.active === 1,
    name: row.name || '',
    category: row.category || '',
    url: row.url || '',
    cta: row.cta || '',
    disclosure: row.disclosure || 'Partenaire',
    utm: row.utm || '',
    updated_at: row.updated_at || '',
  };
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
  return reply(request, env, { ok: true }, 201);
}

async function statsPayload(env) {
  const since = new Date(Date.now() - 30 * 86400 * 1000).toISOString();
  const events = { preview_open: 0, booking_click: 0, lead_submit: 0 };
  const counts = await env.DB.prepare('SELECT name, COUNT(*) AS n FROM events WHERE created_at >= ? GROUP BY name').all(since);
  for (const row of counts.results || []) if (row.name in events) events[row.name] = row.n;
  const partners = Object.fromEntries(PARTNERS.map(name => [name, 0]));
  const clicks = await env.DB.prepare("SELECT json_extract(props, '$.partner') AS partner, COUNT(*) AS n FROM events WHERE name = 'booking_click' AND created_at >= ? GROUP BY partner").all(since);
  for (const row of clicks.results || []) if (row.partner in partners) partners[row.partner] = row.n;
  const leadRows = await env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE created_at >= ?').all(since);
  const districts = await env.DB.prepare("SELECT json_extract(props, '$.district') AS district, COUNT(*) AS n FROM events WHERE name = 'preview_open' AND created_at >= ? AND json_extract(props, '$.district') IS NOT NULL GROUP BY district ORDER BY n DESC LIMIT 10").all(since);
  return {
    days: 30,
    events,
    partners,
    leads: leadRows.results?.[0]?.n || 0,
    top_districts: (districts.results || []).map(row => ({ district: row.district, count: row.n })),
  };
}

async function statsRoute(request, env, url) {
  const auth = request.headers.get('Authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : url.searchParams.get('token') || '';
  if (!sameToken(given, env.STATS_TOKEN)) return reject(request, env, 'Unauthorized', 401);
  return reply(request, env, await statsPayload(env));
}

async function publicPartnersRoute(request, env) {
  const rows = await env.DB.prepare('SELECT district, active, name, category, url, cta, disclosure, utm, updated_at FROM partners WHERE active = 1 ORDER BY district').all();
  const partners = {};
  for (const row of rows.results || []) partners[row.district] = partnerRow(row);
  return reply(request, env, { ok: true, partners });
}

async function publicPartnerRoute(request, env, district) {
  const row = await env.DB.prepare('SELECT district, active, name, category, url, cta, disclosure, utm, updated_at FROM partners WHERE district = ? AND active = 1').bind(district).first();
  if (!row) return reject(request, env, 'Not found', 404);
  return reply(request, env, { ok: true, partner: partnerRow(row) });
}

function requireStudio(request, env) {
  const expected = (env.STUDIO_TOKEN || '').trim();
  if (!expected) return { error: reject(request, env, 'Studio not configured', 503) };
  const auth = request.headers.get('Authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!sameToken(given, expected)) return { error: reject(request, env, 'Unauthorized', 401) };
  return { ok: true };
}

async function adminPartnersRoute(request, env) {
  const rows = await env.DB.prepare('SELECT district, active, name, category, url, cta, disclosure, utm, updated_at FROM partners ORDER BY district').all();
  return reply(request, env, { ok: true, partners: (rows.results || []).map(partnerRow) });
}

async function adminPutPartnerRoute(request, env, district) {
  const body = await readJSON(request);
  if (body === null) return reject(request, env, 'Payload too large', 413);
  const partner = normalizePartner(body, district);
  if (!partner) return reject(request, env, 'Invalid partner', 400);
  await env.DB.prepare(`INSERT INTO partners (district, active, name, category, url, cta, disclosure, utm, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(district) DO UPDATE SET
      active = excluded.active,
      name = excluded.name,
      category = excluded.category,
      url = excluded.url,
      cta = excluded.cta,
      disclosure = excluded.disclosure,
      utm = excluded.utm,
      updated_at = CURRENT_TIMESTAMP`)
    .bind(partner.district, partner.active, partner.name, partner.category, partner.url, partner.cta, partner.disclosure, partner.utm).run();
  const row = await env.DB.prepare('SELECT district, active, name, category, url, cta, disclosure, utm, updated_at FROM partners WHERE district = ?').bind(district).first();
  return reply(request, env, { ok: true, partner: partnerRow(row) });
}

async function adminDeletePartnerRoute(request, env, district) {
  await env.DB.prepare(`INSERT INTO partners (district, active, name, category, url, cta, disclosure, utm, updated_at)
    VALUES (?, 0, COALESCE((SELECT name FROM partners WHERE district = ?), 'À remplacer'), (SELECT category FROM partners WHERE district = ?), '', (SELECT cta FROM partners WHERE district = ?), COALESCE((SELECT disclosure FROM partners WHERE district = ?), 'Partenaire'), (SELECT utm FROM partners WHERE district = ?), CURRENT_TIMESTAMP)
    ON CONFLICT(district) DO UPDATE SET active = 0, updated_at = CURRENT_TIMESTAMP`).bind(district, district, district, district, district, district).run();
  const row = await env.DB.prepare('SELECT district, active, name, category, url, cta, disclosure, utm, updated_at FROM partners WHERE district = ?').bind(district).first();
  if (!row) return reject(request, env, 'Not found', 404);
  return reply(request, env, { ok: true, partner: partnerRow(row) });
}

async function adminLeadsRoute(request, env, url) {
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 100);
  const rows = await env.DB.prepare('SELECT id, email, name, venue, city, type, message, consent, created_at FROM leads ORDER BY created_at DESC, id DESC LIMIT ?').bind(limit).all();
  return reply(request, env, { ok: true, leads: rows.results || [] });
}

async function adminStatsRoute(request, env) {
  return reply(request, env, await statsPayload(env));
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

      if (url.pathname === '/api/partners' && request.method === 'GET') return await publicPartnersRoute(request, env);
      const publicPartner = districtFromPath(url.pathname, '/api/partners/');
      if (publicPartner && request.method === 'GET') return await publicPartnerRoute(request, env, publicPartner);

      const adminPartner = districtFromPath(url.pathname, '/api/admin/partners/');
      const isAdmin = url.pathname === '/api/admin/partners' || url.pathname === '/api/admin/leads' || url.pathname === '/api/admin/stats' || !!adminPartner;
      if (isAdmin) {
        const auth = requireStudio(request, env);
        if (auth.error) return auth.error;
        if (url.pathname === '/api/admin/partners' && request.method === 'GET') return await adminPartnersRoute(request, env);
        if (url.pathname === '/api/admin/leads' && request.method === 'GET') return await adminLeadsRoute(request, env, url);
        if (url.pathname === '/api/admin/stats' && request.method === 'GET') return await adminStatsRoute(request, env);
        if (adminPartner && request.method === 'PUT') return await adminPutPartnerRoute(request, env, adminPartner);
        if (adminPartner && request.method === 'DELETE') return await adminDeletePartnerRoute(request, env, adminPartner);
        return reject(request, env, 'Method not allowed', 405);
      }

      return reject(request, env, 'Not found', 404);
    } catch (error) {
      console.error('worker error:', error?.message || 'unknown');
      return reject(request, env, 'Internal error', 500);
    }
  },
};
