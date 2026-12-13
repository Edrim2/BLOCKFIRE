// Progressão do jogador: nível, XP e skins de personagem desbloqueáveis.
//
// Tudo salvo no aparelho (localStorage). Subir de nível NÃO dá vantagem de
// jogo (sem dano/vida extras): os desbloqueáveis são cosméticos — cor do
// personagem no online, detalhe da arma, moldura/título no perfil. Serve
// como meta: cada partida rende XP e aproxima o próximo desbloqueio.

const KEY = 'blockfire-progress-v1';
export const MAX_LEVEL = 20;

// Skins do personagem (cores do avatar online + detalhe "trim" da arma).
// `jacket`/`pants`/`trim` em hex numérico (0xRRGGBB), como no resto do jogo.
export const SKINS = [
  { id: 'padrao', name: 'Padrão', level: 1, jacket: 0x2a9d8f, pants: 0x1b1b1b, trim: 0xf5f5f5 },
  { id: 'natal', name: 'Natalino', level: 2, jacket: 0xc1272d, pants: 0x1e7a46, trim: 0xffffff },
  { id: 'gelo', name: 'Gelo', level: 3, jacket: 0x2f6fd0, pants: 0xe8e0d0, trim: 0xaee8ff },
  { id: 'dourado', name: 'Dourado', level: 5, jacket: 0xff9f1c, pants: 0x5a4632, trim: 0xffc94d },
  { id: 'sombra', name: 'Sombra', level: 7, jacket: 0x23232e, pants: 0x14141c, trim: 0x7a4fb5 },
  { id: 'lenda', name: 'Lenda', level: 10, jacket: 0xffc94d, pants: 0x8c1d2b, trim: 0xffffff }
];

export const SKIN_IDS = SKINS.map((s) => s.id);

// Skins de arma: pintam o corpo das armas de fogo (sem efeito de jogo)
export const WEAPON_SKINS = [
  { id: 'arma-padrao', name: 'Padrão', level: 1, color: null },
  { id: 'arma-natal', name: 'Vermelha de Natal', level: 2, color: 0xc1272d },
  { id: 'arma-gelo', name: 'Azul Gelo', level: 4, color: 0x2f6fd0 },
  { id: 'arma-dourada', name: 'Dourada', level: 6, color: 0xffc94d },
  { id: 'arma-sombra', name: 'Sombra', level: 8, color: 0x23232e },
  { id: 'arma-lenda', name: 'Lenda', level: 12, color: 0x8c1d2b }
];

// Títulos exibidos no perfil conforme o nível alcançado.
const TITLES = [
  { level: 10, name: 'Lenda' },
  { level: 5, name: 'Caçador' },
  { level: 1, name: 'Recruta' }
];

let memFallback = null;

function readRaw() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memFallback;
  }
}

function writeRaw(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    memFallback = value;
  }
}

function loadData() {
  try {
    const parsed = JSON.parse(readRaw() || '{}');
    return {
      xp: Math.max(0, Math.floor(Number(parsed.xp) || 0)),
      skin: SKINS.some((s) => s.id === parsed.skin) ? parsed.skin : 'padrao',
      weaponSkin: WEAPON_SKINS.some((s) => s.id === parsed.weaponSkin) ? parsed.weaponSkin : 'arma-padrao'
    };
  } catch {
    return { xp: 0, skin: 'padrao', weaponSkin: 'arma-padrao' };
  }
}

function persist(data) {
  writeRaw(JSON.stringify(data));
}

// XP total necessário para CHEGAR ao nível informado (curva suave).
export function xpForLevel(level) {
  const l = Math.max(1, Math.floor(Number(level) || 1));
  if (l <= 1) return 0;
  return Math.round(75 * Math.pow(l - 1, 1.4));
}

export function levelFromXp(xp) {
  const total = Math.max(0, Math.floor(Number(xp) || 0));
  let level = 1;
  while (level < MAX_LEVEL && total >= xpForLevel(level + 1)) level++;
  return level;
}

