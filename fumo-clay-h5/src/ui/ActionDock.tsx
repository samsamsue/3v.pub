import React from 'react';
import { Volume2, VolumeX, Coins } from 'lucide-react';
import { assetUrl } from '@/render/spriteLoader';

export type DockTab = 'party' | 'magic' | 'items' | 'system';

interface ActionDockProps {
  gold: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenTab: (tab: DockTab) => void;
  onInteract?: () => void;
  hasInteractTarget?: boolean;
}

const BUTTONS: Array<{ tab: DockTab; label: string; keyHint: string; icon: string }> = [
  { tab: 'party', label: '战斗', keyHint: '1', icon: 'ui/icon_btn_battle.png' },
  { tab: 'magic', label: '法术', keyHint: '2', icon: 'ui/icon_btn_magic.png' },
  { tab: 'items', label: '道具', keyHint: '3', icon: 'ui/icon_btn_item.png' },
  { tab: 'system', label: '系统', keyHint: '4', icon: 'ui/icon_btn_system.png' },
];

export const ActionDock: React.FC<ActionDockProps> = ({
  gold,
  muted,
  onToggleMute,
  onOpenTab,
  onInteract,
  hasInteractTarget,
}) => {
  return (
    <div className="flex flex-col items-end gap-2 pointer-events-auto">
      {/* Utility row: Interact prompt + Gold + Audio */}
      <div className="flex items-center gap-2">
        {hasInteractTarget && onInteract && (
          <button
            type="button"
            onClick={onInteract}
            className="clay-btn clay-btn-accent px-4 py-1.5 text-xs font-black tracking-wide animate-bounce"
          >
            交互 / 对话
          </button>
        )}
        <div className="clay-wood-card px-3 py-1 flex items-center gap-1.5 text-xs font-extrabold text-[#fff4d8]">
          <Coins className="w-3.5 h-3.5 text-amber-300" />
          <span>{gold} 文</span>
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? '开启声音' : '静音'}
          className="clay-medallion w-9 h-9 flex items-center justify-center"
        >
          {muted ? <VolumeX className="w-4 h-4 text-amber-200" /> : <Volume2 className="w-4 h-4 text-amber-100" />}
        </button>
      </div>

      {/* Four Circular Sculpted Clay Medallion Buttons (strictly aligned with concept art) */}
      <div className="flex items-center gap-2.5">
        {BUTTONS.map((b) => (
          <div key={b.tab} className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenTab(b.tab)}
              title={`${b.label} (快捷键 ${b.keyHint})`}
              className="clay-medallion relative flex items-center justify-center w-13 h-13 sm:w-15 sm:h-15 p-2"
            >
              <img
                src={assetUrl(b.icon)}
                alt={b.label}
                className="w-full h-full object-contain drop-shadow"
                draggable={false}
              />
            </button>
            <span
              className="text-xs font-black text-[#fffaf0] leading-none"
              style={{ textShadow: '0 2px 3px rgba(32,18,8,0.95)' }}
            >
              {b.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
