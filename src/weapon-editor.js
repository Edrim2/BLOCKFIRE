// Editor de arma (botão MODIFICAR ARMA da tela inicial).
//
// Ajusta ao vivo, por arma: dano, cadência, dispersão, alcance, pente,
// recarga, recuo e projéteis por tiro; e o modelo na tela (posição X/Y/Z e
// tamanho). Tudo é salvo no aparelho (weapons.js) e vale nas próximas
// partidas; RESTAURAR volta a arma para os valores originais.
import { TUNING_SHOT_FIELDS, TUNING_VM_FIELDS } from './weapons.js';

export function createWeaponEditor(weapon) {
  let overlay = null;
  let selectEl = null;
  let fieldsEl = null;
  let current = 0;

  const ensure = () => {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.id = 'bf-weapon-editor';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:52;display:none;align-items:center;justify-content:center;' +
      'background:rgba(8,14,20,.72);font-family:system-ui,Arial,sans-serif;color:#fff;';
    const panel = document.createElement('div');
    panel.style.cssText =
      'width:min(460px,94vw);max-height:90vh;overflow:auto;background:#160b12f5;' +
      'border:2px solid #ffc94d;border-radius:14px;padding:18px;';
    const title = document.createElement('h2');
    title.style.cssText = 'margin:0 0 4px;font-size:19px;letter-spacing:2px;';
    title.textContent = '🔧 MODIFICAR ARMA';
    const sub = document.createElement('p');
    sub.style.cssText = 'margin:0 0 12px;font-size:12px;opacity:.8;line-height:1.5;';
    sub.textContent =
      'Ajuste ao vivo: muda no jogo agora e fica salvo neste aparelho. ' +
      'Os efeitos valem nas próximas partidas também.';

    selectEl = document.createElement('select');
    selectEl.style.cssText =
      'width:100%;padding:11px;border-radius:10px;border:2px solid #ffffff44;' +
      'background:#0b1218;color:#fff;font:800 15px system-ui,Arial,sans-serif;margin-bottom:6px;';
    for (const w of weapon.tunableWeapons()) {
      const opt = document.createElement('option');
      opt.value = String(w.index);
      opt.textContent = w.name;
      selectEl.appendChild(opt);
    }
    selectEl.addEventListener('change', () => {
      current = Number(selectEl.value) || 0;
      weapon.select(current);
      renderFields();
    });

    fieldsEl = document.createElement('div');

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:14px;';
    const resetBtn = document.createElement('button');
    resetBtn.textContent = 'RESTAURAR PADRÃO';
    resetBtn.style.cssText =
      'flex:1;padding:12px;border:0;border-radius:10px;background:#762b32;color:#fff;' +
      'font:900 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;';
    resetBtn.addEventListener('click', () => {
      weapon.resetWeaponTuning(current);
      renderFields();
    });
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'FECHAR';
    closeBtn.style.cssText =
      'flex:1;padding:12px;border:0;border-radius:10px;background:#ff9f1c;color:#1c1c1c;' +
      'font:900 13px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;';
    closeBtn.addEventListener('click', () => close());
    actions.append(resetBtn, closeBtn);

    panel.append(title, sub, selectEl, fieldsEl, actions);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  };

  const renderFields = () => {
    const tuning = weapon.getWeaponTuning(current);
    if (!tuning) return;
    fieldsEl.replaceChildren();
    const section = (label) => {
      const el = document.createElement('div');
      el.style.cssText =
        'font:900 11px system-ui,Arial,sans-serif;letter-spacing:1px;color:#ffc94d;margin:12px 0 4px;';
      el.textContent = label;
      fieldsEl.appendChild(el);
    };
    const row = (field, group) => {
      const value = group === 'vm' ? tuning.vm?.[field.key] : tuning[field.key];
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin:8px 0;';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;opacity:.9;';
      const name = document.createElement('span');
      name.textContent = field.label;
      const val = document.createElement('b');
      val.textContent = String(value);
      head.append(name, val);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = field.min;
      input.max = field.max;
      input.step = field.step;
      input.value = value;
      input.style.cssText = 'width:100%;margin-top:4px;';
      input.addEventListener('input', () => {
        const v = Number(input.value);
        val.textContent = String(v);
        weapon.setWeaponTuning(current, field.key, v);
      });
      wrap.append(head, input);
      fieldsEl.appendChild(wrap);
    };
    section('MODELO NA TELA');
    for (const field of TUNING_VM_FIELDS) row(field, 'vm');
    section('TIRO E ARMA');
    for (const field of TUNING_SHOT_FIELDS) row(field, 'shot');
  };

  const open = () => {
    ensure();
    current = weapon.index;
    selectEl.value = String(current);
    renderFields();
    overlay.style.display = 'flex';
  };

  const close = () => {
    if (overlay) overlay.style.display = 'none';
  };

  return { open, close };
}
