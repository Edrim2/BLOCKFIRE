// Teste da corrida/deslize do jogador (sem Three.js de verdade: três mínimo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/player.js';

class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  crossVectors(a, b) {
    return this.set(
      a.y * b.z - a.z * b.y,
      a.z * b.x - a.x * b.z,
      a.x * b.y - a.y * b.x
    );
  }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  normalize() {
    const l = this.length();
    if (l > 0) { this.x /= l; this.y /= l; this.z /= l; }
    return this;
  }
}

function makePlayer() {
  const camera = {
    position: new Vec3(),
    rotation: { x: 0, y: 0, z: 0 },
    getWorldDirection(v) { return v.set(0, 0, -1); }
  };
  const THREE = { Vector3: Vec3 };
  const p = new Player(THREE, camera);
  return { p, camera };
}

const speed2d = (p) => Math.hypot(p.velocity.x, p.velocity.z);
const step = (p, seconds = 1) => {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) p.update(dt, []);
};

test('corrida: Shift segurado acelera além da velocidade normal', () => {
  const { p } = makePlayer();
  p.inputZ = -1; // W (para a frente)
  step(p, 0.8);
  const walkSpeed = speed2d(p);
  assert.ok(walkSpeed > 6 && walkSpeed < 9, `andando a ${walkSpeed}`);

  const { p: sprinter } = makePlayer();
  sprinter.inputZ = -1;
  sprinter.setSprint(true);
  step(sprinter, 0.8);
  assert.equal(sprinter.sprintingNow, true);
  assert.ok(speed2d(sprinter) > walkSpeed + 2, `correndo a ${speed2d(sprinter)}`);
  assert.ok(speed2d(sprinter) <= sprinter.sprintMaxSpeed + 0.01);
});

test('corrida não vale mirando nem agachado', () => {
  const { p } = makePlayer();
  p.inputZ = -1;
  p.setSprint(true);
  p.setAiming(true);
  step(p, 0.5);
  assert.equal(p.sprintingNow, false);

  const { p: crouched } = makePlayer();
  crouched.inputZ = -1;
  crouched.setSprint(true);
  crouched.crouching = true;
  step(crouched, 0.5);
  assert.equal(crouched.sprintingNow, false);
});

test('agachar correndo vira deslize e sai embalado', () => {
  const { p } = makePlayer();
  p.inputZ = -1;
  p.setSprint(true);
  step(p, 0.6);
  assert.ok(speed2d(p) >= p.slideMinSpeed);

  p.setCrouch(true);
  assert.equal(p.isSliding, true);
  assert.equal(p.crouching, false);

  // Até o fim do deslize: sai com a velocidade de saída, sem frear seco
  for (let i = 0; i < 120 && p.isSliding; i++) p.update(1 / 60, []);
  assert.equal(p.isSliding, false);
  assert.ok(Math.abs(speed2d(p) - p.slideExitSpeed) < 0.6, `saindo a ${speed2d(p)}`);
  assert.ok(p.slideCrouch >= 0); // altura do deslize acompanha o estado
});
