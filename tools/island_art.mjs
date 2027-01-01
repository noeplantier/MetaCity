#!/usr/bin/env node
// Island Story: draws the mark, the title and the opening scene, and writes them where they are used, between the comments
// “art: …” of web/island/index.html; and, with `icons`, the four pictures of the home screen (headless Chrome).
//   node tools/island_art.mjs [web/island] [icons]
// The mark is a candi bentar, the split gate at the entrance of a Balinese temple: its two halves are the M of MetaCity, and
// between them stand Mount Agung and the sun. Original drawings, made of the numbers below; no font, no picture, no trace.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'web/island'), page = path.join(root, 'index.html'), n = v => +v.toFixed(1);
const path_ = pts => 'M' + pts.map(p => p.map(n).join(' ')).join('L') + 'z';

/// Half a gate as an outline: `at` its flat side, `way` outwards (-1 left), standing on `foot`, `tiers` steps of [half width, height]
/// from the ground up; at every step the corner turns up like the stone ears of the real ones.
function half(at, way, foot, tiers, ear, tip) {
  const pts = [[at, foot]], out = w => at + way * w; let y = foot;
  tiers.forEach(([w, h], i) => { pts.push([out(w), y]); y -= h; const next = tiers[i + 1]?.[0] ?? tip[0]; pts.push([out(w), y], [out(w + ear * 0.55), y - ear], [out(w - ear * 0.6), y - ear * 0.45], [out(next), y - ear * 0.45]); y -= ear * 0.45; });
  pts.push([out(tip[0]), y], [out(tip[0] * 0.55), y - tip[1] * 0.55], [at, y - tip[1]]);
  return pts;
}

// ---------------------------------------------------------------------------------------------------------------- the mark
const GATE = [[9.6, 2.4], [7.7, 4.1], [8.6, 1.15], [6, 3.1], [6.9, 1.05], [4.4, 2.5], [5.2, 0.95], [2.8, 1.9], [3.5, 0.8]];
const gate = (at, way) => path_(half(at, way, 25.2, GATE, 0.5, [1.7, 3.4]));
const mark = `<symbol id="mc-mark" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8.5" fill="url(#mc-sky)" stroke="none"/>
      <circle cx="16" cy="13.2" r="2.7" fill="#ffe08a" stroke="none"/>
      <path d="M11.500 25.200L15.300 17.300q0.700-0.900 1.400 0L20.500 25.200z" fill="#5b2350" stroke="none"/>
      <path d="${gate(12.4, -1)}${gate(19.6, 1)}" fill="#fff6e4" stroke="none"/>
      <path d="M3.200 28q2.130-1.500 4.270 0t4.270 0 4.270 0 4.270 0 4.270 0 4.270 0" fill="none" stroke="#fff6e4" stroke-width="1.300" stroke-linecap="round"/>
    </symbol>`.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1');
const sky = `<linearGradient id="mc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f7a"/><stop offset="0.45" stop-color="#c4486f"/><stop offset="0.8" stop-color="#ff8a5c"/><stop offset="1" stop-color="#f7a65a"/></linearGradient>`;

// --------------------------------------------------------------------------------------------------------------- the title
/// Each letter in a box 24 high: its strokes, its width. The A has no bar: the sun hangs in it.
const LETTERS = { M: ['M0 24V0L10 14 20 0V24', 20], E: ['M14 0H0V24H14M0 11.6H11.5', 14], T: ['M0 0H17M8.500 0V24', 17], A: ['M0 24L10 0 20 24', 20], C: ['M18.500 4.200A12 12 0 1 0 18.500 19.800', 19], I: ['M0 0V24', 0], Y: ['M0 0L8.500 12 17 0M8.500 12V24', 17] };
let x = 2.5; const word = [...'METACITY'].map(c => { const [d, w] = LETTERS[c], part = `<path transform="translate(${n(x)} 3)" d="${d.replace(/(\.\d)00/g, '$1')}"/>${c === 'A' ? `<circle cx="${n(x + 10)}" cy="20.500" r="2.500" fill="#ffd36b" stroke="none"/>`.replace(/(\.\d)00/g, '$1') : ''}`; x += w + 8.5; return part; }).join('');
const title = `<svg class="word" viewBox="0 0 ${n(x - 8.5 + 2.5)} 30" role="img" aria-label="MetaCity" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${word}</svg>`;

