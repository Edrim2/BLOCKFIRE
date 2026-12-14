// Sistema de amizade do online.
//
// Cada jogador tem um CÓDIGO PESSOAL de amigo (gerado uma vez e salvo neste
// aparelho). O pedido de amizade viaja pela rede da sala (LAN ou internet)
// e a lista de amigos aceitos fica salva localmente com nome + código.
// Sem conta na nuvem: a amizade é identificada pelo código pessoal.

const CODE_KEY = 'blockfire-friend-code';
const LIST_KEY = 'blockfire-friends-online-v1';
let memCode = null;
let memList = null;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return key === CODE_KEY ? memCode : memList;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    if (key === CODE_KEY) memCode = value;
    else memList = value;
  }
}

// Aceita "bf-abcd2345", "ABCD2345" etc. e devolve o formato canônico BF-XXXXXX...
export function normalizeFriendCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^BF/, '');
  if (clean.length < 4 || clean.length > 10) return null;
  if (![...clean].every((c) => CODE_CHARS.includes(c))) return null;
  return `BF-${clean}`;
}

// Código pessoal do jogador (gerado uma vez por aparelho).
export function getMyFriendCode() {
  const saved = safeGet(CODE_KEY);
  if (saved && normalizeFriendCode(saved)) return normalizeFriendCode(saved);
  let code = 'BF-';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  safeSet(CODE_KEY, code);
  return code;
}

function readList() {
  try {
    const list = JSON.parse(safeGet(LIST_KEY) || '[]');
    return Array.isArray(list) ? list.filter((f) => f && f.code) : [];
  } catch {
    return [];
  }
}

function writeList(list) {
  safeSet(LIST_KEY, JSON.stringify(list.slice(0, 40)));
}

export function loadFriends() {
  return readList();
}

export function isFriend(code) {
  const wanted = normalizeFriendCode(code);
  return !!wanted && readList().some((f) => f.code === wanted);
}

// Adiciona (ou atualiza o nome de) um amigo. Devolve true se entrou novo.
export function addFriend({ name, code }) {
  const normalized = normalizeFriendCode(code);
  if (!normalized) return false;
  const cleanName = String(name || 'Amigo').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'Amigo';
  const list = readList();
  const existing = list.find((f) => f.code === normalized);
  if (existing) {
    existing.name = cleanName;
    writeList(list);
    return false;
  }
  list.unshift({ name: cleanName, code: normalized, since: new Date().toISOString() });
  writeList(list);
  return true;
}

export function removeFriend(code) {
  const normalized = normalizeFriendCode(code);
  const before = readList();
  const after = before.filter((f) => f.code !== normalized);
  writeList(after);
  return after.length !== before.length;
}

// Texto da notificação de pedido.
export function friendRequestText(name) {
  return `${String(name || 'Alguém').slice(0, 14)} quer ser seu amigo`;
}

// Só para testes: zera código e lista salvos.
export function resetFriendsForTest() {
  memCode = null;
  memList = null;
  try {
    localStorage.removeItem(CODE_KEY);
    localStorage.removeItem(LIST_KEY);
  } catch {
    // sem armazenamento: os fallbacks acima já zeram
  }
}
