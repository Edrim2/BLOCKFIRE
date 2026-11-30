
// BLOCKFIRE - Sistema completo de armas
// Pistola, rifle, espingarda e granada.
// Inclui áudio, efeitos, munição, recarga e detecção de impactos.

let audioCtx = null;
let noiseBuffer = null;
let masterGain = null;
let masterVol = 0.8;

export function setVolume(v) {
  masterVol = v;

  if (masterGain) {
    masterGain.gain.value = v;
  }
}

function ac() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = masterVol;
    masterGain.connect(audioCtx.destination);

    noiseBuffer = audioCtx.createBuffer(
      1,
      audioCtx.sampleRate,
      audioCtx.sampleRate
    );

    const data = noiseBuffer.getChannelData(0);

    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  return audioCtx;
}

const now = () => ac().currentTime;

// Ruído filtrado
function noise(t, dur, {
  type = 'bandpass',
  freq = 1000,
  q = 1,
  gain = 0.5
} = {}) {
  const ctx = ac();

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;

  const g = ctx.createGain();

  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filter).connect(g).connect(masterGain);

  src.start(t, Math.random() * 0.2);
  src.stop(t + dur);
}

// Tons
function tone(t, dur, {
  freq = 100,
  endFreq = 40,
  gain = 0.5,
  type = 'sine'
} = {}) {
  const ctx = ac();

  const osc = ctx.createOscillator();
  osc.type = type;

  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);

  const g = ctx.createGain();

  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(g).connect(masterGain);

  osc.start(t);
  osc.stop(t + dur);
}

// Camada grave para dar peso ao som do jogo
function lowImpact(t, strength = 1) {
  tone(t, 0.24, {
    freq: 105,
    endFreq: 32,
    gain: 0.75 * strength,
    type: 'sine'
  });

  tone(t + 0.008, 0.12, {
    freq: 58,
    endFreq: 25,
    gain: 0.35 * strength,
    type: 'triangle'
  });

  noise(t, 0.16, {
    type: 'lowpass',
    freq: 480,
    q: 0.8,
    gain: 0.55 * strength
  });
}

// Sons das armas
function pistolSound() {
  const t = now();

  lowImpact(t, 0.85);

  noise(t, 0.11, {
    type: 'bandpass',
    freq: 1450,
    q: 0.9,
    gain: 0.48
  });

  tone(t, 0.08, {
    freq: 210,
    endFreq: 75,
    gain: 0.22
  });
}

function rifleSound() {
  const t = now();

  lowImpact(t, 1);

  noise(t, 0.09, {
    type: 'highpass',
    freq: 950,
    q: 0.7,
    gain: 0.52
  });

  tone(t, 0.15, {
    freq: 155,
    endFreq: 48,
    gain: 0.32
  });
}

function shotgunSound() {
  const t = now();

  lowImpact(t, 1.35);

  noise(t, 0.32, {
    type: 'lowpass',
    freq: 650,
    q: 0.7,
    gain: 0.8
  });

  tone(t, 0.35, {
    freq: 95,
    endFreq: 28,
    gain: 0.65
  });

  noise(t + 0.12, 0.1, {
    type: 'highpass',
    freq: 2200,
    q: 0.5,
    gain: 0.22
  });
}

function emptySound() {
  noise(now(), 0.03, {
    type: 'highpass',
    freq: 3000,
    q: 0.5,
    gain: 0.25
  });
}

function hitSound() {
  tone(now(), 0.12, {
    freq: 700,
    endFreq: 420,
    gain: 0.18,
    type: 'triangle'
  });
}

function glassSound() {
  const t = now();

  noise(t, 0.5, {
    type: 'highpass',
    freq: 3500,
    q: 0.5,
    gain: 0.3
  });

  tone(t, 0.15, {
    freq: 2100,
    endFreq: 1500,
    gain: 0.07,
    type: 'triangle'
  });
}

function grenadeThrowSound() {
  tone(now(), 0.18, {
    freq: 400,
    endFreq: 160,
    gain: 0.15,
    type: 'triangle'
  });
}

