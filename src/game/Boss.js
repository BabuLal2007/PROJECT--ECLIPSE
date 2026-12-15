import { resolveBodyWorld, rectsOverlap } from "./Physics.js";

export const BOSS_DEFS = {
  warden: {
    name: "THE WARDEN",
    subtitle: "VARYN ARCHIVE GUARDIAN",
    w: 112, h: 174, scale: 0.55,
    hp: 1100,
    flying: false,
    shards: 120,
    anims: {
      idle: "SPR_WARDEN_IDLE_001",
      walk: "SPR_WARDEN_WALK_001",
      charge: "SPR_WARDEN_CHARGE_001",
      slash: "SPR_WARDEN_SLASH_001",
      barrage: "SPR_WARDEN_BARRAGE_001",
      shield: "SPR_WARDEN_SHIELD_001",
      phase: "SPR_WARDEN_PHASE_001",
      hurt: "SPR_WARDEN_HURT_001",
      death: "SPR_WARDEN_DEATH_001"
    }
  },
  sentinel_boss: {
    name: "THE SENTINEL",
    subtitle: "ARCHITECT DEFENSE MATRIX",
    w: 98, h: 108, scale: 0.63,
    hp: 1450,
    flying: true,
    shards: 160,
    anims: {
      idle: "SPR_SENTINEL_IDLE_001",
      walk: "SPR_SENTINEL_SPIN_001",
      charge: "SPR_SENTINEL_UNFOLD_001",
      slash: "SPR_SENTINEL_PULSE_001",
      barrage: "SPR_SENTINEL_FIRE_001",
      shield: "SPR_SENTINEL_SHIELD_001",
      phase: "SPR_SENTINEL_PHASE_001",
      hurt: "SPR_SENTINEL_HURT_001",
      death: "SPR_SENTINEL_DEATH_001"
    }
  },
  executor_boss: {
    name: "THE EXECUTOR",
    subtitle: "ECLIPSE CORE DREADNOUGHT",
    w: 124, h: 186, scale: 0.57,
    hp: 1900,
    flying: false,
    shards: 250,
    anims: {
      idle: "SPR_EXECUTOR_IDLE_001",
      walk: "SPR_EXECUTOR_WALK_001",
      slam: "SPR_EXECUTOR_JETSLAM_001",
      shockwave: "SPR_EXECUTOR_SHOCKWAVE_001",
      arcs: "SPR_EXECUTOR_ARCS_001",
      beam: "SPR_EXECUTOR_BEAM_001",
      phase: "SPR_EXECUTOR_ENRAGED_001",
      weakpoint: "SPR_EXECUTOR_WEAKPOINT_001",
      hurt: "SPR_EXECUTOR_HURT_001",
      death: "SPR_EXECUTOR_DEATH_001"
    }
  },
  warden_apex: {
    name: "WARDEN MK-II",
    subtitle: "VARYN THRESHOLD ENFORCER",
    w: 112, h: 174, scale: 0.56,
    hp: 1550,
    flying: false,
    shards: 180,
    anims: {
      idle: "SPR_WARDEN_IDLE_001",
      walk: "SPR_WARDEN_WALK_001",
      charge: "SPR_WARDEN_CHARGE_001",
      slash: "SPR_WARDEN_SLASH_001",
      barrage: "SPR_WARDEN_BARRAGE_001",
      shield: "SPR_WARDEN_SHIELD_001",
      phase: "SPR_WARDEN_PHASE_001",
      hurt: "SPR_WARDEN_HURT_001",
      death: "SPR_WARDEN_DEATH_001"
    }
  },
  executor_apex: {
    name: "AEGIS DREADNOUGHT",
    subtitle: "VOSS CITADEL GUARDIAN",
    w: 124, h: 186, scale: 0.58,
    hp: 1950,
    flying: false,
    shards: 240,
    anims: {
      idle: "SPR_EXECUTOR_IDLE_001",
      walk: "SPR_EXECUTOR_WALK_001",
      slam: "SPR_EXECUTOR_JETSLAM_001",
      shockwave: "SPR_EXECUTOR_SHOCKWAVE_001",
      arcs: "SPR_EXECUTOR_ARCS_001",
      beam: "SPR_EXECUTOR_BEAM_001",
      phase: "SPR_EXECUTOR_ENRAGED_001",
      weakpoint: "SPR_EXECUTOR_WEAKPOINT_001",
      hurt: "SPR_EXECUTOR_HURT_001",
      death: "SPR_EXECUTOR_DEATH_001"
    }
  },
  sentinel_apex: {
    name: "SOVEREIGN SENTINEL",
    subtitle: "ARCHITECT CORE MATRIX",
    w: 98, h: 108, scale: 0.65,
    hp: 2150,
    flying: true,
    shards: 260,
    anims: {
      idle: "SPR_SENTINEL_IDLE_001",
      walk: "SPR_SENTINEL_SPIN_001",
      charge: "SPR_SENTINEL_UNFOLD_001",
      slash: "SPR_SENTINEL_PULSE_001",
      barrage: "SPR_SENTINEL_FIRE_001",
      shield: "SPR_SENTINEL_SHIELD_001",
      phase: "SPR_SENTINEL_PHASE_001",
      hurt: "SPR_SENTINEL_HURT_001",
      death: "SPR_SENTINEL_DEATH_001"
    }
  },
  eclipse_harbinger: {
    name: "ECLIPSE HARBINGER",
    subtitle: "OMEGA CASCADE AVATAR",
    w: 128, h: 190, scale: 0.60,
    hp: 2650,
    threePhase: true,
    flying: false,
    shards: 500,
    anims: {
      idle: "SPR_EXECUTOR_IDLE_001",
      walk: "SPR_EXECUTOR_WALK_001",
      slam: "SPR_EXECUTOR_JETSLAM_001",
      shockwave: "SPR_EXECUTOR_SHOCKWAVE_001",
      arcs: "SPR_EXECUTOR_ARCS_001",
      beam: "SPR_EXECUTOR_BEAM_001",
      phase: "SPR_EXECUTOR_ENRAGED_001",
      weakpoint: "SPR_EXECUTOR_WEAKPOINT_001",
      hurt: "SPR_EXECUTOR_HURT_001",
      death: "SPR_EXECUTOR_DEATH_001"
    }
  }
};

