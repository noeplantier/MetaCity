// Island Story: things that always go together, whatever the town: a stall and what lies on it, the open-air gym, the two
// stools of a warung's table. A town's scene.json names one with an @ and says where (cities.js puts the pieces in place).
// None of it is surveyed: it is what such a place usually holds.

const turned = (x, z, yaw, u, v) => [x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)];

/// Pieces of scenery: (x, z, yaw, accent, town so far) → things to draw.
export const KITS = {
  /// A market stall, its three baskets on the table.
  stall(x, z, yaw, accent) {
    return [{ model: 'stall', x, z, yaw, accent }, ...['basket_banana', 'basket_rambutan', 'basket_mangosteen'].map((model, i) => {
      const [bx, bz] = turned(x, z, yaw, (i - 1) * 0.68, -0.35);
      return { model, x: bx, z: bz, y: 0.76, yaw: i * 2 };
    })];
  },
  gym: (x, z, yaw, accent, town) => town.gym.props,
};

/// Places to be: (haunt, town so far) → spots of lives.js.
export const POSTS = {
  /// The two stools of each table of the town's warung, looking at each other.
  stools: (haunt, town) => town.scene.props.filter(p => p.model === 'warung_table').flatMap(({ x, z, yaw }) => [1, -1].map(side => ({ haunt, acts: ['eat', 'drink', 'phone', 'sit'], seat: 0.465, face: side > 0 ? yaw : yaw + Math.PI,
    x: x + 0.1 * Math.cos(yaw) - side * 0.62 * Math.sin(yaw), z: z + 0.1 * Math.sin(yaw) + side * 0.62 * Math.cos(yaw) }))),
  gym: (haunt, town) => town.gym.spots,
  /// The seats of everything that has some (SEATS), among what stands within that haunt.
  seats: (haunt, town) => town.scene.props.filter((h => p => Math.hypot(p.x - h.x, p.z - h.z) < h.r)({ ...town.places[haunt], ...town.places[haunt].haunt })).flatMap(p => { const s = SEATS[p.model]; return s ? s.at.map(([u, v, du, dv]) => {
    const yaw = p.yaw || 0, [x, z] = turned(p.x, p.z, yaw, u, v), [fx, fz] = turned(0, 0, yaw, du, dv), low = s.low && town.scene.props.filter(q => LOW[q.model]).map(q => ({ q, d: Math.hypot(q.x - x, q.z - z) })).filter(q => q.d < 1.35).sort((a, b) => a.d - b.d)[0]?.q;
    return { haunt, acts: s.low && !low ? s.acts.filter(a => a !== 'eat') : s.acts, seat: s.seat, x, z, face: Math.atan2(fx, -fz), ...(s.top ? { top: s.top } : {}), ...(s.reach ? { reach: s.reach } : {}), ...(low ? { board: [low.x, low.z, LOW[low.model]] } : {}), ...(s.label ? { label: s.label } : {}), ...(s.pose ? { pose: s.pose } : {}), ...(s.back ? { back: s.back } : {}), ...(s.rest ? { rest: true } : {}) };
  }) : []; }),
};

