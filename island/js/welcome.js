// Island Story: what one sees first, made ready while the town still is. A body takes a worker a tenth of a second or more
// (tailor.js), five times that on a telephone: those who stand where one arrives are begun as soon as the town's files say
// who they are, so that they are there when the picture opens.
import { CAST_KEY, chosen, figureOf, outfit } from './cast.js';
import { FRAMES, frameOf, shapeOf, vitals } from './vitals.js';
import { SAVE_KEY } from './story-data.js';
import { Population, Way, parade, parader } from './crowd.js';
import { beforehand } from './characters.js';
import { joined } from './quarters.js';
import { regular } from './lives.js';

const REACH = 40, MOST = 14;                              // metres round where one arrives, and how many at most

/// Who that is: the one played, then the nearest of the others: [{ id, tone, away }]. `kept(key)`: what is in the browser's store.
export function first(town, kept) {
  let own = null; try { own = joined(JSON.parse(kept(SAVE_KEY)).towns, town); } catch { /* a first visit */ }
  const { x, z } = Number.isFinite(own?.x) && Number.isFinite(own?.z) ? own : town.start, choice = chosen(kept(CAST_KEY)), who = FRAMES[choice.who] ? choice.who : 'komang';
  const body = own?.body?.who ? { ...own.body, who: { ...own.body.who } } : vitals(), out = [], far = (a, b) => Math.hypot(a - x, b - z);
  for (const n of town.npcs) out.push({ id: n.id, tone: { ...n.tone, town: town.id, trade: n.role }, away: far(n.x, n.z) });
  (town.scene.people || []).forEach((p, i) => out.push({ id: 'extra' + i, tone: { ...p.tone, town: town.id, trade: '' }, away: far(p.x, p.z) }));
  const haunts = town.scene.life?.haunts || {};
  for (const r of town.regulars) { const at = haunts[r.haunt[0]]; if (at) out.push({ id: r.id, tone: regular(r, town.id).tone, away: far(at.x, at.z) }); }
  const { procession } = town.scene, folk = procession && (!procession.when || procession.when.includes('day')) && new Population(town);
  if (folk) { const way = new Way(procession.path || []); if (way.total) parade(procession).forEach((w, i) => { const at = way.at(-w.gap), { id, tone } = parader(w, i, folk); out.push({ id, tone, away: far(at.x, at.z) }); }); }
  return [{ id: 'you', tone: { ...outfit(choice), shape: figureOf(who, shapeOf(frameOf(body, who), who)) }, away: 0 }, ...out.filter(p => p.away < REACH).sort((a, b) => a.away - b.away).slice(0, MOST)];
}

/// `you`: whether the one played has to be dressed too.
export function welcome(town, kept, mobile, you = true) {
  try { for (const { id, tone, away } of first(town, kept)) if (you || id !== 'you') beforehand(id, id, tone, mobile, away); } catch (error) { console.warn('welcome', error); }      // the crew will order them itself, a little later
}
