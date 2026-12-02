// Teste do servidor de sinalização: criar sala, entrar pelo código, trocar
// mensagens, avisar quando o parceiro sai e fechar a sala.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import WebSocket from 'ws';

const require = createRequire(import.meta.url);
const { start } = require('../server/signal.js');

function open(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function next(ws, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout esperando mensagem')), timeout);
    ws.once('message', (raw) => {
      clearTimeout(t);
      resolve(JSON.parse(raw.toString()));
    });
  });
}

test('sinalização: criar, entrar, trocar signal e sair', async () => {
  const { server, wss, port } = await start(0);
  const url = `ws://127.0.0.1:${port}`;
  const clients = [];

  try {
    // Health check do Render
    const health = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(health.status, 200);
    assert.equal(await health.text(), 'BLOCKFIRE signal ok');

    const host = await open(url);
    clients.push(host);

    const pCreated = next(host);
    host.send(JSON.stringify({ type: 'create' }));
    const created = await pCreated;
    assert.equal(created.type, 'created');
    assert.match(created.code, /^[A-Z2-9]{5}$/);

    const guest = await open(url);
    clients.push(guest);

    const pJoined = next(guest);
    const pPeerJoined = next(host);
    guest.send(JSON.stringify({ type: 'join', code: created.code }));
    assert.equal((await pJoined).type, 'joined');
    assert.equal((await pPeerJoined).type, 'peer-joined');

    // Offer/answer/ICE vão e voltam pelo host
    const pSignal = next(guest);
    host.send(JSON.stringify({ type: 'signal', data: { sdp: 'offer-teste' } }));
    const signal = await pSignal;
    assert.equal(signal.type, 'signal');
    assert.equal(signal.data.sdp, 'offer-teste');

    // Guest saindo avisa o host
    const pLeft = next(host);
    guest.close();
    assert.equal((await pLeft).type, 'peer-left');

    // A vaga liberada pode ser usada de novo
    const guest2 = await open(url);
    clients.push(guest2);
    const pJoined2 = next(guest2);
    const pPeer2 = next(host);
    guest2.send(JSON.stringify({ type: 'join', code: created.code }));
    assert.equal((await pJoined2).type, 'joined');
    assert.equal((await pPeer2).type, 'peer-joined');

    // Sala cheia: o terceiro jogador recebe erro
    const guest3 = await open(url);
    clients.push(guest3);
    const pFull = next(guest3);
    guest3.send(JSON.stringify({ type: 'join', code: created.code }));
    const full = await pFull;
    assert.equal(full.type, 'error');
    assert.match(full.message, /cheia/i);

    // Host fechando apaga a sala
    const host2 = await open(url);
    clients.push(host2);
    const pCreated2 = next(host2);
    host2.send(JSON.stringify({ type: 'create' }));
    const code2 = (await pCreated2).code;

    const pClosed = new Promise((resolve) => host2.once('close', resolve));
    host2.close();
    await pClosed;

    const late = await open(url);
    clients.push(late);
    const pLate = next(late);
    late.send(JSON.stringify({ type: 'join', code: code2 }));
    const lateMsg = await pLate;
    assert.equal(lateMsg.type, 'error');
    assert.match(lateMsg.message, /não encontrada|nao encontrada/i);

    // JSON inválido não derruba o servidor
    late.send('isso não é json');
    const pStill = next(late);
    late.send(JSON.stringify({ type: 'join', code: 'ZZZZZ' }));
    assert.equal((await pStill).type, 'error');
  } finally {
    for (const c of clients) {
      try { c.terminate(); } catch {}
    }
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
  }
});