export class Boss {
  constructor(bossId, x, y, arenaMinX, arenaMaxX) {
    const def = BOSS_DEFS[bossId];
    this.id = bossId;
    this.def = def;
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.arenaMinX = arenaMinX;
    this.arenaMaxX = arenaMaxX;

    this.hp = def.hp;
    this.maxHp = def.hp;
    this.phase = 1;
    this.state = "idle"; // idle, pursue, telegraph, attack, recover, phaseShift, death
    this.pattern = "";
    this.stateTimer = 0.9;
    this.shieldUp = false;
    this.weakpointExposed = false;
    this.statusText = "ARMOR INTEGRITY NOMINAL";
    this.animTime = 0;
    this.animName = def.anims.idle;
    this.dead = false;
    this.deathDone = false;
    this.hitDone = false;
    this.onGround = false;
  }

  getHitbox() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  takeDamage(amount, hitX, hitY, source = "ranged") {
    if (this.dead) return 0;
    let mult = 1.0;
    if (this.shieldUp) {
      if (source === "emp") {
        this.shieldUp = false;
        this.weakpointExposed = true;
        this.statusText = "SHIELD DISRUPTED — WEAKPOINT EXPOSED!";
        mult = 1.5;
      } else if (source === "melee") {
        this.shieldUp = false;
        mult = 1.1;
      } else {
        return 0; // Frontal projectile blocked by boss shield
      }
    } else if (this.weakpointExposed) {
      mult = 2.0;
    }

    const dmg = Math.round(amount * mult);
    this.hp = Math.max(0, this.hp - dmg);

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.55) {
      this.phase = 2;
      this.state = "phaseShift";
      this.stateTimer = 1.35;
      this.shieldUp = false;
      this.weakpointExposed = false;
      this.statusText = "PHASE 02 // CORE OVERLOAD";
      this.vx = 0;
    } else if (this.def.threePhase && this.phase === 2 && this.hp > 0 && this.hp <= this.maxHp * 0.28) {
      this.phase = 3;
      this.state = "phaseShift";
      this.stateTimer = 1.45;
      this.shieldUp = true;
      this.weakpointExposed = false;
      this.statusText = "PHASE 03 // OMEGA SINGULARITY — USE EMP!";
      this.vx = 0;
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.state = "death";
      this.stateTimer = 0;
      this.shieldUp = false;
      this.weakpointExposed = false;
      this.vx = 0;
      this.statusText = "CRITICAL CONTAINMENT FAILURE";
    }
    return dmg;
  }

  update(dt, world, player, fx, callbacks) {
    this.animTime += dt;
    if (this.dead) {
      this.stateTimer += dt;
      this.animName = this.def.anims.death;
      if (!this.def.flying) {
        this.vy = Math.min(900, this.vy + 1500 * dt);
        resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
      }
      if (this.stateTimer >= 1.25 && !this.deathDone) {
        this.deathDone = true;
        fx.spawnVfx("explosion", this.x + this.w * 0.5, this.y + this.h * 0.5, 1.45);
        world.camera.shake(12, 0.45);
        callbacks.audio.playSfx("explosion");
        callbacks.onBossDefeated(this);
      }
      return;
    }

    const cx = this.x + this.w * 0.5;
    const cy = this.y + this.h * 0.5;
    const px = player.x + player.w * 0.5;
    const py = player.y + player.h * 0.5;
    const dx = px - cx;
    const dist = Math.abs(dx);

    if (this.state === "phaseShift") {
      this.stateTimer -= dt;
      this.animName = this.def.anims.phase;
      if (this.stateTimer <= 0) {
        fx.spawnVfx("emp", cx, cy, 1.2);
        this.state = "pursue";
        this.stateTimer = 1.0;
      }
      return;
    }

    if (this.state === "idle" || this.state === "pursue") {
      this.facing = dx >= 0 ? 1 : -1;
      this.stateTimer -= dt;
      const moveSpd = this.phase === 2 ? 155 : 115;
      this.vx = dist > 150 ? this.facing * moveSpd : 0;
      this.animName = Math.abs(this.vx) > 20 ? this.def.anims.walk : this.def.anims.idle;

      if (this.stateTimer <= 0) {
        this.chooseAttack(dist);
      }
    } else if (this.state === "telegraph") {
      this.vx *= 0.85;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = "attack";
        this.hitDone = false;
        this.stateTimer = this.pattern === "barrage" || this.pattern === "beam" ? 0.95 : 0.55;
        if (this.pattern === "slam" && !this.def.flying) {
          this.vy = -480;
          this.vx = this.facing * 320;
        }
      }
    } else if (this.state === "attack") {
      this.stateTimer -= dt;
      this.executeAttack(dt, world, player, fx, callbacks);
      if (this.stateTimer <= 0) {
        this.state = "recover";
        this.shieldUp = false;
        this.weakpointExposed = this.pattern === "beam" || this.pattern === "slam" || this.pattern === "barrage";
        this.stateTimer = this.weakpointExposed ? 1.55 : 0.95;
        this.statusText = this.weakpointExposed ? "VENTING CORE — WEAKPOINT EXPOSED!" : "RECOVERING";
        this.vx = 0;
      }
    } else if (this.state === "recover") {
      this.vx *= 0.85;
      this.stateTimer -= dt;
      this.animName = this.def.anims.weakpoint || this.def.anims.hurt || this.def.anims.idle;
      if (this.stateTimer <= 0) {
        this.weakpointExposed = false;
        this.statusText = this.phase === 2 ? "PHASE 02 // AGGRESSIVE" : "ARMOR INTEGRITY NOMINAL";
        this.state = "pursue";
        this.stateTimer = this.phase === 2 ? 0.8 : 1.15;
      }
    }

    // Movement & arena clamping
    if (this.def.flying) {
      this.x += this.vx * dt;
      const hoverY = this.baseY + Math.sin(this.animTime * 2.2) * 20;
      this.y += (hoverY - this.y) * Math.min(1, dt * 3.5);
    } else {
      this.vy = Math.min(950, this.vy + 1500 * dt);
      resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
    }
    this.x = Math.max(this.arenaMinX, Math.min(this.arenaMaxX - this.w, this.x));
  }

  chooseAttack(dist) {
    this.state = "telegraph";
    this.weakpointExposed = false;
    this.shieldUp = false;
    const r = Math.random();

    if (this.id === "warden") {
      if (dist < 175 && r < 0.45) {
        this.pattern = "slash";
        this.animName = this.def.anims.slash;
        this.stateTimer = 0.5;
        this.statusText = "TELEGRAPH: ENERGY CLEAVE";
      } else if (this.phase === 2 && r < 0.72) {
        this.pattern = "barrage";
        this.animName = this.def.anims.barrage;
        this.stateTimer = 0.6;
        this.statusText = "TELEGRAPH: CANNON BARRAGE";
      } else if (r > 0.78) {
        this.pattern = "shield";
        this.shieldUp = true;
        this.animName = this.def.anims.shield;
        this.stateTimer = 0.55;
        this.statusText = "HEX SHIELD ACTIVE (USE EMP / BLADE)";
      } else {
        this.pattern = "orb";
        this.animName = this.def.anims.charge;
        this.stateTimer = 0.55;
        this.statusText = "TELEGRAPH: PLASMA ORB";
      }
    } else if (this.id === "sentinel_boss") {
      if (r < 0.35) {
        this.pattern = "phase_blink";
        this.animName = this.def.anims.phase;
        this.stateTimer = 0.55;
        this.statusText = "TELEGRAPH: PHASE SHIFT";
      } else if (r < 0.72) {
        this.pattern = "barrage";
        this.animName = this.def.anims.barrage;
        this.stateTimer = 0.55;
        this.statusText = "TELEGRAPH: ARCHITECT VOLLEY";
      } else {
        this.pattern = "shield";
        this.shieldUp = true;
        this.animName = this.def.anims.shield;
        this.stateTimer = 0.55;
        this.statusText = "SENTINEL BARRIER ACTIVE (USE EMP)";
      }
    } else {
      // Executor Boss
      if (dist < 220 && r < 0.4) {
        this.pattern = "shockwave";
        this.animName = this.def.anims.shockwave;
        this.stateTimer = 0.65;
        this.statusText = "TELEGRAPH: SEISMIC SLAM";
      } else if (r < 0.7) {
        this.pattern = "beam";
        this.animName = this.def.anims.beam;
        this.stateTimer = 0.75;
        this.statusText = "TELEGRAPH: THERMAL REACTOR BEAM";
      } else if (this.phase === 2 && r < 0.88) {
        this.pattern = "arcs";
        this.animName = this.def.anims.arcs;
        this.stateTimer = 0.65;
        this.statusText = "TELEGRAPH: HIGH-VOLTAGE ARCS";
      } else {
        this.pattern = "slam";
        this.animName = this.def.anims.slam;
        this.stateTimer = 0.6;
        this.statusText = "TELEGRAPH: JET LEAP SLAM";
      }
    }
  }

  executeAttack(dt, world, player, fx, callbacks) {
    const cx = this.x + this.w * 0.5;
    const cy = this.y + this.h * 0.48;
    const px = player.x + player.w * 0.5;
    const py = player.y + player.h * 0.5;

    if (this.pattern === "slash" || this.pattern === "shockwave") {
      this.animName = this.pattern === "slash" ? this.def.anims.slash : this.def.anims.shockwave;
      if (!this.hitDone && this.stateTimer < 0.35) {
        this.hitDone = true;
        world.camera.shake(9, 0.22);
        const reach = { x: this.x - 45, y: this.y, w: this.w + 90, h: this.h + 10 };
        if (rectsOverlap(reach, player)) {
          player.takeDamage(26, this.facing);
          callbacks.audio.playSfx("playerHurt");
        }
        if (this.pattern === "shockwave") {
          for (const dir of [-1, 1]) {
            fx.spawnProjectile({ x: cx + dir * 30, y: this.y + this.h - 20, angle: dir > 0 ? 0 : Math.PI, speed: 460, damage: 20, team: "enemy", color: "#f97316", kind: "bolt", radius: 10 });
          }
        }
      }
    } else if (this.pattern === "orb") {
      this.animName = this.def.anims.charge;
      if (!this.hitDone) {
        this.hitDone = true;
        const ang = Math.atan2(py - cy, px - cx);
        fx.spawnProjectile({ x: cx + this.facing * 42, y: cy, angle: ang, speed: 560, damage: 22, team: "enemy", color: "#fb923c", kind: "bolt", radius: 11 });
        callbacks.audio.playSfx("bossTelegraph");
      }
    } else if (this.pattern === "barrage" || this.pattern === "arcs") {
      this.animName = this.pattern === "arcs" ? this.def.anims.arcs : this.def.anims.barrage;
      if (Math.floor((this.stateTimer + dt) * 5) !== Math.floor(this.stateTimer * 5)) {
        const baseAng = Math.atan2(py - cy, px - cx) + (Math.random() - 0.5) * 0.25;
        fx.spawnProjectile({ x: cx + this.facing * 35, y: cy - 10, angle: baseAng, speed: 540, damage: 16, team: "enemy", color: this.id === "sentinel_boss" ? "#3de8ff" : "#f59e0b", kind: "bolt", radius: 8 });
        callbacks.audio.playSfx("rifle");
      }
    } else if (this.pattern === "beam") {
      this.animName = this.def.anims.beam;
      if (Math.floor((this.stateTimer + dt) * 10) !== Math.floor(this.stateTimer * 10)) {
        fx.spawnProjectile({ x: cx + this.facing * 50, y: cy - 8, angle: this.facing > 0 ? 0 : Math.PI, speed: 920, damage: 14, team: "enemy", color: "#ef4444", kind: "bolt", radius: 9 });
      }
    } else if (this.pattern === "phase_blink") {
      this.animName = this.def.anims.phase;
      if (!this.hitDone && this.stateTimer < 0.35) {
        this.hitDone = true;
        const targetX = px > (this.arenaMinX + this.arenaMaxX) * 0.5 ? this.arenaMinX + 120 : this.arenaMaxX - 220;
        this.x = targetX;
        this.facing = px >= this.x ? 1 : -1;
        fx.spawnVfx("emp", this.x + this.w * 0.5, cy, 0.9);
        for (let k = -1; k <= 1; k++) {
          fx.spawnProjectile({ x: this.x + this.w * 0.5, y: cy, angle: (this.facing > 0 ? 0 : Math.PI) + k * 0.22, speed: 520, damage: 18, team: "enemy", color: "#3de8ff", kind: "bolt", radius: 8 });
        }
      }
    } else if (this.pattern === "slam") {
      this.animName = this.def.anims.slam;
      if (!this.hitDone && this.onGround && this.stateTimer < 0.3) {
        this.hitDone = true;
        world.camera.shake(11, 0.28);
        fx.spawnVfx("explosion", cx, this.y + this.h - 10, 0.9);
        if (Math.abs(px - cx) < 160 && Math.abs(py - (this.y + this.h)) < 110) {
          player.takeDamage(28, this.facing);
          callbacks.audio.playSfx("playerHurt");
        }
      }
    } else if (this.pattern === "shield") {
      this.animName = this.def.anims.shield;
    }
  }

  render(ctx, assets) {
    if (this.deathDone) return;
    const info = assets.getSprite(this.animName);
    let frame = 0;
    if (info) {
      if (this.dead) frame = Math.min(info.frames - 1, Math.floor(this.stateTimer * 8));
      else frame = Math.floor(this.animTime * 9) % info.frames;
    }
    const drawX = this.x + this.w * 0.5;
    const drawY = info?.anchorBottom ? (this.y + this.h) : (this.y + this.h * 0.5);
    assets.drawSpriteFrame(ctx, this.animName, frame, drawX, drawY, this.facing, this.def.scale, 1);

    if (this.shieldUp && !this.dead) {
      assets.drawVfxFrame(ctx, "VFX_SHIELD_HEX_001", Math.floor(this.animTime * 8) % 6, drawX, this.y + this.h * 0.5, 1.35, 0, 0.72);
    }
    if (this.weakpointExposed && !this.dead) {
      ctx.save();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(drawX, this.y + this.h * 0.42, 22 + Math.sin(this.animTime * 16) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
