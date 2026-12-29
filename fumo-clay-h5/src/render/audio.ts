/**
 * 《伏魔记》古风 8-bit/丝竹变体 Web Audio 音效与背景音乐引擎
 * 纯 Web Audio API 合成，零外部音频文件依赖，支持静音与音量控制。
 */

export type BgmTheme = 'title' | 'village' | 'wild' | 'cave' | 'battle' | 'boss' | 'victory';

// Pentatonic frequencies (D major / Chinese Gong scale)
const NOTES: Record<string, number> = {
  D3: 146.83, E3: 164.81, F3: 174.61, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
};

const MELODIES: Record<BgmTheme, { tempoMs: number; wave: OscillatorType; seq: Array<string | null> }> = {
  title: {
    tempoMs: 380,
    wave: 'triangle',
    seq: ['D4', 'E4', 'A4', 'B4', 'D5', null, 'B4', 'A4', 'E4', 'D4', 'E4', 'A4', 'G4', 'E4', 'D4', null],
  },
  village: {
    tempoMs: 360,
    wave: 'triangle',
    seq: ['A4', 'B4', 'D5', 'E5', 'D5', 'B4', 'A4', null, 'E4', 'A4', 'B4', 'A4', 'E4', 'D4', 'E4', null],
  },
  wild: {
    tempoMs: 300,
    wave: 'triangle',
    seq: ['E4', 'G4', 'A4', 'B4', 'E5', 'D5', 'B4', 'A4', 'G4', 'A4', 'B4', 'G4', 'E4', null, 'D4', 'E4'],
  },
  cave: {
    tempoMs: 420,
    wave: 'sine',
    seq: ['D3', null, 'F3', 'A3', 'D4', null, 'C4', 'A3', 'F3', null, 'E3', 'D3', null, 'A3', 'F3', null],
  },
  battle: {
    tempoMs: 185,
    wave: 'square',
    seq: ['A4', 'A4', 'C5', 'D5', 'E5', 'D5', 'C5', 'A4', 'G4', 'A4', 'C5', 'A4', 'E4', 'G4', 'A4', null],
  },
  boss: {
    tempoMs: 165,
    wave: 'sawtooth',
    seq: ['D4', 'D4', 'F4', 'A4', 'G4', 'F4', 'E4', 'D4', 'A4', 'G4', 'F4', 'E4', 'D4', 'C4', 'D4', null],
  },
  victory: {
    tempoMs: 240,
    wave: 'triangle',
    seq: ['D5', 'E5', 'G5', 'A5', null, 'G5', 'A5', 'B5', 'A5', 'G5', 'E5', 'D5', 'E5', 'A5', null, null],
  },
};

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private currentTheme: BgmTheme | null = null;
  private timer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopBgmTimer();
    } else if (this.currentTheme) {
      const t = this.currentTheme;
      this.currentTheme = null;
      this.playBgm(t);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private stopBgmTimer() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  public playBgm(theme: BgmTheme) {
    if (this.currentTheme === theme && this.timer !== null) return;
    this.currentTheme = theme;
    this.stopBgmTimer();
    if (this.muted) return;

    const cfg = MELODIES[theme];
    this.step = 0;
    this.timer = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const noteName = cfg.seq[this.step % cfg.seq.length];
      this.step++;
      if (!noteName) return;
      const freq = NOTES[noteName];
      if (!freq) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, now);

      const peak = cfg.wave === 'sawtooth' || cfg.wave === 'square' ? 0.032 : 0.058;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.tempoMs / 1000 * 0.92);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + cfg.tempoMs / 1000);
    }, cfg.tempoMs);
  }

  public playSfx(
    kind: 'click' | 'step' | 'slash' | 'magic' | 'hit' | 'heal' | 'chest' | 'levelup' | 'error' | 'encounter'
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      freq1: number,
      freq2: number,
      dur: number,
      wave: OscillatorType = 'triangle',
      vol = 0.11,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq1, now + delay);
      if (freq2 !== freq1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), now + delay + dur);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case 'click':
        tone(520, 680, 0.06, 'triangle', 0.08);
        break;
      case 'step':
        tone(140, 95, 0.045, 'sine', 0.045);
        break;
      case 'slash':
        tone(680, 180, 0.14, 'sawtooth', 0.09);
        break;
      case 'magic':
        tone(440, 880, 0.18, 'sine', 0.1);
        tone(660, 1180, 0.22, 'triangle', 0.08, 0.06);
        break;
      case 'hit':
        tone(190, 62, 0.16, 'square', 0.11);
        break;
      case 'heal':
        tone(523, 659, 0.14, 'sine', 0.09, 0);
        tone(659, 784, 0.16, 'sine', 0.09, 0.08);
        tone(784, 1046, 0.2, 'triangle', 0.08, 0.16);
        break;
      case 'chest':
        tone(587, 587, 0.1, 'triangle', 0.1, 0);
        tone(740, 740, 0.1, 'triangle', 0.1, 0.09);
        tone(880, 1175, 0.28, 'triangle', 0.11, 0.18);
        break;
      case 'levelup':
        [523, 659, 784, 1046].forEach((f, idx) => tone(f, f, 0.18, 'triangle', 0.1, idx * 0.09));
        break;
      case 'encounter':
        tone(220, 440, 0.12, 'sawtooth', 0.09, 0);
        tone(330, 660, 0.16, 'sawtooth', 0.09, 0.09);
        break;
      case 'error':
        tone(210, 150, 0.15, 'square', 0.08);
        break;
    }
  }
}

export const sound = new SoundManager();
