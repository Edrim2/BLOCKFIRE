import * as THREE from 'three';

export const MAP_SIZE = 90;
export const HALF = 45;
const WALL_H = 12;
const T = 0.4;
const EPS = 0.001;

function makeTileTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d8d4c8'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#aaa597'; g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(MAP_SIZE / 4, MAP_SIZE / 4);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeStoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8c7b65'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const v = 90 + Math.random() * 60;
    g.fillStyle = `rgba(${v},${v * 0.9},${v * 0.8},0.6)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 20 + Math.random() * 40, 10 + Math.random() * 20);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildMap(scene) {
  const colliders = [];
  const spawns = [];
  const glasses = [];
  const roofs = [];
  const shards = [];
  const overlaps = [];
  const root = new THREE.Group();
  scene.add(root);

  const cache = {};
  const solid = c => cache[c] || (cache[c] = new THREE.MeshLambertMaterial({ color: c }));
  const mats = {
    concrete: solid(0xcfcbc0), low: solid(0xdcd6c6), sand: solid(0xc8b48a),
    crate: solid(0x9a7448), wood: solid(0xb08a5a), furn: solid(0x7d5e3c),
    roof: solid(0x5e5a55),
    red: solid(0xa33a2c), blue: solid(0x2c5aa0), green: solid(0x3c6e4a),
    orange: solid(0xc26a1f), metal: solid(0x6b7078),
    stone: new THREE.MeshLambertMaterial({ map: makeStoneTexture() }),
    floor: new THREE.MeshLambertMaterial({ map: makeTileTexture() }),
    glass: new THREE.MeshLambertMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, depthWrite: false }),
  };
  const shardGeo = new THREE.BoxGeometry(0.18, 0.18, 0.02);
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.7 });

  function box(x0, y0, z0, x1, y1, z1, mat, collide = true) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1), by = Math.max(y0, y1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, bz - az), mat);
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    let col = null;
    if (collide) {
      col = { min: { x: ax, y: ay, z: az }, max: { x: bx, y: by, z: bz } };
      for (const o of colliders) {
        if (ax < o.max.x - EPS && bx > o.min.x + EPS &&
            ay < o.max.y - EPS && by > o.min.y + EPS &&
            az < o.max.z - EPS && bz > o.min.z + EPS) {
          overlaps.push([col, o]);
          console.warn('Sobreposição em', col, o);
          break;
        }
      }
      colliders.push(col);
    }
    return { mesh: m, col };
  }

  const block = (x0, z0, x1, z1, h, mat = mats.concrete, collide = true) =>
    box(x0, 0, z0, x1, h, z1, mat, collide);

  function stairs(x0, z0, x1, z1, h, axis = 'x') {
    const steps = Math.ceil(h / 0.5);
    const a0 = axis === 'x' ? x0 : z0;
    const a1 = axis === 'x' ? x1 : z1;
    const sw = (a1 - a0) / steps;
    for (let i = 0; i < steps; i++) {
      const a = a0 + i * sw, b = a + sw;
      const top = h * (i + 1) / steps;
      if (axis === 'x') block(a, z0, b, z1, top);
      else block(x0, a, x1, b, top);
    }
  }

  function crate(x, z, n = 1, s = 1.4) {
    for (let i = 0; i < n; i++) box(x, i * s, z, x + s, (i + 1) * s, z + s, mats.crate);
  }

  function container(x, z, axis, mat) {
    if (axis === 'x') block(x, z, x + 6, z + 2.4, 2.6, mat);
    else block(x, z, x + 2.4, z + 6, 2.6, mat);
  }

  function strip(axis, a0, a1, c0, c1, h, hole) {
    const P = (p0, p1, y0, y1, m = mats.concrete, glass = false) => {
      if (p1 - p0 < EPS || y1 - y0 < EPS) return;
      const r = axis === 'x' ? box(p0, y0, c0, p1, y1, c1, m)
                             : box(c0, y0, p0, c1, y1, p1, m);
      if (glass) glasses.push(r);
    };
    if (!hole) { P(a0, a1, 0, h); return; }
    const { p0, p1, y0, y1, glass } = hole;
    P(a0, p0, 0, h);
    P(p1, a1, 0, h);
    P(p0, p1, y1, h);
    if (y0 > 0) P(p0, p1, 0, y0);
    if (glass) P(p0, p1, y0, y1, mats.glass, true);
  }

  function house(x0, z0, x1, z1, h, door) {
    const sides = [
      { id: 'z0', axis: 'x', a0: x0 + T, a1: x1 - T, c0: z0, c1: z0 + T },
      { id: 'z1', axis: 'x', a0: x0 + T, a1: x1 - T, c0: z1 - T, c1: z1 },
      { id: 'x0', axis: 'z', a0: z0, a1: z1, c0: x0, c1: x0 + T },
      { id: 'x1', axis: 'z', a0: z0, a1: z1, c0: x1 - T, c1: x1 },
    ];
    for (const s of sides) {
      const mid = (s.a0 + s.a1) / 2, len = s.a1 - s.a0;
      let hole = null;
      if (s.id === door) hole = { p0: mid - 0.8, p1: mid + 0.8, y0: 0, y1: 2.4 };
      else if (len >= 5) hole = { p0: mid - 1, p1: mid + 1, y0: 1, y1: 2.2, glass: true };
      strip(s.axis, s.a0, s.a1, s.c0, s.c1, h, hole);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 2 * T, z1 - z0 - 2 * T), mats.wood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2);
    floor.receiveShadow = true;
    root.add(floor);
    const roof = box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.3, z1 + 0.2, mats.roof, false);
    roofs.push(roof.mesh);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box(cx - 1.5, 0, cz - 0.4, cx - 0.5, 0.9, cz + 0.4, mats.furn);
    box(x0 + T, 0, z0 + T + 0.2, x0 + T + 0.6, 2.0, z0 + T + 1.4, mats.furn);
  }

  // chão
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // muralha
  block(-HALF, -HALF, HALF, -HALF + 2, WALL_H, mats.stone);
  block(-HALF, HALF - 2, HALF, HALF, WALL_H, mats.stone);
  block(-HALF, -HALF, -HALF + 2, HALF, WALL_H, mats.stone);
  block(HALF - 2, -HALF, HALF, HALF, WALL_H, mats.stone);

  // casas
  house(-40, -40, -28, -30, 4.5, 'z1');
  house(28, -40, 40, -30, 4.5, 'z1');
  house(-40, 28, -28, 40, 4.5, 'z0');
  house(28, 28, 40, 40, 4.5, 'z0');
  house(-6, -40, 8, -30, 4, 'z1');
  house(-6, 30, 8, 40, 4, 'z0');
  house(-40, -6, -30, 6, 4, 'x1');
  house(30, -6, 40, 6, 4, 'x0');
  house(-30, -22, -24, -16, 3.5, 'x1');
  house(24, 16, 30, 22, 3.5, 'x0');

  // torres de sniper nas diagonais
  block(-22, -22, -18, -18, 8);   stairs(-10, -21, -18, -19, 8, 'x');
  block(18, -22, 22, -18, 8);     stairs(10, -21, 18, -19, 8, 'x');
  block(-22, 18, -18, 22, 8);     stairs(-10, 19, -18, 21, 8, 'x');
  block(18, 18, 22, 22, 8);       stairs(10, 19, 18, 21, 8, 'x');

  // praça central
  block(-6, -4, 2, 6, 5);
  stairs(-6, 10, 2, 6, 5, 'z');
  block(3, -2, 6, 2, 1.5, mats.low);

  // sacos de areia
  block(-16, -12, -10, -11, 1.1, mats.sand);
  block(11, -12, 16, -11, 1.1, mats.sand);
  block(-16, 12, -10, 13, 1.1, mats.sand);
  block(11, 12, 16, 13, 1.1, mats.sand);
  block(-2, 14, 2, 15, 1.8, mats.low);

  // ruínas
  block(-32, -14, -26, -13, 3, mats.stone);
  block(14, -34, 20, -33, 3, mats.stone);

  // containers
  container(-24, -28, 'x', mats.red);
  container(18, 26, 'z', mats.blue);
  container(-30, 20, 'z', mats.green);
  container(26, -24, 'x', mats.orange);
  container(-26, -2, 'z', mats.metal);
  container(22, 8, 'z', mats.red);

  // caixotes
  crate(-34, -20, 2);
  crate(34, 20, 2);
  crate(6, -22, 2);
  crate(-10, 28, 2);
  crate(-16, 26, 1);
  crate(-20, -8, 2);
  crate(24, 4, 1);

  // parkour NE
  block(8, -12, 10, -10, 2.5);
  block(6, -16, 10, -14, 3.5);
  block(12, -14, 14, -12, 4.5);
  block(14, -10, 18, -8, 6.5);
  block(18, -14, 19, -6, 9);

  // parkour SW
  block(-24, 6, -23, 14, 9);
  block(-20, 8, -18, 10, 3);
  block(-20, 14, -18, 16, 5.5);
  block(-14, 16, -12, 18, 2);

  spawns.push(
    { x: -36, z: -26 }, { x: 36, z: 26 },
    { x: -36, z: 26 }, { x: 36, z: -26 },
    { x: 0, z: -26 }, { x: 0, z: 26 }
  );

  function breakGlass(g) {
    const i = glasses.indexOf(g);
    if (i < 0) return false;
    glasses.splice(i, 1);
    root.remove(g.mesh);
    if (g.col) {
      const j = colliders.indexOf(g.col);
      if (j >= 0) colliders.splice(j, 1);
    }
    for (let k = 0; k < 14; k++) {
      const s = new THREE.Mesh(shardGeo, shardMat);
      s.position.copy(g.mesh.position);
      s.position.x += (Math.random() - 0.5) * 0.8;
      s.position.y += (Math.random() - 0.5) * 0.8;
      s.position.z += (Math.random() - 0.5) * 0.8;
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3);
      s.userData.life = 1.5;
      root.add(s);
      shards.push(s);
    }
    return true;
  }

  const findGlass = mesh => glasses.find(g => g.mesh === mesh) || null;

  function update(dt) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i], v = s.userData.vel;
      v.y -= 9.8 * dt;
      s.position.addScaledVector(v, dt);
      s.rotation.x += dt * 5;
      s.rotation.z += dt * 4;
      s.userData.life -= dt;
      if (s.userData.life <= 0 || s.position.y < 0) {
        root.remove(s);
        shards.splice(i, 1);
      }
    }
  }

  return { root, colliders, spawns, glasses, roofs, breakGlass, findGlass, update, overlaps };
}
