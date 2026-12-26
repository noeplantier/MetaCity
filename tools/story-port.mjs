// The harbour of Sanur in the Island Story, in headless Chrome with real keys and clicks: the ticket bought at a window, checked at
// the gate, the boat boarded at its berth, the crossing, the landing on the island and the way home on the same ticket; what one is
// told when a purse is too light or a boat is missed; and the save. Its missions and its streets are played by story-towns.mjs.
// Alone: node tools/story-port.mjs   (two browsers, under a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

async function visit(root, check, part, mobile, play) {
  const t = await session({ root, mobile, ...(mobile ? {} : { width: 760, height: 480, scale: 1 }) });
  const S = expr => t.run(`(() => { const s = __story, b = s.city.boats, eco = s.bazaar.eco; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (wait = 350) => { if (mobile) await t.run('document.getElementById("story-act").click()'); else await t.hold('KeyE', 40); await t.sleep(wait); };
  const ready = async () => { const up = await t.until('!!window.__story?.stage?.ready && !!__story.city?.streets && !__story.city.boats.trip && !document.getElementById("story").hidden', 40000); await t.sleep(500); return up; };
  const put = async ([x, z], h = 0) => { await S(`(s.close(), s.city.drawer.hide(), s.s.x = ${x}, s.s.z = ${z}, s.heading = s.cam.yaw = ${h}, s.w.redraw(), 1)`); await t.sleep(450); };
  const button = () => t.run('document.getElementById("story-act").hidden ? "" : document.getElementById("story-act").querySelector("span").textContent');
  const panel = () => t.run('document.getElementById("story-talk").hidden ? "" : document.getElementById("story-talk").innerText');
  const pick = async words => { const ok = await t.run(`(() => { const q = [...document.querySelectorAll('#story-talk-choices button')].find(q => q.textContent.includes(${JSON.stringify(words)})); q?.click(); return !!q; })()`); await t.sleep(350); return ok; };
  const say = (what, ok, detail = '') => check(`Port ${part}: ${what}`, ok, typeof detail === 'string' ? detail : JSON.stringify(detail));
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('["mc-story-v1", "mc-story-v2"].forEach(k => localStorage.removeItem(k))');
    await t.goto(t.base + '?town=Pelabuhan'); say('opens', await ready()); await play({ t, S, press, ready, put, button, panel, pick, say });
    say('no page errors', !t.errors.length && !t.logs.some(l => /^error/.test(l)), [...t.errors, ...t.logs.filter(l => /^error/.test(l))].slice(0, 3).join(' | '));
  } finally { await t.close(); }
}

const journey = line => async ({ t, S, press, ready, put, button, panel, pick, say }) => {
  const port = await S(`({ desk: b.port.desk, gate: b.port.gate, step: b.port.berths.find(q => q.line === '${line}').step, fare: b.line('${line}').fare, had: eco.balance, to: b.harbour(b.line('${line}').to).short })`);
  await put(port.gate, 1); const at = await button(); await press(); const no = await panel(); say('whoever comes to the gate without a ticket is sent to the window', at === 'Enregistrement' && /billet/.test(no) && /guichet/.test(no) && await pick('J’y vais') && await S('s.atlas.pin?.title') === 'Guichet', [at, no.slice(0, 160)]);
  await S(`(eco.receive(${port.fare}, 'essai', 'reward', 'essai'), 1)`); await put(port.desk, -1.8); const word = await button(); await press(); const said = await panel();
  say('the window sells the crossings, and says which islands one changes boats for', /billet/i.test(word) && ['Lembongan', 'Penida', 'Sampalan'].every(n => said.includes(n)), [word, said.slice(0, 300)]);
  await pick(port.to); const before = await S('eco.balance'); const bought = await pick('Acheter'); const has = await S('[s.city.s.boat, eco.balance]');
  say('a ticket is paid once, there and back', bought && has[0]?.line === line && has[0].from === 'sanur' && !has[0].checked && before - has[1] === port.fare, [before, has]);

  await S('(s.save(), 1)'); await t.goto(t.base + '?town=Pelabuhan'); await ready(); const kept = await S('[s.city.s.boat, eco.balance]'); say('it is still there after a reload, and so is the purse', kept[0]?.line === line && kept[1] === has[1], kept);
  await put(port.gate, 1); await press(); const checked = await S('s.city.s.boat.checked'); say('it is checked at the gate', checked === true, await button());

  await put(port.step, 2.4); if (!(await S('!!b.held'))) { await press(500); if (!(await S('!!b.held'))) { await pick('Attendre'); await t.until('!!__story.city.boats.held', 20000); await t.sleep(400); } }
  const on = await S('({ held: !!b.held, mine: b.mine && [b.mine.line.id, b.mine.state], state: s.pose?.state, strip: b.strip() })'); say('one waits for the boat, and gets on', on.held && on.mine?.[0] === line, on);
  const dry = await S('[s.s.x, s.s.z, b.mine.x, b.mine.z]'); say('one stands on its deck', Math.hypot(dry[0] - dry[2], dry[1] - dry[3]) < 8, dry.map(v => +v.toFixed(1)));
  await t.until('__story.city.boats.verb() === "Attendre le départ"', 4000); await press(1200); await t.sleep(5000); const off = await S('[b.mine.x, b.mine.z, b.mine.v, s.s.x, s.s.z]'); say('it leaves with whoever is on it', Math.hypot(off[0] - dry[2], off[1] - dry[3]) > 4 && Math.hypot(off[0] - off[3], off[1] - off[4]) < 8, off.map(v => +v.toFixed(1)));
  await t.until('__story.city.boats.verb() === "Passer la traversée"', 4000); await press(1200); say('one lands on the island', await ready()); const there = await S('({ at: [s.s.x, s.s.z], dry: s.coast.dry(s.s.x, s.s.z), ticket: s.city.s.boat, landing: b.landing && [b.landing.id, b.landing.x, b.landing.z], strip: b.strip() })');
  say('on dry sand, by the boat, with the way home in the pocket', there.dry && there.landing && Math.hypot(there.at[0] - there.landing[1], there.at[1] - there.landing[2]) < 45 && there.ticket?.from !== 'sanur' && there.ticket?.checked, there);

  const purse = await S('eco.balance'); await S('(b.back(), 1)'); await t.sleep(300); const offer = (await panel()).slice(0, 200), left = await pick('Embarquer'); await t.sleep(1200); await t.until('!!window.__story?.stage?.ready && __story.town.id === "Pelabuhan"', 40000); await ready();
  const home = await S('({ town: s.town.id, dry: s.coast.dry(s.s.x, s.s.z), ticket: s.city.s.boat, purse: eco.balance })'); say('and the same ticket takes one home', left && home.town === 'Pelabuhan' && home.dry && !home.ticket && home.purse === purse, [offer, home]);
};

/// A purse too light, and the harbour at work: boats that come and go by the clock, whether one looks or not.
const quay = async ({ t, S, press, put, button, panel, pick, say }) => {
  const port = await S('({ desk: b.port.desk, step: b.port.berths[0].step })'); await S('(eco.balance > 20000 && eco.pay?.(eco.balance - 20000, "essai", "essai"), 1)'); const purse = await S('eco.balance');
  await put(port.desk, -1.8); await press(); await pick('Lembongan'); await pick('Acheter'); const poor = await S('[s.city.s.boat || null, eco.balance]'); say('nobody buys what they cannot pay', purse >= 175000 || (!poor[0] && poor[1] === purse), [purse, poor, (await panel()).slice(0, 160)]);
  await put(port.step, 2.4); say('nor boards without a ticket', !(await S('!!b.held')) && !/Embarquer|Monter/.test(await button()), await button());
  const clock = await S('b.now'); await t.sleep(5200); const later = await S('b.now'); say('the clock of the harbour goes on', later > clock && later - clock < 4, [clock, later]);
  const seen = await S('b.list.map(q => [q.line.id, q.state, [q.x, q.z].every(Number.isFinite)])'); say('its boats are where the hour says', seen.length >= 1 && seen.every(q => q[2]), seen);
  const crew = await S('s.lives.people.filter(p => Math.hypot(p.b.x - s.s.x, p.b.z - s.s.z) < 90).map(p => [p.id, s.coast.dry(p.b.x, p.b.z)])'); say('people work on the pontoons, and none stands on the water', crew.length >= 1 && crew.every(p => p[1]), crew);
};

export async function port(root, check) {
  const jobs = [() => visit(root, check, 'on a computer', false, journey('sampalan')), () => visit(root, check, 'on a phone', true, async all => { await quay(all); })];
  const lanes = Number(process.env.STORY_BROWSERS) || 2; if (lanes < 2) for (const job of jobs) await job().catch(e => check('Port: played to the end', false, String(e))); else for (const h of await Promise.allSettled(jobs.map(j => j()))) if (h.status === 'rejected') check('Port: played to the end', false, String(h.reason));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await port(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
