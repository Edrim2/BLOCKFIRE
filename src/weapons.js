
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

let CANNON = null;

try {
  CANNON = await import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js');
} catch (err) {
  console.warn('Física indisponível:', err);
}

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

scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2));

const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20, 35, 15);
scene.add(sun);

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

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);

let mode = 'sobrevivencia';
let started = false;
let paused = false;
let last = performance.now();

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
}

const enemies = new Enemies(THREE, scene, state, world.colliders);
const zombies = new Zombies(THREE, scene, state, world.colliders);

const inventory = new Inventory();

const inventoryUI = new InventoryUI(inventory, visible => {
  paused = visible;

  if (visible) {
    weapon.trigger = false;
    document.exitPointerLock?.();
  } else if (started && !controls.isTouch) {
    renderer.domElement.requestPointerLock?.();
  }
});

const loot = new Loot(THREE, scene, world.spawns);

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

function debrisMat(color) {
  if (!debrisMats.has(color)) {
    debrisMats.set(
      color,
      new THREE.MeshLambertMaterial({ color })
    );
  }

  return debrisMats.get(color);
}

function removeDebris(i) {
  const d = debris[i];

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
        new CANNON.Vec3(p.sx / 2, p.sy / 2, p.sz / 2)
      )
    });

    body.position.set(p.x, p.y, p.z);

    const dx = p.x - ex;
    const dz = p.z - ez;
    const d = Math.hypot(dx, dz) || 1;
    const push = 6 + Math.random() * 3;

    body.velocity.set(
      dx / d * push,
      2 + Math.random() * 4,
      dz / d * push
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
    const d = debris[i];

    d.mesh.position.copy(d.body.position);
    d.mesh.quaternion.copy(d.body.quaternion);
    d.life -= dt;

    if (d.life <= 0 || d.body.position.y < -10) {
      removeDebris(i);
    }
  }
}

let shake = 0;

weapon.onExplode = (x, z, radius, damage) => {
  shake = Math.max(shake, 0.3);

  const pieces = world.explode(x, z, radius, damage);

  spawnDebris(pieces, x, z);
  combat.damageArea(x, z, radius, damage);
};

applySettings(settings);

// Aviso de coleta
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

// Painel de ações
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
  #bf-pickup, #bf-inventory-button {
    border: 1px solid #9cbd60;
    border-radius: 9px;
    padding: 13px 17px;
    background: #18291ddd;
    color: white;
    font-weight: bold;
    font-size: 12px;
    cursor: pointer;
    touch-action: manipulation;
  }

  #bf-pickup {
    background: #526c32ee;
  }
