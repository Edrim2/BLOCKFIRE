// Shared persistence and runtime hooks for the in-game Workshop.
function createWorkshopDataGeometry(THREE, type, w, h, d, segments = 16) {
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
  if (['triangle','rightTriangle','equilateralTriangle','scaleneTriangle','trapezoid','hexagon','pentagon','wedge','ramp','stairs','hollowCube'].includes(type)) {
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
    } else if (type === 'hexagon' || type === 'pentagon') {
      const sides = type === 'hexagon' ? 6 : 5, radius = Math.min(w,h) * 0.5;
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

const STORAGE_KEY = 'blockfire-workshop-v1';

export function readWorkshopData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : null;
    return data && typeof data === 'object'
      ? { version: 1, weapons: {}, maps: {}, ...data }
      : { version: 1, weapons: {}, maps: {} };
  } catch (error) {
    return { version: 1, weapons: {}, maps: {} };
  }
}

export function writeWorkshopData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...data }));
    return true;
  } catch (error) {
    console.warn('Workshop: could not save edits', error);
    return false;
  }
}

export function getWeaponWorkshopSettings(index) {
  const entry = readWorkshopData().weapons?.[String(index)];
  if (!entry || typeof entry !== 'object') return null;
  return entry;
}

export function applyWorkshopMapEdits(THREE, scene, mode, mapId, origin = { x: 0, z: 0 }) {
  const key = `${mode}:${mapId || 'default'}`;
  const mapRecord = readWorkshopData().maps?.[key];
  const entries = Array.isArray(mapRecord) ? mapRecord : mapRecord?.props;
  const baseEdits = Array.isArray(mapRecord) ? {} : (mapRecord?.baseEdits || {});
  const hiddenBase = Array.isArray(mapRecord) ? [] : (mapRecord?.hiddenBase || []);
  const logicTypes = ['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch','ammo-station','objective'];
  const currentLogic = (entries || []).filter(item => item?.logic || logicTypes.includes(item?.type));
  const storedLogic = Array.isArray(mapRecord) ? [] : (Array.isArray(mapRecord?.logic) ? mapRecord.logic : []);
  const currentNames = new Set(currentLogic.map(item => item?.name).filter(Boolean));
  const logic = [...currentLogic, ...storedLogic.filter(item => !item?.name || !currentNames.has(item.name))];
  if (!Array.isArray(entries) || !entries.length) return { group: null, colliders: [], baseEdits, hiddenBase, logic };

  const group = new THREE.Group();
  group.name = `WorkshopMap_${key}`;
  const colliders = [];
  const palette = { crate: 0x795b3c, wall: 0x66727a, cover: 0x415866, platform: 0x858b8d, cube: 0x77838b, cylinder: 0x77838b, sphere: 0x77838b };

  for (const item of entries) {
    if (!item || !['crate','wall','cover','platform','cube','cylinder','sphere','triangle','rightTriangle','equilateralTriangle','scaleneTriangle','trapezoid','hexagon','pentagon','wedge','hollowCube','hollowCylinder','pipe','cone','pyramid','torus','capsule','octahedron','dodecahedron','icosahedron','stairs','ramp','barrel','pillar','arch','bridge','fence','door','barrier','lamp','console','table','bench','sandbags'].includes(item.type)) continue;
    const width = Math.max(0.5, Math.min(30, Number(item.w) || 2));
    const height = Math.max(0.5, Math.min(20, Number(item.h) || 2));
    const depth = Math.max(0.5, Math.min(30, Number(item.d) || 2));
    const geometry = createWorkshopDataGeometry(THREE, item.type, width, height, depth, item.segments);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: Number(item.color) || palette[item.type] || 0x66727a, side: ['hollowCube','hollowCylinder','pipe'].includes(item.type) ? THREE.DoubleSide : THREE.FrontSide }));
    const elevation = Math.max(0, Math.min(60, Number(item.y) || 0));
    mesh.position.set(origin.x + (Number(item.x) || 0), elevation + height / 2, origin.z + (Number(item.z) || 0));
    mesh.rotation.y = Number(item.rotation) || 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noBulletHole = true;
    group.add(mesh);

    // AABB collision approximation keeps user-placed workshop props solid.
    const halfW = width / 2;
    const halfD = depth / 2;
    const cos = Math.abs(Math.cos(mesh.rotation.y));
    const sin = Math.abs(Math.sin(mesh.rotation.y));
    const extX = halfW * cos + halfD * sin;
    const extZ = halfW * sin + halfD * cos;
    colliders.push({
      minX: mesh.position.x - extX, maxX: mesh.position.x + extX,
      minY: elevation, maxY: elevation + height, bottom: elevation, top: elevation + height,
      minZ: mesh.position.z - extZ, maxZ: mesh.position.z + extZ,
      workshop: true
    });
  }

  scene.add(group);
  return { group, colliders, baseEdits, hiddenBase, logic };
}

