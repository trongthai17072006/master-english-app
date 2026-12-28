import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, CheckCircle2, XCircle, ArrowRight, PenTool, Zap, RotateCcw, Loader2 } from 'lucide-react';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_BUTTON_HOVER,
  EDITORIAL_BUTTON_TAP,
  EDITORIAL_OPTION_HOVER,
  EDITORIAL_OPTION_TAP
} from '../utils/motionEngine';

interface CoverGuestTrialProps {
  onStartFullApp: (mode?: string) => void;
}

interface TrialQuizItem {
  id: string;
  sentence: string;
  options: string[];
  correct: string;
  bandTag: string;
  explanationVi: string;
}

const GUEST_TRIAL_QUIZ: TrialQuizItem[] = [
  {
    id: 'q1',
    sentence: 'Quiet library spaces are highly ______ to deep academic concentration.',
    options: ['conducive', 'addicted', 'vulnerable', 'prone'],
    correct: 'conducive',
    bandTag: 'IELTS C1 · Collocation',
    explanationVi:
      '"be conducive to + N" nghĩa là tạo điều kiện thuận lợi cho điều gì — cụm học thuật cực đắt giá cho IELTS Writing Task 2.'
  },
  {
    id: 'q2',
    sentence: 'Governments must implement decisive policies to ______ the adverse effects of urban sprawl.',
    options: ['mitigate', 'exaggerate', 'aggravate', 'provoke'],
    correct: 'mitigate',
    bandTag: 'IELTS C1 · Academic Verb',
    explanationVi:
      '"mitigate adverse effects" (giảm thiểu tác động tiêu cực) là phối ngữ chuẩn học thuật, tránh dùng "reduce bad effects" quá sơ cấp.'
  },
  {
    id: 'q3',
    sentence: 'Her dissertation demonstrated ______ methodological rigor throughout all five chapters.',
    options: ['impeccable', 'negligible', 'arbitrary', 'superficial'],
    correct: 'impeccable',
    bandTag: 'IELTS C2 · Nuance',
    explanationVi:
      '"impeccable" nghĩa là hoàn hảo không tì vết, thường đi với standards, rigor, credentials trong văn phong trang trọng.'
  }
];

const SAMPLE_WRITING_DRAFT =
  'Nowadays, many people think that using smartphones too much is very bad for students because it makes them lose focus in class.';

interface RedPenDemoResult {
  score: string;
  upgradedSentence: string;
  critiqueVi: string;
  highlights: { original: string; improved: string; reason: string }[];
  source: 'gemini' | 'editorial';
}

const FALLBACK_RED_PEN: RedPenDemoResult = {
  score: 'Band 5.5 ➔ 7.5+',
  upgradedSentence:
    'In contemporary society, excessive reliance on smartphones is widely regarded as detrimental to students, as it severely undermines their concentration in academic settings.',
  critiqueVi:
    'Bản gốc dùng từ vựng đời thường ("very bad", "using too much", "lose focus"). Nâng cấp sang cấu trúc bị động khách quan và cụm học thuật C1 giúp câu sắc bén chuẩn IELTS Writing Task 2.',
  highlights: [
    { original: 'using smartphones too much', improved: 'excessive reliance on smartphones', reason: 'Danh từ hóa (Nominalization) chuẩn văn học thuật' },
    { original: 'is very bad for', improved: 'is widely regarded as detrimental to', reason: 'Tránh từ cảm tính "very bad", tăng tính khách quan' },
    { original: 'makes them lose focus', improved: 'severely undermines their concentration', reason: 'Phối ngữ C1 "undermine concentration"' }
  ],
  source: 'editorial'
};

