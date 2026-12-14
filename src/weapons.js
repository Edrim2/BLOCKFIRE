
import { SKIN_FX } from './progression.js';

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

// Sino de Natal ao abater alguém: primeiras notas de "Jingle Bells" em sinos
export function jingleSound() {
  const ctx = ac();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  // Mi Mi Mi | Mi Mi Mi | Mi Sol Dó Ré | Mi...
  const notes = [659.25, 659.25, 659.25, 659.25, 659.25, 659.25, 659.25, 783.99, 523.25, 587.33, 659.25];
  const step = 0.13;
  notes.forEach((freq, i) => {
    const t = t0 + i * step;
    const hold = i === notes.length - 1 ? 2.2 : 1;
    sweep(t, 0.32 * hold, freq, freq, 0.14, 'sine');
    sweep(t, 0.2 * hold, freq * 2.76, freq * 2.76, 0.05, 'sine');
  });
}

// Explosão (modo Guerra: bombas, veículos e ataque aéreo)
export function boomSound() {
  const ctx = ac();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  burst(t, 0.7, 'lowpass', 220, 0.6, 1.4, 0.005);
  burst(t + 0.03, 0.4, 'lowpass', 900, 0.5, 0.7, 0.003);
  sweep(t, 0.5, 90, 38, 0.9, 'sine');
}

// Tiro de outro jogador no modo online: estampido abafado conforme a distância
export function remoteShotSound(distance) {
  const ctx = ac();
  if (!ctx) return;
  const gain = Math.max(0, Math.min(0.5, 0.5 * (1 - (Number(distance) || 0) / 90)));
  if (gain <= 0.015) return;
  const t = ctx.currentTime;
  burst(t, 0.09, 'bandpass', 900, 0.8, gain, 0.0005);
  sweep(t + 0.01, 0.09, 240, 90, gain * 0.7);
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

const PRESETS = [
  {
    name: 'PISTOLA', damage: 35, auto: false, fireRate: 0.24,
    pellets: 1, spread: 0.004, range: 60, mag: 12, reload: 1.1, reserve: 4,
    recoil: 0.09, pull: 0.03, barrel: 0.45, body: 0x2f3338,
    pattern: [[0.010, 0.001], [0.012, -0.001], [0.014, 0.002]],
    sound: pistolSound
  },
  {
    name: 'RIFLE', damage: 36, auto: true, fireRate: 0.1,
    pellets: 1, spread: 0.006, moveSpread: 0.05, range: 100, mag: 30, reload: 2.4, reserve: 3,
    recoil: 0.05, pull: 0.02, barrel: 0.8, body: 0x3d4a2f,
    pattern: RECOIL_AK,
    sound: rifleSound
  },
{
  name: 'ESPINGARDA',
  damage: 22,
  auto: false,
  fireRate: 0.8,
  pellets: 6,
  spread: 0.07,
  moveSpread: 0.03,
  range: 30,
  mag: 6,
  reload: 2.1,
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
    name: 'GRANADA HE', utilityType: 'he', damage: 80, radius: 6, throwable: true,
    auto: false, fireRate: 1, pellets: 1, spread: 0,
    range: 20, mag: 3, reload: 3, reserve: 0, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x4f5b3a, fuse: 1.4, speed: 16,
    sound: grenadeThrowSound
  },
  {
    name: 'SUBMETRALHADORA', damage: 26, auto: true,
    fireRate: 0.075, pellets: 1, spread: 0.009, moveSpread: 0.035,
    range: 60, mag: 30, reload: 2.0, reserve: 4, recoil: 0.04,
    pull: 0.015, barrel: 0.5, body: 0x2a2f36,
    pattern: RECOIL_SMG,
    sound: smgSound
  },
  {
    name: 'SNIPER', damage: 115, auto: false,
    fireRate: 1.45, pellets: 1, spread: 0.02, moveSpread: 0.09,
    range: 150, mag: 5, reload: 3.0, reserve: 2, recoil: 0.18,
    pull: 0.05, barrel: 1.1, body: 0x3b4a3a,
    scope: true, scopeFov: 26,
    pattern: [[0.075, 0]],
    sound: sniperSound
  },
  {
    name: 'MOLOTOV', utilityType: 'molotov', damage: 18, radius: 4.5, throwable: true, incendiary: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0,
    range: 20, mag: 1, reload: 0, reserve: 0, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x713c24, fuse: 1.05, speed: 13,
    sound: grenadeThrowSound
  },
  {
    name: 'FLASHBANG', utilityType: 'flash', damage: 0, radius: 18, throwable: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0, range: 20, mag: 1, reload: 0, reserve: 0,
    recoil: 0, pull: 0, barrel: 0.2, body: 0xd9dce0, fuse: 1.15, speed: 16, sound: grenadeThrowSound
  },
  {
    name: 'SMOKE', utilityType: 'smoke', damage: 0, radius: 4.5, throwable: true,
    auto: false, fireRate: 1.0, pellets: 1, spread: 0, range: 20, mag: 1, reload: 0, reserve: 0,
    recoil: 0, pull: 0, barrel: 0.2, body: 0x737b83, fuse: 1.1, speed: 15, sound: grenadeThrowSound
  },
  {
    // LMG no fim da lista (índice 9): não desloca os utilitários (6/7/8)
    name: 'LMG', damage: 17, auto: true, fireRate: 0.09,
    pellets: 1, spread: 0.018, moveSpread: 0.05, range: 95, mag: 75, reload: 4.4, reserve: 2,
    recoil: 0.085, pull: 0.03, barrel: 1.0, body: 0x4a3a2a, slotLabel: '7',
    pattern: RECOIL_AK,
    sound: rifleSound
  }
];

// ---------- Editor de arma (MODIFICAR ARMA) ----------
// Campos ajustáveis ao vivo e salvos no aparelho, por arma.
export const TUNING_SHOT_FIELDS = [
  { key: 'damage', label: 'Dano', min: 5, max: 150, step: 5 },
  { key: 'fireRate', label: 'Cadência (s entre tiros)', min: 0.04, max: 1.2, step: 0.01 },
  { key: 'spread', label: 'Dispersão', min: 0, max: 0.15, step: 0.005 },
  { key: 'range', label: 'Alcance (m)', min: 10, max: 180, step: 5 },
  { key: 'mag', label: 'Pente (balas)', min: 1, max: 100, step: 1 },
  { key: 'reload', label: 'Recarga (s)', min: 0.2, max: 5, step: 0.1 },
  { key: 'recoil', label: 'Recuo', min: 0, max: 0.3, step: 0.01 },
  { key: 'pellets', label: 'Projéteis por tiro', min: 1, max: 12, step: 1 }
];

export const TUNING_VM_FIELDS = [
  { key: 'x', label: 'Modelo: posição X', min: -0.6, max: 0.6, step: 0.01 },
  { key: 'y', label: 'Modelo: posição Y', min: -0.5, max: 0.5, step: 0.01 },
  { key: 'z', label: 'Modelo: posição Z', min: -1.2, max: 0.2, step: 0.01 },
  { key: 's', label: 'Modelo: tamanho', min: 0.5, max: 1.8, step: 0.05 }
];

const TUNING_KEY = 'blockfire-weapon-tuning';
// Valores originais de cada arma (para RESTAURAR)
const presetBackup = new Map();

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
    // Online (Wi-Fi): hitboxes dos jogadores remotos e avisos de disparo/acerto
    this.remoteHitboxes = [];
    this.onHitRemote = null; // (id, head, damage) => void
    this.onShotEnd = null;   // ({from, end, weapon}) => void, uma vez por disparo

    this.bobT = 0;
    this.moveAmt = 0;
    this.footstepT = 0;
    this.swapT = 0;
    this.throwT = 0;
    this.lastCam = null;

    this.pumpDuration = 0.34;
this.pumpT = 0;
this.shotgunPump = null;

    this.iceCd = 0;
    this.iceWalls = [];

    this.presets = PRESETS;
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
    this.potatoMode = false;
    // Ajuste do modelo da arma na tela (painel MODIFICAR ARMA)
    this.viewmodel = { x: 0, y: 0, z: 0, s: 1 };

    // Efeito de partícula da skin (lava, neve, brasas...): tema da pintura
    // da arma tem prioridade; sem pintura, vale o tema da skin do personagem
    this.weaponSkinFx = null;
    this.characterFx = null;
    this._fxTheme = null;
    this._fxPoints = null;
    this._fxGroup = null;
    this._fxSpeeds = null;
    this._fxTime = 0;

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
    this.onPlayerHitEnemy = null; // (head, damage, killed) — missões/vibração
    this.onPlayerUtility = null;  // (tipo) ao lançar utilitário
    this.onHitVehicle = null;     // (vehicle, damage) — modo Guerra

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
        this.select(i);
      });
    });

    this.select(0);

    window.addEventListener('keydown', e => {
      const n = Number(e.key);
      if (n >= 1 && n <= PRESETS.length) this.select(n - 1);
      if (e.key === 'r' || e.key === 'R') this.startReload();
    });

    // Mira do sniper no PC: botão direito
  window.addEventListener('pointerdown', e => {
  if (e.button !== 2 || e.target?.closest?.('button')) return;

  e.preventDefault();
  this.beginAim(e.pointerId);
});

