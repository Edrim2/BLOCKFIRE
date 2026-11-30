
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
  }

  fire() {
    if (this.cooldown > 0) return false;

    this.cooldown = this.fireRate;

    this.raycaster.setFromCamera(
      this.center,
      this.camera
    );

    const visibleTargets = this.targets.filter(
      target => target.visible
    );

    const hits = this.raycaster.intersectObjects(
      visibleTargets,
      false
    );

    if (hits.length > 0) {
      const target = hits[0].object;

      target.visible = false;
      this.hits++;

      return true;
    }

    return false;
  }

  update(dt) {
    this.cooldown = Math.max(
      0,
      this.cooldown - dt
    );
  }
}
