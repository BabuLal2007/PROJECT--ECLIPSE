export const WORLD_MAP_NODES = [
  { ch: 1,  name: "Nova-7 Landing Zone",    region: "Human Colony",    x: 8,  y: 16 },
  { ch: 2,  name: "Dead City & Comms",      region: "Human Colony",    x: 19, y: 28 },
  { ch: 3,  name: "Subterranean Relay",     region: "Varyn Network",   x: 28, y: 46 },
  { ch: 4,  name: "Forgotten Varyn City",   region: "Varyn City",      x: 37, y: 64 },
  { ch: 5,  name: "Research & Security Lab",region: "Human Colony",    x: 45, y: 22 },
  { ch: 6,  name: "Central AI Facility",    region: "Varyn AI Core",   x: 54, y: 42 },
  { ch: 7,  name: "Unstable Core Shaft",    region: "Core Facility",   x: 61, y: 62 },
  { ch: 8,  name: "Eclipse Control Dais",   region: "Core Facility",   x: 68, y: 78 },
  { ch: 9,  name: "Aftershock Surface",     region: "Breach Trench",   x: 72, y: 18 },
  { ch: 10, name: "Orbital Hangar Zero",    region: "Human Colony",    x: 79, y: 30 },
  { ch: 11, name: "The Outer Lock",         region: "Varyn Threshold", x: 83, y: 48 },
  { ch: 12, name: "Silent Resonance",       region: "Coolant Shaft",   x: 87, y: 66 },
  { ch: 13, name: "Voss's Citadel",         region: "Aegis Tower",     x: 91, y: 24 },
  { ch: 14, name: "Fractured Core",         region: "Cascade Rift",    x: 93, y: 45 },
  { ch: 15, name: "Architect's Shadow",     region: "Deep Matrix",     x: 94, y: 68 },
  { ch: 16, name: "Eclipse Convergence",    region: "Omega Sanctum",   x: 92, y: 88 }
];

