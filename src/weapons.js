import { getWeaponWorkshopSettings } from './workshop-data.js';


// Armas do BLOCKFIRE
// Sistema reconstruído: seis armas, troca independente, disparo multitouch,
// gelo ampliado, granadas, áudio sintetizado, rastros e partículas.

// ---------- Áudio ----------

let audioCtx = null;
let bus = null;
let masterGain = null;
let noiseBuffer = null;
let masterVol = 0.8;

export function setVolume(v) {
  masterVol = Math.max(0, Math.min(1, Number(v) || 0));
  if (masterGain) masterGain.gain.value = masterVol;
}

function makeRoomIR(ctx) {
  const len = Math.floor(ctx.sampleRate * 1.4);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);

  for (let c = 0; c < 2; c++) {
    const data = ir.getChannelData(c);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
  }
  return ir;
}

function ac() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    audioCtx = new AudioContextClass();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = masterVol;
    masterGain.connect(audioCtx.destination);

    bus = audioCtx.createGain();
    bus.connect(masterGain);

    const reverb = audioCtx.createConvolver();
    reverb.buffer = makeRoomIR(audioCtx);

    const wet = audioCtx.createGain();
    wet.gain.value = 0.3;

    bus.connect(reverb);
    reverb.connect(wet);
    wet.connect(masterGain);

    noiseBuffer = audioCtx.createBuffer(
      1,
      Math.floor(audioCtx.sampleRate * 0.5),
      audioCtx.sampleRate
    );

    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

const now = () => {
  const ctx = ac();
  return ctx ? ctx.currentTime : 0;
};

function burst(t, dur, type, freq, q, gain, attack = 0.001) {
  const ctx = ac();
  if (!ctx) return;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(f).connect(g).connect(bus);
  src.start(t, Math.random() * 0.3);
  src.stop(t + dur + 0.02);
}

function sweep(t, dur, f0, f1, gain, type = 'sine') {
  const ctx = ac();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g).connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const click = (t, freq, gain) =>
  burst(t, 0.025, 'bandpass', freq, 3, gain, 0.0005);

function pistolSound() {
  const t = now();
  const pitch = 0.94 + Math.random() * 0.12;
  burst(t, 0.05, 'highpass', 2500 * pitch, 0.7, 0.9, 0.0008);
  burst(t, 0.12, 'bandpass', 900 * pitch, 0.8, 0.6, 0.002);
  sweep(t, 0.18, 160 * pitch, 55, 0.7);
  click(t + 0.07, 3500 * pitch, 0.25);
}

function rifleSound() {
  const t = now();
  const pitch = 0.93 + Math.random() * 0.14;
  burst(t, 0.035, 'highpass', 3200 * pitch, 0.6, 1, 0.0005);
  burst(t, 0.1, 'bandpass', 1400 * pitch, 1, 0.6);
  sweep(t, 0.14, 230 * pitch, 70, 0.6);
  burst(t + 0.01, 0.4, 'lowpass', 500, 0.5, 0.18);
  click(t + 0.065, 2900 * pitch, 0.16);
}

function shotgunSound() {
  const t = now();
  const pitch = 0.92 + Math.random() * 0.16;
  burst(t, 0.06, 'lowpass', 2000 * pitch, 0.7, 1, 0.001);
  sweep(t, 0.6, 95 * pitch, 30, 1);
  burst(t, 0.5, 'lowpass', 400, 0.6, 0.45, 0.005);
  click(t + 0.42, 2800 * pitch, 0.5);
  burst(t + 0.45, 0.08, 'bandpass', 1200 * pitch, 2, 0.3);
  sweep(t + 0.035, 0.11, 520, 190, 0.12, 'triangle');
}

function emptySound() {
  click(now(), 3000, 0.3);
}

function reloadStartSound() {
  const t = now();
  click(t, 1800, 0.35);
  click(t + 0.45, 2200, 0.35);
}

function reloadEndSound() {
  const t = now();
  click(t, 2600, 0.4);
  click(t + 0.09, 3200, 0.25);
}

function hitSound() {
  sweep(now(), 0.12, 900, 600, 0.2, 'triangle');
}

function glassSound() {
  const t = now();
  burst(t, 0.5, 'highpass', 4000, 0.5, 0.35);
  sweep(t, 0.15, 2400, 1800, 0.08, 'triangle');
}

function grenadeThrowSound() {
  const t = now();
  burst(t, 0.25, 'bandpass', 900, 1, 0.25);
  sweep(t, 0.18, 500, 220, 0.15, 'triangle');
}

function grenadeBlastSound() {
  const t = now();
  burst(t, 1.2, 'lowpass', 400, 0.7, 1, 0.003);
  sweep(t, 1, 70, 25, 1);
  burst(t + 0.05, 0.6, 'highpass', 600, 0.5, 0.4);
}

function smgSound() {
  const t = now();
  const pitch = 0.94 + Math.random() * 0.12;
  burst(t, 0.03, 'highpass', 2800 * pitch, 0.6, 0.7, 0.0005);
  burst(t, 0.07, 'bandpass', 1200 * pitch, 1, 0.4);
  sweep(t, 0.1, 200 * pitch, 90, 0.4);
}

function sniperSound() {
  const t = now();
  const pitch = 0.95 + Math.random() * 0.1;
  burst(t, 0.03, 'highpass', 3500 * pitch, 0.6, 1.2, 0.0005);
  sweep(t, 0.9, 120 * pitch, 30, 1);
  burst(t, 0.9, 'lowpass', 600, 0.5, 0.3);
  click(t + 0.55, 2500 * pitch, 0.35);
  sweep(t + 0.025, 0.16, 260, 80, 0.22, 'triangle');
}

// ---------- Armas ----------

const RECOIL_AK = [
  [0.010, 0.000], [0.012, 0.002], [0.014, 0.004], [0.016, 0.003],
  [0.018, -0.002], [0.018, -0.006], [0.016, -0.009], [0.014, -0.007],
  [0.012, 0.004], [0.010, 0.009], [0.009, 0.006], [0.008, -0.005]
];
const RECOIL_SMG = [
  [0.008, 0.001], [0.009, 0.002], [0.010, 0.001], [0.011, -0.002],
  [0.010, -0.003], [0.009, 0.002], [0.008, 0.004], [0.007, 0.001]
];

function createWeaponWorkshopGeometry(THREE, type, w, h, d, segments = 16) {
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

const PRESETS = [
  {
    name: 'PISTOLA', damage: 28, auto: false, fireRate: 0.23,
    pellets: 1, spread: 0.007, moveSpread: 0.032, range: 58, mag: 15, reload: 1.25, reserve: 4,
    recoil: 0.075, pull: 0.03, barrel: 0.45, body: 0x2f3338,
    pattern: [[0.010, 0.001], [0.012, -0.001], [0.014, 0.002]],
    sound: pistolSound
  },
  {
    name: 'RIFLE', damage: 29, auto: true, fireRate: 0.105,
    pellets: 1, spread: 0.009, moveSpread: 0.06, range: 105, mag: 30, reload: 2.45, reserve: 3,
    recoil: 0.055, pull: 0.02, barrel: 0.8, body: 0x3d4a2f,
    pattern: RECOIL_AK,
    sound: rifleSound
  },
{
  name: 'ESPINGARDA',
  damage: 12,
  auto: false,
  fireRate: 0.82,
  pellets: 8,
  spread: 0.075,
  moveSpread: 0.035,
  range: 25,
  mag: 6,
  reload: 2.25,
  shellReload: 0.62,
  reserve: 4,
  recoil: 0.2,
  pull: 0.06,
  barrel: 0.65,
  body: 0x6b4a2e,
  pattern: [[0.06, 0.005], [0.05, -0.005]],
  sound: shotgunSound
},
  {
    name: 'GRANADA HE', utilityType: 'he', damage: 95, radius: 6.5, throwable: true,
    auto: false, fireRate: 1, pellets: 1, spread: 0,
    range: 20, mag: 3, reload: 3, reserve: 0, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x4f5b3a, fuse: 1.4, speed: 16,
    sound: grenadeThrowSound
  },
  {
    name: 'SUBMETRALHADORA', damage: 21, auto: true,
    fireRate: 0.078, pellets: 1, spread: 0.012, moveSpread: 0.045,
    range: 58, mag: 32, reload: 2.05, reserve: 4, recoil: 0.035,
    pull: 0.015, barrel: 0.5, body: 0x2a2f36,
    pattern: RECOIL_SMG, aimFov: 66,
    sound: smgSound
  },
  {
    name: 'SNIPER', damage: 45, auto: false,
    fireRate: 1.55, pellets: 1, spread: 0.025, moveSpread: 0.11,
    range: 165, mag: 5, reload: 3.2, reserve: 2, recoil: 0.25,
    pull: 0.08, barrel: 1.1, body: 0x3b4a3a,
    scope: true, scopeFov: 24, aimFov: 24,
    pattern: [[0.10, 0]],
    sound: sniperSound
  },
  {
    name: 'MOLOTOV', utilityType: 'molotov', damage: 16, radius: 4.2, throwable: true, incendiary: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0,
    range: 20, mag: 1, reload: 0, reserve: 0, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x713c24, fuse: 1.0, speed: 12,
    sound: grenadeThrowSound
  },
  {
    name: 'FLASHBANG', utilityType: 'flash', damage: 0, radius: 15, throwable: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0, range: 20, mag: 1, reload: 0, reserve: 0,
    recoil: 0, pull: 0, barrel: 0.2, body: 0xd9dce0, fuse: 1.15, speed: 16, sound: grenadeThrowSound
  },
  {
    name: 'SMOKE', utilityType: 'smoke', damage: 0, radius: 5.5, throwable: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0, range: 20, mag: 1, reload: 0, reserve: 0,
    recoil: 0, pull: 0, barrel: 0.2, body: 0x737b83, fuse: 1.1, speed: 15, sound: grenadeThrowSound
  },
  {
    name: 'RAY GUN', zombieOnly: true, rayGun: true, damage: 145, auto: false,
    fireRate: 0.19, pellets: 1, spread: 0.001, moveSpread: 0.002, range: 130,
    mag: 20, reload: 2.7, reserve: 7, recoil: 0.12, pull: 0.045,
    barrel: 0.5, body: 0x39a66c, aimFov: 62, tracerColor: 0x65ff9b,
    pattern: [[0.045,0.002],[0.05,-0.003],[0.055,0.002]], sound: rifleSound
  },
  {
    name: 'DOUBLE BARREL', zombieOnly: true, incendiary: true, damage: 8,
    auto: false, fireRate: 0.68, pellets: 12, spread: 0.088, moveSpread: 0.045,
    range: 29, mag: 2, reload: 2.65, reserve: 12, recoil: 0.24, pull: 0.075,
    barrel: 0.72, body: 0x754b2c, shellReload: 1.1, sound: shotgunSound
  },
  {
    name: 'LEFAUCHEUX M1854', zombieOnly: true, secondary: true, damage: 58, auto: false,
    fireRate: 0.38, pellets: 1, spread: 0.006, moveSpread: 0.035, range: 66,
    mag: 6, reload: 2.5, reserve: 6, recoil: 0.13, pull: 0.045,
    barrel: 0.52, body: 0x785b38, pattern: [[0.035,0],[0.04,0.002]], sound: pistolSound
  },
  {
    name: 'FN FAL', zombieOnly: true, damage: 42, auto: false,
    fireRate: 0.17, pellets: 1, spread: 0.006, moveSpread: 0.045, range: 125,
    mag: 20, reload: 2.55, reserve: 7, recoil: 0.095, pull: 0.035,
    barrel: 0.92, body: 0x735638, pattern: [[0.025,0],[0.03,0.003],[0.035,-0.002]], sound: rifleSound
  },
  {
    name: 'KONGSBERG M59', damage: 92, auto: false,
    fireRate: 1.25, pellets: 1, spread: 0.012, moveSpread: 0.075, range: 155,
    mag: 5, reload: 3.1, reserve: 3, recoil: 0.29, pull: 0.09,
    barrel: 1.12, body: 0x66543b, scope: false, aimFov: 46,
    pattern: [[0.11,0]], sound: sniperSound
  }
];

const BEAM_CORE = 0xfff6c8;

export class Weapon {
  constructor(THREE, camera, scene, targets, windows = [], enemies = null) {
    this.THREE = THREE;
    this.camera = camera;
    this.scene = scene;
    this.targets = targets;
    this.windows = windows;
    this.enemies = enemies;
    this.zombies = null;
    this.faction = 'neutral';

    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);

    this.cooldown = 0;
    this.hits = 0;
    this.effects = [];
    this.kick = 0;
    this.pull = 0;
    this.flashT = 0;
    this.flashLight = null;
    this.shotKick = 0;
    this.shotYaw = 0;
    this.shotRoll = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.walkLean = 0;
    this.lastCamYaw = camera.rotation.y;
    this.lastCamPitch = camera.rotation.x;
    this.aiming = false;
    this.aimBlend = 0;
    this.explosions = [];
    this.fireZones = [];

    // Cada dedo ou botão possui um identificador independente.
    this.trigger = false;
    this.triggerPointers = new Set();

    this.lastLabel = '';
    this.grenades = [];
    this.grenadeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    this.grenadeMat = new THREE.MeshLambertMaterial({ color: 0x4f5b3a });
    this.onExplode = null;
    this.onFireDamage = null;
    this.onUtilityShot = null;
    this.onUtilityExplode = null;
    this.onSelect = null;

    this.bobT = 0;
    this.moveAmt = 0;
    this.footstepT = 0;
    this.swapT = 0;
    this.swapDuration = 0.52;
    this.swapCooldownT = 0;
    this.hotbarOrder = [];
    this.inventoryMode = 'standard';
    this.tacticalPrimary = null;
    this.tacticalSecondary = 0;
    this.tacticalGrenade = null;
    this.aimSightParts = [];
    this.bulletHoles = [];
    this._raycastObjects = [];
    this._rayHits = [];
    this.bulletHoleGeometry = new THREE.CircleGeometry(0.038, 8);
    this.maxBulletHoles = 120;
    this.showGrenadeTrajectory = true;
    this.trajectoryLine = null;
    this.trajectoryMaterial = new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9, depthTest: true });
    this.speedFov = 0;
    this.heldGrenade = null;
    this.swapOldModel = null;
    this.equipLockT = 0;
    this.throwT = 0;
    this.lastCam = null;
    this.airborne = false;
    this.airBlend = 0;
    this.grenadeEquipT = 0;
    this.sliding = false;

    this.pumpDuration = 0.34;
this.pumpT = 0;
this.shotgunPump = null;

    this.iceCd = 0;
    this.iceWalls = [];

    this.presets = PRESETS;
    this.upgradeLevels = Array(PRESETS.length).fill(0);
    this.workshopOverride = null;
  this.state = PRESETS.map(p => ({
  ammo: p.mag,
  reloadT: 0,
  shotgunReloading: false
}));

this.shotgunReloading = false;
    this.ammo = 0;
    this.reloadT = 0;

    // Munição de reserva (além do pente), como no CS
    this.reserveAmmo = PRESETS.map(p => (p.reserve || 0) * p.mag);
    // Só o modo CS gasta a reserva; nos outros modos o pente se recompõe
    this.limitReserve = false;

    // Armas liberadas: null = todas (outros modos); no CS só as compradas
    this.allowed = null;

    // Recuo: padrão por arma, recuperado sozinho depois de soltar o gatilho
    this.shotIndex = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilHold = 0;
    this.onRecoil = null;

    // Mira de sniper
    this.scoped = false;
    this.baseFov = camera.fov;
    this.scopeBtn = null;
    this.aimPointers = new Set();
    this.mouseAimHeld = false;
    this.onAim = null;
    this.damageIndicators = [];

    // Trava usada pelo modo CS (congelado/compra/morto)
    this.locked = false;
    this.onShot = null;

    // Agachado melhora a precisão
    this.crouching = false;

    // Avisos para o HUD/CS
    this.onHitEnemy = null;
    this.onUtility = null;

    this.particles = [];
    this.particleGeo = new THREE.BoxGeometry(0.1, 0.1, 0.02);
    this.particleMats = new Map();

    this.gunBox = new THREE.BoxGeometry(1, 1, 1);
    this.gunMats = new Map();

    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe9a0,
      transparent: true,
      opacity: 0.95,
      depthTest: false
    });

    this.model = new THREE.Group();
    this.model.visible = false;
    scene.add(this.model);

    this.buildLabel();
    this.ensureHotbarSlots();

    // Troca de arma sem interferir no botão de disparo.
    document.querySelectorAll('.slot').forEach((el, i) => {
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        const index = Number(el.dataset.weaponIndex ?? el.dataset.slot ?? i);
        this.select(index);
      });
    });

    this.select(0);

    window.addEventListener('keydown', e => {
      const n = Number(e.key);
      if (n >= 1 && n <= 9) {
        const index = this.hotbarOrder[n - 1] ?? n - 1;
        this.select(index);
      }
      if (e.key === 'r' || e.key === 'R') this.startReload();
    });

    // The Training Room exposes more weapons than fit in the six HUD buttons.
    // While the game owns pointer lock, the mouse wheel cycles the full sandbox arsenal.
    window.addEventListener('wheel', e => {
      if (!document.pointerLockElement || this.inventoryMode === 'tactical' || this.hotbarOrder.length <= 6) return;
      const current = this.hotbarOrder.indexOf(this.index);
      if (current < 0) return;
      const direction = e.deltaY > 0 ? 1 : -1;
      const next = (current + direction + this.hotbarOrder.length) % this.hotbarOrder.length;
      e.preventDefault();
      this.select(this.hotbarOrder[next]);
    }, { passive: false });

    // Mira do sniper no PC: botão direito
  window.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || e.button !== 2 || e.target?.closest?.('button')) return;
  e.preventDefault();
  this.beginAim(e.pointerId);
});

// Mouse buttons are handled independently so holding RMB and pressing LMB works.
window.addEventListener('mousedown', e => {
  if (e.button !== 2 || e.target?.closest?.('button')) return;
  e.preventDefault();
  this.mouseAimHeld = true;
  this.beginAim('mouse-right');
});

window.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse') return;
  this.endAim(e.pointerId);
});

window.addEventListener('pointercancel', e => {
  this.endAim(e.pointerId);
});

window.addEventListener('mouseup', e => {
  if (e.button !== 2) return;
  this.mouseAimHeld = false;
  this.aimPointers.clear();
  this.setAiming(false);
});

