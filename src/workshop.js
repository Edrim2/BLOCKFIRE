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
const ACTIONS = [['reload', 'RELOAD'], ['equip', 'EQUIP'], ['shoot', 'SHOOT'], ['special', 'SPECIAL']];
const CSS = `
.bfw{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;background:#091117;color:#edf3f5;font:13px system-ui,Arial,sans-serif;user-select:none}
.bfw *{box-sizing:border-box}.bfw-head{display:flex;align-items:center;justify-content:space-between;padding:10px 16px;background:#121e26;border-bottom:1px solid #df902c;gap:10px;flex-shrink:0}
.bfw-head strong{font-size:17px;letter-spacing:2px}.bfw-head small{opacity:.62}.bfw button,.bfw select,.bfw input{font:inherit}.bfw button{border:1px solid #ffffff2b;background:#263943;color:#fff;border-radius:5px;padding:7px 10px;cursor:pointer}.bfw button:hover{border-color:#e9a34b}.bfw button.active{border-color:#ffad3a;background:#554021}.bfw select{background:#1b2b34;color:#fff;border:1px solid #ffffff35;border-radius:5px;padding:7px;max-width:100%}
.bfw-main{display:grid;grid-template-columns:205px minmax(0,1fr);gap:10px;padding:10px;min-height:0;flex:1}.bfw-side,.bfw-panel{background:#121e26;border:1px solid #ffffff19;border-radius:7px;min-height:0;overflow:auto}.bfw-side{padding:11px;display:flex;flex-direction:column;gap:8px}.bfw-panel{padding:12px}.bfw-side button{text-align:left}.bfw-field{background:#1a2a33;border-radius:5px;padding:7px;min-width:0}.bfw-field label{display:flex;justify-content:space-between;gap:6px;font-size:10px;opacity:.85;margin-bottom:5px}.bfw-field output{color:#ffc46e;font-variant-numeric:tabular-nums}.bfw-field input{width:100%;margin:0}.bfw-field input[type=number]{background:#0a151b;border:1px solid #ffffff2a;color:#fff;border-radius:4px;padding:5px}.bfw-title{font-weight:900;letter-spacing:1.4px;margin:0 0 4px;font-size:17px}.bfw-hint{opacity:.64;font-size:11px;margin:0 0 10px;line-height:1.4}.bfw-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.bfw-view{display:none}.bfw-view.active{display:block}.bfw-grid2{display:grid;grid-template-columns:minmax(300px,1.25fr) minmax(260px,1fr);gap:10px}.bfw-stage{position:relative;background:radial-gradient(ellipse at 50% 35%,#263c48,#081116 72%);border:1px solid #ffffff25;border-radius:7px;overflow:hidden;min-height:300px;height:min(54vh,540px)}.bfw-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}.bfw-stage canvas:active{cursor:grabbing}.bfw-stage-label{position:absolute;left:10px;top:8px;z-index:2;color:#dce8ed;background:#071015aa;padding:4px 7px;border-radius:4px;font-size:10px;letter-spacing:1px;pointer-events:none}.bfw-inspector{display:flex;flex-direction:column;gap:8px;min-width:0}.bfw-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.bfw-actions{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.bfw-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:7px 0}.bfw-row label{font-size:11px;opacity:.78}.bfw-row select{flex:1;min-width:120px}.bfw-check{display:inline-flex;gap:6px;align-items:center;font-size:11px}.bfw-check input{accent-color:#f5a33a}.bfw-zoom{display:flex;align-items:center;gap:8px;margin-top:8px}.bfw-zoom input{flex:1;min-width:100px}.bfw-partlist{max-height:165px;overflow:auto;background:#0b151b;border:1px solid #ffffff1b;border-radius:5px;padding:6px;font:10px ui-monospace,monospace;white-space:normal}.bfw-timeline{display:grid;grid-template-columns:90px 1fr;gap:9px;align-items:center;margin:8px 0}.bfw-timeline input{width:100%}.bfw-maptools{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}.bfw-maptools button{font-size:11px}.bfw-status{min-height:18px;font-size:10px;color:#a7e8a5;line-height:1.4}.bfw-export{width:100%;min-height:220px;background:#071015;color:#b7d5c6;border:1px solid #ffffff2b;border-radius:6px;padding:10px;font:11px ui-monospace,monospace;white-space:pre;overflow:auto}
@media(max-width:820px){.bfw-main{grid-template-columns:1fr;overflow:auto}.bfw-side{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));}.bfw-side .bfw-side-title{grid-column:1/-1}.bfw-grid2{grid-template-columns:1fr}.bfw-stage{height:42vh;min-height:240px}.bfw-head small{display:none}}
`;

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

function makeViewport(THREE, host, { perspective = true, map = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(map ? 0x111d22 : 0x09141b, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.prepend(renderer.domElement); // Keep the viewport caption overlay above the canvas.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(map ? 0x17242a : 0x0c1820);
  scene.add(new THREE.HemisphereLight(0xe5f4ff, 0x26313a, 1.65));
  const key = new THREE.DirectionalLight(0xffe0b6, 2.1); key.position.set(-4, 8, 5); scene.add(key);
  const fill = new THREE.DirectionalLight(0x83a9c3, 0.7); fill.position.set(5, 3, -6); scene.add(fill);
  let camera = perspective
    ? new THREE.PerspectiveCamera(38, 1, 0.01, 3000)
    : new THREE.OrthographicCamera(-220, 220, 220, -220, 0.1, 3000);
  const resize = () => {
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)), h = Math.max(1, Math.floor(rect.height));
    renderer.setSize(w, h, false);
    if (camera.isPerspectiveCamera) camera.aspect = w / h;
    else {
      const aspect = w / h, half = 220;
      camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
    }
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  return { renderer, scene, camera, key, fill, resize, observer };
}

function setMeshMaterialPreviewSafe(root) {
  root.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = false; object.receiveShadow = false;
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of mats) {
      if (!material) continue;
      material.transparent = false;
      material.opacity = 1;
      material.depthWrite = true;
      material.depthTest = true;
      material.wireframe = false;
      if ('side' in material) material.side = THREE_SIDE_FRONT;
      material.needsUpdate = true;
    }
  });
}
const THREE_SIDE_FRONT = 0;

