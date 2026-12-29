import { Assets, Rectangle, Texture } from 'pixi.js';
import type { ActionAnimationClip, EntityArchetype } from './SpriteBaker';
import type { ActionState } from '../types/game';

export interface ExternalSpriteSheetMeta {
  image: string;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop: boolean;
  anchorX: number;
  anchorY: number;
}

/**
 * Full External True-Alpha PNG+JSON SpriteSheet Registry.
 * Anti-jitter animation rules:
 *   - Dedicated Idle sheets (`hero_wushu_idle`, `npc_linqingshuang_idle`) use smooth
 *     ping-pong loops (0..N-1..1) at calm 4.5~5 FPS so breathing & capes sway gracefully
 *     with ZERO jump-cut on wrap.
 *   - Entities without a separate idle sheet (`bandit_scout`, `bandit_brute`, `boss_heifeng`,
 *     `pet_qilin`, `mount_steed`) lock to ONE single poised stance frame during idle/walk
 *     instead of wildly cycling mid-run or opposite-hand attack frames!
 *   - Run & Attack sheets play at deliberate, weighty framerates (8.5~11.5 FPS) with
 *     readable follow-through frames.
 */
export class ExternalSpriteSheetRegistry {
  private clips = new Map<string, ActionAnimationClip>();
  private loadedArchetypes = new Set<EntityArchetype>();
  private loadingPromise: Promise<void> | null = null;

  private buildPingPong(textures: Texture[]): Texture[] {
    if (textures.length <= 2) return textures;
    return [...textures, ...textures.slice(1, -1).reverse()];
  }

