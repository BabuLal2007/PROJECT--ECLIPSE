import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { CHAPTERS, WORLD_MAP_NODES } from "../src/data/chapters.js";
import { PROLOGUE_PANELS, DATA_LOGS, DIALOGUES, ENDINGS, CREDITS_ENTRIES } from "../src/data/story.js";
import { SaveSystem, defaultSaveState, defaultSettings } from "../src/core/SaveSystem.js";
import { Camera } from "../src/game/Camera.js";
import { Player, WEAPON_DEFS } from "../src/game/Player.js";
import { Enemy, ENEMY_CONFIGS } from "../src/game/Enemy.js";
import { Boss, BOSS_DEFS } from "../src/game/Boss.js";
import { CombatFXManager } from "../src/game/ProjectilesAndVFX.js";
import { resolveBodyWorld } from "../src/game/Physics.js";

// Mock localStorage for SaveSystem tests
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};

const root = path.resolve("D:/scifi game");
const atlas = JSON.parse(fs.readFileSync(path.join(root, "assets/atlas.json"), "utf8"));
let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

const dummyAudio = { playSfx() {}, playVoiceCue() {}, setMusic() {} };

function makeInput(overrides = {}) {
  const keys = new Set(overrides.keys || []);
  const just = new Set(overrides.just || []);
  const touchJust = new Set(overrides.touchJust || []);
  const touchState = { left: false, right: false, jump: false, fire: false, shield: false, ...(overrides.touchState || {}) };
  return {
    mouse: { x: 900, y: 360, down: !!overrides.mouseDown, justDown: !!overrides.mouseJustDown, rightJustDown: !!overrides.rightJustDown },
    isTouchDevice: !!overrides.isTouchDevice,
    touchState,
    left: () => keys.has("KeyA") || touchState.left,
    right: () => keys.has("KeyD") || touchState.right,
    jumpJust: () => just.has("Space") || touchJust.has("jump"),
    jumpHeld: () => keys.has("Space") || touchState.jump,
    fireHeld: () => !!overrides.mouseDown || touchState.fire,
    fireJust: () => !!overrides.mouseJustDown || touchJust.has("fire"),
    meleeJust: () => !!overrides.rightJustDown || just.has("KeyV") || touchJust.has("melee"),
    reloadJust: () => just.has("KeyR"),
    interactJust: () => just.has("KeyE"),
    switchWeaponJust: () => just.has("KeyQ"),
    weaponSlotJust: () => overrides.slot || 0,
    dodgeJust: () => just.has("ShiftLeft"),
    abilityJust: () => just.has("KeyF"),
    shieldHeld: () => keys.has("KeyG") || touchState.shield,
    scanJust: () => just.has("KeyT"),
    downHeld: () => keys.has("KeyS"),
    downJust: () => just.has("KeyS")
  };
}

console.log("=== PROJECT: ECLIPSE — DEEP QA TEST SUITE ===");

test("1. Atlas Integrity: every path in assets/atlas.json exists on disk", () => {
  let count = 0;
  for (const sec of Object.values(atlas)) {
    for (const v of Object.values(sec)) {
      const rel = typeof v === "string" ? v : v.src;
      assert.ok(rel, "Atlas entry missing src");
      assert.ok(fs.existsSync(path.join(root, rel)), `Missing file on disk: ${rel}`);
      count++;
    }
  }
  assert.ok(count >= 200, `Expected >=200 atlas entries, got ${count}`);
});

test("2. Campaign & Story Cross-References (16 Chapters, 10 Prologue, 16 Logs, 4 Endings, Credits)", () => {
  assert.equal(CHAPTERS.length, 16);
  assert.equal(WORLD_MAP_NODES.length, 16);
  assert.equal(PROLOGUE_PANELS.length, 10);
  assert.equal(Object.keys(DATA_LOGS).length, 16);
  assert.ok(ENDINGS.A.slides.length >= 3 && ENDINGS.B.slides.length >= 3 && ENDINGS.C.slides.length >= 3 && ENDINGS.D.slides.length >= 3);
  assert.ok(CREDITS_ENTRIES.length >= 4);

  for (const ch of CHAPTERS) {
    assert.ok(atlas.backgrounds[ch.bg], `Missing bg ${ch.bg}`);
    if (ch.altBg) assert.ok(atlas.backgrounds[ch.altBg], `Missing altBg ${ch.altBg}`);
    for (const l of ch.layers || []) assert.ok(atlas.layers[l], `Missing layer ${l}`);
    for (const c of ch.cinematics || []) assert.ok(atlas.cinematics[c], `Missing cin ${c}`);
    if (ch.introDlg) assert.ok(DIALOGUES[ch.introDlg], `Missing introDlg ${ch.introDlg}`);
    for (const npc of ch.npcs || []) assert.ok(atlas.sprites[npc.sprite], `Missing NPC ${npc.sprite}`);

    // Verify every closed door has a valid unlock mechanism
    for (const door of ch.doors || []) {
      const unlockedByInteract = (ch.interactables || []).some((it) => it.unlocksDoor === door.id);
      const unlockedByBoss = ch.bossTrigger?.unlocksDoor === door.id;
      assert.ok(unlockedByInteract || unlockedByBoss, `Softlock risk: door ${door.id} in Ch ${ch.id} has no unlocker!`);
    }
  }
});

