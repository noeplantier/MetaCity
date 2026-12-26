// What hands do and what one is in the middle of (js/hands.js, js/engage.js, js/pickup.js), in headless Chrome: nobody is
// ever left standing there for good. The town's own clock is wound by hand, so that a minute of it takes a second.
//   node tools/story-hands.mjs [Town,…]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// In the page: `wind(seconds, keys, each)` lets that much time go by with those keys held, frame by frame.
const WIND = `(() => { const s = __story, T = s.w.traffic; let now = performance.now(); window.requestAnimationFrame = () => 0; s.w.redraw = () => {};
  window.wind = (seconds, keys = [], each = null) => { s.keys.clear(); for (const k of keys) s.keys.add(k); let i = 0; for (; i < seconds * 60; i++) { now += 1000 / 60; s.step(1 / 60, now); if (T && each?.traffic) T.step(1 / 60); if (each?.(i / 60)) break; } s.keys.clear(); return i / 60; };
  window.stand = (x, z, h = 0) => { s.close(); s.acting = null; Object.assign(s.s, { x, z }); s.speed = 0; s.stuck = 0; s.exit = null; s.heading = s.cam.yaw = h; }; window.stand0 = (x, z, h) => { Object.assign(s.s, { x, z }); s.heading = s.cam.yaw = h; }; })()`;

