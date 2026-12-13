// Portão do desenvolvedor (build DEV).
//
// Na versão normal este módulo não faz nada. Na build de desenvolvedor
// (scripts/make-dev.mjs liga DEV_MODE na cópia de www), o jogo abre com uma
// tela pedindo a senha: acertou, entra; errou, o app fecha sozinho.
//
// A senha NÃO fica escrita no código: só o SHA-256 dela, fatiado em pedaços
// com nomes sem graça espalhados aqui embaixo. (Num app instalado, quem tem
// o APK ainda consegue achar o caminho com engenharia reversa — isto é um
// cadeado contra curioso, não um cofre.)

export const DEV_MODE = false;

const _k1 = '2caeb26d';
const _k2 = 'ab5ea197';
const _k3 = '09b9289e';
const _k4 = 'd62fcec0';
const _k5 = 'd3595e10';
const _k6 = '0ec48364';
const _k7 = 'f77cae87';
const _k8 = 'f21696f0';

// SHA-256 (hex) da senha do desenvolvedor, montado dos pedaços acima.
export const DEV_PASSWORD_HASH = [_k1, _k2, _k3, _k4, _k5, _k6, _k7, _k8].join('');

async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text)
  );
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function passwordMatches(input) {
  if (!globalThis.crypto?.subtle) return false;
  const digest = await sha256Hex(String(input ?? ''));
  return digest === DEV_PASSWORD_HASH;
}

// Fecha o app: no APK usa o plugin App do Capacitor; no navegador é a
// aproximação possível (window.close só funciona em janelas abertas por script).
export async function exitAppNow() {
  try {
    await globalThis.Capacitor?.Plugins?.App?.exitApp?.();
    return;
  } catch {
    // segue para o close comum
  }
  try { globalThis.close(); } catch { /* ignora */ }
}

// Mostra a tela de senha e só libera o jogo depois do acerto.
// Senha errada: mensagem rápida e fecha o app (a promise nunca resolve).
export function assertDevAccess() {
  if (!DEV_MODE) return Promise.resolve(true);
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;' +
      'background:#0c1419;font-family:system-ui,Arial,sans-serif;color:#fff;';
    const box = document.createElement('div');
    box.style.cssText =
      'width:min(340px,92vw);background:#160b12;border:2px solid #ffc94d;border-radius:14px;padding:22px;text-align:center;';
    const title = document.createElement('h2');
    title.style.cssText = 'margin:0 0 6px;font-size:18px;letter-spacing:2px;';
    title.textContent = 'BLOCKFIRE DEV';
    const sub = document.createElement('p');
    sub.style.cssText = 'margin:0 0 14px;font-size:13px;opacity:.8;line-height:1.5;';
    sub.textContent = 'Versão restrita. Digite a senha do desenvolvedor para entrar:';
    const input = document.createElement('input');
    input.type = 'password';
    input.autocomplete = 'off';
    input.style.cssText =
      'width:100%;padding:12px;border-radius:10px;border:2px solid #ffffff44;' +
      'background:#0b1218;color:#fff;font:800 16px system-ui,Arial,sans-serif;text-align:center;box-sizing:border-box;';
    const btn = document.createElement('button');
    btn.textContent = 'ENTRAR';
    btn.style.cssText =
      'width:100%;padding:12px;margin-top:10px;border:0;border-radius:10px;background:#c1272d;' +
      'color:#fff;font:900 15px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;';
    const msg = document.createElement('div');
    msg.style.cssText = 'min-height:20px;margin-top:10px;font-size:13px;color:#ff9f9f;';
    box.append(title, sub, input, btn, msg);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    input.focus();

    const tryLogin = async () => {
      btn.disabled = true;
      input.disabled = true;
      const ok = await passwordMatches(input.value.trim());
      if (ok) {
        overlay.remove();
        resolve(true);
        return;
      }
      msg.textContent = 'Senha incorreta. Fechando o jogo…';
      setTimeout(() => { exitAppNow(); }, 900);
    };
    btn.addEventListener('click', tryLogin);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryLogin();
    });
  });
}
