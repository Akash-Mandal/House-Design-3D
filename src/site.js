// The surroundings seen in the panoramas: road, paddy fields, material heaps,
// the neighbour's boundary wall, poles, palms and trees.
import * as THREE from 'three';

export const ROAD = { z0: 15.5, z1: 22 };

export function buildSite(scene, M, addBox, colliders) {
  let s = 99;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  function plane(w, d, x, y, z, mat) {
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
  }
  plane(900, 900, 0, -0.03, 0, M.paddy);
  plane(70, 42, 0, -0.012, -4, M.grass);
  plane(9, 9, -1.5, -0.006, 0, M.earth);
  plane(11, 5, 5, -0.004, 4, M.earth);
  plane(900, ROAD.z1 - ROAD.z0 + 3, 0, -0.002, (ROAD.z0 + ROAD.z1) / 2, M.earth);
  plane(900, ROAD.z1 - ROAD.z0, 0, 0.004, (ROAD.z0 + ROAD.z1) / 2, M.road);
  for (const z of [ROAD.z0 + 0.25, ROAD.z1 - 0.25]) plane(900, 0.14, 0, 0.008, z, M.white);
  for (let x = -200; x < 200; x += 7) plane(3, 0.14, x, 0.008, (ROAD.z0 + ROAD.z1) / 2, M.white);

  function mesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  // stone chips and sand
  const heap = new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, 1.6);
  const p = heap.attributes.position, uv = heap.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.12 * Math.sin(a * 3) + 0.08 * Math.sin(a * 7); // ragged edge
    p.setXYZ(i, p.getX(i) * 4.2 * k, p.getY(i) * 0.4, p.getZ(i) * 1.6 * k);
    uv.setXY(i, p.getX(i), p.getZ(i));
  }
  heap.computeVertexNormals();
  mesh(heap, M.gravel, -5, 0, 11.6);
  mesh(new THREE.ConeGeometry(1.0, 0.55, 20), M.gravel, 1.9, 0.27, 2.3);
  mesh(new THREE.SphereGeometry(1, 20, 8, 0, 6.29, 0, 1.6), M.earth, 16, 0, 9).scale.set(3, 1.1, 1.8);

  // brick stacks
  for (const [cx, cz, n] of [[10, 9.5, 260], [13, 8.5, 150], [-15, 10, 120], [2.5, 8, 25]])
    for (let i = 0; i < n; i++) {
      const r = rnd() * Math.sqrt(n) * 0.11, a = rnd() * 6.28, h = Math.max(0, (1 - r / (Math.sqrt(n) * 0.11))) * 0.7;
      const b = mesh(new THREE.BoxGeometry(0.24, 0.075, 0.115), M.redbrick, cx + Math.cos(a) * r * 1.5, rnd() * h + 0.04, cz + Math.sin(a) * r);
      b.rotation.set(rnd() * 0.3, rnd() * 6, rnd() * 0.3);
    }

  // neighbour's unfinished compound wall with starter columns
  const wall = (x0, x1, z0, z1, h) => addBox({ x0, x1, y0: 0, y1: h, z0, z1, mat: 'render' }, true);
  wall(-22.2, -22, -8, 11, 1.9);
  wall(-34, -22.2, -8, -7.8, 1.9);
  for (let z = -7; z < 11; z += 1.5) for (const x of [-22.1, -28]) mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 5), M.rust, x, 2.6, z);
  mesh(new THREE.BoxGeometry(0.1, 1.5, 0.55), M.red, -20, 2, 9);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 6), M.bamboo, -20, 1, 8.75);

  // fence behind the plot
  for (let x = -16; x < -3; x += 1.6) {
    mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 6), M.wood, x, 0.65, -13);
    const r = mesh(new THREE.BoxGeometry(1.7, 0.07, 0.05), M.wood, x + 0.8, 0.85, -13);
    r.rotation.z = (rnd() - 0.5) * 0.25;
  }

  // electric poles and lines
  const line = new THREE.LineBasicMaterial({ color: 0x222222 });
  const wire = (a, b) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), i / 16);
      p.y -= Math.sin((i / 16) * Math.PI) * 0.45;
      pts.push(p);
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line));
  };
  for (const [z, off] of [[24.5, 0], [-48, 8]]) {
    for (let x = -105 + off; x < 110; x += 30) {
      mesh(new THREE.CylinderGeometry(0.11, 0.17, 8.5, 8), M.render, x, 4.25, z);
      mesh(new THREE.BoxGeometry(0.1, 0.1, 1.5), M.dark, x, 8.2, z);
      for (const dz of [-0.6, 0, 0.6]) wire([x, 8.3, z + dz], [x + 30, 8.3, z + dz]);
    }
  }
  wire([-37, 8.2, -48], [0, 4.2, -8.5]);

  function palm(x, z, h) {
    mesh(new THREE.CylinderGeometry(0.2, 0.32, h, 8), M.trunk, x, h / 2, z);
    for (let i = 0; i < 16; i++) {
      const g = new THREE.ConeGeometry(0.5, 3.2, 4);
      g.scale(1, 1, 0.12); g.translate(0, 1.6, 0);
      const f = mesh(g, M.foliage, x, h, z);
      f.rotation.set(0, i * 0.8, 0.6 + (i % 4) * 0.45, 'YXZ');
    }
  }
  function tree(x, z, k) {
    mesh(new THREE.CylinderGeometry(0.12 * k, 0.2 * k, 2.4 * k, 6), M.trunk, x, 1.2 * k, z);
    for (let i = 0; i < 6; i++)
      mesh(new THREE.IcosahedronGeometry((0.7 + rnd() * 0.6) * k, 1), M.foliage, x + (rnd() - 0.5) * 1.8 * k, (2.6 + rnd() * 1.3) * k, z + (rnd() - 0.5) * 1.8 * k);
  }
  palm(61, -29, 6); palm(-26, -36, 5.5);
  tree(12, 27, 1.2); tree(34, 26, 1.0); tree(-30, 27, 0.9);
  for (let i = 0; i < 150; i++) { // far tree line
    const a = (i / 150) * Math.PI * 2 + rnd() * 0.03, r = 150 + rnd() * 90;
    tree(Math.cos(a) * r, Math.sin(a) * r, 1.3 + rnd());
  }
  for (let i = 0; i < 90; i++) { // bushes along the road
    const b = mesh(new THREE.IcosahedronGeometry(0.3 + rnd() * 0.45, 1), M.foliage, -90 + rnd() * 180, 0.2, ROAD.z1 + 1.5 + rnd() * 2);
    b.scale.y = 0.8;
  }
  // parked scooter
  const sc = new THREE.Group();
  const part = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; sc.add(m); };
  for (const x of [-0.62, 0.62]) part(new THREE.TorusGeometry(0.22, 0.08, 8, 20), M.dark, x, 0.3, 0);
  part(new THREE.BoxGeometry(0.85, 0.32, 0.3), M.dark, -0.2, 0.55, 0);
  part(new THREE.BoxGeometry(0.6, 0.1, 0.26), M.screen, -0.3, 0.78, 0);
  part(new THREE.BoxGeometry(0.16, 0.85, 0.24), M.dark, 0.48, 0.7, 0, 0.3);
  part(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6).rotateX(Math.PI / 2), M.metal, 0.34, 1.14, 0);
  sc.position.set(17, 0, 17);
  scene.add(sc);
  colliders.push({ x0: 16.2, x1: 17.8, y0: 0, y1: 1.1, z0: 16.8, z1: 17.2 });
}