  public async preloadPilotSheets(): Promise<void> {
    if (this.loadingPromise) return this.loadingPromise;
    this.loadingPromise = (async () => {
      const candidates: Array<{
        archetype: EntityArchetype;
        action: ActionState;
        file: string;
        overrideFps?: number;
        pingPong?: boolean;
        holdLastFrameCount?: number;
        singleStanceActions?: ActionState[];
        singleStanceFrameIdx?: number;
        fallbackAliases?: ActionState[];
        mirrorToArchetypes?: EntityArchetype[];
      }> = [
        {
          archetype: 'hero_wushu',
          action: 'idle',
          file: 'hero_wushu_idle',
          overrideFps: 5,
          pingPong: true,
          fallbackAliases: ['hit', 'death'],
        },
        {
          archetype: 'hero_wushu',
          action: 'run',
          file: 'hero_wushu_run',
          overrideFps: 9,
          fallbackAliases: ['skill_charge'],
        },
        {
          archetype: 'hero_wushu',
          action: 'combo1',
          file: 'hero_wushu_attack',
          overrideFps: 12,
          holdLastFrameCount: 1,
          fallbackAliases: ['combo2', 'combo3', 'skill_whirlwind', 'skill_slam', 'skill_ult'],
        },
        {
          archetype: 'bandit_scout',
          action: 'run',
          file: 'bandit_scout_run',
          overrideFps: 8.5,
          // NEVER run-in-place when idle! Hold calm stance frame 0!
          singleStanceActions: ['idle', 'hit', 'death'],
          singleStanceFrameIdx: 0,
        },
        {
          archetype: 'bandit_scout',
          action: 'combo1',
          file: 'bandit_scout_attack',
          overrideFps: 11,
          holdLastFrameCount: 1,
        },
        {
          archetype: 'bandit_brute',
          action: 'combo1',
          file: 'bandit_brute_attack',
          overrideFps: 10,
          holdLastFrameCount: 1,
          // Lock to single rock-solid ready stance frame 0 for idle/walk (no flickering axe!)
          singleStanceActions: ['idle', 'run', 'hit', 'death'],
          singleStanceFrameIdx: 0,
        },
        {
          archetype: 'boss_heifeng',
          action: 'combo1',
          file: 'boss_heifeng_attack',
          overrideFps: 10,
          holdLastFrameCount: 2,
          // Lock to single imposing warlord stance frame 0 for idle/march (no teleporting halberd!)
          singleStanceActions: ['idle', 'run', 'hit', 'death'],
          singleStanceFrameIdx: 0,
        },
        {
          archetype: 'pet_qilin_infant',
          action: 'run',
          file: 'pet_qilin_infant_run',
          overrideFps: 8,
          // Stand calmly on frame 0 when idle beside hero instead of prancing frantically in place!
          singleStanceActions: ['idle', 'hit'],
          singleStanceFrameIdx: 0,
          fallbackAliases: ['combo1'],
          mirrorToArchetypes: ['pet_qilin_growth', 'pet_qilin_awakened'],
        },
        {
          archetype: 'npc_linqingshuang',
          action: 'idle',
          file: 'npc_linqingshuang_idle',
          overrideFps: 4.5,
          pingPong: true,
          fallbackAliases: ['run', 'combo1'],
        },
        {
          archetype: 'mount_steed',
          action: 'run',
          file: 'mount_steed_run',
          overrideFps: 8.5,
          // Stand completely steady on frame 2 (grounded hooves) when hero stops moving!
          singleStanceActions: ['idle'],
          singleStanceFrameIdx: 2,
        },
      ];

      await Promise.all(
        candidates.map(async (entry) => {
          try {
            const metaUrl = `./assets/sprites/${entry.file}.json`;
            const res = await fetch(metaUrl);
            if (!res.ok) return;
            const meta = (await res.json()) as ExternalSpriteSheetMeta;
            const imgUrl = `./assets/sprites/${meta.image}`;
            const baseTex = await Assets.load<Texture>(imgUrl);
            const source = baseTex.source;

            const rawTextures: Texture[] = [];
            for (let i = 0; i < meta.frames; i++) {
              const rect = new Rectangle(i * meta.frameWidth, 0, meta.frameWidth, meta.frameHeight);
              rawTextures.push(new Texture({ source, frame: rect }));
            }

            let primaryTextures = entry.pingPong ? this.buildPingPong(rawTextures) : [...rawTextures];
            if (entry.holdLastFrameCount && primaryTextures.length > 0) {
              const last = primaryTextures[primaryTextures.length - 1];
              for (let k = 0; k < entry.holdLastFrameCount; k++) primaryTextures.push(last);
            }

            const primaryFps = entry.overrideFps ?? meta.fps;
            const baseClip: ActionAnimationClip = {
              textures: primaryTextures,
              fps: primaryFps,
              loop: meta.loop,
              frameWidth: meta.frameWidth,
              frameHeight: meta.frameHeight,
              anchorX: meta.anchorX,
              anchorY: meta.anchorY,
            };

            const targetArchetypes: EntityArchetype[] = [entry.archetype, ...(entry.mirrorToArchetypes ?? [])];
            for (const arch of targetArchetypes) {
              this.clips.set(`${arch}:${entry.action}`, baseClip);
              this.loadedArchetypes.add(arch);

              // Register rock-solid single-frame poised stance clips (zero ADHD flicker!)
              if (entry.singleStanceActions) {
                const idx = Math.min(rawTextures.length - 1, entry.singleStanceFrameIdx ?? 0);
                const stanceTex = [rawTextures[idx]];
                for (const stAction of entry.singleStanceActions) {
                  const key = `${arch}:${stAction}`;
                  if (this.clips.has(key)) continue;
                  this.clips.set(key, {
                    ...baseClip,
                    textures: stanceTex,
                    fps: 1,
                    loop: stAction === 'idle' || stAction === 'run',
                  });
                }
              }

              if (entry.fallbackAliases) {
                for (const alias of entry.fallbackAliases) {
                  const existingKey = `${arch}:${alias}`;
                  if (this.clips.has(existingKey)) continue;

                  const isLoop = alias === 'idle' || alias === 'run' || alias === 'skill_whirlwind';
                  const fps =
                    alias === 'skill_whirlwind'
                      ? Math.round(primaryFps * 1.25)
                      : alias === 'hit' || alias === 'death'
                      ? 4
                      : primaryFps;

                  this.clips.set(existingKey, {
                    ...baseClip,
                    textures: alias === 'hit' || alias === 'death' ? [rawTextures[0]] : primaryTextures,
                    fps,
                    loop: isLoop,
                  });
                }
              }
            }
          } catch {
            // Gracefully fall back if sheet is absent
          }
        })
      );
    })();
    return this.loadingPromise;
  }

  public getClip(archetype: EntityArchetype, action: ActionState): ActionAnimationClip | null {
    return this.clips.get(`${archetype}:${action}`) ?? null;
  }

  public hasExternalSheet(archetype: EntityArchetype): boolean {
    return this.loadedArchetypes.has(archetype);
  }
}

export const externalSpriteRegistry = new ExternalSpriteSheetRegistry();
