// The visitor's body and the gym in the Island Story, in headless Chrome with real keys and clicks: hunger, thirst, breath,
// a pass, sets at the machines, rest, a night, and the figure that changes with training.
// story-play.mjs runs it beside the quests; alone: node tools/story-life.mjs   (two browsers, under a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

async function visit(root, check, name, mobile, play) {
  const t = await session(mobile ? { root, mobile: true } : { root, mobile: false, width: 900, height: 560, scale: 1 });
  // a page that hangs answers nothing: say so instead of waiting for ever
  const R = (q, ms = 20000) => { let id; return Promise.race([t.run(q), new Promise((_, no) => { id = setTimeout(() => no(new Error('the page no longer answers: ' + q.slice(0, 80))), ms); })]).finally(() => clearTimeout(id)); };
  const J = async q => JSON.parse(await R(`JSON.stringify(${q} ?? null)`));
  const click = async q => { const done = await R(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || b.disabled) return false; b.click(); return true; })()`); await t.sleep(200); return done; };
  const at = async (x, z, yaw = 0) => { await R(`(() => { const s = __story; s.close(); s.city.drawer.hide(); s.s.x = ${x}; s.s.z = ${z}; s.heading = s.cam.yaw = ${yaw}; s.keys.clear(); return 1; })()`); await t.sleep(350); };
  const E = async () => { await t.hold('KeyE', 40); await t.sleep(250); };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300);
    await R('Object.keys(localStorage).filter(k => k.startsWith("mc-story")).forEach(k => localStorage.removeItem(k))');
    await t.goto(t.base + '?town=Canggu');
    check(`${name}: the town and its gym are there`, await t.until('!!window.__story?.stage?.ready && !!window.__story.lives && !!window.__story.city?.gym', 60000));
    await t.sleep(300);
    await play({ t, R, J, click, at, E, text: q => R(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`), body: () => J('__story.s.body') });
    check(`${name}: no page errors`, !t.errors.length, t.errors.join(' | '));
  } finally { await t.close(); }
}

/// Clears the machine `id` of whoever is on it, and walks up to it.
const clear = id => `(async () => { const s = __story, st = s.town.gym.stations.find(g => g.id === '${id}'); for (const p of s.lives.people) if (p.spot?.gear === st.id || Math.hypot(p.b.x - st.x, p.b.z - st.z) < 1.6) { p.spot = p.spot0 = p.plan = null; p.seated = 0; p.mode = 'do'; p.act = 'idle'; p.until = 1e9; p.b.x = -735; p.b.z = 236; } return { x: st.x, z: st.z, face: st.face }; })()`;

