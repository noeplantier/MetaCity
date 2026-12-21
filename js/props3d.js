// Island Story quest props: small 3D objects built by code (no downloaded model). Each is a simple mesh in the
// same format as the GLB loader returns, drawn as an instanced model by models.js. Original, no third-party asset.

const TAU = Math.PI * 2;

function mesh() {
  return { position: [], normal: [], uv: [], color: [], index: [] };
}

function push(m, v, n, c, uv = [0, 0]) {
  m.position.push(v[0], v[1], v[2]);
  m.normal.push(n[0], n[1], n[2]);
  m.color.push(c[0], c[1], c[2], 1);
  m.uv.push(uv[0], uv[1]);
  return m.position.length / 3 - 1;
}

function tri(m, a, b, c) { m.index.push(a, b, c); }
function quad(m, a, b, c, d) { tri(m, a, b, c); tri(m, a, c, d); }

function nrm(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

function addQuad(m, p0, p1, p2, p3, c) {
  const n = nrm(p0, p1, p2);
  const a = push(m, p0, n, c), b = push(m, p1, n, c), d = push(m, p2, n, c), e = push(m, p3, n, c);
  quad(m, a, b, d, e);
}

function box(m, cx, cy, cz, sx, sy, sz, c) {
  const x = sx / 2, y = sy / 2, z = sz / 2;
  const p = (dx, dy, dz) => [cx + dx, cy + dy, cz + dz];
  addQuad(m, p(-x, -y, z), p(x, -y, z), p(x, y, z), p(-x, y, z), c); // front
  addQuad(m, p(x, -y, -z), p(-x, -y, -z), p(-x, y, -z), p(x, y, -z), c); // back
  addQuad(m, p(-x, -y, -z), p(-x, -y, z), p(-x, y, z), p(-x, y, -z), c); // left
  addQuad(m, p(x, -y, z), p(x, -y, -z), p(x, y, -z), p(x, y, z), c); // right
  addQuad(m, p(-x, y, z), p(x, y, z), p(x, y, -z), p(-x, y, -z), c); // top
  addQuad(m, p(-x, -y, -z), p(x, -y, -z), p(x, -y, z), p(-x, -y, z), c); // bottom
}

function cylinder(m, cx, y0, y1, r0, r1, sides, c, capTop = true, capBottom = true) {
  for (let i = 0; i < sides; i++) {
    const a0 = i / sides * TAU, a1 = (i + 1) / sides * TAU;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p00 = [cx + c0 * r0, y0, s0 * r0], p01 = [cx + c1 * r0, y0, s1 * r0];
    const p10 = [cx + c0 * r1, y1, s0 * r1], p11 = [cx + c1 * r1, y1, s1 * r1];
    // side normal approx
    const n0 = [c0, 0, s0], n1 = [c1, 0, s1];
    const i00 = push(m, p00, n0, c), i01 = push(m, p01, n1, c), i10 = push(m, p10, n0, c), i11 = push(m, p11, n1, c);
    quad(m, i00, i01, i11, i10);
    if (capTop) {
      const tc = [cx, y1, 0], nt = [0, 1, 0];
      const t0 = push(m, p10, nt, c), t1 = push(m, p11, nt, c), tt = push(m, tc, nt, c);
      tri(m, t0, t1, tt);
    }
    if (capBottom) {
      const bc = [cx, y0, 0], nb = [0, -1, 0];
      const b0 = push(m, p01, nb, c), b1 = push(m, p00, nb, c), bb = push(m, bc, nb, c);
      tri(m, b0, b1, bb);
    }
  }
}

function sphere(m, cx, cy, cz, rx, ry, rz, sides, lats, c) {
  const vert = (i, j) => {
    const u = j / sides * TAU, v = -Math.PI / 2 + i / lats * Math.PI;
    const co = Math.cos(v), si = Math.sin(v), cu = Math.cos(u), su = Math.sin(u);
    const n = [cu * co, si, su * co];
    return push(m, [cx + n[0] * rx, cy + n[1] * ry, cz + n[2] * rz], n, c);
  };
  for (let i = 0; i < lats; i++) for (let j = 0; j < sides; j++) {
    const a = vert(i, j), b = vert(i, j + 1), d = vert(i + 1, j), e = vert(i + 1, j + 1);
    quad(m, a, d, e, b);
  }
}

function done(m) {
  return {
    position: new Float32Array(m.position),
    normal: new Float32Array(m.normal),
    uv: new Float32Array(m.uv),
    color: new Float32Array(m.color),
    index: m.index.length > 65535 ? new Uint32Array(m.index) : new Uint16Array(m.index),
  };
}

const C = {
  wood: [0.42, 0.29, 0.16], woodL: [0.63, 0.48, 0.30], green: [0.36, 0.56, 0.26],
  leaf: [0.30, 0.62, 0.28], water: [0.35, 0.68, 0.78], stone: [0.58, 0.56, 0.52],
  sand: [0.90, 0.82, 0.62], white: [0.95, 0.93, 0.88], red: [0.82, 0.28, 0.24],
  yellow: [0.95, 0.82, 0.32], pink: [0.95, 0.62, 0.72], banana: [0.45, 0.66, 0.30],
  black: [0.16, 0.16, 0.18], metal: [0.62, 0.64, 0.68], teal: [0.18, 0.55, 0.58],
  ceramic: [0.92, 0.90, 0.84], food: [0.86, 0.72, 0.42], chili: [0.78, 0.22, 0.18],
  bamboo: [0.74, 0.68, 0.42], palm: [0.48, 0.36, 0.22], flower: [0.96, 0.93, 0.86],
};

export function makeSluice() { // subak canal gate: wooden frame + water flow
  const m = mesh();
  // posts
  box(m, -0.45, 0.55, 0, 0.12, 1.1, 0.12, C.wood);
  box(m, 0.45, 0.55, 0, 0.12, 1.1, 0.12, C.wood);
  // cross bars
  box(m, 0, 1.05, 0, 1.05, 0.1, 0.14, C.woodL);
  box(m, 0, 0.55, 0, 1.05, 0.08, 0.08, C.woodL);
  // gate board
  box(m, 0, 0.35, 0.02, 0.78, 0.55, 0.05, [0.52, 0.38, 0.24]);
  // water channel base
  box(m, 0, 0.04, 0.25, 1.2, 0.08, 1.2, C.stone);
  // water
  box(m, 0, 0.11, 0.28, 0.82, 0.06, 0.95, C.water);
  // banana leaf (the blockage prop flavor) on side
  sphere(m, 0.55, 0.18, 0.35, 0.28, 0.03, 0.12, 8, 4, C.leaf);
  return done(m);
}

export function makeBoard() { // surfboard
  const m = mesh();
  // board body: flattened elongated ellipsoid built from boxes/spheres approximation
  // central plank
  box(m, 0, 0.55, 0, 0.46, 0.06, 1.8, C.white);
  // nose
  sphere(m, 0, 0.55, -0.85, 0.23, 0.03, 0.35, 10, 5, C.white);
  // tail
  sphere(m, 0, 0.55, 0.85, 0.22, 0.03, 0.28, 10, 5, C.white);
  // stripe
  box(m, 0, 0.585, -0.1, 0.08, 0.01, 1.3, C.teal);
  box(m, 0, 0.585, 0.2, 0.34, 0.01, 0.08, C.yellow);
  // fin
  box(m, 0, 0.42, 0.72, 0.04, 0.22, 0.18, C.teal);
  // leash nub
  cylinder(m, 0, 0.52, 0.58, 0.03, 0.03, 8, C.black);
  // shadow stand (small stick in sand so it reads upright-ish leaning)
  box(m, 0.18, 0.25, 0.55, 0.04, 0.5, 0.04, C.woodL);
  return done(m);
}

export function makeOffering() { // canang sari on low stand
  const m = mesh();
  // stand legs
  box(m, -0.22, 0.15, -0.12, 0.05, 0.3, 0.05, C.woodL);
  box(m, 0.22, 0.15, -0.12, 0.05, 0.3, 0.05, C.woodL);
  box(m, -0.22, 0.15, 0.12, 0.05, 0.3, 0.05, C.woodL);
  box(m, 0.22, 0.15, 0.12, 0.05, 0.3, 0.05, C.woodL);
  // tray
  box(m, 0, 0.32, 0, 0.58, 0.05, 0.36, C.woodL);
  box(m, 0, 0.36, 0, 0.56, 0.04, 0.34, [0.72, 0.58, 0.38]);
  // palm leaf base
  box(m, 0, 0.40, 0, 0.42, 0.03, 0.28, C.banana);
  // flowers
  sphere(m, -0.12, 0.45, 0, 0.06, 0.05, 0.06, 7, 4, C.yellow);
  sphere(m, 0, 0.47, 0.02, 0.06, 0.05, 0.06, 7, 4, C.pink);
  sphere(m, 0.12, 0.45, -0.01, 0.06, 0.05, 0.06, 7, 4, C.white);
  sphere(m, 0, 0.44, -0.08, 0.05, 0.04, 0.05, 7, 4, [0.9, 0.4, 0.3]);
  // incense stick
  cylinder(m, 0.16, 0.38, 0.72, 0.008, 0.006, 6, [0.3, 0.2, 0.12]);
  sphere(m, 0.16, 0.74, 0, 0.02, 0.02, 0.02, 5, 3, [1.0, 0.6, 0.2]);
  return done(m);
}

export function makeBanner() { // penjor/banner marker (procession meeting point)
  const m = mesh();
  // bamboo pole
  cylinder(m, 0, 0, 2.2, 0.045, 0.03, 8, [0.72, 0.62, 0.35]);
  // curved top piece
  box(m, 0.35, 2.15, 0, 0.75, 0.04, 0.04, [0.72, 0.62, 0.35]);
  // hanging leaf ornaments
  for (let i = 0; i < 4; i++) {
    const y = 1.8 - i * 0.35;
    sphere(m, 0.12 + i * 0.15, y, 0, 0.08, 0.18, 0.03, 6, 3, C.leaf);
  }
  // cloth banner
  box(m, 0.05, 1.1, 0.06, 0.02, 0.9, 0.28, C.yellow);
  box(m, 0.05, 1.0, 0.06, 0.02, 0.5, 0.22, C.white);
  // small flag
  addQuad(m, [0.05, 1.7, 0.02], [0.55, 1.58, 0.02], [0.55, 1.42, 0.02], [0.05, 1.35, 0.02], C.red);
  addQuad(m, [0.05, 1.35, 0.02], [0.55, 1.42, 0.02], [0.55, 1.58, 0.02], [0.05, 1.7, 0.02], C.red);
  // base stone
  box(m, 0, 0.05, 0, 0.28, 0.1, 0.28, C.stone);
  return done(m);
}

export function makeBasket() { // fisherman basket / net basket
  const m = mesh();
  // basket body
  cylinder(m, 0, 0.0, 0.42, 0.28, 0.34, 10, [0.58, 0.42, 0.24], true, true);
  // rim
  cylinder(m, 0, 0.40, 0.46, 0.35, 0.36, 10, [0.48, 0.34, 0.18], true, true);
  // inner dark
  cylinder(m, 0, 0.32, 0.43, 0.25, 0.30, 10, [0.22, 0.16, 0.10], true, false);
  // net/rope on top
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU;
    sphere(m, Math.cos(a) * 0.18, 0.46, Math.sin(a) * 0.18, 0.06, 0.04, 0.06, 6, 4, [0.72, 0.70, 0.62]);
  }
  // handle
  box(m, -0.3, 0.52, 0, 0.04, 0.3, 0.04, C.wood);
  box(m, 0.3, 0.52, 0, 0.04, 0.3, 0.04, C.wood);
  box(m, 0, 0.68, 0, 0.64, 0.04, 0.04, C.wood);
  // fish tail hint
  sphere(m, 0.05, 0.48, 0.0, 0.12, 0.05, 0.07, 7, 4, [0.55, 0.68, 0.74]);
  return done(m);
}