window.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('blur', () => {
  this.aimPointers.clear();
  this.mouseAimHeld = false;
  this.setAiming(false);
});

    const fireBtn = document.querySelector('#fire');

    fireBtn?.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.beginTrigger(e.pointerId);
    });

window.addEventListener('pointerup', e => {
  // Only LMB release should stop firing.
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  this.endTrigger(e.pointerId);
});

window.addEventListener('pointercancel', e => {
  this.endTrigger(e.pointerId);
});

    window.addEventListener('blur', () => this.clearTriggers());

    this.bindIce();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearTriggers();
    });
  }

  // ---------- Controle independente do disparo ----------

  beginTrigger(pointerId) {
    if (pointerId == null) return;
    this.triggerPointers.add(pointerId);
    this.trigger = this.triggerPointers.size > 0;
  }

  endTrigger(pointerId) {
    if (pointerId == null) return;
    this.triggerPointers.delete(pointerId);
    this.trigger = this.triggerPointers.size > 0;
  }

  clearTriggers() {
    this.triggerPointers.clear();
    this.trigger = false;
  }

  // ---------- Interface ----------

  ensureHotbarSlots() {
    const existing = [...document.querySelectorAll('.slot')];
    if (!existing.length) return;
    existing.forEach((el, i) => {
      if (!el.dataset.boundWeaponIndex) {
        const base = Number(el.dataset.weaponIndex ?? el.dataset.slot ?? i);
        el.dataset.boundWeaponIndex = String(Number.isInteger(base) ? base : i);
      }
    });
    const parent = existing[0].parentElement;
    for (let i = existing.length; i < PRESETS.length; i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'slot';
      el.dataset.weaponIndex = String(i);
      el.dataset.boundWeaponIndex = String(i);
      el.innerHTML = `${i + 1}<small>${PRESETS[i]?.name || 'ARMA'}</small>`;
      el.dataset.slot = String(i);
      el.dataset.weaponIndex = String(i);
      el.style.cssText =
        'pointer-events:auto;min-width:38px;min-height:34px;padding:5px 8px;' +
        'border:1px solid #ffffff55;border-radius:6px;background:#101820cc;' +
        'color:#fff;font:800 12px system-ui,sans-serif;';
      parent.appendChild(el);
    }
  }

  setInventoryMode(mode = 'standard') {
    this.inventoryMode = mode === 'tactical' ? 'tactical' : 'standard';
    this.refreshHotbar();
  }

  setTacticalPrimary(index) {
    if (Number.isInteger(index) && PRESETS[index] && !PRESETS[index].throwable && index !== 0) {
      this.tacticalPrimary = index;
      this.refreshHotbar();
    }
  }

  setTacticalSecondary(index) {
    if (Number.isInteger(index) && PRESETS[index] && !PRESETS[index].throwable) {
      this.tacticalSecondary = index;
      this.refreshHotbar();
    }
  }

  setTacticalGrenade(index) {
    if (Number.isInteger(index) && PRESETS[index]?.throwable) {
      this.tacticalGrenade = index;
      this.refreshHotbar();
    }
  }

  setAllowedWeapons(indices, autoEquip = true) {
    this.allowed = indices == null ? null : new Set(indices);
    this.refreshHotbar();
    if (this.allowed && this.allowed.size === 0) {
      this.model.visible = false;
      return false;
    }
    if (autoEquip && this.allowed && !this.allowed.has(this.index)) {
      this.select(this.allowed.values().next().value);
    }
    return true;
  }

  refreshHotbar() {
    const buttons = [...document.querySelectorAll('.slot')];
    if (!buttons.length) return;
    const parent = buttons[0].parentElement;
    const allowed = this.allowed === null
      ? PRESETS.slice(0, 6).map((_, i) => i)
      : [...this.allowed].filter(i => Number.isInteger(i) && PRESETS[i]);

    if (this.inventoryMode === 'tactical') {
      const firearms = allowed.filter(i => !PRESETS[i].throwable);
      const primaries = firearms.filter(i => i !== 0 && !PRESETS[i].secondary);
      const secondaries = firearms.filter(i => i === 0 || PRESETS[i].secondary);
      const grenades = allowed.filter(i => PRESETS[i].throwable);
      if (!primaries.includes(this.tacticalPrimary)) this.tacticalPrimary = primaries[0] ?? null;
      if (!secondaries.includes(this.tacticalSecondary)) this.tacticalSecondary = secondaries.includes(0) ? 0 : (secondaries[0] ?? null);
      if (!grenades.includes(this.tacticalGrenade)) this.tacticalGrenade = grenades[0] ?? null;

      const slots = [
        { index: this.tacticalPrimary, category: 'PRIMÁRIA' },
        { index: this.tacticalSecondary, category: 'SECUNDÁRIA' },
        { index: this.tacticalGrenade, category: 'GRANADA' }
      ];
      this.hotbarOrder = slots.map(slot => Number.isInteger(slot.index) ? slot.index : -1);
      buttons.forEach((el, i) => {
        if (i >= 3) {
          el.style.display = 'none';
          el.disabled = true;
          el.setAttribute('aria-hidden', 'true');
          return;
        }
        const slot = slots[i];
        const idx = Number.isInteger(slot.index) ? slot.index : -1;
        const preset = idx >= 0 ? PRESETS[idx] : null;
        el.style.display = '';
        el.dataset.weaponIndex = String(idx);
        el.dataset.slot = String(i);
        el.disabled = idx < 0;
        el.setAttribute('aria-hidden', 'false');
        el.setAttribute('aria-pressed', String(idx === this.index));
        el.classList.toggle('on', idx === this.index);
        el.innerHTML = `${i + 1}<small>${preset ? preset.name : slot.category + ' · VAZIO'}</small>`;
        el.title = preset ? `${slot.category} · ${preset.name}` : `${slot.category} vazia`;
        el.style.opacity = idx < 0 ? '0.45' : '1';
        el.style.boxShadow = idx === this.index ? '0 0 0 2px #ffd34d88, 0 0 12px #ffd34d66' : '';
      });
      this.updateModelVisibility();
      return;
    }

    const firearmOrder = allowed.filter(i => !PRESETS[i].throwable).sort((a, b) => a - b);
    const utilityOrder = allowed.filter(i => PRESETS[i].throwable).sort((a, b) => {
      const order = { he: 0, flash: 1, smoke: 2, molotov: 3 };
      return (order[PRESETS[a].utilityType] ?? 9) - (order[PRESETS[b].utilityType] ?? 9);
    });
    this.hotbarOrder = [...firearmOrder, ...utilityOrder];
    const byIndex = new Map(buttons.map(el => [Number(el.dataset.boundWeaponIndex ?? el.dataset.weaponIndex ?? el.dataset.slot ?? -1), el]));
    const visible = this.hotbarOrder.map(i => byIndex.get(i)).filter(Boolean);
    const hidden = buttons.filter(el => !visible.includes(el));
    [...visible, ...hidden].forEach(el => parent.appendChild(el));
    visible.forEach((el, position) => {
      const i = Number(el.dataset.boundWeaponIndex ?? el.dataset.weaponIndex ?? el.dataset.slot ?? -1);
      const preset = PRESETS[i];
      el.style.display = '';
      el.disabled = false;
      el.setAttribute('aria-hidden', 'false');
      el.setAttribute('aria-pressed', String(i === this.index));
      el.classList.toggle('on', i === this.index);
      el.style.boxShadow = i === this.index ? '0 0 0 2px #ffd34d88, 0 0 12px #ffd34d66' : '';
      el.dataset.weaponIndex = String(i);
      el.dataset.slot = String(i);
      const label = preset?.name || 'ARMA';
      const short = label === 'ESPINGARDA' ? 'ESPING.' : label === 'SUBMETRALHADORA' ? 'SMG' : label.replace('GRANADA ', '');
      el.innerHTML = `${position + 1}<small>${short}</small>`;
      el.title = `${position + 1} · ${label}`;
    });
    hidden.forEach(el => {
      el.style.display = 'none';
      el.disabled = true;
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('aria-pressed', 'false');
    });
    this.updateModelVisibility();
  }

  setAiming(on) {
    on = !!on && !this.preset?.throwable;
    if (this.aiming === on) return;

    this.aiming = on;
    this.scoped = on;
    const p = this.preset;
    // The render update eases the FOV; never snap it on the input event.
    this.camera.updateMatrixWorld(true);

    if (this.scopeBtn) {
      this.scopeBtn.textContent = on ? 'SAIR DA MIRA' : 'MIRA';
      this.scopeBtn.style.background = on ? '#ff9f1c' : '#0b1218cc';
      this.scopeBtn.style.color = on ? '#1c1c1c' : '#fff';
    }
    if (this.scopeOverlay) {
      this.scopeOverlay.style.display = on && !!p.scope ? 'block' : 'none';
    }
    const crosshair = document.querySelector('#crosshair');
    if (crosshair) crosshair.style.display = on && !!p.scope ? 'none' : '';
    if (this.onAim) this.onAim(on);
    this.updateCrosshair();
  }

  // Backwards-compatible name used by the previous sniper-only UI.
  setScope(on) {
    this.setAiming(on);
  }

  toggleScope() {
    if (this.aimPointers.size) return;
    this.setAiming(!this.aiming);
  }

  beginAim(pointerId) {
    if (pointerId == null) return;
    this.aimPointers.add(pointerId);
    this.setAiming(true);
  }

  endAim(pointerId) {
    if (pointerId == null) return;
    this.aimPointers.delete(pointerId);
    if (!this.aimPointers.size) this.setAiming(false);
  }

  buildLabel() {
    if (!document.querySelector('#blockfire-weapon-fx-style')) {
      const style = document.createElement('style');
      style.id = 'blockfire-weapon-fx-style';
      style.textContent = `
        @keyframes blockfire-damage-float {
          0% { opacity: 0; translate: 0 8px; scale: .8; }
          18% { opacity: 1; }
          100% { opacity: 0; translate: 0 -48px; scale: 1.08; }
        }
      `;
      document.head.appendChild(style);
    }
    let label = document.querySelector('#weapon');

    if (!label) {
      label = document.createElement('div');
      label.style.cssText =
        'position:fixed;top:46px;right:14px;padding:4px 10px;border-radius:6px;' +
        'background:rgba(0,0,0,.35);color:#fff;font:600 13px system-ui,sans-serif;' +
        'letter-spacing:1px;z-index:5;';
      document.body.appendChild(label);
    }

    label.style.pointerEvents = 'auto';
    label.style.cursor = 'pointer';
    label.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.select((this.index + 1) % PRESETS.length);
    });
    this.label = label;

    const crosshair = document.querySelector('#crosshair');
    if (crosshair) {
      crosshair.replaceChildren();
      crosshair.style.cssText =
        'position:fixed;left:50%;top:50%;width:0;height:0;transform:translate(-50%,-50%);' +
        'z-index:9;pointer-events:none;--bf-ch-gap:4px;--bf-ch-length:7px;';
      const pieces = [
        'left:-1px;top:calc(-1 * var(--bf-ch-gap) - var(--bf-ch-length));width:2px;height:var(--bf-ch-length);',
        'left:-1px;top:var(--bf-ch-gap);width:2px;height:var(--bf-ch-length);',
        'left:calc(-1 * var(--bf-ch-gap) - var(--bf-ch-length));top:-1px;width:var(--bf-ch-length);height:2px;',
        'left:var(--bf-ch-gap);top:-1px;width:var(--bf-ch-length);height:2px;'
      ];
      for (const css of pieces) {
        const line = document.createElement('span');
        line.style.cssText = 'position:absolute;background:#fff;border-radius:1px;box-shadow:0 1px 2px #000b;' + css;
        crosshair.appendChild(line);
      }
      const dot = document.createElement('span');
      dot.style.cssText = 'position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #000b;';
      crosshair.appendChild(dot);
    }
    this.updateCrosshair();

    // Hold-to-aim works on touch; desktop aiming is held with right mouse.
    if (!this.scopeBtn) {
      const b = document.createElement('button');
      b.textContent = 'MIRA';
      b.style.cssText =
        'position:fixed;top:76px;right:14px;padding:7px 11px;border:0;border-radius:6px;' +
        'background:#0b1218cc;color:#fff;font:800 12px system-ui,Arial,sans-serif;' +
        'z-index:6;pointer-events:auto;display:block;touch-action:none;';
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        b.setPointerCapture?.(e.pointerId);
        this.beginAim(e.pointerId);
      });
      const release = e => this.endAim(e.pointerId);
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      document.body.appendChild(b);
      this.scopeBtn = b;
    }

    // Sniper-only scope reticle. Other guns retain the normal crosshair.
    this.scopeOverlay = document.querySelector('#sniper-scope');
    if (!this.scopeOverlay) {
      const scope = document.createElement('div');
      scope.id = 'sniper-scope';
      scope.style.cssText =
        'position:fixed;inset:0;display:none;z-index:8;pointer-events:none;' +
        'background:radial-gradient(circle,transparent 0 34%,rgba(0,0,0,.82) 35% 100%);';
      const reticle = document.createElement('div');
      reticle.style.cssText =
        'position:absolute;left:50%;top:50%;width:min(78vw,78vh);height:min(78vw,78vh);' +
        'transform:translate(-50%,-50%);border:2px solid rgba(20,20,20,.95);' +
        'border-radius:50%;box-shadow:0 0 0 1px #ffffff88,inset 0 0 0 1px #ffffff66;';
      const v = document.createElement('div');
      v.style.cssText = 'position:absolute;left:50%;top:0;bottom:0;width:1px;background:#222;';
      const h = document.createElement('div');
      h.style.cssText = 'position:absolute;top:50%;left:0;right:0;height:1px;background:#222;';
      const dot = document.createElement('div');
      dot.style.cssText = 'position:absolute;left:50%;top:50%;width:5px;height:5px;border:1px solid #111;border-radius:50%;transform:translate(-50%,-50%);';
      reticle.append(v, h, dot);
      scope.appendChild(reticle);
      document.body.appendChild(scope);
      this.scopeOverlay = scope;
    }

    // Hit numbers float at the point struck and are independent of the HUD.
    if (!document.querySelector('#damage-indicators')) {
      const layer = document.createElement('div');
      layer.id = 'damage-indicators';
      layer.style.cssText = 'position:fixed;inset:0;z-index:12;pointer-events:none;overflow:hidden;';
      document.body.appendChild(layer);
    }
  }

  updateLabel() {
    const p = this.preset;
    this.refreshHotbar();
    if (this.allowed && this.allowed.size === 0) {
      this.label.textContent = 'SEM ARMA EQUIPADA';
      if (this.scopeBtn) this.scopeBtn.style.display = 'none';
      if (this.scopeOverlay) this.scopeOverlay.style.display = 'none';
      const ammoEl = document.querySelector('#ammo');
      if (ammoEl) ammoEl.textContent = '—';
      return;
    }

    if (this.scopeBtn) {
      this.scopeBtn.style.display = 'block';
      this.scopeBtn.textContent = this.aiming ? 'SAIR DA MIRA' : 'MIRA';
    }
    const reserve = this.reserveAmmo[this.index] || 0;
    const showReserve = this.limitReserve && p.reserve !== 0;
    const ammoText = this.reloadT > 0
      ? 'RECARREGANDO'
      : (showReserve ? `${this.ammo}/${reserve}` : `${this.ammo}/${p.mag}`);

    const hotbarPosition = this.hotbarOrder.indexOf(this.index);
    const displayedSlot = hotbarPosition >= 0 ? hotbarPosition + 1 : this.index + 1;
    const papLevel = this.upgradeLevels?.[this.index] || 0;
    const weaponName = papLevel > 0 ? `${p.name} · PAP ${papLevel}` : p.name;
    const text = `${weaponName} ${ammoText} (${displayedSlot})`;

    if (text !== this.lastLabel) {
      this.label.textContent = text;
      this.lastLabel = text;

      const ammoEl = document.querySelector('#ammo');
      if (ammoEl) ammoEl.textContent = ammoText;

      document.querySelectorAll('.slot').forEach(el => {
        const slotWeaponIndex = Number(el.dataset.weaponIndex ?? el.dataset.slot ?? -1);
        el.classList.toggle('on', slotWeaponIndex === this.index);
        el.style.boxShadow = slotWeaponIndex === this.index
          ? '0 0 0 2px #ffd34d88, 0 0 12px #ffd34d66'
          : '';
      });
    }
  }

  // ---------- Modelo da arma ----------

gunMat(color) {
  if (!this.gunMats.has(color)) {
    this.gunMats.set(
      color,
      new this.THREE.MeshLambertMaterial({
        color,
        side: this.THREE.FrontSide,
        depthTest: true,
        depthWrite: true,
        transparent: false,
        flatShading: true
      })
    );
  }

  return this.gunMats.get(color);
}

  gunPart(color, x, y, z, sx, sy, sz, parent = null) {
    const m = new this.THREE.Mesh(this.gunBox, this.gunMat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || this.weaponGroup || this.model).add(m);
    return m;
  }


