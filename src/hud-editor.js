// Editor de HUD: arrastar e redimensionar botões e painéis.
// Cada item guarda posição (em % da tela) e escala. Fica salvo no navegador.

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
  } catch (err) {
    return {};
  }
}

function saveLayout(layout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch (err) {
    // Sem armazenamento, a disposição vale só nesta sessão
  }
}

// Inline com !important, para vencer as regras do index.html
function setImp(el, prop, value) {
  el.style.setProperty(prop, value, 'important');
}

function placeItem(el, pos) {
  setImp(el, 'left', `${pos.x * innerWidth}px`);
  setImp(el, 'top', `${pos.y * innerHeight}px`);
  setImp(el, 'right', 'auto');
  setImp(el, 'bottom', 'auto');
  setImp(el, 'transform', `scale(${pos.s})`);
  el.style.transformOrigin = 'top left';
}

function resetItem(el) {
  for (const p of ['left', 'top', 'right', 'bottom', 'transform']) {
    el.style.removeProperty(p);
  }
  el.style.transformOrigin = '';
}

// Aplica a disposição salva. Chamar uma vez ao abrir o jogo.
export function applyHudLayout() {
  const layout = loadLayout();
  for (const item of ITEMS) {
    const el = document.getElementById(item.id);
    if (el && layout[item.id]) placeItem(el, layout[item.id]);
  }
}

export function createHudEditor({ onOpen, onClose }) {
  const style = document.createElement('style');
  style.textContent = `
    .bf-edit { outline: 2px dashed #ffd34d !important; pointer-events: auto !important; cursor: move; touch-action: none; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:40;display:none;' +
    'background:#0b1218f2;color:#fff;border-radius:10px;padding:12px;width:min(420px,94vw);' +
    'font:600 13px system-ui,Arial,sans-serif;pointer-events:auto;touch-action:none;';
  panel.innerHTML = `
    <div style="margin-bottom:8px;letter-spacing:1px">EDITAR TELA · arraste os itens com o dedo</div>
    <select id="hud-pick" style="width:100%;padding:8px;border-radius:6px;margin-bottom:10px;font-size:14px"></select>
    <div style="display:flex;justify-content:space-between"><span>Tamanho</span><span id="hud-val">100%</span></div>
    <input id="hud-scale" type="range" min="0.6" max="1.8" step="0.05" value="1" style="width:100%;margin:6px 0 12px">
    <div style="display:flex;gap:8px">
      <button id="hud-reset" style="flex:1;padding:10px;border:0;border-radius:8px;background:#ffffff22;color:#fff;font-weight:700">RESTAURAR</button>
      <button id="hud-save" style="flex:1;padding:10px;border:0;border-radius:8px;background:#ff9f1c;color:#1c1c1c;font-weight:900">SALVAR</button>
    </div>`;
  document.body.appendChild(panel);

  const pick = panel.querySelector('#hud-pick');
  const scale = panel.querySelector('#hud-scale');
  const val = panel.querySelector('#hud-val');

  let working = {};
  let selected = ITEMS[0].id;
  let drag = null;

  for (const item of ITEMS) {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = item.label;
    pick.appendChild(opt);
  }

  const elOf = (id) => document.getElementById(id);

  const currentScale = (id) => (working[id] ? working[id].s : 1);

  const refreshScale = () => {
    scale.value = currentScale(selected);
    val.textContent = `${Math.round(currentScale(selected) * 100)}%`;
  };

  pick.addEventListener('change', () => {
    selected = pick.value;
    refreshScale();
  });

  // Tamanho: aplica na hora ao item selecionado
  scale.addEventListener('input', () => {
    const el = elOf(selected);
    if (!el) return;
    const s = Number(scale.value);
    const rect = el.getBoundingClientRect();
    const pos = working[selected] || { x: rect.left / innerWidth, y: rect.top / innerHeight };
    working[selected] = { x: pos.x, y: pos.y, s };
    placeItem(el, working[selected]);
    val.textContent = `${Math.round(s * 100)}%`;
  });

  // Arrastar
  window.addEventListener('pointerdown', (e) => {
    if (panel.style.display !== 'block') return;
    const target = e.target.closest?.('.bf-edit');
    if (!target) return;
    const rect = target.getBoundingClientRect();
    drag = {
      el: target,
      id: target.id,
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top
    };
    target.setPointerCapture?.(e.pointerId);
    selected = target.id;
    pick.value = selected;
    refreshScale();
    e.preventDefault();
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const maxX = innerWidth - drag.el.offsetWidth;
    const maxY = innerHeight - drag.el.offsetHeight;
    const left = Math.max(0, Math.min(maxX, e.clientX - drag.dx));
    const top = Math.max(0, Math.min(maxY, e.clientY - drag.dy));
    working[drag.id] = { x: left / innerWidth, y: top / innerHeight, s: currentScale(drag.id) };
    placeItem(drag.el, working[drag.id]);
  });

  const endDrag = () => { drag = null; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  panel.querySelector('#hud-reset').addEventListener('click', () => {
    for (const item of ITEMS) {
      const el = elOf(item.id);
      if (el) resetItem(el);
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
    working = loadLayout();
    for (const item of ITEMS) {
      const el = elOf(item.id);
      if (el) el.classList.add('bf-edit');
    }
    selected = ITEMS[0].id;
    pick.value = selected;
    refreshScale();
    panel.style.display = 'block';
    onOpen?.();
  }

  function close() {
    for (const item of ITEMS) {
      const el = elOf(item.id);
      if (el) el.classList.remove('bf-edit');
    }
    panel.style.display = 'none';
    onClose?.();
  }

  return { open, close };
}
