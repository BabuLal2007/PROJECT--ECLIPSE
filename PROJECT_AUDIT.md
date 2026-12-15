# PROJECT: ECLIPSE — COMPLETE GAME AUDIT

**Audit Mode:** Non-destructive read-only inspection of the entire workspace (`D:\scifi game`).  
**Date:** 2026-12-15  
**Engine / Stack:** Native HTML5 Canvas (`1920x1080` internal buffer with `1.5x` transform for `1280x720` logical world space), Vanilla ES Modules (`src/`), CSS3 (`styles/eclipse.css`), served via PowerShell multi-threaded `TcpListener` (`scripts/serve.ps1` on `http://127.0.0.1:8080/`).

---

## 1. Complete Source Architecture Inventory

| Layer | File Path | Role & Key Symbols |
|---|---|---|
| Entry | `index.html`, `PLAY_ECLIPSE.bat` | Shell DOM, Canvas (`#game-canvas`), Loading/Menu/HUD/Touch/Modal/Cinematic overlays |
| Styles | `styles/eclipse.css` | Tactical HUD, boss bar, timer & toast banners, bilingual responsive layouts, portrait mobile bar |
| Coordinator | `src/main.js` | `EclipseGame` class, `startChapter()`, progression gear sync, save persistence, damage/pickup/victory loops |
| Localization | `src/core/i18n.js` | `UI_STRINGS`, `CHAPTER_HI`, `PROLOGUE_HI`, `DATA_LOGS_HI`, `DIALOGUES_HI`, `ENDINGS_HI`, `t()` |
| Asset Loader | `src/core/AssetLoader.js` | `AssetLoader`, `init()`, `ensureChapterAssets()`, `drawSpriteFrame()`, `getTileset()`, `getPortrait()` |
| Audio | `src/core/AudioEngine.js` | `AUDIO_MANIFEST`, `AudioEngine`, real-time Web Audio synth music/SFX/ambience + Web Speech API TTS |
| Input | `src/core/Input.js` | `Input` — Desktop keyboard (`A/D`, `Space/W`, `S`, `Shift`, `1/2/3/Q`, `E/F/G/T/R`, Mouse) & Mobile Touch |
| Persistence | `src/core/SaveSystem.js` | `SaveSystem` (`localStorage` keys `project_eclipse_save_v1`, `project_eclipse_settings_v1`), corruption guard |
| Game Systems | `src/game/Camera.js`, `Physics.js`, `Player.js`, `Enemy.js`, `Boss.js`, `ProjectilesAndVFX.js`, `WorldRenderer.js` | Smooth lookahead camera, AABB/one-way/collapsible/moving physics, Kael combat/animations, 7 enemy archetypes, 3 multi-phase bosses, tile-rendered worlds |
| Data | `src/data/chapters.js`, `src/data/story.js` | `WORLD_MAP_NODES`, `CHAPTERS` (Ch 1–8), `PROLOGUE_PANELS` (10), `DATA_LOGS` (8), `DIALOGUES`, `ENDINGS` (A & B), `CREDITS_ENTRIES` |
| UI | `src/ui/UIManager.js` | Menus, bilingual HUD, portraits + waveform dialogue, Energy Puzzle, Hacking Mini-game, Inventory/Workbenches, World Map, Data Archive |
| Asset Pipeline & QA | `scripts/process_assets.ps1`, `scripts/smoke_check.mjs`, `scripts/deep_qa_test.mjs`, `scripts/browser_e2e_test.mjs`, `scripts/full_visual_qa.mjs` | C# 2D seam-carved sprite pipeline (`112` strips), BFS reachability tests, headless Edge CDP verification |

---

## 2. Existing 8 Playable Levels Audit

1. **CH 01 — THE LAST TRANSMISSION** (`width: 3400`, Nova-7 Landing Zone)
   - *Theme / Art:* `ENV_NOVA7_LANDING_001` → `ENV_NOVA7_NIGHT_001`, layers `SKYLINE` & `FOG`, Nova-7 metallic deck tiles.
   - *Enemies / Boss:* 3× `scout`, 2× `hunter` (No Boss).
   - *Objectives & Progression:* Recover Tactical Scanner `[T]` → Recover Plasma Rifle `[2/Q]` → Activate Checkpoint → Restore Local Power Relay (unlocks `ch1_relay_door`) → Read Log 01 → Activate Emergency Beacon (unlocks `ch1_gate`) → Exit.
   - *Dialogues:* `ch1_intro`, `ch1_scanner`, `ch1_rifle`, `ch1_relay`, `ch1_beacon`.

