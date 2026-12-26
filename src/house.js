// The house as data. No three.js here so it can be tested in Node.
// Axes: x = left→right along the front, y = up, z = toward the road.
// Origin: ground level at the front-left corner column.
// Dimensions were fitted to the site photo (see docs/DIMENSIONS.md).
export const D = {
  h1: 2.24, h2: 5.29, h3: 8.34, h4: 10.52, // floor levels
  width: 8.25, depth: 9.5,
  xa: 2.86, xb: 8.23, zv: 1.54,            // verandah columns
  towerW: 4.45, towerD: 5.6,
};
const { h1, h2, h3, h4, width: W, depth: DP, xa, xb, zv, towerW: TW, towerD: TD } = D;
const T = 0.25; // wall thickness
const SLAB = 0.13, BEAM = 0.32;
export const HOLE = { x0: 1.0, x1: TW, z0: -5.6, z1: -2.7 }; // inside stairwell

export function buildHouse() {
  const boxes = [], shapes = [], colliders = [], lamps = [];

  // faces order: +x -x +y -y +z -z
  function box(x0, x1, y0, y1, z0, z1, mat, opt = {}) {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return;
    const b = { x0, x1, y0, y1, z0, z1, mat, group: opt.group || 'shell' };
    boxes.push(b);
    if (opt.solid !== false) colliders.push(b);
    return b;
  }
  const deco = (x0, x1, y0, y1, z0, z1, mat, group = 'shell') => box(x0, x1, y0, y1, z0, z1, mat, { solid: false, group });
  const cyl = (a, b, r, mat, group = 'shell') => shapes.push({ type: 'cyl', a, b, r, mat, group });

  // Wall running along x (axis 'x', at z = [c0,c1]) or along z (at x = [c0,c1]).
  // out: which side is exterior (+1 / -1 / 0 = interior wall).
  // openings: [from, to, sill, head] measured along the wall, heights absolute.
  function wall(axis, c0, c1, a0, a1, y0, y1, openings = [], out = 0) {
    let mat = 'plaster';
    if (out) {
      const ext = axis === 'x' ? (out > 0 ? 4 : 5) : (out > 0 ? 0 : 1);
      mat = Array(6).fill('plaster'); mat[ext] = 'brick'; mat[2] = 'brick';
      const sides = axis === 'x' ? [0, 1] : [4, 5];
      sides.forEach((i) => (mat[i] = 'brick'));
    }
    const put = (u0, u1, v0, v1) => axis === 'x' ? box(u0, u1, v0, v1, c0, c1, mat) : box(c0, c1, v0, v1, u0, u1, mat);
    let u = a0;
    for (const [f, t, sill, head] of [...openings].sort((p, q) => p[0] - q[0])) {
      put(u, f, y0, y1);
      put(f, t, y0, Math.min(sill, y1));
      put(f, t, Math.max(head, y0), y1);
      u = t;
    }
    put(u, a1, y0, y1);
  }

  const column = (x, z, y0, y1, s = 0.28) => box(x - s / 2, x + s / 2, y0, y1, z - s / 2, z + s / 2, 'concrete');

  function weep(axis, plane, list, y, out) {
    for (const u of list) {
      const [p0, p1] = out > 0 ? [plane - 0.01, plane + 0.006] : [plane - 0.006, plane + 0.01];
      if (axis === 'x') deco(u - 0.06, u + 0.06, y - 0.06, y + 0.06, p0, p1, 'dark');
      else deco(p0, p1, y - 0.06, y + 0.06, u - 0.06, u + 0.06, 'dark');
    }
  }

  // ───────── floor slabs ─────────
  function slab(y, top) {
    const h = HOLE, m = ['concrete', 'concrete', top, 'ceiling', 'concrete', 'concrete'];
    box(0, W, y - SLAB, y, h.z1, 0, m);
    box(0, W, y - SLAB, y, -DP, h.z0, m);
    box(0, h.x0, y - SLAB, y, h.z0, h.z1, m);
    box(h.x1, W, y - SLAB, y, h.z0, h.z1, m);
  }
  slab(h1, 'tile'); slab(h2, 'tile'); slab(h3, 'screed');
  deco(0.02, W - 0.02, 0, 0.012, -DP + 0.02, -0.02, 'screed'); // ground floor screed
  deco(xa + 0.02, W - 0.02, 0, 0.012, 0, zv - 0.02, 'screed');

  // ───────── exterior walls, storey by storey ─────────
  const storeys = [
    { y0: 0, y1: h1 }, { y0: h1, y1: h2 }, { y0: h2, y1: h3 },
  ];
  storeys.forEach(({ y0, y1 }, i) => {
    const top = y1 - SLAB, wt = y1 - BEAM;
    // front-left bay (z = 0)
    const bay = i === 0 ? [] : i === 1 ? [[0.3, 2.3, h1 + 1.11, h1 + 2.6]] : [[0.31, 2.28, h2 + 0.88, h2 + 2.42]];
    wall('x', -T, 0, 0, xa - 0.14, y0, wt, bay, +1);
    // side with the green door (x = 0)
    const left = i === 0
      ? [[-7.74, -6.9, 1.06, 1.77], [-5.05, -3.4, 0, 1.86], [-1.9, -1.01, 1.12, 1.81]]
      : [[-8.6, -7.6, y0 + 0.9, y0 + 2.3], [-6.0, -5.05, y0, y0 + 2.2], [-1.92, -0.16, y0 + (i === 1 ? 1.45 : 0.9), y0 + 2.65]];
    wall('z', 0, T, -DP, -T, y0, wt, left, -1);
    // right side (x = W)
    const right = i === 0
      ? [[-8.2, -7.2, 1.1, 1.8]]
      : [[-8.6, -7.4, y0 + 1.0, y0 + 2.3], [-4.9, -3.5, y0 + 0.9, y0 + 2.4], [-2.2, -0.9, y0 + 0.9, y0 + 2.4]];
    wall('z', W - T, W, -DP, i === 0 ? zv : -T, y0, wt, right, +1);
    // back
    const back = i === 0
      ? [[5.6, 6.6, 1.1, 1.8]]
      : [[1.2, 2.8, y0 + 0.9, y0 + 2.3], [4.6, 5.8, y0 + 1.1, y0 + 2.3], [6.8, 7.5, y0 + 1.6, y0 + 2.3]];
    wall('x', -DP, -DP + T, T, W - T, y0, wt, back, -1);
    // perimeter ring beam
    box(0, W, wt, top, -T, 0, 'concrete');
    box(0, W, wt, top, -DP, -DP + T, 'concrete');
    box(0, T, wt, top, -DP + T, -T, 'concrete');
    box(W - T, W, wt, top, -DP + T, -T, 'concrete');
  });

  // ground storey projects forward under the verandah
  wall('x', zv - T, zv, xa - 0.14, W - T, 0, h1 - BEAM, [], +1);
  wall('z', xa - 0.14, xa - 0.14 + T, 0, zv - T, 0, h1 - BEAM, [], -1);
  box(xa - 0.14, W, h1 - BEAM, h1 - SLAB, zv - T, zv, 'concrete');
  box(xa - 0.14, xa + 0.14, h1 - BEAM, h1 - SLAB, 0, zv - T, 'concrete');

  // structural columns
  for (const z of [-0.13, -2.45, -5.75, -DP + 0.14]) column(0.12, z, 0, h3);
  for (const z of [-5.75, -DP + 0.14]) { column(W - 0.12, z, 0, h3); column(4.1, z, 0, h3); }
  column(xa, -0.13, 0, h3);
  column(W - 0.12, -0.13, 0, h3);
  column(xa, zv - 0.14, 0, h3);
  column(xb - 0.12, zv - 0.14, 0, h3 + 1.55, 0.3);

  // ground-floor plinth render and weep holes
  deco(-0.015, xa - 0.14, 0, 0.72, 0, 0.015, 'render');
  deco(xa - 0.155, W + 0.015, 0, 0.72, zv, zv + 0.015, 'render');
  deco(xa - 0.155, xa - 0.14, 0, 0.72, 0.015, zv, 'render');
  deco(-0.015, 0, 0, 0.72, -3.4, 0, 'render');
  deco(-0.015, 0, 0, 0.72, -DP, -5.05, 'render');
  weep('x', 0, [0.65, 1.35, 1.95, 2.5], 0.9, 1);
  weep('x', zv, [3.3, 3.9, 4.8, 5.5, 6.2, 7.0], 0.9, 1);
  weep('z', 0, [-0.6, -1.35, -2.1, -6.0, -8.3, -9.0], 0.9, -1);
  for (const y of [h2 + 0.45, h3 + 0.55]) weep('x', 0, [0.5, 1.4, 2.2], y, 1);

  // ───────── green shutters and doors ─────────
  for (const [a, b, s, hd] of [[-7.74, -6.9, 1.06, 1.77], [-1.9, -1.01, 1.12, 1.81]]) {
    box(0.03, 0.09, s, hd, a, b, 'green');
    deco(0.015, 0.03, s, hd, (a + b) / 2 - 0.012, (a + b) / 2 + 0.012, 'greenDark');
  }
  // side door stands open so you can walk in
  box(0.05, 0.85, 0, 1.84, -5.06, -5.0, 'green', { solid: false });
  deco(0.03, 0.09, 0, 1.84, -5.04, -4.99, 'greenDark');
  deco(-0.02, 0.06, 0, 1.86, -3.4, -3.33, 'greenDark');

  // ───────── verandah: slabs, beams, arches ─────────
  const vx0 = xa - 0.16, vx1 = W + 0.12, vz = zv + 0.14;
  for (const y of [h1, h2, h3]) {
    box(vx0, vx1, y - SLAB, y, 0, vz, ['concrete', 'concrete', y === h3 ? 'screed' : 'tile', 'ceiling', 'concrete', 'concrete']);
    if (y > h1) {
      box(vx0, vx1, y - BEAM, y - SLAB, zv - 0.25, zv, 'concrete');
      box(vx0, xa + 0.1, y - BEAM, y - SLAB, 0, zv - 0.25, 'concrete');
      box(W - 0.22, vx1, y - BEAM, y - SLAB, 0, zv - 0.25, 'concrete');
    }
    // starter bars left sticking out of the slab
    for (let x = vx0 + 0.15; x < vx1; x += 0.27) cyl([x, y - 0.06, vz - 0.05], [x + 0.1, y + 0.05 + 0.08 * Math.sin(x * 17), vz + 0.42], 0.011, 'rust');
  }
  for (const [y0, y1] of [[h1, h2], [h2, h3]]) {
    const spring = y0 + 1.93, apex = y0 + (y0 === h1 ? 2.46 : 2.37);
    const win = y0 === h1 ? [7.3, 8.0, h1 + 0.95, h1 + 2.06] : [7.24, 8.0, h2 + 0.9, h2 + 1.93];
    wall('x', -0.45, -0.2, xa + 0.14, W - T, y0, y1 - SLAB, [[3.25, 3.6, y0 + 0.9, y0 + 2.2], [4.7, 6.72, y0, spring], win], +1);
    // the wall() call leaves a rectangular hole above the spring line; fill it with an arch
    shapes.push({ type: 'arch', x0: 4.7, x1: 6.72, spring, apex, top: y1 - SLAB, z0: -0.45, z1: -0.2, group: 'shell' });
    // red brick pier beside the verandah
    box(xa - 0.14, xa + 0.14, y0, y1 - BEAM, 0, 0.42, 'redbrick');
  }
  // remove the lintel boxes that the arch replaces
  for (const list of [boxes, colliders])
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (b.z0 === -0.45 && b.z1 === -0.2 && Math.abs(b.x0 - 4.7) < 1e-6 && Math.abs(b.x1 - 6.72) < 1e-6 && b.y0 > h1 + 0.1 && Math.abs(b.y0 - h2) > 0.1) list.splice(i, 1);
    }

  // ───────── white drip ledges (left bay and side) ─────────
  for (const y of [h2, h3]) {
    deco(-0.26, xa - 0.1, y - 0.09, y - 0.01, 0, 0.26, 'white');
    deco(-0.26, 0, y - 0.09, y - 0.01, -DP - 0.1, 0, 'white');
    for (let z = -0.5; z > -DP; z -= 0.55) deco(-0.2, 0, y - 0.3, y - 0.09, z - 0.04, z + 0.04, 'wood');
  }
  // brick course at first floor level
  for (let x = 0.02; x < xa - 0.2; x += 0.13) deco(x, x + 0.1, h1 - 0.02, h1 + 0.07, 0, 0.07, 'redbrick');

  // ───────── side projections ─────────
  // first-floor side balcony
  box(-0.82, 0, h1 - 0.14, h1, -6.5, -0.7, 'concrete');
  for (let z = -6.45; z < -0.75; z += 0.14) deco(-0.86, -0.72, h1, h1 + 0.07, z, z + 0.11, 'redbrick');
  cyl([-0.76, h1, -3.3], [-0.76, h1 + 2.1, -3.3], 0.07, 'concrete');
  cyl([-0.76, h1, -6.4], [-0.76, h2 + 2.6, -6.4], 0.07, 'concrete');
  // brick box under the second floor
  box(-0.82, 0, h1 + 2.1, h1 + 2.22, -6.45, -2.65, 'concrete');
  box(-0.82, -0.7, h1 + 2.22, h2 - 0.1, -6.45, -2.65, 'brick');
  box(-0.7, 0, h1 + 2.22, h2 - 0.1, -2.77, -2.65, 'brick');
  deco(-1.0, 0, h2 - 0.1, h2 - 0.01, -6.55, -2.55, 'white');
  // small rear balcony one level up
  box(-0.7, 0, h2 - 0.12, h2, -9.4, -7.3, 'concrete');
  box(-0.7, -0.58, h2, h2 + 0.7, -9.4, -7.3, 'brick');
  cyl([-0.64, h2 + 0.7, -7.4], [-0.64, h3, -7.4], 0.06, 'concrete');
  cyl([-0.64, h2 + 0.7, -9.3], [-0.64, h3 + 0.5, -9.3], 0.06, 'concrete');
  deco(-0.9, 0, h3 - 0.12, h3 - 0.03, -9.55, -7.2, 'white');
  // poles and washing
  cyl([0.1, h2 + 0.25, -5.2], [-2.0, h2 + 0.45, -5.2], 0.045, 'wood');
  cyl([0.1, h1 + 1.05, -5.6], [-1.9, h1 + 0.9, -5.6], 0.04, 'wood');
  cyl([-0.84, h1 + 1.55, -3.4], [-0.84, h1 + 1.55, -6.3], 0.008, 'dark');
  deco(-0.87, -0.83, h1 + 0.85, h1 + 1.55, -4.55, -4.05, 'clothA');
  deco(-0.87, -0.83, h1 + 1.1, h1 + 1.55, -5.4, -4.75, 'clothB');

  // ───────── roof room (stair head) ─────────
  const tt = h4 - SLAB;
  wall('x', -T, 0, 0, TW, h3, tt, [[2.95, 3.72, h3 + 0.86, h3 + 1.93]], +1);
  wall('z', 0, T, -TD, -T, h3, tt, [], -1);
  wall('x', -TD, -TD + T, T, TW, h3, tt, [], -1);
  wall('z', TW - T, TW, -TD + T, -T, h3, tt, [[-2.2, -1.1, h3, h3 + 2.0]], +1);
  box(0, TW, tt, h4, -TD, 0, ['concrete', 'concrete', 'screed', 'ceiling', 'concrete', 'concrete']);
  column(0.12, -0.13, h3, h4); column(TW - 0.12, -0.13, h3, h4); column(0.12, -TD + 0.14, h3, h4);
  cyl([3.3, h3 + 0.9, -0.12], [3.2, h3 + 1.9, -0.12], 0.05, 'wood');
  // shuttering boards still nailed round the top
  deco(-0.14, TW + 0.14, h4 - 0.14, h4 + 0.02, 0, 0.1, 'wood');
  deco(-0.1, 0, h4 - 0.14, h4 + 0.02, -TD - 0.1, 0, 'wood');
  for (let x = 0.1; x < TW; x += 0.34) deco(x, x + 0.07, h4 - 0.34, h4 + 0.05, 0.1, 0.13, 'wood');
  for (let z = -0.2; z > -TD; z -= 0.34) deco(-0.13, -0.1, h4 - 0.34, h4 + 0.05, z - 0.07, z, 'wood');
  for (const [x, y, z, n] of [[0.12, h4, -0.13, 4], [0.12, h4, -TD + 0.14, 4], [TW - 0.12, h4, -0.13, 3], [xb - 0.12, h3 + 1.55, zv - 0.14, 4], [W - 0.12, h3, -DP + 0.14, 4], [0.12, h3, -DP + 0.14, 4], [4.1, h3, -DP + 0.14, 4]])
    for (let i = 0; i < n; i++) {
      const dx = (i % 2) * 0.14 - 0.07, dz = (i > 1 ? 1 : -1) * 0.07;
      cyl([x + dx, y, z + dz], [x + dx * 1.3, y + 0.55 + 0.12 * (i % 3), z + dz], 0.011, 'rust');
    }

  // ───────── bamboo props ─────────
  for (const [x, lean] of [[0.45, 0.12], [0.8, -0.05], [1.55, 0.22]]) cyl([x, h2, -0.15], [x + lean, h3 - BEAM, -0.15], 0.045, 'bamboo');
  cyl([1.45, h1, -0.6], [1.45, h2 - SLAB, -0.6], 0.04, 'bamboo');

  // ───────── outside stair up to the verandah ─────────
  const sx0 = 4.36, sx1 = 7.25, nStep = 10, land = 0.56;
  const rise = (h1 - land) / nStep, going = (4.35 - vz) / nStep;
  for (let i = 0; i < nStep; i++) {
    const top = h1 - (i + 1) * rise;
    box(sx0, sx1, top - 0.24, top + 0.0, vz + i * going, vz + (i + 1) * going, 'step');
  }
  box(sx0, sx1, land - 0.2, land, 4.35, 4.98, 'step');
  for (const x of [sx0 + 0.14, sx1 - 0.14]) column(x, 4.75, 0, land - 0.2, 0.24);
  box(sx0, sx1, 0, 0.37, 4.98, 5.25, 'earth');
  box(sx0, sx1, 0, 0.19, 5.25, 5.55, 'earth');

  // ───────── inside dog-leg stair ─────────
  for (const [yb, yt] of [[0, h1], [h1, h2], [h2, h3]]) {
    const half = Math.round((yt - yb) / 2 / 0.17), r = (yt - yb) / 2 / half, t = 2.35 / half, mid = (yb + yt) / 2;
    for (let i = 0; i < half; i++) {
      const a = yb + (i + 1) * r, b = mid + (i + 1) * r;
      box(1.0 + i * t, 1.0 + (i + 1) * t, a - 0.2, a, -5.35, -4.2, 'step');
      box(3.35 - (i + 1) * t, 3.35 - i * t, b - 0.2, b, -4.1, -2.95, 'step');
    }
    box(3.35, TW - 0.05, mid - 0.16, mid, -5.35, -2.95, 'step');
  }
  // guard rail at the top of the stairwell
  box(1.0, 3.35, h3, h3 + 1.0, -4.18, -4.12, 'rail');
  box(0.96, 1.02, h3, h3 + 1.0, -5.35, -4.12, 'rail');

  // ───────── interior partitions ─────────
  const door = (from, y0) => [from, from + 0.95, y0, y0 + 2.05];
  const floors = [{ y: 0, c: h1 - SLAB }, { y: h1, c: h2 - SLAB }, { y: h2, c: h3 - SLAB }];
  floors.forEach(({ y, c }, i) => {
    const dh = i === 0 ? 1.9 : 2.1;
    const dr = (a, b) => [a, b, y, y + dh];
    wall('x', -2.95, -2.7, T, TW, y, c, [dr(0.27, 1.0)]);           // stair hall, front side
    wall('x', -5.6, -5.35, T, TW, y, c, [dr(0.27, 1.0)]);           // stair hall, back side
    wall('z', TW - 0.02, TW + 0.1, -5.35, -2.95, y, c, []);         // stair hall, end
    wall('z', 2.7, 2.85, -2.7, i === 0 ? -T : -T, y, c, [dr(-2.55, -1.55)]);
    wall('x', -5.6, -5.45, TW, W - T, y, c, [dr(4.5, 5.45)]);      // living / rear
    wall('z', 4.05, 4.17, -DP + T, -5.6, y, c, [dr(-7.1, -6.1)]);   // rear rooms
    if (i > 0) {                                                    // bathroom
      wall('z', 6.3, 6.4, -DP + T, -7.6, y, c, [dr(-8.9, -8.05)]);
      wall('x', -7.6, -7.5, 6.3, W - T, y, c, []);
    }
  });
  wall('x', -2.95, -2.7, T, TW - T, h3, h4 - SLAB, [door(0.12, h3)]);

  furnish({ box, deco, cyl, lamps });
  siteProps({ box, deco, cyl });
  return { boxes, shapes, colliders, lamps };
}

