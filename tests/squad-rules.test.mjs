// Regras puras do Squad: fases da zona (raio/dano) e desempate por tempo.
// (O resto do modo é visual e roda no navegador/APK.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_LIMIT_S, timeoutWinner, zoneDpsAt, zonePhaseAt } from '../src/squad.js';

test('zona: fases nos tempos certos (0/30/60/90/120)', () => {
  assert.equal(zonePhaseAt(0), 0);
  assert.equal(zonePhaseAt(29.9), 0);
  assert.equal(zonePhaseAt(30), 1);
  assert.equal(zonePhaseAt(59), 1);
  assert.equal(zonePhaseAt(60), 2);
  assert.equal(zonePhaseAt(119), 3);
  assert.equal(zonePhaseAt(120), 4);
  assert.equal(zonePhaseAt(9999), 4);
});

test('zona: dano fora dela aumenta a cada fase', () => {
  assert.equal(zoneDpsAt(0), 2);
  assert.equal(zoneDpsAt(30), 5);
  assert.equal(zoneDpsAt(60), 10);
  assert.equal(zoneDpsAt(90), 15);
  assert.equal(zoneDpsAt(120), 25);
  assert.ok(zoneDpsAt(200) > zoneDpsAt(0));
});

test('tempo esgotado: vence quem tiver mais gente de pé (empate perde)', () => {
  assert.equal(ROUND_LIMIT_S, 150);
  assert.equal(timeoutWinner(3, 1), true);
  assert.equal(timeoutWinner(1, 3), false);
  assert.equal(timeoutWinner(2, 2), false);
  assert.equal(timeoutWinner(0, 0), false);
});
