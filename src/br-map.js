import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SIZE = 500;
export const HALF = SIZE / 2;
const CELL = 25;
const WALL_H = 14;
const THICK = 0.4;
const FLOOR_H = 4.5;
const UPPER_H = 9;
const CHEST_H = 0.7;
const GRID = 12;
const RENDER_CHUNK = 100;
const SIDEWALK = 10;
const SIDEWALK_Y = 0.06;
const TOWER_H = 22;
const TOWER_CELLS = new Set(['3,3', '16,3', '3,16', '16,16', '9,6', '10,13']);

function rng(seed) {
  let state = seed >>> 0;
  return () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
}

function makeTexture(seed, base, marks = 1800, light = '#fff', dark = '#000') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const random = rng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < marks; i++) {
    ctx.globalAlpha = 0.06 + random() * 0.24;
    ctx.fillStyle = random() < 0.5 ? light : dark;
    ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2.5, 1 + random() * 2.5);
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const TEX = {
  asphalt: makeTexture(1, '#3d4046', 5000),
  slab: makeTexture(2, '#bfbdb4', 1400),
  concrete: makeTexture(3, '#aaa9a2', 2600),
  step: makeTexture(4, '#b5b3aa', 1600),
  plaster: makeTexture(5, '#e2dacb', 1500),
  wood: makeTexture(6, '#92643d', 1300, '#ffd6a0', '#2b190d'),
  roof: makeTexture(7, '#684638', 1800, '#e0a17a', '#21130f'),
  metal: makeTexture(8, '#b9c0c5', 1200),
  crate: makeTexture(9, '#b9945f', 1100),
  sand: makeTexture(10, '#d6c49a', 800),
  glass: makeTexture(11, '#a9d9f5', 500, '#fff', '#a9d9f5'),
  chest: makeTexture(12, '#76502f', 900, '#e8bd7a', '#2b1609')
};
const UVS = { asphalt: 10, slab: 4, concrete: 3, step: 1.5, plaster: 4, wood: 2, roof: 3, metal: 1.5, crate: 1.2, sand: 1.5, glass: 1.5, chest: 1 };
const materials = new Map();
function mat(kind, color = 0xffffff, glass = false) {
  const key = `${kind}|${color}|${glass}`;
  if (!materials.has(key)) {
    const material = new THREE.MeshLambertMaterial({
      map: TEX[kind], color,
      transparent: glass,
      opacity: glass ? 0.5 : 1,
      depthWrite: !glass,
      side: glass ? THREE.DoubleSide : THREE.FrontSide
    });
    material.userData.uvs = UVS[kind] || 3;
    materials.set(key, material);
  }
  return materials.get(key);
}
function fixUV(geometry, scale) {
  const pos = geometry.attributes.position, norm = geometry.attributes.normal, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(norm.getX(i)), y = Math.abs(norm.getY(i)), z = Math.abs(norm.getZ(i));
    if (y >= x && y >= z) uv.setXY(i, pos.getX(i) / scale, pos.getZ(i) / scale);
    else if (x >= z) uv.setXY(i, pos.getZ(i) / scale, pos.getY(i) / scale);
    else uv.setXY(i, pos.getX(i) / scale, pos.getY(i) / scale);
  }
  uv.needsUpdate = true;
}

export function isFree(colliders, x, z, radius = 1.5) {
  for (const collider of colliders) {
    if (collider.max.y < 0.5) continue;
    if (x > collider.min.x - radius && x < collider.max.x + radius && z > collider.min.z - radius && z < collider.max.z + radius) return false;
  }
  return true;
}

