
// BLOCKFIRE WORLD v6
// Cidade 400 x 400: casas, prédios, interiores, bancos, postos,
// lojas, calçadas, praças, vegetação e mobiliário urbano.
// Mantém a API: colliders, targets, windows, spawns, sky e explode.
// Não altera os pontos originais de spawn nem os pontos de loot.

const ROADS = [-180, -120, -60, 0, 60, 120, 180];
const ROAD_HALF = 7;
const SIDEWALK = 3;
const WALL_T = 0.3;
const DOOR_GAP = 2.6;
const DOOR_H = 2.6;
const CEIL = 3.6;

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
  const movables = [];
  const occupied = [];
  const rand = mulberry32(2026);

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CONE = new THREE.ConeGeometry(1, 1, 7);
  const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 10);
  const materials = new Map();

  const mat = (color, roughness = 0.9) => {
    const key = `${color}_${roughness}`;
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0
      }));
    }
    return materials.get(key);
  };

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9ed7e8,
    roughness: 0.22,
    metalness: 0,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });

  const block = (x, y, z, sx, sy, sz, color, collide = false) => {
    const mesh = new THREE.Mesh(BOX, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    let collider = null;

    if (collide) {
      collider = {
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      };
      colliders.push(collider);
    }

    const big = Math.max(sx, sy, sz) >= 14;
    const thin = sy < 0.1;

    if (!big && !thin) {
      movables.push({
        mesh, x, y, z, sx, sy, sz, color,
        collider, hp: 50, hidden: false
      });
    }

    return mesh;
  };

  const cylinder = (x, y, z, radius, height, color, collide = false) => {
    const mesh = new THREE.Mesh(CYLINDER, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - radius,
        maxX: x + radius,
        minZ: z - radius,
        maxZ: z + radius
      });
    }

    return mesh;
  };

  const instanced = (items, geometry = BOX) => {
    if (!items.length) return null;

    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0
    });

    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      items.length
    );

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const color = new THREE.Color();

    items.forEach((item, i) => {
      position.set(item.x, item.y, item.z);
      scale.set(item.sx, item.sy, item.sz);
      matrix.compose(position, quaternion, scale);

      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(item.color));
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    return mesh;
  };

  const pick = array => array[Math.floor(rand() * array.length)];

  const occupy = (x0, x1, z0, z1) => {
    occupied.push({ x0, x1, z0, z1 });
  };

  const overlapsOccupied = (x0, x1, z0, z1) =>
    occupied.some(r =>
      x0 < r.x1 && x1 > r.x0 &&
      z0 < r.z1 && z1 > r.z0
    );

  const wallItems = [];
  const windowItems = [];

  const pushWall = (x, y, z, sx, sy, sz, color, collide) => {
    const item = {
      x, y, z, sx, sy, sz, color,
      collider: null,
      hidden: false
    };

    wallItems.push(item);

    if (collide) {
      item.collider = {
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      };

      colliders.push(item.collider);
    }
  };

  const wallRun = (a, b, fixed, horizontal, hasOpening, height, color) => {
    const pieces = hasOpening
      ? [
          [a, (a + b) / 2 - DOOR_GAP / 2],
          [(a + b) / 2 + DOOR_GAP / 2, b]
        ]
      : [[a, b]];

    for (const [start, end] of pieces) {
      if (end - start < 0.01) continue;

      const center = (start + end) / 2;
      const length = end - start;

      if (horizontal) {
        pushWall(
          center, height / 2, fixed,
          length, height, WALL_T, color, true
        );
      } else {
        pushWall(
          fixed, height / 2, center,
          WALL_T, height, length, color, true
        );
      }
    }

    if (hasOpening) {
      const lintelHeight = height - DOOR_H;

      if (lintelHeight > 0.05) {
        const center = (a + b) / 2;

        if (horizontal) {
          pushWall(
            center, DOOR_H + lintelHeight / 2, fixed,
            DOOR_GAP, lintelHeight, WALL_T, color, false
          );
        } else {
          pushWall(
            fixed, DOOR_H + lintelHeight / 2, center,
            WALL_T, lintelHeight, DOOR_GAP, color, false
          );
        }
      }
    }
  };

  const buildRoom = (x0, x1, z0, z1, height, color, opening) => {
    wallRun(x0, x1, z0, true, opening === 'z-', height, color);
    wallRun(x0, x1, z1, true, opening === 'z+', height, color);
    wallRun(z0, z1, x0, false, opening === 'x-', height, color);
    wallRun(z0, z1, x1, false, opening === 'x+', height, color);
  };

  const partition = (a, b, fixed, height, color) => {
    const middle = (a + b) / 2;

    for (const [start, end] of [
      [a, middle - DOOR_GAP / 2],
      [middle + DOOR_GAP / 2, b]
    ]) {
      if (end <= start) continue;

      pushWall(
        (start + end) / 2, height / 2, fixed,
        end - start, height, WALL_T, color, true
      );
    }
  };

  const addWin = (x, y, z, alongX) => {
    windowItems.push({
      x, y, z,
      sx: alongX ? 1.5 : 0.09,
      sy: 1.25,
      sz: alongX ? 0.09 : 1.5,
      color: 0xb8e4f0
    });
  };

  const addWindowObject = (x, y, z, sx, sy, sz) => {
    const mesh = new THREE.Mesh(
      BOX,
      glassMat
    );

    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);

    const collider = {
      minX: x - sx / 2,
      maxX: x + sx / 2,
      minZ: z - sz / 2,
      maxZ: z + sz / 2,
      glass: true
    };

    colliders.push(collider);

    windows.push({
      mesh,
      break() {
        if (!mesh.visible) return;

        mesh.visible = false;
        const index = colliders.indexOf(collider);

        if (index >= 0) colliders.splice(index, 1);
      }
    });
  };

  // ------------------------------------------------------------
  // CÉU E ILUMINAÇÃO AMBIENTE
  // ------------------------------------------------------------

  const skyGeo = new THREE.SphereGeometry(190, 24, 14);
  const skyColors = [];
  const skyPosition = skyGeo.attributes.position;

  const skyTop = new THREE.Color(0x427dbb);
  const skyHorizon = new THREE.Color(0xc9e2ef);

  for (let i = 0; i < skyPosition.count; i++) {
    const t = Math.max(
      0,
      Math.min(1, skyPosition.getY(i) / 190)
    );

    const color = skyHorizon.clone().lerp(
      skyTop,
      Math.pow(t, 0.65)
    );

    skyColors.push(color.r, color.g, color.b);
  }

  skyGeo.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(skyColors, 3)
  );

  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false
    })
  );

  sky.renderOrder = -1;
  scene.add(sky);

  // ------------------------------------------------------------
  // CHÃO, RUAS E CALÇADAS
  // ------------------------------------------------------------

  block(0, -0.15, 0, 400, 0.3, 400, 0x66705f);

  for (const road of ROADS) {
    block(
      road, 0.015, 0,
      ROAD_HALF * 2, 0.04, 400,
      0x30343a
    );

    block(
      0, 0.015, road,
      400, 0.04, ROAD_HALF * 2,
      0x30343a
    );

    // Calçadas dos dois lados das ruas
    for (const side of [-1, 1]) {
      block(
        road + side * (ROAD_HALF + SIDEWALK / 2),
        0.08, 0,
        SIDEWALK, 0.16, 400,
        0xa4a49a
      );

      block(
        0, 0.08,
        road + side * (ROAD_HALF + SIDEWALK / 2),
        400, 0.16, SIDEWALK,
        0xa4a49a
      );
    }
  }

  const roadDetails = [];

  for (const road of ROADS) {
    for (let v = -190; v <= 190; v += 8) {
      if (ROADS.some(q => Math.abs(v - q) < 10)) continue;

      roadDetails.push({
        x: road, y: 0.05, z: v,
        sx: 0.22, sy: 0.025, sz: 3.2,
        color: 0xe9e7d8
      });

      roadDetails.push({
        x: v, y: 0.05, z: road,
        sx: 3.2, sy: 0.025, sz: 0.22,
        color: 0xe9e7d8
      });
    }
  }

  instanced(roadDetails);

  // Faixas de pedestres
  const crosswalks = [];

  for (const road of ROADS) {
    for (let k = -1; k <= 1; k++) {
      for (let n = -3; n <= 3; n++) {
        crosswalks.push({
          x: road + k * 1.5,
          y: 0.065,
          z: n * 1.1,
          sx: 0.9,
          sy: 0.025,
          sz: 0.55,
          color: 0xe8e8df
        });

        crosswalks.push({
          x: n * 1.1,
          y: 0.065,
          z: road + k * 1.5,
          sx: 0.55,
          sy: 0.025,
          sz: 0.9,
          color: 0xe8e8df
        });
      }
    }
  }

  instanced(crosswalks);

  // ------------------------------------------------------------
  // FERRAMENTAS DE DECORAÇÃO
  // ------------------------------------------------------------

  const addBench = (x, z, rotation = 0) => {
    const seat = block(x, 0.55, z, 2.2, 0.16, 0.65, 0x765035);
    const back = block(x, 1.0, z - 0.25, 2.2, 0.8, 0.13, 0x8c603c);

    seat.rotation.y = rotation;
    back.rotation.y = rotation;

    for (const offset of [-0.8, 0.8]) {
      const leg = block(
        x + offset, 0.28, z,
        0.12, 0.55, 0.12,
        0x34383c
      );

      leg.rotation.y = rotation;
    }
  };

  const addLamp = (x, z, height = 6) => {
    cylinder(x, height / 2, z, 0.11, height, 0x353b40, true);

    block(
      x + 0.65, height - 0.2, z,
      1.4, 0.12, 0.35,
      0x343a40
    );

    block(
      x + 1.2, height - 0.3, z,
      0.45, 0.16, 0.45,
      0xffe6a8
    );
  };

  const addTree = (x, z, size = 1) => {
    cylinder(
      x, size, z,
      0.24 * size, 2 * size,
      0x684a32,
      true
    );

    const crown = new THREE.Mesh(
      CONE,
      mat(0x347342)
    );

    crown.position.set(x, 3.1 * size, z);
    crown.scale.set(1.5 * size, 3 * size, 1.5 * size);
    crown.castShadow = true;
    crown.receiveShadow = true;
    scene.add(crown);

    const crown2 = new THREE.Mesh(
      CONE,
      mat(0x47864a)
    );

    crown2.position.set(x, 4.1 * size, z);
    crown2.scale.set(1.1 * size, 2.1 * size, 1.1 * size);
    crown2.castShadow = true;
    scene.add(crown2);
  };

  const addRoadSign = (x, z, color = 0x286d9d) => {
    cylinder(x, 1.5, z, 0.07, 3, 0x55595d, true);
    block(x, 2.7, z, 1.0, 0.65, 0.12, color);
  };

  const addCar = (x, z, color) => {
    block(x, 0.58, z, 2.0, 0.85, 4.2, color, true);
    block(x, 1.22, z - 0.15, 1.72, 0.75, 2.25, 0x34434d);
    block(x, 1.18, z - 0.15, 1.5, 0.62, 2.0, 0x9ab6c3);

    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        cylinder(
          x + side * 0.92,
          0.38,
          z + end * 1.35,
          0.35,
          0.18,
          0x222222
        );
      }
    }

    block(x - 0.7, 0.72, z - 2.1, 0.3, 0.2, 0.08, 0xffe7a8);
    block(x + 0.7, 0.72, z - 2.1, 0.3, 0.2, 0.08, 0xffe7a8);
  };

  // ------------------------------------------------------------
  // CASAS COM INTERIORES
  // ------------------------------------------------------------

  const house = (opts) => {
    const {
      x, z, color, opening,
      furniture = true,
      w: originalW = 8,
      d: originalD = 7,
      h: height = 3.5
    } = opts;

    const w = originalW * 1.35;
    const d = originalD * 1.35;
    const h = height;

    const hw = w / 2;
    const hd = d / 2;

    occupy(
      x - hw - 1.2, x + hw + 1.2,
      z - hd - 1.2, z + hd + 1.2
    );

    const wall = (a, b, fixed, horizontal, side) => {
      const center = (a + b) / 2;
      const hasOpening = side === opening;
      const cuts = [];

      if (hasOpening) {
        cuts.push([
          center - DOOR_GAP / 2,
          center + DOOR_GAP / 2
        ]);
      }

      const addSegment = (start, end) => {
        if (end <= start) return;

        const c = (start + end) / 2;
        const length = end - start;

        if (horizontal) {
          block(c, h / 2, fixed, length, h, WALL_T, color, true);
        } else {
          block(fixed, h / 2, c, WALL_T, h, length, color, true);
        }
      };

      if (!cuts.length) {
        addSegment(a, b);
      } else {
        addSegment(a, cuts[0][0]);
        addSegment(cuts[0][1], b);
        block(
          horizontal ? center : fixed,
          DOOR_H + (h - DOOR_H) / 2,
          horizontal ? fixed : center,
          horizontal ? DOOR_GAP : WALL_T,
          h - DOOR_H,
          horizontal ? WALL_T : DOOR_GAP,
          color
        );
      }
    };

    wall(x - hw, x + hw, z - hd, true, 'z-');
    wall(x - hw, x + hw, z + hd, true, 'z+');
    wall(z - hd, z + hd, x - hw, false, 'x-');
    wall(z - hd, z + hd, x + hw, false, 'x+');

    // Piso e telhado
    block(x, 0.025, z, w - WALL_T, 0.05, d - WALL_T, 0x927456);
    block(x, h + 0.12, z, w + 0.5, 0.24, d + 0.5, 0x55483d);

    // Divisória interna com passagem
    const partitionX = x + 0.6;

    block(
      partitionX, h / 2, z - hd / 2,
      WALL_T, h, d * 0.28,
      color, true
    );

    block(
      partitionX, h / 2, z + hd * 0.43,
      WALL_T, h, d * 0.14,
      color, true
    );

    // Janelas decorativas
    addWindowObject(x - hw + 0.08, 1.8, z, 0.1, 1.25, 1.8);
    addWindowObject(x + hw - 0.08, 1.8, z, 0.1, 1.25, 1.8);

    // Molduras
    block(x - hw, 0.18, z, 0.18, 0.3, d, 0xddd0b8);
    block(x + hw, 0.18, z, 0.18, 0.3, d, 0xddd0b8);

    if (furniture) {
      // Sala
      block(x - 1.8, 0.42, z - 1.5, 2.0, 0.65, 0.9, 0x3e6481);
      block(x - 1.8, 0.82, z - 1.9, 2.0, 0.5, 0.2, 0x34546c);
      block(x - 1.8, 0.28, z + 0.1, 1.3, 0.12, 0.8, 0x6c4932);

      // Mesa
      block(x - 1.8, 0.8, z + 0.7, 1.2, 0.12, 0.9, 0x79583b);
      for (const dx of [-0.45, 0.45]) {
        for (const dz of [-0.3, 0.3]) {
          block(
            x - 1.8 + dx, 0.4, z + 0.7 + dz,
            0.09, 0.8, 0.09, 0x49372b
          );
        }
      }

      // Quarto
      block(x + 2.0, 0.38, z - 1.5, 2.0, 0.55, 1.4, 0x6a7f9b);
      block(x + 2.0, 0.7, z - 1.5, 1.9, 0.12, 1.3, 0xe4ded0);
      block(x + 2.0, 0.82, z - 2.0, 1.8, 0.35, 0x6d8eaa);

      // Armário
      block(x + hw - 0.5, 1.1, z + hd - 0.8, 0.7, 2.0, 0.8, 0x79563c);

      // Cozinha
      block(x - 1.8, 0.75, z + hd - 0.5, 2.0, 0.9, 0.7, 0xaaa69a);
      block(x - 1.8, 1.23, z + hd - 0.5, 2.0, 0.1, 0xddddcf);
      block(x - 2.3, 0.5, z + hd - 0.5, 0.4, 0.4, 0x383e43);
      block(x - 1.1, 0.55, z + hd - 0.5, 0.35, 0.55, 0x4d5962);

      // Banheiro
      block(x + 2.0, 0.35, z + hd - 0.7, 0.65, 0.55, 0.8, 0xe5e5df);
      cylinder(x + 2.0, 0.72, z + hd - 0.7, 0.22, 0.08, 0xffffff);
    }

    // Fachada
    block(x, 0.16, z - hd - 0.12, w * 0.5, 0.25, 0.25, 0xddd0b8);
    block(x, h + 0.3, z, w + 0.8, 0.18, d + 0.8, 0x4c4139);
  };

  house({ x: 14, z: -14, w: 8, d: 7, h: 3.5, color: 0x9c755b, opening: 'x-' });
  house({ x: 28, z: -14, w: 7, d: 6, h: 3.5, color: 0x647d91, opening: 'z+' });
  house({ x: -14, z: -14, w: 9, d: 8, h: 3.6, color: 0xb1a17c, opening: 'x+' });
  house({ x: -30, z: -18, w: 7, d: 7, h: 3.8, color: 0x8b695b, opening: 'z+' });
  house({ x: 14, z: 14, w: 8, d: 8, h: 3.5, color: 0x777b87, opening: 'x-' });
  house({ x: -14, z: 14, w: 10, d: 6, h: 3.5, color: 0x9a8b75, opening: 'x+' });

  // ------------------------------------------------------------
  // PRÉDIOS DA CIDADE
  // ------------------------------------------------------------

  const BUILDING_COLORS = [
    0x9c755b, 0x647d91, 0xb1a17c, 0x777b87,
    0x8b695b, 0x637b70, 0x9a8b75, 0x778b9b,
    0x77716b, 0xa67c52, 0x8c9b9e, 0x806b8c
  ];

  const buildings = [];

  const addBuilding = (cx, cz, w, d, h, color, style = 'normal') => {
    occupy(
      cx - w / 2 - 1, cx + w / 2 + 1,
      cz - d / 2 - 1, cz + d / 2 + 1
    );

    const wallFrom = wallItems.length;
    const winFrom = windowItems.length;
    const cStart = colliders.length;

    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;

    const opening = pick(['x-', 'x+', 'z-', 'z+']);

    buildRoom(x0, x1, z0, z1, CEIL, color, opening);
    partition(x0 + WALL_T, x1 - WALL_T, cz, CEIL, color);

    // Piso e teto do térreo
    pushWall(
      cx, 0.04, cz,
      w - WALL_T * 2, 0.08, d - WALL_T * 2,
      style === 'commercial' ? 0xaaa69b : 0x927456,
      false
    );

    pushWall(
      cx, CEIL + 0.12, cz,
      w + 0.3, 0.24, d + 0.3,
      0x514b47, false
    );

    // Fachada dos andares superiores
    if (h > CEIL + 1.5) {
      pushWall(
        cx, (CEIL + h) / 2, cz,
        w, h - CEIL, d,
        color, false
      );
    }

    // Faixas horizontais e detalhes arquitetônicos
    for (let y = 4.2; y < h; y += 3.4) {
      pushWall(
        cx, y, cz,
        w + 0.35, 0.12, d + 0.35,
        style === 'commercial' ? 0x3f4d58 : 0xddd2bd,
        false
      );
    }

    // Telhado
    pushWall(
      cx, h + 0.22, cz,
      w + 0.6, 0.4, d + 0.6,
      style === 'commercial' ? 0x424a52 : 0x4a4947,
      false
    );

    // Mobília de interiores
    if (w >= 8 && d >= 8) {
      pushWall(
        cx - w * 0.22, 0.4, cz - d * 0.25,
        1.8, 0.75, 2.0,
        0x3d6b9e, false
      );

      pushWall(
        cx + w * 0.22, 0.4, cz + d * 0.25,
        1.8, 0.75, 1.0,
        0x79583b, false
      );

      pushWall(
        cx - w * 0.22, 1.0, cz + d * 0.25,
        1.4, 1.8, 0.5,
        0x76523b, false
      );

      pushWall(
        cx + w * 0.22, 0.8, cz - d * 0.25,
        1.4, 0.12, 1.4,
        0xaaa69a, false
      );
    }

    // Janelas térreas
    const faces = [
      { side: 'z-', horizontal: true, fixed: z0 - 0.18 },
      { side: 'z+', horizontal: true, fixed: z1 + 0.18 },
      { side: 'x-', horizontal: false, fixed: x0 - 0.18 },
      { side: 'x+', horizontal: false, fixed: x1 + 0.18 }
    ];

    for (const face of faces) {
      if (face.side === opening) continue;

      if (face.horizontal) {
        for (const off of [-w * 0.28, w * 0.28]) {
          addWin(cx + off, 1.8, face.fixed, true);
        }
      } else {
        for (const off of [-d * 0.28, d * 0.28]) {
          addWin(face.fixed, 1.8, cz + off, false);
        }
      }
    }

    // Janelas dos andares superiores
    for (let y = CEIL + 1.5; y < h - 1; y += 3.2) {
      const count = Math.max(2, Math.floor(w / 3));

      for (let k = 0; k < count; k++) {
        const x = x0 + (k + 0.5) * (w / count);
        addWin(x, y, z0 - 0.18, true);
        addWin(x, y, z1 + 0.18, true);
      }
    }

    // Vitrine de comércio
    if (style === 'commercial') {
      pushWall(cx, 0.7, z0 - 0.23, w * 0.48, 1.4, 0.08, 0x344f5c, false);
      pushWall(cx, 1.5, z0 - 0.24, w * 0.5, 0.12, 0.1, 0xd6d0bc, false);
    }

    buildings.push({
      x0: x0 - 0.3,
      x1: x1 + 0.3,
      z0: z0 - 0.3,
      z1: z1 + 0.3,
      cx, cz, w, d, h,
      wFrom: wallFrom,
      wTo: wallItems.length,
      winFrom,
      winTo: windowItems.length,
      colliders: colliders.slice(cStart),
      destroyed: false,
      hp: 120
    });
  };

  // ------------------------------------------------------------
  // BANCO
  // ------------------------------------------------------------

  const buildBank = () => {
    const x = 90;
    const z = -30;

    addBuilding(x, z, 20, 16, 12, 0x8a969c, 'commercial');

    // Colunas da entrada
    for (const px of [-7, -3, 3, 7]) {
      block(x + px, 2.2, z - 8.3, 0.55, 4.4, 0.55, 0xd5d0c5, true);
    }

    // Fachada e letreiro
    block(x, 4.9, z - 8.55, 12, 1.0, 0.25, 0x263e50);
    block(x, 5.0, z - 8.72, 7, 0.3, 0.08, 0xe5e2d6);

    // Escadaria frontal
    for (let i = 0; i < 3; i++) {
      block(
        x, 0.12 + i * 0.12, z - 9.5 - i * 0.5,
        11, 0.22, 0.65,
        0xb5b3ab
      );
    }

    // Caixas eletrônicos decorativos
    for (const px of [-5, 5]) {
      block(x + px, 1.2, z - 7.8, 1.1, 2.1, 0.45, 0x303d48, true);
      block(x + px, 1.7, z - 7.55, 0.7, 0.5, 0.08, 0x7eabbc);
    }

    // Jardineiras
    for (const px of [-9, 9]) {
      block(x + px, 0.35, z - 9, 1.5, 0.7, 1.0, 0x6a5846);
      addTree(x + px, z - 9, 0.45);
    }
  };

  // ------------------------------------------------------------
  // POSTO DE COMBUSTÍVEL
  // ------------------------------------------------------------

  const buildGasStation = () => {
    const x = -150;
    const z = 24;

    // Piso do posto
    block(x, 0.07, z, 30, 0.14, 25, 0x777a78);

    // Cobertura
    block(x, 5.4, z, 20, 0.55, 13, 0xe3e4df);
    block(x, 5.75, z, 20, 0.12, 13, 0xc93e36);

    for (const [px, pz] of [
      [-9, -5], [9, -5], [-9, 5], [9, 5]
    ]) {
      block(x + px, 2.7, z + pz, 0.55, 5.4, 0.55, 0x555e64, true);
    }

    // Bombas
    for (const [px, color] of [[-5, 0xd23b3b], [0, 0x2f6fd0], [5, 0x268c68]]) {
      block(x + px, 0.85, z, 1.2, 1.7, 0.9, color, true);
      block(x + px, 1.35, z - 0.47, 0.7, 0.45, 0.08, 0xdde5e5);
      block(x + px + 0.45, 0.85, z + 0.45, 0.12, 0.8, 0.12, 0x20252a);
    }

    // Loja de conveniência
    addBuilding(x, z + 16, 12, 9, 5, 0xe8e0d0, 'commercial');

    block(x, 4.2, z + 11.3, 10, 0.5, 0.3, 0xc73b32);
    block(x - 7, 0.2, z + 2, 2, 0.4, 1, 0x44484b);
    block(x + 7, 0.2, z + 2, 2, 0.4, 1, 0x44484b);
  };

  // ------------------------------------------------------------
  // BARRACOS E ÁREA RESIDENCIAL
  // ------------------------------------------------------------

  const SHACK_COLORS = [
    0x9aa3a8, 0x7a5a3a, 0x4f7aa8,
    0x5d8a5a, 0xc9a94a, 0x8c6f5a
  ];

  const buildShack = (cx, cz, w, d, h, color) => {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;

    occupy(x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5);

    buildRoom(
      x0, x1, z0, z1,
      h, color,
      pick(['x-', 'x+', 'z-', 'z+'])
    );

    pushWall(
      cx, 0.03, cz,
      w - WALL_T, 0.06, d - WALL_T,
      0x705b47, false
    );

    pushWall(
      cx, h + 0.15, cz,
      w + 0.4, 0.3, d + 0.4,
      0x555a60, false
    );

    // Mobília simples
    pushWall(cx - 0.8, 0.35, cz, 1.4, 0.6, 0.8, 0x755139, false);
    pushWall(cx + 0.8, 0.45, cz + 0.8, 1.5, 0.8, 0.7, 0x526b7c, false);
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

  // ------------------------------------------------------------
  // CONSTRUÇÃO DA CIDADE
  // ------------------------------------------------------------

  buildGasStation();
  buildBank();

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

      // Área do posto
      if (i === 0 && j === 3) continue;

      const lot = (bx1 - bx0) / 2;

      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          if (rand() < 0.12) continue;

          const lx = bx0 + a * lot;
          const lz = bz0 + b * lot;

          const w = 10 + rand() * 6;
          const d = 10 + rand() * 6;
          const h = 8 + rand() * 16;

          const cx = lx + lot / 2 + (rand() - 0.5) * (lot - w);
          const cz = lz + lot / 2 + (rand() - 0.5) * (lot - d);

          if (
            overlapsOccupied(
              cx - w / 2 - 1,
              cx + w / 2 + 1,
              cz - d / 2 - 1,
              cz + d / 2 + 1
            )
          ) continue;

          addBuilding(
            cx, cz, w, d, h,
            pick(BUILDING_COLORS),
            rand() < 0.2 ? 'commercial' : 'normal'
          );
        }
      }
    }
  }

  // ------------------------------------------------------------
  // PRAÇAS E MOBILIÁRIO URBANO
  // ------------------------------------------------------------

  const parkAreas = [
    [-90, 30, 18],
    [30, 90, 16],
    [-90, -90, 15],
    [150, 30, 15]
  ];

  for (const [px, pz, size] of parkAreas) {
    if (overlapsOccupied(
      px - size, px + size,
      pz - size, pz + size
    )) continue;

    block(px, 0.04, pz, size * 2, 0.08, size * 2, 0x71815c);

    for (let i = 0; i < 7; i++) {
      const angle = (Math.PI * 2 * i) / 7;
      const tx = px + Math.cos(angle) * size * 0.7;
      const tz = pz + Math.sin(angle) * size * 0.7;

      addTree(tx, tz, 0.75);
    }

    addBench(px - 3, pz);
    addBench(px + 3, pz + 4);
    addLamp(px, pz - 5, 4.5);
  }

  // ------------------------------------------------------------
  // POSTES, LIXEIRAS E SINALIZAÇÃO
  // ------------------------------------------------------------

  for (const road of ROADS) {
    for (let v = -160; v <= 160; v += 40) {
      addLamp(road + 9, v, 5.5);
      addLamp(v, road + 9, 5.5);
    }
  }

  const bins = [];

  for (let i = 0; i < 90; i++) {
    const x = (rand() * 2 - 1) * 185;
    const z = (rand() * 2 - 1) * 185;

    if (ROADS.some(r => Math.abs(x - r) < 11 || Math.abs(z - r) < 11)) continue;
    if (overlapsOccupied(x - 0.5, x + 0.5, z - 0.5, z + 0.5)) continue;

    bins.push({ x, z });
  }

  for (const p of bins) {
    block(p.x, 0.55, p.z, 0.7, 1.1, 0.7, 0x42565c, true);
    block(p.x, 1.12, p.z, 0.8, 0.12, 0.8, 0x30383d);
  }

  addRoadSign(-10, 10, 0x2872a2);
  addRoadSign(50, -10, 0x2b7c53);
  addRoadSign(-50, 50, 0xb48a35);

  // ------------------------------------------------------------
  // CARROS E ALVOS
  // ------------------------------------------------------------

  addCar(-4.2, 40, 0xb03a2e);
  addCar(4.4, -44, 0x3a6fb0);
  addCar(-90, 45, 0x858b8d);
  addCar(45, 90, 0x9a873d);
  addCar(150, -70, 0x526c82);

  block(33, 0.6, 9, 20, 1.2, 0.4, 0x6b6f75, true);

  for (const z of [16, 22, 28, 34]) {
    for (const x of [24, 30, 36]) {
      const target = block(
        x, 1, z,
        1.2, 2, 1.2,
        0xe34d4d
      );

      target.userData.noPhys = true;
      targets.push(target);
    }
  }

  for (let i = 0; i < 6; i++) {
    const target = block(
      -5 + (i % 3) * 5,
      1,
      -25 - Math.floor(i / 3) * 7,
      1.2, 2, 1.2,
      0xe34d4d
    );

    target.userData.noPhys = true;
    targets.push(target);
  }

  // ------------------------------------------------------------
  // ÁRVORES ESPALHADAS
  // ------------------------------------------------------------

  let treeCount = 0;

  const onRoad = (x, z) =>
    ROADS.some(r =>
      Math.abs(x - r) < ROAD_HALF + SIDEWALK + 1 ||
      Math.abs(z - r) < ROAD_HALF + SIDEWALK + 1
    );

  for (let t = 0; t < 800 && treeCount < 115; t++) {
    const x = (rand() * 2 - 1) * 190;
    const z = (rand() * 2 - 1) * 190;

    if (onRoad(x, z)) continue;
    if (overlapsOccupied(x - 1, x + 1, z - 1, z + 1)) continue;

    treeCount++;
    occupy(x - 1, x + 1, z - 1, z + 1);
    addTree(x, z, 0.7 + rand() * 0.4);
  }

  // ------------------------------------------------------------
  // LOTE DE PAREDES E JANELAS
  // ------------------------------------------------------------

  const wallMesh = instanced(wallItems);
  const windowMesh = instanced(windowItems);

  const hideRange = (mesh, items, from, to) => {
    if (!mesh) return;

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

    for (let i = from; i < to; i++) {
      const item = items[i];

      position.set(item.x, item.y, item.z);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  };

  const takeItem = (items, mesh, index) => {
    const item = items[index];

    if (item.hidden) return null;

    item.hidden = true;
    hideRange(mesh, items, index, index + 1);

    if (item.collider) {
      const ci = colliders.indexOf(item.collider);
      if (ci >= 0) colliders.splice(ci, 1);
    }

    return {
      x: item.x,
      y: item.y,
      z: item.z,
      sx: item.sx,
      sy: item.sy,
      sz: item.sz,
      color: item.color
    };
  };

  // ------------------------------------------------------------
  // DESTRUIÇÃO
  // ------------------------------------------------------------

  const explode = (x, z, radius, damage) => {
    const debris = [];

    for (const item of movables) {
      if (item.hidden || item.mesh.userData.noPhys) continue;

      const distance = Math.hypot(item.x - x, item.z - z);
      if (distance > radius + Math.max(item.sx, item.sz) / 2) continue;

      item.hp -= damage * (
        1 - Math.min(1, distance / radius) * 0.6
      );

      if (item.hp > 0) continue;

      item.hidden = true;
      item.mesh.visible = false;

      if (item.collider) {
        const ci = colliders.indexOf(item.collider);
        if (ci >= 0) colliders.splice(ci, 1);
      }

      debris.push({
        x: item.x,
        y: item.y,
        z: item.z,
        sx: item.sx,
        sy: item.sy,
        sz: item.sz,
        color: item.color
      });
    }

    for (const building of buildings) {
      if (building.destroyed) continue;

      const nx = Math.max(
        building.x0,
        Math.min(x, building.x1)
      );

      const nz = Math.max(
        building.z0,
        Math.min(z, building.z1)
      );

      if (Math.hypot(x - nx, z - nz) >= radius) continue;

      building.hp -= damage;

      if (building.hp <= 0) {
        building.destroyed = true;

        for (let i = building.wFrom; i < building.wTo; i++) {
          const piece = takeItem(wallItems, wallMesh, i);
          if (piece) debris.push(piece);
        }

        hideRange(
          windowMesh,
          windowItems,
          building.winFrom,
          building.winTo
        );

        for (const collider of building.colliders) {
          const ci = colliders.indexOf(collider);
          if (ci >= 0) colliders.splice(ci, 1);
        }
      } else {
        for (let i = building.wFrom; i < building.wTo; i++) {
          const item = wallItems[i];

          if (item.hidden || item.y > CEIL + 0.5 || item.sy < 0.5) {
            continue;
          }

          if (Math.hypot(item.x - x, item.z - z) < radius) {
            const piece = takeItem(wallItems, wallMesh, i);
            if (piece) debris.push(piece);
          }
        }
      }
    }

    return debris;
  };

  // ------------------------------------------------------------
  // PONTOS ORIGINAIS DE SPAWN
  // NÃO ALTERAR ESTES VALORES
  // ------------------------------------------------------------

  spawns.push(
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [-180, 0], [180, 0], [0, 180], [0, -180],
    [-12, -34], [12, -34], [-60, 120], [60, -120]
  );

  return {
    colliders,
    targets,
    windows,
    spawns,
    sky,
    explode
  };
}
