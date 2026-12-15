export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = { x: 640, y: 360, down: false, justDown: false, rightJustDown: false };
    this.touchState = {
      left: false, right: false, jump: false, fire: false,
      melee: false, dodge: false, ability: false, interact: false,
      reload: false, weapon: false, pause: false, shield: false, scan: false
    };
    this.touchJust = new Set();
    this.isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    this._bind();
  }

  _bind() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) this.justPressed.add(code);
      this.keys.add(code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    const updateMousePos = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.mouse.x = ((clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((clientY - rect.top) / rect.height) * 720;
    };

    this.canvas.addEventListener("mousemove", (e) => updateMousePos(e.clientX, e.clientY));
    this.canvas.addEventListener("mousedown", (e) => {
      updateMousePos(e.clientX, e.clientY);
      if (e.button === 0) {
        if (!this.mouse.down) this.mouse.justDown = true;
        this.mouse.down = true;
      } else if (e.button === 2) {
        this.mouse.rightJustDown = true;
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouse.down = false;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // Bind touch overlay buttons
    const touchRoot = document.getElementById("touch-controls");
    if (touchRoot) {
      touchRoot.querySelectorAll(".tbtn").forEach((btn) => {
        const k = btn.dataset.key;
        const onStart = (ev) => {
          ev.preventDefault();
          if (!this.touchState[k]) this.touchJust.add(k);
          this.touchState[k] = true;
        };
        const onEnd = (ev) => {
          ev.preventDefault();
          this.touchState[k] = false;
        };
        btn.addEventListener("touchstart", onStart, { passive: false });
        btn.addEventListener("touchend", onEnd, { passive: false });
        btn.addEventListener("touchcancel", onEnd, { passive: false });
        btn.addEventListener("mousedown", onStart);
        btn.addEventListener("mouseup", onEnd);
      });
    }
  }

  left() { return this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.touchState.left; }
  right() { return this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.touchState.right; }
  downHeld() { return this.keys.has("KeyS") || this.keys.has("ArrowDown"); }
  downJust() { return this.justPressed.has("KeyS") || this.justPressed.has("ArrowDown"); }
  jumpJust() { return this.justPressed.has("Space") || this.justPressed.has("KeyW") || this.justPressed.has("ArrowUp") || this.touchJust.has("jump"); }
  jumpHeld() { return this.keys.has("Space") || this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.touchState.jump; }
  fireHeld() { return this.mouse.down || this.touchState.fire; }
  fireJust() { return this.mouse.justDown || this.touchJust.has("fire"); }
  meleeJust() { return this.mouse.rightJustDown || this.justPressed.has("KeyV") || this.touchJust.has("melee"); }
  reloadJust() { return this.justPressed.has("KeyR") || this.touchJust.has("reload"); }
  interactJust() { return this.justPressed.has("KeyE") || this.touchJust.has("interact"); }
  switchWeaponJust() { return this.justPressed.has("KeyQ") || this.touchJust.has("weapon"); }
  weaponSlotJust() {
    if (this.justPressed.has("Digit1")) return 1;
    if (this.justPressed.has("Digit2")) return 2;
    if (this.justPressed.has("Digit3")) return 3;
    return 0;
  }
  dodgeJust() { return this.justPressed.has("ShiftLeft") || this.justPressed.has("ShiftRight") || this.touchJust.has("dodge"); }
  abilityJust() { return this.justPressed.has("KeyF") || this.touchJust.has("ability"); }
  shieldHeld() { return this.keys.has("KeyG") || this.keys.has("KeyC") || this.touchState.shield; }
  scanJust() { return this.justPressed.has("KeyT") || this.justPressed.has("KeyX") || this.touchJust.has("scan"); }
  pauseJust() { return this.justPressed.has("Escape") || this.touchJust.has("pause"); }

  endFrame() {
    this.justPressed.clear();
    this.touchJust.clear();
    this.mouse.justDown = false;
    this.mouse.rightJustDown = false;
  }
}
