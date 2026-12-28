// What happens in the street by itself, and how people take what one does, in headless Chrome with real keys and clicks: a
// quarrel one calms, a party one joins, a fight one parts, somebody who has had too many and falls off his scooter; a passer-by
// barred, brushed and run into; a song in the street, and one at the microphone on a phone. Alone: node tools/story-moments.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const START = 'window.__story?.stage?.ready && __story.settled && !!__story.lives';
const tools = t => {
  const S = expr => t.run(`(() => { const s = __story, M = s.city.moments, G = s.together.song, N = s.manners, W = s.watch, P = s.stage.company.passers; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const label = () => t.run('document.querySelector("#story-act span")?.textContent || ""'), act = () => t.run('document.querySelector("#story-act").click()');
  const choose = i => t.run(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')][${i}]; b?.click(); return b?.textContent || ''; })()`);
  const box = id => t.run(`(() => { const e = document.querySelector('${id}'), r = e.getBoundingClientRect(); return !e.hidden && r.width > 20 && r.left >= 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth ? JSON.stringify([r.left, r.top, r.right, r.bottom]) : ''; })()`).then(v => v && JSON.parse(v));
  const over = expr => t.until(`(() => { const s = __story, M = s.city.moments; return ${expr}; })()`, 25000);
  return { S, label, act, choose, box, over };
};

