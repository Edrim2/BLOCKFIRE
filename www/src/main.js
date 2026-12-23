import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume, jingleSound, remoteShotSound } from './weapons.js';
import { createSnowfall, startDomSnow } from './christmas.js';
import { OnlineClient } from './net/online.js';
import { WanClient } from './net/wan.js';
import { addXP, attachmentMultipliers, equippedAccessories, equippedSkin, equippedWeaponSkin } from './progression.js';
import { RemotePlayers } from './net/remote-players.js';
import { Zombies } from './zombies.js';
import { createBattleRoyale } from './battle-royale.js';
import { createTeamModes } from './teammodes.js';
import { createGuerra } from './guerra.js';
import { Enemies } from './enemies.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame } from './menu.js';
import { createSquad, DIFFICULTY } from './squad.js';
import { createCS } from './cs.js';
import { loadProgress, saveProgress } from './save.js';
import { showLogin } from './login.js';
import { applyHudLayout, createHudEditor } from './hud-editor.js';
import { createNexoraAssistant } from './nexora/assistant.js';
import { assertDevAccess } from './devgate.js';
import { createDevPanel } from './devpanel.js';
import { createWeaponEditor } from './weapon-editor.js';
import { setMusicEnabled, setMusicVolume, startMusicOnFirstGesture } from './music.js';
import { recordMetric } from './missions.js';
import { recordAchievementMetric, syncAchievements as syncAchievementState } from './achievements.js';
import {
  addFriend, friendRequestText, getMyFriendCode, isFriend, loadFriends, removeFriend
} from './friends.js';

// Build DEV: pede a senha do desenvolvedor antes de tudo (na versão
// normal retorna na hora; senha errada fecha o app — ver devgate.js).
await assertDevAccess();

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
scene.background = new THREE.Color(0x93b4cc);
scene.fog = new THREE.Fog(0xa9c3d9, 45, 140);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 200);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
game.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xeaf2fb, 0x66788a, 1.7));

const sun = new THREE.DirectionalLight(0xffd9a8, 1.35);
sun.position.set(-25, 28, 10);
scene.add(sun);

const state = { hp: 100, kills: 0 };

// Qualidade: só define o limite de resolução. A distância vem da configuração "Distância de visão".
const QUALITY = {
  baixo: { cap: 1 },
  medio: { cap: 1.25 },
  alto: { cap: 1.5 },
  auto: { cap: 1.5 },
  batata: { cap: 0.6 },
  leve: { cap: 0.5 }
};

// Automático: sobe/descendo a resolução conforme o FPS medido
const AUTO_CAPS = [1.5, 1.25, 1, 0.8, 0.65];
let autoTier = 0;

const settings = loadSettings();

function applySettings(s) {
  // Modos de baixo custo: Batata (FPS) e Leve (aparelhos de 1 GB/Android 8)
  const isLeve = s.quality === 'leve';
  const isBatata = s.quality === 'batata' || isLeve;
  const q = s.quality === 'auto'
    ? { cap: AUTO_CAPS[autoTier] }
    : (QUALITY[s.quality] || QUALITY.alto);
  // Visão curta de propósito (menos geometria na tela); Leve é ainda menor
  const maxView = isLeve ? 80 : 120;
  const view = isBatata ? Math.min(s.view || 200, maxView) : (s.view || 200);

  controls.sensitivity = s.sens;
  setVolume(s.volume / 100);
  // No Modo Leve a música fica desligada (economiza memória/CPU)
  setMusicEnabled(!isLeve && s.music !== 'nao');
  setMusicVolume(s.volume / 100);
  weapon.setPotatoMode?.(isBatata);
  // Leve: sem partículas/efeitos dos avatares remotos também
  remotePlayers.lowFx = isLeve;

  camera.far = view;
  camera.updateProjectionMatrix();
  scene.fog.near = view * 0.2;
  scene.fog.far = view * 0.7;

  // O céu acompanha a distância de visão para não ficar cortado
  world.sky.scale.setScalar((view * 0.95) / 190);

  // Batata/Leve ignoram a escala escolhida: resolução mínima fixa
  renderer.setPixelRatio(isLeve ? 0.5 : isBatata ? 0.6 : Math.min(devicePixelRatio, q.cap) * (s.scale / 100));

  // Aviso único em aparelho com pouca memória (≤ 2 GB): sugere o Modo Leve
  if (!isBatata && (navigator.deviceMemory || 99) <= 2 && !window._bfLowMemWarned) {
    window._bfLowMemWarned = true;
    setTimeout(() => showMsg('Aparelho com pouca memória: ligue Gráficos → 🍃 Modo Leve nas configurações.', 6000), 4000);
  }

  // Acessibilidade: canhoto troca os lados; giroscópio opcional para mirar
  document.body.classList.toggle('bf-lefty', s.mao === 'canhoto');
  // Tamanho do texto do HUD (pequeno/normal/grande)
  document.body.classList.toggle('bf-hud-pequeno', s.hudSize === 'pequeno');
  document.body.classList.toggle('bf-hud-grande', s.hudSize === 'grande');
  controls.enableGyro?.(s.gyro === 'sim');
  controls.setGyroSensitivity?.(s.gyroSens || 1);

  // Mira customizável (cor/tamanho nas configurações)
  const crossEl = document.querySelector('#crosshair');
  if (crossEl) {
    const CROSS_COLORS = { branco: '#ffffff', vermelho: '#ff4747', verde: '#7bff62', ciano: '#37e0ff', amarelo: '#ffd94d' };
    const CROSS_SIZES = { pequeno: '22px', normal: '28px', grande: '38px' };
    crossEl.style.color = CROSS_COLORS[s.cross] || '#ffffff';
    crossEl.style.fontSize = CROSS_SIZES[s.crossSize] || '28px';
  }
}

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const enemies = new Enemies(THREE, scene, state, world.colliders);
const weapon = new Weapon(THREE, camera, scene, world.targets, world.windows, enemies);

// Modo Zumbis: hordas que nascem perto e vêm pra cima (módulo zombies.js)
const zombies = new Zombies(THREE, scene, state, world.colliders);
weapon.zombies = zombies;

// Battle Royale (extensão v2.0): modo separado, não altera os modos originais
const battleRoyale = createBattleRoyale(THREE, scene, state);

// Dominação / Mata-Mata por Equipes (extensão v2.0, contra bots)
const teamModes = createTeamModes(THREE, scene, world, state, camera);

// GUERRA (extensão v2.0): times, veículos, caças e bombas — modo separado
const guerra = createGuerra(THREE, scene, world, state, camera);
weapon.onHitVehicle = (veh, damage) => guerra.damageVehicle(veh, damage);
zombies.onWave = (wave) => {
  if (mode === 'zombies') showMsg(`🧟 Onda ${wave}! Eles estão vindo…`, 2500);
};
zombies.onBossDeath = () => {
  if (mode !== 'zombies') return;
  awardXP(50);
  showMsg('👹 CHEFÃO ELIMINADO! +50 XP', 3500);
};
zombies.onPlayerDeath = () => {
  if (mode !== 'zombies' || !started) return;
  started = false;
  recordGame(state.kills);
  awardXP(15);
  recordMission('survivalGames', 1);
  message.textContent = `Os zumbis te pegaram na onda ${zombies.wave}! Toque para jogar de novo`;
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
};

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
};

const squad = createSquad(THREE, scene, world, state, camera);
const csMode = createCS(THREE, scene, world, state, camera, sun, renderer);

// Neve de Natal: 3D sobre a cidade (segue o jogador) + 2D sobre os menus.
// Desligada nas configurações, o mundo é montado no tema comum (ver world.js).
const natalOn = settings.natal !== 'nao';
const snowfall = createSnowfall(THREE, scene);
const stopDomSnowFn = natalOn ? startDomSnow() : () => {};
let domSnowStopped = false;
function stopMenuSnow() {
  if (domSnowStopped) return;
  domSnowStopped = true;
  stopDomSnowFn();
}

// Online (Wi-Fi): avatares dos outros jogadores e ligação com as armas
const remotePlayers = new RemotePlayers(THREE, scene);
weapon.remoteHitboxes = remotePlayers.hitboxes;
weapon.onHitRemote = (id, head, damage) => {
  if (mode === 'online') {
    onlineClient?.sendHit(id, damage, head);
    recordMission('damage', Math.round(damage));
    if (head) recordMission('headshots', 1);
  }
};
weapon.onShotEnd = (info) => {
  if (mode === 'online' && onlineAlive) onlineClient?.sendShot(info.from, info.end);
};
// Gelo no online: a parede criada aqui aparece nos outros aparelhos
weapon.onIceWall = ({ x, z, sx, sz }) => {
  if (mode === 'online') onlineClient?.sendIce?.(x, z, sx, sz);
};

let lastJingleAt = 0;
function jingleThrottled() {
  const n = performance.now();
  if (n - lastJingleAt < 2500) return;
  lastJingleAt = n;
  jingleSound();
}
weapon.onHitEnemy = (_head, killed) => { if (killed) jingleThrottled(); };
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
};

applySettings(settings);
startMusicOnFirstGesture();

// Recuo e hit marker: a arma avisa o modo CS/HUD
// weapon.onRecoil = (pitch, yaw) => controls.recoil(pitch, yaw);

let started = false;
let paused = false;

// NEXORA local: painel opcional. Ele pausa o jogo enquanto estiver aberto e
// só responde se o llama.cpp estiver rodando de verdade em 127.0.0.1:9931.
const nexoraBaseUrl = window.NEXORA_AI_BASE_URL ||
  (location.port === '4173' ? `${location.origin}/nexora` : undefined);