window.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse' && e.button !== 2) return;
  this.endAim(e.pointerId);
});

window.addEventListener('pointercancel', e => {
  this.endAim(e.pointerId);
});

window.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('blur', () => {
  this.aimPointers.clear();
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
    const parent = existing[0].parentElement;
    for (let i = existing.length; i < PRESETS.length; i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'slot';
      el.dataset.weaponIndex = String(i);
      el.innerHTML = `${PRESETS[i]?.slotLabel || i + 1}<small>${PRESETS[i]?.name || 'ARMA'}</small>`;
      el.dataset.slot = String(i);
      el.dataset.weaponIndex = String(i);
      el.style.cssText =
        'pointer-events:auto;min-width:38px;min-height:34px;padding:5px 8px;' +
        'border:1px solid #ffffff55;border-radius:6px;background:#101820cc;' +
        'color:#fff;font:800 12px system-ui,sans-serif;';
      parent.appendChild(el);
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
    document.querySelectorAll('.slot').forEach((el, i) => {
      const available = this.allowed === null
        ? (i < 6 || (PRESETS[i] && !PRESETS[i].utilityType))
        : this.allowed.has(i);
      el.style.display = available ? '' : 'none';
      el.setAttribute('aria-hidden', available ? 'false' : 'true');
      el.classList.toggle('on', i === this.index && available);
      if (PRESETS[i]) el.title = PRESETS[i].name;
    });
  this.updateModelVisibility();
  }

  setAiming(on) {
    on = !!on && !this.preset?.throwable;
    if (this.aiming === on) return;

    this.aiming = on;
    this.scoped = on;
    const p = this.preset;
    const targetFov = on
      ? (p.scope ? p.scopeFov : this.baseFov * 0.9)
      : this.baseFov;
    this.camera.fov = targetFov;
    this.camera.updateProjectionMatrix();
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
    if (this.aiming && this.scoped && !p.scope) {
      // Retain ordinary ADS when changing weapons; the FOV is recalculated below.
      this.camera.fov = this.baseFov * 0.9;
      this.camera.updateProjectionMatrix();
    }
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
      });
    }
  }

  // ---------- Modelo da arma ----------

// Tint da skin do personagem: os detalhes "trim" (0x8c969d) da arma ganham
// a cor da skin equipada. Material dedicado, atualizado na troca de skin.
setSkinAccent(hex) {
  this.skinAccentColor = hex;
  if (this.skinMat) this.skinMat.color.set(hex);
}

