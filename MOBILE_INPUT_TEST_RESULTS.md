# MOBILE INPUT TEST RESULTS — PROJECT: ECLIPSE

**Date:** 2026-12-16  
**Tested build:** local workspace `D:\scifi game - Copy` (before commit)  
**Server:** local static server `scripts/serve.ps1 -Port 8080 -Root "D:\scifi game - Copy"`  
**Method:** automated smoke/deep QA + headless Edge CDP scripted pointer-event tests with touch emulation.

## 1) Automated regression checks

| Check | Command | Result |
|---|---|---|
| Smoke check | `node scripts/smoke_check.mjs` | PASS |
| Deep QA | `node scripts/deep_qa_test.mjs` | PASS (8/8) |

Smoke output: `SMOKE CHECK PASSED: 16 chapters, 10 prologue panels, 16 logs, 7 enemy types, 7 bosses, all atlas refs valid!`  
Deep QA output: `ALL 8 DEEP QA TESTS PASSED!`

## 2) Emulated touch gameplay tests (actual)

### A. Android-like landscape (844x390, touch on, mobile emulation)
- Boot: game loaded (`mode=menu`).
- Start flow: New Game -> intro/dialogue skipped to gameplay (`mode=playing`, chapter 1).
- Touch controls forced on: visible.

| Test | Observed | Result |
|---|---|---|
| Move right (virtual move joystick pointer drag) | `dx = +146.64` (`x: 110 -> 256.64`), `right=true`, `moveStick.active=true`; after pointerup `right=false`, `active=false` | PASS |
| Aim up-right diagonal (aim joystick) + fire | `aimAngle=-0.785rad (-45°)`, `hasTouchAim=true`, facing=1; projectile spawned `0->1`, `projAngle=-0.785`, `projVy=-692.96` | PASS |
| Jump button | before `y=516,onGround=true`; after `y=429.38, vy negative, onGround=false` | PASS |
| Simultaneous move + aim (multi-pointer) | `moveActive=true`, `aimActive=true`, aim `-90°` while moving (`dx +14.7`) | PASS (state) |

### B. iPhone-like portrait (390x844, touch on, mobile emulation)
| Test | Observed | Result |
|---|---|---|
| Move right | `dx = +152.69`, right active then cleared | PASS |
| Aim up-right diagonal + fire | `-45°`, projectile spawned and angle matched | PASS |
| Jump | airborne after press (`y 516 -> 429.76`) | PASS |
| Rotate hint | visible (`hidden=false`, `display:flex`) | PASS |
| Simultaneous move + aim | both active; fire spawn not observed in this timing-sensitive scripted sample | PARTIAL (input states pass / fire timing inconclusive) |

### C. Small Android portrait (360x800, touch on, mobile emulation)
| Test | Observed | Result |
|---|---|---|
| Move right | `dx = +146.68`, right active then cleared | PASS |
| Aim up-right diagonal + fire | `-45°`, projectile spawned and angle matched | PASS |
| Jump | airborne after press | PASS |
| Rotate hint | visible | PASS |
| Simultaneous move + aim | both active; fire spawn not observed in this timing-sensitive scripted sample | PARTIAL (input states pass / fire timing inconclusive) |

## 3) Settings/UI verification (emulated DOM)
Settings modal contained mobile controls fields:
- Joystick sensitivity (`s-jsens`): present
- Aim sensitivity (`s-asens`): present
- Button size (`s-bsize`): present
- Button opacity (`s-bop`): present
- Left-handed layout (`s-lefty`): present
- Haptic feedback (`s-haptics`): present
- Reset mobile controls (`s-reset-mobile`): present

Result: **PASS**.

## 4) Console/network notes
- No fatal runtime errors observed in the passing emulated runs.
- Repeated warning: `Blocked call to navigator.vibrate...` in headless/touch-emulation without a real user tap gesture. Expected in this environment; not a gameplay crash.
- No failed network requests observed in the emulated run.

## 5) Known gaps
- No physical Android/iOS device testing performed.
- No real-browser haptics/audio-gesture validation on phone hardware.
- No long manual mobile playthrough (full chapter/combat/boss traversal).
