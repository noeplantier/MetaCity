// Pantai Biaung in the Island Story, Sanur's other quarter, in headless Chrome with real keys and clicks: the black beach and its
// waves, the people of put.in and its tables, and the road to Sanur and back, on which one keeps one life. The missions, the streets
// and the map are played by story-towns.mjs; alone: node tools/story-biaung.mjs   (three browsers, about a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// Who keeps put.in and who is always there.
const HOUSE = { olin: 'Olin', okap: 'Oka', redo: 'Redo' }, REGULARS = { noe: 'Noé', elsa: 'Elsa', tomas: 'Tomas', marijeanne: 'Marijeanne', pakde: 'Pakde', mangku: 'Pak Mangku' };

/// One browser in Biaung, with a purse, and short ways to act and to ask.
async function visit(root, check, part, play, town = 'Biaung') {
  const t = await session({ root, mobile: false, width: 700, height: 460, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, d = s.drive, eco = s.bazaar.eco; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (code, wait = 200) => { await t.hold(code, 40); await t.sleep(wait); };
  const ready = async () => { const up = await t.until('!!window.__story?.city?.streets && !!__story.stage?.ready && !__story.away && !document.getElementById("story").hidden', 60000); await t.sleep(400); return up; };
  const open = async (id = town) => { await t.goto(t.base + '?town=' + id); return ready(); };
  const put = async (x, z, h = 0) => { await S(`(s.close(), s.city.drawer.hide(), s.s.x = ${x}, s.s.z = ${z}, s.heading = s.cam.yaw = ${h}, s.w.redraw(), 1)`); await t.sleep(350); };
  const button = () => t.run('document.getElementById("story-act").hidden ? "" : document.getElementById("story-act").querySelector("span").textContent');
  const panel = () => t.run('document.getElementById("story-talk").hidden ? "" : document.getElementById("story-talk").innerText');
  const say = (what, ok, detail = '') => check('Biaung: ' + what, ok, typeof detail === 'string' ? detail : JSON.stringify(detail));
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    say(`${part}: opens`, await open());
    await play({ t, S, press, open, ready, put, button, panel, say });
    say(`${part}: no page errors`, !t.errors.length && !t.logs.some(l => /^error/.test(l)), [...t.errors, ...t.logs.filter(l => /^error/.test(l))].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

/// The black sand, the waves that break on it, the shrine, the line, the kite, and who is about.
const beach = async ({ t, S, press, put, button, say }) => {
  const dawn = await S('({ sky: s.sky, hour: s.hour, sand: s.town.coast.tone, breaks: s.coast.breaks, waves: s.stage.breakers?.pieces.length || 0, sea: s.coast.seaward(s.s.x, s.s.z) })');
  say('one arrives at dawn on black sand, the waves of an open sea to the south-east', dawn.sky === 'golden' && dawn.hour === 'dawn' && parseInt(dawn.sand.slice(1, 3), 16) < 90 && dawn.breaks > 20 && dawn.waves > 3 && dawn.sea > 1.6 && dawn.sea < 3, dawn);
  const about = await S('s.lives.people.map(p => ({ id: p.id, dry: s.coast.dry(p.b.x, p.b.z), act: p.act }))');
  say('everyone who lives here has a day of their own, and nobody stands in the sea', about.length === await S('s.town.npcs.length + s.town.regulars.length') && about.every(p => p.dry), about.filter(p => !p.dry));

  const P = id => S(`s.town.places['${id}']`), altar = await P('autel');
  await put(altar.x, altar.z, altar.yaw); say('an offering may be laid at the shrine of the beach', await button() === 'Lay a canang', await button());
  const rod = await P('peche'); await put(rod.x, rod.z, 2.7); say('there one may fish', await button() === 'Fish with a line', await button()); await press('KeyE');
  const float = await S('s.play.now?.id === "fish" && [s.coast.off(s.play.now.float.x, s.play.now.float.z), s.w.sea(s.play.now.float.x, s.play.now.float.z)]'); say('the line is cast past the foam', float && float[0] > 0 && float[1], float);
  await press('KeyE'); await S('(s.play.stop(), 1)');
  const field = await P('cerfs'); await put(field.x, field.z, 2.7); say('and fly a kite, like the children of the field', await button() === 'Fly the kite', await button()); await press('KeyE'); say('it goes up', await t.until('__story.play.now?.id === "kite"', 3000)); await S('(s.play.stop(), 1)');

  // a telephone takes the 3D away from a page left for another, and gives it back: the dawn, the waves, the plants and the walkers come back too
  const whole = () => t.run('(() => { const r = __renderer(), s = __story, black = r.gl.getAttachedShaders(r.programs.ground.program).some(k => r.gl.getShaderSource(k).includes("#define SURF 1")); let plants = 0; for (const c of r.wild.cells.values()) plants += c.length; return JSON.stringify([r.scene.low, r.scene.ridge?.length, plants, r.lanterns.length, s.stage.company.walkers.length, s.stage.company.standing.length, black]); })()');
  const had = await whole(); await t.run('(() => { window.__gone = __renderer().gl.getExtension("WEBGL_lose_context"); __gone.loseContext(); })()'); await t.sleep(600); await t.run('(__gone.restoreContext(), 1)'); await t.sleep(400);
  const again = await t.until('!__renderer().gl.isContextLost() && !!__story.stage?.ready && !!__renderer().breakers && !!__renderer().programs.breaker', 30000);
  await t.sleep(600); const has = again && await whole(); say('the 3D may be taken away and given back: all is as it was', again && had === has && had.startsWith('["dawn"'), [had, has]);

  // straight at the waves: one goes in, and nobody else does
  const edge = await S('(() => { const p = s.town.places.peche, h = s.coast.seaward(p.x, p.z); return [p.x, p.z, h]; })()'); await put(...edge);
  await t.key('keyDown', 'KeyW', 'w'); await t.until('__story.roam.water > 0.1', 15000); await t.key('keyUp', 'KeyW', 'w');
  const wet = await S('[s.coast.dry(s.s.x, s.s.z), s.coast.off(s.s.x, s.s.z), s.open(s.s.x, s.s.z), s.roam.water]'); say('one walks into the waves, where nobody else goes', !wet[0] && !wet[2] && wet[3] > 0, wet);

  // a song, in the evening
  await t.run('(() => { const s = __story; for (let k = 0; k < 3 && s.sky !== "evening"; k++) document.getElementById("story-mood").click(); })()'); await t.sleep(300);
  const song = await S(`(() => { const L = s.lives, spot = L.spots.find(q => q.acts.includes('sing')), p = L.find('redo'); if (!spot || !p) return null; const at = L.stand(spot); p.b.x = at.x; p.b.z = at.z; L.begin(p, 'sing', spot); return [spot.x, spot.z]; })()`); await t.sleep(400);
  const sings = song && await S(`(a => [a?.state, a?.hold])(s.lives.actors(false).find(a => a.npc.id === 'redo'))`); say('in the evening Redo sings at the microphone', sings?.[0] === 'sing' && sings[1] === 'hold_mic', sings);
  const lit = await S('s.w.renderer ? (s.w.renderer().lanterns || []).length : -1'); say('and the lamps of the garden are lit', lit === -1 || lit > 4, String(lit));
};

/// The house and its tables.
const bar = async ({ t, S, press, put, button, panel, say }) => {
  await S('(eco.receive(600000, "essai", "reward", "essai"), 1)');
  const known = await S(`({ arik: s.npc('arik')?.name, ...Object.fromEntries(${JSON.stringify([...Object.keys(HOUSE), ...Object.keys(REGULARS)])}.map(id => [id, s.lives.find(id)?.soul?.name || s.town.regulars.find(r => r.id === id)?.name])) })`);
  say('put.in is kept by Arik, Olin, Oka and Redo, and its regulars are there', known.arik === 'Arik' && Object.entries({ ...HOUSE, ...REGULARS }).every(([id, name]) => known[id] === name), known);
  const sign = await S('({ models: s.stage.spec.props.filter(p => p.sign).map(p => p.model), cleared: s.w.clearances?.putin?.cleared ?? null })'); say('its real sign shows because the house agreed, and only then', sign.models.length > 0 && sign.cleared !== null && sign.models.every(m => /_own$/.test(m) === !!sign.cleared), sign);

  // nobody's name is known, but Arik's; he says who is who
  const nameless = await S(`s.folk.label(s.folk.around ? { kind: 'live', id: 'elsa', key: 'elsa', x: 0, z: 0, ...s.lives.find('elsa') } : null)`).catch(() => ''), host = await S(`(() => { const n = s.npc('arik'); n.routine = null; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = n.x + Math.sin(a) * 1.5, z = n.z - Math.cos(a) * 1.5; if (s.open(x, z)) return [x, z, Math.atan2(n.x - x, -(n.z - z))]; } return null; })()`);
  await put(...host); await t.until('__story.near?.id === "arik"', 12000); await press('KeyE', 300); const told = await t.run('document.getElementById("story-toast").textContent'); await S('(s.close(), 1)');
  say('Arik says who is who', /^Arik introduces Olin, Oka, Redo, Noé, Elsa, Tomas, Marijeanne, Pakde and Pak Mangku/.test(told), [nameless, told]);

  // one speaks with each, by the button
  const spoke = [];
  for (const [id, name] of Object.entries(REGULARS)) {
    const at = await S(`(() => { const L = s.lives, p = L.find('${id}'); L.begin(p, 'idle', null); p.until = 1e12; p.seated = 0; p.spot0 = null; const free = [[-14, 20], [-16, 22], [-12, 22], [-18, 20], [-14, 24], [-20, 24]].map(([a, d]) => [113 + 0.903 * a + 0.429 * d, -117 - 0.429 * a + 0.903 * d]); [p.b.x, p.b.z] = free[${Object.keys(REGULARS).indexOf(id)}]; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = p.b.x + Math.sin(a) * 1.2, z = p.b.z - Math.cos(a) * 1.2; if (s.open(x, z)) return [x, z, Math.atan2(p.b.x - x, -(p.b.z - z))]; } return null; })()`);
    if (!at) { spoke.push([name, 'nowhere']); continue; }
    await put(...at); const word = await button(); await press('KeyE', 250); const said = await panel(); if (!word.includes(name) || !said.toLowerCase().includes(name.toLowerCase())) spoke.push([name, word, said.slice(0, 60)]);
    await S('(s.close(), 1)');
  }
  say('one speaks with every one of them', !spoke.length, spoke);

  // each kind of seat takes one
  const sat = {}, seat = kind => S(`(() => { const T = s.city.table; for (const q of T.stools()) { if ((q.label || 'Sit at a table') !== ${JSON.stringify(kind)} || !T.free(q)) continue; for (let k = 0; k < 16; k++) { const a = q.face + k / 16 * Math.PI * 2, x = q.x + Math.sin(a), z = q.z - Math.cos(a); if (!s.open(x, z) || s.crowd.concat(s.lives.people.map(p => p.b)).some(n => Math.hypot(n.x - x, n.z - z) < 2.4)) continue; const was = [s.s.x, s.s.z]; [s.s.x, s.s.z] = [x, z]; const o = s.city.offer(); [s.s.x, s.s.z] = was; if (o?.label === ${JSON.stringify(kind)}) return [x, z, Math.atan2(q.x - x, -(q.z - z))]; } } return null; })()`);
  for (const kind of ['Sit down at the bar', 'Sit down at the boat', 'Pull up a chair', 'Lean back in the blue chair', 'Lie down in the hammock', 'Sit at a table']) {
    const at = await seat(kind); if (!at) { sat[kind] = 'no free seat'; continue; }
    await S(`(s.fauna.pack.forEach(a => { if (Math.hypot(a.x - ${at[0]}, a.z - ${at[1]}) < 14) Object.assign(a, { x: a.x + 45, goal: null, wait: 60 }); }), 1)`);      // a dog who comes to the table would be offered a hand first
    await put(...at); const word = await button(); await press('KeyE', 350); const on = await S('!!s.city.table.now && s.city.table.now.spot.seat > 0.2');
    if (kind !== 'Sit at a table') { await S('(s.city.drawer.hide(), s.city.table.settle(), 1)'); await t.sleep(250); }
    if (word !== kind || !on || kind !== 'Sit at a table' && !await S('!s.city.table.now && s.open(s.s.x, s.s.z)')) sat[kind] = [word, on];
  }
  say('one sits at the counter, at the boat, in a chair, in the hammock and at a table, and gets up on open ground', !Object.keys(sat).length, sat);

  // a meal, from the menu to the bill
  const menu = await t.run('[...document.querySelectorAll(".cards.menu li b")].map(b => b.textContent).join(", ")'); say('the menu is the house’s own', /serundeng/i.test(menu) && !/Bintang/i.test(menu), menu);
  const ask = await S('s.city.table.ask("serundeng")'), purse = await S('eco.balance'), ordered = await t.run('(() => { const b = document.querySelector("[data-do=order][data-v=serundeng]"); b?.click(); return !!b; })()'); await t.sleep(200);
  await S('(s.city.drawer.hide(), s.city.table.now.plates.forEach(p => { p.due = s.now + 200; }), 1)');
  const served = ordered && await t.until('__story.city.table.now.plates.length > 0 && __story.city.table.now.plates.every(p => p.state === "table")', 22000), by = await S('s.city.table.now.plates.map(p => p.by?.id || null)');
  say('someone of the house brings it', served && by.every(id => id === null || id in HOUSE), by);
  await press('KeyE', 400); const eats = await S('s.city.table.now.act?.kind || !!s.city.table.now.act'); await t.sleep(4200); await S('(s.city.table.now.act = null, s.city.table.settle(), 1)'); await t.sleep(150); await press('Digit1', 400);
  say('one eats it and pays what the menu said', !!eats && await S('!s.city.table.now') && purse - await S('eco.balance') === ask, [eats, ask, purse - await S('eco.balance')]);

  const stools = await S('s.city.table.stools().filter(q => Math.hypot(q.x - s.town.places.jagung.x, q.z - s.town.places.jagung.z) < 6).length'); say('the stumps by the corn are not its tables', stools === 0, String(stools));
  const corn = await S('s.town.places.jagung'); await put(corn.x, corn.z, 0); say('Bu Luh sells her corn from the cart', await button() === 'Look at the cobs', await button());
};

/// The road to Sanur and back: with a driver, on a scooter for hire, on one's own. Nobody is put down before a moving car.
const road = async ({ t, S, press, open, ready, put, button, panel, say }) => {
  const saves = () => t.run('localStorage.getItem("mc-story-v2")').then(v => JSON.parse(v).towns), here = () => t.run('new URL(location.href).searchParams.get("town")');
  const gate = async id => { await S(`(() => { const v = d.fleet.get('${id}'), m = v.m, w = s.town.ways[0]; s.s.x = m.x + Math.cos(m.h) * 0.9; s.s.z = m.z + Math.sin(m.h) * 0.9; d.board(v); return 1; })()`); await t.until('!__story.drive.moment && !!__story.drive.riding', 5000); await t.until('(w => !(__story.w.traffic?.items || []).some(v => Math.hypot(v.px - w.x, v.pz - w.z) < 32))(__story.town.ways[0])', 15000); await S('(() => { const m = d.riding.m, w = s.town.ways[0]; Object.assign(m, { x: w.x, z: w.z + 2, v: 0 }); s.w.redraw(); return 1; })()'); await t.sleep(500); };
  const roll = async to => { const word = await button(); await press('KeyE', 300); const card = await panel(), before = await S('s.s.gauges'); await press('Digit1', 330); const told = await t.run('(f => (f.hidden || !f.classList.contains("active") ? "" : f.textContent))(document.getElementById("story-fade"))').catch(() => ''); await t.sleep(570); const there = await t.until(`new URL(location.href).searchParams.get('town') === '${to}'`, 25000) && await ready(); return { word, card, told, there, calm: JSON.stringify(before) === JSON.stringify(await S('s.s.gauges')) }; };

  // straight into Biaung on a first visit: the purse of a first visit, kept with all of Bali
  const first = await S('({ purse: eco.balance, gauges: s.s.gauges })'); await S('(eco.receive(250000, "essai", "reward", "essai"), s.s.city, s.save(), 1)');
  const kept = await saves(); say('a first visit begins there too: one’s life is kept with all of Bali, one’s place in Biaung with Biaung', first.purse === 150000 && kept.Biaung?.of === 'Bali' && !kept.Biaung.purse && Number.isFinite(kept.Biaung.x) && !!kept.Bali?.purse && kept.Bali.x === undefined, Object.fromEntries(Object.entries(kept).map(([k, v]) => [k, Object.keys(v).join(' ')])));

  // an errand is begun, then one leaves with a driver
  await S(`(() => { s.s.step = 1; s.save(); s.city.phone('go'); return 1; })()`); await t.sleep(200);
  const listed = await t.run('[...document.querySelectorAll("[data-do=aim][data-v^=\\"way:\\"]")].map(b => b.innerText.replace(/\\s+/g, " ")).join()'); say('the phone goes as far as Sanur', /^Sanur 8\.0 km by the Ida Bagus Mantra bypass/.test(listed), listed);
  await t.run('document.querySelector("[data-v=\\"way:Sanur\\"]").click()'); await t.sleep(200); const fare = await S('s.city.drawer.page.to.quote.moto.fare'), purse = await S('eco.balance'); await t.run('document.querySelector(".fare[data-v=moto]").click()');
  await t.until('!!__story.city.hail.trip?.m', 9000); await S('(() => { const m = s.city.hail.trip.m; m.at = Math.max(m.at, m.line.length - 6); s.city.drawer.hide(); return 1; })()');
  const came = await t.until('__story.city.hail.trip?.state === "here"', 20000); await S('(() => { const k = s.city.hail.trip.kerb; s.s.x = k.x; s.s.z = k.z; s.city.hail.begin(); return 1; })()');
  const off = await t.until('__story.city.hail.trip?.state === "ride"', 6000); await t.sleep(300); const skip = await button(); await press('KeyE', 900);
  const there = await t.until('new URL(location.href).searchParams.get("town") === "Sanur"', 25000) && await ready(), now = await S('({ town: s.town.id, purse: eco.balance, rides: s.city.s.rides, open: s.open(s.s.x, s.s.z), start: Math.hypot(s.s.x - s.town.start.x, s.s.z - s.town.start.z), step: s.s.step, said: document.getElementById("story-toast").textContent })');
  say('a driver takes one to Sanur for the fare told', came && off && skip === 'Skip the ride' && there && now.town === 'Sanur' && now.purse === purse - fare && now.rides === 1 && now.open && now.start < 3 && /Sanur · 8\.0 km from Pantai Biaung/.test(now.said), { came, off, skip, fare, ...now });
  say('Sanur’s own missions begin there, Biaung’s waits where one left it', now.step === 0 && (await saves()).Biaung.step === 1);

  // back on a hired scooter, from the sign
  await S('(() => { const k = s.town.ways[0]; s.s.x = k.x; s.s.z = k.z; s.w.redraw(); return 1; })()'); await t.sleep(400); say('on foot, the road sign calls a driver', await button() === 'Go to Pantai Biaung', await button());
  await press('KeyE', 400); const chosen = await t.run('(() => { const box = document.querySelector("#story-handset .ph-body").getBoundingClientRect(), on = document.querySelector("#story-handset .ph-body .on"), r = on?.getBoundingClientRect(); return JSON.stringify([on?.innerText.split("\\n")[0], !!r && r.top >= box.top && r.bottom <= box.bottom + 1, document.querySelectorAll("#story-handset .ph-tray .fare").length]); })()');
  say('and its page shows where one is going, with the fares', chosen === '["Pantai Biaung",true,2]', chosen); await S('(s.city.drawer.hide(), 1)');
  await S(`(() => { d.fleet.get('scooter1').hired = true; return 1; })()`); await gate('scooter1'); const tank = await S('d.riding.m.fuel'), back = await roll('Biaung');
  const on = await S('({ id: d.riding?.id || null, fuel: d.riding?.m.fuel, at: s.town.ways[0] && [s.s.x, s.s.z], open: s.w.solid(s.s.x, s.s.z) === false, step: s.s.step, purse: eco.balance })');
  say('on a scooter one is asked, then rides it over', back.word === 'To Pantai Biaung' && /8\.9 km by the Ngurah Rai bypass/.test(back.card) && back.there && on.id === 'Sanur:scooter1' && on.fuel < tank - 0.5 && on.open && on.step === 1 && on.purse === now.purse, { word: back.word, card: back.card.replace(/\s+/g, ' '), tank, ...on });
  say('the black screen says where one is going, and the way there costs no harmony', /^On the way to Pantai Biaung · 8\.9 km$/.test(back.told) && back.calm, [back.told, back.calm]);
  const held = await saves(); say('and it is no longer in Sanur', held.Sanur.fleet?.at?.scooter1?.[0] > 1e5 && !!held.Biaung.fleet?.guests?.['Sanur:scooter1'], held.Sanur.fleet);

  // drunk, or dry: one does not take the big road
  await S('(() => { const m = d.riding.m, w = s.town.ways[0]; Object.assign(m, { x: w.x, z: w.z + 2, v: 0 }); m.fuel = 0.1; s.w.redraw(); return 1; })()'); await t.sleep(400); await press('KeyE', 300); const dry = await panel(); await press('Digit2', 200);
  await S('(d.riding.m.fuel = 3, 1)'); const was = await S('s.drunk.b'); await S('(s.drunk.s.b = 60, 1)'); await t.sleep(150); await press('KeyE', 300); const drunk = await panel(); await S(`(s.close(), s.drunk.s.b = ${was}, 1)`);
  say('nobody takes it with an empty tank, nor after too many drinks', /tank is almost empty/.test(dry) && !/Drive to/.test(dry) && /too much to drink/.test(drunk) && !/Drive to/.test(drunk), [dry.slice(0, 80), drunk.slice(0, 80)]);
  await S('(d.leave(), 1)'); await t.until('!__story.drive.riding', 5000);

  // one's own scooter, left behind, then brought
  await S(`(() => { s.city.s.moto = { look: 'city', paint: '#c9402f' }; const w = s.town.ways[0]; s.city.garageMoto([w.x + 2, w.z + 8, 0]); return 1; })()`); await t.sleep(200); await gate('mine'); const over = await roll('Sanur'), mine = await S('[d.riding?.id || null, s.city.s.moto]');
  say('one’s own scooter comes along, and stays one’s own', over.there && mine[0] === 'mine' && mine[1].in === 'Sanur', mine);
  await S('(d.leave(), s.save(), 1)'); await open('Biaung'); await S(`(s.city.phone('moto'), 1)`); await t.sleep(200); const left = await t.run('document.querySelector("#story-handset .tell")?.textContent || ""'), before = await S('[!!d.fleet.get("mine"), eco.balance]');
  await S('(() => { const w = s.town.ways[0]; s.s.x = w.x; s.s.z = w.z + 4; return 1; })()'); await t.run('document.querySelector("[data-do=tow]").click()'); await t.sleep(300); const tow = await S('[!!d.fleet.get("mine"), s.city.s.moto.in, eco.balance]');
  say('left in Sanur, it is brought to Biaung for a fee', /still/.test(left) && !before[0] && tow[0] && tow[1] === 'Biaung' && tow[2] < before[1], [left, before, tow]);

  await S('(s.reset(), 1)'); await t.sleep(300); const anew = await saves().catch(() => null); say('to begin again is to begin the whole of Sanur again', !anew?.Sanur?.x && await S('eco.balance === 150000 && s.s.step === 0 && !s.city.s.moto'), anew && Object.keys(anew)); say('still in Biaung', await here() === 'Biaung');
};

export async function biaung(root, check) {
  const held = await Promise.allSettled([visit(root, check, 'the beach', beach), visit(root, check, 'the bar', bar), visit(root, check, 'the road', road)]);
  for (const h of held) if (h.status === 'rejected') check('Biaung was visited to the end', false, String(h.reason?.stack || h.reason).slice(0, 400));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await biaung(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
