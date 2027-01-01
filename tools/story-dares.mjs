// The daring errands of the Island Story, in headless Chrome, on the real ground of each town: every race run from flag to flag by
// somebody who steers as one does (the game's own walking, riding and swimming, faster than the clock), every hen caught, every rock
// jumped from, every watch walked past by a way that exists; then one of each with real keys and in real time.
//   node tools/story-dares.mjs web/island [--town Canggu] [--shots DIR]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const TOWNS = ['Canggu', 'Kuta', 'Sanur', 'Seminyak', 'Uluwatu', 'Biaung', 'Pelabuhan'];

/// Runs in the page. `dare(id)`: does the daring step of an errand, and says how it went.
function bot() {
  const st = __story, d = st.dares, wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = () => { st.close(); st.drunk.down = null; st.accident.reset(); st.city.moments.wait = 1e9; st.city.moments.reset(); st.thieves.reset(); st.states.reset(); st.drunk.reset(); st.drunk.s.hurt = 0; st.body.pause = st.body.night = null; Object.assign(st.s.body, { health: 100, food: 90, water: 90, breath: 100 }); };
  const stand = (x, z, h = 0) => { if (st.drive.riding) { st.drive.riding.m.v = 0; st.drive.riding = st.drive.moment = null; } Object.assign(st.s, { x, z }); st.roam.rest(); st.heading = st.cam.yaw = h; st.speed = 0; st.w.redraw(); };
  const own = { intent: st.intent, controls: st.drive.controls, step: st.step }; let now = st.now;
  const run = (seconds, until) => { for (let t = 0; t < seconds; t += 1 / 30) { now = Math.max(now, st.now) + 1000 / 30; own.step.call(st, 1 / 30, now); if (until()) return t; } return null; };
  window.__dare = id => {
    const q = st.quests.find(x => x.id === id), i = q.steps.findIndex(s => ['race', 'chase', 'leap', 'sneak'].includes(s.type)), s = q.steps[i], out = { id, type: s.type, by: s.by }; calm(); Object.assign(st.s, { quest: id, step: i, done: st.s.done.filter(x => x !== id) }); d.reset(); st.ui();
    const over = () => st.s.quest !== id || st.s.step !== i, said = []; const toast = st.toast; st.toast = function (t, ...r) { said.push(t); return toast.call(this, t, ...r); };
    st.step = () => 'alive';                                          // the clock of the page waits while this one runs
    try {
      if (s.type === 'race') {
        const [[x, z], [x1, z1]] = s.course, h = Math.atan2(x1 - x, -(z1 - z)); stand(x, z, h); let v = null;
        if (s.by === 'ride') { v = [...st.drive.fleet.values()].find(o => o.m.type === 'scooter') || (o => { st.drive.fleet.set('dare', o); return o; })({ ...[...st.drive.fleet.values()][0] }); if (v.m?.type !== 'scooter') return { ...out, why: 'no scooter here' }; st.drive.take(v); st.drive.moment = null; st.drive.riding = v; Object.assign(v.m, { x, z, h, v: 0, u: 0, stun: 0, roll: 0, down: false }); }
        out.ground = s.course.filter(([a, b]) => s.by === 'swim' ? st.roam.depth(a, b) < 1.25 && a !== x : !st.open(a, b)).length; let stuck = 0, far = 0, worst = 0;
        const goal = () => { const r = d.run; return r?.phase === 'on' ? s.course[r.gate] : null; };
        st.intent = () => { const g = goal(); if (!g || v) return { dx: 0, dz: 0, mag: 0, run: false }; let a = Math.atan2(g[0] - st.s.x, -(g[1] - st.s.z)); if (stuck > 0.5) a += 1.1 * (Math.floor(stuck) % 2 ? 1 : -1); return { dx: Math.sin(a), dz: -Math.cos(a), mag: 1, run: true }; };
        // it drives as anybody would: along the street to the next flag, slower before a corner, and back on after a fall
        let way = null, gate = -1, k = 0; st.drive.controls = () => {
          const g = goal(), m = v.m, r = d.run; if (!g || !v) return { go: 0, turn: 0 }; if (r.gate !== gate) { gate = r.gate; k = 0; way = (st.city.net.route({ x: m.x, z: m.z }, { x: g[0], z: g[1] }, 'moto')?.points || []).map(p => [p[0], p[1]]); const n = s.course[gate + 1]; way.push(...(n ? st.city.net.route({ x: g[0], z: g[1] }, { x: n[0], z: n[1] }, 'moto')?.points || [n] : [g]).map(p => [p[0], p[1]])); }
          const spot = far => { let i = k, left = far, a = [m.x, m.z]; for (; i < way.length; i++) { const l = Math.hypot(way[i][0] - a[0], way[i][1] - a[1]); if (l >= left) return [a[0] + (way[i][0] - a[0]) * left / l, a[1] + (way[i][1] - a[1]) * left / l]; left -= l; a = way[i]; } return a; }; while (k < way.length - 1 && Math.hypot(way[k][0] - m.x, way[k][1] - m.z) < 2.5 + Math.abs(m.v) * 0.25) k++;
          const aim = spot(3 + Math.abs(m.v) * 0.45), a = wrap(Math.atan2(aim[0] - m.x, -(aim[1] - m.z)) - m.h), p = spot(6), q = spot(12), e = spot(20), bend = Math.abs(wrap(Math.atan2(e[0] - q[0], e[1] - q[1]) - Math.atan2(p[0] - m.x, p[1] - m.z))), top = Math.abs(a) > 0.6 ? 3 : bend > 0.45 ? 5 : 11;
          if (stuck > 1.5) return { go: -1, turn: stuck % 3 > 1.5 ? 1 : -1 }; return { go: m.v < top ? 1 : m.v > top + 1 ? -1 : 0, turn: clamp(a * 2.4, -1, 1) };
        };
        const again = () => { if (v && !st.drive.riding && !st.drunk.down && !st.accident.held && d.run?.phase === 'on') { st.drive.moment = null; st.drive.riding = v; Object.assign(v.m, { v: 0, u: 0, stun: 0, roll: 0, down: false }); falls++; } }; let falls = 0;
        let at = [x, z], since = 0; const t = run(s.time * 1.3 + 5, () => { const r = d.run; again(); if (r?.phase === 'on') { since += 1 / 30; if (since > 0.5) { const gone = Math.hypot(st.s.x - at[0], st.s.z - at[1]); stuck = gone < 0.35 ? stuck + since : Math.max(0, stuck - since); worst = Math.max(worst, stuck); at = [st.s.x, st.s.z]; since = 0; } far = r.gate; } return over() || r?.phase === 'lost' || said.some(w => /Too soon|False start/.test(w)); });
        return { ...out, won: over(), t: t === null ? null : Math.round((t - 3) * 10) / 10, far, flags: s.course.length - 1, gold: s.gold, time: s.time, worst: Math.round(worst * 10) / 10, kept: st.s.dares?.[id], said: said.slice(-2), at: [Math.round(st.s.x), Math.round(st.s.z)], falls };
      }
      if (s.type === 'chase') {
        stand(s.at.x - 4, s.at.z); let most = 0, sum = 0; st.intent = () => { const a = d.hen; if (!a) return { dx: 0, dz: 0, mag: 0, run: false }; const h = Math.atan2(a.x - st.s.x, -(a.z - st.s.z)); return { dx: Math.sin(h), dz: -Math.cos(h), mag: 1, run: true }; };
        const t = run(120, () => { const a = d.hen; if (a) { most = Math.max(most, Math.hypot(a.x - s.at.x, a.z - s.at.z)); sum = Math.max(sum, a.slips); } const o = d.offer(); if (o?.id === 'dare:grab') d.begin(o); st.acting = null; return over(); });
        return { ...out, won: over(), t: t && Math.round(t), most: Math.round(most), slips: sum, r: s.at.r };
      }
      if (s.type === 'leap') {
        stand(s.from.x, s.from.z, Math.atan2(s.to.x - s.from.x, -(s.to.z - s.from.z))); out.open = st.roam.passes(s.from.x, s.from.z, null, st.w.ground(s.from.x, s.from.z)); out.deep = Math.round(st.roam.depth(s.to.x, s.to.z) * 10) / 10; out.drop = Math.round((st.w.ground(s.from.x, s.from.z) - st.w.ground(s.to.x, s.to.z)) * 10) / 10; st.intent = () => ({ dx: 0, dz: 0, mag: 0, run: false }); run(0.3, () => false);
        const o = d.offer(); if (!o) return { ...out, why: 'no button' }; d.begin(o); let bad = 0; const t = run(8, () => { const c = d.camera(); if (c && (st.w.solid(c.eye[0], c.eye[2]) || c.eye[1] < st.w.ground(c.eye[0], c.eye[2]) + 0.3)) bad++; return over(); }); run(1, () => false);
        // and back to dry ground from there, swimming and walking
        let least = 1e9, went = 0, dry = false; for (let k = 0; k < 24 && !dry; k++) { const a = k * Math.PI / 12; for (let r = 2; r < 140; r += 2) { const X = s.to.x + Math.sin(a) * r, Z = s.to.z - Math.cos(a) * r; if (st.roam.depth(X, Z) < 1.2 && !st.w.solid(X, Z)) { if (st.w.ground(X, Z) - st.w.ground(s.to.x, s.to.z) < 1.2 && r < least) { least = r; went = a; } break; } } }
        return { ...out, won: over(), t: t && Math.round(t * 10) / 10, swims: st.roam.swims, hurt: 100 - st.s.body.health, bad, shore: least < 1e9 ? least : null };
      }
      // a way past the eyes, found over time as well as ground: a step or a pause every 0.8 s
      const C = 1.28, T = 0.8, t0 = now / 1000, gaze = d.sees; stand(s.from.x, s.from.z, Math.atan2(s.target.x - s.from.x, -(s.target.z - s.from.z))); run(0.3, () => false); const t1 = now / 1000, free = new Map(), key = (i, j) => i * 1000 + j;
      const ok = (i, j) => { const k = key(i, j); if (!free.has(k)) free.set(k, st.open(s.from.x + i * C, s.from.z + j * C)); return free.get(k); }, safe = (i, j, n) => { const x = s.from.x + i * C, z = s.from.z + j * C; for (const e of [0, 0.4, 0.8]) for (const w of s.watch) if (gaze.call(d, w, t1 + n * T + e, x, z) > 0) return false; return true; };
      let layer = [[0, 0, null]], end = null; for (let n = 1; n < 150 && layer.length && !end; n++) { const next = new Map(); for (const c of layer) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = c[0] + a, j = c[1] + b, k = key(i, j); if (Math.abs(i) > 60 || Math.abs(j) > 60 || next.has(k) || !ok(i, j) || !safe(i, j, n)) continue; const e = [i, j, c, n]; next.set(k, e); if (Math.hypot(s.from.x + i * C - s.target.x, s.from.z + j * C - s.target.z) < s.target.r - 0.4) { end = e; break; } } layer = [...next.values()]; }
      if (!end) return { ...out, why: 'no way past them', open: [st.open(s.from.x, s.from.z), st.open(s.target.x, s.target.z)] }; const way = []; for (let e = end; e; e = e[2]) way.unshift([s.from.x + e[0] * C, s.from.z + e[1] * C]);
      st.intent = () => { const n = (now / 1000 - t1) / T, g = way[Math.min(way.length - 1, Math.floor(n) + 1)], k = Math.hypot(g[0] - st.s.x, g[1] - st.s.z); if (k < 0.15) return { dx: 0, dz: 0, mag: 0, run: false }; return { dx: (g[0] - st.s.x) / k, dz: (g[1] - st.s.z) / k, mag: 1, run: false }; };
      let most = 0; const t = run(way.length * T + 20, () => { most = Math.max(most, d.run?.seen || 0); return over() || d.run?.phase === 'lost'; }), won = over();
      // straight for it, without a thought: one is seen
      Object.assign(st.s, { quest: id, step: i, done: st.s.done.filter(x => x !== id) }); d.reset(); stand(s.from.x, s.from.z); d.again = () => {}; let caught = 0; for (let k = 0; k < 4; k++) { Object.assign(st.s, { quest: id, step: i }); d.reset(); stand(s.from.x, s.from.z); st.intent = () => { const k2 = Math.hypot(s.target.x - st.s.x, s.target.z - st.s.z) || 1; return { dx: (s.target.x - st.s.x) / k2, dz: (s.target.z - st.s.z) / k2, mag: 1, run: true }; }; run(25, () => over() || d.run?.phase === 'lost'); if (d.run?.phase === 'lost') caught++; run(0.9 * k, () => true); now += 1700; }
      delete d.again; void t0; return { ...out, won, t: t && Math.round(t), most: Math.round(most * 100) / 100, steps: way.length, caught };
    } finally { st.toast = toast; st.intent = own.intent; st.drive.controls = own.controls; st.step = own.step; delete st.intent; delete st.step; delete st.toast; delete st.drive.controls; if (st.drive.riding) { st.drive.riding.m.v = 0; st.drive.riding = null; } st.close(); }
  };
  return st.quests.filter(q => q.steps.some(s => ['race', 'chase', 'leap', 'sneak'].includes(s.type))).map(q => q.id);
}

