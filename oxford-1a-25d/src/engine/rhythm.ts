/**
 * Web Audio 实时木琴鼓点伴奏引擎 + 互动拍手鼓垫
 */
export class RhythmBeatEngine {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private step = 0;
  private bpm = 92;
  private running = false;
  private onBeatCb: ((beat: number) => void) | null = null;

  private ensureCtx(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public start(bpm: number, onBeat: (beat: number) => void): void {
    this.stop();
    this.bpm = bpm;
    this.step = 0;
    this.running = true;
    this.onBeatCb = onBeat;
    const fire = () => {
      if (!this.running) return;
      this.playBeat(this.step);
      this.onBeatCb?.(this.step);
      this.step += 1;
    };
    fire();
    this.timerId = window.setInterval(fire, Math.round(60_000 / this.bpm));
  }

  public setBpm(bpm: number): void {
    this.bpm = bpm;
    if (this.running && this.onBeatCb) this.start(bpm, this.onBeatCb);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public playUserClap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.synthClap(ctx, now, 0.22);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    this.synthMarimba(ctx, notes[Math.floor(Math.random() * notes.length)], now, 0.14);
  }

  private playBeat(i: number): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (i % 4 === 0 || i % 4 === 2) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.13);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else {
      this.synthClap(ctx, now, 0.12);
    }
    const melody = [261.63, 329.63, 392.0, 329.63, 293.66, 392.0, 440.0, 392.0];
    this.synthMarimba(ctx, melody[i % melody.length], now, 0.11);
  }

  private synthMarimba(ctx: AudioContext, freq: number, t: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  private synthClap(ctx: AudioContext, t: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1450;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(flt);
    flt.connect(g);
    g.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.09);
  }
}

export const rhythmEngine = new RhythmBeatEngine();
