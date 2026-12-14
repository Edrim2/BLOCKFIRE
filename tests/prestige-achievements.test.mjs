// Prestígio (volta ao nível 1 mantendo desbloqueios) e conquistas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addXP,
  canPrestige,
  equipSkin,
  equippedSkin,
  getProgress,
  isSkinUnlocked,
  prestigeUp,
  resetProgressForTest,
  xpForLevel
} from '../src/progression.js';
import {
  getAchievements,
  recordAchievementMetric,
  resetAchievementsForTest,
  syncAchievements,
  unlockedCount
} from '../src/achievements.js';

test('prestígio: só no nível máximo, zera XP e mantém desbloqueios', () => {
  resetProgressForTest();
  assert.equal(canPrestige(), false);
  assert.equal(prestigeUp(), false);

  addXP(xpForLevel(20));
  assert.equal(getProgress().level, 20);
  assert.equal(canPrestige(), true);
  assert.equal(equipSkin('lenda'), true);

  assert.equal(prestigeUp(), true);
  const p = getProgress();
  assert.equal(p.level, 1);
  assert.equal(p.prestige, 1);
  assert.equal(p.bestLevel, 20);
  assert.equal(equippedSkin().id, 'lenda');
  assert.equal(isSkinUnlocked('lenda'), true);
  assert.equal(equipSkin('galaxia'), true); // nível 12 continua liberado
  assert.equal(canPrestige(), false);
});

test('conquistas: evento desbloqueia na meta, nível sincroniza', () => {
  resetProgressForTest();
  resetAchievementsForTest();

  const first = recordAchievementMetric('kills', 1);
  assert.ok(first.some((a) => a.id === 'first-blood'));
  assert.equal(recordAchievementMetric('kills', 1).length, 0); // não desbloqueia de novo

  let list = getAchievements();
  assert.equal(list.find((a) => a.id === 'first-blood').unlocked, true);
  assert.equal(list.find((a) => a.id === 'kills100').progress, 2);

  addXP(xpForLevel(10));
  const synced = syncAchievements();
  assert.ok(synced.some((a) => a.id === 'level10'));
  assert.ok(unlockedCount() >= 2);
});

test('acessórios: um por slot, exige nível, DEV força e prestígio mantém', async () => {
  const {
    ACCESSORIES, debugEquipAccessory, equipAccessory, equippedAccessories
  } = await import('../src/progression.js');
  resetProgressForTest();
  assert.equal(ACCESSORIES.length, 10);
  assert.equal(equipAccessory('capacete'), false); // nível 4
  addXP(xpForLevel(4));
  assert.equal(equipAccessory('capacete'), true);
  assert.equal(equippedAccessories().chapeu, 'capacete');
  assert.equal(equipAccessory('gorro'), true); // troca no mesmo slot
  assert.equal(equippedAccessories().chapeu, 'gorro');
  assert.equal(equipAccessory('gorro'), false); // tocou de novo: tirou
  assert.equal(equippedAccessories().chapeu, null);

  assert.equal(debugEquipAccessory('aureola'), true); // nível 12 forçado
  assert.equal(equippedAccessories().chapeu, 'aureola');
  addXP(xpForLevel(20));
  assert.equal(prestigeUp(), true);
  assert.equal(equippedAccessories().chapeu, 'aureola'); // prestígio mantém
  resetProgressForTest();
});
