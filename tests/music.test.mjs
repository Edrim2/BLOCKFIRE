// Música ambiente: constantes do loop e liga/desliga seguros sem navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_BPM, MUSIC_CHORDS, setMusicEnabled } from '../src/music.js';

test('loop tem 4 acordes (C G Am F) em andamento constante', () => {
  assert.equal(MUSIC_BPM, 112);
  assert.equal(MUSIC_CHORDS.length, 4);
  for (const chord of MUSIC_CHORDS) {
    assert.equal(chord.length, 3);
    for (const freq of chord) assert.ok(freq > 100 && freq < 1000);
  }
});

test('desligar sem áudio criado não quebra', () => {
  assert.doesNotThrow(() => setMusicEnabled(false));
});
