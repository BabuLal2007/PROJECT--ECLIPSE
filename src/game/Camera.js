export class Camera {
  constructor(viewW = 1280, viewH = 720) {
    this.viewW = viewW;
    this.viewH = viewH;
    this.x = 0;
    this.y = 0;
    this.worldW = 3600;
    this.worldH = 900;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.shakeEnabled = true;
  }

  setBounds(w, h) {
    this.worldW = Math.max(this.viewW, w);
    this.worldH = Math.max(this.viewH, h);
  }

  snap(targetX, targetY) {
    this.x = Math.max(0, Math.min(this.worldW - this.viewW, targetX - this.viewW * 0.42));
    this.y = Math.max(0, Math.min(this.worldH - this.viewH, targetY - this.viewH * 0.56));
  }

  shake(mag, dur = 0.25) {
    if (!this.shakeEnabled) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  update(dt, targetX, targetY, facing = 1, aimOffsetX = 0) {
    const lookX = facing * 90 + Math.max(-120, Math.min(120, aimOffsetX * 0.22));
    const desiredX = targetX + lookX - this.viewW * 0.45;
    const desiredY = targetY - this.viewH * 0.58;
    const lerp = 1 - Math.exp(-7.5 * dt);
    this.x += (desiredX - this.x) * lerp;
    this.y += (desiredY - this.y) * lerp;
    this.x = Math.max(0, Math.min(this.worldW - this.viewW, this.x));
    this.y = Math.max(0, Math.min(this.worldH - this.viewH, this.y));

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) {
        this.shakeTime = 0;
        this.shakeMag = 0;
      }
    }
  }

  getOffset() {
    let sx = 0, sy = 0;
    if (this.shakeTime > 0 && this.shakeMag > 0) {
      sx = (Math.random() * 2 - 1) * this.shakeMag;
      sy = (Math.random() * 2 - 1) * this.shakeMag;
    }
    return { x: Math.round(this.x + sx), y: Math.round(this.y + sy) };
  }
}
