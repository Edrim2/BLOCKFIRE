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
// Efeitos de partícula por tema de skin (arma em 1ª pessoa e avatar online).
// rise > 0: partícula sobe (brasas/lava); rise < 0: cai (neve/confete).
export const SKIN_FX = {
  magma: { colors: [0xff5722, 0xffb03a, 0xff3b1f], rise: 0.45, size: 0.05, opacity: 0.95, flicker: true },
  gelo: { colors: [0xaee8ff, 0xffffff], rise: -0.22, size: 0.045, opacity: 0.9 },
  natal: { colors: [0xff4757, 0x2ed573, 0xffc94d], rise: -0.16, size: 0.04, opacity: 0.95 },
  dourado: { colors: [0xffc94d, 0xffe9a0], rise: 0.22, size: 0.04, opacity: 0.9, flicker: true },
  neon: { colors: [0x39ff88, 0x00e6ff], rise: 0.2, size: 0.04, opacity: 0.95, flicker: true },
  sombra: { colors: [0x7a4fb5, 0x4b367c], rise: 0.14, size: 0.045, opacity: 0.7 },
  fantasma: { colors: [0xe8e0d0, 0xffffff], rise: -0.12, size: 0.05, opacity: 0.75 },
  lenda: { colors: [0xc1272d, 0xffc94d], rise: 0.38, size: 0.045, opacity: 0.95, flicker: true },
  galaxia: { colors: [0x5b2ee5, 0xff5fd2, 0x8fb8ff], rise: 0.05, size: 0.04, opacity: 0.95, flicker: true }
};

export const SKINS = [
  { id: 'padrao', name: 'Padrão', level: 1, jacket: 0x2a9d8f, pants: 0x1b1b1b, trim: 0xf5f5f5, fx: null },
  { id: 'natal', name: 'Natalino', level: 2, jacket: 0xc1272d, pants: 0x1e7a46, trim: 0xffffff, fx: 'natal' },
  { id: 'gelo', name: 'Gelo', level: 3, jacket: 0x2f6fd0, pants: 0xe8e0d0, trim: 0xaee8ff, fx: 'gelo' },
  { id: 'neon', name: 'Neon', level: 4, jacket: 0x39ff88, pants: 0x10151c, trim: 0xd6ffe9, fx: 'neon' },
  { id: 'dourado', name: 'Dourado', level: 5, jacket: 0xff9f1c, pants: 0x5a4632, trim: 0xffc94d, fx: 'dourado' },
  { id: 'magma', name: 'Magma', level: 6, jacket: 0xff5722, pants: 0x2b2b33, trim: 0xffc94d, fx: 'magma' },
  { id: 'sombra', name: 'Sombra', level: 7, jacket: 0x23232e, pants: 0x14141c, trim: 0x7a4fb5, fx: 'sombra' },
  { id: 'fantasma', name: 'Fantasma', level: 9, jacket: 0xe8e0d0, pants: 0x3a3f45, trim: 0x8c969d, fx: 'fantasma' },
  { id: 'lenda', name: 'Lenda', level: 10, jacket: 0xffc94d, pants: 0x8c1d2b, trim: 0xffffff, fx: 'lenda' },
  { id: 'galaxia', name: 'Galáxia', level: 12, jacket: 0x5b2ee5, pants: 0x191224, trim: 0xff5fd2, fx: 'galaxia' }
];

export const SKIN_IDS = SKINS.map((s) => s.id);

// Skins de arma: pintam o corpo das armas de fogo (sem efeito de jogo)
export const WEAPON_SKINS = [
  { id: 'arma-padrao', name: 'Padrão', level: 1, color: null, fx: null },
  { id: 'arma-natal', name: 'Vermelha de Natal', level: 2, color: 0xc1272d, fx: 'natal' },
  { id: 'arma-gelo', name: 'Azul Gelo', level: 4, color: 0x2f6fd0, fx: 'gelo' },
  { id: 'arma-magma', name: 'Magma', level: 5, color: 0xff5722, fx: 'magma' },
  { id: 'arma-dourada', name: 'Dourada', level: 6, color: 0xffc94d, fx: 'dourado' },
  { id: 'arma-neon', name: 'Neon', level: 7, color: 0x39ff88, fx: 'neon' },
  { id: 'arma-sombra', name: 'Sombra', level: 8, color: 0x23232e, fx: 'sombra' },
  { id: 'arma-lenda', name: 'Lenda', level: 11, color: 0x8c1d2b, fx: 'lenda' },
  { id: 'arma-galaxia', name: 'Galáxia', level: 13, color: 0x5b2ee5, fx: 'galaxia' },
  // Exclusivas do Passe de Temporada (nível 999 = nunca por nível; libera pelo passe)
  { id: 'arma-ceu', name: 'Céu', level: 999, seasonOnly: true, color: 0x7fd8ff, fx: 'gelo' },
  { id: 'arma-floresta', name: 'Floresta', level: 999, seasonOnly: true, color: 0x2ed573, fx: 'neon' },
  { id: 'arma-rosa', name: 'Rosa Choque', level: 999, seasonOnly: true, color: 0xff5fd2, fx: 'galaxia' }
];

