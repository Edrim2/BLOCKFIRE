import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { loadSettings, createSettings } from './settings.js';
import { createMenu, recordGame } from './menu.js';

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

applySettings(settings);

let started = false;
let paused = false;
let last = performance.now();

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const healthEl = document.querySelector('#health');
const scoreDisplay = document.querySelector('#score');
startButton.style.display = 'none';

const settingsMenu = createSettings({
  settings,
  onChange: applySettings,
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
  onPlay: (mode) => startGame(mode),
  onSettings: () => settingsMenu.show()
});

// Modo atual: 'sobrevivencia' (inimigos) ou 'treino' (só alvos)
let mode = 'sobrevivencia';
let enemiesSpawned = false;

function startGame(chosen) {
  mode = chosen || 'sobrevivencia';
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
  started = false;
  recordGame(state.kills);
  message.textContent = 'Você morreu. Toque para jogar de novo';
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
};

document.querySelector('#jump').addEventListener('pointerdown', e => {
  e.preventDefault();
  player.jump();
});

document.querySelector('#fire').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (started && !paused) shoot();
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space' && !paused) player.jump();
});

renderer.domElement.addEventListener('click', () => {
  if (started && !paused && !controls.isTouch) shoot();
});

function shoot() {
  weapon.fire();
}

function updateHud() {
  const hp = Math.max(0, state.hp);
  healthEl.textContent = hp;
  healthEl.style.color = hp > 40 ? '#b7ff8a' : '#ff7a7a';
  // No treino, o contador mostra acertos em alvos; na sobrevivência, abates
  scoreDisplay.textContent = mode === 'treino' ? weapon.hits : state.kills;
}

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  if (started && !paused) {
    controls.update(dt);
    player.update(dt, world.colliders);
    weapon.update(dt);
    if (mode === 'sobrevivencia') enemies.update(dt, camera.position);
    updateTargets(dt);
  }

  updateHud();
  renderer.render(scene, camera);
}

requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
