// Island Story: what one does in the places one walks into. The cash machine in its cabin, a song at the karaoke, a game of
// billiards, the floor of a club, an hour on a massage table. shops.js says where (`plays` of a room: what, where one
// stands, which way one looks, what it is done with); here one steps up to it, pays, uses it with one's hands, and leaves.

import { DANCES } from './moves.js';
import { SONGS } from './song.js';
import { BANKS, FACES } from './signart.js';
import { cleared, rp } from './economy.js';
import { KEEP_OPEN as KEEP } from './activities.js';
import { between, placed } from './training.js';
import { BALL, HIGH, SHOTS, easiest, rack, respot, roll, rolling, sight, strike } from './billiards.js';

const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = f => f * f * (3 - 2 * f);
const turn = (from, to, by) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, by);
export const FEES = { sing: 15000, pool: 20000, spa: 150000 };
const REACH = { atm: 1.15, sing: 1.7, pool: 2.35, party: 2.4, spa: 1.35 }, LABEL = { atm: 'Use the cash machine', sing: 'Sing a song', pool: 'Play billiards', party: 'Dance', spa: 'Have a massage' };
const LAID = { back: 0, y: 0.855, pitch: -Math.PI / 2 };                // face down: how high the hips are on that table
const HEAD = 0.34;                                                      // the hips from the middle of the table, towards the feet
const EDGE = [1.27 + 0.34, 0.7 + 0.34], METER = 2.5;                    // where one walks round a billiard table; how fast the strength rises and falls

/// Where the outline one walks on lies, seen from the middle at `a`.
export const outline = a => { const c = Math.cos(a), s = Math.sin(a), k = Math.min(EDGE[0] / Math.max(1e-6, Math.abs(c)), EDGE[1] / Math.max(1e-6, Math.abs(s))); return [c * k, s * k]; };
/// The place on it from which one strikes the ball towards `a`, as an angle from the middle.
export function station(ball, a) { const c = -Math.cos(a), s = -Math.sin(a), k = Math.min(c ? (Math.sign(c) * EDGE[0] - ball.p) / c : Infinity, s ? (Math.sign(s) * EDGE[1] - ball.q) / s : Infinity); return Math.atan2(ball.q + s * k, ball.p + c * k); }
export const swing = t => 0.5 - 0.5 * Math.cos(t * METER);
const WORDS = [[9, 'Table cleared. The whole room saw that.'], [7, 'You’ve done this before.'], [5, 'Not bad at all.'], [3, 'The table leans. Everybody says so.'], [0, 'The balls are still there tomorrow.']];
export const praise = n => WORDS.find(([least]) => n >= least)[1];

export class Haunts {
  constructor(city) { this.city = city; this.story = city.story; this.now = null; this.at = null; this.list = []; }

  get eco() { return this.story.bazaar.eco; }
  /// What the places around offer, looked up again every few steps.
  around() {
    const { x, z } = this.story.s; if (this.at && Math.hypot(x - this.at[0], z - this.at[1]) < 3) return this.list;
    this.at = [x, z]; this.list = [];
    for (const room of this.story.w.rooms || []) if (room.plays?.length && Math.hypot(room.at[0] - x, room.at[1] - z) < 18) for (const [what, px, pz, h, ax, az] of room.plays) this.list.push({ what, x: px, z: pz, h, ax, az, room });
    return this.list;
  }
  offer() {
    const st = this.story, { x, z } = st.s; if (this.now || st.drive?.riding || st.together.busy) return null; let best = null;
    for (const p of this.around()) {
      if (st.doors?.shut(p.room, x, z)) continue;               // behind a door that is shut
      const d = Math.min(Math.hypot(p.x - x, p.z - z), p.what === 'pool' ? Math.hypot(p.ax - x, p.az - z) : Infinity); if (d > REACH[p.what] || best && d >= best.far) continue;
      const fee = FEES[p.what]; best = { id: 'haunt', far: d, d: 0.35 + d * 0.3, p, label: LABEL[p.what] + (fee ? ` · ${rp(fee)}` : '') };
    }
    return best;
  }

