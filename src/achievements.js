// Conquistas (troféus): metas de longo prazo medidas sobre os mesmos
// eventos das missões diárias, mais nível e prestígio.
//
// O progresso é guardado como totais por métrica (kills, headshots,
// roundWins, onlineMatches, survivalGames, zombieKills) e o desbloqueio
// acontece sozinho ao bater a meta; nível/prestígio são avaliados a partir
// da progressão atual (syncAchievements).
import { getProgress } from './progression.js';

const KEY = 'blockfire-achievements-v1';
let memFallback = null;

export const ACHIEVEMENTS = [
  { id: 'first-blood', icon: '🩸', name: 'Primeiro Sangue', desc: 'Elimine seu primeiro inimigo', metric: 'kills', goal: 1 },
  { id: 'kills100', icon: '💯', name: 'Centenário', desc: 'Elimine 100 inimigos', metric: 'kills', goal: 100 },
  { id: 'kills1000', icon: '🏆', name: 'Milênio', desc: 'Elimine 1.000 inimigos', metric: 'kills', goal: 1000 },
  { id: 'headshots25', icon: '🎯', name: 'Franco-atirador', desc: 'Acerte 25 tiros na cabeça', metric: 'headshots', goal: 25 },
  { id: 'wins10', icon: '👑', name: 'Vitorioso', desc: 'Vença 10 rodadas (CS ou Squad)', metric: 'roundWins', goal: 10 },
  { id: 'online10', icon: '🌐', name: 'Online!', desc: 'Jogue 10 partidas online', metric: 'onlineMatches', goal: 10 },
  { id: 'survivor10', icon: '🛡️', name: 'Sobrevivente', desc: 'Termine 10 partidas de Sobrevivência', metric: 'survivalGames', goal: 10 },
  { id: 'zombie50', icon: '🧟', name: 'Caçador de Zumbis', desc: 'Elimine 50 zumbis', metric: 'zombieKills', goal: 50 },
  { id: 'level10', icon: '⭐', name: 'Estrela em Ascensão', desc: 'Chegue ao nível 10', metric: 'level', goal: 10 },
  { id: 'level20', icon: '🌟', name: 'Máximo!', desc: 'Chegue ao nível 20', metric: 'level', goal: 20 },
  { id: 'prestige1', icon: '✨', name: 'Renascido', desc: 'Faça seu primeiro prestígio', metric: 'prestige', goal: 1 }
];

export const ACHIEVEMENT_XP = 25;

function loadRaw() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    try {
      return JSON.parse(memFallback || '{}');
    } catch {
      return {};
    }
  }
}

function saveRaw(data) {
  const text = JSON.stringify(data);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    memFallback = text;
  }
}

function loadState() {
  const raw = loadRaw();
  return {
    totals: raw.totals && typeof raw.totals === 'object' ? raw.totals : {},
    unlocked: raw.unlocked && typeof raw.unlocked === 'object' ? raw.unlocked : {}
  };
}

// Avalia as conquistas de nível/prestígio contra a progressão atual.
function evaluate(state) {
  const p = getProgress();
  const metricValue = (metric) => {
    if (metric === 'level') return p.level;
    if (metric === 'prestige') return p.prestige;
    return state.totals[metric] || 0;
  };
  const newly = [];
  for (const def of ACHIEVEMENTS) {
    if (state.unlocked[def.id]) continue;
    if (metricValue(def.metric) >= def.goal) {
      state.unlocked[def.id] = true;
      newly.push(def);
    }
  }
  return newly;
}

// Soma numa métrica de evento e desbloqueia o que bater a meta.
export function recordAchievementMetric(metric, amount = 1) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  if (!n || !metric) return [];
  const state = loadState();
  state.totals[metric] = (state.totals[metric] || 0) + n;
  const newly = evaluate(state);
  saveRaw(state);
  return newly;
}

// Reavalia nível/prestígio (chamar após subir de nível ou dar prestígio).
export function syncAchievements() {
  const state = loadState();
  const newly = evaluate(state);
  if (newly.length) saveRaw(state);
  return newly;
}

export function getAchievements() {
  const state = loadState();
  syncAchievements();
  const fresh = loadState();
  const p = getProgress();
  return ACHIEVEMENTS.map((def) => {
    const value = def.metric === 'level' ? p.level
      : def.metric === 'prestige' ? p.prestige
      : (fresh.totals[def.metric] || 0);
    return {
      ...def,
      progress: Math.min(value, def.goal),
      unlocked: !!fresh.unlocked[def.id]
    };
  });
}

export function unlockedCount() {
  return getAchievements().filter((a) => a.unlocked).length;
}

// Só para testes: apaga o estado salvo.
export function resetAchievementsForTest() {
  memFallback = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem armazenamento: o fallback acima já zera
  }
}
