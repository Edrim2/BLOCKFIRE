// As versões precisam andar juntas: package.json (build), o GAME_VERSION
// que o botão "verificar atualização" compara e o update.json publicado.
// Se divergirem, o jogo passa a oferecer atualização para ele mesmo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('versão do jogo é a mesma em package.json, settings.js e update.json', () => {
  const pkg = JSON.parse(read('package.json'));
  const update = JSON.parse(read('update.json'));
  const settings = read('src/settings.js');
  const m = settings.match(/GAME_VERSION = '([^']+)'/);
  assert.ok(m, 'GAME_VERSION não encontrada no settings.js');
  assert.equal(m[1], pkg.version);
  assert.equal(update.version, pkg.version);
  assert.match(update.url, /releases\/download\/v[^/]+\/BLOCKFIRE-v[^/]+\.apk$/);
});
