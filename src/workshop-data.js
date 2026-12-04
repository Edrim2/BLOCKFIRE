// Shared persistence and runtime hooks for the in-game Workshop.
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
  const logic = Array.isArray(mapRecord) ? (entries || []).filter(item => item?.logic || ['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch'].includes(item?.type)) : (mapRecord?.logic?.length ? mapRecord.logic : (entries || []).filter(item => item?.logic || ['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch'].includes(item?.type)));
  if (!Array.isArray(entries) || !entries.length) return { group: null, colliders: [], baseEdits, hiddenBase, logic };

  const group = new THREE.Group();
  group.name = `WorkshopMap_${key}`;
  const colliders = [];
  const palette = { crate: 0x795b3c, wall: 0x66727a, cover: 0x415866, platform: 0x858b8d, cube: 0x77838b, cylinder: 0x77838b, sphere: 0x77838b };

  for (const item of entries) {
    if (!item || !['crate', 'wall', 'cover', 'platform', 'cube', 'cylinder', 'sphere'].includes(item.type)) continue;
    const width = Math.max(0.5, Math.min(30, Number(item.w) || 2));
    const height = Math.max(0.5, Math.min(20, Number(item.h) || 2));
    const depth = Math.max(0.5, Math.min(30, Number(item.d) || 2));
    const geometry = item.type === 'cylinder'
      ? new THREE.CylinderGeometry(width / 2, width / 2, height, Math.max(3, Math.min(64, Math.round(Number(item.segments) || 16))))
      : item.type === 'sphere'
        ? new THREE.SphereGeometry(Math.max(width, height, depth) / 2, 16, 12)
        : new THREE.BoxGeometry(width, height, depth);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: Number(item.color) || palette[item.type] || 0x66727a }));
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
` +
`export const BLOCKFIRE_WORKSHOP_DATA = ${json};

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
`    if (!item || !['crate', 'wall', 'cover', 'platform', 'cube', 'cylinder', 'sphere'].includes(item.type)) continue;
` +
`    const w = Math.max(0.5, Math.min(30, Number(item.w) || 2));
` +
`    const h = Math.max(0.5, Math.min(20, Number(item.h) || 2));
` +
`    const d = Math.max(0.5, Math.min(30, Number(item.d) || 2));
` +
`    const y = Math.max(0, Math.min(60, Number(item.y) || 0));
` +
`    const geo = item.type === 'cylinder' ? new THREE.CylinderGeometry(w/2,w/2,h,Math.max(3,Math.min(64,Math.round(Number(item.segments)||16)))) : item.type === 'sphere' ? new THREE.SphereGeometry(Math.max(w,h,d)/2,16,12) : new THREE.BoxGeometry(w,h,d);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: Number(item.color) || colors[item.type] || 0x66727a }));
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
`  const logic = items.filter(item => item?.logic || ['player-spawn','npc-spawn','zombie-spawn','weapon-wall','window','mystery-box','pack-a-punch'].includes(item?.type));
` +
`  return { group: root, colliders, logic, baseEdits: mapRecord.baseEdits || {}, hiddenBase: mapRecord.hiddenBase || [] };
` +
`}
`;
}