const nexora = createNexoraAssistant({
  baseUrl: nexoraBaseUrl,
  getContext: () => {
    const mapInfo = mode === 'cs' ? csMode.getMapInfo() : null;
    const modeNames = {
      sobrevivencia: 'Sobrevivência',
      treino: 'Treino',
      squad: 'Squad',
      cs: 'CS com bomba',
      online: 'Mata-mata online (Wi-Fi)'
    };
    return {
      mode: modeNames[mode] || mode,
      map: mapInfo?.name || null,
      phase: mode === 'cs' ? csMode.getPhase().phase : null,
      weapon: weapon.preset?.name || null,
      hp: state.hp,
      kills: state.kills,
      x: camera.position.x,
      z: camera.position.z
    };
  },
  onOpen: () => {
    paused = true;
    controls.deactivate();
    document.exitPointerLock?.();
  },
  onClose: () => {
    paused = false;
    // No toque, `activate` só religa a câmera; no desktop, também retoma o
    // pointer lock. Sem isso, fechar a NEXORA no celular deixaria a mira morta.
    if (started) controls.activate();
  }
});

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
  onPlayers: () => openPlayersPanel(),
  // "SAIR DA PARTIDA": salva e recarrega para voltar limpo ao menu
  onExit: () => {
    saveProgress();
    location.reload();
  },
  onOpen: () => {
    paused = true;
    document.exitPointerLock?.();
  },
  onClose: () => {
    paused = false;
    if (started && !controls.isTouch) renderer.domElement.requestPointerLock?.();
  }
});

// Menu principal: JOGAR começa a partida; MATA-MATA ONLINE abre a sala Wi-Fi
const mainMenu = createMenu({
  onPlay: (mode, diff) => startGame(mode, diff),
  onSettings: () => settingsMenu.show(),
  onOnline: (opts) => startOnline(opts),
  onSkinChange: (skin) => { weapon.setSkinAccent?.(skin.trim); weapon.setCharacterFx?.(skin.fx); },
  onWeaponSkinChange: (skin) => weapon.setWeaponSkin?.(skin.color, skin.id),
  onAttachmentsChange: () => applyAttachments(),
  onSkinPreview: (open, skinId) => {
    try { setSkinPreview(open, skinId); } catch (err) { console.warn('Prévia de skin:', err); }
  },
  onWeaponEditor: () => weaponEditor.open()
});

// Editor de arma (MODIFICAR ARMA): carrega os ajustes salvos e abre o painel
const weaponEditor = createWeaponEditor(weapon);
weapon.loadWeaponTuning();

// Missões: dano/cabeça/utilitários direto da arma (vale em todo modo)
weapon.onPlayerHitEnemy = (head, damage, killed) => {
  recordMission('damage', Math.round(damage));
  if (head) recordMission('headshots', 1);
  buzz(killed ? 30 : 10);
};
weapon.onPlayerUtility = () => recordMission('utilities', 1);

function applyAttachments() {
  weapon.setAttachments?.(attachmentMultipliers());
}

// Skin equipada: detalhe colorido na arma desde o início
weapon.setSkinAccent?.(equippedSkin().trim);
weapon.setWeaponSkin?.(equippedWeaponSkin().color, equippedWeaponSkin().id);
weapon.setCharacterFx?.(equippedSkin().fx);
applyAttachments();

// Painel DEV (só na build de desenvolvedor): botão ao lado do CONFIG com
// cheats de nível/skins/partida. Na versão normal não cria nada.
let devGodMode = false;
let devAmmo = false;
let devTimeScale = 1;
let devFreezeEnemies = false;
const devBaseSpeed = player.speed;
const devBaseGravity = player.gravity;
function refillAmmoDev() {
  if (Array.isArray(weapon.reserveAmmo)) weapon.reserveAmmo.fill(9999);
  if (weapon.preset) weapon.ammo = weapon.preset.mag;
}
createDevPanel({
  onProgressChange: () => mainMenu.refresh?.(),
  onSkinChange: (skin) => { weapon.setSkinAccent?.(skin.trim); weapon.setCharacterFx?.(skin.fx); },
  onWeaponSkinChange: (skin) => weapon.setWeaponSkin?.(skin.color, skin.id),
  onAttachmentsChange: () => applyAttachments(),
  onAccessoriesChange: () => {
    if (skinPreviewRaf) setSkinPreview(true, equippedSkin().id, equippedAccessories());
  },
  onHeal: () => { state.hp = 100; },
  onGodMode: (on) => { devGodMode = on; if (on) state.hp = 100; },
  onAmmo: (on) => { devAmmo = on; if (on) refillAmmoDev(); },
  onMoney: () => csMode.addMoney?.(99999),
  onKillAll: () => enemies.damageArea(camera.position.x, camera.position.z, 600, 9999),
  onPlayerSpeed: (mul) => { player.speed = devBaseSpeed * mul; },
  onGravity: (mul) => { player.gravity = devBaseGravity * mul; },
  onFov: (fov) => { camera.fov = fov; camera.updateProjectionMatrix(); },
  onTimeScale: (mul) => { devTimeScale = mul; },
  onFreezeEnemies: (on) => { devFreezeEnemies = on; },
  onTeleportCenter: () => onlineTeleport({ x: 0, z: 0, yaw: 0 }),
  onTeleportRandomSpawn: () => {
    const s = world.spawns[Math.floor(Math.random() * world.spawns.length)];
    if (s) onlineTeleport({ x: s[0], z: s[1], yaw: 0 });
  },
  onSpawnEnemy: () => {
    const fx = -Math.sin(controls.yaw);
    const fz = -Math.cos(controls.yaw);
    enemies.spawn(camera.position.x + fx * 7, camera.position.z + fz * 7);
  },
  onRevive: () => {
    state.hp = 100;
    player.frozen = false;
    if (mode === 'online') onlineAlive = true;
  },
  onPanelOpen: () => { paused = true; document.exitPointerLock?.(); },
  onPanelClose: () => {
    if (started) {
      paused = false;
      if (!controls.isTouch) renderer.domElement.requestPointerLock?.();
    }
  }
});

// Modo atual: 'sobrevivencia' (inimigos) ou 'treino' (só alvos)
let mode = 'sobrevivencia';
let enemiesSpawned = false;
let matchStart = 0;

// Login: o menu só aparece depois de entrar com o perfil
mainMenu.hide();
showLogin(() => mainMenu.show());

// Tutorial de primeira partida: dicas rápidas na tela até tocar em ENTENDI
let tutorialEl = null;
let tutorialTextEl = null;
function maybeShowTutorial() {
  try {
    if (localStorage.getItem('blockfire-tutorial-done')) return;
  } catch { return; }
  if (!tutorialEl) {
    tutorialEl = document.createElement('div');
    tutorialEl.style.cssText =
      'position:fixed;left:50%;bottom:196px;transform:translateX(-50%);z-index:35;' +
      'background:rgba(11,18,24,.88);border:1px solid #ffc94d;border-radius:12px;padding:12px 16px;' +
      'color:#fff;font:600 13px system-ui,Arial,sans-serif;text-align:center;max-width:92vw;';
    tutorialTextEl = document.createElement('div');
    const btn = document.createElement('button');
    btn.textContent = 'ENTENDI!';
    btn.style.cssText =
      'display:block;margin:8px auto 0;border:0;border-radius:8px;padding:8px 18px;background:#1e7a46;' +
      'color:#fff;font:900 13px system-ui,Arial,sans-serif;cursor:pointer;';
    btn.addEventListener('click', () => {
      try { localStorage.setItem('blockfire-tutorial-done', '1'); } catch { /* ignora */ }
      tutorialEl.style.display = 'none';
    });
    tutorialEl.append(tutorialTextEl, btn);
    document.body.appendChild(tutorialEl);
  }
  tutorialTextEl.textContent = controls.isTouch
    ? '🕹️ Esquerda: mover · arrasta na tela pra mirar · 🔴 ATIRAR · 🟦 PULAR'
    : 'WASD mover · mouse mirar · botão esquerdo atirar · espaço pular · Shift correr · C agachar/deslizar';
  tutorialEl.style.display = 'block';
}

// Pontos de nascimento dos inimigos numa arena de CS (sites + centro, com jitter)
function arenaPointsList(arenaPoints) {
  if (!arenaPoints) return null;
  const { sites, tSpawn, ctSpawn } = arenaPoints;
  const center = { x: (tSpawn.x + ctSpawn.x) / 2, z: (tSpawn.z + ctSpawn.z) / 2 };
  const jitter = [[0, 0], [7, 3], [-7, -3], [10, 0], [-10, 0], [0, 9], [0, -9], [5, -6]];
  const pts = [];
  for (const base of [sites.A, sites.B, center]) {
    for (const [dx, dz] of jitter) pts.push([base.x + dx, base.z + dz]);
  }
  return pts;
}

