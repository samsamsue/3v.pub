import React, { useState } from 'react';
import { Castle, Compass, Crown, Flame, Map as MapIcon, RefreshCw, Shield, Swords, Users, X } from 'lucide-react';
import type { MapId, PlayerHudSnapshot } from '../../types/game';
import { AI_MERCENARIES, FIVE_ACT_QUESTS, MAP_LIST } from '../../data/worldContent';
import { QUALITY_META } from '../../data/skills';

type DailyQuality = 'white' | 'green' | 'blue' | 'purple' | 'legendary';

interface ActivityWorldModalProps {
  hud: PlayerHudSnapshot;
  initialTab?: 'world' | 'combat' | 'daily';
  onClose: () => void;
  onTravelMap: (mapId: MapId) => void;
  onStartNationalWar: () => void;
  onStartDemonTower: (floor?: number) => void;
  onStartDragonLair: () => void;
  onStartEscort: (q: DailyQuality) => void;
  onStartSpy: (q: DailyQuality) => void;
  onToggleMercenary: (id: string) => string;
}

const DAILY_TIERS: DailyQuality[] = ['white', 'green', 'blue', 'purple', 'legendary'];

export const ActivityWorldModal: React.FC<ActivityWorldModalProps> = ({
  hud,
  initialTab = 'combat',
  onClose,
  onTravelMap,
  onStartNationalWar,
  onStartDemonTower,
  onStartDragonLair,
  onStartEscort,
  onStartSpy,
  onToggleMercenary,
}) => {
  const [tab, setTab] = useState<'world' | 'combat' | 'daily'>(initialTab);
  const [escortQuality, setEscortQuality] = useState<DailyQuality>('blue');
  const [spyQuality, setSpyQuality] = useState<DailyQuality>('purple');
  const [mercMsg, setMercMsg] = useState<string | null>(null);

  const rerollQuality = (setter: React.Dispatch<React.SetStateAction<DailyQuality>>) => {
    const r = Math.random();
    if (r < 0.25) setter('legendary');
    else if (r < 0.58) setter('purple');
    else if (r < 0.82) setter('blue');
    else setter('green');
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b0e16]/95 backdrop-blur-xl border border-[#d4af37]/45 shadow-[0_24px_70px_rgba(0,0,0,0.9)] text-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#d4af37]/25">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#f3d485]" />
            <h2 className="text-base font-bold tracking-wider text-[#f3dfb0]">
              九州烽烟 · 活动大厅 / 五幕主线 / 模拟国战 / AI 佣兵团
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'combat', label: '国战·通天塔·龙穴', icon: <Swords className="w-3.5 h-3.5" /> },
              { id: 'daily', label: '押镖·刺探·佣兵', icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'world', label: '五幕主线·6大地图', icon: <MapIcon className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === t.id ? 'bg-[#d4af37] text-[#090b10]' : 'bg-white/8 text-white/75 hover:bg-white/15'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
            <button onClick={onClose} className="p-1.5 ml-1 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'combat' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Simulated National War */}
              <div className="rounded-xl p-4 bg-gradient-to-b from-red-950/35 to-[#0e121b] border border-amber-400/40 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-300 font-bold">
                      核心特色 · 单机百人同屏
                    </span>
                    <Castle className="w-5 h-5 text-amber-400" />
                  </div>
                  <h3 className="text-base font-bold text-[#f3dfb0]">【模拟国战：王城争夺战】</h3>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">
                    楚齐大军数十名 AI 将士同屏冲锋！依次攻破「边境关隘 → 东郊桥头 → 王城大门 → 敌国大将军王」，可释放大将军专属指挥技<strong>「呼叫援军」</strong>与<strong>「集中突击」</strong>。
                  </p>
                </div>
                <button
                  onClick={() => {
                    onStartNationalWar();
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold text-xs hover:brightness-110 cursor-pointer"
                >
                  吹响号角 · 开启模拟国战
                </button>
              </div>

              {/* 100-Floor Demon Tower */}
              <div className="rounded-xl p-4 bg-gradient-to-b from-purple-950/35 to-[#0e121b] border border-purple-400/40 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">
                      最高记录：第 {hud.towerMaxFloor} / 100 层
                    </span>
                    <Crown className="w-5 h-5 text-purple-300" />
                  </div>
                  <h3 className="text-base font-bold text-purple-200">【镇妖通天塔 · 100层】</h3>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">
                    每层限时 60 秒清怪，逢 10 层出现强力守关妖王 BOSS，持续产出大量完美升星石、魂魄石与首通大奖，清完自动跃升下一层！
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      onStartDemonTower(hud.towerMaxFloor);
                      onClose();
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-purple-500/80 hover:bg-purple-500 text-white font-bold text-xs cursor-pointer"
                  >
                    继续爬塔 (第{hud.towerMaxFloor}层)
                  </button>
                  <button
                    onClick={() => {
                      onStartDemonTower(10);
                      onClose();
                    }}
                    className="px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 font-semibold text-xs cursor-pointer"
                  >
                    10层BOSS
                  </button>
                </div>
              </div>

              {/* Ancient Dragon Lair */}
              <div className="rounded-xl p-4 bg-gradient-to-b from-orange-950/35 to-[#0e121b] border border-orange-400/40 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 font-bold">
                      今日已通关 {hud.dailyCounters.dragonLairUsed} 次
                    </span>
                    <Flame className="w-5 h-5 text-orange-400" />
                  </div>
                  <h3 className="text-base font-bold text-orange-200">【核心副本：远古龙穴】</h3>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">
                    四重推进式地牢（龙穴入口 → 守卫祭坛小BOSS → 熔岩秘脉机关 → 远古炎龙终极BOSS），通关评定 <strong>SSS</strong> 并开启<strong>翻牌抽奖结算</strong>！
                  </p>
                </div>
                <button
                  onClick={() => {
                    onStartDragonLair();
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-lg bg-gradient-to-b from-orange-500 to-red-700 text-white font-bold text-xs hover:brightness-110 cursor-pointer"
                >
                  率领 AI 佣兵进入远古龙穴
                </button>
              </div>
            </div>
          )}

          {tab === 'daily' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Border Escort */}
                <div className="rounded-xl p-4 bg-[#0e121b] border border-[#d4af37]/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#f3dfb0]">【日常活动：边境押镖】</h3>
                    <span className="text-xs text-white/55">今日已护送 {hud.dailyCounters.escortUsed} 趟</span>
                  </div>
                  <p className="text-xs text-white/70">
                    护送楚国军饷前往前线，途中遭遇敌国红名 AI 劫镖者伏击；镖车品质越高收益翻倍！
                  </p>
                  <div className="flex items-center justify-between bg-black/40 p-2.5 rounded-lg border border-white/10">
                    <span className="text-xs">
                      当前镖车品质：
                      <strong className="ml-1" style={{ color: QUALITY_META[escortQuality].color }}>
                        {QUALITY_META[escortQuality].label}镖车
                      </strong>
                    </span>
                    <button
                      onClick={() => rerollQuality(setEscortQuality)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs text-amber-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> 刷新品质
                    </button>
                  </div>
                  <div className="flex gap-1 text-[10px] text-white/45">
                    {DAILY_TIERS.map((q) => (
                      <span
                        key={q}
                        style={{ color: q === escortQuality ? QUALITY_META[q].color : undefined }}
                        className={q === escortQuality ? 'font-bold underline' : ''}
                      >
                        {QUALITY_META[q].label}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      onStartEscort(escortQuality);
                      onClose();
                    }}
                    className="w-full py-2 rounded-lg bg-[#d4af37] text-[#090b10] font-bold text-xs cursor-pointer"
                  >
                    接取镖车 · 立即出发
                  </button>
                </div>

                {/* Spy Intel */}
                <div className="rounded-xl p-4 bg-[#0e121b] border border-sky-400/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-sky-200">【日常活动：刺探国情】</h3>
                    <span className="text-xs text-white/55">今日已完成 {hud.dailyCounters.spyUsed} 次</span>
                  </div>
                  <p className="text-xs text-white/70">
                    潜入敌国城池击溃太庙巡逻守卫，夺取高阶机密国情情报，换取海量经验与升星石！
                  </p>
                  <div className="flex items-center justify-between bg-black/40 p-2.5 rounded-lg border border-white/10">
                    <span className="text-xs">
                      当前情报品质：
                      <strong className="ml-1" style={{ color: QUALITY_META[spyQuality].color }}>
                        {QUALITY_META[spyQuality].label}情报
                      </strong>
                    </span>
                    <button
                      onClick={() => rerollQuality(setSpyQuality)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs text-sky-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> 换取情报
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      onStartSpy(spyQuality);
                      onClose();
                    }}
                    className="w-full py-2 rounded-lg bg-sky-500/85 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer"
                  >
                    潜入敌城 · 开始刺探
                  </button>
                </div>
              </div>

              {/* AI Mercenary Squad Recruitment */}
              <div className="rounded-xl p-4 bg-[#0e121b] border border-[#d4af37]/30">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#f3dfb0] flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-emerald-400" /> AI 佣兵团招募（野外/副本/国战全图随行协同）
                  </h3>
                  <span className="text-xs text-emerald-300">已出战 {hud.hiredMercenaries.length} / 3 名</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {AI_MERCENARIES.map((m) => {
                    const hired = hud.hiredMercenaries.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        className={`rounded-lg p-3 border flex flex-col justify-between gap-2 ${
                          hired ? 'bg-emerald-500/12 border-emerald-400/60' : 'bg-black/35 border-white/10'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-amber-200">{m.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-emerald-300">
                              {m.roleLabel}
                            </span>
                          </div>
                          <div className="text-[10px] text-white/50 mt-0.5">{m.schoolLabel}</div>
                          <p className="text-[11px] text-white/75 mt-1.5">{m.desc}</p>
                        </div>
                        <button
                          onClick={() => setMercMsg(onToggleMercenary(m.id))}
                          className={`w-full py-1.5 rounded text-xs font-bold cursor-pointer ${
                            hired
                              ? 'bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/40'
                              : 'bg-[#d4af37]/25 hover:bg-[#d4af37]/40 text-amber-200 border border-[#d4af37]/50'
                          }`}
                        >
                          {hired ? '出战中（点击遣散）' : `招募 (${m.hireCostSilver.toLocaleString()} 银)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {mercMsg && <div className="mt-2.5 text-center text-xs text-emerald-300">{mercMsg}</div>}
              </div>
            </div>
          )}

          {tab === 'world' && (
            <div className="space-y-4">
              {/* 5-Act Story Timeline */}
              <div className="rounded-xl p-3.5 bg-[#0e121b] border border-[#d4af37]/30">
                <h3 className="text-xs font-bold text-[#f3dfb0] mb-2.5">十国乱世 · 五幕完整主线剧情进程（Lv.1 ~ Lv.200+）</h3>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {FIVE_ACT_QUESTS.map((q, idx) => {
                    const done = idx < hud.storyActIndex;
                    const curr = idx === hud.storyActIndex;
                    return (
                      <div
                        key={q.id}
                        className={`p-2.5 rounded-lg border text-xs ${
                          curr
                            ? 'bg-[#d4af37]/15 border-[#d4af37]'
                            : done
                            ? 'bg-emerald-500/10 border-emerald-400/40'
                            : 'bg-black/35 border-white/10 opacity-70'
                        }`}
                      >
                        <div className="font-bold text-amber-200 text-[11px]">{q.title}</div>
                        <p className="text-[10px] text-white/70 mt-1 leading-snug">{q.objectiveText}</p>
                        <div className="mt-1.5 text-[10px] font-bold">
                          {done ? (
                            <span className="text-emerald-400">✓ 已通关</span>
                          ) : curr ? (
                            <span className="text-amber-300">● 当前章节</span>
                          ) : (
                            <span className="text-white/40">待推进</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6 Playable Maps Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {MAP_LIST.map((m) => {
                  const isHere = m.id === hud.mapId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                        isHere ? 'bg-[#d4af37]/14 border-[#d4af37]' : 'bg-[#0e121b] border-white/12'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#f3dfb0]">{m.name}</span>
                          <span className="font-mono text-[10px] text-amber-300">{m.levelRange}</span>
                        </div>
                        <div className="text-[11px] text-sky-300 mt-0.5">
                          镇守 BOSS：{m.bossName}（Lv.{m.bossLevel}）
                        </div>
                        <p className="text-[11px] text-white/65 mt-1">{m.unlockDesc}</p>
                      </div>
                      <button
                        onClick={() => {
                          onTravelMap(m.id);
                          onClose();
                        }}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          isHere
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-[#d4af37]/25 hover:bg-[#d4af37]/40 text-amber-200 border border-[#d4af37]/50'
                        }`}
                      >
                        {isHere ? '当前所在地图（重置刷新）' : '立即传送前往'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
