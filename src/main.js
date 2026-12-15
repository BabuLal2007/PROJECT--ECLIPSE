import { AssetLoader } from "./core/AssetLoader.js";
import { Input } from "./core/Input.js";
import { AudioEngine } from "./core/AudioEngine.js";
import { SaveSystem, defaultSaveState } from "./core/SaveSystem.js";
import { Camera } from "./game/Camera.js";
import { Player } from "./game/Player.js";
import { Enemy } from "./game/Enemy.js";
import { Boss } from "./game/Boss.js";
import { CombatFXManager } from "./game/ProjectilesAndVFX.js";
import { WorldRenderer } from "./game/WorldRenderer.js";
import { rectsOverlap } from "./game/Physics.js";
import { UIManager } from "./ui/UIManager.js";
import { CHAPTERS } from "./data/chapters.js";
import { PROLOGUE_PANELS, ENDINGS, DATA_LOGS } from "./data/story.js";
import { DATA_LOGS_HI } from "./core/i18n.js";

class EclipseGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.assets = new AssetLoader();
    this.input = new Input(this.canvas);
    this.audio = new AudioEngine();
    this.ui = new UIManager(this.assets, this.audio);
    this.fx = new CombatFXManager();

    this.settings = SaveSystem.loadSettings();
    this.audio.setVolumes(this.settings);
    this.ui.setLanguage(this.settings.language || "en");
    this.saveData = SaveSystem.loadSave();

    this.mode = "boot"; // boot, menu, playing, paused, cinematic, death
    this.chapter = null;
    this.world = null;
    this.player = null;
    this.enemies = [];
    this.boss = null;
    this.bossTriggered = false;
    this.timedLeftSec = null;
    this.time = 0;
    this.lastFrame = performance.now();
    this.deathPromptShown = false;
  }

  async init() {
    this.ui.showScreen("loading");
    try {
      await this.assets.init((p, src) => {
        this.ui.setLoading(p, `Loading ${src.split("/").pop()}...`);
      });
    } catch (err) {
      this.ui.setLoading(1, `Asset error: ${err.message}`);
      console.error(err);
      return;
    }

    this._bindMenuEvents();
    this.ui.refreshMainMenu(this.saveData);
    this.ui.showScreen("menu");
    this.mode = "menu";

    // Global unlock audio on first user gesture
    const ensureMenuAudio = () => {
      this.audio.unlock();
      if (this.mode === "menu" && !this.audio.currentTrack) {
        this.audio.setMusic("menu");
        this.audio.setAmbience("menu");
      }
    };
    const unlockOnce = () => {
      ensureMenuAudio();
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce);
    window.addEventListener("keydown", unlockOnce);
    this._ensureMenuAudio = ensureMenuAudio;

    requestAnimationFrame((t) => this.loop(t));
  }

  _bindMenuEvents() {
    document.getElementById("btn-new-game").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      this.audio.setMusic("intro");
      this.saveData = defaultSaveState();
      SaveSystem.writeSave(this.saveData);
      this.mode = "cinematic";
      this.ui.showScreen("game");
      this.ui.playCinematic("PROLOGUE // YEAR 2489", PROLOGUE_PANELS, () => {
        this.startChapter(1, true);
      }, "prologue");
    };

    document.getElementById("btn-continue").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      if (!this.saveData) return;
      this.startChapter(this.saveData.chapter, false);
    };

    document.getElementById("btn-chapters").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      const unlocked = this.saveData?.unlockedChapter || 1;
      this.ui.openChapterSelect(unlocked, (chId) => {
        if (!this.saveData) this.saveData = defaultSaveState();
        this.saveData.chapter = chId;
        this.startChapter(chId, true);
      });
    };

    document.getElementById("btn-controls").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      this.ui.openControlsModal();
    };

    document.getElementById("btn-lang").onclick = () => {
      this._ensureMenuAudio();
      this.audio.playSfx("ui");
      this.settings.language = this.settings.language === "hi" ? "en" : "hi";
      this.ui.setLanguage(this.settings.language);
      this.ui.refreshMainMenu(this.saveData);
      SaveSystem.writeSettings(this.settings);
    };

    document.getElementById("btn-fullscreen").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      this.toggleFullscreen();
    };

    const syncFullscreenLabel = () => {
      this.ui.setLanguage(this.ui.lang);
    };
    document.addEventListener("fullscreenchange", syncFullscreenLabel);
    window.addEventListener("keydown", (e) => {
      if (e.code === "F11") {
        e.preventDefault();
        this.toggleFullscreen();
      }
    });

    document.getElementById("btn-credits").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui");
      this.ui.openCreditsModal();
    };

    const assetBtn = document.getElementById("btn-asset-studio");
    if (assetBtn) {
      assetBtn.onclick = () => {
        this._ensureMenuAudio();
        this.audio.playSfx("ui");
        this.ui.cleanupUI.open(this.ui.lang);
      };
    }

    document.getElementById("btn-settings").onclick = () => {
      this._ensureMenuAudio();
      this.audio.playSfx("ui");
      this.ui.openSettingsModal(this.settings, (s) => {
        this.audio.setVolumes(s);
        SaveSystem.writeSettings(s);
        if (this.world?.camera) this.world.camera.shakeEnabled = s.screenShake;
        this.input.setTouchOptions(s);
        this.ui.updateTouchVisibility(s, this.input.isTouchDevice, this.mode === "playing");
      });
    };

    // Cinematic buttons
    document.getElementById("cin-next").onclick = () => this.ui.advanceCinematic(false);
    document.getElementById("cin-skip").onclick = () => this.ui.advanceCinematic(true);

    // Dialogue click
    document.getElementById("dialogue-box").onclick = () => this.ui.advanceDialogue(false);

    // Quick HUD buttons
    document.querySelectorAll(".mini-btn").forEach((btn) => {
      btn.onclick = () => {
        if (this.mode !== "playing") return;
        const act = btn.dataset.open;
        if (act === "pause") this.openPause();
        else if (act === "inventory") this.openInventory();
        else if (act === "map") this.openMap();
        else if (act === "archive") this.openArchive();
        else if (act === "lang") {
          this.settings.language = this.settings.language === "hi" ? "en" : "hi";
          this.ui.setLanguage(this.settings.language);
          SaveSystem.writeSettings(this.settings);
          this.ui.showToast(this.settings.language === "hi" ? "à¤­à¤¾à¤·à¤¾: à¤¹à¤¿à¤¨à¥à¤¦à¥€" : "LANGUAGE: ENGLISH");
        }
        else if (act === "fullscreen") this.toggleFullscreen();
      };
    });
  }

  toggleFullscreen() {
    const el = document.getElementById("game-shell") || document.documentElement;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  async startChapter(chapterId, showIntro = true) {
    if (!this.saveData) this.saveData = defaultSaveState();
    const ch = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    this.chapter = ch;
    this.mode = "loading_chapter";
    this.ui.showScreen("loading");
    this.ui.setLoading(0.35, `Deploying ${ch.code}: ${ch.title}...`);
    await this.assets.ensureChapterAssets(ch);

    this.fx.clear();
    this.boss = null;
    this.bossTriggered = false;
    this.deathPromptShown = false;
    this.ui.clearToast();
    this.timedLeftSec = ch.timedLimitSec ? ch.timedLimitSec : null;

    // Clone mutable world structures
    const camera = new Camera(1280, 720);
    camera.shakeEnabled = this.settings.screenShake;
    camera.setBounds(ch.width, ch.height);

    this.world = {
      chapter: { ...ch, activeObjective: ch.objective },
      width: ch.width,
      height: ch.height,
      camera,
      platforms: ch.platforms.map((p) => ({ ...p, collapseTimer: 0, collapsed: false, respawnTimer: 0 })),
      movingPlatforms: (ch.movingPlatforms || []).map((m) => ({
        ...m,
        dir: 1,
        dx: 0,
        dy: 0
      })),
      doors: (ch.doors || []).map((d) => ({ ...d })),
      hazards: (ch.hazards || []).map((h) => ({ ...h })),
      cameras: (ch.cameras || []).map((c) => ({ ...c })),
      interactables: (ch.interactables || []).map((i) => ({ ...i, used: false })),
      pickups: (ch.pickups || []).map((p) => ({ ...p, collected: false })),
      npcs: (ch.npcs || []).map((n) => ({ ...n }))
    };

    // Ensure progressive unlocks if jumping to later chapter via Chapter Select
    this._syncProgressiveGearForChapter(ch.id);

    this.player = new Player(this.saveData);
    this.player.x = ch.spawn.x;
    this.player.y = ch.spawn.y;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;

    camera.snap(this.player.x, this.player.y);

    this.enemies = (ch.enemies || []).map((e) => new Enemy(e.type, e.x, e.y, e.minX, e.maxX));

    this.saveData.chapter = ch.id;
    this.saveData.unlockedChapter = Math.max(this.saveData.unlockedChapter || 1, ch.id);
    this.checkpointPos = { x: ch.spawn.x, y: ch.spawn.y };
    this._persistSave();

    this.audio.setPaused(false);
    this.audio.setMusic(ch.music);
    const ambRegion = ([3, 4, 11, 12, 15].includes(ch.id)) ? "varyn" : (([6, 8, 14, 16].includes(ch.id)) ? "core" : "nova7");
    this.audio.setAmbience(ambRegion);
    this.ui.showScreen("game");
    this.ui.updateTouchVisibility(this.settings, this.input.isTouchDevice, true);
    this.input.setTouchOptions(this.settings);

    if (showIntro && ch.introCinematic) {
      this.mode = "cinematic";
      this.audio.setMusic("intro");
      this.ui.playCinematic(`${ch.code} // ${ch.title}`, [
        { img: ch.introCinematic, title: `${ch.code}: ${ch.title}`, caption: ch.objective }
      ], () => {
        this.mode = "playing";
        this.audio.setMusic(ch.music);
        if (ch.introDlg) {
          this.ui.startDialogue(ch.introDlg);
        }
      });
    } else {
      this.mode = "playing";
      if (showIntro && ch.introDlg) this.ui.startDialogue(ch.introDlg);
    }
  }

  _syncProgressiveGearForChapter(chId) {
    const s = this.saveData;
    if (chId >= 2) {
      if (!s.weaponsUnlocked.includes("rifle")) s.weaponsUnlocked.push("rifle");
      if (!s.equipmentUnlocked.includes("scanner")) s.equipmentUnlocked.push("scanner");
    }
    if (chId >= 3 && !s.equipmentUnlocked.includes("emp")) s.equipmentUnlocked.push("emp");
    if (chId >= 4 && !s.equipmentUnlocked.includes("hacking")) s.equipmentUnlocked.push("hacking");
    if (chId >= 5 && !s.equipmentUnlocked.includes("blade")) s.equipmentUnlocked.push("blade");
    if (chId >= 7 && !s.equipmentUnlocked.includes("shield")) s.equipmentUnlocked.push("shield");
  }

  _persistSave() {
    if (!this.saveData) return;
    if (this.player) {
      this.saveData.hp = Math.max(25, Math.round(this.player.hp));
      this.saveData.energy = Math.round(this.player.energy);
      this.saveData.shards = this.player.shards;
      this.saveData.weaponsUnlocked = [...this.player.weaponsUnlocked];
      this.saveData.equipmentUnlocked = [...this.player.equipmentUnlocked];
      this.saveData.selectedWeapon = this.player.selectedWeapon;
      this.saveData.upgrades = { ...this.player.upgrades };
      this.saveData.ammo = {
        pistol: { ...this.player.ammo.pistol },
        rifle: { ...this.player.ammo.rifle }
      };
    }
    SaveSystem.writeSave(this.saveData);
    this.ui.refreshMainMenu(this.saveData);
  }

  openPause() {
    if (this.mode !== "playing") return;
    this.mode = "paused";
    this.audio.setPaused(true);
    this.ui.openPauseMenu({
      onResume: () => { this.mode = "playing"; this.audio.setPaused(false); },
      onOpenInventory: () => this.openInventory(),
      onOpenMap: () => this.openMap(),
      onOpenArchive: () => this.openArchive(),
      onOpenSettings: () => this.ui.openSettingsModal(this.settings, (s) => {
        this.audio.setVolumes(s);
        SaveSystem.writeSettings(s);
        this.world.camera.shakeEnabled = s.screenShake;
        this.ui.updateTouchVisibility(s, this.input.isTouchDevice, true);
      if (!(s.touchControls === 'on' || (s.touchControls === 'auto' && this.input.isTouchDevice))) this.input.resetTouchInputs();
      }, () => { this.mode = "playing"; this.audio.setPaused(false); }),
      onOpenControls: () => this.ui.openControlsModal(() => { this.mode = "playing"; this.audio.setPaused(false); }),
      onRestartChapter: () => this.startChapter(this.chapter.id, false),
      onQuitToMenu: () => this.quitToMenu()
    });
  }

  openInventory() {
    this.mode = "paused";
    this.audio.setPaused(true);
    this.ui.openInventoryAndUpgrades(this.player, () => this._persistSave(), () => { this.mode = "playing"; this.audio.setPaused(false); });
  }

  openMap() {
    this.mode = "paused";
    this.audio.setPaused(true);
    this.ui.openWorldMap(this.chapter.id, this.saveData.unlockedChapter || 1, this.chapter, () => { this.mode = "playing"; this.audio.setPaused(false); });
  }

  openArchive() {
    this.mode = "paused";
    this.audio.setPaused(true);
    this.ui.openDataArchive(this.saveData.collectedLogs || [], this.saveData.endingsUnlocked || [], () => { this.mode = "playing"; this.audio.setPaused(false); });
  }

  quitToMenu() {
    this._persistSave();
    this.mode = "menu";
    this.audio.setPaused(false);
    this.audio.stopSpeech();
    this.ui.closeModal();
    this.ui.updateTouchVisibility(this.settings, this.input.isTouchDevice, false);
    this.input.resetTouchInputs();
    this.ui.refreshMainMenu(this.saveData);
    this.ui.showScreen("menu");
    this.audio.setMusic("menu");
    this.audio.setAmbience("menu");
  }

  respawnAtCheckpoint() {
    this.player.dead = false;
    this.player.deathTimer = 0;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.player.x = this.checkpointPos.x;
    this.player.y = this.checkpointPos.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.invulnTimer = 1.2;
    this.deathPromptShown = false;
    this.fx.clear();
    if (this.boss && !this.boss.deathDone) {
      // Reset boss fight cleanly on player respawn
      const bt = this.chapter.bossTrigger;
      this.boss = new Boss(bt.bossId, bt.spawnX, bt.spawnY, bt.arenaMinX, bt.arenaMaxX);
    }
    this.mode = "playing";
  }

  _updateMovingPlatforms(dt) {
    for (const mp of this.world.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;
      if (mp.axis === "y") {
        mp.y += mp.dir * mp.speed * dt;
        if (mp.y <= mp.min) { mp.y = mp.min; mp.dir = 1; }
        else if (mp.y >= mp.max) { mp.y = mp.max; mp.dir = -1; }
      } else {
        mp.x += mp.dir * mp.speed * dt;
        if (mp.x <= mp.min) { mp.x = mp.min; mp.dir = 1; }
        else if (mp.x >= mp.max) { mp.x = mp.max; mp.dir = -1; }
      }
      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    }
  }

  _updateCollapsiblePlatforms(dt) {
    for (const p of this.world.platforms) {
      if (!p.collapsible) continue;
      if (p.collapsed) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.collapsed = false;
          p.collapseTimer = 0;
        }
        continue;
      }
      if (this.player.standingPlatform === p && p.collapseTimer === 0) {
        p.collapseTimer = 0.7;
      }
      if (p.collapseTimer > 0) {
        p.collapseTimer -= dt;
        if (p.collapseTimer <= 0) {
          p.collapsed = true;
          p.respawnTimer = 2.8;
        }
      }
    }
  }

  _updateSecurityCameras() {
    for (const sc of (this.world.cameras || [])) {
      if (sc.disabled) continue;
      const sweep = Math.sin(this.time * 1.4 + sc.x * 0.01) * 0.55;
      const dirAngle = Math.PI * 0.5 + sweep;
      const dx = (this.player.x + this.player.w * 0.5) - sc.x;
      const dy = (this.player.y + this.player.h * 0.5) - sc.y;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      if (dist < 240 && Math.abs(ang - dirAngle) < 0.22 && !this.player.dead) {
        if (!sc.alerted) {
          sc.alerted = true;
          this.ui.showToast("âš  SECURITY CAMERA ALERT â€” TURRETS TARGETING!");
          for (const e of this.enemies) {
            if (!e.dead && Math.abs(e.x - sc.x) < 620) e.state = "chase";
          }
        }
      } else {
        sc.alerted = false;
      }
    }
  }

  _updateHazards() {
    for (const h of this.world.hazards) {
      if (h.type === "laser" && Math.sin(this.time * 2.2) <= -0.35) continue;
      if (rectsOverlap(this.player, h)) {
        const res = this.player.takeDamage(h.damage, -this.player.facing);
        if (res === true) {
          this.fx.spawnPopup(`-${h.damage}`, this.player.x + 20, this.player.y, "#ef4444");
          this.audio.playSfx("playerHurt");
          this.world.camera.shake(6, 0.16);
        }
      }
    }
  }

  _updatePickups() {
    for (const pk of this.world.pickups) {
      if (pk.collected) continue;
      const box = { x: pk.x - 20, y: pk.y - 36, w: 40, h: 40 };
      if (rectsOverlap(this.player, box)) {
        pk.collected = true;
        this.audio.playSfx("pickup");
        if (pk.type === "health") {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + pk.val);
          this.fx.spawnPopup(`+${pk.val} HP`, pk.x, pk.y - 24, "#22c55e");
        } else if (pk.type === "energy") {
          this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + pk.val);
          this.fx.spawnPopup(`+${pk.val} EN`, pk.x, pk.y - 24, "#60a5fa");
        } else if (pk.type === "ammo") {
          this.player.ammo.rifle.reserve += pk.val;
          this.fx.spawnPopup(`+${pk.val} AMMO`, pk.x, pk.y - 24, "#3de8ff");
        } else if (pk.type === "shard") {
          this.player.shards += pk.val;
          this.fx.spawnPopup(`+${pk.val} SHARDS`, pk.x, pk.y - 24, "#fde047");
        }
      }
    }
  }

  _findNearestInteractable() {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h;
    for (const it of this.world.interactables) {
      if (it.used && it.type !== "workbench" && it.type !== "exit" && it.type !== "log") continue;
      if (Math.abs(px - it.x) < 68 && Math.abs(py - it.y) < 110) {
        return it;
      }
    }
    return null;
  }

  _handleInteract(it) {
    if (!it) return;
    this.player.interactAnimTimer = 0.25;
    this.audio.playSfx("interact");
    const unlockDoorById = (doorId) => {
      const d = this.world.doors.find((x) => x.id === doorId);
      if (d && !d.open) { d.open = true; this.audio.playSfx("doorOpen"); this.ui.showToast(`${d.label} UNLOCKED`); }
    };

    const advanceObjective = () => {
      if (this.chapter.milestones && this.chapter.milestones[it.id]) {
        this.world.chapter.activeObjective = this.chapter.milestones[it.id];
        this.world.chapter.activeMilestoneId = it.id;
      }
    };

    if (it.type === "weapon_unlock") {
      it.used = true;
      this.player.unlockWeapon(it.weapon);
      this.ui.showToast(`ACQUIRED: ${it.weapon.toUpperCase()}`);
      advanceObjective();
      if (it.dlg) this.ui.startDialogue(it.dlg);
      this._persistSave();
    } else if (it.type === "equip_unlock") {
      it.used = true;
      for (const eq of it.equips) this.player.unlockEquipment(eq);
      this.ui.showToast(`UNLOCKED: ${it.equips.map((e) => e.toUpperCase()).join(" & ")}`);
      advanceObjective();
      if (it.dlg) this.ui.startDialogue(it.dlg);
      this._persistSave();
    } else if (it.type === "checkpoint") {
      it.used = true;
      this.checkpointPos = { x: it.x - 20, y: it.y - this.player.h - 4 };
      this.player.hp = this.player.maxHp;
      this.player.energy = this.player.maxEnergy;
      this._persistSave();
      this.ui.showToast("CHECKPOINT SAVED // VITALS RESTORED");
    } else if (it.type === "log") {
      it.used = true;
      if (!this.saveData.collectedLogs.includes(it.logId)) {
        this.saveData.collectedLogs.push(it.logId);
        this.player.shards += 15;
        this._persistSave();
      }
      const log = DATA_LOGS[it.logId];
      if (log) {
        const hiLog = this.ui.lang === "hi" ? DATA_LOGS_HI[it.logId] : null;
        this.ui.startDialogue([
          { char: "kael", expr: "neutral", speaker: hiLog?.title || log.title, text: `${log.author}: "${hiLog?.body || log.body}"` }
        ]);
      }
    } else if (it.type === "beacon" || it.type === "dialogue_gate") {
      it.used = true;
      advanceObjective();
      const finish = () => {
        if (it.unlocksDoor) unlockDoorById(it.unlocksDoor);
        if (it.postDlg) this.ui.startDialogue(it.postDlg);
      };
      if (it.dlg) this.ui.startDialogue(it.dlg, finish);
      else finish();
    } else if (it.type === "workbench") {
      this.openInventory();
    } else if (it.type === "puzzle") {
      this.mode = "paused";
      this.ui.openEnergyPuzzle(it.label, () => {
        it.used = true;
        advanceObjective();
        if (it.unlocksDoor) unlockDoorById(it.unlocksDoor);
        this.mode = "playing";
        if (it.dlg) this.ui.startDialogue(it.dlg);
        this._persistSave();
      }, () => { this.mode = "playing"; });
    } else if (it.type === "hack") {
      if (!this.player.hasEquipment("hacking")) {
        this.ui.showToast("REQUIRES HACKING INTERFACE");
        return;
      }
      this.mode = "paused";
      this.ui.openHackingMiniGame(it.label, () => {
        it.used = true;
        advanceObjective();
        if (it.unlocksDoor) unlockDoorById(it.unlocksDoor);
        for (const sc of (this.world.cameras || [])) sc.disabled = true;
        this.mode = "playing";
        this._persistSave();
      }, () => { this.mode = "playing"; });
    } else if (it.type === "exit") {
      const gateBlocked = this.world.doors.some((d) => !d.open && Math.abs(d.x - it.x) < 220);
      if (gateBlocked) {
        this.ui.showToast("GATE LOCKED â€” COMPLETE SECTOR OBJECTIVE");
        return;
      }
      const nextCh = this.chapter.id + 1;
      if (nextCh <= CHAPTERS.length) {
        this.saveData.unlockedChapter = Math.max(this.saveData.unlockedChapter || 1, nextCh);
        this._persistSave();
        this.startChapter(nextCh, true);
      }
    } else if (it.type === "final_decision") {
      const openChoice = () => {
        this.mode = "paused";
        this.ui.openFinalDecision((choice) => this.triggerEnding(choice));
      };
      if (!it.used && it.dlg) {
        it.used = true;
        this.ui.startDialogue(it.dlg, openChoice);
      } else {
        openChoice();
      }
    } else if (it.type === "true_finale") {
      const gateBlocked = this.world.doors.some((d) => !d.open && Math.abs(d.x - it.x) < 420);
      if (gateBlocked) {
        this.ui.showToast("DEFEAT THE HARBINGER FIRST");
        return;
      }
      const openChoice = () => {
        this.mode = "paused";
        this.ui.openTrueFinaleDecision((choice) => this.triggerEnding(choice));
      };
      if (!it.used && it.dlg) {
        it.used = true;
        this.ui.startDialogue(it.dlg, openChoice);
      } else {
        openChoice();
      }
    }
  }

  triggerEnding(choice) {
    const endSpec = ENDINGS[choice];
    if (!this.saveData) this.saveData = defaultSaveState();
    if (!this.saveData.endingsUnlocked.includes(choice)) {
      this.saveData.endingsUnlocked.push(choice);
    }
    const isAct2Bridge = (choice === "A" || choice === "B");
    if (isAct2Bridge) {
      this.saveData.unlockedChapter = Math.max(this.saveData.unlockedChapter || 1, 9);
    }
    this._persistSave();
    this.mode = "cinematic";
    this.audio.setMusic("victory");
    const voiceKey = choice === "A" ? "endingA" : (choice === "B" ? "endingB" : (choice === "C" ? "endingC" : "endingD"));
    this.ui.playCinematic(endSpec.title, endSpec.slides, () => {
      if (isAct2Bridge && CHAPTERS.length >= 9) {
        this.startChapter(9, true);
      } else {
        this.ui.openCreditsModal(() => this.quitToMenu());
      }
    }, voiceKey);
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.time += dt;

    // Handle modal / dialogue / cinematic shortcuts
    if (this.ui.activeCinematic) {
      if (this.input.justPressed.has("Space") || this.input.justPressed.has("Enter")) {
        this.ui.advanceCinematic(false);
      }
    } else if (this.ui.activeDialogue) {
      if (this.input.justPressed.has("Space") || this.input.justPressed.has("Enter")) {
        this.ui.advanceDialogue(false);
      } else if (this.input.justPressed.has("KeyX")) {
        this.ui.advanceDialogue(true);
      }
    } else if (this.mode === "playing") {
      if (this.input.pauseJust()) {
        this.openPause();
      } else if (this.input.justPressed.has("KeyI")) {
        this.openInventory();
      } else if (this.input.justPressed.has("KeyM") || this.input.justPressed.has("Tab")) {
        this.openMap();
      } else if (this.input.justPressed.has("KeyJ")) {
        this.openArchive();
      } else {
        this.updatePlaying(dt);
      }
    } else if (this.mode === "paused" && this.input.pauseJust() && !this.ui.activeHackAnim) {
      // Allow ESC to resume from Pause/Info modals (avoid aborting death modal)
      if (!this.player?.dead) {
        this.ui.closeModal();
        this.mode = "playing";
        this.audio.setPaused(false);
      }
    }

    if (this.mode === "playing" || this.mode === "paused" || this.mode === "death") {
      if (this.world && this.player) {
        WorldRenderer.render(this.ctx, this.world, this.assets, this.player, this.enemies, this.boss, this.fx, this.input, this.time);
      }
    }

    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  updatePlaying(dt) {
    this.saveData.playTimeSec = (this.saveData.playTimeSec || 0) + dt;

    // Timed Chapter 7 instability countdown
    if (this.timedLeftSec !== null) {
      this.timedLeftSec -= dt;
      if (this.timedLeftSec <= 0 && !this.player.dead) {
        this.timedLeftSec = 0;
        this.player.takeDamage(999);
      }
    }

    this._updateMovingPlatforms(dt);
    this._updateCollapsiblePlatforms(dt);

    const callbacks = {
      audio: this.audio,
      touchMode: this.settings.touchControls,
      onPlayerFire: (shot) => {
        this.fx.spawnVfx("muzzle", shot.x, shot.y, 0.55, shot.angle);
        this.fx.spawnProjectile({
          x: shot.x, y: shot.y, angle: shot.angle, speed: shot.speed,
          damage: shot.damage, team: "player", color: shot.color, kind: "plasma", radius: 7
        });
        this.audio.playSfx(shot.weapon === "rifle" ? "rifle" : "pistol");
      },
      onPlayerMelee: (reach, dmg) => {
        for (const e of this.enemies) {
          if (!e.dead && rectsOverlap(reach, e.getHitbox())) {
            const dealt = e.takeDamage(dmg, this.player.facing, "melee");
            this.fx.spawnVfx("impact", e.x + e.w * 0.5, e.y + e.h * 0.5, 0.9);
            this.fx.spawnPopup(dealt, e.x + e.w * 0.5, e.y - 10, "#5ff2ff");
            this.audio.playSfx("hit");
          }
        }
        if (this.boss && !this.boss.dead && rectsOverlap(reach, this.boss.getHitbox())) {
          const dealt = this.boss.takeDamage(dmg, reach.x + reach.w * 0.5, reach.y + 20, "melee");
          this.fx.spawnVfx("impact", this.boss.x + this.boss.w * 0.5, this.boss.y + this.boss.h * 0.5, 1.0);
          this.fx.spawnPopup(dealt, this.boss.x + this.boss.w * 0.5, this.boss.y, "#fde047");
          this.audio.playSfx("hit");
        }
      },
      onPlayerEMP: (cx, cy) => {
        this.fx.spawnVfx("emp", cx, cy, 1.8);
        this.audio.playSfx("emp");
        this.world.camera.shake(7, 0.22);
        for (const e of this.enemies) {
          if (!e.dead && Math.hypot(e.x + e.w * 0.5 - cx, e.y + e.h * 0.5 - cy) < 280) {
            e.applyEmpStun(2.8);
            this.fx.spawnPopup("EMP STUN", e.x + e.w * 0.5, e.y - 16, "#3de8ff");
          }
        }
        if (this.boss && !this.boss.dead && Math.hypot(this.boss.x + this.boss.w * 0.5 - cx, this.boss.y + this.boss.h * 0.5 - cy) < 310) {
          const dealt = this.boss.takeDamage(65, cx, cy, "emp");
          this.fx.spawnPopup(dealt > 0 ? `EMP ${dealt}` : "EMP", this.boss.x + this.boss.w * 0.5, this.boss.y - 16, "#3de8ff");
        }
      },
      onPlayerScan: () => {
        this.ui.showToast("SCANNER PULSE: CONDUITS & DATA NODES HIGHLIGHTED");
      },
      onBossDefeated: (b) => {
        this.player.shards += b.def.shards;
        this.fx.spawnPopup(`+${b.def.shards} SHARDS`, b.x + b.w * 0.5, b.y, "#fde047");
        const bt = this.chapter.bossTrigger;
        if (bt.unlocksDoor) {
          const d = this.world.doors.find((x) => x.id === bt.unlocksDoor);
          if (d) { d.open = true; this.audio.playSfx("doorOpen"); }
        }
        this.audio.playSfx("bossDefeat");
        this.audio.setMusic("victory");
        setTimeout(() => { if (this.mode === "playing" && this.boss?.dead) this.audio.setMusic(this.chapter.music); }, 3200);
        this._persistSave();
        if (bt.defeatDlg) this.ui.startDialogue(bt.defeatDlg);
      }
    };

    this.player.update(dt, this.input, this.world, callbacks);

    // Check death
    if (this.player.dead) {
      if (this.player.deathTimer >= 1.15 && !this.deathPromptShown) {
        this.deathPromptShown = true;
        this.mode = "death";
        this.audio.setMusic("defeat");
        this.ui.openDeathScreen(
          () => { this.respawnAtCheckpoint(); this.audio.setMusic(this.chapter.music); },
          () => this.startChapter(this.chapter.id, false),
          () => this.quitToMenu()
        );
      }
      return;
    }

    this._updateHazards();
    this._updateSecurityCameras();
    this._updatePickups();

    // Update Enemies & award shards + dynamic combat music
    let activeHostiles = 0;
    let activeHeavy = false;
    for (const e of this.enemies) {
      e.update(dt, this.world, this.player, this.fx, callbacks);
      if (!e.dead && (e.state === "chase" || e.state === "telegraph" || e.state === "attack")) {
        activeHostiles++;
        if (e.type === "executor_std") activeHeavy = true;
      }
      if (e.dead && !e.rewarded) {
        e.rewarded = true;
        this.player.shards += e.cfg.shards;
        this.fx.spawnPopup(`+${e.cfg.shards} SHARDS`, e.x + e.w * 0.5, e.y - 12, "#fde047");
      }
    }

    // Dynamic combat vs exploration music switching (when no boss active)
    if (!this.boss || this.boss.deathDone) {
      const desiredTrack = activeHeavy ? "miniboss" : (activeHostiles > 0 ? "combat" : this.chapter.music);
      if (this.audio.currentTrack !== desiredTrack && this.audio.currentTrack !== "victory") {
        this.audio.setMusic(desiredTrack);
      }
    }

    // Trigger Boss if chapter has one
    const bt = this.chapter.bossTrigger;
    if (bt && !this.bossTriggered && this.player.x >= bt.x) {
      this.bossTriggered = true;
      this.boss = new Boss(bt.bossId, bt.spawnX, bt.spawnY, bt.arenaMinX, bt.arenaMaxX);
      this.audio.setMusic("boss");
      this.ui.showToast(`âš  WARNING: ${this.boss.def.name} ENGAGED`);
      if (bt.introDlg) this.ui.startDialogue(bt.introDlg);
    }

    if (this.boss) {
      this.boss.update(dt, this.world, this.player, this.fx, callbacks);
    }

    this.fx.update(dt, this.world, this.player, this.enemies, this.boss, callbacks);

    // Interactables
    const nearest = this._findNearestInteractable();
    if (nearest && this.input.interactJust()) {
      this._handleInteract(nearest);
    }

    // Camera follow
    const aimOffX = this.input.mouse.x - 640;
    this.world.camera.update(dt, this.player.x + this.player.w * 0.5, this.player.y + this.player.h * 0.5, this.player.facing, aimOffX);

    // HUD
    this.ui.updateHUD(dt, this.player, this.world.chapter, this.boss, nearest ? nearest.label : null, this.timedLeftSec);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const game = new EclipseGame();
  window.__ECLIPSE_GAME__ = game;
  game.init();
});