  name(p) { return p.room.name || FACES[p.room.word]?.[1] || 'The place'; }
  bank(p) { const id = 'bank_' + p.room.bank, all = this.story.w.clearances; return cleared(all, id) ? all[id].mark : BANKS[p.room.bank]?.[0] || 'Cash machine'; }
  /// Taken from the wallet, or told that it is not enough.
  pays(p, what) { const fee = FEES[p.what]; if (this.eco.pay(fee, this.name(p), 'pay', what)) { this.story.bazaar.after(); return true; } this.story.toast(`${rp(fee)} is more than you have on you. There’s a cash machine in most minimarts.`, 3200); return false; }

  begin(o) {
    const st = this.story, p = o.p; st.keys.clear(); st.close(); st.speed = 0; st.moving = false;
    if (p.what === 'party') { const free = DANCES.map((d, i) => [d, i]).filter(([d]) => !d.close); st.together.dance(free[Math.floor(Math.random() * free.length)][1]); return; }
    if (p.what === 'sing') { this.songs(p); return; }
    if (p.what === 'spa' && !this.pays(p, 'Massage, one hour') || p.what === 'pool' && !this.pays(p, 'Billiards')) return;
    this.now = { ...p, from: [st.s.x, st.s.z], cam: { yaw: st.cam.yaw, pitch: st.cam.pitch }, in: 0, lay: 0, since: st.now, out: false };
    if (p.what === 'pool') this.deal();
    st.w.redraw();
  }

  // ------------------------------------------------------------------------------ a song

  songs(p) {
    const st = this.story, sing = id => () => { st.close(); if (this.pays(p, 'A song')) st.together.song.begin(id, { mic: { x: p.x, z: p.z, face: p.h } }); return KEEP; };
    st.render({ till: true, name: this.name(p), role: 'Karaoke' }, { text: 'The words are already on the screen and somebody hands you the microphone. What will you sing?', clear: true, choices: [...SONGS.map(s => ({ label: `“${s.name}”, ${s.about}`, go: sing(s.id) })), { label: 'Another time', go: () => { st.close(); return KEEP; } }] });
  }

  // ------------------------------------------------------------------------------ a game of billiards

  deal() {
    const n = this.now, st = this.story; n.balls = rack(); n.turn = 0; n.down = 0; n.phase = 'aim'; n.aim = Math.PI; n.t = 0;
    // the table's own axes in the room: p along the depth of the shop, q along its front
    const [, , ux, uz] = n.room.at; n.axis = [-uz, ux]; n.across = [ux, uz];
    const dx = st.s.x - n.ax, dz = st.s.z - n.az; n.round = Math.atan2(dx * n.across[0] + dz * n.across[1], dx * n.axis[0] + dz * n.axis[1]); n.aim = easiest(n.balls);
    const r = st.stage?.refined; if (r) r.away = { name: 'bola', x: n.ax, z: n.az };
  }
  world(p, q, y = 0) { const n = this.now, g = this.story.w.ground(n.ax, n.az); return [n.ax + n.axis[0] * p + n.across[0] * q, g + y, n.az + n.axis[1] * p + n.across[1] * q]; }
  /// The heading of a line on the table that goes towards `a`.
  bearing(a) { const n = this.now, dx = n.axis[0] * Math.cos(a) + n.across[0] * Math.sin(a), dz = n.axis[1] * Math.cos(a) + n.across[1] * Math.sin(a); return Math.atan2(dx, -dz); }
  get potted() { return this.now.balls.filter(b => b.n && b.in).length; }

