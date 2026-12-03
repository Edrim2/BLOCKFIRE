import { AIPathing } from './ai.js';

export class Zombies {
  constructor(THREE, scene, state, colliders = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.state = state;
    this.colliders = colliders;
    this.list = [];
    this.hitboxes = [];
    this.hitboxMap = new Map();
    this.windows = [];
    this.wallWeapons = [];
    this.mapGroup = null;
    this.mapColliders = [];
    this.mapLights = [];
    this.active = false;
    this.wave = 0;
    this.queueRemaining = 0;
    this.spawnTimer = 0;
    this.intermission = 0;
    this.maxZombies = 24;
    this.attackCooldown = 0;
    this.onPlayerDeath = null;
    this.onMessage = null;
    this.room = null;
    this.origin = { x: 900, z: 900 };
    this.spawnPoints = [];
    this.hud = null;
    this.interactHud = null;
    this.pointsHud = null;
    this.makeHud();
  }

  makeHud() {
    if (!document.querySelector('#zombie-mode-style')) {
      const style = document.createElement('style');
      style.id = 'zombie-mode-style';
      style.textContent = `
        #zombie-wave-hud{position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:7;
          display:none;text-align:center;color:#f5ead2;font:900 17px system-ui,Arial,sans-serif;
          letter-spacing:2px;text-shadow:0 2px 5px #000;background:#120f0dcc;padding:7px 16px;border:1px solid #ad875e;border-radius:4px;pointer-events:none}
        #zombie-wave-hud small{display:block;font-size:10px;letter-spacing:3px;color:#d0a76d;margin-top:2px}
        #zombie-points-hud{position:fixed;left:14px;top:58px;z-index:7;display:none;color:#f4d28d;
          background:#100e0bcc;padding:7px 10px;border:1px solid #8d6b43;border-radius:4px;
          font:900 16px system-ui,Arial,sans-serif;text-shadow:0 1px 3px #000;pointer-events:none}
        #zombie-interact-hud{position:fixed;left:50%;bottom:21%;transform:translateX(-50%);z-index:11;display:none;
          color:#fff;background:#12100ee8;border:1px solid #b18a53;padding:10px 16px;border-radius:5px;
          font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;text-align:center;pointer-events:none;text-shadow:0 1px 2px #000}
      `;
      document.head.appendChild(style);
    }
    this.hud = document.querySelector('#zombie-wave-hud') || document.createElement('div');
    this.hud.id = 'zombie-wave-hud';
    this.hud.innerHTML = 'ONDA 1<small>PREPARE-SE</small>';
    this.pointsHud = document.querySelector('#zombie-points-hud') || document.createElement('div');
    this.pointsHud.id = 'zombie-points-hud';
    this.pointsHud.textContent = '0 PONTOS';
    this.interactHud = document.querySelector('#zombie-interact-hud') || document.createElement('div');
    this.interactHud.id = 'zombie-interact-hud';
    this.interactHud.textContent = 'E · INTERAGIR';
    for (const node of [this.hud, this.pointsHud, this.interactHud]) {
      if (!node.parentElement) document.body.appendChild(node);
    }
  }

  setHudVisible(visible) {
    for (const el of [this.hud, this.pointsHud]) el.style.display = visible ? 'block' : 'none';
    this.interactHud.style.display = 'none';
  }

  setWaveHud(subtitle = '') {
    if (!this.hud) return;
    this.hud.innerHTML = `ONDA ${this.wave}<small>${subtitle || `${this.list.filter(z => z.alive).length} RESTANTES`}</small>`;
  }

  updatePointsHud() {
    if (this.pointsHud) this.pointsHud.textContent = `${Math.max(0, this.state.points || 0).toLocaleString('pt-BR')} PONTOS`;
  }