export function makeCamera() { // small camera/phone for photo quest
  const m = mesh();
  // body
  box(m, 0, 0.55, 0, 0.34, 0.22, 0.08, [0.18, 0.18, 0.2]);
  // lens barrel
  cylinder(m, 0, 0.55, 0.55, 0.09, 0.09, 10, [0.28, 0.28, 0.3], false, false);
  sphere(m, 0, 0.55, 0.06, 0.085, 0.085, 0.03, 10, 5, [0.15, 0.18, 0.22]);
  sphere(m, 0, 0.55, 0.085, 0.05, 0.05, 0.015, 8, 4, [0.35, 0.65, 0.85]);
  // top bump / viewfinder
  box(m, -0.06, 0.69, 0, 0.12, 0.06, 0.07, [0.22, 0.22, 0.24]);
  // button
  cylinder(m, 0.1, 0.66, 0.72, 0.025, 0.025, 8, C.metal);
  // strap hint
  box(m, -0.2, 0.56, 0, 0.06, 0.02, 0.02, [0.3, 0.2, 0.15]);
  box(m, 0.2, 0.56, 0, 0.06, 0.02, 0.02, [0.3, 0.2, 0.15]);
  // small stand/pedestal so it's visible on ground
  cylinder(m, 0, 0, 0.42, 0.05, 0.04, 8, C.woodL);
  box(m, 0, 0.01, 0, 0.18, 0.02, 0.18, C.wood);
  return done(m);
}

