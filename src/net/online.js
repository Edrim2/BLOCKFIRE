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
  // Host digitado sem porta ganha a porta do servidor LAN (8080):
  // "192.168.0.10" vira ws://192.168.0.10:8080/ws.
  resolveUrl() {
    const raw = String(this.host || '').trim().replace(/\s+/g, '');
    if (raw) {
      let proto = 'ws:';
      let host = raw;
      if (/^wss:\/\//i.test(host)) { proto = 'wss:'; host = host.slice(6); }
      else if (/^ws:\/\//i.test(host)) { host = host.slice(5); }
      else if (/^https?:\/\//i.test(host)) { host = host.replace(/^https?:\/\//i, ''); }
      host = host.split('/')[0]; // descarta caminho/porta inválida após a barra
      if (host.startsWith('[')) { // IPv6 entre colchetes
        if (!/\]:\d+$/.test(host)) host = `${host}:8080`;
      } else if (!host.includes(':')) {
        host = `${host}:8080`;
      } else if (/:[^\d]/.test(host)) {
        host = `${host.replace(/:[^\d]*$/, '')}:8080`;
      }
      return `${proto}//${host}/ws`;
    }
    if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
      // No APK (Capacitor) a página é https://localhost sem porta: não há
      // servidor ali. Conectar em wss://localhost/ws sempre falha — quem
      // usa o APK precisa informar o IP do host no campo da tela de online.
      const isLocal = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
      if (isLocal && !location.port) return null;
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
        'Sem servidor nesta tela (APK). Preencha o campo "IP do host:porta" com o IP de quem rodou "npm run lan" (ex.: 192.168.0.10:8080). Ou abra o jogo no navegador pelo endereço que o host mostrar.'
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
        reject(new Error(`Não consegui conectar em ${url}. Confira: o host rodou "npm run lan" e está com o terminal aberto? IP e porta (8080) certos? Todos no mesmo Wi-Fi?`));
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

  createRoom(name, settings, mode) {
    return this.request({ type: 'create', name, settings, mode }, 'created');
  }

  // Parede de gelo criada: os outros jogadores veem a mesma parede.
  sendIce(x, z, sx, sz) {
    this.send({ type: 'ice', x, z, sx, sz });
  }

  // Amizade: pedido para um jogador ou resposta (aceitar/recusar).
  sendFriendRequest(targetId, name, code) {
    this.send({ type: 'friend-request', target: targetId, name, code });
  }

  sendFriendResponse(targetId, accepted, name, code) {
    this.send({
      type: accepted ? 'friend-accept' : 'friend-reject',
      target: targetId,
      name,
      code
    });
  }

  // Emote físico (acenar/dançar/pular/joia/apontar/sentar): o servidor repassa.
  sendEmote(emote) {
    if (['wave', 'dance', 'jump', 'thumb', 'point', 'sit'].includes(emote)) {
      this.send({ type: 'emote', emote });
    }
  }

  joinRoom(code, name) {
    return this.request({ type: 'join', code, name }, 'joined');
  }

  // Reconexão após queda: fecha o socket velho, conecta de novo e entra
  // na mesma sala (o servidor cria um jogador novo; o placar volta ao zero
  // para este aparelho, mas a partida continua para todo mundo).
  async reconnect(code, name) {
    this.close();
    await this.connect(6000);
    return this.joinRoom(code, name);
  }

  // Host pede o começo da partida (o servidor avisa todo mundo).
  startMatch() {
    this.send({ type: 'start' });
  }

  // Host pede a revanche depois do fim da partida (volta ao lobby, placar zerado).
  rematch() {
    this.send({ type: 'rematch' });
  }

  // Chat rápido: frase curta pré-pronta do menu "FALAR".
  sendChat(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (clean) this.send({ type: 'chat', text: clean });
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
