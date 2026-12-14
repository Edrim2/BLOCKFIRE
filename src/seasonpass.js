// Passe de Temporada (extensão v2.0): trilha de recompensas do mês sobre o
// "nível de carreira" (nível atual + 20 por prestígio). Cada faixa resgatada
// uma vez por mês paga XP ou libera uma pintura de arma exclusiva do passe.
// As curvas de nível/desbloqueio do jogo original não mudam.
import { getProgress } from './progression.js';

const KEY = 'blockfire-season-v1';
let memFallback = null;

export const SEASON_TIERS = [
  { level: 2, xp: 50 },
  { level: 4, xp: 75 },
  { level: 6, weaponSkin: 'arma-ceu' },
  { level: 8, xp: 100 },
  { level: 10, xp: 125 },
  { level: 12, weaponSkin: 'arma-floresta' },
  { level: 14, xp: 150 },
  { level: 16, xp: 175 },
  { level: 18, weaponSkin: 'arma-rosa' },
  { level: 20, xp: 300 }
];

export function seasonKeyOf(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function careerLevel(progress = getProgress()) {
  return (progress.prestige || 0) * 20 + (progress.level || 1);
}

function loadState(now = new Date()) {
  const month = seasonKeyOf(now);
  let raw = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    try { raw = JSON.parse(memFallback || '{}'); } catch { raw = {}; }
  }
  if (raw.month !== month) {
    return { month, claimed: {} };
  }
  return { month, claimed: raw.claimed && typeof raw.claimed === 'object' ? raw.claimed : {} };
}

function saveState(state) {
  const text = JSON.stringify(state);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    memFallback = text;
  }
}

export function getSeasonPass(now = new Date()) {
  const state = loadState(now);
  saveState(state); // garante a virada de mês persistida
  const career = careerLevel();
  return {
    month: state.month,
    career,
    tiers: SEASON_TIERS.map((tier) => ({
      ...tier,
      claimed: !!state.claimed[tier.level],
      canClaim: !state.claimed[tier.level] && career >= tier.level
    }))
  };
}

export function seasonClaimableCount(now = new Date()) {
  return getSeasonPass(now).tiers.filter((t) => t.canClaim).length;
}

// Resgata uma faixa. Devolve { xp, weaponSkin } ou null se não pode.
export function claimTier(level, now = new Date()) {
  const tier = SEASON_TIERS.find((t) => t.level === level);
  if (!tier) return null;
  const state = loadState(now);
  if (state.claimed[level] || careerLevel() < level) return null;
  state.claimed[level] = true;
  saveState(state);
  return { xp: tier.xp || 0, weaponSkin: tier.weaponSkin || null };
}

// Só para testes: apaga o estado salvo.
export function resetSeasonForTest() {
  memFallback = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem armazenamento: o fallback acima já zera
  }
}
