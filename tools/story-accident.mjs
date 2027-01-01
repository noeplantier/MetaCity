// Shocks between the visitor and what rolls, in headless Chrome: struck on foot, off a scooter, at a wheel; what one can do
// while down, what is seen, and that one always gets up again. Alone: node tools/story-accident.mjs web/island
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const READY = '!!window.__story?.stage?.ready && __story.settled && !!__story.w.traffic?.sense';
/// Beside a vehicle of the traffic that comes at speed with nobody else on that piece of road, then one step into its way: what
/// happened, or null. `gap`: metres before it.
const STEP_OUT = (gap, most) => `(async () => {
  const st = __story, T = st.w.traffic, frame = () => new Promise(r => requestAnimationFrame(r)), c = st.town.start; let i = null;
  for (let k = 0; k < 400 && !i; k++) { await frame(); i = T.items.filter(o => o.cruise && o.kind < 7 && o.box && o.speed > 4 && !o.gone && o.path.kind > 2 && Math.hypot(o.px - c.x, o.pz - c.z) < 380).sort((a, b) => Math.hypot(a.px - c.x, a.pz - c.z) - Math.hypot(b.px - c.x, b.pz - c.z)).find(o => [6, 12, 18].every(d => st.open(o.px + o.hx * d, o.pz + o.hz * d)) && !T.items.some(n => n !== o && n.px !== undefined && [10, 18].some(d => Math.hypot(n.px - o.px - o.hx * d, n.pz - o.pz - o.hz * d) < 9))) || null; if (!i) { const far = T.items.filter(o => o.cruise && o.kind < 7 && o.speed > 4 && o.px !== undefined).sort((a, b) => Math.hypot(a.px - st.s.x, a.pz - st.s.z) - Math.hypot(b.px - st.s.x, b.pz - st.s.z))[k % 9]; if (far && k % 40 === 39) Object.assign(st.s, { x: far.px + far.hx * 40 - far.hz * 6, z: far.pz + far.hz * 40 + far.hx * 6 }); } }
  if (!i) return null;
  const at = (d, a) => { st.s.x = i.px + i.hx * (i.half[0] + d) - i.hz * a; st.s.z = i.pz + i.hz * (i.half[0] + d) + i.hx * a; };
  for (let k = 0; k < 240; k++) { at(14, -5); st.accident.safe = st.now + 100; await frame(); if (i.speed > 4.5 && k > 20) break; }
  st.accident.safe = 0; st.accident.was = null; at(${gap}, 0); const v = i.speed, count = st.accident.count, health = st.body.s.health, t = st.now;
  while (st.accident.count === count && st.now - t < ${most}) await frame();
  window.__hit = i; return { v, hit: st.accident.count > count, level: st.accident.now?.level || 0, lost: health - st.body.s.health, speed: i.speed, far: Math.hypot(i.px - st.s.x, i.pz - st.s.z) - i.half[0] }; })()`;

