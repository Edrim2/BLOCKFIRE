// Conexão online: fala com o servidor de sinalização (para achar o amigo pelo código)
// e depois conecta os dois celulares direto por WebRTC. O jogo não passa pelo servidor.

// Troque pelo endereço do seu servidor no Render (começa com wss:// e termina em .onrender.com)
export const SERVER_URL = 'wss://blockfire-xutk.onrender.com';

const RTC = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export class Net {
  constructor() {
    this.ws = null;
    this.pc = null;
    this.ch = null;
    this.role = null;
    this.onState = () => {};    // 'open' | 'closed'
    this.onMessage = () => {};  // mensagens do jogo
    this.onInfo = () => {};     // { code } | { error } | { joined } | { waiting }
  }

  // Abre a conexão com o servidor de sinalização
  connect() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === 1) return resolve();
      this.ws = new WebSocket(SERVER_URL);
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error('Não consegui falar com o servidor. Confira o endereço e a internet.'));
      this.ws.onmessage = (e) => {
        try {
          this.handleSignal(JSON.parse(e.data));
        } catch (err) {
          // Mensagem inválida é ignorada
        }
      };
    });
  }

  sendServer(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }

  async createRoom() {
    await this.connect();
    this.role = 'host';
    this.sendServer({ type: 'create' });
  }

  async joinRoom(code) {
    await this.connect();
    this.role = 'guest';
    this.sendServer({ type: 'join', code });
  }

  makePC() {
    this.pc = new RTCPeerConnection(RTC);
    this.pc.onicecandidate = (e) => {
      if (e.candidate) this.sendServer({ type: 'signal', data: { ice: e.candidate } });
    };
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      if (s === 'connected') this.onState('open');
      if (s === 'failed' || s === 'disconnected' || s === 'closed') this.onState('closed');
    };
    return this.pc;
  }

  bind(ch) {
    this.ch = ch;
    ch.onmessage = (e) => {
      try {
        this.onMessage(JSON.parse(e.data));
      } catch (err) {
        // Mensagem inválida é ignorada
      }
    };
  }

  async handleSignal(msg) {
    if (msg.type === 'created') return this.onInfo({ code: msg.code });
    if (msg.type === 'error') return this.onInfo({ error: msg.message });
    if (msg.type === 'joined') return this.onInfo({ waiting: true });
    if (msg.type === 'peer-left') return this.onState('closed');

    // O host cria a oferta assim que o amigo entra na sala
    if (msg.type === 'peer-joined') {
      this.makePC();
      this.bind(this.pc.createDataChannel('blockfire', { ordered: false, maxRetransmits: 0 }));
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      this.sendServer({ type: 'signal', data: { sdp: this.pc.localDescription } });
      return;
    }

    if (msg.type === 'signal') {
      const d = msg.data;

      // Convidado recebe a oferta e responde
      if (d.sdp && d.sdp.type === 'offer') {
        this.makePC();
        this.pc.ondatachannel = (e) => this.bind(e.channel);
        await this.pc.setRemoteDescription(d.sdp);
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        this.sendServer({ type: 'signal', data: { sdp: this.pc.localDescription } });
        return;
      }

      // Host recebe a resposta
      if (d.sdp && d.sdp.type === 'answer' && this.pc) {
        await this.pc.setRemoteDescription(d.sdp);
        return;
      }

      // Candidatos de rede dos dois lados
      if (d.ice && this.pc) {
        try {
          await this.pc.addIceCandidate(d.ice);
        } catch (err) {
          // Candidato que chegou antes da hora é ignorado
        }
      }
    }
  }

  send(obj) {
    if (this.ch && this.ch.readyState === 'open') this.ch.send(JSON.stringify(obj));
  }

  get open() {
    return !!this.ch && this.ch.readyState === 'open';
  }

  close() {
    if (this.pc) this.pc.close();
    if (this.ws) this.ws.close();
    this.pc = null;
    this.ws = null;
    this.ch = null;
  }
}
