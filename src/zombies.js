
// Tipos de zumbi (Zumbis 2.0): normais nascem da horda; corredores são
// rápidos e frágeis; tanques aguentam muito; o CHEFÃO vem a cada 5 ondas.
export const ZOMBIE_TYPES = {
  normal: { hp: 55, speed: 2.4, dmg: 8, scale: 1 },
  runner: { hp: 30, speed: 4.3, dmg: 6, scale: 0.9 },
  tank: { hp: 220, speed: 1.7, dmg: 18, scale: 1.5 },
  boss: { hp: 800, speed: 2.5, dmg: 28, scale: 2.1 }
};

// Composição de uma onda: cresce com o número, com teto; chefão a cada 5.
export function waveComposition(wave) {
  const w = Math.max(1, Math.floor(Number(wave) || 1));
  const total = Math.min(6 + w * 3, 42);
  const runners = Math.floor(total * (w >= 2 ? 0.35 : 0.15));
  const tanks = w >= 3 ? Math.floor(w / 3) : 0;
  const boss = w % 5 === 0 ? 1 : 0;
  const normals = Math.max(0, total - runners - tanks - boss);
  return { total, normals, runners, tanks, boss };
}

export class Zombies {
  constructor(THREE, scene, state, colliders = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.state = state;
    this.colliders = colliders;

    this.list = [];
    this.hitboxes = [];
    this.hitboxMap = new Map();

    this.spawnTimer = 5;
    this.maxZombies = 18;
    this.attackCooldown = 0;
    this.onPlayerDeath = null;
    this.onWave = null;
    this.onBossDeath = null;
    this.wave = 1;
    this._waveQueue = [];
    this._waveRunning = false;

    this.geometry = {
      body: new THREE.BoxGeometry(0.65, 0.9, 0.4),
      head: new THREE.BoxGeometry(0.42, 0.42, 0.42),
      arm: new THREE.BoxGeometry(0.18, 0.7, 0.2),
      leg: new THREE.BoxGeometry(0.22, 0.65, 0.25)
    };

    this.materials = {
      body: new THREE.MeshLambertMaterial({ color: 0x526b48 }),
      head: new THREE.MeshLambertMaterial({ color: 0x8c9b68 }),
      dark: new THREE.MeshLambertMaterial({ color: 0x303a32 }),
      runner: new THREE.MeshLambertMaterial({ color: 0x7fae56 }),
      tank: new THREE.MeshLambertMaterial({ color: 0x3f4a3a }),
      boss: new THREE.MeshLambertMaterial({ color: 0x6e2b2b })
    };
  }

  createZombie(x, z, type = 'normal') {
    const T = this.THREE;
    const def = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.normal;
    const bodyMat = type === 'boss' ? this.materials.boss
      : type === 'tank' ? this.materials.tank
      : type === 'runner' ? this.materials.runner
      : this.materials.body;
    const group = new T.Group();
    group.scale.setScalar(def.scale);

    const body = new T.Mesh(this.geometry.body, bodyMat);
    body.position.y = 1.15;
    group.add(body);

    const head = new T.Mesh(this.geometry.head, this.materials.head);
    head.position.y = 1.85;
    group.add(head);

    const leftArm = new T.Mesh(this.geometry.arm, bodyMat);
    leftArm.position.set(-0.42, 1.15, 0);
    group.add(leftArm);

    const rightArm = new T.Mesh(this.geometry.arm, bodyMat);
    rightArm.position.set(0.42, 1.15, 0);
    group.add(rightArm);

    const leftLeg = new T.Mesh(this.geometry.leg, this.materials.dark);
    leftLeg.position.set(-0.17, 0.45, 0);
    group.add(leftLeg);

    const rightLeg = new T.Mesh(this.geometry.leg, this.materials.dark);
    rightLeg.position.set(0.17, 0.45, 0);
    group.add(rightLeg);

    group.position.set(x, 0, z);
    this.scene.add(group);

    const zombie = {
      group,
      hp: def.hp,
      alive: true,
      type,
      dmg: def.dmg,
      speed: def.speed * (1 + Math.min(0.4, (this.wave - 1) * 0.03)) * (0.9 + Math.random() * 0.2),
      phase: Math.random() * Math.PI * 2,
      attackTimer: 0,
      legs: [leftLeg, rightLeg],
      arms: [leftArm, rightArm],
      bodyHitbox: body,
      headHitbox: head,
      stuckTime: 0,
      wanderAngle: Math.random() * Math.PI * 2
    };

    body.userData.zombie = zombie;
    head.userData.zombie = zombie;

    this.hitboxes.push(body, head);
    this.hitboxMap.set(body, zombie);
    this.hitboxMap.set(head, zombie);
    this.list.push(zombie);

    return zombie;
  }

