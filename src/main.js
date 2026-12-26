import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHouse, roomAt, D } from './house.js';
import { PLAYER, createPlayer, stepPlayer } from './physics.js';
import { createMaterials } from './textures.js';
import { buildSite } from './site.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb4c8dc, 90, 420);
const camera = new THREE.PerspectiveCamera(70, 1, 0.06, 1200);

// sky: deep blue overhead fading to haze, like the site photos
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(800, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p; void main(){float h=clamp(normalize(p).y,0.,1.); vec3 c=mix(vec3(.70,.78,.86),vec3(.28,.52,.82),pow(h,.55)); gl_FragColor=vec4(c,1.);}',
  }),
));
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x8a7a5c, 1.25));
scene.add(new THREE.AmbientLight(0xffffff, 0.25));
const sun = new THREE.DirectionalLight(0xfff1d8, 2.3);
sun.position.set(22, 34, 18);
sun.target.position.set(4, 2, -3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const indoorLight = new THREE.PointLight(0xffe6bd, 0, 8, 1.4);
scene.add(indoorLight);

const M = createMaterials();
const house = buildHouse();
const colliders = house.colliders;

// ───── geometry: merged per material, UVs in metres ─────
const buckets = new Map();
const push = (group, mat, geo) => {
  const k = `${group}|${mat}`;
  if (!buckets.has(k)) buckets.set(k, []);
  buckets.get(k).push(geo.index ? geo.toNonIndexed() : geo);
};
function addBox(b, solid = false) {
  if (solid) colliders.push(b);
  if (b.mat === 'invisible') return;
  const { x0, x1, y0, y1, z0, z1 } = b;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (face < 2) uv.setXY(i, z, y);
    else if (face < 4) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  const group = b.group || 'shell';
  if (!Array.isArray(b.mat)) return push(group, b.mat, g);
  const flat = g.toNonIndexed();
  b.mat.forEach((mat, f) => {
    const part = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]])
      part.setAttribute(name, new THREE.BufferAttribute(flat.attributes[name].array.slice(f * 6 * size, (f + 1) * 6 * size), size));
    push(group, mat, part);
  });
}
house.boxes.forEach((b) => addBox(b));

for (const s of house.shapes) {
  if (s.type === 'cyl') {
    const a = new THREE.Vector3(...s.a), b = new THREE.Vector3(...s.b), d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(s.r, s.r, d.length(), s.r > 0.1 ? 20 : 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(...a.add(b).multiplyScalar(0.5).toArray());
    push(s.group, s.mat, g);
  } else { // arch: the wall above an arched opening, plus its brick ring
    const { x0, x1, spring, apex, top, z0, z1 } = s;
    const cx = (x0 + x1) / 2, w = (x1 - x0) / 2, rise = apex - spring;
    const curve = (k) => Array.from({ length: 33 }, (_, i) => {
      const a = Math.PI * (1 - i / 32);
      return new THREE.Vector2(cx + (w + k) * Math.cos(a), spring + (rise + k) * Math.sin(a));
    });
    const extrude = (pts, depth, z) => new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: false }).translate(0, 0, z);
    push(s.group, 'brick', extrude([new THREE.Vector2(x0, top), ...curve(0), new THREE.Vector2(x1, top)], z1 - z0 - 0.004, z0 + 0.002));
    push(s.group, 'redbrick', extrude([...curve(0.14), ...curve(0).reverse()], 0.02, z1));
  }
}

buildSite(scene, M, addBox, colliders);

const groups = { shell: new THREE.Group(), furniture: new THREE.Group() };
for (const [k, list] of buckets) {
  const [group, mat] = k.split('|');
  const mesh = new THREE.Mesh(mergeGeometries(list), M[mat]);
  if (mat !== 'lamp') mesh.castShadow = mesh.receiveShadow = true;
  groups[group].add(mesh);
}
scene.add(groups.shell, groups.furniture);

