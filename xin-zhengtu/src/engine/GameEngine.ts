import {
  Application,
  Container,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  ColorMatrixFilter,
} from 'pixi.js';
import type {
  ActionState,
  ActiveModeBannerState,
  ClassSchool,
  CombatLogEntry,
  Direction8,
  DungeonRewardCard,
  DungeonSettlement,
  EquipSlot,
  EquipmentItem,
  ItemQuality,
  MapId,
  MinimapEntityDot,
  MountState,
  PetState,
  PlayerHudSnapshot,
  QuestProgress,
  SavePayloadV1,
  SkillRuntimeState,
  TargetHudInfo,
} from '../types/game';
import { gridToWorld, worldToGrid, vectorToDirection8, resolveDirection5 } from './IsoMath';
import { spriteAtlasManager, type EntityArchetype } from './SpriteBaker';
import { externalSpriteRegistry } from './SpriteSheetLoader';
import { createMapBiomeTextures, preloadExternalEnvTextures, type MapTextureBundle } from './MapTextures';
import { ObjectPool } from './ObjectPool';
import { audioEngine } from './AudioEngine';
import { QUALITY_META } from '../data/skills';
import { CLASS_SCHOOLS } from '../data/classes';
import { createStarterEquipment, generateEquipment, getQualityRank } from '../data/items';
import {
  computeAggregatedGearStats,
  computeStarTier,
  evaluateSoulChains,
  getEnhanceCost,
  getSalvageReward,
  inheritStars,
  reforgeItem,
  socketGem,
} from '../systems/EquipmentSystem';
import {
  AI_MERCENARIES,
  FIVE_ACT_QUESTS,
  JIANGHU_ENCOUNTERS,
  MOUNT_TIERS,
  QILIN_STAGES,
  SIMULATED_AI_NAMES,
  WORLD_MAPS,
  type JianghuEncounter,
} from '../data/worldContent';
import { saveManager } from '../systems/SaveManager';

const MAP_SIZE = 32;

interface AnimActor {
  id: string;
  archetype: EntityArchetype;
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  dir: Direction8;
  facingRight: boolean;
  flipLockMs: number;
  hitReactCdMs: number;
  isMoving: boolean;
  action: ActionState;
  animTime: number;
  hitFlashMs: number;
  knockZ: number;
  knockVz: number;
  container: Container;
  sprite: Sprite;
  shadow: Graphics;
  hpBarBg?: Graphics;
  hpBarFill?: Graphics;
  nameLabel?: Text;
  whiteFilter: ColorMatrixFilter;
}

interface EnemyEntity extends AnimActor {
  name: string;
  title?: string;
  level: number;
  tier: 'normal' | 'elite' | 'boss' | 'ai_red' | 'ai_rival';
  hp: number;
  maxHp: number;
  atk: number;
  alive: boolean;
  respawnTimerMs: number;
  noRespawn?: boolean;
  attackCdMs: number;
  aggroRange: number;
  homeGx: number;
  homeGy: number;
  burnTimerMs: number;
  armorBreakMs: number;
  deathFadeMs: number;
}

interface AllyActor extends AnimActor {
  name: string;
  role: 'tank' | 'dps' | 'healer' | 'soldier' | 'cart';
  hp: number;
  maxHp: number;
  atk: number;
  attackCdMs: number;
  lifeMs?: number;
}

interface LootDropEntity {
  id: string;
  item: EquipmentItem;
  gx: number;
  gy: number;
  wx: number;
  wy: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  bounces: number;
  ageMs: number;
  picked: boolean;
  container: Container;
  icon: Graphics;
  pillar: Graphics;
  labelBg: Graphics;
  labelText: Text;
  labelOffsetY: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  alpha: number;
  shape: 'circle' | 'spark' | 'leaf' | 'ring';
}

interface FloatingTextItem {
  text: Text;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  isCrit: boolean;
}

interface GroundEffect {
  container: Container;
  age: number;
  maxAge: number;
  rotateSpeed: number;
  kind: 'circle' | 'magma' | 'shockwave' | 'sword_beam';
}

interface RibbonSlash {
  gfx: Graphics;
  age: number;
  maxAge: number;
}

interface AfterimageGhost {
  sprite: Sprite;
  age: number;
  maxAge: number;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: PlayerHudSnapshot) => void;
  onLog: (entry: CombatLogEntry) => void;
  onBanner: (text: string, quality?: ItemQuality) => void;
  onEncounter: (encounter: JianghuEncounter) => void;
  onDungeonSettlement: (settlement: DungeonSettlement | null) => void;
  onNpcInteract: (mapId: MapId) => void;
}

export class GameEngine {
  private app: Application | null = null;
  private hostEl: HTMLElement;
  private callbacks: GameEngineCallbacks;

  private worldRoot = new Container();
  private groundLayer = new Container();
  private decalLayer = new Container();
  private sortLayer = new Container();
  private vfxLayer = new Container();
  private labelLayer = new Container();
  private atmosphereLayer = new Container();

  private mapTextures: MapTextureBundle | null = null;
  private mapPropSprites: Sprite[] = [];
  private brazierGlows: Array<{ g: Sprite; baseX: number; baseY: number; phase: number }> = [];
  private projectiles: Array<{ gfx: Graphics; x: number; y: number; tx: number; ty: number; age: number; maxAge: number }> = [];

  // Entities
  private hero!: AnimActor;
  private heroAuraSprite!: Sprite;
  private mountAuraGfx!: Graphics;
  private mountSprite!: Sprite;
  private petActor!: AnimActor;
  private npcActor!: AnimActor;
  private enemies: EnemyEntity[] = [];
  private allies: AllyActor[] = [];
  private lootDrops: LootDropEntity[] = [];

  // Object-pooled visual effects
  private particles: Particle[] = [];
  private particleGfx = new Graphics();
  private floatingTexts: FloatingTextItem[] = [];
  private floatingTextPool!: ObjectPool<Text>;
  private groundEffects: GroundEffect[] = [];
  private ribbonSlashes: RibbonSlash[] = [];
  private afterimages: AfterimageGhost[] = [];
  private afterimageSpawnCdMs = 0;

  // Input state
  private keysDown = new Set<string>();
  private joystickVec = { x: 0, y: 0 };
  private moveTargetGrid: { gx: number; gy: number } | null = null;
  private selectedEnemyId: string | null = null;

  // Core Player Progression State
  private playerName = '楚云飞';
  private playerTitle = '清源义士';
  private school: ClassSchool = 'wushu';
  private secondarySchool: ClassSchool | null = 'fashu';
  private playerLevel = 18;
  private playerExp = 1420;
  private playerMaxExp = 2400;
  private playerHp = 5200;
  private playerMaxHp = 5200;
  private playerMp = 660;
  private playerMaxMp = 660;
  private silver = 38640;
  private enhanceStones = 68;
  private enhancePity = 0;
  private starTier: 0 | 5 | 8 | 12 | 15 = 12;
  private soulChainsActive = 1;
  private equipped: Partial<Record<EquipSlot, EquipmentItem>> = {};
  private inventory: EquipmentItem[] = [];
  private potionHpCount = 30;
  private potionMpCount = 24;
  private potionHpCdMs = 0;
  private potionMpCdMs = 0;

  // Combat State
  private comboStep = 0;
  private comboCount = 0;
  private comboResetTimerMs = 0;
  private attackLockMs = 0;
  private whirlwindTimerMs = 0;
  private whirlwindTickMs = 0;
  private enhancedSlamMs = 0;
  private skillCds: Record<string, number> = {
    skill_charge: 0,
    skill_whirlwind: 0,
    skill_slam: 0,
    skill_ult: 0,
  };
  private autoBattle = false;
  private autoLootFilter: ItemQuality = 'white';

  // Pet & Mount State
  private petState: PetState = {
    id: 'qilin_01',
    name: QILIN_STAGES.infant.name,
    stage: 'infant',
    level: 16,
    exp: 320,
    hp: 2600,
    maxHp: 2600,
    atk: 210,
    auraCritBonus: QILIN_STAGES.infant.auraCritBonus,
    auraAtkBonus: QILIN_STAGES.infant.auraAtkBonus,
    active: true,
  };
  private petAttackCdMs = 0;
  private petFootprintTimerMs = 0;

  private mountState: MountState = { ...MOUNT_TIERS[0] };
  private unlockedMountTier = 1;

  // World, 5-Act Story & Activity Modes
  private currentMapId: MapId = 'qingyuan_village';
  private storyActIndex = 0;
  private quest: QuestProgress = {
    act: 1,
    questId: FIVE_ACT_QUESTS[0].id,
    title: FIVE_ACT_QUESTS[0].title,
    objectiveText: FIVE_ACT_QUESTS[0].objectiveText,
    currentCount: 0,
    targetCount: FIVE_ACT_QUESTS[0].targetCount,
    completed: false,
  };
  private towerMaxFloor = 1;
  private towerCurrentFloor = 1;
  private dailyCounters = {
    escortUsed: 0,
    spyUsed: 0,
    dragonLairUsed: 0,
  };
  private hiredMercenaries: string[] = [];

  // Active Mode Runtime
  private activeMode: ActiveModeBannerState = {
    kind: 'world',
    title: '清源村 · 东郊烽火',
    subtitle: '野外自由刷宝与主线推进',
    progressPct: 0,
    stageLabel: '自由探索',
  };
  private modeStage = 0;
  private modeTimerMs = 0;
  private modeStartedAt = 0;
  private modeDeaths = 0;
  private commandCdMs = 0;
  private activeQualityTier: 'white' | 'green' | 'blue' | 'purple' | 'legendary' = 'purple';
  private currentSettlement: DungeonSettlement | null = null;
  private encounterCooldownMs = 45000;

  // Save & Telemetry
  private autoSaveAccumMs = 0;
  private lastAutoSaveAt: number | null = null;
  private hitstopMs = 0;
  private shakeIntensity = 0;
  private shakeDecay = 0;
  private cameraX = 0;
  private cameraY = 0;
  private elapsedMs = 0;
  private hudEmitTimerMs = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private destroyed = false;
  private cleanupListeners: (() => void) | null = null;

  constructor(hostEl: HTMLElement, callbacks: GameEngineCallbacks) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;

    const starter = createStarterEquipment();
    const evalRes = evaluateSoulChains(starter);
    this.equipped = evalRes.updated;
    this.soulChainsActive = evalRes.activeCount;
    this.starTier = computeStarTier(this.equipped);
    this.recalcVitals(true);

