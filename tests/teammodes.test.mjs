// Dominação/Equipes (extensão v2.0): regras puras de ponto e de vitória.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPTURE_RADIUS,
  DEFAULT_POINTS,
  DOMINATION_TARGET,
  TEAMDM_TARGET,
  pointOwner,
  teamWinner,
  timeoutWinner
} from '../src/teammodes.js';

test('dono do ponto: maioria vence, empate fica neutro', () => {
  assert.equal(pointOwner(2, 1), 'us');
  assert.equal(pointOwner(1, 3), 'them');
  assert.equal(pointOwner(2, 2), null);
  assert.equal(pointOwner(0, 0), null);
});

test('vitória por pontos/abates e por tempo', () => {
  assert.equal(teamWinner(DOMINATION_TARGET, 40, DOMINATION_TARGET), 'won');
  assert.equal(teamWinner(10, TEAMDM_TARGET, TEAMDM_TARGET), 'lost');
  assert.equal(teamWinner(10, 10, TEAMDM_TARGET), null);
  assert.equal(timeoutWinner(80, 60), 'won');
  assert.equal(timeoutWinner(60, 80), 'lost');
  assert.equal(timeoutWinner(50, 50), 'lost'); // empate não é vitória sua
});

test('pontos padrão dentro da cidade e raio coerente', () => {
  assert.equal(DEFAULT_POINTS.length, 3);
  assert.equal(CAPTURE_RADIUS, 7);
  for (const p of DEFAULT_POINTS) {
    assert.ok(Math.abs(p.x) <= 180 && Math.abs(p.z) <= 180);
  }
});
