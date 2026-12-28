import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_BUTTON_TAP
} from '../utils/motionEngine';
import {
  Volume2, RotateCw, ArrowLeft, ArrowRight, Shuffle,
  CheckCircle2, Languages, Loader2
} from 'lucide-react';
import { triggerMiniBurst } from '../utils/celebration';
import {
  VOCAB_DATABASE,
  VocabItem,
  RAW_VOCAB_EXTRA_MAP as RAW_DB_EXTRA_MAP,
  useVocabDatabase
} from '../data/vocabularyData';
import {
  getMergedVocabularyPool,
  getSixCollocationsForWord,
  getValidExamples,
  resolveEnrichedWordEntry,
  sanitizeNote,
  isBlank
} from '../data/academicLexiconEnrichment';
import { isCustomVocabItem, isGrandMasterVocabItem } from '../data/vocabSanitize';
import { speakWord } from '../utils/soundAndSpeech';
import { playTier1Major, playTier3PageFlip, playTier4Stamp, speakText } from '../utils/soundManager';
import { getMasteredWordIds, toggleMasteredWord } from '../utils/storage';
import { ENGRAVING_ASSETS, HorizonEngravingHeader } from '../constants/engravings';
import { shuffleArray } from '../utils/shuffle';
import { useAnalytics } from '../context/AnalyticsContext';
import { loadCustomContentStore, CUSTOM_CONTENT_EVENT } from '../services/customContentStore';
import { getGrandMasterGrammarFlashcards } from '../utils/grandMasterAdapter';
import { syncArchiveRecordCard, logStudyActivity } from '../services/cloudSyncModules';
import {
  COLLOC_VI_CACHE_EVENT,
  formatCollocationWithCache,
  hasUntranslatedCollocations,
  loadCollocViCache,
  translateCardCollocationsWithAI
} from '../utils/collocationTranslateCache';

interface FlashcardsModeProps {
  onMasteryChange?: () => void;
  onBackToDashboard?: () => void;
}

const TOPICS = [
  { id: 'all', label: 'Tất cả chủ đề' },
  { id: 'technology', label: 'Technology & AI' },
  { id: 'environment', label: 'Environment & Climate' },
  { id: 'education', label: 'Education & Pedagogy' },
  { id: 'health', label: 'Health & Medicine' },
  { id: 'psychology', label: 'Psychology & Mind' },
  { id: 'economy', label: 'Economy & Business' },
  { id: 'society', label: 'Society & Urban' },
  { id: 'culture', label: 'Culture & Arts' },
  { id: 'work', label: 'Work & Employment' },
  { id: 'law', label: 'Law & Justice' },
  { id: 'science', label: 'Science & Research' }
];

const TOPIC_DISPLAY_LABELS: Record<string, string> = {
  technology: 'Technology & AI (Công nghệ & Trí tuệ nhân tạo)',
  environment: 'Environment & Climate (Môi trường & Khí hậu)',
  education: 'Education & Pedagogy (Giáo dục & Học thuật)',
  health: 'Health & Medicine (Y tế & Sức khỏe)',
  psychology: 'Psychology & Mind (Tâm lý & Nhận thức)',
  economy: 'Economy & Business (Kinh tế & Thương mại)',
  society: 'Society & Urban (Xã hội & Đô thị)',
  culture: 'Culture & Arts (Văn hóa & Nghệ thuật)',
  work: 'Work & Employment (Lao động & Việc làm)',
  law: 'Law & Justice (Pháp luật & Quản trị)',
  science: 'Science & Research (Khoa học & Nghiên cứu)'
};

function matchesTopicFilter(item: VocabItem, selectedTopic: string, rawTopic?: string): boolean {
  if (selectedTopic === 'all') return true;
  if (item.tags && item.tags.some(t => t.toLowerCase().includes(selectedTopic))) return true;
  if (rawTopic && rawTopic.toLowerCase().includes(selectedTopic)) return true;
  return false;
}