// ───── the player's character ─────
const avatar = new THREE.Group();
{
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const skin = mat('#a9744f'), shirt = mat('#d8622f'), jeans = mat('#2d3f66'), hair = mat('#16110d');
  const add = (geo, m, x, y, z, parent = avatar) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  add(new THREE.BoxGeometry(0.4, 0.56, 0.22), shirt, 0, 1.12, 0);
  add(new THREE.SphereGeometry(0.135, 16, 12), skin, 0, 1.55, 0);
  add(new THREE.SphereGeometry(0.145, 16, 8, 0, 6.29, 0, 1.45), hair, 0, 1.57, 0.012);
  for (const x of [-0.035, 0.035]) add(new THREE.BoxGeometry(0.03, 0.022, 0.012), hair, x * 1.3, 1.56, -0.132);
  avatar.userData.limbs = [-1, 1].flatMap((s) => {
    const limb = (x, y, len, w, m, sign) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      add(new THREE.BoxGeometry(w, len, w), m, 0, -len / 2, 0, pivot);
      avatar.add(pivot);
      return { pivot, sign };
    };
    return [limb(s * 0.11, 0.84, 0.84, 0.16, jeans, s), limb(s * 0.26, 1.37, 0.6, 0.1, skin, -s)];
  });
}
scene.add(avatar);

// ───── state ─────
const SPOTS = {
  road: [1.6, 0, 11, 0.2], gate: [-3.5, 0, -4.2, Math.PI / 2], 1: [5.7, D.h1, -1.0, 0],
  2: [5.0, D.h2, -2.0, 0], 3: [6.3, D.h3, -3.5, 0], g: [4.8, 0, -3.6, 0],
};
const player = createPlayer(0, 0, 0);
let yaw = 0, pitch = 0, mode = 1, photo = false, stride = 0;
function go(key) {
  const [x, y, z, h] = SPOTS[key];
  Object.assign(player, { x, y, z, vy: 0 });
  yaw = h; pitch = key === 'road' ? 0.14 : 0; photo = false;
}
function setMode(m) {
  mode = m; photo = false;
  for (const b of document.querySelectorAll('[data-mode]')) b.classList.toggle('on', +b.dataset.mode === m);
}
go('road');
setMode(3);
// keep the player's place if the page reloads with a new version
const hot = window.claude?.hot;
const restore = (d) => {
  if (!d?.p) return;
  Object.assign(player, d.p); yaw = d.yaw; pitch = d.pitch; setMode(d.mode); document.getElementById('intro').hidden = true;
};
hot?.snapshot?.(() => ({ p: { x: player.x, y: player.y, z: player.z }, yaw, pitch, mode }));
if (hot?.ready) hot.ready(restore); else restore(hot?.data);

// ───── input ─────
const keys = new Set();
let jumpQueued = false;
const start = () => { $('intro').hidden = true; };
$('start').onclick = start;
addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  start();
  keys.add(e.code);
  if (e.code === 'Space') jumpQueued = true;
  if (e.code === 'KeyV') setMode((mode % 3) + 1);
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) setMode(+e.code.slice(5));
  if (e.code === 'KeyF') groups.furniture.visible = !groups.furniture.visible;
  if (e.code === 'KeyP') photoView();
  if (e.code === 'KeyR') go('road');
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const look = (dx, dy, k) => {
  photo = false;
  yaw += dx * k;
  pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * k));
};
const canvas = $('view'), stick = $('stick'), knob = $('knob');
let move = null, drag = null;
canvas.addEventListener('pointerdown', (e) => {
  start();
  if (e.pointerType === 'mouse') { canvas.requestPointerLock?.()?.catch?.(() => {}); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
  else if (e.clientX < innerWidth * 0.45 && !move) {
    move = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    stick.style.cssText = `display:block;left:${e.clientX - 55}px;top:${e.clientY - 55}px`;
    knob.style.transform = '';
  } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) return look(e.movementX, e.movementY, 0.0024);
  if (move && e.pointerId === move.id) {
    const dx = e.clientX - move.x, dy = e.clientY - move.y, k = Math.min(1, 50 / (Math.hypot(dx, dy) || 1));
    move.dx = (dx * k) / 50; move.dy = (dy * k) / 50;
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  } else if (drag && e.pointerId === drag.id) {
    look(e.clientX - drag.x, e.clientY - drag.y, 0.0055);
    drag.x = e.clientX; drag.y = e.clientY;
  }
});
for (const ev of ['pointerup', 'pointercancel'])
  canvas.addEventListener(ev, (e) => {
    if (move?.id === e.pointerId) { move = null; stick.style.display = 'none'; }
    if (drag?.id === e.pointerId) drag = null;
  });

// camera matching the main site photo, for side-by-side comparison
const PHOTO = { pos: [-6.98, 1.92, 16.07], yaw: 0.503, pitch: 0.165, vfov: 36.6, aspect: 2000 / 1126 };
function photoView() { photo = true; }
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => setMode(+b.dataset.mode);
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { start(); go(b.dataset.go); };
$('photo').onclick = () => { start(); photoView(); };
$('furn').onclick = () => (groups.furniture.visible = !groups.furniture.visible);
$('jump').addEventListener('pointerdown', () => (jumpQueued = true));

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', resize);
resize();

