// Emotes online: a mesma lista de emotes válidos precisa valer no cliente
// (LAN e internet) e no servidor LAN, e os avatares remotos precisam saber
// animar cada um.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const EMOTES = ['wave', 'dance', 'jump', 'thumb', 'point', 'sit'];

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('emotes novos: cliente LAN valida e envia', () => {
  const src = read('src/net/online.js');
  const list = src.match(/sendEmote\(emote\) \{\s*if \(\[([^\]]+)\]\.includes\(emote\)\)/);
  assert.ok(list, 'sendEmote com lista de emotes');
  for (const e of EMOTES) assert.ok(list[1].includes(`'${e}'`), `online.js aceita ${e}`);
});

test('emotes novos: internet (host) valida', () => {
  const src = read('src/net/wan.js');
  const list = src.match(/sendEmote\(emote\) \{\s*if \(!\[([^\]]+)\]\.includes\(emote\)\) return;/);
  assert.ok(list, 'sendEmote do wan com lista');
  for (const e of EMOTES) assert.ok(list[1].includes(`'${e}'`), `wan.js aceita ${e}`);
});

test('emotes novos: servidor LAN valida', () => {
  const src = read('server/lan-game.mjs');
  const list = src.match(/msg\.type === 'emote'\) \{\s*const emote = \[([^\]]+)\]\.includes\(msg\.emote\)/);
  assert.ok(list, 'servidor com lista de emotes');
  for (const e of EMOTES) assert.ok(list[1].includes(`'${e}'`), `servidor aceita ${e}`);
});

test('emotes novos: avatar remoto anima cada um', () => {
  const src = read('src/net/remote-players.js');
  for (const e of EMOTES) {
    assert.ok(src.includes(`a.emote === '${e}'`), `remote-players anima ${e}`);
  }
});