// Acessórios desbloqueáveis: multiplicadores de dispersão, recuo e recarga.
setAttachments({ spread = 1, recoil = 1, reload = 1 } = {}) {
  this.attachSpreadMul = spread;
  this.attachRecoilMul = recoil;
  this.attachReloadMul = reload;
}

  // ---------- Editor de arma: ajustes ao vivo salvos no aparelho ----------

  tunableWeapons() {
    return PRESETS.map((p, index) => ({ index, name: p.name }))
      .filter(({ index }) => !PRESETS[index].utilityType);
  }

  getWeaponTuning(index) {
    const p = PRESETS[index];
    if (!p) return null;
    const out = { vm: { ...this.viewmodel } };
    for (const field of TUNING_SHOT_FIELDS) out[field.key] = p[field.key];
    return out;
  }

  setWeaponTuning(index, key, value, save = true) {
    const p = PRESETS[index];
    if (!p) return false;
    const n = Number(value);
    if (!Number.isFinite(n)) return false;
    const vmField = TUNING_VM_FIELDS.find((field) => field.key === key);
    if (vmField) {
      this.viewmodel[key] = Math.max(vmField.min, Math.min(vmField.max, n));
    } else {
      const field = TUNING_SHOT_FIELDS.find((f) => f.key === key);
      if (!field) return false;
      if (!presetBackup.has(index)) presetBackup.set(index, { ...p });
      p[key] = Math.max(field.min, Math.min(field.max, n));
      // Pente menor que a munição atual: corta o excesso
      if (key === 'mag' && this.index === index) {
        this.ammo = Math.min(this.ammo, Math.max(1, Math.round(p.mag)));
      }
    }
    if (save) this.saveWeaponTuning();
    return true;
  }

  resetWeaponTuning(index) {
    const backup = presetBackup.get(index);
    if (backup) Object.assign(PRESETS[index], backup);
    this.viewmodel = { x: 0, y: 0, z: 0, s: 1 };
    if (this.index === index) this.buildModel(this.preset);
    this.saveWeaponTuning();
  }

  saveWeaponTuning() {
    const data = { presets: {}, viewmodel: { ...this.viewmodel } };
    for (const [index, backup] of presetBackup) {
      const patch = {};
      for (const field of TUNING_SHOT_FIELDS) {
        if (PRESETS[index][field.key] !== backup[field.key]) {
          patch[field.key] = PRESETS[index][field.key];
        }
      }
      if (Object.keys(patch).length) data.presets[index] = patch;
    }
    try {
      localStorage.setItem(TUNING_KEY, JSON.stringify(data));
    } catch {
      // sem armazenamento: o ajuste vale só nesta sessão
    }
  }

  loadWeaponTuning() {
    try {
      const data = JSON.parse(localStorage.getItem(TUNING_KEY) || '{}');
      for (const [rawIndex, patch] of Object.entries(data.presets || {})) {
        const index = Number(rawIndex);
        if (!PRESETS[index]) continue;
        if (!presetBackup.has(index)) presetBackup.set(index, { ...PRESETS[index] });
        for (const field of TUNING_SHOT_FIELDS) {
          if (Number.isFinite(Number(patch[field.key]))) {
            PRESETS[index][field.key] = Number(patch[field.key]);
          }
        }
      }
      for (const field of TUNING_VM_FIELDS) {
        if (Number.isFinite(Number(data.viewmodel?.[field.key]))) {
          this.viewmodel[field.key] = Number(data.viewmodel[field.key]);
        }
      }
      if (this.preset) this.buildModel(this.preset);
    } catch {
      // ajuste salvo inválido: ignora
    }
  }

// Pintura da arma (skin desbloqueável): troca a cor do corpo das armas de
// fogo, redesenha o modelo atual e liga o efeito de partícula da pintura.
setWeaponSkin(hex, skinId = null) {
  this.weaponSkinColor = hex || null;
  const theme = typeof skinId === 'string' ? skinId.replace(/^arma-/, '') : null;
  this.weaponSkinFx = theme && SKIN_FX[theme] ? theme : null;
  this._refreshSkinFx();
  if (this.preset) this.buildModel(this.preset);
}

// Tema de efeito da skin do PERSONAGEM (vale quando a pintura não tem tema).
setCharacterFx(themeId) {
  this.characterFx = themeId && SKIN_FX[themeId] ? themeId : null;
  this._refreshSkinFx();
}

_refreshSkinFx() {
  const themeId = this.weaponSkinFx || this.characterFx || null;
  this._fxTheme = themeId ? SKIN_FX[themeId] : null;
  if (this._fxPoints) {
    this._fxPoints.parent?.remove(this._fxPoints);
    this._fxPoints.geometry?.dispose?.();
    this._fxPoints.material?.dispose?.();
    this._fxPoints = null;
  }
  this._fxGroup = null; // força recriar no próximo update, já no tema novo
}