  play(dt) {
    const n = this.now, st = this.story, w = n.balls[0]; n.t += dt;
    if (n.phase === 'aim' || n.phase === 'swing') {
      const k = st.keys, side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) || (Math.abs(st.w.stick.x) > 0.14 ? st.w.stick.x : 0), back = k.has('KeyS') || k.has('ArrowDown') || st.w.stick.y > 0.7;
      n.held = side ? (n.held || 0) + dt : 0; if (side) n.aim += side * dt * (0.09 + Math.min(1, n.held * 0.8) * 0.85) * n.turnway;
      n.pull = back ? (n.pull || 0) + dt : 0; if (n.pull > 0.55) { k.clear(); this.leave(); return; }
      const to = station(w, n.aim), off = Math.atan2(Math.sin(to - n.round), Math.cos(to - n.round)); n.walks = Math.abs(off) > 0.22; n.round += clamp(off, -dt * 1.25, dt * 1.25); n.ready = Math.abs(off) < 0.3;
      if (n.phase === 'swing') n.force = swing(n.t);
    } else if (n.phase === 'strike') { if (n.t > 0.11) { strike(n.balls, n.aim, n.force); n.phase = 'roll'; n.t = 0; st.sound?.play('click', 0, 0.4 + n.force); st.hand?.({ on: 'touch' }); } }
    else if (n.phase === 'roll') {
      let loud = 0; for (const e of roll(n.balls, dt)) { if (e.what === 'pot') { st.sound?.play('pot', 0, 1); st.hand?.({ on: 'good' }); if (!e.n) n.lost = true; } else loud = Math.max(loud, e.what === 'click' ? e.hard / 2.4 : e.hard / 6); }
      if (loud > 0.03) st.sound?.play('click', 0, Math.min(1, loud));
      if (!rolling(n.balls)) {
        const got = this.potted - n.down; n.down = this.potted; n.turn++; if (respot(n.balls) || n.lost) { n.lost = false; n.turn++; n.says = 'The white ball fell: one shot lost'; } else n.says = got > 1 ? `${got} at once!` : got ? 'In!' : '';
        if (n.down === 9 || n.turn >= SHOTS) { st.toast(`${n.down} of 9. ${praise(n.down)}`, 3600); this.leave(); return; }
        n.phase = 'aim'; n.t = 0; n.aim = easiest(n.balls);
      }
    }
    const [p, q] = outline(n.round), at = this.world(p, q), from = n.in < 1 ? n.from : null, f = soft(n.in); st.s.x = from ? from[0] + (at[0] - from[0]) * f : at[0]; st.s.z = from ? from[1] + (at[2] - from[1]) * f : at[2];
    st.heading = turn(st.heading, this.bearing(n.phase === 'roll' ? Math.atan2(-q, -p) : n.aim), dt * 8); this.strip();
  }
  /// The stick: { tip, butt } in the world, and how it lies.
  stick() {
    const n = this.now, w = n.balls[0], back = n.phase === 'swing' ? 0.03 + 0.2 * n.force : n.phase === 'strike' ? (0.03 + 0.2 * n.force) * (1 - n.t / 0.11) : 0.045 + 0.012 * Math.sin(n.t * 2.2), c = Math.cos(n.aim), s = Math.sin(n.aim);
    const out = Math.min(c ? (-Math.sign(c) * 1.27 - w.p) / -c : Infinity, s ? (-Math.sign(s) * 0.7 - w.q) / -s : Infinity), up = clamp(0.055 / Math.max(0.12, out - 0.12), 0.055, 0.42), off = BALL + back, y = HIGH + off * Math.tan(up);
    const tip = this.world(w.p - c * off, w.q - s * off, y), butt = this.world(w.p - c * (off + 1.38 * Math.cos(up)), w.q - s * (off + 1.38 * Math.cos(up)), y + 1.38 * Math.sin(up)); return { tip, butt, up, h: this.bearing(n.aim) };
  }

  strip() {
    const el = $('story-cue'), n = this.now; if (!el) return; const on = !!n && n.what === 'pool' && !n.out; if (el.hidden !== !on) el.hidden = !on; if (!on) return;
    const text = `Shot ${Math.min(SHOTS, n.turn + 1)} of ${SHOTS} · ${n.down} of 9 potted`, says = n.phase === 'swing' ? 'Strike at the strength you want' : n.phase === 'aim' ? n.says || 'Left and right to aim, back to leave' : n.says || '';
    if (n.told !== text + says) { n.told = text + says; el.querySelector('b').textContent = text; el.querySelector('p').textContent = says; } el.style.setProperty('--force', n.phase === 'swing' || n.phase === 'strike' ? (n.force || 0).toFixed(3) : '0'); el.classList.toggle('on', n.phase === 'swing');
  }

  // ------------------------------------------------------------------------------ what the button does, how one gets away

  verb() { const n = this.now; if (!n || n.out || n.in < 1) return null; return n.what === 'pool' ? { aim: n.ready ? 'Take the shot' : null, swing: 'Strike!' }[n.phase] || null : n.what === 'spa' && n.lay >= 1 && !n.faded ? 'Get up' : null; }
  press() {
    const n = this.now; if (!n || n.out || n.in < 1) return; if (n.what === 'spa') { if (n.lay >= 1 && !n.faded) this.leave(); return; } if (n.what !== 'pool') return;
    if (n.phase === 'aim' && n.ready) { n.phase = 'swing'; n.t = 0; n.force = 0; } else if (n.phase === 'swing') { n.phase = 'strike'; n.t = 0; }
  }
  leave() { const n = this.now; if (!n || n.out) return; n.out = true; this.strip(); if (n.what === 'pool') { const r = this.story.stage?.refined; if (r) r.away = null; n.in = 0; Object.assign(this.story.cam, n.cam, { yaw: this.story.heading }); this.now = null; } }
  reset() { const r = this.story.stage?.refined; if (r) r.away = null; if (this.now?.faded) this.story.drunk.faded(false); this.now = null; this.at = null; this.strip(); }

  step(dt) {
    const n = this.now, st = this.story; if (!n) return false;
    n.in = clamp(n.in + (n.out && !n.lay ? -dt : dt) / 0.55, 0, 1); const f = soft(n.in);
    if (n.what === 'pool') { n.turnway = 1; this.play(dt); return true; }
    if (n.out && n.in <= 0) { this.now = null; Object.assign(st.cam, n.cam, { yaw: st.heading }); return true; }
    if (n.what === 'atm') {
      st.s.x = n.from[0] + (n.x - n.from[0]) * f; st.s.z = n.from[1] + (n.z - n.from[1]) * f; st.heading = turn(st.heading, n.h, dt * 9);
      if (n.in >= 1 && !n.asked) { n.asked = true; st.sound?.play('keys'); st.render({ till: true, name: this.bank(n), role: 'Cash machine' }, st.bazaar.machine()); } else if (n.asked && !st.talking && !n.out) { n.from = [st.s.x + Math.sin(n.h) * -0.35, st.s.z + Math.cos(n.h) * 0.35]; n.out = true; }
      return true;
    }
    // laid out on the table, face down; after a while the hour goes by
    st.s.x = n.from[0] + (n.x - n.from[0]) * f; st.s.z = n.from[1] + (n.z - n.from[1]) * f; n.lay = clamp(n.lay + (n.out || n.in < 1 ? -dt : dt) / 1.5, 0, 1); st.heading = turn(st.heading, n.lay > 0 || !n.out ? this.lie : n.h, dt * 6);
    n.rest = (n.rest || 0) + (n.lay >= 1 ? dt : 0);
    if (!n.faded && n.rest > 6 && !n.out) { n.faded = st.now; st.drunk.faded(true); }
    if (n.faded && !n.done && st.now - n.faded > 700) { n.done = true; const s = st.body.s; s.tired = clamp(s.tired - 45, 0, 100); s.energy = clamp(s.energy + 40, 0, 100); s.health = clamp(s.health + 12, 0, 100); s.water = clamp(s.water - 6, 0, 100); st.body.ui(true); st.save(); }
    if (n.done && !n.out && st.now - n.faded > 1500) { st.drunk.faded(false); n.faded = 0; n.out = true; st.toast('An hour later. Your shoulders are where they should be, and there is ginger tea.', 3600); }
    return true;
  }
  /// Towards the back of the shop, where the ring for the face is.
  get lie() { const [, , ux, uz] = this.now.room.at; return Math.atan2(uz, ux); }

  // ------------------------------------------------------------------------------ what is seen of it

  body() {
    const n = this.now, st = this.story; if (!n) return null; const g = st.w.ground(n.ax, n.az), walking = n.in < 1 && !n.lay;
    if (n.what === 'pool') { if (n.in < 1 || n.walks) return { state: 'walk', pace: 0.7, phase: st.now / 1000 * 4.4, heading: st.heading }; const c = this.stick(), roll_ = n.phase === 'roll', near = Math.hypot(c.tip[0] - st.s.x, c.tip[2] - st.s.z) < 1.42; return { state: 'cue', cue: { tip: roll_ ? this.held()[0] : c.tip, butt: roll_ ? this.held()[1] : c.butt }, stands: roll_ || !near, heading: st.heading }; }
    if (walking) return { state: 'walk', pace: 0.6, phase: n.in * 3.4, heading: st.heading };
    if (n.what === 'atm') return { state: 'touch', how: 'press', at: this.keys(), up: 0.96, heading: st.heading };
    const h = this.lie, spot = { x: n.ax - Math.sin(h) * HEAD, z: n.az + Math.cos(h) * HEAD, face: h }, dx = n.x - spot.x, dz = n.z - spot.z, k = soft(n.lay), at = placed(between({ back: 0, y: null, pitch: 0 }, LAID, n.lay), spot, g);
    return { ...at, x: spot.x + dx * (1 - k), z: spot.z + dz * (1 - k), heading: st.heading, state: n.lay < 0.45 ? 'sit' : 'prone' };
  }
  /// The keys of the machine, in the world.
  keys() { const n = this.now, d = 0.4, s = 0.05; return { x: n.ax - Math.sin(n.h) * d - Math.cos(n.h) * s, y: this.story.w.ground(n.ax, n.az) + 0.925, z: n.az + Math.cos(n.h) * d - Math.sin(n.h) * s }; }
  /// The stick while the balls roll: upright beside one.
  held() { const st = this.story, h = st.heading, x = st.s.x + Math.sin(h) * 0.3 + Math.cos(h) * 0.24, z = st.s.z - Math.cos(h) * 0.3 + Math.sin(h) * 0.24, g = st.w.ground(x, z); return [[x, g + 1.4, z], [x - Math.sin(h) * 0.05, g + 0.03, z + Math.cos(h) * 0.05]]; }

  props() {
    const n = this.now; if (!n || n.what !== 'pool') return []; const out = n.balls.filter(b => !b.in).map(b => { const [x, y, z] = this.world(b.p, b.q, HIGH); b.spin = (b.spin || 0) + Math.hypot(b.vp, b.vq) / 60 / BALL; return { name: 'pool_' + b.n, x, y, z, yaw: b.vp || b.vq ? (b.yaw = this.bearing(Math.atan2(b.vq, b.vp))) : b.yaw || b.n * 1.7, pitch: -b.spin }; });
    if (n.phase === 'roll' || n.walks || n.in < 1) { const [tip] = this.held(); out.push({ name: 'pool_cue', x: tip[0], y: tip[1], z: tip[2], yaw: this.story.heading + Math.PI, pitch: -Math.PI / 2 + 0.036 }); return out; }
    const c = this.stick(); out.push({ name: 'pool_cue', x: c.tip[0], y: c.tip[1], z: c.tip[2], yaw: c.h + Math.PI, pitch: c.up });
    if (n.phase !== 'strike') { const s = sight(n.balls, n.aim), w = n.balls[0], many = Math.min(26, Math.floor(s.far / 0.045)); for (let i = 1; i <= many; i++) { const f = i * s.far / (many + 1), [x, y, z] = this.world(w.p + Math.cos(n.aim) * f, w.q + Math.sin(n.aim) * f, 0.803); out.push({ name: 'pool_dot', x, y, z }); } if (s.ball) for (let i = 1; i < 6; i++) { const [x, y, z] = this.world(s.ball.p + Math.cos(s.on) * (0.03 + i * 0.035), s.ball.q + Math.sin(s.on) * (0.03 + i * 0.035), 0.803); out.push({ name: 'pool_dot', x, y, z }); } }
    return out;
  }

  /// Close to what the hands do. Kept inside the room.
  camera() {
    const n = this.now, st = this.story; if (!n) return this.stage(); let eye, target; const g = st.w.ground(n.ax, n.az), h = st.heading;
    if (n.what === 'atm') { const h = n.h, f = soft(n.in); if (!n.asked && n.in < 0.3) return null; eye = [n.x - Math.sin(h) * 0.5 + Math.cos(h) * 0.56, g + 1.8, n.z + Math.cos(h) * 0.5 + Math.sin(h) * 0.56]; target = [n.ax - Math.sin(h) * 0.34 - Math.cos(h) * 0.1, g + 0.98 * f + 1.2 * (1 - f), n.az + Math.cos(h) * 0.34 - Math.sin(h) * 0.1]; }
    else if (n.what === 'pool') { const w = n.balls[0], rolls = n.phase === 'roll', a = n.aim, c = Math.cos(a), s = Math.sin(a); if (rolls && n.view) { eye = n.view.eye; target = this.world(0.0, 0, 0.8); } else { eye = this.world(w.p - c * 1.3 + s * 0.52, w.q - s * 1.3 - c * 0.52, 1.86); target = this.world(w.p + c * 0.62, w.q + s * 0.62, 0.72); } }
    else { const h = this.lie; eye = [n.ax - Math.sin(h) * 2.1 + Math.cos(h) * 0.9, g + 1.75, n.az + Math.cos(h) * 2.1 + Math.sin(h) * 0.9]; target = [n.ax, g + 0.8, n.az]; if (n.in < 1 && !n.lay) return null; }
    const [cx, cz, ux, uz, hl, hw, high] = n.room.at, dx = eye[0] - cx, dz = eye[2] - cz, u = clamp(dx * ux + dz * uz, -hl + 0.12, hl - 0.12), v = clamp(dz * ux - dx * uz, -hw + 0.25, hw + 1.2); eye = [cx + ux * u - uz * v, Math.min(eye[1], g + high - 0.3), cz + uz * u + ux * v];
    const was = n.view || { eye: st.pose?.eye || eye, target: st.pose?.target || target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 6), mix = (a, b) => a.map((x, i) => x + (b[i] - x) * k); n.view = { eye: mix(was.eye, eye), target: mix(was.target, target) };
    return { ...n.view, near: 0.1 };
  }

  /// A song in a karaoke room: from beside the screen's corner, whoever sings and the words before them.
  stage() {
    const song = this.story.together?.song.now, mic = song?.mic, room = mic && this.inside(mic.x, mic.z, 0); if (!room) { this.seen = null; return null; }
    const [cx, cz, ux, uz, hl, hw, high] = room.at, st = this.story, g = st.w.ground(cx, cz), h = mic.face, over = (a, b) => { const x = mic.x - Math.sin(h) * a + Math.cos(h) * b, z = mic.z + Math.cos(h) * a + Math.sin(h) * b, dx = x - cx, dz = z - cz, u = clamp(dx * ux + dz * uz, 0.3 - hl, hl - 0.3), v = clamp(dz * ux - dx * uz, 0.3 - hw, hw - 0.4); return [cx + ux * u - uz * v, 0, cz + uz * u + ux * v]; };
    const drift = Math.sin(st.now / 5200), eye = over(2.1 - 0.25 * Math.abs(drift), 1.25 + 0.35 * drift), target = [mic.x + Math.sin(h) * 0.7, g + 1.32, mic.z - Math.cos(h) * 0.7]; eye[1] = g + Math.min(1.72, high - 0.35);
    const was = this.seen || { eye: st.pose?.eye || eye, target: st.pose?.target || target }, k = 1 - Math.exp(-(st.dt || 1 / 60) * 4), mix = (a, b) => a.map((x, i) => x + (b[i] - x) * k); this.seen = { eye: mix(was.eye, eye), target: mix(was.target, target) }; return { ...this.seen, near: 0.1 };
  }

  // ------------------------------------------------------------------------------ behind a front that is mostly wall

  /// The room (x, z) is in, `edge` metres and more from its open side. Null outside.
  inside(x, z, edge = 0.9) {
    if (!this.kept || Math.hypot(x - this.kept.x, z - this.kept.z) > 4) this.kept = { x, z, rooms: (this.story.w.rooms || []).filter(r => SHUT.has(r.kind) && !r.club && Math.hypot(r.at[0] - x, r.at[1] - z) < 24) };
    return this.kept.rooms.find(({ at: [cx, cz, ux, uz, hl, hw] }) => { const dx = x - cx, dz = z - cz; return Math.abs(dx * ux + dz * uz) < hl && Math.abs(dz * ux - dx * uz) < hw && dz * ux - dx * uz < hw - edge; }) || null;
  }
  /// How far the camera may go back along (dx, dz) before a wall of that room.
  static room({ at: [cx, cz, ux, uz, hl, hw] }, x, z, dx, dz) {
    const u = (x - cx) * ux + (z - cz) * uz, v = (z - cz) * ux - (x - cx) * uz, du = dx * ux + dz * uz, dv = dz * ux - dx * uz, to = (p, d, low, high) => (d > 1e-5 ? (high - p) / d : d < -1e-5 ? (low - p) / d : Infinity);
    return Math.max(0, Math.min(to(u, du, 0.28 - hl, hl - 0.28), to(v, dv, 0.28 - hw, hw - 0.3)));
  }

  // ------------------------------------------------------------------------------ whoever gives the massage

  /// Beside the table, both hands on the back, up and down along it, a little weight in each stroke.
  actors() {
    const n = this.now, st = this.story; if (!n || n.what !== 'spa' || n.lay < 0.35) return []; const t = st.now / 1000, h = this.lie, f = soft(clamp((n.lay - 0.35) / 0.65, 0, 1)), along = (a, b) => ({ x: n.ax + Math.sin(h) * a + Math.cos(h) * b, z: n.az - Math.cos(h) * a + Math.sin(h) * b });
    const side = Math.sign((n.x - n.ax) * Math.cos(h) + (n.z - n.az) * Math.sin(h)) || 1, at = along(0.12, -side * (0.66 + 0.5 * (1 - f))), up = 0.12 + 0.2 * Math.sin(t * 0.55), spot = along(up, 0), facing = Math.atan2(spot.x - at.x, -(spot.z - at.z)), press = 0.012 * (1 + Math.sin(t * 2.1));
    this.hands ||= { id: 'pijat' + Math.floor(Math.abs(n.ax) * 10), stranger: false, tone: { body: 'woman', skin: 'medium', hair: 'low', hairColor: '#17100d', topKind: 'shirt', top: '#6f8f86', bottomKind: 'sarong', bottom: '#4a3428', accent: '#e8d9b0', trade: '', town: st.town.id } };
    return [{ npc: this.hands, ...at, heading: facing, state: n.out ? 'idle' : 'touch', clip: 'idle', how: 'stroke', both: true, wide: 0.17, at: { x: spot.x, y: st.w.ground(n.ax, n.az) + 1.0 - press, z: spot.z }, along: [Math.sin(h), -Math.cos(h)], up: 1.0, phase: Math.max(0, t - n.since / 1000 - 1.4), t, gaze: { ...spot, eye: 0.9 }, smile: 0.4 }];
  }
}
/// Rooms with a wall towards the street and a door in it: the camera comes in with one.
const SHUT = new Set(['karaoke', 'club', 'spa']);
