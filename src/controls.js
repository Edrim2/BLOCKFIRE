export class Controls {
  constructor(element, camera, player) {
    this.element = element;
    this.camera = camera;
    this.player = player;
    this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    this.keys = {};
    this.active = false;
    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 1;
    this.lookPointer = null;

    this.moveX = 0;
    this.moveZ = 0;
    this.stickZone = document.querySelector('#stick-zone');
    this.stick = document.querySelector('#stick');
    this.stickPointer = null;

    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });

    element.addEventListener('mousemove', e => {
      if (!this.active || this.isTouch) return;
      this.rotate(e.movementX, e.movementY);
    });

    element.addEventListener('pointerdown', e => {
      if (!this.active || !this.isTouch) return;
      this.lookPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      element.setPointerCapture?.(e.pointerId);
    });

    element.addEventListener('pointermove', e => {
      if (!this.active || !this.isTouch || !this.lookPointer ||
          this.lookPointer.id !== e.pointerId) return;

      const dx = e.clientX - this.lookPointer.x;
      const dy = e.clientY - this.lookPointer.y;

      this.rotate(dx, dy);
      this.lookPointer.x = e.clientX;
      this.lookPointer.y = e.clientY;
    });

    const stopLook = e => {
      if (this.lookPointer && this.lookPointer.id === e.pointerId) {
        this.lookPointer = null;
      }
    };

    element.addEventListener('pointerup', stopLook);
    element.addEventListener('pointercancel', stopLook);

    if (this.stickZone && this.stick) {
      this.stickZone.addEventListener('pointerdown', e => {
        if (!this.active) return;
        e.preventDefault();
        e.stopPropagation();
        this.stickPointer = e.pointerId;
        this.stickZone.setPointerCapture(e.pointerId);
        this.updateJoystick(e);
      });

      this.stickZone.addEventListener('pointermove', e => {
        if (e.pointerId !== this.stickPointer) return;
        e.preventDefault();
        e.stopPropagation();
        this.updateJoystick(e);
      });

      const releaseStick = e => {
        if (e.pointerId !== this.stickPointer) return;
        this.stickPointer = null;
        this.moveX = 0;
        this.moveZ = 0;
        this.stick.style.transform = 'translate(0px, 0px)';
      };

      this.stickZone.addEventListener('pointerup', releaseStick);
      this.stickZone.addEventListener('pointercancel', releaseStick);
    }
  }

  updateJoystick(e) {
    const rect = this.stickZone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let dx = e.clientX - centerX;
    let dy = e.clientY - centerY;

    const max = 34;
    const length = Math.hypot(dx, dy);

    if (length > max) {
      dx = dx / length * max;
      dy = dy / length * max;
    }

    this.moveX = dx / max;
    // Para cima no analógico (dy negativo) gera moveZ negativo, que o player converte em frente
    this.moveZ = dy / max;
    this.stick.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  activate() {
    this.active = true;

    if (!this.isTouch && this.element.requestPointerLock) {
      this.element.requestPointerLock();
    }
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.002 * this.sensitivity;
    this.pitch -= dy * 0.002 * this.sensitivity;

    this.pitch = Math.max(
      -Math.PI / 2,
      Math.min(Math.PI / 2, this.pitch)
    );

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  update() {
    if (!this.active) return;

    let x = 0;
    let z = 0;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) z += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) z -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;

    x += this.moveX;
    z += this.moveZ;

    const length = Math.hypot(x, z);

    if (length > 1) {
      x /= length;
      z /= length;
    }

    this.player.inputX = x;
    this.player.inputZ = z;
  }
}
