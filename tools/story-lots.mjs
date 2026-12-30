// The car parks of the island in headless Chrome, with real keys: the bays, the ticket, the barrier, what one pays, and that
// whoever finds a free bay can really park in it.
// Alone: node tools/story-lots.mjs   (one browser, about two minutes); LOTS=Kuta,Sanur: only those towns
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const TOWNS = { Canggu: 'lot_kelapa', Uluwatu: 'lot_tebing', Sanur: 'lot_fajar', Kuta: 'lot_aman', Seminyak: 'lot_senja' };

/// In every town: the car park is there, on the map, filled, and its free bays, its lanes and its door can be used.
async function stands(t, town, id, { J, R, say }) {
  await t.goto(`${t.base}?town=${town}&skip=1`); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.w.lots?.length && !__story.away', 60000);
  await R(`(() => { const s = __story; s.close(); s.mood = 'day'; s.paintSky(); if (s.city?.moments) s.city.moments.wait = 1e9; s.bazaar.eco.s.rp = 300000; window.L = s.w.lots.find(l => l.id === '${id}'); })()`);
  const n = await J(`({ lots: __story.w.lots.map(l => l.id), bays: L.bays.length / 5, taken: L.taken.length, place: __story.town.places['club_${id}']?.kind, post: __story.w.street?.posts.filter(p => p.lot === '${id}').length ?? 1 })`);
  say('there, with its bays, its attendant and its place on the map', n.lots.includes(id) && n.bays > 15 && n.place === 'parkir' && n.post === 1, JSON.stringify(n));
  say('some bays are taken and at least one in five of each kind is free', n.taken > 0 && await J(`[0, 1, 2].every(k => { let all = 0, free = 0; for (let i = 0; i < L.bays.length; i += 5) if (L.bays[i + 4] === k) { all++; if (!L.taken.includes(i / 5)) free++; } return !all || free >= all * 0.2; })`), `${n.taken}/${n.bays}`);
  const stuck = await J(`(() => { const s = __story, out = [], like = { 0: ['scooter', [0.95, 0.34]], 1: ['car', [2.15, 0.9]], 2: ['car', [2.45, 0.97]] }; for (let i = 0; i < L.bays.length; i += 5) { if (L.taken.includes(i / 5)) continue; const [x, z, dx, dz, k] = L.bays.slice(i, i + 5), hit = s.drive.wheels.hits(x, z, Math.atan2(dx, -dz), like[k][1]).filter(h => h.deep > 0.12); if (hit.length) out.push([i / 5, k, hit[0].what, +hit[0].deep.toFixed(2)]); } return out; })()`);
  say('nothing stands in a free bay', !stuck.length, JSON.stringify(stuck.slice(0, 5)));
  say('one walks up to its door and into it', await J(`(() => { const s = __story, c = s.w.clubs.find(c => c.id === '${id}'), a = c.turn * Math.PI / 180, at = (u, w) => [c.x - Math.cos(a) * u + Math.sin(a) * w, c.z - Math.sin(a) * u - Math.cos(a) * w], [u, w] = c.door; let ok = 0; for (let k = 0; k <= 20; k++) if (s.open(...at(u, w - k * 0.4))) ok++; return ok; })()`).then(v => v >= 17));
  say('wheels hold there as on a street', await J(`(() => { const [x, z] = [L.bays[0], L.bays[1]]; return __story.drive.grip(x, z) >= 0.8 && __story.city.lots.at(x, z) === L; })()`));
}