// --------------------------------------------------------------------------------------------------------------- the scene
// 1200 by 920, the middle 425 of it on a telephone held upright. The sky and the sun are not here: they are the page's (app.css).
const wave = (y, amp, step, from = 0, to = 1200, phase = 0) => { let d = `M${from} ${n(y + amp * Math.sin(phase))}`; for (let u = from + step; u <= to; u += step) d += `L${u} ${n(y + amp * Math.sin(u / step * 0.9 + phase) + amp * 0.6 * Math.sin(u / step * 0.37 + phase * 2))}`; return d; };
const agung = 'M250 612C372 596 452 552 520 470C545 440 566 410 583 388L592 380 603 385 612 378 624 390C648 420 668 452 700 486C768 556 850 598 960 612z';
const lit = 'M592 380L603 385 612 378 624 390C648 420 668 452 700 486C740 527 790 560 840 582C770 566 722 548 690 520C650 486 632 440 612 412 604 402 598 390 592 380z';
const TIERS = [[118, 34], [98, 74], [108, 13], [84, 40], [90, 9], [68, 34], [74, 8], [53, 29], [58, 7], [39, 24], [44, 6], [27, 19], [31, 5]];
const HALVES = [[546, -1], [654, 1]], stone = HALVES.map(([at, way]) => path_(half(at, way, 706, TIERS, 7, [18, 40]))).join('');
/// The courses of stone, a door-guard's niche and the carved flames on each half: thin light lines.
const carved = HALVES.map(([at, way]) => { let y = 706, d = ''; const o = w => n(at + way * w);
  TIERS.forEach(([w, h], i) => { y -= h; if (i % 2 === 0) d += `M${o(6)} ${n(y + 5)}H${o(w - 5)}`; else d += `M${o(w * 0.24)} ${n(y + h - 7)}V${n(y + 7)}M${o(w * 0.72)} ${n(y + h - 7)}V${n(y + 7)}M${o(w * 0.36)} ${n(y + h * 0.62)}q${n(way * w * 0.13)} ${n(-h * 0.42)} ${n(way * w * 0.25)} 0`; y -= 3.2; });
  return d; }).join('');
const edge = HALVES.map(([at, way]) => `M${at} 704V${n(half(at, way, 706, TIERS, 7, [18, 40]).at(-1)[1] + 3)}`).join('');
const steps = [0, 1, 2, 3, 4, 5].map(k => { const y = 706 + k * 11, w = 74 + k * 9; return `<path d="M${600 - w} ${y}H${600 + w}V${y + 12}H${600 - w}z" fill="${['#8a4152', '#6f3148'][k % 2]}"/>`; }).join('');
/// A penjor: a bent bamboo hung with young palm leaves, a woven ornament at its end.
const penjor = (foot, way) => { const p = t => { const a = (1 - t) ** 3, b = 3 * t * (1 - t) ** 2, c = 3 * t * t * (1 - t), d = t ** 3, X = [0, 2, 8, 70], Y = [770, 500, 250, 300]; return [foot + way * (a * X[0] + b * X[1] + c * X[2] + d * X[3]), a * Y[0] + b * Y[1] + c * Y[2] + d * Y[3]]; };
  let pole = 'M' + p(0).map(n), leaves = ''; for (let t = 0.05; t <= 1.001; t += 0.05) pole += 'L' + p(t).map(n).join(' ');
  for (let t = 0.3; t < 0.99; t += 0.035) { const [a, b] = p(t), l = 13 + 9 * Math.sin(t * 9); leaves += `M${n(a)} ${n(b)}q${n(way * 7)} ${n(l * 0.4)} ${n(way * 4)} ${n(l)}M${n(a)} ${n(b)}q${n(-way * 8)} ${n(l * 0.3)} ${n(-way * 9)} ${n(l * 0.85)}`; }
  const [a, b] = p(1); return `<path d="${pole}" stroke="#3b1c3c" stroke-width="4"/><path d="${leaves}" stroke="#e8b25a" stroke-width="2"/><path d="M${n(a)} ${n(b)}v16m-8 5l8-7 8 7-8 9zM${n(a)} ${n(b + 30)}v26m-6-24l-3 20m15-20l3 20" stroke="#ffd98a" stroke-width="2"/>`; };
