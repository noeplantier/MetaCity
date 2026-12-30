// The street of the night at Sanur (data/clubs.json: the plan with a `night`; js/nights.js, arcade.js, nightware.js), in headless
// Chrome: its lights, whoever minds the door, somebody who has had one too many and what one answers them, stepping in for
// somebody else, the claw one really drives and the light one stops. The game's clock is wound by hand, so that a minute of it
// takes a second.
//   node tools/story-night.mjs [web/island]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const WIND = `(() => { const s = __story, W = s.w; let now = performance.now(); window.requestAnimationFrame = () => 0; W.redraw = () => {}; s.close(); s.mood = 'evening'; s.paintSky(); if (s.city.moments) s.city.moments.wait = 1e9;
  const N = window.N = s.city.nights, H = window.H = s.city.haunts, l = N.lane, a = l.c.turn * Math.PI / 180, ux = -Math.cos(a), uz = -Math.sin(a); window.uv = p => { const dx = p.x - l.c.x, dz = p.z - l.c.z; return [+(dx * ux + dz * uz).toFixed(2), +(dz * ux - dx * uz).toFixed(2)]; };
  window.wind = (seconds, keys = [], until = null) => { s.keys.clear(); for (const k of keys) s.keys.add(k); let ok = !until; for (let i = 0; i < seconds * 30; i++) { now += 1000 / 30; s.step(1 / 30, now); if (until && until()) { ok = true; break; } } s.keys.clear(); return ok; };
  window.stand = (u, w, deg = 180) => { s.close(); s.acting = null; [s.s.x, s.s.z] = l.at(u, w); s.speed = 0; s.roam.up = s.roam.fall = 0; s.heading = s.cam.yaw = l.heading(deg); wind(0.3); };
  window.heard = []; const say = N.say.bind(N); N.say = (p, text, ms) => { heard.push([p.key, text]); say(p, text, ms); }; window.quiet = () => { N.drop(); N.wait = 1e9; heard.length = 0; }; window.main = () => document.querySelector('#story-act') || null; })()`;

export async function night(root, check) {
  const t = await session({ root, mobile: false, width: 720, height: 460, scale: 1 }), J = async code => JSON.parse(await t.run(`(() => { const s = __story; ${code} })()`) ?? 'null');
  try {
    await t.goto(`${t.base}?town=Sanur&skip=1&q=2`); await t.until(`!!window.__story?.stage?.ready && __story.settled && !__story.away && !!__story.city?.nights?.lane && (__story.w.rooms || []).some(r => r.word === 'kedip')`, 60000); await t.sleep(400); await t.run(WIND);

    // ---- its colours: the lamps around one, in the renderer's own list
    const lit = await J(`stand(0, 2); const R = __renderer(); R.nearLamps({ focus: { x: s.s.x, z: s.s.z }, eye: [s.s.x, 12, s.s.z] }); const L = R.scene.lampsAt, n = L?.count || 0, kinds = new Set(); for (let i = 0; i < n; i++) { const [r, g, b] = L.tints.slice(i * 3, i * 3 + 3), m = Math.max(r, g, b); kinds.add(b === m && r > b * 0.4 ? 'violet' : b === m ? 'blue' : g === m ? 'green' : g < r * 0.4 ? 'red' : 'warm'); } return JSON.stringify({ n, kinds: [...kinds] });`);
    check('the lane is lit in blue, violet, green and red', ['blue', 'violet', 'green', 'red'].every(k => lit.kinds.includes(k)) && lit.n <= 16, JSON.stringify(lit));

    // ---- whoever minds the door
    const door = await J(`stand(1, 20.4); const said = wind(6, [], () => heard.some(h => h[0] === 'kunang')), g = N.guard, me = s.folk.around ? s.folk.around(g.at.x, g.at.z, 1)[0] : null; wind(1); return JSON.stringify({ said, line: heard[0]?.[1], at: uv(g.at), open: s.open(g.at.x, g.at.z), offer: s.city.offer()?.label || null, known: !!me });`);
    check('somebody minds the door and welcomes one', door.said && door.line && Math.hypot(door.at[0] - 2.35, door.at[1] - 17.75) < 0.6, JSON.stringify(door));

    // ---- somebody comes up to one; the button, the answers, a clear no
    const comes = await J(`quiet(); stand(0.3, 5); N.start('suitor', 'setengah'); const near = wind(40, [], () => N.offer()), p = N.parts[0], o = s.city.offer(); const r = { near, label: o?.label, d: +Math.hypot(p.at.x - s.s.x, p.at.z - s.s.z).toFixed(2), rep: s.bonds.s.rep }; s.city.begin(o); wind(0.2); r.answers = [...document.querySelectorAll('#story-talk button, .story-talk button, [data-choice]')].map(b => b.textContent.trim()).filter(Boolean); r.asked = !!s.talking; return JSON.stringify(r);`);
    check('somebody who has had one too many comes up to one', comes.near && comes.label === 'Answer them' && comes.d > 0.9 && comes.d < 2.4 && comes.asked, JSON.stringify(comes));
    const no = await J(`const b = [...document.querySelectorAll('button')].find(b => /That’s a clear one/.test(b.textContent)); b?.click(); wind(0.3); const over = wind(60, [], () => !N.now); return JSON.stringify({ clicked: !!b, over, rep: s.bonds.s.rep, door: N.regard(), said: heard.map(h => h[1]).slice(-2), shut: !s.talking });`);
    check('a clear no is heard, and costs nothing', no.clicked && no.over && no.rep === comes.rep && no.door === 0 && no.shut, JSON.stringify(no));

    // ---- one walks on: they come after, then understand
    const walks = await J(`quiet(); stand(0.3, 7); N.start('suitor', 'lagu'); wind(40, [], () => N.offer()); s.heading = s.cam.yaw = N.lane.heading(180); wind(9, ['KeyW']); const over = wind(60, [], () => !N.now); return JSON.stringify({ over, moved: uv(s.s), rep: s.bonds.s.rep, said: heard.map(h => h[1]) });`);
    check('one may simply walk on', walks.over && walks.moved[1] < 0 && walks.rep === comes.rep, JSON.stringify(walks));

    // ---- somebody else is bothered: one steps in; the lane remembers, and the next game is paid for
    const helps = await J(`quiet(); stand(0.2, 9); const began = N.start('bother', 'tas'), spot = N.now?.at; if (!spot) return JSON.stringify({ began }); wind(40, [], () => N.now?.mode === 'on'); [s.s.x, s.s.z] = [spot[0], spot[1]]; const [u, w] = uv(s.s); stand(u * 0.2 + (u > 0 ? -1.1 : 1.1), w + 1.5); const offered = wind(20, [], () => N.offer()), o = s.city.offer(); s.city.begin(o); wind(0.2);
      const b = [...document.querySelectorAll('button')].find(b => /We’ve been looking for you/.test(b.textContent)); b?.click(); const over = wind(90, [], () => !N.now); return JSON.stringify({ began, offered, label: o?.label, clicked: !!b, over, rep: s.bonds.s.rep, door: N.regard(), treat: N.treat, said: heard.map(h => h[1]).slice(-4) });`);
    check('one steps in for somebody, and it is remembered', helps.began && helps.offered && helps.label === 'Step in' && helps.clicked && helps.over && helps.rep > comes.rep && helps.door > 0 && helps.treat, JSON.stringify(helps));

    // ---- the claw: the first go on the house, then paid; driven with the keys until it is over a toy
    const claw = await J(`quiet(); s.bazaar.eco.receive(100000, 'test'); const p = (stand(5, 14.2, 0), H.around().find(p => p.what === 'claw')), had = s.bazaar.eco.balance; [s.s.x, s.s.z] = [p.x + Math.sin(p.h) * -0.3, p.z + Math.cos(p.h) * 0.3]; wind(0.3); const o = s.city.offer(); s.city.begin(o); const free = s.bazaar.eco.balance === had; wind(1.2); const n = H.now, c = n?.claw; if (!c) return JSON.stringify({ label: o?.label });
      const start = [c.x, c.z]; let best = 0; for (let i = 0; i < 40 && c.phase === 'aim'; i++) { const toys = [[0.12, -0.12], [0.11, -0.33], [-0.11, -0.11], [-0.11, -0.31]], [tx, tz] = toys[0], dx = tx - c.x, dz = tz - c.z; if (Math.hypot(dx, dz) < 0.03) break; wind(0.1, [...(dx > 0.02 ? ['KeyD'] : dx < -0.02 ? ['KeyA'] : []), ...(dz < -0.02 ? ['KeyW'] : dz > 0.02 ? ['KeyS'] : [])]); }
      const moved = +Math.hypot(c.x - start[0], c.z - start[1]).toFixed(2), props = H.props().map(q => q.name), verb = H.verb(), strip = document.getElementById('story-cue').textContent; H.press(); wind(8, [], () => c.phase === 'over'); const won = !!c.won, held = s.bazaar.eco.hold('boneka'); wind(1); const again = H.verb(), before = s.bazaar.eco.balance; H.press(); const paid = before - s.bazaar.eco.balance; wind(0.5); H.leave(); wind(1.5);
      return JSON.stringify({ label: o?.label, free, moved, props: props.slice(0, 3), verb, strip, won, held, again, paid, out: !H.now, open: s.open(s.s.x, s.s.z) });`);
    check('the claw is driven by hand, takes a toy, and the first go is on the house', /^Try the claw · on the house/.test(claw.label || '') && claw.free && claw.moved > 0.3 && claw.props.some(n => /^claw_/.test(n)) && claw.verb === 'Let it down' && claw.won && claw.held === 1 && /^Another go/.test(claw.again || '') && claw.paid === 5000 && claw.out && claw.open, JSON.stringify(claw));

    // ---- the cabinet
    const game = await J(`stand(7.5, 3); const p = H.around().filter(p => p.what === 'arcade').sort((a, b) => Math.hypot(a.x - s.s.x, a.z - s.s.z) - Math.hypot(b.x - s.s.x, b.z - s.s.z))[0]; [s.s.x, s.s.z] = [p.x, p.z]; wind(0.3); const o = s.city.offer(), had = s.bazaar.eco.balance; s.city.begin(o); wind(1.2); const g = H.now?.game; if (!g) return JSON.stringify({ label: o?.label }); const css = document.getElementById('story-cue'), shown = !css.hidden && css.classList.contains('mark'); let hits = 0;
      const { light } = window.__arcade || {}; for (let i = 0; i < 12 && !g.over; i++) { const was = g.score; for (let k = 0; k < 200; k++) { const f = +css.style.getPropertyValue('--force'); if (Math.abs(f - g.mark) < 0.035) break; wind(1 / 30); } H.press(); if (g.score > was) hits++; wind(0.2); } const text = css.textContent; wind(0.5); H.leave(); wind(1.5); return JSON.stringify({ label: o?.label, paid: had - s.bazaar.eco.balance, shown, hits, rounds: g.round, score: g.score, text, out: !H.now });`);
    check('the light of the cabinet is stopped by a good eye', /^Play a game/.test(game.label || '') && game.paid === 5000 && game.shown && game.hits >= 7 && game.out, JSON.stringify(game));

    // ---- by day none of it
    const day = await J(`s.mood = 'day'; s.paintSky(); stand(0, 4); wind(2); return JSON.stringify({ guard: !!N.guard, people: N.people().length, offer: N.offer(), keepers: (s.streetlife?.about || []).filter(p => { const [u, w] = uv(p.at); return Math.abs(u) < 15 && Math.abs(w) < 17; }).length });`);
    check('by day the lane is quiet: nobody at the door, somebody behind the counters', !day.guard && !day.people && !day.offer && day.keepers >= 1, JSON.stringify(day));
    check('no error', !t.errors.length, t.errors.slice(0, 2).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await night(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
