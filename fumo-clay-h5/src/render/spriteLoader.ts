import { Assets, Rectangle, Texture } from 'pixi.js';

export interface LoadedSpriteSheet {
  key: string;
  animations: Record<string, Texture[]>;
  frameW: number;
  frameH: number;
  anchorX: number;
  anchorY: number;
}

interface RawSheetJson {
  frames: Record<
    string,
    {
      frame: { x: number; y: number; w: number; h: number };
      anchor?: { x: number; y: number };
    }
  >;
  animations: Record<string, string[]>;
  meta: {
    image: string;
    frameSize: { w: number; h: number };
    footBaselineY: number;
  };
}

const sheetCache = new Map<string, Promise<LoadedSpriteSheet>>();
const texCache = new Map<string, Promise<Texture>>();

export function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  return `./assets/${clean}`;
}

export function loadImageTexture(relPath: string): Promise<Texture> {
  const key = relPath.replace(/^\/+/, '');
  if (!texCache.has(key)) {
    const p = Assets.load<Texture>(assetUrl(key));
    texCache.set(key, p);
  }
  return texCache.get(key)!;
}

export function loadClaySpriteSheet(spriteKey: string): Promise<LoadedSpriteSheet> {
  if (!sheetCache.has(spriteKey)) {
    const promise = (async () => {
      const jsonUrl = assetUrl(`sprites/${spriteKey}.json`);
      const pngUrl = assetUrl(`sprites/${spriteKey}.png`);
      const [metaRes, baseTexture] = await Promise.all([
        fetch(jsonUrl).then((r) => {
          if (!r.ok) throw new Error(`Missing sprite sheet JSON: ${jsonUrl}`);
          return r.json() as Promise<RawSheetJson>;
        }),
        Assets.load<Texture>(pngUrl),
      ]);

      const source = baseTexture.source;
      const animations: Record<string, Texture[]> = {};

      for (const [animName, frameIds] of Object.entries(metaRes.animations)) {
        animations[animName] = frameIds.map((fid) => {
          const rect = metaRes.frames[fid].frame;
          return new Texture({
            source,
            frame: new Rectangle(rect.x, rect.y, rect.w, rect.h),
          });
        });
      }

      const fw = metaRes.meta.frameSize.w;
      const fh = metaRes.meta.frameSize.h;
      const anchorY = metaRes.meta.footBaselineY / fh;

      return {
        key: spriteKey,
        animations,
        frameW: fw,
        frameH: fh,
        anchorX: 0.5,
        anchorY,
      };
    })();
    sheetCache.set(spriteKey, promise);
  }
  return sheetCache.get(spriteKey)!;
}
