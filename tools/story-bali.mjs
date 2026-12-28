// All of Bali in headless Chrome: out of a town on foot and into the country, from one ground to the next without a page
// loading, on a machine found by the road, into the sea, by the map to the other end, and back into a town with the same purse.
// node tools/story-bali.mjs [web/island]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function bali(root, check) {
  const t = await session({ root, mobile: false, width: 900, height: 560, scale: 1 });
  const R = t.run, J = async q => JSON.parse(await R(`JSON.stringify(${q})`)), say = (what, ok, detail = '') => check(`Bali: ${what}`, ok, typeof detail === 'string' ? detail : JSON.stringify(detail));
  const ready = async () => { const ok = await t.until('!!window.__story?.stage?.ready && !__story.away', 60000); await t.sleep(400); return ok; };
  const point = '__story.w.frame.from(__story.s.x, __story.s.z).map(Math.round)', apart = (a, b) => Math.hypot((a[0] - b[0]) * 0.1101, (a[1] - b[1]) * 0.1113);
  /// Goes on in a straight line at `v` metres a second, whatever stands there: what is tried here is the ground, not the walls.
  // straight on, through houses too: one who is in a wall when the ground changes is put beside it (`loosen`), which is no jump
  // for `secs` seconds, and longer (80 at most: the harness waits 90 for an answer) until `want` grounds have followed: a busy computer takes long to make one
  const glide = (yaw, v, secs, want) => R(`new Promise(done => { const s = __story, start = performance.now(), end = start + ${secs * 1000}, last_ = start + 80000, out = { swaps: [], jump: 0, slow: 0 }; let was = performance.now(), stage = s.stage, last = null, inside = false; s.cam.yaw = s.heading = ${yaw};
    const go = now => { const dt = now - was; was = now; const u = s.w.frame.from(s.s.x, s.s.z); if (last && !inside) out.jump = Math.max(out.jump, Math.hypot((u[0] - last[0]) * 0.1101, (u[1] - last[1]) * 0.1113));
      if (s.stage !== stage) { stage = s.stage; out.swaps.push([s.town.id, s.town.name]); }
      const d = Math.min(0.05, dt / 1000) * ${v}; s.s.x += Math.sin(${yaw}) * d; s.s.z -= Math.cos(${yaw}) * d; if (s.drive.riding) Object.assign(s.drive.riding.m, { x: s.s.x, z: s.s.z }); s.stuck = 0; s.accident.was = null; inside = !s.drive.riding && !s.roam.passes(s.s.x, s.s.z); last = s.w.frame.from(s.s.x, s.s.z); s.w.redraw();
      now < end || out.swaps.length < ${want} && now < last_ ? requestAnimationFrame(go) : done(JSON.stringify(out)); }; requestAnimationFrame(go); })`).then(JSON.parse);
  const travel = async to => { await R(`window.__went = null; __story.travel(${JSON.stringify(to)}, 'On the way').then(ok => { window.__went = ok; }); 1`); await t.until('window.__went !== null', 60000); await t.sleep(500); return R('window.__went'); };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await R('localStorage.removeItem("mc-story-v2"); 1');
    await t.goto(t.base + '?town=Seminyak'); say('one starts in a town', await ready() && await R('__story.town.id') === 'Seminyak');
    await R('window.__same = 1; __story.bazaar.eco.receive(123000, "essai", "reward", "essai"); __story.save(); 1'); const purse = await J('__story.s.purse.rp');

    // ---- the map
    await R('__story.atlas.show(true); 1'); await t.sleep(500); await R('__story.atlas.whole(); 1'); await t.sleep(900);
    const map = await J('({ towns: __story.atlas.marks.filter(m => m.kind === "town").map(m => m.title), wide: Math.round(document.getElementById("story-atlas").clientWidth / __story.atlas.view.scale / 1000) })');
    say('the map shows the whole island and its towns', map.wide > 120 && ['Canggu', 'Kuta', 'Uluwatu', 'Sanur'].every(n => map.towns.includes(n)), map); await R('__story.atlas.show(false); 1');

    // ---- out of the town, on and on
    const one = await glide(0, 30, 24, 1), two = await glide(0, 30, 24, 1), north = { swaps: [...one.swaps, ...two.swaps], jump: Math.max(one.jump, two.jump) }, at = await J(`({ town: __story.town.id, name: __story.town.name, same: window.__same, open: __story.crowd.length + __story.w.traffic.items.length, u: ${point}, url: location.search })`);
    say('one leaves the town and goes on, ground after ground, without a page loading', north.swaps.length >= 2 && north.swaps.every(([id]) => id === 'Bali') && at.same === 1 && at.town === 'Bali' && /town=Bali/.test(at.url), { swaps: north.swaps, at });
    say('from one ground to the next one stands on the same spot', north.jump < 0.5, north.jump.toFixed(2) + ' m at most');
    say('and there is life there too', at.open > 300 && await R('__story.w.streets.pick.starts.length') > 300, at.open + ' people and vehicles');

    // ---- a car found by the road, then the page opened again
    const car = await J(`(() => { const s = __story, d = s.drive, far = l => { const m = d.lotMachine(l); return Math.hypot(m.x - s.s.x, m.z - s.s.z); }, l = d.lots.filter(l => d.lotMachine(l).type === 'car' && l.item.spot).sort((a, b) => far(a) - far(b))[0], m = d.lotMachine(l);
      for (const side of [1.5, -1.5]) { const x = m.x + Math.cos(m.h) * side, z = m.z + Math.sin(m.h) * side; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.w.redraw(); return { id: l.id, type: m.type, d: Math.round(far(l)) }; })()`);
    await t.sleep(400); const offered = await R('__story.drive.offer()?.v?.id || ""'); await R('__story.drive.board(__story.drive.offer().v); 1'); const on = await t.until('!!__story.drive.riding && !__story.drive.moment', 6000);
    await t.key('keyDown', 'KeyW', 'w'); await t.sleep(1500); await t.key('keyUp', 'KeyW', 'w'); await t.sleep(1200); await R('__story.drive.riding.m.v = 0; __story.save(); 1');
    const left = await J(`({ u: ${point}, type: __story.drive.riding?.m.type, accent: __story.drive.riding?.accent, rp: __story.s.purse.rp })`); await R('location.reload(); 1').catch(() => {}); await t.sleep(1200); await ready();
    const back = await J(`({ u: ${point}, type: __story.drive.riding?.m.type, accent: __story.drive.riding?.accent, rp: __story.s.purse.rp, town: __story.town.id })`);
    say('one drives off in a car found by the road, and is still in it when the page is opened again', offered === car.id && on && left.type === 'car' && back.type === 'car' && back.accent === left.accent && back.town === 'Bali' && apart(left.u, back.u) < 4, { car, left, back });
    const ride = await glide(1.2, 25, 22, 1); say('the car comes along to the next ground', ride.swaps.length >= 1 && await R('__story.drive.riding?.m.type') === 'car' && ride.jump < 0.5, ride); await R('__story.drive.leave(); 1'); await t.sleep(900);

    // ---- by the map, far away: a village, someone to speak with
    const u = await J('__story.w.island.at(-8.5069, 115.2625)'); const went = await travel({ at: u });
    say('the bemo of the map takes one anywhere', went && await R('__story.town.name') === 'Ubud' && apart(await J(point), u) < 400, await J(`({ name: __story.town.name, u: ${point} })`));
    const beside = `(() => { const s = __story; for (const p of s.folk.around(s.s.x, s.s.z, 500).filter(p => p.kind !== 'procession' && !p.till && !p.m)) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = p.x + Math.sin(a) * 1.15, z = p.z - Math.cos(a) * 1.15; if (s.open(x, z)) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = a + Math.PI; s.w.redraw(); return true; } } return false; })()`;
    let word = ''; for (let k = 0; k < 6 && !word; k++) { if (await R(beside)) { await t.until('!!(__story.other || __story.near)', 1500); await t.hold('KeyE', 40); await t.sleep(400); word = await R('document.getElementById("story-talk").hidden ? "" : document.getElementById("story-talk-text").textContent'); } else await t.sleep(700); }
    say('and speaks with whoever one meets there', word.length > 3, word.slice(0, 90) || await J('({ rides: __story.drive.riding?.id || null, moment: !!__story.drive.moment, caught: __story.caught, down: !!__story.drunk.down, shocks: __story.accident.count, away: !!__story.away, talks: !!__story.talking, near: __story.folk.around(__story.s.x, __story.s.z, 500).length, prompt: document.getElementById("story-act").textContent })')); await R('__story.close(); 1');

    // ---- into the sea, then into a town
    await travel({ at: await J('__story.w.island.at(-8.7765, 115.1665)') });
    const wet = await J(`(() => { const s = __story, c = s.coast; for (let r = 40; r < 900; r += 20) for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, x = s.s.x + Math.sin(a) * r, z = s.s.z - Math.cos(a) * r; if (c.off(x, z) > 45 && c.off(x, z) < 90) { s.s.x = x; s.s.z = z; s.w.redraw(); return Math.round(c.off(x, z)); } } return null; })()`); await t.sleep(900);
    say('one swims off a beach that belongs to no town', wet > 40 && await R('!!__story.roam.swims') && Math.abs(await R('__story.w.ground(__story.s.x, __story.s.z)')) < 0.4, `${wet} m out`);
    const home = await travel({ town: 'Canggu' }), end = await J('({ id: __story.town.id, rp: __story.s.purse.rp, places: __story.crowd.length })');
    say('and comes into another town with the same purse', home && end.id === 'Canggu' && end.rp >= purse - 60000 && end.rp <= purse && end.places > 3, { purse, end });
    const saved = await J('JSON.parse(localStorage.getItem("mc-story-v2")).towns'); say('it is one life, kept once', !!saved.Bali?.purse && !saved.Canggu?.purse && !saved.Seminyak?.purse, Object.keys(saved).join());
    say('no page errors', !t.errors.length, t.errors.slice(0, 4).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await bali(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
