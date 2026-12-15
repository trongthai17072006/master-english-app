import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, PenTool, Sparkles, ArrowRight, RotateCcw } from 'lucide-react';

export interface RedPenAnnotation {
  original: string;
  replacement: string;
  reasonVi: string;
  severity?: 'grammar' | 'naturalness' | 'upgrade';
}

interface MatchedSpan {
  id: number;
  start: number;
  end: number;
  annotation: RedPenAnnotation;
}

export interface RedPenManuscriptSheetProps {
  issueLabel: string;
  draftText: string;
  estimatedLevel: string;
  reviewedAt?: string;
  annotations: RedPenAnnotation[];
  muted?: boolean;
  onApplySuggestion?: (original: string, replacement: string) => void;
  onBackToPencil?: () => void;
}

/**
 * Fallback parser: converts legacy strings like `"very important" -> "indispensable" (tự nhiên hơn)`
 * into structured RedPenAnnotation objects when structured annotations aren't present.
 */
export function extractRedPenAnnotations(
  structured: RedPenAnnotation[] | undefined,
  grammarLines: string[] = [],
  upgradeLines: string[] = []
): RedPenAnnotation[] {
  const results: RedPenAnnotation[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: RedPenAnnotation) => {
    const orig = item.original.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '');
    const repl = item.replacement.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '');
    if (!orig || !repl || orig.toLowerCase() === repl.toLowerCase()) return;
    const key = orig.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    results.push({
      original: orig,
      replacement: repl,
      reasonVi: item.reasonVi.trim() || 'Gợi ý diễn đạt tự nhiên và học thuật hơn từ Tổng Biên Tập.',
      severity: item.severity || 'naturalness'
    });
  };

  if (Array.isArray(structured)) {
    for (const a of structured) {
      if (a && typeof a.original === 'string' && typeof a.replacement === 'string') {
        pushUnique(a);
      }
    }
  }

  const parseLine = (line: string, severity: 'grammar' | 'upgrade') => {
    const arrowMatch = line.match(/^(.+?)\s*(?:->|→|=>)\s*(.+)$/);
    if (!arrowMatch) return;
    const rawOrig = arrowMatch[1].replace(/^[-•*\d.)\s]+/, '').trim();
    const rhs = arrowMatch[2].trim();
    const parenMatch = rhs.match(/^(.+?)\s*\(([^)]+)\)\s*\.?$/);
    const rawRepl = (parenMatch ? parenMatch[1] : rhs).trim();
    const reasonVi = parenMatch
      ? parenMatch[2].trim()
      : severity === 'grammar'
        ? 'Hiệu đính ngữ pháp và sự tự nhiên chuẩn biên tập.'
        : 'Nâng cấp từ vựng học thuật Band 8.0+.';
    pushUnique({ original: rawOrig, replacement: rawRepl, reasonVi, severity });
  };

  for (const line of grammarLines) parseLine(line, 'grammar');
  for (const line of upgradeLines) parseLine(line, 'upgrade');

  return results.slice(0, 12);
}

function playStampThud(muted?: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const audio = new Audio('/stamp-thud.mp3');
    audio.volume = 0.42;
    void audio.play().catch(() => {});
  } catch {
    // Audio playback optional
  }
}

