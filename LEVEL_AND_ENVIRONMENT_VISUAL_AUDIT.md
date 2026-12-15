# LEVEL AND ENVIRONMENT VISUAL AUDIT

**Scope:** Chapters 1–8 (`src/data/chapters.js`) and world rendering (`src/game/WorldRenderer.js`), backed by mathematical BFS jump-reachability verification (`scripts/deep_qa_test.mjs`) and live Edge screenshots (`scripts/full_visual_qa.mjs`).

## 1. Platform Reachability & Level Geometry Fixes
Player jump physics (`src/game/Player.js`: `vy = -660`, `gravity = 1680`) give a theoretical maximum jump height of **129.6 px**. Prior to repair, Chapters 2–8 placed primary elevated platforms at `y = 500–520` above `y = 650` solid floors (**130–170 px** vertical climbs) and secondary platforms with >200 px horizontal gaps, making multiple machines, workbenches, and logs unreachable.

### Summary of Repairs Across Chapters 1–8
- **Lowered primary elevated tiers:** Standardized first-tier platforms across Ch 1–8 to **80–95 px** above floor level (`y = 535–560`) and second-tier platforms to **80–90 px** above first-tier (`y = 445–465`), well within Kael's 129.6 px jump envelope.
- **Closed horizontal upper-platform gaps (`>190 px`):** Adjusted Ch 4 (`[1760,465,320]`), Ch 5 (`[920,465,320]`, `[1920,465,380]`), Ch 6 (`[900,465,340]`, `[1900,465,320]`), Ch 7 (`[880,465,280]`), and Ch 8 (`[980,445,340]`).
- **Fixed Ch 7 pit softlock / hazard defect:** `ch7_cp1` (`x: 2360, y: 650`) and a health pickup (`x: 2300, y: 635`) previously hovered over the pit `[2300..2420]`; moved checkpoint safely to `x: 2480, y: 650` and health pickup to `x: 2240, y: 635`.
- **Fixed Ch 5 NPC overlap:** Adjusted east trooper patrol bounds to `[2680..2900]` so he no longer walks directly over rescued NPC Dr. Lena Morrow (`x: 2560`).

## 2. Background, Parallax & Platform Visual Repairs (`WorldRenderer.js`, `process_assets.ps1`)
1. **Eliminated Background Wrap Seams:** Replaced `-(cam.x * factor) % W` tiling on non-seamless 1080p backdrops with `drawSeamlessBg` proportional panoramic panning across `(1 + factor) * W`, completely removing the hard vertical seam lines visible behind bosses and chambers. Added mirrored alternating tiling (`drawTiledLayer`) for atmospheric overlay layers.
2. **Removed Clashing Catwalk Overlay:** Removed `ENV_LAYER_CATWALK_001` from Ch 2 & Ch 5 where background perspective stairs conflicted with side-scrolling platforms.
3. **Real Tileset Surface Rendering:** Extracted 96×96 & 96×36 deck/platform tiles (`tile_nova7_floor`, `tile_nova7_plat`, `tile_varyn_floor`, `tile_varyn_plat`) directly from `TIL_NOVA7_METAL_001` and `TIL_VARYN_TECH_001` and rendered them with top trim onto solid floors and platforms, replacing flat grey `#222931` boxes.
4. **Prop Clearance Guard:** Skipped decorative `PRP_*` placement within 135 px of doors, NPCs, or consoles so props never block interactive machinery.

## 3. Chapter-by-Chapter Audit Results

| Chapter | Region & Theme | BFS Jump Reachability | Background & Tile Rendering | Live Screenshot Result |
|---|---|---|---|---|
| CH 01 — The Last Transmission | Nova-7 Landing Zone | **PASS** (all surfaces, machines, exit reachable) | **FIXED / PASS** (Nova-7 bolted steel deck tiles, seamless pan) | `04_ch1_on_platform.png` (**PASS**, landed on `y=535` via `Space`) |
| CH 02 — Dead City | Residential & Comms Hub | **FIXED / PASS** (`y=555/465`, workbench reachable) | **FIXED / PASS** (catwalk clash removed, clean steel platforms) | `06_ch2_workbench.png` (**PASS**) |
| CH 03 — The Signal Below | Varyn Tunnels & Relay | **FIXED / PASS** (`y=555/465`, laser & X-lift aligned) | **FIXED / PASS** (cyan Varyn floor conduits, clean fog layer) | `07_ch3_stalker.png` (**PASS**) |
| CH 04 — The Forgotten World | Varyn Underground City | **FIXED / PASS** (`[1760,465]`, arena platforms `y=555`) | **FIXED / PASS** (seamless canyon/bridge backdrop, Warden arena) | `08_ch4_warden_boss.png` (**PASS**) |
| CH 05 — Broken Alliance | Nova-7 Research Lab | **FIXED / PASS** (tiers & lab doors/bench reachable) | **FIXED / PASS** (catwalk clash removed, clean trooper/NPC spacing) | `09_ch5_lena_npcs.png` (**PASS**) |
| CH 06 — The Architect | Central Varyn AI Facility | **FIXED / PASS** (`y=555/465`, Heavy Executor aligned) | **FIXED / PASS** (no seam behind Sentinel or Heavy Executor) | `10_ch6_heavy_executor.png`, `11_ch6_sentinel_boss.png` (**PASS**) |
| CH 07 — The Collapse | Unstable Varyn Core | **FIXED / PASS** (checkpoint moved out of pit to `x=2480`) | **FIXED / PASS** (Executor Boss & Core platforms crisp) | `12_ch7_executor_boss.png` (**PASS**) |
| CH 08 — The Final Decision | Central Control Chamber | **FIXED / PASS** (`y=535/445`, final console reachable) | **FIXED / PASS** (Sanctum backdrop + Kael/Lena/Voss flush on floor) | `13_ch8_final_decision.png` (**PASS**) |
