#!/usr/bin/env node
// Island Story: takes the portraits of the five one may play, in the game itself, on the beach at Sanur with the sea behind them, and
// writes them as small pictures (web/island/assets/portraits/<who>.webp, and <who>-bare.webp with nothing on the head).
// Run it again after changing a face, their hair, what they wear or the light:  node tools/island_portraits.mjs [web/island] [out]
// With --kin it takes those who are on their phones instead (phone-words.js): twenty people who are nowhere else in the game, each
// with a face drawn from their own key (web/island/assets/portraits/kin/<who>-<name>.webp).
// Needs Chrome (story-lib.mjs) and cwebp. About forty seconds, a minute and a half for the others.

import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { session } from './story-lib.mjs';

const kin = process.argv.includes('--kin'), [given, to] = process.argv.slice(2).filter(a => a !== '--kin');
const root = path.resolve(given || 'web/island'), out = path.resolve(to || path.join(root, kin ? 'assets/portraits/kin' : 'assets/portraits'));
/// Those on the phones: whether they are from here, their age, and what makes them who they are.
const KIN = {
  'kg.ibu': [1, 52, { body: 'woman', skinHex: '#a3745a', hair: 'bun', topKind: 'kebaya', top: '#c9783f', flower: '#fff1b8' }], 'kg.surya': [1, 31, { skinHex: '#936850', hair: 'crop', beard: 'thin', topKind: 'shirt', top: '#2f4f6b' }], 'kg.wirya': [1, 63, { skinHex: '#8a614a', hair: 'short', hairColor: '#8f8b85', beard: 'thin', topKind: 'shirt', top: '#20242b', gear: 'udeng', udeng: '#5b2a2a' }], 'kg.desta': [1, 24, { skinHex: '#a87c60', hair: 'curly', topKind: 'tee', top: '#e0a93a' }],
  'kd.meme': [1, 50, { body: 'woman', skinHex: '#b08468', hair: 'bun', topKind: 'kebaya', top: '#5fa08c', flower: '#f2c9d8' }], 'kd.candra': [1, 58, { body: 'woman', skinHex: '#b98d70', hair: 'bun', hairColor: '#4a4440', topKind: 'kebaya', top: '#8a2f5a', flower: '#ffd84a' }], 'kd.mirah': [1, 25, { body: 'woman', skinHex: '#b98b6e', hair: 'long', topKind: 'tee', top: '#d98a9a', fitted: true }], 'kd.bapa': [1, 61, { skinHex: '#8f664d', hair: 'short', hairColor: '#7d7871', beard: 'stubble', topKind: 'shirt', top: '#c4b490', gear: 'udeng', udeng: '#efe2c4' }],
  'rf.mama': [1, 54, { body: 'woman', skinHex: '#a87b61', hair: 'low', topKind: 'shirt', top: '#7f9a62' }], 'rf.anton': [1, 29, { skinHex: '#87604a', hair: 'short', beard: 'stubble', topKind: 'tee', top: '#3b4450', gear: 'cap', cap: '#a33a2c' }], 'rf.nabila': [1, 21, { body: 'woman', skinHex: '#b48a6e', hair: 'long', topKind: 'shirt', top: '#4a9d8f', glasses: 'fine', frame: '#1b1816' }], 'rf.yoga': [1, 43, { skinHex: '#9c7057', hair: 'short', beard: 'thin', topKind: 'shirt', top: '#8a4f7a' }],
  'le.maman': [0, 57, { body: 'woman', skinHex: '#d9b09a', hair: 'low', hairColor: '#8a6a4c', eyes: '#5b7183', topKind: 'shirt', top: '#dcd3c2', visitor: true }], 'le.camille': [0, 28, { body: 'woman', skinHex: '#dcb39c', hair: 'long', hairColor: '#8b4a2c', eyes: '#5f7a4f', topKind: 'tee', top: '#2f4a5e', fitted: true, visitor: true }], 'le.priya': [0, 39, { body: 'woman', skinHex: '#a8795c', hair: 'long', hairColor: '#17110e', eyes: '#2e1d12', topKind: 'shirt', top: '#c9a33a' }], 'le.hugo': [0, 30, { skinHex: '#d3a78f', hair: 'wavy', hairColor: '#4b3424', eyes: '#4b3a26', beard: 'stubble', topKind: 'shirt', top: '#8fb3c9', visitor: true }],
  'jk.mum': [0, 58, { body: 'woman', skinHex: '#d8a990', hair: 'long', hairColor: '#b39a72', eyes: '#54788f', topKind: 'shirt', top: '#5f93a8', visitor: true }], 'jk.davo': [0, 28, { skinHex: '#cf9a7c', hair: 'curly', hairColor: '#b08a52', eyes: '#4b7391', beard: 'stubble', topKind: 'tee', top: '#d9573f', visitor: true }], 'jk.tash': [0, 41, { body: 'woman', skinHex: '#c79274', hair: 'low', hairColor: '#a8845a', eyes: '#4f6f5a', topKind: 'tee', top: '#e0b53a', fitted: true, visitor: true }], 'jk.pete': [0, 69, { skinHex: '#c08a6c', hair: 'wavy', hairColor: '#c9c5bd', eyes: '#54788f', beard: 'full', topKind: 'shirt', top: '#3f6f7a', visitor: true }],
};
const SIDE = 320, KEEP = kin ? 176 : 240;                                  // points across the page; pixels across a portrait
const t = await session({ root, width: SIDE, height: SIDE, scale: 3 }), late = setTimeout(() => { console.error('too long'); t.close().then(() => process.exit(1)); }, kin ? 260000 : 110000);
try {
  await t.goto(t.base + '?town=Sanur&skip=1&q=1.5');
  await t.until('!!window.__story?.stage?.ready && __story.settled', 60000);
  await t.run(`(async () => { const s = __story, C = await import(new URL('js/cast.js', location.href).href), crew = s.stage.crew || s.crew;
    // the beach that looks east: the sun of the day stands behind whoever takes the picture
    let best = null; for (let k = 0; k < 200 && !best; k++) { const z = s.s.z + (k % 2 ? k : -k) * 3; for (let x = s.s.x - 200; x < s.s.x + 900; x += 2) if (s.coast.covers(x, z) && s.coast.off(x, z) < 7 && s.coast.off(x, z) > 3) { if (![0, 8, 16].some(d => s.coast.pier(x + d, z))) best = [x, z]; break; } }
    if (!best) throw new Error('no sea'); const [X, Z] = best, H = Math.PI / 2; s.s.x = X; s.s.z = Z;
    const f = s.follow.bind(s); s.follow = function (...a) { f(...a); if (this.camAt) this.pose = { eye: this.camAt[0], target: this.camAt[1] }; };
    const big = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0], st = document.createElement('style'); st.textContent = 'body *{visibility:hidden!important} .big3d{visibility:visible!important}'; document.head.append(st); big.classList.add('big3d');
    const draw = crew.frame.bind(crew), L = await import(new URL('js/looks.js', location.href).href); let set = null, they = null; crew.frame = (now, actors, eye) => draw(now, they ? [{ ...actors.find(a => !a.npc), hidden: true }, they] : set ? [set] : actors, eye, []); window.__crew = crew;
    window.__pose = (id, bare) => { const hero = C.HEROES.find(h => h.id === id), tone = C.outfit({ who: id, style: hero.style }), T = tone.tall || 1, g = s.w.ground(X, Z); if (bare) tone.gear = null; crew.setPlayer(tone);
      set = { x: X, z: Z, heading: H + Math.PI + (hero.body === 'woman' ? -0.3 : 0.3), state: 'idle', t: 1, smile: 0.44, gaze: { x: X - 0.86, z: Z, eye: g + 1.62 * T } };
      const at = (f, y) => [X + Math.sin(H) * f, g + y, Z - Math.cos(H) * f]; s.camAt = [at(-0.86, 1.635 * T), at(0, 1.605 * T)]; s.w.redraw(); };
    window.__kin = (id, [local, age, tone]) => { const own = L.bodied(id, { skin: 'medium', hairColor: local ? '#17110e' : '#4f3322', eyes: '#2a1a10', bottomKind: 'trousers', bottom: '#2b2f38', accent: '#e8b23c', ...tone }, { local: !!local, age }), T = own.tall || 1, g = s.w.ground(X, Z), woman = own.body === 'woman', low = 0.02 * (own.stoop || 0);
      they = { npc: { id: id.replace('.', ''), name: id, tone: { ...own, stoop: 0 } }, x: X, z: Z, heading: H + Math.PI + (woman ? -0.26 : 0.26), state: 'idle', t: 1, smile: 0.5, feel: { joy: 0.8 }, gaze: { x: X - 0.86, z: Z, eye: g + 1.62 * T } };
      const at = (f, y) => [X + Math.sin(H) * f, g + y, Z - Math.cos(H) * f]; s.camAt = [at(-0.86, 1.635 * T - low), at(0, 1.605 * T - low)]; s.w.redraw(); };
    window.__aim = () => { const f = they?.npc.face; if (f) { s.camAt = [[X - 0.86, f[1] + 0.02, f[2]], [X, f[1] - 0.01, f[2]]]; s.w.redraw(); } };      // their eyes in the middle, however they stand
    s.mood = 'day'; s.paintSky(); return C.HEROES.map(h => h.id); })()`);
  fs.mkdirSync(out, { recursive: true });
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'portrait-'));
  for (const who of kin ? Object.keys(KIN) : await t.run(`import(new URL('js/cast.js', location.href).href).then(C => C.HEROES.map(h => h.id))`)) for (const bare of kin ? [false] : [false, true]) {
    await t.run(kin ? `void __kin('${who}', ${JSON.stringify(KIN[who])})` : `void __pose('${who}', ${bare})`); await t.sleep(250);
    await t.until('(() => { __story.w.redraw(); const p = __crew.list.find(p => p.person); return !!(p && p.body && p.near && p.body.crown && !__crew.sewing); })()', 20000); await t.sleep(900); if (kin) await t.run('void __aim()'); await t.sleep(250);
    const png = path.join(box, `${who.replace('.', '-')}${bare ? '-bare' : ''}.png`); await t.shot(png);
    const wide = Math.round(SIDE * 3 * (kin ? 0.37 : 0.405)), x = Math.round((SIDE * 3 - wide) / 2), y = Math.round((SIDE * 3 - wide) / 2 - (kin ? 0 : SIDE * 3 * 0.04));
    execFileSync('cwebp', ['-quiet', '-q', '84', '-m', '6', '-crop', x, y, wide, wide, '-resize', KEEP, KEEP, png, '-o', path.join(out, path.basename(png, '.png') + '.webp')].map(String));
  }
  fs.rmSync(box, { recursive: true });
  for (const f of fs.readdirSync(out).sort()) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(1) + ' KB');
  if (t.errors.length) console.log(t.errors.slice(0, 3).join(' | '));
} catch (e) { console.error(String(e.stack || e).slice(0, 500)); process.exitCode = 1; } finally { clearTimeout(late); await t.close(); }
