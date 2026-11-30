
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { Zombies } from './zombies.js';
import { Inventory } from './inventory.js';
import { Loot } from './loot.js';
import { InventoryUI } from './inventory-ui.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame } from './menu.js';
import { applyHudLayout, createHudEditor } from './hud-editor.js';

// ============================================================
// FÍSICA OPCIONAL
// ============================================================

let CANNON = null;

try {
  CANNON = await import(
    'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
  );
} catch (error) {
  console.warn('Física adicional indisponível:', error);
}

// ============================================================
// ELEMENTOS PRINCIPAIS
// ============================================================

const game = document.querySelector('#game');

if (!game) {
  throw new Error('Elemento #game não encontrado.');
}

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
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

game.appendChild(renderer.domElement);

scene.add(
  new THREE.HemisphereLight(0xffffff, 0x657080, 2)
);

const sun = new THREE.DirectionalLight(0xffffff, 1.5);

sun.position.set(-20, 60, 15);
sun.castShadow = true;

sun.shadow.mapSize.set(1024, 1024);

sun.shadow.camera.left = -205;
sun.shadow.camera.right = 205;
sun.shadow.camera.top = 205;
sun.shadow.camera.bottom = -205;

sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 250;

sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 2;

scene.add(sun);

// ============================================================
// ESTADO DO JOGO
// ============================================================

const state = {
  hp: 100,
  kills: 0
};

const QUALITY = {
  baixo: { cap: 1 },
  medio: { cap: 1.25 },
  alto: { cap: 1.5 }
};

const settings = loadSettings();

let mode = 'sobrevivencia';
let started = false;
let paused = false;
let last = performance.now();
let matchStart = 0;

let enemiesSpawned = false;
let gameRecorded = false;

// ============================================================
// MUNDO E JOGADOR
// ============================================================

const world = createWorld(THREE, scene);

const player = new Player(THREE, camera);

const controls = new Controls(
  renderer.domElement,
  camera,
  player
);

// ============================================================
// CONFIGURAÇÕES
// ============================================================

function applySettings(s) {
  const quality = QUALITY[s.quality] || QUALITY.alto;
  const view = Math.max(80, Math.min(400, Number(s.view) || 200));

  controls.sensitivity = Number(s.sens) || 1;

  setVolume((Number(s.volume) || 0) / 100);

  camera.far = view;
  camera.updateProjectionMatrix();

  scene.fog.near = view * 0.2;
  scene.fog.far = view * 0.7;

  if (world.sky) {
    world.sky.scale.setScalar((view * 0.95) / 190);
  }

  const scale = Math.max(
    0.5,
    Math.min(1, (Number(s.scale) || 100) / 100)
  );

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, quality.cap) * scale
  );
}

// ============================================================
// INIMIGOS, INVENTÁRIO E ITENS
// ============================================================

const enemies = new Enemies(
  THREE,
  scene,
  state,
  world.colliders
);

const zombies = new Zombies(
  THREE,
  scene,
  state,
  world.colliders
);

const inventory = new Inventory();

const loot = new Loot(
  THREE,
  scene,
  world.spawns
);

// ============================================================
// INTERFACE DO INVENTÁRIO
// ============================================================

const inventoryUI = new InventoryUI(
  inventory,
  visible => {
    paused = visible;

    if (visible) {
      stopFire();
      document.exitPointerLock?.();
    } else if (started && !controls.isTouch) {
      renderer.domElement.requestPointerLock?.();
    }
  }
);

// ============================================================
// SISTEMA DE COMBATE
// ============================================================

const combat = {
  get hitboxes() {
    return mode === 'zumbi'
      ? zombies.hitboxes
      : enemies.hitboxes;
  },

  get colliders() {
    return world.colliders;
  },

  applyHit(object, damage) {
    if (mode === 'zumbi') {
      zombies.applyHit(object, damage);
    } else {
      enemies.applyHit(object, damage);
    }
  },

  damageArea(x, z, radius, damage) {
    if (mode === 'zumbi') {
      zombies.damageArea(x, z, radius, damage);
    } else {
      enemies.damageArea(x, z, radius, damage);
    }
  }
};

const weapon = new Weapon(
  THREE,
  camera,
  scene,
  world.targets,
  world.windows,
  combat
);

// ============================================================
// FÍSICA DOS DESTROÇOS
// ============================================================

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

  ground.quaternion.setFromEuler(
    -Math.PI / 2,
    0,
    0
  );

  physics.addBody(ground);
}

const debris = [];

const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
const debrisMats = new Map();

function debrisMat(color) {
  if (!debrisMats.has(color)) {
    debrisMats.set(
      color,
      new THREE.MeshLambertMaterial({ color })
    );
  }

  return debrisMats.get(color);
}