const gym = check => async ({ t, R, J, click, at, E, text, body }) => {
  await t.hold('KeyJ', 40); await t.sleep(250);
  check('life: the page on the body opens on its key, with seven lines', (await text('#town-title')) === 'Your body' && await R('document.querySelectorAll("#town-scroll .body-rows li").length') === 7);
  await t.hold('KeyJ', 40); await t.sleep(200); check('life: and closes on it', await R('document.getElementById("story-town").hidden'));
  check('life: five rings on the card', await R('document.querySelectorAll("#story-vitals span").length') === 5, await R('document.getElementById("story-vitals").getAttribute("aria-label")'));

  // no pass, no bar: then one is bought at the desk
  const bench = JSON.parse(await R(`${clear('bench1')}.then(JSON.stringify)`));
  await at(bench.x + 1, bench.z, 0); const offer = await text('#story-act span'); await E();
  check('life: without a pass one is sent to the desk', offer.length > 3 && !(await R('!!__story.city.gym.now')), offer);
  await R('(() => { const d = __story.city.places.sport; __story.close(); __story.s.x = d.x; __story.s.z = d.z; return 1; })()'); await t.sleep(350);
  const desk = await text('#story-act span'); await E(); const purse = await J('__story.s.purse.rp'); await click('[data-do=pass][data-v=jour]');
  check('life: the day pass is paid and written in the wallet', await J('__story.s.purse.rp') === purse - 45000 && await J('__story.s.purse.log.at(-1)[0]') === 'gym' && await R('__story.city.gym.member'), desk);

  await click('#town-foot [data-do=talk], #story-town [data-do=talk]'); await t.sleep(300); check('life: one can also talk with whoever keeps the desk', /host of the gym|Gita/i.test(await text('#story-talk'))); await R('__story.close(), 1');

  // a set of three on the bench, on the beat
  await R(`${clear('bench1')}.then(() => 1)`); await at(bench.x + 1, bench.z, 0); const lie = await text('#story-act span'); await E();
  check('life: one lies down under the bar', await t.until('__story.city.gym.now?.in >= 1 && __story.city.gym.now.lay >= 1', 6000) && await R('__story.city.actors !== undefined && !document.getElementById("story-gym").hidden'), lie);
  const kg = await R('__story.city.gym.now.kg'); await click('[data-gym=more]'); const more = await R('__story.city.gym.now.kg'); await click('[data-gym=less]');
  check('life: the load goes up and down', more > kg && await R('__story.city.gym.now.kg') === kg, `${kg}, then ${more} kg`);
  const before = await body(), built = await R('__story.playerTone.shape.muscle');
  for (let i = 0; i < 3; i++) { await t.until('!__story.city.gym.now.rep', 5000); await t.hold('KeyE', 40); await t.until('!!__story.city.gym.now.rep', 1500); if (!i) check('life: the bar is in the hands', /^bar_/.test(await R('__story.city.gym.body3d().hold || ""'))); }
  check('life: a set ends by itself after a moment', await t.until('!__story.city.gym.now.set', 12000));
  const after = await body();
  check('life: the set is in the book, and it was felt', after.book.length === 1 && after.book[0].ex === 'bench' && after.book[0].n === 3 && after.book[0].kg === kg && after.energy < before.energy && after.who.komang.lift > before.who.komang.lift, JSON.stringify(after.book));
  check('life: nothing has changed on the outside after one set', await R('__story.playerTone.shape.muscle') === built, String(built));
  await t.hold('Escape', 40); check('life: Escape puts one back on one’s feet, on clear ground', await t.until('!__story.city.gym.now', 5000) && await R('__story.open(__story.s.x, __story.s.z) && document.getElementById("story-gym").hidden'));

  // the belt
  const run = JSON.parse(await R(`${clear('run1')}.then(JSON.stringify)`));
  await R(`(() => { const s = __story, o = s.city.gym; s.s.x = ${run.x}; s.s.z = ${run.z}; o.begin({ at: { ...${JSON.stringify(run)}, ...(o.offer()?.at || {}) } }); return 1; })()`);
  await t.until('__story.city.gym.now?.in >= 1', 5000); await E(); const breath = (await body()).energy; await t.sleep(2600);
  const belt = await body(); check('life: the belt runs, and takes one’s breath', belt.energy < breath && await R('["run", "walk"].includes(__story.city.gym.body3d().state)'), `${breath.toFixed(0)}, then ${belt.energy.toFixed(0)}`);
  await t.until('__story.city.gym.now?.set?.s > 6.2', 9000); await R('__story.city.gym.leave()'); check('life: and the metres are written down', await t.until('!__story.city.gym.now', 6000) && (await body()).book.some(l => l.ex === 'run' && l.m > 6));

  // every machine takes one and gives one back
  for (const id of ['dead', 'pull', 'legs', 'bells2', 'mat2']) {
    const s = JSON.parse(await R(`${clear(id)}.then(JSON.stringify)`)); await at(s.x, s.z, s.face);
    await R(`(() => { __story.city.gym.begin({ at: __story.town.gym.stations.find(g => g.id === '${id}') }); return 1; })()`);
    const on = await t.until('__story.city.gym.now?.in >= 1', 5000); await t.until('(__story.city.gym.now?.lay ?? 1) >= 1', 3000); await t.hold('KeyE', 40); const lifts = await t.until('!!__story.city.gym.now?.rep || __story.city.gym.now?.set?.n > 0', 6000);
    await R('__story.city.gym.leave()'); const off = await t.until('!__story.city.gym.now', 7000);
    check(`life: ${id}: on, one movement, off again`, on && lifts && off && await R('__story.open(__story.s.x, __story.s.z)'));
  }
};

