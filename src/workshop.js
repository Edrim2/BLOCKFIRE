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
.bfw-main{display:grid;grid-template-columns:205px minmax(0,1fr);gap:10px;padding:10px;min-height:0;flex:1}.bfw-side,.bfw-panel{background:#121e26;border:1px solid #ffffff19;border-radius:7px;min-height:0;overflow:auto}.bfw-side{padding:11px;display:flex;flex-direction:column;gap:8px}.bfw-panel{padding:12px}.bfw-side button{text-align:left}.bfw-field{background:#1a2a33;border-radius:5px;padding:7px;min-width:0}.bfw-field label{display:flex;justify-content:space-between;gap:6px;font-size:10px;opacity:.85;margin-bottom:5px}.bfw-field output{color:#ffc46e;font-variant-numeric:tabular-nums}.bfw-field input{width:100%;margin:0}.bfw-field input[type=number]{background:#0a151b;border:1px solid #ffffff2a;color:#fff;border-radius:4px;padding:5px}.bfw-title{font-weight:900;letter-spacing:1.4px;margin:0 0 4px;font-size:17px}.bfw-hint{opacity:.64;font-size:11px;margin:0 0 10px;line-height:1.4}.bfw-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.bfw-view{display:none}.bfw-view.active{display:block}.bfw-grid2{display:grid;grid-template-columns:minmax(300px,1.25fr) minmax(260px,1fr);gap:10px}.bfw-stage{position:relative;background:radial-gradient(ellipse at 50% 35%,#263c48,#081116 72%);border:1px solid #ffffff25;border-radius:7px;overflow:hidden;min-height:300px;height:min(54vh,540px)}.bfw-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}.bfw-stage canvas:active{cursor:grabbing}.bfw-stage-label{position:absolute;left:10px;top:8px;z-index:2;color:#dce8ed;background:#071015aa;padding:4px 7px;border-radius:4px;font-size:10px;letter-spacing:1px;pointer-events:none}.bfw-inspector{display:flex;flex-direction:column;gap:8px;min-width:0}.bfw-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.bfw-actions{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.bfw-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:7px 0}.bfw-row label{font-size:11px;opacity:.78}.bfw-row select{flex:1;min-width:120px}.bfw-check{display:inline-flex;gap:6px;align-items:center;font-size:11px}.bfw-check input{accent-color:#f5a33a}.bfw-zoom{display:flex;align-items:center;gap:8px;margin-top:8px}.bfw-zoom input{flex:1;min-width:100px}.bfw-partlist{max-height:165px;overflow:auto;background:#0b151b;border:1px solid #ffffff1b;border-radius:5px;padding:6px;font:10px ui-monospace,monospace;white-space:normal}.bfw-timeline{display:grid;grid-template-columns:90px 1fr;gap:9px;align-items:center;margin:8px 0}.bfw-timeline input{width:100%}.bfw-maptools{display:flex;flex-direction:column;gap:6px;margin-bottom:8px}.bfw-tool-group{display:none;gap:5px;flex-wrap:wrap}.bfw-tool-group.active{display:flex}.bfw-maptools button{font-size:11px}.bfw-map-category-tabs{margin:8px 0 4px}.bfw-map-category-tabs button{font-size:11px}.bfw-tool-group button{font-size:11px}.bfw-status{min-height:18px;font-size:10px;color:#a7e8a5;line-height:1.4}.bfw-select-outline{pointer-events:none}.bfw-timeline-row{display:flex;align-items:center;gap:6px;margin:3px 0}.bfw-timeline-row span{width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bfw-key-dot{width:10px;height:10px;padding:0;border-radius:50%;background:#ffb347;border:1px solid #fff8;min-width:10px}.bfw-key-dot.active{background:#fff;border-color:#ffb347;box-shadow:0 0 0 2px #ffb347}.bfw-shape-tabs{display:flex;gap:5px;flex-wrap:wrap;margin:2px 0 7px}.bfw-shape-tabs button{font-size:11px}.bfw-shape-group{display:none;gap:5px;flex-wrap:wrap;margin-bottom:8px}.bfw-shape-group.active{display:flex}.bfw-transform-tools{display:flex;flex-direction:column;gap:5px;min-width:76px}.bfw-transform-tools button{font-weight:800}.bfw-transform-tools button.active{background:#765026;border-color:#ffc46e}.bfw-timeline-editor{max-height:340px;overflow:auto;background:#09151d;border:1px solid #ffffff20;border-radius:6px;position:relative;isolation:isolate;scrollbar-color:#526b7b #0b151b}.bfw-tl-ruler-row,.bfw-tl-track-row{display:grid;grid-template-columns:132px max-content;min-width:max-content}.bfw-tl-ruler-row{position:sticky;top:0;z-index:5;background:#142631;border-bottom:1px solid #ffffff24}.bfw-tl-name{position:sticky;left:0;z-index:6;background:#142631;padding:7px 8px;font-size:10px;font-weight:800;color:#b9c9d1;border-right:1px solid #ffffff1c}.bfw-tl-ruler{height:30px;position:relative;cursor:crosshair}.bfw-tl-tick{position:absolute;top:0;bottom:0;border-left:1px solid #ffffff17;padding:4px 0 0 4px;color:#9fb2be;font-size:9px;pointer-events:none}.bfw-tl-track-row{height:31px;border-bottom:1px solid #ffffff0c}.bfw-tl-track-name{position:sticky;left:0;z-index:3;background:#101e27;color:#d5e0e5;padding:7px 8px;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-right:1px solid #ffffff1c;cursor:pointer}.bfw-tl-track-row:nth-child(odd) .bfw-tl-track-name{background:#13232d}.bfw-tl-lane{height:30px;position:relative;background:repeating-linear-gradient(90deg,#162833 0,#162833 1px,#101e27 1px,#101e27 80px);cursor:crosshair;touch-action:none}.bfw-tl-track-row:nth-child(odd) .bfw-tl-lane{background:repeating-linear-gradient(90deg,#1a2d38 0,#1a2d38 1px,#13232d 1px,#13232d 80px)}.bfw-tl-key{position:absolute;top:10px;width:10px;height:10px;margin-left:-5px;transform:rotate(45deg);padding:0!important;min-width:0!important;border-radius:1px!important;background:#f1a941!important;border:1px solid #ffe0a5!important;z-index:2;cursor:ew-resize;touch-action:none}.bfw-tl-key.selected{background:#ffffff!important;border:2px solid #ffb94f!important;box-shadow:0 0 0 3px #ffbd5644;z-index:4}.bfw-tl-key.active{box-shadow:0 0 0 3px #68d5ff66}.bfw-tl-playhead{position:absolute;top:0;bottom:0;width:1px;background:#ff6666;z-index:3;pointer-events:none}.bfw-tl-playhead:before{content:"";position:absolute;top:0;left:-4px;border-left:4px solid transparent;border-right:4px solid transparent;border-top:7px solid #ff6666}.bfw-tl-empty{padding:14px;color:#91a5b1;font-size:11px}.bfw-export{width:100%;min-height:220px;background:#071015;color:#b7d5c6;border:1px solid #ffffff2b;border-radius:6px;padding:10px;font:11px ui-monospace,monospace;white-space:pre;overflow:auto}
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

function createWorkshopGeometry(THREE, type, w, h, d, segments = 16) {
  const radial = Math.max(3, Math.min(64, Math.round(Number(segments) || 16)));
  const thickness = Math.max(0.025, Math.min(w, h, d) * 0.14);
  if (type === 'sphere' || type === 'sandbags') return new THREE.SphereGeometry(Math.max(w, h, d) / 2, 16, 12);
  if (type === 'cylinder' || type === 'barrel' || type === 'pillar') return new THREE.CylinderGeometry(w / 2, w / 2, h, radial);
  if (type === 'hollowCylinder' || type === 'pipe') return new THREE.CylinderGeometry(w / 2, w / 2, h, radial, 1, true);
  if (type === 'cone') return new THREE.ConeGeometry(w / 2, h, radial);
  if (type === 'pyramid') return new THREE.CylinderGeometry(0, w / 2, h, 4, 1);
  if (type === 'arch') return new THREE.TorusGeometry(Math.max(w, d) * 0.34, Math.max(0.035, h * 0.10), 8, radial, Math.PI);
  if (type === 'torus') return new THREE.TorusGeometry(Math.max(w, d) * 0.34, Math.max(0.035, h * 0.10), 8, radial);
  if (type === 'capsule' || type === 'lamp') return new THREE.CapsuleGeometry(Math.min(w, d) / 2, Math.max(0.01, h - Math.min(w, d)), 6, radial);
  if (['octahedron','dodecahedron','icosahedron'].includes(type)) {
    const Constructor = type === 'octahedron' ? THREE.OctahedronGeometry : type === 'dodecahedron' ? THREE.DodecahedronGeometry : THREE.IcosahedronGeometry;
    const geometry = new Constructor(1, 0); geometry.scale(w / 2, h / 2, d / 2); return geometry;
  }
  if (['triangle','rightTriangle','equilateralTriangle','scaleneTriangle','trapezoid','hexagon','pentagon','wedge','ramp','stairs','hollowCube','generalMesh'].includes(type)) {
    const shape = new THREE.Shape();
    if (type === 'hollowCube') {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w/2, h/2); shape.lineTo(-w/2, h/2); shape.closePath();
      const hole = new THREE.Path(), iw = Math.max(0.04, w - thickness * 2), ih = Math.max(0.04, h - thickness * 2);
      hole.moveTo(-iw/2, -ih/2); hole.lineTo(-iw/2, ih/2); hole.lineTo(iw/2, ih/2); hole.lineTo(iw/2, -ih/2); hole.closePath(); shape.holes.push(hole);
    } else if (type === 'stairs') {
      const steps = 5, sw = w / steps, sh = h / steps;
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w/2, h/2);
      for (let i = 1; i <= steps; i++) { const x = w/2 - i*sw; const y = h/2 - (i-1)*sh; shape.lineTo(x, y); shape.lineTo(x, y-sh); }
      shape.lineTo(-w/2, -h/2); shape.closePath();
    } else if (type === 'rightTriangle') {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w/2, h/2); shape.closePath();
    } else if (type === 'equilateralTriangle') {
      shape.moveTo(-w/2, -h/3); shape.lineTo(w/2, -h/3); shape.lineTo(0, 2*h/3); shape.closePath();
    } else if (type === 'scaleneTriangle') {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/3); shape.lineTo(-w/8, h/2); shape.closePath();
    } else if (type === 'trapezoid') {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w*0.29, h/2); shape.lineTo(-w*0.29, h/2); shape.closePath();
    } else if (type === 'hexagon' || type === 'pentagon' || type === 'generalMesh') {
      const sides = type === 'hexagon' ? 6 : type === 'pentagon' ? 5 : radial, radius = Math.min(w,h) * 0.5;
      for (let i=0;i<sides;i++){const a=-Math.PI/2+i*Math.PI*2/sides,x=Math.cos(a)*radius,y=Math.sin(a)*radius;i===0?shape.moveTo(x,y):shape.lineTo(x,y);} shape.closePath();
    } else if (type === 'triangle') {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(0, h/2); shape.closePath();
    } else {
      shape.moveTo(-w/2, -h/2); shape.lineTo(w/2, -h/2); shape.lineTo(w/2, h/2); shape.closePath();
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 1 });
    geometry.center(); geometry.computeVertexNormals(); return geometry;
  }
  return new THREE.BoxGeometry(w, h, d);
}

function addPrimitive(THREE, root, item) {
  const w = Math.max(0.05, Number(item.w) || 0.25), h = Math.max(0.05, Number(item.h) || 0.25), d = Math.max(0.05, Number(item.d) || 0.25);
  const type = item.type || 'cube';
  let geometry;
  geometry = createWorkshopGeometry(THREE, type, w, h, d, item.segments);
  const material = new THREE.MeshStandardMaterial({ color: Number(item.color) || 0x75828a, metalness: 0.25, roughness: 0.72, side: ['hollowCube','hollowCylinder','pipe'].includes(type) ? THREE.DoubleSide : THREE.FrontSide });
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
  const span = Math.max(0.0001, b.t - a.t); let p = (time - a.t) / span; const ease=a.easing||'linear'; if(ease==='smooth')p=p*p*(3-2*p);else if(ease==='easeIn')p=p*p;else if(ease==='easeOut')p=1-(1-p)*(1-p);else if(ease==='easeInOut')p=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
  const mix = (x, y, d = 0) => (Number(x ?? d) * (1 - p)) + (Number(y ?? d) * p);
  const aPos = vec(a.pos, [0, 0, 0]), bPos = vec(b.pos, [0, 0, 0]);
  const aRot = vec(a.rot, [0, 0, 0]), bRot = vec(b.rot, [0, 0, 0]);
  const aScale = vec(a.scale, [1, 1, 1]), bScale = vec(b.scale, [1, 1, 1]);
  return { pos: [0,1,2].map(i => mix(aPos[i], bPos[i])), rot: [0,1,2].map(i => mix(aRot[i], bRot[i])), scale: [0,1,2].map(i => mix(aScale[i], bScale[i], 1)) };
}


function createSelectionGizmo(THREE, scene) {
  const axes=[]; let highlightGroup=null, highlightMaterial=null;
  const axisDefs=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
  const colors=[0xff5555,0x62e58b,0x559dff];
  const clear=()=>{if(highlightGroup){scene.remove(highlightGroup);highlightGroup.traverse(o=>{if(o.geometry?.userData?.workshopOutlineGeometry)o.geometry.dispose?.();});highlightGroup=null;}if(highlightMaterial){highlightMaterial.dispose?.();highlightMaterial=null;}for(const arrow of axes){scene.remove(arrow);arrow.traverse(o=>{if(o.geometry?.userData?.workshopGizmoGeometry)o.geometry.dispose?.();if(o.material?.userData?.workshopGizmoMaterial)o.material.dispose?.();});}axes.length=0;};
  const api={axes,clear,update(objects,showAxes=true){
    const list=(objects||[]).filter(o=>o&&o.visible);if(!list.length){if(highlightGroup)highlightGroup.visible=false;for(const a of axes)a.visible=false;return;}
    const bounds=new THREE.Box3();for(const o of list){o.updateMatrixWorld(true);bounds.union(new THREE.Box3().setFromObject(o));}
    if(bounds.isEmpty()){if(highlightGroup)highlightGroup.visible=false;for(const a of axes)a.visible=false;return;}
    if(!highlightGroup){highlightGroup=new THREE.Group();highlightGroup.name='workshop-selection-highlight';scene.add(highlightGroup);highlightMaterial=new THREE.MeshBasicMaterial({color:0xffc34f,side:THREE.BackSide,transparent:true,opacity:.92,depthTest:true,depthWrite:false,toneMapped:false});}
    const meshes=[];for(const object of list)object.traverse(child=>{if(child.isMesh&&child.geometry)meshes.push(child);});
    while(highlightGroup.children.length>meshes.length){const old=highlightGroup.children[highlightGroup.children.length-1];highlightGroup.remove(old);if(old.geometry?.userData?.workshopOutlineGeometry)old.geometry.dispose?.();}
    meshes.forEach((object,i)=>{let overlay=highlightGroup.children[i];if(!overlay){overlay=new THREE.Mesh(object.geometry,highlightMaterial);overlay.userData.source=object;overlay.frustumCulled=false;overlay.renderOrder=10000;highlightGroup.add(overlay);}overlay.geometry=object.geometry;overlay.matrixAutoUpdate=false;overlay.matrix.copy(object.matrixWorld);overlay.matrix.scale(new THREE.Vector3(1.035,1.035,1.035));overlay.matrixWorld.copy(overlay.matrix);overlay.matrixWorldNeedsUpdate=true;overlay.visible=true;});
    highlightGroup.children.forEach((overlay,i)=>{if(i>=meshes.length)overlay.visible=false;});highlightGroup.visible=true;highlightGroup.updateMatrixWorld(true);
    const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),length=Math.max(.22,Math.max(size.x,size.y,size.z)*.8);
    while(axes.length<3){const i=axes.length;const arrow=new THREE.ArrowHelper(axisDefs[i],center,length,colors[i],length*.18,length*.09);arrow.userData.gizmoAxisIndex=i;const hitTarget=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,1,8),new THREE.MeshBasicMaterial({color:colors[i],transparent:true,opacity:0,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));hitTarget.name=`workshop_axis_hit_${i}`;hitTarget.position.y=length/2;hitTarget.scale.y=length;hitTarget.userData.gizmoAxisIndex=i;hitTarget.frustumCulled=false;arrow.add(hitTarget);arrow.userData.hitTarget=hitTarget;arrow.frustumCulled=false;arrow.renderOrder=10001;arrow.line.renderOrder=10002;arrow.cone.renderOrder=10002;for(const child of [arrow.line,arrow.cone]){child.material.depthTest=false;child.material.depthWrite=false;child.frustumCulled=false;child.userData.gizmoAxisIndex=i;}scene.add(arrow);axes.push(arrow);}
    axes.forEach((arrow,i)=>{arrow.position.copy(center);arrow.setDirection(axisDefs[i]);arrow.setLength(length,length*.18,length*.09);if(arrow.userData.hitTarget){arrow.userData.hitTarget.position.y=length/2;arrow.userData.hitTarget.scale.y=length;}arrow.visible=!!showAxes;});
  }};return api;
}
function beginGizmoAxisDrag(THREE, event, viewport, gizmo, objects, host) {
  if (event.button !== 0 || !gizmo?.axes?.length) return null;
  const targets = (objects || []).filter(Boolean);
  if (!targets.length) return null;
  const canvas = viewport.renderer.domElement;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const pointer = new THREE.Vector2(((event.clientX-rect.left)/rect.width)*2-1, -((event.clientY-rect.top)/rect.height)*2+1);
  const raycaster = new THREE.Raycaster();
  raycaster.params.Line = { threshold: 0.08 };
  raycaster.setFromCamera(pointer, viewport.camera);
  const pickables = gizmo.axes.flatMap(arrow => arrow.visible ? [arrow.userData.hitTarget, arrow.cone, arrow.line] : []).filter(object => object?.visible);
  const hits = raycaster.intersectObjects(pickables, false);
  if (!hits.length) return null;
  const axisIndex = hits[0].object.userData.gizmoAxisIndex;
  if (axisIndex == null) return null;
  const bounds = new THREE.Box3();
  for (const object of targets) { object.updateMatrixWorld(true); bounds.union(new THREE.Box3().setFromObject(object)); }
  const center = bounds.getCenter(new THREE.Vector3());
  const axis = [new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)][axisIndex];
  viewport.camera.updateMatrixWorld(true);
  const start = center.clone().project(viewport.camera);
  const finish = center.clone().add(axis).project(viewport.camera);
  let vx=(finish.x-start.x)*rect.width*.5, vy=-(finish.y-start.y)*rect.height*.5;
  let pixelsPerUnit=Math.hypot(vx,vy);
  if (pixelsPerUnit < 3) {
    vx=0; vy=-1;
    if (viewport.camera.isOrthographicCamera) pixelsPerUnit=rect.height/Math.max(.001,viewport.camera.top-viewport.camera.bottom);
    else {
      const distance=Math.max(.05,viewport.camera.position.distanceTo(center));
      pixelsPerUnit=rect.height/(2*Math.tan(THREE.MathUtils.degToRad(viewport.camera.fov||45)/2)*distance);
    }
  } else { vx/=pixelsPerUnit; vy/=pixelsPerUnit; }
  return { axisIndex, axis, lastX:event.clientX, lastY:event.clientY, vx, vy, pixelsPerUnit, total:0, applied:0, moved:false, pointerId:event.pointerId, host };
}

