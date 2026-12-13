
// Configurações do BLOCKFIRE.
// Sensibilidade, volume, gráficos, resolução e saída da partida.

const KEY = 'blockfire-settings';

const DEFAULTS = {
  sens: 1,
  volume: 80,
  quality: 'alto',
  scale: 75,
  view: 160
};

export function loadSettings() {
  try {
    return {
      ...DEFAULTS,
      ...JSON.parse(localStorage.getItem(KEY) || '{}')
    };
  } catch (err) {
    return { ...DEFAULTS };
  }
}

function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch (err) {
    // As opções continuam funcionando nesta sessão.
  }
}

function el(tag, css = '', text = '') {
  const node = document.createElement(tag);

  if (css) node.style.cssText = css;
  if (text) node.textContent = text;

  return node;
}

export function createSettings({
  settings,
  onChange,
  onOpen,
  onClose,
  onHudEdit = () => {},
  onExit = () => {}
}) {
  const button = el(
    'button',
    'position:fixed;left:14px;top:88px;z-index:6;border:0;border-radius:6px;' +
    'padding:6px 10px;background:rgba(0,0,0,.45);color:#fff;' +
    'font:600 12px system-ui,sans-serif;letter-spacing:1px;',
    '⚙ CONFIG'
  );

  const overlay = el(
    'div',
    'position:fixed;inset:0;z-index:20;display:none;align-items:center;' +
    'justify-content:center;background:rgba(10,20,30,.7);' +
    'font:14px system-ui,sans-serif;color:#fff;'
  );

  const box = el(
    'div',
    'width:min(360px,92vw);max-height:90vh;overflow:auto;' +
    'background:#1b2a36;border-radius:12px;padding:18px;' +
    'box-shadow:0 8px 24px #0008;'
  );

  box.appendChild(
    el(
      'h2',
      'margin:0 0 10px;font-size:18px;letter-spacing:2px;',
      'CONFIGURAÇÕES'
    )
  );

  overlay.appendChild(box);

  document.body.appendChild(overlay);
  document.body.appendChild(button);

  const commit = () => {
    saveSettings(settings);
    onChange(settings);
  };

  const row = (label, control, extra) => {
    const wrap = el('div', 'margin:14px 0;');

    const head = el(
      'div',
      'display:flex;justify-content:space-between;margin-bottom:6px;'
    );

    head.appendChild(el('span', '', label));

    if (extra) head.appendChild(extra);

    wrap.append(head, control);
    box.appendChild(wrap);
  };

  // Botão de verificar atualização (mostra status na própria linha).
  const updateStatus = el('div', 'margin-top:6px;font-size:12px;opacity:.85;min-height:16px;', 'Versão atual: 1.1.0');
  const updateBtn = el(
    'button',
    'width:100%;padding:10px;border:0;border-radius:8px;background:#c1272d;color:#fff;font:700 12px system-ui,sans-serif;letter-spacing:1px;cursor:pointer;',
    'VERIFICAR ATUALIZAÇÃO'
  );
  const updateWrap = el('div', '');
  updateWrap.append(updateBtn, updateStatus);
  row('Atualização', updateWrap, null);

  const checkUpdate = async () => {
    const currentVersion = '1.1.0';
    const updateUrl = 'https://edrim2.github.io/blockfire/update.json';
    updateBtn.disabled = true;
    updateBtn.textContent = 'VERIFICANDO...';
    updateStatus.textContent = 'Procurando atualização...';
    try {
      const response = await fetch(updateUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error('Network error');
      const data = await response.json();
      if (data && data.version && data.version !== currentVersion) {
        updateStatus.textContent = `Nova versão disponível: ${data.version}${data.changelog ? ' — ' + data.changelog : ''}`;
      } else {
        updateStatus.textContent = `Você já está na versão mais recente (${currentVersion}).`;
      }
    } catch (err) {
      console.warn('Erro ao verificar atualização:', err);
      updateStatus.textContent = `Não foi possível verificar agora. Versão atual: ${currentVersion}.`;
    } finally {
      updateBtn.disabled = false;
      updateBtn.textContent = 'VERIFICAR ATUALIZAÇÃO';
    }
  };
  updateBtn.addEventListener('click', checkUpdate);

  const slider = (key, label, min, max, step, fmt) => {
    const input = el('input', 'width:100%;');

    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = settings[key];

    const value = el('span', 'opacity:.8;');

    const showValue = () => {
      value.textContent = fmt(settings[key]);
    };

    input.addEventListener('input', () => {
      settings[key] = Number(input.value);
      showValue();
      commit();
    });

    showValue();
    row(label, input, value);
  };

  const select = (key, label, options) => {
    const sel = el(
      'select',
      'width:100%;padding:6px;border-radius:6px;' +
      'border:0;font-size:14px;'
    );

    for (const [val, text] of options) {
      const opt = el('option', '', text);
      opt.value = String(val);
      sel.appendChild(opt);
    }

    sel.value = String(settings[key]);

    sel.addEventListener('change', () => {
      settings[key] =
        typeof DEFAULTS[key] === 'number'
          ? Number(sel.value)
          : sel.value;

      commit();
    });

    row(label, sel);
  };

  // Sensibilidade e áudio.
  slider(
    'sens',
    'Sensibilidade',
    0.3,
    2.5,
    0.1,
    v => `${v.toFixed(1)}x`
  );

  slider(
    'volume',
    'Volume',
    0,
    100,
    5,
    v => `${v}%`
  );

  // Gráficos.
  select('quality', 'Gráficos', [
    ['baixo', 'Baixo'],
    ['medio', 'Médio'],
    ['alto', 'Alto']
  ]);

  select('scale', 'Resolução', [
    [50, '50%'],
    [75, '75%'],
    [100, '100%']
  ]);

  slider(
    'view',
    'Distância de visão',
    80,
    400,
    20,
    v => `${v} m`
  );

  // Editar HUD.
  const hudBtn = el(
    'button',
    'width:100%;margin-top:8px;padding:12px;border:0;' +
    'border-radius:8px;background:#3a7bd5;color:#fff;' +
    'font-weight:800;letter-spacing:1px;',
    'EDITAR BOTÕES DA TELA'
  );

  // Sair da partida.
  const exitBtn = el(
    'button',
    'width:100%;margin-top:10px;padding:12px;border:1px solid #ff6262;' +
    'border-radius:8px;background:#762b32;color:#fff;' +
    'font-weight:900;letter-spacing:1px;',
    'SAIR DA PARTIDA'
  );

  // Voltar ao jogo.
  const close = el(
    'button',
    'width:100%;margin-top:8px;padding:12px;border:0;' +
    'border-radius:8px;background:#ff9f1c;color:#1c1c1c;' +
    'font-weight:900;letter-spacing:1px;',
    'VOLTAR AO JOGO'
  );

  const show = () => {
    overlay.style.display = 'flex';
    onOpen();
  };

  const hide = () => {
    overlay.style.display = 'none';
    onClose();
  };

  hudBtn.addEventListener('click', () => {
    hide();
    onHudEdit();
  });

  exitBtn.addEventListener('click', () => {
    const confirmed = confirm(
      'Deseja sair da partida e voltar ao menu principal?'
    );

    if (!confirmed) return;

    hide();
    onExit();
  });

  button.addEventListener('click', show);
  close.addEventListener('click', hide);

  box.appendChild(hudBtn);
  box.appendChild(exitBtn);
  box.appendChild(close);

  return {
    show,
    hide
  };
}