export function makeDish() { // warung dish (plate of nasi)
  const m = mesh();
  // table/stand
  box(m, 0, 0.38, 0, 0.5, 0.04, 0.5, C.woodL);
  box(m, -0.2, 0.18, -0.2, 0.05, 0.36, 0.05, C.wood);
  box(m, 0.2, 0.18, -0.2, 0.05, 0.36, 0.05, C.wood);
  box(m, -0.2, 0.18, 0.2, 0.05, 0.36, 0.05, C.wood);
  box(m, 0.2, 0.18, 0.2, 0.05, 0.36, 0.05, C.wood);
  // plate
  cylinder(m, 0, 0.40, 0.44, 0.22, 0.24, 14, C.ceramic, true, true);
  cylinder(m, 0, 0.43, 0.45, 0.17, 0.20, 14, [0.96, 0.95, 0.92], true, false);
  // rice mound
  sphere(m, 0, 0.49, 0, 0.12, 0.06, 0.12, 10, 5, [0.96, 0.94, 0.86]);
  // side items
  sphere(m, -0.1, 0.47, 0.06, 0.04, 0.03, 0.04, 7, 4, C.food); // tempeh
  sphere(m, -0.05, 0.47, -0.1, 0.035, 0.025, 0.035, 7, 4, C.green); // veg
  sphere(m, 0.1, 0.46, -0.05, 0.03, 0.02, 0.03, 6, 4, C.chili); // sambal
  // banana leaf underlay
  sphere(m, 0, 0.415, 0, 0.2, 0.01, 0.16, 10, 3, C.banana);
  // spoon
  box(m, 0.18, 0.455, 0.08, 0.03, 0.01, 0.16, C.metal);
  return done(m);
}


