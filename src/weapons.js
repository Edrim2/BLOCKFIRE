
let audioCtx = null;
let masterGain = null;
let masterVol = 0.8;

export function setVolume(v) {
  masterVol = Math.max(0, Math.min(1, Number(v) || 0));
  if (masterGain) masterGain.gain.value = masterVol;
}

function audio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;

      audioCtx = new AC();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = masterVol;
      masterGain.connect(audioCtx.destination);
    }

    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function sound(freq = 180, duration = 0.12, volume = 0.12, type = 'square') {
  const ctx = audio();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, freq * 0.35),
    ctx.currentTime + duration
  );

  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    ctx.currentTime + duration
  );

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start();
  osc.stop(ctx.currentTime + duration);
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
    reserve: 48,
    reload: 1,
    recoil: 0.10,
    pull: 0.03,
    barrel: 0.45,
    body: 0x2f3338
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
    reserve: 120,
    reload: 1.8,
    recoil: 0.05,
    pull: 0.02,
    barrel: 0.8,
    body: 0x3d4a2f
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
    reserve: 36,
    reload: 1.6,
    recoil: 0.2,
    pull: 0.06,
    barrel: 0.65,
    body: 0x6b4a2e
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
    reserve: 9,
    reload: 3,
    recoil: 0,
    pull: 0,
    barrel: 0.2,
    body: 0x4f5b3a,
    fuse: 1.4,
    speed: 16
  },
  {
    name: 'SUBMETRALHADORA',
    damage: 16,
    auto: true,
    fireRate: 0.07,
    pellets: 1,
    spread: 0.02,
    range: 60,
    mag: 30,
    reserve: 120,
    reload: 1.5,
    recoil: 0.04,
    pull: 0.015,
    barrel: 0.5,
    body: 0x2a2f36
  },
  {
    name: 'SNIPER',
    damage: 100,
    auto: false,
    fireRate: 1.4,
    pellets: 1,
    spread: 0.001,
    range: 150,
    mag: 5,
    reserve: 25,
    reload: 2.4,
    recoil: 0.28,
    pull: 0.08,
    barrel: 1.1,
    body: 0x333c43
  }
];

