// Island Story: who goes along a town's promenade besides the people on foot (crowd.js, streetlife.js): those who run, and
// those who ride a bicycle. They keep to their right, go round whoever stands in the way when there is room on one side, and
// slow down behind them when there is none. The town says in its scene.json which of its `lines` they follow and how many
// there are about by day, in the low sun and in the evening (`promenade`); a town that says nothing has none of them.
// Only those near the visitor are there at all: who leaves at one end of that stretch comes back at the other as someone else.
// It is a typical morning, not a count, and nobody in it is anyone real.

import { Way } from './crowd.js';
import { gait } from './characters.js';
import { CADENCE, SADDLE, bicycle } from './bicycle.js';
import { RUN } from './gait.js';

/// What a town's file may say. `wide`: metres of paving; `bikes` and `runners`: how many by day, in the low sun, in the evening.
export const PROMENADE = { wide: 4.6, bikes: [0, 0, 0], runners: [0, 0, 0] };
const REACH = 115, LEAVE = 210, SKIES = ['day', 'golden', 'evening'], TAU = Math.PI * 2;      // metres along the way on either side of the visitor; how far from it nobody is there any more
const KINDS = {
  bike: { pace: [2.9, 4.3], keep: 1.35, half: 0.42, long: 0.9, ahead: 1.7, turn: 0.9 },       // half as wide and as long as it is; how many seconds ahead they look
  run: { pace: [2.35, 3.05], keep: 1.0, half: 0.34, long: 0.35, ahead: 1.3, turn: 0.7 },
  walk: { pace: [1.12, 1.42], keep: 0.55, half: 0.34, long: 0.4, ahead: 1.6, turn: 0.6 },       // those who go to a boat, or come from one (boats.js)
};
const PAINTS = ['#2f8f86', '#c9402f', '#e8e4da', '#2b2f38', '#d9a63a', '#3b78a8', '#7a4f86'];
/// What they say of themselves (souls.js).
const WORDS = {
  run: [{ what: 'la personne qui court', job: 'comptable à Denpasar', does: 'Six kilomètres avant le travail. Le soleil se lève, moi aussi, mais lui sans effort.', likes: ['sport', 'mer'] },
    { what: 'la personne qui court', job: 'infirmier', does: 'Je cours jusqu’au bout de la promenade et je marche au retour. Personne ne regarde le retour.', likes: ['sport'] },
    { what: 'la personne qui court', job: 'cuisinier d’hôtel', does: 'Le matin, il n’y a que les coureurs, les pêcheurs et les chiens. On se connaît tous.', likes: ['mer', 'cuisine'] }],
  walk: [{ what: 'la personne à la valise', job: 'enseignante en vacances', does: 'Trois jours sur l’île, un seul sac. Enfin, un sac et une valise.', likes: ['mer', 'touristes'] },
    { what: 'la personne qui va au bateau', job: 'infirmière', does: 'Je travaille au dispensaire de l’île. Le bateau, c’est mon bus.', likes: ['mer', 'village'] },
    { what: 'la personne qui va au bateau', job: 'commerçant', does: 'Je ramène du riz et des piles. Là-bas, tout arrive par la mer.', likes: ['marche', 'mer'] }],
  bike: [{ what: 'la personne à vélo', job: 'professeur', does: 'Je longe la mer jusqu’à l’école. Dix minutes de plus que par la route, et zéro klaxon.', likes: ['mer', 'village'] },
    { what: 'la personne à vélo', job: 'jardinière', does: 'Le panier, c’est pour le marché. Le vélo, c’est pour y aller sans se presser.', likes: ['marche'] },
    { what: 'la personne à vélo', job: 'retraité', does: 'Un tour le matin, un café au bout, un tour de retour. Le docteur dit que c’est bien. Le café, il ne sait pas.', likes: ['cuisine', 'mer'] }],
};
/// Those who run are dressed for it (looks.js, KIN).
const RUNNERS = ['bugar', 'fit', 'bugar'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/// How far along `line` the nearest point to (x, z) is, and how far away that is.
export function beside(line, x, z) {
  let best = [0, Infinity];
  for (let i = 1, s = 0; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, long = Math.hypot(dx, dz), u = clamp(((x - ax) * dx + (z - az) * dz) / (long * long), 0, 1), d = Math.hypot(ax + dx * u - x, az + dz * u - z);
    if (d < best[1]) best = [s + u * long, d];
    s += long;
  }
  return best;
}

export class Promenade {
  /// `story`: open, w, sound; `line`: the way, as points; `rules`: the town's `promenade`; `folk`: who its strangers are.
  constructor(story, line, rules, folk, dice = Math.random) {
    Object.assign(this, { story, line, folk, dice, rules: { ...PROMENADE, ...rules }, way: new Way(line, true), people: [], last: 0, count: 0 });
  }

  between([a, b]) { return a + this.dice() * (b - a); }

  /// Someone new, `s` metres along the way and going `dir`.
  come(kind, s, dir) {
    const seed = Math.floor(this.dice() * 1000), who = kind === 'run' ? this.folk.of(RUNNERS, seed) : this.folk.who(seed, new Set(this.people.map(p => p.who.id))), key = `prom${this.count++}`, k = KINDS[kind], cruise = this.between(k.pace);
    return { key, seed, who, kind, s, dir, cruise, v: cruise, pace: 1, side: k.keep, want: k.keep, phase: this.dice() * 6, look: 0, state: 'idle', duty: true, base: WORDS[kind][seed % 3], paint: PAINTS[seed % PAINTS.length], roll: 0,
      at: { ...this.place(s, dir, k.keep) }, npc: this.folk.npc(key, who) };
  }

  /// Where someone is who goes `dir` along the way, `side` metres to their right of its middle.
  place(s, dir, side) { const p = this.way.at(s), h = p.heading === null ? 0 : dir > 0 ? p.heading : wrap(p.heading + Math.PI); return { x: p.x + Math.cos(h) * side, z: p.z + Math.sin(h) * side, heading: h }; }

  /// As many of each as the hour has, on the stretch around the visitor, who is at `at` on the way. `share`: a phone has fewer.
  gather(at, sky, share) {
    const hour = Math.max(0, SKIES.indexOf(sky)), long = this.way.length, first = !this.people.length, [from, to] = [Math.max(1, at - REACH), Math.min(long - 1, at + REACH)];
    let people = this.people.filter(p => p.s > from - 6 && p.s < to + 6 && p.s > 1 && p.s < long - 1);
    for (const [kind, list] of [['bike', this.rules.bikes], ['run', this.rules.runners]]) {
      const goal = Math.round(list[hour] * share);
      for (let n = people.filter(p => p.kind === kind).length; n < goal; n++) {
        const end = to - at < 40 ? 1 : at - from < 40 ? -1 : this.dice() < 0.5 ? 1 : -1, s = first ? from + (to - from) * ((n + this.dice() * 0.8) / goal) : end > 0 ? from + this.dice() * 12 : to - this.dice() * 12;
        if (first && Math.abs(s - at) < 14 || !first && Math.abs(s - at) < 34) continue;           // nobody appears under one's nose
        const dir = first ? (this.dice() < 0.5 ? 1 : -1) : end;
        if (!people.some(p => p.dir === dir && Math.abs(p.s - s) < 3.5)) people = people.concat(this.come(kind, s, dir));
      }
    }
    if (people.length !== this.people.length || people.some((p, i) => p !== this.people[i])) this.people = people;
  }

  /// Everyone's place at this moment, as crowd.js wants its passers. `others`: whoever else is about, things with x and z.
  step(dt, now, visitor, sky = 'day', spoken = null, speaking = true, others = [], share = 1) {
    const [at, away] = beside(this.line, ...visitor);
    if (away > LEAVE) { if (this.people.length) this.people = []; return this.people; }
    if (now > this.last) { this.last = now + 500; this.gather(at, sky, share); }
    const you = { x: visitor[0], z: visitor[1] }, about = [you, ...others];
    for (const p of this.people) {
      const k = KINDS[p.kind], talked = p.key === spoken, near = Math.hypot(p.at.x - you.x, p.at.z - you.z);
      if (now > p.look) { p.look = now + 160; this.steer(p, k, about); }
      p.v += clamp((talked ? 0 : p.slow ?? p.cruise) - p.v, -4.5 * dt, 1.4 * dt);
      const before = p.side; p.side += clamp(p.want - p.side, -k.turn * dt, k.turn * dt) * Math.min(1, 0.4 + p.v);
      p.s += p.v * p.dir * dt;
      const to = this.place(p.s, p.dir, p.side), across = dt > 0 ? (p.side - before) / dt : 0, h = to.heading + (p.v > 0.3 ? Math.atan2(across, p.v) : 0), turn = clamp(wrap((talked && p.kind === 'run' ? Math.atan2(you.x - p.at.x, -(you.z - p.at.z)) : h) - p.at.heading), -3 * dt, 3 * dt);
      p.at.x = to.x; p.at.z = to.z; p.at.heading += turn;
      const more = p.more = { gaze: talked || near < 5 ? you : null, smile: 0.35, hold: null, sits: null, seat: null };
      if (p.kind === 'bike') {
        p.roll += (clamp((dt > 0 ? turn / dt : 0) * p.v * 0.09, -0.22, 0.22) - p.roll) * Math.min(1, dt * 5);
        p.turned = (p.turned || 0) + p.v * dt * CADENCE; p.phase = p.turned; p.state = 'pedal';
        const y = this.story.w.ground(p.at.x, p.at.z), sin = Math.sin(p.at.heading), cos = Math.cos(p.at.heading);
        p.wheel = { x: p.at.x, y, z: p.at.z, h: p.at.heading, roll: p.roll, turned: p.turned, accent: p.paint, shade: [0.86, 0.3] }; more.seat = { y: y + Math.cos(p.roll) * SADDLE[1], roll: p.roll, pitch: 0 };
        p.at.x += sin * SADDLE[0] + cos * Math.sin(p.roll) * SADDLE[1]; p.at.z += -cos * SADDLE[0] + sin * Math.sin(p.roll) * SADDLE[1];
        if (near < 7 && p.v > 1 && !(p.rung > now) && Math.abs(wrap(Math.atan2(you.x - p.at.x, -(you.z - p.at.z)) - p.at.heading)) < 0.7) { p.rung = now + 20000; this.story.sound?.play?.('ring'); }
      } else {
        const runs = p.v > 1.7, pace = runs ? p.v / RUN : p.v / 1.1;
        p.state = p.v < 0.15 ? (talked ? (speaking ? 'talk' : 'listen') : 'idle') : runs ? 'run' : 'walk';
        p.phase += p.v * dt * gait(runs ? 'run' : 'walk', p.who.tone, pace).rate; p.pace = Math.max(0.1, pace);
      }
      p.seen = now;
    }
    return this.people;
  }

  /// Which side to pass on, and how fast: decided a few times a second from who is ahead. Never faster than leaves time to move
  /// over, or to stop well before whoever is in the way; who finds no way past for a while turns round.
  steer(p, k, about) {
    const { heading } = this.place(p.s, p.dir, p.side), sin = Math.sin(heading), cos = Math.cos(heading), far = p.v * k.ahead + 2.6, edge = this.rules.wide / 2 - k.half, ahead = [], beside = [];
    for (const o of [...about, ...this.people.filter(q => q !== p).map(q => ({ x: q.at.x, z: q.at.z, v: q.v * (q.dir === p.dir ? 1 : -1), half: KINDS[q.kind].half, long: KINDS[q.kind].long }))]) {
      const rx = o.x - p.at.x, rz = o.z - p.at.z, f = rx * sin - rz * cos, reach = k.long + (o.long || 0.3), one = { f, l: rx * cos + rz * sin + p.side, reach, room: k.half + (o.half || 0.35) + 0.12, v: Math.max(0, o.v || 0) };
      if (Math.abs(f) < reach + 0.3) beside.push(one);
      if (f > 0.2 && f < far + Math.max(0, -(o.v || 0)) * k.ahead) ahead.push(one);
    }
    const over = (side, { l, room }) => { const [a, b] = side > p.side ? [p.side, side + room - 0.04] : [side - room + 0.04, p.side]; return l > a && l < b; };       // moving over to that side would touch them
    const shut = side => { for (let f = 1; f < far + 1; f++) { const q = this.place(p.s + f * p.dir, p.dir, side); if (!this.story.open(q.x, q.z)) return f; } return Infinity; };       // how far off something stands in the way there, a scooter left across it
    const free = side => !beside.some(o => over(side, o)) && ahead.every(o => Math.abs(o.l - side) > o.room) && shut(side) === Infinity;
    const sides = [k.keep, edge, 0.4, -0.5, -1.3, -edge].sort((a, b) => Math.abs(a - k.keep) + Math.abs(a - p.want) * 0.5 - Math.abs(b - k.keep) - Math.abs(b - p.want) * 0.5), side = sides.find(free);
    const stop = shut(p.side), met = ahead.filter(o => Math.abs(o.l - p.side) < o.room).map(o => ({ ...o, past: side === undefined ? 0 : o.l + Math.sign(side - o.l) * o.room }));       // whom one would not pass as one goes, and where they are cleared
    if (stop < Infinity) met.push({ f: stop, reach: k.long, v: 0, past: side ?? 0 });
    let slow = Math.abs((side ?? p.side) - p.side) > 0.8 ? p.cruise * 0.7 : p.cruise;
    for (const { f, reach, v, past } of met) slow = Math.min(slow, Math.max(v + Math.sqrt(5 * Math.max(0, f - reach - 1)), side === undefined ? 0 : Math.max(0, f - reach - 0.1) * k.turn * 0.8 / Math.max(0.05, Math.abs(past - p.side))));
    p.want = side ?? p.side; p.slow = slow;
    p.stuck = side === undefined && p.v < 0.1 ? (p.stuck || 0) + 1 : 0;
    if (p.stuck > 30) Object.assign(p, { dir: -p.dir, side: -p.side, want: k.keep, stuck: 0 });
  }

  /// The bicycles, for the stage.
  props(eye) {
    return this.people.filter(p => p.wheel).flatMap(p => bicycle({ ...p.wheel, away: Math.hypot(p.wheel.x - eye[0], p.wheel.z - eye[2]) }));
  }
}

/// What is wrong with a town's `promenade`, as sentences.
export function checkPromenade(spec, lines = {}) {
  if (!spec) return [];
  const three = l => l === undefined || l.length === 3 && l.every(n => Number.isInteger(n) && n >= 0 && n <= 12), ok = lines[spec.line] && three(spec.bikes) && three(spec.runners) && (spec.wide === undefined || spec.wide > 2 && spec.wide < 9);
  return ok ? [] : ['scene: the promenade follows one of the lines, and has so many bicycles and runners by day, in the low sun and in the evening'];
}
