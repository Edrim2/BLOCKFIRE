// Tela de login: cria o perfil (nome + PIN de 4 números) na primeira vez,
// e depois pede o PIN. Também tem exportar e importar progresso.

import { getProfile, createProfile, checkPin, exportProgress, importProgress } from './save.js';

export function showLogin(onLogged) {
  const profile = getProfile();

  const root = document.createElement('div');
  root.style.cssText =
    'position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;' +
    'background:radial-gradient(circle at 75% 15%,#7a223099 0%,#3d122099 48%,#0e1a24b8 100%);' +
    'font-family:system-ui,Arial,sans-serif;color:#fff;';

  const box = document.createElement('div');
  box.style.cssText =
    'width:min(340px,92vw);background:#160b12e6;border:1px solid #ffc94d55;border-radius:12px;padding:20px;' +
    'box-shadow:0 8px 24px #0008;';

  const input = (placeholder, extra = '') =>
    `<input ${extra} placeholder="${placeholder}" style="width:100%;padding:10px;margin:6px 0;` +
    'border:0;border-bottom:1px solid #ffffff55;background:transparent;color:#fff;font-size:16px;outline:none;">';

  box.innerHTML = `
    <div style="font-weight:900;letter-spacing:3px;font-size:18px;margin-bottom:6px;">BLOCKFIRE <span style="color:#ffc94d;font-size:13px;">· NATAL</span></div>
    <div style="opacity:.7;font-size:13px;margin-bottom:12px;">${profile ? 'Entre com seu PIN' : 'Crie seu perfil'}</div>
    ${profile ? `<div style="font-weight:800;font-size:18px;margin-bottom:4px;">${profile.name || ''}</div>` : input('Seu nome', 'maxlength="14" id="lg-name"')}
    ${input('PIN de 4 números', 'inputmode="numeric" maxlength="4" id="lg-pin" type="password"')}
    <div id="lg-err" style="color:#ff7a7a;font-size:13px;min-height:18px;margin-top:4px;"></div>
    <button id="lg-go" style="width:100%;padding:12px;margin-top:8px;border:0;border-radius:8px;background:#c1272d;color:#fff;font-weight:900;letter-spacing:1px;box-shadow:inset 0 -4px 0 #ffc94d;">${profile ? 'ENTRAR' : 'CRIAR PERFIL'}</button>
    <div style="display:flex;gap:8px;margin-top:12px;">
      <button id="lg-exp" style="flex:1;padding:10px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font-weight:700;font-size:12px;">EXPORTAR</button>
      <button id="lg-imp" style="flex:1;padding:10px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font-weight:700;font-size:12px;">IMPORTAR</button>
    </div>`;

  root.appendChild(box);
  document.body.appendChild(root);

  const err = box.querySelector('#lg-err');
  const pinInput = box.querySelector('#lg-pin');

  const finish = () => {
    root.remove();
    onLogged(getProfile());
  };

  box.querySelector('#lg-go').addEventListener('click', () => {
    const pin = pinInput.value.trim();
    if (!/^\d{4}$/.test(pin)) {
      err.textContent = 'O PIN precisa ter 4 números.';
      return;
    }
    if (profile) {
      if (!checkPin(pin)) {
        err.textContent = 'PIN incorreto.';
        return;
      }
      finish();
      return;
    }
    const name = box.querySelector('#lg-name').value.trim();
    if (!name) {
      err.textContent = 'Digite seu nome.';
      return;
    }
    createProfile(name, pin);
    finish();
  });

  box.querySelector('#lg-exp').addEventListener('click', () => exportProgress());
  box.querySelector('#lg-imp').addEventListener('click', async () => {
    if (await importProgress()) location.reload();
    else err.textContent = 'Não consegui importar esse arquivo.';
  });
}
