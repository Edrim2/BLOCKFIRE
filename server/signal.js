// Servidor de sinalização do BLOCKFIRE: apresenta dois jogadores pelo código da sala.
// Não passa o jogo pelo meio: só troca as informações de conexão (offer, answer, ICE).
// Depois que os dois se conectam, o jogo vai direto de um celular para o outro.
//
// Uso: node server/signal.js  (ou PORT=8080 node server/signal.js)
// Teste: importa start(0) e recebe a porta real.

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function start(port = PORT) {
  const rooms = new Map(); // código -> { host, guest }

  function makeCode() {
    let code;
    do {
      code = '';
      for (let i = 0; i < 5; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
    } while (rooms.has(code));
    return code;
  }

  function send(ws, obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  // Resposta simples para o Render saber que o servidor está no ar
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('BLOCKFIRE signal ok');
  });

  const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });

  wss.on('connection', (ws) => {
    ws.room = null;
    ws.role = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (err) {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'create') {
        if (ws.room) return;
        const code = makeCode();
        rooms.set(code, { host: ws, guest: null });
        ws.room = code;
        ws.role = 'host';
        send(ws, { type: 'created', code });
        return;
      }

      if (msg.type === 'join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) return send(ws, { type: 'error', message: 'Sala não encontrada. Confira o código.' });
        if (room.guest) return send(ws, { type: 'error', message: 'Essa sala já está cheia.' });
        room.guest = ws;
        ws.room = code;
        ws.role = 'guest';
        send(ws, { type: 'joined' });
        send(room.host, { type: 'peer-joined' });
        return;
      }

      if (msg.type === 'signal') {
        const room = rooms.get(ws.room);
        if (!room) return;
        const target = ws.role === 'host' ? room.guest : room.host;
        send(target, { type: 'signal', data: msg.data });
      }
    });

    ws.on('close', () => {
      const room = rooms.get(ws.room);
      if (!room) return;
      if (ws.role === 'host') {
        send(room.guest, { type: 'peer-left' });
        rooms.delete(ws.room);
      } else {
        send(room.host, { type: 'peer-left' });
        room.guest = null;
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      const realPort = server.address().port;
      if (require.main === module) {
        console.log('BLOCKFIRE signal na porta', realPort);
      }
      resolve({ server, wss, port: realPort, rooms });
    });
  });
}

if (require.main === module) {
  start();
}

module.exports = { start };