createGrenadeMesh(type) {
  const T = this.THREE;
  const group = new T.Group();

  const add = (color, x, y, z, sx, sy, sz) => {
    const mesh = new T.Mesh(
      new T.BoxGeometry(sx, sy, sz),
      new T.MeshLambertMaterial({ color })
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);

    return mesh;
  };

  if (type === 'he') {
    // HE fragmentation grenade.
    add(0x53633a, 0, 0, 0, 0.27, 0.30, 0.23);

    // Fragmentation ridges.
    add(0x687648, -0.105, 0, 0, 0.035, 0.20, 0.24);
    add(0x687648, 0.105, 0, 0, 0.035, 0.20, 0.24);
    add(0x435131, 0, -0.105, 0, 0.28, 0.035, 0.24);

    // Fuse assembly.
    add(0x30372a, 0, 0.17, 0, 0.15, 0.06, 0.15);
    add(0xa9a88b, 0, 0.22, 0, 0.09, 0.045, 0.09);

    // Safety lever and pin.
    add(0x252a23, 0.15, 0.025, 0, 0.04, 0.28, 0.08);
    add(0xb9a66b, 0.17, 0.18, 0.04, 0.045, 0.07, 0.07);

  } else if (type === 'molotov') {
    // Glass bottle.
    add(0x435c39, 0, -0.035, 0, 0.25, 0.28, 0.20);

    // Bottle shoulders.
    add(0x526b43, 0, 0.13, 0, 0.18, 0.12, 0.16);

    // Neck and cap.
    add(0x3b5032, 0, 0.235, 0, 0.09, 0.12, 0.09);
    add(0x34261d, 0, 0.31, 0, 0.11, 0.045, 0.11);

    // Cloth around the neck.
    add(0xd5c29a, 0, 0.28, 0.045, 0.14, 0.07, 0.045);
    add(0xb9a27b, 0, 0.34, 0, 0.08, 0.11, 0.08);

    // Flame.
    add(0xd85b20, 0, 0.405, 0, 0.075, 0.12, 0.055);
    add(0xffb83d, 0, 0.465, 0, 0.04, 0.075, 0.035);

  } else if (type === 'flash') {
    add(0xd8dde0, 0, 0, 0, 0.23, 0.34, 0.22);

    add(0x343b40, 0, 0.19, 0, 0.25, 0.055, 0.24);
    add(0x343b40, 0, -0.19, 0, 0.25, 0.055, 0.24);

    add(0x343a3e, 0, 0.055, 0, 0.24, 0.055, 0.23);

    add(0xd9b832, 0, -0.055, 0.115, 0.20, 0.025, 0.012);

    add(0x777f83, 0.145, 0.16, 0, 0.035, 0.09, 0.06);
    add(0xaaaeb0, 0.18, 0.205, 0, 0.07, 0.025, 0.025);

  } else if (type === 'smoke') {
    add(0x64736a, 0, 0, 0, 0.27, 0.35, 0.23);

    add(0x303a35, 0, 0.19, 0, 0.28, 0.055, 0.24);
    add(0x303a35, 0, -0.19, 0, 0.28, 0.055, 0.24);

    add(0x414d46, 0, 0.09, 0, 0.28, 0.035, 0.24);
    add(0x414d46, 0, -0.09, 0, 0.28, 0.035, 0.24);

    add(0xadb6a6, 0, 0.01, 0.12, 0.15, 0.075, 0.012);
    add(0x303a35, 0, 0.01, 0.13, 0.09, 0.018, 0.012);

    add(0x252d29, 0, 0.235, 0, 0.12, 0.045, 0.12);
    add(0xb5a678, 0.15, 0.18, 0, 0.04, 0.08, 0.06);
  }

  return group;
}

  setFaction(faction = 'neutral') {
    const next = faction === 'T' || faction === 'CT' ? faction : 'neutral';
    if (this.faction === next) return;
    this.faction = next;
    if (this.preset) this.buildModel(this.preset);
  }

  buildModel(p) {
    const T = this.THREE; // Local Three.js alias used by weapon-specific model branches.
    const weaponIndex = PRESETS.indexOf(p);
    if (weaponIndex >= 0) this.workshopOverride = getWeaponWorkshopSettings(weaponIndex) || this.workshopOverride || null;
    this.flashLight = null;
    this.shotgunPump = null;
    this.heldGrenade = null;
    this.magazineGroup = null;
    this.pistolSlideGroup = null;
    this.sniperBolt = null;
    this.aimSightParts = [];
    this.pumpT = 0;
    while (this.model.children.length) {
      const child = this.model.children[0];
      this.model.remove(child);
    }

this.weaponGroup = new this.THREE.Group();
this.weaponGroup.name = 'weapon';

this.handGroup = new this.THREE.Group();
this.handGroup.name = 'leftHand';

this.rightHandGroup = new this.THREE.Group();
this.rightHandGroup.name = 'rightHand';

const tube = (
  color, x, y, z, radius, length,
  parent = this.weaponGroup
) => {
  const mesh = new this.THREE.Mesh(
    new this.THREE.CylinderGeometry(radius, radius, length, 8),
    this.gunMat(color)
  );

  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  parent.add(mesh);
  return mesh;
};

this.model.add(
  this.weaponGroup,
  this.handGroup,
  this.rightHandGroup
);
    this.muzzle = new this.THREE.Object3D();
    this.muzzle.name = 'muzzle';
    this.weaponGroup.add(this.muzzle);

    const part = (color, x, y, z, sx, sy, sz, parent = this.weaponGroup) =>
      this.gunPart(color, x, y, z, sx, sy, sz, parent);
    const sightPart = (color, x, y, z, sx, sy, sz) => {
      const mesh = part(color, x, y, z, sx, sy, sz);
      this.aimSightParts.push(mesh);
      return mesh;
    };
    const metal = 0x242a31;
    const dark = 0x15191e;
    const rubber = 0x202328;
    const skin = 0xd9a77e;
    const trim = 0x8c969d;
    const body = p.body || 0x30363c;

    if (p.throwable) {
      const heldGrenade = this.createGrenadeMesh(p.utilityType || 'he');
      heldGrenade.position.set(0.045, -0.10, -0.24);
      heldGrenade.scale.setScalar(0.9);
      this.rightHandGroup.add(heldGrenade);
      this.heldGrenade = heldGrenade;
      part(skin, 0.16, -0.25, -0.12, 0.25, 0.19, 0.34, this.rightHandGroup);
      part(skin, 0.12, -0.16, -0.30, 0.20, 0.16, 0.22, this.rightHandGroup);
      this.muzzle.position.set(0.19, -0.18, -0.4);
      this.createTrajectoryLine();
      this.flash = new this.THREE.Group();
      this.flash.visible = false;
      this.muzzle.add(this.flash);
      this.flashT = 0;
      return;
    }

  switch (p.name) {

  case 'PISTOLA': {

    // Main lower frame.
    part(body, 0, -0.005, -0.24, 0.17, 0.13, 0.43);

    // Complete moving slide assembly for the pistol-specific reload finish.
    this.pistolSlideGroup = new this.THREE.Group();
    this.weaponGroup.add(this.pistolSlideGroup);
    part(0x353d45, 0, 0.085, -0.27, 0.165, 0.085, 0.52, this.pistolSlideGroup);
    part(0x252b31, 0, 0.13, -0.27, 0.14, 0.025, 0.47, this.pistolSlideGroup);

    // Front and rear slide sections.
    part(0x252b31, 0, 0.075, -0.51, 0.17, 0.08, 0.07, this.pistolSlideGroup);
    part(0x252b31, 0, 0.075, -0.035, 0.17, 0.08, 0.07, this.pistolSlideGroup);

    // Barrel.
    tube(metal, 0, 0.025, -0.58, 0.042, 0.43);
    tube(dark, 0, 0.025, -0.80, 0.048, 0.035);

    // Muzzle opening.
    part(0x080b0e, 0, 0.025, -0.822, 0.055, 0.055, 0.018);

    // Ejection port.
    part(0x10151a, 0.085, 0.075, -0.30, 0.012, 0.043, 0.15, this.pistolSlideGroup);
    part(0x8c969d, 0.092, 0.076, -0.30, 0.008, 0.025, 0.08, this.pistolSlideGroup);

    // Slide serrations.
    for (let i = 0; i < 5; i++) {
      const z = -0.055 - i * 0.035;

      part(0x171c21, 0.085, 0.075, z, 0.012, 0.052, 0.015, this.pistolSlideGroup);
      part(0x171c21, -0.085, 0.075, z, 0.012, 0.052, 0.015, this.pistolSlideGroup);
    }

    // Front sight.
    part(dark, 0, 0.151, -0.49, 0.045, 0.035, 0.035, this.pistolSlideGroup);

    // Rear sight.
    part(dark, 0, 0.151, -0.06, 0.065, 0.035, 0.045, this.pistolSlideGroup);
    part(0x9aa1a5, 0, 0.169, -0.06, 0.018, 0.012, 0.025, this.pistolSlideGroup);

    // Grip.
    const grip = part(rubber, 0, -0.16, -0.025, 0.135, 0.30, 0.17);
    grip.rotation.x = -0.16;

    // Grip side panels.
    part(0x30353a, 0.073, -0.16, -0.025, 0.018, 0.22, 0.15);
    part(0x30353a, -0.073, -0.16, -0.025, 0.018, 0.22, 0.15);

    // Grip grooves.
    for (let i = 0; i < 4; i++) {
      part(dark, 0.085, -0.09 - i * 0.045, -0.025, 0.01, 0.014, 0.105);
      part(dark, -0.085, -0.09 - i * 0.045, -0.025, 0.01, 0.014, 0.105);
    }

    // Detachable magazine nested in the grip.
    this.magazineGroup = new this.THREE.Group();
    this.magazineGroup.name = 'magazine';
    this.weaponGroup.add(this.magazineGroup);
    part(0x20262b, 0, -0.245, -0.025, 0.105, 0.19, 0.13, this.magazineGroup);
    part(0x11161a, 0, -0.345, -0.025, 0.125, 0.035, 0.15, this.magazineGroup);

    // Trigger guard.
    part(metal, 0, -0.115, -0.20, 0.105, 0.035, 0.16);
    part(dark, 0, -0.085, -0.23, 0.025, 0.065, 0.025);

    // Safety controls.
    part(0x8c969d, 0.095, 0.005, -0.10, 0.025, 0.045, 0.065);
    part(0x171c21, -0.095, 0.005, -0.10, 0.025, 0.045, 0.065);

    // Under-barrel accessory rail.
    part(dark, 0, -0.09, -0.42, 0.09, 0.025, 0.20);

    this.muzzle.position.set(0, 0.025, -0.84);
    break;
  }

  case 'RIFLE': {

    // Rear stock.
    part(0x30372c, 0, -0.015, 0.36, 0.17, 0.17, 0.37);
    part(0x202521, 0, -0.015, 0.56, 0.19, 0.20, 0.085);

    // Stock adjustment section.
    part(0x171c20, 0, 0.035, 0.20, 0.12, 0.07, 0.20);
    part(0x202521, 0, 0.10, 0.36, 0.12, 0.045, 0.27);

    // Stock adjustment holes.
    for (let i = 0; i < 3; i++) {
      part(dark, 0.09, -0.005, 0.23 + i * 0.075, 0.012, 0.035, 0.035);
    }

    // Receiver.
    part(0x384337, 0, 0.005, -0.28, 0.19, 0.19, 0.48);
    part(0x30383a, 0, 0.095, -0.28, 0.18, 0.045, 0.43);

    // Upper receiver.
    part(0x30383b, 0, 0.135, -0.30, 0.15, 0.045, 0.40);

    // Handguard.
    part(0x303a2d, 0, 0.005, -0.79, 0.19, 0.17, 0.66);
    part(0x242d25, 0, -0.005, -0.79, 0.20, 0.11, 0.63);

    // Internal barrel.
    tube(metal, 0, 0.015, -1.31, 0.034, 0.54);

    // Flash hider.
    tube(dark, 0, 0.015, -1.60, 0.055, 0.12);

    part(dark, 0, 0.015, -1.665, 0.065, 0.065, 0.035);

    // Barrel gas block.
    part(0x252b30, 0, 0.025, -1.075, 0.125, 0.12, 0.10);

    // Gas system.
    tube(0x20262b, 0, 0.085, -1.06, 0.018, 0.20);

    // Three broad risers bridge the handguard/receiver into a continuous top rail.
    for (const z of [-0.30, -0.78, -1.18]) {
      part(0x252b30, 0, 0.116, z, 0.105, 0.065, 0.12);
    }
    // Full-length top rail sits into the risers instead of floating above the handguard.
    part(dark, 0, 0.153, -0.78, 0.115, 0.035, 1.28);

    // Top rail teeth.
    for (let i = 0; i < 12; i++) {
      part(0x41484d, 0, 0.178, -0.20 - i * 0.105, 0.12, 0.020, 0.025);
    }

    // Side rails.
    part(0x1e252a, 0.105, 0.005, -0.79, 0.025, 0.12, 0.58);
    part(0x1e252a, -0.105, 0.005, -0.79, 0.025, 0.12, 0.58);

    // Rail grooves.
    for (let i = 0; i < 8; i++) {
      const z = -0.53 - i * 0.07;

      part(0x11171b, 0.119, 0.005, z, 0.012, 0.045, 0.025);
      part(0x11171b, -0.119, 0.005, z, 0.012, 0.045, 0.025);
    }

    // Detachable curved magazine.
    this.magazineGroup = new this.THREE.Group();
    this.magazineGroup.name = 'magazine';
    this.weaponGroup.add(this.magazineGroup);
    part(0x202629, 0, -0.205, -0.28, 0.15, 0.31, 0.18, this.magazineGroup);
    part(0x151a1e, 0, -0.365, -0.28, 0.17, 0.035, 0.19, this.magazineGroup);
    part(0x252b2d, 0, -0.29, -0.365, 0.13, 0.15, 0.035, this.magazineGroup);
    for (let i = 0; i < 5; i++) {
      part(0x41484a, 0, -0.13 - i * 0.045, -0.375, 0.12, 0.012, 0.012, this.magazineGroup);
    }

    // Pistol grip.
    const grip = part(rubber, 0, -0.18, -0.005, 0.125, 0.28, 0.17);
    grip.rotation.x = -0.20;

    // Grip base.
    part(0x15191d, 0, -0.32, -0.005, 0.13, 0.035, 0.18);

    // Trigger guard and trigger.
    part(metal, 0, -0.125, -0.18, 0.12, 0.035, 0.17);
    part(dark, 0, -0.09, -0.21, 0.025, 0.07, 0.03);

    // Ejection port.
    part(0x101519, 0.101, 0.045, -0.30, 0.015, 0.065, 0.16);
    part(0x8c969d, 0.112, 0.045, -0.30, 0.01, 0.035, 0.09);

    // Charging handle.
    part(0x858c8f, 0.12, 0.095, -0.12, 0.045, 0.04, 0.10);

    // Front sight.
    sightPart(dark, 0, 0.205, -1.02, 0.065, 0.085, 0.07);
    sightPart(0x171b20, 0, 0.245, -1.02, 0.025, 0.045, 0.025);

    // Rear sight is kept below the sightline and hidden during ADS.
    sightPart(dark, 0, 0.205, -0.13, 0.07, 0.075, 0.06);

    // Sling attachment points.
    part(0x858c8f, 0.105, -0.005, 0.19, 0.045, 0.055, 0.055);
    part(0x858c8f, -0.105, -0.005, 0.19, 0.045, 0.055, 0.055);

    this.muzzle.position.set(0, 0.015, -1.69);
    break;
  }


  case 'ESPINGARDA': {

    // Rear stock and butt plate; the front of the stock overlaps the receiver tang.
    part(0x684c32, 0, 0.005, 0.16, 0.17, 0.17, 0.50);
    part(0x20252a, 0, 0.005, 0.435, 0.19, 0.20, 0.075);
    // Tang bridges the receiver and stock with a small overlap to eliminate a visible gap.
    part(0x252b30, 0, 0.005, -0.055, 0.12, 0.12, 0.34);
    part(0x383e3d, 0, 0.105, 0.16, 0.14, 0.045, 0.34);

    // Receiver.
    part(0x30363b, 0, 0.01, -0.28, 0.19, 0.19, 0.47);
    part(0x252b30, 0, 0.115, -0.28, 0.17, 0.04, 0.40);

    // Ejection port.
    part(dark, 0.098, 0.025, -0.30, 0.015, 0.075, 0.19);
    part(trim, 0.11, 0.025, -0.30, 0.012, 0.035, 0.12);

    // Bolt handle: a mounting plate overlaps the receiver so the knob is not floating.
    part(0x252b30, 0.105, 0.045, -0.12, 0.045, 0.085, 0.105);
    part(0x8c969d, 0.145, 0.045, -0.12, 0.075, 0.045, 0.045);
    part(dark, 0.178, 0.045, -0.12, 0.035, 0.06, 0.06);

    // Long barrel.
    tube(0x252b30, 0, 0.035, -0.91, 0.043, 1.18);

    // Muzzle.
    tube(0x151a1e, 0, 0.035, -1.525, 0.055, 0.12);
    part(0x080b0e, 0, 0.035, -1.59, 0.065, 0.065, 0.025);

    // Magazine tube beneath the barrel.
    tube(0x20262b, 0, -0.11, -0.90, 0.035, 1.05);

    // Low-poly hexagonal magazine-tube end cap (not a square block).
    const tubeCap = new this.THREE.Mesh(
      new this.THREE.CylinderGeometry(0.052, 0.052, 0.075, 6),
      this.gunMat(0x171c20)
    );
    tubeCap.rotation.x = Math.PI / 2;
    tubeCap.position.set(0, -0.11, -1.455);
    tubeCap.castShadow = true;
    this.weaponGroup.add(tubeCap);

    // Pump assembly.
    this.shotgunPump = new this.THREE.Group();
    this.shotgunPump.name = 'pump';
    this.weaponGroup.add(this.shotgunPump);

    // Fore-end handguard.
    part(0x765335, 0, -0.125, -0.72, 0.205, 0.145, 0.43, this.shotgunPump);

    // Fore-end protective upper section.
    part(0x24292d, 0, -0.045, -0.72, 0.19, 0.035, 0.42, this.shotgunPump);

    // Fore-end grooves.
    for (let i = 0; i < 6; i++) {
      part(
        0x4e3726,
        0,
        -0.055,
        -0.53 - i * 0.065,
        0.21,
        0.012,
        0.018,
        this.shotgunPump
      );
    }

    // Pump side panels.
    part(0x906b43, 0.108, -0.13, -0.72, 0.012, 0.085, 0.35, this.shotgunPump);
    part(0x906b43, -0.108, -0.13, -0.72, 0.012, 0.085, 0.35, this.shotgunPump);

    // Pump mounting tube.
    tube(0x171c20, 0, -0.10, -0.76, 0.018, 0.50, this.shotgunPump);

    // Pistol grip.
    const grip = part(rubber, 0, -0.18, -0.005, 0.13, 0.28, 0.18);
    grip.rotation.x = -0.18;

    // Grip panels.
    part(0x353a3c, 0.075, -0.18, -0.005, 0.016, 0.21, 0.15);
    part(0x353a3c, -0.075, -0.18, -0.005, 0.016, 0.21, 0.15);

    // Trigger and trigger guard.
    part(metal, 0, -0.12, -0.19, 0.11, 0.035, 0.16);
    part(dark, 0, -0.085, -0.22, 0.025, 0.065, 0.025);

    // Top rail is seated on two low risers instead of floating above receiver.
    part(0x20262b, 0, 0.112, -0.48, 0.10, 0.045, 0.16);
    part(0x20262b, 0, 0.112, -0.79, 0.10, 0.045, 0.16);
    part(dark, 0, 0.132, -0.65, 0.095, 0.035, 0.67);

    // Rail teeth.
    for (let i = 0; i < 7; i++) {
      part(0x4b5155, 0, 0.157, -0.38 - i * 0.085, 0.10, 0.020, 0.024);
    }

    // Front sight has a base seated on the barrel; rear sight sits on the rail.
    part(0x20262b, 0, 0.108, -1.40, 0.085, 0.075, 0.10);
    sightPart(dark, 0, 0.178, -1.40, 0.055, 0.075, 0.045);
    sightPart(dark, 0, 0.182, -0.20, 0.085, 0.065, 0.045);
    sightPart(0x8c969d, 0, 0.182, -0.20, 0.045, 0.035, 0.05);

    // Sling attachment points.
    part(trim, 0.10, -0.01, 0.26, 0.035, 0.06, 0.06);

    this.muzzle.position.set(0, 0.035, -1.61);
    break;
  }

  case 'SUBMETRALHADORA': {

    // Compact rear folding stock.
    part(0x252b30, 0, 0.015, 0.24, 0.13, 0.13, 0.30);
    part(0x171c20, 0, 0.015, 0.43, 0.15, 0.16, 0.10);

    // Stock hinge.
    part(0x8c969d, 0, 0.015, 0.075, 0.17, 0.10, 0.10);

    // Main receiver.
    part(0x303740, 0, 0.015, -0.23, 0.19, 0.20, 0.50);
    part(0x242a31, 0, 0.11, -0.25, 0.16, 0.035, 0.43);

    // Compact front receiver.
    part(0x272d34, 0, 0.015, -0.57, 0.15, 0.15, 0.19);

    // Barrel.
    tube(metal, 0, 0.025, -0.81, 0.032, 0.40);
    tube(dark, 0, 0.025, -1.025, 0.045, 0.08);

    // Muzzle crown.
    part(0x080b0e, 0, 0.025, -1.07, 0.055, 0.055, 0.025);

    // Front handguard.
    part(0x242a31, 0, -0.04, -0.57, 0.17, 0.12, 0.20);

    // Cooling vents.
    for (let i = 0; i < 5; i++) {
      const z = -0.48 - i * 0.035;

      part(dark, 0.09, 0.015, z, 0.012, 0.035, 0.02);
      part(dark, -0.09, 0.015, z, 0.012, 0.035, 0.02);
    }

    // Long top rail.
    part(dark, 0, 0.15, -0.37, 0.12, 0.035, 0.72);

    for (let i = 0; i < 7; i++) {
      part(0x444c53, 0, 0.175, -0.10 - i * 0.095, 0.12, 0.020, 0.025);
    }

    // Compact optic is mounted low; it is hidden while ADS so the reticle stays clear.
    sightPart(0x171c21, 0, 0.205, -0.24, 0.105, 0.09, 0.17);
    sightPart(0x303840, 0, 0.205, -0.24, 0.08, 0.065, 0.13);
    sightPart(0x101519, 0, 0.205, -0.33, 0.085, 0.07, 0.025);
    sightPart(0x101519, 0, 0.205, -0.15, 0.085, 0.07, 0.025);

    // Detachable compact magazine.
    this.magazineGroup = new this.THREE.Group();
    this.magazineGroup.name = 'magazine';
    this.weaponGroup.add(this.magazineGroup);
    part(0x20262b, 0, -0.22, -0.035, 0.12, 0.27, 0.15, this.magazineGroup);
    part(0x151a1f, 0, -0.36, -0.035, 0.14, 0.035, 0.17, this.magazineGroup);
    for (let i = 0; i < 5; i++) {
      part(0x464d52, 0, -0.14 - i * 0.04, -0.118, 0.09, 0.012, 0.012, this.magazineGroup);
    }

    // Grip panels.
    part(rubber, 0.075, -0.15, -0.02, 0.018, 0.21, 0.13);
    part(rubber, -0.075, -0.15, -0.02, 0.018, 0.21, 0.13);

    // Trigger guard.
    part(metal, 0, -0.115, -0.18, 0.105, 0.035, 0.14);
    part(dark, 0, -0.085, -0.20, 0.025, 0.065, 0.025);

    // Charging handle.
    part(trim, 0.11, 0.06, -0.31, 0.055, 0.045, 0.07);

    // Selector switch.
    part(0x8c969d, 0.105, 0.005, -0.08, 0.025, 0.055, 0.065);

    // Front sling attachment.
    part(0x8c969d, -0.095, -0.025, -0.56, 0.035, 0.07, 0.055);

    this.muzzle.position.set(0, 0.025, -1.08);
    break;
  }

  case 'KONGSBERG M59': {
    part(0x70563a, 0, -0.015, 0.36, 0.18, 0.20, 0.62);
    part(0x30383a, 0, -0.015, -0.16, 0.19, 0.19, 0.52);
    part(0x171d20, 0, 0.12, -0.18, 0.14, 0.055, 0.38);
    tube(metal, 0, 0.025, -1.22, 0.043, 1.5);
    part(0x242a2d, 0, 0.18, -0.36, 0.12, 0.08, 0.52);
    // Compact conventional optic with short mounts; aiming keeps the regular HUD crosshair.
    tube(0x171d20, 0, 0.30, -0.34, 0.064, 0.56);
    tube(0x30383a, 0, 0.30, -0.08, 0.083, 0.07);
    tube(0x30383a, 0, 0.30, -0.60, 0.083, 0.07);
    part(0x20272a, 0, 0.235, -0.34, 0.13, 0.055, 0.40);
    const opticLens = new T.Mesh(new T.CircleGeometry(0.052, 12), new T.MeshBasicMaterial({ color: 0x6d8b8d, transparent: true, opacity: 0.55 }));
    opticLens.position.set(0, 0.30, -0.055); this.weaponGroup.add(opticLens);
    part(0x30383a, 0, 0.21, -0.08, 0.12, 0.10, 0.10);
    part(0x70563a, 0, -0.22, 0.34, 0.16, 0.24, 0.36);
    part(0x242a2d, 0.13, 0.02, -0.28, 0.22, 0.045, 0.08);
    this.muzzle.position.set(0, 0.025, -1.95);
    break;
  }

  case 'SNIPER': {

    part(0x3b4938, 0, -0.015, 0.35, 0.18, 0.19, 0.58);

    part(0x242a2b, 0, -0.015, 0.65, 0.20, 0.23, 0.09);

    part(0x101519, 0, -0.015, 0.705, 0.19, 0.19, 0.035);

    part(0x525d4d, 0, 0.12, 0.30, 0.15, 0.07, 0.36);

    part(0x171d20, 0, 0.09, 0.10, 0.09, 0.035, 0.28);

    part(0x424d3d, 0, 0.005, -0.28, 0.19, 0.20, 0.56);
    part(0x303a32, 0, 0.105, -0.28, 0.17, 0.045, 0.50);

    part(0x303a32, 0.098, 0.015, -0.28, 0.025, 0.12, 0.37);
    part(0x303a32, -0.098, 0.015, -0.28, 0.025, 0.12, 0.37);

    tube(metal, 0, 0.025, -1.28, 0.041, 1.42);

    part(0x252c30, 0, 0.025, -0.72, 0.095, 0.095, 0.13);

    tube(0x20262b, 0, 0.025, -2.04, 0.055, 0.15);

    part(0x080c0f, 0.052, 0.025, -2.04, 0.012, 0.045, 0.075);
    part(0x080c0f, -0.052, 0.025, -2.04, 0.012, 0.045, 0.075);

    part(0x171d20, 0, 0.025, -1.68, 0.09, 0.09, 0.035);
    part(0x171d20, 0, 0.025, -1.78, 0.09, 0.09, 0.035);

    part(dark, 0, 0.16, -0.40, 0.12, 0.035, 0.65);

    // Two solid risers overlap both the rail and scope tube.
    part(0x252b30, 0, 0.205, -0.23, 0.13, 0.105, 0.095);
    part(0x252b30, 0, 0.205, -0.59, 0.13, 0.105, 0.095);

    tube(0x171c21, 0, 0.30, -0.40, 0.075, 0.58);

    tube(0x252b30, 0, 0.30, -0.075, 0.085, 0.14);
    tube(0x101519, 0, 0.30, -0.005, 0.078, 0.028);

    tube(0x252b30, 0, 0.30, -0.72, 0.105, 0.14);
    tube(0x101519, 0, 0.30, -0.79, 0.095, 0.028);

    tube(0x252b30, 0.09, 0.30, -0.40, 0.052, 0.14);
    part(0x8c969d, 0.09, 0.375, -0.40, 0.035, 0.025, 0.045);

    part(0x252b30, 0.11, 0.30, -0.52, 0.045, 0.06, 0.075);

    this.sniperBolt = new T.Group();
    this.sniperBolt.name = 'bolt';
    this.weaponGroup.add(this.sniperBolt);
    part(0x8c969d, 0.13, 0.015, -0.16, 0.09, 0.04, 0.045, this.sniperBolt);
    part(0x171c20, 0.17, 0.015, -0.16, 0.045, 0.065, 0.06, this.sniperBolt);

    part(0x252b30, 0, 0.075, -0.15, 0.11, 0.055, 0.18);

    const grip = part(rubber, 0, -0.18, -0.015, 0.14, 0.29, 0.18);
    grip.rotation.x = -0.18;

    part(0x444b45, 0.08, -0.18, -0.015, 0.018, 0.23, 0.15);
    part(0x444b45, -0.08, -0.18, -0.015, 0.018, 0.23, 0.15);

    part(0x242b2c, 0, -0.22, -0.30, 0.14, 0.29, 0.18);
    part(0x171c20, 0, -0.37, -0.30, 0.16, 0.04, 0.20);

    for (let i = 0; i < 4; i++) {
      part(0x444b45, 0, -0.15 - i * 0.05, -0.395, 0.12, 0.012, 0.012);
    }

    part(metal, 0, -0.12, -0.19, 0.11, 0.035, 0.16);
    part(dark, 0, -0.085, -0.22, 0.025, 0.065, 0.025);

    part(0x252b30, 0, -0.07, -1.10, 0.14, 0.085, 0.11);

    const bipodLeft = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.39, 6), this.gunMat(0x252b30));
    bipodLeft.position.set(-0.075, -0.245, -1.11);
    bipodLeft.rotation.z = 0.20; bipodLeft.castShadow = true; this.weaponGroup.add(bipodLeft);
    const bipodRight = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.39, 6), this.gunMat(0x252b30));
    bipodRight.position.set(0.075, -0.245, -1.11);
    bipodRight.rotation.z = -0.20; bipodRight.castShadow = true; this.weaponGroup.add(bipodRight);
    part(rubber, -0.11, -0.435, -1.11, 0.085, 0.04, 0.075);
    part(rubber, 0.11, -0.435, -1.11, 0.085, 0.04, 0.075);

    part(trim, 0.10, -0.04, 0.25, 0.04, 0.06, 0.06);

    this.muzzle.position.set(0, 0.025, -2.13);
    break;
  }


  case 'RAY GUN': {
    part(0x20272b, 0, 0.015, -0.34, 0.25, 0.24, 0.62);
    part(0x30463d, 0, 0.02, -0.72, 0.20, 0.18, 0.31);
    part(0x252a2d, 0, -0.16, 0.02, 0.14, 0.32, 0.22);
    part(0x4aaf76, 0, 0.17, -0.36, 0.18, 0.10, 0.42);
    tube(0x171e20, 0, 0.02, -0.96, 0.075, 0.48);
    const core = new T.Mesh(new T.SphereGeometry(0.105, 8, 6), new T.MeshBasicMaterial({ color: 0x62ff9b }));
    core.position.set(0, 0.18, -0.38); this.weaponGroup.add(core);
    this.muzzle.position.set(0, 0.02, -1.22);
    break;
  }
  case 'DOUBLE BARREL': {
    part(0x795638, 0, 0, 0.24, 0.18, 0.18, 0.55);
    part(0x22282c, 0, 0.015, -0.22, 0.21, 0.20, 0.43);
    tube(0x252b30, -0.075, 0.045, -0.94, 0.052, 1.10);
    tube(0x252b30, 0.075, 0.045, -0.94, 0.052, 1.10);
    part(0x805c38, 0, -0.12, -0.66, 0.22, 0.16, 0.42);
    part(rubber, 0, -0.18, -0.03, 0.13, 0.27, 0.17);
    part(0x20262b, 0, 0.14, -0.40, 0.18, 0.04, 0.26);
    this.muzzle.position.set(0, 0.045, -1.52);
    break;
  }
  case 'LEFAUCHEUX M1854': {
    part(0x343a3c, 0, 0.02, -0.18, 0.16, 0.18, 0.43);
    part(0x795b38, 0, -0.16, 0.04, 0.14, 0.28, 0.19);
    tube(0x252a2d, 0, 0.045, -0.62, 0.043, 0.55);
    const cylinder = new T.Mesh(new T.CylinderGeometry(0.105,0.105,0.20,8), this.gunMat(0x454b4c));
    cylinder.rotation.x = Math.PI / 2; cylinder.position.set(0,0.035,-0.27); this.weaponGroup.add(cylinder);
    part(0x999078, 0, 0.14, -0.29, 0.04, 0.10, 0.22);
    part(0x171c20, 0, 0.13, -0.84, 0.10, 0.045, 0.06);
    this.muzzle.position.set(0, 0.045, -0.92);
    break;
  }
  case 'FN FAL': {
    part(0x76563a, 0, 0.005, 0.34, 0.18, 0.18, 0.60);
    part(0x242a2c, 0, 0.02, -0.22, 0.20, 0.19, 0.48);
    part(0x725337, 0, 0.015, -0.66, 0.18, 0.16, 0.43);
    tube(0x252b30, 0, 0.025, -1.20, 0.034, 0.68);
    tube(0x171c20, 0, 0.025, -1.57, 0.05, 0.10);
    part(0x1d2327, 0, -0.23, -0.24, 0.13, 0.34, 0.18);
    part(0x1a2024, 0, 0.16, -0.42, 0.11, 0.045, 0.82);
    part(rubber, 0, -0.18, 0.0, 0.13, 0.28, 0.18);
    this.muzzle.position.set(0, 0.025, -1.64);
    break;
  }

  default: {

    part(body, 0, 0, -0.25, 0.16, 0.15, 0.48);
    part(dark, 0, 0, -0.70, 0.07, 0.07, p.barrel || 0.6);

    this.muzzle.position.set(0, 0.01, -0.90);
    break;
  }
}

