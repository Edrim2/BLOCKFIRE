
export class Zombies {
  constructor(THREE, scene, state, colliders = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.state = state;
    this.colliders = colliders;

    this.list = [];
    this.hitboxes = [];
    this.hitboxMap = new Map();

    this.spawnTimer = 0;
    this.maxZombies = 18;
    this.attackCooldown = 0;
    this.onPlayerDeath = null;

    this.geometry = {
      body: new THREE.BoxGeometry(0.65, 0.9, 0.4),
      head: new THREE.BoxGeometry(0.42, 0.42, 0.42),
      arm: new THREE.BoxGeometry(0.18, 0.7, 0.2),
      leg: new THREE.BoxGeometry(0.22, 0.65, 0.25)
    };

    this.materials = {
      body: new THREE.MeshLambertMaterial({ color: 0x526b48 }),
      head: new THREE.MeshLambertMaterial({ color: 0x8c9b68 }),
      dark: new THREE.MeshLambertMaterial({ color: 0x303a32 })
    };
  }

  createZombie(x, z) {
    const T = this.THREE;
    const group = new T.Group();

    const body = new T.Mesh(this.geometry.body, this.materials.body);
    body.position.y = 1.15;
    group.add(body);

    const head = new T.Mesh(this.geometry.head, this.materials.head);
    head.position.y = 1.85;
    group.add(head);

    const leftArm = new T.Mesh(this.geometry.arm, this.materials.body);
    leftArm.position.set(-0.42, 1.15, 0);
    group.add(leftArm);

    const rightArm = new T.Mesh(this.geometry.arm, this.materials.body);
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
      x,
      z,
      hp: 100,
      alive: true,
      speed: 1.5 + Math.random() * 0.6,
      attackTimer: Math.random(),
      phase: Math.random() * Math.PI * 2,
      legs: [leftLeg, rightLeg],
      arms: [leftArm, rightArm],
      bodyHitbox: body,
      headHitbox: head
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
    for (const [x, z] of points) {
      if (this.list.length >= this.maxZombies) break;
      this.createZombie(x, z);
    }
  }

  spawnNearPlayer(position) {
    if (this.list.filter(z => z.alive).length >= this.maxZombies) return;

    const angle = Math.random() * Math.PI * 2;
    const distance = 24 + Math.random() * 15;

    const x = position.x + Math.cos(angle) * distance;
    const z = position.z + Math.sin(angle) * distance;

    this.createZombie(x, z);
  }

  applyHit(object, damage) {
    const zombie = this.hitboxMap.get(object);
    if (!zombie || !zombie.alive) return;

    const multiplier = object === zombie.headHitbox ? 2 : 1;
    zombie.hp -= damage * multiplier;

    if (zombie.hp <= 0) {
      this.kill(zombie);
    }
  }

  kill(zombie) {
    if (!zombie.alive) return;

    zombie.alive = false;
    this.scene.remove(zombie.group);

    this.hitboxes = this.hitboxes.filter(
      hitbox => this.hitboxMap.get(hitbox) !== zombie
    );

    this.hitboxMap.delete(zombie.bodyHitbox);
    this.hitboxMap.delete(zombie.headHitbox);

    this.state.kills++;
  }

  damageArea(x, z, radius, damage) {
    for (const zombie of this.list) {
      if (!zombie.alive) continue;

      const distance = Math.hypot(
        zombie.group.position.x - x,
        zombie.group.position.z - z
      );

      if (distance <= radius) {
        this.applyHit(zombie.bodyHitbox, damage * (1 - distance / radius));
      }
    }
  }

  collides(x, z) {
    const radius = 0.45;

    return this.colliders.some(c =>
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    );
  }

  update(dt, playerPosition) {
    if (this.state.hp <= 0) return;

    this.spawnTimer -= dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    if (this.spawnTimer <= 0) {
      this.spawnNearPlayer(playerPosition);
      this.spawnTimer = 9 + Math.random() * 5;
    }

    for (const zombie of this.list) {
      if (!zombie.alive) continue;

      const position = zombie.group.position;
      const dx = playerPosition.x - position.x;
      const dz = playerPosition.z - position.z;
      const distance = Math.hypot(dx, dz);

      if (distance > 1.5) {
        const nx = dx / (distance || 1);
        const nz = dz / (distance || 1);

        const step = zombie.speed * dt;
        const nextX = position.x + nx * step;
        const nextZ = position.z + nz * step;

        if (!this.collides(nextX, position.z)) {
          position.x = nextX;
        }

        if (!this.collides(position.x, nextZ)) {
          position.z = nextZ;
        }

        zombie.group.rotation.y = Math.atan2(dx, dz);

        zombie.phase += dt * 7;
        zombie.legs[0].rotation.x = Math.sin(zombie.phase) * 0.55;
        zombie.legs[1].rotation.x = -Math.sin(zombie.phase) * 0.55;
        zombie.arms[0].rotation.x = -0.7 + Math.sin(zombie.phase) * 0.2;
        zombie.arms[1].rotation.x = -0.7 - Math.sin(zombie.phase) * 0.2;
      } else if (this.attackCooldown <= 0) {
        this.state.hp = Math.max(0, this.state.hp - 8);
        this.attackCooldown = 0.9;

        if (this.state.hp <= 0) {
          this.onPlayerDeath?.();
          return;
        }
      }
    }

    this.list = this.list.filter(z => z.alive);
  }
}
