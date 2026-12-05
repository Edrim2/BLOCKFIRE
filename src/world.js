import { getMap as getCSMap, MATERIALS as CS_MATERIALS } from './cs-maps.js';

// Mapa do BLOCKFIRE v5: 400 x 400 com cidade em grade. Todos os prédios e
// barracos têm interior com porta, paredes e mobília. Exporta createWorld e
// retorna { colliders, targets, windows, spawns, sky }.
// Paredes, janelas, telhados e árvores são desenhados em lote (InstancedMesh).

const ROADS = [-180, -120, -60, 0, 60, 120, 180];
const ROAD_HALF = 7;
const SHOULDER = 9;
const WALL_T = 0.3;
const DOOR_GAP = 2.4;
const DOOR_H = 2.6;
const CEIL = 3.6; // altura do andar térreo dos prédios

// Gerador com semente fixa: o mapa é igual em todos os celulares
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(THREE, scene) {
  const sceneChildrenBeforeWorld = new Set(scene.children);
  const colliders = [];
  const targets = [];
  const windows = [];
  const spawns = [];
  // Objetos sólidos feitos com block(): postes, carros, casas feitas à mão, caixas, etc.
  // Quando uma explosão os atinge, viram escombros.
  const movables = [];
  const occupied = [];
  const rand = mulberry32(2026);

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CONE = new THREE.ConeGeometry(1, 1, 6);
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const materials = new Map();

  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });

  const mat = (color) => {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshLambertMaterial({ color }));
    }
    return materials.get(color);
  };

  // Blocos estáticos entram num único lote (InstancedMesh), para ter poucos desenhos.
  const blockItems = [];
  const block = (x, y, z, sx, sy, sz, color, collide = false) => {
    let collider = null;
    if (collide) {
      collider = {
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minY: y - sy / 2,
        maxY: y + sy / 2,
        bottom: y - sy / 2,
        top: y + sy / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      };
      colliders.push(collider);
    }

    const it = { x, y, z, sx, sy, sz, color, collider, hp: 40, hidden: false, idx: blockItems.length };
    blockItems.push(it);

    // Peças pequenas e médias podem ser derrubadas (floors e roads ficam de fora)
    const big = Math.max(sx, sy, sz) >= 14;
    const thin = sy < 0.1;
    if (!big && !thin) movables.push(it);
    return it;
  };

  // Alvos de treino continuam como malhas próprias, porque precisam ser atingíveis e reaparecer
  const targetMesh = (x, y, z, sx, sy, sz, color) => {
    const mesh = new THREE.Mesh(BOX, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const cone = (x, y, z, radius, height, color) => {
    const mesh = new THREE.Mesh(CONE, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  // Muitas peças iguais em um único draw call. Cada item tem cor própria.
  const instanced = (items, geometry = BOX) => {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, whiteMat, items.length);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();

    items.forEach((it, i) => {
      p.set(it.x, it.y, it.z);
      s.set(it.sx, it.sy, it.sz);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHex(it.color));
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const occupy = (x0, x1, z0, z1) => occupied.push({ x0, x1, z0, z1 });

  const overlapsOccupied = (x0, x1, z0, z1) =>
    occupied.some(r => x0 < r.x1 && x1 > r.x0 && z0 < r.z1 && z1 > r.z0);

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  // Lista de peças em lote (paredes, pisos, tetos, telhados, mobília)
  const wallItems = [];
  const windowItems = [];

  const pushWall = (x, y, z, sx, sy, sz, color, collide) => {
    const it = { x, y, z, sx, sy, sz, color, collider: null, hidden: false };
    wallItems.push(it);
    if (collide) {
      it.collider = {
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minY: y - sy / 2,
        maxY: y + sy / 2,
        bottom: y - sy / 2,
        top: y + sy / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      };
      colliders.push(it.collider);
    }
  };

  // Parede externa de um cômodo, com porta no meio se hasDoor, e verga sobre a porta
  const wallRun = (a, b, fixed, horizontal, hasDoor, hWall, color) => {
    const pieces = hasDoor
      ? [[a, (a + b) / 2 - DOOR_GAP / 2], [(a + b) / 2 + DOOR_GAP / 2, b]]
      : [[a, b]];

    for (const [s, e] of pieces) {
      if (e - s < 0.01) continue;
      const c = (s + e) / 2;
      const len = e - s;
      if (horizontal) pushWall(c, hWall / 2, fixed, len, hWall, WALL_T, color, true);
      else pushWall(fixed, hWall / 2, c, WALL_T, hWall, len, color, true);
    }

    if (hasDoor) {
      const m = (a + b) / 2;
      const lh = hWall - DOOR_H;
      if (lh > 0.05) {
        if (horizontal) pushWall(m, DOOR_H + lh / 2, fixed, DOOR_GAP, lh, WALL_T, color, false);
        else pushWall(fixed, DOOR_H + lh / 2, m, WALL_T, lh, DOOR_GAP, color, false);
      }
    }
  };

  // Cômodo fechado com uma porta
  const buildRoom = (x0, x1, z0, z1, hWall, color, door) => {
    wallRun(x0, x1, z0, true, door === 'z-', hWall, color);
    wallRun(x0, x1, z1, true, door === 'z+', hWall, color);
    wallRun(z0, z1, x0, false, door === 'x-', hWall, color);
    wallRun(z0, z1, x1, false, door === 'x+', hWall, color);
  };

  // Divisória no meio do cômodo, com passagem
  const partition = (a, b, fixed, hWall, color) => {
    const m = (a + b) / 2;
    for (const [s, e] of [[a, m - DOOR_GAP / 2], [m + DOOR_GAP / 2, b]]) {
      if (e - s < 0.01) continue;
      pushWall((s + e) / 2, hWall / 2, fixed, e - s, hWall, WALL_T, color, true);
    }
    const lh = hWall - DOOR_H;
    if (lh > 0.05) pushWall(m, DOOR_H + lh / 2, fixed, DOOR_GAP, lh, WALL_T, color, false);
  };

  // Janela decorativa (sem colisão) numa fachada
  const addWin = (x, y, z, alongX) => {
    windowItems.push({
      x,
      y,
      z,
      sx: alongX ? 1.2 : 0.1,
      sy: 1.2,
      sz: alongX ? 0.1 : 1.2,
      color: 0xbfe6f2
    });
  };

  // ---------- Céu ----------
  const skyGeo = new THREE.SphereGeometry(190, 48, 32);
  const skyPos = skyGeo.attributes.position;
  const skyColors = [];
  const skyTop = new THREE.Color(0x4f8fd6);
  const skyHorizon = new THREE.Color(0xc4e4f2);
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.max(0, Math.min(1, skyPos.getY(i) / 190));
    const c = skyHorizon.clone().lerp(skyTop, Math.pow(t, 0.6));
    skyColors.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: false
    })
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  // ---------- Chão, ruas e faixas ----------
  block(0, -0.1, 0, 400, 0.2, 400, 0x59636b);

  for (const r of ROADS) {
    block(r, 0.02, 0, ROAD_HALF * 2, 0.04, 400, 0x30343a);
    block(0, 0.03, r, 400, 0.04, ROAD_HALF * 2, 0x30343a);
  }

  const dashes = [];
  for (const r of ROADS) {
    for (let v = -190; v <= 190; v += 8) {
      if (!ROADS.some(q => Math.abs(v - q) < 9)) {
        dashes.push({ x: r, y: 0.05, z: v, sx: 0.3, sy: 0.02, sz: 3, color: 0xf2f2f2 });
        dashes.push({ x: v, y: 0.05, z: r, sx: 3, sy: 0.02, sz: 0.3, color: 0xf2f2f2 });
      }
    }
  }
  instanced(dashes);

  const cloudItems = [];
  for (let i = 0; i < 16; i++) {
    const x = (rand() * 2 - 1) * 150;
    const y = 48 + rand() * 12;
    const z = (rand() * 2 - 1) * 150;
    cloudItems.push({ x, y, z, sx: 12, sy: 3, sz: 7, color: 0xffffff });
    cloudItems.push({ x: x + 4, y: y + 1, z: z + 1, sx: 7, sy: 2.5, sz: 5, color: 0xffffff });
  }
  instanced(cloudItems);

  // ---------- Casa feita à mão (com interior completo) ----------
  const SCALE = 1.5;

  const house = (opts) => {
    const { x, z, color, door, furniture = true } = opts;
    const w = opts.w * SCALE;
    const d = opts.d * SCALE;
    const h = opts.h * SCALE;

    const t = WALL_T;
    const gap = 2.4;
    const hw = w / 2;
    const hd = d / 2;
    const winW = 1.6;
    const sillY = 1.4;
    const lintelY = 3.0;

    occupy(x - hw - 1.5, x + hw + 1.5, z - hd - 1.5, z + hd + 1.5);

    const winCut = (c) => ({ s: c - winW / 2, e: c + winW / 2, window: true, door: false });
    const doorCut = (c) => ({ s: c - gap / 2, e: c + gap / 2, window: false, door: true });

    const cutsFor = (center, span, hasDoor) => {
      const list = [winCut(center + 0.3 * span)];
      if (hasDoor) list.push(doorCut(center));
      return list.sort((p, q) => p.s - q.s);
    };

    const addWindow = (cut, fixed, horizontal) => {
      const len = cut.e - cut.s;
      const c = (cut.s + cut.e) / 2;
      const gh = lintelY - sillY;
      const gy = sillY + gh / 2;
      const mesh = new THREE.Mesh(BOX, glassMat);

      let collider;
      if (horizontal) {
        mesh.position.set(c, gy, fixed);
        mesh.scale.set(len, gh, 0.08);
        collider = { minX: c - len / 2, maxX: c + len / 2, minY: sillY, maxY: lintelY, bottom: sillY, top: lintelY, minZ: fixed - 0.04, maxZ: fixed + 0.04, glass: true };
      } else {
        mesh.position.set(fixed, gy, c);
        mesh.scale.set(0.08, gh, len);
        collider = { minX: fixed - 0.04, maxX: fixed + 0.04, minY: sillY, maxY: lintelY, bottom: sillY, top: lintelY, minZ: c - len / 2, maxZ: c + len / 2, glass: true };
      }

      scene.add(mesh);
      colliders.push(collider);

      windows.push({
        mesh,
        break() {
          if (!mesh.visible) return;
          mesh.visible = false;
          const i = colliders.indexOf(collider);
          if (i >= 0) colliders.splice(i, 1);
        }
      });
    };

    const wall = (a, b, fixed, horizontal, cuts) => {
      const solid = (s, e, y0, height, collide) => {
        if (e - s < 0.01) return;
        const c = (s + e) / 2;
        const len = e - s;
        if (horizontal) {
          block(c, y0 + height / 2, fixed, len, height, t, color, collide);
        } else {
          block(fixed, y0 + height / 2, c, t, height, len, color, collide);
        }
      };

      let pos = a;
      for (const cut of cuts) {
        solid(pos, cut.s, 0, h, true);
        if (cut.window) {
          solid(cut.s, cut.e, 0, sillY, false);
          solid(cut.s, cut.e, lintelY, h - lintelY, false);
          addWindow(cut, fixed, horizontal);
        } else if (cut.door) {
          // Verga sobre a porta: a passagem vai só até a altura da porta
          solid(cut.s, cut.e, DOOR_H, h - DOOR_H, false);
        }
        pos = cut.e;
      }
      solid(pos, b, 0, h, true);
    };

    wall(x - hw, x + hw, z - hd, true, cutsFor(x, w, door === 'z-'));
    wall(x - hw, x + hw, z + hd, true, cutsFor(x, w, door === 'z+'));
    wall(z - hd, z + hd, x - hw, false, cutsFor(z, d, door === 'x-'));
    wall(z - hd, z + hd, x + hw, false, cutsFor(z, d, door === 'x+'));

    wall(x - hw + t, x + hw - t, z, true, [doorCut(x)]);

    if (door === 'z+') block(x, 0.08, z + hd + 0.7, gap + 0.6, 0.16, 1.2, 0x9a9a9a);
    if (door === 'z-') block(x, 0.08, z - hd - 0.7, gap + 0.6, 0.16, 1.2, 0x9a9a9a);
    if (door === 'x+') block(x + hw + 0.7, 0.08, z, 1.2, 0.16, gap + 0.6, 0x9a9a9a);
    if (door === 'x-') block(x - hw - 0.7, 0.08, z, 1.2, 0.16, gap + 0.6, 0x9a9a9a);

    block(x, 0.03, z, w - t * 2, 0.06, d - t * 2, 0x8a6d4f);
    block(x, h + 0.1, z, w + 0.5, 0.2, d + 0.5, 0x5a3b33);
    block(x, 0.08, z + hd / 2, w * 0.4, 0.02, d * 0.4, 0x9b4d4d);

    if (furniture) {
      block(x - hw / 2, 0.35, z - hd / 2, 1.4, 0.7, 2.2, 0x3d6b9e, true);
      block(x + hw - 0.55, 1.0, z - hd / 2, 0.5, 2.0, 1.8, 0x6b4a2e, true);
      block(x - hw + 0.5, 0.6, z - hd + 0.6, 0.1, 1.2, 0.1, 0x333333);
      block(x - hw + 0.5, 1.3, z - hd + 0.6, 0.4, 0.3, 0.4, 0xffe9a8);

      block(x - hw / 2, 0.3, z + hd / 2, 1.8, 0.6, 0.8, 0x4a5d3a, true);
      block(x + hw / 2, 0.4, z + hd / 2, 1.3, 0.8, 1.3, 0x7a5230, true);
      block(x - hw + 0.5, 0.8, z + hd - 0.6, 0.1, 1.6, 0.1, 0x333333);
      block(x - hw + 0.5, 1.7, z + hd - 0.6, 0.4, 0.3, 0.4, 0xffe9a8);
    }
  };

  // ---------- Conteúdo feito à mão (centro) ----------
  house({ x: 14, z: -14, w: 8, d: 7, h: 3.4, color: 0x9c755b, door: 'x-' });
  house({ x: 28, z: -14, w: 7, d: 6, h: 3.4, color: 0x647d91, door: 'z+' });
  house({ x: -14, z: -14, w: 9, d: 8, h: 3.6, color: 0xb1a17c, door: 'x+' });
  house({ x: -30, z: -18, w: 7, d: 7, h: 4.2, color: 0x8b695b, door: 'z+' });
  house({ x: 14, z: 14, w: 8, d: 8, h: 3.4, color: 0x777b87, door: 'x-' });
  house({ x: -14, z: 14, w: 10, d: 6, h: 3.2, color: 0x9a8b75, door: 'x+' });

  house({ x: -30, z: 30, w: 12, d: 9, h: 4.5, color: 0x637b70, door: 'z-', furniture: false });
  block(-33, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-27, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-33, 1.0, 32.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-33, 2.6, 27.5, 0.9, 0.9, 0.9, 0xa8844f);
  block(-26, 0.6, 33, 1.2, 1.2, 1.2, 0x8b6b3e, true);
  block(-26, 1.8, 33, 1.2, 1.2, 1.2, 0x8b6b3e);

  const car = (x, z, color) => {
    block(x, 0.6, z, 1.9, 1.0, 4.2, color, true);
    block(x, 1.45, z - 0.2, 1.7, 0.7, 2.2, 0x20262e);
  };
  car(-4.2, 40, 0xb03a2e);
  car(4.4, -44, 0x3a6fb0);
  // Postes e placas de rua para quebrar as grandes áreas vazias entre quarteirões.
  for (const [x, z] of [[-62, -62], [62, -62], [-62, 62], [62, 62], [0, -62], [0, 62]]) {
    block(x, 3.0, z, 0.18, 6.0, 0.18, 0x30363a, true);
    block(x, 6.1, z, 0.85, 0.18, 0.85, 0xd8d4b8);
    block(x, 5.75, z, 0.55, 0.12, 0.55, 0xeee2b7);
  }
  // Barreiras urbanas e pequenos canteiros junto às esquinas.
  for (const [x, z, sx, sz] of [[-54, -12, 5, 1], [54, 12, 5, 1], [-12, 54, 1, 5], [12, -54, 1, 5]]) {
    block(x, 0.65, z, sx, 1.3, sz, 0x70777b, true);
  }

  for (const z of [-42, -28, 24, 42]) {
    for (const x of [-8, 8]) {
      block(x, 2.5, z, 0.2, 5, 0.2, 0x2b2b2b, true);
      block(x, 5.0, z, 0.8, 0.2, 0.8, 0xfff2c0);
    }
  }

  for (const [x, z] of [[-4, -3], [3.5, -2], [-9.5, 4], [9.5, -4]]) {
    block(x, 0.6, z, 1.2, 1.2, 1.2, 0x8b6b3e, true);
  }

  block(9.5, 0.4, 27, 2.0, 0.8, 0.5, 0x7a5a3a, true);

  block(33, 0.6, 9, 20, 1.2, 0.4, 0x6b6f75, true);
  // Faixas e coberturas do estande de tiro: três corredores com separadores baixos.
  block(24, 0.04, 25, 0.16, 0.08, 22, 0xd9d5c6);
  block(30, 0.04, 25, 0.16, 0.08, 22, 0xd9d5c6);
  block(36, 0.04, 25, 0.16, 0.08, 22, 0xd9d5c6);
  for (const x of [21, 27, 33, 39]) {
    block(x, 0.55, 23, 0.22, 1.1, 18, 0x777e82, true);
    block(x, 1.18, 23, 0.32, 0.12, 18, 0xc7b98c);
  }
  // Bancadas laterais para dar profundidade visual à área de treino.
  block(18.7, 0.55, 30, 1.0, 1.1, 5.5, 0x6b5744, true);
  block(41.3, 0.55, 30, 1.0, 1.1, 5.5, 0x6b5744, true);
  for (const z of [16, 22, 28, 34]) {
    for (const x of [24, 30, 36]) {
      targets.push(targetMesh(x, 1, z, 1.2, 2, 1.2, 0xe34d4d));
    }
  }
  for (let i = 0; i < 6; i++) {
    targets.push(targetMesh(-5 + (i % 3) * 5, 1, -25 - Math.floor(i / 3) * 7, 1.2, 2, 1.2, 0xe34d4d));
  }

  for (const [x, z] of [[20, -22], [36, -20], [-22, -22], [-40, -30], [22, 22], [36, 18], [-24, 10], [-42, -4]]) {
    block(x, 0.5, z, 1.4, 1.0, 1.4, 0x3d7a3d, true);
  }

  // ---------- Cidade em grade ----------
  const BUILDING_COLORS = [
    0x9c755b, 0x647d91, 0xb1a17c, 0x777b87, 0x8b695b,
    0x637b70, 0x9a8b75, 0x778b9b, 0x6e6e6e, 0xa67c52
  ];
  const SHACK_COLORS = [0x9aa3a8, 0x7a5a3a, 0x4f7aa8, 0x5d8a5a, 0xc9a94a, 0x8c6f5a];

  const trunks = [];
  const canopies = [];
  const buildings = []; // prédios da cidade, para poder derrubar

  // Prédio com térreo habitável (sala e quarto) e andares acima decorativos
  const addBuilding = (cx, cz, w, d, h, color) => {
    occupy(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz + d / 2 + 1);
    const wallFrom = wallItems.length;
    const winFrom = windowItems.length;
    const cStart = colliders.length;
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    const door = pick(['x-', 'x+', 'z-', 'z+']);

    buildRoom(x0, x1, z0, z1, CEIL, color, door);
    partition(x0 + WALL_T, x1 - WALL_T, cz, CEIL, color);

    // Piso e teto do térreo
    pushWall(cx, 0.03, cz, w - WALL_T * 2, 0.06, d - WALL_T * 2, 0x8a6d4f, false);
    pushWall(cx, CEIL + 0.1, cz, w + 0.2, 0.2, d + 0.2, 0x5a3b33, false);

    // Andares acima do térreo: só fachada, sem interior
    if (h > CEIL + 1.2) {
      pushWall(cx, (CEIL + 0.2 + h) / 2, cz, w, h - CEIL - 0.2, d, color, false);
    }

    // Telhado
    pushWall(cx, h + 0.2, cz, w + 0.6, 0.4, d + 0.6, 0x4a4a4a, false);

    // Mobília do térreo: cama no quarto de trás e sofá na sala da frente
    if (w >= 8 && d >= 8) {
      pushWall(cx - w * 0.22, 0.35, cz - d * 0.25, 1.4, 0.7, 2.2, 0x3d6b9e, true);
      pushWall(cx + w * 0.22, 0.3, cz + d * 0.25, 1.8, 0.6, 0.8, 0x4a5d3a, true);
    }

    // Janelas do térreo nas fachadas sem porta
    const faces = [
      { door: 'z-', fixedZ: z0 - 0.17, horizontal: true },
      { door: 'z+', fixedZ: z1 + 0.17, horizontal: true },
      { door: 'x-', fixedX: x0 - 0.17, horizontal: false },
      { door: 'x+', fixedX: x1 + 0.17, horizontal: false }
    ];
    for (const f of faces) {
      if (f.door === door) continue;
      if (f.horizontal) {
        for (const off of [-w * 0.28, w * 0.28]) addWin(cx + off, 1.8, f.fixedZ, true);
      } else {
        for (const off of [-d * 0.28, d * 0.28]) addWin(f.fixedX, 1.8, cz + off, false);
      }
    }

    // Janelas dos andares de cima nas duas fachadas maiores
    for (let y = CEIL + 1.5; y < h - 1.2; y += 3.2) {
      for (let k = 0; k < Math.floor(w / 3); k++) {
        const x = cx - w / 2 + (k + 0.5) * (w / Math.floor(w / 3));
        addWin(x, y, z0 - 0.17, true);
        addWin(x, y, z1 + 0.17, true);
      }
    }

    buildings.push({
      x0: x0 - 0.3, x1: x1 + 0.3, z0: z0 - 0.3, z1: z1 + 0.3,
      cx, cz, w, d, h,
      wFrom: wallFrom, wTo: wallItems.length,
      winFrom, winTo: windowItems.length,
      colliders: colliders.slice(cStart),
      destroyed: false,
      hp: 100
    });
  };

  // Barraco pequeno com porta e cômodo interno
  const buildShack = (cx, cz, w, d, h, color) => {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    buildRoom(x0, x1, z0, z1, h, color, pick(['x-', 'x+', 'z-', 'z+']));
    pushWall(cx, 0.03, cz, w - WALL_T * 2, 0.06, d - WALL_T * 2, 0x6b5a48, false);
    pushWall(cx, h + 0.15, cz, w + 0.4, 0.3, d + 0.4, 0x555a60, false);
  };

  const buildFavela = (bx0, bx1, bz0, bz1) => {
    for (let x = bx0 + 2; x < bx1 - 4; x += 7) {
      for (let z = bz0 + 2; z < bz1 - 4; z += 7) {
        if (rand() < 0.22) continue;
        const w = 4 + rand() * 1.5;
        const d = 4 + rand() * 1.5;
        const h = 3 + rand() * 1.5;
        const cx = x + (rand() - 0.5) * 0.8;
        const cz = z + (rand() - 0.5) * 0.8;
        buildShack(cx, cz, w, d, h, pick(SHACK_COLORS));
      }
    }
  };

  const buildGasStation = () => {
    const cx = -150;
    const cz = 24;

    block(cx, 5.5, cz, 18, 0.5, 12, 0xdde3e8);
    for (const [px, pz] of [[-8, -5], [8, -5], [-8, 5], [8, 5]]) {
      block(cx + px, 2.75, cz + pz, 0.5, 5.5, 0.5, 0x6b6f75, true);
    }

    block(cx - 3.5, 0.7, cz, 1.2, 1.4, 0.8, 0xd23b3b, true);
    block(cx + 3.5, 0.7, cz, 1.2, 1.4, 0.8, 0x2f6fd0, true);

    block(cx + 9, 3, cz - 6, 0.3, 6, 0.3, 0x333333, true);
    block(cx + 9, 6.2, cz - 6, 3, 1.4, 0.3, 0xd23b3b);

    house({ x: -138, z: 42, w: 8, d: 6, h: 3.4, color: 0xe8e0d0, door: 'z-' });
  };

  for (let i = 0; i < ROADS.length - 1; i++) {
    for (let j = 0; j < ROADS.length - 1; j++) {
      const bx0 = ROADS[i] + ROAD_HALF;
      const bx1 = ROADS[i + 1] - ROAD_HALF;
      const bz0 = ROADS[j] + ROAD_HALF;
      const bz1 = ROADS[j + 1] - ROAD_HALF;

      if (i >= 4 && j >= 4) {
        buildFavela(bx0, bx1, bz0, bz1);
        continue;
      }

      if (i === 0 && j === 3) {
        buildGasStation();
        continue;
      }

      const lot = (bx1 - bx0) / 2;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          if (rand() < 0.15) continue;

          const lx = bx0 + a * lot;
          const lz = bz0 + b * lot;
          const w = 10 + rand() * 6;
          const d = 10 + rand() * 6;
          const h = 8 + rand() * 16;
          const cx = lx + lot / 2 + (rand() - 0.5) * (lot - w);
          const cz = lz + lot / 2 + (rand() - 0.5) * (lot - d);

          if (overlapsOccupied(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz + d / 2 + 1)) continue;

          addBuilding(cx, cz, w, d, h, pick(BUILDING_COLORS));
        }
      }
    }
  }

  // ---------- Árvores espalhadas ----------
  const onRoad = (x, z) => ROADS.some(r => Math.abs(x - r) < SHOULDER || Math.abs(z - r) < SHOULDER);
  let treeCount = 0;
  for (let t = 0; t < 600 && treeCount < 110; t++) {
    const x = (rand() * 2 - 1) * 190;
    const z = (rand() * 2 - 1) * 190;
    if (onRoad(x, z) || overlapsOccupied(x - 1, x + 1, z - 1, z + 1)) continue;

    treeCount++;
    occupy(x - 1, x + 1, z - 1, z + 1);
    trunks.push({ x, y: 1, z, sx: 0.4, sy: 2, sz: 0.4, color: 0x5d4632 });
    canopies.push({ x, y: 3.6, z, sx: 1.3, sy: 3.2, sz: 1.3, color: 0x2f6b3a });
    colliders.push({ minX: x - 0.2, maxX: x + 0.2, minY: 0, maxY: 2, bottom: 0, top: 2, minZ: z - 0.2, maxZ: z + 0.2 });
  }

  // ---------- Peças em lote ----------
  const blockMesh = instanced(blockItems);
  const wallMesh = instanced(wallItems);
  const windowMesh = instanced(windowItems);
  // Esconde peças de um intervalo (escala zero), sem recriar o lote
  const hideRange = (mesh, items, from, to) => {
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3(0.0001, 0.0001, 0.0001);
    for (let i = from; i < to; i++) {
      const it = items[i];
      p.set(it.x, it.y, it.z);
      m.compose(p, q, sc);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Tira uma peça: esconde a instância e tira a colisão. Devolve a peça para virar escombro.
  const takeItem = (items, mesh, i) => {
    const it = items[i];
    if (it.hidden) return null;
    it.hidden = true;
    hideRange(mesh, items, i, i + 1);
    if (it.collider) {
      const idx = colliders.indexOf(it.collider);
      if (idx >= 0) colliders.splice(idx, 1);
    }
    return { x: it.x, y: it.y, z: it.z, sx: it.sx, sy: it.sy, sz: it.sz, color: it.color };
  };

  // Explosão: cada prédio aguenta dano. Perto do impacto caem paredes do térreo;
  // com dano total suficiente, o prédio desaba inteiro. Devolve as peças que viraram escombro.
  const explode = (x, z, radius, damage) => {
    const debris = [];

    // Objetos soltos: poste, carro, caixa, parede de casa feita à mão, etc.
    for (const m of movables) {
      if (m.hidden) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d > radius + Math.max(m.sx, m.sz) / 2) continue;

      m.hp -= damage * (1 - Math.min(1, d / radius) * 0.6);
      if (m.hp > 0) continue;

      m.hidden = true;
      hideRange(blockMesh, blockItems, m.idx, m.idx + 1);
      if (m.collider) {
        const idx = colliders.indexOf(m.collider);
        if (idx >= 0) colliders.splice(idx, 1);
      }
      debris.push({ x: m.x, y: m.y, z: m.z, sx: m.sx, sy: m.sy, sz: m.sz, color: m.color });
    }

    for (const b of buildings) {
      if (b.destroyed) continue;
      const nx = Math.max(b.x0, Math.min(x, b.x1));
      const nz = Math.max(b.z0, Math.min(z, b.z1));
      if (Math.hypot(x - nx, z - nz) >= radius) continue;

      b.hp -= damage;
      if (b.hp <= 0) {
        b.destroyed = true;
        for (let i = b.wFrom; i < b.wTo; i++) {
          const p = takeItem(wallItems, wallMesh, i);
          if (p) debris.push(p);
        }
        hideRange(windowMesh, windowItems, b.winFrom, b.winTo);
        for (const c of b.colliders) {
          const idx = colliders.indexOf(c);
          if (idx >= 0) colliders.splice(idx, 1);
        }
      } else {
        for (let i = b.wFrom; i < b.wTo; i++) {
          const it = wallItems[i];
          if (it.hidden || it.y > CEIL + 0.5 || it.sy < 0.5) continue;
          if (Math.hypot(it.x - x, it.z - z) < radius) {
            const p = takeItem(wallItems, wallMesh, i);
            if (p) debris.push(p);
          }
        }
      }
    }
    return debris;
  };

  instanced(trunks);
  instanced(canopies, CONE);

  // ---------- Pontos de nascimento dos inimigos ----------
  spawns.push(
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [-180, 0], [180, 0], [0, 180], [0, -180],
    [-12, -34], [12, -34], [-60, 120], [60, -120]
  );

  // ---------- Mapa de desenvolvimento / treino graybox ----------
  const devSpawns = [[-1000, -1000], [-1004, -1000], [-996, -1000]];
  let devGroup = null;
  const devColliders = [];
  const devTargets = [];
  const devOrigin = { x: -1000, z: -1000 };
  const enterDeveloperMap = () => {
    exitDeveloperMap();
    devGroup = new THREE.Group();
    scene.add(devGroup);
    const gray = new THREE.MeshLambertMaterial({ color: 0x777b7d });
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x606568 });
    const trim = new THREE.MeshLambertMaterial({ color: 0x969b9d });
    const targetMat = new THREE.MeshLambertMaterial({ color: 0xb0b4b5 });
    const add = (x, y, z, sx, sy, sz, material, collision = false) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
      mesh.position.set(devOrigin.x + x, y, devOrigin.z + z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      devGroup.add(mesh);
      if (collision) {
        const c = { minX: mesh.position.x-sx/2, maxX: mesh.position.x+sx/2,
          minY: y-sy/2, maxY: y+sy/2, bottom: y-sy/2, top: y+sy/2,
          minZ: mesh.position.z-sz/2, maxZ: mesh.position.z+sz/2, noBulletHole: true };
        colliders.push(c); devColliders.push(c);
      }
      return mesh;
    };
    add(0, -0.12, 0, 46, 0.24, 42, floorMat, false);
    // Four solid perimeter walls plus a ceiling make this an enclosed test room.
    add(0, 3.0, -21, 46, 6, 0.6, gray, true);
    add(0, 3.0, 21, 46, 6, 0.6, gray, true);
    add(-23, 3.0, 0, 0.6, 6, 42, gray, true);
    add(23, 3.0, 0, 0.6, 6, 42, gray, true);
    add(0, 6.15, 0, 46, 0.3, 42, gray, false);
    // Gray developer grid and numbered lane blocks.
    for (let x = -20; x <= 20; x += 4) add(x, 0.012, 0, 0.035, 0.018, 40, trim, false);
    for (let z = -18; z <= 18; z += 4) add(0, 0.013, z, 44, 0.018, 0.035, trim, false);
    for (const [x,z,h] of [[-14,-8,1.2],[-7,-8,2.2],[0,-8,3.2],[7,-8,2.2],[14,-8,1.2],[-14,9,1.2],[14,9,1.2]]) {
      add(x, h/2, z, 2, h, 2, gray, true);
    }
    for (let i = 0; i < 7; i++) {
      const x = -15 + i * 5;
      const target = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.2, 0.14), targetMat.clone());
      target.position.set(devOrigin.x + x, 1.1, devOrigin.z - 16);
      target.castShadow = true; target.receiveShadow = true;
      target.userData.devTarget = true;
      devGroup.add(target);
      targets.push(target); devTargets.push(target);
    }
    for (let i = 0; i < 4; i++) {
      const target = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), targetMat.clone());
      target.position.set(devOrigin.x - 12 + i*8, 1.2, devOrigin.z + 14);
      target.castShadow = true; target.receiveShadow = true;
      target.userData.devTarget = true;
      devGroup.add(target);
      targets.push(target); devTargets.push(target);
    }
    return { x: devOrigin.x, y: 1.7, z: devOrigin.z + 5 };
  };
  const exitDeveloperMap = () => {
    for (const c of devColliders) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); }
    devColliders.length = 0;
    for (const t of devTargets) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); }
    devTargets.length = 0;
    if (devGroup) {
      scene.remove(devGroup);
      devGroup.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); if (Array.isArray(o.material)) o.material.forEach(m=>m.dispose()); else o.material?.dispose?.(); } });
    }
    devGroup = null;
  };

  const baseMapObjects = scene.children.filter(object =>
    !sceneChildrenBeforeWorld.has(object) && !object.isLight
  );
  const setBaseMapVisible = visible => {
    for (const object of baseMapObjects) object.visible = !!visible;
  };

  // Isolated geometry snapshots for the Workshop's map viewport.
  // Cloned objects share static geometry/materials with the game world; the preview
  // renderer never disposes those shared resources.
  const createMapPreviewGroup = (mode = 'sobrevivencia', mapId = 'cidade') => {
    const preview = new THREE.Group();
    preview.name = `WorkshopMapPreview_${mode}_${mapId}`;
    if (mode === 'cs') {
      const map = getCSMap(mapId);
      const [groundW, groundD] = map.ground || [140, 180];
      const ground = new THREE.Mesh(new THREE.BoxGeometry(groundW, .25, groundD), new THREE.MeshLambertMaterial({ color: 0x68645a }));
      ground.position.y = -.14; preview.add(ground);
      for (const block of map.blocks || []) {
        const [x,z,w,h,d,material='concreto'] = block;
        const color = CS_MATERIALS[material] || 0x8a8a83;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({ color }));
        mesh.position.set(x,h/2,z); preview.add(mesh);
      }
      return preview;
    }
    if ((mode === 'treino' && mapId === 'dev') || mapId === 'dev') {
      const box = (x, y, z, sx, sy, sz, color) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshLambertMaterial({ color }));
        mesh.position.set(x, y, z);
        mesh.castShadow = false; mesh.receiveShadow = false; preview.add(mesh);
      };
      const gray = 0x777b7d, floor = 0x606568, trim = 0x969b9d;
      box(0, -0.12, 0, 46, 0.24, 42, floor);
      box(0, 3, -21, 46, 6, 0.6, gray); box(0, 3, 21, 46, 6, 0.6, gray);
      box(-23, 3, 0, 0.6, 6, 42, gray); box(23, 3, 0, 0.6, 6, 42, gray);
      box(0, 6.15, 0, 46, 0.3, 42, gray);
      for (let x=-20;x<=20;x+=4) box(x,0.012,0,.035,.018,40,trim);
      for (let z=-18;z<=18;z+=4) box(0,.013,z,44,.018,.035,trim);
      for (const [x,z,h] of [[-14,-8,1.2],[-7,-8,2.2],[0,-8,3.2],[7,-8,2.2],[14,-8,1.2],[-14,9,1.2],[14,9,1.2]]) box(x,h/2,z,2,h,2,gray);
      preview.userData.logicMarkers=[{type:'player-spawn',name:'Spawn do jogador',x:0,z:5,y:0}];
      return preview;
    }
    // The city geometry is the actual generated world used by Survival/City.
    // For CS/Squad/Zombies, retain the same full-size top-down context and label
    // the selected mode in userData; each mode's runtime map is instantiated by
    // its own mode controller during a match.
    for (const object of baseMapObjects) {
      if (object === sky) continue;
      const clone = object.clone(true);
      clone.traverse(child => { if (child.isMesh) { child.castShadow = false; child.receiveShadow = false; } });
      preview.add(clone);
    }
    preview.userData.mode = mode; preview.userData.mapId = mapId;
    if(mode==='sobrevivencia'&&mapId==='cidade'){
      preview.userData.logicMarkers=[{type:'player-spawn',name:'Spawn do jogador',x:0,z:0,y:0},...spawns.map(([x,z],index)=>({type:'npc-spawn',name:`Spawn de inimigos ${index+1}`,x,z,y:0}))];
    }else if(mode==='treino'&&mapId==='dev'){
      preview.userData.logicMarkers=[{type:'player-spawn',name:'Spawn do jogador',x:0,z:5,y:0}];
    }
    return preview;
  };

  return {
    colliders, targets, windows, spawns, sky, explode, devSpawns,
    enterDeveloperMap, exitDeveloperMap, setBaseMapVisible, createMapPreviewGroup
  };
}
