
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame } from './menu.js';
import { createSquad } from './squad.js';
import { loadProgress, saveProgress } from './save.js';
import { showLogin } from './login.js';
import { applyHudLayout, createHudEditor } from './hud-editor.js';


// Física opcional: carrega em segundo plano.
let CANNON = null;

const cannonLoading = import(
  'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
).then(module => {
  CANNON = module;
  return module;
}).catch(err => {
  console.warn('Física opcional indisponível:', err);
  return null;
});

// Não deixa a restauração do progresso travar a abertura.
await Promise.race([
  loadProgress().catch(err => {
    console.warn('Erro ao carregar progresso:', err);
    return false;
  }),
  new Promise(resolve => setTimeout(() => resolve(false), 1500))
]);


const game = document.querySelector('#game');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d5);
scene.fog = new THREE.Fog(0x9bc4d5, 45, 140);

const camera = new THREE.PerspectiveCamera(
  75,
  innerWidth / innerHeight,
  0.1,
  200
);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;

game.appendChild(renderer.domElement);

scene.add(
  new THREE.HemisphereLight(0xffffff, 0x657080, 2.0)
);

const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20, 35, 15);
scene.add(sun);

const state = {
  hp: 100,
  kills: 0
};

// Qualidade gráfica.
const QUALITY = {
  baixo: { cap: 1 },
  medio: { cap: 1.25 },
  alto: { cap: 1.5 }
};

const settings = loadSettings();

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);

const controls = new Controls(
  renderer.domElement,
  camera,
  player
);

const enemies = new Enemies(
  THREE,
  scene,
  state,
  world.colliders
);

const weapon = new Weapon(
  THREE,
  camera,
  scene,
  world.targets,
  world.windows,
  enemies
);

const squad = createSquad(
  THREE,
  scene,
  world,
  state,
  camera
);

function applySettings(s) {
  const q = QUALITY[s.quality] || QUALITY.alto;
  const view = s.view || 200;

  controls.sensitivity = s.sens;

  setVolume(s.volume / 100);

  camera.far = view;
  camera.updateProjectionMatrix();

  scene.fog.near = view * 0.2;
  scene.fog.far = view * 0.7;

  world.sky.scale.setScalar((view * 0.95) / 190);

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, q.cap) * (s.scale / 100)
  );

  renderer.setSize(innerWidth, innerHeight);
}

// Mundo físico.
const physics = CANNON
  ? new CANNON.World({
      gravity: new CANNON.Vec3(0, -18, 0)
    })
  : null;

if (physics) {
  physics.allowSleep = true;

  const ground = new CANNON.Body({
    mass: 0,
    shape: new CANNON.Plane()
  });

  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  physics.addBody(ground);
}

const debris = [];
const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
const debrisMats = new Map();

const debrisMat = (color) => {
  if (!debrisMats.has(color)) {
    debrisMats.set(
      color,
      new THREE.MeshLambertMaterial({ color })
    );
  }

  return debrisMats.get(color);
};

function removeDebris(i) {
  const d = debris[i];

  if (!d) return;

  scene.remove(d.mesh);

  if (physics) {
    physics.removeBody(d.body);
  }

  debris.splice(i, 1);
}

function spawnDebris(pieces, ex, ez) {
  if (!physics) return;

  for (const p of pieces) {
    const mesh = new THREE.Mesh(
      debrisGeo,
      debrisMat(p.color)
    );

    mesh.scale.set(p.sx, p.sy, p.sz);
    mesh.position.set(p.x, p.y, p.z);

    scene.add(mesh);

    const body = new CANNON.Body({
      mass: Math.max(1, p.sx * p.sy * p.sz),
      shape: new CANNON.Box(
        new CANNON.Vec3(
          p.sx / 2,
          p.sy / 2,
          p.sz / 2
        )
      )
    });

    body.position.set(p.x, p.y, p.z);

    const dx = p.x - ex;
    const dz = p.z - ez;
    const d = Math.hypot(dx, dz) || 1;

    const push = 6 + Math.random() * 3;

    body.velocity.set(
      (dx / d) * push,
      2 + Math.random() * 4,
      (dz / d) * push
    );

    body.angularVelocity.set(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );

    physics.addBody(body);

    debris.push({
      mesh,
      body,
      life: 8
    });
  }

  while (debris.length > 60) {
    removeDebris(0);
  }
}