export function buildBRMap(scene, seed = 7) {
  const random = rng(seed);
  const pick = list => list[Math.floor(random() * list.length)];
  const root = new THREE.Group();
  root.name = 'battle-royale-city';
  scene.add(root);

  const colliders = [], chests = [], glassList = [], shards = [];
  const buckets = new Map(), spatial = new Map();
  let stamp = 0;
  const shardGeometry = new THREE.BoxGeometry(0.18, 0.18, 0.02);
  const shardMaterial = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.7 });
  const chestClosed = mat('chest'), chestOpen = mat('chest', 0x665342);
  const glassMaterial = mat('glass', 0xffffff, true);
  const roadPaint = new THREE.MeshLambertMaterial({ color: 0xf2e08a });

  function addCollider(x0, y0, z0, x1, y1, z1) {
    const collider = { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, active: true, stamp: 0, glass: null };
    colliders.push(collider);
    for (let x = Math.floor(x0 / GRID); x <= Math.floor(x1 / GRID); x++) {
      for (let z = Math.floor(z0 / GRID); z <= Math.floor(z1 / GRID); z++) {
        const key = `${x},${z}`;
        if (!spatial.has(key)) spatial.set(key, []);
        spatial.get(key).push(collider);
      }
    }
    return collider;
  }
  function near(x, z, radius) {
    const found = [], currentStamp = ++stamp;
    const x0 = Math.floor((x - radius) / GRID), x1 = Math.floor((x + radius) / GRID);
    const z0 = Math.floor((z - radius) / GRID), z1 = Math.floor((z + radius) / GRID);
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const list = spatial.get(`${gx},${gz}`);
      if (!list) continue;
      for (const collider of list) {
        if (!collider.active || collider.stamp === currentStamp) continue;
        collider.stamp = currentStamp; found.push(collider);
      }
    }
    return found;
  }
  function bucket(material, geometry) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const center = geometry.boundingBox.getCenter(new THREE.Vector3());
    const key = `${Math.floor((center.x + HALF) / RENDER_CHUNK)},${Math.floor((center.z + HALF) / RENDER_CHUNK)}`;
    if (!buckets.has(material)) buckets.set(material, new Map());
    const chunks = buckets.get(material);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(geometry);
  }
  function box(x0, y0, z0, x1, y1, z1, material, collide = true) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1), by = Math.max(y0, y1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    if (collide) addCollider(ax, ay, az, bx, by, bz);
    for (let tx = ax; tx < bx - 0.0001; tx += RENDER_CHUNK) {
      const tx1 = Math.min(bx, tx + RENDER_CHUNK);
      for (let tz = az; tz < bz - 0.0001; tz += RENDER_CHUNK) {
        const tz1 = Math.min(bz, tz + RENDER_CHUNK);
        const geometry = new THREE.BoxGeometry(Math.max(0.01, tx1 - tx), Math.max(0.01, by - ay), Math.max(0.01, tz1 - tz));
        fixUV(geometry, material.userData.uvs || 3);
        geometry.translate((tx + tx1) / 2, (ay + by) / 2, (tz + tz1) / 2);
        geometry.computeBoundingBox();
        bucket(material, geometry);
      }
    }
  }
  function flat(x0, z0, x1, z1, y, material) {
    for (let tx = x0; tx < x1 - 0.0001; tx += RENDER_CHUNK) {
      const tx1 = Math.min(x1, tx + RENDER_CHUNK);
      for (let tz = z0; tz < z1 - 0.0001; tz += RENDER_CHUNK) {
        const tz1 = Math.min(z1, tz + RENDER_CHUNK);
        const geometry = new THREE.PlaneGeometry(tx1 - tx, tz1 - tz);
        geometry.rotateX(-Math.PI / 2);
        fixUV(geometry, material.userData.uvs || 3);
        geometry.translate((tx + tx1) / 2, y, (tz + tz1) / 2);
        geometry.computeBoundingBox();
        bucket(material, geometry);
      }
    }
  }
  function glassPane(x0, y0, z0, x1, y1, z1) {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);
    const collider = addCollider(minX, minY, minZ, maxX, maxY, maxZ);
    const geometry = new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ);
    fixUV(geometry, 1.5);
    const mesh = new THREE.Mesh(geometry, glassMaterial);
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    root.add(mesh);
    const glass = { mesh, collider, broken: false };
    mesh.userData.glass = glass;
    collider.glass = glass;
    glassList.push(glass);
  }
  function wall(axis, a0, a1, c0, c1, bottom, top, hole, material) {
    const segment = (p0, p1, y0, y1, glass = false) => {
      if (p1 - p0 < 0.01 || y1 - y0 < 0.01) return;
      if (axis === 'x') {
        if (glass) glassPane(p0, y0, c0, p1, y1, c1);
        else box(p0, y0, c0, p1, y1, c1, material);
      } else {
        if (glass) glassPane(c0, y0, p0, c1, y1, p1);
        else box(c0, y0, p0, c1, y1, p1, material);
      }
    };
    if (!hole) { segment(a0, a1, bottom, top); return; }
    segment(a0, hole.p0, bottom, top);
    segment(hole.p1, a1, bottom, top);
    segment(hole.p0, hole.p1, hole.y1, top);
    if (hole.y0 > bottom) segment(hole.p0, hole.p1, bottom, hole.y0);
    if (hole.glass) segment(hole.p0, hole.p1, hole.y0, hole.y1, true);
  }
  function ring(x0, z0, x1, z1, bottom, top, door, windowBottom, windowTop, material) {
    const sides = [
      { id: 'z0', axis: 'x', a0: x0, a1: x1, c0: z0, c1: z0 + THICK },
      { id: 'z1', axis: 'x', a0: x0, a1: x1, c0: z1 - THICK, c1: z1 },
      { id: 'x0', axis: 'z', a0: z0 + THICK, a1: z1 - THICK, c0: x0, c1: x0 + THICK },
      { id: 'x1', axis: 'z', a0: z0 + THICK, a1: z1 - THICK, c0: x1 - THICK, c1: x1 }
    ];
    for (const side of sides) {
      const mid = (side.a0 + side.a1) / 2;
      let hole = null;
      if (side.id === door) hole = { p0: mid - 0.8, p1: mid + 0.8, y0: bottom, y1: bottom + 2.4 };
      else if (windowBottom !== undefined && side.a1 - side.a0 >= 5) hole = { p0: mid - 1, p1: mid + 1, y0: bottom + windowBottom, y1: bottom + windowTop, glass: true };
      wall(side.axis, side.a0, side.a1, side.c0, side.c1, bottom, top, hole, material);
    }
  }
  function roof(x0, z0, x1, z1, y, tint) {
    box(x0 - 0.2, y, z0 - 0.2, x1 + 0.2, y + 0.3, z1 + 0.2, mat('roof', tint), false);
  }
  function chest(x, y, z) {
    const geometry = new THREE.BoxGeometry(1, CHEST_H, 1);
    fixUV(geometry, 1);
    const mesh = new THREE.Mesh(geometry, chestClosed);
    mesh.position.set(x, y + CHEST_H / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    const collider = addCollider(x - 0.5, y, z - 0.5, x + 0.5, y + CHEST_H, z + 0.5);
    chests.push({ x, y: y + CHEST_H, z, mesh, col: collider, opened: false });
  }
  const wallMat = () => random() < 0.8 ? mat('concrete', pick([0xffffff, 0xd9d6cc, 0xc4c2b8, 0xe8e2d2])) : mat('plaster', pick([0xffffff, 0xd9d6cc, 0xc4c2b8, 0xe8e2d2]));
  function stairs(x0, z0, x1, z1, height, axis = 'x') {
    const count = Math.ceil(height / 0.5);
    const start = axis === 'x' ? x0 : z0, end = axis === 'x' ? x1 : z1;
    const width = (end - start) / count;
    for (let i = 0; i < count; i++) {
      const a = start + i * width, b = a + width, top = height * (i + 1) / count;
      if (axis === 'x') box(a, 0, z0, b, top, z1, mat('step'));
      else box(x0, 0, a, x1, top, b, mat('step'));
    }
  }
  function house(cx, cz, twoFloors = false) {
    const x0 = cx - 7, x1 = cx + 7, z0 = cz - 7, z1 = cz + 7, material = wallMat();
    const door = pick(['z0', 'z1', 'x0', 'x1']);
    ring(x0, z0, x1, z1, 0, FLOOR_H, door, 1, 2.2, material);
    flat(x0 + THICK, z0 + THICK, x1 - THICK, z1 - THICK, 0.06, mat('wood'));
    if (twoFloors) {
      stairs(x0 + THICK, cz - 1, cx - 2, cz + 1, FLOOR_H, 'x');
      box(cx - 2, FLOOR_H - 0.2, z0 + THICK, x1 - THICK, FLOOR_H, z1 - THICK, mat('wood'));
      box(x0 + THICK, FLOOR_H - 0.2, z0 + THICK, cx - 2, FLOOR_H, cz - 1, mat('wood'));
      box(x0 + THICK, FLOOR_H - 0.2, cz + 1, cx - 2, FLOOR_H, z1 - THICK, mat('wood'));
      ring(x0, z0, x1, z1, FLOOR_H, UPPER_H, null, 1, 2.5, material);
      roof(x0, z0, x1, z1, UPPER_H, pick([0xffffff, 0xc9b8a8, 0x9aa3ab]));
      chest(x1 - 2.2, FLOOR_H, z0 + 2.2);
    } else {
      roof(x0, z0, x1, z1, FLOOR_H, pick([0xffffff, 0xc9b8a8, 0x9aa3ab]));
    }
    chest(x1 - 2.2, 0, z1 - 2.2);
    if (random() < 0.5) chest(x0 + 2.2, 0, z1 - 2.2);
  }
  function sniperTower(cx, cz) {
    const x0 = cx + 2, x1 = cx + 8, z0 = cz - 3, z1 = cz + 3;
    box(x0, 0, z0, x1, TOWER_H, z1, mat('concrete', 0x9d9d98));
    const rail = mat('concrete', 0x777772), top = TOWER_H + 1.2;
    box(x0, TOWER_H, z0, x1, top, z0 + 0.4, rail);
    box(x0, TOWER_H, z1 - 0.4, x1, top, z1, rail);
    box(x1 - 0.4, TOWER_H, z0, x1, top, z1, rail);
    stairs(cx - 12, cz - 1.5, cx + 2, cz + 1.5, TOWER_H, 'x');
    chest(cx + 6, TOWER_H, cz + 1.2);
  }
  function container(x, z, axis, color) {
    if (axis === 'x') box(x, 0, z, x + 6, 2.6, z + 2.4, mat('metal', color));
    else box(x, 0, z, x + 2.4, 2.6, z + 6, mat('metal', color));
  }
  function crate(x, z, count = 1, size = 1.4) {
    for (let i = 0; i < count; i++) box(x, i * size, z, x + size, (i + 1) * size, z + size, mat('crate'));
  }
  function tree(x, z) {
    box(x - 0.25, 0, z - 0.25, x + 0.25, 3, z + 0.25, mat('wood', 0x5a3a20));
    const geometry = new THREE.SphereGeometry(1.7, 8, 6);
    geometry.translate(x, 4.2, z);
    bucket(mat('plaster', 0x3d7a3a), geometry);
  }

  // Main roads, crosswalk grid, perimeter wall, and central plaza.
  flat(-HALF, -HALF, HALF, HALF, 0, mat('asphalt'));
  const gridN = SIZE / CELL;
  for (let k = 0; k <= gridN; k++) {
    const p = -HALF + CELL * k;
    for (let start = -HALF + 12; start < HALF - 12; start += 12) {
      flat(p - 0.15, start, p + 0.15, start + 6, 0.015, roadPaint);
      flat(start, p - 0.15, start + 6, p + 0.15, 0.015, roadPaint);
    }
  }
  const perimeter = mat('concrete', 0x8a8a86);
  box(-HALF, 0, -HALF, HALF, WALL_H, -HALF + 2, perimeter);
  box(-HALF, 0, HALF - 2, HALF, WALL_H, HALF, perimeter);
  box(-HALF, 0, -HALF, -HALF + 2, WALL_H, HALF, perimeter);
  box(HALF - 2, 0, -HALF, HALF, WALL_H, HALF, perimeter);

  const houseTints = [0xa33a2c, 0x2c5aa0, 0x3c6e4a, 0xc26a1f, 0x6b7078];
  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      if (gx >= 9 && gx <= 10 && gz >= 9 && gz <= 10) continue;
      const cx = -HALF + CELL / 2 + gx * CELL;
      const cz = -HALF + CELL / 2 + gz * CELL;
      flat(cx - SIDEWALK, cz - SIDEWALK, cx + SIDEWALK, cz + SIDEWALK, SIDEWALK_Y, mat('slab'));
      if (TOWER_CELLS.has(`${gx},${gz}`)) { sniperTower(cx, cz); continue; }
      const roll = random();
      if (roll < 0.30) house(cx, cz, false);
      else if (roll < 0.60) house(cx, cz, true);
      else if (roll < 0.72) {
        container(cx - 6, cz - 6, 'x', pick(houseTints));
        container(cx + 1, cz + 3, 'z', pick(houseTints));
        chest(cx - 9.5, 0, cz + 9.5);
      } else if (roll < 0.84) {
        crate(cx - 5, cz - 5, 2); crate(cx + 4, cz + 4, 3); crate(cx + 4, cz - 5, 1);
        chest(cx - 9.5, 0, cz + 9.5);
      } else if (roll < 0.94) {
        box(cx - 3, 0, cz - 3, cx + 3, 8, cz + 3, mat('concrete'));
        stairs(cx + 7, cz - 1, cx + 3, cz + 1, 8, 'x');
        chest(cx, 8, cz);
      } else {
        box(cx - 6, 0, cz, cx + 6, 1.5, cz + 1, mat('sand'));
        box(cx - 1, 0, cz - 6, cx, 1.5, cz - 2, mat('sand'));
        chest(cx + 8, 0, cz + 8);
      }
      if (random() < 0.6) tree(cx + 8.5, cz - 8.5);
    }
  }
  // Central plaza landmarks and cover.
  box(-14, 0, -14, 14, 3, 14, mat('concrete'));
  box(-4, 3, -4, 4, 12, 4, mat('concrete', 0x858b8d));
  stairs(-18, -2, -14, 2, 3, 'x'); stairs(18, -2, 14, 2, 3, 'x');
  stairs(-2, -18, 2, -14, 3, 'z'); stairs(-2, 18, 2, 14, 3, 'z');
  chest(-9, 3, -9); chest(9, 3, 9); chest(9, 3, -9); chest(-9, 3, 9);

  function breakGlass(mesh) {
    const glass = mesh.userData.glass;
    if (!glass || glass.broken) return;
    glass.broken = true; root.remove(mesh);
    if (glass.collider) glass.collider.active = false;
    for (let i = 0; i < 10; i++) {
      const shard = new THREE.Mesh(shardGeometry, shardMaterial);
      shard.position.copy(mesh.position);
      shard.position.x += (Math.random() - 0.5) * 1.5;
      shard.position.y += (Math.random() - 0.5) * 1.5;
      shard.position.z += (Math.random() - 0.5) * 1.5;
      shard.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3);
      shard.userData.life = 1.5; root.add(shard); shards.push(shard);
    }
  }
  function openChest(chest) {
    if (chest.opened) return false;
    chest.opened = true; chest.mesh.material = chestOpen; chest.col.active = false;
    return true;
  }
  function resetWorld() {
    for (const chest of chests) { chest.opened = false; chest.mesh.material = chestClosed; chest.col.active = true; }
    for (const glass of glassList) {
      if (glass.broken) { glass.broken = false; root.add(glass.mesh); }
      if (glass.collider) glass.collider.active = true;
    }
    for (const shard of shards) root.remove(shard);
    shards.length = 0;
  }
  function update(dt) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const shard = shards[i], velocity = shard.userData.vel;
      velocity.y -= 9.8 * dt; shard.position.addScaledVector(velocity, dt); shard.userData.life -= dt;
      if (shard.userData.life <= 0 || shard.position.y < 0) { root.remove(shard); shards.splice(i, 1); }
    }
  }

  for (const [material, chunks] of buckets) {
    for (const [chunkKey, geometries] of chunks) {
      const merged = mergeGeometries(geometries, false);
      for (const geometry of geometries) geometry.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `city-chunk-${chunkKey}`;
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = true;
      root.add(mesh);
    }
  }
  buckets.clear();
  return { root, colliders, chests, near, breakGlass, openChest, resetWorld, update };
}
