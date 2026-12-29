import { Assets, Texture } from 'pixi.js';
import type { MapId } from '../types/game';
import { TILE_W, TILE_H } from './IsoMath';

export interface ExternalEnvAssets {
  stoneTiles: Texture[];
  wildTiles: Texture[];
  roadTiles: Texture[];
  pavilion: Texture;
  treeMaple: Texture;
  treePine: Texture;
  brazier: Texture;
  stoneLantern: Texture;
}

let cachedExternalEnv: ExternalEnvAssets | null = null;
let envLoadingPromise: Promise<ExternalEnvAssets | null> | null = null;

/**
 * Preloads the real Banana-baked seamless 4-variant isometric ground tiles & painterly props
 * from `./assets/env/*.png`. Shared cleanly across biome switches without re-decoding PNGs.
 */
export async function preloadExternalEnvTextures(): Promise<ExternalEnvAssets | null> {
  if (cachedExternalEnv) return cachedExternalEnv;
  if (envLoadingPromise) return envLoadingPromise;
  envLoadingPromise = (async () => {
    try {
      const [
        st0, st1, st2, st3,
        wi0, wi1, wi2, wi3,
        rd0, rd1, rd2, rd3,
        pavilion, treeMaple, treePine, brazier, stoneLantern,
      ] = await Promise.all([
        Assets.load<Texture>('./assets/env/tile_stone_0.png'),
        Assets.load<Texture>('./assets/env/tile_stone_1.png'),
        Assets.load<Texture>('./assets/env/tile_stone_2.png'),
        Assets.load<Texture>('./assets/env/tile_stone_3.png'),
        Assets.load<Texture>('./assets/env/tile_wild_0.png'),
        Assets.load<Texture>('./assets/env/tile_wild_1.png'),
        Assets.load<Texture>('./assets/env/tile_wild_2.png'),
        Assets.load<Texture>('./assets/env/tile_wild_3.png'),
        Assets.load<Texture>('./assets/env/tile_road_0.png'),
        Assets.load<Texture>('./assets/env/tile_road_1.png'),
        Assets.load<Texture>('./assets/env/tile_road_2.png'),
        Assets.load<Texture>('./assets/env/tile_road_3.png'),
        Assets.load<Texture>('./assets/env/prop_pavilion.png'),
        Assets.load<Texture>('./assets/env/prop_tree_maple.png'),
        Assets.load<Texture>('./assets/env/prop_tree_pine.png'),
        Assets.load<Texture>('./assets/env/prop_brazier.png'),
        Assets.load<Texture>('./assets/env/prop_stone_lantern.png'),
      ]);
      cachedExternalEnv = {
        stoneTiles: [st0, st1, st2, st3],
        wildTiles: [wi0, wi1, wi2, wi3],
        roadTiles: [rd0, rd1, rd2, rd3],
        pavilion,
        treeMaple,
        treePine,
        brazier,
        stoneLantern,
      };
      return cachedExternalEnv;
    } catch {
      return null;
    }
  })();
  return envLoadingPromise;
}

/**
 * Per-Map Biome Texture & Landmark Generator (PRD 4.3 & 6.2.2).
 * Each of the 6 world maps builds its own tailored low-saturation antique palette,
 * plaque/landmark architecture, foliage/crystals, and lighting glow textures,
 * and cleanly calls `destroy()` on map change so mobile VRAM stays well under 200MB!
 */
export interface MapTextureBundle {
  biomeId: MapId;
  plaqueTitle: string;
  biomeTint: number;
  grassTiles: Texture[];
  stoneTiles: Texture[];
  dirtTiles: Texture[];
  treePrimary: Texture;
  treeSecondary: Texture;
  brazier: Texture;
  landmark: Texture;
  pillarProp: Texture;
  magicCircleGold: Texture;
  magicCircleCrimson: Texture;
  magicCircleCyan: Texture;
  magicCircleTaiji: Texture;
  softFireGlow: Texture;
  destroy: () => void;
}