`;

document.head.appendChild(actionStyle);
document.body.appendChild(actionPanel);

const pickupButton = actionPanel.querySelector('#bf-pickup');
const inventoryButton = actionPanel.querySelector('#bf-inventory-button');

function collectLoot() {
  if (!started || paused || mode !== 'zumbi') return;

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

let enemiesSpawned = false;
let matchStart = 0;

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const healthEl = document.querySelector('#health');
const scoreDisplay = document.querySelector('#score');

startButton.style.display = 'none';

applyHudLayout();

const hudEditor = createHudEditor({
  onOpen: () => {
    paused = true;
    weapon.trigger = false;
    document.exitPointerLock?.();
  },

  onClose: () => {
    paused = false;
  }
});

const settingsMenu = createSettings({
  settings,

  onChange: applySettings,

  onHudEdit: () => hudEditor.open(),

  onOpen: () => {
    paused = true;
    weapon.trigger = false;
    document.exitPointerLock?.();
  },

  onClose: () => {
    paused = false;

    if (started && !controls.isTouch) {
      renderer.domElement.requestPointerLock?.();
    }
  }
});

const mainMenu = createMenu({
  onPlay: chosen => startGame(chosen),
  onSettings: () => settingsMenu.show()
});

function startGame(chosen) {
  mode = chosen || 'sobrevivencia';
  matchStart = performance.now();

  weapon.trigger = false;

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
  } else {
    actionPanel.style.display = 'none';
  }

  lootPrompt.style.display = 'none';

  started = true;
  paused = false;

  message.textContent = '';
  message.style.pointerEvents = 'none';

  mainMenu.hide();
  controls.activate();
}

const respawnLeft = new Map();

function updateTargets(dt) {
  if (mode !== 'treino') return;

  for (const target of world.targets) {
    if (target.visible) continue;

    const left = (respawnLeft.get(target) ?? 2) - dt;

    if (left <= 0) {
      target.visible = true;
      respawnLeft.delete(target);
    } else {
      respawnLeft.set(target, left);
    }
  }
}

function handlePlayerDeath() {
  started = false;
  paused = false;

  weapon.trigger = false;

  actionPanel.style.display = 'none';
  lootPrompt.style.display = 'none';

  inventoryUI.hide();
  controls.deactivate();

  recordGame(state.kills);

  message.textContent = 'Você morreu. Toque para jogar de novo';
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';

  message.onclick = () => location.reload();
}

enemies.onPlayerDeath = handlePlayerDeath;
zombies.onPlayerDeath = handlePlayerDeath;

// ========================================
// CONTROLES DE ARMAS E DISPARO
// ========================================

const reloadButton = document.querySelector('#reload');
const jumpButton = document.querySelector('#jump');
const fireButton = document.querySelector('#fire');

function beginFire(event) {
  event.preventDefault();
  event.stopPropagation();

  if (!started || paused) return;

  weapon.trigger = true;

  // Armas sem modo automático disparam uma vez.
  if (!weapon.preset.auto) {
    weapon.fire();
  }
}

function endFire() {
  weapon.trigger = false;
}

reloadButton?.addEventListener('pointerdown', event => {
  event.preventDefault();
  event.stopPropagation();

  if (started && !paused) {
    weapon.startReload();
  }
});

jumpButton?.addEventListener('pointerdown', event => {
  event.preventDefault();
  event.stopPropagation();

  if (started && !paused) {
    player.jump();
  }
});

// Botão de tiro na tela.
fireButton?.addEventListener('pointerdown', beginFire);

// Disparo com mouse no computador.
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0) return;

  beginFire(event);
});

// Soltar o botão interrompe o disparo automático.
window.addEventListener('pointerup', endFire);
window.addEventListener('pointercancel', endFire);
window.addEventListener('blur', endFire);

// ========================================
// TECLADO
// ========================================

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

// ========================================
// HUD
// ========================================

const hpFill = document.querySelector('#hp-fill');
const redScore = document.querySelector('#score-red');
const timerEl = document.querySelector('#timer');

function updateHud() {
  const hp = Math.max(0, state.hp);

  healthEl.textContent = hp;

  hpFill.style.width = `${hp}%`;
  hpFill.style.background = hp > 40
    ? '#7bd88f'
    : '#e35d5d';

  scoreDisplay.textContent =
    mode === 'treino'
      ? weapon.hits
      : state.kills;

  if (mode === 'zumbi') {
    redScore.textContent =
      zombies.list.filter(z => z.alive).length;
  } else {
    redScore.textContent = mode === 'treino'
      ? '—'
      : enemies.list.filter(e => e.alive).length;
  }

  const secs = started && matchStart
    ? Math.floor((performance.now() - matchStart) / 1000)
    : 0;

  timerEl.textContent =
    `${String(Math.floor(secs / 60)).padStart(2, '0')}:` +
    `${String(secs % 60).padStart(2, '0')}`;
}

// ========================================
// LOOP PRINCIPAL
// ========================================

let lastHp = 100;
let bobPhase = 0;

const camOffset = new THREE.Vector3();
const lastBase = camera.position.clone();

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  camera.position.sub(camOffset);
  camOffset.set(0, 0, 0);

  if (started && !paused) {
    controls.update(dt);

    player.update(dt, world.colliders);

    weapon.update(dt);

    if (mode === 'sobrevivencia') {
      enemies.update(dt, camera.position);
    }

    if (mode === 'zumbi') {
      zombies.update(dt, camera.position);
      loot.update(dt, camera.position);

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

    updateTargets(dt);
    updatePhysics(dt);
  }

  const speed = dt > 0
    ? camera.position.distanceTo(lastBase) / dt
    : 0;

  lastBase.copy(camera.position);

  const moving =
    started && !paused && speed > 1.5 ? 1 : 0;

  bobPhase += dt * 10 * moving;

  camOffset.y = Math.sin(bobPhase) * 0.04 * moving;

  if (state.hp < lastHp) {
    shake = Math.max(shake, 0.15);
  }

  lastHp = state.hp;

  if (shake > 0) {
    camOffset.x += (Math.random() - 0.5) * shake;
    camOffset.y += (Math.random() - 0.5) * shake;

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

// ========================================
// REDIMENSIONAMENTO
// ========================================

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});
