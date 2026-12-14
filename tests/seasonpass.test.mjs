// Passe de Temporada: faixas por nível de carreira, resgate único por mês
// e pintura exclusiva liberada pelo passe (não pelo nível).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addXP,
  equipWeaponSkin,
  equippedWeaponSkin,
  grantWeaponSkinBonus,
  prestigeUp,
  resetProgressForTest,
  xpForLevel
} from '../src/progression.js';
import {
  SEASON_TIERS,
  careerLevel,
  claimTier,
  getSeasonPass,
  resetSeasonForTest,
  seasonClaimableCount,
  seasonKeyOf
} from '../src/seasonpass.js';

test('faixas sobem de nível e a carreira soma prestígio x20', () => {
  resetProgressForTest();
  resetSeasonForTest();
  assert.equal(careerLevel({ level: 7, prestige: 0 }), 7);
  assert.equal(careerLevel({ level: 3, prestige: 2 }), 43);
  let prev = 0;
  for (const tier of SEASON_TIERS) {
    assert.ok(tier.level > prev);
    prev = tier.level;
  }
  assert.equal(seasonKeyOf(new Date(2026, 11, 14)), '2026-12');
});

test('resgata uma vez, bloqueia antes da meta e libera a pintura do passe', () => {
  resetProgressForTest();
  resetSeasonForTest();
  const now = new Date(2026, 11, 14, 12);
  assert.equal(claimTier(6, now), null); // carreira 1 < 6
  assert.equal(equipWeaponSkin('arma-ceu'), false);

  addXP(xpForLevel(6));
  const reward = claimTier(6, now);
  assert.deepEqual(reward, { xp: 0, weaponSkin: 'arma-ceu' });
  assert.equal(claimTier(6, now), null); // não resgata duas vezes

  assert.equal(grantWeaponSkinBonus('arma-ceu'), true);
  assert.equal(equipWeaponSkin('arma-ceu'), true);
  assert.equal(equippedWeaponSkin().id, 'arma-ceu');

  // Prestígio depois: carreira continua alta e o passe segue resgatável
  addXP(xpForLevel(20));
  assert.equal(prestigeUp(), true);
  assert.ok(careerLevel() >= 21);
  assert.ok(seasonClaimableCount(now) >= 1);
});

test('virada de mês zera os resgates', () => {
  resetProgressForTest();
  resetSeasonForTest();
  addXP(xpForLevel(4));
  const dec = new Date(2026, 11, 10, 12);
  const jan = new Date(2027, 0, 10, 12);
  assert.deepEqual(claimTier(2, dec), { xp: 50, weaponSkin: null });
  assert.equal(getSeasonPass(dec).tiers.find((t) => t.level === 2).claimed, true);
  const janPass = getSeasonPass(jan);
  assert.equal(janPass.month, '2027-01');
  assert.equal(janPass.tiers.find((t) => t.level === 2).claimed, false);
  assert.equal(janPass.tiers.find((t) => t.level === 2).canClaim, true);
});
