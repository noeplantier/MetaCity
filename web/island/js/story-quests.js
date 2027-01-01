// Island Story: the missions, read from each town's folder (data/cities/<town>/quests.json) and checked with it (cities.js).
// A quest has at most four steps; the daring ones are in daring.js, the others are talk (press E near someone), goto (walk to a spot), photo (walk to a
// spot and press the button) or return (walk back to the giver). One choice at the end moves the gauges a little more.

import { DARES, checkDare } from './daring.js';

export const STEP_TYPES = ['talk', 'goto', 'photo', 'return', ...DARES];
const GAUGE_IDS = ['parahyangan', 'pawongan', 'palemahan'];
const text = v => typeof v === 'string' && v.trim().length > 0;
const spot = t => t && [t.x, t.z, t.r].every(Number.isFinite) && t.r > 0;
const harmony = h => h && Object.entries(h).every(([k, v]) => GAUGE_IDS.includes(k) && Number.isFinite(v));
const answer = a => a && text(a.label) && text(a.reply);

/// Everything wrong with one town's quests, as sentences; an empty list means they can be played.
/// What a step may ask of the hands (`do`; a thing is picked up unless it says otherwise): the gesture (gestures.js), and the
/// second of it at which it counts. 'look': nothing, one only has to be there. `to`: the neighbour it is for; `yaw`: how the
/// thing stands. pickup.js sees to it.
export const HANDWORK = { take: ['take', 0.7], put: ['put', 1.1], give: ['hand', 0.62], fill: ['gather', 3], push: ['heave', 1.9], look: null };

export function checkQuests(quests, npcIds) {
  const bad = [], ids = new Set();
  if (!Array.isArray(quests) || quests.length < 3) return ['a town has at least three quests'];
  for (const q of quests) {
    const at = `${q.id}: `;
    if (!text(q.id) || ids.has(q.id)) bad.push(at + 'id missing or repeated');
    ids.add(q.id);
    if (![q.title, q.hint, q.thanks, q.after, q.reward].every(text)) bad.push(at + 'title, hint, thanks, after and reward are words');
    if (!npcIds.includes(q.giver)) bad.push(at + 'giver is not a neighbour');
    if (!harmony(q.harmony)) bad.push(at + 'harmony moves only the three gauges');
    if (q.pay !== undefined && !(Number.isSafeInteger(q.pay) && q.pay > 0)) bad.push(at + 'pay is a whole sum, or not there at all');
    if (!Array.isArray(q.steps) || q.steps.length < 2 || q.steps.length > 4) { bad.push(at + 'two to four steps'); continue; }
    const first = q.steps[0];
    if (first.type !== 'talk' || first.target !== q.giver || !text(first.offer && first.offer.ask) || !answer(first.offer.yes) || !answer(first.offer.no)) bad.push(at + 'the first step is the giver’s request, with a yes and a no');
    q.steps.forEach((s, i) => {
      if (!STEP_TYPES.includes(s.type) || !text(s.text)) bad.push(`${at}step ${i} has a type and a line`);
      else if ((s.type === 'talk' || s.type === 'return') && !npcIds.includes(s.target)) bad.push(`${at}step ${i} names a neighbour that is not there`);
      else if ((s.type === 'goto' || s.type === 'photo') && !spot(s.target)) bad.push(`${at}step ${i} needs a spot (x, z, r)`);
      if (s.do !== undefined && !(s.type === 'goto' && s.prop && s.do in HANDWORK) || s.to !== undefined && s.type !== 'leap' && !(s.do === 'give' && npcIds.includes(s.to)) || s.yaw !== undefined && !Number.isFinite(s.yaw)) bad.push(`${at}step ${i} asks of the hands what they cannot do`);
      if (DARES.includes(s.type)) bad.push(...checkDare(s).map(words => `${at}step ${i}: ${words}`));
      if (i > 0 && s.type === 'talk' && !(s.offer && text(s.offer.ask) && answer(s.offer.yes) && answer(s.offer.no))) bad.push(`${at}step ${i} talks without a dialogue`);
    });
    const c = q.choice;
    if (!c || !text(c.ask) || !Array.isArray(c.options) || c.options.length !== 2 || !c.options.every(o => answer(o) && harmony(o.harmony))) bad.push(at + 'one choice, two answers, each moving a gauge');
  }
  return bad;
}
