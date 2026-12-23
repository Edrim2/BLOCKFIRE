// Cliente do modo online pela INTERNET (sem estar no mesmo Wi-Fi).
//
// Sem servidor próprio: usa a nuvem pública do PeerJS (0.peerjs.com) só para
// apresentar os aparelhos (STUN do Google ajuda a atravessar o NAT). Depois
// disso, os dados do jogo vão direto de aparelho para aparelho (WebRTC).
// Quem cria a sala vira o HOST: ele aceita os convidados, repassa as
// mensagens entre eles e distribui os pontos de nascimento. A vida de cada
// jogador é cuidada pelo aparelho dono dela (jogo entre amigos, como na LAN).
//
// A interface é a mesma do OnlineClient (on/connect/createRoom/joinRoom/
// sendState/sendShot/sendHit/close) e os eventos emitidos são os mesmos que
// o servidor LAN manda, para o main.js tratar os dois modos igual.

import { assignTeam, canDamage, sanitizeTeamMode, teamScores } from '../team-rules.js';
import {
  ONLINE_DOM_POINTS, ONLINE_DOM_TICK_S, addDomScores, clampNetDamage, computePointOwners,
  domWinner, hitWithinLimits, shotWithinLimits, withinRate,
  NET_MAX_HITS_PER_SECOND, NET_MIN_SHOT_MS
} from '../dom-online.js';

export const WAN_SPAWNS = [
  { x: -120, z: -120, yaw: 0.8 },
  { x: 120, z: -120, yaw: -0.8 },
  { x: -120, z: 120, yaw: 2.4 },
  { x: 120, z: 120, yaw: -2.4 },
  { x: 0, z: -150, yaw: 0 },
  { x: 0, z: 150, yaw: Math.PI },
  { x: -150, z: 0, yaw: Math.PI / 2 },
  { x: 150, z: 0, yaw: -Math.PI / 2 }
];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_WAN_PLAYERS = 8;
// Bots mantidos pelo host até completar este total (saem quando humanos entram)
export const BOT_TARGET_PLAYERS = 4;
const BOT_NAMES = ['Noel', 'Rena', 'Duende', 'Neve', 'Papai', 'Biscoito', 'Sino', 'Treno'];
const BOT_SKINS = ['padrao', 'natal', 'gelo', 'dourado', 'sombra', 'lenda'];

export function genRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

// O id do aparelho "host" na nuvem do PeerJS deriva do código da sala:
// quem entra conecta neste id para achar a sala pela internet.
export function hostPeerIdFor(code) {
  return `blockfire-natal-${String(code || '').trim().toUpperCase()}`;
}

function sanitizeName(raw) {
  const name = String(raw ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
  return name || 'JOGADOR';
}

function randomId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

// Nascimento mais longe do ponto (x,z) — usado no renascimento após morrer.
export function pickFarthestSpawn(x = 0, z = 0) {
  let best = WAN_SPAWNS[0];
  let bestDist = -Infinity;
  for (const s of WAN_SPAWNS) {
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d > bestDist) { bestDist = d; best = s; }
  }
  return best;
}

// Nascimento mais longe dos jogadores já na sala (quem entra agora).
function pickSpawnFor(players) {
  let best = WAN_SPAWNS[0];
  let bestScore = -Infinity;
  WAN_SPAWNS.forEach((s) => {
    let score = Infinity;
    for (const p of players) {
      const px = Number.isFinite(p.x) ? p.x : s.x;
      const pz = Number.isFinite(p.z) ? p.z : s.z;
      score = Math.min(score, (s.x - px) ** 2 + (s.z - pz) ** 2);
    }
    if (score > bestScore) { bestScore = score; best = s; }
  });
  return best;
}

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' }
];

export class WanClient {
  constructor(opts = {}) {
    this.action = opts.action || 'create-wan';
    this.code = String(opts.code || '').trim().toUpperCase();
    this.name = sanitizeName(opts.name);
    this.isHost = this.action !== 'join-wan';
    this.roomMode = sanitizeTeamMode(opts.mode);
    this.team = null;
    this.id = randomId('p');
    this.handlers = new Map();
    this.players = new Map(); // id -> {id,name,kills,deaths,alive,x,z,conn}
    this.hp = 100;
    this.alive = true;
    this.peer = null;
    this.conn = null; // convidado: conexão com o host
    this.hostConnByPeer = new Map(); // host: peerId do convidado -> conexão
    this._joined = null;
    this._matchStarted = false;
    this._matchEnded = false;
    this._startedAt = 0;
    this.matchKills = opts.settings?.matchKills ?? opts.matchKills ?? 15;
    this.matchMs = opts.settings?.matchMs ?? opts.matchMs ?? 5 * 60 * 1000;
    this.botTarget = opts.settings?.botTarget ?? opts.botTarget ?? BOT_TARGET_PLAYERS;
    this._botTimer = null;
    this._botSeq = 0;
    this._selfX = 0;
    this._selfZ = 0;
    this._pending = null; // {resolve,reject} da conexão atual
    this._closing = false;
    this._respawnTimer = null;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.handlers.get(type)?.delete(fn);
  }

