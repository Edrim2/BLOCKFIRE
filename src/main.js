import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon, setVolume } from './weapons.js';
import { Enemies } from './enemies.js';
import { loadSettings, createSettings } from './settings.js';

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

scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2.0));

const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20, 35, 15);
scene.add(sun);

// Estado do jogador: vida e abates
const state = { hp: 100, kills: 0 };

// Qualidade: distância de desenho, neblina e limite de resolução
const QUALITY = {
  baixo: { far: 170, fogNear: 30, fogFar: 110, cap: 1 },
  medio: { far: 185, fogNear: 38, fogFar: 125, cap: 1.25 },
  alto: { far: 200, fogNear: 45, fogFar: 140, cap: 1.5 }
};

const settings = loadSettings();

function applySettings(s) {
  const q = QUALITY[s.quality] || QUALITY.alto;

  controls.sensitivity = s.sens;
  setVolume(s.volume / 100);

  camera.far = q.far;
  camera.updateProjectionMatrix();
  scene.fog.near = q.fogNear;
  scene.fog.far = q.fogFar;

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

const menu = createSettings({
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

enemies.spawnAll(world.spawns);

enemies.onPlayerDeath = () => {
  started = false;
  message.textContent = 'Você morreu. Toque para jogar de novo';
  message.style.pointerEvents = 'auto';
  message.style.cursor = 'pointer';
  message.onclick = () => location.reload();
};

startButton.addEventListener('click', () => {
  started = true;
  startButton.style.display = 'none';
  message.textContent = '';
  controls.activate();
});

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

// HUD: vida e abates usam os elementos que já existem no index.html
function updateHud() {
  const hp = Math.max(0, state.hp);
  healthEl.textContent = hp;
  healthEl.style.color = hp > 40 ? '#b7ff8a' : '#ff7a7a';
  scoreDisplay.textContent = state.kills;
}

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  if (started && !paused) {
    controls.update(dt);
    player.update(dt, world.colliders);
    weapon.update(dt);
    enemies.update(dt, camera.position);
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
