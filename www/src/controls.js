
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
    this.pendingPointerLock = false;
    this.lockRequestInFlight = false;
    this.lockRequestStartedAt = 0;
    this._pendingLockHandler = event => {
      if (!this.pendingPointerLock || !this.active || this.isTouch) return;
      const target = event?.target;
      // Accept the next gameplay click even when it lands on a non-interactive HUD
      // element layered above the canvas. Never steal clicks from real UI controls.
      if (target?.closest?.('button, input, select, textarea, a, [data-no-pointer-lock], .bf-menu')) return;
      this.requestLock();
    };
    // Browsers require a new pointer gesture after Escape exits pointer lock.
    document.addEventListener('pointerdown', this._pendingLockHandler, true);
    document.addEventListener('pointerlockchange', () => {
      this.lockRequestInFlight = false;
      if (document.pointerLockElement === this.element) this.pendingPointerLock = false;
      else if (this.active && !this.isTouch) this.pendingPointerLock = true;
    });
    document.addEventListener('pointerlockerror', () => {
      this.lockRequestInFlight = false;
      if (this.active && !this.isTouch) this.pendingPointerLock = true;
    });

    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 1;

    this.recoilTargetPitch = 0;
this.recoilTargetYaw = 0;

this.recoilCurrentPitch = 0;
this.recoilCurrentYaw = 0;

    this.lookPointer = null;

    this.moveX = 0;
    this.moveZ = 0;

    this.stickZone = document.querySelector('#stick-zone');
    this.stick = document.querySelector('#stick');
    this.stickPointer = null;

    this.bindKeyboard();
    this.bindCamera();
    this.bindJoystick();
  }

  bindKeyboard() {
    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;

      if (
        ['Space', 'ArrowUp', 'ArrowDown',
         'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      this.moveX = 0;
      this.moveZ = 0;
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

  activate({ requestLock = true } = {}) {
    this.active = true;
    if (this.isTouch) return;
    if (requestLock) this.requestLock();
    else this.pendingPointerLock = true;
  }

  requestLock() {
    if (!this.active || this.isTouch || document.pointerLockElement === this.element) {
      if (document.pointerLockElement === this.element) this.pendingPointerLock = false;
      return true;
    }
    if (this.lockRequestInFlight) {
      if (performance.now() - this.lockRequestStartedAt < 700) return false;
      this.lockRequestInFlight = false;
    }
    try {
      this.lockRequestStartedAt = performance.now();
      this.lockRequestInFlight = true;
      this.pendingPointerLock = true;
      const result = this.element.requestPointerLock?.();
      window.setTimeout(() => {
        if (this.lockRequestInFlight && document.pointerLockElement !== this.element) {
          this.lockRequestInFlight = false;
          this.pendingPointerLock = true;
        }
      }, 800);
      if (result && typeof result.then === 'function') {
        result.then(() => {
          this.lockRequestInFlight = false;
          if (document.pointerLockElement === this.element) this.pendingPointerLock = false;
        }).catch(() => {
          this.lockRequestInFlight = false;
          this.pendingPointerLock = true;
        });
      }
      // Older implementations return void; pointerlockchange/error settles the request.
      return true;
    } catch (err) {
      this.lockRequestInFlight = false;
      this.pendingPointerLock = true;
      return false;
    }
  }

  deactivate() {
    this.active = false;
    this.pendingPointerLock = false;
    this.lockRequestInFlight = false;
    this.keys = {};
    this.moveX = 0;
    this.moveZ = 0;
    this.lookPointer = null;
    this.stickPointer = null;
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.002 * this.sensitivity;
    const pitchDelta = -dy * 0.002 * this.sensitivity;
    // Looking down cancels upward recoil first, so recoil cannot pin the camera.
    let remaining = pitchDelta;
    if (pitchDelta < 0) {
      const cancel = Math.min(-pitchDelta, Math.max(this.recoilCurrentPitch, this.recoilTargetPitch));
      this.recoilCurrentPitch = Math.max(0, this.recoilCurrentPitch - cancel);
      this.recoilTargetPitch = Math.max(0, this.recoilTargetPitch - cancel);
      // Never let the smoothed target pull the camera back up after manual input.
      this.recoilTargetPitch = Math.min(this.recoilTargetPitch, this.recoilCurrentPitch);
      remaining += cancel;
    }
    this.pitch += remaining;
    const verticalLimit = Math.PI / 2 - 0.01;
    this.pitch = Math.max(-verticalLimit, Math.min(verticalLimit, this.pitch));
    this.apply();
  }

  // Recuo da arma: sobe a mira e volta devagar (padrão previsível do CS)
recoil(pitchKick, yawKick = 0) {
  // No arbitrary weapon cap: available vertical camera travel is the only ceiling.
  const verticalLimit = Math.PI / 2 - 0.01;
  const availableUp = Math.max(0, verticalLimit - this.pitch);
  this.recoilTargetPitch = Math.max(0, Math.min(availableUp, this.recoilTargetPitch + pitchKick));

  this.recoilTargetYaw = Math.max(
    -0.25,
    Math.min(0.25, this.recoilTargetYaw + yawKick)
  );
}

recover(pitchBack, yawBack = 0) {
  this.recoilTargetPitch = Math.max(
    0,
    this.recoilTargetPitch + pitchBack
  );

  this.recoilTargetYaw += yawBack;
}

apply() {
  this.camera.rotation.order = 'YXZ';
  this.camera.rotation.y = this.yaw + this.recoilCurrentYaw;
  const verticalLimit = Math.PI / 2 - 0.01;
  const availableUp = Math.max(0, verticalLimit - this.pitch);
  // Discard recoil that cannot be seen at the camera's upper limit. This keeps
  // downward mouse input responsive instead of storing a hidden recoil debt.
  this.recoilTargetPitch = Math.max(0, Math.min(this.recoilTargetPitch, availableUp));
  this.recoilCurrentPitch = Math.max(0, Math.min(this.recoilCurrentPitch, availableUp));
  this.camera.rotation.x = Math.max(-verticalLimit, Math.min(verticalLimit, this.pitch + this.recoilCurrentPitch));
}

update(dt = 1 / 60) {
  const recoilSmooth = 1 - Math.exp(-dt * 24);

  this.recoilCurrentPitch +=
    (this.recoilTargetPitch - this.recoilCurrentPitch) * recoilSmooth;

  this.recoilCurrentYaw +=
    (this.recoilTargetYaw - this.recoilCurrentYaw) * recoilSmooth;

  this.apply();

  if (!this.active) {
    this.player.inputX = 0;
    this.player.inputZ = 0;
    return;
  }

    let x = 0;
    let z = 0;

    // Movimento no teclado
    if (this.keys['KeyW'] || this.keys['ArrowUp']) z -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) z += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;

    // Movimento pelo joystick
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
