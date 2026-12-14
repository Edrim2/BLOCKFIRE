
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

    this.gyroEnabled = false;
    this.gyroSensitivity = 1;
    this.gyroLast = null;

    this.bindKeyboard();
    this.bindCamera();
    this.bindJoystick();
    this.bindGyro();
  }

  // Giroscópio: inclinar o celular ajusta a mira (incremental, opcional).
  // No iOS é preciso pedir permissão dentro de um toque do usuário.
  bindGyro() {
    const handler = (e) => {
      if (!this.active || !this.gyroEnabled) return;
      if (e.beta == null && e.gamma == null) return;
      const beta = e.beta || 0;
      const gamma = e.gamma || 0;
      if (!this.gyroLast) {
        this.gyroLast = { beta, gamma };
        return;
      }
      const dBeta = beta - this.gyroLast.beta;
      const dGamma = gamma - this.gyroLast.gamma;
      this.gyroLast = { beta, gamma };
      this.yaw -= dGamma * 0.01 * this.gyroSensitivity;
      this.pitch -= dBeta * 0.01 * this.gyroSensitivity;
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
      this.apply();
    };
    this._gyroHandler = handler;
    window.addEventListener('deviceorientation', handler);
  }

  async enableGyro(on) {
    this.gyroEnabled = !!on;
    this.gyroLast = null;
    if (!on) return;
    try {
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') {
        await DOE.requestPermission();
      }
    } catch (err) {
      this.gyroEnabled = false;
    }
  }

  setGyroSensitivity(value) {
    this.gyroSensitivity = Math.max(0.1, Number(value) || 1);
  }

  bindKeyboard() {
    // Não roubar teclas de campos de texto (NEXORA, login, configurações).
    const isTyping = target =>
      target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);

    window.addEventListener('keydown', e => {
      if (isTyping(e.target)) return;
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

  activate() {
    this.active = true;

    if (!this.isTouch) {
      this.element.requestPointerLock?.();
    }
  }

  deactivate() {
    this.active = false;
    this.keys = {};
    this.moveX = 0;
    this.moveZ = 0;
    this.lookPointer = null;
    this.stickPointer = null;
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.002 * this.sensitivity;
    this.pitch -= dy * 0.002 * this.sensitivity;

    this.pitch = Math.max(
      -Math.PI / 2 + 0.01,
      Math.min(Math.PI / 2 - 0.01, this.pitch)
    );

    this.apply();
  }

  // Recuo da arma: sobe a mira e volta devagar (padrão previsível do CS)
recoil(pitchKick, yawKick = 0) {
  this.recoilTargetPitch = Math.min(
    0.65,
    this.recoilTargetPitch + pitchKick
  );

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
  this.camera.rotation.x = this.pitch + this.recoilCurrentPitch;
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
    this.player.setSprint(false);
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

    // Corrida: Shift segurado no teclado; no celular, analógico todo
    // empurrado para a frente (magnitude perto do máximo, z bem negativo).
    const joyMag = Math.hypot(this.moveX, this.moveZ);
    const joySprint = this.isTouch && joyMag > 0.92 && this.moveZ < -0.55;
    this.player.setSprint(!!(
      this.keys['ShiftLeft'] || this.keys['ShiftRight'] || joySprint
    ));
  }
}