// ───────── furniture (design placeholder until real room data exists) ─────────
function furnish({ box, deco, cyl, lamps }) {
  const F = 'furniture';
  const solid = (x0, x1, y0, y1, z0, z1, m) => box(x0, x1, y0, y1, z0, z1, m, { group: F });
  const soft = (x0, x1, y0, y1, z0, z1, m) => deco(x0, x1, y0, y1, z0, z1, m, F);
  const lamp = (x, y, z) => { soft(x - 0.18, x + 0.18, y - 0.04, y, z - 0.18, z + 0.18, 'lamp'); lamps.push([x, y - 0.3, z]); };

  function table(x, y, z, w, d, h, m = 'wood') {
    solid(x - w / 2, x + w / 2, y + h - 0.05, y + h, z - d / 2, z + d / 2, m);
    for (const i of [-1, 1]) for (const j of [-1, 1]) soft(x + i * (w / 2 - 0.08) - 0.03, x + i * (w / 2 - 0.08) + 0.03, y, y + h - 0.05, z + j * (d / 2 - 0.08) - 0.03, z + j * (d / 2 - 0.08) + 0.03, m);
  }
  function chair(x, y, z, back) {
    soft(x - 0.2, x + 0.2, y + 0.42, y + 0.47, z - 0.2, z + 0.2, 'woodDark');
    soft(x - 0.2, x + 0.2, y + 0.47, y + 0.95, z + back * 0.17, z + back * 0.2 + 0.01, 'woodDark');
    for (const i of [-1, 1]) for (const j of [-1, 1]) soft(x + i * 0.16 - 0.02, x + i * 0.16 + 0.02, y, y + 0.42, z + j * 0.16 - 0.02, z + j * 0.16 + 0.02, 'woodDark');
  }
  function bed(x0, x1, y, z0, z1, cover) { // headboard at z0
    solid(x0, x1, y, y + 0.32, z0, z1, 'woodDark');
    soft(x0 + 0.04, x1 - 0.04, y + 0.32, y + 0.52, z0 + 0.04, z1 - 0.04, 'linen');
    soft(x0 + 0.02, x1 - 0.02, y + 0.44, y + 0.55, z0 + 0.6, z1 - 0.02, cover);
    for (const px of [0.27, 0.73]) soft(x0 + (x1 - x0) * px - 0.27, x0 + (x1 - x0) * px + 0.27, y + 0.52, y + 0.64, z0 + 0.12, z0 + 0.48, 'white');
    solid(x0, x1, y, y + 1.0, z0 - 0.08, z0, 'woodDark');
  }
  function wardrobe(x0, x1, y, z0, z1) {
    solid(x0, x1, y, y + 2.1, z0, z1, 'wood');
    soft(x0 - 0.01, x0, y + 0.05, y + 2.05, (z0 + z1) / 2 - 0.008, (z0 + z1) / 2 + 0.008, 'dark');
    for (const k of [-0.07, 0.07]) soft(x0 - 0.04, x0, y + 1.0, y + 1.2, (z0 + z1) / 2 + k - 0.012, (z0 + z1) / 2 + k + 0.012, 'metal');
  }
  function sofa(x0, x1, y, z0, z1, side, m) { // side: where the backrest sits, 'x1' or 'z0'
    solid(x0, x1, y, y + 0.42, z0, z1, m);
    if (side === 'x1') { solid(x1 - 0.22, x1, y + 0.42, y + 0.92, z0, z1, m); for (const [a, b] of [[z0, z0 + 0.18], [z1 - 0.18, z1]]) soft(x0, x1, y + 0.42, y + 0.64, a, b, m); }
    else { solid(x0, x1, y + 0.42, y + 0.92, z0, z0 + 0.22, m); for (const [a, b] of [[x0, x0 + 0.18], [x1 - 0.18, x1]]) soft(a, b, y + 0.42, y + 0.64, z0, z1, m); }
  }
  function plant(x, y, z) {
    cyl([x, y, z], [x, y + 0.35, z], 0.14, 'terracotta', F);
    for (let i = 0; i < 7; i++) cyl([x, y + 0.3, z], [x + Math.cos(i * 2.4) * 0.28, y + 0.7 + (i % 3) * 0.15, z + Math.sin(i * 2.4) * 0.28], 0.035, 'leaf', F);
  }
  function bathroom(y) {
    soft(6.4, 8.0, y + 0.012, y + 0.02, -9.25, -7.6, 'bathTile');
    solid(7.45, 7.95, y, y + 0.42, -9.2, -8.6, 'white');
    solid(7.45, 7.95, y + 0.42, y + 0.85, -9.24, -9.08, 'white');
    solid(7.4, 8.0, y + 0.75, y + 0.88, -8.2, -7.65, 'white');
    soft(7.99, 8.0, y + 1.15, y + 1.85, -8.15, -7.7, 'mirror');
    cyl([6.75, y + 2.1, -9.25], [6.75, y + 2.1, -9.0], 0.03, 'metal', F);
  }

  // ── ground: parking, store, spare room
  const g = 0;
  for (const x of [3.6, 4.5]) { // two parked bikes
    for (const z of [-1.6, -0.5]) { cyl([x - 0.04, 0.32, z], [x + 0.04, 0.32, z], 0.32, 'dark', F); }
    solid(x - 0.14, x + 0.14, 0.4, 0.75, -1.6, -0.55, x < 4 ? 'red' : 'blue');
    soft(x - 0.3, x + 0.3, 1.0, 1.04, -0.6, -0.54, 'metal');
  }
  for (let i = 0; i < 9; i++) solid(7.0, 7.9, g + (i % 3) * 0.18, g + (i % 3) * 0.18 + 0.17, -4.9 + Math.floor(i / 3) * 0.45, -4.5 + Math.floor(i / 3) * 0.45, 'sack');
  solid(0.35, 0.9, 0, 1.4, -1.6, -0.3, 'woodDark');
  bed(0.35, 1.45, g, -9.1, -7.2, 'clothB');
  table(3.3, g, -8.9, 0.9, 0.55, 0.75);
  chair(3.3, g, -8.35, 1);
  lamp(5.5, h1 - SLAB, -2.0); lamp(1.3, h1 - SLAB, -1.4); lamp(2.0, h1 - SLAB, -7.5); lamp(6.0, h1 - SLAB, -7.5);

  // ── first floor: study, living & dining, bedroom, kitchen, bath
  let y = h1;
  table(1.0, y, -0.65, 1.2, 0.6, 0.76); chair(1.0, y, -1.15, -1);
  soft(0.75, 1.25, y + 0.76, y + 1.08, -0.5, -0.46, 'screen');
  solid(2.35, 2.68, y, y + 1.8, -1.0, -0.3, 'woodDark');
  for (let k = 0; k < 4; k++) soft(2.33, 2.36, y + 0.25 + k * 0.4, y + 0.53 + k * 0.4, -0.93, -0.4, ['red', 'blue', 'clothA', 'linen'][k]);
  sofa(7.05, 7.95, y, -3.9, -1.5, 'x1', 'sofa');
  sofa(5.75, 7.35, y, -5.4, -4.6, 'z0', 'sofa');
  table(5.9, y, -2.9, 0.9, 0.6, 0.4, 'woodDark');
  soft(4.7, 7.0, y + 0.012, y + 0.02, -4.3, -1.6, 'rug');
  solid(2.86, 3.25, y, y + 0.45, -1.4, -0.3, 'wood');
  soft(2.86, 2.9, y + 0.85, y + 1.6, -1.35, -0.35, 'screen');
  table(6.45, y, -6.8, 1.1, 0.75, 0.76);
  for (const dx of [-0.28, 0.28]) { chair(6.45 + dx, y, -7.35, -1); chair(6.45 + dx, y, -6.25, 1); }
  solid(4.2, 4.75, y, y + 0.86, -9.25, -7.3, 'wood');
  soft(4.18, 4.8, y + 0.86, y + 0.9, -9.25, -7.3, 'granite');
  solid(4.75, 6.3, y, y + 0.86, -9.25, -8.7, 'wood');
  soft(4.75, 6.3, y + 0.86, y + 0.9, -9.25, -8.65, 'granite');
  soft(4.3, 4.65, y + 0.9, y + 0.93, -8.5, -8.1, 'dark');
  soft(5.3, 6.0, y + 0.9, y + 0.93, -9.1, -8.8, 'metal');
  solid(7.3, 7.95, y, y + 1.75, -6.35, -5.7, 'metal');
  bed(1.1, 2.8, y, -9.1, -7.0, 'clothA');
  wardrobe(3.45, 4.0, y, -9.2, -7.6);
  plant(7.6, y, -0.75); plant(3.1, y, 1.1); plant(7.7, y, -5.2);
  bathroom(y);
  lamp(5.8, h2 - SLAB, -2.8); lamp(1.4, h2 - SLAB, -1.4); lamp(2.0, h2 - SLAB, -7.6); lamp(5.3, h2 - SLAB, -7.6); lamp(2.2, h2 - SLAB, -4.2);

  // ── second floor: bedroom 2, family lounge, master bedroom, pooja corner, bath
  y = h2;
  // bed with its head on the side wall, clear of both doors
  solid(0.34, 2.25, y, y + 0.32, -1.65, -0.35, 'woodDark');
  soft(0.38, 2.21, y + 0.32, y + 0.52, -1.61, -0.39, 'linen');
  soft(0.95, 2.23, y + 0.44, y + 0.55, -1.63, -0.37, 'clothB');
  soft(0.45, 0.8, y + 0.52, y + 0.64, -1.45, -0.55, 'white');
  solid(0.26, 0.34, y, y + 1.0, -1.65, -0.35, 'woodDark');
  sofa(5.75, 7.5, y, -5.4, -4.55, 'z0', 'sofa2');
  table(5.95, y, -3.6, 1.0, 0.55, 0.4);
  soft(4.6, 7.2, y + 0.012, y + 0.02, -4.4, -1.7, 'rug2');
  solid(2.86, 3.2, y, y + 0.5, -1.4, -0.3, 'woodDark');
  soft(2.86, 2.9, y + 0.9, y + 1.6, -1.35, -0.35, 'screen');
  solid(7.4, 7.95, y, y + 0.7, -2.6, -1.6, 'wood');
  soft(7.6, 7.9, y + 0.7, y + 1.15, -2.3, -1.9, 'brass');
  bed(1.0, 3.0, y, -9.1, -6.9, 'rug');
  solid(0.4, 0.85, y, y + 0.5, -9.2, -8.75, 'wood');
  wardrobe(3.45, 4.0, y, -9.2, -7.4);
  table(5.0, y, -8.9, 1.2, 0.55, 0.76); chair(5.0, y, -8.35, 1);
  solid(7.55, 7.95, y, y + 1.9, -6.9, -6.0, 'woodDark');
  plant(7.6, y, -0.75); plant(3.2, y, 1.1);
  bathroom(y);
  lamp(5.8, h3 - SLAB, -2.8); lamp(1.4, h3 - SLAB, -1.4); lamp(2.0, h3 - SLAB, -7.6); lamp(5.3, h3 - SLAB, -7.6); lamp(2.2, h3 - SLAB, -4.2);

  // ── roof room
  solid(0.4, 1.3, h3, h3 + 0.55, -0.75, -0.3, 'woodDark');
  soft(0.6, 1.1, h3 + 0.55, h3 + 0.95, -0.45, -0.35, 'brass');
  soft(0.4, 2.4, h3 + 0.012, h3 + 0.02, -2.3, -0.9, 'rug');
  lamp(2.2, h4 - SLAB, -1.4);
}

