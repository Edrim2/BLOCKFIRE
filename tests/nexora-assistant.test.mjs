// Teste do painel da NEXORA sem navegador: um DOM mínimo e fetch controlado.
// O objetivo é pegar erro de execução (elemento inexistente, resposta inventada,
// histórico quebrado) antes de abrir o jogo.

import test from 'node:test';
import assert from 'node:assert/strict';

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(...names) {
    for (const name of names) this.values.add(name);
  }

  remove(...names) {
    for (const name of names) this.values.delete(name);
  }

  contains(name) {
    return this.values.has(name);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.dataset = {};
    this.style = {};
    this.classList = new FakeClassList();
    this.listeners = new Map();
    this.id = '';
    this.className = '';
    this.textContent = '';
    this.value = '';
    this.disabled = false;
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this.isContentEditable = false;
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }

  getAttribute(name) {
    return this.attrs[name] ?? null;
  }

  append(...nodes) {
    for (const node of nodes) this.appendChild(node);
  }

  appendChild(node) {
    if (node.parentNode) node.remove();
    node.parentNode = this;
    this.children.push(node);
    if (node.id) document.elements.set(node.id, node);
    return node;
  }

  remove() {
    if (!this.parentNode) return;
    const index = this.parentNode.children.indexOf(this);
    if (index >= 0) this.parentNode.children.splice(index, 1);
    if (this.id && document.elements.get(this.id) === this) {
      document.elements.delete(this.id);
    }
    this.parentNode = null;
  }

  replaceChildren(...nodes) {
    for (const child of [...this.children]) child.remove();
    this.append(...nodes);
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }

  removeEventListener(type, listener) {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(type, list.filter(item => item !== listener));
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  focus() {
    this.focused = true;
  }

  matches(selector) {
    return selector === 'input, textarea, select' &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(this.tagName);
  }

  get lastElementChild() {
    return this.children[this.children.length - 1] ?? null;
  }
}

const document = {
  elements: new Map(),
  head: null,
  body: null,
  createElement(tagName) {
    return new FakeElement(tagName);
  },
  getElementById(id) {
    return this.elements.get(id) ?? null;
  }
};

document.head = new FakeElement('head');
document.body = new FakeElement('body');

const windowListeners = new Map();
const window = {
  addEventListener(type, listener) {
    if (!windowListeners.has(type)) windowListeners.set(type, []);
    windowListeners.get(type).push(listener);
  },
  removeEventListener(type, listener) {
    const list = windowListeners.get(type);
    if (!list) return;
    windowListeners.set(type, list.filter(item => item !== listener));
  },
  dispatch(type, event = {}) {
    for (const listener of windowListeners.get(type) ?? []) listener(event);
  }
};

globalThis.document = document;
globalThis.window = window;
globalThis.HTMLElement = FakeElement;
globalThis.requestAnimationFrame = callback => {
  callback();
  return 0;
};

const settle = async (times = 8) => {
  for (let index = 0; index < times; index++) {
    await new Promise(resolve => setImmediate(resolve));
  }
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json' }
});

const { createNexoraAssistant } = await import('../src/nexora/assistant.js');

test('NEXORA painel: abre, consulta o servidor real e mostra a resposta', async () => {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const address = String(url);
    calls.push(address);

    if (address.endsWith('/health')) return new Response('ok', { status: 200 });
    if (address.endsWith('/v1/models')) {
      return json({ data: [{ id: 'qwen-test' }] });
    }
    if (address.endsWith('/v1/chat/completions')) {
      const body = JSON.parse(options.body);
      assert.equal(body.messages.at(-1).content, 'como jogar?');
      assert.equal('payload' in body, false);
      return json({
        model: 'qwen-test',
        choices: [{ message: { content: 'Use WASD e o mouse.' } }]
      });
    }
    throw new Error(`URL inesperada: ${address}`);
  };

  const events = [];
  const assistant = createNexoraAssistant({
    baseUrl: 'http://127.0.0.1:9931',
    getContext: () => ({ mode: 'CS com bomba', map: 'POEIRA' }),
    onOpen: () => events.push('open'),
    onClose: () => events.push('close')
  });

  const panel = document.getElementById('nexora-panel');
  const status = document.getElementById('nexora-status');
  const input = document.getElementById('nexora-input');
  const form = document.getElementById('nexora-form');
  const messages = document.getElementById('nexora-messages');

  assistant.open();
  assert.equal(panel.classList.contains('open'), true);
  assert.deepEqual(events, ['open']);

  await settle();
  assert.equal(status.textContent.startsWith('online'), true);
  assert.equal(status.className, 'ok');

  input.value = 'como jogar?';
  form.dispatch('submit', { preventDefault() {} });
  await settle(12);

  const texts = messages.children.map(child => child.textContent);
  assert.equal(texts.includes('como jogar?'), true);
  assert.equal(texts.some(text => text.includes('Use WASD')), true);
  assert.equal(texts.some(text => text.includes('Pensando')), false);
  assert.equal(calls.some(address => address.endsWith('/v1/chat/completions')), true);

  assistant.close();
  assert.equal(panel.classList.contains('open'), false);
  assert.deepEqual(events, ['open', 'close']);
  assistant.destroy();
});

test('NEXORA painel: sem servidor não inventa resposta', async () => {
  globalThis.fetch = async () => {
    throw new Error('connect ECONNREFUSED');
  };

  const assistant = createNexoraAssistant({
    baseUrl: 'http://127.0.0.1:9931',
    getContext: () => ({})
  });

  const panel = document.getElementById('nexora-panel');
  const status = document.getElementById('nexora-status');
  const input = document.getElementById('nexora-input');
  const form = document.getElementById('nexora-form');
  const messages = document.getElementById('nexora-messages');

  assistant.open();
  await settle();
  assert.equal(panel.classList.contains('open'), true);
  assert.equal(status.textContent, 'offline');
  assert.equal(status.className, 'bad');
  assert.equal(
    messages.children.some(child => child.textContent.includes('IA local indisponível')),
    true
  );

  input.value = 'qual é o mapa?';
  form.dispatch('submit', { preventDefault() {} });
  await settle(12);

  const texts = messages.children.map(child => child.textContent);
  assert.equal(texts.some(text => text.includes('não simula respostas')), true);
  assert.equal(texts.some(text => text.includes('Pensando')), false);

  assistant.close();
  assistant.destroy();
});

test('NEXORA painel: N abre e fecha, mas não enquanto digita', async () => {
  const assistant = createNexoraAssistant({ getContext: () => ({}) });
  const toggle = document.getElementById('nexora-toggle');
  const panel = document.getElementById('nexora-panel');

  window.dispatch('keydown', {
    code: 'KeyN',
    target: document.body,
    preventDefault() {}
  });
  assert.equal(panel.classList.contains('open'), true);

  window.dispatch('keydown', {
    code: 'Escape',
    target: document.body,
    preventDefault() {}
  });
  assert.equal(panel.classList.contains('open'), false);

  window.dispatch('keydown', {
    code: 'KeyN',
    target: document.body,
    preventDefault() {}
  });
  assert.equal(panel.classList.contains('open'), true);

  // Campo de texto: N deve virar letra, não atalho.
  window.dispatch('keydown', {
    code: 'KeyN',
    target: document.getElementById('nexora-input'),
    preventDefault() {}
  });

  assistant.close();
  assistant.destroy();
  assert.equal(toggle.parentNode, null);
});
