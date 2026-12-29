import { Texture, Rectangle, TextureSource } from 'pixi.js';
import type { ActionState, BaseDirection5 } from '../types/game';

/**
 * Painterly Multi-Frame Sprite Sheet Baker (Fallback & Cohesive Dark-Wuxia Renderer).
 * Any archetype with external Nano Banana PNG+JSON sprite sheets automatically takes priority
 * in `ExternalSpriteSheetRegistry`; all remaining archetypes (Elites, Bosses, 3-Stage Qilin,
 * Mounts, Story NPCs) render with dark-wuxia layered shading, armor lamellae, specular blades,
 * and crisp inked outlines to match the painted art direction seamlessly.
 */

export type EntityArchetype =
  | 'hero_wushu'
  | 'bandit_scout'
  | 'bandit_brute'
  | 'boss_heifeng'
  | 'pet_qilin_infant'
  | 'pet_qilin_growth'
  | 'pet_qilin_awakened'
  | 'npc_linqingshuang'
  | 'mount_steed';

export interface ActionAnimationClip {
  textures: Texture[];
  fps: number;
  loop: boolean;
  frameWidth: number;
  frameHeight: number;
  anchorX: number;
  anchorY: number;
}

export const ACTION_SPEC: Record<ActionState, { frames: number; fps: number; loop: boolean }> = {
  idle: { frames: 8, fps: 9, loop: true },
  run: { frames: 8, fps: 12, loop: true },
  combo1: { frames: 8, fps: 14, loop: false },
  combo2: { frames: 8, fps: 14, loop: false },
  combo3: { frames: 8, fps: 15, loop: false },
  skill_charge: { frames: 8, fps: 16, loop: false },
  skill_whirlwind: { frames: 8, fps: 16, loop: true },
  skill_slam: { frames: 8, fps: 15, loop: false },
  skill_ult: { frames: 8, fps: 16, loop: false },
  hit: { frames: 6, fps: 12, loop: false },
  death: { frames: 8, fps: 12, loop: false },
};

interface Palette {
  armorMain: string;
  armorMid: string;
  armorDark: string;
  armorTrim: string;
  cloth: string;
  cape: string;
  capeDark: string;
  skin: string;
  hair: string;
  weaponBlade: string;
  weaponGlow: string;
  scale: number;
  isQuadruped?: boolean;
  qilinTier?: 1 | 2 | 3;
  isMount?: boolean;
  isBoss?: boolean;
  isFemale?: boolean;
  hasHorns?: boolean;
  weaponType: 'greatsword' | 'saber' | 'axe' | 'halberd' | 'sword' | 'none';
}

