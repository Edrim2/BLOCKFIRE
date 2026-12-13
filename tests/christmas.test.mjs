// Tema de Natal: a caixa da neve acompanha a câmera sem deixar flocos para trás.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapIntoBox, SNOW_COLORS } from '../src/christmas.js';

test('wrapIntoBox mantém o valor dentro da caixa', () => {
  assert.equal(wrapIntoBox(105, 100, 20), 105); // dentro de [90, 110)
  assert.equal(wrapIntoBox(85, 100, 20), 105);
  assert.equal(wrapIntoBox(115, 100, 20), 95);
  const wrapped = wrapIntoBox(-1000, 0, 150);
  assert.ok(wrapped >= -75 && wrapped < 75, `veio ${wrapped}`);
  assert.ok(Number.isNaN(wrapIntoBox(NaN, 0, 10)));
});

test('cores festivas da decoração', () => {
  assert.ok(SNOW_COLORS.length >= 4);
  assert.ok(SNOW_COLORS.includes(0xd63b3b));
  assert.ok(SNOW_COLORS.includes(0xffc94d));
});
