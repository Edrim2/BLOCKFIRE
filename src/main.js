
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon } from './weapons.js';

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

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const weapon = new Weapon(THREE, camera, scene, world.targets);

let started = false;
let last = performance.now();
let score = 0;

const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
const scoreDisplay = document.querySelector('#score');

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
  if (weapon.fire()) {
    score++;
    scoreDisplay.textContent = score;
  }
}

function loop(now) {
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.04);
  last = now;

  if (started) {
    controls.update(dt);
    player.update(dt, world.colliders);
    weapon.update(dt);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
