/**
 * audio_engine.js — Procedural Multi-Biome Web Audio BGM & Tactile SFX Engine
 * Zero external audio files. Generates 7 original looping BGM arrangements + boss variation
 * and 24+ tactile sound effects with mobile first-touch unlock and smooth crossfade.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "lumina_audio_prefs_v1";

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  class LuminaAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bgmBus = null;
      this.sfxBus = null;
      this.currentTrack = null;
      this.loopTimer = null;
      this.step = 0;
      this.unlocked = false;

      let saved = {};
      try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      } catch (e) {}

      this.bgmVol = typeof saved.bgmVol === "number" ? saved.bgmVol : 0.45;
      this.sfxVol = typeof saved.sfxVol === "number" ? saved.sfxVol : 0.72;
      this.muted = !!saved.muted;
    }

    savePrefs() {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ bgmVol: this.bgmVol, sfxVol: this.sfxVol, muted: this.muted })
        );
      } catch (e) {}
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.bgmBus = this.ctx.createGain();
        this.sfxBus = this.ctx.createGain();
        this.bgmBus.connect(this.master);
        this.sfxBus.connect(this.master);
        this.master.connect(this.ctx.destination);
        this.applyVolumes();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      return true;
    }

    unlockOnGesture() {
      const handler = () => {
        if (this.ensureContext()) {
          if (this.currentTrack && !this.loopTimer) {
            this.startLoop(this.currentTrack);
          }
          window.removeEventListener("pointerdown", handler);
          window.removeEventListener("keydown", handler);
          window.removeEventListener("touchstart", handler);
        }
      };
      window.addEventListener("pointerdown", handler, { passive: true });
      window.addEventListener("touchstart", handler, { passive: true });
      window.addEventListener("keydown", handler, { passive: true });
    }

    applyVolumes() {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.04);
      this.bgmBus.gain.setTargetAtTime(this.bgmVol * 0.52, t, 0.06);
      this.sfxBus.gain.setTargetAtTime(this.sfxVol * 0.78, t, 0.03);
    }

    setBgmVol(v) {
      this.bgmVol = Math.max(0, Math.min(1, v));
      this.applyVolumes();
      this.savePrefs();
    }

    setSfxVol(v) {
      this.sfxVol = Math.max(0, Math.min(1, v));
      this.applyVolumes();
      this.savePrefs();
    }

    toggleMute() {
      this.muted = !this.muted;
      this.applyVolumes();
      this.savePrefs();
      return this.muted;
    }

    // --- Synthesis Primitives ---
    tone(bus, freq, type, startTime, dur, gainPeak, attack = 0.01, filterHz = 3600) {
      if (!this.ctx || !freq || freq <= 0) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const flt = this.ctx.createBiquadFilter();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      flt.type = "lowpass";
      flt.frequency.setValueAtTime(filterHz, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(gainPeak, startTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(flt);
      flt.connect(gain);
      gain.connect(bus);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
    }

    noise(bus, startTime, dur, gainPeak, hp = 800, lp = 4500) {
      if (!this.ctx) return;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f1 = this.ctx.createBiquadFilter();
      f1.type = "highpass";
      f1.frequency.setValueAtTime(hp, startTime);
      const f2 = this.ctx.createBiquadFilter();
      f2.type = "lowpass";
      f2.frequency.setValueAtTime(lp, startTime);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainPeak, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      src.connect(f1);
      f1.connect(f2);
      f2.connect(g);
      g.connect(bus);
      src.start(startTime);
    }

    // --- Track Definitions ---
    getTrackConfig(id) {
      const tracks = {
        // Music-box dreamy celestial title theme
        title: {
          bpm: 88,
          leadType: "sine",
          leadFilter: 3200,
          bassType: "triangle",
          padChord: [57, 64, 69, 72],
          lead: [72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 74, 76, 0, 72, 0, 69, 0, 72, 76, 79, 0, 84, 81, 79, 0, 76, 74, 72, 0, 0, 0],
          bass: [45, 0, 0, 52, 45, 0, 50, 0, 41, 0, 0, 48, 43, 0, 48, 0, 45, 0, 0, 52, 48, 0, 53, 0, 43, 0, 47, 0, 45, 0, 0, 0],
          perc: false,
        },
        // Cove: Marimba & coastal breeze pentatonic
        cove: {
          bpm: 102,
          leadType: "triangle",
          leadFilter: 2600,
          bassType: "sine",
          padChord: [60, 67, 72],
          lead: [72, 76, 79, 0, 84, 79, 76, 0, 74, 76, 79, 81, 79, 0, 72, 0, 69, 72, 76, 0, 79, 76, 74, 72, 74, 0, 76, 72, 72, 0, 0, 0],
          bass: [48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 50, 0, 48, 0, 0, 0],
          perc: "soft",
        },
        // Forest: Woodwind flute & plucked spore harp
        forest: {
          bpm: 94,
          leadType: "sine",
          leadFilter: 2200,
          bassType: "triangle",
          padChord: [55, 62, 67, 71],
          lead: [71, 0, 74, 78, 79, 0, 78, 74, 72, 0, 71, 69, 67, 0, 71, 0, 74, 0, 78, 81, 79, 0, 76, 74, 72, 71, 69, 0, 67, 0, 0, 0],
          bass: [43, 0, 50, 0, 43, 0, 50, 0, 48, 0, 55, 0, 43, 0, 50, 0, 45, 0, 52, 0, 47, 0, 54, 0, 48, 0, 50, 0, 43, 0, 0, 0],
          perc: "wood",
        },
        // Oasis: Hijaz / desert plucked lute + hand drum
        oasis: {
          bpm: 108,
          leadType: "sawtooth",
          leadFilter: 1700,
          bassType: "triangle",
          padChord: [50, 57, 62],
          lead: [69, 70, 73, 74, 77, 76, 74, 0, 73, 74, 76, 73, 70, 69, 0, 0, 74, 76, 77, 79, 77, 76, 74, 73, 70, 73, 74, 70, 69, 0, 0, 0],
          bass: [38, 0, 45, 0, 38, 0, 45, 38, 41, 0, 45, 0, 38, 0, 45, 0, 43, 0, 46, 0, 38, 0, 45, 0, 40, 0, 43, 0, 38, 0, 0, 0],
          perc: "tabla",
        },
        // Kiln: Deep taiko pulse + molten brass synth
        kiln: {
          bpm: 112,
          leadType: "sawtooth",
          leadFilter: 1450,
          bassType: "sawtooth",
          padChord: [45, 52, 57],
          lead: [64, 0, 67, 69, 72, 0, 71, 69, 64, 0, 67, 64, 62, 0, 60, 0, 64, 67, 69, 72, 76, 0, 74, 72, 71, 69, 67, 64, 64, 0, 0, 0],
          bass: [33, 33, 0, 40, 33, 33, 0, 40, 36, 36, 0, 43, 38, 0, 40, 0, 33, 33, 0, 40, 41, 41, 0, 48, 40, 0, 38, 0, 33, 0, 0, 0],
          perc: "taiko",
        },
        // Glacier: Glass wind-chimes & crystalline shimmer
        glacier: {
          bpm: 84,
          leadType: "sine",
          leadFilter: 4400,
          bassType: "sine",
          padChord: [62, 69, 74, 78],
          lead: [81, 0, 86, 0, 88, 86, 81, 0, 79, 0, 81, 86, 90, 0, 86, 0, 83, 0, 86, 90, 93, 0, 90, 86, 81, 0, 79, 78, 74, 0, 0, 0],
          bass: [50, 0, 0, 57, 50, 0, 0, 57, 47, 0, 0, 54, 50, 0, 0, 57, 45, 0, 0, 52, 43, 0, 0, 50, 45, 0, 52, 0, 50, 0, 0, 0],
          perc: "chime",
        },
        // Spire: Clockwork celesta & heroic strings
        spire: {
          bpm: 116,
          leadType: "triangle",
          leadFilter: 3400,
          bassType: "sawtooth",
          padChord: [48, 55, 60, 63],
          lead: [72, 75, 79, 0, 84, 79, 75, 74, 72, 75, 79, 80, 79, 0, 74, 0, 75, 79, 84, 0, 87, 84, 80, 79, 77, 75, 74, 79, 72, 0, 0, 0],
          bass: [36, 0, 43, 48, 36, 0, 43, 48, 41, 0, 48, 44, 43, 0, 47, 0, 39, 0, 46, 51, 44, 0, 48, 51, 43, 0, 47, 50, 36, 0, 0, 0],
          perc: "clock",
        },
        // Boss: High-energy clockwork battle theme
        boss: {
          bpm: 132,
          leadType: "sawtooth",
          leadFilter: 2600,
          bassType: "sawtooth",
          padChord: [45, 52, 57, 60],
          lead: [76, 77, 79, 81, 84, 0, 83, 81, 79, 81, 79, 76, 74, 0, 76, 0, 76, 79, 81, 84, 88, 0, 86, 84, 83, 81, 79, 76, 81, 0, 0, 0],
          bass: [33, 45, 33, 45, 33, 45, 33, 45, 36, 48, 36, 48, 38, 50, 40, 52, 33, 45, 33, 45, 41, 53, 41, 53, 40, 52, 38, 50, 33, 45, 33, 0],
          perc: "taiko",
        },
      };
      return tracks[id] || tracks.cove;
    }

    playBgm(trackId) {
      if (this.currentTrack === trackId && this.loopTimer) return;
      this.currentTrack = trackId;
      if (!this.unlocked) return;
      this.startLoop(trackId);
    }

    stopBgm() {
      if (this.loopTimer) {
        clearInterval(this.loopTimer);
        this.loopTimer = null;
      }
    }

    startLoop(trackId) {
      this.stopLoopOnly();
      if (!this.ensureContext()) return;
      const cfg = this.getTrackConfig(trackId);
      const stepSec = 60 / cfg.bpm / 2; // 8th notes
      this.step = 0;

      const tick = () => {
        if (!this.ctx || this.ctx.state !== "running" || this.muted) return;
        const now = this.ctx.currentTime + 0.03;
        const i = this.step % cfg.lead.length;

        const leadNote = cfg.lead[i];
        if (leadNote > 0) {
          this.tone(this.bgmBus, midiToFreq(leadNote), cfg.leadType, now, stepSec * 1.45, 0.14, 0.012, cfg.leadFilter);
          if (trackId === "glacier" || trackId === "title") {
            this.tone(this.bgmBus, midiToFreq(leadNote + 12), "sine", now + 0.01, stepSec * 1.1, 0.04, 0.01, 5200);
          }
        }

        const bassNote = cfg.bass[i];
        if (bassNote > 0) {
          this.tone(this.bgmBus, midiToFreq(bassNote), cfg.bassType, now, stepSec * 1.2, 0.13, 0.01, 900);
        }

        // Gentle atmospheric pad every 8 steps
        if (i % 8 === 0 && cfg.padChord) {
          cfg.padChord.forEach((m) => {
            this.tone(this.bgmBus, midiToFreq(m), "sine", now, stepSec * 7.5, 0.038, 0.18, 1200);
          });
        }

        // Light percussion
        if (cfg.perc === "soft" && i % 4 === 0) {
          this.noise(this.bgmBus, now, 0.05, 0.04, 1200, 3200);
        } else if (cfg.perc === "wood" && (i % 4 === 0 || i % 8 === 6)) {
          this.tone(this.bgmBus, i % 4 === 0 ? 320 : 460, "sine", now, 0.06, 0.08, 0.004, 900);
        } else if (cfg.perc === "tabla" && i % 2 === 0) {
          const isLow = i % 4 === 0;
          this.tone(this.bgmBus, isLow ? 130 : 240, "triangle", now, 0.08, 0.11, 0.004, 700);
        } else if (cfg.perc === "taiko") {
          if (i % 4 === 0) this.tone(this.bgmBus, 86, "sine", now, 0.18, 0.22, 0.004, 420);
          if (i % 4 === 2) this.noise(this.bgmBus, now, 0.07, 0.07, 900, 3500);
        } else if (cfg.perc === "clock") {
          this.noise(this.bgmBus, now, 0.025, i % 2 === 0 ? 0.05 : 0.028, 2800, 6500);
        } else if (cfg.perc === "chime" && i % 8 === 4) {
          this.tone(this.bgmBus, midiToFreq(93), "sine", now, 0.65, 0.04, 0.01, 6000);
        }

        this.step++;
      };

      tick();
      this.loopTimer = setInterval(tick, stepSec * 1000);
    }

    stopLoopOnly() {
      if (this.loopTimer) {
        clearInterval(this.loopTimer);
        this.loopTimer = null;
      }
    }

    // --- Tactile SFX ---
    playSfx(name) {
      if (!this.ensureContext() || this.muted) return;
      const t = this.ctx.currentTime;
      const b = this.sfxBus;

      switch (name) {
        case "step_grass":
          this.noise(b, t, 0.05, 0.12, 600, 1900);
          break;
        case "step_wood":
          this.tone(b, 190 + Math.random() * 25, "triangle", t, 0.06, 0.18, 0.003, 900);
          break;
        case "step_sand":
          this.noise(b, t, 0.065, 0.14, 1100, 3400);
          break;
        case "step_stone":
          this.tone(b, 280 + Math.random() * 35, "sine", t, 0.045, 0.16, 0.002, 1600);
          break;
        case "step_ice":
          this.tone(b, 880 + Math.random() * 90, "sine", t, 0.09, 0.11, 0.005, 4200);
          break;
        case "ui_tap":
          this.tone(b, 620, "sine", t, 0.055, 0.14, 0.004, 2400);
          break;
        case "slash":
          this.noise(b, t, 0.11, 0.25, 1400, 5600);
          this.tone(b, 480, "triangle", t, 0.11, 0.18, 0.004, 2200);
          break;
        case "hit":
          this.tone(b, 140, "sawtooth", t, 0.11, 0.22, 0.003, 700);
          this.noise(b, t, 0.08, 0.18, 300, 1500);
          break;
        case "shatter":
          this.tone(b, 520, "sawtooth", t, 0.14, 0.22, 0.005, 3200);
          this.tone(b, 780, "triangle", t + 0.05, 0.18, 0.20, 0.005, 3600);
          this.noise(b, t + 0.04, 0.16, 0.24, 1800, 6200);
          break;
        case "ward":
          this.tone(b, 440, "sine", t, 0.24, 0.18, 0.02, 2600);
          this.tone(b, 660, "triangle", t + 0.04, 0.28, 0.16, 0.02, 3000);
          break;
        case "leech":
          this.tone(b, 392, "sine", t, 0.18, 0.18, 0.01, 2400);
          this.tone(b, 587, "sine", t + 0.08, 0.24, 0.18, 0.01, 2800);
          break;
        case "nova":
          [523, 659, 784, 1046].forEach((f, idx) => {
            this.tone(b, f, "triangle", t + idx * 0.045, 0.26, 0.18, 0.008, 4200);
          });
          break;
        case "enemy_down":
          this.tone(b, 523, "triangle", t, 0.1, 0.18, 0.005, 2800);
          this.tone(b, 659, "triangle", t + 0.07, 0.12, 0.18, 0.005, 3000);
          this.tone(b, 784, "sine", t + 0.14, 0.22, 0.2, 0.005, 3600);
          break;
        case "pickup_item":
          this.tone(b, 659, "sine", t, 0.09, 0.18, 0.005, 3200);
          this.tone(b, 880, "sine", t + 0.06, 0.16, 0.18, 0.005, 3800);
          break;
        case "pickup_key":
          this.tone(b, 987, "triangle", t, 0.08, 0.18, 0.004, 4200);
          this.tone(b, 1318, "sine", t + 0.06, 0.18, 0.18, 0.004, 4800);
          break;
        case "pickup_core":
          [523, 659, 784, 1046, 1318].forEach((f, idx) => {
            this.tone(b, f, "sine", t + idx * 0.06, 0.35, 0.17, 0.01, 4800);
          });
          break;
        case "unlock_gate":
          this.tone(b, 260, "triangle", t, 0.12, 0.22, 0.005, 1400);
          this.tone(b, 520, "sine", t + 0.09, 0.18, 0.20, 0.005, 2600);
          break;
        case "chisel_break":
          this.noise(b, t, 0.18, 0.28, 400, 3200);
          this.tone(b, 160, "sawtooth", t, 0.15, 0.22, 0.003, 900);
          break;
        case "chest_open":
          [587, 740, 880, 1175].forEach((f, idx) => {
            this.tone(b, f, "triangle", t + idx * 0.055, 0.24, 0.17, 0.005, 4200);
          });
          break;
        case "switch_click":
          this.tone(b, 380, "square", t, 0.05, 0.12, 0.002, 1600);
          this.tone(b, 570, "triangle", t + 0.05, 0.09, 0.16, 0.004, 2200);
          break;
        case "boulder_push":
          this.noise(b, t, 0.14, 0.24, 180, 900);
          this.tone(b, 110, "triangle", t, 0.14, 0.22, 0.01, 450);
          break;
        case "water_drain":
          this.noise(b, t, 0.45, 0.22, 500, 2600);
          this.tone(b, 320, "sine", t, 0.38, 0.12, 0.05, 1400);
          break;
        case "magma_cool":
          this.noise(b, t, 0.42, 0.26, 2000, 6200);
          this.tone(b, 220, "triangle", t + 0.08, 0.25, 0.15, 0.02, 1200);
          break;
        case "prism_beam":
          this.tone(b, 740, "sine", t, 0.35, 0.18, 0.02, 4800);
          this.tone(b, 1108, "sine", t + 0.06, 0.38, 0.16, 0.02, 5600);
          break;
        case "portal_warp":
          this.tone(b, 330, "sine", t, 0.25, 0.18, 0.01, 2400);
          this.tone(b, 495, "sine", t + 0.06, 0.25, 0.18, 0.01, 3200);
          this.tone(b, 660, "sine", t + 0.12, 0.28, 0.18, 0.01, 3800);
          break;
        case "beacon_lit":
          [440, 554, 659, 880].forEach((f, idx) => {
            this.tone(b, f, "sine", t + idx * 0.07, 0.42, 0.18, 0.01, 4400);
          });
          break;
        case "rewind_whoosh":
          this.tone(b, 640, "sine", t, 0.12, 0.15, 0.008, 3000);
          this.tone(b, 420, "sine", t + 0.07, 0.14, 0.14, 0.008, 2400);
          break;
        case "scroll_found":
          [523, 659, 784, 987, 1175].forEach((f, idx) => {
            this.tone(b, f, "triangle", t + idx * 0.07, 0.36, 0.16, 0.01, 4400);
          });
          break;
        case "victory_fanfare":
          [523, 523, 659, 784, 659, 1046].forEach((f, idx) => {
            const delay = idx * 0.11;
            this.tone(b, f, "triangle", t + delay, idx === 5 ? 0.65 : 0.18, 0.22, 0.01, 4200);
          });
          break;
        default:
          this.tone(b, 500, "sine", t, 0.06, 0.12, 0.005, 2200);
      }
    }
  }

  window.LuminaAudio = new LuminaAudio();
  window.LuminaAudio.unlockOnGesture();
})();
