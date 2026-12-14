// Campos do editor de arma: bem formados e cobrindo posição do modelo e tiro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNING_SHOT_FIELDS, TUNING_VM_FIELDS } from '../src/weapons.js';

test('campos do editor: faixas válidas e chaves únicas', () => {
  for (const list of [TUNING_SHOT_FIELDS, TUNING_VM_FIELDS]) {
    const keys = new Set();
    for (const f of list) {
      assert.ok(f.key && f.label, 'cada campo tem chave e nome');
      assert.equal(keys.has(f.key), false, `chave repetida: ${f.key}`);
      keys.add(f.key);
      assert.ok(Number.isFinite(f.min) && Number.isFinite(f.max));
      assert.ok(f.min < f.max, `${f.key}: min < max`);
      assert.ok(Number.isFinite(f.step) && f.step > 0);
    }
  }
});

test('dá para mudar a posição do modelo e os tiros', () => {
  const shot = TUNING_SHOT_FIELDS.map((f) => f.key);
  for (const key of ['damage', 'fireRate', 'spread', 'range', 'mag', 'reload', 'pellets']) {
    assert.ok(shot.includes(key), `falta ${key}`);
  }
  const vm = TUNING_VM_FIELDS.map((f) => f.key);
  assert.deepEqual(vm, ['x', 'y', 'z', 's']);
});
