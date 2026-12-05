import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { Zombies } from './zombies.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame, recordZombieGame } from './menu.js';
import { createSquad, DIFFICULTY } from './squad.js';
import { createCS } from './cs.js';
import { loadProgress, saveProgress } from './save.js';
import { showLogin } from './login.js';
import { applyHudLayout, createHudEditor } from './hud-editor.js';
import { applyWorkshopMapEdits } from './workshop-data.js';

// Física (escombros). Se o CDN falhar, o jogo continua sem física.
let CANNON = null;
try {
  CANNON = await import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js');
} catch (err) {
  console.warn('Física indisponível:', err);
}

// Restaura o progresso salvo no celular (só no APK) antes de montar o jogo
await loadProgress();

const game = document.querySelector('#game');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d5);
scene.fog = new THREE.Fog(0x9bc4d5, 65, 190);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 200);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
game.appendChild(renderer.domElement);

// Screen-space ambient occlusion (SSAO). It adds contact shading to corners,
// floor/wall intersections and props; the low preset disables it for speed.
let aoComposer = null;
let aoPass = null;
void (async () => {
  try {
    const [{ EffectComposer }, { RenderPass }, { SSAOPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/SSAOPass.js')
    ]);
    aoComposer = new EffectComposer(renderer);
    aoComposer.addPass(new RenderPass(scene, camera));
    aoPass = new SSAOPass(scene, camera, Math.max(1, innerWidth), Math.max(1, innerHeight));
    aoPass.enabled = settings.quality !== 'baixo';
    aoPass.kernelRadius = 7;
    aoPass.minDistance = 0.001;
    aoPass.maxDistance = 0.12;
    aoComposer.addPass(aoPass);
    aoComposer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1));
    aoComposer.setSize(innerWidth, innerHeight);
  } catch (error) {
    console.warn('SSAO indisponível; usando renderização normal:', error);
  }
})();
let shadowRefreshFrame = 0;

scene.add(new THREE.HemisphereLight(0xffffff, 0x59616a, 1.05));

const sun = new THREE.DirectionalLight(0xfff3df, 2.0);
sun.position.set(0, 84, 0);
sun.up.set(0, 0, -1); // World Z is the shadow camera's stable up axis.
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -72;
sun.shadow.camera.right = 72;
sun.shadow.camera.top = 72;
sun.shadow.camera.bottom = -72;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 220;
sun.shadow.bias = -0.00012;
sun.shadow.normalBias = 0.006;
sun.shadow.radius = 0;
sun.target.position.set(0, 0, 0);
scene.add(sun.target);
scene.add(sun);

// The shadow camera is anchored once per map, never to the player's live camera.
// A single horizontal light axis avoids diagonal-looking cube shadows.
const shadowAnchor = new THREE.Vector3(0, 0, 0);
function setShadowAnchor(x = 0, z = 0) {
  shadowAnchor.set(Number(x) || 0, 0, Number(z) || 0);
  // Directly overhead: keeps box-shaped shadows aligned with the map grid.
  sun.position.set(shadowAnchor.x, 84, shadowAnchor.z);
  sun.target.position.copy(shadowAnchor);
  sun.updateMatrixWorld(true);
  sun.target.updateMatrixWorld(true);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.camera.updateMatrixWorld(true);
  renderer.shadowMap.needsUpdate = true;
}

const state = { hp: 100, kills: 0 };

// Qualidade: só define o limite de resolução. A distância vem da configuração "Distância de visão".
const QUALITY = {
  baixo: { cap: 1 },
  medio: { cap: 1.25 },
  alto: { cap: 1.5 }
};

const settings = loadSettings();

