#!/usr/bin/env node
// Island Story: takes the portraits of the five one may play, in the game itself, on the beach at Sanur with the sea behind them, and
// writes them as small pictures (web/island/assets/portraits/<who>.webp, and <who>-bare.webp with nothing on the head).
// Run it again after changing a face, their hair, what they wear or the light:  node tools/island_portraits.mjs [web/island] [out]
// Needs Chrome (story-lib.mjs) and cwebp. About forty seconds.

import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { session } from './story-lib.mjs';

const root = path.resolve(process.argv[2] || 'web/island'), out = path.resolve(process.argv[3] || path.join(root, 'assets/portraits'));
const SIDE = 320, KEEP = 240;                                  // points across the page; pixels across a portrait
const t = await session({ root, width: SIDE, height: SIDE, scale: 3 }), late = setTimeout(() => { console.error('too long'); t.close().then(() => process.exit(1)); }, 110000);
try {
  await t.goto(t.base + '?town=Sanur&skip=1&q=1.5');
  await t.until('!!window.__story?.stage?.ready && __story.settled', 60000);
  await t.run(`(async () => { const s = __story, C = await import(new URL('js/cast.js', location.href).href), crew = s.stage.crew || s.crew;
    // the beach that looks east: the sun of the day stands behind whoever takes the picture
    let best = null; for (let k = 0; k < 200 && !best; k++) { const z = s.s.z + (k % 2 ? k : -k) * 3; for (let x = s.s.x - 200; x < s.s.x + 900; x += 2) if (s.coast.covers(x, z) && s.coast.off(x, z) < 7 && s.coast.off(x, z) > 3) { if (![0, 8, 16].some(d => s.coast.pier(x + d, z))) best = [x, z]; break; } }
    if (!best) throw new Error('no sea'); const [X, Z] = best, H = Math.PI / 2; s.s.x = X; s.s.z = Z;
    const f = s.follow.bind(s); s.follow = function (...a) { f(...a); if (this.camAt) this.pose = { eye: this.camAt[0], target: this.camAt[1] }; };
    const big = [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0], st = document.createElement('style'); st.textContent = 'body *{visibility:hidden!important} .big3d{visibility:visible!important}'; document.head.append(st); big.classList.add('big3d');
    const draw = crew.frame.bind(crew); let set = null; crew.frame = (now, actors, eye) => draw(now, set ? [set] : actors, eye, []); window.__crew = crew;
    window.__pose = (id, bare) => { const hero = C.HEROES.find(h => h.id === id), tone = C.outfit({ who: id, style: hero.style }), T = tone.tall || 1, g = s.w.ground(X, Z); if (bare) tone.gear = null; crew.setPlayer(tone);
      set = { x: X, z: Z, heading: H + Math.PI + (hero.body === 'woman' ? -0.3 : 0.3), state: 'idle', t: 1, smile: 0.44, gaze: { x: X - 0.86, z: Z, eye: g + 1.62 * T } };
      const at = (f, y) => [X + Math.sin(H) * f, g + y, Z - Math.cos(H) * f]; s.camAt = [at(-0.86, 1.635 * T), at(0, 1.605 * T)]; s.w.redraw(); };
    s.mood = 'day'; s.paintSky(); return C.HEROES.map(h => h.id); })()`);
  fs.mkdirSync(out, { recursive: true });
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'portrait-'));
  for (const who of await t.run(`import(new URL('js/cast.js', location.href).href).then(C => C.HEROES.map(h => h.id))`)) for (const bare of [false, true]) {
    await t.run(`void __pose('${who}', ${bare})`); await t.sleep(250);
    await t.until('(() => { __story.w.redraw(); const p = __crew.list.find(p => p.person); return !!(p && p.body && p.near && p.body.crown && !__crew.sewing); })()', 20000); await t.sleep(1100);
    const png = path.join(box, `${who}${bare ? '-bare' : ''}.png`); await t.shot(png);
    const wide = Math.round(SIDE * 3 * 0.47), x = Math.round((SIDE * 3 - wide) / 2), y = Math.round((SIDE * 3 - wide) / 2 - SIDE * 3 * 0.045);
    execFileSync('cwebp', ['-quiet', '-q', '84', '-m', '6', '-crop', x, y, wide, wide, '-resize', KEEP, KEEP, png, '-o', path.join(out, path.basename(png, '.png') + '.webp')].map(String));
  }
  fs.rmSync(box, { recursive: true });
  for (const f of fs.readdirSync(out).sort()) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(1) + ' KB');
  if (t.errors.length) console.log(t.errors.slice(0, 3).join(' | '));
} catch (e) { console.error(String(e.stack || e).slice(0, 500)); process.exitCode = 1; } finally { clearTimeout(late); await t.close(); }
