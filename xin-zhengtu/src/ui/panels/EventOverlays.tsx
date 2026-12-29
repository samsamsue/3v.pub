import React, { useState } from 'react';
import { Award, MessageSquareText, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { DungeonSettlement, MapId } from '../../types/game';
import { WORLD_MAPS, type JianghuEncounter } from '../../data/worldContent';
import { QUALITY_META } from '../../data/skills';

export const NpcStoryDialogModal: React.FC<{
  mapId: MapId;
  silver: number;
  onBuySupply: (kind: 'hp' | 'mp' | 'stones') => string;
  onOpenWorld: () => void;
  onClose: () => void;
}> = ({ mapId, silver, onBuySupply, onOpenWorld, onClose }) => {
  const [msg, setMsg] = useState<string | null>(null);
  const mapDef = WORLD_MAPS[mapId];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-[#0b0e16]/96 border border-[#d4af37]/55 shadow-[0_24px_70px_rgba(0,0,0,0.92)] p-5 text-slate-100 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#d4af37]/25 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-sky-900 to-slate-900 border border-[#d4af37]/60 flex items-center justify-center text-base font-bold text-[#f3dfb0]">
              {mapDef.npcName[0]}
            </div>
            <div>
              <div className="text-sm font-bold text-[#f3dfb0]">
                【{mapDef.npcTitle}】{mapDef.npcName}
              </div>
              <div className="text-[11px] text-sky-300">{mapDef.subtitle} · {mapDef.name}</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/8 hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-black/40 border border-white/10 p-3.5 text-xs text-white/85 leading-relaxed flex gap-2.5">
          <MessageSquareText className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <p>「{mapDef.npcDialogue}」</p>
        </div>

        {/* Camp Supply Apothecary */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#f3dfb0] flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-amber-300" /> 军需行商补给
            </span>
            <span className="font-mono text-amber-300">随身银两：{silver.toLocaleString()}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setMsg(onBuySupply('hp'))}
              className="p-2.5 rounded-lg bg-[#0e121b] hover:bg-[#d4af37]/15 border border-white/12 text-center cursor-pointer transition"
            >
              <div className="text-xs font-bold text-rose-300">金疮药 ×10</div>
              <div className="text-[10px] font-mono text-amber-200 mt-0.5">1,200 银两</div>
            </button>
            <button
              onClick={() => setMsg(onBuySupply('mp'))}
              className="p-2.5 rounded-lg bg-[#0e121b] hover:bg-[#d4af37]/15 border border-white/12 text-center cursor-pointer transition"
            >
              <div className="text-xs font-bold text-sky-300">凝神丹 ×10</div>
              <div className="text-[10px] font-mono text-amber-200 mt-0.5">1,200 银两</div>
            </button>
            <button
              onClick={() => setMsg(onBuySupply('stones'))}
              className="p-2.5 rounded-lg bg-[#0e121b] hover:bg-[#d4af37]/15 border border-purple-400/35 text-center cursor-pointer transition"
            >
              <div className="text-xs font-bold text-purple-300">升星宝石 ×10</div>
              <div className="text-[10px] font-mono text-amber-200 mt-0.5">3,500 银两</div>
            </button>
          </div>
        </div>

        {msg && (
          <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 text-center">
            {msg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={() => {
              onClose();
              onOpenWorld();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
          >
            查看五幕主线与传送
          </button>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold text-xs cursor-pointer"
          >
            抱拳辞别
          </button>
        </div>
      </div>
    </div>
  );
};

export const EncounterModal: React.FC<{
  encounter: JianghuEncounter;
  onResolve: (chooseA: boolean) => void;
}> = ({ encounter, onResolve }) => (
  <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/72 backdrop-blur-xs p-4">
    <div className="w-full max-w-md rounded-xl bg-[#0b0e16]/95 border border-[#d4af37]/55 shadow-[0_20px_60px_rgba(0,0,0,0.9)] p-5 text-slate-100 space-y-4">
      <div className="flex items-center gap-2 text-amber-300">
        <Sparkles className="w-5 h-5" />
        <h3 className="text-base font-bold tracking-wider">{encounter.title}</h3>
      </div>
      <p className="text-xs text-white/80 leading-relaxed">{encounter.desc}</p>
      <div className="space-y-2">
        <button
          onClick={() => onResolve(true)}
          className="w-full p-3 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] text-left cursor-pointer hover:brightness-110"
        >
          <div className="text-xs font-bold">{encounter.optionA.label}</div>
          <div className="text-[11px] opacity-85 mt-0.5">{encounter.optionA.rewardText}</div>
        </button>
        <button
          onClick={() => onResolve(false)}
          className="w-full p-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-left cursor-pointer"
        >
          <div className="text-xs font-semibold text-white">{encounter.optionB.label}</div>
          <div className="text-[11px] text-white/65 mt-0.5">{encounter.optionB.rewardText}</div>
        </button>
      </div>
    </div>
  </div>
);

export const DungeonSettlementModal: React.FC<{
  settlement: DungeonSettlement;
  onPickCard: (index: number) => void;
  onClose: () => void;
}> = ({ settlement, onPickCard, onClose }) => (
  <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/78 backdrop-blur-sm p-4">
    <div className="w-full max-w-3xl rounded-xl bg-[#0b0e16]/95 border border-[#d4af37]/60 shadow-[0_24px_80px_rgba(0,0,0,0.95)] p-5 text-slate-100 space-y-4">
      <div className="flex items-center justify-between border-b border-[#d4af37]/25 pb-3">
        <div className="flex items-center gap-3">
          <Award className="w-8 h-8 text-amber-300" />
          <div>
            <h2 className="text-lg font-bold text-[#f3dfb0]">{settlement.dungeonName} · 通关结算</h2>
            <p className="text-xs text-white/65">
              耗时 {settlement.elapsedSec} 秒 · 阵亡 {settlement.deaths} 次 · 剩余翻牌次数：
              <strong className="text-amber-300 ml-1">{settlement.picksRemaining}</strong>
            </p>
          </div>
        </div>
        <div className="text-4xl font-black italic text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500">
          {settlement.rating}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {settlement.cards.map((card) => {
          const meta = QUALITY_META[card.quality];
          return (
            <button
              key={card.index}
              onClick={() => onPickCard(card.index)}
              disabled={card.flipped || settlement.picksRemaining <= 0}
              className={`h-36 rounded-xl p-3 border flex flex-col items-center justify-center text-center transition cursor-pointer ${
                card.flipped
                  ? 'bg-[#121726] border-amber-400/70 shadow-[0_0_18px_rgba(251,191,36,0.28)]'
                  : 'bg-gradient-to-b from-[#1a2030] to-[#0d111a] border-[#d4af37]/40 hover:border-amber-300 hover:-translate-y-1'
              }`}
            >
              {card.flipped ? (
                <>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/50 mb-1.5" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                  <div className="text-xs font-bold leading-snug" style={{ color: meta.color }}>
                    {card.item ? card.item.name : card.label}
                  </div>
                </>
              ) : (
                <>
                  <Sparkles className="w-7 h-7 text-[#d4af37] mb-2" />
                  <span className="text-xs font-bold text-[#f3dfb0]">点击翻牌</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          onClick={onClose}
          className="px-5 py-2 rounded-lg bg-gradient-to-b from-[#d4af37] to-[#8a6518] text-[#090b10] font-bold text-xs cursor-pointer"
        >
          {settlement.picksRemaining > 0 ? '放弃剩余翻牌并返回' : '领取战利品并返回清源村'}
        </button>
      </div>
    </div>
  </div>
);