function startGame(chosen, diff) {
  mode = chosen || 'sobrevivencia';
  try {
    localStorage.setItem('blockfire-last-mode', mode);
  } catch { /* sem armazenamento */ }
  stopMenuSnow();
  setBoardLabel('ABATES');
  const statusLine = document.querySelector('#status-line');
  if (statusLine) statusLine.textContent = 'BLOCKFIRE · NATAL';
  matchStart = performance.now();
  lastKillCount = state.kills;
  lastZonePhase = 0;
  lastBrPhase = 0;
  enemies.noRevive = mode === 'squad' || mode === 'br';
  if (mode !== 'squad') {
    // No CS a dificuldade escolhida no menu também vale para os CT (e no BR)
    enemies.tuning = (mode === 'cs' || mode === 'br' || mode === 'guerra')
      ? (DIFFICULTY.enemy[diff?.enemy] || DIFFICULTY.enemy.normal)
      : { hp: 1, aim: 1, cd: 1 };
  }
  if (mode === 'squad') squad.enter(enemies, player, diff);
  if (mode === 'cs') {
    player.setCrouch(false);
    csMode.enter(enemies, player, weapon, diff?.csMap);
    moneyEl.style.display = 'block';
    if (dashBtn) dashBtn.textContent = 'AGACHAR';
  } else {
    csMode.exit();
    moneyEl.style.display = 'none';
    player.setCrouch(false);
    player.allowDash = true;
    player.allowSprint = true;
    player.allowParkour = true;
    if (dashBtn) dashBtn.textContent = 'DASH';
  }
  // Arena opcional (mapas de CS nos outros modos); padrão é a cidade.
  // DEPOIS do csMode.exit(): o exit apaga o mapa do CS e zeraria a arena.
  const ARENA_MODES = ['sobrevivencia', 'zombies', 'sniper', 'domination', 'teamdm'];
  let arenaPoints = null;
  if (mode !== 'cs') {
    if (ARENA_MODES.includes(mode) && diff?.arena && diff.arena !== 'cidade') {
      csMode.buildArena(diff.arena);
      arenaPoints = csMode.getArenaPoints();
      if (arenaPoints) {
        const t = arenaPoints.tSpawn;
        onlineTeleport({ x: t.x, z: t.z, yaw: Math.atan2(t.x, t.z) });
        if (enemiesSpawned) {
          for (const e of enemies.list) scene.remove(e.group);
          enemies.list.length = 0;
          enemies.hitboxes.length = 0;
          enemiesSpawned = false;
        }
      }
    } else {
      csMode.clearArena();
    }
  }
  if (mode === 'domination' || mode === 'teamdm') {
    const domPoints = arenaPoints ? [
      { id: 'A', ...arenaPoints.sites.A },
      {
        id: 'B',
        x: (arenaPoints.tSpawn.x + arenaPoints.ctSpawn.x) / 2,
        z: (arenaPoints.tSpawn.z + arenaPoints.ctSpawn.z) / 2
      },
      { id: 'C', ...arenaPoints.sites.B }
    ] : null;
    teamModes.enter(mode, enemies, DIFFICULTY.team[diff?.team] || DIFFICULTY.team.normal, domPoints);
    setBoardLabel(mode === 'domination' ? 'DOMINAÇÃO' : 'EQUIPE × EQUIPE');
  } else {
    teamModes.exit();
  }
  if (mode === 'guerra') {
    guerra.enter(enemies, weapon, DIFFICULTY.team[diff?.team] || DIFFICULTY.team.normal);
    setBoardLabel('GUERRA');
    camera.position.set(0, player.height, 175);
    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    controls.yaw = 0;
    controls.pitch = 0;
    controls.apply?.();
  } else {
    guerra.exit();
  }
  if (mode === 'sobrevivencia' && !enemiesSpawned) {
    enemies.spawnAll(arenaPoints ? arenaPointsList(arenaPoints) : world.spawns);
    enemiesSpawned = true;
  }
  if (mode === 'zombies') {
    zombies.spawnAll(arenaPoints ? arenaPointsList(arenaPoints) : world.spawns);
  } else {
    zombies.clear();
  }
  if (mode === 'br') {
    battleRoyale.enter(enemies, weapon);
  } else {
    battleRoyale.exit();
  }
  if (mode === 'sniper') {
    weapon.allowed = new Set([5]);
    weapon.select(5);
    if (!enemiesSpawned) {
      enemies.spawnAll(arenaPoints ? arenaPointsList(arenaPoints) : world.spawns);
      enemiesSpawned = true;
    }
  } else if (mode !== 'cs') {
    weapon.allowed = null;
  }
  started = true;
  paused = false;
  message.textContent = '';
  mainMenu.hide();
  controls.activate();
  maybeShowTutorial();
}

// ---------- Online (Wi-Fi): mata-mata sala criada pelo servidor LAN ----------
// O servidor (npm run lan) guarda vida, abates/mortes e renascimento.
// Este aparelho simula o próprio jogador; os outros chegam como avatares.
let onlineClient = null;
let onlineId = null;
let onlineAlive = true;
let onlineScores = [];
let onlineStateT = 0;
const boardLabelEl = document.querySelector('#board-label');

function setBoardLabel(text) {
  if (boardLabelEl) boardLabelEl.textContent = text;
}

// ---------- Lobby online: sala de espera antes da partida ----------
// Depois de criar/entrar, todo mundo fica aqui vendo quem chegou; só o host
// tem o botão de começar (no LAN o servidor avisa todo mundo; na internet o
// host avisa pelos canais WebRTC). Quem entra numa sala já começada vai
// direto para o jogo.
let lobbyEl = null;
let lobbyListEl = null;
let lobbyStartBtn = null;
let lobbyWaitEl = null;
let lobbyCode = '';
let lobbyIsHost = false;
let lobbyHostAddr = '';
let lobbySettings = null;
let onlineTeam = null;
let onlineRoomMode = 'ffa';
let onlineDom = null; // { points:[{id,owner,x,z}], scores:{A,B} } na dominação online
let onlinePlayerName = 'JOGADOR';
let reconnecting = false;
let reconnectEl = null;

function ensureLobby() {
  if (lobbyEl) return lobbyEl;
  lobbyEl = document.createElement('div');
  lobbyEl.id = 'online-lobby';
  lobbyEl.style.cssText =
    'position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;' +
    'background:rgba(8,14,20,.55);font-family:system-ui,Arial,sans-serif;color:#fff;';
  const panel = document.createElement('div');
  panel.style.cssText =
    'width:min(420px,92vw);max-height:88vh;overflow:auto;background:#160b12f2;' +
    'border:2px solid #ffc94d;border-radius:14px;padding:18px;';
  panel.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:19px;letter-spacing:2px;">SALA <span id="lobby-code"></span></h2>' +
    '<div id="lobby-mode" style="font-size:12px;opacity:.75;letter-spacing:1px;margin-bottom:12px;"></div>' +
    '<div class="bf-net-label" style="margin-bottom:8px;">JOGADORES NA SALA</div>' +
    '<div id="lobby-players"></div>' +
    '<p id="lobby-wait" style="font-size:13px;color:#ffd98a;min-height:34px;line-height:1.45;"></p>' +
    '<button id="lobby-share" style="width:100%;padding:11px;border:0;border-radius:10px;' +
    'background:#1e7a46;color:#fff;font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">📤 CONVIDAR AMIGOS</button>' +
    '<button id="lobby-start" style="width:100%;padding:14px;margin-top:8px;border:0;border-radius:10px;' +
    'background:#c1272d;color:#fff;font:900 15px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">COMEÇAR PARTIDA</button>' +
    '<button id="lobby-enter" style="width:100%;padding:11px;margin-top:8px;border:0;border-radius:10px;' +
    'background:#1e7a46;color:#fff;font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;display:none;">JÁ ENTREI? ENTRAR NA PARTIDA</button>' +
    '<button id="lobby-leave" style="width:100%;padding:11px;margin-top:8px;border:0;border-radius:10px;' +
    'background:#ffffff1a;color:#fff;font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">SAIR DA SALA</button>';
  lobbyEl.appendChild(panel);
  document.body.appendChild(lobbyEl);
  lobbyListEl = panel.querySelector('#lobby-players');
  lobbyStartBtn = panel.querySelector('#lobby-start');
  lobbyWaitEl = panel.querySelector('#lobby-wait');
  lobbyStartBtn.addEventListener('click', () => onlineClient?.startMatch?.());
  // Convidado: se o aviso de início se perder, entra na mão na partida
  panel.querySelector('#lobby-enter').addEventListener('click', () => beginOnlineMatch());
  panel.querySelector('#lobby-share').addEventListener('click', async (e) => {
    const modeTxt = lastWasWan ? 'INTERNET (cada um no seu Wi-Fi)' : 'MESMO WI-FI';
    const extra = lastWasWan ? '' : `\nServidor: ${lobbyHostAddr || '(IP do host)'}`;
    const text = `🎮 Joga BLOCKFIRE online comigo!\nModo: ${modeTxt}\nCódigo da sala: ${lobbyCode}${extra}`;
    const btn = e.currentTarget;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'BLOCKFIRE online', text });
        return;
      }
      throw new Error('sem share');
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = '📋 CONVITE COPIADO!';
      } catch {
        btn.textContent = 'Código: ' + lobbyCode;
      }
      setTimeout(() => { btn.textContent = '📤 CONVIDAR AMIGOS'; }, 2000);
    }
  });
  panel.querySelector('#lobby-leave').addEventListener('click', () => {
    onlineClient?.close();
    location.reload();
  });
  return lobbyEl;
}

function refreshLobby() {
  if (!lobbyListEl) return;
  lobbyListEl.replaceChildren();
  for (const p of onlineScores) {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;justify-content:space-between;padding:8px 2px;border-bottom:1px solid #ffffff1f;font-size:14px;';
    const name = document.createElement('span');
    const teamBadge = p.team === 'A' ? '🟦 ' : p.team === 'B' ? '🟥 ' : '';
    name.textContent = teamBadge + p.name + (p.id === onlineId ? ' (você)' : '') + (p.alive === false ? ' · morto' : '');
    const score = document.createElement('b');
    score.style.color = '#b7ff8a';
    score.textContent = `${p.kills ?? 0} × ${p.deaths ?? 0}`;
    row.append(name, score);
    lobbyListEl.appendChild(row);
  }
  if (!onlineScores.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:8px 2px;font-size:14px;opacity:.75;';
    empty.textContent = 'Carregando jogadores…';
    lobbyListEl.appendChild(empty);
  }
}

function showLobby(code, isHost, isWan) {
  ensureLobby();
  lobbyCode = code || '';
  lobbyIsHost = !!isHost;
  lobbyEl.querySelector('#lobby-code').textContent = lobbyCode;
  lobbyEl.querySelector('#lobby-mode').textContent =
    (isWan ? 'INTERNET · CADA UM NO SEU WI-FI' : 'MESMO WI-FI (LAN)') +
    (lobbySettings
      ? ` · ${Math.round(lobbySettings.matchMs / 60000)} min · ${lobbySettings.matchKills} abates`
      : '');
  lobbyStartBtn.style.display = lobbyIsHost ? 'block' : 'none';
  const enterBtn = lobbyEl.querySelector('#lobby-enter');
  if (enterBtn) enterBtn.style.display = lobbyIsHost ? 'none' : 'block';
  lobbyWaitEl.textContent = lobbyIsHost
    ? 'Você é o host: passe o código aos amigos e toque em COMEÇAR quando estiverem prontos.'
    : 'Aguardando o host começar a partida…';
  refreshLobby();
  lobbyEl.style.display = 'flex';
}

function hideLobby() {
  if (lobbyEl) lobbyEl.style.display = 'none';
}

// Começa a partida para este aparelho (chamado pelo aviso do host/servidor).
function beginOnlineMatch() {
  if (started) return;
  recordMission('onlineMatches', 1);
  hideLobby();
  hideResults();
  matchStart = performance.now();
  started = true;
  paused = false;
  message.textContent = '';
  mainMenu.hide();
  controls.activate();
  const statusLine = document.querySelector('#status-line');
  if (statusLine) statusLine.textContent = `SALA ${lobbyCode} · NATAL`;
  showMsg(`SALA ${lobbyCode} — boa caçada!`, 4000);
}

