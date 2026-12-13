// Teste do modo online pela internet (partes puras, sem WebRTC de verdade).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WanClient,
  genRoomCode,
  hostPeerIdFor,
  pickFarthestSpawn,
  WAN_SPAWNS
} from '../src/net/wan.js';

test('código da sala WAN tem 6 caracteres sem ambiguidade (sem 0/O/1/I)', () => {
  for (let i = 0; i < 50; i++) {
    const code = genRoomCode();
    assert.equal(code.length, 6, code);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/, code);
    assert.ok(!/[01OI]/.test(code), code);
  }
});

test('id do host na nuvem deriva do código (em maiúsculas)', () => {
  assert.equal(hostPeerIdFor('abc123'), 'blockfire-natal-ABC123');
  assert.equal(hostPeerIdFor('  d86lw9 '), 'blockfire-natal-D86LW9');
});

test('renascimento escolhe o spawn mais longe do ponto informado', () => {
  const far = pickFarthestSpawn(-120, -120);
  assert.ok(WAN_SPAWNS.includes(far));
  assert.notDeepEqual(
    { x: far.x, z: far.z },
    { x: -120, z: -120 }
  );
  const dist = (s) => (s.x + 120) ** 2 + (s.z + 120) ** 2;
  assert.equal(dist(far), Math.max(...WAN_SPAWNS.map(dist)));
});

test('sem a biblioteca PeerJS, conectar falha com mensagem clara (não trava)', async () => {
  delete globalThis.Peer;
  const client = new WanClient({ action: 'create-wan', name: 'Teste' });
  await assert.rejects(client.connect(), /PeerJS/);
});

test('dano recebido pela internet cuida da própria vida e morre/renasce', async () => {
  const client = new WanClient({ action: 'join-wan', code: 'ABC123', name: 'Eu' });
  client.id = 'p-eu';
  client.players.set('p-eu', { id: 'p-eu', name: 'Eu', kills: 0, deaths: 0, alive: true });
  client.players.set('p-outro', { id: 'p-outro', name: 'Outro', kills: 0, deaths: 0, alive: true });

  const events = [];
  for (const type of ['damage', 'died', 'killfeed', 'scoreboard', 'player-died']) {
    client.on(type, (m) => events.push({ type, ...m }));
  }

  client._applyHit('p-outro', 40);
  assert.equal(client.hp, 60);
  assert.equal(client.alive, true);

  client._applyHit('p-outro', 100);
  assert.equal(client.hp, 0);
  assert.equal(client.alive, false);
  assert.ok(events.some((e) => e.type === 'died' && e.respawnIn === 3));
  assert.ok(events.some((e) => e.type === 'killfeed' && /Outro eliminou Eu/.test(e.text)));
  const board = events.findLast((e) => e.type === 'scoreboard')?.players || [];
  assert.equal(board.find((p) => p.id === 'p-outro')?.kills, 1);
  assert.equal(board.find((p) => p.id === 'p-eu')?.deaths, 1);

  // Renascimento após ~3s (o timer usa o tempo real; espera um pouco)
  await new Promise((r) => setTimeout(r, 3200));
  assert.equal(client.alive, true);
  assert.equal(client.hp, 100);
});
