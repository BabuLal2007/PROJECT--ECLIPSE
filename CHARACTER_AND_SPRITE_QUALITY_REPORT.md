# CHARACTER AND SPRITE QUALITY REPORT

**Inspection Scope:** All 112 processed sprite strips (`assets/sprites/*/`) mapped across 12 entity groups (`kael`, `voss`, `lena`, `darius`, `scout`, `hunter`, `stalker`, `sentinel`, `armored_orb`, `executor_std`, `warden`, `executor`) and their source PNG sheets in `D:\scifi game\scifi\`.

## 1. Root-Cause Defects Discovered & Fixed
1. **Miscounted `grid_hint` frame counts on 7 sprite sheets (`PROJECT_ECLIPSE_ASSETS/asset_manifest.json`):**
   - Visual inspection of raw contact sheet `raw_suspects.png` proved 7 raw sheets had incorrect manifest column counts, causing naive division to slice straight through torsos, limbs, and weapons:
     - `#42 SPR_SCOUT_HURT_001`: corrected `1x6` → `1x5`
     - `#89 SPR_HUNTER_CHARGE_001`: corrected `1x7` → `1x6`
     - `#91 SPR_HUNTER_HURT_001`: corrected `1x6` → `1x5`
     - `#128 SPR_EXECUTOR_STD_MELEE_001`: corrected `1x7` → `1x8` (root cause of Heavy Executor vertical split)
     - `#185 SPR_STALKER_LUNGE_001`: corrected `1x6` → `1x5`
     - `#186 SPR_STALKER_SLASH_001`: corrected `1x7` → `1x8`
     - `#187 SPR_STALKER_HURT_001`: corrected `1x6` → `1x5`
2. **Rigid vertical slicing & baked horizontal rule (`scripts/process_assets.ps1`):**
   - `#186 SPR_STALKER_SLASH_001` had a thin horizontal baseline rule connecting all 8 poses; updated `RemoveCornerWatermark` to detect and strip isolated horizontal line rules without harming paws.
   - `#7`, `#58`, `#104`, `#200`, `#202` had diagonal fists, extended energy blades, or non-uniform spacing that clipped under straight vertical column cuts. Replaced `DetectGridFrames`/`SaveNormalizedStrip` with `ExtractSeamFrames`/`SaveSeamStrip`: 1D DP anchor selection + 2D top-to-bottom minimum-cost seam carving (`dx ∈ [-3..+3]`) + `rowGroundY` baseline lift preservation.
   - Dropped right-edge border-clipped 8th pose on `#200 SPR_KAEL_RELOAD_001` (now 7 clean full-body poses).
3. **Floor-line sinking (`src/core/AssetLoader.js`):**
   - `drawSpriteFrame` previously added `+12 * scale` to `anchorBottom` offsets despite strips using `cellH - 8` padding; adjusted to `+8 * scale` so boots/claws sit flush on terrain tops.

## 2. Per-Character & Enemy Visual Validation

| Entity / Group | Sheets Audited | Clipping / Anatomy Check | Scale & Baseline Status | Result |
|---|---|---|---|---|
| **Kael Ryder** (`kael`) | 15 sheets (`SPR_KAEL_*`) | Head, arms, weapons, boots 100% intact across all actions | Uniform `250px` cell scale, `preserveLift` on run/jump | **FIXED / PASS** |
| **Dr. Lena Morrow** (`lena`) | 12 sheets (`SPR_LENA_*`) | Full-body sprites in Ch 5 & Ch 8; zero waist cutoff | Uniform `244px` scale, `anchorBottom=true` | **FIXED / PASS** |
| **Commander Darius Vale / Trooper** (`darius`) | 11 sheets (`SPR_DARIUS_*`) | Full armor, visor indicator, weapons & boots clear | Uniform `250px` scale, clean floor contact | **PASS** |
| **Dr. Elias Voss** (`voss`) | 11 sheets (`SPR_VOSS_*`) | Hologram & confront poses unclipped (`Ch 5`, `Ch 8`) | Uniform `250px` scale, `anchorBottom=true` | **PASS** |
| **Scout Drone** (`scout`) | 6 sheets (`SPR_SCOUT_*`) | `#42` hurt fixed to 5 frames; thrusters/scans unclipped | `130px` centered hover (`anchorBottom=false`) | **FIXED / PASS** |
| **Hunter Unit** (`hunter`) | 7 sheets (`SPR_HUNTER_*`) | `#89` charge (6f) & `#91` hurt (5f) fixed; tails/claws intact | `132px` scale, `anchorBottom=true` | **FIXED / PASS** |
| **Varyn Stalker** (`stalker`) | 7 sheets (`SPR_STALKER_*`) | `#185`, `#186` (baseline removed), `#187` fixed; full silhouettes | `138px` scale, flush floor contact (`07_ch3_stalker.png`) | **FIXED / PASS** |
| **Varyn Sentinel** (`sentinel`) | 9 sheets (`SPR_SENTINEL_*`) | Floating segments & core intact across spin/unfold/phase | `200px` centered (`anchorBottom=false`) | **PASS** |
| **Automated Turret** (`armored_orb`) | 7 sheets (`SPR_ARMORED_ORB_*`) | All 7 states intact (`0` edge clips) | `180px` centered (`anchorBottom=false`) | **PASS** |
| **Heavy Executor** (`executor_std`) | 8 sheets (`SPR_EXECUTOR_STD_*`) | `#128` fixed (`1x8`); zero vertical torso split (`10_ch6_heavy_executor.png`) | `276px` scale, `anchorBottom=true` | **FIXED / PASS** |
| **The Warden (Boss 1)** (`warden`) | 9 sheets (`SPR_WARDEN_*`) | All melee/barrage/shield/death frames unclipped (`08_ch4_warden_boss.png`) | `330px` scale, `anchorBottom=true` | **PASS** |
| **The Executor (Boss 3)** (`executor`) | 10 sheets (`SPR_EXECUTOR_*`) | All shockwave/jetslam/beam/enraged frames intact (`12_ch7_executor_boss.png`) | `350px` scale, `anchorBottom=true` | **PASS** |

## 3. Automated Integrity Check
- `check_atlas.ps1`: **112 / 112 sprites PASS** (`file.Width == frames * frameWidth` and `file.Height == frameHeight`).
- `fast_scan.ps1`: **0 edge-clipping defects (`clips=[]`)** across all 112 sprite strips after seam-carving rebuild.
