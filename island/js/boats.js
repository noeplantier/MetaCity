// Island Story: the boats that cross to the islands. data/boats.json has the harbours, the lines between them, their hours,
// their fares, and the islands one only reaches by changing on the way: all of it made up, and meant to be changed there. A
// harbour one plays in also has a `port` in its city.json: where its windows are, the gate, the berths and the way out to sea.
// Every boat is where the clock of the harbour says: it comes in, lies at its berth, takes its passengers and leaves, whether
// anyone looks or not. One buys a ticket, has it checked at the gate, walks to the berth, sits down in the stern, and the
// same boat takes one out past the breakwater. On the other side a smaller landing sells the way back.
import { rp } from './economy.js';
import { BOAT, BOAT_PROPS, BOAT_WORDS } from './boatware.js';
import { Promenade } from './promenade.js';
import { WORDS_ABOARD } from './boat-words.js';

export const MINUTE = 5;                                     // seconds of play for a minute of the harbour's clock
const DAY = { dawn: 7 * 60 + 8, day: 10 * 60 + 12, golden: 15 * 60 + 40, evening: 19 * 60 };      // what time it is when a light begins
export const STAY = 14, SHUT = 1;                            // minutes a boat lies at its berth; and before it leaves, when the last one gets on
const CLOSED = 18 * 60, ASTERN = 27;                         // no boat sails after dark; metres it backs out of its berth
const LANE = 6;                                              // metres to the right of the middle of the way
const HARBOUR = 3.4, CRUISE = 13;                            // metres per second between the jetties, and past the breakwater
const SEEN = 420, FLOW = 7, BAGS = ['#2f5d7c', '#b8432f', '#3f6b4c', '#d9a63a', '#4a4550', '#c7b9a0', null, null];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = v => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };

/// « 8 h 05 ».
export const clock = m => `${Math.floor(m / 60) % 24} h ${String(Math.floor(m % 60)).padStart(2, '0')}`;
/// « 08.05 », as the board of the harbour has it.
export const painted = m => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
const minutes = text => { const [h, m] = text.split(':').map(Number); return h * 60 + m; };

/// The hours at which a line leaves, in minutes of the day.
export function sailings({ first, last, every }) { const out = []; for (let m = minutes(first); m <= minutes(last); m += every) out.push(m); return out; }
/// The first one that can still be caught at `now`; null once the last has gone.
export const nextOf = (line, now) => sailings(line).find(m => m - SHUT > now) ?? null;
/// Where the boat of a line is at `now`: minutes since the departure it is nearest to, below 0 before it; null when it is away.
/// `lag`: how many minutes it takes from its berth to the open sea.
export function phase(line, now, lag) { for (const dep of sailings(line)) if (now >= dep - STAY - lag && now <= dep + lag) return { dep, p: now - dep }; return null; }

