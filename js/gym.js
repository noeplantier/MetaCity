// Island Story: training in the town's gym, where it has one. One pays at the desk, walks up to a machine, picks a weight, and does the
// repetitions oneself: one press each, better when it comes just as the last one ends. Breath runs out, one rests, the set
// goes down in the book. The rules of the body are vitals.js, the movements training.js, the hall gymyard.js.

import { HOME, RACKED, TEMPO, between, moment, placed, stance } from './training.js';
import { DAY, LIFTS, PASSES, TIMED, advised, dayOf, extended, heavier, note, rep, repsAt, treadmill } from './vitals.js';
import { weight } from './gymware.js';
import { gait } from './characters.js';
import { rp } from './economy.js';
import { button, esc } from './drawer.js';
import { named, of } from './town.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HANG = 3.6, WINDOW = 0.75, SLOW = 1.25, FAST = 4.6;                // seconds a set waits for the next one; seconds a repetition may follow the last; metres a second on the belt
const FLOOR = new Set(['pushup', 'crunch']), KM = v => v.toFixed(1).replace('.', ',');
const WORD = { bench: 'Pousser', dead: 'Soulever', curl: 'Monter', press: 'Pousser', pull: 'Tirer', legs: 'Tendre', pushup: 'Pousser', crunch: 'Monter' };
const OFF = { bench: 'bench_off', pull: 'pull_off', legs: 'legs_off', crunch: 'crunch_off', pushup: 'mat_off', dead: 'breathe' };
export const nameOf = ex => (LIFTS[ex] || TIMED[ex]).name;
/// A line of the book, in words.
export const told = l => (l.ex === 'run' ? `${l.m >= 1000 ? KM(l.m / 1000) + ' km' : l.m + ' m'} en ${Math.floor(l.s / 60)} min ${String(l.s % 60).padStart(2, '0')}` : l.ex === 'stretch' ? `${l.s} s` : l.kg ? `${l.n} × ${l.kg} kg` : `${l.n} fois`);

export class Gym {
  constructor(city) { this.city = city; this.story = city.story; this.now = null; this.used = []; this.hall = this.story.town.gym; }

  get open() { return !!this.hall; }
  /// Its shop side: the desk, who keeps it, who coaches.
  get house() { return this.story.town.stores[this.hall.id]; }
  get coach() { return named(this.story.town, this.house.coach) || 'quelqu’un'; }

  get body() { return this.story.body; }
  get member() { return this.body.s.pass > this.body.time; }
  get eco() { return this.story.bazaar.eco; }

  /// Someone else on it, or on their way to it.
  free(s) { const L = this.story.lives; return !L || !L.people.some(p => (p.spot?.gear === s.id && (p.mode === 'do' || p.mode === 'settle' || p.seated > 0)) || p.spot0?.gear === s.id && p.seated > 0); }

