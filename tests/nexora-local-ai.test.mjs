import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildChatBody,
  extractText,
  generate,
  resolveBaseUrl,
  trimHistory
} from '../src/nexora/local-ai.js';

test('NEXORA local: contrato monta system + histórico + usuário', () => {
  const body = buildChatBody({
    prompt: '  como plantar a bomba?  ',
    systemPrompt: 'Você é a NEXORA.',
    history: [
      { role: 'user', content: 'oi' },
      { role: 'assistant', content: 'olá' }
    ],
    maxTokens: 128,
    temperature: 0.2
  });

  assert.equal(body.messages.length, 4);
  assert.deepEqual(body.messages[0], { role: 'system', content: 'Você é a NEXORA.' });
  assert.deepEqual(body.messages[1], { role: 'user', content: 'oi' });
  assert.deepEqual(body.messages[2], { role: 'assistant', content: 'olá' });
  assert.deepEqual(body.messages[3], { role: 'user', content: 'como plantar a bomba?' });
  assert.equal(body.max_tokens, 128);
  assert.equal(body.temperature, 0.2);
  assert.equal(body.chat_template_kwargs.enable_thinking, false);
  assert.equal('payload' in body, false);
});

test('NEXORA local: rejeita prompt vazio e histórico inválido', () => {
  assert.throws(() => buildChatBody({ prompt: '   ' }), /Digite uma mensagem/);
  assert.throws(
    () => buildChatBody({ prompt: 'oi', history: [{ role: 'root', content: 'x' }] }),
    /Papel inválido/
  );
  assert.throws(
    () => buildChatBody({ prompt: 'oi', maxTokens: 5000 }),
    /maxTokens/
  );
});

test('NEXORA local: extrai texto real e rejeita resposta vazia', () => {
  assert.equal(extractText({ choices: [{ message: { content: ' resposta ' } }] }), 'resposta');
  assert.equal(extractText({ choices: [{ text: 'outro' }] }), 'outro');
  assert.throws(() => extractText({ choices: [] }), /nenhuma resposta/);
  assert.throws(() => extractText({ choices: [{ message: { content: ' ' } }] }), /vazia/);
});

test('NEXORA local: histórico é recortado para resposta rápida', () => {
  const history = Array.from({ length: 20 }, (_, index) => ({
    role: 'user',
    content: `mensagem ${index}`
  }));
  const trimmed = trimHistory(history, 3, 5);
  assert.equal(trimmed.length, 3);
  assert.equal(trimmed[0].content, 'mensa');
  assert.equal(trimmed[2].content, 'mensa');
});

test('NEXORA local: URL base não duplica barra', () => {
  assert.equal(resolveBaseUrl('http://127.0.0.1:9931///'), 'http://127.0.0.1:9931');
  assert.equal(resolveBaseUrl(''), 'http://127.0.0.1:9931');
});

test('NEXORA local: generate usa /v1/chat/completions e não simula resposta', async t => {
  const originalFetch = globalThis.fetch;
  let captured = null;

  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({
      model: 'qwen-local',
      choices: [{ message: { content: 'Resposta real do modelo.' } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  t.after(() => { globalThis.fetch = originalFetch; });

  const result = await generate({
    prompt: 'dica de Dust2',
    systemPrompt: 'Responda em português.',
    baseUrl: 'http://127.0.0.1:9931/'
  });

  assert.equal(captured.url, 'http://127.0.0.1:9931/v1/chat/completions');
  const body = JSON.parse(captured.options.body);
  assert.equal(body.messages.at(-1).content, 'dica de Dust2');
  assert.equal('payload' in body, false);
  assert.equal(result.text, 'Resposta real do modelo.');
  assert.equal(result.provider, 'local');
  assert.equal(result.model, 'qwen-local');
});

test('NEXORA local: erro HTTP vira exceção, não resposta inventada', async t => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('offline', { status: 503 });
  t.after(() => { globalThis.fetch = originalFetch; });

  await assert.rejects(
    () => generate({ prompt: 'oi', baseUrl: 'http://127.0.0.1:9931' }),
    /HTTP 503/
  );
});

test('NEXORA persona: contexto do jogo é curto e sem valores inventados', async () => {
  const { buildGameSystemPrompt, NEXORA_GAME_PROMPT } = await import('../src/nexora/persona.js');

  assert.equal(buildGameSystemPrompt(), NEXORA_GAME_PROMPT);

  const prompt = buildGameSystemPrompt({
    mode: 'CS com bomba',
    map: 'POEIRA',
    phase: 'live',
    weapon: 'FUZIL',
    hp: 87.6,
    kills: 3,
    x: 12.4,
    z: -8.6,
    extra: { token: 'não deve aparecer' }
  });

  assert.match(prompt, /Modo atual: CS com bomba/);
  assert.match(prompt, /Mapa atual: POEIRA/);
  assert.match(prompt, /Fase da rodada: live/);
  assert.match(prompt, /Arma equipada: FUZIL/);
  assert.match(prompt, /Vida do jogador: 88/);
  assert.match(prompt, /Abates do jogador: 3/);
  assert.match(prompt, /x 12, z -9/);
  assert.equal(prompt.includes('undefined'), false);
  assert.equal(prompt.includes('não deve aparecer'), false);
});
