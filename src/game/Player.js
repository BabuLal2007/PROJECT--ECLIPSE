import { resolveBodyWorld, rectsOverlap } from "./Physics.js";

export const WEAPON_DEFS = {
  pistol: {
    id: "pistol",
    name: "PULSE PISTOL",
    icon: "wpn_pulse_pistol",
    damage: 20,
    fireRate: 0.24,
    magSize: 12,
    reloadTime: 0.95,
    projSpeed: 980,
    infiniteReserve: true,
    color: "#3de8ff",
    hint: "[LMB] SEMI-AUTO · [R] RELOAD"
  },
  rifle: {
    id: "rifle",
    name: "PLASMA RIFLE",
    icon: "wpn_plasma_rifle",
    damage: 28,
    fireRate: 0.13,
    magSize: 36,
    reloadTime: 1.35,
    projSpeed: 1180,
    infiniteReserve: false,
    color: "#5ff2ff",
    hint: "[LMB] FULL AUTO · [R] RELOAD"
  }
};

export class Player {
  constructor(saveData) {
    saveData = saveData || {};
    this.x = 120;
    this.y = 400;
    this.w = 42;
    this.h = 114;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.aimAngle = 0;

    this.onGround = false;
    this.wasOnGround = false;
    this.coyoteTime = 0;
    this.jumpBuffer = 0;
    this.lastPlatform = null;
    this.standingPlatform = null;

    this.hp = saveData.hp || 100;
    this.maxHp = 100 + (saveData.upgrades?.armorHp || 0) * 25;
    this.energy = saveData.energy || 100;
    this.maxEnergy = 100 + (saveData.upgrades?.energyCap || 0) * 25;
    this.shards = saveData.shards || 0;

    this.weaponsUnlocked = [...(saveData.weaponsUnlocked || ["pistol"])];
    this.equipmentUnlocked = [...(saveData.equipmentUnlocked || [])];
    this.selectedWeapon = saveData.selectedWeapon || "pistol";
    this.upgrades = { ...(saveData.upgrades || {}) };

    this.ammo = {
      pistol: { mag: saveData.ammo?.pistol?.mag ?? 12, reserve: 999 },
      rifle: { mag: saveData.ammo?.rifle?.mag ?? 36, reserve: saveData.ammo?.rifle?.reserve ?? 144 }
    };

    // Action states & timers
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.reloading = false;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.meleeTimer = 0;
    this.meleeCooldown = 0;
    this.meleeHitDone = false;
    this.empCooldown = 0;
    this.shieldActive = false;
    this.invulnTimer = 0;
    this.hurtTimer = 0;
    this.landTimer = 0;
    this.scanTimer = 0;
    this.dropThroughTimer = 0;
    this.crouching = false;
    this.interactAnimTimer = 0;
    this.dead = false;
    this.deathTimer = 0;

    this.animTime = 0;
    this.animName = "SPR_KAEL_IDLE_001";
    this.footstepTimer = 0;
  }

  refreshStatsFromUpgrades() {
    const prevMaxHp = this.maxHp;
    this.maxHp = 100 + (this.upgrades.armorHp || 0) * 25;
    if (this.maxHp > prevMaxHp) this.hp += (this.maxHp - prevMaxHp);
    this.maxEnergy = 100 + (this.upgrades.energyCap || 0) * 25;
  }

  hasEquipment(id) {
    return this.equipmentUnlocked.includes(id);
  }

  unlockWeapon(id) {
    if (!this.weaponsUnlocked.includes(id)) {
      this.weaponsUnlocked.push(id);
      this.selectedWeapon = id;
      return true;
    }
    return false;
  }

  unlockEquipment(id) {
    if (!this.equipmentUnlocked.includes(id)) {
      this.equipmentUnlocked.push(id);
      return true;
    }
    return false;
  }

  getWeaponDamage(wpnId = this.selectedWeapon) {
    const base = WEAPON_DEFS[wpnId]?.damage || 20;
    const bonus = wpnId === "rifle" ? (this.upgrades.rifleDmg || 0) * 6 : (this.upgrades.pistolDmg || 0) * 5;
    return base + bonus;
  }

  getMeleeDamage() {
    return 52 + (this.upgrades.bladeDmg || 0) * 14;
  }

  takeDamage(amount, knockDir = 0) {
    if (this.dead || this.invulnTimer > 0 || this.dodgeTimer > 0) return false;
    if (this.shieldActive && this.energy >= 12) {
      this.energy = Math.max(0, this.energy - 14);
      this.invulnTimer = 0.18;
      return "blocked";
    }
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.28;
    this.invulnTimer = 0.65;
    if (knockDir) this.vx = knockDir * 240;
    this.vy = -170;
    if (this.hp <= 0) {
      this.dead = true;
      this.deathTimer = 0;
      this.reloading = false;
      this.shieldActive = false;
    }
    return true;
  }

