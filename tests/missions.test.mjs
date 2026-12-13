// Missões diárias/semanais: seleção por data, progresso e resgate de XP.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_POOL,
  claimMission,
  claimableCount,
  dayKeyOf,
  getMissions,
  recordMetric,
  resetMissionsForTest,
  weekKeyOf
} from '../src/missions.js';

test('chaves de data: dia e segunda-feira da semana', () => {
  const wed = new Date(2026, 11, 16); // quarta, 16 dez 2026
  assert.equal(dayKeyOf(wed), '2026-12-16');
  assert.equal(weekKeyOf(wed), '2026-12-14'); // segunda
  const sun = new Date(2026, 11, 20);
  assert.equal(weekKeyOf(sun), '2026-12-14');
});

test('todo dia tem 3 diárias e 2 semanais, estáveis no mesmo dia', () => {
  resetMissionsForTest();
  const now = new Date(2026, 11, 16, 12);
  const a = getMissions(now);
  assert.equal(a.daily.length, 3);
  assert.equal(a.weekly.length, 2);
  const b = getMissions(now);
  assert.deepEqual(b.daily.map((m) => m.id), a.daily.map((m) => m.id));
  for (const m of a.daily) assert.ok(DAILY_POOL.some((d) => d.id === m.id));
});

test('progredir completa, resgatar paga uma vez só', () => {
  resetMissionsForTest();
  const now = new Date(2026, 11, 16, 12);
  const { daily } = getMissions(now);
  const target = daily[0];
  assert.equal(claimMission('daily', target.id, now), 0); // nada feito ainda

  const done1 = recordMetric(target.metric, target.goal - 1, now);
  assert.equal(done1.length, 0);
  const done2 = recordMetric(target.metric, 5, now);
  assert.ok(done2.some((d) => d.id === target.id), 'deveria completar');
  assert.equal(claimableCount(now) >= 1, true);

  assert.equal(claimMission('daily', target.id, now), target.xp);
  assert.equal(claimMission('daily', target.id, now), 0); // não paga duas vezes
  const after = getMissions(now).daily.find((m) => m.id === target.id);
  assert.equal(after.claimed, true);
  assert.equal(after.progress, target.goal);
});

test('métrica sem missão hoje não quebra nada', () => {
  resetMissionsForTest();
  const now = new Date(2026, 11, 16, 12);
  assert.deepEqual(recordMetric('metrica-que-nao-existe', 3, now), []);
  assert.deepEqual(recordMetric('kills', 0, now), []);
});

test('virar o dia troca as diárias mas mantém as semanais', () => {
  resetMissionsForTest();
  const day1 = new Date(2026, 11, 14, 10); // segunda
  const week1 = getMissions(day1);
  recordMetric(week1.weekly[0].metric, week1.weekly[0].goal, day1);
  const day2 = new Date(2026, 11, 15, 10); // terça, mesma semana
  const next = getMissions(day2);
  assert.equal(next.weekKey, week1.weekKey);
  const weekly = next.weekly.find((m) => m.id === week1.weekly[0].id);
  assert.equal(weekly.progress, weekly.goal); // progresso semanal preservado
});