export const CHAPTERS = [
  {
    id: 1,
    code: "CH 01",
    title: "THE LAST TRANSMISSION",
    region: "Nova-7 Landing Zone",
    music: "nova7",
    bg: "ENV_NOVA7_LANDING_001",
    altBg: "ENV_NOVA7_NIGHT_001",
    layers: ["ENV_LAYER_SKYLINE_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "scout", "hunter"],
    cinematics: ["CIN_LANDING_ZONE_001"],
    introCinematic: "CIN_LANDING_ZONE_001",
    introDlg: "ch1_intro",
    objective: "1/3 Recover Scanner & Plasma Rifle at the Research Outpost.",
    milestones: {
      ch1_relay: "2/3 Activate the Emergency Beacon at the east ridge.",
      ch1_beacon: "3/3 Pass through the Colony Transit Gate to Dead City."
    },
    width: 3400,
    height: 760,
    spawn: { x: 110, y: 510 },
    platforms: [
      { x: 0, y: 630, w: 1200, h: 140 },
      { x: 1260, y: 590, w: 980, h: 180 },
      { x: 2300, y: 630, w: 1100, h: 140 },
      { x: 520, y: 535, w: 220, h: 24, oneWay: true },
      { x: 860, y: 455, w: 240, h: 24, oneWay: true },
      { x: 1180, y: 560, w: 130, h: 24, oneWay: true },
      { x: 1520, y: 495, w: 280, h: 24, oneWay: true },
      { x: 1920, y: 415, w: 240, h: 24, oneWay: true },
      { x: 2210, y: 550, w: 140, h: 24, oneWay: true },
      { x: 2640, y: 535, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch1_relay_door", x: 1840, y: 410, w: 42, h: 180, open: false, label: "OUTPOST POWER BULKHEAD" },
      { id: "ch1_gate", x: 3180, y: 450, w: 46, h: 180, open: false, label: "COLONY TRANSIT GATE" }
    ],
    hazards: [],
    enemies: [
      { type: "scout", x: 760, y: 470, minX: 640, maxX: 960 },
      { type: "scout", x: 1480, y: 400, minX: 1320, maxX: 1750 },
      { type: "hunter", x: 2040, y: 520, minX: 1890, maxX: 2200 },
      { type: "scout", x: 2560, y: 440, minX: 2400, maxX: 2840 },
      { type: "hunter", x: 2860, y: 550, minX: 2700, maxX: 3060 }
    ],
    interactables: [
      { id: "ch1_scanner", type: "equip_unlock", equips: ["scanner"], x: 610, y: 535, label: "RECOVER TACTICAL SCANNER [T]", dlg: "ch1_scanner" },
      { id: "ch1_cache", type: "weapon_unlock", weapon: "rifle", x: 960, y: 455, label: "SUPPLY CACHE [PLASMA RIFLE]", dlg: "ch1_rifle" },
      { id: "ch1_cp1", type: "checkpoint", x: 1420, y: 590, label: "ACTIVATE CHECKPOINT" },
      { id: "ch1_relay", type: "beacon", unlocksDoor: "ch1_relay_door", x: 1740, y: 590, label: "RESTORE LOCAL POWER RELAY", dlg: "ch1_relay" },
      { id: "ch1_log1", type: "log", logId: "log_ch1_signal", x: 2020, y: 415, label: "READ TELEMETRY LOG 01" },
      { id: "ch1_beacon", type: "beacon", unlocksDoor: "ch1_gate", x: 3040, y: 630, label: "ACTIVATE EMERGENCY BEACON", dlg: "ch1_beacon" },
      { id: "ch1_exit", type: "exit", x: 3310, y: 630, label: "ENTER DEAD CITY [CH 02]" }
    ],
    pickups: [
      { type: "shard", x: 600, y: 520, val: 15 },
      { type: "ammo", x: 1340, y: 575, val: 36 },
      { type: "health", x: 1980, y: 575, val: 35 },
      { type: "shard", x: 2740, y: 520, val: 20 }
    ]
  },

  {
    id: 2,
    code: "CH 02",
    title: "DEAD CITY",
    region: "Residential & Comms Hub",
    music: "nova7",
    bg: "ENV_NOVA7_CITY_001",
    altBg: "ENV_NOVA7_COMMS_001",
    layers: ["ENV_LAYER_MIDGROUND_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "scout", "hunter"],
    cinematics: ["CIN_CORRIDOR_ALERT_001"],
    introCinematic: "CIN_CORRIDOR_ALERT_001",
    introDlg: "ch2_start",
    objective: "1/2 Recover EMP Grenade and restore the Comms Power Grid.",
    milestones: {
      ch2_puzzle: "2/2 Proceed through the Comms Freight Lift to the Underground."
    },
    width: 3600,
    height: 780,
    spawn: { x: 110, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1450, h: 140 },
      { x: 1750, y: 650, w: 1850, h: 140 },
      { x: 420, y: 555, w: 260, h: 24, oneWay: true },
      { x: 780, y: 465, w: 280, h: 24, oneWay: true },
      { x: 1180, y: 555, w: 260, h: 24, oneWay: true },
      { x: 1880, y: 555, w: 300, h: 24, oneWay: true },
      { x: 2280, y: 465, w: 280, h: 24, oneWay: true },
      { x: 2740, y: 555, w: 320, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1490, y: 590, w: 210, h: 22, oneWay: true, axis: "y", min: 520, max: 635, speed: 75 }
    ],
    doors: [
      { id: "ch2_gate", x: 3340, y: 470, w: 46, h: 180, open: false, label: "COMMS FREIGHT LIFT" }
    ],
    hazards: [
      { type: "electric", x: 960, y: 632, w: 160, h: 18, damage: 15 },
      { type: "electric", x: 2480, y: 632, w: 170, h: 18, damage: 18 }
    ],
    enemies: [
      { type: "scout", x: 640, y: 460, minX: 480, maxX: 900 },
      { type: "hunter", x: 1240, y: 580, minX: 1140, maxX: 1410 },
      { type: "hunter", x: 2020, y: 580, minX: 1850, maxX: 2350 },
      { type: "scout", x: 2440, y: 340, minX: 2200, maxX: 2800 },
      { type: "hunter", x: 2920, y: 580, minX: 2720, maxX: 3200 }
    ],
    interactables: [
      { id: "ch2_gear", type: "equip_unlock", equips: ["emp"], x: 900, y: 465, label: "RECOVER EMP GRENADE [F]", dlg: "ch2_emp" },
      { id: "ch2_cp1", type: "checkpoint", x: 1940, y: 650, label: "SAVE & CHECKPOINT STATION" },
      { id: "ch2_bench", type: "workbench", x: 2380, y: 465, label: "WEAPON UPGRADE BENCH" },
      { id: "ch2_log2", type: "log", logId: "log_ch2_drilling", x: 2880, y: 555, label: "READ RESONANCE LOG 02" },
      { id: "ch2_puzzle", type: "puzzle", unlocksDoor: "ch2_gate", x: 3180, y: 650, label: "RESTORE COMMS POWER GRID", dlg: "ch2_power_done" },
      { id: "ch2_exit", type: "exit", x: 3480, y: 650, label: "DESCEND BELOW [CH 03]" }
    ],
    pickups: [
      { type: "shard", x: 540, y: 540, val: 20 },
      { type: "energy", x: 1290, y: 540, val: 40 },
      { type: "health", x: 2120, y: 635, val: 40 },
      { type: "ammo", x: 2820, y: 635, val: 36 },
      { type: "shard", x: 3000, y: 540, val: 25 }
    ]
  },

  {
    id: 3,
    code: "CH 03",
    title: "THE SIGNAL BELOW",
    region: "Varyn Tunnels & Relay",
    music: "varyn",
    bg: "ENV_VARYN_TUNNEL_001",
    altBg: "ENV_VARYN_CAVE_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "scout", "stalker", "sentinel"],
    cinematics: ["CIN_VARYN_MONOLITH_001", "CIN_VARYN_OBELISK_001"],
    introCinematic: "CIN_VARYN_OBELISK_001",
    introDlg: "ch3_start",
    objective: "Acquire the Hacking Tool, breach the Relay Lock, and contact The Architect.",
    width: 3700,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1100, h: 140 },
      { x: 1240, y: 600, w: 460, h: 190 },
      { x: 1860, y: 650, w: 1840, h: 140 },
      { x: 480, y: 555, w: 240, h: 24, oneWay: true },
      { x: 820, y: 465, w: 240, h: 24, oneWay: true },
      { x: 1340, y: 505, w: 260, h: 24, oneWay: true },
      { x: 2080, y: 555, w: 280, h: 24, oneWay: true },
      { x: 2520, y: 465, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1710, y: 595, w: 140, h: 20, oneWay: true, axis: "x", min: 1695, max: 1850, speed: 65 }
    ],
    doors: [
      { id: "ch3_relay_door", x: 2420, y: 470, w: 46, h: 180, open: false, label: "VARYN RELAY SEAL" },
      { id: "ch3_exit_gate", x: 3440, y: 470, w: 46, h: 180, open: false, label: "FORGOTTEN CITY ARCH" }
    ],
    hazards: [
      { type: "laser", x: 1520, y: 505, w: 22, h: 95, damage: 22 },
      { type: "electric", x: 2840, y: 632, w: 200, h: 18, damage: 20 }
    ],
    enemies: [
      { type: "stalker", x: 760, y: 580, minX: 540, maxX: 1020 },
      { type: "sentinel", x: 1480, y: 360, minX: 1280, maxX: 1680 },
      { type: "stalker", x: 2140, y: 580, minX: 1920, maxX: 2360 },
      { type: "sentinel", x: 2740, y: 380, minX: 2520, maxX: 3060 },
      { type: "stalker", x: 3120, y: 580, minX: 3050, maxX: 3340 }
    ],
    interactables: [
      { id: "ch3_hack_tool", type: "equip_unlock", equips: ["hacking"], x: 920, y: 465, label: "ACQUIRE VARYN HACKING INTERFACE" },
      { id: "ch3_cp1", type: "checkpoint", x: 1940, y: 650, label: "VARYN RELAY CHECKPOINT" },
      { id: "ch3_hack_gate", type: "hack", unlocksDoor: "ch3_relay_door", x: 2340, y: 650, label: "HACK VARYN RELAY SEAL" },
      { id: "ch3_log3", type: "log", logId: "log_ch3_recognition", x: 2620, y: 465, label: "DECRYPT ARCHITECT ARCHIVE 03" },
      { id: "ch3_comm", type: "puzzle", unlocksDoor: "ch3_exit_gate", x: 3280, y: 650, label: "ALIGN RELAY & SPEAK TO ARCHITECT", dlg: "ch3_architect" },
      { id: "ch3_exit", type: "exit", x: 3560, y: 650, label: "ENTER FORGOTTEN CITY [CH 04]" }
    ],
    pickups: [
      { type: "shard", x: 580, y: 540, val: 25 },
      { type: "health", x: 1440, y: 585, val: 40 },
      { type: "ammo", x: 2220, y: 540, val: 36 },
      { type: "energy", x: 2660, y: 635, val: 50 },
      { type: "shard", x: 3200, y: 635, val: 30 }
    ]
  },

  {
    id: 4,
    code: "CH 04",
    title: "THE FORGOTTEN WORLD",
    region: "Varyn Underground City",
    music: "varyn",
    bg: "ENV_VARYN_CITY_001",
    altBg: "ENV_VARYN_VAULT_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "stalker", "sentinel", "warden"],
    cinematics: ["CIN_FORGOTTEN_CITY_001"],
    introCinematic: "CIN_FORGOTTEN_CITY_001",
    introDlg: "ch4_start",
    objective: "Claim the Energy Blade, explore the Varyn Archives, and defeat THE WARDEN.",
    width: 3800,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 3800, h: 140 },
      { x: 460, y: 555, w: 280, h: 24, oneWay: true },
      { x: 880, y: 465, w: 300, h: 24, oneWay: true },
      { x: 1360, y: 555, w: 280, h: 24, oneWay: true },
      { x: 1760, y: 465, w: 320, h: 24, oneWay: true },
      { x: 2660, y: 555, w: 240, h: 24, oneWay: true },
      { x: 3180, y: 555, w: 240, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch4_boss_gate", x: 3640, y: 470, w: 46, h: 180, open: false, label: "ASCENT ELEVATOR TO LABS" }
    ],
    hazards: [
      { type: "saw", x: 1580, y: 626, w: 56, h: 28, damage: 22 }
    ],
    enemies: [
      { type: "stalker", x: 700, y: 580, minX: 520, maxX: 980 },
      { type: "sentinel", x: 1200, y: 360, minX: 980, maxX: 1520 },
      { type: "stalker", x: 1740, y: 580, minX: 1640, maxX: 2050 },
      { type: "sentinel", x: 2120, y: 350, minX: 1920, maxX: 2360 }
    ],
    bossTrigger: {
      x: 2560,
      arenaMinX: 2480,
      arenaMaxX: 3600,
      bossId: "warden",
      spawnX: 3120,
      spawnY: 460,
      introDlg: "ch4_warden_intro",
      defeatDlg: "ch4_warden_dead",
      unlocksDoor: "ch4_boss_gate"
    },
    interactables: [
      { id: "ch4_blade", type: "equip_unlock", equips: ["blade"], x: 1010, y: 465, label: "CLAIM VARYN ENERGY BLADE", dlg: "ch4_blade" },
      { id: "ch4_log4", type: "log", logId: "log_ch4_containment", x: 1960, y: 465, label: "READ ARCHIVE FRAGMENT 04" },
      { id: "ch4_cp1", type: "checkpoint", x: 2340, y: 650, label: "ARCHIVE SANCTUARY CHECKPOINT" },
      { id: "ch4_exit", type: "exit", x: 3720, y: 650, label: "ASCEND TO RESEARCH LAB [CH 05]" }
    ],
    pickups: [
      { type: "shard", x: 580, y: 540, val: 25 },
      { type: "health", x: 1460, y: 540, val: 45 },
      { type: "ammo", x: 2280, y: 635, val: 48 },
      { type: "health", x: 2780, y: 540, val: 45 },
      { type: "energy", x: 3300, y: 540, val: 50 }
    ]
  },

  {
    id: 5,
    code: "CH 05",
    title: "BROKEN ALLIANCE",
    region: "Nova-7 Research & Security Lab",
    music: "nova7",
    bg: "ENV_NOVA7_LAB_001",
    altBg: "ENV_NOVA7_ALERT_001",
    layers: ["ENV_LAYER_MIDGROUND_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "darius", "lena", "voss", "hunter"],
    cinematics: ["CIN_LAB_CONFRONTATION_001"],
    introCinematic: "CIN_LAB_CONFRONTATION_001",
    objective: "1/2 Rescue Dr. Lena Morrow & override Lab Lockdown.",
    milestones: {
      ch5_hack: "2/2 Confront Dr. Elias Voss in the Upper Lab.",
      ch5_confront: "Enter the AI Core Transit Tube."
    },
    width: 3600,
    height: 780,
    spawn: { x: 110, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 3600, h: 140 },
      { x: 460, y: 555, w: 320, h: 24, oneWay: true },
      { x: 920, y: 465, w: 320, h: 24, oneWay: true },
      { x: 1460, y: 555, w: 320, h: 24, oneWay: true },
      { x: 1920, y: 465, w: 380, h: 24, oneWay: true },
      { x: 2660, y: 555, w: 340, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch5_lab_door", x: 2460, y: 470, w: 46, h: 180, open: false, label: "LAB LOCKDOWN BULKHEAD" },
      { id: "ch5_exit_gate", x: 3360, y: 470, w: 46, h: 180, open: false, label: "AI CORE TRANSIT TUBE" }
    ],
    hazards: [
      { type: "laser", x: 1320, y: 520, w: 20, h: 130, damage: 22 }
    ],
    enemies: [
      { type: "trooper", x: 740, y: 530, minX: 540, maxX: 980 },
      { type: "turret", x: 1080, y: 260, minX: 1080, maxX: 1140 },
      { type: "hunter", x: 1180, y: 580, minX: 1020, maxX: 1300 },
      { type: "trooper", x: 1620, y: 530, minX: 1440, maxX: 1860 },
      { type: "turret", x: 1960, y: 260, minX: 1960, maxX: 2020 },
      { type: "trooper", x: 2100, y: 340, minX: 1940, maxX: 2260 },
      { type: "trooper", x: 2780, y: 530, minX: 2680, maxX: 2900 }
    ],
    cameras: [
      { id: "cam_1", x: 1020, y: 290, alerted: false, disabled: false },
      { id: "cam_2", x: 2160, y: 290, alerted: false, disabled: false }
    ],
    npcs: [
      { id: "npc_lena", char: "lena", sprite: "SPR_LENA_IDLE_001", x: 2560, y: 650, facing: -1 },
      { id: "npc_voss", char: "voss", sprite: "SPR_VOSS_CONFRONT_001", x: 3120, y: 650, facing: -1 },
      { id: "npc_darius", char: "darius", sprite: "SPR_DARIUS_SIGNAL_001", x: 2980, y: 650, facing: 1 }
    ],
    interactables: [
      { id: "ch5_bench", type: "workbench", x: 1080, y: 465, label: "MILITARY UPGRADE STATION" },
      { id: "ch5_cp1", type: "checkpoint", x: 1880, y: 650, label: "LAB CORRIDOR CHECKPOINT" },
      { id: "ch5_hack", type: "hack", unlocksDoor: "ch5_lab_door", x: 2380, y: 650, label: "OVERRIDE LAB LOCKDOWN" },
      { id: "ch5_log5", type: "log", logId: "log_ch5_voss", x: 2780, y: 555, label: "READ ENCRYPTED BRIEF 05" },
      { id: "ch5_confront", type: "dialogue_gate", unlocksDoor: "ch5_exit_gate", x: 3040, y: 650, label: "CONFRONT VOSS & RESCUE LENA", dlg: "ch5_confront", postDlg: "ch5_after" },
      { id: "ch5_exit", type: "exit", x: 3480, y: 650, label: "DESCEND TO AI FACILITY [CH 06]" }
    ],
    pickups: [
      { type: "ammo", x: 600, y: 540, val: 48 },
      { type: "health", x: 1580, y: 540, val: 45 },
      { type: "shard", x: 2200, y: 450, val: 35 },
      { type: "health", x: 2900, y: 635, val: 45 }
    ]
  },

  {
    id: 6,
    code: "CH 06",
    title: "THE ARCHITECT",
    region: "Central Varyn AI Facility",
    music: "core",
    bg: "ENV_VARYN_ARCHIVE_001",
    altBg: "ENV_VARYN_TIERS_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "sentinel", "executor_std"],
    cinematics: ["CIN_ARCHITECT_REVEAL_001"],
    introCinematic: "CIN_ARCHITECT_REVEAL_001",
    introDlg: "ch6_start",
    objective: "Master the Energy Shield, solve the Archive Matrix, and defeat THE SENTINEL.",
    width: 3900,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 3900, h: 140 },
      { x: 460, y: 555, w: 300, h: 24, oneWay: true },
      { x: 900, y: 465, w: 340, h: 24, oneWay: true },
      { x: 1460, y: 555, w: 300, h: 24, oneWay: true },
      { x: 1900, y: 465, w: 320, h: 24, oneWay: true },
      { x: 2740, y: 555, w: 260, h: 24, oneWay: true },
      { x: 3260, y: 555, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch6_archive_door", x: 2380, y: 470, w: 46, h: 180, open: false, label: "SENTINEL SANCTUM GATE" },
      { id: "ch6_exit_gate", x: 3720, y: 470, w: 46, h: 180, open: false, label: "CORE COLLAPSE SHAFT" }
    ],
    hazards: [
      { type: "electric", x: 1280, y: 632, w: 180, h: 18, damage: 24 }
    ],
    enemies: [
      { type: "sentinel", x: 740, y: 360, minX: 520, maxX: 980 },
      { type: "executor_std", x: 1620, y: 420, minX: 1480, maxX: 1680 },
      { type: "sentinel", x: 2060, y: 310, minX: 1880, maxX: 2280 }
    ],
    bossTrigger: {
      x: 2640,
      arenaMinX: 2520,
      arenaMaxX: 3680,
      bossId: "sentinel_boss",
      spawnX: 3340,
      spawnY: 360,
      introDlg: null,
      defeatDlg: "ch6_sentinel_dead",
      unlocksDoor: "ch6_exit_gate"
    },
    interactables: [
      { id: "ch6_shield", type: "equip_unlock", equips: ["shield"], x: 580, y: 555, label: "AUTHORIZE ENERGY SHIELD [G]" },
      { id: "ch6_log6", type: "log", logId: "log_ch6_threat", x: 1080, y: 465, label: "READ ARCHITECT CORE 06" },
      { id: "ch6_cp1", type: "checkpoint", x: 1820, y: 650, label: "AI ARCHIVE CHECKPOINT" },
      { id: "ch6_puzzle", type: "puzzle", unlocksDoor: "ch6_archive_door", x: 2300, y: 650, label: "ALIGN ARCHIVE MATRIX" },
      { id: "ch6_exit", type: "exit", x: 3810, y: 650, label: "ENTER CORE FACILITY [CH 07]" }
    ],
    pickups: [
      { type: "shard", x: 980, y: 450, val: 35 },
      { type: "ammo", x: 1580, y: 540, val: 48 },
      { type: "health", x: 2100, y: 635, val: 50 },
      { type: "energy", x: 2860, y: 540, val: 60 },
      { type: "health", x: 3380, y: 540, val: 50 }
    ]
  },

  {
    id: 7,
    code: "CH 07",
    title: "THE COLLAPSE",
    region: "Unstable Varyn Core",
    music: "danger",
    bg: "ENV_VARYN_TIERS_001",
    altBg: "ENV_NOVA7_ALERT_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "darius", "stalker", "executor_std", "executor"],
    cinematics: ["CIN_CORE_COLLAPSE_001"],
    introCinematic: "CIN_CORE_COLLAPSE_001",
    introDlg: "ch7_start",
    objective: "Navigate the collapsing core before overload and defeat THE EXECUTOR.",
    timedLimitSec: 210,
    width: 3900,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1200, h: 140 },
      { x: 1340, y: 650, w: 960, h: 140 },
      { x: 2420, y: 650, w: 1480, h: 140 },
      { x: 500, y: 555, w: 240, h: 24, oneWay: true },
      { x: 880, y: 465, w: 280, h: 24, oneWay: true },
      { x: 1205, y: 560, w: 125, h: 22, oneWay: true, collapsible: true },
      { x: 1540, y: 555, w: 260, h: 24, oneWay: true },
      { x: 1940, y: 465, w: 260, h: 24, oneWay: true },
      { x: 2295, y: 560, w: 125, h: 22, oneWay: true, collapsible: true },
      { x: 2740, y: 555, w: 260, h: 24, oneWay: true },
      { x: 3260, y: 555, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1210, y: 590, w: 120, h: 20, oneWay: true, axis: "y", min: 535, max: 640, speed: 90 }
    ],
    doors: [
      { id: "ch7_exit_gate", x: 3720, y: 470, w: 46, h: 180, open: false, label: "CONTROL SANCTUM BLAST DOOR" }
    ],
    hazards: [
      { type: "saw", x: 760, y: 626, w: 56, h: 28, damage: 25 },
      { type: "laser", x: 1700, y: 555, w: 22, h: 95, damage: 25 },
      { type: "electric", x: 2050, y: 632, w: 150, h: 18, damage: 24 }
    ],
    enemies: [
      { type: "stalker", x: 640, y: 580, minX: 460, maxX: 980 },
      { type: "executor_std", x: 1880, y: 515, minX: 1780, maxX: 2020 },
      { type: "stalker", x: 1980, y: 580, minX: 1820, maxX: 2030 }
    ],
    npcs: [
      { id: "npc_darius_ch7", char: "darius", sprite: "SPR_DARIUS_SPECIAL_001", x: 3650, y: 650, facing: -1 }
    ],
    bossTrigger: {
      x: 2580,
      arenaMinX: 2460,
      arenaMaxX: 3660,
      bossId: "executor_boss",
      spawnX: 3320,
      spawnY: 450,
      introDlg: null,
      defeatDlg: "ch7_sacrifice",
      unlocksDoor: "ch7_exit_gate"
    },
    interactables: [
      { id: "ch7_bench", type: "workbench", x: 1040, y: 465, label: "EMERGENCY UPGRADE TERMINAL" },
      { id: "ch7_cp1", type: "checkpoint", x: 2480, y: 650, label: "REACTOR BAY CHECKPOINT" },
      { id: "ch7_log7", type: "log", logId: "log_ch7_consequences", x: 3600, y: 650, label: "CLAIM FINAL ACCESS KEY" },
      { id: "ch7_exit", type: "exit", x: 3810, y: 650, label: "ENTER CONTROL CHAMBER [CH 08]" }
    ],
    pickups: [
      { type: "health", x: 620, y: 540, val: 50 },
      { type: "ammo", x: 1640, y: 540, val: 48 },
      { type: "health", x: 2240, y: 635, val: 50 },
      { type: "energy", x: 2860, y: 540, val: 60 },
      { type: "ammo", x: 3380, y: 540, val: 48 }
    ]
  },

  {
    id: 8,
    code: "CH 08",
    title: "THE FINAL DECISION",
    region: "Central Control Chamber",
    music: "core",
    bg: "ENV_CORE_CHAMBER_001",
    altBg: "ENV_CORE_SANCTUM_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "lena", "voss", "sentinel"],
    cinematics: ["CIN_FINAL_DECISION_001", "CIN_ECLIPSE_CORE_001"],
    introCinematic: "CIN_FINAL_DECISION_001",
    objective: "Reach the Central Eclipse Dais and choose humanity's fate.",
    width: 2400,
    height: 760,
    spawn: { x: 120, y: 510 },
    platforms: [
      { x: 0, y: 630, w: 2400, h: 140 },
      { x: 560, y: 535, w: 280, h: 24, oneWay: true },
      { x: 980, y: 445, w: 340, h: 24, oneWay: true },
      { x: 1580, y: 535, w: 360, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [],
    hazards: [],
    enemies: [
      { type: "sentinel", x: 860, y: 360, minX: 640, maxX: 1120 },
      { type: "sentinel", x: 1260, y: 340, minX: 1020, maxX: 1460 }
    ],
    npcs: [
      { id: "npc_lena_ch8", char: "lena", sprite: "SPR_LENA_TALK_001", x: 1760, y: 630, facing: -1 },
      { id: "npc_voss_ch8", char: "voss", sprite: "SPR_VOSS_HOLOGRAM_001", x: 1940, y: 630, facing: -1 }
    ],
    interactables: [
      { id: "ch8_log8", type: "log", logId: "log_ch8_verdict", x: 1160, y: 445, label: "RECORD FINAL LOG 08" },
      { id: "ch8_cp1", type: "checkpoint", x: 1520, y: 630, label: "SANCTUM CHECKPOINT" },
      { id: "ch8_decision", type: "final_decision", x: 1850, y: 630, label: "ACCESS CENTRAL ECLIPSE CONSOLE", dlg: "ch8_decision" }
    ],
    pickups: [
      { type: "health", x: 680, y: 520, val: 50 },
      { type: "energy", x: 1160, y: 430, val: 60 },
      { type: "ammo", x: 1680, y: 520, val: 48 }
    ]
  },

  {
    id: 9,
    code: "CH 09",
    title: "AFTERSHOCK SURFACE",
    region: "Deep Excavation Breach",
    music: "nova7",
    bg: "ENV_EXCAVATION_PIT_001",
    altBg: "ENV_NOVA7_TOWER_001",
    layers: ["ENV_LAYER_SKYLINE_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "hunter", "stalker", "trooper"],
    cinematics: ["CIN_LANDING_ZONE_001"],
    introCinematic: "CIN_LANDING_ZONE_001",
    introDlg: "ch9_start",
    objective: "1/2 Stabilize the Rift Seismograph & inspect the deep borehole.",
    milestones: {
      ch9_puzzle: "2/2 Override the Aegis Surface Hatch [HACK] to enter Hangar Zero."
    },
    width: 3700,
    height: 780,
    spawn: { x: 110, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1150, h: 140 },
      { x: 1280, y: 600, w: 900, h: 190 },
      { x: 2300, y: 650, w: 1400, h: 140 },
      { x: 460, y: 555, w: 280, h: 24, oneWay: true },
      { x: 860, y: 465, w: 300, h: 24, oneWay: true },
      { x: 1440, y: 510, w: 280, h: 24, oneWay: true },
      { x: 1860, y: 425, w: 280, h: 24, oneWay: true },
      { x: 2540, y: 555, w: 300, h: 24, oneWay: true },
      { x: 3000, y: 465, w: 300, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch9_hatch", x: 2440, y: 470, w: 46, h: 180, open: false, label: "TRENCH BLAST GATE" },
      { id: "ch9_exit_gate", x: 3460, y: 470, w: 46, h: 180, open: false, label: "HANGAR ACCESS LIFT" }
    ],
    hazards: [
      { type: "laser", x: 1620, y: 510, w: 22, h: 90, damage: 24 },
      { type: "electric", x: 2740, y: 632, w: 180, h: 18, damage: 22 }
    ],
    enemies: [
      { type: "hunter", x: 640, y: 580, minX: 460, maxX: 960 },
      { type: "trooper", x: 1020, y: 530, minX: 840, maxX: 1120 },
      { type: "stalker", x: 1520, y: 530, minX: 1320, maxX: 1590 },
      { type: "hunter", x: 1960, y: 530, minX: 1700, maxX: 2120 },
      { type: "stalker", x: 2660, y: 580, minX: 2520, maxX: 2710 },
      { type: "trooper", x: 3120, y: 530, minX: 2980, maxX: 3360 }
    ],
    interactables: [
      { id: "ch9_cp1", type: "checkpoint", x: 1360, y: 600, label: "EXCAVATION RIDGE CHECKPOINT" },
      { id: "ch9_log9", type: "log", logId: "log_ch9_fracture", x: 1980, y: 425, label: "DECRYPT RIFT TELEMETRY 09" },
      { id: "ch9_puzzle", type: "puzzle", unlocksDoor: "ch9_hatch", x: 2080, y: 600, label: "STABILIZE RIFT SEISMOGRAPH" },
      { id: "ch9_hack", type: "hack", unlocksDoor: "ch9_exit_gate", x: 3140, y: 465, label: "OVERRIDE HANGAR ACCESS HATCH", dlg: "ch9_clear" },
      { id: "ch9_exit", type: "exit", x: 3580, y: 650, label: "ENTER ORBITAL HANGAR [CH 10]" }
    ],
    pickups: [
      { type: "shard", x: 580, y: 540, val: 30 },
      { type: "health", x: 980, y: 450, val: 45 },
      { type: "ammo", x: 1560, y: 495, val: 48 },
      { type: "energy", x: 2660, y: 540, val: 50 }
    ]
  },

  {
    id: 10,
    code: "CH 10",
    title: "ORBITAL HANGAR ZERO",
    region: "Human Orbital Freight Bay",
    music: "danger",
    bg: "ENV_NOVA7_HANGAR_001",
    altBg: "ENV_NOVA7_ALERT_001",
    layers: ["ENV_LAYER_MIDGROUND_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "trooper", "scout", "executor_std"],
    cinematics: ["CIN_CORRIDOR_ALERT_001"],
    introCinematic: "CIN_CORRIDOR_ALERT_001",
    introDlg: "ch10_start",
    objective: "1/2 Bypass cargo crane clamps & disable security grid.",
    milestones: {
      ch10_puzzle: "2/2 Hack the Hangar Telemetry Seal to reach the Outer Lock."
    },
    width: 3900,
    height: 780,
    spawn: { x: 110, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1300, h: 140 },
      { x: 1660, y: 650, w: 2240, h: 140 },
      { x: 460, y: 555, w: 280, h: 24, oneWay: true },
      { x: 860, y: 465, w: 280, h: 24, oneWay: true },
      { x: 1920, y: 560, w: 160, h: 22, oneWay: true, collapsible: true },
      { x: 2200, y: 560, w: 160, h: 22, oneWay: true, collapsible: true },
      { x: 2560, y: 555, w: 300, h: 24, oneWay: true },
      { x: 3000, y: 465, w: 300, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1340, y: 605, w: 160, h: 20, oneWay: true, axis: "x", min: 1300, max: 1620, speed: 95 }
    ],
    doors: [
      { id: "ch10_clamp_gate", x: 2920, y: 470, w: 46, h: 180, open: false, label: "HANGAR CARGO BULKHEAD" },
      { id: "ch10_exit_gate", x: 3680, y: 470, w: 46, h: 180, open: false, label: "OUTER LOCK DESCENT" }
    ],
    hazards: [
      { type: "saw", x: 740, y: 626, w: 56, h: 28, damage: 24 },
      { type: "electric", x: 2120, y: 632, w: 180, h: 18, damage: 24 }
    ],
    cameras: [
      { id: "c10_1", x: 960, y: 290, alerted: false, disabled: false },
      { id: "c10_2", x: 2700, y: 290, alerted: false, disabled: false }
    ],
    enemies: [
      { type: "trooper", x: 640, y: 530, minX: 460, maxX: 700 },
      { type: "turret", x: 1080, y: 270, minX: 1060, maxX: 1120 },
      { type: "scout", x: 1500, y: 420, minX: 1280, maxX: 1700 },
      { type: "trooper", x: 1840, y: 530, minX: 1700, maxX: 2060 },
      { type: "turret", x: 2520, y: 270, minX: 2500, maxX: 2580 },
      { type: "executor_std", x: 3200, y: 510, minX: 3020, maxX: 3420 }
    ],
    interactables: [
      { id: "ch10_bench", type: "workbench", x: 980, y: 465, label: "ORBITAL ARMORY BENCH" },
      { id: "ch10_cp1", type: "checkpoint", x: 1780, y: 650, label: "HANGAR BAY CHECKPOINT" },
      { id: "ch10_puzzle", type: "puzzle", unlocksDoor: "ch10_clamp_gate", x: 2460, y: 650, label: "RELEASE HANGAR CLAMPS" },
      { id: "ch10_log10", type: "log", logId: "log_ch10_hangar", x: 2700, y: 555, label: "READ FLIGHT MANIFEST 10" },
      { id: "ch10_hack", type: "hack", unlocksDoor: "ch10_exit_gate", x: 3520, y: 650, label: "HACK DESCENT SEAL", dlg: "ch10_clear" },
      { id: "ch10_exit", type: "exit", x: 3780, y: 650, label: "ENTER OUTER LOCK [CH 11]" }
    ],
    pickups: [
      { type: "ammo", x: 580, y: 540, val: 48 },
      { type: "shard", x: 1990, y: 545, val: 35 },
      { type: "health", x: 2600, y: 635, val: 50 },
      { type: "energy", x: 3140, y: 450, val: 60 }
    ]
  },

  {
    id: 11,
    code: "CH 11",
    title: "THE OUTER LOCK",
    region: "Varyn Threshold Seal",
    music: "varyn",
    bg: "ENV_VARYN_GATE_001",
    altBg: "ENV_VARYN_CHAMBER_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "stalker", "sentinel", "warden"],
    cinematics: ["CIN_VARYN_MONOLITH_001"],
    introCinematic: "CIN_VARYN_MONOLITH_001",
    introDlg: "ch11_start",
    objective: "Breach the Second Seal and defeat WARDEN MK-II.",
    width: 3900,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 3900, h: 140 },
      { x: 440, y: 555, w: 300, h: 24, oneWay: true },
      { x: 880, y: 465, w: 300, h: 24, oneWay: true },
      { x: 1380, y: 555, w: 300, h: 24, oneWay: true },
      { x: 1820, y: 465, w: 300, h: 24, oneWay: true },
      { x: 2660, y: 555, w: 260, h: 24, oneWay: true },
      { x: 3160, y: 555, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch11_seal_door", x: 2380, y: 470, w: 46, h: 180, open: false, label: "OUTER THRESHOLD ARCH" },
      { id: "ch11_exit_gate", x: 3680, y: 470, w: 46, h: 180, open: false, label: "COOLANT CHAMBER GATE" }
    ],
    hazards: [
      { type: "saw", x: 1220, y: 626, w: 56, h: 28, damage: 25 }
    ],
    enemies: [
      { type: "stalker", x: 640, y: 580, minX: 460, maxX: 980 },
      { type: "sentinel", x: 1060, y: 350, minX: 880, maxX: 1320 },
      { type: "stalker", x: 1580, y: 580, minX: 1400, maxX: 1920 },
      { type: "sentinel", x: 2040, y: 340, minX: 1820, maxX: 2260 }
    ],
    bossTrigger: {
      x: 2560,
      arenaMinX: 2480,
      arenaMaxX: 3640,
      bossId: "warden_apex",
      spawnX: 3260,
      spawnY: 460,
      introDlg: null,
      defeatDlg: "ch11_boss_dead",
      unlocksDoor: "ch11_exit_gate"
    },
    interactables: [
      { id: "ch11_log11", type: "log", logId: "log_ch11_threshold", x: 1960, y: 465, label: "READ VARYN ARCHIVE 11" },
      { id: "ch11_hack", type: "hack", unlocksDoor: "ch11_seal_door", x: 2240, y: 650, label: "HACK THRESHOLD LOCK" },
      { id: "ch11_cp1", type: "checkpoint", x: 2320, y: 650, label: "OUTER SANCTUARY CHECKPOINT" },
      { id: "ch11_exit", type: "exit", x: 3780, y: 650, label: "ENTER SILENT RESONANCE [CH 12]" }
    ],
    pickups: [
      { type: "shard", x: 580, y: 540, val: 35 },
      { type: "health", x: 1520, y: 540, val: 50 },
      { type: "ammo", x: 2140, y: 635, val: 48 },
      { type: "energy", x: 2780, y: 540, val: 60 },
      { type: "health", x: 3280, y: 540, val: 50 }
    ]
  },

  {
    id: 12,
    code: "CH 12",
    title: "SILENT RESONANCE",
    region: "Sub-Core Coolant Chamber",
    music: "varyn",
    bg: "ENV_VARYN_REACTOR_001",
    altBg: "ENV_VARYN_ARCHIVE_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "darius", "stalker", "sentinel", "executor_std"],
    cinematics: ["CIN_VARYN_OBELISK_001"],
    introCinematic: "CIN_VARYN_OBELISK_001",
    introDlg: "ch12_start",
    objective: "1/2 Stabilize reactor coolant ferries & reach Darius's transponder.",
    milestones: {
      ch12_puzzle: "2/2 Locate Commander Vale at the eastern bulkhead."
    },
    width: 3800,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1180, h: 140 },
      { x: 1540, y: 650, w: 820, h: 140 },
      { x: 2680, y: 650, w: 1120, h: 140 },
      { x: 440, y: 555, w: 280, h: 24, oneWay: true },
      { x: 840, y: 465, w: 280, h: 24, oneWay: true },
      { x: 1760, y: 555, w: 300, h: 24, oneWay: true },
      { x: 2900, y: 555, w: 280, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1210, y: 605, w: 160, h: 20, oneWay: true, axis: "x", min: 1180, max: 1510, speed: 90 },
      { x: 2390, y: 605, w: 160, h: 20, oneWay: true, axis: "x", min: 2360, max: 2660, speed: 95 }
    ],
    doors: [
      { id: "ch12_coolant_door", x: 2310, y: 470, w: 46, h: 180, open: false, label: "COOLANT FERRY LOCK" },
      { id: "ch12_exit_gate", x: 3580, y: 470, w: 46, h: 180, open: false, label: "AEGIS TOWER ASCENT" }
    ],
    hazards: [
      { type: "electric", x: 680, y: 632, w: 160, h: 18, damage: 22 },
      { type: "electric", x: 3080, y: 632, w: 150, h: 18, damage: 24 }
    ],
    enemies: [
      { type: "stalker", x: 520, y: 580, minX: 360, maxX: 660 },
      { type: "sentinel", x: 1860, y: 350, minX: 1620, maxX: 2140 },
      { type: "executor_std", x: 2820, y: 510, minX: 2720, maxX: 3040 }
    ],
    npcs: [
      { id: "npc_darius_ch12", char: "darius", sprite: "SPR_DARIUS_COMM_001", x: 3420, y: 650, facing: -1 }
    ],
    interactables: [
      { id: "ch12_bench", type: "workbench", x: 960, y: 465, label: "FIELD ARMORY TERMINAL" },
      { id: "ch12_cp1", type: "checkpoint", x: 1640, y: 650, label: "COOLANT BAY CHECKPOINT" },
      { id: "ch12_log12", type: "log", logId: "log_ch12_beacon", x: 1900, y: 555, label: "READ SUIT BLACKBOX 12" },
      { id: "ch12_puzzle", type: "puzzle", unlocksDoor: "ch12_coolant_door", x: 2220, y: 650, label: "STABILIZE COOLANT FERRY" },
      { id: "ch12_rescue", type: "dialogue_gate", unlocksDoor: "ch12_exit_gate", x: 3360, y: 650, label: "RECOVER COMMANDER VALE", dlg: "ch12_rescue" },
      { id: "ch12_exit", type: "exit", x: 3690, y: 650, label: "INFILTRATE VOSS CITADEL [CH 13]" }
    ],
    pickups: [
      { type: "health", x: 560, y: 540, val: 50 },
      { type: "ammo", x: 1820, y: 540, val: 48 },
      { type: "shard", x: 3020, y: 540, val: 40 }
    ]
  },

  {
    id: 13,
    code: "CH 13",
    title: "VOSS'S CITADEL",
    region: "Orbital Aegis Relay Tower",
    music: "combat",
    bg: "ENV_NOVA7_TOWER_001",
    altBg: "ENV_NOVA7_LAB_001",
    layers: ["ENV_LAYER_MIDGROUND_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "voss", "trooper", "hunter", "executor"],
    cinematics: ["CIN_LAB_CONFRONTATION_001"],
    introCinematic: "CIN_LAB_CONFRONTATION_001",
    introDlg: "ch13_start",
    objective: "Breach Voss's Citadel Seal and defeat the AEGIS DREADNOUGHT.",
    width: 4000,
    height: 780,
    spawn: { x: 110, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 4000, h: 140 },
      { x: 460, y: 555, w: 280, h: 24, oneWay: true },
      { x: 880, y: 465, w: 300, h: 24, oneWay: true },
      { x: 1420, y: 555, w: 280, h: 24, oneWay: true },
      { x: 1840, y: 465, w: 300, h: 24, oneWay: true },
      { x: 2740, y: 555, w: 260, h: 24, oneWay: true },
      { x: 3240, y: 555, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch13_tower_door", x: 2480, y: 470, w: 46, h: 180, open: false, label: "AEGIS DREADNOUGHT BAY" },
      { id: "ch13_exit_gate", x: 3820, y: 470, w: 46, h: 180, open: false, label: "CASCADE RIFT ELEVATOR" }
    ],
    hazards: [
      { type: "laser", x: 1260, y: 520, w: 22, h: 130, damage: 25 }
    ],
    cameras: [
      { id: "c13_1", x: 1020, y: 290, alerted: false, disabled: false },
      { id: "c13_2", x: 1980, y: 290, alerted: false, disabled: false }
    ],
    enemies: [
      { type: "trooper", x: 640, y: 530, minX: 460, maxX: 960 },
      { type: "turret", x: 1080, y: 270, minX: 1060, maxX: 1120 },
      { type: "hunter", x: 1580, y: 580, minX: 1380, maxX: 1960 },
      { type: "trooper", x: 2140, y: 530, minX: 1980, maxX: 2340 }
    ],
    npcs: [
      { id: "npc_voss_ch13", char: "voss", sprite: "SPR_VOSS_COMMAND_001", x: 3740, y: 650, facing: -1 }
    ],
    bossTrigger: {
      x: 2640,
      arenaMinX: 2540,
      arenaMaxX: 3700,
      bossId: "executor_apex",
      spawnX: 3340,
      spawnY: 450,
      introDlg: null,
      defeatDlg: "ch13_boss_dead",
      unlocksDoor: "ch13_exit_gate"
    },
    interactables: [
      { id: "ch13_log13", type: "log", logId: "log_ch13_citadel", x: 1960, y: 465, label: "READ AEGIS BLACKBOX 13" },
      { id: "ch13_cp1", type: "checkpoint", x: 2280, y: 650, label: "CITADEL CORRIDOR CHECKPOINT" },
      { id: "ch13_hack", type: "hack", unlocksDoor: "ch13_tower_door", x: 2400, y: 650, label: "BREACH CITADEL DOOR" },
      { id: "ch13_exit", type: "exit", x: 3910, y: 650, label: "DESCEND TO FRACTURED CORE [CH 14]" }
    ],
    pickups: [
      { type: "ammo", x: 580, y: 540, val: 48 },
      { type: "health", x: 1560, y: 540, val: 50 },
      { type: "energy", x: 2860, y: 540, val: 60 },
      { type: "health", x: 3360, y: 540, val: 50 }
    ]
  },

  {
    id: 14,
    code: "CH 14",
    title: "FRACTURED CORE",
    region: "Cascade Instability Rift",
    music: "danger",
    bg: "ENV_VARYN_CHAMBER_001",
    altBg: "ENV_VARYN_VAULT_001",
    layers: ["ENV_LAYER_FOREGROUND_001", "ENV_LAYER_FOG_001"],
    entities: ["kael", "stalker", "sentinel", "executor_std"],
    cinematics: ["CIN_CORE_COLLAPSE_001"],
    introCinematic: "CIN_CORE_COLLAPSE_001",
    introDlg: "ch14_start",
    objective: "Cross the failing chasm before Cascade Breach & defeat SOVEREIGN SENTINEL.",
    timedLimitSec: 240,
    width: 3900,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 1120, h: 140 },
      { x: 1260, y: 650, w: 920, h: 140 },
      { x: 2320, y: 650, w: 1580, h: 140 },
      { x: 440, y: 555, w: 260, h: 24, oneWay: true },
      { x: 820, y: 465, w: 280, h: 24, oneWay: true },
      { x: 1125, y: 560, w: 130, h: 22, oneWay: true, collapsible: true },
      { x: 1480, y: 555, w: 280, h: 24, oneWay: true },
      { x: 1880, y: 465, w: 260, h: 24, oneWay: true },
      { x: 2185, y: 560, w: 130, h: 22, oneWay: true, collapsible: true },
      { x: 2680, y: 555, w: 260, h: 24, oneWay: true },
      { x: 3200, y: 555, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [
      { x: 1130, y: 595, w: 120, h: 20, oneWay: true, axis: "y", min: 530, max: 640, speed: 95 }
    ],
    doors: [
      { id: "ch14_exit_gate", x: 3700, y: 470, w: 46, h: 180, open: false, label: "DEEP MATRIX PASSAGE" }
    ],
    hazards: [
      { type: "saw", x: 740, y: 626, w: 56, h: 28, damage: 26 },
      { type: "electric", x: 1960, y: 632, w: 160, h: 18, damage: 26 }
    ],
    enemies: [
      { type: "stalker", x: 600, y: 580, minX: 400, maxX: 720 },
      { type: "executor_std", x: 1640, y: 510, minX: 1420, maxX: 1900 },
      { type: "sentinel", x: 1980, y: 340, minX: 1780, maxX: 2160 }
    ],
    bossTrigger: {
      x: 2540,
      arenaMinX: 2440,
      arenaMaxX: 3660,
      bossId: "sentinel_apex",
      spawnX: 3320,
      spawnY: 360,
      introDlg: null,
      defeatDlg: "ch14_boss_dead",
      unlocksDoor: "ch14_exit_gate"
    },
    interactables: [
      { id: "ch14_bench", type: "workbench", x: 940, y: 465, label: "RIFT UPGRADE CONSOLE" },
      { id: "ch14_log14", type: "log", logId: "log_ch14_cascade", x: 1620, y: 555, label: "READ FRACTURE LOG 14" },
      { id: "ch14_cp1", type: "checkpoint", x: 2400, y: 650, label: "RIFT SANCTUARY CHECKPOINT" },
      { id: "ch14_exit", type: "exit", x: 3800, y: 650, label: "ENTER ARCHITECT'S SHADOW [CH 15]" }
    ],
    pickups: [
      { type: "health", x: 560, y: 540, val: 55 },
      { type: "ammo", x: 1980, y: 450, val: 48 },
      { type: "energy", x: 2800, y: 540, val: 65 },
      { type: "health", x: 3320, y: 540, val: 55 }
    ]
  },

  {
    id: 15,
    code: "CH 15",
    title: "THE ARCHITECT'S SHADOW",
    region: "Deep Varyn Mind Matrix",
    music: "core",
    bg: "ENV_VARYN_CAVE_001",
    altBg: "ENV_CORE_SANCTUM_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "stalker", "sentinel", "executor_std"],
    cinematics: ["CIN_ARCHITECT_REVEAL_001"],
    introCinematic: "CIN_ARCHITECT_REVEAL_001",
    introDlg: "ch15_start",
    objective: "1/2 Hack Corrupted Sub-Node 1 and purge the Mind Matrix circuit.",
    milestones: {
      ch15_hack: "2/2 Align Final Resonance Circuit to unlock Omega Sanctum."
    },
    width: 3800,
    height: 780,
    spawn: { x: 100, y: 520 },
    platforms: [
      { x: 0, y: 650, w: 3800, h: 140 },
      { x: 440, y: 555, w: 300, h: 24, oneWay: true },
      { x: 860, y: 465, w: 300, h: 24, oneWay: true },
      { x: 1420, y: 555, w: 300, h: 24, oneWay: true },
      { x: 1840, y: 465, w: 300, h: 24, oneWay: true },
      { x: 2480, y: 555, w: 300, h: 24, oneWay: true },
      { x: 2940, y: 465, w: 300, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch15_gate1", x: 2040, y: 470, w: 46, h: 180, open: false, label: "INNER MATRIX PARTITION" },
      { id: "ch15_exit_gate", x: 3560, y: 470, w: 46, h: 180, open: false, label: "OMEGA CONVERGENCE GATE" }
    ],
    hazards: [
      { type: "laser", x: 1280, y: 520, w: 22, h: 130, damage: 26 },
      { type: "electric", x: 2780, y: 632, w: 180, h: 18, damage: 25 }
    ],
    enemies: [
      { type: "sentinel", x: 700, y: 350, minX: 500, maxX: 1000 },
      { type: "stalker", x: 1580, y: 580, minX: 1360, maxX: 1960 },
      { type: "executor_std", x: 2340, y: 510, minX: 2140, maxX: 2720 },
      { type: "sentinel", x: 3020, y: 340, minX: 2820, maxX: 3320 },
      { type: "executor_std", x: 3260, y: 510, minX: 3020, maxX: 3480 }
    ],
    interactables: [
      { id: "ch15_log15", type: "log", logId: "log_ch15_shadow", x: 1000, y: 465, label: "DECRYPT ARCHIVE 15" },
      { id: "ch15_hack", type: "hack", unlocksDoor: "ch15_gate1", x: 1580, y: 555, label: "PURGE SUB-NODE 01" },
      { id: "ch15_cp1", type: "checkpoint", x: 2140, y: 650, label: "MATRIX ANCHOR CHECKPOINT" },
      { id: "ch15_puzzle", type: "puzzle", unlocksDoor: "ch15_exit_gate", x: 3100, y: 650, label: "PURGE MIND MATRIX CIRCUIT", dlg: "ch15_clear" },
      { id: "ch15_exit", type: "exit", x: 3680, y: 650, label: "ENTER OMEGA SANCTUM [CH 16]" }
    ],
    pickups: [
      { type: "shard", x: 580, y: 540, val: 45 },
      { type: "health", x: 1980, y: 450, val: 55 },
      { type: "ammo", x: 2620, y: 540, val: 48 },
      { type: "energy", x: 3080, y: 450, val: 65 }
    ]
  },

  {
    id: 16,
    code: "CH 16",
    title: "ECLIPSE CONVERGENCE",
    region: "Omega Sanctum Summit",
    music: "core",
    bg: "ENV_CORE_SANCTUM_001",
    altBg: "ENV_CORE_CHAMBER_001",
    layers: ["ENV_LAYER_FOG_001"],
    entities: ["kael", "lena", "darius", "voss", "sentinel", "executor"],
    cinematics: ["CIN_FINAL_DECISION_001", "CIN_ECLIPSE_CORE_001"],
    introCinematic: "CIN_FINAL_DECISION_001",
    introDlg: "ch16_start",
    objective: "Defeat THE ECLIPSE HARBINGER and enact humanity's permanent covenant.",
    width: 3400,
    height: 760,
    spawn: { x: 120, y: 510 },
    platforms: [
      { x: 0, y: 630, w: 3400, h: 140 },
      { x: 460, y: 535, w: 280, h: 24, oneWay: true },
      { x: 880, y: 445, w: 300, h: 24, oneWay: true },
      { x: 1660, y: 535, w: 260, h: 24, oneWay: true },
      { x: 2240, y: 535, w: 260, h: 24, oneWay: true }
    ],
    movingPlatforms: [],
    doors: [
      { id: "ch16_sanctum_door", x: 2820, y: 450, w: 46, h: 180, open: false, label: "CONVERGENCE DAIS SEAL" }
    ],
    hazards: [],
    enemies: [
      { type: "sentinel", x: 760, y: 340, minX: 540, maxX: 1080 },
      { type: "sentinel", x: 1220, y: 330, minX: 1000, maxX: 1400 }
    ],
    npcs: [
      { id: "npc_lena_ch16", char: "lena", sprite: "SPR_LENA_TALK_001", x: 3000, y: 630, facing: -1 },
      { id: "npc_darius_ch16", char: "darius", sprite: "SPR_DARIUS_READY_001", x: 3090, y: 630, facing: -1 },
      { id: "npc_voss_ch16", char: "voss", sprite: "SPR_VOSS_HOLOGRAM_001", x: 3290, y: 630, facing: -1 }
    ],
    bossTrigger: {
      x: 1560,
      arenaMinX: 1480,
      arenaMaxX: 2740,
      bossId: "eclipse_harbinger",
      spawnX: 2380,
      spawnY: 430,
      introDlg: null,
      defeatDlg: "ch16_finale",
      unlocksDoor: "ch16_sanctum_door"
    },
    interactables: [
      { id: "ch16_bench", type: "workbench", x: 580, y: 535, label: "FINAL ARMORY CALIBRATION" },
      { id: "ch16_log16", type: "log", logId: "log_ch16_convergence", x: 1020, y: 445, label: "RECORD CONVERGENCE LOG 16" },
      { id: "ch16_cp1", type: "checkpoint", x: 1400, y: 630, label: "OMEGA DAIS CHECKPOINT" },
      { id: "ch16_finale", type: "true_finale", x: 3190, y: 630, label: "ENACT ECLIPSE CONVERGENCE" }
    ],
    pickups: [
      { type: "health", x: 640, y: 520, val: 60 },
      { type: "energy", x: 1060, y: 430, val: 65 },
      { type: "ammo", x: 1780, y: 520, val: 60 },
      { type: "health", x: 2360, y: 520, val: 60 }
    ]
  }
];