const PALETTES: Record<EntityArchetype, Palette> = {
  hero_wushu: {
    armorMain: '#475569',
    armorMid: '#2d3748',
    armorDark: '#171d29',
    armorTrim: '#d4a346',
    cloth: '#1e2636',
    cape: '#9e2622',
    capeDark: '#4f1010',
    skin: '#e0b38d',
    hair: '#14171f',
    weaponBlade: '#e2ecf7',
    weaponGlow: '#f6c352',
    scale: 1.08,
    weaponType: 'greatsword',
  },
  bandit_scout: {
    armorMain: '#5c4b3e',
    armorMid: '#3d3129',
    armorDark: '#211915',
    armorTrim: '#a68256',
    cloth: '#332821',
    cape: '#692a22',
    capeDark: '#38130e',
    skin: '#d6a47e',
    hair: '#1d1714',
    weaponBlade: '#cbd5e1',
    weaponGlow: '#e2e8f0',
    scale: 0.96,
    weaponType: 'saber',
  },
  bandit_brute: {
    armorMain: '#4d3a33',
    armorMid: '#33241f',
    armorDark: '#1b1210',
    armorTrim: '#c47b3b',
    cloth: '#2b1b17',
    cape: '#7c231c',
    capeDark: '#400e0b',
    skin: '#c79672',
    hair: '#181210',
    weaponBlade: '#cbd5e1',
    weaponGlow: '#f97316',
    scale: 1.24,
    weaponType: 'axe',
  },
  boss_heifeng: {
    armorMain: '#2b2438',
    armorMid: '#1a1524',
    armorDark: '#0d0a14',
    armorTrim: '#e59a32',
    cloth: '#3b151a',
    cape: '#991b1b',
    capeDark: '#450a0a',
    skin: '#bf8e72',
    hair: '#0c0b10',
    weaponBlade: '#f1f5f9',
    weaponGlow: '#ff5722',
    scale: 1.52,
    isBoss: true,
    hasHorns: true,
    weaponType: 'halberd',
  },
  pet_qilin_infant: {
    armorMain: '#dc4822',
    armorMid: '#b52f14',
    armorDark: '#6b180b',
    armorTrim: '#fbbf24',
    cloth: '#f97316',
    cape: '#fde047',
    capeDark: '#ea580c',
    skin: '#fb923c',
    hair: '#fef08a',
    weaponBlade: '#fde047',
    weaponGlow: '#f97316',
    scale: 0.95,
    isQuadruped: true,
    qilinTier: 1,
    weaponType: 'none',
  },
  pet_qilin_growth: {
    armorMain: '#e0421b',
    armorMid: '#a8220d',
    armorDark: '#591007',
    armorTrim: '#fcd34d',
    cloth: '#fb923c',
    cape: '#fef08a',
    capeDark: '#dc2626',
    skin: '#f97316',
    hair: '#fef9c3',
    weaponBlade: '#fde047',
    weaponGlow: '#ff5722',
    scale: 1.18,
    isQuadruped: true,
    qilinTier: 2,
    weaponType: 'none',
  },
  pet_qilin_awakened: {
    armorMain: '#f59e0b',
    armorMid: '#c2410c',
    armorDark: '#5c1208',
    armorTrim: '#fef08a',
    cloth: '#fbbf24',
    cape: '#ffffff',
    capeDark: '#ea580c',
    skin: '#fb923c',
    hair: '#ffffff',
    weaponBlade: '#ffffff',
    weaponGlow: '#fbbf24',
    scale: 1.4,
    isQuadruped: true,
    qilinTier: 3,
    weaponType: 'none',
  },
  npc_linqingshuang: {
    armorMain: '#385d70',
    armorMid: '#243e4d',
    armorDark: '#13242e',
    armorTrim: '#cbd5e1',
    cloth: '#e2e8f0',
    cape: '#4690b8',
    capeDark: '#1e4a63',
    skin: '#f0cdb1',
    hair: '#141820',
    weaponBlade: '#e0f2fe',
    weaponGlow: '#38bdf8',
    scale: 1.04,
    isFemale: true,
    weaponType: 'sword',
  },
  mount_steed: {
    armorMain: '#6e3222',
    armorMid: '#4d1f14',
    armorDark: '#260e08',
    armorTrim: '#d4a346',
    cloth: '#8f1d1d',
    cape: '#d4a346',
    capeDark: '#591313',
    skin: '#7c3a27',
    hair: '#1a120e',
    weaponBlade: '#fde047',
    weaponGlow: '#f59e0b',
    scale: 1.28,
    isQuadruped: true,
    isMount: true,
    weaponType: 'none',
  },
};

export class SpriteAtlasManager {
  private cache = new Map<string, ActionAnimationClip>();
  private sources = new Map<string, TextureSource>();

