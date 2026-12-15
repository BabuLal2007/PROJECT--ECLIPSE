# MOBILE GAMEPLAY QA REPORT — PROJECT: ECLIPSE

**Date:** 2026-12-16  
**Workspace:** `D:\scifi game - Copy`  
**Build tested:** local working tree (pre-commit) served via `powershell -ExecutionPolicy Bypass -File scripts\serve.ps1 -Port 8080 -Root "D:\scifi game - Copy"`

## Scope
Mobile gameplay/control repair for the existing 2D platformer (no gameplay rewrite): movement, jump, dodge/ability/action buttons, aim (up/down/diagonal), fire direction sync, touch control reliability, responsive settings/HUD, and regression checks.

## Code changes (targeted)
- `src/core/Input.js` — replaced DOM-only button booleans with Pointer Events touch system: multi-pointer tracking, pointer capture/release/cancel/lostpointercapture cleanup, left movement joystick, right aim joystick (angle + active state), dead zone + sensitivity, haptic guard, `resetTouchInputs()`.
- `src/game/Player.js` — touch aim now uses active aim joystick angle (supports up/down/diagonals) while preserving desktop mouse aim; facing follows aim when aiming/firing; no forced straight-only aim on touch.
- `index.html` — new touch layout: left move joystick + right aim joystick + action buttons (jump/fire/dodge/melee/EMP/shield/scan/use/reload/weapon/pause) + rotate hint.
- `styles/eclipse.css` — responsive touch controls, safe-area padding, scalable button/joystick sizing/opacity vars, left-handed layout support, portrait rotate hint, mobile HUD/modal adjustments.
- `src/core/SaveSystem.js` — persisted mobile settings defaults: `joystickSensitivity`, `aimSensitivity`, `buttonSize`, `buttonOpacity`, `leftHanded`, `haptics`.
- `src/ui/UIManager.js` — applies touch settings, rotate-hint visibility, mobile controls section in Settings (sensitivity/size/opacity/handedness/haptics/reset).
- `src/main.js` — applies touch options on startup/settings changes; resets touch inputs when touch controls hidden.

## Automated/regression checks (actual)
- `node scripts/smoke_check.mjs` — **PASS** (`SMOKE CHECK PASSED: 16 chapters, 10 prologue panels, 16 logs, 7 enemy types, 7 bosses, all atlas refs valid!`)
- `node scripts/deep_qa_test.mjs` — **PASS** (`ALL 8 DEEP QA TESTS PASSED!`)

## Mobile emulation gameplay tests (actual, headless Edge CDP + touch emulation)
Environment: Edge headless (`msedge.exe`) via CDP (`--remote-debugging-port`), `Emulation.setTouchEmulationEnabled` + device metrics. Not a physical mobile device.

### Case A — Android-like landscape (844x390, touch emulation)
- Boot/menu load: game object present, mode `menu`.
- New Campaign -> intro skipped to gameplay: mode `playing`, chapter 1, player spawned.
- Touch controls forced visible (`touchControls=on`): **visible**.
- Movement joystick (pointer drag right, ~500ms): player X moved `110 -> 256.64` (dx +146.64), `right=true`, `moveStick.active=true`; on release state cleared (`right=false`, active=false). **PASS**.
- Aim joystick up-right + fire: aim angle `-0.785 rad` (-45 deg), `hasTouchAim=true`, facing right; projectile spawned (count 0->1), projectile angle matched `-0.785`, `vy` negative (upward). **PASS (diagonal/up aiming + fire direction sync)**.
- Jump button: on ground before press; after press player Y moved upward (`516 -> 429.38`) and became airborne (`onGround=false`). **PASS**.
- Multi-touch (move + aim held simultaneously): `moveActive=true`, `aimActive=true`, aim reported `-90 deg` while moving (dx observed). **PASS for simultaneous input states**. Fire spawn in this scripted sequence was not observed in the sample window (timing/cooldown/projectile lifecycle sensitivity); single aim+fire test passed.

### Case B — iPhone-like portrait (390x844, touch emulation)
- Touch controls visible when forced on. **PASS**.
- Movement joystick: dx +152.69, state/right active then cleared. **PASS**.
- Aim up-right + fire: angle -45 deg active; projectile spawned with matching angle. **PASS**.
- Jump: airborne after press. **PASS**.
- Rotate hint visible in portrait (`hidden=false`, `display:flex`). **PASS**.
- Multi-touch scripted sample: move+aim active; fire spawn not observed in sample window (timing-sensitive). 

### Case C — Small Android portrait (360x800, touch emulation)
- Same core results as Case B: movement, jump, up-diagonal aim + fire all passed; rotate hint visible. **PASS**.

## Controls/UI checks (code + emulation)
- Pointer Events used for joystick/buttons (`pointerdown/move/up/cancel/lostpointercapture`) with per-pointer tracking. **Implemented**.
- Movement joystick drives existing left/right movement state (no rewrite of platformer physics). **PASS (observed)**.
- Aim joystick updates player aim angle used by muzzle/projectile direction. **PASS (observed)**.
- Touch controls responsive layout/safe-area CSS added; rotate hint for portrait coarse-pointer. **PASS (observed in portrait emulation)**.
- Settings modal includes mobile controls (sensitivity/size/opacity/left-handed/haptics/reset) and persists via existing settings storage. **Implemented/verified in DOM query**.

## Issues / limitations
- **Not tested on real physical Android/iOS devices** (no device lab here). Real touch feel, browser-specific gesture behavior, audio/haptics policy, and performance must be confirmed on devices.
- Headless CDP logs show `navigator.vibrate` blocked warnings (expected without user gesture/headless policy); haptics cannot be fully validated here.
- Multi-touch scripted fire in portrait samples was timing-sensitive (one sequence showed no spawn in sample window). Core separate tests confirm aim+fire and move+aim work; real-device multi-touch validation still recommended.
- Did not run a full long manual playthrough on emulator (only targeted control scenarios + automated smoke/deep QA).

## Result
Mobile control root causes identified and fixed in existing architecture. Automated smoke/deep QA pass. Emulated touch tests confirm movement, jump, diagonal/up aiming, and fire-direction sync now work; responsive mobile control layout/settings added. Real-device QA still required.