    this.inventory = [
      generateEquipment(18, 'purple', 'bracer'),
      generateEquipment(18, 'green', 'boots'),
      generateEquipment(17, 'yellow', 'ring1'),
      generateEquipment(18, 'legendary', 'necklace'),
      generateEquipment(18, 'blue', 'offhand'),
    ];
  }

  public async init(): Promise<void> {
    const app = new Application();
    await app.init({
      resizeTo: this.hostEl,
      antialias: true,
      backgroundColor: 0x090b10,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    this.hostEl.appendChild(app.canvas);

    spriteAtlasManager.prewarmCore();
    await Promise.all([
      externalSpriteRegistry.preloadPilotSheets(),
      preloadExternalEnvTextures(),
    ]);

    this.floatingTextPool = new ObjectPool<Text>(
      () =>
        new Text({
          text: '',
          style: new TextStyle({
            fontFamily: 'Impact, "PingFang SC", sans-serif',
            fontSize: 22,
            fontWeight: 'bold',
            fill: 0xffffff,
            stroke: { color: 0x0b0d12, width: 4 },
          }),
        }),
      (t) => {
        t.visible = false;
        t.scale.set(1);
        t.alpha = 1;
      },
      56
    );

    this.sortLayer.sortableChildren = true;
    this.worldRoot.addChild(
      this.groundLayer,
      this.decalLayer,
      this.sortLayer,
      this.vfxLayer,
      this.labelLayer
    );
    this.vfxLayer.addChild(this.particleGfx);
    app.stage.addChild(this.worldRoot, this.atmosphereLayer);

    this.buildBaseMapGeometry();
    this.spawnCoreEntities();
    this.buildAtmosphereOverlay();
    this.bindInputEvents();

    // Attempt to restore previous auto-save seamlessly if present!
    try {
      const autoRes = await saveManager.loadSlot('auto');
      if (autoRes) {
        this.applySavePayload(autoRes.payload, false);
        this.pushLog(
          'system',
          autoRes.rolledBack
            ? '【防损回滚】检测到主档异常，已自动从 A/B 备份无损恢复进度！'
            : `【自动读档】已载入上次进度：Lv.${autoRes.payload.player.level} ${autoRes.payload.player.name}。`
        );
      } else {
        this.populateMapEntities('qingyuan_village');
        this.spawnLootDrop(16.4, 15.8, generateEquipment(18, 'purple', 'weapon'));
        this.spawnLootDrop(16.7, 15.95, generateEquipment(18, 'legendary', 'jade'));
      }
    } catch {
      this.populateMapEntities('qingyuan_village');
    }

    const hw = gridToWorld(this.hero.gx, this.hero.gy);
    this.cameraX = hw.x;
    this.cameraY = hw.y;

    this.pushLog('story', `【${WORLD_MAPS[this.currentMapId].subtitle}】${WORLD_MAPS[this.currentMapId].npcDialogue}`);

    app.ticker.add((ticker) => {
      if (this.destroyed) return;
      const dtMs = Math.min(48, ticker.deltaMS);
      this.update(dtMs);
    });

    this.emitHudSnapshot();
  }

  private buildBaseMapGeometry(biomeId: MapId = 'qingyuan_village'): void {
    // Strictly destroy previous map textures before allocating next biome (PRD 6.2.2 VRAM redline)
    if (this.mapTextures && this.mapTextures.biomeId === biomeId) return;

    // Clear all active map-scoped VFX decals & projectiles BEFORE destroying previous TextureSources
    // so PixiJS v8 never renders a Sprite backed by a destroyed TextureSource!
    for (const fx of this.groundEffects) fx.container.destroy({ children: true });
    this.groundEffects = [];
    for (const r of this.ribbonSlashes) r.gfx.destroy();
    this.ribbonSlashes = [];
    for (const pr of this.projectiles) pr.gfx.destroy();
    this.projectiles = [];
    for (const g of this.afterimages) g.sprite.destroy();
    this.afterimages = [];

    this.groundLayer.removeChildren().forEach((c) => c.destroy());
    this.mapPropSprites.forEach((s) => s.destroy());
    this.mapPropSprites = [];
    this.brazierGlows.forEach((b) => b.g.destroy());
    this.brazierGlows = [];

    const prevTex = this.mapTextures;
    this.mapTextures = createMapBiomeTextures(biomeId);
    const tex = this.mapTextures;
    if (this.heroAuraSprite) {
      this.heroAuraSprite.texture = tex.magicCircleGold;
    }
    prevTex?.destroy();

    for (let gy = 0; gy < MAP_SIZE; gy++) {
      for (let gx = 0; gx < MAP_SIZE; gx++) {
        const { x, y } = gridToWorld(gx, gy);
        const isPlaza = gx >= 11 && gx <= 19 && gy >= 11 && gy <= 19;
        const isRoad =
          Math.abs(gx - 15) <= 1 || Math.abs(gy - 15) <= 1 || (gx >= 19 && gx <= 27 && Math.abs(gy - 15) <= 2);

        // Use exact 2x2 seamless multi-tile index so adjacent Banana ground tiles stitch seamlessly!
        const quadIdx = (gx & 1) + ((gy & 1) << 1);
        let tileTex = tex.grassTiles[quadIdx % tex.grassTiles.length];
        if (isPlaza) tileTex = tex.stoneTiles[quadIdx % tex.stoneTiles.length];
        else if (isRoad) tileTex = tex.dirtTiles[quadIdx % tex.dirtTiles.length];

        const sp = new Sprite(tileTex);
        sp.anchor.set(0.5, 0.5);
        sp.position.set(x, y);
        sp.tint = tex.biomeTint;
        this.groundLayer.addChild(sp);
      }
    }

    const addProp = (texture: Sprite['texture'], gx: number, gy: number, anchorY = 0.88, scale = 1, label?: string) => {
      const { x, y } = gridToWorld(gx, gy);
      const sp = new Sprite(texture);
      sp.anchor.set(0.5, anchorY);
      sp.position.set(x, y);
      sp.scale.set(scale);
      sp.tint = tex.biomeTint;
      sp.zIndex = y;
      if (label) {
        const plaque = new Text({
          text: label,
          style: new TextStyle({
            fontFamily: '"Songti SC", "KaiTi", serif',
            fontSize: 15,
            fontWeight: 'bold',
            fill: 0xfde68a,
            stroke: { color: 0x1a0e06, width: 3 },
          }),
        });
        plaque.anchor.set(0.5, 0.5);
        plaque.position.set(0, -135);
        sp.addChild(plaque);
      }
      this.sortLayer.addChild(sp);
      this.mapPropSprites.push(sp);
      return { sp, x, y };
    };

    addProp(tex.landmark, 13.5, 11.2, 0.9, 1.02, tex.plaqueTitle);

    const brazierCoords = [
      [12.2, 13.2],
      [17.8, 13.2],
      [12.2, 18.2],
      [17.8, 18.2],
      [22.5, 13.5],
      [22.5, 17.5],
    ];
    for (const [bx, by] of brazierCoords) {
      const { x, y } = addProp(tex.brazier, bx, by, 0.86, 1.0);
      const glow = new Sprite(tex.softFireGlow);
      glow.anchor.set(0.5, 0.5);
      glow.position.set(x, y - 14);
      glow.blendMode = 'add';
      this.decalLayer.addChild(glow);
      this.brazierGlows.push({ g: glow, baseX: x, baseY: y - 14, phase: Math.random() * Math.PI * 2 });
    }

    addProp(tex.pillarProp, 14, 18.8, 0.9, 1);
    addProp(tex.pillarProp, 16.5, 18.8, 0.9, 1);

    const treeCoords: Array<[number, number, 'primary' | 'secondary']> = [
      [8.5, 9.5, 'primary'],
      [10.2, 8.2, 'secondary'],
      [18.8, 9.0, 'primary'],
      [21.4, 9.5, 'secondary'],
      [9.0, 14.5, 'secondary'],
      [8.4, 18.5, 'primary'],
      [10.5, 22.0, 'secondary'],
      [15.0, 23.0, 'primary'],
      [20.2, 22.4, 'primary'],
      [25.5, 10.5, 'primary'],
      [27.2, 12.2, 'secondary'],
      [27.5, 19.8, 'primary'],
      [24.5, 21.8, 'secondary'],
    ];
    for (const [tx, ty, kind] of treeCoords) {
      addProp(kind === 'primary' ? tex.treePrimary : tex.treeSecondary, tx, ty, 0.89, 0.95 + ((tx * 7) % 3) * 0.08);
    }
  }

  private buildAtmosphereOverlay(): void {
    const rays = new Graphics();
    rays.poly([-120, -40, 260, -40, 620, 920, 320, 920]).fill({ color: 0xffb347, alpha: 0.042 });
    rays.poly([340, -40, 640, -40, 1080, 920, 820, 920]).fill({ color: 0xff9e3d, alpha: 0.032 });
    rays.blendMode = 'add';
    this.atmosphereLayer.addChild(rays);
  }

  private createActor(archetype: EntityArchetype, id: string, gx: number, gy: number): AnimActor {
    const container = new Container();
    const shadow = new Graphics();
    shadow.ellipse(0, 2, archetype === 'boss_heifeng' ? 30 : 19, archetype === 'boss_heifeng' ? 12 : 8).fill({
      color: 0x000000,
      alpha: 0.36,
    });

    const extClip = externalSpriteRegistry.getClip(archetype, 'idle');
    const clip = extClip ?? spriteAtlasManager.getClip(archetype, 'idle', 'S');
    const sprite = new Sprite(clip.textures[0]);
    sprite.anchor.set(clip.anchorX, clip.anchorY);

    const whiteFilter = new ColorMatrixFilter();
    container.addChild(shadow, sprite);

    const pos = gridToWorld(gx, gy);
    container.position.set(pos.x, pos.y);
    container.zIndex = pos.y;
    this.sortLayer.addChild(container);

    return {
      id,
      archetype,
      gx,
      gy,
      vx: 0,
      vy: 0,
      dir: 'SE',
      facingRight: true,
      flipLockMs: 0,
      hitReactCdMs: 0,
      isMoving: false,
      action: 'idle',
      animTime: Math.random() * 2,
      hitFlashMs: 0,
      knockZ: 0,
      knockVz: 0,
      container,
      sprite,
      shadow,
      whiteFilter,
    };
  }

  private spawnCoreEntities(): void {
    this.hero = this.createActor('hero_wushu', 'player', 15.2, 15.4);

    // 15-Star Dynamic Rotating Aura
    this.heroAuraSprite = new Sprite(this.mapTextures!.magicCircleGold);
    this.heroAuraSprite.anchor.set(0.5, 0.5);
    this.heroAuraSprite.scale.set(0.52, 0.26);
    this.heroAuraSprite.blendMode = 'add';
    this.heroAuraSprite.alpha = 0.72;
    this.decalLayer.addChild(this.heroAuraSprite);

    // Mount speed ring indicator + actual War Mount sprite under hero!
    this.mountAuraGfx = new Graphics();
    this.mountAuraGfx.ellipse(0, 0, 34, 15).stroke({ color: 0x38bdf8, width: 2.5, alpha: 0.75 });
    this.mountAuraGfx.visible = false;
    this.decalLayer.addChild(this.mountAuraGfx);

    const mountClip =
      externalSpriteRegistry.getClip('mount_steed', 'idle') ??
      spriteAtlasManager.getClip('mount_steed', 'idle', 'SE');
    this.mountSprite = new Sprite(mountClip.textures[0]);
    this.mountSprite.anchor.set(mountClip.anchorX, mountClip.anchorY);
    this.mountSprite.visible = false;
    // Insert mount behind hero sprite (index 1, right above ground shadow)
    this.hero.container.addChildAt(this.mountSprite, 1);

    const heroNameText = new Text({
      text: `★${this.starTier} ${this.playerName}`,
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: 12,
        fontWeight: 'bold',
        fill: 0xfde68a,
        stroke: { color: 0x090b10, width: 3 },
      }),
    });
    heroNameText.anchor.set(0.5, 1);
    heroNameText.position.set(0, -114);
    this.hero.container.addChild(heroNameText);
    this.hero.nameLabel = heroNameText;

    // Pet Qilin
    this.petActor = this.createActor('pet_qilin_infant', 'pet_qilin', 14.0, 16.2);
    const petName = new Text({
      text: this.petState.name,
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: 11,
        fontWeight: 'bold',
        fill: 0xfdba74,
        stroke: { color: 0x090b10, width: 3 },
      }),
    });
    petName.anchor.set(0.5, 1);
    petName.position.set(0, -90);
    this.petActor.container.addChild(petName);
    this.petActor.nameLabel = petName;

    // Act Story NPC
    this.npcActor = this.createActor('npc_linqingshuang', 'npc_story', 14.2, 13.6);
    const npcLabel = new Text({
      text: '【侠女】林清霜',
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: 12,
        fontWeight: 'bold',
        fill: 0x7dd3fc,
        stroke: { color: 0x090b10, width: 3 },
      }),
    });
    npcLabel.anchor.set(0.5, 1);
    npcLabel.position.set(0, -112);
    this.npcActor.container.addChild(npcLabel);
    this.npcActor.nameLabel = npcLabel;
  }

  private clearCombatEntities(): void {
    for (const e of this.enemies) e.container.destroy({ children: true });
    this.enemies = [];
    for (const a of this.allies) a.container.destroy({ children: true });
    this.allies = [];
    this.selectedEnemyId = null;
  }

  private spawnEnemy(cfg: {
    arch: EntityArchetype;
    name: string;
    title?: string;
    level: number;
    tier: EnemyEntity['tier'];
    gx: number;
    gy: number;
    hp: number;
    atk: number;
    noRespawn?: boolean;
  }): EnemyEntity {
    const id = `en_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const base = this.createActor(cfg.arch, id, cfg.gx, cfg.gy);
    const barW = cfg.tier === 'boss' ? 76 : cfg.tier === 'elite' || cfg.tier === 'ai_red' ? 56 : 44;
    const barY = cfg.tier === 'boss' ? -152 : cfg.arch === 'bandit_brute' ? -122 : -106;

    const hpBg = new Graphics();
    hpBg.roundRect(-barW / 2, barY, barW, 5, 2).fill({ color: 0x0b0e14, alpha: 0.85 });
    const hpFill = new Graphics();
    const barColor =
      cfg.tier === 'boss'
        ? 0xf97316
        : cfg.tier === 'ai_red'
        ? 0xdc2626
        : cfg.tier === 'ai_rival'
        ? 0x38bdf8
        : cfg.tier === 'elite'
        ? 0xc084fc
        : 0xef4444;
    hpFill.roundRect(-barW / 2 + 1, barY + 1, barW - 2, 3, 1.5).fill({ color: barColor });

    const nameColor =
      cfg.tier === 'boss'
        ? 0xfb923c
        : cfg.tier === 'ai_red'
        ? 0xff4d4f
        : cfg.tier === 'ai_rival'
        ? 0x7dd3fc
        : cfg.tier === 'elite'
        ? 0xd8b4fe
        : 0xfca5a5;

    const label = new Text({
      text: cfg.title ? `【${cfg.title}】${cfg.name}` : cfg.name,
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: cfg.tier === 'boss' ? 13 : 11,
        fontWeight: 'bold',
        fill: nameColor,
        stroke: { color: 0x090b10, width: 3 },
      }),
    });
    label.anchor.set(0.5, 1);
    label.position.set(0, barY - 4);

    base.container.addChild(hpBg, hpFill, label);
    base.hpBarBg = hpBg;
    base.hpBarFill = hpFill;
    base.nameLabel = label;

    const enemy: EnemyEntity = {
      ...base,
      name: cfg.name,
      title: cfg.title,
      level: cfg.level,
      tier: cfg.tier,
      hp: cfg.hp,
      maxHp: cfg.hp,
      atk: cfg.atk,
      alive: true,
      respawnTimerMs: 0,
      noRespawn: cfg.noRespawn,
      attackCdMs: 700 + Math.random() * 600,
      aggroRange: cfg.tier === 'boss' || cfg.tier === 'ai_red' ? 7.2 : 5.2,
      homeGx: cfg.gx,
      homeGy: cfg.gy,
      burnTimerMs: 0,
      armorBreakMs: 0,
      deathFadeMs: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnAlly(cfg: {
    arch: EntityArchetype;
    name: string;
    role: AllyActor['role'];
    gx: number;
    gy: number;
    hp: number;
    atk: number;
    lifeMs?: number;
  }): AllyActor {
    const id = `ally_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const base = this.createActor(cfg.arch, id, cfg.gx, cfg.gy);
    const barY = cfg.arch === 'hero_wushu' ? -106 : -78;
    const label = new Text({
      text: cfg.role === 'cart' ? `【镖车】${cfg.name}` : `【友军】${cfg.name}`,
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: 11,
        fontWeight: 'bold',
        fill: cfg.role === 'cart' ? 0xfde047 : 0x4ade80,
        stroke: { color: 0x090b10, width: 3 },
      }),
    });
    label.anchor.set(0.5, 1);
    label.position.set(0, barY);
    base.container.addChild(label);
    base.nameLabel = label;

    const ally: AllyActor = {
      ...base,
      name: cfg.name,
      role: cfg.role,
      hp: cfg.hp,
      maxHp: cfg.hp,
      atk: cfg.atk,
      attackCdMs: 400 + Math.random() * 400,
      lifeMs: cfg.lifeMs,
    };
    this.allies.push(ally);
    return ally;
  }

  private spawnHiredMercenaries(): void {
    for (const mercId of this.hiredMercenaries) {
      const cfg = AI_MERCENARIES.find((m) => m.id === mercId);
      if (!cfg) continue;
      this.spawnAlly({
        arch: cfg.role === 'healer' ? 'npc_linqingshuang' : 'hero_wushu',
        name: cfg.name,
        role: cfg.role,
        gx: this.hero.gx - 1.4 + Math.random() * 1.2,
        gy: this.hero.gy - 1.2 + Math.random() * 1.2,
        hp: Math.round(this.playerMaxHp * 0.9),
        atk: Math.round(this.getPlayerAttackPower() * 0.45),
      });
    }
  }

  private populateMapEntities(mapId: MapId): void {
    this.clearCombatEntities();
    this.buildBaseMapGeometry(mapId);
    const mapDef = WORLD_MAPS[mapId];
    this.currentMapId = mapId;
    this.groundLayer.tint = 0xffffff;
    audioEngine.setBgmMode(mapId === 'ancient_dragon_lair' || mapId === 'jiuyou_abyss' || mapId === 'border_pass' ? 'battle' : 'peaceful');

    if (this.npcActor.nameLabel) {
      this.npcActor.nameLabel.text = `【${mapDef.npcTitle}】${mapDef.npcName}`;
    }
    this.npcActor.container.visible = true;

    const scaleMult = Math.max(1, mapDef.recommendedLevel / 15);
    const mobCoords = [
      [18.4, 14.2],
      [19.6, 16.0],
      [20.8, 14.6],
      [18.2, 17.8],
      [16.8, 19.6],
      [23.5, 15.8],
    ];
    mobCoords.forEach(([gx, gy], idx) => {
      const name = mapDef.mobNamePool[idx % mapDef.mobNamePool.length];
      this.spawnEnemy({
        arch: 'bandit_scout',
        name,
        level: Math.max(1, mapDef.recommendedLevel - 2 + (idx % 3)),
        tier: 'normal',
        gx,
        gy,
        hp: Math.round(1450 * scaleMult),
        atk: Math.round(78 * scaleMult),
      });
    });

    // 2 Elites
    const eliteCoords = [
      [21.8, 16.6],
      [22.8, 13.8],
    ];
    eliteCoords.forEach(([gx, gy], idx) => {
      this.spawnEnemy({
        arch: 'bandit_brute',
        name: mapDef.eliteNamePool[idx % mapDef.eliteNamePool.length],
        title: '精英',
        level: mapDef.recommendedLevel + 2,
        tier: 'elite',
        gx,
        gy,
        hp: Math.round(3600 * scaleMult),
        atk: Math.round(135 * scaleMult),
      });
    });

    // Act Boss
    this.spawnEnemy({
      arch: 'boss_heifeng',
      name: mapDef.bossName,
      title: mapDef.bossTitle,
      level: mapDef.bossLevel,
      tier: 'boss',
      gx: 25.0,
      gy: 15.4,
      hp: mapDef.bossHp,
      atk: Math.round(210 * scaleMult),
    });

    // Simulated MMO Jianghu AI Players (PRD 3.4): 1 Red-Name Enemy Nation PK AI + 1 Competitive Rival AI!
    const aiName1 = SIMULATED_AI_NAMES[Math.floor(Math.random() * SIMULATED_AI_NAMES.length)];
    const aiName2 = SIMULATED_AI_NAMES[(Math.floor(Math.random() * SIMULATED_AI_NAMES.length) + 5) % SIMULATED_AI_NAMES.length];
    this.spawnEnemy({
      arch: 'hero_wushu',
      name: aiName1,
      title: '齐国·红名PK',
      level: Math.max(this.playerLevel, mapDef.recommendedLevel),
      tier: 'ai_red',
      gx: 20.2,
      gy: 18.8,
      hp: Math.round(4200 * scaleMult),
      atk: Math.round(145 * scaleMult),
    });
    this.spawnEnemy({
      arch: 'hero_wushu',
      name: aiName2,
      title: '江湖侠客·抢怪',
      level: mapDef.recommendedLevel + 1,
      tier: 'ai_rival',
      gx: 17.5,
      gy: 11.8,
      hp: Math.round(3500 * scaleMult),
      atk: Math.round(120 * scaleMult),
    });

    this.spawnHiredMercenaries();

    this.activeMode = {
      kind: 'world',
      title: mapDef.name,
      subtitle: `${mapDef.subtitle} (${mapDef.levelRange})`,
      progressPct: 0,
      stageLabel: '野外自由刷宝',
    };
  }

  // =========================================================================
  // PUBLIC GAMEPLAY APIS (PHASE 2 / 3 / 4)
  // =========================================================================

  public travelToMap(mapId: MapId): void {
    audioEngine.unlock();
    this.hero.gx = 15.2;
    this.hero.gy = 15.4;
    this.moveTargetGrid = null;
    this.populateMapEntities(mapId);
    const def = WORLD_MAPS[mapId];
    this.callbacks.onBanner(`【地图传送】抵达 ${def.name}（${def.levelRange}）`, 'blue');
    this.pushLog('story', `抵达【${def.name}】 — ${def.npcName}：「${def.npcDialogue}」`);
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
  }

  public switchClass(nextSchool: ClassSchool): void {
    audioEngine.unlock();
    if (this.school === nextSchool) return;
    this.secondarySchool = this.school;
    this.school = nextSchool;
    this.recalcVitals(false);
    const def = CLASS_SCHOOLS[nextSchool];
    this.callbacks.onBanner(`【流派切换】已转修 ${def.name}（${def.archetypeTag}）`, 'purple');
    this.pushLog('system', `自由洗点双修成功：主修切换为【${def.name}】，技能与心法属性已实时生效！`);
    audioEngine.playForgeFanfare(true);
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
  }

  public equipItem(itemUid: string): void {
    const idx = this.inventory.findIndex((i) => i.uid === itemUid);
    if (idx === -1) return;
    const item = this.inventory[idx];
    const prev = this.equipped[item.slot];
    this.inventory.splice(idx, 1);
    if (prev) this.inventory.unshift(prev);
    this.equipped[item.slot] = item;
    this.refreshGearDerivedState();
    audioEngine.playPickup();
    this.pushLog('system', `已穿戴 [${QUALITY_META[item.quality].label}] ${item.name}（战力 ${item.powerScore}）。`, item.quality);
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
  }

  public salvageItem(itemUid: string): void {
    const idx = this.inventory.findIndex((i) => i.uid === itemUid);
    if (idx === -1) return;
    const item = this.inventory[idx];
    const reward = getSalvageReward(item.quality);
    this.inventory.splice(idx, 1);
    this.silver += reward.silver;
    this.enhanceStones += reward.stones;
    audioEngine.playPickup();
    this.pushLog('system', `分解 ${item.name}：获得 ${reward.silver} 银两${reward.stones > 0 ? `、升星宝石 ×${reward.stones}` : ''}。`);
    this.emitHudSnapshot();
  }

  public salvageLowQuality(maxQuality: ItemQuality): void {
    const maxRank = getQualityRank(maxQuality);
    let count = 0;
    let totalSilver = 0;
    let totalStones = 0;
    this.inventory = this.inventory.filter((item) => {
      if (getQualityRank(item.quality) <= maxRank) {
        const r = getSalvageReward(item.quality);
        totalSilver += r.silver;
        totalStones += r.stones;
        count++;
        return false;
      }
      return true;
    });
    if (count > 0) {
      this.silver += totalSilver;
      this.enhanceStones += totalStones;
      audioEngine.playPickup();
      this.pushLog('system', `一键熔炼 ${count} 件低阶装备：获得 ${totalSilver} 银两、升星宝石 ×${totalStones}！`);
      void this.triggerSilentAutoSave();
      this.emitHudSnapshot();
    }
  }

  public enhanceEquippedSlot(slot: EquipSlot, useProtectCharm: boolean): { ok: boolean; msg: string; newStars: number } {
    audioEngine.unlock();
    const item = this.equipped[slot];
    if (!item) return { ok: false, msg: '该槽位尚未穿戴装备', newStars: 0 };
    if (item.stars >= 15) return { ok: false, msg: '该装备已达满级 15 星！', newStars: 15 };

    const cost = getEnhanceCost(item.stars, this.enhancePity);
    const totalSilver = cost.silver + (useProtectCharm ? 800 : 0);
    if (this.enhanceStones < cost.stones) return { ok: false, msg: `升星宝石不足（需要 ${cost.stones} 颗）`, newStars: item.stars };
    if (this.silver < totalSilver) return { ok: false, msg: `银两不足（需要 ${totalSilver}）`, newStars: item.stars };

    this.enhanceStones -= cost.stones;
    this.silver -= totalSilver;

    const roll = Math.random() * 100;
    if (roll < cost.baseSuccessPct) {
      item.stars = Math.min(15, item.stars + 1);
      this.enhancePity = 0;
      this.refreshGearDerivedState();
      audioEngine.playForgeFanfare(true);
      if (item.stars >= 12) {
        this.callbacks.onBanner(`【神兵出世】${this.playerName} 将「${item.name}」成功砸至 ★${item.stars}！`, 'legendary');
      }
      this.pushLog('loot', `砸星成功！${item.name} 晋升至 ★${item.stars}（当前套装法阵：${this.starTier}星）！`, 'legendary');
      void this.triggerSilentAutoSave();
      this.emitHudSnapshot();
      return { ok: true, msg: item.stars === 15 ? '★ 15 星天罡神兵铸成！全服金光播报！' : `升星成功！当前已达 ★${item.stars}`, newStars: item.stars };
    } else {
      this.enhancePity++;
      if (!useProtectCharm && item.stars > 0) {
        item.stars--;
      }
      this.refreshGearDerivedState();
      audioEngine.playForgeFanfare(false);
      this.emitHudSnapshot();
      return {
        ok: false,
        msg: useProtectCharm
          ? `星辉震荡！防爆保护符抵消了掉星（保底成功率 +14%）`
          : `升星失败，星级滑落至 ★${item.stars}（保底成功率 +14%）`,
        newStars: item.stars,
      };
    }
  }

  public reforgeEquippedSlot(slot: EquipSlot): string {
    const item = this.equipped[slot];
    if (!item) return '该槽位无装备';
    if (this.silver < 1500) return '银两不足（需要 1,500）';
    this.silver -= 1500;
    this.equipped[slot] = reforgeItem(item);
    this.refreshGearDerivedState();
    audioEngine.playPickup();
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
    return `五行重铸完成！已刷新基础属性与五行归属。`;
  }

  public socketGemOnSlot(slot: EquipSlot, socketIdx: number, gemType: 'attack' | 'crit' | 'hp' | 'resist'): string {
    const item = this.equipped[slot];
    if (!item) return '该槽位无装备';
    if (this.silver < 2000) return '银两不足（需要 2,000）';
    this.silver -= 2000;
    this.equipped[slot] = socketGem(item, socketIdx, gemType, 3);
    this.refreshGearDerivedState();
    audioEngine.playForgeFanfare(true);
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
    return '魂魄宝石镶嵌成功，战力飙升！';
  }

  public inheritStarsToEquipped(targetSlot: EquipSlot, sourceInventoryUid: string): string {
    const target = this.equipped[targetSlot];
    const srcIdx = this.inventory.findIndex((i) => i.uid === sourceInventoryUid);
    if (!target || srcIdx === -1) return '请选择有效的继承来源装备';
    const { nextSource, nextTarget } = inheritStars(this.inventory[srcIdx], target);
    this.inventory[srcIdx] = nextSource;
    this.equipped[targetSlot] = nextTarget;
    this.refreshGearDerivedState();
    audioEngine.playForgeFanfare(true);
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
    return `无损继承成功！${nextTarget.name} 已继承至 ★${nextTarget.stars}！`;
  }

  public evolvePet(): string {
    const stageOrder: Array<PetState['stage']> = ['infant', 'growth', 'awakened'];
    const idx = stageOrder.indexOf(this.petState.stage);
    if (idx >= stageOrder.length - 1) return '赤炎麒麟已达最终觉醒圣兽形态！';
    const currSpec = QILIN_STAGES[this.petState.stage];
    if (this.enhanceStones < currSpec.evolveStonesCost || this.silver < currSpec.evolveSilverCost) {
      return `进化需要升星石 ×${currSpec.evolveStonesCost} 与银两 ${currSpec.evolveSilverCost.toLocaleString()}`;
    }
    this.enhanceStones -= currSpec.evolveStonesCost;
    this.silver -= currSpec.evolveSilverCost;
    const nextStage = stageOrder[idx + 1];
    const nextSpec = QILIN_STAGES[nextStage];
    this.petState = {
      ...this.petState,
      stage: nextStage,
      name: nextSpec.name,
      level: this.petState.level + 10,
      maxHp: Math.round(this.petState.maxHp * 1.7),
      hp: Math.round(this.petState.maxHp * 1.7),
      atk: Math.round(this.petState.atk * 1.65),
      auraCritBonus: nextSpec.auraCritBonus,
      auraAtkBonus: nextSpec.auraAtkBonus,
    };
    if (this.petActor.nameLabel) this.petActor.nameLabel.text = this.petState.name;
    const pw = gridToWorld(this.petActor.gx, this.petActor.gy);
    this.spawnGroundCircle(pw.x, pw.y, 1.0, 1400, 'magma');
    audioEngine.playForgeFanfare(true);
    this.callbacks.onBanner(`【神兽进化】${this.petState.name} 觉醒降世！全队光环暴涨！`, 'legendary');
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
    return `进化成功！当前形态：${this.petState.name}`;
  }

  public unlockOrEquipMount(tier: number): string {
    const m = MOUNT_TIERS.find((x) => x.tier === tier);
    if (!m) return '坐骑不存在';
    if (tier > this.unlockedMountTier) {
      if (this.silver < m.costSilver) return `解锁需要 ${m.costSilver.toLocaleString()} 银两`;
      this.silver -= m.costSilver;
      this.unlockedMountTier = tier;
      audioEngine.playForgeFanfare(true);
      this.callbacks.onBanner(`【神驹入手】成功驯服坐骑【${m.name}】！移速 +${m.speedBonusPct}%`, 'purple');
    }
    this.mountState = { ...m, mounted: true };
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
    return `已骑乘【${m.name}】（移速 +${m.speedBonusPct}%）`;
  }

  public buySupply(kind: 'hp' | 'mp' | 'stones'): string {
    if (kind === 'hp') {
      if (this.silver < 1200) return '银两不足（需要 1,200 银两）';
      this.silver -= 1200;
      this.potionHpCount += 10;
      audioEngine.playPickup();
      this.emitHudSnapshot();
      return '购买成功：获得金疮药 ×10！';
    }
    if (kind === 'mp') {
      if (this.silver < 1200) return '银两不足（需要 1,200 银两）';
      this.silver -= 1200;
      this.potionMpCount += 10;
      audioEngine.playPickup();
      this.emitHudSnapshot();
      return '购买成功：获得凝神丹 ×10！';
    }
    if (this.silver < 3500) return '银两不足（需要 3,500 银两）';
    this.silver -= 3500;
    this.enhanceStones += 10;
    audioEngine.playPickup();
    this.emitHudSnapshot();
    return '购买成功：获得完美升星宝石 ×10！';
  }

  public toggleMount(): void {
    this.mountState.mounted = !this.mountState.mounted;
    this.pushLog('system', this.mountState.mounted ? `已上马骑乘【${this.mountState.name}】，移速 +${this.mountState.speedBonusPct}%！` : '已下马步行。');
    this.emitHudSnapshot();
  }

  public toggleMercenary(mercId: string): string {
    const cfg = AI_MERCENARIES.find((m) => m.id === mercId);
    if (!cfg) return '未知佣兵';
    if (this.hiredMercenaries.includes(mercId)) {
      this.hiredMercenaries = this.hiredMercenaries.filter((id) => id !== mercId);
      this.allies = this.allies.filter((a) => {
        if (a.name === cfg.name) {
          a.container.destroy({ children: true });
          return false;
        }
        return true;
      });
      this.emitHudSnapshot();
      return `已遣散 AI 佣兵【${cfg.name}】。`;
    }
    if (this.silver < cfg.hireCostSilver) return `招募需要 ${cfg.hireCostSilver.toLocaleString()} 银两`;
    this.silver -= cfg.hireCostSilver;
    this.hiredMercenaries.push(mercId);
    this.spawnAlly({
      arch: cfg.role === 'healer' ? 'npc_linqingshuang' : 'hero_wushu',
      name: cfg.name,
      role: cfg.role,
      gx: this.hero.gx - 1.2,
      gy: this.hero.gy + 0.8,
      hp: Math.round(this.playerMaxHp * 0.9),
      atk: Math.round(this.getPlayerAttackPower() * 0.45),
    });
    audioEngine.playPickup();
    this.pushLog('system', `【佣兵入队】AI 佣兵「${cfg.name}（${cfg.roleLabel}）」已加入战场协战！`);
    this.emitHudSnapshot();
    return `成功招募【${cfg.name}】！`;
  }

  // --- ACTIVITY MODES (PRD 3.5) ---

  public startNationalWar(): void {
    audioEngine.unlock();
    audioEngine.setBgmMode('battle');
    this.clearCombatEntities();
    this.buildBaseMapGeometry('border_pass');
    this.currentMapId = 'border_pass';
    this.groundLayer.tint = 0xffffff;
    this.npcActor.container.visible = false;
    this.hero.gx = 13.5;
    this.hero.gy = 15.5;
    this.modeStage = 1;
    this.commandCdMs = 0;

    this.spawnHiredMercenaries();
    this.spawnNationalWarStage(1);
    this.callbacks.onBanner('【模拟国战·王城争夺战】千军万马集结龙牙关，全军出击！', 'legendary');
    this.pushLog('story', '【模拟国战】阶段 1/4：突破边境关隘！可使用专属指挥技能「呼叫援军」与「集中突击」！', 'legendary');
    this.emitHudSnapshot();
  }

  private spawnNationalWarStage(stage: number): void {
    const stageNames = ['', '1/4 边境关隘', '2/4 东郊桥头', '3/4 王城大门', '4/4 决战大将军王'];
    this.modeStage = stage;
    this.activeMode = {
      kind: 'national_war',
      title: '模拟国战 · 王城争夺战',
      subtitle: '攻破敌国四重防线，斩杀大将军王一统九州',
      progressPct: ((stage - 1) / 4) * 100,
      stageLabel: stageNames[stage],
      canCommandReinforcements: true,
      commandCdMs: this.commandCdMs,
    };

    // Spawn allied Chu Vanguard soldiers
    for (let i = 0; i < 4; i++) {
      this.spawnAlly({
        arch: 'hero_wushu',
        name: `楚军精锐·${i + 1}`,
        role: 'soldier',
        gx: this.hero.gx - 0.8 + (i % 2) * 1.4,
        gy: this.hero.gy - 1.8 + i * 1.1,
        hp: Math.round(this.playerMaxHp * 0.75),
        atk: Math.round(this.getPlayerAttackPower() * 0.32),
      });
    }

    const scale = 1 + stage * 0.55 + this.playerLevel * 0.04;
    for (let i = 0; i < 5; i++) {
      this.spawnEnemy({
        arch: i % 2 === 0 ? 'bandit_scout' : 'bandit_brute',
        name: stage === 4 ? '王城禁军护卫' : '齐国边关铁骑',
        title: stage >= 3 ? '国战精锐' : undefined,
        level: this.playerLevel + stage * 2,
        tier: i === 0 ? 'elite' : 'normal',
        gx: 20.5 + (i % 3) * 1.5,
        gy: 13.0 + i * 1.2,
        hp: Math.round(1600 * scale),
        atk: Math.round(80 * scale),
        noRespawn: true,
      });
    }

    if (stage === 4) {
      this.spawnEnemy({
        arch: 'boss_heifeng',
        name: '齐国大将军王',
        title: '国战终极BOSS',
        level: this.playerLevel + 8,
        tier: 'boss',
        gx: 24.5,
        gy: 15.4,
        hp: Math.round(9200 * scale),
        atk: Math.round(190 * scale),
        noRespawn: true,
      });
    }
  }

  public triggerCommanderSkill(kind: 'reinforce' | 'assault'): void {
    if (this.activeMode.kind !== 'national_war' || this.commandCdMs > 0) return;
    this.commandCdMs = 9000;
    audioEngine.playSkillCast('ult');
    this.triggerScreenShake(12);
    if (kind === 'reinforce') {
      for (let i = 0; i < 4; i++) {
        this.spawnAlly({
          arch: 'hero_wushu',
          name: `援军铁骑·${i + 1}`,
          role: 'soldier',
          gx: this.hero.gx - 1.2 + i * 0.6,
          gy: this.hero.gy - 1.5 + i * 0.9,
          hp: Math.round(this.playerMaxHp * 0.9),
          atk: Math.round(this.getPlayerAttackPower() * 0.42),
        });
      }
      this.callbacks.onBanner('【大将军令】呼叫援军！楚国精锐铁骑加入战场！', 'purple');
    } else {
      const hw = gridToWorld(this.hero.gx, this.hero.gy);
      this.spawnGroundCircle(hw.x, hw.y, 1.5, 1300, 'magma');
      this.enemies.filter((e) => e.alive).forEach((e) => this.applyDamageToEnemy(e, 2.8, true, true, false));
      this.callbacks.onBanner('【大将军令】全军集中突击！万刃破阵！', 'legendary');
    }
    this.emitHudSnapshot();
  }

  public startDemonTower(floor = this.towerMaxFloor): void {
    audioEngine.unlock();
    audioEngine.setBgmMode('battle');
    this.clearCombatEntities();
    this.buildBaseMapGeometry('jiuyou_abyss');
    this.currentMapId = 'chu_royal_city';
    this.groundLayer.tint = 0xffffff;
    this.npcActor.container.visible = false;
    this.hero.gx = 15.0;
    this.hero.gy = 15.5;
    this.towerCurrentFloor = Math.max(1, Math.min(100, floor));
    this.modeTimerMs = 60000;
    this.spawnHiredMercenaries();

    const isBossFloor = this.towerCurrentFloor % 10 === 0;
    const scale = 0.85 + this.towerCurrentFloor * 0.14;
    const count = isBossFloor ? 3 : 5;
    for (let i = 0; i < count; i++) {
      this.spawnEnemy({
        arch: i === 0 && isBossFloor ? 'boss_heifeng' : i % 2 === 0 ? 'bandit_brute' : 'bandit_scout',
        name: i === 0 && isBossFloor ? `通天塔第${this.towerCurrentFloor}层镇守妖王` : `镇妖塔魔卒`,
        title: i === 0 && isBossFloor ? '守关BOSS' : undefined,
        level: Math.max(15, this.towerCurrentFloor * 2),
        tier: i === 0 && isBossFloor ? 'boss' : 'normal',
        gx: 19.5 + (i % 3) * 1.4,
        gy: 13.5 + i * 1.0,
        hp: Math.round((i === 0 && isBossFloor ? 6500 : 1400) * scale),
        atk: Math.round(75 * scale),
        noRespawn: true,
      });
    }

    this.activeMode = {
      kind: 'demon_tower',
      title: `镇妖通天塔 · 第 ${this.towerCurrentFloor} / 100 层`,
      subtitle: isBossFloor ? '每 10 层强力守关 BOSS，产出巨量升星石！' : '限时 60 秒清空妖魔，直通下一层',
      progressPct: this.towerCurrentFloor,
      timerSec: 60,
      stageLabel: `第 ${this.towerCurrentFloor} 层`,
    };
    this.callbacks.onBanner(`【镇妖通天塔】挑战第 ${this.towerCurrentFloor} 层！`, isBossFloor ? 'legendary' : 'purple');
    this.emitHudSnapshot();
  }

  public startEscort(quality: 'white' | 'green' | 'blue' | 'purple' | 'legendary'): void {
    audioEngine.unlock();
    audioEngine.setBgmMode('battle');
    this.clearCombatEntities();
    this.buildBaseMapGeometry('phoenix_city');
    this.currentMapId = 'phoenix_city';
    this.groundLayer.tint = 0xffffff;
    this.npcActor.container.visible = false;
    this.activeQualityTier = quality;
    this.dailyCounters.escortUsed++;
    this.hero.gx = 11.5;
    this.hero.gy = 15.5;
    this.spawnHiredMercenaries();

    // Live moving escort cart!
    this.spawnAlly({
      arch: 'pet_qilin_infant',
      name: `${QUALITY_META[quality].label}楚国军饷车`,
      role: 'cart',
      gx: 12.2,
      gy: 15.5,
      hp: 99999,
      atk: 0,
    });

    // Enemy AI Hijackers ambushing along the road!
    const mult = quality === 'legendary' ? 1.8 : quality === 'purple' ? 1.4 : 1.0;
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy({
        arch: i === 0 ? 'hero_wushu' : 'bandit_scout',
        name: i === 0 ? SIMULATED_AI_NAMES[Math.floor(Math.random() * SIMULATED_AI_NAMES.length)] : '敌国劫镖悍匪',
        title: i === 0 ? '红名劫镖者' : undefined,
        level: this.playerLevel + 1,
        tier: i === 0 ? 'ai_red' : 'normal',
        gx: 18.5 + i * 1.4,
        gy: 14.5 + (i % 2) * 2.0,
        hp: Math.round(1650 * mult),
        atk: Math.round(88 * mult),
        noRespawn: true,
      });
    }

    this.activeMode = {
      kind: 'escort',
      title: `边境押镖 · ${QUALITY_META[quality].label}镖车`,
      subtitle: '击退沿途红名 AI 劫镖者，护送军饷抵达边关！',
      progressPct: 10,
      stageLabel: '护送中',
      qualityTier: quality,
    };
    this.callbacks.onBanner(`【边境押镖】护送「${QUALITY_META[quality].label}镖车」出发！小心红名劫镖！`, quality);
    this.emitHudSnapshot();
  }

  public startSpy(quality: 'white' | 'green' | 'blue' | 'purple' | 'legendary'): void {
    audioEngine.unlock();
    audioEngine.setBgmMode('battle');
    this.clearCombatEntities();
    this.buildBaseMapGeometry('chu_royal_city');
    this.currentMapId = 'chu_royal_city';
    this.groundLayer.tint = 0xffffff;
    this.npcActor.container.visible = false;
    this.activeQualityTier = quality;
    this.dailyCounters.spyUsed++;
    this.hero.gx = 13.0;
    this.hero.gy = 15.5;
    this.spawnHiredMercenaries();

    for (let i = 0; i < 4; i++) {
      this.spawnEnemy({
        arch: i === 0 ? 'bandit_brute' : 'bandit_scout',
        name: i === 0 ? '敌国太庙巡城校尉' : '敌国巡逻守卫',
        title: i === 0 ? '情报守护' : undefined,
        level: this.playerLevel + 2,
        tier: i === 0 ? 'elite' : 'normal',
        gx: 19.5 + i * 1.3,
        gy: 14.0 + (i % 3) * 1.2,
        hp: Math.round(1900 * (1 + this.playerLevel * 0.04)),
        atk: Math.round(92 * (1 + this.playerLevel * 0.03)),
        noRespawn: true,
      });
    }

    this.activeMode = {
      kind: 'spy',
      title: `刺探国情 · ${QUALITY_META[quality].label}级情报`,
      subtitle: '击杀敌国巡逻守卫夺取机密国情情报！',
      progressPct: 20,
      stageLabel: '潜入刺探中',
      qualityTier: quality,
    };
    this.callbacks.onBanner(`【刺探国情】潜入敌国城池夺取「${QUALITY_META[quality].label}情报」！`, quality);
    this.emitHudSnapshot();
  }

  public startDragonLair(): void {
    audioEngine.unlock();
    audioEngine.setBgmMode('battle');
    this.clearCombatEntities();
    this.buildBaseMapGeometry('ancient_dragon_lair');
    this.currentMapId = 'ancient_dragon_lair';
    this.groundLayer.tint = 0xffffff;
    this.npcActor.container.visible = false;
    this.dailyCounters.dragonLairUsed++;
    this.hero.gx = 13.5;
    this.hero.gy = 15.5;
    this.modeStartedAt = Date.now();
    this.modeDeaths = 0;
    this.spawnHiredMercenaries();
    this.spawnDragonLairRoom(1);
    this.callbacks.onBanner('【核心副本·远古龙穴】进入四重熔岩地牢！通关开启 SSS 翻牌大奖！', 'legendary');
    this.emitHudSnapshot();
  }

  private spawnDragonLairRoom(room: number): void {
    const names = ['', '1/4 龙穴入口', '2/4 守卫祭坛小BOSS', '3/4 熔岩秘脉机关', '4/4 远古炎龙·焚天'];
    this.modeStage = room;
    this.activeMode = {
      kind: 'dragon_lair',
      title: '远古龙穴 · 多房间秘境',
      subtitle: '逐层击破龙裔守卫，斩杀远古炎龙获 SSS 翻牌结算',
      progressPct: ((room - 1) / 4) * 100,
      stageLabel: names[room],
    };

    const scale = 1.0 + room * 0.4 + this.playerLevel * 0.05;
    if (room === 1 || room === 3) {
      for (let i = 0; i < 4; i++) {
        this.spawnEnemy({
          arch: i % 2 === 0 ? 'bandit_brute' : 'bandit_scout',
          name: room === 1 ? '龙裔火焰卫' : '熔岩秘脉机关守卫',
          level: this.playerLevel + room * 2,
          tier: i === 0 ? 'elite' : 'normal',
          gx: 19.5 + i * 1.2,
          gy: 14.0 + (i % 3) * 1.3,
          hp: Math.round(1700 * scale),
          atk: Math.round(90 * scale),
          noRespawn: true,
        });
      }
    } else if (room === 2) {
      this.spawnEnemy({
        arch: 'boss_heifeng',
        name: '守卫祭坛统领',
        title: '祭坛小BOSS',
        level: this.playerLevel + 4,
        tier: 'boss',
        gx: 22.0,
        gy: 15.4,
        hp: Math.round(5400 * scale),
        atk: Math.round(145 * scale),
        noRespawn: true,
      });
    } else {
      this.spawnEnemy({
        arch: 'boss_heifeng',
        name: '远古炎龙·焚天',
        title: '远古龙穴终极BOSS',
        level: this.playerLevel + 8,
        tier: 'boss',
        gx: 23.8,
        gy: 15.4,
        hp: Math.round(9800 * scale),
        atk: Math.round(205 * scale),
        noRespawn: true,
      });
    }
  }

  public pickDungeonCard(index: number): void {
    if (!this.currentSettlement || this.currentSettlement.picksRemaining <= 0) return;
    const card = this.currentSettlement.cards[index];
    if (!card || card.flipped) return;
    card.flipped = true;
    this.currentSettlement.picksRemaining--;

    if (card.item) {
      this.inventory.unshift(card.item);
      this.pushLog('loot', `【龙穴翻牌】翻出神装：[${QUALITY_META[card.item.quality].label}] ${card.item.name}！`, card.item.quality);
    }
    if (card.stones) {
      this.enhanceStones += card.stones;
      this.pushLog('loot', `【龙穴翻牌】翻出完美升星宝石 ×${card.stones}！`, 'purple');
    }
    if (card.silver) {
      this.silver += card.silver;
      this.pushLog('loot', `【龙穴翻牌】翻出秘境宝银 ${card.silver.toLocaleString()} 两！`, 'yellow');
    }
    audioEngine.playForgeFanfare(true);
    this.callbacks.onDungeonSettlement({ ...this.currentSettlement, cards: [...this.currentSettlement.cards] });
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
  }

  public closeDungeonSettlement(): void {
    this.currentSettlement = null;
    this.callbacks.onDungeonSettlement(null);
    this.travelToMap('qingyuan_village');
  }

  public resolveEncounter(encounter: JianghuEncounter, chooseA: boolean): void {
    if (chooseA) {
      if (this.silver < encounter.optionA.costSilver) {
        this.pushLog('system', `银两不足，未能触发奇遇豪礼。`);
        return;
      }
      this.silver -= encounter.optionA.costSilver;
      this.enhanceStones += encounter.optionA.rewardStones;
      if (encounter.optionA.rewardEquipQuality) {
        const eq = generateEquipment(this.playerLevel + 2, encounter.optionA.rewardEquipQuality);
        this.spawnLootDrop(this.hero.gx + 0.9, this.hero.gy + 0.6, eq);
      }
      this.pushLog('story', `【${encounter.title}】${encounter.optionA.rewardText}`, 'legendary');
      audioEngine.playForgeFanfare(true);
    } else {
      this.silver += 3500;
      this.enhanceStones += 2;
      this.pushLog('story', `【${encounter.title}】${encounter.optionB.rewardText}`);
      audioEngine.playPickup();
    }
    void this.triggerSilentAutoSave();
    this.emitHudSnapshot();
  }

  public exitActivityToWorld(): void {
    this.travelToMap(this.currentMapId === 'ancient_dragon_lair' ? 'qingyuan_village' : this.currentMapId);
  }

  // --- SAVE / LOAD PAYLOAD (PRD 3.6) ---

  public buildSavePayload(): SavePayloadV1 {
    return {
      schemaVersion: 1,
      savedAt: Date.now(),
      checksum: '',
      player: {
        name: this.playerName,
        school: this.school,
        level: this.playerLevel,
        exp: this.playerExp,
        hp: Math.round(this.playerHp),
        mp: Math.round(this.playerMp),
        silver: this.silver,
        enhanceStones: this.enhanceStones,
        mapId: this.currentMapId,
        gx: Number(this.hero?.gx?.toFixed(2) ?? 15.2),
        gy: Number(this.hero?.gy?.toFixed(2) ?? 15.4),
      },
      equipped: this.equipped,
      inventory: this.inventory,
      pet: this.petState,
      mount: this.mountState,
      quest: this.quest,
      towerMaxFloor: this.towerMaxFloor,
      dailyCounters: { ...this.dailyCounters },
      settings: {
        uiTheme: 'obsidian_gold',
        layoutMode: 'auto',
        muted: audioEngine.muted,
        autoLootFilter: this.autoLootFilter,
      },
    };
  }

  public applySavePayload(payload: SavePayloadV1, notify = true): void {
    this.playerName = payload.player.name || '楚云飞';
    this.school = payload.player.school || 'wushu';
    this.playerLevel = payload.player.level || 18;
    this.playerExp = payload.player.exp || 0;
    this.playerMaxExp = Math.round(2400 * Math.pow(1.16, Math.max(0, this.playerLevel - 18)));
    this.silver = payload.player.silver ?? 30000;
    this.enhanceStones = payload.player.enhanceStones ?? 40;
    this.equipped = payload.equipped || createStarterEquipment();
    this.inventory = payload.inventory || [];
    this.petState = payload.pet || this.petState;
    this.mountState = payload.mount || this.mountState;
    this.quest = payload.quest || this.quest;
    this.towerMaxFloor = payload.towerMaxFloor ?? 1;
    this.dailyCounters = payload.dailyCounters ?? this.dailyCounters;
    this.autoLootFilter = payload.settings?.autoLootFilter ?? 'white';

    this.refreshGearDerivedState();
    this.playerHp = Math.min(this.playerMaxHp, Math.max(100, payload.player.hp || this.playerMaxHp));
    this.playerMp = Math.min(this.playerMaxMp, Math.max(50, payload.player.mp || this.playerMaxMp));

    if (this.hero) {
      this.hero.gx = payload.player.gx || 15.2;
      this.hero.gy = payload.player.gy || 15.4;
      this.populateMapEntities(payload.player.mapId || 'qingyuan_village');
    }
    if (this.petActor?.nameLabel) this.petActor.nameLabel.text = this.petState.name;

    if (notify) {
      this.callbacks.onBanner(`【读取存档成功】欢迎归来，Lv.${this.playerLevel} ${this.playerName}！`, 'purple');
      audioEngine.playForgeFanfare(true);
    }
    this.emitHudSnapshot();
  }

  public async triggerSilentAutoSave(): Promise<void> {
    try {
      const payload = this.buildSavePayload();
      await saveManager.saveSlot('auto', payload, {
        powerScore: this.computePowerScore(),
        mapName: WORLD_MAPS[this.currentMapId].name,
        starTier: this.starTier,
      });
      this.lastAutoSaveAt = Date.now();
    } catch {
      // ignore background quota errors
    }
  }

  // --- INPUT & COMBAT CORE ---

  private bindInputEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      audioEngine.unlock();
      const k = e.key.toLowerCase();
      this.keysDown.add(k);

      if (k === '1' || k === 'q') this.castSkill('skill_charge');
      else if (k === '2' || k === 'w') this.castSkill('skill_whirlwind');
      else if (k === '3' || k === 'e') this.castSkill('skill_slam');
      else if (k === '4' || k === 'r') this.castSkill('skill_ult');
      else if (k === ' ' || k === 'j') {
        e.preventDefault();
        this.performBasicAttack();
      } else if (k === 'tab') {
        e.preventDefault();
        this.cycleTarget();
      } else if (k === 'f1') {
        e.preventDefault();
        this.useHpPotion();
      } else if (k === 'f2') {
        e.preventDefault();
        this.useMpPotion();
      } else if (k === 'f') {
        this.pickupNearbyLoot(true);
      } else if (k === 't') {
        this.toggleMount();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => this.keysDown.delete(e.key.toLowerCase());

    const onPointerDown = (e: PointerEvent) => {
      if (!this.app || e.target !== this.app.canvas) return;
      audioEngine.unlock();
      const rect = this.app.canvas.getBoundingClientRect();
      const wx = e.clientX - rect.left - this.worldRoot.position.x;
      const wy = e.clientY - rect.top - this.worldRoot.position.y;

    // 1. Check Story NPC click -> open Story Lore & Apothecary Shop modal
    if (this.npcActor.container.visible) {
      const npcDist = Math.hypot(wx - this.npcActor.container.position.x, wy - (this.npcActor.container.position.y - 42));
      if (npcDist < 54) {
        this.callbacks.onNpcInteract(this.currentMapId);
        return;
      }
    }

    for (const drop of this.lootDrops) {
        if (drop.picked) continue;
        if (Math.hypot(wx - drop.wx, wy - (drop.wy - drop.z - 10)) < 42) {
          this.collectLoot(drop);
          return;
        }
      }

      let clickedEnemy: EnemyEntity | null = null;
      let bestD = 56;
      for (const en of this.enemies) {
        if (!en.alive) continue;
        const dist = Math.hypot(wx - en.container.position.x, wy - (en.container.position.y - 36));
        if (dist < bestD) {
          bestD = dist;
          clickedEnemy = en;
        }
      }

      if (clickedEnemy) {
        this.selectedEnemyId = clickedEnemy.id;
        const gDist = Math.hypot(clickedEnemy.gx - this.hero.gx, clickedEnemy.gy - this.hero.gy);
        const attackRange = this.school === 'wushu' ? 2.45 : 5.2;
        if (gDist <= attackRange) this.performBasicAttack();
        else this.moveTargetGrid = { gx: clickedEnemy.gx, gy: clickedEnemy.gy };
        return;
      }

      const { gx, gy } = worldToGrid(wx, wy);
      this.moveTargetGrid = {
        gx: Math.max(4, Math.min(MAP_SIZE - 4, gx)),
        gy: Math.max(4, Math.min(MAP_SIZE - 4, gy)),
      };
      this.spawnClickRipple(wx, wy);
    };

    const onVisChange = () => {
      if (document.visibilityState === 'hidden') void this.triggerSilentAutoSave();
    };
    const onBeforeUnload = () => {
      void this.triggerSilentAutoSave();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('beforeunload', onBeforeUnload);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }

  public setJoystickVector(x: number, y: number): void {
    audioEngine.unlock();
    this.joystickVec.x = x;
    this.joystickVec.y = y;
    if (Math.hypot(x, y) > 0.1) this.moveTargetGrid = null;
  }

  public setAutoBattle(enabled: boolean): void {
    this.autoBattle = enabled;
    this.pushLog('system', enabled ? '已开启【智能挂机刷怪】与自动连招。' : '已切换为手动精准操控。');
    this.emitHudSnapshot();
  }

  public setAutoLootFilter(quality: ItemQuality): void {
    this.autoLootFilter = quality;
    this.pushLog('system', `拾取过滤已设为：自动拾取【${QUALITY_META[quality].label}】及以上品质装备。`);
    this.emitHudSnapshot();
  }

  public spawnDemoLootWave(): void {
    audioEngine.unlock();
    const qualities: ItemQuality[] = ['purple', 'legendary', 'green', 'purple'];
    qualities.forEach((q, idx) => {
      const a = (idx / qualities.length) * Math.PI * 2;
      this.spawnLootDrop(this.hero.gx + Math.cos(a) * 1.4, this.hero.gy + Math.sin(a) * 1.4, generateEquipment(this.playerLevel, q));
    });
  }

  public useHpPotion(): void {
    if (this.potionHpCdMs > 0 || this.potionHpCount <= 0) return;
    this.potionHpCount--;
    this.potionHpCdMs = 2800;
    const heal = Math.round(this.playerMaxHp * 0.38);
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
    const pos = gridToWorld(this.hero.gx, this.hero.gy);
    this.spawnFloatingText(pos.x, pos.y - 72, `+${heal} HP`, false, 0x4ade80);
    audioEngine.playPickup();
    this.emitHudSnapshot();
  }

  public useMpPotion(): void {
    if (this.potionMpCdMs > 0 || this.potionMpCount <= 0) return;
    this.potionMpCount--;
    this.potionMpCdMs = 2800;
    const mana = Math.round(this.playerMaxMp * 0.45);
    this.playerMp = Math.min(this.playerMaxMp, this.playerMp + mana);
    const pos = gridToWorld(this.hero.gx, this.hero.gy);
    this.spawnFloatingText(pos.x, pos.y - 72, `+${mana} MP`, false, 0x38bdf8);
    audioEngine.playPickup();
    this.emitHudSnapshot();
  }

  public cycleTarget(): void {
    const alive = this.enemies
      .filter((e) => e.alive)
      .sort((a, b) => {
        const score = (e: EnemyEntity) =>
          Math.hypot(e.gx - this.hero.gx, e.gy - this.hero.gy) +
          (e.tier === 'boss' ? -4 : e.tier === 'ai_red' ? -3 : e.tier === 'elite' ? -1.5 : 0);
        return score(a) - score(b);
      });
    if (alive.length === 0) {
      this.selectedEnemyId = null;
      return;
    }
    const idx = alive.findIndex((e) => e.id === this.selectedEnemyId);
    this.selectedEnemyId = alive[(idx + 1) % alive.length].id;
    this.emitHudSnapshot();
  }

  private smartLockTarget(): EnemyEntity | null {
    const alive = this.enemies.filter((e) => e.alive);
    if (alive.length === 0) return null;
    let best = alive[0];
    let bestScore = Infinity;
    for (const e of alive) {
      const d = Math.hypot(e.gx - this.hero.gx, e.gy - this.hero.gy);
      const bias = e.tier === 'boss' && d < 9 ? -4.5 : e.tier === 'ai_red' && d < 8 ? -3.5 : e.tier === 'elite' && d < 7 ? -2 : 0;
      if (d + bias < bestScore) {
        bestScore = d + bias;
        best = e;
      }
    }
    this.selectedEnemyId = best.id;
    return best;
  }

  public performBasicAttack(): void {
    audioEngine.unlock();
    if (this.attackLockMs > 0 || this.whirlwindTimerMs > 0) return;

    const isRanged = this.school !== 'wushu';
    const range = isRanged ? 5.6 : 2.7;
    const target = this.getActiveOrNearestEnemy(range + 1.2);
    if (target) {
      this.faceGridTarget(this.hero, target.gx, target.gy);
      this.selectedEnemyId = target.id;
    }

    this.comboStep = (this.comboStep % 3) + 1;
    this.setAction(this.hero, this.comboStep === 1 ? 'combo1' : this.comboStep === 2 ? 'combo2' : 'combo3');
    this.attackLockMs = this.comboStep === 3 ? 350 : 260;
    audioEngine.playSwordSwing(this.comboStep);

    const schoolDef = CLASS_SCHOOLS[this.school];
    const heroPos = gridToWorld(this.hero.gx, this.hero.gy);
    const accentHex = parseInt(schoolDef.color.replace('#', ''), 16);
    this.spawnWeaponRibbon(heroPos.x, heroPos.y - 32, this.comboStep === 3 ? 74 : 56, accentHex, this.comboStep === 2);

    const dmgMult = this.comboStep === 3 ? 1.52 : this.comboStep === 2 ? 1.18 : 1.0;
    if (isRanged && target) {
      const tw = gridToWorld(target.gx, target.gy);
      this.spawnClassProjectile(heroPos.x, heroPos.y - 36, tw.x, tw.y - 32, accentHex);
      this.applyDamageToEnemy(target, dmgMult, false, this.comboStep === 3, false);
    } else {
      const hits = this.getEnemiesInRadius(this.hero.gx, this.hero.gy, 2.75);
      hits.forEach((en) => this.applyDamageToEnemy(en, dmgMult, false, this.comboStep === 3, false));
    }
  }

  public castSkill(skillId: string): void {
    audioEngine.unlock();
    const schoolDef = CLASS_SCHOOLS[this.school];
    const def = schoolDef.hotbarSkills.find((s) => s.id === skillId);
    if (!def) return;
    if ((this.skillCds[skillId] ?? 0) > 0) return;
    if (this.playerMp < def.mpCost) {
      this.pushLog('combat', `内力不足，无法施放【${def.name}】（按 F2 服用凝神丹）`);
      return;
    }

    this.playerMp = Math.max(0, this.playerMp - def.mpCost);
    this.skillCds[skillId] = def.cooldownMs;

    const target = this.getActiveOrNearestEnemy(def.range + 2.5);
    if (target) {
      this.faceGridTarget(this.hero, target.gx, target.gy);
      this.selectedEnemyId = target.id;
    }

    const heroPos = gridToWorld(this.hero.gx, this.hero.gy);
    const accentHex = parseInt(def.accentColor.replace('#', ''), 16);

    if (skillId === 'skill_charge') {
      this.setAction(this.hero, 'skill_charge');
      this.attackLockMs = 320;
      audioEngine.playSkillCast('charge');

      let dx = 1;
      let dy = 0;
      if (target) {
        const dist = Math.hypot(target.gx - this.hero.gx, target.gy - this.hero.gy);
        if (dist > 0.2) {
          dx = (target.gx - this.hero.gx) / dist;
          dy = (target.gy - this.hero.gy) / dist;
        }
      }
      const dashDist = this.school === 'wushu' ? Math.min(3.5, target ? Math.max(1.2, Math.hypot(target.gx - this.hero.gx, target.gy - this.hero.gy) - 0.9) : 2.6) : 1.4;
      const startW = gridToWorld(this.hero.gx, this.hero.gy);
      this.hero.gx = Math.max(4, Math.min(MAP_SIZE - 4, this.hero.gx + dx * dashDist));
      this.hero.gy = Math.max(4, Math.min(MAP_SIZE - 4, this.hero.gy + dy * dashDist));
      const endW = gridToWorld(this.hero.gx, this.hero.gy);

      for (let g = 0; g < 5; g++) {
        const p = g / 5;
        this.spawnAfterimageAt(this.hero, startW.x + (endW.x - startW.x) * p, startW.y + (endW.y - startW.y) * p, accentHex, 0.62 - p * 0.1);
      }
      this.spawnWeaponRibbon(endW.x, endW.y - 30, 80, accentHex, false);

      const centerGx = this.school === 'wushu' ? this.hero.gx : target?.gx ?? this.hero.gx;
      const centerGy = this.school === 'wushu' ? this.hero.gy : target?.gy ?? this.hero.gy;
      const hits = this.getEnemiesInRadius(centerGx, centerGy, Math.max(2.6, def.aoeRadius));
      if (hits.length > 0) {
        this.enhancedSlamMs = 3600;
        this.spawnFloatingText(endW.x, endW.y - 92, `${def.name} · 必爆印记!`, true, accentHex);
      }
      hits.forEach((en) => this.applyDamageToEnemy(en, def.damageMultiplier, false, true, false));
    } else if (skillId === 'skill_whirlwind') {
      this.whirlwindTimerMs = 1350;
      this.whirlwindTickMs = 0;
      this.setAction(this.hero, 'skill_whirlwind');
      audioEngine.playSkillCast('whirlwind');
      this.spawnGroundCircle(heroPos.x, heroPos.y, 0.85, 1350, 'circle');
    } else if (skillId === 'skill_slam') {
      const isEnhanced = this.enhancedSlamMs > 0;
      this.enhancedSlamMs = 0;
      this.setAction(this.hero, 'skill_slam');
      this.attackLockMs = 430;
      audioEngine.playSkillCast('slam');
      this.triggerScreenShake(isEnhanced ? 13 : 8);

      const cx = this.school === 'wushu' ? this.hero.gx : target?.gx ?? this.hero.gx;
      const cy = this.school === 'wushu' ? this.hero.gy : target?.gy ?? this.hero.gy;
      const cw = gridToWorld(cx, cy);

      this.spawnGroundCircle(cw.x, cw.y, isEnhanced ? 1.2 : 0.9, 1150, isEnhanced ? 'magma' : 'shockwave');
      this.spawnWeaponRibbon(heroPos.x, heroPos.y - 30, 96, isEnhanced ? 0xff6b2b : accentHex, false);

      for (let i = 0; i < (isEnhanced ? 32 : 18); i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 190;
        this.spawnParticle(cw.x, cw.y - 10, Math.cos(ang) * spd, Math.sin(ang) * spd * 0.55 - 90, isEnhanced ? 0xff5722 : accentHex, 5, 520, 'spark');
      }

      const hits = this.getEnemiesInRadius(cx, cy, isEnhanced ? def.aoeRadius + 0.9 : def.aoeRadius);
      hits.forEach((en) => {
        en.knockVz = isEnhanced ? 260 : 180;
        if (isEnhanced) en.burnTimerMs = 3500;
        this.applyDamageToEnemy(en, def.damageMultiplier * (isEnhanced ? 1.35 : 1), isEnhanced, true, isEnhanced);
      });
    } else if (skillId === 'skill_ult') {
      this.setAction(this.hero, 'skill_ult');
      this.attackLockMs = 600;
      audioEngine.playSkillCast('ult');
      this.triggerScreenShake(18);
      this.hitstopMs = 50;

      if (this.school === 'xianshu' || this.school === 'zhaohuan') {
        const heal = Math.round(this.playerMaxHp * 0.35);
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
        this.spawnFloatingText(heroPos.x, heroPos.y - 90, `+${heal} 圣光回血`, true, 0x4ade80);
      }

      this.spawnGroundCircle(heroPos.x, heroPos.y, 1.55, 1600, 'circle');
      this.spawnGroundCircle(heroPos.x, heroPos.y, 1.4, 1400, 'magma');
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 48 + Math.random() * 145;
        this.spawnSwordBeam(heroPos.x + Math.cos(ang) * dist, heroPos.y + Math.sin(ang) * dist * 0.52);
      }

      const hits = this.getEnemiesInRadius(this.hero.gx, this.hero.gy, def.aoeRadius);
      hits.forEach((en) => {
        en.knockVz = 280;
        en.burnTimerMs = 4500;
        this.applyDamageToEnemy(en, def.damageMultiplier, true, true, true);
      });
      this.callbacks.onBanner(`【无双觉醒】${def.name} · 荡平九州！`, 'legendary');
    }
    this.emitHudSnapshot();
  }

  private refreshGearDerivedState(): void {
    const res = evaluateSoulChains(this.equipped);
    this.equipped = res.updated;
    this.soulChainsActive = res.activeCount;
    this.starTier = computeStarTier(this.equipped);
    this.recalcVitals(false);
    if (this.hero?.nameLabel) {
      this.hero.nameLabel.text = this.starTier > 0 ? `★${this.starTier} ${this.playerName}` : this.playerName;
    }
  }

  private recalcVitals(fillToMax: boolean): void {
    const cls = CLASS_SCHOOLS[this.school];
    const gear = computeAggregatedGearStats(this.equipped);
    const passiveHpPct = cls.passives.reduce((a, p) => a + (p.hpPct ?? 0), 0);
    this.playerMaxHp = Math.round((2400 + this.playerLevel * 185 + gear.hp) * cls.statGrowth.hp * (1 + passiveHpPct / 100));
    this.playerMaxMp = Math.round(480 + this.playerLevel * 14);
    if (fillToMax) {
      this.playerHp = this.playerMaxHp;
      this.playerMp = this.playerMaxMp;
    } else {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp);
      this.playerMp = Math.min(this.playerMaxMp, this.playerMp);
    }
  }

  private getPlayerAttackPower(): number {
    const cls = CLASS_SCHOOLS[this.school];
    const gear = computeAggregatedGearStats(this.equipped);
    const passiveAtkPct = cls.passives.reduce((a, p) => a + (p.atkPct ?? 0), 0);
    const raw = (210 + this.playerLevel * 22 + gear.atk) * cls.statGrowth.atk;
    return Math.round(raw * (1 + (passiveAtkPct + this.petState.auraAtkBonus + gear.dmgIncreasePct) / 100));
  }

  private getPlayerDefense(): number {
    const cls = CLASS_SCHOOLS[this.school];
    const gear = computeAggregatedGearStats(this.equipped);
    const passiveDefPct = cls.passives.reduce((a, p) => a + (p.defPct ?? 0), 0);
    return Math.round((110 + this.playerLevel * 12 + gear.def) * cls.statGrowth.def * (1 + passiveDefPct / 100));
  }

  private getPlayerCritRate(): number {
    const cls = CLASS_SCHOOLS[this.school];
    const gear = computeAggregatedGearStats(this.equipped);
    const passiveCrit = cls.passives.reduce((a, p) => a + (p.critBonus ?? 0), 0);
    return Number(Math.min(92, (16 + gear.critRate + passiveCrit + this.petState.auraCritBonus) * cls.statGrowth.crit).toFixed(1));
  }

  private applyDamageToEnemy(
    en: EnemyEntity,
    multiplier: number,
    forceCrit: boolean,
    isHeavy: boolean,
    isUltimate: boolean
  ): void {
    if (!en.alive) return;
    const baseAtk = this.getPlayerAttackPower();
    const isCrit = forceCrit || Math.random() * 100 < this.getPlayerCritRate();
    const armorBreakBonus = en.armorBreakMs > 0 ? 1.25 : 1.0;
    const gear = computeAggregatedGearStats(this.equipped);
    const ignoreBonus = 1 + gear.ignoreDefPct / 120;
    const dmg = Math.round(baseAtk * multiplier * armorBreakBonus * ignoreBonus * (0.92 + Math.random() * 0.16) * (isCrit ? 1.95 : 1.0));

    en.hp = Math.max(0, en.hp - dmg);
    en.hitFlashMs = 95;

    // Lifesteal from passives
    const cls = CLASS_SCHOOLS[this.school];
    const lsPct = cls.passives.reduce((a, p) => a + (p.lifestealPct ?? 0), 0);
    if (lsPct > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmg * (lsPct / 100)));
    }

    this.comboCount++;
    this.comboResetTimerMs = 4200;

    if (isCrit || isHeavy) {
      this.hitstopMs = Math.max(this.hitstopMs, isUltimate ? 50 : isCrit ? 40 : 32);
      this.triggerScreenShake(isUltimate ? 16 : isCrit ? 7.5 : 4.5);
    }
    audioEngine.playHit(isCrit, isHeavy || isUltimate);

    const pos = gridToWorld(en.gx, en.gy);
    this.spawnFloatingText(
      pos.x + (Math.random() - 0.5) * 26,
      pos.y - (en.tier === 'boss' ? 92 : 66),
      isCrit ? `CRIT! ${dmg}` : `${dmg}`,
      isCrit,
      isCrit ? 0xfde047 : isHeavy ? 0xfb923c : 0xf8fafc
    );

    for (let i = 0; i < (isCrit ? 12 : 6); i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.spawnParticle(pos.x, pos.y - 30, Math.cos(ang) * spd, Math.sin(ang) * spd - 45, isCrit ? 0xfde047 : 0xf97316, isCrit ? 4.2 : 3, 340, 'spark');
    }

    if (en.hp <= 0) this.handleEnemyDeath(en);
    else if (en.action !== 'death' && en.action !== 'combo1' && en.hitReactCdMs <= 0) {
      en.hitReactCdMs = 550;
      this.setAction(en, 'hit');
    }
  }

  private handleEnemyDeath(en: EnemyEntity): void {
    en.alive = false;
    en.deathFadeMs = 1300;
    en.respawnTimerMs = en.noRespawn ? 99999999 : en.tier === 'boss' ? 14000 : 7500;
    this.setAction(en, 'death');

    // PK Broadcast for Red-Name / Rival AI Player Kills (PRD 3.4)!
    if (en.tier === 'ai_red' || en.tier === 'ai_rival') {
      this.callbacks.onBanner(`【江湖快报】${this.playerName} 在 ${WORLD_MAPS[this.currentMapId].name} 斩杀红名玩家「${en.name}」，爆出其随身极品！`, 'purple');
      this.pushLog('pk', `【击杀爆装】你击败了敌对玩家【${en.name}】，对方爆落高阶装备与大量升星石！`, 'purple');
      this.spawnLootDrop(en.gx, en.gy, generateEquipment(en.level + 1, Math.random() < 0.35 ? 'legendary' : 'purple'));
    }

    if (en.tier === 'boss') {
      this.triggerScreenShake(18);
      this.hitstopMs = 55;
      this.callbacks.onBanner(`【首领斩杀】击溃「${en.name}」，满屏神装冲天光柱！`, 'legendary');
      this.advanceMainStoryIfMatched(en.name);
      void this.triggerSilentAutoSave();
    }

    // Rewards
    const expGain = en.tier === 'boss' ? 1250 : en.tier === 'ai_red' ? 620 : en.tier === 'elite' ? 380 : 145;
    const silverGain = en.tier === 'boss' ? 3800 : en.tier === 'ai_red' ? 1600 : en.tier === 'elite' ? 760 : 210;
    this.playerExp += expGain;
    this.silver += silverGain;
    this.enhanceStones += en.tier === 'boss' ? 10 : en.tier === 'ai_red' ? 5 : en.tier === 'elite' ? 3 : Math.random() < 0.4 ? 1 : 0;

    while (this.playerExp >= this.playerMaxExp) {
      this.playerExp -= this.playerMaxExp;
      this.playerLevel = Math.min(200, this.playerLevel + 1);
      this.playerMaxExp = Math.round(this.playerMaxExp * 1.18);
      this.recalcVitals(true);
      const hpPos = gridToWorld(this.hero.gx, this.hero.gy);
      this.spawnGroundCircle(hpPos.x, hpPos.y, 1.05, 1200, 'circle');
      this.callbacks.onBanner(`【境界突破】晋升 Lv.${this.playerLevel}！全属性大幅增长`, 'purple');
      audioEngine.playForgeFanfare(true);
    }

    // Loot explosion
    const dropCount = en.tier === 'boss' ? 5 : en.tier === 'elite' ? 2 : Math.random() < 0.72 ? 1 : 0;
    for (let i = 0; i < dropCount; i++) {
      const forcedQ =
        en.tier === 'boss' && i === 0 ? 'legendary' : en.tier === 'boss' && i === 1 ? 'purple' : undefined;
      this.spawnLootDrop(en.gx + (Math.random() - 0.5) * 0.6, en.gy + (Math.random() - 0.5) * 0.6, generateEquipment(en.level, forcedQ));
    }

    if (this.selectedEnemyId === en.id) this.selectedEnemyId = null;

    // Check Activity Mode Wave/Stage Completion!
    this.checkActivityModeProgression();

    // Small chance to trigger Random Jianghu Encounter in open world (PRD 2.2)
    if (this.activeMode.kind === 'world' && this.encounterCooldownMs <= 0 && Math.random() < 0.12) {
      this.encounterCooldownMs = 95000;
      const enc = JIANGHU_ENCOUNTERS[Math.floor(Math.random() * JIANGHU_ENCOUNTERS.length)];
      this.callbacks.onEncounter(enc);
    }
  }

  private advanceMainStoryIfMatched(killedBossName: string): void {
    const step = FIVE_ACT_QUESTS[this.storyActIndex];
    if (!step) return;
    if (step.mapId === this.currentMapId || killedBossName.includes('大将军王')) {
      this.quest.currentCount = step.targetCount;
      this.quest.completed = true;
      this.playerExp += step.rewardExp;
      this.silver += step.rewardSilver;
      this.enhanceStones += step.rewardStones;
      this.pushLog('story', `【主线达成】${step.storyDialog}（奖励：银两 ${step.rewardSilver}、升星石 ×${step.rewardStones}）`, 'legendary');

      if (this.storyActIndex < FIVE_ACT_QUESTS.length - 1) {
        this.storyActIndex++;
        const next = FIVE_ACT_QUESTS[this.storyActIndex];
        this.quest = {
          act: next.act,
          questId: next.id,
          title: next.title,
          objectiveText: next.objectiveText,
          currentCount: 0,
          targetCount: next.targetCount,
          completed: false,
        };
        if (this.storyActIndex === 1) this.playerTitle = '荡寇校尉';
        else if (this.storyActIndex === 2) this.playerTitle = '护国大将军';
        else if (this.storyActIndex === 3) this.playerTitle = '镇国大元帅';
        else if (this.storyActIndex === 4) this.playerTitle = '九州圣王';
      }
    }
  }

  private checkActivityModeProgression(): void {
    if (this.activeMode.kind === 'world') return;
    const remaining = this.enemies.filter((e) => e.alive).length;
    if (remaining > 0) return;

    if (this.activeMode.kind === 'national_war') {
      if (this.modeStage < 4) {
        this.spawnNationalWarStage(this.modeStage + 1);
        this.callbacks.onBanner(`【模拟国战】防线告破！全军推进至 ${this.activeMode.stageLabel}！`, 'purple');
      } else {
        this.silver += 45000;
        this.enhanceStones += 35;
        this.spawnLootDrop(this.hero.gx + 1.0, this.hero.gy, generateEquipment(this.playerLevel + 4, 'legendary'));
        this.callbacks.onBanner('【王城争夺战·大胜】击杀敌国大将军王！一统十国获封护国至尊！', 'legendary');
        this.pushLog('story', '【国战凯旋】获得 45,000 银两、升星宝石 ×35 与传说神兵！', 'legendary');
        audioEngine.playForgeFanfare(true);
        void this.triggerSilentAutoSave();
        this.activeMode.progressPct = 100;
        this.activeMode.stageLabel = '国战大胜！';
      }
    } else if (this.activeMode.kind === 'demon_tower') {
      const bonusStones = this.towerCurrentFloor % 10 === 0 ? 15 : 4;
      this.enhanceStones += bonusStones;
      this.silver += 2200 + this.towerCurrentFloor * 260;
      if (this.towerCurrentFloor >= this.towerMaxFloor) {
        this.towerMaxFloor = Math.min(100, this.towerCurrentFloor + 1);
      }
      this.pushLog('loot', `【通天塔通关】第 ${this.towerCurrentFloor} 层清剿完毕！获得升星石 ×${bonusStones}，自动进入下一层！`, 'purple');
      void this.triggerSilentAutoSave();
      if (this.towerCurrentFloor < 100) {
        setTimeout(() => {
          if (!this.destroyed && this.activeMode.kind === 'demon_tower') {
            this.startDemonTower(this.towerCurrentFloor + 1);
          }
        }, 1200);
      }
    } else if (this.activeMode.kind === 'escort' || this.activeMode.kind === 'spy') {
      const mult =
        this.activeQualityTier === 'legendary'
          ? 3.0
          : this.activeQualityTier === 'purple'
          ? 2.2
          : this.activeQualityTier === 'blue'
          ? 1.6
          : 1.1;
      const rewSilver = Math.round(9000 * mult);
      const rewStones = Math.round(8 * mult);
      this.silver += rewSilver;
      this.enhanceStones += rewStones;
      this.playerExp += Math.round(1800 * mult);
      this.callbacks.onBanner(
        `【${this.activeMode.kind === 'escort' ? '押镖圆满' : '刺探凯旋'}】获得 ${rewSilver.toLocaleString()} 银两 + 升星石 ×${rewStones}！`,
        this.activeQualityTier
      );
      audioEngine.playForgeFanfare(true);
      void this.triggerSilentAutoSave();
      this.activeMode.progressPct = 100;
      this.activeMode.stageLabel = '任务完成！';
    } else if (this.activeMode.kind === 'dragon_lair') {
      if (this.modeStage < 4) {
        this.spawnDragonLairRoom(this.modeStage + 1);
        this.callbacks.onBanner(`【远古龙穴】进入 ${this.activeMode.stageLabel}！`, 'purple');
      } else {
        const elapsedSec = Math.max(1, Math.round((Date.now() - this.modeStartedAt) / 1000));
        const rating: DungeonSettlement['rating'] =
          this.modeDeaths === 0 && elapsedSec < 95 ? 'SSS' : this.modeDeaths === 0 ? 'SS' : 'S';
        const rawCards: DungeonRewardCard[] = [
          { index: 0, flipped: false, label: '传说神兵', quality: 'legendary', item: generateEquipment(this.playerLevel + 3, 'legendary') },
          { index: 1, flipped: false, label: '完美升星石 ×25', quality: 'purple', stones: 25 },
          { index: 2, flipped: false, label: '史诗防具', quality: 'purple', item: generateEquipment(this.playerLevel + 2, 'purple') },
          { index: 3, flipped: false, label: '龙穴宝库 35,000 银两', quality: 'yellow', silver: 35000 },
          { index: 4, flipped: false, label: '传说首饰', quality: 'legendary', item: generateEquipment(this.playerLevel + 3, 'legendary', 'jade') },
        ];
        const cards: DungeonRewardCard[] = rawCards.sort(() => Math.random() - 0.5).map((c, idx) => ({ ...c, index: idx }));

        this.currentSettlement = {
          dungeonName: '远古龙穴 · 终极秘境',
          rating,
          elapsedSec,
          deaths: this.modeDeaths,
          cards,
          picksRemaining: rating === 'SSS' ? 3 : 2,
        };
        this.callbacks.onDungeonSettlement(this.currentSettlement);
        audioEngine.playForgeFanfare(true);
        void this.triggerSilentAutoSave();
      }
    }
  }

  // --- LOOT & VFX ---

  private spawnLootDrop(gx: number, gy: number, item: EquipmentItem): void {
    const meta = QUALITY_META[item.quality];
    const startW = gridToWorld(gx, gy);
    const container = new Container();
    container.position.set(startW.x, startW.y);
    container.zIndex = startW.y;

    const pillar = new Graphics();
    if (meta.beam) {
      const h = item.quality === 'legendary' ? 290 : 210;
      const w = item.quality === 'legendary' ? 26 : 18;
      pillar.rect(-w * 0.5, -h, w, h).fill({ color: meta.hex, alpha: 0.22 });
      pillar.rect(-w * 0.2, -h, w * 0.4, h).fill({ color: 0xffffff, alpha: 0.55 });
      pillar.ellipse(0, 0, w * 1.15, w * 0.45).fill({ color: meta.hex, alpha: 0.48 });
      pillar.blendMode = 'add';
    } else {
      pillar.ellipse(0, 0, 11, 5).fill({ color: meta.hex, alpha: 0.34 });
    }

    const icon = new Graphics();
    icon.roundRect(-8, -14, 16, 12, 3).fill({ color: 0x1c1917 }).stroke({ color: meta.hex, width: 2 });
    icon.circle(0, -8, 3).fill({ color: meta.hex });

    container.addChild(pillar, icon);
    this.sortLayer.addChild(container);

    const labelText = new Text({
      text: `${item.stars > 0 ? `+${item.stars} ` : ''}${item.name}`,
      style: new TextStyle({
        fontFamily: '"PingFang SC", sans-serif',
        fontSize: 11,
        fontWeight: 'bold',
        fill: meta.color,
      }),
    });
    labelText.anchor.set(0.5, 0.5);

    const bw = labelText.width + 14;
    const bh = 20;
    const labelBg = new Graphics();
    labelBg
      .roundRect(-bw / 2, -bh / 2, bw, bh, 4)
      .fill({ color: 0x090c12, alpha: 0.85 })
      .stroke({ color: meta.hex, width: item.quality === 'legendary' ? 1.6 : 1, alpha: 0.88 });

    const labelWrap = new Container();
    labelWrap.addChild(labelBg, labelText);
    labelWrap.eventMode = 'static';
    labelWrap.cursor = 'pointer';
    this.labelLayer.addChild(labelWrap);

    const angle = Math.random() * Math.PI * 2;
    const speed = 38 + Math.random() * 52;
    const drop: LootDropEntity = {
      id: item.uid,
      item,
      gx,
      gy,
      wx: startW.x,
      wy: startW.y,
      z: 18,
      vz: 185 + Math.random() * 55,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.55,
      bounces: 0,
      ageMs: 0,
      picked: false,
      container,
      icon,
      pillar,
      labelBg,
      labelText,
      labelOffsetY: -26,
    };

    labelWrap.on('pointerdown', (ev) => {
      ev.stopPropagation();
      this.collectLoot(drop);
    });

    this.lootDrops.push(drop);
    audioEngine.playLootDrop(meta.beam);
    if (meta.beam) {
      this.pushLog('loot', `【极品爆落】冲天光柱：[${meta.label}] ${item.name}！`, item.quality);
    }
  }

  private collectLoot(drop: LootDropEntity): void {
    if (drop.picked) return;
    drop.picked = true;
    this.inventory.unshift(drop.item);
    if (this.inventory.length > 60) this.inventory.pop();

    const meta = QUALITY_META[drop.item.quality];
    this.spawnFloatingText(drop.wx, drop.wy - 32, `获得 ${drop.item.name}`, meta.beam, meta.hex);
    audioEngine.playPickup();

    drop.container.destroy({ children: true });
    drop.labelBg.parent?.destroy({ children: true });
    this.lootDrops = this.lootDrops.filter((d) => !d.picked);
    this.emitHudSnapshot();
  }

  public pickupNearbyLoot(manual = false): void {
    const heroW = gridToWorld(this.hero.gx, this.hero.gy);
    const minRank = manual ? 0 : getQualityRank(this.autoLootFilter);
    for (const drop of [...this.lootDrops]) {
      if (drop.picked || drop.ageMs < 350) continue;
      if (getQualityRank(drop.item.quality) < minRank) continue;
      if (Math.hypot(drop.wx - heroW.x, drop.wy - heroW.y) < (manual ? 220 : 120)) {
        this.collectLoot(drop);
      }
    }
  }

  private spawnWeaponRibbon(x: number, y: number, radius: number, color: number, reverse: boolean): void {
    const g = new Graphics();
    const startA = reverse ? Math.PI * 0.2 : -Math.PI * 0.85;
    const endA = reverse ? -Math.PI * 1.05 : Math.PI * 0.35;
    g.arc(0, 0, radius, Math.min(startA, endA), Math.max(startA, endA)).stroke({ color, width: 12, alpha: 0.72 });
    g.arc(0, 0, radius - 4, Math.min(startA, endA), Math.max(startA, endA)).stroke({ color: 0xffffff, width: 4, alpha: 0.88 });
    g.position.set(x, y);
    g.scale.set(1, 0.56);
    g.blendMode = 'add';
    this.vfxLayer.addChild(g);
    this.ribbonSlashes.push({ gfx: g, age: 0, maxAge: 210 });
  }

  private spawnClassProjectile(sx: number, sy: number, tx: number, ty: number, color: number): void {
    const g = new Graphics();
    const angle = Math.atan2(ty - sy, tx - sx);

    if (this.school === 'fashu') {
      // Jagged chain-lightning bolt between caster and target!
      const steps = 6;
      g.moveTo(sx, sy);
      for (let i = 1; i < steps; i++) {
        const p = i / steps;
        const jx = (Math.random() - 0.5) * 26;
        const jy = (Math.random() - 0.5) * 22;
        g.lineTo(sx + (tx - sx) * p + jx, sy + (ty - sy) * p + jy);
      }
      g.lineTo(tx, ty);
      g.stroke({ color, width: 4.5, alpha: 0.9 }).stroke({ color: 0xffffff, width: 1.6, alpha: 1 });
      g.blendMode = 'add';
      this.vfxLayer.addChild(g);
      this.projectiles.push({ gfx: g, x: sx, y: sy, tx, ty, age: 0, maxAge: 180 });
      return;
    }

    // Piercing arrow (sheshu) / soul orb (zhaohuan) / glowing talisman (xianshu)
    if (this.school === 'sheshu') {
      g.moveTo(-18, 0).lineTo(12, 0).stroke({ color, width: 3, alpha: 0.95 });
      g.poly([14, 0, 5, -4, 5, 4]).fill({ color: 0xffffff });
      g.rotation = angle;
    } else if (this.school === 'xianshu') {
      g.roundRect(-8, -4, 16, 8, 2).fill({ color }).stroke({ color: 0xffffff, width: 1.2 });
      g.rotation = angle;
    } else {
      g.circle(0, 0, 8).fill({ color, alpha: 0.85 });
      g.circle(0, 0, 4).fill({ color: 0xffffff });
    }
    g.position.set(sx, sy);
    g.blendMode = 'add';
    this.vfxLayer.addChild(g);
    this.projectiles.push({ gfx: g, x: sx, y: sy, tx, ty, age: 0, maxAge: 200 });
  }

  private spawnGroundCircle(x: number, y: number, scale: number, durationMs: number, kind: 'circle' | 'magma' | 'shockwave'): void {
    const c = new Container();
    c.position.set(x, y);
    if (kind === 'circle') {
      const circleTex =
        this.school === 'xianshu'
          ? this.mapTextures!.magicCircleTaiji
          : this.school === 'fashu' || this.school === 'sheshu'
          ? this.mapTextures!.magicCircleCyan
          : this.mapTextures!.magicCircleGold;
      const sp = new Sprite(circleTex);
      sp.anchor.set(0.5, 0.5);
      sp.scale.set(scale, scale * 0.5);
      sp.blendMode = 'add';
      c.addChild(sp);
    } else if (kind === 'magma') {
      const sp = new Sprite(this.mapTextures!.magicCircleCrimson);
      sp.anchor.set(0.5, 0.5);
      sp.scale.set(scale, scale * 0.5);
      sp.blendMode = 'add';
      const cracks = new Graphics();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        const len = 55 * scale + (i % 3) * 18;
        cracks
          .moveTo(0, 0)
          .lineTo(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.25)
          .lineTo(Math.cos(a + 0.14) * len, Math.sin(a + 0.14) * len * 0.5)
          .stroke({ color: 0xff6b2b, width: 4.5, alpha: 0.95 });
        cracks
          .moveTo(0, 0)
          .lineTo(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.25)
          .lineTo(Math.cos(a + 0.14) * len, Math.sin(a + 0.14) * len * 0.5)
          .stroke({ color: 0xfef08a, width: 1.8, alpha: 1 });
      }
      cracks.blendMode = 'add';
      c.addChild(sp, cracks);
    } else {
      const ring = new Graphics();
      ring.ellipse(0, 0, 80 * scale, 40 * scale).stroke({ color: 0xfbbf24, width: 5, alpha: 0.9 });
      ring.blendMode = 'add';
      c.addChild(ring);
    }
    this.decalLayer.addChild(c);
    this.groundEffects.push({ container: c, age: 0, maxAge: durationMs, rotateSpeed: kind === 'circle' ? 0.0022 : 0, kind });
  }

  private spawnSwordBeam(x: number, y: number): void {
    const c = new Container();
    c.position.set(x, y);
    const g = new Graphics();
    g.rect(-14, -320, 28, 320).fill({ color: 0xf97316, alpha: 0.28 });
    g.rect(-6, -320, 12, 320).fill({ color: 0xfef08a, alpha: 0.78 });
    g.ellipse(0, 0, 34, 15).fill({ color: 0xfbbf24, alpha: 0.6 });
    g.blendMode = 'add';
    c.addChild(g);
    this.vfxLayer.addChild(c);
    this.groundEffects.push({ container: c, age: 0, maxAge: 520, rotateSpeed: 0, kind: 'sword_beam' });
  }

  private spawnClickRipple(x: number, y: number): void {
    const c = new Container();
    c.position.set(x, y);
    const g = new Graphics();
    g.ellipse(0, 0, 18, 9).stroke({ color: 0xfde047, width: 2, alpha: 0.85 });
    c.addChild(g);
    this.decalLayer.addChild(c);
    this.groundEffects.push({ container: c, age: 0, maxAge: 360, rotateSpeed: 0, kind: 'shockwave' });
  }

  private spawnFloatingText(x: number, y: number, label: string, isCrit: boolean, color: number): void {
    const t = this.floatingTextPool.acquire();
    t.text = label;
    t.style.fill = color;
    t.style.fontSize = isCrit ? 26 : 18;
    t.anchor.set(0.5, 0.5);
    t.position.set(x, y);
    t.visible = true;
    t.alpha = 1;
    t.scale.set(isCrit ? 1.45 : 1.0);
    if (!t.parent) this.vfxLayer.addChild(t);
    this.floatingTexts.push({ text: t, x, y, vx: (Math.random() - 0.5) * 28, vy: isCrit ? -82 : -56, age: 0, maxAge: isCrit ? 920 : 680, isCrit });
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, color: number, size: number, maxLife: number, shape: Particle['shape']): void {
    if (this.particles.length > 260) return;
    this.particles.push({ x, y, vx, vy, gravity: shape === 'leaf' ? 12 : shape === 'spark' ? 210 : 0, life: 0, maxLife, size, color, alpha: 1, shape });
  }

  private triggerScreenShake(amount: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, amount);
    this.shakeDecay = amount * 3.4;
  }

  private spawnAfterimageAt(actor: AnimActor, wx: number, wy: number, tint: number, alpha = 0.55): void {
    const ghost = new Sprite(actor.sprite.texture);
    ghost.anchor.set(actor.sprite.anchor.x, actor.sprite.anchor.y);
    ghost.position.set(wx, wy + actor.sprite.position.y);
    ghost.scale.set(actor.sprite.scale.x, actor.sprite.scale.y);
    ghost.rotation = actor.sprite.rotation;
    ghost.tint = tint;
    ghost.alpha = alpha;
    ghost.blendMode = 'add';
    ghost.zIndex = wy - 1;
    this.sortLayer.addChild(ghost);
    this.afterimages.push({ sprite: ghost, age: 0, maxAge: 280 });
  }

  // --- MAIN TICK LOOP ---

  private update(dtMs: number): void {
    this.elapsedMs += dtMs;
    if (dtMs > 0) {
      this.fpsSamples.push(1000 / dtMs);
      if (this.fpsSamples.length > 20) this.fpsSamples.shift();
      this.currentFps = Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length);
    }

    // 60-second silent IndexedDB auto-save (PRD 3.6)
    this.autoSaveAccumMs += dtMs;
    if (this.autoSaveAccumMs >= 60000) {
      this.autoSaveAccumMs = 0;
      void this.triggerSilentAutoSave();
    }
    if (this.encounterCooldownMs > 0) this.encounterCooldownMs = Math.max(0, this.encounterCooldownMs - dtMs);
    if (this.commandCdMs > 0) {
      this.commandCdMs = Math.max(0, this.commandCdMs - dtMs);
      this.activeMode.commandCdMs = this.commandCdMs;
    }

    // Demon Tower 60s countdown
    if (this.activeMode.kind === 'demon_tower' && this.modeTimerMs > 0) {
      this.modeTimerMs = Math.max(0, this.modeTimerMs - dtMs);
      this.activeMode.timerSec = Math.ceil(this.modeTimerMs / 1000);
      if (this.modeTimerMs === 0 && this.enemies.some((e) => e.alive)) {
        this.pushLog('combat', `【通天塔超时】第 ${this.towerCurrentFloor} 层挑战超时，已返回主城整备！`);
        this.travelToMap('chu_royal_city');
      }
    }

    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      this.updateCamera(dtMs);
      return;
    }

    const dt = dtMs / 1000;
    for (const k of Object.keys(this.skillCds)) {
      if (this.skillCds[k] > 0) this.skillCds[k] = Math.max(0, this.skillCds[k] - dtMs);
    }
    if (this.potionHpCdMs > 0) this.potionHpCdMs = Math.max(0, this.potionHpCdMs - dtMs);
    if (this.potionMpCdMs > 0) this.potionMpCdMs = Math.max(0, this.potionMpCdMs - dtMs);
    if (this.attackLockMs > 0) this.attackLockMs = Math.max(0, this.attackLockMs - dtMs);
    if (this.enhancedSlamMs > 0) this.enhancedSlamMs = Math.max(0, this.enhancedSlamMs - dtMs);
    if (this.comboResetTimerMs > 0) {
      this.comboResetTimerMs = Math.max(0, this.comboResetTimerMs - dtMs);
      if (this.comboResetTimerMs === 0) this.comboCount = 0;
    }

    this.playerMp = Math.min(this.playerMaxMp, this.playerMp + 18 * dt);
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 26 * dt);

    this.updateHero(dtMs, dt);
    this.updatePet(dtMs, dt);
    this.updateAllies(dtMs, dt);
    this.updateEnemies(dtMs, dt);
    this.updateLootDrops(dtMs, dt);
    this.updateVfx(dtMs, dt);
    this.updateAmbientParticles(dtMs);
    this.updateCamera(dtMs);
    if (this.npcActor.container.visible) this.advanceActorAnimation(this.npcActor, dtMs);

    this.hudEmitTimerMs += dtMs;
    if (this.hudEmitTimerMs >= 75) {
      this.hudEmitTimerMs = 0;
      this.emitHudSnapshot();
    }
  }

  private updateHero(dtMs: number, dt: number): void {
    if (this.whirlwindTimerMs > 0) {
      this.whirlwindTimerMs = Math.max(0, this.whirlwindTimerMs - dtMs);
      this.whirlwindTickMs -= dtMs;
      if (this.whirlwindTickMs <= 0) {
        this.whirlwindTickMs = 200;
        audioEngine.playSwordSwing(2);
        const hw = gridToWorld(this.hero.gx, this.hero.gy);
        const clsColor = parseInt(CLASS_SCHOOLS[this.school].color.replace('#', ''), 16);
        this.spawnWeaponRibbon(hw.x, hw.y - 28, 78, clsColor, Math.random() > 0.5);
        if (this.school === 'xianshu') {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(this.playerMaxHp * 0.04));
        }
        const hits = this.getEnemiesInRadius(this.hero.gx, this.hero.gy, 3.1);
        hits.forEach((en) => {
          const dx = this.hero.gx - en.gx;
          const dy = this.hero.gy - en.gy;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.85) {
            en.gx += (dx / dist) * 0.42;
            en.gy += (dy / dist) * 0.42;
          }
          this.applyDamageToEnemy(en, 0.78, false, false, false);
        });
      }
      if (this.whirlwindTimerMs === 0) this.setAction(this.hero, 'idle');
    }

    let sx = 0;
    let sy = 0;
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) sy -= 1;
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) sy += 1;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) sx -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) sx += 1;
    if (Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.1) {
      sx = this.joystickVec.x;
      sy = this.joystickVec.y;
    }

    let moving = false;
    const mountBoost = this.mountState.mounted ? 1 + this.mountState.speedBonusPct / 100 : 1;
    const speed = (this.whirlwindTimerMs > 0 ? 3.3 : 4.6) * mountBoost;

    if (Math.hypot(sx, sy) > 0.05) {
      this.moveTargetGrid = null;
      if (this.attackLockMs <= 0 || this.whirlwindTimerMs > 0) {
        const len = Math.hypot(sx, sy);
        const nx = sx / len;
        const ny = sy / len;
        const gdx = nx * 0.72 + ny * 1.15;
        const gdy = ny * 1.15 - nx * 0.72;
        const glen = Math.hypot(gdx, gdy) || 1;
        this.hero.gx = Math.max(4, Math.min(MAP_SIZE - 4, this.hero.gx + (gdx / glen) * speed * dt));
        this.hero.gy = Math.max(4, Math.min(MAP_SIZE - 4, this.hero.gy + (gdy / glen) * speed * dt));
        this.hero.dir = vectorToDirection8(nx, ny);
        if (Math.abs(nx) > 0.08) this.hero.facingRight = nx >= 0;
        moving = true;
      }
    } else if (this.autoBattle) {
      this.runAutoBattleTick(dt, speed);
      moving = this.hero.action === 'run';
    } else if (this.moveTargetGrid && (this.attackLockMs <= 0 || this.whirlwindTimerMs > 0)) {
      const dx = this.moveTargetGrid.gx - this.hero.gx;
      const dy = this.moveTargetGrid.gy - this.hero.gy;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.22) {
        this.hero.gx += (dx / dist) * speed * dt;
        this.hero.gy += (dy / dist) * speed * dt;
        this.faceGridTarget(this.hero, this.moveTargetGrid.gx, this.moveTargetGrid.gy);
        moving = true;
      } else {
        this.moveTargetGrid = null;
      }
    }

    if (this.whirlwindTimerMs <= 0 && this.attackLockMs <= 0) {
      if (moving) {
        // When mounted on warhorse, keep hero seated calmly in saddle (idle poise) while the warhorse gallops!
        this.setAction(this.hero, this.mountState.mounted ? 'idle' : 'run');
        if (Math.random() < (this.mountState.mounted ? 0.25 : 0.14)) {
          const pw = gridToWorld(this.hero.gx, this.hero.gy);
          this.spawnParticle(pw.x, pw.y, (Math.random() - 0.5) * 16, -8 - Math.random() * 10, this.mountState.mounted ? 0x38bdf8 : 0x9c8e7b, 2.8, 360, 'circle');
        }
      } else {
        this.setAction(this.hero, 'idle');
      }
    }

    const hw = gridToWorld(this.hero.gx, this.hero.gy);
    this.hero.container.position.set(hw.x, hw.y);
    this.hero.container.zIndex = hw.y;
    this.advanceActorAnimation(this.hero, dtMs);

    this.mountAuraGfx.visible = this.mountState.mounted;
    this.mountSprite.visible = this.mountState.mounted;
    if (this.mountState.mounted) {
      this.mountAuraGfx.position.set(hw.x, hw.y + 3);
      const mAction: ActionState = moving ? 'run' : 'idle';
      const mClip =
        externalSpriteRegistry.getClip('mount_steed', mAction) ??
        spriteAtlasManager.getClip('mount_steed', mAction, 'SE');
      const mFrame = Math.floor(this.elapsedMs * 0.001 * mClip.fps) % mClip.textures.length;
      this.mountSprite.texture = mClip.textures[mFrame];
      this.mountSprite.anchor.set(mClip.anchorX, mClip.anchorY);
      const mountBreath = moving ? 1 : 1 + Math.sin(this.elapsedMs * 0.0022) * 0.012;
      this.mountSprite.scale.set(this.hero.facingRight ? 1 : -1, mountBreath);
      const tierTints = [0xffffff, 0xffffff, 0xffb38a, 0xa8dcff, 0xd8a6ff];
      this.mountSprite.tint = tierTints[this.mountState.tier] ?? 0xffffff;
      // Seat hero calmly onto armored warhorse saddle with subtle natural gallop sway
      const rideBob = moving ? Math.sin(this.elapsedMs * 0.011) * 1.8 : 0;
      this.hero.sprite.position.y -= 28 - rideBob;
    }

    this.heroAuraSprite.position.set(hw.x, hw.y + 2);
    this.heroAuraSprite.visible = this.starTier >= 5;
    if (this.starTier >= 5) {
      this.heroAuraSprite.rotation += dt * (this.starTier === 15 ? 1.45 : 0.78);
      const sc = this.starTier === 15 ? 0.64 : this.starTier === 12 ? 0.52 : this.starTier === 8 ? 0.44 : 0.36;
      this.heroAuraSprite.scale.set(sc, sc * 0.5);
      this.heroAuraSprite.alpha = this.starTier === 15 ? 0.94 : 0.66;
      this.heroAuraSprite.tint = this.starTier === 15 ? 0xffd54f : this.starTier === 12 ? 0xfbbf24 : 0x60a5fa;
    }

    this.pickupNearbyLoot(false);
  }

  private runAutoBattleTick(dt: number, speed: number): void {
    if (this.playerHp < this.playerMaxHp * 0.5) this.useHpPotion();
    if (this.playerMp < this.playerMaxMp * 0.25) this.useMpPotion();

    const target = this.smartLockTarget();
    if (!target) {
      this.setAction(this.hero, 'idle');
      return;
    }

    const dx = target.gx - this.hero.gx;
    const dy = target.gy - this.hero.gy;
    const dist = Math.hypot(dx, dy);
    const idealRange = this.school === 'wushu' ? 2.25 : 4.8;

    if (dist > idealRange) {
      if (this.skillCds.skill_charge <= 0 && dist < 5.5 && this.playerMp >= 20) {
        this.castSkill('skill_charge');
        return;
      }
      if (this.attackLockMs <= 0) {
        this.hero.gx += (dx / dist) * speed * dt;
        this.hero.gy += (dy / dist) * speed * dt;
        this.faceGridTarget(this.hero, target.gx, target.gy);
        this.setAction(this.hero, 'run');
      }
    } else if (this.attackLockMs <= 0 && this.whirlwindTimerMs <= 0) {
      if (this.enhancedSlamMs > 0 && this.skillCds.skill_slam <= 0 && this.playerMp >= 28) this.castSkill('skill_slam');
      else if (this.skillCds.skill_charge <= 0 && this.playerMp >= 18) this.castSkill('skill_charge');
      else if (this.skillCds.skill_ult <= 0 && this.playerMp >= 60 && (target.tier === 'boss' || this.getEnemiesInRadius(this.hero.gx, this.hero.gy, 5).length >= 2))
        this.castSkill('skill_ult');
      else if (this.skillCds.skill_whirlwind <= 0 && this.playerMp >= 26) this.castSkill('skill_whirlwind');
      else this.performBasicAttack();
    }
  }

  private updatePet(dtMs: number, dt: number): void {
    this.petAttackCdMs = Math.max(0, this.petAttackCdMs - dtMs);
    this.petFootprintTimerMs -= dtMs;
    const targetArch: EntityArchetype =
      this.petState.stage === 'awakened'
        ? 'pet_qilin_awakened'
        : this.petState.stage === 'growth'
        ? 'pet_qilin_growth'
        : 'pet_qilin_infant';
    this.petActor.archetype = targetArch;
    const stageScale = this.petState.stage === 'awakened' ? 1.28 : this.petState.stage === 'growth' ? 1.06 : 0.88;
    this.petActor.container.scale.set(stageScale);
    this.petActor.sprite.tint = this.petState.stage === 'awakened' ? 0xffe49e : 0xffffff;

    const enemy = this.getActiveOrNearestEnemy(5.5);
    const targetGx = enemy ? enemy.gx : this.hero.gx - 1.4;
    const targetGy = enemy ? enemy.gy : this.hero.gy + 1.0;
    const dx = targetGx - this.petActor.gx;
    const dy = targetGy - this.petActor.gy;
    const dist = Math.hypot(dx, dy);

    // Hysteresis follow band: start moving only when far enough, stop smoothly so Qilin rests calmly!
    const startDist = enemy ? 1.85 : 1.55;
    const stopDist = enemy ? 1.35 : 0.95;
    if (dist > startDist) this.petActor.isMoving = true;
    else if (dist < stopDist) this.petActor.isMoving = false;

    if (this.petActor.isMoving) {
      this.petActor.gx += (dx / dist) * 3.8 * dt;
      this.petActor.gy += (dy / dist) * 3.8 * dt;
      this.faceGridTarget(this.petActor, targetGx, targetGy);
      this.setAction(this.petActor, 'run');
      if (this.petFootprintTimerMs <= 0) {
        this.petFootprintTimerMs = 150;
        const pw = gridToWorld(this.petActor.gx, this.petActor.gy);
        this.spawnParticle(pw.x, pw.y, 0, -6, this.petState.stage === 'awakened' ? 0xfde047 : 0xf97316, 3.2, 460, 'circle');
      }
    } else if (enemy && enemy.alive && this.petAttackCdMs <= 0 && dist <= 2.1) {
      this.petAttackCdMs = this.petState.stage === 'awakened' ? 1600 : 2000;
      this.faceGridTarget(this.petActor, enemy.gx, enemy.gy);
      this.setAction(this.petActor, 'combo1');
      enemy.armorBreakMs = 4200;
      enemy.burnTimerMs = 2800;
      const ew = gridToWorld(enemy.gx, enemy.gy);
      for (let i = 0; i < 8; i++) {
        this.spawnParticle(ew.x + (Math.random() - 0.5) * 18, ew.y - 24, (Math.random() - 0.5) * 60, -36 - Math.random() * 40, 0xfb923c, 3.8, 400, 'spark');
      }
      const petDmg = Math.round(this.petState.atk * (1.1 + Math.random() * 0.25));
      enemy.hp = Math.max(0, enemy.hp - petDmg);
      enemy.hitFlashMs = 70;
      this.spawnFloatingText(ew.x, ew.y - 54, `麒麟破防 ${petDmg}`, false, 0xfb923c);
      if (enemy.hp <= 0) this.handleEnemyDeath(enemy);
    } else if (this.petActor.action !== 'combo1') {
      this.setAction(this.petActor, 'idle');
    }

    const pw = gridToWorld(this.petActor.gx, this.petActor.gy);
    this.petActor.container.position.set(pw.x, pw.y);
    this.petActor.container.zIndex = pw.y;
    this.advanceActorAnimation(this.petActor, dtMs);
  }

  private updateAllies(dtMs: number, dt: number): void {
    for (const ally of this.allies) {
      ally.attackCdMs = Math.max(0, ally.attackCdMs - dtMs);

      if (ally.role === 'cart') {
        // Escort cart moves steadily eastward toward border finish line
        if (ally.gx < 24.5) {
          ally.gx += 1.25 * dt;
          this.activeMode.progressPct = Math.min(95, Math.round(((ally.gx - 12.2) / 12.3) * 100));
          this.setAction(ally, 'run');
        } else {
          this.setAction(ally, 'idle');
        }
        const aw = gridToWorld(ally.gx, ally.gy);
        ally.container.position.set(aw.x, aw.y);
        ally.container.zIndex = aw.y;
        this.advanceActorAnimation(ally, dtMs);
        continue;
      }

      if (ally.role === 'healer' && ally.attackCdMs <= 0 && this.playerHp < this.playerMaxHp * 0.92) {
        ally.attackCdMs = 2600;
        const heal = Math.round(this.playerMaxHp * 0.14);
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
        const hw = gridToWorld(this.hero.gx, this.hero.gy);
        this.spawnFloatingText(hw.x, hw.y - 84, `仙术治疗 +${heal}`, false, 0x4ade80);
      }

      const target = this.enemies.find((e) => e.alive);
      const tGx = target ? target.gx : this.hero.gx - 1.4;
      const tGy = target ? target.gy : this.hero.gy - 0.8;
      const dx = tGx - ally.gx;
      const dy = tGy - ally.gy;
      const dist = Math.hypot(dx, dy);
      const stopRange = ally.role === 'dps' ? 4.4 : 1.55;
      const startRange = stopRange + 0.55;

      if (dist > startRange) ally.isMoving = true;
      else if (dist <= stopRange) ally.isMoving = false;

      if (ally.isMoving && ally.action !== 'combo1') {
        ally.gx += (dx / dist) * 3.4 * dt;
        ally.gy += (dy / dist) * 3.4 * dt;
        this.faceGridTarget(ally, tGx, tGy);
        this.setAction(ally, 'run');
      } else if (target && target.alive && ally.attackCdMs <= 0 && dist <= startRange + 0.2) {
        ally.attackCdMs = 1550;
        this.faceGridTarget(ally, target.gx, target.gy);
        this.setAction(ally, 'combo1');
        const dmg = Math.round(ally.atk * (0.9 + Math.random() * 0.25));
        target.hp = Math.max(0, target.hp - dmg);
        target.hitFlashMs = 65;
        const tw = gridToWorld(target.gx, target.gy);
        this.spawnFloatingText(tw.x, tw.y - 48, `${dmg}`, false, 0x86efac);
        if (target.hp <= 0) this.handleEnemyDeath(target);
      } else if (ally.action !== 'combo1') {
        this.setAction(ally, 'idle');
      }

      const aw = gridToWorld(ally.gx, ally.gy);
      ally.container.position.set(aw.x, aw.y);
      ally.container.zIndex = aw.y;
      this.advanceActorAnimation(ally, dtMs);
    }
  }

  private updateEnemies(dtMs: number, dt: number): void {
    const defReduction = Math.min(0.62, this.getPlayerDefense() / (this.getPlayerDefense() + 650));

    for (const en of this.enemies) {
      if (!en.alive) {
        if (en.deathFadeMs > 0) {
          en.deathFadeMs = Math.max(0, en.deathFadeMs - dtMs);
          this.advanceActorAnimation(en, dtMs);
          en.container.alpha = Math.max(0, en.deathFadeMs / 1300);
        } else {
          en.container.visible = false;
        }
        en.respawnTimerMs -= dtMs;
        if (!en.noRespawn && en.respawnTimerMs <= 0) {
          en.alive = true;
          en.hp = en.maxHp;
          en.gx = en.homeGx;
          en.gy = en.homeGy;
          en.container.visible = true;
          en.container.alpha = 1;
          en.burnTimerMs = 0;
          en.armorBreakMs = 0;
          this.setAction(en, 'idle');
        }
        continue;
      }

      if (en.knockZ > 0 || en.knockVz !== 0) {
        en.knockZ += en.knockVz * dt;
        en.knockVz -= 980 * dt;
        if (en.knockZ <= 0) {
          en.knockZ = 0;
          en.knockVz = 0;
        }
      }

      if (en.burnTimerMs > 0) {
        en.burnTimerMs = Math.max(0, en.burnTimerMs - dtMs);
        if (Math.random() < 0.16) {
          const ew = gridToWorld(en.gx, en.gy);
          this.spawnParticle(ew.x + (Math.random() - 0.5) * 16, ew.y - 26, 0, -42, 0xff5722, 3.2, 340, 'spark');
        }
      }
      if (en.armorBreakMs > 0) en.armorBreakMs = Math.max(0, en.armorBreakMs - dtMs);

      const dx = this.hero.gx - en.gx;
      const dy = this.hero.gy - en.gy;
      const dist = Math.hypot(dx, dy);
      en.attackCdMs = Math.max(0, en.attackCdMs - dtMs);

      if (dist < en.aggroRange && dist > 1.75) en.isMoving = true;
      else if (dist <= 1.38 || dist >= en.aggroRange + 1.2) en.isMoving = false;

      if (en.isMoving && en.action !== 'combo1' && en.action !== 'hit') {
        const moveSpd = en.tier === 'boss' ? 1.85 : 2.15;
        en.gx += (dx / dist) * moveSpd * dt;
        en.gy += (dy / dist) * moveSpd * dt;
        this.faceGridTarget(en, this.hero.gx, this.hero.gy);
        this.setAction(en, 'run');
      } else if (dist <= 1.85 && en.attackCdMs <= 0 && en.action !== 'hit') {
        en.attackCdMs = en.tier === 'boss' ? 1850 : 2100;
        this.faceGridTarget(en, this.hero.gx, this.hero.gy);
        this.setAction(en, 'combo1');
        const dmg = Math.max(12, Math.round(en.atk * (1 - defReduction) * (0.75 + Math.random() * 0.3)));
        this.playerHp = Math.max(0, this.playerHp - dmg);
        const hw = gridToWorld(this.hero.gx, this.hero.gy);
        this.spawnFloatingText(hw.x, hw.y - 76, `-${dmg}`, false, 0xf87171);

        if (this.playerHp <= 0) {
          this.modeDeaths++;
          this.playerHp = this.playerMaxHp;
          this.playerMp = this.playerMaxMp;
          this.pushLog('combat', '【天罡护体】气血见底，轩辕残玉触发原地满血复活！', 'purple');
        }
      } else if (en.action === 'run' && !en.isMoving) {
        this.setAction(en, 'idle');
      }

      const pos = gridToWorld(en.gx, en.gy);
      en.container.position.set(pos.x, pos.y);
      en.container.zIndex = pos.y;

      if (en.hpBarFill) {
        const barW = en.tier === 'boss' ? 76 : en.tier === 'elite' || en.tier === 'ai_red' ? 56 : 44;
        const barY = en.tier === 'boss' ? -152 : en.archetype === 'bandit_brute' ? -122 : -106;
        const pct = Math.max(0, en.hp / en.maxHp);
        en.hpBarFill.clear();
        en.hpBarFill
          .roundRect(-barW / 2 + 1, barY + 1, Math.max(0, (barW - 2) * pct), 3, 1.5)
          .fill({ color: en.tier === 'boss' ? 0xf97316 : en.tier === 'ai_red' ? 0xdc2626 : en.tier === 'elite' ? 0xc084fc : 0xef4444 });
      }

      this.advanceActorAnimation(en, dtMs);
    }
  }

  private updateLootDrops(dtMs: number, dt: number): void {
    for (const drop of this.lootDrops) {
      if (drop.picked) continue;
      drop.ageMs += dtMs;
      if (drop.z > 0 || drop.vz > 0) {
        drop.wx += drop.vx * dt;
        drop.wy += drop.vy * dt;
        drop.z += drop.vz * dt;
        drop.vz -= 640 * dt;
        if (drop.z <= 0) {
          drop.z = 0;
          if (drop.bounces < 1) {
            drop.vz = 85;
            drop.vx *= 0.4;
            drop.vy *= 0.4;
            drop.bounces++;
          } else {
            drop.vz = 0;
            drop.vx = 0;
            drop.vy = 0;
          }
        }
        const g = worldToGrid(drop.wx, drop.wy);
        drop.gx = g.gx;
        drop.gy = g.gy;
      }
      drop.container.position.set(drop.wx, drop.wy);
      drop.container.zIndex = drop.wy;
      drop.icon.position.y = -drop.z;

      const meta = QUALITY_META[drop.item.quality];
      if (meta.beam) {
        drop.pillar.alpha = 0.78 + Math.sin(this.elapsedMs * 0.006 + drop.wx) * 0.22;
        if (Math.random() < 0.14) {
          this.spawnParticle(drop.wx + (Math.random() - 0.5) * 14, drop.wy - 4, (Math.random() - 0.5) * 8, -55 - Math.random() * 45, meta.hex, 2.6, 850, 'circle');
        }
      }
    }

    const activeLabels = this.lootDrops.filter((d) => !d.picked).sort((a, b) => a.wy - b.wy);
    const placedRects: Array<{ x: number; y: number; w: number; h: number }> = [];
    for (const drop of activeLabels) {
      const wrap = drop.labelBg.parent;
      if (!wrap) continue;
      const w = drop.labelText.width + 18;
      const h = 23;
      const x = drop.wx;
      let y = drop.wy - drop.z - 28;
      let guard = 0;
      while (guard < 10) {
        if (!placedRects.some((r) => Math.abs(r.x - x) < (r.w + w) * 0.5 && Math.abs(r.y - y) < (r.h + h) * 0.5)) break;
        y -= h + 3;
        guard++;
      }
      placedRects.push({ x, y, w, h });
      wrap.position.set(x, y);
    }
  }

  private updateVfx(dtMs: number, dt: number): void {
    for (const b of this.brazierGlows) {
      b.g.scale.set(0.86 + Math.sin(this.elapsedMs * 0.008 + b.phase) * 0.14);
      if (Math.random() < 0.06) {
        this.spawnParticle(b.baseX + (Math.random() - 0.5) * 10, b.baseY - 14, (Math.random() - 0.5) * 16, -34 - Math.random() * 24, 0xff9838, 2.6, 620, 'circle');
      }
    }

    this.particleGfx.clear();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtMs;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const ratio = 1 - p.life / p.maxLife;
      const alpha = ratio * p.alpha;
      if (p.shape === 'spark') {
        this.particleGfx.moveTo(p.x, p.y).lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03).stroke({ color: p.color, width: Math.max(1.2, p.size * ratio), alpha });
      } else if (p.shape === 'leaf') {
        this.particleGfx.ellipse(p.x, p.y, p.size, p.size * 0.55).fill({ color: p.color, alpha });
      } else {
        this.particleGfx.circle(p.x, p.y, Math.max(1, p.size * ratio)).fill({ color: p.color, alpha });
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dtMs;
      if (pr.age >= pr.maxAge) {
        pr.gfx.destroy();
        this.projectiles.splice(i, 1);
      } else {
        const p = pr.age / pr.maxAge;
        if (this.school !== 'fashu') {
          pr.gfx.position.set(pr.x + (pr.tx - pr.x) * p, pr.y + (pr.ty - pr.y) * p);
        }
        pr.gfx.alpha = 1 - p * 0.65;
      }
    }

    for (let i = this.ribbonSlashes.length - 1; i >= 0; i--) {
      const r = this.ribbonSlashes[i];
      r.age += dtMs;
      if (r.age >= r.maxAge) {
        r.gfx.destroy();
        this.ribbonSlashes.splice(i, 1);
      } else {
        const p = r.age / r.maxAge;
        r.gfx.alpha = 1 - p;
        r.gfx.scale.set(1 + p * 0.25, (1 + p * 0.25) * 0.56);
      }
    }

    this.afterimageSpawnCdMs = Math.max(0, this.afterimageSpawnCdMs - dtMs);
    if ((this.whirlwindTimerMs > 0 || this.hero.action === 'skill_slam' || this.hero.action === 'skill_ult') && this.afterimageSpawnCdMs <= 0) {
      this.afterimageSpawnCdMs = 55;
      const hw = gridToWorld(this.hero.gx, this.hero.gy);
      this.spawnAfterimageAt(this.hero, hw.x, hw.y, this.hero.action === 'skill_ult' ? 0xfbbf24 : 0xf97316, 0.48);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const g = this.afterimages[i];
      g.age += dtMs;
      if (g.age >= g.maxAge) {
        g.sprite.destroy();
        this.afterimages.splice(i, 1);
      } else {
        g.sprite.alpha = (1 - g.age / g.maxAge) * 0.52;
      }
    }

    for (let i = this.groundEffects.length - 1; i >= 0; i--) {
      const fx = this.groundEffects[i];
      fx.age += dtMs;
      if (fx.age >= fx.maxAge) {
        fx.container.destroy({ children: true });
        this.groundEffects.splice(i, 1);
      } else {
        const p = fx.age / fx.maxAge;
        if (fx.rotateSpeed !== 0) fx.container.rotation += fx.rotateSpeed * dtMs;
        if (fx.kind === 'shockwave') {
          fx.container.scale.set(0.5 + p * 1.15);
          fx.container.alpha = 1 - p;
        } else if (fx.kind === 'sword_beam') {
          fx.container.alpha = p < 0.2 ? p * 5 : 1 - (p - 0.2) / 0.8;
        } else {
          fx.container.alpha = p > 0.7 ? (1 - p) / 0.3 : 1;
        }
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dtMs;
      if (ft.age >= ft.maxAge) {
        this.floatingTextPool.release(ft.text);
        this.floatingTexts.splice(i, 1);
      } else {
        const p = ft.age / ft.maxAge;
        ft.x += ft.vx * dt;
        ft.y += ft.vy * dt;
        ft.vy += 45 * dt;
        ft.text.position.set(ft.x, ft.y);
        if (ft.isCrit && p < 0.22) ft.text.scale.set(1.5 - (p / 0.22) * 0.42);
        ft.text.alpha = p > 0.65 ? (1 - p) / 0.35 : 1;
      }
    }
  }

  private updateAmbientParticles(dtMs: number): void {
    if (Math.random() < dtMs * 0.008) {
      const hw = gridToWorld(this.hero.gx, this.hero.gy);
      const isLeaf = Math.random() < 0.6;
      this.spawnParticle(
        hw.x + (Math.random() - 0.5) * 900,
        hw.y - 340 + (Math.random() - 0.5) * 200,
        isLeaf ? 22 + Math.random() * 24 : (Math.random() - 0.5) * 18,
        isLeaf ? 26 + Math.random() * 18 : -18 - Math.random() * 16,
        isLeaf ? 0xc24124 : 0xfbbf24,
        isLeaf ? 4.2 : 2.2,
        4200,
        isLeaf ? 'leaf' : 'circle'
      );
    }
  }

  private updateCamera(dtMs: number): void {
    if (!this.app) return;
    const hw = gridToWorld(this.hero.gx, this.hero.gy);
    const lerp = Math.min(1, dtMs * 0.01);
    this.cameraX += (hw.x - this.cameraX) * lerp;
    this.cameraY += (hw.y - this.cameraY) * lerp;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.1) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - this.shakeDecay * (dtMs / 1000));
    }

    this.worldRoot.position.set(
      Math.round(this.app.screen.width * 0.5 - this.cameraX + shakeX),
      Math.round(this.app.screen.height * 0.52 - this.cameraY + shakeY)
    );
  }

  private setAction(actor: AnimActor, next: ActionState): void {
    if (actor.action === next) return;
    actor.action = next;
    actor.animTime = 0;
  }

  private advanceActorAnimation(actor: AnimActor, dtMs: number): void {
    actor.flipLockMs = Math.max(0, actor.flipLockMs - dtMs);
    actor.hitReactCdMs = Math.max(0, actor.hitReactCdMs - dtMs);

    const extClip = externalSpriteRegistry.getClip(actor.archetype, actor.action);
    let clip = extClip;
    let flipX = !actor.facingRight;

    if (!clip) {
      const resolved = resolveDirection5(actor.dir);
      clip = spriteAtlasManager.getClip(actor.archetype, actor.action, resolved.baseDir);
      flipX = resolved.flipX;
    }

    actor.animTime += dtMs / 1000;
    const rawFrame = Math.floor(actor.animTime * clip.fps);
    let frameIndex: number;
    if (clip.loop) {
      frameIndex = rawFrame % clip.textures.length;
    } else if (rawFrame >= clip.textures.length) {
      frameIndex = clip.textures.length - 1;
      if (actor.action !== 'death') {
        actor.action = 'idle';
        actor.animTime = 0;
      }
    } else {
      frameIndex = rawFrame;
    }

    actor.sprite.texture = clip.textures[frameIndex];
    actor.sprite.anchor.set(clip.anchorX, clip.anchorY);

    // Grounded, Restrained 60FPS Motion Polish (ZERO hyperactive jitter!):
    // - Multi-frame sheets play cleanly at their authored pace without artificial bounce/wobble.
    // - Single-frame poised stances use slow, weighty breathing (2.8s period) or measured march cadence.
    const signX = flipX ? -1 : 1;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let offsetY = 0;
    let offsetX = 0;
    const tSec = this.elapsedMs * 0.001;
    const isMultiFrame = clip.textures.length > 1;
    const phase = (actor.id.charCodeAt(actor.id.length - 1) || 1) * 0.73;

    if (actor.action === 'idle') {
      if (!isMultiFrame) {
        // Ultra-calm 2.8s breathing for single-stance entities (Bandit/Elite/Boss/Qilin)
        const breath = Math.sin(tSec * 2.1 + phase);
        sy = 1 + breath * 0.013;
        sx = 1 - breath * 0.006;
      }
    } else if (actor.action === 'run') {
      if (!isMultiFrame) {
        // Deliberate, weighty heavy-armor march for Boss & Elite (no frantic jumping!)
        const step = Math.sin(tSec * 6.8 + phase);
        offsetY = -Math.abs(step) * 2.4;
        rot = signX * (0.025 + step * 0.018);
      }
    } else if (actor.action === 'combo1' || actor.action === 'combo2' || actor.action === 'combo3') {
      // Hand-painted attack frames speak for themselves — keep boots 100% glued to the ground!
      if (!isMultiFrame) {
        const p = Math.min(1, actor.animTime / 0.34);
        const thrust = Math.sin(p * Math.PI);
        offsetX = signX * 7 * thrust;
      }
    } else if (actor.action === 'skill_whirlwind') {
      // Smooth steady spin cleave without seizure-like horizontal flip-flopping!
      const sway = Math.sin(tSec * 10) * 0.05;
      rot = sway;
      offsetY = -2;
    } else if (actor.action === 'skill_slam' || actor.action === 'skill_ult') {
      const p = Math.min(1, actor.animTime / 0.54);
      if (p < 0.38) {
        const up = Math.sin((p / 0.38) * Math.PI * 0.5);
        offsetY = -up * (actor.action === 'skill_ult' ? 22 : 15);
      } else if (p < 0.65) {
        const down = (p - 0.38) / 0.27;
        offsetY = -(1 - down) * (actor.action === 'skill_ult' ? 22 : 15);
      }
    } else if (actor.action === 'hit') {
      const k = Math.sin(Math.min(1, actor.animTime / 0.2) * Math.PI);
      offsetX = -signX * 4.5 * k;
    } else if (actor.action === 'death') {
      const p = Math.min(1, actor.animTime / 0.45);
      rot = -signX * 1.35 * p;
      offsetY = p * 10;
    }

    actor.sprite.scale.set(signX * sx, sy);
    actor.sprite.rotation = rot;
    actor.sprite.position.set(offsetX, offsetY - actor.knockZ);

    if (actor.hitFlashMs > 0) {
      actor.hitFlashMs = Math.max(0, actor.hitFlashMs - dtMs);
      actor.whiteFilter.brightness(3.8, false);
      actor.sprite.filters = [actor.whiteFilter];
    } else if (actor.sprite.filters && actor.sprite.filters.length > 0) {
      actor.sprite.filters = [];
    }
  }

  private faceGridTarget(actor: AnimActor, tgx: number, tgy: number): void {
    const a = gridToWorld(actor.gx, actor.gy);
    const b = gridToWorld(tgx, tgy);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.hypot(dx, dy) > 6) {
      actor.dir = vectorToDirection8(dx, dy);
      // 20px deadzone + 220ms flip lock eliminates frantic left/right jitter!
      if (Math.abs(dx) > 20 && actor.flipLockMs <= 0) {
        const wantRight = dx >= 0;
        if (wantRight !== actor.facingRight) {
          actor.facingRight = wantRight;
          actor.flipLockMs = 220;
        }
      }
    }
  }

  private getEnemiesInRadius(gx: number, gy: number, radius: number): EnemyEntity[] {
    return this.enemies.filter((e) => e.alive && Math.hypot(e.gx - gx, e.gy - gy) <= radius);
  }

  private getActiveOrNearestEnemy(maxRange: number): EnemyEntity | null {
    if (this.selectedEnemyId) {
      const sel = this.enemies.find((e) => e.id === this.selectedEnemyId && e.alive);
      if (sel && Math.hypot(sel.gx - this.hero.gx, sel.gy - this.hero.gy) <= maxRange) return sel;
    }
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.gx - this.hero.gx, e.gy - this.hero.gy);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private pushLog(channel: CombatLogEntry['channel'], text: string, highlight?: ItemQuality): void {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    this.callbacks.onLog({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: ts,
      channel,
      text,
      highlight,
    });
  }

  private computePowerScore(): number {
    let score = this.playerLevel * 440 + this.petState.level * 150 + this.starTier * 390 + this.soulChainsActive * 650;
    for (const eq of Object.values(this.equipped)) {
      if (eq) score += eq.powerScore;
    }
    return score;
  }

  private emitHudSnapshot(): void {
    const selected = this.enemies.find((e) => e.id === this.selectedEnemyId && e.alive) ?? null;
    const targetHud: TargetHudInfo | null = selected
      ? {
          id: selected.id,
          name: selected.name,
          title: selected.title,
          level: selected.level,
          hp: selected.hp,
          maxHp: selected.maxHp,
          tier: selected.tier,
          statusEffects: [
            ...(selected.burnTimerMs > 0 ? (['burn'] as const) : []),
            ...(selected.armorBreakMs > 0 ? (['armor_break'] as const) : []),
          ],
        }
      : null;

    const minimapDots: MinimapEntityDot[] = [
      { id: 'player', x: this.hero.gx / MAP_SIZE, y: this.hero.gy / MAP_SIZE, kind: 'player' },
      { id: 'pet', x: this.petActor.gx / MAP_SIZE, y: this.petActor.gy / MAP_SIZE, kind: 'pet' },
      ...(this.npcActor.container.visible ? [{ id: 'npc', x: this.npcActor.gx / MAP_SIZE, y: this.npcActor.gy / MAP_SIZE, kind: 'npc' as const }] : []),
      ...this.enemies
        .filter((e) => e.alive)
        .map((e) => ({
          id: e.id,
          x: e.gx / MAP_SIZE,
          y: e.gy / MAP_SIZE,
          kind: (e.tier === 'boss' ? 'boss' : e.tier === 'ai_red' || e.tier === 'ai_rival' ? 'ai_player' : 'monster') as MinimapEntityDot['kind'],
        })),
      ...this.lootDrops
        .filter((d) => !d.picked && QUALITY_META[d.item.quality].beam)
        .map((d) => ({ id: d.id, x: d.gx / MAP_SIZE, y: d.gy / MAP_SIZE, kind: 'loot_high' as const })),
    ];

    const hotbarSkills = CLASS_SCHOOLS[this.school].hotbarSkills;
    const skills: SkillRuntimeState[] = hotbarSkills.map((s) => ({
      id: s.id,
      remainingCdMs: this.skillCds[s.id] ?? 0,
      maxCdMs: s.cooldownMs,
      buffActive: s.id === 'skill_slam' && this.enhancedSlamMs > 0,
      buffRemainingMs: s.id === 'skill_slam' ? this.enhancedSlamMs : 0,
    }));

    this.callbacks.onHudUpdate({
      name: this.playerName,
      title: this.playerTitle,
      nation: '楚国',
      school: this.school,
      secondarySchool: this.secondarySchool,
      level: this.playerLevel,
      exp: this.playerExp,
      maxExp: this.playerMaxExp,
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      mp: Math.round(this.playerMp),
      maxMp: this.playerMaxMp,
      atk: this.getPlayerAttackPower(),
      def: this.getPlayerDefense(),
      critRate: this.getPlayerCritRate(),
      soulChainsActive: this.soulChainsActive,
      powerScore: this.computePowerScore(),
      starTier: this.starTier,
      silver: this.silver,
      enhanceStones: this.enhanceStones,
      enhancePity: this.enhancePity,
      comboCount: this.comboCount,
      comboTimerPct: Math.min(100, (this.comboResetTimerMs / 4200) * 100),
      enhancedSlamReady: this.enhancedSlamMs > 0,
      enhancedSlamRemainingMs: this.enhancedSlamMs,
      autoBattle: this.autoBattle,
      autoLootFilter: this.autoLootFilter,
      mapId: this.currentMapId,
      mapName: WORLD_MAPS[this.currentMapId].name,
      coords: { gx: Math.round(this.hero.gx), gy: Math.round(this.hero.gy) },
      fps: this.currentFps,
      activeEntities: 3 + this.enemies.filter((e) => e.alive).length + this.allies.length + this.lootDrops.length,
      skills,
      target: targetHud,
      pet: { ...this.petState },
      mount: { ...this.mountState },
      unlockedMountTier: this.unlockedMountTier,
      quest: { ...this.quest },
      storyActIndex: this.storyActIndex,
      towerMaxFloor: this.towerMaxFloor,
      towerCurrentFloor: this.towerCurrentFloor,
      dailyCounters: { ...this.dailyCounters },
      hiredMercenaries: [...this.hiredMercenaries],
      activeMode: { ...this.activeMode },
      minimapDots,
      equipped: { ...this.equipped },
      inventory: [...this.inventory],
      potionHpCount: this.potionHpCount,
      potionMpCount: this.potionMpCount,
      potionHpCdMs: this.potionHpCdMs,
      potionMpCdMs: this.potionMpCdMs,
      lastAutoSaveAt: this.lastAutoSaveAt,
    });
  }

  public destroy(): void {
    this.destroyed = true;
    this.cleanupListeners?.();
    this.mapTextures?.destroy();
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }
}
