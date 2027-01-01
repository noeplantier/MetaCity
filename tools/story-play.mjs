// Full playthrough in headless Chrome: real key presses and clicks, three quests, save and reload.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { session } from './story-lib.mjs';
import { drives } from './story-drive.mjs';
import { markets } from './story-market.mjs';
import { drinks } from './story-tipsy.mjs';
import { together } from './story-together.mjs';
import { doings } from './story-doings.mjs';
import { people } from './story-people.mjs';
import { city } from './story-city.mjs';
import { life } from './story-life.mjs';
import { towns } from './story-towns.mjs';
import { sanur } from './story-sanur.mjs';
import { biaung } from './story-biaung.mjs';
import { systems } from './story-systems.mjs';
import { talents } from './story-talents.mjs';
import { phone } from './story-phone.mjs';
import { dares } from './story-dares.mjs';
const root = path.resolve(process.argv[2] || 'web/island');   // the web/ folder to play: run from the worktree
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'story-play-'));   // captures go there, never into the repository
const alone = process.argv.includes('--alone');       // on a busy machine: only what is played here; run the fourteen other suites one by one
process.chdir(out);
fs.mkdirSync('story-shots');
console.log('captures in', out);
const t = await session({ root, scale: 2 });
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); };
const idle = Promise.resolve();
const driving = alone ? idle : drives(root, check).catch(error => check('the vehicles were played to the end', false, String(error)));      // in a browser of its own, at the same time
const trading = alone ? idle : markets(root, check).catch(error => check('the market was played to the end', false, String(error)));
const drinking = alone ? idle : trading.then(() => drinks(root, check)).catch(error => check('the drinks were played to the end', false, String(error)));
const doing = alone ? idle : driving.then(() => doings(root, check)).catch(error => check('the activities were played to the end', false, String(error)));
const peopled = alone ? idle : doing.then(() => people(root, check)).catch(error => check('the people were talked with to the end', false, String(error)));
const settling = alone ? idle : drinking.then(() => city(root, check)).catch(error => check('the town was visited to the end', false, String(error)));
const living = alone ? idle : peopled.then(() => life(root, check)).catch(error => check('the body was looked after to the end', false, String(error)));
const touring = alone ? idle : settling.then(() => towns(root, check)).catch(error => check('the other towns were visited to the end', false, String(error)));
const bathing = alone ? idle : living.then(() => sanur(root, check)).catch(error => check('the seaside was visited to the end', false, String(error)));
const sipping = alone ? idle : bathing.then(() => biaung(root, check)).catch(error => check('the black beach was visited to the end', false, String(error)));
const gathering = alone ? idle : sipping.then(() => together(root, check)).catch(error => check('the gestures were played to the end', false, String(error)));
const minding = alone ? idle : gathering.then(() => systems(root, check)).catch(error => check('thieves, states and work were played to the end', false, String(error)));
const shining = alone ? idle : minding.then(() => talents(root, check)).catch(error => check('what each of the five does best was played to the end', false, String(error)));
const ringing = alone ? idle : shining.then(() => phone(root, check)).catch(error => check('the phone was used to the end', false, String(error)));
const daring = alone ? idle : ringing.then(() => dares(root, check)).catch(error => check('the daring errands were played to the end', false, String(error)));
const S = expr => t.run(`(() => { const s = __story; return JSON.stringify(${expr}); })()`).then(JSON.parse);
const tp = (x, z, yaw = 0) => t.run(`(() => { const s = __story; s.s.x = ${x}; s.s.z = ${z}; s.heading = s.cam.yaw = ${yaw}; s.w.redraw(); })()`);
const near = async id => { const n = await S(`s.npc('${id}') && { x: s.npc('${id}').x, z: s.npc('${id}').z }`); await tp(n.x, n.z + 2.6, 0); await t.sleep(500); };
const state = () => S('{ ...s.s, x: Math.round(s.s.x), z: Math.round(s.s.z) }');
const press = async code => { await t.key('keyDown', code); await t.key('keyUp', code); await t.sleep(250); };
const hold = (code, ms) => t.hold(code, ms);
try {
  await t.goto(t.base + '');
  await t.run('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2")');
  await t.goto(t.base + '');
  const up = await t.until('!!window.__story && !document.getElementById("story").hidden', 90000);
  await t.sleep(2500);
  check('the game opens in Canggu', up && await t.run('metacity.state.district') === 'Canggu', 'district ' + await t.run('metacity.state.district'));
  check('body has class story', await t.run('document.body.classList.contains("story")'));
  check('nothing of the viewer is in the page', await t.run('!["bottom", "labels", "sheet", "about", "partner", "stick-right"].some(id => document.getElementById(id)) && !document.querySelector("body > header")'));
  check('eight NPCs in the data', (await S('s.crowd.map(n => n.id)')).join() === 'wayan,ayu,made,ketut,putu,nengah,gede,luh');

  // ---- walls: run into every nearby building face and check the body never ends inside one
  await t.run(`(() => { const s = __story, orig = s.paint.bind(s); s.paint = (m, eye) => { s.__m = m; s.__eye = eye; return orig(m, eye); }; })()`);
  const start = await state();
  let inside = 0, samples = 0;
  const probe = async ms => { const end = Date.now() + ms; while (Date.now() < end) { const p = await S('[s.s.x, s.s.z, s.w.solid(s.s.x, s.s.z)]'); samples++; if (p[2]) inside++; await t.sleep(60); } };
  await tp(start.x, start.z, 0);
  await t.key('keyDown', 'ShiftLeft', 'Shift');
  const walls = [];
  for (const yaw of [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6]) {
    await tp(start.x, start.z, yaw);
    await t.key('keyDown', 'KeyW', 'w');
    await probe(2200);
    await t.key('keyUp', 'KeyW', 'w');
    walls.push(await S('[Math.round(s.s.x), Math.round(s.s.z)]'));
  }
  await t.key('keyUp', 'ShiftLeft', 'Shift');
  check('walking+running into walls: never inside a building', inside === 0 && samples > 100, `${samples} samples, ${inside} inside`);
  check('the character really moves (run, W key)', walls.some(p => Math.hypot(p[0] - start.x, p[1] - start.z) > 9), JSON.stringify(walls.slice(0, 4)));
  // a head-on wall test: find a wall just ahead and keep pushing
  const blocked = await t.run(`(() => { const s = __story, w = s.w; for (let r = 4; r < 80; r += 2) for (let a = 0; a < 360; a += 10) { const x = s.s.x + Math.cos(a * Math.PI / 180) * r, z = s.s.z + Math.sin(a * Math.PI / 180) * r; if (w.solid(x, z) && s.free(x - Math.cos(a * Math.PI / 180) * 3, z - Math.sin(a * Math.PI / 180) * 3)) return JSON.stringify({ x, z, a }); } return 'none'; })()`);
  const wallSpot = blocked === 'none' ? null : JSON.parse(blocked);
  if (wallSpot) {
    const a = wallSpot.a * Math.PI / 180, yaw = Math.atan2(Math.cos(a), -Math.sin(a));       // face the wall
    await tp(wallSpot.x - Math.cos(a) * 3, wallSpot.z - Math.sin(a) * 3, yaw);
    await t.key('keyDown', 'KeyW', 'w'); await t.sleep(2500); await t.key('keyUp', 'KeyW', 'w');
    const end = await S('[s.s.x, s.s.z, s.w.solid(s.s.x, s.s.z)]');
    check('pushing straight into a wall stops the body outside it', !end[2] && Math.hypot(end[0] - wallSpot.x, end[1] - wallSpot.z) > 0.3, 'wall at ' + Math.round(wallSpot.x) + ',' + Math.round(wallSpot.z) + ' body at ' + end.slice(0, 2).map(Math.round));
  }

  // ---- people on screen
  await tp(start.x, start.z, 0);
  const seen = [];
  for (const id of ['wayan', 'ayu', 'made', 'ketut', 'putu', 'nengah', 'gede', 'luh']) {
    await near(id); await t.sleep(900);
    const ids = await S(`s.figures({ m: s.__m, eye: s.__eye, w: s.w.canvas.clientWidth, h: s.w.canvas.clientHeight }, null).filter(f => f.npc).map(f => f.npc.id)`);
    seen.push(ids.includes(id));
    await t.shot(`story-shots/npc-${id}.png`);
  }
  check('the eight NPCs are listed when near', seen.every(Boolean), JSON.stringify(seen));

  // ---- quest 1: Wayan
  const gauges0 = await S('s.s.gauges.slice()');
  await near('wayan');
  check('E prompt appears near an NPC', await t.run('!document.getElementById("story-act").hidden'));
  await t.shot('story-shots/play-prompt.png');
  await press('KeyE');
  check('E opens the dialogue with two choices', await t.run('!document.getElementById("story-talk").hidden && document.querySelectorAll("#story-talk-choices button").length === 2'));
  await t.shot('story-shots/play-dialogue.png');
  await press('Digit2');                                                 // "Not now": must not start the errand
  check('declining keeps the quest at step 0', (await state()).step === 0);
  await press('KeyE'); await press('Digit1');
  check('accepting moves to step 1', (await state()).step === 1);
  const q1 = await S('s.quest().steps[1].target');
  await tp(q1.x + 25, q1.z, -1.57); await t.sleep(600);
  check('canal not found when far', (await state()).step === 1);
  await tp(q1.x + 6, q1.z, -1.57); await t.sleep(1200);
  check('walking up to the canal validates the step', (await state()).step === 2);
  await t.shot('story-shots/play-canal.png');
  await tp(q1.x + 20, q1.z, -1.57);
  const mid = await state();
  await near('wayan'); await t.sleep(1200);
  const s1 = await state();
  const g1 = s1.gauges;
  check('returning completes the quest, next quest offered', s1.quest === 'jago' && s1.step === 0 && s1.done.join() === 'subak', JSON.stringify({ quest: s1.quest, step: s1.step, done: s1.done }));
  check('gauges moved (Palemahan +14, Pawongan +4, Parahyangan +4)', g1[0] === 54 && g1[1] === 54 && g1[2] === 64, JSON.stringify(g1));
  check('gauge bars show the values', await t.run('document.querySelector("#story-gauges [data-gauge=palemahan] em").textContent') === '64');
  await t.shot('story-shots/play-done1.png');
  check('the errand ends with one choice of two answers', await t.run('document.querySelectorAll("#story-talk-choices button").length === 2'));
  await press('Digit1');                                                 // the offering at the source: Parahyangan +6
  check('the choice moves one gauge (Parahyangan +6)', JSON.stringify((await state()).gauges) === JSON.stringify([60, 54, 64]), JSON.stringify((await state()).gauges));

  // the daring errands stand between the others and have a suite of their own (story-dares.mjs): here one goes on as if each were won, and nothing else changes
  const past = () => t.run(`(() => { const s = __story, daring = q => q && q.steps.some(x => ['race', 'chase', 'leap', 'sneak'].includes(x.type)); while (daring(s.quest())) { s.s.done.push(s.s.quest); s.s.quest = s.quests.find(q => !s.s.done.includes(q.id))?.id || null; s.s.step = 0; } s.dares.reset(); s.ui(); return s.s.quest; })()`);
  check('past the daring errand, the next one is offered', await past() === 'warung');
  const stood = await state(); await t.run('(() => { __story.s.x = undefined; __story.s.z = NaN; __story.w.redraw(); })()'); await t.sleep(900); const back = await state();
  check('whatever led nowhere, one is back where one stood', back.x === stood.x && back.z === stood.z, JSON.stringify([stood.x, stood.z, back.x, back.z]));

  // ---- quest 2: Ayu, Putu, back to Ayu
  await near('ayu'); await press('KeyE'); await press('Digit1');
  check('Ayu accepts: step 1 (talk to Putu)', (await state()).step === 1);
  await near('putu'); await press('KeyE'); await press('Digit1');
  check('delivering to Putu: step 2', (await state()).step === 2);
  await near('ayu'); await t.sleep(1200);
  const s2 = await state();
  check('quest 2 completed', s2.quest === 'es' && s2.done.join() === 'subak,jago,warung', JSON.stringify({ quest: s2.quest, done: s2.done }));
  check('gauges after quest 2 (Pawongan +14, Palemahan −3)', JSON.stringify(s2.gauges) === JSON.stringify([60, 68, 61]), JSON.stringify(s2.gauges));
  await press('Digit1');
  check('quest 2 choice (Pawongan +6)', JSON.stringify((await state()).gauges) === JSON.stringify([60, 74, 61]), JSON.stringify((await state()).gauges));

  // ---- the save survives a reload (quest 3 in progress)
  await past();
  await near('made'); await press('KeyE'); await press('Digit1');
  const q3 = await S('s.quest().steps[1].target');
  await t.sleep(300);
  await tp(q3.x + 40, q3.z + 8, -2.4); await t.sleep(900);
  await t.shot('story-shots/play-board.png');
  const before = await state();
  await t.run('__story.save()');
  await t.goto(t.base + '');
  await t.until('!!window.__story && !document.getElementById("story").hidden', 90000);
  await t.sleep(1500);
  const after = await state();
  check('reload restores quest, step, gauges and position', after.quest === 'planche' && after.step === 1 && JSON.stringify(after.gauges) === JSON.stringify(before.gauges) && Math.abs(after.x - before.x) < 2 && Math.abs(after.z - before.z) < 2, JSON.stringify({ before: [before.quest, before.step, before.x, before.z], after: [after.quest, after.step, after.x, after.z] }));

  // ---- quest 3
  await tp(q3.x + 5, q3.z + 3, -2.4); await t.until('window.__story.s.step === 2', 16000); await t.sleep(300);      // one steps up to it and puts it down
  check('board delivered: step 2 is the photo', (await state()).step === 2);
  check('the photo step brings the golden hour', await S('s.golden') === true);
  check('the button says Take the photo', await t.run('!document.getElementById("story-act").hidden && document.querySelector("#story-act span").textContent') === 'Take the photo');
  await t.shot('story-shots/play-photo.png');
  await press('KeyE'); await t.sleep(300);
  const s3 = await state();
  check('the photo completes the third quest, the next is offered', s3.quest === 'pantai' && s3.done.length === 5, JSON.stringify({ quest: s3.quest, done: s3.done }));
  check('a message from Made asks one last question', await t.run('!document.getElementById("story-talk").hidden && document.querySelectorAll("#story-talk-choices button").length === 2'));
  check('gauges after quest 3 (Parahyangan +14, Pawongan +4, Palemahan +3)', JSON.stringify(s3.gauges) === JSON.stringify([74, 78, 64]), JSON.stringify(s3.gauges));
  await press('Digit1');
  check('quest 3 choice (Palemahan +6)', JSON.stringify((await state()).gauges) === JSON.stringify([74, 78, 70]), JSON.stringify((await state()).gauges));
  // ---- quests 4 to 7: the places with models
  await past();
  for (const [id, giver, via] of [['canang', 'ketut'], ['procession', 'luh'], ['marche', 'nengah', 'ayu'], ['filet', 'gede']]) {
    await near(giver); await press('KeyE'); await press('Digit1');
    check(id + ': accepted', (await state()).quest === id && (await state()).step === 1, JSON.stringify(await state()));
    if (via) { await near(via); await press('KeyE'); await press('Digit1'); }
    else { const spot = await S('s.quest().steps[1].target'); await tp(spot.x + 1.5, spot.z + 1.5, 0); await t.until('window.__story.s.step === 2', 16000); }
    check(id + ': the middle step is done', (s => s.step === 2 || s.done.includes(id))(await state()));      // the giver leads a day of their own: standing close by, they give thanks at once
    await near(giver); await t.sleep(1200);
    check(id + ': completed, one choice of two', (await state()).done.includes(id) && await t.run('document.querySelectorAll("#story-talk-choices button").length === 2'));
    await press('Digit1');
  }
  const end = await state();
  check('the three paid errands paid, the four others did not', end.purse.rp === 225000 && end.purse.log.length === 3, 'Rp ' + end.purse.rp);
  check('all ten done: free walk, gauges within 0..100', end.quest === null && end.done.length === 10 && end.gauges.every(g => g >= 0 && g <= 100), JSON.stringify([end.done.length, end.gauges]));
  check('the save is one life for all of Bali, and what belongs to the town', await t.run('(() => { const { v, towns } = JSON.parse(localStorage.getItem("mc-story-v2")); return v === 2 && Object.keys(towns).sort().join() === "Bali,Canggu" && !!towns.Bali.purse && !towns.Canggu.purse && towns.Canggu.done.length === 10; })()'));
  check('HUD says free walk', await t.run('document.getElementById("story-quest").textContent') === 'Free roam');
  await t.shot('story-shots/play-finished.png');
  await t.run('__story.save()');
  await t.goto(t.base + '');
  await t.until('!!window.__story && !document.getElementById("story").hidden', 90000);
  await t.sleep(1000);
  check('finished story reloads as finished', (await state()).quest === null);

  // ---- reset button (two taps)
  await t.run('document.getElementById("story-reset").click()');
  check('first tap asks to confirm', await t.run('document.getElementById("story-reset").textContent.trim()') === 'Sure?');
  await t.run('document.getElementById("story-reset").click()');
  const fresh = await state();
  check('second tap resets everything', fresh.quest === 'subak' && fresh.step === 0 && fresh.done.length === 0 && fresh.gauges.every(g => g === 50), JSON.stringify(fresh.gauges));
  // the first version kept Canggu's save flat under mc-story-v1: it is migrated to mc-story-v2 without deleting v1
  await t.goto(t.base + 'assets/LICENSES.txt');                                     // a page that does not save the story
  await t.sleep(800);
  await t.run('localStorage.removeItem("mc-story-v2"); localStorage.setItem("mc-story-v1", JSON.stringify({ x: -522, z: 40, yaw: -0.82, quest: "warung", step: 1, done: ["subak"], gauges: [51, 52, 53] }))');
  await t.goto(t.base + '');
  await t.until('!!window.__story && !document.getElementById("story").hidden', 90000);
  const old = await state();
  check('an old flat save is migrated to mc-story-v2', old.quest === 'warung' && old.step === 1 && old.gauges.join() === '51,52,53' && await t.run('!!localStorage.getItem("mc-story-v1") && JSON.parse(localStorage.getItem("mc-story-v2")).v === 2'), JSON.stringify([old.quest, old.step, old.gauges]));
  // damaged save falls back to a fresh game
  await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(800);
  await t.run('localStorage.removeItem("mc-story-v1"); localStorage.setItem("mc-story-v2", "{broken")');
  await t.goto(t.base + '');
  await t.until('!!window.__story && !document.getElementById("story").hidden', 90000);
  check('a damaged save starts again without error', (await state()).quest === 'subak' && t.errors.length === 0, 'errors ' + t.errors.length);
  check('no console output in story mode', t.logs.length === 0, t.logs.slice(0, 3).join(' | '));
  check('no page errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | '));
} finally { await t.close(); await Promise.all([driving, trading, drinking, doing, peopled, settling, living, touring, bathing, sipping, gathering, minding, shining, ringing, daring]); }      // its own browser first: with STORY_BROWSERS=1 the others wait for that place
fs.writeFileSync('story-play.json', JSON.stringify(results, null, 1));
console.log(results.filter(r => !r[1]).length ? 'FAILED: ' + results.filter(r => !r[1]).map(r => r[0]).join('; ') : 'ALL PASS (' + results.length + ')');
