// The town's economy and transport in the Island Story, in headless Chrome with real keys and clicks: the wallet, the clothes
// and grocery kiosks, a scooter of one's own, a meal at the warung, rides, meals brought, errands, the map's prices.
// story-play.mjs runs it beside the quests; alone: node tools/story-city.mjs web   (two browsers, about a minute)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

async function visit(root, check, name, mobile, play) {
  const t = await session(mobile ? { root, mobile: true } : { root, mobile: false, width: 900, height: 560, scale: 1 });
  // a page that hangs answers nothing: say so instead of waiting for ever
  const R = (q, ms = 20000) => { let id; return Promise.race([t.run(q), new Promise((_, no) => { id = setTimeout(() => no(new Error('the page no longer answers: ' + q.slice(0, 80))), ms); })]).finally(() => clearTimeout(id)); };
  const J = async q => JSON.parse(await R(`JSON.stringify(${q})`));
  const open = async () => { await t.goto(t.base + '?story=1&town=Canggu'); const up = await t.until('!!window.__story?.city?.streets', 60000); await t.sleep(300); return up; };
  const click = async q => { const done = await R(`(() => { const b = document.querySelector(${JSON.stringify(q)}); if (!b || b.disabled) return false; b.click(); return true; })()`); await t.sleep(120); return done; };
  const at = async (x, z, yaw = 0) => { await R(`(() => { const s = __story; s.close(); s.city.drawer.hide(); s.s.x = ${x}; s.s.z = ${z}; s.heading = s.cam.yaw = ${yaw}; s.w.redraw(); })()`); await t.sleep(350); };
  const E = async () => { await t.hold('KeyE', 40); await t.sleep(250); };
  try {
    await t.goto(t.base + '?plain=1'); await t.sleep(300);
    await R('Object.keys(localStorage).filter(k => k.startsWith("mc-story")).forEach(k => localStorage.removeItem(k))');
    check(`${name}: the town and its streets are there`, await open());
    await play({ t, R, J, open, click, at, E, text: q => R(`document.querySelector(${JSON.stringify(q)})?.textContent || ''`), rich: n => R(`__story.bazaar.eco.receive(${n}, "essai", "reward", "essai")`) });
    check(`${name}: no page errors`, !t.errors.length, t.errors.join(' | '));
  } finally { await t.close(); }
}

