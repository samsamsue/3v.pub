/**
 * Zero-latency Web Audio API procedural combat SFX + Pentatonic Guqin / War-Drum BGM Engine.
 * Handles mobile first-touch unlock cleanly and adapts BGM intensity dynamically (Peaceful vs Battle/National War).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;
  public bgmEnabled = true;
  private bgmMode: 'peaceful' | 'battle' = 'peaceful';
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.ensureBgmLoop();
  }

  public setBgmMode(mode: 'peaceful' | 'battle'): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
  }

  public toggleMute(muted: boolean): void {
    this.muted = muted;
  }

  private ensureBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    // Gentle 420ms pentatonic step sequencer (zero audio file weight, zero network delay)
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      this.playBgmTick(ctx);
    }, 440);
  }

  private playBgmTick(ctx: AudioContext): void {
    const now = ctx.currentTime;
    // Ancient Chinese D-minor Pentatonic scale (D3, F3, G3, A3, C4, D4, F4, G4, A4)
    const peacefulMelody = [293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 349.23, 293.66, 0, 261.63, 293.66, 440.0, 523.25, 440.0, 0];
    const battleMelody = [146.83, 146.83, 220.0, 174.61, 196.0, 220.0, 293.66, 261.63, 220.0, 196.0, 174.61, 146.83, 220.0, 293.66, 349.23, 293.66];

    const seq = this.bgmMode === 'battle' ? battleMelody : peacefulMelody;
    const freq = seq[this.bgmStep % seq.length];

    if (freq > 0) {
      // Plucked Guqin / Guzheng harmonic timbre
      const osc = ctx.createOscillator();
      osc.type = this.bgmMode === 'battle' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);

      const g = ctx.createGain();
      const peak = this.bgmMode === 'battle' ? 0.042 : 0.032;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0004, now + (this.bgmMode === 'battle' ? 0.42 : 0.85));

      const og = ctx.createGain();
      og.gain.setValueAtTime(peak * 0.25, now);
      og.gain.exponentialRampToValueAtTime(0.0004, now + 0.28);

      osc.connect(g);
      overtone.connect(og);
      g.connect(ctx.destination);
      og.connect(ctx.destination);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.9);
      overtone.stop(now + 0.32);
    }

    // Driving War Drum pulse on strong beats in Battle / National War mode!
    if (this.bgmMode === 'battle' && (this.bgmStep % 2 === 0 || this.bgmStep % 8 === 7)) {
      const drum = ctx.createOscillator();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(92, now);
      drum.frequency.exponentialRampToValueAtTime(36, now + 0.16);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(this.bgmStep % 4 === 0 ? 0.095 : 0.055, now);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      drum.connect(dg);
      dg.connect(ctx.destination);
      drum.start(now);
      drum.stop(now + 0.2);
    }

    this.bgmStep++;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playSwordSwing(comboStep = 1): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = 680 + comboStep * 210;
    filter.frequency.setValueAtTime(baseFreq * 1.4, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.13);
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playHit(isCrit: boolean, isHeavy = false): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = isHeavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isCrit ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (isHeavy ? 0.16 : 0.1));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isCrit ? 0.28 : 0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.17 : 0.11));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    if (isCrit) {
      const ring = ctx.createOscillator();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(1480, now);
      ring.frequency.exponentialRampToValueAtTime(860, now + 0.14);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.16, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      ring.connect(rGain);
      rGain.connect(ctx.destination);
      ring.start(now);
      ring.stop(now + 0.16);
    }
  }

  public playSkillCast(type: 'charge' | 'whirlwind' | 'slam' | 'ult'): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'charge') {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'whirlwind') {
      this.playSwordSwing(3);
    } else if (type === 'slam') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.37);
    } else if (type === 'ult') {
      const freqs = [110, 165, 220, 330, 440];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx < 2 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.55);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    }
  }

  public playLootDrop(isHighTier: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isHighTier ? [880, 1174.66, 1760] : [660, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(isHighTier ? 0.16 : 0.09, now + i * 0.055 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + (isHighTier ? 0.42 : 0.16));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.45);
    });
  }

  public playPickup(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playForgeFanfare(success: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = success ? [523.25, 659.25, 783.99, 1046.5] : [311.13, 277.18, 220];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = success ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.36);
    });
  }
}

export const audioEngine = new AudioEngine();