function applySettings(s) {
  const q = QUALITY[s.quality] || QUALITY.alto;
  const view = s.view || 200;

  controls.sensitivity = s.sens;
  setVolume(s.volume / 100);

  camera.far = view;
  camera.updateProjectionMatrix();
  scene.fog.near = view * 0.30;
  scene.fog.far = view * 0.88;

  // O céu acompanha a distância de visão e fica centrado na câmera.
  // Isso evita que o jogador veja o fim da esfera, especialmente no mapa Squad (600, 600).
  world.sky.scale.setScalar((view * 0.88) / 190);

  renderer.setPixelRatio(Math.min(devicePixelRatio, q.cap) * (s.scale / 100));
  // Keep shadows, but use smaller maps on lower quality presets to reduce GPU work.
  const shadowSize = s.quality === 'baixo' ? 1024 : s.quality === 'medio' ? 1536 : 2048;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  if (aoComposer) {
    aoPass.enabled = s.quality !== 'baixo';
    aoComposer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1));
    aoComposer.setSize(innerWidth, innerHeight);
  }
  sun.castShadow = true;
  if (sun.shadow.mapSize.x !== shadowSize || sun.shadow.mapSize.y !== shadowSize) {
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.map?.dispose?.(); sun.shadow.map = null;
  }
  renderer.shadowMap.needsUpdate = true;
  if (weapon) weapon.showGrenadeTrajectory = s.grenadeTrajectory !== false;
}

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const enemies = new Enemies(THREE, scene, state, world.colliders);
const zombies = new Zombies(THREE, scene, state, world.colliders);
zombies.renderer = renderer;
zombies.camera = camera;
const weapon = new Weapon(THREE, camera, scene, world.targets, world.windows, enemies);
weapon.zombies = zombies;

weapon.onAim = aiming => {
  player.setAiming(aiming);
  const dashButton = document.querySelector('#dash');
  if (dashButton) {
    dashButton.style.opacity = aiming ? '0.35' : '';
    dashButton.setAttribute('aria-disabled', String(aiming));
  }
};

//weapon.onRecoil = (pitch, yaw) => {
  //const limit = Math.PI / 2 - 0.01;
  //controls.pitch = Math.max(-limit, Math.min(limit, controls.pitch - pitch));
  //controls.yaw += yaw;
  //camera.rotation.order = 'YXZ';
  //camera.rotation.x = controls.pitch;
  //camera.rotation.y = controls.yaw;
//};

weapon.onRecoil = (pitch, yaw) => {
  controls.recoil(pitch, yaw);
};

weapon.onFireDamage = (x, z, radius, damage) => {
  enemies.damageArea(x, z, radius, damage);
  zombies.damageArea(x, z, radius, damage);
  enemies.igniteArea?.(x, z, radius, 9);
  zombies.igniteArea?.(x, z, radius, 10);
};

const squad = createSquad(THREE, scene, world, state, camera);
const csMode = createCS(THREE, scene, world, state, camera, sun, renderer);
const moneyEl = document.querySelector('#money');
const dashBtn = document.querySelector('#dash');

// Mundo físico: gravidade e chão. Escombros caem, batem e rolam.
const physics = CANNON ? new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) }) : null;
if (physics) {
  physics.allowSleep = true;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  physics.addBody(ground);
}

const debris = [];
const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
const debrisMats = new Map();
const debrisMat = (color) => {
  if (!debrisMats.has(color)) {
    debrisMats.set(color, new THREE.MeshLambertMaterial({ color }));
  }
  return debrisMats.get(color);
};

function removeDebris(i) {
  const d = debris[i];
  scene.remove(d.mesh);
  if (physics) physics.removeBody(d.body);
  debris.splice(i, 1);
}

// Cada peça derrubada vira um corpo físico, empurrado para longe do impacto
function spawnDebris(pieces, ex, ez) {
  if (!physics) return;
  for (const p of pieces) {
    const mesh = new THREE.Mesh(debrisGeo, debrisMat(p.color));
    mesh.scale.set(p.sx, p.sy, p.sz);
    mesh.position.set(p.x, p.y, p.z);
    scene.add(mesh);

    const body = new CANNON.Body({
      mass: Math.max(1, p.sx * p.sy * p.sz),
      shape: new CANNON.Box(new CANNON.Vec3(p.sx / 2, p.sy / 2, p.sz / 2))
    });
    body.position.set(p.x, p.y, p.z);

    const dx = p.x - ex;
    const dz = p.z - ez;
    const d = Math.hypot(dx, dz) || 1;
    const push = 6 + Math.random() * 3;
    body.velocity.set((dx / d) * push, 2 + Math.random() * 4, (dz / d) * push);
    body.angularVelocity.set(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );

    physics.addBody(body);
    debris.push({ mesh, body, life: 8 });
  }

  // Limite de escombros: os mais antigos somem primeiro
  while (debris.length > 60) removeDebris(0);
}

