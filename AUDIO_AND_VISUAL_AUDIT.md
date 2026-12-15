# PROJECT: ECLIPSE — Audio and Visual Audit

## 1. 202 Image Asset Audit Summary
- **Total source files in `scifi/`**: **202** `.png` images (all preserved untouched).
- **Manifest & Audit**: `PROJECT_ECLIPSE_ASSETS/asset_manifest.json` & `PROJECT_ECLIPSE_ASSETS/asset_audit_report.md`.
- **Runtime Processed Assets (`assets/atlas.json`)**: **205** entries derived from **178** unique runtime images:
  - `119` sliced/normalized sprite strips (per-sheet pose-height normalized, watermark-cleaned)
  - `20` environment backgrounds (`1280x720`, 94% corner-cropped) + `5` transparent parallax layers
  - `10` cinematics + `10` sliced prologue storyboard panels (from `#53`)
  - `20` dialogue portraits (5 cast members × 4 expressions from `#172`)
  - `6` weapon/equipment icons, `13` prop/hazard/pickup/VFX/UI atlases, `2` tilesets.
- **Excluded from Runtime**:
  - `22` `reference_only` sheets (turnarounds, QC audit `#29`, style bible `#36`, UI spec `#120`, concept designs)
  - `2` `duplicate_skip` exact SHA-256 duplicates (`#111`, `#118`).

## 2. Visual Depth & Integration Check
- **Parallax & Atmosphere**: Backgrounds, `ENV_LAYER_*` transparent overlays, atmospheric particles, non-blocking decorative props (`PRP_COLONY_PROPS_001`, `PRP_VARYN_RUINS_001`, `PRP_LAB_EQUIPMENT_001`), and `OBJ_TERMINALS_001` consoles verified in Edge screenshots.
- **Character Scale Verification**: All 15 Kael animations measure `143–146px` upright standing height (`119–124px` crouched/dodge; `146px -> 37px` death collapse).

## 3. Audio, Voice & Atmosphere Audit
- **External Audio Files**: **0** pre-recorded `.mp3`/`.wav`/`.ogg` files in workspace.
- **Implemented Audio Engine (`src/core/AudioEngine.js`)**:
  - **11 Music States**: `menu`, `intro`, `nova7`, `varyn`, `danger`, `combat`, `miniboss`, `boss`, `victory`, `defeat`, `transition` with gain fade-in and pause ducking (`setPaused`).
  - **Ambience**: Filtered noise atmospheric beds (`nova7`, `varyn`, `core`, `menu`).
  - **22 SFX**: Weapon shots, charges, Energy Blade, reloads, impacts, explosions, surface footsteps (`footstep_metal`, `footstep_stone`), jumps, landings, dodges, door open/close, pickups, EMP, Shield, Scanner, UI, boss telegraphs & defeats.
  - **Voice Playback**: Web Speech API (`window.speechSynthesis`) with character pitch/rate profiles + Web Audio comms squelch tones. Verified `ctxState: "running"` and `voice:kael` firing via Settings `TEST AUDIO & VOICE` in Edge (`--autoplay-policy=no-user-gesture-required`).
  - **Limitation**: Spoken English relies on client OS TTS rather than pre-recorded human voice actors.
