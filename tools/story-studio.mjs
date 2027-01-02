// Plays the page one lands on, the camera of one's own and the trailer, in headless Chrome:
//   node tools/story-studio.mjs web/island [--shots <folder>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { session } from './story-lib.mjs';

const UP = '!!window.__story?.stage?.ready && __story.settled && !__story.away && !!__story.city?.net';

export async function studio(root, check, shots) {
  const shot = async (t, name) => { if (shots) await t.shot(path.join(shots, name + '.png')); };
  // the page one lands on: nothing wider than the screen, the game ready behind it, and out of the way at a press
  for (const [name, mobile, width, height] of [['phone', true, 390, 844], ['side', true, 844, 390], ['desk', false, 1440, 900]]) {
    const t = await session({ root, mobile, width, height, scale: 1, landing: true });
    try {
      await t.goto(t.base); const there = await t.until('document.querySelector("#landing .ld-play")?.getClientRects().length && document.querySelector("#landing img").complete', 15000); await t.sleep(500); await shot(t, 'landing-' + name);
      const at = JSON.parse(await t.run('(() => { const l = document.getElementById("landing"), b = l.querySelector(".ld-play").getBoundingClientRect(); return JSON.stringify({ wide: l.scrollWidth - innerWidth, h: b.height, seen: b.bottom < innerHeight && b.top > 0, soon: /Coming soon/.test(l.textContent), price: /Rp|\\$|€|USD/.test(l.textContent), broken: [...l.querySelectorAll("img")].filter(i => i.complete && !i.naturalWidth).length, mail: !!l.querySelector("a[href^=mailto]") }); })()'));
      check(`landing ${name}: it opens, whole, with its button in sight`, there && at.wide <= 0 && at.h >= 44 && at.seen && !at.broken, JSON.stringify(at)); check(`landing ${name}: no price, no dead link to buy`, at.soon && !at.price && !at.mail, JSON.stringify(at));
      if (shots) { for (const [i, q] of [[1, '.ld-gallery'], [2, '.ld-offer']]) { await t.run(`(document.querySelector('${q}').scrollIntoView({ block: 'center' }), 1)`); await t.sleep(700); await shot(t, `landing-${name}-${i}`); } }
      if (name === 'side') continue;
      await t.run('(document.querySelector("#landing .ld-play").click(), 1)'); const plays = await t.until(`!document.getElementById("landing") && ${UP}`, 60000); check(`landing ${name}: one press, and one plays`, plays);
      const n = JSON.parse(await t.run('localStorage.getItem("mc-island-stats")')); check(`landing ${name}: seen and played, counted once`, n.landing?.n === 1 && n.play?.n === 1 && !n['buy-click'], JSON.stringify(n));
      if (name === 'phone') { await t.goto(t.base); await t.sleep(1500); check('landing: not again in the same visit', !await t.run('!!document.getElementById("landing")')); }
      check(`landing ${name}: no error in the page`, !t.errors.length, JSON.stringify(t.errors).slice(0, 300));
    } finally { await t.close(); }
  }
  // the camera
  const t = await session({ root, mobile: false, width: 900, height: 560, scale: 1 }), kept = fs.mkdtempSync(path.join(os.tmpdir(), 'island-studio-')), S = e => t.run(`JSON.stringify((() => { const s = __story, d = s.studio; return ${e}; })())`).then(v => (v === undefined ? v : JSON.parse(v)));
  try {
    await t.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: kept, eventsEnabled: false }).catch(() => t.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: kept }));
    await t.goto(t.base + '?town=Canggu&skip=1&q=1'); await t.until(UP, 60000); await t.sleep(600); const from = await S('({ x: s.s.x, z: s.s.z, mood: s.mood ?? null, step: s.s.step })');
    await t.run('(document.querySelector("#story-menu").click(), document.querySelector("#story-panel [data-open=studio]").click(), 1)'); await t.sleep(700); check('studio: the menu opens it, and the rest of the interface goes', await S('d.on && !document.getElementById("story-studio-panel").hidden && !document.getElementById("story-card").getClientRects().length && ["story-act", "story-gift", "story-dash"].every(i => !document.getElementById(i).getClientRects().length)')); await shot(t, 'studio');
    await S('(d.ui.height.input.value = 12, d.ui.height.input.oninput(), d.ui.lens.input.value = 35, d.ui.lens.input.oninput(), 1)'); await t.sleep(200); check('studio: height and lens are those asked for', await S('Math.abs(s.pose.eye[1] - s.w.ground(s.pose.eye[0], s.pose.eye[2]) - 12) < 0.2 && Math.abs(s.pose.fov - 35 * Math.PI / 180) < 0.01'));
    const e0 = await S('d.eye'); await t.hold('KeyW', 700); const e1 = await S('d.eye'); check('studio: it goes where one steers, and the one played stays', Math.hypot(e1[0] - e0[0], e1[2] - e0[2]) > 0.8 && await S(`Math.hypot(s.s.x - ${from.x}, s.s.z - ${from.z}) < 0.05`), JSON.stringify([e0, e1]));
    await S('([...d.ui.moodRow.children].find(b => b.dataset.mood === "golden").click(), d.ui.blurBtn.click(), d.ui.frameBtns[1].click(), 1)'); await t.sleep(900); await shot(t, 'studio-golden'); check('studio: the hour changes', await S('s.sky === "golden"'));
    await S('(d.ui.photoBtn.click(), 1)'); const png = await t.until('!!__story.photo?.size', 8000); await t.sleep(600); const file = fs.readdirSync(kept).find(f => f.endsWith('.png')); check('studio: a picture is saved, whole', png && file === 'island-story-canggu.png' && fs.statSync(path.join(kept, file)).size > 100000, String(file)); if (shots && file) fs.copyFileSync(path.join(kept, file), path.join(shots, 'photo.png'));
    check('studio: and counted', await t.run('JSON.parse(localStorage.getItem("mc-island-stats"))["photo-export"].n === 1'));
    // the trailer, to its end; nothing of it is kept in the save, and nobody has moved
    const saved = await t.run('localStorage.getItem("mc-story-v1")'); await S('(window.__film = null, addEventListener("island:trailer", () => { window.__film = true; }), d.ui.trailerBtn.click(), 1)'); await t.sleep(3200); const mid = await S('({ on: d.rolling, x: s.s.x, hidden: s.actors()[0].hidden === true })'); await shot(t, 'trailer-1'); await S('(s.save(), 1)'); check('trailer: it turns, and where the shots are made is not saved', mid.on && mid.hidden && Math.abs(mid.x - from.x) > 5 && await t.run('localStorage.getItem("mc-story-v1")') === saved, JSON.stringify(mid));
    await t.sleep(7400); await shot(t, 'trailer-2'); await t.sleep(7000); await shot(t, 'trailer-3'); const film = await t.until('window.__film', 20000); await t.sleep(900); const reel = fs.readdirSync(kept).find(f => /^island-story-trailer\.(webm|mp4)$/.test(f)); check('trailer: a film is saved', film && !!reel && fs.statSync(path.join(kept, reel)).size > 300000, `${reel} ${reel ? fs.statSync(path.join(kept, reel)).size : 0}`); if (shots && reel) fs.copyFileSync(path.join(kept, reel), path.join(shots, reel));
    check('trailer: one is back where one was', await S(`!d.rolling && Math.hypot(s.s.x - ${from.x}, s.s.z - ${from.z}) < 0.1 && s.s.step === ${from.step}`));
    await t.key('keyDown', 'Escape', 'Escape'); await t.key('keyUp', 'Escape', 'Escape'); await t.sleep(900); check('studio: Escape puts everything back', await S(`!d.on && !s.immersive && (s.mood ?? null) === ${JSON.stringify(from.mood)} && !!document.getElementById("story-card").getClientRects().length`));
    check('studio: no error in the page', !t.errors.length, JSON.stringify(t.errors).slice(0, 400));
  } finally { await t.close(); fs.rmSync(kept, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const [root = 'web/island'] = process.argv.slice(2), i = process.argv.indexOf('--shots'), shots = i > 0 ? process.argv[i + 1] : null; let ok = 0; const bad = [];
  await studio(path.resolve(root), (name, pass, more = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || !more ? '' : ' — ' + more}`); if (pass) ok++; else bad.push(name); }, shots);
  console.log(`${ok} pass, ${bad.length} fail`); process.exit(bad.length ? 1 : 0);
}
