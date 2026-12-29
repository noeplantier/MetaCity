// Island Story: everybody has a body. Whoever walks, stands or trots about, the visitor, the neighbours, the strangers, the
// dogs, is an upright capsule: two of them may brush, never pass through one another. They give way softly: each is pushed
// out by a share that goes with how easily they move, slides round the other on the same side, and comes back to where they
// were going once there is room. Those who sit, lie, hold on to something or are in the middle of a gesture for two stay put.
//
// A vehicle that comes at somebody makes them step aside; when it is too fast for that, it hits them, and they stumble or
// go down the way they were pushed (impact.js, falls.js), then get up again.

import { MASS, SLIDE, closing, eases, fallsClear, lasts, sweep, thrown, weigh } from './impact.js';
import { fallen, stumble } from './falls.js';

export const GIRTH = { person: 0.27, dog: 0.22, monkey: 0.17, cat: 0.14, chicken: 0.12 };      // metres: the radius of a capsule
export const CORE = 0.44;                                // nearer than that to the middle of somebody nobody gets
const HEAVY = { person: 1, dog: 3, monkey: 4, cat: 8, chicken: 10 };                          // how easily each is moved
const YOU = 0.45, REACH = 40, CELL = 1.3, TALL = 1.25;   // the visitor gives less way; metres round them that this is worked out; and how far apart two must be in height to pass
const EASE = 1.4, SIDLE = 0.45, MOST = 2.4;              // metres a second one comes back; how much one slides round; metres one may be off one's way
const NOTICE = 1.3, HEAR = 0.35, REACT = 450, LEAP = 2.9, ROOM = 0.34;      // seconds before a vehicle is there that one sees it, or hears it with one's back to it; ms before one moves; metres a second aside; metres it is given
const LYING = { lie: 1e9, sit: 1, rise: 1 };                // until somebody has seen to them (rescue.js)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/// Pushes apart those of `list` who stand in one another: { x, z, r, w: how easily moved, 0 not at all, y, go: is walking }.
/// Adds to `px`, `pz` what each is to move by for this moment of `dt` seconds; `touched` says who has company.
export function part(list, dt) {
  const cells = new Map(), firm = 1 - Math.exp(-dt * 16);
  for (const b of list) { b.px = b.pz = 0; b.touched = false; const k = Math.floor(b.x / CELL) * 65536 + Math.floor(b.z / CELL), l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); }
  for (const a of list) {
    const i = Math.floor(a.x / CELL), j = Math.floor(a.z / CELL);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const b of cells.get((i + u) * 65536 + j + v) || []) {
      if (b.n <= a.n || Math.abs((a.y || 0) - (b.y || 0)) > TALL || a.with === b || b.with === a) continue;
      let dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); const room = a.r + b.r;
      if (d < room + 0.06) a.touched = b.touched = true;
      if (d >= room || !(a.w + b.w)) continue;
      if (d < 1e-4) { dx = Math.sin(a.n * 2.4); dz = Math.cos(a.n * 2.4); d = 1; } else { dx /= d; dz /= d; }
      const deep = room - (d === 1 && room < 1 ? 0 : d), by = deep * (firm + (1 - firm) * (deep / room) ** 2);       // the deeper, the more at once
      const s = a.go || b.go ? SIDLE : 0, nx = dx - dz * s, nz = dz + dx * s, share = by / (a.w + b.w);
      a.px += nx * share * a.w; a.pz += nz * share * a.w; b.px -= nx * share * b.w; b.pz -= nz * share * b.w;
    }
  }
}

const HURT = {
  1: ['Hey! Watch where you’re going!', 'Whoa! Easy with that thing!', 'Hati-hati! This is a street, not a racetrack.'],
  2: ['Aduh! My knee… You could at least look!', 'Ow! Did you even see me?', 'Aduh… Help me up, will you?'],
  3: ['Aduh… Give me a minute. I can’t get up yet.', 'Everything is spinning… Don’t move me.', 'Oh… That hurt. That really hurt.'],
};

export class Bodies {
  constructor(story) { this.story = story; this.of = new Map(); this.list = []; this.said = null; this.count = 0; this.hits = 0; }