// ---------- Fim de partida online: tela de resultados/pódio ----------
let resultsEl = null;
let resultsTitleEl = null;
let resultsListEl = null;
let resultsRematchBtn = null;
let lastWasWan = false;

function ensureResults() {
  if (resultsEl) return resultsEl;
  resultsEl = document.createElement('div');
  resultsEl.id = 'online-results';
  resultsEl.style.cssText =
    'position:fixed;inset:0;z-index:45;display:none;align-items:center;justify-content:center;' +
    'background:rgba(8,14,20,.55);font-family:system-ui,Arial,sans-serif;color:#fff;';
  const panel = document.createElement('div');
  panel.style.cssText =
    'width:min(420px,92vw);max-height:88vh;overflow:auto;background:#160b12f2;' +
    'border:2px solid #ffc94d;border-radius:14px;padding:18px;';
  panel.innerHTML =
    '<h2 id="res-title" style="margin:0 0 12px;font-size:20px;letter-spacing:1px;text-align:center;"></h2>' +
    '<div id="res-list"></div>' +
    '<button id="res-rematch" style="width:100%;padding:14px;margin-top:16px;border:0;border-radius:10px;' +
    'background:#c1272d;color:#fff;font:900 15px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">REVANCHE (VOLTA AO LOBBY)</button>' +
    '<button id="res-menu" style="width:100%;padding:11px;margin-top:8px;border:0;border-radius:10px;' +
    'background:#ffffff1a;color:#fff;font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">MENU</button>';
  resultsEl.appendChild(panel);
  document.body.appendChild(resultsEl);
  resultsTitleEl = panel.querySelector('#res-title');
  resultsListEl = panel.querySelector('#res-list');
  resultsRematchBtn = panel.querySelector('#res-rematch');
  resultsRematchBtn.addEventListener('click', () => onlineClient?.rematch?.());
  panel.querySelector('#res-menu').addEventListener('click', () => {
    onlineClient?.close();
    location.reload();
  });
  return resultsEl;
}

function hideResults() {
  if (resultsEl) resultsEl.style.display = 'none';
}

function showResults(winnerId, winnerTeam = null) {
  ensureResults();
  const board = [...onlineScores].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const winner = board.find((p) => p.id === winnerId);
  const teamName = winnerTeam === 'A' ? '🟦 Time Azul' : winnerTeam === 'B' ? '🟥 Time Vermelho' : null;
  resultsTitleEl.textContent = teamName
    ? (onlineTeam === winnerTeam
      ? `🏆 SEU TIME VENCEU! (${teamName})`
      : `🏆 ${teamName} venceu!`)
    : !winnerId
      ? 'EMPATE!'
      : winnerId === onlineId
        ? '🏆 VOCÊ VENCEU!'
        : `🏆 ${winner?.name || 'Alguém'} venceu!`;
  resultsListEl.replaceChildren();
  const medals = ['🥇', '🥈', '🥉'];
  board.forEach((p, i) => {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;justify-content:space-between;padding:9px 2px;border-bottom:1px solid #ffffff1f;font-size:15px;';
    const name = document.createElement('span');
    name.textContent = `${medals[i] || '•'} ${p.name}${p.id === onlineId ? ' (você)' : ''}`;
    const score = document.createElement('b');
    score.style.color = '#b7ff8a';
    score.textContent = `${p.kills ?? 0} × ${p.deaths ?? 0}`;
    row.append(name, score);
    resultsListEl.appendChild(row);
  });
  resultsRematchBtn.style.display = lobbyIsHost ? 'block' : 'none';
  resultsEl.style.display = 'flex';
}

// Depois da revanche: vida cheia, posições novas do sorteio e de volta ao lobby
function resetOnlineAfterMatch(spawns) {
  state.hp = 100;
  onlineAlive = true;
  player.frozen = false;
  const mine = spawns?.[onlineId];
  if (mine) onlineTeleport(mine);
  remotePlayers.clear();
  for (const p of onlineScores) {
    if (p.id === onlineId) continue;
    const s = spawns?.[p.id];
    remotePlayers.add(s ? { ...p, x: s.x, z: s.z, yaw: s.yaw } : p);
  }
  for (const b of chatBubbles.values()) b.el.remove();
  chatBubbles.clear();
  hideResults();
  if (!started) showLobby(lobbyCode, lobbyIsHost, lastWasWan);
}

// ---------- Amizade online: painel de jogadores + notificações ----------
// O pedido viaja pela sala (LAN/internet) e a resposta chega ao remetente.
// A lista de amigos fica salva neste aparelho pelo código pessoal (friends.js).
let playersPanelEl = null;
let playersListEl = null;
let friendsListEl = null;
let playersCodeEl = null;
let notifWrapEl = null;
const pendingFriendIds = new Set();
const friendNotifs = new Map(); // id do remetente -> elemento da notificação

function ensurePlayersPanel() {
  if (playersPanelEl) return playersPanelEl;
  playersPanelEl = document.createElement('div');
  playersPanelEl.id = 'online-players';
  playersPanelEl.style.cssText =
    'position:fixed;inset:0;z-index:52;display:none;align-items:center;justify-content:center;' +
    'background:rgba(8,14,20,.6);font-family:system-ui,Arial,sans-serif;color:#fff;';
  const panel = document.createElement('div');
  panel.style.cssText =
    'width:min(440px,94vw);max-height:88vh;overflow:auto;background:#160b12f5;' +
    'border:2px solid #7a4fb5;border-radius:14px;padding:18px;';
  panel.innerHTML =
    '<h2 style="margin:0 0 4px;font-size:19px;letter-spacing:2px;">👥 JOGADORES DA SALA</h2>' +
    '<div style="font-size:12px;opacity:.8;margin-bottom:10px;">Seu código de amigo: ' +
    '<b id="my-friend-code" style="color:#ffc94d;"></b> ' +
    '<button id="copy-friend-code" style="border:0;border-radius:6px;padding:3px 8px;background:#ffffff22;color:#fff;cursor:pointer;">COPIAR</button></div>' +
    '<div class="bf-net-label" style="margin-bottom:6px;">NA SALA</div>' +
    '<div id="players-list"></div>' +
    '<div class="bf-net-label" style="margin:12px 0 6px;">MEUS AMIGOS</div>' +
    '<div id="friends-list"></div>' +
    '<button id="players-close" style="width:100%;padding:11px;margin-top:12px;border:0;border-radius:10px;' +
    'background:#ffffff1a;color:#fff;font:800 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;">FECHAR</button>';
  playersPanelEl.appendChild(panel);
  document.body.appendChild(playersPanelEl);
  playersListEl = panel.querySelector('#players-list');
  friendsListEl = panel.querySelector('#friends-list');
  playersCodeEl = panel.querySelector('#my-friend-code');
  panel.querySelector('#players-close').addEventListener('click', () => {
    playersPanelEl.style.display = 'none';
  });
  panel.querySelector('#copy-friend-code').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(getMyFriendCode());
      showMsg('Código de amigo copiado! 📋', 2000);
    } catch {
      showMsg(`Seu código: ${getMyFriendCode()}`, 3000);
    }
  });
  // Botão rápido no chat: mesma caixa, fora das configurações.
  return playersPanelEl;
}

function rowButton(text, css, onClick) {
  const b = document.createElement('button');
  b.textContent = text;
  b.style.cssText = 'border:0;border-radius:8px;padding:8px 10px;cursor:pointer;font:800 12px system-ui;' + css;
  b.addEventListener('click', onClick);
  return b;
}

function buildPlayersPanel() {
  ensurePlayersPanel();
  playersCodeEl.textContent = getMyFriendCode();
  playersListEl.replaceChildren();
  const others = onlineScores.filter((p) => p.id !== onlineId && !p.bot);
  if (!others.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:13px;opacity:.75;padding:4px 2px;';
    empty.textContent = 'Ninguém mais na sala agora.';
    playersListEl.appendChild(empty);
  }
  for (const p of others) {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;justify-content:space-between;align-items:center;gap:8px;' +
      'background:#0b1218cc;border:1px solid #ffffff26;border-radius:10px;padding:8px 10px;margin-bottom:6px;';
    const label = document.createElement('span');
    label.style.cssText = 'font:800 13px system-ui;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    label.textContent = `${p.team === 'A' ? '🟦' : p.team === 'B' ? '🟥' : '👤'} ${p.name}`;
    row.appendChild(label);
    if (pendingFriendIds.has(p.id)) {
      const wait = document.createElement('span');
      wait.style.cssText = 'font:700 11px system-ui;color:#ffd98a;white-space:nowrap;';
      wait.textContent = 'PEDIDO ENVIADO…';
      row.appendChild(wait);
    } else {
      row.appendChild(rowButton('➕ PEDIDO', 'background:#5b2ee5;color:#fff;', () => {
        onlineClient?.sendFriendRequest?.(p.id, onlinePlayerName, getMyFriendCode());
        pendingFriendIds.add(p.id);
        buildPlayersPanel();
      }));
    }
    playersListEl.appendChild(row);
  }

  friendsListEl.replaceChildren();
  const friends = loadFriends();
  if (!friends.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:13px;opacity:.75;padding:4px 2px;';
    empty.textContent = 'Nenhum amigo ainda. Envie um pedido para alguém da sala.';
    friendsListEl.appendChild(empty);
  }
  for (const f of friends) {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;justify-content:space-between;align-items:center;gap:8px;' +
      'background:#0b1218cc;border:1px solid #ffc94d55;border-radius:10px;padding:8px 10px;margin-bottom:6px;';
    const label = document.createElement('span');
    label.style.cssText = 'font:800 13px system-ui;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    label.textContent = `⭐ ${f.name} · ${f.code}`;
    row.appendChild(label);
    row.appendChild(rowButton('REMOVER', 'background:#762b32;color:#fff;', () => {
      removeFriend(f.code);
      buildPlayersPanel();
    }));
    friendsListEl.appendChild(row);
  }
}

function openPlayersPanel() {
  if (mode !== 'online') {
    showMsg('O painel de jogadores vale durante uma partida online.', 3000);
    return;
  }
  buildPlayersPanel();
  playersPanelEl.style.display = 'flex';
}