function updatePhysics(dt) {
  if (!physics) return;
  physics.step(1 / 60, dt, 3);
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.mesh.position.copy(d.body.position);
    d.mesh.quaternion.copy(d.body.quaternion);
    d.life -= dt;
    if (d.life <= 0 || d.body.position.y < -10) removeDebris(i);
  }
}

// Granada: dano em área e prédios que aguentam dano antes de desabar
weapon.onExplode = (x, z, radius, damage) => {
  shake = Math.max(shake, 0.3);
  const pieces = world.explode(x, z, radius, damage);
  spawnDebris(pieces, x, z);
  enemies.damageArea(x, z, radius, damage);
  zombies.damageArea(x, z, radius, damage);
  enemies.igniteArea?.(x, z, radius, 9);
  zombies.igniteArea?.(x, z, radius, 10);
};

applySettings(settings);

// Recuo e hit marker: a arma avisa o modo CS/HUD
// weapon.onRecoil = (pitch, yaw) => controls.recoil(pitch, yaw);

let started = false;
let paused = false;
let ignorePointerUnlockUntil = 0;
let last = performance.now();

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const healthEl = document.querySelector('#health');
const downedBox = document.querySelector('#downed');
const downedTimeEl = document.querySelector('#downed-time');
const downedFillEl = document.querySelector('#downed-fill');
const downedSubEl = document.querySelector('#downed-sub');
const scoreDisplay = document.querySelector('#score');
startButton.style.display = 'none';

// Disposição da tela salva pelo jogador
applyHudLayout();
const hudEditor = createHudEditor({
  onOpen: () => { paused = true; },
  onClose: () => { paused = false; }
});

const settingsMenu = createSettings({
  settings,
  onChange: applySettings,
  onHudEdit: () => hudEditor.open(),
  // "SAIR DA PARTIDA": salva e recarrega para voltar limpo ao menu
  onExit: () => {
    saveProgress();
    location.reload();
  },
  onOpen: () => {
    paused = true;
    controls.deactivate();
    if (document.pointerLockElement) document.exitPointerLock?.();
  },
  onClose: event => {
    paused = false;
    if (started && !controls.isTouch) {
      // A close-button click is a fresh browser gesture and can relock immediately.
      // Escape itself is not a valid pointer-lock gesture; in that case the next
      // click on the game canvas acquires the lock through Controls' pending handler.
      controls.activate({ requestLock: false });
      if (event?.type === 'click') controls.requestLock();
      else if (event?.type === 'keydown') message.textContent = 'CLIQUE NA TELA PARA RETOMAR A MIRA';
    }
  }
});

// Menu principal: JOGAR começa a partida
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === renderer.domElement &&
      message.textContent === 'CLIQUE NA TELA PARA RETOMAR A MIRA') {
    message.textContent = '';
  }
});