export const CoverGuestTrial: React.FC<CoverGuestTrialProps> = ({ onStartFullApp }) => {
  const [activeTab, setActiveTab] = useState<'quiz' | 'redpen'>('quiz');

  // Mini Quiz State
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Red-Pen Writing Trial State
  const [draft, setDraft] = useState(SAMPLE_WRITING_DRAFT);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [redPenResult, setRedPenResult] = useState<RedPenDemoResult | null>(null);

  const currentQ = GUEST_TRIAL_QUIZ[qIdx];

  const handlePickOption = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    if (opt === currentQ.correct) {
      setScore((s) => s + 1);
    }
  };

  const handleNextQuestion = () => {
    if (qIdx + 1 < GUEST_TRIAL_QUIZ.length) {
      setQIdx((i) => i + 1);
      setPicked(null);
    } else {
      setQuizDone(true);
    }
  };

  const handleResetQuiz = () => {
    setQIdx(0);
    setPicked(null);
    setScore(0);
    setQuizDone(false);
  };

  const handleRunRedPen = async () => {
    const clean = draft.trim();
    if (clean.length < 15 || isEvaluating) return;
    setIsEvaluating(true);

    try {
      const res = await fetch('/api/evaluate-structure-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: clean,
          structureTitle: 'Academic IELTS Task 2 Precision & Lexical Upgrade',
          structureFormula: 'Nominalization + Formal Hedging + C1/C2 Collocations',
          targetBand: 'Band 7.5+'
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data && !data.fallback && (data.improvedVersion || data.feedbackVi)) {
          setRedPenResult({
            score: data.bandEstimate ? `Ước lượng ${data.bandEstimate}` : 'Gemini 4 Red-Pen',
            upgradedSentence: data.improvedVersion || FALLBACK_RED_PEN.upgradedSentence,
            critiqueVi: data.feedbackVi || FALLBACK_RED_PEN.critiqueVi,
            highlights:
              Array.isArray(data.corrections) && data.corrections.length > 0
                ? data.corrections.slice(0, 3).map((c: any) => ({
                    original: c.original || c.before || 'Cụm gốc',
                    improved: c.improved || c.after || c.suggestion || '',
                    reason: c.reason || c.explanation || 'Nâng sắc thái học thuật'
                  }))
                : FALLBACK_RED_PEN.highlights,
            source: 'gemini'
          });
          return;
        }
      }
      setRedPenResult(FALLBACK_RED_PEN);
    } catch {
      setRedPenResult(FALLBACK_RED_PEN);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto mt-2 sm:mt-4 mb-6 border-2 border-[#181614] bg-[#F3EAD6] shadow-[5px_5px_0px_#181614] rounded-[2px] overflow-hidden select-text">
      {/* Top Broadsheet Header Strip */}
      <div className="bg-[#181614] text-[#F3EAD6] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
          <span className="inline-block w-2 h-2 bg-[#C8202B]" />
          <span>TRẢI NGHIỆM 60 GIÂY • KHÔNG CẦN ĐĂNG NHẬP</span>
        </div>
        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            data-motion-spring="true"
            whileTap={EDITORIAL_BUTTON_TAP}
            transition={EDITORIAL_SPRING_TACTILE}
            onClick={() => setActiveTab('quiz')}
            className={`relative px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'quiz'
                ? 'text-[#F3EAD6] border-[#F3EAD6]/40'
                : 'bg-transparent text-[#D6C4A3] border-[#5C5549] hover:text-[#F3EAD6]'
            }`}
          >
            {activeTab === 'quiz' && (
              <motion.span
                layoutId="me-cover-trial-tab"
                transition={EDITORIAL_SPRING_TAB}
                className="absolute inset-0 bg-[#C8202B]"
              />
            )}
            <Zap className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">3 Câu Sắc Thái C1–C2</span>
          </motion.button>
          <motion.button
            type="button"
            data-motion-spring="true"
            whileTap={EDITORIAL_BUTTON_TAP}
            transition={EDITORIAL_SPRING_TACTILE}
            onClick={() => setActiveTab('redpen')}
            className={`relative px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'redpen'
                ? 'text-[#F3EAD6] border-[#F3EAD6]/40'
                : 'bg-transparent text-[#D6C4A3] border-[#5C5549] hover:text-[#F3EAD6]'
            }`}
          >
            {activeTab === 'redpen' && (
              <motion.span
                layoutId="me-cover-trial-tab"
                transition={EDITORIAL_SPRING_TAB}
                className="absolute inset-0 bg-[#C8202B]"
              />
            )}
            <PenTool className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Chấm Bút Đỏ AI</span>
          </motion.button>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-4 sm:p-6">
        {activeTab === 'quiz' ? (
          quizDone ? (
            <div className="text-center py-3 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#E1D2B5] border border-[#181614] font-mono text-xs font-bold uppercase text-[#8C1D18]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>HOÀN THÀNH BÀI THỬ • KẾT QUẢ: {score}/{GUEST_TRIAL_QUIZ.length} CÂU CHUẨN C1–C2</span>
              </div>
              <h3 className="font-serif font-black text-xl sm:text-2xl text-[#181614]">
                {score === 3
                  ? 'Sắc thái học thuật rất sắc bén! Bạn đã sẵn sàng cho Band 7.5+.'
                  : 'Chỉ 60 giây đã nắm ngay 3 phối ngữ đắt giá cho IELTS Writing!'}
              </h3>
              <p className="text-xs sm:text-sm text-[#5C5549] max-w-xl mx-auto">
                Bên trong Tòa Soạn còn hơn <strong>5,200 từ học thuật C1–C2</strong>, <strong>Lộ trình 60 ngày IELTS/VSTEP</strong> và <strong>Biên tập viên Bút Đỏ AI</strong> miễn phí.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onStartFullApp('dashboard')}
                  className="px-5 py-2.5 bg-[#C8202B] hover:bg-[#8C1D18] text-[#F3EAD6] border-2 border-[#181614] shadow-[3px_3px_0px_#181614] font-oswald uppercase tracking-[0.12em] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span>Mở khóa miễn phí toàn bộ Tòa Soạn</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="px-4 py-2.5 bg-[#E9DCC2] hover:bg-[#E1D2B5] text-[#181614] border border-[#181614] font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Làm lại</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="px-2 py-0.5 bg-[#E1D2B5] border border-[#181614] font-bold text-[#8C1D18]">
                  {currentQ.bandTag}
                </span>
                <span className="text-[#5C5549] font-bold">
                  Câu {qIdx + 1} / {GUEST_TRIAL_QUIZ.length}
                </span>
              </div>

              <p className="font-serif text-base sm:text-lg font-bold text-[#181614] leading-relaxed">
                “{currentQ.sentence}”
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {currentQ.options.map((opt) => {
                  const isPicked = picked === opt;
                  const isRight = opt === currentQ.correct;
                  let cls =
                    'bg-[#E9DCC2] hover:bg-[#E1D2B5] text-[#181614] border-[#181614]';
                  if (picked) {
                    if (isRight) {
                      cls = 'bg-[#DCE6D5] text-[#1E4D2B] border-[#1E4D2B]';
                    } else if (isPicked) {
                      cls = 'bg-[#F2D4CF] text-[#8C1D18] border-[#8C1D18]';
                    } else {
                      cls = 'bg-[#E9DCC2]/50 text-[#5C5549] border-[#5C5549]/40';
                    }
                  }
                  return (
                    <motion.button
                      key={opt}
                      type="button"
                      data-motion-spring="true"
                      disabled={Boolean(picked)}
                      whileHover={!picked ? EDITORIAL_OPTION_HOVER : undefined}
                      whileTap={!picked ? EDITORIAL_OPTION_TAP : undefined}
                      animate={picked && isRight ? { scale: [1, 1.03, 1] } : undefined}
                      transition={EDITORIAL_SPRING_TACTILE}
                      onClick={() => handlePickOption(opt)}
                      className={`px-3 py-2.5 border-2 font-mono text-xs sm:text-sm font-bold rounded-[2px] transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${cls}`}
                    >
                      <span>{opt}</span>
                      {picked && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      {picked && isPicked && !isRight && <XCircle className="w-4 h-4 shrink-0" />}
                    </motion.button>
                  );
                })}
              </div>

              {picked && (
                <div className="p-3.5 bg-[#E9DCC2] border-l-4 border-[#8C1D18] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm text-[#181614] leading-relaxed">
                    <strong className="text-[#8C1D18]">Ghi chú biên tập:</strong> {currentQ.explanationVi}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-4 py-2 bg-[#181614] hover:bg-[#8C1D18] text-[#F3EAD6] font-mono text-xs font-bold uppercase shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>{qIdx + 1 < GUEST_TRIAL_QUIZ.length ? 'Câu tiếp theo' : 'Xem kết quả'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="guest-redpen-input"
                className="font-mono text-xs font-bold uppercase text-[#8C1D18]"
              >
                Nhập 1 câu tiếng Anh bất kỳ (hoặc dùng câu mẫu Band 5.5 bên dưới):
              </label>
              <span className="font-mono text-[11px] text-[#5C5549]">Chấm bởi Gemini 4 Red-Pen</span>
            </div>

            <textarea
              id="guest-redpen-input"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Viết 1 câu tiếng Anh để biên tập viên AI sửa sắc thái lên Band 7.5+..."
              className="w-full p-3 bg-[#E9DCC2] border-2 border-[#181614] rounded-[2px] text-sm font-serif text-[#181614] focus:outline-none focus:border-[#8C1D18]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onClick={() => void handleRunRedPen()}
                disabled={isEvaluating || draft.trim().length < 15}
                className="px-5 py-2 bg-[#C8202B] hover:bg-[#8C1D18] disabled:opacity-60 text-[#F3EAD6] border-2 border-[#181614] shadow-[3px_3px_0px_#181614] font-oswald uppercase tracking-[0.12em] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                {isEvaluating ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenTool className="w-4 h-4" />}
                <span>{isEvaluating ? 'Biên tập viên đang chấm bút đỏ...' : 'Chấm Bút Đỏ AI Ngay'}</span>
              </motion.button>

              <button
                type="button"
                onClick={() => onStartFullApp('translation-desk')}
                className="text-xs font-mono font-bold uppercase text-[#181614] hover:text-[#C8202B] underline underline-offset-4 cursor-pointer"
              >
                Mở bàn chấm bài luận đầy đủ →
              </button>
            </div>

            {redPenResult && (
              <div className="p-4 bg-[#E9DCC2] border-2 border-[#181614] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#181614]/25 pb-2">
                  <span className="font-mono text-xs font-bold uppercase text-[#8C1D18]">
                    BẢN CHỈNH BÚT ĐỎ • {redPenResult.score}
                  </span>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[#181614] text-[#F3EAD6]">
                    {redPenResult.source === 'gemini' ? 'LIVE GEMINI 4' : 'EDITORIAL ENGINE'}
                  </span>
                </div>

                <p className="font-serif text-sm sm:text-base font-bold text-[#181614] leading-relaxed">
                  “{redPenResult.upgradedSentence}”
                </p>

                <p className="text-xs text-[#3E362E] leading-relaxed">{redPenResult.critiqueVi}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {redPenResult.highlights.map((h, i) => (
                    <div key={i} className="p-2.5 bg-[#F3EAD6] border border-[#181614]/40 text-xs space-y-1">
                      <div className="line-through text-[#8C1D18] font-mono text-[11px]">{h.original}</div>
                      <div className="font-bold text-[#1E4D2B] font-mono text-[11px]">➔ {h.improved}</div>
                      <div className="text-[#5C5549] text-[11px]">{h.reason}</div>
                    </div>
                  ))}
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onStartFullApp('dashboard')}
                    className="px-4 py-2 bg-[#181614] hover:bg-[#8C1D18] text-[#F3EAD6] font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Đăng nhập miễn phí để lưu &amp; luyện tiếp</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