  reset() { this.of.clear(); this.list = []; this.said = null; }

  /// How far `id` is drawn from where they were going: [x, z].
  shift(id) { const o = this.of.get(id); return o ? [o.ox, o.oz] : [0, 0]; }

  /// Whether somebody stands at (x, z) so close that the visitor cannot go there; whoever is already that close may walk away.
  blocks(x, z, fromX, fromZ, y = null) {
    for (const b of this.list) {
      if (b.you || b.a && b.w) continue;                 // an animal that can, gets out of the way by itself
      const room = b.r + CORE - GIRTH.person, d = Math.hypot(b.x - x, b.z - z);
      if (d < room && d < Math.hypot(b.x - fromX, b.z - fromZ) && (y === null || Math.abs((b.y || 0) - y) < TALL)) return true;
    }
    return false;
  }

  /// Every frame, before anybody is drawn: `actors` as the crew wants them (the visitor first), `animals` of animals.js.
  step(dt, actors, animals = []) {
    const st = this.story, { x, z } = st.s, now = st.now, list = [], busy = st.kept, mate = busy && /^e\d+$/.test(busy) ? 'extra' + busy.slice(1) : busy, riding = !!st.drive?.riding || !!st.city?.aboard; let n = 0, you = null;
    for (const a of actors) {
      const mine = a === actors[0]; if (a.hidden || !mine && (Math.abs(a.x - x) > REACH || Math.abs(a.z - z) > REACH)) continue;
      if (mine && riding || a.state === 'ride' || a.state === 'sail' || a.state === 'paddle' || a.state === 'pedal' || a.state === 'drive') continue;
      const id = mine ? '#you' : a.npc?.id; if (!id) continue;
      let o = this.of.get(id); if (!o) this.of.set(id, o = { ox: 0, oz: 0, bx: a.x, bz: a.z, seen: now, down: null });
      if (Math.hypot(a.x - o.bx, a.z - o.bz) > 3 || now - o.seen > 1500) { o.ox = o.oz = 0; o.down = null; o.leap = null; }
      const gone = Math.hypot(a.x - o.bx, a.z - o.bz), held = !!(a.seat || a.sits || a.on || a.gear || a.at || a.tilt?.y || a.state === 'swim' || a.state === 'climb') || !!busy && (mine || id === mate);
      if (o.down) { o.ox += o.bx - a.x; o.oz += o.bz - a.z; }                    // on the ground one stays where one fell
      o.bx = a.x; o.bz = a.z; o.seen = now;
      const b = { n: n++, id, o, actor: a, you: mine, x: a.x + o.ox, z: a.z + o.oz, y: a.y || 0, r: GIRTH.person * (a.npc?.tone?.tall || 1), w: held || o.down || o.leap && mine ? 0 : mine ? YOU : HEAVY.person, go: gone > 0.004 && gone < 1, held };
      if (mine) you = b; list.push(b);
    }
    for (const a of animals) {
      const r = GIRTH[a.kind]; if (!r || a.up > 0.6 || Math.abs(a.x - x) > REACH || Math.abs(a.z - z) > REACH) continue;
      list.push({ n: n++, id: a, a, x: a.x, z: a.z, y: a.up || 0, r, w: a.held > 0 || a.act === 'sleep' || a.act === 'lie' ? 0 : HEAVY[a.kind], go: a.fled > 0 || !!a.goal && !(a.wait > 0) });
    }
    if (you && busy) you.with = list.find(b => b.id === mate) || null;
    part(list, dt);
    for (const b of list) {
      let { px, pz } = b;
      if (b.a) { if (px || pz) { const l = Math.hypot(px, pz), k = Math.min(1, 3 * dt / l); this.nudge(b, px * k, pz * k); } continue; }
      const { o } = b, l = Math.hypot(px, pz); if (l > 3.2 * dt) { px *= 3.2 * dt / l; pz *= 3.2 * dt / l; }
      if (b.you) {
        if (l > 1e-5 && !st.accident?.held) { const { x: ax, z: az } = st.s; st.slide(px, pz); b.actor.x += st.s.x - ax; b.actor.z += st.s.z - az; b.x = b.actor.x; b.z = b.actor.z; o.bx = b.x; o.bz = b.z; }
        continue;
      }
      if (o.down) { this.lie(b, dt); continue; }
      if (o.leap) { if (now > o.leap.until) o.leap = null; else { px += o.leap.x * LEAP * dt; pz += o.leap.z * LEAP * dt; } }
      else if (!b.touched && (o.ox || o.oz)) { const far = Math.hypot(o.ox, o.oz), k = Math.min(far, Math.min(EASE, 0.25 + far * 2.2) * dt) / far; px -= o.ox * k; pz -= o.oz * k; }
      if (px || pz) this.shove(b, px, pz);
      b.actor.x = b.x; b.actor.z = b.z;
      if (o.leap && !b.held) Object.assign(b.actor, { state: 'startle', clip: 'idle', phase: (now - o.leap.since) / 1000, hold: b.actor.load ? b.actor.hold : null });
    }
    this.list = list;
    if (this.of.size > 260) for (const [id, o] of this.of) if (now - o.seen > 4000) this.of.delete(id);
  }

