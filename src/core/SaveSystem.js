const SAVE_KEY = "project_eclipse_save_v1";
const SETTINGS_KEY = "project_eclipse_settings_v1";

export function defaultSaveState() {
  return {
    version: 1,
    chapter: 1,
    checkpointId: "ch1_start",
    unlockedChapter: 1,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    shards: 0,
    weaponsUnlocked: ["pistol"],
    equipmentUnlocked: [],
    selectedWeapon: "pistol",
    upgrades: {
      rifleDmg: 0,
      pistolDmg: 0,
      bladeDmg: 0,
      armorHp: 0,
      energyCap: 0
    },
    ammo: {
      pistol: { mag: 12, reserve: 999 },
      rifle: { mag: 36, reserve: 144 }
    },
    collectedLogs: [],
    completedObjectives: [],
    endingsUnlocked: [],
    playTimeSec: 0,
    updatedAt: null
  };
}

export function defaultSettings() {
  return {
    master: 0.75,
    music: 0.45,
    sfx: 0.75,
    voice: 0.75,
    muted: false,
    touchControls: "auto",
    screenShake: true,
    language: "en",
    // Mobile/touch controls
    joystickSensitivity: 1.0,
    aimSensitivity: 1.0,
    buttonSize: 1.0,
    buttonOpacity: 0.82,
    leftHanded: false,
    haptics: true
  };
}

export class SaveSystem {
  static loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || parsed.version !== 1) return null;
      const base = defaultSaveState();
      // Preserve & upgrade legacy 8-chapter completed saves into the 16-chapter expansion smoothly
      const legacyEndings = Array.isArray(parsed.endingsUnlocked) ? parsed.endingsUnlocked : [];
      let unlockedChapter = parsed.unlockedChapter || 1;
      if ((parsed.chapter >= 8 || unlockedChapter >= 8) && legacyEndings.length > 0 && unlockedChapter < 9) {
        unlockedChapter = 9;
      }
      return {
        ...base,
        ...parsed,
        unlockedChapter,
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        ammo: {
          pistol: { ...base.ammo.pistol, ...(parsed.ammo?.pistol || {}) },
          rifle: { ...base.ammo.rifle, ...(parsed.ammo?.rifle || {}) }
        },
        weaponsUnlocked: Array.isArray(parsed.weaponsUnlocked) ? parsed.weaponsUnlocked : base.weaponsUnlocked,
        equipmentUnlocked: Array.isArray(parsed.equipmentUnlocked) ? parsed.equipmentUnlocked : [],
        collectedLogs: Array.isArray(parsed.collectedLogs) ? parsed.collectedLogs : [],
        completedObjectives: Array.isArray(parsed.completedObjectives) ? parsed.completedObjectives : [],
        endingsUnlocked: legacyEndings
      };
    } catch {
      return null;
    }
  }

  static writeSave(state) {
    try {
      const copy = { ...state, updatedAt: new Date().toISOString() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(copy));
      return true;
    } catch {
      return false;
    }
  }

  static clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
  }

  static loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaultSettings();
      return { ...defaultSettings(), ...JSON.parse(raw) };
    } catch {
      return defaultSettings();
    }
  }

  static writeSettings(settings) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
  }
}
