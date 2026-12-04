import { createWeaponPreviewModel } from './weapons.js';
import { readWorkshopData, writeWorkshopData, exportWorkshopModule } from './workshop-data.js';

const WEAPONS = [
  ['PISTOLA', 0], ['RIFLE', 1], ['ESPINGARDA', 2], ['GRANADA HE', 3],
  ['SMG', 4], ['SNIPER', 5], ['MOLOTOV', 6], ['FLASHBANG', 7], ['SMOKE', 8],
  ['RAY GUN', 9], ['DOUBLE BARREL', 10], ['LEFAUCHEUX M1854', 11], ['FN FAL', 12], ['KONGSBERG M59', 13]
];
const MAPS = [
  ['sobrevivencia:cidade', 'Cidade · Sobrevivência'], ['treino:dev', 'Training Room'],
  ['squad:squad', 'Floresta · Squad'], ['cs:poeira', 'Poeira · CS'], ['cs:estacao', 'Estação · CS'],
  ['cs:usina', 'Usina · CS'], ['zombies:warehouse', 'Armazém · Zombies'], ['zombies:barn', 'Celeiro · Zombies']
];

const CSS = `
.bfw{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;background:#0b1218;color:#edf3f5;font:14px system-ui,Arial,sans-serif}
.bfw-head{display:flex;align-items:center;justify-content:space-between;padding:12px 18px;background:#121e26;border-bottom:1px solid #ff9f1c;gap:12px}
.bfw-head strong{font-size:18px;letter-spacing:2px}.bfw-head small{opacity:.65}.bfw-head button,.bfw button,.bfw select,.bfw input{font:inherit}
.bfw button{border:1px solid #ffffff28;background:#263943;color:#fff;border-radius:6px;padding:8px 11px;cursor:pointer}
.bfw button.active{border-color:#ff9f1c;background:#514024}.bfw-main{display:grid;grid-template-columns:230px minmax(0,1fr);gap:12px;padding:12px;min-height:0;flex:1}
.bfw-side,.bfw-panel{background:#121e26;border:1px solid #ffffff19;border-radius:8px;padding:12px;min-height:0;overflow:auto}
.bfw-side{display:flex;flex-direction:column;gap:8px}.bfw-side button{text-align:left}.bfw-side select,.bfw-panel select{width:100%;background:#20313a;color:#fff;border:1px solid #ffffff35;border-radius:5px;padding:8px}
.bfw-tabs{display:flex;gap:7px;margin-bottom:12px;flex-wrap:wrap}.bfw-view{display:none}.bfw-view.active{display:block}.bfw-title{font-weight:900;letter-spacing:1.5px;margin:0 0 5px}.bfw-hint{opacity:.68;font-size:12px;margin:0 0 12px}
.bfw-editgrid{display:grid;grid-template-columns:minmax(300px,1.25fr) minmax(250px,1fr);gap:12px}
.bfw-previewbox{background:#081116;border:1px solid #ffffff1a;border-radius:8px;padding:8px;min-width:0}
.bfw-previewbox canvas{width:100%;height:auto;display:block;touch-action:none;cursor:grab}.bfw-previewbox canvas:active{cursor:grabbing}
.bfw-controls{display:grid;grid-template-columns:1fr 1fr;gap:9px}.bfw-field{background:#1b2b34;border-radius:6px;padding:8px;min-width:0}.bfw-field label{display:flex;justify-content:space-between;gap:8px;font-size:11px;opacity:.85;margin-bottom:5px}.bfw-field input{width:100%}.bfw-field output{color:#ffca75;font-variant-numeric:tabular-nums}
.bfw-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.bfw-maptools{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.bfw-mapgrid{display:grid;grid-template-columns:minmax(300px,1fr) 250px;gap:12px}.bfw-mapcanvas{width:100%;height:auto;background:#0a1419;border:1px solid #ffffff2b;border-radius:7px;touch-action:none;cursor:crosshair}
.bfw-export{width:100%;min-height:170px;background:#071015;color:#b7d5c6;border:1px solid #ffffff2b;border-radius:6px;padding:10px;box-sizing:border-box;font:11px ui-monospace,monospace;white-space:pre;overflow:auto}
.bfw-status{min-height:18px;font-size:11px;color:#b7ff8a;margin-top:8px}
@media(max-width:760px){.bfw-main{grid-template-columns:1fr;overflow:auto}.bfw-side{display:grid;grid-template-columns:repeat(2,1fr)}.bfw-editgrid,.bfw-mapgrid{grid-template-columns:1fr}.bfw-head{padding:9px}.bfw-head small{display:none}}
`;

