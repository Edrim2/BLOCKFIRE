// Exportar/importar projeto do painel DEV: monta, valida e aplica só as
// chaves conhecidas do jogo (nada de fora da lista entra/sai).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECT_KEYS,
  applyProject,
  buildProjectJson,
  collectProject,
  parseProject
} from '../src/devproject.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map
  };
}

test('exporta todas as chaves conhecidas com valores atuais', () => {
  const store = fakeStorage({
    'blockfire-settings': JSON.stringify({ sens: 1.5, volume: 40 }),
    'blockfire-progress-v1': JSON.stringify({ xp: 500, skin: 'gelo' }),
    'blockfire-name': 'Edrim'
  });
  const project = collectProject(store);
  assert.equal(project.app, 'BLOCKFIRE-PROJETO');
  assert.equal(project.data.settings.sens, 1.5);
  assert.equal(project.data.progress.skin, 'gelo');
  assert.equal(project.data.name, 'Edrim');
  assert.equal(project.data.stats, undefined);

  const parsed = parseProject(buildProjectJson(store));
  assert.deepEqual(parsed.data, project.data);
});

test('importar aplica num aparelho novo (outro armazenamento)', () => {
  const from = fakeStorage({
    'blockfire-settings': JSON.stringify({ sens: 2, natal: 'nao' }),
    'blockfire-stats': JSON.stringify({ kills: 42, best: 9, games: 3 })
  });
  const project = parseProject(buildProjectJson(from));
  const to = fakeStorage();
  const applied = applyProject(project, to);
  assert.deepEqual([...applied].sort(), ['settings', 'stats']);
  assert.equal(JSON.parse(to.getItem('blockfire-settings')).natal, 'nao');
  assert.equal(JSON.parse(to.getItem('blockfire-stats')).kills, 42);
});

test('arquivo inválido ou estranho é recusado com mensagem clara', () => {
  assert.throws(() => parseProject('não é json'), /JSON válido/);
  assert.throws(() => parseProject('{"app":"OUTRO","data":{}}'), /não é um projeto/);
  assert.throws(() => parseProject('{"app":"BLOCKFIRE-PROJETO"}'), /campo "data"/);
  assert.throws(
    () => parseProject('{"app":"BLOCKFIRE-PROJETO","data":{"desconhecido":1}}'),
    /nenhuma chave conhecida/
  );
});

test('chaves fora da lista são ignoradas na importação', () => {
  const store = fakeStorage();
  const applied = applyProject(
    { data: { settings: { sens: 1 }, evil: 'x', progress: { xp: 10 } } },
    store
  );
  assert.deepEqual([...applied].sort(), ['progress', 'settings']);
  assert.equal(store.getItem('evil'), null);
  assert.ok(Object.values(PROJECT_KEYS).includes('blockfire-progress-v1'));
});
