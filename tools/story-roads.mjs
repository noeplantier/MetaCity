// node tools/story-roads.mjs [web/island] [Canggu] [scooter,car]: drives every street of a town from end to end, in the page
// but without drawing it, and says where a vehicle is stopped though nothing one sees stands there, or at all.
// The driver keeps to the left as people do in Bali, looks ahead, steers for that point, and goes round what stands on the
// side of the street and backs up when a bend is too tight; a street that nobody can get through is a stop
// (on a footpath, under a house for instance, it is only told). What moves is left out.
import path from 'node:path';
import { session } from './story-lib.mjs';

const [root = 'web/island', town = 'Canggu', types = 'scooter,car'] = process.argv.slice(2);
const t = await session({ root: path.resolve(root), mobile: true }); let bad = 0;
try {
  await t.goto(t.base + `?town=${town}&skip=1`); await t.until('!!window.__story?.stage?.ready && __story.settled && !!__story.lives', 60000);
  for (const type of types.split(',')) {
    const out = JSON.parse(await t.run(`(async () => {
      const { advance, machine, outline, TYPES } = await import('./js/drive.js'), { WIDTH } = await import('./js/traffic.js'), s = __story, d = s.drive, { area } = s.town, k = TYPES['${type}'], half = k.half;
      const inside = p => p[0] > area.minX && p[0] < area.maxX && p[1] > area.minZ && p[1] < area.maxZ, stops = []; let metres = 0, streets = 0, hits = 0, barred = 0, footpaths = 0, longest = 0;
      const env = { ...d.env, limit: () => Infinity, hits: d.wheels && ((m, x, z, h) => d.wheels.hits(x, z, h, k.lean ? [half[0], half[1] * 0.72] : half, []))}; d.rolling = [];
      const until = performance.now() + 70000;
      for (const p of s.w.traffic.paths) {
        const wide = WIDTH[p.kind] || 0; if (p.kind === 10 || p.lift || p.length < 12 || !(wide > 0) || !p.points.some(inside)) continue;
        if (wide < half[1] * 2 + 0.6) continue;
        if (performance.now() > until) { stops.push(['time']); break; }
        streets++; metres += p.length; const left = -Math.min(wide / 4, Math.max(0, wide / 2 - half[1] - 0.35)), ways = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, 3.2, 4, 4.8, 5.6, 6.4, 7.2].map(e => left + e).filter(e => Math.abs(e) <= wide / 2 - half[1] * 0.6); let side = left;       // to the left of the line, or as far as the street lets it
        const at = (q, off = side) => { q = Math.max(0, Math.min(p.length - 0.01, q)); let i = 1; while (i < p.points.length - 1 && p.at[i] < q) i++; const a = p.points[i - 1], b = p.points[i], l = p.at[i] - p.at[i - 1] || 1, f = (q - p.at[i - 1]) / l, hx = (b[0] - a[0]) / l, hz = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * f - hz * off, a[1] + (b[1] - a[1]) * f + hx * off, Math.atan2(hx, -hz)]; };
        const shut = (q, off) => { const [x, z, h] = at(q, off); if (d.wheels) return d.wheels.hits(x, z, h, [half[0], half[1] + 0.12], []).length > 0; return outline('${type}', x, z, h).some(o => env.solid(o[0], o[1])); };
        const pick = q => { let best = null, least = Infinity; for (const e of ways) { let c = Math.abs(e - side) * 0.5 + Math.abs(e - left) * 0.4; if (c >= least) continue; for (const g of [0, 1, 2.5, 4, 5.5, 7, 9]) if (q + g < p.length && shut(q + g, e)) { c += 30 / (0.5 + g); if (c >= least) break; } if (c < least) { least = c; best = e; } } return best ?? side; };
        side = pick(half[0] + 0.5); const m = Object.assign(machine('${type}', ...at(half[0] + 0.5)), { v: 3 }); let q = half[0] + 0.5, slow = 0, go = side, back = 0, tries = 0;
        for (let n = 0; q < p.length - half[0] - 1 && n < 60 * 600; n++) {
          if (n % 20 === 0) go = pick(q); side += Math.max(-0.03, Math.min(0.03, go - side)); let best = Infinity; for (let g = q; g < q + 3; g += 0.25) { const c = at(g), e = Math.hypot(c[0] - m.x, c[1] - m.z); if (e < best) { best = e; if (g > q) q = g; } }
          const look = 2.2 + Math.abs(m.v) * 0.55, [ax, az] = at(q + look), dx = ax - m.x, dz = az - m.z, a = Math.atan2(Math.sin(Math.atan2(dx, -dz) - m.h), Math.cos(Math.atan2(dx, -dz) - m.h)), steer = Math.atan(2 * (k.base || 1.22) * Math.sin(a) / look), most = k.steer / (1 + (m.v / k.ease) ** 2);
          let want = Math.abs(go - side) > 0.4 ? 3.5 : 9; for (let g = 2; g < 16; g += 2) { const u = at(q + g)[2] - at(q + g + 2)[2], b = Math.abs(Math.atan2(Math.sin(u), Math.cos(u))); if (b > 0.12) want = Math.min(want, Math.max(1.8, Math.sqrt(2 / (b / 2)) + g * 0.35)); }
          const was = q; if (back > 0) back--; advance(m, 1 / 60, back > 30 ? { go: -1, turn: -Math.sign(steer || 1) * (tries % 2 ? 1 : 0.3) } : { go: m.v < want ? 1 : m.v > want + 1 ? -1 : 0, turn: steer / most }, env); if (m.hit > 0.5) hits++; m.struck = null; m.fuel = 5;
          slow = !back && m.v < 0.4 ? slow + 1 : 0; longest = Math.max(longest, slow / 60);
          if (slow > 40 && !back && tries < 4) { back = 110; tries++; slow = 0; }       // as one does: back a little, and round
          if (slow > 90 || best > 6) { const c = d.wheels ? d.wheels.hits(m.x + Math.sin(m.h) * 0.3, m.z - Math.cos(m.h) * 0.3, m.h, half, []) : []; stops.push([Math.round(m.x), Math.round(m.z), p.kind, wide, best > 6 ? 'lost' : c.map(h => h.what + (h.o.r ? ' r' + h.o.r.toFixed(2) : ' ' + h.o.b.l.toFixed(1) + 'x' + h.o.b.w.toFixed(2))).join('+') || 'nothing seen']); if (!p.kind) footpaths++; q += 7; Object.assign(m, machine('${type}', ...at(q))); slow = tries = back = 0; }
        }
        if (d.bars) for (let q = 2; q < p.length; q += 2) { const why = d.bars(...at(q)); if (why && why !== 'edge') { barred++; if (barred < 12) stops.push([...at(q).slice(0, 2).map(Math.round), p.kind, wide, 'barred: ' + why]); } }
      }
      return JSON.stringify({ streets, km: +(metres / 1000).toFixed(1), stops, hits, barred, footpaths });
    })()`));
    console.log(type, `${out.streets} streets, ${out.km} km, stopped ${out.stops.length - out.footpaths} times on a street and ${out.footpaths} on a footpath, ${out.hits} knocks, ${out.barred} places barred`); for (const s of out.stops.slice(0, 40)) console.log('  ', s.join(' ')); bad += out.stops.length - out.footpaths;
  }
  if (t.errors.length) console.log('errors', t.errors.slice(0, 3));
} finally { await t.close(); }
process.exitCode = bad ? 1 : 0;
