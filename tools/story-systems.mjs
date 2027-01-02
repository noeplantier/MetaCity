// What the island does with one, and one with it, in headless Chrome with real keys and clicks: macaques that steal,
// the sun, the heart, and what one should not swallow.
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

/// The sun on one's head, somebody who has had too much of it, somebody who has had something else, and the heart.
async function states(t, { R, J, press, say }) {
  await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives', 60000);
  const pick = async words => { const ok = await R(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => ${words}.test(b.textContent)); b?.click(); return !!b; })()`); await t.sleep(250); return ok; };
  await R(`(() => { const s = __story; s.close(); s.mood = 'day'; s.paintSky(); s.drunk.setCalm(false); s.city.moments.wait = 1e9; s.s.x = -522; s.s.z = 40; s.s.body.water = 9; s.states.s.sun = 99.8; s.w.redraw(); })()`);
  say('one stands in the open, in the sun', await t.until('!__story.states.shaded && __story.states.s.stroke', 6000)); await t.sleep(700);
  say('sunstroke is said, seen, and slows one down', await J(`[/Sunstroke/.test(document.getElementById('story-need').textContent), +getComputedStyle(document.getElementById('story-veil')).getPropertyValue('--glare') > 0.5, !__story.states.gait().run, !!__story.w.renderer().haze]`).then(v => v.every(Boolean)));
  await R('__story.drunk.setCalm(true)'); await t.sleep(700); say('“Reduce motion effects”: the picture is still, and one is no better for it', await J(`[!__story.w.renderer().haze, __story.states.s.stroke, +getComputedStyle(document.getElementById('story-veil')).getPropertyValue('--glare') < 0.4]`).then(v => v.every(Boolean))); await R('__story.drunk.setCalm(false)');
  const spot = await J(`(() => { const s = __story; for (let r = 4; r < 60; r += 3) for (let k = 0; k < 16; k++) { const x = s.s.x + Math.sin(k * 0.39) * r, z = s.s.z + Math.cos(k * 0.39) * r; if (s.open(x, z) && s.states.shade(x, z)) { s.s.x = x; s.s.z = z; s.w.redraw(); return [x, z]; } } return null; })()`);
  say('there is shade not far', !!spot && await t.until('__story.states.shaded', 4000), JSON.stringify(spot)); const before = await J('__story.states.s.sun'); await R(`(() => { const e = __story.bazaar.eco; e.put('air', 3); __story.bazaar.taste('air'); })()`); await t.sleep(500); say('shade and water bring one round', await J('__story.states.s.sun') < before - 20);

  const scene = async (kind, sky) => { await R(`(() => { const s = __story, m = s.city.moments; s.close(); m.reset(); s.mood = '${sky}'; s.paintSky(); s.s.x = -102; s.s.z = 532; s.heading = s.cam.yaw = 0.8; s.states.s.sun = 0; s.w.redraw(); m.wait = 1e9; })()`);
    const act = () => R('document.getElementById("story-act").textContent');
    for (let i = 0; i < 4; i++) {        // both of them have to be there before one steps up: a slow computer takes a while to walk them in, and by then a friend may have called for help
      await R('(() => { const s = __story; s.city.moments.reset(); s.rescue.reset(); s.s.x = -102; s.s.z = 532; s.heading = s.cam.yaw = 0.8; s.w.redraw(); })()');
      await t.until(`(__story.city.moments.wait = 1e9, !!__story.city.moments.now || __story.city.moments.start('${kind}'))`, 8000);
      if (!await t.until(`(n => !n || n.mode === 'on')(__story.city.moments.now)`, 90000) || !await J('!!__story.city.moments.now')) continue;
      await R(`(() => { const s = __story, a = s.city.moments.parts[0].at; for (let r = 1.3; r < 2.4; r += 0.3) for (let k = 0; k < 24; k++) { const q = a.heading + k * 0.262, x = a.x + Math.sin(q) * r, z = a.z - Math.cos(q) * r; if (s.open(x, z)) { s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = Math.atan2(a.x - x, -(a.z - z)); s.w.redraw(); return; } } })()`);
      if (await t.until('/Help them|Give them a hand/.test(document.getElementById("story-act").textContent)', 4000)) break;
    }
    return act(); };
  let label = await scene('struck', 'day'); say('somebody has had too much sun, and one can help', /Help them/.test(label) && await J(`__story.city.moments.parts[0].more.feel?.faint > 0`), label);
  await press('KeyE'); say('with water', await pick('/drink, slowly/') && await J(`__story.city.moments.now?.out === 'helped' && __story.bazaar.eco.hold('air') === 1`)); await R('__story.close()');
  label = await scene('wired', 'evening'); say('somebody has taken something, and a friend is worried', /Give them a hand/.test(label) && await J(`__story.city.moments.parts[0].more.feel?.high > 0 && !__story.city.moments.parts[0].who.tone.glasses`), label);
  await press('KeyE'); say('nobody knows what it was', await pick('/What have they taken/') && /You look like somebody/.test(await R('document.getElementById("story-talk-text").textContent'))); await pick('/What’s in it/'); await pick('/Give me one/');
  say('what one risks is said before a yes', /years in prison/.test(await R('document.getElementById("story-talk-text").textContent')) && await J('__story.states.s.high === 0')); say('and no is still possible', await pick('/You’re right/') && await J('__story.states.s.high === 0')); await R('__story.close()');

  await R(`(() => { const s = __story, p = s.lives.people.find(p => s.states && s.open(p.b.x + 1.2, p.b.z)) || s.lives.people[0]; window.__p = p; for (let i = 0; i < 4; i++) s.states.fall(p.id); s.bonds.of(p.id).t = 70; s.s.x = p.b.x + 1.2; s.s.z = p.b.z; s.w.redraw(); })()`); await t.sleep(900);
  say('the heart goes faster near somebody one is fond of', await J(`__story.states.sweet?.id === __p.id && __story.states.mine({}).love > 0.3`)); await R('__story.save()'); await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled', 60000); say('and it is kept', await J('Object.keys(__story.states.s.hearts).length === 1'));
}

/// Somebody badly knocked down, and oneself: one calls, it comes by road, two people see to it, and it goes again.
async function rescue(t, { R, J, press, say }) {
  await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives', 60000);
  const pick = async words => { const ok = await R(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => ${words}.test(b.textContent)); b?.click(); return !!b; })()`); await t.sleep(250); return ok; }, near = `(() => { const m = __story.rescue.run.m; m.at = Math.max(m.at, m.line.length - 60); return 1; })()`;
  await R(`(() => { const s = __story; s.close(); s.mood = 'day'; s.paintSky(); s.drunk.setCalm(false); s.city.moments.wait = 1e9; s.bazaar.eco.s.rp = 400000; s.s.x = -102; s.s.z = 532; s.heading = s.cam.yaw = 0.8; s.w.redraw(); })()`); await t.sleep(1500);
  const find = `__story.bodies.list.filter(b => !b.you && !b.a && !b.held && !b.actor.npc.real && __story.city.hail.kerb(b.x, b.z, 'car')?.walk < 20).sort((a, b) => Math.hypot(a.x - __story.s.x, a.z - __story.s.z) - Math.hypot(b.x - __story.s.x, b.z - __story.s.z))[0]`; await t.until(`!!${find}`, 15000);
  const hit = await J(`(() => { const s = __story, b = ${find}; if (!b) return null; const got = s.bodies.struck(b, { x: b.x, z: b.z, hx: 0.6, hz: -0.8, l: 0.9, w: 0.4, v: 13, m: 1250 }, { nx: 0.6, nz: -0.8, deep: 0, t: 0 }, 13); for (let k = 0; k < 16; k++) { const x = b.x + 2.4 * Math.sin(k * 0.39), z = b.z + 2.4 * Math.cos(k * 0.39); if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.w.redraw(); return [got.level, s.rescue.run?.state]; })()`);
  say('somebody is badly knocked down, and stays down', hit?.[0] === 3 && hit[1] === 'asks', JSON.stringify(hit)); await t.sleep(900); const label = await R('document.getElementById("story-act").textContent'); say('one can call an ambulance', /Call an ambulance/.test(label), label);
  await press('KeyE', 500); const way = await J(`(() => { const r = __story.rescue.run; return [r?.state, r?.m?.line.time / 1.32, r?.m?.line.length]; })()`); say('it sets off, by road, and will be there within a minute', way[0] === 'comes' && way[1] < 60 && way[2] > 60, JSON.stringify(way)); say('and that is said', /ambulance is on its way/.test(await R('document.getElementById("story-toast").textContent')));
  say('its siren is on, and those in its way know', await t.until(`(() => { const s = __story, m = s.rescue.sounding(); return !!m && m.v > 3 && s.w.traffic.sense.siren === m && s.city.rides().some(r => r.name === 'ambulance' && r.paint[0] >= 0.27); })()`, 15000)); await R(near);
  const knelt = await t.until(`__story.rescue.run?.state === 'tends'`, 110000); say('two of them get out and kneel down', knelt && await J(`(() => { const a = __story.rescue.actors(); return a.length === 2 && a.every(a => a.state === 'touch' && Math.hypot(a.x - a.at.x, a.z - a.at.z) < 1); })()`), await R(`(() => { const r = __story.rescue.run; return r ? JSON.stringify({ state: r.state, t: +r.t.toFixed(1), crew: __story.rescue.actors().map(a => [a.state, +Math.hypot(a.x - a.at.x, a.z - a.at.z).toFixed(2)]), van: [+r.m.v.toFixed(1), Math.round(r.m.at), Math.round(r.m.line.length)], dark: document.hidden }) : 'nobody came'; })()`)); say('whoever lies there still lies there', await J(`!!__story.rescue.run.down.held`));
  await R(`(() => { const s = __story, r = s.rescue.run; for (let k = 0; k < 16; k++) { const x = r.at.x + 2 * Math.sin(k * 0.39), z = r.at.z + 2 * Math.cos(k * 0.39); if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.w.redraw(); })()`); await t.sleep(500); const talk = await R('document.getElementById("story-act").textContent'); say('one can talk to them', /ambulance crew/.test(talk), talk);
  await press('KeyE', 400); const had = await J('__story.bazaar.eco.balance'); say('and own up to it, and pay', await pick('/pay for the care/') && await J('__story.bazaar.eco.balance') === had - 90000); await R('__story.close()');
  say('they are helped up, and it drives away', await t.until(`!__story.rescue.run && !__story.bodies.list.some(b => b.o?.down?.held)`, 45000));

  await R(`(() => { const s = __story; s.city.hail.gone = []; s.body.s.health = 20; s.drunk.faint('choc'); })()`); say('one comes round where one fell, with two people over one', await t.until(`__story.talking?.name === 'Wira' && !!__story.drunk.down && __story.rescue.actors().length === 2`, 9000)); await t.sleep(400);
  say('looked after on the spot', await pick('/see to it here/') && await J(`__story.body.s.health >= 60 && __story.drunk.s.hurt === 0`)); await pick('/Suksma/'); say('one is on one’s feet again', await t.until(`!__story.drunk.held && !__story.talking`, 9000)); say('and they leave', await t.until(`!__story.rescue.run`, 45000));
}

