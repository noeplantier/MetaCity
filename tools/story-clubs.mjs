// The clubs one walks into (data/clubs.json; js/clubhouse.js, clubware.js, clubs.js), in headless Chrome: in by the gate on foot,
// up and down every stair, onto a bed, into the pool and out of it, served at the bar. The game's clock is wound by hand, so that
// a minute of it takes a second.
//   node tools/story-clubs.mjs [web/island] [club,…]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// In the page: `club` and its plan; `steer(points)` walks from one to the next with the keys, { left, at, high } telling how far off the last stayed and how high one was at each.
const WIND = c => `(() => { const s = __story, W = s.w, place = s.town.places['club_${c.id}'], a = ${c.turn} * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a), T = W.traffic; let now = performance.now(); window.requestAnimationFrame = () => 0; W.redraw = () => {};
  window.pt = (u, w) => [place.x + ux * u - uz * w, place.z + uz * u + ux * w]; window.uv = (x, z) => { const dx = x - place.x, dz = z - place.z; return [dx * ux + dz * uz, dz * ux - dx * uz]; }; window.rooms = W.rooms.filter(r => r.club === '${c.id}'); window.foot = rooms[0].base + 0.27 - ${c.floors[0].y};
  window.wind = (seconds, keys = []) => { s.keys.clear(); for (const k of keys) s.keys.add(k); for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; s.step(1 / 60, now); } s.keys.clear(); };
  window.stand = (u, w) => { s.close(); s.acting = null; [s.s.x, s.s.z] = pt(u, w); s.speed = 0; s.roam.up = s.roam.fall = 0; wind(0.1); };
  window.steer = points => { const high = []; let left = 0; for (const [u, w] of points) { const [x, z] = pt(u, w); let t = 0; while ((left = Math.hypot(x - s.s.x, z - s.s.z)) > 0.45 && t++ < 160) { s.heading = s.cam.yaw = Math.atan2(x - s.s.x, -(z - s.s.z)); wind(0.1, ['KeyW']); } high.push(+(W.ground(s.s.x, s.s.z) + s.roam.up - foot).toFixed(2)); if (left > 0.45) break; } return { left: +left.toFixed(2), at: uv(s.s.x, s.s.z).map(v => +v.toFixed(1)), high }; }; return true; })()`;

