// Small procedural textures, so the game is one offline file with no downloads.
import * as THREE from 'three';

let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// metres = real size covered by one repeat
function tex(metres, draw, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}
function noise(g, s, n, alpha, max = 4) {
  for (let i = 0; i < n; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * alpha})`;
    g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * max, 1 + rnd() * max);
  }
}
const flat = (colour, n = 9000, a = 0.14) => (g, s) => { g.fillStyle = colour; g.fillRect(0, 0, s, s); noise(g, s, n, a); };

function bricks(palette, mortar) {
  return (g, s) => {
    g.fillStyle = mortar; g.fillRect(0, 0, s, s);
    const rows = 16, h = s / rows, w = s / 6;
    for (let r = 0; r < rows; r++)
      for (let c = -1; c < 7; c++) {
        g.fillStyle = palette[Math.floor(rnd() * palette.length)];
        g.fillRect(c * w + (r % 2) * (w / 2) + 2, r * h + 2, w - 5, h - 5);
      }
    noise(g, s, 7000, 0.18);
    for (let i = 0; i < 25; i++) { // cement smears
      g.fillStyle = `rgba(170,166,156,${rnd() * 0.3})`;
      g.fillRect(rnd() * s, rnd() * s, 20 + rnd() * 90, 8 + rnd() * 30);
    }
  };
}
function tiles(base, line, n) {
  return (g, s) => {
    flat(base, 3000, 0.08)(g, s);
    g.strokeStyle = line; g.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo((i * s) / n, 0); g.lineTo((i * s) / n, s); g.stroke();
      g.beginPath(); g.moveTo(0, (i * s) / n); g.lineTo(s, (i * s) / n); g.stroke();
    }
  };
}
function streaked(colour) {
  return (g, s) => {
    flat(colour, 12000, 0.13)(g, s);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '60,55,45' : '230,225,215'},${rnd() * 0.12})`;
      g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 10, 40 + rnd() * 160);
    }
  };
}

export function createMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });
  const col = (color, o) => std({ color, ...o });
  const map = (metres, draw, o) => std({ map: tex(metres, draw), ...o });
  return {
    brick: map(1.3, bricks(['#a89284', '#b5a290', '#968a80', '#a88170', '#bcae9c', '#9b948a'], '#b0ab9f')),
    redbrick: map(1.3, bricks(['#99675a', '#a8776a', '#866056', '#a98a7a'], '#a39d93')),
    concrete: map(2.2, streaked('#a7a398')),
    render: map(2.2, streaked('#8f8d85')),
    step: map(1.8, streaked('#aaa598')),
    screed: map(2.5, flat('#9a968c', 14000, 0.16)),
    plaster: map(2.5, flat('#e6dcc8', 4000, 0.06), { emissive: 0x2a271f }),
    ceiling: map(2.5, flat('#d9d5ca', 6000, 0.08), { emissive: 0x24231f }),
    tile: map(1.2, tiles('#cfc6b6', '#a89e8e', 2), { roughness: 0.45 }),
    bathTile: map(0.6, tiles('#9fb9bd', '#dfe8e8', 3), { roughness: 0.3 }),
    wood: map(1.4, streaked('#8a6a45')),
    woodPale: map(1.4, streaked('#b39b77')),
    woodDark: map(1.2, streaked('#5a3e28')),
    bamboo: col('#9d8458'), rust: col('#4f382c', { metalness: 0.5 }),
    white: col('#d9d7cf'), dark: col('#1d1c1a'), green: map(0.5, tiles('#2f7a46', '#1f5a32', 2)), greenDark: col('#1c4a2a'),
    linen: col('#e9e4d8'), sofa: col('#6b7f8e'), sofa2: col('#9a5b4a'), rug: col('#8d4b45'), rug2: col('#3f6670'),
    clothA: col('#4f9c78'), clothB: col('#8a6c9c'), clothC: col('#e07a3c', { side: THREE.DoubleSide }),
    red: col('#a33a30', { roughness: 0.4 }), blue: col('#2e55a8', { roughness: 0.4 }), sack: col('#cfc8ad'),
    screen: col('#0c0f14', { roughness: 0.2 }), mirror: col('#b9ccd4', { metalness: 0.9, roughness: 0.08 }),
    metal: col('#b7babd', { metalness: 0.7, roughness: 0.35 }), brass: col('#b8913e', { metalness: 0.8, roughness: 0.35 }),
    granite: col('#2e2d2c', { roughness: 0.25 }), terracotta: col('#a9603e'), leaf: col('#3f7a35'),
    tank: col('#202226', { roughness: 0.6 }), rail: col('#8a6a45'),
    lamp: new THREE.MeshBasicMaterial({ color: '#fff3d4' }),
    earth: map(3, flat('#a58c66', 14000, 0.2)),
    grass: map(6, (g, s) => {
      flat('#6f8440', 16000, 0.2)(g, s);
      for (let i = 0; i < 2600; i++) {
        g.strokeStyle = ['#8a9c4a', '#55702e', '#9a9455', '#7f9340'][Math.floor(rnd() * 4)];
        const x = rnd() * s, y = rnd() * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 6 - 3, y - 4 - rnd() * 9); g.stroke();
      }
    }),
    paddy: map(9, flat('#5f8a37', 15000, 0.2)),
    road: map(5, flat('#56585c', 22000, 0.2)),
    gravel: map(1.2, (g, s) => {
      flat('#66686a', 3000)(g, s);
      for (let i = 0; i < 3500; i++) {
        const v = 75 + Math.floor(rnd() * 110);
        g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        g.beginPath(); g.arc(rnd() * s, rnd() * s, 2 + rnd() * 5, 0, 7); g.fill();
      }
    }),
    trunk: col('#6b5640'), foliage: col('#41632c', { flatShading: true }),
  };
}
