import React, { useState } from 'react';
import { X, BedDouble, Coins } from 'lucide-react';
import { ITEMS } from '@/data/items';
import type { InventoryEntry } from '@/data/types';
import { assetUrl } from '@/render/spriteLoader';

interface ShopModalProps {
  title: string;
  itemIds: string[];
  allowInnRest?: boolean;
  gold: number;
  inventory: InventoryEntry[];
  onBuy: (itemId: string) => void;
  onSell: (itemId: string) => void;
  onInnRest: () => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  title,
  itemIds,
  allowInnRest,
  gold,
  inventory,
  onBuy,
  onSell,
  onInnRest,
  onClose,
}) => {
  const [mode, setMode] = useState<'buy' | 'sell'>('buy');

  const sellable = inventory.filter((e) => e.count > 0 && ITEMS[e.itemId]?.sellPrice > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-6 pointer-events-auto">
      <div className="clay-panel w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-amber-200/20">
          <div>
            <h3 className="text-base font-black text-amber-200">{title}</h3>
            <div className="flex items-center gap-1 text-xs text-amber-300 font-bold">
              <Coins className="w-3.5 h-3.5" /> 当前银两：{gold} 文
            </div>
          </div>
          <div className="flex items-center gap-2">
            {allowInnRest && (
              <button
                type="button"
                disabled={gold < 30}
                onClick={onInnRest}
                className="clay-btn clay-btn-jade px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5"
              >
                <BedDouble className="w-4 h-4" />
                <span>客栈投宿全恢复（30文）</span>
              </button>
            )}
            <button type="button" onClick={onClose} className="clay-btn p-1.5">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 px-4 pt-3">
          <button
            type="button"
            onClick={() => setMode('buy')}
            className={`px-4 py-1.5 rounded-xl text-xs font-extrabold ${
              mode === 'buy' ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-amber-100'
            }`}
          >
            购买货品
          </button>
          <button
            type="button"
            onClick={() => setMode('sell')}
            className={`px-4 py-1.5 rounded-xl text-xs font-extrabold ${
              mode === 'sell' ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-amber-100'
            }`}
          >
            典当出售
          </button>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {mode === 'buy'
            ? itemIds.map((id) => {
                const it = ITEMS[id];
                if (!it) return null;
                const owned = inventory.find((e) => e.itemId === id)?.count ?? 0;
                return (
                  <div
                    key={id}
                    className="rounded-2xl bg-stone-900/60 border border-amber-200/20 p-3 flex items-center gap-3"
                  >
                    <img src={assetUrl(it.icon)} alt={it.name} className="w-10 h-10 object-contain shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-extrabold text-amber-100 truncate">{it.name}</span>
                        <span className="text-[11px] text-amber-300 font-mono">{it.price} 文</span>
                      </div>
                      <p className="text-[10px] text-amber-100/70 line-clamp-2 my-0.5">{it.description}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px] text-stone-400">已有 {owned}</span>
                        <button
                          type="button"
                          disabled={gold < it.price}
                          onClick={() => onBuy(id)}
                          className="clay-btn clay-btn-accent px-3 py-1 text-[11px] font-bold"
                        >
                          购买
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            : sellable.length === 0
              ? (
                <div className="col-span-2 text-center py-8 text-xs text-amber-100/60">暂无可出售物品。</div>
              )
              : sellable.map((entry) => {
                  const it = ITEMS[entry.itemId];
                  return (
                    <div
                      key={entry.itemId}
                      className="rounded-2xl bg-stone-900/60 border border-amber-200/20 p-3 flex items-center gap-3"
                    >
                      <img src={assetUrl(it.icon)} alt={it.name} className="w-10 h-10 object-contain shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs font-extrabold">
                          <span>
                            {it.name} ×{entry.count}
                          </span>
                          <span className="text-emerald-300">+{it.sellPrice} 文</span>
                        </div>
                        <p className="text-[10px] text-amber-100/70 truncate my-0.5">{it.description}</p>
                        <button
                          type="button"
                          onClick={() => onSell(entry.itemId)}
                          className="clay-btn px-3 py-1 text-[11px] font-bold mt-1"
                        >
                          出售 1 件
                        </button>
                      </div>
                    </div>
                  );
                })}
        </div>
      </div>
    </div>
  );
};
