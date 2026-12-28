import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import {
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_OPTION_HOVER,
  EDITORIAL_OPTION_TAP
} from '../utils/motionEngine';
import {
  Trash2, RotateCcw, CheckCircle2,
  XCircle, ArrowLeft, ArrowRight, AlertTriangle, Volume2
} from 'lucide-react';
import { triggerMiniBurst, triggerCompletionFireworks } from '../utils/celebration';
import { MistakeRecord, getMistakes, removeMistake, clearAllMistakes, recordQuizAnswer, updateMistakeStatus } from '../utils/storage';
import { sounds, speakWord } from '../utils/soundAndSpeech';
import { useAnalytics } from '../context/AnalyticsContext';
import { VINTAGE_EDITORIAL_ASSETS, VintageEngravingFrame } from './VintageNewspaperIllustrations';
import { ENGRAVING_ASSETS, HorizonEngravingHeader } from '../constants/engravings';
import { logStudyActivity } from '../services/cloudSyncModules';

interface MistakeBankProps {
  onMistakeChange?: () => void;
  onBackToDashboard?: () => void;
}

function formatCleanErrataQuestion(rawQuestion: string): string {
  return String(rawQuestion || '')
    .replace(/^Điền giới từ\/cụm:\s*/i, '')
    .replace(/\[Collocation:.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatCleanErrataExplanation(rawExplanation: string): string {
  return String(rawExplanation || '')
    .replace(/^\[GHI NHỚ\]:\s*/i, '')
    .replace(/^Cụm Collocation chuẩn với\s+"[^"]*"(?:\s*\([^)]*\))?\s+là\s+/i, '')
    .replace(/^Cấu trúc:\s*/i, '')
    .replace(/\s*\(Nghĩa:[^)]+\)\)?\.?$/i, '')
    .replace(/\s*\(Nghĩa:[\s\S]*$/i, '')
    .trim();
}

export const MistakeBank: React.FC<MistakeBankProps> = ({ onMistakeChange, onBackToDashboard }) => {
  const { recordQuizEvent, recordMistakeCleared, refreshStorageState } = useAnalytics();
  const [mistakes, setMistakes] = useState<MistakeRecord[]>(getMistakes());
  const [isRetesting, setIsRetesting] = useState<boolean>(false);
  const [currentRetestIdx, setCurrentRetestIdx] = useState<number>(0);
  const [userRetestChoice, setUserRetestChoice] = useState<string | null>(null);
  const [isRetestAnswered, setIsRetestAnswered] = useState<boolean>(false);
  const [retestScore, setRetestScore] = useState<number>(0);
  const [retestFinished, setRetestFinished] = useState<boolean>(false);

  const pageWrapperRef = useRef<HTMLDivElement>(null);

  const [visibleCount, setVisibleCount] = useState<number>(24);

  const refreshList = React.useCallback(() => {
    const list = getMistakes();
    setMistakes(list);
    refreshStorageState();
    onMistakeChange?.();
  }, [refreshStorageState, onMistakeChange]);

  React.useEffect(() => {
    const onCloudSynced = () => {
      setMistakes(getMistakes());
    };
    window.addEventListener('master-english-cloud-synced', onCloudSynced);
    return () => window.removeEventListener('master-english-cloud-synced', onCloudSynced);
  }, []);

  const handleRemove = React.useCallback((id: string) => {
    removeMistake(id);
    void logStudyActivity({
      module: 'correction',
      action: 'correction_resolved',
      referenceId: id,
      durationSeconds: 20,
      metadata: { via: 'manual_resolve' }
    });
    refreshList();
  }, [refreshList]);

  const handleClearAll = React.useCallback(() => {
    const countBefore = mistakes.length;
    clearAllMistakes();
    if (countBefore > 0) {
      void logStudyActivity({
        module: 'correction',
        action: 'corrections_cleared_all',
        referenceId: `clear_all_${Date.now()}`,
        durationSeconds: Math.min(300, countBefore * 10),
        metadata: { resolvedCount: countBefore }
      });
    }
    refreshList();
  }, [mistakes.length, refreshList]);

  const startRetest = React.useCallback(() => {
    if (mistakes.length === 0) return;
    setCurrentRetestIdx(0);
    setUserRetestChoice(null);
    setIsRetestAnswered(false);
    setRetestScore(0);
    setRetestFinished(false);
    setIsRetesting(true);
  }, [mistakes.length]);

  const visibleMistakes = React.useMemo(() => {
    return mistakes.slice(0, visibleCount);
  }, [mistakes, visibleCount]);

  const currentMistake = mistakes[currentRetestIdx];

  const retestOptions = React.useMemo(() => {
    if (!currentMistake) return [];
    const correct = currentMistake.correctAnswer;
    const wrong = currentMistake.userAnswer;

    const pool = mistakes
      .filter(m => m.correctAnswer !== correct && m.correctAnswer !== wrong)
      .map(m => m.correctAnswer);

    const extras = [...new Set(pool)].slice(0, 2);
    while (extras.length < 2) {
      extras.push(extras.length === 0 ? 'in' : 'for');
    }

    const all = [correct, wrong, ...extras].slice(0, 4);
    return all.sort(() => 0.5 - Math.random());
  }, [currentMistake, mistakes]);

  const handleRetestSelect = (choice: string, origin?: HTMLElement | null) => {
    if (isRetestAnswered || !currentMistake) return;

    setUserRetestChoice(choice);
    setIsRetestAnswered(true);

    const isCorrect = choice === currentMistake.correctAnswer;
    recordQuizAnswer(isCorrect);
    recordQuizEvent(
      currentMistake.id,
      currentMistake.correctAnswer,
      isCorrect,
      'Ngân Hàng Lỗi Sai'
    );

    if (isCorrect) {
      sounds.playCorrect();
      setRetestScore(s => s + 1);
      removeMistake(currentMistake.id);
      recordMistakeCleared(currentMistake.id);
      void logStudyActivity({
        module: 'correction',
        action: 'correction_retest_resolved',
        referenceId: currentMistake.id,
        durationSeconds: 25,
        metadata: { sourceMode: currentMistake.sourceMode }
      });
      refreshStorageState();
      triggerMiniBurst(origin);
    } else {
      sounds.playWrong();
      updateMistakeStatus(currentMistake.id, 'reviewed');
    }
  };

  const handleRetestNext = () => {
    if (currentRetestIdx + 1 < mistakes.length) {
      setCurrentRetestIdx(i => i + 1);
      setUserRetestChoice(null);
      setIsRetestAnswered(false);
    } else {
      setRetestFinished(true);
      triggerCompletionFireworks();
      refreshList();
    }
  };

  if (isRetesting && retestFinished) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full min-w-0 space-y-5"
      >
        <div className="newspaper-card border-2 border-[#181614] p-8 sm:p-10 text-center shadow-[5px_5px_0px_#181614] space-y-4">
          <VintageEngravingFrame
            src={VINTAGE_EDITORIAL_ASSETS.mascot.graduationCap}
            alt="Conquered Mistakes"
            className="w-24 h-24 mx-auto"
          />
          <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#181614]">
            Hoàn Thành Phiên Hiệu Đính Bản In!
          </h2>
          <p className="text-sm text-[#51483D]">
            Bạn đã hiệu đính thành công <strong className="text-[#2E5A36] font-mono">{retestScore}</strong> bản in lỗi và tự động duyệt xuất bản khỏi bàn biên tập.
          </p>

          <div className="flex justify-center gap-3 pt-3">
            <button
              type="button"
              onClick={() => { setIsRetesting(false); setRetestFinished(false); }}
              className="px-6 py-2.5 btn-newspaper-red text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Về Bàn Biên Tập Bút Đỏ</span>
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (isRetesting && currentMistake) {
    return (
      <div className="w-full min-w-0 space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="newspaper-card border-2 border-[#181614] p-1.5 shadow-[5px_5px_0px_#181614]"
        >
          <div className="border border-[#493B2D] p-5 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b-2 border-[#181614] pb-3">
              <span className="font-mono text-xs font-bold text-[#F1E7D3] bg-[#C92532] px-3 py-1 border border-[#181614] uppercase tracking-wider shadow-[2px_2px_0px_#181614]">
                HIỆU ĐÍNH BẢN IN #{currentRetestIdx + 1}/{mistakes.length}
              </span>
              <button
                type="button"
                onClick={() => { setIsRetesting(false); refreshList(); }}
                className="font-mono text-xs font-bold uppercase text-[#C92532] hover:underline cursor-pointer"
              >
                Dừng làm bài
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg sm:text-2xl font-serif font-bold text-[#181614] leading-relaxed">
                {formatCleanErrataQuestion(currentMistake.question)}
              </h3>
              <p className="font-mono text-xs text-[#796B59] uppercase">
                NGUỒN BÀI THI: <span className="font-bold text-[#181614]">{currentMistake.sourceMode}</span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {retestOptions.map((opt, idx) => {
                const isSelected = userRetestChoice === opt;
                const isCorrect = opt === currentMistake.correctAnswer;
                const letter = ['A', 'B', 'C', 'D'][idx] || `${idx + 1}`;

                let style =
                  'border-[#181614] bg-[#E9DCC2] text-[#181614] hover:bg-[#DCC9A8] hover:border-[#C92532] shadow-[2px_2px_0px_#181614]';
                if (isRetestAnswered) {
                  if (isCorrect) {
                    style = 'border-[#2E5A36] bg-[#DCE6D5] text-[#2E5A36] font-bold shadow-[3px_3px_0px_#2E5A36]';
                  } else if (isSelected) {
                    style = 'border-[#C92532] bg-[#E8B7AC] text-[#991D27] font-bold shadow-[3px_3px_0px_#C92532]';
                  } else {
                    style = 'border-[#796B59]/50 bg-[#E9DCC2]/50 text-[#796B59] opacity-60';
                  }
                }

                return (
                  <motion.button
                    key={idx}
                    type="button"
                    data-motion-spring="true"
                    disabled={isRetestAnswered}
                    whileHover={!isRetestAnswered ? EDITORIAL_OPTION_HOVER : undefined}
                    whileTap={!isRetestAnswered ? EDITORIAL_OPTION_TAP : undefined}
                    animate={isRetestAnswered && isCorrect ? { scale: [1, 1.022, 1] } : undefined}
                    transition={EDITORIAL_SPRING_TACTILE}
                    onClick={(e) => handleRetestSelect(opt, e.currentTarget)}
                    className={`p-4 rounded-[2px] border-[1.5px] text-sm sm:text-base font-medium text-left transition-colors flex items-center justify-between cursor-pointer ${style}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 font-mono text-xs font-bold border border-[#181614] bg-[#F1E7D3] text-[#181614] flex items-center justify-center shrink-0">
                        {letter}
                      </span>
                      <span className="font-serif font-bold">{opt}</span>
                    </div>
                    {isRetestAnswered && (
                      <span>
                        {isCorrect && <CheckCircle2 className="w-5 h-5 text-[#2E5A36]" />}
                        {isSelected && !isCorrect && <XCircle className="w-5 h-5 text-[#C92532]" />}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>

            {isRetestAnswered && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 pt-4 border-t-2 border-[#181614]"
              >
                <div
                  className={`p-4 rounded-[2px] border-[1.5px] text-sm ${
                    userRetestChoice === currentMistake.correctAnswer
                      ? 'bg-[#DCE6D5] border-[#2E5A36] text-[#181614]'
                      : 'bg-[#E8B7AC] border-[#C92532] text-[#181614]'
                  }`}
                >
                  <div className="font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 mb-2">
                    {userRetestChoice === currentMistake.correctAnswer ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#2E5A36]" />
                        <span className="text-[#2E5A36]">TUYỆT ĐỈNH! ĐÃ XÓA THÀNH CÔNG CÂU NÀY KHỎI SỔ LỖI SAI!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-[#C92532]" />
                        <span className="text-[#991D27]">VẪN CHƯA ĐÚNG! HÃY GHI NHỚ KỸ LỜI GIẢI BÊN DƯỚI:</span>
                      </>
                    )}
                  </div>

                  <div className="text-xs sm:text-sm text-[#181614] bg-[#F1E7D3] p-3 border border-[#493B2D]">
                    <p>{formatCleanErrataExplanation(currentMistake.explanation)}</p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleRetestNext}
                    className="px-6 py-2.5 btn-newspaper-red text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <span>{currentRetestIdx + 1 === mistakes.length ? 'Xem Kết Quả' : 'Câu Lỗi Tiếp Theo'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div ref={pageWrapperRef} className="w-full min-w-0 space-y-4">
      {/* 1. HERO BANNER ("TRANG BÌA BÁO"): BÀN BIÊN TẬP BÚT ĐỎ — BẢN ĐÍNH CHÍNH */}
      <HorizonEngravingHeader
        engravingSrc={ENGRAVING_ASSETS.architecture.christRedeemer}
        engravingAlt="Christ the Redeemer 19th-Century Copperplate Engraving"
        figLabel="FIG. X — RED-PEN CORRIGENDA"
        imageWidthClass="w-full md:w-[48%] lg:w-[48%]"
        imageFitClass="w-full h-full object-cover object-center"
        timerPageId="ban_dinh_chinh"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="px-2.5 py-1 rounded-[2px] bg-[#F3EAD6] hover:bg-[#C8202B] border border-[#1B1816] text-[10.5px] font-mono font-bold text-[#1B1816] hover:text-[#F3EAD6] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Trang Nhất</span>
              </button>
            )}
            <span className="px-2.5 py-1 text-[10px] font-mono font-bold tracking-widest uppercase bg-[#1B1816] text-[#F3EAD6]">
              RED-PEN PROOFREADING DESK
            </span>
            <span className="px-2.5 py-1 text-[10px] font-mono font-bold tracking-widest uppercase bg-[#F3EAD6] text-[#C8202B] border border-[#C8202B]">
              {mistakes.length} lỗi hiện hành
            </span>
          </div>

          <div className="font-headline uppercase text-[#1B1816] leading-[0.98] tracking-[-0.01em] text-[clamp(34px,3.6vw,52px)]">
            <div>BÀN BIÊN TẬP BÚT ĐỎ —</div>
            <div className="text-[#C8202B] mt-0.5">BẢN ĐÍNH CHÍNH</div>
          </div>

          <p className="font-serif italic font-bold text-[14px] sm:text-[15px] text-[#51483D] pt-1">
            Rà soát và hiệu đính các câu làm sai.
          </p>

          {mistakes.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startRetest}
                className="px-4 py-2 bg-[#C8202B] hover:bg-[#9E1821] text-[#F3EAD6] text-xs font-oswald font-bold uppercase tracking-wider border border-[#1B1816] shadow-[2px_2px_0px_#1B1816] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>HIỆU ĐÍNH NGAY ({mistakes.length})</span>
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                title="Xóa toàn bộ bản đính chính"
                className="p-2 bg-[#F3EAD6] hover:bg-[#C8202B] text-[#1B1816] hover:text-[#F3EAD6] border border-[#1B1816] shadow-[2px_2px_0px_#1B1816] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </HorizonEngravingHeader>

      {/* List of Archival Correction Slips */}
      {mistakes.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="newspaper-card border-2 border-[#181614] p-10 text-center shadow-[4px_4px_0px_#181614] space-y-3"
        >
          <VintageEngravingFrame
            src={VINTAGE_EDITORIAL_ASSETS.mascot.sleepingBook}
            alt="Cat sleeping peacefully on book"
            className="w-28 h-28 mx-auto"
          />
          <h3 className="text-xl font-serif font-black text-[#181614]">
            Chưa có lỗi sai tồn đọng.
          </h3>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {visibleMistakes.map((record, index) => (
            <motion.div
              key={record.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index, 8) * 0.02 }}
              className="newspaper-card border-[1.5px] border-[#181614] hover:border-[#C92532] p-5 shadow-[3px_3px_0px_#181614] transition-colors space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#493B2D] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 bg-[#181614] text-[#F1E7D3]">
                      ERRATA #{index + 1}
                    </span>
                    <span className="font-mono text-[10px] font-bold uppercase text-[#F1E7D3] bg-[#C92532] px-2.5 py-0.5 border border-[#181614]">
                      {record.sourceMode}
                    </span>
                  </div>
                  <h4 className="font-serif font-bold text-[#181614] text-base sm:text-lg mt-2 leading-snug">
                    {formatCleanErrataQuestion(record.question)}
                  </h4>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(record.id)}
                  className="bg-[#E9DCC2] border border-[#493B2D] text-[#51483D] hover:text-[#F1E7D3] hover:bg-[#C92532] p-1.5 transition-colors cursor-pointer shrink-0"
                  title="Xóa khỏi sổ lỗi"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* 2-Column Comparison: Wrong vs Correct */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="p-3.5 bg-[#E8B7AC]/65 border-[1.5px] border-[#C92532] text-[#991D27] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#C92532] shrink-0 mt-1" />
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase block text-[#991D27]">
                      Lỗi bản in:
                    </span>
                    <span className="text-[20px] sm:text-[22px] font-serif font-bold line-through leading-snug block mt-0.5">
                      {record.userAnswer}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-[#DCE6D5] border-[1.5px] border-[#2E5A36] text-[#2E5A36] flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2E5A36] shrink-0 mt-1" />
                    <div>
                      <span className="font-mono text-[11px] font-bold uppercase block text-[#2E5A36]">
                        Đáp án chuẩn:
                      </span>
                      <span className="text-[20px] sm:text-[22px] font-serif font-bold leading-snug block mt-0.5">
                        {record.correctAnswer}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakWord(record.correctAnswer)}
                    className="p-1.5 bg-[#F1E7D3] border border-[#181614] text-[#2E5A36] hover:bg-[#181614] hover:text-[#F1E7D3] transition-colors cursor-pointer shrink-0"
                    title="Nghe phát âm đáp án chuẩn"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {record.explanation && formatCleanErrataExplanation(record.explanation) && (
                <div className="p-3 bg-[#E9DCC2] border-l-3 border-[#C92532] text-xs sm:text-sm text-[#181614] leading-relaxed">
                  {formatCleanErrataExplanation(record.explanation)}
                </div>
              )}
            </motion.div>
          ))}

          {visibleCount < mistakes.length && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className="px-6 py-2.5 bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border-2 border-[#181614] shadow-[2px_2px_0px_#181614] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Tải thêm lỗi sai ({mistakes.length - visibleCount} còn lại)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
