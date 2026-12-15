import { resolveBodyWorld, rectsOverlap } from "./Physics.js";

export const ENEMY_CONFIGS = {
  scout: {
    name: "Scout Drone",
    flying: true,
    w: 56, h: 48, scale: 0.46,
    hp: 55, speed: 125, detectRange: 520, attackRange: 380,
    damage: 12, telegraphDur: 0.45, cooldownDur: 1.55,
    shards: 12,
    anims: {
      idle: "SPR_SCOUT_IDLE_001", move: "SPR_SCOUT_MOVE_001", scan: "SPR_SCOUT_SCAN_001",
      attack: "SPR_SCOUT_ATTACK_001", hurt: "SPR_SCOUT_HURT_001", death: "SPR_SCOUT_DEATH_001"
    }
  },
  hunter: {
    name: "Hunter Unit",
    flying: false,
    w: 76, h: 58, scale: 0.51,
    hp: 95, speed: 235, detectRange: 500, attackRange: 105,
    damage: 18, telegraphDur: 0.4, cooldownDur: 1.15,
    shards: 18,
    anims: {
      idle: "SPR_HUNTER_IDLE_001", move: "SPR_HUNTER_WALK_001", run: "SPR_HUNTER_RUN_001",
      telegraph: "SPR_HUNTER_CHARGE_001", attack: "SPR_HUNTER_ATTACK_001",
      hurt: "SPR_HUNTER_HURT_001", death: "SPR_HUNTER_DEATH_001"
    }
  },
  sentinel: {
    name: "Varyn Sentinel",
    flying: true,
    w: 70, h: 74, scale: 0.47,
    hp: 150, maxShield: 65, speed: 95, detectRange: 560, attackRange: 420,
    damage: 16, telegraphDur: 0.55, cooldownDur: 1.75,
    shards: 26,
    anims: {
      idle: "SPR_SENTINEL_IDLE_001", move: "SPR_SENTINEL_SPIN_001", shield: "SPR_SENTINEL_SHIELD_001",
      attack: "SPR_SENTINEL_FIRE_001", phase: "SPR_SENTINEL_PHASE_001",
      hurt: "SPR_SENTINEL_HURT_001", death: "SPR_SENTINEL_DEATH_001"
    }
  },
  stalker: {
    name: "Varyn Stalker",
    flying: false,
    w: 84, h: 64, scale: 0.52,
    hp: 135, speed: 255, detectRange: 540, attackRange: 135,
    damage: 22, telegraphDur: 0.36, cooldownDur: 1.05,
    shards: 24,
    anims: {
      idle: "SPR_STALKER_IDLE_001", move: "SPR_STALKER_WALK_001", run: "SPR_STALKER_RUN_001",
      telegraph: "SPR_STALKER_LUNGE_001", attack: "SPR_STALKER_SLASH_001",
      hurt: "SPR_STALKER_HURT_001", death: "SPR_STALKER_DEATH_001"
    }
  },
  trooper: {
    name: "Security Trooper",
    flying: false,
    w: 44, h: 112, scale: 0.48,
    hp: 110, speed: 155, detectRange: 540, attackRange: 430,
    damage: 14, telegraphDur: 0.38, cooldownDur: 1.35,
    shards: 20,
    anims: {
      idle: "SPR_DARIUS_IDLE_001", move: "SPR_DARIUS_WALK_001", run: "SPR_DARIUS_RUN_001",
      telegraph: "SPR_DARIUS_CROUCH_001", attack: "SPR_DARIUS_FIRE_001",
      hurt: "SPR_DARIUS_HURT_001", death: "SPR_DARIUS_SPECIAL_001"
    }
  },
  turret: {
    name: "Automated Turret",
    flying: true,
    stationary: true,
    w: 54, h: 52, scale: 0.43,
    hp: 100, speed: 0, detectRange: 520, attackRange: 480,
    damage: 13, telegraphDur: 0.42, cooldownDur: 1.25,
    shards: 18,
    anims: {
      idle: "SPR_ARMORED_ORB_IDLE_001", move: "SPR_ARMORED_ORB_IDLE_001",
      telegraph: "SPR_ARMORED_ORB_SHIELD_001", attack: "SPR_ARMORED_ORB_FIRE_001",
      hurt: "SPR_ARMORED_ORB_HURT_001", death: "SPR_ARMORED_ORB_DEATH_001"
    }
  },
  executor_std: {
    name: "Heavy Executor",
    flying: false,
    w: 82, h: 132, scale: 0.50,
    hp: 260, speed: 115, detectRange: 520, attackRange: 170,
    damage: 28, telegraphDur: 0.6, cooldownDur: 1.65,
    shards: 40,
    anims: {
      idle: "SPR_EXECUTOR_STD_IDLE_001", move: "SPR_EXECUTOR_STD_WALK_001",
      telegraph: "SPR_EXECUTOR_STD_VENT_001", attack: "SPR_EXECUTOR_STD_MELEE_001",
      slam: "SPR_EXECUTOR_STD_SLAM_001", rage: "SPR_EXECUTOR_STD_RAGE_001",
      hurt: "SPR_EXECUTOR_STD_HURT_001", death: "SPR_EXECUTOR_STD_DEATH_001"
    }
  }
};