/// The way out of a berth and past the breakwater, told by time: backing off, turning round, slowly between the jetties, then
/// fast. `berth`: { at, heading: which way the bow lies }, `out`: the points it goes through. `at(t)`: { x, z, h, v } so many seconds after it let go.
export class Passage {
  constructor({ at: [x, z], heading }, out) {
    const back = [x - Math.sin(heading) * ASTERN, z + Math.cos(heading) * ASTERN], raw = [[x, z], back, ...out], pts = [];
    for (let i = 0; i + 1 < raw.length; i++) {                 // a curve through them, the first stretch kept straight
      const [p, a, b, q] = [raw[Math.max(0, i - 1)], raw[i], raw[i + 1], raw[Math.min(raw.length - 1, i + 2)]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      for (let k = 0; k < n; k++) { const t = k / n; pts.push(i === 0 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : [0, 1].map(j => a[j] + 0.5 * t * (b[j] - p[j] + t * (2 * p[j] - 5 * a[j] + 4 * b[j] - q[j] + t * (3 * (a[j] - b[j]) + q[j] - p[j]))))); }
    }
    pts.push(raw[raw.length - 1]);
    this.pts = pts; this.run = [0]; for (let i = 1; i < pts.length; i++) this.run.push(this.run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.long = this.run[this.run.length - 1]; this.free = this.long * 0.52;
    this.gone = [0]; this.speeds = [0];
    for (let s = 0, v = 0; s < this.long && this.gone.length < 4000;) { const aim = s < ASTERN + 6 ? 1.7 : s < this.free ? HARBOUR : CRUISE; v += clamp(aim - v, -0.12, s < this.free ? 0.07 : 0.16); s += v * 0.1; this.gone.push(Math.min(s, this.long)); this.speeds.push(v); }
    this.seconds = (this.gone.length - 1) / 10; this.lag = this.seconds / MINUTE;
    // which way the bow lies: it cannot follow every bend at once, and swings round one way once it has backed out
    const swing = (h, to, sense) => { let d = wrap(to - h); if (sense && Math.sign(d) !== sense && Math.abs(d) > 1) d += sense * 2 * Math.PI; return h + clamp(d * 0.12, -0.034, 0.034); }, there = this.heading(0) + Math.PI, sense = Math.sign(wrap(this.heading(ASTERN + 30) - there));
    this.bows = []; let h = there; for (const s of this.gone) { if (s > ASTERN - 7) h = swing(h, this.heading(Math.max(s, ASTERN + 4)), s < ASTERN + 40 ? sense : 0); this.bows.push(h); }
    this.inward = new Array(this.gone.length); h = this.heading(this.long) + Math.PI; for (let i = this.gone.length - 1; i >= 0; i--) this.inward[i] = h = swing(h, this.heading(this.gone[i]) + Math.PI, 0);
  }
  along(s) { let i = 1; while (i < this.run.length - 1 && this.run[i] < s) i++; const f = clamp((s - this.run[i - 1]) / (this.run[i] - this.run[i - 1] || 1), 0, 1), [ax, az] = this.pts[i - 1], [bx, bz] = this.pts[i]; return [ax + (bx - ax) * f, az + (bz - az) * f]; }
  heading(s) { const a = this.along(Math.max(0, s - 2.5)), b = this.along(Math.min(this.long, s + 2.5)); return Math.atan2(b[0] - a[0], -(b[1] - a[1])); }
  /// Leaving; with `coming`, the same way in, bow first all along: `t` seconds are left before it is made fast.
  at(t, coming = false) {
    const k = clamp(t, 0, this.seconds) * 10, i = Math.min(this.gone.length - 1, Math.floor(k)), j = Math.min(this.gone.length - 1, i + 1), s = this.gone[i] + (this.gone[j] - this.gone[i]) * (k - i), v = this.speeds[i], to = this.heading(s);
    let [x, z] = this.along(s); const side = (coming ? -LANE : LANE) * soft((s - ASTERN - 6) / 30); x += Math.cos(to) * side; z += Math.sin(to) * side;      // each keeps to its right
    const bow = coming ? this.inward : this.bows, h = bow[i] + (bow[j] - bow[i]) * (k - i); return { x, z, h: wrap(h), v: !coming && s < ASTERN + 4 ? -v : v };
  }
}

/// What is kept in the save: a ticket, and whether it has been checked.
export const ticketOf = raw => (raw && typeof raw === 'object' && ['line', 'from'].every(k => typeof raw[k] === 'string') ? { line: raw.line, from: raw.from, checked: raw.checked === true } : null);

/// Everything wrong with boats.json, as sentences.
export function checkBoats(d) {
  const bad = [], say = (ok, words) => { if (!ok) bad.push('boats: ' + words); }, text = v => typeof v === 'string' && v.trim().length > 0, time = v => /^\d\d:\d\d$/.test(v || '');
  for (const [id, h] of Object.entries(d.harbours || {})) say(text(h.name) && text(h.short) && h.at?.length === 2 && h.at.every(Number.isFinite), `${id} has a name and a place`);
  const ids = new Set();
  for (const l of d.lines || []) {
    say(text(l.id) && !ids.has(l.id), `line ${l.id} is there once`); ids.add(l.id);
    say(d.harbours[l.from] && d.harbours[l.to] && l.from !== l.to, `${l.id} goes from one harbour to another`);
    say(l.minutes > 0 && Number.isSafeInteger(l.fare) && l.fare > 0 && l.every >= 60, `${l.id}: how long, how much, how often (an hour at least: a boat is gone before the next one comes in)`);
    for (const h of [l, l.back || {}]) say(time(h.first) && time(h.last) && minutes(h.first) < minutes(h.last) && minutes(h.last) < CLOSED, `${l.id} sails by day, there and back`);
  }
  for (const o of d.onward || []) say(text(o.name) && d.lines.some(l => l.to === o.by) && text(o.how), `${o.name} is reached from a harbour a line goes to, and it is said how`);
  return bad;
}
/// And with a town's `port`.
export function checkPort(port, boats) {
  if (!port) return [];
  const p = v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), ok = p(port.gate) && p(port.desk) && port.walk?.length > 1 && port.walk.every(p) && port.out?.length > 1 && port.out.every(p) && port.berths?.length > 0 && port.berths.every(b => p(b.at) && p(b.step) && Number.isFinite(b.heading) && (!boats || boats.lines.some(l => l.id === b.line && l.from === port.id)));
  return ok ? [] : ['city: a port has its windows, its gate, the way its passengers walk, the way out to sea, and berths for lines that leave from it'];
}

export class Boats {
  constructor(city, dice = Math.random) { this.city = city; this.story = city.story; this.dice = dice; this.trip = null; this.moved(); }

