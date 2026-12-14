
const KEY = 'blockfire-hud';

const ITEMS = [
  { id: 'fire', label: 'ATIRAR' },
  { id: 'jump', label: 'PULAR' },
  { id: 'reload', label: 'RECARREGAR' },
  { id: 'stick-zone', label: 'ANALÓGICO' },
  { id: 'bottom', label: 'MUNIÇÃO E SLOTS' },
  { id: 'vitals', label: 'VIDA' },
  { id: 'guerra-air-btn', label: 'ATAQUE AÉREO (GUERRA)' },
  { id: 'guerra-vehicle-btn', label: 'VEÍCULO (GUERRA)' }
];

function loadLayout() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

function saveLayout(layout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    console.warn('Não foi possível salvar o HUD.');
  }
}

function setImportant(element, property, value) {
  element.style.setProperty(property, value, 'important');
}

function placeItem(element, position) {
  setImportant(element, 'left', `${position.x * innerWidth}px`);
  setImportant(element, 'top', `${position.y * innerHeight}px`);
  setImportant(element, 'right', 'auto');
  setImportant(element, 'bottom', 'auto');
  setImportant(element, 'transform', `scale(${position.s})`);

  element.style.transformOrigin = 'top left';
}

function resetItem(element) {
  for (const property of [
    'left',
    'top',
    'right',
    'bottom',
    'transform'
  ]) {
    element.style.removeProperty(property);
  }

  element.style.transformOrigin = '';
}

export function applyHudLayout() {
  const layout = loadLayout();

  for (const item of ITEMS) {
    const element = document.getElementById(item.id);

    if (element && layout[item.id]) {
      placeItem(element, layout[item.id]);
    }
  }
}

