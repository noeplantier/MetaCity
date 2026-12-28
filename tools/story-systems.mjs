// What the island does with one, and one with it, in headless Chrome with real keys and clicks: macaques that steal.
// Beside the quests in story-play.mjs; alone: node tools/story-systems.mjs   (one browser, about a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// One is stood beside a macaque that has made up its mind; it takes the phone and is off, and one buys it back.
async function thieves(t, { R, J, press, say }) {
  await t.goto(t.base + '?town=Uluwatu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives', 60000);
  const set = what => J(`(() => { const s = __story, T = s.fauna.apes; s.close(); s.mood = 'day'; s.paintSky(); s.thieves.reset(); for (const a of T.pack.filter(a => a.build === 'betina')) for (let k = 0; k < 24; k++) { const q = k * 0.262, x = a.x + Math.sin(q) * 4, z = a.z - Math.cos(q) * 4, w = s.open(x, z) && T.way(a, x, z);
    if (!w || Math.hypot(w[0] - x, w[1] - z) > 0.6) continue; s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = q; window.__a = a; s.thieves.soon = 1e9; s.thieves.begin(a, '${what}'); s.w.redraw(); return true; } return false; })()`);
  await R(`(() => { const e = __story.bazaar.eco; e.put('pisang', 2); e.put('kacamata'); })()`);
  say('a macaque makes up its mind', await set('phone')); say('it takes the phone out of the bag', await t.until(`__story.thieves.gone === 'phone'`, 20000));
  await press('KeyG'); say('no phone while it has it, and the button says so', await J(`[__story.city.drawer.open, document.getElementById('story-phone').classList.contains('gone')]`).then(v => !v[0] && v[1]));
  say('it runs off and sits down with it, out of reach', await t.until(`__story.thieves.now?.phase === 'keep'`, 12000) && await J(`Math.hypot(__a.x - __story.s.x, __a.z - __story.s.z) > 2.4 && __a.loot === 'phone'`));
  await R(`(() => { const s = __story, a = __a; for (let k = 0; k < 24; k++) { const q = a.heading + k * 0.262, x = a.x + Math.sin(q) * 2, z = a.z - Math.cos(q) * 2; if (s.open(x, z)) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = Math.atan2(a.x - x, -(a.z - z)); break; } } s.w.redraw(); })()`); await t.sleep(500);
  const label = await R('document.getElementById("story-act").textContent'); say('one offers it something to eat', /Offer it: banana/.test(label), label);
  await press('KeyE'); say('a banana for a phone', await t.until(`!__story.thieves.gone && !__story.thieves.now`, 15000) && await J(`__story.bazaar.eco.hold('pisang') === 1`));
  await t.sleep(1200); await press('KeyG', 400); say('and the phone works again', await J('__story.city.drawer.open && !document.getElementById("story-phone").classList.contains("gone")')); await press('Escape');
  await R(`__story.wear('glasses')`); say('sunglasses are worn once put on', await J(`__story.wears('glasses') && __story.playerTone.glasses === 'dark'`)); await R('__story.save()');
  say('a macaque fancies them too', await set('glasses') && await t.until(`__story.thieves.gone === 'glasses'`, 20000) && await J(`!__story.wears('glasses') && !__story.playerTone.glasses`));
  await t.goto(t.base + '?town=Uluwatu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives', 60000); say('nothing is lost for good: they are back after a reload', await J(`__story.wears('glasses') && !__story.thieves.gone`));
}

const PARTS = { thieves };
/// `STORY_SYSTEMS=thieves`: only those parts, to go over a failure alone.
export async function systems(root, check) {
  const only = process.env.STORY_SYSTEMS?.split(','), t = await session({ root, mobile: false, width: 800, height: 520, scale: 1 }), R = q => t.run(q), J = async q => { const v = await R(`JSON.stringify(${q})`); return v === undefined ? v : JSON.parse(v); };
  const press = async (code, wait = 200) => { await t.hold(code, 40); await t.sleep(wait); };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await R('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2")');
    for (const [name, part] of Object.entries(PARTS)) { if (only && !only.includes(name)) continue; try { await part(t, { R, J, press, say: (what, ok, detail = '') => check(`${name}: ${what}`, !!ok, detail) }); } catch (error) { check(`${name}: gone through to the end`, false, String(error).slice(0, 300)); } }
    check('systems: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await systems(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
