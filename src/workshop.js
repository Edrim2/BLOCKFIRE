import { createWeaponPreviewModel, createWeaponAnimationPreviewModel } from './weapons.js';
import { readWorkshopData, writeWorkshopData, exportWorkshopModule } from './workshop-data.js';

const WEAPONS = [
  ['PISTOLA', 0], ['RIFLE', 1], ['ESPINGARDA', 2], ['GRANADA HE', 3],
  ['SMG', 4], ['SNIPER', 5], ['MOLOTOV', 6], ['FLASHBANG', 7], ['SMOKE', 8],
  ['RAY GUN', 9], ['DOUBLE BARREL', 10], ['LEFAUCHEUX M1854', 11], ['FN FAL', 12], ['KONGSBERG M59', 13]
];
const MAPS = [
  ['sobrevivencia:cidade', 'Cidade · Sobrevivência'], ['treino:dev', 'Sala de Treinamento'],
  ['squad:squad', 'Floresta · Esquadrão'], ['cs:poeira', 'Poeira · CS'], ['cs:estacao', 'Estação · CS'],
  ['cs:usina', 'Usina · CS'], ['zombies:warehouse', 'Armazém · Zumbis'], ['zombies:barn', 'Celeiro · Zumbis']
];
const ACTIONS = [['reload', 'RECARREGAR'], ['equip', 'EQUIPAR'], ['shoot', 'DISPARAR'], ['special', 'ESPECIAL']];
const CSS = `
.bfw{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;background:#091117;color:#edf3f5;font:13px system-ui,Arial,sans-serif;user-select:none}
.bfw *{box-sizing:border-box}.bfw-head{display:flex;align-items:center;justify-content:space-between;padding:10px 16px;background:#121e26;border-bottom:1px solid #df902c;gap:10px;flex-shrink:0}
.bfw-head strong{font-size:17px;letter-spacing:2px}.bfw-head small{opacity:.62}.bfw button,.bfw select,.bfw input{font:inherit}.bfw button{border:1px solid #ffffff2b;background:#263943;color:#fff;border-radius:5px;padding:7px 10px;cursor:pointer}.bfw button:hover{border-color:#e9a34b}.bfw button.active{border-color:#ffad3a;background:#554021}.bfw select{background:#1b2b34;color:#fff;border:1px solid #ffffff35;border-radius:5px;padding:7px;max-width:100%}
.bfw-main{display:grid;grid-template-columns:205px minmax(0,1fr);gap:10px;padding:10px;min-height:0;flex:1}.bfw-side,.bfw-panel{background:#121e26;border:1px solid #ffffff19;border-radius:7px;min-height:0;overflow:auto}.bfw-side{padding:11px;display:flex;flex-direction:column;gap:8px}.bfw-panel{padding:12px}.bfw-side button{text-align:left}.bfw-field{background:#1a2a33;border-radius:5px;padding:7px;min-width:0}.bfw-field label{display:flex;justify-content:space-between;gap:6px;font-size:10px;opacity:.85;margin-bottom:5px}.bfw-field output{color:#ffc46e;font-variant-numeric:tabular-nums}.bfw-field input{width:100%;margin:0}.bfw-field input[type=number]{background:#0a151b;border:1px solid #ffffff2a;color:#fff;border-radius:4px;padding:5px}.bfw-title{font-weight:900;letter-spacing:1.4px;margin:0 0 4px;font-size:17px}.bfw-hint{opacity:.64;font-size:11px;margin:0 0 10px;line-height:1.4}.bfw-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.bfw-view{display:none}.bfw-view.active{display:block}.bfw-grid2{display:grid;grid-template-columns:minmax(300px,1.25fr) minmax(260px,1fr);gap:10px}.bfw-stage{position:relative;background:radial-gradient(ellipse at 50% 35%,#263c48,#081116 72%);border:1px solid #ffffff25;border-radius:7px;overflow:hidden;min-height:300px;height:min(54vh,540px)}.bfw-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}.bfw-stage canvas:active{cursor:grabbing}.bfw-stage-label{position:absolute;left:10px;top:8px;z-index:2;color:#dce8ed;background:#071015aa;padding:4px 7px;border-radius:4px;font-size:10px;letter-spacing:1px;pointer-events:none}.bfw-inspector{display:flex;flex-direction:column;gap:8px;min-width:0}.bfw-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.bfw-actions{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.bfw-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:7px 0}.bfw-row label{font-size:11px;opacity:.78}.bfw-row select{flex:1;min-width:120px}.bfw-check{display:inline-flex;gap:6px;align-items:center;font-size:11px}.bfw-check input{accent-color:#f5a33a}.bfw-zoom{display:flex;align-items:center;gap:8px;margin-top:8px}.bfw-zoom input{flex:1;min-width:100px}.bfw-partlist{max-height:165px;overflow:auto;background:#0b151b;border:1px solid #ffffff1b;border-radius:5px;padding:6px;font:10px ui-monospace,monospace;white-space:normal}.bfw-timeline{display:grid;grid-template-columns:90px 1fr;gap:9px;align-items:center;margin:8px 0}.bfw-timeline input{width:100%}.bfw-maptools{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}.bfw-maptools button{font-size:11px}.bfw-status{min-height:18px;font-size:10px;color:#a7e8a5;line-height:1.4}.bfw-select-outline{pointer-events:none}.bfw-timeline-row{display:flex;align-items:center;gap:6px;margin:3px 0}.bfw-timeline-row span{width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bfw-key-dot{width:10px;height:10px;padding:0;border-radius:50%;background:#ffb347;border:1px solid #fff8;min-width:10px}.bfw-key-dot.active{background:#fff;border-color:#ffb347;box-shadow:0 0 0 2px #ffb347}.bfw-export{width:100%;min-height:220px;background:#071015;color:#b7d5c6;border:1px solid #ffffff2b;border-radius:6px;padding:10px;font:11px ui-monospace,monospace;white-space:pre;overflow:auto}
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
  if (type === 'cylinder') geometry = new THREE.CylinderGeometry(w / 2, w / 2, h, Math.max(3, Math.min(64, Math.round(Number(item.segments) || 16))));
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


function createSelectionGizmo(THREE, scene) {
  let boxHelper = null; let axes = [];
  const axisDefs=[[new THREE.Vector3(1,0,0),0xff5555],[new THREE.Vector3(0,1,0),0x62e58b],[new THREE.Vector3(0,0,1),0x559dff]];
  const clear = () => {
    if (boxHelper) { scene.remove(boxHelper); boxHelper.geometry?.dispose?.(); boxHelper.material?.dispose?.(); boxHelper = null; }
    for (const axis of axes) { scene.remove(axis); axis.line?.material?.dispose?.(); axis.cone?.material?.dispose?.(); }
    axes=[];
  };
  return { update(objects, showAxes = true) {
    const list=(objects||[]).filter(Boolean);
    if(!list.length){if(boxHelper)boxHelper.visible=false;for(const axis of axes)axis.visible=false;return;}
    const bounds=new THREE.Box3();for(const object of list){object.updateMatrixWorld(true);bounds.union(new THREE.Box3().setFromObject(object));}
    if(bounds.isEmpty()){if(boxHelper)boxHelper.visible=false;for(const axis of axes)axis.visible=false;return;}
    if(!boxHelper){boxHelper=new THREE.Box3Helper(bounds,0xffc34f);boxHelper.renderOrder=20;scene.add(boxHelper);}else boxHelper.box.copy(bounds);
    boxHelper.visible=true;boxHelper.updateMatrixWorld(true);
    const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),length=Math.max(.22,Math.max(size.x,size.y,size.z)*.8);
    if(!axes.length){for(const [dir,color] of axisDefs){const arrow=new THREE.ArrowHelper(dir,center,length,color,length*.18,length*.09);arrow.renderOrder=21;scene.add(arrow);axes.push(arrow);}}
    axes.forEach((arrow,index)=>{const [dir]=axisDefs[index];arrow.position.copy(center);arrow.setDirection(dir);arrow.setLength(length,length*.18,length*.09);arrow.visible=!!showAxes;});
  }, clear };
}
function snapToGrid(value, enabled, size) { const step=Math.max(.0001,Number(size)||.1);return enabled?Math.round(Number(value)/step)*step:Number(value); }

export function createWorkshop({ THREE, onClose = () => {}, getMapPreviewGroup = null }) {
  if (!document.querySelector('#bf-workshop-style')) {
    const style = document.createElement('style'); style.id = 'bf-workshop-style'; style.textContent = CSS; document.head.appendChild(style);
  }
  const root = document.createElement('section'); root.className = 'bfw';
  root.innerHTML = `
    <header class="bfw-head"><div><strong>ESTÚDIO WORKSHOP BLOCKFIRE</strong><br><small>Geometria · animações · edição de mapas</small></div><div><button id="bfw-export-head">EXPORTAR CÓDIGO</button> <button id="bfw-close">FECHAR</button></div></header>
    <div class="bfw-main">
      <aside class="bfw-side">
        <div class="bfw-side-title" style="font-weight:900;letter-spacing:1px">ESTÚDIO</div>
        <button class="bfw-tab active" data-tab="weapons">GEOMETRIA DAS ARMAS</button>
        <button class="bfw-tab" data-tab="animation">ESTÚDIO DE ANIMAÇÃO</button>
        <button class="bfw-tab" data-tab="maps">EDITOR DE MAPAS</button>
        <div style="height:1px;background:#ffffff22;margin:4px 0"></div>
        <label style="font-size:10px;opacity:.7">ARMA</label><select id="bfw-weapon"></select>
        <label style="font-size:10px;opacity:.7;margin-top:4px">MAPA</label><select id="bfw-map"></select>
        <div class="bfw-status" id="bfw-status">As alterações são salvas automaticamente neste navegador.</div>
      </aside>
      <main class="bfw-panel">
        <section class="bfw-view active" data-view="weapons">
          <h2 class="bfw-title">EDITOR DE GEOMETRIA DAS ARMAS</h2><p class="bfw-hint">A visualização usa o modelo real do jogo. Ctrl + clique seleciona várias peças; os grupos permitem editar conjuntos. Use copiar/colar, nomes, grade e lados do cilindro. Arraste para girar a câmera e use a roda para aproximar.</p>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-weapon-stage"><div class="bfw-stage-label">MODELO REAL DO JOGO · VISUALIZAÇÃO SÓLIDA</div></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-model-hands" checked> MOSTRAR MÃOS DO JOGADOR</label></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-weapon-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-weapon-zoom-out">1.00×</output></div></div>
          <div class="bfw-inspector"><div class="bfw-row"><label>SELECIONAR PEÇA</label><select id="bfw-part"></select></div><div class="bfw-actions"><button data-add-weapon="cube">+ CUBO</button><button data-add-weapon="cylinder">+ CILINDRO</button><button data-add-weapon="sphere">+ ESFERA</button><button id="bfw-delete-part">EXCLUIR PEÇA</button><button id="bfw-toggle-part-visibility">OCULTAR / EXIBIR</button><button id="bfw-focus-part">FOCAR NA PEÇA</button></div>
            <div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-axis-visible" checked> MOSTRAR EIXOS X/Y/Z</label><label class="bfw-check"><input type="checkbox" id="bfw-grid-snap"> AJUSTAR À GRADE</label><label>PASSO DA GRADE</label><input id="bfw-grid-size" type="number" min="0.001" max="1" step="0.01" value="0.05" style="width:68px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"></div>
            <div class="bfw-row"><button id="bfw-group-parts">AGRUPAR SELEÇÃO</button><button id="bfw-ungroup-parts">DESAGRUPAR</button><button id="bfw-copy-parts">COPIAR</button><button id="bfw-paste-parts">COLAR</button></div>
            <div class="bfw-row"><label>NOME DA PEÇA</label><input id="bfw-part-name" type="text" maxlength="48" style="flex:1;min-width:90px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><button id="bfw-rename-part">RENOMEAR</button></div>
            <div class="bfw-row"><label>LADOS DO CILINDRO</label><input id="bfw-cylinder-segments" type="number" min="3" max="64" value="12" step="1" style="width:65px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><small>3–64 · 6 = hexágono</small></div><div class="bfw-fields" id="bfw-model-controls"></div><div class="bfw-actions"><button id="bfw-reset-model">RESTAURAR EDIÇÕES DA ARMA</button></div><div class="bfw-partlist" id="bfw-partlist"></div></div></div>
        </section>
        <section class="bfw-view" data-view="animation">
          <h2 class="bfw-title">ESTÚDIO COMPLETO DE ANIMAÇÃO</h2><p class="bfw-hint">Edite as animações reais usadas pelo jogo, por peça e por quadro-chave. Os ajustes são aplicados sobre a pose original. Você pode ocultar as mãos na prévia.</p>
          <div class="bfw-row"><label>AÇÃO</label><select id="bfw-action">${ACTIONS.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select><label>DURAÇÃO</label><input id="bfw-action-duration" type="number" min="0.1" max="5" step="0.05" value="1" style="width:64px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><label>PEÇA</label><select id="bfw-anim-part"></select><label class="bfw-check"><input type="checkbox" id="bfw-hands" checked> MOSTRAR MÃOS</label></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-animation-stage"><div class="bfw-stage-label">PRÉVIA DA ANIMAÇÃO · ARRASTE PARA GIRAR</div></div><div class="bfw-actions"><button id="bfw-play-animation">▶ REPRODUZIR AÇÃO</button><button id="bfw-stop-animation">PARAR</button><button id="bfw-add-key">ADICIONAR QUADRO</button><button id="bfw-delete-key">EXCLUIR QUADRO</button></div><div class="bfw-timeline"><label>TEMPO / POSIÇÃO</label><input type="range" id="bfw-time" min="0" max="1" step="0.01" value="0"></div><div id="bfw-timeline-dots" class="bfw-partlist" style="min-height:48px"></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-anim-axis-visible" checked> MOSTRAR EIXOS X/Y/Z</label></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-anim-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-anim-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-animation-controls"></div><div class="bfw-partlist" id="bfw-key-list">Nenhum quadro-chave. Adicione um no tempo atual.</div><div class="bfw-hint">A prévia usa os movimentos reais de recarga, troca, disparo, ferrolho, bomba ou granada. Quadros personalizados são aplicados por cima da animação do jogo.</div></div></div>
        </section>
        <section class="bfw-view" data-view="maps">
          <h2 class="bfw-title">EDITOR DE MAPAS</h2><p class="bfw-hint">Edite a geometria existente do mapa e adicione objetos. Alterne entre a vista superior e a perspectiva 3D. Selecione uma peça para mover, girar, copiar ou redimensionar.</p>
          <div class="bfw-maptools"><button data-map-tool="select" class="active">SELECIONAR / MOVER</button><button data-map-tool="cube">+ CUBO</button><button data-map-tool="cylinder">+ CILINDRO</button><button data-map-tool="sphere">+ ESFERA</button><button data-map-tool="crate">+ CAIXOTE</button><button data-map-tool="wall">+ PAREDE</button><button data-map-tool="cover">+ COBERTURA</button><button data-map-tool="platform">+ PLATAFORMA</button><button data-map-tool="player-spawn">INÍCIO DO JOGADOR</button><button data-map-tool="npc-spawn">APARECIMENTO DE NPC</button><button data-map-tool="zombie-spawn">APARECIMENTO DE ZUMBI</button><button data-map-tool="weapon-wall">ARMA NA PAREDE</button><button data-map-tool="window">JANELA</button><button data-map-tool="mystery-box">CAIXA MISTERIOSA</button><button data-map-tool="pack-a-punch">MÁQUINA DE MELHORIA</button><button id="bfw-map-delete">OCULTAR / EXCLUIR</button><button id="bfw-map-restore">RESTAURAR GEOMETRIA</button><button id="bfw-map-copy">COPIAR</button><button id="bfw-map-paste">COLAR</button><button id="bfw-map-clear">LIMPAR EDIÇÕES</button></div>
          <div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-map-axis-visible" checked> MOSTRAR EIXOS</label><label class="bfw-check"><input type="checkbox" id="bfw-map-grid-snap"> AJUSTAR À GRADE</label><label>PASSO DA GRADE</label><input id="bfw-map-grid-size" type="number" min="0.1" max="20" step="0.1" value="1" style="width:65px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><button id="bfw-map-top" class="active">VISTA SUPERIOR</button><button id="bfw-map-3d">VISTA 3D</button><span class="bfw-hint">Roda = zoom · botão direito = orbitar/pan · botão do meio = pan</span></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-map-stage"><div class="bfw-stage-label">GEOMETRIA DO MAPA + OBJETOS DO WORKSHOP</div></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-map-zoom" type="range" min="0.005" max="100" step="0.05" value="1"><output id="bfw-map-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-map-controls"></div><div class="bfw-actions"><button id="bfw-export-map">EXPORTAR CÓDIGO DO MAPA</button></div><div class="bfw-partlist" id="bfw-map-info">Escolha uma primitiva e clique no mapa para posicioná-la.</div></div></div>
        </section>
        <section class="bfw-view" data-view="export"><h2 class="bfw-title">EXPORTAR CÓDIGO DO WORKSHOP</h2><p class="bfw-hint">Exporta alterações das armas, geometria adicionada, quadros de animação e objetos do mapa como módulo JavaScript.</p><textarea class="bfw-export" id="bfw-code" spellcheck="false"></textarea><div class="bfw-actions"><button id="bfw-download">BAIXAR .JS</button><button id="bfw-copy">COPIAR CÓDIGO</button><button id="bfw-export-back">VOLTAR AO ESTÚDIO</button></div></section>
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
    entry.model.parts ||= {}; entry.model.added ||= []; entry.model.partNames ||= {}; entry.model.groupSets ||= [];
    entry.animation.tracks ||= {};
    for (const [action] of ACTIONS) entry.animation.tracks[action] ||= {};
    return entry;
  };
  const currentIndex = () => Number(weaponSelect.value || 0);
  const weaponSnap = value => snapToGrid(value, $('#bfw-grid-snap')?.checked, $('#bfw-grid-size')?.value);
  const currentMapKey = () => mapSelect.value;
  const mapRecord = () => { let record=data.maps[currentMapKey()]; if(Array.isArray(record)) record={props:record,baseEdits:{}}; if(!record||typeof record!=='object') record={props:[],baseEdits:{}}; record.props ||= []; record.baseEdits ||= {}; record.logic ||= []; record.hiddenBase ||= []; data.maps[currentMapKey()]=record; return record; };
  const mapItems = () => mapRecord().props;
  const status = message => { $('#bfw-status').textContent = message; };
  const save = () => { const ok = writeWorkshopData(data); status(ok ? `Salvo localmente · ${new Date().toLocaleTimeString()}` : 'Não foi possível salvar: armazenamento do navegador cheio. Exporte o código.'); };

  // ───────────────────────────── Weapon viewport ─────────────────────────────
  const weaponViewport = makeViewport(THREE, $('#bfw-weapon-stage'));
  let weaponGrid=null;
  function updateWeaponGrid(){if(weaponGrid){weaponViewport.scene.remove(weaponGrid);weaponGrid.geometry?.dispose?.();const mats=Array.isArray(weaponGrid.material)?weaponGrid.material:[weaponGrid.material];mats.forEach(m=>m?.dispose?.());weaponGrid=null;}if(!$('#bfw-grid-snap').checked)return;const step=Math.max(.001,Number($('#bfw-grid-size').value)||.05),divisions=Math.max(2,Math.min(500,Math.round(1/step)));weaponGrid=new THREE.GridHelper(1,divisions,0x59788a,0x2c4654);weaponGrid.position.y=-.36;weaponViewport.scene.add(weaponGrid);}
  let weaponModel = null, selectedPart = 'weapon', weaponDistance = 1, weaponYaw = -0.58, weaponPitch = 0.22, weaponDrag = null;
  let weaponFitDistance = 2.6, selectedPartObject = null;
  let selectedWeaponParts = new Set(['weapon']), weaponClipboard = [];
  const weaponGizmo = createSelectionGizmo(THREE, weaponViewport.scene);
  const weaponCamState = { target: new THREE.Vector3(0,0,0) };
  const weaponBase = new Map();
  function clearPreviewGroup() {
    if (weaponModel) { weaponViewport.scene.remove(weaponModel); disposePreviewModel(weaponModel); weaponModel = null; }
    weaponBase.clear();
  }
  function refreshWeaponPartList() {
    const select=$('#bfw-part'),list=$('#bfw-partlist'),modelEdit=ensureWeapon(currentIndex()).model,current=selectedPart;
    select.innerHTML='';const found=[];
    if(weaponModel)weaponModel.traverse(object=>{if(!object.name||object===weaponModel||(!object.isMesh&&!object.isGroup))return;if(!found.some(v=>v.name===object.name))found.push(object);});
    for(const group of modelEdit.groupSets||[]){const option=document.createElement('option');option.value=`group:${group.id}`;option.textContent=`▸ ${group.name} (${group.parts.length})`;select.appendChild(option);}
    for(const object of found){const option=document.createElement('option');option.value=object.name;option.textContent=`${selectedWeaponParts.has(object.name)?'● ':'○ '}${modelEdit.partNames?.[object.name]||object.name} · ${object.isMesh?'MALHA':'GRUPO'}`;select.appendChild(option);}
    if(found.some(v=>v.name===current))selectedPart=current;else selectedPart=found[0]?.name||'weapon';
    const validNames=new Set(found.map(object=>object.name));selectedWeaponParts=new Set([...selectedWeaponParts].filter(name=>validNames.has(name)));
    if(!selectedWeaponParts.size)selectedWeaponParts.add(selectedPart);select.value=selectedPart;
    selectedPartObject=weaponModel?.getObjectByName(selectedPart)||weaponModel;
    const partLines=found.map(v=>`${selectedWeaponParts.has(v.name)?'●':'○'} ${modelEdit.partNames?.[v.name]||v.name}${v.isMesh?' [malha]':' [grupo]'}`);
    const groupLines=(modelEdit.groupSets||[]).map(group=>`▸ ${group.name}: ${group.parts.join(', ')}`);
    list.textContent=[...groupLines,...partLines].join('\n');
    $('#bfw-part-name').value=modelEdit.partNames?.[selectedPart]||selectedPart;
    weaponGizmo.update([...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)),$('#bfw-axis-visible').checked);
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
    const box=$('#bfw-model-controls');box.innerHTML='';
    const objects=[...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)).filter(Boolean);
    const obj=selectedPartObject=weaponModel?.getObjectByName(selectedPart)||objects[0]||weaponModel;if(!obj)return;
    const custom=obj.userData?.workshopCustom,edit=weaponObjectEdit(obj);
    const values=custom?{pos:[edit.x,edit.y,edit.z],rot:[edit.rx||0,edit.ry||0,edit.rz||0],scale:[edit.w,edit.h,edit.d]}:
      edit?{pos:edit.pos||[0,0,0],rot:edit.rot||[0,0,0],scale:edit.scale||[1,1,1]}:{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
    const specs=[['DESLOCAMENTO X','pos',0,-2,2,.01],['DESLOCAMENTO Y','pos',1,-2,2,.01],['DESLOCAMENTO Z','pos',2,-2,2,.01],['ROTAÇÃO X','rot',0,-3.14,3.14,.01],['ROTAÇÃO Y','rot',1,-3.14,3.14,.01],['ROTAÇÃO Z','rot',2,-3.14,3.14,.01],[custom?'LARGURA':'ESCALA X','scale',0,.05,custom?2:3,.01],[custom?'ALTURA':'ESCALA Y','scale',1,.05,custom?2:3,.01],[custom?'PROFUNDIDADE':'ESCALA Z','scale',2,.05,custom?2:3,.01]];
    for(const [label,key,index,min,max,step] of specs){
      const field=document.createElement('div');field.className='bfw-field';const head=document.createElement('label');head.textContent=label;const out=document.createElement('output');out.textContent=Number(values[key][index]??0).toFixed(2);head.appendChild(out);
      const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=Number(values[key][index]??0);
      input.addEventListener('input',()=>{
        let val=Number(input.value);if(key==='pos')val=snapToGrid(val,$('#bfw-grid-snap').checked,$('#bfw-grid-size').value);out.textContent=val.toFixed(2);
        for(const target of objects.length?objects:[obj]){
          const targetEdit=weaponObjectEdit(target);if(!targetEdit)continue;
          if(target.userData?.workshopCustom){
            if(key==='pos')targetEdit[['x','y','z'][index]]=val;else if(key==='rot')targetEdit[['rx','ry','rz'][index]]=val;else targetEdit[['w','h','d'][index]]=val;
            if(key==='pos')target.position[['x','y','z'][index]]=val;else if(key==='rot')target.rotation[['x','y','z'][index]]=val;else{const baseSize=target.userData.workshopBaseSize||[.2,.2,.2];target.scale[['x','y','z'][index]]=Math.max(.05,Number(targetEdit[['w','h','d'][index]])||baseSize[index])/Math.max(.025,baseSize[index]);}
          }else{
            const base=target.userData.workshopBase||{pos:target.position.toArray(),rot:[target.rotation.x,target.rotation.y,target.rotation.z],scale:target.scale.toArray()};
            if(key==='pos')targetEdit.pos[index]=val;else if(key==='rot')targetEdit.rot[index]=val;else targetEdit.scale[index]=val;
            target.position.set(base.pos[0]+(targetEdit.pos[0]||0),base.pos[1]+(targetEdit.pos[1]||0),base.pos[2]+(targetEdit.pos[2]||0));
            target.rotation.set(base.rot[0]+(targetEdit.rot[0]||0),base.rot[1]+(targetEdit.rot[1]||0),base.rot[2]+(targetEdit.rot[2]||0));
            target.scale.set(base.scale[0]*(targetEdit.scale[0]||1),base.scale[1]*(targetEdit.scale[1]||1),base.scale[2]*(targetEdit.scale[2]||1));
          }
        }
        save();weaponGizmo.update(objects,$('#bfw-axis-visible').checked);renderWeapon();
      });field.append(head,input);box.appendChild(field);
    }
    if(obj.isMesh){
      const material=Array.isArray(obj.material)?obj.material.find(m=>m?.color):obj.material;
      const colorField=document.createElement('div');colorField.className='bfw-field';const colorHead=document.createElement('label');colorHead.textContent='COR DO MATERIAL';colorField.appendChild(colorHead);
      const colorInput=document.createElement('input');colorInput.type='color';const storedColor=edit?.color;const currentHex=storedColor!=null?Number(storedColor).toString(16).padStart(6,'0').slice(-6):(material?.color?.getHexString?.()||'75828a');colorInput.value=`#${currentHex}`;
      colorInput.addEventListener('input',()=>{const color=parseInt(colorInput.value.slice(1),16);for(const target of objects.length?objects:[obj]){const targetEdit=weaponObjectEdit(target);if(targetEdit)targetEdit.color=color;const mats=Array.isArray(target.material)?target.material:[target.material];for(const mat of mats)mat?.color?.setHex?.(color);}save();renderWeapon();});colorField.appendChild(colorInput);box.appendChild(colorField);
    }
  }
  $('#bfw-part').addEventListener('change',()=>{const value=$('#bfw-part').value;if(value.startsWith('group:')){const group=ensureWeapon(currentIndex()).model.groupSets.find(item=>`group:${item.id}`===value);selectedWeaponParts=new Set(group?.parts||[]);selectedPart=[...selectedWeaponParts][0]||'weapon';}else{selectedPart=value;selectedWeaponParts=new Set([selectedPart]);}refreshWeaponPartList();renderWeaponControls();});
  $('#bfw-grid-snap').addEventListener('change',()=>{updateWeaponGrid();renderWeapon();});
  $('#bfw-grid-size').addEventListener('change',()=>{updateWeaponGrid();renderWeapon();});
  $('#bfw-axis-visible').addEventListener('change',()=>weaponGizmo.update([...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)),$('#bfw-axis-visible').checked));
  $('#bfw-cylinder-segments').addEventListener('change',()=>{const segments=Math.max(3,Math.min(64,Math.round(Number($('#bfw-cylinder-segments').value)||12)));$('#bfw-cylinder-segments').value=segments;const model=ensureWeapon(currentIndex()).model;for(const name of selectedWeaponParts){const item=model.added.find(value=>value.id===name),obj=weaponModel?.getObjectByName(name);if(!item||item.type!=='cylinder'||!obj)continue;item.segments=segments;obj.geometry.dispose?.();obj.geometry=new THREE.CylinderGeometry(Math.max(.025,Number(item.w)||.22)/2,Math.max(.025,Number(item.w)||.22)/2,Math.max(.025,Number(item.h)||.18),segments);}save();renderWeapon();});
  $('#bfw-model-hands').addEventListener('change',()=>{weaponModel?.traverse(object=>{if(object.name==='leftHand'||object.name==='rightHand')object.visible=$('#bfw-model-hands').checked;});renderWeapon();});
  root.querySelectorAll('[data-add-weapon]').forEach(btn=>btn.addEventListener('click',()=>{
    const model=ensureWeapon(currentIndex()).model; const type=btn.dataset.addWeapon;
    const id=`custom_${Date.now().toString(36)}_${Math.floor(Math.random()*9999)}`;
    model.added.push({id,type,x:snapToGrid(0.12,$('#bfw-grid-snap').checked,$('#bfw-grid-size').value),y:snapToGrid(0.14,$('#bfw-grid-snap').checked,$('#bfw-grid-size').value),z:snapToGrid(-0.42,$('#bfw-grid-snap').checked,$('#bfw-grid-size').value),w:0.22,h:0.18,d:0.22,segments:Math.max(3,Math.min(64,Number($('#bfw-cylinder-segments').value)||12)),color:0x59656d}); save();
    selectedPart=id;selectedWeaponParts=new Set([id]);createWeaponScene();refreshWeaponPartList();$('#bfw-part').value=id;renderWeaponControls();
  }));
  $('#bfw-toggle-part-visibility').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model;model.hiddenParts||=[];const objects=[...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)).filter(Boolean);const hide=objects.some(obj=>obj.visible);for(const obj of objects){if(hide){if(!model.hiddenParts.includes(obj.name))model.hiddenParts.push(obj.name);obj.visible=false;}else{model.hiddenParts=model.hiddenParts.filter(name=>name!==obj.name);obj.visible=true;}}save();renderWeapon();});
  $('#bfw-focus-part').addEventListener('click',()=>{const objects=[...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)).filter(Boolean);if(!objects.length)return;const bounds=new THREE.Box3();for(const obj of objects)bounds.union(new THREE.Box3().setFromObject(obj));const size=bounds.getSize(new THREE.Vector3());weaponCamState.target.copy(bounds.getCenter(new THREE.Vector3()));weaponFitDistance=Math.max(size.x,size.y,size.z,.08)*2.4;weaponDistance=1;$('#bfw-weapon-zoom').value=1;$('#bfw-weapon-zoom-out').textContent='1.00×';renderWeapon();});
  $('#bfw-delete-part').addEventListener('click',()=>{
    const model=ensureWeapon(currentIndex()).model;
    const obj=weaponModel?.getObjectByName(selectedPart);
    if (obj?.userData?.workshopCustom) { model.added=model.added.filter(item=>!selectedWeaponParts.has(item.id)); save();selectedWeaponParts=new Set(['weapon']);selectedPart='weapon';createWeaponScene(); }
    else if (obj?.isMesh && obj.name) { model.hiddenParts ||= []; for(const name of selectedWeaponParts)if(!model.hiddenParts.includes(name))model.hiddenParts.push(name); save();selectedWeaponParts=new Set(['weapon']);selectedPart='weapon';createWeaponScene(); }
    else status('Selecione uma malha ou primitiva personalizada para excluir/ocultar.');
  });
  $('#bfw-rename-part').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model,label=$('#bfw-part-name').value.trim();if(!label||!selectedPart)return;model.partNames||={};model.partNames[selectedPart]=label;save();refreshWeaponPartList();});
  $('#bfw-group-parts').addEventListener('click',()=>{if(selectedWeaponParts.size<2){status('Selecione duas ou mais peças com Ctrl + clique.');return;}const model=ensureWeapon(currentIndex()).model;model.groupSets||=[];model.groupSets.push({id:`grupo_${Date.now().toString(36)}`,name:`Grupo ${model.groupSets.length+1}`,parts:[...selectedWeaponParts]});save();status('Grupo lógico criado.');});
  $('#bfw-ungroup-parts').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model;model.groupSets=(model.groupSets||[]).filter(group=>!group.parts.some(name=>selectedWeaponParts.has(name)));save();status('Peças desagrupadas.');});
  $('#bfw-copy-parts').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model;weaponClipboard=[...selectedWeaponParts].map(name=>{const object=weaponModel?.getObjectByName(name),custom=model.added.find(item=>item.id===name);if(custom)return{name,custom:JSON.parse(JSON.stringify(custom))};if(object?.isMesh){const material=Array.isArray(object.material)?object.material.find(m=>m?.color):object.material;return{name,mesh:{source:name,parent:object.parent?.name||'weapon',x:object.position.x,y:object.position.y,z:object.position.z,rx:object.rotation.x,ry:object.rotation.y,rz:object.rotation.z,w:object.scale.x,h:object.scale.y,d:object.scale.z,color:material?.color?.getHex?.()}};}return{name,edit:JSON.parse(JSON.stringify(model.parts[name]||model.groups?.[name]||null))};});status(`${weaponClipboard.length} peça(s) copiada(s).`);});
  $('#bfw-paste-parts').addEventListener('click',()=>{if(!weaponClipboard.length){status('Nada para colar.');return;}const model=ensureWeapon(currentIndex()).model,pasted=[];for(const clip of weaponClipboard){if(clip.custom){const copy={...clip.custom,id:`${clip.custom.id}_copia_${Date.now().toString(36)}`,x:(Number(clip.custom.x)||0)+.12};model.added.push(copy);pasted.push(copy.id);}else if(clip.mesh){const copy={...clip.mesh,id:`${clip.name}_copia_${Date.now().toString(36)}`,type:'meshClone',x:(Number(clip.mesh.x)||0)+.12};model.added.push(copy);pasted.push(copy.id);}else if(clip.edit){for(const targetName of selectedWeaponParts)model.parts[targetName]=JSON.parse(JSON.stringify(clip.edit));}}save();createWeaponScene();if(pasted.length){selectedWeaponParts=new Set(pasted);selectedPart=pasted[0];}refreshWeaponPartList();renderWeaponControls();status('Colagem concluída.');});
  $('#bfw-reset-model').addEventListener('click',()=>{data.weapons[String(currentIndex())].model={parts:{},added:[],partNames:{},groupSets:[]};save();createWeaponScene();});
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
    if(hit){selectedPart=hit.object.name;if(event.ctrlKey||event.metaKey){if(selectedWeaponParts.has(selectedPart))selectedWeaponParts.delete(selectedPart);else selectedWeaponParts.add(selectedPart);}else selectedWeaponParts=new Set([selectedPart]);refreshWeaponPartList();renderWeaponControls();}
  });

  // ───────────────────────────── Animation Studio ────────────────────────────
  const animViewport=makeViewport(THREE,$('#bfw-animation-stage'));
  let animModel=null, animController=null, animYaw=-0.58,animPitch=.22,animDistance=1,animFitDistance=.9,animPlay=false,animStart=0,animFrame=0,animPosition=0;
  const animRigCamera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
  const animGizmo=createSelectionGizmo(THREE,animViewport.scene);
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
    if(animController){animViewport.scene.remove(animModel);animController.dispose();animController=null;animModel=null;}
    animController=createWeaponAnimationPreviewModel(THREE,currentIndex(),animRigCamera);
    animModel=animController.model;
    animViewport.scene.add(animModel);
    setAnimationHands();
    animModel.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(animModel),size=bounds.getSize(new THREE.Vector3());
    animFitDistance=Math.max(size.x,size.y,size.z,.22)*1.65;
    buildAnimationPartSelect();renderAnimationAt(animPosition);updateAnimCamera();renderAnim();
  }
  function setAnimationHands(){const show=$('#bfw-hands').checked;animModel?.traverse(obj=>{if(obj.name==='leftHand'||obj.name==='rightHand')obj.visible=show;});}
  function buildAnimationPartSelect(){
    const select=$('#bfw-anim-part');if(!select||!animModel)return;const current=select.value;select.innerHTML='';
    const seen=new Set(),model=ensureWeapon(currentIndex()).model,names=model.partNames||{},all=[];
    animModel.traverse(obj=>{if(!obj.name||obj===animModel||seen.has(obj.name))return;if(obj.isMesh||['weapon','leftHand','rightHand','magazine','bolt','pump'].includes(obj.name)){seen.add(obj.name);all.push(obj);}});
    for(const group of model.groupSets||[]){const members=all.filter(obj=>group.parts.includes(obj.name));if(!members.length)continue;const optgroup=document.createElement('optgroup');optgroup.label=group.name;for(const obj of members){const option=document.createElement('option');option.value=obj.name;option.textContent=names[obj.name]||obj.name;optgroup.appendChild(option);}select.appendChild(optgroup);}
    const grouped=new Set((model.groupSets||[]).flatMap(group=>group.parts));const other=document.createElement('optgroup');other.label='OUTRAS PEÇAS';for(const obj of all){if(grouped.has(obj.name))continue;const option=document.createElement('option');option.value=obj.name;option.textContent=names[obj.name]||obj.name;other.appendChild(option);}if(other.children.length)select.appendChild(other);
    if(seen.has(current))select.value=current;else select.value='weapon';renderAnimationControls();
  }
  function trackKeys(){const action=animationName();return actionEdit().tracks[action] ||= {};}
  function partTrack(){const part=animPart();return trackKeys()[part] ||= {keys:[]};}
  function renderTimelineDots(){
    const host=$('#bfw-timeline-dots');if(!host)return;host.innerHTML='';
    const tracks=trackKeys();let total=0;
    for(const [part,track] of Object.entries(tracks)){
      if(!Array.isArray(track?.keys)||!track.keys.length)continue;
      total+=track.keys.length;
      const row=document.createElement('div');row.className='bfw-timeline-row';
      const label=document.createElement('span');label.textContent=ensureWeapon(currentIndex()).model.partNames?.[part]||part;row.appendChild(label);
      for(const key of track.keys){const dot=document.createElement('button');dot.className='bfw-key-dot'+(part===animPart()&&Math.abs(key.t-animPosition)<.02?' active':'');dot.title=`${part} · ${key.t.toFixed(2)}s`;dot.dataset.part=part;dot.dataset.time=String(key.t);dot.addEventListener('click',()=>{if($('#bfw-anim-part').value!==part){$('#bfw-anim-part').value=part;renderAnimationControls();}animPosition=key.t;$('#bfw-time').value=key.t;renderAnimationAt(key.t);renderAnimationControls();});row.appendChild(dot);}
      host.appendChild(row);
    }
    if(!total)host.textContent='Sem quadros-chave. Adicione um quadro para a peça selecionada.';
  }
  function renderAnimationAt(time){
    if(!animModel||!animController)return;
    animPosition=Math.max(0,Math.min(1,time));
    animController.setAction(animationName(),animPosition,currentActionDuration());
    const tracks=trackKeys();
    for(const [part,track] of Object.entries(tracks)){
      const obj=animModel.getObjectByName(part);if(!obj)continue;
      const value=interpolatedKey(track.keys,animPosition);if(!value)continue;
      obj.position.add(new THREE.Vector3(...value.pos));
      obj.rotation.x+=value.rot[0];obj.rotation.y+=value.rot[1];obj.rotation.z+=value.rot[2];
      obj.scale.multiply(new THREE.Vector3(...value.scale));
    }
    if(!animPlay){const keys=tracks[animPart()]?.keys||[];$('#bfw-key-list').textContent=keys.length?keys.map(k=>`${k.t.toFixed(2)}s · posição ${k.pos.map(v=>v.toFixed(2)).join(', ')} · rotação ${k.rot.map(v=>v.toFixed(2)).join(', ')}`).join('\n'):'Sem quadros-chave para esta peça/ação.';}
    $('#bfw-timeline-dots').querySelectorAll('.bfw-key-dot').forEach(dot=>dot.classList.toggle('active',dot.dataset.part===animPart()&&Math.abs(Number(dot.dataset.time)-animPosition)<.02));
    const selectedAnimObject=animModel.getObjectByName(animPart());animGizmo.update([selectedAnimObject],$('#bfw-anim-axis-visible').checked);
    renderAnim();
  }
  const animTarget=new THREE.Vector3(.28,-.27,.35);
  function updateAnimCamera(){const dist=animFitDistance/animDistance,cp=Math.cos(animPitch);animViewport.camera.position.set(animTarget.x+Math.sin(animYaw)*cp*dist,animTarget.y+Math.sin(animPitch)*dist,animTarget.z+Math.cos(animYaw)*cp*dist);animViewport.camera.lookAt(animTarget);}
  function renderAnim(){if(animModel){updateAnimCamera();animViewport.renderer.render(animViewport.scene,animViewport.camera);}}
  function renderAnimationControls(){
    const box=$('#bfw-animation-controls');if(!box)return;box.innerHTML='';const keys=partTrack().keys;let key=keys.find(k=>Math.abs(k.t-animPosition)<.015);const value=key||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
    const specs=[['POSIÇÃO X','pos',0,-1.5,1.5],['POSIÇÃO Y','pos',1,-1.5,1.5],['POSIÇÃO Z','pos',2,-1.5,1.5],['ROTAÇÃO X','rot',0,-3.14,3.14],['ROTAÇÃO Y','rot',1,-3.14,3.14],['ROTAÇÃO Z','rot',2,-3.14,3.14],['ESCALA X','scale',0,.2,2.5],['ESCALA Y','scale',1,.2,2.5],['ESCALA Z','scale',2,.2,2.5]];
    for(const [label,kind,index,min,max] of specs){const field=document.createElement('div');field.className='bfw-field';const head=document.createElement('label');head.textContent=label;const out=document.createElement('output');out.textContent=Number(value[kind][index]).toFixed(2);head.appendChild(out);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=.01;input.value=value[kind][index];input.addEventListener('input',()=>{out.textContent=Number(input.value).toFixed(2);if(!key){key={t:animPosition,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};keys.push(key);}key[kind][index]=Number(input.value);keys.sort((a,b)=>a.t-b.t);save();renderAnimationAt(animPosition);});field.append(head,input);box.appendChild(field);}
    renderTimelineDots();
  }
  function previewAnimation(){animPlay=true;const duration=currentActionDuration();animStart=performance.now()-animPosition*duration*1000;cancelAnimationFrame(animFrame);const tick=now=>{if(!animPlay)return;const t=Math.min(1,(now-animStart)/(duration*1000));$('#bfw-time').value=t;animPosition=t;renderAnimationAt(t);if(t>=1){animPlay=false;return;}animFrame=requestAnimationFrame(tick);};animFrame=requestAnimationFrame(tick);}
  $('#bfw-hands').addEventListener('change',()=>{setAnimationHands();renderAnim();});
  $('#bfw-anim-axis-visible').addEventListener('change',()=>{animGizmo.update([animModel?.getObjectByName(animPart())],$('#bfw-anim-axis-visible').checked);renderAnim();});
  $('#bfw-action').addEventListener('change',()=>{animPosition=0;$('#bfw-time').value=0;$('#bfw-action-duration').value=currentActionDuration();renderAnimationControls();renderAnimationAt(0);});
  $('#bfw-action-duration').addEventListener('change',()=>{const value=Math.max(.1,Math.min(5,Number($('#bfw-action-duration').value)||1));actionEdit().durations ||= {};actionEdit().durations[animationName()]=value;$('#bfw-action-duration').value=value;save();});
  $('#bfw-anim-part').addEventListener('change',()=>{renderAnimationControls();renderAnimationAt(animPosition);});
  const animPicker=new THREE.Raycaster(),animPointer=new THREE.Vector2();
  $('#bfw-animation-stage').addEventListener('click',event=>{if(!animModel)return;const rect=animViewport.renderer.domElement.getBoundingClientRect();animPointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);animPicker.setFromCamera(animPointer,animViewport.camera);const hit=animPicker.intersectObject(animModel,true).find(item=>item.object.name&&item.object.isMesh);if(hit){$('#bfw-anim-part').value=hit.object.name;renderAnimationControls();renderAnimationAt(animPosition);}});
  $('#bfw-time').addEventListener('input',()=>{animPlay=false;cancelAnimationFrame(animFrame);animPosition=Number($('#bfw-time').value);renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-play-animation').addEventListener('click',previewAnimation);
  $('#bfw-stop-animation').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);renderAnimationAt(animPosition);});
  $('#bfw-add-key').addEventListener('click',()=>{const keys=partTrack().keys;const existing=keys.find(k=>Math.abs(k.t-animPosition)<.02);if(!existing)keys.push({t:animPosition,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]});keys.sort((a,b)=>a.t-b.t);save();renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-delete-key').addEventListener('click',()=>{const track=partTrack();track.keys=track.keys.filter(k=>Math.abs(k.t-animPosition)>.025);save();renderAnimationControls();renderAnimationAt(animPosition);});
  bindZoom('#bfw-anim-zoom','#bfw-anim-zoom-out',v=>{animDistance=v;renderAnim();});
  attachOrbit($('#bfw-animation-stage'),(dx,dy)=>{animYaw+=dx*.008;animPitch=Math.max(-1.1,Math.min(1.1,animPitch+dy*.006));renderAnim();},factor=>{animDistance=Math.max(.35,Math.min(4,animDistance*factor));$('#bfw-anim-zoom').value=animDistance;$('#bfw-anim-zoom-out').textContent=animDistance.toFixed(2)+'×';renderAnim();});

  // ───────────────────────────── Map Studio ──────────────────────────────────
  const mapViewport=makeViewport(THREE,$('#bfw-map-stage'),{perspective:false,map:true});
  const mapPerspectiveCamera=new THREE.PerspectiveCamera(48,1,.1,100000);
  const mapOrthographicCamera=new THREE.OrthographicCamera(-220,220,220,-220,.1,100000);
  let mapBase=null,mapProps=new THREE.Group(),mapBaseCache=new Map(),mapTool='select',mapSelected=-1,mapBaseSelected=null,map3D=false,mapYaw=.78,mapPitch=.55,mapDistance=1,mapDrag=null;
  const mapGizmo=createSelectionGizmo(THREE,mapViewport.scene);
  let mapClipboard=null;
  let mapFitHalf=220, mapEditRange=330, mapPreviewReady=false, mapGridHelper=null;
  function updateMapGrid(){if(mapGridHelper){mapViewport.scene.remove(mapGridHelper);mapGridHelper.geometry?.dispose?.();const mats=Array.isArray(mapGridHelper.material)?mapGridHelper.material:[mapGridHelper.material];mats.forEach(m=>m?.dispose?.());mapGridHelper=null;}if(!$('#bfw-map-grid-snap').checked)return;const size=Math.max(20,mapFitHalf*2),step=Math.max(.1,Number($('#bfw-map-grid-size').value)||1),divisions=Math.max(10,Math.min(1000,Math.round(size/step)));mapGridHelper=new THREE.GridHelper(size,divisions,0x59788a,0x304653);mapGridHelper.position.y=.012;mapGridHelper.material.transparent=true;mapGridHelper.material.opacity=.38;mapViewport.scene.add(mapGridHelper);}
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
    let baseIndex=0;
    mapBase.traverse(object=>{if(object.isMesh){object.castShadow=false;object.receiveShadow=false;const id=`base_${baseIndex++}`;object.userData.workshopMapId=id;if(!object.userData.workshopBaseTransform)object.userData.workshopBaseTransform={pos:object.position.clone(),rot:object.rotation.clone(),scale:object.scale.clone()};if(mapRecord().hiddenBase.includes(id))object.visible=false;const edit=mapRecord().baseEdits[id];if(edit){const base=object.userData.workshopBaseTransform,pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1];object.position.set(base.pos.x+(pos[0]||0),base.pos.y+(pos[1]||0),base.pos.z+(pos[2]||0));object.rotation.set(base.rot.x+(rot[0]||0),base.rot.y+(rot[1]||0),base.rot.z+(rot[2]||0));object.scale.set(base.scale.x*(scale[0]||1),base.scale.y*(scale[1]||1),base.scale.z*(scale[2]||1));}}});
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
    updateMapGrid();
    mapSelected=-1;mapBaseSelected=null;mapGizmo.clear();renderMapProps();renderMapControls();updateMapCamera();renderMap();
  }
  function makeMapProp(item,index){
    const type=item.type||'cube';let geometry;const w=Math.max(.2,Number(item.w)||2),h=Math.max(.2,Number(item.h)||2),d=Math.max(.2,Number(item.d)||2);
    const logic=['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch'].includes(type);
    if(type==='cylinder')geometry=new THREE.CylinderGeometry(w/2,w/2,h,Math.max(3,Math.min(64,Number(item.segments)||16)));
    else if(type==='sphere'||logic)geometry=new THREE.SphereGeometry(logic ? 0.48 : Math.max(w,h,d)/2,logic?12:16,logic?8:12);
    else geometry=new THREE.BoxGeometry(w,h,d);
    const palette={crate:0x8a6748,wall:0x78858c,cover:0x466777,platform:0x858b82,cube:0x8b9499,cylinder:0x8b9499,sphere:0x8b9499,'player-spawn':0x48c7ff,'npc-spawn':0x64df91,'zombie-spawn':0xd64d4d,'weapon-wall':0xe8b34e,window:0x5cc3c9,'mystery-box':0x9a75db,'pack-a-punch':0xc88bff};
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:mapSelected===index?0xffbd58:(Number(item.color)||palette[type]||0x8b9499),roughness:.78,emissive:logic?(Number(item.color)||palette[type]):0,emissiveIntensity:logic ? 0.18 : 0}));
    mesh.name=item.name||`${type}_${index}`;mesh.position.set(Number(item.x)||0,(Number(item.y)||0)+(logic ? 0.5 : h/2),Number(item.z)||0);mesh.rotation.y=Number(item.rotation)||0;mesh.userData.mapItemIndex=index;mesh.userData.workshopMapProp=true;mesh.castShadow=false;mesh.receiveShadow=false;return mesh;
  }
  function renderMapProps(){for(const child of [...mapProps.children]){mapProps.remove(child);child.geometry?.dispose?.();if(Array.isArray(child.material))child.material.forEach(m=>m.dispose?.());else child.material?.dispose?.();}mapItems().forEach((item,index)=>mapProps.add(makeMapProp(item,index)));}
  function updateMapCamera(){
    const aspect=Math.max(.5,($('#bfw-map-stage').clientWidth||700)/Math.max(1,$('#bfw-map-stage').clientHeight||450));
    if(map3D){
      const dist=Math.max(.5,Math.min(100000,mapFitHalf*2.0/mapDistance)),cp=Math.cos(mapPitch),camera=mapPerspectiveCamera;
      camera.aspect=aspect;camera.position.set(mapTarget.x+Math.sin(mapYaw)*cp*dist,mapTarget.y+Math.sin(mapPitch)*dist,mapTarget.z+Math.cos(mapYaw)*cp*dist);camera.lookAt(mapTarget);mapViewport.camera=camera;
    } else {
      const half=Math.max(.01,mapFitHalf/mapDistance),camera=mapOrthographicCamera;
      camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
      camera.position.set(mapTarget.x,Math.max(600,mapFitHalf*3),mapTarget.z);camera.up.set(0,0,-1);camera.lookAt(mapTarget);mapViewport.camera=camera;
    }
    mapViewport.camera.updateProjectionMatrix();mapViewport.camera.updateMatrixWorld(true);
  }
  function renderMap(){updateMapCamera();mapViewport.renderer.render(mapViewport.scene,mapViewport.camera);}
  function renderMapControls(){
    const box=$('#bfw-map-controls');box.innerHTML='';
    if(mapBaseSelected){
      const obj=mapBaseSelected,id=obj.userData.workshopMapId,record=mapRecord(),edit=record.baseEdits[id]||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};record.baseEdits[id]=edit;
      const base=obj.userData.workshopBaseTransform;const fields=[['POSIÇÃO X','pos',0,-1000,1000,.1],['POSIÇÃO Y','pos',1,-100,500,.1],['POSIÇÃO Z','pos',2,-1000,1000,.1],['ROTAÇÃO X','rot',0,-6.28,6.28,.02],['ROTAÇÃO Y','rot',1,-6.28,6.28,.02],['ROTAÇÃO Z','rot',2,-6.28,6.28,.02],['ESCALA X','scale',0,.05,10,.02],['ESCALA Y','scale',1,.05,10,.02],['ESCALA Z','scale',2,.05,10,.02]];
      for(const [label,key,index,min,max,step] of fields){const c=document.createElement('div');c.className='bfw-field';const h=document.createElement('label');h.textContent=label;const o=document.createElement('output');o.textContent=Number(edit[key][index]??(key==='scale'?1:0)).toFixed(2);h.appendChild(o);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=Number(edit[key][index]??(key==='scale'?1:0));input.addEventListener('input',()=>{let val=Number(input.value);if(key==='pos')val=snapToGrid(val,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);edit[key][index]=val;o.textContent=val.toFixed(2);obj.position.set(base.pos.x+edit.pos[0],base.pos.y+edit.pos[1],base.pos.z+edit.pos[2]);obj.rotation.set(base.rot.x+edit.rot[0],base.rot.y+edit.rot[1],base.rot.z+edit.rot[2]);obj.scale.set(base.scale.x*edit.scale[0],base.scale.y*edit.scale[1],base.scale.z*edit.scale[2]);save();mapGizmo.update([obj],$('#bfw-map-axis-visible').checked);renderMap();});c.append(h,input);box.append(c);}
      $('#bfw-map-info').textContent=`Geometria original: ${obj.name||id}\nID: ${id}\nAs transformações são salvas no projeto do Workshop.`;mapGizmo.update([obj],$('#bfw-map-axis-visible').checked);return;
    }
    const item=mapItems()[mapSelected];if(!item){$('#bfw-map-info').textContent=`${currentMapKey()}\n${mapItems().length} objetos adicionados\nSelecione uma peça da geometria ou escolha uma ferramenta.`;mapGizmo.clear();return;}
    const fields=[['X','x',-mapEditRange,mapEditRange,.5],['Z','z',-mapEditRange,mapEditRange,.5],['LARGURA','w',.2,40,.2],['ALTURA','h',.2,30,.2],['PROFUNDIDADE','d',.2,40,.2],['ELEVAÇÃO','y',0,80,.25],['ROTAÇÃO','rotation',-3.14,3.14,.02]];
    for(const [label,key,min,max,step] of fields){const c=document.createElement('div');c.className='bfw-field';const h=document.createElement('label');h.textContent=label;const o=document.createElement('output');o.textContent=Number(item[key]??0).toFixed(2);h.appendChild(o);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.value=Number(item[key]??0);input.addEventListener('input',()=>{let val=Number(input.value);if(key==='x'||key==='z')val=snapToGrid(val,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);item[key]=val;o.textContent=val.toFixed(2);renderMapProps();mapGizmo.update([mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected)],$('#bfw-map-axis-visible').checked);renderMap();save();});c.append(h,input);box.append(c);}
    $('#bfw-map-info').textContent=`Selecionado: ${item.name||item.type}\nTipo: ${item.type}\nÍndice: ${mapSelected}\n${item.logic?'Entidade lógica do mapa':''}`;mapGizmo.update([mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected)],$('#bfw-map-axis-visible').checked);
  }
  function mapPoint(e){const rect=mapViewport.renderer.domElement.getBoundingClientRect();mapPointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);mapRaycaster.setFromCamera(mapPointer,mapViewport.camera);return mapRaycaster.ray.intersectPlane(mapGround,mapGroundPoint)?.clone()||null;}
  function addMapItem(type,point){const logic=['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch'].includes(type);const item={type,name:`${type}_${Date.now().toString(36)}`,x:snapToGrid(point.x,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value),y:0,z:snapToGrid(point.z,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value),w:type==='wall'?8:type==='platform'?6:3,h:type==='wall'?3.2:(type==='platform' ? 0.8 : 2),d:type==='wall'?0.7:(type==='platform'?6:3),rotation:0,logic};mapItems().push(item);mapSelected=mapItems().length-1;save();renderMapProps();renderMapControls();renderMap();}
  function selectMapProp(point){let best=-1,bestScore=Infinity;for(let i=0;i<mapItems().length;i++){const it=mapItems()[i],score=Math.hypot(it.x-point.x,it.z-point.z);if(score<Math.max(it.w,it.d)*.55+1.5&&score<bestScore){best=i;bestScore=score;}}mapSelected=best;}
  const mapCanvas=mapViewport.renderer.domElement;
  mapCanvas.addEventListener('pointerdown',e=>{
    if(e.button===2){mapDrag=map3D?{orbit:true,id:e.pointerId,x:e.clientX,y:e.clientY}:{pan:true,id:e.pointerId,x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);return;}if(e.button===1){mapDrag={pan:true,id:e.pointerId,x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    const point=mapPoint(e);if(!point)return;
    if(mapTool!=='select'){addMapItem(mapTool,point);mapDrag={move:true,id:e.pointerId,lastX:point.x,lastZ:point.z};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    const propHits=mapRaycaster.intersectObjects(mapProps.children,false),baseHits=mapBase?mapRaycaster.intersectObject(mapBase,true):[];
    if(propHits.length&&(!baseHits.length||propHits[0].distance<baseHits[0].distance)){mapSelected=propHits[0].object.userData.mapItemIndex;mapBaseSelected=null;}
    else if(baseHits.length){mapBaseSelected=baseHits[0].object;mapSelected=-1;}
    else{selectMapProp(point);mapBaseSelected=null;}
    mapDrag=mapSelected>=0?{move:true,id:e.pointerId,lastX:point.x,lastZ:point.z}:null;
    mapCanvas.setPointerCapture?.(e.pointerId);renderMapProps();renderMapControls();renderMap();
  });
  mapCanvas.addEventListener('pointermove',e=>{if(!mapDrag||mapDrag.id!==e.pointerId)return;if(mapDrag.orbit){mapYaw+=(e.clientX-mapDrag.x)*.008;mapPitch=Math.max(.08,Math.min(1.48,mapPitch+(e.clientY-mapDrag.y)*.006));mapDrag.x=e.clientX;mapDrag.y=e.clientY;renderMap();return;}if(mapDrag.pan){const dx=e.clientX-mapDrag.x,dy=e.clientY-mapDrag.y;mapDrag.x=e.clientX;mapDrag.y=e.clientY;if(map3D){const right=new THREE.Vector3().setFromMatrixColumn(mapViewport.camera.matrixWorld,0);const up=new THREE.Vector3().setFromMatrixColumn(mapViewport.camera.matrixWorld,1);const scale=(mapFitHalf*2/mapDistance)/Math.max(200,mapCanvas.clientHeight);mapTarget.addScaledVector(right,-dx*scale);mapTarget.addScaledVector(up,dy*scale);}else{const half=mapFitHalf/mapDistance,aspect=mapCanvas.clientWidth/Math.max(1,mapCanvas.clientHeight);mapTarget.x-=dx*(half*2*aspect/mapCanvas.clientWidth);mapTarget.z+=dy*(half*2/mapCanvas.clientHeight);}renderMap();return;}if(!mapDrag.move||mapSelected<0)return;const point=mapPoint(e);if(!point)return;const item=mapItems()[mapSelected];item.x=snapToGrid(point.x,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);item.z=snapToGrid(point.z,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);renderMapProps();renderMapControls();renderMap();});
  const endMapDrag=()=>{if(mapDrag?.move){save();renderMapControls();}mapDrag=null;};mapCanvas.addEventListener('pointerup',endMapDrag);mapCanvas.addEventListener('pointercancel',endMapDrag);mapCanvas.addEventListener('contextmenu',e=>e.preventDefault());
  mapCanvas.addEventListener('wheel',e=>{e.preventDefault();mapDistance=Math.max(.005,Math.min(100,mapDistance*Math.exp(-e.deltaY*.001)));$('#bfw-map-zoom').value=mapDistance;$('#bfw-map-zoom-out').textContent=mapDistance.toFixed(2)+'×';renderMap();},{passive:false});
  root.querySelectorAll('[data-map-tool]').forEach(btn=>btn.addEventListener('click',()=>{mapTool=btn.dataset.mapTool;root.querySelectorAll('[data-map-tool]').forEach(b=>b.classList.toggle('active',b===btn));}));
  $('#bfw-map-top').addEventListener('click',()=>{map3D=false;$('#bfw-map-top').classList.add('active');$('#bfw-map-3d').classList.remove('active');renderMap();});
  $('#bfw-map-3d').addEventListener('click',()=>{map3D=true;$('#bfw-map-3d').classList.add('active');$('#bfw-map-top').classList.remove('active');renderMap();});
  $('#bfw-map-delete').addEventListener('click',()=>{if(mapBaseSelected){const id=mapBaseSelected.userData.workshopMapId;mapRecord().hiddenBase||=[];if(!mapRecord().hiddenBase.includes(id))mapRecord().hiddenBase.push(id);mapBaseSelected.visible=false;mapBaseSelected=null;mapGizmo.clear();save();renderMapControls();renderMap();return;}if(mapSelected<0)return;mapItems().splice(mapSelected,1);mapSelected=-1;save();renderMapProps();renderMapControls();renderMap();});
  $('#bfw-map-restore').addEventListener('click',()=>{mapRecord().hiddenBase=[];mapBase?.traverse(object=>{if(object.isMesh)object.visible=true;});save();renderMapControls();renderMap();status('Geometria original restaurada.');});
  $('#bfw-map-clear').addEventListener('click',()=>{data.maps[currentMapKey()]={props:[],baseEdits:{},logic:[],hiddenBase:[]};mapSelected=-1;mapBaseSelected=null;save();renderMapProps();renderMapControls();renderMap();});
  $('#bfw-map-grid-snap').addEventListener('change',updateMapGrid);
  $('#bfw-map-grid-size').addEventListener('change',updateMapGrid);
  $('#bfw-map-axis-visible').addEventListener('change',()=>{mapGizmo.update(mapBaseSelected?[mapBaseSelected]:[mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected)],$('#bfw-map-axis-visible').checked);renderMap();});
  $('#bfw-map-copy').addEventListener('click',()=>{if(mapBaseSelected){mapClipboard={base:true,edit:JSON.parse(JSON.stringify(mapRecord().baseEdits[mapBaseSelected.userData.workshopMapId]||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]}))};}else if(mapSelected>=0)mapClipboard={base:false,item:JSON.parse(JSON.stringify(mapItems()[mapSelected]))};status(mapClipboard?'Objeto copiado.':'Selecione um objeto para copiar.');});
  $('#bfw-map-paste').addEventListener('click',()=>{if(!mapClipboard){status('Nada para colar.');return;}if(mapClipboard.base&&mapBaseSelected){mapRecord().baseEdits[mapBaseSelected.userData.workshopMapId]=JSON.parse(JSON.stringify(mapClipboard.edit));buildMapPreview();}else if(!mapClipboard.base){const item={...mapClipboard.item,name:`${mapClipboard.item.name||mapClipboard.item.type}_copia`,x:(mapClipboard.item.x||0)+2};mapItems().push(item);mapSelected=mapItems().length-1;mapBaseSelected=null;renderMapProps();renderMapControls();renderMap();}save();});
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

  root.addEventListener('keydown',event=>{
    const tag=event.target?.tagName?.toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select')return;
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='c'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-copy-parts').click();event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='v'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-paste-parts').click();event.preventDefault();}
    if(event.key==='Delete'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-delete-part').click();event.preventDefault();}
  });
  const refreshExport=()=>{$('#bfw-code').value=exportWorkshopModule(data);showTab('export');};
  $('#bfw-export-head').addEventListener('click',refreshExport);$('#bfw-export-map').addEventListener('click',refreshExport);$('#bfw-export-back').addEventListener('click',()=>showTab('weapons'));
  $('#bfw-download').addEventListener('click',()=>{const blob=new Blob([$('#bfw-code').value],{type:'text/javascript;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='blockfire-workshop-export.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  $('#bfw-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#bfw-code').value);status('Código copiado.');}catch(error){$('#bfw-code').select();status('Selecione o código e pressione Ctrl+C.');}});
  $('#bfw-close').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';onClose();});
  refreshWeapon();
  return {
    show(){root.style.display='flex';refreshWeapon();showTab('weapons');},
    hide(){animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';},
    destroy(){animPlay=false;cancelAnimationFrame(animFrame);clearPreviewGroup();if(animController)animController.dispose(); else if(animModel)disposePreviewModel(animModel);weaponViewport.observer.disconnect();animViewport.observer.disconnect();mapViewport.observer.disconnect();weaponGizmo.clear();animGizmo.clear();mapGizmo.clear();if(weaponGrid){weaponViewport.scene.remove(weaponGrid);weaponGrid.geometry?.dispose?.();weaponGrid.material?.dispose?.();}if(mapGridHelper){mapViewport.scene.remove(mapGridHelper);mapGridHelper.geometry?.dispose?.();mapGridHelper.material?.dispose?.();}weaponViewport.renderer.dispose();animViewport.renderer.dispose();mapViewport.renderer.dispose();root.remove();}
  };
}
