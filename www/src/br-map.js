import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SIZE = 500;
export const HALF = 250;
const CELL = 25;
const WALL_H = 14;
const T = 0.4;
const GROUND_H = 4.5;
const SLAB_BOT = 4.3;
const TOP_H = 9;
const CHEST_H = 0.7;
const GRID = 12;
const SIDEWALK = 10;
const SIDEWALK_Y = 0.06;     // calçada um pouco acima do asfalto (evita piscar)
const GRID_N = SIZE / CELL;
const TOWER_H = 22;
const TOWER_CELLS = new Set(['3,3', '16,3', '3,16', '16,16', '9,6', '10,13']);

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

// ===================== TEXTURAS PROCEDURAIS =====================
function noise(g, r, n, alpha, light, S) {
  g.fillStyle = light ? '#ffffff' : '#000000';
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * r();
    g.fillRect(r() * S, r() * S, 2, 2);
  }
  g.globalAlpha = 1;
}

function makeTex(seed, draw, S = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  draw(c.getContext('2d'), S, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const TEX = {
  asphalt: makeTex(1, (g, S, r) => {
    g.fillStyle = '#3d4046'; g.fillRect(0, 0, S, S);
    noise(g, r, 4000, 0.6, true, S);
    noise(g, r, 4000, 0.6, false, S);
    for (let i = 0; i < 8; i++) {                       // manchas de óleo
      g.fillStyle = `rgba(10,10,12,${0.08 + r() * 0.12})`;
      g.beginPath();
      g.ellipse(r() * S, r() * S, 8 + r() * 22, 5 + r() * 12, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(15,15,15,.55)'; g.lineWidth = 1;   // rachaduras
    for (let i = 0; i < 4; i++) {
      let x = r() * S, y = r() * S;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
  }),
  slab: makeTex(2, (g, S, r) => {
    g.fillStyle = '#bfbdb4'; g.fillRect(0, 0, S, S);
    noise(g, r, 1200, 0.35, true, S);
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < S; i += 64) { g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); }
  }),
  concrete: makeTex(3, (g, S, r) => {
    g.fillStyle = '#b3b1a8'; g.fillRect(0, 0, S, S);
    noise(g, r, 3000, 0.35, true, S);
    noise(g, r, 3000, 0.35, false, S);
    g.fillStyle = 'rgba(70,70,66,.35)';
    g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(40,40,40,${0.15 + r() * 0.2})`;
      g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 2.5, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 3; i++) {
      let x = r() * S, y = r() * S;
      g.strokeStyle = 'rgba(50,50,48,.45)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
  }),
  step: makeTex(13, (g, S, r) => {
    g.fillStyle = '#b5b3aa'; g.fillRect(0, 0, S, S);
    noise(g, r, 1500, 0.3, true, S);
    for (let y = 0; y < S; y += 64) {
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y, S, 6);     // quina clara
      g.fillStyle = 'rgba(40,40,38,.55)'; g.fillRect(0, y + 6, S, 4);    // sombra do degrau
    }
  }),
  plaster: makeTex(4, (g, S, r) => {
    g.fillStyle = '#e6dfcf'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(120,100,70,${r() * 0.05})`;
      g.beginPath(); g.arc(r() * S, r() * S, 10 + r() * 40, 0, Math.PI * 2); g.fill();
    }
    noise(g, r, 1500, 0.3, false, S);
  }),
  wood: makeTex(5, (g, S, r) => {
    for (let i = 0; i < S / 32; i++) {
      const v = r();
      g.fillStyle = `rgb(${150 + v * 35},${102 + v * 25},${58 + v * 18})`;
      g.fillRect(0, i * 32, S, 32);
      g.fillStyle = 'rgba(60,38,18,.6)'; g.fillRect(0, i * 32, S, 2);
      g.fillStyle = 'rgba(255,220,170,.12)';
      for (let k = 0; k < 4; k++) g.fillRect(r() * S, i * 32 + 6 + r() * 20, 40 + r() * 80, 1);
    }
  }),
  roof: makeTex(6, (g, S, r) => {
    g.fillStyle = '#6a4636'; g.fillRect(0, 0, S, S);
    const rh = 20, rw = 32;
    for (let row = 0; row < S / rh; row++) {
      const off = (row % 2) * (rw / 2);
      for (let x = -rw; x < S; x += rw) {
        const v = r();
        g.fillStyle = `rgb(${110 + v * 45},${62 + v * 25},${44 + v * 18})`;
        g.fillRect(x + off + 1, row * rh + 1, rw - 2, rh - 2);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + off + 1, row * rh + rh - 3, rw - 2, 2);
      }
    }
  }),
  metal: makeTex(7, (g, S, r) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 4, S);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 6, 0, 5, S);
    }
    noise(g, r, 800, 0.3, false, S);
  }),
  crate: makeTex(8, (g, S, r) => {
    for (let x = 0; x < S; x += 64) {
      const v = r();
      g.fillStyle = `rgb(${205 + v * 25},${170 + v * 20},${120 + v * 20})`;
      g.fillRect(x, 0, 62, S);
      g.fillStyle = 'rgba(60,40,15,.55)'; g.fillRect(x + 62, 0, 2, S);
    }
  }),
  sand: makeTex(9, (g, S, r) => {
    g.fillStyle = '#d9c9a0'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(120,100,60,${r() * 0.12})`;
      g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 12, 0, Math.PI * 2); g.fill();
    }
  }),
  glass: makeTex(11, (g, S) => {
    g.fillStyle = '#a9d9f5'; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillRect(S / 2 - 4, 0, 8, S); g.fillRect(0, S / 2 - 4, S, 8);
    g.fillRect(0, 0, S, 8); g.fillRect(0, S - 8, S, 8);
    g.fillRect(0, 0, 8, S); g.fillRect(S - 8, 0, 8, S);
  }),
  chest: makeTex(14, (g, S, r) => {
    for (let y = 0; y < S; y += 64) {                    // tábuas
      const v = r();
      g.fillStyle = `rgb(${120 + v * 40},${78 + v * 25},${40 + v * 15})`;
      g.fillRect(0, y, S, 64);
      g.fillStyle = 'rgba(30,18,8,.7)'; g.fillRect(0, y, S, 3);
      g.fillStyle = 'rgba(255,220,160,.12)';
      for (let k = 0; k < 3; k++) g.fillRect(r() * S, y + 10 + r() * 44, 30 + r() * 60, 1);
    }
    g.fillStyle = '#4a4a4a';                              // faixas metálicas
    g.fillRect(28, 0, 14, S); g.fillRect(S - 42, 0, 14, S);
    g.fillStyle = '#e0b040'; g.fillRect(S / 2 - 12, S / 2 - 10, 24, 20);   // fecho
    g.fillStyle = '#5a5a5a'; g.fillRect(S / 2 - 3, S / 2 - 2, 6, 10);
  }),
};

const UVS = { asphalt: 10, slab: 4, concrete: 3, step: 1.5, plaster: 4, wood: 2, roof: 3,
              metal: 1.5, crate: 1.2, sand: 1.5, glass: 1.5, chest: 1 };

const matCache = {};
function mat(kind, color = 0xffffff, glass = false) {
  const key = `${kind}|${color}|${glass}`;
  if (!matCache[key]) {
    const m = glass
      ? new THREE.MeshLambertMaterial({ map: TEX[kind], color, transparent: true, opacity: 0.5, depthWrite: false })
      : new THREE.MeshLambertMaterial({ map: TEX[kind], color });
    m.userData.uvs = UVS[kind];
    matCache[key] = m;
  }
  return matCache[key];
}

// UV pelo tamanho real da face (a textura não estica)
function fixUV(geo, s) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / s, v / s);
  }
  uv.needsUpdate = true;
}

export function isFree(colliders, x, z, r = 1.5) {
  for (const c of colliders) {
    if (c.max.y < 0.5) continue;
    if (x > c.min.x - r && x < c.max.x + r && z > c.min.z - r && z < c.max.z + r) return false;
  }
  return true;
}

export function buildBRMap(scene, seed = 7) {
  const rnd = rng(seed);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  const colliders = [];
  const chests = [];
  const glassList = [];
  const shards = [];
  const buckets = new Map();
  const grid = new Map();
  let stampN = 0;
  const root = new THREE.Group();
  scene.add(root);

  const shardGeo = new THREE.BoxGeometry(0.18, 0.18, 0.02);
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.7 });
  const chestMatClosed = mat('chest', 0xffffff);
  const chestMatOpen = mat('chest', 0x6a5a48);
  const glassM = mat('glass', 0xffffff, true);
  const paint = new THREE.MeshLambertMaterial({ color: 0xf2e08a });
  paint.userData.uvs = 1;

  // ---------- colisores e grade espacial ----------
  function addCol(x0, y0, z0, x1, y1, z1) {
    const c = { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, active: true, stamp: 0, glass: null };
    colliders.push(c);
    const i0 = Math.floor(x0 / GRID), i1 = Math.floor(x1 / GRID);
    const j0 = Math.floor(z0 / GRID), j1 = Math.floor(z1 / GRID);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = (i + 1000) * 4096 + (j + 1000);
        let a = grid.get(k);
        if (!a) { a = []; grid.set(k, a); }
        a.push(c);
      }
    }
    return c;
  }

  function near(x, z, r) {
    const out = [];
    const s = ++stampN;
    const i0 = Math.floor((x - r) / GRID), i1 = Math.floor((x + r) / GRID);
    const j0 = Math.floor((z - r) / GRID), j1 = Math.floor((z + r) / GRID);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const a = grid.get((i + 1000) * 4096 + (j + 1000));
        if (!a) continue;
        for (const c of a) {
          if (!c.active || c.stamp === s) continue;
          c.stamp = s;
          out.push(c);
        }
      }
    }
    return out;
  }

  // ---------- geometria estática (mesclada por material) ----------
  function bucket(m, geo) {
    let a = buckets.get(m);
    if (!a) { a = []; buckets.set(m, a); }
    a.push(geo);
  }

  function box(x0, y0, z0, x1, y1, z1, m, collide = true) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1), by = Math.max(y0, y1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    if (collide) addCol(ax, ay, az, bx, by, bz);
    const geo = new THREE.BoxGeometry(bx - ax, by - ay, bz - az);
    fixUV(geo, m.userData.uvs || 3);
    geo.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    bucket(m, geo);
  }

  function flat(x0, z0, x1, z1, y, m) {
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    geo.rotateX(-Math.PI / 2);
    fixUV(geo, m.userData.uvs || 3);
    geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    bucket(m, geo);
  }

  const block = (x0, z0, x1, z1, h, m = mat('concrete')) => box(x0, 0, z0, x1, h, z1, m);

  // escada com textura de degrau
  function stairs(x0, z0, x1, z1, h, axis = 'x', m = mat('step')) {
    const steps = Math.ceil(h / 0.5);
    const a0 = axis === 'x' ? x0 : z0;
    const a1 = axis === 'x' ? x1 : z1;
    const sw = (a1 - a0) / steps;
    for (let i = 0; i < steps; i++) {
      const a = a0 + i * sw, b = a + sw;
      const top = h * (i + 1) / steps;
      if (axis === 'x') box(a, 0, z0, b, top, z1, m);
      else box(x0, 0, a, x1, top, b, m);
    }
  }

  function glassPane(x0, y0, z0, x1, y1, z1) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1), by = Math.max(y0, y1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    const col = addCol(ax, ay, az, bx, by, bz);
    const geo = new THREE.BoxGeometry(bx - ax, by - ay, bz - az);
    fixUV(geo, 1.5);
    const m = new THREE.Mesh(geo, glassM);
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    root.add(m);
    const g = { mesh: m, col, broken: false };
    m.userData.glass = g;
    col.glass = g;
    glassList.push(g);
  }

  function wall(axis, a0, a1, c0, c1, yb, yt, hole, wm) {
    const seg = (p0, p1, y0, y1, glass = false) => {
      if (p1 - p0 < 0.01 || y1 - y0 < 0.01) return;
      if (glass) {
        if (axis === 'x') glassPane(p0, y0, c0, p1, y1, c1);
        else glassPane(c0, y0, p0, c1, y1, p1);
      } else {
        if (axis === 'x') box(p0, y0, c0, p1, y1, c1, wm);
        else box(c0, y0, p0, c1, y1, p1, wm);
      }
    };
    if (!hole) { seg(a0, a1, yb, yt); return; }
    seg(a0, hole.p0, yb, yt);
    seg(hole.p1, a1, yb, yt);
    seg(hole.p0, hole.p1, hole.y1, yt);
    if (hole.y0 > yb) seg(hole.p0, hole.p1, yb, hole.y0);
    if (hole.glass) seg(hole.p0, hole.p1, hole.y0, hole.y1, true);
  }

  function ring(x0, z0, x1, z1, yb, yt, door, wy0, wy1, wm) {
    const sides = [
      { id: 'z0', axis: 'x', a0: x0, a1: x1, c0: z0, c1: z0 + T },
      { id: 'z1', axis: 'x', a0: x0, a1: x1, c0: z1 - T, c1: z1 },
      { id: 'x0', axis: 'z', a0: z0 + T, a1: z1 - T, c0: x0, c1: x0 + T },
      { id: 'x1', axis: 'z', a0: z0 + T, a1: z1 - T, c0: x1 - T, c1: x1 },
    ];
    for (const s of sides) {
      const mid = (s.a0 + s.a1) / 2;
      let hole = null;
      if (s.id === door) hole = { p0: mid - 0.8, p1: mid + 0.8, y0: yb, y1: yb + 2.4 };
      else if (wy0 !== undefined && s.a1 - s.a0 >= 5)
        hole = { p0: mid - 1, p1: mid + 1, y0: yb + wy0, y1: yb + wy1, glass: true };
      wall(s.axis, s.a0, s.a1, s.c0, s.c1, yb, yt, hole, wm);
    }
  }

  function roofOf(x0, z0, x1, z1, h, tint) {
    box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.3, z1 + 0.2, mat('roof', tint), false);
  }

  // baú com textura de madeira e ferragens
  function chest(x, y, z) {
    const geo = new THREE.BoxGeometry(1, CHEST_H, 1);
    fixUV(geo, 1);
    const mesh = new THREE.Mesh(geo, chestMatClosed);
    mesh.position.set(x, y + CHEST_H / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    const col = addCol(x - 0.5, y, z - 0.5, x + 0.5, y + CHEST_H, z + 0.5);
    chests.push({ x, y: y + CHEST_H, z, mesh, col, opened: false });
  }

  // ---------- construções ----------
  const HOUSE_TINTS = [0xffffff, 0xd9d6cc, 0xc4c2b8, 0xe8e2d2];
  const ROOF_TINTS = [0xffffff, 0xc9b8a8, 0x9aa3ab];
  const CONT_COLORS = [0xa33a2c, 0x2c5aa0, 0x3c6e4a, 0xc26a1f, 0x6b7078];

  function wallMat() {
    return rnd() < 0.8 ? mat('concrete', pick(HOUSE_TINTS)) : mat('plaster', pick(HOUSE_TINTS));
  }

  function singleHouse(cx, cz) {
    const x0 = cx - 7, x1 = cx + 7, z0 = cz - 7, z1 = cz + 7;
    const wm = wallMat();
    const door = pick(['z0', 'z1', 'x0', 'x1']);
    ring(x0, z0, x1, z1, 0, GROUND_H, door, 1.0, 2.2, wm);
    flat(x0 + T, z0 + T, x1 - T, z1 - T, 0.06, mat('wood'));
    roofOf(x0, z0, x1, z1, GROUND_H, pick(ROOF_TINTS));
    box(cx - 1, 0, cz - 4, cx + 1, 0.9, cz - 3, mat('wood', 0x7d5e3c));
    box(x1 - T - 0.6, 0, z0 + T, x1 - T, 2.0, z0 + T + 1.5, mat('wood', 0x7d5e3c));
    chest(x1 - 2.2, 0, z1 - 2.2);
    if (rnd() < 0.5) chest(x0 + 2.2, 0, z1 - 2.2);
  }

  function twoStory(cx, cz) {
    const x0 = cx - 7, x1 = cx + 7, z0 = cz - 7, z1 = cz + 7;
    const wm = wallMat();
    const door = pick(['z0', 'z1', 'x1']);
    ring(x0, z0, x1, z1, 0, GROUND_H, door, 1.0, 2.2, wm);
    flat(x0 + T, z0 + T, x1 - T, z1 - T, 0.06, mat('wood'));

    const sx0 = x0 + T, sx1 = x0 + T + 5;
    stairs(sx0, cz - 1, sx1, cz + 1, GROUND_H, 'x', mat('step', 0xd8c8b0));
    const slabM = mat('wood', 0xd0b080);
    box(sx1, SLAB_BOT, z0 + T, x1 - T, GROUND_H, z1 - T, slabM);
    box(sx0, SLAB_BOT, z0 + T, sx1, GROUND_H, cz - 1, slabM);
    box(sx0, SLAB_BOT, cz + 1, sx1, GROUND_H, z1 - T, slabM);

    ring(x0, z0, x1, z1, GROUND_H, TOP_H, null, 1.0, 2.5, wm);
    roofOf(x0, z0, x1, z1, TOP_H, pick(ROOF_TINTS));

    box(x0 + T + 0.2, 0, cz + 2, x0 + T + 1.2, 0.9, cz + 3.4, mat('wood', 0x7d5e3c));
    chest(x1 - 2.2, 0, z1 - 2.2);
    chest(x1 - 2.2, GROUND_H, z0 + 2.2);
  }

  // torre de snipe com escada de degraus
  function sniperTower(cx, cz) {
    const bx0 = cx + 2, bx1 = cx + 8, bz0 = cz - 3, bz1 = cz + 3;
    box(bx0, 0, bz0, bx1, TOWER_H, bz1, mat('concrete', 0x9d9d98));
    const rail = mat('concrete', 0x7a7a75);
    const RH = TOWER_H + 1.2;
    box(bx0, TOWER_H, bz0, bx1, RH, bz0 + 0.4, rail);
    box(bx0, TOWER_H, bz1 - 0.4, bx1, RH, bz1, rail);
    box(bx1 - 0.4, TOWER_H, bz0, bx1, RH, bz1, rail);
    box(bx0, TOWER_H, bz0, bx0 + 0.4, RH, bz0 + 1.2, rail);
    box(bx0, TOWER_H, bz1 - 1.2, bx0 + 0.4, RH, bz1, rail);
    stairs(cx - 12, cz - 1.5, cx + 2, cz + 1.5, TOWER_H, 'x', mat('step', 0xffffff));
    chest(cx + 6, TOWER_H, cz + 1.2);
  }

  function container(x, z, axis, color) {
    const m = mat('metal', color);
    if (axis === 'x') block(x, z, x + 6, z + 2.4, 2.6, m);
    else block(x, z, x + 2.4, z + 6, 2.6, m);
  }

  function crate(x, z, n = 1, s = 1.4) {
    for (let i = 0; i < n; i++) box(x, i * s, z, x + s, (i + 1) * s, z + s, mat('crate'));
  }

  function tree(x, z) {
    box(x - 0.25, 0, z - 0.25, x + 0.25, 3, z + 0.25, mat('wood', 0x5a3a20));
    const g = new THREE.SphereGeometry(1.7, 8, 6);
    g.translate(x, 4.2, z);
    bucket(mat('plaster', 0x3d7a3a), g);
  }

  // ---------- chão, ruas e muralha ----------
  flat(-HALF, -HALF, HALF, HALF, 0, mat('asphalt'));

  // faixas centrais das ruas (tracejadas, em todas as ruas)
  for (let k = 0; k <= GRID_N; k++) {
    const p = -HALF + CELL * k;
    for (let s = -HALF + 12; s < HALF - 12; s += 12) {
      flat(p - 0.15, s, p + 0.15, s + 6, 0.015, paint);
      flat(s, p - 0.15, s + 6, p + 0.15, 0.015, paint);
    }
  }

  const perimeter = mat('concrete', 0x8a8a86);
  box(-HALF, 0, -HALF, HALF, WALL_H, -HALF + 2, perimeter);
  box(-HALF, 0, HALF - 2, HALF, WALL_H, HALF, perimeter);
  box(-HALF, 0, -HALF, -HALF + 2, WALL_H, HALF, perimeter);
  box(HALF - 2, 0, -HALF, HALF, WALL_H, HALF, perimeter);

  // ---------- quarteirões (20 × 20) ----------
  for (let gx = 0; gx < GRID_N; gx++) {
    for (let gz = 0; gz < GRID_N; gz++) {
      if (gx >= 9 && gx <= 10 && gz >= 9 && gz <= 10) continue;   // praça central
      const cx = -HALF + CELL / 2 + gx * CELL;
      const cz = -HALF + CELL / 2 + gz * CELL;

      flat(cx - SIDEWALK, cz - SIDEWALK, cx + SIDEWALK, cz + SIDEWALK, SIDEWALK_Y, mat('slab'));

      if (TOWER_CELLS.has(`${gx},${gz}`)) { sniperTower(cx, cz); continue; }

      const r = rnd();
      if (r < 0.3) {
        singleHouse(cx, cz);
      } else if (r < 0.6) {
        twoStory(cx, cz);
      } else if (r < 0.72) {
        container(cx - 6, cz - 6, 'x', pick(CONT_COLORS));
        container(cx + 1, cz + 3, 'z', pick(CONT_COLORS));
        chest(cx - 9.5, 0, cz + 9.5);
      } else if (r < 0.84) {
        crate(cx - 5, cz - 5, 2);
        crate(cx + 4, cz + 4, 3);
        crate(cx + 4, cz - 5, 1);
        chest(cx - 9.5, 0, cz + 9.5);
      } else if (r < 0.94) {
        block(cx - 3, cz - 3, cx + 3, cz + 3, 8);
        stairs(cx + 7, cz - 1, cx + 3, cz + 1, 8, 'x');
        chest(cx, 8, cz);
      } else {
        block(cx - 6, cz, cx + 6, cz + 1, 1.5, mat('sand'));
        block(cx - 1, cz - 6, cx, cz - 2, 1.5, mat('sand'));
        chest(cx + 8, 0, cz + 8);
      }

      if (rnd() < 0.6) tree(cx + 8.5, cz - 8.5);
    }
  }

  // ---------- praça central ----------
  block(-14, -14, 14, 14, 3);
  block(-4, -4, 4, 4, 12);
  stairs(-18, -2, -14, 2, 3, 'x');
  stairs(18, -2, 14, 2, 3, 'x');
  stairs(-2, -18, 2, -14, 3, 'z');
  stairs(-2, 18, 2, 14, 3, 'z');
  chest(-9, 3, -9);
  chest(9, 3, 9);
  chest(9, 3, -9);
  chest(-9, 3, 9);

  // ---------- quebrar vidro ----------
  function breakGlass(mesh) {
    const g = mesh.userData.glass;
    if (!g || g.broken) return;
    g.broken = true;
    root.remove(mesh);
    if (g.col) g.col.active = false;
    for (let k = 0; k < 10; k++) {
      const s = new THREE.Mesh(shardGeo, shardMat);
      s.position.copy(mesh.position);
      s.position.x += (Math.random() - 0.5) * 1.5;
      s.position.y += (Math.random() - 0.5) * 1.5;
      s.position.z += (Math.random() - 0.5) * 1.5;
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3);
      s.userData.life = 1.5;
      root.add(s);
      shards.push(s);
    }
  }

  // ---------- baús ----------
  function openChest(c) {
    if (c.opened) return false;
    c.opened = true;
    c.mesh.material = chestMatOpen;
    c.col.active = false;
    return true;
  }

  function resetWorld() {
    for (const c of chests) {
      c.opened = false;
      c.mesh.material = chestMatClosed;
      c.col.active = true;
    }
    for (const g of glassList) {
      if (g.broken) { g.broken = false; root.add(g.mesh); }
      if (g.col) g.col.active = true;
    }
  }

  function update(dt) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i], v = s.userData.vel;
      v.y -= 9.8 * dt;
      s.position.addScaledVector(v, dt);
      s.userData.life -= dt;
      if (s.userData.life <= 0 || s.position.y < 0) {
        root.remove(s);
        shards.splice(i, 1);
      }
    }
  }

  // ---------- mescla a geometria estática ----------
  for (const [m, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  buckets.clear();

  return { root, colliders, chests, near, breakGlass, openChest, resetWorld, update };
}
