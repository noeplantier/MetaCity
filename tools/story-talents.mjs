// What each of the five does better than anybody else in the Island Story, in headless Chrome with real keys and clicks: the
// panel that says so, and the five moves: a sweep and a silat form, a dance people stop for, full gas and a cousin's scooter, a
// portrait that is paid, a surge in the water. Alone: node tools/story-talents.mjs web/island
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function talents(root, check) {
  const t = await session({ root, mobile: false, width: 900, height: 620, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, T = s.talents, F = s.together.scuffle; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (code, ms = 120) => { await t.key('keyDown', code); await t.sleep(40); await t.key('keyUp', code); await t.sleep(ms); };
  const seen = id => t.run(`(() => { const e = document.getElementById('${id}'), r = e.getBoundingClientRect(); return !e.hidden && r.width > 20 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && getComputedStyle(e).visibility === 'visible'; })()`);
  // plays `who`, in their own clothes, with nothing under way
  const be = async who => { await S(`(s.close(), s.city.drawer.hide(), s.together.reset(), s.watch.reset(), T.reset(), s.wardrobe.pick({ who: ${JSON.stringify(who)}, style: 'harian' }), 1)`); await t.sleep(300); };
  // before somebody of the town one may quarrel with, on open ground away from any temple
  const met = [], meet = async (tries = 5) => {
    const who = await S(`(() => { s.together.reset(); s.watch.reset(); if (s.body.f) s.body.f.hurt = 0;
      for (const p of s.folk.around(s.s.x, s.s.z, 400).filter(p => p.kind !== 'procession' && !p.till && !p.m)) {
        const w = s.folk.person(p); if (w.live?.seated > 0 || w.live?.act === 'pray' || w.soul.real || s.folk.aged(p) || ${JSON.stringify(met)}.includes(w.id) || s.drive.temple(p.x, p.z) < 14 || s.stage.company.procession.some(q => q.at && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 45)) continue;
        for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = p.x + Math.sin(a) * 1.15, z = p.z - Math.cos(a) * 1.15; if (!s.open(x, z) || !s.open(p.x + Math.sin(a) * 3, p.z - Math.cos(a) * 3) || Array.from({ length: 8 }, (_, i) => s.open(x + Math.sin(i * 0.785) * 1.4, z - Math.cos(i * 0.785) * 1.4)).filter(Boolean).length < 7) continue;
          s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = a + Math.PI; s.w.redraw(); return w.id; }
      }
      return null; })()`);
    await t.sleep(500); met.push(who); return who && tries && !(await S('!!s.together.whom()')) ? meet(tries - 1) : who;      // some are only passing: the next one
  };
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300);
    await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story && !!__story.stage?.ready && !!__story.lives && __story.settled', 90000); await t.sleep(400);
    await S('(s.close(), s.city.drawer.hide(), 1)');

    // ---- the panel: who is the best at what, before one plays them
    await t.run('document.getElementById("story-who").click()'); await t.sleep(300);
    const told = []; for (const who of ['komang', 'kadek', 'rafi', 'lea', 'jake']) {
      await t.run(`document.querySelector('.cast-hero[data-who="${who}"]').click()`); await t.sleep(120);
      told.push(await t.run(`(() => { const e = document.getElementById('cast-talent'), q = s => e.querySelector(s); return [q('h4').textContent, q('header p').textContent, e.querySelectorAll('dd').length, e.querySelectorAll('li').length, q('.move b').textContent, q('.move span').textContent, e.querySelectorAll('dd i.on').length].join('|'); })()`).then(s => s.split('|')));
    }
    check('each of the five has a trade of their own, said in the panel', new Set(told.map(x => x[0])).size === 5 && new Set(told.map(x => x[4])).size === 5 && told.every(x => x[1].length > 40 && x[2] === '5' && x[3] === '3' && x[5].length > 40), told.map(x => x[0] + ': ' + x[4]).join(', '));
    check('nobody is the best at everything', told.every(x => +x[6] >= 17 && +x[6] <= 20), told.map(x => x[6]).join());
    await t.run('document.getElementById("cast-done").click()'); await t.sleep(300);
    check('their move has its button, whole and in the picture', await seen('story-gift'), await t.run('document.getElementById("story-gift").getAttribute("aria-label")'));

    // ---- Komang: a form, then a fight that ends with a sweep
    await be('komang'); const first = await meet(); check('somebody is at hand', !!first, first || '');
    await S('(s.s.x += Math.sin(s.heading + Math.PI) * 2.2, s.s.z -= Math.cos(s.heading + Math.PI) * 2.2, 1)'); await t.sleep(200);
    await press('KeyR', 700); check('R: Komang goes through a form', await S('T.doing("form") && T.body(false).state === "form"'), await S('T.why()'));
    await t.until('!__story.talents.on', 9000); check('after it a blow lands twice as hard, for a minute', await S('T.ready > 50 && Math.abs(T.blow() - 3.4) < 0.01'), await S('[T.ready, T.blow()].map(v => +v.toFixed(2)).join()'));
    let at = []; for (let k = 0; k < 3 && !at[0]; k++) {          // some run, some give way: try another
      await meet(); await S('(T.back = 0, T.ready = 0, s.together.go(s.together.whom(), "shove"), 1)'); await t.sleep(600); await S('(F.now && (F.now.nerve = 0.95, F.now.anger = 0, s.together.go(F.now.p.folk || s.together.whom(), "strike")), 1)'); await t.sleep(1600); at = await S('[F.on, F.now?.mode]');
    }
    await press('KeyR', 1700); check('in a fight the sweep puts them on the ground', at[0] && ['lies', 'yield', 'flee', undefined].includes(await S('F.now?.mode')), at.join() + ' → ' + await S('F.now?.mode'));
    await press('KeyR', 200); check('and it has to come back before it is used again', await S('T.back > 4'), await S('T.back'));

    // ---- Kadek: they stop, they watch, they tip
    await be('kadek'); await meet(); let rp = await S('s.bazaar.eco.balance'); await press('KeyR', 900);
    check('Kadek dances a legong', await S('T.doing("legong") && T.body(false).dance === "legong"'), await S('T.why()'));
    await t.sleep(9000); const stood = await S('T.on?.seen.size || 0'); await press('KeyR', 300); check('whoever passes stops, and leaves something', stood > 0 && await S('s.bazaar.eco.balance') > rp, `${stood} watched, ${rp} → ${await S('s.bazaar.eco.balance')}`);
    await S('(T.back = 0, 1)'); check('never at a temple', (await S('(() => { const was = s.drive.temple; s.drive.temple = () => 2; const w = T.why(); s.drive.temple = was; return w; })()')).includes('sacred'));

    // ---- Rafi: a whistle, a scooter, full gas
    await be('rafi'); await press('KeyR', 900); const lent = await S('(() => { const v = s.drive.fleet.get("cousin:scooter"); return v ? { x: v.m.x, z: v.m.z, far: Math.hypot(v.m.x - s.s.x, v.m.z - s.s.z) } : null; })()');
    check('a cousin leaves a scooter by the road', !!lent && lent.far < 60, lent ? lent.far.toFixed(1) + ' m away' : await S('T.why()'));
    if (lent) {
      await S('(s.s.x = s.drive.fleet.get("cousin:scooter").m.x + 0.9, s.s.z = s.drive.fleet.get("cousin:scooter").m.z, s.w.redraw(), 1)'); await t.sleep(700); await press('KeyE', 1500);
      check('and one rides it', await S('!!s.drive.riding'), await t.run('document.getElementById("story-act").textContent')); await S('(T.back = 0, 1)');
      const pull = await S('[T.wheels("scooter").pull, T.wheels("car")]'); await press('KeyR', 200); check('full gas: it pulls nearly twice as hard, on two wheels only', await S('T.doing("boost")') && await S('T.wheels("scooter").pull') > pull[0] * 1.8 && pull[1] === null, JSON.stringify(pull));
      await t.key('keyDown', 'KeyW'); await t.sleep(1500); await t.key('keyUp', 'KeyW'); check('it is gone after five seconds', await t.until('!__story.talents.on', 6000)); await S('(s.drive.riding && (s.drive.riding.m.v = 0), 1)'); await t.sleep(300); await press('KeyE', 1200);
      if (await S('!!s.drive.riding')) await S('(s.drive.off?.(), 1)');
    }

    // ---- Léa: the magazine pays, once a day for the same face
    await be('lea'); const face = await meet(); const bank = await S('s.bazaar.eco.s.bank'); await press('KeyR', 900);
    const paid = await S('s.bazaar.eco.s.bank') - bank; check('a portrait is paid into the account', paid >= 9000 && paid <= 60000, `${face}: ${paid}`);
    await S('(T.back = 0, 1)'); check('the same face once a day', await S('(() => { const [id, day] = [...T.shots].at(-1) || [], who = T.sitter()?.id; return day === T.day && (who === id ? /today/.test(T.why()) : true); })()'), await S('[T.why(), T.sitter()?.id, [...T.shots], T.day]').then(JSON.stringify));
    check('Léa bargains better than anybody: an eighth less', await S('T.of("price")') < 1);

    // ---- Jake: as fast as anybody has ever seen
    await be('jake'); await press('KeyR', 200); check('a surge on foot', await S('T.doing("surge") && T.stride >= 1.5'), await S('T.stride')); await t.until('!__story.talents.on', 6000);
    check('and it passes', await S('T.stride < 1.2 && T.back > 5'));

    // ---- a talk, a panel: the button goes
    await S('(T.reset(), s.wardrobe.show(true), 1)'); await t.sleep(300); check('the button leaves with the panel', !(await seen('story-gift'))); await S('(s.wardrobe.show(false), 1)');
    check('talents: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await talents(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
