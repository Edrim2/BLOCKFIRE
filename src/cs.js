// Modo CS: 5 contra 5 com bomba. Você e seus aliados são T (plantam a bomba em A ou B).
// Os inimigos são CT (defendem os sites e desarmam a bomba). Economia, compra antes
// de cada rodada e vitória ao chegar a 7 rodadas.

import { Allies } from './allies.js';

// Textura procedural: grão e manchas, gerada no próprio celular (sem arquivo de imagem)
function noiseTexture(THREE, size, amp, repeat) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 205 + (Math.random() * 2 - 1) * amp;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 60; k++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`;
    g.beginPath();
    g.arc(Math.random() * size, Math.random() * size, 3 + Math.random() * 20, 0, Math.PI * 2);
    g.fill();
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
const BUY_TIME = 8;
const ROUND_TIME = 115;
const POST_TIME = 3;
const PLANT_TIME = 3;
const DEFUSE_TIME = 5;
const BOMB_TIME = 40;
const SITE_R = 4.5;
const DEFUSE_R = 3;
const START_MONEY = 800;
const KILL_REWARD = 300;
const WIN_REWARD = 3000;
const LOSS_REWARD = 1900;

const SITES = { A: { x: -22, z: -36 }, B: { x: 22, z: 36 } };
const T_SPAWN = { x: 0, z: -54 };
const CT_SPAWN = { x: 0, z: 54 };

// Armas: índice no weapon.select (PRESETS em weapons.js)
const SHOP = [
  { name: 'PISTOLA', idx: 0, price: 0 },
  { name: 'SMG', idx: 4, price: 1200 },
  { name: 'ESPINGARDA', idx: 2, price: 1800 },
  { name: 'RIFLE', idx: 1, price: 2700 },
  { name: 'SNIPER', idx: 5, price: 4750 }
];

export function createCS(THREE, scene, world, state, camera, sun, renderer) {
  const colliders = world.colliders;
  const items = [];
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const allyPack = new Allies(THREE, scene, colliders);
  let groundMesh = null;
  let saved = null;

  // Bloco sólido: altura define o topo, usado pelo parkour
  const solid = (x, z, sx, h, sz, color) => {
    items.push({ x: OX + x, y: h / 2, z: OZ + z, sx, sy: h, sz, color });
    colliders.push({
      minX: OX + x - sx / 2,
      maxX: OX + x + sx / 2,
      minZ: OZ + z - sz / 2,
      maxZ: OZ + z + sz / 2,
      top: h
    });
  };
  const deco = (x, y, z, sx, sy, sz, color) => items.push({ x: OX + x, y, z: OZ + z, sx, sy, sz, color });

  // ---------- Mapa: layout tático de bomba (A e B, mid com portas, corredores longos) ----------
  const FLOOR = 0xcfc6b4;
  const WALL = 0xe9e3d4;
  const WALL_DARK = 0xb9b09c;
  const CRATE = 0xa38a5c;
  const ACCENT_A = 0xff7a1c;
  const ACCENT_B = 0x3a7bd5;

  // Chão e faixas de piso
  deco(0, -0.1, 0, 80, 0.2, 130, FLOOR);
  deco(SITES.A.x, 0.03, SITES.A.z, 12, 0.06, 12, ACCENT_A);
  deco(SITES.B.x, 0.03, SITES.B.z, 12, 0.06, 12, ACCENT_B);

  // Perímetro
  solid(-40, 0, 2, 4.5, 124, WALL);
  solid(40, 0, 2, 4.5, 124, WALL);
  solid(0, -62, 80, 4.5, 2, WALL);
  solid(0, 62, 80, 4.5, 2, WALL);

  // Mid: muro central com porta (gap entre x -4 e 4)
  solid(-22, 0, 36, 3.2, 2, WALL_DARK);
  solid(18, 0, 28, 3.2, 2, WALL_DARK);
  // Corredor longo leste (ligação T ao B) e corredor curto oeste (ligação T ao A)
  solid(12, -26, 2, 3.2, 40, WALL);
  solid(-12, 26, 2, 3.2, 40, WALL);

  // Site A (noroeste): caixas e muro de cobertura
  solid(-22, -36, 6, 2.2, 6, CRATE);
  solid(-30, -28, 3, 1.2, 3, CRATE);
  solid(-14, -44, 2, 3.2, 10, WALL_DARK);

  // Site B (sudeste): caixas e muro de cobertura
  solid(22, 36, 6, 2.2, 6, CRATE);
  solid(30, 28, 3, 1.2, 3, CRATE);
  solid(14, 44, 2, 3.2, 10, WALL_DARK);

  // Mid e caminhos: caixas de cobertura
  solid(-4, -14, 3, 2.2, 3, CRATE);
  solid(6, 14, 3, 2.2, 3, CRATE);
  solid(-26, 8, 4, 1.2, 2, WALL_DARK);
  solid(26, -8, 4, 1.2, 2, WALL_DARK);

  // Degraus para subir no mid (parkour)
  for (let i = 0; i < 3; i++) {
    solid(-2, -4 + i * 2, 3, (i + 1) * 0.5, 2, CRATE);
  }

  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: noiseTexture(THREE, 256, 40, 1) });
  const mesh = new THREE.InstancedMesh(BOX, whiteMat, items.length);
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

  // Bomba (visual)
  const bombMat = new THREE.MeshLambertMaterial({ color: 0xe0493b });
  const bomb = new THREE.Mesh(BOX, bombMat);
  bomb.scale.set(0.8, 0.5, 0.6);
  bomb.visible = false;
  scene.add(bomb);

  // ---------- Compra ----------
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;display:none;' +
    'background:#0b1218f2;color:#fff;border-radius:12px;padding:14px;min-width:260px;' +
    'font:700 14px system-ui,Arial,sans-serif;pointer-events:auto;';
  panel.innerHTML = '<div style="letter-spacing:2px;margin-bottom:10px;">COMPRA</div>';
  const buttons = [];
  for (const item of SHOP) {
    const b = document.createElement('button');
    b.style.cssText =
      'display:flex;justify-content:space-between;width:100%;padding:10px;margin:4px 0;border:0;' +
      'border-radius:8px;background:#ffffff1a;color:#fff;font:700 13px system-ui,Arial,sans-serif;';
    b.textContent = `${item.name}`;
    const price = document.createElement('span');
    price.textContent = item.price ? `$${item.price}` : 'grátis';
    b.appendChild(price);
    b.addEventListener('click', () => buy(item));
    panel.appendChild(b);
    buttons.push({ b, item });
  }
  const close = document.createElement('button');
  close.textContent = 'FECHAR';
  close.style.cssText = 'width:100%;padding:10px;margin-top:8px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;';
  close.addEventListener('click', () => { panel.style.display = 'none'; });
  panel.appendChild(close);
  document.body.appendChild(panel);

  // ---------- Partida ----------
  let money = START_MONEY;
  let wonT = 0;
  let wonCT = 0;
  let phase = 'buy';
  let phaseT = BUY_TIME;
  let planted = false;
  let plantedSite = null;
  let plantProgress = 0;
  let defuseProgress = 0;
  let bombT = 0;
  let prevEnemyAlive = 0;
  let prevAllyAlive = 0;
  let matchOver = false;
  let active = false;
  let weaponRef = null;

  const tAlive = (player) => (state.hp > 0 ? 1 : 0) + allyPack.list.filter(a => a.hp > 0 && !a.dead).length;

  const showBuy = (on) => { panel.style.display = on ? 'block' : 'none'; };

  // Compra uma arma e recarrega
  const buy = (item) => {
    if (phase !== 'buy' || !weaponRef) return;
    if (money < item.price) return;
    money -= item.price;
    weaponRef.select(item.idx);
    weaponRef.ammo = weaponRef.preset.mag;
    weaponRef.reloadT = 0;
  };

  // Procura um lugar livre perto de (x, z), para o bot não nascer dentro de uma parede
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
    }
    prevEnemyAlive = 5;
  };

  // Objetivo do CT: defender um site, ou ir até a bomba quando ela estiver plantada
  const ctGoal = (e) => {
    if (planted) return { x: OX + plantedSite.x, z: OZ + plantedSite.z };
    const site = e.index % 2 === 0 ? SITES.A : SITES.B;
    return { x: OX + site.x, z: OZ + site.z };
  };

  // Objetivo do T: ir para A (dois aliados) ou B (os outros), e proteger a bomba depois
  const tGoal = (a) => {
    if (planted) return { x: OX + plantedSite.x, z: OZ + plantedSite.z, hold: false };
    const site = a.index < 2 ? SITES.A : SITES.B;
    return { x: OX + site.x, z: OZ + site.z, hold: false };
  };

  const startRound = (enemies, player, weapon) => {
    weaponRef = weapon;
    planted = false;
    plantedSite = null;
    plantProgress = 0;
    defuseProgress = 0;
    bomb.visible = false;

    placeEnemies(enemies);
    allyPack.reset({ x: OX + T_SPAWN.x, z: OZ + T_SPAWN.z }, 100, 1, 4);
    enemies.allies.length = 0;
    enemies.allies.push(...allyPack.list);
    prevAllyAlive = 4;

    camera.position.set(OX + T_SPAWN.x, 1.7, OZ + T_SPAWN.z);
    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    state.hp = 100;

    phase = 'buy';
    phaseT = BUY_TIME;
    showBuy(true);
  };

  // Visual do CS: névoa de calor, céu claro, sombra do sol. Guarda o que existia antes.
  const applyVisual = () => {
    saved = {
      fogColor: scene.fog.color.getHex(),
      fogNear: scene.fog.near,
      fogFar: scene.fog.far,
      bg: scene.background ? scene.background.getHex() : 0x9bc4d5,
      sunPos: sun.position.clone(),
      castShadow: sun.castShadow,
      shadowEnabled: renderer.shadowMap.enabled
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
    if (!sun.target.parent) scene.add(sun.target);
    sun.target.updateMatrixWorld();

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    groundMesh.receiveShadow = true;
  };

  // Restaura o visual dos outros modos
  const exit = () => {
    if (!saved) return;
    scene.fog.color.setHex(saved.fogColor);
    scene.fog.near = saved.fogNear;
    scene.fog.far = saved.fogFar;
    scene.background = new THREE.Color(saved.bg);
    renderer.shadowMap.enabled = saved.shadowEnabled;
    sun.castShadow = saved.castShadow;
    sun.position.copy(saved.sunPos);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    groundMesh.receiveShadow = false;
    saved = null;
    active = false;
  };

  // Entra no modo: zera as rodadas e começa a primeira compra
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

  const ctAlive = (enemies) => enemies.list.filter(e => e.alive).length;

  // Retorna um evento: 'idle', 'buy', 'live', 'planted', 'defused', 'exploded', 'win_T', 'win_CT', 'match_T', 'match_CT'
  const update = (dt, player, enemies, weapon) => {
    if (!active || matchOver) return 'idle';
    weaponRef = weapon;
    const ct = ctAlive(enemies);
    const t = tAlive(player);

    // Recompensa por abate
    if (ct < prevEnemyAlive) money += KILL_REWARD * (prevEnemyAlive - ct);
    prevEnemyAlive = ct;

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

    if (phase === 'post') {
      phaseT -= dt;
      if (phaseT <= 0) {
        startRound(enemies, player, weapon);
        return 'buy';
      }
      return 'idle';
    }

    // Fase de rodada
    phaseT -= dt;

    // Plantar: T dentro de um site sem CT, por 3 segundos
    if (!planted) {
      let inside = null;
      const units = [{ x: camera.position.x, z: camera.position.z, ok: state.hp > 0 }]
        .concat(allyPack.list.filter(a => a.hp > 0 && !a.dead).map(a => ({ x: a.x, z: a.z, ok: true })));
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
          planted = true;
          plantedSite = SITES[inside];
          bombT = BOMB_TIME;
          bomb.position.set(OX + plantedSite.x, 0.5, OZ + plantedSite.z);
          bomb.visible = true;
          return 'planted';
        }
      } else {
        plantProgress = 0;
      }
    }

    // Desarmar: CT dentro do raio da bomba por 5 segundos
    if (planted) {
      bombT -= dt;
      const near = enemies.list.some(e => e.alive && Math.hypot(e.x - bomb.position.x, e.z - bomb.position.z) < DEFUSE_R);
      if (near) {
        defuseProgress += dt;
        if (defuseProgress >= DEFUSE_TIME) {
          bomb.visible = false;
          return endRound('CT', enemies, player, weapon);
        }
      } else {
        defuseProgress = 0;
      }
      if (bombT <= 0) {
        bomb.visible = false;
        return endRound('T', enemies, player, weapon);
      }
    }

    // Vitória por eliminação
    if (ct === 0 && !planted) return endRound('T', enemies, player, weapon);
    if (t === 0 && !planted) return endRound('CT', enemies, player, weapon);
    if (ct === 0 && planted) return 'live'; // a bomba explode, ou um T ainda a desarma

    // Tempo acabou sem bomba plantada: CT vence
    if (phaseT <= 0 && !planted) return endRound('CT', enemies, player, weapon);

    return 'live';
  };

  const getScore = () => ({ T: wonT, CT: wonCT });
  const getMoney = () => money;
  const getPhase = () => ({ phase, phaseT: Math.max(0, phaseT), planted });

  return { enter, exit, update, getScore, getMoney, getPhase, buy, shop: SHOP, allyPack };
}