const sleeveTone = this.faction === 'T' ? 0x66513b : this.faction === 'CT' ? 0x253646 : skin;
const gloveTone = this.faction === 'neutral' ? skin : (this.faction === 'T' ? 0x292b28 : 0x343b3c);

part(
  sleeveTone, 0.205, -0.255, 0.13,
  0.25, 0.24, 0.53,
  this.rightHandGroup
).rotation.y = -0.18;

part(
  gloveTone, 0.125, -0.145, -0.10,
  0.25, 0.19, 0.27,
  this.rightHandGroup
).rotation.y = -0.12;

part(
  sleeveTone, -0.215, -0.265, -0.12,
  0.25, 0.24, 0.53,
  this.handGroup
).rotation.y = 0.18;

part(
  gloveTone, -0.115, -0.145, -0.43,
  0.25, 0.19, 0.27,
  this.handGroup
).rotation.y = 0.12;

    // Stable IDs let Workshop edit individual pieces and apply those edits in-game.
    const nameMeshes = (group, prefix) => {
      let index = 0;
      group.traverse(object => {
        if (!object.isMesh) return;
        object.name = `${prefix}Part_${index++}`;
        object.userData.workshopPart = true;
      });
    };
    nameMeshes(this.weaponGroup, 'weapon_');
    nameMeshes(this.handGroup, 'leftHand_');
    nameMeshes(this.rightHandGroup, 'rightHand_');

    const modelEdit = this.workshopOverride?.model || {};
    const partEdits = modelEdit.parts || {};
    const hiddenParts = new Set(modelEdit.hiddenParts || []);
    for (const group of [this.weaponGroup, this.handGroup, this.rightHandGroup]) {
      group.traverse(object => {
        if (!object.isMesh) return;
        object.userData.workshopBase = { pos: object.position.toArray(), rot: [object.rotation.x, object.rotation.y, object.rotation.z], scale: object.scale.toArray() };
        if (hiddenParts.has(object.name)) { object.visible = false; return; }
        const edit = partEdits[object.name];
        if (!edit) return;
        if (edit.color != null) {
          const color = Number(edit.color);
          if (Number.isFinite(color)) {
            const cloneMaterial = material => material?.clone ? material.clone() : material;
            object.material = Array.isArray(object.material)
              ? object.material.map(cloneMaterial)
              : cloneMaterial(object.material);
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) material?.color?.setHex?.(color);
          }
        }
        const pos = edit.pos || [0, 0, 0];
        const rot = edit.rot || [0, 0, 0];
        const scale = edit.scale || [1, 1, 1];
        object.position.add(new T.Vector3(Number(pos[0]) || 0, Number(pos[1]) || 0, Number(pos[2]) || 0));
        object.rotation.x += Number(rot[0]) || 0;
        object.rotation.y += Number(rot[1]) || 0;
        object.rotation.z += Number(rot[2]) || 0;
        object.scale.multiply(new T.Vector3(
          Math.max(0.05, Math.min(3, Number(scale[0]) || 1)),
          Math.max(0.05, Math.min(3, Number(scale[1]) || 1)),
          Math.max(0.05, Math.min(3, Number(scale[2]) || 1))
        ));
      });
    }

    const primitiveEdits = Array.isArray(modelEdit.added) ? modelEdit.added : [];
    for (const item of primitiveEdits) {
      if (!item) continue;
      if (item.type === 'meshClone') {
        const source = this.model.getObjectByName(String(item.source || ''));
        if (!source?.isMesh) continue;
        const clone = new T.Mesh(source.geometry.clone(), Array.isArray(source.material) ? source.material.map(m=>m?.clone?.()||m) : source.material?.clone?.()||source.material);
        clone.name=String(item.id||`clone_${primitiveEdits.indexOf(item)}`);
        clone.position.set(Number(item.x)||0,Number(item.y)||0,Number(item.z)||0);
        clone.rotation.set(Number(item.rx)||0,Number(item.ry)||0,Number(item.rz)||0);
        clone.scale.set(Math.max(.05,Math.min(3,Number(item.w)||1)),Math.max(.05,Math.min(3,Number(item.h)||1)),Math.max(.05,Math.min(3,Number(item.d)||1)));
        clone.castShadow=false;clone.receiveShadow=false;clone.userData.workshopCustom=true;clone.userData.workshopBaseSize=[1,1,1];if(hiddenParts.has(clone.name))clone.visible=false;
        if(item.color!=null){const mats=Array.isArray(clone.material)?clone.material:[clone.material];for(const mat of mats)mat?.color?.setHex?.(Number(item.color));}
        const cloneParent=this.model.getObjectByName(String(item.parent||'weapon'))||this.weaponGroup;cloneParent.add(clone);continue;
      }
      if (!['cube','cylinder','sphere','triangle','rightTriangle','equilateralTriangle','scaleneTriangle','trapezoid','hexagon','pentagon','wedge','hollowCube','hollowCylinder','pipe','cone','pyramid','torus','capsule','octahedron','dodecahedron','icosahedron','stairs','ramp','barrel','pillar','arch','bridge','fence','door','barrier','lamp','console','table','bench','sandbags'].includes(item.type)) continue;
      const w = Math.max(0.025, Math.min(2, Number(item.w) || 0.2));
      const h = Math.max(0.025, Math.min(2, Number(item.h) || 0.2));
      const d = Math.max(0.025, Math.min(2, Number(item.d) || 0.2));
      const geometry = createWeaponWorkshopGeometry(T, item.type, w, h, d, item.segments);
      const color = Number.isFinite(Number(item.color)) ? Number(item.color) : 0x687780;
      const material = new T.MeshStandardMaterial({ color, metalness: 0.24, roughness: 0.68, side: ['hollowCube','hollowCylinder','pipe'].includes(item.type) ? T.DoubleSide : T.FrontSide });
      const mesh = new T.Mesh(geometry, material);
      mesh.name = String(item.id || `custom_${primitiveEdits.indexOf(item)}`);
      mesh.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
      mesh.rotation.set(Number(item.rx) || 0, Number(item.ry) || 0, Number(item.rz) || 0);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData.workshopCustom = true;
      mesh.userData.workshopBaseSize = [w, h, d];
      if (hiddenParts.has(mesh.name)) mesh.visible = false;
      this.weaponGroup.add(mesh);
    }

    const muzzleOffset=modelEdit.muzzlePos||[0,0,0];
    if(this.muzzle)this.muzzle.position.add(new T.Vector3(Number(muzzleOffset[0])||0,Number(muzzleOffset[1])||0,Number(muzzleOffset[2])||0));
    this.flash = new this.THREE.Group();
    const a = new this.THREE.Mesh(this.gunBox, this.flashMat);
    a.scale.set(0.52, 0.08, 0.08);
    const b = new this.THREE.Mesh(this.gunBox, this.flashMat);
    b.scale.set(0.08, 0.52, 0.08);
    const c = new this.THREE.Mesh(this.gunBox, this.flashMat);
    c.scale.set(0.25, 0.25, 0.12);
    const flare = new this.THREE.Mesh(
      new this.THREE.SphereGeometry(0.09, 7, 5),
      new this.THREE.MeshBasicMaterial({ color: 0xffa33b, transparent: true, opacity: 0.95, depthTest: false })
    );
    this.flash.add(a, b, c, flare);
    this.flash.position.set(0, 0, -0.07);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
    this.flashLight = new this.THREE.PointLight(0xffb45a, 0, 3.5);
    this.muzzle.add(this.flashLight);
    this.model.traverse(obj => {
      if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; }
    });
  }

  applyWorkshopSettings() {
    this.workshopOverride = getWeaponWorkshopSettings(this.index) || null;
    this.swapDuration = Math.max(0.2, Math.min(5, Number(this.workshopOverride?.animation?.durations?.equip) || Number(this.workshopOverride?.animation?.equipDuration) || 0.52));
    if (this.preset) { this.buildModel(this.preset); this.updateModel(); }
  }

  select(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESETS.length) return;
    if (this.allowed === null && i >= 6) return;
    if (this.allowed && !this.allowed.has(i)) return;
    if (this.index === i) return;
    if (this.swapCooldownT > 0) return false;

    if (this.scoped) this.setScope(false);
    this.aimPointers.clear();

    // Guarda a munição e recarga da arma anterior.
    const previousIndex = this.index;
    if (this.preset && this.model.children.length) {
      if (this.swapOldModel) this.scene.remove(this.swapOldModel);
      this.swapOldModel = new this.THREE.Group();
      for (const child of this.model.children) {
        this.swapOldModel.add(child.clone(true));
      }
      this.scene.add(this.swapOldModel);
    }
   if (this.preset) {
  this.state[this.index] = {
    ammo: this.ammo,
    reloadT: this.reloadT,
    shotgunReloading: this.shotgunReloading
  };
}

    

    this.index = i;
    this.preset = PRESETS[i];
    this.workshopOverride = getWeaponWorkshopSettings(i) || null;
    this.swapDuration = Math.max(0.2, Math.min(5, Number(this.workshopOverride?.animation?.durations?.equip) || Number(this.workshopOverride?.animation?.equipDuration) || 0.52));
    if (this.inventoryMode === 'tactical') {
      if (this.preset.throwable) this.tacticalGrenade = i;
      else if (i === 0 || this.preset.secondary) this.tacticalSecondary = i;
      else this.tacticalPrimary = i;
    }

    this.ammo = this.state[i].ammo;
    this.reloadT = this.state[i].reloadT;
    this.shotgunReloading = !!this.state[i].shotgunReloading;

    this.buildModel(this.preset);
    this.grenadeEquipT = this.preset?.throwable ? 0.34 : 0;
    if (this.onSelect) this.onSelect(i, previousIndex);

    this.swapT = this.preset && previousIndex !== undefined ? this.swapDuration : 0;
    this.equipLockT = this.swapT;
    this.workshopAnimActive = this.swapT > 0 ? 'equip' : '';
    this.workshopAnimClock = 0;
    this.workshopAnimDuration = Math.max(0.2, Math.min(5, Number(this.workshopOverride?.animation?.durations?.equip) || this.swapDuration || 0.52));
    this.swapCooldownT = this.swapT;
    this.cooldown = 0;

    // Não limpa os dedos pressionados. O cooldown garante que a animação seja vista.
    this.updateLabel();
    this.refreshHotbar();
  }

  // ---------- Recarga e disparo ----------

