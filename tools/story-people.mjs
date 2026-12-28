// The people of the story in headless Chrome: they live on their own, one talks with them by writing or out loud, they
// remember. The microphone is a stand-in: a browser without a screen has none.
//   node tools/story-people.mjs [web]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { session } from './story-lib.mjs';

/// A recogniser that hears what the test puts in `window.__speech`, and counts what is asked of it.
const EAR = `(() => { window.__ear = { made: 0, open: 0 }; class Ear { start() { __ear.made++; __ear.open++; __ear.lang = this.lang; __ear.continuous = this.continuous; const say = window.__speech; this.timer = setTimeout(() => { if (say === null) return; if (say.error) { this.onerror({ error: say.error }); this.end(); return; } this.onresult({ results: [Object.assign([{ transcript: say.slice(0, 4) }], { isFinal: false })] }); setTimeout(() => this.onresult({ results: [Object.assign([{ transcript: say }], { isFinal: true })] }), 120); }, 120); } end() { if (this.over) return; this.over = true; __ear.open--; this.onend(); } stop() { this.end(); } abort() { clearTimeout(this.timer); this.end(); } } delete window.SpeechRecognition; Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true }); window.webkitSpeechRecognition = Ear; })()`;

export async function people(root, check) {
  const t = await session({ root, scale: 1, width: 900, height: 620 }), R = x => t.run(x), $ = id => `document.getElementById('${id}')`;
  const text = () => R(`${$('story-talk-text')}.textContent`), name = () => R(`${$('story-talk-name')}.textContent`), choices = () => R(`JSON.stringify([...document.querySelectorAll('#story-talk-choices button')].map(b => b.textContent))`).then(JSON.parse);
  const write = async words => { await R(`(() => { ${$('story-talk-input')}.value = ${JSON.stringify(words)}; ${$('story-talk-say')}.requestSubmit(); })()`); await t.sleep(200); return text(); };
  /// Goes up to someone, looks at them and presses the button.
  const meet = async (id, press = true) => {
    await R(`(() => { const s = __story, p = s.lives.find('${id}').b; s.close(); s.drive.offer = s.play.offer = () => null; const [x, z] = [[0, 1.4], [1.4, 0], [-1.4, 0], [0, -1.4], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [p.x + a, p.z + b]).find(([x, z]) => s.open(x, z)) || [p.x, p.z + 1.4]; s.s.x = x; s.s.z = z; s.heading = s.cam.yaw = Math.atan2(p.x - x, -(p.z - z)); s.w.redraw(); })()`);
    await t.sleep(350);
    if (press) { await t.hold('KeyE', 40); await t.sleep(250); }
  };
  try {
    await t.goto(t.base + '?town=Canggu');
    await R('localStorage.removeItem("mc-story-v1"); localStorage.removeItem("mc-story-v2"); localStorage.removeItem("mc-story-voice")');
    await t.goto(t.base + '?town=Canggu');
    const up = await t.until('!!window.__story?.lives', 60000);
    check('people: the town is lived in', up && await R('__story.lives.people.length') === 28, await R('__story.lives?.people.length') + ' people');
    check('people: every place where one may be is within reach', await R('__story.lives.spots.every(s => { const p = s.fixed ? null : __story.lives.stand(s); return !p || __story.open(p.x, p.z); })'));

    // ---- they live
    const look = () => R(`(() => { const s = __story, c = s.lives.life.haunts.marche; return JSON.stringify(s.lives.people.map(p => [p.id, p.act, p.b.x, p.b.z, Math.hypot(p.b.x - c.x, p.b.z - c.z) < 60])); })()`).then(JSON.parse);
    await R(`(() => { const s = __story; s.s.x = -684; s.s.z = 186; s.w.redraw(); })()`); await t.sleep(500);
    const before = await look(); await t.sleep(14000); const after = await look();
    const near = before.filter(p => p[4]).length, moved = before.filter((p, i) => p[4] && (Math.hypot(p[2] - after[i][2], p[3] - after[i][3]) > 1 || p[1] !== after[i][1])).length;
    check('people: in a few seconds some have gone on to something else', moved >= 2, `${moved} of the ${near} around the market`);
    check('people: what they do costs next to nothing', await R(`(() => { const L = __story.lives, t = performance.now(); for (let i = 0; i < 300; i++) L.step(1 / 60, L.now * 1000 + 16, null); return (performance.now() - t) / 300; })()`) < 0.6);

    // ---- writing to them
    await meet('nyoman');
    check('people: a stranger is met as a stranger', /sweeper/i.test(await name()) && (await choices()).length >= 4, await name());
    check('people: one can write', await R(`!${$('story-talk-say')}.hidden`));
    await t.sleep(1700);
    check('people: the one spoken to faces the visitor', await R(`(() => { const s = __story, p = s.lives.find('nyoman'), a = Math.atan2(s.s.x - p.b.x, -(s.s.z - p.b.z)) - p.b.heading; return Math.cos(a); })()`) > 0.95);
    const hello = await write('Hello, my name is Noé');
    check('people: names are exchanged', /Nyoman/.test(hello) && /Nyoman/.test(await name()), hello);
    const place = await write('where is ayu?');
    check('people: one is told where someone is, with a pin', /Ayu/.test(place) && /away|there/.test(place) && await R('__story.atlas.pin?.title') === 'Ayu', place);
    const doing = await write('what are you doing?'), true_ = await R(`__story.lives.whereabouts(__story.lives.find('nyoman')).me`);
    check('people: they say what they are doing', doing.includes(true_.slice(0, 9)), `${doing} / ${true_}`);
    check('people: what was said stays above', await R(`[...document.querySelectorAll('#story-talk-log .you')].length`) >= 2);
    await R(`${$('story-talk-input')}.focus()`); await t.sleep(80);
    const at = await R('JSON.stringify([__story.s.x, __story.s.z, !!document.querySelector("#story-map:not([hidden])")])'); await t.hold('KeyW', 350); await t.hold('KeyC', 40); await t.hold('Digit1', 40); await t.sleep(150);
    check('people: letters typed are letters, not steps', at === await R('JSON.stringify([__story.s.x, __story.s.z, !!document.querySelector("#story-map:not([hidden])")])') && await text() === doing);
    await write('goodbye'); check('people: goodbye closes the panel', await t.until(`${$('story-talk')}.hidden`, 4500));
    await meet('nyoman'); check('people: the next time they know the visitor', /Noé/.test(await text()), await text());
    await meet('ketut'); check('people: and have told their friends', /Noé/.test(await text()) && /Nyoman/.test(await text()), await text());
    await write('you’re an idiot');
    check('people: an insult ends it, and is remembered', await t.until(`${$('story-talk')}.hidden`, 4500) && await R(`__story.bonds.of('ketut').t < -8 && __story.s.social.rep < 0`));
    await meet('luh'); const luh = await text(); await write('I like you, do you want to go out with me?');
    const no = await text(); check('people: a word too many gets an answer of theirs', luh !== no && await R('!!__story.talking'), no);
    await write('Come on, I really like you');
    check('people: a no is a no: insisting ends the talk', await t.until(`${$('story-talk')}.hidden`, 6000), await text()); await meet('luh');

    // ---- out loud
    check('voice: offered only where the browser has it', await R(`${$('story-talk-mic')}.hidden === !(window.SpeechRecognition || window.webkitSpeechRecognition)`));
    await R(EAR); await R(`__story.box.voice.Api = webkitSpeechRecognition; ${$('story-talk-mic')}.hidden = false`);
    await R(`window.__speech = 'Where is the beach?'; ${$('story-talk-mic')}.click()`); await t.sleep(200);
    check('voice: it asks first, and says where the sound goes', await R('__ear.made') === 0 && /browser/.test(await R(`${$('story-talk-ear')}.textContent`)));
    await R(`${$('story-talk-ear')}.querySelector('button').click()`); await t.sleep(150);
    check('voice: then it listens, and shows it', await R(`__ear.open === 1 && ${$('story-talk-mic')}.getAttribute('aria-pressed') === 'true' && __ear.lang === 'en-US' && __ear.continuous === false`));
    await t.sleep(450); const beach = await text();
    check('voice: what is said is answered', /beach/i.test(beach) && /away|there/.test(beach) && await R(`[...document.querySelectorAll('#story-talk-log .you')].at(-1).textContent`) === 'Where is the beach?', beach);
    check('voice: and the microphone is closed', await R(`__ear.open === 0 && ${$('story-talk-mic')}.getAttribute('aria-pressed') === 'false'`));
    await R(`window.__speech = { error: 'not-allowed' }; ${$('story-talk-mic')}.click()`); await t.sleep(400);
    check('voice: a refusal is explained, and one can still write', /blocked/.test(await R(`${$('story-talk-ear')}.textContent`)) && await R(`!${$('story-talk-say')}.hidden`));
    await R(`window.__speech = null; ${$('story-talk-mic')}.click()`); await t.sleep(200); const open = await R('__ear.open'); await R('__story.close()'); await t.sleep(80);
    check('voice: leaving closes the microphone at once', open === 1 && await R('__ear.open') === 0);
    await meet('luh'); await R(`${$('story-talk-mic')}.click()`); await t.sleep(200); await R(`${$('story-talk-ear')}.querySelector('button').click()`); await t.sleep(150);
    check('voice: consent can be taken back', await R('__ear.open') === 0 && !await R(`localStorage.getItem('mc-story-voice')`));

    // ---- the street: those who work, eat and wait in it, and its dogs
    await R(`(() => { const s = __story, P = s.streetlife.posts, by = (p, r) => P.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < r), sat = P.filter(p => p.kind === 'table' && by(p, 25).some(q => q.kind === 'seller' || q.kind === 'keeper')).map(p => [by(p, 12).reduce((n, q) => n + q.people.length, 0) + (by(p, 6).some(q => q.people.some(h => s.open(h.x, h.z))) ? 9 : 0), p]).sort((a, b) => b[0] - a[0]);
      s.close(); for (const [, p] of sat) for (let k = 0; k < 12; k++) { const x = p.x + Math.sin(k * 0.524) * 3, z = p.z - Math.cos(k * 0.524) * 3; if (s.open(x, z)) { s.s.x = x; s.s.z = z; window.__at = [x, z]; s.w.redraw(); return; } } })()`);                    // then wait for the people of this place: the list is made anew every 0.6 s
    check('street: the stalls are kept and people sit at their tables', await t.until(`(() => { const k = new Set((__story.streetlife?.about || []).map(p => p.post.kind)); const first = __story.streetlife?.about?.[0]; return first && Math.hypot(first.at.x - __at[0], first.at.z - __at[1]) < 30 && (k.has('seller') || k.has('keeper')) && k.has('table') && __story.stage.company.passers.filter(p => p.duty).length >= 6; })()`, 8000), await R(`JSON.stringify(__story.streetlife?.about.map(p => p.post.kind + ':' + p.act))`));
    check('street: each with a body of their own, seated on what they sit on', await t.until(`__story.crew.list.filter(p => p.person && p.body && p.near).length >= 4`, 15000) && await R(`__story.stage.company.passers.filter(p => p.duty && p.home.seat).every(p => p.more.sits.h === p.home.seat)`));
    await R(`(() => { const s = __story, p = s.streetlife.about.find(p => p.post.kind === 'rider') || s.streetlife.about[0]; s.drive.offer = s.play.offer = () => null; s.city.offer = () => null; const at = [[0, 1.2], [1.2, 0], [-1.2, 0], [0, -1.2], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9]].map(([a, b]) => [p.at.x + a, p.at.z + b]).find(q => s.open(...q)); [s.s.x, s.s.z] = at; s.heading = s.cam.yaw = Math.atan2(p.at.x - at[0], -(p.at.z - at[1])); s.w.redraw(); })()`); await t.sleep(400);
    await t.hold('KeyE', 40); await t.sleep(300); const trade = await write('what’s your job?');
    check('street: one may talk with them, about what they do', trade.length > 12 && await R('!!__story.talking?.folk'), `${await name()}: ${trade}`); await R('(delete __story.city.offer, __story.close())');
    const walls = await R(`JSON.stringify((() => { const s = __story, x = s.s.x, z = s.s.z, all = s.streetlife.about, out = { people: all.length, upright: all.filter(p => s.open(p.at.x, p.at.z)).length, through: [] }; for (const p of all) { s.s.x = p.at.x + 0.9; s.s.z = p.at.z; if (s.free(p.at.x + 0.3, p.at.z)) out.through.push(p.post.kind + ':' + p.act); } s.s.x = x; s.s.z = z; return out; })())`).then(JSON.parse);
    check('street: one does not walk through them', walls.people >= 6 && walls.upright > 0 && !walls.through.length, JSON.stringify(walls));      // upright: on open ground, with nothing but themselves in the way
    check('street: they cost next to nothing', await R(`(() => { const s = __story, L = s.streetlife, t = performance.now(); for (let i = 0; i < 300; i++) L.step(1 / 60, s.now, [s.s.x, s.s.z]); return (performance.now() - t) / 300; })()`) < 0.5);
    check('street: dogs lie about in the town, none of them on the carriageway', await R(`(() => { const s = __story, p = s.fauna.pack; return p.length > 15 && p.filter(d => d.placed).every(d => !['sleep', 'lie'].includes(d.act) || !(s.kerb(d.x, d.z) > 0)); })()`), await R(`(() => { const s = __story; return s.fauna.pack.length + ' dogs ' + JSON.stringify(s.fauna.pack.filter(d => d.placed && s.kerb(d.x, d.z) > 0).map(d => [d.act, +s.kerb(d.x, d.z).toFixed(2), +d.x.toFixed(1), +d.z.toFixed(1)])); })()`));

    // ---- what goes on in their heads (minds.js)
    const heads = await R(`JSON.stringify((() => { const s = __story, I = s.inner, P = s.lives.people, far = P.filter(p => Math.hypot(p.b.x - s.s.x, p.b.z - s.s.z) > 40).length; return { fine: I.fine, all: I.all.size, far, of: P.every(p => p.mind && I.all.get(p.id) === p.mind) }; })())`).then(JSON.parse);
    check('minds: everyone has one; only those within forty metres are thought through', heads.of && heads.far > 10 && heads.fine < heads.all, JSON.stringify(heads));
    check('minds: they cost next to nothing', await R(`(() => { const s = __story, t = performance.now(); for (let i = 0; i < 400; i++) s.inner.step(0.25); return (performance.now() - t) / 400; })()`) < 0.6);
    await R(`(() => { const s = __story, p = s.lives.find('made'); s.close(); Object.assign(p.mind, { v: -0.6, a: 0.1, strain: 0, rung: 0, shut: 0 }); })()`); await meet('made'); const low = await write('How are you feeling?'), plan = await write('What are you working towards?'), day = await write('What is your day like?');
    check('minds: how they feel, what they work towards and what their day is like are theirs to tell', low.length > 12 && plan.length > 40 && day.length > 40 && new Set([low, plan, day]).size === 3, `${low} / ${plan} / ${day}`);
    check('minds: and one can lend a hand with it', await R(`[...document.querySelectorAll('#story-talk-choices button')].some(b => b.textContent === 'Tell them they’ll get there' || __story.inner.of('made').project.hand && b.textContent.startsWith(__story.inner.of('made').project.hand))`));
    const signs = await R(`JSON.stringify((() => { const s = __story, p = s.lives.find('made'); s.close(); s.inner.shows(p.mind, 'yawn', p, null); Object.assign(p, { mode: 'do', act: 'watch', until: 1e9, talk: null, says: null }); return [s.lives.pose(p, s.lives.now, false)?.state, p.mind.sign?.what || p.mind.sign]; })())`).then(JSON.parse); check('minds: a yawn is seen on them', signs[0] === 'yawn', JSON.stringify(signs));

    // ---- kept, and gone
    await R('__story.save()'); await t.goto(t.base + '?town=Canggu'); await t.until('!!window.__story?.lives', 60000);
    check('people: they remember after a reload', await R(`__story.s.social.me.name === 'Noé' && __story.bonds.of('nyoman').met`));
    await R('__story.reset()'); check('people: starting again is starting again', await R('!__story.s.social.me.name && !Object.keys(__story.s.social.bonds).length'));
    await t.goto(t.base + '?town=Uluwatu'); await t.until('!!window.__story && !document.getElementById("story").hidden', 60000); await t.sleep(600);
    await R(`(() => { const s = __story, n = s.crowd[0]; s.s.x = n.x; s.s.z = n.z + 1.5; s.w.redraw(); })()`); await t.sleep(500); await t.hold('KeyE', 40); await t.sleep(250);
    const far = await write('what’s your job?'), eat = await write('I’m hungry');
    check('people: in the other towns too, one talks', far.length > 8 && !/Ayu|Nengah/.test(far + eat), `${far} / ${eat}`);
    check('people: no page errors', !t.errors.length, t.errors.join(' | '));
  } finally { await t.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  await people(path.resolve(process.argv[2] || 'web/island'), (name, ok, detail = '') => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); });
  process.exit(bad ? 1 : 0);
}