function makeParasol() {
  const m = mesh();
  // pole
  cylinder(m, 0, 0, 2.15, 0.05, 0.04, 8, C.bamboo);
  // ribs/canopy (8 panels)
  const r = 1.05, h = 1.95, top = 2.2;
  for (let i = 0; i < 8; i++) {
    const a0 = i / 8 * TAU, a1 = (i + 1) / 8 * TAU;
    const p0 = [Math.cos(a0) * r, h, Math.sin(a0) * r];
    const p1 = [Math.cos(a1) * r, h, Math.sin(a1) * r];
    const tip = [0, top, 0];
    const col = i % 2 === 0 ? C.chili : C.ceramic;
    const n = nrm(tip, p0, p1);
    const t = push(m, tip, n, col), b0 = push(m, p0, n, col), b1 = push(m, p1, n, col);
    tri(m, t, b0, b1);
    const n2 = [-n[0], -n[1], -n[2]];
    const t2 = push(m, tip, n2, col), b02 = push(m, p0, n2, col), b12 = push(m, p1, n2, col);
    tri(m, t2, b12, b02);
  }
  cylinder(m, 0, top, top + 0.14, 0.03, 0.01, 6, C.metal);
  return done(m);
}

function makeFrangipani() {
  const m = mesh();
  cylinder(m, 0, 0, 1.0, 0.1, 0.07, 7, C.wood);
  cylinder(m, 0.05, 0.9, 1.8, 0.07, 0.035, 6, C.wood);
  // branches
  const branches = [[0.45, 1.3, 0.0, 0.35, 1.95, 0.0], [-0.35, 1.2, 0.25, -0.7, 1.85, 0.35], [0.05, 1.45, -0.2, 0.15, 2.0, -0.55], [-0.05, 1.55, 0.2, -0.15, 2.05, 0.55]];
  for (const [x0,y0,z0,x1,y1,z1] of branches) {
    const dx=x1-x0, dy=y1-y0, dz=z1-z0, len=Math.hypot(dx,dy,dz)||1;
    // simple thick segment as box oriented roughly
    box(m, (x0+x1)/2, (y0+y1)/2, (z0+z1)/2, 0.06+Math.abs(dx)*0.2, len*0.45, 0.06+Math.abs(dz)*0.2, C.wood);
  }
  // leaf clusters
  const clusters = [[0.45,2.05,0.0,0.32],[-0.72,1.95,0.38,0.28],[0.18,2.15,-0.58,0.3],[-0.16,2.15,0.58,0.26],[0.05,2.35,0.0,0.24]];
  for (const [cx,cy,cz,s] of clusters) {
    for (let i=0;i<5;i++){
      const a=i/5*TAU, a2=a+0.5;
      const p0=[cx,cy,cz], p1=[cx+Math.cos(a)*s,cy+0.06,cz+Math.sin(a)*s], p2=[cx+Math.cos(a2)*s*0.7,cy-0.04,cz+Math.sin(a2)*s*0.7];
      const n=nrm(p0,p1,p2); const i0=push(m,p0,n,C.leaf),i1=push(m,p1,n,C.leaf),i2=push(m,p2,n,C.leaf); tri(m,i0,i1,i2);
      const n2=[-n[0],-n[1],-n[2]]; const j0=push(m,p0,n2,C.leaf),j1=push(m,p1,n2,C.leaf),j2=push(m,p2,n2,C.leaf); tri(m,j0,j2,j1);
    }
    for (let i=0;i<4;i++){
      const a=i/4*TAU+0.3; const fx=cx+Math.cos(a)*s*0.45, fz=cz+Math.sin(a)*s*0.45;
      const p0=[fx,cy+0.1,fz], p1=[fx+0.05,cy+0.14,fz+0.02], p2=[fx-0.02,cy+0.14,fz+0.05];
      const n=nrm(p0,p1,p2); const i0=push(m,p0,n,C.flower),i1=push(m,p1,n,C.flower),i2=push(m,p2,n,C.flower); tri(m,i0,i1,i2);
    }
  }
  return done(m);
}

