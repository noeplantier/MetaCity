// What one does with others in the Island Story besides talking, in headless Chrome with real keys and clicks: the menu of
// gestures, dancing alone and with somebody, courting, a shove, a fight, a hand to get up by, and the pecalang when it goes
// too far. story-play.mjs runs it beside the quests; alone: node tools/story-together.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function together(root, check) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, T = s.together, F = T.scuffle, W = s.watch; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (code, ms = 120) => { await t.key('keyDown', code); await t.sleep(40); await t.key('keyUp', code); await t.sleep(ms); };
  const pick = id => t.run(`(() => { const find = () => document.querySelector('#story-moves [data-move="${id}"]'); if (!find()) document.querySelector('#story-moves [data-move="dance"]')?.click(); const b = find(); b?.click(); return !!b; })()`);
  const shown = id => t.run(`(() => { const e = document.getElementById('${id}'), r = e.getBoundingClientRect(); return !e.hidden && r.width > 20 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && getComputedStyle(e).visibility === 'visible'; })()`);
  // before somebody of the town who may be quarrelled with, on open ground; `calm`: how easily they are taken up on it
  const meet = async (not = []) => {
    await S('(T.reset(), W.reset(), s.close(), s.city.drawer.hide(), s.body.f && (s.body.f.hurt = 0), 1)');
    const who = await S(`(() => {
      for (const p of s.folk.around(s.s.x, s.s.z, 400).filter(p => p.kind !== 'procession' && !p.till && !p.m)) {
        const w = s.folk.person(p); if (${JSON.stringify(not)}.includes(w.id) || w.live?.seated > 0 || w.live?.act === 'pray' || w.soul.real || s.folk.aged(p)) continue;
        if (s.drive.temple(p.x, p.z) < 12 || s.stage.company.procession.some(q => q.at && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 40)) continue;
        for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = p.x + Math.sin(a) * 1.15, z = p.z - Math.cos(a) * 1.15; if (!s.open(x, z) || !s.open(p.x + Math.sin(a) * 3, p.z - Math.cos(a) * 3)) continue; if (Array.from({ length: 8 }, (_, i) => s.open(x + Math.sin(i * 0.785) * 1.4, z - Math.cos(i * 0.785) * 1.4)).filter(Boolean).length < 6) continue;
          s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = a + Math.PI; s.w.redraw(); return w.id; }
      }
      return null; })()`);
    await t.sleep(500); return who;
  };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(400);
    await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    await t.goto(t.base + ''); await t.until('!!window.__story && !!__story.stage?.ready && !!__story.lives', 90000); await t.sleep(400);
    await S('(s.close(), s.city.drawer.hide(), 1)');

    // ---- the menu, and dancing alone
    check('gestures: the button is there, the menu closed', await shown('story-more') && !(await S('T.open')));
    await press('KeyF', 400); const words = await t.run(`(() => JSON.stringify([...document.querySelectorAll('#story-moves button')].map(b => { const r = b.getBoundingClientRect(); return { id: b.dataset.move, size: Math.round(Math.min(r.width, r.height)), in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })))()`).then(JSON.parse);
    check('gestures: F opens the wheel, all of it in the picture', words.length >= 6 && words.every(w => w.in), JSON.stringify(words)); check('what one touches is 48 pixels wide or more, and apart', words.every((w, i) => w.size >= 48 && words.every((v, k) => k <= i || Math.hypot(v.x - w.x, v.y - w.y) > 47)));
    check('eat, drink, pay and wave are on the near ring', ['wave', 'eat', 'drink', 'pay'].every((id, i) => words[i].id === id), words.map(w => w.id).join());
    await S('(s.bazaar.eco.put("pisang"), T.fill(), 1)'); await pick('eat'); await t.sleep(300); check('Eat, from the bag', await S('!s.bazaar.eco.hold("pisang") && !T.open')); await t.sleep(2600); await press('KeyF');
    await pick('club'); await t.sleep(500);
    check('one dances alone', await S('T.dancing?.id === "club" && T.body(false).state === "dance"') && await t.run('document.getElementById("story-act").textContent.includes("Stop dancing")'));
    await press('KeyE'); check('the main button ends the dance', await S('!T.dancing'));
    await S('(T.dance(0), 1)'); await t.key('keyDown', 'KeyW'); await t.sleep(500); await t.key('keyUp', 'KeyW'); check('walking on ends it too', await S('!T.dancing'));

    // ---- with somebody
    const first = await meet(); check('somebody is at hand', !!first && await S('!!T.whom()'), first || '');
    await press('KeyF'); check('the menu has what one does with somebody', await S('["invite", "court", "wave", "shove", "strike"].every(k => T.menu().some(m => m.id === k))'));
    await press('Escape'); await S('(T.invite(T.whom(), true), 1)'); await t.until('window.__story.together.partner?.pose?.state === "dance"', 5000); await t.sleep(600);      // they come over first, from two metres away or from one; then they keep at it
    const pair = await S('T.partner && { gap: Math.hypot(T.partner.x - s.s.x, T.partner.z - s.s.z), state: T.partner.pose?.state, facing: Math.cos(T.partner.heading - s.heading) }');
    check('two dance face to face, on one beat', pair?.state === 'dance' && pair.gap > 0.5 && pair.gap < 1 && pair.facing < -0.8, JSON.stringify(pair));
    const at = await S('[T.partner.from, T.partner.id]'); await press('KeyE'); check('they stop together', await S('!T.dancing && T.leaving.length === 1'));
    await t.until('!__story.together.leaving.length', 30000); check('the other goes back to their day', await S('!T.leaving.length && !T.busy'), JSON.stringify(at));

    // ---- courting: a word, an answer, and a no that stays a no
    await meet(); await press('KeyF'); await pick('court'); await t.sleep(500);
    const said = await t.run('document.getElementById("story-talk-text").textContent'); check('one may court somebody: they answer', !!(await S('!!s.talking')) && said.length > 5, said);
    await S('(s.close(), 1)');

    // ---- a shove: words, no drums
    const other = await meet([first]); await press('KeyF'); await pick('shove'); await t.sleep(700);
    check('a shove: they reel and say so, and no kulkul sounds', await S('F.now && W.level === 0 && ["reel", "scold", "warn", "fight", "flee"].includes(F.now.mode)'), other + ' ' + await S('F.now?.mode'));

    // ---- a fight
    await S('(F.now ? 0 : T.go(T.whom(), "shove"), F.now.nerve = 0.95, F.now.anger = 0, T.go(F.now.p.folk || T.whom(), "strike"), 1)'); await t.sleep(1500);
    check('a blow is an attack: one kulkul, and they answer', await S('W.level > 0 && F.now?.mode === "fight" && F.on'), JSON.stringify(await S('[W.level, F.now?.mode]')));
    check('the buttons are those of a fight', await shown('story-stop') && await t.run('document.getElementById("story-more").dataset.mode === "shield" && document.getElementById("story-act").textContent.includes("Punch")'));
    await t.key('keyDown', 'KeyF'); await t.sleep(200); check('F held: one’s guard is up', await S('F.shield && T.body(false).state === "shield"')); await t.key('keyUp', 'KeyF'); await t.sleep(80);
    check('and down again', await S('!F.shield'));
    for (let i = 0; i < 30 && await S('F.now?.mode === "fight"'); i++) await press('KeyE', 520);
    check('it ends with somebody down, nobody dead', await S('F.now?.mode === "lies" || F.now?.mode === "yield" || !F.now'), JSON.stringify(await S('[F.now?.mode, W.level, s.body.f?.hurt]')));
    await t.sleep(1000);
    if (await S('F.fallen')) { check('one may give a hand up', await t.run('document.getElementById("story-act").textContent.includes("Help")')); await press('KeyE'); await t.until('__story.together.scuffle.now?.mode !== "lies"', 6000); check('they get up', await S('F.now?.mode !== "lies"')); }

    // ---- enough, then the pecalang
    await meet([first, other]); await S('(T.go(T.whom(), "strike"), F.now.nerve = 0.95, 1)'); await t.sleep(1300); await press('KeyX', 300);
    check('X: one stops, and it is over', await S('!F.on && W.level > 0'));
    await meet([first, other]); await S('(T.go(T.whom(), "strike"), F.now.nerve = 0.95, 1)'); await t.sleep(900); const rp = await S('s.bazaar.eco.balance'); await S('(W.raise(5, "attack"), 1)');
    await t.until('!!__story.together.scuffle.guards', 4000); check('five kulkul: two pecalang come', await S('F.guards?.men.length === 2'));
    await t.until('!!__story.together.scuffle.guards?.told', 16000);
    check('they part the two, without a hand on anyone', await S('!!F.guards?.told && !F.on && F.guards.men.every(q => Math.hypot(q.x - s.s.x, q.z - s.s.z) > 0.8)'), JSON.stringify(await S('F.guards?.men.map(q => +Math.hypot(q.x - s.s.x, q.z - s.s.z).toFixed(2))')));
    check('the fine is paid, and one is free', await S('s.bazaar.eco.balance').then(v => v < rp || rp === 0) && await S('W.level <= 1 && !s.caught'));
    await S('(() => { for (let k = 0; k < 16; k++) { const a = s.heading + k * Math.PI / 8; if ([0.5, 1, 1.5, 2].every(r => s.open(s.s.x + Math.sin(a) * r, s.s.z - Math.cos(a) * r))) { s.heading = s.cam.yaw = a; s.w.redraw(); return k; } } return -1; })()'); await t.sleep(300);
    await t.key('keyDown', 'KeyW'); const p0 = await S('[s.s.x, s.s.z]'); await t.sleep(1200); await t.key('keyUp', 'KeyW'); const p1 = await S('[s.s.x, s.s.z]'); check('one walks away', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.5);

    // ---- not everywhere, not with everybody
    await meet(); const holy = await S('(() => { const p = T.whom(), was = s.drive.temple; s.drive.temple = () => 3; T.go(p, "strike"); s.drive.temple = was; return [!!F.now, W.level]; })()'); check('never on holy ground', holy[0] === false && holy[1] === 0);
    check('gestures: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await together(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
