// Teste da progressão (nível/XP/skins) — sem navegador, com fallback em memória.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SKINS,
  addXP,
  equipSkin,
  equipWeaponSkin,
  equippedSkin,
  equippedWeaponSkin,
  getProgress,
  isSkinUnlocked,
  levelFromXp,
  resetProgressForTest,
  skinsUnlockedBetween,
  titleForLevel,
  xpForLevel
} from '../src/progression.js';

test('curva de XP: nível 1 começa em 0 e os limiares crescem', () => {
  assert.equal(xpForLevel(1), 0);
  let prev = -1;
  for (let l = 1; l <= 20; l++) {
    const xp = xpForLevel(l);
    assert.ok(xp > prev, `limiar do nível ${l} deve crescer`);
    prev = xp;
    assert.equal(levelFromXp(xp), l);
    assert.equal(levelFromXp(xp - 1), Math.max(1, l - 1));
  }
});

test('títulos por nível', () => {
  assert.equal(titleForLevel(1), 'Recruta');
  assert.equal(titleForLevel(5), 'Caçador');
  assert.equal(titleForLevel(12), 'Lenda');
});

test('progressão nova: nível 1, skin padrão equipada, resto bloqueado', () => {
  resetProgressForTest();
  const p = getProgress();
  assert.equal(p.level, 1);
  assert.equal(p.xp, 0);
  assert.equal(p.title, 'Recruta');
  assert.equal(equippedSkin().id, 'padrao');
  assert.equal(isSkinUnlocked('padrao'), true);
  assert.equal(isSkinUnlocked('natal'), false);
  assert.equal(isSkinUnlocked('lenda'), false);
  assert.equal(isSkinUnlocked('inexistente'), false);
});

test('addXP sobe de nível e reporta skins desbloqueadas no salto', () => {
  resetProgressForTest();
  const r = addXP(xpForLevel(3) + 10); // direto para o nível 3
  assert.equal(r.leveledUp, true);
  assert.equal(r.newLevel, 3);
  assert.deepEqual(r.unlockedSkins.map((s) => s.id), ['natal', 'gelo']);
  assert.equal(isSkinUnlocked('gelo'), true);
  const again = addXP(5);
  assert.equal(again.leveledUp, false);
  assert.deepEqual(again.unlockedSkins, []);
});

test('equipar: bloqueada falha, desbloqueada salva a escolha', () => {
  resetProgressForTest();
  assert.equal(equipSkin('dourado'), false); // nível 5
  assert.equal(equippedSkin().id, 'padrao');
  addXP(xpForLevel(5));
  assert.equal(equipSkin('dourado'), true);
  assert.equal(equippedSkin().id, 'dourado');
  assert.equal(getProgress().skin, 'dourado');
  assert.equal(equipSkin('nao-existe'), false);
});

test('skinsUnlockedBetween respeita o intervalo de níveis', () => {
  assert.deepEqual(skinsUnlockedBetween(1, 1), []);
  assert.deepEqual(skinsUnlockedBetween(2, 5).map((s) => s.id), ['gelo', 'neon', 'dourado']);
  assert.ok(SKINS.every((s) => s.level >= 1 && s.level <= 12));
});

test('skins de arma: bloqueadas por nível e equipáveis ao desbloquear', () => {
  resetProgressForTest();
  assert.equal(equippedWeaponSkin().id, 'arma-padrao');
  assert.equal(equipWeaponSkin('arma-dourada'), false); // nível 6
  const r = addXP(xpForLevel(6));
  assert.ok(r.unlockedWeaponSkins.some((s) => s.id === 'arma-dourada'));
  assert.equal(equipWeaponSkin('arma-dourada'), true);
  assert.equal(equippedWeaponSkin().color, 0xffc94d);
});

test('acessórios: equipar exige nível, efeitos se multiplicam, DEV força', async () => {
  const {
    attachmentMultipliers, debugToggleAttachment, equippedAttachments,
    toggleAttachment
  } = await import('../src/progression.js');
  resetProgressForTest();
  assert.deepEqual(attachmentMultipliers(), { spread: 1, recoil: 1, reload: 1 });
  assert.equal(toggleAttachment('mira'), false); // nível 3 exigido
  assert.equal(equippedAttachments().length, 0);

  addXP(xpForLevel(6)); // libera mira (3), carregador (4) e coronha (6)
  assert.equal(toggleAttachment('mira'), true);
  assert.equal(toggleAttachment('coronha'), true);
  const m = attachmentMultipliers();
  assert.ok(Math.abs(m.spread - 0.85) < 1e-9, `spread ${m.spread}`);
  assert.ok(Math.abs(m.recoil - 0.75) < 1e-9, `recoil ${m.recoil}`);
  assert.equal(toggleAttachment('mira'), false); // desligou
  assert.equal(equippedAttachments().length, 1);

  assert.equal(debugToggleAttachment('supressor'), true); // nível 8, forçado
  assert.ok(equippedAttachments().some((a) => a.id === 'supressor'));
  resetProgressForTest();
});
