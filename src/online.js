// Painel de conexão online: criar sala, entrar com código e ver o outro jogador.
// Envia a posição do jogador 10 vezes por segundo e desenha o outro como um bonequinho.

import { Peer } from './net.js';

export function createOnline({ THREE, scene, onConnected, onClose }) {
  const peer = new Peer();
  let remote = null;
  let remoteTarget = null;
  let sendT = 0;

  // Boneco do outro jogador
  const avatar = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const parts = [
    [0x3d4a5a, 0, 0.5, 0, 0.6, 1, 0.3],
    [0x8c2f2f, 0, 1.2, 0, 0.7, 0.9, 0.4],
    [0xd9a77e, 0, 1.85, 0, 0.42, 0.42, 0.42]
  ];
  for (const [color, x, y, z, sx, sy, sz] of parts) {
    const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    avatar.add(m);
  }
  avatar.visible = false;
  scene.add(avatar);

  // Painel na tela
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;inset:0;z-index:45;display:none;align-items:center;justify-content:center;' +
    'background:rgba(10,20,30,.8);font:14px system-ui,Arial,sans-serif;color:#fff;';
  panel.innerHTML = `
    <div style="width:min(440px,94vw);max-height:92vh;overflow:auto;background:#1b2a36;border-radius:12px;padding:16px;">
      <div style="font-weight:900;letter-spacing:2px;margin-bottom:10px;">ONLINE</div>
      <div id="on-status" style="opacity:.8;margin-bottom:10px;">Escolha criar uma sala ou entrar numa sala.</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button id="on-create" style="flex:1;padding:12px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;">CRIAR SALA</button>
        <button id="on-join" style="flex:1;padding:12px;border:0;border-radius:8px;background:#3a7bd5;color:#fff;font-weight:900;">ENTRAR</button>
      </div>
      <div id="on-area"></div>
      <button id="on-close" style="width:100%;margin-top:12px;padding:10px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font-weight:800;">FECHAR</button>
    </div>`;
  document.body.appendChild(panel);

  const $ = (id) => panel.querySelector(id);
  const status = (text) => { $('#on-status').textContent = text; };
  const area = (html) => { $('#on-area').innerHTML = html; };

  const field = (label, id, readonly) =>
    `<div style="margin-bottom:8px;"><div style="opacity:.7;margin-bottom:4px;">${label}</div>` +
    `<textarea id="${id}" ${readonly ? 'readonly' : ''} rows="4" style="width:100%;box-sizing:border-box;padding:8px;border-radius:6px;border:0;font:12px monospace;"></textarea></div>`;

  peer.onState = (s) => {
    if (s === 'open') {
      status('Conectado! Vocês já se veem na partida.');
      avatar.visible = true;
      if (onConnected) onConnected();
    } else if (s === 'closed') {
      status('Conexão encerrada.');
      avatar.visible = false;
    }
  };

  // Recebe a posição do outro jogador
  peer.onMessage = (msg) => {
    if (msg.t === 'p') {
      remoteTarget = msg;
      if (!remote) remote = msg;
    }
  };

  // Host: cria a sala e mostra o código para copiar
  $('#on-create').addEventListener('click', async () => {
    status('Gerando código da sala...');
    const code = await peer.createRoom();
    status('Copie o código e envie ao seu amigo. Depois cole a resposta dele abaixo.');
    area(
      field('Código da sala (envie ao amigo)', 'on-offer', true) +
      field('Resposta do amigo (cole aqui)', 'on-answer', false) +
      '<button id="on-connect" style="width:100%;padding:12px;border:0;border-radius:8px;background:#7bd88f;color:#1c1c1c;font-weight:900;">CONECTAR</button>'
    );
    $('#on-offer').value = code;
    $('#on-connect').addEventListener('click', async () => {
      try {
        await peer.acceptAnswer($('#on-answer').value);
        status('Resposta recebida. Conectando...');
      } catch (err) {
        status('Resposta inválida. Confira se copiou o código inteiro.');
      }
    });
  });

  // Convidado: cola o código do host e gera a resposta
  $('#on-join').addEventListener('click', () => {
    status('Cole o código da sala que seu amigo enviou.');
    area(
      field('Código da sala', 'on-in', false) +
      '<button id="on-gen" style="width:100%;padding:12px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900;">GERAR RESPOSTA</button>' +
      '<div id="on-out"></div>'
    );
    $('#on-gen').addEventListener('click', async () => {
      try {
        const answer = await peer.joinRoom($('#on-in').value);
        status('Envie a resposta ao host. Quando ele conectar, a partida começa.');
        $('#on-out').innerHTML = field('Sua resposta (envie ao host)', 'on-ans', true);
        $('#on-ans').value = answer;
      } catch (err) {
        status('Código inválido. Confira se copiou o código inteiro.');
      }
    });
  });

  $('#on-close').addEventListener('click', () => {
    panel.style.display = 'none';
    if (onClose) onClose();
  });

  return {
    open() {
      panel.style.display = 'flex';
    },
    // Envia a posição e suaviza o boneco do outro jogador
    update(dt, camera) {
      sendT += dt;
      if (sendT >= 0.1 && peer.open) {
        sendT = 0;
        peer.send({ t: 'p', x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: camera.rotation.y });
      }
      if (remoteTarget && avatar.visible) {
        const k = Math.min(1, dt * 12);
        if (!remote) remote = { ...remoteTarget };
        remote.x += (remoteTarget.x - remote.x) * k;
        remote.z += (remoteTarget.z - remote.z) * k;
        remote.y += (remoteTarget.y - remote.y) * k;
        remote.yaw = remoteTarget.yaw;
        avatar.position.set(remote.x, remote.y - 1.7, remote.z);
        avatar.rotation.y = remote.yaw;
      }
    },
    get connected() {
      return peer.open;
    },
    peer
  };
}
