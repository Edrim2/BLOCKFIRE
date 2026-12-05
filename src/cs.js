// Modo CS: 5 contra 5 com bomba. Você e seus aliados são T (plantam em A ou B).
// Os CT defendem os sites e desarmam a bomba. Economia completa (bônus de derrota,
// recompensa por arma, colete, capacete, kit), compra com trava de rodada, bomba
// com pickup/plant/defuse e bipes, utilitários (HE, flash, smoke, molotov) e HUD.
//
// As regras numéricas ficam em cs-rules.js e os mapas em cs-maps.js: aqui é só
// a parte visual/jogo, para as regras poderem ser testadas no Node.

import { Allies } from './allies.js';
import { AIPathing } from './ai.js';
import { MAPS, MATERIALS } from './cs-maps.js';
import {
  TIMES,
  ROUND_REWARD,
  createEconomy,
  lossBonus,
  roundReward,
  canBuy,
  findItem,
  applyDamage,
  defuseDuration,
  beepInterval,
  roundOutcome,
  planAttack
} from './cs-rules.js';

const OX = -600;
const OZ = 600;
const WIN = 7;
const SITE_R = 6;
const DEFUSE_R = 3.4;
const PICK_R = 2.4;
const BUY_RANGE = 16;

// Recompensa de abate pelo índice da arma em weapons.js
const KILL_BY_IDX = [300, 300, 900, 300, 600, 100]; // pistola, rifle, shotgun, HE, smg, sniper
const UTILITY_INDEX = { he: 3, molotov: 6, flash: 7, smoke: 8 };
const UTILITY_KEYS = new Set(Object.keys(UTILITY_INDEX));