function removeDebris(index) {
  const item = debris[index];

  if (!item) return;

  scene.remove(item.mesh);

  if (physics) {
    physics.removeBody(item.body);
  }

  debris.splice(index, 1);
}

function spawnDebris(pieces, explosionX, explosionZ) {
  if (!physics || !CANNON) return;

  for (const piece of pieces) {
    const mesh = new THREE.Mesh(
      debrisGeo,
      debrisMat(piece.color)
    );

    mesh.scale.set(
      piece.sx,
      piece.sy,
      piece.sz
    );

    mesh.position.set(
      piece.x,
      piece.y,
      piece.z
    );

    scene.add(mesh);

    const body = new CANNON.Body({
      mass: Math.max(
        1,
        piece.sx * piece.sy * piece.sz
      ),

      shape: new CANNON.Box(
        new CANNON.Vec3(
          piece.sx / 2,
          piece.sy / 2,
          piece.sz / 2
        )
      )
    });

    body.position.set(
      piece.x,
      piece.y,
      piece.z
    );

    const dx = piece.x - explosionX;
    const dz = piece.z - explosionZ;

    const distance = Math.hypot(dx, dz) || 1;
    const force = 6 + Math.random() * 3;

    body.velocity.set(
      dx / distance * force,
      2 + Math.random() * 4,
      dz / distance * force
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
      life: 12
    });
  }

  while (debris.length > 160) {
    removeDebris(0);
  }
}

function updatePhysics(dt) {
  if (!physics) return;

  physics.step(1 / 60, dt, 3);

  for (let i = debris.length - 1; i >= 0; i--) {
    const item = debris[i];

    item.mesh.position.copy(item.body.position);
    item.mesh.quaternion.copy(item.body.quaternion);

    item.life -= dt;

    if (
      item.life <= 0 ||
      item.body.position.y < -10
    ) {
      removeDebris(i);
    }
  }
}

// ============================================================
// EXPLOSÕES
// ============================================================

let shake = 0;

weapon.onExplode = (x, z, radius, damage) => {
  shake = Math.max(shake, 0.3);

  const pieces = world.explode(
    x,
    z,
    radius,
    damage
  );

  spawnDebris(pieces, x, z);

  combat.damageArea(
    x,
    z,
    radius,
    damage
  );
};

// ============================================================
// CONFIGURAÇÕES INICIAIS
// ============================================================

applySettings(settings);

// ============================================================
// AVISO DE ITENS
// ============================================================

const lootPrompt = document.createElement('div');

Object.assign(lootPrompt.style, {
  position: 'fixed',
  left: '50%',
  bottom: '175px',
  transform: 'translateX(-50%)',
  padding: '10px 16px',
  borderRadius: '8px',
  background: '#101a29dd',
  border: '1px solid #9cbd60',
  color: 'white',
  fontFamily: 'Arial',
  fontSize: '13px',
  textAlign: 'center',
  zIndex: '500',
  display: 'none',
  pointerEvents: 'none'
});

document.body.appendChild(lootPrompt);

// ============================================================
// BOTÕES DO MODO ZUMBI
// ============================================================

const actionPanel = document.createElement('div');

Object.assign(actionPanel.style, {
  position: 'fixed',
  right: '18px',
  bottom: '155px',
  display: 'none',
  flexDirection: 'column',
  gap: '8px',
  zIndex: '800',
  pointerEvents: 'auto'
});

actionPanel.innerHTML = `
  <button id="bf-pickup">PEGAR</button>
  <button id="bf-inventory-button">INVENTÁRIO</button>
`;

const actionStyle = document.createElement('style');

actionStyle.textContent = `
  #bf-pickup,
  #bf-inventory-button {
    border: 1px solid #9cbd60;
    border-radius: 9px;
    padding: 13px 17px;
    background: #18291ddd;
    color: white;
    font-weight: bold;
    font-size: 12px;
    cursor: pointer;
    touch-action: none;
  }

  #bf-pickup {
    background: #526c32ee;
  }
`;

document.head.appendChild(actionStyle);
document.body.appendChild(actionPanel);

const pickupButton = actionPanel.querySelector('#bf-pickup');

const inventoryButton = actionPanel.querySelector(
  '#bf-inventory-button'
);

// ============================================================
// COLETA DE ITENS
// ============================================================

function collectLoot() {
  if (!started || paused || mode !== 'zumbi') {
    return;
  }

  const collected = loot.collect(inventory);

  if (collected) {
    inventoryUI.render();

    lootPrompt.textContent = 'ITEM COLETADO!';
  } else if (loot.getNearby()) {
    lootPrompt.textContent =
      'INVENTÁRIO CHEIO OU MOCHILA INCOMPATÍVEL!';
  } else {
    return;
  }

  lootPrompt.style.display = 'block';
}

