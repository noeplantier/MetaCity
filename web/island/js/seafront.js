// Island Story: how a town furnishes its seafront. The district lays the same beach everywhere (bali.js): parasols, boards for
// hire, surfers, small boats. `beach` in city.json says which of these a town has not, and how many of the parasols it keeps.
// `rows` in scene.json are things the town sets out itself along a line, as one plants the trees of a promenade or draws the
// boats up side by side: it gives the line, how far apart and which way they look; each comes out a little different, always
// the same. tidy.js places them, and leaves out those that would stand in a house, on a way or in one another. `lines` are the
// ways it names, such as the promenade: rows follow them, and so do those who ride or run there (promenade.js).

/// Plants a row may be of, by the numbers of the district's own trees (worker.js).
export const PLANTS = { waru: 0, ketapang: 6, kelapa: 7, kamboja: 4, sepatu: 5, pisang: 3 };
/// Things whose bow is at their own -z; all the others look along their +z.
const BOW = new Set(['jukung', 'jukung_beached']);

const chance = (x, z, n) => { const v = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
const between = ([a, b], t) => a + (b - a) * t;

/// The district's things without those the town's beach has not, and with its share of the parasols.
export function thinned(props, { none = [], shade = 1 } = {}) {
  const out = { ...props };
  for (const name of none) delete out[name];
  if (shade < 1 && out.shade) {
    const kept = [];
    for (let i = 0; i < out.shade.length; i += 7) if (chance(out.shade[i], out.shade[i + 2], 1) < shade) kept.push(...out.shade.subarray(i, i + 7));
    out.shade = new Float32Array(kept);
  }
  return out;
}

/// The part of a line between `from` and `to` metres along it.
export function stretch(line, [from, to] = [0, Infinity]) {
  const out = [];
  for (let i = 1, s = 0; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], long = Math.hypot(bx - ax, bz - az), a = Math.max(0, (from - s) / long), b = Math.min(1, (to - s) / long);
    s += long; if (a >= b) continue;
    if (!out.length) out.push([ax + (bx - ax) * a, az + (bz - az) * a]);
    out.push([ax + (bx - ax) * b, az + (bz - az) * b]);
  }
  return out;
}

/// Every thing of the `rows`, where it would stand: { model or plant, x, z, yaw, scale, accent, room, afloat }.
/// A row: `what`, a model, a plant, or several to take turns; `along`, a line or the name of one of `lines`, and `span`, the metres
/// of it from and to; `every`, metres between two; `aside`, how far
/// to the right of the line, from and to (to the left when negative); `turn`, which way they look, against the way the line
/// goes; `loose`, 0 to 1, how untidy; `gaps`, 0 to 1, how many are missing; `size`; `paint`, colours; `room`; `y`; `afloat`, moored out on the water;
/// `over`, it stands there whatever is there, as the rocks do on either side of a path.
export function setOut(rows = [], lines = {}) {
  const out = [];
  for (const { what, along: way, span, every, aside = [0, 0], turn = 0, loose = 0, gaps = 0, size = [1, 1], paint = null, room = 0.7, afloat = false, over = false, y = 0 } of rows) {
    const kinds = [].concat(what), along = stretch(typeof way === 'string' ? lines[way] : way, span);
    for (let i = 1, left = every / 2, n = 0; i < along.length; i++) {
      const [ax, az] = along[i - 1], [bx, bz] = along[i], long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
      for (; left < long; left += every, n++) {
        const px = ax + dx * left, pz = az + dz * left, dice = k => chance(px, pz, k), slide = (dice(3) - 0.5) * every * loose, off = between(aside, dice(2)), kind = kinds[n % kinds.length];
        if (dice(1) < gaps) continue;
        const heading = Math.atan2(dx, -dz) + turn + (dice(4) - 0.5) * loose * 1.1, plant = PLANTS[kind];
        out.push({ ...(plant === undefined ? { model: kind } : { plant }), x: px + dx * slide - dz * off, z: pz + dz * slide + dx * off, yaw: plant !== undefined ? dice(5) * Math.PI * 2 : BOW.has(kind) ? heading : heading + Math.PI,
          scale: between(size, dice(6)), ...(paint ? { accent: paint[Math.floor(dice(7) * paint.length)] } : {}), ...(afloat ? { afloat } : {}), ...(over ? { over } : {}), ...(y ? { y } : {}), room });
      }
      left -= long;
    }
  }
  return out;
}

/// What is wrong with a town's `beach`, `lines` and `rows`, as sentences.
export function checkFront(beach, rows = [], lines = {}) {
  const bad = [], path = l => Array.isArray(l) && l.length > 1 && l.every((p, k) => p.length === 2 && p.every(number) && (!k || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) > 0.1)), number = v => typeof v === 'number' && Number.isFinite(v), pair = v => v === undefined || v?.length === 2 && v.every(number) && v[0] <= v[1];
  if (beach && !((beach.none || []).every(n => typeof n === 'string') && (beach.shade === undefined || beach.shade >= 0 && beach.shade <= 1))) bad.push('city: the beach says what it has not, and its share of the parasols');
  for (const [name, line] of Object.entries(lines)) if (!path(line)) bad.push(`scene: the line ${name} has two points at least, each away from the last`);
  rows.forEach((r, i) => {
    const ok = [].concat(r.what || []).length && path(typeof r.along === 'string' ? lines[r.along] : r.along) && r.every > 0.2
      && pair(r.span) && pair(r.aside) && pair(r.size) && ['turn', 'loose', 'gaps', 'room', 'y'].every(k => r[k] === undefined || number(r[k])) && (r.paint === undefined || r.paint.length && r.paint.every(c => /^#[0-9a-f]{6}$/i.test(c)));
    if (!ok) bad.push(`scene: row ${i} (${[].concat(r.what || '?')}) has something to set out, a line, a spacing`);
  });
  return bad;
}
