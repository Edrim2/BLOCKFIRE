// Servidor do modo online do BLOCKFIRE (Wi-Fi local / LAN).
//
// Diferente do signal.js (que só apresenta dois jogadores por WebRTC), este
// servidor mantém a partida: salas com código, posição dos jogadores
// (repassada a 30 Hz no máximo), vida, abates/mortes e renascimento.
// Ele roda junto do servidor web (tools/serve.mjs) no endereço ws://<host>/ws,
// então o host só precisa rodar `npm run lan` e os outros aparelhos abrem o
// endereço mostrado no navegador, na mesma rede Wi-Fi.
//
// É um jogo entre amigos na mesma rede: a confiança é a da LAN. Ainda assim,
// o servidor valida nomes, limites de posição, dano (1–100), distância do
// tiro e taxa de disparos/acerto para um cliente bugado não derrubar a sala.

import { WebSocketServer } from 'ws';
import { ACCESSORIES, SKIN_IDS } from '../src/progression.js';
import { TEAM_SPAWN_SIDES, assignTeam, canDamage, sanitizeTeamMode, teamScores } from '../src/team-rules.js';
import {
  ONLINE_DOM_POINTS, ONLINE_DOM_TICK_S, addDomScores, computePointOwners, domWinner
} from '../src/dom-online.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const MAX_PLAYERS = 8;
// Bots preenchem a sala até este total (saem quando humanos entram)
export const BOT_TARGET_PLAYERS = 4;
const BOT_NAMES = ['Noel', 'Rena', 'Duende', 'Neve', 'Papai', 'Biscoito', 'Sino', 'Treno'];
const BOT_SKINS = ['padrao', 'natal', 'gelo', 'dourado', 'sombra', 'lenda'];
export const MAX_HITS_PER_SECOND = 30;
export const MAX_SHOT_RANGE = 180;

// Pontos de nascimento espalhados pelo mapa 400×400 (longe das ruas centrais).
export const SPAWNS = [
  { x: -120, z: -120, yaw: 0.8 },
  { x: 120, z: -120, yaw: -0.8 },
  { x: -120, z: 120, yaw: 2.4 },
  { x: 120, z: 120, yaw: -2.4 },
  { x: 0, z: -150, yaw: 0 },
  { x: 0, z: 150, yaw: Math.PI },
  { x: -150, z: 0, yaw: Math.PI / 2 },
  { x: 150, z: 0, yaw: -Math.PI / 2 }
];

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_XZ = 210;
const MAX_Y = 60;

export function sanitizeName(raw) {
  const name = String(raw ?? '')
    .replace(/[^\p{L}\p{N} _.-]/gu, '')
    .trim()
    .slice(0, 14);
  return name || 'JOGADOR';
}

export function clampDamage(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(1, Math.min(100, Math.round(n)));
}

