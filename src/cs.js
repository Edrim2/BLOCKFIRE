// Modo CS: 5 contra 5 com bomba, em um mapa no estilo do Dust (sites A e B, corredores
// longos, meio com passagens e areia). Você e seus aliados são T e plantam a bomba.
// Os inimigos são CT e defendem os sites e desarmam a bomba.
// Interface compatível com main.js: enter, update, exit, getScore, getMoney, getPhase, buy.

import { Allies } from './allies.js';

const OX = -600;
const OZ = 600;
const WIN = 7;
const BUY_TIME = 8;
const ROUND_TIME = 115;
const POST_TIME = 3;
const PLANT_TIME = 3;
const DEFUSE_TIME = 5;
const BOMB_TIME = 40;
const SITE_R = 7;
const DEFUSE_R = 3.5;
const START_MONEY = 800;
const KILL_REWARD = 300;
const WIN_REWARD = 3000;
const LOSS_REWARD = 1900;

// Sites e pontos de nascimento (coordenadas do mapa, antes do deslocamento OX/OZ)
const SITES = { A: { x: 34, z: -34 }, B: { x: -34, z: 34 } };
const T_SPAWN = { x: 0, z: 62 };   // sul
const CT_SPAWN = { x: 0, z: -62 }; // norte

// Armas: índice no weapon.select (PRESETS em weapons.js)
const SHOP = [
  { name: 'PISTOLA', idx: 0, price: 0 },
  { name: 'SMG', idx: 4, price: 1200 },
  { name: 'ESPINGARDA', idx: 2, price: 1800 },
  { name: 'RIFLE', idx: 1, price: 2700 },
  { name: 'SNIPER', idx: 5, price: 4750 }
];

// Textura procedural de grão e manchas: a cor de cada bloco tinge a textura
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

