// Efeitos de skin (tema natural: lava sobe, neve cai...) e a troca do tema
// de Natal, que precisa recarregar para valer (o mundo nasce na abertura).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKINS, SKIN_FX, WEAPON_SKINS } from '../src/progression.js';
import { natalChangeReloadDelay } from '../src/settings.js';

test('toda skin com efeito aponta para um tema que existe', () => {
  for (const skin of [...SKINS, ...WEAPON_SKINS]) {
    if (skin.fx == null) continue;
    assert.ok(SKIN_FX[skin.fx], `${skin.id} usa tema inexistente ${skin.fx}`);
  }
});

test('magma sobe como lava; gelo cai como neve', () => {
  assert.ok(SKIN_FX.magma.rise > 0.3);
  assert.ok(SKIN_FX.magma.colors.includes(0xff5722));
  assert.ok(SKIN_FX.gelo.rise < 0);
  assert.ok(SKIN_FX.galaxia.flicker);
});

test('ambos os catálogos têm skins com efeito', () => {
  assert.ok(SKINS.filter((s) => s.fx).length >= 5);
  assert.ok(WEAPON_SKINS.filter((s) => s.fx).length >= 5);
  assert.ok(WEAPON_SKINS.some((s) => s.id === 'arma-magma' && s.fx === 'magma'));
});

test('trocar o tema de Natal agenda recarregamento (só nessa chave)', () => {
  assert.ok(natalChangeReloadDelay('natal', 'sim', 'nao') > 0);
  assert.ok(natalChangeReloadDelay('natal', 'nao', 'sim') > 0);
  assert.equal(natalChangeReloadDelay('natal', 'sim', 'sim'), 0);
  assert.equal(natalChangeReloadDelay('sens', 1, 2), 0);
});
