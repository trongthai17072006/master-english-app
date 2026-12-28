import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, Square, Sparkles, Target, Info, Check } from 'lucide-react';
import { useAnalytics, useFocusTimer } from '../../context/AnalyticsContext';
import { VINTAGE_EDITORIAL_ASSETS } from '../VintageNewspaperIllustrations';

interface RealtimeFocusClockProps {
  onSessionEnded?: () => void;
}

export const RealtimeFocusClock: React.FC<RealtimeFocusClockProps> = React.memo(({ onSessionEnded }) => {
  const {
    completedSessions,
    lastCompletedSession,
  } = useAnalytics();

  const {
    activeSession,
    elapsedSeconds: liveSeconds,
    remainingSeconds,
    targetMinutes,
    setTargetMinutes,
    isSessionActive,
    isSessionPaused,
    startSession,
    pauseSession,
    resumeSession,
    endAndSaveSession,
  } = useFocusTimer();

  const latestCompleted = lastCompletedSession || completedSessions[0] || null;

  const [showTooltip, setShowTooltip] = useState<boolean>(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<boolean>(false);
  const autoEndedRef = useRef<string | null>(null);

  const targetSecondsTotal = Math.max(60, targetMinutes * 60);
  const progressPercent = Math.min(
    100,
    Math.round((liveSeconds / Math.max(1, targetSecondsTotal)) * 100)
  );

  // Auto-complete session when countdown timer genuinely reaches 0s
  useEffect(() => {
    if (
      activeSession &&
      isSessionActive &&
      liveSeconds >= targetSecondsTotal &&
      targetSecondsTotal > 0 &&
      autoEndedRef.current !== activeSession.id
    ) {
      autoEndedRef.current = activeSession.id;
      const completed = endAndSaveSession();
      if (completed) {
        setSaveSuccessNotice(true);
        setTimeout(() => setSaveSuccessNotice(false), 3600);
        onSessionEnded?.();
      }
    }
  }, [activeSession, isSessionActive, liveSeconds, targetSecondsTotal, endAndSaveSession, onSessionEnded]);

  // Format duration MMm SSs
  const formatDurationLabel = (sec: number) => {
    const safe = Math.max(0, Math.floor(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };

  // Circumference for r = 90
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  const handleEndAndSave = () => {
    const completed = endAndSaveSession();
    if (completed) {
      setSaveSuccessNotice(true);
      setTimeout(() => setSaveSuccessNotice(false), 3600);
      onSessionEnded?.();
    }
  };

  return (
    <div className="relative w-full pt-2">
      {/* Vintage Iron Paperclip Decoration at Top-Left Corner */}
      <div
        className="pointer-events-none select-none absolute -top-2.5 left-4 z-30 -rotate-12 drop-shadow-[2px_4px_4px_rgba(0,0,0,0.55)]"
        aria-hidden="true"
      >
        <svg width="28" height="54" viewBox="0 0 28 54" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M19 14V39C19 44.5228 14.5228 49 9 49C3.47715 49 -1 44.5228 -1 39V11C-1 6.58172 2.58172 3 7 3C11.4183 3 15 6.58172 15 11V37C15 39.7614 12.7614 42 10 42C7.23858 42 5 39.7614 5 37V15"
            transform="translate(5, 0)"
            stroke="#3B3530"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M19 14V39C19 44.5228 14.5228 49 9 49C3.47715 49 -1 44.5228 -1 39V11C-1 6.58172 2.58172 3 7 3C11.4183 3 15 6.58172 15 11V37C15 39.7614 12.7614 42 10 42C7.23858 42 5 39.7614 5 37V15"
            transform="translate(5, 0)"
            stroke="#9E9589"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div
        className="w-full rounded-none p-4 sm:p-5 text-[#1C1917] border border-[#1C1917] relative overflow-hidden bg-[#F4EFE6]"
      >
        {/* Header bar with Crimson Red Editorial Marker */}
        <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-[#1C1917] relative z-10">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#1C1917]">
              <span className="text-[#991B1B] mr-1">*</span>
              <span>REAL-TIME FOCUS CLOCK</span>
            </div>
            {isSessionActive && (
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#F4EFE6] bg-[#1C1917] px-2 py-0.5 rounded-none border border-[#1C1917]">
                <span className="inline-block w-1.5 h-1.5 bg-[#991B1B]" />
                LIVE
              </span>
            )}
            {isSessionPaused && (
              <span className="text-[10px] font-bold text-[#1C1917] bg-[#EAE2D1] border border-[#1C1917] px-2 py-0.5 rounded-none">
                TẠM DỪNG
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowTooltip(!showTooltip)}
            aria-label="Giải thích cơ chế đồng hồ"
            className="w-6 h-6 rounded-none border border-[#1C1917] bg-[#EAE2D1] text-[#1C1917] hover:bg-[#991B1B] hover:text-[#F4EFE6] transition-colors duration-150 ease-out active:scale-[0.98] flex items-center justify-center cursor-pointer"
            title="Giải thích cơ chế đồng hồ đếm xuôi & đếm ngược đồng bộ"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>

      {/* Interactive Tooltip */}
      <AnimatePresence>
        {showTooltip && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="mb-3 p-3 rounded-none bg-[#EAE2D1] border border-[#1C1917] text-xs text-[#1C1917] leading-relaxed relative z-20"
          >
            <div className="font-bold text-[#991B1B] flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Đồng bộ 100% với Đồng hồ Trang Chủ:</span>
            </div>
            Hiển thị song song <strong>Thời gian đã tập trung (đếm xuôi)</strong> và{' '}
            <strong>Thời gian còn lại của phiên (đếm ngược)</strong> theo mục tiêu {targetMinutes} phút.
          </motion.div>
        )}
      </AnimatePresence>

      {/* Circular SVG Clock */}
      <div className="relative flex flex-col items-center justify-center my-1">
        <div className="relative w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 220 220">
            {/* Outer delicate dotted tick track */}
            <circle
              cx="110"
              cy="110"
              r="102"
              fill="none"
              stroke="#796B59"
              strokeWidth="1.5"
              strokeDasharray="2 5"
            />

            {/* Main circular track */}
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="#F1E7D3"
              stroke="#DCC9A8"
              strokeWidth="12"
            />

            {/* Progress arc */}
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#C92532"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-colors duration-500 ease-out"
            />

            {/* Inner subtle ring */}
            <circle
              cx="110"
              cy="110"
              r="76"
              fill="none"
              stroke="#493B2D"
              strokeWidth="0.8"
              strokeOpacity="0.4"
            />
          </svg>

          {/* Center Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
            <span className="font-oswald text-[10px] font-bold uppercase tracking-wider text-[#51483D] mb-0.5">
              {isSessionActive
                ? 'THỜI GIAN ĐÃ TẬP TRUNG'
                : isSessionPaused
                  ? 'ĐÃ TẬP TRUNG (TẠM DỪNG)'
                  : latestCompleted
                    ? 'PHIÊN GẦN NHẤT'
                    : 'PHIÊN GẦN NHẤT'}
            </span>

            <div className="font-mono text-xl sm:text-2xl font-black tracking-tight tabular-nums text-[#C92532]">
              {formatDurationLabel(liveSeconds)} ({progressPercent}%)
            </div>

            <div className="mt-1 text-[11px] font-semibold text-[#51483D]">
              Còn lại:{' '}
              <span className="font-mono font-bold text-[#181614]">
                {formatDurationLabel(remainingSeconds)}
              </span>
            </div>
            <div className="text-[10.5px] text-[#51483D]">
              Mục tiêu phiên:{' '}
              <span className="font-mono font-bold text-[#C92532]">{targetMinutes}m</span>
            </div>
          </div>
        </div>

        {/* Dual Synchronized Metrics Strip (Elapsed vs Remaining) */}
        <div className="mt-2.5 grid grid-cols-2 divide-x divide-[#1C1917] border border-[#1C1917] bg-[#EAE2D1] w-full rounded-none">
          <div className="px-2.5 py-2 text-center">
            <span className="block text-[9.5px] font-semibold uppercase tracking-widest text-[#991B1B]">
              THỜI GIAN ĐÃ TẬP TRUNG
            </span>
            <span className="font-mono text-xs sm:text-sm font-black text-[#1C1917] tabular-nums">
              {formatDurationLabel(liveSeconds)} ({progressPercent}%)
            </span>
          </div>
          <div className="px-2.5 py-2 text-center">
            <span className="block text-[9.5px] font-semibold uppercase tracking-widest text-[#57534E]">
              THỜI GIAN CÒN LẠI CỦA PHIÊN
            </span>
            <span className="font-mono text-xs sm:text-sm font-black text-[#1C1917] tabular-nums">
              {formatDurationLabel(remainingSeconds)}
            </span>
          </div>
        </div>

        {/* Mascot Status Row beneath the ring */}
        <div className="mt-3 flex items-center gap-3 w-full p-2.5 rounded-none bg-[#EAE2D1] border border-[#1C1917]">
          <div className="relative w-14 h-14 aspect-square border border-[#1C1917] bg-[#F4EFE6] overflow-hidden shrink-0 rounded-none">
            <img
              src={
                isSessionActive
                  ? VINTAGE_EDITORIAL_ASSETS.mascot.writingQuill
                  : VINTAGE_EDITORIAL_ASSETS.mascot.glassesBook
              }
              alt="Scholar Cat Focus Companion"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover scale-[1.12] object-center block"
            />
          </div>

          <div className="min-w-0 text-left">
            <p className="text-xs font-bold text-[#1C1917] leading-snug">
              {isSessionActive
                ? `Đang đếm xuôi: ${formatDurationLabel(liveSeconds)} • Còn lại ${formatDurationLabel(remainingSeconds)}`
                : 'Đồng bộ thời gian thực với Trang Chủ'}
            </p>
            <p className="font-serif italic font-bold text-xs sm:text-sm text-[#991B1B] mt-0.5">
              “Học hôm nay, vững tương lai.”
            </p>
          </div>
        </div>
      </div>

      {/* Target session selector pills */}
      <div className="mt-3 pt-2.5 border-t border-dotted border-[#1C1917]/50">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest mb-2 text-[#1C1917]">
          <span className="text-[#991B1B]">*</span>
          <span>MỤC TIÊU PHIÊN:</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[15, 25, 45, 60].map(mins => {
            const isSelected = targetMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => setTargetMinutes(mins)}
                className={`font-mono py-1.5 px-2 rounded-none text-xs font-bold border border-[#1C1917] cursor-pointer active:scale-[0.98] transition-colors duration-150 ease-out ${
                  isSelected
                    ? 'bg-[#991B1B] text-[#F4EFE6]'
                    : 'bg-[#EAE2D1] text-[#1C1917] hover:bg-[#DDD3BE]'
                }`}
              >
                {mins}m
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Control Button */}
      <div className="mt-3 space-y-2">
        {!activeSession ? (
          <button
            type="button"
            onClick={() => startSession('Academic Focus', targetMinutes)}
            className="w-full py-2.5 px-4 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] font-semibold uppercase tracking-widest text-xs transition-colors duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-[#F4EFE6] shrink-0" />
            <span>BẮT ĐẦU PHIÊN HỌC MỚI</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {isSessionActive ? (
              <button
                type="button"
                onClick={pauseSession}
                className="py-2.5 px-3 rounded-none bg-[#1C1917] hover:bg-[#2E2924] text-[#F4EFE6] border border-[#1C1917] font-semibold uppercase tracking-wider text-xs transition-colors duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5 fill-[#F4EFE6] shrink-0" />
                <span>TẠM DỪNG</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={resumeSession}
                className="py-2.5 px-3 rounded-none bg-[#1C1917] hover:bg-[#2E2924] text-[#F4EFE6] border border-[#1C1917] font-semibold uppercase tracking-wider text-xs transition-colors duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-[#F4EFE6] shrink-0" />
                <span>TIẾP TỤC</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleEndAndSave}
              className="py-2.5 px-3 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] font-semibold uppercase tracking-wider text-xs transition-colors duration-150 ease-out active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-[#F4EFE6] shrink-0" />
              <span>KẾT THÚC &amp; LƯU</span>
            </button>
          </div>
        )}

        {/* Save confirmation */}
        <AnimatePresence>
          {saveSuccessNotice && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="p-2.5 rounded-none bg-[#EAE2D1] border border-[#1C1917] text-[11px] font-bold text-[#1C1917] flex items-center justify-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 text-[#991B1B]" />
              <span>Đã lưu phiên học thực tế vào hệ thống!</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
    </div>
  );
});