export function createHudEditor({ onOpen, onClose } = {}) {
  const style = document.createElement('style');

  style.textContent = `
    .bf-edit {
      outline: 2px dashed #ffd34d !important;
      pointer-events: auto !important;
      cursor: move !important;
      touch-action: none !important;
      user-select: none !important;
      -webkit-user-select: none !important;
    }

    .bf-edit * {
      touch-action: none !important;
      user-select: none !important;
      -webkit-user-select: none !important;
    }

    #bf-hud-editor {
      touch-action: manipulation !important;
      -webkit-user-select: none !important;
    }

    #bf-hud-editor button,
    #bf-hud-editor select,
    #bf-hud-editor input {
      font: inherit;
    }
  `;

  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'bf-hud-editor';

  panel.style.cssText = `
    position: fixed;
    top: 72px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 3000;
    display: none;
    background: #0b1218f5;
    color: white;
    border: 1px solid #52647b;
    border-radius: 12px;
    padding: 12px;
    width: min(360px, 92vw);
    font: 600 13px system-ui, Arial, sans-serif;
    pointer-events: auto;
    box-shadow: 0 8px 30px #0009;
  `;

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px">
      <strong style="letter-spacing:1px">EDITAR HUD</strong>
      <span style="font-size:10px;color:#ffd34d">ARRASTE OS CONTROLES</span>
    </div>

    <div style="font-size:11px;color:#aab8c8;margin-bottom:8px">
      Escolha um elemento e arraste diretamente pela tela.
    </div>

    <select id="hud-pick"
      style="width:100%;padding:9px;border-radius:6px;margin-bottom:9px;background:#172438;color:white;border:1px solid #52647b">
    </select>

    <div style="display:flex;justify-content:space-between">
      <span>Tamanho</span>
      <span id="hud-val">100%</span>
    </div>

    <input
      id="hud-scale"
      type="range"
      min="0.6"
      max="1.8"
      step="0.05"
      value="1"
      style="width:100%;margin:6px 0 10px"
    >

    <div style="display:flex;gap:8px">
      <button id="hud-reset"
        style="flex:1;padding:10px;border:0;border-radius:7px;background:#ffffff22;color:white;font-weight:700">
        RESTAURAR
      </button>

      <button id="hud-save"
        style="flex:1;padding:10px;border:0;border-radius:7px;background:#ff9f1c;color:#1c1c1c;font-weight:900">
        SALVAR
      </button>

      <button id="hud-cancel"
        style="padding:10px;border:1px solid #52647b;border-radius:7px;background:#263647;color:white;font-weight:700">
        SAIR
      </button>
    </div>
  `;

  document.body.appendChild(panel);

  const pick = panel.querySelector('#hud-pick');
  const scale = panel.querySelector('#hud-scale');
  const valueLabel = panel.querySelector('#hud-val');

  let working = {};
  let original = {};
  let selected = ITEMS[0].id;
  let drag = null;
  let editing = false;

  const elementOf = id => document.getElementById(id);

  for (const item of ITEMS) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.label;
    pick.appendChild(option);
  }

  function getPosition(id) {
    if (working[id]) return { ...working[id] };

    const element = elementOf(id);

    if (!element) {
      return { x: 0.5, y: 0.5, s: 1 };
    }

    const rect = element.getBoundingClientRect();

    return {
      x: Math.max(0, Math.min(1, rect.left / innerWidth)),
      y: Math.max(0, Math.min(1, rect.top / innerHeight)),
      s: 1
    };
  }

  function currentScale(id) {
    return working[id]?.s ?? 1;
  }

  function refreshScale() {
    const current = currentScale(selected);

    scale.value = current;
    valueLabel.textContent = `${Math.round(current * 100)}%`;
  }

  function selectItem(id) {
    if (!elementOf(id)) return;

    selected = id;
    pick.value = id;
    refreshScale();
  }

  function markElements(enabled) {
    for (const item of ITEMS) {
      const element = elementOf(item.id);

      if (!element) continue;

      if (enabled) {
        element.classList.add('bf-edit');
      } else {
        element.classList.remove('bf-edit');
      }
    }
  }

  pick.addEventListener('change', () => {
    selectItem(pick.value);
  });

  scale.addEventListener('input', () => {
    const element = elementOf(selected);
    if (!element) return;

    const position = getPosition(selected);

    working[selected] = {
      x: position.x,
      y: position.y,
      s: Number(scale.value)
    };

    placeItem(element, working[selected]);

    valueLabel.textContent =
      `${Math.round(Number(scale.value) * 100)}%`;
  });

  // Inicia o arrasto antes que os controles do jogo recebam o toque.
  window.addEventListener('pointerdown', event => {
    if (!editing || panel.contains(event.target)) return;

    const target = event.target.closest?.('.bf-edit');

    if (!target) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const rect = target.getBoundingClientRect();

    drag = {
      element: target,
      id: target.id,
      pointerId: event.pointerId,
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top
    };

    selectItem(target.id);

    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // O acompanhamento global continua funcionando.
    }
  }, true);

  window.addEventListener('pointermove', event => {
    if (!editing || !drag) return;
    if (event.pointerId !== drag.pointerId) return;

    event.preventDefault();
    event.stopPropagation();

    const element = drag.element;
    const rect = element.getBoundingClientRect();

    const left = Math.max(
      0,
      Math.min(innerWidth - rect.width, event.clientX - drag.dx)
    );

    const top = Math.max(
      0,
      Math.min(innerHeight - rect.height, event.clientY - drag.dy)
    );

    working[drag.id] = {
      x: left / innerWidth,
      y: top / innerHeight,
      s: currentScale(drag.id)
    };

    placeItem(element, working[drag.id]);
  }, true);

  function finishDrag(event) {
    if (!drag) return;

    if (
      event?.pointerId !== undefined &&
      event.pointerId !== drag.pointerId
    ) {
      return;
    }

    drag = null;
  }

  window.addEventListener('pointerup', finishDrag, true);
  window.addEventListener('pointercancel', finishDrag, true);

  panel.querySelector('#hud-reset').addEventListener('click', () => {
    for (const item of ITEMS) {
      const element = elementOf(item.id);
      if (element) resetItem(element);
    }

    working = {};
    saveLayout({});
    refreshScale();
  });

  panel.querySelector('#hud-save').addEventListener('click', () => {
    saveLayout(working);
    close();
  });

  panel.querySelector('#hud-cancel').addEventListener('click', () => {
    for (const item of ITEMS) {
      const element = elementOf(item.id);
      if (!element) continue;

      resetItem(element);

      if (original[item.id]) {
        placeItem(element, original[item.id]);
      }
    }

    working = { ...original };
    close();
  });

  function open() {
    if (editing) return;

    original = loadLayout();
    working = { ...original };
    editing = true;
    drag = null;

    markElements(true);

    for (const item of ITEMS) {
      const element = elementOf(item.id);

      if (element && working[item.id]) {
        placeItem(element, working[item.id]);
      }
    }

    selectItem(ITEMS[0].id);
    panel.style.display = 'block';

    onOpen?.();
  }

  function close() {
    if (!editing) return;

    editing = false;
    drag = null;

    markElements(false);
    panel.style.display = 'none';

    onClose?.();
  }

  return { open, close };
}