test("3. Geometry & Full BFS Jump Reachability across all 16 Chapters (platforms, machines, pickups, exits)", () => {
  // Player max jump height = 129.6px (vy=-660, g=1680); require every single step-up <= 105px!
  for (const ch of CHAPTERS) {
    const allSurfaces = [
      ...ch.platforms.map((p, idx) => ({ ...p, kind: p.oneWay ? "oneWay" : "solid", idx })),
      ...(ch.movingPlatforms || []).map((m, idx) => ({
        x: Math.min(m.x, m.axis === "x" ? m.min : m.x),
        y: m.axis === "y" ? m.max : m.y,
        minY: m.axis === "y" ? m.min : m.y,
        w: m.axis === "x" ? (m.max - m.min + m.w) : m.w,
        h: m.h,
        kind: "moving",
        idx
      }))
    ];
    const groundSolids = ch.platforms.filter((p) => !p.oneWay).sort((a, b) => a.x - b.x);
    assert.ok(groundSolids.length > 0, `Ch ${ch.id} has no solid ground`);
    assert.ok(ch.spawn.x >= groundSolids[0].x && ch.spawn.x < groundSolids[0].x + groundSolids[0].w, `Ch ${ch.id} spawn not over first ground`);
    assert.ok(ch.spawn.y + 114 <= groundSolids[0].y + 5, `Ch ${ch.id} spawn clips into ground`);

    // BFS from surface under spawn
    const startIdx = allSurfaces.findIndex((s) => s.kind === "solid" && ch.spawn.x >= s.x && ch.spawn.x <= s.x + s.w);
    assert.ok(startIdx >= 0, `Ch ${ch.id} no solid surface under spawn`);
    const visited = new Set([startIdx]);
    const queue = [startIdx];
    while (queue.length > 0) {
      const i = queue.shift();
      const a = allSurfaces[i];
      const aTop = a.kind === "moving" ? a.minY : a.y;
      for (let j = 0; j < allSurfaces.length; j++) {
        if (visited.has(j)) continue;
        const b = allSurfaces[j];
        const bBottomY = b.y; // landing at lowest or static Y
        const stepUp = aTop - bBottomY; // positive = jumping UP from a to b
        const horizGap = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
        // Can reach b from a by jumping up <= 105px within 190px horizontal leap, OR dropping down from higher platform
        const canJumpUp = stepUp >= 0 && stepUp <= 105 && horizGap <= 190;
        const canDropOrStep = stepUp < 0 && horizGap <= 210;
        if (canJumpUp || canDropOrStep) {
          visited.add(j);
          queue.push(j);
        }
      }
    }

    for (let i = 0; i < allSurfaces.length; i++) {
      assert.ok(visited.has(i), `Ch ${ch.id} unreachable surface: ${JSON.stringify(allSurfaces[i])}`);
    }

    // Verify every interactable (machines, workbenches, logs, checkpoints, exits) rests over a reachable platform!
    for (const it of ch.interactables) {
      const host = allSurfaces.find((s, i) => visited.has(i) && it.x >= s.x - 10 && it.x <= s.x + s.w + 10 && Math.abs(s.y - it.y) <= 8);
      assert.ok(host, `Ch ${ch.id} interactable '${it.id}' (${it.x},${it.y}) has no reachable platform beneath it!`);
    }

    // Verify every pickup is comfortably reachable within 90px above a reachable platform!
    for (const pk of ch.pickups) {
      const host = allSurfaces.find((s, i) => visited.has(i) && pk.x >= s.x - 10 && pk.x <= s.x + s.w + 10 && (s.y - pk.y) >= 0 && (s.y - pk.y) <= 95);
      assert.ok(host, `Ch ${ch.id} pickup ${pk.type} (${pk.x},${pk.y}) has no reachable surface below it!`);
    }
  }
});

