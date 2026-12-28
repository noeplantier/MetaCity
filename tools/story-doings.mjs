// What one can do in the village (js/activities.js), in headless Chrome with real keys and clicks. story-play.mjs runs it
// beside the quests; alone: node tools/story-doings.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function doings(root, check) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, p = s.play; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async code => { await t.key('keyDown', code); await t.key('keyUp', code); await t.sleep(160); };
  const open = async () => { await t.goto(t.base + ''); await t.until('!!window.__story && !!__story.stage?.ready', 90000); await t.sleep(400); };
  const go = async (x, z, yaw = 0) => { await S(`(s.close(), p.stop(), s.s.x = ${x}, s.s.z = ${z}, s.heading = s.cam.yaw = ${yaw}, s.w.redraw(), 1)`); await t.sleep(300); };
  const button = () => t.run('document.getElementById("story-act").hidden ? "" : document.getElementById("story-act").textContent.replace(/^E/, "")');
  const panel = () => t.run('document.getElementById("story-talk").hidden ? "" : document.getElementById("story-talk-text").textContent');
  const choose = words => t.run(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => b.textContent.includes(${JSON.stringify(words)})); b?.click(); return !!b; })()`);
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(400);
    await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    await open();
    check('every place to do something can be stood on', await S('Object.entries(p.spots).every(([k, q]) => k === "gamelan" ? s.open(q.x + 1, q.z + 1) : s.open(q.x, q.z))'));

    // ---- sitting down
    const seat = await S('p.seats().map(q => [q.x, q.z]).find(([x, z]) => s.open(x + 1, z))'); await go(seat[0] + 1, seat[1]);
    check('a lounger can be sat on', await button() === 'Sit down'); await press('KeyE');
    check('seated: held by the seat, and the button gets one up', await S('[p.now.id, p.body().seat.y > 0.3]').then(v => v[0] === 'sit' && v[1]) && await button() === 'Stand up');
    await t.hold('KeyW', 900);
    check('walking off gets one up, where one sat down', await S('p.now === null && s.free(s.s.x, s.s.z)'));

    // ---- the offering
    await go(-540, 21.5); check('before the gate, an offering may be laid', await button() === 'Lay a canang');
    const purse = await S('[s.s.purse.rp, s.s.gauges[0]]'); await press('KeyE');
    await choose('The red one'); check('the wrong flower is asked again', (await panel()).startsWith('Not that one'));
    for (const c of ['white', 'red', 'yellow', 'blue']) await choose(c);
    check('four flowers in their places: the canang is laid, for nothing', await S('[p.laid.length, s.s.purse.rp, s.s.gauges[0]]').then(v => v[0] === 1 && v[1] === purse[0] && v[2] === purse[1] + 3));
    await choose('Stand up'); check('and one gets up again', await S('p.now === null && !s.talking'));

    // ---- the gangsa
    await go(-558.4, 23.4); check('the gangsa may be played', await button() === 'Play the gangsa'); await press('KeyE');
    const names = ['ding', 'dong', 'deng', 'dung', 'dang'], first = await S('p.now.tune');
    await choose(names[(first[0] + 1) % 5]); check('a wrong key: the same phrase again', await S('p.now.tune.join()') === first.join() && (await panel()).startsWith('Almost'));
    for (const long of [3, 4, 5]) { await t.until(`__story.play.now?.long === ${long}`, 4000); for (const k of await S('p.now.tune')) await choose(names[k]); }
    check('three phrases answered: the village is pleased', (await panel()).includes('complete') && await S('s.s.gauges[1]') === 53);
    await press('Escape'); check('Escape puts the mallet down', await S('p.now === null'));

    // ---- the paddy
    await go(-371, -115.5); check('rice may be planted', await button() === 'Plant rice'); await press('KeyE');
    for (let i = 0; i < 14 && await S('!!p.now'); i++) { await press('KeyE'); await t.sleep(160); }
    check('twelve shoots stand in the field', await S('[p.now, s.s.play.rice, s.s.gauges[2]]').then(v => v[0] === null && v[1] === 12 && v[2] >= 53), await S('[s.s.play.rice, s.s.gauges]').then(String));

    // ---- the kite
    await go(-1040, 728); check('the kite may be flown', await button() === 'Fly the kite'); await press('KeyE');
    const low = await S('p.now.up'); for (let i = 0; i < 5; i++) await press('KeyE');
    check('pulling the thread sends it up', await S('p.now.up') > low + 1);
    await t.hold('KeyW', 500); check('one may walk with it', await S('p.now?.id') === 'kite');
    await S('(p.now.up = 30, p.now.held = 31, 1)'); await t.sleep(300);
    check('half a minute aloft counts, and it can be brought in', await S('!!s.s.play.done.kite') && await button() === 'Bring the kite in'); await press('KeyE');
    check('the kite is down', await S('p.now === null'));

    // ---- the line
    await go(-892.8, 864); check('one may fish from the shore', await button() === 'Fish with a line'); await press('KeyE');
    await S('(p.dice = () => 0.1, p.now.due = 0, 1)'); await t.sleep(200); check('the float dives', await button() === 'Strike!'); await press('KeyE');
    check('a small fish goes back', await S('[p.now.shown, s.bazaar.eco.hold("ikan")]').then(v => v[0] < 24 && v[1] === 0));
    await S('(p.dice = () => 0.95, p.now.since = -1e9, 1)'); await t.sleep(200); await S('(p.now.due = 0, 1)'); await t.sleep(200); await press('KeyE');
    check('a grown one is kept', await S('s.bazaar.eco.hold("ikan")') === 1);
    await S('(s.bazaar.eco.put("ikan", 1), p.now.since = -1e9, 1)'); await t.sleep(200); await S('(p.now.due = 0, 1)'); await t.sleep(200); await press('KeyE');
    check('two are enough', await S('s.bazaar.eco.hold("ikan")') === 2);
    await S('(p.now.since = -1e9, 1)'); await t.sleep(200); await S('(p.now.due = 0, 1)'); await t.sleep(200); await S('(p.now.bite -= 2000, 1)'); await t.sleep(200);
    check('too slow, and it is gone', await S('p.now.bite') === 0); await press('KeyE');
    await S('(p.stop(), p.dice = Math.random, 1)');

    // ---- the animals
    const spot = await S(`(() => { const a = s.fauna.list.find(a => a.kind === 'dog'); a.goal = null; a.wait = 99; for (let k = 0; k < 16; k++) { const x = a.x + Math.sin(k * 0.39) * 1.5, z = a.z - Math.cos(k * 0.39) * 1.5; if (s.open(x, z)) return [x, z]; } })()`);
    await go(...spot); const said = await button();           // someone walking by may be closer than the dog: they are gone a moment later
    check('a dog may be approached', await t.until(`document.querySelector('#story-act span').textContent === 'Hold out your hand'`, 8000), said); await press('KeyE');
    check('one goes up to it, and it stays', await t.until('!!__story.play.now?.hand?.near && __story.play.now.at.held > 0', 9000) !== false); await t.sleep(1500);
    // the palm, from the bones as they are drawn: the right forearm is the seventh of them
    const palm = await S(`(() => { const row = s.crew.list?.find(q => q.hero), h = p.now?.hand; if (!row || !h?.at) return null; const m = row.data, b = 6 * 16, [x, y, z] = [-0.212, 0.80, 0.02], w = [0, 1, 2].map(k => m[b + k] * x + m[b + 4 + k] * y + m[b + 8 + k] * z + m[b + 12 + k]); return { gap: Math.hypot(w[0] - h.at.x, w[1] - h.at.y, w[2] - h.at.z), away: Math.hypot(s.s.x - p.now.at.x, s.s.z - p.now.at.z), eye: !!s.pose.eye }; })()`);
    check('a hand lies on its head, not in the air before it', !!palm && palm.gap < 0.3 && palm.away < 1.3, JSON.stringify(palm)); await t.until('__story.s.play.done.pet === 1', 6000);
    check('it is let go with the same button', await button() === 'Let it go', await button()); await press('KeyE'); await t.sleep(1200);
    check('then it goes on its way', await S('p.now === null && s.s.play.done.pet === 1'));
    await S('(() => { const a = s.fauna.list.find(a => a.kind === "chicken"); for (let k = 0; k < 16; k++) { const x = a.x + Math.sin(k * 0.39) * 3, z = a.z - Math.cos(k * 0.39) * 3; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.w.redraw(); return 1; })()'); await t.sleep(300);
    check('the hens may be fed', await button() === 'Feed the hens'); await press('KeyE'); await t.sleep(400);
    check('and come for the grain', await S('[p.grains.length > 20, s.fauna.list.some(a => a.kind === "chicken" && a.eats > s.now)]').then(v => v[0] && v[1]));

    // ---- what one touches as one goes: a door, a wall; and what a dog makes of one
    await S('(p.stop(), 1)');
    const door = await S(`(() => { const all = (s.w.rooms || []).flatMap(r => (r.doors || []).filter(d => d[0] !== 'dark').map(d => [d[1], d[2], r.at[2], r.at[3]])).sort((a, b) => Math.hypot(a[0] - s.s.x, a[1] - s.s.z) - Math.hypot(b[0] - s.s.x, b[1] - s.s.z)); for (const [x, z, ux, uz] of all.slice(0, 400)) if ([0.62, 1, 1.4, 2.2].every(k => s.open(x - k * uz, z + k * ux))) { s.close(); s.s.x = x - 1.25 * uz; s.s.z = z + 1.25 * ux; s.heading = s.cam.yaw = Math.atan2(uz, ux); s.w.redraw(); return [x, z, ux, uz]; } return null; })()`);
    await t.sleep(900); check('a shop’s door is shut, and says so', !!door && await S('s.doors.around().filter(d => Math.hypot(d.x - s.s.x, d.z - s.s.z) < 1.6).every(d => d.a === 0)') && await button() === 'Open the door', await button());
    await t.run('(() => { const s = __story; window.__near = 9; window.__watch = setInterval(() => { const m = s.crew.list.find(q => q.hero)?.data, q = s.doors.act?.point; if (m && q) for (const side of [1, -1]) { const b = side > 0 ? 64 : 96, at = [0, 1, 2].map(k => m[b + k] * side * 0.212 + m[b + 4 + k] * 0.72 + m[b + 8 + k] * 0.02 + m[b + 12 + k]); __near = Math.min(__near, Math.hypot(at[0] - q.x, at[1] - q.y, at[2] - q.z)); } }, 30); return 1; })()');
    await t.hold('KeyW', 3800); const past = await S(`[(s.s.x - ${door[0]}) * ${door[3]} - (s.s.z - ${door[1]}) * ${door[2]}, __near]`); await t.run('clearInterval(__watch)');
    check('one walks into it, a hand pushes it, and one is inside', past[0] > 0.3, past.map(v => v.toFixed(2)).join(' m past it, the palm at ')); check('the palm is on the door, not before it', past[1] < 0.3, `${past[1].toFixed(2)} m`);
    const beside = await S(`(() => { const X = s.s.x, Z = s.s.z; for (let r = 8; r < 400; r += 4) for (let k = 0; k < 32; k++) { const q = k * 0.196 + r, x = X + Math.sin(q) * r, z = Z - Math.cos(q) * r; if (!s.open(x, z)) continue; for (let j = 0; j < 8; j++) { const h = j * 0.785, fx = Math.sin(h), fz = -Math.cos(h), all = [0.5, 1, 1.5, 2, 2.5, 3, 3.5]; if (!all.every(d => s.open(x + fx * d, z + fz * d))) continue; for (const side of [1, -1]) if (all.every(d => s.brush.beside(side, x + fx * d, z + fz * d, h)?.what === 'wall')) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = h; s.brush.tired = 0; s.w.redraw(); return [x, z]; } } } return null; })()`);
    await t.sleep(300); await t.run('(() => { const s = __story; window.__laid = 0; window.__watch = setInterval(() => { __laid = Math.max(__laid, s.brush.now ? s.brush.k : 0); }, 30); return 1; })()'); await t.hold('KeyW', 1500); await t.run('clearInterval(__watch)');
    check('along a wall, a hand goes over it', !!beside && await t.run('__laid') > 0.9, String(await t.run('__laid')));
    await S(`(() => { const a = window.__dog = s.fauna.dogs.pack[0]; for (let r = 0; r < 300; r += 6) for (let k = 0; k < 16; k++) { const q = k * 0.39, x = s.s.x + Math.sin(q) * r, z = s.s.z - Math.cos(q) * r; if ([0, 1.5, 3, 4.5, 6, 7.5].every(d => s.open(x + d, z) && s.open(x + d, z + 0.8) && s.open(x + d, z - 0.8))) { s.s.x = x; s.s.z = z; Object.assign(a, { x: x + 7, z, home: [x + 7, z], goal: null, then: null, act: 'stand', wait: 20, friend: 1, temper: 0.4, follow: 0, going: 0 }); for (const f of ['joy', 'fear', 'anger', 'sad', 'keen', 'tender']) a.mood[f] = 0; s.w.redraw(); return 1; } } return 0; })()`);
    await t.sleep(300); await S('(s.fauna.beckon(), 1)'); check('a dog that knows one comes when waved to', await t.until('Math.hypot(__dog.x - __story.s.x, __dog.z - __story.s.z) < 1.8', 12000) !== false, await S('__dog.act'));
    await S('(s.fauna.hear("crash", __dog.x + 1.5, __dog.z), 1)'); await t.sleep(900); check('and a crash frightens it, or it barks at it', await S('Math.max(__dog.mood.fear, __dog.mood.anger, __dog.mood.keen) > 0.25'), await S('JSON.stringify([__dog.act, __dog.mood.top])'));

    // ---- the picture
    await S('(p.stop(), 1)'); await t.run('HTMLAnchorElement.prototype.click = function () { window.__saved = this.download; }'); await press('KeyP'); await t.until('!!window.__saved', 20000);
    check('P takes a picture of the view', await t.run('window.__saved') === 'metacity-canggu.png' && await S('s.photo.size > 40000 && s.photo.width >= 640'), await S('s.photo.size').then(v => Math.round(v / 1000) + ' KB'));

    // ---- kept
    await S('(s.save(), 1)'); await open();
    check('what was done is still there after a reload', await S('[s.s.play.rice, s.s.play.done.pray, s.s.play.done.gamelan]').then(v => v.join() === '12,1,1'));
    await S('(s.reset(), 1)'); check('starting again clears it', await S('s.s.play.rice === 0 && !Object.keys(s.s.play.done).length'));
    check('doings: no page errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = [];
  await doings(path.resolve(process.argv[2] || 'web/island'), (name, ok, more = '') => { results.push([name, !!ok]); console.log((ok ? 'ok   ' : 'FAIL ') + name + (more ? ' — ' + more : '')); });
  const failed = results.filter(r => !r[1]);
  console.log(failed.length ? 'FAILED: ' + failed.map(r => r[0]).join('; ') : 'ALL PASS (' + results.length + ')');
  process.exit(failed.length ? 1 : 0);
}
