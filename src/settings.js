
// Configurações do BLOCKFIRE.
// Sensibilidade, volume, gráficos, resolução e saída da partida.

const KEY = 'blockfire-settings';

const DEFAULTS = {
  sens: 1,
  volume: 80,
  quality: 'alto',
  scale: 75,
  view: 160,
  natal: 'sim',
  music: 'sim',
  fps: 'nao',
  cross: 'branco',
  crossSize: 'normal',
  mao: 'destro',
  gyro: 'nao',
  gyroSens: 1,
  semShake: 'nao',
  hudSize: 'normal'
};

// Trocar o tema de Natal exige recarregar (o mundo é montado na abertura).
// Devolve quantos ms esperar para recarregar, ou 0 quando não precisa.
export function natalChangeReloadDelay(key, prev, next) {
  if (key !== 'natal' || prev === next) return 0;
  return 350;
}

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
  onExit = () => {},
  onPlayers = null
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
    // z-index acima do menu (30) e dos painéis online (40/45): a config
    // também é aberta a partir da tela inicial, senão ficava atrás do menu.
    'position:fixed;inset:0;z-index:50;display:none;align-items:center;' +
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
  const GAME_VERSION = '2.6.0';
  let updateDownloadUrl = null;
  const updateStatus = el('div', 'margin-top:6px;font-size:12px;opacity:.85;min-height:16px;', `Versão atual: ${GAME_VERSION}`);
  const updateBtn = el(
    'button',
    'width:100%;padding:10px;border:0;border-radius:8px;background:#c1272d;color:#fff;font:700 12px system-ui,sans-serif;letter-spacing:1px;cursor:pointer;',
    'VERIFICAR ATUALIZAÇÃO'
  );
  const updateWrap = el('div', '');
  updateWrap.append(updateBtn, updateStatus);
  row('Atualização', updateWrap, null);

  // Compara "1.10.0" > "1.2.0" como números (não como texto).
  const compareVersions = (a, b) => {
    const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };

  // O botão só VERIFICA e avisa: quem baixa e instala o APK novo é o jogador
  // (Android não deixa o jogo se atualizar sozinho). A consulta é no
  // update.json publicado no repositório; a cada release ele é atualizado.
  const checkUpdate = async () => {
    updateDownloadUrl = null;
    updateBtn.disabled = true;
    updateBtn.textContent = 'VERIFICANDO...';
    updateStatus.textContent = 'Procurando atualização...';
    try {
      const url = `https://raw.githubusercontent.com/Edrim2/BLOCKFIRE/main/update.json?t=${Date.now()}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error('Network error');
      const data = await response.json();
      if (data && data.version && compareVersions(data.version, GAME_VERSION) > 0) {
        updateDownloadUrl = typeof data.url === 'string' && data.url ? data.url : null;
        updateStatus.textContent =
          `Nova versão ${data.version} disponível!${data.changelog ? ' Novidades: ' + data.changelog + '.' : ''}` +
          ' Para atualizar: baixe o APK novo no GitHub (botão abaixo ou aba Actions) e instale por cima do atual.';
      } else {
        updateStatus.textContent = `Você já está na versão mais recente (${GAME_VERSION}).`;
      }
    } catch (err) {
      console.warn('Erro ao verificar atualização:', err);
      updateStatus.textContent = `Não foi possível verificar agora. Versão atual: ${GAME_VERSION}.`;
    } finally {
      updateBtn.disabled = false;
      updateBtn.textContent = updateDownloadUrl ? 'BAIXAR NOVA VERSÃO' : 'VERIFICAR ATUALIZAÇÃO';
    }
  };
  updateBtn.addEventListener('click', () => {
    if (updateDownloadUrl) {
      updateStatus.textContent =
        'Abrindo o download… instale o APK baixado por cima do atual. Se nada abrir, baixe pela aba Actions no GitHub.';
      window.open(updateDownloadUrl, '_system');
      return;
    }
    checkUpdate();
  });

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
      const prevValue = settings[key];
      settings[key] =
        typeof DEFAULTS[key] === 'number'
          ? Number(sel.value)
          : sel.value;

      commit();

      // O tema de Natal monta o mundo (céu/chão/decoração/gorros) na abertura:
      // trocar sem recarregar não teria efeito — então recarrega sozinho.
      const delay = natalChangeReloadDelay(key, prevValue, settings[key]);
      if (delay > 0) setTimeout(() => location.reload(), delay);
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
    ['alto', 'Alto'],
    ['auto', 'Automático (por FPS)'],
    ['batata', '🥔 Modo Batata'],
    ['leve', '🍃 Modo Leve (1 GB de RAM / Android 8)']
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

  // Tema de Natal (neve, decoração e gorros). Vale na próxima partida.
  select('natal', 'Tema de Natal', [
    ['sim', 'Ligado 🎄'],
    ['nao', 'Desligado']
  ]);
  box.appendChild(el(
    'div',
    'font-size:12px;opacity:.75;margin:-6px 0 12px;',
    'Desligar troca o mapa para o dia comum (céu, chão e árvores). O jogo recarrega sozinho para aplicar. ' +
    'O Modo Leve (Gráficos) é para aparelhos antigos de 1 GB de RAM: resolução mínima, sem música/neve/efeitos.'
  ));

  select('music', 'Música', [
    ['sim', 'Ligada'],
    ['nao', 'Desligada']
  ]);

  select('fps', 'Mostrar FPS', [
    ['nao', 'Não'],
    ['sim', 'Sim']
  ]);

  select('cross', 'Cor da mira', [
    ['branco', 'Branca'],
    ['vermelho', 'Vermelha'],
    ['verde', 'Verde'],
    ['ciano', 'Ciano'],
    ['amarelo', 'Amarela']
  ]);

  select('crossSize', 'Tamanho da mira', [
    ['pequeno', 'Pequena'],
    ['normal', 'Normal'],
    ['grande', 'Grande']
  ]);

  select('semShake', 'Tremor da câmera (acessibilidade)', [
    ['nao', 'Ligado'],
    ['sim', 'Desligado (sem tremor)']
  ]);

  select('hudSize', 'Tamanho do texto do HUD (acessibilidade)', [
    ['pequeno', 'Pequeno'],
    ['normal', 'Normal'],
    ['grande', 'Grande']
  ]);

  select('mao', 'Mão dos controles', [
    ['destro', 'Destro (analógico à esquerda)'],
    ['canhoto', 'Canhoto (analógico à direita)']
  ]);

  select('gyro', 'Giroscópio (mirar inclinando o celular)', [
    ['nao', 'Desligado'],
    ['sim', 'Ligado']
  ]);

  slider(
    'gyroSens',
    'Sensibilidade do giroscópio',
    0.2,
    2.5,
    0.1,
    v => `${v.toFixed(1)}x`
  );

  // Jogadores da sala online (amizade) — só aparece durante o online.
  if (onPlayers) {
    const playersBtn = el(
      'button',
      'width:100%;margin-top:8px;padding:12px;border:0;border-radius:8px;' +
      'background:#5b2ee5;color:#fff;font-weight:800;letter-spacing:1px;cursor:pointer;',
      '👥 JOGADORES (amizade online)'
    );
    playersBtn.addEventListener('click', () => {
      overlay.style.display = 'none';
      onPlayers();
    });
    row('Online', playersBtn, null);
  }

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
