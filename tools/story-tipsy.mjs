// Drinking in the Island Story, in headless Chrome with real keys and clicks: the notice, the level, the picture, « Réduire
// les effets », the walk, the fall off the scooter, the bottle without a label. story-play.mjs runs it beside the quests;
// alone: node tools/story-tipsy.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function drinks(root, check) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, k = s.drunk, e = s.bazaar.eco, r = __renderer(); return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async code => { await t.key('keyDown', code); await t.key('keyUp', code); await t.sleep(200); };
  const open = async () => { await t.goto(t.base + ''); await t.until('!!window.__story && !!__story.stage?.ready', 90000); await t.sleep(400); };
  const text = id => t.run(`document.getElementById('${id}').textContent`);
  const pick = async words => { const ok = await t.run(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => b.textContent.includes(${JSON.stringify(words)})); b?.click(); return !!b; })()`); await t.sleep(80); return ok; };
  const go = (x, z, yaw = 0) => S(`(s.s.x = ${x}, s.s.z = ${z}, s.heading = s.cam.yaw = ${yaw}, s.w.redraw(), 1)`);
  const meet = async id => { for (let k = 0; k < 3; k++) { await reach(id); if (await t.run('__story.talking?.id || ""') === id) return; } };      // people have a day of their own: gone or in company, one walks up again
  const reach = async id => {
    await t.run('__story.close()');
    await S(`(() => { const n = s.npc('${id}'); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = n.x + Math.sin(a) * 1.7, z = n.z - Math.cos(a) * 1.7; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.heading = s.cam.yaw = Math.atan2(n.x - s.s.x, -(n.z - s.s.z)); s.w.redraw(); return 1; })()`);      // one looks at whom one speaks to
    await t.sleep(400); await press('KeyE');
  };
  const sip = id => t.run(`(() => { const s = __story; s.near = null; s.bazaar.use('${id}'); })()`);
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(400);
    await t.run('["mc-story-v1", "mc-story-v2", "mc-story-calm"].forEach(k => localStorage.removeItem(k))');
    await open();
    check('sober: no extra pass, no notice on the card', await S('r.haze === null && r.hazed === null && k.view === 0') && await t.run('document.getElementById("story-tipsy").hidden'));

    // ---- buying, and the notice
    await meet('ayu'); await pick('See what you sell');
    check('the beer has its made-up name', await t.run('document.getElementById("story-talk-choices").textContent.includes("Lintang Lager")') && !(await t.run('document.body.textContent.includes("Bintang")')));
    await pick('Lintang'); const warned = await text('story-talk-text');
    check('the first drink asks for one’s age', warned.includes('21 in Indonesia') && await S('k.s.adult') === false);
    await pick('No, thanks');
    check('a no sells nothing', await S('e.hold("bir")') === 0);
    await meet('ayu'); await pick('See what you sell'); await pick('Lintang'); await pick('legal age'); await pick('Pay');
    check('a yes is asked for once', await S('k.s.adult && e.hold("bir") === 1'));
    await t.run('__story.close()'); await go(-655, 178);

    // ---- the level
    await S('(e.put("bir", 1), e.put("tuak", 1), e.put("arak", 2), e.put("air", 2), 1)');
    const levels = [0];
    for (const id of ['bir', 'tuak', 'arak']) { await sip(id); levels.push(await S('k.b')); }
    check('each drink adds to the level', levels.every((v, i) => !i || v > levels[i - 1] + 8), levels.map(v => v.toFixed(1)).join(' → '));
    check('over 50, a discreet line says not to drive', await text('story-tipsy').then(x => x.includes('drive')));
    const g0 = await S('s.s.gauges.slice()'); await sip('arak');
    check('drinking too much costs Pawongan and Parahyangan', await S('s.s.gauges').then(g => g[1] === g0[1] - 6 && g[0] === g0[0] - 3));
    await meet('ayu'); await t.run('__story.drunk.calm = true'); await S('(s.close(), 1)'); await meet('ayu'); await pick('See what you sell'); await S('(k.s.b = 90, 1)'); await pick('Lintang');
    check('nobody serves someone that drunk', await text('story-talk-text').then(x => x.startsWith('No.')));
    await t.run('__story.close(); __story.drunk.calm = false'); await go(-655, 178);
    const fallen = await S('(s.keys.clear(), k.down = null, k.s.b = 60, k.s.ease = 0, 1)'), a = await S('[k.b, performance.now()]'); await t.sleep(1500);
    const b = await S('[k.b, performance.now()]'); await sip('air'); const c = await S('[k.b, performance.now()]'); await t.sleep(1500); const d = await S('[k.b, performance.now()]');
    const slow = (a[0] - b[0]) / (b[1] - a[1]) * 6e4, quick = (c[0] - d[0]) / (d[1] - c[1]) * 6e4;
    check('the level falls with time, faster after water', fallen && slow > 0 && quick > slow * 2, `${slow.toFixed(1)} then ${quick.toFixed(1)} a minute`);

    // ---- the picture
    await S('(k.s.b = 90, 1)'); await t.sleep(400);
    const drunk = await S('[!!r.haze, !!r.hazed, s.pose.target, k.view]'); await t.sleep(900);
    check('drunk: the picture blurs and the camera drifts', drunk[0] && drunk[1] && drunk[3] > 0.8 && await S('s.pose.target').then(p => Math.hypot(...p.map((v, i) => v - drunk[2][i])) > 0.005));
    await press('KeyI'); await t.run('document.getElementById("story-calm").click()'); await t.sleep(400); await S('(k.down = null, k.sickAt = 0, k.bent = 0, 1)'); await t.until('!__story.closeUp', 4000); await t.sleep(200);
    const still = await S('[r.haze, r.hazed, k.view, k.hears("Hello everybody"), s.pose.target]'); await t.sleep(600);
    check('“Reduce motion effects” removes every one of them', still[0] === null && still[1] === null && still[2] === 0 && still[3] === 'Hello everybody' && JSON.stringify(await S('s.pose.target')) === JSON.stringify(still[4]));
    check('the level itself stays', await S('k.b > 80') && await t.run('document.getElementById("story-calm").getAttribute("aria-pressed")') === 'true');
    await press('KeyI');

    // ---- on foot
    const lost = await S('(() => { let best = [0, 0]; for (let a = 0; a < 200; a += 0.25) { let least = 9; for (let b = 0; b <= 1.6; b += 0.2) { k.time = a + b; k.s.b = 100; least = Math.min(least, Math.abs(k.gait().off)); } if (least > best[1]) best = [a, least]; } return best[0]; })()');     // when the feet stray most
    const walk = async level => { await S(`(k.s.b = ${level}, k.down = null, k.bent = 0, k.sickAt = performance.now() + 60000, k.time = ${lost}, 1)`); await go(-522, 40, -0.82); const from = await S('[s.s.x, s.s.z, performance.now()]'); await t.key('keyDown', 'KeyW', 'w'); await t.sleep(1500); await t.key('keyUp', 'KeyW', 'w'); const to = await S('[s.s.x, s.s.z, performance.now()]'), dx = to[0] - from[0], dz = to[1] - from[1]; return [Math.hypot(dx, dz) / (to[2] - from[2]) * 1000, Math.abs(Math.atan2(dx, -dz) + 0.82)]; };
    const straight = await walk(0), astray = await walk(100);
    check('a drunken walk is slower and misses the way', astray[0] < straight[0] * 0.9 && astray[1] > straight[1] + 0.05, JSON.stringify([straight, astray].map(p => p.map(v => +v.toFixed(2)))));

    // ---- the scooter
    await t.run('__story.reset()'); await S('(k.setCalm(false), k.s.adult = true, k.s.b = 70, s.bazaar.eco.s.rp = 100000, 1)');
    const id = await S(`(() => { const v = [...s.drive.fleet.values()].find(v => v.prop && v.m.type === 'scooter'); s.crowd.forEach(n => { n.x -= 400; }); Object.assign(v.m, { x: -500, z: 45, h: 1.2 }); s.drive.board(v); return v.id; })()`);
    check('getting on after drinking is warned against', await text('story-toast').then(x => x.includes('too much to drink')));
    await t.until('!__story.drive.moment', 5000);
    const g1 = await S('s.s.gauges.slice()');
    await S('(s.drive.riding.m.v = 9, s.drive.riding.m.peril = 1.5, s.drive.riding.m.skid = 0.7, 1)');
    await t.until('!__story.drive.riding', 5000);
    const fall = await S(`(({ m }) => [m.roll, m.v, !!k.down, k.s.hurt, s.s.gauges, e.balance, s.open(s.s.x, s.s.z), Math.hypot(m.x - s.s.x, m.z - s.s.z)])(s.drive.fleet.get('${id}'))`);
    check('past the limit one falls: the scooter on its side, the rider beside it', Math.abs(fall[0]) > 1 && fall[1] === 0 && fall[2] && fall[3] > 50 && fall[6] && fall[7] < 5, await text('story-toast'));
    check('it costs Pawongan and Palemahan', fall[4][1] < g1[1] && fall[4][2] < g1[2], g1 + ' → ' + fall[4]);
    check('a fine never takes more than there is', fall[5] >= 0 && fall[5] <= 100000, 'Rp ' + fall[5]);
    await t.until('!__story.drunk.down', 6000);
    check('one gets up, limping, and may pick the scooter up', await S('k.gait().run === false && k.gait().pace < 0.7') && await S(`(s.drive.board(s.drive.fleet.get('${id}')), s.drive.fleet.get('${id}').m.roll === 0)`));
    await S('(s.drive.moment = null, 1)'); await press('KeyE'); await t.until('!__story.drive.riding && !__story.drunk.down', 15000);

    // ---- a bottle without a label, then the save
    await S('(k.dice = () => 0, k.s.b = 0, e.s.rp = 200000, e.put("arakgelap"), 1)'); await go(-522, 40); await sip('arakgelap');
    check('the bottle without a label has been drunk', await S('k.s.ill > 0 && k.b > 25'), await S('[k.s, !!s.drive.riding, !!k.down]').then(JSON.stringify) + await text('story-toast'));
    await S('(k.s.ill = 0.2, 1)'); await t.until('__story.talking?.name === "Bidan Sari"', 8000);
    check('one wakes up later, elsewhere and poorer', await S('e.balance === 20000 && Math.hypot(s.s.x - s.town.start.x, s.s.z - s.town.start.z) < 1 && k.b < 1 && !k.down && s.sky !== "day"'), await S('[e.balance, k.b, s.sky]').then(String));
    await S('(k.s.b = 44, s.save(), 1)'); await open();
    check('the level and the age notice come back after a reload', await S('k.b > 42 && k.s.adult'));
    await t.run('__story.reset()');
    check('starting again is sober', await S('k.b === 0 && !k.s.adult && r.haze === null'));
    check('drinks: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await drinks(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
