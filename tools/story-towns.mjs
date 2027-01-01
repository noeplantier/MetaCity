// The four towns beside Canggu in the Island Story, and Sanur's two other quarters, in headless Chrome with real keys and clicks. Each opens from its own
// folder (web/data/cities) and plays with the one engine: everyone in place, its missions, a drink from whoever sells
// one, a ride, a scooter, the map, the way asked, the sea one walks into and swims in, its streets, the save. story-play.mjs runs it
// beside the quests; alone: node tools/story-towns.mjs   (two browsers, about a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';
import { streets } from './story-city.mjs';

/// What the streets of each hold at the very least, the side its open sea is on, and how far one may have to walk to a scooter (12 m).
const TOWNS = {
  Seminyak: { sea: null, least: { things: 500, parked: 250, scooters: 550, fuel: 6, under: 100 } },
  Kuta: { sea: [-1, 0], least: { things: 280, parked: 70, scooters: 230, fuel: 9, under: 10 } },
  Uluwatu: { sea: [-1, 0], least: { things: 55, parked: 20, scooters: 80, fuel: 4, under: 20 } },
  Sanur: { sea: [1, 0], ride: 70, least: { things: 70, parked: 15, scooters: 80, fuel: 2, under: 4 } },      // one starts on the promenade, where no scooter goes
  Biaung: { sea: [1, 0], least: { things: 40, parked: 8, scooters: 40, fuel: 1, under: 2 } },                  // a quarter of Sanur, with streets of its own
  Pelabuhan: { sea: [1, 0], ride: 70, least: { things: 60, parked: 10, scooters: 50, fuel: 1, under: 2 } },    // its harbour, on the island's own ground
};