  get data() { return this.story.w.boats || null; }
  get port() { return this.story.town.port || null; }
  /// The ticket one holds, there and back: in the harbour the way out, then on the island (`from` it) the way home.
  get ticket() { const t = this.city.s.boat; return t && (!this.port || t.from === this.port.id) ? t : null; }
  line(id) { return this.data.lines.find(l => l.id === id) || null; }
  harbour(id) { return this.data.harbours[id]; }
  /// Where the boats of an island's landing come from.
  home(id) { return this.harbour(this.data.lines.find(l => l.to === id).from); }

  /// On another ground.
  moved() {
    this.flows = []; this.passages = this.crowd = this.kept = null; this.quay = undefined; this.said = null;
  }

  // ------------------------------------------------------------------------------ the clock

  /// Minutes of the day. The light says when it is about; from there it goes on with the seconds of play, and begins again before night.
  get now() {
    const st = this.story, sky = st.hour || 'day', seconds = st.bazaar.eco.s.clock; if (!this.mark || this.mark.sky !== sky || seconds < this.mark.at) this.mark = { sky, at: seconds };
    const start = DAY[sky] ?? DAY.day; return start >= CLOSED ? start : start + (seconds - this.mark.at) / MINUTE % (CLOSED - start);
  }
  /// Puts the clock on: what one waits for, one waits for in one go.
  until(m) { const more = (m - this.now) * MINUTE; if (more > 0) this.story.bazaar.wait(more, true); }

  // ------------------------------------------------------------------------------ the boats

  /// The boats of this harbour, where they are now: { berth, line, dep, p, x, z, h, v, state }.
  get list() {
    const { port } = this; if (!port || !this.data) return [];
    this.passages ||= port.berths.map(b => new Passage(b, port.out));
    const now = this.now; if (this.kept?.now === now && this.kept.port === port) return this.kept.list;
    const list = port.berths.flatMap((berth, i) => {
      const line = this.line(berth.line), way = this.passages[i], on = phase(line, now, way.lag); if (!on) return [];
      const { p, dep } = on, state = p < -STAY ? 'in' : p < 0 ? 'moored' : 'out', at = state === 'in' ? way.at((-STAY - p) * MINUTE, true) : way.at(Math.max(0, p) * MINUTE);
      return [{ berth, line, dep, p, state, ...at, v: state === 'moored' ? 0 : at.v }];
    });
    this.kept = { now, port, list }; return list;
  }
  of(id) { return this.list.find(b => b.line.id === id) || null; }

  /// The landing of an island, when one is near it on open ground: { harbour, x, z, h, boat }, or null.
  get landing() {
    if (this.quay !== undefined) return this.quay;
    const st = this.story; if (this.port || !this.data || !st.stage?.ready || !st.w.frame) return null;
    this.quay = null;
    for (const [id, h] of Object.entries(this.data.harbours)) {
      if (h.town) continue;
      const [x, z] = st.w.frame.to(st.w.island.at(...h.at)); if (Math.hypot(x - st.s.x, z - st.s.z) > 900) continue;
      const wet = (a, b) => !st.land(a, b); let best = null;       // the nearest water, and dry sand beside it
      for (let r = 0; r < 160 && !best; r += 4) for (let k = 0; k < 16 && !best; k++) {
        const a = k * Math.PI / 8, px = x + Math.sin(a) * r, pz = z - Math.cos(a) * r; if (wet(px, pz) || !st.open(px, pz) || st.coast.off(px, pz) > -5) continue;
        for (let j = 0; j < 16; j++) { const b = j * Math.PI / 8, sea = d => wet(px + Math.sin(b) * d, pz - Math.cos(b) * d); if (!sea(-4) && !sea(-8) && sea(10) && sea(14) && sea(22) && sea(34)) { best = { x: px, z: pz, h: b }; break; } }
      }
      if (best) this.quay = { id, harbour: h, ...best, boat: { x: best.x + Math.sin(best.h) * 18, z: best.z - Math.cos(best.h) * 18, h: best.h, v: 0 } };
      break;
    }
    return this.quay;
  }

  // ------------------------------------------------------------------------------ what one does here

  get held() { return !!this.trip; }
  /// Off the boat, whatever it was doing.
  drop() { const t = this.trip; if (!t) return; this.trip = null; [this.story.s.x, this.story.s.z] = t.foot; if (!t.off) this.city.s.boat = { line: t.line.id, from: t.line.from, checked: true }; }

