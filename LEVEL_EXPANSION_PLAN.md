# LEVEL EXPANSION PLAN — PROJECT: ECLIPSE (LEVELS 1 TO 16)

**Objective:** Expand the campaign cleanly from 8 chapters to **16 connected playable levels**, preserving Chapters 1–8 intact while continuing the story directly from Chapter 8 ("The Final Decision" — post-threshold breach & Phase-II Protocol Anomaly) through a climactic final Act IV in Chapter 16.

---

## 1. Narrative Continuity Bridge (After Level 8)
Whether Kael executes the **Cipher Shutdown (Ending A)** or **Calibrated Lockdown (Ending B)** at the Central Control Dais in Chapter 8, telemetry confirms an alarming discovery: **Dr. Elias Voss secretly diverted an autonomous sub-routine ("Eclipse Fragment Omega") into Nova-7's deep excavation bore**, triggering an uncontrolled **Type-IV Exotic Cascade** beneath both the human Orbital Hangar uplink and the deeper Varyn Outer Sanctum! Even more critically, **Commander Darius Vale's suit transponder emits a faint encrypted emergency pulse from inside the locked Sub-Core Excavation Trench**, and **The Architect** warns that unless the rogue Cascade Harbinger in the Deep Rift is neutralized before orbital synchronization, Aurelia's entire orbital ring will collapse. Chapters 9–16 play out **Act III: The Fracture** & **Act IV: Omega Convergence**, culminating in the true final resolution in Chapter 16!

*(Existing Chapter 8 choice still unlocks Endings A & B cleanly via the Decision Dais, and now ALSO unlocks Chapter 9 deployment seamlessly—or players can select Ch 1–16 dynamically as they unlock!)*

---

## 2. Preserved Levels 1–8 (Summary)
- **CH 01–08** remain completely untouched in layout, objectives, reachability (`deep_qa_test.mjs` Test 3), enemies, bosses (`THE WARDEN`, `THE SENTINEL`, `THE EXECUTOR`), and logs `01–08`.

---

## 3. New Playable Chapters 9–16 Blueprint

| Ch | Code & Title | Visual Identity (Primary → Alt BG + Theme) | Distinct Gameplay Mechanic & Hazards | Enemies & Bosses | Objectives & Unlock Reward |
|---|---|---|---|---|---|
| **9** | **CH 09 // AFTERSHOCK SURFACE** | `ENV_EXCAVATION_PIT_001` → `ENV_NOVA7_TOWER_001` + `SKYLINE` (Surface rift breach) | Multi-tier vertical ascent + timed laser gates + plasma surge vents | 3× `hunter`, 2× `stalker`, 2× `trooper` | Reactivate Rift Seismograph (`puzzle`), Override Tower Hatch (`hack`), Recover Data Log 09 → Exit |
| **10** | **CH 10 // ORBITAL HANGAR ZERO** | `ENV_NOVA7_HANGAR_001` → `ENV_NOVA7_ALERT_001` + `MIDGROUND` | Cargo crane moving X-platforms + sweeping security cameras (`3× cam`) + collapsible catwalks | 3× `trooper`, 3× `turret`, 2× `scout`, 1× `executor_std` | Disable Hangar Clamps, Rescue Comms Relays (`log_10`), Defend Hangar Bay → Lift Unlock |
| **11** | **CH 11 // THE OUTER LOCK** | `ENV_VARYN_GATE_001` → `ENV_VARYN_CHAMBER_001` + `FOG` | Ancient Varyn Threshold Ruins; synchronized energy relays + rotating saws + elevated sniper sentinels | 3× `stalker`, 3× `sentinel`, 1× `executor_std` | Decrypt Varyn Threshold (`hack` + `log_11`), Unlock Citadel Gate → **Mini-Boss / Boss Wave: THE WARDEN MK-II (`warden_apex`)** |
| **12** | **CH 12 // SILENT RESONANCE** | `ENV_VARYN_REACTOR_001` → `ENV_VARYN_ARCHIVE_001` + `FOG` | Sub-core coolant chamber with horizontal moving ferries & electrified floor troughs + upgrade bench | 2× `stalker`, 2× `sentinel`, 2× `executor_std` | Stabilize 2 Reactor Conduits (`puzzle`), Reach Darius's Beacon (`npc_darius_injured` / Log 12: Darius barely survived in sealed suit pod!) → Exit |
| **13** | **CH 13 // VOSS'S CITADEL** | `ENV_NOVA7_TOWER_001` → `ENV_NOVA7_LAB_001` + `MIDGROUND` | Infiltrate Voss's armored orbital relay tower; multi-stage bulkhead lockdown + security cameras + turrets | 4× `trooper`, 3× `turret`, 2× `hunter`, 1× `executor_std` | Confront Dr. Elias Voss's Aegis Defense Grid (`log_13`), **BOSS 4: AEGIS DREADNOUGHT (`executor_apex`)**, Capture Voss's Blackbox Key |
| **14** | **CH 14 // FRACTURED CORE** | `ENV_VARYN_CHAMBER_001` → `ENV_VARYN_VAULT_001` + `FOREGROUND` | Unstable rift corridor under **240s Cascade Timer** (`timedLimitSec: 240`), chaining collapsible catwalks & vertical shafts | 3× `stalker`, 3× `sentinel`, 1× `executor_std` | Traverse Cascade Fracture, Save & Upgrade Workbench, Claim Log 14 → **BOSS 5: SOVEREIGN SENTINEL (`sentinel_apex`)** |
| **15** | **CH 15 // THE ARCHITECT'S SHADOW** | `ENV_VARYN_CAVE_001` → `ENV_CORE_SANCTUM_001` + `FOG` | Deepest Varyn Mind Matrix; mirrored Varyn combat trials, dual-switch puzzle & hacking gauntlet | 3× `sentinel`, 2× `stalker`, 2× `executor_std` | Purge Infected Sub-Nodes (`hack` + `puzzle`), Recover Log 15 ("Why The Architect Split"), Prepare for Omega Harbinger |
| **16** | **CH 16 // ECLIPSE CONVERGENCE** | `ENV_CORE_SANCTUM_001` → `ENV_CORE_CHAMBER_001` + `FOG` | Final Arena Spire with dual tactical walkways, full cast climax (`npc_lena`, `npc_darius`, `npc_voss_holo`) | 2× `sentinel`, **FINAL BOSS 6: ECLIPSE HARBINGER (`eclipse_harbinger`, 2600 HP, 3-Phase)** | Defeat Voss's Corrupted Cascade Harbinger → Claim Log 16 → Trigger **True Finale Choice (`Ending C: Harmonized Resonance` / `Ending D: Absolute Purification`)** + Expanded Credits |

---

## 4. Gameplay & Progression Scaling
- **Difficulty Curve (Ch 9 → Ch 16):** Smoothly scales enemy patrol aggression, shield regeneration windows, multi-hazard timing, and boss phase complexity while keeping **100% BFS-verified jump reachability (`stepUp <= 105px`, `horizGap <= 190px`)** and generous health/energy/ammo pickups before boss arenas.
- **Save Compatibility:** Existing `project_eclipse_save_v1` saves seamlessly continue into Ch 9 once Ch 8 is cleared (`unlockedChapter: 1..16`), while World Map renders all 16 tactical nodes across Nova-7 Surface → Hangar → Varyn Deep Gate → Citadel → Sanctum.
