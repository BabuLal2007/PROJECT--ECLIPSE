# CHARACTER VOICE BIBLE — PROJECT: ECLIPSE

**Document Purpose:** Defines official voice casting, gender/age accuracy, vocal timbre, DSP tuning, emotional direction presets, and bilingual synthesis rules for every speaking character across Chapters 1–16.

---

## 1. Strict Casting Rules Enforced
1. **Male characters -> Verified Male Voices (`Microsoft David`, `Microsoft Mark`).**
2. **Female characters -> Verified Female Voice (`Microsoft Zira`).**
3. **Age Accuracy:** Vocal pitch, resonance EQ, and speaking cadence match documented character maturity—never child-like on adults or overly elderly on a 29-year-old protagonist.
4. **Unique Vocal Identities:** Every character receives a distinct base voice + SSML prosody + C# DSP formant/filter signature so no two male characters sound identical.

---

## 2. Character Voice Casting & Profiles

| Character | Gender | Age Spec | Base Engine Voice | Pitch / Speed & DSP Identity | Emotional Presets (`expr`) |
|---|---|---|---|---|---|
| **Kael Ryder** (Protagonist) | Male | **29** (Young Adult Recon Specialist) | `Microsoft David` (`en-US`) | SSML pitch `+2%` (clean crisp 29yo timbre), rate `1.00`, mild presence boost (`2.8 kHz`) | `neutral`: steady controlled; `talk`: alert tactical; `intense`: firm determined (`+4%` pitch, `1.05` rate); `concerned`: urgent tense |
| **Dr. Lena Morrow** (Lead Scientist) | Female | **Adult** *(exact age undocumented; established mature PhD lead)* | `Microsoft Zira` (`en-US`) | SSML pitch `-2%` (warm intelligent adult clarity), rate `0.98`, gentle clarity filter | `neutral`: thoughtful; `talk`: analytical bright; `concerned`: breathless urgent (`+4%` pitch, `1.05` rate); `intense`: pleading passionate |
| **Commander Darius Vale** (Security Commander) | Male | **Senior Adult** *(veteran military officer; exact age undocumented)* | `Microsoft Mark` (`en-US`) | SSML pitch `-10%` (deep authoritative chest baritone), rate `0.91`, low-shelf warmth (`+4 dB @ 180 Hz`) | `neutral`: stoic weathered; `talk`: brisk command; `intense`: booming urgency (`1.02` rate); `concerned`: raspy sacrifice cadence (`0.86` rate) |
| **Dr. Elias Voss** (Colony Director / Antagonist) | Male | **Mature Adult** *(senior project director; exact age undocumented)* | `Microsoft David` (`en-US`) with formant shift + telephone/radio polish OR `Microsoft Mark` (`+3%` pitch) | Distinct from Kael & Darius: `Microsoft Mark` at `+4%` pitch, rate `0.94`, cold band-limited analytical crispness (`highpass 160 Hz`) | `neutral`: cool clinical; `talk`: smooth persuasive; `intense`: sharp arrogant (`+6%` pitch); `concerned`: tense strained defense |
| **The Architect** (Varyn AI) | Non-Human AI | **Ancient / Ageless Artificial Intelligence** | Dual-layer (`Microsoft Mark` deep `-16%` + subtle metallic ring/chorus echo in C# DSP!) | Multi-harmonic ancient cybernetic resonance: 22 ms shimmer chorus + 55 Hz ring modulation (`wet 22%`) + short hall tail | `neutral`: calm omniscient cadence (`0.88` rate); `talk`: resonant decree; `intense`: warning overdrive; `concerned`: heavy solemnity |

---

## 3. Emotion & Localization Sync Specification
- **English Mode (`en`):** Plays pre-rendered studio `.wav` dialogue clips from `assets/audio/voices/<line_id>.wav` via Web Audio `AudioBufferSourceNode` (`voiceGain -> masterGain`), guaranteeing zero latency overlap, exact gender/age accuracy on all desktop & mobile browsers, and exact subtitle duration telemetry.
- **Hindi Mode (`hi`):** Uses localized `DIALOGUES_HI` subtitles synchronized with Web Speech API (`hi-IN`) + matching character pitch/rate profiles AND authentic character vocal chime cue (`playVoiceCue`).
- **Interruption / Non-Overlap Rule:** Starting any new dialogue line, closing dialogue (`[SPACE]` / `[X]`), pausing gameplay, or changing chapters immediately stops active voice playback cleanly before dispatching the next line.
