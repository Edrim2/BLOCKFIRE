// Cliente do modo online (Wi-Fi/LAN) do BLOCKFIRE.
//
// Abre um WebSocket para o mesmo servidor que serviu a página
// (ws://<host-da-página>/ws) ou para o IP do host informado na tela de
// online (útil no APK/Electron, onde não há endereço web).
// Sem servidor por perto, a conexão falha com uma mensagem clara.

export class OnlineClient {
  constructor(opts = {}) {
    this.host = opts.host || '';
    this.ws = null;
    this.handlers = new Map(); // tipo -> Set<fn>
  }

  // Monta a URL do WebSocket a partir do host informado ou da própria página.
  resolveUrl() {
    const host = String(this.host || '').trim().replace(/\/(ws)?\/?$/, '');
    if (host) {
      if (/^wss?:\/\//i.test(host)) return host.includes('/ws') ? host : `${host}/ws`;
      return `ws://${host}/ws`;
    }
    if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${location.host}/ws`;
    }
    return null;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.handlers.get(type)?.delete(fn);
  }

  emit(type, data) {
    for (const fn of this.handlers.get(type) || []) {
      try { fn(data); } catch (err) { console.warn('Online:', err); }
    }
  }

  connect(timeoutMs = 8000) {
    const url = this.resolveUrl();
    if (!url) {
      return Promise.reject(new Error(
        'Sem servidor web nesta tela. Informe o IP do host (quem rodou "npm run lan").'
      ));
    }
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error(`Não consegui conectar em ${url}. O host rodou "npm run lan"? Todos no mesmo Wi-Fi?`));
      }, timeoutMs);

      ws.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error(`Não consegui conectar em ${url}. O host rodou "npm run lan"? Todos no mesmo Wi-Fi?`));
      };
      ws.onmessage = (e) => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        if (!msg || typeof msg !== 'object' || !msg.type) return;
        this.emit(msg.type, msg);
        this.emit('*', msg);
      };
      ws.onclose = () => {
        clearTimeout(timer);
        this.emit('close', {});
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  // Espera a resposta de um pedido (criar/entrar na sala) ou um erro do servidor.
  request(obj, okType, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const offOk = this.on(okType, (msg) => { cleanup(); resolve(msg); });
      const offErr = this.on('error', (msg) => {
        cleanup();
        reject(new Error(msg.message || 'Erro do servidor online.'));
      });
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('O servidor de online não respondeu.'));
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        offOk();
        offErr();
      };
      this.send(obj);
    });
  }

  createRoom(name) {
    return this.request({ type: 'create', name }, 'created');
  }

  joinRoom(code, name) {
    return this.request({ type: 'join', code, name }, 'joined');
  }

  sendState(state) {
    this.send({ type: 'state', ...state });
  }

  sendShot(from, end) {
    this.send({ type: 'shot', from, end });
  }

  sendHit(targetId, damage, head) {
    this.send({ type: 'hit', target: targetId, damage, head: !!head });
  }

  close() {
    try { this.ws?.close(); } catch {}
    this.ws = null;
  }
}