_ensureSkinFx() {
  const group = this.weaponGroup;
  if (!group || group === this._fxGroup) return;
  this._fxGroup = group;
  if (!this._fxTheme) return;
  const T = this.THREE;
  const theme = this._fxTheme;
  const count = 42;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const col = new T.Color();
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 0.6;
    positions[i * 3 + 1] = -0.28 + Math.random() * 0.62;
    positions[i * 3 + 2] = -0.95 + Math.random() * 1.05;
    col.setHex(theme.colors[Math.floor(Math.random() * theme.colors.length)]);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    speeds[i] = 0.6 + Math.random() * 0.9;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mat = new T.PointsMaterial({
    size: theme.size,
    vertexColors: true,
    transparent: true,
    opacity: theme.opacity,
    blending: T.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 1000;
  group.add(points);
  this._fxPoints = points;
  this._fxSpeeds = speeds;
}

setPotatoMode(on) {
  this.potatoMode = !!on;
  if (this._fxPoints) this._fxPoints.visible = !this.potatoMode;
}

_updateSkinFx(dt) {
  if (this.potatoMode) {
    if (this._fxPoints) this._fxPoints.visible = false;
    return;
  }
  this._ensureSkinFx();
  const points = this._fxPoints;
  if (!points || !this._fxTheme) return;
  this._fxTime += dt;
  const theme = this._fxTheme;
  const attr = points.geometry.attributes.position;
  const arr = attr.array;
  for (let i = 0; i < this._fxSpeeds.length; i++) {
    const idx = i * 3;
    arr[idx + 1] += theme.rise * this._fxSpeeds[i] * dt;
    arr[idx] += Math.sin(this._fxTime * 2 + i * 1.7) * 0.03 * dt;
    if (arr[idx + 1] > 0.34) arr[idx + 1] = -0.28;
    else if (arr[idx + 1] < -0.28) arr[idx + 1] = 0.34;
  }
  attr.needsUpdate = true;
  if (theme.flicker) {
    points.material.opacity = theme.opacity * (0.72 + 0.28 * Math.sin(this._fxTime * 9));
  }
}

  gunMat(color) {
    if (color === 0x8c969d && this.skinAccentColor) {
      if (!this.skinMat) {
        const T = this.THREE;
        this.skinMat = new T.MeshLambertMaterial({
          color: this.skinAccentColor,
          side: T.DoubleSide,
          depthTest: true,
          depthWrite: true,
          transparent: false
        });
      }
      return this.skinMat;
    }
  if (!this.gunMats.has(color)) {
    this.gunMats.set(
      color,
      new this.THREE.MeshLambertMaterial({
        color,
        side: this.THREE.DoubleSide,
        depthTest: true,
        depthWrite: true,
        transparent: false
      })
    );
  }

  return this.gunMats.get(color);
}

  gunPart(color, x, y, z, sx, sy, sz, parent = null) {
    const m = new this.THREE.Mesh(this.gunBox, this.gunMat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.renderOrder = 999;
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

  buildModel(p) {
    this.flashLight = null;
    this.shotgunPump = null;
this.pumpT = 0;
    while (this.model.children.length) {
      const child = this.model.children[0];
      this.model.remove(child);
    }

this.weaponGroup = new this.THREE.Group();

this.handGroup = new this.THREE.Group();

this.rightHandGroup = new this.THREE.Group();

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
  mesh.renderOrder = 999;
  mesh.castShadow = true;

  parent.add(mesh);
  return mesh;
};

this.model.add(
  this.weaponGroup,
  this.handGroup,
  this.rightHandGroup
);
    this.muzzle = new this.THREE.Object3D();
    this.weaponGroup.add(this.muzzle);

    const part = (color, x, y, z, sx, sy, sz, parent = this.weaponGroup) =>
      this.gunPart(color, x, y, z, sx, sy, sz, parent);
    const metal = 0x242a31;
    const dark = 0x15191e;
    const rubber = 0x202328;
    const skin = 0xd9a77e;
    const trim = 0x8c969d;
    const body = this.weaponSkinColor || p.body || 0x30363c;

    if (p.throwable) {
      const heldGrenade = this.createGrenadeMesh(p.utilityType || 'he');
      heldGrenade.position.set(0.19, -0.17, -0.29);
      heldGrenade.scale.setScalar(0.9);
      this.weaponGroup.add(heldGrenade);
     part(
  skin,
  0.16,
  -0.25,
  -0.12,
  0.25,
  0.19,
  0.34,
  this.rightHandGroup
);
      this.muzzle.position.set(0.19, -0.18, -0.4);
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

    // Upper slide.
    part(0x353d45, 0, 0.085, -0.27, 0.165, 0.085, 0.52);
    part(0x252b31, 0, 0.13, -0.27, 0.14, 0.025, 0.47);

    // Front and rear slide sections.
    part(0x252b31, 0, 0.075, -0.51, 0.17, 0.08, 0.07);
    part(0x252b31, 0, 0.075, -0.035, 0.17, 0.08, 0.07);

    // Barrel.
    tube(metal, 0, 0.025, -0.58, 0.042, 0.43);
    tube(dark, 0, 0.025, -0.80, 0.048, 0.035);

    // Muzzle opening.
    part(0x080b0e, 0, 0.025, -0.822, 0.055, 0.055, 0.018);

    // Ejection port.
    part(0x10151a, 0.085, 0.075, -0.30, 0.012, 0.043, 0.15);
    part(0x8c969d, 0.092, 0.076, -0.30, 0.008, 0.025, 0.08);

    // Slide serrations.
    for (let i = 0; i < 5; i++) {
      const z = -0.055 - i * 0.035;

      part(0x171c21, 0.085, 0.075, z, 0.012, 0.052, 0.015);
      part(0x171c21, -0.085, 0.075, z, 0.012, 0.052, 0.015);
    }

    // Front sight.
    part(dark, 0, 0.151, -0.49, 0.045, 0.035, 0.035);

    // Rear sight.
    part(dark, 0, 0.151, -0.06, 0.065, 0.035, 0.045);
    part(0x9aa1a5, 0, 0.169, -0.06, 0.018, 0.012, 0.025);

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

    // Magazine base.
    part(0x11161a, 0, -0.315, -0.025, 0.115, 0.035, 0.145);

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

    // Full-length top rail.
    part(dark, 0, 0.153, -0.78, 0.115, 0.035, 1.28);

    // Top rail teeth.
    for (let i = 0; i < 12; i++) {
      part(0x41484d, 0, 0.178, -0.20 - i * 0.105, 0.12, 0.015, 0.025);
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

    // Magazine.
    part(0x202629, 0, -0.205, -0.28, 0.15, 0.31, 0.18);
    part(0x151a1e, 0, -0.365, -0.28, 0.17, 0.035, 0.19);

    // Magazine front curve.
    part(0x252b2d, 0, -0.29, -0.365, 0.13, 0.15, 0.035);

    // Magazine ribs.
    for (let i = 0; i < 5; i++) {
      part(0x41484a, 0, -0.13 - i * 0.045, -0.375, 0.12, 0.012, 0.012);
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
    part(dark, 0, 0.22, -1.02, 0.065, 0.12, 0.07);
    part(0x171b20, 0, 0.28, -1.02, 0.025, 0.055, 0.025);

    // Rear sight.
    part(dark, 0, 0.22, -0.13, 0.07, 0.10, 0.06);

    // Sling attachment points.
    part(0x858c8f, 0.105, -0.005, 0.19, 0.045, 0.055, 0.055);
    part(0x858c8f, -0.105, -0.005, 0.19, 0.045, 0.055, 0.055);

    this.muzzle.position.set(0, 0.015, -1.69);
    break;
  }


  case 'ESPINGARDA': {

    // Rear stock.
    part(0x684c32, 0, -0.005, 0.37, 0.17, 0.17, 0.39);
    part(0x20252a, 0, -0.005, 0.59, 0.19, 0.20, 0.065);

    // Stock cheek rest.
    part(0x383e3d, 0, 0.105, 0.35, 0.14, 0.045, 0.29);

    // Receiver.
    part(0x30363b, 0, 0.01, -0.28, 0.19, 0.19, 0.47);
    part(0x252b30, 0, 0.115, -0.28, 0.17, 0.04, 0.40);

    // Ejection port.
    part(dark, 0.098, 0.025, -0.30, 0.015, 0.075, 0.19);
    part(trim, 0.11, 0.025, -0.30, 0.012, 0.035, 0.12);

    // Bolt handle.
    part(0x8c969d, 0.13, 0.045, -0.12, 0.075, 0.045, 0.045);
    part(dark, 0.16, 0.045, -0.12, 0.035, 0.06, 0.06);

    // Long barrel.
    tube(0x252b30, 0, 0.035, -0.91, 0.043, 1.18);

    // Muzzle.
    tube(0x151a1e, 0, 0.035, -1.525, 0.055, 0.12);
    part(0x080b0e, 0, 0.035, -1.59, 0.065, 0.065, 0.025);

    // Magazine tube beneath the barrel.
    tube(0x20262b, 0, -0.11, -0.90, 0.035, 1.05);

    // Magazine tube front cap.
    part(0x171c20, 0, -0.11, -1.44, 0.09, 0.09, 0.08);

    // Pump assembly.
    this.shotgunPump = new this.THREE.Group();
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

    // Top Picatinny rail.
    part(dark, 0, 0.15, -0.65, 0.095, 0.035, 0.67);

    // Rail teeth.
    for (let i = 0; i < 7; i++) {
      part(0x4b5155, 0, 0.175, -0.38 - i * 0.085, 0.10, 0.015, 0.024);
    }

    // Front sight.
    part(dark, 0, 0.22, -1.40, 0.055, 0.10, 0.045);

    // Rear ghost-ring sight.
    part(dark, 0, 0.23, -0.20, 0.085, 0.085, 0.045);
    part(0x8c969d, 0, 0.23, -0.20, 0.045, 0.045, 0.05);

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
      part(0x444c53, 0, 0.175, -0.10 - i * 0.095, 0.12, 0.015, 0.025);
    }

    // Compact optic.
    part(0x171c21, 0, 0.235, -0.24, 0.105, 0.12, 0.17);
    part(0x303840, 0, 0.235, -0.24, 0.08, 0.085, 0.13);
    part(0x101519, 0, 0.235, -0.33, 0.085, 0.09, 0.025);
    part(0x101519, 0, 0.235, -0.15, 0.085, 0.09, 0.025);

    // Magazine inside grip.
    part(0x20262b, 0, -0.22, -0.035, 0.12, 0.27, 0.15);
    part(0x151a1f, 0, -0.36, -0.035, 0.14, 0.035, 0.17);

    // Magazine grooves.
    for (let i = 0; i < 5; i++) {
      part(0x464d52, 0, -0.14 - i * 0.04, -0.118, 0.09, 0.012, 0.012);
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

    part(0x252b30, 0, 0.20, -0.23, 0.12, 0.085, 0.07);
    part(0x252b30, 0, 0.20, -0.59, 0.12, 0.085, 0.07);

    tube(0x171c21, 0, 0.32, -0.40, 0.075, 0.57);

    tube(0x252b30, 0, 0.32, -0.075, 0.085, 0.13);
    tube(0x101519, 0, 0.32, -0.005, 0.078, 0.025);

    tube(0x252b30, 0, 0.32, -0.72, 0.105, 0.13);
    tube(0x101519, 0, 0.32, -0.79, 0.095, 0.025);

    tube(0x252b30, 0.09, 0.32, -0.40, 0.052, 0.13);
    part(0x8c969d, 0.09, 0.405, -0.40, 0.035, 0.025, 0.045);

    part(0x252b30, 0.11, 0.32, -0.52, 0.045, 0.06, 0.075);

    part(0x8c969d, 0.13, 0.015, -0.16, 0.09, 0.04, 0.045);
    part(0x171c20, 0.17, 0.015, -0.16, 0.045, 0.065, 0.06);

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

    const bipodLeft = part(
      0x252b30, -0.065, -0.23, -1.11,
      0.035, 0.32, 0.045
    );
    bipodLeft.rotation.z = 0.22;

    const bipodRight = part(
      0x252b30, 0.065, -0.23, -1.11,
      0.035, 0.32, 0.045
    );
    bipodRight.rotation.z = -0.22;

    part(rubber, -0.10, -0.39, -1.11, 0.08, 0.035, 0.07);
    part(rubber, 0.10, -0.39, -1.11, 0.08, 0.035, 0.07);

    part(trim, 0.10, -0.04, 0.25, 0.04, 0.06, 0.06);

    this.muzzle.position.set(0, 0.025, -2.13);
    break;
  }


  case 'LMG': {
    // Corpo pesado, caixa de munição embaixo e cano longo com bipé
    part(body, 0, 0, -0.30, 0.22, 0.20, 0.62);
    part(body, 0, -0.20, -0.10, 0.24, 0.20, 0.34); // caixa de munição
    part(dark, 0, -0.015, 0.42, 0.18, 0.18, 0.30); // coronha
    part(dark, 0, 0.13, -0.30, 0.14, 0.05, 0.44);  // trilho superior
    tube(metal, 0, 0.02, -0.95, 0.038, 0.66);
    tube(dark, 0, 0.02, -1.30, 0.058, 0.14);
    part(dark, -0.09, -0.16, -1.05, 0.035, 0.30, 0.035); // perna do bipé
    part(dark, 0.09, -0.16, -1.05, 0.035, 0.30, 0.035);
    part(0xffc94d, 0, -0.20, -0.10, 0.26, 0.05, 0.36); // faixa da caixa
    this.muzzle.position.set(0, 0.02, -1.38);
    break;
  }

  default: {

    part(body, 0, 0, -0.25, 0.16, 0.15, 0.48);
    part(dark, 0, 0, -0.70, 0.07, 0.07, p.barrel || 0.6);

    this.muzzle.position.set(0, 0.01, -0.90);
    break;
  }
}

part(
  skin, 0.205, -0.255, 0.13,
  0.25, 0.24, 0.53,
  this.rightHandGroup
).rotation.y = -0.18;

part(
  skin, 0.125, -0.145, -0.10,
  0.25, 0.19, 0.27,
  this.rightHandGroup
).rotation.y = -0.12;

part(
  skin, -0.215, -0.265, -0.12,
  0.25, 0.24, 0.53,
  this.handGroup
).rotation.y = 0.18;

part(
  skin, -0.115, -0.145, -0.43,
  0.25, 0.19, 0.27,
  this.handGroup
).rotation.y = 0.12;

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
  }

  select(i) {
    if (!Number.isInteger(i) || i < 0 || i >= PRESETS.length) return;
    if (this.allowed === null && i >= 6) return;
    if (this.allowed && !this.allowed.has(i)) return;
    if (this.index === i) return;

    if (this.scoped) this.setScope(false);
    this.aimPointers.clear();

    // Guarda a munição e recarga da arma anterior.
    const previousIndex = this.index;
   if (this.preset) {
  this.state[this.index] = {
    ammo: this.ammo,
    reloadT: this.reloadT,
    shotgunReloading: this.shotgunReloading
  };
}

    

    this.index = i;
    this.preset = PRESETS[i];

    this.ammo = this.state[i].ammo;
    this.reloadT = this.state[i].reloadT;
    this.shotgunReloading = !!this.state[i].shotgunReloading;

    this.buildModel(this.preset);
    if (this.onSelect) this.onSelect(i, previousIndex);

    this.swapT = 0.25;
    this.cooldown = 0;

    // Não limpa os dedos pressionados.
    // Assim a troca não interrompe o disparo contínuo.
    this.updateLabel();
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

  this.reloadT = this.shotgunReloading
    ? (p.shellReload || 0.62) * (this.attachReloadMul || 1)
    : p.reload * (this.attachReloadMul || 1);

  reloadStartSound();
  this.updateLabel();
}

  fire() {
    if (this.locked) return false;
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
    const aimRecoil = (this.aiming ? 0.48 : 1) * (this.attachRecoilMul || 1);
    this.kick = p.recoil * aimRecoil;
    this.pull = p.pull;
    this.shotKick = Math.min(0.24, this.shotKick + 0.045 + p.recoil * 0.38);
    this.shotYaw = (Math.random() - 0.5) * (this.aiming ? 0.035 : 0.10);
    this.shotRoll = (Math.random() - 0.5) * (this.aiming ? 0.025 : 0.075);

    // A recoil pattern supplies weapon character; random horizontal variation prevents identical shots.
    if (p.pattern && p.pattern.length) {
      const k = Math.min(this.shotIndex, p.pattern.length - 1);
      const step = p.pattern[k];
      const crouchMul = this.crouching ? 0.78 : 1;
      const kickY = (step[0] + p.recoil * 0.35) * crouchMul * aimRecoil;
      const kickX = step[1] * aimRecoil + (Math.random() - 0.5) * (this.aiming ? 0.006 : 0.018);
      if (this.onRecoil) this.onRecoil(kickY, kickX);
      this.recoilPitch += kickY;
      this.recoilYaw += kickX;
      this.recoilHold = 0.2;
      this.shotIndex++;
    } else if (this.onRecoil) {
      const kickY = p.recoil * (this.aiming ? 0.45 : 1);
      const kickX = (Math.random() - 0.5) * (this.aiming ? 0.012 : 0.04);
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
      if (this.onPlayerUtility) this.onPlayerUtility(p.utilityType);
      return false;
    }

this.camera.updateMatrixWorld(true);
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
    const crouchMul = this.crouching ? 0.62 : 1;
    const aimMul = this.aiming ? (p.scope ? 0.12 : 0.38) : 1;
    const spread = (p.spread + moveSpread) * crouchMul * aimMul * (this.attachSpreadMul || 1);

    for (let i = 0; i < p.pellets; i++) {
      const dir = baseDir.clone();

      if (spread) {
        dir.x += (Math.random() - 0.5) * 2 * spread;
        dir.y += (Math.random() - 0.5) * 2 * spread;
        dir.normalize();
      }

      if (this.shootRay(origin, dir, muzzle, p)) {
        hitTarget = true;
      }
    }

    // Online: avisa o ponto final do disparo (para os outros verem o tracer)
    if (this.onShotEnd) {
      const end = this._lastBeamEnd || origin.clone().add(baseDir.clone().multiplyScalar(Math.min(p.range, 60)));
      this.onShotEnd({
        from: [origin.x, origin.y, origin.z],
        end: [end.x, end.y, end.z],
        weapon: this.index
      });
    }

    return hitTarget;
  }

  throwGrenade() {
    this.throwT = 0.3;

    const THREE = this.THREE;
    const p = this.preset;

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);

    const start = this.camera.position.clone().add(
      dir.clone().multiplyScalar(0.6)
    );

    const vel = dir.multiplyScalar(Math.max(28, (p.speed || 16) * 1.65)) .add(new THREE.Vector3(0, 2.8, 0));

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

  this.spawnIceWall(cx, cz, sx, sz);
  // Online: mostra a mesma parede para os outros jogadores
  this.onIceWall?.({ x: cx, z: cz, sx, sz });
}

// Cria a parede de gelo (visual + colisor). Usada pelo jogador local e para
// as paredes dos outros jogadores no online (spawnRemoteIceWall).
spawnIceWall(cx, cz, sx, sz, remote = false) {
  const THREE = this.THREE;
  const H = 2.6;

  const material = new THREE.MeshLambertMaterial({
    color: remote ? 0xbfefff : 0xaee8ff,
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
    minZ: cz - sz / 2,
    maxZ: cz + sz / 2
  };

  if (this.enemies) {
    this.enemies.colliders.push(collider);
  }

  this.iceWalls.push({
    mesh,
    material,
    collider,
    life: 6,

    buildT: 0,
    buildDuration: 0.42,
    buildHeight: H,
    particleT: 0,

    cx,
    cz,
    sx,
    sz,
    remote
  });
}

// Parede de gelo de outro jogador (online): mesmos limites do servidor
spawnRemoteIceWall(info) {
  if (!info) return;
  const num = (v, min, max, def) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    return Math.max(min, Math.min(max, n));
  };
  const x = num(info.x, -220, 220, null);
  const z = num(info.z, -220, 220, null);
  if (x === null || z === null) return;
  const sx = num(info.sx, 0.2, 6, 0.4);
  const sz = num(info.sz, 0.2, 6, 4.6);
  this.spawnIceWall(x, z, sx, sz, true);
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

  wallDistance(o, d, range) {
    const cols = this.enemies ? this.enemies.colliders : [];
    let best = range;

    for (const c of cols) {
      if (c.glass) continue;

      let t0 = 0;
      let t1 = range;

      if (Math.abs(d.x) < 1e-9) {
        if (o.x < c.minX || o.x > c.maxX) continue;
      } else {
        let a = (c.minX - o.x) / d.x;
        let b = (c.maxX - o.x) / d.x;

        if (a > b) [a, b] = [b, a];

        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);

        if (t0 > t1) continue;
      }

      if (Math.abs(d.z) < 1e-9) {
        if (o.z < c.minZ || o.z > c.maxZ) continue;
      } else {
        let a = (c.minZ - o.z) / d.z;
        let b = (c.maxZ - o.z) / d.z;

        if (a > b) [a, b] = [b, a];

        t0 = Math.max(t0, a);
        t1 = Math.min(t1, b);

        if (t0 > t1) continue;
      }

      if (t0 < best) best = t0;
    }

    return best;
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
      [...visibleTargets, ...visibleGlass, ...hitboxes, ...(this.remoteHitboxes || []), ...(this.zombies?.hitboxes || [])],
      false
    );

    const hit = hits.length && hits[0].distance < wallT
      ? hits[0]
      : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(dir.clone().multiplyScalar(wallT));
    this._lastBeamEnd = end;

    this.drawBeam(muzzle, end, p.pellets > 1 ? 0.03 : 0.06);

    if (!hit) {
      if (wallT < p.range) {
        this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
      }
      return false;
    }

    if (hit.object.userData.remote) {
      // Jogador do modo online: quem desconta a vida é o servidor da sala
      const head = !!hit.object.userData.head;
      const actualDamage = p.damage * (head ? 2.5 : 1);
      this.spawnParticles(hit.point, 0xff4a3a, 8, 3, 0.4);
      this.showDamageIndicator(hit.point, Math.round(actualDamage), false);
      hitSound();
      if (this.onHitRemote) this.onHitRemote(hit.object.userData.remote, head, actualDamage);
      return false;
    }

    if (hit.object.userData.enemy) {
      const actualDamage = p.damage * (hit.object.userData.head ? 2.5 : 1);
      const killed = this.enemies.applyHit(hit.object, p.damage);
      this.spawnParticles(hit.point, 0xff4a3a, 8, 3, 0.4);
      this.showDamageIndicator(hit.point, actualDamage, killed);
      hitSound();
      // Gancho fixo (missões/feedback): nunca é substituído pelo CS
      if (this.onPlayerHitEnemy) this.onPlayerHitEnemy(!!hit.object.userData.head, actualDamage, killed);
      if (this.onHitEnemy) this.onHitEnemy(hit.object.userData.head, killed);
      return false;
    }

    if (this.zombies && this.zombies.hitboxMap.has(hit.object)) {
      const zombie = this.zombies.hitboxMap.get(hit.object);
      const head = hit.object === zombie.headHitbox;
      const actualDamage = p.damage * (head ? 2.5 : 1);
      const killed = this.zombies.applyHit(hit.object, p.damage);
      this.spawnParticles(hit.point, 0x9be15d, 8, 3, 0.4);
      this.showDamageIndicator(hit.point, actualDamage, killed);
      hitSound();
      if (this.onPlayerHitEnemy) this.onPlayerHitEnemy(head, actualDamage, killed);
      return false;
    }

    if (hit.object.userData.vehicle) {
      this.spawnParticles(hit.point, 0xffc94d, 6, 3, 0.35);
      hitSound();
      if (this.onHitVehicle) this.onHitVehicle(hit.object.userData.vehicle, p.damage);
      return false;
    }

    const win = this.windows.find(w => w.mesh === hit.object);

    if (win) {
      win.break();
      this.spawnParticles(hit.point, 0xcfeef7, 8, 3, 0.8);
      glassSound();
      return false;
    }

    hit.object.visible = false;
    this.hits++;
    this.showDamageIndicator(hit.point, p.damage, false);

    this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
    hitSound();

    return true;
  }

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
      })
    );

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.2, radius * 2.2, len, 6),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        depthTest: false,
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
      life: 0.22,
      max: 0.22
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
    if (this.potatoMode) return; // Modo Batata: sem partículas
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

  const reloadDuration = this.shotgunReloading
    ? (p.shellReload || 0.62)
    : (p.reload || 1);

  const reloadProg = this.reloadT > 0 && reloadDuration > 0
    ? T.MathUtils.clamp(1 - this.reloadT / reloadDuration, 0, 1)
    : 0;

  // Magazine removal: left arm reaches down.
  const removeMag = this.reloadT > 0 && !this.shotgunReloading
    ? smoothstep(0.02, 0.25, reloadProg) *
      (1 - smoothstep(0.38, 0.49, reloadProg))
    : 0;

  // Magazine insertion: left arm returns upward to the weapon.
  const insertMag = this.reloadT > 0 && !this.shotgunReloading
    ? smoothstep(0.49, 0.65, reloadProg) *
      (1 - smoothstep(0.84, 0.96, reloadProg))
    : 0;

  // Shotgun: repeated reach-and-insert motion for each shell.
  const shellReach = this.reloadT > 0 && this.shotgunReloading
    ? Math.sin(reloadProg * Math.PI)
    : 0;

  const aim = this.aimBlend;

  const bobX = Math.sin(this.bobT * 0.5) * 0.009 * this.moveAmt;
  const bobY = (0.5 - Math.cos(this.bobT)) * 0.010 * this.moveAmt;

  const dip =
    removeMag * 0.05 -
    insertMag * 0.025 +
    shellReach * 0.025;

  const swapDip = (this.swapT / 0.25) * 0.22;

  const base = new T.Vector3(
    T.MathUtils.lerp(0.28, 0.0, aim) + bobX + this.swayX,
    T.MathUtils.lerp(-0.27, -0.205, aim) -
      bobY - dip - swapDip + this.swayY,
    T.MathUtils.lerp(-0.5, -0.68, aim) +
      this.pull + this.shotKick
  );

  // Ajuste do jogador (MODIFICAR ARMA): desloca o modelo na tela
  base.x += this.viewmodel?.x || 0;
  base.y += this.viewmodel?.y || 0;
  base.z += this.viewmodel?.z || 0;

  base.applyMatrix4(this.camera.matrixWorld);
  this.model.position.copy(base);

  const throwSwing = this.throwT > 0
    ? Math.sin((this.throwT / 0.22) * Math.PI) * 0.6
    : 0;

  const turnQ = new T.Quaternion().setFromEuler(
    new T.Euler(
      this.swayY * 1.1,
      this.swayX * 1.15,
      -this.walkLean + this.swayX * 0.35
    )
  );

  const kickQ = new T.Quaternion().setFromEuler(
    new T.Euler(
      this.kick + this.shotKick * 0.9 - throwSwing,
      this.shotYaw,
      this.shotRoll
    )
  );

  this.model.quaternion.copy(this.camera.quaternion).multiply(turnQ);

  this.weaponGroup.position.set(
    0,
    0.015 * aim - removeMag * 0.055 + insertMag * 0.025,
    -removeMag * 0.025 + insertMag * 0.015
  );

 this.weaponGroup.quaternion.copy(kickQ);
  if (this.viewmodel?.s) this.weaponGroup.scale.setScalar(this.viewmodel.s);

  this.weaponGroup.rotation.x +=
    removeMag * 0.75 +
    insertMag * 0.38 +
    shellReach * 0.18;

  const pumpProgress = this.pumpT > 0
    ? 1 - this.pumpT / this.pumpDuration
    : 0;

  const pumpStroke = pumpProgress < 0.42
    ? smoothstep(0, 0.42, pumpProgress)
    : 1 - smoothstep(0.42, 1, pumpProgress);

  const pumpAmount = p.name === 'ESPINGARDA'
    ? pumpStroke
    : 0;

  const pumpOffset = pumpAmount * 0.20;

  if (this.shotgunPump) {
    this.shotgunPump.position.z = pumpOffset;
  }

  this.handGroup.position.set(
    -removeMag * 0.025,
    -removeMag * 0.22 +
      insertMag * 0.11 -
      shellReach * 0.07,
    -removeMag * 0.08 -
      insertMag * 0.10 -
      shellReach * 0.14 +
      pumpOffset * 0.65
  );

  this.handGroup.rotation.set(
    -removeMag * 0.35 +
      insertMag * 0.28 +
      shellReach * 0.28 -
      pumpAmount * 0.50,
    0,
    -this.walkLean * 0.45 +
      removeMag * 0.20 -
      insertMag * 0.20 +
      pumpAmount * 0.25
  );

  this.rightHandGroup.position.set(0, 0, 0);
  this.rightHandGroup.rotation.set(0, 0, 0);

  this.model.updateMatrixWorld(true);
}

  // ---------- Loop principal ----------

  update(dt) {
    this._updateSkinFx(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);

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

    this.lastCam = this.camera.position.clone();

    this.swapT = Math.max(0, this.swapT - dt);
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
        this.reloadT = p.shellReload || 0.62;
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

      g.vel.y -= 28 * dt;
      const previous = g.mesh.position.clone();
      const next = previous.clone().addScaledVector(g.vel, dt);
      const walls = this.enemies?.colliders || [];
      let hitX = false, hitZ = false;
      for (const wall of walls) {
        if (next.y > (wall.top || 3.5) || next.y < 0.12) continue;
        const insideX = next.x >= wall.minX - 0.13 && next.x <= wall.maxX + 0.13;
        const insideZ = next.z >= wall.minZ - 0.13 && next.z <= wall.maxZ + 0.13;
        if (insideX && insideZ) {
          const fromX = previous.x < wall.minX - 0.13 || previous.x > wall.maxX + 0.13;
          const fromZ = previous.z < wall.minZ - 0.13 || previous.z > wall.maxZ + 0.13;
          if (fromX || Math.abs(g.vel.x) > Math.abs(g.vel.z)) hitX = true; else hitZ = true;
        }
      }
      if (hitX) { g.vel.x *= -0.58; next.x = previous.x; }
      if (hitZ) { g.vel.z *= -0.58; next.z = previous.z; }
      g.mesh.position.copy(next);
      if (g.mesh.position.y < 0.15) {
        g.mesh.position.y = 0.15;
        if (Math.abs(g.vel.y) > 1.2) g.vel.y *= -0.48; else g.vel.y = 0;
        g.vel.x *= 0.82; g.vel.z *= 0.82;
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