  offer() {
    const st = this.story, { x, z } = st.s, { port, ticket } = this, off = ([a, b]) => Math.hypot(a - x, b - z); if (!this.data || st.drive?.riding) return null;
    if (!port) { const l = this.landing, d = l && Math.hypot(l.x - x, l.z - z); return l && d < 7 ? { id: 'boat', d, label: `Bateau pour ${this.home(l.id).short}`, what: 'back' } : null; }
    const mine = ticket?.from === port.id && port.berths.find(b => b.line === ticket.line), quay = mine && off(mine.step), all = [];
    if (off(port.desk) < 2.6) all.push({ id: 'boat', d: off(port.desk), label: ticket ? 'Le guichet des bateaux' : 'Acheter un billet de bateau', what: 'desk' });
    if (off(port.gate) < 3.4 && !ticket?.checked) all.push({ id: 'boat', d: off(port.gate) * (ticket ? 0.5 : 1), label: ticket ? 'Enregistrer ton billet' : 'Enregistrement', what: 'gate' });
    if (mine && quay < 3.2) { const b = this.of(ticket.line); all.push({ id: 'boat', d: quay * 0.4, label: !ticket.checked ? 'Montrer ton billet' : b?.state === 'moored' && b.p < -SHUT ? 'Monter à bord' : 'Attendre le bateau', what: 'board' }); }
    return all.sort((a, b) => a.d - b.d)[0] || null;
  }

  begin(o) { ({ desk: () => this.desk(), gate: () => this.check(), board: () => this.board(), back: () => this.back() })[o.what]?.(); }

  /// A panel of the harbour's: its words and what one may answer.
  tell(role, text, choices) { const page = { text, clear: true, choices }; this.story.keys.clear(); this.story.render({ name: this.port ? this.harbour(this.port.id).name : this.landing.harbour.name, role, till: true }, page); return page; }

  desk() {
    const role = 'Guichet', { now, ticket } = this, lines = this.data.lines.filter(l => l.from === this.port.id), close = { label: 'Une autre fois', go: () => null };
    const says = (text, choices) => ({ text, clear: true, choices });
    const sell = l => { const dep = nextOf(l, now), b = this.port.berths.findIndex(q => q.line === l.id) + 1, to = this.harbour(l.to), words = dep ? `prochain départ à ${clock(dep)}` : `premier départ demain à ${clock(sailings(l)[0])}`;
      return says(`${to.short}, en direct : ${words}, quai ${b}, ${l.minutes} minutes de mer. ${rp(l.fare)} l’aller-retour. Le billet vaut pour tous les départs du jour.`, [
        { label: `Acheter · ${rp(l.fare)}`, go: () => this.buy(l, b, dep) }, { label: 'Voir les autres îles', go: () => list() }, close]); };
    const onward = () => says(this.data.onward.map(o => `${o.name} : ${o.how}`).join(' '), [{ label: 'Voir les départs directs', go: () => list() }, close]);
    const list = () => says(ticket ? `Tu as déjà un billet pour ${this.harbour(this.line(ticket.line).to).short}. Je peux te l’échanger sans frais.` : now >= CLOSED ? 'La mer est noire, plus rien ne part ce soir. Je vends déjà pour demain matin.' : `Il est ${clock(now)}. Deux îles partent d’ici en direct ; pour les autres, on change de bateau en route.`,
      [...lines.map(l => { const dep = nextOf(l, now); return { label: `${this.harbour(l.to).short} · ${dep ? clock(dep) : 'demain'}`, go: () => (ticket ? this.swap(l) : sell(l)) }; }), { label: 'Gili, Lombok, Ceningan ?', go: onward }, close]);
    const page = list(); this.tell(role, page.text, page.choices);
  }

  told(l) { const b = this.port.berths.findIndex(q => q.line === l.id), dep = nextOf(l, this.now); return { quay: b + 1, berth: this.port.berths[b], dep, when: dep ? `départ à ${clock(dep)}` : `départ demain à ${clock(sailings(l)[0])}` }; }

  buy(l) {
    const st = this.story, { eco } = st.bazaar, { quay, when } = this.told(l);
    if (!eco.pay(l.fare, 'Guichet des bateaux', 'ride', `Bateau : ${this.harbour(l.to).short}`)) return { text: `Il te manque ${rp(l.fare - eco.balance)}. Sampalan est l’île la moins chère ; et le distributeur est à l’entrée du port.`, clear: true, choices: [{ label: 'Je reviens', go: () => null }] };
    this.city.s.boat = { line: l.id, from: this.port.id, checked: false }; st.sound.play?.('coin'); st.bazaar.after?.(); st.save();
    this.city.pin(...this.port.gate, 'Enregistrement');
    return { text: `Voilà : ${this.harbour(l.to).short}, quai ${quay}, ${when}. Passe d’abord à l’enregistrement, sous le portique bleu.`, clear: true, end: true, choices: [] };
  }
  swap(l) { this.city.s.boat = { line: l.id, from: this.port.id, checked: false }; this.story.save(); const { quay, when } = this.told(l); this.city.pin(...this.port.gate, 'Enregistrement'); return { text: `C’est échangé : ${this.harbour(l.to).short}, quai ${quay}, ${when}.`, clear: true, end: true, choices: [] }; }

