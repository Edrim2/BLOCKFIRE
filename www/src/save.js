// Progresso do jogador: perfil (nome + PIN), estatísticas, resultados do squad,
// configurações e disposição da tela. Salvo num arquivo BLOCKFIRE/progresso.json
// na pasta Documentos do celular (APK, via Capacitor Filesystem). No navegador,
// exporta e importa o arquivo manualmente.

const PROFILE_KEY = 'blockfire-profile';
const KEYS = ['blockfire-stats', 'blockfire-squad', 'blockfire-settings', 'blockfire-hud', 'blockfire-dif', 'blockfire-name'];
const FILE = 'BLOCKFIRE/progresso.json';

export function isNative() {
  return !!window.Capacitor?.isNativePlatform?.();
}

// Hash simples do PIN (não é segurança forte, só evita ler o PIN em texto puro)
export function hashPin(pin) {
  let h = 2166136261;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function getProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  } catch (err) {
    return null;
  }
}

export function createProfile(name, pin) {
  const profile = { name, pin: hashPin(pin) };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem('blockfire-name', name);
  } catch (err) {
    // Sem armazenamento, o perfil vale só nesta sessão
  }
  return profile;
}

export function checkPin(pin) {
  const p = getProfile();
  return !!p && p.pin === hashPin(pin);
}

// Junta tudo que é do jogador num objeto só
function collect() {
  const data = { profile: getProfile(), savedAt: new Date().toISOString() };
  for (const key of KEYS) {
    try {
      data[key] = JSON.parse(localStorage.getItem(key) || 'null');
    } catch (err) {
      data[key] = localStorage.getItem(key);
    }
  }
  return data;
}

// Escreve os dados de volta no localStorage
function apply(data) {
  if (!data) return;
  try {
    if (data.profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(data.profile));
    for (const key of KEYS) {
      if (data[key] !== undefined && data[key] !== null) {
        const value = typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]);
        localStorage.setItem(key, value);
      }
    }
  } catch (err) {
    // Sem armazenamento, nada é restaurado
  }
}

// Plugin nativo de arquivos do Capacitor (exposto pelo próprio app, sem import)
function fs() {
  return window.Capacitor?.Plugins?.Filesystem;
}

// Ao abrir: se for o APK e houver arquivo salvo, restaura o progresso
export async function loadProgress() {
  if (!isNative() || !fs()) return false;
  try {
    const r = await fs().readFile({ path: FILE, directory: 'DOCUMENTS', encoding: 'utf8' });
    apply(JSON.parse(r.data));
    return true;
  } catch (err) {
    return false; // Ainda não tem arquivo salvo
  }
}

// Salva o progresso no arquivo (APK) e no navegador
export async function saveProgress() {
  const json = JSON.stringify(collect());
  if (!isNative() || !fs()) return;
  try {
    await fs().mkdir({ path: 'BLOCKFIRE', directory: 'DOCUMENTS', recursive: true }).catch(() => {});
    await fs().writeFile({ path: FILE, directory: 'DOCUMENTS', data: json, encoding: 'utf8', recursive: true });
  } catch (err) {
    console.warn('Não foi possível salvar o progresso:', err);
  }
}

// Exporta para um arquivo que você pode guardar ou levar para outro celular
export function exportProgress() {
  const blob = new Blob([JSON.stringify(collect(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'progresso.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Importa um arquivo exportado antes e recarrega o jogo
export function importProgress() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(false);
      try {
        apply(JSON.parse(await file.text()));
        resolve(true);
      } catch (err) {
        resolve(false);
      }
    };
    input.click();
  });
}
