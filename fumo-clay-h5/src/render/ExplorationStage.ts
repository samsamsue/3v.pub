import {
  AnimatedSprite,
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  Texture,
  TilingSprite,
} from 'pixi.js';
import type { GameMapDef, HeroState, MapChest, MapNpc } from '@/data/types';
import { loadClaySpriteSheet, loadImageTexture, type LoadedSpriteSheet } from './spriteLoader';

export const TILE_SIZE = 64;

export interface ExplorationCallbacks {
  onGroundClick: (tileX: number, tileY: number) => void;
  onEntityClick: (kind: 'npc' | 'chest', id: string, tileX: number, tileY: number) => void;
}

interface ActorVisual {
  container: Container;
  sprite: AnimatedSprite;
  sheet: LoadedSpriteSheet;
  shadow: Graphics;
  currentAnim: string;
  x: number;
  y: number;
}

interface FloatingMote {
  g: Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  baseAlpha: number;
}

export class ExplorationStage {
  private app: Application;
  private world = new Container();
  private groundLayer = new Container();
  private waterLayer = new Container();
  private entityLayer = new Container();
  private fxLayer = new Container();

  private mapDef: GameMapDef | null = null;
  private callbacks: ExplorationCallbacks;

  private partyActors: ActorVisual[] = [];
  private npcVisuals = new Map<string, { container: Container; npc: MapNpc; sprite?: AnimatedSprite }>();
  private chestVisuals = new Map<string, { container: Container; sprite: AnimatedSprite; opened: boolean; chest: MapChest }>();
  private waterHighlights: Array<{ g: Graphics; baseX: number; baseY: number; phase: number }> = [];
  private lanternGlows: Array<{ g: Sprite; phase: number; baseAlpha: number; baseScale: number }> = [];
  private softGlowTex: Texture | null = null;
  private motes: FloatingMote[] = [];
  private portalGlows: Array<{ g: Graphics; phase: number }> = [];
  private clickRing: { g: Graphics; life: number } | null = null;
  private promptContainer = new Container();
  private promptBg = new Graphics();
  private promptLabel: Text;

  private camX = 0;
  private camY = 0;
  private elapsed = 0;
  private destroyed = false;

  // Player trail for trailing companions
  private trail: Array<{ x: number; y: number; facing: 'down' | 'up' | 'left' | 'right' }> = [];

  constructor(app: Application, callbacks: ExplorationCallbacks) {
    this.app = app;
    this.callbacks = callbacks;

    this.entityLayer.sortableChildren = true;
    this.world.addChild(this.groundLayer, this.waterLayer, this.entityLayer, this.fxLayer);
    this.app.stage.addChild(this.world);

    this.promptLabel = new Text({
      text: '',
      style: new TextStyle({
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 13,
        fontWeight: '700',
        fill: '#fff7e6',
      }),
    });
    this.promptLabel.anchor.set(0.5, 0.5);
    this.promptContainer.addChild(this.promptBg, this.promptLabel);
    this.promptContainer.visible = false;
    this.fxLayer.addChild(this.promptContainer);

    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = this.app.screen;
    this.app.stage.on('pointerdown', (ev) => {
      if (!this.mapDef) return;
      const local = this.world.toLocal(ev.global);
      const tx = Math.floor(local.x / TILE_SIZE);
      const ty = Math.floor(local.y / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= this.mapDef.width || ty >= this.mapDef.height) return;

      // Check direct click on visible NPC or chest first (accounting for upward sprite height)
      const clickTx = local.x / TILE_SIZE;
      const clickTy = local.y / TILE_SIZE;
      for (const [id, entry] of this.npcVisuals) {
        if (!entry.container.visible) continue;
        const dx = Math.abs(clickTx - (entry.npc.x + 0.5));
        if (dx < 0.85 && clickTy >= entry.npc.y - 1.15 && clickTy <= entry.npc.y + 0.85) {
          this.spawnClickRipple(local.x, local.y, 0xffd166);
          this.callbacks.onEntityClick('npc', id, entry.npc.x, entry.npc.y);
          return;
        }
      }
      for (const [id, entry] of this.chestVisuals) {
        if (Math.hypot(entry.chest.x + 0.5 - clickTx, entry.chest.y + 0.35 - clickTy) < 1.0) {
          this.spawnClickRipple(local.x, local.y, 0xffd166);
          this.callbacks.onEntityClick('chest', id, entry.chest.x, entry.chest.y);
          return;
        }
      }

      this.spawnClickRipple(local.x, local.y, 0xffe099);
      this.callbacks.onGroundClick(tx, ty);
    });

    this.app.ticker.add(this.onTick);
  }