/// A coconut palm: a leaning trunk and a crown of fronds.
const palm = (px, py, h, lean, k = 1) => { const tx = px + lean, ty = py - h; let f = ''; for (let i = 0; i < 9; i++) { const a = -0.25 + i / 8 * (Math.PI + 0.5), r = (56 + 12 * Math.sin(i * 2.3)) * k, ex = tx - Math.cos(a) * r, ey = ty - Math.sin(a) * r * 0.55 + r * 0.42; f += `M${n(tx)} ${n(ty)}Q${n(tx - Math.cos(a) * r * 0.62)} ${n(ty - Math.sin(a) * r * 0.86 - 8 * k)} ${n(ex)} ${n(ey)}Q${n(tx - Math.cos(a) * r * 0.5)} ${n(ty - Math.sin(a) * r * 0.5)} ${n(tx)} ${n(ty)}z`; }
  return `<path d="M${px - 5 * k} ${py}Q${n(px + lean * 0.2)} ${n(py - h * 0.55)} ${n(tx - 2 * k)} ${ty}L${n(tx + 2 * k)} ${ty}Q${n(px + lean * 0.2 + 8 * k)} ${n(py - h * 0.5)} ${px + 6 * k} ${py}z"/><path d="${f}"/>`; };
/// Rice terraces: each bank dark, each sheet of water keeping the sky.
const terrace = (y, k) => `<path d="${wave(y, 7 - k, 60, 0, 1200, k * 1.7)}V920H0z" fill="${['#31204a', '#2a1c42', '#21173a', '#191231'][k]}"/><path d="${wave(y + 5, 7 - k, 60, 0, 1200, k * 1.7)}" stroke="${['#e58a72', '#c9728a', '#8d62a0', '#5f5590'][k]}" stroke-width="${3 + k}" opacity="${0.75 - k * 0.12}" fill="none"/>`;
const glitter = Array.from({ length: 26 }, (_, i) => { const y = 617 + i % 7 * 6.3, w = 8 + (i * 37 % 34), a = 600 + ((i * 97) % 260 - 130) * (0.35 + (i % 7) * 0.12); return `M${n(a)} ${n(y)}h${w}`; }).join('');
const boat = (bx, by, k) => `<g transform="translate(${bx} ${by}) scale(${k})"><path d="M-26 0q26 9 54-3l5-6q-6 5-14 5h-34q-10 0-15-4z" fill="#2a1638"/><path d="M-3-3L4-47 27-14z" fill="#ffcf8f"/><path d="M-3-3L4-47 27-14" fill="none" stroke="#2a1638" stroke-width="1.6"/><path d="M-22 5h46" stroke="#2a1638" stroke-width="1.8"/></g>`;
const scene = `<svg class="scene" viewBox="0 0 1200 920" preserveAspectRatio="xMidYMax slice" aria-hidden="true" fill="none" stroke="none">
      <linearGradient id="mc-mount" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3468"/><stop offset="0.7" stop-color="#96507a"/><stop offset="1" stop-color="#d07a7c"/></linearGradient>
      <linearGradient id="mc-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2a07a"/><stop offset="1" stop-color="#6d4a86"/></linearGradient>
      <linearGradient id="mc-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b2f4b"/><stop offset="1" stop-color="#2f1738"/></linearGradient>
      <path d="${agung}" fill="url(#mc-mount)"/><path d="${lit}" fill="#ffb27d" opacity="0.4"/>
      <path d="M0 612H1200V676H0z" fill="url(#mc-sea)"/><path d="${glitter}" stroke="#ffe3ab" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>${boat(330, 634, 0.8)}${boat(905, 646, 1.1)}
      ${terrace(664, 0)}${terrace(700, 1)}
      <g fill="#241539">${palm(196, 716, 250, 34, 1.25)}${palm(262, 722, 176, -26)}${palm(1010, 716, 268, -38, 1.3)}${palm(938, 724, 168, 22)}${palm(70, 730, 200, 20, 1.1)}${palm(1140, 730, 214, -16, 1.15)}</g>
      ${penjor(405, 1)}${penjor(795, -1)}
      <path d="${stone}" fill="url(#mc-stone)" stroke="#f0a184" stroke-width="1.7" stroke-linejoin="round"/><path d="${carved}" stroke="#d8806c" stroke-width="2" opacity="0.62"/><path d="${edge}" stroke="#ffc987" stroke-width="2.6" opacity="0.9"/>
      ${steps}${terrace(764, 3)}
    </svg>`;

