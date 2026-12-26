// Player = vertical square prism against axis-aligned boxes. Units: metres, y up.
export const PLAYER = { radius: 0.22, height: 1.68, eye: 1.58, step: 0.36 };

export const createPlayer = (x, y, z) => ({ x, y, z, vy: 0, grounded: false });

const hits = (b, x, y, z) =>
  x + PLAYER.radius > b.x0 && x - PLAYER.radius < b.x1 &&
  z + PLAYER.radius > b.z0 && z - PLAYER.radius < b.z1 &&
  y + PLAYER.height > b.y0 && y < b.y1;

const blocked = (boxes, x, y, z) => boxes.some((b) => hits(b, x, y, z));

function slide(p, dx, dz, boxes) {
  const x = p.x + dx, z = p.z + dz;
  if (!blocked(boxes, x, p.y, z)) { p.x = x; p.z = z; return; }
  if (!p.grounded) return;
  // step up onto the lowest ledge that clears the way
  let top = p.y;
  for (const b of boxes) if (hits(b, x, p.y, z)) top = Math.max(top, b.y1);
  const rise = top - p.y;
  if (rise <= PLAYER.step && !blocked(boxes, x, top + 1e-3, z)) { p.x = x; p.y = top + 1e-3; p.z = z; }
}

export function stepPlayer(p, vx, vz, jump, dt, boxes) {
  const n = Math.max(1, Math.ceil((Math.hypot(vx, vz) * dt) / 0.08));
  for (let i = 0; i < n; i++) {
    slide(p, (vx * dt) / n, 0, boxes);
    slide(p, 0, (vz * dt) / n, boxes);
  }
  if (jump && p.grounded) { p.vy = 4.2; p.grounded = false; }
  p.vy -= 12 * dt;
  let y = p.y + p.vy * dt;
  // stick to descending stairs instead of hopping
  const snap = p.grounded && p.vy < 0;
  if (snap) y = p.y - PLAYER.step;
  let floor = 0, ceil = Infinity;
  for (const b of boxes) {
    if (!(p.x + PLAYER.radius > b.x0 && p.x - PLAYER.radius < b.x1 && p.z + PLAYER.radius > b.z0 && p.z - PLAYER.radius < b.z1)) continue;
    if (b.y1 <= p.y + 0.02) floor = Math.max(floor, b.y1);
    else if (b.y0 >= p.y + PLAYER.height - 0.02) ceil = Math.min(ceil, b.y0);
  }
  if (p.vy <= 0 && y <= floor) { p.y = floor; p.vy = 0; p.grounded = true; return; }
  if (snap) { y = p.y + p.vy * dt; }
  if (y + PLAYER.height > ceil) { y = ceil - PLAYER.height; p.vy = Math.min(p.vy, 0); }
  p.y = y;
  p.grounded = false;
}