  addBox(x, y, z, sx, sy, sz, color, collide = false, options = {}) {
    const T = this.THREE;
    const geo = new T.BoxGeometry(sx, sy, sz);
    const mat = options.material || new T.MeshLambertMaterial({
      color,
      roughness: 0.92
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow !== false;
    mesh.receiveShadow = true;
    (options.parent || this.mapGroup).add(mesh);
    let collider = null;
    if (collide) {
      collider = {
        minX: x - sx / 2, maxX: x + sx / 2,
        minY: y - sy / 2, maxY: y + sy / 2,
        bottom: y - sy / 2, top: y + sy / 2,
        minZ: z - sz / 2, maxZ: z + sz / 2
      };
      this.colliders.push(collider);
      this.mapColliders.push(collider);
    }
    return { mesh, collider };
  }

  addWallRun(axis, fixed, start, end, windowCenter, windowWidth, floorY, wallHeight, color) {
    const half = windowWidth / 2;
    const leftEnd = windowCenter - half;
    const rightStart = windowCenter + half;
    const addRun = (a, b) => {
      if (b - a < 0.2) return;
      const middle = (a + b) / 2;
      if (axis === 'x') this.addBox(middle, floorY + wallHeight / 2, fixed, b - a, wallHeight, 0.42, color, true);
      else this.addBox(fixed, floorY + wallHeight / 2, middle, 0.42, wallHeight, b - a, color, true);
    };
    addRun(start, leftEnd);
    addRun(rightStart, end);
    // Sill and lintel close the vertical parts of the opening; boards fill the center.
    const sillH = 0.72;
    const lintelBottom = 2.75;
    const center = windowCenter;
    if (axis === 'x') {
      this.addBox(center, floorY + sillH / 2, fixed, windowWidth, sillH, 0.42, color, false);
      this.addBox(center, floorY + (wallHeight + lintelBottom) / 2, fixed, windowWidth, wallHeight - lintelBottom, 0.42, color, true);
      const outward = fixed < this.origin.z ? { x: 0, z: -1 } : { x: 0, z: 1 };
      this.createWindow(axis, center, fixed, outward, windowWidth);
    } else {
      this.addBox(fixed, floorY + sillH / 2, center, 0.42, sillH, windowWidth, color, false);
      this.addBox(fixed, floorY + (wallHeight + lintelBottom) / 2, center, 0.42, wallHeight - lintelBottom, windowWidth, color, true);
      const outward = fixed < this.origin.x ? { x: -1, z: 0 } : { x: 1, z: 0 };
      this.createWindow(axis, fixed, center, outward, windowWidth);
    }
  }

  createWindow(axis, x, z, outward, width) {
    const T = this.THREE;
    const boardGroup = new T.Group();
    this.mapGroup.add(boardGroup);
    const window = {
      axis, x, z, outward, width,
      hp: 260, maxHp: 260, broken: false,
      collider: null, boardGroup,
      outside: { x: x + outward.x * 2.8, z: z + outward.z * 2.8 },
      inside: { x: x - outward.x * 2.8, z: z - outward.z * 2.8 }
    };
    this.makeWindowBoards(window);
    this.windows.push(window);
    return window;
  }

  makeWindowBoards(window) {
    const T = this.THREE;
    while (window.boardGroup.children.length) {
      const child = window.boardGroup.children[0];
      window.boardGroup.remove(child);
      child.geometry?.dispose?.();
      if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
      else child.material?.dispose?.();
    }
    for (let i = 0; i < 3; i++) {
      const y = 1.08 + i * 0.72;
      const sx = window.axis === 'x' ? window.width : 0.16;
      const sz = window.axis === 'x' ? 0.16 : window.width;
      const plank = new T.Mesh(new T.BoxGeometry(sx, 0.18, sz), new T.MeshLambertMaterial({ color: 0x76583a }));
      plank.position.set(window.x, y, window.z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      window.boardGroup.add(plank);
      for (const end of [-1, 1]) {
        const nail = new T.Mesh(new T.BoxGeometry(0.045, 0.045, 0.045), new T.MeshLambertMaterial({ color: 0x2b2925 }));
        nail.position.set(
          window.x + (window.axis === 'x' ? end * (window.width / 2 - 0.22) : 0.11),
          y,
          window.z + (window.axis === 'x' ? 0.11 : end * (window.width / 2 - 0.22))
        );
        window.boardGroup.add(nail);
      }
    }
    const c = {
      minX: window.x - (window.axis === 'x' ? window.width / 2 : 0.28),
      maxX: window.x + (window.axis === 'x' ? window.width / 2 : 0.28),
      minY: 0.72, maxY: 2.85, bottom: 0.72, top: 2.85,
      minZ: window.z - (window.axis === 'x' ? 0.28 : window.width / 2),
      maxZ: window.z + (window.axis === 'x' ? 0.28 : window.width / 2),
      barricade: window
    };
    window.collider = c;
    if (!this.mapColliders.includes(c)) {
      this.colliders.push(c);
      this.mapColliders.push(c);
    }
  }

  breakWindow(window) {
    if (window.broken) return;
    window.broken = true;
    window.boardGroup.visible = false;
    const index = this.colliders.indexOf(window.collider);
    if (index >= 0) this.colliders.splice(index, 1);
  }

  damageBarricade(collider, damage = 0, point = null) {
    const window = collider?.barricade;
    if (!window || window.broken) return false;
    window.hp = Math.max(0, window.hp - Math.max(0, Number(damage) || 0));
    if (window.hp <= 0) {
      this.breakWindow(window);
      this.onMessage?.('BARRICADA DESTRUÍDA');
    }
    return true;
  }

  buildNachtMap() {
    const T = this.THREE;
    const ox = this.origin.x;
    const oz = this.origin.z;
    this.mapGroup = new T.Group();
    this.scene.add(this.mapGroup);
    this.mapColliders = [];
    this.windows = [];
    this.wallWeapons = [];
    this.room = { minX: ox - 14, maxX: ox + 14, minZ: oz - 12, maxZ: oz + 12 };

    // Snow-grey concrete exterior and the main spawn room.
    this.addBox(ox, -0.12, oz, 58, 0.24, 58, 0x3b3d3d, false);
    this.addBox(ox, -0.06, oz, 29, 0.12, 25, 0x504b43, false);
    const wall = 0x77746b;
    const floor = 0x514d45;
    this.addBox(ox, 0.04, oz, 27.4, 0.08, 23.4, floor, false);

    // Four boarded windows around the spawn room. Their gaps are the horde entry points.
    this.addWallRun('x', oz - 12, -14, 14, 0, 3.6, 0, 4.0, wall);
    this.addWallRun('x', oz + 12, -14, 14, 1.5, 3.6, 0, 4.0, wall);
    this.addWallRun('z', ox - 14, -12, 12, -1.5, 3.6, 0, 4.0, wall);
    this.addWallRun('z', ox + 14, -12, 12, 0, 3.6, 0, 4.0, wall);

    // A short, open rear corridor and a utility alcove create a small second route.
    this.addBox(ox - 5.2, 1.9, oz - 17.5, 0.42, 3.8, 11, 0x67645d, true);
    this.addBox(ox + 5.2, 1.9, oz - 17.5, 0.42, 3.8, 11, 0x67645d, true);
    this.addBox(ox, 3.9, oz - 17.5, 10.8, 0.3, 11, 0x45423e, false);
    this.addBox(ox, -0.04, oz - 17.5, 10, 0.08, 11, 0x4f4a43, false);
    // Side room partitions leave a central doorway.
    this.addBox(ox - 9, 1.8, oz + 18, 0.4, 3.6, 10, 0x605e58, true);
    this.addBox(ox + 9, 1.8, oz + 18, 0.4, 3.6, 10, 0x605e58, true);
    this.addBox(ox, 3.7, oz + 18, 18, 0.3, 10, 0x494640, false);
    this.addBox(ox, -0.04, oz + 18, 17.5, 0.08, 10, 0x4d4942, false);

    // Ceiling beams, hanging lamps and battered cover.
    for (let x = -10; x <= 10; x += 5) {
      this.addBox(ox + x, 3.83, oz, 0.18, 0.25, 23, 0x393936, false);
    }
    for (const [x, z] of [[-7, -5], [7, -5], [-7, 6], [7, 6]]) {
      this.addBox(ox + x, 1.05, oz + z, 2.4, 2.1, 1.4, 0x4a4a45, true);
      this.addBox(ox + x, 2.14, oz + z, 2.45, 0.12, 1.45, 0x766d5d, false);
    }
    for (const [x, z] of [[-4, -3], [4, 3]]) {
      const lamp = new T.PointLight(0xffbd76, 1.35, 18, 2);
      lamp.position.set(ox + x, 3.2, oz + z);
      this.mapGroup.add(lamp);
      this.mapLights.push(lamp);
      this.addBox(ox + x, 3.54, oz + z, 0.65, 0.12, 0.65, 0xe0b776, false,
        { material: new T.MeshBasicMaterial({ color: 0xffc77d }) });
    }

    // Outdoor debris, fence posts and dead trees make the outside spawn zone readable.
    const fenceColor = 0x34383a;
    for (const [x, z, sx, sz] of [
      [-25, -23, 15, 0.25], [25, -23, 15, 0.25], [-25, 23, 15, 0.25], [25, 23, 15, 0.25]
    ]) {
      this.addBox(ox + x, 0.72, oz + z, sx, 1.44, sz, fenceColor, true);
    }
    for (const [x, z] of [[-22, -17], [21, -19], [-22, 18], [23, 19], [0, -26], [0, 26]]) {
      this.addBox(ox + x, 0.7, oz + z, 1.6, 1.4, 1.6, 0x393b39, true);
      this.addBox(ox + x + 0.1, 1.48, oz + z, 1.85, 0.16, 1.8, 0x5b5043, false);
    }
    for (const [x, z] of [[-25, 0], [25, 0], [-17, -25], [18, 25]]) {
      this.addBox(ox + x, 1.9, oz + z, 0.34, 3.8, 0.34, 0x403b32, false);
      this.addBox(ox + x, 3.85, oz + z, 2.2, 0.24, 0.28, 0x49443a, false);
    }

    // Wall-buy plaques, each with a recognizable low-poly weapon silhouette.
    const wallBuySpecs = [
      { index: 1, name: 'RIFLE', price: 1200, x: ox - 12.8, z: oz - 7.5, side: 'west' },
      { index: 4, name: 'SMG', price: 1000, x: ox + 12.8, z: oz - 7.5, side: 'east' },
      { index: 2, name: 'SHOTGUN', price: 1500, x: ox - 12.8, z: oz + 7.2, side: 'west' },
      { index: 5, name: 'SNIPER', price: 2200, x: ox + 12.8, z: oz + 7.2, side: 'east' }
    ];
    for (const spec of wallBuySpecs) {
      const panel = this.addBox(spec.x, 2.0, spec.z, 0.12, 1.4, 2.7, 0x252a2b, false);
      const glowMat = new T.MeshBasicMaterial({ color: 0xd2a85f });
      const bar = new T.Mesh(new T.BoxGeometry(0.18, 0.13, 1.6), glowMat);
      bar.position.set(spec.x + (spec.side === 'west' ? 0.11 : -0.11), 2.28, spec.z);
      this.mapGroup.add(bar);
      const barrel = new T.Mesh(new T.BoxGeometry(0.15, 0.1, spec.index === 5 ? 1.5 : 0.9), new T.MeshLambertMaterial({ color: 0x89918e }));
      barrel.position.set(bar.position.x, 1.95, spec.z - 0.15);
      this.mapGroup.add(barrel);
      const grip = new T.Mesh(new T.BoxGeometry(0.15, 0.32, 0.25), new T.MeshLambertMaterial({ color: 0x343a38 }));
      grip.position.set(bar.position.x, 1.74, spec.z + 0.12);
      this.mapGroup.add(grip);
      this.wallWeapons.push({ ...spec, mesh: panel.mesh });
    }

    // Outside spawn points are tied to the four boarded windows.
    this.spawnPoints = this.windows.map((w, i) => ({
      x: w.outside.x + w.outward.x * (1.5 + (i % 2) * 1.1),
      z: w.outside.z + w.outward.z * (1.5 + (i % 2) * 1.1),
      window: w
    }));

    this.mapGroup.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { x: ox, y: 1.7, z: oz + 2.5 };
  }

  enterNachtMap() {
    this.clear();
    this.buildNachtMap();
    this.active = true;
    this.wave = 0;
    this.state.points = 500;
    this.state.kills = 0;
    this.attackCooldown = 0;
    this.intermission = 3.5;
    this.queueRemaining = 0;
    this.spawnTimer = 0;
    this.setHudVisible(true);
    this.setWaveHud('PREPARE-SE');
    this.updatePointsHud();
    this.onMessage?.('RECONSTRUA AS JANELAS E PREPARE-SE');
    return this.spawn;
  }

  get spawn() {
    return { x: this.origin.x, y: 1.7, z: this.origin.z + 2.5 };
  }

  beginWave() {
    this.wave++;
    this.queueRemaining = 6 + this.wave * 4;
    this.spawnTimer = 0.35;
    this.intermission = 0;
    this.setWaveHud('A HORDA ESTÁ CHEGANDO');
    this.onMessage?.(`ONDA ${this.wave}`);
  }

  chooseSpawn() {
    if (!this.spawnPoints.length) return null;
    const window = this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)].window;
    const offset = 2.5 + Math.random() * 2.0;
    return {
      x: window.outside.x + window.outward.x * offset + (Math.random() - 0.5) * 1.4,
      z: window.outside.z + window.outward.z * offset + (Math.random() - 0.5) * 1.4,
      window
    };
  }

  createZombie(x, z, window = null) {
    const T = this.THREE;
    const group = new T.Group();
    const variants = [
      { shirt: 0x4a5145, pants: 0x34362e, skin: 0x8a9274 },
      { shirt: 0x5c3d36, pants: 0x282b30, skin: 0x9d8b70 },
      { shirt: 0x555d63, pants: 0x454039, skin: 0x7d8c70 },
      { shirt: 0x6a6047, pants: 0x30352d, skin: 0xa18b67 },
      { shirt: 0x343b37, pants: 0x25292b, skin: 0x718067 }
    ];
    const look = variants[Math.floor(Math.random() * variants.length)];
    const mat = color => new T.MeshLambertMaterial({ color, flatShading: true });
    const bodyMat = mat(look.shirt);
    const pantsMat = mat(look.pants);
    const skinMat = mat(look.skin);
    const darkMat = mat(0x292c29);
    const bloodMat = mat(0x4b2220);
    const addPart = (name, sx, sy, sz, x0, y0, z0, material) => {
      const mesh = new T.Mesh(new T.BoxGeometry(sx, sy, sz), material);
      mesh.name = name;
      mesh.position.set(x0, y0, z0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    const body = addPart('body', 0.68, 0.92, 0.4, 0, 1.16, 0, bodyMat);
    const vest = addPart('torn-vest', 0.73, 0.55, 0.43, 0, 1.18, -0.025, darkMat);
    if (Math.random() < 0.72) addPart('blood-stain', 0.18, 0.28, 0.015, -0.18, 1.20, -0.245, bloodMat);
    const head = addPart('head', 0.42 + Math.random() * 0.06, 0.44, 0.42, 0, 1.86, 0, skinMat);
    const jaw = addPart('jaw', 0.27, 0.13, 0.35, 0.03, 1.63, -0.02, darkMat);
    const eyeMat = new T.MeshBasicMaterial({ color: 0xff5038 });
    for (const side of [-1, 1]) {
      const eye = new T.Mesh(new T.SphereGeometry(0.027, 6, 5), eyeMat);
      eye.position.set(side * 0.095, 1.90, -0.216);
      group.add(eye);
    }
    if (Math.random() < 0.48) {
      const cap = addPart('helmet', 0.48, 0.16, 0.47, 0, 2.08, 0.015, darkMat);
      cap.rotation.z = (Math.random() - 0.5) * 0.2;
    } else {
      addPart('hair', 0.45, 0.11, 0.44, 0, 2.08, 0.01, bloodMat);
    }

    const arms = [];
    const legs = [];
    const limbMaterials = [skinMat, bodyMat, pantsMat];
    for (const side of [-1, 1]) {
      const armGroup = new T.Group();
      armGroup.position.set(side * 0.42, 1.45, 0);
      group.add(armGroup);
      const upper = new T.Mesh(new T.BoxGeometry(0.22, 0.52, 0.23), bodyMat);
      upper.position.y = -0.23;
      armGroup.add(upper);
      const fore = new T.Mesh(new T.BoxGeometry(0.17, 0.37, 0.18), skinMat);
      fore.position.set(side * 0.025, -0.61, -0.02);
      armGroup.add(fore);
      const hand = new T.Mesh(new T.BoxGeometry(0.18, 0.16, 0.18), skinMat);
      hand.position.set(side * 0.03, -0.84, -0.05);
      armGroup.add(hand);
      const hit = new T.Mesh(new T.BoxGeometry(0.27, 0.78, 0.25), this.hitMaterial());
      hit.position.set(0, -0.35, 0);
      armGroup.add(hit);
      const arm = { group: armGroup, hitbox: hit, hp: 42, side, detached: false };
      arms.push(arm);
    }

    for (const side of [-1, 1]) {
      const legGroup = new T.Group();
      legGroup.position.set(side * 0.18, 0.88, 0);
      group.add(legGroup);
      const thigh = new T.Mesh(new T.BoxGeometry(0.26, 0.51, 0.28), pantsMat);
      thigh.position.y = -0.25;
      legGroup.add(thigh);
      const shin = new T.Mesh(new T.BoxGeometry(0.22, 0.44, 0.23), darkMat);
      shin.position.set(0, -0.68, 0);
      legGroup.add(shin);
      const boot = new T.Mesh(new T.BoxGeometry(0.25, 0.16, 0.38), bloodMat);
      boot.position.set(0, -0.94, -0.08);
      legGroup.add(boot);
      const hit = new T.Mesh(new T.BoxGeometry(0.28, 0.86, 0.30), this.hitMaterial());
      hit.position.set(0, -0.43, 0);
      legGroup.add(hit);
      legs.push({ group: legGroup, hitbox: hit, hp: 36, side, detached: false });
    }

    // Decorative asymmetry: torn shoulder pad, strap, or a small pouch.
    if (Math.random() < 0.55) addPart('shoulder-pad', 0.25, 0.16, 0.29, Math.random() < 0.5 ? -0.39 : 0.39, 1.48, 0, darkMat);
    if (Math.random() < 0.5) addPart('belt-pouch', 0.19, 0.19, 0.13, 0.34, 0.82, -0.05, bloodMat);
    if (Math.random() < 0.45) {
      const wrap = addPart('torn-sleeve-wrap', 0.245, 0.09, 0.255, Math.random() < 0.5 ? -0.42 : 0.42, 1.15, 0, bloodMat);
      wrap.rotation.z = (Math.random() - 0.5) * 0.25;
    }
    if (Math.random() < 0.35) {
      const strap = addPart('chest-strap', 0.09, 0.55, 0.045, 0.12, 1.18, -0.245, darkMat);
      strap.rotation.z = -0.32;
    }

    group.scale.set(0.90 + Math.random() * 0.20, 0.92 + Math.random() * 0.18, 0.90 + Math.random() * 0.20);
    group.position.set(x, 0, z);
    this.mapGroup.add(group);
    const zombie = {
      group, hp: 100 + Math.max(0, this.wave - 1) * 22,
      alive: true,
      speed: 1.55 + Math.min(1.2, this.wave * 0.035) + Math.random() * 0.28,
      baseSpeed: 1.55,
      phase: Math.random() * Math.PI * 2,
      attackTimer: 0.25 + Math.random() * 0.7,
      arms, legs, bodyHitbox: body, headHitbox: head,
      window, entered: false, stuckTime: 0, wanderAngle: Math.random() * Math.PI * 2,
      crawler: false, biteDamage: 7 + Math.min(5, this.wave * 0.25),
      visual: { body, head, jaw, vest }
    };
    this.registerHitbox(body, zombie, 'body');
    this.registerHitbox(head, zombie, 'head');
    for (const arm of arms) {
      arm.hitbox.userData.zombie = zombie;
      arm.hitbox.userData.zombiePart = 'arm';
      this.hitboxMap.set(arm.hitbox, zombie);
      this.hitboxes.push(arm.hitbox);
    }
    for (const leg of legs) {
      leg.hitbox.userData.zombie = zombie;
      leg.hitbox.userData.zombiePart = 'leg';
      this.hitboxMap.set(leg.hitbox, zombie);
      this.hitboxes.push(leg.hitbox);
    }
    body.userData.zombie = zombie;
    head.userData.zombie = zombie;
    this.list.push(zombie);
    return zombie;
  }

  hitMaterial() {
    if (!this._hitMat) this._hitMat = new this.THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    return this._hitMat;
  }

  registerHitbox(mesh, zombie, part) {
    mesh.userData.zombie = zombie;
    mesh.userData.zombiePart = part;
    this.hitboxes.push(mesh);
    this.hitboxMap.set(mesh, zombie);
  }

  disposeLimbGeometry(root) {
    root?.traverse?.(obj => obj.geometry?.dispose?.());
  }

  disposeZombie(zombie) {
    if (!zombie || zombie.disposed) return;
    const geometries = new Set();
    const materials = new Set();
    zombie.group?.traverse?.(obj => {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const material of mats) {
        if (material && material !== this._hitMat) materials.add(material);
      }
    });
    for (const geometry of geometries) geometry.dispose?.();
    for (const material of materials) material.dispose?.();
    zombie.disposed = true;
  }

  detachLimb(zombie, limb, kind) {
    if (!limb || limb.detached) return;
    limb.detached = true;
    zombie.group.remove(limb.group);
    this.disposeLimbGeometry(limb.group);
    this.hitboxMap.delete(limb.hitbox);
    this.hitboxes = this.hitboxes.filter(h => h !== limb.hitbox);
    if (kind === 'leg') {
      const remaining = zombie.legs.filter(l => !l.detached).length;
      zombie.crawler = true;
      zombie.speed = Math.max(zombie.baseSpeed * (remaining === 0 ? 1.65 : 1.32), zombie.speed * 1.18);
      zombie.visual.body.position.y = 0.88;
      zombie.visual.head.position.y = 1.36;
      zombie.visual.jaw.position.y = 1.12;
      zombie.arms.forEach((arm, i) => {
        if (!arm.detached) arm.group.position.y = 1.02;
      });
    }
  }

  damageLimb(zombie, object, damage) {
    const part = object.userData.zombiePart;
    const collection = part === 'leg' ? zombie.legs : zombie.arms;
    const limb = collection.find(v => v.hitbox === object);
    if (!limb || limb.detached) return;
    limb.hp -= damage;
    if (limb.hp <= 0) this.detachLimb(zombie, limb, part);
    zombie.hp -= damage * 0.12;
  }

  applyHit(object, damage) {
    const zombie = this.hitboxMap.get(object) || object.userData?.zombie;
    if (!zombie || !zombie.alive) return false;
    const part = object.userData?.zombiePart || (object === zombie.headHitbox ? 'head' : 'body');
    const value = Math.max(0, Number(damage) || 0);
    if (part === 'leg' || part === 'arm') {
      this.damageLimb(zombie, object, value);
    } else {
      zombie.hp -= value * (part === 'head' ? 2.5 : 1);
    }
    this.state.points = (this.state.points || 0) + 10;
    this.updatePointsHud();
    if (zombie.hp <= 0) this.kill(zombie);
    return !zombie.alive;
  }

  kill(zombie) {
    if (!zombie || !zombie.alive) return;
    zombie.alive = false;
    this.mapGroup?.remove(zombie.group);
    this.disposeZombie(zombie);
    const ownHitboxes = this.hitboxes.filter(h => this.hitboxMap.get(h) === zombie);
    for (const h of ownHitboxes) this.hitboxMap.delete(h);
    const ownSet = new Set(ownHitboxes);
    this.hitboxes = this.hitboxes.filter(h => !ownSet.has(h));
    this.state.kills = (this.state.kills || 0) + 1;
    this.state.points = (this.state.points || 0) + 60;
    this.updatePointsHud();
  }

  damageArea(x, z, radius, damage) {
    for (const zombie of this.list) {
      if (!zombie.alive) continue;
      const d = Math.hypot(zombie.group.position.x - x, zombie.group.position.z - z);
      if (d <= radius) this.applyHit(zombie.bodyHitbox, damage * (1 - d / radius));
    }
  }

  spawnOne() {
    const spawn = this.chooseSpawn();
    if (!spawn) return;
    const offset = (Math.random() - 0.5) * 1.6;
    this.createZombie(spawn.x + offset, spawn.z - offset, spawn.window);
  }

  moveZombie(zombie, playerPosition, dt) {
    const pos = zombie.group.position;
    if (!zombie.entered) {
      const w = zombie.window || this.windows.find(win => !win.broken) || this.windows[0];
      if (w && !w.broken) {
        const distance = Math.hypot(w.outside.x - pos.x, w.outside.z - pos.z);
        if (distance > 1.15) {
          const direction = AIPathing.steer(pos, w.outside, this.colliders, { radius: 0.3, height: 1.85, bounds: { minX: this.origin.x - 34, maxX: this.origin.x + 34, minZ: this.origin.z - 34, maxZ: this.origin.z + 34 } });
          AIPathing.move(pos, direction.x * zombie.speed * dt, direction.z * zombie.speed * dt, this.colliders, { radius: 0.3, height: 1.85, maxStep: 0.12, side: Math.sign(zombie.wanderAngle) || 1 });
        } else {
          zombie.attackTimer -= dt;
          if (zombie.attackTimer <= 0) {
            w.hp = Math.max(0, w.hp - (18 + this.wave * 0.8));
            zombie.attackTimer = 0.88 + Math.random() * 0.35;
            if (w.hp <= 0) {
              this.breakWindow(w);
              this.onMessage?.('UMA JANELA FOI ARROMBADA!');
            }
          }
        }
      } else {
        const entry = w?.inside || { x: this.origin.x, z: this.origin.z };
        const direction = AIPathing.steer(pos, entry, this.colliders, { radius: 0.3, height: 1.8 });
        AIPathing.move(pos, direction.x * zombie.speed * dt, direction.z * zombie.speed * dt, this.colliders, { radius: 0.3, height: 1.8, maxStep: 0.12 });
        if (Math.hypot(pos.x - entry.x, pos.z - entry.z) < 1.25) zombie.entered = true;
      }
    } else {
      const dx = playerPosition.x - pos.x;
      const dz = playerPosition.z - pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 1.35) {
        const direction = AIPathing.steer(pos, playerPosition, this.colliders, { radius: 0.3, height: 1.8, bounds: { minX: this.origin.x - 28, maxX: this.origin.x + 28, minZ: this.origin.z - 28, maxZ: this.origin.z + 28 } });
        AIPathing.move(pos, direction.x * zombie.speed * dt, direction.z * zombie.speed * dt, this.colliders, { radius: 0.3, height: 1.8, maxStep: 0.12, side: Math.sign(zombie.wanderAngle) || 1 });
      }
    }

    zombie.phase += dt * (zombie.crawler ? 10 : 7);
    const swing = Math.sin(zombie.phase) * 0.55;
    if (zombie.crawler) {
      zombie.arms.forEach((arm, i) => {
        if (!arm.detached) arm.group.rotation.x = -0.65 + Math.sin(zombie.phase + i) * 0.42;
      });
    } else {
      zombie.legs.forEach((leg, i) => {
        if (!leg.detached) leg.group.rotation.x = (i ? -1 : 1) * swing;
      });
      zombie.arms.forEach((arm, i) => {
        if (!arm.detached) arm.group.rotation.x = -0.45 + (i ? -swing * 0.3 : swing * 0.3);
      });
    }
    const targetX = zombie.entered ? playerPosition.x : (zombie.window?.x ?? this.origin.x);
    const targetZ = zombie.entered ? playerPosition.z : (zombie.window?.z ?? this.origin.z);
    zombie.group.rotation.y = Math.atan2(targetX - pos.x, targetZ - pos.z);
    return Math.hypot(playerPosition.x - pos.x, playerPosition.z - pos.z);
  }

  beginInteractHud(text) {
    if (!this.interactHud) return;
    this.interactHud.textContent = text;
    this.interactHud.style.display = 'block';
  }

  findInteraction(position) {
    let best = null;
    let bestD = 3.4;
    for (const window of this.windows) {
      const d = Math.hypot(position.x - window.x, position.z - window.z);
      if (d < bestD && (window.hp < window.maxHp || window.broken)) {
        best = { type: 'window', object: window, distance: d };
        bestD = d;
      }
    }
    for (const buy of this.wallWeapons) {
      const d = Math.hypot(position.x - buy.x, position.z - buy.z);
      if (d < bestD) {
        best = { type: 'weapon', object: buy, distance: d };
        bestD = d;
      }
    }
    return best;
  }

  updateInteraction(position) {
    const found = this.findInteraction(position);
    if (!found) {
      this.interactHud.style.display = 'none';
      return null;
    }
    if (found.type === 'window') this.beginInteractHud(`E · RECONSTRUIR BARRICADA (+10 POR TÁBUA)`);
    else this.beginInteractHud(`E · COMPRAR ${found.object.name} · ${found.object.price} PONTOS`);
    return found;
  }

  interact(position, weapon) {
    if (!this.active) return false;
    const found = this.findInteraction(position);
    if (!found) return false;
    if (found.type === 'window') {
      const w = found.object;
      const repairCost = 10;
      if ((this.state.points || 0) < repairCost) {
        this.onMessage?.('PONTOS INSUFICIENTES');
        return true;
      }
      this.state.points -= repairCost;
      w.hp = Math.min(w.maxHp, w.hp + 52);
      if (!w.collider || w.broken) this.makeWindowBoards(w);
      w.broken = false;
      w.boardGroup.visible = true;
      if (!this.colliders.includes(w.collider)) {
        this.colliders.push(w.collider);
        if (!this.mapColliders.includes(w.collider)) this.mapColliders.push(w.collider);
      }
      this.onMessage?.('BARRICADA RECONSTRUÍDA');
    } else {
      const buy = found.object;
      if ((this.state.points || 0) < buy.price) {
        this.onMessage?.('PONTOS INSUFICIENTES');
        return true;
      }
      if (weapon && weapon.swapCooldownT > 0.01) {
        this.onMessage?.('AGUARDE A TROCA DE ARMA');
        return true;
      }
      this.state.points -= buy.price;
      const preset = weapon?.presets?.[buy.index];
      if (preset && weapon.state?.[buy.index]) {
        weapon.state[buy.index].ammo = preset.mag;
        weapon.state[buy.index].reloadT = 0;
        weapon.state[buy.index].shotgunReloading = false;
      }
      if (weapon) {
        weapon.cancelReload?.();
        weapon.select(buy.index);
        weapon.ammo = preset?.mag ?? weapon.ammo;
        weapon.updateLabel?.();
      }
      this.onMessage?.(`${buy.name} COMPRADO`);
    }
    this.updatePointsHud();
    return true;
  }

  update(dt, playerPosition) {
    if (!this.active || !playerPosition || this.state.hp <= 0) return;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    const alive = this.list.filter(z => z.alive);

    if (this.intermission > 0) {
      this.intermission -= dt;
      if (this.intermission <= 0) this.beginWave();
      else this.setWaveHud('PREPARE-SE');
    } else if (this.queueRemaining > 0) {
      this.spawnTimer -= dt;
      const aliveCap = Math.min(this.maxZombies, 8 + this.wave * 2);
      if (this.spawnTimer <= 0 && alive.length < aliveCap) {
        this.spawnOne();
        this.queueRemaining--;
        this.spawnTimer = Math.max(0.38, 1.55 - this.wave * 0.035);
      }
      this.setWaveHud(`${this.queueRemaining} A CAMINHO · ${alive.length} NO MAPA`);
    } else if (alive.length === 0 && this.intermission <= 0) {
      this.intermission = Math.max(4, 8 - Math.min(4, this.wave * 0.12));
      this.setWaveHud('ÁREA LIMPA · PRÓXIMA ONDA EM BREVE');
      this.onMessage?.(`ONDA ${this.wave} CONCLUÍDA`);
    } else {
      this.setWaveHud(`${alive.length} RESTANTES`);
    }

    let playerAttacked = false;
    for (const zombie of alive) {
      const distance = this.moveZombie(zombie, playerPosition, dt);
      if (zombie.entered && distance <= 1.55) {
        zombie.attackTimer -= dt;
        if (zombie.attackTimer <= 0) {
          playerAttacked = true;
          zombie.attackTimer = 0.95;
        }
      }
    }
    if (playerAttacked && this.attackCooldown <= 0) {
      const damage = 7 + Math.min(8, this.wave * 0.32);
      this.state.hp = Math.max(0, this.state.hp - damage);
      this.attackCooldown = 0.72;
      if (this.state.hp <= 0) this.onPlayerDeath?.();
    }
    this.updateInteraction(playerPosition);
    this.updatePointsHud();
    this.list = this.list.filter(z => z.alive);
  }

  clearZombies() {
    for (const zombie of this.list) {
      if (zombie.group.parent) zombie.group.parent.remove(zombie.group);
      this.disposeZombie(zombie);
    }
    this.list = [];
    this.hitboxes = [];
    this.hitboxMap.clear();
  }

  clearMap() {
    for (const c of this.mapColliders) {
      const index = this.colliders.indexOf(c);
      if (index >= 0) this.colliders.splice(index, 1);
    }
    this.mapColliders = [];
    if (this.mapGroup) {
      this.scene.remove(this.mapGroup);
      this.mapGroup.traverse(obj => {
        if (obj.isMesh) {
          obj.geometry?.dispose?.();
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material?.dispose?.();
        }
      });
    }
    this.mapGroup = null;
    this.windows = [];
    this.wallWeapons = [];
    this.mapLights = [];
    this.room = null;
  }

  clear() {
    this.active = false;
    this.clearZombies();
    this.clearMap();
    this.setHudVisible(false);
    this.wave = 0;
    this.queueRemaining = 0;
    this.intermission = 0;
    this.spawnTimer = 0;
    this.attackCooldown = 0;
  }
}
