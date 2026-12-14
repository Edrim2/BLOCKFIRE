// Modo Guerra (extensão v2.0): constantes e desempate por tempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GUERRA_TARGET, GUERRA_TIME_S, VEHICLE_HP, guerraTimeoutWinner } from '../src/guerra.js';

test('guerra: primeiro a 30 abates, 8 minutos, veículo aguenta 300', () => {
  assert.equal(GUERRA_TARGET, 30);
  assert.equal(GUERRA_TIME_S, 480);
  assert.equal(VEHICLE_HP, 300);
});

test('tempo esgotado: vence quem está na frente (empate não é vitória)', () => {
  assert.equal(guerraTimeoutWinner(20, 12), 'won');
  assert.equal(guerraTimeoutWinner(12, 20), 'lost');
  assert.equal(guerraTimeoutWinner(15, 15), 'lost');
});