pickupButton.addEventListener('pointerdown', event => {
  event.preventDefault();
  event.stopPropagation();

  collectLoot();
});

inventoryButton.addEventListener('pointerdown', event => {
  event.preventDefault();
  event.stopPropagation();

  if (mode === 'zumbi' && started) {
    inventoryUI.toggle();
  }
});

// ============================================================
// ELEMENTOS DO HUD
// ============================================================

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');

const healthEl = document.querySelector('#health');
const scoreDisplay = document.querySelector('#score');

const hpFill = document.querySelector('#hp-fill');
const redScore = document.querySelector('#score-red');
const timerEl = document.querySelector('#timer');

if (startButton) {
  startButton.style.display = 'none';
}

applyHudLayout();

// ============================================================
// EDITOR DO HUD
// ============================================================

const hudEditor = createHudEditor({
  onOpen: () => {
    paused = true;
    stopFire();

    document.exitPointerLock?.();
  },

  onClose: () => {
    paused = false;

    if (started && !controls.isTouch) {
      renderer.domElement.requestPointerLock?.();
    }
  }
});

// ============================================================
// MENU DE CONFIGURAÇÕES
// ============================================================

const settingsMenu = createSettings({
  settings,

  onChange: applySettings,

  onHudEdit: () => {
    hudEditor.open();
  },

  onOpen: () => {
    paused = true;
    stopFire();

    document.exitPointerLock?.();
  },

  onClose: () => {
    paused = false;

    if (started && !controls.isTouch) {
      renderer.domElement.requestPointerLock?.();
    }
  }
});

// ============================================================
// MENU PRINCIPAL
// ============================================================

const mainMenu = createMenu({
  onPlay: chosen => startGame(chosen),

  onSettings: () => {
    settingsMenu.show();
  }
});

// ============================================================
// INICIAR PARTIDA
// ============================================================

function startGame(chosen) {
  if (started) return;

  mode = chosen || 'sobrevivencia';

  matchStart = performance.now();

  state.hp = 100;
  state.kills = 0;

  gameRecorded = false;

  lootPrompt.style.display = 'none';

  inventoryUI.hide();

  if (mode === 'sobrevivencia' && !enemiesSpawned) {
    enemies.spawnAll(world.spawns);

    enemiesSpawned = true;
  }

  if (mode === 'zumbi') {
    inventory.clear();
    inventoryUI.render();

    const nearbySpawns = [
      [-24, 8],
      [24, 8],
      [0, -28],
      [0, 40],
      [-32, -32],
      [32, -32],
      [-32, 40],
      [32, 40]
    ];

    loot.spawnAll(nearbySpawns);
    zombies.spawnAll(nearbySpawns);

    actionPanel.style.display = 'flex';
    pickupButton.style.display = 'none';
  } else {
    actionPanel.style.display = 'none';
  }

  started = true;
  paused = false;

  if (message) {
    message.textContent = '';
    message.style.pointerEvents = 'none';
    message.style.cursor = 'default';
  }

  mainMenu.hide();

  controls.activate();
}

// ============================================================
// ALVOS DE TREINO
// ============================================================

const respawnLeft = new Map();

function updateTargets(dt) {
  if (mode !== 'treino') return;

  for (const target of world.targets) {
    if (target.visible) continue;

    const remaining = (
      respawnLeft.get(target) ?? 2
    ) - dt;

    if (remaining <= 0) {
      target.visible = true;
      respawnLeft.delete(target);
    } else {
      respawnLeft.set(target, remaining);
    }
  }
}

// ============================================================
// MORTE DO JOGADOR
// ============================================================

function handlePlayerDeath() {
  if (!started) return;

  started = false;
  paused = false;

  stopFire();
  controls.deactivate();

  actionPanel.style.display = 'none';
  lootPrompt.style.display = 'none';

  inventoryUI.hide();

  if (!gameRecorded) {
    recordGame(state.kills);
    gameRecorded = true;
  }

  if (message) {
    message.textContent =
      'Você morreu. Toque para jogar novamente.';

    message.style.pointerEvents = 'auto';
    message.style.cursor = 'pointer';

    message.onclick = () => {
      location.reload();
    };
  }
}

enemies.onPlayerDeath = handlePlayerDeath;
zombies.onPlayerDeath = handlePlayerDeath;

// ============================================================
// CONTROLES DE DISPARO
// ============================================================

function beginFire() {
  if (!started || paused) return;

  // O áudio é ativado a partir da interação do jogador.
  weapon.trigger = true;

  // Armas sem disparo automático disparam uma vez.
  if (!weapon.preset?.auto) {
    weapon.fire();

    weapon.trigger = false;
  }
}

function stopFire() {
  weapon.trigger = false;
}

const fireButton = document.querySelector('#fire');

fireButton?.addEventListener('pointerdown', event => {
  event.preventDefault();
  event.stopPropagation();

  beginFire();
});