/// The scenes of the street, and what one may do about them.
async function scenes(root, check) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 }), { S, label, act, choose, over } = tools(t);
  /// A scene of this kind on open ground: those on the way are brought near, so as not to wait for their walk. One that nobody finds a way to
  /// is given up by the game, as it should be (more than half of those that begin on Canggu's doorstep): another place, then.
  const play = async (kind, rides = false) => {
    await S('(M.moved(), s.close(), s.together.reset(), s.lives.spots.length)'); await t.sleep(60);
    const start = await S(`(() => { const make = Moments_make(M); M.make = k => { const m = make(k); if (k === 'gila') m.rides = ${rides}; return m; }, reached = () => { for (let i = 0; i < 60 && M.now && M.paths.jobs.length; i++) M.paths.work(20); return !!M.now; }; let ok = false;
      for (const q of [{ x: s.s.x, z: s.s.z }, ...(${rides} ? [window.__from, ...P.filter(p => !p.duty).map(p => p.at), ...Object.values(s.town.places)] : s.lives.spots.filter((q, i) => i % 5 === 0).slice(0, 24))]) { if (!s.open(q.x, q.z)) continue; s.s.x = q.x; s.s.z = q.z; s.w.redraw(); for (let i = 0; i < 3 && !ok; i++) ok = M.start('${kind}') && !!M.ride === ${rides} && reached(); if (ok) break; M.moved(); }
      M.make = make; return ok && { seen: ${rides} ? 0 : M.parts.filter(p => M.seen(p.at.x, p.at.z)).length, holy: M.holy(...M.now.at), way: M.parts.length }; })()`.replace('Moments_make(M)', '(Object.getPrototypeOf(M).make.bind(M))'));
    if (!start) return null;
    await S('(M.parts.forEach((p, i) => { const q = M.now.marks[i]; if (!M.ride && q) { const h = i * 1.9; for (const r of [3, 2, 1]) if (s.open(q[0] + Math.sin(h) * r, q[1] - Math.cos(h) * r)) { p.at.x = q[0] + Math.sin(h) * r; p.at.z = q[1] - Math.cos(h) * r; M.send(p, q); break; } } }), 1)');
    if (!rides) { await over('M.now?.mode !== "come"'); await near(); }
    return start;
  };
  const near = async () => { await stand(); await t.sleep(350); }, stand = () => S('(() => { if (!M.now) return 0; const [x, z] = M.now.at; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, px = x + Math.sin(a) * 1.7, pz = z - Math.cos(a) * 1.7; if (s.open(px, pz) && M.parts.every(p => Math.hypot(p.at.x - px, p.at.z - pz) > 0.75)) { s.s.x = px; s.s.z = pz; s.heading = s.cam.yaw = a + Math.PI; s.w.redraw(); return 1; } } return 0; })()');
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    await t.goto(t.base + '?town=Canggu'); check('the street: the town is there', await t.until(START, 90000)); await t.sleep(400); await S('(window.__from = { x: s.s.x, z: s.s.z }, 1)');      // by a street, which the riding scene needs

    const row = await play('dispute'); check('a quarrel: they come from where one does not look, and not by a temple', row && row.seen === 0 && !row.holy, JSON.stringify(row));
    check('they speak in turn, face to face', await over('M.parts.some(p => p.line) && M.parts.every(p => M.parts.some(q => q !== p && Math.cos(Math.atan2(q.at.x - p.at.x, -(q.at.z - p.at.z)) - p.at.heading) > 0.6))'));
    check('one may calm it', await label() === 'Calm things down', await label()); await act(); await t.sleep(350); const asked = await t.run('document.getElementById("story-talk-text").textContent'); await choose(0); await t.sleep(300);
    check('a word, and they make it up', asked.length > 10 && await S('M.now.out === "peace" && s.bonds.s.news.some(n => n[0] === "mediate")')); await over('!M.now || M.now.mode === "leave"'); check('and they leave', await over('!M.now || M.parts.every(p => p.state === "walk")'), JSON.stringify(await S('[M.now?.mode, M.parts.map(p => p.state)]')));

    check('a party', !!await play('party')); await t.sleep(300); if (await label() === 'Congratulate them') await act(); await over('M.now?.mode === "dance"'); await near(); await t.sleep(400);
    check('one may dance with them', await label() === 'Dance with them', await label()); await act(); await t.sleep(500); check('and does, on their beat', await S('!!s.together.dancing && M.parts.every(p => p.state === "dance")')); await S('(s.together.reset(), 1)');

    check('a fight between two people', !!await play('brawl')); await S('(M.now.i = M.now.lines.length - 1, M.now.next = 0, 1)'); await over('M.now?.mode === "fight"'); await near(); await t.sleep(400);
    check('one may part them, and no kulkul sounds for what one did not do', await label() === 'Pull them apart' && await S('W.level === 0'), await label()); await act(); await t.sleep(700); check('it stops there', await S('!M.now || M.now.mode !== "fight"'));

    // ---- too many beers, and a scooter
    check('he comes riding', !!await play('gila', true)); await S('(M.ride.m.at = Math.max(M.ride.m.at, M.ride.m.line.length - 16), 1)'); await over('M.ride?.state === "down"');
    check('he falls: on his back, his scooter on its side, and no kulkul', await S('!!M.parts[0].lies && Math.abs(M.ride.roll) > 1.2 && W.level === 0'));
    await S('(() => { const p = M.parts[0]; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, x = p.at.x + Math.sin(a) * 1.5, z = p.at.z - Math.cos(a) * 1.5; if (s.open(x, z) && Math.hypot(x - M.ride.x, z - M.ride.z) > 1) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = a + Math.PI; s.w.redraw(); return; } } })() || 1'); await t.sleep(250);
    const hand = await label(); await act(); await over('M.ride?.state === "left"'); check('a hand, and he is up', hand === 'Help him up' && await S('!M.parts[0].lies && M.parts[0].state !== "ride"'), hand);
    await t.sleep(500); const care = await label(); await act(); await t.sleep(350); const keys = await choose(0); await t.sleep(300); check('one takes his keys', care === 'Look after him' && /keys/i.test(keys) && await S('M.now.out === "aid" && s.bonds.of("bulegila").t > 0'), `${care} / ${keys}`);
    check('the street: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

/// What people one does not know make of it.
async function manners(root, check) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 }), { S, label, act } = tools(t);
  const walker = (gap, turn = 0) => S(`(() => { const free = p => !p.duty && p.state === 'walk' && [1, 2, 3].every(d => s.open(p.at.x + Math.sin(p.at.heading) * d, p.at.z - Math.cos(p.at.heading) * d)), p = P.find(p => p.key === window.__who && free(p)) || P.filter(free).sort((a, b) => Math.hypot(a.at.x - s.s.x, a.at.z - s.s.z) - Math.hypot(b.at.x - s.s.x, b.at.z - s.s.z))[0]; if (!p) return null; window.__who = p.key; const h = p.at.heading + ${turn}; s.s.x = p.at.x + Math.sin(h) * ${gap}; s.s.z = p.at.z - Math.cos(h) * ${gap}; s.heading = s.cam.yaw = h + Math.PI; s.w.redraw(); return p.key; })()`);
  const mind = () => S('(() => { const p = P.find(p => p.key === window.__who), m = N.minds.get(window.__who); return { d: p ? Math.hypot(p.at.x - s.s.x, p.at.z - s.s.z) : 99, held: !!p?.held, says: m?.says?.until > s.now ? m.says.text : "", pose: m?.pose, mood: m?.mood, heat: m?.heat || 0, feel: N.feeling({ id: "x" }, window.__who) }; })()');
  try {
    await t.goto(t.base + '?town=Canggu'); await t.until(START, 90000); await t.sleep(1200); await S('(M.wait = 1e9, 1)');
    // ---- in somebody's way
    let near = 9, says = '', held = false; check('somebody walks by', !!await walker(2.4)); for (let i = 0; i < 26 && !says; i++) { await t.sleep(150); const m = await mind(); near = Math.min(near, m.d); held ||= m.held; says = m.says; }
    check('they stop, and ask to pass', held && !!says, says); for (let i = 0; i < 70; i++) { await t.sleep(150); const m = await mind(); near = Math.min(near, m.d); if (m.d > 2 && m.d < 90) break; }
    check('they go round, not through', near > 0.7 && (await mind()).d > 1.3, near.toFixed(2));
    // ---- walked into, then run into
    const push = async (run, gap, again = 2) => { for (let i = 0; i < 24; i++) { await S('(N.quiet = 0, N.minds.clear(), 1)'); if (await walker(gap, 0.5)) break; await t.sleep(400); } if (run) await t.key('keyDown', 'ShiftLeft'); await t.key('keyDown', 'KeyW'); let m = null; for (let i = 0; i < 14; i++) { await t.sleep(90); m = await mind(); if (m.heat > 0.1) break; } await t.key('keyUp', 'KeyW'); if (run) await t.key('keyUp', 'ShiftLeft'); return again && !(m.heat > 0.1) ? push(run, gap, again - 1) : m; };       // whoever had walked on in the meantime was not touched: somebody else, then
    const brush = await push(false, 1.7); check('brushed, they say a word and go on', !!brush.says && !brush.mood, JSON.stringify(brush)); await t.sleep(2600);
    let hit = await push(true, 2.6); for (let i = 0; i < 3 && !hit.pose; i++) { await t.sleep(1500); hit = await push(true, 2.6); } check('run into, they start, and take it worse', !!hit.pose && !!hit.mood && !!hit.feel, JSON.stringify(hit)); check('none of it brings the pecalang', await S('W.level === 0'));
    // ---- whoever the errand asks for comes before what goes on beside them
    const giver = await S(`(() => { const n = s.npc(s.target().npc); n.routine = null; M.offer = () => ({ id: 'moment', d: 0.25, label: 'Congratulate them' }); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = n.x + Math.sin(a) * 1.7, z = n.z - Math.cos(a) * 1.7; if (s.open(x, z)) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = Math.atan2(n.x - x, -(n.z - z)); s.w.redraw(); break; } } return n.id; })()`);
    check('whoever the errand asks for comes before a scene beside them', await t.until(`__story.near?.id === '${giver}' && !__story.spot`, 4000), `${giver}: ${await label()}`); await S('(delete M.offer, 1)');
    // ---- a song in the street
    await S('(s.close(), 1)'); await t.sleep(300); await t.run('document.querySelector("#story-more").click()'); await t.sleep(200); await t.run('document.querySelector("#story-moves [data-move=sing]").click()'); await t.sleep(400);
    check('one sings in the street', await S('G.on && s.together.busy') && await label() === 'Sing!', await label()); await t.key('keyDown', 'KeyX'); await t.key('keyUp', 'KeyX'); await t.sleep(250); check('X, and one stops', await S('!G.on'));
    check('manners: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

/// The microphone, on a phone.
async function karaoke(root, check) {
  const t = await session({ root, mobile: true }), { S, label, act, choose, box } = tools(t);
  try {
    await t.goto(t.base + '?town=Biaung'); await t.until(START, 90000); await t.sleep(500);
    await S('(() => { M.wait = 1e9; const q = s.lives.spots.find(q => q.acts.includes("sing")), a = q.face + 2.6; s.s.x = q.x + Math.sin(a) * 0.9; s.s.z = q.z - Math.cos(a) * 0.9; s.heading = s.cam.yaw = q.face; s.w.redraw(); return 1; })()'); await t.sleep(600);
    check('a microphone is there to be taken', /microphone|Sing/.test(await label()), await label()); await act(); await t.sleep(400); const song = await choose(2); await t.sleep(500);
    check('one chooses a song, and it begins', /Matahari/.test(song) && await S('G.now?.song.id === "matahari" && !!G.now.mic'), song);
    const strip = await box('#story-song'), button = await box('#story-act'), halt = await box('#story-stop').catch(() => null); check('its words are in the picture, clear of the buttons', !!strip && !!button && (strip[3] <= button[1] || strip[1] >= button[3] || strip[2] <= button[0]) && (!halt || strip[3] <= halt[1] || strip[2] <= halt[0]), JSON.stringify([strip, button, halt]));
    await t.run('(() => { const G = __story.together.song; window.__hand = setInterval(() => { const n = G.now; if (!n) return clearInterval(window.__hand); const m = n.marks.find(m => !n.hits.has(m) && Math.abs(m.t - n.t) < 0.06); if (m) document.querySelector("#story-act").click(); }, 20); })()');
    await t.sleep(5000); check('pressing on the beat counts', await S('G.now?.hits.size >= 3'), String(await S('G.now?.hits.size'))); await t.until('!__story.together.song.on', 25000); await t.sleep(250);
    const praise = await S('G.praise'); check('sung well, one is applauded', praise && praise.how !== 'hum' && praise.how !== 'brave', JSON.stringify(praise)); check('and those who live there will remember', await S('s.bonds.s.news.some(n => n[0] === "sing")'));
    check('the microphone: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

export async function moments(root, check) { await Promise.all([scenes(root, check).then(() => karaoke(root, check)), manners(root, check)]); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0; const say = (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); }, root = path.resolve(process.argv[2] || 'web/island'), only = process.argv[3], part = { scenes, manners, karaoke }[only];
  await (part || moments)(root, say);
  process.exitCode = bad ? 1 : 0;
}