export async function hands(root, check, towns = ['Canggu', 'Sanur', 'Biaung']) {
  const t = await session({ root, mobile: false, width: 640, height: 440, scale: 1 }), J = async expr => JSON.parse(await t.run(`(() => { const s = __story; return JSON.stringify(${expr}); })()`) ?? 'null');
  const say = (town, name, ok, more) => check(`${town}: ${name}`, ok, more);
  try {
    for (const town of towns) {
      await t.goto(`${t.base}?town=${town}&q=2`); await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))'); await t.goto(`${t.base}?town=${town}&q=2`);
      await t.until('!!window.__story?.city?.streets && !!__story.stage?.ready && !!__story.lives', 90000); await t.sleep(600);

      // ---- what is held is in the hands, once; a drink at a table really comes to the lips
      const seat = await J(`(() => { const T = s.city.table, q = T.stools().find(q => T.free(q) && q.acts?.includes('eat')) || T.stools().find(q => T.free(q)); if (!q) return null; s.close(); s.city.drawer.hide(); T.sit(q); return [q.x, q.z]; })()`);
      if (seat) {
        await t.sleep(500); const got = await J(`(() => { const T = s.city.table, menu = (T.menu?.() || []); return { now: !!T.now, plates: T.now?.plates?.length ?? null, menu: menu.length }; })()`); say(town, 'one sits down at a table', got.now, JSON.stringify(got));
        await t.run('__story.city.table.rise()'); await t.sleep(400); say(town, 'and gets up, free to go', await J('!s.city.table.now && !s.caught'));
      }
      await t.run(`(() => { const s = __story, C = s.crew, was = C.frame.bind(C), seen = window.held = { twice: [], near: 9, frames: 0, old: [] }; C.frame = (now, actors, ...more) => { const r = was(now, actors, ...more); for (const a of actors) { if (a.npc || !a.things) continue; seen.frames++; const names = a.things.map(q => q.name); if (new Set(names).size < names.length) seen.twice.push(names.join());
        const row = C.list?.find(p => p.hero), g = a.things.find(q => q.X); if (row && g) { const b = 2 * 16, m = row.data, lip = C.moods.get('you'), [x, y, z] = row.body?.meta?.mouth || [0, 1.565, 0.15], at = [0, 1, 2].map(k => m[b + k] * x + m[b + 4 + k] * y + m[b + 8 + k] * z + m[b + 12 + k]); seen.near = Math.min(seen.near, Math.hypot(...at.map((v, k) => v - (g.at[k] + g.Y[k] * 0.1)))); } } return r; }; })()`);
      await t.run(`(() => { const s = __story, st = s.town.start; s.close(); s.city.drawer.hide(); [s.s.x, s.s.z] = s.wayOut(st.x, st.z); s.act('drink', 'hold_glass', { bag: true }); s.w.redraw(); })()`); await t.sleep(3900);
      const held = await J('held'); say(town, 'a glass is drawn once and comes to the lips', held.frames > 20 && !held.twice.length && held.near < 0.13, JSON.stringify(held));

      await t.run(WIND);
      // ---- everybody one can stand beside can be walked away from
      const shut = await J(`(() => { const out = [], people = [...s.crowd, ...(s.lives.regulars || []).filter(p => p.x !== undefined)]; let tried = 0;
        for (const n of people) for (const gap of [0.78, 0.95]) { let at = null; for (let k = 0; k < 24 && !at; k++) { const a = k / 24 * 6.283, x = n.x + Math.sin(a) * gap, z = n.z - Math.cos(a) * gap; if (s.open(x, z)) at = [x, z]; } if (!at) continue; tried++;
          const nx = n.x, nz = n.z; let best = 0; for (let k = 0; k < 6 && best < 0.7; k++) { stand(...at, k / 6 * 6.283); wind(k < 3 ? 1 : 3.2, ['KeyW'], () => { n.x = nx; n.z = nz; best = Math.max(best, Math.hypot(s.s.x - at[0], s.s.z - at[1])); return best > 0.7; }); } if (best < 0.7) out.push(n.id + ' ' + gap); }
        return { tried, out }; })()`); say(town, `one walks away from whoever stands there (${shut.tried} places)`, shut.tried > 4 && !shut.out.length, shut.out.join(', '));

      // ---- a talk: walking off ends it, silence ends it, and so does the other's going away
      const talk = await J(`(() => { const out = {}, near = n => { const k = [...Array(24).keys()].map(k => k / 24 * 6.283).find(a => s.open(n.x + Math.sin(a) * 1.3, n.z - Math.cos(a) * 1.3)); if (k === undefined) return false; stand(n.x + Math.sin(k) * 1.3, n.z - Math.cos(k) * 1.3, k); wind(0.2); s.city.drawer.hide(); return true; };
        const n = s.crowd.find(near), speak = () => { near(n); s.interactWith(n); wind(0.3); return s.talking === n && s.engaged.is('talk'); };
        out.who = n.id; out.began = speak(); const [x, z] = [s.s.x, s.s.z], keep = [n.x, n.z]; for (let k = 0; k < 6 && s.talking; k++) { s.cam.yaw = Math.atan2(s.s.x - n.x, -(s.s.z - n.z)) + [0, 0.6, -0.6, 1.2, -1.2, 0][k]; wind(6, ['KeyW'], () => { [n.x, n.z] = keep; return !s.talking; }); } out.off = !s.talking; wind(1); out.off &&= !s.engaged.now;
        out.again = speak(); s.engaged.now.heard -= 1e5; wind(0.6); out.silence = !s.talking && !s.engaged.is('talk');
        out.third = speak(); const i = s.crowd.indexOf(n); s.crowd.splice(i, 1); wind(0.6); out.gone = !s.talking && !s.engaged.is('talk'); s.crowd.splice(i, 0, n); wind(1);
        const from = [s.s.x, s.s.z]; let far = 0; for (let k = 0; k < 6 && far < 0.7; k++) { stand(...from, k); wind(1.2, ['KeyW'], () => (far = Math.max(far, Math.hypot(s.s.x - from[0], s.s.z - from[1]))) > 0.7); } out.free = far > 0.7; return out; })()`);
      say(town, 'a talk ends when one walks off, says nothing for long, or is left alone', talk.began && talk.off && talk.again && talk.silence && talk.third && talk.gone, JSON.stringify(talk)); say(town, 'and one is free to go after it', talk.free);

      // ---- the same with those who have a table of their own, and with a passer-by: speaking to them lasts, and leaves one free
      const others = await J(`(() => { const out = [], F = s.folk; if (!F) return out; for (const kind of ['regular', 'passer']) { const all = [...F.around(s.s.x, s.s.z, 400)].filter(p => p.kind !== 'procession' && (p.kind === 'regular') === (kind === 'regular')).slice(0, 3);
        for (const p of all) { const at = F.stands(p); if (!at) continue; const k = [...Array(24).keys()].map(k => k / 24 * 6.283).find(a => s.open(at.x + Math.sin(a) * 1.3, at.z - Math.cos(a) * 1.3)); if (k === undefined) continue; stand(at.x + Math.sin(k) * 1.3, at.z - Math.cos(k) * 1.3, k); wind(0.2); s.city.drawer.hide(); const began = s.greetOther(p) !== false; wind(1.5); const lasts = !!s.talking && s.engaged.is('talk'); s.close(); wind(1); out.push({ who: p.key || p.id, kind, began, lasts, free: !s.engaged.now && !s.caught }); } } return out; })()`);
      say(town, `${others.length} regulars and passers-by one speaks to stay in the talk, and it ends`, others.length > 0 && others.every(o => o.lasts && o.free), JSON.stringify(others));

      // ---- a machine or a procession is no talk: its box closes when one walks off; an errand's last question, asked from the saddle, waits
      const boxes = await J(`(() => { const out = {}; stand(...s.wayOut(s.town.start.x, s.town.start.z)); for (const [name, who] of [['machine', { name: 'M', role: '', till: true }], ['procession', { name: 'P', role: '', x: s.s.x, z: s.s.z, folk: { kind: 'procession' } }]]) { const from = [s.s.x, s.s.z]; s.render(who, { text: 'x', choices: [] }); wind(1); const open = s.talking === who; for (let k = 0; k < 6 && s.talking; k++) { stand0(...from, k); wind(9, ['KeyW'], () => !s.talking); } out[name] = open && !s.talking; s.close(); Object.assign(s.s, { x: from[0], z: from[1] }); wind(0.5); }
        const giver = s.crowd[0], { riding } = s.drive, me = { ...s.s }; s.drive.riding = { m: {} }; s.render(giver, { text: 'x', choices: [] }); const e = s.engaged.now; s.s.x += 60; e.step(e.last + 0.1, { x: s.s.x, z: s.s.z }); out.saddle = s.talking === giver && e.live; s.drive.riding = riding; Object.assign(s.s, { x: me.x, z: me.z }); s.close(); wind(0.5); out.free = !s.engaged.now; return out; })()`);
      say(town, 'a machine and a procession let go of who walks off; a question asked from the saddle waits', boxes.machine && boxes.procession && boxes.saddle && boxes.free, JSON.stringify(boxes));

      // ---- an errand's thing: given up half way it does not count, done it does, and one walks on
      const deeds = await J(`s.quests.flatMap(q => q.steps.map((st, i) => { const back = [s.s.quest, s.s.step]; s.s.quest = q.id; s.s.step = i; const k = st.type === 'goto' && st.prop && s.pickup.of(st) ? [q.id, i] : null; [s.s.quest, s.s.step] = back; return k; })).filter(Boolean)`), told = [];
      for (const [id, i] of deeds) {
        const r = await J(`(() => { const out = { id: '${id}' }, st = s.quests.find(q => q.id === '${id}').steps[${i}]; s.s.quest = '${id}'; s.s.step = ${i}; s.engaged.reset(); s.pickup.reset(); const { x, z } = st.target, near = [2.2, 3, 4.5].flatMap(r => [...Array(16).keys()].map(k => [x + Math.sin(k / 8 * Math.PI) * r, z - Math.cos(k / 8 * Math.PI) * r])).find(p => s.open(...p) && s.leads(...p));
          stand(...near); wind(9, [], () => s.engaged.now?.phase === 'active'); out.reached = s.engaged.is('reach'); const goal = s.engaged.now?.what.goal; if (goal) { s.cam.yaw = goal.face + Math.PI; wind(0.35, ['KeyW'], () => !s.engaged.is('reach')); } out.let = !s.engaged.is('reach') && s.s.step === ${i}; wind(0.6, ['KeyW']); out.walks = !s.engaged.still && !s.caught;
          { const n = s.crowd[0], was = [n.x, n.z], live = n.life; stand(...near); [n.x, n.z] = [near[0] + 0.9, near[1]]; s.render(n, { text: 'x', choices: [{ label: 'x', reply: 'x' }] }); s.saidAt = [near[0] + 2, near[1]]; wind(14, [], () => { [n.x, n.z] = [near[0] + 0.9, near[1]]; return s.engaged.is('reach'); }); out.said = s.engaged.is('reach'); s.engaged.drop('moved', s.now / 1000); s.engaged.reset(); s.pickup.reset(); s.close(); [n.x, n.z] = was; wind(0.5); s.engaged.reset(); }
          stand(...near); out.took = wind(26, [], () => s.s.step !== ${i}); out.done = s.s.step === ${i} + 1 || s.s.done.includes('${id}'); wind(6, [], () => !s.engaged.now && !s.acting); const from = [s.s.x, s.s.z]; let far = 0; for (let k = 0; k < 8 && far < 0.8; k++) { stand(...from, k * 0.8); wind(1.4, ['KeyW'], () => (far = Math.max(far, Math.hypot(s.s.x - from[0], s.s.z - from[1]))) > 0.8); } out.free = far > 0.8; return out; })()`); told.push(r);
      }
      const bad = told.filter(r => !(r.reached && r.let && r.walks && r.said && r.done && r.free)); say(town, `${told.length} things to pick up, bring or push: given up half way, begun with the last words still on screen, done, then one walks on`, told.length > 0 && !bad.length, bad.map(r => JSON.stringify(r)).join(' '));
      await t.run(`(() => { const s = __story; s.s.quest = null; s.s.step = 0; s.engaged.reset(); s.pickup.reset(); })()`);

      // ---- held by something that has no way out any more: one is let go
      const loose = await J(`(() => { const D = s.drunk, had = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(D), 'held'); s.guard.t = 0; const times = s.guard.times, warn = console.warn; let warned = 0; console.warn = () => warned++; Object.defineProperty(D, 'held', { configurable: true, get: () => s.guard.times === times }); const after = wind(40, ['KeyW'], () => s.guard.times > times); delete D.held; console.warn = warn; stand(...s.wayOut(s.s.x, s.s.z)); return { after, warned, caught: s.caught }; })()`);
      say(town, 'held for no reason, one is let go before half a minute', loose.after < 30 && loose.warned === 1 && !loose.caught, JSON.stringify(loose));

      // ---- on the road, on foot: what comes stops (one appears there all at once: no nearer than that speed can stop in)
      const road = await J(`(() => { const T = s.w.traffic, out = []; for (const v of T?.items || []) { if (out.length >= 5) break; if (!v.cruise || v.boat || v.free || v.spot || v.px === undefined || v.speed < 2) continue; const far = Math.max(13, v.speed * v.speed / 14 + v.speed * 0.3 + 4), x = v.px + v.hx * far, z = v.pz + v.hz * far; if (!s.open(x, z)) continue; stand(x, z); let through = false, stopped = false, beside = 9; const long = [4.5, 4.5, 4.8, 4.6, 10.4, 10.8, 1.8][v.kind] / 2, wide = [0.92, 0.98, 1, 0.92, 1.28, 1.28, 0.38][v.kind], each = () => { s.s.x = x; s.s.z = z; const rx = x - v.px, rz = z - v.pz, a = rx * v.hx + rz * v.hz, b = Math.abs(rz * v.hx - rx * v.hz); if (Math.abs(a) < long && b < wide) through = true; if (Math.abs(a) < long) beside = Math.min(beside, b); if (v.speed < 0.1 && a > 0 && a < 8) stopped = true; return stopped; }; each.traffic = true; wind(9, [], each); out.push({ through, stopped, beside: +beside.toFixed(2) }); stand(...s.wayOut(s.town.start.x, s.town.start.z)); } T.walker = null; return out; })()`);
      say(town, `${road.length} vehicles that come upon one on foot: none goes through`, road.every(r => !r.through) && (road.length < 3 || road.filter(r => r.stopped).length > road.length / 3), JSON.stringify(road));
      say(town, 'no error', !t.errors.length, t.errors.slice(0, 2).join(' | ')); t.errors.length = 0;
    }
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = [];
  await hands(path.resolve(process.argv[2] || 'web/island'), (name, ok, more = '') => { results.push([name, !!ok]); console.log((ok ? 'ok   ' : 'FAIL ') + name + (more && !ok ? ' — ' + more : '')); }, process.argv[3]?.split(','));
  const failed = results.filter(r => !r[1]);
  console.log(failed.length ? 'FAILED: ' + failed.map(r => r[0]).join('; ') : 'ALL PASS (' + results.length + ')');
  process.exit(failed.length ? 1 : 0);
}
