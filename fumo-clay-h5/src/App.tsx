import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Application } from 'pixi.js';
import { Smartphone, Sparkles, Play, FolderOpen, RotateCcw } from 'lucide-react';
import { createHeroState } from '@/data/heroes';
import { ITEMS } from '@/data/items';
import { MAPS } from '@/data/maps';
import { getCurrentObjective } from '@/data/quests';
import { SKILLS } from '@/data/skills';
import type { DialogLine, HeroState, InventoryEntry, SaveSlotData } from '@/data/types';
import {
  buildTurnOrder,
  chooseAutoHeroAction,
  createBattleState,
  endRoundTick,
  resolveEnemyTurn,
  resolveHeroAction,
  type BattleAction,
  type BattleState,
} from '@/core/battle';
import {
  getFinalEndingDialogs,
  getGolemVictoryDialogs,
  getIntroDialogs,
  getNpcInteraction,
  type NpcInteractionOutcome,
} from '@/core/dialogs';
import { findPath, isTileWalkable, type GridPoint } from '@/core/pathfinding';
import { AUTO_SAVE_SLOT, listAllSaves, saveToSlot } from '@/core/saveDb';
import { clampHeroVitals, fullHealHero, getEffectiveStats } from '@/core/stats';
import { sound, type BgmTheme } from '@/render/audio';
import { BattleStage } from '@/render/BattleStage';
import { ExplorationStage } from '@/render/ExplorationStage';
import { assetUrl } from '@/render/spriteLoader';
import { ActionDock, type DockTab } from '@/ui/ActionDock';
import { BattleHud } from '@/ui/BattleHud';
import { DialogModal } from '@/ui/DialogModal';
import { MenuModal } from '@/ui/MenuModal';
import { Minimap } from '@/ui/Minimap';
import { MobileJoystick } from '@/ui/MobileJoystick';
import { PartyHud } from '@/ui/PartyHud';
import { ShopModal } from '@/ui/ShopModal';
import { SystemModal } from '@/ui/SystemModal';

