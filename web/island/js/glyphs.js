// Island Story: the small signs of the map, one set for the mini-map, the large map and its list. Strokes about (0, 0), six
// units each way; `glyph` draws one on a canvas, `glyphSvg` gives it as markup.
const D = {
  // what a shop sells
  shirt: 'M-3 -5L-6 -2.5L-4.5 0L-3 -1V5H3V-1L4.5 0L6 -2.5L3 -5L0 -3.5Z', basket: 'M-5 -1L-4 5H4L5 -1ZM-2.5 -1L0 -5L2.5 -1', board: 'M0 -6C3 -3 3 3 0 6C-3 3 -3 -3 0 -6ZM0 -5V5',
  scooter: 'M-4 3m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 3m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M-2 3H1L3.5 -4H5.5M-5 0H-1', bowl: 'M-6 0H6C6 4 3 6 0 6S-6 4 -6 0ZM-2 -2.5V-5M2 -2.5V-5', weights: 'M-6.5 -1.5V1.5M-4.5 -4V4M4.5 -4V4M6.5 -1.5V1.5M-4.5 0H4.5',
  till: 'M-6 -4H6V4H-6ZM0 -2a2 2 0 1 0 0 4a2 2 0 1 0 0 -4M-4 -2V-1.9M4 2V1.9',
  // places
  temple: 'M-5 5H5M-3.5 5V1H3.5V5M-5.5 1L0 -1.5L5.5 1M-3.8 -2L0 -4.2L3.8 -2M0 -4.2V-6', marche: 'M-5 -1L-4 5H4L5 -1ZM-2.5 -1L0 -5L2.5 -1', plage: 'M-6 -1.5C-4 -3.5 -2 -3.5 0 -1.5S4 .5 6 -1.5M-6 3C-4 1 -2 1 0 3S4 5 6 3',
  riziere: 'M0 6V-1M0 1.5C-4 1.5 -5 -1 -5 -3.5C-2 -3.5 0 -2 0 1.5M0 -1C0 -4 2 -6 5 -6C5 -3 3 -1 0 -1', banjar: 'M-6 -1L0 -5.5L6 -1ZM-4 -1V5M4 -1V5M-5.5 5H5.5', falaise: 'M-6 5H6L3 -4H.5L-1 0H-3Z', port: 'M0 -3V6M0 -3A1.6 1.6 0 1 0 0 -6.2A1.6 1.6 0 1 0 0 -3M-3 -.5H3M-5.5 1.5C-5 4.6 -2.6 6 0 6C2.6 6 5 4.6 5.5 1.5', patung: 'M-5 6H5M-3.500 6V3.500H3.500V6M-1.800 3.500V-.5L-4.500 -2.500M1.800 3.500V-.5L4.500 -4M-1.800 -.5H1.800M0 -2.200A1.700 1.700 0 1 0 0 -5.600A1.700 1.700 0 1 0 0 -2.200', parkir: 'M-3 6V-5.5H.8A3.3 3.3 0 0 1 .8 1.1H-3', rue: 'M-3.5 6L-1.5 -6M3.5 6L1.5 -6M0 4.5V2.5M0 .5V-1.500', route: 'M-5 0H4.5M.5 -4L4.5 0L.5 4',
  chambre: 'M-6 -4V5M-6 3H6V5M6 3V.5C6 -.5 5 -1 4 -1H-6M-3.6 -3.4H-1V-1', jeu: 'M-4.5 -4.5H4.5V4.5H-4.5ZM-2 -2V-1.9M2 2V2.1M0 0V.1',
  town: 'M-1 5.5V-5.5L-2.6 -2.5L-4 0L-5.5 5.5ZM1 5.5V-5.5L2.6 -2.5L4 0L5.5 5.5Z',
  // things to do
  pray: 'M0 5V.5M0 .5C-3 .5 -4.5 -1.5 -4.5 -4C-2 -4 0 -2.5 0 .5C0 -2.500 2 -4 4.5 -4C4.5 -1.5 3 .5 0 .5M-4 5H4', gamelan: 'M-6 -2H6V1H-6ZM-4.5 1V5M4.5 1V5M-2 -2V1M2 -2V1M3 -6L1 -2.500', rice: 'M0 6V-1M0 1.5C-4 1.5 -5 -1 -5 -3.5C-2 -3.5 0 -2 0 1.5M0 -1C0 -4 2 -6 5 -6C5 -3 3 -1 0 -1',
  kite: 'M0 -6L4.5 -1.5L0 3.5L-4.5 -1.5ZM-4.5 -1.5H4.5M0 3.5C-1.500 4.5 1.5 5.500 0 6.5', fish: 'M-6 0C-3 -4 2 -4 3.5 0C2 4 -3 4 -6 0M3.5 0L6.500 -3V3ZM-3.2 -.6V-.5', sit: 'M-5 1H5M-4 1V5M4 1V5M-5 -3.5H5M-4 -3.5V1M4 -3.5V1', pet: 'M0 .5C2.500 .5 4 3 3 4.500S1 4.500 0 4.500S-2 6 -3 4.500S-2.500 .5 0 .5M-4.500 -1V-1.500M-1.600 -3.500V-4.200M1.600 -3.500V-4.200M4.500 -1V-1.500', feed: 'M-4 5C-5 1 -3 -1 0 -1S5 1 4 5ZM0 -1V-5M0 -3L2.500 -5M0 -3L-2.500 -5',
  // people, and the way the player faces
  person: 'M0 -.8a2.500 2.500 0 1 0 0 -5a2.500 2.500 0 1 0 0 5M-4.700 5.500C-4.700 2.500 -2.500 1.200 0 1.200S4.700 2.500 4.700 5.500', dot: 'M0 0V.1',
};
for (const [kind, as] of Object.entries({ warung: 'bowl', surf: 'board', argent: 'till', sport: 'weights', boutique: 'basket' })) D[kind] = D[as];
const made = new Map(), pathOf = id => made.get(id) || made.set(id, new Path2D(D[id] || D.dot)).get(id);
export const GLYPHS = Object.keys(D);

/// Draws `id` at (x, y), `s` times its size, in strokes of `colour`.
export function glyph(ctx, id, x, y, s = 1, colour = '#fff6e6', wide = 1.6) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = colour; ctx.lineWidth = wide; ctx.lineJoin = ctx.lineCap = 'round';
  ctx.stroke(pathOf(id)); ctx.restore();
}
export const glyphSvg = id => `<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="${D[id] || D.dot}"/></svg>`;
