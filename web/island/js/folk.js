// Island Story: talking with people. Whoever is met (a named neighbour, a regular of the town, someone at work, a
// passer-by, the procession) can be greeted, asked, thanked, offended; this file gathers what a conversation needs to
// know (who, where, doing what, how things stand between them, what is told in town) and hands it to the engine that
// finds the words. That engine is parley.js; `folk.engine` may be given another one that answers the same way.
import { LABELS } from './activities.js';
import { ACTS } from './lives.js';
import { BANDS, band } from './bonds.js';
import { LOCAL, ideas, opening } from './parley.js';
import { soulOf } from './souls.js';
import { shown } from './town.js';

const SIDES = ['straight ahead of you', 'ahead, on your right', 'on your right', 'behind you, to the right', 'behind you', 'behind you, to the left', 'on your left', 'ahead, on your left'];
/// How one speaks of someone whose name one does not know: by what they wear.
const LOOKS = { pasar: 'the lady from the market', bapak: 'the man in the sarong', pemuda: 'the young man', gadis: 'the young woman', tukang: 'the man in the cap', ibu: 'the lady in the kebaya', kakek: 'the old man', peselancar: 'the surfer', voyageuse: 'the traveller', lin: 'the traveller in the cap', danseur: 'the traveller in yellow', yogi: 'the woman in yoga clothes', kurir: 'the delivery driver', jukir: 'the pecalang at the parking' };
const WAIT = 8000;                                          // ms an engine may take before the town's own answers instead

