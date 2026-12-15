# PROJECT: ECLIPSE

**The signal was never a warning. It was a lock.**

PROJECT: ECLIPSE is a browser-based 2D sci-fi action-adventure campaign built with HTML5 Canvas and vanilla JavaScript (ES modules). You play as **Kael Ryder**, a recon operative deployed to the silent research colony Nova-7, where a buried signal has awakened something ancient beneath the surface.

## Game Overview

- **Genre:** 2D side-scrolling action-adventure / shooter-platformer
- **Campaign:** 16 chapters across 4 story acts (Nova-7 surface, underground descent, Varyn ruins, Architect core)
- **Platform:** Desktop browser (keyboard + mouse). Touch controls are supported on touch devices (configurable in Settings).
- **Engine/Stack:** No game engine/framework dependency. Pure HTML, CSS, and JavaScript ES modules rendered on a 2D canvas.

## Story

In 2489, the remote colony Nova-7 detects a repeating prime-harmonic pulse beneath its bedrock. Dr. Elias Voss orders a resonance excavation. Hours later, Nova-7 goes dark. Recon operative Kael Ryder is sent in alone. The deeper he goes, the clearer the truth becomes: the signal is not a beacon. It is a lock.

## Main Features (Implemented)

- 16-chapter story campaign with chapter select (unlocked by progression/save).
- Cinematic prologue and multiple endings driven by in-game choices.
- Side-scrolling movement: run, jump, double-jump unlock, dodge, interact.
- Combat: melee, pistol, rifle, scattergun, shock blade, plasma launcher (progressive unlocks), EMP/charged shot support, weapon switching.
- 7 enemy types and 7 boss encounters (phase-based boss fights).
- Dialogue/subtitle system with character portraits and localized UI/story text (English/Hindi UI toggle).
- Voice/SFX/music systems (Web Audio synth music/SFX; dialogue voice playback via manifest audio clips with WebSpeech fallback where applicable).
- Collectibles and progression: health/energy cells, weapon pickups, keycards, medkits, energy packs, data logs/archive, upgrades, Eclipse Shards.
- Objectives, map, inventory/upgrades screen, pause/settings/controls screens.
- Save/load (localStorage) with save migration handling and settings persistence.
- Accessibility/gameplay options: master/music/SFX/voice volume, mute, screen shake, touch controls mode, language toggle, fullscreen.
- Local asset cleanup studio page (`ASSET_CLEANUP_STUDIO.html`) for development/asset work.

## Character

- **Kael Ryder (player):** Recon operative sent to investigate Nova-7.
- **Supporting story characters (dialogue/lore):** Dr. Lena Morrow, Commander Darius Vale, Dr. Elias Voss, and the Architect (antagonistic presence).

## Level / Chapter Overview (Actual Implemented Chapters)

