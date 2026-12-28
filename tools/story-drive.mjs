// The vehicles of the Island Story in headless Chrome, played with real keys: getting on and off each of the six, where they
// are left, their fuel, the temple's ground, the people in the way. story-play.mjs runs it beside the quests;
// alone: node tools/story-drive.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const SIDE = { scooter: 0.36, bike: 0.3, car: 0.92, minibus: 0.86 }, TAIL = { jukung: 3.7, speedboat: 2.7 };

export async function drives(root, check) {
  const t = await session({ root, mobile: false, width: 800, height: 520, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, d = s.drive; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async code => { await t.key('keyDown', code); await t.key('keyUp', code); };
  const open = async () => { await t.goto(t.base + ''); await t.until('!!window.__story && !!__story.stage?.ready', 90000); await t.sleep(500); };
  const button = () => t.run('document.getElementById("story-act").hidden ? "" : document.getElementById("story-act").querySelector("span").textContent');
  const riding = () => S('d.riding && !d.moment ? d.riding.id : null');
  const stand = (id, away) => S(`(() => {
    const v = d.fleet.get('${id}') || d.lots.find(l => l.id === '${id}'), m = v.m || d.lotMachine(v), side = ${JSON.stringify(SIDE)}[m.type], tail = ${JSON.stringify(TAIL)}[m.type];
    for (const [a, b] of tail ? [[-tail - ${away}, 0]] : [[0, side + ${away}], [0, -side - ${away}]]) {
      const x = m.x + Math.sin(m.h) * a + Math.cos(m.h) * b, z = m.z - Math.cos(m.h) * a + Math.sin(m.h) * b;
      if (s.open(x, z)) { s.s.x = x; s.s.z = z; s.cam.yaw = s.heading = m.h; s.w.redraw(); return true; }
    }
    return false;
  })()`);
  // on it again first if the last run ended against a wall: at speed one comes off (story-accident.mjs)
  const put = (id, x, z, h, v = 0) => S(`(() => { const o = d.fleet.get('${id}'); if (d.riding !== o) { s.accident.reset(); s.drunk.down = null; d.moment = null; d.riding = o; } return Object.assign(o.m, { x: ${x}, z: ${z}, h: ${h}, v: ${v}, stun: 0, roll: 0, y: 0, down: false, fell: false, struck: null }) && 1; })()`);
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(500);
    await t.run('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2")');
    await open();
    const cast = await S(`(() => {
      const near = l => { const m = d.lotMachine(l); return Math.hypot(m.x + 522, m.z - 40); };
      const room = l => { const m = d.lotMachine(l); return [0.6, 1.2, 1.8, 2.4, 3].every(q => { const x = m.x + Math.sin(m.h) * q, z = m.z - Math.cos(m.h) * q; return !d.wheels.hits(x, z, m.h, [2.25, 0.92], d.wheels.others(x, z).filter(o => o.key !== l)).length; }); };
      const lot = d.lots.filter(l => d.lotMachine(l).type === 'car' && near(l) < 900).sort((a, b) => near(a) - near(b)).find(room) /* one parked nose to a wall can only back out */, of = type => [...d.fleet.values()].find(v => v.prop && v.m.type === type && Math.hypot(v.m.x + 524.6, v.m.z - 26.4) < (type === 'scooter' ? 1 : 1e9)).id;
      return { bike: 'bike1', scooter: of('scooter'), minibus: of('minibus'), car: lot.id, jukung: 'jukung', speedboat: 'speedboat' };
    })()`);
    const left = {};
    for (const [type, id] of Object.entries(cast)) {
      await stand(id, 3); await t.sleep(250);
      const far = await S('d.offer()?.v.id === ' + JSON.stringify(id));
      const beside = await stand(id, type === 'minibus' ? 1.5 : 1); await t.sleep(300);
      const label = await button();
      await S('(window.__rose = false, window.__watch = setInterval(() => { if (d.moment) window.__rose = true; }, 10), 1)');      // getting on is short: watched in the page, not from here
      await press('KeyE'); await t.sleep(200);
      await t.until('!__story.drive.moment && !!__story.drive.riding', 6000);
      const rising = await S('(clearInterval(window.__watch), window.__rose)'), on = await riding(), from = await S('[d.riding?.m.x, d.riding?.m.z]');
      await t.key('keyDown', 'KeyW', 'w'); await t.sleep(type in TAIL ? 2600 : 1500);
      await t.until(`!__story.drive.riding || Math.hypot(__story.drive.riding.m.x - ${from[0]}, __story.drive.riding.m.z - ${from[1]}) > 1.1`, 6000);     // a busy computer plays slower
      await t.key('keyUp', 'KeyW', 'w');
      const m = await S('d.riding && (({ x, z, v, fuel }) => ({ x, z, v, fuel }))(d.riding.m)'), went = m ? Math.hypot(m.x - from[0], m.z - from[1]) : 0;
      check(`${type}: offered within 2 m only, taken with E, it drives`, !far && beside && label.startsWith('Take') && rising && on === id && went > 1, JSON.stringify([label, on, +went.toFixed(1), far, beside, rising]));
      if (type === 'car') check('the car taken has left the traffic', await S(`d.lots.find(l => l.id === '${id}').item.free === true && !d.lots.find(l => l.id === '${id}').item.cruise`));
      if (type in TAIL) await S(`(() => { const m = d.riding.m; m.x += 6; m.v = 0; m.u = 0; return 1; })()`);        // back towards the beach: one gets off a boat there
      await press('KeyE'); await t.until('!__story.drive.riding', 6000); await t.sleep(200);
      left[id] = await S(`(({ x, z, h, fuel }) => [x, z, h, fuel])(d.fleet.get('${id}').m)`);
      const feet = await S('[!d.riding, s.open(s.s.x, s.s.z), Math.hypot(s.s.x - d.fleet.get("' + id + '").m.x, s.s.z - d.fleet.get("' + id + '").m.z)]');
      check(`${type}: got off onto free ground beside it`, feet[0] && feet[1] && feet[2] < 9, JSON.stringify(feet));
    }
    await t.run('__story.save()');
    await open();
    const kept = await S(`Object.fromEntries(${JSON.stringify(Object.values(cast))}.map(id => [id, d.fleet.get(id) ? (({ x, z, h, fuel }) => [x, z, h, fuel])(d.fleet.get(id).m) : null]))`);
    check('all six stand where they were left after a reload, with their fuel', Object.keys(left).every(id => kept[id] && left[id].every((v, i) => Math.abs(v - kept[id][i]) < 0.02)), JSON.stringify(kept));
    check('the engines have burnt fuel, the bicycle none', left[cast.scooter][3] < 5 && left[cast.car][3] < 40 && left[cast.speedboat][3] < 60 && left[cast.bike][3] === 0);

    // ---- on the scooter: saved while riding, the camera, the handlebars
    await stand(cast.scooter, 1); await t.sleep(300); await press('KeyE'); await t.sleep(1000);
    await t.run('__story.save()'); await open();
    check('a save made while riding comes back on the vehicle', await riding() === cast.scooter);
    const reach = () => S('(() => { s.follow(); return Math.hypot(s.pose.eye[0] - s.s.x, s.pose.eye[2] - s.s.z); })()');
    await put(cast.scooter, -522, 40, -0.82, 0); await t.sleep(300);
    const [slow, fast] = await S('(() => { const at = v => { d.riding.m.v = v; s.follow(); return Math.hypot(s.pose.eye[0] - s.s.x, s.pose.eye[2] - s.s.z); }, far = [at(0), at(14)]; d.riding.m.v = 0; return far; })()');      // in one go: at 14 m/s it would be elsewhere by the next question
    check('the camera steps back with speed', fast > slow + 1.5, `${slow.toFixed(1)} m then ${fast.toFixed(1)} m`);
    await press('KeyV'); await t.sleep(200);
    check('the handlebar view sits on the scooter', await reach() < 1.2 && await S('s.actors()[0].hidden === true'));
    await press('KeyV');

    // ---- the temple's ground, from three sides and at speed
    let worst = Infinity, talked = false;
    for (const [x, z, h] of [[-540, 30, 0], [-540, -10, Math.PI], [-558, 10, Math.PI / 2]]) {
      await put(cast.scooter, x, z, h, 12);
      await t.key('keyDown', 'KeyW', 'w');
      for (let i = 0; i < 12; i++) { await t.sleep(150); worst = Math.min(worst, await S('Math.min(d.temple(s.s.x, s.s.z), d.temple(s.s.x + Math.sin(s.heading) * 0.89, s.s.z - Math.cos(s.heading) * 0.89))')); talked ||= await t.run('!document.getElementById("story-talk").hidden && document.getElementById("story-talk-text").textContent.includes("temple")'); }
      await t.key('keyUp', 'KeyW', 'w');
    }
    check('no vehicle enters the temple, and someone says why', worst > 0 && talked, `closest ${worst.toFixed(2)} m, said ${talked}`);

    // ---- people in the way step aside or are knocked aside; wheels never go through anybody (the body, not where they usually stand)
    let deepest = Infinity, aside = 0; const met = [];
    for (const id of ['wayan', 'putu', 'made']) {
      const spot = await S(`(() => { const n = s.npc('${id}'); for (let k = 0; k < 16; k++) { const h = k * Math.PI / 8, x = n.x - Math.sin(h) * 11, z = n.z + Math.cos(h) * 11; let ok = true; for (let q = 0; q < 14; q += 0.5) ok &&= !s.solidAt(x + Math.sin(h) * q, 0.4, z - Math.cos(h) * q) && !d.bump(x + Math.sin(h) * q, z - Math.cos(h) * q, 0.1); if (ok) return [x, z, h, n.x, n.z]; } return null; })()`);
      if (!spot) continue;
      await put(cast.scooter, spot[0], spot[1], spot[2], 11);
      await t.key('keyDown', 'KeyW', 'w');
      for (let i = 0; i < 20; i++) { await t.sleep(100); const [gap, moved, hit] = await S(`(() => {
        const b = s.bodies.list.find(b => b.id === '${id}'), m = d.fleet.get('${cast.scooter}').m; if (!b) return [9, 0, false];
        const dx = b.x - m.x, dz = b.z - m.z, sin = Math.sin(m.h), cos = Math.cos(m.h), along = Math.max(0, Math.abs(dx * sin - dz * cos) - 0.92), across = Math.max(0, Math.abs(dx * cos + dz * sin) - 0.34);
        return [Math.hypot(along, across) - b.r, Math.hypot(b.x - ${spot[3]}, b.z - ${spot[4]}), !!b.o.down];
      })()`); deepest = Math.min(deepest, gap); aside = Math.max(aside, moved); if (hit && !met.includes(id)) met.push(id); }
      await t.key('keyUp', 'KeyW', 'w');
    }
    check('people step aside or are knocked aside, wheels never go through them', deepest > -0.12 && aside > 0.3, `closest ${deepest.toFixed(2)} m from the body, moved ${aside.toFixed(2)} m, knocked: ${met.join(' ') || 'nobody'}`);

    // ---- the tank, then everything back in its place
    await put(cast.scooter, -522, 40, -0.82, 0); await S('(d.riding.m.fuel = 0, 1)');
    await t.key('keyDown', 'KeyW', 'w'); await t.sleep(1200); await t.key('keyUp', 'KeyW', 'w');
    check('an empty tank only lets one push', await S('d.riding.m.v') < 1.5 && await t.run('document.getElementById("story-toast").textContent').then(x => x.startsWith('Out of petrol')));
    await t.run('__story.reset()');
    check('starting again puts every vehicle back, full', await S(`!d.riding && [...d.fleet.values()].every(v => v.m.x === v.home[0] && v.m.z === v.home[1]) && d.dump() === null`));
    check('driving: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await drives(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