function updatePhysics(dt) {
  if (!physics) return;

  physics.step(1 / 60, dt, 3);

  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];

    d.mesh.position.copy(d.body.position);
    d.mesh.quaternion.copy(d.body.quaternion);

    d.life -= dt;

    if (
      d.life <= 0 ||
      d.body.position.y < -10
    ) {
      removeDebris(i);
    }
  }
}

// Granada.
weapon.onExplode = (x, z, radius, damage) => {
  shake = Math.max(shake, 0.3);

  const pieces = world.explode(
    x,
    z,
    radius,
    damage
  );

  spawnDebris(pieces, x, z);
  enemies.damageArea(x, z, radius, damage);
};

applySettings(settings);

let started = false;
let paused = false;
let last = performance.now();

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const healthEl = document.querySelector('#health');
const scoreDisplay = document.querySelector('#score');

if (startButton) {
  startButton.style.display = 'none';
}

// HUD.
applyHudLayout();

const hudEditor = createHudEditor({
  onOpen: () => {
    paused = true;
    weapon.clearTriggers();
  },

  onClose: () => {
    paused = false;
  }
});

// Menu principal.
let mainMenu = null;

const settingsMenu = createSettings({
  settings,

  onChange: applySettings,

  onHudEdit: () => hudEditor.open(),

  onOpen: () => {
    paused = true;
    weapon.clearTriggers();
    document.exitPointerLock?.();
  },

  onClose: () => {
    paused = false;

    if (started && !controls.isTouch) {
      renderer.domElement.requestPointerLock?.();
    }
  },

  onExit: () => {
    returnToMenu();
  }
});

// Menu principal.
mainMenu = createMenu({
  onPlay: (mode, diff) => startGame(mode, diff),
  onSettings: () => settingsMenu.show()
});

let mode = 'sobrevivencia';
let matchStart = 0;

// Estado do treino.
const respawnLeft = new Map();

// Inicialização da tela.
mainMenu.hide();

showLogin(() => {
  mainMenu.show();
});

// Retorna ao menu sem recarregar a página.
function returnToMenu() {
  started = false;
  paused = false;

  weapon.clearTriggers();
  document.exitPointerLock?.();

  // Encerra o Squad e remove seus objetos temporários.
  squad.exit();

  // Limpa inimigos, paredes de gelo e hitboxes.
  enemies.reset();

  enemies.allies.length = 0;
  enemies.playerUnit = null;
  enemies.arena = null;
  enemies.noRevive = false;
  enemies.tuning = {
    hp: 1,
    aim: 1,
    cd: 1
  };

  // Limpa estados temporários do jogador.
  player.camera.position.set(0, 1.7, 8);
  player.feetY = 0;
  player.velocity.set(0, 0, 0);
  player.onGround = true;
  player.inputX = 0;
  player.inputZ = 0;

  state.hp = 100;

  respawnLeft.clear();

  message.textContent = '';
  message.style.pointerEvents = 'none';
  message.onclick = null;

  if (mainMenu) {
    mainMenu.show();
  }
}