function grenadeBlastSound() {
  const t = now();

  lowImpact(t, 1.8);

  noise(t, 0.8, {
    type: 'lowpass',
    freq: 420,
    q: 0.7,
    gain: 0.8
  });

  tone(t, 0.7, {
    freq: 75,
    endFreq: 24,
    gain: 0.75
  });
}

// Configurações das armas
const PRESETS = [
  {
    name: 'PISTOLA',
    damage: 40,
    auto: false,
    fireRate: 0.3,
    pellets: 1,
    spread: 0,
    range: 60,
    mag: 12,
    reload: 1.0,
    recoil: 0.10,
    pull: 0.03,
    barrel: 0.45,
    body: 0x2f3338,
    sound: pistolSound
  },
  {
    name: 'RIFLE',
    damage: 25,
    auto: true,
    fireRate: 0.1,
    pellets: 1,
    spread: 0.012,
    range: 100,
    mag: 30,
    reload: 1.8,
    recoil: 0.05,
    pull: 0.02,
    barrel: 0.8,
    body: 0x3d4a2f,
    sound: rifleSound
  },
  {
    name: 'ESPINGARDA',
    damage: 22,
    auto: false,
    fireRate: 0.75,
    pellets: 6,
    spread: 0.08,
    range: 30,
    mag: 6,
    reload: 1.6,
    recoil: 0.2,
    pull: 0.06,
    barrel: 0.65,
    body: 0x6b4a2e,
    sound: shotgunSound
  },
  {
    name: 'GRANADA',
    damage: 80,
    radius: 6,
    throwable: true,
    auto: false,
    fireRate: 1.0,
    pellets: 1,
    spread: 0,
    range: 20,
    mag: 3,
    reload: 3,
    recoil: 0,
    pull: 0,
    barrel: 0.2,
    body: 0x4f5b3a,
    fuse: 1.4,
    speed: 16,
    sound: grenadeThrowSound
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
    this.grenadeMat = new THREE.MeshLambertMaterial({
      color: 0x4f5b3a
    });

    this.onExplode = null;
    this.bobT = 0;
    this.moveAmt = 0;
    this.swapT = 0;
    this.throwT = 0;
    this.lastCam = null;

    this.state = PRESETS.map(p => ({
      ammo: p.mag,
      reloadT: 0
    }));

    this.ammo = 0;
    this.reloadT = 0;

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

    document.querySelectorAll('.slot').forEach((el, i) => {
      el.addEventListener('click', () => this.select(i));
    });

    this.select(0);

    window.addEventListener('keydown', e => {
      const n = Number(e.key);

      if (n >= 1 && n <= PRESETS.length) {
        this.select(n - 1);
      }

      if (e.key === 'r' || e.key === 'R') {
        this.startReload();
      }
    });

    const fireBtn = document.querySelector('#fire');

    fireBtn?.addEventListener('pointerdown', () => {
      this.trigger = true;
    });

    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) {
        this.trigger = true;
      }
    });

    const release = () => {
      this.trigger = false;
    };

    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.trigger = false;
      }
    });
  }

  buildLabel() {
    let label = document.querySelector('#weapon');

    if (!label) {
      label = document.createElement('div');

      label.style.cssText =
        'position:fixed;top:46px;right:14px;padding:4px 10px;' +
        'border-radius:6px;background:rgba(0,0,0,.35);' +
        'color:#fff;font:600 13px system-ui,sans-serif;' +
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

    const ammoText = this.reloadT > 0
      ? 'RECARREGANDO'
      : `${this.ammo}/${p.mag}`;

    const text = `${p.name} ${ammoText} (${this.index + 1})`;

    if (text !== this.lastLabel) {
      this.label.textContent = text;
      this.lastLabel = text;

      const ammoEl = document.querySelector('#ammo');

      if (ammoEl) {
        ammoEl.textContent = ammoText;
      }

      document.querySelectorAll('.slot').forEach((el, i) => {
        el.classList.toggle('on', i === this.index);
      });
    }
  }

  gunMat(color) {
    if (!this.gunMats.has(color)) {
      this.gunMats.set(
        color,
        new this.THREE.MeshLambertMaterial({
          color,
          depthTest: false
        })
      );
    }

    return this.gunMats.get(color);
  }

  gunPart(color, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(
      this.gunBox,
      this.gunMat(color)
    );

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

    if (p.throwable) {
      this.gunPart(
        0xd9a77e,
        0.2, -0.25, -0.3,
        0.14, 0.14, 0.14
      );

      this.gunPart(
        0x4f5b3a,
        0.2, -0.2, -0.36,
        0.2, 0.2, 0.2
      );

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

    this.gunPart(
      p.body,
      0, 0, -0.2,
      0.12, 0.14, 0.5
    );

    this.gunPart(
      0x1f2226,
      0, 0.02, -0.45 - p.barrel / 2,
      0.06, 0.06, p.barrel
    );

    this.gunPart(
      grip,
      0, -0.14, 0.02,
      0.08, 0.16, 0.1
    );

    this.gunPart(
      0xdddddd,
      0, 0.1, -0.35,
      0.03, 0.03, 0.05
    );

    this.gunPart(
      sleeve,
      0.2, -0.26, 0.22,
      0.13, 0.13, 0.45
    ).rotation.y = -0.25;

    this.gunPart(
      skin,
      0.05, -0.17, 0.02,
      0.09, 0.09, 0.1
    );

    this.gunPart(
      sleeve,
      -0.22, -0.3, -0.12,
      0.13, 0.13, 0.45
    ).rotation.y = 0.3;

    this.gunPart(
      skin,
      -0.1, -0.12, -0.42 - p.barrel * 0.3,
      0.1, 0.1, 0.12
    );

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
  }

  select(i) {
    if (this.preset) {
      this.state[this.index] = {
        ammo: this.ammo,
        reloadT: this.reloadT
      };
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

    if (this.reloadT > 0 || this.ammo === p.mag) {
      return;
    }

    this.reloadT = p.reload;
    this.updateLabel();
  }

  fire() {
    if (this.cooldown > 0 || this.reloadT > 0) {
      return false;
    }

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

    if (this.ammo === 0) {
      this.startReload();
    }

    this.updateLabel();

    if (p.throwable) {
      this.throwGrenade();
      this.updateLabel();
      return false;
    }

    this.raycaster.setFromCamera(this.center, this.camera);

    const baseDir = this.raycaster.ray.direction.clone();
    const origin = this.camera.position.clone();

    this.model.updateMatrixWorld(true);

    const muzzle = this.muzzle.getWorldPosition(
      new this.THREE.Vector3()
    );

    let hitTarget = false;

    for (let i = 0; i < p.pellets; i++) {
      const dir = baseDir.clone();

      if (p.spread) {
        dir.x += (Math.random() - 0.5) * 2 * p.spread;
        dir.y += (Math.random() - 0.5) * 2 * p.spread;
        dir.normalize();
      }

      if (this.shootRay(origin, dir, muzzle, p)) {
        hitTarget = true;
      }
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

    const vel = dir.multiplyScalar(p.speed).add(
      new THREE.Vector3(0, 4, 0)
    );

    const mesh = new THREE.Mesh(
      this.grenadeGeo,
      this.grenadeMat
    );

    mesh.position.copy(start);
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      vel,
      fuse: p.fuse,
      radius: p.radius,
      damage: p.damage
    });
  }

  explodeAt(pos, radius, damage) {
    grenadeBlastSound();

    this.spawnParticles(pos, 0xff8a2a, 30, 8, 0.6);
    this.spawnParticles(pos, 0x9a9a9a, 16, 5, 1.0);

    if (this.onExplode) {
      this.onExplode(pos.x, pos.z, radius, damage);
    }
  }

  wallDistance(o, d, range) {
    const cols = this.enemies
      ? this.enemies.colliders
      : [];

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

      if (t0 < best) {
        best = t0;
      }
    }

    return best;
  }

  // Detecção de impacto
  shootRay(origin, dir, muzzle, p) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = p.range;

    const wallT = this.wallDistance(origin, dir, p.range);

    const visibleTargets = this.targets.filter(t => t.visible);

    const visibleGlass = this.windows
      .filter(w => w.mesh && w.mesh.visible)
      .map(w => w.mesh);

    const hitboxes = this.enemies && this.enemies.hitboxes
      ? this.enemies.hitboxes
      : [];

    const objects = [
      ...visibleTargets,
      ...visibleGlass,
      ...hitboxes
    ];

    const hits = this.raycaster.intersectObjects(objects, false);

    const hit = hits.length && hits[0].distance < wallT
      ? hits[0]
      : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(
          dir.clone().multiplyScalar(wallT)
        );

    this.drawBeam(
      muzzle,
      end,
      p.pellets > 1 ? 0.03 : 0.06
    );

    if (!hit) {
      if (wallT < p.range) {
        this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
      }

      return false;
    }

    // Primeiro: verificar vidro
    const win = this.windows.find(
      w => w.mesh === hit.object
    );

    if (win) {
      win.break();
      this.spawnShards(hit.point);
      glassSound();
      return false;
    }

    // Segundo: alvos de treino
    if (this.targets.includes(hit.object)) {
      hit.object.visible = false;
      this.hits++;

      this.spawnParticles(
        hit.point,
        0xffdd00,
        8,
        3,
        0.4
      );

      hitSound();

      return true;
    }

    // Terceiro: inimigos e zumbis
    const data = hit.object.userData || {};

    if (data.enemy || data.zombie) {
      if (this.enemies && this.enemies.applyHit) {
        this.enemies.applyHit(hit.object, p.damage);
      }

      this.hits++;

      this.spawnParticles(
        hit.point,
        0xffdd00,
        8,
        3,
        0.4
      );

      hitSound();

      return true;
    }

    return false;
  }

  // Rastro luminoso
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
      new THREE.CylinderGeometry(
        radius * 0.5,
        radius * 0.5,
        len,
        6
      ),
      new THREE.MeshBasicMaterial({
        color: BEAM_CORE,
        transparent: true,
        opacity: 1,
        depthTest: false
      })
    );

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(
        radius * 2.2,
        radius * 2.2,
        len,
        6
      ),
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
      const mesh = new this.THREE.Mesh(
        this.particleGeo,
        mat
      );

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

      this.particles.push({
        mesh,
        vel,
        life,
        max: life
      });
    }
  }

  spawnShards(point) {
    this.spawnParticles(
      point,
      0xcfeef7,
      8,
      3,
      0.8
    );
  }

  updateModel() {
    this.model.visible = true;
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
      new this.THREE.Euler(
        this.kick - throwSwing,
        0,
        0
      )
    );

    this.model.quaternion
      .copy(this.camera.quaternion)
      .multiply(kickQ);

    this.model.updateMatrixWorld(true);
  }

  update(dt) {
    this.cooldown = Math.max(
      0,
      this.cooldown - dt
    );

    if (this.lastCam) {
      const speed = this.camera.position.distanceTo(
        this.lastCam
      ) / Math.max(dt, 1e-4);

      const target = speed > 1.5 ? 1 : 0;

      this.moveAmt += (
        target - this.moveAmt
      ) * Math.min(1, dt * 8);

      this.bobT += dt * 9 * this.moveAmt;
    }

    this.lastCam = this.camera.position.clone();

    this.swapT = Math.max(0, this.swapT - dt);
    this.throwT = Math.max(0, this.throwT - dt);

    if (this.trigger && this.preset.auto) {
      this.fire();
    }

    if (this.reloadT > 0) {
      this.reloadT -= dt;

      if (this.reloadT <= 0) {
        this.reloadT = 0;
        this.ammo = this.preset.mag;
      }
    }

    this.kick *= Math.max(0, 1 - dt * 14);
    this.pull *= Math.max(0, 1 - dt * 14);

    this.flashT -= dt;

    if (this.flashT <= 0) {
      this.flash.visible = false;
    }

    this.updateModel();
    this.updateLabel();

    // Atualização dos rastros
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];

      e.life -= dt;

      const k = Math.max(0, e.life / e.max);

      e.core.material.opacity = k;
      e.glow.material.opacity = 0.45 * k;

      if (e.life <= 0) {
        this.scene.remove(e.group);

        e.group.children.forEach(m => {
          m.geometry.dispose();
        });

        e.core.material.dispose();
        e.glow.material.dispose();

        this.effects.splice(i, 1);
      }
    }

    // Granadas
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
        this.explodeAt(
          g.mesh.position,
          g.radius,
          g.damage
        );

        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }

    // Partículas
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
