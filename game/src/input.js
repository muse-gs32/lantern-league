// Keyboard and mouse input: movement keys, aim point, and one-shot actions.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: view.width * 0.72, y: view.height / 2, down: false, rightDown: false };
    this.clickPass = false;
    this.clickThrough = false;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.mouse.rightDown = false;
    });

    canvas.addEventListener('pointermove', (event) => this.trackPointer(event));
    canvas.addEventListener('pointerdown', (event) => {
      this.trackPointer(event);
      if (event.button === 0) {
        this.mouse.down = true;
        this.clickPass = true;
      }
      if (event.button === 2) {
        this.mouse.rightDown = true;
        this.clickThrough = true;
      }
    });
    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.mouse.down = false;
      if (event.button === 2) this.mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  trackPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * this.view.width;
    this.mouse.y = ((event.clientY - rect.top) / rect.height) * this.view.height;
  }

  // Movement vector from WASD / arrow keys, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0, moving: false };
    return { x: x / length, y: y / length, moving: true };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  get chargingShot() {
    return this.keys.has(' ') || this.keys.has('k');
  }

  wasPressed(key) {
    return this.pressed.has(key);
  }

  // Called once per frame after the game has read one-shot actions.
  endFrame() {
    this.pressed.clear();
    this.clickPass = false;
    this.clickThrough = false;
  }
}