cancelReload() {
  if (this.reloadT <= 0 && !this.shotgunReloading) return false;

  this.reloadT = 0;
  this.shotgunReloading = false;

  this.state[this.index] = {
    ammo: this.ammo,
    reloadT: 0,
    shotgunReloading: false
  };

  this.updateLabel();
  return true;
}

startReload() {
  const p = this.preset;

  if (this.reloadT > 0) {
    this.cancelReload();
    return;
  }

  if (!p || p.reload <= 0 || this.ammo >= p.mag) return;
  if (p.utilityType && this.limitReserve) return;

  if (
    this.limitReserve &&
    p.reserve !== 0 &&
    (this.reserveAmmo[this.index] || 0) <= 0
  ) return;

  this.shotgunReloading = p.name === 'ESPINGARDA';
  const reloadMultiplier = Math.max(0.5, Math.min(1.8, Number(this.workshopOverride?.animation?.reloadDuration) || 1));
  this.reloadT = this.shotgunReloading
    ? (p.shellReload || 0.62) * reloadMultiplier
    : p.reload * reloadMultiplier;
  this.workshopAnimActive = 'reload';
  this.workshopAnimClock = 0;
  this.workshopAnimDuration = Math.max(0.25, Math.min(5, Number(this.workshopOverride?.animation?.durations?.reload) || this.reloadT));

  reloadStartSound();
  this.updateLabel();
}

  currentSpread(p = this.preset) {
    if (!p) return 0;
    const movingSpread = (p.moveSpread || 0) * this.moveAmt;
    const standingStillBonus = this.moveAmt < 0.06 ? 0.95 : 1;
    const crouchBonus = this.crouching ? 0.62 : 1;
    const aimBonus = this.aiming ? 0.60 : 1;
    return (p.spread + movingSpread) * standingStillBonus * crouchBonus * aimBonus;
  }

  createTrajectoryLine() {
    if (this.trajectoryLine) { this.scene.remove(this.trajectoryLine); this.trajectoryLine.geometry.dispose(); }
    const geometry = new this.THREE.BufferGeometry().setFromPoints([new this.THREE.Vector3(), new this.THREE.Vector3()]);
    this.trajectoryLine = new this.THREE.Line(geometry, this.trajectoryMaterial);
    this.trajectoryLine.frustumCulled = false;
    this.trajectoryLine.renderOrder = 999;
    this.scene.add(this.trajectoryLine);
    this.trajectoryLine.visible = false;
  }

  simulateGrenadeStep(position, velocity, dt) {
    const previous = position.clone();
    velocity.y -= 28 * dt;
    const next = previous.clone().addScaledVector(velocity, dt);
    const walls = this.enemies?.colliders || [];
    let hitX = false;
    let hitZ = false;
    for (const wall of walls) {
      if (next.y > (wall.top || 3.5) || next.y < 0.12) continue;
      const insideX = next.x >= wall.minX - 0.13 && next.x <= wall.maxX + 0.13;
      const insideZ = next.z >= wall.minZ - 0.13 && next.z <= wall.maxZ + 0.13;
      if (!insideX || !insideZ) continue;
      const fromX = previous.x < wall.minX - 0.13 || previous.x > wall.maxX + 0.13;
      const fromZ = previous.z < wall.minZ - 0.13 || previous.z > wall.maxZ + 0.13;
      if (fromX || Math.abs(velocity.x) > Math.abs(velocity.z)) hitX = true;
      else hitZ = true;
    }
    if (hitX) { velocity.x *= -0.58; next.x = previous.x; }
    if (hitZ) { velocity.z *= -0.58; next.z = previous.z; }
    if (next.y < 0.15) {
      next.y = 0.15;
      if (Math.abs(velocity.y) > 1.2) velocity.y *= -0.48;
      else velocity.y = 0;
      velocity.x *= 0.82;
      velocity.z *= 0.82;
    }
    return next;
  }

  getGrenadeLaunch() {
    const T = this.THREE;
    const direction = new T.Vector3();
    this.camera.getWorldDirection(direction);
    const right = new T.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const origin = this.camera.position.clone()
      .addScaledVector(direction, 0.6)
      .addScaledVector(right, 0.24);
    const velocity = direction.clone()
      .multiplyScalar(Math.max(28, (this.preset?.speed || 16) * 1.65))
      .add(new T.Vector3(0, 2.8, 0));
    return { origin, velocity };
  }

  updateTrajectory() {
    if (!this.trajectoryLine) return;
    const visible = !!this.showGrenadeTrajectory && !!this.preset?.throwable && !this.locked;
    this.trajectoryLine.visible = visible;
    if (!visible) return;

    const { origin, velocity } = this.getGrenadeLaunch();
    const position = origin.clone();
    const vel = velocity.clone();
    const points = [position.clone()];
    const dt = 1 / 120;
    const fuse = Math.max(0.2, this.preset.fuse || 1.2);
    const steps = Math.ceil(fuse / dt);
    for (let i = 0; i < steps; i++) {
      position.copy(this.simulateGrenadeStep(position, vel, dt));
      points.push(position.clone());
      if (position.y <= 0.151 && vel.length() < 1.0) break;
    }
    this.trajectoryLine.geometry.setFromPoints(points);
  }

  updateCrosshair() {
    const crosshair = document.querySelector('#crosshair');
    if (!crosshair || !this.preset) return;
    const scoped = !!this.preset.scope && this.aiming;
    crosshair.style.display = scoped ? 'none' : 'block';
    if (scoped) return;

    const spread = this.currentSpread();
    const recoil = Math.min(11, this.recoilPitch * 12 + Math.abs(this.recoilYaw) * 9);
    const gap = 4 + Math.min(18, spread * 230) + recoil + (this.trigger ? 1.5 : 0);
    const length = Math.max(4, 7 - Math.min(2.2, (gap - 4) * 0.055));
    crosshair.style.setProperty('--bf-ch-gap', `${gap.toFixed(1)}px`);
    crosshair.style.setProperty('--bf-ch-length', `${length.toFixed(1)}px`);
    const color = this.aiming ? '#d8f0ff' : '#ffffff';
    for (const child of crosshair.children) child.style.background = color;
    crosshair.style.opacity = this.equipLockT > 0 ? '0.78' : '1';
  }

  fire() {
    if (this.locked || this.equipLockT > 0) return false;
    if (this.allowed && !this.allowed.has(this.index)) return false;
  if (this.cooldown > 0) return false;

if (this.reloadT > 0) {

  if (this.shotgunReloading && this.ammo > 0) {
    this.cancelReload();
  } else {
    return false;
  }
}

    const p = this.preset;
    const papMultiplier = 1 + (this.upgradeLevels?.[this.index] || 0) * 0.65;
    const upgradedPreset = papMultiplier > 1 ? { ...p, damage: p.damage * papMultiplier } : p;
    const shotPreset = p.name === 'SNIPER' && this.aiming
      ? { ...upgradedPreset, damage: 100 * papMultiplier, spread: 0, moveSpread: 0 }
      : upgradedPreset;

    if (p.name === 'ESPINGARDA') {
  this.pumpT = this.pumpDuration;
}

    if (this.ammo <= 0) {
      emptySound();
      this.startReload();
      return false;
    }

    this.ammo--;
    this.cooldown = p.fireRate;
    this.workshopAnimActive = p.throwable ? 'special' : 'shoot';
    this.workshopAnimClock = 0;
    this.workshopAnimDuration = Math.max(0.1, Math.min(5, Number(this.workshopOverride?.animation?.durations?.[p.throwable ? 'special' : 'shoot']) || (p.throwable ? 0.45 : Math.max(0.12, p.fireRate * 1.25))));
    const workshopRecoil = Math.max(0.3, Math.min(2.5, Number(this.workshopOverride?.animation?.recoilScale) || 1));
    this.kick = p.recoil * workshopRecoil;
    this.pull = p.pull;
    this.shotKick = Math.min(0.42, this.shotKick + ((p.name === 'SNIPER' ? 0.16 : 0.045) + p.recoil * (p.name === 'SNIPER' ? 0.65 : 0.38)) * workshopRecoil);
    if (p.name === 'SNIPER') this.sniperBoltT = 0.42;
    this.shotYaw = (Math.random() - 0.5) * 0.10;
    this.shotRoll = (Math.random() - 0.5) * 0.075;

    // A recoil pattern supplies weapon character; random horizontal variation prevents identical shots.
    if (p.pattern && p.pattern.length) {
      const k = Math.min(this.shotIndex, p.pattern.length - 1);
      const step = p.pattern[k];
      const crouchMul = this.crouching ? 0.78 : 1;
      const kickY = (step[0] + p.recoil * 0.35) * crouchMul * workshopRecoil;
      const kickX = step[1] + (Math.random() - 0.5) * 0.018;
      if (this.onRecoil) this.onRecoil(kickY, kickX);
      this.recoilPitch += kickY;
      this.recoilYaw += kickX;
      this.recoilHold = 0.2;
      this.shotIndex++;
    } else if (this.onRecoil) {
      const kickY = p.recoil * workshopRecoil;
      const kickX = (Math.random() - 0.5) * 0.04;
      this.onRecoil(kickY, kickX);
      this.recoilPitch += kickY;
      this.recoilYaw += kickX;
      this.recoilHold = 0.2;
    }

    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flash.scale.setScalar(0.8 + Math.random() * 0.55);
    if (this.flashLight) this.flashLight.intensity = 2.8 + Math.random() * 2.2;
    this.flashT = 0.055;

    p.sound();
    if (this.onShot) this.onShot();

    if (this.ammo === 0 && !(p.utilityType && this.limitReserve)) this.startReload();

    this.updateLabel();

    if (p.throwable) {
      this.throwGrenade();
      if (p.utilityType && this.limitReserve && this.onUtilityShot) this.onUtilityShot(p.utilityType);
      return false;
    }

this.camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.center, this.camera);

    const baseDir = this.raycaster.ray.direction.clone();
    const cameraRight = new this.THREE.Vector3()
      .setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    const cameraUp = new this.THREE.Vector3()
      .setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    const origin = this.camera.position.clone();

    this.model.updateMatrixWorld(true);

    const muzzle = this.muzzle.getWorldPosition(
      new this.THREE.Vector3()
    );

    let hitTarget = false;

    // Precisão: parado é melhor; andando piora; agachado melhora; na mira é cirúrgico
    const spread = p.name === 'SNIPER' && this.aiming ? 0 : this.currentSpread(shotPreset);

    for (let i = 0; i < p.pellets; i++) {
      const dir = baseDir.clone();

      if (spread) {
        const spreadX = (Math.random() - 0.5) * 2 * spread;
        const spreadY = (Math.random() - 0.5) * 2 * spread;
        dir.addScaledVector(cameraRight, spreadX);
        dir.addScaledVector(cameraUp, spreadY);
        dir.normalize();
      }

      if (this.shootRay(origin, dir, muzzle, shotPreset)) {
        hitTarget = true;
      }
    }

    return hitTarget;
  }

  throwGrenade() {
    this.throwT = 0.36;

    const THREE = this.THREE;
    const p = this.preset;

    const { origin: start, velocity: vel } = this.getGrenadeLaunch();

    const mesh = this.createGrenadeMesh(p.utilityType || 'he');
    mesh.scale.setScalar(1.12);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      vel,
      fuse: p.fuse,
      radius: p.radius || 4,
      damage: p.damage,
      incendiary: !!p.incendiary,
      utilityType: p.utilityType || null
    });
  }

  explodeAt(pos, radius, damage, incendiary = false) {
    grenadeBlastSound();
    if (incendiary) {
      this.spawnFireZone(pos, radius, damage);
      return;
    }

    this.spawnExplosionVisual(pos, radius);
    this.spawnParticles(pos, 0xff8a2a, 36, 9, 0.65);
    this.spawnSmoke(pos, Math.max(22, Math.round(radius * 4)), radius);
    if (this.onExplode) this.onExplode(pos.x, pos.z, radius, damage);
  }

  spawnFireZone(pos, radius, damagePerSecond) {
    const THREE = this.THREE;
    const group = new THREE.Group();
    group.position.set(pos.x, 0.035, pos.z);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5a16, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.06, 6, 48),
      new THREE.MeshBasicMaterial({ color: 0xffa13b, transparent: true, opacity: 0.9, depthWrite: false })
    );
    rim.rotation.x = Math.PI / 2;
    group.add(disc, rim);
    this.scene.add(group);
    this.fireZones.push({
      group, disc, rim, x: pos.x, z: pos.z, radius,
      damagePerSecond, life: 4.8, max: 4.8, tick: 0
    });
    this.spawnParticles(new THREE.Vector3(pos.x, 0.25, pos.z), 0xff6a1f, 28, 5.5, 0.6);
    this.spawnSmoke(new THREE.Vector3(pos.x, 0.35, pos.z), 16, radius * 0.6);
  }

  spawnExplosionVisual(pos, radius) {
    const THREE = this.THREE;
    const group = new THREE.Group();
    group.position.copy(pos);

    // The wire sphere is the exact configured blast radius (world units).
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 28, 18),
      new THREE.MeshBasicMaterial({
        color: 0xff7a28,
        wireframe: false,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const fill = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0xff6726,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, Math.max(0.045, radius * 0.009), 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xffc06a, transparent: true, opacity: 0.9, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(fill, shell, ring);
    group.renderOrder = 997;
    this.scene.add(group);
    this.explosions.push({ group, shell, fill, ring, life: 0.75, max: 0.75, radius });
  }

  spawnSmoke(point, count, radius) {
    const THREE = this.THREE;
    for (let i = 0; i < count; i++) {
      const r = 0.18 + Math.random() * 0.38;
      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0x777b80, transparent: true, opacity: 0.48, depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), smokeMat);
      mesh.position.copy(point);
      mesh.position.x += (Math.random() - 0.5) * radius * 0.55;
      mesh.position.z += (Math.random() - 0.5) * radius * 0.55;
      mesh.position.y += (Math.random() - 0.5) * radius * 0.18;
      this.scene.add(mesh);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2.8,
        1.2 + Math.random() * 3.4,
        (Math.random() - 0.5) * 2.8
      );
      this.particles.push({
        mesh, vel, life: 1.15 + Math.random() * 0.75,
        max: 1.9, gravity: -0.8, grow: 1.8, spin: (Math.random() - 0.5) * 1.5,
        smoke: true
      });
    }
    while (this.particles.length > 150) {
      const old = this.particles.shift();
      this.scene.remove(old.mesh);
      // Regular impact particles share cached geometry/material; only smoke owns these.
      if (old.smoke) {
        old.mesh.geometry?.dispose?.();
        old.mesh.material?.dispose?.();
      }
    }
  }

  // ---------- Parede de gelo ----------

  bindIce() {
    this.iceBtn = document.querySelector('#ice');

    this.iceBtn?.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.placeIceWall();
    });

    window.addEventListener('keydown', e => {
      if (e.code === 'KeyQ' && !e.repeat) {
        this.placeIceWall();
      }
    });
  }

