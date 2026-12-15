# AUDIO ASSET AUDIT — PROJECT: ECLIPSE

**Date:** 2026-12-15  
**Source Audited:** `src/core/AudioEngine.js`, `src/data/story.js`, `src/core/i18n.js`, Windows OneCore TTS runtime (`Windows.Media.SpeechSynthesis`).

---

## 1. Current Audio Architecture Findings

| Subsystem | Current Implementation | Audit Finding | Fix / Upgrade Plan |
|---|---|---|---|
| **External `.wav`/`.mp3`/`.ogg` files on disk** | `0` audio files on disk (`externalAudioFiles: 0`) | **GAP:** All voices currently rely solely on browser `window.speechSynthesis`, which varies by OS/browser and often falls back to a single generic voice on headless/mobile browsers. | Generate a complete local `.wav` voice bank (`assets/audio/voices/*.wav`) via WinRT OneCore voices (`David`, `Mark`, `Zira`) + C# DSP age/emotion/AI-vocoder processing! |
| **Male vs Female Voice Verification** | `voiceProfiles` sets `gender: "male" / "female" / "ai"` | Logic maps `David/Mark` vs `Zira`, **EXCEPT** Voss (`baseHz: 132`) & Kael (`baseHz: 118`) and Architect (`pitch: 0.60`) share fallback voice if browser lacks multiple voices. | Pre-bake distinct `.wav` tracks per speaker: Kael (`David`), Darius (`Mark -10% + bass`), Voss (`Mark +4% + highpass`), Lena (`Zira -2%`), Architect (`Mark -16% + dual chorus/ring AI`). |
| **Music & Ambience Synth** | Web Audio dual-oscillator pad + LFO + feedback delay reverb (`11` music cues + `3` ambience tracks) | **WORKING & VERIFIED:** Smooth theme transitions, pause attenuation (`0.25x`), zero clipping. | Add Level 9–16 / Boss Phase / Cascade music & ambience bindings (`rift`, `citadel`, `harbinger`) cleanly preserving existing tracks. |
| **Combat & Environment SFX** | `23` procedural Web Audio SFX (`pistol`, `rifle`, `charge`, `blade`, `reload`, `emp`, `shield`, `scanner`, `hit`, `heavyImpact`, `playerHurt`, `enemyAttack`, `explosion`, `jump`, `land`, `dodge`, `footstep*`, `doorOpen/Close`, `pickup`, `interact`, `ui`, `bossTelegraph`, `bossDefeat`) | **WORKING:** Clean cooldown gating & voice-count cap (`maxVoices = 18`). | Preserve all SFX cues intact; ensure pause mutes SFX bursts cleanly. |
| **Dialogue Overlap & Sync** | `speechSynthesis.cancel()` on new speech & `setPaused(true)` | Currently has no centralized `CHARACTER_DIALOGUE_DATABASE.json` or `AUDIO_ASSET_MANIFEST.json` tracking file paths, speaker IDs, emotions, or clip durations. | Create `CHARACTER_DIALOGUE_DATABASE.json` & `AUDIO_ASSET_MANIFEST.json`; decode/cache WAV buffers in `AudioEngine` so active source stops immediately on skip/pause/next line! |

---

## 2. Audio Volume & Normalization Standards
- All generated `.wav` voice clips (`22.05 kHz` / `16-bit PCM` mono, compressed cleanly for fast browser decode) normalized to `-1.0 dBFS` peak ceiling (zero digital clipping) and trimmed of leading/trailing dead silence (`< 120 ms` lead-in) for snappy subtitle synchronization.
- Voice bus ducks background music slightly (`0.65x` gentle duck while a `.wav` voice line plays) and restores cleanly on completion/skip!