function makePalm() {
  const m = mesh();
  // trunk
  for (let i=0;i<8;i++){
    const y0=i*0.72, y1=y0+0.78;
    const r0=0.16-i*0.008, r1=0.15-i*0.008;
    const ox = i*0.025;
    cylinder(m, ox, y0, y1, r0, r1, 7, C.palm, false, false);
    cylinder(m, ox, y1-0.04, y1+0.01, r1+0.015, r1+0.01, 7, C.wood, false, false);
  }
  const tx=0.2, topY=5.9, tz=0;
  // fronds
  for (let i=0;i<7;i++){
    const a=i/7*TAU;
    const len=2.1+(i%2)*0.35;
    const ex=tx+Math.cos(a)*len, ez=tz+Math.sin(a)*len, ey=topY-0.55;
    for(let s=0;s<5;s++){
      const t0=s/5, t1=(s+1)/5;
      const x0=tx+(ex-tx)*t0, x1=tx+(ex-tx)*t1;
      const y0=topY+(ey-topY)*t0 - Math.sin(t0*Math.PI)*0.25;
      const y1=topY+(ey-topY)*t1 - Math.sin(t1*Math.PI)*0.25;
      const z0=tz+(ez-tz)*t0, z1=tz+(ez-tz)*t1;
      box(m, (x0+x1)/2, (y0+y1)/2+0.015, (z0+z1)/2, Math.max(0.04,Math.abs(x1-x0)+0.03), 0.04, Math.max(0.04,Math.abs(z1-z0)+0.03), [0.18,0.42,0.18]);
      const px=-(ez-tz), pz=(ex-tx); const pl=Math.hypot(px,pz)||1;
      for(const side of [-1,1]){
        const lx=x0+px/pl*0.28*side, lz=z0+pz/pl*0.28*side, ly=y0-0.08;
        const n=nrm([x0,y0,z0],[x1,y1,z1],[lx,ly,lz]);
        const i0=push(m,[x0,y0,z0],n,C.leaf), i1=push(m,[x1,y1,z1],n,C.leaf), i2=push(m,[lx,ly,lz],n,C.leaf); tri(m,i0,i1,i2);
        const n2=[-n[0],-n[1],-n[2]]; const j0=push(m,[x0,y0,z0],n2,[0.15,0.4,0.16]), j1=push(m,[x1,y1,z1],n2,[0.15,0.4,0.16]), j2=push(m,[lx,ly,lz],n2,[0.15,0.4,0.16]); tri(m,j0,j2,j1);
      }
    }
  }
  // coconuts
  for (const [cx,cy,cz] of [[tx+0.1,topY-0.2,tz+0.05],[tx-0.08,topY-0.25,tz-0.1],[tx,topY-0.15,tz+0.12]]) {
    box(m,cx,cy,cz,0.14,0.14,0.14,[0.45,0.32,0.18]);
  }
  return done(m);
}