// Escolhe o nascimento mais longe dos jogadores vivos (mais justo p/ entrar).
export function pickSpawn(players) {
  let best = 0;
  let bestScore = -Infinity;
  SPAWNS.forEach((s, i) => {
    let score = Infinity;
    for (const p of players) {
      const px = Number.isFinite(p.x) ? p.x : s.x;
      const pz = Number.isFinite(p.z) ? p.z : s.z;
      score = Math.min(score, Math.hypot(s.x - px, s.z - pz));
    }
    if (!Number.isFinite(score)) score = 0;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

function finiteClamp(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function wrapAngle(a) {
  let r = Number(a);
  if (!Number.isFinite(r)) return 0;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function vec3(raw, fallback) {
  if (!Array.isArray(raw) || raw.length < 3) return fallback;
  return [
    finiteClamp(raw[0], -MAX_XZ, MAX_XZ, fallback[0]),
    finiteClamp(raw[1], -5, MAX_Y, fallback[1]),
    finiteClamp(raw[2], -MAX_XZ, MAX_XZ, fallback[2])
  ];
}

// Valida os acessórios vindos no estado do jogador (só ids conhecidos/slot certo).
export function sanitizeAccessories(raw) {
  const out = { chapeu: null, rosto: null, costas: null };
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of ['chapeu', 'rosto', 'costas']) {
    const def = ACCESSORIES.find((a) => a.id === raw[slot] && a.slot === slot);
    if (def) out[slot] = def.id;
  }
  return out;
}

// Valida as configurações de sala escolhidas pelo host ao criar.
export function sanitizeRoomSettings(raw, fallback = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const num = (v, min, max, def) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
  };
  return {
    matchKills: num(src.matchKills, 5, 30, fallback.matchKills ?? 15),
    matchMs: num(src.matchMs, 60000, 900000, fallback.matchMs ?? 5 * 60 * 1000),
    botTarget: num(src.botTarget, 0, MAX_PLAYERS, fallback.botTarget ?? BOT_TARGET_PLAYERS)
  };
}

// Liga o jogo online num servidor HTTP já existente (caminho /ws).
// Retorna { wss, rooms, close } — close limpa timers e encerra tudo.
export function startLanGame(server, opts = {}) {
  const respawnMs = opts.respawnMs ?? 3000;
  const matchKills = opts.matchKills ?? 15;
  const matchMs = opts.matchMs ?? 5 * 60 * 1000;
  const botsEnabled = opts.bots !== false;
  const botTarget = opts.botTarget ?? BOT_TARGET_PLAYERS;
  const wss = new WebSocketServer({
    server,
    path: opts.path || '/ws',
    maxPayload: 32 * 1024
  });
  const rooms = new Map(); // código -> { code, players: Map<id, player> }
  let nextId = 1;

  const send = (ws, obj) => {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  };

  const makeCode = () => {
    let code;
    do {
      code = '';
      for (let i = 0; i < 5; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
    } while (rooms.has(code));
    return code;
  };

  const publicPlayer = (p) => ({
    id: p.id,
    name: p.name,
    x: p.x, y: p.y, z: p.z,
    yaw: p.yaw, pitch: p.pitch,
    crouch: p.crouch, aim: p.aim, sliding: p.sliding,
    weapon: p.weapon, alive: p.alive, skin: p.skin || undefined,
    accessories: p.accessories || undefined, team: p.team || undefined,
    bot: p.bot || undefined
  });

  const scoreboard = (room) => [...room.players.values()]
    .map((p) => ({
      id: p.id, name: p.name, kills: p.kills, deaths: p.deaths, alive: p.alive,
      team: p.team || undefined, bot: p.bot || undefined
    }))
    .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

  const broadcast = (room, obj, exceptId = null) => {
    for (const p of room.players.values()) {
      if (p.id === exceptId) continue;
      send(p.ws, obj);
    }
  };

  const roomOf = (ws) => (ws._bfRoom ? rooms.get(ws._bfRoom) : null);

  function addPlayer(ws, room, name) {
    const others = [...room.players.values()];
    // Em equipes, o time do jogador é o lado com menos gente e ele nasce
    // no ponto mais perto do lado do próprio time; no ffa continua o sorteio.
    const team = assignTeam(room.mode, others);
    let spawnIndex;
    if (team) {
      const side = TEAM_SPAWN_SIDES[team];
      spawnIndex = SPAWNS.reduce((best, s, i) => {
        const d = (s.x - side.x) ** 2 + (s.z - side.z) ** 2;
        const bs = SPAWNS[best];
        return d < (bs.x - side.x) ** 2 + (bs.z - side.z) ** 2 ? i : best;
      }, 0);
    } else {
      spawnIndex = pickSpawn(others);
    }
    const spawn = SPAWNS[spawnIndex];
    const player = {
      id: nextId++,
      name,
      team,
      ws,
      x: spawn.x, y: 0, z: spawn.z,
      yaw: spawn.yaw, pitch: 0,
      crouch: false, aim: false, sliding: false, weapon: 1,
      hp: 100, alive: true, kills: 0, deaths: 0, skin: null, accessories: null,
      spawnIndex, hitTimes: [], lastStateAt: 0, lastShotAt: 0,
      respawnTimer: null
    };
    room.players.set(player.id, player);
    ws._bfRoom = room.code;
    ws._bfPlayerId = player.id;
    return { player, spawn: { ...spawn, index: spawnIndex } };
  }

  const randomWaypoint = () => ({
    x: -170 + Math.random() * 340,
    z: -170 + Math.random() * 340
  });

  // Bot da sala: jogador simulado pelo servidor (sem WebSocket). Anda até
  // pontos aleatórios, atira nos humanos próximos e pode ser abatido —
  // serve para treinar/testar online sozinho. Sai quando humanos entram.
  function addBot(room) {
    const used = new Set([...room.players.values()].map((p) => p.name));
    const id = nextId++;
    const name = BOT_NAMES.find((n) => !used.has(n)) || `Bot${id}`;
    const others = [...room.players.values()];
    const spawnIndex = pickSpawn(others);
    const spawn = SPAWNS[spawnIndex];
    const bot = {
      id,
      name,
      team: assignTeam(room.mode, others),
      ws: null,
      bot: true,
      x: spawn.x, y: 0, z: spawn.z,
      yaw: spawn.yaw, pitch: 0,
      crouch: false, aim: false, sliding: false, weapon: 1,
      hp: 100, alive: true, kills: 0, deaths: 0,
      skin: BOT_SKINS[id % BOT_SKINS.length],
      spawnIndex, hitTimes: [], lastStateAt: 0, lastShotAt: 0,
      respawnTimer: null,
      waypoint: randomWaypoint(),
      nextShotAt: Date.now() + 2500 + Math.random() * 2500
    };
    room.players.set(bot.id, bot);
    return bot;
  }

  // Mantém o total de jogadores em botTarget: adiciona bots se faltar
  // gente, remove bots se entraram humanos demais.
  function syncBots(room, announce = true) {
    if (!botsEnabled) return;
    const target = Math.min(room.settings?.botTarget ?? botTarget, MAX_PLAYERS);
    while (room.players.size < target) {
      const bot = addBot(room);
      if (announce) {
        broadcast(room, { type: 'player-joined', player: publicPlayer(bot), scoreboard: scoreboard(room) });
      }
    }
    while (room.players.size > target) {
      const bot = [...room.players.values()].find((p) => p.bot);
      if (!bot) break;
      if (bot.respawnTimer) clearTimeout(bot.respawnTimer);
      room.players.delete(bot.id);
      if (announce) {
        broadcast(room, { type: 'player-left', id: bot.id, scoreboard: scoreboard(room) });
      }
    }
  }

  // Movimento e tiros dos bots (10x por segundo, salas com bots).
  const botTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      // Dominação: a cada segundo conta quem segura A/B/C e soma pontos ao time
      if (room.mode === 'dom' && room.started && !room.ended) {
        room.domAcc = (room.domAcc || 0) + 0.1;
        if (room.domAcc >= ONLINE_DOM_TICK_S) {
          room.domAcc -= ONLINE_DOM_TICK_S;
          const players = [...room.players.values()]
            .filter((p) => p.alive)
            .map((p) => ({ team: p.team, x: p.x, z: p.z, alive: true }));
          const owners = computePointOwners(players);
          room.domScores = room.domScores || { A: 0, B: 0 };
          addDomScores(room.domScores, owners);
          broadcast(room, {
            type: 'dom',
            points: owners.map((o) => ({ id: o.id, owner: o.owner, x: o.x, z: o.z })),
            scores: room.domScores
          });
          const winnerTeam = domWinner(room.domScores);
          if (winnerTeam) {
            endMatch(room, null, winnerTeam);
            continue;
          }
        }
      }

      // Tempo esgotado: termina com o líder de abates (empate se dois dividem o topo)
      if (room.started && !room.ended && now - room.startedAt >= (room.settings?.matchMs ?? matchMs)) {
        let winnerId = null;
        let best = 0;
        for (const p of room.players.values()) {
          if (p.kills > best) { best = p.kills; winnerId = p.id; }
          else if (p.kills === best && best > 0) winnerId = null;
        }
        endMatch(room, winnerId);
      }
      for (const p of [...room.players.values()]) {
        if (!p.bot || !p.alive) continue;
        const wp = p.waypoint || (p.waypoint = randomWaypoint());
        const dx = wp.x - p.x;
        const dz = wp.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2) {
          p.waypoint = randomWaypoint();
        } else {
          const step = Math.min(dist, 5.5 * 0.1);
          p.x += (dx / dist) * step;
          p.z += (dz / dist) * step;
          p.yaw = Math.atan2(-dx, -dz);
        }
        p.aim = false;
        broadcast(room, { type: 'state', ...publicPlayer(p) });
        if (!room.started || room.ended) continue;
        // Ataca o humano vivo mais perto (com chance de acertar por distância)
        let target = null;
        let best = Infinity;
        for (const o of room.players.values()) {
          if (o.bot || !o.alive) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
          if (d < best) { best = d; target = o; }
        }
        if (target && best <= 55 && now >= p.nextShotAt) {
          p.nextShotAt = now + 900 + Math.random() * 1400;
          p.yaw = Math.atan2(-(target.x - p.x), -(target.z - p.z));
          p.aim = true;
          broadcast(room, {
            type: 'shot', id: p.id,
            from: [p.x, p.y + 1.6, p.z],
            end: [target.x, target.y + 1.3, target.z],
            weapon: p.weapon
          });
          const hitChance = best < 20 ? 0.55 : best < 40 ? 0.4 : 0.28;
          if (Math.random() < hitChance) {
            handleHit(room, p, { target: target.id, damage: 6 + Math.floor(Math.random() * 9), head: false });
          }
          broadcast(room, { type: 'state', ...publicPlayer(p) });
        }
      }
    }
  }, 100);
  botTimer.unref?.();

  // Fim da partida: avisa todo mundo com o placar final (sem renascer mais)
  function endMatch(room, winnerId, forcedTeam = null) {
    if (room.ended) return;
    room.ended = true;
    // Em equipes o vencedor é o time com mais abates no placar final;
    // na dominação vale o time com mais pontos.
    let winnerTeam = forcedTeam;
    if (!winnerTeam && room.mode !== 'ffa') {
      const teams = teamScores(scoreboard(room));
      winnerTeam = teams.A.kills === teams.B.kills ? null : teams.A.kills > teams.B.kills ? 'A' : 'B';
    }
    broadcast(room, {
      type: 'match-end', winnerId: winnerId ?? null, winnerTeam,
      domScores: room.domScores || null,
      players: scoreboard(room)
    });
  }

  function respawn(room, player) {
    if (!room.players.has(player.id)) return;
    const spawnIndex = pickSpawn([...room.players.values()].filter((p) => p.id !== player.id));
    const spawn = SPAWNS[spawnIndex];
    player.spawnIndex = spawnIndex;
    player.x = spawn.x; player.y = 0; player.z = spawn.z;
    player.yaw = spawn.yaw; player.pitch = 0;
    player.hp = 100;
    player.alive = true;
    send(player.ws, { type: 'respawn', spawn: { ...spawn, index: spawnIndex }, hp: 100 });
    broadcast(room, { type: 'player-respawned', id: player.id, spawn: { ...spawn, index: spawnIndex } }, player.id);
  }

  function handleHit(room, attacker, msg) {
    const target = room.players.get(Number(msg.target));
    if (!target || target.id === attacker.id) return;
    // Em equipes não há fogo amigo: o tiro no companheiro é ignorado.
    if (!canDamage(attacker.team, target.team, room.mode)) return;
    if (!attacker.alive || !target.alive) return;

    const damage = clampDamage(msg.damage);
    if (!damage) return;

    // Limite de acertos por segundo (espingarda gera vários de uma vez)
    const now = Date.now();
    attacker.hitTimes = attacker.hitTimes.filter((t) => now - t < 1000);
    if (attacker.hitTimes.length >= MAX_HITS_PER_SECOND) return;
    attacker.hitTimes.push(now);

    // Tiro impossível: muito longe (a maior arma alcança 150 m)
    const dist = Math.hypot(attacker.x - target.x, attacker.y - target.y, attacker.z - target.z);
    if (dist > MAX_SHOT_RANGE) return;

    target.hp = Math.max(0, target.hp - damage);
    const head = !!msg.head;
    send(target.ws, { type: 'damage', hp: target.hp, damage, head, from: attacker.id });
    if (target.hp > 0) return;

    target.alive = false;
    target.deaths++;
    attacker.kills++;
    send(target.ws, { type: 'died', killerId: attacker.id, respawnIn: respawnMs / 1000 });
    broadcast(room, { type: 'player-died', id: target.id, killerId: attacker.id }, target.id);
    broadcast(room, {
      type: 'killfeed',
      killerId: attacker.id,
      victimId: target.id,
      text: `${attacker.name} eliminou ${target.name}`
    });
    broadcast(room, { type: 'scoreboard', players: scoreboard(room) });

    // Objetivo da partida: chegou ao limite de abates, a partida acaba
    // (na dominação o fim é pelos pontos, não pelos abates)
    if (room.mode !== 'dom' && attacker.kills >= (room.settings?.matchKills ?? matchKills)) {
      endMatch(room, attacker.id);
      return;
    }

    if (target.respawnTimer) clearTimeout(target.respawnTimer);
    target.respawnTimer = setTimeout(() => respawn(room, target), respawnMs);
    target.respawnTimer.unref?.();
  }

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'create') {
        if (ws._bfRoom) return send(ws, { type: 'error', message: 'Você já está em uma sala.' });
        const code = makeCode();
        const room = {
          code, players: new Map(), hostId: null, started: false, ended: false, startedAt: 0,
          mode: sanitizeTeamMode(msg.mode),
          settings: sanitizeRoomSettings(msg.settings, { matchKills, matchMs, botTarget })
        };
        rooms.set(code, room);
        const { player, spawn } = addPlayer(ws, room, sanitizeName(msg.name));
        room.hostId = player.id;
        syncBots(room, false); // sala nasce com bots; o host já os vê no placar
        send(ws, {
          type: 'created', code, id: player.id, spawn, team: player.team || null,
          isHost: true, started: false, mode: room.mode, settings: room.settings,
          players: [...room.players.values()].map(publicPlayer),
          scoreboard: scoreboard(room)
        });
        return;
      }

      if (msg.type === 'join') {
        if (ws._bfRoom) return send(ws, { type: 'error', message: 'Você já está em uma sala.' });
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) return send(ws, { type: 'error', message: 'Sala não encontrada. Confira o código.' });
        if (room.players.size >= MAX_PLAYERS) {
          return send(ws, { type: 'error', message: 'Essa sala já está cheia (máx. 8 jogadores).' });
        }
        const { player, spawn } = addPlayer(ws, room, sanitizeName(msg.name));
        syncBots(room); // humano entrou: bot excedente sai antes da resposta
        send(ws, {
          type: 'joined', code, id: player.id, spawn, team: player.team || null,
          isHost: player.id === room.hostId, started: room.started, mode: room.mode,
          settings: room.settings,
          players: [...room.players.values()].map(publicPlayer),
          scoreboard: scoreboard(room)
        });
        broadcast(room, { type: 'player-joined', player: publicPlayer(player), scoreboard: scoreboard(room) }, player.id);
        return;
      }

      const room = roomOf(ws);
      if (!room) return;
      const player = room.players.get(ws._bfPlayerId);
      if (!player) return;

      // Lobby: só o host (quem criou a sala) começa a partida, e o jogo
      // (posições/tiros/dano) só vale depois que ela começou.
      if (msg.type === 'start') {
        if (player.id !== room.hostId || room.started || room.ended) return;
        room.started = true;
        room.startedAt = Date.now();
        broadcast(room, { type: 'match-start' });
        return;
      }

      // Revanche: host zera o placar e manda todo mundo de volta ao lobby
      if (msg.type === 'rematch') {
        if (player.id !== room.hostId || !room.ended) return;
        room.ended = false;
        room.started = false;
        room.startedAt = 0;
        const spawns = {};
        const assigned = [];
        for (const p of room.players.values()) {
          if (p.respawnTimer) clearTimeout(p.respawnTimer);
          p.kills = 0;
          p.deaths = 0;
          p.hp = 100;
          p.alive = true;
          p.hitTimes = [];
          const spawnIndex = pickSpawn(assigned);
          const spawn = SPAWNS[spawnIndex];
          p.spawnIndex = spawnIndex;
          p.x = spawn.x; p.y = 0; p.z = spawn.z;
          p.yaw = spawn.yaw; p.pitch = 0;
          assigned.push(p);
          spawns[p.id] = { ...spawn, index: spawnIndex };
        }
        broadcast(room, { type: 'scoreboard', players: scoreboard(room) });
        broadcast(room, { type: 'match-reset', spawns });
        return;
      }

      // Chat rápido: frases curtas, valem no lobby e na partida
      if (msg.type === 'chat') {
        const text = String(msg.text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (text && !room.ended) broadcast(room, { type: 'chat', id: player.id, text });
        return;
      }

      // Amizade: pedido/resposta vão para um jogador específico da sala
      if (msg.type === 'friend-request' || msg.type === 'friend-accept' || msg.type === 'friend-reject') {
        const target = room.players.get(Number(msg.target));
        if (!target || target.id === player.id) return;
        const code = String(msg.code || '').toUpperCase().slice(0, 12);
        const name = String(msg.name || player.name).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
        send(target.ws, {
          type: msg.type,
          from: { id: player.id, name: name || player.name, code }
        });
        return;
      }

      if (!room.started || room.ended) return;

      if (msg.type === 'state') {
        const now = Date.now();
        if (now - player.lastStateAt < 33) return; // ~30 atualizações/seg
        player.lastStateAt = now;
        player.x = finiteClamp(msg.x, -MAX_XZ, MAX_XZ, player.x);
        player.y = finiteClamp(msg.y, -5, MAX_Y, player.y);
        player.z = finiteClamp(msg.z, -MAX_XZ, MAX_XZ, player.z);
        player.yaw = wrapAngle(msg.yaw);
        player.pitch = finiteClamp(msg.pitch, -1.6, 1.6, 0);
        player.crouch = !!msg.crouch;
        player.aim = !!msg.aim;
        player.sliding = !!msg.sliding;
        player.weapon = Math.max(0, Math.min(8, Math.floor(Number(msg.weapon) || 0)));
        if (SKIN_IDS.includes(msg.skin)) player.skin = msg.skin;
        if (msg.accessories) player.accessories = sanitizeAccessories(msg.accessories);
        broadcast(room, { type: 'state', ...publicPlayer(player) }, player.id);
        return;
      }

      if (msg.type === 'shot') {
        const now = Date.now();
        if (now - player.lastShotAt < 40) return;
        player.lastShotAt = now;
        const from = vec3(msg.from, [player.x, player.y + 1.6, player.z]);
        const end = vec3(msg.end, from);
        broadcast(room, { type: 'shot', id: player.id, from, end, weapon: player.weapon }, player.id);
        return;
      }

      // Parede de gelo: valida perto do jogador, tamanho e recarga (12 s)
      if (msg.type === 'ice') {
        const now = Date.now();
        if (now - (player.lastIceAt || 0) < 4000) return;
        player.lastIceAt = now;
        const x = finiteClamp(msg.x, -MAX_XZ, MAX_XZ, player.x);
        const z = finiteClamp(msg.z, -MAX_XZ, MAX_XZ, player.z);
        if (Math.hypot(x - player.x, z - player.z) > 12) return;
        const sx = Math.max(0.2, Math.min(6, Number(msg.sx) || 0.4));
        const sz = Math.max(0.2, Math.min(6, Number(msg.sz) || 4.6));
        broadcast(room, { type: 'ice', id: player.id, x, z, sx, sz }, player.id);
        return;
      }

      if (msg.type === 'emote') {
        const emote = ['wave', 'dance', 'jump', 'thumb', 'point', 'sit'].includes(msg.emote) ? msg.emote : null;
        if (emote) broadcast(room, { type: 'emote', id: player.id, emote });
        return;
      }

      if (msg.type === 'hit') {
        handleHit(room, player, msg);
      }
    });

    ws.on('close', () => {
      const room = roomOf(ws);
      if (!room) return;
      const player = room.players.get(ws._bfPlayerId);
      ws._bfRoom = null;
      if (!player) return;
      if (player.respawnTimer) clearTimeout(player.respawnTimer);
      room.players.delete(player.id);
      if (![...room.players.values()].some((p) => !p.bot)) {
        // Sem humanos, só restam bots: a sala acaba junto.
        for (const p of room.players.values()) {
          if (p.respawnTimer) clearTimeout(p.respawnTimer);
        }
        rooms.delete(room.code);
        return;
      }
      broadcast(room, { type: 'player-left', id: player.id, scoreboard: scoreboard(room) });
      syncBots(room); // volta a completar a sala com bot, se precisar
    });
  });

  async function close() {
    clearInterval(botTimer);
    for (const room of rooms.values()) {
      for (const p of room.players.values()) {
        if (p.respawnTimer) clearTimeout(p.respawnTimer);
      }
    }
    rooms.clear();
    for (const client of wss.clients) client.terminate();
    await new Promise((resolve) => wss.close(resolve));
  }

  return { wss, rooms, close };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { default: http } = await import('node:http');
  const port = Number(process.env.PORT || 8080);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('BLOCKFIRE online (Wi-Fi) ok — abra o jogo pelo servidor web (npm run lan)');
  });
  startLanGame(server);
  server.listen(port, () => console.log('BLOCKFIRE online na porta', port));
}
