// Painel online: criar sala (recebe um código), entrar pelo código ou pelo link,
// e ver o outro jogador. Envia a posição 10 vezes por segundo e desenha o boneco dele.

import { Net } from './net.js';

export function createOnline({ THREE, scene, onConnected, onClose }) {
  const net = new Net();
  let remote = null;
  let remoteTarget = null;
  let sendT = 0;
  let connected = false;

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
      <div id="on-status" style="opacity:.85;margin-bottom:12px;">Crie uma sala ou entre com o código do seu amigo.</div>
      <div id="on-area"></div>
      <button id="on-close" style="width:100%;margin-top:12px;padding:10px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font-weight:800;">FECHAR</button>
    </div>`;
  document.body.appendChild(panel);

  const $ = (sel) => panel.querySelector(sel);
  const status = (text) => { $('#on-status').textContent = text; };
  const area = (html) => { $('#on-area').innerHTML = html; };

  const btn = (id, text, color = '#ff9f1c', fg = '#1c1c1c') =>
    `<button id="${id}" style="width:100%;margin-bottom:8px;padding:12px;border:0;border-radius:8px;background:${color};color:${fg};font-weight:900;">${text}</button>`;

  function showMenu() {
    area(
      btn('on-create', 'CRIAR SALA') +
      `<input id="on-code" maxlength="5" placeholder="Código da sala" style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:8px;border-radius:8px;border:0;font:800 18px monospace;text-transform:uppercase;text-align:center;letter-spacing:4px;">` +
      btn('on-join', 'ENTRAR NA SALA', '#3a7bd5', '#fff')
    );
    $('#on-create').addEventListener('click', createRoom);
    $('#on-join').addEventListener('click', () => joinRoom($('#on-code').value));
    // Se o link trouxe o código (#sala=ABCDE), já deixa preenchido
    const fromLink = /sala=([A-Za-z0-9]{5})/.exec(location.hash + location.search);
    if (fromLink) $('#on-code').value = fromLink[1].toUpperCase();
  }

  async function createRoom() {
    status('Conectando ao servidor...');
    try {
      await net.createRoom();
    } catch (err) {
      status(err.message);
    }
  }

  async function joinRoom(code) {
    code = String(code || '').trim().toUpperCase();
    if (code.length !== 5) return status('O código tem 5 letras e números.');
    status('Entrando na sala...');
    try {
      await net.joinRoom(code);
    } catch (err) {
      status(err.message);
    }
  }

  net.onInfo = (info) => {
    if (info.code) {
      status(`Sala criada! Mande este código ao seu amigo: ${info.code}`);
      area(
        `<div style="font:900 34px monospace;letter-spacing:6px;text-align:center;padding:14px;background:#0b1218;border-radius:10px;margin-bottom:10px;">${info.code}</div>` +
        `<div style="opacity:.7;text-align:center;">Esperando seu amigo entrar...</div>`
      );
    } else if (info.error) {
      status(info.error);
    } else if (info.waiting) {
      status('Entrou na sala. Conectando com o host...');
      area('<div style="opacity:.7;text-align:center;">Aguarde a conexão...</div>');
    }
  };

  net.onState = (s) => {
    if (s === 'open') {
      connected = true;
      avatar.visible = true;
      status('Conectado! Vocês já se veem na partida.');
      panel.style.display = 'none';
      if (onConnected) onConnected();
    } else if (s === 'closed') {
      connected = false;
      avatar.visible = false;
      remote = null;
      remoteTarget = null;
      status('Conexão encerrada.');
    }
  };

  // Recebe a posição do outro jogador
  net.onMessage = (msg) => {
    if (msg.t === 'p') {
      remoteTarget = msg;
      if (!remote) remote = { ...msg };
    }
  };

  $('#on-close').addEventListener('click', () => {
    panel.style.display = 'none';
    if (onClose) onClose();
  });

  showMenu();

  return {
    open() {
      panel.style.display = 'flex';
      if (!connected) showMenu();
    },
    // Envia a posição e suaviza o boneco do outro jogador
    update(dt, camera) {
      sendT += dt;
      if (sendT >= 0.1 && net.open) {
        sendT = 0;
        net.send({ t: 'p', x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: camera.rotation.y });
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
      return connected;
    }
  };
}
