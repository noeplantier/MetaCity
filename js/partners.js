// Partner config: public API when available, static JSON fallback for offline mode.
import { track } from './analytics.js';

const KEY = 'mc-partners';
const SEEN = 'mc-partners-seen';
const TTL = 60000;
const ENDPOINT = (document.querySelector('meta[name="metacity-api"]')?.content || '').trim().replace(/\/+$/, '');

let partners = null;
let loadedAt = 0;
let seen = null;

function readSeen() {
  if (seen) return seen;
  try {
    const stored = JSON.parse(sessionStorage.getItem(SEEN) || '[]');
    seen = new Set(Array.isArray(stored) ? stored : []);
  } catch { seen = new Set(); }
  return seen;
}

function isActive(partner) {
  return !!partner && partner.active === true && typeof partner.url === 'string' && partner.url.startsWith('https://');
}

async function fetchJSON(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

function fromCache() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.at !== 'number' || typeof data.partners !== 'object') return null;
    if (Date.now() - data.at > TTL) return null;
    return data.partners;
  } catch { return null; }
}

function toCache(value) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), partners: value })); }
  catch { /* storage can be disabled */ }
}

export async function fallback() {
  const data = await fetchJSON('data/partners.json');
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export async function loadPartners() {
  if (partners && Date.now() - loadedAt < TTL) return partners;
  const cached = fromCache();
  if (cached) { partners = cached; loadedAt = Date.now(); return partners; }
  if (ENDPOINT) {
    try {
      const data = await fetchJSON(`${ENDPOINT}/api/partners`);
      if (data && typeof data.partners === 'object' && data.partners) {
        partners = data.partners;
        loadedAt = Date.now();
        toCache(partners);
        return partners;
      }
    } catch { /* fall back to static file */ }
  }
  try { partners = await fallback(); }
  catch { partners = {}; }
  loadedAt = Date.now();
  return partners;
}

export function getPartner(district) {
  const partner = partners?.[district];
  return isActive(partner) ? partner : null;
}

export function buildUrl(partner) {
  if (!partner || typeof partner.url !== 'string') return '';
  const base = partner.url.trim();
  if (!base.startsWith('https://')) return '';
  const utm = typeof partner.utm === 'string' ? partner.utm.trim() : '';
  if (!utm) return base;
  try {
    const url = new URL(base);
    const extra = new URLSearchParams(utm.replace(/^\?/, ''));
    for (const [key, value] of extra) if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    return url.toString();
  } catch {
    if (base.includes('?')) return base + '&' + utm.replace(/^\?/, '');
    return base + (utm.startsWith('?') ? utm : '?' + utm);
  }
}

export function trackImpression(partner, district) {
  if (!district || !isActive(partner)) return;
  const marks = readSeen();
  if (marks.has(district)) return;
  marks.add(district);
  try { sessionStorage.setItem(SEEN, JSON.stringify([...marks])); }
  catch { /* storage can be disabled */ }
  track('partner_impression', { district });
}