  /// At the gate: the ticket is stamped, the bag gets its label.
  check() {
    const st = this.story; if (!this.ticket) return void this.tell('Enregistrement', 'Le billet d’abord, le portique ensuite : le guichet est sous l’auvent, à deux pas.', [{ label: 'J’y vais', go: () => { this.city.pin(...this.port.desk, 'Guichet'); return null; } }, { label: 'Je regarde les bateaux', go: () => null }]);
    const l = this.line(this.ticket.line), { quay, berth, when } = this.told(l);
    this.city.s.boat = { ...this.ticket, checked: true }; st.act('hand', 'parcel'); st.save();
    this.city.pin(...berth.step, `Quai ${quay} · ${this.harbour(l.to).short}`);
    st.toast(`Enregistré pour ${this.harbour(l.to).short} · quai ${quay} · ${when}`, 4200); st.w.redraw();
  }

  board() {
    const st = this.story, { ticket } = this, l = this.line(ticket.line), b = this.of(l.id), { dep } = this.told(l);
    if (!ticket.checked) return void this.tell('Quai', 'Il faut d’abord enregistrer ton billet, sous le portique, à l’entrée du ponton.', [{ label: 'J’y vais', go: () => { this.city.pin(...this.port.gate, 'Enregistrement'); return null; } }]);
    if (b?.state === 'moored' && b.p < -SHUT) return this.climb(b);
    if (dep === null) return void this.tell('Quai', `Le dernier bateau est parti. Le premier de demain part à ${clock(sailings(l)[0])} ; ton billet reste bon.`, [{ label: 'D’accord', go: () => null }]);
    this.tell('Quai', `Le bateau de ${clock(dep)} n’est pas encore à quai. On embarque à partir de ${clock(dep - STAY + 1)}.`, [{ label: 'Attendre ici', go: () => { this.nap(() => { this.until(dep - STAY + 2); const at = this.of(l.id); if (at) this.climb(at); }); return null; } }, { label: 'Faire un tour', go: () => null }]);
  }

  /// Something that takes a while, behind closed eyes.
  nap(fn) { const st = this.story; st.drunk.faded(true); setTimeout(() => { fn(); st.w.redraw(); st.drunk.faded(false); }, 420); }

  climb(b) {
    const st = this.story; st.keys.clear(); st.close(); this.city.drawer.hide(); st.atlas.pin = null;
    this.trip = { line: b.line, dep: b.dep, foot: [st.s.x, st.s.z], since: st.now }; this.city.s.boat = null;
    st.toast(`À bord · ${this.harbour(b.line.to).short} · départ à ${clock(b.dep)}`, 3400);
    this.speak(WORDS_ABOARD.hello, 5200); this.sit();
  }
  speak(list, ms = 4600) { this.said = { text: list[Math.floor(this.dice() * list.length)], until: this.story.now + ms }; }

  /// The boat one is on. Past midnight or on a clock put forward it is still that one.
  get mine() { return this.trip && this.of(this.trip.line.id); }
  seat(b, [along, up] = BOAT.seat, side = 0) { const roll = this.sway(b).roll; return [b.x + Math.sin(b.h) * along + Math.cos(b.h) * (side + Math.sin(roll) * up), up, b.z - Math.cos(b.h) * along + Math.sin(b.h) * (side + Math.sin(roll) * up)]; }
  sway(b) { const t = this.story.now / 1000, fast = clamp(Math.abs(b.v) / CRUISE, 0, 1), k = b.berth ? b.berth.at[0] : b.x; return { roll: Math.sin(t * 0.9 + k) * (0.018 + 0.02 * fast), pitch: Math.sin(t * 0.7 + k * 2) * 0.012 + fast * 0.055 + Math.sin(t * 2.6) * 0.012 * fast, up: Math.sin(t * 1.1 + k) * 0.05 + fast * 0.16 }; }
  sit() { const b = this.mine; if (!b) return; const [x, , z] = this.seat(b), s = this.story; s.s.x = x; s.s.z = z; s.heading = b.h; }

  /// What the button does on board: to the departure, then to the other side.
  verb() { const b = this.mine; return !b || this.trip.off || this.story.now - this.trip.since < 900 ? null : b.state === 'moored' ? 'Attendre le départ' : 'Passer la traversée'; }
  press() {
    const b = this.mine; if (!b || !this.verb()) return;
    if (b.state === 'moored') this.nap(() => this.until(this.trip.dep + 0.02)); else this.cross();
  }

