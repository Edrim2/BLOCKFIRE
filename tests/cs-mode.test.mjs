// Teste de integração do modo CS em Node, com THREE e DOM falsos.
// Roda uma rodada inteira: aquecimento -> compra -> plantio -> explosão,
// e uma segunda rodada com os CT desarmando a bomba.
import test from 'node:test';
import assert from 'node:assert/strict';

// ---------- THREE falso ----------
class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vec(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addVectors(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  setScalar(s) { this.x = this.y = this.z = s; return this; }
  normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
  length() { return Math.hypot(this.x, this.y, this.z); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  crossVectors(a, b) {
    this.x = a.y * b.z - a.z * b.y;
    this.y = a.z * b.x - a.x * b.z;
    this.z = a.x * b.y - a.y * b.x;
    return this;
  }
  applyMatrix4() { return this; }
  lerp(v, t) {
    this.x += (v.x - this.x) * t;
    this.y += (v.y - this.y) * t;
    this.z += (v.z - this.z) * t;
    return this;
  }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
}

class Quat {
  constructor() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; }
  copy(q) { Object.assign(this, q); return this; }
  setFromEuler() { return this; }
  setFromUnitVectors() { return this; }
  multiply() { return this; }
}

class Mat {
  compose() { return this; }
  identity() { return this; }
}

class Color {
  constructor(hex = 0) { this.hex = hex; }
  setHex(hex) { this.hex = hex; return this; }
  getHex() { return this.hex; }
  set(hex) { return this.setHex(hex); }
}

class Geo { dispose() {} }
class Mat3D {
  constructor(opts = {}) { Object.assign(this, opts); this.color = new Color(opts.color || 0); }
  dispose() {}
}

class Obj3D {
  constructor() {
    this.position = new Vec();
this.rotation = {
  x: 0,
  y: 0,
  z: 0,
  order: 'XYZ',

  set(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
};
    this.quaternion = new Quat();
    this.scale = new Vec(1, 1, 1);
    this.children = [];
    this.parent = null;
    this.visible = true;
    this.userData = {};
    this.matrixWorld = new Mat();
  }
  add(...objs) { for (const o of objs) { o.parent = this; this.children.push(o); } return this; }
  remove(o) {
    const i = this.children.indexOf(o);
    if (i >= 0) this.children.splice(i, 1);
    return this;
  }
  updateMatrixWorld() {}
  getWorldPosition(v) { return v.copy(this.position); }
  getWorldDirection(v) { return v.set(0, 0, -1); }
}
class Group extends Obj3D {}
class Mesh extends Obj3D {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; }
}
class InstancedMesh extends Mesh {
  constructor(geometry, material, count) {
    super(geometry, material);
    this.count = count;
    this.instanceMatrix = { needsUpdate: false };
  }
  setMatrixAt() {}
}
class CanvasTexture {
  constructor() { this.repeat = new Vec(1, 1); this.wrapS = 0; this.wrapT = 0; }
}

const THREE = {
  Object3D: Obj3D,
  Vector3: Vec,
  Quaternion: Quat,
  Matrix4: Mat,
  Color,
  BoxGeometry: Geo,
  SphereGeometry: Geo,
  CylinderGeometry: Geo,
  MeshLambertMaterial: Mat3D,
  MeshBasicMaterial: Mat3D,
  CanvasTexture,
  Group,
  Mesh,
  InstancedMesh,
  RepeatWrapping: 1000
};

// ---------- DOM falso ----------
class Ctx2D {
  constructor() { this.data = null; this.font = ''; }
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; }
  putImageData() {}
  clearRect() {} fillRect() {} beginPath() {} arc() {} fill() {}
  fillText() {} save() {} translate() {} rotate() {} restore() {}
  moveTo() {} lineTo() {} closePath() {} stroke() {}
}

class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.style = {};
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this._q = new Map();
    this.textContent = '';
    this.innerHTML = '';
    this.width = 150;
    this.height = 150;
    this.disabled = false;
  }

  setAttribute(name, value) {
  this[name] = String(value);
}

