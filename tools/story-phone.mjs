// The phone of the Island Story, in headless Chrome with real keys and clicks: the lock and the home screen, a message typed and
// answered, money asked of a friend and paid back, a call, the camera, a number asked in the street, a message that comes while it
// is in the pocket, and what is left of it all after a reload. Alone: node tools/story-phone.mjs web/island   (two browsers, one after the other)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

const tools = t => {
  const S = expr => t.run(`(() => { const s = __story, H = s.city.handset, C = H.contacts, eco = s.bazaar.eco; return JSON.stringify(${expr}); })()`).then(v => (v === undefined ? v : JSON.parse(v)));
  const press = async (code, ms = 200) => { await t.hold(code, 40); await t.sleep(ms); };
  const text = q => t.run(`(document.querySelector(${JSON.stringify(q)})?.innerText || '').replace(/\\s+/g, ' ')`);
  /// A real click in the middle of what is seen there, scrolled to when it has to be; false when something lies over it.
  const tap = async (q, ms = 420) => {
    const p = JSON.parse(await t.run(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(q)})].find(e => e.getClientRects().length); if (!b || b.disabled) return 'null'; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return JSON.stringify(b.contains(hit) ? [x, y] : null); })()`));
    if (!p) return false; for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await t.sleep(ms); return true;
  };
  const open = async (more = '') => { await t.goto(t.base + '?town=Canggu&skip=1' + more); const up = await t.until('!!window.__story && !!__story.stage?.ready && !!__story.city?.streets && __story.settled', 90000); await t.sleep(400); return up; };
  return { S, press, text, tap, open };
};

export async function phone(root, check) {
  const t = await session({ root, mobile: false, width: 1000, height: 700, scale: 1 }), { S, press, text, tap, open } = tools(t);
  try {
    await t.goto(t.base + 'assets/LICENSES.txt'); await t.sleep(300); await t.run('Object.keys(localStorage).filter(k => k.startsWith("mc-story")).forEach(k => localStorage.removeItem(k))');
    await open(); await S('(s.close(), 1)'); await t.sleep(1300);

    // ---- out of the pocket: locked, then home
    check('phone: two messages wait on it from the start, and the button says so', await S('C.unread') === 2 && (await text('#story-phone b')) === '2');
    await S('(H.unlock = function () { window.__lock = { open: H.open, locked: H.locked, hud: getComputedStyle(document.getElementById("story-hud")).visibility, says: document.querySelector(".ph-time").innerText }; delete this.unlock; this.unlock(); }, 1)'); await press('KeyG', 350);      // what it shows before it opens by itself, however slow the computer
    await t.until('!!window.__lock', 6000); const lock = JSON.parse(await t.run('JSON.stringify(window.__lock || {})'));
    check('phone: it comes out locked, with what has come', lock.open && lock.locked && lock.hud === 'hidden' && /Saniscara|Redite|Soma|Anggara|Buda|Wraspati|Sukra/.test(lock.says), JSON.stringify(lock));
    check('phone: it opens by itself on the home screen', await t.until('!__story.city.handset.locked', 4000) && await S('document.querySelectorAll(".ph-app").length >= 14') && await S('H.app') === 'home');
    await t.sleep(500);

    // ---- a message typed, answered, money lent and given back
    check('phone: an application opens with a click', await tap('.ph-app[data-v=messages]') && await S('H.app') === 'messages'); const ibu = await S('C.all()[0].key'), had = await S('eco.s.bank');
    await tap(`[data-do=chat][data-v="${ibu}"]`); check('phone: what is opened is read', await S('C.unread') === 1 && (await text('.ph-chat')).length > 10);
    await tap('.ph-foot input', 150); await t.key('keyDown', 'KeyG', 'g'); await t.key('keyUp', 'KeyG', 'g'); await t.sleep(150); const stays = await S('H.open');
    await t.run('void new MutationObserver(() => { if (document.querySelector(".bub.dots")) window.__dots = true; }).observe(document.getElementById("story-handset"), { childList: true, subtree: true })');
    await t.run('document.querySelector(".ph-foot input").value = ""'); await t.send('Input.insertText', { text: 'Can you lend me 100k?' }); await t.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', text: '\r', windowsVirtualKeyCode: 13 }); await t.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter' }); await t.sleep(250);
    check('phone: one types, and the keys of the game are left alone', stays && (await text('.bub.me.tail')).includes('100k'), await text('.bub.me.tail'));
    check('phone: somebody is writing', await t.until('!!window.__dots', 9000)); const came = await t.until(`!!__story.city.handset.contacts.owes(${JSON.stringify(ibu)})`, 15000); await t.sleep(300);
    const owed = await S(`C.owes(${JSON.stringify(ibu)})`); check('phone: the money a friend lends is on the account, and in the conversation', came && owed > 0 && await S('eco.s.bank') === had + owed && (await text('.ph-cash')).includes('Received'), `${owed}`);
    check('phone: it is paid back from the same place', await tap('.ph-chips [data-do=repay]') && await S('eco.s.bank') === had && await S(`C.owes(${JSON.stringify(ibu)})`) === 0);

    // ---- asked with the buttons
    const friend = await S('C.all()[1].key'); await tap('.ph-nav [data-do=back]'); await tap(`[data-do=chat][data-v="${friend}"]`); await tap('.ph-chips .hot'); await tap('[data-do=set][data-v="20000"]'); check('phone: a sum is chosen on a sheet', (await text('.ph-amount strong')) === 'Rp 20.000' && await tap('[data-do=askit]'));
    await t.until(`!!__story.city.handset.contacts.owes(${JSON.stringify(friend)})`, 15000); check('phone: a friend lends what one asks for', await S(`C.owes(${JSON.stringify(friend)})`) === 20000); await tap('.ph-home');
    check('phone: the bank knows it', await tap('.ph-app[data-v=bank]') && /You owe/.test(await text('.ph-body')) && (await text('.ph-bank')).includes('1.520.000'), await text('.ph-bank')); await tap('.ph-home');

    // ---- a call: the phone is held to the ear
    await tap('.ph-app[data-v=phone]'); await S('(C.dice = () => 0.9, 1)'); await tap(`.ph-fav [data-v="${ibu}"]`); const rings = await S('C.call?.state'), spoke = await t.until('__story.city.handset.contacts.call?.state === "talks"', 9000); await t.sleep(700);
    check('phone: somebody one rings picks up, and one holds it to the ear', rings === 'rings' && spoke && await S('H.stance().state') === 'call' && /\d:\d\d/.test(await text('.ph-poster p')), await text('.ph-said'));
    await tap('.ph-call .ph-chips button'); await t.until('!__story.city.handset.contacts.call?.next', 5000); await t.sleep(200); const said = await S('C.call.lines.length'); await tap('.ph-keys .red'); check('phone: one says something, is answered, and hangs up', said === 3 && !(await S('!!C.call')) && /Outgoing/.test(await text('.ph-body'))); await S('(C.dice = Math.random, 1)'); await tap('.ph-home');

    // ---- the camera, and a picture sent
    await tap('.ph-app[data-v=camera]', 900); check('phone: the camera shows what is before one', await S('s.eyes && H.app === "camera" && getComputedStyle(document.querySelector(".ph-glass")).backgroundImage === "none"'));
    await tap('.shoot', 700); await tap('[data-do=flip]', 600); const self = await S('({ eyes: s.eyes, pose: H.pose()?.near })'); await tap('.shoot', 700); const roll = await S('H.roll.map(p => [p.self, p.src.length])');
    check('phone: two pictures are taken, one of them of oneself', roll.length === 2 && roll[0][0] && !roll[1][0] && roll.every(r => r[1] > 3000) && !self.eyes && self.pose === 0.1, JSON.stringify(roll));
    await tap('.last', 500); await tap('[data-do=who]'); await tap(`[data-do=pick][data-v="${friend}"]`); check('phone: one sends it to a friend, who says something about it', await S('H.app') === 'chat' && await S('!!document.querySelector(".ph-pic img")') && await t.until(`__story.city.handset.contacts.s.log[${JSON.stringify(friend)}].at(-1)[0] === 0`, 9000));
    await press('Escape', 300); check('phone: back in the pocket, the eyes are one’s own again', !(await S('H.open')) && !(await S('s.eyes')) && await S('document.getElementById("story-handset").hidden'));

    // ---- a number asked in the street
    const who = await S(`(() => { const n = s.crowd.find(n => n.talk && n.id !== s.quest()?.steps[s.s.step]?.target && !C.has(s.bonds.key(n.id))), a = n.heading || 0; Object.assign(s.bonds.of(n.id), { t: 20, n: 2, met: true }); for (let k = 0; k < 12; k++) { const b = a + k * 0.52, x = n.x + Math.sin(b) * 1.5, z = n.z - Math.cos(b) * 1.5; if (!s.open(x, z)) continue; s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = b + Math.PI; break; } s.w.redraw(); return { id: n.id, name: n.name, key: s.bonds.key(n.id) }; })()`); await t.sleep(600);
    await S(`(s.interactWith(s.crowd.find(n => n.id === ${JSON.stringify(who.id)})), 1)`); await t.sleep(500); let asks = null; for (let k = 0; k < 3 && !asks; k++) { asks = await t.run('(() => { const b = [...document.querySelectorAll("#story-talk button")].find(b => /number/.test(b.textContent)); if (!b) return null; b.click(); return b.textContent; })()'); if (!asks) await t.sleep(400); } await t.sleep(900);
    check('phone: somebody one knows a little gives their number when asked', !!asks && await S(`C.has(${JSON.stringify(who.key)})`), `${who.name}: ${await text('#story-talk-text')}`); check('phone: their face is on it', await S(`(H.faces[${JSON.stringify(who.key)}] || '').length > 900`)); await S('(s.close(), 1)');

    // ---- in the pocket: a message, an answer to it
    await S(`(C.get(${JSON.stringify(friend)}, 'Look up.'), 1)`); await t.sleep(500); check('phone: what comes while it is in the pocket is shown at the top', (await text('#story-banner')).includes('Look up.') && (await text('#story-phone b')) !== ''); await tap('#story-banner'); check('phone: and a touch opens the conversation', await S('H.open && H.app === "chat"') && await S('H.arg') === friend && await S('document.getElementById("story-banner").hidden'));
    await S(`(C.incoming(${JSON.stringify(ibu)}, 'Have you eaten?'), 1)`); await t.sleep(500); check('phone: a call comes over whatever one is doing, and one may take it', /is calling/.test(await text('.ph-call')) && await tap('.ph-keys .green') && await S('C.call.state') === 'talks' && (await text('.ph-said')).includes('Have you eaten?')); await tap('.ph-keys .red');

    // ---- every page, drawn without a mistake
    const pages = await S(`['messages','contacts','phone','bank','go','eat','work','moto','photos','health','errands','weather','settings','home'].map(a => { H.go(a); const r = [...document.querySelectorAll('.ph-body button, .ph-nav button, .ph-tray button')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map(b => [b.dataset.do, b.dataset.v, { width: b.offsetWidth, height: b.offsetHeight }]); return [a, document.querySelector('.ph-body').innerText.length, document.querySelector('.ph-body').scrollWidth - document.querySelector('.ph-body').clientWidth, r.filter(([, , b]) => b.height < 36 || b.width < 36).map(([d, v]) => d + ':' + v)]; })`);
    check('phone: every application has something to say, nothing runs off the side, and the buttons are large enough', pages.every(([a, n, over, small]) => n >= (a === 'photos' ? 6 : 12) && over <= 1 && !small.length), JSON.stringify(pages.filter(([, n, over, small]) => !(n >= 6 && over <= 1 && !small.length))));
    await S('(H.go("settings"), 1)'); await tap('[data-do=paper][data-v=sawah]'); await S('(s.city.drawer.hide(), s.save(), 1)');

    // ---- after a reload
    const was = await S('({ log: C.s.log, owe: C.s.owe, folk: C.s.folk, paper: C.s.paper, calls: C.s.calls.length })'); await open(); const now = await S('({ log: C.s.log, owe: C.s.owe, folk: C.s.folk, paper: C.s.paper, calls: C.s.calls.length })');
    check('phone: conversations, debts, numbers and pictures are still there after a reload', now.paper === 'sawah' && JSON.stringify(now.owe) === JSON.stringify(was.owe) && JSON.stringify(now.folk) === JSON.stringify(was.folk) && now.calls === was.calls && Object.keys(was.log).every(k => now.log[k]?.length >= was.log[k].length) && await S('H.roll.length') === 2);
    check('phone: no page errors', !t.errors.length && !t.logs.length, [...t.errors, ...t.logs].slice(0, 3).join(' | '));
  } finally { await t.close(); }

  const m = await session({ root, mobile: true }), { S: M, open: go } = tools(m);
  try {
    await go(); await M('(s.close(), 1)'); await m.sleep(1200); await M('(s.city.phone("messages"), 1)'); await m.sleep(700);
    const box = JSON.parse(await m.run('(() => { const b = document.querySelector("#story-handset .ph-case").getBoundingClientRect(), a = document.querySelector(".ph-away").getBoundingClientRect(); return JSON.stringify({ w: innerWidth, h: innerHeight, l: b.left, r: b.right, t: b.top, b: b.bottom, away: [a.top, a.height], sticks: getComputedStyle(document.getElementById("sticks")).visibility }); })()'));
    check('phone: held in the hand it fits the screen, with the way out within reach, and the thumbsticks step aside', box.l >= 0 && box.r <= box.w && box.t >= 40 && box.b <= box.h && box.away[0] >= 0 && box.away[1] >= 44 && box.sticks === 'hidden', JSON.stringify(box));
    await m.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } });        // a telephone with a notch and a bar to swipe
    for (const app of ['home', 'camera']) {
      const n = JSON.parse(await m.run(`(() => { __story.city.handset.go('${app}'); const q = s => document.querySelector(s).getBoundingClientRect(), b = q('#story-handset .ph-case'), a = q('.ph-away'); return JSON.stringify([a.top, b.top - a.bottom, innerHeight - b.bottom, b.width].map(Math.round)); })()`));
      check(`phone: under a notch, the way out stays clear of it (${app})`, n[0] >= 62 && n[1] >= 0 && n[2] >= 34 && n[3] >= 296, JSON.stringify(n));
    }
    check('phone: what one looks through is not in its own picture', await M('!s.actors().some(a => !a.npc && a.hold === "hold_phone") && s.eyes'));
    check('phone: in the hand, no page errors', !m.errors.length, m.errors.slice(0, 3).join(' | '));
  } finally { await m.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await phone(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exitCode = bad ? 1 : 0;
}
