// Island Story: an open-air gym, wherever a town has one (`gym` in its places.json): where everything stands, who may use
// it, and from where. Written in the hall's own frame (x along it, z towards what it looks on, metres from its middle),
// told in the world's. The layout is made up and shared by every town: only the ground it stands on is the town's.

/// What one trains on, in the hall's frame: [id, what can be done there, x, z, looking (0 out, 1 at the mirrors), how near one must stand, height].
const MACHINES = [
  ['run1', ['run'], -3.5, -3.4, 0, 1.5, 0.165], ['run2', ['run'], -1.7, -3.4, 0, 1.5, 0.165], ['pull', ['pull'], 0.8, -3.7, 1, 1.4], ['legs', ['legs'], 3, -3.5, 0, 1.4],
  ['bench1', ['bench'], -1.5, 2.2, 0, 1.7], ['bench2', ['bench'], 1.2, 2.2, 0, 1.7], ['dead', ['dead'], 4.9, 1.5, 0, 1.4],
  ['bells1', ['curl', 'press'], -5.1, 0.9, 0, 1.1], ['bells2', ['curl', 'press'], -5.1, 2.9, 0, 1.1],
  ['mat1', ['pushup', 'crunch', 'stretch'], 3.1, 4.05, 0, 1.3], ['mat2', ['pushup', 'crunch', 'stretch'], 4.8, 4.05, 0, 1.1], ['mat3', ['pushup', 'crunch', 'stretch'], 6.5, 4.05, 0, 1.1],
];

/// The gym whose middle is at (x, z), its back towards `yaw`. `haunt`: the id of its place; `keeper`: who minds the desk.
export function gymAt({ x: gx, z: gz, yaw, haunt, keeper }) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw), FRONT = yaw + Math.PI, BACK = yaw, SIDE = yaw - Math.PI / 2;            // looking out, at the mirrors, along the racks
  const at = (x, z) => [gx + x * cos - z * sin, gz + x * sin + z * cos];
  const spot = (x, z, face, more = {}) => { const [wx, wz] = at(x, z); return { x: wx, z: wz, face, ...more }; };
  const prop = (model, x, z, face = FRONT, more = {}) => { const [wx, wz] = at(x, z); return { model, x: wx, z: wz, yaw: face + Math.PI, ...more }; };
  const stations = MACHINES.map(([id, ex, x, z, back, room, y]) => ({ id, ex, ...spot(x, z, back ? BACK : FRONT, y ? { y } : {}), room }));
  const [desk, lockers, roof, floor] = [[-6.1, -1.45], [6.1, -4.3], [0, -3], [-1, 9]].map(([x, z]) => { const [wx, wz] = at(x, z); return { x: wx, z: wz }; });
  const seats = [spot(6.1, -2.9, FRONT, { seat: 0.45 }), spot(5.5, -2.9, FRONT, { seat: 0.45 })];                        // to get one's breath back
  const train = (id, acts, more = {}) => { const s = stations.find(q => q.id === id); return { haunt, acts, x: s.x, z: s.z, face: s.face, gear: id, ...(s.y ? { y: s.y } : {}), ...more }; };
  const sideways = Math.abs(sin) > 0.7;                                                                                  // floors are laid along the world's axes
  return {
    x: gx, z: gz, yaw, stations, desk, lockers, seats,
    props: [
      { model: 'gym_tile', x: gx, z: gz, area: sideways ? [12, 16] : [16, 12], accent: '#ffffff' }, { model: 'paving', ...floor, area: sideways ? [6, 4] : [4, 6], accent: '#b98f70' },
      prop('gym_hall', 0, -3.3), prop('gym_desk', -6.1, -2.4), prop('gym_lockers', 6.1, -5.3), prop('gym_seat', 5.8, -2.9),
      prop('gym_treadmill', -3.5, -3.4), prop('gym_treadmill', -1.7, -3.4), prop('gym_pulley', 0.8, -3.7, BACK), prop('gym_legs', 3, -3.5),
      prop('gym_bench', -1.5, 2.2), prop('gym_bench', 1.2, 2.2), prop('gym_platform', 4.9, 1.6), prop('gym_plates', 3.1, 0.1), prop('gym_rack', -7.1, 1.9, SIDE + Math.PI),
      prop('gym_mats', 4.8, 4.95), prop('pot_plant', -7.5, 5.4), prop('pot_plant', 7.5, -0.3), prop('pot_plant', -4.4, -5.2),
    ],
    clearing: [gx, gz, 11.5],
    canopy: { ...roof, yaw, hw: 7.9, hd: 2.7, y: 2.75, top: 0.7 },
    /// Where its people are: at the desk, on the machines, on the mats, or watching a set.
    spots: [
      { haunt, acts: ['sell', 'phone', 'drink'], ...spot(-6.1, -3.35, FRONT), fixed: true, who: [keeper], me: 'I run the front desk', they: 'runs the front desk' },
      train('run1', ['tread']), train('run2', ['tread']), train('pull', ['pulldown'], { seat: 0.53 }), train('legs', ['legs'], { seat: 0.56 }),
      train('bench1', ['bench'], { seat: 0.565 }), train('bench2', ['bench'], { seat: 0.565 }), train('dead', ['deadlift']), train('bells1', ['curl']), train('bells2', ['curl']),
      train('mat2', ['crunch'], { seat: 0.135 }), train('mat3', ['stretch'], { gear: 'mat3' }),
      ...seats.map(s => ({ haunt, acts: ['sit', 'drink', 'phone'], x: s.x, z: s.z, face: s.face, seat: s.seat })),
      { haunt, acts: ['watch', 'drink'], ...spot(-0.2, 4.6, FRONT + Math.PI) }, { haunt, acts: ['coach'], ...spot(-2.75, 0.7, FRONT + 0.75) }, { haunt, acts: ['coach'], ...spot(3.3, 2.7, FRONT - 1.9) },
    ],
    /// Is (x, z) under its roof?
    shades(px, pz) { const u = (px - gx) * cos + (pz - gz) * sin, v = -(px - gx) * sin + (pz - gz) * cos; return v < -0.6 && Math.abs(v + 3) < 3 && Math.abs(u) < 7.6; },
  };
}