document.addEventListener('keydown', e => {
  if (e.code !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (settingsMenu.isOpen()) settingsMenu.hide(e);
  else settingsMenu.show();
}, true);

// Pointer-lock loss is tracked by Controls only. It must not open settings;
// doing so races with Escape and was the cause of the two-press bug.

const mainMenu = createMenu({
  onPlay: (mode, diff, mapId) => startGame(mode, diff, mapId),
  onSettings: () => settingsMenu.show(),
  getMapPreviewGroup: (previewMode, previewMapId) => {
    if (previewMode === 'zombies') return zombies.createWorkshopPreviewGroup(previewMapId);
    if (previewMode === 'squad') return squad.createWorkshopPreviewGroup();
    return world.createMapPreviewGroup(previewMode, previewMapId);
  },
  THREE
});

// Modo atual: 'sobrevivencia' (inimigos) ou 'treino' (só alvos)
let mode = 'sobrevivencia';
let workshopMapResult = null;
let enemiesSpawned = false;
let matchStart = 0;

// Login: o menu só aparece depois de entrar com o perfil
mainMenu.hide();
showLogin(() => mainMenu.show());

function startGame(chosen, diff, mapId = null) {
  // Battle Royale is a self-contained ruleset with its own movement, bot AI,
  // storm, weapon handling and HUD. Launch it as a dedicated page from the mode menu.
  if (chosen === 'battle-royale') {
    window.location.href = new URL('./src/battle-royale.html', window.location.href).href;
    return;
  }
  if (workshopMapResult) {
    if (workshopMapResult.group) {
      scene.remove(workshopMapResult.group);
      workshopMapResult.group.traverse(obj => { if (obj.isMesh) { obj.geometry?.dispose?.(); obj.material?.dispose?.(); } });
    }
    for (const collider of workshopMapResult.colliders || []) { const i = world.colliders.indexOf(collider); if (i >= 0) world.colliders.splice(i, 1); }
    workshopMapResult = null;
  }
  mode = chosen || 'sobrevivencia';
  weapon.applyWorkshopSettings?.();
  weapon.setFaction?.(mode === 'cs' ? 'T' : 'neutral');
  world.exitDeveloperMap?.();
  if (mode !== 'squad') squad.exit();
  // Tear down CS geometry/state before constructing another mode's scene.
  // This prevents abandoned map props from remaining visible at the horizon.
  if (mode !== 'cs') csMode.exit();
  // Pack-a-Punch upgrades are run-local and must never leak into another mode.
  weapon.upgradeLevels?.fill(0);
  if (mode !== 'cs') {
    weapon.allowed = null;
    weapon.setInventoryMode?.(mode === 'zombies' ? 'tactical' : 'standard');
    weapon.limitReserve = mode === 'zombies';
    weapon.upgradeLevels?.fill(0);
  }
  world.setBaseMapVisible?.(mode !== 'zombies');
  matchStart = performance.now();
  enemies.noRevive = false;
  enemies.downMode = mode === 'squad';
  if (mode !== 'squad') {
    // No CS a dificuldade escolhida no menu também vale para os CT
    enemies.tuning = mode === 'cs'
      ? (DIFFICULTY.enemy[diff?.enemy] || DIFFICULTY.enemy.normal)
      : { hp: 1, aim: 1, cd: 1 };
  }
  if (mode === 'squad') squad.enter(enemies, player, diff);
  if (mode === 'zombies') {
    enemies.reset();
    weapon.swapCooldownT = 0; weapon.equipLockT = 0; weapon.swapT = 0;
    weapon.upgradeLevels?.fill(0);
    zombies._weaponRef = weapon;
    weapon.setInventoryMode?.('tactical');
    weapon.limitReserve = true;
    weapon.allowed = new Set([0]);
    weapon.tacticalPrimary = null;
    weapon.tacticalSecondary = 0;
    weapon.tacticalGrenade = null;
    weapon.state[0] = { ammo: weapon.presets[0].mag, reloadT: 0, shotgunReloading: false };
    weapon.reserveAmmo[0] = weapon.presets[0].mag * 4;
    if (weapon.index !== 0) weapon.select(0);
    // Spawn with the pistol immediately ready; no leftover equip lock from the previous mode.
    weapon.swapCooldownT = 0; weapon.equipLockT = 0; weapon.swapT = 0;
    weapon.ammo = weapon.presets[0].mag;
    weapon.reloadT = 0;
    weapon.refreshHotbar?.();
    const spawn = zombies.enterMap(mapId === 'barn' || mapId === 'skyline' ? 'barn' : 'warehouse');
    camera.position.set(spawn.x, spawn.y, spawn.z);
    player.feetY = 0; player.velocity.set(0, 0, 0); player.frozen = false;
    state.hp = 100; state.kills = 0;
  } else {
    zombies.clear();
  }
  if (mode === 'treino') {
    // Training mode intentionally exposes the complete sandbox arsenal, including
    // CS-only and Zombies-exclusive weapons/utilities.
    weapon.setInventoryMode?.('standard');
    weapon.limitReserve = false;
    weapon.setAllowedWeapons?.(weapon.presets.map((_, index) => index), true);
    weapon.refreshHotbar?.();
  }

  if ((mode === 'treino' || mode === 'sobrevivencia') && mapId === 'dev') {
    const spawn = world.enterDeveloperMap?.();
    if (spawn) { camera.position.set(spawn.x, spawn.y, spawn.z); player.feetY = 0; player.velocity.set(0, 0, 0); }
  }
  if (mode === 'cs') {
    player.setCrouch(false);
    csMode.enter(enemies, player, weapon, mapId);
    moneyEl.style.display = 'block';
    if (dashBtn) dashBtn.textContent = 'AGACHAR';
  } else {
    moneyEl.style.display = 'none';
    player.setCrouch(false);
    player.allowDash = true;
    player.allowParkour = true;
    if (dashBtn) dashBtn.textContent = 'DASH';
  }
  if (mode === 'sobrevivencia') {
    enemies.reset();
    if (mapId === 'dev') {
      enemies.arena = { cx: -1000, cz: -1000, half: 21 };
      enemies.spawnAll(world.devSpawns);
    } else {
      enemies.arena = null;
      enemies.spawnAll(world.spawns);
    }
    enemiesSpawned = true;
  }
  const workshopOrigin = mode === 'zombies'
    ? (mapId === 'barn' || mapId === 'skyline' ? { x: 1450, z: 1120 } : { x: 900, z: 900 })
    : mode === 'squad' ? { x: 600, z: 600 }
    : mode === 'treino' && mapId === 'dev' ? { x: -1000, z: -1000 }
    : mode === 'cs' ? { x: 0, z: 0 }
    : { x: 0, z: 0 };
  setShadowAnchor(workshopOrigin.x, workshopOrigin.z);
  workshopMapResult = applyWorkshopMapEdits(THREE, scene, mode, mapId || 'default', workshopOrigin);
  for (const collider of workshopMapResult.colliders || []) world.colliders.push(collider);
  started = true;
  paused = false;
  renderer.shadowMap.needsUpdate = true;
  message.textContent = '';
  mainMenu.hide();
  controls.activate();
}

// Treino: alvos derrubados voltam a aparecer depois de 2 segundos
const respawnLeft = new Map();
function updateTargets(dt) {
  if (mode !== 'treino') return;
  for (const t of world.targets) {
    if (t.visible) continue;
    const left = (respawnLeft.get(t) ?? 2) - dt;
    if (left <= 0) {
      t.visible = true;
      respawnLeft.delete(t);
    } else {
      respawnLeft.set(t, left);
    }
  }
}

enemies.onPlayerDeath = () => {
  if (mode === 'squad' || mode === 'cs') return;
  started = false;
  recordGame(state.kills);
  saveProgress();
  message.textContent = 'Você morreu. Toque para jogar de novo';
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
};
zombies.onPlayerDeath = () => {
  if (mode === 'zombies') {
    started = false;
    recordZombieGame(zombies.state.kills || 0, zombies.wave || 0);
    saveProgress();
    message.textContent = `Você morreu · ONDA ${zombies.wave || 0}. Toque para jogar de novo`;
    message.style.pointerEvents = 'auto';
    message.style.cursor = 'pointer';
    message.onclick = () => location.reload();
    return;
  }
  enemies.onPlayerDeath?.();
};

document.querySelector('#reload')?.addEventListener('pointerdown', e => {
  e.preventDefault();
  weapon.startReload();
});

// Caído no modo Squad: espera o resgate, sem andar, pular, dar dash ou atirar
function incapacitated() {
  return mode === 'squad' && squad.isPlayerIncapacitated();
}

dashBtn?.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!started || paused || incapacitated()) return;
  if (mode === 'cs') player.setCrouch(!player.crouching);
  else player.dash();
});