export class Weapon {
  constructor(THREE, camera, scene, targets, windows, enemies) {
    this.THREE = THREE;
    this.camera = camera;
    this.scene = scene;
    this.targets = targets || [];
    this.windows = windows || [];
    this.enemies = enemies;

    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 150;

    this.index = 0;
    this.preset = PRESETS[0];

    this.state = PRESETS.map(p => ({
      ammo: p.mag,
      reserve: p.reserve,
      reloadT: 0,
      cooldown: 0
    }));

    this.ammo = this.preset.mag;
    this.reloadT = 0;
    this.cooldown = 0;
    this.hits = 0;
    this.onExplode = null;

    this.projectiles = [];
    this.effects = [];

    this.recoil = 0;
    this.triggerHeld = false;

    this.weaponGroup = new THREE.Group();
    this.createWeaponModel();
    this.scene.add(this.weaponGroup);

    this.ammoEl = document.querySelector('#ammo');
    this.weaponEl = document.querySelector('#weapon');

    this.slots = [...document.querySelectorAll('[data-slot]')];

    this.slots.forEach(button => {
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.select(Number(button.dataset.slot));
      });
    });

    window.addEventListener('keydown', e => {
      if (e.repeat) return;

      const n = Number(e.key);
      if (n >= 1 && n <= 6) {
        this.select(n - 1);
      }

      if (e.code === 'KeyR') this.startReload();
    });

    window.addEventListener('pointerup', () => {
      this.triggerHeld = false;
    });

    this.updateHud();
  }

  createWeaponModel() {
    const T = this.THREE;

    const material = new T.MeshLambertMaterial({
      color: this.preset.body
    });

    const geometry = new T.BoxGeometry(0.18, 0.16, 0.65);

    this.weaponMesh = new T.Mesh(geometry, material);

    this.weaponGroup.add(this.weaponMesh);

    this.weaponGroup.position.set(0.32, -0.28, -0.65);
  }

  updateWeaponModel() {
    const T = this.THREE;

    this.weaponMesh.material.color.setHex(this.preset.body);

    const scale = this.preset.barrel;

    this.weaponMesh.scale.set(
      1,
      1,
      0.65 + scale * 0.35
    );

    this.weaponGroup.visible = true;
  }

  select(index) {
    if (!Number.isInteger(index)) return;
    if (index < 0 || index >= PRESETS.length) return;
    if (this.index === index) return;

    this.index = index;
    this.preset = PRESETS[index];

    this.ammo = this.state[index].ammo;
    this.reloadT = this.state[index].reloadT;
    this.cooldown = this.state[index].cooldown;

    this.updateWeaponModel();
    this.updateHud();

    sound(600, 0.045, 0.06, 'sine');
  }

  syncState() {
    const s = this.state[this.index];

    s.ammo = this.ammo;
    s.reloadT = this.reloadT;
    s.cooldown = this.cooldown;
  }

  updateHud() {
    if (this.ammoEl) {
      this.ammoEl.textContent = `${this.ammo}/${this.preset.mag}`;
    }

    if (this.weaponEl) {
      this.weaponEl.textContent = this.preset.name;
    }

    this.slots.forEach((button, i) => {
      button.classList.toggle('on', i === this.index);
    });
  }

  startReload() {
    if (this.reloadT > 0) return;
    if (this.ammo >= this.preset.mag) return;

    const s = this.state[this.index];

    if (s.reserve <= 0) return;

    this.reloadT = this.preset.reload;
    this.syncState();

    sound(220, 0.08, 0.08);
  }

  finishReload() {
    const s = this.state[this.index];

    const needed = this.preset.mag - this.ammo;
    const amount = Math.min(needed, s.reserve);

    this.ammo += amount;
    s.reserve -= amount;

    this.reloadT = 0;
    this.syncState();
    this.updateHud();

    sound(480, 0.09, 0.08, 'sine');
  }

  fire() {
    if (this.reloadT > 0) return false;
    if (this.cooldown > 0) return false;

    if (this.ammo <= 0) {
      this.startReload();
      sound(130, 0.05, 0.05);
      return false;
    }

    this.ammo--;
    this.cooldown = this.preset.fireRate;

    this.syncState();
    this.updateHud();

    this.recoil = Math.min(1, this.recoil + this.preset.recoil);

    if (this.preset.throwable) {
      this.throwGrenade();
    } else {
      this.shootPellets();
      sound(
        this.index === 5 ? 110 : 180,
        this.index === 2 ? 0.2 : 0.09,
        0.12
      );
    }

    return true;
  }

  shootPellets() {
    const T = this.THREE;
    const direction = new T.Vector3();

    this.camera.getWorldDirection(direction);

    for (let i = 0; i < this.preset.pellets; i++) {
      const spread = this.preset.spread;

      const dir = direction.clone();

      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;

      dir.normalize();

      this.raycaster.set(this.camera.position, dir);
      this.raycaster.far = this.preset.range;

      const objects = [];

      for (const enemy of this.enemies?.list || []) {
        if (!enemy.alive || enemy.dead) continue;

        if (enemy.hitboxes?.length) {
          objects.push(...enemy.hitboxes);
        } else if (enemy.group) {
          objects.push(enemy.group);
        }
      }

      objects.push(...this.targets);

      const hits = this.raycaster.intersectObjects(objects, true);

      if (!hits.length) continue;

      const hit = hits[0];
      const object = hit.object;

      const enemy = object.userData?.enemy;

      if (enemy && this.enemies?.applyHit) {
        const killed = this.enemies.applyHit(
          object,
          this.preset.damage
        );

        if (killed) {
          // O contador oficial de eliminações pertence ao sistema de inimigos.
        }

        this.hits++;
        continue;
      }

      const target = this.targets.find(t =>
        t === object || t === object.parent
      );

      if (target && target.visible) {
        target.visible = false;
        this.hits++;
        continue;
      }

      if (object.userData?.enemy) {
        this.enemies?.applyHit?.(
          object,
          this.preset.damage
        );
        this.hits++;
      }
    }

    this.breakWindows();
  }

  breakWindows() {
    if (!this.windows.length) return;

    const direction = new this.THREE.Vector3();
    this.camera.getWorldDirection(direction);

    this.raycaster.set(this.camera.position, direction);
    this.raycaster.far = this.preset.range;

    for (const window of this.windows) {
      if (!window.mesh?.visible) continue;

      const hits = this.raycaster.intersectObject(
        window.mesh,
        true
      );

      if (hits.length) {
        window.break?.();
      }
    }
  }

  throwGrenade() {
    const T = this.THREE;

    const geometry = new T.SphereGeometry(0.13, 8, 6);
    const material = new T.MeshLambertMaterial({
      color: 0x4f5b3a
    });

    const mesh = new T.Mesh(geometry, material);

    const direction = new T.Vector3();
    this.camera.getWorldDirection(direction);

    mesh.position.copy(this.camera.position);
    mesh.position.addScaledVector(direction, 0.8);

    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      velocity: direction.multiplyScalar(this.preset.speed),
      fuse: this.preset.fuse,
      radius: this.preset.radius,
      damage: this.preset.damage,
      gravity: 12
    });

    sound(260, 0.12, 0.1);
  }

  explode(projectile) {
    const position = projectile.mesh.position;

    this.scene.remove(projectile.mesh);

    projectile.mesh.geometry.dispose();
    projectile.mesh.material.dispose();

    this.createExplosionEffect(position);

    this.onExplode?.(
      position.x,
      position.z,
      projectile.radius,
      projectile.damage
    );

    sound(65, 0.7, 0.2, 'sawtooth');
  }

  createExplosionEffect(position) {
    const T = this.THREE;

    const geometry = new T.SphereGeometry(1, 8, 8);

    const material = new T.MeshBasicMaterial({
      color: 0xffa43a,
      transparent: true,
      opacity: 0.65
    });

    const mesh = new T.Mesh(geometry, material);
    mesh.position.copy(position);

    this.scene.add(mesh);

    this.effects.push({
      mesh,
      life: 0.35,
      maxLife: 0.35
    });
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      p.fuse -= dt;
      p.velocity.y -= p.gravity * dt;

      p.mesh.position.addScaledVector(p.velocity, dt);

      if (p.mesh.position.y < 0.15) {
        p.mesh.position.y = 0.15;
        p.velocity.y *= -0.35;
        p.velocity.x *= 0.65;
        p.velocity.z *= 0.65;
      }

      if (p.fuse <= 0) {
        this.explode(p);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];

      effect.life -= dt;

      const progress = 1 - effect.life / effect.maxLife;

      effect.mesh.scale.setScalar(1 + progress * 5);
      effect.mesh.material.opacity = Math.max(
        0,
        0.65 * (1 - progress)
      );

      if (effect.life <= 0) {
        this.scene.remove(effect.mesh);
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();

        this.effects.splice(i, 1);
      }
    }
  }

  update(dt) {
    dt = Math.min(dt, 0.05);

    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloadT > 0) {
      this.reloadT -= dt;

      if (this.reloadT <= 0) {
        this.finishReload();
      }
    }

    this.recoil = Math.max(0, this.recoil - dt * 2.5);

    this.updateProjectiles(dt);
    this.updateEffects(dt);

    this.weaponGroup.position.y =
      -0.28 + this.recoil * 0.08;

    this.syncState();
  }
}