/// The counters, a shift behind one, a website for a nomad and a scooter to sell: each from the first word to the money.
async function trades(t, { R, J, press, say }) {
  await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives && !!__story.w.rooms.length', 60000);
  const pick = async words => { const ok = await R(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => ${words}.test(b.textContent)); b?.click(); return !!b; })()`); await t.sleep(250); return ok; }, act = () => R('document.getElementById("story-act").textContent'), B = '__story.city.bars', G = '__story.city.gigs';
  await R(`(() => { const s = __story; s.close(); s.mood = 'day'; s.paintSky(); s.drunk.s.adult = true; s.city.moments.wait = 1e9; s.bazaar.eco.s.rp = 900000; s.city.gigs.dice = () => 0.3; const r = s.w.rooms.filter(r => r.kind === 'resto' && s.w.street.posts.some(p => p.kind === 'keeper' && p.x === r.keeper[0])).map(r => [r, s.w.street.posts.filter(p => /table|crowd|party/.test(p.kind) && Math.hypot(p.x - r.at[0], p.z - r.at[1]) < 7).length]).sort((a, b) => b[1] - a[1])[0][0], c = s.city.bars.front(r); s.s.x = c.x; s.s.z = c.z; s.heading = s.cam.yaw = r.keeper[2] + Math.PI; s.w.redraw(); })()`);
  say('a counter with somebody behind it takes orders', await t.until(`/Order at/.test(document.getElementById('story-act').textContent)`, 9000), await act()); await press('KeyE', 500); say('it has cocktails and coffee', await J(`[...document.querySelectorAll('.menu b')].some(b => /Sour/.test(b.textContent)) && !!document.querySelector('[data-v="soft"]')`)); const had = await J('__story.bazaar.eco.balance');
  await R(`document.querySelector('[data-do="pour"][data-v="sour"]').click()`); await t.sleep(1500); const hands = await J(`[!!__story.handover.now, ${B}.glass?.id]`); say('paid for, from hand to hand', await J('__story.bazaar.eco.balance') < had && hands[0] && hands[1] === 'sour', JSON.stringify(hands)); await t.until(`/Drink/.test(document.getElementById('story-act').textContent)`, 6000);
  await press('KeyE', 600); say('a third of it goes to the head', await J(`${B}.glass.left === 2 && __story.drunk.b > 3 && __story.drunk.b < 6 && __story.acting?.hold === 'cup_sour' || [${B}.glass?.left, __story.drunk.b, __story.acting?.hold]`) === true); await R(`${B}.glass = null`);
  await R(`${B}.hired(${B}.counter())`); await t.sleep(300); say('they take one on for a shift', await pick('/apron/') && await t.until(`${B}.shift?.orders.length > 0`, 9000)); const o = await J(`${B}.shift.orders.map(o => [o.id, o.p.at.x, o.p.at.z])[0]`); await R(`(() => { const s = ${B}.shift; s.next = 99; s.tray = { id: '${o[0]}', cup: ${B}.ready('cup_${o[0]}') }; })()`);
  await R(`(() => { const s = __story, [x, z] = [${o[1]}, ${o[2]}]; for (let k = 0; k < 16; k++) { const a = k * 0.39, px = x + Math.sin(a) * 1.1, pz = z - Math.cos(a) * 1.1; if (s.open(px, pz)) { s.s.x = px; s.s.z = pz; s.heading = s.cam.yaw = a + Math.PI; break; } } s.w.redraw(); })()`); await t.sleep(700); const down = await act(); await press('KeyE', 500); say('what they asked for is set down before them', /Set down/.test(down) && await J(`${B}.shift?.served`) === 1, down);
  await R(`(() => { const s = ${B}.shift; s.orders = []; s.left = 0; })()`); say('and the shift is paid', await t.until(`!${B}.shift && __story.city.s.gigs.bar === 1`, 4000)); await R('__story.close()');

  await R(`void ${G}.meet()`); await t.sleep(250); say('a website: how much of it, for how much, by when', await pick('/One good page/') && await pick('/for that much work/') && await pick('/Tonight/') && await J(`${G}.site?.fee === 180000 && ${G}.site.bonus > 0`));
  await R(`(() => { const s = __story, G = ${G}, p = s.atlas.pin; s.s.x = p.x; s.s.z = p.z; const q = G.tables().filter(q => q.room.kind === 'cafe' && !G.taken(q))[0] || G.tables().filter(q => !G.taken(q))[0]; for (let k = 0; k < 16; k++) { const a = k * 0.39, x = q.x + Math.sin(a) * 0.7, z = q.z - Math.cos(a) * 0.7; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.w.redraw(); })()`); say('a café table will do', await t.until(`/Open the laptop/.test(document.getElementById('story-act').textContent)`, 6000), await act()); await press('KeyE', 2200);
  say('one sits and types, and it gets on', await J(`__story.city.body(false)?.state === 'type' && ${G}.site.done > 0.05`)); await R(`${G}.site.done = 1.45`); say('the client thinks of one more thing', await t.until('__story.talking?.role === "A message"', 5000) && await pick('/Not in this/') && await pick('/Back to it/')); const bank = await J('__story.bazaar.eco.s.bank'); await R(`${G}.site.done = 2.97; ${G}.site.bugs = 0`);
  say('sent, and paid on the account', await t.until('__story.talking?.role === "Your screen"', 5000) && await pick('/Send it/') && await J(`__story.bazaar.eco.s.bank - ${bank}`) === 225000); await pick('/pleasure/'); await t.sleep(900);

  await R(`void ${G}.terms()`); await t.sleep(250); say('the garage has one to sell', await pick('/Mend the brake/') && await J(`!!${G}.sale && __story.drive.fleet.has('sale') && !__story.drive.dump()?.at?.sale`));
  await R(`(() => { const s = __story, S = ${G}.sale; Object.assign(S.v.m, { x: S.at.kerb.x, z: S.at.kerb.z }); for (let k = 0; k < 16; k++) { const a = S.at.h + 0.5 + k * 0.39, x = S.at.x + Math.sin(a) * 1.3, z = S.at.z - Math.cos(a) * 1.3; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.heading = s.cam.yaw = Math.atan2(S.at.x - s.s.x, -(S.at.z - s.s.z)); s.w.redraw(); })()`); say('somebody waits for it', await t.until(`/^E?Talk to Pak Wirya/.test(document.getElementById('story-act').textContent)`, 6000) && await J(`__story.city.gigs.actors().length === 1`), await act()); await press('KeyE', 500);
  const first = await J(`${G}.sale.deal.offer`); await pick('/scratch|starts first/'); await pick('/worth more|go under/'); const last = await J(`${G}.sale.deal.offer`); say('what one says moves their price', last > first, `${first} -> ${last}`); const cash = await J('__story.bazaar.eco.balance'), floor = await J(`${G}.sale.floor`); say('sold: the garage has its part, the rest is one’s own', await pick('/^Deal/') && await J('__story.bazaar.eco.balance') === cash + last - floor); say('and they ride off on it', await t.until(`__story.city.hail.gone.some(g => g.who.name === 'Pak Wirya') && !__story.drive.fleet.has('sale')`, 12000));
}

/// Pulling in by a row of scooters: a pecalang walks up, asks, and can be talked down to five; riding off without paying is noted.
async function parking(t, { R, J, press, say }) {
  await t.goto(t.base + '?town=Canggu&skip=1'); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives && !!__story.w.street', 60000); const P = '__story.city.parking', act = () => R('document.getElementById("story-act").textContent');
  await R(`(() => { const s = __story; s.close(); s.mood = 'day'; s.paintSky(); s.city.moments.wait = 1e9; s.bazaar.eco.s.rp = 300000; ${P}.dice = () => 0.95; const p = s.w.street.posts.filter(p => p.kind === 'minder')[0], h = p.people[0].h; for (let d = 5; d < 9; d += 0.5) for (const a of [0, 0.4, -0.4, 0.8, -0.8]) { const x = p.x + Math.sin(h + a) * d, z = p.z - Math.cos(h + a) * d; if (s.open(x, z) && s.open(x + 0.9, z)) { s.s.x = x; s.s.z = z; d = 99; break; } } s.heading = s.cam.yaw = h + Math.PI; const v = s.drive.add('try', { m: { ...structuredClone([...s.drive.fleet.values()].find(v => v.m.type === 'scooter').m), x: s.s.x + 0.9, z: s.s.z, h: s.heading, v: 0, roll: 0, down: false }, accent: '#2f8f86', loose: true }); window.__try = v; s.w.redraw(); })()`); await t.sleep(1200);
  await R('void __story.drive.board(__try)'); await t.until('!!__story.drive.riding && !__story.drive.moment', 6000); await t.sleep(300); await press('KeyE', 300); say('a pecalang sees one pull in, and calls', await t.until(`!!${P}.now && !!${P}.voice()`, 6000)); say('and walks up to one', await t.until(`/Talk to the pecalang/.test(document.getElementById('story-act').textContent)`, 12000), await act()); await press('KeyE', 500);
  const n = await J(`[${P}.now.ask, ${P}.now.why, document.querySelectorAll('#story-talk-choices button').length]`); say('ten thousand, for a reason, and six things to say', n[0] === 10000 && n[2] === 6, JSON.stringify(n)); const had = await J('__story.bazaar.eco.balance');
  await R(`(() => { const n = ${P}.now, i = n.order.indexOf(n.why); [...document.querySelectorAll('#story-talk-choices button')][i + 1].click(); })()`); say('the answer that fits gets it for five', await J('__story.bazaar.eco.balance') === had - 5000); say('the note goes from hand to hand', await t.until('!!__story.handover.now && __story.handover.now.since !== null', 4000)); say('and they go back to the row', await t.until(`${P}.last && !${P}.last.to && Math.hypot(${P}.last.at.x - ${P}.last.home.x, ${P}.last.at.z - ${P}.last.home.z) < 0.2 && !${P}.back`, 25000));
  await R(`(() => { const s = __story, P = ${P}; P.paid.clear(); P.parked(__try); P.now.since -= 60000; s.drive.riding = __try; Object.assign(__try.m, { x: __try.m.x + 40 }); P.step(0.02); window.__owed = P.now === null && s.city.s.park.owed; s.drive.park(); })()`); say('riding off without paying is remembered', await J('__owed === 1'));      // read at once: where it stops, the next row has somebody minding it too, who asks for what one owes
  say('and it is kept with the game', await J(`(__story.save(), Object.keys(localStorage).some(k => /"park":\\{"easy":0,"owed":1\\}/.test(localStorage.getItem(k))))`));
}

const PARTS = { thieves, states, rescue, trades, parking };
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
