// Teste do portão do desenvolvedor: senha guardada como SHA-256,
// a build normal (DEV_MODE=false) não pede nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DEV_MODE, DEV_PASSWORD_HASH, passwordMatches } from '../src/devgate.js';

test('build normal não liga o portão', () => {
  assert.equal(DEV_MODE, false);
});

test('hash guardado é o SHA-256 da senha (nada em texto puro)', () => {
  const expected = createHash('sha256').update('JOMA67').digest('hex');
  assert.equal(DEV_PASSWORD_HASH, expected);
  assert.equal(DEV_PASSWORD_HASH.length, 64);
});

test('confere a senha digitada (certa passa, qualquer outra não)', async () => {
  assert.equal(await passwordMatches('JOMA67'), true);
  assert.equal(await passwordMatches('JOMA68'), false);
  assert.equal(await passwordMatches('joma67'), false);
  assert.equal(await passwordMatches(''), false);
  assert.equal(await passwordMatches('123456'), false);
});