// Notificação no canto da tela com ACEITAR/RECUSAR (empilha até 3).
function pushFriendNotification(from) {
  if (!from?.id || friendNotifs.has(from.id)) return;
  if (!notifWrapEl) {
    notifWrapEl = document.createElement('div');
    notifWrapEl.style.cssText =
      'position:fixed;right:12px;top:140px;z-index:54;display:flex;flex-direction:column;gap:8px;' +
      'width:min(270px,72vw);font-family:system-ui,Arial,sans-serif;';
    document.body.appendChild(notifWrapEl);
  }
  while (notifWrapEl.children.length >= 3) notifWrapEl.firstChild.remove();
  const card = document.createElement('div');
  card.style.cssText =
    'background:#160b12f2;border:1px solid #7a4fb5;border-radius:12px;padding:10px 12px;color:#fff;' +
    'font-size:13px;box-shadow:0 6px 18px #0008;';
  const text = document.createElement('div');
  text.style.cssText = 'font-weight:700;margin-bottom:8px;line-height:1.35;';
  text.textContent = friendRequestText(from.name);
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:6px;';
  const close = () => {
    card.remove();
    friendNotifs.delete(from.id);
  };
  actions.append(
    rowButton('ACEITAR ✓', 'flex:1;background:#1e7a46;color:#fff;', () => {
      addFriend({ name: from.name, code: from.code });
      onlineClient?.sendFriendResponse?.(from.id, true, onlinePlayerName, getMyFriendCode());
      showMsg(`${from.name} agora é seu amigo! ⭐`, 2500);
      close();
    }),
    rowButton('RECUSAR', 'flex:1;background:#762b32;color:#fff;', () => {
      onlineClient?.sendFriendResponse?.(from.id, false, onlinePlayerName, getMyFriendCode());
      close();
    })
  );
  card.append(text, actions);
  notifWrapEl.appendChild(card);
  friendNotifs.set(from.id, card);
  setTimeout(() => { if (friendNotifs.get(from.id) === card) close(); }, 30000);
}

// ---------- Chat rápido: frases prontas, feed e balão sobre o jogador ----------
const CHAT_PHRASES = ['Boa!', 'Segura aí!', 'Ajuda!', 'kkkk', 'Boa caçada!', 'Recarregando…', 'Corre!', 'GG!'];
let chatFeedEl = null;
let chatBtnEl = null;
let chatMenuEl = null;
const chatBubbles = new Map(); // id -> { el, until }
const chatVec = new THREE.Vector3();

function ensureChatUI() {
  if (chatBtnEl) return;
  chatFeedEl = document.createElement('div');
  chatFeedEl.style.cssText =
    'position:fixed;left:14px;top:150px;z-index:15;pointer-events:none;display:flex;' +
    'flex-direction:column;gap:4px;width:min(280px,62vw);font-family:system-ui,Arial,sans-serif;';
  chatMenuEl = document.createElement('div');
  chatMenuEl.style.cssText =
    'position:fixed;left:14px;bottom:352px;z-index:16;display:none;flex-direction:column;gap:6px;' +
    'background:#160b12f2;border:2px solid #ffc94d;border-radius:12px;padding:10px;';
  // Texto livre (além das frases prontas abaixo)
  const chatForm = document.createElement('div');
  chatForm.style.cssText = 'display:flex;gap:6px;';
  const chatInput = document.createElement('input');
  chatInput.type = 'text';
  chatInput.maxLength = 80;
  chatInput.placeholder = 'Escreva sua mensagem…';
  chatInput.autocomplete = 'off';
  chatInput.style.cssText =
    'flex:1;min-width:0;padding:9px 10px;border-radius:8px;border:1px solid #ffffff44;' +
    'background:#0b1218;color:#fff;font:600 13px system-ui,Arial,sans-serif;';
  const chatSend = document.createElement('button');
  chatSend.textContent = 'ENVIAR';
  chatSend.style.cssText =
    'border:0;border-radius:8px;padding:9px 12px;background:#1e7a46;color:#fff;' +
    'font:800 12px system-ui,Arial,sans-serif;cursor:pointer;';
  const sendFree = () => {
    const text = chatInput.value.trim();
    if (!text) return;
    onlineClient?.sendChat?.(text);
    chatInput.value = '';
    chatMenuEl.style.display = 'none';
    chatInput.blur();
  };
  chatSend.addEventListener('click', sendFree);
  chatInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') sendFree();
  });
  chatForm.append(chatInput, chatSend);
  chatMenuEl.appendChild(chatForm);

  const emoteRow = document.createElement('div');
  emoteRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
  for (const [label, emote] of [
    ['👋 Acenar', 'wave'], ['💃 Dançar', 'dance'], ['⬆️ Pular', 'jump'],
    ['👍 Joia', 'thumb'], ['👉 Apontar', 'point'], ['🪑 Sentar', 'sit']
  ]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText =
      'flex:1 1 30%;border:0;border-radius:8px;padding:9px 6px;background:#5b2ee5;color:#fff;' +
      'font:800 12px system-ui,Arial,sans-serif;cursor:pointer;';
    b.addEventListener('click', () => {
      onlineClient?.sendEmote?.(emote);
      chatMenuEl.style.display = 'none';
    });
    emoteRow.appendChild(b);
  }
  chatMenuEl.appendChild(emoteRow);

  for (const phrase of CHAT_PHRASES) {
    const btn = document.createElement('button');
    btn.textContent = phrase;
    btn.style.cssText =
      'border:0;border-radius:8px;padding:9px 14px;background:#ffffff1a;color:#fff;' +
      'font:800 13px system-ui,Arial,sans-serif;cursor:pointer;text-align:left;';
    btn.addEventListener('click', () => {
      onlineClient?.sendChat?.(phrase);
      chatMenuEl.style.display = 'none';
    });
    chatMenuEl.appendChild(btn);
  }
  chatBtnEl = document.createElement('button');
  chatBtnEl.textContent = '💬 FALAR';
  chatBtnEl.style.cssText =
    'position:fixed;left:14px;bottom:306px;z-index:15;border:0;border-radius:999px;padding:9px 14px;' +
    'background:rgba(0,0,0,.5);color:#fff;font:800 12px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;';
  chatBtnEl.addEventListener('click', () => {
    chatMenuEl.style.display = chatMenuEl.style.display === 'flex' ? 'none' : 'flex';
  });
  document.body.append(chatFeedEl, chatMenuEl, chatBtnEl);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyT' && mode === 'online') {
      chatMenuEl.style.display = chatMenuEl.style.display === 'flex' ? 'none' : 'flex';
    }
  });
}

function feedChat(name, text) {
  ensureChatUI();
  const line = document.createElement('div');
  line.style.cssText =
    'background:rgba(0,0,0,.45);border-radius:8px;padding:5px 10px;color:#fff;' +
    'font:600 13px system-ui,Arial,sans-serif;';
  line.textContent = `${name}: ${text}`;
  chatFeedEl.appendChild(line);
  while (chatFeedEl.children.length > 5) chatFeedEl.firstChild.remove();
  setTimeout(() => line.remove(), 5000);
}

function showChatBubble(id, text) {
  if (id === onlineId) return;
  ensureChatUI();
  let b = chatBubbles.get(id);
  if (!b) {
    const el = document.createElement('div');
    el.style.cssText =
      'position:fixed;transform:translate(-50%,-100%);background:#fff;color:#16202a;' +
      'border-radius:10px;padding:4px 10px;font:700 13px system-ui,Arial,sans-serif;' +
      'pointer-events:none;z-index:15;white-space:nowrap;display:none;';
    document.body.appendChild(el);
    b = { el, until: 0 };
    chatBubbles.set(id, b);
  }
  b.el.textContent = text;
  b.el.style.display = 'block';
  b.until = performance.now() + 3500;
}

function updateChatBubbles() {
  if (!chatBubbles.size) return;
  const now = performance.now();
  for (const [id, b] of [...chatBubbles]) {
    if (now > b.until) {
      b.el.remove();
      chatBubbles.delete(id);
      continue;
    }
    const a = remotePlayers.map.get(id);
    if (!a) { b.el.style.display = 'none'; continue; }
    chatVec.set(a.tx || 0, (a.ty || 0) + 2.7, a.tz || 0).project(camera);
    if (chatVec.z > 1) { b.el.style.display = 'none'; continue; }
    b.el.style.display = 'block';
    b.el.style.left = `${(chatVec.x * 0.5 + 0.5) * window.innerWidth}px`;
    b.el.style.top = `${(-chatVec.y * 0.5 + 0.5) * window.innerHeight}px`;
  }
}

// ---------- Minimapa (canto, sem girar: norte para cima) ----------
const minimapEl = document.querySelector('#minimap');
const fpsEl = document.querySelector('#fps-counter');
let fpsFrames = 0;
let fpsAcc = 0;
let fpsValue = 0;
const minimapCtx = minimapEl?.getContext('2d');
let minimapT = 0;

