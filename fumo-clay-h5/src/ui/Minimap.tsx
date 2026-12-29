import React, { useEffect, useRef, useState } from 'react';
import type { GameMapDef } from '@/data/types';
import { assetUrl } from '@/render/spriteLoader';

interface MinimapProps {
  map: GameMapDef;
  playerX: number;
  playerY: number;
  exploredSet: Set<string>;
  openedChests: string[];
  flags: Record<string, boolean>;
  objective: string;
}

export const Minimap: React.FC<MinimapProps> = ({
  map,
  playerX,
  playerY,
  exploredSet,
  openedChests,
  flags,
  objective,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sceneImg, setSceneImg] = useState<HTMLImageElement | null>(null);

  // Preload actual clay diorama image for illustrated minimap backdrop when available
  useEffect(() => {
    if (!map.fullSceneImage) {
      setSceneImg(null);
      return;
    }
    const img = new Image();
    img.src = assetUrl(map.fullSceneImage);
    img.onload = () => setSceneImg(img);
    return () => {
      img.onload = null;
    };
  }, [map.fullSceneImage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const cellW = cw / map.width;
    const cellH = ch / map.height;

    ctx.clearRect(0, 0, cw, ch);

    if (sceneImg) {
      // Draw actual miniature illustrated clay map directly inside wooden frame!
      ctx.drawImage(sceneImg, 0, 0, cw, ch);
      // Soft fog-of-war veil on unexplored tiles
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (!exploredSet.has(`${x},${y}`)) {
            ctx.fillStyle = 'rgba(215, 195, 158, 0.56)';
            ctx.fillRect(x * cellW, y * cellH, cellW + 0.5, cellH + 0.5);
          }
        }
      }
    } else {
      ctx.fillStyle = '#d8c39a';
      ctx.fillRect(0, 0, cw, ch);
      for (let y = 0; y < map.height; y++) {
        const row = map.layout[y];
        for (let x = 0; x < map.width; x++) {
          if (!exploredSet.has(`${x},${y}`)) {
            ctx.fillStyle = 'rgba(92, 68, 44, 0.55)';
            ctx.fillRect(x * cellW, y * cellH, cellW + 0.5, cellH + 0.5);
            continue;
          }
          const t = row[x];
          if (t === '#') ctx.fillStyle = map.theme === 'cave' || map.theme === 'boss' ? '#4a3560' : '#65804f';
          else if (t === 'W') ctx.fillStyle = map.theme === 'cave' ? '#3d1e5e' : '#53a5c2';
          else if (t === 'P' || t === 'B') ctx.fillStyle = map.theme === 'cave' || map.theme === 'boss' ? '#9580b5' : '#f1dfb9';
          else ctx.fillStyle = map.theme === 'cave' || map.theme === 'boss' ? '#6c5885' : '#9eb878';
          ctx.fillRect(x * cellW, y * cellH, cellW + 0.5, cellH + 0.5);
        }
      }
    }

    // Portals
    for (const p of map.portals) {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc((p.x + (p.w ?? 1) * 0.5) * cellW, (p.y + (p.h ?? 1) * 0.5) * cellH, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Unopened chests
    for (const chst of map.chests) {
      if (openedChests.includes(chst.id)) continue;
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(chst.x * cellW - 2.5, chst.y * cellH - 2.5, 5, 5);
    }

    // NPCs & Bosses
    for (const npc of map.npcs) {
      if (npc.hideIfFlag && flags[npc.hideIfFlag]) continue;
      if (npc.showIfFlag && !flags[npc.showIfFlag]) continue;
      ctx.fillStyle = npc.role === 'boss' ? '#ef4444' : '#22c55e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc((npc.x + 0.5) * cellW, (npc.y + 0.5) * cellH, npc.role === 'boss' ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player marker
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc((playerX + 0.5) * cellW, (playerY + 0.5) * cellH, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [map, playerX, playerY, exploredSet, openedChests, flags, sceneImg]);

  return (
    <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
      {/* Carved Clay-Wood Frame Illustrated Minimap */}
      <div className="clay-wood-card p-1.5 w-38 sm:w-44">
        <canvas
          ref={canvasRef}
          width={168}
          height={112}
          className="w-full h-auto rounded-xl border-2 border-[#5c3c22]/80 block shadow-inner"
        />
      </div>

      {/* Current objective pill */}
      <div
        className="clay-wood-card px-3 py-1.5 text-[11px] text-[#fff6e4] leading-snug max-w-[220px] sm:max-w-[250px]"
        title={objective}
      >
        <span className="text-amber-300 font-black mr-1">主线</span>
        <span>{objective}</span>
      </div>
    </div>
  );
};
