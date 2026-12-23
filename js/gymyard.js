// Island Story: Sasana Karang, the open-air gym beside the market: where everything stands, who may use it, and from where.
// A made-up place: the ground is free in the map's data, the building and its name are not anyone's. Written in the hall's
// own frame (x along it, z towards the market, metres from its middle), told in the world's.

export const GYM = { x: -719.5, z: 217, yaw: -Math.PI / 2, name: 'Sasana Karang' };
const cos = Math.cos(GYM.yaw), sin = Math.sin(GYM.yaw);
export const at = (x, z) => [GYM.x + x * cos - z * sin, GYM.z + x * sin + z * cos];
const FRONT = GYM.yaw + Math.PI, BACK = GYM.yaw, SIDE = GYM.yaw - Math.PI / 2;                 // looking out, at the mirrors, along the racks
const spot = (x, z, face, more = {}) => { const [wx, wz] = at(x, z); return { x: wx, z: wz, face, ...more }; };

/// What one trains on. `ex`: what can be done there; `prop`: what the bar's rest place belongs to; `room`: how near one must stand.
export const STATIONS = [
  { id: 'run1', ex: ['run'], ...spot(-3.5, -3.4, FRONT, { y: 0.165 }), room: 1.5 },
  { id: 'run2', ex: ['run'], ...spot(-1.7, -3.4, FRONT, { y: 0.165 }), room: 1.5 },
  { id: 'pull', ex: ['pull'], ...spot(0.8, -3.7, BACK), room: 1.4 },
  { id: 'legs', ex: ['legs'], ...spot(3, -3.5, FRONT), room: 1.4 },
  { id: 'bench1', ex: ['bench'], ...spot(-1.5, 2.2, FRONT), room: 1.7 },
  { id: 'bench2', ex: ['bench'], ...spot(1.2, 2.2, FRONT), room: 1.7 },
  { id: 'dead', ex: ['dead'], ...spot(4.9, 1.5, FRONT), room: 1.4 },
  { id: 'bells1', ex: ['curl', 'press'], ...spot(-5.1, 0.9, FRONT), room: 1.1 },
  { id: 'bells2', ex: ['curl', 'press'], ...spot(-5.1, 2.9, FRONT), room: 1.1 },
  { id: 'mat1', ex: ['pushup', 'crunch', 'stretch'], ...spot(3.1, 4.05, FRONT), room: 1.3 },
  { id: 'mat2', ex: ['pushup', 'crunch', 'stretch'], ...spot(4.8, 4.05, FRONT), room: 1.1 },
  { id: 'mat3', ex: ['pushup', 'crunch', 'stretch'], ...spot(6.5, 4.05, FRONT), room: 1.1 },
];
export const stationOf = id => STATIONS.find(s => s.id === id);

/// The desk, the lockers and the bench one gets one's breath back on.
export const DESK = { x: at(-6.1, -1.45)[0], z: at(-6.1, -1.45)[1] }, LOCKERS = { x: at(6.1, -4.3)[0], z: at(6.1, -4.3)[1] };
export const SEATS = [spot(6.1, -2.9, FRONT, { seat: 0.45 }), spot(5.5, -2.9, FRONT, { seat: 0.45 })];

const prop = (model, x, z, face = FRONT, more = {}) => { const [wx, wz] = at(x, z); return { model, x: wx, z: wz, yaw: face + Math.PI, ...more }; };
export const GYM_PROPS = [
  { model: 'gym_tile', x: GYM.x, z: GYM.z, area: [12, 16], accent: '#ffffff' },
  { model: 'paving', x: GYM.x + 9, z: GYM.z + 1, area: [6, 4], accent: '#b98f70' },
  prop('gym_hall', 0, -3.3), prop('gym_desk', -6.1, -2.4), prop('gym_lockers', 6.1, -5.3), prop('gym_seat', 5.8, -2.9),
  prop('gym_treadmill', -3.5, -3.4), prop('gym_treadmill', -1.7, -3.4), prop('gym_pulley', 0.8, -3.7, BACK), prop('gym_legs', 3, -3.5),
  prop('gym_bench', -1.5, 2.2), prop('gym_bench', 1.2, 2.2), prop('gym_platform', 4.9, 1.6), prop('gym_plates', 3.1, 0.1), prop('gym_rack', -7.1, 1.9, SIDE + Math.PI),
  prop('gym_mats', 4.8, 4.95), prop('pot_plant', -7.5, 5.4), prop('pot_plant', 7.5, -0.3), prop('pot_plant', -4.4, -5.2),
];
export const GYM_CLEARING = [GYM.x, GYM.z, 11.5];
export const GYM_ROOF = { x: at(0, -3)[0], z: at(0, -3)[1], yaw: GYM.yaw, hw: 7.9, hd: 2.7, y: 2.75, top: 0.7 };

/// Where its people are: at the desk, on the machines, on the mats, or watching a set.
const train = (id, acts, more = {}) => { const s = stationOf(id); return { haunt: 'sasana', acts, x: s.x, z: s.z, face: s.face, gear: id, ...(s.y ? { y: s.y } : {}), ...more }; };
export const GYM_SPOTS = [
  { haunt: 'sasana', acts: ['sell', 'phone', 'drink'], ...spot(-6.1, -3.35, FRONT), fixed: true, who: ['gita'], me: 'Je tiens l’accueil', they: 'tient l’accueil' },
  train('run1', ['tread']), train('run2', ['tread']), train('pull', ['pulldown'], { seat: 0.53 }), train('legs', ['legs'], { seat: 0.56 }),
  train('bench1', ['bench'], { seat: 0.565 }), train('bench2', ['bench'], { seat: 0.565 }), train('dead', ['deadlift']), train('bells1', ['curl']), train('bells2', ['curl']),
  train('mat2', ['crunch'], { seat: 0.135 }), train('mat3', ['stretch'], { gear: 'mat3' }),
  ...SEATS.map(s => ({ haunt: 'sasana', acts: ['sit', 'drink', 'phone'], x: s.x, z: s.z, face: s.face, seat: s.seat })),
  { haunt: 'sasana', acts: ['watch', 'drink'], ...spot(-0.2, 4.6, FRONT + Math.PI) }, { haunt: 'sasana', acts: ['coach'], ...spot(-2.75, 0.7, FRONT + 0.75) },
  { haunt: 'sasana', acts: ['coach'], ...spot(3.3, 2.7, FRONT - 1.9) },
];