function makeJukung() {
  // simple painted outrigger canoe (story prop model fallback/enhancement)
  const m = mesh();
  // hull
  for (let i=0;i<10;i++){
    const t0=i/10, t1=(i+1)/10;
    const z0=-2.2+t0*4.4, z1=-2.2+t1*4.4;
    const w0=(1-Math.pow(Math.abs(z0)/2.4,1.8))*0.55;
    const w1=(1-Math.pow(Math.abs(z1)/2.4,1.8))*0.55;
    const y0=0.1+Math.pow(Math.abs(z0)/2.4,2)*0.35;
    const y1=0.1+Math.pow(Math.abs(z1)/2.4,2)*0.35;
    const col = (i%2===0)?C.chili:C.ceramic;
    // sides
    addQuad(m,[-w0,y0,z0],[w0,y0,z0],[w1,y1,z1],[-w1,y1,z1], C.wood);
    addQuad(m,[-w0,y0+0.28,z0],[-w1,y1+0.28,z1],[w1,y1+0.28,z1],[w0,y0+0.28,z0], col);
    addQuad(m,[-w0,y0,z0],[-w0,y0+0.28,z0],[w0,y0+0.28,z0],[w0,y0,z0], C.wood);
  }
  // outrigger booms
  for (const side of [-1,1]) {
    box(m, side*0.85,0.42, -0.3, 1.1,0.05,0.06, C.bamboo);
    box(m, side*0.85,0.42, 0.4, 1.1,0.05,0.06, C.bamboo);
    cylinder(m, side*1.35,0.15,0.42,0.05,0.05,6,C.bamboo,false,false);
    box(m, side*1.35,0.18, 0.05, 0.12,0.12,1.3,[0.78,0.72,0.62]);
  }
  return done(m);
}

export const QUEST_PROPS = { sluice: makeSluice, board: makeBoard, offering: makeOffering, banner: makeBanner, basket: makeBasket, camera: makeCamera, dish: makeDish };
export const ENV_PROPS = { parasol: makeParasol, frangipani: makeFrangipani, palm: makePalm, jukung_painted: makeJukung };

// ---------------------------------------------------------------------------------- rides, looking along +z

const PLAIN = 0, TINTED = 5 / 8;                          // the colour's alpha picks what tints it: nothing, or the copy's own accent

/// A bar of four sides from one point to another.
function bar(m, a, b, r, c, paint = PLAIN) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, [x, y, z] = d.map(v => v / l);
  const s = Math.abs(y) > 0.99 ? [1, 0, 0] : (() => { const k = Math.hypot(x, z); return [-z / k, 0, x / k]; })();
  const u = [y * s[2] - z * s[1], z * s[0] - x * s[2], x * s[1] - y * s[0]];
  const at = (p, i) => { const k = i * TAU / 4 + TAU / 8, p0 = Math.cos(k) * r, q = Math.sin(k) * r; return [0, 1, 2].map(j => p[j] + s[j] * p0 + u[j] * q); };
  for (let i = 0; i < 4; i++) sheet(m, [at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], c, paint);
}

function sheet(m, [a, b, c, d], color, paint = PLAIN) {
  const n = nrm(a, b, c), at = [a, b, c, d].map(p => push(m, p, n, color));
  for (const i of at) m.color[i * 4 + 3] = paint;
  quad(m, ...at);
}

function brick(m, x, y, z, sx, sy, sz, c, paint = PLAIN) {
  const from = m.color.length;
  box(m, x, y, z, sx, sy, sz, c);
  for (let i = from + 3; i < m.color.length; i += 4) m.color[i] = paint;
}

const TYRE = [0.07, 0.07, 0.08], STEEL = [0.62, 0.64, 0.67], LEATHER = [0.2, 0.12, 0.08];

function makeBike() {
  const m = mesh(), R = 0.33, front = 0.54, back = -0.5, frame = [1, 1, 1];
  for (const z of [front, back]) {
    for (let i = 0; i < 16; i++) {
      const p = k => [0, R + Math.sin(k / 16 * TAU) * (R - 0.02), z + Math.cos(k / 16 * TAU) * (R - 0.02)];
      bar(m, p(i), p(i + 1), 0.026, TYRE);
      if (i % 2) bar(m, [0, R, z], p(i), 0.004, STEEL);
    }
    bar(m, [-0.05, R, z], [0.05, R, z], 0.025, STEEL);
  }
  const crank = [0, 0.29, -0.06], seat = [0, 0.82, -0.23], head = [0, 0.88, 0.36], low = [0, 0.72, 0.41];
  for (const [a, b, r] of [[crank, low, 0.022], [crank, seat, 0.02], [seat, head, 0.018], [head, low, 0.024], [low, [0, R, front], 0.017], [crank, [0, R, back], 0.013], [seat, [0, R, back], 0.012]]) bar(m, a, b, r, frame, TINTED);
  bar(m, seat, [0, 0.9, -0.255], 0.014, STEEL); bar(m, head, [0, 1.0, 0.33], 0.014, STEEL);
  brick(m, 0, 0.925, -0.26, 0.15, 0.05, 0.25, LEATHER);
  bar(m, [-0.27, 1.02, 0.28], [0.27, 1.02, 0.28], 0.012, STEEL);
  for (const s of [-1, 1]) {
    bar(m, [s * 0.27, 1.02, 0.28], [s * 0.26, 1.0, 0.16], 0.017, LEATHER);
    bar(m, [s * 0.04, 0.29, -0.06], [s * 0.05, 0.29 - s * 0.15, -0.06 + s * 0.05], 0.011, STEEL);
    brick(m, s * 0.1, 0.29 - s * 0.15, -0.06 + s * 0.05, 0.1, 0.022, 0.08, TYRE);
  }
  for (const [x, z, sx, sz] of [[0, 0.44, 0.3, 0.012], [0, 0.68, 0.3, 0.012], [-0.15, 0.56, 0.012, 0.24], [0.15, 0.56, 0.012, 0.24]]) brick(m, x, 0.88, z, sx, 0.2, sz, [0.62, 0.45, 0.26]);       // a woven basket
  brick(m, 0, 0.785, 0.56, 0.3, 0.012, 0.24, [0.55, 0.4, 0.23]);
  brick(m, 0, 0.72, -0.52, 0.02, 0.05, 0.03, [0.8, 0.1, 0.08]);
  return done(m);
}