function addPrimitive(THREE, root, item) {
  const w = Math.max(0.05, Number(item.w) || 0.25), h = Math.max(0.05, Number(item.h) || 0.25), d = Math.max(0.05, Number(item.d) || 0.25);
  const type = item.type || 'cube';
  let geometry;
  if (type === 'cylinder') geometry = new THREE.CylinderGeometry(w / 2, w / 2, h, 16);
  else if (type === 'sphere') geometry = new THREE.SphereGeometry(Math.max(w, h, d) / 2, 16, 12);
  else geometry = new THREE.BoxGeometry(w, h, d);
  const material = new THREE.MeshStandardMaterial({ color: Number(item.color) || 0x75828a, metalness: 0.25, roughness: 0.72 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = item.id || `custom_${Math.random().toString(36).slice(2, 8)}`;
  mesh.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
  mesh.rotation.set(Number(item.rx) || 0, Number(item.ry) || 0, Number(item.rz) || 0);
  mesh.userData.workshopCustom = true;
  root.add(mesh);
  return mesh;
}

function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
function vec(arr, fallback) { return Array.isArray(arr) ? arr : fallback; }
function interpolatedKey(keys, time) {
  if (!Array.isArray(keys) || !keys.length) return null;
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  if (time <= sorted[0].t) return sorted[0];
  if (time >= sorted[sorted.length - 1].t) return sorted[sorted.length - 1];
  let a = sorted[0], b = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) if (time >= sorted[i].t && time <= sorted[i + 1].t) { a = sorted[i]; b = sorted[i + 1]; break; }
  const span = Math.max(0.0001, b.t - a.t), p = (time - a.t) / span;
  const mix = (x, y, d = 0) => (Number(x ?? d) * (1 - p)) + (Number(y ?? d) * p);
  const aPos = vec(a.pos, [0, 0, 0]), bPos = vec(b.pos, [0, 0, 0]);
  const aRot = vec(a.rot, [0, 0, 0]), bRot = vec(b.rot, [0, 0, 0]);
  const aScale = vec(a.scale, [1, 1, 1]), bScale = vec(b.scale, [1, 1, 1]);
  return { pos: [0,1,2].map(i => mix(aPos[i], bPos[i])), rot: [0,1,2].map(i => mix(aRot[i], bRot[i])), scale: [0,1,2].map(i => mix(aScale[i], bScale[i], 1)) };
}

export function createWorkshop({ THREE, onClose = () => {}, getMapPreviewGroup = null }) {
  if (!document.querySelector('#bf-workshop-style')) {
    const style = document.createElement('style'); style.id = 'bf-workshop-style'; style.textContent = CSS; document.head.appendChild(style);
  }
  const root = document.createElement('section'); root.className = 'bfw';
  root.innerHTML = `
    <header class="bfw-head"><div><strong>BLOCKFIRE WORKSHOP STUDIO</strong><br><small>Geometry · animation · map authoring</small></div><div><button id="bfw-export-head">EXPORT CODE</button> <button id="bfw-close">CLOSE</button></div></header>
    <div class="bfw-main">
      <aside class="bfw-side">
        <div class="bfw-side-title" style="font-weight:900;letter-spacing:1px">STUDIO</div>
        <button class="bfw-tab active" data-tab="weapons">WEAPON GEOMETRY</button>
        <button class="bfw-tab" data-tab="animation">ANIMATION STUDIO</button>
        <button class="bfw-tab" data-tab="maps">MAP STUDIO</button>
        <div style="height:1px;background:#ffffff22;margin:4px 0"></div>
        <label style="font-size:10px;opacity:.7">WEAPON</label><select id="bfw-weapon"></select>
        <label style="font-size:10px;opacity:.7;margin-top:4px">MAP</label><select id="bfw-map"></select>
        <div class="bfw-status" id="bfw-status">Changes save automatically in this browser.</div>
      </aside>
      <main class="bfw-panel">
        <section class="bfw-view active" data-view="weapons">
          <h2 class="bfw-title">WEAPON GEOMETRY EDITOR</h2><p class="bfw-hint">The viewport renders the real game model with solid materials. Select an existing part to transform it or add new primitives. Scroll or use zoom to move the camera.</p>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-weapon-stage"><div class="bfw-stage-label">ACTUAL GAME MODEL · SOLID VIEW</div></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-model-hands" checked> SHOW PLAYER HANDS</label></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-weapon-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-weapon-zoom-out">1.00×</output></div></div>
          <div class="bfw-inspector"><div class="bfw-row"><label>SELECT PART</label><select id="bfw-part"></select></div><div class="bfw-actions"><button data-add-weapon="cube">+ CUBE</button><button data-add-weapon="cylinder">+ CYLINDER</button><button data-add-weapon="sphere">+ SPHERE</button><button id="bfw-delete-part">DELETE PART</button></div><div class="bfw-fields" id="bfw-model-controls"></div><div class="bfw-actions"><button id="bfw-reset-model">RESET WEAPON EDITS</button></div><div class="bfw-partlist" id="bfw-partlist"></div></div></div>
        </section>
        <section class="bfw-view" data-view="animation">
          <h2 class="bfw-title">FULL ANIMATION STUDIO</h2><p class="bfw-hint">Create keyframes for individual parts. Transform values are additive offsets from the original model pose. Enable or hide the player's hands in the preview.</p>
          <div class="bfw-row"><label>ACTION</label><select id="bfw-action">${ACTIONS.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select><label>DURATION</label><input id="bfw-action-duration" type="number" min="0.1" max="5" step="0.05" value="1" style="width:64px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><label>PART</label><select id="bfw-anim-part"></select><label class="bfw-check"><input type="checkbox" id="bfw-hands" checked> SHOW HANDS</label></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-animation-stage"><div class="bfw-stage-label">ANIMATION PREVIEW · DRAG TO ORBIT</div></div><div class="bfw-actions"><button id="bfw-play-animation">▶ PREVIEW ACTION</button><button id="bfw-stop-animation">STOP</button><button id="bfw-add-key">ADD KEYFRAME</button><button id="bfw-delete-key">DELETE KEYFRAME</button></div><div class="bfw-timeline"><label>TIME / POSITION</label><input type="range" id="bfw-time" min="0" max="1" step="0.01" value="0"></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-anim-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-anim-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-animation-controls"></div><div class="bfw-partlist" id="bfw-key-list">No keyframes yet. Add one at the current timeline position.</div><div class="bfw-hint">Special action preview uses the weapon's bolt, pump, slide or grenade hand when available. Add custom keyframes to override the default motion.</div></div></div>
        </section>
        <section class="bfw-view" data-view="maps">
          <h2 class="bfw-title">MAP STUDIO</h2><p class="bfw-hint">The map viewport renders map geometry in 3D. Switch between an orthographic top-down editor and a perspective orbit view. Click the ground to place or select objects, then edit the selected prop.</p>
          <div class="bfw-maptools"><button data-map-tool="select" class="active">SELECT / MOVE</button><button data-map-tool="cube">+ CUBE</button><button data-map-tool="cylinder">+ CYLINDER</button><button data-map-tool="sphere">+ SPHERE</button><button data-map-tool="crate">+ CRATE</button><button data-map-tool="wall">+ WALL</button><button data-map-tool="cover">+ COVER</button><button data-map-tool="platform">+ PLATFORM</button><button id="bfw-map-delete">DELETE</button><button id="bfw-map-clear">CLEAR EDITS</button></div>
          <div class="bfw-row"><button id="bfw-map-top" class="active">TOP DOWN</button><button id="bfw-map-3d">3D ORBIT</button><span class="bfw-hint">Mouse wheel = zoom · drag = rotate in 3D</span></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-map-stage"><div class="bfw-stage-label">MAP GEOMETRY + WORKSHOP PROPS</div></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-map-zoom" type="range" min="0.5" max="2.6" step="0.05" value="1"><output id="bfw-map-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-map-controls"></div><div class="bfw-actions"><button id="bfw-export-map">EXPORT MAP CODE</button></div><div class="bfw-partlist" id="bfw-map-info">Select a primitive tool, then click the map to place it.</div></div></div>
        </section>
        <section class="bfw-view" data-view="export"><h2 class="bfw-title">EXPORT WORKSHOP CODE</h2><p class="bfw-hint">Exports weapon transforms, added geometry, animation keyframes and map props as a JavaScript module.</p><textarea class="bfw-export" id="bfw-code" spellcheck="false"></textarea><div class="bfw-actions"><button id="bfw-download">DOWNLOAD .JS</button><button id="bfw-copy">COPY CODE</button><button id="bfw-export-back">BACK TO STUDIO</button></div></section>
      </main>
    </div>`;
  document.body.appendChild(root);
  const $ = selector => root.querySelector(selector);
  const data = readWorkshopData(); data.weapons ||= {}; data.maps ||= {};
  const weaponSelect = $('#bfw-weapon'), mapSelect = $('#bfw-map');
  for (const [name, index] of WEAPONS) { const option = document.createElement('option'); option.value = String(index); option.textContent = name; weaponSelect.appendChild(option); }
  for (const [key, label] of MAPS) { const option = document.createElement('option'); option.value = key; option.textContent = label; mapSelect.appendChild(option); }
  const ensureWeapon = index => {
    const key = String(index);
    data.weapons[key] ||= { model: {}, animation: {} };
    const entry = data.weapons[key]; entry.model ||= {}; entry.animation ||= {};
    entry.model.parts ||= {}; entry.model.added ||= [];
    entry.animation.tracks ||= {};
    for (const [action] of ACTIONS) entry.animation.tracks[action] ||= {};
    return entry;
  };
  const currentIndex = () => Number(weaponSelect.value || 0);
  const currentMapKey = () => mapSelect.value;
  const mapItems = () => (data.maps[currentMapKey()] ||= []);
  const status = message => { $('#bfw-status').textContent = message; };
  const save = () => { const ok = writeWorkshopData(data); status(ok ? `Saved locally · ${new Date().toLocaleTimeString()}` : 'Could not save: browser storage is full. Export your code.'); };

  // ───────────────────────────── Weapon viewport ─────────────────────────────
  const weaponViewport = makeViewport(THREE, $('#bfw-weapon-stage'));
  let weaponModel = null, selectedPart = 'weapon', weaponDistance = 1, weaponYaw = -0.58, weaponPitch = 0.22, weaponDrag = null;
  let weaponFitDistance = 2.6, selectedPartObject = null;
  const weaponCamState = { target: new THREE.Vector3(0,0,0) };
  const weaponBase = new Map();
  function clearPreviewGroup() {
    if (weaponModel) { weaponViewport.scene.remove(weaponModel); disposePreviewModel(weaponModel); weaponModel = null; }
    weaponBase.clear();
  }
  function refreshWeaponPartList() {
    const select = $('#bfw-part'), list = $('#bfw-partlist');
    const current = selectedPart;
    select.innerHTML = '';
    const found = [];
    if (weaponModel) weaponModel.traverse(object => {
      if (!object.name || object === weaponModel || (!object.isMesh && object.name !== 'weapon' && object.name !== 'leftHand' && object.name !== 'rightHand' && object.name !== 'magazine' && object.name !== 'bolt' && object.name !== 'pump')) return;
      if (!found.some(v => v.name === object.name)) found.push(object);
    });
    for (const object of found) { const option = document.createElement('option'); option.value = object.name; option.textContent = `${object.isMesh ? 'MESH' : 'GROUP'} · ${object.name}`; select.appendChild(option); }
    if (found.some(v => v.name === current)) selectedPart = current; else selectedPart = found[0]?.name || 'weapon';
    select.value = selectedPart;
    list.textContent = found.map(v => `${v.name}${v.isMesh ? ' [mesh]' : ' [group]'}`).join('\n');
    selectedPartObject = weaponModel?.getObjectByName(selectedPart) || weaponModel;
  }
  function createWeaponScene() {
    clearPreviewGroup();
    weaponModel = createWeaponPreviewModel(THREE, currentIndex(), 'neutral', { includeHands: true });
    const entry = ensureWeapon(currentIndex()), rootEdit = entry.model;
    // root pose is applied to the preview root only; mesh part transforms are applied by Weapon.buildModel.
    const weaponRoot = weaponModel.getObjectByName('weapon');
    if (weaponRoot) {
      weaponRoot.position.add(new THREE.Vector3(Number(rootEdit.x)||0, Number(rootEdit.y)||0, Number(rootEdit.z)||0));
      weaponRoot.rotation.x += Number(rootEdit.rx)||0; weaponRoot.rotation.y += Number(rootEdit.ry)||0; weaponRoot.rotation.z += Number(rootEdit.rz)||0;
      weaponRoot.scale.multiplyScalar(Math.max(0.4, Number(rootEdit.scale)||1));
    }
    const groupEdits = rootEdit.groups || {};
    const hiddenParts = new Set(rootEdit.hiddenParts || []);
    weaponModel.traverse(object => {
      if (object.isMesh) {
        if (hiddenParts.has(object.name)) object.visible = false;
        object.material && (Array.isArray(object.material) ? object.material.forEach(m => { m.wireframe = false; }) : (object.material.wireframe = false));
      }
      if (object.isMesh || object.isGroup) {
        if (!object.userData.workshopBase) object.userData.workshopBase = { pos: object.position.toArray(), rot: [object.rotation.x, object.rotation.y, object.rotation.z], scale: object.scale.toArray() };
        weaponBase.set(object, { pos: object.position.clone(), rot: object.rotation.clone(), scale: object.scale.clone() });
        const edit = groupEdits[object.name];
        if (edit) {
          const pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1];
          object.position.add(new THREE.Vector3(...pos)); object.rotation.x+=rot[0]||0;object.rotation.y+=rot[1]||0;object.rotation.z+=rot[2]||0;object.scale.multiply(new THREE.Vector3(...scale));
        }
      }
    });
    weaponModel.traverse(object => { if (object.name === 'leftHand' || object.name === 'rightHand') object.visible = $('#bfw-model-hands')?.checked !== false; });
    setMeshMaterialPreviewSafe(weaponModel);
    weaponViewport.scene.add(weaponModel);
    weaponModel.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(weaponModel), size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    weaponModel.position.sub(center);
    weaponFitDistance = Math.max(size.x, size.y, size.z, 0.35) * 1.75;
    refreshWeaponPartList(); renderWeaponControls(); updateWeaponCamera(); renderWeapon();
    buildAnimationPartSelect();
  }
  function updateWeaponCamera() {
    const distance = weaponFitDistance / weaponDistance;
    const cp = Math.cos(weaponPitch);
    weaponViewport.camera.position.set(
      Math.sin(weaponYaw) * cp * distance,
      Math.sin(weaponPitch) * distance,
      Math.cos(weaponYaw) * cp * distance
    );
    weaponViewport.camera.lookAt(weaponCamState.target);
    weaponViewport.camera.updateProjectionMatrix();
  }
  function renderWeapon() { if (weaponModel) { updateWeaponCamera(); weaponViewport.renderer.render(weaponViewport.scene, weaponViewport.camera); } }
  function weaponObjectEdit(object) {
    const model = ensureWeapon(currentIndex()).model;
    if (object?.userData?.workshopCustom) return model.added.find(item => item.id === object.name) || null;
    if (object?.isGroup && ['weapon','leftHand','rightHand'].includes(object.name)) return model.groups ||= {}, model.groups[object.name] ||= {pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
    if (!object?.isMesh || !object.name) return null;
    return model.parts[object.name] ||= { pos: [0,0,0], rot: [0,0,0], scale: [1,1,1] };
  }
  function renderWeaponControls() {
    const box = $('#bfw-model-controls'); box.innerHTML = '';
    const obj = selectedPartObject = weaponModel?.getObjectByName(selectedPart) || weaponModel;
    if (!obj) return;
    const custom = obj.userData?.workshopCustom;
    const edit = weaponObjectEdit(obj);
    const values = custom ? { pos: [edit.x, edit.y, edit.z], rot: [edit.rx||0, edit.ry||0, edit.rz||0], scale: [edit.w, edit.h, edit.d] }
      : edit ? { pos: edit.pos || [0,0,0], rot: edit.rot || [0,0,0], scale: edit.scale || [1,1,1] }
      : { pos:[0,0,0], rot:[0,0,0], scale:[1,1,1] };
    const specs = [
      ['X OFFSET','pos',0,-2,2,0.01], ['Y OFFSET','pos',1,-2,2,0.01], ['Z OFFSET','pos',2,-2,2,0.01],
      ['ROT X','rot',0,-3.14,3.14,0.01], ['ROT Y','rot',1,-3.14,3.14,0.01], ['ROT Z','rot',2,-3.14,3.14,0.01],
      [custom?'WIDTH':'SCALE X','scale',0,0.05,custom?2:3,0.01], [custom?'HEIGHT':'SCALE Y','scale',1,0.05,custom?2:3,0.01], [custom?'DEPTH':'SCALE Z','scale',2,0.05,custom?2:3,0.01]
    ];
    for (const [label, key, index, min, max, step] of specs) {
      const field = document.createElement('div'); field.className='bfw-field';
      const head=document.createElement('label'); head.textContent=label; const out=document.createElement('output'); out.textContent=Number(values[key][index] ?? 0).toFixed(2); head.appendChild(out);
      const input=document.createElement('input'); input.type='range'; input.min=min; input.max=max; input.step=step; input.value=Number(values[key][index] ?? 0);
      input.addEventListener('input',()=>{
        const val=Number(input.value); out.textContent=val.toFixed(2);
        if (custom) {
          if (key==='pos') edit[['x','y','z'][index]]=val;
          else if (key==='rot') edit[['rx','ry','rz'][index]]=val;
          else edit[['w','h','d'][index]]=val;
          const baseSize = obj.userData.workshopBaseSize || [Math.max(0.025,Number(edit.w)||0.2),Math.max(0.025,Number(edit.h)||0.2),Math.max(0.025,Number(edit.d)||0.2)];
          if (key==='pos') obj.position[['x','y','z'][index]]=val;
          else if (key==='rot') obj.rotation[['x','y','z'][index]]=val;
          else obj.scale[['x','y','z'][index]]=Math.max(0.05,Number(edit[['w','h','d'][index]])||baseSize[index]) / Math.max(0.025,baseSize[index]);
          obj.updateMatrix();
        } else if (edit) {
          if (key==='pos') edit.pos[index]=val; else if (key==='rot') edit.rot[index]=val; else edit.scale[index]=val;
          const base = obj.userData.workshopBase || {pos:obj.position.toArray(),rot:[obj.rotation.x,obj.rotation.y,obj.rotation.z],scale:obj.scale.toArray()};
          obj.position.set(base.pos[0]+(edit.pos[0]||0),base.pos[1]+(edit.pos[1]||0),base.pos[2]+(edit.pos[2]||0));
          obj.rotation.set(base.rot[0]+(edit.rot[0]||0),base.rot[1]+(edit.rot[1]||0),base.rot[2]+(edit.rot[2]||0));
          obj.scale.set(base.scale[0]*(edit.scale[0]||1),base.scale[1]*(edit.scale[1]||1),base.scale[2]*(edit.scale[2]||1));
        }
        save(); renderWeapon();
      }); field.append(head,input); box.appendChild(field);
    }
    const material = Array.isArray(obj.material) ? obj.material.find(m=>m?.color) : obj.material;
    if (obj.isMesh) {
    const colorField=document.createElement('div');colorField.className='bfw-field';
    const colorHead=document.createElement('label');colorHead.textContent='MATERIAL COLOR';colorField.appendChild(colorHead);
    const colorInput=document.createElement('input');colorInput.type='color';
    const storedColor=edit?.color;
    const currentHex=storedColor!=null?Number(storedColor).toString(16).padStart(6,'0').slice(-6):(material?.color?.getHexString?.()||'75828a');
    colorInput.value=`#${currentHex}`;colorInput.addEventListener('input',()=>{
      const color=parseInt(colorInput.value.slice(1),16);if(edit)edit.color=color;
      const materials=Array.isArray(obj.material)?obj.material:[obj.material];for(const mat of materials)mat?.color?.setHex?.(color);
      save();renderWeapon();
    });colorField.appendChild(colorInput);box.appendChild(colorField);
    }
  }
  $('#bfw-part').addEventListener('change',()=>{selectedPart=$('#bfw-part').value; renderWeaponControls();});
  $('#bfw-model-hands').addEventListener('change',()=>{weaponModel?.traverse(object=>{if(object.name==='leftHand'||object.name==='rightHand')object.visible=$('#bfw-model-hands').checked;});renderWeapon();});
  root.querySelectorAll('[data-add-weapon]').forEach(btn=>btn.addEventListener('click',()=>{
    const model=ensureWeapon(currentIndex()).model; const type=btn.dataset.addWeapon;
    const id=`custom_${Date.now().toString(36)}_${Math.floor(Math.random()*9999)}`;
    model.added.push({id,type,x:0.12,y:0.14,z:-0.42,w:0.22,h:0.18,d:0.22,color:0x59656d}); save();
    createWeaponScene(); selectedPart=id; refreshWeaponPartList(); $('#bfw-part').value=id; renderWeaponControls();
  }));
  $('#bfw-delete-part').addEventListener('click',()=>{
    const model=ensureWeapon(currentIndex()).model;
    const obj=weaponModel?.getObjectByName(selectedPart);
    if (obj?.userData?.workshopCustom) { model.added=model.added.filter(item=>item.id!==selectedPart); save(); createWeaponScene(); }
    else if (obj?.isMesh && obj.name) { model.hiddenParts ||= []; if (!model.hiddenParts.includes(obj.name)) model.hiddenParts.push(obj.name); save(); createWeaponScene(); }
    else status('Select a mesh or custom primitive to delete/hide.');
  });
  $('#bfw-reset-model').addEventListener('click',()=>{data.weapons[String(currentIndex())].model={parts:{},added:[]};save();createWeaponScene();});
  function bindZoom(id, outId, apply) { const input=$(id), output=$(outId); input.addEventListener('input',()=>{const value=Number(input.value);output.textContent=value.toFixed(2)+'×';apply(value);}); }
  bindZoom('#bfw-weapon-zoom','#bfw-weapon-zoom-out',v=>{weaponDistance=v;renderWeapon();});
  function attachOrbit(host, onMove, onZoom) {
    let drag=null;
    host.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};host.setPointerCapture?.(e.pointerId);});
    host.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;onMove(dx,dy);});
    const stop=()=>{drag=null;};host.addEventListener('pointerup',stop);host.addEventListener('pointercancel',stop);host.addEventListener('lostpointercapture',stop);
    host.addEventListener('wheel',e=>{e.preventDefault();onZoom(Math.exp(-e.deltaY*0.001));},{passive:false});
  }
  attachOrbit($('#bfw-weapon-stage'),(dx,dy)=>{weaponYaw+=dx*0.008;weaponPitch=Math.max(-1.2,Math.min(1.2,weaponPitch+dy*0.006));renderWeapon();},factor=>{weaponDistance=Math.max(.35,Math.min(4,weaponDistance*factor));$('#bfw-weapon-zoom').value=weaponDistance;$('#bfw-weapon-zoom-out').textContent=weaponDistance.toFixed(2)+'×';renderWeapon();});
  const weaponPicker=new THREE.Raycaster(),weaponPointer=new THREE.Vector2();
  $('#bfw-weapon-stage').addEventListener('click',event=>{
    if(!weaponModel)return;const rect=weaponViewport.renderer.domElement.getBoundingClientRect();
    weaponPointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
    weaponPicker.setFromCamera(weaponPointer,weaponViewport.camera);
    const hit=weaponPicker.intersectObject(weaponModel,true).find(item=>item.object.name&&item.object.isMesh);
    if(hit){selectedPart=hit.object.name;$('#bfw-part').value=selectedPart;renderWeaponControls();}
  });

  // ───────────────────────────── Animation Studio ────────────────────────────
  const animViewport=makeViewport(THREE,$('#bfw-animation-stage'));
  let animModel=null, animYaw=-0.58,animPitch=.22,animDistance=1,animFitDistance=2.6,animPlay=false,animStart=0,animFrame=0,animPosition=0;
  const animBase=new Map();
  const animationName=()=>$('#bfw-action').value;
  const animPart=()=>$('#bfw-anim-part').value||'weapon';
  const actionEdit=()=>ensureWeapon(currentIndex()).animation;
  const currentActionDuration=()=>{
    const stored=Number(actionEdit().durations?.[animationName()]);
    return Number.isFinite(stored) && stored >= 0.1
      ? Math.min(5, stored)
      : 1;
  };
  function rebuildAnimationPreview(){
    $('#bfw-action-duration').value=currentActionDuration();
    if(animModel){animViewport.scene.remove(animModel);disposePreviewModel(animModel);}
    animModel=createWeaponPreviewModel(THREE,currentIndex(),'neutral',{includeHands:true});
    const modelEdit=ensureWeapon(currentIndex()).model;
    const animWeaponRoot=animModel.getObjectByName('weapon');
    if(animWeaponRoot){animWeaponRoot.position.add(new THREE.Vector3(Number(modelEdit.x)||0,Number(modelEdit.y)||0,Number(modelEdit.z)||0));animWeaponRoot.rotation.x+=Number(modelEdit.rx)||0;animWeaponRoot.rotation.y+=Number(modelEdit.ry)||0;animWeaponRoot.rotation.z+=Number(modelEdit.rz)||0;animWeaponRoot.scale.multiplyScalar(Math.max(.4,Number(modelEdit.scale)||1));}
    for(const [name,edit] of Object.entries(modelEdit.groups||{})){const obj=animModel.getObjectByName(name);if(!obj)continue;const pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1];obj.position.add(new THREE.Vector3(...pos));obj.rotation.x+=rot[0]||0;obj.rotation.y+=rot[1]||0;obj.rotation.z+=rot[2]||0;obj.scale.multiply(new THREE.Vector3(...scale));}
    animBase.clear();
    animModel.traverse(obj=>{if(obj.isMesh){if(Array.isArray(obj.material))obj.material.forEach(m=>m.wireframe=false);else if(obj.material)obj.material.wireframe=false;} if(obj.isMesh||obj.isGroup)animBase.set(obj,{pos:obj.position.clone(),rot:obj.rotation.clone(),scale:obj.scale.clone()});});
    setMeshMaterialPreviewSafe(animModel);
    animViewport.scene.add(animModel); setAnimationHands();
    animModel.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(animModel),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    animModel.position.sub(center);
    animFitDistance=Math.max(size.x,size.y,size.z,.35)*1.75;
    buildAnimationPartSelect();renderAnimationAt(animPosition);updateAnimCamera();renderAnim();
  }
  function setAnimationHands(){const show=$('#bfw-hands').checked;animModel?.traverse(obj=>{if(obj.name==='leftHand'||obj.name==='rightHand')obj.visible=show;});}
  function buildAnimationPartSelect(){
    const select=$('#bfw-anim-part');if(!select||!animModel)return;const current=select.value;select.innerHTML='';
    const seen=new Set();animModel.traverse(obj=>{if(!obj.name||obj===animModel||seen.has(obj.name))return;if(obj.isMesh||['weapon','leftHand','rightHand','magazine','bolt','pump'].includes(obj.name)){seen.add(obj.name);const option=document.createElement('option');option.value=obj.name;option.textContent=obj.name;select.appendChild(option);}});
    if(seen.has(current))select.value=current;else select.value='weapon';renderAnimationControls();
  }
  function trackKeys(){const action=animationName();return actionEdit().tracks[action] ||= {};}
  function partTrack(){const part=animPart();return trackKeys()[part] ||= {keys:[]};}
  function capturePartPose(part){const obj=animModel?.getObjectByName(part);if(!obj)return null;return {pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};}
  function defaultAnimationPose(name,t){
    const p=Math.max(0,Math.min(1,t)), a=ensureWeapon(currentIndex()), weapon=WEAPONS[currentIndex()]?.[0]||'';
    const smooth=ease, wave=Math.sin(p*Math.PI);
    if(name==='equip') return {
      weapon:{pos:[0,-.34*(1-smooth(p)),.07*(1-smooth(p))],rot:[.30*(1-smooth(p)),0,.05*(1-smooth(p))]},
      leftHand:{pos:[0,-.12*(1-smooth(p)),0],rot:[0,0,.10*(1-smooth(p))]},rightHand:{pos:[0,-.12*(1-smooth(p)),0],rot:[0,0,-.08*(1-smooth(p))]}
    };
    if(name==='reload') return {
      weapon:{pos:[0,.14*wave,-.035*wave],rot:[-.15*wave,0,0]},
      leftHand:{pos:[-.15*wave,.07*wave,.12*wave],rot:[.10*wave,0,.28*wave]},
      rightHand:{pos:[0,.04*wave,0],rot:[-.08*wave,0,0]},
      magazine:{pos:[0,-.12*wave,.02*wave],rot:[.08*wave,0,0]},bolt:{pos:[0,0,.10*wave],rot:[0,0,.06*wave]},pump:{pos:[0,0,.12*wave],rot:[0,0,0]}
    };
    if(name==='shoot') return {weapon:{pos:[0,0,.16*wave],rot:[-.22*wave,0,.02*wave]},leftHand:{pos:[0,0,.05*wave],rot:[-.04*wave,0,0]},rightHand:{pos:[0,0,.05*wave],rot:[-.04*wave,0,0]},bolt:{pos:[0,.02*wave,.13*wave],rot:[-.04*wave,0,0]}};
    return {weapon:{pos:[0,.05*wave,0],rot:[.12*wave,0,0]},rightHand:{pos:[0,.06*wave,0],rot:[.42*wave,0,-.08*wave]},bolt:{pos:[0,0,.15*wave],rot:[0,0,.12*wave]},pump:{pos:[0,0,.16*wave],rot:[0,0,0]}};
  }
  function resetAnimPose(){if(!animModel)return;animModel.traverse(obj=>{const base=animBase.get(obj);if(!base)return;obj.position.copy(base.pos);obj.rotation.copy(base.rot);obj.scale.copy(base.scale);});}
  function renderAnimationAt(time){
    if(!animModel)return;animPosition=Math.max(0,Math.min(1,time));resetAnimPose();
    const action=animationName(),defaults=defaultAnimationPose(action,animPosition),tracks=trackKeys();
    for(const [part,pose] of Object.entries(defaults)){const obj=animModel.getObjectByName(part);if(!obj)continue;obj.position.add(new THREE.Vector3(...pose.pos));obj.rotation.x+=pose.rot[0];obj.rotation.y+=pose.rot[1];obj.rotation.z+=pose.rot[2];}
    for(const [part,track] of Object.entries(tracks)){const obj=animModel.getObjectByName(part);if(!obj)continue;const value=interpolatedKey(track.keys,animPosition);if(!value)continue;obj.position.add(new THREE.Vector3(...value.pos));obj.rotation.x+=value.rot[0];obj.rotation.y+=value.rot[1];obj.rotation.z+=value.rot[2];obj.scale.multiply(new THREE.Vector3(...value.scale));}
    const list=$('#bfw-key-list');const keys=tracks[animPart()]?.keys||[];list.textContent=keys.length?keys.map(k=>`${k.t.toFixed(2)} · pos ${k.pos.map(v=>v.toFixed(2)).join(', ')} · rot ${k.rot.map(v=>v.toFixed(2)).join(', ')}`).join('\n'):'No keyframes for this part/action. Add one at the current timeline position.';
    renderAnim();
  }
  function updateAnimCamera(){const dist=animFitDistance/animDistance,cp=Math.cos(animPitch);animViewport.camera.position.set(Math.sin(animYaw)*cp*dist,Math.sin(animPitch)*dist,Math.cos(animYaw)*cp*dist);animViewport.camera.lookAt(0,0,0);}
  function renderAnim(){if(animModel){updateAnimCamera();animViewport.renderer.render(animViewport.scene,animViewport.camera);}}
  function renderAnimationControls(){
    const box=$('#bfw-animation-controls');if(!box)return;box.innerHTML='';const keys=partTrack().keys;let key=keys.find(k=>Math.abs(k.t-animPosition)<.015);const value=key||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
    const specs=[['POS X','pos',0,-1.5,1.5],['POS Y','pos',1,-1.5,1.5],['POS Z','pos',2,-1.5,1.5],['ROT X','rot',0,-3.14,3.14],['ROT Y','rot',1,-3.14,3.14],['ROT Z','rot',2,-3.14,3.14],['SCALE X','scale',0,.2,2.5],['SCALE Y','scale',1,.2,2.5],['SCALE Z','scale',2,.2,2.5]];
    for(const [label,kind,index,min,max] of specs){const field=document.createElement('div');field.className='bfw-field';const head=document.createElement('label');head.textContent=label;const out=document.createElement('output');out.textContent=Number(value[kind][index]).toFixed(2);head.appendChild(out);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=.01;input.value=value[kind][index];input.addEventListener('input',()=>{out.textContent=Number(input.value).toFixed(2);if(!key){key={t:animPosition,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};keys.push(key);}key[kind][index]=Number(input.value);keys.sort((a,b)=>a.t-b.t);save();renderAnimationAt(animPosition);});field.append(head,input);box.appendChild(field);}
  }
  function previewAnimation(){animPlay=true;const duration=currentActionDuration();animStart=performance.now()-animPosition*duration*1000;cancelAnimationFrame(animFrame);const tick=now=>{if(!animPlay)return;const t=Math.min(1,(now-animStart)/(duration*1000));$('#bfw-time').value=t;animPosition=t;renderAnimationAt(t);if(t>=1){animPlay=false;return;}animFrame=requestAnimationFrame(tick);};animFrame=requestAnimationFrame(tick);}
  $('#bfw-hands').addEventListener('change',()=>{setAnimationHands();renderAnim();});
  $('#bfw-action').addEventListener('change',()=>{animPosition=0;$('#bfw-time').value=0;$('#bfw-action-duration').value=currentActionDuration();renderAnimationControls();renderAnimationAt(0);});
  $('#bfw-action-duration').addEventListener('change',()=>{const value=Math.max(.1,Math.min(5,Number($('#bfw-action-duration').value)||1));actionEdit().durations ||= {};actionEdit().durations[animationName()]=value;$('#bfw-action-duration').value=value;save();});
  $('#bfw-anim-part').addEventListener('change',()=>{renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-time').addEventListener('input',()=>{animPlay=false;cancelAnimationFrame(animFrame);animPosition=Number($('#bfw-time').value);renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-play-animation').addEventListener('click',previewAnimation);
  $('#bfw-stop-animation').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);renderAnimationAt(animPosition);});
  $('#bfw-add-key').addEventListener('click',()=>{const keys=partTrack().keys;const existing=keys.find(k=>Math.abs(k.t-animPosition)<.02);if(!existing)keys.push({t:animPosition,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]});keys.sort((a,b)=>a.t-b.t);save();renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-delete-key').addEventListener('click',()=>{const track=partTrack();track.keys=track.keys.filter(k=>Math.abs(k.t-animPosition)>.025);save();renderAnimationControls();renderAnimationAt(animPosition);});
  bindZoom('#bfw-anim-zoom','#bfw-anim-zoom-out',v=>{animDistance=v;renderAnim();});
  attachOrbit($('#bfw-animation-stage'),(dx,dy)=>{animYaw+=dx*.008;animPitch=Math.max(-1.1,Math.min(1.1,animPitch+dy*.006));renderAnim();},factor=>{animDistance=Math.max(.35,Math.min(4,animDistance*factor));$('#bfw-anim-zoom').value=animDistance;$('#bfw-anim-zoom-out').textContent=animDistance.toFixed(2)+'×';renderAnim();});

  // ───────────────────────────── Map Studio ──────────────────────────────────
  const mapViewport=makeViewport(THREE,$('#bfw-map-stage'),{perspective:false,map:true});
  let mapBase=null,mapProps=new THREE.Group(),mapBaseCache=new Map(),mapTool='select',mapSelected=-1,map3D=false,mapYaw=.78,mapPitch=.55,mapDistance=1,mapDrag=null;
  let mapFitHalf=220, mapEditRange=330, mapPreviewReady=false;
  const mapTarget=new THREE.Vector3(0,0,0);
  const mapRaycaster=new THREE.Raycaster(),mapPointer=new THREE.Vector2(),mapGround=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  let mapGroundPoint=new THREE.Vector3();
  function currentMapParts(){const [mode,id]=currentMapKey().split(':');return {mode,id};}
  function buildMapPreview(){
    mapPreviewReady=true;
    if(mapBase){mapViewport.scene.remove(mapBase);mapBase.traverse?.(()=>{});mapBase=null;}
    mapViewport.scene.remove(mapProps);mapProps=new THREE.Group();
    const {mode,id}=currentMapParts();
    try {
      const key=currentMapKey();
      if (mapBaseCache.has(key)) mapBase=mapBaseCache.get(key);
      else { mapBase=getMapPreviewGroup?.(mode,id) || null; if(mapBase)mapBaseCache.set(key,mapBase); }
    } catch(error){ console.warn('Workshop map preview:',error); }
    if(!mapBase){mapBase=new THREE.Group();const floor=new THREE.Mesh(new THREE.BoxGeometry(400,.25,400),new THREE.MeshStandardMaterial({color:0x39454a}));floor.position.y=-.18;mapBase.add(floor);}
    mapBase.traverse(object=>{if(object.isMesh){object.castShadow=false;object.receiveShadow=false;}});
    mapBase.updateMatrixWorld(true);
    const mapBounds = new THREE.Box3().setFromObject(mapBase);
    if (!mapBounds.isEmpty()) {
      const mapSize = mapBounds.getSize(new THREE.Vector3());
      const mapCenter = mapBounds.getCenter(new THREE.Vector3());
      mapTarget.set(mapCenter.x, 0, mapCenter.z);
      mapFitHalf = Math.max(24, mapSize.x * 0.58, mapSize.z * 0.58);
      mapEditRange = Math.max(220, mapFitHalf * 1.5);
    } else { mapTarget.set(0,0,0); mapFitHalf=220; mapEditRange=330; }
    mapViewport.scene.add(mapBase);
    mapViewport.scene.add(mapProps);
    mapSelected=-1;renderMapProps();renderMapControls();updateMapCamera();renderMap();
  }
  function makeMapProp(item,index){
    const type=item.type||'cube';let geometry;
    const w=Math.max(.2,Number(item.w)||2),h=Math.max(.2,Number(item.h)||2),d=Math.max(.2,Number(item.d)||2);
    if(type==='cylinder')geometry=new THREE.CylinderGeometry(w/2,w/2,h,16);
    else if(type==='sphere')geometry=new THREE.SphereGeometry(Math.max(w,h,d)/2,16,12);
    else geometry=new THREE.BoxGeometry(w,h,d);
    const palette={crate:0x8a6748,wall:0x78858c,cover:0x466777,platform:0x858b82,cube:0x8b9499,cylinder:0x8b9499,sphere:0x8b9499};
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:mapSelected===index?0xffbd58:(Number(item.color)||palette[type]||0x8b9499),roughness:.78}));
    mesh.position.set(Number(item.x)||0,(Number(item.y)||0)+h/2,Number(item.z)||0);mesh.rotation.y=Number(item.rotation)||0;
    mesh.userData.mapItemIndex=index;mesh.userData.workshopMapProp=true;mesh.castShadow=false;mesh.receiveShadow=false;return mesh;
  }
  function renderMapProps(){for(const child of [...mapProps.children]){mapProps.remove(child);child.geometry?.dispose?.();if(Array.isArray(child.material))child.material.forEach(m=>m.dispose?.());else child.material?.dispose?.();}mapItems().forEach((item,index)=>mapProps.add(makeMapProp(item,index)));}
  function updateMapCamera(){
    const aspect=Math.max(.5,($('#bfw-map-stage').clientWidth||700)/Math.max(1,$('#bfw-map-stage').clientHeight||450));
    if(map3D){
      const dist=Math.max(55,mapFitHalf*2.0/mapDistance),cp=Math.cos(mapPitch);
      mapViewport.camera=new THREE.PerspectiveCamera(48,aspect,.1,5000);
      mapViewport.camera.position.set(mapTarget.x+Math.sin(mapYaw)*cp*dist,mapTarget.y+Math.sin(mapPitch)*dist,mapTarget.z+Math.cos(mapYaw)*cp*dist);
      mapViewport.camera.lookAt(mapTarget);
    } else {
      const half=mapFitHalf/mapDistance;
      mapViewport.camera=new THREE.OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,5000);
      mapViewport.camera.position.set(mapTarget.x,Math.max(600,mapFitHalf*3),mapTarget.z);
      mapViewport.camera.up.set(0,0,-1);mapViewport.camera.lookAt(mapTarget);
    }
    mapViewport.camera.updateProjectionMatrix();
  }
  function renderMap(){updateMapCamera();mapViewport.renderer.render(mapViewport.scene,mapViewport.camera);}
  function renderMapControls(){const box=$('#bfw-map-controls');box.innerHTML='';const item=mapItems()[mapSelected];if(!item){$('#bfw-map-info').textContent=`${currentMapKey()}\n${mapItems().length} workshop props\nSelect an existing object or choose a primitive tool.`;return;}
    const fields=[['X','x',-mapEditRange,mapEditRange,.5],['Z','z',-mapEditRange,mapEditRange,.5],['WIDTH','w',.2,40,.2],['HEIGHT','h',.2,30,.2],['DEPTH','d',.2,40,.2],['ELEVATION','y',0,80,.25],['ROTATION','rotation',-3.14,3.14,.02]];
    for(const [label,key,min,max,step] of fields){const c=document.createElement('div');c.className='bfw-field';const h=document.createElement('label');h.textContent=label;const o=document.createElement('output');o.textContent=Number(item[key]??0).toFixed(2);h.appendChild(o);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=Number(item[key]??0);input.addEventListener('input',()=>{item[key]=Number(input.value);o.textContent=Number(input.value).toFixed(2);renderMapProps();renderMap();save();});c.append(h,input);box.append(c);}
    const colorField=document.createElement('div');colorField.className='bfw-field';const colorLabel=document.createElement('label');colorLabel.textContent='PROP COLOR';colorField.appendChild(colorLabel);const colorInput=document.createElement('input');colorInput.type='color';colorInput.value=`#${Number(item.color||0x8b9499).toString(16).padStart(6,'0').slice(-6)}`;colorInput.addEventListener('input',()=>{item.color=parseInt(colorInput.value.slice(1),16);renderMapProps();renderMap();save();});colorField.appendChild(colorInput);box.appendChild(colorField);
    $('#bfw-map-info').textContent=`Selected: ${item.type}\nIndex: ${mapSelected}\nMove by dragging in the viewport or use X / Z controls.`;
  }
  function mapPoint(e){const rect=mapViewport.renderer.domElement.getBoundingClientRect();mapPointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);mapRaycaster.setFromCamera(mapPointer,mapViewport.camera);return mapRaycaster.ray.intersectPlane(mapGround,mapGroundPoint)?.clone()||null;}
  function addMapItem(type,point){const item={type,x:Math.round(point.x*2)/2,y:0,z:Math.round(point.z*2)/2,w: type==='wall'?8:type==='platform'?6: type==='cylinder'||type==='sphere'?2:3,h:type==='wall'?3.2:type==='platform'?.8:2,d:type==='wall'?.7:type==='platform'?6:3,rotation:0};mapItems().push(item);mapSelected=mapItems().length-1;save();renderMapProps();renderMapControls();renderMap();}
  function selectMapProp(point){let best=-1,bestScore=Infinity;for(let i=0;i<mapItems().length;i++){const it=mapItems()[i],score=Math.hypot(it.x-point.x,it.z-point.z);if(score<Math.max(it.w,it.d)*.55+1.5&&score<bestScore){best=i;bestScore=score;}}mapSelected=best;}
  const mapCanvas=mapViewport.renderer.domElement;
  mapCanvas.addEventListener('pointerdown',e=>{
    if(map3D&&e.button===2){mapDrag={orbit:true,id:e.pointerId,x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    const point=mapPoint(e);if(!point)return;
    if(mapTool!=='select'){addMapItem(mapTool,point);mapDrag={move:true,id:e.pointerId,lastX:point.x,lastZ:point.z};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    const intersections=mapRaycaster.intersectObjects(mapProps.children,false);if(intersections.length)mapSelected=intersections[0].object.userData.mapItemIndex;else selectMapProp(point);
    mapDrag=mapSelected>=0?{move:true,id:e.pointerId,lastX:point.x,lastZ:point.z}:(map3D?{orbit:true,id:e.pointerId,x:e.clientX,y:e.clientY}:null);
    mapCanvas.setPointerCapture?.(e.pointerId);renderMapProps();renderMapControls();renderMap();
  });
  mapCanvas.addEventListener('pointermove',e=>{if(!mapDrag||mapDrag.id!==e.pointerId)return;if(mapDrag.orbit){mapYaw+=(e.clientX-mapDrag.x)*.008;mapPitch=Math.max(.12,Math.min(1.2,mapPitch+(e.clientY-mapDrag.y)*.006));mapDrag.x=e.clientX;mapDrag.y=e.clientY;renderMap();return;}if(!mapDrag.move||mapSelected<0)return;const point=mapPoint(e);if(!point)return;const item=mapItems()[mapSelected];item.x=Math.round(point.x*2)/2;item.z=Math.round(point.z*2)/2;renderMapProps();renderMap();});
  const endMapDrag=()=>{if(mapDrag?.move){save();renderMapControls();}mapDrag=null;};mapCanvas.addEventListener('pointerup',endMapDrag);mapCanvas.addEventListener('pointercancel',endMapDrag);mapCanvas.addEventListener('contextmenu',e=>e.preventDefault());
  mapCanvas.addEventListener('wheel',e=>{e.preventDefault();mapDistance=Math.max(.5,Math.min(2.6,mapDistance*Math.exp(-e.deltaY*.001)));$('#bfw-map-zoom').value=mapDistance;$('#bfw-map-zoom-out').textContent=mapDistance.toFixed(2)+'×';renderMap();},{passive:false});
  root.querySelectorAll('[data-map-tool]').forEach(btn=>btn.addEventListener('click',()=>{mapTool=btn.dataset.mapTool;root.querySelectorAll('[data-map-tool]').forEach(b=>b.classList.toggle('active',b===btn));}));
  $('#bfw-map-top').addEventListener('click',()=>{map3D=false;$('#bfw-map-top').classList.add('active');$('#bfw-map-3d').classList.remove('active');renderMap();});
  $('#bfw-map-3d').addEventListener('click',()=>{map3D=true;$('#bfw-map-3d').classList.add('active');$('#bfw-map-top').classList.remove('active');renderMap();});
  $('#bfw-map-delete').addEventListener('click',()=>{if(mapSelected<0)return;mapItems().splice(mapSelected,1);mapSelected=-1;save();renderMapProps();renderMapControls();renderMap();});
  $('#bfw-map-clear').addEventListener('click',()=>{data.maps[currentMapKey()]=[];mapSelected=-1;save();renderMapProps();renderMapControls();renderMap();});
  mapSelect.addEventListener('change',()=>{buildMapPreview();});
  bindZoom('#bfw-map-zoom','#bfw-map-zoom-out',v=>{mapDistance=v;renderMap();});

  // ───────────────────────────── Shared UI / export ──────────────────────────
  function refreshWeapon(){createWeaponScene();rebuildAnimationPreview();}
  weaponSelect.addEventListener('change',refreshWeapon);
  const showTab=name=>{
    root.querySelectorAll('.bfw-tab').forEach(button=>button.classList.toggle('active',button.dataset.tab===name));
    root.querySelectorAll('.bfw-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));
    if(name==='maps'){mapViewport.resize();if(!mapPreviewReady)buildMapPreview();else renderMap();}else if(name==='animation'){animViewport.resize();rebuildAnimationPreview();}else if(name==='weapons'){weaponViewport.resize();renderWeapon();}
  };
  root.querySelectorAll('.bfw-tab').forEach(btn=>btn.addEventListener('click',()=>showTab(btn.dataset.tab)));
  const refreshExport=()=>{$('#bfw-code').value=exportWorkshopModule(data);showTab('export');};
  $('#bfw-export-head').addEventListener('click',refreshExport);$('#bfw-export-map').addEventListener('click',refreshExport);$('#bfw-export-back').addEventListener('click',()=>showTab('weapons'));
  $('#bfw-download').addEventListener('click',()=>{const blob=new Blob([$('#bfw-code').value],{type:'text/javascript;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='blockfire-workshop-export.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  $('#bfw-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#bfw-code').value);status('Code copied.');}catch(error){$('#bfw-code').select();status('Select the code and press Ctrl+C.');}});
  $('#bfw-close').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';onClose();});
  refreshWeapon();
  return {
    show(){root.style.display='flex';refreshWeapon();showTab('weapons');},
    hide(){animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';},
    destroy(){animPlay=false;cancelAnimationFrame(animFrame);clearPreviewGroup();if(animModel)disposePreviewModel(animModel);weaponViewport.observer.disconnect();animViewport.observer.disconnect();mapViewport.observer.disconnect();weaponViewport.renderer.dispose();animViewport.renderer.dispose();mapViewport.renderer.dispose();root.remove();}
  };
}