export async function dares(root, check, { only = null, shots = null } = {}) {
  const t = await session({ root, mobile: false, width: 1000, height: 700, scale: 1 });
  try {
    for (const town of TOWNS.filter(n => !only || only === n)) {
      await t.goto(t.base + `?town=${town}&skip=1&q=0.6`); if (!await t.until('!!window.__story?.stage?.ready && __story.settled && !__story.away && !!__story.city?.net && !!__story.fauna', 90000)) { check(`${town}: it opens`, false); continue; } await t.sleep(300);
      const ids = JSON.parse(await t.run(`JSON.stringify((${bot})())`));
      for (const id of ids) {
        let r, go = 0; do r = JSON.parse(await t.run(`JSON.stringify(__dare('${id}'))`) || '{"why":"it threw"}'); while ((r.by === 'ride' || r.type === 'sneak') && !r.won && ++go < 3); const told = JSON.stringify(r);      // the traffic and the passers-by are never twice the same: one goes again, as anybody would
        if (r.type === 'race') check(`${town}, ${id}: run ${r.by}, in ${r.t} s (gold ${r.gold}, the other one ${r.time})`, r.won && !r.ground && r.t > r.gold * 0.72 && r.t < r.time, told);
        else if (r.type === 'chase') check(`${town}, ${id}: caught in ${r.t} s, never more than ${r.most} m off`, r.won && r.t > 4 && r.most < r.r * 2.2, told);
        else if (r.type === 'leap') check(`${town}, ${id}: ${r.drop} m down into ${r.deep} m of water, unhurt, ${r.shore} m from where one gets out`, r.won && r.open && r.swims && r.deep > 1.2 && r.hurt === 0 && r.bad === 0 && r.shore !== null, told);
        else check(`${town}, ${id}: a way past the watch, ${r.t} s, and straight on one is seen`, r.won && r.most < 0.35 && r.caught > 0, told);
      }
      if (town === 'Canggu') await live(t, check, shots); if (town === 'Uluwatu') await rock(t, check, shots);
    }
    check('dares: no error in the page', !t.errors.length, t.errors.slice(0, 2).join(' | '));
  } finally { await t.close(); }
}