placeIceWall() {
  if (this.iceCd > 0) return;

  this.iceCd = 12;

  const THREE = this.THREE;
  const dir = new THREE.Vector3();

  this.camera.getWorldDirection(dir);
  dir.y = 0;
  dir.normalize();

  const alongX = Math.abs(dir.x) > Math.abs(dir.z);

  const cx = this.camera.position.x + dir.x * 3.5;
  const cz = this.camera.position.z + dir.z * 3.5;

  const W = 4.6;
  const H = 2.6;
  const T = 0.4;

  const sx = alongX ? T : W;
  const sz = alongX ? W : T;

  const material = new THREE.MeshLambertMaterial({
    color: 0xaee8ff,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });

  const mesh = new THREE.Mesh(this.gunBox, material);

  mesh.position.set(cx, 0.02, cz);
  mesh.scale.set(sx, 0.04, sz);

  this.scene.add(mesh);

  const collider = {
    minX: cx - sx / 2,
    maxX: cx + sx / 2,
    minY: 0,
    maxY: H,
    bottom: 0,
    top: H,
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2
  };

  const wall = {
    mesh,
    material,
    collider,
    life: 6,
    hp: 220,
    maxHp: 220,

    buildT: 0,
    buildDuration: 0.42,
    buildHeight: H,
    particleT: 0,

    cx,
    cz,
    sx,
    sz
  };
  collider.iceWall = wall;

  if (this.enemies) this.enemies.colliders.push(collider);
  this.iceWalls.push(wall);
}

updateIce(dt) {
  this.iceCd = Math.max(0, this.iceCd - dt);

  if (this.iceBtn) {
    const text = this.iceCd > 0
      ? `${Math.ceil(this.iceCd)}s`
      : 'GELO';

    if (this.iceBtn.textContent !== text) {
      this.iceBtn.textContent = text;
    }
  }

  for (let i = this.iceWalls.length - 1; i >= 0; i--) {
    const w = this.iceWalls[i];

    // Construction animation.
    if (w.buildT < w.buildDuration) {
      w.buildT = Math.min(w.buildDuration, w.buildT + dt);

      const progress = w.buildT / w.buildDuration;
      const eased = 1 - Math.pow(1 - progress, 3);

      const height = w.buildHeight * eased;

      w.mesh.scale.y = height;
      w.mesh.position.y = height / 2;
      w.material.opacity = 0.72 * eased;

      // Ice shards fly outward while the wall is being constructed.
      w.particleT -= dt;

      if (w.particleT <= 0) {
        for (let j = 0; j < 2; j++) {
          const px = w.cx + (Math.random() - 0.5) * w.sx;
          const pz = w.cz + (Math.random() - 0.5) * w.sz;
          const py = Math.max(0.2, height * Math.random());

          this.spawnParticles(
            new this.THREE.Vector3(px, py, pz),
            0xdff7ff,
            3,
            2.4,
            0.42
          );
        }

        w.particleT = 0.065;
      }

      if (w.buildT < w.buildDuration) continue;
    }

    // Wall lifetime and fading.
    w.life -= dt;

    w.material.opacity = 0.72 * Math.min(
      1,
      Math.max(0, w.life)
    );

    if (w.life <= 0) {
      this.scene.remove(w.mesh);
      w.material.dispose();

      if (this.enemies) {
        const idx = this.enemies.colliders.indexOf(w.collider);
        if (idx >= 0) {
          this.enemies.colliders.splice(idx, 1);
        }
      }

      this.iceWalls.splice(i, 1);
    }
  }
}

  // ---------- Colisões ----------

  rayColliderDistance(o, d, c, range) {
    const minY = Number.isFinite(c.bottom) ? c.bottom :
      Number.isFinite(c.minY) ? c.minY : 0;
    const maxY = Number.isFinite(c.top) ? c.top :
      Number.isFinite(c.maxY) ? c.maxY : Infinity;
    let near = -Infinity;
    let far = range;
    let a, b;

    if (Math.abs(d.x) < 1e-9) { if (o.x < c.minX || o.x > c.maxX) return null; }
    else {
      a = (c.minX - o.x) / d.x; b = (c.maxX - o.x) / d.x;
      if (a > b) { const swap = a; a = b; b = swap; }
      near = Math.max(near, a); far = Math.min(far, b);
      if (near > far) return null;
    }
    if (Math.abs(d.y) < 1e-9) { if (o.y < minY || o.y > maxY) return null; }
    else {
      a = (minY - o.y) / d.y; b = (maxY - o.y) / d.y;
      if (a > b) { const swap = a; a = b; b = swap; }
      near = Math.max(near, a); far = Math.min(far, b);
      if (near > far) return null;
    }
    if (Math.abs(d.z) < 1e-9) { if (o.z < c.minZ || o.z > c.maxZ) return null; }
    else {
      a = (c.minZ - o.z) / d.z; b = (c.maxZ - o.z) / d.z;
      if (a > b) { const swap = a; a = b; b = swap; }
      near = Math.max(near, a); far = Math.min(far, b);
      if (near > far) return null;
    }

    if (far < 0 || near > range) return null;
    if (near >= 0) return near;
    return far >= 0 && far <= range ? far : null;
  }

  colliderNormal(point, collider, direction) {
    if (!collider) return direction.clone().negate().normalize();
    const faces = [
      [Math.abs(point.x - collider.minX), new this.THREE.Vector3(-1, 0, 0)],
      [Math.abs(point.x - collider.maxX), new this.THREE.Vector3(1, 0, 0)],
      [Math.abs(point.y - (Number.isFinite(collider.bottom) ? collider.bottom : collider.minY)), new this.THREE.Vector3(0, -1, 0)],
      [Math.abs(point.y - (Number.isFinite(collider.top) ? collider.top : collider.maxY)), new this.THREE.Vector3(0, 1, 0)],
      [Math.abs(point.z - collider.minZ), new this.THREE.Vector3(0, 0, -1)],
      [Math.abs(point.z - collider.maxZ), new this.THREE.Vector3(0, 0, 1)]
    ];
    faces.sort((a, b) => a[0] - b[0]);
    const normal = faces[0][1];
    return normal.dot(direction) > 0 ? normal.negate() : normal;
  }

  spawnBulletHole(point, normal) {
    const T = this.THREE;
    // If the muzzle/camera is clipped into a wall, do not stamp a decal beside the camera.
    if (point.distanceToSquared(this.camera.position) < 0.09) return;
    normal = normal.clone().normalize();
    while (this.bulletHoles.length >= this.maxBulletHoles) {
      const oldest = this.bulletHoles.shift();
      this.scene.remove(oldest.mesh);
      oldest.mesh.material?.dispose?.();
    }
    const material = new T.MeshBasicMaterial({
      color: 0x191817, transparent: true, opacity: 0.82,
      depthTest: true, depthWrite: false, side: T.DoubleSide
    });
    const mesh = new T.Mesh(this.bulletHoleGeometry, material);
    mesh.position.copy(point).addScaledVector(normal, 0.012);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
    mesh.renderOrder = 2;
    this.scene.add(mesh);
    this.bulletHoles.push({ mesh, life: 30, max: 30 });
  }

  wallDistance(o, d, range) {
    const cols = this.enemies ? this.enemies.colliders : [];
    let best = { distance: range, collider: null };

    for (const c of cols) {
      if (c.glass) continue;
      const distance = this.rayColliderDistance(o, d, c, best.distance);
      if (distance !== null && distance < best.distance) {
        best = { distance, collider: c };
      }
    }
    return best;
  }

  damageIceWall(collider, damage, point) {
    const wall = collider?.iceWall;
    if (!wall || !Number.isFinite(wall.hp) || wall.hp <= 0) return false;
    wall.hp = Math.max(0, wall.hp - Math.max(0, damage));
    this.spawnParticles(point, 0xdff7ff, 5, 2.0, 0.3);
    if (wall.hp <= 0) {
      wall.life = 0;
      const idx = this.enemies?.colliders?.indexOf(collider) ?? -1;
      if (idx >= 0) this.enemies.colliders.splice(idx, 1);
      this.spawnParticles(point, 0xc7f1ff, 15, 4.0, 0.52);
    }
    return true;
  }

  showDamageIndicator(point, amount, killed = false) {
    const layer = document.querySelector('#damage-indicators');
    if (!layer || !point) return;
    const projected = point.clone().project(this.camera);
    const x = (projected.x * 0.5 + 0.5) * innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * innerHeight;
    const el = document.createElement('div');
    el.textContent = killed ? 'KILL!' : `-${Math.round(amount)}`;
    el.style.cssText =
      `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);` +
      `font:900 ${killed ? 25 : 17}px system-ui,sans-serif;color:${killed ? '#ff3030' : '#fff2e8'};` +
      `text-shadow:0 2px 4px #000,0 0 8px #8c1111;white-space:nowrap;` +
      `animation:blockfire-damage-float .72s ease-out forwards;`;
    layer.appendChild(el);
    this.damageIndicators.push(el);
    while (this.damageIndicators.length > 18) {
      const old = this.damageIndicators.shift();
      old.remove();
    }
    setTimeout(() => {
      el.remove();
      const i = this.damageIndicators.indexOf(el);
      if (i >= 0) this.damageIndicators.splice(i, 1);
    }, 800);
  }

  pointInsideCollider(point, collider, margin = 0.015) {
    if (!point || !collider || collider.glass || collider.noBlockViewmodel) return false;
    const minY = Number.isFinite(collider.bottom) ? collider.bottom : collider.minY;
    const maxY = Number.isFinite(collider.top) ? collider.top : collider.maxY;
    if (![collider.minX, collider.maxX, collider.minZ, collider.maxZ, minY, maxY].every(Number.isFinite)) return false;
    return point.x > collider.minX + margin && point.x < collider.maxX - margin &&
      point.y > minY + margin && point.y < maxY - margin &&
      point.z > collider.minZ + margin && point.z < collider.maxZ - margin;
  }

  shootRay(origin, dir, muzzle, p) {
    // The first-person weapon can visually clip into a wall, but should never
    // emit a stream of tracers, decals and impact particles from inside it.
    // This is especially important beside boarded Zombies windows.
    const colliders = this.enemies?.colliders || this.zombies?.colliders || [];
    for (const collider of colliders) {
      if (this.pointInsideCollider(muzzle, collider) || this.pointInsideCollider(origin, collider)) {
        return false;
      }
    }

    this.raycaster.set(origin, dir);
    this.raycaster.far = p.range;

    const wallHit = this.wallDistance(origin, dir, p.range);
    const wallT = wallHit.distance;

    const rayObjects = this._raycastObjects;
    rayObjects.length = 0;
    for (const target of this.targets) if (target.visible) rayObjects.push(target);
    for (const window of this.windows) if (window.mesh?.visible) rayObjects.push(window.mesh);
    for (const hitbox of this.enemies?.hitboxes || []) rayObjects.push(hitbox);
    for (const hitbox of this.zombies?.hitboxes || []) rayObjects.push(hitbox);
    const hits = this._rayHits;
    hits.length = 0;
    this.raycaster.intersectObjects(rayObjects, false, hits);

    const hit = hits.length && hits[0].distance < wallT
      ? hits[0]
      : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(dir.clone().multiplyScalar(wallT));

    if (!hit && wallT < 0.30) {
      if (this.zombies?.damageBarricade?.(wallHit.collider, p.damage, end)) return false;
      if (this.damageIceWall(wallHit.collider, p.damage, end)) return false;
      // Do not create tracers, particles or decals when the gun is pressed
      // directly against a solid surface.
      return false;
    }

    this.drawBeam(muzzle, end, p.pellets > 1 ? 0.03 : 0.06, p.tracerColor || (p.incendiary ? 0xff8a32 : 0xb87955));

    if (!hit) {
      if (wallT < p.range) {
        if (!wallHit.collider?.noBulletHole) this.spawnBulletHole(end, this.colliderNormal(end, wallHit.collider, dir));
        if (this.zombies?.damageBarricade?.(wallHit.collider, p.damage, end)) {
          this.spawnParticles(end, 0x9b7448, 5, 1.7, 0.28);
        } else if (!this.damageIceWall(wallHit.collider, p.damage, end)) {
          this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
        }
      }
      return false;
    }

    if (hit.object.userData.enemy) {
      if (p.incendiary) this.enemies?.ignite?.(hit.object.userData.enemy, Math.max(8, p.damage * 0.22));
      const actualDamage = p.damage * (hit.object.userData.head ? 2.5 : 1);
      const killed = this.enemies.applyHit(hit.object, p.damage);
      this.spawnParticles(hit.point, 0xff4a3a, 8, 3, 0.4);
      this.showDamageIndicator(hit.point, actualDamage, killed);
      hitSound();
      if (this.onHitEnemy) this.onHitEnemy(hit.object.userData.head, killed);
      return false;
    }
    if (hit.object.userData.zombie && this.zombies) {
      const zombie = hit.object.userData.zombie;
      const wasAlive = zombie.alive;
      const multiplier = hit.object === zombie.headHitbox ? 2.5 : 1;
      this.zombies.applyHit(hit.object, p.damage);
      if (p.incendiary) this.zombies.ignite?.(zombie, Math.max(8, p.damage * 0.22));
      if (p.rayGun) this.zombies.damageArea?.(hit.point.x, hit.point.z, 2.3, 48);
      const killed = wasAlive && !zombie.alive;
      this.spawnParticles(hit.point, p.rayGun ? 0x72ff9d : p.incendiary ? 0xff712b : 0x8eab58, 9, 3, 0.42);
      this.showDamageIndicator(hit.point, p.damage * multiplier, killed);
      hitSound();
      return false;
    }

    const win = this.windows.find(w => w.mesh === hit.object);

    if (win) {
      win.break();
      this.spawnParticles(hit.point, 0xcfeef7, 8, 3, 0.8);
      glassSound();
      return false;
    }

    const surfaceNormal = hit.face?.normal?.clone();
    const isPracticeObject = this.targets.includes(hit.object) || hit.object.userData?.noBulletHole || hit.object.userData?.devTarget;
    if (surfaceNormal && !isPracticeObject) {
      hit.object.updateWorldMatrix?.(true, false);
      surfaceNormal.transformDirection(hit.object.matrixWorld);
      this.spawnBulletHole(hit.point, surfaceNormal);
    }
    hit.object.visible = false;
    this.hits++;
    this.showDamageIndicator(hit.point, p.damage, false);

    this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
    hitSound();

    return true;
  }

  // ---------- Rastros ----------

  drawBeam(from, to, radius, color = 0xb87955) {
    const THREE = this.THREE;
    const fullLength = from.distanceTo(to);
    if (fullLength < 0.01) return;

    const dir = to.clone().sub(from).normalize();
    const len = fullLength;
    const tracerStart = from.clone();
    const group = new THREE.Group();
    group.position.copy(tracerStart).add(to).multiplyScalar(0.5);

    group.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir
    );

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.max(0.012, radius * 0.32), Math.max(0.012, radius * 0.32), len, 6),
      new THREE.MeshBasicMaterial({
        color: BEAM_CORE,
        transparent: true,
        opacity: 1.0,
        depthTest: true,
        depthWrite: false
      })
    );

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.max(0.035, radius * 1.5), Math.max(0.035, radius * 1.5), len, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffb83d,
        transparent: true,
        opacity: 0.68,
        depthTest: true,
        depthWrite: false
      })
    );

    group.add(glow, core);
    group.renderOrder = 998;

    this.scene.add(group);

    this.effects.push({
      group,
      core,
      glow,
      life: 0.095,
      max: 0.095
    });
  }

  // ---------- Partículas ----------

  particleMat(color) {
    if (!this.particleMats.has(color)) {
      this.particleMats.set(
        color,
        new this.THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9
        })
      );
    }

    return this.particleMats.get(color);
  }

  spawnParticles(point, color, count, speed, life) {
    const mat = this.particleMat(color);

    for (let i = 0; i < count; i++) {
      const mesh = new this.THREE.Mesh(this.particleGeo, mat);

      mesh.position.copy(point);
      mesh.rotation.set(
        Math.random() * 3,
        Math.random() * 3,
        0
      );

      this.scene.add(mesh);

      const vel = new this.THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.6,
        (Math.random() - 0.5) * speed
      );

      this.particles.push({ mesh, vel, life, max: life });
    }

    while (this.particles.length > 80) {
      const old = this.particles.shift();
      this.scene.remove(old.mesh);
    }
  }

  spawnShards(point) {
    this.spawnParticles(point, 0xcfeef7, 8, 3, 0.8);
  }

  // ---------- Atualização do modelo ----------