function drawMinimap() {
  if (!minimapCtx) return;
  const W = minimapEl.width;
  const H = minimapEl.height;
  // Cada modo tem seu centro/escala: cidade (0,0), Squad (600,600), CS (-600,600)
  const view = mode === 'squad'
    ? { ox: 600, oz: 600, half: 85 }
    : mode === 'cs'
      ? { ox: -600, oz: 600, half: 75 }
      : { ox: 0, oz: 0, half: 200 };
  const toMap = (x, z) => [
    Math.max(4, Math.min(W - 4, (((x - view.ox) + view.half) / (view.half * 2)) * W)),
    Math.max(4, Math.min(H - 4, (((z - view.oz) + view.half) / (view.half * 2)) * H))
  ];
  const ctx = minimapCtx;
  ctx.fillStyle = 'rgba(8,18,28,.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.lineWidth = 1;
  for (const v of [-view.half / 2, 0, view.half / 2]) {
    const [gx] = toMap(view.ox + v, view.oz);
    const [, gy] = toMap(view.ox, view.oz + v);
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }
  // Zona atual (Squad/BR) como círculo no minimapa, no centro dela
  if (mode === 'squad' || mode === 'br') {
    const zone = mode === 'squad' ? squad.getZone?.() : battleRoyale.getZoneInfo();
    if (zone) {
      const [zx, zy] = toMap(zone.cx ?? 0, zone.cz ?? 0);
      ctx.strokeStyle = 'rgba(80,200,255,.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(zx, zy, (zone.radius / (view.half * 2)) * W, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const dot = (x, z, color, r = 3) => {
    const [mx, my] = toMap(x, z);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
  };
  if (mode === 'online') {
    for (const a of remotePlayers.map.values()) {
      if (a.alive) dot(a.tx, a.tz, '#ffb020');
    }
  } else {
    if (mode === 'zombies') {
      for (const z of zombies.list) if (z.alive) dot(z.group.position.x, z.group.position.z, '#9be15d');
    }
    if (mode !== 'cs') {
      for (const e of enemies.list) if (e.alive) dot(e.x, e.z, '#ff5252');
    }
    for (const a of enemies.allies || []) if (!a.dead) dot(a.x, a.z, '#69f0ae');
  }
  if (mode === 'guerra') {
    for (const v of guerra.getVehicles()) {
      dot(v.x, v.z, v.team === 'us' ? '#37b6ff' : '#ff5252', 4);
    }
  }
  if (mode === 'online' && onlineDom?.points?.length) {
    // Pontos da dominação: azul do time A, vermelho do B, cinza neutro
    for (const p of onlineDom.points) {
      dot(p.x, p.z, p.owner === 'A' ? '#37b6ff' : p.owner === 'B' ? '#ff5252' : '#9fb0c0', 5);
    }
  }
  // Jogador: bolinha branca com risquinho para onde está olhando
  const [px, py] = toMap(camera.position.x, camera.position.z);
  const fx = -Math.sin(controls.yaw);
  const fz = -Math.cos(controls.yaw);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + fx * 11, py + fz * 11);
  ctx.stroke();
  dot(camera.position.x, camera.position.z, '#ffffff', 4);
}

// Progressão: XP por abates/vitórias; subir de nível desbloqueia skins.
let lastKillCount = 0;
let lastZonePhase = 0;
let lastBrPhase = 0;
let lastInfHp = 100;
// Feedback mobile: vibração curtinha (hit, dano, level up). Sem suporte, ignora.
const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* sem vibração */ } };

// Conquistas desbloqueadas pagam +25 XP cada e avisam na tela
function handleAchievements(news) {
  if (!news?.length) return;
  addXP(news.length * ACHIEVEMENT_XP_VALUE);
  showMsg(`🏆 Conquista: ${news[0].name}! (+${news.length * ACHIEVEMENT_XP_VALUE} XP)`, 4000);
  buzz([30, 50, 30]);
}
const ACHIEVEMENT_XP_VALUE = 25;

// Missões: soma progresso e avisa quando completa (resgate é no menu)
function recordMission(metric, amount = 1) {
  const done = recordMetric(metric, amount);
  if (done.length) {
    showMsg(`🎯 Missão completa: ${done[0].name}! Pegue a recompensa no menu.`, 3500);
  }
  handleAchievements(recordAchievementMetric(metric, amount));
}

function awardXP(amount) {
  const r = addXP(amount);
  handleAchievements(syncAchievementState());
  if (r.leveledUp) {
    const novas = [...r.unlockedSkins, ...(r.unlockedWeaponSkins || []), ...(r.unlockedAttachments || [])]
      .map((s) => s.name).join(', ');
    showMsg(`NÍVEL ${r.newLevel}!` + (novas ? ` Desbloqueou: ${novas}!` : ''), 4500);
    buzz([30, 50, 30]);
    jingleThrottled();
  }
  return r;
}

function onlineTeleport(spawn) {
  player.frozen = false;
  player.velocity.set(0, 0, 0);
  player.feetY = spawn.y || 0;
  player.isSliding = false;
  player.crouching = false;
  camera.position.set(spawn.x, player.feetY + player.height, spawn.z);
  controls.yaw = spawn.yaw || 0;
  controls.pitch = 0;
  controls.recoilTargetPitch = 0;
  controls.recoilTargetYaw = 0;
  controls.recoilCurrentPitch = 0;
  controls.recoilCurrentYaw = 0;
  controls.apply();
  lastBase.copy(camera.position);
  camOffset.set(0, 0, 0);
}

function onlineEndScreen(text) {
  hideLobby();
  started = false;
  controls.deactivate();
  message.textContent = text;
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
}

// Reconexão automática: se a conexão cair no meio da partida, tenta voltar
// para a mesma sala por até 5 vezes antes de desistir e mostrar o fim de jogo.
async function tryReconnectOnline() {
  if (reconnecting || mode !== 'online' || !onlineClient) return;
  reconnecting = true;
  if (!reconnectEl) {
    reconnectEl = document.createElement('div');
    reconnectEl.style.cssText =
      'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:46;' +
      'background:rgba(11,18,24,.9);border:1px solid #ffc94d;border-radius:10px;padding:10px 18px;' +
      'color:#ffd98a;font:800 14px system-ui,Arial,sans-serif;';
    document.body.appendChild(reconnectEl);
  }
  const banner = (text) => {
    reconnectEl.textContent = text;
    reconnectEl.style.display = 'block';
  };
  banner('📶 Conexão caiu — tentando reconectar…');
  try {
    for (let attempt = 1; attempt <= 5; attempt++) {
      if (attempt > 1) banner(`📶 Reconectando… (tentativa ${attempt}/5)`);
      await new Promise((r) => setTimeout(r, 1500));
      if (mode !== 'online') return;
      try {
        const joined = await onlineClient.reconnect(lobbyCode, onlinePlayerName);
        onlineId = joined.id;
        onlineScores = joined.scoreboard || onlineScores;
        remotePlayers.clear();
        for (const p of joined.players || []) {
          if (p.id !== onlineId) remotePlayers.add(p);
        }
        state.hp = 100;
        onlineAlive = true;
        player.frozen = false;
        if (joined.spawn) onlineTeleport(joined.spawn);
        started = true;
        paused = false;
        controls.activate();
        reconnectEl.style.display = 'none';
        showMsg('Reconectado! Boa caçada de volta 🎮', 3000);
        return;
      } catch {
        // tenta de novo no próximo loop
      }
    }
    reconnectEl.style.display = 'none';
    onlineClient?.close();
    onlineEndScreen('Não consegui reconectar à sala. Toque para voltar ao menu.');
  } finally {
    reconnecting = false;
  }
}

// ---------- Vestiário 3D (tela Personagem/Skins) ----------
// Renderer próprio num canvas do menu mostrando o boneco girando com a skin
// selecionada/equipada (mesmo modelo do online, com o efeito de partícula).
let skinPreview = null;
let skinPreviewRaf = 0;
let skinPreviewLast = 0;
let skinPreviewYaw = 0;

function setSkinPreview(open, skinId, accessories) {
  if (!open) {
    if (skinPreviewRaf) cancelAnimationFrame(skinPreviewRaf);
    skinPreviewRaf = 0;
    return;
  }
  const canvas = document.querySelector('#bf-preview-canvas');
  if (!canvas) return;
  if (!skinPreview) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 100);
    camera.position.set(0, 1.7, 4.4);
    camera.lookAt(0, 1.05, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(2, 4, 3);
    scene.add(dir);
    const stub = new RemotePlayers(THREE, scene);
    skinPreview = { renderer, scene, camera, stub, canvas, w: 0, h: 0, dist: 4.4, yawOff: 0 };
    // Arrastar gira o boneco; rolagem/pinça aproxima e afasta a câmera
    const pointers = new Map();
    let pinchD = 0;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId) || !skinPreview) return;
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        skinPreview.yawOff += (e.clientX - prev.x) * 0.012;
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchD) skinPreview.dist = Math.max(2.6, Math.min(7, skinPreview.dist + (pinchD - d) * 0.01));
        pinchD = d;
      }
    });
    const endPointer = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchD = 0;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (skinPreview) {
        skinPreview.dist = Math.max(2.6, Math.min(7, skinPreview.dist + Math.sign(e.deltaY) * 0.3));
      }
    }, { passive: false });
  }
  const { stub } = skinPreview;
  const accNow = accessories || equippedAccessories();
  if (!stub.map.get(777)) {
    stub.add({ id: 777, name: 'VOCÊ', x: 0, y: 0, z: 0, yaw: 0, skin: equippedSkin().id, accessories: accNow });
  }
  if (skinId || accessories) {
    stub.applyState({ id: 777, skin: skinId || equippedSkin().id, accessories: accNow, x: 0, y: 0, z: 0, yaw: 0, alive: true });
  }
  if (skinPreviewRaf) return;
  skinPreviewLast = performance.now();
  const tick = (t) => {
    skinPreviewRaf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max((t - skinPreviewLast) / 1000, 0.001));
    skinPreviewLast = t;
    const pv = skinPreview;
    if (!pv) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && h && (w !== pv.w || h !== pv.h)) {
      pv.w = w;
      pv.h = h;
      pv.renderer.setSize(w, h, false);
      pv.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      pv.camera.aspect = w / h;
      pv.camera.updateProjectionMatrix();
    }
    pv.stub.update(dt);
    const avatar = pv.stub.map.get(777);
    if (avatar) {
      skinPreviewYaw += dt * 0.7;
      avatar.group.rotation.y = skinPreviewYaw + (pv.yawOff || 0);
    }
    pv.camera.position.set(0, 1.7, pv.dist || 4.4);
    pv.camera.lookAt(0, 1.05, 0);
    pv.renderer.render(pv.scene, pv.camera);
  };
  skinPreviewRaf = requestAnimationFrame(tick);
}

