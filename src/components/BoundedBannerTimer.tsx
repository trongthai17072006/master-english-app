import React, { useState, useEffect, useRef } from 'react';
import { useFocusTimer } from '../context/AnalyticsContext';
import { playTier5TimerBell } from '../utils/soundManager';

export interface BoundedBannerTimerProps {
  pageId: string;
  defaultTimeSeconds?: number;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  pageWrapperRef?: React.RefObject<HTMLDivElement | null>;
}

export type DraggablePageTimerProps = BoundedBannerTimerProps;

const CLOCK_POS_KEY_PREFIX = 'master_clock_pos_';

function loadSavedClockPosition(pageId: string): { x: number; y: number } {
  if (typeof window === 'undefined' || !pageId) return { x: 0, y: 0 };
  try {
    const raw = localStorage.getItem(`${CLOCK_POS_KEY_PREFIX}${pageId}`);
    if (!raw) return { x: 0, y: 0 };
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage read error
  }
  return { x: 0, y: 0 };
}

function saveClockPosition(pageId: string, pos: { x: number; y: number }): void {
  if (typeof window === 'undefined' || !pageId) return;
  try {
    if (Math.abs(pos.x) <= 2 && Math.abs(pos.y) <= 2) {
      localStorage.removeItem(`${CLOCK_POS_KEY_PREFIX}${pageId}`);
    } else {
      localStorage.setItem(
        `${CLOCK_POS_KEY_PREFIX}${pageId}`,
        JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) })
      );
    }
  } catch {
    // ignore storage write error
  }
}

