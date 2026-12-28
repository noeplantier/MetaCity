// Island Story: the people one does not know by name. Those the viewer's traffic sends along the streets, and the
// procession on its way to the temple (those who live here all day are in lives.js). This file says who they are, what they
// wear, where they stand and how fast their feet go; characters.js gives them the same bodies as the neighbours.
// Who each of a town's strangers is comes from looks.js: a few dozen people, every one with a body and clothes of their own.

import { FLOATS, KINDS } from './traffic.js';
import { gait } from './characters.js';
import { bodied, cast, someone, wearing } from './looks.js';

const LOCAL = ['Wayan', 'Made', 'Nyoman', 'Ketut', 'Putu', 'Kadek', 'Komang'];
/// Outfits a town's file may give its regulars (people.json, `outfit`), and those of the trades of the street: the body in
/// them is each one's own (looks.js). `local`: lives here.
export const WARDROBE = [
  { id: 'pasar', local: true, tone: { body: 'woman', skin: 'deep', hair: 'low', hairColor: '#2a211c', topKind: 'tee', top: '#8f3f52', bottomKind: 'sarong', bottom: '#5b4028', accent: '#d9b45c', tall: 0.92, old: true } },
  { id: 'bapak', local: true, tone: { skin: 'deep', hair: 'short', hairColor: '#1b1411', topKind: 'shirt', top: '#5d7487', bottomKind: 'sarong', bottom: '#4a2f3a', accent: '#c9a24c', tall: 0.97, beard: 'stubble' } },
  { id: 'pemuda', local: true, tone: { skin: 'medium', hair: 'short', hairColor: '#120d0a', topKind: 'tee', top: '#2c3036', bottomKind: 'trousers', bottom: '#46566b', accent: '#c7342f', tall: 0.98, slim: 0.92 } },
  { id: 'gadis', local: true, tone: { body: 'woman', skin: 'medium', hair: 'long', hairColor: '#17100d', topKind: 'tee', top: '#e6d9c3', bottomKind: 'trousers', bottom: '#3a4a5e', accent: '#b98aa8', tall: 0.93, slim: 0.93 } },
  { id: 'tukang', local: true, tone: { skin: 'deep', hair: 'short', hairColor: '#1b1411', topKind: 'shirt', top: '#8a8f6a', bottomKind: 'trousers', bottom: '#4c4438', accent: '#3d5a6a', gear: 'cap', tall: 0.96 } },
  { id: 'ibu', local: true, tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'kebaya', top: '#5fa08c', bottomKind: 'sarong', bottom: '#6b2f3c', accent: '#e8b23c', flower: '#fff1b8', tall: 0.94 } },
  { id: 'kakek', local: true, tone: { skin: 'deep', hair: 'short', hairColor: '#cfcac0', topKind: 'shirt', top: '#d8cfb8', bottomKind: 'shorts', bottom: '#5a5244', accent: '#d9b45c', gear: 'hat', tall: 0.93, slim: 0.92, old: true } },
  { id: 'peselancar', tone: { visitor: true, skin: 'light', skinHex: '#bb8767', hair: 'curly', hairColor: '#9a7a50', topKind: 'tee', top: '#f0ece0', bottomKind: 'shorts', bottom: '#2f6f86', accent: '#f2c14e', beard: 'full', tall: 1.03, sandals: 'bare' } },
  { id: 'voyageuse', tone: { visitor: true, body: 'woman', skin: 'light', skinHex: '#cb9b7c', hair: 'long', hairColor: '#8a5f3c', topKind: 'tee', top: '#d98a5a', bottomKind: 'shorts', bottom: '#e6dcc6', accent: '#7a4a2a', tall: 0.98, slim: 0.94 } },
  { id: 'lin', tone: { visitor: true, skin: 'light', skinHex: '#c69678', hair: 'short', hairColor: '#4a3526', topKind: 'shirt', top: '#a9c0c9', bottomKind: 'shorts', bottom: '#b7a583', accent: '#2f3a4a', gear: 'cap', tall: 1.02 } },
  { id: 'danseur', tone: { visitor: true, skin: 'deep', skinHex: '#6e4a35', hair: 'curly', hairColor: '#120d0b', topKind: 'tee', top: '#d9b23c', bottomKind: 'trousers', bottom: '#5b5f52', accent: '#c7342f', tall: 1.01, beard: 'stubble' } },
  { id: 'yogi', tone: { body: 'woman', skin: 'light', skinHex: '#bd8b68', hair: 'bun', hairColor: '#1a1310', topKind: 'tee', top: '#93a890', bottomKind: 'trousers', bottom: '#2f3440', accent: '#b98aa8', tall: 0.95, slim: 0.9 } },
];
/// What one wears at the gym: for those who are there by name, not for passers-by.
export const SPORTSWEAR = [
  { id: 'pelatih', local: true, tone: { skin: 'deep', hair: 'short', hairColor: '#120d0a', topKind: 'tee', top: '#d9604a', bottomKind: 'shorts', bottom: '#22272c', accent: '#f0b64e', tall: 1.0, beard: 'stubble', shape: { muscle: 0.9, fat: -0.35 } } },
  { id: 'resepsi', local: true, tone: { body: 'woman', skin: 'medium', hair: 'bun', hairColor: '#17100d', topKind: 'tee', top: '#2f7f84', bottomKind: 'trousers', bottom: '#2b2f38', accent: '#f3ead4', flower: '#fff1b8', tall: 0.94 } },
  { id: 'atlet', local: true, tone: { body: 'woman', skin: 'deep', hair: 'low', hairColor: '#17100d', topKind: 'tee', top: '#7a4f86', bottomKind: 'trousers', bottom: '#23262e', accent: '#e8b23c', tall: 0.96, shape: { muscle: 0.55, fat: -0.4 } } },
  { id: 'atlit', local: true, tone: { skin: 'medium', hair: 'curly', hairColor: '#17100d', topKind: 'tee', top: '#e6e2d8', bottomKind: 'shorts', bottom: '#2f5fa8', accent: '#2b3340', tall: 1.0, shape: { muscle: 0.2, fat: 0.35 } } },
];
const NAMES = { local: [[...LOCAL, 'Gede'], [...LOCAL, 'Luh']], visitor: [['Sam', 'Tom', 'Luca', 'Jonas', 'Malik'], ['Mia', 'Hana', 'Noor', 'Ana', 'Priya', 'Yuki']] };