function field(label, min, max, step, value, onInput, fmt = n => Number(n).toFixed(2)) {
  const wrap = document.createElement('div');
  wrap.className = 'bfw-field';
  const head = document.createElement('label');
  const name = document.createElement('span'); name.textContent = label;
  const output = document.createElement('output'); output.textContent = fmt(value);
  head.append(name, output);
  const input = document.createElement('input');
  input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
  input.addEventListener('input', () => { output.textContent = fmt(input.value); onInput(Number(input.value)); });
  wrap.append(head, input);
  return { wrap, input, output };
}

function disposePreviewModel(model) {
  if (!model) return;
  const geometries = new Set(), materials = new Set();
  model.traverse(obj => {
    if (obj.geometry) geometries.add(obj.geometry);
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of list) if (material) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose?.();
  for (const material of materials) material.dispose?.();
}

function drawModel(canvas, model, THREE, yaw = -0.52, pitch = -0.12) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !model) return;
  const width = canvas.width = 640, height = canvas.height = 360;
  ctx.clearRect(0, 0, width, height);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#142530'); gradient.addColorStop(1, '#071015');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#263b46'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(25, 300); ctx.lineTo(615, 300); ctx.stroke();

  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const fit = 3.35 / Math.max(size.x, size.y, size.z, 0.25);
  const rotation = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(pitch));
  const view = new THREE.Vector3(0.72, 0.25, 0.65).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), view).normalize();
  const up = new THREE.Vector3().crossVectors(view, right).normalize();
  const light = new THREE.Vector3(-0.35, 0.82, 0.46).normalize();
  const faces = [];
  const vertex = new THREE.Vector3();
  const project = p => { const depth = 4.1 + p.dot(view); const focal = 410; return [320 + p.dot(right) * focal / depth, 180 - p.dot(up) * focal / depth]; };

  model.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    let parent = mesh; while (parent) { if (!parent.visible) return; parent = parent.parent; }
    const geometry = mesh.geometry, attr = geometry.attributes.position, index = geometry.index;
    const count = index ? index.count : attr.count;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const base = material?.color ? `#${material.color.getHexString()}` : '#657078';
    const read = i => { const vi = index ? index.getX(i) : i; return vertex.fromBufferAttribute(attr, vi).applyMatrix4(mesh.matrixWorld).sub(center).multiplyScalar(fit).applyMatrix4(rotation).clone(); };
    for (let i = 0; i + 2 < count; i += 3) {
      const a = read(i), b = read(i + 1), c = read(i + 2);
      const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      const shade = Math.max(0.38, Math.min(1.08, 0.55 + Math.abs(normal.dot(light)) * 0.5));
      faces.push({ points: [a, b, c], depth: (a.dot(view) + b.dot(view) + c.dot(view)) / 3, base, shade });
    }
  });
  faces.sort((a, b) => a.depth - b.depth);
  for (const face of faces) {
    const pts = face.points.map(project), hex = face.base;
    const r = parseInt(hex.slice(1, 3), 16) || 0, g = parseInt(hex.slice(3, 5), 16) || 0, b = parseInt(hex.slice(5, 7), 16) || 0;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath();
    ctx.fillStyle = `rgb(${Math.min(255, r * face.shade)},${Math.min(255, g * face.shade)},${Math.min(255, b * face.shade)})`;
    ctx.fill(); ctx.strokeStyle = '#05090c'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  ctx.fillStyle = '#c9d6db'; ctx.font = '12px system-ui'; ctx.fillText('DRAG TO ROTATE · ACTUAL GAME MODEL', 16, 22);
}

function drawMap(canvas, items, selection) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width = 720, h = canvas.height = 460;
  ctx.fillStyle = '#0c171c'; ctx.fillRect(0, 0, w, h);
  const unit = 7;
  ctx.strokeStyle = '#20333d'; ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += unit * 5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += unit * 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.strokeStyle = '#60717a'; ctx.strokeRect(6, 6, w - 12, h - 12);
  const colors = { crate: '#92704c', wall: '#8d999f', cover: '#486878', platform: '#8b8d82' };
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const x = w / 2 + item.x * unit, y = h / 2 + item.z * unit;
    const ww = Math.max(8, item.w * unit), hh = Math.max(8, item.d * unit);
    ctx.save(); ctx.translate(x, y); ctx.rotate(item.rotation || 0);
    ctx.fillStyle = colors[item.type] || '#66727a';
    ctx.fillRect(-ww / 2, -hh / 2, ww, hh);
    ctx.strokeStyle = i === selection ? '#ffce73' : '#111a1f'; ctx.lineWidth = i === selection ? 3 : 1.5;
    ctx.strokeRect(-ww / 2, -hh / 2, ww, hh);
    ctx.restore();
  }
  ctx.fillStyle = '#d7e0e4'; ctx.font = '12px system-ui'; ctx.fillText('TOP-DOWN MAP EDITOR · GRID = 5 METERS', 14, 22);
}