document.querySelector('#jump').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!incapacitated()) player.jump();
});

document.querySelector('#fire').addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  e.preventDefault();
  if (started && !paused) shoot();
});

window.addEventListener('keydown', e => {
  if (incapacitated()) return;
  if (e.code === 'Space' && !paused) player.jump();
  if (e.code === 'ShiftLeft' && !paused && mode !== 'cs') player.dash();
  if (e.code === 'KeyC' && !paused && mode === 'cs') {
    player.setCrouch(!player.crouching);
  }
});


window.addEventListener('keydown', e => {
  if (e.code === 'KeyE' && mode === 'zombies' && started && !paused && !e.repeat) {
    e.preventDefault();
    zombies.interact(camera.position, weapon);
  }
});

// PC: mousedown/mouseup rastreiam cada botão separadamente. Isso evita que
// segurar a mira (RMB) impeça o evento do disparo (LMB) de ser reconhecido.
window.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || e.button !== 0 || !started || paused || controls.isTouch) return;
  if (e.target?.closest?.('button, #weapon')) return;
  weapon.beginTrigger(e.pointerId);
  shoot();
});

window.addEventListener('mousedown', e => {
  if (e.button !== 0 || !started || paused || controls.isTouch) return;
  if (e.target?.closest?.('button, #weapon')) return;
  weapon.beginTrigger('mouse-left');
  shoot();
});

