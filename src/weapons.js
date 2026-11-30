// Armas com características, som, corpo do personagem na tela e rastros.
// PISTOLA: semiautomática, pente de 12. RIFLE: automática, pente de 30.
// ESPINGARDA: 6 projéteis espalhados, pente de 6.
// Troca: teclas 1, 2 e 3, ou tocando no nome da arma. Recarga: tecla R ou automática.
// Tiro bloqueado por paredes: o rastro para na parede. Vidro quebra com tiro.

// ---------- Áudio ----------
// Sons sintetizados no navegador (sem arquivos): estampido em camadas,
// mecânica da arma e eco de sala gerado por código.
let audioCtx = null;
let bus = null;
let masterGain = null;
let noiseBuffer = null;
let masterVol = 0.8;

// Volume geral dos efeitos, de 0 a 1
export function setVolume(v) {
  masterVol = v;
  if (masterGain) masterGain.gain.value = v;
}

// Resposta de sala sintética: ruído que decai, para o eco do ambiente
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
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = masterVol;
    masterGain.connect(audioCtx.destination);

    // Caminho seco e caminho com eco de sala
    bus = audioCtx.createGain();
    bus.connect(masterGain);
    const reverb = audioCtx.createConvolver();
    reverb.buffer = makeRoomIR(audioCtx);
    const wet = audioCtx.createGain();
    wet.gain.value = 0.3;
    bus.connect(reverb);
    reverb.connect(wet);
    wet.connect(masterGain);

    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

const now = () => ac().currentTime;

// Ruído filtrado com ataque curto e cauda
function burst(t, dur, type, freq, q, gain, attack = 0.001) {
  const ctx = ac();
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(t, Math.random() * 0.3);
  src.stop(t + dur + 0.02);
}