export function exportWorkshopModule(data) {
  const json = JSON.stringify({ version: 1, ...data }, null, 2);
  return `// BLOCKFIRE Workshop export. Copy this file into src/workshop-custom.js.
${createWorkshopDataGeometry.toString()}

export const BLOCKFIRE_WORKSHOP_DATA = ${json};

` +
`export function applyWeaponEdits(weapon, index = weapon.index) {
` +
`  const edit = BLOCKFIRE_WORKSHOP_DATA.weapons?.[String(index)];
` +
`  if (!edit) return false;
` +
`  weapon.workshopOverride = edit;
` +
`  weapon.swapDuration = Math.max(0.2, Math.min(1.4, Number(edit.animation?.durations?.equip) || Number(edit.animation?.equipDuration) || 0.52));
` +
`  if (weapon.preset && typeof weapon.buildModel === 'function') weapon.buildModel(weapon.preset);
` +
`  weapon.updateModel?.();
` +
`  return true;
` +
`}

` +
`export function applyWorkshopBaseEdits(THREE, root, key) {
` +
`  const record = BLOCKFIRE_WORKSHOP_DATA.maps?.[key]; const edits = Array.isArray(record) ? {} : (record?.baseEdits || {}); const hidden = Array.isArray(record) ? [] : (record?.hiddenBase || []); let index = 0;
` +
`  root.traverse(object => { if (!object.isMesh) return; const id = object.userData.workshopMapId || \`base_${'${index++}'}\`; object.userData.workshopMapId = id; if (hidden.includes(id)) object.visible = false; const edit = edits[id]; if (!edit) return; const pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1]; object.position.add(new THREE.Vector3(...pos)); object.rotation.x+=rot[0]||0; object.rotation.y+=rot[1]||0; object.rotation.z+=rot[2]||0; object.scale.multiply(new THREE.Vector3(...scale)); });
` +
`}
` +
`export function buildWorkshopMap(THREE, scene, key, origin = { x: 0, z: 0 }) {
` +
`  const mapRecord = BLOCKFIRE_WORKSHOP_DATA.maps?.[key] || [];
  const items = Array.isArray(mapRecord) ? mapRecord : (mapRecord.props || []);
` +
`  const root = new THREE.Group();
` +
`  const colliders = [];
` +
`  const colors = { crate: 0x795b3c, wall: 0x66727a, cover: 0x415866, platform: 0x858b8d, cube: 0x77838b, cylinder: 0x77838b, sphere: 0x77838b };
` +
`  for (const item of items) {
` +
`    if (!item || !['crate','wall','cover','platform','cube','cylinder','sphere','triangle','rightTriangle','equilateralTriangle','scaleneTriangle','trapezoid','hexagon','pentagon','wedge','hollowCube','hollowCylinder','pipe','cone','pyramid','torus','capsule','octahedron','dodecahedron','icosahedron','stairs','ramp','barrel','pillar','arch','bridge','fence','door','barrier','lamp','console','table','bench','sandbags'].includes(item.type)) continue;
` +
`    const w = Math.max(0.5, Math.min(30, Number(item.w) || 2));
` +
`    const h = Math.max(0.5, Math.min(20, Number(item.h) || 2));
` +
`    const d = Math.max(0.5, Math.min(30, Number(item.d) || 2));
` +
`    const y = Math.max(0, Math.min(60, Number(item.y) || 0));
` +
`    const geo = createWorkshopDataGeometry(THREE, item.type, w, h, d, item.segments);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: Number(item.color) || colors[item.type] || 0x66727a, side: ['hollowCube','hollowCylinder','pipe'].includes(item.type) ? THREE.DoubleSide : THREE.FrontSide }));
` +
`    mesh.position.set(origin.x + (Number(item.x) || 0), y + h / 2, origin.z + (Number(item.z) || 0));
` +
`    mesh.rotation.y = Number(item.rotation) || 0; mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noBulletHole = true; root.add(mesh);
` +
`    const c = Math.abs(Math.cos(mesh.rotation.y)), s = Math.abs(Math.sin(mesh.rotation.y));
` +
`    const ex = w / 2 * c + d / 2 * s, ez = w / 2 * s + d / 2 * c;
` +
`    colliders.push({ minX: mesh.position.x - ex, maxX: mesh.position.x + ex, minY: y, maxY: y + h, bottom: y, top: y + h, minZ: mesh.position.z - ez, maxZ: mesh.position.z + ez, workshop: true });
` +
`  }
` +
`  scene.add(root);
` +
`  const logic = items.filter(item => item?.logic || ['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch','ammo-station','objective'].includes(item?.type));
` +
`  return { group: root, colliders, logic, baseEdits: mapRecord.baseEdits || {}, hiddenBase: mapRecord.hiddenBase || [] };
` +
`}
`;
}
