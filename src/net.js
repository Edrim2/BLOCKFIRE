// Conexão online sem servidor do jogo: WebRTC com troca manual de código.
// O host cria a sala e gera um código; o convidado cola o código e gera uma resposta;
// o host cola a resposta. Depois disso os celulares se falam direto.
// O servidor público STUN só ajuda a descobrir o endereço de cada aparelho.

const RTC_CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

function encode(desc) {
  return btoa(JSON.stringify({ type: desc.type, sdp: desc.sdp }));
}

function decode(code) {
  return JSON.parse(atob(code.trim()));
}

// Espera a coleta de endereços terminar (o código já sai com todos os endereços)
function waitIce(pc) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const done = () => {
      if (pc.iceGatheringState === 'complete') {
        pc.removeEventListener('icegatheringstatechange', done);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', done);
    setTimeout(resolve, 6000);
  });
}

export class Peer {
  constructor() {
    this.pc = null;
    this.ch = null;
    this.onMessage = () => {};
    this.onState = () => {};
  }

  bind(ch) {
    this.ch = ch;
    ch.onopen = () => this.onState('open');
    ch.onclose = () => this.onState('closed');
    ch.onmessage = (e) => {
      try {
        this.onMessage(JSON.parse(e.data));
      } catch (err) {
        // Mensagem inválida é ignorada
      }
    };
  }

  // Host: cria a sala e devolve o código de convite
  async createRoom() {
    this.pc = new RTCPeerConnection(RTC_CONFIG);
    this.bind(this.pc.createDataChannel('blockfire', { ordered: false, maxRetransmits: 0 }));
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await waitIce(this.pc);
    return encode(this.pc.localDescription);
  }

  // Host: cola a resposta do convidado para conectar
  async acceptAnswer(code) {
    await this.pc.setRemoteDescription(decode(code));
  }

  // Convidado: cola o código do host e devolve a resposta
  async joinRoom(code) {
    this.pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc.ondatachannel = (e) => this.bind(e.channel);
    await this.pc.setRemoteDescription(decode(code));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await waitIce(this.pc);
    return encode(this.pc.localDescription);
  }

  send(obj) {
    if (this.ch && this.ch.readyState === 'open') {
      this.ch.send(JSON.stringify(obj));
    }
  }

  get open() {
    return !!this.ch && this.ch.readyState === 'open';
  }

  close() {
    if (this.pc) this.pc.close();
    this.pc = null;
    this.ch = null;
  }
}
