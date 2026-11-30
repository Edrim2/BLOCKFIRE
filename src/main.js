import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { Weapon } from './weapons.js';

const game = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d5);
scene.fog = new THREE.Fog(0x9bc4d5, 35, 105);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.1, 180);
const renderer = new THREE.WebGLRenderer({antialias:false, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
game.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-20,35,15); scene.add(sun);

const world = createWorld(THREE, scene);
const player = new Player(THREE, camera);
const controls = new Controls(renderer.domElement, camera, player);
const weapon = new Weapon(THREE, camera, scene, world.targets);

let started = false, last = performance.now(), score = 0;
const startButton = document.querySelector('#start');
const message = document.querySelector('#message');
startButton.addEventListener('click', () => {
  started = true; startButton.style.display = 'none'; message.textContent = '';
  controls.activate();
});
document.querySelector('#jump').addEventListener('pointerdown', e => {e.preventDefault(); player.jump();});
document.querySelector('#fire').addEventListener('pointerdown', e => {e.preventDefault(); if(started) shoot();});
window.addEventListener('keydown', e => {if(e.code==='Space') player.jump();});
renderer.domElement.addEventListener('click', () => {if(started && !controls.isTouch) shoot();});

function shoot(){
  const start = camera.position.clone();
  const direction = new THREE.Vector3(0, 0, -1)
    .applyQuaternion(camera.quaternion);

  const end = start.clone().add(direction.multiplyScalar(15));

  const geometry = new THREE.CylinderGeometry(0.12, 0.12, 15, 8);

  const material = new THREE.MeshBasicMaterial({
    color: 0xff0000,
    depthTest: false
  });

  const beam = new THREE.Mesh(geometry, material);

  beam.position.copy(start).add(end).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    end.clone().sub(start).normalize()
  );

  scene.add(beam);

  setTimeout(() => {
    scene.remove(beam);
    geometry.dispose();
    material.dispose();
  }, 1000);

  weapon.fire();
}

function loop(now){
  requestAnimationFrame(loop);
  const dt = Math.min((now-last)/1000, 0.04); last=now;
  if(started){ controls.update(dt); player.update(dt, world.colliders); weapon.update(dt); }
  renderer.render(scene,camera);
}
requestAnimationFrame(loop);
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