  /// Open water: the other harbour's ground opens behind a black screen.
  cross() {
    const st = this.story, t = this.trip; if (!t || t.off) return;
    t.off = true; const l = t.line, to = this.harbour(l.to);
    st.bazaar.wait(l.minutes * MINUTE, true); st.save();
    st.travel({ at: st.w.island.at(...to.at) }, `Traversée vers ${to.short} · ${l.minutes} min`, { done: ok => { this.trip = null; if (ok) this.arrived(to, l); else { [st.s.x, st.s.z] = t.foot; this.city.s.boat = { line: l.id, from: l.from, checked: true }; } } });
  }
  arrived(to, line) {
    const st = this.story, l = this.landing; if (l) { st.s.x = l.x; st.s.z = l.z; st.heading = st.cam.yaw = wrap(l.h + Math.PI); st.loosen(); st.follow(); }
    this.city.s.boat = { line: line.id, from: line.to, checked: true }; this.city.s.rides++; st.save();
    st.toast(`${to.name}. Le bateau du retour part de la plage ; ton billet vaut aussi pour lui.`, 4600);
  }

  /// From an island's landing: a ticket, and one sails with the next boat.
  back() {
    const { landing, now } = this, st = this.story, l = this.data.lines.find(q => q.to === landing.id), home = this.harbour(l.from), hours = { ...l, ...l.back }, dep = nextOf(hours, now), { eco } = st.bazaar;
    const paid = this.ticket?.from === landing.id && this.ticket.line === l.id, sail = () => {
      if (!paid && !eco.pay(l.fare, 'Guichet des bateaux', 'ride', `Bateau : ${home.short}`)) return { text: `Il te manque ${rp(l.fare - eco.balance)}.`, clear: true, choices: [{ label: 'Tant pis', go: () => null }] };
      if (paid) this.city.s.boat = null; else st.sound.play?.('coin');
      this.trip = { line: l, off: true, foot: [st.s.x, st.s.z] }; if (dep) this.until(dep); st.bazaar.wait(l.minutes * MINUTE, true); st.save();
      const berth = this.data.harbours[l.from].land;
      st.travel({ town: home.town }, `Traversée vers ${home.short} · ${l.minutes} min`, { done: ok => { this.trip = null; if (!ok) return; [st.s.x, st.s.z] = berth; st.heading = st.cam.yaw = berth[2]; st.loosen(); st.follow(); st.save(); this.city.s.rides++; st.toast(`${home.name}. Bon retour !`, 3600); } });
      return null;
    };
    this.tell('Départs', dep ? `Prochain bateau pour ${home.short} à ${clock(dep)}, ${l.minutes} minutes de mer. ${paid ? 'Ton billet est bon pour le retour.' : rp(l.fare) + '.'} ${this.onwardFrom(landing.id)}` : `Plus de bateau ce soir. Le premier part demain à ${clock(sailings(hours)[0])}. Un marin rentre à vide : ${paid ? 'ton billet lui suffit' : 'c’est le même prix'}.`,
      [{ label: paid ? 'Embarquer' : `Embarquer · ${rp(l.fare)}`, go: sail }, { label: 'Rester sur l’île', go: () => null }]);
  }
  onwardFrom(id) { const o = this.data.onward.filter(q => q.by === id); return o.length ? `D’ici, on continue aussi vers ${o.map(q => q.name).join(', ')} : ces îles ne sont pas encore ouvertes.` : ''; }

  // ------------------------------------------------------------------------------ each frame

  /// 'ride' while it carries one; true when something moves near enough to be seen.
  step() {
    const t = this.trip, near = this.port && this.data && Math.hypot(this.story.s.x - this.port.gate[0], this.story.s.z - this.port.gate[1]) < SEEN && this.list.length > 0; if (!t) return near ? true : null;
    const b = this.mine, st = this.story;
    if (t.off) return 'ride';
    if (!b) { this.cross(); return 'ride'; }
    this.sit();
    if (b.state === 'out' && !t.left) { t.left = true; st.sound.play?.('horn'); this.speak(WORDS_ABOARD.leave, 5200); t.talk = st.now + 15000; }
    if (t.left && st.now > t.talk) { this.speak(WORDS_ABOARD.sea); t.talk = st.now + 14000; }
    if (!st.draggedAt || st.now - st.draggedAt > 1600) st.cam.yaw += wrap(b.h - st.cam.yaw) * (b.state === 'moored' ? 0 : 0.02);
    const way = this.passages[this.port.berths.indexOf(b.berth)]; if (b.p * MINUTE > way.seconds - 1.2) this.cross();
    return 'ride';
  }

  camera() { const b = this.mine; return b ? { far: 13.5 + Math.abs(b.v) * 0.25, pitch: 0.24, up: 2.7 } : null; }
  body() {
    const b = this.mine; if (!b) return { hidden: true };
    const k = clamp((this.story.now - this.trip.since) / 900, 0, 1), on = soft(k), [x, , z] = this.seat(b), [fx, fz] = this.trip.foot, up = this.sway(b).up;
    if (on < 0.92) return { x: fx + (x - fx) * on, z: fz + (z - fz) * on, y: BOAT.deck * soft(on * 2.2), heading: Math.atan2(x - fx, -(z - fz)), state: 'walk', phase: this.story.now / 160, pace: 0.8 };
    return { x, z, y: BOAT.deck + up, heading: b.h, state: 'idle' };
  }