export function createWorkshop({ THREE, onClose = () => {} }) {
  if (!document.querySelector('#bf-workshop-style')) {
    const style = document.createElement('style'); style.id = 'bf-workshop-style'; style.textContent = CSS; document.head.appendChild(style);
  }
  const root = document.createElement('section'); root.className = 'bfw';
  root.innerHTML = `
    <header class="bfw-head"><div><strong>BLOCKFIRE WORKSHOP</strong><br><small>Weapon & map authoring tools</small></div><div><button id="bfw-export-head">EXPORT CODE</button> <button id="bfw-close">CLOSE</button></div></header>
    <div class="bfw-main">
      <aside class="bfw-side">
        <div style="font-weight:900;letter-spacing:1px">EDITOR</div>
        <button class="bfw-tab active" data-tab="weapons">WEAPON MODEL</button>
        <button class="bfw-tab" data-tab="animation">ANIMATION</button>
        <button class="bfw-tab" data-tab="maps">MAP EDITOR</button>
        <div style="height:1px;background:#ffffff22;margin:7px 0"></div>
        <label style="font-size:11px;opacity:.7">WEAPON</label>
        <select id="bfw-weapon"></select>
        <label style="font-size:11px;opacity:.7;margin-top:5px">MAP</label>
        <select id="bfw-map"></select>
        <div class="bfw-status" id="bfw-status">Edits save automatically in this browser.</div>
      </aside>
      <main class="bfw-panel">
        <section class="bfw-view active" data-view="weapons">
          <h2 class="bfw-title">WEAPON MODEL EDITOR</h2><p class="bfw-hint">This preview uses the same weapon geometry builder as the live game. Drag to rotate; adjust the root transform below.</p>
          <div class="bfw-editgrid"><div class="bfw-previewbox"><canvas id="bfw-preview" width="640" height="360"></canvas></div><div><div id="bfw-model-controls" class="bfw-controls"></div><div class="bfw-actions"><button id="bfw-reset-model">RESET MODEL</button></div></div></div>
        </section>
        <section class="bfw-view" data-view="animation">
          <h2 class="bfw-title">ANIMATION TUNING</h2><p class="bfw-hint">Tune equip timing, reload timing, lift, recoil and weapon-specific bolt/pump travel. Use the preview button to inspect the reload motion.</p>
          <div class="bfw-editgrid"><div class="bfw-previewbox"><canvas id="bfw-anim-preview" width="640" height="360"></canvas><div class="bfw-actions"><button id="bfw-play-reload">PREVIEW RELOAD</button><button id="bfw-play-equip">PREVIEW EQUIP</button></div></div><div id="bfw-animation-controls" class="bfw-controls"></div></div>
        </section>
        <section class="bfw-view" data-view="maps">
          <h2 class="bfw-title">MAP EDITOR</h2><p class="bfw-hint">Choose a map, select a prop tool, then click the grid to place it. Drag an existing prop to move it. Props are saved as solid geometry add-ons.</p>
          <div class="bfw-maptools"><button data-tool="select" class="active">SELECT / MOVE</button><button data-tool="crate">+ CRATE</button><button data-tool="wall">+ WALL</button><button data-tool="cover">+ COVER</button><button data-tool="platform">+ PLATFORM</button><button id="bfw-delete">DELETE SELECTED</button><button id="bfw-clear-map">CLEAR MAP EDITS</button></div>
          <div class="bfw-mapgrid"><canvas class="bfw-mapcanvas" id="bfw-map-canvas" width="720" height="460"></canvas><div><div id="bfw-map-controls" class="bfw-controls"></div><div class="bfw-actions"><button id="bfw-export-map">EXPORT MAP CODE</button></div></div></div>
        </section>
        <section class="bfw-view" data-view="export">
          <h2 class="bfw-title">EXPORT WORKSHOP CODE</h2><p class="bfw-hint">Download a JavaScript module containing your current weapon overrides and map geometry add-ons.</p>
          <textarea class="bfw-export" id="bfw-code" spellcheck="false"></textarea>
          <div class="bfw-actions"><button id="bfw-download">DOWNLOAD .JS</button><button id="bfw-copy">COPY CODE</button><button id="bfw-export-back">BACK TO EDITOR</button></div>
        </section>
      </main>
    </div>`;
  document.body.appendChild(root);

  const $ = selector => root.querySelector(selector);
  const data = readWorkshopData();
  data.weapons ||= {}; data.maps ||= {};
  const weaponSelect = $('#bfw-weapon'), mapSelect = $('#bfw-map');
  for (const [name, index] of WEAPONS) { const option = document.createElement('option'); option.value = String(index); option.textContent = name; weaponSelect.appendChild(option); }
  for (const [key, label] of MAPS) { const option = document.createElement('option'); option.value = key; option.textContent = label; mapSelect.appendChild(option); }

  const ensureWeapon = index => {
    const key = String(index);
    data.weapons[key] ||= {
      model: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 },
      animation: { equipDuration: 0.52, reloadDuration: 1, reloadLift: 1, recoilScale: 1, boltTravel: 1, pumpTravel: 1 }
    };
    data.weapons[key].model ||= { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 };
    data.weapons[key].animation ||= { equipDuration: 0.52, reloadDuration: 1, reloadLift: 1, recoilScale: 1, boltTravel: 1, pumpTravel: 1 };
    return data.weapons[key];
  };
  const currentIndex = () => Number(weaponSelect.value || 0);
  const currentMapKey = () => mapSelect.value;
  const mapItems = () => (data.maps[currentMapKey()] ||= []);
  const status = text => { $('#bfw-status').textContent = text; };
  const save = () => { writeWorkshopData(data); status('Saved locally · ' + new Date().toLocaleTimeString()); };

  const previewCanvas = $('#bfw-preview'), animCanvas = $('#bfw-anim-preview');
  let model = null, yaw = -0.55, pitch = -0.13, drag = null;
  let animationMode = '', animationStart = 0, animationFrame = 0;
  const buildPreview = () => {
    disposePreviewModel(model);
    model = createWeaponPreviewModel(THREE, currentIndex());
    const edit = ensureWeapon(currentIndex()).model;
    model.position.set(edit.x || 0, edit.y || 0, edit.z || 0);
    model.rotation.set(edit.rx || 0, edit.ry || 0, edit.rz || 0);
    model.scale.setScalar(edit.scale || 1);
    drawModel(previewCanvas, model, THREE, yaw, pitch);
    drawAnimationPreview();
  };
  const renderControls = (container, category, fields) => {
    container.innerHTML = '';
    const edit = ensureWeapon(currentIndex())[category];
    for (const f of fields) {
      const ctl = field(f.label, f.min, f.max, f.step, edit[f.key] ?? f.default, value => {
        edit[f.key] = value; save();
        if (category === 'model') { buildPreview(); }
        else drawAnimationPreview();
      }, f.format || (v => Number(v).toFixed(2)));
      container.appendChild(ctl.wrap);
    }
  };
  const modelFields = [
    { key: 'x', label: 'POSITION X', min: -0.8, max: 0.8, step: 0.01, default: 0 },
    { key: 'y', label: 'POSITION Y', min: -0.8, max: 0.8, step: 0.01, default: 0 },
    { key: 'z', label: 'POSITION Z', min: -0.8, max: 0.8, step: 0.01, default: 0 },
    { key: 'rx', label: 'ROTATION X', min: -1.5, max: 1.5, step: 0.01, default: 0 },
    { key: 'ry', label: 'ROTATION Y', min: -1.5, max: 1.5, step: 0.01, default: 0 },
    { key: 'rz', label: 'ROTATION Z', min: -1.5, max: 1.5, step: 0.01, default: 0 },
    { key: 'scale', label: 'MODEL SCALE', min: 0.55, max: 1.8, step: 0.01, default: 1 }
  ];
  const animFields = [
    { key: 'equipDuration', label: 'EQUIP DURATION (s)', min: 0.2, max: 1.4, step: 0.02, default: 0.52 },
    { key: 'reloadDuration', label: 'RELOAD MULTIPLIER', min: 0.5, max: 1.8, step: 0.02, default: 1 },
    { key: 'reloadLift', label: 'RELOAD LIFT', min: 0.3, max: 2.0, step: 0.02, default: 1 },
    { key: 'recoilScale', label: 'RECOIL SCALE', min: 0.3, max: 2.5, step: 0.02, default: 1 },
    { key: 'boltTravel', label: 'BOLT TRAVEL', min: 0, max: 2.5, step: 0.02, default: 1 },
    { key: 'pumpTravel', label: 'PUMP TRAVEL', min: 0, max: 2.5, step: 0.02, default: 1 }
  ];
  const refreshWeapon = () => {
    renderControls($('#bfw-model-controls'), 'model', modelFields);
    renderControls($('#bfw-animation-controls'), 'animation', animFields);
    buildPreview();
  };

  const drawAnimationPreview = () => {
    if (!model) return;
    const edit = ensureWeapon(currentIndex()).model;
    const saved = { x: model.position.x, y: model.position.y, z: model.position.z, rx: model.rotation.x, ry: model.rotation.y, rz: model.rotation.z, scale: model.scale.x };
    const anim = ensureWeapon(currentIndex()).animation;
    let lift = 0, dip = 0, rotate = 0;
    if (animationMode) {
      const elapsed = (performance.now() - animationStart) / 1000;
      const duration = animationMode === 'equip' ? anim.equipDuration : Math.max(0.4, (WEAPONS[currentIndex()]?.[0] === 'ESPINGARDA' ? 2.4 : 1.8) * anim.reloadDuration);
      const p = Math.min(1, elapsed / duration);
      const smooth = x => x * x * (3 - 2 * x);
      if (animationMode === 'equip') { lift = -0.34 * (1 - smooth(p)); dip = 0.08 * (1 - smooth(p)); }
      else {
        const raised = smooth(Math.min(1, p / 0.16)) * (1 - smooth((p - 0.82) / 0.18));
        const lowered = smooth((p - 0.22) / 0.18) * (1 - smooth((p - 0.68) / 0.2));
        lift = 0.16 * raised - 0.04 * lowered;
        dip = 0.05 * lowered;
        rotate = -0.18 * raised + 0.12 * lowered;
      }
      if (p >= 1) { animationMode = ''; }
    }
    model.position.set(edit.x || 0, (edit.y || 0) + lift * (anim.reloadLift || 1), (edit.z || 0) + dip);
    model.rotation.set((edit.rx || 0) + rotate, (edit.ry || 0), edit.rz || 0);
    model.scale.setScalar(edit.scale || 1);
    drawModel(animCanvas, model, THREE, yaw, pitch);
    model.position.set(saved.x, saved.y, saved.z); model.rotation.set(saved.rx, saved.ry, saved.rz); model.scale.setScalar(saved.scale);
    if (animationMode) animationFrame = requestAnimationFrame(drawAnimationPreview);
  };

  const enableRotate = canvas => {
    canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      yaw += (e.clientX - drag.x) * 0.012; pitch = Math.max(-0.7, Math.min(0.7, pitch + (e.clientY - drag.y) * 0.006)); drag.x = e.clientX; drag.y = e.clientY;
      drawModel(previewCanvas, model, THREE, yaw, pitch); drawAnimationPreview();
    });
    const stop = () => { drag = null; }; canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop); canvas.addEventListener('lostpointercapture', stop);
  };
  enableRotate(previewCanvas); enableRotate(animCanvas);

  $('#bfw-reset-model').addEventListener('click', () => {
    data.weapons[String(currentIndex())].model = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 }; save(); refreshWeapon();
  });
  $('#bfw-play-reload').addEventListener('click', () => { cancelAnimationFrame(animationFrame); animationMode = 'reload'; animationStart = performance.now(); drawAnimationPreview(); });
  $('#bfw-play-equip').addEventListener('click', () => { cancelAnimationFrame(animationFrame); animationMode = 'equip'; animationStart = performance.now(); drawAnimationPreview(); });
  weaponSelect.addEventListener('change', refreshWeapon);

  let tool = 'select', selected = -1, mapDrag = null;
  const mapCanvas = $('#bfw-map-canvas');
  const getMapXY = e => {
    const rect = mapCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * mapCanvas.width;
    const y = (e.clientY - rect.top) / rect.height * mapCanvas.height;
    return { x: (x - mapCanvas.width / 2) / 7, z: (y - mapCanvas.height / 2) / 7 };
  };
  const renderMap = () => { drawMap(mapCanvas, mapItems(), selected); renderMapControls(); };
  const renderMapControls = () => {
    const box = $('#bfw-map-controls'); box.innerHTML = '';
    if (selected < 0 || !mapItems()[selected]) { box.textContent = 'Select a placed prop to edit its size, height and rotation.'; return; }
    const item = mapItems()[selected];
    const spec = [
      ['w', 'WIDTH', 0.5, 16, 0.5], ['h', 'HEIGHT', 0.5, 14, 0.5], ['d', 'DEPTH', 0.5, 16, 0.5],
      ['rotation', 'ROTATION', -3.14, 3.14, 0.05], ['y', 'ELEVATION', 0, 30, 0.5]
    ];
    for (const [key, label, min, max, step] of spec) {
      const ctl = field(label, min, max, step, item[key] ?? (key === 'h' ? 2 : 3), v => { item[key] = v; save(); drawMap(mapCanvas, mapItems(), selected); });
      box.appendChild(ctl.wrap);
    }
  };
  mapCanvas.addEventListener('pointerdown', e => {
    const p = getMapXY(e), items = mapItems();
    if (tool !== 'select') {
      const defaults = { crate: [3, 2.5, 3], wall: [8, 3.2, 0.7], cover: [4.5, 1.4, 1], platform: [6, 0.8, 6] }[tool];
      items.push({ type: tool, x: p.x, y: 0, z: p.z, w: defaults[0], h: defaults[1], d: defaults[2], rotation: 0 });
      selected = items.length - 1; save(); renderMap(); return;
    }
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < items.length; i++) {
      const score = Math.hypot(items[i].x - p.x, items[i].z - p.z);
      if (score < Math.max(items[i].w, items[i].d) * 0.5 + 1 && score < bestScore) { best = i; bestScore = score; }
    }
    selected = best; mapDrag = best >= 0 ? { id: e.pointerId, dx: items[best].x - p.x, dz: items[best].z - p.z } : null;
    mapCanvas.setPointerCapture?.(e.pointerId); renderMap();
  });
  mapCanvas.addEventListener('pointermove', e => {
    if (!mapDrag || mapDrag.id !== e.pointerId || selected < 0) return;
    const p = getMapXY(e), item = mapItems()[selected]; item.x = Math.round((p.x + mapDrag.dx) * 2) / 2; item.z = Math.round((p.z + mapDrag.dz) * 2) / 2;
    drawMap(mapCanvas, mapItems(), selected);
  });
  mapCanvas.addEventListener('pointerup', () => { if (mapDrag) save(); mapDrag = null; });
  mapCanvas.addEventListener('pointercancel', () => { mapDrag = null; });
  $('#bfw-map').addEventListener('change', () => { selected = -1; renderMap(); });
  root.querySelectorAll('[data-tool]').forEach(btn => btn.addEventListener('click', () => {
    tool = btn.dataset.tool; root.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b === btn));
  }));
  $('#bfw-delete').addEventListener('click', () => { if (selected < 0) return; mapItems().splice(selected, 1); selected = -1; save(); renderMap(); });
  $('#bfw-clear-map').addEventListener('click', () => { data.maps[currentMapKey()] = []; selected = -1; save(); renderMap(); });
  mapSelect.addEventListener('change', renderMap);

  const showTab = name => {
    root.querySelectorAll('.bfw-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    root.querySelectorAll('.bfw-view').forEach(v => v.classList.toggle('active', v.dataset.view === name));
    if (name === 'maps') renderMap();
  };
  root.querySelectorAll('.bfw-tab').forEach(btn => btn.addEventListener('click', () => showTab(btn.dataset.tab)));

  const refreshExport = () => { $('#bfw-code').value = exportWorkshopModule(data); showTab('export'); };
  $('#bfw-export-head').addEventListener('click', refreshExport);
  $('#bfw-export-map').addEventListener('click', refreshExport);
  $('#bfw-export-back').addEventListener('click', () => showTab('weapons'));
  $('#bfw-download').addEventListener('click', () => {
    const blob = new Blob([$('#bfw-code').value], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'blockfire-workshop-export.js'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('#bfw-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#bfw-code').value); status('Code copied to clipboard.'); }
    catch (error) { $('#bfw-code').select(); status('Select the code and press Ctrl+C.'); }
  });
  $('#bfw-close').addEventListener('click', () => { cancelAnimationFrame(animationFrame); root.style.display = 'none'; onClose(); });

  refreshWeapon(); renderMap();
  return {
    show() { root.style.display = 'flex'; refreshWeapon(); showTab('weapons'); },
    hide() { cancelAnimationFrame(animationFrame); root.style.display = 'none'; },
    destroy() { cancelAnimationFrame(animationFrame); disposePreviewModel(model); model = null; root.remove(); }
  };
}