// ───── camera ─────
const ray = new THREE.Ray(), box3 = new THREE.Box3(), hit = new THREE.Vector3();
function clearDistance(origin, dir, max) {
  ray.set(origin, dir);
  let best = max;
  for (const b of colliders) {
    box3.min.set(b.x0, b.y0, b.z0); box3.max.set(b.x1, b.y1, b.z1);
    if (box3.containsPoint(origin)) continue;
    if (ray.intersectBox(box3, hit)) best = Math.min(best, hit.distanceTo(origin) - 0.15);
  }
  return Math.max(0.3, best);
}
const eye = new THREE.Vector3(), fwd = new THREE.Vector3(), back = new THREE.Vector3();
function placeCamera() {
  camera.rotation.order = 'YXZ';
  if (photo) {
    camera.position.set(...PHOTO.pos);
    camera.rotation.set(PHOTO.pitch, -PHOTO.yaw, 0);
    // keep the whole photo frame visible on tall screens
    const half = Math.tan((PHOTO.vfov * Math.PI) / 360) * Math.max(1, PHOTO.aspect / camera.aspect);
    camera.fov = (Math.atan(half) * 360) / Math.PI;
    avatar.visible = false;
  } else {
    camera.fov = camera.aspect < 1 ? 82 : 68;
    eye.set(player.x, player.y + PLAYER.eye, player.z);
    fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    if (mode === 1) {
      camera.position.copy(eye);
      camera.rotation.set(pitch, -yaw, 0);
    } else {
      // 3rd person: behind the character. 2nd person: in front, looking back at them.
      back.copy(fwd).multiplyScalar(mode === 3 ? -1 : 1);
      const dist = clearDistance(eye, back, mode === 3 ? 3.4 : 2.6);
      camera.position.copy(eye).addScaledVector(back, dist);
      // ride a little above the head so the character doesn't cover the view
      const lift = mode === 3 ? (dist / 3.4) * 0.45 : 0;
      camera.position.y += lift;
      camera.lookAt(eye.x, eye.y - 0.15 + lift * 0.8, eye.z);
    }
    avatar.visible = mode !== 1 && camera.position.distanceTo(eye) > 0.6;
  }
  camera.updateProjectionMatrix();
}

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0);
  let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - (move?.dy || 0);
  let r = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + (move?.dx || 0);
  const len = Math.hypot(f, r);
  if (len > 1) { f /= len; r /= len; }
  const speed = k('ShiftLeft', 'ShiftRight') ? 5 : 2.6;
  const vx = (Math.sin(yaw) * f + Math.cos(yaw) * r) * speed;
  const vz = (-Math.cos(yaw) * f + Math.sin(yaw) * r) * speed;
  if (len > 0.05) photo = false;
  stepPlayer(player, vx, vz, jumpQueued, dt, colliders);
  jumpQueued = false;
  if (Math.abs(player.x) > 140 || Math.abs(player.z) > 140) go('road');

  avatar.position.set(player.x, player.y, player.z);
  if (len > 0.05) avatar.rotation.y = Math.atan2(-vx, -vz);
  else if (mode !== 2) avatar.rotation.y = -yaw;
  stride += Math.hypot(vx, vz) * dt * 3.2;
  for (const { pivot, sign } of avatar.userData.limbs) pivot.rotation.x = len > 0.05 ? Math.sin(stride) * 0.55 * sign : 0;

  const indoors = player.x > 0 && player.x < D.width && player.z < 1.4 && player.z > -D.depth && player.y < D.h4;
  indoorLight.intensity = indoors ? 4 : 0;
  // fill light on inner surfaces only while inside, so openings stay dark from the road
  M.plaster.emissiveIntensity = M.ceiling.emissiveIntensity = indoors ? 1 : 0.1;
  indoorLight.position.set(player.x, player.y + 2.2, player.z);

  placeCamera();
  const label = photo ? 'Site photo viewpoint' : roomAt(player.x, player.y + 0.05, player.z);
  if ($('room').textContent !== label) $('room').textContent = label;
  renderer.render(scene, camera);
});

window.__game = { player, go, setMode, photoView, look: (y, p) => { yaw = y; pitch = p; photo = false; }, furniture: groups.furniture };