/// Where one walks: in by the gate and round, [u, w] a step; the last thing, the height one must have come to.
const WAYS = {
  layar: [['in by the gate, down to the terrace', [[31, 4.4], [24.5, 4.4], [22, 4.4], [12, 6.2]], 1.45], ['up to the pool', [[12, 6.2], [4, 5], [4, 1.6], [0, 1.5]], 2.45], ['up to the bar', [[-10, 1], [-10, -0.6], [-10, -2.8], [-14, -4.6]], 2.15], ['up the lookout', [[21.6, 0.2], [21.6, -6.2], [21.6, -8]], 4.9], ['down to the beach', [[4, 6.6], [4, 10.6], [2, 13], [2, 17]], -0.6]],
  ombak: [['in by the gate, up to the bar', [[6, -33], [6, -27], [11.4, -24.4], [11.4, -19], [11, -14]], 3.25], ['down to the pools', [[10.2, -7], [10.2, -3], [10.2, -1.2]], 1.95], ['down to the terrace', [[10.2, 14.6], [10.2, 17], [10.2, 21.4], [6, 25]], 0.5], ['down to the beach', [[2, 27], [2, 31]], -0.5]],
  luna: [['in by the door', [[2, 16], [2, 12.4], [2, 9]], 1.05], ['down to the bar', [[-1.6, 1.2], [-5.6, 1.2], [-8, 0]], 0], ['up to the tables on the right', [[-1.6, 5.8], [4.6, 5.6], [4.8, 1.2], [8, 1.2]], 1.8]],
  tebing: [['in by the door', [[-4, 29], [-4, 24], [-4, 20]], 4.9], ['down to the pool', [[-4, 9.6], [-4, 6.8], [-4, 3]], 3.5], ['down to the seats at the bottom', [[9.6, 2.4], [9.6, -13], [9.6, -17], [9.6, -21.6], [4, -20.4]], 0], ['out over the edge', [[9.6, -21.6], [9.6, -17], [9.6, -12.8], [16.4, -12.4], [16.4, -16.9]], 3.5]],
  sarang: [['in under the palms', [[0, 18], [0, 13.6], [0, 6.6]], 0.2], ['up to the billiards', [[-7.8, 7.4], [-9.5, 7.3], [-9.5, 3.4], [-9.5, -0.6], [-12, -0.9]], 3.3], ['over the bridge', [[-12, -10.6], [-4, -10.6], [4, -10.6]], 3.3], ['up to the sofas', [[11.4, -10.6], [13.4, -10], [12.4, -5.4], [12.4, 9.6]], 3.9], ['down to the bar', [[12.4, 12.4], [9.6, 12.6], [9.5, 8.7], [9.5, 5], [5.4, 4.8]], 0.2]],
  tepi: [['in by the steps', [[-10.1, 17], [-10.1, 13], [-10, 9.6]], 5.8], ['down to the deck', [[-6, 0], [-4.6, -2.7], [-2.1, -2.7], [-2.1, -6], [-2.1, -9]], 2.9], ['down to the edge', [[2.6, -8.6], [2.6, 2.7], [7.9, 2.7], [7.9, 6], [7.9, 8.8], [11.4, 6.8]], 0]],
  kunang: [['in under the arch, down to the painted wall', [[0, 21], [0, 15], [0, 2], [0, -14]], 0], ['in to a room to sing in', [[0, 12.5], [-5.4, 12.5], [-6.4, 6.9], [-9.6, 7.2]], 0], ['across the food court to the billiards', [[0, -2], [-6.4, -3.8], [-6.4, -6.8], [-9.7, -7.4]], 0], ['in to the arcade', [[0, 10], [4.6, 10], [6.4, 8.4], [11.6, 8.6]], 0], ['in to the bar', [[0, -4], [4.8, -4], [8, -7], [9.4, -10]], 0]],
};