// Textura procedural por material (sem arquivo de imagem)
function surfaceTexture(THREE, base, amp, repeat, style) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  // Padrão ruído simples que fica mais organizado
  for (let i = 0; i < img.data.length; i += 4) {
    // Ruído simplex-like distribuído em grade
    const gx = (i / 4) % size;
    const gy = Math.floor((i / 4) / size);
    const baseNoise = ( (gx * 0.0317 + gy * 0.0179) % 1 );
    const v = (baseNoise - 0.5) * 2 * amp;
    img.data[i] = Math.max(0, Math.min(255, base[0] + v));
    img.data[i + 1] = Math.max(0, Math.min(255, base[1] + v));
    img.data[i + 2] = Math.max(0, Math.min(255, base[2] + v));
    img.data[i + 3] = 255;
  }
  // Desenhar sobreposições de padrão dependendo do estilo
  if (style === 'brick') {
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 1.5;
    for (let y = 0; y < size; y += 16) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(size, y); g.stroke();
      const off = (y / 16) % 2 ? 16 : 0;
      for (let x = off; x < size; x += 32) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke();
      }
    }
    // Adicionar manchas de sujeira
    for (let k = 0; k < 20; k++) {
      const kx = (Math.random() * size) | 0;
      const ky = (Math.random() * size) | 0;
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.beginPath();
      g.arc(kx, ky, 1.5 + Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (style === 'wood') {
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 1;
    for (let x = 0; x < size; x += 12) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, size); g.stroke();
    }
    // Anéis de crescimento para dar textura de madeira
    for (let k = 0; k < 8; k++) {
      const radius = 10 + k * 14;
      g.strokeStyle = 'rgba(0,0,0,0.05)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(size/2, size/2, radius, 0, Math.PI * 2);
      g.stroke();
    }
  } else {
    // Padrão pedra/ concreto: blocos grosseiros
    for (let k = 0; k < 25; k++) {
      const kx = (Math.random() * size) | 0;
      const ky = (Math.random() * size) | 0;
      const cw = 8 + Math.random() * 12;
      const ch = 8 + Math.random() * 12;
      g.fillStyle = 'rgba(0,0,0,0.04)';
      g.fillRect(kx, ky, cw, ch);
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

// MATERIALS é { concreto: 0x..., gesso: 0x... }
function materialSpec(name) {
  const hex = MATERIALS[name] ?? 0xb9b6ad;
  if (name === 'tijolo') return { base: hexToRgb(hex), amp: 16, repeat: 4, style: 'brick' };
  if (name === 'gesso') return { base: hexToRgb(hex), amp: 10, repeat: 6, style: 'brick' };
  if (name === 'madeira') return { base: hexToRgb(hex), amp: 14, repeat: 2, style: 'wood' };
  if (name === 'metal') return { base: hexToRgb(hex), amp: 12, repeat: 2 };
  return { base: hexToRgb(hex), amp: 20, repeat: 20 };
}

export function createCS(THREE, scene, world, state, camera, sun, renderer) {
  const colliders = world.colliders;
  const allyPack = new Allies(THREE, scene, colliders, 'T');
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  let saved = null;
  let active = false;
  let matchOver = false;
  let weaponRef = null;
  let playerRef = null;
  let enemiesRef = null;
  let currentMap = null;

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.id = 'cs-hud';
  hud.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:8;' +
    'font:700 13px system-ui,Arial,sans-serif;color:#fff;text-shadow:0 1px 2px #0009;';

  hud.innerHTML = `
    <div id="cs-round" style="position:absolute;left:12px;top:54px;background:#0b1218d9;padding:6px 10px;border-radius:6px;line-height:1.35;">
      <div id="cs-phase" style="color:#ffd166;letter-spacing:1px;">AQUECIMENTO</div>
      <div id="cs-clock" style="font-size:18px;font-weight:900;">00:08</div>
      <div id="cs-sites" style="color:#9fb0c0;font-size:11px;"></div>
    </div>

    <div id="cs-bomb" style="position:absolute;left:50%;top:52px;transform:translateX(-50%);background:#0b1218d9;padding:5px 12px;border-radius:6px;display:none;color:#ff5a4a;font-weight:900;"></div>

    <div id="cs-feed" style="position:absolute;left:12px;top:132px;max-width:230px;line-height:1.5;font-size:12px;"></div>

    <div id="cs-gear" style="position:absolute;left:12px;bottom:168px;background:#0b1218c9;padding:6px 9px;border-radius:6px;line-height:1.5;font-size:12px;"></div>

    <div id="cs-nades" style="position:absolute;left:12px;bottom:214px;display:flex;gap:6px;pointer-events:auto;"></div>

    <canvas id="cs-radar" width="150" height="150" style="position:absolute;right:12px;bottom:168px;width:110px;height:110px;background:#0b1218c9;border-radius:8px;"></canvas>

    <div id="cs-plant" style="position:absolute;left:50%;bottom:210px;transform:translateX(-50%);width:220px;display:none;background:#0b1218d9;border-radius:6px;padding:4px 6px;font-size:11px;">
      <div id="cs-plant-label" style="margin-bottom:3px;">PLANTANDO</div>
      <div style="height:5px;background:#ffffff26;border-radius:3px;overflow:hidden;">
        <div id="cs-plant-fill" style="height:100%;width:0%;background:#ffd166;"></div>
      </div>
    </div>

    <div id="cs-hit" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:28px;color:#ff5a4a;opacity:0;font-weight:900;">✕</div>

    <button id="cs-buy-btn" style="position:absolute;left:50%;bottom:120px;transform:translateX(-50%);padding:9px 16px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font:900 13px system-ui,Arial,sans-serif;pointer-events:auto;display:none;">COMPRAR (B)</button>

    <div id="cs-board" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;background:#0b1218f2;border-radius:10px;padding:16px 22px;min-width:260px;font-size:14px;line-height:1.7;">
      <div style="text-align:center;letter-spacing:2px;margin-bottom:8px;color:#ffd166;">PLACAR</div>
      <div id="cs-board-body"></div>
      <div style="text-align:center;margin-top:8px;color:#9fb0c0;font-size:11px;">TAB PARA FECHAR</div>
    </div>
  `;
  document.body.appendChild(hud);
  hud.style.display = 'none';

  const roundEl = hud.querySelector('#cs-round');
  const phaseEl = hud.querySelector('#cs-phase');
  const clockEl = hud.querySelector('#cs-clock');
  const sitesEl = hud.querySelector('#cs-sites');
  const bombEl = hud.querySelector('#cs-bomb');
  const feedEl = hud.querySelector('#cs-feed');
  const gearEl = hud.querySelector('#cs-gear');
  const nadesEl = hud.querySelector('#cs-nades');
  const radar = hud.querySelector('#cs-radar');
  const radarCtx = radar.getContext('2d');
  const plantEl = hud.querySelector('#cs-plant');
  const plantLabel = hud.querySelector('#cs-plant-label');
  const plantFill = hud.querySelector('#cs-plant-fill');
  const hitEl = hud.querySelector('#cs-hit');
  const buyBtn = hud.querySelector('#cs-buy-btn');
  const boardEl = hud.querySelector('#cs-board');
  const boardBody = hud.querySelector('#cs-board-body');

  // Botões de granada para o celular (aparecem só quando você tem a granada)
  const nadeBtns = {};
  for (const [key, label, color] of [
    ['he', 'HE', '#ff9f1c'],
    ['flash', 'FLASH', '#ffffff'],
    ['smoke', 'SMOKE', '#b9c6cf'],
    ['molotov', 'MOLOTOV', '#ff6a1a']
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.cssText =
      'padding:7px 9px;border:0;border-radius:7px;font:900 11px system-ui,Arial,sans-serif;' +
      `background:${color};color:#1c1c1c;pointer-events:auto;display:none;`;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      press(key);
    });
    nadesEl.appendChild(b);
    nadeBtns[key] = { el: b, label };
  }

  // Overlay de flashbang
  const flashEl = document.createElement('div');
  flashEl.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:40;';
  document.body.appendChild(flashEl);

  // ---------- Compra ----------
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:35;display:none;' +
    'background:#0b1218f5;color:#fff;border-radius:12px;padding:14px;width:min(92vw,430px);' +
    'max-height:78vh;overflow:auto;font:700 13px system-ui,Arial,sans-serif;pointer-events:auto;';
  panel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<div style="letter-spacing:2px;font-size:16px;">COMPRA</div>' +
      '<div id="cs-money" style="color:#b7ff8a;font-size:16px;">$800</div>' +
    '</div>' +
    '<div id="cs-buy-list"></div>' +
    '<button id="cs-refund" style="width:100%;padding:9px;margin-top:8px;border:0;border-radius:8px;background:#2d6b45;color:#fff;font-weight:800;display:none;">REEMBOLSAR ÚLTIMA COMPRA</button>' +
    '<button id="cs-close" style="width:100%;padding:10px;margin-top:8px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;">FECHAR</button>';
  document.body.appendChild(panel);
  const buyList = panel.querySelector('#cs-buy-list');
  const moneyEl = panel.querySelector('#cs-money');
  const refundBtn = panel.querySelector('#cs-refund');
  panel.querySelector('#cs-close').addEventListener('click', () => showBuy(false));
  refundBtn.addEventListener('click', () => refundLast());
  buyBtn.addEventListener('click', () => showBuy(panel.style.display === 'none' ? true : false));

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
    const mat = new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.6, depthWrite: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 8), mat);
    m.position.set(x, 2, z);
    scene.add(m);
    fx.push({ kind: 'smoke', mesh: m, life: 12, max: 12, x, z, r: 4.5 });
  };
  const addFire = (x, z) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.55, depthWrite: false });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 1.1, 12), mat);
    m.position.set(x, 0.6, z);
    scene.add(m);
    fx.push({ kind: 'fire', mesh: m, life: 7, max: 7, x, z, r: 4, tick: 0 });
  };
  const updateFx = (dt) => {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.life -= dt;
      if (f.kind === 'mesh') {
        f.mesh.material.opacity = Math.max(0, f.life / f.max) * 0.9;
        f.mesh.scale.multiplyScalar(1 + dt * 6);
      } else if (f.kind === 'smoke') {
        f.mesh.material.opacity = 0.6 * Math.min(1, f.life / 2);
        f.mesh.rotation.y += dt * 0.4;
      } else if (f.kind === 'fire') {
        f.mesh.material.opacity = 0.55 * Math.min(1, f.life / 1.5);
        f.mesh.rotation.y += dt * 1.2;
        f.tick -= dt;
        if (f.tick <= 0) {
          f.tick = 0.5;
          if (enemiesRef) enemiesRef.damageArea(f.x, f.z, f.r, 12);
          if (playerRef && state.hp > 0 && Math.hypot(camera.position.x - f.x, camera.position.z - f.z) < f.r) {
            damagePlayer(10);
          }
        }
      }
      if (f.life <= 0) {
        scene.remove(f.mesh);
        // Libera o material (e a geometria própria) para não vazar memória
        f.mesh.material?.dispose?.();
        if (f.kind !== 'mesh') f.mesh.geometry?.dispose?.();
        fx.splice(i, 1);
      }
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

  // ---------- Bomba ----------
  const bombMat = new THREE.MeshLambertMaterial({ color: 0xe0493b });
  const bomb = new THREE.Mesh(BOX, bombMat);
  bomb.scale.set(0.8, 0.5, 0.6);
  bomb.visible = false;
  scene.add(bomb);
  const bombState = { state: 'ground', carrier: null, x: 0, z: 0 };

  // ---------- Estado da partida ----------
  let eco = createEconomy();
  let money = eco.money;
  let wonT = 0, wonCT = 0;
  let round = 0;
  let phase = 'warmup', phaseT = TIMES.warmup;
  let planted = false, plantedSite = null, plantedKey = null;
  let plantProgress = 0, plantHolder = null;
  let defuseProgress = 0, defuser = null;
  let bombT = 0;
  let tLoss = 0, ctLoss = 0;
  let prevEnemyAlive = 0;
  let ctEnemyPool = [];
  let armor = 0, helmet = false, kit = false;
  let nades = { he: 0, flash: 0, smoke: 0, molotov: 0 };
  let blindT = 0;
  let kills = 0, deaths = 0;
  let owned = new Set(['pistol']);
  let lastBuy = null;
  let time = 0;
  let beepT = 0;
  let spectating = false;
  let lastHitAt = -999;
  let lastPrimaryWeapon = 0;
  let savedWeaponCallbacks = null;

  let tPlan = [];
  let lastRoundPlayerDead = false;
  let lastEvent = 'idle';

  const aliveAllies = () => allyPack.list.filter(a => !a.dead && a.hp > 0).length;
  const tAlive = () => (state.hp > 0 ? 1 : 0) + aliveAllies();
  const ctAlive = () => (enemiesRef ? enemiesRef.list.filter(e => e.alive).length : 0);
  const tSpawn = () => ({ x: OX + currentMap.tSpawn.x, z: OZ + currentMap.tSpawn.z });
  const sitePos = (key) => ({ x: OX + currentMap.sites[key].x, z: OZ + currentMap.sites[key].z });

  // ---------- Áudio simples da bomba ----------
  let audioCtx = null;
  function beep(freq = 900, dur = 0.07, gain = 0.05) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.value = gain;
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch {
      // sem áudio: o jogo continua
    }
  }

  // ---------- Mapa ----------
  let mapMeshes = [];
  let mapColliders = [];
  const matCache = new Map();

  function matFor(name) {
    if (matCache.has(name)) return matCache.get(name);
    let spec;
    if (name === 'siteA') spec = { base: [255, 122, 28], amp: 8, repeat: 4 };
    else if (name === 'siteB') spec = { base: [58, 123, 213], amp: 8, repeat: 4 };
    else spec = materialSpec(name);
    const m = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: surfaceTexture(THREE, spec.base, spec.amp, spec.repeat, spec.style)
    });
    matCache.set(name, m);
    return m;
  }

  function clearMap() {
    for (const m of mapMeshes) scene.remove(m);
    mapMeshes = [];
    for (const c of mapColliders) {
      const i = colliders.indexOf(c);
      if (i >= 0) colliders.splice(i, 1);
    }
    mapColliders = [];
    AIPathing.invalidate(colliders);
  }

  function buildMap(map) {
    clearMap();
    currentMap = map;

    const items = [];
    const push = (x, z, sx, h, sz, color, collide = true, y = null) => {
      items.push({ x: OX + x, y: y == null ? h / 2 : y, z: OZ + z, sx, sy: h, sz, color });
      if (collide) {
        const c = {
          minX: OX + x - sx / 2, maxX: OX + x + sx / 2,
          minY: 0, maxY: h, bottom: 0, top: h,
          minZ: OZ + z - sz / 2, maxZ: OZ + z + sz / 2
        };
        colliders.push(c);
        mapColliders.push(c);
      }
    };

    // Chão e marcações dos sites
    items.push({ x: OX, y: -0.1, z: OZ, sx: map.ground[0], sy: 0.2, sz: map.ground[1], color: 'concreto' });
    for (const key of ['A', 'B']) {
      const s = map.sites[key];
      items.push({
        x: OX + s.x, y: 0.04, z: OZ + s.z, sx: 14, sy: 0.06, sz: 14,
        color: key === 'A' ? 'siteA' : 'siteB'
      });
    }

    for (const b of map.blocks) {
      push(b[0], b[1], b[2], b[3], b[4], b[5], b[6] !== false);
    }

    const groups = new Map();
    for (const it of items) {
      if (!groups.has(it.color)) groups.set(it.color, []);
      groups.get(it.color).push(it);
    }

    const m4 = new THREE.Matrix4();
    const pv = new THREE.Vector3();
    const sv = new THREE.Vector3();
    const qv = new THREE.Quaternion();
    for (const [color, list] of groups) {
      const mesh = new THREE.InstancedMesh(BOX, matFor(color), list.length);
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
      mapMeshes.push(mesh);
    }

    sitesEl.textContent = `A ${map.sites.A.x},${map.sites.A.z} · B ${map.sites.B.x},${map.sites.B.z}`;
    AIPathing.invalidate(colliders);
  }

  // ---------- HUD: helpers ----------
  let feed = [];
  function renderFeed() {
    feedEl.innerHTML = feed
      .map(f => `<div style="color:${f.color}">${f.who} <span style="color:#cfd8e3">${f.what}</span></div>`)
      .join('');
  }
  function addFeed(who, what, color = '#fff') {
    feed.unshift({ who, what, color, life: 5 });
    if (feed.length > 5) feed.pop();
    renderFeed();
  }
  function tickFeed(dt) {
    if (!feed.length) return;
    let expired = false;
    for (const f of feed) {
      f.life -= dt;
      if (f.life <= 0) expired = true;
    }
    if (expired) {
      feed = feed.filter(f => f.life > 0);
      renderFeed();
    }
  }

  let hitTimer = 0;
  function hitMarker(head, killed) {
    hitEl.textContent = killed ? 'KILL!' : '✕';
    hitEl.style.fontSize = killed ? '22px' : '28px';
    hitEl.style.color = head || killed ? '#ff3030' : '#ffffff';
    hitEl.style.opacity = '1';
    hitTimer = 0.18;
  }

  // ---------- Compra ----------
  function ownedSnapshot() {
    return { armor, helmet, kit, weapons: owned, nades };
  }

  function refreshBuy() {
    moneyEl.textContent = `$${eco.money}`;
    for (const btn of buyList.querySelectorAll('button[data-id]')) {
      const item = findItem(btn.dataset.id);
      if (!item) continue;
      const ok = canBuy(eco, item, ownedSnapshot());
      btn.disabled = !ok;
      btn.style.opacity = ok ? '1' : '0.4';
      btn.style.cursor = ok ? 'pointer' : 'default';
    }
    refundBtn.style.display = lastBuy && phase === 'buy' ? 'block' : 'none';
    refundBtn.textContent = lastBuy
      ? `REEMBOLSAR ${lastBuy.name} (+$${lastBuy.price})`
      : 'REEMBOLSAR';
  }

  function addBuySection(title, ids) {
    const h = document.createElement('div');
    h.textContent = title;
    h.style.cssText = 'color:#9fb0c0;letter-spacing:1px;font-size:11px;margin:10px 0 4px;';
    buyList.appendChild(h);
    for (const id of ids) {
      const item = findItem(id);
      if (!item) continue;
      const b = document.createElement('button');
      b.dataset.id = id;
      b.style.cssText =
        'display:flex;justify-content:space-between;width:100%;padding:9px 10px;margin:3px 0;' +
        'border:0;border-radius:8px;background:#ffffff14;color:#fff;font:700 13px system-ui,Arial,sans-serif;';
      b.innerHTML = `<span>${item.name}</span><span style="color:#b7ff8a">$${item.price}</span>`;
      b.addEventListener('click', () => buyItem(id));
      buyList.appendChild(b);
    }
  }

  addBuySection('ARMAS', ['rifle', 'smg', 'shotgun', 'sniper', 'm59', 'pistol']);
  addBuySection('PROTEÇÃO', ['kevlar', 'helmet', 'kit']);
  addBuySection('GRANADAS', ['he', 'flash', 'smoke', 'molotov']);

  function showBuy(on) {
    if (on && phase !== 'buy') return;
    panel.style.display = on ? 'block' : 'none';
    if (on) refreshBuy();
  }

  function applyWeaponSet(preferredIndex = null) {
    if (!weaponRef) return;
    const allowed = new Set();
    for (const item of owned) {
      const it = findItem(item);
      if (it && it.idx != null) allowed.add(it.idx);
    }
    if (!allowed.has(0)) allowed.add(0);
    for (const type of UTILITY_KEYS) {
      if ((nades[type] || 0) > 0) allowed.add(UTILITY_INDEX[type]);
    }
    weaponRef.allowed = allowed;
    weaponRef.setInventoryMode?.('tactical');
    const primaryList = [...allowed].filter(i => i !== 0 && !weaponRef.presets?.[i]?.throwable && !weaponRef.presets?.[i]?.secondary);
    weaponRef.tacticalPrimary = primaryList.includes(preferredIndex) ? preferredIndex : (primaryList[0] ?? null);
    weaponRef.tacticalSecondary = 0;
    const grenadeList = [...allowed].filter(i => weaponRef.presets?.[i]?.throwable);
    weaponRef.tacticalGrenade = grenadeList[0] ?? null;
    weaponRef.refreshHotbar?.();
    if (!allowed.has(weaponRef.index)) {
      const fallback = preferredIndex != null && allowed.has(preferredIndex)
        ? preferredIndex
        : (allowed.has(0) ? 0 : allowed.values().next().value);
      if (fallback != null) weaponRef.select(fallback);
    }
  }

  function syncUtilityAmmo() {
    if (!weaponRef) return;
    for (const type of UTILITY_KEYS) {
      const idx = UTILITY_INDEX[type];
      const ammo = nades[type] > 0 ? 1 : 0;
      if (weaponRef.state[idx]) weaponRef.state[idx] = { ammo, reloadT: 0 };
      if (weaponRef.index === idx) {
        weaponRef.ammo = ammo;
        weaponRef.reloadT = 0;
      }
    }
    weaponRef.updateLabel?.();
  }

  function equipUtility(type) {
    if (!weaponRef || !UTILITY_KEYS.has(type) || (nades[type] || 0) <= 0) return false;
    if (!['buy', 'live'].includes(phase) || state.hp <= 0) return false;
    if (!weaponRef.preset?.utilityType) lastPrimaryWeapon = weaponRef.index;
    const idx = UTILITY_INDEX[type];
    applyWeaponSet();
    syncUtilityAmmo();
    weaponRef.select(idx);
    weaponRef.refreshHotbar?.();
    addFeed('UTILITÁRIO', `${type.toUpperCase()} EQUIPADA · CLIQUE PARA LANÇAR`, '#b7ff8a');
    return true;
  }

  function onUtilityShot(type) {
    if (!UTILITY_KEYS.has(type) || !weaponRef) return;
    nades[type] = Math.max(0, (nades[type] || 0) - 1);
    const idx = UTILITY_INDEX[type];
    const remaining = nades[type];
    if (remaining > 0) {
      if (weaponRef.state[idx]) weaponRef.state[idx] = { ammo: 1, reloadT: 0 };
      if (weaponRef.index === idx) weaponRef.ammo = 1;
    } else {
      if (weaponRef.state[idx]) weaponRef.state[idx] = { ammo: 0, reloadT: 0 };
    }
    applyWeaponSet(lastPrimaryWeapon);
    syncUtilityAmmo();
    addFeed('UTILITÁRIO', `${type.toUpperCase()} LANÇADA`, '#b7ff8a');
  }

  function onUtilityExplode(type, pos, radius) {
    if (!enemiesRef || !pos) return;
    if (type === 'smoke') {
      addSmoke(pos.x, pos.z);
      addFeed('SMOKE', 'COBRINDO A ÁREA', '#b7ff8a');
      return;
    }
    if (type === 'flash') {
      addFlash(pos.x, 1.5, pos.z, 0xffffff, 2.4, 0.35);
      const playerDistance = Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z);
      const playerVisible = enemiesRef.lineOfSight(pos.x, pos.z, camera.position.x, camera.position.z);
      if (playerVisible && playerDistance < radius) {
        blindT = Math.max(blindT, 2.6 * (1 - playerDistance / radius));
      }
      for (const e of enemiesRef.list) {
        if (!e.alive || e.dead) continue;
        const d = Math.hypot(e.x - pos.x, e.z - pos.z);
        if (d < radius && enemiesRef.lineOfSight(pos.x, pos.z, e.x, e.z)) {
          e.blindT = Math.max(e.blindT || 0, 3.2 * (1 - d / radius));
        }
      }
      addFeed('FLASH', 'EXPLODIU', '#b7ff8a');
    }
  }

  function fillWeapon(idx) {
    if (!weaponRef) return;
    const p = (weaponRef.presets && weaponRef.presets[idx]) || weaponRef.preset;
    const utilityAmmo = p.utilityType ? Math.min(1, nades[p.utilityType] || 0) : p.mag;
    weaponRef.state[idx].ammo = utilityAmmo;
    weaponRef.state[idx].reloadT = 0;
    weaponRef.ammo = utilityAmmo;
    weaponRef.reloadT = 0;
    const prop = p.reserve || 0;
    weaponRef.reserveAmmo[idx] = prop * p.mag;
    weaponRef.select(idx);
  }

  function buyItem(id) {
    if (phase !== 'buy' || matchOver) return false;
    const item = findItem(id);
    if (!item) return false;
    if (!canBuy(eco, item, ownedSnapshot())) return false;
    if (!eco.spend(item.price)) return false;

    let undo = () => {};
    if (item.kind === 'weapon') {
      const before = weaponRef ? weaponRef.index : 0;
      owned.add(item.id);
      applyWeaponSet();
      fillWeapon(item.idx);
      undo = () => {
        owned.delete(item.id);
        applyWeaponSet();
        if (weaponRef) weaponRef.select(before);
      };
    } else if (item.kind === 'armor') {
      const before = armor;
      armor = 100;
      const oldHp = state.hp;
      state.hp = Math.min(175, state.hp + 50);
      undo = () => { armor = before; state.hp = oldHp; };
    } else if (item.kind === 'helmet') {
      helmet = true;
      const oldHp = state.hp;
      state.hp = Math.min(175, state.hp + 25);
      undo = () => { helmet = false; state.hp = oldHp; };
    } else if (item.kind === 'kit') {
      kit = true;
      undo = () => { kit = false; };
    } else if (item.kind === 'nade') {
      nades[item.nade]++;
      applyWeaponSet();
      syncUtilityAmmo();
      undo = () => {
        nades[item.nade] = Math.max(0, nades[item.nade] - 1);
        applyWeaponSet();
        syncUtilityAmmo();
      };
    }

    lastBuy = { name: item.name, price: item.price, undo };
    addFeed('COMPRA', item.name, '#b7ff8a');
    beep(1200, 0.05, 0.03);
    refreshBuy();
    return true;
  }

  function refundLast() {
    if (phase !== 'buy' || !lastBuy) return;
    lastBuy.undo();
    eco.add(lastBuy.price);
    addFeed('REEMBOLSO', lastBuy.name, '#ffd166');
    lastBuy = null;
    refreshBuy();
  }

  // ---------- Dano no jogador (com colete/capacete) ----------
  function damagePlayer(amount) {
    if (state.hp <= 0) return;
    const r = applyDamage({ hp: state.hp, armor, helmet }, amount);
    state.hp = r.hp;
    armor = r.armor;
    if (r.dead) {
      deaths++;
      playerDied();
    }
  }

  function playerDied() {
    playerRef.frozen = true;
    weaponRef.locked = true;
    weaponRef.clearTriggers?.();
    addFeed('VOCÊ', 'MORREU', '#ff5a4a');
    beep(140, 0.25, 0.05);
  }

  // ---------- Utilitários ----------
  const tmpDir = new THREE.Vector3();
  function aimAhead(dist) {
    camera.getWorldDirection(tmpDir);
    tmpDir.y = 0;
    tmpDir.normalize();
    return {
      x: camera.position.x + tmpDir.x * dist,
      z: camera.position.z + tmpDir.z * dist,
      dir: tmpDir
    };
  }

  function useHE() { return equipUtility('he'); }
  function useFlash() { return equipUtility('flash'); }
  function useSmoke() { return equipUtility('smoke'); }
  function useMolotov() { return equipUtility('molotov'); }

  // ---------- Entrada (teclado + botões) ----------
  const queue = { buy: 0, he: 0, flash: 0, smoke: 0, molotov: 0, board: 0 };
  function press(action) {
    if (action in queue) queue[action]++;
  }
  window.CSInput = { press, buy: () => press('buy') };

  const keyHandler = (e) => {
    if (!active || !startedCheck()) return;
    if (e.repeat) return;
    const k = e.code;
    if (k === 'KeyB') { press('buy'); e.preventDefault(); }
    else if (k === 'KeyG') { press('he'); e.preventDefault(); }
    else if (k === 'KeyF') { press('flash'); e.preventDefault(); }
    else if (k === 'KeyX') { press('smoke'); e.preventDefault(); }
    else if (k === 'KeyV') { press('molotov'); e.preventDefault(); }
    else if (k === 'Tab') { press('board'); e.preventDefault(); }
  };
  window.addEventListener('keydown', keyHandler);

  // O main.js liga este aviso quando a partida começou
  function startedCheck() {
    return active && !matchOver;
  }

  function consumeInput() {
    while (queue.buy > 0) {
      queue.buy--;
      if (phase === 'buy') showBuy(panel.style.display === 'none');
    }
    while (queue.he > 0) { queue.he--; useHE(); }
    while (queue.flash > 0) { queue.flash--; useFlash(); }
    while (queue.smoke > 0) { queue.smoke--; useSmoke(); }
    while (queue.molotov > 0) { queue.molotov--; useMolotov(); }
    while (queue.board > 0) {
      queue.board--;
      if (boardEl.style.display === 'none') {
        boardEl.style.display = 'block';
        refreshBoard();
      } else {
        boardEl.style.display = 'none';
      }
    }
  }

  function refreshBoard() {
    const sc = currentMap ? currentMap.name : 'CS';
    boardBody.innerHTML =
      `<div style="display:flex;justify-content:space-between;"><span style="color:#ff9f1c;">TERRORISTAS</span><b>${wonT}</b></div>` +
      `<div style="display:flex;justify-content:space-between;"><span style="color:#3a7bd5;">CONTRATERRORISTAS</span><b>${wonCT}</b></div>` +
      `<div style="height:1px;background:#ffffff22;margin:8px 0;"></div>` +
      `<div>MAPA: <b>${sc}</b></div>` +
      `<div>RODADA: <b>${round}</b> · PRIMEIRO A ${WIN}</div>` +
      `<div>ABATES: <b>${kills}</b> · MORTES: <b>${deaths}</b></div>` +
      `<div>DINHEIRO: <b style="color:#b7ff8a;">$${eco.money}</b></div>` +
      `<div>COLETE: <b>${armor}</b>${helmet ? ' + CAPACETE' : ''}</div>`;
  }

  // ---------- Rodada ----------
  const freeSpot = (x, z) => {
    for (let r = 0; r < 8; r++) {
      for (let k = 0; k < 10; k++) {
        const ang = (k * Math.PI) / 5;
        const px = x + Math.cos(ang) * r * 1.4;
        const pz = z + Math.sin(ang) * r * 1.4;
        const blocked = colliders.some(c =>
          px + 0.5 > c.minX && px - 0.5 < c.maxX &&
          pz + 0.5 > c.minZ && pz - 0.5 < c.maxZ &&
          (c.top ?? 99) > 0.6
        );
        if (!blocked) return { x: px, z: pz };
      }
    }
    return { x, z };
  };

  function placeEnemies() {
    const enemies = enemiesRef;
    const reusable = ctEnemyPool.length ? ctEnemyPool.slice(0, 5) : enemies.list.filter(e => e.team === 'CT' || e.csManaged).slice(0, 5);
    for (const e of enemies.list) if (!reusable.includes(e)) scene.remove(e.group);
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;
    enemies.downMode = false;

    const spawn = { x: OX + currentMap.ctSpawn.x, z: OZ + currentMap.ctSpawn.z };
    for (let i = 0; i < 5; i++) {
      const spot = freeSpot(spawn.x + (i - 2) * 3, spawn.z + ((i % 2) * 2 - 1));
      let e = reusable[i];
      if (!e) {
        enemies.spawn(spot.x, spot.z, 'CT');
        e = enemies.list[enemies.list.length - 1];
        e.csManaged = true;
      } else {
        scene.add(e.group);
        e.x = spot.x; e.z = spot.z; e.homeX = spot.x; e.homeZ = spot.z; e.yaw = 0;
        e.group.position.set(spot.x, 0, spot.z);
        e.group.rotation.set(0, 0, 0);
        e.group.visible = true;
        e.hp = 100 * (enemies.tuning?.hp || 1);
        e.alive = true; e.dead = false; e.down = false; e.state = 'idle'; e.cooldown = 1 + Math.random();
        e.lastSeen = null; e.lostT = 0; e.deathT = 0; e.targetRef = null;
        e.cachedTarget = null; e.targetVisible = false; e.sensorT = Math.random() * 0.14; e.blindT = 0;
        e.moveVX = 0; e.moveVZ = 0; e.burstLeft = 0; e.burstPause = 0;
        e.patrolT = 0; e.slideT = 0; e.slideCooldown = 2 + Math.random() * 3;
        e.slideVX = 0; e.slideVZ = 0; e.underFire = 0; e.iceCd = 0;
        e.rescueTarget = null; e.navRoute = null; e.navTimer = 0; e.navGoal = null; e.navGoalCached = null;
        e.alertStamp = -1; e.csManaged = true;
        e.legL?.rotation.set(0, 0, 0); e.legR?.rotation.set(0, 0, 0); e.arm?.rotation.set(0, 0, 0);
        for (const hitbox of e.hitboxes || []) {
          hitbox.visible = true;
          hitbox.userData.enemy = e;
          enemies.hitboxes.push(hitbox);
        }
        enemies.list.push(e);
      }
      e.x = spot.x; e.z = spot.z; e.group.position.set(spot.x, 0, spot.z);
      e.index = i;
      e.role = i < 2 ? 'cauteloso' : (i < 4 ? 'agressivo' : 'flanqueador');
      e.hasKit = i < 2 || Math.random() < 0.35;
      e.team = 'CT';
      e.ctSite = i % 2 === 0 ? 'A' : 'B';
      const routeSite = sitePos(e.ctSite);
      const routeOffset = (i - 2) * 2.2;
      e.navRoute = []; e.navGoalCached = { x: routeSite.x + routeOffset, z: routeSite.z + routeOffset };
      e.navTimer = 0.12 + Math.random() * 0.85;
    }
    ctEnemyPool = reusable.length >= 5 ? reusable : enemies.list.slice(0, 5);
    prevEnemyAlive = enemies.list.length;
  }

  const ctGoal = (e) => {
    if (planted && plantedSite) return sitePos(plantedKey);
    const key = e.ctSite || 'A';
    const s = sitePos(key);
    const off = ((e.index || 0) - 2) * 2.2;
    return { x: s.x + off, z: s.z + off };
  };

  let bombAlly = null;
  const tGoal = (a) => {
    if (planted && plantedSite) return sitePos(plantedKey);

    if (bombState.state === 'carried' && bombState.carrier === a) {
      return sitePos(tPlan[a.index] || 'A');
    }
    if (bombState.state === 'ground' && bombAlly === a) {
      return { x: bombState.x, z: bombState.z };
    }
    return sitePos(tPlan[a.index] || 'A');
  };

  function resetBomb() {
    const s = tSpawn();
    bombState.state = 'ground';
    bombState.carrier = null;
    bombState.x = s.x + 1.2;
    bombState.z = s.z + 0.6;
    bomb.visible = true;
    bomb.position.set(bombState.x, 0.35, bombState.z);
    bombT = 0;
    defuseProgress = 0;
    defuser = null;
    plantProgress = 0;
    plantHolder = null;
    beepT = 0;
  }

  function startRound() {
    lastEvent = 'idle';
    round++;
    planted = false; plantedSite = null; plantedKey = null;
    resetBomb();
    blindT = 0; flashEl.style.opacity = '0';
    bombEl.style.display = 'none';
    plantEl.style.display = 'none';

    tPlan = planAttack(4);
    placeEnemies();

    const s = tSpawn();
    allyPack.reset(s, 100, 1, 4);
    enemiesRef.allies.length = 0;
    enemiesRef.allies.push(...allyPack.list);
    allyPack.objectiveFor = tGoal;

    camera.position.set(s.x, 1.7, s.z + 2);
    playerRef.feetY = 0;
    playerRef.velocity.set(0, 0, 0);
    playerRef.frozen = true;
    playerRef.jumpHeld = false;
    playerRef.jumpBuffer = 0;
    playerRef.setCrouch?.(false);
    weaponRef.locked = true;
    weaponRef.clearTriggers?.();
    weaponRef.setScope?.(false);

    // Quem morreu na rodada anterior volta ao básico; quem sobreviveu mantém
    if (lastRoundPlayerDead) {
      owned = new Set(['pistol']);
      armor = 0; helmet = false; kit = false;
      nades = { he: 0, flash: 0, smoke: 0, molotov: 0 };
    }
    lastRoundPlayerDead = false;
    spectating = false;
    state.hp = 100 + (armor > 0 ? 50 : 0) + (helmet ? 25 : 0);

    if (weaponRef) {
      applyWeaponSet();
      syncUtilityAmmo();
      let idx = weaponRef.index;
      if (weaponRef.allowed && !weaponRef.allowed.has(idx)) idx = 0;
      fillWeapon(idx);
    }

    phase = 'buy';
    phaseT = TIMES.freeze;
    lastBuy = null;
    plantFill.style.background = '#ffd166';
    eco.money = Math.max(0, Math.min(16000, eco.money));
    money = eco.money;
    showBuy(true);
    addFeed('RODADA', `${round}`, '#ffd166');
    beep(700, 0.08, 0.03);
  }

  function endRound(winner, reason) {
    if (phase === 'post' || matchOver) return lastEvent;
    phase = 'post';
    phaseT = TIMES.post;
    showBuy(false);
    playerRef.frozen = true;
    weaponRef.locked = true;
    weaponRef.clearTriggers?.();

    // Recompensa do jogador (ele é T)
    let reward;
    if (winner === 'T') {
      reward = roundReward('T', reason, tLoss);
      wonT++;
      tLoss = 0;
      ctLoss++;
      addFeed('RODADA', reason === 'bomb' ? 'T VENCEU PELA BOMBA' : 'T VENCEU', '#ff9f1c');
    } else {
      reward = lossBonus(tLoss);
      wonCT++;
      ctLoss = 0;
      tLoss++;
      addFeed('RODADA', reason === 'defuse' ? 'CT DESARMOU' : 'CT VENCEU', '#3a7bd5');
    }
    eco.add(reward);
    money = eco.money;

    if (winner === 'T') addFeed('SALDO', `+$${reward}`, '#b7ff8a');
    else addFeed('SALDO', `+$${reward} (DERROTA)`, '#b7ff8a');

    lastRoundPlayerDead = state.hp <= 0;
    if (lastRoundPlayerDead) deaths = Math.max(deaths, 1);
    eco.lossStreak = tLoss;

    if (wonT >= WIN || wonCT >= WIN) {
      matchOver = true;
      phase = 'over';
      boardEl.style.display = 'block';
      refreshBoard();
      lastEvent = wonT >= WIN ? 'match_T' : 'match_CT';
      return lastEvent;
    }
    lastEvent = winner === 'T' ? 'win_T' : 'win_CT';
    return lastEvent;
  }

  function resetMatch(money0 = 800) {
    eco = createEconomy(money0);
    money = eco.money;
    wonT = 0; wonCT = 0;
    round = 0;
    tLoss = 0; ctLoss = 0;
    kills = 0; deaths = 0;
    owned = new Set(['pistol']);
    armor = 0; helmet = false; kit = false;
    nades = { he: 0, flash: 0, smoke: 0, molotov: 0 };
    lastBuy = null;
    lastPrimaryWeapon = 0;
    matchOver = false;
    planted = false; plantedSite = null; plantedKey = null;
    bombT = 0;
    phase = 'warmup'; phaseT = TIMES.warmup;
    playerRef.frozen = true;
    weaponRef.locked = true;
    state.hp = 100 + (armor > 0 ? 50 : 0) + (helmet ? 25 : 0);
    lastRoundPlayerDead = false;
    applyWeaponSet();
    syncUtilityAmmo();
    tPlan = planAttack(4);

    const s = tSpawn();
    camera.position.set(s.x, 1.7, s.z);
    playerRef.feetY = 0;
    playerRef.velocity.set(0, 0, 0);
    resetBomb();
  }

  // ---------- Visual do mapa ----------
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
    world.sky.position.set(OX, 0, OZ);
  };

  // ---------- API do modo ----------
  const enter = (enemies, player, weapon, mapId = null) => {
    enemiesRef = enemies;
    playerRef = player;
    weaponRef = weapon;
    active = true;
    weapon.limitReserve = true;
    weapon.setInventoryMode?.('tactical');
    savedWeaponCallbacks = {
      onExplode: weapon.onExplode,
      onFireDamage: weapon.onFireDamage,
      onUtilityShot: weapon.onUtilityShot,
      onUtilityExplode: weapon.onUtilityExplode,
      onSelect: weapon.onSelect
    };
    weapon.onExplode = (x, z, radius, damage) => enemies.damageArea(x, z, radius, damage);
    weapon.onFireDamage = (x, z, radius, damage) => { enemies.damageArea(x, z, radius, damage); enemies.igniteArea?.(x, z, radius, 9); };
    weapon.onUtilityShot = onUtilityShot;
    weapon.onUtilityExplode = onUtilityExplode;
    weapon.onSelect = (nextIndex, previousIndex) => {
      const previousPreset = weapon.presets?.[previousIndex];
      if (previousPreset && !previousPreset.utilityType) lastPrimaryWeapon = previousIndex;
    };

    enemies.objectiveFor = ctGoal;
    enemies.smokeBlocks = smokeBlocks;
    enemies.arena = { cx: OX, cz: OZ, half: 88 };
    enemies.allowIce = false;
    enemies.onDamagePlayer = (amount) => {
      damagePlayer(amount);
      return true;
    };
    allyPack.objectiveFor = tGoal;

    player.allowDash = false;      // CS sem dash
    player.allowParkour = false;   // CS sem parkour
    player.setCrouch(false);

    weapon.onRecoil = weapon.onRecoil || null;
    weapon.onHitEnemy = (head, killed) => {
      lastHitAt = time;
      hitMarker(head, killed);
      if (killed) {
        kills++;
        const reward = KILL_BY_IDX[weapon.index] ?? 300;
        eco.add(reward);
        money = eco.money;
        addFeed('VOCÊ', 'ELIMINOU CT', '#ff9f1c');
        addFeed('SALDO', `+$${reward}`, '#b7ff8a');
      }
    };
    weapon.onShot = () => {
      if (!enemiesRef) return;
      for (const e of enemiesRef.list) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < 38) {
          e.state = 'combat';
          e.lastSeen = { x: camera.position.x, z: camera.position.z };
          e.lostT = 0;
        }
      }
    };

    const map = MAPS.find(m => m.id === mapId) || MAPS[Math.floor(Math.random() * MAPS.length)];
    buildMap(map);
    if (!saved) applyVisual();

    resetMatch(800);
    placeEnemies();
    hud.style.display = 'block';
    panel.style.display = 'none';
    boardEl.style.display = 'none';
    buyBtn.style.display = 'block';
    applyWeaponSet();
    fillWeapon(0);
    addFeed('MAPA', map.name, '#ffd166');
  };

  const exit = () => {
    active = false;
    playerRef && (playerRef.frozen = false);
    playerRef && (playerRef.allowDash = true);
    playerRef && (playerRef.allowParkour = true);
    if (weaponRef) {
      weaponRef.locked = false;
      weaponRef.allowed = null;
      weaponRef.setInventoryMode?.('standard');
      if (weaponRef.preset?.utilityType) weaponRef.select(0);
      weaponRef.refreshHotbar?.();
      weaponRef.limitReserve = false;
      if (savedWeaponCallbacks) {
        weaponRef.onExplode = savedWeaponCallbacks.onExplode;
        weaponRef.onFireDamage = savedWeaponCallbacks.onFireDamage;
        weaponRef.onUtilityShot = savedWeaponCallbacks.onUtilityShot;
        weaponRef.onUtilityExplode = savedWeaponCallbacks.onUtilityExplode;
        weaponRef.onSelect = savedWeaponCallbacks.onSelect;
        savedWeaponCallbacks = null;
      }
      weaponRef.onHitEnemy = null;
      weaponRef.onShot = null;
      weaponRef.setScope?.(false);
    }
    if (enemiesRef) {
      enemiesRef.objectiveFor = null;
      enemiesRef.arena = null;
      enemiesRef.allies.length = 0;
      enemiesRef.noRevive = false;
      enemiesRef.downMode = false;
      enemiesRef.smokeBlocks = null;
      enemiesRef.onDamagePlayer = null;
      enemiesRef.allowIce = true;
    }
    allyPack.objectiveFor = null;
    for (const f of fx) scene.remove(f.mesh);
    fx.length = 0;
    clearMap();
    bomb.visible = false;
    panel.style.display = 'none';
    hud.style.display = 'none';
    boardEl.style.display = 'none';
    flashEl.style.opacity = '0';
    if (saved) {
      scene.fog.color.setHex(saved.fogColor);
      scene.fog.near = saved.fogNear; scene.fog.far = saved.fogFar;
      scene.background = new THREE.Color(saved.bg);
      renderer.shadowMap.enabled = saved.shadowEnabled;
      sun.castShadow = saved.castShadow;
      sun.position.copy(saved.sunPos);
      if (saved.skyPos) world.sky.position.copy(saved.skyPos);
      saved = null;
    }
    currentMap = null;
    blindT = 0;
  };

  // ---------- Bomba: pickup, plant, defuse, beep ----------
  function nearestAllyToBomb() {
    let best = null;
    let bestD = Infinity;
    for (const a of allyPack.list) {
      if (a.dead || a.hp <= 0) continue;
      const d = Math.hypot(a.x - bombState.x, a.z - bombState.z);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  function updateBomb(dt, t) {
    if (matchOver) return;

    if (bombState.state === 'ground') {
      bomb.position.set(bombState.x, 0.35, bombState.z);
      bomb.rotation.y += dt * 1.6;
      bomb.visible = true;

      if (state.hp > 0 && Math.hypot(camera.position.x - bombState.x, camera.position.z - bombState.z) < PICK_R) {
        bombState.state = 'carried';
        bombState.carrier = 'player';
        bomb.visible = false;
        addFeed('BOMBA', 'VOCÊ PEGOU', '#ffd166');
        beep(900, 0.06, 0.03);
        return;
      }

      bombAlly = nearestAllyToBomb();
      if (bombAlly && Math.hypot(bombAlly.x - bombState.x, bombAlly.z - bombState.z) < PICK_R) {
        bombState.state = 'carried';
        bombState.carrier = bombAlly;
        bomb.visible = false;
        addFeed('BOMBA', 'ALIADO PEGOU', '#ffd166');
      }
      return;
    }

    if (bombState.state === 'carried') {
      bombAlly = null;
      let holder = null;
      if (bombState.carrier === 'player') {
        if (state.hp <= 0) {
          dropBomb(camera.position.x, camera.position.z);
          return;
        }
        holder = { x: camera.position.x, z: camera.position.z, player: true };
        bombEl.style.display = 'block';
        bombEl.textContent = 'VOCÊ TEM A BOMBA · VÁ AO SITE A OU B';
      } else {
        const a = bombState.carrier;
        if (!a || a.dead || a.hp <= 0) {
          dropBomb(a ? a.x : bombState.x, a ? a.z : bombState.z);
          return;
        }
        holder = { x: a.x, z: a.z, player: false };
        bombEl.style.display = 'block';
        bombEl.textContent = `ALIADO TEM A BOMBA`;
      }

      if (!planted) {
        let inside = null;
        for (const key of ['A', 'B']) {
          const s = sitePos(key);
          if (Math.hypot(holder.x - s.x, holder.z - s.z) < SITE_R) inside = key;
        }
        const ctInside = inside && enemiesRef.list.some(e =>
          e.alive && Math.hypot(e.x - sitePos(inside).x, e.z - sitePos(inside).z) < SITE_R + 1.5
        );
        if (inside && !ctInside) {
          plantProgress += dt;
          plantHolder = holder;
          plantEl.style.display = 'block';
          plantLabel.textContent = `PLANTANDO EM ${inside}`;
          plantFill.style.width = `${Math.min(100, (plantProgress / TIMES.plant) * 100)}%`;
          if (plantProgress >= TIMES.plant) {
            doPlant(inside);
          }
        } else if (plantProgress > 0) {
          plantProgress = 0;
          plantEl.style.display = 'none';
        }
      }
      return;
    }

    if (bombState.state === 'planted') {
      bombT -= dt;
      const interval = beepInterval(bombT);
      beepT -= dt;
      if (beepT <= 0) {
        beepT = interval;
        beep(bombT < 10 ? 1500 : 1000, 0.05, 0.05);
      }

      bombEl.style.display = 'block';
      bombEl.textContent = `BOMBA ${Math.max(0, Math.ceil(bombT))}s`;

      const nearbyCT = enemiesRef.list.filter(e =>
        e.alive && Math.hypot(e.x - bombState.x, e.z - bombState.z) < DEFUSE_R
      );
      if (nearbyCT.length) {
        defuser = nearbyCT[0];
        const dur = defuseDuration(defuser.hasKit);
        defuseProgress += dt;
        plantEl.style.display = 'block';
        plantLabel.textContent = `CT DESARMANDO${defuser.hasKit ? ' (KIT)' : ''}`;
        plantFill.style.width = `${Math.min(100, (defuseProgress / dur) * 100)}%`;
        plantFill.style.background = '#3a7bd5';
        if (defuseProgress >= dur) {
          bomb.visible = false;
          bombEl.style.display = 'none';
          plantEl.style.display = 'none';
          endRound('CT', 'defuse');
          return;
        }
      } else if (defuseProgress > 0) {
        defuseProgress = 0;
        defuser = null;
        plantEl.style.display = 'none';
      }

      if (bombT <= 0) {
        bomb.visible = false;
        bombEl.style.display = 'none';
        plantEl.style.display = 'none';
        addFlash(bombState.x, 1.5, bombState.z, 0xffa030, 3, 0.6);
        beep(70, 0.8, 0.12);
        if (state.hp > 0 && Math.hypot(camera.position.x - bombState.x, camera.position.z - bombState.z) < 14) {
          damagePlayer(200);
        }
        endRound('T', 'bomb');
      }
    }
  }

  function dropBomb(x, z) {
    bombState.state = 'ground';
    bombState.carrier = null;
    bombState.x = x;
    bombState.z = z;
    bomb.visible = true;
    bombEl.style.display = 'none';
    addFeed('BOMBA', 'CAIU NO CHÃO', '#ffd166');
  }

  function doPlant(key) {
    planted = true;
    plantedKey = key;
    plantedSite = sitePos(key);
    bombState.state = 'planted';
    bombState.x = plantedSite.x;
    bombState.z = plantedSite.z;
    bombT = TIMES.bomb;
    beepT = 0;
    plantProgress = 0;
    plantEl.style.display = 'none';
    bomb.visible = true;
    bomb.position.set(bombState.x, 0.35, bombState.z);
    addFeed('BOMBA', `PLANTADA EM ${key}`, '#ff5a4a');
    eco.add(ROUND_REWARD.plant);
    money = eco.money;
    addFeed('SALDO', `+$${ROUND_REWARD.plant} (PLANTE)`, '#b7ff8a');
    beep(1200, 0.15, 0.05);
  }

  // ---------- Radar ----------
  let radarT = 0;
  function drawRadar() {
    const ctx = radarCtx;
    const W = radar.width, H = radar.height;
    ctx.clearRect(0, 0, W, H);
    if (!currentMap) return;

    const half = 86;
    const px = camera.position.x - OX;
    const pz = camera.position.z - OZ;
    const toX = (x) => W / 2 + (x / half) * (W / 2 - 6);
    const toY = (z) => H / 2 + (z / half) * (H / 2 - 6);

    ctx.fillStyle = '#0b1218';
    ctx.fillRect(0, 0, W, H);

    // Contorno dos blocos
    ctx.fillStyle = '#26333d';
    for (const b of currentMap.blocks) {
      const [x, z, sx, , sz] = b;
      ctx.fillRect(toX(x - sx / 2), toY(z - sz / 2), (sx / half) * (W / 2), (sz / half) * (H / 2));
    }

    // Sites
    for (const key of ['A', 'B']) {
      const s = currentMap.sites[key];
      ctx.fillStyle = key === 'A' ? '#ff7a1c' : '#3a7bd5';
      ctx.beginPath();
      ctx.arc(toX(s.x), toY(s.z), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px system-ui';
      ctx.fillText(key, toX(s.x) - 3, toY(s.z) + 3);
    }

    // Aliados
    for (const a of allyPack.list) {
      if (a.dead || a.hp <= 0) continue;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(toX(a.x - OX), toY(a.z - OZ), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inimigos só se vistos ou há pouco em combate
    for (const e of enemiesRef?.list || []) {
      if (!e.alive) continue;
      const seen = e.state === 'combat' || Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < 12;
      if (!seen) continue;
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath();
      ctx.arc(toX(e.x - OX), toY(e.z - OZ), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bomba
    if (bombState.state === 'planted' || bombState.state === 'ground') {
      ctx.fillStyle = (Math.floor(time * 3) % 2) ? '#ff2a1a' : '#ffd166';
      ctx.fillRect(toX(bombState.x - OX) - 3, toY(bombState.z - OZ) - 3, 6, 6);
    }

    // Jogador (triângulo na direção da câmera)
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const ang = Math.atan2(dir.x, dir.z);
    ctx.save();
    ctx.translate(toX(px), toY(pz));
    ctx.rotate(-ang + Math.PI);
    ctx.fillStyle = '#7bd88f';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- HUD ----------
  function updateHud(dt) {
    tickFeed(dt);
    if (hitTimer > 0) {
      hitTimer -= dt;
      if (hitTimer <= 0) hitEl.style.opacity = '0';
    }

    const phaseName = phase === 'warmup' ? 'AQUECIMENTO'
      : phase === 'buy' ? 'COMPRA / CONGELADO'
      : phase === 'post' ? 'FIM DA RODADA'
      : phase === 'over' ? 'PARTIDA ENCERRADA'
      : 'AO VIVO';
    phaseEl.textContent = phaseName;

    let clock = phaseT;
    if (phase === 'live' && planted) clock = bombT;
    if (phase === 'over') {
      clockEl.textContent = `${wonT} x ${wonCT}`;
    } else {
      const total = Math.max(0, Math.ceil(clock));
      const mm = Math.floor(total / 60);
      const ss = String(total % 60).padStart(2, '0');
      clockEl.textContent = `${mm}:${ss}`;
    }
    clockEl.style.color = (phase === 'live' && planted) ? '#ff5a4a' : '#fff';

    for (const key of Object.keys(nadeBtns)) {
      const info = nadeBtns[key];
      const n = nades[key] || 0;
      info.el.style.display = n > 0 ? 'block' : 'none';
      const utilityIndex = UTILITY_INDEX[key];
      const selected = weaponRef && weaponRef.index === utilityIndex;
      info.el.textContent = `${selected ? '▶ ' : ''}${info.label} ${n}`;
      info.el.disabled = !['buy', 'live'].includes(phase) || state.hp <= 0;
      info.el.style.opacity = (['buy', 'live'].includes(phase) && state.hp > 0) ? '1' : '0.45';
      info.el.style.boxShadow = selected ? '0 0 0 2px #ffd34d, 0 0 14px #ffd34dcc' : 'none';
      info.el.style.transform = selected ? 'translateY(-2px)' : '';
      info.el.setAttribute('aria-pressed', String(!!selected));
      info.el.title = `Equipar ${info.label}; clique em ATIRAR para lançar`;
    }

    gearEl.innerHTML =
      `<div>🛡 ${armor}${helmet ? ' + CAP' : ''}</div>` +
      `<div>💣 ${nades.he} · ✨ ${nades.flash} · 🌫 ${nades.smoke} · 🔥 ${nades.molotov}</div>` +
      (kit ? '<div style="color:#7bd88f;">KIT DE DESARME</div>' : '');

    buyBtn.style.display = phase === 'buy' ? 'block' : 'none';
    if (phase === 'buy') buyBtn.textContent = panel.style.display === 'none' ? 'COMPRAR (B)' : 'FECHAR COMPRA (B)';
    else if (panel.style.display !== 'none') panel.style.display = 'none';

    // Radar e placar atualizam mais devagar (economia de bateria)
    radarT -= dt;
    if (radarT <= 0) {
      radarT = 0.15;
      drawRadar();
      if (boardEl.style.display !== 'none') refreshBoard();
    }

    // Contagem para o placar
    if (roundEl) roundEl.style.display = active ? 'block' : 'none';
  }

  // ---------- Loop ----------
  const update = (dt, player, enemies, weapon) => {
    if (!active) return 'idle';
    playerRef = player;
    enemiesRef = enemies;
    weaponRef = weapon;
    time += dt;

    consumeInput();

    if (matchOver) {
      updateHud(dt);
      return 'idle';
    }

    if (weapon) {
      weapon.crouching = player.crouching > 0.5;
      weapon.locked = phase !== 'live' || state.hp <= 0;
    }

    if (blindT > 0) {
      blindT = Math.max(0, blindT - dt);
      flashEl.style.opacity = String(Math.min(0.95, blindT / 2));
    } else if (flashEl.style.opacity !== '0') {
      flashEl.style.opacity = '0';
    }
    updateFx(dt);

    // CS não tem revive: aliado com vida 0 morre de vez
    for (const a of allyPack.list) {
      if (!a.dead && a.hp <= 0) {
        a.dead = true;
        a.down = false;
        a.hp = 0;
        if (a.rescuer) a.rescuer.rescue = null;
        if (a.group) a.group.rotation.x = -Math.PI / 2;
      }
    }

    if (phase === 'warmup') {
      phaseT -= dt;
      updateHud(dt);
      if (phaseT <= 0) startRound();
      return 'idle';
    }

    if (phase === 'buy') {
      phaseT -= dt;
      player.frozen = true;
      weapon.locked = true;
      updateHud(dt);
      if (phaseT <= 0) {
        phase = 'live';
        phaseT = TIMES.round;
        player.frozen = false;
        weapon.locked = false;
        showBuy(false);
        addFeed('RODADA', 'VAI!', '#ffd166');
        beep(1000, 0.12, 0.05);
        return 'live';
      }
      return 'buy';
    }

    if (phase === 'post') {
      phaseT -= dt;
      updateHud(dt);
      if (phaseT <= 0) {
        startRound();
        return 'buy';
      }
      return 'idle';
    }

    if (phase !== 'live') {
      updateHud(dt);
      return 'idle';
    }

    phaseT -= dt;
    player.frozen = state.hp <= 0;

    // Espectador: morto, a câmera acompanha um aliado vivo
    if (state.hp <= 0) {
      if (!spectating) {
        spectating = true;
        weapon.locked = true;
        weapon.select(0);
      }
      const a = allyPack.list.find(x => !x.dead && x.hp > 0);
      if (a) {
        camera.position.x += (a.x - camera.position.x) * Math.min(1, dt * 3);
        camera.position.z += (a.z + 3 - camera.position.z) * Math.min(1, dt * 3);
        camera.position.y += (2.1 - camera.position.y) * Math.min(1, dt * 3);
      }
    } else if (spectating) {
      spectating = false;
    }

    allyPack.update(dt, enemies, camera.position, camera.position);

    // Abate feito por aliado (o dinheiro do seu abate já foi pago acima)
    const ct = ctAlive();
    if (ct < prevEnemyAlive && time - lastHitAt > 0.6) {
      addFeed('ALIADO', 'ELIMINOU CT', '#9fb0c0');
    }
    prevEnemyAlive = ct;

    updateBomb(dt, time);
    if (phase !== 'live') {
      updateHud(dt);
      return lastEvent;
    }

    // Fim da rodada por eliminação/tempo
    const outcome = roundOutcome({
      tAlive: tAlive(),
      ctAlive: ct,
      planted,
      bombT,
      defused: false,
      timeLeft: phaseT
    });

    if (outcome) {
      let reason = 'elim';
      if (!planted && phaseT <= 0) reason = 'time';
      const ev = endRound(outcome, reason);
      updateHud(dt);
      return ev;
    }

    updateHud(dt);
    return 'live';
  };

  const getScore = () => ({ T: wonT, CT: wonCT });
  const getMoney = () => eco.money;
  const getUtil = () => ({ armor, helmet, kit, nades: { ...nades } });
  const getPhase = () => ({
    phase,
    phaseT: Math.max(0, phaseT),
    planted,
    bombT,
    round,
    matchOver
  });

  const buy = (itemOrId) => {
    const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    return buyItem(id);
  };

  return {
    enter,
    exit,
    update,
    getScore,
    getMoney,
    getUtil,
    getPhase,
    buy,
    shop: [],
    util: [],
    allyPack
  };
}