2. **CH 02 — DEAD CITY** (`width: 3600`, Residential & Comms Hub)
   - *Theme / Art:* `ENV_NOVA7_CITY_001` → `ENV_NOVA7_COMMS_001`, layers `MIDGROUND` & `FOG`.
   - *Mechanics:* Vertical elevator over central pit `[1450..1750]`, electric floor hazards, Upgrade Workbench.
   - *Enemies:* 2× `scout`, 3× `hunter`.
   - *Objectives:* Recover EMP Grenade `[F]` → Save Station → Optional Log 02 & Workbench → Solve Comms Power Grid (`puzzle`, unlocks `ch2_gate`) → Descend via Exit.
   - *Dialogues:* `ch2_start`, `ch2_emp`, `ch2_power_done`.

3. **CH 03 — THE SIGNAL BELOW** (`width: 3700`, Varyn Tunnels & Relay)
   - *Theme / Art:* `ENV_VARYN_TUNNEL_001` → `ENV_VARYN_CAVE_001`, Varyn cyan conduit tiles.
   - *Mechanics:* Horizontal sliding lift over pit `[1700..1860]`, timed laser emitter, Hacking Mini-game.
   - *Enemies:* 3× `stalker`, 2× `sentinel`.
   - *Objectives:* Acquire Hacking Interface → Hack Varyn Relay Seal (`ch3_relay_door`) → Read Log 03 → Align Relay & Speak to The Architect (`puzzle`, unlocks `ch3_exit_gate`).
   - *Dialogues:* `ch3_start`, `ch3_architect`.

4. **CH 04 — THE FORGOTTEN WORLD** (`width: 3800`, Varyn Underground City)
   - *Theme / Art:* `ENV_VARYN_CITY_001` → `ENV_VARYN_VAULT_001`, spinning saw hazard.
   - *Enemies & Boss:* 2× `stalker`, 2× `sentinel`, **BOSS 1: THE WARDEN (`warden`, 1100 HP)**.
   - *Objectives:* Claim Varyn Energy Blade (`equip_unlock`) → Read Log 04 → Sanctuary Checkpoint → Defeat THE WARDEN (unlocks `ch4_boss_gate`) → Ascend.
   - *Dialogues:* `ch4_start`, `ch4_blade`, `ch4_warden_intro`, `ch4_warden_dead`.

5. **CH 05 — BROKEN ALLIANCE** (`width: 3600`, Nova-7 Research & Security Lab)
   - *Theme / Art:* `ENV_NOVA7_LAB_001` → `ENV_NOVA7_ALERT_001`, sweeping security cameras (`cam_1`, `cam_2`).
   - *NPCs:* `npc_lena` (`x=2560`), `npc_darius` (`x=2980`), `npc_voss` (`x=3120`).
   - *Enemies:* 4× `trooper`, 2× `turret`, 1× `hunter`.
   - *Objectives:* Workbench → Hack Lab Lockdown (`ch5_lab_door`) → Log 05 → Confront Voss & Rescue Lena (`dialogue_gate`, unlocks `ch5_exit_gate`) → Descend.
   - *Dialogues:* `ch5_confront`, `ch5_after`.

6. **CH 06 — THE ARCHITECT** (`width: 3900`, Central Varyn AI Facility)
   - *Theme / Art:* `ENV_VARYN_ARCHIVE_001` → `ENV_VARYN_TIERS_001`.
   - *Enemies & Boss:* 2× `sentinel`, 1× `executor_std` ("Heavy Executor"), **BOSS 2: THE SENTINEL (`sentinel_boss`, 1450 HP)**.
   - *Objectives:* Authorize Energy Shield `[G]` → Log 06 → Checkpoint → Align Archive Matrix (`puzzle`, unlocks `ch6_archive_door`) → Defeat THE SENTINEL (unlocks `ch6_exit_gate`).
   - *Dialogues:* `ch6_start`, `ch6_sentinel_dead`.

