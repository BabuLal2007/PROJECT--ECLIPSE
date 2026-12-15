# MOBILE INPUT ROOT CAUSE REPORT — PROJECT: ECLIPSE

**Date:** 2026-12-15  
**Scope:** index.html, styles/eclipse.css, src/main.js, src/core/Input.js, src/core/SaveSystem.js, src/game/Player.js, src/ui/UIManager.js

## Summary

Mobile gameplay is unreliable because the current “touch controls” are only static DOM buttons wired with 	ouchstart/mousedown handlers (no Pointer Events, no multi-pointer tracking, no pointercancel cleanup), and the player explicitly disables touch aiming by forcing aim to facing direction. There is also no virtual joystick for movement/aiming, no touch-specific aim state, and settings/UI do not expose mobile control tuning.

## Evidence / Root Causes

### 1) No real mobile movement/aim joystick (binary buttons only)
- index.html defines only fixed buttons inside #touch-controls (left/right/jump/fire/...) and no joystick elements.
- styles/eclipse.css styles .tbtn buttons only; there is no joystick, dead-zone, knob, safe-area, or landscape/rotate handling.
- src/core/Input.js binds touch by selecting .tbtn elements and setting boolean 	ouchState[k] = true/false on 	ouchstart/touchend/touchcancel/mousedown/mouseup.
  - No pointerdown/move/up/cancel handlers.
  - No setPointerCapture.
  - No per-pointer ID tracking (cannot reliably support simultaneous left-thumb move + right-thumb aim + fire).
  - No movement axis/analog value; only left() / ight() booleans.

**Effect:** Movement feels limited/unresponsive on phones (no joystick), and multi-touch combinations are fragile.

### 2) Vertical gun aiming fails on touch because aiming is hard-forced to facing
- src/game/Player.js (update()): when usingTouch is true (input.isTouchDevice || callbacks.touchMode === "on"), code sets:
  - if (moveDir !== 0 && this.dodgeTimer <= 0) this.facing = moveDir;
  - 	his.aimAngle = this.facing > 0 ? 0 : Math.PI;
- The mouse-aim branch (which computes imAngle = atan2(worldMouseY-centerY, worldMouseX-centerX)) runs only for non-touch mode.
- Firing uses 	his.aimAngle for muzzle position and projectile direction (callbacks.onPlayerFire({ angle: this.aimAngle ... })).

**Effect:** On touch/mobile mode the gun cannot aim up/down/diagonally at all; it only shoots straight left/right.

### 3) Touch input lifecycle is incomplete (stuck/duplicate risk)
- Input.js button handlers prevent default and toggle booleans, but:
  - no global pointercancel/lostpointercapture safety net for joystick pointers,
  - no cleanup on visibility change/blur for 	ouchState (blur clears keyboard/mouse only),
  - 	ouchJust is cleared only in endFrame() (OK) but stuck 	ouchState=true can occur if end event is missed.
- Mouse events are also bound on the same buttons (mousedown/mouseup), which can create duplicate input behavior on some browsers.

**Effect:** Potential stuck controls after finger interruption/cancel; unreliable multi-touch.

### 4) Jump works through same action method, but touch triggering is not robust
- Player.js uses input.jumpJust() for jump buffer (same path for keyboard/touch). This is good.
- But jump is a DOM button touch event only; no robust pointer capture/cancel handling and no simultaneous-pointer design.

**Effect:** Jump may feel inconsistent on mobile despite shared gameplay function.

### 5) Mobile settings/UI are insufficient
- SaveSystem.defaultSettings() only stores: master/music/sfx/voice/muted/touchControls/screenShake/language.
- UIManager.openSettingsModal() only exposes those fields + fullscreen/test audio.
- Missing requested mobile controls settings: joystick sensitivity, aim sensitivity, button size, button opacity, left/right-handed layout, haptic feedback toggle, reset-to-default.
- updateTouchVisibility() only shows/hides static #touch-controls; no layout/opacity/size/handedness application.

**Effect:** Users cannot tune mobile controls; layout is not adaptable.

### 6) Responsive/mobile HUD/layout issues
- #touch-controls uses fixed rows of small buttons; on small phones controls crowd and can overlap gameplay/HUD.
- No safe-area inset handling (env(safe-area-inset-*)), no orientation/rotate guidance, no dynamic viewport sizing (100dvh) adjustments.
- Modal (.modal-card) is limited to 84vh and not optimized for very small phones; settings can become cramped.
- No control-opacity/size CSS variables.

**Effect:** Buttons can be hard to hit/mis-hit, UI can feel cramped/overlap on phones.

## Fix Plan (implemented in code)

1. Replace touch button wiring with a Pointer Events-based touch system supporting multiple active pointers (movement joystick, aim joystick, action buttons) with pointer capture/cancel/leave cleanup.
2. Add left virtual movement joystick (X axis drives existing left/right movement; dead zone + sensitivity) and right virtual aim joystick (angle + magnitude, dead zone + sensitivity) feeding new Input aim state.
3. Update Player to consume touch aim when aim joystick is active (while preserving keyboard/mouse aiming) and keep jump/dodge/fire/melee/EMP/interact/reload on shared gameplay actions.
4. Add mobile settings (sensitivity/size/opacity/handedness/haptics/reset) to SaveSystem + Settings UI + live application/persistence.
5. Rework touch HUD/CSS for safe areas, responsive sizing, handedness, and portrait rotate hint; keep desktop unchanged.
6. Run smoke/deep QA + mobile emulation browser tests and deploy to same GitHub repo.
