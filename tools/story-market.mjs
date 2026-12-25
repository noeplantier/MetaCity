// Money and the three gauges of the Island Story in headless Chrome, played with real keys and clicks: the cash machine,
// buying and bargaining, tips and gifts, the wheel, what is saved. story-play.mjs runs it beside the quests;
// alone: node tools/story-market.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

export async function markets(root, check) {
  const t = await session({ root, mobile: true, width: 390, height: 700, scale: 1 });
  const S = expr => t.run(`(() => { const s = __story, e = s.bazaar.eco; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async code => { await t.key('keyDown', code); await t.key('keyUp', code); await t.sleep(200); };
  const open = async () => { await t.goto(t.base + ''); await t.until('!!window.__story && !!__story.stage?.ready', 90000); await t.sleep(500); };
  const text = id => t.run(`document.getElementById('${id}').textContent`);
  const said = () => text('story-talk-text');
  const options = () => t.run('[...document.querySelectorAll("#story-talk-choices button")].map(b => b.textContent).join("|")');
  const pick = async words => { const ok = await t.run(`(() => { const b = [...document.querySelectorAll('#story-talk-choices button')].find(b => b.textContent.includes(${JSON.stringify(words)})); b?.click(); return !!b; })()`); await t.sleep(80); return ok; };
  const meet = async id => { for (let k = 0; k < 3; k++) { await reach(id); if (await t.run('__story.talking?.id || ""') === id) return; } };      // people have a day of their own: gone or in company, one walks up again
  const reach = async id => {
    await t.run('__story.close()');
    await S(`(() => { const n = s.npc('${id}'); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = n.x + Math.sin(a) * 1.7, z = n.z - Math.cos(a) * 1.7; if (s.open(x, z)) { s.s.x = x; s.s.z = z; break; } } s.heading = s.cam.yaw = Math.atan2(n.x - s.s.x, -(n.z - s.s.z)); s.w.redraw(); return 1; })()`);      // one looks at whom one speaks to
    await t.sleep(400); await press('KeyE');
  };
  const cash = v => S(`(e.s.rp = ${v}, 1)`);
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(500);
    await t.run('localStorage.removeItem("mc-story-v2"); localStorage.setItem("mc-story-v1", JSON.stringify({ x: -522, z: 40, yaw: -0.82, quest: "planche", step: 0, done: ["subak", "warung"], gauges: [51, 52, 53] }))');
    await open();
    const old = await S('s.s');
    check('a save from before the money keeps everything and gets a wallet', old.quest === 'planche' && old.done.join() === 'subak,warung' && old.gauges.join() === '51,52,53' && old.purse.rp === 150000);
    check('the bag shows the money', await text('story-bag').then(x => x.includes('Rp 150.000')));

    // ---- the cash machine
    await S('(s.npc("ayu").x -= 9, s.s.x = -665.4, s.s.z = 171, s.w.redraw(), 1)'); await t.sleep(400);
    check('the cash machine offers itself', await text('story-act').then(x => x.includes('Retirer')));
    await press('KeyE'); await pick('Rp 300.000');
    check('300.000 out, 7.500 of fees off the savings', await S('e.s.rp === 450000 && e.s.bank === 1192500'), await said());
    await pick('Terminer');

    // ---- the market
    await meet('nengah'); await pick('Voir ce que tu vends'); await pick('canang');
    check('no offering is sold', await said().then(x => x.includes('ne se revend pas')) && await S('e.s.rp') === 450000);
    await pick('Je comprends'); await pick('Mangoustans');
    let asked = 0;
    for (; asked < 9; asked++) { const low = (await options()).split('|').filter(x => x.startsWith('Proposer')).pop(); if (!low) break; await pick(low); if ((await said()).startsWith('Va pour')) { asked++; break; } }
    check('bargaining is over in three offers at most', asked >= 1 && asked <= 3, `${asked} offers`);
    const price = +(await options()).match(/Payer Rp ([\d.]+)/)[1].replace(/\./g, '');
    await pick('Payer');
    check('the price leaves the wallet, the fruit enters the bag', await S('[e.s.rp, e.hold("manggis")]').then(([m, n]) => m === 450000 - price && n === 1), `Rp ${price}`);
    await pick('Autre chose'); await pick('Bananes'); await cash(1000); await pick('Payer');
    check('without the money nothing is sold', await said().then(x => x.includes('manque')) && await S('e.s.rp === 1000 && e.hold("pisang") === 0'));

    // ---- tips and gifts
    await cash(100000); const g0 = await S('s.s.gauges.slice()');
    await meet('ketut'); await pick('Donner pour le temple'); await pick('Rp 20.000');
    await meet('ketut'); await pick('Donner pour le temple'); await pick('Rp 20.000');
    const g1 = await S('s.s.gauges.slice()');
    check('a gift counts once, not twice in a row', g1[0] === g0[0] + 4 && await S('e.s.rp') === 60000, g0 + ' → ' + g1);
    await meet('ayu'); await pick('pourboire'); await pick('Rp 5.000');
    check('a tip moves Pawongan by 2', await S('s.s.gauges[1]') === g1[1] + 2);

    // ---- what the village thinks
    const quote = async v => { await S(`(s.s.gauges[1] = ${v}, s.ui(), 1)`); await meet('ayu'); await pick('Voir ce que tu vends'); return [await said(), +(await options()).match(/campur · Rp ([\d.]+)/)[1].replace(/\./g, '')]; };
    const low = await quote(10), mid = await quote(50), high = await quote(90);
    check('a low gauge makes things dearer, a high one cheaper', low[1] > mid[1] && mid[1] > high[1], [low[1], mid[1], high[1]].join(' > '));
    check('and is heard in the greeting', low[0] !== mid[0] && high[0] !== mid[0]);
    await S('(s.s.gauges = [60, 24, 60], s.close(), s.ui(), 1)');
    check('the alert shows under 25, by the money and by the gauge', await t.run('getComputedStyle(document.querySelector("#story-bag .alert")).display !== "none" && document.querySelector("#story-gauges [data-gauge=pawongan]").classList.contains("low")'));

    // ---- the wheel
    await press('KeyI');
    check('the wheel holds the fruit, the money and the gauges', await t.run('!document.getElementById("story-wheel").hidden && document.querySelectorAll("#story-wheel-ring button").length === 1 && document.querySelectorAll("#story-wheel-gauges .gauge").length === 3 && !!document.querySelector("#story-wheel-gauges .low .alert")'));
    check('the wheel stays inside the screen', await t.run('(() => { const r = document.getElementById("story-wheel").getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()'));
    await t.run('document.querySelector("#story-wheel-ring button").click()');
    check('giving the fruit empties the slot', await S('e.hold("manggis")') === 0, await text('story-toast'));
    await press('Escape');
    check('Escape closes the wheel', await t.run('document.getElementById("story-wheel").hidden'));

    // ---- a full tank, bought where one gets off
    const n = await S('(({ x, z }) => [x, z])(s.npc("ayu"))');
    const id = await S(`[...s.drive.fleet.values()].find(v => v.m.type === 'scooter' && v.prop).id`), tank = await S(`(() => {
      const v = s.drive.fleet.get('${id}'), m = v.m;
      for (let r = 2.5; r < 6; r += 0.5) for (let k = 0; k < 16; k++) { const x = ${n[0]} + Math.sin(k * Math.PI / 8) * r, z = ${n[1]} - Math.cos(k * Math.PI / 8) * r; if (s.open(x, z) && s.open(x + 1.2, z) && s.open(x - 1.2, z) && !s.obstacles.hit(x, z, 1)) { Object.assign(m, { x, z, h: 0 }); r = 9; break; } }
      s.drive.board(v); return 1; })()`);
    await cash(100000); await t.sleep(1500);
    await S('(s.drive.riding.m.fuel = 1, 1)'); await press('KeyE'); await t.until('!__story.drive.riding && !!__story.talking', 6000);
    const bill = +((await options()).match(/Payer Rp ([\d.]+)/)?.[1] || '0').replace(/\./g, '');
    await pick('Payer');
    check('Ayu fills the tank for its price', tank && bill > 0 && await S(`[e.s.rp, s.drive.fleet.get('${id}').m.fuel]`).then(([m, f]) => m === 100000 - bill && f > 4.9), `Rp ${bill}`);

    // ---- a knock on the road, then the save
    await S('(s.s.gauges = [50, 50, 50], s.bazaar.deed("reckless", ""), s.bazaar.deed("reckless", ""), 1)');
    check('driving badly costs, once per knock', await S('s.s.gauges.join()') === '50,46,48');
    await S('(s.save(), 1)');
    const before = await S('[e.s.rp, e.s.bank, e.s.log.length, s.s.gauges]');
    await open();
    check('wallet, movements and gauges come back after a reload', JSON.stringify(await S('[e.s.rp, e.s.bank, e.s.log.length, s.s.gauges]')) === JSON.stringify(before), JSON.stringify(before));
    await t.run('__story.reset()');
    check('starting again gives the first wallet back', await S('e.s.rp === 150000 && !e.s.log.length'));
    check('money: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await markets(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
