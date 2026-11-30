
export class Player {
  constructor(THREE, camera) {
    this.THREE = THREE;
    this.camera = camera;

    this.height = 1.7;
    this.radius = 0.45;
    this.stepHeight = 0.55;
    this.feetY = 0;

    this.camera.position.set(0, this.height, 8);

    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.right = new THREE.Vector3();

    this.inputX = 0;
    this.inputZ = 0;

    this.speed = 8;
    this.jumpForce = 7;
    this.gravity = 20;

    this.onGround = true;
  }

  jump() {
    if (!this.onGround) return;

    this.velocity.y = this.jumpForce;
    this.onGround = false;
  }

  dash() {
    if (!this.onGround) return;

    this.camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    this.direction.normalize();

    this.camera.position.addScaledVector(
      this.direction,
      3
    );
  }

  update(dt, colliders = []) {
    const THREE = this.THREE;

    this.camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    this.direction.normalize();

    this.right.crossVectors(
      this.direction,
      new THREE.Vector3(0, 1, 0)
    ).normalize();

    const movement = new THREE.Vector3();

    movement.addScaledVector(this.direction, -this.inputZ);
    movement.addScaledVector(this.right, this.inputX);

    if (movement.lengthSq() > 1) {
      movement.normalize();
    }

    const dx = movement.x * this.speed * dt;
    const dz = movement.z * this.speed * dt;

    const oldX = this.camera.position.x;
    const oldZ = this.camera.position.z;

    const canOccupy = (x, z) => {
      for (const c of colliders) {
        const inside =
          x + this.radius > c.minX &&
          x - this.radius < c.maxX &&
          z + this.radius > c.minZ &&
          z - this.radius < c.maxZ;

        if (!inside) continue;

        const top = c.top;

        // Obstáculos comuns bloqueiam a passagem.
        if (top === undefined) return false;

        // Degraus podem ser subidos gradualmente.
        if (top > this.feetY + this.stepHeight) {
          return false;
        }
      }

      return true;
    };

    let nextX = oldX + dx;
    let nextZ = oldZ + dz;

    if (canOccupy(nextX, oldZ)) {
      this.camera.position.x = nextX;
    }

    if (canOccupy(this.camera.position.x, nextZ)) {
      this.camera.position.z = nextZ;
    }

    // Detecta o degrau mais alto sob o jogador.
    let groundY = 0;

    for (const c of colliders) {
      if (c.top === undefined) continue;

      const inside =
        this.camera.position.x + this.radius > c.minX &&
        this.camera.position.x - this.radius < c.maxX &&
        this.camera.position.z + this.radius > c.minZ &&
        this.camera.position.z - this.radius < c.maxZ;

      if (inside && c.top <= this.feetY + this.stepHeight) {
        groundY = Math.max(groundY, c.top);
      }
    }

    // Gravidade e pulo.
    this.velocity.y -= this.gravity * dt;
    this.feetY += this.velocity.y * dt;

    if (this.feetY <= groundY) {
      this.feetY = groundY;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.camera.position.y = this.feetY + this.height;
  }
}
