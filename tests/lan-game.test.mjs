// Teste do servidor online (Wi-Fi/LAN): criar sala, entrar, repassar
// posição/tiro, aplicar dano com autoridade, morte, placar e renascimento.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { startLanGame, sanitizeName, clampDamage, pickSpawn } from '../server/lan-game.mjs';

function open(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

// Próxima mensagem do tipo dado (ignora as outras); rejeita em timeout.
function nextType(ws, type, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const onMsg = (raw) => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg.type !== type) return;
      cleanup();
      resolve(msg);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`timeout esperando ${type}`));
    }, timeout);
    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMsg);
    };
    ws.on('message', onMsg);
  });
}

test('helpers do LAN: nome, dano e nascimento', () => {
  assert.equal(sanitizeName('  <Ana> Maria!! '), 'Ana Maria');
  assert.equal(sanitizeName(''), 'JOGADOR');
  assert.equal(sanitizeName('x'.repeat(30)).length, 14);
  assert.equal(clampDamage(30.6), 31);
  assert.equal(clampDamage(9999), 100);
  assert.equal(clampDamage(0), 1);
  assert.equal(clampDamage('abc'), 0);
  const i = pickSpawn([{ x: -120, z: -120 }, { x: 120, z: 120 }]);
  assert.ok(i >= 0 && i < 8);
});

