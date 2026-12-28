import React, { useEffect } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_BUTTON_HOVER,
  EDITORIAL_BUTTON_TAP
} from '../utils/motionEngine';

export interface MilestoneDispatchModalProps {
  isOpen: boolean;
  dayNumber: number;
  newLevel: number;
  streak: number;
  onNextDay: (nextDay: number) => void;
  onClose: () => void;
}

const EDITORIAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const MilestoneDispatchModal: React.FC<MilestoneDispatchModalProps> = ({
  isOpen,
  dayNumber,
  newLevel,
  streak,
  onNextDay,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const safeDay = Math.max(1, Math.min(60, Math.floor(Number(dayNumber) || 1)));
  const safeLevel = Math.max(1, Math.floor(Number(newLevel) || 1));
  const safeStreak = Math.max(0, Math.floor(Number(streak) || 0));
  const hasNextDay = safeDay < 60;
  const nextDay = Math.min(60, safeDay + 1);
  const paddedDay = String(safeDay).padStart(2, '0');
  const paddedNextDay = String(nextDay).padStart(2, '0');

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="milestone-dispatch-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1A1A]/80"
            role="dialog"
            aria-modal="true"
            aria-labelledby="milestone-dispatch-title"
          >
            {/* Outer slide-up wrapper (0ms decisive entry) */}
            <motion.div
              key={`milestone-dispatch-entry-${safeDay}-${safeLevel}`}
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[448px]"
            >
              {/* Inner impact frame: 1-beat 1.5px tactile thump synced with rubber stamp slam (160ms) */}
              <motion.div
                initial={{ x: 0, y: 0 }}
                animate={{
                  x: [0, -1.5, 1.5, 0],
                  y: [0, 1.5, -1, 0]
                }}
                transition={{
                  delay: 0.19,
                  duration: 0.16,
                  times: [0, 0.35, 0.7, 1],
                  ease: 'easeOut'
                }}
                className="relative w-full rounded-none bg-[#F4EFE6] text-[#1A1A1A] border border-[#1A1A1A] shadow-[3px_3px_0px_#1A1A1A] overflow-hidden select-none"
              >
                {/* Newsroom Black Masthead Top Bar (matches Login Modal 100%) */}
                <div className="bg-[#1A1A1A] text-[#F4EFE6] px-4 sm:px-5 py-2.5 border-b border-[#1A1A1A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] min-w-0">
                    <span
                      className="inline-block w-2 h-2 bg-[#A61C1C] border border-[#F4EFE6]/30 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">MASTER ENGLISH • DAILY DISPATCH</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng thông báo"
                    className="w-7 h-7 -mr-1.5 flex items-center justify-center font-mono text-lg leading-none text-[#F4EFE6]/80 hover:text-[#F4EFE6] hover:bg-white/10 rounded-none transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F4EFE6]"
                  >
                    ×
                  </button>
                </div>

                {/* Minimalist Broadsheet Dispatch Body */}
                <div className="relative px-6 py-7 sm:px-8 sm:py-8 text-center">
                  {/* Double-Ring Crimson Rubber Stamp ("VERIFIED • LV.{level}") — slams at 160ms */}
                  <motion.div
                    initial={{ scale: 2.2, opacity: 0, rotate: -18 }}
                    animate={{ scale: 1, opacity: 0.92, rotate: -12 }}
                    transition={{
                      delay: 0.16,
                      type: 'spring',
                      stiffness: 430,
                      damping: 22,
                      mass: 0.72
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 right-4 sm:top-5 sm:right-5 z-10 w-[76px] h-[76px] rounded-full border-2 border-[#A61C1C] p-[3px] flex items-center justify-center bg-[#F4EFE6]/65"
                  >
                    <div className="w-full h-full rounded-full border border-[#A61C1C] flex flex-col items-center justify-center leading-none px-1">
                      <span className="font-mono text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-[#A61C1C]">
                        VERIFIED
                      </span>
                      <span className="w-7 h-px bg-[#A61C1C]/75 my-1" />
                      <span
                        translate="no"
                        className="notranslate font-mono text-[10px] font-black uppercase tracking-[0.1em] text-[#A61C1C] tabular-nums"
                      >
                        {`LV.${safeLevel}`}
                      </span>
                    </div>
                  </motion.div>

                  {/* Issue Kicker: KỲ #{day} / 60 */}
                  <div className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#A61C1C] tabular-nums">
                    {`KỲ #${paddedDay} / 60`}
                  </div>

                  <div
                    className="w-10 h-px bg-[#A61C1C] mx-auto mt-2.5 mb-4"
                    aria-hidden="true"
                  />

                  {/* Main Serif Headline with Mechanical Sliding Level Numeral (220ms) */}
                  <div className="space-y-1.5 pr-6 sm:pr-0">
                    <h2
                      id="milestone-dispatch-title"
                      translate="no"
                      className="notranslate font-serif font-bold text-3xl sm:text-[34px] text-[#1A1A1A] tracking-tight leading-[1.15] flex items-baseline justify-center gap-2"
                    >
                      <span>Lên cấp Level</span>
                      <span className="inline-flex overflow-hidden align-baseline">
                        <motion.span
                          key={`level-num-${safeLevel}`}
                          initial={{ y: '110%', opacity: 0 }}
                          animate={{ y: '0%', opacity: 1 }}
                          transition={{
                            delay: 0.22,
                            duration: 0.26,
                            ease: EDITORIAL_EASE
                          }}
                          className="inline-block text-[#A61C1C] tabular-nums"
                        >
                          {safeLevel}
                        </motion.span>
                      </span>
                    </h2>
                    <p className="font-serif italic text-sm text-[#51483D]">
                      Hoàn tất nhiệm vụ hôm nay
                    </p>
                  </div>

                  {/* 2-Column Ledger Row divided by 1px Ink Line */}
                  <div className="mt-6 border border-[#1A1A1A] bg-[#EFE8DA] grid grid-cols-2 divide-x divide-[#1A1A1A]">
                    <div className="py-3 px-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A] tabular-nums whitespace-nowrap">
                      NHIỆM VỤ: 4/4
                    </div>
                    <div className="py-3 px-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A] tabular-nums whitespace-nowrap">
                      {`CHUỖI: ${safeStreak} NGÀY`}
                    </div>
                  </div>

                  {/* Two Sharp Square Editorial Buttons */}
                  <div className="mt-6 flex flex-col sm:flex-row items-stretch gap-2.5">
                    {hasNextDay && (
                      <motion.button
                        type="button"
                        data-motion-spring="true"
                        whileHover={EDITORIAL_BUTTON_HOVER}
                        whileTap={EDITORIAL_BUTTON_TAP}
                        transition={EDITORIAL_SPRING_TACTILE}
                        onClick={() => onNextDay(nextDay)}
                        className="flex-1 py-2.5 px-4 rounded-none bg-[#A61C1C] hover:bg-[#8E1616] text-[#F4EFE6] border border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] font-mono text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]"
                      >
                        {`SANG KỲ #${paddedNextDay} →`}
                      </motion.button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className={`${
                        hasNextDay ? '' : 'flex-1'
                      } py-2.5 px-5 rounded-none bg-[#F4EFE6] hover:bg-[#E7DEC9] text-[#1A1A1A] border border-[#1A1A1A] font-mono text-xs font-bold uppercase tracking-[0.14em] flex items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A1A]`}
                    >
                      ĐÓNG
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
