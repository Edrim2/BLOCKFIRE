// Dominação online e anti-cheat do modo internet (regras puras).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONLINE_DOM_POINTS,
  ONLINE_DOM_TARGET,
  addDomScores,
  clampNetDamage,
  computePointOwners,
  domWinner,
  hitWithinLimits,
  shotWithinLimits,
  withinRate
} from '../src/dom-online.js';

test('dono do ponto pela maioria perto dele', () => {
  const players = [
    { team: 'A', x: -60, z: -60, alive: true },  // no ponto A
    { team: 'A', x: -58, z: -61, alive: true },
    { team: 'B', x: -55, z: -55, alive: true },
    { team: 'B', x: 500, z: 500, alive: true },   // longe
    { team: 'A', x: 0, z: 0, alive: false }       // morto não conta
  ];
  const owners = computePointOwners(players);
  assert.equal(owners.length, ONLINE_DOM_POINTS.length);
  assert.equal(owners[0].owner, 'A'); // A
  assert.equal(owners[1].owner, null); // B (centro vazio entre vivos)
  assert.equal(owners[2].owner, null); // C
});

test('placar soma um por ponto segurado e vence aos 100', () => {
  const scores = { A: 0, B: 0 };
  addDomScores(scores, [{ owner: 'A' }, { owner: 'A' }, { owner: 'B' }]);
  assert.deepEqual(scores, { A: 2, B: 1 });
  assert.equal(domWinner({ A: ONLINE_DOM_TARGET, B: 40 }), 'A');
  assert.equal(domWinner({ A: 40, B: ONLINE_DOM_TARGET }), 'B');
  assert.equal(domWinner({ A: 99, B: 99 }), null);
  assert.equal(domWinner(null), null);
});

test('anti-cheat: dano limitado a 1..100', () => {
  assert.equal(clampNetDamage(9999), 100);
  assert.equal(clampNetDamage(0), 1);
  assert.equal(clampNetDamage(37.6), 38);
  assert.equal(clampNetDamage('abc'), 0);
});

test('anti-cheat: tiro precisa sair de perto do autor e dentro do alcance', () => {
  const pos = { x: 0, z: 0 };
  assert.equal(shotWithinLimits([0, 1.6, 0], [0, 1.6, -40], pos), true);
  assert.equal(shotWithinLimits([0, 1.6, 0], [0, 1.6, -400], pos), false); // longe demais
  assert.equal(shotWithinLimits([50, 1.6, 0], [50, 1.6, -10], pos), false); // origem falsa
  assert.equal(shotWithinLimits('lixo', [0, 0, 0], pos), false);
});

test('anti-cheat: acerto precisa de alvo no alcance e taxa limitada', () => {
  assert.equal(hitWithinLimits({ x: 0, z: 0 }, { x: 100, z: 0 }), true);
  assert.equal(hitWithinLimits({ x: 0, z: 0 }, { x: 190, z: 0 }), false);
  assert.equal(hitWithinLimits({ x: 0 }, { x: 10, z: 0 }), false);
  let times = [];
  const now = 10000;
  for (let i = 0; i < 30; i++) {
    const r = withinRate(times, now, 30);
    assert.equal(r.ok, true);
    times = r.times;
  }
  assert.equal(withinRate(times, now, 30).ok, false); // 31º no mesmo segundo
  assert.equal(withinRate([], now, 30, 40).ok, false === false); // janela vazia passa
  const gap = withinRate([now - 10], now, 30, 40); // 10 ms desde o último tiro
  assert.equal(gap.ok, false);
});