// ───────── things lying around the building ─────────
function siteProps({ box, deco, cyl }) {
  // water tank and pipe work on the verandah
  cyl([7.55, h1, 0.9], [7.55, h1 + 0.75, 0.9], 0.38, 'tank');
  box(7.2, 7.9, h1, h1 + 0.75, 0.55, 1.25, 'invisible');
  cyl([5.95, h1, 1.3], [5.95, h1 + 1.75, 1.3], 0.025, 'blue');
  deco(5.93, 6.06, h1 + 1.75, h1 + 1.95, 1.28, 1.32, 'clothC');
  let prev;
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12), pt = [6.25 - 0.55 * Math.cos(a), h1 + 0.5 * Math.sin(a), 1.45];
    if (prev) cyl(prev, pt, 0.025, 'white');
    prev = pt;
  }
  for (let i = 0; i < 6; i++) cyl([6.3 + i * 0.05, h2 + 0.05 + (i % 3) * 0.07, -0.15], [5.5 + i * 0.07, h2 + 0.15 + (i % 2) * 0.1, -0.05], 0.035, 'wood');
  deco(xa - 0.1, xa + 0.3, h2 + 2.05, h2 + 2.22, zv - 0.02, zv + 0.14, 'white'); // flood light
  // ladder against the side balcony
  for (const dz of [-0.2, 0.2]) cyl([-1.75, 0, -2.45 + dz], [-0.8, h1 + 0.45, -2.45 + dz], 0.035, 'bamboo');
  for (let i = 1; i < 9; i++) { const k = i / 9.4; cyl([-1.75 + 0.95 * k, (h1 + 0.45) * k, -2.65], [-1.75 + 0.95 * k, (h1 + 0.45) * k, -2.25], 0.025, 'bamboo'); }
  // bicycle under the stair
  for (const x of [5.0, 6.05]) for (let i = 0; i < 16; i++) {
    const p = (k) => [x + 0.33 * Math.cos((k / 16) * 6.283), 0.34 + 0.33 * Math.sin((k / 16) * 6.283), 1.9];
    cyl(p(i), p(i + 1), 0.022, 'dark');
  }
  for (const [a, b] of [[[5.0, 0.34], [5.4, 0.75]], [[5.4, 0.75], [5.9, 0.72]], [[5.9, 0.72], [6.05, 0.34]], [[5.4, 0.75], [5.55, 0.34]], [[5.55, 0.34], [5.9, 0.72]], [[5.4, 0.75], [5.33, 0.92]], [[5.9, 0.72], [5.95, 1.02]]])
    cyl([a[0], a[1], 1.9], [b[0], b[1], 1.9], 0.02, 'dark');
  deco(5.22, 5.46, 0.9, 0.95, 1.85, 1.95, 'dark');
  // timber pile, post, gravel cone
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x = -0.4 + rnd() * 5.0, z = 3.1 + rnd() * 2.6 + (x > 3.9 ? 2.6 : 0), a = rnd() * 6.28, l = 0.5 + rnd() * 0.8, y = 0.04 + rnd() * 0.18 * (x > 1 ? 1.4 : 0.5);
    cyl([x - Math.cos(a) * l, y, z - Math.sin(a) * l], [x + Math.cos(a) * l, y + rnd() * 0.12, z + Math.sin(a) * l], 0.04, rnd() > 0.5 ? 'wood' : 'woodPale');
  }
  cyl([3.65, 0, 2.5], [3.5, 1.15, 2.4], 0.06, 'wood');
  // litter near the side door
  for (let i = 0; i < 60; i++) {
    const x = -2.6 + rnd() * 2.4, z = -7 + rnd() * 7.5, w = 0.06 + rnd() * 0.18;
    deco(x, x + w, 0.005, 0.02 + rnd() * 0.05, z, z + w * 0.7, ['white', 'sack', 'blue', 'linen', 'redbrick'][Math.floor(rnd() * 5)]);
  }
}

