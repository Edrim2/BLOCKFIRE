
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

    this.bulletGeometry = new THREE.SphereGeometry(0.055, 6, 6);
    this.bulletMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd000,
      depthTest: false
    });
  }

  fire() {
    if (this.cooldown > 0) return false;

    this.cooldown = this.fireRate;
    this.raycaster.setFromCamera(this.center, this.camera);

    const direction = this.raycaster.ray.direction.clone();
    const start = this.camera.position.clone()
      .add(direction.clone().multiplyScalar(1));

    const visibleTargets = this.targets.filter(t => t.visible);
    const hits = this.raycaster.intersectObjects(visibleTargets, false);

    const end = hits.length
      ? hits[0].point.clone()
      : start.clone().add(direction.clone().multiplyScalar(60));

    const bullet = new this.THREE.Mesh(
      this.bulletGeometry,
      this.bulletMaterial
    );

    bullet.position.copy(start);
    bullet.renderOrder = 1000;
    this.scene.add(bullet);

    const distance = start.distanceTo(end);
    const duration = Math.min(0.18, Math.max(0.06, distance / 180));

    this.tracers.push({
      bullet,
      start,
      end,
      life: duration,
      duration
    });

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

      const progress = 1 - Math.max(0, tracer.life) / tracer.duration;

      tracer.bullet.position.lerpVectors(
        tracer.start,
        tracer.end,
        progress
      );

      if (tracer.life <= 0) {
        this.scene.remove(tracer.bullet);
        this.tracers.splice(i, 1);
      }
    }
  }
}
