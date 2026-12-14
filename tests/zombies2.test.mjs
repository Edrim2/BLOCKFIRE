// Zumbis 2.0: tipos e composição das ondas (waves).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_TYPES, waveComposition } from '../src/zombies.js';

test('tipos: tanque e chefão aguentam mais que o normal, corredor é o mais rápido', () => {
  assert.ok(ZOMBIE_TYPES.boss.hp > ZOMBIE_TYPES.tank.hp);
  assert.ok(ZOMBIE_TYPES.tank.hp > ZOMBIE_TYPES.normal.hp);
  assert.ok(ZOMBIE_TYPES.normal.hp > ZOMBIE_TYPES.runner.hp);
  assert.equal(ZOMBIE_TYPES.runner.speed, Math.max(...Object.values(ZOMBIE_TYPES).map((t) => t.speed)));
  assert.equal(ZOMBIE_TYPES.boss.dmg, Math.max(...Object.values(ZOMBIE_TYPES).map((t) => t.dmg)));
});

test('onda 1 é só a horda inicial, sem tanque nem chefão', () => {
  const c = waveComposition(1);
  assert.equal(c.total, 9);
  assert.equal(c.tanks, 0);
  assert.equal(c.boss, 0);
  assert.equal(c.normals + c.runners, c.total);
});

test('chefão aparece a cada 5 ondas e o total tem teto', () => {
  assert.equal(waveComposition(5).boss, 1);
  assert.equal(waveComposition(10).boss, 1);
  assert.equal(waveComposition(7).boss, 0);
  assert.equal(waveComposition(999).total, 42);
  for (const w of [1, 2, 3, 4, 5, 6, 10, 20]) {
    const c = waveComposition(w);
    assert.equal(c.normals + c.runners + c.tanks + c.boss, c.total, `onda ${w} fecha a conta`);
  }
});
