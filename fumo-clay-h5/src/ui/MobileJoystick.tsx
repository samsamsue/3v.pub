import React, { useRef, useState } from 'react';

interface MobileJoystickProps {
  onVectorChange: (dx: number, dy: number) => void;
}

export const MobileJoystick: React.FC<MobileJoystickProps> = ({ onVectorChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);
  const maxR = 34;

  const updateFromClient = (cx: number, cy: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = cx - (rect.left + rect.width / 2);
    const dy = cy - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const nx = Math.cos(angle) * clamped;
    const ny = Math.sin(angle) * clamped;
    setKnob({ x: nx, y: ny });
    if (dist > 8) {
      onVectorChange(nx / maxR, ny / maxR);
    } else {
      onVectorChange(0, 0);
    }
  };

  return (
    <div
      ref={baseRef}
      className="md:hidden pointer-events-auto relative w-24 h-24 rounded-full bg-stone-900/45 border-2 border-amber-200/45 backdrop-blur-sm flex items-center justify-center shadow-lg"
      onPointerDown={(e) => {
        activeId.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activeId.current !== e.pointerId) return;
        activeId.current = null;
        setKnob({ x: 0, y: 0 });
        onVectorChange(0, 0);
      }}
      onPointerCancel={() => {
        activeId.current = null;
        setKnob({ x: 0, y: 0 });
        onVectorChange(0, 0);
      }}
    >
      <div
        className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-300 to-amber-600 border-2 border-amber-100 shadow-md"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
};