  /// Moves somebody off their way, if there is room for them there.
  shove(b, dx, dz) {
    const { o } = b, st = this.story, bx = b.x - o.ox, bz = b.z - o.oz; let ox = o.ox + dx, oz = o.oz + dz;
    const far = Math.hypot(ox, oz); if (far > MOST && !o.down) { ox *= MOST / far; oz *= MOST / far; }
    const back = Math.hypot(ox, oz) < Math.hypot(o.ox, o.oz) - 1e-6;
    if (!back && !st.open(bx + ox, bz + oz) && st.open(b.x, b.z)) { if (st.open(bx + ox, b.z)) oz = o.oz; else if (st.open(b.x, bz + oz)) ox = o.ox; else return; }
    o.ox = ox; o.oz = oz; b.x = bx + ox; b.z = bz + oz;
  }
  nudge(b, dx, dz) { const { a } = b, { fauna } = this.story; if (fauna.can(a, a.x + dx, a.z + dz)) { a.x += dx; a.z += dz; b.x = a.x; b.z = a.z; } }

  // ------------------------------------------------------------------------------ and what comes on wheels

  /// What one drives has moved: from (x0, z0), as `box` says, in `dt` seconds. Those before it step aside; those it reaches are hit.
  meet(box, x0, z0, dt) {
    const st = this.story, v = Math.hypot(box.x - x0, box.z - z0) / Math.max(dt, 1e-3) * Math.sign(box.v || 1), speed = Math.abs(v), hx = box.hx * Math.sign(v || 1), hz = box.hz * Math.sign(v || 1), now = st.now; let worst = null;
    if (speed < 0.3) return null;
    for (const b of this.list) {
      if (b.you) continue; const dx = b.x - box.x, dz = b.z - box.z, ahead = dx * hx + dz * hz - box.l; if (ahead > 4 + speed * NOTICE || ahead < -2 * box.l - 1) continue;
      const across = -dx * hz + dz * hx, clear = box.w + b.r + ROOM;
      const h = b.actor?.heading || 0, sees = b.a || Math.sin(h) * hx - Math.cos(h) * hz < 0.2;       // it comes towards their face
      if (Math.abs(across) < clear && ahead > 0 && ahead < 1.6 + speed * (sees ? NOTICE : HEAR)) this.warn(b, -hz * (across < 0 ? -1 : 1), hx * (across < 0 ? -1 : 1), (clear - Math.abs(across)) / LEAP);
      const hit = Math.abs(across) < box.w + b.r + 0.1 && sweep({ ...box, x: x0, z: z0, v }, b.x, b.z, b.r, 0, 0, dt); if (!hit) continue;
      const got = this.struck(b, box, hit, v); if (got && (!worst || got.level > worst.level)) worst = got;
    }
    return worst;
  }

