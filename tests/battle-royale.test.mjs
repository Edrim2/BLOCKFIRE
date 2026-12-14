// Battle Royale (extensão v2.0): fases da zona e condição de vitória.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BR_PHASES, BR_SPAWNS, brWinner, zonePhaseAt } from '../src/battle-royale.js';

test('zona fecha em 6 fases com dano crescente', () => {
  assert.equal(BR_PHASES.length, 6);
  assert.equal(zonePhaseAt(0), 0);
  assert.equal(zonePhaseAt(24), 0);
  assert.equal(zonePhaseAt(25), 1);
  assert.equal(zonePhaseAt(164), 4);
  assert.equal(zonePhaseAt(165), 5);
  assert.equal(zonePhaseAt(9999), 5);
  for (let i = 1; i < BR_PHASES.length; i++) {
    assert.ok(BR_PHASES[i].radius < BR_PHASES[i - 1].radius, 'raio diminui');
    assert.ok(BR_PHASES[i].dps > BR_PHASES[i - 1].dps, 'dano aumenta');
  }
});

test('nasce com 19 bots em pontos únicos', () => {
  assert.equal(BR_SPAWNS.length, 19);
  assert.equal(new Set(BR_SPAWNS.map(([x, z]) => `${x},${z}`)).size, 19);
});

test('vitória só com jogador vivo e nenhum inimigo de pé', () => {
  assert.equal(brWinner(true, 0), true);
  assert.equal(brWinner(true, 3), false);
  assert.equal(brWinner(false, 0), false);
});
