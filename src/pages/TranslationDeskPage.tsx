import React, {
  Profiler,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Lightbulb,
  Loader2,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { PencilPaper, PencilPaperHandle } from '../components/PencilPaper';
import {
  RedPenManuscriptSheet,
  RedPenAnnotation,
  extractRedPenAnnotations
} from '../components/editorial/RedPenManuscriptSheet';
import { TypingDeskStage, TypingDeskStageHandle } from '../components/RubyWritingBox';
import { EditorialCardGridSkeleton } from '../components/EditorialSkeleton';
import { getActiveAuthUser, OWNER_EMAIL } from '../utils/userStorageScope';
import { triggerCompletionFireworks } from '../utils/celebration';
import {
  syncTranslationProgressRecord,
  logStudyActivity,
  isCloudUserAuthenticated
} from '../services/cloudSyncModules';
import { dataRepository } from '../services/dataRepository';
import { DevFpsOverlay } from '../components/DevFpsOverlay';
import {
  ensurePointerTactileDelegate,
  runSmoothViewTransition,
  scheduleSharedStudioAudioContext
} from '../utils/motionEngine';
import {
  AUTO_SAVE_DEBOUNCE_MS,
  registerImmediateUnloadFlush
} from '../utils/dataPreservationEngine';

export interface TranslationPhrase {
  en: string;
  vi: string;
  match: string;
}

export interface TranslationStory {
  id: number;
  group: string;
  level: string;
  title_vi: string;
  title_en: string;
  vi_words: number;
  en_words: number;
  vi: string;
  en: string;
  phrases: TranslationPhrase[];
}

interface TranslationDatasetMeta {
  total_paragraphs: number;
  groups: { name: string; count: number }[];
  levels: Record<string, number>;
}

interface TranslationDataset {
  meta: TranslationDatasetMeta;
  paragraphs: TranslationStory[];
}

interface AiEditorialReview {
  estimatedLevel: string;
  overallSummary: string;
  completenessAndMeaning: string;
  grammarAndNaturalness: string[];
  optionalVocabUpgrades: string[];
  redPenAnnotations?: RedPenAnnotation[];
  rawFallback?: string;
  reviewedAt: string;
}

interface StoryDraftRecord {
  text: string;
  updatedAt: string | number;
  completed: boolean;
  completedAt?: string | null;
  savedChunks?: { en: string; vi: string }[];
  score?: number | null;
  category?: string;
  level?: string;
  aiReview?: AiEditorialReview | null;
}

function estimateNumericScoreFromLevel(levelStr?: string): number | null {
  if (!levelStr) return null;
  const upper = levelStr.toUpperCase();
  if (upper.includes('C2')) return 9.0;
  if (upper.includes('C1+')) return 8.5;
  if (upper.includes('C1')) return 8.0;
  if (upper.includes('B2+')) return 7.5;
  if (upper.includes('B2')) return 7.0;
  if (upper.includes('B1+')) return 6.5;
  if (upper.includes('B1')) return 6.0;
  return 6.5;
}

type DraftStoreMap = Record<string, StoryDraftRecord>;
type ProgressFilter = 'all' | 'unstarted' | 'draft' | 'completed';

interface TranslationDeskPageProps {
  onBackToDashboard?: () => void;
  onStoryOpenChange?: (isOpen: boolean) => void;
  isSidebarHidden?: boolean;
  onToggleSidebar?: () => void;
}

const STORAGE_KEY = 'master_english_translation_desk_v1';
const MUTED_STORAGE_KEY = 'master_english_translation_muted_v1';

// Module-level cache so /data_all_50.json is fetched only when opening Bàn Biên Dịch and reused across visits
let cachedTranslationDataset: TranslationDataset | null = null;
let inFlightDatasetPromise: Promise<TranslationDataset> | null = null;

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function loadDraftStore(): DraftStoreMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveDraftStore(store: DraftStoreMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function loadMutedPreference(): boolean {
  try {
    return window.localStorage.getItem(MUTED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getStoryProgressStatus(record?: StoryDraftRecord): 'unstarted' | 'draft' | 'completed' {
  if (!record) return 'unstarted';
  if (record.completed) return 'completed';
  if (record.text && record.text.trim().length > 0) return 'draft';
  return 'unstarted';
}

interface HighlightSegment {
  text: string;
  phrase?: TranslationPhrase;
}

function buildVietnameseHintSegments(
  sourceText: string,
  phrases: TranslationPhrase[]
): HighlightSegment[] {
  if (!sourceText || phrases.length === 0) return [{ text: sourceText }];

  const lowerSource = sourceText.toLowerCase();
  const sortedPhrases = [...phrases]
    .filter((p) => p.vi && p.vi.trim().length >= 3)
    .sort((a, b) => b.vi.length - a.vi.length);

  interface Span {
    start: number;
    end: number;
    phrase: TranslationPhrase;
  }

  const spans: Span[] = [];
  const overlaps = (s: number, e: number) =>
    spans.some((sp) => Math.max(sp.start, s) < Math.min(sp.end, e));

  for (const phrase of sortedPhrases) {
    const needle = phrase.vi.trim().toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lowerSource.length) {
      const idx = lowerSource.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      if (!overlaps(idx, end)) {
        spans.push({ start: idx, end, phrase });
        break; // Highlight first clean occurrence per phrase to keep reading crisp
      }
      searchFrom = idx + 1;
    }
  }

  if (spans.length === 0) return [{ text: sourceText }];
  spans.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start > cursor) {
      segments.push({ text: sourceText.slice(cursor, sp.start) });
    }
    segments.push({
      text: sourceText.slice(sp.start, sp.end),
      phrase: sp.phrase
    });
    cursor = sp.end;
  }
  if (cursor < sourceText.length) {
    segments.push({ text: sourceText.slice(cursor) });
  }
  return segments;
}

function buildEnglishReferenceSegments(
  referenceText: string,
  phrases: TranslationPhrase[]
): HighlightSegment[] {
  if (!referenceText || phrases.length === 0) return [{ text: referenceText }];

  interface Span {
    start: number;
    end: number;
    phrase: TranslationPhrase;
  }

  const spans: Span[] = [];
  const overlaps = (s: number, e: number) =>
    spans.some((sp) => Math.max(sp.start, s) < Math.min(sp.end, e));

  for (const phrase of phrases) {
    if (!phrase.match) continue;
    try {
      const rx = new RegExp(phrase.match, 'i');
      const m = rx.exec(referenceText);
      if (m && m[0]) {
        const start = m.index;
        const end = start + m[0].length;
        if (!overlaps(start, end)) {
          spans.push({ start, end, phrase });
        }
      }
    } catch {
      // Skip malformed regex safely
    }
  }

  if (spans.length === 0) return [{ text: referenceText }];
  spans.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start > cursor) {
      segments.push({ text: referenceText.slice(cursor, sp.start) });
    }
    segments.push({
      text: referenceText.slice(sp.start, sp.end),
      phrase: sp.phrase
    });
    cursor = sp.end;
  }
  if (cursor < referenceText.length) {
    segments.push({ text: referenceText.slice(cursor) });
  }
  return segments;
}

function parseAiReviewResponse(rawText: string): AiEditorialReview {
  const reviewedAt = new Date().toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const toStringList = (val: unknown): string[] => {
    if (Array.isArray(val)) {
      return val
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean);
    }
    if (typeof val === 'string' && val.trim()) {
      return val
        .split(/\n+/)
        .map((line) => line.replace(/^[-•*\d.)\s]+/, '').trim())
        .filter(Boolean);
    }
    return [];
  };

  try {
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    const jsonSlice =
      startIdx >= 0 && endIdx > startIdx ? cleaned.slice(startIdx, endIdx + 1) : cleaned;
    const parsed = JSON.parse(jsonSlice);
    const rawRedPen: RedPenAnnotation[] = Array.isArray(parsed.redPenAnnotations)
      ? parsed.redPenAnnotations
          .filter(
            (item: any) =>
              item &&
              typeof item.original === 'string' &&
              item.original.trim() &&
              typeof item.replacement === 'string' &&
              item.replacement.trim()
          )
          .map((item: any) => ({
            original: String(item.original).trim(),
            replacement: String(item.replacement).trim(),
            reasonVi:
              typeof item.reasonVi === 'string' && item.reasonVi.trim()
                ? item.reasonVi.trim()
                : 'Gợi ý biên tập từ Tổng Biên Tập.',
            severity:
              item.severity === 'grammar' || item.severity === 'upgrade'
                ? item.severity
                : 'naturalness'
          }))
      : [];

    const grammarAndNaturalness = toStringList(parsed.grammarAndNaturalness);
    const optionalVocabUpgrades = toStringList(parsed.optionalVocabUpgrades);

    return {
      estimatedLevel:
        typeof parsed.estimatedLevel === 'string' && parsed.estimatedLevel.trim()
          ? parsed.estimatedLevel.trim()
          : 'B1–B2',
      overallSummary:
        typeof parsed.overallSummary === 'string' && parsed.overallSummary.trim()
          ? parsed.overallSummary.trim()
          : 'Bản dịch truyền tải được mạch chuyện chính của bản gốc.',
      completenessAndMeaning:
        typeof parsed.completenessAndMeaning === 'string' && parsed.completenessAndMeaning.trim()
          ? parsed.completenessAndMeaning.trim()
          : 'Các ý chính được thể hiện tương đối đầy đủ.',
      grammarAndNaturalness,
      optionalVocabUpgrades,
      redPenAnnotations: extractRedPenAnnotations(
        rawRedPen,
        grammarAndNaturalness,
        optionalVocabUpgrades
      ),
      reviewedAt
    };
  } catch {
    return {
      estimatedLevel: 'Đánh giá biên tập',
      overallSummary: '',
      completenessAndMeaning: '',
      grammarAndNaturalness: [],
      optionalVocabUpgrades: [],
      rawFallback: rawText.trim(),
      reviewedAt
    };
  }
}

const EMPTY_MATCHED_SET = new Set<string>();
const EMPTY_SAVED_CHUNKS: { en: string; vi: string }[] = [];

function stringSetsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

/**
 * Matches suggested phrases in small chunks during browser idle time
 * (requestIdleCallback with setTimeout fallback) so typing frames stay <8.3ms.
 */
