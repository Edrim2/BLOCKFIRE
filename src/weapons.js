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

const PRESETS = [
  {
    name: 'PISTOLA', damage: 40, auto: false, fireRate: 0.3,
    pellets: 1, spread: 0, range: 60, mag: 12, reload: 1,
    recoil: 0.10, pull: 0.03, barrel: 0.45, body: 0x2f3338,
    sound: pistolSound
  },
  {
    name: 'RIFLE', damage: 25, auto: true, fireRate: 0.1,
    pellets: 1, spread: 0.012, range: 100, mag: 30, reload: 1.8,
    recoil: 0.05, pull: 0.02, barrel: 0.8, body: 0x3d4a2f,
    sound: rifleSound
  },
  {
    name: 'ESPINGARDA', damage: 22, auto: false, fireRate: 0.75,
    pellets: 6, spread: 0.08, range: 30, mag: 6, reload: 1.6,
    recoil: 0.2, pull: 0.06, barrel: 0.65, body: 0x6b4a2e,
    sound: shotgunSound
  },
  {
    name: 'GRANADA', damage: 80, radius: 6, throwable: true,
    auto: false, fireRate: 1, pellets: 1, spread: 0,
    range: 20, mag: 3, reload: 3, recoil: 0, pull: 0,
    barrel: 0.2, body: 0x4f5b3a, fuse: 1.4, speed: 16,
    sound: grenadeThrowSound
  },
  {
    name: 'SUBMETRALHADORA', damage: 16, auto: true,
    fireRate: 0.07, pellets: 1, spread: 0.02,
    range: 60, mag: 30, reload: 1.5, recoil: 0.04,
    pull: 0.015, barrel: 0.5, body: 0x2a2f36,
    sound: smgSound
  },
  {
    name: 'SNIPER', damage: 100, auto: false,
    fireRate: 1.4, pellets: 1, spread
