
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
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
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
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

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
  burst(t, 0.05, 'highpass', 2500, 0.7, 0.9, 0.0008);
  burst(t, 0.12, 'bandpass', 900, 0.8, 0.6, 0.002);
  sweep(t, 0.18, 160, 55, 0.7);
  click(t + 0.07, 3500, 0.25);
}

function rifleSound() {
  const t = now();
  burst(t, 0.035, 'highpass', 3200, 0.6, 1, 0.0005);
  burst(t, 0.1, 'bandpass', 1400, 1, 0.6);
  sweep(t, 0.14, 230, 70, 0.6);
  burst(t + 0.01, 0.4, 'lowpass', 500, 0.5, 0.18);
}

function shotgunSound() {
  const t = now();
  burst(t, 0.06, 'lowpass', 2000, 0.7, 1, 0.001);
  sweep(t, 0.6, 95, 30, 1);
  burst(t, 0.5, 'lowpass', 400, 0.6, 0.45, 0.005);
  click(t + 0.42, 2800, 0.5);
  burst(t + 0.45, 0.08, 'bandpass', 1200, 2, 0.3);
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
  burst(t, 0.03, 'highpass', 2800, 0.6, 0.7, 0.0005);
  burst(t, 0.07, 'bandpass', 1200, 1, 0.4);
  sweep(t, 0.1, 200, 90, 0.4);
}

