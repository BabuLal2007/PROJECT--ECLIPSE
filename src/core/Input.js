export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouse = { x: 640, y: 360, down: false, justDown: false, rightJustDown: false };

    // Touch / pointer gameplay controls (virtual joysticks + buttons)
    this.touchState = {
      left: false, right: false, jump: false, fire: false,
      melee: false, dodge: false, ability: false, interact: false,
      reload: false, weapon: false, pause: false, shield: false, scan: false
    };
    this.touchJust = new Set();
    this.isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0) || window.matchMedia?.("(pointer: coarse)")?.matches;

    this.touchOptions = {
      joystickSensitivity: 1.0,
      aimSensitivity: 1.0,
      deadZone: 0.16,
      buttonOpacity: 0.82,
      buttonScale: 1.0,
      leftHanded: false,
      haptics: true
    };

    this.moveStick = { active: false, pointerId: null, x: 0, y: 0, mag: 0 };
    this.aimStick = { active: false, pointerId: null, x: 0, y: 0, mag: 0, angle: 0 };
    this._buttonPointers = new Map(); // pointerId -> action
    this._movePointerId = null;
    this._aimPointerId = null;

    this.touchUi = {
      root: null,
      moveZone: null,
      moveKnob: null,
      aimZone: null,
      aimKnob: null
    };

    this._bind();
    this._bindTouchControls();
  }

  setTouchOptions(opts = {}) {
    Object.assign(this.touchOptions, opts);
    this.touchOptions.joystickSensitivity = Math.max(0.5, Math.min(1.8, Number(this.touchOptions.joystickSensitivity) || 1));
    this.touchOptions.aimSensitivity = Math.max(0.5, Math.min(1.8, Number(this.touchOptions.aimSensitivity) || 1));
    this.touchOptions.deadZone = Math.max(0.05, Math.min(0.4, Number(this.touchOptions.deadZone) || 0.16));
    this.touchOptions.buttonScale = Math.max(0.8, Math.min(1.4, Number(this.touchOptions.buttonScale) || 1));
    this.touchOptions.buttonOpacity = Math.max(0.35, Math.min(1, Number(this.touchOptions.buttonOpacity) || 0.82));
    this._applyTouchVisualOptions();
  }

  _applyTouchVisualOptions() {
    const root = this.touchUi.root || document.getElementById("touch-controls");
    if (!root) return;
    root.style.setProperty("--touch-scale", String(this.touchOptions.buttonScale));
    root.style.setProperty("--touch-opacity", String(this.touchOptions.buttonOpacity));
    root.classList.toggle("left-handed", !!this.touchOptions.leftHanded);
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
      this._resetTouchInputs();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this._resetTouchInputs();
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
  }

  _bindTouchControls() {
    const root = document.getElementById("touch-controls");
    if (!root) return;
    this.touchUi.root = root;
    this.touchUi.moveZone = root.querySelector('[data-stick="move"]');
    this.touchUi.moveKnob = root.querySelector('[data-stick-knob="move"]');
    this.touchUi.aimZone = root.querySelector('[data-stick="aim"]');
    this.touchUi.aimKnob = root.querySelector('[data-stick-knob="aim"]');

    // Prevent browser gestures over touch controls
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    root.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

    // Action buttons
    root.querySelectorAll("[data-action]").forEach((btn) => {
      const action = btn.dataset.action;
      btn.addEventListener("pointerdown", (ev) => this._onActionPointerDown(ev, action));
      btn.addEventListener("pointerup", (ev) => this._onActionPointerUp(ev, action));
      btn.addEventListener("pointercancel", (ev) => this._onActionPointerUp(ev, action));
      btn.addEventListener("lostpointercapture", (ev) => this._onActionPointerUp(ev, action));
      btn.addEventListener("pointerleave", (ev) => {
        if (ev.pointerType !== "mouse" || ev.buttons === 0) this._onActionPointerUp(ev, action);
      });
      // Prevent synthetic click side-effects
      btn.addEventListener("click", (e) => e.preventDefault());
    });

    // Joysticks
    if (this.touchUi.moveZone) {
      this.touchUi.moveZone.addEventListener("pointerdown", (ev) => this._onStickPointerDown(ev, "move"));
      this.touchUi.moveZone.addEventListener("pointermove", (ev) => this._onStickPointerMove(ev, "move"));
      this.touchUi.moveZone.addEventListener("pointerup", (ev) => this._onStickPointerUp(ev, "move"));
      this.touchUi.moveZone.addEventListener("pointercancel", (ev) => this._onStickPointerUp(ev, "move"));
      this.touchUi.moveZone.addEventListener("lostpointercapture", (ev) => this._onStickPointerUp(ev, "move"));
    }
    if (this.touchUi.aimZone) {
      this.touchUi.aimZone.addEventListener("pointerdown", (ev) => this._onStickPointerDown(ev, "aim"));
      this.touchUi.aimZone.addEventListener("pointermove", (ev) => this._onStickPointerMove(ev, "aim"));
      this.touchUi.aimZone.addEventListener("pointerup", (ev) => this._onStickPointerUp(ev, "aim"));
      this.touchUi.aimZone.addEventListener("pointercancel", (ev) => this._onStickPointerUp(ev, "aim"));
      this.touchUi.aimZone.addEventListener("lostpointercapture", (ev) => this._onStickPointerUp(ev, "aim"));
    }

    this._applyTouchVisualOptions();
    this._resetMoveStickVisual();
    this._resetAimStickVisual();
  }

  _haptic(ms = 12) {
    if (!this.touchOptions.haptics) return;
    try { navigator.vibrate?.(ms); } catch {}
  }

  _setActionState(action, pressed) {
    if (!(action in this.touchState)) return;
    if (pressed && !this.touchState[action]) {
      this.touchJust.add(action);
      this._haptic(action === "fire" ? 8 : 10);
    }
    this.touchState[action] = pressed;
  }

  _onActionPointerDown(ev, action) {
    ev.preventDefault();
    ev.stopPropagation();
    try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
    this._buttonPointers.set(ev.pointerId, action);
    this._setActionState(action, true);
    ev.currentTarget.classList?.add("active");
  }

  _onActionPointerUp(ev, action) {
    const mapped = this._buttonPointers.get(ev.pointerId);
    if (mapped && mapped !== action) action = mapped;
    if (this._buttonPointers.has(ev.pointerId)) this._buttonPointers.delete(ev.pointerId);
    // Release action only if no other pointer is holding same action
    let stillHeld = false;
    for (const a of this._buttonPointers.values()) { if (a === action) { stillHeld = true; break; } }
    if (!stillHeld) this._setActionState(action, false);
    const btn = this.touchUi.root?.querySelector(`[data-action="${action}"]`);
    if (btn && !stillHeld) btn.classList.remove("active");
  }

  _stickRadius(zoneEl) {
    const r = zoneEl?.getBoundingClientRect?.();
    if (!r) return 46;
    return Math.max(34, Math.min(r.width, r.height) * 0.34);
  }

  _onStickPointerDown(ev, kind) {
    ev.preventDefault();
    ev.stopPropagation();
    try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
    if (kind === "move") {
      this._movePointerId = ev.pointerId;
      this.moveStick.active = true;
      this.moveStick.pointerId = ev.pointerId;
    } else {
      this._aimPointerId = ev.pointerId;
      this.aimStick.active = true;
      this.aimStick.pointerId = ev.pointerId;
      // First touch defines an aim direction immediately if moved later; keep previous angle if any.
    }
    this._onStickPointerMove(ev, kind);
  }

  _onStickPointerMove(ev, kind) {
    const isMove = kind === "move";
    const pid = isMove ? this._movePointerId : this._aimPointerId;
    if (pid !== ev.pointerId) return;
    const zone = isMove ? this.touchUi.moveZone : this.touchUi.aimZone;
    const knob = isMove ? this.touchUi.moveKnob : this.touchUi.aimKnob;
    if (!zone || !knob) return;

    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = ev.clientX - cx;
    let dy = ev.clientY - cy;
    const radius = this._stickRadius(zone);
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(radius, dist);
    const nx = (dx / dist) * (clamped / radius);
    const ny = (dy / dist) * (clamped / radius);
    const mag = Math.min(1, dist / radius);

    knob.style.transform = `translate(calc(-50% + ${(nx * radius).toFixed(1)}px), calc(-50% + ${(ny * radius).toFixed(1)}px))`;
    zone.classList.toggle("active", mag > 0.02);

    if (isMove) {
      const sens = this.touchOptions.joystickSensitivity;
      const dz = this.touchOptions.deadZone;
      const sx = Math.max(-1, Math.min(1, nx * sens));
      const sy = Math.max(-1, Math.min(1, ny * sens));
      const magAdj = Math.min(1, mag * sens);
      this.moveStick.x = Math.abs(sx) >= dz ? sx : 0;
      this.moveStick.y = Math.abs(sy) >= dz ? sy : 0;
      this.moveStick.mag = magAdj >= dz ? magAdj : 0;
      this.touchState.left = this.moveStick.x <= -dz;
      this.touchState.right = this.moveStick.x >= dz;
    } else {
      const sens = this.touchOptions.aimSensitivity;
      const dz = this.touchOptions.deadZone;
      const magAdj = Math.min(1, mag * sens);
      if (magAdj >= dz) {
        this.aimStick.active = true;
        this.aimStick.x = nx;
        this.aimStick.y = ny;
        this.aimStick.mag = magAdj;
        this.aimStick.angle = Math.atan2(ny, nx);
      } else {
        // Keep active pointer but don't update aim direction inside dead zone
        this.aimStick.x = 0;
        this.aimStick.y = 0;
        this.aimStick.mag = 0;
      }
    }
  }

  _resetMoveStickVisual() {
    if (this.touchUi.moveKnob) this.touchUi.moveKnob.style.transform = "translate(-50%, -50%)";
    this.touchUi.moveZone?.classList.remove("active");
  }
  _resetAimStickVisual() {
    if (this.touchUi.aimKnob) this.touchUi.aimKnob.style.transform = "translate(-50%, -50%)";
    this.touchUi.aimZone?.classList.remove("active");
  }

  _onStickPointerUp(ev, kind) {
    const isMove = kind === "move";
    const pid = isMove ? this._movePointerId : this._aimPointerId;
    if (pid !== ev.pointerId) return;
    if (isMove) {
      this._movePointerId = null;
      this.moveStick.active = false;
      this.moveStick.pointerId = null;
      this.moveStick.x = 0; this.moveStick.y = 0; this.moveStick.mag = 0;
      this.touchState.left = false;
      this.touchState.right = false;
      this._resetMoveStickVisual();
    } else {
      this._aimPointerId = null;
      this.aimStick.active = false;
      this.aimStick.pointerId = null;
      this.aimStick.x = 0; this.aimStick.y = 0; this.aimStick.mag = 0;
      // Keep last angle for a short continuity feel? no: release means stop aiming override.
      this._resetAimStickVisual();
    }
  }

  resetTouchInputs() { this._resetTouchInputs(); }

  _resetTouchInputs() {
    for (const k of Object.keys(this.touchState)) this.touchState[k] = false;
    this.touchJust.clear();
    this._buttonPointers.clear();
    this._movePointerId = null;
    this._aimPointerId = null;
    this.moveStick.active = false; this.moveStick.pointerId = null; this.moveStick.x = 0; this.moveStick.y = 0; this.moveStick.mag = 0;
    this.aimStick.active = false; this.aimStick.pointerId = null; this.aimStick.x = 0; this.aimStick.y = 0; this.aimStick.mag = 0;
    this._resetMoveStickVisual();
    this._resetAimStickVisual();
    this.touchUi.root?.querySelectorAll(".tbtn.active").forEach((b) => b.classList.remove("active"));
  }

  // Movement / actions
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

  // Aim helpers for touch aiming
  hasTouchAim() {
    return !!(this.aimStick && this.aimStick.active && this.aimStick.mag > 0.01);
  }
  getTouchAimAngle(fallback = 0) {
    if (this.hasTouchAim()) return this.aimStick.angle;
    return fallback;
  }

  endFrame() {
    this.justPressed.clear();
    this.touchJust.clear();
    this.mouse.justDown = false;
    this.mouse.rightJustDown = false;
  }
}