function useIdleMatchedPhrases(
  compiledPhrases: { en: string; rx: RegExp }[],
  text: string
): Set<string> {
  const [matched, setMatched] = useState<Set<string>>(EMPTY_MATCHED_SET);
  const latestSetRef = useRef<Set<string>>(EMPTY_MATCHED_SET);
  latestSetRef.current = matched;

  useEffect(() => {
    if (!compiledPhrases.length || !text.trim()) {
      if (latestSetRef.current.size > 0) {
        setMatched(EMPTY_MATCHED_SET);
      }
      return;
    }

    let cancelled = false;
    let idx = 0;
    const nextMatched = new Set<string>();
    const win = window as unknown as {
      requestIdleCallback?: (
        cb: (deadline: { timeRemaining: () => number }) => void,
        opts?: { timeout: number }
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let handleId: number | null = null;
    let isIdleHandle = false;

    const commitResult = () => {
      if (cancelled) return;
      if (!stringSetsEqual(latestSetRef.current, nextMatched)) {
        startTransition(() => {
          setMatched(new Set(nextMatched));
        });
      }
    };

    const scheduleNext = () => {
      if (cancelled) return;
      if (typeof win.requestIdleCallback === 'function') {
        isIdleHandle = true;
        handleId = win.requestIdleCallback(
          (deadline) => processChunk(() => deadline.timeRemaining() > 1.5),
          { timeout: 220 }
        );
      } else {
        isIdleHandle = false;
        handleId = window.setTimeout(() => {
          const startMs = performance.now();
          processChunk(() => performance.now() - startMs < 4);
        }, 16);
      }
    };

    const processChunk = (hasTime: () => boolean) => {
      if (cancelled) return;
      const startIdx = idx;
      while (
        idx < compiledPhrases.length &&
        (idx === startIdx || (hasTime() && idx - startIdx < 6))
      ) {
        const item = compiledPhrases[idx++];
        if (item.rx.test(text)) {
          nextMatched.add(item.en);
        }
      }
      if (idx < compiledPhrases.length) {
        scheduleNext();
      } else {
        commitResult();
      }
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (handleId !== null) {
        if (isIdleHandle && typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(handleId);
        } else {
          clearTimeout(handleId);
        }
      }
    };
  }, [compiledPhrases, text]);

  return matched;
}

interface SourceArticleColumnProps {
  story: TranslationStory;
  isHintModeOn: boolean;
  onToggleHintMode: () => void;
  isNotebookOpen: boolean;
  onToggleNotebook: () => void;
  viHintSegments: HighlightSegment[];
  matchedPhrases: Set<string>;
  savedChunks: { en: string; vi: string }[];
  onToggleSavedChunk: (phrase: TranslationPhrase) => void;
}

/**
 * Memoized left Vietnamese source column with CSS layout/paint containment
 * so keystroke activity on the right column never invalidates or reflows the article panel.
 */
const SourceArticleColumn = React.memo<SourceArticleColumnProps>(
  ({
    story,
    isHintModeOn,
    onToggleHintMode,
    isNotebookOpen,
    onToggleNotebook,
    viHintSegments,
    matchedPhrases,
    savedChunks,
    onToggleSavedChunk
  }) => {
    const [activeHintTooltipKey, setActiveHintTooltipKey] = useState<string | null>(null);

    useEffect(() => {
      setActiveHintTooltipKey(null);
    }, [story.id, isHintModeOn]);

    return (
      <section className="w-full lg:w-[44%] lg:sticky lg:top-20 space-y-3 [contain:layout_paint]">
        <div className="border-[1.5px] border-[#2b2418] bg-[#F4EFE6] shadow-[4px_4px_0px_#2b2418]">
          {/* Column Masthead */}
          <div className="px-4 py-3 border-b-[1.5px] border-[#2b2418] bg-[#ece3d0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#B32624]">
                BẢN TIN GỐC (TIẾNG VIỆT)
              </p>
              <p className="text-xs font-dm font-semibold text-[#5b4f3f]">
                {story.group} • {story.vi_words} từ gốc
              </p>
            </div>

            {/* Optional Hint Mode Toggle (Default OFF) */}
            <button
              type="button"
              onClick={onToggleHintMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border-[1.5px] text-xs font-dm font-bold cursor-pointer transition-[background-color,color,border-color,transform] duration-150 ease-out ${
                isHintModeOn
                  ? 'bg-[#A67C37] text-[#fbf6e8] border-[#2b2418] shadow-[2px_2px_0px_#2b2418]'
                  : 'bg-[#fbf6e8] text-[#2b2418] border-[#2b2418]/70 hover:border-[#A67C37]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Gợi ý cụm từ: {isHintModeOn ? 'Đang bật' : 'Tắt'}</span>
            </button>
          </div>

          {/* Story Headline & Vietnamese Body */}
          <div className="p-5 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto [overscroll-behavior:contain]">
            <h2 className="font-serif font-black text-xl sm:text-2xl text-[#1C1917] leading-snug mb-3 pb-2.5 border-b border-[#2b2418]/25">
              {story.title_vi}
            </h2>

            <div className="font-serif text-[15.5px] sm:text-[16px] leading-[1.85] text-[#1C1917] whitespace-pre-line">
              {viHintSegments.map((seg, idx) => {
                if (!seg.phrase) {
                  return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
                }
                const tipKey = `${idx}-${seg.phrase.en}`;
                const isOpen = activeHintTooltipKey === tipKey;
                const alreadyUsed = matchedPhrases.has(seg.phrase.en);
                return (
                  <span
                    key={tipKey}
                    className="relative inline"
                    onMouseEnter={() => setActiveHintTooltipKey(tipKey)}
                    onMouseLeave={() =>
                      setActiveHintTooltipKey((cur) => (cur === tipKey ? null : cur))
                    }
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setActiveHintTooltipKey((cur) => (cur === tipKey ? null : tipKey))
                      }
                      className={`inline font-inherit text-left border-b-2 border-dotted px-0.5 transition-colors cursor-pointer ${
                        alreadyUsed
                          ? 'border-[#2c5e3b] bg-[#2c5e3b]/10 text-[#1C1917]'
                          : 'border-[#A67C37] bg-[#A67C37]/12 hover:bg-[#A67C37]/25 text-[#1C1917]'
                      }`}
                    >
                      {seg.text}
                    </button>
                    {isOpen && (
                      <span
                        role="tooltip"
                        className="absolute left-0 bottom-full mb-2 z-40 w-64 p-2.5 bg-[#1C1917] text-[#F4EFE6] border border-[#A67C37] shadow-[3px_3px_0px_#A67C37] text-left block pointer-events-auto"
                      >
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-[#d9b574] mb-0.5">
                          Gợi ý diễn đạt tự nhiên
                        </span>
                        <span className="block font-serif font-bold text-sm text-[#fbf6e8]">
                          {seg.phrase.en}
                        </span>
                        <span className="block font-dm text-xs text-[#d6ccb9] mt-0.5">
                          ≈ {seg.phrase.vi}
                        </span>
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* COLLAPSIBLE OPTIONAL HINT NOTEBOOK DRAWER */}
        <div className="border-[1.5px] border-[#2b2418] bg-[#fbf6e8] shadow-[3px_3px_0px_#2b2418]">
          <button
            type="button"
            onClick={onToggleNotebook}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#f2ead6] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-[#A67C37] shrink-0" />
              <div className="min-w-0">
                <span className="block font-oswald font-bold uppercase tracking-wider text-xs text-[#1C1917]">
                  Sổ tay gợi ý ({story.phrases.length} cụm)
                </span>
                <span className="block font-dm text-[11px] text-[#6d604e] truncate">
                  Gợi ý tùy chọn
                </span>
              </div>
            </div>
            {isNotebookOpen ? (
              <ChevronUp className="w-4 h-4 text-[#2b2418] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#2b2418] shrink-0" />
            )}
          </button>

          {isNotebookOpen && (
            <div className="border-t border-[#2b2418]/25 p-3.5 max-h-72 overflow-y-auto [overscroll-behavior:contain] space-y-2 bg-[#F4EFE6]/60">
              <div className="grid grid-cols-1 gap-1.5">
                {story.phrases.map((phrase, idx) => {
                  const used = matchedPhrases.has(phrase.en);
                  const isChunkSaved = savedChunks.some((c) => c.en === phrase.en);
                  return (
                    <div
                      key={`${phrase.en}-${idx}`}
                      className={`px-2.5 py-2 border text-xs flex items-start justify-between gap-2 ${
                        used
                          ? 'bg-[#eef4ee] border-[#2c5e3b]/50'
                          : 'bg-[#fbf6e8] border-[#2b2418]/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-serif font-bold text-[13px] text-[#1C1917] block">
                          {phrase.en}
                        </span>
                        <span className="font-dm text-[#5e5140] block">{phrase.vi}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {used && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-[#2c5e3b] text-[#F4EFE6] font-mono text-[10px] font-bold">
                            <Check className="w-3 h-3" />
                            Đã dùng
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleSavedChunk(phrase)}
                          title={isChunkSaved ? 'Bỏ lưu cụm từ' : 'Lưu cụm từ vào hồ sơ'}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 border font-mono text-[10px] font-bold cursor-pointer transition-colors ${
                            isChunkSaved
                              ? 'bg-[#A67C37] text-[#F4EFE6] border-[#2b2418]'
                              : 'bg-[#F4EFE6] text-[#5e5140] border-[#2b2418]/30 hover:border-[#A67C37]'
                          }`}
                        >
                          <Bookmark className="w-2.5 h-2.5" />
                          {isChunkSaved ? 'Đã lưu' : 'Lưu'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }
);
SourceArticleColumn.displayName = 'SourceArticleColumn';

export const TranslationDeskPage: React.FC<TranslationDeskPageProps> = ({
  onBackToDashboard,
  onStoryOpenChange,
  isSidebarHidden = false,
  onToggleSidebar
}) => {
  // Dataset state (dynamically fetched at runtime and cached in memory — never inlined)
  const [dataset, setDataset] = useState<TranslationDataset | null>(() => cachedTranslationDataset);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(() => !cachedTranslationDataset);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Persisted drafts & completion map (backed by synchronous ref for race-free cloud sync)
  const [draftStore, setDraftStore] = useState<DraftStoreMap>(() => loadDraftStore());
  const draftStoreRef = useRef<DraftStoreMap>(draftStore);
  draftStoreRef.current = draftStore;

  // View A filters, pagination & bookmarks
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);
  const [bookmarkedIds, setBookmarkedIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem('master_english_translation_bookmarks_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
    } catch {
      return [];
    }
  });

  const toggleBookmark = useCallback((storyId: number) => {
    setBookmarkedIds((prev) => {
      const isNowBookmarked = !prev.includes(storyId);
      const next = isNowBookmarked
        ? [...prev, storyId]
        : prev.filter((id) => id !== storyId);
      try {
        localStorage.setItem('master_english_translation_bookmarks_v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      const existing = loadDraftStore()[String(storyId)];
      const storyMeta = cachedTranslationDataset?.paragraphs?.find((s) => s.id === storyId);
      const status: 'not_started' | 'in_progress' | 'completed' = existing?.completed
        ? 'completed'
        : existing?.text?.trim()
          ? 'in_progress'
          : 'not_started';
      void syncTranslationProgressRecord({
        articleId: storyId,
        category: storyMeta?.group || existing?.category || 'general',
        level: storyMeta?.level || existing?.level || 'B2',
        status,
        isBookmarked: isNowBookmarked,
        userDraft: existing?.text || '',
        aiFeedback: existing?.aiReview ?? null,
        savedChunks: existing?.savedChunks || [],
        score: existing?.score ?? null,
        completedAt: existing?.completedAt ?? null
      });
      return next;
    });
  }, []);

  // View B active story & writing desk state
  const [activeStoryId, setActiveStoryId] = useState<number | null>(null);
  const [currentDraftText, setCurrentDraftText] = useState<string>('');
  const [currentWordCount, setCurrentWordCount] = useState<number>(0);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved_pending' | 'synced'>('saved_pending');
  const [isMuted, setIsMuted] = useState<boolean>(() => loadMutedPreference());

  // Bàn phím ảo riêng tư: mặc định tắt, chỉ chủ tài khoản mới bật được (Alt+Shift+K hoặc nhấn 3 lần lọ mực)
  const isSecretKbOwner =
    (getActiveAuthUser()?.email || '').trim().toLowerCase() === OWNER_EMAIL.toLowerCase();
  const [showSecretTypingDesk, setShowSecretTypingDesk] = useState<boolean>(() => {
    try {
      return (
        (getActiveAuthUser()?.email || '').trim().toLowerCase() === OWNER_EMAIL.toLowerCase() &&
        localStorage.getItem('me_secret_trans_kb') === 'true'
      );
    } catch {
      return false;
    }
  });
  const handlePaperKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isTypingDeskOpenRef.current) {
      const nativeEvt = e.nativeEvent ?? (e as unknown as KeyboardEvent);
      typingDeskRef.current?.handleKeyDown(nativeEvt);
    }
  }, []);

  const handlePaperKeyUp = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isTypingDeskOpenRef.current) {
      const nativeEvt = e.nativeEvent ?? (e as unknown as KeyboardEvent);
      typingDeskRef.current?.handleKeyUp(nativeEvt);
    }
  }, []);

  useEffect(() => {
    ensurePointerTactileDelegate();
  }, []);

  const toggleSecretTypingDesk = useCallback(() => {
    setShowSecretTypingDesk((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('me_secret_trans_kb', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!isSecretKbOwner) return;
    const onHotkey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyK') {
        e.preventDefault();
        toggleSecretTypingDesk();
      }
    };
    window.addEventListener('keydown', onHotkey);
    return () => window.removeEventListener('keydown', onHotkey);
  }, [isSecretKbOwner, toggleSecretTypingDesk]);

  const handleSecretInkwellClick = useCallback(() => {
    const now = Date.now();
    const times = inkClickTimesRef.current.filter((t) => now - t <= 800);
    times.push(now);
    if (times.length >= 3) {
      inkClickTimesRef.current = [];
      toggleSecretTypingDesk();
    } else {
      inkClickTimesRef.current = times;
    }
  }, [toggleSecretTypingDesk]);
  const isTypingDeskOpen = isSecretKbOwner && showSecretTypingDesk;
  const isTypingDeskOpenRef = useRef<boolean>(isTypingDeskOpen);
  isTypingDeskOpenRef.current = isTypingDeskOpen;
  useEffect(() => {
    if (isTypingDeskOpen && activeStoryId !== null) {
      window.requestAnimationFrame(() => {
        typingDeskRef.current?.refreshLayout();
      });
    }
  }, [isTypingDeskOpen, activeStoryId]);

  useEffect(() => {
    onStoryOpenChange?.(activeStoryId !== null);
  }, [activeStoryId, onStoryOpenChange]);

  // Listen for two-way cloud sync events to reload drafts & bookmarks cleanly
  useEffect(() => {
    const handleCloudSynced = () => {
      const reloadedStore = loadDraftStore();
      draftStoreRef.current = reloadedStore;
      setDraftStore(reloadedStore);
      try {
        const rawBm = localStorage.getItem('master_english_translation_bookmarks_v1');
        if (rawBm) {
          const parsed = JSON.parse(rawBm);
          if (Array.isArray(parsed)) {
            setBookmarkedIds(parsed.filter((id) => typeof id === 'number'));
          }
        }
      } catch {
        // Ignore
      }
      const openId = latestDraftRef.current.storyId;
      if (openId !== null && reloadedStore[String(openId)]) {
        const syncedRec = reloadedStore[String(openId)];
        const syncedText = syncedRec.text || '';
        const syncedTs =
          typeof syncedRec.updatedAt === 'number'
            ? syncedRec.updatedAt
            : Date.parse(String(syncedRec.updatedAt || '')) || 0;
        if (
          syncedText &&
          (!latestDraftRef.current.text.trim() ||
            (!isDirtySinceOpenRef.current && syncedTs > latestDraftRef.current.updatedAtMs))
        ) {
          setCurrentDraftText(syncedText);
          setCurrentWordCount(countWords(syncedText));
          latestDraftRef.current = {
          storyId: openId,
          text: syncedText,
          wordCount: countWords(syncedText),
          updatedAtMs: syncedTs
        };
          paperRef.current?.setText(syncedText);
        }
      }
      if (dataRepository.getSnapshot().syncStatus === 'synced') {
        setSaveStatus('synced');
      }
    };
    window.addEventListener('master-english-cloud-synced', handleCloudSynced);
    return () => window.removeEventListener('master-english-cloud-synced', handleCloudSynced);
  }, []);

  // View B optional helpers
  const [isHintModeOn, setIsHintModeOn] = useState<boolean>(false);
  const [isNotebookOpen, setIsNotebookOpen] = useState<boolean>(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState<boolean>(false);
  const [confirmResetDraft, setConfirmResetDraft] = useState<boolean>(false);

  // AI editorial review & Live Red-Pen Proofreader state
  const [isEvaluatingAi, setIsEvaluatingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isRedPenMode, setIsRedPenMode] = useState<boolean>(false);

  useEffect(() => {
    setIsRedPenMode(false);
  }, [activeStoryId]);

  const paperRef = useRef<PencilPaperHandle | null>(null);
  const typingDeskRef = useRef<TypingDeskStageHandle | null>(null);
  const inkClickTimesRef = useRef<number[]>([]);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtySinceOpenRef = useRef<boolean>(false);
  const latestDraftRef = useRef<{
    storyId: number | null;
    text: string;
    wordCount: number;
    updatedAtMs: number;
  }>({
    storyId: null,
    text: '',
    wordCount: 0,
    updatedAtMs: 0
  });
  const activeStoryIdRef = useRef<number | null>(activeStoryId);
  activeStoryIdRef.current = activeStoryId;
  const bookmarkedIdsRef = useRef<number[]>(bookmarkedIds);
  bookmarkedIdsRef.current = bookmarkedIds;

  // Fetch /data_all_50.json dynamically at runtime with in-memory caching
  const fetchDataset = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && cachedTranslationDataset) {
      setDataset(cachedTranslationDataset);
      setIsLoadingData(false);
      setLoadError(null);
      return;
    }

    setIsLoadingData(true);
    setLoadError(null);
    try {
      if (forceRefresh || !inFlightDatasetPromise) {
        inFlightDatasetPromise = (async () => {
          const resp = await fetch('/data_all_50.json', { cache: 'default' });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const json = (await resp.json()) as TranslationDataset;
          if (!json || !Array.isArray(json.paragraphs)) {
            throw new Error('Dữ liệu bài tập không đúng định dạng.');
          }
          cachedTranslationDataset = json;
          return json;
        })();
      }
      const json = await inFlightDatasetPromise;
      setDataset(json);
    } catch (err) {
      inFlightDatasetPromise = null;
      setLoadError(
        err instanceof Error
          ? `Không thể tải kho 50 bài luyện dịch (${err.message}).`
          : 'Không thể tải kho 50 bài luyện dịch.'
      );
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchDataset(false);
  }, [fetchDataset]);

  // Flush pending auto-save synchronously on unmount, beforeunload, pagehide, blur, and visibilitychange
  const flushDraftImmediate = useCallback((syncUiState: boolean) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const { storyId, text, wordCount } = latestDraftRef.current;
    if (storyId !== null && isDirtySinceOpenRef.current) {
      const latest = { ...loadDraftStore(), ...draftStoreRef.current };
      const key = String(storyId);
      const existing = latest[key];
      const nextRecord: StoryDraftRecord = {
        ...existing,
        text,
        updatedAt: Date.now(),
        completed: existing?.completed ?? false,
        completedAt: existing?.completedAt ?? null,
        savedChunks: existing?.savedChunks ?? [],
        score: existing?.score ?? null,
        category: existing?.category || 'general',
        level: existing?.level || 'B2',
        aiReview: existing?.aiReview ?? null
      };
      latest[key] = nextRecord;
      draftStoreRef.current = latest;
      saveDraftStore(latest);
      isDirtySinceOpenRef.current = false;

      if (syncUiState) {
        startTransition(() => {
          setDraftStore(latest);
          if (activeStoryIdRef.current === storyId) {
            setCurrentDraftText(text);
            setCurrentWordCount(wordCount);
            setSaveStatus('saved_pending');
          }
        });
      }
    }
  }, []);

  useEffect(() => {
    const onUnloadFlush = () => flushDraftImmediate(false);
    const unregister = registerImmediateUnloadFlush(onUnloadFlush);
    return () => {
      unregister();
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (cloudSyncTimerRef.current) {
        clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
      flushDraftImmediate(false);
    };
  }, [flushDraftImmediate]);

  const stories = dataset?.paragraphs || [];
  const storiesRef = useRef<TranslationStory[]>(stories);
  storiesRef.current = stories;
  const topicGroups = useMemo(() => {
    if (dataset?.meta?.groups?.length) {
      return dataset.meta.groups.map((g) => g.name);
    }
    return Array.from(new Set(stories.map((s) => s.group)));
  }, [dataset, stories]);

  const activeStory = useMemo(
    () => stories.find((s) => s.id === activeStoryId) || null,
    [stories, activeStoryId]
  );

  const activeRecord: StoryDraftRecord | undefined =
    activeStoryId !== null ? draftStore[String(activeStoryId)] : undefined;

  // Summary counts for View A header
  const archiveStats = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    for (const st of stories) {
      const status = getStoryProgressStatus(draftStore[String(st.id)]);
      if (status === 'completed') completed++;
      else if (status === 'draft') inProgress++;
    }
    return { total: stories.length, completed, inProgress };
  }, [stories, draftStore]);

  // Filtered stories for View A (180ms debounced search + memoized)
  const filteredStories = useMemo(() => {
    const q = debouncedSearchQuery.trim();
    const qNorm = normalizeVietnamese(q);

    return stories.filter((story) => {
      if (selectedGroup !== 'ALL' && story.group !== selectedGroup) return false;
      if (selectedLevel !== 'ALL' && story.level !== selectedLevel) return false;

      const status = getStoryProgressStatus(draftStore[String(story.id)]);
      if (progressFilter !== 'all' && status !== progressFilter) return false;

      if (qNorm) {
        const idMatch = `#${story.id}`.includes(q) || String(story.id) === q;
        const viTitleMatch = normalizeVietnamese(story.title_vi).includes(qNorm);
        const enTitleMatch = story.title_en.toLowerCase().includes(qNorm);
        const groupMatch = normalizeVietnamese(story.group).includes(qNorm);
        if (!idMatch && !viTitleMatch && !enTitleMatch && !groupMatch) return false;
      }

      return true;
    });
  }, [stories, debouncedSearchQuery, selectedGroup, selectedLevel, progressFilter, draftStore]);

  const ITEMS_PER_PAGE = 12;
  const totalPages = Math.max(1, Math.ceil(filteredStories.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery, selectedGroup, selectedLevel, progressFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedStories = useMemo(() => {
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredStories.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredStories, currentPage]);

  // Commit draft synchronously to localStorage + ref, then safely sync complete record to cloud
  const persistStoryDraft = useCallback(
    (
      storyId: number,
      text: string,
      patch?: Partial<StoryDraftRecord>,
      options?: { syncToCloud?: boolean; syncWordCount?: number }
    ) => {
      const shouldSyncCloud = options?.syncToCloud !== false;
      const storyMeta = storiesRef.current.find((s) => s.id === storyId);
      const isBookmarked = bookmarkedIdsRef.current.includes(storyId);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      const key = String(storyId);
      const prevStore = { ...loadDraftStore(), ...draftStoreRef.current };
      const current = prevStore[key];
      const nextCompleted =
        patch?.completed !== undefined ? patch.completed : (current?.completed ?? false);
      const nextAiReview =
        patch?.aiReview !== undefined ? patch.aiReview : (current?.aiReview ?? null);
      const nextSavedChunks =
        patch?.savedChunks !== undefined ? patch.savedChunks : (current?.savedChunks ?? []);
      const nextScore =
        patch?.score !== undefined
          ? patch.score
          : nextAiReview?.estimatedLevel
            ? estimateNumericScoreFromLevel(nextAiReview.estimatedLevel)
            : (current?.score ?? null);

      const nextRecord: StoryDraftRecord = {
        text,
        updatedAt: nowMs,
        completed: nextCompleted,
        completedAt: nextCompleted ? (patch?.completedAt || current?.completedAt || nowIso) : null,
        savedChunks: nextSavedChunks,
        score: nextScore,
        category: storyMeta?.group || current?.category || 'general',
        level: storyMeta?.level || current?.level || 'B2',
        aiReview: nextAiReview
      };

      const nextStore: DraftStoreMap = { ...prevStore, [key]: nextRecord };
      draftStoreRef.current = nextStore;
      saveDraftStore(nextStore);

      const resolvedWc = options?.syncWordCount ?? countWords(text);
      latestDraftRef.current = {
        storyId,
        text,
        wordCount: resolvedWc,
        updatedAtMs: nowMs
      };
      isDirtySinceOpenRef.current = false;

      const applyUiCommit = () => {
        setDraftStore(nextStore);
        if (activeStoryIdRef.current === storyId) {
          setCurrentDraftText(text);
          setCurrentWordCount(resolvedWc);
          setSaveStatus('saved_pending');
        }
      };

      if (patch) {
        applyUiCommit();
      } else {
        startTransition(applyUiCommit);
      }

      if (!shouldSyncCloud) {
        return;
      }

      const status: 'not_started' | 'in_progress' | 'completed' = nextRecord.completed
        ? 'completed'
        : text.trim().length > 0
          ? 'in_progress'
          : 'not_started';

      void (async () => {
        const isAuthed = await isCloudUserAuthenticated();
        if (!isAuthed) {
          setSaveStatus('saved_pending');
          return;
        }
        const ok = await syncTranslationProgressRecord({
          articleId: storyId,
          category: nextRecord.category || storyMeta?.group || 'general',
          level: nextRecord.level || storyMeta?.level || 'B2',
          status,
          isBookmarked,
          userDraft: text,
          aiFeedback: nextRecord.aiReview ?? null,
          savedChunks: nextRecord.savedChunks || [],
          score: nextRecord.score ?? null,
          completedAt: nextRecord.completedAt ?? null
        });
        setSaveStatus(ok ? 'synced' : 'saved_pending');
      })();
    },
    []
  );

  // Toggle a saved chunk inside the active story
  const handleToggleSavedChunk = useCallback(
    (phrase: TranslationPhrase) => {
      if (activeStoryId === null) return;
      const currentChunks = activeRecord?.savedChunks || [];
      const exists = currentChunks.some((c) => c.en === phrase.en);
      const nextChunks = exists
        ? currentChunks.filter((c) => c.en !== phrase.en)
        : [...currentChunks, { en: phrase.en, vi: phrase.vi }];
      persistStoryDraft(activeStoryId, latestDraftRef.current.text || currentDraftText, {
        savedChunks: nextChunks
      });
    },
    [activeStoryId, activeRecord?.savedChunks, currentDraftText, persistStoryDraft]
  );

  // Open story into View B
  const handleOpenStory = useCallback(
    (story: TranslationStory) => {
      flushDraftImmediate(false);
      scheduleSharedStudioAudioContext(undefined, 20);
      const latestStore = { ...loadDraftStore(), ...draftStoreRef.current };
      const existing = latestStore[String(story.id)];
      const savedText = existing?.text || '';
      const savedWc = countWords(savedText);
      const savedTs =
        typeof existing?.updatedAt === 'number'
          ? existing.updatedAt
          : Date.parse(String(existing?.updatedAt || '')) || 0;
      const repoSnap = dataRepository.getSnapshot();

      runSmoothViewTransition(() => {
        setActiveStoryId(story.id);
        setCurrentDraftText(savedText);
        setCurrentWordCount(savedWc);
        isDirtySinceOpenRef.current = false;
        latestDraftRef.current = {
          storyId: story.id,
          text: savedText,
          wordCount: savedWc,
          updatedAtMs: savedTs
        };
        setSaveStatus(
          repoSnap.authState === 'authenticated' && repoSnap.syncStatus === 'synced'
            ? 'synced'
            : 'saved_pending'
        );
        setIsHintModeOn(false);
        setIsNotebookOpen(false);
        setIsReferenceOpen(false);
        setConfirmResetDraft(false);
        setAiError(null);
        window.scrollTo({ top: 0, behavior: 'auto' });
      });
    },
    [flushDraftImmediate]
  );

  // Return to View A (flushing any debounced draft)
  const handleBackToArchive = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    if (activeStoryIdRef.current !== null && isDirtySinceOpenRef.current) {
      persistStoryDraft(activeStoryIdRef.current, latestDraftRef.current.text, undefined, {
        syncWordCount: latestDraftRef.current.wordCount
      });
    }
    isDirtySinceOpenRef.current = false;
    latestDraftRef.current = { storyId: null, text: '', wordCount: 0, updatedAtMs: 0 };
    runSmoothViewTransition(() => {
      setActiveStoryId(null);
      setConfirmResetDraft(false);
      setAiError(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }, [persistStoryDraft]);

  // Zero-re-render keystroke handler: updates ref immediately, commits UI + localStorage only after 300ms trailing pause
  const handlePaperChange = useCallback(
    (text: string, wordCount: number) => {
      const targetId = activeStoryIdRef.current;
      if (targetId === null) return;
      isDirtySinceOpenRef.current = true;
      latestDraftRef.current = {
        storyId: targetId,
        text,
        wordCount,
        updatedAtMs: Date.now()
      };

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (cloudSyncTimerRef.current) clearTimeout(cloudSyncTimerRef.current);

      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        const latest = latestDraftRef.current;
        if (latest.storyId === targetId) {
          persistStoryDraft(targetId, latest.text, undefined, {
            syncToCloud: false,
            syncWordCount: latest.wordCount
          });
        }
      }, AUTO_SAVE_DEBOUNCE_MS);

      cloudSyncTimerRef.current = setTimeout(() => {
        cloudSyncTimerRef.current = null;
        const latest = latestDraftRef.current;
        if (latest.storyId === targetId) {
          persistStoryDraft(targetId, latest.text, undefined, {
            syncToCloud: true,
            syncWordCount: latest.wordCount
          });
        }
      }, 1000);
    },
    [persistStoryDraft]
  );

  // Flush trailing debounce immediately when user blurs the manuscript paper
  const handlePaperBlur = useCallback(() => {
    flushDraftImmediate(true);
  }, [flushDraftImmediate]);

  // Toggle pencil sound
  const handleToggleMuted = () => {
    setIsMuted((prev) => {
      const next = !prev;
      paperRef.current?.setMuted(next);
      try {
        window.localStorage.setItem(MUTED_STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  // Toggle completed flag (Optimistic UI: updates button & progress immediately, syncs in background)
  const handleToggleCompleted = () => {
    if (activeStoryId === null) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const liveText =
      latestDraftRef.current.storyId === activeStoryId ? latestDraftRef.current.text : currentDraftText;
    const liveWordCount = countWords(liveText);
    const nextCompleted = !(activeRecord?.completed ?? false);
    persistStoryDraft(activeStoryId, liveText, {
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null
    }, { syncWordCount: liveWordCount });
    if (nextCompleted) {
      triggerCompletionFireworks();
      void logStudyActivity({
        module: 'translation_desk',
        action: 'article_completed',
        referenceId: `article_${activeStoryId}`,
        durationSeconds: Math.max(60, liveWordCount * 3),
        metadata: {
          title: activeStory?.title_vi || `Bài #${activeStoryId}`,
          level: activeStory?.level || 'B2',
          wordCount: liveWordCount
        }
      });
    }
  };

  // Reset draft
  const handleConfirmReset = () => {
    if (activeStoryId === null) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (cloudSyncTimerRef.current) {
      clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = null;
    }
    paperRef.current?.setText('');
    setCurrentDraftText('');
    setCurrentWordCount(0);
    isDirtySinceOpenRef.current = false;
    latestDraftRef.current = {
      storyId: activeStoryId,
      text: '',
      wordCount: 0,
      updatedAtMs: Date.now()
    };
    persistStoryDraft(activeStoryId, '', { completed: false, aiReview: null }, { syncWordCount: 0 });
    setConfirmResetDraft(false);
    setAiError(null);
    setIsRedPenMode(false);
  };

  // Apply a single Red-Pen Chief Editor suggestion directly into the manuscript
  const handleApplyRedPenSuggestion = (original: string, replacement: string) => {
    if (activeStoryId === null || !original || !replacement) return;
    const baseText =
      latestDraftRef.current.storyId === activeStoryId
        ? latestDraftRef.current.text
        : currentDraftText;
    const escaped = original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextText = baseText.replace(new RegExp(escaped, 'i'), replacement);
    if (nextText === baseText) return;

    const nextWords = countWords(nextText);
    setCurrentDraftText(nextText);
    setCurrentWordCount(nextWords);
    paperRef.current?.setText(nextText);
    latestDraftRef.current = {
      storyId: activeStoryId,
      text: nextText,
      wordCount: nextWords,
      updatedAtMs: Date.now()
    };
    persistStoryDraft(activeStoryId, nextText, undefined, { syncWordCount: nextWords });
  };

  const deferredDraftText = useDeferredValue(currentDraftText);

  // Pre-compile phrase RegExps once per activeStory so typing checks never allocate RegExp objects
  const compiledStoryPhrases = useMemo(() => {
    if (!activeStory) return [];
    const list: { en: string; rx: RegExp }[] = [];
    for (const p of activeStory.phrases) {
      if (!p.match) continue;
      try {
        list.push({ en: p.en, rx: new RegExp(p.match, 'i') });
      } catch {
        // Ignore invalid regex patterns safely
      }
    }
    return list;
  }, [activeStory]);

  // Client-side optional phrase bonus matcher (runs in chunked requestIdleCallback off typing frames)
  const matchedPhrases = useIdleMatchedPhrases(compiledStoryPhrases, deferredDraftText);

  // Vietnamese Hint Mode highlighted segments
  const viHintSegments = useMemo(() => {
    if (!activeStory) return [];
    if (!isHintModeOn) return [{ text: activeStory.vi }];
    return buildVietnameseHintSegments(activeStory.vi, activeStory.phrases);
  }, [activeStory, isHintModeOn]);

  const handleToggleHintMode = useCallback(() => {
    setIsHintModeOn((prev) => !prev);
  }, []);

  const handleToggleNotebook = useCallback(() => {
    setIsNotebookOpen((prev) => !prev);
  }, []);

  const initialStoryDraft = useMemo(() => {
    if (activeStoryId === null) return '';
    return draftStoreRef.current[String(activeStoryId)]?.text || '';
  }, [activeStoryId]);

  const handleProfilerRender = useCallback<React.ProfilerOnRenderCallback>((id) => {
    if (import.meta.env.DEV) {
      window.__meDevTelemetry?.recordProfilerCommit(id);
    }
  }, []);

  // Reference translation highlighted segments
  const enReferenceSegments = useMemo(() => {
    if (!activeStory || !isReferenceOpen) return [];
    return buildEnglishReferenceSegments(activeStory.en, activeStory.phrases);
  }, [activeStory, isReferenceOpen]);

  // Submit draft to existing server-side Gemini endpoint (/api/ai-harness)
  const handleRequestAiReview = async () => {
    if (!activeStory) return;
    const liveDraft =
      latestDraftRef.current.storyId === activeStory.id
        ? latestDraftRef.current.text
        : currentDraftText;
    const trimmedDraft = liveDraft.trim();
    if (countWords(trimmedDraft) < 10) {
      setAiError('Bản thảo còn quá ngắn. Hãy viết ít nhất 10 từ tiếng Anh để Bàn Biên Tập AI có thể nhận xét chi tiết.');
      return;
    }

    setIsEvaluatingAi(true);
    setAiError(null);

    const systemInstruction = `Bạn là Tổng Biên Tập Bàn Biên Dịch của tờ báo học thuật MASTER English.
Nhiệm vụ của bạn là chấm chữa bài luyện dịch tự do Việt -> Anh của học viên dựa trên BẢN TIN GỐC TIẾNG VIỆT.
NGUYÊN TẮC BẮT BUỘC:
1. Tôn trọng tuyệt đối giọng văn, cách chọn từ và cách diễn đạt tự nhiên riêng của học viên. KHÔNG BAO GIỜ ép học viên phải viết giống một bản dịch mẫu cố định nào.
2. Nếu học viên diễn đạt khác bản mẫu nhưng tự nhiên, đúng ngữ pháp và sát nghĩa bản gốc tiếng Việt, hãy khen ngợi và ghi nhận.
3. Trả lời hoàn toàn bằng tiếng Việt rõ ràng, súc tích, mang tinh thần khích lệ như một biên tập viên tận tâm.
4. Trả về DUY NHẤT một JSON object hợp lệ (không thêm văn bản thừa bên ngoài JSON) theo đúng cấu trúc:
{
  "estimatedLevel": "B1 | B1+ | B2 | B2+ | C1",
  "overallSummary": "2-3 câu đánh giá tổng quan về mạch văn, phong cách và lý do ước lượng trình độ.",
  "completenessAndMeaning": "2-3 câu đánh giá độ đầy đủ và sát ý so với bản tin gốc tiếng Việt (chỉ rõ chi tiết nào bị sót hoặc dịch chưa sát nếu có).",
  "grammarAndNaturalness": [
    "Câu/cụm gốc của học viên -> Cách sửa tự nhiên hơn (giải thích ngắn gọn bằng tiếng Việt)"
  ],
  "optionalVocabUpgrades": [
    "Gợi ý diễn đạt tự nhiên hơn (tùy chọn, phù hợp giọng văn của học viên)"
  ],
  "redPenAnnotations": [
    {
      "original": "Cụm từ NGUYÊN VĂN trích chính xác 100% từ bản thảo tiếng Anh của học viên (tối đa 3-7 từ)",
      "replacement": "Cụm nâng cấp tự nhiên chuẩn Band 7.5–8.5",
      "reasonVi": "Giải thích ngắn gọn 1 câu bằng tiếng Việt vì sao nên sửa",
      "severity": "grammar | naturalness | upgrade"
    }
  ]
}
(Trả về 2–5 mục tiêu biểu nhất trong redPenAnnotations, mỗi "original" phải xuất hiện đúng nguyên văn trong bản thảo của học viên.)`;

    const prompt = `Tiêu đề bài gốc (#${activeStory.id} — Mục tiêu ${activeStory.level}): ${activeStory.title_vi}
Chủ đề: ${activeStory.group}

--- BẢN TIN GỐC (TIẾNG VIỆT) ---
${activeStory.vi}

--- BẢN THẢO TIẾNG ANH CỦA HỌC VIÊN ---
${trimmedDraft}

Hãy chấm chữa theo đúng 4 mục JSON yêu cầu.`;

    try {
      const resp = await fetch('/api/ai-harness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          systemInstruction,
          routedModel: 'gemini-2.5-flash',
          enableTools: false,
          jsonMode: true
        })
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        if (
          resp.status === 503 ||
          resp.status === 401 ||
          errBody?.error === 'GEMINI_API_KEY_NOT_CONFIGURED' ||
          errBody?.error === 'GEMINI_API_KEY_INVALID'
        ) {
          throw new Error(
            errBody?.message ||
              'Bàn Biên Tập AI chưa có khóa Gemini API hợp lệ trong Settings > Secrets. Bạn vẫn có thể đối chiếu với Bản dịch tham khảo bên cạnh.'
          );
        }
        throw new Error(errBody?.message || `Máy chủ phản hồi lỗi (${resp.status}).`);
      }

      const data = await resp.json();
      const rawText = typeof data?.text === 'string' ? data.text : '';
      if (!rawText.trim()) {
        throw new Error('Bàn Biên Tập AI không trả về nội dung nhận xét. Vui lòng thử lại.');
      }

      const parsedReview = parseAiReviewResponse(rawText);
      const numericScore = estimateNumericScoreFromLevel(parsedReview.estimatedLevel);
      persistStoryDraft(activeStory.id, liveDraft, {
        aiReview: parsedReview,
        score: numericScore
      });
      setIsRedPenMode(true);
      void logStudyActivity({
        module: 'translation_desk',
        action: 'ai_review_received',
        referenceId: `article_${activeStory.id}`,
        durationSeconds: Math.max(45, currentWordCount * 2),
        metadata: {
          title: activeStory.title_vi,
          estimatedLevel: parsedReview.estimatedLevel,
          score: numericScore
        }
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Bàn Biên Tập AI lúc này. Vui lòng thử lại sau.'
      );
    } finally {
      setIsEvaluatingAi(false);
    }
  };

  // =========================================================================
  // LOADING / ERROR STATES
  // =========================================================================
  if (isLoadingData) {
    return (
      <div className="w-full space-y-5">
        <div className="h-28 border border-[#1C1917]/20 bg-[#F4EFE6] p-6 space-y-3 rounded-none">
          <div className="h-4 w-48 editorial-skeleton-block" />
          <div className="h-7 w-72 max-w-full editorial-skeleton-block" />
        </div>
        <EditorialCardGridSkeleton count={6} columnsClass="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
      </div>
    );
  }

  if (loadError || !dataset) {
    return (
      <div className="w-full border-2 border-[#2b2418] bg-[#fbf6e8] p-8 shadow-[4px_4px_0px_#2b2418] text-center space-y-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#B32624]">
          LỖI NẠP DỮ LIỆU BÀN BIÊN DỊCH
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#1C1917]">
          Chưa thể mở kho 50 bài luyện dịch
        </h2>
        <p className="text-sm font-dm text-[#51483D] max-w-md mx-auto">
          {loadError || 'Tệp dữ liệu /data_all_50.json tạm thời không khả dụng.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => fetchDataset(true)}
            className="px-4 py-2 bg-[#B32624] hover:bg-[#911d1b] text-[#F4EFE6] border-[1.5px] border-[#2b2418] shadow-[2px_2px_0px_#2b2418] font-oswald uppercase tracking-wider text-sm font-bold cursor-pointer"
          >
            Thử tải lại
          </button>
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-4 py-2 bg-[#F4EFE6] hover:bg-[#ebe2d0] text-[#1C1917] border-[1.5px] border-[#2b2418] font-dm text-sm font-semibold cursor-pointer"
            >
              Về Trang Nhất
            </button>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: SPLIT-SCREEN WRITING DESK
  // =========================================================================
  const wrapWithDevInstrumentation = (content: React.ReactNode) => {
    if (import.meta.env.DEV) {
      return (
        <>
          <Profiler id="TranslationDeskPage" onRender={handleProfilerRender}>
            {content}
          </Profiler>
          <DevFpsOverlay />
        </>
      );
    }
    return <>{content}</>;
  };

  if (activeStory) {
    const isCompleted = Boolean(activeRecord?.completed);
    const aiReview = activeRecord?.aiReview || null;
    const wordRatio = Math.min(100, Math.round((currentWordCount / Math.max(1, activeStory.en_words)) * 100));

    return wrapWithDevInstrumentation(
      <div className="w-full space-y-4 editorial-view-enter">
        {/* TOP SLIM EDITORIAL TOOLBAR (SOLID PAPER — NO BACKDROP-BLUR) */}
        <div className="sticky top-2 z-30 border-2 border-[#2b2418] bg-[#F4EFE6] px-3.5 py-2.5 shadow-[3px_3px_0px_#2b2418]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Sidebar Toggle + Back + Story Title + Level */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {onToggleSidebar && (
                <button
                  type="button"
                  onClick={onToggleSidebar}
                  title={isSidebarHidden ? 'Mở thanh menu trái' : 'Thu gọn thanh menu trái để mở rộng bàn dịch'}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1C1917] hover:bg-[#322c27] text-[#F4EFE6] border-[1.5px] border-[#2b2418] font-dm text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  {isSidebarHidden ? (
                    <>
                      <PanelLeftOpen className="w-3.5 h-3.5 text-[#d9b574]" />
                      <span>Menu</span>
                    </>
                  ) : (
                    <>
                      <PanelLeftClose className="w-3.5 h-3.5 text-[#d9b574]" />
                      <span>Ẩn menu</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleBackToArchive}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#fbf6e8] hover:bg-[#ebe1cb] border-[1.5px] border-[#2b2418] text-[#1C1917] font-dm text-xs font-bold shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Danh sách 50 đề</span>
              </button>

              <div className="min-w-0 flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-[#1C1917] text-[#F4EFE6] font-mono text-[11px] font-bold shrink-0">
                  #{String(activeStory.id).padStart(2, '0')}
                </span>
                <span className="px-1.5 py-0.5 bg-[#A67C37]/15 border border-[#A67C37] text-[#7a5820] font-mono text-[11px] font-bold shrink-0">
                  {activeStory.level}
                </span>
                <h1 className="font-serif font-extrabold text-sm sm:text-base text-[#1C1917] truncate">
                  {activeStory.title_vi}
                </h1>
              </div>
            </div>

            {/* Right: Word Counter + Sound Toggle + Auto-save + Mark Complete */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Live Word Counter */}
              <div
                className="flex items-center gap-2 px-2.5 py-1 bg-[#fbf6e8] border border-[#2b2418]/60"
                title={`Độ dài tham khảo khoảng ${activeStory.en_words} từ`}
              >
                <span className="font-mono text-xs font-bold text-[#1C1917]">
                  {currentWordCount} <span className="text-[#786b59] font-normal">/ ~{activeStory.en_words} từ</span>
                </span>
                <span className="hidden sm:inline-block w-12 h-1.5 bg-[#e2d6be] overflow-hidden">
                  <span
                    className="block w-full h-full origin-left bg-[#A67C37] transition-transform duration-150 ease-out"
                    style={{ transform: `scaleX(${wordRatio / 100})` }}
                  />
                </span>
              </div>

              {/* Auto-save & Cloud sync indicator */}
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#6d604e] px-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    saveStatus === 'saving'
                      ? 'bg-[#A67C37] animate-pulse'
                      : saveStatus === 'synced'
                        ? 'bg-[#3f6a46]'
                        : 'bg-[#A67C37]'
                  }`}
                />
                {saveStatus === 'saving'
                  ? 'Đang lưu...'
                  : saveStatus === 'synced'
                    ? 'Đã đồng bộ'
                    : 'Đã lưu trên máy (Chờ đồng bộ)'}
              </span>

              {/* Pencil Sound Toggle */}
              <button
                type="button"
                onClick={handleToggleMuted}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border-[1.5px] border-[#2b2418] text-xs font-dm font-bold cursor-pointer transition-colors ${
                  isMuted
                    ? 'bg-[#e7decb] text-[#6a5d4c]'
                    : 'bg-[#fbf6e8] text-[#1C1917] hover:bg-[#efe6d2]'
                }`}
              >
                {isMuted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[#8a7c68]" />
                    <span>Tắt tiếng</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#A67C37]" />
                    <span>Tiếng bút chì</span>
                  </>
                )}
              </button>

              {/* Mark Complete Toggle */}
              <button
                type="button"
                onClick={handleToggleCompleted}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border-[1.5px] border-[#2b2418] text-xs font-dm font-bold cursor-pointer transition-colors ${
                  isCompleted
                    ? 'bg-[#2c5e3b] text-[#F4EFE6]'
                    : 'bg-[#fbf6e8] text-[#1C1917] hover:bg-[#efe6d2]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isCompleted ? 'Đã hoàn thành' : 'Đánh dấu hoàn thành'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* SPLIT-SCREEN WRITING DESK (44% LEFT / 56% RIGHT ON DESKTOP) */}
        <div className="flex flex-col lg:flex-row items-start gap-5">
          {/* LEFT COLUMN (44%): BẢN TIN GỐC (TIẾNG VIỆT) — MEMOIZED & CONTAINED */}
          <SourceArticleColumn
            story={activeStory}
            isHintModeOn={isHintModeOn}
            onToggleHintMode={handleToggleHintMode}
            isNotebookOpen={isNotebookOpen}
            onToggleNotebook={handleToggleNotebook}
            viHintSegments={viHintSegments}
            matchedPhrases={matchedPhrases}
            savedChunks={activeRecord?.savedChunks || EMPTY_SAVED_CHUNKS}
            onToggleSavedChunk={handleToggleSavedChunk}
          />

          {/* RIGHT COLUMN (56%): BẢN THẢO PHÓNG VIÊN + PENCIL PAPER + COMPACT TYPING DESK */}
          <section className="w-full lg:w-[56%] space-y-3.5">
            {/* Manuscript Header Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#B32624]">
                  BẢN THẢO PHÓNG VIÊN
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {aiReview && (
                  <div className="inline-flex border border-[#2b2418] bg-[#fbf6e8] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsRedPenMode(false)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors ${
                        !isRedPenMode
                          ? 'bg-[#2b2418] text-[#fbf6e8]'
                          : 'text-[#51483D] hover:bg-[#E9DCC2]'
                      }`}
                    >
                      ✍️ Bút chì
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRedPenMode(true)}
                      className={`px-2.5 py-1 text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors ${
                        isRedPenMode
                          ? 'bg-[#C92532] text-[#fbf6e8]'
                          : 'text-[#C92532] hover:bg-[#FDECEA]'
                      }`}
                    >
                      🖊️ Bút Đỏ (
                      {extractRedPenAnnotations(
                        aiReview.redPenAnnotations,
                        aiReview.grammarAndNaturalness,
                        aiReview.optionalVocabUpgrades
                      ).length}
                      )
                    </button>
                  </div>
                )}
                {!isRedPenMode && (
                  <button
                    type="button"
                    onClick={() => paperRef.current?.focus()}
                    className="text-xs font-mono font-bold text-[#A67C37] hover:text-[#2b2418] underline cursor-pointer"
                  >
                    Đặt bút viết ngay
                  </button>
                )}
              </div>
            </div>

            {/* PENCIL PAPER MANUSCRIPT OR LIVE RED-PEN PROOFREADER SHEET */}
            <div>
              {isRedPenMode && aiReview ? (
                <RedPenManuscriptSheet
                  issueLabel={`NHÁP SỐ #${String(activeStory.id).padStart(2, '0')}`}
                  draftText={currentDraftText}
                  estimatedLevel={aiReview.estimatedLevel}
                  reviewedAt={aiReview.reviewedAt}
                  annotations={extractRedPenAnnotations(
                    aiReview.redPenAnnotations,
                    aiReview.grammarAndNaturalness,
                    aiReview.optionalVocabUpgrades
                  )}
                  muted={isMuted}
                  onApplySuggestion={handleApplyRedPenSuggestion}
                  onBackToPencil={() => {
                    setIsRedPenMode(false);
                    setTimeout(() => paperRef.current?.focus(), 60);
                  }}
                />
              ) : (
                <PencilPaper
                  key={activeStory.id}
                  ref={paperRef}
                  issueLabel={`NHÁP SỐ #${String(activeStory.id).padStart(2, '0')}`}
                  headerTitle="Bản dịch của phóng viên"
                  placeholder="Bắt đầu viết bản dịch tiếng Anh của bạn tại đây…"
                  soundSrc="/pencil.mp3"
                  targetWords={activeStory.en_words}
                  value={currentDraftText}
                  initialValue={initialStoryDraft}
                  muted={isMuted}
                  compactMaxHeight={isTypingDeskOpen ? 210 : undefined}
                  onChange={handlePaperChange}
                  onBlur={handlePaperBlur}
                  onKeyDown={handlePaperKeyDown}
                  onKeyUp={handlePaperKeyUp}
                  onInkwellClick={isSecretKbOwner ? handleSecretInkwellClick : undefined}
                />
              )}
            </div>

            {/* ENCOURAGING CLIENT-SIDE OPTIONAL PHRASE BONUS TRACKER */}
            <div className="border-[1.5px] border-[#2b2418] bg-[#F4EFE6] px-3.5 py-2.5 shadow-[3px_3px_0px_#2b2418]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#A67C37]" />
                  <span className="font-oswald font-bold uppercase tracking-wider text-xs text-[#1C1917]">
                    Điểm cộng diễn đạt tự nhiên (Tùy chọn)
                  </span>
                </div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#fbf6e8] border border-[#A67C37] text-[#7a5820]">
                  +{matchedPhrases.size} / {activeStory.phrases.length} cụm mở khóa
                </span>
              </div>

              {matchedPhrases.size > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {activeStory.phrases
                    .filter((p) => matchedPhrases.has(p.en))
                    .map((p) => (
                      <span
                        key={p.en}
                        title={p.vi}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#eef4ee] border border-[#2c5e3b]/60 text-[#224b2e] font-dm text-xs font-semibold"
                      >
                        <Check className="w-3 h-3" />
                        {p.en}
                      </span>
                    ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs font-dm text-[#6d604e]">
                  Cụm từ khớp sẽ hiện tại đây.
                </p>
              )}
            </div>

            {/* ACTION BAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Primary Crimson CTA: AI Editorial Review */}
                <button
                  type="button"
                  onClick={handleRequestAiReview}
                  disabled={isEvaluatingAi}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B32624] hover:bg-[#911d1b] disabled:opacity-60 text-[#F4EFE6] border-[1.5px] border-[#2b2418] shadow-[3px_3px_0px_#2b2418] font-oswald font-bold uppercase tracking-wider text-xs sm:text-sm cursor-pointer transition-[transform,background-color,opacity] duration-150 ease-out active:translate-x-[1px] active:translate-y-[1px]"
                >
                  {isEvaluatingAi ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Bàn Biên Tập đang đọc bản thảo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Gửi Bàn Biên Tập AI chấm chữa</span>
                    </>
                  )}
                </button>

                {/* Secondary Brass-Outlined Toggle: Reference Translation */}
                <button
                  type="button"
                  onClick={() => setIsReferenceOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 border-[1.5px] shadow-[2px_2px_0px_#2b2418] font-dm font-bold text-xs sm:text-sm cursor-pointer transition-colors ${
                    isReferenceOpen
                      ? 'bg-[#A67C37] text-[#fbf6e8] border-[#2b2418]'
                      : 'bg-[#fbf6e8] text-[#7a5820] border-[#A67C37] hover:bg-[#f2e8d2]'
                  }`}
                >
                  <Newspaper className="w-4 h-4" />
                  <span>{isReferenceOpen ? 'Ẩn bản dịch tham khảo' : 'Xem bản dịch tham khảo'}</span>
                </button>
              </div>

              {/* Subtle Reset Draft Button (Inline Confirmation — no window.confirm) */}
              {!confirmResetDraft ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetDraft(true)}
                  disabled={!currentDraftText.trim()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-dm font-semibold text-[#786b59] hover:text-[#B32624] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Xóa nháp</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#fbf6e8] border border-[#B32624]">
                  <span className="text-xs font-dm font-bold text-[#B32624]">Xóa toàn bộ nháp?</span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-2 py-0.5 bg-[#B32624] text-[#F4EFE6] text-xs font-bold cursor-pointer"
                  >
                    Xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetDraft(false)}
                    className="px-2 py-0.5 bg-[#e8dec9] text-[#1C1917] text-xs font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>

            {/* OWNER-ONLY TYPING DESK PLACED DIRECTLY IN RIGHT COLUMN BELOW ACTION BUTTONS */}
            {isTypingDeskOpen && (
              <div className="w-full border-[1.5px] border-[#2b2418] bg-[#F4EFE6] p-2 shadow-[3px_3px_0px_#2b2418] [contain:layout_paint]">
                <TypingDeskStage compact ref={typingDeskRef} />
              </div>
            )}

            {/* AI ERROR MESSAGE */}
            {aiError && (
              <div className="border-[1.5px] border-[#B32624] bg-[#fdf3f2] px-4 py-3 text-xs sm:text-sm font-dm text-[#7f1d1d] flex items-start justify-between gap-3">
                <p>{aiError}</p>
                <button
                  type="button"
                  onClick={() => setAiError(null)}
                  className="text-[#7f1d1d] hover:text-[#1C1917] cursor-pointer shrink-0"
                  aria-label="Đóng thông báo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* COLLAPSIBLE REFERENCE TRANSLATION PANEL */}
            {isReferenceOpen && (
              <div className="border-2 border-[#A67C37] bg-[#fbf6e8] shadow-[4px_4px_0px_#2b2418]">
                <div className="px-4 py-2.5 bg-[#f2e8d2] border-b border-[#A67C37]/50 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#7a5820]">
                      BẢN DỊCH THAM KHẢO • {activeStory.title_en}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#7a5820]">
                    {activeStory.en_words} từ
                  </span>
                </div>
                <div className="p-4 sm:p-5 font-serif text-[15px] leading-[1.85] text-[#1C1917]">
                  {enReferenceSegments.map((seg, idx) =>
                    seg.phrase ? (
                      <mark
                        key={idx}
                        title={`${seg.phrase.en} — ${seg.phrase.vi}`}
                        className="bg-[#A67C37]/20 text-[#1C1917] px-0.5 border-b border-[#A67C37] cursor-help"
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <React.Fragment key={idx}>{seg.text}</React.Fragment>
                    )
                  )}
                </div>
              </div>
            )}

            {/* AI EDITORIAL REVIEW RESULT PANEL */}
            {aiReview && (
              <div className="border-2 border-[#2b2418] bg-[#F4EFE6] shadow-[4px_4px_0px_#2b2418]">
                <div className="px-4 py-3 bg-[#1C1917] text-[#F4EFE6] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#d9b574]" />
                    <span className="font-oswald font-bold uppercase tracking-wider text-sm">
                      PHIẾU BIÊN TẬP & CHẤM CHỮA AI
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[#B32624] text-[#F4EFE6] font-mono text-xs font-bold">
                      Ước lượng: {aiReview.estimatedLevel}
                    </span>
                    <span className="font-mono text-[11px] text-[#c7bca7]">
                      {aiReview.reviewedAt}
                    </span>
                  </div>
                </div>

                {aiReview.rawFallback ? (
                  <div className="p-5 font-dm text-sm leading-relaxed text-[#1C1917] whitespace-pre-line">
                    {aiReview.rawFallback}
                  </div>
                ) : (
                  <div className="p-5 space-y-4">
                    {/* 1. Overall & Level */}
                    <div className="border-l-4 border-[#B32624] pl-3.5">
                      <h3 className="font-oswald font-bold uppercase tracking-wider text-xs text-[#B32624] mb-1">
                        1. Đánh giá tổng quan & Ước lượng trình độ ({aiReview.estimatedLevel})
                      </h3>
                      <p className="font-dm text-sm leading-relaxed text-[#1C1917]">
                        {aiReview.overallSummary}
                      </p>
                    </div>

                    {/* 2. Completeness & Meaning */}
                    <div className="border-l-4 border-[#A67C37] pl-3.5">
                      <h3 className="font-oswald font-bold uppercase tracking-wider text-xs text-[#7a5820] mb-1">
                        2. Độ đầy đủ & sát ý so với bản gốc
                      </h3>
                      <p className="font-dm text-sm leading-relaxed text-[#1C1917]">
                        {aiReview.completenessAndMeaning}
                      </p>
                    </div>

                    {/* 3. Grammar & Naturalness */}
                    <div className="border-l-4 border-[#2b2418] pl-3.5">
                      <h3 className="font-oswald font-bold uppercase tracking-wider text-xs text-[#1C1917] mb-1.5">
                        3. Sửa lỗi ngữ pháp & diễn đạt chưa tự nhiên
                      </h3>
                      {aiReview.grammarAndNaturalness.length > 0 ? (
                        <ul className="space-y-1.5 font-dm text-sm text-[#1C1917]">
                          {aiReview.grammarAndNaturalness.map((item, idx) => (
                            <li
                              key={idx}
                              className="bg-[#fbf6e8] border border-[#2b2418]/20 px-3 py-2 leading-relaxed"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="font-dm text-sm text-[#3f6a46]">
                          Không phát hiện lỗi ngữ pháp nghiêm trọng — câu cú khá mượt và tự nhiên.
                        </p>
                      )}
                    </div>

                    {/* 4. Optional Vocabulary Upgrades */}
                    <div className="border-l-4 border-[#3f6a46] pl-3.5">
                      <h3 className="font-oswald font-bold uppercase tracking-wider text-xs text-[#2c5e3b] mb-1.5">
                        4. Gợi ý nâng cấp từ vựng (Tùy chọn)
                      </h3>
                      {aiReview.optionalVocabUpgrades.length > 0 ? (
                        <ul className="space-y-1.5 font-dm text-sm text-[#1C1917]">
                          {aiReview.optionalVocabUpgrades.map((item, idx) => (
                            <li
                              key={idx}
                              className="bg-[#fbf6e8] border border-[#2c5e3b]/25 px-3 py-2 leading-relaxed"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="font-dm text-sm text-[#5b4f3f]">
                          Vốn từ hiện tại đã phù hợp tự nhiên với ngữ cảnh câu chuyện.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW A: STORY ARCHIVE (50 STORIES) — AUTHENTIC "TRANG NHẤT" BROADSHEET MATCH
  // =========================================================================
  const draftStoryCandidate = stories.find(
    (s) => getStoryProgressStatus(draftStore[String(s.id)]) === 'draft'
  );
  const unstartedStoryCandidate = stories.find(
    (s) => getStoryProgressStatus(draftStore[String(s.id)]) === 'unstarted'
  );
  const featuredContinueStory = draftStoryCandidate
    ? { story: draftStoryCandidate, isDraft: true }
    : unstartedStoryCandidate
      ? { story: unstartedStoryCandidate, isDraft: false }
      : stories[0]
        ? { story: stories[0], isDraft: false }
        : null;

  const completionPercent =
    archiveStats.total > 0
      ? Math.round((archiveStats.completed / archiveStats.total) * 100)
      : 0;

  const getShortTopicTabLabel = (groupName: string) => {
    const norm = normalizeVietnamese(groupName);
    if (norm.includes('doi song')) return 'Đời sống';
    if (norm.includes('cong viec') || norm.includes('hoc tap')) return 'Công việc';
    if (norm.includes('di lai') || norm.includes('trai nghiem')) return 'Đi lại';
    if (norm.includes('suc khoe') || norm.includes('thoi quen')) return 'Sức khỏe';
    if (norm.includes('cong nghe') || norm.includes('xa hoi')) return 'Công nghệ';
    return groupName;
  };

  return wrapWithDevInstrumentation(
    <div className="w-full space-y-4 editorial-view-enter">
      {/* =================================================================
          1. TOP EDITORIAL MASTHEAD & SEARCH BAR (SYNCED WITH KỲ 60 TOKENS)
         ================================================================= */}
      <header className="relative w-full rounded-[2px] border-2 border-[var(--ink)] editorial-press-surface px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-[var(--shadow-hard)]">
        {/* Top Dark Masthead Rule */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-1.5 mb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-[2px] bg-[var(--ink)] text-[var(--paper-editorial)] font-mono font-bold tracking-widest text-[10px] uppercase">
              BÀN BIÊN DỊCH — KHO 50 PHÓNG SỰ ĐỜI SỐNG
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider">
            <span className="text-[var(--editorial-red-press)] font-extrabold">
              PHÒNG PHÓNG VIÊN • B1–B2
            </span>
          </div>
        </div>

        {/* Expanded Search Bar + Crimson TRA CỨU (Left) & Level Toggle (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-2.5">
          {/* Vintage Broadsheet Search Bar with Crimson TRA CỨU Button */}
          <div className="lg:col-span-9">
            <div className="flex items-center rounded-[2px] border-[1.5px] border-[var(--ink)] bg-[var(--paper-editorial)] overflow-hidden shadow-[var(--shadow-hard-sm)] h-full">
              <Search className="w-4 h-4 text-[var(--ink)] ml-3.5 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setCurrentPage(1);
                  }
                }}
                placeholder="Tra cứu tên bài, chủ đề hoặc số đề (#1–#50)..."
                className="w-full px-3 py-2 bg-transparent text-xs sm:text-sm font-dm font-medium text-[var(--ink)] placeholder-[#51483D] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 text-[var(--ink)] hover:text-[var(--editorial-red-press)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--editorial-red-press)]"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                className="px-4 py-2 bg-[var(--editorial-red-press)] hover:bg-[#A61B24] text-[var(--paper-editorial)] font-oswald font-bold text-xs sm:text-sm uppercase tracking-wider border-l-[1.5px] border-[var(--ink)] cursor-pointer shrink-0 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--paper-editorial)]"
              >
                Tra cứu
              </button>
            </div>
          </div>

          {/* Sharp Level Segmented Control (Tất cả / B1 / B2) */}
          <div className="lg:col-span-3 flex items-stretch rounded-[2px] border-[1.5px] border-[var(--ink)] bg-[var(--paper-editorial-aged)] shadow-[var(--shadow-hard-sm)] divide-x-[1.5px] divide-[var(--ink)] overflow-hidden">
            {(['ALL', 'B1', 'B2'] as const).map((lvl) => {
              const active = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`flex-1 px-3 py-2 font-oswald font-bold text-xs sm:text-sm uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--editorial-red-press)] ${
                    active
                      ? 'bg-[var(--editorial-red-press)] text-[var(--paper-editorial)]'
                      : 'bg-[var(--paper-editorial)] text-[var(--ink)] hover:bg-[var(--paper-editorial-aged)]'
                  }`}
                >
                  {lvl === 'ALL' ? 'Tất cả' : lvl}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* =================================================================
          2. FRONT-PAGE HERO & EDITORIAL PRESS LEDGER (100% SYNCED WITH KỲ 60)
         ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left (8 cols) — Main Broadsheet Hero Banner */}
        <section
          aria-label="Bàn Biên Dịch Hero Banner"
          className="lg:col-span-8 relative overflow-hidden border border-[#1c1917] bg-[#F4EFE6] shadow-[4px_4px_0_#1c1917] aspect-[16/7] min-h-[240px] flex flex-col justify-center"
        >
          {/* Full-Bleed Vintage Editorial Sydney Opera House Banner */}
          <img
            src="/images/sydney-editorial-banner.webp"
            alt="Nhà hát Con Sò, Sydney"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none"
          />

          {/* Subtle Left Scrim for Crisp Readability Over Paper Grain */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[52%] bg-gradient-to-r from-[#f6ebd3]/65 via-[#f6ebd3]/25 to-transparent"
          />

          {/* Left Typography & Primary CTA */}
          <div className="relative z-10 max-w-[52%] p-6 lg:p-8 flex flex-col justify-center space-y-2.5 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#eadfc8] text-[var(--ink)] border border-[var(--ink)] font-mono font-bold text-[10.5px] uppercase tracking-[0.14em]">
                <span>★</span>
                <span>BÀN BIÊN DỊCH</span>
                <span>★</span>
              </span>
            </div>

            <h1 className="font-headline uppercase text-[var(--ink)] leading-[1.12]! tracking-[-0.01em] text-[clamp(28px,2.6vw,44px)] pt-1">
              <span className="block">50 BÀI PHÓNG SỰ</span>
              <span className="block text-[var(--editorial-red-press)] mt-1">
                ĐỜI SỐNG. THỰC CHIẾN.
              </span>
            </h1>

            <p className="font-serif italic font-bold text-[13.5px] sm:text-[15px] text-[#51483D] pt-0.5 leading-snug max-w-[34ch]">
              — Tập viết Việt – Anh trên giấy bản thảo tòa soạn. —
            </p>

            {featuredContinueStory && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleOpenStory(featuredContinueStory.story)}
                  className="px-5 py-2.5 rounded-[2px] bg-[var(--editorial-red-press)] hover:bg-[#A61B24] text-[var(--paper-editorial)] border-[1.5px] border-[var(--ink)] shadow-[var(--shadow-hard-sm)] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)] font-oswald font-bold text-xs sm:text-sm uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-[transform,background-color] duration-150 ease-out whitespace-nowrap"
                >
                  <span>
                    {featuredContinueStory.isDraft
                      ? `VIẾT TIẾP BÀI #${String(featuredContinueStory.story.id).padStart(2, '0')}`
                      : `MỞ BẢN THẢO #${String(featuredContinueStory.story.id).padStart(2, '0')}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom-Right Engraving Plate Caption */}
          <figcaption className="absolute bottom-2 right-2 z-10 border border-[#1c1917] bg-[#f5ead4]/95 px-2 py-0.5 font-mono text-[10px] tracking-widest uppercase text-[#1c1917]">
            FIG. III — BÀN BIÊN DỊCH THỰC CHIẾN
          </figcaption>
        </section>

        {/* Right (4 cols) — Editorial Press Ledger */}
        <section
          aria-label="Sổ Theo Dõi Bản Thảo"
          className="lg:col-span-4 relative overflow-hidden border border-[#1c1917] bg-gradient-to-br from-[#f5ebd4] to-[#eeddbb] shadow-[4px_4px_0_#1c1917] p-5 flex flex-col justify-between"
        >
          {/* Header Rule with Mini Crimson Wax Press Seal */}
          <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
            <div className="flex items-center gap-2">
              <span className="text-[var(--editorial-red-press)] text-sm leading-none">★</span>
              <h2 className="font-headline text-lg sm:text-xl uppercase tracking-[0.02em] text-[var(--ink)] leading-none">
                SỔ BẢN THẢO
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#51483D]">
                PRESS LEDGER
              </span>
              {/* Crisp Mini Crimson Wax Seal Emblem */}
              <svg
                aria-hidden="true"
                viewBox="0 0 28 28"
                className="w-5 h-5 shrink-0 drop-shadow-[0_1px_1px_rgba(24,22,20,0.28)]"
                fill="none"
              >
                <path
                  d="M14 1.5L16.4 3.1L19.2 2.4L20.5 5L23.3 5.7L23.4 8.6L25.7 10.4L24.5 13L25.7 15.6L23.4 17.4L23.3 20.3L20.5 21L19.2 23.6L16.4 22.9L14 24.5L11.6 22.9L8.8 23.6L7.5 21L4.7 20.3L4.6 17.4L2.3 15.6L3.5 13L2.3 10.4L4.6 8.6L4.7 5.7L7.5 5L8.8 2.4L11.6 3.1L14 1.5Z"
                  fill="#C8202B"
                  stroke="#5C1312"
                  strokeWidth="0.9"
                />
                <circle cx="14" cy="13" r="7.2" fill="#991D27" stroke="#E8C98A" strokeWidth="0.7" strokeDasharray="1.5 1.3" />
                <text
                  x="14"
                  y="16.2"
                  textAnchor="middle"
                  fill="#F3EAD6"
                  fontFamily="'Playfair Display', Georgia, serif"
                  fontWeight="800"
                  fontSize="9.5"
                >
                  M
                </text>
              </svg>
            </div>
          </div>

          {/* 3-Column Sharp Editorial Stat Ledger (Clickable Status Filters using --paper / --rule tokens) */}
          <div className="grid grid-cols-3 divide-x divide-[var(--rule)] border-b border-[var(--rule)] my-2 pb-1">
            <button
              type="button"
              onClick={() => setProgressFilter('all')}
              className={`px-2 py-2 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--editorial-red-press)] ${
                progressFilter === 'all'
                  ? 'bg-[var(--paper-editorial-aged)] border-b-2 border-[var(--editorial-red-press)]'
                  : 'hover:bg-[var(--paper-editorial-aged)]/70 border-b-2 border-transparent'
              }`}
              title="Xem tất cả đề bài"
            >
              <span className="block font-headline text-2xl sm:text-3xl text-[var(--ink)] leading-none tabular-nums">
                {archiveStats.total}
              </span>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#51483D] mt-1.5 whitespace-nowrap">
                Tổng Đề
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setProgressFilter((prev) => (prev === 'draft' ? 'all' : 'draft'))
              }
              className={`px-2 py-2 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--editorial-red-press)] ${
                progressFilter === 'draft'
                  ? 'bg-[var(--paper-editorial-aged)] border-b-2 border-[var(--editorial-red-press)]'
                  : 'hover:bg-[var(--paper-editorial-aged)]/70 border-b-2 border-transparent'
              }`}
              title="Lọc bài đang viết nháp"
            >
              <span className="block font-headline text-2xl sm:text-3xl text-[var(--editorial-red-press)] leading-none tabular-nums">
                {archiveStats.inProgress}
              </span>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#51483D] mt-1.5 whitespace-nowrap">
                Đang Nháp
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setProgressFilter((prev) => (prev === 'completed' ? 'all' : 'completed'))
              }
              className={`px-2 py-2 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--editorial-red-press)] ${
                progressFilter === 'completed'
                  ? 'bg-[var(--paper-editorial-aged)] border-b-2 border-[var(--ink)]'
                  : 'hover:bg-[var(--paper-editorial-aged)]/70 border-b-2 border-transparent'
              }`}
              title="Lọc bài đã hoàn thành"
            >
              <span className="block font-headline text-2xl sm:text-3xl text-[#1E4D2B] leading-none tabular-nums">
                {archiveStats.completed}
              </span>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#51483D] mt-1.5 whitespace-nowrap">
                Hoàn Thành
              </span>
            </button>
          </div>

          {/* Borderless Vintage Typewriter Illustration Directly on Card Paper */}
          <img
            src="/images/press-ledger-typewriter.webp"
            alt="Tranh minh họa máy đánh chữ cổ điển, xấp báo và lọ mực phóng viên"
            loading="eager"
            decoding="async"
            className="mx-auto my-1 h-[120px] w-auto object-contain mix-blend-multiply pointer-events-none select-none"
          />

          {/* Bottom Crimson Ink Progress Bar */}
          <div className="space-y-1.5 pt-2.5 border-t border-[var(--rule)]">
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider text-[#51483D]">
              <span>Tiến độ hoàn thành</span>
              <span className="text-[var(--ink)] font-extrabold tabular-nums">
                {archiveStats.completed}/{archiveStats.total} bài ({completionPercent}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-[var(--paper-editorial-aged)] border border-[var(--ink)] rounded-[2px] overflow-hidden">
              <div
                className="w-full h-full origin-left bg-[var(--editorial-red-press)] transition-transform duration-150 ease-out"
                style={{ transform: `scaleX(${completionPercent / 100})` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* =================================================================
          3. EDITORIAL TOPIC RIBBON & SHARP PAGINATION BAR (SYNCED WITH KỲ 60)
         ================================================================= */}
      <section className="rounded-[2px] border-2 border-[var(--ink)] editorial-press-surface shadow-[var(--shadow-hard)] px-3.5 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
        {/* Left: 6 Compact Topic Filter Buttons */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedGroup('ALL')}
            className={`px-2.5 py-1.5 rounded-[2px] border-[1.5px] font-oswald font-bold text-xs uppercase tracking-wider transition-[transform,background-color,color,border-color] duration-150 ease-out cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)] ${
              selectedGroup === 'ALL'
                ? 'bg-[var(--editorial-red-press)] text-[var(--paper-editorial)] border-[var(--ink)] shadow-[var(--shadow-hard-sm)]'
                : 'bg-[var(--paper-editorial)] text-[var(--ink)] border-[var(--ink)]/70 hover:bg-[var(--paper-editorial-aged)] hover:border-[var(--ink)] hover:-translate-y-0.5 active:translate-y-0'
            }`}
          >
            Tất cả
          </button>

          {topicGroups.map((groupName) => {
            const active = selectedGroup === groupName;
            return (
              <button
                key={groupName}
                type="button"
                onClick={() => setSelectedGroup(active ? 'ALL' : groupName)}
                title={groupName}
                className={`px-2.5 py-1.5 rounded-[2px] border-[1.5px] font-dm font-bold text-xs transition-[transform,background-color,color,border-color] duration-150 ease-out cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)] ${
                  active
                    ? 'bg-[var(--editorial-red-press)] text-[var(--paper-editorial)] border-[var(--ink)] shadow-[var(--shadow-hard-sm)]'
                    : 'bg-[var(--paper-editorial)] text-[var(--ink)] border-[var(--ink)]/70 hover:bg-[var(--paper-editorial-aged)] hover:border-[var(--ink)] hover:-translate-y-0.5 active:translate-y-0'
                }`}
              >
                {getShortTopicTabLabel(groupName)}
              </button>
            );
          })}

          {progressFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setProgressFilter('all')}
              className="px-2.5 py-1.5 rounded-[2px] border-[1.5px] border-[var(--ink)] bg-[var(--ink)] text-[var(--paper-editorial)] font-mono text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--editorial-red-press)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)]"
            >
              <span>
                {progressFilter === 'draft'
                  ? 'Lọc: Đang nháp'
                  : progressFilter === 'completed'
                    ? 'Lọc: Hoàn thành'
                    : 'Lọc: Chưa viết'}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Right: Compact Count & Numbered Broadsheet Pagination */}
        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
          <span className="font-mono text-xs font-bold text-[#51483D] tabular-nums whitespace-nowrap">
            <span className="text-[var(--editorial-red-press)]">{filteredStories.length}</span> bài
          </span>

          {totalPages > 1 && (
            <nav
              aria-label="Phân trang danh sách bài dịch"
              className="inline-flex items-center gap-1"
            >
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-7 h-7 rounded-[2px] border-[1.5px] border-[var(--ink)] bg-[var(--paper-editorial)] text-[var(--ink)] hover:bg-[var(--paper-editorial-aged)] hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center justify-center transition-[transform,background-color,opacity] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)]"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                const active = pageNum === currentPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`min-w-[28px] h-7 px-1.5 rounded-[2px] border-[1.5px] border-[var(--ink)] font-mono text-xs font-extrabold tabular-nums transition-[transform,background-color,color] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)] ${
                      active
                        ? 'bg-[var(--editorial-red-press)] text-[var(--paper-editorial)] shadow-[var(--shadow-hard-sm)]'
                        : 'bg-[var(--paper-editorial)] text-[var(--ink)] hover:bg-[var(--paper-editorial-aged)] hover:-translate-y-0.5 active:translate-y-0'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="w-7 h-7 rounded-[2px] border-[1.5px] border-[var(--ink)] bg-[var(--paper-editorial)] text-[var(--ink)] hover:bg-[var(--paper-editorial-aged)] hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center justify-center transition-[transform,background-color,opacity] duration-150 ease-out cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--editorial-red-press)]"
                aria-label="Trang sau"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </nav>
          )}
        </div>
      </section>

      {/* =================================================================
          4. 50-STORY BROADSHEET ARCHIVE GRID (SHARP DOUBLE-FRAMED CARDS)
         ================================================================= */}
      {filteredStories.length === 0 ? (
        <div className="newspaper-card border-2 border-[#181614] rounded-none shadow-[4px_4px_0px_#181614] p-1.5">
          <div className="border border-[#493B2D] bg-[#F1E7D3] p-10 text-center space-y-3">
            <FileText className="w-8 h-8 text-[#C92532] mx-auto" />
            <p className="font-serif text-lg font-black text-[#181614]">
              Không tìm thấy bài phóng sự nào khớp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedGroup('ALL');
                setSelectedLevel('ALL');
                setProgressFilter('all');
              }}
              className="px-5 py-2 rounded-none bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] border-2 border-[#181614] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedStories.map((story) => {
            const record = draftStore[String(story.id)];
            const status = getStoryProgressStatus(record);
            const draftWordCount = record?.text ? countWords(record.text) : 0;
            const isBookmarked = bookmarkedIds.includes(story.id);

            return (
              <article
                key={story.id}
                onClick={() => handleOpenStory(story)}
                className="group relative flex flex-col newspaper-card border-2 border-[#181614] rounded-none shadow-[3px_3px_0px_#181614] hover:-translate-y-0.5 hover:border-[#C92532] active:scale-[0.98] transition-[transform,border-color] duration-150 ease-out p-1.5 cursor-pointer [content-visibility:auto] [contain-intrinsic-size:1px_220px]"
              >
                <div className="relative border border-[#493B2D]/80 bg-[#F1E7D3] group-hover:bg-[#F5ECD9] flex flex-col justify-between h-full p-4 transition-colors">
                  {/* Top Editorial Folio Strip */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#493B2D]/40">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 bg-[#181614] text-[#F1E7D3] font-mono text-[10px] font-bold tracking-wider shrink-0 tabular-nums">
                        #{String(story.id).padStart(2, '0')}
                      </span>

                      <span
                        className={`px-1.5 py-0.5 border font-mono text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                          story.level.toUpperCase().includes('B2')
                            ? 'bg-[#E8B7AC]/70 border-[#C92532] text-[#991D27]'
                            : 'bg-[#DCC9A8] border-[#493B2D] text-[#181614]'
                        }`}
                      >
                        {story.level}
                      </span>

                      {status === 'draft' && (
                        <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#C92532] truncate">
                          · Đang viết dở
                        </span>
                      )}
                      {status === 'completed' && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#1E4D2B] shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Hoàn thành</span>
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[11px] font-bold text-[#51483D] tabular-nums shrink-0">
                      {status === 'draft' && draftWordCount > 0
                        ? `${draftWordCount} từ đã viết`
                        : `${story.vi_words} từ`}
                    </span>
                  </div>

                  {/* Editorial Headline & Excerpt Body */}
                  <div className="flex-1 flex flex-col">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#C92532] mb-1 truncate">
                      {story.group}
                    </div>

                    <h2 className="font-serif font-black text-[18px] sm:text-[19px] leading-snug text-[#181614] group-hover:text-[#C92532] transition-colors">
                      {story.title_vi}
                    </h2>

                    <p className="font-dm text-xs sm:text-[13px] leading-relaxed text-[#2C2520] line-clamp-3 mt-2">
                      {story.vi}
                    </p>
                  </div>

                  {/* Bottom Action & Metadata Rule */}
                  <div className="pt-3 mt-4 border-t border-[#493B2D]/40 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenStory(story);
                      }}
                      className={`px-3.5 py-1.5 rounded-none border-[1.5px] border-[#181614] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-[transform,background-color,color] duration-150 ease-out cursor-pointer whitespace-nowrap ${
                        status === 'draft'
                          ? 'bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3]'
                          : status === 'completed'
                            ? 'bg-[#181614] hover:bg-[#C92532] text-[#F1E7D3]'
                            : 'bg-[#E9DCC2] text-[#181614] group-hover:bg-[#C92532] group-hover:text-[#F1E7D3]'
                      }`}
                    >
                      <span>
                        {status === 'draft'
                          ? 'Viết tiếp'
                          : status === 'completed'
                            ? 'Xem lại bản dịch'
                            : 'Mở bản thảo'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-[11px] font-bold text-[#51483D] tabular-nums hidden sm:inline">
                        {story.phrases.length} cụm
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleBookmark(story.id);
                        }}
                        aria-label={isBookmarked ? 'Bỏ lưu bài viết' : 'Lưu lại bài viết'}
                        className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isBookmarked
                            ? 'text-[#C92532]'
                            : 'text-[#51483D] hover:text-[#C92532]'
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${
                            isBookmarked ? 'fill-[#C92532] text-[#C92532]' : ''
                          }`}
                        />
                        <span>{isBookmarked ? 'Đã lưu' : 'Lưu lại'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* =================================================================
          5. BOTTOM SHARP BROADSHEET PAGINATION BAR
         ================================================================= */}
      {totalPages > 1 && (
        <div className="pt-2 flex items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-none border-[1.5px] border-[#181614] bg-[#F1E7D3] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider text-[#181614] hover:bg-[#DCC9A8] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Trước</span>
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
            const active = pageNum === currentPage;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`min-w-[32px] h-8 px-2 rounded-none border-[1.5px] border-[#181614] font-mono text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C92532] text-[#F1E7D3] shadow-[2px_2px_0px_#181614]'
                    : 'bg-[#F1E7D3] text-[#181614] hover:bg-[#DCC9A8] shadow-[2px_2px_0px_#181614]'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-none border-[1.5px] border-[#181614] bg-[#F1E7D3] shadow-[2px_2px_0px_#181614] font-oswald font-bold text-xs uppercase tracking-wider text-[#181614] hover:bg-[#DCC9A8] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Sau</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default TranslationDeskPage;