  public getClip(archetype: EntityArchetype, action: ActionState, dir: BaseDirection5): ActionAnimationClip {
    // 2-direction optimization: canonical SE pose mirrored in engine!
    const canonicalDir: BaseDirection5 = 'SE';
    const key = `${archetype}:${action}:${canonicalDir}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const clip = this.bakeClip(archetype, action, canonicalDir, key);
    this.cache.set(key, clip);
    return clip;
  }

  public prewarmCore(): void {
    this.getClip('boss_heifeng', 'idle', 'SE');
    this.getClip('bandit_brute', 'idle', 'SE');
    this.getClip('pet_qilin_infant', 'idle', 'SE');
    this.getClip('npc_linqingshuang', 'idle', 'SE');
    this.getClip('mount_steed', 'run', 'SE');
  }

  public disposeMapArchetypes(archetypes: EntityArchetype[]): void {
    const set = new Set<string>(archetypes);
    for (const [key, clip] of this.cache.entries()) {
      const arch = key.split(':')[0];
      if (set.has(arch)) {
        clip.textures.forEach((t) => t.destroy(false));
        this.cache.delete(key);
        const src = this.sources.get(key);
        if (src) {
          src.destroy();
          this.sources.delete(key);
        }
      }
    }
  }

  private bakeClip(
    archetype: EntityArchetype,
    action: ActionState,
    dir: BaseDirection5,
    cacheKey: string
  ): ActionAnimationClip {
    const pal = PALETTES[archetype];
    const spec = ACTION_SPEC[action];
    const frameSize = pal.isBoss ? 196 : pal.isMount ? 208 : pal.isQuadruped ? 140 : 156;
    const cols = spec.frames;

    const canvas = document.createElement('canvas');
    canvas.width = cols * frameSize;
    canvas.height = frameSize;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;

    for (let f = 0; f < spec.frames; f++) {
      const t = spec.frames > 1 ? f / spec.frames : 0;
      ctx.save();
      ctx.translate(f * frameSize, 0);
      if (pal.isMount) {
        this.drawWarMountFrame(ctx, frameSize, pal, action, t);
      } else if (pal.isQuadruped) {
        this.drawPainterlyQilinFrame(ctx, frameSize, pal, action, t);
      } else {
        this.drawPainterlyHumanoidFrame(ctx, frameSize, pal, action, dir, t);
      }
      ctx.restore();
    }

    const baseTexture = Texture.from(canvas);
    const source = baseTexture.source;
    this.sources.set(cacheKey, source);

    const textures: Texture[] = [];
    for (let f = 0; f < spec.frames; f++) {
      textures.push(new Texture({ source, frame: new Rectangle(f * frameSize, 0, frameSize, frameSize) }));
    }

    return {
      textures,
      fps: spec.fps,
      loop: spec.loop,
      frameWidth: frameSize,
      frameHeight: frameSize,
      anchorX: 0.5,
      anchorY: 0.85,
    };
  }

  private drawPainterlyHumanoidFrame(
    ctx: CanvasRenderingContext2D,
    size: number,
    pal: Palette,
    action: ActionState,
    _dir: BaseDirection5,
    t: number
  ): void {
    const cx = size * 0.5;
    const footY = size * 0.85;
    const sc = pal.scale;
    const cyc = t * Math.PI * 2;

    let bobY = Math.sin(cyc) * 1.4;
    let stride = 0;
    let bodyTilt = 0;
    let weaponAngle = -0.5;
    let slashAlpha = 0;
    let capeWave = Math.sin(cyc) * 4.5;

    if (action === 'run') {
      stride = Math.sin(cyc);
      bobY = -Math.abs(Math.cos(cyc)) * 3.8;
      bodyTilt = 0.13;
      capeWave = 9 + Math.sin(cyc * 2) * 3.5;
      weaponAngle = -0.82 + Math.sin(cyc) * 0.2;
    } else if (action === 'combo1' || action === 'combo2' || action === 'combo3') {
      if (t < 0.3) {
        weaponAngle = -2.1;
        bodyTilt = -0.14;
      } else if (t < 0.62) {
        const p = (t - 0.3) / 0.32;
        weaponAngle = -2.1 + p * 3.5;
        bodyTilt = 0.2 * p;
        slashAlpha = Math.sin(p * Math.PI) * 0.92;
      } else {
        const p = (t - 0.62) / 0.38;
        weaponAngle = 1.4 - p * 1.85;
        bodyTilt = 0.2 * (1 - p);
      }
    }

    ctx.save();
    ctx.translate(cx, footY);
    ctx.scale(sc, sc);
    ctx.translate(0, bobY);
    ctx.rotate(bodyTilt);

    // 1. Rich Draped Battle Cloak / Flowing Silk Ribbon (behind body)
    const capeGrad = ctx.createLinearGradient(-4, -46, -28 - capeWave, -2);
    capeGrad.addColorStop(0, pal.cape);
    capeGrad.addColorStop(0.65, pal.capeDark);
    capeGrad.addColorStop(1, '#1a0606');
    ctx.fillStyle = capeGrad;
    ctx.strokeStyle = '#120c0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -44);
    ctx.lineTo(8, -44);
    ctx.quadraticCurveTo(4 - capeWave * 0.4, -22, -4 - capeWave * 0.9, -4);
    ctx.lineTo(-24 - capeWave * 1.15, -7);
    ctx.quadraticCurveTo(-18 - capeWave * 0.5, -24, -6, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Armored Greaves & War Boots (inked + metallic shading)
    const legSpread = 7 + Math.abs(stride) * 6;
    const drawLeg = (hipX: number, footX: number, liftY: number, isFront: boolean) => {
      ctx.strokeStyle = '#121014';
      ctx.lineWidth = 9.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hipX, -22);
      ctx.lineTo((hipX + footX) * 0.5 + 2, -10 + liftY * 0.4);
      ctx.lineTo(footX, -2 + Math.min(0, liftY));
      ctx.stroke();

      ctx.strokeStyle = isFront ? pal.armorMain : pal.armorDark;
      ctx.lineWidth = 6.6;
      ctx.beginPath();
      ctx.moveTo(hipX, -22);
      ctx.lineTo((hipX + footX) * 0.5 + 2, -10 + liftY * 0.4);
      ctx.lineTo(footX, -2 + Math.min(0, liftY));
      ctx.stroke();

      // Knee guard & boot highlight
      ctx.fillStyle = pal.armorTrim;
      ctx.beginPath();
      ctx.arc((hipX + footX) * 0.5 + 2, -11 + liftY * 0.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d1714';
      ctx.beginPath();
      ctx.ellipse(footX + 2.5, -1.5 + Math.min(0, liftY), 5.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    drawLeg(-4.5, -legSpread * 0.85, stride * 5, false);
    drawLeg(5.5, legSpread * 0.9, -stride * 5, true);

    // 3. Lamellar Battle Skirt / Tassets
    const tassetW = pal.isBoss ? 22 : pal.isFemale ? 15 : 18;
    const tassetGrad = ctx.createLinearGradient(0, -25, 0, -9);
    tassetGrad.addColorStop(0, pal.armorMid);
    tassetGrad.addColorStop(1, pal.armorDark);
    ctx.fillStyle = tassetGrad;
    ctx.strokeStyle = '#0f0d12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-tassetW * 0.5, -24);
    ctx.lineTo(tassetW * 0.5, -24);
    ctx.lineTo(tassetW * 0.68, -9);
    ctx.lineTo(-tassetW * 0.62, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4. Layered Lamellar Cuirass (Breastplate)
    const torsoW = pal.isBoss ? 24 : pal.isFemale ? 14 : 19;
    const torsoGrad = ctx.createLinearGradient(-torsoW * 0.5, -48, torsoW * 0.5, -21);
    torsoGrad.addColorStop(0, pal.armorMain);
    torsoGrad.addColorStop(0.55, pal.armorMid);
    torsoGrad.addColorStop(1, pal.armorDark);
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.roundRect(-torsoW * 0.5, -47, torsoW, 25, 5);
    ctx.fill();
    ctx.strokeStyle = '#0e0c12';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Lamellar horizontal scale bands & golden sternum medallion
    ctx.strokeStyle = `${pal.armorTrim}99`;
    ctx.lineWidth = 1.1;
    for (let ly = -41; ly <= -28; ly += 4.5) {
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.42, ly);
      ctx.lineTo(torsoW * 0.42, ly);
      ctx.stroke();
    }
    // Waist belt + ornate buckle
    ctx.fillStyle = pal.capeDark;
    ctx.fillRect(-torsoW * 0.54, -26, torsoW * 1.08, 5.5);
    ctx.fillStyle = pal.armorTrim;
    ctx.beginPath();
    ctx.arc(2.5, -23.2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Layered Ornate Shoulder Pauldrons (Boss gets spiked dragon shoulders!)
    const drawPauldron = (px: number, py: number) => {
      const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 9);
      pg.addColorStop(0, pal.armorMain);
      pg.addColorStop(0.7, pal.armorDark);
      pg.addColorStop(1, '#09090d');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(px, py, pal.isBoss ? 9.5 : 7.2, pal.isBoss ? 6.5 : 5.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.armorTrim;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (pal.isBoss) {
        ctx.fillStyle = pal.armorTrim;
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + (px > 0 ? 7 : -7), py - 13);
        ctx.lineTo(px + (px > 0 ? 3 : -3), py - 3);
        ctx.closePath();
        ctx.fill();
      }
    };
    drawPauldron(-torsoW * 0.58, -42);
    drawPauldron(torsoW * 0.58, -42);

    // 5. Head, Hair Bun / Demon Horned Helm & Expressive Face
    const headY = -57;
    ctx.fillStyle = pal.skin;
    ctx.strokeStyle = '#1a120e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(1.5, headY, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (pal.isFemale) {
      // Flowing wuxia heroine hair + silver hairpin
      ctx.fillStyle = pal.hair;
      ctx.beginPath();
      ctx.arc(1, headY - 1.5, 8.2, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1, headY - 9, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, headY - 9);
      ctx.lineTo(6, headY - 10);
      ctx.stroke();
    } else {
      // War helmet with rim & golden crest
      const hg = ctx.createLinearGradient(-7, headY - 10, 9, headY);
      hg.addColorStop(0, pal.armorMain);
      hg.addColorStop(1, pal.armorDark);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(1.2, headY - 1.5, 8.6, Math.PI * 0.9, Math.PI * 2.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.armorTrim;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (pal.hasHorns) {
        // Boss curved golden demon horns + flaming brow gem
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-6, headY - 6);
        ctx.quadraticCurveTo(-16, headY - 15, -12, headY - 23);
        ctx.moveTo(8, headY - 6);
        ctx.quadraticCurveTo(18, headY - 15, 14, headY - 23);
        ctx.stroke();
        ctx.fillStyle = '#ff5722';
        ctx.beginPath();
        ctx.arc(2, headY - 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Plume tassel
        ctx.strokeStyle = pal.cape;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, headY - 10);
        ctx.quadraticCurveTo(-8 - capeWave * 0.35, headY - 17, -14 - capeWave * 0.5, headY - 8);
        ctx.stroke();
      }
    }

    // Glowing intense eyes
    ctx.fillStyle = pal.isBoss ? '#ff6b2b' : pal.isFemale ? '#1e293b' : '#fef3c7';
    ctx.fillRect(-0.5, headY - 1, 2.2, 1.6);
    ctx.fillRect(3.4, headY - 1, 2.2, 1.6);

    // 6. Detailed Weapon (Halberd / Great Axe / Wuxia Sword) + Slash Arc
    if (pal.weaponType !== 'none') {
      ctx.save();
      ctx.translate(9, -34);
      ctx.rotate(weaponAngle);

      if (pal.weaponType === 'halberd') {
        // Boss Dragon-Fang Halberd (方天画戟) with glowing crimson crescent blade
        ctx.fillStyle = '#291d16';
        ctx.fillRect(-2, -48, 4, 62);
        ctx.fillStyle = pal.armorTrim;
        ctx.fillRect(-3.5, -36, 7, 4);
        // Spear tip
        const tipG = ctx.createLinearGradient(0, -64, 0, -34);
        tipG.addColorStop(0, '#ffffff');
        tipG.addColorStop(0.5, pal.weaponBlade);
        tipG.addColorStop(1, '#64748b');
        ctx.fillStyle = tipG;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(5, -36);
        ctx.lineTo(-5, -36);
        ctx.closePath();
        ctx.fill();
        // Side crescent blade
        ctx.fillStyle = pal.weaponGlow;
        ctx.beginPath();
        ctx.moveTo(3, -44);
        ctx.quadraticCurveTo(22, -40, 15, -20);
        ctx.quadraticCurveTo(10, -32, 3, -30);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (pal.weaponType === 'axe') {
        ctx.fillStyle = '#4a3022';
        ctx.fillRect(-2, -38, 4, 48);
        const axG = ctx.createLinearGradient(0, -36, 18, -18);
        axG.addColorStop(0, '#e2e8f0');
        axG.addColorStop(1, '#64748b');
        ctx.fillStyle = axG;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(1, -36);
        ctx.quadraticCurveTo(21, -39, 19, -16);
        ctx.lineTo(1, -21);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Wuxia sword / saber
        ctx.fillStyle = pal.armorTrim;
        ctx.fillRect(-2, -4, 4, 10);
        ctx.fillRect(-6, -5, 12, 2.8);
        const bg = ctx.createLinearGradient(0, -40, 0, -5);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.4, pal.weaponBlade);
        bg.addColorStop(1, '#64748b');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(-2.2, -5);
        ctx.lineTo(-2.8, -36);
        ctx.lineTo(0, -42);
        ctx.lineTo(2.8, -36);
        ctx.lineTo(2.2, -5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.weaponGlow;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      if (slashAlpha > 0.05) {
        ctx.save();
        ctx.translate(6, -34);
        ctx.globalAlpha = slashAlpha;
        ctx.strokeStyle = pal.weaponGlow;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, pal.isBoss ? 52 : 38, weaponAngle - 2.1 - Math.PI * 0.5, weaponAngle + 0.1 - Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawPainterlyQilinFrame(
    ctx: CanvasRenderingContext2D,
    size: number,
    pal: Palette,
    action: ActionState,
    t: number
  ): void {
    const cx = size * 0.5;
    const footY = size * 0.85;
    const sc = pal.scale;
    const tier = pal.qilinTier ?? 1;
    const cyc = t * Math.PI * 2;
    const stride = action === 'run' ? Math.sin(cyc) * 7.5 : Math.sin(cyc) * 1.4;
    const bob = action === 'run' ? -Math.abs(Math.cos(cyc)) * 4 : Math.sin(cyc) * 1.8;

    ctx.save();
    ctx.translate(cx, footY + bob);
    ctx.scale(sc, sc);

    // Radiant flame pool beneath hooves (intensifies across infant -> growth -> awakened!)
    const auraRadius = 22 + tier * 7;
    const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, auraRadius);
    fg.addColorStop(0, tier === 3 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(251, 191, 36, 0.52)');
    fg.addColorStop(0.55, 'rgba(249, 115, 22, 0.24)');
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(0, 0, auraRadius, auraRadius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Roaring Flame Tail Plume
    const tailWave = Math.sin(cyc * 2) * 4;
    const tailGrad = ctx.createLinearGradient(-12, -16, -34, -34);
    tailGrad.addColorStop(0, '#ea580c');
    tailGrad.addColorStop(0.55, '#fbbf24');
    tailGrad.addColorStop(1, '#fef9c3');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.quadraticCurveTo(-28, -28 + tailWave, -30 - tier * 4, -14 + tailWave);
    ctx.quadraticCurveTo(-24, -10, -14, -14);
    ctx.closePath();
    ctx.fill();

    // 4 Muscular Hooved Legs with golden fetlock flames
    const legs = [
      [-12, -14, -14 + stride, -1, false],
      [-5, -14, -6 - stride, 0, true],
      [7, -14, 9 + stride, -1, false],
      [13, -14, 14 - stride, 0, true],
    ] as const;
    for (const [x1, y1, x2, y2, isFront] of legs) {
      ctx.strokeStyle = '#1b0905';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = isFront ? pal.armorMain : pal.armorDark;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Golden hoof
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(x2 + 1, y2, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dragon-Scaled Body
    const bodyGrad = ctx.createLinearGradient(-18, -30, 18, -10);
    bodyGrad.addColorStop(0, pal.armorMain);
    bodyGrad.addColorStop(0.6, pal.armorMid);
    bodyGrad.addColorStop(1, pal.armorDark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#240b06';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -18, 19, 11.5, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden dorsal scales & flame crest
    ctx.strokeStyle = pal.armorTrim;
    ctx.lineWidth = 1.3;
    for (let sx = -10; sx <= 10; sx += 5) {
      ctx.beginPath();
      ctx.arc(sx, -19, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    // Awakened Stage 3 gets radiant Flame Wings!
    if (tier >= 2) {
      const wingFlap = Math.sin(cyc) * 4;
      const wg = ctx.createLinearGradient(-4, -26, -26, -48 - tier * 5);
      wg.addColorStop(0, '#f97316');
      wg.addColorStop(0.6, '#fde047');
      wg.addColorStop(1, '#ffffff');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(-2, -25);
      ctx.quadraticCurveTo(-18, -42 - tier * 4 + wingFlap, -28 - tier * 3, -34 + wingFlap);
      ctx.quadraticCurveTo(-16, -26, -6, -21);
      ctx.closePath();
      ctx.fill();
    }

    // Regal Qilin Dragon Head, Flowing Flame Mane & Branching Antlers
    const hx = 16;
    const hy = -28 + (action === 'combo1' ? Math.sin(t * Math.PI) * 4 : 0);

    // Mane
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy - 4);
    ctx.quadraticCurveTo(hx - 18, hy - 14 + tailWave * 0.4, hx - 4, hy - 12);
    ctx.quadraticCurveTo(hx - 14, hy + 2, hx - 2, hy + 6);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = pal.armorMain;
    ctx.strokeStyle = '#240b06';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10, 7.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Branching Golden Dragon Antlers (grow grander with tier!)
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    const hornLen = 10 + tier * 4;
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 6);
    ctx.lineTo(hx - 7, hy - 6 - hornLen);
    ctx.moveTo(hx - 5, hy - 6 - hornLen * 0.55);
    ctx.lineTo(hx - 1, hy - 6 - hornLen * 0.85);
    ctx.moveTo(hx + 2, hy - 6);
    ctx.lineTo(hx + 5, hy - 5 - hornLen * 0.9);
    ctx.stroke();

    // Glowing Golden Eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx + 4, hy - 1.5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawWarMountFrame(
    ctx: CanvasRenderingContext2D,
    size: number,
    pal: Palette,
    action: ActionState,
    t: number
  ): void {
    const cx = size * 0.5;
    const footY = size * 0.85;
    const cyc = t * Math.PI * 2;
    const stride = action === 'run' ? Math.sin(cyc) * 10 : Math.sin(cyc) * 1.2;
    const bob = action === 'run' ? -Math.abs(Math.cos(cyc)) * 4.5 : Math.sin(cyc) * 1.2;

    ctx.save();
    ctx.translate(cx, footY + bob);
    ctx.scale(pal.scale, pal.scale);

    // Flowing warhorse tail
    ctx.strokeStyle = '#18100c';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -26);
    ctx.quadraticCurveTo(-40, -22 + Math.sin(cyc) * 4, -38, -8);
    ctx.stroke();

    // 4 Dynamic Galloping Warhorse Legs (articulated knees & hooves)
    const legs = [
      [-18, -19, -22 + stride * 0.6, -10, -24 + stride, -1],
      [-10, -19, -12 - stride * 0.5, -10, -13 - stride, 0],
      [14, -19, 17 + stride * 0.6, -10, 20 + stride, -1],
      [21, -19, 24 - stride * 0.5, -10, 26 - stride, 0],
    ];
    for (const [x1, y1, mx, my, x2, y2] of legs) {
      ctx.strokeStyle = '#140a07';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = pal.armorMain;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#1e1612';
      ctx.beginPath();
      ctx.ellipse(x2 + 1.5, y2, 3.2, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Elongated Muscular Horse Barrel & Crimson Armored Caparison
    const bg = ctx.createLinearGradient(-28, -36, 28, -14);
    bg.addColorStop(0, pal.armorMain);
    bg.addColorStop(1, pal.armorDark);
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#120a07';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(2, -25, 29, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draped imperial war saddlecloth
    ctx.fillStyle = pal.cloth;
    ctx.beginPath();
    ctx.moveTo(-16, -36);
    ctx.lineTo(14, -36);
    ctx.lineTo(18, -18);
    ctx.lineTo(-18, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.armorTrim;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Sweeping Proud Horse Neck & Mane jutting clearly forward-right (+24..+48)
    ctx.fillStyle = pal.armorMain;
    ctx.beginPath();
    ctx.moveTo(19, -29);
    ctx.quadraticCurveTo(30, -52, 39, -50);
    ctx.lineTo(48, -38);
    ctx.lineTo(43, -33);
    ctx.lineTo(32, -37);
    ctx.lineTo(27, -20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#120a07';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Flowing Dark Mane
    ctx.strokeStyle = '#1a110e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(22, -35);
    ctx.quadraticCurveTo(28, -48, 36, -51);
    ctx.stroke();

    // Golden Chanfron Faceplate & Bridle
    ctx.fillStyle = pal.armorTrim;
    ctx.beginPath();
    ctx.moveTo(37, -50);
    ctx.lineTo(48, -38);
    ctx.lineTo(44, -36);
    ctx.lineTo(35, -46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(40, -44, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export const spriteAtlasManager = new SpriteAtlasManager();