export function createCS(THREE, scene, world, state, camera, sun, renderer) {
  const colliders = world.colliders;
  const items = [];
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const allyPack = new Allies(THREE, scene, colliders);
  let groundMesh = null;
  let saved = null;
  let controlsRef = null;

  // Bloco sólido com altura: o topo é usado pelo parkour (degraus e caixas)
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

  // Só visual, sem colisão (pisos, faixas de site)
  const deco = (x, y, z, sx, sy, sz, color) => {
    items.push({ x: OX + x, y, z: OZ + z, sx, sy, sz, color });
  };

  // Cores de areia e madeira, no tom do mapa
  const SAND = 0xd8c08a;
  const SAND_DARK = 0xb89a62;
  const WALL = 0xe6d3a4;
  const WALL_DARK = 0xc2a46e;
  const CRATE = 0x9c7340;
  const CRATE_LIGHT = 0xb58a52;
  const SITE_A = 0xe0a040;
  const SITE_B = 0x7fa0b8;

  // ---------- Chão ----------
  const groundTex = noiseTexture(THREE, 256, 28, 1);
  groundTex.repeat.set(24, 36);
  groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(124, 164),
    new THREE.MeshLambertMaterial({ map: groundTex, color: SAND })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(OX, 0, OZ);
  scene.add(groundMesh);

  // Pisos dos sites (faixas coloridas, como no mapa original)
  deco(SITES.A.x, 0.03, SITES.A.z, 16, 0.06, 16, SITE_A);
  deco(SITES.B.x, 0.03, SITES.B.z, 16, 0.06, 16, SITE_B);

  // ---------- Perímetro ----------
  solid(-62, 0, 2, 5, 164, WALL);
  solid(62, 0, 2, 5, 164, WALL);
  solid(0, -82, 124, 5, 2, WALL);
  solid(0, 82, 124, 5, 2, WALL);

  // ---------- Região do CT (norte) ----------
  solid(-30, -62, 40, 4, 2, WALL);      // muro da base CT
  solid(30, -62, 40, 4, 2, WALL);
  solid(0, -70, 16, 2.4, 10, WALL_DARK); // caixa central da base CT
  solid(-44, -50, 8, 2, 6, CRATE);
  solid(44, -54, 6, 2.4, 6, CRATE);

  // Corredor de A (leste): muro longo que liga a base CT ao site A
  solid(20, -30, 2, 4, 56, WALL);
  solid(40, -62, 2, 4, 30, WALL);

  // ---------- Site A (leste, perto do CT) ----------
  solid(34, -40, 14, 1.2, 2, WALL_DARK);   // degrau de entrada
  solid(26, -28, 4, 2.2, 4, CRATE);
  solid(40, -26, 4, 1.2, 4, CRATE_LIGHT);
  solid(34, -20, 6, 2.4, 3, CRATE);
  solid(50, -34, 2, 3, 10, WALL);

  // ---------- Região do T (sul) ----------
  solid(-30, 62, 40, 4, 2, WALL);
  solid(30, 62, 40, 4, 2, WALL);
  solid(0, 70, 16, 2.4, 10, WALL_DARK);
  solid(44, 50, 8, 2, 6, CRATE);
  solid(-44, 54, 6, 2.4, 6, CRATE);

  // Corredor de B (oeste): muro longo que liga a base T ao site B
  solid(-20, 30, 2, 4, 56, WALL);
  solid(-40, 62, 2, 4, 30, WALL);

  // ---------- Site B (oeste, perto do T) ----------
  solid(-34, 40, 14, 1.2, 2, WALL_DARK);
  solid(-26, 28, 4, 2.2, 4, CRATE);
  solid(-40, 26, 4, 1.2, 4, CRATE_LIGHT);
  solid(-34, 20, 6, 2.4, 3, CRATE);
  solid(-50, 34, 2, 3, 10, WALL);

  // ---------- Meio do mapa ----------
  // Muro central com duas passagens
  solid(-30, 0, 40, 4, 2, WALL_DARK);
  solid(30, 0, 40, 4, 2, WALL_DARK);
  // Caixas e colunas de cobertura
  solid(0, -12, 6, 2.4, 6, CRATE);
  solid(0, 12, 6, 2.4, 6, CRATE);
  solid(-12, -22, 4, 1.2, 4, CRATE_LIGHT);
  solid(12, 22, 4, 1.2, 4, CRATE_LIGHT);
  solid(-54, 0, 2, 2.4, 14, WALL);       // beira leste/oeste do mapa
  solid(54, 0, 2, 2.4, 14, WALL);

  // Degraus para subir no meio (parkour)
  for (let i = 0; i < 4; i++) {
    solid(-4, -6 + i * 2, 3, (i + 1) * 0.6, 2, CRATE);
  }

  // ---------- Malha de desenho em lote ----------
  const mapTex = noiseTexture(THREE, 256, 40, 1);
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: mapTex });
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

  // Poeira no ar: partículas pequenas que flutuam devagar (só aparecem no CS)
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xf0e0b0, transparent: true, opacity: 0.45, depthWrite: false });
  const dust = new THREE.InstancedMesh(BOX, dustMat, 60);
  dust.visible = false;
  scene.add(dust);
  const dustSeeds = [];
  for (let i = 0; i < 60; i++) {
    dustSeeds.push({
      x: OX + (Math.random() * 2 - 1) * 60,
      y: 0.5 + Math.random() * 4,
      z: OZ + (Math.random() * 2 - 1) * 80,
      ph: Math.random() * Math.PI * 2
    });
  }
  const updateDust = (t) => {
    for (let i = 0; i < dustSeeds.length; i++) {
      const d = dustSeeds[i];
      p.set(d.x + Math.sin(t * 0.3 + d.ph) * 0.9, d.y + Math.sin(t * 0.5 + d.ph) * 0.3, d.z + Math.cos(t * 0.2 + d.ph) * 0.9);
      s.set(0.07, 0.07, 0.07);
      m.compose(p, q, s);
      dust.setMatrixAt(i, m);
    }
    dust.instanceMatrix.needsUpdate = true;
  };

  // Vinheta: escurece as bordas da tela, como uma lente de câmera
  const vignette = document.createElement('div');
  vignette.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:2;display:none;' +
    'background:radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(60,40,10,0.45) 100%);';
  document.body.appendChild(vignette);

  // Bomba (visual)
  const bomb = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: 0xe0493b }));
  bomb.scale.set(0.8, 0.5, 0.6);
  bomb.visible = false;
  scene.add(bomb);

  // Posição livre para bots e aliados (não nascem dentro de parede)
  const freeSpot = (x, z) => {
    for (let r = 0; r < 6; r++) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const px = x + Math.cos(ang) * r * 1.5;
        const pz = z + Math.sin(ang) * r * 1.5;
        const blocked = colliders.some(co =>
          px + 0.5 > co.minX && px - 0.5 < co.maxX && pz + 0.5 > co.minZ && pz - 0.5 < co.maxZ && (co.top ?? 99) > 0.6
        );
        if (!blocked) return { x: px, z: pz };
      }
    }
    return { x, z };
  };

  // ---------- Compra ----------
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;display:none;' +
    'background:#0b1218f2;color:#fff;border-radius:12px;padding:14px;min-width:260px;' +
    'font:700 14px system-ui,Arial,sans-serif;pointer-events:auto;';
  panel.innerHTML = '<div style="letter-spacing:2px;margin-bottom:10px;">COMPRA (B abre e fecha)</div>';

  const buy = (item) => {
    if (phase !== 'buy' || !weaponRef) return;
    if (money < item.price) return;
    money -= item.price;
    weaponRef.select(item.idx);
    weaponRef.ammo = weaponRef.preset.mag;
    weaponRef.reloadT = 0;
  };

  for (const item of SHOP) {
    const b = document.createElement('button');
    b.style.cssText =
      'display:flex;justify-content:space-between;width:100%;padding:10px;margin:4px 0;border:0;' +
      'border-radius:8px;background:#ffffff1a;color:#fff;font:700 13px system-ui,Arial,sans-serif;';
    b.textContent = item.name;
    const price = document.createElement('span');
    price.textContent = item.price ? `$${item.price}` : 'grátis';
    b.appendChild(price);
    b.addEventListener('click', () => buy(item));
    panel.appendChild(b);
  }
  const close = document.createElement('button');
  close.textContent = 'FECHAR';
  close.style.cssText =
    'width:100%;padding:10px;margin-top:8px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;';
  close.addEventListener('click', () => { panel.style.display = 'none'; });
  panel.appendChild(close);
  document.body.appendChild(panel);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyB' && phase === 'buy') {
      panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    }
  });

  // ---------- Estado da partida ----------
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
  let matchOver = false;
  let active = false;
  let weaponRef = null;
  let dustT = 0;

  const tAlive = (player) => (state.hp > 0 ? 1 : 0) + allyPack.list.filter(a => a.hp > 0 && !a.dead).length;
  const showBuy = (on) => { panel.style.display = on ? 'block' : 'none'; };
  const siteWorld = (site) => ({ x: OX + site.x, z: OZ + site.z });

  // Objetivo do CT: defender A ou B; depois da plantação, ir até a bomba
  const ctGoal = (e) => {
    if (planted) return siteWorld(plantedSite);
    return siteWorld(e.index % 2 === 0 ? SITES.A : SITES.B);
  };

  // Objetivo do T: dois aliados vão para A, os outros para B; depois da plantação, protegem a bomba
  const tGoal = (a) => {
    if (planted) return { ...siteWorld(plantedSite), hold: false };
    const site = a.index < 2 ? SITES.A : SITES.B;
    return { ...siteWorld(site), hold: false };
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

  // Começa uma rodada: reseta bots, aliados, bomba, posição e vida do jogador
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

    camera.position.set(OX + T_SPAWN.x, 1.7, OZ + T_SPAWN.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(0, 0, 0);
    if (controlsRef) {
      controlsRef.yaw = 0;
      controlsRef.pitch = 0;
    }
    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    state.hp = 100;

    phase = 'buy';
    phaseT = BUY_TIME;
    showBuy(true);
  };

  // Visual: névoa de calor, céu claro, sombra do sol e alcance de desenho maior. Guarda o original.
  const applyVisual = () => {
    saved = {
      fogColor: scene.fog.color.getHex(),
      fogNear: scene.fog.near,
      fogFar: scene.fog.far,
      bg: scene.background ? scene.background.getHex() : 0x9bc4d5,
      sunPos: sun.position.clone(),
      castShadow: sun.castShadow,
      shadowEnabled: renderer.shadowMap.enabled,
      camFar: camera.far,
      skyScale: world.sky.scale.x
    };

    scene.fog.color.set(0xe3cfa3);
    scene.fog.near = 110;
    scene.fog.far = 380;
    camera.far = 430;
    camera.updateProjectionMatrix();
    world.sky.scale.setScalar(2.4);
    scene.background = new THREE.Color(0xcfe2e8);

    renderer.shadowMap.enabled = true;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.bias = -0.0008;
    const sc = sun.shadow.camera;
    sc.left = -150;
    sc.right = 150;
    sc.top = 150;
    sc.bottom = -150;
    sc.near = 1;
    sc.far = 320;
    sc.updateProjectionMatrix();
    sun.position.set(OX - 90, 110, OZ + 50);
    sun.target.position.set(OX, 0, OZ);
    if (!sun.target.parent) scene.add(sun.target);
    sun.target.updateMatrixWorld();

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    groundMesh.receiveShadow = true;
    vignette.style.display = 'block';
    dust.visible = true;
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
    camera.far = saved.camFar;
    camera.updateProjectionMatrix();
    world.sky.scale.setScalar(saved.skyScale);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    groundMesh.receiveShadow = false;
    vignette.style.display = 'none';
    dust.visible = false;
    showBuy(false);
    saved = null;
    active = false;
  };

  // Entra no modo: zera a partida e começa a primeira compra
  const enter = (enemies, player, weapon, controls) => {
    controlsRef = controls || null;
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

  const endRound = (winner) => {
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
    if (wonT >= WIN) {
      matchOver = true;
      return 'match_T';
    }
    if (wonCT >= WIN) {
      matchOver = true;
      return 'match_CT';
    }
    return winner === 'T' ? 'win_T' : 'win_CT';
  };

  // Retorna um evento: 'idle', 'buy', 'live', 'planted', 'win_T', 'win_CT', 'match_T' ou 'match_CT'
  const update = (dt, player, enemies, weapon) => {
    dustT += dt;
    if (saved) updateDust(dustT);
    if (!active || matchOver) return 'idle';
    weaponRef = weapon;
    const ct = enemies.list.filter(e => e.alive).length;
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

    // Rodada
    phaseT -= dt;

    // Plantar: T dentro de um site, sem CT ali, por 3 segundos
    if (!planted) {
      let inside = null;
      const units = [{ x: camera.position.x, z: camera.position.z, ok: state.hp > 0 }]
        .concat(allyPack.list.filter(a => a.hp > 0 && !a.dead).map(a => ({ x: a.x, z: a.z, ok: true })));
      for (const u of units) {
        if (!u.ok) continue;
        for (const key of ['A', 'B']) {
          const w = siteWorld(SITES[key]);
          if (Math.hypot(u.x - w.x, u.z - w.z) < SITE_R) inside = key;
        }
      }
      const ctInside = inside && enemies.list.some(e => {
        if (!e.alive) return false;
        const w = siteWorld(SITES[inside]);
        return Math.hypot(e.x - w.x, e.z - w.z) < SITE_R;
      });
      if (inside && !ctInside) {
        plantProgress += dt;
        if (plantProgress >= PLANT_TIME) {
          planted = true;
          plantedSite = SITES[inside];
          bombT = BOMB_TIME;
          const w = siteWorld(plantedSite);
          bomb.position.set(w.x, 0.5, w.z);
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
          return endRound('CT');
        }
      } else {
        defuseProgress = 0;
      }
      if (bombT <= 0) {
        bomb.visible = false;
        return endRound('T');
      }
    }

    // Vitória por eliminação
    if (ct === 0 && !planted) return endRound('T');
    if (t === 0 && !planted) return endRound('CT');

    // Tempo acabou sem bomba plantada: CT vence
    if (phaseT <= 0 && !planted) return endRound('CT');

    return 'live';
  };

  const getScore = () => ({ T: wonT, CT: wonCT });
  const getMoney = () => money;
  const getPhase = () => ({ phase, phaseT: Math.max(0, phaseT), planted });

  return { enter, exit, update, getScore, getMoney, getPhase, buy, shop: SHOP, allyPack };
}
