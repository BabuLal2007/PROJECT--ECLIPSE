import { rectsOverlap } from "./Physics.js";

export class CombatFXManager {
  constructor() {
    this.projectiles = [];
    this.vfx = [];
    this.popups = [];
    this.maxProjectiles = 160;
    this.maxVfx = 120;
  }

  clear() {
    this.projectiles.length = 0;
    this.vfx.length = 0;
    this.popups.length = 0;
  }

  spawnProjectile(opts) {
    if (this.projectiles.length >= this.maxProjectiles) this.projectiles.shift();
    const speed = opts.speed || 800;
    const angle = opts.angle ?? 0;
    this.projectiles.push({
      x: opts.x,
      y: opts.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius: opts.radius || 7,
      damage: opts.damage || 15,
      team: opts.team || "player",
      color: opts.color || "#3de8ff",
      life: opts.life || 1.6,
      pierce: !!opts.pierce,
      kind: opts.kind || "plasma"
    });
  }

  spawnVfx(type, x, y, scale = 1, angle = 0) {
    if (this.vfx.length >= this.maxVfx) this.vfx.shift();
    const map = {
      muzzle: { id: "VFX_MUZZLE_BLAST_001", dur: 0.22 },
      impact: { id: "VFX_IMPACT_SPARKS_001", dur: 0.34 },
      explosion: { id: "VFX_EXPLOSION_001", dur: 0.56 },
      emp: { id: "VFX_EMP_WAVE_001", dur: 0.52 }
    };
    const spec = map[type] || map.impact;
    this.vfx.push({
      vfxId: spec.id,
      x,
      y,
      scale,
      angle,
      t: 0,
      dur: spec.dur
    });
  }

  spawnPopup(text, x, y, color = "#e6eff6") {
    this.popups.push({ text: String(text), x, y, vy: -42, t: 0, dur: 0.75, color });
  }

  update(dt, world, player, enemies, boss, callbacks) {
    // Update popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.t += dt;
      p.y += p.vy * dt;
      if (p.t >= p.dur) this.popups.splice(i, 1);
    }

    // Update VFX
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      this.vfx[i].t += dt;
      if (this.vfx[i].t >= this.vfx[i].dur) this.vfx.splice(i, 1);
    }

    // Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t = (pr.t || 0) + dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.life <= 0 || pr.x < 0 || pr.x > world.width || pr.y < -120 || pr.y > world.height + 120) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const box = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };

      // Check solid walls & closed doors
      let hitWall = false;
      for (const s of world.platforms) {
        if (!s.oneWay && rectsOverlap(box, s)) { hitWall = true; break; }
      }
      if (!hitWall) {
        for (const d of world.doors) {
          if (!d.open && rectsOverlap(box, d)) { hitWall = true; break; }
        }
      }
      if (hitWall) {
        this.spawnVfx("impact", pr.x, pr.y, 0.55);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.team === "player") {
        let consumed = false;
        for (const e of enemies) {
          if (e.dead) continue;
          if (rectsOverlap(box, e.getHitbox())) {
            const dealt = e.takeDamage(pr.damage, Math.sign(pr.vx), "ranged");
            this.spawnVfx("impact", pr.x, pr.y, 0.65);
            this.spawnPopup(dealt > 0 ? dealt : "SHIELD", pr.x, pr.y - 12, dealt > 0 ? "#3de8ff" : "#f59e0b");
            callbacks.audio.playSfx("hit");
            if (!pr.pierce) { consumed = true; break; }
          }
        }
        if (!consumed && boss && !boss.dead && rectsOverlap(box, boss.getHitbox())) {
          const dealt = boss.takeDamage(pr.damage, pr.x, pr.y, "ranged");
          this.spawnVfx("impact", pr.x, pr.y, 0.75);
          this.spawnPopup(dealt > 0 ? dealt : "SHIELD", pr.x, pr.y - 14, dealt > 1.5 * pr.damage ? "#fde047" : (dealt > 0 ? "#3de8ff" : "#f59e0b"));
          callbacks.audio.playSfx("hit");
          consumed = true;
        }
        if (consumed) this.projectiles.splice(i, 1);
      } else {
        // Enemy projectile vs Player
        if (!player.dead && rectsOverlap(box, player)) {
          const res = player.takeDamage(pr.damage, Math.sign(pr.vx));
          if (res === "blocked") {
            this.spawnVfx("impact", pr.x, pr.y, 0.7);
            this.spawnPopup("BLOCKED", player.x + 20, player.y, "#3de8ff");
            callbacks.audio.playSfx("shield");
            // Reflect bolt if shield active!
            pr.team = "player";
            pr.vx = -pr.vx * 1.15;
            pr.vy = -pr.vy * 0.4;
            pr.color = "#3de8ff";
            continue;
          } else if (res === true) {
            this.spawnVfx("impact", pr.x, pr.y, 0.7);
            this.spawnPopup(`-${pr.damage}`, player.x + 20, player.y, "#ef4444");
            callbacks.audio.playSfx("playerHurt");
            world.camera.shake(6, 0.16);
            this.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  render(ctx, assets) {
    // Draw projectiles
    for (const pr of this.projectiles) {
      if (pr.kind === "plasma") {
        const frame = Math.floor((pr.t || 0) * 18) % 6;
        assets.drawVfxFrame(ctx, "VFX_PLASMA_BOLT_001", frame, pr.x, pr.y, 0.55, pr.angle, 1);
      } else {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.angle);
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.radius * 1.9, pr.radius * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw VFX
    for (const v of this.vfx) {
      const info = assets.getVfx(v.vfxId);
      if (!info) continue;
      const frame = Math.min(info.frames - 1, Math.floor((v.t / v.dur) * info.frames));
      assets.drawVfxFrame(ctx, v.vfxId, frame, v.x, v.y, v.scale, v.angle, 1);
    }

    // Draw floating damage popups
    ctx.save();
    ctx.font = "bold 13px Consolas, monospace";
    ctx.textAlign = "center";
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.dur);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}
