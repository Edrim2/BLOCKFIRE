// Valida os 3 mapas do CS: dados finitos, spawns fora das paredes e sites dentro do chão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, MATERIALS, getMap } from '../src/cs-maps.js';
import { planAttack } from '../src/cs-rules.js';

const insideBlock = (map, x, z, pad = 0.6) => map.blocks.some(([bx, bz, sx, , sz, , collide]) => {
  if (collide === false) return false;
  return x + pad > bx - sx / 2 && x - pad < bx + sx / 2 &&
         z + pad > bz - sz / 2 && z - pad < bz + sz / 2;
});

test('existem pelo menos 3 mapas com ids únicos', () => {
  assert.ok(MAPS.length >= 3);
  const ids = MAPS.map(m => m.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(getMap(ids[1]).id, ids[1]);
  assert.equal(getMap('nao-existe').id, MAPS[0].id);
});

for (const map of MAPS) {
  test(`mapa ${map.id}: spawns e sites dentro do chão e fora das paredes`, () => {
    const [gx, gz] = map.ground;
    assert.ok(gx > 80 && gz > 80);

    for (const key of ['tSpawn', 'ctSpawn']) {
      const p = map[key];
      assert.ok(Math.abs(p.x) < gx / 2 - 4, `${key}.x dentro do chão`);
      assert.ok(Math.abs(p.z) < gz / 2 - 4, `${key}.z dentro do chão`);
      assert.equal(insideBlock(map, p.x, p.z), false, `${key} não pode nascer dentro de parede`);
    }

    for (const key of ['A', 'B']) {
      const s = map.sites[key];
      assert.ok(Math.abs(s.x) < gx / 2 - 4);
      assert.ok(Math.abs(s.z) < gz / 2 - 4);
      // O centro do site precisa estar livre para o jogador entrar
      assert.equal(insideBlock(map, s.x, s.z, 1.2), false, `site ${key} livre`);
    }
  });

  test(`mapa ${map.id}: blocos com materiais conhecidos e medidas positivas`, () => {
    assert.ok(map.blocks.length > 15);
    for (const b of map.blocks) {
      assert.equal(b.length >= 6, true);
      const [x, z, sx, h, sz, mat] = b;
      for (const n of [x, z, sx, h, sz]) assert.ok(Number.isFinite(n));
      assert.ok(sx > 0 && h > 0 && sz > 0);
      assert.ok(MATERIALS[mat], `material ${mat} existe`);
    }
  });
}

test('plano de ataque sempre usa os dois sites', () => {
  for (const n of [3, 4, 5]) {
    const p = planAttack(n);
    assert.equal(p.length, n);
    assert.ok(p.includes('A') && p.includes('B'), `${n}: ${p}`);
    assert.ok(p.every(x => x === 'A' || x === 'B'));
  }
});