export class Enemy {
  constructor(type, x, y, patrolMinX, patrolMaxX) {
    const cfg = ENEMY_CONFIGS[type] || ENEMY_CONFIGS.scout;
    this.type = type;
    this.cfg = cfg;
    this.x = x;
    this.y = y;
    this.spawnY = y;
    this.w = cfg.w;
    this.h = cfg.h;
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.patrolMinX = patrolMinX ?? (x - 160);
    this.patrolMaxX = patrolMaxX ?? (x + 160);

    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.shield = cfg.maxShield || 0;
    this.state = "patrol"; // patrol, chase, telegraph, attack, cooldown, stunned, hurt, death
    this.stateTimer = 0;
    this.stunTimer = 0;
    this.hurtTimer = 0;
    this.animTime = Math.random() * 2;
    this.animName = cfg.anims.idle;
    this.dead = false;
    this.deathDone = false;
    this.rewarded = false;
    this.onGround = false;
    this.attackDidHit = false;
  }

  getHitbox() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  applyEmpStun(duration = 2.6) {
    if (this.dead) return;
    this.shield = 0;
    this.stunTimer = Math.max(this.stunTimer, duration);
    this.state = "stunned";
    this.stateTimer = duration;
    this.takeDamage(28, 0, "emp");
  }

  takeDamage(amount, knockDir = 0, source = "ranged") {
    if (this.dead) return 0;
    let dmg = amount;
    if (this.shield > 0) {
      if (source === "melee" || source === "emp") {
        this.shield = Math.max(0, this.shield - dmg * 1.4);
      } else {
        this.shield = Math.max(0, this.shield - dmg * 0.5);
        dmg = Math.round(dmg * 0.3);
      }
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtTimer = 0.22;
    if (knockDir && this.type !== "executor_std") this.vx = knockDir * 130;
    if (this.hp <= 0) {
      this.dead = true;
      this.state = "death";
      this.stateTimer = 0;
      this.vx = 0;
    }
    return dmg;
  }

  update(dt, world, player, fx, callbacks) {
    this.animTime += dt;
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);

    if (this.dead) {
      this.stateTimer += dt;
      this.animName = this.cfg.anims.death;
      if (!this.cfg.flying) {
        this.vy = Math.min(900, this.vy + 1500 * dt);
        resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
      }
      if (this.stateTimer >= 0.85 && !this.deathDone) {
        this.deathDone = true;
        fx.spawnVfx("explosion", this.x + this.w * 0.5, this.y + this.h * 0.5, 0.75);
        callbacks.audio.playSfx("explosion");
      }
      return;
    }

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vx *= 0.85;
      this.animName = this.cfg.anims.hurt;
      if (!this.cfg.flying) {
        this.vy = Math.min(900, this.vy + 1500 * dt);
        resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
      }
      if (this.stunTimer <= 0) this.state = "chase";
      return;
    }