  emit(type, data) {
    for (const fn of this.handlers.get(type) || []) {
      try { fn(data); } catch (err) { console.warn('WAN:', err); }
    }
  }

  _peerCtor() {
    const PeerCtor = globalThis.Peer;
    if (typeof PeerCtor !== 'function') {
      throw new Error(
        'A biblioteca de conexão pela internet (PeerJS) não carregou. Confira sua internet e tente de novo.'
      );
    }
    return PeerCtor;
  }

  _newPeer(id) {
    const PeerCtor = this._peerCtor();
    const peer = new PeerCtor(id, { debug: 0, config: { iceServers: ICE_SERVERS } });
    peer.on('error', (err) => this._onPeerError(err));
    return peer;
  }

  _onPeerError(err) {
    if (!this._pending) return;
    const { reject } = this._pending;
    this._pending = null;
    let msg = 'Não consegui conectar pela internet. Confira sua conexão e tente de novo.';
    if (err?.type === 'peer-unavailable') {
      msg = 'Sala não encontrada pela internet. Confira o código e se o host abriu a sala e continua nela.';
    } else if (err?.type === 'unavailable-id') {
      msg = 'Esse código de sala já está em uso. Crie outra sala.';
    }
    reject(new Error(msg));
  }

  _waitOpen(peer, timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending?.reject === reject) this._pending = null;
        reject(new Error('A conexão pela internet demorou demais. Tente de novo.'));
      }, timeoutMs);
      this._pending = {
        resolve: (v) => { clearTimeout(timer); this._pending = null; resolve(v); },
        reject: (e) => { clearTimeout(timer); this._pending = null; reject(e); }
      };
      peer.on('open', () => this._pending?.resolve(peer.id));
    });
  }

  async connect() {
    if (this._joined) return;
    if (this.isHost) await this._startHost();
    else await this._startGuest();
  }

  // ---- HOST: cria o id da sala na nuvem e aguarda convidados ----
  async _startHost() {
    for (let attempt = 0; attempt < 3; attempt++) {
      this.code = genRoomCode();
      this.peer = this._newPeer(hostPeerIdFor(this.code));
      try {
        await this._waitOpen(this.peer, 15000);
        break;
      } catch (err) {
        try { this.peer.destroy(); } catch { /* ignora */ }
        this.peer = null;
        // Código ocupado: gerar outro e tentar de novo (uma vez ou outra).
        if (attempt === 2 || !/já está em uso/.test(err.message)) throw err;
      }
    }
    this.players.set(this.id, {
      id: this.id, name: this.name, kills: 0, deaths: 0, alive: true,
      x: WAN_SPAWNS[0].x, z: WAN_SPAWNS[0].z
    });
    this.peer.on('connection', (conn) => this._onGuestConnection(conn));
    this._syncBots(); // sala nasce com bots preenchendo até 4 jogadores
    this._botTimer = setInterval(() => this._botTick(), 100);
    this._botTimer?.unref?.();
    const spawn = WAN_SPAWNS[0];
    this._joined = {
      id: this.id,
      code: this.code,
      spawn,
      isHost: true,
      started: false,
      settings: this._roomSettings(),
      players: [...this.players.values()]
        .filter((p) => p.id !== this.id)
        .map((p) => ({ id: p.id, name: p.name, alive: p.alive, skin: p.skin })),
      scoreboard: this._scoreboard()
    };
  }

  _onGuestConnection(conn) {
    this.hostConnByPeer.set(conn.peer, conn);
    let playerId = null;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.kind === 'hello') {
        playerId = this._hostOnHello(conn, msg);
        return;
      }
      if (!playerId) return;
      this._onHostRelay(conn, playerId, msg);
    });
    const cleanup = () => {
      this.hostConnByPeer.delete(conn.peer);
      if (playerId) this._hostOnLeave(playerId);
    };
    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }

  _hostOnHello(conn, msg) {
    const id = typeof msg.from === 'string' && msg.from ? msg.from : randomId('p');
    if (this.players.size >= MAX_WAN_PLAYERS) {
      try { conn.send({ kind: 'full' }); } catch { /* ignora */ }
      return null;
    }
    const name = sanitizeName(msg.name);
    const others = [...this.players.values()];
    const player = {
      id, name, kills: 0, deaths: 0, alive: true, conn, spawn: pickSpawnFor(others),
      team: assignTeam(this.roomMode, others)
    };
    this.players.set(id, player);
    // Ajusta os bots ANTES do welcome: o convidado já recebe a lista certa
    // (quem já estava na sala recebe os avisos de entra/sai dos bots).
    this._syncBots(conn.peer);
    // Inclui a posição atual: sem ela os avatares começavam todos no meio do mapa
    const posOf = (p) => (p.id === this.id
      ? { x: this._selfX, z: this._selfZ }
      : { x: Number(p.x), z: Number(p.z) });
    const joinedPlayers = [...this.players.values()]
      .filter((p) => p.id !== id)
      .map((p) => {
        const pos = posOf(p);
        return {
          id: p.id, name: p.name, alive: p.alive, skin: p.skin, team: p.team || undefined,
          ...(Number.isFinite(pos.x) && Number.isFinite(pos.z) ? { x: pos.x, z: pos.z } : {})
        };
      });
    try {
      conn.send({
        kind: 'welcome',
        yourId: id,
        code: this.code,
        spawn: player.spawn,
        team: player.team || null,
        mode: this.roomMode,
        started: this._matchStarted,
        settings: this._roomSettings(),
        players: joinedPlayers,
        scoreboard: this._scoreboard()
      });
    } catch { /* conexão caiu */ }
    this.emit('player-joined', {
      player: { id, name, team: player.team || undefined },
      scoreboard: this._scoreboard()
    });
    this._hostBroadcast({ kind: 'player-joined', player: { id, name, team: player.team || undefined } }, conn.peer);
    return id;
  }

  _hostOnLeave(playerId) {
    if (!this.players.has(playerId)) return;
    this.players.delete(playerId);
    this.emit('player-left', { id: playerId, scoreboard: this._scoreboard() });
    this._hostBroadcast({ kind: 'player-left', id: playerId });
    this._syncBots(); // repõe um bot no lugar de quem saiu
  }

  _hostBroadcast(msg, exceptPeer = null) {
    for (const [peerId, conn] of this.hostConnByPeer) {
      if (peerId === exceptPeer) continue;
      try { conn.send(msg); } catch { /* conexão caiu */ }
    }
  }

  _connForPlayer(playerId) {
    return this.players.get(playerId)?.conn || null;
  }

  // Host repassa a mensagem de um convidado: aplica na tela dele e
  // encaminha — tiros/posições para todos, dano só para o alvo.
  _onHostRelay(conn, senderId, msg) {
    // Parede de gelo: valida perto do autor, tamanho e recarga (4 s no host)
    if (msg.kind === 'ice') {
      const sender = this.players.get(senderId);
      const now = Date.now();
      if (!sender || now - (sender.lastIceAt || 0) < 4000) return;
      const x = Number(msg.x);
      const z = Number(msg.z);
      const px = senderId === this.id ? this._selfX : sender.x;
      const pz = senderId === this.id ? this._selfZ : sender.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      if (Math.hypot(x - px, z - pz) > 12) return;
      sender.lastIceAt = now;
      const relay = {
        kind: 'ice', from: senderId,
        x: Math.max(-210, Math.min(210, x)),
        z: Math.max(-210, Math.min(210, z)),
        sx: Math.max(0.2, Math.min(6, Number(msg.sx) || 0.4)),
        sz: Math.max(0.2, Math.min(6, Number(msg.sz) || 4.6))
      };
      this._receiveRemote(relay);
      this._hostBroadcast(relay, conn.peer);
      return;
    }

    // Amizade: vai só para o alvo (nunca em broadcast para a sala toda).
    if (msg.kind === 'friend-request' || msg.kind === 'friend-accept' || msg.kind === 'friend-reject') {
      const sender = this.players.get(senderId);
      const forward = {
        ...msg,
        from: senderId,
        fromName: sender?.name || 'Jogador',
        fromCode: String(msg.code || '').toUpperCase().slice(0, 12)
      };
      if (msg.targetId === this.id) {
        this._receiveRemote(forward);
      } else {
        const target = this._connForPlayer(msg.targetId);
        try { target?.send(forward); } catch { /* caiu */ }
      }
      return;
    }
    const sender = this.players.get(senderId);
    if (!sender) return;
    const posOf = (id) => (id === this.id
      ? { x: this._selfX, z: this._selfZ }
      : { x: Number(this.players.get(id)?.x) || 0, z: Number(this.players.get(id)?.z) || 0 });

    // Anti-cheat: o host valida o tiro (origem perto do autor, alcance e taxa)
    if (msg.kind === 'shot') {
      const now = Date.now();
      const rate = withinRate(sender.shotTimes, now, 25, NET_MIN_SHOT_MS);
      if (!rate.ok) return;
      sender.shotTimes = rate.times;
      if (!shotWithinLimits(msg.shotFrom, msg.end, posOf(senderId))) return;
    }

    if (msg.kind === 'hit') {
      const targetPlayer = this.players.get(msg.targetId);
      // Sem fogo amigo quando a sala é por equipes.
      if (!canDamage(sender.team, targetPlayer?.team, this.roomMode)) return;
      // Anti-cheat: dano limitado, alvo existe e está no alcance, taxa limitada
      const damage = clampNetDamage(msg.damage);
      if (!damage) return;
      const now = Date.now();
      const rate = withinRate(sender.hitTimes, now, NET_MAX_HITS_PER_SECOND);
      if (!rate.ok) return;
      sender.hitTimes = rate.times;
      if (!hitWithinLimits(posOf(senderId), posOf(msg.targetId))) return;
      const clean = { ...msg, from: senderId, damage };
      if (msg.targetId === this.id) {
        this._receiveRemote(clean);
      } else if (targetPlayer?.bot) {
        this._applyBotHit(msg.targetId, damage, senderId);
      } else {
        const target = this._connForPlayer(msg.targetId);
        try { target?.send(clean); } catch { /* caiu */ }
      }
      return;
    }
    this._receiveRemote({ ...msg, from: senderId });
    this._hostBroadcast({ ...msg, from: senderId }, conn.peer);
  }

  // ---- CONVIDADO: conecta no id do host e se apresenta ----
  async _startGuest() {
    if (!this.code) throw new Error('Digite o código da sala para entrar pela internet.');
    await this._guestConnect();
  }

  // (Re)conecta como convidado: peer novo, hello com o MESMO id de antes
  // (o host reconhece e mantém o jogador/placar dele na sala).
  async _guestConnect() {
    this.peer = this._newPeer(randomId('bfguest'));
    await this._waitOpen(this.peer, 15000);
    const conn = this.peer.connect(hostPeerIdFor(this.code), { reliable: true });
    this.conn = conn;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending?.reject === reject) this._pending = null;
        reject(new Error(
          'O host não respondeu. Confira o código da sala e se ele continua com o jogo aberto nela.'
        ));
      }, 20000);
      this._pending = {
        resolve: (v) => { clearTimeout(timer); this._pending = null; resolve(v); },
        reject: (e) => { clearTimeout(timer); this._pending = null; reject(e); }
      };
      conn.on('open', () => {
        try {
          conn.send({ kind: 'hello', from: this.id, name: this.name });
        } catch (err) {
          this._pending?.reject(err);
        }
      });
      conn.on('data', (msg) => this._onGuestData(msg));
      conn.on('close', () => {
        if (!this._closing) this.emit('close', {});
      });
      conn.on('error', () => {
        this._pending?.reject(new Error('A conexão com a sala caiu. Tente entrar de novo.'));
      });
    });
  }

  _onGuestData(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.kind === 'welcome') {
      this.id = msg.yourId || this.id;
      if (msg.team) this.team = msg.team;
      if (msg.mode) this.roomMode = sanitizeTeamMode(msg.mode);
      for (const p of msg.players || []) {
        this.players.set(p.id, {
          id: p.id, name: p.name || 'JOGADOR', kills: 0, deaths: 0, alive: p.alive !== false
        });
      }
      this.players.set(this.id, {
        id: this.id, name: this.name, kills: 0, deaths: 0, alive: true
      });
      this._joined = {
        id: this.id,
        code: this.code,
        spawn: msg.spawn || WAN_SPAWNS[0],
        isHost: false,
        started: !!msg.started,
        settings: msg.settings || null,
        players: msg.players || [],
        scoreboard: msg.scoreboard || this._scoreboard()
      };
      this._pending?.resolve(this._joined);
      return;
    }
    if (msg.kind === 'full') {
      this._pending?.reject(new Error('Esta sala está cheia (máx. 8 jogadores).'));
      return;
    }
    this._receiveRemote(msg);
  }

  // Mensagens de outros jogadores (aplicadas igual no host e nos convidados).
  _receiveRemote(msg) {
    const from = msg.from;
    if (msg.kind === 'state') {
      this._ensurePlayer(from);
      const p = this.players.get(from);
      if (p) {
        p.x = Number(msg.state?.x);
        p.z = Number(msg.state?.z);
      }
      this.emit('state', { ...(msg.state || {}), id: from });
    } else if (msg.kind === 'match-start') {
      this._matchStarted = true;
      this.emit('match-start', {});
    } else if (msg.kind === 'match-end') {
      if (!this._matchEnded) {
        this._matchEnded = true;
        this.emit('match-end', {
          winnerId: msg.winnerId ?? null,
          winnerTeam: msg.winnerTeam ?? null,
          players: this._scoreboard()
        });
      }
    } else if (msg.kind === 'match-reset') {
      this._matchStarted = false;
      this._matchEnded = false;
      this.emit('match-reset', { spawns: msg.spawns || {} });
    } else if (msg.kind === 'scoreboard') {
      this.emit('scoreboard', { players: msg.players || [] });
    } else if (msg.kind === 'friend-request' || msg.kind === 'friend-accept' || msg.kind === 'friend-reject') {
      this.emit(msg.kind, {
        from: { id: from, name: msg.fromName || 'Jogador', code: msg.fromCode || '' }
      });
    } else if (msg.kind === 'dom') {
      this._domScores = msg.scores || this._domScores;
      this.emit('dom', { points: msg.points || [], scores: msg.scores || null });
    } else if (msg.kind === 'ice') {
      this.emit('ice', { id: from, x: msg.x, z: msg.z, sx: msg.sx, sz: msg.sz });
    } else if (msg.kind === 'chat') {
      this.emit('chat', { id: from, text: msg.text });
    } else if (msg.kind === 'emote') {
      this.emit('emote', { id: from, emote: msg.emote });
    } else if (msg.kind === 'shot') {
      this.emit('shot', { id: from, from: msg.shotFrom, end: msg.end });
    } else if (msg.kind === 'hit') {
      if (msg.targetId === this.id) this._applyHit(from, msg.damage);
    } else if (msg.kind === 'died') {
      this._noteDeath(msg.victimId, msg.killerId);
    } else if (msg.kind === 'respawned') {
      const p = this.players.get(from);
      if (p) p.alive = true;
      this.emit('player-respawned', { id: from, spawn: msg.spawn });
      this.emit('scoreboard', { players: this._scoreboard() });
    } else if (msg.kind === 'player-joined') {
      const pl = msg.player;
      if (pl?.id && pl.id !== this.id) {
        const known = this._ensurePlayer(pl.id, pl.name);
        if (known && Number.isFinite(Number(pl.x)) && Number.isFinite(Number(pl.z))) {
          known.x = Number(pl.x);
          known.z = Number(pl.z);
        }
        this.emit('player-joined', { player: pl, scoreboard: this._scoreboard() });
      }
    } else if (msg.kind === 'player-left') {
      this.players.delete(msg.id);
      this.emit('player-left', { id: msg.id, scoreboard: this._scoreboard() });
    }
  }

  _ensurePlayer(id, name) {
    if (!id || id === this.id) return this.players.get(id);
    if (!this.players.has(id)) {
      this.players.set(id, {
        id, name: sanitizeName(name), kills: 0, deaths: 0, alive: true
      });
    } else if (name) {
      this.players.get(id).name = sanitizeName(name);
    }
    return this.players.get(id);
  }

  _scoreboard() {
    return [...this.players.values()]
      .map((p) => ({
        id: p.id, name: p.name, kills: p.kills, deaths: p.deaths, alive: p.alive,
        team: p.team || undefined, bot: p.bot || undefined
      }))
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  }

  _nameOf(id) {
    return this.players.get(id)?.name || (id === this.id ? this.name : 'Alguém');
  }

  // Dano recebido: quem tomou o tiro cuida da própria vida (como na LAN
  // quem cuida é o servidor; aqui cada aparelho cuida da sua).
  _applyHit(killerId, rawDamage) {
    if (!this.alive) return;
    const damage = Math.max(1, Math.min(100, Math.round(Number(rawDamage) || 0) || 1));
    this.hp = Math.max(0, this.hp - damage);
    this.emit('damage', { hp: this.hp });
    if (this.hp > 0) return;
    this.alive = false;
    this._noteDeath(this.id, killerId);
    this.emit('died', { respawnIn: 3 });
    this._broadcast({ kind: 'died', from: this.id, victimId: this.id, killerId });
    clearTimeout(this._respawnTimer);
    this._respawnTimer = setTimeout(() => {
      if (this._closing || this.alive) return;
      this.alive = true;
      this.hp = 100;
      const killer = this.players.get(killerId);
      const spawn = pickFarthestSpawn(killer?.x || 0, killer?.z || 0);
      const mine = this.players.get(this.id);
      if (mine) mine.alive = true;
      this.emit('respawn', { spawn });
      this.emit('scoreboard', { players: this._scoreboard() });
      this._broadcast({ kind: 'respawned', from: this.id, spawn });
    }, 3000);
  }

  _noteDeath(victimId, killerId) {
    const victim = victimId === this.id ? this.players.get(this.id) : this._ensurePlayer(victimId);
    if (victim) { victim.alive = false; victim.deaths += 1; }
    if (killerId && killerId !== victimId) {
      const killer = killerId === this.id ? this.players.get(this.id) : this._ensurePlayer(killerId);
      if (killer) killer.kills += 1;
    }
    const scoreboard = this._scoreboard();
    this.emit('player-died', { id: victimId, killerId, scoreboard });
    this.emit('killfeed', {
      text: `${this._nameOf(killerId)} eliminou ${this._nameOf(victimId)}`,
      killerId
    });
    this.emit('scoreboard', { players: scoreboard });
    const killer = killerId ? this.players.get(killerId) : null;
    if (killer && killerId !== victimId && killer.kills >= this.matchKills) {
      this._endMatch(killerId);
    }
  }

  // Fim da partida: por abates (acima) ou por tempo (no tick do host).
  _endMatch(winnerId, forcedTeam = null) {
    if (this._matchEnded) return;
    this._matchEnded = true;
    // Em equipes o vencedor é o time com mais abates no placar final;
    // na dominação vale o time com mais pontos.
    let winnerTeam = forcedTeam;
    if (!winnerTeam && this.roomMode !== 'ffa') {
      const teams = teamScores(this._scoreboard());
      winnerTeam = teams.A.kills === teams.B.kills ? null : teams.A.kills > teams.B.kills ? 'A' : 'B';
    }
    this.emit('match-end', {
      winnerId: winnerId ?? null, winnerTeam,
      domScores: this._domScores || null, players: this._scoreboard()
    });
    if (this.isHost) {
      this._broadcast({ kind: 'match-end', from: this.id, winnerId: winnerId ?? null, winnerTeam });
    }
  }

  _broadcast(msg) {
    if (this.isHost) {
      this._hostBroadcast(msg);
    } else {
      try { this.conn?.send(msg); } catch { /* caiu */ }
    }
  }

  // ---- Bots do host: preenchem a sala até ter gente de verdade ----
  _randomWaypoint() {
    return { x: -170 + Math.random() * 340, z: -170 + Math.random() * 340 };
  }

  _makeBot() {
    const used = new Set([...this.players.values()].map((p) => p.name));
    const id = randomId('bot');
    const name = BOT_NAMES.find((n) => !used.has(n)) || `Bot${this._botSeq}`;
    const spawn = pickSpawnFor([...this.players.values()]);
    const bot = {
      id,
      name,
      kills: 0, deaths: 0, alive: true, bot: true,
      hp: 100,
      x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0,
      skin: BOT_SKINS[this._botSeq++ % BOT_SKINS.length],
      team: assignTeam(this.roomMode, [...this.players.values()]),
      waypoint: this._randomWaypoint(),
      nextShotAt: Date.now() + 2500 + Math.random() * 2500,
      timer: null
    };
    this.players.set(id, bot);
    return bot;
  }

  _removeBot(bot, exceptPeer = null) {
    clearTimeout(bot.timer);
    this.players.delete(bot.id);
    this.emit('player-left', { id: bot.id, scoreboard: this._scoreboard() });
    this._hostBroadcast({ kind: 'player-left', id: bot.id }, exceptPeer);
  }

  _roomSettings() {
    return { matchKills: this.matchKills, matchMs: this.matchMs, botTarget: this.botTarget };
  }

  // Mantém botTarget no total: adiciona bot se faltar gente,
  // remove bot se entrou humano demais. Só roda no host.
  _syncBots(exceptPeer = null) {
    if (!this.isHost) return;
    while (this.players.size < this.botTarget) {
      const bot = this._makeBot();
      this.emit('player-joined', {
        player: { id: bot.id, name: bot.name },
        scoreboard: this._scoreboard()
      });
      this._hostBroadcast({
        kind: 'player-joined',
        player: { id: bot.id, name: bot.name, team: bot.team || undefined, x: bot.x, z: bot.z }
      }, exceptPeer);
    }
    while (this.players.size > this.botTarget) {
      const bot = [...this.players.values()].find((p) => p.bot);
      if (!bot) break;
      this._removeBot(bot, exceptPeer);
    }
  }

  // Um passo dos bots: anda até um ponto aleatório e, com a partida rolando,
  // atira no humano vivo mais perto. Roda só no aparelho do host.
  _botTick() {
    if (!this.isHost || this._closing) return;
    const now = Date.now();
    // Dominação: a cada segundo conta quem segura A/B/C e soma pontos ao time
    if (this.roomMode === 'dom' && this._matchStarted && !this._matchEnded) {
      this._domAcc = (this._domAcc || 0) + 0.1;
      if (this._domAcc >= ONLINE_DOM_TICK_S) {
        this._domAcc -= ONLINE_DOM_TICK_S;
        const list = [...this.players.values()]
          .filter((p) => p.alive)
          .map((p) => ({
            team: p.team,
            x: p.id === this.id ? this._selfX : Number(p.x),
            z: p.id === this.id ? this._selfZ : Number(p.z),
            alive: true
          }));
        const owners = computePointOwners(list);
        this._domScores = this._domScores || { A: 0, B: 0 };
        addDomScores(this._domScores, owners);
        const payload = {
          kind: 'dom',
          points: owners.map((o) => ({ id: o.id, owner: o.owner, x: o.x, z: o.z })),
          scores: this._domScores
        };
        this._receiveRemote(payload);
        this._hostBroadcast(payload);
        const winnerTeam = domWinner(this._domScores);
        if (winnerTeam) this._endMatch(null, winnerTeam);
      }
    }

    // Tempo esgotado: termina com o líder de abates (empate se dois dividem o topo)
    if (this._matchStarted && !this._matchEnded && now - this._startedAt >= this.matchMs) {
      let winnerId = null;
      let best = 0;
      for (const p of this.players.values()) {
        if (p.kills > best) { best = p.kills; winnerId = p.id; }
        else if (p.kills === best && best > 0) winnerId = null;
      }
      this._endMatch(winnerId);
    }
    for (const bot of [...this.players.values()]) {
      if (!bot.bot || !bot.alive) continue;
      const wp = bot.waypoint || (bot.waypoint = this._randomWaypoint());
      const dx = wp.x - bot.x;
      const dz = wp.z - bot.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2) {
        bot.waypoint = this._randomWaypoint();
      } else {
        const step = Math.min(dist, 5.5 * 0.1);
        bot.x += (dx / dist) * step;
        bot.z += (dz / dist) * step;
        bot.yaw = Math.atan2(-dx, -dz);
      }
      let aiming = false;
      if (this._matchStarted && !this._matchEnded) {
        let target = null;
        let best = Infinity;
        for (const o of this.players.values()) {
          if (o.bot || !o.alive) continue;
          const ox = o.id === this.id ? this._selfX : o.x;
          const oz = o.id === this.id ? this._selfZ : o.z;
          const d = Math.hypot(ox - bot.x, oz - bot.z);
          if (d < best) { best = d; target = { player: o, x: ox, z: oz }; }
        }
        // Em equipes o bot só atira em quem é do time adversário.
        if (target && !canDamage(bot.team, target.player.team, this.roomMode)) target = null;
        if (target && best <= 55 && now >= bot.nextShotAt) {
          bot.nextShotAt = now + 900 + Math.random() * 1400;
          bot.yaw = Math.atan2(-(target.x - bot.x), -(target.z - bot.z));
          aiming = true;
          const shot = {
            kind: 'shot', from: bot.id,
            shotFrom: [bot.x, 1.6, bot.z],
            end: [target.x, 1.3, target.z]
          };
          this._receiveRemote(shot);
          this._hostBroadcast(shot);
          const hitChance = best < 20 ? 0.55 : best < 40 ? 0.4 : 0.28;
          if (Math.random() < hitChance) {
            const damage = 6 + Math.floor(Math.random() * 9);
            if (target.player.id === this.id) {
              this._applyHit(bot.id, damage);
            } else {
              try {
                target.player.conn?.send({ kind: 'hit', from: bot.id, targetId: target.player.id, damage, head: false });
              } catch { /* caiu */ }
            }
          }
        }
      }
      const stateMsg = {
        kind: 'state', from: bot.id,
        state: { x: bot.x, y: 0, z: bot.z, yaw: bot.yaw, pitch: 0, crouch: false, aim: aiming, sliding: false, walking: true, weapon: 1, alive: true, skin: bot.skin }
      };
      this._receiveRemote(stateMsg);
      this._hostBroadcast(stateMsg);
    }
  }

  // Dano num bot (quem atira é humano, host ou convidado via relay).
  _applyBotHit(botId, rawDamage, killerId) {
    const bot = this.players.get(botId);
    if (!bot?.bot || !bot.alive) return;
    const damage = Math.max(1, Math.min(100, Math.round(Number(rawDamage) || 0) || 1));
    bot.hp = Math.max(0, bot.hp - damage);
    if (bot.hp > 0) return;
    bot.alive = false;
    this._noteDeath(botId, killerId);
    this._hostBroadcast({ kind: 'died', from: botId, victimId: botId, killerId });
    clearTimeout(bot.timer);
    bot.timer = setTimeout(() => {
      if (this._closing || !this.players.has(botId)) return;
      bot.alive = true;
      bot.hp = 100;
      const killer = this.players.get(killerId);
      const spawn = pickFarthestSpawn(killer?.x || 0, killer?.z || 0);
      bot.x = spawn.x;
      bot.z = spawn.z;
      bot.waypoint = this._randomWaypoint();
      bot.nextShotAt = Date.now() + 2000;
      const msg = { kind: 'respawned', from: botId, spawn };
      this._receiveRemote(msg);
      this._hostBroadcast(msg);
    }, 3000);
  }

  // Reconexão após queda de rede:
  // - convidado: peer novo e hello de novo (mesmo id/código)
  // - host: peer novo com o MESMO código da sala (a sala continua de pé;
  //   os convidados reconectam sozinhos contra o mesmo id)
  async reconnect() {
    try { this.peer?.destroy(); } catch { /* ignora */ }
    this._closing = false;
    if (this.isHost) {
      this.hostConnByPeer.clear();
      this.peer = this._newPeer(hostPeerIdFor(this.code));
      await this._waitOpen(this.peer, 15000);
      this.peer.on('connection', (conn) => this._onGuestConnection(conn));
      return {
        ...this._joined,
        players: [...this.players.values()]
          .filter((p) => p.id !== this.id)
          .map((p) => ({ id: p.id, name: p.name, alive: p.alive, skin: p.skin })),
        scoreboard: this._scoreboard()
      };
    }
    await this._guestConnect();
    return this._joined;
  }

  async createRoom(name, settings) {
    if (name) this.name = sanitizeName(name);
    if (settings && !this._joined) {
      const clamp = (v, min, max, def) => {
        const n = Math.round(Number(v));
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
      };
      this.matchKills = clamp(settings.matchKills, 5, 30, this.matchKills);
      this.matchMs = clamp(settings.matchMs, 60000, 900000, this.matchMs);
      this.botTarget = clamp(settings.botTarget, 0, MAX_WAN_PLAYERS, this.botTarget);
    }
    if (!this._joined) await this._startHost();
    return this._joined;
  }

  async joinRoom(code, name) {
    if (code) this.code = String(code).trim().toUpperCase();
    if (name) this.name = sanitizeName(name);
    if (!this._joined) await this._startGuest();
    return this._joined;
  }

  // Host começa a partida: avisa a si mesmo (via evento) e aos convidados.
  startMatch() {
    if (!this.isHost || this._closing || this._matchStarted || this._matchEnded) return;
    this._matchStarted = true;
    this._startedAt = Date.now();
    if (this._joined) this._joined.started = true;
    this.emit('match-start', {});
    this._broadcast({ kind: 'match-start', from: this.id });
  }

  // Revanche do host: zera placar/vida/posições e volta todo mundo ao lobby.
  rematch() {
    if (!this.isHost || this._closing || !this._matchEnded) return;
    this._matchEnded = false;
    this._matchStarted = false;
    this._startedAt = 0;
    const spawns = {};
    const assigned = [];
    for (const p of this.players.values()) {
      clearTimeout(p.timer);
      p.kills = 0;
      p.deaths = 0;
      p.alive = true;
      if (p.bot) p.hp = 100;
      const spawn = pickSpawnFor(assigned);
      p.x = spawn.x;
      p.z = spawn.z;
      p.yaw = spawn.yaw || 0;
      if (p.id === this.id) { this._selfX = spawn.x; this._selfZ = spawn.z; }
      if (p.bot) {
        p.waypoint = this._randomWaypoint();
        p.nextShotAt = Date.now() + 2000;
      }
      assigned.push(p);
      spawns[p.id] = { x: spawn.x, z: spawn.z, yaw: spawn.yaw || 0 };
    }
    const board = this._scoreboard();
    this.emit('scoreboard', { players: board });
    this._broadcast({ kind: 'scoreboard', from: this.id, players: board });
    this.emit('match-reset', { spawns });
    this._broadcast({ kind: 'match-reset', from: this.id, spawns });
  }

  // Amizade: pedido para um jogador ou resposta (aceitar/recusar).
  sendFriendRequest(targetId, name, code) {
    this._broadcast({ kind: 'friend-request', from: this.id, targetId, name, code });
  }

  sendFriendResponse(targetId, accepted, name, code) {
    this._broadcast({
      kind: accepted ? 'friend-accept' : 'friend-reject',
      from: this.id,
      targetId,
      name,
      code
    });
  }

  // Parede de gelo criada: os outros jogadores veem a mesma parede.
  sendIce(x, z, sx, sz) {
    this._broadcast({ kind: 'ice', from: this.id, x, z, sx, sz });
  }

  // Emote físico (acenar/dançar/pular/joia/apontar/sentar): os outros animam.
  sendEmote(emote) {
    if (!['wave', 'dance', 'jump', 'thumb', 'point', 'sit'].includes(emote)) return;
    this.emit('emote', { id: this.id, emote });
    this._broadcast({ kind: 'emote', from: this.id, emote });
  }

  // Chat rápido: frase curta pré-pronta (eco local + repasse pela rede).
  sendChat(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!clean) return;
    this.emit('chat', { id: this.id, text: clean });
    this._broadcast({ kind: 'chat', from: this.id, text: clean });
  }

  sendState(state) {
    this._selfX = Number(state?.x) || 0;
    this._selfZ = Number(state?.z) || 0;
    this._broadcast({ kind: 'state', from: this.id, state: { ...state, alive: this.alive } });
  }

  sendShot(from, end) {
    this._broadcast({ kind: 'shot', from: this.id, shotFrom: from, end });
  }

  sendHit(targetId, damage, head) {
    const msg = { kind: 'hit', from: this.id, targetId, damage, head: !!head };
    // Sem fogo amigo nas salas por equipes (vale para o host também)
    if (!canDamage(this.team, this.players.get(targetId)?.team, this.roomMode)) return;
    if (this.isHost) {
      if (targetId === this.id) { this._applyHit(this.id, damage); return; }
      if (this.players.get(targetId)?.bot) { this._applyBotHit(targetId, damage, this.id); return; }
      try { this._connForPlayer(targetId)?.send(msg); } catch { /* caiu */ }
    } else {
      try { this.conn?.send(msg); } catch { /* caiu */ }
    }
  }

  close() {
    this._closing = true;
    clearTimeout(this._respawnTimer);
    clearInterval(this._botTimer);
    this._botTimer = null;
    for (const p of this.players.values()) clearTimeout(p.timer);
    try { this.conn?.close(); } catch { /* ignora */ }
    for (const conn of this.hostConnByPeer.values()) {
      try { conn.close(); } catch { /* ignora */ }
    }
    try { this.peer?.destroy(); } catch { /* ignora */ }
    this.conn = null;
    this.peer = null;
  }
}
