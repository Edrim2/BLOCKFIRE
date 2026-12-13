// O painel DEV só existe na build de desenvolvedor (DEV_MODE). Na build
// normal, criar o painel não faz nada (nenhum botão é criado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEV_MODE } from '../src/devgate.js';
import { createDevPanel } from '../src/devpanel.js';
import {
  debugEquipSkin,
  debugEquipWeaponSkin,
  debugSetXp,
  equippedSkin,
  equippedWeaponSkin,
  resetProgressForTest
} from '../src/progression.js';

test('na build normal o painel DEV não é criado', () => {
  assert.equal(DEV_MODE, false);
  assert.equal(createDevPanel({}), null);
});

test('DEV equipa qualquer skin/pintura sem ter o nível', () => {
  resetProgressForTest();
  assert.equal(equippedSkin().id, 'padrao');
  assert.equal(debugEquipSkin('lenda'), true);
  assert.equal(equippedSkin().id, 'lenda');
  assert.equal(debugEquipWeaponSkin('arma-lenda'), true);
  assert.equal(equippedWeaponSkin().id, 'arma-lenda');
  assert.equal(debugEquipSkin('nao-existe'), false);

  const after = debugSetXp(5000);
  assert.ok(after.level >= 10);
  resetProgressForTest();
  assert.equal(equippedSkin().id, 'padrao');
});