  /// Something comes at them: a leap to the side, (nx, nz), for as long as that takes.
  warn(b, nx, nz, long) {
    if (b.a) { if (b.w) { b.a.fled = Math.max(b.a.fled || 0, 0.6); b.a.goal = null; b.a.heading = Math.atan2(nx, -nz); } return; }
    const { o } = b, { now } = this.story; if (!(now - o.wary < 700)) o.saw = now; o.wary = now;
    if (o.down || b.held || now - o.saw < REACT || o.leap && now < o.leap.until - 60) return;
    const st = this.story, free = k => st.open(b.x + nx * k, b.z + nz * k); let side = free(0.5) ? 1 : free(-0.5) ? -1 : 0; if (!side) return;
    o.leap = { x: nx * side, z: nz * side, since: o.leap && now - o.leap.until < 300 ? o.leap.since : now, until: now + clamp(long * 1000, 140, 900) };
  }

  /// It reaches them: pushed out of it, and down when it was fast.
  struck(b, box, hit, v) {
    const st = this.story, vx = box.hx * v, vz = box.hz * v, speed = closing(vx, vz, 0, 0, hit.nx, hit.nz); if (b.o?.down) return speed > 0 ? { level: 0, down: true, part: hit.t } : { level: 0, speed };          // one may back away from them
    if (b.a) { this.nudge(b, hit.nx * (hit.deep + 0.05), hit.nz * (hit.deep + 0.05)); b.a.fled = 1.4; b.a.goal = null; return null; }          // an animal is quicker than any wheel
    this.shove(b, hit.nx * (hit.deep + 0.04), hit.nz * (hit.deep + 0.04));
    const blow = weigh('foot', speed, MASS.foot, box.m || MASS.scooter), kind = b.actor.npc?.real || b.held; if (!blow.level) return { level: 0, speed };
    const level = kind ? 1 : blow.level, px = vx + hit.nx * speed * 0.6, pz = vz + hit.nz * speed * 0.6, l = Math.hypot(px, pz) || 1, far = thrown({ ...blow, level });
    const way = fallsClear(b.actor.heading || 0, px / l, pz / l, (x, z) => st.open(b.x + x, b.z + z));
    b.o.down = { since: st.now, level, long: level > 1 ? lasts(level) : 720, way: way.way, side: way.side, sx: px / l * far * 2.6, sz: pz / l * far * 2.6, left: SLIDE }; b.o.leap = null; b.w = 0; this.hits++;
    const p = st.stage?.company?.met?.get(b.id); if (p) p.stops = st.now + b.o.down.long; if (b.actor.npc?.life) b.actor.npc.life.hold = b.o.down.long / 1000;
    const words = HURT[level]; this.said = { b, text: words[this.count++ % words.length], from: st.now + (level > 1 ? 900 : 60), until: st.now + (level > 1 ? 5200 : 2600) };
    st.sound?.play?.('thud', 0, level > 1 ? 1 : 0.5); if (level > 1) st.lives?.stir?.('crash', b.x, b.z); if (level > 2) st.rescue?.hit?.(b);
    st.uproar?.raise({ x: b.x, z: b.z, level: level + 1, why: 'hit', who: b.id });
    return { level, speed, nx: -hit.nx, nz: -hit.nz, down: level > 1, who: b, part: hit.t };
  }

  /// Somebody on the ground, or caught off balance: they slide to a stop, lie there, get up.
  lie(b, dt) {
    const { o } = b, d = o.down, t = this.story.now - d.since;
    if (d.left > 0) { const k = eases(d.left, dt); d.left -= dt; this.shove(b, d.sx * k, d.sz * k); }
    b.actor.x = b.x; b.actor.z = b.z;
    if (t >= d.long && !d.held) { o.down = null; return; }
    const { p, pitch, roll } = d.level > 1 ? fallen(d, t, d.held ? LYING : undefined) : stumble(d, t / d.long);
    Object.assign(b.actor, { state: 'fall', clip: 'idle', fall: p, tilt: { pitch, roll, y: 1e-4 }, hold: null, gaze: null, at: null, load: null });
  }

  /// Whether somebody lies on the ground at (x, z), where no wheel may go.
  lying(x, z, room = 0.5) { return this.list.some(b => b.o?.down?.level > 1 && Math.hypot(b.x - x, b.z - z) < room); }

  voice() { const v = this.said, { now } = this.story; return v && now >= v.from && now < v.until ? { text: v.text, x: v.b.x, z: v.b.z } : null; }
}