// Acessórios de arma: vários podem ficar equipados ao mesmo tempo e os
// efeitos se multiplicam (dispersão/recuo/recarga menores).
export const ATTACHMENTS = [
  { id: 'mira', name: 'Mira Red Dot', level: 3, desc: 'Dispersão -15%', spreadMul: 0.85, recoilMul: 1, reloadMul: 1 },
  { id: 'carregador', name: 'Carregador Rápido', level: 4, desc: 'Recarga -30%', spreadMul: 1, recoilMul: 1, reloadMul: 0.7 },
  { id: 'laser', name: 'Mira Laser', level: 5, desc: 'Dispersão -10%', spreadMul: 0.9, recoilMul: 1, reloadMul: 1 },
  { id: 'coronha', name: 'Coronha Estável', level: 6, desc: 'Recuo -25%', spreadMul: 1, recoilMul: 0.75, reloadMul: 1 },
  { id: 'supressor', name: 'Supressor', level: 8, desc: 'Dispersão -10% · Recuo -10%', spreadMul: 0.9, recoilMul: 0.9, reloadMul: 1 },
  { id: 'gatilho', name: 'Gatilho Leve', level: 9, desc: 'Recarga -20%', spreadMul: 1, recoilMul: 1, reloadMul: 0.8 }
];

// Acessórios separáveis do personagem: um por slot (chapéu, rosto, costas),
// combináveis com qualquer skin. slot vazio = nenhum acessório ali.
export const ACCESSORIES = [
  { id: 'gorro', slot: 'chapeu', name: 'Gorro Verde', level: 2 },
  { id: 'capacete', slot: 'chapeu', name: 'Capacete', level: 4 },
  { id: 'chifres', slot: 'chapeu', name: 'Chifres', level: 7 },
  { id: 'aureola', slot: 'chapeu', name: 'AurÉola', level: 12 },
  { id: 'oculos', slot: 'rosto', name: 'Óculos Escuros', level: 3 },
  { id: 'mascara', slot: 'rosto', name: 'Máscara', level: 6 },
  { id: 'viseira', slot: 'rosto', name: 'Viseira Neon', level: 9 },
  { id: 'mochila', slot: 'costas', name: 'Mochila', level: 2 },
  { id: 'mochila-dourada', slot: 'costas', name: 'Mochila Dourada', level: 8 },
  { id: 'asinhas', slot: 'costas', name: 'Asinhas', level: 11 }
];

export const ACCESSORY_SLOTS = ['chapeu', 'rosto', 'costas'];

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

function normalizeAccessories(raw) {
  const out = { chapeu: null, rosto: null, costas: null };
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of ACCESSORY_SLOTS) {
    const def = ACCESSORIES.find((a) => a.id === raw[slot] && a.slot === slot);
    if (def) out[slot] = def.id;
  }
  return out;
}