getAttribute(name) {
  return this[name] ?? null;
}

removeAttribute(name) {
  delete this[name];
}

  appendChild(c) { this.children.push(c); return c; }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  querySelector(sel) {
    if (!this._q.has(sel)) this._q.set(sel, new El());
    return this._q.get(sel);
  }
  querySelectorAll() { return []; }
  getContext() { return new Ctx2D(); }
  remove() {}
  classList = { add() {}, remove() {}, toggle() {} };
}

globalThis.document = {
  body: new El('body'),
  createElement: (tag) => new El(tag),
  querySelector: () => new El(),
  querySelectorAll: () => [],
  addEventListener() {},
  exitPointerLock() {}
};
globalThis.window = {
  addEventListener() {},
  AudioContext: undefined,
  CSInput: null
};

// ---------- dublês do jogo ----------
function fakeWeapon() {
  const PRESETS = [
    { name: 'PISTOLA', mag: 12, reserve: 4, reload: 1.1, scope: false },
    { name: 'RIFLE', mag: 30, reserve: 3, reload: 2.4, scope: false },
    { name: 'ESPINGARDA', mag: 6, reserve: 4, reload: 2.1, scope: false },
    { name: 'GRANADA', mag: 1, reserve: 0, reload: 3, scope: false },
    { name: 'SMG', mag: 30, reserve: 4, reload: 2, scope: false },
    { name: 'SNIPER', mag: 5, reserve: 2, reload: 3, scope: true, scopeFov: 26 }
  ];
  const w = {
    index: 0,
    preset: PRESETS[0],
    presets: PRESETS,
    state: PRESETS.map(p => ({ ammo: p.mag, reloadT: 0 })),
    ammo: PRESETS[0].mag,
    reloadT: 0,
    reserveAmmo: PRESETS.map(p => (p.reserve || 0) * p.mag),
    allowed: null,
    locked: false,
    crouching: false,
    scoped: false,
    select(i) {
      if (this.allowed && !this.allowed.has(i)) return;
      if (this.index === i) return;
      this.state[this.index] = { ammo: this.ammo, reloadT: this.reloadT };
      this.index = i;
      this.preset = PRESETS[i];
      this.ammo = this.state[i].ammo;
      this.reloadT = this.state[i].reloadT;
    },
    clearTriggers() {},
    setScope(on) { this.scoped = on; },
    fire() { return false; },
    update() {}
  };
  return w;
}

function fakeEnemies(THREE) {
  const enemies = {
    list: [],
    hitboxes: [],
    allies: [],
    arena: null,
    objectiveFor: null,
    smokeBlocks: null,
    allowIce: true,
    noRevive: false,
    downMode: false,
    onDamagePlayer: null,
    onPlayerDeath: null,
    spawn(x, z) {
      this.list.push({
        x, z, alive: true, dead: false, hp: 100, index: this.list.length,
        group: new THREE.Group(), blindT: 0, hasKit: false
      });
    },
    hit(x, z) { return { x, z }; },
    lineOfSight() { return true; },
    damageArea() {},
    applyHit() { return false; },
    update() {}
  };
  return enemies;
}

function fakePlayer(THREE) {
  return {
    feetY: 0,
    velocity: new THREE.Vector3(),
    frozen: false,
    crouching: false,
    crouch: 0,
    jumpHeld: false,
    jumpBuffer: 0,
    allowDash: true,
    allowParkour: true,
    setCrouch(on) { this.crouching = on; }
  };
}

