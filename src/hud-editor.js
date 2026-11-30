
const KEY = 'blockfire-hud';

const ITEMS = [
  { id: 'fire', label: 'ATIRAR' },
  { id: 'jump', label: 'PULAR' },
  { id: 'reload', label: 'RECARREGAR' },
  { id: 'stick-zone', label: 'ANALÓGICO' },
  { id: 'bottom', label: 'MUNIÇÃO E SLOTS' },
  { id: 'vitals', label: 'VIDA' }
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

function setImp(element, property, value) {
  element.style.setProperty(property, value, 'important');
}

function placeItem(element, position) {
  setImp(element, 'left', `${position.x * innerWidth}px`);
  setImp(element, 'top', `${position.y * innerHeight}px`);
  setImp(element, 'right', 'auto');
  setImp(element, 'bottom', 'auto');
  setImp(element, 'transform', `scale(${position.s})`);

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

export function createHudEditor({ onOpen, onClose }) {
  const style = document.createElement('style');

  style.textContent = `
    .bf-edit {
      outline: 2px dashed #ffd34d !important;
      pointer-events: auto !important;
      cursor: move !important;
      touch-action: none !important;
      user-select: none !important;
    }

    .bf-edit * {
      touch-action: none !important;
      user-select: none !important;
    }

    #bf-hud-editor {
      touch-action: manipulation !important;
    }
  `;

  document.head.appendChild(style);

  const panel = document.createElement('div');

  panel.id = 'bf-hud-editor';

  panel.style.cssText = `
    position: fixed;
    left: 50%;
    bottom: 8px;
    transform: translateX(-50%);
    z-index: 2000;
    display: none;
    background: #0b1218f2;
    color: white;
    border: 1px solid #52647b;
    border-radius: 12px;
    padding: 12px;
    width: min(420px, 94vw);
    font: 600 13px system-ui, Arial, sans-serif;
    pointer-events: auto;
    touch-action: manipulation;
  `;

  panel.innerHTML = `
    <div style="margin-bottom:8px;letter-spacing:1px">
      EDITAR HUD
    </div>

    <div style="font-size:11px;color:#aab8c8;margin-bottom:8px">
      Selecione um item e arraste pela tela.
    </div>

    <select id="hud-pick"
      style="width:100%;padding:9px;border-radius:6px;margin-bottom:10px;font-size:14px">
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
      style="width:100%;margin:6px 0 12px"
    >

    <div style="display:flex;gap:8px">
      <button id="hud-reset"
        style="flex:1;padding:11px;border:0;border-radius:8px;background:#ffffff22;color:#fff;font-weight:700">
        RESTAURAR
      </button>

      <button id="hud-save"
        style="flex:1;padding:11px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900">
        SALVAR
      </button>
    </div>
  `;

  document.body.appendChild(panel);

  const pick = panel.querySelector('#hud-pick');
  const scale = panel.querySelector('#hud-scale');
  const valueLabel = panel.querySelector('#hud-val');

  let working = {};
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

  function currentScale(id) {
    return working[id]?.s ?? 1;
  }

  function getPosition(id) {
    if (working[id]) return working[id];

    const element = elementOf(id);

    if (!element) {
      return { x: 0.5, y: 0.5, s: 1 };
    }

    const rect = element.getBoundingClientRect();

    return {
      x: rect.left / innerWidth,
      y: rect.top / innerHeight,
      s: 1
    };
  }

  function refreshScale() {
    scale.value = currentScale(selected);

    valueLabel.textContent =
      `${Math.round(currentScale(selected) * 100)}%`;
  }

  function selectItem(id) {
    selected = id;
    pick.value = id;
    refreshScale();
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

  // Captura os toques antes dos controles do jogo.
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
      // O movimento continua sendo acompanhado pela janela.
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
      Math.min(
        innerWidth - rect.width,
        event.clientX - drag.dx
      )
    );

    const top = Math.max(
      0,
      Math.min(
        innerHeight - rect.height,
        event.clientY - drag.dy
      )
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
      event &&
      event.pointerId !== undefined &&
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

  function open() {
    if (editing) return;

    working = loadLayout();
    editing = true;
    drag = null;

    for (const item of ITEMS) {
      const element = elementOf(item.id);

      if (element) {
        element.classList.add('bf-edit');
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

    for (const item of ITEMS) {
      const element = elementOf(item.id);

      if (element) {
        element.classList.remove('bf-edit');
      }
    }

    panel.style.display = 'none';

    onClose?.();
  }

  return { open, close };
}
