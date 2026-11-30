
import * as THREE_FALLBACK from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// BLOCKFIRE - Sistema de armas
// Áudio procedural, munição, recarga, impactos e efeitos.

let audioCtx = null;
let masterGain = null;
let noiseBuffer = null;
let masterVol = 0.85;

export function setVolume(value) {
  masterVol = Math.max(0, Math.min(1, Number(value) || 0));
  if (masterGain) masterGain.gain.setTargetAtTime(masterVol, audioCtx.currentTime, 0.03);
}

function audio() {
  if (!audioCtx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;

    audioCtx = new Audio();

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
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

function noise(time, duration, options = {}) {
  const ctx = audio();
  if (!ctx || !noiseBuffer) return;

  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = options.type || 'bandpass';
  filter.frequency.value = options.freq || 1200;
  filter.Q.value = options.q || 0.8;

  const volume = ctx.createGain();
  const peak = Math.max(0.0001, options.gain ?? 0.35);

  volume.gain.setValueAtTime(0.0001, time);
  volume.gain.exponentialRampToValueAtTime(peak, time + 0.003);
  volume.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  source.connect(filter).connect(volume).connect(masterGain);
  source.start(time, Math.random() * 0.15);
  source.stop(time + duration);
}

function tone(time, duration, options = {}) {
  const ctx = audio();
  if (!ctx) return;

  const oscillator = ctx.createOscillator();
  oscillator.type = options.type || 'sine';

  oscillator.frequency.setValueAtTime(options.freq || 100, time);
  oscillator.frequency.exponentialRampToValueAtTime(
    Math.max(1, options.endFreq || 35),
    time + duration
  );

  const volume = ctx.createGain();
  volume.gain.setValueAtTime(options.gain ?? 0.25, time);
  volume.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  oscillator.connect(volume).connect(masterGain);
  oscillator.start(time);
  oscillator.stop(time + duration);
}

function filteredShot({
  transient = 1800,
  body = 110,
  tail = 65,
  intensity = 1,
  duration = 0.2
} = {}) {
  const ctx = audio();
  if (!ctx) return;

  const t = ctx.currentTime;

  // Estalo inicial
  noise(t, 0.045, {
    type: 'highpass',
    freq: transient,
    gain: 0.34 * intensity
  });

  // Corpo grave
  tone(t, duration, {
    freq: body,
    endFreq: tail,
    gain: 0.55 * intensity
  });

  // Pressão sonora curta
  noise(t + 0.004, 0.11, {
    type: 'lowpass',
    freq: 520,
    gain: 0.38 * intensity
  });

  // Cauda sonora
  noise(t + 0.025, duration + 0.12, {
    type: 'bandpass',
    freq: 850,
    q: 0.45,
    gain: 0.12 * intensity
  });
}

function pistolSound() {
  filteredShot({
    transient: 2200,
    body: 145,
    tail: 48,
    intensity: 0.85,
    duration: 0.14
  });
}

function rifleSound() {
  filteredShot({
    transient: 2600,
    body: 125,
    tail: 38,
    intensity: 1,
    duration: 0.19
  });
}

function shotgunSound() {
  filteredShot({
    transient: 1250,
    body: 95,
    tail: 27,
    intensity: 1.35,
    duration: 0.34
  });
}

function emptySound() {
  const ctx = audio();
  if (!ctx) return;

  noise(ctx.currentTime, 0.035, {
    type: 'highpass',
    freq: 2800,
    gain: 0.16
  });
}

function hitSound() {
  const ctx = audio();
  if (!ctx) return;

  tone(ctx.currentTime, 0.1, {
    freq: 720,
    endFreq: 390,
    gain: 0.16,
    type: 'triangle'
  });
}

function glassSound() {
  const ctx = audio();
  if (!ctx) return;

  const t = ctx.currentTime;

  noise(t, 0.42, {
    type: 'highpass',
    freq: 3200,
    gain: 0.23
  });

  tone(t, 0.18, {
    freq: 1900,
    endFreq: 1200,
    gain: 0.07,
    type: 'triangle'
  });
}

function grenadeThrowSound() {
  const ctx = audio();
  if (!ctx) return;

  tone(ctx.currentTime, 0.18, {
    freq: 380,
    endFreq: 130,
    gain: 0.13,
    type: 'triangle'
  });
}

function grenadeBlastSound() {
  filteredShot({
    transient: 650,
    body: 75,
    tail: 22,
    intensity: 1.8,
    duration: 0.75
  });

  const ctx = audio();
  if (!ctx) return;

  noise(ctx.currentTime, 0.75, {
    type: 'lowpass',
    freq: 360,
    gain: 0.55
  });
}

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
    reload: 1,
    recoil: 0.1,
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
    fireRate: 1,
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
    this.targets = targets || [];
    this.windows = windows || [];
    this.enemies = enemies;

    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);

    this.cooldown = 0;
    this.hits = 0;
    this.effects = [];
    this.particles = [];
    this.grenades = [];

    this.kick = 0;
    this.pull = 0;
    this.flashT = 0;
    this.trigger = false;

    this.bobT = 0;
    this.moveAmt = 0;
    this.swapT = 0;
    this.throwT = 0;
    this.lastCam = null;

    this.lastLabel = '';
    this.onExplode = null;

    this.state = PRESETS.map(p => ({
      ammo: p.mag,
      reloadT: 0
    }));

    this.ammo = 0;
    this.reloadT = 0;

    this.particleGeo = new THREE.BoxGeometry(0.1, 0.1, 0.02);
    this.particleMats = new Map();

    this.gunBox = new THREE.BoxGeometry(1, 1, 1);
    this.gunMats = new Map();

    this.grenadeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    this.grenadeMat = new THREE.MeshLambertMaterial({
      color: 0x4f5b3a
    });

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

    document.querySelectorAll('.slot').forEach((element, index) => {
      element.addEventListener('click', () => this.select(index));
    });

    this.select(0);

    // O main.js controla o gatilho.
    // Aqui ficam somente teclado, troca e recarga.
    window.addEventListener('keydown', event => {
      if (event.repeat) return;

      const number = Number(event.key);

      if (number >= 1 && number <= PRESETS.length) {
        this.select(number - 1);
      }

      if (event.key.toLowerCase() === 'r') {
        this.startReload();
      }
    });

    window.addEventListener('blur', () => {
      this.trigger = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.trigger = false;
    });
  }

  buildLabel() {
    let label = document.querySelector('#weapon');

    if (!label) {
      label = document.createElement('div');
      label.id = 'weapon';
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
    if (!this.preset || !this.label) return;

    const ammoText = this.reloadT > 0
      ? 'RECARREGANDO'
      : `${this.ammo}/${this.preset.mag}`;

    const text = `${this.preset.name} ${ammoText} (${this.index + 1})`;

    if (text === this.lastLabel) return;

    this.lastLabel = text;
    this.label.textContent = text;

    const ammoElement = document.querySelector('#ammo');
    if (ammoElement) ammoElement.textContent = ammoText;

    document.querySelectorAll('.slot').forEach((element, index) => {
      element.classList.toggle('on', index === this.index);
    });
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
    const mesh = new this.THREE.Mesh(
      this.gunBox,
      this.gunMat(color)
    );

    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.renderOrder = 999;

    this.model.add(mesh);
    return mesh;
  }

  buildModel(preset) {
    while (this.model.children.length) {
      this.model.remove(this.model.children[0]);
    }

    if (preset.throwable) {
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

    this.gunPart(preset.body, 0, 0, -0.2, 0.12, 0.14, 0.5);
    this.gunPart(0x1f2226, 0, 0.02, -0.45 - preset.barrel / 2, 0.06, 0.06, preset.barrel);
    this.gunPart(grip, 0, -0.14, 0.02, 0.08, 0.16, 0.1);
    this.gunPart(0xdddddd, 0, 0.1, -0.35, 0.03, 0.03, 0.05);

    this.gunPart(sleeve, 0.2, -0.26, 0.22, 0.13, 0.13, 0.45).rotation.y = -0.25;
    this.gunPart(skin, 0.05, -0.17, 0.02, 0.09, 0.09, 0.1);
    this.gunPart(sleeve, -0.22, -0.3, -0.12, 0.13, 0.13, 0.45).rotation.y = 0.3;
    this.gunPart(skin, -0.1, -0.12, -0.42 - preset.barrel * 0.3, 0.1, 0.1, 0.12);

    this.muzzle = new this.THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -(0.45 + preset.barrel));
    this.model.add(this.muzzle);

    this.flash = new this.THREE.Group();

    const a = new this.THREE.Mesh(this.gunBox, this.flashMat);
    const b = new this.THREE.Mesh(this.gunBox, this.flashMat);
    const c = new this.THREE.Mesh(this.gunBox, this.flashMat);

    a.scale.set(0.5, 0.08, 0.08);
    b.scale.set(0.08, 0.5, 0.08);
    c.scale.set(0.22, 0.22, 0.08);

    this.flash.add(a, b, c);
    this.flash.position.set(0, 0, -0.06);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
  }

  select(index) {
    if (!Number.isInteger(index) || index < 0 || index >= PRESETS.length) return;

    if (this.preset) {
      this.state[this.index] = {
        ammo: this.ammo,
        reloadT: this.reloadT
      };
    }

    this.trigger = false;
    this.index = index;
    this.preset = PRESETS[index];

    this.ammo = this.state[index].ammo;
    this.reloadT = this.state[index].reloadT;

    this.buildModel(this.preset);

    this.swapT = 0.25;
    this.cooldown = 0;
    this.updateLabel();
  }

  startReload() {
    if (!this.preset) return;
    if (this.reloadT > 0 || this.ammo >= this.preset.mag) return;

    this.trigger = false;
    this.reloadT = this.preset.reload;
    this.updateLabel();
  }

  fire() {
    if (!this.preset || this.cooldown > 0 || this.reloadT > 0) return false;

    const preset = this.preset;

    if (this.ammo <= 0) {
      emptySound();
      this.startReload();
      return false;
    }

    this.ammo--;
    this.cooldown = preset.fireRate;
    this.kick = preset.recoil;
    this.pull = preset.pull;

    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flashT = 0.055;

    preset.sound();

    if (preset.throwable) {
      this.throwGrenade();
      this.updateLabel();
      return true;
    }

    this.raycaster.setFromCamera(this.center, this.camera);

    const direction = this.raycaster.ray.direction.clone();
    const origin = this.camera.position.clone();

    this.model.updateMatrixWorld(true);

    const muzzle = this.muzzle.getWorldPosition(
      new this.THREE.Vector3()
    );

    let hitTarget = false;

    for (let i = 0; i < preset.pellets; i++) {
      const shotDirection = direction.clone();

      if (preset.spread) {
        shotDirection.x += (Math.random() - 0.5) * 2 * preset.spread;
        shotDirection.y += (Math.random() - 0.5) * 2 * preset.spread;
        shotDirection.normalize();
      }

      if (this.shootRay(origin, shotDirection, muzzle, preset)) {
        hitTarget = true;
      }
    }

    if (this.ammo === 0) this.startReload();

    this.updateLabel();
    return hitTarget;
  }

  throwGrenade() {
    this.throwT = 0.3;

    const THREE = this.THREE;
    const preset = this.preset;

    const direction = new THREE.Vector3();
    this.camera.getWorldDirection(direction);

    const start = this.camera.position.clone().add(
      direction.clone().multiplyScalar(0.6)
    );

    const velocity = direction.multiplyScalar(preset.speed).add(
      new THREE.Vector3(0, 4, 0)
    );

    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      vel: velocity,
      fuse: preset.fuse,
      radius: preset.radius,
      damage: preset.damage
    });
  }

  explodeAt(position, radius, damage) {
    grenadeBlastSound();

    this.spawnParticles(position, 0xff8a2a, 30, 8, 0.6);
    this.spawnParticles(position, 0x9a9a9a, 16, 5, 1);

    if (this.onExplode) {
      this.onExplode(position.x, position.z, radius, damage);
    }
  }

  wallDistance(origin, direction, range) {
    const colliders = this.enemies?.colliders || [];
    let best = range;

    for (const collider of colliders) {
      if (collider.glass) continue;

      let near = 0;
      let far = range;

      if (Math.abs(direction.x) < 1e-9) {
        if (origin.x < collider.minX || origin.x > collider.maxX) continue;
      } else {
        let a = (collider.minX - origin.x) / direction.x;
        let b = (collider.maxX - origin.x) / direction.x;
        if (a > b) [a, b] = [b, a];

        near = Math.max(near, a);
        far = Math.min(far, b);
        if (near > far) continue;
      }

      if (Math.abs(direction.z) < 1e-9) {
        if (origin.z < collider.minZ || origin.z > collider.maxZ) continue;
      } else {
        let a = (collider.minZ - origin.z) / direction.z;
        let b = (collider.maxZ - origin.z) / direction.z;
        if (a > b) [a, b] = [b, a];

        near = Math.max(near, a);
        far = Math.min(far, b);
        if (near > far) continue;
      }

      if (near < best && far >= 0) best = Math.max(0, near);
    }

    return best;
  }

  shootRay(origin, direction, muzzle, preset) {
    this.raycaster.set(origin, direction);
    this.raycaster.far = preset.range;

    const wallT = this.wallDistance(origin, direction, preset.range);

    const visibleTargets = this.targets.filter(target => target.visible);

    const visibleGlass = this.windows
      .filter(windowItem => windowItem.mesh?.visible)
      .map(windowItem => windowItem.mesh);

    const hitboxes = this.enemies?.hitboxes || [];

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
      : origin.clone().add(direction.clone().multiplyScalar(wallT));

    this.drawBeam(muzzle, end, preset.pellets > 1 ? 0.03 : 0.06);

    if (!hit) {
      if (wallT < preset.range) {
        this.spawnParticles(end, 0xd9d9d9, 4, 1.5, 0.25);
      }
      return false;
    }

    const windowItem = this.windows.find(item => item.mesh === hit.object);

    if (windowItem) {
      windowItem.break();
      this.spawnShards(hit.point);
      glassSound();
      return false;
    }

    if (this.targets.includes(hit.object)) {
      hit.object.visible = false;
      this.hits++;
      this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
      hitSound();
      return true;
    }

    const data = hit.object.userData || {};

    if (data.enemy || data.zombie) {
      if (this.enemies?.applyHit) {
        this.enemies.applyHit(hit.object, preset.damage);
      }

      this.hits++;
      this.spawnParticles(hit.point, 0xffdd00, 8, 3, 0.4);
      hitSound();
      return true;
    }

    return false;
  }

  drawBeam(from, to, radius, color = 0xffdd00) {
    const THREE = this.THREE;
    const length = from.distanceTo(to);

    if (length < 0.01) return;

    const direction = to.clone().sub(from).normalize();
    const group = new THREE.Group();

    group.position.copy(from).add(to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction
    );

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, length, 6),
      new THREE.MeshBasicMaterial({
        color: BEAM_CORE,
        transparent: true,
        opacity: 1,
        depthTest: false
      })
    );

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.2, radius * 2.2, length, 6),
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

  spawnParticles(position, color, count, speed, life) {
    const material = this.particleMat(color);

    for (let i = 0; i < count; i++) {
      const mesh = new this.THREE.Mesh(this.particleGeo, material);

      mesh.position.copy(position);
      mesh.rotation.set(
        Math.random() * 3,
        Math.random() * 3,
        0
      );

      this.scene.add(mesh);

      const velocity = new this.THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.6,
        (Math.random() - 0.5) * speed
      );

      this.particles.push({
        mesh,
        vel: velocity,
        life,
        max: life
      });
    }
  }

  spawnShards(position) {
    this.spawnParticles(position, 0xcfeef7, 8, 3, 0.8);
  }

  updateModel() {
    this.model.visible = true;
    this.camera.updateMatrixWorld();

    const preset = this.preset;

    const reloadProgress = this.reloadT > 0
      ? 1 - this.reloadT / preset.reload
      : 0;

    const dip = Math.sin(reloadProgress * Math.PI) * 0.18;
    const swapDip = (this.swapT / 0.25) * 0.25;

    const bobX = Math.sin(this.bobT) * 0.012 * this.moveAmt;
    const bobY = Math.abs(Math.cos(this.bobT)) * 0.012 * this.moveAmt;

    const position = new this.THREE.Vector3(
      0.28 + bobX,
      -0.26 - bobY - dip - swapDip,
      -0.5 + this.pull
    );

    position.applyMatrix4(this.camera.matrixWorld);
    this.model.position.copy(position);

    const throwSwing = this.throwT > 0
      ? Math.sin((this.throwT / 0.3) * Math.PI) * 0.6
      : 0;

    const kickRotation = new this.THREE.Quaternion().setFromEuler(
      new this.THREE.Euler(this.kick - throwSwing, 0, 0)
    );

    this.model.quaternion
      .copy(this.camera.quaternion)
      .multiply(kickRotation);

    this.model.updateMatrixWorld(true);
  }

  update(dt) {
    if (!Number.isFinite(dt) || dt < 0) return;
    if (!this.preset) return;

    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.lastCam) {
      const speed = this.camera.position.distanceTo(this.lastCam) /
        Math.max(dt, 0.0001);

      const target = speed > 1.5 ? 1 : 0;

      this.moveAmt += (target - this.moveAmt) * Math.min(1, dt * 8);
      this.bobT += dt * 9 * this.moveAmt;
    }

    this.lastCam = this.camera.position.clone();

    this.swapT = Math.max(0, this.swapT - dt);
    this.throwT = Math.max(0, this.throwT - dt);

    // Somente armas automáticas disparam continuamente.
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
    if (this.flashT <= 0) this.flash.visible = false;

    this.updateModel();
    this.updateLabel();

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];

      effect.life -= dt;
      const alpha = Math.max(0, effect.life / effect.max);

      effect.core.material.opacity = alpha;
      effect.glow.material.opacity = 0.45 * alpha;

      if (effect.life <= 0) {
        this.scene.remove(effect.group);

        effect.group.children.forEach(mesh => {
          mesh.geometry.dispose();
          mesh.material.dispose();
        });

        this.effects.splice(i, 1);
      }
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const grenade = this.grenades[i];

      grenade.vel.y -= 18 * dt;
      grenade.mesh.position.addScaledVector(grenade.vel, dt);

      if (grenade.mesh.position.y < 0.15) {
        grenade.mesh.position.y = 0.15;
        grenade.vel.y *= -0.3;
        grenade.vel.x *= 0.5;
        grenade.vel.z *= 0.5;
      }

      grenade.mesh.rotation.x += dt * 8;
      grenade.fuse -= dt;

      if (grenade.fuse <= 0) {
        this.explodeAt(
          grenade.mesh.position.clone(),
          grenade.radius,
          grenade.damage
        );

        this.scene.remove(grenade.mesh);
        this.grenades.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];

      particle.life -= dt;
      particle.vel.y -= 14 * dt;
      particle.mesh.position.addScaledVector(particle.vel, dt);

      if (particle.life <= 0 || particle.mesh.position.y < 0) {
        this.scene.remove(particle.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
