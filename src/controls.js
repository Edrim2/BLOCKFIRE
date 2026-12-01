export class Controls {
  constructor(element, camera, player) {
    this.element = element;
    this.camera = camera;
    this.player = player;

    this.isTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;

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

    this.jumpButton = document.querySelector('#jump-button');
    this.slideButton = document.querySelector('#slide-button');

    this.jumpPointer = null;

    this.bindKeyboard();
    this.bindCamera();
    this.bindJoystick();
    this.bindActionButtons();
  }

  setJump(held) {
    this.player.setJumpHeld?.(held);

    if (held) {
      this.player.jump();
    }
  }

  releaseInputs() {
    this.keys = {};

    this.moveX = 0;
    this.moveZ = 0;

    this.setJump(false);

    this.lookPointer = null;
    this.stickPointer = null;
    this.jumpPointer = null;

    if (this.stick) {
      this.stick.style.transform = 'translate(0px, 0px)';
    }

    this.player.inputX = 0;
    this.player.inputZ = 0;
  }

  bindKeyboard() {
    window.addEventListener('keydown', e => {
      if (!this.active) return;

      if (
        ['Space', 'ArrowUp', 'ArrowDown',
         'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        e.preventDefault();
      }

      if (this.keys[e.code]) return;

      this.keys[e.code] = true;

      if (e.code === 'Space') {
        this.setJump(true);
      }

      if (
        e.code === 'ControlLeft' ||
        e.code === 'ControlRight'
      ) {
        this.player.slide();
      }
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;

      if (e.code === 'Space') {
        this.setJump(false);
      }
    });

    window.addEventListener('blur', () => {
      this.releaseInputs();
    });
  }

  bindCamera() {
    this.element.addEventListener('mousemove', e => {
      if (!this.active || this.isTouch) return;

      this.rotate(e.movementX, e.movementY);
    });

    this.element.addEventListener('pointerdown', e => {
      if (!this.active || !this.isTouch) return;

      this.lookPointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY
      };
    });

    window.addEventListener('pointermove', e => {
      if (
        !this.active ||
        !this.isTouch ||
        !this.lookPointer ||
        this.lookPointer.id !== e.pointerId
      ) return;

      const dx = e.clientX - this.lookPointer.x;
      const dy = e.clientY - this.lookPointer.y;

      this.rotate(dx, dy);

      this.lookPointer.x = e.clientX;
      this.lookPointer.y = e.clientY;
    });

    const stopLook = e => {
      if (
        this.lookPointer &&
        this.lookPointer.id === e.pointerId
      ) {
        this.lookPointer = null;
      }
    };

    window.addEventListener('pointerup', stopLook);
    window.addEventListener('pointercancel', stopLook);
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.002 * this.sensitivity;
    this.pitch -= dy * 0.002 * this.sensitivity;

    this.pitch = Math.max(
      -Math.PI / 2 + 0.01,
      Math.min(Math.PI / 2 - 0.01, this.pitch)
    );

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  bindJoystick() {
    if (!this.stickZone || !this.stick) return;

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

    const release = e => {
      if (e.pointerId !== this.stickPointer) return;

      this.stickPointer = null;
      this.moveX = 0;
      this.moveZ = 0;

      this.stick.style.transform = 'translate(0px, 0px)';
    };

    this.stickZone.addEventListener('pointerup', release);
    this.stickZone.addEventListener('pointercancel', release);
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
    this.moveZ = dy / max;

    this.stick.style.transform =
      `translate(${dx}px, ${dy}px)`;
  }

  bindActionButtons() {
    if (this.jumpButton) {
      this.jumpButton.addEventListener('pointerdown', e => {
        if (!this.active) return;

        e.preventDefault();
        e.stopPropagation();

        this.jumpPointer = e.pointerId;

        this.jumpButton.setPointerCapture(e.pointerId);

        this.setJump(true);
      });

      const releaseJump = e => {
        if (e.pointerId !== this.jumpPointer) return;

        this.jumpPointer = null;
        this.setJump(false);
      };

      this.jumpButton.addEventListener('pointerup', releaseJump);
      this.jumpButton.addEventListener('pointercancel', releaseJump);
    }

    if (this.slideButton) {
      this.slideButton.addEventListener('pointerdown', e => {
        if (!this.active) return;

        e.preventDefault();
        e.stopPropagation();

        this.slideButton.setPointerCapture(e.pointerId);

        this.player.slide();
      });
    }
  }

  activate() {
    this.active = true;

    if (!this.isTouch) {
      this.element.requestPointerLock?.();
    }
  }

  deactivate() {
    this.active = false;
    this.releaseInputs();
  }

  update() {
    if (!this.active) {
      this.player.inputX = 0;
      this.player.inputZ = 0;
      return;
    }

    let x = 0;
    let z = 0;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) z -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) z += 1;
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