
export class Player {
  constructor(THREE, camera) {
    this.THREE = THREE;
    this.camera = camera;

    // Posição inicial
    this.camera.position.set(0, 1.7, 8);

    // Movimento
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.right = new THREE.Vector3();

    this.inputX = 0;
    this.inputZ = 0;

    this.speed = 8;
    this.jumpForce = 7;
    this.gravity = 20;

    this.onGround = true;
    this.height = 1.7;
    this.radius = 0.45;
  }

  jump() {
    if (!this.onGround) return;

    this.velocity.y = this.jumpForce;
    this.onGround = false;
  }

  update(dt, colliders = []) {
    // Direção baseada na câmera
    this.camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    this.direction.normalize();

    this.right.crossVectors(
      this.direction,
      new this.THREE.Vector3(0, 1, 0)
    ).normalize();

    // Movimento arcade
    const movement = new this.THREE.Vector3();

    movement.addScaledVector(this.direction, -this.inputZ);
    movement.addScaledVector(this.right, this.inputX);

    if (movement.lengthSq() > 1) {
      movement.normalize();
    }

    const nextX =
      this.camera.position.x + movement.x * this.speed * dt;

    const nextZ =
      this.camera.position.z + movement.z * this.speed * dt;

    // Colisão simples com prédios
    const canMoveX = !colliders.some(c =>
      nextX + this.radius > c.minX &&
      nextX - this.radius < c.maxX &&
      this.camera.position.z + this.radius > c.minZ &&
      this.camera.position.z - this.radius < c.maxZ
    );

    const canMoveZ = !colliders.some(c =>
      this.camera.position.x + this.radius > c.minX &&
      this.camera.position.x - this.radius < c.maxX &&
      nextZ + this.radius > c.minZ &&
      nextZ - this.radius < c.maxZ
    );

    if (canMoveX) {
      this.camera.position.x = nextX;
    }

    if (canMoveZ) {
      this.camera.position.z = nextZ;
    }

    // Gravidade e pulo
    this.velocity.y -= this.gravity * dt;
    this.camera.position.y += this.velocity.y * dt;

    if (this.camera.position.y <= this.height) {
      this.camera.position.y = this.height;
      this.velocity.y = 0;
      this.onGround = true;
    }
  }
}
