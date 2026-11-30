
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
    this.tracers = [];
  }

  fire() {
    if (this.cooldown > 0) return false;
    this.cooldown = this.fireRate;

    this.raycaster.setFromCamera(this.center, this.camera);

    const visibleTargets = this.targets.filter(t => t.visible);
    const hits = this.raycaster.intersectObjects(visibleTargets, false);

    const start = this.raycaster.ray.origin.clone();
    const end = hits.length
      ? hits[0].point.clone()
      : start.clone().add(
          this.raycaster.ray.direction.clone().multiplyScalar(60)
        );

    const geometry = new this.THREE.BufferGeometry()
      .setFromPoints([start, end]);

    const material = new this.THREE.LineBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.95
    });

    const line = new this.THREE.Line(geometry, material);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.07 });

    if (hits.length) {
      hits[0].object.visible = false;
      this.hits++;
      return true;
    }

    return false;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tracer = this.tracers[i];
      tracer.life -= dt;

      if (tracer.life <= 0) {
        this.scene.remove(tracer.line);
        tracer.line.geometry.dispose();
        tracer.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}
