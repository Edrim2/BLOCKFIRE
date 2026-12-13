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

test('host mantém bots até completar 4 e bot morre/renasce com dano', async () => {
  const client = new WanClient({ action: 'create-wan', name: 'Host' });
  client.id = 'p-host';
  client.players.set('p-host', { id: 'p-host', name: 'Host', kills: 0, deaths: 0, alive: true });

  client._syncBots();
  assert.equal(client.players.size, 4);
  const bots = [...client.players.values()].filter((p) => p.bot);
  assert.equal(bots.length, 3);

  const events = [];
  for (const type of ['player-died', 'killfeed', 'scoreboard']) {
    client.on(type, (m) => events.push({ type, ...m }));
  }
  const bot = bots[0];
  client._applyBotHit(bot.id, 100, 'p-host');
  assert.equal(bot.alive, false);
  assert.equal(client.players.get('p-host').kills, 1);
  assert.equal(bot.deaths, 1);
  assert.ok(events.some((e) => e.type === 'killfeed' && e.text.includes('eliminou')));

  // Entra um humano: um bot sai, total volta a 4
  client.players.set('p-guest', { id: 'p-guest', name: 'Amigo', kills: 0, deaths: 0, alive: true });
  client._syncBots();
  assert.equal(client.players.size, 4);
  assert.equal([...client.players.values()].filter((p) => p.bot).length, 2);

  client.close(); // limpa o timer de renascimento do bot
});

test('partida pela internet termina por abates e a revanche zera o placar', () => {
  const client = new WanClient({ action: 'create-wan', name: 'Host', matchKills: 2 });
  client.id = 'p-host';
  client.players.set('p-host', { id: 'p-host', name: 'Host', kills: 0, deaths: 0, alive: true });
  client.players.set('p-guest', { id: 'p-guest', name: 'Amigo', kills: 0, deaths: 0, alive: true });

  const seen = [];
  for (const type of ['match-end', 'match-reset']) {
    client.on(type, (m) => seen.push({ type, ...m }));
  }

  client._noteDeath('p-guest', 'p-host');
  assert.equal(client._matchEnded, false);
  client._noteDeath('p-guest', 'p-host');
  assert.equal(client._matchEnded, true);
  const end = seen.find((e) => e.type === 'match-end');
  assert.equal(end.winnerId, 'p-host');
  assert.equal(end.players.find((p) => p.id === 'p-host').kills, 2);

  client.rematch();
  const reset = seen.find((e) => e.type === 'match-reset');
  assert.ok(reset, 'revanche deve emitir match-reset');
  assert.ok(reset.spawns['p-host'] && reset.spawns['p-guest']);
  assert.equal(client._matchEnded, false);
  assert.equal(client._matchStarted, false);
  assert.ok([...client.players.values()].every((p) => p.kills === 0 && p.deaths === 0));

  // Chat rápido sai pelo mesmo canal (eco local imediato)
  let chat = null;
  client.on('chat', (m) => { chat = m; });
  client.sendChat('Boa!');
  assert.deepEqual(chat, { id: 'p-host', text: 'Boa!' });
});
