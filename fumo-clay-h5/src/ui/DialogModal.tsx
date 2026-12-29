import React, { useEffect, useState } from 'react';
import type { DialogLine } from '@/data/types';
import { assetUrl } from '@/render/spriteLoader';

interface DialogModalProps {
  lines: DialogLine[];
  onFinish: () => void;
}

export const DialogModal: React.FC<DialogModalProps> = ({ lines, onFinish }) => {
  const [idx, setIdx] = useState(0);
  const [charCount, setCharCount] = useState(0);

  const current = lines[idx];
  const fullText = current?.text ?? '';
  const isDoneLine = charCount >= fullText.length;

  useEffect(() => {
    setIdx(0);
    setCharCount(0);
  }, [lines]);

  useEffect(() => {
    if (!current || isDoneLine) return;
    const t = window.setTimeout(() => {
      setCharCount((c) => Math.min(fullText.length, c + 2));
    }, 24);
    return () => window.clearTimeout(t);
  }, [current, charCount, fullText.length, isDoneLine]);

  const advance = () => {
    if (!isDoneLine) {
      setCharCount(fullText.length);
      return;
    }
    if (idx + 1 < lines.length) {
      setIdx(idx + 1);
      setCharCount(0);
    } else {
      onFinish();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        advance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onFinish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!current) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-4 sm:bottom-6 z-40 flex justify-center px-3 pointer-events-auto"
      onClick={advance}
    >
      <div className="clay-parchment relative w-full max-w-2xl p-4 sm:p-5 flex items-start gap-4 cursor-pointer">
        {current.portrait && (
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-[3px] border-[#7b4d2c] shadow-lg shrink-0 bg-[#402a1d]">
            <img
              src={assetUrl(current.portrait)}
              alt={current.speaker}
              className="w-full h-full object-cover"
              draggable={false}
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-block px-3 py-0.5 rounded-full text-xs font-extrabold bg-[#7a4526] text-amber-50 shadow">
              {current.speaker}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFinish();
              }}
              className="text-[11px] font-bold text-[#7d5233] hover:text-[#4a2b17] underline"
            >
              跳过全部
            </button>
          </div>
          <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#362013] min-h-[3.2rem]">
            {fullText.slice(0, charCount)}
          </p>
          <div className="flex items-center justify-between text-[11px] text-[#7a5233] mt-1">
            <span>
              {idx + 1} / {lines.length}
            </span>
            <span className="animate-pulse font-bold">
              {isDoneLine ? (idx + 1 < lines.length ? '点击 / 空格 继续 ▼' : '点击 / 空格 结束 ✦') : '点击加速…'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
