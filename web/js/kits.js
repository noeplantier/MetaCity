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
};