// Tom que cai de f0 para f1 (o corpo grave do tiro)
function sweep(t, dur, f0, f1, gain, type = 'sine') {
  const ctx = ac();
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Clique mecânico curto (ferrolho, carregador, trilho)
const click = (t, freq, gain) => burst(t, 0.025, 'bandpass', freq, 3, gain, 0.0005);

function pistolSound() {
  const t = now();
  burst(t, 0.05, 'highpass', 2500, 0.7, 0.9, 0.0008); // estalo seco
  burst(t, 0.12, 'bandpass', 900, 0.8, 0.6, 0.002);   // corpo do tiro
  sweep(t, 0.18, 160, 55, 0.7);                       // grave
  click(t + 0.07, 3500, 0.25);                        // ferrolho
}

function rifleSound() {
  const t = now();
  burst(t, 0.035, 'highpass', 3200, 0.6, 1.0, 0.0005); // crack de alta velocidade
  burst(t, 0.1, 'bandpass', 1400, 1, 0.6);
  sweep(t, 0.14, 230, 70, 0.6);
  burst(t + 0.01, 0.4, 'lowpass', 500, 0.5, 0.18);     // cauda longa
}

function shotgunSound() {
  const t = now();
  burst(t, 0.06, 'lowpass', 2000, 0.7, 1.0, 0.001);    // estampido largo
  sweep(t, 0.6, 95, 30, 1.0);
  burst(t, 0.5, 'lowpass', 400, 0.6, 0.45, 0.005);     // cauda
  click(t + 0.42, 2800, 0.5);                          // bomba: ejeção
  burst(t + 0.45, 0.08, 'bandpass', 1200, 2, 0.3);     // bomba: engate
}

function emptySound() {
  click(now(), 3000, 0.3);
}

function reloadStartSound() {
  const t = now();
  click(t, 1800, 0.35);          // carregador saindo
  click(t + 0.45, 2200, 0.35);   // carregador entrando
}

function reloadEndSound() {
  const t = now();
  click(t, 2600, 0.4);           // ferrolho puxado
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
  burst(t, 0.25, 'bandpass', 900, 1, 0.25);     // assobio do ar
  sweep(t, 0.18, 500, 220, 0.15, 'triangle');
}

function grenadeBlastSound() {
  const t = now();
  burst(t, 1.2, 'lowpass', 400, 0.7, 1.0, 0.003); // estrondo
  sweep(t, 1.0, 70, 25, 1.0);
  burst(t + 0.05, 0.6, 'highpass', 600, 0.5, 0.4); // estilhaços
}

function smgSound() {
  const t = now();
  burst(t, 0.03, 'highpass', 2800, 0.6, 0.7, 0.0005); // estalo rápido
  burst(t, 0.07, 'bandpass', 1200, 1, 0.4);
  sweep(t, 0.1, 200, 90, 0.4);
}

function sniperSound() {
  const t = now();
  burst(t, 0.03, 'highpass', 3500, 0.6, 1.2, 0.0005); // crack muito seco
  sweep(t, 0.9, 120, 30, 1.0);                        // estrondo longo
  burst(t, 0.9, 'lowpass', 600, 0.5, 0.3);            // cauda
  click(t + 0.55, 2500, 0.35);                        // ferrolho do sniper
}

const PRESETS = [
  { name: 'PISTOLA', damage: 40, auto: false, fireRate: 0.3, pellets: 1, spread: 0, range: 60,
    mag: 12, reload: 1.0, recoil: 0.10, pull: 0.03, barrel: 0.45, body: 0x2f3338,
    sound: pistolSound },
  { name: 'RIFLE', damage: 25, auto: true, fireRate: 0.1, pellets: 1, spread: 0.012, range: 100,
    mag: 30, reload: 1.8, recoil: 0.05, pull: 0.02, barrel: 0.8, body: 0x3d4a2f,
    sound: rifleSound },
  { name: 'ESPINGARDA', damage: 22, auto: false, fireRate: 0.75, pellets: 6, spread: 0.08, range: 30,
    mag: 6, reload: 1.6, recoil: 0.2, pull: 0.06, barrel: 0.65, body: 0x6b4a2e,
    sound: shotgunSound },
  { name: 'GRANADA', damage: 80, radius: 6, throwable: true, auto: false, fireRate: 1.0,
    pellets: 1, spread: 0, range: 20, mag: 3, reload: 3, recoil: 0, pull: 0, barrel: 0.2,
    body: 0x4f5b3a, fuse: 1.4, speed: 16, sound: grenadeThrowSound },
  { name: 'SUBMETRALHADORA', damage: 16, auto: true, fireRate: 0.07, pellets: 1, spread: 0.02,
    range: 60, mag: 30, reload: 1.5, recoil: 0.04, pull: 0.015, barrel: 0.5, body: 0x2a2f36,
    sound: smgSound },
  { name: 'SNIPER', damage: 100, auto: false, fireRate: 1.4, pellets: 1, spread: 0, range: 150,
    mag: 5, reload: 2.4, recoil: 0.18, pull: 0.05, barrel: 1.1, body: 0x3b4a3a,
    sound: sniperSound }
];

// Cores de rastro e partículas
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
    this.trigger = false;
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
    this.iceGeo = this.gunBox;

    this.state = PRESETS.map(p => ({ ammo: p.mag, reloadT: 0 }));
    this.ammo = 0;
    this.reloadT = 0;

    // Partículas (cacos de vidro e faíscas): uma lista, geometria e materiais compartilhados
    this.particles = [];
    this.particleGeo = new THREE.BoxGeometry(0.1, 0.1, 0.02);
    this.particleMats = new Map();

    // Modelo do personagem na frente da câmera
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
    document.querySelectorAll('.slot').forEach((el, i) => {
      el.addEventListener('click', () => this.select(i));
    });
    this.select(0);

    window.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= PRESETS.length) this.select(n - 1);
      if (e.key === 'r' || e.key === 'R') this.startReload();
    });

    // Disparo automático só enquanto o botão ATIRAR (ou o mouse no PC) estiver pressionado.
    // Toque na tela para olhar não dispara.
    const fireBtn = document.querySelector('#fire');
    fireBtn?.addEventListener('pointerdown', () => { this.trigger = true; });
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button === 0) this.trigger = true;
    });
    const release = () => { this.trigger = false; };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    this.bindIce();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.trigger = false;
    });
  }

  buildLabel() {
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
    label.addEventListener('click', () => {
      this.select((this.index + 1) % PRESETS.length);
    });
    this.label = label;
  }

  updateLabel() {
    const p = this.preset;
    const ammoText = this.reloadT > 0 ? 'RECARREGANDO' : `${this.ammo}/${p.mag}`;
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

  gunMat(color) {
    if (!this.gunMats.has(color)) {
      this.gunMats.set(color, new this.THREE.MeshLambertMaterial({ color, depthTest: false }));
    }
    return this.gunMats.get(color);
  }

  gunPart(color, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(this.gunBox, this.gunMat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.renderOrder = 999;
    this.model.add(m);
    return m;
  }

  buildModel(p) {
    while (this.model.children.length) {
      this.model.remove(this.model.children[0]);
    }

    // Granada: mão segurando a granada, sem arma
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
    }

    const sleeve = 0x3d4a5a;
    const skin = 0xd9a77e;
    const grip = 0x1b1d20;

    // Arma: corpo, cano, empunhadura, mira
    this.gunPart(p.body, 0, 0, -0.2, 0.12, 0.14, 0.5);
    this.gunPart(0x1f2226, 0, 0.02, -0.45 - p.barrel / 2, 0.06, 0.06, p.barrel);
    this.gunPart(grip, 0, -0.14, 0.02, 0.08, 0.16, 0.1);
    this.gunPart(0xdddddd, 0, 0.1, -0.35, 0.03, 0.03, 0.05);

    // Corpo: braço direito segurando a empunhadura e braço esquerdo sob o cano
    this.gunPart(sleeve, 0.2, -0.26, 0.22, 0.13, 0.13, 0.45).rotation.y = -0.25;
    this.gunPart(skin, 0.05, -0.17, 0.02, 0.09, 0.09, 0.1);
    this.gunPart(sleeve, -0.22, -0.3, -0.12, 0.13, 0.13, 0.45).rotation.y = 0.3;
    this.gunPart(skin, -0.1, -0.12, -0.42 - p.barrel * 0.3, 0.1, 0.1, 0.12);

    // Ponta do cano: origem dos tiros e lugar do flash
    this.muzzle = new this.THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -(0.45 + p.barrel));
    this.model.add(this.muzzle);

    // Flash em estrela: duas barras cruzadas e um núcleo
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
  }

  select(i) {
    if (this.preset) {
      this.state[this.index] = { ammo: this.ammo, reloadT: this.reloadT };
    }
    this.index = i;
    this.preset = PRESETS[i];
    this.ammo = this.state[i].ammo;
    this.reloadT = this.state[i].reloadT;
    this.buildModel(this.preset);
    this.swapT = 0.25;
    this.cooldown = 0;
    this.updateLabel();
  }

  startReload() {
    const p = this.preset;
    if (this.reloadT > 0 || this.ammo === p.mag) return;
    this.reloadT = p.reload;
    reloadStartSound();
    this.updateLabel();
  }

  fire() {
    if (this.cooldown > 0 || this.reloadT > 0) return false;
    const p = this.preset;

    if (this.ammo <= 0) {
      emptySound();
      this.startReload();
      return false;
    }

    this.ammo--;
    this.cooldown = p.fireRate;
    this.kick = p.recoil;
    this.pull = p.pull;
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flashT = 0.05;
    p.sound();

    if (this.ammo === 0) this.startReload();
    this.updateLabel();

    // Granada: arremessa e não atira com raio
    if (p.throwable) {
      this.throwGrenade();
      this.updateLabel();
      return false;
    }

    this.raycaster.setFromCamera(this.center, this.camera);
    const baseDir = this.raycaster.ray.direction.clone();
    const origin = this.camera.position.clone();
    this.model.updateMatrixWorld(true);
    const muzzle = this.muzzle.getWorldPosition(new this.THREE.Vector3());

    let hitTarget = false;
    for (let i = 0; i < p.pellets; i++) {
      const dir = baseDir.clone();
      if (p.spread) {
        dir.x += (Math.random() - 0.5) * 2 * p.spread;
        dir.y += (Math.random() - 0.5) * 2 * p.spread;
        dir.normalize();
      }
      if (this.shootRay(origin, dir, muzzle, p)) hitTarget = true;
    }
    return hitTarget;
  }

  throwGrenade() {
    this.throwT = 0.3;
    const THREE = this.THREE;
    const p = this.preset;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const start = this.camera.position.clone().add(dir.clone().multiplyScalar(0.6));
    const vel = dir.multiplyScalar(p.speed).add(new THREE.Vector3(0, 4, 0));
    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.grenades.push({ mesh, vel, fuse: p.fuse, radius: p.radius, damage: p.damage });
  }

  // Explosão: efeito visual e aviso para a cena (prédios e inimigos)
  explodeAt(pos, radius, damage) {
    grenadeBlastSound();
    this.spawnParticles(pos, 0xff8a2a, 30, 8, 0.6);
    this.spawnParticles(pos, 0x9a9a9a, 16, 5, 1.0);
    if (this.onExplode) this.onExplode(pos.x, pos.z, radius, damage);
  }

  bindIce() {
    this.iceBtn = document.querySelector('#ice');
    this.iceBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.placeIceWall();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyQ' && !e.repeat) this.placeIceWall();
    });
  }

  // Parede de gelo na frente do jogador: bloqueia tiros e passagem por 6 segundos
  placeIceWall() {
    if (this.iceCd > 0) return;
    this.iceCd = 12;

    const THREE = this.THREE;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    // Parede alinhada aos eixos, no lado que o jogador está olhando
    const alongX = Math.abs(dir.x) > Math.abs(dir.z);
    const cx = this.camera.position.x + dir.x * 3.5;
    const cz = this.camera.position.z + dir.z * 3.5;
    const W = 4;
    const H = 2.6;
    const T = 0.4;
    const sx = alongX ? T : W;
    const sz = alongX ? W : T;

    const material = new THREE.MeshLambertMaterial({
      color: 0xaee8ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.gunBox, material);
    mesh.position.set(cx, H / 2, cz);
    mesh.scale.set(sx, H, sz);
    this.scene.add(mesh);

    const collider = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 };
    if (this.enemies) this.enemies.colliders.push(collider);

    this.iceWalls.push({ mesh, material, collider, life: 6 });
    this.spawnParticles(new THREE.Vector3(cx, 1.2, cz), 0xdff7ff, 14, 4, 0.6);
  }

  updateIce(dt) {
    this.iceCd = Math.max(0, this.iceCd - dt);
    if (this.iceBtn) {
      const text = this.iceCd > 0 ? `${Math.ceil(this.iceCd)}s` : 'GELO';
      if (this.iceBtn.textContent !== text) this.iceBtn.textContent = text;
    }

    for (let i = this.iceWalls.length - 1; i >= 0; i--) {
      const w = this.iceWalls[i];
      w.life -= dt;
      // Some devagar no último segundo
      w.material.opacity = 0.72 * Math.min(1, Math.max(0, w.life));
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.material.dispose();
        if (this.enemies) {
          const idx = this.enemies.colliders.indexOf(w.collider);
          if (idx >= 0) this.enemies.colliders.splice(idx, 1);
        }
        this.iceWalls.splice(i, 1);
      }
    }
  }

  // Distância até a primeira parede sólida (janelas e vidros não contam)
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

  // Um raio: bate na parede (rastro para), numa janela (quebra), num alvo ou num inimigo
  shootRay(origin, dir, muzzle, p) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = p.range;

    const wallT = this.wallDistance(origin, dir, p.range);

    const visibleTargets = this.targets.filter(t => t.visible);
    const visibleGlass = this.windows.filter(w => w.mesh.visible).map(w => w.mesh);
    const hitboxes = this.enemies ? this.enemies.hitboxes : [];

    const hits = this.raycaster.intersectObjects(
      [...visibleTargets, ...visibleGlass, ...hitboxes],
      false
    );
    const hit = hits.length && hits[0].distance < wallT ? hits[0] : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(dir.clone().multiplyScalar(wallT));

    this.drawBeam(muzzle, end, p.pellets > 1 ? 0.03 : 0.06);

    if (!hit) {
      // Bateu na parede: faísca pequena no ponto de impacto
      if (wallT < p.range) this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
      return false;
    }

    if (hit.object.userData.enemy) {
      this.enemies.applyHit(hit.object, p.damage);
      this.spawnParticles(hit.point, 0xff4a3a, 8, 3, 0.4);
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

    hit.object.visible = false;
    this.hits++;
    this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
    hitSound();
    return true;
  }

  // Rastro com núcleo brilhante e halo que some aos poucos
  drawBeam(from, to, radius, color = 0xffdd00) {
    const THREE = this.THREE;
    const len = from.distanceTo(to);
    if (len < 0.01) return;

    const dir = to.clone().sub(from).normalize();
    const group = new THREE.Group();
    group.position.copy(from).add(to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, len, 6),
      new THREE.MeshBasicMaterial({ color: BEAM_CORE, transparent: true, opacity: 1, depthTest: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.2, radius * 2.2, len, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false })
    );

    group.add(glow, core);
    group.renderOrder = 998;
    this.scene.add(group);
    this.effects.push({ group, core, glow, life: 0.22, max: 0.22 });
  }

  particleMat(color) {
    if (!this.particleMats.has(color)) {
      this.particleMats.set(color, new this.THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9
      }));
    }
    return this.particleMats.get(color);
  }

  // Cacos e faíscas: pedaços que voam, caem e somem
  spawnParticles(point, color, count, speed, life) {
    const mat = this.particleMat(color);
    for (let i = 0; i < count; i++) {
      const mesh = new this.THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(point);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.scene.add(mesh);

      const vel = new this.THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.6,
        (Math.random() - 0.5) * speed
      );
      this.particles.push({ mesh, vel, life, max: life });
    }
    // Limite de partículas: as mais antigas somem primeiro
    while (this.particles.length > 80) {
      const old = this.particles.shift();
      this.scene.remove(old.mesh);
    }
  }

  spawnShards(point) {
    this.spawnParticles(point, 0xcfeef7, 8, 3, 0.8);
  }

  updateModel() {
    this.model.visible = true;
    this.camera.updateMatrixWorld();

    // Balanço ao andar, descida ao recarregar e ao trocar, e arremesso da granada
    const p = this.preset;
    const reloadProg = this.reloadT > 0 ? 1 - this.reloadT / p.reload : 0;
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

    const throwSwing = this.throwT > 0 ? Math.sin((this.throwT / 0.3) * Math.PI) * 0.6 : 0;
    const kickQ = new this.THREE.Quaternion().setFromEuler(
      new this.THREE.Euler(this.kick - throwSwing, 0, 0)
    );
    this.model.quaternion.copy(this.camera.quaternion).multiply(kickQ);
    this.model.updateMatrixWorld(true);
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Movimento do personagem: ativa o balanço da arma
    if (this.lastCam) {
      const speed = this.camera.position.distanceTo(this.lastCam) / Math.max(dt, 1e-4);
      const target = speed > 1.5 ? 1 : 0;
      this.moveAmt += (target - this.moveAmt) * Math.min(1, dt * 8);
      this.bobT += dt * 9 * this.moveAmt;
    }
    this.lastCam = this.camera.position.clone();

    this.swapT = Math.max(0, this.swapT - dt);
    this.throwT = Math.max(0, this.throwT - dt);

    if (this.trigger && this.preset.auto) this.fire();

    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        this.ammo = this.preset.mag;
        reloadEndSound();
      }
    }

    this.kick *= Math.max(0, 1 - dt * 14);
    this.pull *= Math.max(0, 1 - dt * 14);

    this.flashT -= dt;
    if (this.flashT <= 0) this.flash.visible = false;

    this.updateModel();
    this.updateLabel();

    // Rastros: o halo some mais rápido que o núcleo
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

    this.updateIce(dt);

    // Granadas: caem, quicam e explodem quando o pavio acaba
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.vel.y -= 18 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      if (g.mesh.position.y < 0.15) {
        g.mesh.position.y = 0.15;
        g.vel.y *= -0.3;
        g.vel.x *= 0.5;
        g.vel.z *= 0.5;
      }
      g.mesh.rotation.x += dt * 8;
      g.fuse -= dt;
      if (g.fuse <= 0) {
        this.explodeAt(g.mesh.position, g.radius, g.damage);
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }

    // Partículas caem com gravidade e somem ao tocar o chão ou acabar o tempo
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const s = this.particles[i];
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);

      if (s.life <= 0 || s.mesh.position.y < 0) {
        this.scene.remove(s.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