window.addEventListener('mouseup', e => {
  if (e.button === 0) weapon.endTrigger('mouse-left');
});

window.addEventListener('blur', () => weapon.clearTriggers());

function shoot() {
  if (incapacitated()) return;
  weapon.fire();
}

let msgTimer = null;
function showMsg(text) {
  message.textContent = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => {
    if (started) message.textContent = '';
  }, 2200);
}
zombies.onMessage = showMsg;

const hpFill = document.querySelector('#hp-fill');
const redScore = document.querySelector('#score-red');
const timerEl = document.querySelector('#timer');

// Painel de caído (modo Squad): contagem de 30 s e progresso do resgate
function updateDownedHud() {
  if (!downedBox) return;

  const d = mode === 'squad' && started ? squad.getPlayerDown() : null;

  if (!d || !d.downed) {
    downedBox.classList.remove('on');
    return;
  }

  downedBox.classList.add('on');
  downedTimeEl.textContent = Math.max(0, Math.ceil(d.downT));
  downedFillEl.style.width = `${Math.round(Math.max(0, Math.min(1, d.progress)) * 100)}%`;
  downedSubEl.textContent = d.rescuer
    ? 'ALGUÉM ESTÁ VINDO TE SOCORRER'
    : 'AGUARDE UM COMPANHEIRO TE REANIMAR';
}

function updateHud() {
  const hp = Math.max(0, state.hp);
  healthEl.textContent = hp;
  hpFill.style.width = `${hp}%`;
  hpFill.style.background = hp > 40 ? '#7bd88f' : '#e35d5d';

  // Azul: seus abates (ou acertos no treino). Vermelho: inimigos vivos.
  if (mode === 'cs') {
    const sc = csMode.getScore();
    scoreDisplay.textContent = sc.T;
    redScore.textContent = sc.CT;
    moneyEl.textContent = `$${csMode.getMoney()}`;
  } else if (mode === 'squad') {
    const sc = squad.getScore();
    scoreDisplay.textContent = sc.ours;
    redScore.textContent = sc.theirs;
  } else if (mode === 'zombies') {
    scoreDisplay.textContent = state.kills;
    redScore.textContent = zombies.list.filter(z => z.alive).length;
  } else {
    scoreDisplay.textContent = mode === 'treino' ? weapon.hits : state.kills;
    redScore.textContent = mode === 'treino' ? '—' : enemies.list.filter(e => e.alive).length;
  }

  const secs = started && matchStart ? Math.floor((performance.now() - matchStart) / 1000) : 0;
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  timerEl.textContent = `${mm}:${ss}`;
}

