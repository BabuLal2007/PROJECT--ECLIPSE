import fs from "node:fs";
import path from "node:path";
import { CHAPTERS, WORLD_MAP_NODES } from "../src/data/chapters.js";
import { PROLOGUE_PANELS, DATA_LOGS, DIALOGUES, ENDINGS } from "../src/data/story.js";
import { defaultSaveState } from "../src/core/SaveSystem.js";
import { Player, WEAPON_DEFS } from "../src/game/Player.js";
import { Enemy, ENEMY_CONFIGS } from "../src/game/Enemy.js";
import { Boss, BOSS_DEFS } from "../src/game/Boss.js";
import { resolveBodyWorld } from "../src/game/Physics.js";

const root = path.resolve("D:/scifi game");
const atlas = JSON.parse(fs.readFileSync(path.join(root, "assets/atlas.json"), "utf8"));
const errors = [];

// 1. Verify all 16 chapters
if (CHAPTERS.length !== 16) errors.push(`Expected 16 chapters, got ${CHAPTERS.length}`);
if (WORLD_MAP_NODES.length !== 16) errors.push(`Expected 16 map nodes, got ${WORLD_MAP_NODES.length}`);

for (const ch of CHAPTERS) {
  if (!atlas.backgrounds[ch.bg]) errors.push(`Missing bg ${ch.bg} in Ch ${ch.id}`);
  if (ch.altBg && !atlas.backgrounds[ch.altBg]) errors.push(`Missing altBg ${ch.altBg} in Ch ${ch.id}`);
  for (const l of ch.layers || []) {
    if (!atlas.layers[l]) errors.push(`Missing layer ${l} in Ch ${ch.id}`);
  }
  for (const c of ch.cinematics || []) {
    if (!atlas.cinematics[c]) errors.push(`Missing cinematic ${c} in Ch ${ch.id}`);
  }
  if (ch.introDlg && !DIALOGUES[ch.introDlg]) errors.push(`Missing introDlg ${ch.introDlg} in Ch ${ch.id}`);
  for (const it of ch.interactables || []) {
    if (it.dlg && !DIALOGUES[it.dlg]) errors.push(`Missing interactable dlg ${it.dlg} in Ch ${ch.id}`);
    if (it.postDlg && !DIALOGUES[it.postDlg]) errors.push(`Missing postDlg ${it.postDlg} in Ch ${ch.id}`);
    if (it.logId && !DATA_LOGS[it.logId]) errors.push(`Missing logId ${it.logId} in Ch ${ch.id}`);
    if (it.unlocksDoor && !(ch.doors || []).some((d) => d.id === it.unlocksDoor)) {
      errors.push(`Missing door ${it.unlocksDoor} in Ch ${ch.id}`);
    }
  }
  for (const npc of ch.npcs || []) {
    if (!atlas.sprites[npc.sprite]) errors.push(`Missing NPC sprite ${npc.sprite} in Ch ${ch.id}`);
  }
  if (ch.bossTrigger) {
    if (!BOSS_DEFS[ch.bossTrigger.bossId]) errors.push(`Missing boss ${ch.bossTrigger.bossId} in Ch ${ch.id}`);
    if (ch.bossTrigger.introDlg && !DIALOGUES[ch.bossTrigger.introDlg]) errors.push(`Missing boss introDlg`);
    if (ch.bossTrigger.defeatDlg && !DIALOGUES[ch.bossTrigger.defeatDlg]) errors.push(`Missing boss defeatDlg`);
  }
}

// 2. Verify all Prologue panels & Ending slides
for (const p of PROLOGUE_PANELS) {
  if (!atlas.cinematics[p.img]) errors.push(`Missing prologue panel ${p.img}`);
}
for (const endKey of ["A", "B", "C", "D"]) {
  for (const s of ENDINGS[endKey].slides) {
    if (!atlas.cinematics[s.img]) errors.push(`Missing ending slide ${s.img}`);
  }
}

// 3. Verify all Enemy & Boss & Player sprites exist in atlas
const playerAnims = [
  "SPR_KAEL_IDLE_001", "SPR_KAEL_IDLE_RIFLE_001", "SPR_KAEL_WALK_001", "SPR_KAEL_RUN_001",
  "SPR_KAEL_JUMP_001", "SPR_KAEL_LAND_001", "SPR_KAEL_FIRE_RIFLE_001", "SPR_KAEL_FIRE_PISTOL_001",
  "SPR_KAEL_RELOAD_001", "SPR_KAEL_MELEE_001", "SPR_KAEL_DODGE_001", "SPR_KAEL_SHIELD_001",
  "SPR_KAEL_HURT_001", "SPR_KAEL_DEATH_001"
];
for (const a of playerAnims) if (!atlas.sprites[a]) errors.push(`Missing player anim ${a}`);
for (const [k, cfg] of Object.entries(ENEMY_CONFIGS)) {
  for (const a of Object.values(cfg.anims)) if (!atlas.sprites[a]) errors.push(`Missing enemy ${k} anim ${a}`);
}
for (const [k, def] of Object.entries(BOSS_DEFS)) {
  for (const a of Object.values(def.anims)) if (!atlas.sprites[a]) errors.push(`Missing boss ${k} anim ${a}`);
}
for (const w of Object.values(WEAPON_DEFS)) {
  if (!atlas.ui[w.icon]) errors.push(`Missing weapon icon ${w.icon}`);
}

// 4. Simulation sanity check (Player, Enemy, Boss, Physics)
const save = defaultSaveState();
const player = new Player(save);
player.x = 120; player.y = 500;
resolveBodyWorld(player, 0.016, CHAPTERS[0].platforms, CHAPTERS[0].doors, []);
for (const eType of Object.keys(ENEMY_CONFIGS)) {
  const en = new Enemy(eType, 500, 500, 300, 700);
  en.takeDamage(20, 1, "ranged");
}
for (const bType of Object.keys(BOSS_DEFS)) {
  const b = new Boss(bType, 3000, 450, 2600, 3500);
  b.takeDamage(50, 3020, 500, "ranged");
}

if (errors.length > 0) {
  console.error("SMOKE CHECK FAILED:\n" + errors.join("\n"));
  process.exit(1);
}
console.log(`SMOKE CHECK PASSED: ${CHAPTERS.length} chapters, ${PROLOGUE_PANELS.length} prologue panels, ${Object.keys(DATA_LOGS).length} logs, ${Object.keys(ENEMY_CONFIGS).length} enemy types, ${Object.keys(BOSS_DEFS).length} bosses, all atlas refs valid!`);
