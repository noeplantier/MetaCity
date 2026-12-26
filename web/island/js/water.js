// Where the water is in a district, as a grid, and how a boat finds its way along it.

const CELL = 5;          // metres
const MARGIN = 120;      // beyond the district's bounds

export class Water {
  /// `water`: points, rings and bodies as the worker packs them; `bounds`: the district's.
  constructor({ points, rings, bodies }, bounds) {
    this.x0 = bounds.minX - MARGIN;
    this.z0 = bounds.minZ - MARGIN;
    this.nx = Math.ceil((bounds.maxX + MARGIN - this.x0) / CELL);
    this.nz = Math.ceil((bounds.maxZ + MARGIN - this.z0) / CELL);
    this.cells = new Uint8Array(this.nx * this.nz);
    for (let b = 0; b + 1 < bodies.length; b++) this.fill(points, rings, bodies[b], bodies[b + 1]);
  }

  /// One body of water, row by row: wet between each pair of its shores (holes are islands).
  fill(points, rings, first, last) {
    const rows = Array.from({ length: this.nz }, () => []);
    for (let r = first; r < last; r++) {
      const a = rings[r], b = rings[r + 1];
      for (let k = a, j = b - 1; k < b; j = k++) {
        const x1 = points[j * 2], z1 = points[j * 2 + 1], x2 = points[k * 2], z2 = points[k * 2 + 1];
        if (z1 === z2) continue;
        const from = Math.max(0, Math.ceil((Math.min(z1, z2) - this.z0) / CELL - 0.5));
        const to = Math.min(this.nz - 1, Math.floor((Math.max(z1, z2) - this.z0) / CELL - 0.5));
        for (let row = from; row <= to; row++) {
          const z = this.z0 + (row + 0.5) * CELL;
          if ((z1 > z) !== (z2 > z)) rows[row].push(x1 + (z - z1) / (z2 - z1) * (x2 - x1));
        }
      }
    }
    rows.forEach((shores, row) => {
      shores.sort((a, b) => a - b);
      for (let i = 0; i + 1 < shores.length; i += 2) {
        const from = Math.max(0, Math.ceil((shores[i] - this.x0) / CELL - 0.5));
        const to = Math.min(this.nx - 1, Math.floor((shores[i + 1] - this.x0) / CELL - 0.5));
        for (let c = from; c <= to; c++) this.cells[row * this.nx + c] = 1;
      }
    });
  }

  wet(x, z) {
    const c = Math.floor((x - this.x0) / CELL), r = Math.floor((z - this.z0) / CELL);
    return c >= 0 && r >= 0 && c < this.nx && r < this.nz && this.cells[r * this.nx + c] === 1;
  }

  /// Water all round within `room` metres.
  open(x, z, room) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      if (!this.wet(x + Math.cos(a) * room, z + Math.sin(a) * room)) return false;
    }
    return this.wet(x, z);
  }

  /// Up to `count` places to start a boat, apart from one another: one for each few hectares.
  moorings(count, room, random, near = null) {
    const found = [];
    const open = [];
    for (let r = 0; r < this.nz; r += 3) {
      for (let c = 0; c < this.nx; c += 3) {
        const x = this.x0 + (c + 0.5) * CELL, z = this.z0 + (r + 0.5) * CELL;
        if (near && (x < near.minX || x > near.maxX || z < near.minZ || z > near.maxZ)) continue;
        if (this.open(x, z, room)) open.push([x, z]);
      }
    }
    const most = Math.min(count, Math.ceil(open.length / 40));
    for (let tries = 0; tries < 200 && found.length < most; tries++) {
      const spot = open[Math.floor(random() * open.length)];
      if (found.every(([x, z]) => Math.hypot(x - spot[0], z - spot[1]) > room * 6)) found.push(spot);
    }
    return found;
  }

  /// Moves a boat on, turning it away from the shores ahead: rivers lead it along.
  sail(boat, dt) {
    const reach = boat.room * 2;
    const clear = turn => {                               // how far the water goes on, that way
      const c = Math.cos(turn), s = Math.sin(turn), dx = boat.dx * c - boat.dz * s, dz = boat.dx * s + boat.dz * c;
      let d = 0;
      while (d < reach && this.wet(boat.x + dx * (d + CELL), boat.z + dz * (d + CELL))) d += CELL;
      return d;
    };
    const right = clear(0.6), left = clear(-0.6), ahead = clear(0);
    let turn = 0;
    if (ahead < reach || Math.min(left, right) < reach * 0.5) turn = right >= left ? 1 : -1;
    if (turn) {
      const a = turn * (ahead < reach * 0.5 ? 0.7 : 0.22) * dt, c = Math.cos(a), s = Math.sin(a);
      [boat.dx, boat.dz] = [boat.dx * c - boat.dz * s, boat.dx * s + boat.dz * c];
    }
    const x = boat.x + boat.dx * boat.speed * dt, z = boat.z + boat.dz * boat.speed * dt;
    const bow = boat.room * 0.7;
    if (this.wet(x + boat.dx * bow, z + boat.dz * bow)) { boat.x = x; boat.z = z; }    // else turn on the spot
  }
}