function updateGizmoAxisDrag(drag, event, shiftStep) {
  const dx=event.clientX-drag.lastX, dy=event.clientY-drag.lastY;
  drag.lastX=event.clientX; drag.lastY=event.clientY;
  if (Math.abs(dx)+Math.abs(dy) > 0.5) drag.moved=true;
  drag.total += (dx*drag.vx + dy*drag.vy) / Math.max(0.001,drag.pixelsPerUnit);
  const step=Math.max(0.001,Number(shiftStep)||0.1);
  const next=event.shiftKey ? Math.round(drag.total/step)*step : drag.total;
  const delta=next-drag.applied; drag.applied=next;
  return delta;
}

function snapToGrid(value, enabled, size) { const step=Math.max(.0001,Number(size)||.1);return enabled?Math.round(Number(value)/step)*step:Number(value); }

function isWorkshopVisible(object){for(let current=object;current;current=current.parent)if(current.visible===false)return false;return true;}

export function createWorkshop({ THREE, onClose = () => {}, getMapPreviewGroup = null }) {
  if (!document.querySelector('#bf-workshop-style')) {
    const style = document.createElement('style'); style.id = 'bf-workshop-style'; style.textContent = CSS; document.head.appendChild(style);
  }
  const root = document.createElement('section'); root.className = 'bfw';
  root.innerHTML = `
    <header class="bfw-head"><div><strong>DEVELOPER STUDIO</strong><br><small>Crie e edite armas, animações e mapas</small></div><div><button id="bfw-export-head">EXPORTAR CÓDIGO</button> <button id="bfw-close">FECHAR</button></div></header>
    <div class="bfw-main">
      <aside class="bfw-side">
        <div class="bfw-side-title" style="font-weight:900;letter-spacing:1px">CATEGORIAS</div>
        <button class="bfw-tab active" data-tab="weapons">MODELO DE ARMAS</button>
        <button class="bfw-tab" data-tab="animation">ANIMAÇÃO DE ARMAS</button>
        <button class="bfw-tab" data-tab="maps">MAPAS</button>
        <div style="height:1px;background:#ffffff22;margin:4px 0"></div>
        <label style="font-size:10px;opacity:.7">ARMA</label><select id="bfw-weapon"></select>
        <label style="font-size:10px;opacity:.7;margin-top:4px">MAPA</label><select id="bfw-map"></select><button id="bfw-new-map">+ NOVO MAPA (BASE CINZA)</button>
        <label style="font-size:10px;opacity:.7;margin-top:4px">PASSO DO MOVIMENTO (SHIFT = PASSOS)</label><input id="bfw-shift-step" type="number" min="0.001" max="100" step="0.01" value="0.1" style="width:100%;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px">
        <div class="bfw-status" id="bfw-status">As alterações são salvas automaticamente neste navegador.</div>
      </aside>
      <main class="bfw-panel">
        <section class="bfw-view active" data-view="weapons">
          
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-weapon-stage"></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-model-hands" checked> MOSTRAR MÃOS DO JOGADOR</label></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-weapon-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-weapon-zoom-out">1.00×</output></div></div>
          <div class="bfw-inspector"><div class="bfw-row"><div class="bfw-transform-tools"><button data-transform-mode="move" class="active">MOVER (W)</button><button data-transform-mode="rotate">GIRAR (E)</button><button data-transform-mode="scale">TAMANHO (R)</button></div><div style="flex:1;min-width:0"><div class="bfw-row"><label>PEÇAS (CTRL + CLIQUE)</label><select id="bfw-part" multiple size="6" title="Ctrl + clique para selecionar várias peças ou um grupo"></select></div></div></div><div class="bfw-shape-tabs"><button data-shape-tab="basic" class="active">BÁSICAS</button><button data-shape-tab="polygons">TRIÂNGULOS E FORMAS</button><button data-shape-tab="special">VAZADAS E OUTRAS</button></div>
            <div class="bfw-shape-group active" data-shape-group="basic"><button data-add-weapon="cube">+ CUBO</button><button data-add-weapon="cylinder">+ CILINDRO</button><button data-add-weapon="sphere">+ ESFERA</button><button data-add-weapon="generalMesh">+ FORMA LIVRE</button><button data-add-weapon="cone">+ CONE</button><button data-add-weapon="pyramid">+ PIRÂMIDE</button></div>
            <div class="bfw-shape-group" data-shape-group="polygons"><button data-add-weapon="triangle">+ TRIÂNGULO</button><button data-add-weapon="rightTriangle">+ TRIÂNGULO RETO</button><button data-add-weapon="equilateralTriangle">+ TRIÂNGULO EQUILÁTERO</button><button data-add-weapon="scaleneTriangle">+ TRIÂNGULO IRREGULAR</button><button data-add-weapon="trapezoid">+ TRAPÉZIO</button><button data-add-weapon="hexagon">+ HEXÁGONO</button><button data-add-weapon="pentagon">+ PENTÁGONO</button><button data-add-weapon="wedge">+ CUNHA</button><button data-add-weapon="octahedron">+ OCTAEDRO</button><button data-add-weapon="dodecahedron">+ DODECAEDRO</button><button data-add-weapon="icosahedron">+ ICOSAEDRO</button></div>
            <div class="bfw-shape-group" data-shape-group="special"><button data-add-weapon="hollowCube">+ CUBO VAZADO</button><button data-add-weapon="hollowCylinder">+ CILINDRO VAZADO</button><button data-add-weapon="torus">+ ANEL</button><button data-add-weapon="capsule">+ CÁPSULA</button><button data-add-weapon="arch">+ ARCO</button></div>
            <div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-mirror-model"> ESPELHAR PEÇAS NO EIXO X</label><label>FORMA LIVRE · LADOS</label><input id="bfw-general-sides" type="number" min="3" max="32" value="6" style="width:58px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"></div>
            <div class="bfw-actions"><button id="bfw-delete-part">EXCLUIR PEÇA</button><button id="bfw-toggle-part-visibility">OCULTAR / MOSTRAR</button><button id="bfw-focus-part">FOCAR NA PEÇA</button></div>
            <div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-axis-visible" checked> MOSTRAR EIXOS X/Y/Z</label><label class="bfw-check"><input type="checkbox" id="bfw-grid-snap"> AJUSTAR À GRADE</label><label>PASSO DA GRADE</label><input id="bfw-grid-size" type="number" min="0.001" max="1" step="0.01" value="0.05" style="width:68px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"></div>
            <div class="bfw-row"><button id="bfw-group-parts">AGRUPAR SELEÇÃO</button><button id="bfw-ungroup-parts">DESAGRUPAR</button><button id="bfw-copy-parts">COPIAR</button><button id="bfw-paste-parts">COLAR</button></div>
            <div class="bfw-row"><label>NOME DA PARTE</label><input id="bfw-part-name" type="text" maxlength="48" style="flex:1;min-width:90px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><button id="bfw-rename-part">RENOMEAR</button></div>
            <div class="bfw-row"><label>LADOS DA FORMA</label><input id="bfw-cylinder-segments" type="number" min="3" max="64" value="12" step="1" style="width:65px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><small>3–64 · 6 = hexágono</small></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-show-fire-point" checked> MOSTRAR PONTO DE DISPARO</label><label class="bfw-check"><input type="checkbox" id="bfw-show-aim-center-model"> MOSTRAR CENTRO DA CÂMERA AO MIRAR</label></div><div class="bfw-fields" id="bfw-fire-point-controls"></div><div class="bfw-fields" id="bfw-model-controls"></div><div class="bfw-actions"><button id="bfw-reset-model">RESTAURAR EDIÇÕES DA ARMA</button></div><div class="bfw-partlist" id="bfw-partlist"></div></div></div>
        </section>
        <section class="bfw-view" data-view="animation">
          <div class="bfw-row"><strong>ESTÚDIO DE ANIMAÇÃO PARA</strong> <span id="bfw-anim-weapon-label"></span></div>
          <div class="bfw-row"><label>AÇÃO</label><select id="bfw-action">${ACTIONS.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select><label>DURAÇÃO</label><input id="bfw-action-duration" type="number" min="0.1" max="5" step="0.05" value="1" style="width:64px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><label>PEÇAS (CTRL + CLIQUE)</label><select id="bfw-anim-part" multiple size="4" style="min-width:145px;max-width:190px"></select><button id="bfw-anim-select-all" type="button">TODAS</button><button id="bfw-anim-select-none" type="button">LIMPAR</button><label class="bfw-check"><input type="checkbox" id="bfw-hands" checked> MOSTRAR MÃOS</label></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-animation-stage"><div class="bfw-stage-label">PRÉVIA DA ANIMAÇÃO · ARRASTE PARA GIRAR</div></div><div class="bfw-actions"><button id="bfw-play-animation">▶ PLAY</button><button id="bfw-stop-animation">STOP</button><button id="bfw-bake-animation">ATUALIZAR QUADROS</button><button id="bfw-add-key">ADICIONAR QUADRO</button><button id="bfw-duplicate-key">DUPLICAR QUADRO</button><button id="bfw-delete-key">EXCLUIR QUADRO</button><button id="bfw-prev-key">QUADRO ANTERIOR</button><button id="bfw-next-key">PRÓXIMO QUADRO</button><button id="bfw-reset-key">RESTAURAR QUADRO</button><button id="bfw-default-pose">POSE INICIAL</button><button id="bfw-smooth-keys">SUAVIZAR QUADROS</button><button id="bfw-copy-keys">COPIAR QUADROS</button><button id="bfw-paste-keys">COLAR QUADROS</button></div><div class="bfw-row"><label>SUAVIZAÇÃO</label><select id="bfw-easing"><option value="linear">Linear</option><option value="smooth">Suave</option><option value="easeIn">Começar devagar</option><option value="easeOut">Terminar devagar</option><option value="easeInOut">Suave nos dois lados</option></select></div><div class="bfw-timeline"><label>PLAYHEAD / TEMPO</label><input type="range" id="bfw-time" min="0" max="1" step="0.001" value="0"></div><div class="bfw-row"><label>ZOOM DA LINHA DO TEMPO</label><input id="bfw-timeline-zoom" type="range" min="0.5" max="3" step="0.1" value="1"><output id="bfw-timeline-zoom-out">1.0×</output><span style="opacity:.65;font-size:10px">Clique numa faixa para criar um quadro · arraste para mudar o tempo · Ctrl+clique seleciona vários</span></div><div id="bfw-timeline-dots" class="bfw-timeline-editor" aria-label="Linha do tempo de animação"></div><div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-anim-axis-visible" checked> MOSTRAR EIXOS X/Y/Z</label><label class="bfw-check"><input type="checkbox" id="bfw-show-muzzle" checked> MARCAR SAÍDA DO DISPARO</label><label class="bfw-check"><input type="checkbox" id="bfw-show-aim-center"> MARCAR CENTRO DA CÂMERA AO MIRAR</label></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-anim-zoom" type="range" min="0.55" max="3.5" step="0.05" value="1"><output id="bfw-anim-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-animation-controls"></div><div class="bfw-partlist" id="bfw-key-list">Nenhum quadro-chave. Adicione um no tempo atual.</div></div></div>
        </section>
        <section class="bfw-view" data-view="maps">
          
          <div class="bfw-row bfw-map-category-tabs"><button data-map-category-tab="geometry" class="active">FORMAS</button><button data-map-category-tab="structures">ESTRUTURAS</button><button data-map-category-tab="props">OBJETOS</button><button data-map-category-tab="logic">SPAWNS / LÓGICA</button></div>
          <div class="bfw-maptools">
            <div class="bfw-tool-group active" data-map-category="geometry"><button data-map-tool="select" class="active">SELECIONAR / MOVER</button><button data-map-tool="cube">+ CUBO</button><button data-map-tool="cylinder">+ CILINDRO</button><button data-map-tool="sphere">+ ESFERA</button><button data-map-tool="triangle">+ TRIÂNGULO</button><button data-map-tool="rightTriangle">+ TRIÂNGULO RETO</button><button data-map-tool="equilateralTriangle">+ TRIÂNGULO EQUILÁTERO</button><button data-map-tool="scaleneTriangle">+ TRIÂNGULO ESCALENO</button><button data-map-tool="trapezoid">+ TRAPÉZIO</button><button data-map-tool="hexagon">+ HEXÁGONO</button><button data-map-tool="pentagon">+ PENTÁGONO</button><button data-map-tool="hollowCube">+ CUBO VAZADO</button><button data-map-tool="hollowCylinder">+ TUBO VAZADO</button><button data-map-tool="cone">+ CONE</button><button data-map-tool="pyramid">+ PIRÂMIDE</button><button data-map-tool="torus">+ ANEL</button><button data-map-tool="wedge">+ CUNHA</button><button data-map-tool="capsule">+ CÁPSULA</button><button data-map-tool="octahedron">+ OCTAEDRO</button><button data-map-tool="dodecahedron">+ DODECAEDRO</button><button data-map-tool="icosahedron">+ ICOSAEDRO</button></div>
            <div class="bfw-tool-group" data-map-category="structures"><button data-map-tool="wall">+ PAREDE</button><button data-map-tool="cover">+ COBERTURA</button><button data-map-tool="platform">+ PLATAFORMA</button><button data-map-tool="stairs">+ ESCADA</button><button data-map-tool="ramp">+ RAMPA</button><button data-map-tool="pillar">+ PILAR</button><button data-map-tool="arch">+ ARCO</button><button data-map-tool="bridge">+ PONTE</button><button data-map-tool="fence">+ CERCA</button><button data-map-tool="door">+ PORTA</button></div>
            <div class="bfw-tool-group" data-map-category="props"><button data-map-tool="crate">+ CAIXOTE</button><button data-map-tool="barrel">+ BARRIL</button><button data-map-tool="sandbags">+ SACOS DE AREIA</button><button data-map-tool="pipe">+ TUBO</button><button data-map-tool="lamp">+ LUMINÁRIA</button><button data-map-tool="barrier">+ BARREIRA</button><button data-map-tool="console">+ CONSOLE</button><button data-map-tool="table">+ MESA</button><button data-map-tool="bench">+ BANCO</button></div>
            <div class="bfw-tool-group" data-map-category="logic"><button data-map-tool="player-spawn">SPAWN DO JOGADOR</button><button data-map-tool="npc-spawn">SPAWN DE NPC</button><button data-map-tool="zombie-spawn">SPAWN DE ZUMBI</button><button data-map-tool="weapon-wall">PAREDE DE ARMAS</button><button data-map-tool="window">JANELA</button><button data-map-tool="mystery-box">CAIXA MISTERIOSA</button><button data-map-tool="pack-a-punch">PACK-A-PUNCH</button><button data-map-tool="ammo-station">MUNIÇÃO</button><button data-map-tool="objective">OBJETIVO</button></div>
          </div>
          <div class="bfw-maptools"><button id="bfw-map-delete">OCULTAR / EXCLUIR</button><button id="bfw-map-restore">RESTAURAR GEOMETRIA ORIGINAL</button><button id="bfw-map-copy">COPIAR</button><button id="bfw-map-paste">COLAR</button><button id="bfw-map-clear">LIMPAR EDIÇÕES</button></div>
          <div class="bfw-row"><label class="bfw-check"><input type="checkbox" id="bfw-map-axis-visible" checked> MOSTRAR EIXOS</label><label class="bfw-check"><input type="checkbox" id="bfw-map-grid-snap"> AJUSTAR À GRADE</label><label>PASSO DA GRADE</label><input id="bfw-map-grid-size" type="number" min="0.1" max="20" step="0.1" value="1" style="width:65px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><button id="bfw-map-top" class="active">VISTA SUPERIOR</button><button id="bfw-map-3d">VISTA 3D</button><label>LADOS</label><input id="bfw-map-segments" type="number" min="3" max="64" step="1" value="16" style="width:55px;background:#0a151b;color:#fff;border:1px solid #ffffff35;border-radius:4px;padding:5px"><span class="bfw-hint">Roda = zoom · botão direito = orbitar/pan · botão do meio = pan</span></div>
          <div class="bfw-grid2"><div><div class="bfw-stage" id="bfw-map-stage"><div class="bfw-stage-label">MAPA + OBJETOS ADICIONADOS</div></div><div class="bfw-zoom"><label>ZOOM</label><input id="bfw-map-zoom" type="range" min="0.005" max="100" step="0.05" value="1"><output id="bfw-map-zoom-out">1.00×</output></div></div><div class="bfw-inspector"><div class="bfw-fields" id="bfw-map-controls"></div><div class="bfw-actions"><button id="bfw-export-map">EXPORTAR CÓDIGO DO MAPA</button></div><div class="bfw-partlist" id="bfw-map-info">Escolha uma forma e clique no mapa para colocá-la.</div></div></div>
        </section>
        <section class="bfw-view" data-view="export"><h2 class="bfw-title">EXPORTAR CÓDIGO DO DEVELOPER STUDIO</h2><p class="bfw-hint">Exporta alterações das armas, geometria adicionada, quadros de animação e objetos do mapa como módulo JavaScript.</p><textarea class="bfw-export" id="bfw-code" spellcheck="false"></textarea><div class="bfw-actions"><button id="bfw-download">BAIXAR .JS</button><button id="bfw-copy">COPIAR CÓDIGO</button><button id="bfw-export-back">VOLTAR AO ESTÚDIO</button></div></section>
      </main>
    </div>`;
  document.body.appendChild(root);
  const $ = selector => root.querySelector(selector);
  const data = readWorkshopData(); data.weapons ||= {}; data.maps ||= {};
  const weaponSelect = $('#bfw-weapon'), mapSelect = $('#bfw-map');
  $('#bfw-shift-step').addEventListener('change',()=>{$('#bfw-shift-step').value=Math.max(.001,Math.min(100,Number($('#bfw-shift-step').value)||.1));});
  for (const [name, index] of WEAPONS) { const option = document.createElement('option'); option.value = String(index); option.textContent = name; weaponSelect.appendChild(option); }
  for (const [key, label] of MAPS) { const option = document.createElement('option'); option.value = key; option.textContent = label; mapSelect.appendChild(option); }
  for (const [key, record] of Object.entries(data.maps || {})) { if (!key.startsWith('custom:')) continue; const option=document.createElement('option'); option.value=key; option.textContent=record?.name || key.slice(7); mapSelect.appendChild(option); }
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
  const MAP_LOGIC_TYPES = new Set(['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch','ammo-station','objective']);
  const syncMapLogic = (record=mapRecord()) => { record.logic=record.props.filter(item=>item?.logic||MAP_LOGIC_TYPES.has(item?.type)); return record.logic; };
  const status = message => { $('#bfw-status').textContent = message; };
  let historyUndo=[],historyRedo=[],historyApplying=false,lastSavedSnapshot=JSON.stringify(data),animationClipboard=[];
  const cloneData=()=>JSON.parse(JSON.stringify(data));
  const save = () => { const snapshot=JSON.stringify(data); if(!historyApplying&&snapshot!==lastSavedSnapshot){historyUndo.push(lastSavedSnapshot);if(historyUndo.length>100)historyUndo.shift();historyRedo.length=0;lastSavedSnapshot=snapshot;} const ok = writeWorkshopData(data); status(ok ? `Salvo localmente · ${new Date().toLocaleTimeString()}` : 'Não foi possível salvar: armazenamento do navegador cheio. Exporte o código.'); };
  function restoreHistory(snapshot){historyApplying=true;const parsed=JSON.parse(snapshot);for(const key of Object.keys(data))delete data[key];Object.assign(data,parsed);lastSavedSnapshot=JSON.stringify(data);writeWorkshopData(data);historyApplying=false;selectedWeaponParts.clear();selectedWeaponParts.add('weapon');selectedAnimKeyTime=null;selectedAnimKeys.clear();mapSelectedSet.clear();mapSelected=-1;mapBaseSelected=null;if(root.querySelector('[data-view=weapons]')?.classList.contains('active'))createWeaponScene();else if(root.querySelector('[data-view=animation]')?.classList.contains('active'))rebuildAnimationPreview();else{buildMapPreview();}status('Alteração restaurada.');}
  function undoProject(){if(!historyUndo.length)return;historyRedo.push(JSON.stringify(data));restoreHistory(historyUndo.pop());}
  function redoProject(){if(!historyRedo.length)return;historyUndo.push(JSON.stringify(data));restoreHistory(historyRedo.pop());}

  // ───────────────────────────── Weapon viewport ─────────────────────────────
  const weaponViewport = makeViewport(THREE, $('#bfw-weapon-stage'));
  let weaponGrid=null;
  function updateWeaponGrid(){if(weaponGrid){weaponViewport.scene.remove(weaponGrid);weaponGrid.geometry?.dispose?.();const mats=Array.isArray(weaponGrid.material)?weaponGrid.material:[weaponGrid.material];mats.forEach(m=>m?.dispose?.());weaponGrid=null;}if(!$('#bfw-grid-snap').checked)return;const step=Math.max(.001,Number($('#bfw-grid-size').value)||.05),divisions=Math.max(2,Math.min(500,Math.round(1/step)));weaponGrid=new THREE.GridHelper(1,divisions,0x59788a,0x2c4654);weaponGrid.position.y=-.36;weaponViewport.scene.add(weaponGrid);}
  let weaponModel = null, selectedPart = 'weapon', weaponDistance = 1, weaponYaw = -0.58, weaponPitch = 0.22, weaponDrag = null;
  let weaponFitDistance = 2.6, selectedPartObject = null;
  let selectedWeaponParts = new Set(['weapon']), weaponClipboard = [], activeWeaponGroupId = null;
  const weaponGizmo = createSelectionGizmo(THREE, weaponViewport.scene);
  const weaponCamState = { target: new THREE.Vector3(0,0,0) };
  const weaponBase = new Map();
  function clearPreviewGroup() {
    if (weaponModel) { weaponViewport.scene.remove(weaponModel); disposePreviewModel(weaponModel); weaponModel = null; }
    weaponBase.clear();
  }
  function refreshWeaponPartList() {
    const select=$('#bfw-part'),list=$('#bfw-partlist'),modelEdit=ensureWeapon(currentIndex()).model,current=selectedPart;
    select.multiple=true;select.size=6;select.title='Ctrl + clique para selecionar várias peças ou um grupo';select.innerHTML='';const found=[];
    if(weaponModel)weaponModel.traverse(object=>{if(!object.name||object===weaponModel||(!object.isMesh&&!object.isGroup)||!isWorkshopVisible(object))return;if(!found.some(v=>v.name===object.name))found.push(object);});
    for(const group of modelEdit.groupSets||[]){const option=document.createElement('option');option.value=`group:${group.id}`;option.textContent=`▸ ${group.name} (${group.parts.length})`;option.selected=activeWeaponGroupId===group.id;select.appendChild(option);}
    for(const object of found){const option=document.createElement('option');option.value=object.name;option.textContent=`${selectedWeaponParts.has(object.name)?'● ':'○ '}${modelEdit.partNames?.[object.name]||object.name} · ${object.isMesh?'PARTE':'GRUPO'}`;option.selected=!activeWeaponGroupId&&selectedWeaponParts.has(object.name);select.appendChild(option);}
    if(found.some(v=>v.name===current))selectedPart=current;else selectedPart=found[0]?.name||'weapon';
    const validNames=new Set(found.map(object=>object.name));selectedWeaponParts=new Set([...selectedWeaponParts].filter(name=>validNames.has(name)));
    if(!selectedWeaponParts.size)selectedWeaponParts.add(selectedPart);
    const activeGroup=(modelEdit.groupSets||[]).find(group=>group.id===activeWeaponGroupId);
    if(activeGroup){for(const option of select.options)option.selected=option.value===`group:${activeGroup.id}`;}
    selectedPartObject=weaponModel?.getObjectByName(selectedPart)||weaponModel;
    const partLines=found.map(v=>`${selectedWeaponParts.has(v.name)?'●':'○'} ${modelEdit.partNames?.[v.name]||v.name}${v.isMesh?' [parte]':' [grupo]'}`);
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
    const muzzleObject=weaponModel.getObjectByName('muzzle');
    if(muzzleObject){const offset=rootEdit.muzzlePos||[0,0,0];muzzleObject.userData.workshopMuzzleBase ||= muzzleObject.position.clone().sub(new THREE.Vector3(...offset));muzzleObject.position.copy(muzzleObject.userData.workshopMuzzleBase).add(new THREE.Vector3(...offset));}
    weaponModel.traverse(object => { if (object.name === 'leftHand' || object.name === 'rightHand') object.visible = $('#bfw-model-hands')?.checked !== false; });
    setMeshMaterialPreviewSafe(weaponModel);
    weaponViewport.scene.add(weaponModel);
    weaponModel.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(weaponModel), size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    weaponModel.position.sub(center);
    weaponFitDistance = Math.max(size.x, size.y, size.z, 0.35) * 1.75;
    refreshWeaponPartList(); renderWeaponControls(); renderFirePointControls(); updateWeaponCamera(); updateFirePoint(); renderWeapon();
    buildAnimationPartSelect();
  }
  const firePointMarker=new THREE.Mesh(new THREE.SphereGeometry(.035,14,10),new THREE.MeshBasicMaterial({color:0xff742e,depthTest:false,depthWrite:false}));firePointMarker.name='workshop-fire-point';firePointMarker.renderOrder=10030;firePointMarker.frustumCulled=false;weaponViewport.scene.add(firePointMarker);
  const weaponAimMarker=new THREE.Group();
  const weaponAimMat=new THREE.MeshBasicMaterial({color:0x70e4ff,depthTest:false,depthWrite:false,toneMapped:false});
  const weaponAimRing=new THREE.Mesh(new THREE.TorusGeometry(.075,.008,6,24),weaponAimMat);
  const weaponAimH=new THREE.Mesh(new THREE.BoxGeometry(.19,.007,.007),weaponAimMat);
  const weaponAimV=new THREE.Mesh(new THREE.BoxGeometry(.007,.19,.007),weaponAimMat);
  weaponAimRing.renderOrder=10031;weaponAimH.renderOrder=10031;weaponAimV.renderOrder=10031;weaponAimMarker.add(weaponAimRing,weaponAimH,weaponAimV);weaponAimMarker.visible=false;weaponAimMarker.frustumCulled=false;weaponViewport.scene.add(weaponAimMarker);
  const weaponAimRayGeometry=new THREE.BufferGeometry();weaponAimRayGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0],3));
  const weaponAimRay=new THREE.Line(weaponAimRayGeometry,new THREE.LineBasicMaterial({color:0x70e4ff,transparent:true,opacity:.65,depthTest:false,depthWrite:false}));weaponAimRay.renderOrder=10030;weaponAimRay.visible=false;weaponViewport.scene.add(weaponAimRay);
  function updateFirePoint(){const muzzle=weaponModel?.getObjectByName('muzzle');firePointMarker.visible=!!($('#bfw-show-fire-point')?.checked&&muzzle);if(muzzle){weaponModel.updateMatrixWorld(true);muzzle.getWorldPosition(firePointMarker.position);}}
  function updateWeaponAimCenter(){const enabled=$('#bfw-show-aim-center-model')?.checked&&!!weaponModel;weaponAimMarker.visible=weaponAimRay.visible=!!enabled;if(!enabled)return;weaponModel.updateMatrixWorld(true);const origin=weaponViewport.camera.position.clone();const direction=weaponViewport.camera.getWorldDirection(new THREE.Vector3()).normalize();const distance=weaponFitDistance*2.5;const point=origin.clone().addScaledVector(direction,distance);weaponAimMarker.position.copy(point);weaponAimMarker.quaternion.copy(weaponViewport.camera.quaternion);const positions=weaponAimRay.geometry.attributes.position;positions.setXYZ(0,origin.x,origin.y,origin.z);positions.setXYZ(1,point.x,point.y,point.z);positions.needsUpdate=true;weaponAimRay.geometry.computeBoundingSphere();}
  $('#bfw-show-aim-center-model').addEventListener('change',()=>renderWeapon());
  function renderFirePointControls(){const box=$('#bfw-fire-point-controls');if(!box)return;box.innerHTML='';const model=ensureWeapon(currentIndex()).model;model.muzzlePos ||= [0,0,0];['X','Y','Z'].forEach((axis,i)=>{const field=document.createElement('div');field.className='bfw-field';const label=document.createElement('label');label.textContent=`PONTO DE DISPARO ${axis}`;const output=document.createElement('output');output.textContent=Number(model.muzzlePos[i]).toFixed(3);label.appendChild(output);const input=document.createElement('input');input.type='range';input.min=-1;input.max=1;input.step=.005;input.value=model.muzzlePos[i];input.addEventListener('input',()=>{model.muzzlePos[i]=Number(input.value);output.textContent=model.muzzlePos[i].toFixed(3);const muzzle=weaponModel?.getObjectByName('muzzle');if(muzzle){muzzle.userData.workshopMuzzleBase ||= muzzle.position.clone().sub(new THREE.Vector3(...model.muzzlePos));muzzle.position.copy(muzzle.userData.workshopMuzzleBase).add(new THREE.Vector3(...model.muzzlePos));updateFirePoint();}save();});field.append(label,input);box.appendChild(field);});}
  $('#bfw-show-fire-point').addEventListener('change',updateFirePoint);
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
  function renderWeapon() { if (weaponModel) { updateWeaponCamera(); updateFirePoint(); updateWeaponAimCenter(); weaponGizmo.update([...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)),$('#bfw-axis-visible').checked); weaponViewport.renderer.render(weaponViewport.scene, weaponViewport.camera); } }
  function weaponObjectEdit(object) {
    const model = ensureWeapon(currentIndex()).model;
    if (object?.userData?.workshopCustom) return model.added.find(item => item.id === object.name) || null;
    if (object?.isGroup && ['weapon','leftHand','rightHand'].includes(object.name)) {
      model.groups ||= {};
      const edit = model.groups[object.name] ||= {};
      edit.pos ||= [0,0,0]; edit.rot ||= [0,0,0]; edit.scale ||= [1,1,1];
      return edit;
    }
    if (!object?.isMesh || !object.name) return null;
    const edit = model.parts[object.name] ||= {};
    edit.pos ||= [0,0,0]; edit.rot ||= [0,0,0]; edit.scale ||= [1,1,1];
    return edit;
  }
  function applyWeaponAxisDelta(axisIndex, delta, persist = false, modifiers = {}) {
    if (Math.abs(delta) < 1e-8) return;
    const targets = [...selectedWeaponParts].map(name => weaponModel?.getObjectByName(name)).filter(o => o && isWorkshopVisible(o));
    const component = ['x', 'y', 'z'][axisIndex];
    const idx = axisIndex;
    for (const target of targets) {
      const edit = weaponObjectEdit(target);
      if (!edit) continue;
      const savedBase = target.userData?.workshopBase;
      const mappedBase = weaponBase.get(target);
      const base = savedBase ? { pos: new THREE.Vector3(...savedBase.pos), rot: new THREE.Euler(...savedBase.rot), scale: new THREE.Vector3(...savedBase.scale) } : mappedBase || { pos: target.position.clone(), rot: target.rotation.clone(), scale: target.scale.clone() };
      const localAxis = new THREE.Vector3(idx === 0 ? 1 : 0, idx === 1 ? 1 : 0, idx === 2 ? 1 : 0);
      if (target.parent) localAxis.applyQuaternion(target.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
      const axisVec = localAxis.normalize();
      if (weaponTransformMode === 'move') {
        const values = axisVec.clone().multiplyScalar(delta).toArray();
        if (target.userData?.workshopCustom) {
          edit.x = (Number(edit.x) || 0) + values[0];
          edit.y = (Number(edit.y) || 0) + values[1];
          edit.z = (Number(edit.z) || 0) + values[2];
          target.position.set(edit.x, edit.y, edit.z);
        } else {
          edit.pos ||= [0, 0, 0];
          for (let i = 0; i < 3; i++) edit.pos[i] = (Number(edit.pos[i]) || 0) + values[i];
          target.position.copy(base.pos).add(new THREE.Vector3(...edit.pos));
        }
      } else if (weaponTransformMode === 'rotate') {
        const amount = delta * (modifiers.shiftKey ? 0.1 : 1);
        const rotationKey = ['rx', 'ry', 'rz'][idx];
        if (target.userData?.workshopCustom) {
          edit[rotationKey] = (Number(edit[rotationKey]) || 0) + amount;
          target.rotation.set(Number(edit.rx) || 0, Number(edit.ry) || 0, Number(edit.rz) || 0);
        } else {
          edit.rot ||= [0, 0, 0];
          edit.rot[idx] = (Number(edit.rot[idx]) || 0) + amount;
          target.rotation.set(base.rot.x + edit.rot[0], base.rot.y + edit.rot[1], base.rot.z + edit.rot[2]);
        }
      } else {
        // Exponential, incremental scaling avoids negative/huge factors during fast drags.
        const factor = Math.max(0.88, Math.min(1.14, Math.exp(Math.max(-0.13, Math.min(0.13, delta)))));
        if (target.userData?.workshopCustom) {
          const dimension = ['w', 'h', 'd'][idx];
          edit[dimension] = Math.max(0.025, Math.min(2, (Number(edit[dimension]) || 0.2) * factor));
          if (edit.type === 'meshClone') {
            target.scale.set(Number(edit.w) || 1, Number(edit.h) || 1, Number(edit.d) || 1);
          } else {
            target.geometry?.dispose?.();
            target.geometry = createWorkshopGeometry(THREE, edit.type, edit.w, edit.h, edit.d, edit.segments);
            target.scale.set(1, 1, 1);
            target.userData.workshopBaseSize = [edit.w, edit.h, edit.d];
          }
        } else {
          edit.scale ||= [1, 1, 1];
          edit.scale[idx] = Math.max(0.05, Math.min(3, (Number(edit.scale[idx]) || 1) * factor));
          target.scale.set(base.scale.x * edit.scale[0], base.scale.y * edit.scale[1], base.scale.z * edit.scale[2]);
          // Ctrl keeps the object centered; without Ctrl the opposite side stays closer to its original position.
          if (!modifiers.ctrlKey) {
            const baseSize = new THREE.Box3().setFromObject(target).getSize(new THREE.Vector3()).getComponent(idx);
            const shift = axisVec.clone().multiplyScalar(baseSize * (factor - 1) * 0.25);
            edit.pos ||= [0, 0, 0];
            const values = shift.toArray();
            for (let i = 0; i < 3; i++) edit.pos[i] = (Number(edit.pos[i]) || 0) + values[i];
            target.position.copy(base.pos).add(new THREE.Vector3(...edit.pos));
          }
        }
      }
      if (edit.mirrorId) {
        const twinEdit = ensureWeapon(currentIndex()).model.added.find(item => item.id === edit.mirrorId);
        const twin = weaponModel?.getObjectByName(edit.mirrorId);
        if (twinEdit && twin) {
          if (weaponTransformMode === 'move') {
            twin.position.set(-target.position.x, target.position.y, target.position.z);
            twinEdit.x = twin.position.x; twinEdit.y = twin.position.y; twinEdit.z = twin.position.z;
          } else if (weaponTransformMode === 'rotate') {
            twin.rotation.set(target.rotation.x, -target.rotation.y, -target.rotation.z);
            twinEdit.rx = twin.rotation.x; twinEdit.ry = twin.rotation.y; twinEdit.rz = twin.rotation.z;
          } else {
            twinEdit.w = edit.w; twinEdit.h = edit.h; twinEdit.d = edit.d;
            twin.scale.copy(target.scale);
            if (twinEdit.type !== 'meshClone') {
              twin.geometry?.dispose?.();
              twin.geometry = createWorkshopGeometry(THREE, twinEdit.type, twinEdit.w, twinEdit.h, twinEdit.d, twinEdit.segments);
              twin.scale.set(1, 1, 1);
            }
          }
        }
      }
    }
    weaponGizmo.update(targets, $('#bfw-axis-visible').checked);
    if (persist) save();
    renderWeapon();
  }

  function renderWeaponControls() {
    const box=$('#bfw-model-controls');box.innerHTML='';
    const objects=[...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)).filter(Boolean);
    const obj=selectedPartObject=weaponModel?.getObjectByName(selectedPart)||objects[0]||weaponModel;if(!obj)return;
    const custom=obj.userData?.workshopCustom,edit=weaponObjectEdit(obj);
    const values=custom?{pos:[edit.x,edit.y,edit.z],rot:[edit.rx||0,edit.ry||0,edit.rz||0],scale:[edit.w,edit.h,edit.d]}:
      edit?{pos:edit.pos||[0,0,0],rot:edit.rot||[0,0,0],scale:edit.scale||[1,1,1]}:{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
    const specs=[['MOVER X','pos',0,-2,2,.01],['MOVER Y','pos',1,-2,2,.01],['MOVER Z','pos',2,-2,2,.01],['ROTAÇÃO X','rot',0,-3.14,3.14,.01],['ROTAÇÃO Y','rot',1,-3.14,3.14,.01],['ROTAÇÃO Z','rot',2,-3.14,3.14,.01],[custom?'LARGURA':'TAMANHO X','scale',0,.05,custom?2:3,.01],[custom?'ALTURA':'TAMANHO Y','scale',1,.05,custom?2:3,.01],[custom?'PROFUNDIDADE':'TAMANHO Z','scale',2,.05,custom?2:3,.01]];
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
            targetEdit.pos ||= [0,0,0]; targetEdit.rot ||= [0,0,0]; targetEdit.scale ||= [1,1,1];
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
  root.querySelectorAll('[data-shape-tab]').forEach(button=>button.addEventListener('click',()=>{root.querySelectorAll('[data-shape-tab]').forEach(item=>item.classList.toggle('active',item===button));root.querySelectorAll('[data-shape-group]').forEach(group=>group.classList.toggle('active',group.dataset.shapeGroup===button.dataset.shapeTab));}));
  let weaponTransformMode='move';
  root.querySelectorAll('[data-transform-mode]').forEach(button=>button.addEventListener('click',()=>{weaponTransformMode=button.dataset.transformMode;root.querySelectorAll('[data-transform-mode]').forEach(item=>item.classList.toggle('active',item===button));status(`Modo: ${{move:'Mover',rotate:'Girar',scale:'Tamanho'}[weaponTransformMode]}`);}));
  function selectWeaponPart(name, additive=false){
    const model=ensureWeapon(currentIndex()).model;
    const group=(model.groupSets||[]).find(item=>item.parts.includes(name));
    const members=group?.parts||[name];
    if(additive){const all=members.every(member=>selectedWeaponParts.has(member));for(const member of members){if(all)selectedWeaponParts.delete(member);else selectedWeaponParts.add(member);}activeWeaponGroupId=null;}
    else{selectedWeaponParts=new Set(members);activeWeaponGroupId=group?.id||null;}
    selectedPart=name||[...selectedWeaponParts][0]||'weapon';
    if(!selectedWeaponParts.size){selectedWeaponParts.add('weapon');selectedPart='weapon';}
    refreshWeaponPartList();renderWeaponControls();renderWeapon();
  }
  $('#bfw-part').addEventListener('change',()=>{const select=$('#bfw-part'),values=[...select.selectedOptions].map(option=>option.value),model=ensureWeapon(currentIndex()).model;selectedWeaponParts=new Set();activeWeaponGroupId=null;for(const value of values){if(value.startsWith('group:')){const group=(model.groupSets||[]).find(item=>`group:${item.id}`===value);if(group){activeWeaponGroupId=values.length===1?group.id:null;for(const name of group.parts)selectedWeaponParts.add(name);}}else selectedWeaponParts.add(value);}selectedPart=[...selectedWeaponParts][0]||'weapon';if(!selectedWeaponParts.size)selectedWeaponParts.add('weapon');refreshWeaponPartList();renderWeaponControls();renderWeapon();});
  $('#bfw-rename-part').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model,label=$('#bfw-part-name').value.trim();if(!label||!selectedPart)return;model.partNames||={};model.partNames[selectedPart]=label;save();refreshWeaponPartList();});
  $('#bfw-group-parts').addEventListener('click',()=>{if(selectedWeaponParts.size<2){status('Selecione duas ou mais peças com Ctrl + clique.');return;}const model=ensureWeapon(currentIndex()).model;model.groupSets||=[];model.groupSets=model.groupSets.filter(group=>!group.parts.some(name=>selectedWeaponParts.has(name)));const group={id:`grupo_${Date.now().toString(36)}`,name:`Grupo ${model.groupSets.length+1}`,parts:[...selectedWeaponParts]};model.groupSets.push(group);activeWeaponGroupId=group.id;save();refreshWeaponPartList();renderWeaponControls();renderWeapon();$('#bfw-part').value=`group:${group.id}`;status('Grupo criado. Transformações agora afetam todas as peças do grupo.');});
  $('#bfw-ungroup-parts').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model;const groupId=activeWeaponGroupId;model.groupSets=(model.groupSets||[]).filter(group=>groupId?group.id!==groupId:!group.parts.some(name=>selectedWeaponParts.has(name)));activeWeaponGroupId=null;save();refreshWeaponPartList();renderWeaponControls();renderWeapon();status('Grupo removido. As peças continuam no modelo.');});
  $('#bfw-copy-parts').addEventListener('click',()=>{const model=ensureWeapon(currentIndex()).model;weaponClipboard=[...selectedWeaponParts].map(name=>{const object=weaponModel?.getObjectByName(name),custom=model.added.find(item=>item.id===name);if(custom)return{name,custom:JSON.parse(JSON.stringify(custom))};if(object?.isMesh){const material=Array.isArray(object.material)?object.material.find(m=>m?.color):object.material;return{name,mesh:{source:name,parent:object.parent?.name||'weapon',x:object.position.x,y:object.position.y,z:object.position.z,rx:object.rotation.x,ry:object.rotation.y,rz:object.rotation.z,w:object.scale.x,h:object.scale.y,d:object.scale.z,color:material?.color?.getHex?.()}};}return{name,edit:JSON.parse(JSON.stringify(model.parts[name]||model.groups?.[name]||null))};});status(`${weaponClipboard.length} peça(s) copiada(s).`);});
  $('#bfw-paste-parts').addEventListener('click',()=>{if(!weaponClipboard.length){status('Nada para colar.');return;}const model=ensureWeapon(currentIndex()).model,pasted=[];for(const clip of weaponClipboard){if(clip.custom){const copy={...clip.custom,id:`${clip.custom.id}_copia_${Date.now().toString(36)}`,x:Number(clip.custom.x)||0};model.added.push(copy);pasted.push(copy.id);}else if(clip.mesh){const copy={...clip.mesh,id:`${clip.name}_copia_${Date.now().toString(36)}`,type:'meshClone',x:Number(clip.mesh.x)||0};model.added.push(copy);pasted.push(copy.id);}else if(clip.edit){for(const targetName of selectedWeaponParts)model.parts[targetName]=JSON.parse(JSON.stringify(clip.edit));}}save();createWeaponScene();if(pasted.length){selectedWeaponParts=new Set(pasted);selectedPart=pasted[0];}refreshWeaponPartList();renderWeaponControls();status('Colagem concluída.');});
  $('#bfw-reset-model').addEventListener('click',()=>{data.weapons[String(currentIndex())].model={parts:{},added:[],partNames:{},groupSets:[]};save();createWeaponScene();});
  function bindZoom(id, outId, apply) { const input=$(id), output=$(outId); input.addEventListener('input',()=>{const value=Number(input.value);output.textContent=value.toFixed(2)+'×';apply(value);}); }
  bindZoom('#bfw-weapon-zoom','#bfw-weapon-zoom-out',v=>{weaponDistance=v;renderWeapon();});
  function attachOrbit(host, onMove, onZoom) {
    let drag=null;
    host.addEventListener('pointerdown',e=>{root.focus?.({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};host.setPointerCapture?.(e.pointerId);});
    host.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;onMove(dx,dy);});
    const stop=()=>{drag=null;};host.addEventListener('pointerup',stop);host.addEventListener('pointercancel',stop);host.addEventListener('lostpointercapture',stop);
    host.addEventListener('wheel',e=>{e.preventDefault();onZoom(Math.exp(-e.deltaY*0.001));},{passive:false});
  }
  attachOrbit($('#bfw-weapon-stage'),(dx,dy)=>{weaponYaw+=dx*0.008;weaponPitch=Math.max(-1.2,Math.min(1.2,weaponPitch+dy*0.006));renderWeapon();},factor=>{weaponDistance=Math.max(.35,Math.min(4,weaponDistance*factor));$('#bfw-weapon-zoom').value=weaponDistance;$('#bfw-weapon-zoom-out').textContent=weaponDistance.toFixed(2)+'×';renderWeapon();});
  const weaponCanvas=weaponViewport.renderer.domElement;
  let weaponAxisDrag=null, weaponSuppressNextClick=false;
  weaponCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const targets=[...selectedWeaponParts].map(name=>weaponModel?.getObjectByName(name)).filter(o=>o&&isWorkshopVisible(o));
    weaponGizmo.update(targets,$('#bfw-axis-visible').checked);
    const drag=beginGizmoAxisDrag(THREE,event,weaponViewport,weaponGizmo,targets,weaponCanvas);
    if(!drag)return;
    root.focus?.({preventScroll:true});weaponAxisDrag=drag;weaponSuppressNextClick=true;weaponCanvas.setPointerCapture?.(event.pointerId);event.preventDefault();event.stopPropagation();
  },true);
  weaponCanvas.addEventListener('pointermove',event=>{
    if(!weaponAxisDrag||weaponAxisDrag.pointerId!==event.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const delta=updateGizmoAxisDrag(weaponAxisDrag,event,$('#bfw-shift-step').value);
    applyWeaponAxisDelta(weaponAxisDrag.axisIndex,delta,false,{shiftKey:event.shiftKey,ctrlKey:event.ctrlKey});
  },true);
  const finishWeaponAxisDrag=event=>{
    if(!weaponAxisDrag||weaponAxisDrag.pointerId!==event.pointerId)return;
    if(!weaponAxisDrag.moved){const step=Math.max(.001,Number($('#bfw-shift-step').value)||.1);applyWeaponAxisDelta(weaponAxisDrag.axisIndex,weaponTransformMode==='rotate'?step:weaponTransformMode==='scale'?step:step,false,{shiftKey:event.shiftKey,ctrlKey:event.ctrlKey});}
    weaponAxisDrag=null;save();renderWeaponControls();renderWeapon();event.preventDefault();event.stopPropagation();
  };
  weaponCanvas.addEventListener('pointerup',finishWeaponAxisDrag,true);
  weaponCanvas.addEventListener('pointercancel',finishWeaponAxisDrag,true);

  const weaponPicker=new THREE.Raycaster(),weaponPointer=new THREE.Vector2();
  $('#bfw-weapon-stage').addEventListener('click',event=>{
    if(weaponSuppressNextClick){weaponSuppressNextClick=false;return;}
    if(!weaponModel)return;const rect=weaponViewport.renderer.domElement.getBoundingClientRect();
    weaponPointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
    weaponPicker.setFromCamera(weaponPointer,weaponViewport.camera);
    const hit=weaponPicker.intersectObject(weaponModel,true).find(item=>item.object.name&&item.object.isMesh&&isWorkshopVisible(item.object));
    if(hit)selectWeaponPart(hit.object.name,!!(event.ctrlKey||event.metaKey));
  });

  // ───────────────────────────── Animation Studio ────────────────────────────
  const animViewport=makeViewport(THREE,$('#bfw-animation-stage'));
  let animModel=null, animController=null, animYaw=-0.58,animPitch=.22,animDistance=1,animFitDistance=.9,animPlay=false,animStart=0,animFrame=0,animPosition=0;
  const animRigCamera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
  const animGizmo=createSelectionGizmo(THREE,animViewport.scene);
  const muzzleMarker=new THREE.Mesh(new THREE.SphereGeometry(.035,12,8),new THREE.MeshBasicMaterial({color:0xff9b37,depthTest:false,depthWrite:false}));
  muzzleMarker.renderOrder=10020; muzzleMarker.frustumCulled=false; animViewport.scene.add(muzzleMarker);
  const aimMarker=new THREE.Group();
  const aimRing=new THREE.Mesh(new THREE.TorusGeometry(.085,.009,6,24),new THREE.MeshBasicMaterial({color:0x75e7ff,depthTest:false,depthWrite:false}));
  aimRing.renderOrder=10020; aimMarker.add(aimRing);
  const aimCrossH=new THREE.Mesh(new THREE.BoxGeometry(.22,.008,.008),new THREE.MeshBasicMaterial({color:0x75e7ff,depthTest:false,depthWrite:false}));
  const aimCrossV=new THREE.Mesh(new THREE.BoxGeometry(.008,.22,.008),new THREE.MeshBasicMaterial({color:0x75e7ff,depthTest:false,depthWrite:false}));
  aimCrossH.renderOrder=10020; aimCrossV.renderOrder=10020; aimMarker.add(aimCrossH,aimCrossV); animViewport.scene.add(aimMarker);
  const aimRayGeometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
  const aimRay=new THREE.Line(aimRayGeometry,new THREE.LineBasicMaterial({color:0x75e7ff,transparent:true,opacity:.65,depthTest:false,depthWrite:false}));
  aimRay.renderOrder=10019; animViewport.scene.add(aimRay);
  const animationName=()=>$('#bfw-action').value;
  function updateAnimWeaponLabel(){const option=$('#bfw-weapon').selectedOptions?.[0];$('#bfw-anim-weapon-label').textContent=option?.textContent||'Arma atual';}
  updateAnimWeaponLabel();
  const animParts=()=>[...$('#bfw-anim-part').selectedOptions].map(option=>option.value).filter(value=>value&&value!=='viewmodel');
  const animPart=()=>animParts()[0]||$('#bfw-anim-part').value||'weapon';
  function setAnimationPartSelection(names,allowEmpty=false){const select=$('#bfw-anim-part'),wanted=new Set(names.filter(Boolean));for(const option of select.options)option.selected=wanted.has(option.value);if(!allowEmpty&&!select.selectedOptions.length&&select.options.length)select.options[0].selected=true;}
  const actionEdit=()=>ensureWeapon(currentIndex()).animation;
  function updateAimMarkers(){
    if(!animModel||!animController)return;
    const showMuzzle=$('#bfw-show-muzzle').checked;
    const muzzle=animModel.getObjectByName('muzzle');
    muzzleMarker.visible=!!(showMuzzle&&muzzle);
    if(muzzleMarker.visible){animModel.updateMatrixWorld(true);muzzle.getWorldPosition(muzzleMarker.position);}
    const showAim=$('#bfw-show-aim-center').checked;
    aimMarker.visible=aimRay.visible=showAim;
    if(showAim){
      animRigCamera.updateMatrixWorld(true);
      const origin=animRigCamera.getWorldPosition(new THREE.Vector3());
      const direction=animRigCamera.getWorldDirection(new THREE.Vector3());
      const point=origin.clone().addScaledVector(direction,3.25);
      aimMarker.position.copy(point);
      aimMarker.quaternion.copy(animRigCamera.quaternion);
      aimRay.geometry.setFromPoints([origin,point]);
    }
  }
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
    animController.setAiming($('#bfw-show-aim-center').checked);
    setAnimationHands();
    animModel.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(animModel),size=bounds.getSize(new THREE.Vector3());
    animFitDistance=Math.max(size.x,size.y,size.z,.22)*1.65;
    buildAnimationPartSelect();ensureActionKeyframes(animationName());renderAnimationAt(animPosition);updateAnimCamera();renderAnim();
  }
  function setAnimationHands(){const show=$('#bfw-hands').checked;animModel?.traverse(obj=>{if(obj.name==='leftHand'||obj.name==='rightHand')obj.visible=show;});}
  function buildAnimationPartSelect(){
    const select=$('#bfw-anim-part');if(!select||!animModel)return;const current=animParts();if(!current.length&&select.value)current.push(select.value);select.multiple=true;select.size=4;select.title='Ctrl + clique para selecionar várias peças';select.innerHTML='';
    const seen=new Set(),model=ensureWeapon(currentIndex()).model,names=model.partNames||{},all=[];
    const rootOption=document.createElement('option');rootOption.value='viewmodel';rootOption.textContent='ARMA / CÂMERA';select.appendChild(rootOption);seen.add('viewmodel');
    animModel.traverse(obj=>{if(!obj.name||obj===animModel||seen.has(obj.name))return;if(obj.isMesh||['weapon','leftHand','rightHand','magazine','bolt','pump'].includes(obj.name)){seen.add(obj.name);all.push(obj);}});
    for(const group of model.groupSets||[]){const members=all.filter(obj=>group.parts.includes(obj.name));if(!members.length)continue;const optgroup=document.createElement('optgroup');optgroup.label=group.name;for(const obj of members){const option=document.createElement('option');option.value=obj.name;option.textContent=names[obj.name]||obj.name;optgroup.appendChild(option);}select.appendChild(optgroup);}
    const grouped=new Set((model.groupSets||[]).flatMap(group=>group.parts));const other=document.createElement('optgroup');other.label='OUTRAS PEÇAS';for(const obj of all){if(grouped.has(obj.name))continue;const option=document.createElement('option');option.value=obj.name;option.textContent=names[obj.name]||obj.name;other.appendChild(option);}if(other.children.length)select.appendChild(other);
    const valid=current.filter(name=>seen.has(name));setAnimationPartSelection(valid.length?valid:['weapon']);renderAnimationControls();
  }
  function trackKeys(){const action=animationName();return actionEdit().tracks[action] ||= {};}
  function partTrack(){const part=animPart();return trackKeys()[part] ||= {keys:[],baseKeys:[]};}
  function ensurePartBaseKeys(part, track=trackKeys()[part]) {
    if (!track) track = trackKeys()[part] = {keys:[],baseKeys:[]};
    track.keys ||= [];
    track.baseKeys ||= [];
    if (track.baseKeys.length || !animController) return track.baseKeys;
    const previous = animPosition;
    const duration = currentActionDuration();
    const base = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      animController.setAction(animationName(), t, duration);
      const pose = animController.samplePose(part);
      if (pose) base.push({t, pos:[...pose.pos], rot:[...pose.rot], scale:[...pose.scale]});
    }
    // Older hand-authored tracks stored offsets from the procedural pose.
    // Convert them to absolute keys before attaching a baseline so nothing jumps.
    if (base.length && track.keys.length) {
      for (const key of track.keys) {
        const original = {pos:[...(key.pos||[0,0,0])],rot:[...(key.rot||[0,0,0])],scale:[...(key.scale||[1,1,1])]};
        const pose = interpolatedKey(base, key.t);
        if (!pose) continue;
        key.pos = original.pos.map((value,i)=>value+pose.pos[i]);
        key.rot = original.rot.map((value,i)=>value+pose.rot[i]);
        key.scale = original.scale.map((value,i)=>value*pose.scale[i]);
      }
    }
    track.baseKeys = base;
    animController.setAction(animationName(), previous, duration);
    return track.baseKeys;
  }
  function ensureActionKeyframes(action=animationName(),force=false){
    if(!animController||!animModel)return false;
    const animation=actionEdit();animation.tracks ||= {};animation.tracks[action] ||= {};
    const tracks=animation.tracks[action];
    if(animation.bakedActions?.[action]&&!force)return false;
    const duration=Math.max(.1,Math.min(5,Number(animation.durations?.[action])||1));
    const times=Array.from({length:11},(_,i)=>i/10),parts=[];const seen=new Set();
    animModel.traverse(object=>{if(!object.name||(object===animModel&&object.name!=='viewmodel')||(!object.isMesh&&!object.isGroup)||seen.has(object.name))return;seen.add(object.name);parts.push(object.name);});
    const baked=force?{}:{...tracks};
    for(const part of parts){
      if(!force&&Array.isArray(tracks[part]?.keys)&&tracks[part].keys.length)continue;
      const keys=[];
      for(const t of times){animController.setAction(action,t,duration);const pose=animController.samplePose(part);if(pose)keys.push({t,pos:pose.pos,rot:pose.rot,scale:pose.scale});}
      if(keys.length<2)continue;
      const first=keys[0];
      const animated=keys.some(key=>['pos','rot','scale'].some(kind=>key[kind].some((value,index)=>Math.abs(value-first[kind][index])>.0005)));
      if(animated)baked[part]={keys:JSON.parse(JSON.stringify(keys)),baseKeys:JSON.parse(JSON.stringify(keys))};
    }
    animation.tracks[action]=baked;
    animation.bakedActions ||= {};animation.bakedActions[action]=true;
    animController.setAction(animationName(),animPosition,currentActionDuration());
    if(action===animationName()){renderAnimationControls();renderAnimationAt(animPosition);}
    save();
    return true;
  }
  let timelineZoom = 1;
  let timelineDrag = null;
  const timelineHost = $('#bfw-timeline-dots');
  const timelineTimeAt = (lane, clientX) => {
    const rect = lane.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  };
  function updateTimelinePlayhead() {
    if (!timelineHost) return;
    const percent = `${Math.max(0, Math.min(1, animPosition)) * 100}%`;
    timelineHost.querySelectorAll('.bfw-tl-playhead').forEach(line => { line.style.left = percent; });
    timelineHost.querySelectorAll('.bfw-tl-key').forEach(dot => {
      const id = `${dot.dataset.part}|${dot.dataset.time}`;
      dot.classList.toggle('selected', selectedAnimKeys.has(id));
      dot.classList.toggle('active', dot.dataset.part === animPart() && Math.abs(Number(dot.dataset.time) - animPosition) < 0.003);
    });
  }
  function createAnimationKey(part, time) {
    const clamped = Math.max(0, Math.min(1, Number(time) || 0));
    const tracks = trackKeys();
    tracks[part] ||= { keys: [], baseKeys: [] };
    const track = tracks[part];
    track.keys ||= [];
    ensurePartBaseKeys(part, track);
    let key = track.keys.find(item => Math.abs(item.t - clamped) < 0.002);
    if (!key) {
      animController.setAction(animationName(), clamped, currentActionDuration());
      const base = interpolatedKey(track.baseKeys, clamped) || animController.samplePose(part) || { pos: [0, 0, 0], rot: [0, 0, 0], scale: [1, 1, 1] };
      key = { t: clamped, pos: [...(base.pos || [0, 0, 0])], rot: [...(base.rot || [0, 0, 0])], scale: [...(base.scale || [1, 1, 1])], easing: $('#bfw-easing').value || 'linear' };
      track.keys.push(key);
      track.keys.sort((a, b) => a.t - b.t);
    }
    setAnimationPartSelection([part]);
    selectedAnimKeyTime = key.t;
    selectedAnimKeys.clear();
    selectedAnimKeys.add(`${part}|${key.t}`);
    animPosition = key.t;
    $('#bfw-time').value = key.t;
    save();
    renderAnimationControls();
    renderAnimationAt(key.t);
    renderTimelineDots();
    return key;
  }
  function renderTimelineDots() {
    const host = timelineHost;
    if (!host) return;
    host.innerHTML = '';
    const tracks = trackKeys();
    const duration = currentActionDuration();
    const laneWidth = Math.max(640, Math.round(duration * 150 * timelineZoom));
    const availableParts = [];
    const seenParts = new Set();
    if (animModel) animModel.traverse(object => {
      if (!object.name || seenParts.has(object.name)) return;
      if (object === animModel || object.isMesh || ['weapon', 'leftHand', 'rightHand', 'magazine', 'bolt', 'pump'].includes(object.name)) {
        seenParts.add(object.name);
        availableParts.push(object.name);
      }
    });
    for (const [part, track] of Object.entries(tracks)) if (Array.isArray(track?.keys) && track.keys.length && !seenParts.has(part)) {
      seenParts.add(part); availableParts.push(part);
    }
    const trackEntries = availableParts.map(part => [part, tracks[part] || { keys: [] }]);
    if (!trackEntries.length) {
      host.innerHTML = '<div class="bfw-tl-empty">Nenhuma peça para animar nesta arma.</div>';
      return;
    }
    const rulerRow = document.createElement('div');
    rulerRow.className = 'bfw-tl-ruler-row';
    const nameHead = document.createElement('div');
    nameHead.className = 'bfw-tl-name';
    nameHead.textContent = 'PEÇAS / TRILHAS';
    rulerRow.appendChild(nameHead);
    const ruler = document.createElement('div');
    ruler.className = 'bfw-tl-ruler';
    ruler.style.width = `${laneWidth}px`;
    const tickCount = Math.max(4, Math.min(20, Math.ceil(duration * 2)));
    for (let i = 0; i <= tickCount; i++) {
      const time = i / tickCount;
      const tick = document.createElement('div');
      tick.className = 'bfw-tl-tick';
      tick.style.left = `${time * 100}%`;
      tick.textContent = `${(duration * time).toFixed(1)}s`;
      ruler.appendChild(tick);
    }
    ruler.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const t = timelineTimeAt(ruler, event.clientX);
      animPlay = false; cancelAnimationFrame(animFrame);
      animPosition = t; $('#bfw-time').value = t;
      selectedAnimKeyTime = null; selectedAnimKeys.clear();
      renderAnimationControls(); renderAnimationAt(t);
    });
    rulerRow.appendChild(ruler);
    host.appendChild(rulerRow);

    for (const [part, track] of trackEntries) {
      const row = document.createElement('div');
      row.className = 'bfw-tl-track-row';
      const label = document.createElement('div');
      label.className = 'bfw-tl-track-name';
      label.textContent = ensureWeapon(currentIndex()).model.partNames?.[part] || part;
      label.title = `${part} · clique para selecionar`;
      label.addEventListener('click', event => {
        const current=new Set(animParts());
        if(event.ctrlKey||event.metaKey){if(current.has(part))current.delete(part);else current.add(part);setAnimationPartSelection([...current]);}
        else setAnimationPartSelection([part]);
        selectedAnimKeyTime=null;selectedAnimKeys.clear();renderAnimationControls();renderAnimationAt(animPosition);
      });
      row.appendChild(label);
      const lane = document.createElement('div');
      lane.className = 'bfw-tl-lane';
      lane.style.width = `${laneWidth}px`;
      lane.dataset.part = part;
      const playhead = document.createElement('div');
      playhead.className = 'bfw-tl-playhead';
      playhead.style.left = `${animPosition * 100}%`;
      lane.appendChild(playhead);
      for (const key of [...track.keys].sort((a, b) => a.t - b.t)) {
        const keyId = `${part}|${key.t}`;
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'bfw-tl-key';
        dot.dataset.part = part;
        dot.dataset.time = String(key.t);
        dot._keyRef = key;
        dot.style.left = `${Math.max(0, Math.min(1, key.t)) * 100}%`;
        dot.title = `${ensureWeapon(currentIndex()).model.partNames?.[part] || part} · ${(key.t * duration).toFixed(2)}s · arraste para mover`;
        dot.classList.toggle('selected', selectedAnimKeys.has(keyId));
        dot.classList.toggle('active', part === animPart() && Math.abs(key.t - animPosition) < 0.003);
        dot.addEventListener('pointerdown', event => {
          if (event.button !== 0) return;
          event.preventDefault(); event.stopPropagation();
          animPlay = false; cancelAnimationFrame(animFrame);
          if (event.ctrlKey || event.metaKey) {
            if (selectedAnimKeys.has(keyId)) selectedAnimKeys.delete(keyId);
            else selectedAnimKeys.add(keyId);
            if (!selectedAnimKeys.size) { selectedAnimKeyTime = null; }
          } else if (!selectedAnimKeys.has(keyId)) {
            selectedAnimKeys.clear(); selectedAnimKeys.add(keyId);
          }
          const chosen = selectedAnimKeys.size ? [...selectedAnimKeys] : [keyId];
          const refs = [];
          for (const id of chosen) {
            const split = id.lastIndexOf('|'); const pName = id.slice(0, split); const t = Number(id.slice(split + 1));
            const found = trackKeysFor(pName).find(item => Math.abs(item.t - t) < 0.002);
            if (found) refs.push({ part: pName, key: found, startT: found.t });
          }
          timelineDrag = { pointerId: event.pointerId, part, lane, startX: event.clientX, refs, moved: false, primary: key };
          dot.setPointerCapture?.(event.pointerId);
          $('#bfw-anim-part').value = part;
          selectedAnimKeyTime = key.t;
          animPosition = key.t; $('#bfw-time').value = key.t;
          renderAnimationControls(false); renderAnimationAt(animPosition);
        });
        lane.appendChild(dot);
      }
      lane.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target !== lane) return;
        const t = timelineTimeAt(lane, event.clientX);
        animPlay = false; cancelAnimationFrame(animFrame);
        createAnimationKey(part, t);
      });
      row.appendChild(lane);
      host.appendChild(row);
    }
    host.onpointermove = event => {
      if (!timelineDrag || timelineDrag.pointerId !== event.pointerId) return;
      const rect = timelineDrag.lane.getBoundingClientRect();
      const delta = (event.clientX - timelineDrag.startX) / Math.max(1, rect.width);
      if (Math.abs(delta) < 0.0003) return;
      timelineDrag.moved = true;
      for (const ref of timelineDrag.refs) ref.key.t = Math.max(0, Math.min(1, ref.startT + delta));
      for (const [, track] of Object.entries(trackKeys())) track.keys?.sort((a, b) => a.t - b.t);
      animPosition = Math.max(0, Math.min(1, timelineDrag.primary.t));
      $('#bfw-time').value = animPosition;
      updateTimelinePlayhead();
      host.querySelectorAll('.bfw-tl-key').forEach(dot => {
        if (timelineDrag.refs.some(item => item.part === dot.dataset.part && item.key === dot._keyRef)) {
          dot.style.left = `${dot._keyRef.t * 100}%`;
          dot.dataset.time = String(dot._keyRef.t);
        }
      });
      renderAnimationAt(animPosition);
    };
    host.onpointerup = event => {
      if (!timelineDrag || timelineDrag.pointerId !== event.pointerId) return;
      const moved = timelineDrag.moved;
      const primary = timelineDrag.primary;
      if (moved) {
        selectedAnimKeys.clear();
        for (const ref of timelineDrag.refs) selectedAnimKeys.add(`${ref.part}|${ref.key.t}`);
        selectedAnimKeyTime = primary.t;
        animPosition = primary.t; $('#bfw-time').value = animPosition;
        // Merge coincident keys deterministically so interpolation never sees zero-length duplicates.
        for (const [, track] of Object.entries(trackKeys())) {
          const unique = [];
          for (const key of [...(track.keys || [])].sort((a, b) => a.t - b.t)) {
            const previous = unique[unique.length - 1];
            if (previous && Math.abs(previous.t - key.t) < 0.001) Object.assign(previous, key);
            else unique.push(key);
          }
          track.keys = unique;
        }
        save();
      }
      timelineDrag = null;
      renderAnimationControls(); renderAnimationAt(animPosition); renderTimelineDots();
    };
    host.onpointercancel = host.onpointerup;
  }
  function trackKeysFor(part) { return trackKeys()[part]?.keys || []; }

  function renderAnimationAt(time){
    if(!animModel||!animController)return;
    animPosition=Math.max(0,Math.min(1,time));
    animController.setAction(animationName(),animPosition,currentActionDuration());
    const tracks=trackKeys();
    for(const [part,track] of Object.entries(tracks)){
      const obj=animModel.getObjectByName(part);if(!obj)continue;
      const value=interpolatedKey(track.keys,animPosition);if(!value)continue;
      const baseValue=Array.isArray(track.baseKeys)?interpolatedKey(track.baseKeys,animPosition):null;
      const position=baseValue?value.pos.map((v,i)=>v-baseValue.pos[i]):value.pos;
      const rotation=baseValue?value.rot.map((v,i)=>v-baseValue.rot[i]):value.rot;
      const scale=baseValue?value.scale.map((v,i)=>v/Math.max(.0001,baseValue.scale[i])):value.scale;
      obj.position.add(new THREE.Vector3(...position));
      obj.rotation.x+=rotation[0];obj.rotation.y+=rotation[1];obj.rotation.z+=rotation[2];
      obj.scale.multiply(new THREE.Vector3(...scale));
    }
    if(!animPlay){const keys=tracks[animPart()]?.keys||[];const selectedCount=selectedAnimKeys.size||((selectedAnimKeyTime!=null)?1:0);$('#bfw-key-list').textContent=keys.length?`${keys.length} quadro(s) nesta peça · ${selectedCount} selecionado(s)`:'Nenhum quadro nesta peça. Clique na faixa da peça para adicionar.';}
    updateTimelinePlayhead();
    const selectedAnimObjects=animParts().map(name=>animModel.getObjectByName(name)).filter(Boolean);animGizmo.update(selectedAnimObjects,$('#bfw-anim-axis-visible').checked);
    renderAnim();
  }
  const animTarget=new THREE.Vector3(.28,-.27,.35);
  function updateAnimCamera(){const dist=animFitDistance/animDistance,cp=Math.cos(animPitch);animViewport.camera.position.set(animTarget.x+Math.sin(animYaw)*cp*dist,animTarget.y+Math.sin(animPitch)*dist,animTarget.z+Math.cos(animYaw)*cp*dist);animViewport.camera.lookAt(animTarget);}
  function renderAnim(){if(animModel){updateAnimCamera();animGizmo.update(animParts().map(name=>animModel.getObjectByName(name)).filter(Boolean),$('#bfw-anim-axis-visible').checked);updateAimMarkers();animViewport.renderer.render(animViewport.scene,animViewport.camera);}}
  let selectedAnimKeyTime=null;const selectedAnimKeys=new Set();let draggedAnimKey=null;
  function ensureAnimationKeyAtPlayhead(){
    const track=partTrack();
    ensurePartBaseKeys(animPart(),track);
    const keys=track.keys;
    let key=selectedAnimKeyTime==null?null:keys.find(item=>Math.abs(item.t-selectedAnimKeyTime)<.002);
    if(!key)key=keys.find(item=>Math.abs(item.t-animPosition)<.015);
    if(!key){const base=interpolatedKey(track.baseKeys,animPosition);key={t:animPosition,pos:[...(base?.pos||[0,0,0])],rot:[...(base?.rot||[0,0,0])],scale:[...(base?.scale||[1,1,1])]};keys.push(key);keys.sort((a,b)=>a.t-b.t);}
    selectedAnimKeyTime=key.t;return key;
  }
  function applyAnimationAxisDelta(axisIndex,delta,persist=false){
    if(Math.abs(delta)<1e-8)return;
    const parts=animParts().length?animParts():[animPart()];let firstKey=null;
    for(const part of parts){
      const track=trackKeys()[part] ||= {keys:[],baseKeys:[]};ensurePartBaseKeys(part,track);
      let key=track.keys.find(item=>Math.abs(item.t-animPosition)<.015);
      if(!key){const base=interpolatedKey(track.baseKeys,animPosition)||animController.samplePose(part)||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};key={t:animPosition,pos:[...base.pos],rot:[...base.rot],scale:[...base.scale]};track.keys.push(key);track.keys.sort((a,b)=>a.t-b.t);}
      const target=animModel?.getObjectByName(part);const localDelta=new THREE.Vector3(axisIndex===0?delta:0,axisIndex===1?delta:0,axisIndex===2?delta:0);
      if(target?.parent)localDelta.applyQuaternion(target.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
      const values=localDelta.toArray();for(let i=0;i<3;i++)key.pos[i]=(Number(key.pos[i])||0)+values[i];if(!firstKey)firstKey=key;
    }
    if(firstKey){selectedAnimKeyTime=firstKey.t;animPosition=firstKey.t;$('#bfw-time').value=firstKey.t;}
    renderAnimationAt(animPosition);renderTimelineDots();if(persist)save();
  }

  function renderAnimationControls(refreshTimeline = true){
    const box=$('#bfw-animation-controls');if(!box)return;box.innerHTML='';const keys=partTrack().keys;let key=selectedAnimKeyTime==null?null:keys.find(k=>Math.abs(k.t-selectedAnimKeyTime)<.002);if(!key)key=keys.find(k=>Math.abs(k.t-animPosition)<.015);const value=key||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};$('#bfw-easing').value=key?.easing||'linear';
    const specs=[['POSIÇÃO X','pos',0,-1.5,1.5],['POSIÇÃO Y','pos',1,-1.5,1.5],['POSIÇÃO Z','pos',2,-1.5,1.5],['ROTAÇÃO X','rot',0,-3.14,3.14],['ROTAÇÃO Y','rot',1,-3.14,3.14],['ROTAÇÃO Z','rot',2,-3.14,3.14],['ESCALA X','scale',0,.2,2.5],['ESCALA Y','scale',1,.2,2.5],['ESCALA Z','scale',2,.2,2.5]];
    if(key){const field=document.createElement('div');field.className='bfw-field';const head=document.createElement('label');head.textContent='TEMPO DO QUADRO';const out=document.createElement('output');out.textContent=Number(key.t).toFixed(2)+'s';head.appendChild(out);const input=document.createElement('input');input.type='range';input.min=0;input.max=1;input.step=.01;input.value=key.t;input.addEventListener('input',()=>{key.t=Number(input.value);selectedAnimKeyTime=key.t;selectedAnimKeys.clear();selectedAnimKeys.add(`${animPart()}|${key.t}`);animPosition=key.t;$('#bfw-time').value=key.t;out.textContent=key.t.toFixed(2)+'s';keys.sort((a,b)=>a.t-b.t);save();renderAnimationAt(animPosition);renderTimelineDots();});field.append(head,input);box.appendChild(field);}
    for(const [label,kind,index,min,max] of specs){const field=document.createElement('div');field.className='bfw-field';const head=document.createElement('label');head.textContent=label;const out=document.createElement('output');out.textContent=Number(value[kind][index]).toFixed(2);head.appendChild(out);const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=.01;input.value=value[kind][index];input.addEventListener('input',()=>{out.textContent=Number(input.value).toFixed(2);const parts=animParts().length?animParts():[animPart()];for(const part of parts){const track=trackKeys()[part] ||= {keys:[],baseKeys:[]};ensurePartBaseKeys(part,track);let targetKey=track.keys.find(item=>Math.abs(item.t-animPosition)<.015);if(!targetKey){const base=interpolatedKey(track.baseKeys,animPosition)||animController.samplePose(part);targetKey={t:animPosition,pos:[...(base?.pos||[0,0,0])],rot:[...(base?.rot||[0,0,0])],scale:[...(base?.scale||[1,1,1])]};track.keys.push(targetKey);}targetKey[kind][index]=Number(input.value);track.keys.sort((a,b)=>a.t-b.t);}selectedAnimKeyTime=animPosition;save();renderAnimationAt(animPosition);renderTimelineDots();});field.append(head,input);box.appendChild(field);}
    if (refreshTimeline) renderTimelineDots();
  }
  function previewAnimation(){animPlay=true;const duration=currentActionDuration();animStart=performance.now()-animPosition*duration*1000;cancelAnimationFrame(animFrame);const tick=now=>{if(!animPlay)return;const t=Math.min(1,(now-animStart)/(duration*1000));$('#bfw-time').value=t;animPosition=t;renderAnimationAt(t);if(t>=1){animPlay=false;return;}animFrame=requestAnimationFrame(tick);};animFrame=requestAnimationFrame(tick);}
  $('#bfw-hands').addEventListener('change',()=>{setAnimationHands();renderAnim();});
  $('#bfw-anim-axis-visible').addEventListener('change',()=>{animGizmo.update(animParts().map(name=>animModel?.getObjectByName(name)).filter(Boolean),$('#bfw-anim-axis-visible').checked);renderAnim();});
  $('#bfw-show-muzzle').addEventListener('change',()=>{updateAimMarkers();renderAnim();});
  $('#bfw-show-aim-center').addEventListener('change',()=>{animController?.setAiming($('#bfw-show-aim-center').checked);renderAnimationAt(animPosition);updateAimMarkers();renderAnim();});
  $('#bfw-action').addEventListener('change',()=>{selectedAnimKeyTime=null;selectedAnimKeys.clear();animPosition=0;$('#bfw-time').value=0;$('#bfw-action-duration').value=currentActionDuration();ensureActionKeyframes(animationName());renderAnimationControls();renderAnimationAt(0);});
  $('#bfw-action-duration').addEventListener('change',()=>{const value=Math.max(.1,Math.min(5,Number($('#bfw-action-duration').value)||1));actionEdit().durations ||= {};actionEdit().durations[animationName()]=value;$('#bfw-action-duration').value=value;save();renderTimelineDots();});
  $('#bfw-anim-part').addEventListener('change',()=>{selectedAnimKeyTime=null;renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-anim-select-all').addEventListener('click',()=>{setAnimationPartSelection([...$('#bfw-anim-part').options].map(option=>option.value).filter(value=>value&&value!=='viewmodel'));selectedAnimKeyTime=null;renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-anim-select-none').addEventListener('click',()=>{setAnimationPartSelection([],true);selectedAnimKeyTime=null;renderAnimationControls();renderAnimationAt(animPosition);});
  const animCanvas=animViewport.renderer.domElement;
  let animAxisDrag=null, animSuppressNextClick=false;
  animCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const targets=animParts().map(name=>animModel?.getObjectByName(name)).filter(Boolean);
    animGizmo.update(targets,$('#bfw-anim-axis-visible').checked);
    const drag=beginGizmoAxisDrag(THREE,event,animViewport,animGizmo,targets,animCanvas);
    if(!drag)return;
    animAxisDrag=drag;animSuppressNextClick=true;animCanvas.setPointerCapture?.(event.pointerId);event.preventDefault();event.stopPropagation();
  },true);
  animCanvas.addEventListener('pointermove',event=>{
    if(!animAxisDrag||animAxisDrag.pointerId!==event.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const delta=updateGizmoAxisDrag(animAxisDrag,event,$('#bfw-shift-step').value);
    applyAnimationAxisDelta(animAxisDrag.axisIndex,delta,false);
  },true);
  const finishAnimAxisDrag=event=>{
    if(!animAxisDrag||animAxisDrag.pointerId!==event.pointerId)return;
    if(!animAxisDrag.moved){const step=Math.max(.001,Number($('#bfw-shift-step').value)||.1);applyAnimationAxisDelta(animAxisDrag.axisIndex,step,false);}
    animAxisDrag=null;save();renderAnimationControls();event.preventDefault();event.stopPropagation();
  };
  animCanvas.addEventListener('pointerup',finishAnimAxisDrag,true);
  animCanvas.addEventListener('pointercancel',finishAnimAxisDrag,true);

  const animPicker=new THREE.Raycaster(),animPointer=new THREE.Vector2();
  $('#bfw-animation-stage').addEventListener('click',event=>{if(animSuppressNextClick){animSuppressNextClick=false;return;}if(!animModel)return;const rect=animViewport.renderer.domElement.getBoundingClientRect();animPointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);animPicker.setFromCamera(animPointer,animViewport.camera);const hit=animPicker.intersectObject(animModel,true).find(item=>item.object.name&&item.object.isMesh);if(hit){const current=new Set(animParts());if(event.ctrlKey||event.metaKey){if(current.has(hit.object.name))current.delete(hit.object.name);else current.add(hit.object.name);setAnimationPartSelection([...current]);}else setAnimationPartSelection([hit.object.name]);selectedAnimKeyTime=null;renderAnimationControls();renderAnimationAt(animPosition);}});
  $('#bfw-time').addEventListener('input',()=>{animPlay=false;cancelAnimationFrame(animFrame);animPosition=Number($('#bfw-time').value);const current=partTrack().keys.find(k=>Math.abs(k.t-animPosition)<.015);selectedAnimKeyTime=current?.t??null;renderAnimationControls();renderAnimationAt(animPosition);});
  $('#bfw-timeline-zoom').addEventListener('input',()=>{timelineZoom=Number($('#bfw-timeline-zoom').value)||1;$('#bfw-timeline-zoom-out').textContent=`${timelineZoom.toFixed(1)}×`;renderTimelineDots();});
  $('#bfw-play-animation').addEventListener('click',previewAnimation);
  $('#bfw-stop-animation').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);renderAnimationAt(animPosition);});
  $('#bfw-add-key').addEventListener('click',()=>{const parts=animParts().length?animParts():[animPart()];for(const part of parts)createAnimationKey(part,animPosition);setAnimationPartSelection(parts);});
  $('#bfw-delete-key').addEventListener('click',()=>{const target=selectedAnimKeyTime??animPosition;if(selectedAnimKeys.size){for(const [part,track] of Object.entries(trackKeys()))track.keys=(track.keys||[]).filter(k=>!selectedAnimKeys.has(`${part}|${k.t}`));selectedAnimKeys.clear();}else{const track=partTrack();track.keys=track.keys.filter(k=>Math.abs(k.t-target)>.002);}selectedAnimKeyTime=null;save();renderAnimationControls();renderAnimationAt(animPosition);});
  function jumpAnimationKey(direction){const keys=[...partTrack().keys].sort((a,b)=>a.t-b.t);if(!keys.length)return;const current=selectedAnimKeyTime??animPosition;const next=direction>0?keys.find(k=>k.t>current+.002):[...keys].reverse().find(k=>k.t<current-.002);const key=next||(direction>0?keys[keys.length-1]:keys[0]);selectedAnimKeyTime=key.t;animPosition=key.t;$('#bfw-time').value=key.t;renderAnimationControls();renderAnimationAt(key.t);}
  $('#bfw-prev-key').addEventListener('click',()=>jumpAnimationKey(-1));$('#bfw-next-key').addEventListener('click',()=>jumpAnimationKey(1));
  $('#bfw-duplicate-key').addEventListener('click',()=>{const keys=partTrack().keys;const selected=keys.find(k=>Math.abs(k.t-(selectedAnimKeyTime??animPosition))<.015);const source=selected||interpolatedKey(keys,animPosition);if(!source)return;const sourceTime=selected?selected.t:animPosition;const time=Math.min(1,Math.max(0,sourceTime+.05));const copy={t:time,pos:[...source.pos],rot:[...source.rot],scale:[...source.scale]};const existing=keys.findIndex(k=>Math.abs(k.t-time)<.002);if(existing>=0)keys[existing]=copy;else keys.push(copy);keys.sort((a,b)=>a.t-b.t);selectedAnimKeyTime=time;animPosition=time;$('#bfw-time').value=time;save();renderAnimationControls();renderAnimationAt(time);});
  $('#bfw-reset-key').addEventListener('click',()=>{const track=partTrack(),key=track.keys.find(k=>Math.abs(k.t-(selectedAnimKeyTime??animPosition))<.015);if(!key)return;const base=interpolatedKey(track.baseKeys,key.t);if(base){key.pos=[...base.pos];key.rot=[...base.rot];key.scale=[...base.scale];}else{key.pos=[0,0,0];key.rot=[0,0,0];key.scale=[1,1,1];}selectedAnimKeyTime=key.t;save();renderAnimationControls();renderAnimationAt(key.t);});

  $('#bfw-default-pose').addEventListener('click',()=>{const track=partTrack();ensurePartBaseKeys(animPart(),track);const base=interpolatedKey(track.baseKeys,0)||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};const key={t:0,pos:[...base.pos],rot:[...base.rot],scale:[...base.scale]};const index=track.keys.findIndex(k=>Math.abs(k.t)<.002);if(index>=0)track.keys[index]=key;else track.keys.push(key);track.keys.sort((a,b)=>a.t-b.t);selectedAnimKeyTime=0;selectedAnimKeys.clear();selectedAnimKeys.add(`${animPart()}|0`);animPosition=0;$('#bfw-time').value=0;save();renderAnimationControls();renderAnimationAt(0);});
  $('#bfw-smooth-keys').addEventListener('click',()=>{let count=0;for(const [part,track] of Object.entries(trackKeys()))for(const key of track.keys||[])if(selectedAnimKeys.has(`${part}|${key.t}`)||(!selectedAnimKeys.size&&part===animPart())){key.easing='smooth';count++;}save();renderTimelineDots();status(`${count} quadro(s) suavizado(s).`);});
  $('#bfw-easing').addEventListener('change',()=>{const keys=partTrack().keys;const key=keys.find(k=>Math.abs(k.t-(selectedAnimKeyTime??animPosition))<.015);if(key){key.easing=$('#bfw-easing').value;save();renderAnimationAt(animPosition);}});
  $('#bfw-copy-keys').addEventListener('click',()=>{animationClipboard=[];for(const [part,track] of Object.entries(trackKeys()))for(const key of track.keys||[])if(selectedAnimKeys.has(`${part}|${key.t}`)||(!selectedAnimKeys.size&&part===animPart()&&Math.abs(key.t-(selectedAnimKeyTime??animPosition))<.015))animationClipboard.push({part,key:JSON.parse(JSON.stringify(key))});status(animationClipboard.length?`${animationClipboard.length} quadro(s) copiado(s).`:'Selecione quadros com Ctrl+clique primeiro.');});
  $('#bfw-paste-keys').addEventListener('click',()=>{if(!animationClipboard.length)return;const tracks=trackKeys();const firstTime=Math.min(...animationClipboard.map(entry=>entry.key.t));const offset=animPosition-firstTime;for(const entry of animationClipboard){const part=entry.part;tracks[part] ||= {keys:[],baseKeys:[]};ensurePartBaseKeys(part,tracks[part]);const copy=JSON.parse(JSON.stringify(entry.key));copy.t=Math.min(1,Math.max(0,copy.t+offset));const index=tracks[part].keys.findIndex(k=>Math.abs(k.t-copy.t)<.002);if(index>=0)tracks[part].keys[index]=copy;else tracks[part].keys.push(copy);tracks[part].keys.sort((a,b)=>a.t-b.t);}selectedAnimKeys.clear();for(const entry of animationClipboard)selectedAnimKeys.add(`${entry.part}|${Math.min(1,Math.max(0,entry.key.t+offset))}`);selectedAnimKeyTime=animPosition;save();renderTimelineDots();renderAnimationControls();renderAnimationAt(animPosition);status(`${animationClipboard.length} quadro(s) colado(s) no playhead.`);});
  $('#bfw-bake-animation').addEventListener('click',()=>{const ok=ensureActionKeyframes(animationName(),true);status(ok?'Movimento procedural extraído novamente em quadros editáveis.':'Não foi possível extrair a animação.');});
  bindZoom('#bfw-anim-zoom','#bfw-anim-zoom-out',v=>{animDistance=v;renderAnim();});
  attachOrbit($('#bfw-animation-stage'),(dx,dy)=>{animYaw+=dx*.008;animPitch=Math.max(-1.1,Math.min(1.1,animPitch+dy*.006));renderAnim();},factor=>{animDistance=Math.max(.35,Math.min(4,animDistance*factor));$('#bfw-anim-zoom').value=animDistance;$('#bfw-anim-zoom-out').textContent=animDistance.toFixed(2)+'×';renderAnim();});

  // ───────────────────────────── Map Studio ──────────────────────────────────
  const mapViewport=makeViewport(THREE,$('#bfw-map-stage'),{perspective:false,map:true});
  const mapPerspectiveCamera=new THREE.PerspectiveCamera(48,1,.1,100000);
  const mapOrthographicCamera=new THREE.OrthographicCamera(-220,220,220,-220,.1,100000);
  let mapBase=null,mapProps=new THREE.Group(),mapBaseCache=new Map(),mapTool='select',mapSelected=-1,mapSelectedSet=new Set(),mapBaseSelected=null,map3D=false,mapYaw=.78,mapPitch=.55,mapDistance=1,mapDrag=null;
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
      else if(mode==='custom'){mapBase=new THREE.Group();mapBase.name=data.maps[key]?.name||'Novo mapa';const floor=new THREE.Mesh(new THREE.BoxGeometry(200,1,200),new THREE.MeshStandardMaterial({color:0x858b8e,roughness:.96,metalness:0}));floor.name='Baseplate cinza';floor.position.set(0,-.5,0);floor.receiveShadow=true;floor.castShadow=false;mapBase.add(floor);mapBase.userData.logicMarkers=[];mapBaseCache.set(key,mapBase);}
      else { mapBase=getMapPreviewGroup?.(mode,id) || null; if(mapBase)mapBaseCache.set(key,mapBase); }
    } catch(error){ console.warn('Workshop map preview:',error); }
    if(!mapBase){mapBase=new THREE.Group();const floor=new THREE.Mesh(new THREE.BoxGeometry(400,.25,400),new THREE.MeshStandardMaterial({color:0x39454a}));floor.position.y=-.18;mapBase.add(floor);}
    let baseIndex=0;
    mapBase.traverse(object=>{if(object.isMesh){object.castShadow=false;object.receiveShadow=false;const id=`base_${baseIndex++}`;object.userData.workshopMapId=id;if(!object.userData.workshopBaseTransform)object.userData.workshopBaseTransform={pos:object.position.clone(),rot:object.rotation.clone(),scale:object.scale.clone(),visible:object.visible};const base=object.userData.workshopBaseTransform;object.position.copy(base.pos);object.rotation.copy(base.rot);object.scale.copy(base.scale);object.visible=(base.visible!==false)&&!mapRecord().hiddenBase.includes(id);const edit=mapRecord().baseEdits[id];if(edit){const pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1];object.position.set(base.pos.x+(pos[0]||0),base.pos.y+(pos[1]||0),base.pos.z+(pos[2]||0));object.rotation.set(base.rot.x+(rot[0]||0),base.rot.y+(rot[1]||0),base.rot.z+(rot[2]||0));object.scale.set(base.scale.x*(scale[0]||1),base.scale.y*(scale[1]||1),base.scale.z*(scale[2]||1));}}});
    mapBase.updateMatrixWorld(true);
    const mapBounds = new THREE.Box3().setFromObject(mapBase);
    if (!mapBounds.isEmpty()) {
      const mapSize = mapBounds.getSize(new THREE.Vector3());
      const mapCenter = mapBounds.getCenter(new THREE.Vector3());
      mapTarget.set(mapCenter.x, 0, mapCenter.z);
      mapFitHalf = Math.max(24, mapSize.x * 0.58, mapSize.z * 0.58);
      mapEditRange = Math.max(220, mapFitHalf * 1.5);
    } else { mapTarget.set(0,0,0); mapFitHalf=220; mapEditRange=330; }
    const record=mapRecord();
    if(record.defaultMarkersVersion!==2){record.props=record.props.filter(item=>!item.isDefault);
      const specs=mapBase?.userData?.logicMarkers||[];
      for(const marker of specs){if(record.props.some(item=>item.isDefault&&item.name===marker.name))continue;record.props.push({...marker,logic:true,isDefault:true,w:marker.w||1,h:marker.h||1,d:marker.d||1,rotation:marker.rotation||0});}
      record.defaultMarkersInitialized=true;record.defaultMarkersVersion=2;record.logic=record.props.filter(item=>item.logic||MAP_LOGIC_TYPES.has(item.type));save();
    }
    mapViewport.scene.add(mapBase);
    mapViewport.scene.add(mapProps);
    updateMapGrid();
    mapSelected=-1;mapSelectedSet.clear();mapBaseSelected=null;mapGizmo.clear();renderMapProps();renderMapControls();updateMapCamera();renderMap();
  }
  function makeMapProp(item,index){
    const type=item.type||'cube';let geometry;const w=Math.max(.2,Number(item.w)||2),h=Math.max(.2,Number(item.h)||2),d=Math.max(.2,Number(item.d)||2);
    const logic=['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch','ammo-station','objective'].includes(type);
    if(logic) geometry=new THREE.SphereGeometry(0.48,12,8);
    else geometry=createWorkshopGeometry(THREE,type,w,h,d,item.segments);
    const palette={crate:0x8a6748,wall:0x78858c,cover:0x466777,platform:0x858b82,cube:0x8b9499,cylinder:0x8b9499,sphere:0x8b9499,triangle:0x8b9499,rightTriangle:0x8b9499,hollowCube:0x8b9499,hollowCylinder:0x8b9499,cone:0x8b9499,pyramid:0x8b9499,torus:0x8b9499,wedge:0x8b9499,equilateralTriangle:0x8b9499,scaleneTriangle:0x8b9499,trapezoid:0x8b9499,hexagon:0x8b9499,pentagon:0x8b9499,capsule:0x8b9499,octahedron:0x8b9499,dodecahedron:0x8b9499,icosahedron:0x8b9499,pipe:0x8b9499,barrier:0x777f88,lamp:0xc9a65e,console:0x687f8a,table:0x8a6748,bench:0x8a6748,stairs:0x777f88,ramp:0x777f88,pillar:0x777f88,arch:0x777f88,bridge:0x777f88,fence:0x777f88,door:0x777f88,barrel:0x8a6748,sandbags:0x8a8062,'player-spawn':0x48c7ff,'npc-spawn':0x64df91,'zombie-spawn':0xd64d4d,'weapon-wall':0xe8b34e,window:0x5cc3c9,'mystery-box':0x9a75db,'pack-a-punch':0xc88bff,'ammo-station':0x3fc9cb,objective:0xf0e16c};
    const markerColor=Number(item.color)||palette[type]||0x8b9499;
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:mapSelected===index?0xffbd58:markerColor,roughness:.78,side:['hollowCube','hollowCylinder','pipe'].includes(type)?THREE.DoubleSide:THREE.FrontSide,emissive:logic?markerColor:0,emissiveIntensity:logic ? 0.18 : 0}));
    mesh.name=item.name||`${type}_${index}`;mesh.position.set(Number(item.x)||0,(Number(item.y)||0)+(logic ? 0.5 : h/2),Number(item.z)||0);mesh.rotation.y=Number(item.rotation)||0;mesh.userData.mapItemIndex=index;mesh.userData.workshopMapProp=true;mesh.castShadow=false;mesh.receiveShadow=false;
    if(logic){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
      const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,128);ctx.fillStyle='#07131ddd';ctx.strokeStyle=`#${markerColor.toString(16).padStart(6,'0')}`;ctx.lineWidth=6;
      const radius=18;ctx.beginPath();ctx.moveTo(radius,8);ctx.lineTo(512-radius,8);ctx.quadraticCurveTo(504,8,504,8+radius);ctx.lineTo(504,120-radius);ctx.quadraticCurveTo(504,120,512-radius,120);ctx.lineTo(radius,120);ctx.quadraticCurveTo(8,120,8,120-radius);ctx.lineTo(8,8+radius);ctx.quadraticCurveTo(8,8,radius,8);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#f4f7fa';ctx.font='bold 38px system-ui,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(item.name||type).toUpperCase().slice(0,22),256,66,470);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false, toneMapped:false}));label.position.set(0,1.12,0);label.scale.set(7.2,1.8,1);label.renderOrder=10000;label.raycast=()=>{};label.userData.workshopLabel=true;mesh.add(label);
    }
    return mesh;
  }
  function renderMapProps(){
    for(const child of [...mapProps.children]){
      mapProps.remove(child);
      child.traverse?.(object=>{
        object.geometry?.dispose?.();
        const materials=Array.isArray(object.material)?object.material:[object.material];
        for(const material of materials){if(!material)continue;material.map?.dispose?.();material.dispose?.();}
      });
    }
    mapItems().forEach((item,index)=>mapProps.add(makeMapProp(item,index)));
  }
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
  function renderMap(){updateMapCamera();const selected=mapBaseSelected?[mapBaseSelected]:[...mapSelectedSet].map(index=>mapProps.children.find(obj=>obj.userData.mapItemIndex===index)).filter(Boolean);if(!selected.length&&mapSelected>=0)selected.push(mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected));mapGizmo.update(selected,$('#bfw-map-axis-visible').checked);mapViewport.renderer.render(mapViewport.scene,mapViewport.camera);}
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
  function applyMapAxisDelta(axisIndex,delta,persist=false){
    if(Math.abs(delta)<1e-8)return;
    if(mapBaseSelected){
      const id=mapBaseSelected.userData.workshopMapId,record=mapRecord();record.baseEdits[id] ||= {pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]};
      const localDelta=new THREE.Vector3(axisIndex===0?delta:0,axisIndex===1?delta:0,axisIndex===2?delta:0);
      if(mapBaseSelected.parent)localDelta.applyQuaternion(mapBaseSelected.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
      const values=localDelta.toArray();for(let i=0;i<3;i++)record.baseEdits[id].pos[i]=(Number(record.baseEdits[id].pos[i])||0)+values[i];
      mapBaseSelected.position.add(localDelta);
    }else if(mapSelected>=0){const axis=['x','y','z'][axisIndex],indices=mapSelectedSet.size?[...mapSelectedSet]:[mapSelected];for(const index of indices){const item=mapItems()[index];if(item)item[axis]=(Number(item[axis])||0)+delta;}renderMapProps();}
    if(persist)save();renderMap();
  }

  function mapPoint(e){const rect=mapViewport.renderer.domElement.getBoundingClientRect();mapPointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);mapRaycaster.setFromCamera(mapPointer,mapViewport.camera);return mapRaycaster.ray.intersectPlane(mapGround,mapGroundPoint)?.clone()||null;}
  function addMapItem(type,point){
    const logic=['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch','ammo-station','objective'].includes(type);
    const dims={wall:[8,3.2,.7],platform:[6,.8,6],stairs:[5,2,4],ramp:[5,2,4],pillar:[1.4,4,1.4],arch:[4,3,1],bridge:[8,.7,4],fence:[5,2,.3],door:[1.5,3,.35],crate:[2,2,2],barrel:[1.2,2,1.2],sandbags:[2,1,1.4],triangle:[3,2,2],rightTriangle:[3,2,2],equilateralTriangle:[3,2.6,2],scaleneTriangle:[3,2.4,2],trapezoid:[3,2,2],hexagon:[2.5,2.5,2],pentagon:[2.5,2.5,2],wedge:[3,2,2],hollowCube:[3,3,3],hollowCylinder:[2.5,2.5,2.5],pipe:[.7,3,.7],cone:[2,2.5,2],pyramid:[3,2.5,3],torus:[3,1,3],capsule:[1.2,2.8,1.2],octahedron:[2,2,2],dodecahedron:[2,2,2],icosahedron:[2,2,2],lamp:[.8,2.5,.8],barrier:[4,1.2,.5],console:[1.8,1.4,1],table:[2.8,1.2,1.8],bench:[2.2,1,1]};
    const [w,h,d]=dims[type]||[3,2,3];
    const item={type,name:`${type}_${Date.now().toString(36)}`,x:snapToGrid(point.x,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value),y:0,z:snapToGrid(point.z,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value),w,h,d,segments:Math.max(3,Math.min(64,Math.round(Number($('#bfw-map-segments').value)||16))),rotation:0,logic};
    mapItems().push(item);syncMapLogic();mapSelected=mapItems().length-1;mapSelectedSet=new Set([mapSelected]);save();renderMapProps();renderMapControls();renderMap();
  }
  function selectMapProp(point,additive=false){let best=-1,bestScore=Infinity;for(let i=0;i<mapItems().length;i++){const it=mapItems()[i],score=Math.hypot(it.x-point.x,it.z-point.z);if(score<Math.max(it.w,it.d)*.55+1.5&&score<bestScore){best=i;bestScore=score;}}if(!additive)mapSelectedSet.clear();if(best>=0){if(additive&&mapSelectedSet.has(best))mapSelectedSet.delete(best);else mapSelectedSet.add(best);}mapSelected=best>=0?best:(mapSelectedSet.size?[...mapSelectedSet].at(-1):-1);}
  const mapCanvas=mapViewport.renderer.domElement;
  mapCanvas.addEventListener('pointerdown',e=>{
    if(e.button===2){mapDrag=map3D?{orbit:true,id:e.pointerId,x:e.clientX,y:e.clientY}:{pan:true,id:e.pointerId,x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);return;}if(e.button===1){mapDrag={pan:true,id:e.pointerId,x:e.clientX,y:e.clientY};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    if(mapTool==='select'){
      const selectedObjects=mapBaseSelected?[mapBaseSelected]:[...mapSelectedSet].map(index=>mapProps.children.find(obj=>obj.userData.mapItemIndex===index)).filter(Boolean);if(!selectedObjects.length&&mapSelected>=0)selectedObjects.push(mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected));
      mapGizmo.update(selectedObjects,$('#bfw-map-axis-visible').checked);
      const axisDrag=beginGizmoAxisDrag(THREE,e,mapViewport,mapGizmo,selectedObjects,mapCanvas);
      if(axisDrag){mapDrag={gizmo:axisDrag,id:e.pointerId};mapCanvas.setPointerCapture?.(e.pointerId);e.preventDefault();return;}
    }
    const point=mapPoint(e);if(!point)return;
    if(mapTool!=='select'){addMapItem(mapTool,point);mapDrag={move:true,id:e.pointerId,lastX:point.x,lastZ:point.z};mapCanvas.setPointerCapture?.(e.pointerId);return;}
    const propHits=mapRaycaster.intersectObjects(mapProps.children,false),baseHits=mapBase?mapRaycaster.intersectObject(mapBase,true):[];
    if(propHits.length&&(!baseHits.length||propHits[0].distance<baseHits[0].distance)){mapSelected=propHits[0].object.userData.mapItemIndex;if(!e.ctrlKey&&!e.metaKey)mapSelectedSet.clear();if(e.ctrlKey||e.metaKey){if(mapSelectedSet.has(mapSelected))mapSelectedSet.delete(mapSelected);else mapSelectedSet.add(mapSelected);}else mapSelectedSet.add(mapSelected);mapSelected=mapSelectedSet.size?[...mapSelectedSet].at(-1):-1;mapBaseSelected=null;}
    else if(baseHits.length){mapBaseSelected=baseHits[0].object;mapSelected=-1;mapSelectedSet.clear();}
    else{selectMapProp(point);mapBaseSelected=null;}
    mapDrag=mapSelected>=0?{move:true,id:e.pointerId,lastX:point.x,lastZ:point.z}:null;
    mapCanvas.setPointerCapture?.(e.pointerId);renderMapProps();renderMapControls();renderMap();
  });
  mapCanvas.addEventListener('pointermove',e=>{if(!mapDrag||mapDrag.id!==e.pointerId)return;if(mapDrag.gizmo){const delta=updateGizmoAxisDrag(mapDrag.gizmo,e,$('#bfw-shift-step').value);applyMapAxisDelta(mapDrag.gizmo.axisIndex,delta,false);return;}if(mapDrag.orbit){mapYaw+=(e.clientX-mapDrag.x)*.008;mapPitch=Math.max(.08,Math.min(1.48,mapPitch+(e.clientY-mapDrag.y)*.006));mapDrag.x=e.clientX;mapDrag.y=e.clientY;renderMap();return;}if(mapDrag.pan){const dx=e.clientX-mapDrag.x,dy=e.clientY-mapDrag.y;mapDrag.x=e.clientX;mapDrag.y=e.clientY;if(map3D){const right=new THREE.Vector3().setFromMatrixColumn(mapViewport.camera.matrixWorld,0);const up=new THREE.Vector3().setFromMatrixColumn(mapViewport.camera.matrixWorld,1);const scale=(mapFitHalf*2/mapDistance)/Math.max(200,mapCanvas.clientHeight);mapTarget.addScaledVector(right,-dx*scale);mapTarget.addScaledVector(up,dy*scale);}else{const half=mapFitHalf/mapDistance,aspect=mapCanvas.clientWidth/Math.max(1,mapCanvas.clientHeight);mapTarget.x-=dx*(half*2*aspect/mapCanvas.clientWidth);mapTarget.z+=dy*(half*2/mapCanvas.clientHeight);}renderMap();return;}if(!mapDrag.move||mapSelected<0)return;const point=mapPoint(e);if(!point)return;const indices=mapSelectedSet.size?[...mapSelectedSet]:[mapSelected],dx=point.x-mapDrag.lastX,dz=point.z-mapDrag.lastZ;for(const index of indices){const item=mapItems()[index];if(item){item.x=snapToGrid(item.x+dx,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);item.z=snapToGrid(item.z+dz,$('#bfw-map-grid-snap').checked,$('#bfw-map-grid-size').value);}}mapDrag.lastX=point.x;mapDrag.lastZ=point.z;renderMapProps();renderMapControls();renderMap();});
  const endMapDrag=()=>{if(mapDrag?.move||mapDrag?.gizmo){if(mapDrag?.gizmo&&!mapDrag.gizmo.moved)applyMapAxisDelta(mapDrag.gizmo.axisIndex,Math.max(.001,Number($('#bfw-shift-step').value)||.1),false);save();renderMapControls();}mapDrag=null;};mapCanvas.addEventListener('pointerup',endMapDrag);mapCanvas.addEventListener('pointercancel',endMapDrag);mapCanvas.addEventListener('contextmenu',e=>e.preventDefault());
  mapCanvas.addEventListener('wheel',e=>{e.preventDefault();mapDistance=Math.max(.005,Math.min(100,mapDistance*Math.exp(-e.deltaY*.001)));$('#bfw-map-zoom').value=mapDistance;$('#bfw-map-zoom-out').textContent=mapDistance.toFixed(2)+'×';renderMap();},{passive:false});
  root.querySelectorAll('[data-map-tool]').forEach(btn=>btn.addEventListener('click',()=>{mapTool=btn.dataset.mapTool;root.querySelectorAll('[data-map-tool]').forEach(b=>b.classList.toggle('active',b===btn));}));
  root.querySelectorAll('[data-map-category-tab]').forEach(btn=>btn.addEventListener('click',()=>{const category=btn.dataset.mapCategoryTab;root.querySelectorAll('[data-map-category-tab]').forEach(tab=>tab.classList.toggle('active',tab===btn));root.querySelectorAll('[data-map-category]').forEach(group=>group.classList.toggle('active',group.dataset.mapCategory===category));}));
  $('#bfw-map-top').addEventListener('click',()=>{map3D=false;$('#bfw-map-top').classList.add('active');$('#bfw-map-3d').classList.remove('active');renderMap();});
  $('#bfw-map-3d').addEventListener('click',()=>{map3D=true;$('#bfw-map-3d').classList.add('active');$('#bfw-map-top').classList.remove('active');renderMap();});
  $('#bfw-map-delete').addEventListener('click',()=>{if(mapBaseSelected){const id=mapBaseSelected.userData.workshopMapId;mapRecord().hiddenBase||=[];if(!mapRecord().hiddenBase.includes(id))mapRecord().hiddenBase.push(id);mapBaseSelected.visible=false;mapBaseSelected=null;mapGizmo.clear();save();renderMapControls();renderMap();return;}if(mapSelected<0)return;const remove=[...(mapSelectedSet.size?mapSelectedSet:[mapSelected])].sort((a,b)=>b-a);for(const index of remove)mapItems().splice(index,1);syncMapLogic();mapSelected=-1;mapSelectedSet.clear();save();renderMapProps();renderMapControls();renderMap();});
  $('#bfw-map-restore').addEventListener('click',()=>{const record=mapRecord();record.baseEdits={};record.hiddenBase=[];mapBase?.traverse(object=>{if(!object.isMesh)return;const base=object.userData.workshopBaseTransform;if(base){object.position.copy(base.pos);object.rotation.copy(base.rot);object.scale.copy(base.scale);object.visible=base.visible!==false;}else object.visible=true;});mapBaseSelected=null;mapGizmo.clear();save();renderMapControls();renderMap();status('Geometria original restaurada: posições, rotações, escalas e ocultações removidas.');});
  $('#bfw-map-clear').addEventListener('click',()=>{data.maps[currentMapKey()]={props:[],baseEdits:{},logic:[],hiddenBase:[],defaultMarkersInitialized:false};mapSelected=-1;mapSelectedSet.clear();mapBaseSelected=null;save();buildMapPreview();status('Edições removidas; geometria original e marcadores padrão restaurados.');});
  $('#bfw-map-grid-snap').addEventListener('change',updateMapGrid);
  $('#bfw-map-grid-size').addEventListener('change',updateMapGrid);
  $('#bfw-map-axis-visible').addEventListener('change',()=>{mapGizmo.update(mapBaseSelected?[mapBaseSelected]:[mapProps.children.find(obj=>obj.userData.mapItemIndex===mapSelected)],$('#bfw-map-axis-visible').checked);renderMap();});
  $('#bfw-map-copy').addEventListener('click',()=>{if(mapBaseSelected){mapClipboard={base:true,edit:JSON.parse(JSON.stringify(mapRecord().baseEdits[mapBaseSelected.userData.workshopMapId]||{pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]}))};}else if(mapSelected>=0)mapClipboard={base:false,items:[...(mapSelectedSet.size?mapSelectedSet:[mapSelected])].map(index=>JSON.parse(JSON.stringify(mapItems()[index])))};status(mapClipboard?'Objeto copiado.':'Selecione um objeto para copiar.');});
  $('#bfw-map-paste').addEventListener('click',()=>{if(!mapClipboard){status('Nada para colar.');return;}if(mapClipboard.base&&mapBaseSelected){mapRecord().baseEdits[mapBaseSelected.userData.workshopMapId]=JSON.parse(JSON.stringify(mapClipboard.edit));buildMapPreview();}else if(!mapClipboard.base){mapSelectedSet.clear();for(const source of mapClipboard.items||[mapClipboard.item]){const item={...source,name:`${source.name||source.type}_copia`,x:(source.x||0)+2};mapItems().push(item);mapSelectedSet.add(mapItems().length-1);}syncMapLogic();mapSelected=mapSelectedSet.size?[...mapSelectedSet].at(-1):-1;mapBaseSelected=null;renderMapProps();renderMapControls();renderMap();}save();});
  mapSelect.addEventListener('change',()=>{buildMapPreview();});
  $('#bfw-new-map').addEventListener('click',()=>{const name=(window.prompt('Nome do novo mapa:','Meu mapa')||'').trim();if(!name)return;const slug=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||`mapa-${Date.now().toString(36)}`;let key=`custom:${slug}`,suffix=2;while(data.maps[key])key=`custom:${slug}-${suffix++}`;data.maps[key]={name,template:'gray-baseplate',props:[],baseEdits:{},logic:[],hiddenBase:[],defaultMarkersInitialized:true,defaultMarkersVersion:2};const option=document.createElement('option');option.value=key;option.textContent=name;mapSelect.appendChild(option);mapSelect.value=key;mapBaseCache.delete(key);mapSelected=-1;mapSelectedSet.clear();mapBaseSelected=null;save();buildMapPreview();status(`Mapa criado com baseplate cinza.`);});
  bindZoom('#bfw-map-zoom','#bfw-map-zoom-out',v=>{mapDistance=v;renderMap();});

  // ───────────────────────────── Shared UI / export ──────────────────────────
  function refreshWeapon(){createWeaponScene();rebuildAnimationPreview();}
  weaponSelect.addEventListener('change',()=>{refreshWeapon();updateAnimWeaponLabel();});
  const showTab=name=>{
    root.querySelectorAll('.bfw-tab').forEach(button=>button.classList.toggle('active',button.dataset.tab===name));
    root.querySelectorAll('.bfw-view').forEach(view=>view.classList.toggle('active',view.dataset.view===name));
    if(name==='maps'){mapViewport.resize();if(!mapPreviewReady)buildMapPreview();else renderMap();}else if(name==='animation'){animViewport.resize();rebuildAnimationPreview();}else if(name==='weapons'){weaponViewport.resize();renderWeapon();}
  };
  root.querySelectorAll('.bfw-tab').forEach(btn=>btn.addEventListener('click',()=>showTab(btn.dataset.tab)));

  root.tabIndex=0;root.addEventListener('keydown',event=>{
    const tag=event.target?.tagName?.toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select')return;
    const key=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&key==='z'){event.preventDefault();undoProject();return;}if((event.ctrlKey||event.metaKey)&&key==='y'){event.preventDefault();redoProject();return;}if(root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){if(key==='w')root.querySelector('[data-transform-mode=\"move\"]').click();if(key==='e')root.querySelector('[data-transform-mode=\"rotate\"]').click();if(key==='r')root.querySelector('[data-transform-mode=\"scale\"]').click();if(key==='f')$('#bfw-focus-part').click();if(key==='h')$('#bfw-toggle-part-visibility').click();if(key==='g'){$('#bfw-grid-snap').checked=!$('#bfw-grid-snap').checked;$('#bfw-grid-snap').dispatchEvent(new Event('change'));}}
    if(root.querySelector('[data-view=\"animation\"]')?.classList.contains('active')){if(key===' '){event.preventDefault();(animPlay?$('#bfw-stop-animation'):$('#bfw-play-animation')).click();}if(key==='k')$('#bfw-add-key').click();if(key==='delete')$('#bfw-delete-key').click();if(key==='[')jumpAnimationKey(-1);if(key===']')jumpAnimationKey(1);if((event.ctrlKey||event.metaKey)&&key==='d')$('#bfw-duplicate-key').click();if((event.ctrlKey||event.metaKey)&&key==='c')$('#bfw-copy-keys').click();if((event.ctrlKey||event.metaKey)&&key==='v')$('#bfw-paste-keys').click();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='c'&&root.querySelector('[data-view=\"maps\"]')?.classList.contains('active')){$('#bfw-map-copy').click();event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='v'&&root.querySelector('[data-view=\"maps\"]')?.classList.contains('active')){$('#bfw-map-paste').click();event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='d'&&root.querySelector('[data-view=\"maps\"]')?.classList.contains('active')){$('#bfw-map-copy').click();$('#bfw-map-paste').click();event.preventDefault();}
    if(event.key==='Delete'&&root.querySelector('[data-view=\"maps\"]')?.classList.contains('active')){$('#bfw-map-delete').click();event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='c'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-copy-parts').click();event.preventDefault();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='v'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-paste-parts').click();event.preventDefault();}
    if(event.key==='Delete'&&root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active')){$('#bfw-delete-part').click();event.preventDefault();}
  });
  const refreshExport=()=>{$('#bfw-code').value=exportWorkshopModule(data);showTab('export');};
  $('#bfw-export-head').addEventListener('click',refreshExport);$('#bfw-export-map').addEventListener('click',refreshExport);$('#bfw-export-back').addEventListener('click',()=>showTab('weapons'));
  $('#bfw-download').addEventListener('click',()=>{const blob=new Blob([$('#bfw-code').value],{type:'text/javascript;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='blockfire-workshop-export.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  $('#bfw-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#bfw-code').value);status('Código copiado.');}catch(error){$('#bfw-code').select();status('Selecione o código e pressione Ctrl+C.');}});
  $('#bfw-close').addEventListener('click',()=>{animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';if(studioFrame)cancelAnimationFrame(studioFrame);studioFrame=0;onClose();});
  refreshWeapon();
  let studioFrame=0;const studioTick=()=>{if(root.style.display==='none'){studioFrame=0;return;}if(root.querySelector('[data-view=\"weapons\"]')?.classList.contains('active'))renderWeapon();else if(root.querySelector('[data-view=\"animation\"]')?.classList.contains('active')){updateAnimCamera();animGizmo.update(animParts().map(name=>animModel?.getObjectByName(name)).filter(Boolean),$('#bfw-anim-axis-visible').checked);renderAnim();}else if(root.querySelector('[data-view=\"maps\"]')?.classList.contains('active'))renderMap();studioFrame=requestAnimationFrame(studioTick);};
  return {
    show(){root.style.display='flex';refreshWeapon();showTab('weapons');if(!studioFrame)studioFrame=requestAnimationFrame(studioTick);},
    hide(){animPlay=false;cancelAnimationFrame(animFrame);root.style.display='none';},
    destroy(){animPlay=false;cancelAnimationFrame(animFrame);if(studioFrame)cancelAnimationFrame(studioFrame);studioFrame=0;clearPreviewGroup();if(animController)animController.dispose(); else if(animModel)disposePreviewModel(animModel);weaponViewport.observer.disconnect();animViewport.observer.disconnect();mapViewport.observer.disconnect();weaponGizmo.clear();animGizmo.clear();mapGizmo.clear();if(weaponGrid){weaponViewport.scene.remove(weaponGrid);weaponGrid.geometry?.dispose?.();weaponGrid.material?.dispose?.();}if(mapGridHelper){mapViewport.scene.remove(mapGridHelper);mapGridHelper.geometry?.dispose?.();mapGridHelper.material?.dispose?.();}weaponViewport.renderer.dispose();animViewport.renderer.dispose();mapViewport.renderer.dispose();root.remove();}
  };
}