const days = check => async ({ t, R, J, click, at, E, text, body }) => {
  // running takes the breath, and an empty chest walks
  await at(-742, 226, 3.14); await R('(() => { Object.assign(__story.s.body, { energy: 1.5 }); return 1; })()');
  await R('__story.keys.add("ArrowUp"), __story.keys.add("ShiftLeft"), 1'); const spent = await t.until('__story.s.body.winded', 6000); await t.sleep(700);
  check('life: out of breath, one walks', spent && await R('!__story.body.gait().run && __story.speed < 3'), String(await R('__story.speed'))); await R('__story.keys.clear(), 1');
  check('life: and the chest heaves', await R('__story.body.breath.deep') > 0.4);

  await at(-706, 217); await R('__story.body.sit()'); await t.until('__story.body.pause?.f >= 1', 4000); const tired = (await body()).tired; await t.sleep(1500);
  check('life: sitting down gives strength back', (await body()).tired < tired && (await text('#story-act span')) === 'Stand up'); await E(); check('life: and one gets up', await t.until('!__story.body.pause', 4000));

  // thirst is told, seen, and quenched
  await R('(() => { Object.assign(__story.s.body, { water: 5, food: 60, health: 90 }); __story.s.purse.items.air = 1; __story.s.purse.items.nasi = 1; return 1; })()');
  check('life: thirst is told on the card', await t.until('/drink/i.test(document.getElementById("story-need").textContent) && !document.getElementById("story-need").hidden', 3000), await text('#story-need'));
  check('life: and seen at the edges of the picture', await R('+document.getElementById("story-veil").style.getPropertyValue("--weak") > 0.3'));
  await R('__story.bazaar.use("air")'); await t.sleep(200); check('life: a bottle of water quenches it', (await body()).water > 50);
  const food = (await body()).food; await R('__story.bazaar.use("nasi")'); await t.sleep(200); check('life: a plate feeds', (await body()).food > food + 20);

  // training for weeks, then the figure
  await R('(() => { const f = __story.body.f; f.muscle += 30; f.fat -= 10; return 1; })()');
  check('life: weeks of training show on the figure', await t.until('__story.playerTone.shape.muscle > 0.5', 3000), JSON.stringify(await J('__story.playerTone.shape')));
  await t.sleep(700); await R('(() => { const d = __story.city.drawer; __story.body.toggle(); d.page.tab = "shape"; d.draw(); return 1; })()'); check('life: and in the page', /\+\d/.test(await text('[data-v=muscle]')), await text('[data-v=muscle]')); await t.hold('Escape', 40);

  // a night
  await R('(() => { const s = __story; s.s.body.tired = 82; s.mood = "evening"; s.paintSky(); return 1; })()'); await R('__story.body.bed()'); const slept = await t.until('!__story.body.night', 6000), night = await body();
  check('life: a night’s sleep, and it is morning', slept && night.tired < 10 && night.slept > 700 && await R('__story.sky') === 'day' && await R('__story.open(__story.s.x, __story.s.z)'));

  // nothing left: looked after, and the save keeps the body
  await R('(() => { Object.assign(__story.s.body, { health: 0, water: 0 }); return 1; })()');
  check('life: one is warned before one drops', await t.until('__story.body.dizzy > 0 && /swimming/.test(document.getElementById("story-toast").textContent)', 4000) && !await R('!!__story.drunk.down')); await R('__story.body.dizzy = 44.5, 1'); await t.until('__story.s.body.health > 30 && !__story.drunk.down', 9000);
  check('life: one who collapses is looked after', (await body()).health > 30 && /Easy now/.test(await text('#story-talk'))); await R('__story.close(), __story.save(), 1');
  const kept = await body(); await t.goto(t.base + '?town=Canggu'); await t.until('!!window.__story?.city?.gym && !!window.__story.stage?.ready', 60000); const back = await body();
  check('life: the body is in the save', Math.abs(back.who.komang.muscle - kept.who.komang.muscle) < 0.2 && Math.abs(back.slept - kept.slept) < 1 && await R('__story.playerTone.shape.muscle') > 0.5);
  await t.goto(t.base + 'assets/LICENSES.txt'); await R(`(() => { const k = 'mc-story-v2', v = JSON.parse(localStorage.getItem(k)); delete v.towns.Bali.body; localStorage.setItem(k, JSON.stringify(v)); return 1; })()`).catch(() => {});
  await t.goto(t.base + '?town=Canggu'); await t.until('!!window.__story?.city?.gym', 60000); check('life: a save from before the body starts fit', (await body()).health === 100 && (await body()).book.length === 0);
};

const phone = check => async ({ t, R, J, at, text }) => {
  await at(-700, 217); await R(`${clear('dead')}.then(() => { __story.s.body.pass = 1e8; __story.city.gym.begin({ at: __story.town.gym.stations.find(g => g.id === 'dead') }); return 1; })`); await t.until('__story.city.gym.now?.in >= 1', 5000); await t.sleep(400);
  const box = await J('(() => { const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, all = [...document.querySelectorAll("#story-gym button")].map(b => b.getBoundingClientRect()); return { gym: r("story-gym"), act: r("story-act"), hud: r("story-hud"), w: innerWidth, h: innerHeight, small: all.filter(b => b.width < 32 || b.height < 32).length }; })()');
  const apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
  check('life: on a phone the exercise card fits, clear of the button and of the card above', box.gym[0] >= 0 && box.gym[2] <= box.w && box.gym[3] <= box.h && apart(box.gym, box.act) && apart(box.gym, box.hud) && box.small === 0, JSON.stringify(box));
  check('life: on a phone the thumbstick steps aside', await R('getComputedStyle(document.getElementById("sticks")).visibility') === 'hidden', await text('#story-act span'));
};

export async function life(root, check) {
  const held = await Promise.allSettled([visit(root, check, 'gym', false, gym(check)), visit(root, check, 'days', false, days(check)).then(() => visit(root, check, 'phone', true, phone(check)))]);
  for (const h of held) if (h.status === 'rejected') check('the body was looked after to the end', false, String(h.reason));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await life(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