// ------------------------------------------------------------------------------------------------------- where they are written
let html = fs.readFileSync(page, 'utf8');
for (const [name, text] of [['mark', `${sky}\n    ${mark}`], ['title', title], ['scene', scene]]) {
  const cut = new RegExp(`(<!-- art: ${name} -->)[\\s\\S]*?(<!-- /art -->)`); if (!cut.test(html)) throw new Error('no place for the ' + name);
  html = html.replace(cut, (_, a, b) => `${a}\n    ${text}\n    ${b}`);
}
fs.writeFileSync(page, html); console.log('index.html', (html.length / 1024).toFixed(1) + ' KB; the scene', (scene.length / 1024).toFixed(1) + ' KB');

if (process.argv.includes('icons')) {
  const { session } = await import('./story-lib.mjs'), t = await session({ root, width: 512, height: 512, scale: 1 }), tile = mark.replace(/rx="8.5"/, 'rx="0"').replace('<symbol id="mc-mark"', '<svg xmlns="http://www.w3.org/2000/svg" id="big"').replace('</symbol>', `${sky}</svg>`);
  try {
    // a home screen rounds the corners itself; a maskable one may be cut to a circle, so its gate is smaller and the sky goes on round it
    const draw = (size, safe) => t.run(`document.documentElement.innerHTML = '<body style="margin:0;background:#c4486f">' + ${JSON.stringify(tile)} + '</body>'; (() => { const g = document.getElementById('big'); g.setAttribute('viewBox', '${safe ? '-5 -5.6 42 42' : '0 0 32 32'}'); g.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh'; const r = g.querySelector('rect'); if (${safe}) { r.setAttribute('x', -5); r.setAttribute('y', -5.6); r.setAttribute('width', 42); r.setAttribute('height', 42); } })(), 1`);
    const { execFileSync } = await import('node:child_process'), icons = path.join(root, 'icons'), big = path.join(icons, 'icon-512.png');
    await t.goto(t.base + 'manifest.webmanifest'); await draw(512, true); await t.shot(path.join(icons, 'icon-maskable-512.png')); await draw(512, false); await t.shot(big);
    for (const [size, name] of [[192, 'icon-192.png'], [180, 'icon-180.png'], [512, 'icon-maskable-512.png'], [512, 'icon-512.png']]) execFileSync('sips', ['-z', size, size, name.includes('mask') ? path.join(icons, name) : big, '--out', path.join(icons, name)].map(String), { stdio: 'ignore' });
    // the app of its own wants one large square, without transparency and without rounded corners (IslandStory/)
    const app = path.join(root, '../../IslandStory/App/Assets.xcassets/AppIcon.appiconset'); if (fs.existsSync(app)) { await t.send('Emulation.setDeviceMetricsOverride', { width: 512, height: 512, deviceScaleFactor: 2, mobile: false }); await draw(512, false); await t.shot(path.join(app, 'icon-1024.png')); }
    console.log(fs.readdirSync(icons).map(f => `${f} ${(fs.statSync(path.join(icons, f)).size / 1024).toFixed(0)} KB`).join(', '));
  } finally { await t.close(); }
}
