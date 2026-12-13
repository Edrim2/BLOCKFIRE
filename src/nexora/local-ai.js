// Contrato LocalAI da NEXORA, em JavaScript puro para o BLOCKFIRE.
// Fala com o llama.cpp local (OpenAI-compatible) em 127.0.0.1:9931.
// Não existe resposta simulada: se o servidor não estiver disponível, o erro
// é mostrado ao jogador e o painel continua indisponível.

export const CONTRACT_VERSION = '1.0.0';
export const LOCAL_AI_SERVER = 'http://127.0.0.1:9931';

export const DEFAULT_MAX_TOKENS = 256;
export const MAX_TOKENS = 4096;
export const MAX_PROMPT_CHARS = 32000;
export const MAX_HISTORY_ENTRIES = 100;

const ROLES = new Set(['system', 'user', 'assistant']);

export function resolveBaseUrl(baseUrl) {
  const raw = typeof baseUrl === 'string' && baseUrl.trim()
    ? baseUrl.trim()
    : LOCAL_AI_SERVER;
  return raw.replace(/\/+$/, '');
}

function assertPrompt(prompt) {
  if (typeof prompt !== 'string') {
    throw new Error('A mensagem precisa ser texto.');
  }
  const value = prompt.trim();
  if (!value) throw new Error('Digite uma mensagem antes de enviar.');
  if (value.length > MAX_PROMPT_CHARS) {
    throw new Error(`A mensagem passa de ${MAX_PROMPT_CHARS} caracteres.`);
  }
  return value;
}

function normalizeHistory(history) {
  if (history == null) return [];
  if (!Array.isArray(history)) throw new Error('O histórico precisa ser uma lista.');

  return history.slice(-MAX_HISTORY_ENTRIES).map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Mensagem ${index + 1} do histórico é inválida.`);
    }
    if (!ROLES.has(item.role)) {
      throw new Error(`Papel inválido no histórico: ${String(item.role)}.`);
    }
    if (typeof item.content !== 'string') {
      throw new Error(`Conteúdo inválido no histórico (${index + 1}).`);
    }
    return { role: item.role, content: item.content.slice(0, 8000) };
  });
}

function normalizeMaxTokens(value) {
  if (value == null) return DEFAULT_MAX_TOKENS;
  if (!Number.isInteger(value) || value < 1 || value > MAX_TOKENS) {
    throw new Error(`maxTokens precisa ser inteiro entre 1 e ${MAX_TOKENS}.`);
  }
  return value;
}

function normalizeTemperature(value) {
  if (value == null) return 0.7;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 2) {
    throw new Error('temperature precisa estar entre 0 e 2.');
  }
  return value;
}

/** Monta o corpo aceito pelo llama.cpp. `payload` legado não é aceito. */
export function buildChatBody({
  prompt,
  history = [],
  systemPrompt = '',
  maxTokens = DEFAULT_MAX_TOKENS,
  temperature = 0.7
} = {}) {
  const messages = [];
  if (typeof systemPrompt === 'string' && systemPrompt.trim()) {
    messages.push({ role: 'system', content: systemPrompt.trim().slice(0, 8000) });
  }
  messages.push(...normalizeHistory(history));
  messages.push({ role: 'user', content: assertPrompt(prompt) });

  return {
    messages,
    max_tokens: normalizeMaxTokens(maxTokens),
    temperature: normalizeTemperature(temperature),
    chat_template_kwargs: { enable_thinking: false }
  };
}

/** Extrai o texto de uma resposta OpenAI-compatible; rejeita vazio. */
export function extractText(response) {
  if (!response || typeof response !== 'object') {
    throw new Error('Resposta inválida do servidor local.');
  }
  const choices = response.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error('O servidor local não retornou nenhuma resposta.');
  }
  const first = choices[0];
  const content = first && typeof first === 'object'
    ? (first.message && typeof first.message === 'object' ? first.message.content : first.text)
    : null;

  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('O servidor local retornou uma resposta vazia.');
  }
  return content.trim();
}

export function extractModel(response) {
  return response && typeof response === 'object' && typeof response.model === 'string'
    ? response.model
    : null;
}

/** Mantém a conversa curta para o modelo pequeno responder rápido. */
export function trimHistory(history, maxEntries = 10, maxChars = 4000) {
  if (!Array.isArray(history)) return [];
  return history.slice(-maxEntries).map(item => ({
    role: item.role,
    content: String(item.content ?? '').slice(0, maxChars)
  }));
}

/** Consulta real do servidor local. Nunca inventa "disponível". */
export async function getStatus(baseUrl, { signal } = {}) {
  const url = resolveBaseUrl(baseUrl);
  const unavailable = message => ({
    available: false,
    engine: 'llama.cpp',
    model: null,
    message,
    server: url,
    contractVersion: CONTRACT_VERSION
  });

  try {
    const health = await fetch(`${url}/health`, { cache: 'no-store', signal });
    if (!health.ok) return unavailable(`Servidor local respondeu HTTP ${health.status}.`);

    let model = null;
    try {
      const models = await fetch(`${url}/v1/models`, { cache: 'no-store', signal });
      if (models.ok) {
        const data = await models.json();
        const id = data?.data?.[0]?.id;
        if (typeof id === 'string' && id) model = id;
      }
    } catch {
      // O /health já respondeu: o modelo é opcional para o status.
    }

    return {
      available: true,
      engine: 'llama.cpp',
      model,
      message: 'Servidor local conectado.',
      server: url,
      contractVersion: CONTRACT_VERSION
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return unavailable(`Servidor local indisponível: ${reason}`);
  }
}

/** Gera uma resposta real. Lança erro se o servidor não responder. */
export async function generate({
  prompt,
  history = [],
  systemPrompt = '',
  maxTokens = DEFAULT_MAX_TOKENS,
  temperature = 0.7,
  baseUrl,
  signal
} = {}) {
  const url = resolveBaseUrl(baseUrl);
  const body = buildChatBody({ prompt, history, systemPrompt, maxTokens, temperature });

  const response = await fetch(`${url}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    throw new Error(`Servidor local respondeu HTTP ${response.status}.`);
  }

  const data = await response.json();
  return {
    text: extractText(data),
    provider: 'local',
    model: extractModel(data),
    contractVersion: CONTRACT_VERSION
  };
}
