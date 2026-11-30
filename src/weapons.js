
let audioCtx = null;
let noiseBuffer = null;
let masterGain = null;
let masterVol = 0.8;

// Volume geral dos efeitos, de 0 a 1
export function setVolume(v) {
  masterVol = v;
  if (masterGain) masterGain.gain.value = v;
}

// Cria o contexto de áudio na primeira vez (já existe um toque ou clique nesse ponto)
function ac() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = masterVol;
    masterGain.connect(audioCtx.destination);
    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

const now = () => ac().currentTime;

// Ruído com filtro e envelope de volume
function noise(t, dur, { type = 'bandpass', freq = 1000, q = 1, gain = 0.5 }) {
  const ctx = ac();
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filter).connect(g).connect(masterGain);
  src.start(t, Math.random() * 0.3);
  src.stop(t + dur);
}

// Tom que cai de uma frequência para outra (graves de tiro, bipes de acerto)
function tone(t, dur, { freq = 100, endFreq = 40, gain = 0.5, type = 'sine' }) {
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

// Sons de cada arma
function pistolSound() {
  const t = now();
  noise(t, 0.12, { type: 'bandpass', freq: 2200, q: 1.2, gain: 0.6 });
  tone(t, 0.1, { freq: 300, endFreq: 120, gain: 0.25 });
}

function rifleSound() {
  const t = now();
  noise(t, 0.09, { type: 'highpass', freq: 1500, q: 0.7, gain: 0.7 });
  tone(t, 0.18, { freq: 180, endFreq: 60, gain: 0.4 });
}

function shotgunSound() {
  const t = now();
  noise(t, 0.4, { type: 'lowpass', freq: 900, q: 0.7, gain: 0.9 });
  tone(t, 0.45, { freq: 120, endFreq: 35, gain: 0.7 });
  // Bomba: clique da espingarda depois do tiro
  noise(t + 0.35, 0.05, { type: 'highpass', freq: 3000, q: 0.5, gain: 0.3 });
}

function emptySound() {
  noise(now(), 0.03, { type: 'highpass', freq: 3000, q: 0.5, gain: 0.25 });
}

function hitSound() {
  tone(now(), 0.12, { freq: 900, endFreq: 600, gain: 0.2, type: 'triangle' });
}

function glassSound() {
  const t = now();
  noise(t, 0.5, { type: 'highpass', freq: 4000, q: 0.5, gain: 0.35 });
  tone(t, 0.15, { freq: 2400, endFreq: 1800, gain: 0.08, type: 'triangle' });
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
    sound: shotgunSound }
];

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

    // Munição de cada arma guardada separadamente
    this.state = PRESETS.map(p => ({ ammo: p.mag, reloadT: 0 }));
    this.ammo = 0;
    this.reloadT = 0;

    // Cacos de vidro: geometria e material compartilhados
    this.shards = [];
    this.shardGeo = new THREE.BoxGeometry(0.12, 0.12, 0.02);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xcfeef7,
      transparent: true,
      opacity: 0.7
    });

    // Modelo da arma, preso na frente da câmera
    this.gunBox = new THREE.BoxGeometry(1, 1, 1);
    this.gunMats = new Map();
    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe27a,
      depthTest: false
    });
    this.model = new THREE.Group();
    this.model.visible = false;
    scene.add(this.model);

    this.buildLabel();
    this.select(0);

    // Teclas: 1, 2, 3 trocam; R recarrega
    window.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= PRESETS.length) this.select(n - 1);
      if (e.key === 'r' || e.key === 'R') this.startReload();
    });

    // Botão de tiro e toque na tela: segurar atira em armas automáticas
    const down = () => { this.trigger = true; };
    const up = () => { this.trigger = false; };
    document.querySelector('#fire')?.addEventListener('pointerdown', down);
    document.querySelector('#game')?.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  // Nome da arma e munição aparecem no HUD (#weapon). Se o elemento não existir,
  // cria um no canto superior direito.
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
    }
  }

  gunMat(color) {
    if (!this.gunMats.has(color)) {
      this.gunMats.set(
        color,
        new this.THREE.MeshLambertMaterial({ color, depthTest: false })
      );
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

    // Corpo, cano, empunhadura e mira. O cano aponta para -Z.
    this.gunPart(p.body, 0, 0, -0.2, 0.12, 0.14, 0.5);
    this.gunPart(0x1f2226, 0, 0.02, -0.45 - p.barrel / 2, 0.06, 0.06, p.barrel);
    this.gunPart(0x1b1d20, 0, -0.14, 0.02, 0.08, 0.16, 0.1);
    this.gunPart(0xdddddd, 0, 0.1, -0.35, 0.03, 0.03, 0.05);

    // Ponta do cano: origem dos tiros e lugar do flash
    this.muzzle = new this.THREE.Object3D();
    this.muzzle.position.set(0, 0.02, -(0.45 + p.barrel));
    this.model.add(this.muzzle);

    this.flash = new this.THREE.Mesh(this.gunBox, this.flashMat);
    this.flash.scale.set(0.16, 0.16, 0.16);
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
    this.cooldown = 0;
    this.updateLabel();
  }

  startReload() {
    const p = this.preset;
    if (this.reloadT > 0 || this.ammo === p.mag) return;
    this.reloadT = p.reload;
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
    this.flashT = 0.05;
    p.sound();

    if (this.ammo === 0) this.startReload();
    this.updateLabel();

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

  // Um raio: acerta janela (quebra) ou alvo (cai). Retorna true se acertou alvo.
  shootRay(origin, dir, muzzle, p) {
    this.raycaster.set(origin, dir);
    this.raycaster.far = p.range;

    const visibleTargets = this.targets.filter(t => t.visible);
    const visibleGlass = this.windows
      .filter(w => w.mesh.visible)
      .map(w => w.mesh);

    const hits = this.raycaster.intersectObjects(
      [...visibleTargets, ...visibleGlass, ...(this.enemies ? this.enemies.hitboxes : [])],
      false
    );
    const hit = hits.length ? hits[0] : null;

    const end = hit
      ? hit.point.clone()
      : origin.clone().add(dir.clone().multiplyScalar(p.range));

    this.drawBeam(muzzle, end, p.pellets > 1 ? 0.03 : 0.07);

    if (!hit) return false;

    if (hit.object.userData.enemy) {
      this.enemies.applyHit(hit.object, p.damage);
      hitSound();
      return false;
    }

    const win = this.windows.find(w => w.mesh === hit.object);
    if (win) {
      win.break();
      this.spawnShards(hit.point);
      glassSound();
      return false;
    }

    hit.object.visible = false;
    this.hits++;
    hitSound();
    return true;
  }

  drawBeam(from, to, radius) {
    const len = from.distanceTo(to);
    if (len < 0.01) return;

    const geometry = new this.THREE.CylinderGeometry(radius, radius, len, 6);
    const material = new this.THREE.MeshBasicMaterial({
      color: 0xffdd00,
      depthTest: false,
      transparent: true,
      opacity: 1
    });

    const beam = new this.THREE.Mesh(geometry, material);
    beam.position.copy(from).add(to).multiplyScalar(0.5);
    beam.quaternion.setFromUnitVectors(
      new this.THREE.Vector3(0, 1, 0),
      to.clone().sub(from).normalize()
    );

    beam.renderOrder = 998;
    this.scene.add(beam);
    this.effects.push({ beam, life: 0.3 });
  }

  // Modelo acompanha a câmera, com recuo aplicado
  updateModel() {
    this.model.visible = true;
    this.camera.updateMatrixWorld();

    const base = new this.THREE.Vector3(0.28, -0.26, -0.5 + this.pull);
    base.applyMatrix4(this.camera.matrixWorld);
    this.model.position.copy(base);

    const kickQ = new this.THREE.Quaternion().setFromEuler(
      new this.THREE.Euler(this.kick, 0, 0)
    );
    this.model.quaternion.copy(this.camera.quaternion).multiply(kickQ);
    this.model.updateMatrixWorld(true);
  }

  spawnShards(point) {
    for (let i = 0; i < 8; i++) {
      const mesh = new this.THREE.Mesh(this.shardGeo, this.shardMat);
      mesh.position.copy(point);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.scene.add(mesh);

      const vel = new this.THREE.Vector3(
        (Math.random() - 0.5) * 3,
        Math.random() * 1.5,
        (Math.random() - 0.5) * 3
      );

      this.shards.push({ mesh, vel, life: 0.8 });
    }
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Arma automática: atira enquanto o botão estiver segurado
    if (this.trigger && this.preset.auto) this.fire();

    // Recarga termina e enche o pente
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        this.ammo = this.preset.mag;
      }
    }

    // Recuo e puxada voltam ao normal
    this.kick *= Math.max(0, 1 - dt * 14);
    this.pull *= Math.max(0, 1 - dt * 14);

    this.flashT -= dt;
    if (this.flashT <= 0) this.flash.visible = false;

    this.updateModel();
    this.updateLabel();

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      effect.life -= dt;
      effect.beam.material.opacity = Math.max(0, effect.life / 0.3);

      if (effect.life <= 0) {
        this.scene.remove(effect.beam);
        effect.beam.geometry.dispose();
        effect.beam.material.dispose();
        this.effects.splice(i, 1);
      }
    }

    // Cacos caem com gravidade e somem ao tocar o chão ou acabar o tempo
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);

      if (s.life <= 0 || s.mesh.position.y < 0) {
        this.scene.remove(s.mesh);
        this.shards.splice(i, 1);
      }
    }
  }
}
