/**
 * 多角色神经网络 MP3 语音引擎 + Web Audio 魔法音效引擎（纯离线零外网）
 * 优先播放预生成的多角色神经配音（Ana 童声 / Sonia 英式奶奶 / Ryan 英式爷爷 / Guy 爸爸 / Jenny 妈妈），
 * 缺失条目自动回退至 Web Speech API。
 */

class AudioStoryEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private voiceMap: Record<string, string> = {};
  private currentAudio: HTMLAudioElement | null = null;

  constructor() {
    this.loadVoiceMap();
  }

  private async loadVoiceMap(): Promise<void> {
    try {
      const res = await fetch('./assets/audio/voice_map.json');
      if (res.ok) this.voiceMap = (await res.json()) as Record<string, string>;
    } catch {
      // fallback to browser speechSynthesis
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.stopSpeaking();
    return this.muted;
  }

  public stopSpeaking(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private norm(text: string): string {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  public speak(
    text: string,
    opts: { clipId?: string; slow?: boolean; onStart?: () => void; onEnd?: () => void } = {}
  ): void {
    if (this.muted) {
      opts.onEnd?.();
      return;
    }
    this.stopSpeaking();

    const url = (opts.clipId && this.voiceMap[`#${opts.clipId}`]) || this.voiceMap[this.norm(text)];
    if (url) {
      const audio = new Audio(url);
      this.currentAudio = audio;
      audio.playbackRate = opts.slow ? 0.78 : 1.0;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (this.currentAudio === audio) this.currentAudio = null;
        opts.onEnd?.();
      };
      audio.onplay = () => opts.onStart?.();
      audio.onended = finish;
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        this.fallbackSpeech(text, opts);
      };
      audio.play().catch(() => {
        if (this.currentAudio === audio) this.currentAudio = null;
        this.fallbackSpeech(text, opts);
      });
      return;
    }

    this.fallbackSpeech(text, opts);
  }

  private fallbackSpeech(text: string, opts: { slow?: boolean; onStart?: () => void; onEnd?: () => void }): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      opts.onEnd?.();
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = opts.slow ? 0.68 : 0.86;
      u.pitch = 1.06;
      u.onstart = () => opts.onStart?.();
      u.onend = () => opts.onEnd?.();
      u.onerror = () => opts.onEnd?.();
      window.speechSynthesis.speak(u);
    } catch {
      opts.onEnd?.();
    }
  }

  public playPop(pitch = 600): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playStarChime(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playVictory(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playGentleOops(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(230, now + 0.18);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playMagicBubbles(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = 260 + Math.random() * 240;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }
}

export const audioEngine = new AudioStoryEngine();