7. **CH 07 — THE COLLAPSE** (`width: 3900`, Unstable Varyn Core)
   - *Theme / Art:* `ENV_VARYN_TIERS_001` → `ENV_NOVA7_ALERT_001`, **210-second overload timer (`timedLimitSec: 210`)**, collapsible platforms + vertical lift over two reactor pits, saw/laser/electric hazards.
   - *NPCs:* `npc_darius_ch7` (`x=3650`).
   - *Enemies & Boss:* 2× `stalker`, 1× `executor_std`, **BOSS 3: THE EXECUTOR (`executor_boss`, 1900 HP)**.
   - *Objectives:* Workbench → Survive & Defeat THE EXECUTOR (triggers `ch7_sacrifice` — Darius jams override and gives Final Access Key) → Claim Final Log 07 → Enter Control Chamber.
   - *Dialogues:* `ch7_start`, `ch7_sacrifice`.

8. **CH 08 — THE FINAL DECISION** (`width: 2400`, Central Control Chamber)
   - *Theme / Art:* `ENV_CORE_CHAMBER_001` → `ENV_CORE_SANCTUM_001`.
   - *NPCs:* `npc_lena_ch8` (`x=1760`), `npc_voss_ch8` (`x=1940`).
   - *Enemies:* 2× `sentinel`.
   - *Completion:* Interact with `ch8_decision` → plays `ch8_decision` dialogue → opens Decision Modal (`Ending A: Shutdown Eclipse` or `Ending B: Activate Eclipse`) → 3-slide Ending Cinematic + Credits.

---

## 3. Character & NPC Database (Verified Facts Only)

| Character | Gender | Documented Story Age | Personality | Existing Dialogue Keys | Current Voice Asset Status | Trigger Locations |
|---|---|---|---|---|---|---|
| **Kael Ryder** | Male | **29** (documented in design brief) | Disciplined, observant, pragmatic recon specialist | `ch1_intro[0]`, `ch1_scanner`, `ch1_rifle`, `ch1_beacon`, `ch2_start`, `ch2_emp`, `ch3_start`, `ch3_architect[1]`, `ch4_start`, `ch4_blade`, `ch6_start[1]`, `ch7_sacrifice[1]` | Web Speech fallback only (`baseHz: 118, pitch: 0.86`); **0 WAV/MP3 files on disk** | Ch 1–7 triggers + Audio Test |
| **Dr. Lena Morrow** | Female | **Adult** (lead scientist; exact numeral undocumented) | Principled, cautious, scientifically curious | `ch2_power_done`, `ch4_warden_dead`, `ch5_confront[0]`, `ch5_after`, `ch8_decision[1]` | Web Speech fallback (`baseHz: 218, pitch: 1.20`); **0 WAV/MP3 files on disk** | Ch 2, 4, 5, 8 (`npc_lena`, `npc_lena_ch8`) |
| **Commander Darius Vale** | Male | **Senior Adult** (veteran commander; exact numeral undocumented) | Protective, dutiful, blunt; shifts from control to trust | `ch1_intro[1]`, `ch1_relay`, `ch5_confront[2]`, `ch7_start`, `ch7_sacrifice[0,2]` | Web Speech fallback (`baseHz: 94, pitch: 0.72`); **0 WAV/MP3 files on disk** | Ch 1, 5, 7 (`npc_darius`, `npc_darius_ch7`) |
| **Dr. Elias Voss** | Male | **Mature Adult** (colony director; exact numeral undocumented) | Calculating, persuasive, obsessed with absolute control | `ch5_confront[1,3]`, `ch8_decision[0]` | Web Speech fallback (`baseHz: 132, pitch: 0.95`); **0 WAV/MP3 files on disk** | Ch 5, 8 (`npc_voss`, `npc_voss_ch8`) |
| **The Architect** | Non-human AI | **Ancient / Ageless AI** (pre-human Varyn network) | Cold, clinical, vast, unyielding until tested | `ch3_architect[0,2]`, `ch4_warden_intro`, `ch6_start[0,2]`, `ch6_sentinel_dead`, `ch8_decision[2]` | Web Speech fallback (`baseHz: 164, pitch: 0.60`); **0 WAV/MP3 files on disk** | Ch 3, 4, 6, 8 |

