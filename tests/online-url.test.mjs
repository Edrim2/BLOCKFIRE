// Teste da montagem da URL do WebSocket do modo online (sem rede de verdade).
import test from 'node:test';
import assert from 'node:assert/strict';
import { OnlineClient } from '../src/net/online.js';

const urlFor = (host) => new OnlineClient({ host }).resolveUrl();

test('IP digitado sem porta ganha a porta 8080 do servidor LAN', () => {
  assert.equal(urlFor('192.168.0.10'), 'ws://192.168.0.10:8080/ws');
  assert.equal(urlFor('192.168.0.10:8080'), 'ws://192.168.0.10:8080/ws');
  assert.equal(urlFor('http://192.168.0.10:8080'), 'ws://192.168.0.10:8080/ws');
  assert.equal(urlFor('http://192.168.0.10'), 'ws://192.168.0.10:8080/ws');
});

test('wss digitado é preservado', () => {
  assert.equal(urlFor('wss://sala.exemplo.com'), 'wss://sala.exemplo.com:8080/ws');
});

test('sem host e sem página web não há URL (APK precisa informar o IP)', () => {
  delete globalThis.location;
  assert.equal(urlFor(''), null);
});

test('no APK (localhost sem porta) não tenta wss://localhost/ws', () => {
  globalThis.location = {
    protocol: 'https:',
    hostname: 'localhost',
    host: 'localhost',
    port: ''
  };
  try {
    assert.equal(urlFor(''), null);
  } finally {
    delete globalThis.location;
  }
});

test('página servida pelo servidor LAN usa o mesmo host:porta', () => {
  globalThis.location = {
    protocol: 'http:',
    hostname: '192.168.18.7',
    host: '192.168.18.7:8080',
    port: '8080'
  };
  try {
    assert.equal(urlFor(''), 'ws://192.168.18.7:8080/ws');
  } finally {
    delete globalThis.location;
  }
});
