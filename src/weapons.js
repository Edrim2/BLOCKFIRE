
export class Weapon {
  constructor(THREE, camera, scene, targets) {
    this.THREE = THREE;
    this.camera = camera;
    this.scene = scene;
    this.targets = targets;
    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0);
    this.cooldown = 0;
    this.fireRate = 0.25;
    this.hits = 0;
    this.effects = [];
  }

  fire() {
    if (this.cooldown > 0) return false;
    this.cooldown = this.fireRate;

    this.raycaster.setFromCamera(this.center, this.camera);

    const direction = this.raycaster.ray.direction.clone();
    const start = this.camera.position.clone()
      .add(direction.clone().multiplyScalar(0.8));

    const visibleTargets = this.targets.filter(t => t.visible);
    const hits = this.raycaster.intersectObjects(visibleTargets, false);

    const end = hits.length
      ? hits[0].point.clone()
      : start.clone().add(direction.clone().multiplyScalar(60));

    const distance = start.distanceTo(end);
    const geometry = new this.THREE.CylinderGeometry(
      0.07, 0.07, distance, 6
    );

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
      hits[0].object.visible = false;
      this.hits++;
      return true;
    }

    return false;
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
  }
}