/// Kuta: in on a scooter with the key held down, a ticket, a bay, out again for two thousand; without a rupiah somebody lifts the arm.
async function visit(t, { J, R, say }) {
  const put = (way, side) => R(`(() => { const s = __story, g = L.gates.find(g => g.way === '${way}'), c = L.ring.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), mx = g.x + g.ux * g.long / 2, mz = g.z + g.uz * g.long / 2; let nx = -g.uz, nz = g.ux; if ((c[0] - mx) * nx + (c[1] - mz) * nz < 0) { nx = -nx; nz = -nz; } const e = ${side}, far = e > 0 ? 7.4 : 3.8, x = mx - nx * far * e, z = mz - nz * far * e, h = Math.atan2(nx * e, -nz * e);
    s.close(); if (s.drive.riding) s.drive.park(); s.drive.fleet.delete('try'); const v = s.drive.add('try', { m: { ...structuredClone([...s.drive.fleet.values()].find(v => v.m.type === 'scooter').m), x, z, h, v: 0, roll: 0, down: false }, accent: '#2f8f86', loose: true }); s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = h; s.drive.riding = v; s.drive.moment = null; window.__try = v; window.__g = g; window.__n = [nx * e, nz * e]; window.__m = [mx, mz]; s.w.redraw(); })()`);
  const past = '((__try.m.x - __m[0]) * __n[0] + (__try.m.z - __m[1]) * __n[1])', up = '__story.city.lots.arm(__g).up';
  await put('in', 1); say('the barrier is down', await J(`${up} === 0 && __story.city.lots.boxes(__g.x, __g.z).length > 0`));
  await t.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' }); const lifts = await t.until(`${up} > 0.8`, 9000), through = await t.until(`${past} > 1.5`, 9000); await t.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
  say('it lifts for whoever comes, and hands out a ticket', lifts && await J(`__story.city.lots.ticket?.lot === 'lot_aman'`)); say('one rides in under it', through, await J(`+${past}.toFixed(1)`));
  await R('__story.drive.park()'); await t.sleep(500); say('nobody asks for money where there is a machine for it', await J('__story.city.parking.now === null'));
  say('it comes down again behind one', await t.until(`${up} < 0.05`, 9000) || await J(`(__story.s.x += __n[0] * 6, __story.s.z += __n[1] * 6, true)`) && await t.until(`${up} < 0.05`, 6000));
  const had = await J('(__story.city.lots.ticket.since -= 600, __story.bazaar.eco.balance)'); await put('out', -1); await t.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' }); const out = await t.until(`${past} > 1.5`, 12000); await t.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
  say('two thousand on the way out, and off one goes', out && await J('__story.bazaar.eco.balance') === had - 2000 && await J('__story.city.lots.ticket === null'), `${had} -> ${await J('__story.bazaar.eco.balance')}`);
  await R(`(() => { const s = __story; s.drive.park(); s.city.lots.reset(); s.city.lots.ticket = { lot: 'lot_aman', name: 'Aman Parkir', since: s.bazaar.eco.s.clock - 600, rate: L.rate }; s.bazaar.eco.s.rp = 0; })()`); await put('out', -1); await t.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' }); const held = await t.until(`__story.city.lots.held > 1.5`, 9000), shut = await J(`${past} < 0.4 && ${up} < 0.1`), hand = await t.until(`${up} > 0.8`, 14000); await t.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
  say('without a rupiah the arm holds one, and one sees it', held && shut); say('then somebody lifts it by hand, and remembers', hand && await J('__story.city.parking.s.owed >= 1')); await R('(__story.drive.park(), __story.bazaar.eco.s.rp = 300000)');
}

/// Seminyak: the valet asks what the sign says, and paying it makes nobody a fool.
async function valet(t, { J, R, say }) {
  const P = '__story.city.parking'; await R(`(() => { const s = __story, p = s.w.street.posts.find(p => p.lot), v = s.drive.add('try', { m: { ...structuredClone([...s.drive.fleet.values()].find(v => v.m.type === 'scooter').m), x: 0, z: 0, v: 0, roll: 0, down: false }, accent: '#2f8f86', loose: true }); let b = null; for (let i = 0; i < L.bays.length; i += 5) if (!L.taken.includes(i / 5) && L.bays[i + 4] === 0) b = L.bays.slice(i, i + 5); Object.assign(v.m, { x: b[0], z: b[1], h: Math.atan2(b[2], -b[3]) }); window.__p = p; window.__try = v; s.s.x = p.x + 3; s.s.z = p.z; s.city.parking.s.easy = 0; s.w.redraw(); })()`); await t.sleep(1500);
  const near = await J(`Math.hypot(__try.m.x - __p.x, __try.m.z - __p.z)`); await R(`(() => { const m = __try.m; if (${near} > 16) { m.x = __p.x + (m.x - __p.x) * 12 / ${near}; m.z = __p.z + (m.z - __p.z) * 12 / ${near}; } __story.s.x = m.x + 1; __story.s.z = m.z; void ${P}.parked(__try); })()`);
  say('the attendant comes with the price on the sign', await J(`${P}.now?.ask === L.rate.scooter && ${P}.now?.why === 'sign'`), await J(`[${P}.now?.ask, ${P}.now?.why, ${near}]`).then(JSON.stringify)); const had = await J('__story.bazaar.eco.balance'); await R(`${P}.begin()`); await t.sleep(300);
  say('there is nothing to haggle over', await J(`document.querySelectorAll('#story-talk-choices button').length === 3`)); await R(`document.querySelector('#story-talk-choices button').click()`); await t.sleep(300); say('paid as written, and no word gets round', await J('__story.bazaar.eco.balance') === had - await J('L.rate.scooter') && await J('__story.city.parking.s.easy === 0'));
}

export async function lots(root, check) {
  const only = process.env.LOTS?.split(','), t = await session({ root, mobile: false, width: 800, height: 520, scale: 1 }), R = q => t.run(q), J = async q => { const v = await R(`JSON.stringify(${q})`); return v === undefined ? v : JSON.parse(v); };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await R('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2")');
    for (const [town, id] of Object.entries(TOWNS)) {
      if (only && !only.includes(town)) continue; const kit = { R, J, say: (what, ok, detail = '') => check(`${town}: ${what}`, !!ok, detail) };
      try { await stands(t, town, id, kit); if (town === 'Kuta') await visit(t, kit); if (town === 'Seminyak') await valet(t, kit); } catch (error) { check(`${town}: gone through to the end`, false, String(error).slice(0, 300)); }
    }
    check('lots: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await lots(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