// Inicia uma partida.
function startGame(chosen, diff) {
  // Limpa qualquer partida anterior.
  if (mode === 'squad') {
    squad.exit();
  }

  // Remove inimigos e paredes temporárias.
  enemies.reset();

  enemies.allies.length = 0;
  enemies.playerUnit = null;
  enemies.arena = null;

  // Define o modo escolhido.
  mode = chosen || 'sobrevivencia';

  matchStart = performance.now();

  weapon.clearTriggers();

  // Configuração padrão dos inimigos.
  enemies.tuning = {
    hp: 1,
    aim: 1,
    cd: 1
  };

  enemies.noRevive = mode === 'squad';

  // Limpa o jogador.
  player.camera.position.set(0, 1.7, 8);

  player.feetY = 0;
  player.velocity.set(0, 0, 0);
  player.onGround = true;

  player.inputX = 0;
  player.inputZ = 0;

  // Reinicia os dados da partida.
  state.hp = 100;
  state.kills = 0;

  respawnLeft.clear();

  // Modo Squad.
  if (mode === 'squad') {
    squad.enter(enemies, player, diff);
  }

  // Modo sobrevivência.
  else if (mode === 'sobrevivencia') {
    enemies.spawnAll(world.spawns);
  }

  // Modo treino.
  else if (mode === 'treino') {
    weapon.hits = 0;

    for (const target of world.targets) {
      target.visible = true;
    }
  }

  started = true;
  paused = false;

  message.textContent = '';
  message.style.pointerEvents = 'none';
  message.onclick = null;

  mainMenu.hide();

  controls.activate();
}

// Reaparecimento dos alvos do treino.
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

// Estado de incapacitação.
const incapacitated = () =>
  mode === 'squad' &&
  squad.isPlayerIncapacitated();

// Morte do jogador.
enemies.onPlayerDeath = () => {
  if (mode === 'squad') return;

  started = false;

  weapon.clearTriggers();

  recordGame(state.kills);
  saveProgress();

  message.textContent =
    'Você morreu. Toque para voltar ao menu';

  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';

  message.onclick = returnToMenu;
};

// Recarga.
document.querySelector('#reload')?.addEventListener(
  'pointerdown',
  e => {
    e.preventDefault();
    e.stopPropagation();

    if (!started || paused || incapacitated()) return;

    weapon.startReload();
  }
);

// Dash.
document.querySelector('#dash')?.addEventListener(
  'pointerdown',
  e => {
    e.preventDefault();
    e.stopPropagation();

    if (
      started &&
      !paused &&
      !incapacitated()
    ) {
      player.dash();
    }
  }
);

// Pulo.
document.querySelector('#jump')?.addEventListener(
  'pointerdown',
  e => {
    e.preventDefault();
    e.stopPropagation();

    if (
      started &&
      !paused &&
      !incapacitated()
    ) {
      player.jump();
    }
  }
);

// Disparo pelo botão de toque.
document.querySelector('#fire')?.addEventListener(
  'pointerdown',
  e => {
    e.preventDefault();

    if (
      !started ||
      paused ||
      incapacitated()
    ) {
      return;
    }

    shoot();
  }
);

// Teclas do PC.
window.addEventListener('keydown', e => {
  if (!started || paused || incapacitated()) return;

  if (e.code === 'Space') {
    e.preventDefault();
    player.jump();
  }

  if (e.code === 'ShiftLeft') {
    player.dash();
  }
});

// Disparo pelo mouse no PC.
renderer.domElement.addEventListener(
  'pointerdown',
  e => {
    if (
      e.pointerType !== 'mouse' ||
      e.button !== 0
    ) {
      return;
    }

    if (
      !started ||
      paused ||
      incapacitated()
    ) {
      return;
    }

    weapon.beginTrigger(e.pointerId);

    shoot();
  }
);

// Função central de disparo.
function shoot() {
  if (
    !started ||
    paused ||
    incapacitated()
  ) {
    return;
  }

  weapon.fire();
}

// Mensagens.
let msgTimer = null;

function showMsg(text) {
  message.textContent = text;

  clearTimeout(msgTimer);

  msgTimer = setTimeout(() => {
    if (started) {
      message.textContent = '';
    }
  }, 2200);
}

// HUD de jogador caído.
const downHud = document.createElement('div');

downHud.style.cssText =
  'position:fixed;left:50%;top:34%;transform:translateX(-50%);z-index:5;display:none;' +
  'text-align:center;color:#fff;font:900 18px system-ui,Arial,sans-serif;letter-spacing:2px;' +
  'text-shadow:0 2px 6px #000;pointer-events:none;';