interface BiomeVisualSpec {
  plaqueTitle: string;
  grassPalette: [string, string, string];
  stonePalette: [string, string];
  dirtPalette: [string, string];
  foliageA: [string, string, string];
  foliageB: [string, string, string];
  roofColor: [string, string];
  glowColor: [string, string];
  isVolcanic?: boolean;
  isAbyss?: boolean;
  isFortress?: boolean;
}

const BIOME_SPECS: Record<MapId, BiomeVisualSpec> = {
  qingyuan_village: {
    plaqueTitle: '清源村',
    grassPalette: ['#283227', '#1d251e', '#596b4d'],
    stonePalette: ['#363c44', '#242930'],
    dirtPalette: ['#3f342a', '#2c231b'],
    foliageA: ['#b33b22', '#822318', '#4a120d'], // autumn maple
    foliageB: ['#2f4d3b', '#1e3528', '#12221a'], // pine
    roofColor: ['#344052', '#19212c'],
    glowColor: ['rgba(255, 205, 110, 0.44)', 'rgba(255, 128, 36, 0.18)'],
  },
  phoenix_city: {
    plaqueTitle: '凤凰城',
    grassPalette: ['#322d23', '#231f18', '#7a6342'],
    stonePalette: ['#453c36', '#2c2623'],
    dirtPalette: ['#4a392b', '#33261d'],
    foliageA: ['#d97724', '#9a4316', '#54200c'], // golden phoenix ginkgo
    foliageB: ['#a83226', '#721d17', '#400f0d'],
    roofColor: ['#632620', '#33110e'],
    glowColor: ['rgba(255, 180, 92, 0.48)', 'rgba(235, 90, 32, 0.22)'],
  },
  chu_royal_city: {
    plaqueTitle: '楚国王城',
    grassPalette: ['#262e30', '#1b2224', '#506468'],
    stonePalette: ['#44464e', '#2a2d35'],
    dirtPalette: ['#423a31', '#2c261f'],
    foliageA: ['#c28b2c', '#855817', '#452b0a'], // imperial gold cypress
    foliageB: ['#25453b', '#172e27', '#0e1d19'],
    roofColor: ['#8c6323', '#452f0f'],
    glowColor: ['rgba(255, 224, 130, 0.46)', 'rgba(212, 160, 48, 0.2)'],
  },
  border_pass: {
    plaqueTitle: '龙牙关',
    grassPalette: ['#332c24', '#241e18', '#6b5842'],
    stonePalette: ['#3b3836', '#252322'],
    dirtPalette: ['#473528', '#2e2118'],
    foliageA: ['#693524', '#421f15', '#26110b'], // scorched war trees
    foliageB: ['#473c32', '#2d251f', '#1c1612'],
    roofColor: ['#3b3634', '#1d1a19'],
    glowColor: ['rgba(255, 150, 72, 0.5)', 'rgba(215, 65, 25, 0.24)'],
    isFortress: true,
  },
  ancient_dragon_lair: {
    plaqueTitle: '远古龙穴',
    grassPalette: ['#261818', '#170d0e', '#7a2c1c'],
    stonePalette: ['#332626', '#1e1616'],
    dirtPalette: ['#401d15', '#260f0b'],
    foliageA: ['#f97316', '#9a2a14', '#3d100a'], // lava crystal spires
    foliageB: ['#52322e', '#301b19', '#1a0e0d'],
    roofColor: ['#4a1d19', '#240b09'],
    glowColor: ['rgba(255, 118, 45, 0.54)', 'rgba(220, 38, 38, 0.26)'],
    isVolcanic: true,
  },
  jiuyou_abyss: {
    plaqueTitle: '九幽魔域',
    grassPalette: ['#1c1829', '#110e1a', '#5b428a'],
    stonePalette: ['#2b263b', '#191624'],
    dirtPalette: ['#291d36', '#191124'],
    foliageA: ['#a855f7', '#6b21a8', '#2e1065'], // abyssal rune crystals
    foliageB: ['#38bdf8', '#1e40af', '#172554'],
    roofColor: ['#31214a', '#160d24'],
    glowColor: ['rgba(192, 132, 252, 0.5)', 'rgba(126, 34, 206, 0.24)'],
    isAbyss: true,
  },
};

