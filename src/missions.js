// Missões diárias e semanais: objetivos simples que pagam XP de progressão.
//
// A seleção do dia/semana é determinística (mesma para todo mundo na mesma
// data, sem precisar de servidor): um hash FNV da data embaralha a lista de
// missões e pega as primeiras. Virar o dia troca as diárias; virar a semana
// (segunda-feira) troca as semanais. Concluir libera a recompensa, que é
// resgatada na tela de missões do menu (o XP entra na progressão normal).

const KEY = 'blockfire-missions-v1';
let memFallback = null;

export const DAILY_POOL = [
  { id: 'kills10', name: 'Elimine 10 inimigos', goal: 10, xp: 40, metric: 'kills' },
  { id: 'headshots3', name: 'Acerte 3 tiros na cabeça', goal: 3, xp: 50, metric: 'headshots' },
  { id: 'rounds2', name: 'Vença 2 rodadas (CS ou Squad)', goal: 2, xp: 50, metric: 'roundWins' },
  { id: 'online1', name: 'Jogue 1 partida online', goal: 1, xp: 60, metric: 'onlineMatches' },
  { id: 'survive1', name: 'Termine 1 partida de Sobrevivência', goal: 1, xp: 40, metric: 'survivalGames' },
  { id: 'damage300', name: 'Cause 300 de dano', goal: 300, xp: 40, metric: 'damage' },
  { id: 'nades2', name: 'Use 2 itens utilitários (granadas)', goal: 2, xp: 40, metric: 'utilities' }
];

export const WEEKLY_POOL = [
  { id: 'wkills50', name: 'Elimine 50 inimigos', goal: 50, xp: 200, metric: 'kills' },
  { id: 'wins5', name: 'Vença 5 rodadas ou partidas', goal: 5, xp: 200, metric: 'roundWins' },
  { id: 'online3', name: 'Jogue 3 partidas online', goal: 3, xp: 250, metric: 'onlineMatches' },
  { id: 'headshots15', name: 'Acerte 15 tiros na cabeça', goal: 15, xp: 250, metric: 'headshots' }
];

export const DAILY_COUNT = 3;
export const WEEKLY_COUNT = 2;

function storageGet() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memFallback;
  }
}

function storageSet(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    memFallback = value;
  }
}

function loadRaw() {
  try {
    return JSON.parse(storageGet() || '{}');
  } catch {
    return {};
  }
}

function saveRaw(data) {
  storageSet(JSON.stringify(data));
}

function fnv(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Embaralha com semente (FNV) e devolve as primeiras `count` missões.
function pickForDate(pool, dateKey, count) {
  let seed = fnv(dateKey) || 1;
  const rand = () => {
    seed ^= seed << 13; seed >>>= 0;
    seed ^= seed >> 17;
    seed ^= seed << 5; seed >>>= 0;
    return seed / 4294967296;
  };
  const list = [...pool];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, Math.min(count, list.length));
}

export function dayKeyOf(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Segunda-feira da semana da data, como chave "YYYY-MM-DD".
export function weekKeyOf(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = (monday.getDay() + 6) % 7; // seg=0 ... dom=6
  monday.setDate(monday.getDate() - dow);
  return dayKeyOf(monday);
}

function freshState(dayKey, weekKey) {
  const mk = (pool, key, count) =>
    pickForDate(pool, key, count).map((d) => ({ id: d.id, progress: 0, claimed: false }));
  return {
    dayKey,
    weekKey,
    daily: mk(DAILY_POOL, dayKey, DAILY_COUNT),
    weekly: mk(WEEKLY_POOL, weekKey, WEEKLY_COUNT)
  };
}

// Garante o estado do dia/semana atual (vira a folha quando muda a data).
function ensureState(now = new Date()) {
  const dayKey = dayKeyOf(now);
  const weekKey = weekKeyOf(now);
  const raw = loadRaw();
  if (raw.dayKey === dayKey && raw.weekKey === weekKey && Array.isArray(raw.daily)) {
    return raw;
  }
  const fresh = freshState(dayKey, weekKey);
  // Se só o dia virou, as semanais continuam como estavam.
  if (raw.weekKey === weekKey && Array.isArray(raw.weekly)) {
    fresh.weekly = raw.weekly;
  }
  saveRaw(fresh);
  return fresh;
}

function defOf(period, id) {
  const pool = period === 'weekly' ? WEEKLY_POOL : DAILY_POOL;
  return pool.find((d) => d.id === id) || null;
}

// Lista as missões de hoje/da semana com definição, progresso e estado.
export function getMissions(now = new Date()) {
  const state = ensureState(now);
  const enrich = (period) => (state[period] || []).map((m) => {
    const def = defOf(period, m.id);
    return {
      ...def,
      period,
      progress: Math.min(m.progress || 0, def ? def.goal : 0),
      done: !!def && (m.progress || 0) >= def.goal,
      claimed: !!m.claimed
    };
  }).filter((m) => m.id);
  return {
    dayKey: state.dayKey,
    weekKey: state.weekKey,
    daily: enrich('daily'),
    weekly: enrich('weekly')
  };
}

// Soma progresso numa métrica. Devolve as missões recém-concluídas (defs).
export function recordMetric(metric, amount = 1, now = new Date()) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  if (!n) return [];
  const state = ensureState(now);
  const newly = [];
  for (const period of ['daily', 'weekly']) {
    for (const m of state[period] || []) {
      const def = defOf(period, m.id);
      if (!def || def.metric !== metric || m.claimed) continue;
      const before = m.progress || 0;
      if (before >= def.goal) continue;
      m.progress = Math.min(def.goal, before + n);
      if (m.progress >= def.goal) newly.push({ ...def, period });
    }
  }
  saveRaw(state);
  return newly;
}

// Resgata a recompensa de uma missão concluída. Devolve o XP (0 se não pode).
export function claimMission(period, id, now = new Date()) {
  const state = ensureState(now);
  const list = state[period] || [];
  const mission = list.find((m) => m.id === id);
  const def = defOf(period, id);
  if (!mission || !def || mission.claimed || (mission.progress || 0) < def.goal) return 0;
  mission.claimed = true;
  saveRaw(state);
  return def.xp;
}

export function claimableCount(now = new Date()) {
  const { daily, weekly } = getMissions(now);
  return [...daily, ...weekly].filter((m) => m.done && !m.claimed).length;
}

// Só para testes: apaga o estado salvo.
export function resetMissionsForTest() {
  memFallback = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem armazenamento: o fallback acima já zera
  }
}