  /// Who walks to the boats and away from them, for whoever draws the passers-by.
  people(dt, now, visitor, sky, spoken, speaking, others, share) {
    const { port } = this; if (!port || !this.data || !this.story.stage?.company) return NONE;
    if (!this.flows.length) this.flows = port.berths.map((b, i) => new Passengers(this, i, this.story.stage.company.folk));
    let changed = false; for (const f of this.flows) { const was = f.people; f.step(dt, now, visitor, sky, spoken, speaking, others, share); changed ||= was !== f.people; }
    return changed || !this.crowd ? (this.crowd = this.flows.flatMap(f => f.people)) : this.crowd;
  }

  /// Those already sitting in the stern of the boats nearby.
  actors() {
    const st = this.story, folk = st.stage?.company?.folk; if (!folk || !this.port) return [];
    return this.list.filter(b => (b.state !== 'moored' || b.p > -8) && Math.hypot(b.x - st.s.x, b.z - st.s.z) < 90).flatMap(b => [[-1.4, -5.1, 1], [1.4, -5.75, -1], [1.4, -5.05, -1]].slice(0, b.state === 'moored' ? 1 + Math.floor((b.p + 8) / 2.5) : 3).map(([side, along, face], i) => {
      const seed = (b.dep * 7 + i * 131 + b.berth.at[0] * 13 | 0) % 1000, key = `sail${b.line.id}${b.dep}${i}`, [x, , z] = this.seat(b, [along, 1.05], side), up = this.sway(b).up;
      return { npc: folk.npc(key, folk.who(seed)), x, z, y: BOAT.deck + up, heading: b.h + face * Math.PI / 2, state: 'sit', sits: { h: 0.4, f: 1 }, phase: 0, t: st.now / 1000 + i * 2.1, smile: 0.4 };
    }));
  }

  /// The boats, the bags people pull, and what stands on an island's landing.
  props() {
    const st = this.story, layer = st.stage?.layer, out = []; if (!layer || !this.data) return out;
    const eye = st.pose.eye, put = (x, z, h, accent, o = {}) => { const away = Math.hypot(x - eye[0], z - eye[2]); if (away < 900) out.push({ name: away > 55 ? 'fastboat_far' : 'fastboat', x, z, y: 0, yaw: h + Math.PI, accent, shade: 0, ...o }); };
    for (const b of this.list) { const { roll, pitch, up } = this.sway(b); put(b.x, b.z, b.h, b.berth.paint, { y: up - 0.04, roll, pitch: -pitch }); }
    for (const f of this.flows) for (const p of f.people) if (p.bag) { const h = p.at.heading, a = -0.62, c = 0.24; out.push({ name: 'suitcase', x: p.at.x + Math.sin(h) * a + Math.cos(h) * c, z: p.at.z - Math.cos(h) * a + Math.sin(h) * c, y: st.w.ground(p.at.x, p.at.z), yaw: h, pitch: p.v > 0.2 ? -0.5 : 0, accent: p.bag }); }
    const l = this.landing;
    if (l) {
      const plate = `berth_sign:1;${this.home(l.id).short.toUpperCase()}`;
      for (const [name, make] of [['fastboat', BOAT_PROPS.fastboat], ['fastboat_far', BOAT_PROPS.fastboat_far], ['luggage_trolley', BOAT_PROPS.luggage_trolley], [plate, () => BOAT_WORDS.berth_sign(plate.split(':')[1])]]) if (!layer.has(name)) layer.register(name, make());
      const { roll, pitch, up } = this.sway(l.boat), g = (x, z) => st.w.ground(x, z), sx = l.x + Math.cos(l.h) * 2.2, sz = l.z + Math.sin(l.h) * 2.2, tx = l.x - Math.cos(l.h) * 2.4, tz = l.z - Math.sin(l.h) * 2.4;
      put(l.boat.x, l.boat.z, l.boat.h, '#2f7fa8', { y: up - 0.04, roll, pitch: -pitch }); out.push({ name: plate, x: sx, z: sz, y: g(sx, sz), yaw: l.h + Math.PI }, { name: 'luggage_trolley', x: tx, z: tz, y: g(tx, tz), yaw: l.h + 0.5, accent: '#b8432f' });
    }
    return out.map(p => (p.accent && typeof p.accent === 'string' ? { ...p, accent: [1, 3, 5].map(i => parseInt(p.accent.slice(i, i + 2), 16) / 255) } : p));
  }

  /// The boats under way, for the foam behind them (wake.js).
  hulls(light) { return this.list.filter(b => Math.abs(b.v) > 0.3).map(b => ({ x: b.x, z: b.z, h: b.h, v: b.v, half: BOAT.half, long: BOAT.long, t: this.story.now / 1000, light })); }