/// The strangers of a town, as its city.json has them (`population`): `visitors`, their share, in tenths; `kin`, how many
/// there are of each kind of people (looks.js, KIN) where that is not the usual; `most`, how many different people.
export class Population {
  constructor({ id = '', population: { visitors = 0.3, kin, most } = {} } = {}) {
    const all = cast(id, { visitors: Math.round(visitors * 10), kin, most });
    Object.assign(this, { town: id, here: 10 - Math.round(visitors * 10), all, locals: all.filter(p => p.local), guests: all.filter(p => !p.local), more: new Map() });
  }

  /// Who the stranger numbered `seed` (0 to 999) is; somebody else of the same town if they are about already (`about`: ids).
  who(seed, about = null) {
    const list = seed % 10 < this.here ? this.locals : this.guests, first = Math.floor(seed / 10) % list.length;
    if (about) for (let i = 0; i < list.length; i++) { const p = list[(first + i) % list.length]; if (!about.has(p.id)) return p; }
    return list[first];
  }
  once(id, make) { if (!this.more.has(id)) this.more.set(id, make(id)); return this.more.get(id); }
  /// Someone of one of these kinds, among a handful of each.
  of(kinds, seed) { const kin = kinds[seed % kinds.length]; return this.once(`${this.town}~${kin}${Math.floor(seed / kinds.length) % 5}`, id => someone(id, kin)); }
  /// Someone in the clothes of their work, `outfit`: a handful of people for each of those too.
  as(outfit, seed) { return this.once(`${this.town}~${outfit.id}${seed % 4}`, id => ({ ...outfit, id, outfit: outfit.id, tone: wearing(outfit, id) })); }
  /// How the crew is to draw `who`, under the name `key`.
  npc(key, who) { return { id: key, stranger: true, dress: who.id, tone: this.dress(who.tone) }; }
  /// The same clothes, on someone of this town.
  dress(tone) { return { ...tone, town: this.town, trade: '' }; }
}
/// A first name that goes with them.
export const called = (who, seed) => { const list = NAMES[who.local ? 'local' : 'visitor'][who.tone.body === 'woman' ? 1 : 0]; return list[seed % list.length]; };