/// Where one sits on a piece of furniture: [along its x, along its z, the way one looks (x, z)], how high; `top`: the height of
/// the table or counter it goes with, `reach`: how far ahead a plate is set down; `low`: the low table nearby is the one used;
/// `back`: how far one leans back in it, in radians.
const AT = ['eat', 'drink', 'phone', 'sit'];
const SEATS = {
  table_slab: { seat: 0.465, top: 0.745, acts: [...AT, 'code'], at: [[-0.42, 0.64, 0, -1], [0.42, 0.64, 0, -1], [-0.42, -0.64, 0, 1], [0.42, -0.64, 0, 1]] },
  table_hull: { seat: 0.465, top: 0.64, reach: 0.6, acts: AT, label: 'Sit down at the boat', at: [[-1, 0.915, 0, -1], [0.15, 0.915, 0, -1], [1.25, 0.915, 0, -1], [-1, -0.915, 0, 1], [0.15, -0.915, 0, 1], [1.25, -0.915, 0, 1]] },
  chair_beach: { seat: 0.28, back: 0.4, low: true, acts: [...AT, 'sea'], label: 'Sit facing the sea', at: [[0, 0.02, 0, 1]] },
  chair_camp: { seat: 0.36, back: 0.25, low: true, acts: [...AT, 'sea'], label: 'Pull up a chair', at: [[0, 0, 0, 1]] },
  chair_fold: { seat: 0.34, back: 0.3, low: true, acts: [...AT, 'sea'], label: 'Pull up a chair', at: [[0, 0.02, 0, 1]] },
  chair_deck: { seat: 0.3, back: 0.42, low: true, acts: [...AT, 'sea'], label: 'Lean back in the blue chair', at: [[0, 0.02, 0, 1]] },
  chair_teak: { seat: 0.44, back: 0.12, low: true, acts: [...AT, 'code'], label: 'Pull up a chair', at: [[0, 0.02, 0, 1]] },
  hammock_net: { seat: 0.5, back: 0.5, rest: true, acts: ['sit', 'phone', 'sea'], label: 'Lie down in the hammock', at: [[0.1, 0.05, 0, 1]] },
  stool_dark: { seat: 0.75, top: 1.045, reach: 0.72, acts: AT, label: 'Sit down at the bar', at: [[0, 0, 0, 1]] },
  stump_painted: { seat: 0.465, acts: ['sit', 'drink', 'phone', 'watch'], pose: 'sit', at: [[0, 0, 0, 1]] },
  seat_row: { seat: 0.42, acts: ['sit', 'phone', 'watch', 'drink'], at: [[-0.84, 0.03, 0, 1], [-0.28, 0.03, 0, 1], [0.28, 0.03, 0, 1], [0.84, 0.03, 0, 1]] },
  bench_bamboo: { seat: 0.41, acts: ['sit', 'phone', 'drink', 'sea'], at: [[-0.6, 0.04, 0, 1], [0.1, 0.04, 0, 1], [0.7, 0.04, 0, 1]] },
  stool_stump: { seat: 0.465, acts: ['sit', 'drink', 'phone', 'watch'], pose: 'sit', at: [[0, 0, 0, 1]] },
};
const LOW = { table_mosaic: 0.5, table_hole: 0.5, table_painted: 0.5, table_terracotta: 0.5, table_tiles: 0.5, table_round: 0.47, table_faces: 0.6, table_maze: 0.62, table_teak: 0.71 }, BROAD = 0.43;            // how broad those are, from the middle
export const TOP = 0.745;                                     // metres: the top of a warung's tables
/// Whether one has a table before one there: its height, or null (a stool by a seller, a chair on the sand).
export const tableAt = s => s.top ?? (s.seat === 0.465 && !s.pose && !s.board && s.acts.includes('eat') ? TOP : null);
/// Where what one is served stands, seen from the seat: the dish straight ahead, the drink on the right of it; beside a beach
/// chair, on the near side of its low table. { x, z, up: above the ground, left: it is the left hand that is nearer }.
export function servedAt({ x, z, face, reach = 0.43, board, top = TOP }, drink) {
  const on = (px, pz, ahead, right) => ({ x: px + Math.sin(face) * ahead + Math.cos(face) * right, z: pz - Math.cos(face) * ahead + Math.sin(face) * right });
  if (!board) return { ...(drink ? on(x, z, reach + 0.07, 0.24) : on(x, z, reach, 0.02)), up: top, left: false };
  const right = (board[0] - x) * Math.cos(face) + (board[1] - z) * Math.sin(face), side = Math.sign(right) || 1;
  return { ...on(board[0], board[1], drink ? 0.12 : -0.14, -side * (BROAD - (drink ? 0.12 : 0.19))), up: board[2], left: right < 0 };
}