updateModelVisibility() {
  if (!this.model) return;

  const allowed = this.allowed === null ||
    (this.allowed.size > 0 && this.allowed.has(this.index));

  const hideSniper = this.preset?.scope && this.aiming;

  this.model.visible = allowed && !hideSniper;
}

updateModel() {
  this.updateModelVisibility();
  this.camera.updateMatrixWorld();

  const T = this.THREE;
  const p = this.preset;

  const smoothstep = (a, b, x) => {
    const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const workshopAnim = this.workshopOverride?.animation || {};
  const reloadMultiplier = Math.max(0.5, Math.min(1.8, Number(workshopAnim.reloadDuration) || 1));
  const reloadLift = Math.max(0.3, Math.min(2, Number(workshopAnim.reloadLift) || 1));
  const recoilScale = Math.max(0.3, Math.min(2.5, Number(workshopAnim.recoilScale) || 1));
  const reloadDuration = (this.shotgunReloading ? (p.shellReload || 0.62) : (p.reload || 1)) * reloadMultiplier;

  const reloadProg = this.reloadT > 0 && reloadDuration > 0
    ? T.MathUtils.clamp(1 - this.reloadT / reloadDuration, 0, 1)
    : 0;

  // Non-shotgun reload: lift the weapon, pull the support hand back,
  // lower and hold for the magazine exchange, then lift and settle into aim.
  const standardReload = this.reloadT > 0 && !this.shotgunReloading && !p.throwable;
  const pistolReload = standardReload && p.name === 'PISTOLA';
  const raiseFirst = standardReload
    ? smoothstep(0.00, pistolReload ? 0.08 : 0.10, reloadProg) * (1 - smoothstep(pistolReload ? 0.16 : 0.18, pistolReload ? 0.25 : 0.27, reloadProg))
    : 0;
  const raiseSecond = standardReload
    ? smoothstep(0.70, 0.80, reloadProg) * (1 - smoothstep(0.90, 1.00, reloadProg))
    : 0;
  const reloadRaise = Math.max(raiseFirst, raiseSecond);
  const removeMag = standardReload
    ? smoothstep(pistolReload ? 0.18 : 0.20, pistolReload ? 0.28 : 0.31, reloadProg) * (1 - smoothstep(pistolReload ? 0.38 : 0.43, pistolReload ? 0.48 : 0.52, reloadProg))
    : 0;
  const magazineOut = standardReload
    ? smoothstep(0.20, 0.31, reloadProg) * (1 - smoothstep(0.69, 0.80, reloadProg))
    : 0;
  const reloadLower = standardReload
    ? smoothstep(0.30, 0.43, reloadProg) * (1 - smoothstep(0.66, 0.76, reloadProg))
    : 0;
  const insertMag = standardReload
    ? smoothstep(pistolReload ? 0.69 : 0.76, pistolReload ? 0.80 : 0.84, reloadProg) * (1 - smoothstep(pistolReload ? 0.88 : 0.90, 0.97, reloadProg))
    : 0;

  // Shotgun: repeated reach-and-insert motion for each shell.
  const shellReach = this.reloadT > 0 && this.shotgunReloading
    ? Math.sin(reloadProg * Math.PI)
    : 0;
  const pistolSlideTap = pistolReload ? smoothstep(0.84, 0.92, reloadProg) * (1 - smoothstep(0.94, 1, reloadProg)) : 0;
  const grenadeReloadProgress = this.grenadeEquipT > 0
    ? T.MathUtils.clamp(1 - this.grenadeEquipT / 0.34, 0, 1)
    : (this.reloadT > 0 && p.throwable ? reloadProg : 1);
  const grenadeReloadPose = p.throwable && (this.grenadeEquipT > 0 || this.reloadT > 0)
    ? 1 - smoothstep(0.12, 0.96, grenadeReloadProgress)
    : 0;
  const throwProgress = this.throwT > 0
    ? T.MathUtils.clamp(1 - this.throwT / 0.36, 0, 1)
    : 0;
  const throwPose = this.throwT > 0 ? Math.sin(throwProgress * Math.PI * 2) : 0;

  const aim = this.aimBlend;

  const bobX = Math.sin(this.bobT * 0.5) * 0.022 * this.moveAmt;
  const bobY = (0.5 - Math.cos(this.bobT)) * 0.026 * this.moveAmt;
  const jumpLift = this.airBlend * 0.075;
  const slideRoll = this.sliding ? -0.06 : 0;

  const dip =
    removeMag * 0.05 -
    insertMag * 0.025 +
    shellReach * 0.025;

  const swapDip = (this.swapT / 0.25) * 0.22;

  const base = new T.Vector3(
    T.MathUtils.lerp(0.28, 0.0, aim) + bobX + this.swayX,
    T.MathUtils.lerp(-0.27, -0.205, aim) +
      jumpLift - bobY - dip + this.swayY,
    T.MathUtils.lerp(-0.5, -0.68, aim) +
      this.pull + this.shotKick
  );

  base.applyMatrix4(this.camera.matrixWorld);
  const swapProgress = this.swapT > 0
    ? T.MathUtils.clamp(1 - this.swapT / this.swapDuration, 0, 1)
    : 1;
  const newRaise = smoothstep(0.42, 1, swapProgress);
  const newOffset = new T.Vector3(0, -(1 - newRaise) * 0.34, (1 - newRaise) * 0.06)
    .applyQuaternion(this.camera.quaternion);
  this.model.position.copy(base).add(newOffset);

  const throwSwing = throwPose * 0.6;

  const turnQ = new T.Quaternion().setFromEuler(
    new T.Euler(
      this.swayY * 1.1,
      this.swayX * 1.15,
      -this.walkLean + this.swayX * 0.35 + slideRoll
    )
  );

  const recoilPitch = (p.name === 'ESPINGARDA'
    ? this.kick * 0.14 + this.shotKick * 0.12
    : this.kick + this.shotKick * 0.9) * recoilScale;
  const kickQ = new T.Quaternion().setFromEuler(
    new T.Euler(
      recoilPitch - throwSwing,
      this.shotYaw,
      this.shotRoll
    )
  );

  this.model.quaternion.copy(this.camera.quaternion).multiply(turnQ);
  const allowed = this.allowed === null || (this.allowed.size > 0 && this.allowed.has(this.index));
  const hideSniper = this.preset?.scope && this.aiming;
  this.model.visible = allowed && !hideSniper && (this.swapT <= 0 || swapProgress > 0.42);

  if (this.swapOldModel && this.swapT > 0) {
    const oldLower = smoothstep(0, 0.58, swapProgress);
    const oldOffset = new T.Vector3(0, -oldLower * 0.31, oldLower * 0.045)
      .applyQuaternion(this.camera.quaternion);
    this.swapOldModel.position.copy(base).add(oldOffset);
    this.swapOldModel.quaternion.copy(this.camera.quaternion).multiply(turnQ);
    this.swapOldModel.visible = allowed && !hideSniper && swapProgress < 0.62;
  }

  this.weaponGroup.position.set(
    0,
    0.015 * aim + reloadRaise * 0.15 * reloadLift - reloadLower * 0.035 - removeMag * 0.025 + insertMag * 0.035,
    (p.name === 'ESPINGARDA' ? 0.12 : 0) - reloadRaise * 0.05 + reloadLower * 0.045 - removeMag * 0.015 + insertMag * 0.025
  );

  this.weaponGroup.quaternion.copy(kickQ);
  if (this.magazineGroup) {
    this.magazineGroup.position.set(0, -magazineOut * 0.28, magazineOut * 0.035);
    this.magazineGroup.rotation.x = magazineOut * 0.12;
  }
  if (this.pistolSlideGroup) {
    this.pistolSlideGroup.position.z = pistolSlideTap * 0.075;
  }
  if (this.sniperBolt) {
    const boltP = this.sniperBoltT > 0 ? 1 - this.sniperBoltT / 0.42 : 1;
    const boltOut = Math.sin(Math.min(1, boltP * 2.1) * Math.PI * 0.5) * (1 - smoothstep(0.48, 0.62, boltP)) * (Number(workshopAnim.boltTravel) || 1);
    this.sniperBolt.position.set(boltOut * 0.10, boltOut * 0.025, boltOut * 0.17);
    this.sniperBolt.rotation.z = -boltOut * 0.16;
  }

  // Shotgun recoil translates rearward instead of pitching the muzzle down.
  if (p.name === 'ESPINGARDA') {
    this.weaponGroup.position.z += this.shotKick * 1.30;
  }
  this.weaponGroup.rotation.x +=
    -reloadRaise * 0.38 +
    reloadLower * 0.12 +
    removeMag * 0.22 +
    insertMag * 0.34 +
    shellReach * 0.12;

  const pumpProgress = this.pumpT > 0
    ? 1 - this.pumpT / this.pumpDuration
    : 0;

  const pumpStroke = pumpProgress < 0.42
    ? smoothstep(0, 0.42, pumpProgress)
    : 1 - smoothstep(0.42, 1, pumpProgress);

  const pumpAmount = p.name === 'ESPINGARDA'
    ? pumpStroke
    : 0;

  const pumpOffset = pumpAmount * 0.20 * (Number(workshopAnim.pumpTravel) || 1);

  if (this.shotgunPump) {
    // Move the fore-end slightly toward the receiver so the support hand closes around it.
    this.shotgunPump.position.z = 0.12 + pumpOffset;
  }

  this.handGroup.position.set(
    -removeMag * 0.045,
    reloadRaise * 0.08 - removeMag * 0.17 - magazineOut * 0.10 - reloadLower * 0.045 + insertMag * 0.10 - shellReach * 0.025,
    removeMag * 0.18 + magazineOut * 0.12 - insertMag * 0.10 + shellReach * 0.34 + pumpOffset * 0.65 + (p.name === 'ESPINGARDA' ? this.shotKick * 0.55 : 0)
  );

  this.handGroup.rotation.set(
    -reloadRaise * 0.22 + removeMag * 0.50 + reloadLower * 0.18 + insertMag * 0.32 + shellReach * 0.18 - pumpAmount * 0.06,
    0,
    -this.walkLean * 0.45 + removeMag * 0.24 - insertMag * 0.20 + pumpAmount * 0.25
  );

  const workshopModel = this.workshopOverride?.model || {};
  this.weaponGroup.position.x += Number(workshopModel.x) || 0;
  this.weaponGroup.position.y += Number(workshopModel.y) || 0;
  this.weaponGroup.position.z += Number(workshopModel.z) || 0;
  this.weaponGroup.rotation.x += Number(workshopModel.rx) || 0;
  this.weaponGroup.rotation.y += Number(workshopModel.ry) || 0;
  this.weaponGroup.rotation.z += Number(workshopModel.rz) || 0;
  this.weaponGroup.scale.setScalar(Math.max(0.55, Math.min(1.8, Number(workshopModel.scale) || 1)));

  if (p.throwable) {
    this.rightHandGroup.position.set(-0.015, 0.015 - grenadeReloadPose * 0.07, 0);
    this.rightHandGroup.rotation.set(throwPose * 0.78 + grenadeReloadPose * 0.66, 0, -throwPose * 0.16 - grenadeReloadPose * 0.06);
    if (this.heldGrenade) this.heldGrenade.rotation.x = -throwPose * 0.35 - grenadeReloadPose * 0.45;
  } else {
    this.rightHandGroup.position.set(0, reloadRaise * 0.10 - reloadLower * 0.035, p.name === 'ESPINGARDA' ? this.shotKick * 0.55 : 0);
    this.rightHandGroup.rotation.set(-reloadRaise * 0.20 + reloadLower * 0.08, 0, 0);
  }
  this.handGroup.scale.set(1,1,1);
  this.rightHandGroup.scale.set(1,1,1);

  // Static Workshop transforms for the weapon and hand groups.
  const groupEdits = this.workshopOverride?.model?.groups || {};
  for (const [group,name] of [[this.weaponGroup,'weapon'],[this.handGroup,'leftHand'],[this.rightHandGroup,'rightHand']]) {
    const edit = groupEdits[name]; if (!edit) continue;
    const pos=edit.pos||[0,0,0],rot=edit.rot||[0,0,0],scale=edit.scale||[1,1,1];
    group.position.add(new T.Vector3(Number(pos[0])||0,Number(pos[1])||0,Number(pos[2])||0));
    group.rotation.x+=Number(rot[0])||0;group.rotation.y+=Number(rot[1])||0;group.rotation.z+=Number(rot[2])||0;
    group.scale.multiply(new T.Vector3(Number(scale[0])||1,Number(scale[1])||1,Number(scale[2])||1));
  }

  // Workshop tracks store editable changes relative to the original sampled procedural poses.
  const customAction = this.workshopAnimActive;
  const customTracks = customAction && this.workshopOverride?.animation?.tracks?.[customAction];
  if (customTracks && typeof customTracks === 'object') {
    const t = T.MathUtils.clamp((this.workshopAnimClock || 0) / Math.max(0.001, this.workshopAnimDuration || 1), 0, 1);
    const sample = keys => {
      if (!Array.isArray(keys) || !keys.length) return null;
      const sorted = [...keys].sort((a,b)=>a.t-b.t);
      let a=sorted[0], b=sorted[sorted.length-1];
      if (t <= a.t) b=a;
      else if (t >= b.t) a=b;
      else for (let i=0;i<sorted.length-1;i++) if(t>=sorted[i].t&&t<=sorted[i+1].t){a=sorted[i];b=sorted[i+1];break;}
      const span=Math.max(0.0001,b.t-a.t);let f=(t-a.t)/span;const easing=a.easing||'linear';if(easing==='smooth')f=f*f*(3-2*f);else if(easing==='easeIn')f=f*f;else if(easing==='easeOut')f=1-(1-f)*(1-f);else if(easing==='easeInOut')f=f<.5?2*f*f:1-Math.pow(-2*f+2,2)/2;
      const mix=(x,y,d)=>Number(x??d)*(1-f)+Number(y??d)*f;
      const ap=a.pos||[0,0,0],bp=b.pos||[0,0,0],ar=a.rot||[0,0,0],br=b.rot||[0,0,0],as=a.scale||[1,1,1],bs=b.scale||[1,1,1];
      return {pos:[0,1,2].map(i=>mix(ap[i],bp[i],0)),rot:[0,1,2].map(i=>mix(ar[i],br[i],0)),scale:[0,1,2].map(i=>mix(as[i],bs[i],1))};
    };
    for (const [partName, track] of Object.entries(customTracks)) {
      const target = partName === 'viewmodel' ? this.model : (this.model.getObjectByName(partName) || this.weaponGroup.getObjectByName(partName) || this.handGroup.getObjectByName(partName) || this.rightHandGroup.getObjectByName(partName));
      const value = sample(track?.keys);
      if (!target || !value) continue;
      const baseValue = Array.isArray(track?.baseKeys) ? sample(track.baseKeys) : null;
      const position = baseValue ? value.pos.map((v,i)=>v-baseValue.pos[i]) : value.pos;
      const rotation = baseValue ? value.rot.map((v,i)=>v-baseValue.rot[i]) : value.rot;
      const scale = baseValue ? value.scale.map((v,i)=>v/Math.max(.0001,baseValue.scale[i])) : value.scale;
      target.position.add(new T.Vector3(...position));
      target.rotation.x += rotation[0]; target.rotation.y += rotation[1]; target.rotation.z += rotation[2];
      target.scale.multiply(new T.Vector3(...scale));
    }
  }

  this.model.updateMatrixWorld(true);
}

  // ---------- Loop principal ----------

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.workshopAnimActive) {
      this.workshopAnimClock = (this.workshopAnimClock || 0) + dt;
      if (this.workshopAnimClock >= (this.workshopAnimDuration || 1)) this.workshopAnimActive = '';
    }
    this.sniperBoltT = Math.max(0, this.sniperBoltT - dt);
    this.equipLockT = Math.max(0, this.equipLockT - dt);
    this.swapCooldownT = Math.max(0, this.swapCooldownT - dt);
    const desiredFov = this.aiming
      ? (this.preset?.aimFov || (this.preset?.scope ? this.preset.scopeFov : this.baseFov * 0.9))
      : this.baseFov + this.speedFov;
    const fovAlpha = 1 - Math.exp(-dt * 9);
    const nextFov = this.camera.fov + (desiredFov - this.camera.fov) * fovAlpha;
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.swapT = Math.max(0, this.swapT - dt);
    if (this.swapT <= 0 && this.swapOldModel) {
      this.scene.remove(this.swapOldModel);
      this.swapOldModel = null;
    }

    if (this.lastCam) {
      const speed = this.camera.position.distanceTo(this.lastCam) /
        Math.max(dt, 1e-4);
      const target = speed > 1.35 ? 1 : 0;
      const smooth = 1 - Math.exp(-dt * 7.5);
      this.moveAmt += (target - this.moveAmt) * smooth;
      this.inputMagnitude = Math.min(1, speed / Math.max(this.preset.moveSpeed || 8, 1));
      this.bobT += dt * 6.4 * this.moveAmt;
      if (this.moveAmt > 0.22) {
        this.footstepT -= dt;
        if (this.footstepT <= 0) {
          const t = now();
          burst(t, 0.055, 'lowpass', 180 + Math.random()*90, 0.8, 0.10, 0.004);
          click(t + 0.012, 650 + Math.random()*180, 0.035);
          this.footstepT = this.aiming ? 0.62 : 0.43;
        }
      } else this.footstepT = Math.min(this.footstepT, 0.08);
    }

    // Camera-turn lag: the weapon gently trails the camera instead of snapping with it.
    const yawDelta = Math.atan2(
      Math.sin(this.camera.rotation.y - this.lastCamYaw),
      Math.cos(this.camera.rotation.y - this.lastCamYaw)
    );
    const pitchDelta = this.camera.rotation.x - this.lastCamPitch;
    const swayTargetX = this.THREE.MathUtils.clamp(-yawDelta * 2.6, -0.11, 0.11);
    const swayTargetY = this.THREE.MathUtils.clamp(-pitchDelta * 1.9, -0.08, 0.08);
    const turnSmooth = 1 - Math.exp(-dt * 9);
    this.swayX += (swayTargetX - this.swayX) * turnSmooth;
    this.swayY += (swayTargetY - this.swayY) * turnSmooth;
    this.walkLean += ((this.inputMagnitude || 0) * 0.035 - this.walkLean) * turnSmooth;
    this.lastCamYaw = this.camera.rotation.y;
    this.lastCamPitch = this.camera.rotation.x;
    this.aimBlend += ((this.aiming ? 1 : 0) - this.aimBlend) * (1 - Math.exp(-dt * 12));
    this.airBlend += ((this.airborne ? 1 : 0) - this.airBlend) * (1 - Math.exp(-dt * 8));
    this.grenadeEquipT = Math.max(0, this.grenadeEquipT - dt);
    for (const sight of this.aimSightParts) sight.visible = this.aimBlend < 0.45;

    this.lastCam = this.camera.position.clone();

    this.throwT = Math.max(0, this.throwT - dt);

    // Shotgun 
