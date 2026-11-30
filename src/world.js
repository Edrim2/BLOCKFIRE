

const ROADS = [-180, -120, -60, 0, 60, 120, 180];
const ROAD_HALF = 7;
const SHOULDER = 9;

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
  const colliders = [];
  const targets = [];
  const windows = [];
  const spawns = [];
  const occupied = []; // retângulos já ocupados por construções
  const rand = mulberry32(2026);

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CONE = new THREE.ConeGeometry(1, 1, 6);
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const materials = new Map();

  // Vidro transparente das janelas quebráveis (casas feitas à mão)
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

  // Bloco individual, para o que é feito à mão
  const block = (x, y, z, sx, sy, sz, color, collide = false) => {
    const mesh = new THREE.Mesh(BOX, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    scene.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      });
    }
    return mesh;
  };

  const cone = (x, y, z, radius, height, color) => {
    const mesh = new THREE.Mesh(CONE, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    scene.add(mesh);
  };

  // Muitas peças iguais em um único draw call. Cada item tem cor própria.
  const instanced = (items, geometry = BOX) => {
    if (!items.length) return;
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
    scene.add(mesh);
  };

  const occupy = (x0, x1, z0, z1) => occupied.push({ x0, x1, z0, z1 });

  const overlapsOccupied = (x0, x1, z0, z1) =>
    occupied.some(r => x0 < r.x1 && x1 > r.x0 && z0 < r.z1 && z1 > r.z0);

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  // ---------- Céu ----------
  // Esfera invertida com gradiente. Raio 190 cobre o mapa inteiro.
  const skyGeo = new THREE.SphereGeometry(190, 16, 10);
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
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  sky.renderOrder = -1;
  scene.add(sky);

  // ---------- Chão e ruas ----------
  block(0, -0.1, 0, 400, 0.2, 400, 0x59636b);

  for (const r of ROADS) {
    block(r, 0.02, 0, ROAD_HALF * 2, 0.04, 400, 0x30343a); // norte-sul
    block(0, 0.03, r, 400, 0.04, ROAD_HALF * 2, 0x30343a); // leste-oeste
  }

  // Faixas tracejadas e nuvens em lote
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

  // ---------- Casa com interior (feita à mão, usada também na cidade) ----------
  // door: 'z-', 'z+', 'x-' ou 'x+'. Medidas de w, d e h são multiplicadas por SCALE.
  const SCALE = 1.5;

  const house = (opts) => {
    const { x, z, color, door, furniture = true } = opts;
    const w = opts.w * SCALE;
    const d = opts.d * SCALE;
    const h = opts.h * SCALE;

    const t = 0.3;
    const gap = 2.4;
    const hw = w / 2;
    const hd = d / 2;
    const winW = 1.6;
    const sillY = 1.4;
    const lintelY = 3.0;

    occupy(x - hw - 1.5, x + hw + 1.5, z - hd - 1.5, z + hd + 1.5);

    const winCut = (c) => ({ s: c - winW / 2, e: c + winW / 2, window: true });
    const doorCut = (c) => ({ s: c - gap / 2, e: c + gap / 2, window: false });

    // Cada parede tem uma janela em +30% do vão; se tiver porta, ela vai no centro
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
        collider = { minX: c - len / 2, maxX: c + len / 2, minZ: fixed - 0.04, maxZ: fixed + 0.04 };
      } else {
        mesh.position.set(fixed, gy, c);
        mesh.scale.set(0.08, gh, len);
        collider = { minX: fixed - 0.04, maxX: fixed + 0.04, minZ: c - len / 2, maxZ: c + len / 2 };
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

  // ---------- Conteúdo feito à mão (centro do mapa) ----------
  house({ x: 14, z: -14, w: 8, d: 7, h: 3.4, color: 0x9c755b, door: 'x-' });
  house({ x: 28, z: -14, w: 7, d: 6, h: 3.4, color: 0x647d91, door: 'z+' });
  house({ x: -14, z: -14, w: 9, d: 8, h: 3.6, color: 0xb1a17c, door: 'x+' });
  house({ x: -30, z: -18, w: 7, d: 7, h: 4.2, color: 0x8b695b, door: 'z+' });
  house({ x: 14, z: 14, w: 8, d: 8, h: 3.4, color: 0x777b87, door: 'x-' });
  house({ x: -14, z: 14, w: 10, d: 6, h: 3.2, color: 0x9a8b75, door: 'x+' });

  // Galpão com estantes de carga
  house({ x: -30, z: 30, w: 12, d: 9, h: 4.5, color: 0x637b70, door: 'z-', furniture: false });
  block(-33, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-27, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-33, 1.0, 32.5, 3.0, 2.0, 0.6, 0x4d5a66, true);
  block(-33, 2.6, 27.5, 0.9, 0.9, 0.9, 0xa8844f);
  block(-26, 0.6, 33, 1.2, 1.2, 1.2, 0x8b6b3e, true);
  block(-26, 1.8, 33, 1.2, 1.2, 1.2, 0x8b6b3e);

  // Carros, postes e caixas nas ruas do centro
  const car = (x, z, color) => {
    block(x, 0.6, z, 1.9, 1.0, 4.2, color, true);
    block(x, 1.45, z - 0.2, 1.7, 0.7, 2.2, 0x20262e);
  };
  car(-4.2, 40, 0xb03a2e);
  car(4.4, -44, 0x3a6fb0);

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

  // Estande de tiro
  block(33, 0.6, 9, 20, 1.2, 0.4, 0x6b6f75, true);
  for (const z of [16, 22, 28, 34]) {
    for (const x of [24, 30, 36]) {
      targets.push(block(x, 1, z, 1.2, 2, 1.2, 0xe34d4d));
    }
  }
  for (let i = 0; i < 6; i++) {
    targets.push(block(-5 + (i % 3) * 5, 1, -25 - Math.floor(i / 3) * 7, 1.2, 2, 1.2, 0xe34d4d));
  }

  // ---------- Cidade em grade ----------
  const BUILDING_COLORS = [
    0x9c755b, 0x647d91, 0xb1a17c, 0x777b87, 0x8b695b,
    0x637b70, 0x9a8b75, 0x778b9b, 0x6e6e6e, 0xa67c52
  ];
  const SHACK_COLORS = [0x9aa3a8, 0x7a5a3a, 0x4f7aa8, 0x5d8a5a, 0xc9a94a, 0x8c6f5a];

  const buildingBodies = [];
  const buildingRoofs = [];
  const buildingWindows = [];
  const shackBodies = [];
  const shackRoofs = [];
  const trunks = [];
  const canopies = [];

  const addBuilding = (cx, cz, w, d, h, color) => {
    buildingBodies.push({ x: cx, y: h / 2, z: cz, sx: w, sy: h, sz: d, color });
    buildingRoofs.push({ x: cx, y: h + 0.2, z: cz, sx: w + 0.6, sy: 0.4, sz: d + 0.6, color: 0x4a4a4a });
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
    occupy(cx - w / 2 - 1, cx + w / 2 + 1, cz - d / 2 - 1, cz + d / 2 + 1);

    // Janelas nas fachadas da frente e de trás
    const rows = Math.floor((h - 2) / 3.5);
    const cols = Math.floor(w / 3);
    for (const sign of [-1, 1]) {
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          buildingWindows.push({
            x: cx - w / 2 + (k + 0.5) * (w / cols),
            y: 2.5 + r * 3.5,
            z: cz + sign * (d / 2 + 0.06),
            sx: 1.2,
            sy: 1.4,
            sz: 0.1,
            color: 0xbfe6f2
          });
        }
      }
    }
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

        shackBodies.push({ x: cx, y: h / 2, z: cz, sx: w, sy: h, sz: d, color: pick(SHACK_COLORS) });
        shackRoofs.push({ x: cx, y: h + 0.15, z: cz, sx: w + 0.4, sy: 0.3, sz: d + 0.4, color: 0x555a60 });
        colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
      }
    }
  };

  const buildGasStation = () => {
    const cx = -150;
    const cz = 24;

    // Cobertura sobre as bombas
    block(cx, 5.5, cz, 18, 0.5, 12, 0xdde3e8);
    for (const [px, pz] of [[-8, -5], [8, -5], [-8, 5], [8, 5]]) {
      block(cx + px, 2.75, cz + pz, 0.5, 5.5, 0.5, 0x6b6f75, true);
    }

    // Bombas
    block(cx - 3.5, 0.7, cz, 1.2, 1.4, 0.8, 0xd23b3b, true);
    block(cx + 3.5, 0.7, cz, 1.2, 1.4, 0.8, 0x2f6fd0, true);

    // Placa do posto
    block(cx + 9, 3, cz - 6, 0.3, 6, 0.3, 0x333333, true);
    block(cx + 9, 6.2, cz - 6, 3, 1.4, 0.3, 0xd23b3b);

    // Loja com interior
    house({ x: -138, z: 42, w: 8, d: 6, h: 3.4, color: 0xe8e0d0, door: 'z-' });
  };

  for (let i = 0; i < ROADS.length - 1; i++) {
    for (let j = 0; j < ROADS.length - 1; j++) {
      const bx0 = ROADS[i] + ROAD_HALF;
      const bx1 = ROADS[i + 1] - ROAD_HALF;
      const bz0 = ROADS[j] + ROAD_HALF;
      const bz1 = ROADS[j + 1] - ROAD_HALF;

      // Favela nos quatro quarteirões do canto sudeste
      if (i >= 4 && j >= 4) {
        buildFavela(bx0, bx1, bz0, bz1);
        continue;
      }

      // Posto de gasolina no quarteirão oeste
      if (i === 0 && j === 3) {
        buildGasStation();
        continue;
      }

      // Quatro lotes por quarteirão, com prédio ou terreno vazio
      const lot = (bx1 - bx0) / 2;
      let interiorHouses = 0;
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

          // Algumas casas baixas têm interior completo
          if (interiorHouses < 1 && h < 14 && rand() < 0.3) {
            interiorHouses++;
            house({ x: cx, z: cz, w: 8, d: 8, h: 3.4, color: pick(BUILDING_COLORS), door: pick(['x-', 'x+', 'z-', 'z+']) });
            continue;
          }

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
    colliders.push({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2 });
  }

  // Arbustos e árvores das praças do centro
  for (const [x, z] of [[20, -22], [36, -20], [-22, -22], [-40, -30], [22, 22], [36, 18], [-24, 10], [-42, -4]]) {
    block(x, 0.5, z, 1.4, 1.0, 1.4, 0x3d7a3d, true);
  }

  // Lotes em lote: prédios, janelas, barracos, árvores
  instanced(buildingBodies);
  instanced(buildingRoofs);
  instanced(buildingWindows);
  instanced(shackBodies);
  instanced(shackRoofs);
  instanced(trunks);
  instanced(canopies, CONE);

  // ---------- Pontos de nascimento dos inimigos ----------
  spawns.push(
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [-180, 0], [180, 0], [0, 180], [0, -180],
    [-12, -34], [12, -34], [-60, 120], [60, -120]
  );

  return { colliders, targets, windows, spawns };
}