1. CH 01 — Nova-7 Perimeter (Crash Site)
2. CH 02 — Command Sector Breach (Command Sector)
3. CH 03 — Research Labs (Research Division)
4. CH 04 — Power Grid Ruins (Power District)
5. CH 05 — Maintenance Shafts (Maintenance Grid)
6. CH 06 — Security Command (Security Hub)
7. CH 07 — The Descent Gate (Subterranean Gate)
8. CH 08 — Varyn Tunnels (Alien Tunnels)
9. CH 09 — The Breathing Ruins (Bio-Mechanical Ruins)
10. CH 10 — Abyssal Trench (Deep Ruins)
11. CH 11 — The Sealed Archive (Ancient Archive)
12. CH 12 — The Resonance Engine (Machine Depths)
13. CH 13 — The Warden's Sanctum (Ancient Vault)
14. CH 14 — The Fracture Spire (Architect's Approach)
15. CH 15 — The Core Threshold (Core Approach)
16. CH 16 — The Singularity Core (The Core)

## Controls

### PC (Keyboard/Mouse)
- **Move:** `A/D` or `Arrow Keys`
- **Jump:** `Space` / `W` / `Arrow Up`
- **Shoot:** `Mouse Left` / `J`
- **Aim (keyboard):** `Arrow Keys` / mouse cursor
- **Melee:** `F` / `K`
- **Dodge:** `Shift` / `L`
- **EMP / Charged action:** `E`
- **Interact:** `Enter`
- **Weapon switch:** `1-5` or mouse wheel / `Q`
- **Reload:** `R`
- **Pause:** `Esc`
- **Inventory/Upgrades:** `I` / `Tab`
- **Map:** `M`
- **Data Logs:** `C`
- **Fullscreen:** `F11` (or menu/settings button)

### Mobile / Touch
- On touch devices, on-screen touch controls can be enabled automatically or forced from Settings (`Touch Controls: Auto/On/Off`).
- Touch layout includes movement, jump, dodge, interact, fire, EMP/charge, and weapon switching (when available).

## Technology Stack

- **HTML5** (`index.html`) for structure/UI screens.
- **CSS** (`styles/eclipse.css`) for UI styling.
- **JavaScript ES Modules** (`src/`) for game logic.
- **Canvas 2D** rendering.
- **Web Audio API** for synthesized music/SFX and audio control.
- **SpeechSynthesis (WebSpeech)** fallback/notification speech support (browser-dependent).
- **localStorage** for save/settings persistence.
- **PowerShell local dev server** (`scripts/serve.ps1`) for local static serving + local asset-cleanup API endpoints used by the asset studio.
- **Node.js scripts** for QA checks (`scripts/smoke_check.mjs`, `scripts/deep_qa_test.mjs`).

## Installation / Local Development

### Prerequisites
- Windows PowerShell (for the included local server script) or any static file server.
- A modern desktop browser (Chrome/Edge recommended).
- Node.js (optional, for QA scripts).

### Run locally (recommended on Windows)
1. Clone/download the repository.
2. From the project folder, run:
   ```bat
   PLAY_ECLIPSE.bat
   ```
   This starts a local server and opens the game at `http://127.0.0.1:8080/`.

### Run manually (PowerShell)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/serve.ps1 -Port 8080 -Root "."
```
Then open `http://127.0.0.1:8080/`.

### Important note
Do not open `index.html` directly via `file://` for normal play. The game loads ES modules and JSON/assets via `fetch()`, which requires an HTTP server.

## Build Instructions

This project has **no compile/build step** (no bundler, no transpile). The source in `src/` is the runtime source.

"Build"/verification commands used for this project:
```bash
node scripts/smoke_check.mjs
node scripts/deep_qa_test.mjs
```

## Deployment / Play Instructions

### GitHub Pages (static hosting)
This project is static-site compatible (HTML/CSS/JS/assets) when served over HTTP.

A GitHub Actions workflow is included at `.github/workflows/deploy-pages.yml` to deploy the repository root to GitHub Pages on pushes to `main` (or manual dispatch).

If GitHub Pages is enabled for this repository (Settings -> Pages -> Source: GitHub Actions), the expected URL is:
`https://babulal2007.github.io/PROJECT--ECLIPSE/`

### Controls before publishing
- Verify the deployed site loads `index.html`, `styles/eclipse.css`, `src/main.js`, and assets without 404/CORS errors.
- Verify audio starts only after a user gesture (browser policy).

## Project Structure (Key Files)

- `index.html` — game shell and UI screens.
- `styles/eclipse.css` — visual styling.
- `src/main.js` — main game loop/state orchestration.
- `src/core/` — input, audio, save, i18n, asset loading.
- `src/game/` — player, enemies, bosses, world rendering, combat/VFX, physics.
- `src/data/` — chapter/story/dialogue data.
- `src/ui/` — UI manager.
- `assets/` — runtime images/audio/atlas used by the game.
- `scripts/` — local server and QA scripts.

## Credits / Attribution

- Game project: PROJECT: ECLIPSE (this repository).
- Runtime code and design/content in this repository are part of the project source unless otherwise noted.
- Some repository folders may contain development/reference materials; runtime game assets are served from `assets/`.
- No third-party license was added automatically. Before adding a `LICENSE`, the repository owner should confirm the intended license and asset redistribution rights.

## Known Limitations

- Browser audio (especially speech synthesis voices) varies by OS/browser/device; voice availability and quality are environment-dependent.
- This is a static canvas game with large image/audio assets; first load time depends on connection/device.
- Automated browser E2E QA in this workspace is limited by local Node/WebSocket tooling constraints for some scripts; smoke/deep QA scripts and a headless browser boot smoke were used for validation (see launch report).
- GitHub Pages deployment requires repository Pages/Actions permissions to be enabled by the repository owner.

## Development / QA Notes

Useful local checks:
```bash
node scripts/smoke_check.mjs
node scripts/deep_qa_test.mjs
```

For local asset cleanup tooling, use the PowerShell server (`scripts/serve.ps1`) because it exposes the local `/api/cleanup/*` endpoints used by `ASSET_CLEANUP_STUDIO.html`.