type ScreenMode = 'title' | 'explore' | 'battle';

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function createFreshGameState() {
  const liu = clampHeroVitals(createHeroState('liu', 1));
  const eff = getEffectiveStats(liu);
  liu.hp = eff.maxHp;
  liu.mp = eff.maxMp;
  return {
    mapId: 'qingfeng_village',
    playerX: 10,
    playerY: 9,
    facing: 'down' as 'down' | 'up' | 'left' | 'right',
    gold: 120,
    playTimeSec: 0,
    stepCount: 0,
    party: [liu],
    inventory: [
      { itemId: 'jin_chuang_yao', count: 3 },
      { itemId: 'hui_qi_dan', count: 2 },
      { itemId: 'qing_xin_cao', count: 1 },
    ] as InventoryEntry[],
    openedChests: [] as string[],
    flags: {} as Record<string, boolean>,
    exploredMaps: {} as Record<string, string[]>,
  };
}

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [hasSaves, setHasSaves] = useState(false);
  const [latestSave, setLatestSave] = useState<SaveSlotData | null>(null);

  // Core game state
  const [mapId, setMapId] = useState('qingfeng_village');
  const [playerTile, setPlayerTile] = useState({ x: 10, y: 9 });
  const [party, setParty] = useState<HeroState[]>(() => createFreshGameState().party);
  const [gold, setGold] = useState(120);
  const [inventory, setInventory] = useState<InventoryEntry[]>(() => createFreshGameState().inventory);
  const [openedChests, setOpenedChests] = useState<string[]>([]);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [exploredMaps, setExploredMaps] = useState<Record<string, string[]>>({});
  const [muted, setMuted] = useState(false);

  // Overlays & modals
  const [dialogLines, setDialogLines] = useState<DialogLine[] | null>(null);
  const pendingAfterDialogRef = useRef<(() => void) | null>(null);
  const [activeMenuTab, setActiveMenuTab] = useState<'party' | 'magic' | 'items' | null>(null);
  const [showSystemModal, setShowSystemModal] = useState(false);
  const [shopState, setShopState] = useState<{ title: string; itemIds: string[]; allowInnRest?: boolean } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showEndingModal, setShowEndingModal] = useState(false);
  const [nearInteractPrompt, setNearInteractPrompt] = useState<string | null>(null);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissedPortrait, setDismissedPortrait] = useState(false);

  // Battle state
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [activeBattleHeroIdx, setActiveBattleHeroIdx] = useState<number>(-1);
  const [selectedEnemyIdx, setSelectedEnemyIdx] = useState<number>(0);
  const [autoBattle, setAutoBattle] = useState(false);
  const [battleBusy, setBattleBusy] = useState(false);
  const [battleBanner, setBattleBanner] = useState('');

  // Refs for real-time loops & PixiJS stages
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const pixiAppRef = useRef<Application | null>(null);
  const exploreStageRef = useRef<ExplorationStage | null>(null);
  const battleStageRef = useRef<BattleStage | null>(null);

  const playerPosRef = useRef({ x: 10, y: 9 });
  const facingRef = useRef<'down' | 'up' | 'left' | 'right'>('down');
  const keysRef = useRef<Set<string>>(new Set());
  const joyVecRef = useRef({ x: 0, y: 0 });
  const autoPathRef = useRef<GridPoint[]>([]);
  const pendingInteractRef = useRef<{ kind: 'npc' | 'chest'; id: string } | null>(null);
  const stepsSinceEncounterRef = useRef(0);
  const totalStepsRef = useRef(0);
  const playTimeRef = useRef(0);
  const stepSfxTimerRef = useRef(0);
  const portalCooldownRef = useRef(0);

  // Latest-state refs for async battle & event callbacks
  const partyRef = useRef(party);
  partyRef.current = party;
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;
  const goldRef = useRef(gold);
  goldRef.current = gold;
  const flagsRef = useRef(flags);
  flagsRef.current = flags;
  const openedChestsRef = useRef(openedChests);
  openedChestsRef.current = openedChests;
  const exploredRef = useRef(exploredMaps);
  exploredRef.current = exploredMaps;
  const mapIdRef = useRef(mapId);
  mapIdRef.current = mapId;
  const battleRef = useRef(battle);
  battleRef.current = battle;
  const autoBattleRef = useRef(autoBattle);
  autoBattleRef.current = autoBattle;
  const uiBlockedRef = useRef(false);
  uiBlockedRef.current = Boolean(dialogLines || activeMenuTab || showSystemModal || shopState || showEndingModal);

  // Battle turn queue ref
  const turnQueueRef = useRef<Array<{ type: 'hero' | 'enemy'; index: number }>>([]);
  const battleActiveRef = useRef(false);

  const currentMap = MAPS[mapId] ?? MAPS.qingfeng_village;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Portrait orientation detector for mobile
  useEffect(() => {
    const check = () => {
      setIsPortraitMobile(window.innerWidth < 680 && window.innerHeight > window.innerWidth * 1.12);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Load existing saves summary for Title screen
  const refreshSaves = useCallback(async () => {
    const all = await listAllSaves();
    setHasSaves(all.length > 0);
    if (all.length > 0) {
      const sorted = [...all].sort((a, b) => b.savedAt - a.savedAt);
      setLatestSave(sorted[0]);
    } else {
      setLatestSave(null);
    }
  }, []);

  useEffect(() => {
    refreshSaves();
  }, [refreshSaves]);

  // Playtime counter
  useEffect(() => {
    if (screen === 'title') return;
    const t = window.setInterval(() => {
      playTimeRef.current += 1;
    }, 1000);
    return () => window.clearInterval(t);
  }, [screen]);

  // Fog-of-war explorer helper
  const revealAround = useCallback((mId: string, cx: number, cy: number) => {
    const m = MAPS[mId];
    if (!m) return;
    setExploredMaps((prev) => {
      const existing = new Set(prev[mId] ?? []);
      let changed = false;
      const rx = Math.round(cx);
      const ry = Math.round(cy);
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > 18) continue;
          const nx = rx + dx;
          const ny = ry + dy;
          if (nx >= 0 && ny >= 0 && nx < m.width && ny < m.height) {
            const k = `${nx},${ny}`;
            if (!existing.has(k)) {
              existing.add(k);
              changed = true;
            }
          }
        }
      }
      if (!changed) return prev;
      return { ...prev, [mId]: Array.from(existing) };
    });
  }, []);

  const exploredSet = useMemo(() => new Set(exploredMaps[mapId] ?? []), [exploredMaps, mapId]);

  const buildCurrentSavePayload = useCallback(
    (): Omit<SaveSlotData, 'slotId' | 'savedAt'> => ({
      mapId: mapIdRef.current,
      mapName: MAPS[mapIdRef.current]?.name ?? '清风村',
      playerX: Math.round(playerPosRef.current.x),
      playerY: Math.round(playerPosRef.current.y),
      playerFacing: facingRef.current,
      gold: goldRef.current,
      playTimeSec: playTimeRef.current,
      stepCount: totalStepsRef.current,
      party: partyRef.current,
      inventory: inventoryRef.current,
      openedChests: openedChestsRef.current,
      flags: flagsRef.current,
      exploredMaps: exploredRef.current,
    }),
    []
  );

  const performAutoSave = useCallback(async () => {
    try {
      await saveToSlot(AUTO_SAVE_SLOT, buildCurrentSavePayload());
      refreshSaves();
    } catch {
      // ignore storage quota edge cases
    }
  }, [buildCurrentSavePayload, refreshSaves]);

  const playMapBgm = useCallback((mId: string) => {
    const m = MAPS[mId];
    if (!m) return;
    const theme: BgmTheme =
      m.theme === 'village' ? 'village' : m.theme === 'wild' ? 'wild' : 'cave';
    sound.playBgm(theme);
  }, []);

  // ========================================================
  // BATTLE ENGINE ORCHESTRATION
  // ========================================================
  const startBattle = useCallback(
    (monsterIds: string[], isBoss = false, bossNpcId?: string) => {
      const m = MAPS[mapIdRef.current];
      const bState = createBattleState(monsterIds, m.battleBg, isBoss, bossNpcId);
      setBattle(bState);
      battleRef.current = bState;
      setSelectedEnemyIdx(0);
      setActiveBattleHeroIdx(-1);
      setBattleBanner(bState.logs[0]);
      setBattleBusy(false);
      battleActiveRef.current = true;
      autoPathRef.current = [];
      sound.playSfx('encounter');
      sound.playBgm(isBoss ? 'boss' : 'battle');
      setScreen('battle');
    },
    []
  );

  const advanceBattleQueue = useCallback(async () => {
    if (!battleActiveRef.current) return;
    const curBattle = battleRef.current;
    if (!curBattle || curBattle.status !== 'ongoing') return;

    // Refill round queue if empty
    if (turnQueueRef.current.length === 0) {
      const order = buildTurnOrder(partyRef.current, curBattle.enemies);
      turnQueueRef.current = order.map((o) => ({ type: o.type, index: o.index }));
    }

    while (turnQueueRef.current.length > 0) {
      const next = turnQueueRef.current.shift()!;
      const b = battleRef.current;
      if (!b || b.status !== 'ongoing') return;

      if (next.type === 'hero') {
        const h = partyRef.current[next.index];
        if (!h || h.hp <= 0) continue;

        setActiveBattleHeroIdx(next.index);
        const firstAliveEnemy = b.enemies.findIndex((e) => e.hp > 0);
        setSelectedEnemyIdx((prev) => (b.enemies[prev]?.hp > 0 ? prev : Math.max(0, firstAliveEnemy)));

        if (autoBattleRef.current) {
          setBattleBusy(true);
          await sleep(320);
          if (!battleActiveRef.current) return;
          const autoAct = chooseAutoHeroAction(h, next.index, partyRef.current, b.enemies);
          await executeBattleHeroAction(autoAct);
          return;
        } else {
          setBattleBusy(false);
          setBattleBanner(`轮到 ${h.name} 行动，请下达指令！`);
          return;
        }
      } else {
        const en = b.enemies[next.index];
        if (!en || en.hp <= 0) continue;

        setActiveBattleHeroIdx(-1);
        setBattleBusy(true);
        battleStageRef.current?.triggerActorMotion('enemy', next.index, 'attack');
        sound.playSfx('hit');
        await sleep(220);
        if (!battleActiveRef.current) return;

        const res = resolveEnemyTurn(next.index, partyRef.current, b.enemies, b);
        partyRef.current = res.party;
        battleRef.current = res.battle;
        setParty(res.party);
        setBattle(res.battle);

        for (const ev of res.events) {
          setBattleBanner(ev.text);
          battleStageRef.current?.playEventVfx(ev);
          await sleep(460);
        }

        if (res.battle.status !== 'ongoing') {
          setBattleBusy(false);
          return;
        }
      }
    }

    // End of round status tick
    const bAfter = battleRef.current;
    if (bAfter && bAfter.status === 'ongoing') {
      const ticked = endRoundTick(partyRef.current, bAfter.enemies, bAfter);
      partyRef.current = ticked.party;
      battleRef.current = ticked.battle;
      setParty(ticked.party);
      setBattle(ticked.battle);
      for (const ev of ticked.events) {
        setBattleBanner(ev.text);
        battleStageRef.current?.playEventVfx(ev);
        await sleep(400);
      }
      // Continue immediately into next round
      advanceBattleQueue();
    }
  }, []);

  const executeBattleHeroAction = useCallback(
    async (action: BattleAction) => {
      const b = battleRef.current;
      if (!b || b.status !== 'ongoing') return;
      setBattleBusy(true);

      if (action.kind === 'attack') {
        battleStageRef.current?.triggerActorMotion('hero', action.actorIndex, 'attack');
        sound.playSfx('slash');
      } else if (action.kind === 'skill') {
        battleStageRef.current?.triggerActorMotion('hero', action.actorIndex, 'cast');
        const sk = action.skillId ? SKILLS[action.skillId] : null;
        sound.playSfx(sk && (sk.type === 'heal' || sk.type === 'revive' || sk.type === 'buff') ? 'heal' : 'magic');
      } else if (action.kind === 'item') {
        battleStageRef.current?.triggerActorMotion('hero', action.actorIndex, 'cast');
        sound.playSfx('heal');
      } else {
        sound.playSfx('click');
      }

      await sleep(220);
      const res = resolveHeroAction(action, partyRef.current, b.enemies, inventoryRef.current, b);
      partyRef.current = res.party;
      inventoryRef.current = res.inventory;
      battleRef.current = res.battle;

      setParty(res.party);
      setInventory(res.inventory);
      setBattle(res.battle);

      for (const ev of res.events) {
        setBattleBanner(ev.text);
        battleStageRef.current?.playEventVfx(ev);
        await sleep(460);
      }

      if (res.battle.status === 'escaped') {
        await sleep(500);
        battleActiveRef.current = false;
        setBattle(null);
        setScreen('explore');
        playMapBgm(mapIdRef.current);
        return;
      }

      if (res.battle.status === 'victory') {
        sound.playBgm('victory');
        if (res.battle.rewards?.levelUps.length) {
          sound.playSfx('levelup');
        }
        battleStageRef.current?.playVictoryPose();
        setBattleBusy(false);
        return;
      }

      await advanceBattleQueue();
    },
    [advanceBattleQueue, playMapBgm]
  );

  // Trigger first battle turn once BattleStage mounts
  useEffect(() => {
    if (screen === 'battle' && battle && battle.status === 'ongoing') {
      turnQueueRef.current = [];
      const timer = window.setTimeout(() => {
        advanceBattleQueue();
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [screen === 'battle']);

  // Trigger auto-battle immediately if user toggles it ON during their own turn
  useEffect(() => {
    if (
      screen === 'battle' &&
      autoBattle &&
      !battleBusy &&
      battle?.status === 'ongoing' &&
      activeBattleHeroIdx >= 0
    ) {
      const h = partyRef.current[activeBattleHeroIdx];
      if (h && h.hp > 0) {
        const act = chooseAutoHeroAction(h, activeBattleHeroIdx, partyRef.current, battle.enemies);
        executeBattleHeroAction(act);
      }
    }
  }, [autoBattle, battleBusy, screen, activeBattleHeroIdx, battle, executeBattleHeroAction]);

  const handleCloseBattleVictory = useCallback(() => {
    const b = battleRef.current;
    const goldGain = b?.rewards?.gold ?? 0;
    if (goldGain > 0) {
      setGold((g) => g + goldGain);
      goldRef.current += goldGain;
    }

    const bossNpcId = b?.bossNpcId;
    battleActiveRef.current = false;
    setBattle(null);
    setScreen('explore');
    playMapBgm(mapIdRef.current);

    if (bossNpcId === 'boss_golem_npc') {
      setFlags((prev) => ({ ...prev, q_golem_defeated: true }));
      flagsRef.current = { ...flagsRef.current, q_golem_defeated: true };
      setInventory((prev) => {
        const next = prev.map((x) => ({ ...x }));
        if (!next.some((x) => x.itemId === 'key_demon_seal')) {
          next.push({ itemId: 'key_demon_seal', count: 1 });
        }
        return next;
      });
      setDialogLines(getGolemVictoryDialogs());
      pendingAfterDialogRef.current = () => {
        performAutoSave();
      };
    } else if (bossNpcId === 'boss_demon_lord_npc') {
      setFlags((prev) => ({ ...prev, q_demon_lord_defeated: true }));
      flagsRef.current = { ...flagsRef.current, q_demon_lord_defeated: true };
      setDialogLines(getFinalEndingDialogs());
      pendingAfterDialogRef.current = () => {
        setShowEndingModal(true);
        performAutoSave();
      };
    } else {
      performAutoSave();
    }
  }, [performAutoSave, playMapBgm]);

  const handleDefeatRespawn = useCallback(() => {
    battleActiveRef.current = false;
    setBattle(null);
    const healed = partyRef.current.map(fullHealHero);
    setParty(healed);
    partyRef.current = healed;
    setMapId('qingfeng_village');
    mapIdRef.current = 'qingfeng_village';
    playerPosRef.current = { x: 10, y: 9 };
    setPlayerTile({ x: 10, y: 9 });
    setScreen('explore');
    playMapBgm('qingfeng_village');
    showToast('已由长老救回清风村悦来客栈，全队恢复满状态！');
  }, [playMapBgm, showToast]);

  // ========================================================
  // NPC / CHEST / PORTAL INTERACTION HANDLERS
  // ========================================================
  const applyNpcOutcome = useCallback(
    (outcome: NpcInteractionOutcome) => {
      if (outcome.setFlags?.length) {
        setFlags((prev) => {
          const next = { ...prev };
          for (const f of outcome.setFlags!) next[f] = true;
          flagsRef.current = next;
          return next;
        });
      }
      if (outcome.giveGold) {
        setGold((g) => g + outcome.giveGold!);
        showToast(`获得银两 +${outcome.giveGold} 文！`);
      }
      if (outcome.giveItems?.length) {
        setInventory((prev) => {
          const next = prev.map((x) => ({ ...x }));
          for (const gi of outcome.giveItems!) {
            const ex = next.find((x) => x.itemId === gi.itemId);
            if (ex) ex.count += gi.count;
            else next.push({ itemId: gi.itemId, count: gi.count });
          }
          return next;
        });
      }
      if (outcome.addPartyHeroId) {
        const newId = outcome.addPartyHeroId;
        setParty((prev) => {
          if (prev.some((h) => h.id === newId)) return prev;
          const avgLv = Math.max(1, prev[0]?.level ?? 1);
          const hero = clampHeroVitals(createHeroState(newId, newId === 'xuan' ? Math.max(3, avgLv) : avgLv));
          const eff = getEffectiveStats(hero);
          hero.hp = eff.maxHp;
          hero.mp = eff.maxMp;
          const next = [...prev, hero];
          partyRef.current = next;
          exploreStageRef.current?.syncPartyVisuals(next, playerPosRef.current.x, playerPosRef.current.y);
          return next;
        });
        sound.playSfx('levelup');
      }
      if (outcome.fullHealParty) {
        setParty((prev) => prev.map(fullHealHero));
        sound.playSfx('heal');
        showToast('全队气血与法力已完全恢复！');
      }
      if (outcome.openShop) {
        setShopState(outcome.openShop);
      }
      if (outcome.startBossBattle) {
        startBattle([outcome.startBossBattle.monsterId], true, outcome.startBossBattle.bossNpcId);
      } else {
        performAutoSave();
      }
    },
    [performAutoSave, showToast, startBattle]
  );

  const interactWithChest = useCallback(
    (chestId: string) => {
      const m = MAPS[mapIdRef.current];
      const chest = m.chests.find((c) => c.id === chestId);
      if (!chest) return;
      if (openedChestsRef.current.includes(chestId)) {
        showToast('这个宝箱已经被打开过了。');
        return;
      }

      sound.playSfx('chest');
      const nextOpened = [...openedChestsRef.current, chestId];
      openedChestsRef.current = nextOpened;
      setOpenedChests(nextOpened);

      const gainedTexts: string[] = [];
      if (chest.gold) {
        setGold((g) => g + chest.gold!);
        gainedTexts.push(`${chest.gold} 文银两`);
      }
      if (chest.items?.length) {
        setInventory((prev) => {
          const next = prev.map((x) => ({ ...x }));
          for (const it of chest.items!) {
            const ex = next.find((x) => x.itemId === it.itemId);
            if (ex) ex.count += it.count;
            else next.push({ itemId: it.itemId, count: it.count });
          }
          return next;
        });
        for (const it of chest.items) {
          gainedTexts.push(`${ITEMS[it.itemId]?.name ?? it.itemId} ×${it.count}`);
        }
      }
      setDialogLines([
        {
          speaker: '开启宝箱',
          text: `打开古朴的粘土宝箱，发现了：${gainedTexts.join('、')}！`,
        },
      ]);
      pendingAfterDialogRef.current = () => performAutoSave();
    },
    [performAutoSave, showToast]
  );

  const interactWithNpc = useCallback(
    (npcId: string) => {
      sound.playSfx('click');
      const hasKey = inventoryRef.current.some((e) => e.itemId === 'key_demon_seal' && e.count > 0);
      const outcome = getNpcInteraction(npcId, flagsRef.current, hasKey);
      setDialogLines(outcome.lines);
      pendingAfterDialogRef.current = () => applyNpcOutcome(outcome);
    },
    [applyNpcOutcome]
  );

  const findNearestInteractable = useCallback(() => {
    const m = MAPS[mapIdRef.current];
    const px = playerPosRef.current.x;
    const py = playerPosRef.current.y;

    for (const npc of m.npcs) {
      if (npc.hideIfFlag && flagsRef.current[npc.hideIfFlag]) continue;
      if (npc.showIfFlag && !flagsRef.current[npc.showIfFlag]) continue;
      if (Math.hypot(npc.x - px, npc.y - py) <= 1.65) {
        return { kind: 'npc' as const, id: npc.id, label: `[空格] ${npc.name}` };
      }
    }
    for (const ch of m.chests) {
      if (openedChestsRef.current.includes(ch.id)) continue;
      if (Math.hypot(ch.x - px, ch.y - py) <= 1.5) {
        return { kind: 'chest' as const, id: ch.id, label: '[空格] 开启宝箱' };
      }
    }
    return null;
  }, []);

  const triggerNearestInteract = useCallback(() => {
    const target = findNearestInteractable();
    if (!target) return;
    if (target.kind === 'npc') interactWithNpc(target.id);
    else interactWithChest(target.id);
  }, [findNearestInteractable, interactWithChest, interactWithNpc]);

  const getDynamicBlockedSet = useCallback((mId: string) => {
    const m = MAPS[mId];
    const s = new Set<string>();
    for (const npc of m.npcs) {
      if (npc.hideIfFlag && flagsRef.current[npc.hideIfFlag]) continue;
      if (npc.showIfFlag && !flagsRef.current[npc.showIfFlag]) continue;
      s.add(`${npc.x},${npc.y}`);
    }
    for (const ch of m.chests) {
      s.add(`${ch.x},${ch.y}`);
    }
    return s;
  }, []);

  // ========================================================
  // PIXI.JS LIFECYCLE & STAGE MOUNTING
  // ========================================================
  useEffect(() => {
    if (screen === 'title') return;
    const host = canvasHostRef.current;
    if (!host) return;

    let cancelled = false;
    const app = new Application();

    (async () => {
      await app.init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x1b1512,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });
      if (cancelled) {
        app.destroy(true);
        return;
      }
      host.innerHTML = '';
      host.appendChild(app.canvas);
      pixiAppRef.current = app;

      if (screen === 'explore') {
        const stage = new ExplorationStage(app, {
          onGroundClick: (tx, ty) => {
            if (uiBlockedRef.current) return;
            pendingInteractRef.current = null;
            const blocked = getDynamicBlockedSet(mapIdRef.current);
            const path = findPath(
              MAPS[mapIdRef.current],
              playerPosRef.current.x,
              playerPosRef.current.y,
              tx,
              ty,
              blocked
            );
            autoPathRef.current = path;
          },
          onEntityClick: (kind, id, tx, ty) => {
            if (uiBlockedRef.current) return;
            if (Math.hypot(tx - playerPosRef.current.x, ty - playerPosRef.current.y) <= 1.65) {
              if (kind === 'npc') interactWithNpc(id);
              else interactWithChest(id);
              return;
            }
            pendingInteractRef.current = { kind, id };
            const blocked = getDynamicBlockedSet(mapIdRef.current);
            const path = findPath(
              MAPS[mapIdRef.current],
              playerPosRef.current.x,
              playerPosRef.current.y,
              tx,
              ty,
              blocked
            );
            autoPathRef.current = path;
          },
        });
        exploreStageRef.current = stage;
        await stage.loadMap(
          MAPS[mapIdRef.current],
          partyRef.current,
          playerPosRef.current.x,
          playerPosRef.current.y,
          flagsRef.current,
          openedChestsRef.current
        );
        revealAround(mapIdRef.current, playerPosRef.current.x, playerPosRef.current.y);
      } else if (screen === 'battle' && battleRef.current) {
        const bStage = new BattleStage(app, (idx) => {
          if ((battleRef.current?.enemies[idx]?.hp ?? 0) > 0) {
            setSelectedEnemyIdx(idx);
          }
        });
        battleStageRef.current = bStage;
        await bStage.setup(battleRef.current.battleBg, partyRef.current, battleRef.current.enemies);
        bStage.syncStates(partyRef.current, battleRef.current.enemies, activeBattleHeroIdx, selectedEnemyIdx);
      }
    })();

    return () => {
      cancelled = true;
      exploreStageRef.current?.destroy();
      exploreStageRef.current = null;
      battleStageRef.current?.destroy();
      battleStageRef.current = null;
      if (pixiAppRef.current) {
        pixiAppRef.current.destroy(true);
        pixiAppRef.current = null;
      }
    };
  }, [screen, mapId]);

  // Keep ExplorationStage synced when flags/chests update
  useEffect(() => {
    exploreStageRef.current?.syncFlagsAndChests(flags, openedChests);
  }, [flags, openedChests]);

  // Keep BattleStage synced with HP / active hero / selected enemy
  useEffect(() => {
    if (screen === 'battle' && battle && battleStageRef.current) {
      battleStageRef.current.syncStates(party, battle.enemies, activeBattleHeroIdx, selectedEnemyIdx);
    }
  }, [screen, battle, party, activeBattleHeroIdx, selectedEnemyIdx]);

  // ========================================================
  // EXPLORATION MOVEMENT & INPUT LOOP (60FPS)
  // ========================================================
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);

      if (screen !== 'explore') return;
      if (dialogLines) return; // DialogModal handles Space/Enter/Esc

      if (e.code === 'Escape') {
        if (activeMenuTab) setActiveMenuTab(null);
        else if (shopState) setShopState(null);
        else setShowSystemModal((v) => !v);
      } else if (!activeMenuTab && !showSystemModal && !shopState) {
        if (e.code === 'Digit1') setActiveMenuTab('party');
        else if (e.code === 'Digit2') setActiveMenuTab('magic');
        else if (e.code === 'Digit3') setActiveMenuTab('items');
        else if (e.code === 'Digit4') setShowSystemModal(true);
        else if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          triggerNearestInteract();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screen, dialogLines, activeMenuTab, showSystemModal, shopState, triggerNearestInteract]);

  useEffect(() => {
    if (screen !== 'explore') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const blockedUi = Boolean(dialogLines || activeMenuTab || showSystemModal || shopState || showEndingModal);
      const m = MAPS[mapIdRef.current];
      let vx = 0;
      let vy = 0;

      if (!blockedUi) {
        const k = keysRef.current;
        if (k.has('KeyW') || k.has('ArrowUp')) vy -= 1;
        if (k.has('KeyS') || k.has('ArrowDown')) vy += 1;
        if (k.has('KeyA') || k.has('ArrowLeft')) vx -= 1;
        if (k.has('KeyD') || k.has('ArrowRight')) vx += 1;

        if (vx === 0 && vy === 0 && (Math.abs(joyVecRef.current.x) > 0.1 || Math.abs(joyVecRef.current.y) > 0.1)) {
          vx = joyVecRef.current.x;
          vy = joyVecRef.current.y;
        }

        if (vx !== 0 || vy !== 0) {
          // Manual input cancels click-to-move auto-path
          autoPathRef.current = [];
          pendingInteractRef.current = null;
        } else if (autoPathRef.current.length > 0) {
          const nextPt = autoPathRef.current[0];
          const dx = nextPt.x - playerPosRef.current.x;
          const dy = nextPt.y - playerPosRef.current.y;
          const d = Math.hypot(dx, dy);
          if (d < 0.08) {
            playerPosRef.current.x = nextPt.x;
            playerPosRef.current.y = nextPt.y;
            autoPathRef.current.shift();
            if (autoPathRef.current.length === 0 && pendingInteractRef.current) {
              const pend = pendingInteractRef.current;
              pendingInteractRef.current = null;
              if (pend.kind === 'npc') interactWithNpc(pend.id);
              else interactWithChest(pend.id);
            }
          } else {
            vx = dx / d;
            vy = dy / d;
          }
        }
      }

      const len = Math.hypot(vx, vy);
      const isMoving = len > 0.05;

      if (isMoving) {
        const speed = 4.6; // tiles per sec
        const nx = vx / len;
        const ny = vy / len;

        if (Math.abs(nx) > Math.abs(ny)) {
          facingRef.current = nx < 0 ? 'left' : 'right';
        } else {
          facingRef.current = ny < 0 ? 'up' : 'down';
        }

        const dynBlocked = getDynamicBlockedSet(mapIdRef.current);
        const tryX = playerPosRef.current.x + nx * speed * dt;
        const tryY = playerPosRef.current.y + ny * speed * dt;

        const prevTileX = Math.round(playerPosRef.current.x);
        const prevTileY = Math.round(playerPosRef.current.y);

        if (isTileWalkable(m, Math.round(tryX), Math.round(playerPosRef.current.y), dynBlocked)) {
          playerPosRef.current.x = tryX;
        }
        if (isTileWalkable(m, Math.round(playerPosRef.current.x), Math.round(tryY), dynBlocked)) {
          playerPosRef.current.y = tryY;
        }

        stepSfxTimerRef.current += dt;
        if (stepSfxTimerRef.current > 0.28) {
          stepSfxTimerRef.current = 0;
          sound.playSfx('step');
        }

        const curTileX = Math.round(playerPosRef.current.x);
        const curTileY = Math.round(playerPosRef.current.y);

        if (curTileX !== prevTileX || curTileY !== prevTileY) {
          setPlayerTile({ x: curTileX, y: curTileY });
          revealAround(mapIdRef.current, curTileX, curTileY);
          totalStepsRef.current += 1;

          // Check portals
          if (portalCooldownRef.current <= 0) {
            const portal = m.portals.find(
              (p) =>
                curTileX >= p.x &&
                curTileX < p.x + (p.w ?? 1) &&
                curTileY >= p.y &&
                curTileY < p.y + (p.h ?? 1)
            );
            if (portal) {
              if (portal.requireFlag && !flagsRef.current[portal.requireFlag]) {
                portalCooldownRef.current = 1.2;
                autoPathRef.current = [];
                sound.playSfx('error');
                setDialogLines([
                  {
                    speaker: '柳清风',
                    portrait: 'ui/portrait_liu.png',
                    text: portal.lockedMessage ?? '前方暂时无法通行。',
                  },
                ]);
              } else {
                portalCooldownRef.current = 0.8;
                autoPathRef.current = [];
                stepsSinceEncounterRef.current = 0;
                playerPosRef.current = { x: portal.targetX, y: portal.targetY };
                setPlayerTile({ x: portal.targetX, y: portal.targetY });
                setMapId(portal.targetMap);
                mapIdRef.current = portal.targetMap;
                playMapBgm(portal.targetMap);
                showToast(`进入：${MAPS[portal.targetMap]?.name ?? ''}`);
                performAutoSave();
                rafId = requestAnimationFrame(loop);
                return;
              }
            }
          }

          // Check random wild/dungeon encounter
          if (m.encounterRate > 0 && m.encounterPools.length > 0) {
            stepsSinceEncounterRef.current += 1;
            if (stepsSinceEncounterRef.current >= 7 && Math.random() < m.encounterRate) {
              stepsSinceEncounterRef.current = 0;
              const totalW = m.encounterPools.reduce((acc, p) => acc + p.weight, 0);
              let roll = Math.random() * totalW;
              let picked = m.encounterPools[0].monsters;
              for (const pool of m.encounterPools) {
                roll -= pool.weight;
                if (roll <= 0) {
                  picked = pool.monsters;
                  break;
                }
              }
              startBattle(picked, false);
              return;
            }
          }
        }
      }

      if (portalCooldownRef.current > 0) {
        portalCooldownRef.current -= dt;
      }

      const near = !blockedUi ? findNearestInteractable() : null;
      setNearInteractPrompt((prev) => (prev === (near?.label ?? null) ? prev : near?.label ?? null));

      exploreStageRef.current?.updatePlayerPosition(
        playerPosRef.current.x,
        playerPosRef.current.y,
        facingRef.current,
        isMoving,
        near?.label ?? null
      );

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    screen,
    dialogLines,
    activeMenuTab,
    showSystemModal,
    shopState,
    showEndingModal,
    findNearestInteractable,
    getDynamicBlockedSet,
    interactWithChest,
    interactWithNpc,
    performAutoSave,
    playMapBgm,
    revealAround,
    showToast,
    startBattle,
  ]);

  // ========================================================
  // GAME START / LOAD / MENU ACTIONS
  // ========================================================
  const startNewGame = () => {
    const fresh = createFreshGameState();
    setMapId(fresh.mapId);
    mapIdRef.current = fresh.mapId;
    playerPosRef.current = { x: fresh.playerX, y: fresh.playerY };
    facingRef.current = fresh.facing;
    setPlayerTile({ x: fresh.playerX, y: fresh.playerY });
    setParty(fresh.party);
    partyRef.current = fresh.party;
    setGold(fresh.gold);
    goldRef.current = fresh.gold;
    setInventory(fresh.inventory);
    inventoryRef.current = fresh.inventory;
    setOpenedChests([]);
    openedChestsRef.current = [];
    setFlags({});
    flagsRef.current = {};
    setExploredMaps({});
    exploredRef.current = {};
    totalStepsRef.current = 0;
    playTimeRef.current = 0;
    setShowEndingModal(false);
    setScreen('explore');
    sound.playSfx('click');
    playMapBgm('qingfeng_village');
    setDialogLines(getIntroDialogs());
    pendingAfterDialogRef.current = () => performAutoSave();
  };

  const applyLoadedSave = (save: SaveSlotData) => {
    setMapId(save.mapId);
    mapIdRef.current = save.mapId;
    playerPosRef.current = { x: save.playerX, y: save.playerY };
    facingRef.current = save.playerFacing ?? 'down';
    setPlayerTile({ x: save.playerX, y: save.playerY });
    setParty(save.party);
    partyRef.current = save.party;
    setGold(save.gold);
    goldRef.current = save.gold;
    setInventory(save.inventory);
    inventoryRef.current = save.inventory;
    setOpenedChests(save.openedChests ?? []);
    openedChestsRef.current = save.openedChests ?? [];
    setFlags(save.flags ?? {});
    flagsRef.current = save.flags ?? {};
    setExploredMaps(save.exploredMaps ?? {});
    exploredRef.current = save.exploredMaps ?? {};
    totalStepsRef.current = save.stepCount ?? 0;
    playTimeRef.current = save.playTimeSec ?? 0;
    setBattle(null);
    setDialogLines(null);
    setScreen('explore');
    sound.playSfx('click');
    playMapBgm(save.mapId);
    showToast(`已读取存档：${save.mapName}`);
  };

  const handleEquipItem = (heroIdx: number, itemId: string) => {
    const item = ITEMS[itemId];
    if (!item || item.category !== 'equipment' || !item.slot) return;
    sound.playSfx('click');

    const prevEqId = party[heroIdx]?.equipment[item.slot];
    setParty((prev) =>
      prev.map((h, i) => {
        if (i !== heroIdx) return h;
        const updated = { ...h, equipment: { ...h.equipment, [item.slot!]: itemId } };
        return clampHeroVitals(updated);
      })
    );
    setInventory((prev) => {
      const next = prev.map((x) => ({ ...x }));
      const used = next.find((x) => x.itemId === itemId);
      if (used) used.count -= 1;
      if (prevEqId) {
        const back = next.find((x) => x.itemId === prevEqId);
        if (back) back.count += 1;
        else next.push({ itemId: prevEqId, count: 1 });
      }
      return next.filter((x) => x.count > 0);
    });
    showToast(`${party[heroIdx]?.name ?? ''} 装备了「${item.name}」！`);
  };

  const handleUseFieldItem = (itemId: string, heroIdx: number) => {
    const item = ITEMS[itemId];
    const hero = party[heroIdx];
    if (!item || !hero) return;
    sound.playSfx('heal');

    setParty((prev) =>
      prev.map((h, i) => {
        if (i !== heroIdx) return h;
        const eff = getEffectiveStats(h);
        const nextHp = item.revive && h.hp <= 0 ? Math.round(eff.maxHp * 0.6) : Math.min(eff.maxHp, h.hp + (item.healHp ?? 0));
        const nextMp = Math.min(eff.maxMp, h.mp + (item.healMp ?? 0));
        return {
          ...h,
          hp: nextHp,
          mp: nextMp,
          statuses: item.cureStatus ? [] : h.statuses,
        };
      })
    );
    setInventory((prev) =>
      prev
        .map((x) => (x.itemId === itemId ? { ...x, count: x.count - 1 } : x))
        .filter((x) => x.count > 0)
    );
    showToast(`对 ${hero.name} 使用了「${item.name}」！`);
  };

  const handleCastFieldSkill = (casterIdx: number, skillId: string, targetIdx: number) => {
    const caster = party[casterIdx];
    const sk = SKILLS[skillId];
    if (!caster || !sk || caster.mp < sk.mpCost) return;
    sound.playSfx('heal');
    const cEff = getEffectiveStats(caster);

    setParty((prev) =>
      prev.map((h, i) => {
        let next = { ...h };
        if (i === casterIdx) next.mp = Math.max(0, next.mp - sk.mpCost);
        const isTarget = sk.target === 'all_allies' || i === targetIdx;
        if (isTarget) {
          const eff = getEffectiveStats(next);
          if (sk.type === 'revive' && next.hp <= 0) {
            next.hp = Math.min(eff.maxHp, Math.round(sk.power + cEff.spirit * 1.4));
            next.statuses = [];
          } else if (next.hp > 0) {
            next.hp = Math.min(eff.maxHp, next.hp + Math.round(sk.power + cEff.spirit * 1.4));
            if (sk.type === 'cleanse') next.statuses = [];
          }
        }
        return next;
      })
    );
    showToast(`${caster.name} 施展了「${sk.name}」！`);
  };

  const handleBuyItem = (itemId: string) => {
    const it = ITEMS[itemId];
    if (!it || gold < it.price) return;
    sound.playSfx('click');
    setGold((g) => g - it.price);
    setInventory((prev) => {
      const next = prev.map((x) => ({ ...x }));
      const ex = next.find((x) => x.itemId === itemId);
      if (ex) ex.count += 1;
      else next.push({ itemId, count: 1 });
      return next;
    });
    showToast(`购得「${it.name}」×1`);
  };

  const handleSellItem = (itemId: string) => {
    const it = ITEMS[itemId];
    if (!it) return;
    sound.playSfx('click');
    setGold((g) => g + it.sellPrice);
    setInventory((prev) =>
      prev
        .map((x) => (x.itemId === itemId ? { ...x, count: x.count - 1 } : x))
        .filter((x) => x.count > 0)
    );
    showToast(`出售「${it.name}」，获得 ${it.sellPrice} 文`);
  };

  const handleInnRest = () => {
    if (gold < 30) return;
    sound.playSfx('heal');
    setGold((g) => g - 30);
    setParty((prev) => prev.map(fullHealHero));
    setShopState(null);
    showToast('在悦来客栈酣睡一夜，全队气血法力焕然一新！');
    performAutoSave();
  };

  const handleDockOpen = (tab: DockTab) => {
    sound.playSfx('click');
    if (tab === 'system') {
      setShowSystemModal(true);
    } else {
      setActiveMenuTab(tab);
    }
  };

  // ========================================================
  // RENDER
  // ========================================================
  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1b1512]">
      {/* TITLE SCREEN */}
      {screen === 'title' && (
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={assetUrl('ui/title_cover.png')}
            alt="《伏魔记》2.5D 粘土微缩世界"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#160e0a]/90 via-[#1b1310]/35 to-[#160e0a]/45" />

          <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#36241b]/85 border border-amber-300/60 text-amber-200 text-xs font-bold mb-4 shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              经典 BBK 步步高 RPG · 2.5D 粘土微缩完全复刻版
            </div>

            <h1
              className="text-6xl sm:text-7xl font-black tracking-widest text-amber-100 mb-2"
              style={{
                textShadow: '0 6px 0 #5c2d16, 0 12px 28px rgba(0,0,0,0.75)',
              }}
            >
              伏魔记
            </h1>
            <p className="text-sm sm:text-base text-amber-100/90 font-semibold mb-8 drop-shadow">
              清风村启程 · 竹林古道 · 伏魔洞双层迷宫 · 决战冥煞魔君
            </p>

            <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
              <button
                type="button"
                onClick={startNewGame}
                className="clay-btn clay-btn-accent flex-1 py-3.5 px-6 text-base font-black flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>踏上伏魔之旅</span>
              </button>

              {hasSaves && latestSave && (
                <button
                  type="button"
                  onClick={() => applyLoadedSave(latestSave)}
                  className="clay-btn clay-btn-jade flex-1 py-3.5 px-5 text-base font-black flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>继续游历</span>
                </button>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4 text-xs text-amber-200/85">
              <button
                type="button"
                onClick={() => setShowSystemModal(true)}
                className="underline hover:text-amber-100 flex items-center gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" /> 读取存档 / 导入备份
              </button>
              <span>·</span>
              <a href="./preview.html" target="_blank" rel="noreferrer" className="underline hover:text-amber-100">
                粘土美术预览门禁
              </a>
            </div>
          </div>
        </div>
      )}

      {/* PIXIJS 2.5D RENDER CANVAS */}
      {screen !== 'title' && <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />}

      {/* EXPLORATION HUD OVERLAY */}
      {screen === 'explore' && (
        <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between safe-hud">
          {/* Top Row: Map Plaque (Left) + Minimap & Quest Objective (Right) */}
          <div className="flex items-start justify-between gap-3">
            <div className="clay-panel px-4 py-2 pointer-events-auto">
              <div className="text-sm sm:text-base font-black text-amber-100 tracking-wide">
                {currentMap.name}
              </div>
              <div className="text-[11px] text-amber-200/75">{currentMap.subtitle}</div>
            </div>

            <Minimap
              map={currentMap}
              playerX={playerTile.x}
              playerY={playerTile.y}
              exploredSet={exploredSet}
              openedChests={openedChests}
              flags={flags}
              objective={getCurrentObjective(flags)}
            />
          </div>

          {/* Bottom Row: Party Status Cards + Mobile Joystick (Left) & 4 Clay Action Buttons (Right) */}
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-end gap-3">
              <MobileJoystick
                onVectorChange={(dx, dy) => {
                  joyVecRef.current = { x: dx, y: dy };
                }}
              />
              <PartyHud party={party} onSelectHero={() => setActiveMenuTab('party')} />
            </div>

            <ActionDock
              gold={gold}
              muted={muted}
              onToggleMute={() => setMuted(sound.toggleMute())}
              onOpenTab={handleDockOpen}
              onInteract={triggerNearestInteract}
              hasInteractTarget={Boolean(nearInteractPrompt)}
            />
          </div>
        </div>
      )}

      {/* BATTLE HUD OVERLAY */}
      {screen === 'battle' && battle && (
        <>
          <div className="fixed left-3 bottom-3 z-25 pointer-events-none safe-hud">
            <PartyHud party={party} activeHeroIndex={activeBattleHeroIdx} />
          </div>
          <BattleHud
            battle={battle}
            party={party}
            inventory={inventory}
            activeHeroIndex={activeBattleHeroIdx}
            selectedEnemyIndex={selectedEnemyIdx}
            autoBattle={autoBattle}
            isBusy={battleBusy}
            bannerText={battleBanner}
            onSelectEnemy={setSelectedEnemyIdx}
            onToggleAuto={() => setAutoBattle((v) => !v)}
            onSubmitAction={executeBattleHeroAction}
            onCloseVictory={handleCloseBattleVictory}
            onDefeatRespawn={handleDefeatRespawn}
          />
        </>
      )}

      {/* STORY DIALOG BOX */}
      {dialogLines && (
        <DialogModal
          lines={dialogLines}
          onFinish={() => {
            setDialogLines(null);
            const cb = pendingAfterDialogRef.current;
            pendingAfterDialogRef.current = null;
            cb?.();
          }}
        />
      )}

      {/* PARTY / MAGIC / ITEMS / QUESTS MENU */}
      {activeMenuTab && (
        <MenuModal
          initialTab={activeMenuTab}
          party={party}
          inventory={inventory}
          flags={flags}
          onClose={() => setActiveMenuTab(null)}
          onEquipItem={handleEquipItem}
          onUseFieldItem={handleUseFieldItem}
          onCastFieldSkill={handleCastFieldSkill}
        />
      )}

      {/* SHOP & INN MODAL */}
      {shopState && (
        <ShopModal
          title={shopState.title}
          itemIds={shopState.itemIds}
          allowInnRest={shopState.allowInnRest}
          gold={gold}
          inventory={inventory}
          onBuy={handleBuyItem}
          onSell={handleSellItem}
          onInnRest={handleInnRest}
          onClose={() => setShopState(null)}
        />
      )}

      {/* SYSTEM & INDEXEDDB SAVE MODAL */}
      {showSystemModal && (
        <SystemModal
          onClose={() => setShowSystemModal(false)}
          onSaveSlot={async (slotId) => {
            await saveToSlot(slotId, buildCurrentSavePayload());
            await refreshSaves();
          }}
          onLoadSlot={applyLoadedSave}
          onReturnTitle={() => {
            setShowSystemModal(false);
            battleActiveRef.current = false;
            setBattle(null);
            setScreen('title');
            sound.playBgm('title');
          }}
        />
      )}

      {/* GRAND FINALE VICTORY CELEBRATION MODAL */}
      {showEndingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto">
          <div className="clay-parchment max-w-lg w-full p-6 text-center space-y-4">
            <div className="text-xs font-extrabold tracking-widest text-[#9c421b]">✦ 伏魔功成 · 真结局达成 ✦</div>
            <h2 className="text-3xl font-black text-[#6b2610]">《伏魔记》通关贺喜</h2>
            <p className="text-sm text-[#4a2e1a] leading-relaxed font-semibold">
              柳清风、袁萍萍与玄真道长齐心协力，突破伏魔洞重重机关与石魔守卫，终在伏魔殿斩除冥煞魔君！百年阴霾一扫而空，清风村竹林再现暖阳炊烟。
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl bg-[#d6ba8b]/65 p-2.5 border border-[#9e7448]">
                <div className="text-[#6d4829]">主角等级</div>
                <div className="text-lg font-black text-[#3b2112]">Lv.{party[0]?.level}</div>
              </div>
              <div className="rounded-xl bg-[#d6ba8b]/65 p-2.5 border border-[#9e7448]">
                <div className="text-[#6d4829]">寻获宝箱</div>
                <div className="text-lg font-black text-[#3b2112]">{openedChests.length}</div>
              </div>
              <div className="rounded-xl bg-[#d6ba8b]/65 p-2.5 border border-[#9e7448]">
                <div className="text-[#6d4829]">剩余银两</div>
                <div className="text-lg font-black text-[#9e5415]">{gold} 文</div>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowEndingModal(false)}
                className="clay-btn clay-btn-jade flex-1 py-2.5 text-sm font-extrabold"
              >
                继续自由游历
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEndingModal(false);
                  setScreen('title');
                  sound.playBgm('title');
                }}
                className="clay-btn clay-btn-accent flex-1 py-2.5 text-sm font-extrabold"
              >
                返回标题画面
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST BANNER */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div className="clay-parchment px-5 py-2 text-xs sm:text-sm font-extrabold shadow-xl">{toastMsg}</div>
        </div>
      )}

      {/* MOBILE PORTRAIT ROTATE SUGGESTION OVERLAY */}
      {isPortraitMobile && !dismissedPortrait && (
        <div className="fixed inset-0 z-50 bg-[#18110e]/95 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
          <div className="clay-panel p-6 max-w-xs space-y-4">
            <Smartphone className="w-12 h-12 text-amber-300 mx-auto rotate-90" />
            <h3 className="text-lg font-black text-amber-100">建议横屏游玩《伏魔记》</h3>
            <p className="text-xs text-amber-200/80 leading-relaxed">
              横屏视角可完整欣赏 2.5D 粘土微缩清风村与伏魔洞场景，虚拟摇杆与技能栏操作更顺手。
            </p>
            <button
              type="button"
              onClick={() => setDismissedPortrait(true)}
              className="clay-btn clay-btn-accent w-full py-2 text-xs font-bold"
            >
              我已了解，继续游玩
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
