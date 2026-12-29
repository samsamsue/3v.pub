import React from 'react';
import type { HeroState } from '@/data/types';
import { getEffectiveStats } from '@/core/stats';
import { assetUrl } from '@/render/spriteLoader';

interface PartyHudProps {
  party: HeroState[];
  activeHeroIndex?: number;
  onSelectHero?: (idx: number) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  poison: { label: '毒', cls: 'bg-lime-600 text-white' },
  stun: { label: '晕', cls: 'bg-amber-400 text-stone-950' },
  atk_up: { label: '攻↑', cls: 'bg-rose-500 text-white' },
  def_up: { label: '防↑', cls: 'bg-sky-500 text-white' },
};

export const PartyHud: React.FC<PartyHudProps> = ({ party, activeHeroIndex, onSelectHero }) => {
  return (
    <div className="flex flex-wrap items-end gap-2.5 pointer-events-auto">
      {party.map((hero, idx) => {
        const eff = getEffectiveStats(hero);
        const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, eff.maxHp)) * 100));
        const mpPct = Math.max(0, Math.min(100, (hero.mp / Math.max(1, eff.maxMp)) * 100));
        const isActive = activeHeroIndex === idx;
        const isKo = hero.hp <= 0;

        return (
          <button
            key={hero.id}
            type="button"
            onClick={() => onSelectHero?.(idx)}
            className={`clay-wood-card flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 text-left transition-transform ${
              isActive ? 'ring-2 ring-amber-200 scale-[1.03]' : 'hover:scale-[1.02]'
            } ${isKo ? 'opacity-65 grayscale' : ''}`}
            style={{ width: 'min(220px, 46vw)' }}
          >
            {/* Sculpted Circular Clay Portrait Frame */}
            <div className="relative shrink-0">
              <div className="w-14 h-14 rounded-full overflow-hidden border-[3px] border-[#e2c291] shadow-md bg-[#d8c4a0]">
                <img
                  src={assetUrl(hero.portrait)}
                  alt={hero.name}
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              </div>
              <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#d4572f] text-amber-50 border border-amber-200 shadow">
                Lv.{hero.level}
              </span>
            </div>

            {/* Name + HP/MP Bars */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-sm font-black text-[#fff8e7] drop-shadow-sm truncate">{hero.name}</span>
                <div className="flex items-center gap-0.5">
                  {hero.statuses.map((st) => {
                    const b = STATUS_BADGE[st.id];
                    if (!b) return null;
                    return (
                      <span
                        key={st.id}
                        className={`px-1 rounded text-[10px] font-bold leading-tight ${b.cls}`}
                      >
                        {b.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* 生命 HP */}
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-[11px] font-extrabold text-[#ffebd2] shrink-0">生命</span>
                <div className="clay-bar-track flex-1 h-3">
                  <div className="clay-hp-fill h-full transition-all duration-300" style={{ width: `${hpPct}%` }} />
                </div>
              </div>

              {/* 法术 MP */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-[#ffebd2] shrink-0">法术</span>
                <div className="clay-bar-track flex-1 h-3">
                  <div className="clay-mp-fill h-full transition-all duration-300" style={{ width: `${mpPct}%` }} />
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
