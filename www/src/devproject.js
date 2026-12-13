// Projeto do jogo (só no painel DEV): exportar/importar tudo que o jogo
// salva neste aparelho — configurações, progresso (nível/skins), estatísticas,
// squad, HUD, nome/perfil e o mapa CS/dificuldade escolhidos — num único
// arquivo JSON (blockfire-projeto.json) para fazer backup, testar cenários
// ou transferir o estado entre aparelhos.
//
// Nenhuma chave fora da lista conhecida é lida ou escrita.

export const PROJECT_APP = 'BLOCKFIRE-PROJETO';
export const PROJECT_VERSION = 1;

export const PROJECT_KEYS = {
  settings: 'blockfire-settings',
  progress: 'blockfire-progress-v1',
  stats: 'blockfire-stats',
  squad: 'blockfire-squad',
  hud: 'blockfire-hud',
  dif: 'blockfire-dif',
  name: 'blockfire-name',
  profile: 'blockfire-profile',
  lanHost: 'blockfire-lan-host'
};

function defaultStorage(storage) {
  if (storage) return storage;
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function safeGet(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage?.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

// Monta o objeto do projeto a partir do armazenamento deste aparelho.
export function collectProject(storage) {
  const store = defaultStorage(storage);
  const data = {};
  for (const [field, key] of Object.entries(PROJECT_KEYS)) {
    const raw = safeGet(store, key);
    if (raw == null) continue;
    try {
      data[field] = JSON.parse(raw);
    } catch {
      data[field] = raw;
    }
  }
  return {
    app: PROJECT_APP,
    version: PROJECT_VERSION,
    exportedAt: new Date().toISOString(),
    device: typeof navigator !== 'undefined' ? navigator.platform || '' : '',
    data
  };
}

export function buildProjectJson(storage) {
  return JSON.stringify(collectProject(storage), null, 2);
}

// Valida o texto de um projeto importado. Lança Error com mensagem clara
// quando o arquivo não é um projeto do BLOCKFIRE.
export function parseProject(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text ?? ''));
  } catch {
    throw new Error('Não consegui ler o arquivo: não é um JSON válido.');
  }
  if (!parsed || typeof parsed !== 'object' || parsed.app !== PROJECT_APP) {
    throw new Error('Este arquivo não é um projeto do BLOCKFIRE.');
  }
  if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
    throw new Error('Projeto sem dados (campo "data" ausente).');
  }
  const data = {};
  for (const field of Object.keys(PROJECT_KEYS)) {
    if (field in parsed.data) data[field] = parsed.data[field];
  }
  if (!Object.keys(data).length) {
    throw new Error('Projeto sem nenhuma chave conhecida do jogo.');
  }
  return { ...parsed, data };
}

// Aplica o projeto: escreve cada chave conhecida no armazenamento.
// Retorna a lista de campos aplicados.
export function applyProject(project, storage) {
  const store = defaultStorage(storage);
  const applied = [];
  for (const [field, key] of Object.entries(PROJECT_KEYS)) {
    if (!(field in project.data)) continue;
    const value = project.data[field];
    const raw = typeof value === 'string' ? value : JSON.stringify(value);
    if (safeSet(store, key, raw)) applied.push(field);
  }
  return applied;
}