function loadData() {
  try {
    const parsed = JSON.parse(readRaw() || '{}');
    const xp = Math.max(0, Math.floor(Number(parsed.xp) || 0));
    return {
      xp,
      skin: SKINS.some((s) => s.id === parsed.skin) ? parsed.skin : 'padrao',
      weaponSkin: WEAPON_SKINS.some((s) => s.id === parsed.weaponSkin) ? parsed.weaponSkin : 'arma-padrao',
      weaponSkinBonus: (Array.isArray(parsed.weaponSkinBonus) ? parsed.weaponSkinBonus : [])
        .filter((id) => WEAPON_SKINS.some((s) => s.id === id)),
      attachments: (Array.isArray(parsed.attachments) ? parsed.attachments : [])
        .filter((id) => ATTACHMENTS.some((a) => a.id === id)),
      prestige: Math.max(0, Math.floor(Number(parsed.prestige) || 0)),
      accessories: normalizeAccessories(parsed.accessories),
      // Maior nível já alcançado: desbloqueios NÃO voltam ao dar prestígio
      bestLevel: Math.max(
        Math.min(MAX_LEVEL, Math.floor(Number(parsed.bestLevel) || 0)),
        levelFromXp(xp)
      )
    };
  } catch {
    return {
      xp: 0, skin: 'padrao', weaponSkin: 'arma-padrao', weaponSkinBonus: [], attachments: [],
      prestige: 0, bestLevel: 1,
      accessories: { chapeu: null, rosto: null, costas: null }
    };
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
  const unlockedAt = xp === undefined ? loadData().bestLevel : levelFromXp(xp);
  return unlockedAt >= skin.level;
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
    weaponSkinBonus: [...data.weaponSkinBonus],
    attachments: [...data.attachments],
    accessories: { ...data.accessories },
    prestige: data.prestige,
    bestLevel: data.bestLevel,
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
  if (after > data.bestLevel) data.bestLevel = after;
  persist(data);
  return {
    ...getProgress(),
    leveledUp: after > before,
    newLevel: after,
    unlockedSkins: after > before ? skinsUnlockedBetween(before, after) : [],
    unlockedWeaponSkins: after > before ? weaponsUnlockedBetween(before, after) : [],
    unlockedAttachments: after > before
      ? ATTACHMENTS.filter((a) => a.level > before && a.level <= after)
      : []
  };
}

// Equipa uma skin se ela estiver desbloqueada pelo nível atual.
export function equipSkin(id) {
  const skin = skinById(id);
  if (!skin) return false;
  const data = loadData();
  if (data.bestLevel < skin.level) return false;
  data.skin = skin.id;
  persist(data);
  return true;
}

export function equippedSkin() {
  return skinById(loadData().skin) || SKINS[0];
}

// Libera uma pintura fora da curva de nível (Passe de Temporada).
export function grantWeaponSkinBonus(id) {
  if (!weaponSkinById(id)) return false;
  const data = loadData();
  if (!data.weaponSkinBonus.includes(id)) {
    data.weaponSkinBonus.push(id);
    persist(data);
  }
  return true;
}

// Equipa a pintura da arma se estiver desbloqueada (nível ou bônus do passe).
export function equipWeaponSkin(id) {
  const skin = weaponSkinById(id);
  if (!skin) return false;
  const data = loadData();
  if (data.bestLevel < skin.level && !data.weaponSkinBonus.includes(id)) return false;
  data.weaponSkin = skin.id;
  persist(data);
  return true;
}

export function equippedWeaponSkin() {
  return weaponSkinById(loadData().weaponSkin) || WEAPON_SKINS[0];
}

export function accessoryById(id) {
  return ACCESSORIES.find((a) => a.id === id) || null;
}

export function equippedAccessories() {
  return { ...loadData().accessories };
}

// Liga/desliga acessório no slot dele (exige nível). Devolve se ficou equipado.
export function equipAccessory(id) {
  const def = accessoryById(id);
  if (!def) return false;
  const data = loadData();
  if (data.accessories[def.slot] === id) {
    data.accessories[def.slot] = null;
    persist(data);
    return false;
  }
  if (data.bestLevel < def.level) return false;
  data.accessories[def.slot] = id;
  persist(data);
  return true;
}

// Liga/desliga acessório ignorando o nível (painel DEV).
export function debugEquipAccessory(id) {
  const def = accessoryById(id);
  if (!def) return false;
  const data = loadData();
  data.accessories[def.slot] = data.accessories[def.slot] === id ? null : id;
  persist(data);
  return data.accessories[def.slot] === id;
}

export function attachmentById(id) {
  return ATTACHMENTS.find((a) => a.id === id) || null;
}

export function equippedAttachments() {
  const owned = new Set(loadData().attachments);
  return ATTACHMENTS.filter((a) => owned.has(a.id));
}

// Multiplicadores combinados dos acessórios equipados (para a arma).
export function attachmentMultipliers() {
  const m = { spread: 1, recoil: 1, reload: 1 };
  for (const a of equippedAttachments()) {
    m.spread *= a.spreadMul;
    m.recoil *= a.recoilMul;
    m.reload *= a.reloadMul;
  }
  return m;
}

// Liga/desliga um acessório se o nível permitir. Devolve se ficou equipado.
export function toggleAttachment(id) {
  const att = attachmentById(id);
  if (!att) return false;
  const data = loadData();
  const has = data.attachments.includes(id);
  if (!has && data.bestLevel < att.level) return false;
  data.attachments = has
    ? data.attachments.filter((x) => x !== id)
    : [...data.attachments, id];
  persist(data);
  return !has;
}

// Prestígio: no nível máximo, zera o XP e ganha uma estrela permanente.
// Desbloqueios NÃO voltam (bestLevel é preservado).
export function canPrestige() {
  return levelFromXp(loadData().xp) >= MAX_LEVEL;
}

export function prestigeUp() {
  const data = loadData();
  if (levelFromXp(data.xp) < MAX_LEVEL) return false;
  data.prestige += 1;
  data.xp = 0;
  data.bestLevel = MAX_LEVEL;
  persist(data);
  return true;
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

// Liga/desliga acessório ignorando o nível (painel DEV).
export function debugToggleAttachment(id) {
  if (!attachmentById(id)) return false;
  const data = loadData();
  const has = data.attachments.includes(id);
  data.attachments = has
    ? data.attachments.filter((x) => x !== id)
    : [...data.attachments, id];
  persist(data);
  return !has;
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
