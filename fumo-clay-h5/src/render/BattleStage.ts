import {
  AnimatedSprite,
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
} from 'pixi.js';
import type { BattleEnemy, ActionEvent } from '@/core/battle';
import type { HeroState } from '@/data/types';
import { loadClaySpriteSheet, loadImageTexture, type LoadedSpriteSheet } from './spriteLoader';

interface CombatActorNode {
  container: Container;
  sprite: AnimatedSprite;
  sheet: LoadedSpriteSheet;
  shadow: Graphics;
  halo: Graphics;
  baseX: number;
  baseY: number;
  lungeX: number;
  hitFlashTimer: number;
  currentAnim: string;
}

interface Particle {
  g: Graphics;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  text: Text;
  vy: number;
  life: number;
}

export class BattleStage {
  private app: Application;
  private root = new Container();
  private bgLayer = new Container();
  private actorLayer = new Container();
  private vfxLayer = new Container();

  private heroNodes: CombatActorNode[] = [];
  private enemyNodes: CombatActorNode[] = [];
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];

  private shakeTimer = 0;
  private shakeStrength = 0;
  private hitstopTimer = 0;
  private elapsed = 0;
  private destroyed = false;

  private activeHeroIdx = -1;
  private selectedEnemyIdx = -1;
  private onSelectEnemy?: (idx: number) => void;

  constructor(app: Application, onSelectEnemy?: (idx: number) => void) {
    this.app = app;
    this.onSelectEnemy = onSelectEnemy;
    this.root.addChild(this.bgLayer, this.actorLayer, this.vfxLayer);
    this.app.stage.addChild(this.root);
    this.app.ticker.add(this.onTick);
  }

  public async setup(battleBg: string, party: HeroState[], enemies: BattleEnemy[]) {
    this.bgLayer.removeChildren();
    this.actorLayer.removeChildren();
    this.vfxLayer.removeChildren();
    this.heroNodes = [];
    this.enemyNodes = [];
    this.particles = [];
    this.popups = [];

    const sw = this.app.screen.width;
    const sh = this.app.screen.height;

    // 1. Background 2.5D clay diorama battle backdrop
    const bgTex = await loadImageTexture(battleBg);
    if (this.destroyed) return;
    const bg = new Sprite(bgTex);
    const scale = Math.max(sw / bgTex.width, sh / bgTex.height);
    bg.anchor.set(0.5, 0.5);
    bg.scale.set(scale);
    bg.position.set(sw / 2, sh / 2);
    this.bgLayer.addChild(bg);

    // Subtle warm top-left sunlight vignette gradient
    const dim = new Graphics();
    dim.rect(0, 0, sw, sh).fill({ color: 0x120c09, alpha: 0.16 });
    this.bgLayer.addChild(dim);

    // 2. Hero Party on LEFT side (facing right)
    const heroSpacingY = Math.min(108, sh * 0.16);
    const heroStartY = sh * 0.48 - ((party.length - 1) * heroSpacingY) / 2;

    for (let i = 0; i < party.length; i++) {
      const h = party[i];
      const sheet = await loadClaySpriteSheet(h.spriteKey);
      if (this.destroyed) return;

      const bx = sw * 0.23 - i * 24;
      const by = heroStartY + i * heroSpacingY;

      const c = new Container();
      const shadow = new Graphics();
      shadow.ellipse(6, 5, 36, 14).fill({ color: 0x160e09, alpha: 0.42 });
      const halo = new Graphics();
      halo.ellipse(0, 2, 42, 16).stroke({ color: 0xffd166, width: 3.5, alpha: 0.9 });
      halo.visible = false;

      const anim = new AnimatedSprite(h.hp > 0 ? sheet.animations.idle : sheet.animations.ko);
      anim.anchor.set(sheet.anchorX, sheet.anchorY);
      anim.scale.set(0.95);
      anim.animationSpeed = 0.13;
      anim.play();

      c.addChild(shadow, halo, anim);
      c.position.set(bx, by);
      this.actorLayer.addChild(c);

      this.heroNodes.push({
        container: c,
        sprite: anim,
        sheet,
        shadow,
        halo,
        baseX: bx,
        baseY: by,
        lungeX: 0,
        hitFlashTimer: 0,
        currentAnim: h.hp > 0 ? 'idle' : 'ko',
      });
    }

    // 3. Enemies on RIGHT side (facing left)
    const enemySpacingY = Math.min(118, sh * 0.18);
    const enemyStartY = sh * 0.48 - ((enemies.length - 1) * enemySpacingY) / 2;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const sheet = await loadClaySpriteSheet(e.spriteKey);
      if (this.destroyed) return;

      const bx = sw * (e.isBoss ? 0.72 : 0.75) + (i % 2) * 32;
      const by = enemyStartY + i * enemySpacingY + (e.isBoss ? 22 : 0);

      const c = new Container();
      const shadow = new Graphics();
      shadow.ellipse(8, 6, e.isBoss ? 68 : 40, e.isBoss ? 24 : 15).fill({ color: 0x140b18, alpha: 0.45 });
      const halo = new Graphics();
      halo.ellipse(0, 2, e.isBoss ? 72 : 44, e.isBoss ? 26 : 17).stroke({ color: 0xff758f, width: 3.5, alpha: 0.92 });
      halo.visible = false;

      const anim = new AnimatedSprite(sheet.animations.idle);
      anim.anchor.set(sheet.anchorX, sheet.anchorY);
      anim.scale.set(e.isBoss ? 1.05 : 0.92);
      anim.animationSpeed = 0.13;
      anim.play();

      c.eventMode = 'static';
      c.cursor = 'pointer';
      const idx = i;
      c.on('pointerdown', () => this.onSelectEnemy?.(idx));

      c.addChild(shadow, halo, anim);
      c.position.set(bx, by);
      this.actorLayer.addChild(c);

      this.enemyNodes.push({
        container: c,
        sprite: anim,
        sheet,
        shadow,
        halo,
        baseX: bx,
        baseY: by,
        lungeX: 0,
        hitFlashTimer: 0,
        currentAnim: 'idle',
      });
    }
  }

  public syncStates(party: HeroState[], enemies: BattleEnemy[], activeHeroIdx: number, selectedEnemyIdx: number) {
    this.activeHeroIdx = activeHeroIdx;
    this.selectedEnemyIdx = selectedEnemyIdx;

    this.heroNodes.forEach((n, i) => {
      const h = party[i];
      if (!h) return;
      n.halo.visible = i === activeHeroIdx && h.hp > 0;
      if (h.hp <= 0 && n.currentAnim !== 'ko') {
        this.playAnim(n, 'ko', false);
        n.container.alpha = 0.72;
      } else if (h.hp > 0 && n.currentAnim === 'ko') {
        this.playAnim(n, 'idle', true);
        n.container.alpha = 1;
      }
    });

    this.enemyNodes.forEach((n, i) => {
      const e = enemies[i];
      if (!e) return;
      n.halo.visible = i === selectedEnemyIdx && e.hp > 0;
      if (e.hp <= 0) {
        n.container.alpha = Math.max(0, n.container.alpha - 0.18);
        n.container.visible = n.container.alpha > 0.05;
      } else {
        n.container.visible = true;
        n.container.alpha = 1;
      }
    });
  }

  public playVictoryPose() {
    for (const n of this.heroNodes) {
      if (n.currentAnim !== 'ko') {
        this.playAnim(n, 'victory', true);
      }
    }
  }

  public triggerActorMotion(side: 'hero' | 'enemy', idx: number, kind: 'attack' | 'cast' | 'hit') {
    const list = side === 'hero' ? this.heroNodes : this.enemyNodes;
    const node = list[idx];
    if (!node) return;
    if (kind === 'attack' || kind === 'cast') {
      node.lungeX = side === 'hero' ? 68 : -68;
      this.playAnim(node, kind === 'cast' && node.sheet.animations.cast ? 'cast' : 'attack', false, () => {
        if (node.currentAnim !== 'ko') this.playAnim(node, 'idle', true);
      });
    } else if (kind === 'hit') {
      node.hitFlashTimer = 0.22;
      node.lungeX = side === 'hero' ? -22 : 22;
      this.playAnim(node, 'hit', false, () => {
        if (node.currentAnim !== 'ko') this.playAnim(node, 'idle', true);
      });
    }
  }

  public playEventVfx(ev: ActionEvent) {
    if (ev.screenShake) {
      this.shakeTimer = 0.26;
      this.shakeStrength = 9;
    }
    if (ev.hitstopMs) {
      this.hitstopTimer = ev.hitstopMs / 1000;
    }
    if (!ev.vfx) return;

    const list = ev.vfx.targetSide === 'hero' ? this.heroNodes : this.enemyNodes;
    const node = list[ev.vfx.targetIndex];
    if (!node) return;

    if (ev.vfx.kind === 'damage' || ev.vfx.kind === 'crit' || ev.vfx.kind === 'weak' || ev.vfx.kind === 'resist') {
      this.triggerActorMotion(ev.vfx.targetSide, ev.vfx.targetIndex, 'hit');
    }

    // Spawn burst particles
    const colorNum = parseInt(ev.vfx.color.replace('#', ''), 16) || 0xffd166;
    const count = ev.vfx.kind === 'crit' || ev.vfx.kind === 'weak' ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      const radius = 3 + Math.random() * 5;
      g.circle(0, 0, radius).fill({ color: colorNum, alpha: 0.95 });
      g.position.set(node.baseX + (Math.random() - 0.5) * 34, node.baseY - 68 + (Math.random() - 0.5) * 44);
      this.vfxLayer.addChild(g);
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      this.particles.push({
        g,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
      });
    }

    // Floating damage/heal popup number
    let label = '';
    if (ev.vfx.kind === 'miss') label = '闪避';
    else if (ev.vfx.kind === 'buff') label = '灵光加持';
    else if (ev.vfx.kind === 'heal') label = `+${ev.vfx.amount ?? 0}`;
    else if (ev.vfx.kind === 'mp') label = `+${ev.vfx.amount ?? 0} MP`;
    else if (ev.vfx.kind === 'crit') label = `会心 -${ev.vfx.amount ?? 0}!`;
    else if (ev.vfx.kind === 'weak') label = `克制 -${ev.vfx.amount ?? 0}!`;
    else label = `-${ev.vfx.amount ?? 0}`;

    const txt = new Text({
      text: label,
      style: new TextStyle({
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: ev.vfx.kind === 'crit' || ev.vfx.kind === 'weak' ? 28 : 23,
        fontWeight: '900',
        fill: ev.vfx.color,
        stroke: { color: '#24140d', width: 5 },
      }),
    });
    txt.anchor.set(0.5, 0.5);
    txt.position.set(node.baseX + (Math.random() - 0.5) * 24, node.baseY - 120);
    this.vfxLayer.addChild(txt);
    this.popups.push({ text: txt, vy: -78, life: 1.05 });
  }

  private playAnim(node: CombatActorNode, animKey: string, loop: boolean, onComplete?: () => void) {
    const frames = node.sheet.animations[animKey] || node.sheet.animations.idle;
    if (!frames) return;
    node.currentAnim = animKey;
    node.sprite.textures = frames;
    node.sprite.loop = loop;
    node.sprite.animationSpeed = animKey === 'attack' || animKey === 'cast' ? 0.24 : 0.14;
    node.sprite.onComplete = onComplete;
    node.sprite.gotoAndPlay(0);
  }

  private onTick = (ticker: { deltaMS: number }) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, ticker.deltaMS / 1000);
    this.elapsed += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Screen shake decay
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const mag = this.shakeStrength * Math.max(0, this.shakeTimer / 0.26);
      this.root.position.set((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    } else {
      this.root.position.set(0, 0);
    }

    // Update hero & enemy lunge + hit flash + halo pulse
    const allNodes = [...this.heroNodes, ...this.enemyNodes];
    for (const n of allNodes) {
      n.lungeX *= 0.84;
      n.container.x = n.baseX + n.lungeX;
      n.container.y = n.baseY;

      if (n.hitFlashTimer > 0) {
        n.hitFlashTimer -= dt;
        n.sprite.tint = Math.floor(this.elapsed * 30) % 2 === 0 ? 0xffffff : 0xff7777;
      } else {
        n.sprite.tint = 0xffffff;
      }

      if (n.halo.visible) {
        const s = 1 + Math.sin(this.elapsed * 6) * 0.08;
        n.halo.scale.set(s, s);
      }
    }

    // Update spell particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += 260 * dt;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      p.g.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        this.vfxLayer.removeChild(p.g);
        this.particles.splice(i, 1);
      }
    }

    // Update floating damage popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.vy *= 0.94;
      p.text.y += p.vy * dt;
      p.text.alpha = Math.min(1, p.life * 1.5);
      if (p.life <= 0) {
        this.vfxLayer.removeChild(p.text);
        this.popups.splice(i, 1);
      }
    }
  };

  public destroy() {
    this.destroyed = true;
    this.app.ticker.remove(this.onTick);
    this.root.destroy({ children: true });
  }
}