export function skinById(id) {
  return SKINS.find((s) => s.id === id) || null;
}

export function isSkinUnlocked(id, xp) {
  const skin = skinById(id);
  if (!skin) return false;
  const total = xp === undefined ? loadData().xp : xp;
  return levelFromXp(total) >= skin.level;
}

// Skins que um salto de nível (de -> para) acabou de liberar.
export function skinsUnlockedBetween(fromLevel, toLevel) {
  return SKINS.filter((s) => s.level > fromLevel && s.level <= toLevel);
}

export function weaponSkinById(id) {
  return WEAPON_SKINS.find((s) => s.id === id) || null;
}

export function weaponsUnlockedBetween(fromLevel, toLevel) {
  return WEAPON_SKINS.filter((s) => s.level > fromLevel && s.level <= toLevel);
}

export function titleForLevel(level) {
  const found = TITLES.find((t) => level >= t.level);
  return found ? found.name : 'Recruta';
}

// Estado completo para a tela: nível, progresso dentro do nível e título.
export function getProgress() {
  const data = loadData();
  const level = levelFromXp(data.xp);
  const curBase = xpForLevel(level);
  const nextBase = level >= MAX_LEVEL ? curBase : xpForLevel(level + 1);
  const intoLevel = data.xp - curBase;
  const span = Math.max(1, nextBase - curBase);
  return {
    xp: data.xp,
    level,
    title: titleForLevel(level),
    skin: data.skin,
    weaponSkin: data.weaponSkin,
    xpIntoLevel: intoLevel,
    xpForNext: span,
    xpPct: level >= MAX_LEVEL ? 1 : Math.min(1, intoLevel / span)
  };
}

// Soma XP; devolve o progresso e o que subiu de nível/desbloqueou.
export function addXP(amount) {
  const data = loadData();
  const before = levelFromXp(data.xp);
  data.xp += Math.max(0, Math.round(Number(amount) || 0));
  persist(data);
  const after = levelFromXp(data.xp);
  return {
    ...getProgress(),
    leveledUp: after > before,
    newLevel: after,
    unlockedSkins: after > before ? skinsUnlockedBetween(before, after) : [],
    unlockedWeaponSkins: after > before ? weaponsUnlockedBetween(before, after) : []
  };
}

// Equipa uma skin se ela estiver desbloqueada pelo nível atual.
export function equipSkin(id) {
  const skin = skinById(id);
  if (!skin) return false;
  const data = loadData();
  if (levelFromXp(data.xp) < skin.level) return false;
  data.skin = skin.id;
  persist(data);
  return true;
}

export function equippedSkin() {
  return skinById(loadData().skin) || SKINS[0];
}

// Equipa a pintura da arma se estiver desbloqueada pelo nível atual.
export function equipWeaponSkin(id) {
  const skin = weaponSkinById(id);
  if (!skin) return false;
  const data = loadData();
  if (levelFromXp(data.xp) < skin.level) return false;
  data.weaponSkin = skin.id;
  persist(data);
  return true;
}

export function equippedWeaponSkin() {
  return weaponSkinById(loadData().weaponSkin) || WEAPON_SKINS[0];
}

// --- Ferramentas do painel DEV (só a build de desenvolvedor chama) ---
// Equipa a skin ignorando o nível exigido.
export function debugEquipSkin(id) {
  const skin = skinById(id);
  if (!skin) return false;
  const data = loadData();
  data.skin = skin.id;
  persist(data);
  return true;
}

export function debugEquipWeaponSkin(id) {
  const skin = weaponSkinById(id);
  if (!skin) return false;
  const data = loadData();
  data.weaponSkin = skin.id;
  persist(data);
  return true;
}

// Fixa o XP total num valor (para testar níveis na hora).
export function debugSetXp(xp) {
  const data = loadData();
  data.xp = Math.max(0, Math.floor(Number(xp) || 0));
  persist(data);
  return getProgress();
}

// Só para testes: zera o progresso salvo.
export function resetProgressForTest() {
  memFallback = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // sem armazenamento: o fallback acima já zera
  }
}