  /// The machine one stands by, or a place on the bench.
  offer() {
    const { x, z } = this.story.s;
    if (this.now || !this.open || Math.hypot(this.hall.desk.x - x, this.hall.desk.z - z) > 26) return null;
    let best = null;
    for (const s of this.hall.stations) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.room && (!best || d < best.d) && this.free(s)) best = { id: 'gym', d: 0.25 + d * 0.3, at: s, label: this.member ? { bells1: 'Prendre des haltères', bells2: 'Prendre des haltères', mat1: 'Un tapis libre', mat2: 'Un tapis libre', mat3: 'Un tapis libre' }[s.id] || nameOf(s.ex[0]) : `${s.ex.length > 1 ? 'S’entraîner' : nameOf(s.ex[0])} · pass requis` }; }
    for (const s of this.hall.seats) { const d = Math.hypot(s.x - x, s.z - z); if (d < 1.1 && (!best || d < best.d) && !this.story.lives?.people.some(p => p.seated > 0 && Math.hypot(p.b.x - s.x, p.b.z - s.z) < 0.5)) best = { id: 'gym', d: 0.25 + d * 0.3, at: s, bench: true, label: 'Souffler sur le banc' }; }
    return best;
  }

  begin(o) {
    if (o.bench) { this.city.rest(o.at); return; }
    if (!this.member) { this.story.toast('Il faut un pass : c’est à l’accueil, le comptoir de bambou.', 3000); this.city.pin(this.hall.desk.x, this.hall.desk.z, `L’accueil ${of(this.hall.name)}`); return; }
    if (this.story.drunk.b >= 45) { this.story.toast(`Pas dans cet état : ${this.coach} te fait signe de t’asseoir et de boire de l’eau.`, 3200); return; }
    this.take(o.at, o.at.ex[0]);
  }

  /// Steps up to station `s`.
  take(s, ex) {
    const st = this.story;
    st.keys.clear(); st.close();
    if (st.atlas.pin && Math.hypot(st.atlas.pin.x - this.hall.desk.x, st.atlas.pin.z - this.hall.desk.z) < 15) st.atlas.pin = null;
    this.now = { s, ex, kg: this.load(ex), from: [st.s.x, st.s.z, st.heading], in: 0, lay: 0, out: false, rep: null, home: st.now, set: null, sets: 0, v: 2.4, belt: 0, phase: 0, sum: 0, cam: { yaw: st.cam.yaw, pitch: st.cam.pitch, dist: st.cam.dist }, since: st.now, says: '' };
    st.speed = 0; st.moving = false;
    st.cam.yaw = s.face + Math.PI + (ex === 'pull' ? Math.PI + 0.75 : -0.85); st.cam.pitch = 0.16; st.cam.dist = 4.4;             // seen from three quarters, face on
    this.card(); $('story-gym').hidden = false;
    st.w.redraw();
  }

  /// The weight one used last time, or one the body suits.
  load(ex) { const b = this.body, kept = b.s.load[ex]; return !LIFTS[ex]?.max ? 0 : heavier(ex, b.f, b.who, kept || advised(ex, b.f, b.who), 0); }

  change(ex) {
    const n = this.now;
    if (!n || n.ex === ex || n.rep) return;
    this.finish();
    Object.assign(n, { ex, kg: this.load(ex), lay: 0, home: this.story.now, says: '' });
    this.card();
  }
  weigh(by) {
    const n = this.now, b = this.body;
    if (!n || n.rep) return;
    if (n.ex === 'run') { n.v = clamp(Math.round((n.v + by * 0.28) * 100) / 100, SLOW, FAST); this.tick(); return; }
    this.finish();
    n.kg = heavier(n.ex, b.f, b.who, n.kg, by); b.s.load[n.ex] = n.kg;
    n.home = this.story.now;
    this.card();
  }

  // ------------------------------------------------------------------------------ the repetitions

  verb() {
    const n = this.now;
    if (!n || n.in < 1 || n.out) return null;
    if (n.ex === 'run') return n.set ? 'Ralentir et descendre' : 'Courir';
    if (n.ex === 'stretch') return n.set ? 'S’arrêter' : 'S’étirer';
    return WORD[n.ex];
  }

  press() {
    const n = this.now, st = this.story, b = this.body, t = st.now;
    if (!n || n.in < 1 || n.out) return;
    if (TIMED[n.ex]) { if (n.set) this.finish(); else if (n.ex === 'stretch' || b.s.energy > 14) { n.set = { n: 0, m: 0, s: 0 }; n.says = ''; } else n.says = 'Reprends ton souffle d’abord'; this.card(); return; }
    if (n.rep) {                                                                        // before the last one is over: late enough it follows on, too soon it is a jerk
      const left = TEMPO[n.ex] - (t - n.rep.since) / 1000;
      if (left < 0.32) n.rep.next = 1; else if (left < TEMPO[n.ex] * 0.6) n.rep.rough = true;
      return;
    }
    const late = n.set ? (t - n.home) / 1000 : 0;
    this.lift(!n.set ? 0.7 : late < WINDOW ? 1 : late < 1.6 ? 0.55 : 0.3);
  }

  lift(rhythm) {
    const n = this.now, b = this.body, st = this.story, r = rep(b.s, b.f, n.ex, b.who, n.kg, rhythm);
    if (!r.done) { this.finish(); n.says = n.kg && !repsAt(n.ex, b.f, b.who, n.kg) ? 'Trop lourd pour aujourd’hui' : 'Plus de souffle : repose-toi'; this.card(); st.sound.play?.('iron'); return; }
    n.set ||= { n: 0, m: 0, s: 0, good: 0 };
    n.set.good += rhythm; n.hard = r.hard;
    n.says = rhythm > 0.9 ? 'Bon rythme' : rhythm < 0.4 ? 'Enchaîne dès que la barre s’arrête' : '';
    n.rep = { since: st.now, next: 0 };
    st.w.redraw();
  }

  /// The set is over: into the book.
  finish() {
    const n = this.now, b = this.body, s = n?.set;
    if (!s) return;
    n.set = null; n.rep = null; n.home = this.story.now;
    if (s.n || s.m > 20 || s.s > 6) {
      const l = { d: dayOf(b.time), ex: n.ex, kg: n.kg, n: s.n, m: Math.round(s.m), s: Math.round(s.s) }, best = note(b.s, l);
      n.sets++; b.s.load[n.ex] = n.kg || b.s.load[n.ex];
      if (!n.kg) delete b.s.load[n.ex];
      n.last = `${told(l)}${best ? ' · record !' : ''}`;
      if (best) this.story.toast(`${nameOf(n.ex)} : ${told(l)}. Ton record !`, 3000);
      this.story.save();
    }
    this.card();
  }

  leave() {
    const n = this.now, st = this.story;
    if (!n || n.out) return;
    this.finish();
    n.out = true;
    Object.assign(st.cam, n.cam);
    st.cam.yaw = st.heading;
    $('story-gym').hidden = true;
    if (n.sets > 1) st.toast(`${n.sets} séries. ${after(this.body)}`, 2600);
  }

  /// True while it needs frames. How hard one works, for the body: `effort`.
  step(dt) {
    const n = this.now, st = this.story, b = this.body;
    this.effort = 0;
    if (!n) return false;
    n.in = clamp(n.in + (n.out ? -dt : dt) / 0.55, 0, 1);
    if (n.out && n.in <= 0 && n.lay <= 0) { this.now = null; const [x, z] = st.open(n.from[0], n.from[1]) ? n.from : st.wayOut(n.from[0], n.from[1]); st.s.x = x; st.s.z = z; st.heading = n.s.face; return true; }
    const at = n.s, want = n.out || n.in < 1 ? 0 : 1, f = n.in * n.in * (3 - 2 * n.in);
    n.lay = clamp(n.lay + (want ? dt : -dt) / 0.8, 0, 1);
    if (n.out && n.lay > 0) n.in = Math.max(n.in, 0.999);                                  // gets up first, walks off after
    st.s.x = n.from[0] + (at.x - n.from[0]) * f; st.s.z = n.from[1] + (at.z - n.from[1]) * f;
    st.heading += Math.atan2(Math.sin(at.face - st.heading), Math.cos(at.face - st.heading)) * Math.min(1, dt * 8);
    if (!n.out && n.in >= 1 && st.now - n.since > 900 && st.intent().mag > 0.3) { n.pull = (n.pull || 0) + dt; if (n.pull > 0.22) { st.keys.clear(); this.leave(); } } else n.pull = 0;
    if (n.set && n.ex === 'run') {
      n.belt += (n.v - n.belt) * Math.min(1, dt * 1.4); n.set.m += n.belt * dt; n.set.s += dt; this.effort = clamp((n.belt - 1) / 3.4, 0, 1);
      if (!treadmill(b.s, b.f, dt, n.belt)) { this.finish(); n.says = 'Plus de souffle : le tapis ralentit'; this.card(); }
    } else if (n.belt > 0) n.belt = n.belt < 0.05 ? 0 : n.belt * Math.max(0, 1 - dt * 2.2);
    if (n.belt > 0.05) n.phase += n.belt * dt * gait('walk', st.playerTone, n.belt / 1.1).rate;
    if (n.set && n.ex === 'stretch') { n.set.s += dt; b.s.tired = clamp(b.s.tired - dt * 0.3, 0, 100); b.f.lift = Math.min(3, b.f.lift + dt * 0.0002); }
    if (n.rep) {
      this.effort = 0.75;
      const s = (st.now - n.rep.since) / 1000;
      if (s > TEMPO[n.ex]) {
        const next = n.rep.next, rough = n.rep.rough;
        n.rep = null; n.home = st.now; n.set.n++;
        if (n.ex === 'dead') st.sound.play?.('iron');
        if (next && !rough) this.lift(1); else if (rough) n.says = 'Va jusqu’au bout du geste';
        this.tick();
      }
    } else if (n.set && !TIMED[n.ex] && st.now - n.home > HANG * 1000) this.finish();
    if (st.now - (this.shownAt || 0) > 90) { this.shownAt = st.now; this.tick(); }
    return true;
  }

  // ------------------------------------------------------------------------------ what is seen of it

  /// Between two sets: seated, lying or on one's feet, for the body's own reckoning (0 standing, 1 seated, 2 lying).
  get resting() { const n = this.now; return !n || n.set ? 0 : { bench: 2, crunch: 2, pull: 1, legs: 1, pushup: 1 }[n.ex] || 0; }

  body3d() {
    const n = this.now, st = this.story, b = this.body, t = st.now, g = st.w.ground(n.s.x, n.s.z), ex = n.ex;
    const face = { heading: st.heading, gaze: null, gear: n.s.id };
    if (n.in < 1 && n.lay <= 0) return { ...face, state: 'walk', pace: 0.6, phase: n.in * 4.2, y: (n.s.y || 0) * Math.max(0, n.in * 3 - 2) };
    if (ex === 'run') return { ...face, y: n.s.y, state: n.belt > 2.3 ? 'run' : n.belt > 0.05 ? 'walk' : b.s.energy < 45 ? 'breathe' : 'idle', pace: n.belt > 2.3 ? n.belt / 4.6 : n.belt / 1.1, phase: n.phase };
    if (ex === 'stretch') return { ...face, ...placed(between(stance(''), stance('stretch'), n.lay), n.s, g), heading: st.heading, state: n.set ? 'stretch' : 'idle', phase: n.set ? n.set.s : 0 };
    const lifting = n.set, u = n.rep ? moment(ex, (t - n.rep.since) / 1000) : HOME[ex], on = lifting || !OFF[ex], state = on ? 'lift_' + ex : OFF[ex];
    const tremble = n.rep && b.s.energy < 22 ? Math.sin(t * 0.045) * 0.006 : 0;
    n.mix = clamp((n.mix ?? (on ? 1 : 0)) + (on ? 1 : -1) * 0.06, 0, 1);
    const rest = stance(OFF[ex] || state, u), body = between(rest, stance('lift_' + ex, u), FLOOR.has(ex) && ex === 'pushup' ? n.mix : 1), up = between({ back: 0, y: null, pitch: 0 }, body, n.lay);
    const hold = !on ? null : ex === 'pull' ? 'gym_latbar' : LIFTS[ex].max && ex !== 'legs' ? this.ready(`${ex === 'curl' || ex === 'press' ? 'bell' : 'bar'}_${n.kg}`) : null;
    if (n.lay < 1 && body.y !== null) return { ...face, state: n.lay < 0.4 ? 'sit' : state, phase: u, ...placed(up, n.s, g), hold: null };
    return { ...face, state, phase: u + tremble, ...placed(up, n.s, g), hold };
  }

  /// A weight's shape, made the first time it is picked up.
  ready(name) { const layer = this.story.stage?.layer; if (layer && !layer.has(name)) { const m = weight(name); if (m) layer.register(name, m); } return name; }

  /// What moves on the machines and what waits on the racks, for whoever is there: `actors` say which one they are on (`gear`).
  things(actors) {
    const st = this.story, { x, z } = st.s, out = [];
    if (!this.open || !st.stage?.ready || Math.hypot(this.hall.desk.x - x, this.hall.desk.z - z) > 38) return out;
    for (const s of this.hall.stations) {
      const a = actors.find(o => o.gear === s.id), ex = s.ex[0], g = st.w.ground(s.x, s.z), fx = Math.sin(s.face), fz = -Math.cos(s.face), busy = a?.state === 'lift_' + ex, u = busy ? clamp(a.phase, 0, 1) : 0, put = (name, ahead, up, more = {}) => out.push({ name, x: s.x + fx * ahead, z: s.z + fz * ahead, y: g + up, yaw: s.face + Math.PI, ...more });
      const kilos = this.now?.s === s ? this.now.kg : a?.kg || { bench1: 40, bench2: 55, dead: 70 }[s.id];
      if ((ex === 'bench' || ex === 'dead') && !(busy && a.palm)) put(this.ready('bar_' + kilos), RACKED[ex].ahead, RACKED[ex].up + (ex === 'dead' ? 0.04 : 0));
      if (ex === 'pull') {
        const bar = busy && a.palm ? [(a.palm[0][0] + a.palm[1][0]) / 2, (a.palm[0][1] + a.palm[1][1]) / 2, (a.palm[0][2] + a.palm[1][2]) / 2] : [s.x + fx * RACKED.pull.ahead, g + RACKED.pull.up, s.z + fz * RACKED.pull.ahead];
        if (!(busy && a.palm)) put('gym_latbar', RACKED.pull.ahead, RACKED.pull.up);
        const top = [s.x + fx * 0.13, g + 2.15, s.z + fz * 0.13], from = [bar[0], bar[1] + 0.07, bar[2]], d = top.map((v, i) => v - from[i]), l = Math.hypot(...d) || 1, back = -(d[0] * fx + d[2] * fz) / l, right = (d[0] * Math.cos(s.face) + d[2] * Math.sin(s.face)) / l;
        out.push({ name: 'gym_cable', x: from[0], y: from[1], z: from[2], yaw: s.face, scale: l, pitch: Math.asin(clamp(back, -0.9, 0.9)), roll: Math.atan2(-right, d[1] / l) });
        put('gym_stack', 1.02, 0.584 + 0.44 * u);
      }
      if (ex === 'legs') { put('gym_shin', 0.4, 0.545, { pitch: -1.36 * u }); put('gym_stack', -0.8, 0.584 + 0.3 * u); }
    }
    return out;
  }

  // ------------------------------------------------------------------------------ its card

  card() {
    const n = this.now, el = $('story-gym');
    if (!n) { el.hidden = true; return; }
    const l = LIFTS[n.ex], what = n.ex === 'run' ? '<span><b></b> km/h</span>' : l?.max ? `<span><b></b> kg${n.ex === 'curl' || n.ex === 'press' ? ' chaque' : ''}</span>` : '';
    el.innerHTML = `<div class="top"><p><b>${esc(nameOf(n.ex))}</b><small>${esc((l || TIMED[n.ex]).group)}</small></p><button data-gym="leave" aria-label="Quitter l’exercice" title="Quitter l’exercice"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      ${n.s.ex.length > 1 ? `<div class="kinds">${n.s.ex.map(x => `<button data-gym="ex" data-v="${x}" aria-pressed="${x === n.ex}">${esc(nameOf(x).replace(/ .*/, ''))}</button>`).join('')}</div>` : ''}
      ${what ? `<div class="load"><button data-gym="less" aria-label="Moins">−</button>${what}<button data-gym="more" aria-label="Plus">+</button></div>` : ''}
      <p class="count"><b></b><span></span></p>
      ${l ? '<u class="beat" aria-hidden="true"><s></s><i></i></u>' : ''}
      <div class="breath"><span>Souffle</span><u><i></i></u></div><p class="say" role="status"></p>`;
    this.tick();
  }

  /// The figures on it, several times a second.
  tick() {
    const n = this.now, el = $('story-gym'), b = this.body;
    if (!n || el.hidden && n.in > 0 && n.out) return;
    const put = (sel, text) => { const e = el.querySelector(sel); if (e && e.textContent !== text) e.textContent = text; };
    put('.load b', n.ex === 'run' ? KM(n.v * 3.6) : String(n.kg));
    put('.count b', n.set ? (n.ex === 'run' ? `${Math.round(n.set.m)} m` : n.ex === 'stretch' ? `${Math.round(n.set.s)} s` : String(n.set.n)) : n.sets ? `Série ${n.sets}` : 'Prêt');
    put('.count span', n.set ? (LIFTS[n.ex] ? 'répétitions' : n.ex === 'run' ? `${Math.floor(n.set.s / 60)}:${String(Math.floor(n.set.s % 60)).padStart(2, '0')}` : '') : n.last || (LIFTS[n.ex] ? `environ ${repsAt(n.ex, b.f, b.who, n.kg)} répétitions possibles` : ''));
    put('.say', n.says || (!n.set && n.sets && b.s.energy < 60 ? 'Récupère avant la prochaine série' : ''));
    const beat = el.querySelector('.beat'), breath = el.querySelector('.breath i');
    if (beat) {
      const all = TEMPO[n.ex] + WINDOW, s = n.rep ? (this.story.now - n.rep.since) / 1000 : n.set ? TEMPO[n.ex] + Math.min(WINDOW, (this.story.now - n.home) / 1000) : 0;
      beat.classList.toggle('on', !!n.set); beat.style.setProperty('--at', (s / all * 100).toFixed(1) + '%'); beat.style.setProperty('--from', ((TEMPO[n.ex] - 0.32) / all * 100).toFixed(1) + '%');
      beat.classList.toggle('now', n.set && s > TEMPO[n.ex] - 0.32);
    }
    if (breath) { breath.style.width = b.s.energy.toFixed(0) + '%'; breath.parentElement.classList.toggle('low', b.s.energy < 22); }
  }

  bind() {
    $('story-gym').onclick = e => {
      const el = e.target.closest('[data-gym]'), act = el?.dataset.gym;
      if (act === 'leave') this.leave(); else if (act === 'less') this.weigh(-1); else if (act === 'more') this.weigh(1); else if (act === 'ex') this.change(el.dataset.v);
      if (act) this.story.w.redraw();
    };
  }

  // ------------------------------------------------------------------------------ the desk

  /// How long the pass still runs, in words.
  left() { const days = (this.body.s.pass - this.body.time) / DAY; return days <= 0 ? 'Pas de pass en cours' : days <= 1 ? 'Pass valable un jour' : `Pass valable ${Math.ceil(days)} jour${Math.ceil(days) > 1 ? 's' : ''}`; }

  desk(id) {
    const st = this.story, shop = this.city.stores, page = {
      id: 'store-' + id, tab: 'pass', tabs: [['pass', 'Le pass'], ['goods', 'À boire'], ['book', 'Mon carnet']],
      title: () => this.hall.name, sub: () => `${this.left()} · tu as ${rp(this.eco.balance)}`,
      body: () => (page.tab === 'goods' ? shop.goods(id) : page.tab === 'book' ? this.book() : `<ul class="cards passes">${Object.entries(PASSES).map(([k, p]) => `<li><p><b>${esc(p.name)}</b><small>${p.days === 1 ? 'Toutes les machines, un jour de l’île' : `${p.days} jours de l’île, soit ${rp(Math.round(p.price / p.days / 100) * 100)} par jour`}</small></p>${button(rp(p.price), 'pass', k, { kind: 'main', off: p.price > this.eco.balance })}</li>`).join('')}</ul><p class="tell">Serviette comprise, eau fraîche à la fontaine. ${esc(this.coach)} passe entre les machines et corrige les dos ronds.</p>`),
      foot: () => button(`Discuter avec ${esc(shop.who(id))}`, 'talk'),
      on: (act, v) => { if (act === 'pass') { this.join(v); this.city.drawer.draw(); } else shop.deal(id, page, act, v); },
    };
    return page;
  }

  /// Pays for a membership. False when one cannot.
  join(id) {
    const p = PASSES[id], b = this.body, st = this.story;
    if (!p) return false;
    if (!this.eco.pay(p.price, this.hall.name, 'gym', `Pass : ${p.name.toLowerCase()}`)) { this.city.stores.short(p.price); return false; }
    b.s.pass = extended(b.s.pass, b.time, id);
    st.bonds.touch(this.house.keeper, 'buy', named(st.town, this.house.keeper)); st.sound.play?.('coin'); st.bazaar.after(); st.save();
    st.toast(`Bienvenue. ${this.left()}. Choisis une machine.`, 3000);
    return true;
  }

  /// The training book: the bests, then the days.
  book() {
    const s = this.body.s, today = dayOf(this.body.time), days = [...new Set(s.book.map(l => l.d))].sort((a, b) => b - a);
    if (!s.book.length) return '<p class="tell">Rien encore. Chaque série s’écrit ici toute seule : l’exercice, le poids, les répétitions.</p>';
    const best = Object.keys(LIFTS).filter(ex => s.best[ex]).map(ex => { const l = s.book.filter(o => o.ex === ex).sort((a, b) => b.kg * (1 + b.n / 30) + b.n * 1e-3 - a.kg * (1 + a.n / 30) - a.n * 1e-3)[0]; return `<div><dt>${esc(nameOf(ex))}</dt><dd>${l ? told(l) : LIFTS[ex].max ? `${Math.round(s.best[ex])} kg (1 rép. estimée)` : `${s.best[ex]} fois`}</dd></div>`; }).join('');
    return `${best ? `<h3>Meilleures séries</h3><dl class="sheet">${best}</dl>` : ''}${days.map(d => `<h3>${d === today ? 'Aujourd’hui' : d === today - 1 ? 'Hier' : `Il y a ${today - d} jours`}</h3><ul class="sets">${s.book.filter(l => l.d === d).reverse().map(l => `<li><b>${esc(nameOf(l.ex))}</b><span>${told(l)}</span></li>`).join('')}</ul>`).join('')}`;
  }

  reset() { this.now = null; $('story-gym').hidden = true; }
}
/// A word when one gets up from a machine.
const after = b => (b.s.food < 45 ? 'Mange quelque chose dans l’heure, le muscle en a besoin.' : b.s.water < 45 ? 'Bois, maintenant.' : 'Le corps construit pendant le repos.');
