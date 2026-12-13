export class Player {
  constructor(THREE, camera) {
    this.THREE = THREE;
    this.camera = camera;

    this.height = 1.7;
    this.radius = 0.45;
    this.stepHeight = 0.55;

    this.crouch = 0;
    this.crouching = false;
    this.aiming = false;

    this.allowDash = true;
    this.allowParkour = true;
    this.frozen = false;
    this.feetY = 0;

    this.camera.position.set(0, this.height, 8);

    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.movement = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);

    this.inputX = 0;
    this.inputZ = 0;
    this.smoothInputX = 0;
    this.smoothInputZ = 0;

    this.speed = 8;
    this.groundAcceleration = 35;
    this.airAcceleration = 6;
    this.airWishSpeedCap = 2.5;

    this.groundFriction = 6;
    this.stopSpeed = 2;

    this.jumpForce = 7;
    this.gravity = 20;
    this.onGround = true;

    this.jumpHeld = false;
    this.jumpBuffer = 0;
    this.jumpBufferDuration = 0.12;

    // Corrida no estilo Blood Strike: automática no analógico para frente,
    // Shift no teclado. Sem stamina e sem inventar habilidade.
    this.allowSprint = true;
    this.sprinting = false;
    this.sprintingNow = false;
    this.sprintMultiplier = 1.42;
    this.sprintAcceleration = 44;
    this.sprintMaxSpeed = 12.5;

    // Deslize curto com inércia, no lugar do antigo dash instantâneo.
    this.isSliding = false;
    this.slideSpeed = 13;
    this.slideMinSpeed = 5.5;
    this.slideDuration = 0.72;
    this.slideElapsed = 0;
    this.slideInitialSpeed = 0;
    this.slideDirection = new THREE.Vector3();
    this.slideExitSpeed = 4.5;

    this.slideCooldown = 0;
    this.slideCooldownDuration = 0.9;
    this.maxBhopSpeed = 12.5;

    this.slideTilt = 0;
    this.slideTiltTarget = 0;
    this.slideCrouch = 0;
    this.strafeTilt = 0;
  }

  jump() {
    this.jumpBuffer = this.jumpBufferDuration;
  }

  setCrouch(on) {
    // No Blood Strike, agachar durante a corrida vira deslize.
    if (on && this.sprinting && this.canSlide() && this.slide()) return;
    this.crouching = !!on;
  }

  setSprint(on) {
    this.sprinting = !!on;
  }

  setJumpHeld(held) {
    this.jumpHeld = !!held;
  }

  setAiming(on) {
    this.aiming = !!on;
  }

  canSlide() {
    if (!this.allowDash || this.aiming) return false;
    if (!this.onGround || this.isSliding || this.slideCooldown > 0) return false;

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    return this.sprinting || horizontalSpeed >= this.slideMinSpeed;
  }

  slide() {
    if (!this.canSlide()) return false;

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizontalSpeed > 0.5) {
      this.slideDirection.set(this.velocity.x, 0, this.velocity.z).normalize();
    } else {
      this.camera.getWorldDirection(this.direction);
      this.direction.y = 0;
      if (this.direction.lengthSq() < 0.0001) this.direction.set(0, 0, -1);
      this.slideDirection.copy(this.direction).normalize();
    }

    this.slideInitialSpeed = Math.min(
      16,
      Math.max(this.slideSpeed, horizontalSpeed * 1.08)
    );
    this.slideElapsed = 0;
    this.isSliding = true;
    this.slideCooldown = this.slideCooldownDuration;

    this.camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    this.direction.normalize();
    this.right.crossVectors(this.direction, this.up).normalize();
    const lateral = this.slideDirection.dot(this.right);
    this.slideTiltTarget = THREEClamp(-0.06 - lateral * 0.09, -0.16, 0.16);

    this.velocity.x = this.slideDirection.x * this.slideInitialSpeed;
    this.velocity.z = this.slideDirection.z * this.slideInitialSpeed;
    return true;
  }

  dash() {
    return this.slide();
  }

  accelerate(wishDirection, wishSpeed, acceleration, dt, air = false) {
    if (wishSpeed <= 0) return;

    const currentSpeed =
      this.velocity.x * wishDirection.x +
      this.velocity.z * wishDirection.z;

    const targetSpeed = air
      ? Math.min(wishSpeed, this.airWishSpeedCap)
      : wishSpeed;
    const addSpeed = targetSpeed - currentSpeed;
    if (addSpeed <= 0) return;

    let accelerationSpeed = acceleration * wishSpeed * dt;
    accelerationSpeed = Math.min(accelerationSpeed, addSpeed);

    this.velocity.x += wishDirection.x * accelerationSpeed;
    this.velocity.z += wishDirection.z * accelerationSpeed;
  }

  clampHorizontalSpeed(maxSpeed = this.maxBhopSpeed) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed <= maxSpeed || speed < 0.0001) return;
    const scale = maxSpeed / speed;
    this.velocity.x *= scale;
    this.velocity.z *= scale;
  }

  applyFriction(dt) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed < 0.001) {
      this.velocity.x = 0;
      this.velocity.z = 0;
      return;
    }

    const control = Math.max(speed, this.stopSpeed);
    const drop = control * this.groundFriction * dt;
    const newSpeed = Math.max(speed - drop, 0);
    const scale = newSpeed / speed;

    this.velocity.x *= scale;
    this.velocity.z *= scale;
  }

  circleIntersectsBox(x, z, collider) {
    const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
    const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    return dx * dx + dz * dz < this.radius * this.radius;
  }

  canOccupy(x, z, colliders) {
    for (const c of colliders) {
      if (!this.circleIntersectsBox(x, z, c)) continue;
      if (!Number.isFinite(c.top)) return false;

      const allowedStep = this.onGround && this.velocity.y <= 0
        ? this.stepHeight
        : 0.02;
      if (c.top > this.feetY + allowedStep) return false;
    }
    return true;
  }

  moveHorizontal(dx, dz, colliders) {
    const startX = this.camera.position.x;
    const startZ = this.camera.position.z;
    const maxStep = Math.max(this.radius * 0.25, 0.05);
    const distance = Math.max(Math.abs(dx), Math.abs(dz));
    const steps = Math.max(1, Math.ceil(distance / maxStep));
    const stepX = dx / steps;
    const stepZ = dz / steps;

    let blockedX = false;
    let blockedZ = false;

    for (let i = 0; i < steps; i++) {
      const currentX = this.camera.position.x;
      const currentZ = this.camera.position.z;
      const nextX = currentX + stepX;

      if (this.canOccupy(nextX, currentZ, colliders)) {
        this.camera.position.x = nextX;
      } else {
        blockedX = true;
      }

      const nextZ = this.camera.position.z + stepZ;
      if (this.canOccupy(this.camera.position.x, nextZ, colliders)) {
        this.camera.position.z = nextZ;
      } else {
        blockedZ = true;
      }
    }

    return {
      blockedX,
      blockedZ,
      movedX: this.camera.position.x - startX,
      movedZ: this.camera.position.z - startZ
    };
  }

  findGroundY(maxHeight, colliders) {
    let groundY = 0;
    for (const c of colliders) {
      if (!Number.isFinite(c.top) || c.top > maxHeight) continue;
      if (this.circleIntersectsBox(this.camera.position.x, this.camera.position.z, c)) {
        groundY = Math.max(groundY, c.top);
      }
    }
    return groundY;
  }

  findLandingY(previousY, nextY, colliders) {
    let groundY = null;
    if (previousY >= 0 && nextY <= 0) groundY = 0;

    for (const c of colliders) {
      if (!Number.isFinite(c.top)) continue;
      if (!this.circleIntersectsBox(this.camera.position.x, this.camera.position.z, c)) continue;
      if (previousY >= c.top && nextY <= c.top) {
        if (groundY === null || c.top > groundY) groundY = c.top;
      }
    }
    return groundY;
  }

  update(dt, colliders = []) {
    dt = Math.min(Math.max(dt, 0), 0.05);
    if (dt <= 0) return;

    if (this.frozen) {
      this.velocity.set(0, 0, 0);
      this.inputX = 0;
      this.inputZ = 0;
      this.smoothInputX = 0;
      this.smoothInputZ = 0;
      this.jumpBuffer = 0;
      this.isSliding = false;
      this.sprintingNow = false;
      this.slideTiltTarget = 0;
      this.slideTilt += (0 - this.slideTilt) * Math.min(1, dt * 12);
      this.slideCrouch += (0 - this.slideCrouch) * Math.min(1, dt * 12);
      this.strafeTilt += (0 - this.strafeTilt) * Math.min(1, dt * 10);
      this.camera.rotation.z = this.slideTilt + this.strafeTilt;
      return;
    }

    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    const crouchTarget = this.crouching ? 1 : 0;
    this.crouch += (crouchTarget - this.crouch) * Math.min(1, dt * 12);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.onGround && (this.jumpHeld || this.jumpBuffer > 0)) {
      this.velocity.y = this.jumpForce;
      this.onGround = false;
      this.jumpBuffer = 0;
      this.isSliding = false;
      this.slideTiltTarget = 0;
    }

    this.camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    if (this.direction.lengthSq() < 0.0001) this.direction.set(0, 0, -1);
    this.direction.normalize();
    this.right.crossVectors(this.direction, this.up).normalize();

    if (this.isSliding) {
      const previousElapsed = this.slideElapsed;
      this.slideElapsed = Math.min(this.slideElapsed + dt, this.slideDuration);
      const startSpeed = this.slideInitialSpeed * (1 - previousElapsed / this.slideDuration);
      const endSpeed = this.slideInitialSpeed * (1 - this.slideElapsed / this.slideDuration);
      const averageSpeed = (startSpeed + endSpeed) * 0.5;
      const slideDistance = averageSpeed * dt;

      const result = this.moveHorizontal(
        this.slideDirection.x * slideDistance,
        this.slideDirection.z * slideDistance,
        colliders
      );
      this.velocity.x = this.slideDirection.x * endSpeed;
      this.velocity.z = this.slideDirection.z * endSpeed;

      if (result.blockedX || result.blockedZ) this.slideElapsed = this.slideDuration;
      if (this.slideElapsed >= this.slideDuration) {
        this.isSliding = false;
        // Sai do deslize embalado, sem frear seco no chão
        this.velocity.x = this.slideDirection.x * this.slideExitSpeed;
        this.velocity.z = this.slideDirection.z * this.slideExitSpeed;
        this.slideTiltTarget = 0;
      }
    } else {
      if (this.onGround) this.applyFriction(dt);

      const inputAlpha = 1 - Math.exp(-dt * 18);
      this.smoothInputX += (this.inputX - this.smoothInputX) * inputAlpha;
      this.smoothInputZ += (this.inputZ - this.smoothInputZ) * inputAlpha;

      this.movement.set(0, 0, 0);
      this.movement.addScaledVector(this.direction, -this.smoothInputZ);
      this.movement.addScaledVector(this.right, this.smoothInputX);

      let wishSpeed = this.speed * (1 - 0.55 * this.crouch);
      if (this.aiming) wishSpeed *= 0.68;
      const inputMagnitude = this.movement.length();

      // Corrida (Shift no teclado, analógico todo para a frente no celular):
      // só para a frente, sem agachar e sem mirar. Sem stamina.
      this.sprintingNow = !!(
        this.allowSprint && this.sprinting && !this.aiming &&
        this.crouch < 0.5 && -this.smoothInputZ > 0.25
      );

      if (inputMagnitude > 0.0001) {
        wishSpeed *= Math.min(inputMagnitude, 1);
        if (this.sprintingNow) {
          wishSpeed = Math.min(this.sprintMaxSpeed, wishSpeed * this.sprintMultiplier);
        }
        this.movement.normalize();
        if (this.onGround) {
          const acc = this.sprintingNow ? this.sprintAcceleration : this.groundAcceleration;
          this.accelerate(this.movement, wishSpeed, acc, dt);
        } else {
          this.accelerate(this.movement, wishSpeed, this.airAcceleration, dt, true);
        }
      }

      this.clampHorizontalSpeed(this.maxBhopSpeed);

      const result = this.moveHorizontal(
        this.velocity.x * dt,
        this.velocity.z * dt,
        colliders
      );
      if (result.blockedX) this.velocity.x = 0;
      if (result.blockedZ) this.velocity.z = 0;
    }

    if (this.onGround) {
      const groundY = this.findGroundY(this.feetY + this.stepHeight, colliders);
      if (this.feetY - groundY <= this.stepHeight) {
        this.feetY = groundY;
        this.velocity.y = 0;
      } else {
        this.onGround = false;
      }
    }

    if (!this.onGround) {
      const previousY = this.feetY;
      this.velocity.y -= this.gravity * dt;
      const nextY = previousY + this.velocity.y * dt;

      if (this.velocity.y <= 0) {
        const landingY = this.findLandingY(previousY, nextY, colliders);
        if (landingY !== null) {
          this.feetY = landingY;
          this.velocity.y = 0;
          this.onGround = true;
        } else {
          this.feetY = nextY;
        }
      } else {
        this.feetY = nextY;
      }
    }

    const tiltAlpha = 1 - Math.exp(-dt * 10);
    this.slideTilt += (this.slideTiltTarget - this.slideTilt) * tiltAlpha;

    // Inclinação leve ao strafar + altura da câmera ao deslizar
    const strafeTarget = this.isSliding ? 0 : -this.smoothInputX * 0.03;
    this.strafeTilt += (strafeTarget - this.strafeTilt) * Math.min(1, dt * 10);
    this.slideCrouch += ((this.isSliding ? 1 : 0) - this.slideCrouch) * Math.min(1, dt * 10);
    this.camera.rotation.z = this.slideTilt + this.strafeTilt;

    this.camera.position.y = this.feetY + this.height - 0.55 * this.crouch - 0.35 * this.slideCrouch;
  }
}

function THREEClamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
