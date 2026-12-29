import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import { audioEngine } from './engine/AudioEngine';
import { GameHud } from './ui/GameHud';
import type {
  CombatLogEntry,
  ControlLayoutMode,
  DungeonSettlement,
  ItemQuality,
  MapId,
  PlayerHudSnapshot,
} from './types/game';
import type { JianghuEncounter } from './data/worldContent';

function detectMobileLayout(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
}

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<PlayerHudSnapshot | null>(null);
  const [logs, setLogs] = useState<CombatLogEntry[]>([]);
  const [banner, setBanner] = useState<{ id: number; text: string; quality?: ItemQuality } | null>(null);
  const [encounter, setEncounter] = useState<JianghuEncounter | null>(null);
  const [settlement, setSettlement] = useState<DungeonSettlement | null>(null);
  const [npcDialogMapId, setNpcDialogMapId] = useState<MapId | null>(null);

  const [layoutMode, setLayoutMode] = useState<ControlLayoutMode>('auto');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => detectMobileLayout());
  const [muted, setMuted] = useState(false);

  const resolvedLayout: 'pc' | 'mobile' =
    layoutMode === 'auto' ? (isMobileViewport ? 'mobile' : 'pc') : layoutMode;

  useEffect(() => {
    const onResize = () => setIsMobileViewport(detectMobileLayout());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(host, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLog: (entry) => setLogs((prev) => [...prev.slice(-42), entry]),
      onBanner: (text, quality) => setBanner({ id: Date.now() + Math.random(), text, quality }),
      onEncounter: (enc) => setEncounter(enc),
      onDungeonSettlement: (settle) => setSettlement(settle),
      onNpcInteract: (mapId) => setNpcDialogMapId(mapId),
    });
    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.muted = next;
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090b10]">
      <div ref={canvasHostRef} className="w-full h-full" />

      <div
        className="fixed inset-0 pointer-events-none z-[5]"
        style={{
          background: 'radial-gradient(circle at 50% 48%, transparent 56%, rgba(6,8,12,0.55) 100%)',
        }}
      />

      {hud && (
        <GameHud
          hud={hud}
          logs={logs}
          banner={banner}
          encounter={encounter}
          settlement={settlement}
          npcDialogMapId={npcDialogMapId}
          onCloseNpcDialog={() => setNpcDialogMapId(null)}
          onBuySupply={(kind) => engineRef.current?.buySupply(kind) ?? ''}
          layoutMode={layoutMode}
          resolvedLayout={resolvedLayout}
          onSelectLayout={setLayoutMode}
          muted={muted}
          onToggleMute={handleToggleMute}
          onBasicAttack={() => engineRef.current?.performBasicAttack()}
          onCastSkill={(id) => engineRef.current?.castSkill(id)}
          onJoystickMove={(x, y) => engineRef.current?.setJoystickVector(x, y)}
          onToggleAutoBattle={() => engineRef.current?.setAutoBattle(!hud.autoBattle)}
          onSmartLock={() => engineRef.current?.cycleTarget()}
          onPickupLoot={() => engineRef.current?.pickupNearbyLoot(true)}
          onUseHpPotion={() => engineRef.current?.useHpPotion()}
          onUseMpPotion={() => engineRef.current?.useMpPotion()}
          onSpawnDemoLoot={() => engineRef.current?.spawnDemoLootWave()}
          onEquipItem={(uid) => engineRef.current?.equipItem(uid)}
          onSalvageItem={(uid) => engineRef.current?.salvageItem(uid)}
          onSalvageLow={(q) => engineRef.current?.salvageLowQuality(q)}
          onSetLootFilter={(q) => engineRef.current?.setAutoLootFilter(q)}
          onSwitchClass={(s) => engineRef.current?.switchClass(s)}
          onEnhanceSlot={(slot, protect) =>
            engineRef.current?.enhanceEquippedSlot(slot, protect) ?? { ok: false, msg: '', newStars: 0 }
          }
          onReforgeSlot={(slot) => engineRef.current?.reforgeEquippedSlot(slot) ?? ''}
          onSocketGem={(slot, idx, g) => engineRef.current?.socketGemOnSlot(slot, idx, g) ?? ''}
          onInheritStars={(slot, src) => engineRef.current?.inheritStarsToEquipped(slot, src) ?? ''}
          onEvolvePet={() => engineRef.current?.evolvePet() ?? ''}
          onUnlockOrEquipMount={(tier) => engineRef.current?.unlockOrEquipMount(tier) ?? ''}
          onToggleMount={() => engineRef.current?.toggleMount()}
          onTravelMap={(mapId) => engineRef.current?.travelToMap(mapId)}
          onStartNationalWar={() => engineRef.current?.startNationalWar()}
          onTriggerCommanderSkill={(kind) => engineRef.current?.triggerCommanderSkill(kind)}
          onStartDemonTower={(fl) => engineRef.current?.startDemonTower(fl)}
          onStartDragonLair={() => engineRef.current?.startDragonLair()}
          onStartEscort={(q) => engineRef.current?.startEscort(q)}
          onStartSpy={(q) => engineRef.current?.startSpy(q)}
          onToggleMercenary={(id) => engineRef.current?.toggleMercenary(id) ?? ''}
          onExitActivity={() => engineRef.current?.exitActivityToWorld()}
          onResolveEncounter={(chooseA) => {
            if (encounter) engineRef.current?.resolveEncounter(encounter, chooseA);
            setEncounter(null);
          }}
          onPickDungeonCard={(idx) => engineRef.current?.pickDungeonCard(idx)}
          onCloseSettlement={() => engineRef.current?.closeDungeonSettlement()}
          buildSavePayload={() => engineRef.current!.buildSavePayload()}
          onApplySave={(payload) => engineRef.current?.applySavePayload(payload, true)}
        />
      )}
    </div>
  );
};

export default App;
