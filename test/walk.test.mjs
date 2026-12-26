// Walks the player through the whole house using the real colliders and physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHouse, D, roomAt } from '../src/house.js';
import { createPlayer, stepPlayer } from '../src/physics.js';

const { colliders } = buildHouse();

function walk(p, x, z, label) {
  for (let i = 0; i < 1500; i++) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.12) return;
    stepPlayer(p, (dx / d) * 2.2, (dz / d) * 2.2, false, 1 / 60, colliders);
  }
  assert.fail(`${label}: stuck at x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} z=${p.z.toFixed(2)} heading to ${x},${z}`);
}
const route = (p, pts, label) => pts.forEach(([x, z], i) => walk(p, x, z, `${label}[${i}]`));
const at = (p, y, label) => assert.ok(Math.abs(p.y - y) < 0.06, `${label}: y=${p.y.toFixed(2)} expected ${y}`);

// one storey of the dog-leg stair, from the entry strip up to the entry strip above
const flight = [[0.55, -4.9], [3.9, -4.9], [3.9, -3.4], [0.55, -3.4]];

test('outside stair reaches the verandah, then living room through the arch', () => {
  const p = createPlayer(5.7, 0, 8);
  route(p, [[5.7, 5.6], [5.7, 1.0]], 'front stair');
  at(p, D.h1, 'verandah');
  assert.equal(roomAt(p.x, p.y, p.z), 'First floor · Verandah');
  route(p, [[5.7, -1.5]], 'arch door');
  assert.equal(roomAt(p.x, p.y, p.z), 'First floor · Living & dining');
});

test('every room on the first floor is reachable from the living room', () => {
  const p = createPlayer(5.7, D.h1, -1.5);
  route(p, [[4.95, -1.8], [4.95, -4.6], [4.95, -6.4]], 'kitchen');
  assert.match(roomAt(p.x, p.y, p.z), /Kitchen/);
  route(p, [[5.3, -6.4], [5.3, -8.45], [7.0, -8.45]], 'bath');
  assert.match(roomAt(p.x, p.y, p.z), /Bathroom/);
  route(p, [[5.3, -8.45], [5.3, -6.6], [3.4, -6.6]], 'bedroom');
  assert.match(roomAt(p.x, p.y, p.z), /Bedroom/);
  route(p, [[0.55, -6.3], [0.55, -4.9], [0.55, -3.4], [0.55, -2.1]], 'study via stair hall');
  assert.match(roomAt(p.x, p.y, p.z), /Study/);
  route(p, [[1.8, -2.05], [3.6, -2.05]], 'back to living');
  assert.match(roomAt(p.x, p.y, p.z), /Living/);
});

test('side door leads in and the inside stair climbs to the terrace', () => {
  const p = createPlayer(-2.5, 0, -4.2);
  route(p, [[0.55, -4.2]], 'side door');
  at(p, 0, 'ground floor');
  for (const [name, y] of [['first', D.h1], ['second', D.h2], ['roof', D.h3]]) {
    route(p, flight, name);
    at(p, y, name);
  }
  route(p, [[0.55, -2.2], [3.0, -1.6], [5.6, -1.6]], 'terrace');
  at(p, D.h3, 'terrace');
  assert.match(roomAt(p.x, p.y, p.z), /Terrace/);
});

test('exterior walls stop the player', () => {
  const p = createPlayer(-3, 0, -8.5);
  for (let i = 0; i < 300; i++) stepPlayer(p, 2.2, 0, false, 1 / 60, colliders);
  assert.ok(p.x < 0, `walked through side wall to x=${p.x}`);
});

test('rooms on the second and ground floors are reachable too', () => {
  let p = createPlayer(0.55, D.h2, -4.9);
  route(p, [[0.55, -2.1], [1.8, -2.05], [3.6, -2.05], [4.95, -2.0], [4.95, -6.4], [5.3, -6.6], [3.4, -6.6]], 'second floor');
  assert.match(roomAt(p.x, p.y, p.z), /Master/);
  p = createPlayer(0.55, 0, -4.2);
  route(p, [[0.55, -2.1], [1.8, -2.05], [3.6, -2.05]], 'ground front');
  assert.match(roomAt(p.x, p.y, p.z), /Parking/);
  route(p, [[5.0, -3.0], [5.0, -6.4]], 'ground back');
  assert.match(roomAt(p.x, p.y, p.z), /Ground floor · Store/);
});