---

## 4. Technical, Control & Asset Audit Findings & Risks
1. **Desktop & Mobile Controls:** Verified working across `1920x1080`, `1600x900`, `1366x768`, `1280x720`, and emulated `360x800`, `390x844`, `412x915` (`13` visible in-bounds touch buttons). Physical mobile device hardware remains unverified in headless env.
2. **Save / Load Compatibility Risk (Expansion 8 → 16 Chapters):**
   - `SaveSystem.js` persists `version: 1`, `chapter` (`1..8`), `unlockedChapter` (`1..8`), `endingsUnlocked`. Expanding to 16 chapters MUST allow old 8-level saves (`unlockedChapter: 8`) to load seamlessly and continue into Chapter 9 (`UNLOCKED` when Chapter 8 completes or loaded post-Ch 8) WITHOUT invalidating `version: 1` data!
3. **Zero Pre-Baked Audio Files Risk:**
   - Currently `externalAudioFiles: 0`. Voice playback uses live browser `speechSynthesis`, which does not guarantee consistent male/female voice availability across different OS/mobile browsers or provide deterministic WAV buffers/timing. Windows OneCore voices (`Microsoft David`, `Microsoft Mark`, `Microsoft Zira`) are confirmed available to synthesize a complete WAV voice bank + `CHARACTER_DIALOGUE_DATABASE.json` + `AUDIO_ASSET_MANIFEST.json`.
4. **Unused Background & Layer Assets Identified:**
   - Six full 1920×1080 backgrounds (`ENV_EXCAVATION_PIT_001`, `ENV_NOVA7_HANGAR_001`, `ENV_NOVA7_TOWER_001`, `ENV_VARYN_CHAMBER_001`, `ENV_VARYN_GATE_001`, `ENV_VARYN_REACTOR_001`) + `ENV_LAYER_FOREGROUND_001` are processed in `assets/` and currently unassigned as primary chapters—ideal for Chapters 9–16.
5. **Gemini Corner Branding Scan Results:**
   - Automated scan across 411 `.png`/`.jpg` files detected exact 48×48 Gemini 4-point sparkle watermarks on raw sheets in `scifi/` (specifically at `(2576, 1386)` on 2720×1530 sheets and `(2917, 1168)` on 3061×1312 sheets) plus residual corner sparkles on processed sheets `UI_HUD_COMPONENTS_001.png`, `OBJ_TERMINALS_001.png`, and `TIL_NOVA7_METAL_001.jpg` (while also revealing false-positive bright pixels on sprite boots/armor that must be excluded by star-template correlation in the Cleanup Tool!).

---

## 5. Exact Implementation Sequence
1. Author planning deliverables (`PROJECT_AUDIT.md`, `LEVEL_EXPANSION_PLAN.md`, `CHARACTER_VOICE_BIBLE.md`, `AUDIO_ASSET_AUDIT.md`) — complete.
2. Implement Chapters 9–16 (`chapters.js`, `story.js`, `i18n.js`, `AudioEngine.js`, `UIManager.js`, `Enemy.js`/`Boss.js`/`WorldRenderer.js` enhancements + Save compatibility) and test BFS + E2E across all 16 levels.
3. Synthesize male/female/AI character-specific `.wav` voice assets via WinRT OneCore + C# DSP processing (`assets/audio/voices/`), build `CHARACTER_DIALOGUE_DATABASE.json` & `AUDIO_ASSET_MANIFEST.json`, wire `AudioEngine.js` buffer playback with synced subtitles & no overlap.
4. Build real Gemini Watermark Detection & Context-Aware Inpainting Studio (`serve.ps1` REST endpoints + C# 4-point star detector & patch-synthesis inpainter + in-game Asset Cleanup UI modal with Scan, Filter, Preview, Remove, Batch, Save Cleaned, Restore Original).
5. Execute Devil's Advocate QA across all 16 levels, voices, cleanup UI, old saves, and edge cases; produce `LEVEL_9_TO_16_IMPLEMENTATION_REPORT.md`, `VOICE_QA_REPORT.md`, and `FINAL_GAME_QA_REPORT.md`.