let lastHp = 100;
let shake = 0;
let bobPhase = 0;
let bobBlend = 0;
const camOffset = new THREE.Vector3();
const lastBase = camera.position.clone();

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  // Tira o balanço do quadro anterior antes de atualizar a posição real
  camera.position.sub(camOffset);
  camOffset.set(0, 0, 0);

  // Caído no Squad: a câmera desce e o jogador só olha em volta até ser reanimado
  const down = incapacitated();
  if (down) camera.position.y = 0.6;

  if (started && !paused) {
    controls.update(dt);
    if (!down) {
      player.update(dt, world.colliders);
      const horizontalSpeed = Math.hypot(player.velocity.x, player.velocity.z);
      weapon.speedFov = Math.max(0, Math.min(10, (horizontalSpeed - 7.5) * 0.72));
      weapon.crouching = player.crouching > 0.5;
      weapon.airborne = !player.onGround;
      weapon.sliding = player.isSliding;
      weapon.update(dt);
    }
    if (mode === 'cs') {
      // Bots só se movem/atirar com a rodada ao vivo (congelados na compra)
      if (csMode.getPhase().phase === 'live') enemies.update(dt, camera.position);
    } else if (mode === 'sobrevivencia' || mode === 'squad') {
      enemies.update(dt, camera.position);
    } else if (mode === 'zombies') {
      zombies.update(dt, camera.position);
    }
    if (mode === 'cs') {
      const ev = csMode.update(dt, player, enemies, weapon);
      if (ev === 'live') showMsg('RODADA INICIADA');
      if (ev === 'planted') showMsg('BOMBA PLANTADA');
      if (ev === 'win_T') showMsg('TERRORISTAS VENCERAM A RODADA');
      if (ev === 'win_CT') showMsg('CT VENCEU A RODADA');
      if (ev === 'match_T' || ev === 'match_CT') {
        started = false;
        const sc = csMode.getScore();
        message.textContent = `${ev === 'match_T' ? 'VITÓRIA' : 'DERROTA'} NA PARTIDA · ${sc.T} x ${sc.CT} · Toque para voltar`;
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
      }
    }
    if (mode === 'squad') {
      const st = squad.update(dt, camera.position, enemies, weapon, player);
      const sc = squad.getScore();
      if (st === 'won_round') showMsg(`VOCÊ VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`);
      if (st === 'lost_round') showMsg(`TIME ADVERSÁRIO VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`);
      if (st === 'respawn') showMsg('VOCÊ RENASCEU');
      if (st === 'match_won' || st === 'match_lost') {
        started = false;
        saveProgress();
        const title = st === 'match_won' ? 'VITÓRIA DA PARTIDA' : 'DERROTA NA PARTIDA';
        message.textContent = `${title} · ${sc.ours} x ${sc.theirs} · Toque para voltar`;
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
      }
    }
    updateTargets(dt);
    updatePhysics(dt);
  }

  // Balanço da cabeça ao andar; tremor em explosão ou quando leva dano
  const speed = dt > 0 ? camera.position.distanceTo(lastBase) / dt : 0;
  lastBase.copy(camera.position);
const moving = started && !paused && speed > 1.5 ? 1 : 0;

const bobSmooth = 1 - Math.exp(-dt * 8);
bobBlend += (moving - bobBlend) * bobSmooth;

bobPhase += dt * 10 * bobBlend;
camOffset.y = Math.sin(bobPhase) * 0.04 * bobBlend;

  if (state.hp < lastHp) shake = Math.max(shake, 0.15);
  lastHp = state.hp;
  if (shake > 0) {
    camOffset.x += (Math.random() - 0.5) * shake;
    camOffset.y += (Math.random() - 0.5) * shake;
    shake *= Math.exp(-dt * 6);
    if (shake < 0.002) shake = 0;
  }
  camera.position.add(camOffset);

  // Mantém o domo celeste centrado mesmo ao mudar para o mapa Squad.
  world.sky.position.copy(camera.position);
  // Shadow maps are refreshed every second frame (third on low quality) to
  // reduce the cost of animated lights and moving characters.
  const shadowInterval = settings?.quality === 'baixo' ? 3 : 2;
  if (shadowRefreshFrame++ % shadowInterval === 0) renderer.shadowMap.needsUpdate = true;

  updateHud();
  updateDownedHud();
  if (aoComposer && aoPass?.enabled) aoComposer.render();
  else renderer.render(scene, camera);
}

requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (aoComposer) aoComposer.setSize(innerWidth, innerHeight);
});

// Salvamento automático do progresso (a cada 20 segundos e ao sair do app)
setInterval(() => saveProgress(), 20000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveProgress();
});