/// Which way `to` lies for someone at `from` facing `heading` (radians, 0 = north), in words.
export function towards(from, heading, to) {
  const bearing = Math.atan2(to.x - from.x, -(to.z - from.z)), turn = ((bearing - heading) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return SIDES[Math.round(turn / (Math.PI / 4)) % 8];
}

/// A distance as one says it: “à deux pas”, “à 140 m”, “à 1,2 km”.
export function far(d) {
  if (d < 25) return 'right there';
  if (d < 1000) return `${Math.round(d / 10) * 10} m away`;
  return `${(d / 1000).toFixed(1)} km away`;
}

export class Folk {
  constructor(story) {
    this.story = story;
    this.engine = LOCAL;
    this.dice = Math.random;
    this.greeted = new Set();                              // who was greeted this visit: kindness counts once a person
    this.minds = new Map();                                // what each remembers of what was said this visit
    this.lines = [];                                       // the conversation under way: { you, text }, the oldest first
    this.asked = 0;
    this.room = 3;                                         // how many things to say are offered at once
  }

  // ------------------------------------------------------------------------------ who is there

  /// Everyone within `reach` who is not a named neighbour, nearest first: {key, kind, x, z, seed}. Those who pray are left alone.
  around(x, z, reach) {
    const st = this.story, out = [], near = (px, pz) => Math.hypot(px - x, pz - z) < reach;
    (st.stage?.extras || []).forEach((p, i) => { if (near(p.x, p.z)) out.push({ key: 'e' + i, kind: 'extra', x: p.x, z: p.z, seed: i * 7 + 3, local: true, base: st.town.extras[i] }); });
    for (const p of st.lives?.regulars || []) if (near(p.x, p.z) && !(p.act === 'pray' && p.mode === 'do') && !p.run) out.push({ key: p.id, kind: 'regular', x: p.x, z: p.z, seed: 0, local: p.soul.local, live: p });
    const walkers = (st.stage?.walkers || []).filter(w => w.parade && w.at && near(w.at.x, w.at.z));
    if (walkers.length) out.push({ key: 'procession', kind: 'procession', x: walkers[0].at.x, z: walkers[0].at.z, seed: 0 });
    for (const p of st.stage?.company?.strangers() || []) if (near(p.x, p.z)) out.push({ ...p, kind: 'passer' });
    return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }

  nearest(x, z, reach) { return this.around(x, z, reach)[0] || null; }

  /// Someone, whoever they are: { id, soul, x, z, live, npc }. `p`: from `around`, one of the neighbours, or one of lives.js.
  person(p) {
    if (p.folk) p = p.folk;
    const live = p.live || p.life || (p.soul && p.b ? p : null);
    if (live) return { id: live.id, soul: live.soul, x: live.b.x, z: live.b.z, live, npc: live.b === live ? null : live.b };
    if (p.kind) {
      const what = p.base?.what || p.who?.what || LOOKS[p.who?.outfit] || (p.local ? 'someone from the village' : 'someone passing through');
      return { id: p.key.replace(/[^a-z0-9.]/g, ''), soul: this.soul(p.key, () => ({ ...soulOf(p.base || null, p.seed, p.local !== false, (p.who?.tone.body || (p.kind === 'extra' && this.story.stage?.extras?.[+p.key.slice(1)]?.tone?.body)) === 'woman', p.who?.does), name: p.base?.name || p.name || null, what })), x: p.x, z: p.z, live: null, npc: null };
    }
    return { id: p.id, soul: this.soul(p.id, () => soulOf({ job: (p.role || 'neighbour').toLowerCase(), does: p.ambient?.[0], ...this.story.town.souls[p.id], name: p.name }, 11, true, p.tone?.body === 'woman')), x: p.x, z: p.z, live: null, npc: p };
  }

  soul(key, make) { this.souls ||= new Map(); if (!this.souls.has(key)) this.souls.set(key, make()); return this.souls.get(key); }

  /// Whether one knows what they are called: neighbours are introduced by the errands, the others when they say it.
  named(who) { return !!who.npc || !!this.story.bonds?.known(who.id) && this.story.bonds.of(who.id).met; }

  /// The person as the dialogue box needs them (a snapshot: a passer-by waits while spoken to).
  as(p) {
    if (p.kind === 'procession') return { name: 'The procession', role: 'On the way to the pura', x: p.x, z: p.z, folk: p };
    const who = this.person(p), what = who.soul.what || (p.local ? 'someone from the village' : 'someone passing through');
    return this.named(who) && who.soul.name ? { name: who.soul.name, role: who.soul.job[0].toUpperCase() + who.soul.job.slice(1), x: p.x, z: p.z, folk: p } : { name: what[0].toUpperCase() + what.slice(1), role: p.local ? 'From the village' : 'Passing through', x: p.x, z: p.z, folk: p };
  }

  /// Where they are now; null once they are gone.
  stands(p) {
    const st = this.story;
    if (p.live) return st.lives?.regulars.includes(p.live) ? p.live : null;
    return p.kind === 'passer' ? st.stage?.company?.strangers().find(q => q.key === p.key) || null : p;
  }

  /// What the button says before speaking.
  label(p) {
    if (p.kind === 'procession') return 'Greet the procession';
    const who = this.person(p), whom = this.named(who) && who.soul.name ? who.soul.name : who.soul.what || 'someone';
    return 'Talk to ' + whom;
  }

  /// Whether they are one of the village's elders.
  aged(p) { const live = p.live || p.life; return !!(p.tone || p.who?.tone || live?.npc?.tone || (p.kind === 'extra' && this.story.stage?.extras?.[+p.key.slice(1)]?.tone))?.old; }

  // ------------------------------------------------------------------------------ what they know

  /// Everyone in town with a first name: { id: name }.
  names() {
    const st = this.story;
    if (this.roll && this.rolled === st.lives) return this.roll;
    this.rolled = st.lives;                                // the regulars come with their places, a moment after the neighbours
    return this.roll = Object.fromEntries([...(st.crowd || []).map(n => [n.id, n.name]), ...(st.lives?.regulars || []).map(p => [p.id, p.soul.name])]);
  }

  /// Where someone is and what they are doing, from where the visitor stands; null when there is no such person.
  where(id) {
    const st = this.story, live = st.lives?.find(id), npc = (st.crowd || []).find(n => n.id === id), b = live?.b || npc, soul = live?.soul || (npc && this.person(npc).soul);
    if (!b) return null;
    const me = { x: st.s.x, z: st.s.z }, d = Math.hypot(b.x - me.x, b.z - me.z), seen = live && st.lives.whereabouts(live);
    return { name: soul.name, job: soul.job, they: soul.woman ? 'she' : 'he', doing: seen?.doing || 'is at work', at: (seen?.place ? seen.place + ', ' : '') + (d < 6 ? 'right next door' : `${far(d)}, ${towards(me, st.heading, b)}`), pin: d > 8 ? { x: b.x, z: b.z, title: soul.name } : null };
  }

  /// A place of the town one may ask for, likewise: the one called `id`, else the nearest of that kind.
  spot(id) {
    const st = this.story, me = { x: st.s.x, z: st.s.z }, off = p => Math.hypot(p.x - me.x, p.z - me.z), all = shown(st.town, 'talk'), p = all.find(q => q.id === id) || all.filter(q => q.kind === id).sort((a, b) => off(a) - off(b))[0];
    if (!p) return null;
    const d = off(p);
    return { name: p.name, at: d < 8 ? 'you’re there' : `${far(d)}, ${towards(me, st.heading, p)}`, pin: d > 8 ? { x: p.x, z: p.z, title: p.name } : null };
  }

  /// All that the words may depend on (see parley.js).
  scene(p) {
    const st = this.story, { town } = st, who = this.person(p), { live, soul, id } = who, bonds = st.bonds, b = bonds?.known(id) ? bonds.of(id) : null, seen = live && st.lives.whereabouts(live), q = st.quest?.();
    if (!this.minds.has(id)) this.minds.set(id, {});
    const { inner } = st;
    const friend = live && Object.keys(soul.ties || {}).map(k => st.lives.find(k)).filter(f => f && f !== live).sort(() => this.dice() - 0.5)[0], about = friend && st.lives.whereabouts(friend);
    const told = bonds?.s.me.name && !b?.told && Object.keys(soul.ties || {}).find(k => bonds.known(k) && bonds.of(k).told);
    return {
      id, soul, names: this.names(), known: !!b && b.n > 0, named: this.named(who), me: b?.told ? bonds.s.me : {}, sky: st.hour || st.sky || 'day', doing: seen?.me || (who.npc?.routine?.work ? 'Working, as you can see' : soul.does || 'Nothing special, watching people go by'),
      with: live?.talk ? st.lives.other(live).soul.name : null, regard: bonds?.regard(id) ?? 0, rep: bonds?.s.rep ?? 0, level: band(b?.t ?? 0), rumour: bonds?.rumour() || null, recent: bonds?.recent(id) || null, feels: st.manners?.minds.get(p.key || id)?.mood || null, sang: !!st.together?.song?.lately, tipsy: st.drunk?.b || 0, hurt: (st.drunk?.s?.hurt || 0) > 20, mood: live?.mood ?? 0.2, old: this.aged(p), prays: live?.act === 'pray', hunger: live?.hunger ?? 0.3,
      busy: soul.temper.busy > 0.55, act: live?.mode === 'do' ? ACTS[live.act].free : 1, dice: this.dice, memory: this.minds.get(id), where: k => this.where(k), spot: k => this.spot(k), sells: !!st.bazaar?.shops?.[who.npc?.id],
      town: town.sayings, here: town.name, places: Object.fromEntries(shown(town, 'talk').map(p => [p.id, p.called ? [p.name, ...p.called] : p.name])), experts: town.experts, host: town.stores[town.eats]?.keeper || null, sunset: town.coast?.faces === 'west',
      mind: inner?.of(id, soul) || null, tie: inner?.tie(id) || null, past: inner && bonds ? bonds.past(id) : [],
      quest: q ? { giver: q.giver, name: st.npc?.(q.giver)?.name || '', title: q.title } : null, heard: told ? { name: bonds.s.me.name, from: st.lives?.find(told)?.soul.name || this.names()[told] } : null,
      gossip: friend && Math.hypot(friend.b.x - who.x, friend.b.z - who.z) > 12 ? `${friend.soul.name} ${about.doing}${about.place ? ', ' + about.place : ''}. ${friend.mood < -0.3 ? 'Not having the best day.' : friend.mood > 0.45 ? 'And in a very good mood.' : 'Same as ever.'}` : null,
    };
  }

  // ------------------------------------------------------------------------------ a conversation

  /// Goes up to someone: the first words, and what one may answer.
  talk(p) {
    if (p.kind === 'procession') {
      return { text: 'Women carry gebogan on their heads, the parasols follow. The procession moves towards the temple, unhurried.', clear: true, choices: [
        { label: 'Step aside and join your hands', go: () => { this.kind(p, 'parahyangan'); return { text: 'A nod, a smile. They pass, and the music moves away.', choices: [] }; } },
        { label: 'Watch in silence as they pass', go: () => ({ text: 'The scent of flowers and incense lingers in the street.', choices: [] }) },
      ] };
    }
    const c = this.scene(p), shut = this.shuts(p, c); if (shut) return shut;
    this.meet(c);
    const again = this.again(c), kind = again ? null : this.kindness(p, c);
    if (again?.end) return { text: again.text, choices: [], end: true };
    return { text: again?.text || kind?.text || opening(c), choices: this.choices(p, c) };
  }

  /// Somebody who has had enough of one: what they say to it, and the only two things left to say to them. Null when they will talk.
  shuts(p, c) {
    const text = this.story.inner?.shuts(c.id);
    return text ? { text, choices: [{ label: 'I’m sorry', go: () => this.say(p, 'I’m really sorry') }, { label: 'All right', go: () => null }], end: false } : null;
  }
  /// Somebody from here sees that one is in a bad way, and does something about it.
  kindness(p, c) {
    const kind = this.story.inner?.kindness(c); if (kind?.gives) this.story.handover?.begin(p.live || p, { gets: kind.gives });
    return kind || null;
  }

  /// Come back to somebody one has only just left, or called away from their plate: it wears on them. What they say to it, or null.
  again(c) {
    const { inner } = this.story, t = inner?.clock ?? 0, m = c.memory, soon = m.left !== undefined && t - m.left < 22, busy = c.mind && c.act !== undefined && c.act < 0.5; if (!inner || !soon && !busy) return null;
    return inner.bother(c.id, soon ? 0.3 : 0.16, { quiet: true });
  }

  /// The first words of someone one walks up to.
  hello(c) { return this.again(c)?.text || opening(c); }

  /// A meeting begins: they will remember it, and one who was told of the visitor now knows them.
  meet(c) {
    const bonds = this.story.bonds;
    this.lines = [];
    c.memory.wait = null; c.memory.turns = 0; c.memory.smelt = false;
    if (!bonds) return;
    bonds.meet(c.id);
    if (c.heard) bonds.of(c.id).told = true;
    // someone who keeps a house says who is who in it
    const all = this.names(), guests = (this.story.npc?.(c.id)?.introduces || []).filter(id => all[id] && !(bonds.known(id) && bonds.of(id).met)), names = guests.map(id => all[id]);
    for (const id of guests) bonds.of(id).met = true;
    if (guests.length) this.story.toast(`${c.soul.name} introduces ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' : ''}${names.at(-1)}.`, 5200);
  }

  choices(p, c = this.scene(p)) {
    const bye = c.soul.local ? 'Suksma, sampai jumpa' : 'Thanks, see you!';
    const inner = this.story.inner, can = (inner?.offers(c) || []).slice(0, this.room > 2 ? 2 : 1).map(o => ({ label: o.label, go: () => this.give(p, o) }));
    const { gigs } = this.story.city || {}, job = !p.live && gigs && !gigs.site && [p.who?.id, p.who?.outfit].includes('nomade') ? [{ label: 'Do you need a website?', go: () => gigs.meet() }] : [];
    const number = this.number(p, c, () => this.choices(p));
    return [...(p.live && this.story.city?.stores.choices(p) || []), ...job, ...can, ...ideas(c).slice(0, this.room - number.length).map(label => ({ label, go: () => this.say(p, label) })), ...number, this.way(p), { label: bye, go: () => this.say(p, bye) }];
  }

  /// Somebody one begins to know may be asked for their number: one choice, or none (handset.js).
  number(p, c, then) {
    const at = p.live?.b || p, a = c.named && c.soul.name && this.story.city?.handset?.offer(c.id, { name: c.soul.name, job: c.soul.job, local: c.soul.local !== false, at: { x: at.x, z: at.z, tall: (p.tone || p.who?.tone || p.live?.npc?.tone)?.tall } }, then);
    return a ? [a] : [];
  }

  /// Something is done for them: water held out, a hand with what they are working on.
  give(p, offer) {
    const st = this.story, c = this.scene(p), r = st.inner.take(c, offer); if (!r) return { text: 'Never mind. It’s the thought.', choices: this.choices(p) };
    if (r.gives) st.handover?.begin(p.live || p, { gives: r.gives }); const who = this.person(p).live; if (r.laugh && who) who.laugh = st.lives.now;
    if (r.over) st.toast(`${c.named && c.soul.name || 'They'} did it: ${r.over} is finished, and you had a hand in it`, 4200);
    st.save(); return { text: r.text, choices: this.choices(p) };
  }

  /// The visitor says something; what comes back is what the dialogue box shows next. An engine that takes its time
  /// is waited for, and if it fails the town's own answers.
  say(p, text) {
    const said = String(text).replace(/\s+/g, ' ').trim().slice(0, 200), c = this.scene(p), turn = { said, scene: c, history: this.lines.slice(-12) }, n = ++this.asked;
    if (!said) return null;
    let r;
    try { r = this.engine.reply(turn); } catch { r = null; }
    if (r?.then) {
      const late = new Promise(done => setTimeout(done, WAIT, null));
      Promise.race([r, late]).catch(() => null).then(a => { if (n === this.asked && this.story.talking) this.story.render(this.story.talking, this.heard(p, c, a?.text ? a : LOCAL.reply(turn))); });
      return { text: '…', choices: [], waiting: true };
    }
    return this.heard(p, c, r?.text ? r : LOCAL.reply(turn));
  }

  /// What an answer changes: trust, names, the map, the town's opinion.
  heard(p, c, r) {
    const st = this.story, bonds = st.bonds, id = c.id, name = c.soul.name || 'someone', tried = r.bother ? st.inner?.bother(id, r.bother, { quiet: true }) : null;
    if (tried) r = { ...r, text: tried.rung === 1 ? `${tried.text} ${r.text}` : tried.text, end: r.end || tried.end, deeds: tried.rung > 1 ? [] : r.deeds };
    c.memory.left = st.inner?.clock;
    if (bonds) {
      const b = bonds.of(id), was = band(b.t);
      if (r.facts?.name || r.facts?.from) { Object.assign(bonds.s.me, r.facts); b.told ||= !!r.facts.name; }
      if (r.met) b.met = true;
      for (const deed of r.deeds || []) bonds.touch(id, deed, name);
      const is = band(b.t);
      if (is !== was && is > 0) st.toast(`${b.met || c.named ? name : 'The two of you'}: ${BANDS[is][1].toLowerCase()}`, 2600);
    }
    if (r.deeds?.includes('greet')) this.kind(p, 'pawongan', c.id);
    if (r.deeds?.some(d => d === 'insult' || d === 'rude')) { const g = st.gain({ pawongan: -3 }); if (g.length) st.toast(g.join(' · '), 2600); st.ui(); }
    if (r.pin && st.atlas) { st.atlas.pin = r.pin; st.w.redraw(); }
    if (c.memory && r.laugh) { const who = this.person(p).live; if (who) who.laugh = st.lives.now; }
    st.save();
    const npc = this.person(p).npc, menu = npc && (r.menu ? st.dialogue(npc).choices : r.shop ? st.bazaar.choices(npc) : null);
    const more = r.end ? [] : menu?.length ? menu : r.court && st.together ? st.together.after(p) : r.suggest ? r.suggest.map(label => ({ label, go: () => this.say(p, label) })) : this.choices(p);
    return { text: r.text, choices: more, end: !!r.end };
  }

  /// Kindness: the first time with this person it moves a gauge a little.
  kind(p, gauge, key = p.key) {
    const st = this.story;
    if (this.greeted.has(key)) return;
    this.greeted.add(key);
    const gains = st.gain({ [gauge]: 1 });
    if (gains.length) { st.toast(gains.join(' · '), 2400); st.ui(); st.save(); }
  }

  /// “Where is…?”: the place the mission asks for, or else the nearest thing to do, with a green pin on it.
  way(p = null) {
    return { label: 'Ask the way', go: () => {
      const st = this.story, me = { x: st.s.x, z: st.s.z }, target = st.target?.(), q = st.quest?.(), more = () => (p ? this.choices(p).filter(c => c.label !== 'Ask the way') : []);
      let to = target && { x: target.x, z: target.z, title: q ? q.title : 'over there' };
      if (!to) {
        const spots = Object.entries(st.play?.spots || {}).filter(([id]) => LABELS[id]).map(([id, s]) => ({ x: s.x, z: s.z, title: LABELS[id] }));
        to = spots.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      }
      if (!to) return { text: 'Here? Everything is close by. Have a wander.', choices: more() };
      const d = Math.hypot(to.x - me.x, to.z - me.z);
      if (st.atlas && d > 8) { st.atlas.pin = { x: to.x, z: to.z, title: to.title }; st.w.redraw(); }
      return { text: `${to.title}? It’s ${far(d)}, ${towards(me, st.heading, to)}.${d > 8 ? ' Look, I’ll mark it for you.' : ''}`, choices: more() };
    } };
  }

  /// How things stand, in a word, for the panel.
  /// How things stand with somebody, and how they feel just now.
  bond(p) { const who = this.person(p), b = this.story.bonds, stands = b?.known(who.id) ? BANDS[band(b.of(who.id).t)][1] : BANDS[1][1], feels = this.story.manners?.feeling(who, p.folk?.key || p.key); return feels ? `${stands} · ${feels}` : stands; }
}