window.addEventListener('pointerup', stopFire);
window.addEventListener('pointercancel', stopFire);
window.addEventListener('blur', stopFire);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopFire();
  }
});

// ============================================================
// RECARREGAR E PULAR
// ============================================================

document.querySelector('#reload')?.addEventListener(
  'pointerdown',
  event => {
    event.preventDefault();
    event.stopPropagation();

    if (started && !paused) {
      stopFire();
      weapon.startReload();
    }
  }
);

document.querySelector('#jump')?.addEventListener(
  'pointerdown',
  event => {
    event.preventDefault();
    event.stopPropagation();

    if (started && !paused) {
      player.jump();
    }
  }
);

// ============================================================
// TECLADO
// ============================================================

window.addEventListener('keydown', event => {
  if (!started || paused) return;

  if (event.code === 'Space') {
    event.preventDefault();
    player.jump();
  }

  if (event.repeat || mode !== 'zumbi') return;

  if (event.code === 'KeyE') {
    collectLoot();
  }

  if (event.code === 'KeyI') {
    inventoryUI.toggle();
  }
});

// ============================================================
// DISPARO PELO MOUSE
// ============================================================

renderer.domElement.addEventListener('pointerdown', event => {
  if (controls.isTouch) return;

  if (event.button !== 0) return;

  beginFire();
});

window.addEventListener('pointerup', event => {
  if (event.button === 0) {
    stopFire();
  }
});

// ============================================================
// HUD
// ============================================================

function updateHud() {
  const hp = Math.max(
    0,
    Math.min(100, state.hp)
  );

  if (healthEl) {
    healthEl.textContent = Math.round(hp);
  }

  if (hpFill) {
    hpFill.style.width = `${hp}%`;

    hpFill.style.background =
      hp > 40 ? '#7bd88f' : '#e35d5d';
  }

  if (scoreDisplay) {
    scoreDisplay.textContent =
      mode === 'treino'
        ? weapon.hits
        : state.kills;
  }

  if (redScore) {
    if (mode === 'zumbi') {
      redScore.textContent = zombies.list.filter(
        zombie => zombie.alive
      ).length;
    } else if (mode === 'treino') {
      redScore.textContent = '—';
    } else {
      redScore.textContent = enemies.list.filter(
        enemy => enemy.alive
      ).length;
    }
  }

  const seconds = started && matchStart
    ? Math.floor((performance.now() - matchStart) / 1000)
    : 0;

  if (timerEl) {
    timerEl.textContent =
      `${String(Math.floor(seconds / 60)).padStart(2, '0')}:` +
      `${String(seconds % 60).padStart(2, '0')}`;
  }
}

// ============================================================
// CÂMERA E MOVIMENTO
// ============================================================

let lastHp = 100;
let bobPhase = 0;

const camOffset = new THREE.Vector3();
const lastBase = camera.position.clone();

// ============================================================
// LOOP PRINCIPAL
// ============================================================

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min(
    Math.max((now - last) / 1000, 0),
    0.04
  );

  last = now;

  // Remove o deslocamento visual anterior.
  camera.position.sub(camOffset);

  camOffset.set(0, 0, 0);

  if (started && !paused) {
    // Controles e movimento.
    controls.update();

    player.update(
      dt,
      world.colliders
    );

    // Armas, animação e disparo automático.
    weapon.update(dt);

    // Modo sobrevivência.
    if (mode === 'sobrevivencia') {
      enemies.update(
        dt,
        camera.position
      );
    }

    // Modo zumbi.
    if (mode === 'zumbi') {
      zombies.update(
        dt,
        camera.position
      );

      loot.update(
        dt,
        camera.position
      );

      const nearby = loot.getNearby();

      if (nearby) {
        lootPrompt.textContent =
          `${nearby.name} | APERTE E OU PEGAR`;

        lootPrompt.style.display = 'block';
        pickupButton.style.display = 'block';
      } else {
        lootPrompt.style.display = 'none';
        pickupButton.style.display = 'none';
      }
    }

    // Alvos de treino.
    updateTargets(dt);

    // Física dos destroços.
    updatePhysics(dt);
  }

  // Movimento visual da câmera.
  const speed = dt > 0
    ? camera.position.distanceTo(lastBase) / dt
    : 0;

  lastBase.copy(camera.position);

  const moving =
    started && !paused && speed > 1.5 ? 1 : 0;

  bobPhase += dt * 10 * moving;

  camOffset.y =
    Math.sin(bobPhase) * 0.04 * moving;

  // Efeito visual de dano.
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

// ============================================================
// INICIALIZAÇÃO
// ============================================================

requestAnimationFrame(loop);

// ============================================================
// REDIMENSIONAMENTO
// ============================================================

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    innerWidth,
    innerHeight
  );
});