export const RedPenManuscriptSheet: React.FC<RedPenManuscriptSheetProps> = ({
  issueLabel,
  draftText,
  estimatedLevel,
  reviewedAt,
  annotations,
  muted = false,
  onApplySuggestion,
  onBackToPencil
}) => {
  const [selectedSpanId, setSelectedSpanId] = useState<number | null>(null);
  const [appliedKeys, setAppliedKeys] = useState<Set<string>>(() => new Set());
  const [stampKey, setStampKey] = useState<number>(0);
  const playedStampRef = useRef<string>('');

  const { matchedSpans, unmatchedAnnotations, segments } = useMemo(() => {
    const lowerText = draftText.toLowerCase();
    const found: MatchedSpan[] = [];
    const unmatched: RedPenAnnotation[] = [];

    for (const ann of annotations) {
      const needle = ann.original.trim().toLowerCase();
      if (!needle || needle.length < 2) continue;

      let searchFrom = 0;
      let matchedStart = -1;
      while (searchFrom < lowerText.length) {
        const idx = lowerText.indexOf(needle, searchFrom);
        if (idx === -1) break;
        const idxEnd = idx + needle.length;
        const overlaps = found.some((s) => idx < s.end && idxEnd > s.start);
        if (!overlaps) {
          matchedStart = idx;
          break;
        }
        searchFrom = idx + 1;
      }

      if (matchedStart >= 0) {
        found.push({
          id: 0,
          start: matchedStart,
          end: matchedStart + needle.length,
          annotation: ann
        });
      } else {
        unmatched.push(ann);
      }
    }

    found.sort((a, b) => a.start - b.start);
    found.forEach((s, i) => {
      s.id = i + 1;
    });

    const segs: Array<{ text: string; span?: MatchedSpan }> = [];
    let cursor = 0;
    for (const sp of found) {
      if (sp.start > cursor) {
        segs.push({ text: draftText.slice(cursor, sp.start) });
      }
      segs.push({ text: draftText.slice(sp.start, sp.end), span: sp });
      cursor = sp.end;
    }
    if (cursor < draftText.length) {
      segs.push({ text: draftText.slice(cursor) });
    }

    return { matchedSpans: found, unmatchedAnnotations: unmatched, segments: segs };
  }, [draftText, annotations]);

  useEffect(() => {
    if (matchedSpans.length > 0 && selectedSpanId === null) {
      setSelectedSpanId(matchedSpans[0].id);
    }
  }, [matchedSpans, selectedSpanId]);

  useEffect(() => {
    const signature = `${issueLabel}::${estimatedLevel}::${draftText.length}::${annotations.length}`;
    if (playedStampRef.current === signature) return;
    playedStampRef.current = signature;
    const delayMs = Math.min(1200, 350 + matchedSpans.length * 160);
    const timer = window.setTimeout(() => {
      playStampThud(muted);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [issueLabel, estimatedLevel, draftText.length, annotations.length, matchedSpans.length, muted]);

  const activeSpan = matchedSpans.find((s) => s.id === selectedSpanId) || null;

  const handleApply = (ann: RedPenAnnotation) => {
    if (!onApplySuggestion) return;
    onApplySuggestion(ann.original, ann.replacement);
    setAppliedKeys((prev) => new Set(prev).add(ann.original.toLowerCase()));
  };

  const severityStyles = (sev?: RedPenAnnotation['severity']) => {
    if (sev === 'grammar') {
      return {
        ink: '#C92532',
        bg: 'rgba(201, 37, 50, 0.11)',
        badge: 'NGỮ PHÁP'
      };
    }
    if (sev === 'upgrade') {
      return {
        ink: '#1E5E3A',
        bg: 'rgba(30, 94, 58, 0.10)',
        badge: 'NÂNG CẤP BAND 8+'
      };
    }
    return {
      ink: '#B45309',
      bg: 'rgba(180, 83, 9, 0.10)',
      badge: 'SẮC THÁI TỰ NHIÊN'
    };
  };

  return (
    <div className="space-y-3">
      {/* TACTILE RULED PARCHMENT SHEET MATCHING PENCILPAPER */}
      <div
        className="relative min-h-[420px] bg-[#fbf6e8] border-[1.5px] border-[#2b2418] shadow-[4px_4px_0_#2b2418] overflow-hidden select-text"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 50% 42%, transparent 58%, rgba(132,102,58,0.09) 100%)'
        }}
      >
        {/* Horizontal Ruled Lines (matching PencilPaper) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[18px] bottom-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0 43px, #d8ccb0 43px 44px)'
          }}
        />

        {/* Double Crimson Vertical Margin Rule */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-[54px] sm:left-[62px] w-[2px] bg-[#c84650]/75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-[58px] sm:left-[66px] w-[1px] bg-[#c84650]/30"
        />

        {/* Antique Corner Brackets */}
        <span className="pointer-events-none absolute top-[6px] left-[6px] w-[10px] h-[10px] border-t border-l border-[#9e8d71]/70" />
        <span className="pointer-events-none absolute top-[6px] right-[6px] w-[10px] h-[10px] border-t border-r border-[#9e8d71]/70" />
        <span className="pointer-events-none absolute bottom-[6px] left-[6px] w-[10px] h-[10px] border-b border-l border-[#9e8d71]/70" />
        <span className="pointer-events-none absolute bottom-[6px] right-[6px] w-[10px] h-[10px] border-b border-r border-[#9e8d71]/70" />

        {/* Header Title & Rotated Red-Pen Proof Badge */}
        <div className="relative z-10 flex items-center justify-between pl-[68px] sm:pl-[78px] pr-4 pt-3 pb-1">
          <div className="flex items-center gap-2">
            <PenTool className="w-3.5 h-3.5 text-[#C92532]" />
            <span className="font-serif italic font-semibold text-[13px] text-[#8f7e64]">
              Bản duyệt Bút Đỏ — Tổng Biên Tập
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="font-mono text-[10.5px] font-bold tracking-[0.08em] text-[#C92532] bg-[#fbf6e8]/95 border border-[#C92532]/70 px-2 py-0.5 rotate-[2deg] select-none"
            >
              {issueLabel} • RED-PEN
            </span>
          </div>
        </div>

        {/* Left Margin Red Index Tags */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-2 top-[68px] flex flex-col gap-2 z-10"
        >
          {matchedSpans.slice(0, 8).map((sp) => (
            <span
              key={sp.id}
              className={`w-7 h-5 flex items-center justify-center font-mono text-[10px] font-bold border transition-colors ${
                selectedSpanId === sp.id
                  ? 'bg-[#C92532] text-[#fbf6e8] border-[#181614]'
                  : 'bg-[#fbf6e8]/90 text-[#C92532] border-[#C92532]/50'
              }`}
            >
              #{sp.id}
            </span>
          ))}
        </div>

        {/* Annotated Manuscript Body */}
        <div
          className="relative z-10 pl-[68px] sm:pl-[78px] pr-5 sm:pr-8 pt-6 pb-28 whitespace-pre-wrap break-words"
          style={{
            fontFamily: "'Caveat', cursive",
            fontSize: '25px',
            lineHeight: '44px',
            fontWeight: 600,
            color: '#2f2e36'
          }}
        >
          {segments.map((seg, idx) => {
            if (!seg.span) {
              return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
            }
            const sp = seg.span;
            const st = severityStyles(sp.annotation.severity);
            const isSelected = selectedSpanId === sp.id;
            const isApplied = appliedKeys.has(sp.annotation.original.toLowerCase());

            return (
              <span
                key={sp.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedSpanId(sp.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedSpanId(sp.id);
                  }
                }}
                className="relative inline-block mx-0.5 px-1 rounded-[2px] cursor-pointer align-baseline group transition-colors"
                style={{
                  backgroundColor: isSelected ? st.bg : 'transparent'
                }}
                title={`${sp.annotation.replacement} — ${sp.annotation.reasonVi}`}
              >
                {/* Floating Handwritten Red-Ink Replacement ABOVE the phrase */}
                <motion.span
                  initial={{ opacity: 0, y: 6, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.15 + sp.id * 0.14, duration: 0.28 }}
                  className="pointer-events-none absolute -top-[22px] left-0 whitespace-nowrap font-bold leading-none select-none z-20 flex items-center gap-1"
                  style={{
                    color: isApplied ? '#1E5E3A' : st.ink,
                    fontSize: '18px',
                    fontFamily: "'Caveat', cursive",
                    textShadow: '0 1px 0 rgba(251,246,232,0.95)'
                  }}
                >
                  <span className="font-mono text-[9px] px-1 py-0.5 rounded-[2px] bg-[#C92532] text-[#fbf6e8] leading-none">
                    #{sp.id}
                  </span>
                  <span>
                    {isApplied ? '✓ ' : '^ '}
                    {sp.annotation.replacement}
                  </span>
                </motion.span>

                {/* Original Text */}
                <span
                  className={isApplied ? 'text-[#1E5E3A]' : 'text-[#5a4e42]'}
                  style={{
                    textDecoration: isApplied ? 'none' : 'none'
                  }}
                >
                  {isApplied ? sp.annotation.replacement : seg.text}
                </span>

                {/* Hand-drawn Animated Crimson Strikethrough / Squiggle SVG */}
                {!isApplied && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 18"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute left-0 right-0 bottom-[6px] w-full h-[14px] overflow-visible"
                  >
                    <motion.path
                      d="M 1 9 Q 20 5, 40 9 T 80 8 T 119 9"
                      fill="none"
                      stroke={st.ink}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0.5 }}
                      animate={{ pathLength: 1, opacity: 0.92 }}
                      transition={{ delay: 0.08 + sp.id * 0.14, duration: 0.36, ease: 'easeOut' }}
                    />
                  </svg>
                )}
              </span>
            );
          })}

          {matchedSpans.length === 0 && (
            <div className="mt-4 font-serif italic text-sm text-[#1E5E3A] not-italic bg-[#eef4ee]/90 border border-[#1E5E3A]/40 px-3 py-2 inline-block">
              ✓ Bản thảo sạch lỗi trực tiếp trên trang giấy! Tổng Biên Tập đã đóng dấu duyệt xuất bản.
            </div>
          )}
        </div>

        {/* ANIMATED CRIMSON RUBBER STAMP (BOTTOM RIGHT) */}
        <motion.button
          key={stampKey}
          type="button"
          onClick={() => {
            setStampKey((k) => k + 1);
            playStampThud(muted);
          }}
          initial={{ scale: 2.35, opacity: 0, rotate: -22 }}
          animate={{ scale: 1, opacity: 0.92, rotate: -11 }}
          transition={{
            delay: Math.min(1.0, 0.3 + matchedSpans.length * 0.14),
            type: 'spring',
            stiffness: 340,
            damping: 18
          }}
          title="Nhấn để đóng lại con dấu Tổng Biên Tập"
          className="absolute right-5 bottom-4 z-20 cursor-pointer select-none focus:outline-none"
        >
          <div className="border-[3px] border-[#C92532] px-3.5 py-2 bg-[#fbf6e8]/80 shadow-[inset_0_0_0_2px_rgba(201,37,50,0.45)]">
            <div className="font-mono text-[9px] font-black tracking-[0.22em] text-[#C92532] uppercase text-center border-b border-[#C92532]/50 pb-0.5">
              MASTERE PRESS • PROOFED
            </div>
            <div className="font-oswald font-black text-lg sm:text-xl tracking-[0.12em] text-[#C92532] uppercase text-center leading-tight pt-0.5">
              APPROVED • {estimatedLevel}
            </div>
            <div className="font-mono text-[8.5px] font-bold tracking-[0.14em] text-[#C92532]/85 uppercase text-center">
              {reviewedAt ? `DUYỆT LÚC ${reviewedAt}` : 'CHIEF EDITOR DESK'}
            </div>
          </div>
        </motion.button>
      </div>

      {/* INTERACTIVE MARGIN NOTE INSPECTOR BAR */}
      <AnimatePresence mode="wait">
        {activeSpan && (
          <motion.div
            key={activeSpan.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="border-[1.5px] border-[#2b2418] bg-[#FAF4E6] p-3.5 shadow-[3px_3px_0_#2b2418] space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 bg-[#C92532] text-[#fbf6e8] font-mono text-[10px] font-bold uppercase">
                  CHÚ THÍCH BÚT ĐỎ #{activeSpan.id}/{matchedSpans.length}
                </span>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#51483D]">
                  {severityStyles(activeSpan.annotation.severity).badge}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {matchedSpans.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedSpanId(sp.id)}
                    className={`w-6 h-6 font-mono text-[10px] font-bold border cursor-pointer transition-colors ${
                      selectedSpanId === sp.id
                        ? 'bg-[#181614] text-[#fbf6e8] border-[#181614]'
                        : 'bg-[#fbf6e8] text-[#2b2418] border-[#2b2418]/50 hover:border-[#C92532]'
                    }`}
                  >
                    {sp.id}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-dm bg-[#fbf6e8] border border-[#2b2418]/25 px-3 py-2">
              <span className="line-through decoration-[#C92532] decoration-2 text-[#786b59] font-medium">
                {activeSpan.annotation.original}
              </span>
              <ArrowRight className="w-4 h-4 text-[#C92532] shrink-0" />
              <span className="font-bold text-[#1E5E3A]">{activeSpan.annotation.replacement}</span>
            </div>

            <p className="text-xs sm:text-sm font-dm text-[#2b2418] leading-relaxed">
              <strong className="text-[#C92532]">Lời Tổng Biên Tập:</strong>{' '}
              {activeSpan.annotation.reasonVi}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {onApplySuggestion && (
                <button
                  type="button"
                  disabled={appliedKeys.has(activeSpan.annotation.original.toLowerCase())}
                  onClick={() => handleApply(activeSpan.annotation)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1E5E3A] hover:bg-[#15442a] disabled:opacity-60 text-[#fbf6e8] border border-[#181614] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {appliedKeys.has(activeSpan.annotation.original.toLowerCase())
                      ? 'Đã áp dụng vào bản thảo'
                      : 'Áp dụng nâng cấp này vào bản thảo'}
                  </span>
                </button>
              )}

              {onBackToPencil && (
                <button
                  type="button"
                  onClick={onBackToPencil}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border border-[#2b2418] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Quay lại bút chì chỉnh tiếp</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EXTRA UNMATCHED EDITORIAL SUGGESTIONS (IF PHRASE WAS PARAPHRASED) */}
      {unmatchedAnnotations.length > 0 && (
        <div className="border border-[#2b2418]/40 bg-[#F4EFE6] px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#A67C37]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ghi chú biên tập mở rộng ngoài trang giấy</span>
          </div>
          <ul className="space-y-1 text-xs font-dm text-[#2b2418]">
            {unmatchedAnnotations.map((ann, idx) => (
              <li key={idx} className="leading-relaxed">
                <span className="line-through text-[#786b59]">{ann.original}</span>{' '}
                <span className="text-[#C92532] font-bold">→</span>{' '}
                <strong className="text-[#1E5E3A]">{ann.replacement}</strong>{' '}
                <span className="text-[#51483D]">({ann.reasonVi})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