  private getSoftGlowTexture(): Texture {
    if (this.softGlowTex) return this.softGlowTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 245, 210, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 195, 95, 0.48)');
    grad.addColorStop(0.65, 'rgba(255, 130, 45, 0.14)');
    grad.addColorStop(1, 'rgba(255, 110, 30, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    this.softGlowTex = Texture.from(c);
    return this.softGlowTex;
  }

  private createContactShadow(rx: number, ry: number): Graphics {
    const g = new Graphics();
    // Top-left 45deg sunlight -> shadow slightly shifted down-right
    g.ellipse(5, 4, rx, ry).fill({ color: 0x1d130d, alpha: 0.34 });
    return g;
  }

  public async loadMap(
    map: GameMapDef,
    party: HeroState[],
    playerTileX: number,
    playerTileY: number,
    flags: Record<string, boolean>,
    openedChests: string[]
  ) {
    this.mapDef = map;
    this.groundLayer.removeChildren();
    this.waterLayer.removeChildren();
    this.entityLayer.removeChildren();
    this.fxLayer.removeChildren();
    this.fxLayer.addChild(this.promptContainer);
    this.npcVisuals.clear();
    this.chestVisuals.clear();
    this.partyActors = [];
    this.waterHighlights = [];
    this.lanternGlows = [];
    this.motes = [];
    this.portalGlows = [];

    const mapPxW = map.width * TILE_SIZE;
    const mapPxH = map.height * TILE_SIZE;
    const isCave = map.theme === 'cave' || map.theme === 'boss';

    if (map.fullSceneImage) {
      // =====================================================
      // FULL PRE-RENDERED 2.5D CLAYMATION DIORAMA MODE
      // Zero code-drawn squares, zero repeating tile bricks!
      // =====================================================
      const sceneTex = await loadImageTexture(map.fullSceneImage);
      if (this.destroyed) return;
      const sceneSprite = new Sprite(sceneTex);
      sceneSprite.width = mapPxW;
      sceneSprite.height = mapPxH;
      this.groundLayer.addChild(sceneSprite);

      // Subtle warm top-left 45deg sunlight atmospheric sheen (smooth radial bloom)
      const glowTex = this.getSoftGlowTexture();
      if (!isCave) {
        const sunSp = new Sprite(glowTex);
        sunSp.anchor.set(0.5);
        sunSp.position.set(mapPxW * 0.12, mapPxH * 0.1);
        sunSp.width = mapPxW * 0.95;
        sunSp.height = mapPxW * 0.95;
        sunSp.alpha = 0.22;
        sunSp.blendMode = 'add';
        this.fxLayer.addChild(sunSp);
      }

      // Real-time flickering WebGL smooth radial lantern / rune glows
      for (const l of map.lanternLights ?? []) {
        const lx = (l.x + 0.5) * TILE_SIZE;
        const ly = (l.y + 0.5) * TILE_SIZE;
        const rad = l.radius ?? 76;
        const sp = new Sprite(glowTex);
        sp.anchor.set(0.5);
        sp.tint = l.color ?? 0xffb35c;
        const baseScale = (rad * 2.1) / 128;
        sp.scale.set(baseScale);
        sp.blendMode = 'add';
        sp.position.set(lx, ly);
        this.fxLayer.addChild(sp);
        this.lanternGlows.push({ g: sp, phase: Math.random() * Math.PI * 2, baseAlpha: 0.72, baseScale });
      }

      // Subtle animated water shimmer sparkles over sculpted stream
      for (const ws of map.waterSparkles ?? []) {
        const sx = (ws.x + 0.5) * TILE_SIZE;
        const sy = (ws.y + 0.5) * TILE_SIZE;
        const hl = new Graphics();
        hl.roundRect(-12, -2, 24, 3.5, 2).fill({ color: 0xe0fbff, alpha: 0.55 });
        hl.blendMode = 'add';
        hl.position.set(sx, sy);
        this.waterLayer.addChild(hl);
        this.waterHighlights.push({ g: hl, baseX: sx, baseY: sy, phase: ws.x * 1.4 + ws.y * 0.9 });
      }
    } else {
      // Legacy tiled fallback for maps not yet upgraded to full pre-rendered diorama
      const groundTex = await loadImageTexture(map.groundTexture);
      if (this.destroyed) return;
      const tiling = new TilingSprite({
        texture: groundTex,
        width: mapPxW,
        height: mapPxH,
      });
      tiling.tileScale.set(0.36, 0.36);
      this.groundLayer.addChild(tiling);

      const pathG = new Graphics();
      const waterG = new Graphics();
      const borderG = new Graphics();

      for (let y = 0; y < map.height; y++) {
        const row = map.layout[y];
        for (let x = 0; x < map.width; x++) {
          const ch = row[x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;

          if (ch === 'P' || ch === 'B') {
            const pathColor = isCave ? 0x7b63a6 : 0xfff0cf;
            pathG
              .roundRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12, 18)
              .fill({ color: pathColor, alpha: isCave ? 0.24 : 0.22 });
          } else if (ch === 'W') {
            const waterFill = isCave ? 0x26123a : 0x3f8ea8;
            const bankStroke = isCave ? 0x582c85 : 0x7bc2d4;
            waterG.rect(px, py, TILE_SIZE, TILE_SIZE).fill({ color: waterFill, alpha: 0.88 });
            waterG.roundRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6, 10).stroke({ color: bankStroke, width: 2, alpha: 0.3 });

            const hl = new Graphics();
            hl.roundRect(-14, -2, 28, 4, 2).fill({ color: isCave ? 0xb47dff : 0xcaf0f8, alpha: 0.45 });
            hl.position.set(px + TILE_SIZE * 0.5, py + TILE_SIZE * 0.5);
            this.waterLayer.addChild(hl);
            this.waterHighlights.push({ g: hl, baseX: hl.x, baseY: hl.y, phase: (x * 1.3 + y * 0.9) });
          } else if (ch === '#') {
            const isOuterEdge = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
            if (isOuterEdge || isCave) {
              const wallColor = isCave ? 0x1c1428 : 0x3a4d32;
              const rimColor = isCave ? 0x453166 : 0x5e7c4e;
              borderG
                .roundRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8, 16)
                .fill({ color: wallColor, alpha: isOuterEdge ? 0.52 : 0.42 })
                .stroke({ color: rimColor, width: 1.5, alpha: 0.35 });
            }
          }
        }
      }
      this.groundLayer.addChild(pathG, borderG);
      this.waterLayer.addChildAt(waterG, 0);
    }

    // Portal glowing ground beacons
    for (const portal of map.portals) {
      const cx = (portal.x + (portal.w ?? 1) * 0.5) * TILE_SIZE;
      const cy = (portal.y + (portal.h ?? 1) * 0.5) * TILE_SIZE;
      const g = new Graphics();
      const col = isCave ? 0xc084fc : 0xffd166;
      g.ellipse(0, 0, 26, 16).fill({ color: col, alpha: 0.35 }).stroke({ color: 0xffffff, width: 2, alpha: 0.6 });
      g.position.set(cx, cy);
      this.groundLayer.addChild(g);
      this.portalGlows.push({ g, phase: Math.random() * Math.PI * 2 });
    }

    // 3. Static & animated scene props (Z-sorted by foot Y)
    for (const p of map.props) {
      const px = (p.x + 0.5) * TILE_SIZE;
      const py = (p.y + 0.5) * TILE_SIZE;
      if (p.animatedKey) {
        try {
          const sheet = await loadClaySpriteSheet(p.animatedKey);
          if (this.destroyed) return;
          const frames = sheet.animations.loop || Object.values(sheet.animations)[0];
          const c = new Container();
          const sh = this.createContactShadow(22, 10);
          const anim = new AnimatedSprite(frames);
          anim.anchor.set(sheet.anchorX, sheet.anchorY);
          anim.scale.set(p.scale ?? 0.8);
          anim.animationSpeed = 0.08;
          anim.play();
          c.addChild(sh, anim);
          c.position.set(px, py);
          c.zIndex = py;
          this.entityLayer.addChild(c);
        } catch {
          // ignore if optional prop missing
        }
      } else if (p.image) {
        try {
          const tex = await loadImageTexture(p.image);
          if (this.destroyed) return;
          const c = new Container();
          const sc = p.scale ?? 0.75;
          const isBridge = p.image.includes('bridge');
          const sp = new Sprite(tex);
          sp.anchor.set(0.5, isBridge ? 0.55 : 0.88);
          sp.scale.set(sc);
          if (!isBridge) {
            const sh = this.createContactShadow(Math.min(72, tex.width * sc * 0.32), Math.min(26, tex.width * sc * 0.12));
            c.addChild(sh);
          }
          c.addChild(sp);
          c.position.set(px, py);
          c.zIndex = isBridge ? 1 : py;
          this.entityLayer.addChild(c);
        } catch {
          // ignore
        }
      }
    }

    // 4. Treasure chests (4-frame animated clay chest)
    const chestSheet = await loadClaySpriteSheet('prop_chest');
    if (this.destroyed) return;
    for (const ch of map.chests) {
      const isOpened = openedChests.includes(ch.id);
      const c = new Container();
      const sh = this.createContactShadow(24, 11);
      const frames = chestSheet.animations.open;
      const anim = new AnimatedSprite(frames);
      anim.anchor.set(chestSheet.anchorX, chestSheet.anchorY);
      anim.scale.set(0.62);
      anim.loop = false;
      anim.animationSpeed = 0.16;
      anim.gotoAndStop(isOpened ? frames.length - 1 : 0);
      c.addChild(sh, anim);
      const px = (ch.x + 0.5) * TILE_SIZE;
      const py = (ch.y + 0.5) * TILE_SIZE;
      c.position.set(px, py);
      c.zIndex = py;
      this.entityLayer.addChild(c);
      this.chestVisuals.set(ch.id, { container: c, sprite: anim, opened: isOpened, chest: ch });
    }

    // 5. NPCs, Bosses, Shrines & Sealed Rune Gate
    for (const npc of map.npcs) {
      const c = new Container();
      const px = (npc.x + 0.5) * TILE_SIZE;
      const py = (npc.y + 0.5) * TILE_SIZE;
      let animSprite: AnimatedSprite | undefined;

      if (npc.propImage) {
        const tex = await loadImageTexture(npc.propImage);
        if (this.destroyed) return;
        const sh = this.createContactShadow(32, 13);
        const sp = new Sprite(tex);
        sp.anchor.set(0.5, 0.9);
        sp.scale.set(0.65);
        c.addChild(sh, sp);
      } else {
        const key = npc.animatedPropKey || npc.spriteKey;
        const sheet = await loadClaySpriteSheet(key);
        if (this.destroyed) return;
        const frames = sheet.animations.idle || sheet.animations.loop || Object.values(sheet.animations)[0];
        const isBoss = npc.role === 'boss';
        const isGate = npc.role === 'gate';
        const sh = this.createContactShadow(isBoss ? 52 : isGate ? 58 : 26, isBoss ? 20 : 11);
        animSprite = new AnimatedSprite(frames);
        animSprite.anchor.set(sheet.anchorX, sheet.anchorY);
        animSprite.scale.set(isBoss ? 0.92 : isGate ? 0.95 : 0.84);
        animSprite.animationSpeed = isBoss || isGate ? 0.1 : 0.068;
        // Stagger initial idle frame so NPCs blink naturally at different times
        animSprite.gotoAndPlay(Math.floor(Math.random() * Math.max(1, frames.length)));
        c.addChild(sh, animSprite);
      }

      // Small floating clay name tag above NPC
      const tag = new Text({
        text: npc.name,
        style: new TextStyle({
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: 12,
          fontWeight: '800',
          fill: npc.role === 'boss' ? '#ffb3c6' : '#fff8e8',
          stroke: { color: '#241812', width: 3.5 },
        }),
      });
      tag.anchor.set(0.5, 1);
      tag.position.set(0, npc.role === 'boss' ? -142 : npc.role === 'gate' ? -145 : -106);
      c.addChild(tag);

      c.position.set(px, py);
      c.zIndex = py;
      c.visible = this.isNpcVisible(npc, flags);
      this.entityLayer.addChild(c);
      this.npcVisuals.set(npc.id, { container: c, npc, sprite: animSprite });
    }

    // 6. Party actors (Leader + trailing companions)
    await this.syncPartyVisuals(party, playerTileX, playerTileY);

    // 7. Ambient floating particles (warm fireflies or violet demon wisps)
    const moteCount = isCave ? 38 : 26;
    const moteColor = isCave ? 0xc084fc : map.theme === 'village' ? 0xffe082 : 0xa3e635;
    for (let i = 0; i < moteCount; i++) {
      const g = new Graphics();
      const r = 2 + Math.random() * 2.5;
      g.circle(0, 0, r).fill({ color: moteColor, alpha: 0.75 });
      const mx = Math.random() * mapPxW;
      const my = Math.random() * mapPxH;
      g.position.set(mx, my);
      this.fxLayer.addChild(g);
      this.motes.push({
        g,
        x: mx,
        y: my,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        baseAlpha: 0.35 + Math.random() * 0.45,
      });
    }

    // Snap camera immediately on map load
    const startPxX = (playerTileX + 0.5) * TILE_SIZE;
    const startPxY = (playerTileY + 0.5) * TILE_SIZE;
    this.camX = startPxX;
    this.camY = startPxY;
    this.applyCamera(1.0);
  }

  private isNpcVisible(npc: MapNpc, flags: Record<string, boolean>): boolean {
    if (npc.hideIfFlag && flags[npc.hideIfFlag]) return false;
    if (npc.showIfFlag && !flags[npc.showIfFlag]) return false;
    return true;
  }

  public syncFlagsAndChests(flags: Record<string, boolean>, openedChests: string[]) {
    for (const [, entry] of this.npcVisuals) {
      entry.container.visible = this.isNpcVisible(entry.npc, flags);
    }
    for (const [id, entry] of this.chestVisuals) {
      if (!entry.opened && openedChests.includes(id)) {
        entry.opened = true;
        entry.sprite.gotoAndPlay(0);
      }
    }
  }

  public async syncPartyVisuals(party: HeroState[], playerTileX: number, playerTileY: number) {
    for (const a of this.partyActors) {
      this.entityLayer.removeChild(a.container);
    }
    this.partyActors = [];
    const px = (playerTileX + 0.5) * TILE_SIZE;
    const py = (playerTileY + 0.5) * TILE_SIZE;
    this.trail = Array.from({ length: 48 }, () => ({ x: px, y: py, facing: 'down' as const }));

    for (let i = 0; i < party.length; i++) {
      const h = party[i];
      const sheet = await loadClaySpriteSheet(h.spriteKey);
      if (this.destroyed) return;
      const c = new Container();
      const sh = this.createContactShadow(26, 11);
      const anim = new AnimatedSprite(sheet.animations.idle);
      anim.anchor.set(sheet.anchorX, sheet.anchorY);
      anim.scale.set(i === 0 ? 0.84 : 0.78);
      anim.animationSpeed = 0.068;
      anim.gotoAndPlay(i * 3 % Math.max(1, sheet.animations.idle.length));
      c.addChild(sh, anim);
      c.position.set(px - i * 28, py);
      c.zIndex = py;
      this.entityLayer.addChild(c);
      this.partyActors.push({
        container: c,
        sprite: anim,
        sheet,
        shadow: sh,
        currentAnim: 'idle',
        x: px - i * 28,
        y: py,
      });
    }
  }

  public updatePlayerPosition(
    tileX: number,
    tileY: number,
    facing: 'down' | 'up' | 'left' | 'right',
    isMoving: boolean,
    promptText: string | null
  ) {
    if (this.partyActors.length === 0) return;
    const px = (tileX + 0.5) * TILE_SIZE;
    const py = (tileY + 0.5) * TILE_SIZE;

    const leader = this.partyActors[0];
    const dist = Math.hypot(px - leader.x, py - leader.y);
    if (dist > 2) {
      this.trail.unshift({ x: px, y: py, facing });
      if (this.trail.length > 64) this.trail.pop();
    }

    leader.x = px;
    leader.y = py;
    this.applyActorPose(leader, facing, isMoving);

    // Follow companions smoothly along breadcrumb trail (snap cleanly when settled so they never micro-creep)
    for (let i = 1; i < this.partyActors.length; i++) {
      const idx = Math.min(this.trail.length - 1, i * 14);
      const target = this.trail[idx];
      const actor = this.partyActors[i];
      const dx = target.x - actor.x;
      const dy = target.y - actor.y;
      const distToTarget = Math.hypot(dx, dy);
      const movingCompanion = distToTarget > 4.5;
      if (movingCompanion) {
        actor.x += dx * 0.24;
        actor.y += dy * 0.24;
      } else {
        actor.x = target.x;
        actor.y = target.y;
      }
      const f: 'down' | 'up' | 'left' | 'right' =
        Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      this.applyActorPose(actor, movingCompanion ? f : facing, movingCompanion);
    }

    this.camX = px;
    this.camY = py;

    if (promptText) {
      this.promptContainer.visible = true;
      this.promptLabel.text = promptText;
      const w = Math.max(96, this.promptLabel.width + 24);
      this.promptBg.clear();
      this.promptBg
        .roundRect(-w / 2, -14, w, 28, 12)
        .fill({ color: 0x2b1d16, alpha: 0.92 })
        .stroke({ color: 0xf4c471, width: 2 });
      this.promptContainer.position.set(px, py - 96 + Math.sin(this.elapsed * 5) * 4);
    } else {
      this.promptContainer.visible = false;
    }
  }

  private applyActorPose(actor: ActorVisual, facing: 'down' | 'up' | 'left' | 'right', isMoving: boolean) {
    actor.container.position.set(actor.x, actor.y);
    actor.container.zIndex = actor.y;

    const desiredAnim = !isMoving ? 'idle' : facing === 'up' ? 'walk_up' : 'walk_down';
    if (actor.currentAnim !== desiredAnim && actor.sheet.animations[desiredAnim]) {
      actor.currentAnim = desiredAnim;
      actor.sprite.textures = actor.sheet.animations[desiredAnim];
      actor.sprite.animationSpeed = isMoving ? 0.16 : 0.068;
      actor.sprite.gotoAndPlay(0);
    }

    const absScale = Math.abs(actor.sprite.scale.x);
    if (facing === 'left') {
      actor.sprite.scale.x = -absScale;
    } else if (facing === 'right') {
      actor.sprite.scale.x = absScale;
    }
  }

  private spawnClickRipple(x: number, y: number, color: number) {
    if (this.clickRing) {
      this.fxLayer.removeChild(this.clickRing.g);
    }
    const g = new Graphics();
    g.ellipse(0, 0, 18, 10).stroke({ color, width: 3 });
    g.position.set(x, y);
    this.fxLayer.addChild(g);
    this.clickRing = { g, life: 1.0 };
  }

  private applyCamera(lerpFactor: number) {
    if (!this.mapDef) return;
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const mapW = this.mapDef.width * TILE_SIZE;
    const mapH = this.mapDef.height * TILE_SIZE;

    const targetX = mapW <= sw ? (sw - mapW) / 2 : Math.max(sw - mapW, Math.min(0, sw / 2 - this.camX));
    const targetY = mapH <= sh ? (sh - mapH) / 2 : Math.max(sh - mapH, Math.min(0, sh / 2 - this.camY));

    this.world.x += (targetX - this.world.x) * lerpFactor;
    this.world.y += (targetY - this.world.y) * lerpFactor;
  }

  private onTick = (ticker: { deltaMS: number }) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, ticker.deltaMS / 1000);
    this.elapsed += dt;

    this.applyCamera(0.14);

    // Animate water sparkles
    for (const wh of this.waterHighlights) {
      wh.g.x = wh.baseX + Math.sin(this.elapsed * 2.2 + wh.phase) * 7;
      wh.g.alpha = 0.28 + Math.sin(this.elapsed * 3.1 + wh.phase) * 0.22;
    }

    // Animate flickering warm lantern & rune glows
    for (const lg of this.lanternGlows) {
      const pulse = 0.92 + Math.sin(this.elapsed * 3.4 + lg.phase) * 0.08 + Math.sin(this.elapsed * 7.1 + lg.phase) * 0.04;
      lg.g.scale.set(lg.baseScale * pulse, lg.baseScale * pulse);
      lg.g.alpha = lg.baseAlpha * pulse;
    }

    // Animate portal beacons
    for (const pg of this.portalGlows) {
      const s = 0.9 + Math.sin(this.elapsed * 3.5 + pg.phase) * 0.14;
      pg.g.scale.set(s, s);
      pg.g.alpha = 0.65 + Math.sin(this.elapsed * 3.5 + pg.phase) * 0.25;
    }

    // Animate floating ambient motes
    if (this.mapDef) {
      const mw = this.mapDef.width * TILE_SIZE;
      const mh = this.mapDef.height * TILE_SIZE;
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 0) m.y = mh;
        if (m.x < 0) m.x = mw;
        if (m.x > mw) m.x = 0;
        m.g.position.set(m.x + Math.sin(this.elapsed * 1.8 + m.phase) * 8, m.y);
        m.g.alpha = m.baseAlpha * (0.6 + 0.4 * Math.sin(this.elapsed * 3 + m.phase));
      }
    }

    // Animate click-to-move ripple
    if (this.clickRing) {
      this.clickRing.life -= dt * 2.4;
      if (this.clickRing.life <= 0) {
        this.fxLayer.removeChild(this.clickRing.g);
        this.clickRing = null;
      } else {
        const s = 1 + (1 - this.clickRing.life) * 0.9;
        this.clickRing.g.scale.set(s, s);
        this.clickRing.g.alpha = this.clickRing.life;
      }
    }
  };

  public destroy() {
    this.destroyed = true;
    this.app.ticker.remove(this.onTick);
    this.world.destroy({ children: true });
  }
}
