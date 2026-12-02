// Testes do núcleo de regras do modo CS. Rode com: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_MONEY,
  START_MONEY,
  TIMES,
  KILL_REWARD,
  ROUND_REWARD,
  createEconomy,
  lossBonus,
  roundReward,
  canBuy,
  findItem,
  applyDamage,
  defuseDuration,
  beepInterval,
  roundOutcome,
  botAimError,
  botHits,
  planAttack,
  skillOf
} from '../src/cs-rules.js';

test('economia começa com 800 e respeita o teto de 16000', () => {
  const eco = createEconomy();
  assert.equal(eco.money, START_MONEY);
  eco.add(999999);
  assert.equal(eco.money, MAX_MONEY);
});

test('economia não deixa gastar mais do que tem', () => {
  const eco = createEconomy();
  assert.equal(eco.spend(1000), false);
  assert.equal(eco.money, 800);
  assert.equal(eco.spend(800), true);
  assert.equal(eco.money, 0);
});

test('bônus de derrota sobe a cada derrota e para em 3400', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(lossBonus), [1400, 1900, 2400, 2900, 3400, 3400]);
});

test('recompensa de vitória por eliminação, bomba e desarme', () => {
  assert.equal(roundReward('T', 'elim'), ROUND_REWARD.winElimination);
  assert.equal(roundReward('T', 'bomb'), ROUND_REWARD.winBomb);
  assert.equal(roundReward('CT', 'defuse'), ROUND_REWARD.winDefuse);
  assert.equal(roundReward('CT', 'time'), ROUND_REWARD.winTime);
});

test('quem perdeu recebe a escada de derrota, não o prêmio de vitória', () => {
  assert.equal(roundReward('T', 'defuse', 2), 2400);
  assert.equal(roundReward('CT', 'bomb', 3), 2900);
});

test('recompensas de abate seguem o CS', () => {
  assert.equal(KILL_REWARD.rifle, 300);
  assert.equal(KILL_REWARD.smg, 600);
  assert.equal(KILL_REWARD.shotgun, 900);
  assert.equal(KILL_REWARD.sniper, 100);
  assert.equal(KILL_REWARD.knife, 1500);
});

test('loja: preço, repetição e itens únicos', () => {
  const eco = createEconomy(4000);
  const rifle = findItem('rifle');
  assert.equal(canBuy(eco, rifle, {}), true);
  assert.equal(canBuy(eco, rifle, { weapons: new Set(['rifle']) }), false);
  assert.equal(canBuy(eco, findItem('helmet'), { helmet: true }), false);
  assert.equal(canBuy(eco, findItem('kit'), { kit: true }), false);
  assert.equal(canBuy(createEconomy(100), rifle, {}), false);
  assert.equal(canBuy(eco, findItem('flash'), { nades: { flash: 2 } }), false);
});

test('dano no corpo sem colete vai inteiro para a vida', () => {
  const r = applyDamage({ hp: 100, armor: 0 }, 30);
  assert.equal(r.hp, 70);
  assert.equal(r.dead, false);
});

test('colete reduz o dano no corpo e vai gastando', () => {
  const r = applyDamage({ hp: 100, armor: 100 }, 30);
  assert.equal(r.hp, 85);        // metade do dano
  assert.equal(r.armor, 85);     // o colete gasta a outra metade
});

test('capacete protege a cabeça; sem capacete o tiro na cabeça mata', () => {
  const sem = applyDamage({ hp: 100, armor: 0, helmet: false }, 30, { headshot: true });
  assert.equal(sem.dead, true);
  const com = applyDamage({ hp: 100, armor: 100, helmet: true }, 30, { headshot: true });
  assert.equal(com.dead, false);
  assert.ok(com.hp < 100);
});

test('kit de desarme reduz de 10 s para 5 s', () => {
  assert.equal(defuseDuration(false), TIMES.defuse);
  assert.equal(defuseDuration(true), TIMES.defuseKit);
  assert.ok(defuseDuration(true) < defuseDuration(false));
});

test('bipes da bomba aceleram perto do fim', () => {
  const inicio = beepInterval(40);
  const meio = beepInterval(15);
  const fim = beepInterval(2);
  assert.ok(inicio > meio && meio > fim, `${inicio} > ${meio} > ${fim}`);
  assert.ok(fim >= 0.1);
});

test('fim de rodada: eliminação, bomba, desarme e tempo', () => {
  assert.equal(roundOutcome({ tAlive: 3, ctAlive: 0, planted: false, bombT: 40, timeLeft: 50 }), 'T');
  assert.equal(roundOutcome({ tAlive: 0, ctAlive: 0, planted: true, bombT: 20, timeLeft: 50 }), 'T');
  assert.equal(roundOutcome({ tAlive: 0, ctAlive: 3, planted: false, bombT: 40, timeLeft: 50 }), 'CT');
  assert.equal(roundOutcome({ tAlive: 0, ctAlive: 3, planted: true, bombT: 20, timeLeft: 50 }), null);
  assert.equal(roundOutcome({ tAlive: 0, ctAlive: 3, planted: true, bombT: 0, timeLeft: 50 }), 'T');
  assert.equal(roundOutcome({ tAlive: 2, ctAlive: 2, planted: true, bombT: 20, defused: true, timeLeft: 50 }), 'CT');
  assert.equal(roundOutcome({ tAlive: 2, ctAlive: 2, planted: false, bombT: 40, timeLeft: 0 }), 'CT');
});

test('bots mais hábeis erram menos e acertam mais', () => {
  assert.ok(botAimError('insano', 20, false) < botAimError('facil', 20, false));
  assert.ok(botAimError('medio', 20, true) > botAimError('medio', 20, false));
  const roll = 0.5;
  assert.equal(botHits('insano', 10, false, roll), true);
  assert.equal(botHits('facil', 30, true, roll), false);
  assert.ok(skillOf('dificil').reaction < skillOf('medio').reaction);
});

test('plano de ataque divide o time entre A e B', () => {
  const plano = planAttack(4);
  assert.equal(plano.length, 4);
  assert.ok(plano.includes('A'));
  assert.ok(plano.includes('B'));
});
