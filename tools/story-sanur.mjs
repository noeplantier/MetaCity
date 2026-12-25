// Sanur's seaside in the Island Story, in headless Chrome with real keys and clicks: the dawn one arrives under, the groyne one
// walks out on, the bicycles, kayaks and jukung for hire, the line, the shrine, the warung, the two shops, and who is about.
// The missions, the streets and the save are played by story-towns.mjs; alone: node tools/story-sanur.mjs   (two browsers, under a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// One browser in Sanur, with a purse, and short ways to act and to ask.
async function visit(root, check, part, play) {
  const t = await session({ root, mobile: false, width: 700, height: 460, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, d = s.drive, eco = s.bazaar.eco; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (code, wait = 200) => { await t.hold(code, 40); await t.sleep(wait); };
  const open = async () => { await t.goto(t.base + '?town=Sanur'); const up = await t.until('!!window.__story?.city?.streets && !!__story.stage?.ready && !document.getElementById("story").hidden', 60000); await t.sleep(400); return up; };
  const put = async (x, z, h = 0) => { await S(`(s.close(), s.city.drawer.hide(), s.s.x = ${x}, s.s.z = ${z}, s.heading = s.cam.yaw = ${h}, s.w.redraw(), 1)`); await t.sleep(350); };
  const button = () => t.run('document.getElementById("story-act").hidden ? "" : document.getElementById("story-act").querySelector("span").textContent');
  const panel = () => t.run('document.getElementById("story-talk").hidden ? "" : document.getElementById("story-talk-text").textContent');
  const choose = async words => { const ok = await t.run(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => b.textContent.includes(${JSON.stringify(words)})); b?.click(); return !!b; })()`); await t.sleep(120); return ok; };
  const say = (what, ok, detail = '') => check('Sanur: ' + what, ok, typeof detail === 'string' ? detail : JSON.stringify(detail));
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    say(`${part}: opens`, await open()); await S('(eco.receive(600000, "essai", "reward", "essai"), 1)');
    await play({ t, S, press, open, put, button, panel, choose, say });
    say(`${part}: no page errors`, !t.errors.length && !t.logs.some(l => /^error/.test(l)), [...t.errors, ...t.logs.filter(l => /^error/.test(l))].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

/// The dawn, the groyne, and what is for hire.
const afloat = async ({ t, S, press, open, put, button, say }) => {
  const dawn = await S('({ sky: s.sky, hour: s.hour, sun: s.w.renderer().sun || null, sea: [s.coast.off(s.s.x, s.s.z), s.coast.seaward(s.s.x, s.s.z)] })');
  say('one arrives at dawn, the sea to the south-east', dawn.sky === 'golden' && dawn.hour === 'dawn' && dawn.sea[0] < -20 && dawn.sea[0] > -60 && dawn.sea[1] > 1.6 && dawn.sea[1] < 3, dawn);

  const drawn = await S('[...d.fleet.values()].map(v => ({ bike: "ride_bike", jukung: "jukung", kayak: "kayak", speedboat: "ride_speedboat" })[v.m.type]).filter(n => n && !s.stage.layer.has(n))');
  say('whatever one may take there has a model to be drawn with', !drawn.length, drawn);

  // out on the groyne, on foot: from the promenade to where the anglers stand, without a jump
  const pier = await S('s.coast.piers[0]'), end = await S('s.town.places.digue');
  await put(...pier[0]); await S('(window.__walk = setInterval(() => { const s = __story, g = s.town.places.digue, line = s.coast.piers[0]; let to = [g.x, g.z]; for (const p of line) if (p[1] < 1e9 && Math.hypot(p[0] - g.x, p[1] - g.z) < Math.hypot(s.s.x - g.x, s.s.z - g.z) - 1) { to = p; break; } s.cam.yaw = Math.atan2(to[0] - s.s.x, -(to[1] - s.s.z)); }, 60), 1)');
  await t.key('keyDown', 'ShiftLeft', 'Shift'); await t.key('keyDown', 'KeyW', 'w');
  const out = await t.until(`Math.hypot(__story.s.x - ${end.x}, __story.s.z - ${end.z}) < 2.5`, 26000); await t.key('keyUp', 'KeyW', 'w'); await t.key('keyUp', 'ShiftLeft', 'Shift'); await S('(clearInterval(window.__walk), 1)');
  const stood = await S('[s.coast.off(s.s.x, s.s.z), s.open(s.s.x, s.s.z), s.s.x, s.s.z]');
  say('one walks out to the end of the groyne, the water on either side', out && stood[0] > 10 && stood[1], stood);
  const side = await S(`[-3, 3].map(k => { const h = Math.atan2(${pier[3][0] - pier[2][0]}, ${-(pier[3][1] - pier[2][1])}); return s.open(${pier[2][0]} + Math.cos(h) * k, ${pier[2][1]} + Math.sin(h) * k); })`);
  say('and not off its rocks', side.every(v => v === false), side);
  await put(end.x, end.z, 1.9); say('there one may fish', await button() === 'Pêcher à la ligne', await button()); await press('KeyE');
  say('the line is cast from the groyne into the water', await S('s.play.now?.id === "fish"') && await t.until('!!__story.play.now', 1500)); await press('Escape', 400); await S('(s.play.stop(), 1)');

  // hired once, then one's own
  const hire = async (id, off) => {
    const at = await S(`(() => { const m = d.fleet.get('${id}').m, me = s.s; for (const r of [${off}]) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = m.x + Math.sin(a) * r, z = m.z - Math.cos(a) * r; if (!s.free(x, z)) continue; const was = [me.x, me.z]; [me.x, me.z] = [x, z]; if (d.offer()?.v.id === '${id}') return [x, z, m.h]; [me.x, me.z] = was; } return null; })()`);
    if (!at) return { at };
    await put(...at); const label = await button(), purse = await S('eco.balance'); await press('KeyE'); await t.until('!__story.drive.moment && !!__story.drive.riding', 6000);
    return { at, label, paid: purse - await S('eco.balance'), on: await S('d.riding?.id || null') };
  };
  const bike = await hire('bike1', '1, 1.4'); say('a bicycle is for hire at its price', bike.on === 'bike1' && bike.paid === 25000 && /^Louer .*25.000/.test(bike.label), bike);
  const from = await S('[s.s.x, s.s.z]'); await t.key('keyDown', 'KeyW', 'w'); say('it rides', await t.until(`Math.hypot(__story.s.x - ${from[0]}, __story.s.z - ${from[1]}) > 2.5`, 6000)); await t.key('keyUp', 'KeyW', 'w');
  await press('KeyE'); await t.until('!__story.drive.riding', 5000); const again = await hire('bike1', '1, 1.4'); say('hired once, it is paid for', again.on === 'bike1' && again.paid === 0 && /^Prendre/.test(again.label), again);
  await press('KeyE'); await t.until('!__story.drive.riding', 5000);

  // a kayak: on the water only, and not through the groyne
  const kayak = await hire('kayak1', '1.2, 1.7, 2.2, 2.7'); say('a kayak is for hire', kayak.on === 'kayak1' && kayak.paid === 60000, kayak);
  const sat = await S('(p => p && { pose: p.pose || p.state, hold: p.hold })(s.actors().find(a => a.hero || a.id === "hero") || s.actors()[0])'), sea0 = await S('s.coast.off(s.s.x, s.s.z)'); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(5000); await t.key('keyUp', 'KeyW', 'w');
  const far = await S('[s.coast.off(s.s.x, s.s.z), d.riding.m.v]'); say('one paddles out on the lagoon', far[0] > sea0 + 4 && far[1] < 3, [sea0, far, sat]);
  // straight at the beach, then straight at the groyne: neither lets it through
  await S('(() => { const m = d.riding.m; m.h = s.coast.seaward(m.x, m.z) + Math.PI; s.cam.yaw = m.h; return 1; })()'); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(6500); await t.key('keyUp', 'KeyW', 'w');
  const beach = await S('[s.coast.off(d.riding.m.x, d.riding.m.z), s.w.sea(d.riding.m.x, d.riding.m.z)]'); say('it does not run up the beach', beach[1] === true || beach[0] > -2.5, beach);
  const a = pier[2], b = pier[3], h = Math.atan2(b[0] - a[0], -(b[1] - a[1])); await S(`(() => { const m = d.riding.m; m.x = ${(a[0] + b[0]) / 2} + Math.cos(${h}) * 9; m.z = ${(a[1] + b[1]) / 2} + Math.sin(${h}) * 9; m.h = ${h} - Math.PI / 2; m.v = 0; s.cam.yaw = m.h; return 1; })()`);
  await t.key('keyDown', 'KeyW', 'w'); await t.sleep(6000); await t.key('keyUp', 'KeyW', 'w'); const kept = await S(`(({ x, z }) => (x - ${a[0]}) * Math.cos(${h}) + (z - ${a[1]}) * Math.sin(${h}))(d.riding.m)`); say('nor through the groyne', kept > 1.5, kept.toFixed(1) + ' m from its middle');
  await S(`(() => { const m = d.riding.m, v = s.town.vehicles.kayak1; Object.assign(m, { x: v[1], z: v[2], h: v[3], v: 0 }); return 1; })()`); await t.sleep(200); await press('KeyE'); await t.until('!__story.drive.riding', 6000); say('one gets off it on the sand', await S('!d.riding && s.open(s.s.x, s.s.z) && s.coast.dry(s.s.x, s.s.z)'));
  await S('(s.save(), 1)'); await open(); say('what was hired stays hired', await S('[d.fee(d.fleet.get("bike1")), d.fee(d.fleet.get("kayak1")), d.fee(d.fleet.get("bike2"))]').then(v => v[0] === 0 && v[1] === 0 && v[2] === 25000));
  await S('(eco.pay(eco.balance, "essai", "spend", "essai"), 1)'); const poor = await hire('jukung1', '3.7, 4.2, 4.8, 5.4'); say('without the money, one is told what is missing', !poor.on && /Il te manque/.test(await t.run('document.getElementById("story-toast").textContent')), poor);
};

/// The shrine, the warung, the shops, the way asked, and who is about.
const ashore = async ({ t, S, press, put, button, panel, choose, say }) => {
  const about = await S('s.lives.people.map(p => ({ id: p.id, dry: s.coast.dry(p.b.x, p.b.z), act: p.act, pier: s.coast.pier(p.b.x, p.b.z) }))');
  say('everyone who lives here has a day of their own, and nobody stands in the sea', about.length === await S('s.town.npcs.length + s.town.regulars.length') && about.every(p => p.dry), about.filter(p => !p.dry));
  say('at dawn someone fishes off the groyne', about.some(p => p.act === 'fish' && p.pier), about.map(p => p.id + ' ' + p.act).join(', '));

  const P = id => S(`s.town.places['${id}']`), altar = await P('autel'); await put(altar.x, altar.z, altar.yaw); say('an offering may be laid at the shrine on the beach', await button() === 'Déposer un canang', await button()); await press('KeyE');
  for (const c of ['blanche', 'rouge', 'jaune', 'bleue']) await choose(c);
  const laid = await S('s.play.laid.map(l => [l.x, l.z])'); say('it is laid towards the shrine and the sea', laid.length === 1 && Math.hypot(laid[0][0] - altar.x - Math.sin(altar.yaw) * 1.1, laid[0][1] - altar.z + Math.cos(altar.yaw) * 1.1) < 1, laid); await choose('Se relever'); await S('(s.play.stop(), s.close(), 1)');

  const stall = await P('kain'); await put(stall.x, stall.z, stall.yaw || 0); say('the sarongs may be looked at', await button() === 'Regarder les sarongs', await button()); await press('KeyE', 400);
  const rack = await S('({ open: !!s.city.drawer.page, tabs: [...document.querySelectorAll("#city-page [data-do=tab], .drawer [data-do=tab]")].length, cards: document.querySelectorAll("#story-page .cards li, .drawer .cards li, .cards li").length })'); say('they hang there, with no tab for what she does not sell', rack.open && rack.cards >= 3, rack); await press('Escape', 300); await S('(s.city.drawer.hide(), 1)');
  const fruit = await P('pasar'); await put(fruit.x, fruit.z); say('the morning stalls sell their fruit', await button() === 'Regarder les fruits', await button());

  const stool = await S('(() => { const T = s.city.table, me = s.s; for (const q of T.stools()) if (T.free(q)) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = q.x + Math.sin(a) * 1.1, z = q.z - Math.cos(a) * 1.1; if (!s.free(x, z)) continue; [me.x, me.z] = [x, z]; if (/:stool:/.test(s.city.offer()?.id)) return [x, z]; } return null; })()');
  if (stool) await put(...stool); const sit = await button(); await press('KeyE', 500); say('one sits down at Bu Wati’s', sit === 'S’asseoir à table' && await t.until('!!__story.city.table.now', 4000), sit);
  await S('(s.city.drawer.hide(), 1)'); await press('KeyE', 300); await S('(s.city.table.now && s.city.table.leave?.(), 1)'); await t.until('!__story.city.table.now', 5000);

  // the way, told by those who live here
  const ask = async (id, q) => JSON.parse(await t.run(`(async () => { const s = __story, F = s.folk, r = await F.engine.reply({ said: ${JSON.stringify(q)}, scene: F.scene(F.person(s.npc('${id}'))), history: [] }); return JSON.stringify([r.text, r.pin?.title || null]); })()`));
  await put(...await S('[s.town.start.x, s.town.start.z, s.town.start.yaw]'));
  for (const [q, pin] of [['Où est la digue ?', 'La digue aux pêcheurs'], ['Où sont les vélos ?', 'Les vélos de Made'], ['Où est le warung ?', 'Le warung de Bu Wati'], ['Où est le nid de tortue ?', 'Le nid de tortue']]) { const r = await ask('bagus', q); say(`« ${q} »`, r?.[1] === pin, r); }
  const tide = await ask('agung', 'Tu me conseilles quoi ?'); say('advice at dawn is about the sunrise', /soleil|mer|digue/.test(tide?.[0] || ''), tide);
};

export async function sanur(root, check) {
  const held = await Promise.allSettled([visit(root, check, 'afloat', afloat), visit(root, check, 'ashore', ashore)]);
  for (const h of held) if (h.status === 'rejected') check('Sanur was visited to the end', false, String(h.reason?.stack || h.reason).slice(0, 400));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await sanur(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