const shops = check => async ({ t, R, J, open, click, at, E, text, rich }) => {
  await t.hold('KeyB', 40); await t.sleep(200);
  check('city: the wallet opens on its key, with made-up notes', (await text('#town-scroll')).includes('Rp 150.000') && await R('document.querySelectorAll("#town-scroll .note").length > 0'));
  await t.hold('Escape', 40); await t.sleep(150);
  check('city: Escape closes the panel', await R('document.getElementById("story-town").hidden'));

  await at(-684.95, 209, 1.57);
  const act = await text('#story-act'); await E();
  check('city: the clothes kiosk opens from its counter', act.includes('Regarder les vêtements') && (await text('#town-title')) === 'Kios Baju', act);
  await click('[data-do=try][data-v=ojek]');
  check('city: what one cannot afford is tried on, not sold', await R('__story.wardrobe.choice.style !== "ojek" && !__story.wardrobe.owned.has("ojek")') && !(await click('[data-do=buy]')));
  await rich(3000000); await click('[data-do=try][data-v=harian]');
  const before = await J('__story.s.purse.rp'), ask = await text('[data-do=buy]'); await click('[data-do=buy]');
  const paid = before - await J('__story.s.purse.rp');
  check('city: an outfit is paid at the price shown, worn and kept', paid > 0 && ask.includes(paid.toLocaleString('de-DE')) && await R('__story.wardrobe.choice.style === "harian" && __story.wardrobe.owned.has("harian")'), `${ask} / ${paid}`);
  check('city: the purchase is in the history', await J('__story.s.purse.log.at(-1)').then(l => l[0] === 'clothes' && l[1] === -paid));

  await at(-662.4, 180, 1.57); const till = await text('#story-act'); await E();
  const sells = await text('#town-title'); await click('#town-scroll [data-do=take], #town-scroll [data-do=goods], #town-scroll .cards li > button');
  check('city: the grocer sells, and the bag keeps it', sells.includes('Toko') && await J('__story.s.purse.log.at(-1)').then(l => l[1] < 0 && l[1] !== -paid), `${till} / ${sells}`);

  await at(-688.1, 218.6, 0.3); await E(); await click('[data-do=motor]');
  check('city: a scooter bought is there and in the save', await R('!!__story.drive.fleet.get("mine") && !!__story.s.city.moto') && await J('__story.s.purse.log.at(-1)[0]') === 'vehicle');

  // wherever Ayu stands in her warung, the button speaks to her when one faces her, even beside a free stool
  const stands = await J('[...new Set(__story.lives.spots.filter(s => s.haunt.includes("warung") || s.haunt.includes("@ayu")).map(s => s.x + "," + s.z))].map(s => s.split(",").map(Number))'), words = [];
  for (const [x, z] of stands) {
    await R(`(() => { const s = __story, n = s.npc('ayu'), p = s.lives.find('ayu'); s.close(); s.city.drawer.hide(); for (const o of [n, p, p?.b]) if (o) { o.x = ${x}; o.z = ${z}; } for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, X = n.x + Math.sin(a) * 1.7, Z = n.z - Math.cos(a) * 1.7; if (s.open(X, Z)) { s.s.x = X; s.s.z = Z; break; } } s.heading = s.cam.yaw = Math.atan2(n.x - s.s.x, -(n.z - s.s.z)); s.w.redraw(); })()`);
    await t.sleep(300); words.push(await text('#story-act span'));
  }
  check('city: facing Ayu, one speaks to her, stool or not', stands.length > 4 && words.every(w => w === 'Parler à Ayu'), words.filter(w => w !== 'Parler à Ayu').join(', ') || `${words.length} places`);

  await R('(() => { const c = __story.city.table, s = c.stools().find(q => c.free(q)); __story.city.drawer.hide(); c.sit(s); })()'); await t.sleep(250);
  await click('[data-do=order][data-v=nasi]'); await click('[data-do=shut]');
  check('city: seated, one orders and is served', await t.until('__story.city.table.now?.plates[0]?.state === "table"', 45000));
  await E(); await t.sleep(5600); await E(); await t.sleep(5600);
  const bill = await R('__story.city.table.verb()'); await E(); await R('__story.pick(0)'); await t.sleep(300);
  check('city: the meal is eaten, the bill paid, the stool left', await R('!__story.city.table.now && __story.s.city.meals === 1') && await J('__story.s.purse.log.at(-1)[0]') === 'meal', String(bill));

  await R('__story.save()'); const purse = await J('__story.s.purse.rp'); await open();
  check('city: money, clothes and scooter outlast a reload', await J('__story.s.purse.rp') === purse && await R('__story.wardrobe.choice.style === "harian" && !!__story.s.city.moto && !!__story.drive.fleet.get("mine")'));
};