test('online LAN: sala, posição, dano, morte, placar e renascimento', async () => {
  const server = http.createServer((req, res) => { res.end('ok'); });
  const game = startLanGame(server, { respawnMs: 250, bots: false });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const url = `ws://127.0.0.1:${port}/ws`;
  const clients = [];

  try {
    const host = await open(url);
    clients.push(host);
    const pCreated = nextType(host, 'created');
    host.send(JSON.stringify({ type: 'create', name: 'Host' }));
    const created = await pCreated;
    assert.match(created.code, /^[A-Z2-9]{5}$/);
    assert.ok(created.spawn && Number.isFinite(created.spawn.x));
    assert.equal(created.isHost, true);
    assert.equal(created.started, false);
    const hostId = created.id;

    const guest = await open(url);
    clients.push(guest);
    const pJoined = nextType(guest, 'joined');
    const pPeerJoined = nextType(host, 'player-joined');
    guest.send(JSON.stringify({ type: 'join', code: created.code, name: 'Convidado' }));
    const joined = await pJoined;
    const peer = await pPeerJoined;
    assert.equal(joined.players.length, 2);
    assert.equal(joined.isHost, false);
    assert.equal(joined.started, false);
    assert.equal(peer.player.name, 'Convidado');
    const guestId = joined.id;
    assert.notEqual(guestId, hostId);

    // Convidado inválido não entra
    const stranger = await open(url);
    clients.push(stranger);
    const pErr = nextType(stranger, 'error');
    stranger.send(JSON.stringify({ type: 'join', code: 'ZZZZZ', name: 'X' }));
    assert.match((await pErr).message, /não encontrada/i);

    // Lobby: antes do host começar, posição do guest não é repassada
    let stateVeio = false;
    const onStateEarly = (raw) => {
      try {
        if (JSON.parse(raw.toString()).type === 'state') stateVeio = true;
      } catch {}
    };
    host.on('message', onStateEarly);
    guest.send(JSON.stringify({
      type: 'state', x: created.spawn.x + 2, y: 0, z: created.spawn.z,
      yaw: 1.2, pitch: 0.1, crouch: false, aim: true, weapon: 2, walking: true
    }));
    // Convidado também não consegue começar a partida
    guest.send(JSON.stringify({ type: 'start' }));
    await new Promise((r) => setTimeout(r, 180));
    host.off('message', onStateEarly);
    assert.equal(stateVeio, false);

    // Host começa: todos recebem match-start
    const pStartHost = nextType(host, 'match-start');
    const pStartGuest = nextType(guest, 'match-start');
    host.send(JSON.stringify({ type: 'start' }));
    await pStartHost;
    await pStartGuest;

    // Guest manda posição; host recebe (e o guest NÃO recebe a própria)
    const pState = nextType(host, 'state');
    guest.send(JSON.stringify({
      type: 'state', x: created.spawn.x + 2, y: 0, z: created.spawn.z,
      yaw: 1.2, pitch: 0.1, crouch: false, aim: true, weapon: 2, walking: true
    }));
    const st = await pState;
    assert.equal(st.id, guestId);
    assert.equal(st.aim, true);
    assert.equal(st.weapon, 2);

    // Host atira e acerta: dano de 40 chega ao guest como hp 60
    // (posições distantes no nascimento: o servidor aceita até 180 m)
    const pDamage = nextType(guest, 'damage');
    host.send(JSON.stringify({ type: 'hit', target: guestId, damage: 40, head: false }));
    const dmg = await pDamage;
    assert.equal(dmg.damage, 40);
    assert.equal(dmg.hp, 60);
    assert.equal(dmg.from, hostId);

    // Tiro do guest aparece para o host com flash/tracer (evento shot)
    const pShot = nextType(host, 'shot');
    guest.send(JSON.stringify({ type: 'shot', from: [0, 1.7, 0], end: [0, 1.7, -30] }));
    const shot = await pShot;
    assert.equal(shot.id, guestId);
    assert.deepEqual(shot.end, [0, 1.7, -30]);

    // Acerto letal: dano gigante é limitado a 100, mata, placar e killfeed
    const pDied = nextType(guest, 'died');
    const pKillfeed = nextType(host, 'killfeed');
    const pScore = nextType(host, 'scoreboard');
    host.send(JSON.stringify({ type: 'hit', target: guestId, damage: 9999, head: true }));
    const died = await pDied;
    assert.equal(died.killerId, hostId);
    assert.equal(died.respawnIn, 0.25);
    const killfeed = await pKillfeed;
    assert.equal(killfeed.text, 'Host eliminou Convidado');
    const score = await pScore;
    const hostScore = score.players.find((p) => p.id === hostId);
    const guestScore = score.players.find((p) => p.id === guestId);
    assert.equal(hostScore.kills, 1);
    assert.equal(guestScore.deaths, 1);
    assert.equal(guestScore.alive, false);

    // Morto não apanha mais: outro hit dele não gera evento de dano
    let damageVeio = false;
    const onDamage = (raw) => {
      try {
        if (JSON.parse(raw.toString()).type === 'damage') damageVeio = true;
      } catch {}
    };
    guest.on('message', onDamage);
    host.send(JSON.stringify({ type: 'hit', target: guestId, damage: 10 }));
    await new Promise((r) => setTimeout(r, 150));
    guest.off('message', onDamage);
    assert.equal(damageVeio, false);

    // Renascimento após o tempo configurado, com spawn válido e vida cheia
    const pRespawn = nextType(guest, 'respawn');
    const respawn = await pRespawn;
    assert.equal(respawn.hp, 100);
    assert.ok(Number.isFinite(respawn.spawn.x) && Number.isFinite(respawn.spawn.z));

    // Guest sai: host é avisado e o placar encolhe
    const pLeft = nextType(host, 'player-left');
    guest.close();
    const left = await pLeft;
    assert.equal(left.id, guestId);
    assert.equal(left.scoreboard.length, 1);
  } finally {
    for (const c of clients) {
      try { c.terminate(); } catch {}
    }
    await game.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('bots preenchem a sala e saem quando humanos entram', async () => {
  const server = http.createServer((req, res) => { res.end('ok'); });
  const game = startLanGame(server, { respawnMs: 250 });
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const url = `ws://127.0.0.1:${port}/ws`;
  const clients = [];
  const joinAs = async (name, code) => {
    const ws = await open(url);
    clients.push(ws);
    const pJoined = nextType(ws, 'joined');
    ws.send(JSON.stringify(
      code ? { type: 'join', code, name } : { type: 'create', name }
    ));
    return { ws, joined: await pJoined };
  };

  try {
    const host = await open(url);
    clients.push(host);
    const pCreated = nextType(host, 'created');
    host.send(JSON.stringify({ type: 'create', name: 'Host' }));
    const created = await pCreated;
    // Sala nasce com 4 no total: host + 3 bots
    assert.equal(created.scoreboard.length, 4);
    assert.equal(created.players.length, 4);
    const botIds = created.players.filter((p) => p.id !== created.id).map((p) => p.id);
    assert.equal(botIds.length, 3);

    // Entra um humano: um bot sai, total continua 4
    const g1 = await joinAs('Amigo1', created.code);
    assert.equal(g1.joined.scoreboard.length, 4);
    assert.ok(g1.joined.scoreboard.some((p) => p.name === 'Amigo1'));

    // Host começa: bots mandam posição (estado) para os humanos
    const pStart = nextType(host, 'match-start');
    host.send(JSON.stringify({ type: 'start' }));
    await pStart;
    const botState = await nextType(host, 'state', 4000);
    assert.ok(botIds.includes(botState.id), `estado deveria ser de bot, veio ${botState.id}`);

    // Chegam mais dois humanos: restam 4 humanos e nenhum bot
    const g2 = await joinAs('Amigo2', created.code);
    const g3 = await joinAs('Amigo3', created.code);
    const names = g3.joined.scoreboard.map((p) => p.name);
    assert.equal(g3.joined.scoreboard.length, 4);
    assert.deepEqual([...names].sort(), ['Amigo1', 'Amigo2', 'Amigo3', 'Host']);
    void g2;
  } finally {
    for (const c of clients) {
      try { c.terminate(); } catch {}
    }
    await game.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