/// The rock that stands in the sea: out of the water up its rope, over the edge, and up again for the fun of it.
async function rock(t, check, shots) {
  const S = expr => t.run(`(() => { const s = __story, d = s.dares; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v))), shot = async name => { if (shots) await t.shot(path.join(shots, name + '.png')); }, act = () => t.run('document.getElementById("story-act").textContent');
  await S('(() => { const q = s.quests.find(x => x.id === "lompat"), p = s.town.scene.props.find(x => x.model === "karang"); s.close(); d.reset(); Object.assign(s.s, { quest: "lompat", step: 1, done: s.s.done.filter(x => x !== "lompat"), x: p.x + 5.2, z: p.z }); s.roam.rest(); s.heading = s.cam.yaw = -Math.PI / 2; s.w.redraw(); return 1; })()'); await t.sleep(900); await shot('rock');
  check('dares: from the water, the rock has a rope', /Climb the rock/.test(await act()), await act()); await t.hold('KeyE', 40); await t.sleep(1400); const up = await S('[s.w.ground(s.s.x, s.s.z), s.roam.swims, s.s.x, s.s.z]'); check('dares: one is on top of it, dry', up[0] > 5 && !up[1], JSON.stringify(up));
  await S('(() => { const q = s.quests.find(x => x.id === "lompat").steps[1]; Object.assign(s.s, { x: q.from.x, z: q.from.z }); s.heading = s.cam.yaw = -Math.PI / 2; s.w.redraw(); return 1; })()'); await t.sleep(700); await shot('top'); check('dares: at the edge the button says so', /^.?Jump/.test((await act()).trim()), await act());
  await t.hold('KeyE', 40); await t.sleep(700); await shot('breath'); await t.until('__story.dares.run?.phase === "flies" && __story.dares.run.t > 0.45', 4000); await shot('air'); await t.until('!__story.dares.held', 4000); await t.sleep(500); await shot('water'); check('dares: one comes up swimming, and the errand goes on', await S('s.roam.swims && s.s.step === 2 && s.s.body.health === 100')); check('dares: and the button to jump is gone', !/Jump/.test(await act()) || await S('document.getElementById("story-act").hidden'), await act());
  await S('(() => { const q = s.quests.find(x => x.id === "lompat"); s.close(); s.s.done.push("lompat"); Object.assign(s.s, { quest: s.quests.find(x => !s.s.done.includes(x.id))?.id || null, step: 0, x: q.steps[1].from.x, z: q.steps[1].from.z }); s.roam.rest(); s.w.redraw(); return 1; })()'); await t.sleep(700); check('dares: once it is done, one may jump again', /Jump again/.test(await act()), await act()); await S('(s.s.done = s.s.done.filter(x => x !== "lompat"), d.reset(), 1)');
}

/// One race in real time, from the keys: the drums, the clock, the flags, the other one; and a hen in front of one.
async function live(t, check, shots) {
  const S = expr => t.run(`(() => { const s = __story, d = s.dares; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v))), shot = async name => { if (shots) await t.shot(path.join(shots, name + '.png')); };
  const at = (id, back = 0) => S(`(() => { const q = s.quests.find(x => x.id === '${id}'), c = q.steps[1].course || [[q.steps[1].at.x - 5, q.steps[1].at.z], [q.steps[1].at.x, q.steps[1].at.z]], h = Math.atan2(c[1][0] - c[0][0], -(c[1][1] - c[0][1])); s.close(); d.reset(); Object.assign(s.s, { quest: '${id}', step: 1, done: s.s.done.filter(x => x !== '${id}'), x: c[0][0] - Math.sin(h) * ${back}, z: c[0][1] + Math.cos(h) * ${back} }); s.roam.rest(); s.heading = s.cam.yaw = h; s.speed = 0; s.ui(); s.w.redraw(); return 1; })()`);
  await at('pantai', 9); await t.sleep(900); await shot('flags'); check('dares: the flags stand where the race begins', await S('d.props([s.s.x, 0, s.s.z]).length >= 4 && !document.getElementById("story-dare").offsetParent'));
  await at('pantai'); const counts = await t.until('__story.dares.run?.phase === "count"', 5000); await t.sleep(300); await shot('count'); check('dares: one stands still and the drums count', counts && await S('/^[123]$/.test(document.querySelector("#story-dare b").textContent) && document.querySelector("#story-dare").offsetParent !== null'));
  await t.until('__story.dares.run?.phase === "on"', 8000); await t.key('keyDown', 'KeyW', 'w'); await t.key('keyDown', 'ShiftLeft', 'Shift'); await t.sleep(2600); const on = await S('[d.run?.phase, s.speed, d.run?.theirs, document.querySelector("#story-dare b").textContent, d.actors()[0]?.state]'); await shot('race'); await t.key('keyUp', 'KeyW', 'w'); await t.key('keyUp', 'ShiftLeft', 'Shift');
  check('dares: on the third drum one runs, and so does the other one, by the clock', on[0] === 'on' && on[1] > 2.5 && on[2] > 2 && /^0:0\d\.\d$/.test(on[3]) && on[4] === 'run', JSON.stringify(on));
  await S('(d.run.t = 1e4, 1)'); await t.sleep(700); check('dares: what is lost begins again, and nothing is over', await S('d.run?.phase === "lost" && s.s.quest === "pantai" && /Back to the start/.test(document.getElementById("story-act").textContent)'), await t.run('document.getElementById("story-act").textContent')); await t.hold('KeyE', 40);
  check('dares: and one is back at the first flag', await t.until('__story.dares.run?.phase === "count"', 6000));
  await at('jago'); await t.until('!!__story.dares.hen', 5000); await t.sleep(500); await shot('hen'); await S('(() => { const a = d.hen; a.tired = 9; a.x = s.s.x + Math.sin(s.heading) * 1.3; a.z = s.s.z - Math.cos(s.heading) * 1.3; s.w.redraw(); return 1; })()'); await t.sleep(400); await shot('grab');
  check('dares: a hen out of breath: the button says so', /Grab it/.test(await t.run('document.getElementById("story-act").textContent'))); await t.hold('KeyE', 40); await t.sleep(500); check('dares: and it is under one’s arm', await S('s.s.step === 2 && !d.hen && !s.fauna.list.some(a => a.led)'));
  await S('(Object.assign(s.s, { quest: s.quests.find(q => !s.s.done.includes(q.id))?.id || null, step: 0 }), d.reset(), s.ui(), 1)');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), get = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, only = get('--town'), shots = get('--shots'); let bad = 0, n = 0; if (shots) fs.mkdirSync(shots, { recursive: true });
  await dares(path.resolve(args[0] || 'web/island'), (what, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${ok ? '' : ' — ' + more}`); }, { only, shots });
  console.log(`${n - bad} pass, ${bad} fail`); process.exit(bad ? 1 : 0);
}