const roads = check => async ({ t, R, J, click, at, text, rich }) => {
  await rich(500000);
  const near = () => R('(() => { const m = __story.city.hail.trip?.m; if (m) m.at = Math.max(m.at, m.line.length - 8); })()');
  const come = async () => { const m = await t.until('!!__story.city.hail.trip?.m', 9000); await near(); return m; };
  for (const [how, word] of [['moto', 'scooter'], ['car', 'car']]) {
    await at(-622, 181); await R('__story.city.phone("go")'); await t.sleep(150); await click('[data-do=aim][data-v=temple], [data-do=aim][data-v=pin]');       // the pin, once the first ride has left one there
    const told = await text(`[data-do=call][data-v=${how}]`), sent = await click(`[data-do=call][data-v=${how}]`), fare = await J('__story.city.hail.trip?.fare ?? null');
    check(`city: the ${word}’s fare and time are told before it is called`, sent && told.includes(fare.toLocaleString('de-DE')) && /min|s$|s /.test(told), told);
    await come(); const here = await t.until('__story.city.hail.trip?.state === "here"', 20000);
    const said = await R('__story.city.hail.trip?.kerb && Math.hypot(__story.city.hail.trip.m.x - __story.city.hail.trip.kerb.x, __story.city.hail.trip.m.z - __story.city.hail.trip.kerb.z)');
    check(`city: the ${word} stops by the kerb`, here && said < 6, `${Number(said).toFixed(1)} m`);
    await R('(() => { const s = __story, k = s.city.hail.trip.kerb; s.city.drawer.hide(); s.s.x = k.x; s.s.z = k.z; s.city.hail.begin(); })()');
    const off = await t.until('__story.city.hail.trip?.state === "ride" && __story.city.hail.trip.m.v > 1', 12000), a = await J('[__story.s.x, __story.s.z]'); await t.sleep(1200);
    const b = await J('[__story.s.x, __story.s.z]');
    check(`city: aboard the ${word}, one is carried along`, off && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.5, `${Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1)} m in 1.2 s`);
    await R('__story.city.press()'); await t.until('!__story.city.hail.trip', 20000);
    const end = await J('[__story.s.purse.log.at(-1), __story.open(__story.s.x, __story.s.z), Math.hypot(__story.s.x - __story.city.places.temple.x, __story.s.z - __story.city.places.temple.z)]');
    check(`city: the ${word} sets one down on open ground, and is paid the fare told`, end[0][0] === 'ride' && end[0][1] === -fare && end[1] && end[2] < 80, `${end[0][1]}, ${Math.round(end[2])} m from the temple`);
  }

  await at(-622, 181); await R('__story.city.phone("eat")'); await t.sleep(150); const hungry = await J('__story.s.purse.items.nasi || 0');
  await click('[data-do=meal][data-v=nasi]'); await R('__story.city.drawer.hide()'); await come(); await t.until('__story.city.hail.trip?.state === "here"', 20000);
  await R('(() => { const s = __story, k = s.city.hail.trip.kerb; s.s.x = k.x; s.s.z = k.z; s.city.hail.begin(); })()'); await t.sleep(400);
  check('city: a meal is brought and paid on delivery', await J('__story.s.purse.items.nasi || 0') === hungry + 1 && await J('__story.s.purse.log.at(-1)[0]') === 'delivery', JSON.stringify(await J('__story.s.purse.log.at(-1)')));

  await R('__story.city.phone("work")'); await t.sleep(150); await click('[data-do=job]'); const job = await J('__story.city.jobs.now');
  await at(job.a.x, job.a.z); await R('__story.city.jobs.begin()'); await t.sleep(250); const holds = await R('__story.city.body(false)?.hold');
  await at(job.b.x, job.b.z); const pocket = await J('__story.s.purse.rp'); await R('__story.city.jobs.begin()'); await t.sleep(250);
  check('city: an errand is carried in both hands and paid, bonus included', holds === 'parcel' && await J('__story.s.purse.rp') === pocket + job.pay + job.bonus && await J('__story.s.city.jobs') === 1, `${job.pay} + ${job.bonus}`);

  await at(-622, 181); await t.hold('KeyC', 40); await t.sleep(500);
  await R('(() => { const a = __story.atlas; a.select(a.marks.find(m => m.kind === "shop")); })()'); await t.sleep(300);
  check('city: the map tells what a ride to a shop costs', /Rp/.test(await text('#atlas-trip')), (await text('#atlas-trip')).slice(0, 90));
  await t.hold('Escape', 40);
};

const phone = check => async ({ t, R, J, text }) => {
  await R('__story.city.phone("go")'); await t.sleep(400);
  const box = await J('(() => { const b = document.getElementById("story-town").getBoundingClientRect(), all = [...document.querySelectorAll("#story-town button")].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()); return { w: innerWidth, h: innerHeight, l: b.left, r: b.right, b: b.bottom, small: all.filter(r => r.height < 38 || r.width < 38).length, out: all.filter(r => r.right > innerWidth + 1 && !r.width).length }; })()');
  check('city: on a phone the panel fits the screen, with buttons for a thumb', box.l >= 0 && box.r <= box.w && box.b <= box.h + 1 && box.small === 0, JSON.stringify(box));
  check('city: on a phone the thumbstick steps aside', await R('getComputedStyle(document.getElementById("sticks")).visibility === "hidden"') && (await text('#town-title')).length > 0);
};

export async function city(root, check) {
  const held = await Promise.allSettled([visit(root, check, 'shops', false, shops(check)), visit(root, check, 'roads', false, roads(check)).then(() => visit(root, check, 'phone', true, phone(check)))]);
  for (const h of held) if (h.status === 'rejected') check('the town was visited to the end', false, String(h.reason));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await city(path.resolve(process.argv[2] || 'web'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
