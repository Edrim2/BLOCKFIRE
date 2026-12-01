// Modo CS (MIRAGE): 5 contra 5 com bomba. Você e seus aliados são T (plantam a bomba em A ou B).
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
const SITE_R = 6.5;
const DEFUSE_R = 3.2;
const START_MONEY = 800;
const KILL_REWARD = 300;
const WIN_REWARD = 3000;
const LOSS_REWARD = 1900;

// Coordenadas locais do Mirage (somadas a OX e OZ):
// Site A (Leste / Direita-Frente), Site B (Oeste / Esquerda-Frente), T Spawn (Sul), CT Spawn (Norte)
const SITES = {
  A: { x: 38, z: -28 },
  B: { x: -40, z: -24 }
};
const T_SPAWN = { x: 0, z: 58 };
const CT_SPAWN = { x: 0, z: -58 };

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

  // ---------- Mapa MIRAGE: T Spawn, Meio, Janelão, Ligação, Palácio, Apartamentos B, Site A e Site B ----------
  const ARENITO = 0xc9a974;
  const ARENITO_ESCURO = 0xb38e58;
  const GESSO = 0xe4dcc8;
  const TIJOLO = 0xa9563f;
  const MADEIRA = 0x9c7648;
  const METAL = 0x5c768d;
  const ACCENT_A = 0xff7a1c;
  const ACCENT_B = 0x3a7bd5;

  // Chão principal da arena Mirage
  deco(0, -0.1, 0, 150, 0.2, 160, ARENITO);

  // Pisos dos dois Bombsites (A e B) e marcações centrais de plantio
  deco(SITES.A.x, 0.02, SITES.A.z, 18, 0.04, 18, ARENITO_ESCURO);
  deco(SITES.A.x, 0.03, SITES.A.z, 13, 0.04, 13, ACCENT_A);
  deco(SITES.A.x, 0.04, SITES.A.z, 3.2, 0.04, 3.2, 0xffb347);

  deco(SITES.B.x, 0.02, SITES.B.z, 18, 0.04, 18, ARENITO_ESCURO);
  deco(SITES.B.x, 0.03, SITES.B.z, 13, 0.04, 13, ACCENT_B);
  deco(SITES.B.x, 0.04, SITES.B.z, 3.2, 0.04, 3.2, 0x8ec5ff);

  // Faixas de rota no Meio (Mid)
  deco(0, 0.03, 0, 18, 0.04, 52, ARENITO_ESCURO);
  deco(0, 0.04, 0, 2.5, 0.04, 48, 0xd8c29a);

  // Perímetro externo do mapa
  solid(-75, 0, 2.5, 6.5, 160, GESSO);
  solid(75, 0, 2.5, 6.5, 160, GESSO);
  solid(0, -80, 152, 6.5, 2.5, GESSO);
  solid(0, 80, 152, 6.5, 2.5, GESSO);

  // --- BASE TR (Sul: z = +58) ---
  solid(-16, 58, 1.5, 5.5, 22, ARENITO_ESCURO);
  solid(16, 58, 1.5, 5.5, 22, ARENITO_ESCURO);
  solid(-7, 52, 3.4, 1.4, 2.4, MADEIRA);
  solid(7, 52, 3.4, 1.4, 2.4, MADEIRA);

  // --- MEIO (MID), JANELÃO (WINDOW) & LIGAÇÃO (CONNECTOR) ---
  // Paredes laterais do Meio com passagens para B Apps (esquerda) e Rampa/A (direita)
  solid(-11, 14, 1.5, 5.5, 26, ARENITO);
  solid(-11, -38, 1.5, 5.5, 24, ARENITO);
  solid(11, 14, 1.5, 5.5, 26, ARENITO);
  solid(11, -38, 1.5, 5.5, 24, ARENITO);

  // Janelão (Window - abertura elevada para o Meio no lado oeste)
  solid(-11, -14, 1.8, 2.2, 10, ARENITO_ESCURO);
  deco(-11, 4.6, -14, 1.8, 2.2, 10, ARENITO_ESCURO);
  solid(-22, -18, 1.5, 5.5, 1.2, ARENITO);
  solid(-22, -10, 1.5, 5.5, 1.2, ARENITO);

  // Ligação (Connector) entre Meio e Bombsite A
  solid(18, -22, 14, 5.5, 1.5, TIJOLO);
  solid(24, -14, 2.6, 1.4, 2.4, MADEIRA);

  // Coberturas do Meio (Top Mid / Cadeira)
  solid(-4, 6, 3.2, 1.5, 3.2, MADEIRA);
  solid(4.5, -8, 3.0, 1.4, 3.0, MADEIRA);
  solid(4.5, -8, 1.6, 0.9, 1.6, MADEIRA);

  // --- BOMBSITE A (Leste: x = 38, z = -28) + PALÁCIO ---
  solid(54, -28, 1.5, 6.0, 30, ARENITO);
  solid(38, -43, 33, 6.0, 1.5, ARENITO);

  // Caixa Tripla, Default e Tetris no Bombsite A
  solid(33, -24, 3.2, 1.7, 3.2, MADEIRA);
  solid(33, -24, 1.8, 0.9, 1.8, MADEIRA);
  solid(43, -32, 3.4, 1.5, 2.6, MADEIRA);
  solid(45, -21, 2.8, 1.5, 2.8, TIJOLO);

  // Palácio (estrutura ao sul/sudeste do Site A)
  solid(38, -10, 24, 6.2, 1.5, ARENITO_ESCURO);
  solid(26, -2, 1.5, 6.2, 16, ARENITO_ESCURO);
  deco(38, 6.4, -5, 24, 0.5, 11, TIJOLO);

  // --- BOMBSITE B (Oeste: x = -40, z = -24) + APARTAMENTOS B ---
  solid(-56, -24, 1.5, 6.0, 30, ARENITO);
  solid(-40, -39, 33, 6.0, 1.5, ARENITO);

  // Van / Caminhão e caixas táticas no Bombsite B
  solid(-36, -27, 4.2, 2.0, 2.6, METAL);
  deco(-36, 2.3, -27, 3.6, 0.7, 2.2, GESSO);
  solid(-45, -18, 2.8, 1.6, 2.8, MADEIRA);
  solid(-43, -31, 2.6, 1.5, 2.6, MADEIRA);

  // Apartamentos B (corredor lateral para o Site B)
  solid(-28, 10, 1.5, 5.5, 36, ARENITO);
  solid(-48, 10, 1.5, 5.5, 36, ARENITO);
  solid(-38, 4, 3.0, 1.4, 2.2, MADEIRA);

  // --- BASE CT (Norte: z = -58) ---
  solid(-16, -58, 1.5, 5.5, 20, GESSO);
  solid(16, -58, 1.5, 5.5, 20, GESSO);
  solid(-6, -54, 3.2, 1.4, 2.2, METAL);
  solid(6, -54, 3.2, 1.4, 2.2, METAL);

  // Degraus / plataformas baixas para movimentação tática
  for (let i = 0; i < 3; i++) solid(-2.5, -20 + i * 2.2, 3.2, (i + 1) * 0.45, 2.2, MADEIRA);
  for (let i = 0; i < 3; i++) solid(2.5, 20 - i * 2.2, 3.2, (i + 1) * 0.45, 2.2, MADEIRA);

  // Texturas por material
  const mats = {
    [ARENITO]:        new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [201, 169, 116], 18, 18) }),
    [ARENITO_ESCURO]: new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [179, 142, 88], 16, 10, 'brick') }),
    [GESSO]:          new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [225, 221, 210], 10, 6, 'brick') }),
    [TIJOLO]:         new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [150, 80, 60], 16, 4, 'brick') }),
    [MADEIRA]:        new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [156, 118, 72], 14, 2, 'wood') }),
    [METAL]:          new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [110, 130, 150], 12, 2) }),
    [ACCENT_A]:       new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [255, 122, 28], 8, 4) }),
    [ACCENT_B]:       new THREE.MeshLambertMaterial({ color: 0xffffff, map: surfaceTexture(THREE, [58, 123, 213], 8, 4) })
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
      const spot = freeSpot(
        OX + CT_SPAWN.x + (i - 2) * 3,
        OZ + CT_SPAWN.z
      );

      enemies.spawn(spot.x, spot.z);
      enemies.list[enemies.list.length - 1].index = i;
    }

    prevEnemyAlive = 5;
  };

  // Objetivo dos CTs: defender os sites ou ir até a bomba.
  const ctGoal = (e) => {
    if (planted) {
      return {
        x: OX + plantedSite.x,
        z: OZ + plantedSite.z
      };
    }

    const site = e.index % 2 === 0 ? SITES.A : SITES.B;

    return {
      x: OX + site.x,
      z: OZ + site.z
    };
  };

  // Objetivo dos aliados T.
  const tGoal = (a) => {
    if (planted) {
      return {
        x: OX + plantedSite.x,
        z: OZ + plantedSite.z,
        hold: false
      };
    }

    const site = a.index < 2 ? SITES.A : SITES.B;

    return {
      x: OX + site.x,
      z: OZ + site.z,
      hold: false
    };
  };

  const startRound = (enemies, player, weapon) => {
    weaponRef = weapon;

    planted = false;
    plantedSite = null;
    plantProgress = 0;
    defuseProgress = 0;
    bomb.visible = false;

    placeEnemies(enemies);

    allyPack.reset(
      { x: OX + T_SPAWN.x, z: OZ + T_SPAWN.z },
      100,
      1,
      4
    );

    enemies.allies.length = 0;
    enemies.allies.push(...allyPack.list);

    camera.position.set(
      OX + T_SPAWN.x,
      1.7,
      OZ + T_SPAWN.z
    );

    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    state.hp = 100;

    phase = 'buy';
    phaseT = BUY_TIME;

    showBuy(true);
  };

  // Visual do modo CS.
  const applyVisual = () => {
    saved = {
      fogColor: scene.fog.color.getHex(),
      fogNear: scene.fog.near,
      fogFar: scene.fog.far,
      bg: scene.background
        ? scene.background.getHex()
        : 0x9bc4d5,

      sunPos: sun.position.clone(),
      castShadow: sun.castShadow,
      shadowEnabled: renderer.shadowMap.enabled,

      meshFlags: meshes.map(m => ({
        castShadow: m.castShadow,
        receiveShadow: m.receiveShadow
      }))
    };

    scene.fog.color.set(0xe3cfa3);
    scene.fog.near = 55;
    scene.fog.far = 165;
    scene.background = new THREE.Color(0xcfe2e8);

    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0008;

    const sc = sun.shadow.camera;

    sc.left = -70;
    sc.right = 70;
    sc.top = 70;
    sc.bottom = -70;
    sc.near = 1;
    sc.far = 220;
    sc.updateProjectionMatrix();

    sun.position.set(OX - 40, 70, OZ + 30);
    sun.target.position.set(OX, 0, OZ);

    if (!sun.target.parent) {
      scene.add(sun.target);
    }

    sun.target.updateMatrixWorld();

    for (const m of meshes) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  };

  // Restaura o visual anterior.
  const exit = () => {
    if (!saved) return;

    scene.fog.color.setHex(saved.fogColor);
    scene.fog.near = saved.fogNear;
    scene.fog.far = saved.fogFar;
    scene.background = new THREE.Color(saved.bg);

    renderer.shadowMap.enabled = saved.shadowEnabled;
    sun.castShadow = saved.castShadow;
    sun.position.copy(saved.sunPos);

    meshes.forEach((m, i) => {
      const flags = saved.meshFlags?.[i];

      m.castShadow = flags ? flags.castShadow : false;
      m.receiveShadow = flags ? flags.receiveShadow : false;
    });

    saved = null;
    active = false;
  };

  // Inicializa a partida.
  const enter = (enemies, player, weapon) => {
    if (!saved) applyVisual();

    money = START_MONEY;
    wonT = 0;
    wonCT = 0;

    matchOver = false;
    active = true;

    enemies.objectiveFor = ctGoal;
    allyPack.objectiveFor = tGoal;

    startRound(enemies, player, weapon);
  };

  // Finaliza uma rodada.
  const endRound = (winner, enemies, player, weapon) => {
    if (winner === 'T') {
      wonT++;
      money += WIN_REWARD;
    } else {
      wonCT++;
      money += LOSS_REWARD;
    }

    phase = 'post';
    phaseT = POST_TIME;

    showBuy(false);

    if (wonT >= WIN) return 'match_T';
    if (wonCT >= WIN) return 'match_CT';

    return winner === 'T' ? 'win_T' : 'win_CT';
  };

  const ctAlive = (enemies) =>
    enemies.list.filter(e => e.alive).length;

  // Atualização da partida.
  const update = (dt, player, enemies, weapon) => {
    if (!active || matchOver) return 'idle';

    weaponRef = weapon;

    const ct = ctAlive(enemies);
    const t = tAlive();

    // Recompensa por eliminações.
    if (ct < prevEnemyAlive) {
      money += KILL_REWARD * (prevEnemyAlive - ct);
    }

    prevEnemyAlive = ct;

    // Fase de compra.
    if (phase === 'buy') {
      phaseT -= dt;

      if (phaseT <= 0) {
        phase = 'live';
        phaseT = ROUND_TIME;
        showBuy(false);

        return 'live';
      }

      return 'buy';
    }

    // Intervalo entre rodadas.
    if (phase === 'post') {
      phaseT -= dt;

      if (phaseT <= 0) {
        startRound(enemies, player, weapon);
        return 'buy';
      }

      return 'idle';
    }

    phaseT -= dt;

    // Plantio da bomba.
    if (!planted) {
      let inside = null;

      const units = [
        {
          x: camera.position.x,
          z: camera.position.z,
          ok: state.hp > 0
        }
      ].concat(
        allyPack.list
          .filter(a => a.hp > 0 && !a.dead)
          .map(a => ({
            x: a.x,
            z: a.z,
            ok: true
          }))
      );

      for (const u of units) {
        if (!u.ok) continue;

        for (const key of ['A', 'B']) {
          const s = SITES[key];

          if (
            Math.hypot(
              u.x - (OX + s.x),
              u.z - (OZ + s.z)
            ) < SITE_R
          ) {
            inside = key;
          }
        }
      }

      const ctInside = inside && enemies.list.some(e =>
        e.alive &&
        Math.hypot(
          e.x - (OX + SITES[inside].x),
          e.z - (OZ + SITES[inside].z)
        ) < SITE_R
      );

      if (inside && !ctInside) {
        plantProgress += dt;

        if (plantProgress >= PLANT_TIME) {
          planted = true;
          plantedSite = SITES[inside];

          bombT = BOMB_TIME;

          bomb.position.set(
            OX + plantedSite.x,
            0.5,
            OZ + plantedSite.z
          );

          bomb.visible = true;

          return 'planted';
        }
      } else {
        plantProgress = 0;
      }
    }

    // Desarme da bomba.
    if (planted) {
      bombT -= dt;

      const near = enemies.list.some(e =>
        e.alive &&
        Math.hypot(
          e.x - bomb.position.x,
          e.z - bomb.position.z
        ) < DEFUSE_R
      );

      if (near) {
        defuseProgress += dt;

        if (defuseProgress >= DEFUSE_TIME) {
          bomb.visible = false;

          return endRound(
            'CT',
            enemies,
            player,
            weapon
          );
        }
      } else {
        defuseProgress = 0;
      }

      if (bombT <= 0) {
        bomb.visible = false;

        return endRound(
          'T',
          enemies,
          player,
          weapon
        );
      }
    }

    // Vitória por eliminação.
    if (ct === 0 && !planted) {
      return endRound('T', enemies, player, weapon);
    }

    if (t === 0 && !planted) {
      return endRound('CT', enemies, player, weapon);
    }

    if (ct === 0 && planted) {
      return 'live';
    }

    // Tempo esgotado.
    if (phaseT <= 0 && !planted) {
      return endRound('CT', enemies, player, weapon);
    }

    updateFx(dt);

    return 'live';
  };

  const getScore = () => ({
    T: wonT,
    CT: wonCT
  });

  const getMoney = () => money;

  const getPhase = () => ({
    phase,
    phaseT: Math.max(0, phaseT),
    planted
  });

  return {
    enter,
    exit,
    update,
    getScore,
    getMoney,
    getPhase,
    buy,
    shop: SHOP,
    allyPack
  };
}
