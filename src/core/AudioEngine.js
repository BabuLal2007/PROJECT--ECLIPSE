/**
 * Audio & Voice Architecture Manifest for PROJECT: ECLIPSE.
 * Implements a lush Web Audio cinematic synthesizer (detuned warm pads, LFO lowpass
 * sweep, feedback echo reverb, subtle sub-bass, and combat pulse) plus Web Speech API
 * English & Hindi voice synthesis synced with subtitles.
 */
export const AUDIO_MANIFEST = {
  externalAudioFiles: 56,
  voiceManifestPath: "AUDIO_ASSET_MANIFEST.json",
  music: {
    menu:       { tempo: 64,  rootHz: 55.0,  chord: [1, 1.189, 1.498, 1.782], padHz: 110.0, lfoHz: 0.12, pulse: false, label: "Main Menu — Eclipse Lock" },
    intro:      { tempo: 58,  rootHz: 61.7,  chord: [1, 1.250, 1.498, 1.875], padHz: 123.5, lfoHz: 0.10, pulse: false, label: "Prologue & Cinematics" },
    nova7:      { tempo: 72,  rootHz: 65.4,  chord: [1, 1.189, 1.498, 1.782], padHz: 130.8, lfoHz: 0.14, pulse: false, label: "Normal Exploration — Nova-7" },
    varyn:      { tempo: 78,  rootHz: 73.4,  chord: [1, 1.189, 1.498, 1.682], padHz: 146.8, lfoHz: 0.18, pulse: false, label: "Varyn Subterranean Resonance" },
    danger:     { tempo: 92,  rootHz: 58.3,  chord: [1, 1.059, 1.414, 1.782], padHz: 116.5, lfoHz: 0.28, pulse: true,  label: "Dangerous Sector / Collapse" },
    combat:     { tempo: 112, rootHz: 65.4,  chord: [1, 1.189, 1.498, 1.782], padHz: 130.8, lfoHz: 0.35, pulse: true,  label: "Active Enemy Engagement" },
    miniboss:   { tempo: 118, rootHz: 61.7,  chord: [1, 1.189, 1.414, 1.682], padHz: 123.5, lfoHz: 0.42, pulse: true,  label: "Heavy Encounter" },
    boss:       { tempo: 126, rootHz: 55.0,  chord: [1, 1.059, 1.498, 1.682], padHz: 110.0, lfoHz: 0.55, pulse: true,  label: "Major Boss Confrontation" },
    victory:    { tempo: 68,  rootHz: 82.4,  chord: [1, 1.250, 1.498, 1.875], padHz: 164.8, lfoHz: 0.12, pulse: false, label: "Victory / Epilogue" },
    defeat:     { tempo: 50,  rootHz: 49.0,  chord: [1, 1.122, 1.189, 1.498], padHz: 98.0,  lfoHz: 0.08, pulse: false, label: "Signal Lost / Game Over" },
    transition: { tempo: 84,  rootHz: 73.4,  chord: [1, 1.250, 1.498, 2.000], padHz: 146.8, lfoHz: 0.16, pulse: false, label: "Chapter Transition" }
  },
  voiceProfiles: {
    kael:      { name: "Kael Ryder",            style: "Mature, controlled male", baseHz: 118, pitch: 0.86, rate: 0.98, gender: "male" },
    lena:      { name: "Dr. Lena Morrow",       style: "Intelligent, natural female", baseHz: 218, pitch: 1.20, rate: 1.02, gender: "female" },
    darius:    { name: "Commander Darius Vale", style: "Authoritative, deep male", baseHz: 94,  pitch: 0.72, rate: 0.90, gender: "male" },
    voss:      { name: "Dr. Elias Voss",        style: "Calm, persuasive male", baseHz: 132, pitch: 0.95, rate: 0.94, gender: "male" },
    architect: { name: "The Architect",         style: "Synthetic, layered AI", baseHz: 164, pitch: 0.60, rate: 0.85, gender: "ai" }
  }
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.musicReverbIn = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.voiceGain = null;
    this.volumes = { master: 0.75, music: 0.45, sfx: 0.75, voice: 0.75, muted: false };
    this.language = "en";
    this.cooldowns = new Map();
    this.activeVoices = 0;
    this.maxVoices = 18;
    this.currentTrack = null;
    this.paused = false;
    this._musicTimer = null;
    this._padStopFn = null;
    this._stepIdx = 0;
    this._ambienceNode = null;
    this._ambienceFilter = null;
    this._currentAmbience = null;
    this._activeVoiceSource = null;
    this._voiceClips = new Map();
    this._voiceBufferCache = new Map();
    this._voiceManifestLoaded = false;
    this._speechSeq = 0;
    this.lastPlayedEvents = [];
  }

  async _ensureVoiceManifest() {
    if (this._voiceManifestLoaded) return;
    this._voiceManifestLoaded = true;
    try {
      const res = await fetch(AUDIO_MANIFEST.voiceManifestPath);
      if (res.ok) {
        const data = await res.json();
        for (const c of (data.clips || [])) {
          this._voiceClips.set(c.id, c);
        }
      }
    } catch {}
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();

      // Lush warm sci-fi hall delay/reverb bus for music
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.42;
      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 1150;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.48;

      this.musicReverbIn = this.ctx.createGain();
      this.musicReverbIn.connect(this.musicGain);
      this.musicReverbIn.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(fb);
      fb.connect(delay);
      wetFilter.connect(wetGain);
      wetGain.connect(this.musicGain);

      this.musicGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack && !this._padStopFn) {
      const t = this.currentTrack;
      this.currentTrack = null;
      this.setMusic(t);
    }
    this._ensureVoiceManifest();
    return Boolean(this.ctx);
  }

  setLanguage(lang) {
    this.language = lang === "hi" ? "hi" : "en";
  }

  setPaused(isPaused) {
    this.paused = isPaused;
    if (!this.ctx) return;
    const targetMusic = isPaused ? this.volumes.music * 0.25 : this.volumes.music;
    const targetAmb = isPaused ? 0.02 : this.volumes.music * 0.24;
    this.musicGain.gain.setTargetAtTime(targetMusic, this.ctx.currentTime, 0.18);
    this.ambienceGain.gain.setTargetAtTime(targetAmb, this.ctx.currentTime, 0.18);
    if (isPaused) this.stopSpeech();
  }

  setVolumes(vols) {
    Object.assign(this.volumes, vols);
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const m = this.volumes.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(m, this.ctx.currentTime, 0.04);
    const mus = this.paused ? this.volumes.music * 0.25 : this.volumes.music;
    this.musicGain.gain.setTargetAtTime(mus, this.ctx.currentTime, 0.08);
    this.ambienceGain.gain.setTargetAtTime(this.paused ? 0.02 : this.volumes.music * 0.24, this.ctx.currentTime, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, this.ctx.currentTime, 0.04);
    this.voiceGain.gain.setTargetAtTime(this.volumes.voice, this.ctx.currentTime, 0.04);
  }

  _record(ev) {
    this.lastPlayedEvents.push(ev);
    if (this.lastPlayedEvents.length > 30) this.lastPlayedEvents.shift();
  }

  _canPlay(key, minIntervalMs = 50) {
    if (!this.ctx || this.volumes.muted || this.activeVoices >= this.maxVoices) return false;
    const now = performance.now();
    const last = this.cooldowns.get(key) || 0;
    if (now - last < minIntervalMs) return false;
    this.cooldowns.set(key, now);
    return true;
  }

  _tone(freq, endFreq, dur, type, gainVal, destNode, attack = 0.012) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(gainVal, t + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    osc.connect(g);
    g.connect(destNode);
    this.activeVoices++;
    osc.onended = () => { this.activeVoices = Math.max(0, this.activeVoices - 1); };
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  _noiseBurst(dur, filterFreq, gainVal, destNode) {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = filterFreq;
    flt.Q.value = 1.2;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(destNode);
    src.start(t);
  }

  setAmbience(regionKey) {
    if (this._currentAmbience === regionKey) return;
    this._currentAmbience = regionKey;
    if (!this.ctx) return;
    if (!this._ambienceNode) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.025 * white) / 1.025;
        ch[i] = last * 2.5;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = this.ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.value = 260;
      src.connect(flt);
      flt.connect(this.ambienceGain);
      src.start();
      this._ambienceNode = src;
      this._ambienceFilter = flt;
    }
    const freqMap = { nova7: 300, varyn: 170, core: 130, menu: 200 };
    this._ambienceFilter.frequency.setTargetAtTime(freqMap[regionKey] || 220, this.ctx.currentTime, 0.45);
    this._record(`ambience:${regionKey}`);
  }

  playSfx(name) {
    this._record(`sfx:${name}`);
    if (!this._canPlay(name, name.startsWith("footstep") ? 200 : 40)) return;
    switch (name) {
      case "pistol":
        this._tone(680, 170, 0.11, "triangle", 0.25, this.sfxGain);
        this._tone(240, 80, 0.09, "sawtooth", 0.14, this.sfxGain);
        break;
      case "rifle":
        this._tone(520, 120, 0.14, "sawtooth", 0.22, this.sfxGain);
        this._tone(960, 280, 0.08, "square", 0.10, this.sfxGain);
        break;
      case "charge":
        this._tone(180, 740, 0.24, "sine", 0.18, this.sfxGain);
        break;
      case "blade":
        this._tone(320, 860, 0.13, "sawtooth", 0.17, this.sfxGain);
        this._noiseBurst(0.14, 1600, 0.12, this.sfxGain);
        break;
      case "reload":
        this._tone(420, 620, 0.07, "square", 0.12, this.sfxGain);
        break;
      case "emp":
        this._tone(260, 46, 0.48, "sine", 0.35, this.sfxGain);
        this._tone(1200, 160, 0.36, "sawtooth", 0.16, this.sfxGain);
        break;
      case "shield":
        this._tone(280, 440, 0.18, "sine", 0.17, this.sfxGain);
        break;
      case "scanner":
        this._tone(880, 1320, 0.18, "sine", 0.14, this.sfxGain);
        break;
      case "hit":
        this._tone(210, 75, 0.09, "square", 0.15, this.sfxGain);
        break;
      case "heavyImpact":
        this._tone(110, 38, 0.28, "triangle", 0.28, this.sfxGain);
        this._noiseBurst(0.18, 420, 0.2, this.sfxGain);
        break;
      case "playerHurt":
        this._tone(150, 58, 0.24, "sawtooth", 0.28, this.sfxGain);
        break;
      case "enemyAttack":
        this._tone(360, 180, 0.12, "sawtooth", 0.14, this.sfxGain);
        break;
      case "explosion":
        this._tone(130, 30, 0.46, "sawtooth", 0.32, this.sfxGain);
        this._noiseBurst(0.42, 320, 0.26, this.sfxGain);
        break;
      case "jump":
        this._tone(190, 340, 0.11, "sine", 0.12, this.sfxGain);
        break;
      case "land":
        this._tone(105, 52, 0.09, "triangle", 0.14, this.sfxGain);
        break;
      case "dodge":
        this._noiseBurst(0.15, 950, 0.14, this.sfxGain);
        this._tone(260, 140, 0.12, "sine", 0.10, this.sfxGain);
        break;
      case "footstep":
      case "footstep_metal":
        this._tone(110, 62, 0.05, "triangle", 0.07, this.sfxGain);
        break;
      case "footstep_stone":
        this._tone(78, 44, 0.06, "sine", 0.08, this.sfxGain);
        this._noiseBurst(0.04, 480, 0.04, this.sfxGain);
        break;
      case "doorOpen":
        this._tone(140, 260, 0.28, "triangle", 0.16, this.sfxGain);
        break;
      case "doorClose":
        this._tone(240, 110, 0.22, "triangle", 0.16, this.sfxGain);
        break;
      case "pickup":
        this._tone(520, 880, 0.15, "sine", 0.18, this.sfxGain);
        break;
      case "interact":
        this._tone(440, 660, 0.11, "sine", 0.15, this.sfxGain);
        break;
      case "ui":
        this._tone(640, 760, 0.05, "sine", 0.10, this.sfxGain);
        break;
      case "bossTelegraph":
        this._tone(170, 540, 0.35, "sawtooth", 0.24, this.sfxGain);
        break;
      case "bossDefeat":
        this._tone(140, 34, 0.85, "sawtooth", 0.32, this.sfxGain);
        this._tone(220, 440, 0.70, "sine", 0.20, this.sfxGain);
        break;
    }
  }

  playVoiceCue(charId) {
    if (!this._canPlay(`voice_${charId}`, 180)) return;
    const p = AUDIO_MANIFEST.voiceProfiles[charId] || AUDIO_MANIFEST.voiceProfiles.kael;
    this._tone(p.baseHz, p.baseHz * 1.12, 0.09, charId === "architect" ? "sawtooth" : "sine", 0.10, this.voiceGain);
    if (charId === "architect") {
      this._tone(p.baseHz * 1.5, p.baseHz * 1.48, 0.14, "triangle", 0.07, this.voiceGain);
    }
  }

  speakDialogue(charId, text, lineId = null) {
    this._record(`voice:${charId}${lineId ? `:${lineId}` : ""}`);
    this.playVoiceCue(charId);
    const seq = ++this._speechSeq;
    this.stopSpeech(false);
    if (this.volumes.muted || this.volumes.voice <= 0.02 || this.volumes.master <= 0.02) return;

    // Prefer studio pre-rendered male/female/AI WAV clips for English dialogue
    if (this.language === "en" && lineId && this.ctx) {
      this._playVoiceWav(lineId, seq).then((played) => {
        if (!played && seq === this._speechSeq) this._speakWebSpeech(charId, text);
      });
      return;
    }
    this._speakWebSpeech(charId, text);
  }

  async _playVoiceWav(lineId, seq) {
    try {
      await this._ensureVoiceManifest();
      if (seq !== this._speechSeq || !this.ctx || this.volumes.muted) return true;
      const clip = this._voiceClips.get(lineId);
      const url = clip?.src || `assets/audio/voices/${lineId}.wav`;
      let audioBuf = this._voiceBufferCache.get(lineId);
      if (!audioBuf) {
        const res = await fetch(url);
        if (!res.ok) return false;
        const ab = await res.arrayBuffer();
        audioBuf = await this.ctx.decodeAudioData(ab);
        this._voiceBufferCache.set(lineId, audioBuf);
      }
      if (seq !== this._speechSeq || !this.ctx || this.volumes.muted || this.paused) return true;
      const src = this.ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(this.voiceGain);
      this._activeVoiceSource = src;
      this._record(`wav:${lineId}`);
      // Gentle music duck while character speaks
      this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.58, this.ctx.currentTime, 0.08);
      src.onended = () => {
        if (this._activeVoiceSource === src) {
          this._activeVoiceSource = null;
          if (this.ctx && !this.paused) {
            this.musicGain.gain.setTargetAtTime(this.volumes.music, this.ctx.currentTime, 0.16);
          }
        }
      };
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  _speakWebSpeech(charId, text) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleanText = String(text || "").replace(/\[[^\]]+\]/g, "").trim();
      const utt = new SpeechSynthesisUtterance(cleanText);
      const profile = AUDIO_MANIFEST.voiceProfiles[charId] || AUDIO_MANIFEST.voiceProfiles.kael;
      utt.lang = this.language === "hi" ? "hi-IN" : "en-US";
      utt.pitch = profile.pitch;
      utt.rate = profile.rate;
      utt.volume = Math.max(0, Math.min(1, this.volumes.voice * this.volumes.master));
      const voices = window.speechSynthesis.getVoices() || [];
      if (this.language === "hi") {
        const hiVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("hi"));
        if (hiVoice) utt.voice = hiVoice;
      } else {
        const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
        if (enVoices.length > 0) {
          if (profile.gender === "female") {
            utt.voice = enVoices.find((v) => /zira|samantha|victoria|female|google us/i.test(v.name)) || enVoices[0];
          } else if (charId === "darius" || charId === "voss" || charId === "architect") {
            utt.voice = enVoices.find((v) => /mark|daniel|david|male/i.test(v.name)) || enVoices[0];
          } else {
            utt.voice = enVoices.find((v) => /david|mark|daniel|male/i.test(v.name)) || enVoices[0];
          }
        }
      }
      window.speechSynthesis.speak(utt);
    } catch {}
  }

  stopSpeech(bumpSeq = true) {
    if (bumpSeq) this._speechSeq++;
    if (this._activeVoiceSource) {
      try { this._activeVoiceSource.stop(); } catch {}
      this._activeVoiceSource = null;
      if (this.ctx && !this.paused) {
        this.musicGain.gain.setTargetAtTime(this.volumes.music, this.ctx.currentTime, 0.12);
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  _startPad(spec) {
    if (this._padStopFn) { this._padStopFn(); this._padStopFn = null; }
    if (!this.ctx || !this.musicReverbIn) return;
    const t = this.ctx.currentTime;
    const padBus = this.ctx.createGain();
    padBus.gain.setValueAtTime(0.001, t);
    padBus.gain.linearRampToValueAtTime(0.14, t + 1.2);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    filter.Q.value = 1.6;

    // LFO gently sweeps pad filter cutoff for organic sci-fi atmosphere
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = spec.lfoHz;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(t);

    const oscs = [];
    // Sub root + detuned warm fifth pad
    for (const [hz, type, detune] of [
      [spec.rootHz, "sine", 0],
      [spec.padHz, "sawtooth", -7],
      [spec.padHz, "sawtooth", 7],
      [spec.padHz * 1.498, "triangle", 3]
    ]) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.detune.value = detune;
      o.connect(filter);
      o.start(t);
      oscs.push(o);
    }
    filter.connect(padBus);
    padBus.connect(this.musicReverbIn);

    this._padStopFn = () => {
      try {
        const stopAt = this.ctx.currentTime + 0.5;
        padBus.gain.setTargetAtTime(0.0005, this.ctx.currentTime, 0.12);
        for (const o of oscs) o.stop(stopAt);
        lfo.stop(stopAt);
      } catch {}
    };
  }

  setMusic(trackKey) {
    if (this.currentTrack === trackKey) return;
    this.currentTrack = trackKey;
    this._record(`music:${trackKey || "none"}`);
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    if (this._padStopFn) { this._padStopFn(); this._padStopFn = null; }
    if (!trackKey) return;

    const spec = AUDIO_MANIFEST.music[trackKey] || AUDIO_MANIFEST.music.nova7;
    if (this.ctx) {
      this._startPad(spec);
    }

    const stepMs = Math.round((60 / spec.tempo) * 500);
    this._musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.volumes.muted || this.paused) return;
      if (this.activeVoices >= this.maxVoices - 3) return;
      const step = this._stepIdx++;

      // Warm slow ambient shimmer notes routed through feedback echo reverb
      if (step % 2 === 0) {
        const idx = (step / 2 + Math.floor(step / 8)) % spec.chord.length;
        const hz = spec.padHz * 2 * spec.chord[idx];
        this._tone(hz, hz, 1.35, "sine", 0.045, this.musicReverbIn, 0.16);
      }

      // Soft cinematic sub-pulse kick in danger / combat / boss tracks
      if (spec.pulse && step % 2 === 0) {
        this._tone(spec.rootHz * 1.4, spec.rootHz * 0.7, 0.22, "sine", 0.14, this.musicGain, 0.008);
      }
      if (spec.pulse && step % 4 === 2) {
        const fifth = spec.padHz * spec.chord[2];
        this._tone(fifth, fifth * 0.995, 0.38, "triangle", 0.055, this.musicReverbIn, 0.03);
      }
    }, stepMs);
  }

  runAudioTest() {
    this.unlock();
    this.playSfx("ui");
    setTimeout(() => this.playSfx("rifle"), 180);
    setTimeout(() => this.playSfx("emp"), 420);
    const phrase = this.language === "hi"
      ? "प्रोजेक्ट एक्लिप्स ऑडियो और वॉइस सिस्टम तैयार है।"
      : "Project Eclipse telemetry and audio systems nominal.";
    setTimeout(() => this.speakDialogue("kael", phrase, "sys_test_en"), 720);
  }
}
