import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Clock,
  BookOpen,
  RotateCcw,
  Award,
  X,
  ArrowRight,
  BarChart3
} from 'lucide-react';
import { SessionRecord } from '../services/learningStorage';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import {
  EditorialQuillInkwell,
  ParchmentCornerFiligree,
  VintageCompletionStamp
} from './EditorialAccents';

interface SessionSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: SessionRecord | null;
  targetWordsPerSession?: number;
  onViewAnalytics?: () => void;
}

export const SessionSummaryModal: React.FC<SessionSummaryModalProps> = ({
  isOpen,
  onClose,
  session,
  targetWordsPerSession = 15,
  onViewAnalytics
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (!isOpen || !session) return null;

  const durationMin = Math.floor(session.durationSeconds / 60);
  const durationSec = session.durationSeconds % 60;
  const formattedDuration =
    durationMin > 0 ? `${durationMin}p ${durationSec}s` : `${durationSec} giây`;

  const startTimeStr = new Date(session.startTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });
  const endTimeStr = new Date(session.endTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  const newWordsCount = session.wordsMastered.length;
  const reviewedCount = session.wordsReviewed.length;
  const isGoalMet = newWordsCount >= targetWordsPerSession;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1C1917]/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { scale: 0.96, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.96, opacity: 0, y: 8 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] rounded-xl bg-[#F4EBDA] border border-[#3B2F22] shadow-[0_22px_54px_rgba(24,18,12,0.48)] overflow-hidden text-[#1C1917]"
      >
        {/* Dark Charcoal Top Bar */}
        <div className="bg-[#1C1917] text-[#F4EBDA] px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.18em]">
            <span className="inline-block w-2.5 h-2.5 bg-[#9E2422] rounded-[1px]" />
            <span>TỔNG KẾT PHIÊN HỌC</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tổng kết phiên học"
            className="p-1 text-[#D8CBB6] hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Double-Bordered Parchment Body */}
        <div className="p-2.5 sm:p-3.5 bg-gradient-to-br from-[#F7EEDD] via-[#F2E6CF] to-[#EBDAC0]">
          <div className="relative rounded-lg border border-[#C6B392] bg-[#FAF4E6]/92 px-5 py-6 sm:px-7 sm:py-7 space-y-6 overflow-hidden">
            {/* Corner Filigrees */}
            <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 left-1.5" />
            <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute top-1.5 right-1.5 rotate-90" />
            <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 left-1.5 -rotate-90" />
            <ParchmentCornerFiligree className="w-5 h-5 text-[#A99575] absolute bottom-1.5 right-1.5 rotate-180" />

            {/* Subtle Sepia Quill Accent on Right */}
            <div className="hidden sm:block absolute -right-2 top-8 w-24 h-30 opacity-30 pointer-events-none">
              <EditorialQuillInkwell className="w-full h-full" />
            </div>

            {/* Centerpiece Mascot Portrait Frame + Animated Crimson Completion Stamp */}
            <div className="relative flex flex-col items-center text-center space-y-3">
              <motion.div
                initial={prefersReducedMotion ? { opacity: 1 } : { scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="relative"
              >
                {/* Double-Bordered Vintage Portrait Frame */}
                <div className="p-1.5 rounded-lg border border-[#B9A483] bg-[#F5EBDA] shadow-[0_6px_18px_rgba(72,54,34,0.14)]">
                  <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-md border border-[#C9B89A] overflow-hidden bg-[#FAF4E6]">
                    <img
                      src={VINTAGE_EDITORIAL_ASSETS.mascot.graduationCap}
                      alt="Linh vật MASTER English"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover scale-[1.12] mix-blend-multiply select-none"
                    />
                  </div>
                </div>

                {/* Animated Vintage Completion Ink Stamp */}
                <VintageCompletionStamp
                  label={isGoalMet ? 'XUẤT BẢN' : 'ĐÃ HOÀN TẤT'}
                  sublabel="MASTER ENGLISH"
                  className="absolute -bottom-3 -right-7 sm:-right-10"
                />
              </motion.div>

              <div className="pt-2 space-y-1">
                <h3 className="font-serif font-black text-2xl sm:text-[26px] text-[#1C1917] tracking-tight leading-tight">
                  Phiên Học Đã Hoàn Tất
                </h3>
                <p className="font-serif italic text-xs text-[#6B5B47]">
                  — {startTimeStr} – {endTimeStr} • {isGoalMet ? 'Đạt mục tiêu phiên' : `Mục tiêu ${targetWordsPerSession} từ`} —
                </p>
              </div>
            </div>

            {/* 4 Compact Editorial Stat Tiles */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#D4C3A3] bg-[#F6EEDC] px-4 py-3 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1.5 text-[#6B5B47]">
                  <Clock className="w-3.5 h-3.5 text-[#9E2422]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    Thời gian học
                  </span>
                </div>
                <div className="font-serif font-black text-xl sm:text-2xl text-[#1C1917] tabular-nums">
                  {formattedDuration}
                </div>
              </div>

              <div className="rounded-lg border border-[#D4C3A3] bg-[#F6EEDC] px-4 py-3 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1.5 text-[#6B5B47]">
                  <BookOpen className="w-3.5 h-3.5 text-[#2E5A36]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    Số từ mới
                  </span>
                </div>
                <div className="font-serif font-black text-xl sm:text-2xl text-[#2E5A36] tabular-nums">
                  +{newWordsCount}
                </div>
              </div>

              <div className="rounded-lg border border-[#D4C3A3] bg-[#F6EEDC] px-4 py-3 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1.5 text-[#6B5B47]">
                  <RotateCcw className="w-3.5 h-3.5 text-[#A67C37]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    Lượt ôn tập
                  </span>
                </div>
                <div className="font-serif font-black text-xl sm:text-2xl text-[#1C1917] tabular-nums">
                  {reviewedCount}
                </div>
              </div>

              <div className="rounded-lg border border-[#D4C3A3] bg-[#F6EEDC] px-4 py-3 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1.5 text-[#6B5B47]">
                  <Award className="w-3.5 h-3.5 text-[#9E2422]" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider">
                    Kết quả Quiz
                  </span>
                </div>
                <div className="font-serif font-black text-xl sm:text-2xl text-[#9E2422] tabular-nums">
                  {session.quizQuestionsCorrect}/{session.quizQuestionsAnswered}
                </div>
              </div>
            </div>

            {/* Bottom Actions Only */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              {onViewAnalytics && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewAnalytics();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-[#B9A483] bg-[#FAF4E6] hover:bg-[#EFE2C8] text-[#1C1917] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#9E2422]" />
                  <span>Xem báo cáo</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#9E2422] hover:bg-[#821C1A] text-[#FAF4E6] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-[0_3px_10px_rgba(122,24,22,0.22)] transition-colors cursor-pointer"
              >
                <span>Đóng phiên học</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