downHud.innerHTML =
  '<div>VOCÊ ESTÁ CAÍDO</div>' +
  '<div id="down-time" style="font-size:46px;line-height:1.1">30</div>' +
  '<div style="width:200px;height:8px;background:#ffffff33;border-radius:4px;margin:8px auto 0;overflow:hidden">' +
  '<div id="down-bar" style="height:100%;width:0;background:#7fe3ff"></div></div>' +
  '<div id="down-sub" style="font-size:12px;opacity:.85;margin-top:6px;letter-spacing:1px"></div>';

document.body.appendChild(downHud);

const downVignette = document.createElement('div');

downVignette.style.cssText =
  'position:fixed;inset:0;z-index:3;pointer-events:none;opacity:0;transition:opacity .3s;' +
  'background:radial-gradient(circle at center,rgba(120,0,0,0) 40%,rgba(120,0,0,.55) 100%);';

document.body.appendChild(downVignette);

const downTimeEl = downHud.querySelector('#down-time');
const downBarEl = downHud.querySelector('#down-bar');
const downSubEl = downHud.querySelector('#down-sub');

function updateDownHud() {
  const info =
    started && mode === 'squad'
      ? squad.getPlayerDown()
      : null;

  if (info && info.downed) {
    downHud.style.display = 'block';
    downVignette.style.opacity = '1';

    downTimeEl.textContent = Math.max(
      0,
      Math.ceil(info.downT)
    );

    downBarEl.style.width =
      `${Math.round(info.progress * 100)}%`;

    downSubEl.textContent =
      info.progress > 0
        ? 'SENDO REVIVIDO...'
        : 'AGUARDE UM ALIADO TE REVIVER';
  } else {
    downHud.style.display = 'none';
    downVignette.style.opacity = '0';
  }
}

// HUD principal.
const hpFill = document.querySelector('#hp-fill');
const redScore = document.querySelector('#score-red');
const timerEl = document.querySelector('#timer');

function updateHud() {
  const hp = Math.max(0, state.hp);

  healthEl.textContent = hp;

  if (hpFill) {
    hpFill.style.width = `${hp}%`;

    hpFill.style.background =
      hp > 40
        ? '#7bd88f'
        : '#e35d5d';
  }

  if (mode === 'squad') {
    const sc = squad.getScore();

    scoreDisplay.textContent = sc.ours;

    if (redScore) {
      redScore.textContent = sc.theirs;
    }
  } else {
    scoreDisplay.textContent =
      mode === 'treino'
        ? weapon.hits
        : state.kills;

    if (redScore) {
      redScore.textContent =
        mode === 'treino'
          ? '—'
          : enemies.list.filter(e => e.alive).length;
    }
  }

  const secs =
    started && matchStart
      ? Math.floor(
          (performance.now() - matchStart) / 1000
        )
      : 0;

  const mm = String(
    Math.floor(secs / 60)
  ).padStart(2, '0');

  const ss = String(
    secs % 60
  ).padStart(2, '0');

  if (timerEl) {
    timerEl.textContent = `${mm}:${ss}`;
  }

  updateDownHud();
}

// Câmera.
let lastHp = 100;
let shake = 0;
let bobPhase = 0;
let crouch = 0;

const camOffset = new THREE.Vector3();
const lastBase = camera.position.clone();

// Contador de FPS.
const fpsCounter = document.createElement('div');

fpsCounter.id = 'fps-counter';

fpsCounter.style.cssText = `
  position: fixed;
  top: 10px;
  left: 10px;
  z-index: 9999;
  padding: 5px 9px;
  min-width: 75px;
  background: rgba(0, 0, 0, 0.65);
  color: #7bd88f;
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 6px;
  font: 700 13px monospace;
  letter-spacing: 1px;
  pointer-events: none;
  user-select: none;
`;

fpsCounter.textContent = 'FPS: --';

document.body.appendChild(fpsCounter);

let fpsFrames = 0;
let fpsLastUpdate = performance.now();