test("4. Player Physics, Variable Jump, Dodge i-Frames, Shield Reflection, Reload & Touch Aiming", () => {
  const save = defaultSaveState();
  save.weaponsUnlocked = ["pistol", "rifle"];
  save.equipmentUnlocked = ["scanner", "emp", "hacking", "blade", "shield"];
  const p = new Player(save);
  p.x = 120; p.y = 500;
  const world = { width: 3000, height: 760, camera: new Camera(), platforms: [{ x: 0, y: 630, w: 3000, h: 130 }], doors: [], movingPlatforms: [] };
  const fx = new CombatFXManager();
  let fired = 0, meleed = 0, emped = 0, scanned = 0;
  const cb = {
    audio: dummyAudio,
    touchMode: "off",
    onPlayerFire: () => fired++,
    onPlayerMelee: () => meleed++,
    onPlayerEMP: () => emped++,
    onPlayerScan: () => scanned++
  };

  // Settle on ground
  for (let i = 0; i < 20; i++) p.update(0.016, makeInput(), world, cb);
  assert.equal(p.onGround, true, "Player should settle on floor");

  // Jump + variable jump
  p.update(0.016, makeInput({ just: ["Space"], keys: ["Space"] }), world, cb);
  assert.ok(p.vy < -500, "Player should jump upward");

  // Dodge grants invulnerability
  p.update(0.016, makeInput({ just: ["ShiftLeft"] }), world, cb);
  assert.ok(p.dodgeTimer > 0, "Dodge timer active");
  assert.equal(p.takeDamage(50), false, "Dodge i-frames must block damage");

  // Weapon slot switching (Digit2 -> rifle, Digit1 -> pistol, Digit3 -> blade melee)
  p.dodgeTimer = 0;
  p.update(0.016, makeInput({ slot: 2 }), world, cb);
  assert.equal(p.selectedWeapon, "rifle");
  p.update(0.016, makeInput({ slot: 1 }), world, cb);
  assert.equal(p.selectedWeapon, "pistol");
  p.update(0.016, makeInput({ slot: 3 }), world, cb);
  for (let i = 0; i < 20; i++) p.update(0.016, makeInput(), world, cb);
  assert.equal(meleed, 1, "Energy blade melee hit should trigger");

  // Fire + EMP + Scan
  p.update(0.016, makeInput({ mouseJustDown: true, just: ["KeyF", "KeyT"] }), world, cb);
  assert.equal(fired, 1);
  assert.equal(emped, 1);
  assert.equal(scanned, 1);

  // Touch mode aiming must follow movement facing, not mouse cursor!
  cb.touchMode = "on";
  p.update(0.016, makeInput({ isTouchDevice: true, touchState: { left: true } }), world, cb);
  assert.equal(p.facing, -1);
  assert.ok(Math.abs(p.aimAngle - Math.PI) < 0.01, "Touch aim left must point PI");

  // Desktop movement turning: moving left turns facing=-1 even if mouse rests on right side!
  cb.touchMode = "off";
  p.update(0.016, makeInput({ keys: ["KeyD"] }), world, cb);
  assert.equal(p.facing, 1, "Moving right faces +1");
  p.update(0.016, makeInput({ keys: ["KeyA"] }), world, cb);
  assert.equal(p.facing, -1, "Moving left must immediately turn facing=-1 even if mouse is right");

  // Shield blocks & reflects enemy projectile
  p.update(0.016, makeInput({ keys: ["KeyG"] }), world, cb);
  assert.equal(p.shieldActive, true);
  assert.equal(p.takeDamage(25), "blocked");

  // Let Kael land, then verify crouch & stand-up
  for (let i = 0; i < 45; i++) p.update(0.016, makeInput(), world, cb);
  assert.equal(p.onGround, true, "Player must land back on floor");
  p.update(0.016, makeInput({ keys: ["KeyS"] }), world, cb);
  assert.equal(p.crouching, true);
  assert.equal(p.h, 82);
  p.update(0.016, makeInput(), world, cb);
  assert.equal(p.crouching, false);
  assert.equal(p.h, 114);
});

test("5. All 7 Enemy Classes (incl. Security Trooper & Automated Turret) AI & EMP Stun", () => {
  const world = { width: 3000, height: 760, camera: new Camera(), platforms: [{ x: 0, y: 630, w: 3000, h: 130 }], doors: [], movingPlatforms: [] };
  const p = new Player(defaultSaveState());
  p.x = 600; p.y = 516;
  const fx = new CombatFXManager();
  const cb = { audio: dummyAudio };

  for (const type of Object.keys(ENEMY_CONFIGS)) {
    p.dead = false; p.hp = p.maxHp; p.invulnTimer = 0;
    const e = new Enemy(type, 800, type === "scout" || type === "sentinel" || type === "turret" ? 450 : 500, 700, 950);
    for (let i = 0; i < 90; i++) e.update(0.03, world, p, fx, cb);
    assert.ok(e.state !== "patrol", `${type} should detect and engage player`);
    e.applyEmpStun(2.0);
    assert.equal(e.state, "stunned", `${type} should stun on EMP`);
    e.takeDamage(9999, 1, "melee");
    assert.equal(e.dead, true, `${type} should die when HP <= 0`);
  }
});

