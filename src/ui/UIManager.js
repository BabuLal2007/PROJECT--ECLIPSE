import { WEAPON_DEFS } from "../game/Player.js";
import { DATA_LOGS, DIALOGUES, CREDITS_ENTRIES } from "../data/story.js";
import { CHAPTERS, WORLD_MAP_NODES } from "../data/chapters.js";
import { UI_STRINGS, CHAPTER_HI, PROLOGUE_HI, DATA_LOGS_HI, DIALOGUES_HI, ENDINGS_HI, t } from "../core/i18n.js";
import { AssetCleanupUI } from "./AssetCleanupUI.js";

export class UIManager {
  constructor(assets, audio) {
    this.assets = assets;
    this.audio = audio;

    this.loadingScreen = document.getElementById("loading-screen");
    this.mainMenu = document.getElementById("main-menu");
    this.hudLayer = document.getElementById("hud-layer");
    this.cinematicScreen = document.getElementById("cinematic-screen");
    this.modalBackdrop = document.getElementById("modal-backdrop");
    this.modalContainer = document.getElementById("modal-container");
    this.dialogueBox = document.getElementById("dialogue-box");
    this.touchControls = document.getElementById("touch-controls");

    this._toastTimer = 0;
    this.activeDialogue = null;
    this.activeCinematic = null;
    this.modalOpen = false;
    this.activeHackAnim = null;
    this.lang = "en";
    this.cleanupUI = new AssetCleanupUI(this);

    this._initSegmentBars();
  }

  setLanguage(lang) {
    this.lang = lang === "hi" ? "hi" : "en";
    this.audio.setLanguage(this.lang);
    const s = UI_STRINGS[this.lang];
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set("menu-eyebrow", s.eyebrow);
    set("menu-tagline", s.tagline);
    set("menu-header", s.menuHeader);
    set("btn-continue", s.continueBtn);
    set("btn-new-game", s.newBtn);
    set("btn-chapters", s.chaptersBtn);
    set("btn-controls", s.controlsBtn);
    set("btn-settings", s.settingsBtn);
    set("btn-lang", s.langBtn);
    set("btn-asset-studio", s.assetStudioBtn);
    set("btn-credits", s.creditsBtn);
    set("hud-vit-label", s.vitality);
    set("hud-en-label", s.energy);
    set("hud-switch-hint", s.switchWpn);
    set("hud-map-hint", s.mapBtn);
    set("cin-next", s.cinContinue);
    set("cin-skip", s.cinSkip);
    const fsBtn = document.getElementById("btn-fullscreen");
    if (fsBtn) fsBtn.textContent = document.fullscreenElement ? s.exitFullscreenBtn : s.fullscreenBtn;
    const dlgF = document.querySelector("#dlg-footer-txt span");
    if (dlgF) dlgF.textContent = s.dlgFooter;
    const mapBtns = { inventory: s.gearMini, map: s.mapMini, archive: s.logsMini, pause: s.pauseMini };
    document.querySelectorAll(".mini-btn").forEach((b) => { if (mapBtns[b.dataset.open]) b.textContent = mapBtns[b.dataset.open]; });
  }