function makeBikeFar() {
  const m = mesh();
  for (const z of [0.54, -0.5]) for (let i = 0; i < 6; i++) {
    const p = k => [0, 0.33 + Math.sin(k / 6 * TAU) * 0.31, z + Math.cos(k / 6 * TAU) * 0.31];
    bar(m, p(i), p(i + 1), 0.03, TYRE);
  }
  for (const [a, b] of [[[0, 0.29, -0.06], [0, 0.72, 0.41]], [[0, 0.29, -0.06], [0, 0.9, -0.25]], [[0, 0.82, -0.23], [0, 0.88, 0.36]], [[0, 1, 0.33], [0, 0.33, 0.54]]]) bar(m, a, b, 0.024, [1, 1, 1], TINTED);
  brick(m, 0, 1.02, 0.28, 0.54, 0.03, 0.03, STEEL); brick(m, 0, 0.88, 0.56, 0.3, 0.2, 0.24, [0.6, 0.43, 0.25]);
  return done(m);
}

/// A small open motor boat: a hard-chined hull, a foredeck, a console behind its screen, two benches and an outboard.
function makeSpeedboat() {
  const m = mesh(), white = [0.95, 0.94, 0.9], wood = [0.55, 0.36, 0.2], glass = [0.45, 0.62, 0.68], dark = [0.13, 0.14, 0.17];
  const ribs = [[-2.6, 0.84, 0, 0.7], [-1, 0.95, 0, 0.72], [0.6, 0.92, 0, 0.76], [1.5, 0.72, 0.06, 0.82], [2.2, 0.4, 0.24, 0.9], [2.72, 0.03, 0.56, 0.97]];       // z, half width, keel, gunwale
  const at = ([z, w, keel, top], s) => [[0, keel, z], [s * w * 0.8, keel + (top - keel) * 0.3, z], [s * w * 0.97, top - 0.17, z], [s * w, top, z]];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < ribs.length; i++) {
    const a = at(ribs[i], s), b = at(ribs[i + 1], s);
    for (let k = 0; k < 3; k++) sheet(m, [a[k], b[k], b[k + 1], a[k + 1]], k === 0 ? [0.3, 0.32, 0.36] : white, k === 1 ? TINTED : PLAIN);
    const [z0, w0, , t0] = ribs[i], [z1, w1, , t1] = ribs[i + 1];
    if (z0 >= 0.6) { sheet(m, [[0, t0 + 0.04, z0], [0, t1 + 0.02, z1], [s * w1, t1, z1], [s * w0, t0, z0]], white); continue; }        // the foredeck
    sheet(m, [[s * w0, t0, z0], [s * w1, t1, z1], [s * (w1 - 0.09), t1, z1], [s * (w0 - 0.09), t0, z0]], wood);
    sheet(m, [[s * (w0 - 0.09), t0, z0], [s * (w1 - 0.09), t1, z1], [s * (w1 - 0.16), 0.26, z1], [s * (w0 - 0.16), 0.26, z0]], white);
    sheet(m, [[0, 0.26, z0], [0, 0.26, z1], [s * (w1 - 0.16), 0.26, z1], [s * (w0 - 0.16), 0.26, z0]], wood);
  }
  sheet(m, [[-0.84, 0.7, -2.6], [0.84, 0.7, -2.6], [0.67, 0.2, -2.6], [-0.67, 0.2, -2.6]], white);
  sheet(m, [[-0.83, 0.8, 0.6], [0.83, 0.8, 0.6], [0.76, 0.26, 0.6], [-0.76, 0.26, 0.6]], white);
  brick(m, 0, 0.6, 0.42, 0.7, 0.62, 0.3, white); brick(m, 0, 0.93, 0.37, 0.6, 0.06, 0.24, dark);
  sheet(m, [[-0.62, 0.8, 0.74], [0.62, 0.8, 0.74], [0.5, 1.22, 0.5], [-0.5, 1.22, 0.5]], glass);
  bar(m, [-0.5, 1.22, 0.5], [0.5, 1.22, 0.5], 0.016, STEEL);
  for (let i = 0; i < 8; i++) { const p = k => [Math.cos(k / 8 * TAU) * 0.17, 0.94 + Math.sin(k / 8 * TAU) * 0.14, 0.2 - Math.sin(k / 8 * TAU) * 0.08]; bar(m, p(i), p(i + 1), 0.014, dark); }
  bar(m, [0, 0.94, 0.2], [0, 0.9, 0.32], 0.02, STEEL);
  for (const z of [-0.45, -1.6]) { brick(m, 0, 0.45, z, 1.3, 0.34, 0.44, white); brick(m, 0, 0.61, z, 1.24, 0.07, 0.46, [1, 1, 1], TINTED); }
  brick(m, 0, 0.98, -2.72, 0.36, 0.46, 0.44, dark); brick(m, 0, 1.12, -2.72, 0.37, 0.06, 0.45, [1, 1, 1], TINTED); brick(m, 0, 0.45, -2.76, 0.14, 0.7, 0.2, dark);
  bar(m, [0, 0.98, 2.5], [0, 1.1, 2.5], 0.03, STEEL);
  return done(m);
}