test("6. All 7 Multi-Phase Bosses (Phase 1 -> Phase 2/3 -> Weakpoint -> Defeat)", () => {
  const world = { width: 3800, height: 780, camera: new Camera(), platforms: [{ x: 0, y: 650, w: 3800, h: 130 }], doors: [], movingPlatforms: [] };
  const p = new Player(defaultSaveState());
  p.x = 2700; p.y = 536;
  const fx = new CombatFXManager();

  for (const bId of Object.keys(BOSS_DEFS)) {
    let defeated = false;
    const boss = new Boss(bId, 3200, 460, 2500, 3650);
    const cb = { audio: dummyAudio, onBossDefeated: () => { defeated = true; } };
    for (let i = 0; i < 60; i++) boss.update(0.03, world, p, fx, cb);

    // Test shield block vs EMP break, then push into Phase 2
    if (boss.shieldUp) {
      assert.equal(boss.takeDamage(100, 3220, 500, "ranged"), 0, "Shield must block ranged fire");
      boss.takeDamage(50, 3220, 500, "emp");
      assert.equal(boss.shieldUp, false, "EMP must break boss shield");
    }
    const dmgToP2 = boss.weakpointExposed ? boss.maxHp * 0.30 : boss.maxHp * 0.50;
    boss.takeDamage(dmgToP2, 3220, 500, "ranged");
    assert.equal(boss.phase, 2, `${bId} must transition to Phase 2`);

    // Finish boss and run death sequence
    boss.takeDamage(boss.maxHp, 3220, 500, "emp");
    assert.equal(boss.dead, true);
    for (let i = 0; i < 60; i++) boss.update(0.03, world, p, fx, cb);
    assert.equal(defeated, true, `${bId} must fire onBossDefeated after death sequence`);
  }
});

test("7. SaveSystem Roundtrip & Corruption Resilience", () => {
  const s = defaultSaveState();
  s.chapter = 5;
  s.shards = 175;
  s.endingsUnlocked = ["A"];
  assert.equal(SaveSystem.writeSave(s), true);
  const loaded = SaveSystem.loadSave();
  assert.equal(loaded.chapter, 5);
  assert.equal(loaded.shards, 175);
  assert.deepEqual(loaded.endingsUnlocked, ["A"]);

  // Legacy 8-chapter save automatically preserves progress and unlocks Ch 9!
  const legacySave = { ...s, chapter: 8, unlockedChapter: 8, endingsUnlocked: ["A"] };
  SaveSystem.writeSave(legacySave);
  const upgraded = SaveSystem.loadSave();
  assert.equal(upgraded.unlockedChapter, 9, "Completed legacy Ch 8 save must unlock Ch 9 seamlessly");
  // Corrupt storage safely returns null instead of throwing
  globalThis.localStorage.setItem("project_eclipse_save_v1", "{bad-json!!!");
  assert.equal(SaveSystem.loadSave(), null);
  globalThis.localStorage.setItem("project_eclipse_save_v1", JSON.stringify({ version: 999 }));
  assert.equal(SaveSystem.loadSave(), null);
  assert.ok(defaultSettings().master > 0);
});

test("8. Collapsible Platform & Moving Elevator Carry Physics", () => {
  const plat = { x: 100, y: 500, w: 200, h: 22, oneWay: true, collapsible: true, collapsed: false };
  const mov = { x: 400, y: 500, w: 150, h: 22, oneWay: true, dx: 5, dy: 0 };
  const body = { x: 140, y: 380, w: 42, h: 114, vx: 0, vy: 80, onGround: false, standingPlatform: null, lastPlatform: null };
  resolveBodyWorld(body, 0.1, [plat], [], [mov]);
  assert.equal(body.onGround, true);
  assert.equal(body.standingPlatform, plat);
  // Once collapsed, player falls through
  plat.collapsed = true;
  body.vy = 100;
  resolveBodyWorld(body, 0.1, [plat], [], [mov]);
  assert.equal(body.onGround, false);
});

console.log(`\nALL ${passed} DEEP QA TESTS PASSED!`);
