// Modo CS: 5 contra 5 com bomba. Você e seus aliados são T (plantam a bomba em A ou B).
// Os inimigos são CT (defendem os sites e desarmam a bomba). Economia, compra antes
// de cada rodada, colete, granadas, flashbang e smoke. Vitória ao chegar a 7 rodadas.

import { Allies } from './allies.js';

// Textura procedural por material (sem arquivo de imagem)
function surfaceTexture(THREE, base, amp, repeat, style) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const n = img.data.length;
  for (let i = 0; i < n; i += 4) {
    const v = (Math.random() * 2 - 1) * amp;
    img.data[i]     = Math.max(0, Math.min(255, base[0] + v));
    img.data[i + 1] = Math.max(0, Math.min(255, base[1] + v));
    img.data[i + 2] = Math.max(0, Math.min(255, base[2] + v));
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (style === 'brick') {
    g.strokeStyle = 'rgba(0,0,0,0.20)';
    g.lineWidth = 2;
    for (let y = 0; y < size; y += 16) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke();
      const off = (y / 16) % 2 ? 16 : 0;
      for (let x = off; x < size; x += 32) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke();
      }
    }
  } else if (style === 'wood') {
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 1;
    for (let x = 0; x < size; x += 12) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
    }
  } else {
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`;
      g.beginPath();
      g.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 10, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

const OX = -600;
const OZ = 600;
const WIN = 7;
const BUY_TIME = 12;
const ROUND_TIME = 115;
const POST_TIME = 4;
const PLANT_TIME = 3;
const DEFUSE_TIME = 5;
const BOMB_TIME = 40;
const SITE_R = 5;
const DEFUSE_R = 3;
const START_MONEY = 800;
const KILL_REWARD = 300;
const WIN_REWARD = 3000;
const LOSS_REWARD = 1900;

const SITES = { A: { x: -30, z: -44 }, B: { x: 30, z: 44 } };
const T_SPAWN = { x: 0, z: -70 };
const CT_SPAWN = { x: 0, z: 70 };

const SHOP = [
  { name: 'PISTOLA', idx: 0, price: 0 },
  { name: 'SMG', idx: 4, price: 1200 },
  { name: 'ESPINGARDA', idx: 2, price: 1800 },
  { name: 'RIFLE', idx: 1, price: 2700 },
  { name: 'SNIPER', idx: 5, price: 4750 }
];
const UTIL = [
  { id: 'armor', name: 'COLETE', price: 650 },
  { id: 'he', name: 'GRANADA HE', price: 300 },
  { id: 'flash', name: 'FLASHBANG', price: 200 },
  { id: 'smoke', name: 'SMOKE', price: 250 }
];

export function createCS(THREE, scene, world, state, camera, sun, renderer) {
  const colliders = world.colliders;
  const items = [];
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const allyPack = new Allies(THREE, scene, colliders);

  let saved = null;
  let active = false;
  let matchOver = false;
  let weaponRef = null;

  const solid = (x, z, sx, h, sz, color, collide = true) => {
    items.push({ x: OX + x, y: h / 2, z: OZ + z, sx, sy: h, sz, color });
    if (collide) {
      colliders.push({
        minX: OX + x - sx / 2, maxX: OX + x + sx / 2,
        minZ: OZ + z - sz / 2, maxZ: OZ + z + sz / 2,
        top: h
      });
    }
  };
  const deco = (x, y, z, sx, sy, sz, color) => items.push({ x: OX + x, y, z: OZ + z, sx, sy, sz, color });

  // ---------- Mapa: layout tático (A, B, mid com portas, corredor longo, hell, catwalk) ----------
  const CONCRETE = 0xb9b6ad, GESSO = 0xe6e2d6, TIJOLO = 0xa9563f;
  const MADEIRA = 0xa38a5c, METAL = 0x8f98a3;
  const ACCENT_A = 0xff7a1c, ACCENT_B = 0x3a7bd5;

  deco(0, -0.1, 0, 140, 0.2, 180, CONCRETE);
  deco(SITES.A.x, 0.03, SITES.A.z, 15, 0.06, 15, ACCENT_A);
  deco(SITES.B.x, 0.03, SITES.B.z, 15, 0.06, 15, ACCENT_B);
  deco(0, 0.03, -30, 18, 0.06, 3, 0xd9d2c0);
  deco(0, 0.03, 30, 18, 0.06, 3, 0xd9d2c0);

  // Perímetro
  solid(-70, 0, 2, 5, 184, GESSO);
  solid(70, 0, 2, 5, 184, GESSO);
  solid(0, -92, 140, 5, 2, GESSO);
  solid(0, 92, 140, 5, 2, GESSO);

  // Muro central de mid com portas (duas aberturas)
  solid(-30, 0, 80, 3.4, 2, TIJOLO);
  solid(30, 0, 80, 3.4, 2, TIJOLO);
  solid(0, -10, 2, 3.4, 6, TIJOLO);
  solid(0, 10, 2, 3.4, 6, TIJOLO);

  // Corredores longos: A (oeste) e B (leste)
  solid(-14, -30, 2, 3.4, 70, GESSO);
  solid(14, 30, 2, 3.4, 70, GESSO);

  // Site A: caixas e passarela
  solid(SITES.A.x, SITES.A.z, 7, 2.4, 7, MADEIRA);
  solid(SITES.A.x + 10, SITES.A.z + 8, 3, 1.2, 3, MADEIRA);
  solid(SITES.A.x - 10, SITES.A.z - 6, 2, 3.4, 12, TIJOLO);
  solid(SITES.A.x - 18, SITES.A.z + 2, 6, 1.2, 6, MADEIRA);

  // Site B: túnel e caixas
  solid(SITES.B.x, SITES.B.z, 7, 2.4, 7, MADEIRA);
  solid(SITES.B.x - 10, SITES.B.z - 8, 3, 1.2, 3, MADEIRA);
  solid(SITES.B.x + 10, SITES.B.z + 6, 2, 3.4, 12, TIJOLO);
  solid(SITES.B.x + 18, SITES.B.z - 2, 6, 1.2, 6, MADEIRA);

  // Mid: caixas de cobertura
  solid(-6, -20, 3, 2.2, 3, MADEIRA);
  solid(6, 20, 3, 2.2, 3, MADEIRA);
  solid(-30, 10, 4, 1.2, 2, METAL);
  solid(30, -10, 4, 1.2, 2, METAL);

  // Degraus de parkour
  for (let i = 0; i < 4; i++) solid(-2, -6 + i * 2, 3, (i + 1) * 0.5, 2, MADEIRA);
  for (let i = 0; i < 4; i++) solid(2, 6 - i * 2, 3, (i + 1) * 0.5, 2, MADEIRA);

  // Texturas por material
  const mats = {
    [CONCRETE]: new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [150, 148, 140], 22, 24) }),
    [GESSO]:    new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [225, 221, 210], 10, 6, 'brick') }),
    [TIJOLO]:   new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [150, 80, 60], 16, 4, 'brick') }),
    [MADEIRA]:  new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [160, 135, 90], 14, 2, 'wood') }),
    [METAL]:    new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [140, 150, 160], 12, 2) }),
    [ACCENT_A]: new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [255, 122, 28], 8, 4) }),
    [ACCENT_B]: new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [58, 123, 213], 8, 4) })
  };

  const groups = new Map();
  for (const it of items) {
    if (!groups.has(it.color)) groups.set(it.color, []);
    groups.get(it.color).push(it);
  }
  const meshes = [];
  const m4 = new THREE.Matrix4();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const qv = new THREE.Quaternion();
  for (const [color, list] of groups) {
    const mesh = new THREE.InstancedMesh(BOX, mats[color] || new THREE.MeshLambertMaterial({ color }), list.length);
    list.forEach((it, i) => {
      pv.set(it.x, it.y, it.z);
      sv.set(it.sx, it.sy, it.sz);
      m4.compose(pv, qv, sv);
      mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    meshes.push(mesh);
  }

  // ---------- Efeitos ----------
  const fx = [];
  const addFlash = (x, y, z, color, scale, life) => {
    const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    scene.add(m);
    fx.push({ kind: 'mesh', mesh: m, life, max: life });
  };
  const addSmoke = (x, z) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.55, depthWrite: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 8), mat);
    m.position.set(x, 2, z);
    scene.add(m);
    fx.push({ kind: 'smoke', mesh: m, life: 12, max: 12, x, z, r: 4.5 });
  };
  const updateFx = (dt) => {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.life -= dt;
      if (f.kind === 'mesh') {
        f.mesh.material.opacity = Math.max(0, f.life / f.max) * 0.9;
        f.mesh.scale.multiplyScalar(1 + dt * 6);
      } else if (f.kind === 'smoke') {
        f.mesh.material.opacity = 0.55 * Math.min(1, f.life / 2);
        f.mesh.rotation.y += dt * 0.4;
      }
      if (f.life <= 0) { scene.remove(f.mesh); fx.splice(i, 1); }
    }
  };
  const smokeBlocks = (x1, z1, x2, z2) => {
    for (const f of fx) {
      if (f.kind !== 'smoke') continue;
      const dx = x2 - x1, dz = z2 - z1;
      const L = dx * dx + dz * dz || 1;
      let t = ((f.x - x1) * dx + (f.z - z1) * dz) / L;
      t = Math.max(0, Math.min(1, t));
      const px = x1 + dx * t, pz = z1 + dz * t;
      if (Math.hypot(px - f.x, pz - f.z) < f.r) return true;
    }
    return false;
  };

  const bombMat = new THREE.MeshLambertMaterial({ color: 0xe0493b });
  const bomb = new THREE.Mesh(BOX, bombMat);
  bomb.scale.set(0.8, 0.5, 0.6);
  bomb.visible = false;
  scene.add(bomb);

  // ---------- Compra ----------
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;display:none;' +
    'background:#0b1218f2;color:#fff;border-radius:12px;padding:14px;min-width:280px;' +
    'font:700 14px system-ui,Arial,sans-serif;pointer-events:auto;';
  panel.innerHTML = '<div style="letter-spacing:2px;margin-bottom:6px;">COMPRA</div>' +
    '<div id="cs-money" style="color:#b7ff8a;margin-bottom:10px;">$800</div>';
  const buttons = [];
  const mkButton = (label, price, fn) => {
    const b = document.createElement('button');
    b.style.cssText =
      'display:flex;justify-content:space-between;width:100%;padding:10px;margin:4px 0;border:0;' +
      'border-radius:8px;background:#ffffff1a;color:#fff;font:700 13px system-ui,Arial,sans-serif;';
    b.textContent = label;
    const s = document.createElement('span');
    s.textContent = price ? `$${price}` : 'grátis';
    b.appendChild(s);
    b.addEventListener('click', fn);
    panel.appendChild(b);
    buttons.push({ b, price });
    return b;
  };
  for (const item of SHOP) mkButton(item.name, item.price, () => buy(item));
  for (const u of UTIL) mkButton(u.name, u.price, () => buyUtil(u.id));
  const close = document.createElement('button');
  close.textContent = 'FECHAR';
  close.style.cssText = 'width:100%;padding:10px;margin-top:8px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;';
  close.addEventListener('click', () => { panel.style.display = 'none'; });
  panel.appendChild(close);
  document.body.appendChild(panel);

  const flashEl = document.createElement('div');
  flashEl.style.cssText =
    'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:40;';
  document.body.appendChild(flashEl);

  // ---------- Partida ----------
  let money = START_MONEY;
  let wonT = 0, wonCT = 0;
  let phase = 'buy', phaseT = BUY_TIME;
  let planted = false, plantedSite = null;
  let plantProgress = 0, defuseProgress = 0, bombT = 0;
  let prevEnemyAlive = 0;
  let armor = 0, nade = 0, flash = 0, smoke = 0;
  let blindT = 0;

  const aliveAllies = () => allyPack.list.filter(a => !a.dead && (a.hp > 0 || a.down)).length;
  const tAlive = () => (state.hp > 0 ? 1 : 0) + aliveAllies();
  const showBuy = (on) => {
    panel.style.display = on ? 'block' : 'none';
    const el = document.getElementById('cs-money');
    if (el) el.textContent = `$${money}`;
    buttons.forEach(x => { x.b.style.opacity = money >= x.price ? '1' : '0.5'; });
  };

  const buy = (item) => {
    if (phase !== 'buy' || !weaponRef || money < item.price) return;
    money -= item.price;
    weaponRef.select(item.idx);
    weaponRef.state[item.idx].ammo = weaponRef.preset.mag;
    weaponRef.state[item.idx].reloadT = 0;
    weaponRef.ammo = weaponRef.preset.mag;
    weaponRef.reloadT = 0;
    showBuy(true);
  };
  const buyUtil = (id) => {
    if (phase !== 'buy') return;
    const u = UTIL.find(x => x.id === id);
    if (!u || money < u.price) return;
    money -= u.price;
    if (id === 'armor') armor = 100;
    if (id === 'he') nade++;
    if (id === 'flash') flash++;
    if (id === 'smoke') smoke++;
    showBuy(true);
  };

  const freeSpot = (x, z) => {
    for (let r = 0; r < 6; r++) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const px = x + Math.cos(ang) * r * 1.5;
        const pz = z + Math.sin(ang) * r * 1.5;
        const blocked = colliders.some(c => px + 0.5 > c.minX && px - 0.5 < c.maxX && pz + 0.5 > c.minZ && pz - 0.5 < c.maxZ && (c.top ?? 99) > 0.6);
        if (!blocked) return { x: px, z: pz };
      }
    }
    return { x, z };
  };

  const placeEnemies = (enemies) => {
    for (const e of enemies.list) scene.remove(e.group);
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;
    enemies.downMode = false;
    for (let i = 0; i < 5; i++) {
      const spot = freeSpot(OX + CT_SPAWN.x + (i - 2) * 3, OZ + CT_SPAWN.z);
      enemies.spawn(spot.x, spot.z);
      const e = enemies.list[enemies.list.length - 1];
      e.index = i;
      e.role = i < 2 ? 'cauteloso' : (i < 4 ? 'agressivo' : 'flanqueador');
    }
    prevEnemyAlive = 5;
  };

  const ctGoal = (e) => {
    if (planted && plantedSite) return { x: OX + plantedSite.x, z: OZ + plantedSite.z };
    const site = (e.index % 2 === 0) ? SITES.A : SITES.B;
    const off = ((e.index - 2) * 2);
    return { x: OX + site.x + off, z: OZ + site.z + off };
  };
  const tGoal = (a) => {
    if (planted && plantedSite) return { x: OX + plantedSite.x, z: OZ + plantedSite.z };
    const site = a.index < 2 ? SITES.A : SITES.B;
    return { x: OX + site.x, z: OZ + site.z };
  };

  const startRound = (enemies, player, weapon) => {
    weaponRef = weapon;
    planted = false; plantedSite = null;
    plantProgress = 0; defuseProgress = 0; bombT = 0;
    bomb.visible = false;
    blindT = 0; flashEl.style.opacity = '0';

    placeEnemies(enemies);
    allyPack.reset({ x: OX + T_SPAWN.x, z: OZ + T_SPAWN.z }, 100, 1, 4);
    enemies.allies.length = 0;
    enemies.allies.push(...allyPack.list);

    camera.position.set(OX + T_SPAWN.x, 1.7, OZ + T_SPAWN.z);
    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    state.hp = 100;
    armor = 0; nade = 0; flash = 0; smoke = 0;

    phase = 'buy'; phaseT = BUY_TIME;
    showBuy(true);
  };

  const applyVisual = () => {
    saved = {
      fogColor: scene.fog.color.getHex(), fogNear: scene.fog.near, fogFar: scene.fog.far,
      bg: scene.background ? scene.background.getHex() : 0x9bc4d5,
      sunPos: sun.position.clone(), castShadow: sun.castShadow,
      shadowEnabled: renderer.shadowMap.enabled, skyPos: world.sky.position.clone()
    };
    scene.fog.color.set(0xe3cfa3);
    scene.fog.near = 60; scene.fog.far = 190;
    scene.background = new THREE.Color(0xcfe2e8);
    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0008;
    const sc = sun.shadow.camera;
    sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 1; sc.far = 260;
    sc.updateProjectionMatrix();
    sun.position.set(OX - 50, 80, OZ + 40);
    sun.target.position.set(OX, 0, OZ);
    if (!sun.target.parent) scene.add(sun.target);
    sun.target.updateMatrixWorld();
    // O céu acompanha o mapa do CS (esfera na origem ficaria longe demais)
    world.sky.position.set(OX, 0, OZ);
    meshes.forEach(m => { m.castShadow = true; m.receiveShadow = true; });
  };

  const exit = () => {
    for (const f of fx) scene.remove(f.mesh);
    fx.length = 0;
    bomb.visible = false;
    panel.style.display = 'none';
    flashEl.style.opacity = '0';
    if (saved) {
      scene.fog.color.setHex(saved.fogColor);
      scene.fog.near = saved.fogNear; scene.fog.far = saved.fogFar;
      scene.background = new THREE.Color(saved.bg);
      renderer.shadowMap.enabled = saved.shadowEnabled;
      sun.castShadow = saved.castShadow;
      sun.position.copy(saved.sunPos);
      if (saved.skyPos) world.sky.position.copy(saved.skyPos);
      meshes.forEach(m => { m.castShadow = false; m.receiveShadow = false; });
      saved = null;
    }
    if (enemiesRef) {
      enemiesRef.objectiveFor = null;
      enemiesRef.arena = null;
      enemiesRef.allies.length = 0;
      enemiesRef.noRevive = false;
      enemiesRef.downMode = false;
      enemiesRef.smokeBlocks = null;
    }
    allyPack.objectiveFor = null;
    active = false;
  };

  let enemiesRef = null;
  const enter = (enemies, player, weapon) => {
    enemiesRef = enemies;
    if (!saved) applyVisual();
    money = START_MONEY; wonT = 0; wonCT = 0;
    matchOver = false; active = true;
    enemies.objectiveFor = ctGoal;
    enemies.smokeBlocks = smokeBlocks;
    // A arena do CS fica em (-600, 600): sem isso os inimigos eram puxados
    // para o limite da cidade (0, 0) e sumiam do mapa.
    enemies.arena = { cx: OX, cz: OZ, half: 85 };
    allyPack.objectiveFor = tGoal;
    startRound(enemies, player, weapon);
  };

  const endRound = (winner) => {
    if (winner === 'T') { wonT++; money += WIN_REWARD; }
    else { wonCT++; money += LOSS_REWARD; }
    phase = 'post'; phaseT = POST_TIME;
    showBuy(false);
    if (wonT >= WIN) return 'match_T';
    if (wonCT >= WIN) return 'match_CT';
    return winner === 'T' ? 'win_T' : 'win_CT';
  };

  const ctAlive = (enemies) => enemies.list.filter(e => e.alive).length;

  const useGrenade = () => {
    if (nade <= 0 || !weaponRef) return;
    nade--;
    weaponRef.select(3);
    weaponRef.state[3].ammo = weaponRef.preset.mag;
    weaponRef.ammo = weaponRef.preset.mag;
  };
  const tmpDir = new THREE.Vector3();
  const useFlash = () => {
    if (flash <= 0) return;
    flash--;
    camera.getWorldDirection(tmpDir);
    tmpDir.y = 0; tmpDir.normalize();
    const fx0 = camera.position.x + tmpDir.x * 8;
    const fz0 = camera.position.z + tmpDir.z * 8;
    addFlash(fx0, 1.6, fz0, 0xffffff, 1.2, 0.4);
    const d = Math.hypot(camera.position.x - fx0, camera.position.z - fz0);
    blindT = Math.max(blindT, Math.max(0, 2.4 - d * 0.12));
    if (enemiesRef) {
      for (const e of enemiesRef.list) {
        if (!e.alive) continue;
        const de = Math.hypot(e.x - fx0, e.z - fz0);
        if (de < 18 && enemiesRef.lineOfSight(fx0, fz0, e.x, e.z)) {
          e.blindT = Math.max(e.blindT || 0, 3.5);
          e.state = 'combat';
        }
      }
    }
  };
  const useSmoke = () => {
    if (smoke <= 0) return;
    smoke--;
    camera.getWorldDirection(tmpDir);
    tmpDir.y = 0; tmpDir.normalize();
    addSmoke(camera.position.x + tmpDir.x * 9, camera.position.z + tmpDir.z * 9);
  };

  // Retorna: 'idle', 'buy', 'live', 'planted', 'defused', 'exploded', 'win_T', 'win_CT', 'match_T', 'match_CT'
  const update = (dt, player, enemies, weapon) => {
    if (!active || matchOver) return 'idle';
    weaponRef = weapon;
    const inp = (typeof window !== 'undefined' && window.CSInput) || {};
    if (inp.buy) showBuy(phase === 'buy');
    if (inp.grenade) useGrenade();
    if (inp.flash) useFlash();
    if (inp.smoke) useSmoke();

    if (blindT > 0) {
      blindT = Math.max(0, blindT - dt);
      flashEl.style.opacity = String(Math.min(0.95, blindT / 2));
    } else if (flashEl.style.opacity !== '0') {
      flashEl.style.opacity = '0';
    }
    updateFx(dt);
    allyPack.update(dt, enemies, camera.position, player);

    const ct = ctAlive(enemies);
    const t = tAlive();
    if (ct < prevEnemyAlive) money += KILL_REWARD * (prevEnemyAlive - ct);
    prevEnemyAlive = ct;

    if (phase === 'buy') {
      phaseT -= dt;
      if (phaseT <= 0) { phase = 'live'; phaseT = ROUND_TIME; showBuy(false); return 'live'; }
      return 'buy';
    }
    if (phase === 'post') {
      phaseT -= dt;
      if (phaseT <= 0) { startRound(enemies, player, weapon); return 'buy'; }
      return 'idle';
    }

    phaseT -= dt;

    if (!planted) {
      let inside = null;
      const units = [{ x: camera.position.x, z: camera.position.z, ok: state.hp > 0 }]
        .concat(allyPack.list.filter(a => !a.dead && a.hp > 0 && !a.down).map(a => ({ x: a.x, z: a.z, ok: true })));
      for (const u of units) {
        if (!u.ok) continue;
        for (const key of ['A', 'B']) {
          const s = SITES[key];
          if (Math.hypot(u.x - (OX + s.x), u.z - (OZ + s.z)) < SITE_R) inside = key;
        }
      }
      const ctInside = inside && enemies.list.some(e => e.alive && Math.hypot(e.x - (OX + SITES[inside].x), e.z - (OZ + SITES[inside].z)) < SITE_R);
      if (inside && !ctInside) {
        plantProgress += dt;
        if (plantProgress >= PLANT_TIME) {
          planted = true; plantedSite = SITES[inside]; bombT = BOMB_TIME;
          bomb.position.set(OX + plantedSite.x, 0.5, OZ + plantedSite.z);
          bomb.visible = true;
          return 'planted';
        }
      } else plantProgress = 0;
    }

    if (planted) {
      bombT -= dt;
      const near = enemies.list.some(e => e.alive && Math.hypot(e.x - bomb.position.x, e.z - bomb.position.z) < DEFUSE_R);
      if (near) {
        defuseProgress += dt;
        if (defuseProgress >= DEFUSE_TIME) { bomb.visible = false; return endRound('CT'); }
      } else defuseProgress = 0;
      if (bombT <= 0) {
        bomb.visible = false;
        addFlash(bomb.position.x, 1.5, bomb.position.z, 0xffa030, 3, 0.6);
        return endRound('T');
      }
    }

    if (ct === 0 && !planted) return endRound('T');
    if (t === 0 && !planted) return endRound('CT');
    if (phaseT <= 0 && !planted) return endRound('CT');
    return 'live';
  };

  const getScore = () => ({ T: wonT, CT: wonCT });
  const getMoney = () => money;
  const getUtil = () => ({ armor, nade, flash, smoke });
  const getPhase = () => ({ phase, phaseT: Math.max(0, phaseT), planted });

  return { enter, exit, update, getScore, getMoney, getUtil, getPhase, buy, shop: SHOP, util: UTIL, allyPack };
}
