// Fluxo real do online pela internet com um PeerJS falso (em memória):
// host cria a sala, convidado entra, host inicia e ambos precisam entrar na
// partida; posições do host e dos bots precisam chegar ao convidado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WanClient } from '../src/net/wan.js';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

class FakeConn {
  constructor(localId, remoteId) {
    this.peer = remoteId; // peerId do outro lado (como no PeerJS)
    this.localId = localId;
    this.handlers = {};
    this.other = null;
    this.closed = false;
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, ...args) { for (const fn of this.handlers[ev] || []) fn(...args); }
  send(data) {
    if (this.closed) return;
    const copy = JSON.parse(JSON.stringify(data));
    setTimeout(() => this.other?.emit('data', copy), 0);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.other?.emit('close');
  }
}

class FakePeer {
  static registry = new Map();
  constructor(id) {
    this.id = id;
    this.handlers = {};
    FakePeer.registry.set(id, this);
    setTimeout(() => this.emit('open', id), 0);
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, ...args) { for (const fn of this.handlers[ev] || []) fn(...args); }
  connect(remoteId) {
    const remote = FakePeer.registry.get(remoteId);
    const local = new FakeConn(this.id, remoteId);
    if (!remote) {
      setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), 0);
      return local;
    }
    const far = new FakeConn(remoteId, this.id);
    local.other = far;
    far.other = local;
    setTimeout(() => {
      remote.emit('connection', far);
      local.emit('open');
      far.emit('open');
    }, 0);
    return local;
  }
  destroy() { FakePeer.registry.delete(this.id); }
}

test('internet: convidado entra na partida quando o host inicia e vê as posições', async () => {
  FakePeer.registry.clear();
  globalThis.Peer = FakePeer;
  try {
    const host = new WanClient({ action: 'create-wan', name: 'Host' });
    await host.connect();
    const code = host._joined.code;

    const guest = new WanClient({ action: 'join-wan', code, name: 'Amigo' });
    await guest.connect();
    assert.ok(guest._joined, 'convidado recebeu welcome');

    // Host aperta COMEÇAR: os dois precisam receber o início
    const hostStart = [];
    const guestStart = [];
    host.on('match-start', () => hostStart.push(1));
    guest.on('match-start', () => guestStart.push(1));
    host.startMatch();
    await delay(30);
    assert.equal(hostStart.length, 1, 'host começou');
    assert.equal(guestStart.length, 1, 'convidado TAMBÉM começa (bug: ficava no menu)');

    // Host anda: o convidado recebe a posição dele
    const states = [];
    guest.on('state', (m) => states.push(m));
    host.sendState({ x: 33, y: 0, z: -44, yaw: 1, pitch: 0, weapon: 1 });
    await delay(30);
    const mine = states.find((s) => s.id === host.id);
    assert.ok(mine, 'convidado recebeu estado do host');
    assert.equal(mine.x, 33);
    assert.equal(mine.z, -44);

    // Bots do host também se mexem para o convidado
    await delay(250);
    assert.ok(states.some((s) => String(s.id).startsWith('bot')), 'estados dos bots chegaram');

    host.close();
    guest.close();
  } finally {
    delete globalThis.Peer;
  }
});
