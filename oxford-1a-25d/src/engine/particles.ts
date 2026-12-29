/**
 * 阳光金叶粒子与 18 颗星光反馈引擎（Canvas 2D）
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  color: string;
  shape: 'star' | 'circle' | 'leaf';
  life: number;
  maxLife: number;
  gravity: number;
}

const COLORS = ['#FFD43B', '#FF922B', '#51CF66', '#4DABF7', '#FF8787', '#FFFFFF'];

export class ParticleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private rafId: number | null = null;
  private lastTs = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize, { passive: true });
  }

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  public burstAt(clientX: number, clientY: number, count = 18): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 120 + Math.random() * 190;
      this.particles.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 7 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 8,
        color: COLORS[i % COLORS.length],
        shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'leaf' : 'circle',
        life: 0,
        maxLife: 0.72 + Math.random() * 0.35,
        gravity: 380,
      });
    }
    this.ensureLoop();
  }

  public celebrate(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const ox of [w * 0.25, w * 0.5, w * 0.75]) {
      this.burstAt(ox, h * 0.35, 18);
    }
  }

  private ensureLoop(): void {
    if (this.rafId === null) {
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (ts: number): void => {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      const t = p.life / p.maxLife;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.shape === 'circle') {
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
      } else if (p.shape === 'leaf') {
        ctx.ellipse(0, 0, p.size * 0.8, p.size * 0.38, 0, 0, Math.PI * 2);
      } else {
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? p.size : p.size * 0.45;
          const a = (Math.PI * i) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
      alive.push(p);
    }

    this.particles = alive;
    if (alive.length > 0) this.rafId = requestAnimationFrame(this.tick);
    else this.rafId = null;
  };
}