export async function clubs(root, check, only = null) {
  const all = JSON.parse(fs.readFileSync(path.join(root, 'data/clubs.json'))).clubs.filter(c => !only || only.includes(c.id));
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 }), J = async expr => JSON.parse(await t.run(`(() => { const s = __story; return JSON.stringify(${expr}); })()`) ?? 'null');
  try {
    for (const c of all) {
      const say = (name, ok, more) => check(`${c.name}: ${name}`, ok, more);
      await t.goto(`${t.base}?${c.id === 'layar' ? 'town=Canggu&skip=1' : `at=${c.at}`}&q=2`); await t.until(`!!window.__story?.stage?.ready && __story.settled && !__story.away && !!__story.town?.places?.club_${c.id} && (__story.w.rooms || []).some(r => r.club === '${c.id}')`, 60000); await t.sleep(400);
      await t.run(WIND(c));
      for (const [name, way, high] of WAYS[c.id] || []) { const r = await J(`(stand(...${JSON.stringify(way[0])}), steer(${JSON.stringify(way.slice(1))}))`), up = r.high[r.high.length - 1]; say(name, r.left <= 0.45 && Math.abs(up - high) < 0.55, JSON.stringify(r)); }

      const floors = await J(`rooms.map(r => { const [x, z] = r.at; return +(s.w.ground(x, z) - r.base).toFixed(2); })`); say('one stands on every floor', floors.every(v => v > 0.2), JSON.stringify(floors));
      const seats = await J(`(() => { const all = s.play.seats().filter(p => { const [u, w] = uv(p.x, p.z); return Math.abs(u) < ${c.half[0]} && Math.abs(w) < ${c.half[1]}; }), out = {}; for (const [kind, list] of [['chair', all.filter(p => p.chair)], ['bed', all.filter(p => !p.chair)]]) { const p = list.find(p => !(s.streetlife?.about || []).some(q => Math.hypot(q.at.x - p.x, q.at.z - p.z) < 1)); if (!p) continue; s.play.begin({ id: 'sit', at: p }); wind(1); const b = s.play.body(); out[kind] = { n: list.length, high: +(p.y - s.w.ground(p.x, p.z)).toFixed(2), state: b?.state, still: Math.hypot(s.s.x - p.x, s.s.z - p.z) < 0.05 }; s.play.stop(); wind(0.3); out[kind].free = !s.play.now; } return out; })()`);
      say('one sits on a chair and lies on what is soft', Object.values(seats).length >= (['luna', 'kunang'].includes(c.id) ? 1 : 2) && Object.values(seats).every(v => v.still && v.free && v.high > 0.2 && v.high < 0.6 && /sit|rest/.test(v.state)), JSON.stringify(seats));

      const [pool, swim] = [c.pools?.find(p => p.swim?.length), c.pools?.find(p => p.swim?.length)?.swim[0]];
      if (pool) { const r = await J(`(stand(${swim[0]}, ${swim[1]}), wind(1.5), { swims: s.roam.swims, high: +(s.w.ground(s.s.x, s.s.z) + s.roam.up - foot).toFixed(2) })`), out = await J(`(steer([[${swim[0]}, ${swim[1] + 14}]]), wind(1), { swims: s.roam.swims, at: uv(s.s.x, s.s.z).map(v => +v.toFixed(1)) })`); say('one swims in the pool and gets out of it', r.swims && r.high < pool.y - 0.5 && !out.swims, JSON.stringify([r, out])); }

      const bar = await J(`(() => { const room = rooms.find(r => r.keeper), B = s.city.bars, [kx, kz, h] = room.keeper; stand(...uv(kx + Math.sin(h) * 2.4, kz - Math.cos(h) * 2.4)); wind(1.5); const c = B.around().find(c => c.room === room); if (!c) return { front: null }; [s.s.x, s.s.z] = [c.x, c.z]; wind(1.5); const on = B.counter(); return { front: uv(c.x, c.z).map(v => +v.toFixed(1)), keeper: !!B.keeper(c), served: !!on, name: B.name(room) }; })()`); say('one is served at the bar, by somebody, in its own name', bar.keeper && bar.served && bar.name === (c.floors.find(f => f.keeper)?.name || c.name), JSON.stringify(bar));
      // ---- sat down at a table: the card comes by itself, somebody walks over with the glass, one drinks it sitting and gets up
      const order = await J(`(() => { s.bazaar.eco.receive(100000, 'test'); const B = s.city.bars, near = p => { const [x, z] = B.seat(p.x, p.z) ? [p.x, p.z] : [1e6, 0], w = (s.streetlife?.about || []).find(q => q.post.kind === 'waiter'); return w ? Math.hypot(w.at.x - x, w.at.z - z) : 1e6; }; stand(...uv(rooms[0].at[0], rooms[0].at[1])); wind(2);
        const p = s.play.seats().filter(p => p.chair && B.seat(p.x, p.z) && !(s.streetlife?.about || []).some(q => Math.hypot(q.at.x - p.x, q.at.z - p.z) < 0.9)).sort((a, b) => near(a) - near(b))[2]; if (!p) return null; s.play.begin({ id: 'sit', at: p }); const card = !!s.city.drawer.open; B.order(B.seat(p.x, p.z), 'rosella', true); const w = B.brings?.who; let held = false, went = 0, t = 0; const at = w && [w.at.x, w.at.z];
        while (!B.glass && t++ < 300) { wind(0.1); if (w) { held ||= w.more?.hold === 'cup_rosella'; went = Math.max(went, Math.hypot(w.at.x - at[0], w.at.z - at[1])); } } const got = !!B.glass, there = w ? Math.hypot(w.at.x - p.x, w.at.z - p.z) : null, verb = s.play.verb(), me = s.actors()[0], held2 = !!me.sits && me.hold === 'cup_rosella'; wind(0.8); s.play.press(); wind(0.5); const b = s.play.body(), left = B.glass?.left; for (let i = 0; i < 2; i++) { wind(4); s.play.press(); } wind(4); const over = s.play.verb(); s.play.press(); wind(12);
        return { card, waiter: !!w, held, went: +went.toFixed(1), took: t / 10, got, there: there && +there.toFixed(1), stays: held2, verb, state: b?.state, sits: !!b?.sits, left, over, up: !s.play.now, home: w ? +Math.hypot(w.at.x - w.home.x, w.at.z - w.home.z).toFixed(1) : null }; })()`);
      say('sat at a table, one is brought what one asked for', order && order.card && order.waiter && order.held && order.got && order.stays && order.there < 2.2 && /^Drink/.test(order.verb) && order.state === 'drink' && order.sits && order.left === 2 && order.over === 'Stand up' && order.up && order.home < 1, JSON.stringify(order));
      const about = await J(`(() => { stand(...uv(rooms[0].at[0], rooms[0].at[1])); wind(2); return (s.streetlife?.about || []).filter(p => { const [u, w] = uv(p.at.x, p.at.z); return Math.abs(u) < ${c.half[0]} && Math.abs(w) < ${c.half[1]}; }).map(p => +(s.w.ground(p.at.x, p.at.z) - foot).toFixed(1)); })()`); say('there are people in it', about.length >= 6 && about.every(y => y > -0.2), JSON.stringify(about));
      say('no error', !t.errors.length, t.errors.slice(0, 2).join(' | ')); t.errors.length = 0;
    }
    // ---- from wherever one is, the map knows them all, and the bemo stops before the door
    const to = all.length > 1 ? all[0] : null; if (to) {
      await t.goto(`${t.base}?town=Uluwatu&skip=1&q=2`); await t.until('!!window.__story?.stage?.ready && __story.settled && !__story.away && __story.idle', 60000); await t.sleep(600);
      const known = await J(`(() => { const A = s.atlas; A.show(true); const l = A.marks.filter(m => m.id.startsWith('club_')); A.select(l.find(m => m.id === 'club_${to.id}')); document.getElementById('atlas-ride').click(); return l.map(m => [m.title, m.hours, m.glyph || m.kind]); })()`); await t.sleep(1500);
      await t.until(`!!window.__story?.stage?.ready && __story.settled && !__story.away && (__story.w.rooms || []).some(r => r.club === '${to.id}')`, 60000); await t.sleep(400);
      const there = await J(`(() => { const p = s.town.places.club_${to.id}, a = ${to.turn} * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a), dx = s.s.x - p.x, dz = s.s.z - p.z; return { u: +(dx * ux + dz * uz).toFixed(1), w: +(dz * ux - dx * uz).toFixed(1), open: s.open(s.s.x, s.s.z) }; })()`);
      check('the map knows every great place, and the bemo stops at their door', known.length === ['clubs', 'parkings', 'monuments'].reduce((n, f) => { const d = JSON.parse(fs.readFileSync(path.join(root, `data/${f}.json`))); return n + (d.lots || d[f]).length; }, 0) && known.every(([n, h, kind]) => n && (kind === 'patung' || /am|pm|24 h/.test(h))) && there.open && Math.hypot(there.u - to.door[0], there.w - to.door[1]) < 6, JSON.stringify([known.length, there, to.door]));
    }
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = [];
  await clubs(path.resolve(process.argv[2] || 'web/island'), (name, ok, more = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (more && !ok ? ' — ' + more : '')); }, process.argv[3]?.split(','));
  const failed = results.filter(r => !r[1]);
  console.log(failed.length ? 'FAILED: ' + failed.map(r => r[0]).join('; ') : 'ALL PASS (' + results.length + ')');
  process.exit(failed.length ? 1 : 0);
}