async function startOnline({ action, code, host, name, settings: roomSettings, mode: roomMode }) {
  mode = 'online';
  stopMenuSnow();
  csMode.exit();
  moneyEl.style.display = 'none';
  player.setCrouch(false);
  player.allowDash = true;
  player.allowSprint = true;
  player.allowParkour = true;
  if (dashBtn) dashBtn.textContent = 'DASH';
  setBoardLabel('ABATES × MORTES');
  remotePlayers.clear();
  onlineScores = [];
  onlineAlive = true;
  onlineId = null;

  try {
    const isWan = action === 'create-wan' || action === 'join-wan';
    lastWasWan = isWan;
    lobbyHostAddr = host || '';
    onlinePlayerName = name || 'JOGADOR';
    ensureChatUI();
    mainMenu.setOnlineStatus(isWan
      ? 'Conectando pela internet (o host coordena a sala)…'
      : 'Conectando ao servidor Wi-Fi…');
    onlineClient = isWan
      ? new WanClient({ action, code, name, settings: roomSettings, mode: roomMode })
      : new OnlineClient({ host });
    onlineClient.on('state', (m) => {
      if (m.id !== onlineId) remotePlayers.applyState(m);
      // Convidado preso no lobby: se um humano já está jogando, entra junto
      // (o aviso de início às vezes se perde entre versões/aparelhos).
      if (!started && !m.bot && m.id !== onlineId && lobbyEl && lobbyEl.style.display !== 'none' && !lobbyIsHost) {
        beginOnlineMatch();
      }
    });
    onlineClient.on('player-joined', (m) => {
      if (m.player && m.player.id !== onlineId) {
        remotePlayers.add(m.player);
        showMsg(`${m.player.name} entrou na sala`);
      }
      if (m.scoreboard) onlineScores = m.scoreboard;
    });
    onlineClient.on('player-left', (m) => {
      remotePlayers.remove(m.id);
      if (m.scoreboard) onlineScores = m.scoreboard;
      showMsg('Um jogador saiu da sala');
    });
    // No lobby, a lista de jogadores se atualiza junto com o placar.
    const refreshLobbySoon = () => refreshLobby();
    onlineClient.on('player-joined', refreshLobbySoon);
    onlineClient.on('player-left', refreshLobbySoon);
    onlineClient.on('shot', (m) => {
      remotePlayers.showShot(m.id, m.from, m.end);
      const d = Math.hypot(
        camera.position.x - (m.from?.[0] || 0),
        camera.position.z - (m.from?.[2] || 0)
      );
      remoteShotSound(d);
    });
    onlineClient.on('damage', (m) => {
      state.hp = Math.max(0, m.hp);
      if (enemies.flashEl) {
        enemies.flashEl.style.opacity = '1';
        requestAnimationFrame(() => { enemies.flashEl.style.opacity = '0'; });
      }
      shake = Math.max(shake, 0.18);
    });
    onlineClient.on('died', (m) => {
      onlineAlive = false;
      player.frozen = true;
      showMsg(`Você morreu — renascendo em ${m.respawnIn}s`, 3200);
    });
    onlineClient.on('respawn', (m) => {
      state.hp = 100;
      onlineAlive = true;
      onlineTeleport(m.spawn);
      showMsg('Você renasceu! Boas festas, boa caçada!');
    });
    onlineClient.on('player-died', (m) => remotePlayers.setAlive(m.id, false));
    onlineClient.on('player-respawned', (m) => remotePlayers.setAlive(m.id, true, m.spawn));
    onlineClient.on('killfeed', (m) => {
      showMsg(m.text, 2600);
      if (m.killerId === onlineId) { jingleThrottled(); awardXP(15); recordMission('kills', 1); }
    });
    onlineClient.on('scoreboard', (m) => { onlineScores = m.players || []; refreshLobby(); });
    onlineClient.on('match-start', () => beginOnlineMatch());
    onlineClient.on('match-end', (m) => {
      onlineScores = m.players || onlineScores;
      started = false;
      controls.deactivate();
      hideLobby();
      showResults(m.winnerId, m.winnerTeam);
    });
    onlineClient.on('match-reset', (m) => resetOnlineAfterMatch(m.spawns));
    onlineDom = null;
    onlineClient.on('dom', (m) => {
      onlineDom = { points: m.points || [], scores: m.scores || null };
      setBoardLabel('PONTOS A × B');
    });
    onlineClient.on('ice', (m) => {
      if (m.id !== onlineId) weapon.spawnRemoteIceWall?.(m);
    });
    onlineClient.on('friend-request', (m) => {
      if (m.from?.id === onlineId) return;
      pushFriendNotification(m.from);
    });
    onlineClient.on('friend-accept', (m) => {
      if (addFriend({ name: m.from?.name, code: m.from?.code })) {
        showMsg(`${m.from?.name || 'Jogador'} aceitou! Vocês agora são amigos ⭐`, 3000);
      }
      pendingFriendIds.delete(m.from?.id);
      buildPlayersPanel();
    });
    onlineClient.on('friend-reject', (m) => {
      showMsg(`${m.from?.name || 'Jogador'} recusou o pedido de amizade.`, 2500);
      pendingFriendIds.delete(m.from?.id);
      buildPlayersPanel();
    });
    onlineClient.on('emote', (m) => {
      const a = remotePlayers.map.get(m.id);
      if (a) { a.emote = m.emote; a.emoteT = 0; }
      const emoji = { wave: '👋', dance: '💃', jump: '⬆️', thumb: '👍', point: '👉', sit: '🪑' }[m.emote];
      if (emoji && m.id !== onlineId) showChatBubble(m.id, emoji);
    });
    onlineClient.on('chat', (m) => {
      const name = m.id === onlineId
        ? 'Você'
        : (onlineScores.find((p) => p.id === m.id)?.name || 'Jogador');
      feedChat(name, m.text);
      showChatBubble(m.id, m.text);
    });
    onlineClient.on('close', () => {
      if (mode !== 'online') return;
      if (started) {
        tryReconnectOnline();
      } else if (lobbyEl && lobbyEl.style.display !== 'none') {
        // Caiu no lobby (host/servidor saiu antes de começar): volta ao menu
        hideLobby();
        hideResults();
        mainMenu.setOnlineStatus('A conexão com a sala caiu (o host saiu?). Crie ou entre numa sala de novo.');
        mainMenu.show();
      }
    });

    await onlineClient.connect();
    const joined = (action === 'create' || action === 'create-wan')
      ? await onlineClient.createRoom(name, roomSettings, roomMode)
      : await onlineClient.joinRoom(code, name);

    onlineId = joined.id;
    lobbyCode = joined.code;
    lobbySettings = joined.settings || null;
    onlineTeam = joined.team || null;
    onlineRoomMode = joined.mode || roomMode || 'ffa';
    onlineScores = joined.scoreboard || [];
    for (const p of joined.players || []) {
      if (p.id !== onlineId) remotePlayers.add(p);
    }
    state.hp = 100;
    onlineAlive = true;
    onlineTeleport(joined.spawn);

    // Lobby: quem entrou numa sala já começada entra direto no jogo;
    // os demais esperam o host apertar COMEÇAR PARTIDA.
    if (joined.started) {
      lobbyCode = joined.code;
      beginOnlineMatch();
    } else {
      showLobby(joined.code, joined.isHost, isWan);
    }
  } catch (err) {
    hideLobby();
    hideResults();
    onlineClient?.close();
    onlineClient = null;
    mainMenu.setOnlineStatus(`Não conectou: ${err.message}`);
  }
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
  if (mode === 'squad' || mode === 'cs' || mode === 'online' || mode === 'domination' || mode === 'teamdm' || mode === 'guerra') return;
  if (mode === 'br') {
    started = false;
    const place = enemies.list.filter((e) => e.alive).length + 1;
    recordGame(state.kills);
    awardXP(15);
    saveProgress();
    try {
      const best = Number(localStorage.getItem('blockfire-br-best') || 99);
      if (place < best) localStorage.setItem('blockfire-br-best', String(place));
    } catch { /* sem armazenamento */ }
    message.textContent = `💀 Você ficou em ${place}º de 20 no Battle Royale! Toque para jogar de novo`;
    message.style.pointerEvents = 'auto';
    message.style.cursor = 'pointer';
    message.onclick = () => location.reload();
    return;
  }
  started = false;
  recordGame(state.kills);
  awardXP(15); // participação na sobrevivência
  recordMission('survivalGames', 1);
  saveProgress();
  message.textContent = 'Você morreu. Toque para jogar de novo';
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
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
  // O painel da NEXORA trata N e Escape; enquanto aberto, não move o jogador.
  if (e.code === 'KeyN' || nexora.isOpen()) return;
  if (incapacitated()) return;
  if (e.code === 'Space' && !paused) player.jump();
  // Corrida é o Shift segurado (controls.js). Agachar correndo vira deslize;
  // fora do CS, C é agachar/deslizar enquanto segurado.
  if (e.code === 'KeyC' && !paused && mode === 'cs') {
    player.setCrouch(!player.crouching);
  } else if (e.code === 'KeyC' && !paused && mode !== 'cs') {
    player.setCrouch(true);
  }
});

window.addEventListener('keyup', e => {
  if (e.code === 'KeyC' && mode !== 'cs') player.setCrouch(false);
});

// PC: segurar o botão esquerdo atira. Nas armas automáticas o disparo
// continua sozinho enquanto o botão estiver pressionado (weapons.update).
window.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !started || paused || controls.isTouch) return;
  if (e.target?.closest?.('button, #weapon, [data-nexora-ui]')) return;

  weapon.beginTrigger(e.pointerId);
  shoot();
});

window.addEventListener('blur', () => weapon.clearTriggers());

function shoot() {
  if (incapacitated()) return;
  if (mode === 'online' && !onlineAlive) return;
  weapon.fire();
}

