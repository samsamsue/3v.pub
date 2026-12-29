import React, { useRef, useState } from 'react';
import type { UIThemeId } from '../types/game';

interface FloatingJoystickProps {
  themeId: UIThemeId;
  onMove: (x: number, y: number) => void;
}

/**
 * Dynamic Floating Touch Joystick (PRD 5.2):
 * Finger touch-down point anywhere in the left zone becomes the joystick center.
 */
export const FloatingJoystick: React.FC<FloatingJoystickProps> = ({ themeId, onMove }) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const [origin, setOrigin] = useState({ x: 96, y: 120 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxRadius = 46;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    setOrigin({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setKnob({ x: 0, y: 0 });
    setActive(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - rect.left - origin.x;
    const dy = e.clientY - rect.top - origin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    onMove(kx / maxRadius, ky / maxRadius);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const ringBorder =
    themeId === 'ink_jade'
      ? 'border-[#74c6b5]/65 bg-[#122024]/45'
      : themeId === 'classic_bronze'
      ? 'border-[#d49b46]/80 bg-[#23170d]/55'
      : 'border-[#d4af37]/50 bg-[#0a0d14]/45';

  const knobStyle =
    themeId === 'ink_jade'
      ? 'bg-gradient-to-br from-[#9fd3c7] to-[#2c6b63] border-[#e6f3ee]'
      : themeId === 'classic_bronze'
      ? 'bg-gradient-to-br from-[#f3c36b] to-[#8a5718] border-[#ffe8a6]'
      : 'bg-gradient-to-br from-[#f3d485] to-[#8c6a1f] border-[#fef3c7]';

  return (
    <div
      ref={zoneRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed bottom-4 left-4 w-52 h-48 z-20 touch-none select-none"
    >
      {/* Dynamic origin ring (visible faintly at rest as affordance, locks onto touch point when active) */}
      <div
        style={{
          left: `${origin.x}px`,
          top: `${origin.y}px`,
          transform: 'translate(-50%, -50%)',
        }}
        className={`absolute w-28 h-28 rounded-full border-2 backdrop-blur-sm transition-opacity duration-150 pointer-events-none ${ringBorder} ${
          active ? 'opacity-100 scale-100' : 'opacity-55 scale-95'
        }`}
      >
        {/* Crosshair ticks */}
        <div className="absolute inset-3 rounded-full border border-dashed border-white/15" />
        <div
          style={{
            transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
          }}
          className={`absolute left-1/2 top-1/2 w-12 h-12 rounded-full border-2 shadow-lg ${knobStyle}`}
        />
      </div>
      {!active && (
        <div className="absolute bottom-1 left-4 text-[10px] text-white/55 tracking-wider pointer-events-none">
          动态浮动摇杆（落指即圆心）
        </div>
      )}
    </div>
  );
};
