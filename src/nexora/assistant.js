// Painel da NEXORA dentro do BLOCKFIRE.
// A IA é real e local: o painel só responde quando o llama.cpp responde.
// Sem servidor, ele mostra o erro e não inventa uma resposta.

import { generate, getStatus, trimHistory } from './local-ai.js';
import { buildGameSystemPrompt } from './persona.js';

const STYLE_ID = 'nexora-style';

function installStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #nexora-toggle {
      position: fixed; top: 124px; left: 14px; z-index: 55;
      border: 1px solid #a78bfa; border-radius: 999px;
      background: linear-gradient(135deg, #2a1458, #14285f);
      color: #f5f3ff; font: 900 12px system-ui, Arial, sans-serif;
      letter-spacing: 0.8px; padding: 10px 14px; cursor: pointer;
      box-shadow: 0 8px 26px #0008, 0 0 0 1px #ffffff14 inset;
      pointer-events: auto; touch-action: manipulation;
    }
    #nexora-toggle[aria-expanded="true"] {
      background: linear-gradient(135deg, #4c1d95, #1d4ed8);
    }
    #nexora-panel {
      position: fixed; top: 58px; right: 12px; z-index: 56;
      width: min(92vw, 390px); max-height: min(72vh, 610px);
      display: none; flex-direction: column; overflow: hidden;
      border: 1px solid #8b5cf6aa; border-radius: 14px;
      background: #090b1af2; color: #eef2ff;
      font: 13px/1.45 system-ui, Arial, sans-serif;
      box-shadow: 0 24px 70px #000b, 0 0 0 1px #ffffff10 inset;
      pointer-events: auto; touch-action: manipulation;
    }
    #nexora-panel.open { display: flex; }
    #nexora-head {
      display: flex; align-items: center; gap: 8px;
      padding: 11px 12px; border-bottom: 1px solid #ffffff14;
      background: linear-gradient(135deg, #1d1146, #0f2452);
    }
    #nexora-head strong { letter-spacing: 1.4px; font-size: 12px; }
    #nexora-status { margin-left: auto; font-size: 10px; color: #c4b5fd; }
    #nexora-status.ok { color: #86efac; }
    #nexora-status.bad { color: #fca5a5; }
    #nexora-close {
      border: 0; border-radius: 7px; background: #ffffff18; color: #fff;
      padding: 5px 8px; font-weight: 800; cursor: pointer;
    }
    #nexora-messages {
      padding: 10px; overflow-y: auto; flex: 1;
      display: flex; flex-direction: column; gap: 8px;
      min-height: 90px; max-height: 420px;
    }
    .nexora-msg {
      border-radius: 9px; padding: 8px 10px; white-space: pre-wrap;
      word-break: break-word; user-select: text;
    }
    .nexora-msg.user { align-self: flex-end; max-width: 88%; background: #3730a3; }
    .nexora-msg.assistant { align-self: flex-start; max-width: 92%; background: #161b34; border: 1px solid #ffffff12; }
    .nexora-msg.system { align-self: stretch; background: #2a111a; border: 1px solid #f8717144; color: #fecaca; font-size: 12px; }
    #nexora-form { display: flex; gap: 7px; padding: 9px; border-top: 1px solid #ffffff14; }
    #nexora-input {
      flex: 1; min-width: 0; resize: none; min-height: 40px; max-height: 105px;
      border: 1px solid #ffffff24; border-radius: 9px; background: #0c1024;
      color: #fff; padding: 9px 10px; font: 13px/1.35 system-ui, Arial, sans-serif;
    }
    #nexora-input:focus { outline: 2px solid #8b5cf6aa; border-color: #8b5cf6; }
    #nexora-send, #nexora-clear {
      border: 0; border-radius: 9px; font-weight: 900; cursor: pointer;
      padding: 9px 11px; touch-action: manipulation;
    }
    #nexora-send { background: #8b5cf6; color: #fff; }
    #nexora-send:disabled { opacity: 0.45; cursor: default; }
    #nexora-clear { background: #ffffff14; color: #cbd5e1; }
    #nexora-hint { padding: 0 10px 8px; color: #94a3b8; font-size: 10px; }
    @media (max-width: 720px) {
      #nexora-panel { top: 52px; right: 8px; width: calc(100vw - 16px); max-height: 66vh; }
    }
  `;
  document.head.appendChild(style);
}

export function createNexoraAssistant({
  getContext = () => ({}),
  onOpen = () => {},
  onClose = () => {},
  baseUrl
} = {}) {
  installStyles();

  const toggle = document.createElement('button');
  toggle.id = 'nexora-toggle';
  toggle.type = 'button';
  toggle.dataset.nexoraUi = 'true';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = 'NEXORA (N)';

  const panel = document.createElement('section');
  panel.id = 'nexora-panel';
  panel.dataset.nexoraUi = 'true';
  panel.setAttribute('aria-label', 'Assistente NEXORA');

  const head = document.createElement('div');
  head.id = 'nexora-head';
  const title = document.createElement('strong');
  title.textContent = 'NEXORA · IA LOCAL';
  const statusEl = document.createElement('span');
  statusEl.id = 'nexora-status';
  statusEl.textContent = 'verificando...';
  const closeBtn = document.createElement('button');
  closeBtn.id = 'nexora-close';
  closeBtn.type = 'button';
  closeBtn.textContent = 'FECHAR';
  head.append(title, statusEl, closeBtn);

  const messagesEl = document.createElement('div');
  messagesEl.id = 'nexora-messages';
  messagesEl.setAttribute('aria-live', 'polite');

  const form = document.createElement('form');
  form.id = 'nexora-form';
  const input = document.createElement('textarea');
  input.id = 'nexora-input';
  input.rows = 2;
  input.placeholder = 'Pergunte sobre o jogo...';
  input.setAttribute('aria-label', 'Mensagem para a NEXORA');
  const sendBtn = document.createElement('button');
  sendBtn.id = 'nexora-send';
  sendBtn.type = 'submit';
  sendBtn.textContent = 'ENVIAR';
  const clearBtn = document.createElement('button');
  clearBtn.id = 'nexora-clear';
  clearBtn.type = 'button';
  clearBtn.textContent = 'LIMPAR';
  form.append(input, sendBtn, clearBtn);

  const hint = document.createElement('div');
  hint.id = 'nexora-hint';
  hint.textContent = 'IA local em 127.0.0.1:9931. N não controla o jogo.';

  panel.append(head, messagesEl, form, hint);
  document.body.append(toggle, panel);

  let isOpen = false;
  let busy = false;
  let history = [];
  let activeController = null;
  let status = null;

  function setStatus(state, text) {
    statusEl.className = state === 'ok' ? 'ok' : state === 'bad' ? 'bad' : '';
    statusEl.textContent = text;
  }

  function appendMessage(role, text) {
    const el = document.createElement('div');
    el.className = `nexora-msg ${role}`;
    el.textContent = text;
    messagesEl.appendChild(el);
    requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
    return el;
  }

  function addSystemNote(text) {
    return appendMessage('system', text);
  }

  async function refreshStatus() {
    if (status?.available) return status;
    setStatus('', 'verificando...');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      status = await getStatus(baseUrl, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    if (status.available) {
      setStatus('ok', status.model ? `online · ${status.model}` : 'online');
    } else {
      setStatus('bad', 'offline');
    }
    return status;
  }

  function setBusy(value) {
    busy = value;
    sendBtn.disabled = value;
    input.disabled = value;
    sendBtn.textContent = value ? '...' : 'ENVIAR';
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'FECHAR NEXORA (N)';
    onOpen();

    if (history.length === 0) {
      addSystemNote(
        'NEXORA local. O jogo pausa enquanto este painel está aberto. ' +
        'Se o servidor não estiver rodando em 127.0.0.1:9931, não haverá resposta.'
      );
    }

    refreshStatus().then(current => {
      if (!current.available) {
        addSystemNote(
          `IA local indisponível. ${current.message} ` +
          'Inicie o llama.cpp em 127.0.0.1:9931 e tente novamente.'
        );
      }
    });

    requestAnimationFrame(() => input.focus());
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    panel.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'NEXORA (N)';
    activeController?.abort();
    activeController = null;
    setBusy(false);
    onClose();
  }

  function toggleOpen() {
    if (isOpen) close();
    else open();
  }

  async function send() {
    if (busy) return;
    const text = input.value.trim();
    if (!text) return;

    const current = status?.available ? status : await refreshStatus();
    if (!current.available) {
      addSystemNote(
        `Não é possível gerar agora. ${current.message} ` +
        'A NEXORA não simula respostas sem o modelo local.'
      );
      return;
    }

    input.value = '';
    const thinkingEl = addSystemNote('Pensando com o modelo local...');
    const userMessage = { role: 'user', content: text };
    history.push(userMessage);
    appendMessage('user', text);
    setBusy(true);

    activeController = new AbortController();
    const timer = setTimeout(() => activeController?.abort(), 60000);

    try {
      const result = await generate({
        prompt: text,
        history: trimHistory(history.slice(0, -1)),
        systemPrompt: buildGameSystemPrompt(getContext()),
        maxTokens: 256,
        temperature: 0.6,
        baseUrl,
        signal: activeController.signal
      });

      history.push({ role: 'assistant', content: result.text });
      // Remove o aviso "Pensando..." e mostra a resposta real.
      thinkingEl.remove();
      appendMessage('assistant', result.text);
    } catch (error) {
      thinkingEl.remove();
      if (error?.name === 'AbortError') {
        if (isOpen) addSystemNote('Geração cancelada.');
      } else {
        const reason = error instanceof Error ? error.message : String(error);
        addSystemNote(`Falha na IA local: ${reason}`);
        setStatus('bad', 'erro');
        status = null;
      }
    } finally {
      clearTimeout(timer);
      activeController = null;
      setBusy(false);
      if (isOpen) requestAnimationFrame(() => input.focus());
    }
  }

  function clear() {
    activeController?.abort();
    activeController = null;
    history = [];
    messagesEl.replaceChildren();
    setBusy(false);
    addSystemNote('Conversa limpa. A NEXORA continua usando apenas o modelo local.');
  }

  function onKeyDown(event) {
    const target = event.target;
    const typing = target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);

    if (event.code === 'Escape' && isOpen) {
      event.preventDefault();
      close();
      return;
    }

    if (event.code === 'KeyN' && !event.repeat && !typing &&
        !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      toggleOpen();
    }
  }

  toggle.addEventListener('click', toggleOpen);
  closeBtn.addEventListener('click', close);
  form.addEventListener('submit', event => {
    event.preventDefault();
    send();
  });
  clearBtn.addEventListener('click', clear);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  });
  window.addEventListener('keydown', onKeyDown);

  return {
    open,
    close,
    toggle: toggleOpen,
    isOpen: () => isOpen,
    refreshStatus,
    getStatus: () => status,
    destroy() {
      close();
      window.removeEventListener('keydown', onKeyDown);
      toggle.remove();
      panel.remove();
    }
  };
}