function updateFPS(now) {
  fpsFrames++;

  const elapsed = now - fpsLastUpdate;

  if (elapsed >= 500) {
    const fps = Math.round(
      (fpsFrames * 1000) / elapsed
    );

    fpsCounter.textContent = `FPS: ${fps}`;

    fpsCounter.style.color =
      fps >= 50
        ? '#7bd88f'
        : fps >= 30
          ? '#ffd166'
          : '#ff6262';

    fpsFrames = 0;
    fpsLastUpdate = now;
  }
}

// Loop principal.
function loop(now) {
  requestAnimationFrame(loop);

  updateFPS(now);

  const dt = Math.min(
    (now - last) / 1000,
    0.04
  );

  last = now;

  // Remove o balanço do quadro anterior.
  camera.position.sub(camOffset);
  camOffset.set(0, 0, 0);

  if (started && !paused) {
    controls.update(dt);

    const down = incapacitated();

    if (down) {
      player.inputX = 0;
      player.inputZ = 0;

      weapon.clearTriggers();
    }

    player.update(dt, world.colliders);

    weapon.update(dt);

    if (down) {
      weapon.cooldown = Math.max(
        weapon.cooldown,
        0.5
      );

      weapon.iceCd = Math.max(
        weapon.iceCd,
        1
      );
    }

    if (
      mode === 'sobrevivencia' ||
      mode === 'squad'
    ) {
      enemies.update(dt, camera.position);
    }

    if (mode === 'squad') {
      const st = squad.update(
        dt,
        camera.position,
        enemies,
        weapon,
        player
      );

      const sc = squad.getScore();

      if (st === 'won_round') {
        showMsg(
          `VOCÊ VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`
        );
      }

      if (st === 'lost_round') {
        showMsg(
          `TIME ADVERSÁRIO VENCEU A RODADA · ${sc.ours} x ${sc.theirs}`
        );
      }

      if (st === 'respawn') {
        showMsg('VOCÊ RENASCEU');
      }

      if (st === 'down') {
        showMsg(
          'VOCÊ CAIU! UM ALIADO PODE TE REVIVER'
        );
      }

      if (st === 'revived') {
        showMsg('VOCÊ FOI REVIVIDO');
      }

      if (
        st === 'match_won' ||
        st === 'match_lost'
      ) {
        started = false;

        weapon.clearTriggers();

        saveProgress();

        const title =
          st === 'match_won'
            ? 'VITÓRIA DA PARTIDA'
            : 'DERROTA NA PARTIDA';

        message.textContent =
          `${title} · ${sc.ours} x ${sc.theirs} · Toque para voltar`;

        message.style.pointerEvents = 'auto';
        message.style.cursor = 'pointer';

        message.onclick = returnToMenu;
      }
    }

    updateTargets(dt);
    updatePhysics(dt);
  }

  // Câmera desce quando o jogador está caído.
  const downNow =
    started &&
    mode === 'squad' &&
    squad.getPlayerDown().downed
      ? 1
      : 0;

  crouch +=
    (downNow - crouch) *
    Math.min(1, dt * 6);

  // Balanço da cabeça.
  const speed =
    dt > 0
      ? camera.position.distanceTo(lastBase) / dt
      : 0;

  lastBase.copy(camera.position);

  const moving =
    started &&
    !paused &&
    speed > 1.5
      ? 1
      : 0;

  bobPhase += dt * 10 * moving;

  camOffset.y =
    Math.sin(bobPhase) * 0.04 * moving;

  camOffset.y -= 1.1 * crouch;

  if (state.hp < lastHp) {
    shake = Math.max(shake, 0.15);
  }

  lastHp = state.hp;

  if (shake > 0) {
    camOffset.x +=
      (Math.random() - 0.5) * shake;

    camOffset.y +=
      (Math.random() - 0.5) * shake;

    shake *= Math.exp(-dt * 6);

    if (shake < 0.002) {
      shake = 0;
    }
  }

  camera.position.add(camOffset);

  updateHud();

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);

// Redimensionamento.
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});

// Salvamento automático.
setInterval(() => {
  saveProgress();
}, 20000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    weapon.clearTriggers();
    saveProgress();
  }
});