function createDiamondTile(drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = TILE_W + 2;
  c.height = TILE_H + 2;
  const ctx = c.getContext('2d')!;
  ctx.translate(1, 1);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(TILE_W / 2, 0);
  ctx.lineTo(TILE_W, TILE_H / 2);
  ctx.lineTo(TILE_W / 2, TILE_H);
  ctx.lineTo(0, TILE_H / 2);
  ctx.closePath();
  ctx.clip();

  drawFn(ctx, TILE_W, TILE_H);
  ctx.restore();

  return Texture.from(c);
}

export function createMapBiomeTextures(biomeId: MapId): MapTextureBundle {
  const spec = BIOME_SPECS[biomeId];
  const created: Texture[] = [];
  const track = (t: Texture) => {
    created.push(t);
    return t;
  };

  // 1. Ground Base Tiles (Desaturated organic earth / volcanic basalt / abyssal stone)
  const grassTiles = [0, 1, 2].map((variant) =>
    track(
      createDiamondTile((ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, spec.grassPalette[0]);
        g.addColorStop(1, spec.grassPalette[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 30; i++) {
          const rx = ((i * 37 + variant * 19) % 88) + 8;
          const ry = ((i * 23 + variant * 13) % 40) + 6;
          ctx.fillStyle = i % 3 === 0 ? `${spec.grassPalette[2]}40` : 'rgba(8, 10, 14, 0.28)';
          ctx.fillRect(rx, ry, 3, 1.8);
        }

        if (spec.isVolcanic && variant === 1) {
          // Subtle glowing magma vein cracks in Dragon Lair
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(w * 0.28, h * 0.42);
          ctx.lineTo(w * 0.52, h * 0.56);
          ctx.lineTo(w * 0.72, h * 0.44);
          ctx.stroke();
        } else if (spec.isAbyss && variant === 2) {
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.32)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(w * 0.32, h * 0.35);
          ctx.lineTo(w * 0.65, h * 0.62);
          ctx.stroke();
        } else {
          ctx.strokeStyle = `${spec.grassPalette[2]}48`;
          ctx.lineWidth = 1;
          for (let i = 0; i < 5; i++) {
            const bx = 24 + ((i * 19 + variant * 11) % 56);
            const by = 14 + ((i * 13 + variant * 7) % 24);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - 2, by - 4);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + 2, by - 3.5);
            ctx.stroke();
          }
        }
      })
    )
  );

  // 2. Central Plaza Flagstones with crisp bevel & mortar wear
  const stoneTiles = [0, 1].map((variant) =>
    track(
      createDiamondTile((ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, spec.stonePalette[0]);
        g.addColorStop(1, spec.stonePalette[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(8, 10, 16, 0.62)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w * 0.25, h * 0.25);
        ctx.lineTo(w * 0.75, h * 0.75);
        ctx.moveTo(w * 0.75, h * 0.25);
        ctx.lineTo(w * 0.25, h * 0.75);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(220, 208, 185, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 2);
        ctx.lineTo(w - 2, h * 0.5);
        ctx.stroke();

        // Subtle weathering / runes
        ctx.fillStyle = spec.isAbyss
          ? 'rgba(168, 85, 247, 0.18)'
          : spec.isVolcanic
          ? 'rgba(249, 115, 22, 0.16)'
          : 'rgba(65, 86, 62, 0.24)';
        ctx.fillRect(w * 0.42 + variant * 8, h * 0.44, 6, 3);
      })
    )
  );

  // 3. Road / Dirt Tiles
  const dirtTiles = [0, 1].map((variant) =>
    track(
      createDiamondTile((ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, spec.dirtPalette[0]);
        g.addColorStop(1, spec.dirtPalette[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 24; i++) {
          const rx = ((i * 29 + variant * 17) % 82) + 10;
          const ry = ((i * 19 + variant * 11) % 36) + 8;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 118, 92, 0.2)' : 'rgba(18, 14, 12, 0.28)';
          ctx.fillRect(rx, ry, 3, 1.5);
        }
      })
    )
  );

  // 4. Biome Primary Scenery Prop (Painterly Maple / Crystal Spire / War Banner Tree)
  const makeTreeOrCrystal = (palette: [string, string, string], isCrystal: boolean) =>
    track(
      (() => {
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = 192;
        const ctx = c.getContext('2d')!;

        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(80, 172, 40, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        if (isCrystal) {
          // Crystalline Volcanic / Abyssal Monolith Cluster
          const shards = [
            { x: 80, top: 26, w: 22, h: 146 },
            { x: 54, top: 68, w: 16, h: 102 },
            { x: 108, top: 76, w: 15, h: 94 },
          ];
          for (const s of shards) {
            const g = ctx.createLinearGradient(s.x - s.w, s.top, s.x + s.w, 172);
            g.addColorStop(0, palette[0]);
            g.addColorStop(0.5, palette[1]);
            g.addColorStop(1, palette[2]);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(s.x, s.top);
            ctx.lineTo(s.x + s.w, s.top + 38);
            ctx.lineTo(s.x + s.w * 0.72, 172);
            ctx.lineTo(s.x - s.w * 0.72, 172);
            ctx.lineTo(s.x - s.w, s.top + 38);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          return Texture.from(c);
        }

        // Gnarled painterly trunk with bark highlights
        const trunkGrad = ctx.createLinearGradient(68, 90, 92, 172);
        trunkGrad.addColorStop(0, '#4c3528');
        trunkGrad.addColorStop(0.55, '#332219');
        trunkGrad.addColorStop(1, '#1d130e');
        ctx.fillStyle = trunkGrad;
        ctx.beginPath();
        ctx.moveTo(69, 172);
        ctx.quadraticCurveTo(75, 130, 74, 86);
        ctx.lineTo(86, 86);
        ctx.quadraticCurveTo(85, 130, 93, 172);
        ctx.closePath();
        ctx.fill();

        // Painterly layered foliage canopy with dappled rim light
        const clusters = [
          { x: 50, y: 92, r: 30, col: palette[1] },
          { x: 110, y: 94, r: 28, col: palette[1] },
          { x: 80, y: 74, r: 38, col: palette[0] },
          { x: 64, y: 54, r: 26, col: palette[0] },
          { x: 96, y: 58, r: 24, col: palette[1] },
          { x: 78, y: 42, r: 22, col: palette[0] },
        ];
        for (const cl of clusters) {
          const g = ctx.createRadialGradient(cl.x - 8, cl.y - 8, 4, cl.x, cl.y, cl.r);
          g.addColorStop(0, cl.col);
          g.addColorStop(0.7, palette[1]);
          g.addColorStop(1, palette[2]);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle sunlit leaf flecks
        ctx.fillStyle = 'rgba(255, 226, 170, 0.22)';
        for (let i = 0; i < 16; i++) {
          const lx = 44 + ((i * 23) % 72);
          const ly = 36 + ((i * 17) % 58);
          ctx.beginPath();
          ctx.ellipse(lx, ly, 4.5, 2.2, i * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        return Texture.from(c);
      })()
    );

  const treePrimary = makeTreeOrCrystal(spec.foliageA, Boolean(spec.isVolcanic || spec.isAbyss));
  const treeSecondary = makeTreeOrCrystal(spec.foliageB, Boolean(spec.isAbyss));

  // 5. Biome Landmark Pavilion / War Fortress Gate / Dragon Altar
  const landmark = track(
    (() => {
      const c = document.createElement('canvas');
      c.width = 264;
      c.height = 240;
      const ctx = c.getContext('2d')!;

      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(132, 214, 96, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-tiered carved stone dais
      const daisGrad = ctx.createLinearGradient(40, 175, 224, 220);
      daisGrad.addColorStop(0, '#4c525e');
      daisGrad.addColorStop(1, '#262a33');
      ctx.fillStyle = daisGrad;
      ctx.beginPath();
      ctx.moveTo(132, 174);
      ctx.lineTo(222, 202);
      ctx.lineTo(132, 226);
      ctx.lineTo(42, 202);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c89b44';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Crimson lacquer / Obsidian pillars with gold base rings
      const pillars = [76, 114, 150, 188];
      for (const px of pillars) {
        const pg = ctx.createLinearGradient(px - 6, 92, px + 6, 198);
        pg.addColorStop(0, spec.isAbyss ? '#4c1d95' : spec.isFortress ? '#44403c' : '#8b2420');
        pg.addColorStop(1, '#290d0b');
        ctx.fillStyle = pg;
        ctx.fillRect(px - 6, 94, 12, 102);
        ctx.fillStyle = '#d4a346';
        ctx.fillRect(px - 7, 190, 14, 6);
        ctx.fillRect(px - 7, 94, 14, 4);
      }

      // Sweeping double-eave upturned Chinese roof with ridge finials
      const drawEave = (topY: number, botY: number, halfW: number) => {
        const rg = ctx.createLinearGradient(132, topY, 132, botY);
        rg.addColorStop(0, spec.roofColor[0]);
        rg.addColorStop(1, spec.roofColor[1]);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(132, topY);
        ctx.quadraticCurveTo(132 + halfW * 0.56, topY + (botY - topY) * 0.5, 132 + halfW, botY - 12);
        ctx.lineTo(132 + halfW * 0.88, botY + 6);
        ctx.lineTo(132, botY + 18);
        ctx.lineTo(132 - halfW * 0.88, botY + 6);
        ctx.lineTo(132 - halfW, botY - 12);
        ctx.quadraticCurveTo(132 - halfW * 0.56, topY + (botY - topY) * 0.5, 132, topY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d4a346';
        ctx.lineWidth = 2;
        ctx.stroke();
      };

      drawEave(52, 112, 112);
      drawEave(18, 68, 76);

      // Golden imperial plaque with current Map Name
      ctx.fillStyle = '#1f150e';
      ctx.fillRect(92, 98, 80, 24);
      ctx.strokeStyle = '#e6b85c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(92, 98, 80, 24);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 14px "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText(spec.plaqueTitle, 132, 115);

      return Texture.from(c);
    })()
  );

  // 6. Bronze Brazier
  const brazier = track(
    (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 84;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(32, 72, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#332d28';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(22, 70);
      ctx.lineTo(27, 48);
      ctx.moveTo(42, 70);
      ctx.lineTo(37, 48);
      ctx.moveTo(32, 73);
      ctx.lineTo(32, 48);
      ctx.stroke();
      const bowl = ctx.createLinearGradient(16, 36, 48, 52);
      bowl.addColorStop(0, '#8c6943');
      bowl.addColorStop(1, '#3b2c1d');
      ctx.fillStyle = bowl;
      ctx.beginPath();
      ctx.ellipse(32, 45, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.isAbyss ? '#a855f7' : '#f97316';
      ctx.beginPath();
      ctx.ellipse(32, 43, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.isAbyss ? '#e9d5ff' : '#fde047';
      ctx.beginPath();
      ctx.ellipse(32, 42, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      return Texture.from(c);
    })()
  );

  // 7. Carved Stone Lantern / War Banner
  const pillarProp = track(
    (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 104;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(32, 92, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c525c';
      ctx.fillRect(28, 42, 8, 48);
      ctx.fillStyle = '#3d424b';
      ctx.fillRect(20, 84, 24, 8);
      ctx.fillStyle = spec.isAbyss ? '#c084fc' : '#fbbf24';
      ctx.fillRect(25, 28, 14, 14);
      ctx.fillStyle = '#333842';
      ctx.beginPath();
      ctx.moveTo(32, 12);
      ctx.lineTo(48, 28);
      ctx.lineTo(16, 28);
      ctx.closePath();
      ctx.fill();
      return Texture.from(c);
    })()
  );

  // 8. Magic Circles (Gold, Crimson, Cyan Ice/Lightning, Taiji Immortal)
  const makeCircle = (primary: string, secondary: string, isTaiji = false) =>
    track(
      (() => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d')!;
        ctx.translate(128, 128);

        const glow = ctx.createRadialGradient(0, 0, 18, 0, 0, 118);
        glow.addColorStop(0, 'rgba(255,255,255,0)');
        glow.addColorStop(0.62, secondary);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = primary;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 104, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.stroke();

        if (isTaiji) {
          ctx.beginPath();
          ctx.arc(0, -34, 34, -Math.PI / 2, Math.PI / 2);
          ctx.arc(0, 34, 34, -Math.PI / 2, Math.PI / 2, true);
          ctx.stroke();
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.arc(0, -34, 7, 0, Math.PI * 2);
          ctx.arc(0, 34, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const b = a + (Math.PI * 3) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 82, Math.sin(a) * 82);
            ctx.lineTo(Math.cos(b) * 82, Math.sin(b) * 82);
            ctx.stroke();
            ctx.fillStyle = primary;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 94, Math.sin(a) * 94, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        return Texture.from(c);
      })()
    );

  const softFireGlow = track(
    (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.translate(128, 96);
      ctx.scale(1, 0.65);
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 120);
      grad.addColorStop(0, spec.glowColor[0]);
      grad.addColorStop(0.45, spec.glowColor[1]);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return Texture.from(c);
    })()
  );

  const ext = cachedExternalEnv;
  const biomeTintMap: Record<MapId, number> = {
    qingyuan_village: 0xffffff,
    phoenix_city: 0xffebd6,
    chu_royal_city: 0xf4ecd8,
    border_pass: 0xebd6c4,
    ancient_dragon_lair: 0xffb89c,
    jiuyou_abyss: 0xcab8f5,
  };

  return {
    biomeId,
    plaqueTitle: spec.plaqueTitle,
    biomeTint: biomeTintMap[biomeId],
    grassTiles: ext ? ext.wildTiles : grassTiles,
    stoneTiles: ext ? ext.stoneTiles : stoneTiles,
    dirtTiles: ext ? ext.roadTiles : dirtTiles,
    treePrimary: ext && !spec.isVolcanic && !spec.isAbyss ? ext.treeMaple : treePrimary,
    treeSecondary: ext && !spec.isAbyss ? ext.treePine : treeSecondary,
    brazier: ext ? ext.brazier : brazier,
    landmark: ext ? ext.pavilion : landmark,
    pillarProp: ext ? ext.stoneLantern : pillarProp,
    magicCircleGold: makeCircle('rgba(251, 191, 36, 0.88)', 'rgba(245, 158, 11, 0.28)'),
    magicCircleCrimson: makeCircle('rgba(249, 115, 22, 0.92)', 'rgba(220, 38, 38, 0.34)'),
    magicCircleCyan: makeCircle('rgba(56, 189, 248, 0.92)', 'rgba(37, 99, 235, 0.32)'),
    magicCircleTaiji: makeCircle('rgba(45, 212, 191, 0.92)', 'rgba(13, 148, 136, 0.3)', true),
    softFireGlow,
    destroy: () => {
      created.forEach((t) => t.destroy(true));
    },
  };
}

// Backward-compatible alias
export function createQingyuanTextures(): MapTextureBundle {
  return createMapBiomeTextures('qingyuan_village');
}