/// A cash machine under its own little roof, looking along +z. No bank's name: just the three letters.
function makeAtm() {
  const m = mesh(), stone = [0.86, 0.82, 0.74], panel = [0.16, 0.2, 0.26], LIT = 7 / 8;
  brick(m, 0, 0.06, 0, 1.3, 0.12, 1.1, [0.55, 0.52, 0.48]);
  brick(m, 0, 1.05, -0.12, 1.0, 1.9, 0.6, stone);
  brick(m, 0, 1.12, 0.2, 0.78, 1.1, 0.06, [1, 1, 1], TINTED);
  brick(m, 0, 1.36, 0.24, 0.46, 0.32, 0.03, [0.55, 0.8, 0.92], LIT);
  brick(m, 0, 1.05, 0.29, 0.5, 0.05, 0.14, panel); brick(m, 0.2, 0.92, 0.245, 0.2, 0.03, 0.03, panel); brick(m, -0.08, 0.84, 0.245, 0.36, 0.035, 0.03, panel);
  for (let i = 0; i < 9; i++) brick(m, -0.14 + (i % 3) * 0.07, 1.085, 0.26 + Math.floor(i / 3) * 0.035, 0.045, 0.015, 0.022, [0.8, 0.82, 0.84]);
  brick(m, 0, 1.88, 0.06, 1.1, 0.34, 0.3, panel);
  const y0 = 1.78, y1 = 1.98, z = 0.225, white = [1, 0.98, 0.9];
  for (const [a, b] of [[[-0.36, y0], [-0.28, y1]], [[-0.28, y1], [-0.2, y0]], [[-0.32, 1.85], [-0.24, 1.85]], [[-0.1, y1], [0.1, y1]], [[0, y0], [0, y1]], [[0.2, y0], [0.2, y1]], [[0.2, y1], [0.28, 1.86]], [[0.28, 1.86], [0.36, y1]], [[0.36, y1], [0.36, y0]]]) bar(m, [...a, z], [...b, z], 0.018, white, LIT);
  const eave = 0.72, ridge = [[-0.3, 2.5, -0.05], [0.3, 2.5, -0.05]], low = [[-eave, 2.08, 0.5], [eave, 2.08, 0.5], [eave, 2.08, -0.6], [-eave, 2.08, -0.6]], tile = [0.72, 0.36, 0.22];
  sheet(m, [low[0], low[1], ridge[1], ridge[0]], tile); sheet(m, [low[2], low[3], ridge[0], ridge[1]], tile);
  sheet(m, [low[1], low[2], ridge[1], ridge[1]], tile); sheet(m, [low[3], low[0], ridge[0], ridge[0]], tile); sheet(m, low, [0.35, 0.22, 0.14]);
  return done(m);
}

export const PLACE_PROPS = { atm: makeAtm };
export const RIDE_PROPS = { ride_bike: makeBike, ride_bike_far: makeBikeFar, ride_speedboat: makeSpeedboat };
