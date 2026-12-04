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
    this.mysteryBox = null;
    this.packMachine = null;
    this.packProgress = 0;
    this.unlockables = [];
    this.stairSteps = [];
    this.secondFloorUnlocked = false;
    this.mapGroup = null;
    this.mapColliders = [];
    this.mapLights = [];
    this.active = false;
    this.wave = 0;
    this.queueRemaining = 0;
    this.spawnTimer = 0;
    this.intermission = 0;
    this.maxZombies = 34;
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
    const alongOrigin = axis === 'x' ? this.origin.x : this.origin.z;
    const aStart = alongOrigin + start;
    const aEnd = alongOrigin + end;
    const center = alongOrigin + windowCenter;
    const half = windowWidth / 2;
    const leftEnd = center - half;
    const rightStart = center + half;
    const addRun = (a, b) => {
      if (b - a < 0.2) return;
      const middle = (a + b) / 2;
      if (axis === 'x') {
        this.addBox(middle, floorY + wallHeight / 2, fixed, b - a, wallHeight, 0.42, color, true);
      } else {
        this.addBox(fixed, floorY + wallHeight / 2, middle, 0.42, wallHeight, b - a, color, true);
      }
    };
    addRun(aStart, leftEnd);
    addRun(rightStart, aEnd);

    const sillH = 0.72;
    const lintelBottom = 4.22;
    if (axis === 'x') {
      this.addBox(center, floorY + sillH / 2, fixed, windowWidth, sillH, 0.42, color, false);
      this.addBox(center, floorY + (wallHeight + lintelBottom) / 2, fixed,
        windowWidth, wallHeight - lintelBottom, 0.42, color, true);
      const outward = fixed < this.origin.z ? { x: 0, z: -1 } : { x: 0, z: 1 };
      this.createWindow(axis, center, fixed, outward, windowWidth);
    } else {
      this.addBox(fixed, floorY + sillH / 2, center, 0.42, sillH, windowWidth, color, false);
      this.addBox(fixed, floorY + (wallHeight + lintelBottom) / 2, center,
        0.42, wallHeight - lintelBottom, windowWidth, color, true);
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
    for (let i = 0; i < 5; i++) {
      const y = 1.08 + i * 0.61;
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
      minY: 0.68, maxY: 4.18, bottom: 0.68, top: 4.18,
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

  buildWarehouseMap() {
    const T = this.THREE;
    this.origin = { x: 900, z: 900 };
    const ox = this.origin.x;
    const oz = this.origin.z;
    this.mapGroup = new T.Group();
    this.scene.add(this.mapGroup);
    this.mapColliders = [];
    this.windows = [];
    this.wallWeapons = [];
    this.mysteryBox = null;
    this.packMachine = null;
    this.packProgress = 0;
    this.unlockables = [];
    this.spawnPoints = [];
    this.secondFloorUnlocked = false;
    this.room = { minX: ox - 21, maxX: ox + 21, minZ: oz - 17, maxZ: oz + 17 };

    this.addBox(ox, -0.16, oz, 82, 0.32, 74, 0x43494a, false);

    const wall = 0x545b5c;
    const wallDark = 0x3b4245;
    const beam = 0x252d31;
    const floorStripe = 0x77766d;
    const windowWidth = 4.2;
    const mainHeight = 7.4;

    this.addWallRun('x', oz - 17, -21, 21, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('x', oz + 17, -21, 21, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('z', ox - 21, -17, 17, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('z', ox + 21, -17, 17, 0, windowWidth, 0, mainHeight, wall);

    this.addBox(ox, 7.58, oz, 42.5, 0.36, 34.5, 0x30383b, false);
    for (let x = -18; x <= 18; x += 6) {
      this.addBox(ox + x, 7.22, oz, 0.24, 0.42, 34, beam, false);
    }
    for (let z = -14; z <= 14; z += 7) {
      this.addBox(ox, 7.14, oz + z, 42, 0.18, 0.20, 0x465054, false);
    }

    for (const x of [-20.55, 20.55]) {
      for (let z = -13; z <= 13; z += 6.5) {
        this.addBox(ox + x, 3.55, oz + z, 0.30, 7.05, 0.34, beam, false);
        this.addBox(ox + x * 0.985, 5.95, oz + z, 0.34, 0.12, 0.42, 0x737a79, false);
      }
    }
    for (const z of [-16.55, 16.55]) {
      for (let x = -15; x <= 15; x += 7.5) {
        this.addBox(ox + x, 3.55, oz + z, 0.34, 7.05, 0.30, beam, false);
      }
    }
    for (let x = -17; x <= 17; x += 4) {
      this.addBox(ox + x, 0.045, oz, 0.035, 0.02, 31.5, floorStripe, false);
    }
    for (const [x, z] of [[-12, -9], [12, -9], [-12, 9], [12, 9]]) {
      this.addBox(ox + x, 0.065, oz + z, 2.8, 0.02, 0.08, 0xb59a55, false);
    }

    const hallLen = 14;
    const hallWidth = 6.0;
    const hallHeight = 4.8;
    for (const sign of [-1, 1]) {
      const center = oz + sign * 24;
      this.addBox(ox - hallWidth / 2, hallHeight / 2, center, 0.42, hallHeight, hallLen, wallDark, true);
      this.addBox(ox + hallWidth / 2, hallHeight / 2, center, 0.42, hallHeight, hallLen, wallDark, true);
      this.addBox(ox, hallHeight + 0.03, center, hallWidth + 0.35, 0.24, hallLen, beam, false);
      this.addBox(ox, hallHeight / 2, oz + sign * 31, hallWidth + 0.35, hallHeight, 0.42, wallDark, true);
      for (const x of [-2.78, 2.78]) {
        this.addBox(ox + x, 2.4, oz + sign * 24, 0.08, 4.9, hallLen - 0.8, 0x707777, false);
      }
    }
    for (const sign of [-1, 1]) {
      const center = ox + sign * 28;
      this.addBox(center, hallHeight / 2, oz - hallWidth / 2, hallLen, hallHeight, 0.42, wallDark, true);
      this.addBox(center, hallHeight / 2, oz + hallWidth / 2, hallLen, hallHeight, 0.42, wallDark, true);
      this.addBox(center, hallHeight + 0.03, oz, hallLen, 0.24, hallWidth + 0.35, beam, false);
      this.addBox(ox + sign * 35, hallHeight / 2, oz, 0.42, hallHeight, hallWidth + 0.35, wallDark, true);
      for (const z of [-2.78, 2.78]) {
        this.addBox(ox + sign * 28, 2.4, oz + z, hallLen - 0.8, 4.9, 0.08, 0x707777, false);
      }
    }

    const signMat = new T.MeshLambertMaterial({ color: 0x9a7136, emissive: 0x231707 });
    for (const [x, z, sx, sz] of [
      [0, -16.72, 2.0, 0.12], [0, 16.72, 2.0, 0.12],
      [-20.72, 0, 0.12, 2.0], [20.72, 0, 0.12, 2.0]
    ]) {
      const sign = new T.Mesh(new T.BoxGeometry(sx, 0.48, sz), signMat);
      sign.position.set(ox + x, 3.18, oz + z);
      this.mapGroup.add(sign);
    }

    this.addBox(ox + 12.7, 3.70, oz - 4.2, 14.5, 0.20, 13.0, 0x555c5d, true);
    this.stairSteps = [];
    const stairRise = 0.45;
    for (let i = 0; i < 8; i++) {
      const top = (i + 1) * stairRise;
      const step = this.addBox(ox + 12.7, top - stairRise / 2, oz + 9.8 - i * 1.05,
        3.25, stairRise, 1.04, i % 2 ? 0x666a68 : 0x77766d, true);
      this.stairSteps.push(step);
    }
    this.addBox(ox + 12.7, 4.28, oz - 10.45, 14.5, 1.15, 0.22, beam, true);
    this.addBox(ox + 19.75, 4.28, oz - 4.2, 0.22, 1.15, 13.0, beam, true);
    this.addBox(ox + 12.7, 7.1, oz - 4.2, 14.5, 0.18, 13.0, beam, false);
    this.addBox(ox + 6.0, 2.7, oz - 4.2, 0.24, 5.4, 13.0, wallDark, true);

    const addAntiVault = (x, y, z, sx, sy, sz) => {
      const barrier = this.addBox(x, y, z, sx, sy, sz, 0x000000, true);
      barrier.mesh.visible = false;
      barrier.collider.noBulletHole = true;
    };
    addAntiVault(ox + 5.48, 4.5, oz - 4.2, 0.34, 9.0, 13.0);
    addAntiVault(ox + 12.7, 4.5, oz - 10.62, 14.5, 9.0, 0.34);
    addAntiVault(ox + 8.55, 4.5, oz + 2.22, 6.2, 9.0, 0.34);
    addAntiVault(ox + 16.85, 4.5, oz + 2.22, 6.2, 9.0, 0.34);
    addAntiVault(ox + 10.55, 3.1, oz + 7.4, 0.28, 6.2, 10.2);
    addAntiVault(ox + 14.85, 3.1, oz + 7.4, 0.28, 6.2, 10.2);

    const crateSet = [];
    const crateSpecs = [
      [11.35, 0.72, 10.8, 1.75, 1.42, 1.45, 0x725638],
      [13.15, 0.62, 10.45, 1.45, 1.22, 1.30, 0x624b31],
      [12.15, 1.78, 10.65, 1.25, 1.05, 1.15, 0x7b6040],
      [14.15, 0.48, 11.35, 1.1, 0.92, 1.0, 0x5d492f]
    ];
    for (const [x, y, z, sx, sy, sz, color] of crateSpecs) {
      const crateGroup = new T.Group();
      this.mapGroup.add(crateGroup);
      const item = this.addBox(ox + x, y, oz + z, sx, sy, sz, color, true, { parent: crateGroup });
      this.addBox(ox + x, y + sy * 0.2, oz + z - sz / 2 - 0.012,
        sx * 0.76, 0.07, 0.025, 0x3c3021, false, { parent: crateGroup });
      crateSet.push({ mesh: crateGroup, collider: item.collider });
    }
    const stairGate = this.addBox(ox + 12.7, 1.85, oz + 10.45, 3.9, 3.7, 2.0, 0x000000, true);
    stairGate.mesh.visible = false;
    stairGate.collider.noBulletHole = true;
    crateSet.push({ mesh: stairGate.mesh, collider: stairGate.collider });
    this.unlockables.push({
      type: 'stairs', name: 'SEGUNDO PISO', price: 1800,
      x: ox + 12.7, z: oz + 12.0, items: crateSet
    });

    for (const [x, z] of [[-12, -8], [0, -8], [12, -8], [-12, 8], [0, 8], [12, 8]]) {
      const lamp = new T.PointLight(0xffc27a, 0.8, 13, 2);
      lamp.position.set(ox + x, 6.75, oz + z);
      this.mapGroup.add(lamp);
      this.mapLights.push(lamp);
      const housing = new T.Mesh(new T.BoxGeometry(0.9, 0.12, 0.42),
        new T.MeshBasicMaterial({ color: 0xffd79b }));
      housing.position.set(ox + x, 7.02, oz + z);
      this.mapGroup.add(housing);
    }

    const wallBuySpecs = [
      { index: 1, name: 'RIFLE', price: 1200, x: ox - 18.2, z: oz - 8.0, panelX: ox - 20.75, side: 'west' },
      { index: 4, name: 'SMG', price: 1000, x: ox + 18.2, z: oz - 8.0, panelX: ox + 20.75, side: 'east' },
      { index: 2, name: 'SHOTGUN', price: 1500, x: ox - 18.2, z: oz + 8.0, panelX: ox - 20.75, side: 'west' },
      { index: 5, name: 'SNIPER', price: 2200, x: ox + 17.0, z: oz - 4.0, panelX: ox + 19.85, side: 'east', upper: true }
    ];
    for (const spec of wallBuySpecs) {
      const panel = this.addBox(spec.panelX, spec.upper ? 4.55 : 2.1, spec.z,
        0.14, spec.upper ? 1.25 : 1.45, 2.5, 0x222a2d, false);
      const sideDir = spec.side === 'west' ? 1 : -1;
      const bar = new T.Mesh(new T.BoxGeometry(0.16, 0.11, 1.7),
        new T.MeshBasicMaterial({ color: 0xd6a14b }));
      bar.position.set(spec.panelX + sideDir * 0.11, spec.upper ? 4.78 : 2.42, spec.z);
      this.mapGroup.add(bar);
      const barrel = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 1.15, 8),
        new T.MeshLambertMaterial({ color: 0x89918e }));
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(spec.panelX + sideDir * 0.14, spec.upper ? 4.48 : 2.08, spec.z - 0.15);
      this.mapGroup.add(barrel);
      const stock = new T.Mesh(new T.BoxGeometry(0.12, 0.28, 0.22),
        new T.MeshLambertMaterial({ color: 0x343a38 }));
      stock.position.set(spec.panelX + sideDir * 0.14, spec.upper ? 4.28 : 1.87, spec.z + 0.12);
      this.mapGroup.add(stock);
      const displayGun = new T.Group();
      const gunMetal = new T.MeshLambertMaterial({ color: 0x252b30 });
      const gunWood = new T.MeshLambertMaterial({ color: spec.index === 2 ? 0x765437 : 0x414a42 });
      const mountY = spec.upper ? 4.68 : 2.35;
      displayGun.position.set(spec.panelX + sideDir * 0.22, mountY, spec.z);
      const receiver = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.62), gunMetal);
      receiver.position.set(0, 0, 0);
      displayGun.add(receiver);
      const displayStock = new T.Mesh(new T.BoxGeometry(0.15, 0.17, 0.42), gunWood);
      displayStock.position.set(0, -0.01, 0.43);
      displayGun.add(displayStock);
      const barrelMesh = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.78, 8), gunMetal);
      barrelMesh.rotation.x = Math.PI / 2;
      barrelMesh.position.set(0, 0, -0.53);
      displayGun.add(barrelMesh);
      if (spec.index === 5) {
        const scope = new T.Mesh(new T.CylinderGeometry(0.075,0.075,0.58,10), gunMetal);
        scope.rotation.x = Math.PI / 2; scope.position.set(0,0.34,0.02); displayGun.add(scope);
        const scopeFoot = new T.Mesh(new T.BoxGeometry(0.10,0.13,0.13),gunMetal); scopeFoot.position.set(0,0.22,0.02); displayGun.add(scopeFoot);
      } else if (spec.index === 2) {
        for (const offset of [-0.09,0.09]) { const tube = new T.Mesh(new T.CylinderGeometry(0.045,0.045,0.82,8),gunMetal); tube.rotation.x=Math.PI/2; tube.position.set(0,0.12,-0.55+offset); displayGun.add(tube); }
      } else if (spec.index === 4) {
        const mag = new T.Mesh(new T.BoxGeometry(0.11,0.35,0.16),gunWood); mag.position.set(0,-0.23,0.02); displayGun.add(mag);
      } else {
        const rail = new T.Mesh(new T.BoxGeometry(0.12,0.055,0.46),gunMetal); rail.position.set(0,0.13,-0.04); displayGun.add(rail);
      }
      displayGun.rotation.y = spec.side === 'west' ? Math.PI / 2 : -Math.PI / 2;
      this.mapGroup.add(displayGun);
      this.wallWeapons.push({ ...spec, mesh: panel.mesh, displayGun });
    }

    this.mysteryBox = { x: ox - 10.5, z: oz + 5.2, price: 950, group: new T.Group() };
    const boxBase = new T.Mesh(new T.BoxGeometry(1.45, 0.92, 0.88), new T.MeshLambertMaterial({ color: 0x35271b }));
    boxBase.position.y = 0.53;
    const boxLid = new T.Mesh(new T.BoxGeometry(1.52, 0.20, 0.94), new T.MeshLambertMaterial({ color: 0x97723c, emissive: 0x251500 }));
    boxLid.position.y = 1.08;
    const boxBand = new T.Mesh(new T.BoxGeometry(1.56, 0.12, 0.98), new T.MeshLambertMaterial({ color: 0xd8aa4f, emissive: 0x3a2105 }));
    boxBand.position.y = 0.9;
    this.mysteryBox.group.add(boxBase, boxLid, boxBand);
    this.mysteryBox.group.position.set(this.mysteryBox.x, 0, this.mysteryBox.z);
    this.mapGroup.add(this.mysteryBox.group);
    const boxLight = new T.PointLight(0x77aaff, 1.2, 8, 2);
    boxLight.position.set(this.mysteryBox.x, 1.55, this.mysteryBox.z);
    this.mapGroup.add(boxLight);

    // Pack station: kill nearby zombies to charge its machine, then spend points to upgrade.
    this.packMachine = { x: ox + 12.5, z: oz - 5.8, y: 3.82, interactionY: 5.5, price: 4000, kills: 0, required: 20, ready: false, mesh: new T.Group() };
    const packBody = new T.Mesh(new T.BoxGeometry(1.35, 1.7, 1.0), new T.MeshLambertMaterial({ color: 0x34434b, metalness: 0.25 }));
    packBody.position.y = 0.95;
    const packTop = new T.Mesh(new T.BoxGeometry(1.42, 0.16, 1.08), new T.MeshLambertMaterial({ color: 0x71a7b5, emissive: 0x132c35 }));
    packTop.position.y = 1.84;
    this.packMachine.mesh.add(packBody, packTop);
    this.packMachine.mesh.position.set(this.packMachine.x, this.packMachine.y || 0, this.packMachine.z);
    this.mapGroup.add(this.packMachine.mesh);

    // Spawn positions sit inside each enclosed corridor, not beyond the map or in the main room.
    this.spawnPoints = this.windows.map(window => ({
      x: window.outside.x + window.outward.x * 3.6,
      z: window.outside.z + window.outward.z * 3.6,
      window
    }));

    this.mapGroup.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { x: ox, y: 1.7, z: oz + 4.2 };
  }

  buildNachtMap() {
    return this.buildWarehouseMap();
  }

  enterNachtMap() {
    return this.enterMap('warehouse');
  }

  enterMap(mapId = 'warehouse') {
    this.clear();
    const spawn = mapId === 'skyline' ? this.buildSkyscraperMap() : this.buildWarehouseMap();
    this.active = true;
    this.wave = 0;
    this.state.points = 500;
    this.state.kills = 0;
    this.attackCooldown = 0;
    this.intermission = 3.5;
    this.queueRemaining = 0;
    this.spawnTimer = 0;
    this.packMachine && (this.packMachine.kills = 0, this.packMachine.ready = false);
    this.setHudVisible(true);
    this.setWaveHud('PREPARE-SE');
    this.updatePointsHud();
    this.onMessage?.(mapId === 'skyline' ? 'COBERTURA DO ARRANHA-CÉU · SEGURE AS ESCADAS' : 'ARMAZÉM · RECONSTRUA AS JANELAS E PREPARE-SE');
    return spawn;
  }

  buildSkyscraperMap() {
    const T = this.THREE;
    this.origin = { x: 1450, z: 1120 };
    const ox = this.origin.x, oz = this.origin.z;
    this.mapGroup = new T.Group();
    this.scene.add(this.mapGroup);
    this.mapColliders = [];
    this.windows = [];
    this.wallWeapons = [];
    this.unlockables = [];
    this.spawnPoints = [];
    this.secondFloorUnlocked = true;
    this.room = { minX: ox - 30, maxX: ox + 30, minZ: oz - 25, maxZ: oz + 25 };
    this.addBox(ox, -0.18, oz, 62, 0.36, 52, 0x454b50, false);
    const wall = 0x555d62;
    this.addWallRun('x', oz - 24, -28, 28, 0, 4.4, 0, 6.2, wall);
    this.addWallRun('x', oz + 24, -28, 28, 0, 4.4, 0, 6.2, wall);
    this.addWallRun('z', ox - 29, -24, 24, 0, 4.4, 0, 6.2, wall);
    this.addWallRun('z', ox + 29, -24, 24, 0, 4.4, 0, 6.2, wall);
    const makeRoofSpawnHall = (axis, sign) => {
      const length = 14, width = 6.2, height = 4.6;
      if (axis === 'x') {
        const cx = ox + sign * 36;
        this.addBox(cx, -0.16, oz, length, 0.32, width, 0x454b50, false);
        for (const zSide of [-1,1]) this.addBox(cx, height/2, oz + zSide*width/2, length, height, 0.35, 0x4a5358, true);
        this.addBox(ox + sign*43, height/2, oz, 0.35, height, width, 0x4a5358, true);
        this.addBox(cx, height + 0.05, oz, length, 0.25, width, 0x30383b, false);
      } else {
        const cz = oz + sign * 31;
        this.addBox(ox, -0.16, cz, width, 0.32, length, 0x454b50, false);
        for (const xSide of [-1,1]) this.addBox(ox + xSide*width/2, height/2, cz, 0.35, height, length, 0x4a5358, true);
        this.addBox(ox, height/2, oz + sign*38, width, height, 0.35, 0x4a5358, true);
        this.addBox(ox, height + 0.05, cz, width, 0.25, length, 0x30383b, false);
      }
    };
    makeRoofSpawnHall('x', -1); makeRoofSpawnHall('x', 1);
    makeRoofSpawnHall('z', -1); makeRoofSpawnHall('z', 1);
    for (const [x,z,sx,sz,h] of [[-24,-18,7,5,5],[-23,17,8,6,4.6],[22,-16,8,7,5.2],[22,16,7,5,4.4],[0,-19,9,4,3.8]]) {
      this.addBox(ox+x,h/2,oz+z,sx,h,sz,0x343d43,true);
      this.addBox(ox+x,h+0.08,oz+z,sx+0.28,0.16,sz+0.28,0x717a7d,false);
    }
    this.addBox(ox - 10, 1.75, oz - 4, 14, 0.22, 16, 0x596166, true);
    for (let i=0;i<7;i++) this.addBox(ox-10, (i+1)*0.266-0.133, oz+7.2-i*1.55, 3.2,0.266,1.56,0x747b7e,true);
    this.addBox(ox + 10, 3.35, oz + 4, 13, 0.22, 15, 0x545e63, true);
    for (let i=0;i<13;i++) this.addBox(ox+10, (i+1)*0.25-0.125, oz+14-i*0.82, 2.8,0.25,0.84,0x737a7d,true);
    this.addBox(ox-10,2.55,oz-12,14,1.15,0.20,0x252e33,true);
    this.addBox(ox+10,4.15,oz-3.5,0.20,1.2,15,0x252e33,true);
    for (const [x,z] of [[-16,-9],[16,-10],[-17,12],[17,11]]) {
      this.addBox(ox+x,0.55,oz+z,2.8,1.1,2.0,0x333b40,true);
      this.addBox(ox+x,1.16,oz+z,3.0,0.12,2.2,0x778186,false);
      for (let j=-1;j<=1;j++) this.addBox(ox+x+j*0.7,1.28,oz+z,0.08,0.12,1.7,0x222a2e,false);
    }
    const helipad = new T.Mesh(new T.RingGeometry(4.8,5.15,32), new T.MeshBasicMaterial({color:0xe3d7a4,side:T.DoubleSide}));
    helipad.rotation.x=-Math.PI/2; helipad.position.set(ox,0.035,oz); this.mapGroup.add(helipad);
    const specs=[
      {index:1,name:'RIFLE',price:1200,x:ox-26.2,z:oz-9,panelX:ox-28.65,side:'west'},
      {index:4,name:'SMG',price:1000,x:ox+26.2,z:oz-9,panelX:ox+28.65,side:'east'},
      {index:2,name:'SHOTGUN',price:1500,x:ox-26.2,z:oz+9,panelX:ox-28.65,side:'west'},
      {index:5,name:'SNIPER',price:2200,x:ox+26.2,z:oz+9,panelX:ox+28.65,side:'east'}
    ];
    for(const spec of specs){
      const panel=this.addBox(spec.panelX,2.0,spec.z,0.14,1.45,2.5,0x222a2d,false);
      const d=spec.side==='west'?1:-1;
      const gun=new T.Group();
      const metal=new T.MeshLambertMaterial({color:0x30383a});
      const stockMat=new T.MeshLambertMaterial({color:0x715336});
      gun.position.set(spec.panelX+d*0.2,2.25,spec.z);
      const recv=new T.Mesh(new T.BoxGeometry(0.16,0.16,0.55),metal); recv.position.set(0,0,0); gun.add(recv);
      const st=new T.Mesh(new T.BoxGeometry(0.15,0.17,0.38),stockMat); st.position.set(0,0,0.38); gun.add(st);
      const bar=new T.Mesh(new T.CylinderGeometry(0.035,0.035,0.76,8),metal); bar.rotation.x=Math.PI/2; bar.position.set(0,0,-0.52); gun.add(bar);
      if(spec.index===5){const scope=new T.Mesh(new T.CylinderGeometry(0.07,0.07,0.52,10),metal);scope.rotation.x=Math.PI/2;scope.position.set(0,0.27,0.02);gun.add(scope);}
      if(spec.index===2){for(const dz of [-0.08,0.08]){const tube=new T.Mesh(new T.CylinderGeometry(0.045,0.045,0.8,8),metal);tube.rotation.x=Math.PI/2;tube.position.set(0,0.1,-0.54+dz);gun.add(tube);}}
      gun.rotation.y=spec.side==='west'?Math.PI/2:-Math.PI/2;
      this.mapGroup.add(gun); this.wallWeapons.push({...spec,mesh:panel.mesh,displayGun:gun});
    }
    this.mysteryBox={x:ox+2,z:oz+7,price:950,group:new T.Group()};
    const mysteryBase=new T.Mesh(new T.BoxGeometry(1.5,0.9,0.95),new T.MeshLambertMaterial({color:0x392a1d})); mysteryBase.position.y=0.52;
    const mysteryTop=new T.Mesh(new T.BoxGeometry(1.58,0.18,1.02),new T.MeshLambertMaterial({color:0x98713c,emissive:0x362007})); mysteryTop.position.y=1.06;
    this.mysteryBox.group.add(mysteryBase,mysteryTop); this.mysteryBox.group.position.set(this.mysteryBox.x,0,this.mysteryBox.z); this.mapGroup.add(this.mysteryBox.group);
    const light=new T.PointLight(0x74aaff,1.4,9); light.position.set(this.mysteryBox.x,1.6,this.mysteryBox.z); this.mapGroup.add(light);
    this.packMachine={x:ox-11,z:oz+2,y:0,interactionY:1.7,price:4000,kills:0,required:20,ready:false,mesh:new T.Group()};
    const machine=new T.Mesh(new T.BoxGeometry(1.5,1.8,1.05),new T.MeshLambertMaterial({color:0x34434b})); machine.position.y=0.9;
    const top=new T.Mesh(new T.BoxGeometry(1.6,0.18,1.15),new T.MeshLambertMaterial({color:0x65b6c4,emissive:0x1b4b50})); top.position.y=1.86;
    this.packMachine.mesh.add(machine,top); this.packMachine.mesh.position.set(this.packMachine.x,this.packMachine.y||0,this.packMachine.z); this.mapGroup.add(this.packMachine.mesh);
    this.spawnPoints=this.windows.map(window=>({x:window.outside.x+window.outward.x*3.4,z:window.outside.z+window.outward.z*3.4,window}));
    for(const [x,z] of [[0,-24],[0,24],[-29,0],[29,0]]){
      const lamp=new T.PointLight(0xffbc78,0.9,18);lamp.position.set(ox+x,5.5,oz+z);this.mapGroup.add(lamp);
    }
    this.mapGroup.traverse(obj=>{if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;}});
    return {x:ox,y:1.7,z:oz+1.5};
  }

  get spawn() {
    return { x: this.origin.x, y: 1.7, z: this.origin.z + 2.5 };
  }

  beginWave() {
    this.wave++;
    this.queueRemaining = 6 + this.wave * 5 + Math.floor(this.wave * this.wave * 0.35);
    this.spawnTimer = 0.35;
    this.intermission = 0;
    this.setWaveHud('A HORDA ESTÁ CHEGANDO');
    this.onMessage?.(`ONDA ${this.wave} · ZUMBIS MAIS FORTES`);
  }

  chooseSpawn() {
    if (!this.spawnPoints.length) return null;
    const window = this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)].window;
    const offset = 2.5 + Math.random() * 2.0;
    const lateral = (Math.random() - 0.5) * 1.1;
    const tangentX = window.axis === 'x' ? 1 : 0;
    const tangentZ = window.axis === 'z' ? 1 : 0;
    return {
      x: window.outside.x + window.outward.x * offset + tangentX * lateral,
      z: window.outside.z + window.outward.z * offset + tangentZ * lateral,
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
    let archetype = 'walker';
    const roll = Math.random();
    if (this.wave >= 6 && roll < 0.11) archetype = 'exploder';
    else if (this.wave >= 3 && roll < 0.27) archetype = 'runner';
    else if (this.wave >= 4 && roll > 0.78) archetype = 'brute';
    else if (this.wave >= 5 && roll > 0.58 && roll <= 0.78) archetype = 'armored';
    const mat = color => new T.MeshLambertMaterial({ color, flatShading: true });
    const bodyMat = mat(archetype === 'brute' ? 0x3a3732 : archetype === 'armored' ? 0x414c50 : archetype === 'exploder' ? 0x526344 : look.shirt);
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
    const eyes = [];
    for (const side of [-1, 1]) {
      const eye = new T.Mesh(new T.SphereGeometry(0.027, 6, 5), eyeMat);
      eye.position.set(side * 0.095, 1.90, -0.216);
      group.add(eye); eyes.push(eye);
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
    if (archetype === 'exploder') {
      const tank = new T.Mesh(new T.SphereGeometry(0.28, 8, 7), new T.MeshLambertMaterial({ color: 0x86a83b, emissive: 0x263d0b }));
      tank.position.set(0, 1.12, 0.30); group.add(tank);
      const valve = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.24, 6), new T.MeshLambertMaterial({ color: 0xb5c36a }));
      valve.position.set(0, 1.43, 0.30); group.add(valve);
    }

    const archetypeScale = archetype === 'brute' ? 1.24 : archetype === 'runner' ? 0.88 : 1;
    group.scale.set(archetypeScale * (0.92 + Math.random() * 0.12), archetypeScale * (0.94 + Math.random() * 0.12), archetypeScale * (0.92 + Math.random() * 0.12));
    group.position.set(x, 0, z);
    this.mapGroup.add(group);
    const waveFactor = Math.max(0, this.wave - 1);
    const baseHp = 82 + waveFactor * 10 + Math.pow(waveFactor, 1.12) * 2.2;
    const archetypeHp = archetype === 'brute' ? 1.75 : archetype === 'runner' ? 0.68 : archetype === 'armored' ? 1.28 : archetype === 'exploder' ? 0.78 : 1;
    const archetypeSpeed = archetype === 'brute' ? 0.72 : archetype === 'runner' ? 1.62 : archetype === 'armored' ? 0.88 : archetype === 'exploder' ? 1.12 : 1;
    const zombie = {
      group, type: archetype, hp: Math.round(baseHp * archetypeHp),
      alive: true,
      speed: (1.48 + Math.min(2.0, this.wave * 0.055) + Math.random() * 0.25) * archetypeSpeed,
      baseSpeed: 1.48 * archetypeSpeed,
      phase: Math.random() * Math.PI * 2,
      attackTimer: 0.25 + Math.random() * 0.7,
      arms, legs, bodyHitbox: body, headHitbox: head,
      window, entered: false, stuckTime: 0, wanderAngle: Math.random() * Math.PI * 2,
      crawler: false, exploded: false, biteDamage: 7 + Math.min(10, this.wave * 0.38) + (archetype === 'brute' ? 3 : 0),
      burnT: 0, burnTick: 0, burnDamage: 0,
      visual: { body, head, jaw, vest, eyes }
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
      zombie.visual.body.position.y = 0.70;
      zombie.visual.vest.position.y = 0.70;
      zombie.visual.head.position.y = 1.03;
      zombie.visual.jaw.position.y = 0.84;
      zombie.visual.eyes?.forEach(eye => { eye.position.y = 1.07; });
      zombie.group.rotation.x = 0;
      zombie.legs.forEach(leg => {
        if (!leg.detached) {
          leg.group.position.y = 0.28;
          leg.group.position.z = 0.24;
          leg.group.rotation.x = 1.42;
          leg.hitbox.position.y = -0.30;
        }
      });
      zombie.arms.forEach((arm, i) => {
        if (!arm.detached) {
          arm.group.position.y = 0.86;
          arm.group.rotation.x = -1.05;
          arm.group.rotation.z = i === 0 ? -0.10 : 0.10;
        }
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
    if (this.packMachine && !this.packMachine.ready) {
      const nearby = Math.hypot(zombie.group.position.x - this.packMachine.x, zombie.group.position.z - this.packMachine.z) <= 13;
      if (nearby) {
        this.packMachine.kills = Math.min(this.packMachine.required, this.packMachine.kills + 1);
        if (this.packMachine.kills >= this.packMachine.required) {
          this.packMachine.ready = true;
          this.onMessage?.('PACK-A-PUNCH DISPONÍVEL · 4.000 PONTOS');
        }
      }
    }
    this.updatePointsHud();
  }

  ignite(zombie, damagePerSecond = 10) {
    if (!zombie || !zombie.alive) return;
    zombie.burnT = Math.max(zombie.burnT || 0, 3.2);
    zombie.burnTick = Math.min(zombie.burnTick || 0, 0.08);
    zombie.burnDamage = Math.max(zombie.burnDamage || 0, damagePerSecond);
    if (!zombie.fireVisual) {
      const T = this.THREE;
      const flameMat = new T.MeshBasicMaterial({ color: 0xff7424, transparent: true, opacity: 0.82 });
      const flameGroup = new T.Group();
      for (let i = 0; i < 3; i++) {
        const flame = new T.Mesh(new T.ConeGeometry(0.12 + i * 0.025, 0.48 + i * 0.08, 5), flameMat);
        flame.position.set((i - 1) * 0.2, 1.45 + (i % 2) * 0.16, 0.08);
        flame.rotation.z = (i - 1) * 0.22;
        flameGroup.add(flame);
      }
      zombie.group.add(flameGroup);
      zombie.fireVisual = flameGroup;
    }
  }

  igniteArea(x, z, radius, damagePerSecond = 10) {
    for (const zombie of this.list) {
      if (!zombie.alive) continue;
      if (Math.hypot(zombie.group.position.x - x, zombie.group.position.z - z) <= radius) this.ignite(zombie, damagePerSecond);
    }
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

  moveZombieAlongPath(zombie, target, dt, options = {}) {
    const pos = zombie.group.position;
    zombie.routeTimer = Math.max(0, (zombie.routeTimer || 0) - dt);
    const goalShift = zombie.routeGoal ? Math.hypot(target.x - zombie.routeGoal.x, target.z - zombie.routeGoal.z) : Infinity;
    if (!zombie.navRoute || zombie.routeTimer <= 0 || goalShift > 2.4 || zombie.stuckTime > 0.38) {
      zombie.navRoute = AIPathing.findPath(pos, target, this.colliders, options);
      zombie.navIndex = zombie.navRoute && zombie.navRoute.length > 1 ? 1 : 0;
      zombie.routeGoal = { x: target.x, z: target.z };
      zombie.routeTimer = 0.75;
      if (zombie.navRoute) zombie.stuckTime = 0;
    }
    const route = zombie.navRoute;
    let waypoint = target;
    if (route && route.length > 1) {
      while (zombie.navIndex < route.length - 1 && Math.hypot(route[zombie.navIndex].x - pos.x, route[zombie.navIndex].z - pos.z) < 0.82) zombie.navIndex++;
      waypoint = route[Math.min(zombie.navIndex, route.length - 1)] || target;
    }
    const direction = AIPathing.steer(pos, waypoint, this.colliders, options);
    const moved = AIPathing.move(pos, direction.x * zombie.speed * dt, direction.z * zombie.speed * dt,
      this.colliders, { ...options, maxStep: 0.10, side: Math.sign(zombie.wanderAngle) || 1 });
    zombie.stuckTime = moved ? Math.max(0, zombie.stuckTime - dt * 1.8) : zombie.stuckTime + dt;
    if (zombie.stuckTime > 0.38) zombie.routeTimer = 0;
    return moved;
  }

  moveZombie(zombie, playerPosition, dt) {
    const pos = zombie.group.position;
    if (!zombie.entered) {
      const w = zombie.window || this.windows.find(win => !win.broken) || this.windows[0];
      if (w && !w.broken) {
        const distance = Math.hypot(w.outside.x - pos.x, w.outside.z - pos.z);
        if (distance > 1.15) {
          this.moveZombieAlongPath(zombie, w.outside, dt, { radius: 0.3, height: 1.85, bounds: { minX: this.origin.x - 34, maxX: this.origin.x + 34, minZ: this.origin.z - 34, maxZ: this.origin.z + 34 } });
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
        this.moveZombieAlongPath(zombie, entry, dt, { radius: 0.3, height: 1.8, bounds: { minX: this.origin.x - 30, maxX: this.origin.x + 30, minZ: this.origin.z - 30, maxZ: this.origin.z + 30 } });
        if (Math.hypot(pos.x - entry.x, pos.z - entry.z) < 1.25) zombie.entered = true;
      }
    } else {
      const dx = playerPosition.x - pos.x;
      const dz = playerPosition.z - pos.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 1.35) {
        this.moveZombieAlongPath(zombie, playerPosition, dt, { radius: 0.3, height: 1.8, bounds: { minX: this.origin.x - 28, maxX: this.origin.x + 28, minZ: this.origin.z - 28, maxZ: this.origin.z + 28 } });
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
    zombie.group.rotation.y = Math.atan2(pos.x - targetX, pos.z - targetZ);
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
      const vertical = Math.abs(position.y - 1.7);
      if (d < bestD && vertical < 2.1 && (window.hp < window.maxHp || window.broken)) {
        best = { type: 'window', object: window, distance: d };
        bestD = d;
      }
    }
    for (const buy of this.wallWeapons) {
      const d = Math.hypot(position.x - buy.x, position.z - buy.z);
      const targetY = buy.upper ? 5.25 : 1.7;
      if (d < bestD && Math.abs(position.y - targetY) < 2.2) {
        best = { type: 'weapon', object: buy, distance: d };
        bestD = d;
      }
    }
    for (const unlock of this.unlockables) {
      if (unlock.unlocked) continue;
      const d = Math.hypot(position.x - unlock.x, position.z - unlock.z);
      if (d < bestD && Math.abs(position.y - 1.7) < 2.0) {
        best = { type: 'unlock', object: unlock, distance: d };
        bestD = d;
      }
    }
    if (this.mysteryBox) {
      const d = Math.hypot(position.x - this.mysteryBox.x, position.z - this.mysteryBox.z);
      if (d < bestD && Math.abs(position.y - 1.7) < 2.2) {
        best = { type: 'mystery', object: this.mysteryBox, distance: d };
        bestD = d;
      }
    }
    if (this.packMachine) {
      const d = Math.hypot(position.x - this.packMachine.x, position.z - this.packMachine.z);
      if (d < bestD && Math.abs(position.y - (this.packMachine.interactionY || 1.7)) < 2.2) {
        best = { type: 'pack', object: this.packMachine, distance: d };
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
    else if (found.type === 'unlock') this.beginInteractHud(`E · DESTRUIR CAIXAS · LIBERAR ${found.object.name} · ${found.object.price} PONTOS`);
    else if (found.type === 'mystery') this.beginInteractHud(`E · CAIXA MISTERIOSA · ${found.object.price} PONTOS`);
    else if (found.type === 'pack') this.beginInteractHud(found.object.ready ? `E · PACK-A-PUNCH · ${found.object.price} PONTOS` : `PACK-A-PUNCH · ${found.object.kills}/${found.object.required} ABATES PRÓXIMOS`);
    else {
      const owned = this._weaponRef?.allowed?.has(found.object.index);
      this.beginInteractHud(owned ? `E · COMPRAR MUNIÇÃO · ${found.object.ammoPrice || 500} PONTOS` : `E · COMPRAR ${found.object.name} · ${found.object.price} PONTOS`);
    }
    return found;
  }

  interact(position, weapon) {
    if (!this.active) return false;
    this._weaponRef = weapon;

    const found = this.findInteraction(position);
    if (!found) return false;
    if (found.type === 'window') {
      const w = found.object;
      const repairReward = 50;
      w.hp = Math.min(w.maxHp, w.hp + 52);
      this.state.points = (this.state.points || 0) + repairReward;
      if (!w.collider || w.broken) this.makeWindowBoards(w);
      w.broken = false;
      w.boardGroup.visible = true;
      if (!this.colliders.includes(w.collider)) {
        this.colliders.push(w.collider);
        if (!this.mapColliders.includes(w.collider)) this.mapColliders.push(w.collider);
      }
      this.onMessage?.(`BARRICADA RECONSTRUÍDA · +${repairReward} PONTOS`);
    } else if (found.type === 'unlock') {
      const unlock = found.object;
      if ((this.state.points || 0) < unlock.price) {
        this.onMessage?.('PONTOS INSUFICIENTES');
        return true;
      }
      this.state.points -= unlock.price;
      unlock.unlocked = true;
      this.secondFloorUnlocked = true;
      for (const item of unlock.items || []) {
        item.mesh.visible = false;
        const index = this.colliders.indexOf(item.collider);
        if (index >= 0) this.colliders.splice(index, 1);
        const mapIndex = this.mapColliders.indexOf(item.collider);
        if (mapIndex >= 0) this.mapColliders.splice(mapIndex, 1);
      }
      this.onMessage?.('SEGUNDO PISO LIBERADO');
    } else if (found.type === 'mystery') {
      const box = found.object;
      if ((this.state.points || 0) < box.price) { this.onMessage?.('PONTOS INSUFICIENTES'); return true; }
      if (weapon?.swapCooldownT > 0.01) { this.onMessage?.('AGUARDE A TROCA DE ARMA'); return true; }
      this.state.points -= box.price;
      const prize = [9, 10, 11, 12][Math.floor(Math.random() * 4)];
      if (weapon) {
        weapon.allowed ||= new Set([0]);
        weapon.allowed.add(prize);
        const preset = weapon.presets[prize];
        weapon.state[prize] = { ammo: preset.mag, reloadT: 0, shotgunReloading: false };
        weapon.reserveAmmo[prize] = preset.mag * 4;
        if (preset.secondary) weapon.setTacticalSecondary?.(prize);
        else weapon.setTacticalPrimary?.(prize);
        weapon.cancelReload?.();
        weapon.select(prize);
        weapon.ammo = preset.mag;
        weapon.refreshHotbar?.();
        weapon.updateLabel?.();
      }
      this.onMessage?.(`CAIXA MISTERIOSA · ${weapon?.presets?.[prize]?.name || 'ARMA'}`);
    } else if (found.type === 'pack') {
      const pack = found.object;
      if (!pack.ready) { this.onMessage?.(`PACK-A-PUNCH CARREGANDO · ${pack.kills}/${pack.required}`); return true; }
      if ((this.state.points || 0) < pack.price) { this.onMessage?.('PONTOS INSUFICIENTES'); return true; }
      const index = weapon?.index;
      const preset = weapon?.presets?.[index];
      if (!preset || preset.throwable) { this.onMessage?.('EQUIPE UMA ARMA PARA APRIMORAR'); return true; }
      this.state.points -= pack.price;
      weapon.upgradeLevels ||= Array(weapon.presets.length).fill(0);
      weapon.upgradeLevels[index] = (weapon.upgradeLevels[index] || 0) + 1;
      weapon.state[index].ammo = preset.mag;
      weapon.state[index].reloadT = 0;
      weapon.ammo = preset.mag;
      weapon.reloadT = 0;
      weapon.reserveAmmo[index] = Math.max(weapon.reserveAmmo[index] || 0, preset.mag * 4);
      pack.ready = false; pack.kills = 0;
      this.onMessage?.(`${preset.name} APRIMORADA · DANO +65%`);
      weapon.updateLabel?.(); weapon.refreshHotbar?.();
    } else {
      const buy = found.object;
      const preset = weapon?.presets?.[buy.index];
      if (!preset) return true;
      const owned = weapon.allowed?.has(buy.index);
      const price = owned ? (buy.ammoPrice || 500) : buy.price;
      if ((this.state.points || 0) < price) { this.onMessage?.('PONTOS INSUFICIENTES'); return true; }
      if (weapon && weapon.swapCooldownT > 0.01) { this.onMessage?.('AGUARDE A TROCA DE ARMA'); return true; }
      this.state.points -= price;
      if (owned) {
        const cap = preset.mag * Math.max(3, preset.reserve || 4);
        weapon.reserveAmmo[buy.index] = cap;
        weapon.state[buy.index].ammo = preset.mag;
        weapon.state[buy.index].reloadT = 0;
        if (weapon.index === buy.index) { weapon.ammo = preset.mag; weapon.reloadT = 0; }
        this.onMessage?.(`${buy.name} · MUNIÇÃO REABASTECIDA`);
      } else if (weapon) {
        weapon.allowed ||= new Set([0]);
        weapon.allowed.add(buy.index);
        weapon.state[buy.index] = { ammo: preset.mag, reloadT: 0, shotgunReloading: false };
        weapon.reserveAmmo[buy.index] = preset.mag * 4;
        weapon.cancelReload?.();
        if (preset.secondary) weapon.setTacticalSecondary?.(buy.index);
        else weapon.setTacticalPrimary?.(buy.index);
        weapon.select(buy.index);
        weapon.ammo = preset.mag;
        weapon.refreshHotbar?.();
        weapon.updateLabel?.();
        this.onMessage?.(`${buy.name} COMPRADO`);
      }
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
      const aliveCap = Math.min(this.maxZombies + 10, 8 + this.wave * 2);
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
      if (zombie.burnT > 0) {
        zombie.burnT -= dt;
        if (zombie.burnT <= 0 && zombie.fireVisual) { zombie.group.remove(zombie.fireVisual); zombie.fireVisual.traverse(o => { o.geometry?.dispose?.(); }); zombie.fireVisual.children.forEach(o => o.material?.dispose?.()); zombie.fireVisual = null; }
        if (zombie.fireVisual) { zombie.fireVisual.rotation.y += dt * 2.8; zombie.fireVisual.scale.y = 0.9 + Math.sin(performance.now() * 0.018) * 0.14; }
        zombie.burnTick -= dt;
        if (zombie.burnTick <= 0) {
          zombie.burnTick = 0.35;
          zombie.hp -= zombie.burnDamage * 0.35;
          if (zombie.hp <= 0) this.kill(zombie);
        }
        if (!zombie.alive) continue;
      }
      const distance = this.moveZombie(zombie, playerPosition, dt);
      if (zombie.type === 'exploder' && zombie.entered && distance <= 2.65 && !zombie.exploded) {
        zombie.exploded = true;
        this.state.hp = Math.max(0, this.state.hp - (22 + this.wave * 1.1));
        this.onMessage?.('ZUMBI EXPLOSIVO DETONOU');
        this.kill(zombie);
        if (this.state.hp <= 0) this.onPlayerDeath?.();
        continue;
      }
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
    this.mysteryBox = null;
    this.packMachine = null;
    this.packProgress = 0;
    this.unlockables = [];
    this.stairSteps = [];
    this.secondFloorUnlocked = false;
    this.spawnPoints = [];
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