async function visit(t, town, check) {
  const R = (q, ms = 20000) => { let id; return Promise.race([t.run(q), new Promise((_, no) => { id = setTimeout(() => no(new Error('the page no longer answers: ' + q.slice(0, 80))), ms); })]).finally(() => clearTimeout(id)); };
  const J = async q => JSON.parse(await R(`JSON.stringify(${q})`)), say = (what, ok, detail = '') => check(`${town}: ${what}`, ok, detail);
  const press = async (code, wait = 200) => { await t.hold(code, 40); await t.sleep(wait); }, text = q => R(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`);
  const click = async q => { const done = await R(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || b.disabled) return false; b.click(); return true; })()`); await t.sleep(120); return done; };
  const open = async () => { await t.goto(t.base + '?town=' + town); const up = await t.until('!!window.__story?.city?.streets && !document.getElementById("story").hidden', 60000); await t.sleep(300); return up; };
  const put = async (x, z, yaw = 0) => { await R(`(() => { const s = __story; s.close(); s.city.drawer.hide(); s.s.x = ${x}; s.s.z = ${z}; s.heading = s.cam.yaw = ${yaw}; s.w.redraw(); })()`); await t.sleep(300); };
  /// Two steps from someone, facing them; E speaks to them. They have a day of their own: gone or in company, one walks up again.
  const meet = async (id, speak = true) => { for (let k = 0; k < 3; k++) if (await reach(id, speak)) return true; return false; };
  const reach = async (id, speak) => {
    const at = await J(`(() => { const s = __story, n = s.npc('${id}'); n.routine = null; for (let r = 1.7; r < 3; r += 0.4) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = n.x + Math.sin(a) * r, z = n.z - Math.cos(a) * r; if (s.open(x, z)) return [x, z, Math.atan2(n.x - x, -(n.z - z))]; } return null; })()`);
    if (!at) return false;
    await put(...at); if (!speak) return true; await R('__story.drive.offer = () => null'); await t.until(`__story.near?.id === '${id}' && !document.getElementById('story-act').hidden`, 3000); await press('KeyE'); await R('delete __story.drive.offer');
    return (await R('__story.talking?.id || ""')) === id;
  };
  const pick = async words => { const ok = await R(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => b.textContent.includes(${JSON.stringify(words)})); b?.click(); return !!b; })()`); await t.sleep(100); return ok; };

  const up = await open(), placed = await J('((s) => ({ id: s.town.id, crowd: s.crowd.length, in: s.crowd.filter(n => s.open(n.x, n.z)).length, me: s.open(s.s.x, s.s.z), wet: s.crowd.filter(n => !s.coast.dry(n.x, n.z)).length }))(__story)');
  say('opens from its folder, with everyone on open ground', up && placed.id === town && placed.crowd >= 5 && placed.in === placed.crowd && placed.me && !placed.wet, JSON.stringify(placed));
  const from = await J('[__story.s.x, __story.s.z]'); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(900); await t.key('keyUp', 'KeyW', 'w');
  const to = await J('[__story.s.x, __story.s.z]'); say('one walks', Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.7, Math.hypot(to[0] - from[0], to[1] - from[1]).toFixed(1) + ' m');

  // ---- its missions, from the first word to the thanks
  const played = [], missions = await R('__story.quests.length');
  for (let i = 0; i < missions; i++) {
    const q = await J('(({ id, giver, steps }) => ({ id, giver, target: steps[1].target, midway: steps[1].type, daring: ["race", "chase", "leap", "sneak"].includes(steps[1].type), last: steps[2].type }))(__story.quest())'), met = await meet(q.giver); await press('Digit1');
    const began = await J('__story.s.step') === 1;
    const won = q.daring && await J('(__story.s.step = 2, __story.dares.reset(), __story.ui(), __story.s.step) === 2'); if (!q.daring) await put(q.target.x + 1.5, q.target.z + 1.5);      // the dare itself is won in story-dares.mjs: here it is taken on, and one comes back from it
    if (q.midway === 'photo') await press('KeyE'); const there = won || await t.until('__story.s.step === 2', 16000);
    if (q.last === 'photo') { await put(q.target.x + 1, q.target.z + 1); await press('KeyE'); } else await meet(q.giver, false);
    const done = await t.until(`__story.s.done.includes(${JSON.stringify(q.id)})`, 4000), asks = await J('document.querySelectorAll("#story-talk-choices button").length'); await press('Digit1');
    played.push(`${q.id}${met && began && there && done && asks === 2 ? '' : ' ' + JSON.stringify({ met, began, there, done, asks })}`);
  }
  say(`its ${missions} missions are played to the end`, missions >= 3 && played.every(p => !p.includes('{')) && await R(`__story.quest() === null && __story.s.done.length === ${missions}`), played.join(', '));

  // ---- something to drink, from whoever sells some here
  await R('__story.bazaar.eco.receive(400000, "essai", "reward", "essai")');
  const [vendor, good, label] = JSON.parse(await R(`import('./js/economy.js').then(({ GOODS }) => { for (const [who, shop] of Object.entries(__story.bazaar.shops)) for (const id of shop.goods) if (GOODS[id].kind === 'drink') return JSON.stringify([who, id, GOODS[id].name]); return '[]'; })`));
  const spoke = vendor && await meet(vendor); await pick('See what you sell'); await pick(label); await pick('Pay');
  const had = await J(`__story.bazaar.eco.hold(${JSON.stringify(good)})`), dry = await J('(__story.s.body.water = 40)'); await R('__story.close(); __story.near = null'); await R(`(() => { const s = __story; s.near = null; s.bazaar.use(${JSON.stringify(good)}); })()`); await t.sleep(200);
  say('one buys a drink and is less thirsty', spoke && had === 1 && await J('__story.s.body.water') > dry + 5 && await J(`__story.bazaar.eco.hold(${JSON.stringify(good)})`) === 0, `${label} from ${vendor}, ${dry} → ${Math.round(await J('__story.s.body.water'))}`);

  // ---- asking the way, and the map
  const goal = await J('Object.values(__story.town.places).find(p => p.shown.includes("talk") && p.name.split(" ").length > 1 && Math.hypot(p.x - __story.s.x, p.z - __story.s.z) > 40)');
  const asked = (await J(`__story.crowd.filter(n => Math.hypot(n.x - ${goal.x}, n.z - ${goal.z}) > 60).map(n => n.id)`)).find(id => id !== vendor); await meet(asked);
  await R(`(() => { document.getElementById('story-talk-input').value = ${JSON.stringify('Where is ' + goal.name + '?')}; document.getElementById('story-talk-say').requestSubmit(); })()`); await t.sleep(250);
  const told = await text('#story-talk-text'); say('one is told the way to a place, with a pin', await R(`__story.atlas.pin?.title === ${JSON.stringify(goal.name)}`), told); await R('__story.close()');
  await press('KeyC', 500); const map = await J('({ open: !document.getElementById("story-atlas").hidden, chips: [...document.querySelectorAll("#atlas-legend button")].filter(b => b.offsetParent).map(b => b.dataset.kind), kinds: [...new Set(__story.atlas.marks.map(m => m.kind))], places: __story.atlas.marks.filter(m => m.kind === "place").length })');
  say('the map shows its places, and filters only what is there', map.open && map.places >= 4 && map.chips.length === map.kinds.length && map.kinds.every(k => map.chips.includes(k)), JSON.stringify(map)); await press('Escape');

  // ---- a ride with a driver, then a scooter of the street
  await put(...await J('[__story.town.start.x, __story.town.start.z, __story.town.start.yaw]')); await R('__story.city.phone("go")'); await t.sleep(150);
  let fare = null, walk = 0; for (const id of await J('__story.city.aims().map(a => a.id)')) { await click(`[data-do=aim][data-v="${id}"]`); walk = await J('__story.city.drawer.page.to?.quote.moto?.walk ?? 0'); if (await click('[data-do=call][data-v=moto]')) { fare = await J('__story.city.hail.trip?.fare ?? null'); break; } }
  const sent = await t.until('!!__story.city.hail.trip?.m', 9000); await R('(() => { const m = __story.city.hail.trip?.m; if (m) m.at = Math.max(m.at, m.line.length - 8); })()'); const here = await t.until('__story.city.hail.trip?.state === "here"', 20000), dest = await J('__story.city.hail.trip?.to || null');
  await R('(() => { const s = __story, k = s.city.hail.trip?.kerb; if (!k) return; s.city.drawer.hide(); s.s.x = k.x; s.s.z = k.z; s.city.hail.begin(); })()'); await t.until('__story.city.hail.trip?.state === "ride" && __story.city.hail.trip.m.v > 1', 12000); await R('__story.city.press()'); await t.until('!__story.city.hail.trip', 20000);
  const end = await J('[__story.s.purse.log.at(-1), __story.open(__story.s.x, __story.s.z), __story.s.x, __story.s.z]');
  say('a driver comes, takes one there and is paid the fare told', sent && here && !!dest && end[0][0] === 'ride' && end[0][1] === -fare && end[1] && Math.hypot(end[2] - dest.x, end[3] - dest.z) < walk + 12, dest ? `${dest.title}, ${fare}, set down ${Math.round(Math.hypot(end[2] - dest.x, end[3] - dest.z))} m from it, ${walk} told` : `no ride: ${sent} ${here}`);
  const beside = await J(`(() => { const s = __story, m = s.drive.fleet.get('scooter1')?.m; for (const b of m ? [1.3, -1.3] : []) { const x = m.x + Math.cos(m.h) * b, z = m.z + Math.sin(m.h) * b; if (s.open(x, z)) { s.close(); s.s.x = x; s.s.z = z; s.cam.yaw = s.heading = m.h; s.w.redraw(); return [Math.hypot(m.x - s.town.start.x, m.z - s.town.start.z), s.w.solid(m.x, m.z)]; } } return null; })()`); await t.sleep(400);
  const drawn = await R('(m => !!m && __story.stage.rides.list.some(v => Math.hypot(v.x - m.x, v.z - m.z) < 0.1))(__story.drive.fleet.get("scooter1")?.m)');
  await press('KeyE'); await t.until('!__story.drive.moment && !!__story.drive.riding', 6000); const seat = await J('(m => m ? [m.x, m.z] : null)(__story.drive.riding?.m)'), mine = await J('__story.drive.riding?.id || null');
  await t.key('keyDown', 'KeyW', 'w'); const rode = !!seat && await t.until(`!!__story.drive.riding && Math.hypot(__story.drive.riding.m.x - ${seat?.[0]}, __story.drive.riding.m.z - ${seat?.[1]}) > 2`, 6000); await t.key('keyUp', 'KeyW', 'w'); await press('KeyE'); const off = await t.until('!__story.drive.riding', 6000);
  say('a scooter stands near where one starts; one rides it and gets off on open ground', !!beside && beside[0] < (TOWNS[town].ride || 12) && !beside[1] && drawn && mine === 'scooter1' && rode && off && await R('__story.open(__story.s.x, __story.s.z)'), JSON.stringify([beside, drawn, mine, rode, off]));

  // ---- the sea is on its side; one walks into it, and swims where it is deep
  const { sea, least } = TOWNS[town];
  if (sea) {
    const shore = await J(`(() => { const s = __story, c = s.coast, A = s.town.area; let best = null; for (let x = A.minX + 6; x < A.maxX - 6; x += 3) for (let z = A.minZ + 6; z < A.maxZ - 6; z += 3) { const off = c.off(x, z); if (off > -c.surf - 6 && off < -c.surf - 2 && s.open(x, z)) { const d = Math.hypot(x - s.town.start.x, z - s.town.start.z); if (!best || d < best[3]) best = [x, z, c.seaward(x, z), d, off]; } } return best; })()`);
    if (shore) await put(shore[0], shore[1], shore[2]); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(2600); await t.key('keyUp', 'KeyW', 'w');
    const wet = await J('({ off: __story.coast.off(__story.s.x, __story.s.z), others: __story.open(__story.s.x, __story.s.z), side: __story.coast.open })');
    if (await J('!!__story.w.sheer')) {                     // a cliff: one stops at its edge, and goes down and up again where there is a way
      const high = await J('__story.w.ground(__story.s.x, __story.s.z)'), act = 'document.getElementById("story-act")';
      say('the sea is on its side, below a cliff nobody walks off', !!shore && high > 6 && wet.off < 0 && Math.sign(wet.side[0]) === sea[0], JSON.stringify([shore, wet, high]));
      const stairs = await J('(({ x, z }) => [x, z])(__story.town.places.escalier)'), steps = [];
      await put(stairs[0], stairs[1], -Math.PI / 2); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(1500); await t.key('keyUp', 'KeyW', 'w');
      for (const words of ['Go down the stairs', 'Go up the stairs']) {
        const offered = await t.until(`!${act}.hidden && ${act}.textContent.includes(${JSON.stringify(words)})`, 5000); await press('KeyE', 1100); steps.push([!!offered, await J('Math.round(__story.w.ground(__story.s.x, __story.s.z))'), await R('__story.free(__story.s.x, __story.s.z)')]);
        await R('(() => { const s = __story; s.heading = s.cam.yaw = Math.PI / 2; s.w.redraw(); })()'); await t.sleep(300);
      }
      say('one takes the stairs down to the water and up again', steps[0][0] && steps[0][1] < 2 && steps[0][2] && steps[1][0] && steps[1][1] > 15 && steps[1][2], JSON.stringify([stairs, steps]));
      const deck = await J('(({ x, z }) => [x, z])(__story.town.scene.props.find(p => p.model === "cliff_deck"))'); await put(deck[0] + 4, deck[1], -Math.PI / 2); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(5000); await t.key('keyUp', 'KeyW', 'w');
      const at = await J('[__story.s.x, __story.w.ground(__story.s.x, __story.s.z), __story.w.deck(__story.s.x, __story.s.z)]'); say('one walks out on the terrace, as far as its rail', at[2] && at[0] < deck[0] + 1.6 && at[0] > deck[0] - 2.2 && at[1] > 15, JSON.stringify([deck, at]));
      const rode = await J('__story.surfers.people.map(p => p.does)'); say('surfers are out below', rode.length >= 5, rode.join(' ')); if (shore) await put(shore[0], shore[1], shore[2]);
    } else say('the sea is on its side, and one walks into it', !!shore && wet.off > shore[4] + 1 && Math.sign(wet.side[0]) === sea[0], JSON.stringify([shore, wet]));
    const swum = await J(`(() => { const s = __story, { x: x0, z: z0 } = s.s; for (let r = 0; r < 260; r += 3) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = x0 + Math.sin(a) * r, z = z0 - Math.cos(a) * r; if (s.roam.depth(x, z) > 1.26 && s.free(x, z)) { s.s.x = x; s.s.z = z; s.w.redraw(); return { r, deep: s.roam.depth(x, z), others: s.open(x, z) }; } } return null; })()`);
    const lies = await t.until('__story.roam.swims', 6000);
    say('where it is deep one swims, and nobody else goes there', !!swum && !swum.others && !!lies, JSON.stringify([swum, !!lies]));
    if (shore) await put(shore[0], shore[1], shore[2]);
  } else say('no sea in what is built of it yet', await R('__story.coast.off(0, 0) === -Infinity && __story.coast.dry(0, 0)'));

  await streets((name, ok, detail) => check(name, ok, detail), { R }, `${town} streets`, least);
  await R('__story.save()');
}

/// `STORY_TOWNS=Sanur,Biaung`: only those, to go over a failure alone.
export async function towns(root, check) {
  const only = process.env.STORY_TOWNS?.split(',');
  const pair = async (...all) => {
    const names = all.filter(n => !only || only.includes(n)); if (!names.length) return;
    const t = await session({ root, mobile: false, width: 800, height: 520, scale: 1 });
    try {
      await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2")');
      for (const name of names) await visit(t, name, check);
      const kept = JSON.parse(await t.run('JSON.stringify(Object.entries(JSON.parse(localStorage.getItem("mc-story-v2")).towns).filter(([, s]) => s.done).map(([id, s]) => [id, s.done.length]))'));
      check(`${names.join(' and ')}: each keeps its own story in the save`, JSON.stringify(kept.map(([n]) => n).sort()) === JSON.stringify([...names].sort()) && kept.every(([, done]) => done >= 3), JSON.stringify(kept));
      check(`${names.join(' and ')}: no page errors`, !t.errors.length, t.errors.join(' | '));
    } finally { await t.close(); }
  };
  for (const h of await Promise.allSettled([pair('Seminyak', 'Kuta', 'Pelabuhan'), pair('Uluwatu', 'Sanur', 'Biaung')])) if (h.status === 'rejected') check('the towns were visited to the end', false, String(h.reason));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await towns(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