  /// A hull stops whoever swims or walks into it; who is in its way already may leave.
  bump(x, z, room, fromX, fromZ) {
    if (this.trip) return false;
    const off = (b, px, pz) => { const dx = px - b.x, dz = pz - b.z; return Math.hypot(Math.max(0, Math.abs(dx * Math.sin(b.h) - dz * Math.cos(b.h)) - BOAT.long / 2), Math.max(0, Math.abs(dx * Math.cos(b.h) + dz * Math.sin(b.h)) - BOAT.half * 0.92)); };
    return [...this.list, ...(this.landing ? [this.landing.boat] : [])].some(b => Math.abs(b.x - x) < 10 && Math.abs(b.z - z) < 10 && off(b, x, z) < room && off(b, x, z) <= off(b, fromX, fromZ));
  }

  voice() { const b = this.mine; return b && this.said && this.said.until > this.story.now ? { text: this.said.text, x: b.x + Math.sin(b.h) * 0.5, z: b.z - Math.cos(b.h) * 0.5 } : null; }

  /// The line under the mission's card: the ticket one holds, and how long is left.
  strip() {
    const t = this.ticket, b = this.trip && this.mine; if (b) return ['Bateau', b.state === 'moored' ? `${this.harbour(b.line.to).short} · départ dans ${Math.max(1, Math.ceil(-b.p))} min` : `En mer vers ${this.harbour(b.line.to).short}`];
    if (!t || !this.data) return null;
    const l = this.line(t.line); if (!l) return null;
    if (!this.port) { const dep = this.landing?.id === t.from ? nextOf({ ...l, ...l.back }, this.now) : undefined; return dep === undefined ? null : ['Billet', `Retour vers ${this.harbour(l.from).short} · ${dep ? clock(dep) : 'demain'}`]; }
    const { quay, dep } = this.told(l); return ['Billet', `${this.harbour(l.to).short} · ${t.checked ? `quai ${quay}` : 'à enregistrer'} · ${dep ? clock(dep) : 'demain'}`];
  }

  reset() { this.trip = null; this.city.s.boat = null; this.said = null; }
}

const NONE = [];

/// The passengers of one berth: they come by the road, through the gate and out along the jetty, or the other way once a boat is in.
class Passengers extends Promenade {
  constructor(boats, i, folk) {
    const { port } = boats, b = port.berths[i], root = b.root ? [b.root] : [];
    super(boats.story, [...port.walk, ...root, b.step], { wide: 2.7 }, folk, boats.dice); this.boats = boats; this.berth = b; this.sent = {};
  }
  gather(at, sky, share) {
    const b = this.boats.list.find(q => q.berth === this.berth), long = this.way.length, now = this.story.now; let people = this.people.filter(p => (p.dir > 0 ? p.s < long - 0.8 : p.s > 1));
    const near = Math.hypot(this.story.s.x - this.boats.port.gate[0], this.story.s.z - this.boats.port.gate[1]) < 230, most = Math.max(2, Math.round(FLOW * share));
    // for each departure so many come and so many go, one after the other
    if (near) for (const l of [this.boats.line(this.berth.line)]) {
      const clock_ = this.boats.now, dep = sailings(l).find(m => m > clock_ + SHUT), walk = long / 1.28 / MINUTE;
      const due = dep && clock_ > dep - STAY - walk ? clamp((clock_ - (dep - STAY - walk)) / (STAY - 1), 0, 1) * most : 0, off = b && b.state === 'moored' ? clamp((b.p + STAY) / 5, 0, 1) * most : 0;
      const of = key => (this.sent[key] ||= { n: 0, first: true });
      for (const [key, count, dir, since] of [['to' + dep, due, 1, dep && clock_ - (dep - STAY - walk)], ['off' + b?.dep, off, -1, b && b.p + STAY]]) {
        const s = of(key); while (s.n < Math.floor(count)) {
          const age = Math.max(0, since - s.n * (dir > 0 ? (STAY - 1) / most : 5 / most)) * MINUTE, along = s.first && this.fresh !== false ? Math.min(long - 1, age * 1.28) : 0; s.n++;       // whoever set off before one came is on the way already
          const from = dir > 0 ? 1.2 + along : long - 1 - along; if (from < 1.1 || from > long - 0.9 || people.some(p => p.dir === dir && Math.abs(p.s - from) < 1.2)) continue;
          people = people.concat(this.come('walk', from, dir));
        }
        s.first = false;
      }
      this.fresh = false;
    } else if (people.length) people = [];
    if (people.length !== this.people.length || people.some((p, i) => p !== this.people[i])) this.people = people;
    this.seenAt = now;
  }
  come(kind, s, dir) { const p = super.come(kind, s, dir); p.bag = BAGS[p.seed % BAGS.length]; return p; }
}
