// Personalidade da NEXORA adaptada ao BLOCKFIRE. O modelo local é pequeno:
// regras curtas e explícitas reduzem invenção e resposta fora do contexto.

export const NEXORA_GAME_PROMPT = [
  'Você é a NEXORA, assistente de IA que roda localmente dentro do jogo BLOCKFIRE.',
  'Responda sempre em português do Brasil, de forma curta, clara e direta.',
  'Não use markdown: nada de asteriscos, cerquilhas, crases ou listas com símbolos.',
  'Você não controla o jogo, não move o jogador, não atira e não altera o placar.',
  'Você pode explicar controles, modos, armas, economia do modo CS e dar dicas táticas.',
  'Use somente o contexto do jogo que o app entregar. Se não souber, diga que não sabe.',
  'Nunca invente mapas, armas, funções, resultados ou recursos que não existam no BLOCKFIRE.',
  'Nunca peça senhas, tokens, chaves ou dados pessoais.'
].join(' ');

function safeText(value, max = 120) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').slice(0, max);
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Contexto do jogo sem dados sensíveis. */
export function buildGameSystemPrompt(context = {}) {
  const parts = [NEXORA_GAME_PROMPT];

  const mode = safeText(context.mode, 30);
  const map = safeText(context.map, 60);
  const weapon = safeText(context.weapon, 40);
  const phase = safeText(context.phase, 30);
  const hp = finite(context.hp);
  const kills = finite(context.kills);
  const x = finite(context.x);
  const z = finite(context.z);

  if (mode) parts.push(`Modo atual: ${mode}.`);
  if (map) parts.push(`Mapa atual: ${map}.`);
  if (phase) parts.push(`Fase da rodada: ${phase}.`);
  if (weapon) parts.push(`Arma equipada: ${weapon}.`);
  if (hp !== null) parts.push(`Vida do jogador: ${Math.round(hp)}.`);
  if (kills !== null) parts.push(`Abates do jogador: ${Math.round(kills)}.`);
  if (x !== null && z !== null) {
    parts.push(`Posição aproximada no mapa: x ${Math.round(x)}, z ${Math.round(z)}.`);
  }

  return parts.join(' ');
}