  spawnAll(points = []) {
    this.clear();

    for (const point of points) {
      if (this.list.length >= this.maxZombies) break;

      const x = Array.isArray(point) ? point[0] : point.x;
      const z = Array.isArray(point) ? point[1] : point.z;

      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;

      if (this.collides(x, z, 0.55)) continue;

      this.createZombie(x, z);
    }

    this.spawnTimer = 8;
    this._waveRunning = true;
  }

  // Começa a onda atual: fila com chefão/tanques na frente e o resto misturado
  _startWave() {
    const comp = waveComposition(this.wave);
    const rest = [
      ...Array(comp.runners).fill('runner'),
      ...Array(comp.normals).fill('normal')
    ];
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    this._waveQueue = [
      ...Array(comp.boss).fill('boss'),
      ...Array(comp.tanks).fill('tank'),
      ...rest
    ];
    this.spawnTimer = 0.5;
    this.onWave?.(this.wave);
  }

  spawnNearPlayer(position, type = 'normal') {
    const aliveCount = this.list.filter(z => z.alive).length;
    if (aliveCount >= this.maxZombies) return;

    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 22 + Math.random() * 15;

      const x = position.x + Math.cos(angle) * distance;
      const z = position.z + Math.sin(angle) * distance;

      if (Math.abs(x) > 185 || Math.abs(z) > 185) continue;
      if (this.collides(x, z, 0.55)) continue;

      this.createZombie(x, z, type);
      return;
    }
  }

  applyHit(object, damage) {
    const zombie = this.hitboxMap.get(object);

    if (!zombie || !zombie.alive) return false;

    const multiplier = object === zombie.headHitbox ? 2 : 1;
    zombie.hp -= damage * multiplier;

    if (zombie.hp <= 0) {
      this.kill(zombie);
      return true;
    }
    return false;
  }

  kill(zombie) {
    if (!zombie || !zombie.alive) return;

    zombie.alive = false;
    if (zombie.type === 'boss') this.onBossDeath?.(zombie);
    this.scene.remove(zombie.group);

    this.hitboxes = this.hitboxes.filter(
      hitbox => this.hitboxMap.get(hitbox) !== zombie
    );

    this.hitboxMap.delete(zombie.bodyHitbox);
    this.hitboxMap.delete(zombie.headHitbox);

    this.state.kills = (this.state.kills || 0) + 1;
  }

  damageArea(x, z, radius, damage) {
    for (const zombie of this.list) {
      if (!zombie.alive) continue;

      const distance = Math.hypot(
        zombie.group.position.x - x,
        zombie.group.position.z - z
      );

      if (distance <= radius) {
        const amount = damage * (1 - distance / radius);

        this.applyHit(
          zombie.bodyHitbox,
          Math.max(0, amount)
        );
      }
    }
  }

  collides(x, z, radius = 0.4) {
    return this.colliders.some(c =>
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    );
  }

  canMove(x, z) {
    if (Math.abs(x) > 195 || Math.abs(z) > 195) return false;
    return !this.collides(x, z, 0.4);
  }

  findMovement(position, direction, step) {
    const angles = [
      0,
      Math.PI / 4,
      -Math.PI / 4,
      Math.PI / 2,
      -Math.PI / 2,
      Math.PI * 3 / 4,
      -Math.PI * 3 / 4,
      Math.PI
    ];

    let best = null;
    let bestScore = Infinity;

    for (const angle of angles) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const dx = direction.x * cos - direction.z * sin;
      const dz = direction.x * sin + direction.z * cos;

      const nextX = position.x + dx * step;
      const nextZ = position.z + dz * step;

      if (!this.canMove(nextX, position.z)) continue;
      if (!this.canMove(position.x, nextZ)) continue;
      if (!this.canMove(nextX, nextZ)) continue;

      const distance = Math.hypot(
        position.targetX - nextX,
        position.targetZ - nextZ
      );

      const progress = (
        dx * direction.x + dz * direction.z
      );

      const score = distance - progress * 0.35;

      if (score < bestScore) {
        bestScore = score;
        best = { x: dx, z: dz };
      }
    }

    return best;
  }

  moveZombie(zombie, playerPosition, dt) {
    const position = zombie.group.position;

    const dx = playerPosition.x - position.x;
    const dz = playerPosition.z - position.z;
    const distance = Math.hypot(dx, dz);

    if (distance <= 1.5) return distance;

    const direction = {
      x: dx / (distance || 1),
      z: dz / (distance || 1)
    };

    const step = Math.min(zombie.speed * dt, 0.08);

    const target = {
      x: position.x,
      z: position.z,
      targetX: playerPosition.x,
      targetZ: playerPosition.z
    };

    let movement = this.findMovement(target, direction, step);

    if (!movement) {
      zombie.stuckTime += dt;

      // Tenta sair de obstáculos mudando o ângulo de aproximação.
      zombie.wanderAngle += dt * 2.5;

      const alternate = [
        zombie.wanderAngle,
        zombie.wanderAngle + Math.PI / 2,
        zombie.wanderAngle - Math.PI / 2,
        zombie.wanderAngle + Math.PI
      ];

      for (const angle of alternate) {
        const nx = Math.cos(angle);
        const nz = Math.sin(angle);

        const nextX = position.x + nx * step;
        const nextZ = position.z + nz * step;

        if (
          this.canMove(nextX, position.z) &&
          this.canMove(position.x, nextZ) &&
          this.canMove(nextX, nextZ)
        ) {
          movement = { x: nx, z: nz };
          break;
        }
      }
    } else {
      zombie.stuckTime = 0;
    }

    if (movement) {
      position.x += movement.x * step;
      position.z += movement.z * step;

      zombie.group.rotation.y = Math.atan2(
        movement.x,
        movement.z
      );

      zombie.phase += dt * 7;

      zombie.legs[0].rotation.x = Math.sin(zombie.phase) * 0.55;
      zombie.legs[1].rotation.x = -Math.sin(zombie.phase) * 0.55;

      zombie.arms[0].rotation.x =
        -0.7 + Math.sin(zombie.phase) * 0.2;

      zombie.arms[1].rotation.x =
        -0.7 - Math.sin(zombie.phase) * 0.2;
    }

    return distance;
  }

  update(dt, playerPosition) {
    if (!playerPosition || this.state.hp <= 0) return;

    this.attackCooldown = Math.max(
      0,
      this.attackCooldown - dt
    );

    // Ondas: acabou a fila e a horda atual -> próxima onda (com aviso)
    const aliveNow = this.list.filter(z => z.alive).length;
    if (this._waveRunning && this._waveQueue.length === 0 && aliveNow === 0) {
      this.wave += 1;
      this._startWave();
    }
    this.spawnTimer -= dt;
    if (this._waveQueue.length && this.spawnTimer <= 0 && aliveNow < this.maxZombies) {
      const type = this._waveQueue.shift();
      this.spawnNearPlayer(playerPosition, type);
      this.spawnTimer = 0.7;
    }

    let playerAttacked = false;
    let attacker = null;

    for (const zombie of this.list) {
      if (!zombie.alive) continue;

      const distance = this.moveZombie(
        zombie,
        playerPosition,
        dt
      );

      if (distance <= 1.5) {
        playerAttacked = true;
        if (!attacker) attacker = zombie;
      }
    }

    if (playerAttacked && this.attackCooldown <= 0) {
      this.state.hp = Math.max(0, this.state.hp - (attacker?.dmg || 8));
      this.attackCooldown = 0.9;

      if (this.state.hp <= 0) {
        this.onPlayerDeath?.();
      }
    }

    this.list = this.list.filter(zombie => zombie.alive);
  }

  clear() {
    for (const zombie of this.list) {
      this.scene.remove(zombie.group);
    }

    this.list = [];
    this.hitboxes = [];
    this.hitboxMap.clear();

    this.spawnTimer = 8;
    this.attackCooldown = 0;
    this.wave = 1;
    this._waveQueue = [];
    this._waveRunning = false;
  }
}
