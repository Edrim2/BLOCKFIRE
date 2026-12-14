// Dominação no online: pontos de captura na cidade, placar por time e
// validações do servidor/host (compartilhado por server/lan-game.mjs e
// src/net/wan.js). A lógica é pura para poder ser testada no Node.

export const ONLINE_DOM_POINTS = [
  { id: 'A', x: -60, z: -60 },
  { id: 'B', x: 0, z: 0 },
  { id: 'C', x: 60, z: 60 }
];

export const ONLINE_DOM_RADIUS = 8;
export const ONLINE_DOM_TARGET = 100;
export const ONLINE_DOM_TICK_S = 1;

// Dono de cada ponto: maioria de jogadores vivos por perto.
// players: [{ team: 'A'|'B'|null, x, z, alive }]
export function computePointOwners(players, points = ONLINE_DOM_POINTS, radius = ONLINE_DOM_RADIUS) {
  return points.map((p) => {
    let a = 0;
    let b = 0;
    for (const pl of players || []) {
      if (!pl || pl.alive === false || !pl.team) continue;
      if (!Number.isFinite(pl.x) || !Number.isFinite(pl.z)) continue;
      if (Math.hypot(pl.x - p.x, pl.z - p.z) <= radius) {
        if (pl.team === 'A') a++;
        else if (pl.team === 'B') b++;
      }
    }
    const owner = a === b ? null : a > b ? 'A' : 'B';
    return { ...p, owner, a, b };
  });
}

// Soma um tique de pontos ao placar dos times (cada ponto segurado vale 1).
export function addDomScores(scores, owners) {
  for (const o of owners || []) {
    if (o.owner === 'A') scores.A += 1;
    else if (o.owner === 'B') scores.B += 1;
  }
  return scores;
}

export function domWinner(scores, target = ONLINE_DOM_TARGET) {
  if (!scores) return null;
  if (scores.A >= target) return 'A';
  if (scores.B >= target) return 'B';
  return null;
}

// ---------- Anti-cheat do modo internet (o host valida o que é repassado) ----------
// O servidor LAN já valida alcance/dano/taxa; no modo P2P o host precisa
// fazer o mesmo antes de encaminhar tiro/acerto dos convidados.

export const NET_MAX_SHOT_RANGE = 180;
export const NET_MAX_DAMAGE = 100;
export const NET_MAX_HITS_PER_SECOND = 30;
export const NET_MIN_SHOT_MS = 40;

export function clampNetDamage(raw) {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 0;
  return Math.max(1, Math.min(NET_MAX_DAMAGE, n));
}

// Tiro plausível? A origem precisa estar perto de onde o jogador está e o
// fim dentro do alcance máximo.
export function shotWithinLimits(origin, end, playerPos) {
  const vec = (v) => Array.isArray(v) && v.slice(0, 3).every((n) => Number.isFinite(Number(n)));
  if (!vec(origin) || !vec(end)) return false;
  const [ox, , oz] = origin.map(Number);
  const [ex, , ez] = end.map(Number);
  if (playerPos && Number.isFinite(playerPos.x) && Number.isFinite(playerPos.z)) {
    if (Math.hypot(ox - playerPos.x, oz - playerPos.z) > 12) return false;
  }
  return Math.hypot(ex - ox, ez - oz) <= NET_MAX_SHOT_RANGE;
}

// Acerto plausível? Alvo a até 180 m do atirador.
export function hitWithinLimits(shooterPos, targetPos) {
  if (!shooterPos || !targetPos) return false;
  if (![shooterPos.x, shooterPos.z, targetPos.x, targetPos.z].every(Number.isFinite)) return false;
  return Math.hypot(shooterPos.x - targetPos.x, shooterPos.z - targetPos.z) <= NET_MAX_SHOT_RANGE;
}

// Limita a taxa de tiros/acertos por segundo (janela de 1 s).
export function withinRate(windowTimes, now, max, minGapMs = 0) {
  const recent = (windowTimes || []).filter((t) => now - t < 1000);
  if (minGapMs > 0 && recent.length && now - recent[recent.length - 1] < minGapMs) {
    return { ok: false, times: recent };
  }
  if (recent.length >= max) return { ok: false, times: recent };
  recent.push(now);
  return { ok: true, times: recent };
}
