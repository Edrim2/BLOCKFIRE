// Música ambiente sintetizada (sem arquivos): loopzinho de acordes em
// WebAudio (C–G–Am–F) com baixo e arpejo. Liga após o primeiro toque/tecla
// (exigência dos navegadores) e respeita o toggle e o volume das configs.
export const MUSIC_BPM = 112;
export const MUSIC_CHORDS = [
  [261.63, 329.63, 392.0],   // C
  [196.0, 246.94, 293.66],   // G
  [220.0, 261.63, 329.63],   // Am
  [174.61, 220.0, 261.63]    // F
];

let ctx = null;
let master = null;
let timer = null;
let nextTime = 0;
let step = 0;
let enabled = true;
let volume = 0.8;
let gestureArmed = false;

const STEP_S = 60 / MUSIC_BPM / 2; // colcheia

function ensureCtx() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.16 * volume;
  master.connect(ctx.destination);
  return ctx;
}

function note(freq, time, dur, type, peak) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(time);
  osc.stop(time + dur + 0.05);
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.3) {
    const chord = MUSIC_CHORDS[Math.floor(step / 8) % MUSIC_CHORDS.length];
    const beat = step % 8;
    if (beat % 2 === 0) note(chord[0] / 2, nextTime, STEP_S * 1.8, 'sine', 0.5);
    note(chord[beat % 3], nextTime, STEP_S * 0.9, 'triangle', 0.16);
    if (beat === 4) note(chord[1], nextTime, STEP_S * 1.6, 'sine', 0.1);
    nextTime += STEP_S;
    step = (step + 1) % 32;
  }
}

export function startMusic() {
  if (!enabled || timer) return;
  if (!ensureCtx()) return;
  ctx.resume?.();
  nextTime = ctx.currentTime + 0.08;
  step = 0;
  timer = setInterval(schedule, 120);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
}

export function setMusicEnabled(on) {
  enabled = !!on;
  if (enabled) startMusic();
  else stopMusic();
}

export function setMusicVolume(v01) {
  volume = Math.max(0, Math.min(1, Number(v01) || 0));
  if (master) master.gain.value = 0.16 * volume;
}

// Começa no primeiro toque/tecla (política de áudio dos navegadores).
export function startMusicOnFirstGesture() {
  if (gestureArmed) return;
  gestureArmed = true;
  const kick = () => startMusic();
  window.addEventListener('pointerdown', kick, { once: true });
  window.addEventListener('keydown', kick, { once: true });
}