this.pumpT = Math.max(0, this.pumpT - dt);



    // Armas automáticas continuam disparando enquanto o botão estiver pressionado.
    if (this.trigger && this.preset.auto) {
      this.fire();
    }

 if (this.reloadT > 0) {
  this.reloadT = Math.max(0, this.reloadT - dt);

  if (this.reloadT <= 0) {
    const p = this.preset;

    if (this.shotgunReloading) {
      const hasReserve =
        !this.limitReserve ||
        p.reserve === 0 ||
        (this.reserveAmmo[this.index] || 0) > 0;

      if (this.ammo < p.mag && hasReserve) {
        this.ammo++;

        if (this.limitReserve && p.reserve !== 0) {
          this.reserveAmmo[this.index]--;
        }

        reloadEndSound();
      }

      const canInsertAnother =
        this.ammo < p.mag &&
        (
          !this.limitReserve ||
          p.reserve === 0 ||
          (this.reserveAmmo[this.index] || 0) > 0
        );

      if (canInsertAnother) {
        // Start the next individual shell insertion.
        this.reloadT = (p.shellReload || 0.62) * Math.max(0.5, Math.min(1.8, Number(this.workshopOverride?.animation?.reloadDuration) || 1));
      } else {
        this.shotgunReloading = false;
      }
    } else {
      const mag = p.mag;
      const need = mag - this.ammo;

      if (!this.limitReserve || p.reserve === 0) {
        this.ammo = mag;
      } else {
        const take = Math.min(
          need,
          this.reserveAmmo[this.index] || 0
        );

        this.ammo += take;
        this.reserveAmmo[this.index] -= take;
      }

      reloadEndSound();
    }

    this.state[this.index] = {
      ammo: this.ammo,
      reloadT: this.reloadT,
      shotgunReloading: this.shotgunReloading
    };
  }
}

    this.kick *= Math.exp(-dt * 13);
    this.pull *= Math.exp(-dt * 12);
    this.shotKick *= Math.exp(-dt * 17);
    this.shotYaw *= Math.exp(-dt * 15);
    this.shotRoll *= Math.exp(-dt * 16);

    // Soltou o gatilho: a mira volta sozinha (padrão previsível)
    this.recoilHold = Math.max(0, this.recoilHold - dt);
    if (this.recoilHold <= 0) {
      const backP = Math.min(this.recoilPitch, dt * 0.55);
      const backY = Math.min(Math.abs(this.recoilYaw), dt * 0.35) * Math.sign(this.recoilYaw || 1);
      if (this.recoilPitch > 0.0001 || Math.abs(this.recoilYaw) > 0.0001) {
    const partialRecovery = 0.40;

if (this.onRecoil) {
  this.onRecoil(
    -backP * partialRecovery,
    -backY * partialRecovery
  );
}

this.recoilPitch = Math.max(0, this.recoilPitch - backP);
this.recoilYaw -= backY;
      }
      if (this.cooldown <= 0) this.shotIndex = 0;
    }

    this.flashT -= dt;

    if (this.flashT <= 0) {
      this.flash.visible = false;
      if (this.flashLight) this.flashLight.intensity = 0;
    } else if (this.flashLight) {
      this.flashLight.intensity *= Math.exp(-dt * 45);
    }

    this.updateModel();
    this.updateTrajectory();
    this.updateCrosshair();
    this.updateLabel();

    // Bullet holes persist for 30 seconds and then clean up their own GPU resources.
    for (let i = this.bulletHoles.length - 1; i >= 0; i--) {
      const hole = this.bulletHoles[i];
      hole.life -= dt;
      hole.mesh.material.opacity = 0.82 * Math.min(1, hole.life / 1.5);
      if (hole.life <= 0) {
        this.scene.remove(hole.mesh);
        hole.mesh.material.dispose();
        this.bulletHoles.splice(i, 1);
      }
    }

    // Efeitos dos rastros.
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];

      e.life -= dt;

      const k = Math.max(0, e.life / e.max);

      e.core.material.opacity = 0.98 * k;
      e.glow.material.opacity = 0.72 * k;

      if (e.life <= 0) {
        this.scene.remove(e.group);

        e.group.children.forEach(m => m.geometry.dispose());

        e.core.material.dispose();
        e.glow.material.dispose();

        this.effects.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const e = this.explosions[i];
      e.life -= dt;
      const alpha = Math.max(0, e.life / e.max);
      e.shell.material.opacity = 0.82 * alpha;
      e.fill.material.opacity = 0.09 * alpha;
      e.ring.material.opacity = 0.9 * alpha;
      if (e.life <= 0) {
        this.scene.remove(e.group);
        e.group.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        this.explosions.splice(i, 1);
      }
    }

    this.updateIce(dt);

    // Granadas.
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];

      g.stepAccumulator = (g.stepAccumulator || 0) + dt;
      const physicsStep = 1 / 120;
      let subSteps = 0;
      while (g.stepAccumulator >= physicsStep && subSteps < 16) {
        g.mesh.position.copy(this.simulateGrenadeStep(g.mesh.position, g.vel, physicsStep));
        g.stepAccumulator -= physicsStep;
        subSteps++;
      }
      g.mesh.rotation.x += dt * 8;
      g.fuse -= dt;

      if (g.fuse <= 0) {
        if (g.utilityType === 'flash' || g.utilityType === 'smoke') {
          grenadeBlastSound();
          if (g.utilityType === 'flash') {
            this.spawnParticles(g.mesh.position, 0xffffff, 24, 6, 0.45);
          } else {
            this.spawnSmoke(g.mesh.position, 34, g.radius);
          }
          if (this.onUtilityExplode) {
            this.onUtilityExplode(g.utilityType, g.mesh.position.clone(), g.radius);
          }
        } else {
          this.explodeAt(g.mesh.position, g.radius, g.damage, g.incendiary);
        }
        this.scene.remove(g.mesh);
        g.mesh.traverse?.(obj => {
          if (obj.geometry && obj.geometry !== this.grenadeGeo) obj.geometry.dispose();
          if (obj.material && obj.material !== this.grenadeMat) obj.material.dispose();
        });
        this.grenades.splice(i, 1);
      }
    }

    // Molotov fire keeps burning and deals damage in small time-based ticks.
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const f = this.fireZones[i];
      f.life -= dt;
      f.tick += dt;
      const pulse = 0.2 + Math.abs(Math.sin((4.8 - f.life) * 7)) * 0.16;
      f.disc.material.opacity = pulse;
      f.rim.material.opacity = Math.max(0, f.life / f.max);
      if (f.tick >= 0.4) {
        const elapsed = f.tick;
        f.tick = 0;
        if (this.onFireDamage) {
          this.onFireDamage(f.x, f.z, f.radius, f.damagePerSecond * elapsed);
        }
        const flamePoint = new this.THREE.Vector3(
          f.x + (Math.random() - 0.5) * f.radius,
          0.25,
          f.z + (Math.random() - 0.5) * f.radius
        );
        this.spawnParticles(flamePoint, 0xff7424, 3, 2.5, 0.32);
      }
      if (f.life <= 0) {
        this.scene.remove(f.group);
        f.group.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        this.fireZones.splice(i, 1);
      }
    }

    // Partículas.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const s = this.particles[i];

      s.life -= dt;
      s.vel.y -= (s.gravity ?? 14) * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.smoke) {
        const age = 1 - Math.max(0, s.life) / s.max;
        const scale = 1 + age * (s.grow || 1.4);
        s.mesh.scale.setScalar(scale);
        s.mesh.rotation.y += (s.spin || 0) * dt;
        if (s.mesh.material) s.mesh.material.opacity = 0.48 * Math.max(0, s.life / s.max);
      }

      if (s.life <= 0 || s.mesh.position.y < 0) {
        this.scene.remove(s.mesh);
        if (s.smoke) {
          s.mesh.geometry?.dispose?.();
          s.mesh.material?.dispose?.();
        }
        this.particles.splice(i, 1);
      }
    }
  }
}


// Builds a preview from the exact same geometry/material branches used by the live viewmodel.
// The isolated builder intentionally omits the hands and muzzle flash from the returned model.
export function createWeaponPreviewModel(THREE, index, faction = 'neutral', options = {}) {
  const preset = PRESETS[index];
  if (!preset) throw new RangeError(`Unknown weapon preview index: ${index}`);
  const builder = Object.create(Weapon.prototype);
  builder.THREE = THREE;
  builder.faction = faction;
  builder.workshopOverride = getWeaponWorkshopSettings(index) || null;
  builder.gunBox = new THREE.BoxGeometry(1, 1, 1);
  builder.gunMats = new Map();
  builder.model = new THREE.Group();
  builder.flashMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.95, depthTest: false });
  builder.createTrajectoryLine = () => {};
  builder.buildModel(preset);

  const preview = new THREE.Group();
  const source = preset.throwable ? builder.rightHandGroup : builder.weaponGroup;
  const gunClone = source ? source.clone(true) : new THREE.Group();
  gunClone.name = 'weapon';
  preview.add(gunClone);

  if (options.includeHands) {
    if (!preset.throwable && builder.handGroup) {
      const left = builder.handGroup.clone(true); left.name = 'leftHand'; preview.add(left);
    }
    if (!preset.throwable && builder.rightHandGroup) {
      const right = builder.rightHandGroup.clone(true); right.name = 'rightHand'; preview.add(right);
    }
  }

  const previewGeometries = new Set();
  const previewMaterials = new Set();
  preview.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      if (obj.geometry) obj.geometry = obj.geometry.clone();
      if (Array.isArray(obj.material)) obj.material = obj.material.map(material => material?.clone?.() || material);
      else if (obj.material?.clone) obj.material = obj.material.clone();
      const solidMaterials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const material of solidMaterials) {
        if (!material) continue;
        material.wireframe = false;
        material.transparent = false;
        material.opacity = 1;
        material.depthWrite = true;
        material.depthTest = true;
        if ('side' in material) material.side = THREE.FrontSide;
        material.needsUpdate = true;
      }
      if (obj.geometry) previewGeometries.add(obj.geometry);
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const material of materials) if (material) previewMaterials.add(material);
    }
  });

  // The preview owns cloned resources; dispose the isolated builder immediately.
  const sourceGeometries = new Set();
  const sourceMaterials = new Set();
  builder.model.traverse(obj => {
    if (obj.geometry) sourceGeometries.add(obj.geometry);
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of materials) if (material && material !== builder.flashMat) sourceMaterials.add(material);
  });
  for (const geometry of sourceGeometries) geometry.dispose?.();
  for (const material of sourceMaterials) material.dispose?.();
  builder.flashMat.dispose?.();
  builder.gunMats?.forEach?.(material => material.dispose?.());
  builder.gunBox?.dispose?.();

  preview.userData.previewOwnedResources = { geometries: previewGeometries, materials: previewMaterials };
  return preview;
}


// Preview controller used by Workshop. It drives the exact same updateModel()
// procedure as the live viewmodel, rather than a second hand-authored animation.
export function createWeaponAnimationPreviewModel(THREE, index, camera = null) {
  const preset = PRESETS[index];
  if (!preset) throw new RangeError(`Unknown weapon preview index: ${index}`);
  const builder = Object.create(Weapon.prototype);
  builder.THREE = THREE;
  builder.index = index;
  builder.preset = preset;
  builder.faction = 'neutral';
  builder.camera = camera || new THREE.PerspectiveCamera(42, 1, 0.01, 100);
  builder.camera.position.set(0, 0, 0.85);
  builder.camera.lookAt(0, 0, 0);
  builder.camera.updateMatrixWorld(true);
  builder.workshopOverride = getWeaponWorkshopSettings(index) || null;
  builder.gunBox = new THREE.BoxGeometry(1, 1, 1);
  builder.gunMats = new Map();
  builder.flashMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.95, depthTest: false });
  builder.createTrajectoryLine = () => {};
  builder.model = new THREE.Group();
  builder.model.name = 'viewmodel';
  builder.model.visible = true;
  Object.assign(builder, {
    allowed: null, aiming: false, aimBlend: 0, bobT: 0, moveAmt: 0,
    swayX: 0, swayY: 0, pull: 0, shotKick: 0, kick: 0, shotYaw: 0,
    shotRoll: 0, walkLean: 0, airBlend: 0, sliding: false,
    swapT: 0, swapDuration: 0.52, swapOldModel: null, sniperBoltT: 0,
    pumpT: 0, pumpDuration: 0.34, shotgunReloading: false,
    reloadT: 0, grenadeEquipT: 0, throwT: 0, heldGrenade: null,
    scoped: false, modelVisible: true
  });
  builder.buildModel(preset);
  builder.model.visible = true;
  const base = new Map();
  builder.model.traverse(object => {
    if (object.isMesh || object.isGroup) base.set(object, {
      pos: object.position.clone(), rot: object.rotation.clone(),
      quat: object.quaternion.clone(), scale: object.scale.clone()
    });
  });
  const reset = () => {
    for (const [object, pose] of base) {
      object.position.copy(pose.pos); object.rotation.copy(pose.rot);
      object.quaternion.copy(pose.quat); object.scale.copy(pose.scale);
    }
    builder.model.position.set(0, 0, 0);
    builder.model.quaternion.identity();
    builder.model.scale.set(1, 1, 1);
    builder.model.visible = true;
    builder.reloadT = 0; builder.shotgunReloading = false;
    builder.swapT = 0; builder.throwT = 0; builder.grenadeEquipT = 0;
    builder.sniperBoltT = 0; builder.pumpT = 0;
    builder.shotKick = 0; builder.kick = 0;
  };
  const setAction = (action, progress, duration = 1) => {
    const t = Math.max(0, Math.min(1, Number(progress) || 0));
    reset();
    const anim = builder.workshopOverride?.animation || {};
    const reloadScale = Math.max(0.5, Math.min(1.8, Number(anim.reloadDuration) || 1));
    if (action === 'reload') {
      builder.shotgunReloading = preset.name === 'ESPINGARDA';
      const baseDuration = (builder.shotgunReloading ? (preset.shellReload || 0.62) : (preset.reload || 1)) * reloadScale;
      builder.reloadT = (1 - t) * baseDuration;
    } else if (action === 'equip') {
      builder.swapDuration = Math.max(0.2, Math.min(5, Number(duration) || 0.52));
      builder.swapT = (1 - t) * builder.swapDuration;
    } else if (action === 'shoot') {
      builder.shotKick = Math.exp(-t * 7) * (preset.name === 'SNIPER' ? 0.34 : 0.12);
      builder.kick = Math.exp(-t * 6) * (preset.recoil || 0.05);
      builder.shotYaw = Math.sin(t * Math.PI) * 0.025;
    } else if (action === 'special') {
      if (preset.throwable) builder.throwT = (1 - t) * 0.36;
      else if (preset.name === 'SNIPER' || preset.name === 'KONGSBERG M59') builder.sniperBoltT = (1 - t) * 0.42;
      else if (preset.name === 'ESPINGARDA' || preset.name === 'DOUBLE BARREL') builder.pumpT = (1 - t) * builder.pumpDuration;
      else builder.shotKick = Math.exp(-t * 5) * 0.16;
    }
    builder.camera.updateMatrixWorld(true);
    builder.updateModel();
    builder.model.visible = true; // Keep the full action visible in the isolated Workshop preview.
    builder.model.updateMatrixWorld(true);
  };
  setAction('idle', 1, 1);
  return {
    model: builder.model,
    setAction,
    setAiming(enabled) { builder.aimBlend = enabled ? 1 : 0; builder.aiming = !!enabled; builder.updateModel(); builder.model.updateMatrixWorld(true); },
    samplePose(partName) {
      const object = builder.model.getObjectByName(partName);
      const pose = object && base.get(object);
      if (!object || !pose) return null;
      return {
        pos: [object.position.x-pose.pos.x, object.position.y-pose.pos.y, object.position.z-pose.pos.z],
        rot: [object.rotation.x-pose.rot.x, object.rotation.y-pose.rot.y, object.rotation.z-pose.rot.z],
        scale: [object.scale.x/(pose.scale.x||1), object.scale.y/(pose.scale.y||1), object.scale.z/(pose.scale.z||1)]
      };
    },
    dispose() {
      const geometries = new Set(), materials = new Set();
      builder.model.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        const list = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of list) if (material) materials.add(material);
      });
      for (const geometry of geometries) geometry.dispose?.();
      for (const material of materials) material.dispose?.();
      builder.gunBox?.dispose?.(); builder.gunMats?.forEach?.(material => material.dispose?.());
      builder.flashMat?.dispose?.();
    }
  };
}
