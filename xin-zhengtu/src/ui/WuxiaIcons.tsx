import React from 'react';
import type { EquipSlot, ItemQuality } from '../types/game';
import { QUALITY_META } from '../data/skills';

/**
 * Illustrated Hand-Painted / Textured 128x128 RGBA Equipment Icons for all 12 paperdoll slots.
 * Wraps each transparent PNG icon inside a subtle quality-glowing emblem frame.
 */
const SLOT_ICON_SRC: Record<EquipSlot, string> = {
  weapon: './assets/icons/qinglong_zhanmadao.png',
  offhand: './assets/icons/equip_offhand.png',
  helmet: './assets/icons/equip_helmet.png',
  armor: './assets/icons/equip_armor.png',
  bracer: './assets/icons/equip_bracer.png',
  belt: './assets/icons/equip_belt.png',
  greaves: './assets/icons/equip_greaves.png',
  boots: './assets/icons/equip_boots.png',
  necklace: './assets/icons/equip_necklace.png',
  ring1: './assets/icons/equip_ring1.png',
  ring2: './assets/icons/equip_ring2.png',
  jade: './assets/icons/equip_jade.png',
};

export const EquipSlotIcon: React.FC<{
  slot: EquipSlot;
  quality?: ItemQuality;
  className?: string;
}> = ({ slot, quality = 'yellow', className = 'w-6 h-6' }) => {
  const glow = QUALITY_META[quality].glow;
  return (
    <img
      src={SLOT_ICON_SRC[slot]}
      alt={slot}
      style={{ filter: `drop-shadow(0 0 5px ${glow})` }}
      className={`${className} object-contain shrink-0 select-none`}
      draggable={false}
    />
  );
};