// Name of the space containing a point, for the on-screen label.
export function roomAt(x, y, z) {
  const inX = x > -0.05 && x < W + 0.05;
  const level = y > h3 - 0.3 ? 3 : y > h2 - 0.3 ? 2 : y > h1 - 0.3 ? 1 : 0;
  const floor = ['Ground floor', 'First floor', 'Second floor', 'Roof'][level];
  const inHouse = inX && z <= 0 && z >= -DP;
  const stair = x < TW && z < -2.7 && z > -5.6;
  if (y > h4 - 0.3 && x < TW && z > -TD && z < 0) return 'Roof · Top of stair room';
  if (inX && x > xa - 0.2 && z > -0.33 && z < zv + 0.2) {
    if (level === 0 && z < zv) return `${floor} · Parking`;
    if (level === 1 || level === 2) return `${floor} · Verandah`;
  }
  if (!inHouse) {
    if (level === 3 && inX && z > 0 && z < zv + 0.2) return 'Roof · Terrace';
    if (y > 0.4 && z > zv && x > 4.2 && x < 7.4 && z < 5.6) return 'Front stair';
    return level === 1 && x < 0 && x > -0.9 ? 'First floor · Side balcony' : 'Outside · Plot';
  }
  if (level === 3) return x < TW && z > -TD ? (stair ? 'Roof · Stair room' : 'Roof · Pooja room') : 'Roof · Terrace';
  if (stair) return `${floor} · Stair hall`;
  if (z < -5.6) {
    if (level === 0) return x < 4.1 ? 'Ground floor · Spare room' : 'Ground floor · Store';
    if (x > 6.3 && z < -7.55) return `${floor} · Bathroom`;
    if (x < 4.1) return level === 1 ? 'First floor · Bedroom' : 'Second floor · Master bedroom';
    return level === 1 ? 'First floor · Kitchen & dining' : 'Second floor · Dressing & study';
  }
  if (x < 2.8 && z > -2.7) return ['Ground floor · Store', 'First floor · Study', 'Second floor · Bedroom 2'][level];
  return ['Ground floor · Parking', 'First floor · Living & dining', 'Second floor · Family lounge'][level];
}