function sniperSound() {
  const t = now();
  burst(t, 0.03, 'highpass', 3500, 0.6, 1.2, 0.0005);
  sweep(t, 0.9, 120, 30, 1);
  burst(t, 0.9, 'lowpass', 600, 0.5, 0.3);
  click(t + 0.55, 2500, 0.35);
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

const PRESETS = [
  {
    name: 'PISTOLA', damage: 35, auto: false, fireRate: 0.24,
    pellets: 1, spread: 0.004, range: 60, mag: 12, reload: 1.1, reserve: 4,
    recoil: 0.09, pull: 0.03, barrel: 0.45, body: 0x2f3338,
    pattern: [[0.010, 0.001], [0.012, -0.001], [0.014, 0.002]],
    sound: pistolSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {,
  {
    name: 'RIFLE', damage: 36, auto: true, fireRate: 0.1,
    pellets: 1, spread: 0.006, moveSpread: 0.05, range: 100, mag: 30, reload: 2.4, reserve: 3,
    recoil: 0.05, pull: 0.02, barrel: 0.8, body: 0x3d4a2f,
    pattern: RECOIL_AK,
    sound: rifleSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {,
  {
    name: 'ESPINGARDA', damage: 22, auto: false, fireRate: 0.8,
    pellets: 6, spread: 0.07, moveSpread: 0.03, range: 30, mag: 6, reload: 2.1, reserve: 4,
    recoil: 0.2, pull: 0.06, barrel: 0.65, body: 0x6b4a2e,
    pattern: [[0.06, 0.005], [0.05, -0.005]],
    sound: shotgunSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {,
  {
    name: 'GRANADA', damage: 80, radius: 6, throwable: true,
    auto: false, fireRate: 1, pellets: 1, spread: 0,
    range: 20, mag: 3, reload: 3, reserve: 0, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x4f5b3a, fuse: 1.4, speed: 16,
    sound: grenadeThrowSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {,
  {
    name: 'SUBMETRALHADORA', damage: 26, auto: true,
    fireRate: 0.075, pellets: 1, spread: 0.009, moveSpread: 0.035,
    range: 60, mag: 30, reload: 2.0, reserve: 4, recoil: 0.04,
    pull: 0.015, barrel: 0.5, body: 0x2a2f36,
    pattern: RECOIL_SMG,
    sound: smgSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {,
  {
    name: 'SNIPER', damage: 115, auto: false,
    fireRate: 1.45, pellets: 1, spread: 0.02, moveSpread: 0.09,
    range: 150, mag: 5, reload: 3.0, reserve: 2, recoil: 0.18,
    pull: 0.05, barrel: 1.1, body: 0x3b4a3a,
    scope: true, scopeFov: 26,
    pattern: [[0.075, 0]],
    sound: sniperSound
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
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

    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);

    this.cooldown = 0;
    this.hits = 0;
    this.effects = [];
    this.kick = 0;
    this.pull = 0;
    this.flashT = 0;

    // Cada dedo ou botão possui um identificador independente.
    this.trigger = false;
    this.triggerPointers = new Set();

    this.lastLabel = '';
    this.grenades = [];
    this.grenadeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    this.grenadeMat = new THREE.MeshLambertMaterial({ color: 0x4f5b3a });
    this.onExplode = null;

    this.bobT = 0;
    this.moveAmt = 0;
    this.swapT = 0;
    this.throwT = 0;
    this.lastCam = null;

    this.iceCd = 0;
    this.iceWalls = [];

    this.presets = PRESETS;
    this.state = PRESETS.map(p => ({ ammo: p.mag, reloadT: 0 }));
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
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    this.model = new THREE.Group();
    this.model.visible = false;
    scene.add(this.model);

    this.buildLabel();

    // Troca de arma sem interferir no botão de disparo.
    document.querySelectorAll('.slot').forEach((el, i) => {
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.select(i);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    this.select(0);

    window.addEventListener('keydown', e => {
      const n = Number(e.key);
      if (n >= 1 && n <= PRESETS.length) this.select(n - 1);
      if (e.key === 'r' || e.key === 'R') this.startReload();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    // Mira do sniper no PC: botão direito
    window.addEventListener('mousedown', e => {
      if (e.button === 2) this.toggleScope();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
    window.addEventListener('contextmenu', e => {
      if (this.preset.scope) e.preventDefault();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    const fireBtn = document.querySelector('#fire');

    fireBtn?.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.beginTrigger(e.pointerId);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    window.addEventListener('pointerup', e => {
      this.endTrigger(e.pointerId);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    window.addEventListener('pointercancel', e => {
      this.endTrigger(e.pointerId);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    window.addEventListener('blur', () => this.clearTriggers());

    this.bindIce();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearTriggers();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Controle independente do disparo ----------

  beginTrigger(pointerId) {
    if (pointerId == null) return;
    this.triggerPointers.add(pointerId);
    this.trigger = this.triggerPointers.size > 0;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  endTrigger(pointerId) {
    if (pointerId == null) return;
    this.triggerPointers.delete(pointerId);
    this.trigger = this.triggerPointers.size > 0;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  clearTriggers() {
    this.triggerPointers.clear();
    this.trigger = false;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Interface ----------

  setScope(on) {
    if (!this.preset.scope) on = false;
    if (this.scoped === on) return;

    this.scoped = on;
    this.camera.fov = on ? this.preset.scopeFov : this.baseFov;
    this.camera.updateProjectionMatrix();
    if (this.scopeBtn) {
      this.scopeBtn.textContent = on ? 'SAIR DA MIRA' : 'MIRA';
      this.scopeBtn.style.background = on ? '#ff9f1c' : '#0b1218cc';
      this.scopeBtn.style.color = on ? '#1c1c1c' : '#fff';
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  toggleScope() {
    this.setScope(!this.scoped);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  buildLabel() {
    let label = document.querySelector('#weapon');

    if (!label) {
      label = document.createElement('div');
      label.style.cssText =
        'position:fixed;top:46px;right:14px;padding:4px 10px;border-radius:6px;' +
        'background:rgba(0,0,0,.35);color:#fff;font:600 13px system-ui,sans-serif;' +
        'letter-spacing:1px;z-index:5;';
      document.body.appendChild(label);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    label.style.pointerEvents = 'auto';
    label.style.cursor = 'pointer';

    label.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.select((this.index + 1) % PRESETS.length);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    this.label = label;

    // Botão de mira para o sniper (celular)
    if (!this.scopeBtn) {
      const b = document.createElement('button');
      b.textContent = 'MIRA';
      b.style.cssText =
        'position:fixed;top:76px;right:14px;padding:6px 10px;border:0;border-radius:6px;' +
        'background:#0b1218cc;color:#fff;font:800 12px system-ui,Arial,sans-serif;' +
        'z-index:6;pointer-events:auto;display:none;';
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleScope();
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
      document.body.appendChild(b);
      this.scopeBtn = b;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    // Atualiza visibilidade do scope UI
    this.toggleScopeUI(this.scoped);

    const p = this.preset;

    if (this.scopeBtn) {
      this.scopeBtn.style.display = p.scope ? 'block' : 'none';
      if (!p.scope && this.scoped) this.setScope(false);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    const reserve = this.reserveAmmo[this.index] || 0;
    const showReserve = this.limitReserve && p.reserve !== 0;
    const ammoText = this.reloadT > 0
      ? 'RECARREGANDO'
      : (showReserve ? `${this.ammo}/${reserve}` : `${this.ammo}/${p.mag}`);

    const text = `${p.name} ${ammoText} (${this.index + 1})`;

    if (text !== this.lastLabel) {
      this.label.textContent = text;
      this.lastLabel = text;

      const ammoEl = document.querySelector('#ammo');
      if (ammoEl) ammoEl.textContent = ammoText;

      document.querySelectorAll('.slot').forEach((el, i) => {
        el.classList.toggle('on', i === this.index);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Modelo da arma ----------

  gunMat(color) {
    if (!this.gunMats.has(color)) {
      this.gunMats.set(
        color,
        new this.THREE.MeshLambertMaterial({ color, depthTest: false })
      );
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    return this.gunMats.get(color);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  gunPart(color, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(this.gunBox, this.gunMat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.renderOrder = 999;
    this.model.add(m);
    return m;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  buildModel(p) {
    while (this.model.children.length) {
      this.model.remove(this.model.children[0]);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    if (p.throwable) {
      this.gunPart(0xd9a77e, 0.2, -0.25, -0.3, 0.14, 0.14, 0.14);
      this.gunPart(0x4f5b3a, 0.2, -0.2, -0.36, 0.2, 0.2, 0.2);

      this.muzzle = new this.THREE.Object3D();
      this.muzzle.position.set(0, 0.02, -0.4);
      this.model.add(this.muzzle);

      this.flash = new this.THREE.Group();
      this.flash.visible = false;
      this.muzzle.add(this.flash);
      return;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    const sleeve = 0x3d4a5a;
    const skin = 0xd9a77e;
    const grip = 0x1b1d20;
    this.gunPart(p.body, 0, 0, -0.2, 0.12, 0.14, 0.5);
    // Barrel with texture
    this.gunPart(0x1f2226, 0, 0.02, -0.45 - p.barrel / 2, 0.06, 0.06, p.barrel);
    // Grip with checkering
    this.gunPart(grip, 0, -0.14, 0.02, 0.08, 0.16, 0.1);
    // Metal parts with slightly different shades
    this.gunPart(0xdddddd, 0, 0.1, -0.35, 0.03, 0.03, 0.05);
    this.gunPart(0x99aabb, 0, 0.12, -0.25, 0.04, 0.2, 0.1); // Additional metal detail
    // Trigger guard
    this.gunPart(0x556677, -0.05, 0.15, -0.3, 0.04, 0.15, 0.1);
    // Slide/upper receiver
    this.gunPart(0x8899aa, 0.05, 0.2, -0.1, 0.06, 0.1, 0.3);
    // Stock/buffer tube (for rifles)
    if (p.barrel > 0.4) {
      this.gunPart(0x556677, 0.1, -0.3, 0.1, 0.04, 0.15, 0.5);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    // Hammer (for some weapons)
    if (p.auto === false) {
      this.gunPart(0x556677, -0.15, 0.3, 0.05, 0.03, 0.08, 0.15);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.gunPart(sleeve, 0.2, -0.26, 0.22, 0.13, 0.13, 0.45).rotation.y = -0.25;
    this.gunPart(skin, 0.05, -0.17, 0.02, 0.09, 0.09, 0.1);
    this.gunPart(sleeve, -0.22, -0.3, -0.12, 0.13, 0.13, 0.45).rotation.y = 0.3;
    this.gunPart(skin, -0.1, -0.12, -0.42 - p.barrel * 0.3, 0.1, 0.1, 0.12);

    this.muzzle = new this.THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -(0.45 + p.barrel));
    this.model.add(this.muzzle);

    this.flash = new this.THREE.Group();

    const a = new this.THREE.Mesh(this.gunBox, this.flashMat);
    a.scale.set(0.5, 0.08, 0.08);

    const b = new this.THREE.Mesh(this.gunBox, this.flashMat);
    b.scale.set(0.08, 0.5, 0.08);

    const c = new this.THREE.Mesh(this.gunBox, this.flashMat);
    c.scale.set(0.22, 0.22, 0.08);

    this.flash.add(a, b, c);
    this.flash.position.set(0, 0, -0.06);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  select(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESETS.length) return;
    if (this.allowed && !this.allowed.has(i)) return;
    if (this.index === i) return;

    if (this.scoped) this.setScope(false);

    // Guarda a munição e recarga da arma anterior.
    if (this.preset) {
      this.state[this.index] = {
        ammo: this.ammo,
        reloadT: this.reloadT
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.index = i;
    this.preset = PRESETS[i];

    this.ammo = this.state[i].ammo;
    this.reloadT = this.state[i].reloadT;

    this.buildModel(this.preset);

    this.swapT = 0.25;
    this.cooldown = 0;

    // Não limpa os dedos pressionados.
    // Assim a troca não interrompe o disparo contínuo.
    this.updateLabel();
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Recarga e disparo ----------

  startReload() {
    const p = this.preset;

    if (this.reloadT > 0 || this.ammo === p.mag) return;
    if (this.limitReserve && p.reserve !== 0 && (this.reserveAmmo[this.index] || 0) <= 0) return;

    this.reloadT = p.reload;
    reloadStartSound();
    this.updateLabel();
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  fire() {
    if (this.locked) return false;
    if (this.cooldown > 0 || this.reloadT > 0) return false;

    const p = this.preset;

    if (this.ammo <= 0) {
      emptySound();
      this.startReload();
      return false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.ammo--;
    this.cooldown = p.fireRate;
    this.kick = p.recoil;
    this.pull = p.pull;

    // Recuo com padrão previsível (sobe e depois serpenteia)
    if (p.pattern && p.pattern.length) {
      const k = Math.min(this.shotIndex, p.pattern.length - 1);
      const step = p.pattern[k];
      const jitter = (Math.random() - 0.5) * 0.002;
      const kickY = step[0] * (this.crouching ? 0.75 : 1);
      const kickX = step[1] + jitter;
      if (this.onRecoil) this.onRecoil(kickY, kickX);
      this.recoilPitch += kickY;
      this.recoilYaw += kickX;
      this.recoilHold = 0.22;
      this.shotIndex++;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flashT = 0.05;

    p.sound();
    if (this.onShot) this.onShot();

    if (this.ammo === 0) this.startReload();

    this.updateLabel();

    if (p.throwable) {
      this.throwGrenade();
      return false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.raycaster.setFromCamera(this.center, this.camera);

    const baseDir = this.raycaster.ray.direction.clone();
    const origin = this.camera.position.clone();

    this.model.updateMatrixWorld(true);

    const muzzle = this.muzzle.getWorldPosition(
      new this.THREE.Vector3()
    );

    let hitTarget = false;

    // Precisão: parado é melhor; andando piora; agachado melhora; na mira é cirúrgico
    const moveSpread = (p.moveSpread || 0) * this.moveAmt;
    const crouchMul = this.crouching ? 0.55 : 1;
    const scopeMul = this.scoped ? 0.15 : 1;
    const spread = (p.spread + moveSpread) * crouchMul * scopeMul;

    for (let i = 0; i < p.pellets; i++) {
      const dir = baseDir.clone();

      if (spread) {
        dir.x += (Math.random() - 0.5) * 2 * spread;
        dir.y += (Math.random() - 0.5) * 2 * spread;
        dir.normalize();
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

      if (this.shootRay(origin, dir, muzzle, p)) {
        hitTarget = true;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    return hitTarget;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  throwGrenade() {
    this.throwT = 0.3;

    const THREE = this.THREE;
    const p = this.preset;

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);

    const start = this.camera.position.clone().add(
      dir.clone().multiplyScalar(0.6)
    );

    const vel = dir.multiplyScalar(p.speed).add(
      new THREE.Vector3(0, 4, 0)
    );

    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      vel,
      fuse: p.fuse,
      radius: p.radius,
      damage: p.damage
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  explodeAt(pos, radius, damage) {
    grenadeBlastSound();
    this.spawnParticles(pos, 0xff8a2a, 30, 8, 0.6);
    this.spawnParticles(pos, 0x9a9a9a, 16, 5, 1);

    if (this.onExplode) {
      this.onExplode(pos.x, pos.z, radius, damage);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Parede de gelo ----------

  bindIce() {
    this.iceBtn = document.querySelector('#ice');

    this.iceBtn?.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.placeIceWall();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    window.addEventListener('keydown', e => {
      if (e.code === 'KeyQ' && !e.repeat) {
        this.placeIceWall();
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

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

    // Comprimento ampliado: 4 para 4.6.
    // Altura e espessura permanecem inalteradas.
    const W = 4.6;
    const H = 2.6;
    const T = 0.4;

    const sx = alongX ? T : W;
    const sz = alongX ? W : T;

    const material = new THREE.MeshLambertMaterial({
      color: 0xaee8ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    const mesh = new THREE.Mesh(this.gunBox, material);
    mesh.position.set(cx, H / 2, cz);
    mesh.scale.set(sx, H, sz);

    this.scene.add(mesh);

    const collider = {
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {;

    if (this.enemies) {
      this.enemies.colliders.push(collider);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.iceWalls.push({
      mesh,
      material,
      collider,
      life: 6
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);

    this.spawnParticles(
      new THREE.Vector3(cx, 1.2, cz),
      0xdff7ff,
      14,
      4,
      0.6
    );
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  updateIce(dt) {
    this.iceCd = Math.max(0, this.iceCd - dt);

    if (this.iceBtn) {
      const text = this.iceCd > 0
        ? `${Math.ceil(this.iceCd)}s`
        : 'GELO';

      if (this.iceBtn.textContent !== text) {
        this.iceBtn.textContent = text;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    for (let i = this.iceWalls.length - 1; i >= 0; i--) {
      const w = this.iceWalls[i];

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
            this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
          this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

        this.iceWalls.splice(i, 1);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Colisões ----------

  wallDistance(o, d, range) {
    const cols = this.enemies ? this.enemies.colliders : [];
    let best = range;

    for (const c of cols) {
      if (c.glass) continue;

      let t0 = 0;
      let t1 = range;

      if (Math.abs(d.x) < 1e-9) {
        if (o.x < c.minX || o.x > c.maxX) continue;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() { else {
        let a = (c.minX - o.x) / d.x;
        let b = (c.maxX - o.x) / d.x;

        if (a > b) [a, b] = [b, a];

        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);

        if (t0 > t1) continue;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

      if (Math.abs(d.z) < 1e-9) {
        if (o.z < c.minZ || o.z > c.maxZ) continue;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() { else {
        let a = (c.minZ - o.z) / d.z;
        let b = (c.maxZ - o.z) / d.z;

        if (a > b) [a, b] = [b, a];

        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);

        if (t0 > t1) continue;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

      if (t0 < best) best = t0;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    return best;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  shootRay(origin, dir, muzzle, p) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = p.range;

    const wallT = this.wallDistance(origin, dir, p.range);

    const visibleTargets = this.targets.filter(t => t.visible);
    const visibleGlass = this.windows
      .filter(w => w.mesh.visible)
      .map(w => w.mesh);

    const hitboxes = this.enemies
      ? this.enemies.hitboxes
      : [];

    const hits = this.raycaster.intersectObjects(
      [...visibleTargets, ...visibleGlass, ...hitboxes],
      false
    );

    const hit = hits.length && hits[0].distance < wallT
      ? hits[0]
      : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(dir.clone().multiplyScalar(wallT));

    this.drawBeam(muzzle, end, p.pellets > 1 ? 0.03 : 0.06);

    if (!hit) {
      if (wallT < p.range) {
        this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      return false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    if (hit.object.userData.enemy) {
      const killed = this.enemies.applyHit(hit.object, p.damage);
      this.spawnParticles(hit.point, 0xff4a3a, 8, 3, 0.4);
      hitSound();
      if (this.onHitEnemy) this.onHitEnemy(hit.object.userData.head, killed);
      return false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    const win = this.windows.find(w => w.mesh === hit.object);

    if (win) {
      win.break();
      this.spawnParticles(hit.point, 0xcfeef7, 8, 3, 0.8);
      glassSound();
      return false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    hit.object.visible = false;
    this.hits++;

    this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
    hitSound();

    return true;
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Rastros ----------

  drawBeam(from, to, radius, color = 0xffdd00) {
    const THREE = this.THREE;
    const len = from.distanceTo(to);

    if (len < 0.01) return;

    const dir = to.clone().sub(from).normalize();

    const group = new THREE.Group();

    group.position.copy(from).add(to).multiplyScalar(0.5);

    group.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir
    );

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, len, 6),
      new THREE.MeshBasicMaterial({
        color: BEAM_CORE,
        transparent: true,
        opacity: 1,
        depthTest: false
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {)
    );

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.2, radius * 2.2, len, 6),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        depthTest: false,
        depthWrite: false
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {)
    );

    group.add(glow, core);
    group.renderOrder = 998;

    this.scene.add(group);

    this.effects.push({
      group,
      core,
      glow,
      life: 0.22,
      max: 0.22
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Partículas ----------

  particleMat(color) {
    if (!this.particleMats.has(color)) {
      this.particleMats.set(
        color,
        new this.THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.9
          this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {)
      );
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    return this.particleMats.get(color);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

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
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    while (this.particles.length > 80) {
      const old = this.particles.shift();
      this.scene.remove(old.mesh);
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  spawnShards(point) {
    this.spawnParticles(point, 0xcfeef7, 8, 3, 0.8);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Atualização do modelo ----------

  updateModel() {
    // Scope crosshair: círculo que aparece quando mira
    const scopeRay = document.createElement('div');
    scopeRay.id = 'scope-ray';
    scopeRay.style.cssText =
      'position:fixed;width:60px;height:60px;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'pointer-events:none;border:2px solid #ffd166;border-radius:50%;' +
      'background:rgba(255,209,102,0.1);z-index:10;display:none;';
    document.body.appendChild(scopeRay);

    this.model.visible = !this.scoped;
    this.toggleScopeUI(on);
    this.camera.updateMatrixWorld();

    const p = this.preset;

    const reloadProg = this.reloadT > 0
      ? 1 - this.reloadT / p.reload
      : 0;

    const dip = Math.sin(reloadProg * Math.PI) * 0.18;
    const swapDip = (this.swapT / 0.25) * 0.25;

    const bobX = Math.sin(this.bobT) * 0.012 * this.moveAmt;
    const bobY = Math.abs(Math.cos(this.bobT)) * 0.012 * this.moveAmt;

    const base = new this.THREE.Vector3(
      0.28 + bobX,
      -0.26 - bobY - dip - swapDip,
      -0.5 + this.pull
    );

    base.applyMatrix4(this.camera.matrixWorld);
    this.model.position.copy(base);

    const throwSwing = this.throwT > 0
      ? Math.sin((this.throwT / 0.3) * Math.PI) * 0.6
      : 0;

    const kickQ = new this.THREE.Quaternion().setFromEuler(
      new this.THREE.Euler(this.kick - throwSwing, 0, 0)
    );

    this.model.quaternion.copy(this.camera.quaternion).multiply(kickQ);
    this.model.updateMatrixWorld(true);
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

  // ---------- Loop principal ----------

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.lastCam) {
      const speed = this.camera.position.distanceTo(this.lastCam) /
        Math.max(dt, 1e-4);

      const target = speed > 1.5 ? 1 : 0;

      this.moveAmt += (target - this.moveAmt) * Math.min(1, dt * 8);
      this.bobT += dt * 9 * this.moveAmt;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.lastCam = this.camera.position.clone();

    this.swapT = Math.max(0, this.swapT - dt);
    this.throwT = Math.max(0, this.throwT - dt);

    // Armas automáticas continuam disparando enquanto o botão estiver pressionado.
    if (this.trigger && this.preset.auto) {
      this.fire();
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    if (this.reloadT > 0) {
      this.reloadT -= dt;

      if (this.reloadT <= 0) {
        this.reloadT = 0;

        // Puxa a munição da reserva (no CS o pente não se enche sozinho)
        const mag = this.preset.mag;
        const need = mag - this.ammo;
        if (!this.limitReserve || this.preset.reserve === 0) {
          this.ammo = mag;
          this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() { else {
          const take = Math.min(need, this.reserveAmmo[this.index] || 0);
          this.ammo += take;
          this.reserveAmmo[this.index] = (this.reserveAmmo[this.index] || 0) - take;
          this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
        reloadEndSound();
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.kick *= Math.max(0, 1 - dt * 14);
    this.pull *= Math.max(0, 1 - dt * 14);

    // Soltou o gatilho: a mira volta sozinha (padrão previsível)
    this.recoilHold = Math.max(0, this.recoilHold - dt);
    if (this.recoilHold <= 0) {
      const backP = Math.min(this.recoilPitch, dt * 0.55);
      const backY = Math.min(Math.abs(this.recoilYaw), dt * 0.35) * Math.sign(this.recoilYaw || 1);
      if (this.recoilPitch > 0.0001 || Math.abs(this.recoilYaw) > 0.0001) {
        if (this.onRecoil) this.onRecoil(-backP, -backY);
        this.recoilPitch = Math.max(0, this.recoilPitch - backP);
        this.recoilYaw -= backY;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      if (this.cooldown <= 0) this.shotIndex = 0;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.flashT -= dt;

    if (this.flashT <= 0) {
      this.flash.visible = false;
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.updateModel();
    this.updateLabel();

    // Efeitos dos rastros.
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];

      e.life -= dt;

      const k = Math.max(0, e.life / e.max);

      e.core.material.opacity = k;
      e.glow.material.opacity = 0.45 * k;

      if (e.life <= 0) {
        this.scene.remove(e.group);

        e.group.children.forEach(m => m.geometry.dispose());

        e.core.material.dispose();
        e.glow.material.dispose();

        this.effects.splice(i, 1);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    this.updateIce(dt);

    // Granadas.
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];

      g.vel.y -= 18 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);

      if (g.mesh.position.y < 0.15) {
        g.mesh.position.y = 0.15;
        g.vel.y *= -0.3;
        g.vel.x *= 0.5;
        g.vel.z *= 0.5;
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

      g.mesh.rotation.x += dt * 8;
      g.fuse -= dt;

      if (g.fuse <= 0) {
        this.explodeAt(g.mesh.position, g.radius, g.damage);
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {

    // Partículas.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const s = this.particles[i];

      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);

      if (s.life <= 0 || s.mesh.position.y < 0) {
        this.scene.remove(s.mesh);
        this.particles.splice(i, 1);
        this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
      this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
    this.toggleScopeUI(this.scoped);
  }

  toggleScopeUI(on) {
    const scopeRay = document.querySelector('#scope-ray');
    if (!scopeRay) return;
    if (on) {
      scopeRay.style.display = 'block';
      // Animate pulse
      scopeRay.style.boxShadow = '0 0 12px #ffd166';
    } else {
      scopeRay.style.display = 'none';
      scopeRay.style.boxShadow = 'none';
    }
  }

  buildLabel() {
}
