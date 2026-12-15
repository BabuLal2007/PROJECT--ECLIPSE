# PROJECT: ECLIPSE — Level-by-Level Audit (Chapters 1–8)

All 8 chapters were audited in `src/data/chapters.js`, checked via geometry/jump-reachability math (`deep_qa_test.mjs`), checked for spawn penetration (`0` issues), and loaded in live headless Edge (`browser_e2e_test.mjs`). Chapters 1 → 2 full interactable progression and Chapters 4, 6, 7 boss spawns/defeats + Chapter 8 endings were executed live in Edge.

| Ch | Title | Region | Exist & Loads? | Spawns & Geometry | Unique Mechanics | Boss / Climax | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | The Last Transmission | Nova-7 Landing Zone | YES (Edge verified) | Stepped slabs (`630`/`590`/`630`), 0 traps | Diegetic tutorial signs, Scanner + Rifle unlocks, Power Relay, Log 01, Beacon | Scout & Hunter combat + Transit Gate | **COMPLETE** |
| 2 | Dead City | Residential & Comms Hub | YES (Edge verified) | Elevated decks + moving vertical elevator | Electric floor hazards, EMP Grenade, Upgrade Workbench, Comms Power Puzzle | Multi-enemy encounters + Freight Lift | **COMPLETE** |
| 3 | The Signal Below | Varyn Tunnels & Relay | YES (Edge verified) | Cavern pits + horizontal moving bridge | Hacking Tool unlock, Relay Hack Mini-Game, Laser/Electric hazards, Architect Contact | First Architect dialogue + Relay Puzzle | **COMPLETE** |
| 4 | The Forgotten World | Forgotten Varyn City | YES (Edge verified) | Multi-tier ruins + arena | Energy Blade unlock, Saw hazard, Archive Log 04 | **THE WARDEN** (2 phases, hex shield, cleave, barrage) | **COMPLETE** |
| 5 | Broken Alliance | Nova-7 Lab & Security | YES (Edge verified) | Multi-tier research decks | Sweeping Security Cameras, Automated Turrets, Security Troopers, Lab Lockdown Hack | Rescue Lena + Voss & Darius confrontation | **COMPLETE** |
| 6 | The Architect | Central Varyn AI Facility | YES (Edge verified) | Tiered archive + sanctum | Energy Shield (`G`) unlock, Archive Matrix Puzzle, Heavy Executors | **THE SENTINEL** (2 phases, phase-blink, barrier, volley) | **COMPLETE** |
| 7 | The Collapse | Unstable Core Shaft | YES (Edge verified) | Moving lift + **Collapsible Platforms** | 210s Core Stability Timer, Saw/Laser/Electric hazards | **THE EXECUTOR** (2 phases, jet-slam, arcs, weakpoint) + Darius sacrifice | **COMPLETE** |
| 8 | The Final Decision | Central Control Chamber | YES (Edge verified) | Sanctum platforms + dais | Final Log 08, Lena/Voss/Architect finale | Interactive Console → **Ending A** or **Ending B** + Credits | **COMPLETE** |