export const FlashcardsMode: React.FC<FlashcardsModeProps> = ({
  onMasteryChange,
  onBackToDashboard
}) => {
  const { recordFlashcardFlip, recordLearningWord, refreshStorageState, wordProgressMap } = useAnalytics();
  const [filter, setFilter] = useState<'all' | 'unmastered' | 'mastered'>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [masteredIds, setMasteredIds] = useState<string[]>(() => getMasteredWordIds());
  const [customVocab, setCustomVocab] = useState<VocabItem[]>(() => loadCustomContentStore().customVocab);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Date.now());
  const [collocViCache, setCollocViCache] = useState<Record<string, string>>(() => loadCollocViCache());
  const [isTranslatingCollocs, setIsTranslatingCollocs] = useState<boolean>(false);
  const [collocTranslateError, setCollocTranslateError] = useState<string>('');
  const { isLoading: isVocabLoading, version: vocabDbVer } = useVocabDatabase();

  const allVocab = useMemo<VocabItem[]>(() => {
    const basePool = getMergedVocabularyPool(VOCAB_DATABASE, customVocab);
    const grammarCards = getGrandMasterGrammarFlashcards();
    if (grammarCards.length === 0) return basePool;

    const seenWords = new Set<string>();
    const seenIds = new Set<string>();
    for (const item of basePool) {
      if (item?.word) seenWords.add(item.word.trim().toLowerCase());
      if (item?.id) seenIds.add(item.id);
    }

    const extraGrammar = grammarCards.filter((card) => {
      const w = (card?.word || '').trim().toLowerCase();
      return w && !seenWords.has(w) && !seenIds.has(card.id);
    });

    return extraGrammar.length > 0 ? [...basePool, ...extraGrammar] : basePool;
  }, [customVocab, vocabDbVer]);

  const refreshMastered = useCallback(() => {
    setMasteredIds(getMasteredWordIds());
  }, []);

  useEffect(() => {
    const refreshCustom = () => setCustomVocab(loadCustomContentStore().customVocab);
    const refreshCollocCache = () => setCollocViCache({ ...loadCollocViCache() });
    window.addEventListener(CUSTOM_CONTENT_EVENT, refreshCustom);
    window.addEventListener(COLLOC_VI_CACHE_EVENT, refreshCollocCache);
    window.addEventListener('master-english-word-progress-changed', refreshMastered);
    window.addEventListener('master-english-cloud-synced', refreshMastered);
    window.addEventListener('storage', refreshMastered);
    return () => {
      window.removeEventListener(CUSTOM_CONTENT_EVENT, refreshCustom);
      window.removeEventListener(COLLOC_VI_CACHE_EVENT, refreshCollocCache);
      window.removeEventListener('master-english-word-progress-changed', refreshMastered);
      window.removeEventListener('master-english-cloud-synced', refreshMastered);
      window.removeEventListener('storage', refreshMastered);
    };
  }, [refreshMastered]);

  const handleTranslateFlashcardCollocations = useCallback(
    async (item: VocabItem, collocations: string[], e: React.MouseEvent) => {
      e.stopPropagation();
      if (isTranslatingCollocs) return;
      setCollocTranslateError('');
      setIsTranslatingCollocs(true);
      try {
        const updated = await translateCardCollocationsWithAI({
          word: item.word,
          meaning: item.meaning,
          pos: item.pos,
          collocations
        });
        setCollocViCache({ ...updated });
      } catch (err: any) {
        setCollocTranslateError(err?.message || 'Không thể dịch cụm từ lúc này.');
      } finally {
        setIsTranslatingCollocs(false);
      }
    },
    [isTranslatingCollocs]
  );

  // Dynamic random sampling + prioritizing SRS / learning words across the entire store
  const items = useMemo<VocabItem[]>(() => {
    const masteredSet = new Set(masteredIds);
    const filtered = allVocab.filter(item => {
      const isM = masteredSet.has(item.id);
      if (filter === 'mastered' && !isM) return false;
      if (filter === 'unmastered' && isM) return false;
      const rawExtra = RAW_DB_EXTRA_MAP.get(item.word.trim().toLowerCase());
      if (!matchesTopicFilter(item, selectedTopic, rawExtra?.topic)) return false;
      if (selectedLevel !== 'all' && item.level !== selectedLevel) return false;
      return true;
    });

    const pool = filtered.length > 0 ? filtered : allVocab;
    const nowIso = new Date().toISOString();

    const srsDueOrLearning: VocabItem[] = [];
    const restPool: VocabItem[] = [];

    pool.forEach(item => {
      const prog = wordProgressMap[item.id];
      if (
        prog &&
        (prog.status === 'learning' ||
          prog.status === 'reviewing' ||
          (prog.nextReviewAt && prog.nextReviewAt <= nowIso)) &&
        !masteredSet.has(item.id)
      ) {
        srsDueOrLearning.push(item);
      } else {
        restPool.push(item);
      }
    });

    return [...shuffleArray(srsDueOrLearning), ...shuffleArray(restPool)];
  }, [allVocab, filter, selectedTopic, selectedLevel, masteredIds, shuffleSeed, wordProgressMap]);

  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [filter, selectedTopic, selectedLevel, shuffleSeed]);

  const currentItem = items[currentIndex] || items[0];
  const isMastered = currentItem ? masteredIds.includes(currentItem.id) : false;

  useEffect(() => {
    setCollocTranslateError('');
  }, [currentItem?.id]);

  const handleFlip = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      playTier3PageFlip();
      if (!isFlipped && currentItem) {
        recordFlashcardFlip(currentItem.id, currentItem.word);
        void syncArchiveRecordCard({
          cardKey: `flashcard:${currentItem.id}`,
          frontText: currentItem.word,
          backText: `${currentItem.ipa || ''} — ${currentItem.meaning || ''}`.trim(),
          sourceModule: 'archive_cards',
          tags: [currentItem.level || 'B2', currentItem.tags?.[0] || 'academic'].filter(Boolean),
          quality: 'good',
          metadata: { wordId: currentItem.id, pos: currentItem.pos || '' }
        });
      }
      setIsFlipped(prev => !prev);
    },
    [isFlipped, currentItem, recordFlashcardFlip]
  );

  const handleNext = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (items.length === 0) return;
      playTier3PageFlip();
      setIsFlipped(false);
      setCurrentIndex(prev => (prev + 1) % items.length);
    },
    [items.length]
  );

  const handlePrev = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (items.length === 0) return;
      playTier3PageFlip();
      setIsFlipped(false);
      setCurrentIndex(prev => (prev - 1 + items.length) % items.length);
    },
    [items.length]
  );

  const handleShuffle = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    playTier1Major();
    setIsFlipped(false);
    setShuffleSeed(Date.now() + Math.random());
    setCurrentIndex(0);
  }, []);

  const handleToggleMastery = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    playTier4Stamp();
    if (!currentItem) return;
    const nowMastered = toggleMasteredWord(currentItem.id);
    refreshMastered();
    refreshStorageState();
    onMasteryChange?.();

    recordLearningWord(
      currentItem.id,
      currentItem.word,
      nowMastered ? 'mastered' : 'unmastered',
      'Thẻ Hồ Sơ Lưu Trữ',
      { ipa: currentItem.ipa, meaning: currentItem.meaning, level: currentItem.level }
    );

    if (nowMastered) {
      triggerMiniBurst((e?.currentTarget as HTMLElement) || null);
      void logStudyActivity({
        module: 'archive_cards',
        action: 'card_mastered',
        referenceId: currentItem.id,
        durationSeconds: 15,
        metadata: { word: currentItem.word, level: currentItem.level }
      });
    }
  }, [currentItem, refreshMastered, refreshStorageState, onMasteryChange, recordLearningWord]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (target && target.tagName === 'BUTTON') {
        if (e.key === ' ' || e.key === 'Enter') {
          return;
        }
      }
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFlip, handleNext, handlePrev]);

  const rawExtra = useMemo(() => {
    if (!currentItem) return {} as Record<string, any>;
    return (RAW_DB_EXTRA_MAP.get(currentItem.word.trim().toLowerCase()) || {}) as Record<string, any>;
  }, [currentItem]);

  const topicTag = useMemo(() => {
    if (!currentItem) return 'Academic';
    const firstDomainTag = currentItem.tags?.find(
      t => !['academic', 'b1', 'b2', 'c1', 'c2', 'oxford-c1-c2', 'vstep-pdf'].includes(t.toLowerCase())
    );
    return rawExtra.topic || firstDomainTag || currentItem.tags?.[0] || 'Academic';
  }, [currentItem, rawExtra]);

  const semanticFieldLabel = useMemo(() => {
    const lowerTag = String(topicTag || '').toLowerCase();
    for (const [key, label] of Object.entries(TOPIC_DISPLAY_LABELS)) {
      if (lowerTag.includes(key)) return label;
    }
    return rawExtra.topic || topicTag || 'Academic & Scholarly Discourse';
  }, [topicTag, rawExtra]);

  const relatedSemanticWords = useMemo<VocabItem[]>(() => {
    if (!currentItem) return [];
    const curKey = currentItem.word.trim().toLowerCase();
    const curTopicLower = String(topicTag || '').toLowerCase();
    const primaryTopicSlug =
      Object.keys(TOPIC_DISPLAY_LABELS).find(k => curTopicLower.includes(k)) || curTopicLower;

    const sameTopicAndPos: VocabItem[] = [];
    const sameTopicOnly: VocabItem[] = [];

    for (const candidate of allVocab) {
      if (candidate.id === currentItem.id || candidate.word.trim().toLowerCase() === curKey) continue;
      const candRaw = RAW_DB_EXTRA_MAP.get(candidate.word.trim().toLowerCase());
      const matchesTopic =
        (candidate.tags && candidate.tags.some(t => t.toLowerCase().includes(primaryTopicSlug))) ||
        (candRaw?.topic && candRaw.topic.toLowerCase().includes(primaryTopicSlug));
      if (!matchesTopic) continue;

      if (candidate.pos === currentItem.pos) {
        sameTopicAndPos.push(candidate);
      } else {
        sameTopicOnly.push(candidate);
      }
      if (sameTopicAndPos.length >= 4) break;
    }

    return [...sameTopicAndPos, ...sameTopicOnly].slice(0, 4);
  }, [currentItem, allVocab, topicTag]);

  if (!currentItem) {
    return (
      <div className="newspaper-card border-2 border-[#181614] p-8 text-center shadow-[4px_4px_0px_#181614] bg-[#F4EFE6]">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#51483D]">
          {isVocabLoading && <Loader2 className="w-4 h-4 animate-spin text-[#C92532]" />}
          <span>{isVocabLoading ? 'Đang nạp kho thẻ từ vựng học thuật...' : 'Không có thẻ từ vựng phù hợp bộ lọc.'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* 1. EXPANDED HERO BANNER: THẺ HỒ SƠ LƯU TRỮ (INDEX CARDS) + GRAND ARCHIVAL LIBRARY ENGRAVING */}
      <HorizonEngravingHeader
        engravingSrc={ENGRAVING_ASSETS.scholarCat.grandLibrary}
        engravingAlt="Scholar Cat Studying in Grand Archival Library Woodcut"
        figLabel="FIG. VI — ARCHIVAL INDEX CABINET"
        imageWidthClass="w-full md:w-[48%] lg:w-[48%]"
        imageFitClass="w-full h-full object-cover object-center"
        timerPageId="the_ho_so"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap mb-1">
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
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 bg-[#1B1816] text-[#F3EAD6]">
              ARCHIVAL INDEX CABINET
            </span>
            <span className="font-mono text-[10px] font-bold uppercase px-2.5 py-1 bg-[#C8202B] text-[#F3EAD6] border border-[#1B1816] shadow-[2px_2px_0px_#1B1816]">
              THẺ HỒ SƠ LƯU TRỮ
            </span>
          </div>

          <div className="font-headline uppercase text-[#1B1816] leading-[0.98] tracking-[-0.01em] text-[clamp(34px,3.6vw,52px)]">
            <div>HỘP THẺ HỒ SƠ LƯU TRỮ —</div>
            <div className="text-[#C8202B] mt-0.5">
              INDEX CARDS BIÊN TẬP
            </div>
          </div>

          <p className="font-serif italic font-bold text-[14px] sm:text-[15px] text-[#51483D] pt-1">
            Ôn luyện từ vựng học thuật theo phương pháp lặp lại ngắt quãng.
          </p>
        </div>
      </HorizonEngravingHeader>

      {/* 2. DEDICATED STATUS & ARCHIVAL FILTER TOOLBAR */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="newspaper-card border-2 border-[#181614] p-4 sm:p-5 shadow-[4px_4px_0px_#181614] space-y-3.5"
      >
        {/* Top Row: Status Counter + Shuffle Button + Segmented Status Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-[#493B2D]/60">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#51483D]">
            <div className="flex items-center gap-2 font-mono font-bold bg-[#E9DCC2] px-3.5 py-2 border-[1.5px] border-[#181614] shadow-[2px_2px_0px_#181614]">
              <span>
                VỊ TRÍ:{' '}
                <strong className="tabular-nums text-[#C92532]">
                  {currentIndex + 1}/{items.length.toLocaleString('vi-VN')}
                </strong>
              </span>
              <span aria-hidden="true">|</span>
              <span>
                ĐÃ THUỘC:{' '}
                <strong className="tabular-nums text-[#2E5A36]">
                  {masteredIds.length.toLocaleString('vi-VN')}/{allVocab.length.toLocaleString('vi-VN')}
                </strong>
              </span>
            </div>

            <button
              type="button"
              data-sound="major"
              onClick={handleShuffle}
              className="px-3.5 py-2 text-xs font-mono font-bold uppercase btn-newspaper-red flex items-center gap-1.5 cursor-pointer"
              title={`Xáo trộn ngẫu nhiên bộ thẻ từ kho ${allVocab.length.toLocaleString('vi-VN')} TỪ`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Đổi bộ thẻ</span>
            </button>
          </div>

          {/* Segmented Print Tabs — 120fps layoutId spring sliding pill */}
          <div className="flex items-center border-[1.5px] border-[#181614] bg-[#DCC9A8] p-0.5">
            <motion.button
              type="button"
              data-motion-spring="true"
              data-sound="sub"
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onClick={() => setFilter('all')}
              className={`relative px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'text-[#F1E7D3]'
                  : 'text-[#51483D] hover:text-[#181614]'
              }`}
            >
              {filter === 'all' && (
                <motion.span
                  layoutId="me-flashcard-filter-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 bg-[#181614]"
                />
              )}
              <span className="relative z-10">Tất cả ({allVocab.length.toLocaleString('vi-VN')})</span>
            </motion.button>
            <motion.button
              type="button"
              data-motion-spring="true"
              data-sound="sub"
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onClick={() => setFilter('unmastered')}
              className={`relative px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'unmastered'
                  ? 'text-[#F1E7D3]'
                  : 'text-[#51483D] hover:text-[#C92532]'
              }`}
            >
              {filter === 'unmastered' && (
                <motion.span
                  layoutId="me-flashcard-filter-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 bg-[#C92532]"
                />
              )}
              <span className="relative z-10">
                Chưa thuộc ({Math.max(0, allVocab.length - masteredIds.length).toLocaleString('vi-VN')})
              </span>
            </motion.button>
            <motion.button
              type="button"
              data-motion-spring="true"
              data-sound="sub"
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onClick={() => setFilter('mastered')}
              className={`relative px-3 py-1.5 text-[11px] font-mono font-bold uppercase transition-colors cursor-pointer whitespace-nowrap ${
                filter === 'mastered'
                  ? 'text-[#F1E7D3]'
                  : 'text-[#51483D] hover:text-[#2E5A36]'
              }`}
            >
              {filter === 'mastered' && (
                <motion.span
                  layoutId="me-flashcard-filter-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 bg-[#2E5A36]"
                />
              )}
              <span className="relative z-10">Đã thuộc ({masteredIds.length.toLocaleString('vi-VN')})</span>
            </motion.button>
          </div>
        </div>

        {/* Bottom Row: Level Dropdown + Clean Horizontal Topic Tag Pills */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <select
            value={selectedLevel}
            data-sound="sub"
            onChange={(e) => setSelectedLevel(e.target.value)}
            aria-label="Lọc theo cấp độ flashcard"
            className="px-3 py-1.5 input-newspaper text-xs font-bold cursor-pointer shrink-0"
          >
            <option value="all">Mọi trình độ</option>
            <option value="B1">Band B1</option>
            <option value="B2">Band B2 (5.5 - 6.5)</option>
            <option value="C1">Band C1 (7.0+)</option>
            <option value="C2">Band C2 (7.5+)</option>
          </select>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar flex-1 min-w-0">
            {TOPICS.map(t => {
              const isActive = selectedTopic === t.id;
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  data-motion-spring="true"
                  data-sound="sub"
                  whileTap={EDITORIAL_BUTTON_TAP}
                  transition={EDITORIAL_SPRING_TACTILE}
                  onClick={() => setSelectedTopic(t.id)}
                  className={`relative px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold uppercase whitespace-nowrap transition-colors border-[1.5px] cursor-pointer ${
                    isActive
                      ? 'text-[#F1E7D3] border-[#181614] shadow-[2px_2px_0px_#C92532]'
                      : 'bg-[#E9DCC2] text-[#181614] border-[#493B2D] hover:bg-[#DCC9A8] hover:border-[#C92532]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="me-flashcard-topic-pill"
                      transition={EDITORIAL_SPRING_TAB}
                      className="absolute inset-0 bg-[#181614]"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* 3. 19th-Century Archival Index Card — 3D INTERACTIVE FLIP FLASHCARD */}
      <div
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        aria-label={
          isFlipped
            ? `Mặt sau thẻ từ ${currentItem.word} — Nhấn để lật lại mặt trước`
            : `Mặt trước thẻ từ ${currentItem.word} — Nhấn để lật xem nghĩa và trường từ vựng`
        }
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleFlip();
          }
        }}
        className="w-full min-h-[460px] cursor-pointer perspective-1000 select-none group"
      >
        <motion.div
          key={currentItem.id}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.78 }}
          className="relative w-full grid grid-cols-1 grid-rows-1 will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* =========================================================
             MẶT TRƯỚC (FRONT FACE — 0 DEG)
             TỪ VỰNG, PHIÊN ÂM, POS, CEFR, CHỦ ĐỀ & NÚT PHÁT ÂM
             ========================================================= */}
          <div
            className={`col-start-1 row-start-1 w-full h-full min-h-[460px] newspaper-card border-2 border-[#181614] p-2.5 sm:p-3 shadow-[6px_6px_0px_#181614] flex flex-col justify-between relative bg-[#F1E7D3] ${
              isFlipped ? 'pointer-events-none' : ''
            }`}
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(0deg)',
            }}
          >
            {/* Inner Archival Hairline Frame */}
            <div className="w-full h-full flex-1 border border-[#493B2D] p-5 sm:p-7 flex flex-col justify-between relative bg-[#F3EAD6]">
              {/* Ornamental Corner Marks */}
              <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#181614] pointer-events-none" />
              <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#181614] pointer-events-none" />
              <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#181614] pointer-events-none" />
              <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#181614] pointer-events-none" />

              {/* Card Top Stamp Badges + Audio & Mastery Controls */}
              <div className="flex items-center justify-between border-b border-dashed border-[#796B59] pb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#F1E7D3] bg-[#C92532] px-2.5 py-0.5 border border-[#181614] shadow-[1px_1px_0px_#181614]">
                    {currentItem.pos}
                  </span>
                  {currentItem.level && (
                    <span className="font-mono text-xs font-bold text-[#181614] bg-[#E9DCC2] px-2.5 py-0.5 border border-[#493B2D]">
                      {currentItem.level}
                    </span>
                  )}
                  <span className="font-mono text-xs font-bold uppercase text-[#51483D] bg-[#DCC9A8] px-2.5 py-0.5 border border-[#493B2D]">
                    {topicTag}
                  </span>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#796B59] hidden sm:inline-block">
                    #CARD {currentIndex + 1}
                  </span>
                </div>

                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    data-sound="stamp"
                    onClick={handleToggleMastery}
                    className={`p-2 border-[1.5px] transition-colors cursor-pointer ${
                      isMastered
                        ? 'bg-[#DCE6D5] border-[#2E5A36] text-[#2E5A36]'
                        : 'bg-[#E9DCC2] border-[#181614] text-[#51483D] hover:border-[#2E5A36] hover:text-[#2E5A36]'
                    }`}
                    title={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc'}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    data-sound="none"
                    data-speak-only="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakWord(currentItem.word);
                    }}
                    className="p-2 bg-[#E9DCC2] border-[1.5px] border-[#181614] text-[#C92532] hover:bg-[#C92532] hover:text-[#F1E7D3] transition-colors cursor-pointer shadow-[2px_2px_0px_#181614]"
                    title="Nghe phát âm chuẩn"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Front Center: Word, IPA, Divider, Flip Prompt */}
              <div className="my-auto py-8 sm:py-12 text-center flex flex-col items-center justify-center space-y-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#51483D]">
                  LEXICON ARCHIVE CARD #{currentIndex + 1}
                </div>

                <h2 className="text-4xl sm:text-5xl md:text-6xl font-serif font-black text-[#181614] tracking-tight leading-none pt-1">
                  {currentItem.word}
                </h2>

                {currentItem.ipa && (
                  <p className="px-3 py-0.5 rounded-[2px] bg-[#E9DCC2] border border-[#181614]/40 font-mono text-lg sm:text-xl font-semibold text-[#362E25]">
                    {currentItem.ipa}
                  </p>
                )}

                {/* Centered Editorial Crimson Divider Rule */}
                <div className="w-16 border-b-2 border-[#C92532] mx-auto my-2" />

                <div className="pt-2 inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#E9DCC2] border border-[#493B2D] text-xs font-mono font-bold uppercase tracking-wider text-[#362E25] shadow-[2px_2px_0px_#181614]">
                  <RotateCw className="w-3.5 h-3.5 text-[#C92532]" />
                  <span>Lật mặt sau [Space]</span>
                </div>
              </div>

              {/* Front Footer: Shortcuts & Side Indicator */}
              <div className="pt-3 border-t border-[#493B2D] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#51483D]">
                <span className="text-[11px] font-mono text-[#796B59]">
                  [←] Trước • [→] Tiếp • [Space] Lật
                </span>
                <span className="font-bold uppercase text-[#C92532] bg-[#E9DCC2] px-2.5 py-0.5 border border-[#493B2D]">
                  MẶT TRƯỚC
                </span>
              </div>
            </div>
          </div>

          {/* =========================================================
             MẶT SAU (BACK FACE — 180 DEG)
             NGHĨA TIẾNG VIỆT, TRƯỜNG NGHĨA, ĐỒNG/TRÁI NGHĨA,
             NHÓM TỪ LIÊN ĐỚI, GHI CHÚ NGỮ CẢNH, COLLOCATIONS & VÍ DỤ
             ========================================================= */}
          <div
            className={`col-start-1 row-start-1 w-full h-full min-h-[460px] newspaper-card border-2 border-[#181614] p-2.5 sm:p-3 shadow-[6px_6px_0px_#181614] flex flex-col justify-between relative bg-[#F1E7D3] ${
              !isFlipped ? 'pointer-events-none' : ''
            }`}
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
          >
            {/* Inner Archival Hairline Frame */}
            <div className="w-full h-full flex-1 border border-[#493B2D] p-5 sm:p-7 flex flex-col justify-between relative bg-[#F3EAD6]">
              {/* Ornamental Corner Marks */}
              <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#181614] pointer-events-none" />
              <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#181614] pointer-events-none" />
              <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#181614] pointer-events-none" />
              <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#181614] pointer-events-none" />

              {/* Card Top Stamp Badges + Audio & Mastery Controls */}
              <div className="flex items-center justify-between border-b border-dashed border-[#796B59] pb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#F1E7D3] bg-[#C92532] px-2.5 py-0.5 border border-[#181614] shadow-[1px_1px_0px_#181614]">
                    {currentItem.pos}
                  </span>
                  {currentItem.level && (
                    <span className="font-mono text-xs font-bold text-[#181614] bg-[#E9DCC2] px-2.5 py-0.5 border border-[#493B2D]">
                      {currentItem.level}
                    </span>
                  )}
                  <span className="font-mono text-xs font-bold uppercase text-[#51483D] bg-[#DCC9A8] px-2.5 py-0.5 border border-[#493B2D]">
                    {topicTag}
                  </span>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#796B59] hidden sm:inline-block">
                    #CARD {currentIndex + 1}
                  </span>
                </div>

                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    data-sound="stamp"
                    onClick={handleToggleMastery}
                    className={`p-2 border-[1.5px] transition-colors cursor-pointer ${
                      isMastered
                        ? 'bg-[#DCE6D5] border-[#2E5A36] text-[#2E5A36]'
                        : 'bg-[#E9DCC2] border-[#181614] text-[#51483D] hover:border-[#2E5A36] hover:text-[#2E5A36]'
                    }`}
                    title={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc'}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    data-sound="none"
                    data-speak-only="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakWord(currentItem.word);
                    }}
                    className="p-2 bg-[#E9DCC2] border-[1.5px] border-[#181614] text-[#C92532] hover:bg-[#C92532] hover:text-[#F1E7D3] transition-colors cursor-pointer shadow-[2px_2px_0px_#181614]"
                    title="Nghe phát âm chuẩn"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Back Center: All Content in Natural Orientation */}
              <div className="my-auto py-4 sm:py-5 space-y-4 text-left">
                {/* 1. Headword + IPA (Primary Title) & Vietnamese Meaning Below */}
                <div className="border-b-2 border-[#181614] pb-3.5 space-y-1.5">
                  <div className="text-[32px] sm:text-[36px] font-serif font-bold text-[#111] leading-tight">
                    {currentItem.word} {currentItem.ipa ? `(${currentItem.ipa})` : ''}
                  </div>
                  <div className="text-[20px] sm:text-[22px] font-medium text-[#2c2c2c] leading-snug">
                    {currentItem.meaning}
                  </div>
                </div>

                {/* 2. Synonyms / Antonyms / Related Words */}
                {(() => {
                  const enriched = resolveEnrichedWordEntry(currentItem);
                  const upg = enriched?.upgrade_from || (currentItem as any).upgradeFrom;
                  const isValidUpg =
                    !isBlank(upg) &&
                    !/change\s*\/\s*affect|important\s*factor\s*\/\s*issue|\[(verb|noun|adj|adv)\]/i.test(String(upg));
                  const synonyms = rawExtra.synonyms || [];
                  const antonyms = rawExtra.antonyms || [];

                  if (!isValidUpg && synonyms.length === 0 && antonyms.length === 0 && relatedSemanticWords.length === 0) {
                    return null;
                  }

                  return (
                    <div className="p-3.5 bg-[#E9DCC2]/90 border border-[#493B2D] space-y-3 text-sm">
                      {isValidUpg && (
                        <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-dashed border-[#796B59]">
                          <span className="font-mono text-[13px] text-[#362E25] bg-[#F3EAD6] px-2.5 py-0.5 border border-[#493B2D]">
                            Nâng cấp từ: <strong className="text-[#C92532]">{upg} → {currentItem.word}</strong>
                          </span>
                        </div>
                      )}

                      {/* Synonyms & Antonyms if available */}
                      {(synonyms.length > 0 || antonyms.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5" onClick={(e) => e.stopPropagation()}>
                          {synonyms.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] font-bold uppercase text-[#2E5A36]">
                                Đồng nghĩa (Synonyms):
                              </span>
                              {synonyms.map((syn: string, sIdx: number) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    speakWord(syn);
                                  }}
                                  title={`Nghe phát âm "${syn}"`}
                                  className="px-2.5 py-1 bg-[#DCE6D5] hover:bg-[#2E5A36] text-[#181614] hover:text-[#F1E7D3] border border-[#2E5A36] font-mono text-[14px] font-bold transition-colors cursor-pointer inline-flex flex-wrap items-center"
                                >
                                  ≈ {syn}
                                </button>
                              ))}
                            </div>
                          )}

                          {antonyms.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] font-bold uppercase text-[#C92532]">
                                Trái nghĩa (Antonyms):
                              </span>
                              {antonyms.map((ant: string, aIdx: number) => (
                                <button
                                  key={aIdx}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    speakWord(ant);
                                  }}
                                  title={`Nghe phát âm "${ant}"`}
                                  className="px-2.5 py-1 bg-[#E8B7AC]/75 hover:bg-[#C92532] text-[#991D27] hover:text-[#F1E7D3] border border-[#C92532] font-mono text-[14px] font-bold transition-colors cursor-pointer inline-flex flex-wrap items-center"
                                >
                                  ≠ {ant}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Related Vocabulary Group in the Same Semantic Field */}
                      {relatedSemanticWords.length > 0 && (
                        <div className="pt-1 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#51483D]">
                            NHÓM TỪ LIÊN ĐỚI CÙNG TRƯỜNG NGHĨA ({currentItem.pos.toUpperCase()}):
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {relatedSemanticWords.map((rel) => (
                              <button
                                key={rel.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speakWord(rel.word);
                                }}
                                title={`Bấm để nghe phát âm: ${rel.word} — ${rel.meaning}`}
                                className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1 bg-[#F3EAD6] hover:bg-[#DCC9A8] border border-[#493B2D] text-[14px] text-[#181614] transition-colors cursor-pointer text-left"
                              >
                                <span className="font-mono font-bold text-[#C92532]">{rel.word}</span>
                                <span className="text-[#51483D]">
                                  ({rel.meaning.split(';')[0]})
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 3. Contextual Explanations & Usage Notes (detailedNote / distinctionNote) */}
                {(() => {
                  const cleanNote =
                    isCustomVocabItem(currentItem) || isGrandMasterVocabItem(currentItem)
                      ? !isBlank(currentItem.detailedNote)
                        ? String(currentItem.detailedNote)
                        : ''
                      : sanitizeNote(currentItem.detailedNote);
                  const distinction = !isBlank(currentItem.distinctionNote)
                    ? String(currentItem.distinctionNote)
                    : '';
                  if (!cleanNote && !distinction) return null;
                  return (
                    <div className="p-3 bg-[#DCC9A8]/90 rounded-[2px] border border-[#493B2D]/50 border-l-4 border-l-[#C92532] text-xs sm:text-sm text-[#181614] space-y-1 leading-relaxed">
                      {cleanNote && (
                        <div className="flex items-start gap-2">
                          <span className="text-[#C92532] font-bold text-sm shrink-0">⚡</span>
                          <div>
                            <strong className="font-mono uppercase text-[10.5px] text-[#C92532] mr-1.5">
                              [Ghi chú ngữ cảnh &amp; Cách dùng]:
                            </strong>
                            <span className="font-serif font-medium">{cleanNote}</span>
                          </div>
                        </div>
                      )}
                      {distinction && (
                        <div className="flex items-start gap-2 pt-1">
                          <span className="text-[#2E5A36] font-bold text-sm shrink-0">⚖</span>
                          <div>
                            <strong className="font-mono uppercase text-[10.5px] text-[#2E5A36] mr-1.5">
                              [Phân biệt sắc thái]:
                            </strong>
                            <span className="font-serif font-medium">{distinction}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 4. Collocations: COLLOCATIONS & CỤM TỪ KẾT HỢP */}
                {(() => {
                  const collocations = getSixCollocationsForWord(currentItem);
                  if (!collocations || collocations.length === 0) return null;
                  const needsTranslation = hasUntranslatedCollocations(collocations, collocViCache);
                  return (
                    <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-[#51483D]">
                          <span>COLLOCATIONS &amp; CỤM TỪ KẾT HỢP</span>
                        </div>
                        {needsTranslation && (
                          <button
                            type="button"
                            disabled={isTranslatingCollocs}
                            onClick={(e) => handleTranslateFlashcardCollocations(currentItem, collocations, e)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F5ECD9] hover:bg-[#E9DCC2] disabled:opacity-60 border border-[#493B2D] text-[10.5px] font-mono font-bold text-[#181614] hover:text-[#C92532] hover:border-[#C92532] transition-colors cursor-pointer"
                            title="Dùng AI dịch nghĩa tiếng Việt cho các cụm từ trên thẻ này (lưu cache trên máy)"
                          >
                            {isTranslatingCollocs ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Languages className="w-3 h-3" />
                            )}
                            <span>{isTranslatingCollocs ? 'Đang dịch...' : 'Dịch cụm từ'}</span>
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {collocations.map((col, idx) => {
                          const displayLabel = formatCollocationWithCache(col, collocViCache);
                          return (
                            <button
                              key={idx}
                              type="button"
                              data-sound="none"
                              data-speak="true"
                              data-speak-only="true"
                              data-collocation="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                speakText(col);
                              }}
                              title="Bấm để nghe phát âm cụm từ"
                              className="collocation-tag inline-flex flex-wrap items-center gap-1.5 px-3 py-1 text-[14px] font-mono font-bold bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] hover:text-[#C92532] border border-[#493B2D] hover:border-[#C92532] transition-colors cursor-pointer shadow-[1px_1px_0px_#181614] text-left"
                            >
                              <span className="text-[#C92532]">⚡</span>
                              <span>{displayLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                      {collocTranslateError && (
                        <p className="text-[11px] font-mono text-[#991D27]">{collocTranslateError}</p>
                      )}
                    </div>
                  );
                })()}

                {/* 5. Example Sentences & Vietnamese Translations */}
                {(() => {
                  const validExamples = getValidExamples(currentItem);
                  if (!validExamples || validExamples.length === 0) return null;

                  return (
                    <div className="space-y-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <div className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-[#51483D]">
                        <span>CÂU VÍ DỤ NGỮ CẢNH ({validExamples.length})</span>
                      </div>
                      <div className="space-y-2.5">
                        {validExamples.map((ex, idx) => (
                          <div
                            key={idx}
                            className="p-3 sm:p-3.5 bg-[#E9DCC2] border border-[#493B2D] space-y-1 text-xs sm:text-sm"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speakWord(ex.en);
                                }}
                                title="Bấm để nghe phát âm câu ví dụ"
                                className="example-sentence font-serif italic font-bold text-[13.5px] sm:text-[14.5px] text-[#181614] hover:text-[#C92532] transition-colors cursor-pointer leading-relaxed flex-1"
                              >
                                “{ex.en}”
                              </p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speakWord(ex.en);
                                }}
                                className="p-1.5 rounded-[2px] bg-[#F1E7D3] hover:bg-[#DCC9A8] border border-[#493B2D]/60 text-[#C92532] shrink-0 cursor-pointer transition-colors shadow-[1px_1px_0px_#181614]"
                                title="Nghe phát âm cả câu ví dụ"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {ex.vi &&
                              ex.vi.trim() !== '' &&
                              ex.vi.trim() !== '""' &&
                              ex.vi.trim() !== '“”' &&
                              ex.vi.trim() !== '--' && (
                                <p className="font-dm text-[#51483D] text-xs sm:text-[13px] flex items-start gap-1.5 pt-0.5">
                                  <span className="text-[#C92532] font-bold">↳</span>
                                  <span>{ex.vi}</span>
                                </p>
                              )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Back Footer: Shortcuts */}
              <div className="pt-3 border-t border-[#493B2D] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#51483D]">
                <span className="text-[11px] font-mono text-[#796B59]">
                  PHÍM TẮT: [←] TRƯỚC • [→] TIẾP • [SPACE / CLICK] LẬT LẠI MẶT TRƯỚC
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Vintage Press Controls */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          data-sound="flip"
          onClick={handlePrev}
          className="px-5 py-2.5 btn-newspaper-secondary text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Thẻ Trước</span>
        </button>

        <button
          type="button"
          data-sound="stamp"
          onClick={handleToggleMastery}
          className={`px-5 py-2.5 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider border-[1.5px] rounded-[2px] transition-colors flex items-center gap-2 cursor-pointer shadow-[2px_2px_0px_#181614] ${
            isMastered
              ? 'bg-[#2E5A36] text-[#F1E7D3] border-[#181614]'
              : 'bg-[#F1E7D3] hover:bg-[#DCE6D5] text-[#181614] border-[#181614]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isMastered ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}</span>
        </button>

        <button
          type="button"
          data-sound="flip"
          onClick={handleNext}
          className="px-5 py-2.5 btn-newspaper-red text-xs sm:text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <span>Thẻ Tiếp</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

