# Slice B: surfaces

Pictures: [ground and walls, before and after](surfaces.jpg), [eight views, phone](before-after-phone.jpg),
[eight views, desktop](before-after-desktop.jpg).

## What changed
- Six painted pictures that repeat (grass, earth, sand, asphalt, plaster, brick paving), painted by code when first
  needed (`web/js/surfaces.js`): no file to download, nothing to license.
- Ground: blades and dry tufts in place of the square grid of the rice fields; grit and cracks on the road; grain and
  faint ripples on the sand; stains that hide the repeat. Manhole covers, puddles, fallen leaves and scraps of paper.
- Walls, roofs and the painted places: weathering, damp at the foot of walls.
- **Where**: the Island Story at every hour; the viewer only in the golden hour and the evening. The viewer by day
  is pixel-identical to before, so its streets stay flat there until the owner asks otherwise.

## Measured (headless Chrome, Apple M3; no real iPhone)
| | before | slice B |
|---|---|---|
| median frame, 8 phone views: day / golden / evening | 7.0 / 8.5 / 10.0 ms | 7.4 / 8.9 / 10.2 ms |
| median frame, 8 desktop views: day / golden / evening | 5.0 / 6.3 / 8.1 ms | 5.5 / 6.9 / 8.1 ms |
| frames a second while running through Canggu | 60 (p95 16.8 ms) | 60 (p95 16.7 ms) |
| WebGL memory, Island Story on a phone: day / evening | 67.1 / 102.8 MB | 71.1 / 106.8 MB |
| WebGL memory, Manhattan street on a phone: day / evening | 64.8 / 100.5 MB | 64.8 / 104.5 MB |
| draw calls | – | unchanged |
| painting the six pictures, once, on the main thread | – | about 0.12 s (more on a phone, not measured) |

## Against the references, what is still missing (most visible first)
1. The road at night has no pools of lamp light on it and the puddles are flat blobs: slice C.
2. No curbs, gutters or lane wear in the story; the paddy banks are still straight strips.
3. Leaves and scraps are flat marks: they have no height and no shade of their own.
4. Leaves of trees are still flat polygons (slice E), the evening sky is lavender (slice F).
5. The pictures are generated, not hand-painted: brush work is uniform and repeats can be found on large plains.