  _initSegmentBars() {
    for (const id of ["hud-hp-segments", "hud-en-segments"]) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.innerHTML = "";
      for (let i = 0; i < 10; i++) {
        const cell = document.createElement("div");
        cell.className = "seg-cell";
        el.appendChild(cell);
      }
    }
  }

  setLoading(progress, text) {
    const bar = document.getElementById("loading-bar");
    const status = document.getElementById("loading-status");
    if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
    if (status && text) status.textContent = text;
  }

  showScreen(name) {
    this.loadingScreen.classList.toggle("active", name === "loading");
    this.mainMenu.classList.toggle("active", name === "menu");
    this.hudLayer.classList.toggle("hidden", name !== "game");
  }

  updateTouchVisibility(settings, isTouchDevice, inGame) {
    const show = inGame && (settings.touchControls === "on" || (settings.touchControls === "auto" && isTouchDevice));
    this.touchControls.classList.toggle("hidden", !show);
    this.applyTouchSettings(settings);
    this._updateRotateHint(settings, isTouchDevice, inGame);
  }

  applyTouchSettings(settings) {
    const root = this.touchControls;
    if (!root) return;
    root.style.setProperty("--touch-scale", String(settings.buttonSize ?? 1));
    root.style.setProperty("--touch-opacity", String(settings.buttonOpacity ?? 0.82));
    root.classList.toggle("left-handed", !!settings.leftHanded);
  }

  _updateRotateHint(settings, isTouchDevice, inGame) {
    const hint = document.getElementById("rotate-hint");
    if (!hint) return;
    const showTouch = inGame && (settings.touchControls === "on" || (settings.touchControls === "auto" && isTouchDevice));
    const portrait = window.matchMedia && window.matchMedia("(orientation: portrait)").matches && window.innerWidth < 900;
    hint.classList.toggle("hidden", !(showTouch && portrait));
  }

  refreshMainMenu(saveData) {
    const contBtn = document.getElementById("btn-continue");
    const meta = document.getElementById("continue-meta");
    const str = UI_STRINGS[this.lang];
    if (saveData) {
      contBtn.disabled = false;
      const ch = CHAPTERS.find((c) => c.id === saveData.chapter);
      const mins = Math.floor((saveData.playTimeSec || 0) / 60);
      const chTitle = this.lang === "hi" && ch ? (CHAPTER_HI[ch.id]?.title || ch.title) : ch?.title;
      meta.textContent = ch ? str.savedMeta(ch.code, chTitle, saveData.shards || 0, mins) : str.savedMeta("CH 01", "", saveData.shards || 0, mins);
    } else {
      contBtn.disabled = true;
      meta.textContent = str.noSave;
    }
  }

  showToast(text, duration = 2.8) {
    const el = document.getElementById("hud-toast");
    el.textContent = text;
    el.classList.remove("hidden");
    this._toastTimer = duration;
  }

  clearToast() {
    this._toastTimer = 0;
    document.getElementById("hud-toast")?.classList.add("hidden");
  }

  updateHUD(dt, player, chapter, boss, interactPrompt, timedLeftSec) {
    if (this._toastTimer > 0) {
      this._toastTimer -= dt;
      if (this._toastTimer <= 0) document.getElementById("hud-toast").classList.add("hidden");
    }

    // HP & Energy segments
    const hpRatio = player.hp / player.maxHp;
    const hpSegs = Math.ceil(hpRatio * 10);
    document.getElementById("hud-hp-text").textContent = `HP ${Math.ceil(player.hp)} / ${player.maxHp}`;
    const hpCells = document.getElementById("hud-hp-segments").children;
    for (let i = 0; i < 10; i++) {
      hpCells[i].className = "seg-cell" + (i < hpSegs ? (hpRatio < 0.3 ? " low" : " on") : "");
    }

    const enSegs = Math.ceil((player.energy / player.maxEnergy) * 10);
    document.getElementById("hud-en-text").textContent = `EN ${Math.floor(player.energy)} / ${player.maxEnergy}`;
    const enCells = document.getElementById("hud-en-segments").children;
    for (let i = 0; i < 10; i++) {
      enCells[i].className = "seg-cell" + (i < enSegs ? " on" : "");
    }

    document.getElementById("hud-shards").textContent = `SHARDS: ${player.shards}`;
    const empChip = document.getElementById("hud-emp-chip");
    empChip.classList.toggle("hidden", !player.hasEquipment("emp"));
    empChip.textContent = player.empCooldown > 0 ? `EMP ${player.empCooldown.toFixed(1)}s` : "EMP READY [F]";

    const shChip = document.getElementById("hud-shield-chip");
    shChip.classList.toggle("hidden", !player.hasEquipment("shield"));
    shChip.textContent = player.shieldActive ? "SHIELD ON" : "SHIELD [G]";

    // Weapon box
    const wpn = WEAPON_DEFS[player.selectedWeapon];
    const ammo = player.ammo[player.selectedWeapon];
    const str = UI_STRINGS[this.lang];
    document.getElementById("hud-weapon-name").textContent = player.selectedWeapon === "rifle" ? str.rifleName : str.pistolName;
    document.getElementById("hud-weapon-img").src = this.assets.atlas?.ui?.[wpn.icon] || "";
    document.getElementById("hud-ammo-cur").textContent = ammo.mag;
    document.getElementById("hud-ammo-res").textContent = wpn.infiniteReserve ? "∞" : ammo.reserve;
    document.getElementById("hud-weapon-hint").textContent = player.selectedWeapon === "rifle" ? str.rifleHint : str.pistolHint;

    const rWrap = document.getElementById("hud-reload-wrap");
    rWrap.classList.toggle("hidden", !player.reloading);
    if (player.reloading) {
      const pct = Math.max(0, Math.min(100, (1 - player.reloadTimer / wpn.reloadTime) * 100));
      document.getElementById("hud-reload-fill").style.width = `${pct}%`;
    }

    // Chapter & objective
    const chHi = this.lang === "hi" ? CHAPTER_HI[chapter.id] : null;
    document.getElementById("hud-chapter-label").textContent = `${chapter.code} // ${chHi?.title || chapter.title}`;
    const objKey = chapter.activeMilestoneId;
    const objText = chHi
      ? (objKey && chHi.milestones?.[objKey] ? chHi.milestones[objKey] : chHi.objective)
      : (chapter.activeObjective || chapter.objective);
    document.getElementById("hud-objective").textContent = objText;

    // Boss bar
    const bossWrap = document.getElementById("hud-boss-wrap");
    if (boss && !boss.deathDone) {
      bossWrap.classList.remove("hidden");
      document.getElementById("hud-boss-name").textContent = `⚠ ${boss.def.name} // PHASE 0${boss.phase}`;
      document.getElementById("hud-boss-hp-text").textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      document.getElementById("hud-boss-fill").style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      document.getElementById("hud-boss-status").textContent = boss.statusText;
    } else {
      bossWrap.classList.add("hidden");
    }

    // Interact prompt
    const iPrompt = document.getElementById("hud-interact-prompt");
    if (interactPrompt && !this.activeDialogue && !this.modalOpen) {
      iPrompt.classList.remove("hidden");
      document.getElementById("hud-interact-label").textContent = interactPrompt;
    } else {
      iPrompt.classList.add("hidden");
    }

    // Timed collapse banner (Chapter 7)
    const tBanner = document.getElementById("hud-timer-alert");
    if (timedLeftSec !== null && timedLeftSec > 0) {
      tBanner.classList.remove("hidden");
      const m = Math.floor(timedLeftSec / 60);
      const s = Math.floor(timedLeftSec % 60);
      tBanner.textContent = `CORE STABILITY CRITICAL // ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    } else {
      tBanner.classList.add("hidden");
    }
  }

  // Dialogue
  startDialogue(dlgKey, onDone) {
    const rawLines = typeof dlgKey === "string" ? DIALOGUES[dlgKey] : dlgKey;
    if (!rawLines || !rawLines.length) { if (onDone) onDone(); return; }
    const hiArr = typeof dlgKey === "string" && this.lang === "hi" ? DIALOGUES_HI[dlgKey] : null;
    const lines = rawLines.map((l, idx) => ({
      ...l,
      lineId: typeof dlgKey === "string" ? `${dlgKey}_${idx}` : (l.lineId || null),
      text: hiArr?.[idx] || l.text
    }));
    this.activeDialogue = { lines, idx: 0, onDone };
    this._renderDialogueLine();
    this.dialogueBox.classList.remove("hidden");
  }

  _renderDialogueLine() {
    const d = this.activeDialogue;
    if (!d) return;
    const line = d.lines[d.idx];
    document.getElementById("dlg-portrait").src = this.assets.getPortrait(line.char, line.expr);
    document.getElementById("dlg-speaker").textContent = line.speaker;
    document.getElementById("dlg-text").textContent = line.text;
    this.audio.speakDialogue(line.char, line.text, line.lineId);
  }

  advanceDialogue(skipAll = false) {
    if (!this.activeDialogue) return;
    if (skipAll || this.activeDialogue.idx >= this.activeDialogue.lines.length - 1) {
      this.audio.stopSpeech();
      const cb = this.activeDialogue.onDone;
      this.activeDialogue = null;
      this.dialogueBox.classList.add("hidden");
      if (cb) cb();
    } else {
      this.activeDialogue.idx++;
      this._renderDialogueLine();
    }
  }

  // Cinematics
  playCinematic(eyebrow, slides, onDone, hiGroup = null) {
    if (!slides || !slides.length) { if (onDone) onDone(); return; }
    const localized = slides.map((s, idx) => {
      if (this.lang !== "hi") return s;
      if (hiGroup === "prologue" && PROLOGUE_HI[idx]) return { ...s, ...PROLOGUE_HI[idx] };
      const eKey = hiGroup?.startsWith("ending") ? hiGroup.slice(6) : null;
      if (eKey && ENDINGS_HI[eKey]?.slides?.[idx]) {
        return { ...s, ...ENDINGS_HI[eKey].slides[idx] };
      }
      return s;
    });
    const eKeyTop = hiGroup?.startsWith("ending") ? hiGroup.slice(6) : null;
    const finalEyebrow = (this.lang === "hi" && eKeyTop && ENDINGS_HI[eKeyTop]) ? ENDINGS_HI[eKeyTop].title : eyebrow;
    this.activeCinematic = { eyebrow: finalEyebrow, slides: localized, idx: 0, onDone };
    this._renderCinematicSlide();
    this.cinematicScreen.classList.add("active");
  }

  _renderCinematicSlide() {
    const c = this.activeCinematic;
    const s = c.slides[c.idx];
    document.getElementById("cin-eyebrow").textContent = `${c.eyebrow} // ${c.idx + 1} / ${c.slides.length}`;
    const url = this.assets.atlas?.cinematics?.[s.img] || "";
    document.getElementById("cin-image").src = url;
    document.getElementById("cin-title").textContent = s.title || "";
    document.getElementById("cin-caption").textContent = s.caption || "";
  }

  advanceCinematic(skipAll = false) {
    if (!this.activeCinematic) return;
    if (skipAll || this.activeCinematic.idx >= this.activeCinematic.slides.length - 1) {
      const cb = this.activeCinematic.onDone;
      this.activeCinematic = null;
      this.cinematicScreen.classList.remove("active");
      if (cb) cb();
    } else {
      this.activeCinematic.idx++;
      this._renderCinematicSlide();
      this.audio.playSfx("ui");
    }
  }

  // Modal helpers
  openModal(html, onBind) {
    this.modalOpen = true;
    this.modalContainer.innerHTML = html;
    this.modalBackdrop.classList.add("active");
    if (onBind) onBind(this.modalContainer);
  }

  closeModal() {
    if (this.activeHackAnim) {
      cancelAnimationFrame(this.activeHackAnim);
      this.activeHackAnim = null;
    }
    this.modalOpen = false;
    this.modalBackdrop.classList.remove("active");
    this.modalContainer.innerHTML = "";
  }

  openPauseMenu(handlers) {
    const s = UI_STRINGS[this.lang];
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${s.pauseTitle}</span>
        <button id="m-resume" class="tac-btn primary">${s.resumeBtn}</button>
      </div>
      <div class="menu-buttons">
        <button id="m-inv" class="tac-btn">${s.invBtn}</button>
        <button id="m-map" class="tac-btn">${s.worldMapBtn}</button>
        <button id="m-logs" class="tac-btn">${s.archiveBtn}</button>
        <button id="m-settings" class="tac-btn">${s.settingsBtn}</button>
        <button id="m-controls" class="tac-btn">${s.controlsBtn}</button>
        <button id="m-restart" class="tac-btn">${s.restartChBtn}</button>
        <button id="m-quit" class="tac-btn danger">${s.quitMenuBtn}</button>
      </div>
    `, (root) => {
      root.querySelector("#m-resume").onclick = () => { this.closeModal(); handlers.onResume(); };
      root.querySelector("#m-inv").onclick = () => handlers.onOpenInventory();
      root.querySelector("#m-map").onclick = () => handlers.onOpenMap();
      root.querySelector("#m-logs").onclick = () => handlers.onOpenArchive();
      root.querySelector("#m-settings").onclick = () => handlers.onOpenSettings();
      root.querySelector("#m-controls").onclick = () => handlers.onOpenControls();
      root.querySelector("#m-restart").onclick = () => { this.closeModal(); handlers.onRestartChapter(); };
      root.querySelector("#m-quit").onclick = () => { this.closeModal(); handlers.onQuitToMenu(); };
    });
  }

  openControlsModal(onClose) {
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">CONTROLS &amp; TACTICAL BRIEFING</span>
        <button id="m-close" class="tac-btn">CLOSE</button>
      </div>
      <div class="modal-grid">
        <div class="sub-card"><div class="cyan">MOVEMENT</div><p class="mono-bright">A / D or Arrows: Move<br>SPACE / W: Jump<br>SHIFT: Combat Dodge (i-frames)</p></div>
        <div class="sub-card"><div class="cyan">COMBAT</div><p class="mono-bright">Mouse: Aim · Left Click: Fire<br>1 / 2 / Q: Select Pistol / Rifle<br>3 / Right Click / V: Energy Blade<br>R: Reload</p></div>
        <div class="sub-card"><div class="cyan">ABILITIES &amp; WORLD</div><p class="mono-bright">E: Interact / Terminals / Doors<br>F: EMP Grenade (Stuns &amp; Breaks Shields)<br>Hold G: Energy Shield (Reflects Bolts)<br>T: Tactical Scanner Pulse</p></div>
        <div class="sub-card"><div class="cyan">MENUS</div><p class="mono-bright">I: Loadout &amp; Upgrades<br>M: World Map · J: Data Archive<br>F11: Fullscreen · ESC: Pause Menu</p></div>
      </div>
    `, (root) => {
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openCreditsModal(onClose) {
    const rows = CREDITS_ENTRIES.map((c) => `
      <div class="sub-card">
        <div class="cyan">${c.role}</div>
        <div class="mono-bright" style="margin-top:4px">${c.name}</div>
      </div>`).join("");
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">PROJECT: ECLIPSE // CREDITS</span>
        <button id="m-close" class="tac-btn">CLOSE</button>
      </div>
      <div class="tagline" style="margin-top:0">THE SIGNAL WAS NEVER A WARNING. IT WAS A LOCK.</div>
      <div class="modal-grid">${rows}</div>
    `, (root) => {
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openSettingsModal(settings, onSave, onClose) {
    const str = UI_STRINGS[this.lang];
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${str.settingsTitle}</span>
        <button id="m-close" class="tac-btn">${str.doneBtn}</button>
      </div>
      <div class="modal-grid">
        <div class="sub-card">
          <label class="row-between"><span>${str.masterVol}</span><span id="v-master" class="cyan">${Math.round(settings.master * 100)}%</span></label>
          <input id="s-master" type="range" min="0" max="100" value="${Math.round(settings.master * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>${str.musicVol}</span><span id="v-music" class="cyan">${Math.round(settings.music * 100)}%</span></label>
          <input id="s-music" type="range" min="0" max="100" value="${Math.round(settings.music * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>${str.sfxVol}</span><span id="v-sfx" class="cyan">${Math.round(settings.sfx * 100)}%</span></label>
          <input id="s-sfx" type="range" min="0" max="100" value="${Math.round(settings.sfx * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>${str.voiceVol}</span><span id="v-voice" class="cyan">${Math.round(settings.voice * 100)}%</span></label>
          <input id="s-voice" type="range" min="0" max="100" value="${Math.round(settings.voice * 100)}" style="width:100%" />
        </div>
        <div class="sub-card">
          <div class="cyan" style="margin-bottom:10px">DISPLAY, LANGUAGE &amp; INPUT</div>
          <label class="row-between" style="margin-bottom:10px">
            <span>${str.langLabel}</span>
            <select id="s-lang" class="tac-btn" style="padding:4px 8px">
              <option value="en" ${settings.language !== "hi" ? "selected" : ""}>ENGLISH</option>
              <option value="hi" ${settings.language === "hi" ? "selected" : ""}>HINDI</option>
            </select>
          </label>
          <label class="row-between" style="margin-bottom:10px">
            <span>${str.muteAll}</span>
            <input id="s-mute" type="checkbox" ${settings.muted ? "checked" : ""} />
          </label>
          <label class="row-between" style="margin-bottom:10px">
            <span>${str.screenShake}</span>
            <input id="s-shake" type="checkbox" ${settings.screenShake ? "checked" : ""} />
          </label>
          <label class="row-between" style="margin-bottom:10px">
            <span>${str.touchLabel}</span>
            <select id="s-touch" class="tac-btn" style="padding:4px 8px">
              <option value="auto" ${settings.touchControls === "auto" ? "selected" : ""}>AUTO</option>
              <option value="on" ${settings.touchControls === "on" ? "selected" : ""}>ALWAYS ON</option>
              <option value="off" ${settings.touchControls === "off" ? "selected" : ""}>OFF</option>
            </select>
          </label>
          <button id="s-test-audio" class="tac-btn" style="width:100%;margin-top:8px">${str.testAudio}</button>
          <button id="s-fs" class="tac-btn primary" style="width:100%;margin-top:8px">${str.toggleFs}</button>
        </div>
        <div class="sub-card">
          <div class="cyan" style="margin-bottom:10px">MOBILE CONTROLS</div>
          <label class="row-between"><span>Joystick Sensitivity</span><span id="v-jsens" class="cyan">${Math.round((settings.joystickSensitivity ?? 1) * 100)}%</span></label>
          <input id="s-jsens" type="range" min="50" max="180" value="${Math.round((settings.joystickSensitivity ?? 1) * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>Aim Sensitivity</span><span id="v-asens" class="cyan">${Math.round((settings.aimSensitivity ?? 1) * 100)}%</span></label>
          <input id="s-asens" type="range" min="50" max="180" value="${Math.round((settings.aimSensitivity ?? 1) * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>Button Size</span><span id="v-bsize" class="cyan">${Math.round((settings.buttonSize ?? 1) * 100)}%</span></label>
          <input id="s-bsize" type="range" min="80" max="140" value="${Math.round((settings.buttonSize ?? 1) * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:8px"><span>Button Opacity</span><span id="v-bop" class="cyan">${Math.round((settings.buttonOpacity ?? 0.82) * 100)}%</span></label>
          <input id="s-bop" type="range" min="35" max="100" value="${Math.round((settings.buttonOpacity ?? 0.82) * 100)}" style="width:100%" />
          <label class="row-between" style="margin-top:10px">
            <span>Left-Handed Layout</span>
            <input id="s-lefty" type="checkbox" ${settings.leftHanded ? "checked" : ""} />
          </label>
          <label class="row-between" style="margin-top:10px">
            <span>Haptic Feedback</span>
            <input id="s-haptics" type="checkbox" ${settings.haptics !== false ? "checked" : ""} />
          </label>
          <button id="s-reset-mobile" class="tac-btn" style="width:100%;margin-top:10px">RESET MOBILE CONTROLS</button>
        </div>
      </div>
    `, (root) => {
      const bindSlider = (id, vid, key) => {
        const el = root.querySelector(id);
        if (!el) return;
        el.oninput = () => {
          settings[key] = Number(el.value) / 100;
          const vv = root.querySelector(vid); if (vv) vv.textContent = `${el.value}%`;
          onSave(settings);
        };
      };
      bindSlider("#s-master", "#v-master", "master");
      bindSlider("#s-music", "#v-music", "music");
      bindSlider("#s-sfx", "#v-sfx", "sfx");
      bindSlider("#s-voice", "#v-voice", "voice");
      bindSlider("#s-jsens", "#v-jsens", "joystickSensitivity");
      bindSlider("#s-asens", "#v-asens", "aimSensitivity");
      bindSlider("#s-bsize", "#v-bsize", "buttonSize");
      bindSlider("#s-bop", "#v-bop", "buttonOpacity");
      const mute = root.querySelector("#s-mute");
      mute.onchange = () => { settings.muted = mute.checked; onSave(settings); };
      const shake = root.querySelector("#s-shake");
      shake.onchange = () => { settings.screenShake = shake.checked; onSave(settings); };
      const touch = root.querySelector("#s-touch");
      touch.onchange = () => { settings.touchControls = touch.value; onSave(settings); };
      const langSel = root.querySelector("#s-lang");
      if (langSel) langSel.onchange = () => { settings.language = langSel.value; onSave(settings); };
      const lefty = root.querySelector("#s-lefty");
      if (lefty) lefty.onchange = () => { settings.leftHanded = lefty.checked; onSave(settings); };
      const haptics = root.querySelector("#s-haptics");
      if (haptics) haptics.onchange = () => { settings.haptics = haptics.checked; onSave(settings); };
      const resetMobile = root.querySelector("#s-reset-mobile");
      if (resetMobile) resetMobile.onclick = () => {
        settings.joystickSensitivity = 1.0;
        settings.aimSensitivity = 1.0;
        settings.buttonSize = 1.0;
        settings.buttonOpacity = 0.82;
        settings.leftHanded = false;
        settings.haptics = true;
        settings.touchControls = "auto";
        onSave(settings);
        this.closeModal();
        this.openSettingsModal(settings, onSave, onClose);
      };
      root.querySelector("#s-test-audio").onclick = () => {
        this.audio.unlock();
        this.audio.playSfx("ui");
        this.audio.playVoice?.("kael", "Understood.", { interrupt: true });
        this.showToast("Audio test played.");
      };
      root.querySelector("#s-fs").onclick = () => { this.audio.unlock(); toggleFullscreen(); };
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openChapterSelect(unlockedChapter, onSelect, onClose) {
    const str = UI_STRINGS[this.lang];
    const cards = CHAPTERS.map((ch) => {
      const locked = ch.id > unlockedChapter;
      const hiCh = this.lang === "hi" ? CHAPTER_HI[ch.id] : null;
      return `
        <div class="sub-card ${locked ? "" : "active"}">
          <div class="cyan">${ch.code} // ${hiCh?.title || ch.title}</div>
          <div class="mono-dim" style="margin:4px 0 10px">${hiCh?.region || ch.region}</div>
          <button class="tac-btn ${locked ? "" : "primary"}" data-ch="${ch.id}" ${locked ? "disabled" : ""}>
            ${locked ? str.locked : str.deployCh}
          </button>
        </div>`;
    }).join("");

    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${str.chapterSelectTitle} (${CHAPTERS.length})</span>
        <button id="m-close" class="tac-btn">${str.backBtn}</button>
      </div>
      <div class="modal-grid">${cards}</div>
    `, (root) => {
      root.querySelectorAll("[data-ch]").forEach((b) => {
        b.onclick = () => { this.closeModal(); onSelect(Number(b.dataset.ch)); };
      });
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openInventoryAndUpgrades(player, onChanged, onClose) {
    const render = () => {
      const wpnCards = ["pistol", "rifle"].map((id) => {
        const unlocked = player.weaponsUnlocked.includes(id);
        const w = WEAPON_DEFS[id];
        const sel = player.selectedWeapon === id;
        const imgUrl = this.assets.atlas?.ui?.[w.icon] || "";
        return `
          <div class="sub-card ${sel ? "active" : ""}">
            <div class="row-between"><span class="cyan">${w.name}</span><span class="mono-dim">${sel ? "EQUIPPED" : (unlocked ? "READY" : "LOCKED")}</span></div>
            <img src="${imgUrl}" style="width:100%;height:88px;object-fit:cover;margin:8px 0;border:1px solid var(--border-dim)" />
            <div class="mono-dim">DMG: ${player.getWeaponDamage(id)} · MAG: ${w.magSize}</div>
            ${unlocked && !sel ? `<button class="tac-btn primary" data-equip="${id}" style="margin-top:8px;width:100%">EQUIP</button>` : ""}
          </div>`;
      }).join("");

      const equipList = [
        { id: "scanner", name: "TACTICAL SCANNER [T]", icon: "wpn_scanner", desc: "Reveals buried conduits & nearby caches." },
        { id: "emp", name: "EMP GRENADE [F]", icon: "wpn_emp_grenade", desc: "Stuns machines & shatters hex shields." },
        { id: "hacking", name: "HACKING TOOL", icon: "wpn_hacking_tool", desc: "Bypasses Varyn relay and security locks." },
        { id: "blade", name: "ENERGY BLADE [RMB/V]", icon: "wpn_energy_blade", desc: "High-damage plasma melee slash." },
        { id: "shield", name: "ENERGY SHIELD [HOLD G]", icon: "wpn_hacking_tool", desc: "Blocks & reflects incoming enemy fire." }
      ].map((eq) => {
        const has = player.hasEquipment(eq.id);
        return `
          <div class="sub-card ${has ? "active" : ""}">
            <div class="cyan">${eq.name}</div>
            <div class="mono-dim" style="margin-top:4px">${has ? eq.desc : "UNLOCKED IN LATER CHAPTER"}</div>
          </div>`;
      }).join("");

      const upgItems = [
        { key: "pistolDmg", name: "Pulse Pistol Capacitor", max: 3, cost: 30, desc: "+5 DMG per level" },
        { key: "rifleDmg", name: "Plasma Rifle Accelerator", max: 3, cost: 40, desc: "+6 DMG per level" },
        { key: "bladeDmg", name: "Energy Blade Harmonic", max: 3, cost: 40, desc: "+14 Melee DMG per level" },
        { key: "armorHp", name: "Recon Armor Plating", max: 3, cost: 35, desc: "+25 Max HP per level" },
        { key: "energyCap", name: "Suit Core Battery", max: 3, cost: 30, desc: "+25 Max Energy per level" }
      ].map((u) => {
        const lvl = player.upgrades[u.key] || 0;
        const nextCost = u.cost + lvl * 15;
        const maxed = lvl >= u.max;
        const can = !maxed && player.shards >= nextCost;
        return `
          <div class="sub-card">
            <div class="row-between"><span class="cyan">${u.name}</span><span class="mono-bright">LVL ${lvl}/${u.max}</span></div>
            <div class="mono-dim" style="margin:4px 0 8px">${u.desc}</div>
            <button class="tac-btn ${can ? "primary" : ""}" data-upg="${u.key}" data-cost="${nextCost}" ${can ? "" : "disabled"}>
              ${maxed ? "MAXED OUT" : `UPGRADE (${nextCost} SHARDS)`}
            </button>
          </div>`;
      }).join("");

      this.openModal(`
        <div class="modal-title-row">
          <span class="cyan">LOADOUT &amp; UPGRADES // SHARDS: ${player.shards}</span>
          <button id="m-close" class="tac-btn">RESUME</button>
        </div>
        <div class="panel-header">WEAPONS</div>
        <div class="modal-grid" style="margin-bottom:14px">${wpnCards}</div>
        <div class="panel-header">EQUIPMENT &amp; ABILITIES</div>
        <div class="modal-grid" style="margin-bottom:14px">${equipList}</div>
        <div class="panel-header">FIELD UPGRADES</div>
        <div class="modal-grid">${upgItems}</div>
      `, (root) => {
        root.querySelectorAll("[data-equip]").forEach((b) => {
          b.onclick = () => {
            player.selectedWeapon = b.dataset.equip;
            this.audio.playSfx("ui");
            onChanged();
            render();
          };
        });
        root.querySelectorAll("[data-upg]").forEach((b) => {
          b.onclick = () => {
            const k = b.dataset.upg;
            const cost = Number(b.dataset.cost);
            if (player.shards >= cost) {
              player.shards -= cost;
              player.upgrades[k] = (player.upgrades[k] || 0) + 1;
              player.refreshStatsFromUpgrades();
              this.audio.playSfx("pickup");
              onChanged();
              render();
            }
          };
        });
        root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
      });
    };
    render();
  }

  openWorldMap(currentCh, unlockedCh, chapterObj, onClose) {
    const nodesHtml = WORLD_MAP_NODES.map((n) => {
      const active = n.ch === currentCh;
      const done = n.ch < currentCh;
      const locked = n.ch > unlockedCh;
      const color = active ? "#3de8ff" : (done ? "#22c55e" : (locked ? "#475569" : "#94a3b8"));
      return `
        <div style="position:absolute;left:${n.x}%;top:${n.y}%;transform:translate(-50%,-50%);text-align:center">
          <div style="width:13px;height:13px;border-radius:50%;margin:0 auto 3px;background:${color};box-shadow:0 0 10px ${color};border:2px solid #091016"></div>
          <div style="font-family:var(--font-mono);font-size:9px;white-space:nowrap;background:rgba(9,13,18,0.88);padding:1px 4px;border:1px solid ${color}">
            CH${String(n.ch).padStart(2, "0")}: ${n.name}
          </div>
        </div>`;
    }).join("");

    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">TACTICAL WORLD MAP // NOVA-7 TO CORE</span>
        <button id="m-close" class="tac-btn">RESUME</button>
      </div>
      <div class="sub-card" style="margin-bottom:12px">
        <div class="cyan">CURRENT OBJECTIVE (${chapterObj.code})</div>
        <div style="margin-top:4px">${chapterObj.objective}</div>
      </div>
      <div style="position:relative;height:340px;background:radial-gradient(circle at 60% 55%, #11222e, #080d12);border:1px solid var(--border-dim);overflow:hidden">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          <polyline fill="none" stroke="rgba(61,232,255,0.35)" stroke-width="0.6" stroke-dasharray="1.5,1"
            points="${WORLD_MAP_NODES.map((n) => `${n.x},${n.y}`).join(" ")}" />
        </svg>
        ${nodesHtml}
      </div>
    `, (root) => {
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openDataArchive(collectedLogs, endingsUnlocked, onClose) {
    const str = UI_STRINGS[this.lang];
    const allLogs = Object.values(DATA_LOGS);
    const cards = allLogs.map((l) => {
      const found = collectedLogs.includes(l.id);
      const hiLog = this.lang === "hi" ? DATA_LOGS_HI[l.id] : null;
      return `
        <div class="sub-card ${found ? "active" : ""}">
          <div class="row-between">
            <span class="cyan">${found ? (hiLog?.title || l.title) : `ENCRYPTED RECORD // CH ${String(l.chapter).padStart(2, "0")}`}</span>
            <span class="mono-dim">${found ? l.author : str.locked}</span>
          </div>
          <p class="mono-bright" style="margin:8px 0 0;line-height:1.45;font-size:12px">
            ${found ? (hiLog?.body || l.body) : "Explore Sector " + String(l.chapter).padStart(2, "0") + " terminals to decrypt this record."}
          </p>
        </div>`;
    }).join("");

    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${str.archiveTitle} // ${collectedLogs.length} / ${allLogs.length} ${str.decrypted}</span>
        <button id="m-close" class="tac-btn">${str.resumeBtn}</button>
      </div>
      <div class="mono-dim" style="margin-bottom:10px">ENDINGS RECORDED: ${endingsUnlocked.length ? endingsUnlocked.join(", ") : "—"}</div>
      <div class="modal-grid">${cards}</div>
    `, (root) => {
      root.querySelector("#m-close").onclick = () => { this.closeModal(); if (onClose) onClose(); };
    });
  }

  openEnergyPuzzle(title, onSolved, onCancel) {
    // 4-node conduit alignment puzzle: align all 4 segments to vertical/horizontal match (state === 0)
    const states = [1, 2, 3, 1];
    const glyphs = ["━", "┃", "┏", "┗"];
    const render = () => {
      const solved = states.every((s) => s === 0);
      this.openModal(`
        <div class="modal-title-row">
          <span class="cyan">POWER ROUTING // ${title}</span>
          <button id="m-cancel" class="tac-btn">ABORT</button>
        </div>
        <p class="mono-bright">Click each Varyn conduit node to rotate it into horizontal alignment (━) to complete the power circuit.</p>
        <div class="circuit-grid">
          ${states.map((s, idx) => `<button class="circuit-tile ${s === 0 ? "lit" : ""}" data-node="${idx}">${glyphs[s]}</button>`).join("")}
        </div>
        <div class="row-between">
          <span class="mono-dim">ALIGNED NODES: ${states.filter((s) => s === 0).length} / 4</span>
          <button id="m-engage" class="tac-btn primary" ${solved ? "" : "disabled"}>ENGAGE CIRCUIT</button>
        </div>
      `, (root) => {
        root.querySelectorAll("[data-node]").forEach((btn) => {
          btn.onclick = () => {
            const idx = Number(btn.dataset.node);
            states[idx] = (states[idx] + 1) % 4;
            this.audio.playSfx("ui");
            render();
          };
        });
        root.querySelector("#m-engage").onclick = () => {
          this.audio.playSfx("pickup");
          this.closeModal();
          onSolved();
        };
        root.querySelector("#m-cancel").onclick = () => { this.closeModal(); onCancel(); };
      });
    };
    render();
  }

  openHackingMiniGame(title, onSuccess, onCancel) {
    let stage = 1;
    let pos = 0;
    let dir = 1;
    const zoneStart = 38;
    const zoneWidth = 24;

    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">HACKING INTERFACE // ${title}</span>
        <button id="m-cancel" class="tac-btn">ABORT</button>
      </div>
      <p class="mono-bright">Lock the cyan signal window 3 times! Stage <span id="hk-stage" class="cyan">1 / 3</span></p>
      <div class="hack-bar">
        <div class="hack-zone" style="left:${zoneStart}%;width:${zoneWidth}%"></div>
        <div id="hk-cur" class="hack-cursor" style="left:0%"></div>
      </div>
      <div class="row-between">
        <span id="hk-msg" class="mono-dim">Press LOCK SIGNAL when the amber cursor enters the cyan zone.</span>
        <button id="hk-lock" class="tac-btn primary">LOCK SIGNAL</button>
      </div>
    `, (root) => {
      let last = performance.now();
      const step = (now) => {
        const dt = (now - last) / 1000;
        last = now;
        const speed = 78 + stage * 22;
        pos += dir * speed * dt;
        if (pos >= 98) { pos = 98; dir = -1; }
        if (pos <= 0) { pos = 0; dir = 1; }
        const cur = root.querySelector("#hk-cur");
        if (cur) cur.style.left = `${pos}%`;
        this.activeHackAnim = requestAnimationFrame(step);
      };
      this.activeHackAnim = requestAnimationFrame(step);

      root.querySelector("#hk-lock").onclick = () => {
        if (pos >= zoneStart && pos <= zoneStart + zoneWidth) {
          this.audio.playSfx("pickup");
          if (stage >= 3) {
            this.closeModal();
            onSuccess();
          } else {
            stage++;
            root.querySelector("#hk-stage").textContent = `${stage} / 3`;
            root.querySelector("#hk-msg").textContent = "Cipher segment locked! Next harmonic...";
          }
        } else {
          this.audio.playSfx("playerHurt");
          root.querySelector("#hk-msg").textContent = "Signal drift! Try again when aligned.";
        }
      };
      root.querySelector("#m-cancel").onclick = () => { this.closeModal(); onCancel(); };
    });
  }

  openFinalDecision(onChoose) {
    const s = UI_STRINGS[this.lang];
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${s.decisionTitle}</span>
      </div>
      <p style="line-height:1.5">${s.decisionIntro}</p>
      <div class="modal-grid">
        <div class="sub-card active">
          <div class="cyan">${s.optATitle}</div>
          <p class="mono-bright" style="font-size:12px;line-height:1.45">${s.optADesc}</p>
          <button id="choose-a" class="tac-btn primary" style="width:100%">${s.optABtn}</button>
        </div>
        <div class="sub-card active" style="border-color:var(--amber)">
          <div class="amber">${s.optBTitle}</div>
          <p class="mono-bright" style="font-size:12px;line-height:1.45">${s.optBDesc}</p>
          <button id="choose-b" class="tac-btn" style="width:100%;border-color:var(--amber);color:var(--amber)">${s.optBBtn}</button>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#choose-a").onclick = () => { this.closeModal(); onChoose("A"); };
      root.querySelector("#choose-b").onclick = () => { this.closeModal(); onChoose("B"); };
    });
  }

  openTrueFinaleDecision(onChoose) {
    const s = UI_STRINGS[this.lang];
    this.openModal(`
      <div class="modal-title-row">
        <span class="cyan">${s.finaleTitle}</span>
      </div>
      <p style="line-height:1.5">${s.finaleIntro}</p>
      <div class="modal-grid">
        <div class="sub-card active">
          <div class="cyan">${s.optCTitle}</div>
          <p class="mono-bright" style="font-size:12px;line-height:1.45">${s.optCDesc}</p>
          <button id="choose-c" class="tac-btn primary" style="width:100%">${s.optCBtn}</button>
        </div>
        <div class="sub-card active" style="border-color:var(--amber)">
          <div class="amber">${s.optDTitle}</div>
          <p class="mono-bright" style="font-size:12px;line-height:1.45">${s.optDDesc}</p>
          <button id="choose-d" class="tac-btn" style="width:100%;border-color:var(--amber);color:var(--amber)">${s.optDBtn}</button>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#choose-c").onclick = () => { this.closeModal(); onChoose("C"); };
      root.querySelector("#choose-d").onclick = () => { this.closeModal(); onChoose("D"); };
    });
  }

  openDeathScreen(onRespawn, onRestartChapter, onMainMenu) {
    const s = UI_STRINGS[this.lang];
    this.openModal(`
      <div class="modal-title-row">
        <span class="red">${s.deathTitle}</span>
      </div>
      <p class="mono-bright">${s.deathDesc}</p>
      <div class="menu-buttons">
        <button id="d-respawn" class="tac-btn primary">${s.restoreCp}</button>
        <button id="d-restart" class="tac-btn">${s.restartChBtn}</button>
        <button id="d-menu" class="tac-btn danger">${s.returnMenu}</button>
      </div>
    `, (root) => {
      root.querySelector("#d-respawn").onclick = () => { this.closeModal(); onRespawn(); };
      root.querySelector("#d-restart").onclick = () => { this.closeModal(); onRestartChapter(); };
      root.querySelector("#d-menu").onclick = () => { this.closeModal(); onMainMenu(); };
    });
  }
}