export async function accidents(root, check) {
  let t = await session({ root, mobile: false, width: 900, height: 600, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, d = s.drive; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const open = async q => { await t.goto(t.base + q); await t.until(READY, 90000); await t.sleep(600); };
  const walk = async ms => { const from = await S('[s.s.x, s.s.z]'); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(ms); await t.key('keyUp', 'KeyW', 'w'); const to = await S('[s.s.x, s.s.z]'); return Math.hypot(to[0] - from[0], to[1] - from[1]); };
  try {
    // ---- on foot
    await open('?town=Kuta&skip=1');
    const seen = await t.run(STEP_OUT(16, 4500));
    check('a driver who sees somebody stand there stops in time', seen && !seen.hit && seen.far > 0.3 && seen.speed < 1.5, JSON.stringify(seen));
    const solid = await S(`(() => { const b = window.__hit.box; return [d.bump(b.x, b.z, 0.3), s.free(b.x, b.z)]; })()`);
    check('nobody walks through a vehicle that has stopped', solid[0] && !solid[1], JSON.stringify(solid));
    const hit = await t.run(STEP_OUT(0.9, 2500));
    check('stepping out right before one is a shock, by its speed, and it costs health', hit?.hit && hit.level >= 1 && hit.lost >= 1 && hit.lost <= 40, JSON.stringify(hit));
    await t.until('!__story.accident.held', 9000); await S('(s.accident.safe = 0, s.body.s.health = 100, 1)');
    const bad = `(async () => { const s = __story, m = await import(new URL('js/impact.js', location.href).href), h = s.heading; s.accident.begin(m.weigh('foot', 8, 72, 1250), -Math.sin(h), Math.cos(h), 'A car knocked you down'); })()`;
    const [x, z] = await S('[s.town.start.x, s.town.start.z]'); await S(`(Object.assign(s.s, { x: ${x}, z: ${z} }), 1)`); await t.sleep(300);
    await t.run(bad); await t.sleep(900);
    const down = await S(`({ held: s.caught, down: s.drunk.down?.way, pall: s.w.renderer().pall, card: document.getElementById('story-shock').innerText, act: document.getElementById('story-act').hidden, map: document.getElementById('story-map').getBoundingClientRect().width, offer: d.offer(), body: s.actors()[0]?.tilt || null })`);
    check('a bad shock: on the ground, the colour gone but not the light, and it says what it cost', down.held && !!down.down && down.pall > 0.6 && down.pall < 0.9 && /A hard crash/.test(down.card) && /Health −\d+/.test(down.card) && down.map > 60, JSON.stringify(down));
    check('and one lies there: nothing to take, nobody to talk to, no step', down.act && down.offer === null && await walk(400) < 0.4 && await S('s.accident.held'));
    await t.until('!__story.accident.held', 9000); await t.sleep(200);
    const up = await S(`({ caught: s.caught, open: s.open(s.s.x, s.s.z), pall: s.w.renderer().pall, copy: s.w.renderer().palled, limps: s.drunk.s.hurt > 0, kulkul: s.watch.level || 0, health: s.body.s.health })`);
    check('then one is up, on ground one can stand on, in colour; no drum sounds for an accident', !up.caught && up.open && up.pall === 0 && up.copy === null && up.limps && !up.kulkul && up.health > 50, JSON.stringify(up));
    check('and walks again', await walk(1500) > 0.8);
    await S('(s.drunk.calm = true, s.accident.safe = 0, 1)'); await t.run(bad); await t.sleep(700);
    check('with fewer effects the colour stays', await S('s.w.renderer().pall') === 0 && await S('s.accident.jolt()') === 0); await S('(s.drunk.calm = false, 1)');
    await t.run('__story.reset()'); await t.sleep(300);
    check('starting again in the middle of a fall leaves nothing of it', await S(`!s.accident.held && !s.drunk.down && document.getElementById('story-shock').hidden && !s.w.renderer().pall`));

    // ---- in the saddle and at the wheel, against a wall
    await open('?town=Canggu&skip=1');
    const run = await S(`(() => { const c = s.town.start, ok = (x, z) => s.coast.dry(x, z) && s.open(x, z) && !s.solidAt(x, 0.4, z) && !d.bump(x, z, 0.1), lone = (x, z) => !s.folk.around(x, z, 24).length && !s.crowd.some(p => Math.hypot(p.x - x, p.z - z) < 24);
      for (let r = 40; r < 300; r += 4) for (let a = 0; a < 40; a++) { const x = c.x + Math.sin(a / 40 * 6.283) * r, z = c.z + Math.cos(a / 40 * 6.283) * r; if (!ok(x, z) || !lone(x, z)) continue;
        for (let k = 0; k < 16; k++) { const h = k * Math.PI / 8, hx = Math.sin(h), hz = -Math.cos(h), wide = q => [-1.4, 0, 1.4].every(w => ok(x + hx * q - hz * w, z + hz * q + hx * w)); let far = 0; while (far < 26 && wide(far)) far += 0.5;
          if (far > 12 && far < 25 && [-1.2, 0, 1.2].every(w => s.w.solid(x + hx * (far + 0.8) - hz * w, z + hz * (far + 0.8) + hx * w))) return [x, z, h, far]; } }
      return null; })()`);
    const ids = await S(`({ scooter: [...d.fleet.values()].find(v => v.m.type === 'scooter').id, car: d.lots.find(l => d.lotMachine(l).type === 'car').id })`), got = {};
    for (const [type, speeds] of [['scooter', [2.5, 10]], ['car', [13]]]) for (const v of speeds) {
      got[type + v] = await t.run(`(async () => { const s = __story, d = s.drive, frame = () => new Promise(r => requestAnimationFrame(r)); s.accident.reset(); s.drunk.down = null; s.body.s.health = 100; if (d.riding) d.riding = null; d.paid.add('${ids[type]}');
        d.board(d.fleet.get('${ids[type]}') || d.lots.find(l => l.id === '${ids[type]}')); for (let k = 0; k < 200 && (d.moment || !d.riding); k++) await frame();
        const m = d.riding.m, back = ${run[3]} - 6; for (const o of d.fleet.values()) if (o !== d.riding && Math.hypot(o.m.x - ${run[0]}, o.m.z - ${run[1]}) < 60) o.m.x += 300;
        Object.assign(m, { x: ${run[0]} + Math.sin(${run[2]}) * back, z: ${run[1]} - Math.cos(${run[2]}) * back, h: ${run[2]}, v: ${v}, u: 0, steer: 0, stun: 0, fell: false, struck: null, knock: 0 }); s.accident.safe = 0; const n = s.accident.count, t = s.now;
        while (s.accident.count === n && s.now - t < 2500) await frame();
        const out = { hit: s.accident.count > n, level: s.accident.card?.level || 0, on: !!d.riding, lost: 100 - s.body.s.health, belt: !!s.accident.now?.belt, offer: d.riding ? null : d.offer() }; await new Promise(r => setTimeout(r, 1500));
        const e = s.actors()[0], w = s.drunk.down && { back: Math.PI, front: 0, side: Math.PI / 2 * s.drunk.down.side }[s.drunk.down.way]; if (w !== null && w !== undefined && e) out.lies = [0.6, 1.2].map(q => s.w.solid(s.s.x + Math.sin(s.heading + w) * q, s.s.z - Math.cos(s.heading + w) * q)); return out; })()`);
      await t.until('!__story.accident.held', 9000);
    }
    check('a scooter that only nudges a wall stays up', !got['scooter2.5'].hit && got['scooter2.5'].on && got['scooter2.5'].lost < 1, JSON.stringify(got['scooter2.5']));
    check('at speed one comes off it, badly, and does not lie in the wall', got.scooter10.hit && got.scooter10.level === 3 && !got.scooter10.on && got.scooter10.lost > 10 && got.scooter10.offer === null && !got.scooter10.lies?.some(Boolean), JSON.stringify(got.scooter10));
    check('in a car the belt holds: shaken, and still at the wheel', got.car13.hit && got.car13.on && got.car13.belt && got.car13.lost > 5 && got.car13.lost < got.scooter10.lost + 5, JSON.stringify(got.car13));
    check('shocks: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
    await t.close();

    // ---- on a phone
    t = await session({ root, mobile: true, width: 390, height: 844, scale: 2 }); await open('?town=Kuta&skip=1'); await t.run(bad); await t.sleep(700);
    const box = await S(`(() => { const r = e => { const b = document.getElementById(e).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }; return { card: r('story-shock'), map: r('story-map'), state: r('story-state') }; })()`), [l, top, r, b] = box.card;
    check('on a phone the card is whole and keeps off the map', l >= 0 && r <= 390 && b - top > 30 && b < 844 / 2 && (r <= box.map[0] || top >= box.map[3]), JSON.stringify(box));
    check('phone: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await accidents(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
