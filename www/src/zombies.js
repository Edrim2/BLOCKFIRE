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
    this.powerups = [];
    this.powerupPool = [];
    this.powerupAssets = null;
    this.powerupsCompiled = false;
    this.renderer = null;
    this.camera = null;
    this.doublePointsT = 0;
    this.fireSaleT = 0;
    this.powerupHud = null;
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
        #zombie-powerup-hud{position:fixed;top:112px;left:50%;transform:translateX(-50%);z-index:8;display:none;
          color:#ffe69b;background:#181309df;border:1px solid #c99b30;padding:6px 12px;border-radius:4px;
          font:900 11px system-ui,Arial,sans-serif;letter-spacing:1px;text-shadow:0 1px 3px #000;pointer-events:none}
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
    this.powerupHud = document.querySelector('#zombie-powerup-hud') || document.createElement('div');
    this.powerupHud.id = 'zombie-powerup-hud';
    for (const node of [this.hud, this.pointsHud, this.interactHud, this.powerupHud]) {
      if (!node.parentElement) document.body.appendChild(node);
    }
  }

  setHudVisible(visible) {
    for (const el of [this.hud, this.pointsHud]) el.style.display = visible ? 'block' : 'none';
    this.interactHud.style.display = 'none';
    if (!visible && this.powerupHud) this.powerupHud.style.display = 'none';
  }

  setWaveHud(subtitle = '') {
    if (!this.hud) return;
    this.hud.innerHTML = `ONDA ${this.wave}<small>${subtitle || `${this.list.filter(z => z.alive).length} RESTANTES`}</small>`;
  }

  updatePointsHud() {
    if (this.pointsHud) this.pointsHud.textContent = `${Math.max(0, this.state.points || 0).toLocaleString('pt-BR')} PONTOS`;
  }


  addPoints(amount) {
    const base = Math.max(0, Math.floor(Number(amount) || 0));
    const total = this.doublePointsT > 0 ? base * 2 : base;
    this.state.points = (this.state.points || 0) + total;
    this.updatePointsHud();
    return total;
  }

  getMysteryBoxPrice() {
    const base = this.mysteryBox?.basePrice ?? this.mysteryBox?.price ?? 950;
    return this.fireSaleT > 0 ? Math.max(1, Math.round(base * 0.7)) : base;
  }

  getPowerupAssets() {
    if (this.powerupAssets) return this.powerupAssets;
    const T = this.THREE;
    this.powerupAssets = {
      geometry: {
        box: new T.BoxGeometry(1, 1, 1),
        orb: new T.SphereGeometry(0.58, 12, 8),
        core: new T.SphereGeometry(0.43, 10, 7),
        skull: new T.SphereGeometry(0.23, 9, 7),
        eye: new T.SphereGeometry(0.055, 6, 5),
        ring: new T.TorusGeometry(0.64, 0.035, 5, 16),
        bagHandle: new T.TorusGeometry(0.14, 0.035, 5, 10, Math.PI)
      },
      material: {
        gold: new T.MeshBasicMaterial({ color: 0xffe58a }),
        dark: new T.MeshBasicMaterial({ color: 0x4a3512 }),
        accent: new T.MeshBasicMaterial({ color: 0xffbd32 }),
        orb: new T.MeshBasicMaterial({ color: 0xffd52e, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending }),
        core: new T.MeshBasicMaterial({ color: 0xffc928, transparent: true, opacity: 0.11, depthWrite: false }),
        ring: new T.MeshBasicMaterial({ color: 0xffdf63, transparent: true, opacity: 0.68 })
      }
    };
    return this.powerupAssets;
  }

  makePowerupIcon(group, type) {
    const A = this.getPowerupAssets();
    const addBox = (material, x, y, z, sx, sy, sz) => {
      const mesh = new this.THREE.Mesh(A.geometry.box, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      group.add(mesh);
      return mesh;
    };
    const { gold, dark, accent } = A.material;
    if (type === 'maxAmmo') {
      addBox(accent, 0, 0, 0, 0.52, 0.42, 0.36);
      addBox(gold, 0, 0.23, 0, 0.56, 0.08, 0.40);
      addBox(dark, -0.13, 0.03, 0.19, 0.06, 0.16, 0.02);
      addBox(dark, 0.13, 0.03, 0.19, 0.06, 0.16, 0.02);
      addBox(dark, 0, -0.07, 0.19, 0.25, 0.045, 0.02);
    } else if (type === 'instaKill') {
      const skull = new this.THREE.Mesh(A.geometry.skull, gold);
      skull.scale.set(1, 0.9, 0.75); skull.position.y = 0.06; group.add(skull);
      addBox(gold, 0, -0.20, 0, 0.25, 0.15, 0.22);
      for (const x of [-0.09, 0.09]) {
        const eye = new this.THREE.Mesh(A.geometry.eye, dark);
        eye.position.set(x, 0.08, 0.16); group.add(eye);
      }
      addBox(dark, 0, -0.19, 0.12, 0.14, 0.035, 0.035);
    } else if (type === 'doublePoints') {
      addBox(gold, 0, 0.22, 0, 0.42, 0.075, 0.10);
      addBox(gold, 0.18, 0.10, 0, 0.075, 0.22, 0.10);
      addBox(gold, 0, 0, 0, 0.42, 0.075, 0.10);
      addBox(gold, -0.18, -0.12, 0, 0.075, 0.22, 0.10);
      addBox(gold, 0, -0.23, 0, 0.42, 0.075, 0.10);
    } else if (type === 'fireSale') {
      addBox(accent, 0, -0.02, 0, 0.42, 0.50, 0.28);
      addBox(gold, 0, 0.21, 0.02, 0.48, 0.08, 0.32);
      const handle = new this.THREE.Mesh(A.geometry.bagHandle, gold);
      handle.position.set(0, 0.25, 0); handle.rotation.z = Math.PI; group.add(handle);
      addBox(dark, 0, -0.05, 0.15, 0.18, 0.15, 0.025);
    }
  }

  preparePowerupPool() {
    if (!this.mapGroup) return;
    const T = this.THREE;
    const A = this.getPowerupAssets();
    this.powerupPool = [];
    // Build all possible drops before the first wave. Death events only move and
    // show an existing object; they do not allocate meshes, materials or lights.
    for (const type of ['maxAmmo', 'instaKill', 'doublePoints', 'fireSale']) {
      for (let copy = 0; copy < 2; copy++) {
        const group = new T.Group();
        group.userData.powerupType = type;
        const orb = new T.Mesh(A.geometry.orb, A.material.orb);
        const core = new T.Mesh(A.geometry.core, A.material.core);
        const icon = new T.Group();
        this.makePowerupIcon(icon, type);
        icon.position.y = 0.03;
        const ring = new T.Mesh(A.geometry.ring, A.material.ring);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.46;
        group.add(orb, core, icon, ring);
        group.visible = false;
        group.position.set(0, -1000, 0);
        this.mapGroup.add(group);
        this.powerupPool.push({ type, group });
      }
    }
    // Compile the tiny MeshBasic power-up materials before the first zombie can
    // drop one. This moves shader setup to map loading instead of a kill event.
    if (!this.powerupsCompiled && this.renderer?.compile && this.camera) {
      const warmScene = new T.Scene();
      try {
        for (const entry of this.powerupPool) {
          entry.group.visible = true;
          warmScene.add(entry.group);
        }
        this.renderer.compile(warmScene, this.camera);
        this.powerupsCompiled = true;
      } catch (error) {
        console.warn('Zombies: power-up shader warmup skipped', error);
      } finally {
        for (const entry of this.powerupPool) {
          entry.group.visible = false;
          entry.group.position.set(0, -1000, 0);
          this.mapGroup.add(entry.group);
        }
      }
    }
  }

  spawnPowerup(x, y, z) {
    if (!this.mapGroup || this.powerups.length >= 4 || Math.random() > 0.17) return null;
    const types = ['maxAmmo', 'instaKill', 'doublePoints', 'fireSale'];
    const type = types[Math.floor(Math.random() * types.length)];
    // Reuse a prebuilt shell of the selected type. If both shells are currently
    // active, simply skip this cosmetic drop rather than allocating during combat.
    const poolIndex = this.powerupPool.findIndex(entry => entry.type === type);
    if (poolIndex < 0) return null;
    const [{ group }] = this.powerupPool.splice(poolIndex, 1);
    group.visible = true;
    group.position.set(x, Math.max(0.75, y || 0.75), z);
    group.rotation.set(0, 0, 0);
    const drop = { type, group, baseY: group.position.y, ttl: 20 + Math.random() * 15, phase: Math.random() * Math.PI * 2 };
    this.powerups.push(drop);
    return drop;
  }

  removePowerup(drop) {
    const i = this.powerups.indexOf(drop);
    if (i >= 0) this.powerups.splice(i, 1);
    if (!drop?.group) return;
    // Keep the complete model hidden and ready for immediate reuse.
    drop.group.visible = false;
    drop.group.position.set(0, -1000, 0);
    drop.group.rotation.set(0, 0, 0);
    if (this.mapGroup && drop.group.parent === this.mapGroup && this.powerupPool.length < 8) {
      this.powerupPool.push({ type: drop.type, group: drop.group });
    }
  }

  applyPowerup(type) {
    const weapon = this._weaponRef;
    if (type === 'maxAmmo') {
      const owned = weapon?.allowed ? [...weapon.allowed] : weapon?.presets?.map((_, i) => i) || [];
      for (const index of owned) {
        const preset = weapon?.presets?.[index];
        if (!preset) continue;
        weapon.state[index] ||= { ammo: preset.mag, reloadT: 0, shotgunReloading: false };
        weapon.state[index].ammo = preset.mag;
        weapon.state[index].reloadT = 0;
        weapon.state[index].shotgunReloading = false;
        weapon.reserveAmmo[index] = preset.mag * Math.max(3, preset.reserve || 4);
        if (weapon.index === index) { weapon.ammo = preset.mag; weapon.reloadT = 0; weapon.shotgunReloading = false; }
      }
      weapon?.refreshHotbar?.();
      weapon?.updateLabel?.();
      this.onMessage?.('MAX AMMO · MUNIÇÃO RESTAURADA');
    } else if (type === 'instaKill') {
      const targets = this.list.filter(z => z.alive);
      for (const zombie of targets) this.kill(zombie, { suppressDrop: true });
      this.onMessage?.(`INSTA-KILL · ${targets.length} ZUMBIS ELIMINADOS`);
    } else if (type === 'doublePoints') {
      this.doublePointsT = 20 + Math.random() * 15;
      this.onMessage?.('DOUBLE POINTS · PONTOS EM DOBRO');
    } else if (type === 'fireSale') {
      this.fireSaleT = 20 + Math.random() * 15;
      this.onMessage?.('FIRE SALE · CAIXA MISTERIOSA COM 30% DE DESCONTO');
    }
  }

  updatePowerups(dt, playerPosition) {
    this.doublePointsT = Math.max(0, this.doublePointsT - dt);
    this.fireSaleT = Math.max(0, this.fireSaleT - dt);
    const active = [];
    if (this.doublePointsT > 0) active.push(`DOUBLE POINTS ${Math.ceil(this.doublePointsT)}s`);
    if (this.fireSaleT > 0) active.push(`FIRE SALE ${Math.ceil(this.fireSaleT)}s`);
    if (this.powerupHud) {
      this.powerupHud.textContent = active.join('  ·  ');
      this.powerupHud.style.display = active.length ? 'block' : 'none';
    }
    for (const drop of [...this.powerups]) {
      drop.ttl -= dt;
      drop.phase += dt * 2.1;
      drop.group.position.y = drop.baseY + Math.sin(drop.phase) * 0.16;
      drop.group.rotation.y += dt * 0.9;
      if (drop.ttl <= 0) { this.removePowerup(drop); continue; }
      if (playerPosition) {
        const dx = playerPosition.x - drop.group.position.x;
        const dz = playerPosition.z - drop.group.position.z;
        const dy = (playerPosition.y || 0) - drop.group.position.y;
        if (dx * dx + dz * dz < 2.35 * 2.35 && Math.abs(dy) < 2.6) {
          this.applyPowerup(drop.type);
          this.removePowerup(drop);
        }
      }
    }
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
    // start/end/windowCenter are local map offsets; convert them once to world coordinates.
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

    // Sill and lintel remain in place after the boards are destroyed.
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

    // One continuous floor slab under the warehouse and all four feeder corridors.
    // Separate coplanar floor panels caused visible z-fighting at every corridor junction.
    this.addBox(ox, -0.16, oz, 82, 0.32, 74, 0x43494a, false);

    const wall = 0x545b5c;
    const wallDark = 0x3b4245;
    const beam = 0x252d31;
    const floorStripe = 0x77766d;
    const windowWidth = 4.2;
    const mainHeight = 7.4;

    // Main warehouse shell. Each side has one barricaded opening aligned to a service hall.
    this.addWallRun('x', oz - 17, -21, 21, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('x', oz + 17, -21, 21, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('z', ox - 21, -17, 17, 0, windowWidth, 0, mainHeight, wall);
    this.addWallRun('z', ox + 21, -17, 17, 0, windowWidth, 0, mainHeight, wall);

    // The industrial roof is a single piece, avoiding stacked coplanar roof panels.
    this.addBox(ox, 7.58, oz, 42.5, 0.36, 34.5, 0x30383b, false);
    for (let x = -18; x <= 18; x += 6) {
      this.addBox(ox + x, 7.22, oz, 0.24, 0.42, 34, beam, false);
    }
    for (let z = -14; z <= 14; z += 7) {
      this.addBox(ox, 7.14, oz + z, 42, 0.18, 0.20, 0x465054, false);
    }

    // Steel columns, wall ribs and restrained floor markings add warehouse structure without clutter.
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

    // Four enclosed feeder hallways. Zombies spawn inside them and can only reach
    // the player by walking to and breaking the boarded opening at the inner end.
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

    // Four wall-mounted amber wayfinding plates above the boarded entrances.
    const signMat = new T.MeshLambertMaterial({ color: 0x9a7136, emissive: 0x231707 });
    for (const [x, z, sx, sz] of [
      [0, -16.72, 2.0, 0.12], [0, 16.72, 2.0, 0.12],
      [-20.72, 0, 0.12, 2.0], [20.72, 0, 0.12, 2.0]
    ]) {
      const sign = new T.Mesh(new T.BoxGeometry(sx, 0.48, sz), signMat);
      sign.position.set(ox + x, 3.18, oz + z);
      this.mapGroup.add(sign);
    }

    // Second floor: a proper mezzanine above the eastern storage bay.
    this.addBox(ox + 12.7, 3.70, oz - 4.2, 14.5, 0.20, 13.0, 0x555c5d, true);
    // Non-overlapping 45 cm stair blocks: each tread meets the next without
    // intersecting it, preventing the old stacked-box z-fighting.
    this.stairSteps = [];
    const stairRise = 0.45;
    for (let i = 0; i < 8; i++) {
      const top = (i + 1) * stairRise;
      const step = this.addBox(ox + 12.7, top - stairRise / 2, oz + 9.8 - i * 1.05,
        3.25, stairRise, 1.04, i % 2 ? 0x666a68 : 0x77766d, true);
      this.stairSteps.push(step);
    }
    // Mezzanine rails and a compact upper storage room.
    this.addBox(ox + 12.7, 4.28, oz - 10.45, 14.5, 1.15, 0.22, beam, true);
    this.addBox(ox + 19.75, 4.28, oz - 4.2, 0.22, 1.15, 13.0, beam, true);
    this.addBox(ox + 12.7, 7.1, oz - 4.2, 14.5, 0.18, 13.0, beam, false);
    this.addBox(ox + 6.0, 2.7, oz - 4.2, 0.24, 5.4, 13.0, wallDark, true);

    // The stair approach stays free of invisible collision planes so the eastern
    // zombie feeder can reach its own window. A visible, full-width crate barricade
    // is placed at the foot of the staircase instead of sealing the whole corridor.

    // Crates are physically blocking the first stair tread until bought and cleared.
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
      // Markings are children of the crate group, so they disappear with the purchased debris.
      this.addBox(ox + x, y + sy * 0.2, oz + z - sz / 2 - 0.012,
        sx * 0.76, 0.07, 0.025, 0x3c3021, false, { parent: crateGroup });
      crateSet.push({ mesh: crateGroup, collider: item.collider });
    }
    // A visible timber barricade closes the stair mouth; its footprint is limited
    // to the steps, leaving the nearby zombie spawn corridor unobstructed.
    const stairBarricade = new T.Group();
    this.mapGroup.add(stairBarricade);
    const gateBase = this.addBox(ox + 12.7, 1.30, oz + 9.55, 3.8, 2.6, 0.42, 0x60472e, true, { parent: stairBarricade });
    for (const y of [0.55, 1.2, 1.85, 2.45]) {
      this.addBox(ox + 12.7, y, oz + 9.28, 3.75, 0.10, 0.10, 0x96704a, false, { parent: stairBarricade });
    }
    crateSet.push({ mesh: stairBarricade, collider: gateBase.collider });
    this.unlockables.push({
      type: 'stairs', name: 'SEGUNDO PISO', price: 1800,
      x: ox + 12.7, z: oz + 12.0, items: crateSet
    });

    // Interior lighting is deliberately warm and local; no exterior daylight leaks through the roof.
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

    // Wall-buy locations are on the first-floor walls and on the mezzanine.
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
      // A compact, recognizable gun silhouette is mounted above the placard.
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
      // On an east-facing wall the player's left runs toward +Z; west/loft walls use -Z.
      displayGun.rotation.y = spec.side === 'east' ? Math.PI : 0;
      this.mapGroup.add(displayGun);
      this.wallWeapons.push({ ...spec, mesh: panel.mesh, displayGun });
    }

    // The mystery box is the only source of the four special Zombies weapons.
    this.mysteryBox = { x: ox - 10.5, z: oz + 5.2, price: 950, group: new T.Group() };
    const boxBase = new T.Mesh(new T.BoxGeometry(1.45, 0.92, 0.88), new T.MeshLambertMaterial({ color: 0x35271b }));
    boxBase.position.y = 0.53;
    const boxLid = new T.Mesh(new T.BoxGeometry(1.52, 0.20, 0.94), new T.MeshLambertMaterial({ color: 0x97723c, emissive: 0x251500 }));
    boxLid.position.y = 1.08;
    const boxBand = new T.Mesh(new T.BoxGeometry(1.56, 0.12, 0.98), new T.MeshLambertMaterial({ color: 0xd8aa4f, emissive: 0x3a2105 }));
    boxBand.position.y = 0.9;
    this.mysteryBox.group.add(boxBase, boxLid, boxBand);
    const boxFrameMat = new T.MeshLambertMaterial({ color: 0x4a3927 });
    const boxGlowMat = new T.MeshBasicMaterial({ color: 0x77baff });
    for (const x of [-0.70, 0.70]) for (const z of [-0.42, 0.42]) {
      const corner = new T.Mesh(new T.BoxGeometry(0.075, 0.96, 0.075), boxFrameMat);
      corner.position.set(x, 0.54, z); this.mysteryBox.group.add(corner);
    }
    const frontPlate = new T.Mesh(new T.BoxGeometry(0.72, 0.32, 0.045), boxFrameMat);
    frontPlate.position.set(0, 0.62, 0.47); this.mysteryBox.group.add(frontPlate);
    for (let i = 0; i < 4; i++) {
      const rune = new T.Mesh(new T.BoxGeometry(0.075, 0.075, 0.035), boxGlowMat);
      rune.position.set(-0.22 + i * 0.145, 0.63, 0.50); this.mysteryBox.group.add(rune);
    }
    const lidGem = new T.Mesh(new T.OctahedronGeometry(0.14, 0), boxGlowMat);
    lidGem.position.set(0, 1.22, 0); this.mysteryBox.group.add(lidGem);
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
    const papDark = new T.MeshLambertMaterial({ color: 0x172226 });
    const papGlow = new T.MeshBasicMaterial({ color: 0x4fe0d3 });
    const papFace = new T.Mesh(new T.BoxGeometry(0.86, 0.54, 0.045), papDark);
    papFace.position.set(0, 1.03, 0.515); this.packMachine.mesh.add(papFace);
    for (let i = 0; i < 5; i++) {
      const vent = new T.Mesh(new T.BoxGeometry(0.66, 0.035, 0.03), papGlow);
      vent.position.set(0, 1.12 - i * 0.105, 0.55); this.packMachine.mesh.add(vent);
    }
    for (const x of [-0.58, 0.58]) {
      const brace = new T.Mesh(new T.BoxGeometry(0.10, 1.76, 0.10), papDark);
      brace.position.set(x, 0.94, 0.36); this.packMachine.mesh.add(brace);
    }
    const papLamp = new T.PointLight(0x53d8cc, 0.9, 5, 2);
    papLamp.position.set(0, 2.02, 0); this.packMachine.mesh.add(papLamp);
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

  createWorkshopPreviewGroup(mapId = 'warehouse') {
    this.workshopPreviewCache ||= new Map();
    const key = mapId === 'barn' || mapId === 'skyline' ? 'barn' : 'warehouse';
    if (this.workshopPreviewCache.has(key)) return this.workshopPreviewCache.get(key);
    const fields = ['scene','colliders','mapGroup','mapColliders','windows','wallWeapons','mysteryBox','packMachine','packProgress','unlockables','spawnPoints','secondFloorUnlocked','room','origin','stairSteps','mapLights','powerups','powerupPool','powerupAssets','powerupsCompiled'];
    const saved = Object.fromEntries(fields.map(name => [name, this[name]]));
    try {
      this.scene = new this.THREE.Scene();
      this.colliders = [];
      if (key === 'barn') this.buildBarnMap(); else this.buildWarehouseMap();
      const source = this.mapGroup;
      const preview = source.clone(true);
      preview.position.set(-this.origin.x, 0, -this.origin.z);
      preview.traverse(object => {
        if (!object.isMesh) return;
        object.geometry = object.geometry?.clone?.() || object.geometry;
        if (Array.isArray(object.material)) object.material = object.material.map(material => material?.clone?.() || material);
        else object.material = object.material?.clone?.() || object.material;
        object.castShadow = false; object.receiveShadow = false;
      });
      preview.userData.mapOrigin = { ...this.origin };
      const ox=this.origin.x,oz=this.origin.z;
      const playerSpawn=key==='barn'?{x:0,z:3.8}:{x:0,z:4.2};
      const markers=[{type:'player-spawn',name:'Spawn do jogador',x:playerSpawn.x,z:playerSpawn.z,y:0}];
      (this.spawnPoints||[]).forEach((spawn,index)=>markers.push({type:'zombie-spawn',name:`Spawn de zumbis ${index+1}`,x:spawn.x-ox,z:spawn.z-oz,y:0}));
      (this.windows||[]).forEach((window,index)=>markers.push({type:'window',name:`Janela ${index+1}`,x:window.x-ox,z:window.z-oz,y:0}));
      (this.wallWeapons||[]).forEach((weapon,index)=>markers.push({type:'weapon-wall',name:`Parede de armas ${weapon.name||index+1}`,x:(weapon.x??weapon.panelX)-ox,z:weapon.z-oz,y:weapon.upper?3.8:1.5}));
      if(this.mysteryBox)markers.push({type:'mystery-box',name:'Caixa misteriosa',x:this.mysteryBox.x-ox,z:this.mysteryBox.z-oz,y:0});
      if(this.packMachine)markers.push({type:'pack-a-punch',name:'Pack-a-Punch',x:this.packMachine.x-ox,z:this.packMachine.z-oz,y:this.packMachine.y||0});
      preview.userData.logicMarkers=markers;
      this.workshopPreviewCache.set(key, preview);
      return preview;
    } finally {
      for (const name of fields) this[name] = saved[name];
    }
  }

  // Kept as an alias so the existing Zombies mode entry point remains compatible.
  buildNachtMap() {
    return this.buildWarehouseMap();
  }

  enterNachtMap() {
    return this.enterMap('warehouse');
  }

  enterMap(mapId = 'warehouse') {
    this.clear();
    const isBarn = mapId === 'barn' || mapId === 'skyline';
    const spawn = isBarn ? this.buildBarnMap() : this.buildWarehouseMap();
    this.preparePowerupPool();
    this.active = true;
    this.wave = 0;
    this.state.points = 500;
    this.state.kills = 0;
    this.attackCooldown = 0;
    this.intermission = 3.5;
    this.queueRemaining = 0;
    this.spawnTimer = 0;
    this.packMachine && (this.packMachine.kills = 0, this.packMachine.ready = false);
    this.powerups = [];
    this.doublePointsT = 0;
    this.fireSaleT = 0;
    this.setHudVisible(true);
    this.setWaveHud('PREPARE-SE');
    this.updatePointsHud();
    this.onMessage?.(isBarn ? 'CELEIRO · DEFENDA AS ENTRADAS E O MEZANINO' : 'ARMAZÉM · RECONSTRUA AS JANELAS E PREPARE-SE');
    return spawn;
  }

  buildBarnMap() {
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
    this.secondFloorUnlocked = false;
    this.room = { minX: ox - 22, maxX: ox + 22, minZ: oz - 18, maxZ: oz + 18 };

    const wood = 0x68452b, darkWood = 0x3e2b1d, paleWood = 0x98704a;
    const siding = 0x77462e, roof = 0x42484a;
    this.addBox(ox, -0.16, oz, 78, 0.32, 72, 0x574d3f, false);
    // Floor boards and central worn path.
    for (let z=-15; z<=15; z+=1.5) this.addBox(ox, 0.018, oz+z, 42, 0.025, 0.035, 0x8a765b, false);
    this.addBox(ox, 0.035, oz+1.5, 5.6, 0.025, 31, 0x9c805a, false);

    // Barn shell with four boarded breach points. The spawn hallways are kept separate
    // from the stair and loft structures so the eastern entry cannot be blocked.
    const wallHeight = 7.2;
    this.addWallRun('x', oz-17, -21, 21, 0, 4.5, 0, wallHeight, siding);
    this.addWallRun('x', oz+17, -21, 21, 0, 4.5, 0, wallHeight, siding);
    this.addWallRun('z', ox-21, -17, 17, 0, 4.5, 0, wallHeight, siding);
    this.addWallRun('z', ox+21, -17, 17, 0, 4.5, 0, wallHeight, siding);

    // Gabled end walls: triangular infill over the straight wall line.
    const makeGable = (z, flip=1) => {
      const shape = new T.Shape();
      shape.moveTo(-21, 0); shape.lineTo(21, 0); shape.lineTo(0, 3.35); shape.closePath();
      const geo = new T.ShapeGeometry(shape);
      const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: siding, side: T.DoubleSide }));
      mesh.position.set(ox, 7.18, oz + z);
      mesh.rotation.y = flip < 0 ? Math.PI : 0;
      mesh.castShadow = true; mesh.receiveShadow = true; this.mapGroup.add(mesh);
    };
    makeGable(-17, 1); makeGable(17, -1);

    // Pitched roof panels meet at one ridge instead of overlapping at the seam.
    const roofAngle = Math.atan2(3.35, 12.2);
    const leftRoof = this.addBox(ox-6.2, 8.84, oz, 13.95, 0.34, 36.5, roof, false).mesh;
    leftRoof.rotation.z = roofAngle;
    const rightRoof = this.addBox(ox+6.2, 8.84, oz, 13.95, 0.34, 36.5, roof, false).mesh;
    rightRoof.rotation.z = -roofAngle;
    this.addBox(ox, 10.0, oz, 0.55, 0.48, 37, darkWood, false);
    for (const z of [-14,-7,0,7,14]) {
      const rafterL = this.addBox(ox-6.0, 8.82, oz+z, 0.22, 0.24, 0.34, darkWood, false).mesh;
      rafterL.rotation.z = roofAngle;
      const rafterR = this.addBox(ox+6.0, 8.82, oz+z, 0.22, 0.24, 0.34, darkWood, false).mesh;
      rafterR.rotation.z = -roofAngle;
    }
    // Timber framing and cross braces.
    for (const x of [-20.6,-14,-7,0,7,14,20.6]) {
      for (const z of [-16.5,16.5]) this.addBox(ox+x, 3.55, oz+z, 0.30, 7.0, 0.34, darkWood, false);
    }
    for (const z of [-16.5,16.5]) {
      const braceL = this.addBox(ox-10.5, 5.1, oz+z, 0.16, 0.16, 0.30, paleWood, false).mesh;
      braceL.rotation.z = -0.50;
      const braceR = this.addBox(ox+10.5, 5.1, oz+z, 0.16, 0.16, 0.30, paleWood, false).mesh;
      braceR.rotation.z = 0.50;
    }

    // Four short feeder lanes; each spawn is inside its own lane and has a straight
    // route to the matching boarded barn window.
    const laneWidth = 6.2, laneLength = 14.5, laneHeight = 4.4;
    for (const sign of [-1,1]) {
      const zc = oz + sign*24.2;
      this.addBox(ox- laneWidth/2, laneHeight/2, zc, 0.30, laneHeight, laneLength, darkWood, true);
      this.addBox(ox+ laneWidth/2, laneHeight/2, zc, 0.30, laneHeight, laneLength, darkWood, true);
      this.addBox(ox, laneHeight+0.03, zc, laneWidth, 0.22, laneLength, roof, false);
      const xc = ox + sign*28.2;
      this.addBox(xc, laneHeight/2, oz-laneWidth/2, laneLength, laneHeight, 0.30, darkWood, true);
      this.addBox(xc, laneHeight/2, oz+laneWidth/2, laneLength, laneHeight, 0.30, darkWood, true);
      this.addBox(xc, laneHeight+0.03, oz, laneLength, 0.22, laneWidth, roof, false);
    }

    // Loft on the north-west side with a proper, walkable switchback stair.
    this.addBox(ox-11.0, 3.45, oz-5.2, 16.0, 0.24, 13.2, 0x78583a, true);
    this.addBox(ox-11.0, 4.12, oz-11.65, 16.0, 1.25, 0.22, darkWood, true);
    this.addBox(ox-19.0, 4.12, oz-5.2, 0.22, 1.25, 13.2, darkWood, true);
    this.stairSteps = [];
    for (let i=0;i<9;i++) {
      const step = this.addBox(ox-11.0, (i+1)*0.38-0.19, oz+8.4-i*0.92, 3.25, 0.38, 0.90, paleWood, true);
      this.stairSteps.push(step);
    }
    // A visible crate pile blocks the staircase until bought.
    const crateItems=[];
    for (const [x,y,z,sx,sy,sz,c] of [
      [-12.0,0.62,8.0,1.6,1.2,1.55,0x68492e],[-10.5,0.55,8.15,1.4,1.05,1.4,0x755536],[-11.0,1.55,8.0,1.25,0.9,1.2,0x5d422b]
    ]) {
      const cg=new T.Group(); this.mapGroup.add(cg);
      const item=this.addBox(ox+x,y,oz+z,sx,sy,sz,c,true,{parent:cg});
      this.addBox(ox+x,y+sy*0.20,oz+z-sz/2-0.012,sx*0.75,0.06,0.025,0x3b2b1d,false,{parent:cg});
      crateItems.push({mesh:cg,collider:item.collider});
    }
    this.unlockables.push({type:'stairs',name:'MEZANINO',price:1600,x:ox-11,z:oz+10.7,items:crateItems});

    // Feed piles of hay, barrels and a central work table add cover without blocking lanes.
    for (const [x,z] of [[-15,-11],[14,-11],[-15,12],[15,12]]) {
      this.addBox(ox+x,0.62,oz+z,2.5,1.25,1.8,0x9a8245,true);
      const straw=this.addBox(ox+x,1.29,oz+z,2.35,0.12,1.65,0xb59a52,false).mesh;
      straw.rotation.z=0.035;
    }
    for (const [x,z] of [[-4,-7],[5,7]]) {
      const barrel=new T.Mesh(new T.CylinderGeometry(0.42,0.42,1.1,10),new T.MeshLambertMaterial({color:0x69462c}));
      barrel.position.set(ox+x,0.55,oz+z); barrel.castShadow=true; this.mapGroup.add(barrel);
      const hoop=new T.Mesh(new T.TorusGeometry(0.43,0.035,6,12),new T.MeshLambertMaterial({color:0x383a39}));
      hoop.rotation.x=Math.PI/2; hoop.position.set(ox+x,0.35,oz+z); this.mapGroup.add(hoop);
    }
    this.addBox(ox+4,0.92,oz-1.5,3.8,0.18,1.6,0x68482d,true);
    for (const x of [2.4,5.6]) for (const z of [-2.1,-0.9]) this.addBox(ox+x,0.42,oz+z,0.16,0.85,0.16,darkWood,true);

    // Wall weapons point left along the wall face, not out through the boards.
    const wallSpecs=[
      {index:1,name:'RIFLE',price:1200,x:ox-18.2,z:oz-8,panelX:ox-20.7,side:'west'},
      {index:4,name:'SMG',price:1000,x:ox+18.2,z:oz-8,panelX:ox+20.7,side:'east'},
      {index:2,name:'SHOTGUN',price:1500,x:ox-18.2,z:oz+8,panelX:ox-20.7,side:'west'},
      {index:5,name:'SNIPER',price:2200,x:ox-18.2,z:oz-5,upper:true,side:'loft'}
    ];
    for (const spec of wallSpecs) {
      const upper=!!spec.upper, px=spec.panelX ?? (ox-19.0);
      const py=upper?4.45:2.15;
      const panel=this.addBox(px,py,spec.z,0.14,1.42,2.5,0x2d2c27,false);
      const displayGun=new T.Group(); displayGun.position.set(px+(spec.side==='west'?0.12:-0.12),py+0.1,spec.z);
      const metal=new T.MeshLambertMaterial({color:0x30383a}), stock=new T.MeshLambertMaterial({color:0x705136});
      const receiver=new T.Mesh(new T.BoxGeometry(0.16,0.16,0.62),metal); displayGun.add(receiver);
      const butt=new T.Mesh(new T.BoxGeometry(0.16,0.18,0.42),stock); butt.position.z=0.42; displayGun.add(butt);
      const barrel=new T.Mesh(new T.CylinderGeometry(0.04,0.04,0.82,8),metal); barrel.rotation.x=Math.PI/2; barrel.position.z=-0.54; displayGun.add(barrel);
      if(spec.index===5){const scope=new T.Mesh(new T.CylinderGeometry(0.075,0.075,0.58,10),metal);scope.rotation.x=Math.PI/2;scope.position.set(0,0.24,-0.02);displayGun.add(scope);}
      if(spec.index===2){for(const dx of [-0.08,0.08]){const tube=new T.Mesh(new T.CylinderGeometry(0.045,0.045,0.78,8),metal);tube.rotation.x=Math.PI/2;tube.position.set(0,0.10,-0.52+dx);displayGun.add(tube);}}
      // Keep the barrel parallel to the wall; mirror east-side mounts so they point left from the player's view.
      displayGun.rotation.y=spec.side==='east'?Math.PI:0;
      this.mapGroup.add(displayGun);
      this.wallWeapons.push({...spec,mesh:panel.mesh,displayGun,ammoPrice:500});
    }

    // Mystery box and Pack-a-Punch are modeled as interactable machines on the main floor/loft.
    this.mysteryBox={x:ox+2,z:oz+5.2,price:950,basePrice:950,group:new T.Group()};
    const mb=this.mysteryBox.group;
    const woodMat=new T.MeshLambertMaterial({color:0x51351f}), goldMat=new T.MeshLambertMaterial({color:0xb98940,emissive:0x241300});
    const blackMat=new T.MeshLambertMaterial({color:0x25292a}), glowMat=new T.MeshBasicMaterial({color:0x70baff});
    const base=new T.Mesh(new T.BoxGeometry(1.65,0.92,0.98),woodMat);base.position.y=0.55;mb.add(base);
    const lid=new T.Mesh(new T.BoxGeometry(1.76,0.18,1.08),goldMat);lid.position.y=1.10;mb.add(lid);
    for(const x of [-0.78,0.78])for(const z of [-0.46,0.46]){const trim=new T.Mesh(new T.BoxGeometry(0.08,1.0,0.08),goldMat);trim.position.set(x,0.55,z);mb.add(trim);}
    const panel=new T.Mesh(new T.BoxGeometry(0.85,0.35,0.035),blackMat);panel.position.set(0,0.63,0.51);mb.add(panel);
    for(let i=0;i<5;i++){const rune=new T.Mesh(new T.BoxGeometry(0.09,0.09,0.04),glowMat);rune.position.set(-0.28+i*0.14,0.65,0.54);mb.add(rune);}
    const boxLight=new T.PointLight(0x6ebcff,1.35,9,2);boxLight.position.set(0,1.55,0);mb.add(boxLight);
    mb.position.set(this.mysteryBox.x,0,this.mysteryBox.z);this.mapGroup.add(mb);

    this.packMachine={x:ox-11,z:oz-5.2,y:3.58,interactionY:5.1,price:4000,kills:0,required:20,ready:false,mesh:new T.Group()};
    const pm=this.packMachine.mesh;
    const pmBody=new T.Mesh(new T.BoxGeometry(1.55,1.85,1.05),new T.MeshLambertMaterial({color:0x343c3e,metalness:0.25}));pmBody.position.y=0.98;pm.add(pmBody);
    const pmTop=new T.Mesh(new T.BoxGeometry(1.68,0.18,1.15),new T.MeshLambertMaterial({color:0x67bdc6,emissive:0x24535a}));pmTop.position.y=1.95;pm.add(pmTop);
    for(let i=0;i<5;i++){const vent=new T.Mesh(new T.BoxGeometry(0.72,0.045,0.025),new T.MeshBasicMaterial({color:0x111719}));vent.position.set(0,1.20-i*0.13,0.54);pm.add(vent);}
    const papGlow=new T.PointLight(0x58e2d3,1.15,6);papGlow.position.set(0,2.15,0);pm.add(papGlow);
    pm.position.set(this.packMachine.x,this.packMachine.y,this.packMachine.z);this.mapGroup.add(pm);

    this.spawnPoints=this.windows.map(window=>({x:window.outside.x+window.outward.x*3.6,z:window.outside.z+window.outward.z*3.6,window}));
    for(const [x,z] of [[-12,-9],[12,-9],[-12,9],[12,9]]){const lamp=new T.PointLight(0xffb968,0.8,16,2);lamp.position.set(ox+x,6.4,oz+z);this.mapGroup.add(lamp);}
    this.mapGroup.traverse(obj=>{if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;}});
    return {x:ox,y:1.7,z:oz+3.8};
  }

  buildSkyscraperMap() {
    // Backwards compatibility for old saved map selections.
    return this.buildBarnMap();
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
    // Slower health scaling keeps ordinary zombies killable beyond early waves.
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
    this.addPoints(10);
    this.updatePointsHud();
    if (zombie.hp <= 0) this.kill(zombie);
    return !zombie.alive;
  }

  kill(zombie, options = {}) {
    if (!zombie || !zombie.alive) return;
    const dropPos = zombie.group.position.clone();
    zombie.alive = false;
    this.mapGroup?.remove(zombie.group);
    this.disposeZombie(zombie);
    for (let i = this.hitboxes.length - 1; i >= 0; i--) {
      const hitbox = this.hitboxes[i];
      if (this.hitboxMap.get(hitbox) !== zombie) continue;
      this.hitboxMap.delete(hitbox);
      this.hitboxes.splice(i, 1);
    }
    this.state.kills = (this.state.kills || 0) + 1;
    this.addPoints(60);
    if (!options.suppressDrop) this.spawnPowerup(dropPos.x, 0.82, dropPos.z);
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
    else if (found.type === 'mystery') this.beginInteractHud(`E · CAIXA MISTERIOSA · ${this.getMysteryBoxPrice()} PONTOS`);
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
      // Rebuilding is rewarded: each repaired window section grants points.
      const repairReward = 50;
      w.hp = Math.min(w.maxHp, w.hp + 52);
      this.addPoints(repairReward);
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
      const boxPrice = this.getMysteryBoxPrice();
      if ((this.state.points || 0) < boxPrice) { this.onMessage?.('PONTOS INSUFICIENTES'); return true; }
      if (weapon?.swapCooldownT > 0.01) { this.onMessage?.('AGUARDE A TROCA DE ARMA'); return true; }
      this.state.points -= boxPrice;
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
    this.updatePowerups(dt, playerPosition);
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
      const sharedGeometry = new Set(Object.values(this.powerupAssets?.geometry || {}));
      const sharedMaterial = new Set(Object.values(this.powerupAssets?.material || {}));
      this.mapGroup.traverse(obj => {
        if (obj.isMesh) {
          if (obj.geometry && !sharedGeometry.has(obj.geometry)) obj.geometry.dispose?.();
          if (Array.isArray(obj.material)) obj.material.forEach(m => { if (!sharedMaterial.has(m)) m.dispose?.(); });
          else if (obj.material && !sharedMaterial.has(obj.material)) obj.material.dispose?.();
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
    this.powerups = [];
    this.powerupPool = [];
    this.doublePointsT = 0;
    this.fireSaleT = 0;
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