// ---------- o teste ----------
test('CS: rodada completa (compra, plantio, explosão) e desarme na seguinte', async () => {
  const { createCS } = await import('../src/cs.js');
  const { MAPS } = await import('../src/cs-maps.js');
  const { TIMES } = await import('../src/cs-rules.js');

  // random fixo: sempre escolhe o primeiro mapa, sem surpresas
  const origRandom = Math.random;
  Math.random = () => 0;

  try {
    const scene = new THREE.Group();
    scene.fog = { color: new THREE.Color(0x9bc4d5), near: 1, far: 300 };
    scene.background = new THREE.Color(0x9bc4d5);
    const camera = new THREE.Group();
    camera.fov = 75;
    camera.updateProjectionMatrix = () => {};
    const sun = new THREE.Group();
    sun.castShadow = false;
    sun.shadow = { mapSize: { set() {} }, bias: 0, camera: { updateProjectionMatrix() {} } };
    sun.target = new THREE.Group();
    const renderer = { shadowMap: { enabled: false }, setSize() {} };
    const world = { colliders: [], sky: new THREE.Group() };
    const state = { hp: 100, kills: 0 };

    const cs = createCS(THREE, scene, world, state, camera, sun, renderer);
    const enemies = fakeEnemies(THREE);
    const player = fakePlayer(THREE);
    const weapon = fakeWeapon();

    cs.enter(enemies, player, weapon);

    const step = (secs) => {
      let last = 'idle';
      const n = Math.round(secs / 0.05);
      for (let i = 0; i < n; i++) last = cs.update(0.05, player, enemies, weapon);
      return last;
    };

    // Aquecimento -> compra
    step(TIMES.warmup + 0.2);
    assert.equal(cs.getPhase().phase, 'buy');
    assert.equal(cs.getPhase().round, 1);

    // Compra válida e inválida
    assert.equal(cs.buy('kevlar'), true);
    assert.equal(cs.getUtil().armor, 100);
    assert.equal(cs.getMoney(), 800 - 650);
    assert.equal(cs.buy('rifle'), false, 'sem dinheiro para o rifle');
    assert.equal(cs.buy('kevlar'), false, 'não compra colete duas vezes');
    assert.equal(cs.buy('pistol'), false, 'pistola já é sua');

    // Compra -> ao vivo
    step(TIMES.freeze + 0.2);
    assert.equal(cs.getPhase().phase, 'live');

    // Pega a bomba e vai para o site A do primeiro mapa
    const map = MAPS[0];
    const OX = -600, OZ = 600;
    const s = map.tSpawn;
    camera.position.set(OX + s.x + 1.2, 1.7, OZ + s.z + 0.6);
    step(0.2);
    camera.position.set(OX + map.sites.A.x, 1.7, OZ + map.sites.A.z);
    step(TIMES.plant + 0.4);
    assert.equal(cs.getPhase().planted, true, 'bomba plantada no site A');

    // Bomba explode -> T vence a rodada
    step(TIMES.bomb + 0.5);
    const after = cs.getPhase();
    assert.equal(after.phase, 'post');
    assert.equal(cs.getScore().T, 1);

    // Placar de rodada -> começa a rodada 2 em compra
    step(TIMES.post + 0.3);
    assert.equal(cs.getPhase().phase, 'buy');
    assert.equal(cs.getPhase().round, 2);

    // Rodada 2: compra -> vivo -> pega bomba -> planta
    step(TIMES.freeze + 0.2);
    camera.position.set(OX + s.x + 1.2, 1.7, OZ + s.z + 0.6);
    step(0.2);
    camera.position.set(OX + map.sites.B.x, 1.7, OZ + map.sites.B.z);
    step(TIMES.plant + 0.4);
    assert.equal(cs.getPhase().planted, true);

    // Teleporta os CT para a bomba sem kit: devem desarmar
    for (const e of enemies.list) {
      e.x = OX + map.sites.B.x;
      e.z = OZ + map.sites.B.z;
      e.hasKit = false;
    }
    step(TIMES.defuse + 0.5);
    assert.equal(cs.getPhase().phase, 'post');
    assert.equal(cs.getScore().CT, 1);

    cs.exit();
    assert.ok(scene.children.length >= 0);
  } finally {
    Math.random = origRandom;
  }
});