export const BoundedBannerTimer: React.FC<BoundedBannerTimerProps> = React.memo(({
  pageId,
  containerRef,
  pageWrapperRef,
}) => {
  const {
    elapsedSeconds,
    remainingSeconds,
    targetMinutes,
    isRunning,
    togglePause,
    endAndSaveSession,
  } = useFocusTimer();

  const timerRef = useRef<HTMLDivElement>(null);
  const autoHideTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const prevRemainingRef = useRef<number>(remainingSeconds);

  // Phát tiếng chuông ngân dài TIER_5_TIMER_BELL (typewriter-ding.mp3) khi đồng hồ đếm ngược chạm 00:00
  useEffect(() => {
    if (prevRemainingRef.current > 0 && remainingSeconds === 0 && isRunning) {
      playTier5TimerBell();
    }
    prevRemainingRef.current = remainingSeconds;
  }, [remainingSeconds, isRunning]);

  // Independent per-page position persisted in localStorage under `master_clock_pos_${pageId}`
  const [position, setPosition] = useState<{ x: number; y: number }>(() =>
    loadSavedClockPosition(pageId)
  );
  const latestPosRef = useRef<{ x: number; y: number }>(position);

  // Sync position when switching to a different pageId
  useEffect(() => {
    const saved = loadSavedClockPosition(pageId);
    setPosition(saved);
    latestPosRef.current = saved;
  }, [pageId]);

  // Click-to-reveal controls state (Default = FALSE for clean aesthetic)
  const [showControls, setShowControls] = useState<boolean>(false);
  const [isDraggingState, setIsDraggingState] = useState<boolean>(false);

  const isDragging = useRef<boolean>(false);
  const hasDraggedDistance = useRef<boolean>(false);
  const mouseStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isMoved = Math.abs(position.x) > 5 || Math.abs(position.y) > 5;

  // Auto-hide controls when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (timerRef.current && !timerRef.current.contains(e.target as Node)) {
        setShowControls(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset auto-hide timer after 4s of idle time when controls are open
  useEffect(() => {
    if (autoHideTimeoutRef.current) {
      clearTimeout(autoHideTimeoutRef.current);
      autoHideTimeoutRef.current = null;
    }
    if (showControls && !isDraggingState) {
      autoHideTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 4000);
    }
    return () => {
      if (autoHideTimeoutRef.current) {
        clearTimeout(autoHideTimeoutRef.current);
      }
    };
  }, [showControls, isDraggingState]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;

    isDragging.current = true;
    hasDraggedDistance.current = false;
    mouseStart.current = { x: e.clientX, y: e.clientY };
    dragStart.current = { x: latestPosRef.current.x, y: latestPosRef.current.y };
    setIsDraggingState(true);

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging.current) return;

    const dx = e.clientX - mouseStart.current.x;
    const dy = e.clientY - mouseStart.current.y;

    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      hasDraggedDistance.current = true;
    }

    let targetX = dragStart.current.x + dx;
    let targetY = dragStart.current.y + dy;

    // Allow free dragging across the entire page / main workspace area (not locked inside banner)
    const boundEl =
      pageWrapperRef?.current ||
      (timerRef.current?.closest('[data-clock-drag-bounds="true"]') as HTMLElement | null) ||
      containerRef?.current ||
      document.documentElement;

    if (boundEl && timerRef.current) {
      const boundRect = boundEl.getBoundingClientRect();
      const timerRect = timerRef.current.getBoundingClientRect();
      const baseLeft = timerRect.left - latestPosRef.current.x;
      const baseTop = timerRect.top - latestPosRef.current.y;

      const minX = boundRect.left - baseLeft + 4;
      const maxX = boundRect.right - baseLeft - timerRect.width - 4;
      const minY = boundRect.top - baseTop + 4;
      const maxY = Math.max(
        boundRect.bottom - baseTop - timerRect.height - 4,
        window.innerHeight - baseTop - timerRect.height - 12
      );

      if (maxX >= minX) {
        targetX = Math.max(minX, Math.min(maxX, targetX));
      }
      if (maxY >= minY) {
        targetY = Math.max(minY, Math.min(maxY, targetY));
      }
    }

    const nextPos = { x: targetX, y: targetY };
    latestPosRef.current = nextPos;
    setPosition(nextPos);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;
    setIsDraggingState(false);

    if (hasDraggedDistance.current) {
      saveClockPosition(pageId, latestPosRef.current);
    } else {
      // User clicked/tapped in place -> Toggle controls reveal
      setShowControls((prev) => !prev);
    }

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleResetPosition = (e: React.MouseEvent) => {
    e.stopPropagation();
    const resetPos = { x: 0, y: 0 };
    latestPosRef.current = resetPos;
    setPosition(resetPos);
    saveClockPosition(pageId, resetPos);
    setShowControls(false);
  };

  const formatMMSS = (total: number) => {
    const safeSec = Math.max(0, Math.floor(total));
    const m = Math.floor(safeSec / 60).toString().padStart(2, '0');
    const s = (safeSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const totalTargetSec = Math.max(60, targetMinutes * 60);
  const progressRatio = Math.min(1, elapsedSeconds / totalTargetSec);
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div
      ref={timerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleResetPosition}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        touchAction: 'none',
        opacity: 1,
        mixBlendMode: 'normal',
        isolation: 'isolate',
      }}
      className={`compact-timer-badge absolute top-3.5 right-4 sm:top-4 sm:right-5 z-50 flex flex-col items-center select-none ${
        isDraggingState ? 'cursor-grabbing' : 'cursor-grab'
      } active:cursor-grabbing opacity-100 mix-blend-normal isolate scale-[0.72] md:scale-100 origin-top-right transition-none`}
    >
      {/* Pocket Watch Crown & Bow (Authentic Mechanical Top with Solid Opaque Background) */}
      <div
        className="flex flex-col items-center pointer-events-none z-10 -mb-0.5 opacity-100 mix-blend-normal isolate"
        style={{ opacity: 1, mixBlendMode: 'normal', isolation: 'isolate' }}
      >
        {/* Metal Bow Ring */}
        <div
          className="w-7 h-2.5 border-[2.5px] border-b-0 border-[#1B1816] rounded-t-full shadow-xs"
          style={{ backgroundColor: '#F3EAD6', opacity: 1, mixBlendMode: 'normal' }}
        />
        {/* Crown Winding Stem */}
        <div
          className="w-4 h-1.5 border-[2px] border-[#1B1816] rounded-xs shadow-xs -mt-0.5"
          style={{ backgroundColor: '#D8CBB8', opacity: 1, mixBlendMode: 'normal' }}
        />
      </div>

      {/* 100% SOLID OPAQUE VINTAGE POCKET WATCH DIAL (114x114px, COMPACT MECHANICAL FACE) */}
      <div
        title="Ấn vào mặt đồng hồ để mở/đóng nút điều khiển • Giữ chuột để kéo"
        className="relative w-[114px] h-[114px] rounded-full border-[3px] border-[#1B1816] shadow-[3px_3px_0px_rgba(0,0,0,0.85)] flex flex-col items-center justify-center p-2 transition-transform hover:scale-[1.02] opacity-100 mix-blend-normal isolate"
        style={{
          width: '114px',
          height: '114px',
          backgroundColor: '#F3EAD6',
          opacity: 1,
          mixBlendMode: 'normal',
          isolation: 'isolate',
        }}
      >
        {/* 100% Solid Opaque Backing Layer (#F3EAD6) */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            backgroundColor: '#F3EAD6',
            opacity: 1,
            mixBlendMode: 'normal',
          }}
        />

        {/* Parchment Aging Radial Gradient layered above solid underlay */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle at center, #FAF5E8 40%, #E2D6C1 100%)',
            opacity: 0.95,
          }}
        />

        {/* Inner decorative engraved border ring */}
        <div className="absolute inset-1 rounded-full border-[1.2px] border-[#1B1816]/35 pointer-events-none z-[1]" />

        {/* SVG Dial with Solid Disk, 12 Hour Markers, and Progress Arc */}
        <svg
          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none z-[2]"
          viewBox="0 0 140 140"
        >
          {/* Solid Opaque Dial Disk (Prevents any etching background bleed) */}
          <circle
            cx="70"
            cy="70"
            r="66"
            fill="#F3EAD6"
          />

          {/* 12 Sharp Hour Markers (Clean Mechanical Pocket Watch Face) */}
          {Array.from({ length: 12 }).map((_, i) => {
            return (
              <line
                key={i}
                x1="70"
                y1="9"
                x2="70"
                y2="16"
                stroke="#1B1816"
                strokeWidth="2.4"
                strokeLinecap="round"
                transform={`rotate(${i * 30} 70 70)`}
              />
            );
          })}

          {/* Track Background */}
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#CFC2AC"
            strokeWidth="5.5"
          />

          {/* Inner subtle dashed guide ring */}
          <circle
            cx="70"
            cy="70"
            r="42"
            fill="none"
            stroke="#1B1816"
            strokeOpacity="0.18"
            strokeWidth="0.9"
            strokeDasharray="2.5 2.5"
          />

          {/* Active Progress Arc */}
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#C8202B"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>

        {/* Nút ↺ gắn về vị trí gốc - Hiện ngay ở góc trên phải mặt đồng hồ khi isMoved === true */}
        {isMoved && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleResetPosition}
            title="Khôi phục vị trí gốc (hoặc nhấp đúp vào đồng hồ)"
            className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#FAF6EE] hover:bg-[#C8202B] text-[#1B1816] hover:text-white border-[1.5px] border-[#1B1816] shadow-[1.5px_1.5px_0px_#1B1816] flex items-center justify-center transition-colors z-40 cursor-pointer animate-in fade-in zoom-in duration-150"
          >
            <span className="text-xs font-black leading-none">↺</span>
          </button>
        )}

        {/* Pill ● LIVE ở nửa trên (đỏ khi chạy, xám khi dừng — không dùng nhãn cam PAUSED) */}
        <div
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[8.5px] font-mono font-black tracking-wider z-10 border border-[#1B1816] shadow-[1px_1px_0px_#1B1816] pointer-events-none ${
            isRunning ? 'bg-[#C8202B] text-white' : 'bg-[#6E665E] text-white'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 bg-white rounded-full ${
              isRunning ? 'animate-pulse' : ''
            }`}
          />
          <span>LIVE</span>
        </div>

        {/* Giữa: số thời gian dạng -07:01- mono đậm */}
        <span
          className="font-mono text-[14px] leading-none font-black tracking-tight text-[#1B1816] my-1 z-10 tabular-nums drop-shadow-[0_1px_0_rgba(255,255,255,0.7)] pointer-events-none whitespace-nowrap"
        >
          -{formatMMSS(elapsedSeconds)}-
        </span>

        {/* Dưới: Còn 37:59 chữ serif nghiêng nhỏ */}
        <span className="text-[9px] italic font-serif font-bold text-[#2C251E] border-t border-[#1B1816]/20 pt-0.5 px-1 z-10 tabular-nums pointer-events-none">
          Còn {formatMMSS(remainingSeconds)}
        </span>
      </div>

      {/* CLICK-TO-REVEAL DUAL CONTROL BUTTONS (DEFAULT HIDDEN, EXPANDS ON CLICK) */}
      <div
        className={`flex items-center gap-1.5 mt-2 transition-all duration-200 opacity-100 mix-blend-normal isolate ${
          showControls
            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
            : 'opacity-0 -translate-y-2 scale-95 pointer-events-none h-0 overflow-hidden mt-0'
        }`}
      >
        {/* Button 1: Pause / Resume */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePause(pageId);
          }}
          className={`text-[11px] font-black px-2.5 py-1 rounded-full border-[1.5px] border-[#1A1917] shadow-[1.5px_1.5px_0px_#1A1917] transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${
            isRunning
              ? 'bg-[#FAF5E8] hover:bg-[#E2D6C1] text-[#1A1917]'
              : 'bg-[#D97706] hover:bg-[#B45309] text-white'
          }`}
        >
          <span>{isRunning ? '⏸ Dừng' : '▶ Tiếp'}</span>
        </button>

        {/* Button 2: End & Save Session */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            endAndSaveSession();
            setShowControls(false);
          }}
          className="bg-[#1A1917] hover:bg-[#A61920] text-white text-[11px] font-black px-2.5 py-1 rounded-full border-[1.5px] border-[#1A1917] shadow-[1.5px_1.5px_0px_#1A1917] transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <span>⊘ Kết thúc</span>
        </button>
      </div>
    </div>
  );
});

// Aliases for unified importing across the application
export const DraggablePageTimer = BoundedBannerTimer;