let msgTimer = null;
function showMsg(text, duration = 2200) {
  message.textContent = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => {
    if (started) message.textContent = '';
  }, duration);
}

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
  if (mode === 'online') {
    if (onlineDom?.scores) {
      // Dominação: o placar grande mostra os pontos dos times
      scoreDisplay.textContent = onlineDom.scores.A;
      redScore.textContent = onlineDom.scores.B;
    } else {
      const me = onlineScores.find(p => p.id === onlineId);
      scoreDisplay.textContent = me ? me.kills : state.kills;
      redScore.textContent = me ? me.deaths : 0;
    }
  } else if (mode === 'cs') {
    const sc = csMode.getScore();
    scoreDisplay.textContent = sc.T;
    redScore.textContent = sc.CT;
    moneyEl.textContent = `$${csMode.getMoney()}`;
  } else if (mode === 'guerra') {
    const sc = guerra.getScore();
    scoreDisplay.textContent = sc.us;
    redScore.textContent = sc.them;
  } else if (mode === 'domination' || mode === 'teamdm') {
    const sc = teamModes.getScore();
    scoreDisplay.textContent = sc.us;
    redScore.textContent = sc.them;
  } else if (mode === 'squad') {
    const sc = squad.getScore();
    scoreDisplay.textContent = sc.ours;
    redScore.textContent = sc.theirs;
  } else {
    scoreDisplay.textContent = mode === 'treino' ? weapon.hits : state.kills;
    redScore.textContent = mode === 'treino' ? '—'
      : mode === 'zombies' ? zombies.list.filter(z => z.alive).length
      : enemies.list.filter(e => e.alive).length;
  }

  const elapsed = started && matchStart ? Math.floor((performance.now() - matchStart) / 1000) : 0;
  // No online o relógio conta para baixo até o fim da partida (5:00)
  const onlineTotal = Math.round((lobbySettings?.matchMs || 300000) / 1000);
  const secs = mode === 'online' ? Math.max(0, onlineTotal - elapsed) : elapsed;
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

  const rawDt = Math.min((now - last) / 1000, 0.04);
  const dt = rawDt * devTimeScale;
  last = now;

  // FPS + qualidade automática (sobe/descendo a resolução conforme o aparelho)
  fpsFrames++;
  fpsAcc += rawDt;
  if (fpsAcc >= 0.5) {
    fpsValue = Math.round(fpsFrames / Math.max(fpsAcc, 1e-4));
    fpsFrames = 0;
    fpsAcc = 0;
    const showFps = settings.fps === 'sim' || settings.quality === 'auto' || settings.quality === 'batata';
    if (fpsEl) {
      fpsEl.style.display = started && showFps ? 'block' : 'none';
      if (showFps) fpsEl.textContent = `${fpsValue} FPS`;
    }
    if (settings.quality === 'auto' && started) {
      if (fpsValue < 45 && autoTier < AUTO_CAPS.length - 1) {
        autoTier++;
        applySettings(settings);
      } else if (fpsValue > 58 && autoTier > 0) {
        autoTier--;
        applySettings(settings);
      }
    }
  }

  // Tira o balanço do quadro anterior antes de atualizar a posição real
  camera.position.sub(camOffset);
  camOffset.set(0, 0, 0);

  // Caído no Squad: a câmera desce e o jogador só olha em volta até ser reanimado
  const down = incapacitated();
  if (down) camera.position.y = 0.6;
  // Online: morto não anda nem atira, só espera o servidor renascer
  const onlineDown = mode === 'online' && !onlineAlive;

  if (natalOn && settings.quality !== 'batata' && settings.quality !== 'leve') snowfall.update(dt, camera);

  if (minimapEl) minimapEl.style.display = started ? 'block' : 'none';

  if (started && !paused) {
    controls.update(dt);
    if (!down && !onlineDown) {
      player.update(dt, world.colliders);
      weapon.crouching = player.crouching > 0.5;
      weapon.update(dt);
    }
    if (mode === 'zombies') {
      zombies.update(dt, camera.position);
    }
    if (mode === 'br') {
      const brEvent = battleRoyale.update(dt, camera.position);
      const zone = battleRoyale.getZoneInfo();
      if (brEvent === 'phase' && zone.phase !== lastBrPhase) {
        lastBrPhase = zone.phase;
        showMsg(`ZONA FECHOU! Raio ${Math.round(zone.radius * 2)}m · dano ${zone.dps}/s`);
      }
      if (brEvent === 'won') {
        started = false;
        controls.deactivate();
        recordGame(state.kills);
        awardXP(75);
        recordMission('roundWins', 1);
        saveProgress();
        try { localStorage.setItem('blockfire-br-best', '1'); } catch { /* ignora */ }
        message.textContent = '🏆 VOCÊ VENCEU O BATTLE ROYALE! Toque para jogar de novo';
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
        return;
      }
    }
    if (mode === 'domination' || mode === 'teamdm') {
      weapon.locked = state.hp <= 0;
      const tmEvent = teamModes.update(dt, camera.position, enemies, player);
      if (tmEvent === 'respawn') showMsg('Você renasceu! De volta à luta 💪', 2000);
      if (tmEvent === 'won' || tmEvent === 'lost') {
        started = false;
        controls.deactivate();
        recordGame(state.kills);
        awardXP(tmEvent === 'won' ? 75 : 25);
        if (tmEvent === 'won') recordMission('roundWins', 1);
        saveProgress();
        const sc = teamModes.getScore();
        message.textContent = tmEvent === 'won'
          ? `🏆 VITÓRIA! ${sc.us} x ${sc.them} · Toque para jogar de novo`
          : `DERROTA ${sc.us} x ${sc.them} · Toque para jogar de novo`;
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
        return;
      }
    }
    if (mode === 'guerra') {
      const gwEvent = guerra.update(dt, player, camera, controls);
      if (gwEvent === 'respawn') showMsg('Você renasceu no QG! De volta à guerra 💪', 2000);
      if (gwEvent === 'won' || gwEvent === 'lost') {
        started = false;
        controls.deactivate();
        recordGame(state.kills);
        awardXP(gwEvent === 'won' ? 75 : 25);
        if (gwEvent === 'won') recordMission('roundWins', 1);
        saveProgress();
        const sc = guerra.getScore();
        message.textContent = gwEvent === 'won'
          ? `🏆 VITÓRIA NA GUERRA! ${sc.us} x ${sc.them} · Toque para jogar de novo`
          : `DERROTA NA GUERRA ${sc.us} x ${sc.them} · Toque para jogar de novo`;
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
        return;
      }
    }
    if (mode === 'cs') {
      // Bots só se movem/atirar com a rodada ao vivo (congelados na compra)
      if (csMode.getPhase().phase === 'live' && !devFreezeEnemies) enemies.update(dt, camera.position);
    } else if ((mode === 'sobrevivencia' || mode === 'squad' || mode === 'br' || mode === 'domination' || mode === 'teamdm' || mode === 'guerra') && !devFreezeEnemies) {
      enemies.update(dt, camera.position);
    }
    if (mode === 'cs') {
      const ev = csMode.update(dt, player, enemies, weapon);
      if (ev === 'live') showMsg('RODADA INICIADA');
      if (ev === 'planted') showMsg('BOMBA PLANTADA');
      if (ev === 'win_T') { showMsg('TERRORISTAS VENCERAM A RODADA'); awardXP(25); recordMission('roundWins', 1); }
      if (ev === 'win_CT') showMsg('CT VENCEU A RODADA');
      if (ev === 'match_T' || ev === 'match_CT') {
        if (ev === 'match_T') { awardXP(75); recordMission('roundWins', 1); }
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
      const zone = squad.getZone?.();
      if (zone && zone.phase !== lastZonePhase) {
        lastZonePhase = zone.phase;
        showMsg(zone.nextIn > 0
          ? `ZONA FECHOU! Raio ${Math.round(zone.radius * 2)}m · dano ${zone.dps}/s`
          : `ZONA FINAL — dano ${zone.dps}/s!`);
      }
      const sc = squad.getScore();
      if (st === 'won_round') { showMsg(`VOCÊ VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`); awardXP(25); recordMission('roundWins', 1); }
      if (st === 'lost_round') showMsg(`TIME ADVERSÁRIO VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`);
      if (st === 'respawn') showMsg('VOCÊ RENASCEU');
      if (st === 'match_won' || st === 'match_lost') {
        if (st === 'match_won') { awardXP(75); recordMission('roundWins', 1); }
        started = false;
        saveProgress();
        const title = st === 'match_won' ? 'VITÓRIA DA PARTIDA' : 'DERROTA NA PARTIDA';
        message.textContent = `${title} · ${sc.ours} x ${sc.theirs} · Toque para voltar`;
        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';
        message.onclick = () => location.reload();
      }
    }
    // Feedback mobile: vibra quando toma dano
    if (state.hp < lastInfHp) buzz(35);
    lastInfHp = state.hp;
    // Cheats DEV (build de desenvolvedor): vida/munição infinitas
    if (devGodMode) state.hp = 100;
    if (devAmmo && Array.isArray(weapon.reserveAmmo)) {
      weapon.reserveAmmo.fill(9999);
      if (weapon.ammo <= 0 && weapon.preset) weapon.ammo = weapon.preset.mag;
    }
    // Progressão: abate novo em modo com inimigos rende XP
    if (mode !== 'online' && mode !== 'treino' && state.kills > lastKillCount) {
      const gained = state.kills - lastKillCount;
      awardXP(gained * 10);
      recordMission('kills', gained);
      if (mode === 'zombies') handleAchievements(recordAchievementMetric('zombieKills', gained));
      lastKillCount = state.kills;
    }
    updateChatBubbles();
    // Minimapa: redesenha umas 10 vezes por segundo
    minimapT += dt;
    if (minimapT >= (settings.quality === 'leve' ? 0.5 : settings.quality === 'batata' ? 0.3 : 0.1)) {
      minimapT = 0;
      drawMinimap();
    }
    if (mode === 'online') {
      remotePlayers.update(dt);
      if (onlineClient && onlineAlive) {
        onlineStateT += dt;
        if (onlineStateT >= 0.05) {
          onlineStateT = 0;
          const sp = Math.hypot(player.velocity.x, player.velocity.z);
          onlineClient.sendState({
            x: camera.position.x,
            y: player.feetY,
            z: camera.position.z,
            yaw: controls.yaw,
            pitch: controls.pitch,
            crouch: player.crouching,
            aim: player.aiming,
            sliding: player.isSliding,
            walking: sp > 0.8,
            weapon: weapon.index,
            skin: equippedSkin().id,
            accessories: equippedAccessories()
          });
        }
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
  // Acessibilidade: quem sente enjoo pode desligar o tremor da câmera
  if (settings.semShake === 'sim') shake = 0;
  if (shake > 0) {
    camOffset.x += (Math.random() - 0.5) * shake;
    camOffset.y += (Math.random() - 0.5) * shake;
    shake *= Math.exp(-dt * 6);
    if (shake < 0.002) shake = 0;
  }
  camera.position.add(camOffset);

  // O céu acompanha o jogador: nas arenas (CS/Squad/Guerra/Dominação) ele
  // fica a centenas de metros da cidade e antes sumia, deixando o fundo liso.
  world.sky.position.set(camera.position.x, 0, camera.position.z);

  updateHud();
  updateDownedHud();
  renderer.render(scene, camera);
}

requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Salvamento automático do progresso (a cada 20 segundos e ao sair do app)
setInterval(() => saveProgress(), 20000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveProgress();
});