const turnTo = (from, to, by) => { const d = ((to - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return from + Math.max(-by, Math.min(by, d)); };

/// The procession: two parasols ahead, then women with a gebogan on their head, each in her own colours.
export function parade(spec) {
  if (!spec) return [];
  const kebaya = ['#f4c430', '#f3ede0', '#c9568f', '#f1ece2', '#e8a21f', '#7fae8f'], kamen = ['#5a2f4a', '#7a5a22', '#3c2f5e', '#6b2f2a', '#2f4a3c', '#5a2f4a'], sash = ['#c7342f', '#e8b23c', '#f4c430', '#e8b23c', '#c93f8a', '#e8b23c'];
  const porters = Array.from({ length: spec.porters }, (_, i) => ({ gap: (i + 2) * spec.gap, gait: 'carry', still: 'held', load: 'gebogan',
    tone: { body: 'woman', skin: ['medium', 'light', 'medium', 'deep'][i % 4], hair: 'low', hairColor: '#17100d', topKind: 'kebaya', top: kebaya[i % 6], bottomKind: 'sarong', bottom: kamen[i % 6], accent: sash[i % 6], flower: '#fff1b8', sandals: '#4a3526', tall: 0.93 + (i * 7 % 5) * 0.01 } }));
  const bearers = ['#e8a91c', '#f4f0e6'].map((cloth, i) => ({ gap: i * spec.gap, gait: 'shade', still: 'shaded', load: 'tedung', shade: cloth,
    tone: { skin: i ? 'deep' : 'medium', hair: 'short', hairColor: '#17100d', topKind: 'shirt', top: '#f4f1e8', bottomKind: 'sarong', bottom: i ? '#7a5a22' : '#8a6a2c', saput: !i, accent: '#e8b23c', gear: 'udeng', sandals: '#4a3526', tall: 0.98 + i * 0.02 } }));
  return [...bearers, ...porters].map((w, i) => ({ ...w, key: 'parade' + i, parade: true }));
}

/// Who the `i`th of them is, in the town of `folk`.
export const parader = (w, i, folk) => ({ id: w.key, stranger: true, tone: folk.dress(bodied(folk.town + w.key, w.tone, { age: 24 + i * 7 % 34 })) });

/// A way to walk, as points [x, z]: round and round, or `back` and forth.
export class Way {
  constructor(points, back = false) {
    this.back = back;
    const ends = back ? points.length - 1 : points.length;
    this.legs = Array.from({ length: Math.max(0, ends) }, (_, i) => { const a = points[i], b = points[(i + 1) % points.length]; return { a, b, length: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
    this.length = this.legs.reduce((s, l) => s + l.length, 0);
    this.total = back ? this.length * 2 : this.length;
  }

  point(s) {
    let d = ((s % this.total) + this.total) % this.total;
    if (this.back && d > this.length) d = this.total - d;
    for (const l of this.legs) { if (d <= l.length) { const f = d / (l.length || 1); return [l.a[0] + (l.b[0] - l.a[0]) * f, l.a[1] + (l.b[1] - l.a[1]) * f]; } d -= l.length; }
    return this.legs[0]?.a || [0, 0];
  }

  /// Where one is `s` metres along, corners cut a little, and which way one faces there.
  at(s) {
    const a = this.point(s - 0.45), b = this.point(s + 0.45), dx = b[0] - a[0], dz = b[1] - a[1];
    return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, heading: Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, -dz) : null };
  }
}

export class Crowd {
  /// `spec`: the town's `procession`, with the skies it goes out under (`when`; any of them when it does not say);
  /// `open(x, z)`: whether there is room to stand there; `folk`: who its strangers are.
  constructor(spec, open = () => true, folk = new Population()) {
    this.open = open; this.folk = folk; this.when = spec.procession?.when || null;
    this.way = new Way(spec.procession?.path || []);
    this.pace = spec.procession?.speed || 0; this.walked = 0;
    this.procession = parade(spec.procession);
    this.walkers = [...this.procession];
    this.standing = [];                      // others who may stand in a passer-by's way: things with x and z
    this.met = new Map();                    // the traffic's passers-by: where they were last, and how far their step had got
    this.is = new Map();                     // and who each of them turned out to be, so that one meets the same person again
    this.passers = [];
    this.last = 0;
  }

  /// Everyone's place at `now` (ms), as the crew wants them. `visitor`: [x, z]; `source`: the traffic; `spoken`: the key of
  /// whoever the visitor is talking to, who stands still and faces them; `speaking`: it is their turn;
  /// `duty`: those who have something to do in the street (streetlife.js), who are strangers like the rest;
  /// `over(p)`: what has just happened to them, laid over what they were doing (manners.js).
  step(now, visitor, source = null, spoken = null, speaking = true, duty = [], sky = 'day', over = null) {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)), t = now / 1000, out = [];
    this.last = now; this.source = source;
    const near = (x, z, r) => Math.hypot(x - visitor[0], z - visitor[1]) < r;
    const add = (p, i, state, pace) => out.push({ npc: p.npc, x: p.at.x, z: p.at.z, heading: p.at.heading, state, pace, phase: p.phase, t: t + i * 1.7, load: p.load, shade: p.shade, hail: p.wave && t - p.wave < 1.6 ? Math.sin((t - p.wave) / 1.6 * Math.PI) ** 0.6 : 0, ...p.more });

    if (this.when && !this.when.includes(sky)) for (const w of this.procession) w.at = null;       // gone home
    else if (this.way.total) {
      const waiting = this.procession.some(w => w.at && near(w.at.x, w.at.z, 1.4));             // they let you by
      const step = waiting ? 0 : dt * this.pace;
      this.walked += step;
      this.procession.forEach((w, i) => {
        const at = this.way.at(this.walked - w.gap);
        w.npc ||= parader(w, i, this.folk);
        w.phase = (w.phase ?? i * 1.9) + step * gait(w.gait, w.tone, this.pace / 1.1).rate;
        w.at = { ...at, heading: at.heading === null ? w.at?.heading || 0 : w.at ? turnTo(w.at.heading, at.heading, dt * 2.5) : at.heading };
        add(w, i, waiting ? w.still : w.gait, this.pace / 1.1);
      });
    }

    this.passers = [];
    if (source?.lists) for (const part of ['near', 'far']) for (const name of ['person', 'walker']) {       // the nearest first, should there be too many
      const list = source.lists[KINDS.indexOf(name)]?.[part]; if (!list) continue;
      for (let i = 0; i < list.count && this.passers.length < 40; i++) {
        const o = i * FLOATS, d = list.data, size = d[o + 3], x = d[o], z = d[o + 2];
        if (!near(x, z, 150)) continue;
        this.passers.push(this.passer(size, x, z, Math.atan2(d[o + 4], -d[o + 5]), dt, now, spoken, visitor, speaking));
      }
    }
    for (const [key, p] of this.met) if (p.seen !== now && now - p.seen > 8000) this.met.delete(key);
    this.passers = this.passers.filter(Boolean).concat(duty);
    this.passers.forEach(p => { add(p, 23 + p.seed % 97, p.state, p.pace); const more = p.key !== spoken && over?.(p); if (more) Object.assign(out[out.length - 1], more); });
    return out;
  }

  /// Those of the traffic who are close by and out of view, behind one's back or about to turn a corner, as the crew is to draw them:
  /// they can be made ready before they come into it. Looked for twice a second.
  around(now, visitor, source, reach = 45) {
    if (!source?.items || now - (this.looked ?? -1e9) < 500) return [];
    this.looked = now; const out = [], people = ['person', 'walker'].map(name => KINDS.indexOf(name));
    for (const item of source.items) {
      if (!people.includes(item.kind) || item.gone || !(Math.abs(item.px - visitor[0]) < reach && Math.abs(item.pz - visitor[1]) < reach)) continue;
      const p = this.meet(Math.fround(item.scale)); if (p.seen === now) continue;
      p.seen = now; out.push(p.npc); if (out.length >= 24) break;
    }
    return out;
  }

  /// Whoever stops for a while keeps their place in the traffic: it does not go on without them.
  holds(p, seconds) {
    const { source } = this; if (!source?.items) return;
    if (this.sized !== source) { this.sized = source; this.bySize = new Map(source.items.filter(i => i.kind === KINDS.indexOf('person') || i.kind === KINDS.indexOf('walker')).map(i => ['p' + Math.fround(i.scale), i])); }
    const item = this.bySize.get(p.key); if (item) item.still = Math.max(item.still || 0, source.time + seconds);
  }

  /// Who the one of that `size` is: the traffic tells its people apart by it.
  meet(size) {
    const seed = Math.floor((size * 977 % 1) * 1000), key = 'p' + size;
    let p = this.met.get(key);
    if (!p) {
      const about = new Set(); for (const o of this.met.values()) about.add(o.who.id);
      let who = this.is.get(key); if (!who || about.has(who.id)) this.is.set(key, who = this.folk.who(seed, about));
      this.met.set(key, p = { key, seed, who, phase: seed, aside: 0, npc: this.folk.npc(key, who) });
    }
    return p;
  }

  /// One of the traffic's people. They keep to their street, step round what stands in it, and stop when spoken to.
  passer(size, x, z, heading, dt, now, spoken, visitor, speaking = true) {
    const p = this.meet(size), { key } = p;
    const fresh = !p.at || Math.hypot(x - p.at.x, z - p.at.z) > 14;
    if (fresh || Math.hypot(x - p.checked[0], z - p.checked[1]) > 0.35) {
      p.checked = [x, z];
      const rx = Math.cos(heading), rz = Math.sin(heading), room = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7].map(k => k + 0).sort((a, b) => Math.abs(a - p.aside) * 0.4 + Math.abs(a) - Math.abs(b - p.aside) * 0.4 - Math.abs(b)).find(k => [-0.5, 0, 0.5, 1].every(d => this.open(x + rx * k + rz * d, z + rz * k - rx * d) && !this.standing.some(s => Math.hypot(s.x - x - rx * k - rz * d, s.z - z - rz * k + rx * d) < 0.55)));
      p.inside = room === undefined;
      if (!p.inside) p.aside = room;
    }
    p.seen = now;
    if (p.inside && (fresh || Math.hypot(x - p.at.x, z - p.at.z) < 1.5)) return null;     // nowhere to stand but in a wall: not drawn, once they have got there
    const tx = x + Math.cos(heading) * p.aside, tz = z + Math.sin(heading) * p.aside, talk = key === spoken, stops = talk || p.stops > now; if (talk) this.holds(p, 0.5);
    if (fresh) { p.at = { x: tx, z: tz, heading }; p.pace = 0.9; p.state = 'idle'; return p; }
    const dx = tx - p.at.x, dz = tz - p.at.z, gap = Math.hypot(dx, dz), vx = visitor[0] - p.at.x, vz = visitor[1] - p.at.z, near = Math.hypot(vx, vz);
    // the visitor stands right in their way: they stop short, and once they have asked to pass (manners.js) they step round
    const shut = p.held = !stops && near < 0.95 && near > 0.01 && dx * vx + dz * vz > 0.35 * gap * near, round = shut && p.round > now;
    let ux = dx / (gap || 1), uz = dz / (gap || 1), step = stops || shut && !round ? 0 : Math.min(gap, dt * (gap > 1.5 ? 2.2 : 1.5));
    if (round) { const to = side => [-vz / near * side - vx / near * 0.15, vx / near * side - vz / near * 0.15], side = p.side ||= dz * vx - dx * vz > 0 ? 1 : -1, free = ([a, b]) => this.open(p.at.x + a * 0.5, p.at.z + b * 0.5); if (!free(to(side))) p.side = -side; [ux, uz] = to(p.side); if (!free([ux, uz])) step = 0; } else if (!shut) p.side = 0;
    const speed = dt > 0 ? step / dt : 0;
    p.at.x += ux * step; p.at.z += uz * step;
    p.pace += (Math.min(1.5, Math.max(0.5, speed / 1.1)) - p.pace) * Math.min(1, dt * 3);
    p.phase += step * gait('walk', p.who.tone, p.pace).rate;
    p.state = talk ? (speaking ? 'talk' : 'listen') : speed > 0.12 ? 'walk' : 'idle';
    p.at.heading = turnTo(p.at.heading, talk ? Math.atan2(visitor[0] - p.at.x, -(visitor[1] - p.at.z)) : shut ? Math.atan2(ux + vx * 0.4, -(uz + vz * 0.4)) : gap > 0.6 ? Math.atan2(dx, -dz) : heading, dt * 4);
    return p;
  }

  /// Where the procession's feet have worn the ground bare: [x, z, wide, deep], for field.js.
  trodden() {
    return Array.from({ length: Math.ceil(this.way.total / 0.7) }, (_, i) => { const p = this.way.at(i * 0.7); return [p.x, p.z, 1.6, 1.6]; });
  }

  /// Those one may speak to, for folk.js.
  strangers() {
    return this.passers.map(p => ({ key: p.key, x: p.at.x, z: p.at.z, seed: p.seed, local: !!p.who.local, who: p.who, base: p.base, name: called(p.who, p.seed) }));
  }

  /// What the procession holds, once the crew has posed it: on the heads, and between the hands.
  static loads(actors) {
    return actors.flatMap(a => (a.load && a.load !== 'tedung' && a.top ? [{ name: a.load, scale: a.load === 'gebogan' ? 1 : 0.8, x: a.top[0], y: a.top[1], z: a.top[2], yaw: a.heading }]
      : a.load === 'tedung' && a.grip ? [{ name: 'tedung_hand', x: a.grip[0], y: a.grip[1], z: a.grip[2], yaw: a.heading, accent: a.shade }] : []));
  }
}