  update(dt, input, world, callbacks) {
    this.animTime += dt;
    if (this.dead) {
      this.deathTimer += dt;
      this.vx *= 0.85;
      this.vy = Math.min(950, this.vy + 1650 * dt);
      resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
      this.animName = "SPR_KAEL_DEATH_001";
      return;
    }

    // Cooldowns & regen
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    this.empCooldown = Math.max(0, this.empCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);
    this.scanTimer = Math.max(0, this.scanTimer - dt);
    this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    this.interactAnimTimer = Math.max(0, this.interactAnimTimer - dt);
    this.dropThrough = this.dropThroughTimer > 0;

    // Energy shield (Chapter 6+)
    this.shieldActive = this.hasEquipment("shield") && input.shieldHeld() && this.energy > 4 && this.dodgeTimer <= 0 && this.meleeTimer <= 0;
    if (this.shieldActive) {
      this.energy = Math.max(0, this.energy - 18 * dt);
    } else {
      this.energy = Math.min(this.maxEnergy, this.energy + 12 * dt);
    }

    const moveDir = (input.right() ? 1 : 0) - (input.left() ? 1 : 0);

    // Aiming (desktop mouse/keyboard, or mobile virtual aim joystick).
    const camOff = world.camera.getOffset();
    const centerX = this.x + this.w * 0.5;
    const centerY = this.y + this.h * 0.42;
    const touchMode = callbacks.touchMode === "on" || (callbacks.touchMode === "auto" && input.isTouchDevice);
    const hasTouchAim = typeof input.hasTouchAim === "function" && input.hasTouchAim();
    if (hasTouchAim) {
      // Right-side virtual aim joystick controls gun direction (up/down/diagonal supported).
      this.aimAngle = input.getTouchAimAngle(this.aimAngle);
      if (this.dodgeTimer <= 0) this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    } else if (touchMode) {
      // Touch controls visible but aim joystick not actively aimed: keep aim aligned to facing/movement.
      if (this.dodgeTimer <= 0 && !input.fireHeld() && moveDir !== 0) this.facing = moveDir;
      this.aimAngle = this.facing > 0 ? 0 : Math.PI;
    } else {
      const worldMouseX = input.mouse.x + camOff.x;
      const worldMouseY = input.mouse.y + camOff.y;
      this.aimAngle = Math.atan2(worldMouseY - centerY, worldMouseX - centerX);
      if (this.dodgeTimer <= 0) {
        if (input.fireHeld() || input.fireJust()) {
          this.facing = worldMouseX >= centerX ? 1 : -1;
        } else if (moveDir !== 0) {
          this.facing = moveDir;
        }
      }
    }

    // Weapon switch (Q or 1/2/3)
    const slot = input.weaponSlotJust();
    if (slot === 1 && this.weaponsUnlocked.includes("pistol")) {
      this.selectedWeapon = "pistol"; this.reloading = false; callbacks.audio.playSfx("ui");
    } else if (slot === 2 && this.weaponsUnlocked.includes("rifle")) {
      this.selectedWeapon = "rifle"; this.reloading = false; callbacks.audio.playSfx("ui");
    } else if (slot === 3 && this.hasEquipment("blade") && this.meleeCooldown <= 0 && this.dodgeTimer <= 0) {
      this.meleeTimer = 0.28; this.meleeCooldown = 0.42; this.meleeHitDone = false; callbacks.audio.playSfx("blade");
    } else if (input.switchWeaponJust() && this.weaponsUnlocked.length > 1) {
      const idx = this.weaponsUnlocked.indexOf(this.selectedWeapon);
      this.selectedWeapon = this.weaponsUnlocked[(idx + 1) % this.weaponsUnlocked.length];
      this.reloading = false;
      callbacks.audio.playSfx("ui");
    }

    // Reloading
    const wpn = WEAPON_DEFS[this.selectedWeapon];
    const ammoPool = this.ammo[this.selectedWeapon];
    if (input.reloadJust() && !this.reloading && ammoPool.mag < wpn.magSize && (wpn.infiniteReserve || ammoPool.reserve > 0)) {
      this.reloading = true;
      this.reloadTimer = wpn.reloadTime;
      callbacks.audio.playSfx("reload");
    }
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = wpn.magSize - ammoPool.mag;
        if (wpn.infiniteReserve) {
          ammoPool.mag = wpn.magSize;
        } else {
          const take = Math.min(needed, ammoPool.reserve);
          ammoPool.mag += take;
          ammoPool.reserve -= take;
        }
        this.reloading = false;
      }
    }

    // Drop-through one-way platform or crouch on solid ground
    if (this.onGround && input.downJust() && this.standingPlatform?.oneWay) {
      this.dropThroughTimer = 0.24;
      this.dropThrough = true;
      this.onGround = false;
      this.y += 4;
    }
    const wantsCrouch = this.onGround && input.downHeld() && !this.standingPlatform?.oneWay && this.dodgeTimer <= 0;
    if (wantsCrouch && !this.crouching) {
      this.crouching = true;
      this.y += 32;
      this.h = 82;
    } else if (!wantsCrouch && this.crouching) {
      this.crouching = false;
      this.y -= 32;
      this.h = 114;
    }

    // Dodge dash
    if (input.dodgeJust() && this.dodgeCooldown <= 0 && this.dodgeTimer <= 0 && this.energy >= 18) {
      let dir = this.facing;
      if (input.left()) dir = -1;
      else if (input.right()) dir = 1;
      this.facing = dir;
      this.dodgeTimer = 0.26;
      this.dodgeCooldown = 0.72;
      this.energy -= 18;
      this.vx = dir * 590;
      this.vy = Math.min(this.vy, 0);
      callbacks.audio.playSfx("dodge");
    }

    // Movement horizontal
    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
    } else if (this.hurtTimer > 0.14) {
      this.vx *= 0.9;
    } else {
      const maxSpeed = this.shieldActive ? 175 : 320;
      const targetVx = moveDir * maxSpeed;
      const accel = this.onGround ? 2400 : 1400;
      if (this.vx < targetVx) this.vx = Math.min(targetVx, this.vx + accel * dt);
      else if (this.vx > targetVx) this.vx = Math.max(targetVx, this.vx - accel * dt);
    }

    // Coyote + jump buffer
    if (this.onGround) this.coyoteTime = 0.11;
    else this.coyoteTime = Math.max(0, this.coyoteTime - dt);
    if (input.jumpJust()) this.jumpBuffer = 0.13;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTime > 0 && this.dodgeTimer <= 0) {
      this.vy = -660;
      this.onGround = false;
      this.coyoteTime = 0;
      this.jumpBuffer = 0;
      callbacks.audio.playSfx("jump");
    }
    if (!input.jumpHeld() && this.vy < -240) {
      this.vy *= 0.88;
    }

    // Gravity
    this.vy = Math.min(980, this.vy + 1680 * dt);

    this.wasOnGround = this.onGround;
    resolveBodyWorld(this, dt, world.platforms, world.doors, world.movingPlatforms);
    if (!this.wasOnGround && this.onGround) {
      this.landTimer = 0.14;
      callbacks.audio.playSfx("land");
    }

    // Clamp to level horizontal bounds
    this.x = Math.max(12, Math.min(world.width - this.w - 12, this.x));
    if (this.y > world.height + 140) {
      this.takeDamage(999);
    }

    // Footsteps (surface-aware: stone in Varyn/Core, metal in Colony)
    if (this.onGround && Math.abs(this.vx) > 90 && this.dodgeTimer <= 0) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        const chId = world.chapter?.id || 1;
        const isStone = chId === 3 || chId === 4 || chId === 6 || chId === 8;
        callbacks.audio.playSfx(isStone ? "footstep_stone" : "footstep_metal");
        this.footstepTimer = 0.29;
      }
    }

    // Energy Blade Melee (Chapter 4+)
    if (input.meleeJust() && this.hasEquipment("blade") && this.meleeCooldown <= 0 && this.dodgeTimer <= 0) {
      this.meleeTimer = 0.28;
      this.meleeCooldown = 0.42;
      this.meleeHitDone = false;
      callbacks.audio.playSfx("blade");
    }
    if (this.meleeTimer > 0) {
      this.meleeTimer -= dt;
      if (!this.meleeHitDone && this.meleeTimer <= 0.18) {
        this.meleeHitDone = true;
        const reach = {
          x: this.facing > 0 ? this.x + this.w * 0.4 : this.x - 86,
          y: this.y + 18,
          w: 96,
          h: 74
        };
        callbacks.onPlayerMelee(reach, this.getMeleeDamage());
      }
    }

    // Shooting
    const wantsFire = this.selectedWeapon === "rifle" ? input.fireHeld() : input.fireJust();
    if (wantsFire && !this.reloading && !this.shieldActive && this.fireCooldown <= 0 && this.dodgeTimer <= 0 && this.meleeTimer <= 0) {
      if (ammoPool.mag > 0) {
        ammoPool.mag--;
        this.fireCooldown = wpn.fireRate;
        const muzzleX = centerX + Math.cos(this.aimAngle) * 32;
        const muzzleY = centerY - 6 + Math.sin(this.aimAngle) * 22;
        callbacks.onPlayerFire({
          x: muzzleX,
          y: muzzleY,
          angle: this.aimAngle,
          speed: wpn.projSpeed,
          damage: this.getWeaponDamage(this.selectedWeapon),
          weapon: this.selectedWeapon,
          color: wpn.color
        });
        if (ammoPool.mag === 0 && (wpn.infiniteReserve || ammoPool.reserve > 0)) {
          this.reloading = true;
          this.reloadTimer = wpn.reloadTime;
          callbacks.audio.playSfx("reload");
        }
      } else if (wpn.infiniteReserve || ammoPool.reserve > 0) {
        this.reloading = true;
        this.reloadTimer = wpn.reloadTime;
        callbacks.audio.playSfx("reload");
      }
    }

    // EMP Ability (Chapter 2+)
    if (input.abilityJust() && this.hasEquipment("emp") && this.empCooldown <= 0 && this.energy >= 35) {
      this.energy -= 35;
      this.empCooldown = 4.5;
      callbacks.onPlayerEMP(centerX, centerY);
    }

    // Scanner Pulse (Chapter 1+)
    if (input.scanJust() && this.hasEquipment("scanner") && this.scanTimer <= 0) {
      this.scanTimer = 3.2;
      callbacks.audio.playSfx("scanner");
      callbacks.onPlayerScan(centerX, centerY);
    }

    // Pick animation state
    if (this.hurtTimer > 0.08) this.animName = "SPR_KAEL_HURT_001";
    else if (this.dodgeTimer > 0) this.animName = "SPR_KAEL_DODGE_001";
    else if (this.meleeTimer > 0) this.animName = "SPR_KAEL_MELEE_001";
    else if (this.shieldActive || this.interactAnimTimer > 0) this.animName = "SPR_KAEL_SHIELD_001";
    else if (this.crouching) this.animName = "SPR_KAEL_LAND_001";
    else if (!this.onGround) this.animName = "SPR_KAEL_JUMP_001";
    else if (this.landTimer > 0 && Math.abs(this.vx) < 40) this.animName = "SPR_KAEL_LAND_001";
    else if (this.reloading) this.animName = "SPR_KAEL_RELOAD_001";
    else if (this.fireCooldown > 0 || input.fireHeld()) {
      this.animName = this.selectedWeapon === "rifle" ? "SPR_KAEL_FIRE_RIFLE_001" : "SPR_KAEL_FIRE_PISTOL_001";
    }
    else if (Math.abs(this.vx) > 220) this.animName = "SPR_KAEL_RUN_001";
    else if (Math.abs(this.vx) > 25) this.animName = "SPR_KAEL_WALK_001";
    else this.animName = this.selectedWeapon === "rifle" ? "SPR_KAEL_IDLE_RIFLE_001" : "SPR_KAEL_IDLE_001";
  }

  render(ctx, assets) {
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0 && !this.dead) {
      // Subtle hit blink
    }
    const info = assets.getSprite(this.animName);
    let frame = 0;
    if (info) {
      if (this.dead) {
        frame = Math.min(info.frames - 1, Math.floor(this.deathTimer * 8));
      } else if (this.animName === "SPR_KAEL_JUMP_001") {
        frame = this.vy < -150 ? 1 : (this.vy < 120 ? 2 : 4);
      } else if (this.animName === "SPR_KAEL_MELEE_001") {
        const p = 1 - (this.meleeTimer / 0.28);
        frame = Math.min(info.frames - 1, Math.floor(p * info.frames));
      } else {
        const fps = this.animName.includes("RUN") ? 14 : (this.animName.includes("WALK") ? 11 : 8);
        frame = Math.floor(this.animTime * fps) % info.frames;
      }
    }

    const drawX = this.x + this.w * 0.5;
    const drawY = this.y + this.h;
    const alpha = this.invulnTimer > 0 && !this.dead && Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.55 : 1;
    assets.drawSpriteFrame(ctx, this.animName, frame, drawX, drawY, this.facing, 0.48, alpha);

    // Draw Energy Shield dome overlay when active
    if (this.shieldActive) {
      const sFrame = Math.floor(this.animTime * 8) % 6;
      assets.drawVfxFrame(ctx, "VFX_SHIELD_HEX_001", sFrame, drawX + this.facing * 18, this.y + this.h * 0.48, 0.9, 0, 0.72);
    }

    // Scanner pulse ring
    if (this.scanTimer > 2.4) {
      const prog = 1 - (this.scanTimer - 2.4) / 0.8;
      ctx.save();
      ctx.strokeStyle = `rgba(61, 232, 255, ${(1 - prog) * 0.75})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(drawX, this.y + this.h * 0.45, 30 + prog * 460, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
