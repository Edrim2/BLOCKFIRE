
export class Weapon {
  constructor(THREE, camera, scene, targets, windows = []) {
    this.THREE = THREE;
    this.camera = camera;
    this.scene = scene;
    this.targets = targets;
    this.windows = windows;
    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);
    this.cooldown = 0;
    this.fireRate = 0.25;
    this.hits = 0;
    this.effects = [];

    // Cacos de vidro: geometria e material compartilhados
    this.shards = [];
    this.shardGeo = new THREE.BoxGeometry(0.12, 0.12, 0.02);
    this.shardMat = new THREE.MeshBasicMaterial({
      color: 0xcfeef7,
      transparent: true,
      opacity: 0.7
    });
  }

  fire() {
    if (this.cooldown > 0) return false;
    this.cooldown = this.fireRate;

    this.raycaster.setFromCamera(this.center, this.camera);

    const direction = this.raycaster.ray.direction.clone();
    const start = this.camera.position.clone()
      .add(direction.clone().multiplyScalar(0.8));

    const visibleTargets = this.targets.filter(t => t.visible);
    const visibleGlass = this.windows
      .filter(w => w.mesh.visible)
      .map(w => w.mesh);

    const hits = this.raycaster.intersectObjects(
      [...visibleTargets, ...visibleGlass],
      false
    );

    const end = hits.length
      ? hits[0].point.clone()
      : start.clone().add(direction.clone().multiplyScalar(60));

    const distance = start.distanceTo(end);
    const geometry = new this.THREE.CylinderGeometry(0.07, 0.07, distance, 6);

    const material = new this.THREE.MeshBasicMaterial({
      color: 0xffdd00,
      depthTest: false,
      transparent: true,
      opacity: 1
    });

    const beam = new this.THREE.Mesh(geometry, material);
    const middle = start.clone().add(end).multiplyScalar(0.5);

    beam.position.copy(middle);
    beam.quaternion.setFromUnitVectors(
      new this.THREE.Vector3(0, 1, 0),
      end.clone().sub(start).normalize()
    );

    beam.renderOrder = 999;
    this.scene.add(beam);

    this.effects.push({ beam, life: 0.3 });

    if (hits.length) {
      const hit = hits[0].object;
      const win = this.windows.find(w => w.mesh === hit);

      // Janela: quebra, solta cacos e não conta como alvo
      if (win) {
        win.break();
        this.spawnShards(hits[0].point);
        return false;
      }

      hit.visible = false;
      this.hits++;
      return true;
    }

    return false;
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