    const cx = this.x + this.w * 0.5;
    const cy = this.y + this.h * 0.5;
    const px = player.x + player.w * 0.5;
    const py = player.y + player.h * 0.5;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);

    if (this.state === "patrol") {
      const targetDir = this.facing;
      this.vx = this.cfg.stationary ? 0 : targetDir * this.cfg.speed * 0.55;
      if (!this.cfg.stationary) {
        if (this.x <= this.patrolMinX) this.facing = 1;
        else if (this.x + this.w >= this.patrolMaxX) this.facing = -1;
      }
      this.animName = this.cfg.anims.move || this.cfg.anims.idle;
      if (dist <= this.cfg.detectRange && !player.dead) {
        this.state = "chase";
      }
    } else if (this.state === "chase") {
      this.facing = dx >= 0 ? 1 : -1;
      if (dist > this.cfg.detectRange * 1.65) {
        this.state = "patrol";
      } else if (dist <= this.cfg.attackRange && Math.abs(dy) < 190) {
        this.state = "telegraph";
        this.stateTimer = this.cfg.telegraphDur;
        this.attackDidHit = false;
        this.vx = 0;
      } else {
        this.vx = this.cfg.stationary ? 0 : this.facing * this.cfg.speed;
        this.animName = this.cfg.anims.run || this.cfg.anims.move;
      }
    } else if (this.state === "telegraph") {
      this.vx *= 0.8;
      this.facing = dx >= 0 ? 1 : -1;
      this.stateTimer -= dt;
      this.animName = this.cfg.anims.telegraph || this.cfg.anims.scan || this.cfg.anims.idle;
      if (this.stateTimer <= 0) {
        this.state = "attack";
        this.stateTimer = 0.42;
        if (this.type === "hunter" || this.type === "stalker") {
          this.vx = this.facing * this.cfg.speed * 1.9;
          if (this.onGround) this.vy = -240;
        }
      }
    } else if (this.state === "attack") {
      this.stateTimer -= dt;
      this.animName = this.cfg.anims.attack;
      if (!this.attackDidHit) {
        if (this.type === "scout" || this.type === "sentinel" || this.type === "trooper" || this.type === "turret") {
          this.attackDidHit = true;
          const ang = Math.atan2(py - cy, px - cx);
          fx.spawnProjectile({
            x: cx + this.facing * 24,
            y: cy - 6,
            angle: ang,
            speed: this.type === "trooper" || this.type === "turret" ? 650 : 540,
            damage: this.cfg.damage,
            team: "enemy",
            color: this.type === "sentinel" ? "#3de8ff" : "#f97316",
            kind: "bolt",
            radius: 6
          });
          callbacks.audio.playSfx(this.type === "trooper" || this.type === "turret" ? "rifle" : "pistol");
        } else {
          // Melee lunge / slam hitbox
          const reach = { x: this.x - 16, y: this.y - 8, w: this.w + 32, h: this.h + 12 };
          if (rectsOverlap(reach, player)) {
            this.attackDidHit = true;
            const res = player.takeDamage(this.cfg.damage, this.facing);
            if (res === true) {
              fx.spawnPopup(`-${this.cfg.damage}`, player.x + 20, player.y, "#ef4444");
              callbacks.audio.playSfx("playerHurt");
              world.camera.shake(7, 0.18);
            } else if (res === "blocked") {
              callbacks.audio.playSfx("shield");
            }
          }
        }
      }
      if (this.stateTimer <= 0) {
        this.state = "cooldown";
        this.stateTimer = this.cfg.cooldownDur;
      }
    } else if (this.state === "cooldown") {
      this.vx *= 0.85;
      this.stateTimer -= dt;
      this.animName = this.cfg.anims.idle;
      if (this.stateTimer <= 0) this.state = "chase";
    }

    if (this.hurtTimer > 0.08) this.animName = this.cfg.anims.hurt;

    // Physics integration
    if (this.cfg.stationary) {
      this.vx = 0;
      this.y = this.spawnY;
    } else if (this.cfg.flying) {
      this.x += this.vx * dt;
      const targetHoverY = this.spawnY + Math.sin(this.animTime * 2.5) * 14;
      this.y += (targetHoverY - this.y) * Math.min(1, dt * 4);
      this.x = Math.max(20, Math.min(world.width - this.w - 20, this.x));
    } else {
      this.vy = Math.min(920, this.vy + 1580 * dt);
      resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
      this.x = Math.max(20, Math.min(world.width - this.w - 20, this.x));
    }
  }

  render(ctx, assets) {
    if (this.deathDone) return;
    const info = assets.getSprite(this.animName);
    let frame = 0;
    if (info) {
      if (this.dead) frame = Math.min(info.frames - 1, Math.floor(this.stateTimer * 10));
      else frame = Math.floor(this.animTime * 10) % info.frames;
    }
    const drawX = this.x + this.w * 0.5;
    const drawY = info?.anchorBottom ? (this.y + this.h) : (this.y + this.h * 0.5);
    assets.drawSpriteFrame(ctx, this.animName, frame, drawX, drawY, this.facing, this.cfg.scale, 1);

    // Distinct red security visor indicator for Security Troopers
    if (this.type === "trooper" && !this.dead) {
      ctx.save();
      ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
      ctx.fillRect(drawX + this.facing * 2 - 5, this.y + 18, 10, 4);
      ctx.restore();
    }

    // Shield bubble if active
    if (this.shield > 0 && !this.dead) {
      assets.drawVfxFrame(ctx, "VFX_SHIELD_HEX_001", Math.floor(this.animTime * 7) % 6, drawX, this.y + this.h * 0.5, 0.72, 0, 0.55);
    }

    // Telegraph indicator
    if (this.state === "telegraph" && !this.dead) {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, this.y - 12, 8 + Math.sin(this.animTime * 24) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Overhead HP bar when damaged
    if (!this.dead && this.hp < this.maxHp) {
      const bw = Math.max(46, this.w);
      const bx = drawX - bw * 0.5;
      const by = this.y - 14;
      ctx.fillStyle = "rgba(8,12,16,0.85)";
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = this.shield > 0 ? "#3de8ff" : "#ef4444";
      ctx.fillRect(bx, by, bw * (this.hp / this.maxHp), 5);
    }
  }
}
