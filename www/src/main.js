import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame } from './menu.js';
import { createSquad, DIFFICULTY } from './squad.js';
import { createCS } from './cs.js';
import { loadProgress, saveProgress } from './save.js';
import { showLogin } from './login.js';
import { applyHudLayout, createHudEditor } from './hud-editor.js';
import { createNexoraAssistant } from './nexora/assistant.js';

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
scene.fog = new THREE.Fog(0x9bc4d5, 45, 140);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 200);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
game.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2.0));

const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20, 35, 15);
scene.add(sun);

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
  scene.fog.near = view * 0.2;
  scene.fog.far = view * 0.7;

  // O céu acompanha a distância de visão para não ficar cortado
  world.sky.scale.setScalar((view * 0.95) / 190);

  renderer.setPixelRatio(Math.min(devicePixelRatio, q.cap) * (s.scale / 100));
}

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const enemies = new Enemies(THREE, scene, state, world.colliders);
const weapon = new Weapon(THREE, camera, scene, world.targets, world.windows, enemies);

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
};

applySettings(settings);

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
      cs: 'CS com bomba'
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

// Menu principal: JOGAR começa a partida
const mainMenu = createMenu({
  onPlay: (mode, diff) => startGame(mode, diff),
  onSettings: () => settingsMenu.show()
});

// Modo atual: 'sobrevivencia' (inimigos) ou 'treino' (só alvos)
let mode = 'sobrevivencia';
let enemiesSpawned = false;
let matchStart = 0;

// Login: o menu só aparece depois de entrar com o perfil
mainMenu.hide();
showLogin(() => mainMenu.show());

function startGame(chosen, diff) {
  mode = chosen || 'sobrevivencia';
  matchStart = performance.now();
  enemies.noRevive = mode === 'squad';
  if (mode !== 'squad') {
    // No CS a dificuldade escolhida no menu também vale para os CT
    enemies.tuning = mode === 'cs'
      ? (DIFFICULTY.enemy[diff?.enemy] || DIFFICULTY.enemy.normal)
      : { hp: 1, aim: 1, cd: 1 };
  }
  if (mode === 'squad') squad.enter(enemies, player, diff);
  if (mode === 'cs') {
    player.setCrouch(false);
    csMode.enter(enemies, player, weapon);
    moneyEl.style.display = 'block';
    if (dashBtn) dashBtn.textContent = 'AGACHAR';
  } else {
    csMode.exit();
    moneyEl.style.display = 'none';
    player.setCrouch(false);
    player.allowDash = true;
    player.allowParkour = true;
    if (dashBtn) dashBtn.textContent = 'DASH';
  }
  if (mode === 'sobrevivencia' && !enemiesSpawned) {
    enemies.spawnAll(world.spawns);
    enemiesSpawned = true;
  }
  started = true;
  paused = false;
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
  if (e.code === 'ShiftLeft' && !paused && mode !== 'cs') player.dash();
  if (e.code === 'KeyC' && !paused && mode === 'cs') {
    player.setCrouch(!player.crouching);
  }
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
      weapon.crouching = player.crouching > 0.5;
      weapon.update(dt);
    }
    if (mode === 'cs') {
      // Bots só se movem/atirar com a rodada ao vivo (congelados na compra)
      if (csMode.getPhase().phase === 'live') enemies.update(dt, camera.position);
    } else if (mode === 'sobrevivencia' || mode === 'squad') {
      enemies.update(dt, camera.position);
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

