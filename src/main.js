import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon } from './weapons.js';
import { Enemies } from './enemies.js';

const game = document.querySelector('#game');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d5);
scene.fog = new THREE.Fog(0x9bc4d5, 35, 105);

const camera = new THREE.PerspectiveCamera(
  75,
  innerWidth / innerHeight,
  0.1,
  180
);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
game.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2.0));

const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20, 35, 15);
scene.add(sun);

// Estado do jogador: vida e abates
const state = { hp: 100, kills: 0 };

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const enemies = new Enemies(THREE, scene, state, world.colliders);
const weapon = new Weapon(THREE, camera, scene, world.targets, world.windows, enemies);

let started = false;
let last = performance.now();

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const scoreDisplay = document.querySelector('#score');

// Barra de vida na parte de baixo da tela
const hpWrap = document.createElement('div');
hpWrap.style.cssText =
  'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);' +
  'width:180px;height:10px;background:rgba(0,0,0,.35);border-radius:5px;' +
  'overflow:hidden;z-index:5;pointer-events:none;';
const hpFill = document.createElement('div');
hpFill.style.cssText =
  'width:100%;height:100%;background:#7bd88f;transition:width .15s,background .15s;';
hpWrap.appendChild(hpFill);
document.body.appendChild(hpWrap);

enemies.spawnWave();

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
  if (started) shoot();
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space') player.jump();
});

renderer.domElement.addEventListener('click', () => {
  if (started && !controls.isTouch) shoot();
});

function shoot() {
  weapon.fire();
}

function updateHud() {
  const hp = Math.max(0, state.hp);
  hpFill.style.width = `${hp}%`;
  hpFill.style.background = hp > 40 ? '#7bd88f' : '#e35d5d';
  scoreDisplay.textContent = state.kills;
}

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  if (started) {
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
