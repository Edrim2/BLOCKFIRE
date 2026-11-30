
export class Controls {
  constructor(element, camera, player) {
    this.element = element;
    this.camera = camera;
    this.player = player;

    this.isTouch =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;

    this.keys = {};
    this.active = false;

    this.yaw = 0;
    this.pitch = 0;

    this.joystick = null;
    this.touchStart = null;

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

      this.touchStart = {
        x: e.clientX,
        y: e.clientY
      };
    });

    element.addEventListener('pointermove', e => {
      if (!this.active || !this.isTouch || !this.touchStart) return;

      const dx = e.clientX - this.touchStart.x;
      const dy = e.clientY - this.touchStart.y;

      this.rotate(dx * 0.5, dy * 0.5);

      this.touchStart = {
        x: e.clientX,
        y: e.clientY
      };
    });

    element.addEventListener('pointerup', () => {
      this.touchStart = null;
    });

    element.addEventListener('pointercancel', () => {
      this.touchStart = null;
    });
  }

  activate() {
    this.active = true;

    if (!this.isTouch && this.element.requestPointerLock) {
      this.element.requestPointerLock();
    }
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.002;
    this.pitch -= dy * 0.002;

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

    this.player.inputX = x;
    this.player.inputZ = z;
  }
}
