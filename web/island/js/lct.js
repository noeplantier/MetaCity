// The crown of Haeundae LCT The Sharp's Landmark Tower, in Busan (landmark code 69, a surveyed part that the
// builder tags: tools/build_web_data.py, PART_SHAPES). OpenStreetMap has the shaft as one extrusion with a flat
// top, 411.6 m up. From photographs (no source gives the crown's figures) the top is a dark band of service
// floors under a screen whose upper edge sags in the middle and rises towards one end, a tall white blade at
// that end, and the aircraft light on the blade. Heights and widths are typical, not surveyed. The blade
// stands on the corner that looks south-south-west, where the photographs from Haeundae beach put it.
'use strict';

const LCT_BAND = 28;                 // metres from the top of the glass shaft to the roof
const LCT_FLOOR = 13.4;              // the lowest point of the screen's edge, under the roof
const LCT_SAG = 5;                   // how much higher than that the screen's edge stands at the ends
const LCT_TILT = 2.5;                // and how much higher again towards the blade
const LCT_BLADE = { wide: 7.5, thick: 2.6, reach: 1.5 };      // reach: how far under the roof its top ends

LANDMARKS[69] = function lctCrown(mesh, b, info) {
  const { rings, box, h } = b, y0 = b.minH || 0, ring = rings[0], start = h - LCT_BAND;
  const wall = WALL_MATERIAL[b.wallMaterial] ?? M.GLASS;
  info.flags = 0;
  for (const r of rings) mesh.walls(r, y0, start, wall, info);

  // the corner of the blade, and which way along the tower's long side the screen rises
  let corner = 0, far = -Infinity;
  ring.forEach((p, i) => { const s = -0.35 * p[0] + 0.94 * p[1]; if (s > far) { far = s; corner = i; } });
  const half = Math.max(box.len / 2, 1);
  const along = p => (p[0] - box.cx) * box.ux + (p[1] - box.cz) * box.uz;
  const way = along(ring[corner]) >= 0 ? 1 : -1;
  const edge = p => { const s = way * along(p) / half; return h - LCT_FLOOR + LCT_SAG * s * s + LCT_TILT * s; };

  // the screen: the shaft's outline carried up to a curved edge, in short pieces so that it follows the curve
  mesh.tint = [28, 40, 62];
  {
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], c = r[(i + 1) % r.length];
        const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
        if (l < 0.05) continue;
        const n = Math.max(1, Math.ceil(l / 5));
        for (let k = 0; k < n; k++) {
          const p = [a[0] + dx * k / n, a[1] + dz * k / n], q = [a[0] + dx * (k + 1) / n, a[1] + dz * (k + 1) / n];
          const tp = edge(p), tq = edge(q), m = l / n / 2;
          mesh.face([[q[0], start, q[1]], [p[0], start, p[1]], [p[0], tp, p[1]], [q[0], tq, q[1]]],
                    M.GLASS, info, [dz, 0, -dx], [[m, start - tq], [-m, start - tp], [-m, 0], [m, 0]]);
        }
      }
    }
  }
  mesh.tint = null;
  mesh.lid(rings, h - LCT_FLOOR - 0.3, M.FLAT, info);        // the roof, behind the screen

  // the blade: along the outline at the corner, a little inside it
  const n = ring.length, before = ring[(corner + n - 1) % n], after = ring[(corner + 1) % n], at = ring[corner];
  let tx = after[0] - before[0], tz = after[1] - before[1];
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl; tz /= tl;
  let nx = -tz, nz = tx;
  if (nx * (b.c[0] - at[0]) + nz * (b.c[1] - at[1]) < 0) { nx = -nx; nz = -nz; }
  const x = at[0] + nx * (LCT_BLADE.thick / 2 + 0.3), z = at[1] + nz * (LCT_BLADE.thick / 2 + 0.3);
  const top = h - LCT_BLADE.reach;
  mesh.tint = [238, 240, 243];
  mesh.box(x, z, LCT_BLADE.wide, LCT_BLADE.thick, start - 10, top, M.WALL, { ...info, style: STYLE.modernGlass }, tx, tz);
  mesh.tint = null;
  mesh.box(x, z, 0.7, 0.7, top, top + 1.7, M.BEACON, info, tx, tz);        // the aircraft light
};
