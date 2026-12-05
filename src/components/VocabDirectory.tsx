import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { triggerMiniBurst } from '../utils/celebration';
import { 
  Search, Volume2, 
  Lightbulb, RotateCcw,
  X, Check, ArrowRight,
  Undo2, Star, Shuffle, ChevronLeft, BookOpen, Plus,
  Globe, LayoutGrid, Sparkles, Languages, Loader2
} from 'lucide-react';
import {
  VOCAB_DATABASE,
  GRAMMAR_TIPS,
  VocabItem,
  ensureVocabDatabaseLoaded,
  isVocabDatabaseLoaded,
  getVocabDatabaseVersion,
  VOCAB_DB_LOADED_EVENT
} from '../data/vocabularyData';
import { VocabGlobe3D } from './VocabGlobe3D';
import {
  getMergedVocabularyPool,
  resolveEnrichedWordEntry,
  getSixCollocationsForWord,
  getTwoExamplesForWord,
  sanitizeNote,
  isBlank
} from '../data/academicLexiconEnrichment';
import { isCustomVocabItem, isGrandMasterVocabItem } from '../data/vocabSanitize';
import {
  EXTRA_GRAMMAR_TIPS,
  getTwoGrammarExamplePairs
} from '../data/doubledWorkspaceData';
import { AcademicWordDetailModal } from './AcademicWordDetailModal';
import { ContentImporterModal } from './ContentImporterModal';
import { EditorialCardGridSkeleton } from './EditorialSkeleton';
import { getMasteredWordIds, toggleMasteredWord } from '../utils/storage';
import { speakWord } from '../utils/soundAndSpeech';
import { playTier4Stamp } from '../utils/soundManager';
import { useAnalytics } from '../context/AnalyticsContext';
import { TutorExplanationData } from './LiveAiTutorModal';
import { loadCustomContentStore, CUSTOM_CONTENT_EVENT, CUSTOM_USER_VOCAB_EVENT } from '../services/customContentStore';
import { ENGRAVING_ASSETS, HorizonEngravingHeader } from '../constants/engravings';
import { shuffleArray } from '../utils/shuffle';
import { syncUserDocumentRecord } from '../services/cloudSyncModules';
import {
  COLLOC_VI_CACHE_EVENT,
  formatCollocationWithCache,
  hasUntranslatedCollocations,
  loadCollocViCache,
  translateCardCollocationsWithAI
} from '../utils/collocationTranslateCache';

interface VocabDirectoryProps {
  onBack?: () => void;
  onMasteryChange?: () => void;
  onOpenTutor?: (data?: TutorExplanationData) => void;
  initialSearchQuery?: string;
}

export type DirectoryTab = 'unlearned' | 'mastered' | 'all' | 'grammar';

const CARDS_PER_PAGE = 40;

const TOPICS = [
  { id: 'all', label: 'Tất cả chủ đề' },
  { id: 'modern-lexicon', label: '★ Ngôn ngữ Hiện đại (IG, TikTok, Threads & IELTS Bridge)' },
  { id: 'oxford-c1-c2', label: '★ Đợt 1: 600+ Từ Học Thuật C1-C2 (AWL + Oxford + Pearson)' },
  { id: 'awl-sublist-1', label: '↳ AWL Sublist 1 (Coxhead - Tần suất cao nhất)' },
  { id: 'awl-sublist-2', label: '↳ AWL Sublist 2 (Coxhead - Học thuật cốt lõi)' },
  { id: 'awl-sublist-3-5', label: '↳ AWL Sublist 3-5 (Coxhead - Nghiên cứu & Chính sách)' },
  { id: 'oxford-5000-c1', label: '↳ Oxford 5000 (CEFR C1-C2 Trọng tâm)' },
  { id: 'pearson-acl', label: '↳ Pearson ACL (Academic Collocation List)' },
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

export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const R6_TEMPLATE_EXAMPLE_PREFIXES: readonly string[] = [
  'Experienced professionals always strive to ',
  'Local leaders decided to ',
  'Project coordinators must ',
  'University mentors encourage students to ',
  'Forward-thinking organizations need to ',
  'Advisory committees recommended that teams ',
  'Community members worked together to ',
  'Senior specialists managed to ',
  'Responsible citizens should ',
  'Research groups frequently ',
  'Policy analysts advised the board to ',
  'Dedicated educators often ',
  'Independent observers tend to ',
  'Legal advisors emphasized the need to ',
  'Department directors agreed to ',
  'Modern managers have to ',
  'International delegates pledged to ',
  'Skilled practitioners can easily ',
  'Leading institutions continue to ',
  'Graduate scholars learned how to ',
  'Regional authorities vowed to ',
  'Careful planners always ',
  'Dedicated teams are working hard to ',
  'Executive committees must ',
  'Recent empirical studies highlight the importance of ',
  'Policy specialists closely examined ',
  'Modern organizations rely heavily on ',
  'University lecturers often discuss ',
  'Effective management requires attention to ',
  'Independent reviewers identified ',
  'Field researchers emphasized that ',
  'Local institutions allocated resources to support ',
  'Experienced practitioners paid special attention to ',
  'Social historians pointed out that ',
  'Community members welcomed ',
  'Academic seminars provide an ideal forum for scholars to analyze ',
  'Senior leaders recognized that ',
  'Regulatory frameworks must account for ',
  'Interdisciplinary teams monitored ',
  'Educational reformers argued that ',
  'Investigative journalists documented ',
  'Comprehensive surveys demonstrated that ',
  'Strategic planners incorporated ',
  'Public agencies issued clear guidelines on ',
  'Technical consultants recommended ',
  'Cultural researchers recorded ',
  'Oversight committees scrutinized ',
  'Behavioral scientists observed that ',
  'The proposed solution proved to be ',
  'Many participants remained ',
  'Independent analysts noted that the new approach is ',
  'Local residents became ',
  'Experienced professionals must stay ',
  'The review panel concluded that the initiative is ',
  'Young learners often feel ',
  'Historical records indicate that the traditional practice remained ',
  'Researchers found that overall performance was ',
  'Public responses to the program were ',
  'Dedicated professionals continue to perform their duties ',
  'Project teams coordinated their efforts ',
  'University researchers documented the key findings ',
  'Local enterprises adapted their operations ',
  'Citizens across the region participated in the public initiative ',
  'Skilled negotiators resolved the complex issue ',
  'Community volunteers organized the educational workshop ',
  'Public institutions provide essential services '
];

function isR6TemplateExample(item: VocabItem): boolean {
  const ex = typeof item.exampleEn === 'string' ? item.exampleEn.trim() : '';
  if (!ex) return false;
  return R6_TEMPLATE_EXAMPLE_PREFIXES.some((prefix) => ex.startsWith(prefix));
}

export const VocabDirectory: React.FC<VocabDirectoryProps> = ({
  onMasteryChange,
  onOpenTutor,
  initialSearchQuery = ''
}) => {
  const { recordLearningWord, wordProgressMap } = useAnalytics();
  const [activeTab, setActiveTab] = useState<DirectoryTab>('unlearned');
  const [searchTerm, setSearchTerm] = useState<string>(initialSearchQuery);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState<string>(initialSearchQuery);
  const [vocabDbVer, setVocabDbVer] = useState<number>(() => getVocabDatabaseVersion());
  const [isVocabLoading, setIsVocabLoading] = useState<boolean>(() => !isVocabDatabaseLoaded());

  useEffect(() => {
    let mounted = true;
    if (!isVocabDatabaseLoaded()) {
      setIsVocabLoading(true);
      void ensureVocabDatabaseLoaded().then(() => {
        if (mounted) {
          setVocabDbVer(getVocabDatabaseVersion());
          setIsVocabLoading(false);
        }
      });
    }
    const onDbLoaded = () => {
      setVocabDbVer(getVocabDatabaseVersion());
      setIsVocabLoading(false);
    };
    window.addEventListener(VOCAB_DB_LOADED_EVENT, onDbLoaded);
    return () => {
      mounted = false;
      window.removeEventListener(VOCAB_DB_LOADED_EVENT, onDbLoaded);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [selectedPos, setSelectedPos] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Date.now());
  const [masteredIds, setMasteredIds] = useState<string[]>(() => getMasteredWordIds());
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [customVocab, setCustomVocab] = useState<VocabItem[]>(() => loadCustomContentStore().customVocab);
  const [selectedDetailWord, setSelectedDetailWord] = useState<VocabItem | null>(null);
  const [isImporterOpen, setIsImporterOpen] = useState<boolean>(false);
  const [recallMode, setRecallMode] = useState<'none' | 'redact-meaning' | 'redact-word'>('none');
  const [revealedCardIds, setRevealedCardIds] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<'globe' | 'grid'>('grid');
  const [selectedGlobeWord, setSelectedGlobeWord] = useState<VocabItem | null>(null);
  const [seedFiveTrigger, setSeedFiveTrigger] = useState<number>(0);
  const [globePinCount, setGlobePinCount] = useState<number>(0);
  const [globeUnavailable, setGlobeUnavailable] = useState<boolean>(false);
  const [collocViCache, setCollocViCache] = useState<Record<string, string>>(() => loadCollocViCache());
  const [translatingCollocIds, setTranslatingCollocIds] = useState<Record<string, boolean>>({});
  const [collocTranslateError, setCollocTranslateError] = useState<{ id: string; msg: string } | null>(null);

  const handleGlobeFallback = useCallback(() => {
    setGlobeUnavailable(true);
    setViewMode('grid');
  }, []);

  const handleSeedFiveWords = useCallback(() => {
    setSeedFiveTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    if (viewMode !== 'globe' || activeTab === 'grammar') {
      setSelectedGlobeWord(null);
      setGlobePinCount(0);
    }
  }, [viewMode, activeTab]);

  const toggleRevealCard = useCallback((id: string) => {
    setRevealedCardIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  useEffect(() => {
    if (initialSearchQuery !== undefined && initialSearchQuery.trim() !== '') {
      setSearchTerm(initialSearchQuery);
      setActiveTab('all');
    }
  }, [initialSearchQuery]);

  useEffect(() => {
    const handleGlobalDictSearch = (e: Event) => {
      const customEvent = e as CustomEvent<{ query?: string }>;
      if (customEvent.detail?.query !== undefined) {
        setSearchTerm(customEvent.detail.query);
        setActiveTab('all');
        setCurrentPage(1);
      }
    };
    window.addEventListener('open-vocab-directory-search', handleGlobalDictSearch);
    return () => window.removeEventListener('open-vocab-directory-search', handleGlobalDictSearch);
  }, []);

  useEffect(() => {
    const refreshCustom = () => {
      setCustomVocab(loadCustomContentStore().customVocab);
      setCurrentPage(1);
    };
    const refreshMasterySync = () => {
      setMasteredIds(getMasteredWordIds());
    };
    const refreshCollocCache = () => {
      setCollocViCache({ ...loadCollocViCache() });
    };
    window.addEventListener(CUSTOM_CONTENT_EVENT, refreshCustom);
    window.addEventListener(CUSTOM_USER_VOCAB_EVENT, refreshCustom);
    window.addEventListener(COLLOC_VI_CACHE_EVENT, refreshCollocCache);
    window.addEventListener('master-english-word-progress-changed', refreshMasterySync);
    window.addEventListener('master-english-cloud-synced', refreshMasterySync);
    window.addEventListener('storage', refreshMasterySync);
    return () => {
      window.removeEventListener(CUSTOM_CONTENT_EVENT, refreshCustom);
      window.removeEventListener(CUSTOM_USER_VOCAB_EVENT, refreshCustom);
      window.removeEventListener(COLLOC_VI_CACHE_EVENT, refreshCollocCache);
      window.removeEventListener('master-english-word-progress-changed', refreshMasterySync);
      window.removeEventListener('master-english-cloud-synced', refreshMasterySync);
      window.removeEventListener('storage', refreshMasterySync);
    };
  }, []);

  const handleTranslateCardCollocations = useCallback(
    async (item: VocabItem, collocations: string[], e: React.MouseEvent) => {
      e.stopPropagation();
      if (translatingCollocIds[item.id]) return;
      setCollocTranslateError((prev) => (prev?.id === item.id ? null : prev));
      setTranslatingCollocIds((prev) => ({ ...prev, [item.id]: true }));
      try {
        const updated = await translateCardCollocationsWithAI({
          word: item.word,
          meaning: item.meaning,
          pos: item.pos,
          collocations
        });
        setCollocViCache({ ...updated });
      } catch (err: any) {
        setCollocTranslateError({
          id: item.id,
          msg: err?.message || 'Không thể dịch cụm từ lúc này.'
        });
      } finally {
        setTranslatingCollocIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
      }
    },
    [translatingCollocIds]
  );

  const allVocabDatabase = useMemo<VocabItem[]>(() => {
    return getMergedVocabularyPool(VOCAB_DATABASE, customVocab);
  }, [customVocab, vocabDbVer]);

  const vocabByIdMap = useMemo(() => {
    const map = new Map<string, VocabItem>();
    for (const item of allVocabDatabase) {
      map.set(item.id, item);
    }
    return map;
  }, [allVocabDatabase]);

  // Dynamic quality-tiered default order:
  // 1. User custom imported words pinned at top
  // 2. Grand Master standardized cards (mastere-GRAND-MASTER-clean.json)
  // 3. Curated / handwritten non-r6 static cards
  // 4. Remaining r6 template cards
  const shuffledDatabase = useMemo<VocabItem[]>(() => {
    const customItems: VocabItem[] = [];
    const grandMasterItems: VocabItem[] = [];
    const handwrittenStaticItems: VocabItem[] = [];
    const templateFallbackItems: VocabItem[] = [];

    for (const item of allVocabDatabase) {
      if (isCustomVocabItem(item)) {
        customItems.push(item);
      } else if (isGrandMasterVocabItem(item)) {
        grandMasterItems.push(item);
      } else if (!isR6TemplateExample(item) && Boolean(item.exampleEn && item.exampleEn.trim().length > 2)) {
        handwrittenStaticItems.push(item);
      } else {
        templateFallbackItems.push(item);
      }
    }

    return [
      ...customItems,
      ...shuffleArray(grandMasterItems),
      ...shuffleArray(handwrittenStaticItems),
      ...shuffleArray(templateFallbackItems)
    ];
  }, [allVocabDatabase, shuffleSeed]);

  // Toast feedback state when marking a word
  const [toast, setToast] = useState<{
    id: string;
    word: string;
    action: 'mastered' | 'unlearned';
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handlePlayWord = useCallback((word: string) => {
    setPlayingWord(word);
    speakWord(word);
    setTimeout(() => {
      setPlayingWord((curr) => (curr === word ? null : curr));
    }, 1200);
  }, []);

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  const handleToggle = useCallback((id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const originEl = (e?.currentTarget as HTMLElement) || null;
    playTier4Stamp();
    const targetWord = vocabByIdMap.get(id);

    // 1. Instant Optimistic UI update on button & counters (< 5ms)
    let nextMastered = false;
    setMasteredIds((prev) => {
      const currentlyMastered = prev.includes(id);
      nextMastered = !currentlyMastered;
      return nextMastered ? [...prev, id] : prev.filter((item) => item !== id);
    });

    const isNowMastered = !masteredSet.has(id);
    if (isNowMastered) {
      triggerMiniBurst(originEl);
      setToast({
        id,
        word: targetWord?.word || 'Từ vựng',
        action: 'mastered'
      });
    } else {
      setToast({
        id,
        word: targetWord?.word || 'Từ vựng',
        action: 'unlearned'
      });
    }

    // 2. Persist locally & sync to Supabase in background without blocking frame paint
    window.setTimeout(() => {
      toggleMasteredWord(id);
      React.startTransition(() => {
        onMasteryChange?.();
        if (targetWord) {
          recordLearningWord(
            id,
            targetWord.word,
            isNowMastered ? 'mastered' : 'unmastered',
            'Kho từ',
            { ipa: targetWord.ipa, meaning: targetWord.meaning, level: targetWord.level }
          );
        }
      });
      if (targetWord) {
        void syncUserDocumentRecord({
          doc_key: `vocab_doc:${id}`,
          title: targetWord.word,
          category: targetWord.tags?.[0] || 'vocabulary',
          content: targetWord.exampleEn || targetWord.meaning || '',
          notes: `${targetWord.ipa || ''} — ${targetWord.meaning || ''}`.trim(),
          is_bookmarked: isNowMastered,
          is_read: isNowMastered,
          metadata: {
            wordId: id,
            level: targetWord.level || '',
            pos: targetWord.pos || ''
          }
        });
      }
    }, 0);
  }, [vocabByIdMap, masteredSet, onMasteryChange, recordLearningWord]);

  const handleUndoToast = useCallback(() => {
    if (!toast) return;
    const nowMastered = toggleMasteredWord(toast.id);
    const targetWord = vocabByIdMap.get(toast.id);
    if (targetWord) {
      recordLearningWord(
        toast.id,
        targetWord.word,
        nowMastered ? 'mastered' : 'unmastered',
        'Kho từ',
        { ipa: targetWord.ipa, meaning: targetWord.meaning, level: targetWord.level }
      );
    }
    setMasteredIds(getMasteredWordIds());
    onMasteryChange?.();
    setToast(null);
  }, [toast, vocabByIdMap, onMasteryChange, recordLearningWord]);

  const masteredCount = useMemo(() => {
    return allVocabDatabase.reduce((acc, item) => (masteredSet.has(item.id) ? acc + 1 : acc), 0);
  }, [masteredSet, allVocabDatabase]);

  // Filter words across the full vocabulary store with 180ms debounced search + useMemo
  const filteredWords = useMemo(() => {
    const rawTerm = debouncedSearchTerm.trim().toLowerCase();
    const normalizedTerm = rawTerm ? removeVietnameseTones(rawTerm) : '';

    // When searching, search across the full database and rank exact/prefix matches first;
    // when browsing, use the dynamically shuffled order so page 1 is never fixed.
    const sourceList = rawTerm ? allVocabDatabase : shuffledDatabase;

    const matched = sourceList.filter(item => {
      const isMastered = masteredSet.has(item.id);

      // Status filtering based on active tab
      if (activeTab === 'unlearned' && isMastered) return false;
      if (activeTab === 'mastered' && !isMastered) return false;

      // POS matching
      if (selectedPos !== 'all' && item.pos !== selectedPos) return false;

      // Level matching
      if (selectedLevel !== 'all' && item.level !== selectedLevel) return false;

      // Topic matching
      if (selectedTopic !== 'all' && (!item.tags || !item.tags.includes(selectedTopic))) return false;

      // Search matching across word, ipa, meaning (with & without tones), and collocations
      if (!rawTerm) return true;

      const wordLower = item.word.toLowerCase();
      if (wordLower.includes(rawTerm) || removeVietnameseTones(wordLower).includes(normalizedTerm)) {
        return true;
      }

      if (item.ipa && item.ipa.toLowerCase().includes(rawTerm)) {
        return true;
      }

      const meaningLower = item.meaning.toLowerCase();
      if (
        meaningLower.includes(rawTerm) ||
        removeVietnameseTones(meaningLower).includes(normalizedTerm)
      ) {
        return true;
      }

      if (
        item.collocations &&
        item.collocations.some(c => {
          const cLower = c.toLowerCase();
          return cLower.includes(rawTerm) || removeVietnameseTones(cLower).includes(normalizedTerm);
        })
      ) {
        return true;
      }

      return false;
    });

    if (!rawTerm) return matched;

    // Prioritize exact word match -> startsWith word match -> meaning match -> collocation match
    return [...matched].sort((a, b) => {
      const aWord = a.word.toLowerCase();
      const bWord = b.word.toLowerCase();
      if (aWord === rawTerm && bWord !== rawTerm) return -1;
      if (bWord === rawTerm && aWord !== rawTerm) return 1;
      if (aWord.startsWith(rawTerm) && !bWord.startsWith(rawTerm)) return -1;
      if (bWord.startsWith(rawTerm) && !aWord.startsWith(rawTerm)) return 1;
      return 0;
    });
  }, [debouncedSearchTerm, selectedPos, selectedLevel, selectedTopic, activeTab, masteredSet, allVocabDatabase, shuffledDatabase]);

  // Reset page to 1 whenever filters or tab changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchTerm, selectedPos, selectedLevel, selectedTopic, activeTab, shuffleSeed]);

  const totalPages = Math.max(1, Math.ceil(filteredWords.length / CARDS_PER_PAGE));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const pageStartIndex = (currentPage - 1) * CARDS_PER_PAGE;
  const visibleWords = useMemo(() => {
    return filteredWords.slice(pageStartIndex, pageStartIndex + CARDS_PER_PAGE);
  }, [filteredWords, pageStartIndex]);

  const handleShuffleWords = useCallback(() => {
    setShuffleSeed(Date.now() + Math.random());
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchTerm('');
    setSelectedTopic('all');
    setSelectedPos('all');
    setSelectedLevel('all');
    setShuffleSeed(Date.now() + Math.random());
    setCurrentPage(1);
  }, []);

  const totalVocab = allVocabDatabase.length;
  const unlearnedCount = Math.max(0, totalVocab - masteredCount);

  const globeFilterKey = `${activeTab}|${debouncedSearchTerm.trim().toLowerCase()}|${selectedTopic}|${selectedPos}|${selectedLevel}|shuffle:${shuffleSeed}`;

  const liveSelectedGlobeWord = useMemo(() => {
    if (!selectedGlobeWord) return null;
    return vocabByIdMap.get(selectedGlobeWord.id) || selectedGlobeWord;
  }, [selectedGlobeWord, vocabByIdMap]);

  // Shared exact vocabulary card renderer (used by both the untouched 2-column Grid View and 3D Globe Right Detail Panel)
  const renderVocabCard = (item: VocabItem, displayIndex: number, useMotionLayout = true) => {
    const isMastered = masteredSet.has(item.id);
    const srsStatus = wordProgressMap[item.id]?.status;
    const isReviewing = !isMastered && (srsStatus === 'learning' || srsStatus === 'reviewing');
    const isPlaying = playingWord === item.word;
    const topicTag = (item.tags && item.tags[0]) || 'Academic';
    const enrichedItem = resolveEnrichedWordEntry(item);
    const memoryNote =
      isCustomVocabItem(item) || isGrandMasterVocabItem(item)
        ? !isBlank(item.detailedNote)
          ? String(item.detailedNote)
          : ''
        : sanitizeNote(item.detailedNote);

    const cardContent = (
      <>
        <div className="space-y-2.5">
          {/* Row 1: Natural Index + Bold Headword + IPA Box + Right Action Buttons */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-baseline gap-2.5 flex-wrap min-w-0">
              <span className="font-mono font-bold text-sm text-[#5C5549]">
                {displayIndex}.
              </span>
              <button
                type="button"
                onClick={() => {
                  if (recallMode === 'redact-word' && !revealedCardIds[item.id]) {
                    toggleRevealCard(item.id);
                  } else {
                    handlePlayWord(item.word);
                  }
                }}
                className={`font-dm font-black text-2xl sm:text-[26px] text-[#181614] hover:text-[#8C1D18] transition-colors cursor-pointer text-left leading-none px-1 ${
                  recallMode === 'redact-word'
                    ? revealedCardIds[item.id]
                      ? 'newspaper-redacted-revealed'
                      : 'newspaper-redacted'
                    : ''
                }`}
                title={
                  recallMode === 'redact-word' && !revealedCardIds[item.id]
                    ? 'Bấm để mở khóa từ tiếng Anh'
                    : 'Bấm để nghe phát âm'
                }
              >
                {item.word}
              </button>
              {item.ipa && recallMode !== 'redact-word' && (
                <span className="px-2.5 py-0.5 rounded-none bg-[#E9DCC2] border border-[#181614]/50 font-mono text-xs text-[#5C5549]">
                  {item.ipa}
                </span>
              )}
            </div>

            {/* Top-Right 3 Vintage Action Buttons: Audio, Star (Mastered), AI */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handlePlayWord(item.word)}
                className={`w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer ${
                  isPlaying
                    ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614] audio-playing'
                    : 'bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border-[#493B2D]'
                }`}
                title="Nghe phát âm"
              >
                <Volume2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={(e) => handleToggle(item.id, e)}
                className={`w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer ${
                  isMastered
                    ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614]'
                    : 'bg-[#F1E7D3] hover:bg-[#E8B7AC]/60 text-[#C92532] border-[#C92532]'
                }`}
                title={isMastered ? 'Đã thuộc (Bấm để hoàn tác)' : 'Đánh dấu Đã thuộc'}
              >
                <Star className={`w-4 h-4 ${isMastered ? 'fill-[#F1E7D3]' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onOpenTutor) {
                    onOpenTutor({
                      title: `Phân tích chuyên sâu: ${item.word}`,
                      word1: item.word,
                      ipa: item.ipa,
                      meaning: item.meaning,
                      nuanceExplanation: memoryNote,
                      writingExample:
                        item.exampleEn ||
                        `Researchers highlighted the significance of ${item.word} in contemporary studies.`,
                      speakingExample:
                        item.collocations?.[0] ||
                        `From my perspective, ${item.word} is a key aspect of this issue.`,
                      commonMistake:
                        'Lưu ý kết hợp đúng Collocation và từ loại trong câu học thuật.',
                      examTip: `Sử dụng cụm "${item.collocations?.[0] || item.word}" để nâng điểm tiêu chí Lexical Resource lên Band 7.0+.`
                    });
                  } else {
                    window.dispatchEvent(
                      new CustomEvent('open-ai-tutor-word', {
                        detail: { word: item.word }
                      })
                    );
                  }
                }}
                className="px-2.5 h-8 rounded-[6px] bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border border-[#181614] font-mono font-bold text-[11px] flex items-center justify-center cursor-pointer"
                title="Hỏi Giáo sư Mèo về từ này"
              >
                <span>{isMastered ? '✓' : 'AI'}</span>
              </button>
            </div>
          </div>

          {/* Row 2: POS, Level, Corpus Source, Topic & SRS Status Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-[4px] bg-[#E8B7AC]/65 border border-[#C92532] text-[#C92532] text-[11px] font-mono font-bold lowercase">
              {item.pos}
            </span>
            {item.level && (
              <span className="px-2 py-0.5 rounded-[4px] bg-[#E9DCC2] border border-[#493B2D]/60 text-[#51483D] text-[11px] font-mono font-bold">
                {item.level}
              </span>
            )}
            {enrichedItem.source_corpus && (
              <span className="px-2 py-0.5 rounded-[4px] bg-[#181614] text-[#F1E7D3] border border-[#C92532] text-[10px] font-mono font-bold">
                ★ {enrichedItem.source_corpus}
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[#E9DCC2] border border-[#493B2D]/60 text-[#51483D] text-[11px] font-dm font-semibold capitalize">
              {topicTag}
            </span>
            {isMastered && (
              <span className="px-2 py-0.5 rounded-[4px] bg-[#181614] text-[#F1E7D3] text-[10px] font-dm font-bold">
                Đã thuộc
              </span>
            )}
            {isReviewing && (
              <span className="px-2 py-0.5 rounded-[4px] bg-[#DCC9A8] border border-[#493B2D] text-[#181614] text-[10px] font-dm font-bold">
                Đang ôn SRS
              </span>
            )}
          </div>

          {/* Row 3: Bold Vietnamese Meaning (with Newspaper Redaction Active Recall support) */}
          <div
            onClick={() => {
              if (recallMode === 'redact-meaning') {
                toggleRevealCard(item.id);
              }
            }}
            title={
              recallMode === 'redact-meaning' && !revealedCardIds[item.id]
                ? 'Bấm vào dải mực đen để đối chiếu nghĩa tiếng Việt'
                : undefined
            }
            className="space-y-1"
          >
            <p
              className={`font-dm font-extrabold text-[15px] text-[#181614] leading-snug px-1.5 py-0.5 ${
                recallMode === 'redact-meaning'
                  ? revealedCardIds[item.id]
                    ? 'newspaper-redacted-revealed'
                    : 'newspaper-redacted'
                  : ''
              }`}
            >
              {item.meaning}
            </p>
            {recallMode === 'redact-meaning' && !revealedCardIds[item.id] && (
              <span className="inline-block font-mono text-[10px] font-bold uppercase text-[#8C1D18] cursor-pointer">
                [BẤM VÀO DẢI MỰC ĐEN ĐỂ LẬT NGHĨA]
              </span>
            )}
          </div>

          {/* Row 4: Red Left-Bordered Memory Box */}
          {memoryNote && (
            <div className="p-2.5 rounded-[4px] bg-[#E9DCC2]/90 border border-[#493B2D]/40 border-l-4 border-l-[#C92532] text-xs font-dm text-[#181614] flex items-start gap-1.5">
              <span className="text-[#C92532] font-bold shrink-0">⚡</span>
              <span className="leading-relaxed">
                <strong className="text-[#C92532]">Ghi nhớ nhanh:</strong> {memoryNote}
              </span>
            </div>
          )}

          {/* Row 5: Collocations Chips (6 Academic Collocations) */}
          {(() => {
            const sixCollocations = getSixCollocationsForWord(item);
            if (sixCollocations.length === 0) return null;
            const needsTranslation = hasUntranslatedCollocations(sixCollocations, collocViCache);
            const isTranslating = Boolean(translatingCollocIds[item.id]);
            const errMsg = collocTranslateError?.id === item.id ? collocTranslateError.msg : '';
            return (
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-dm font-extrabold text-[#181614]">
                    Collocations:
                  </span>
                  {needsTranslation && (
                    <button
                      type="button"
                      disabled={isTranslating}
                      onClick={(e) => handleTranslateCardCollocations(item, sixCollocations, e)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#F5ECD9] hover:bg-[#E9DCC2] disabled:opacity-60 border border-[#493B2D]/60 text-[10.5px] font-mono font-bold text-[#493B2D] hover:text-[#991D27] hover:border-[#991D27] transition-colors cursor-pointer"
                      title="Dùng AI dịch nghĩa tiếng Việt cho các cụm từ trên thẻ này (lưu cache trên máy)"
                    >
                      {isTranslating ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Languages className="w-3 h-3" />
                      )}
                      <span>{isTranslating ? 'Đang dịch...' : 'Dịch cụm từ'}</span>
                    </button>
                  )}
                  {sixCollocations.map((c, i) => {
                    const displayLabel = formatCollocationWithCache(c, collocViCache);
                    return (
                      <button
                        key={i}
                        type="button"
                        data-sound="none"
                        data-speak="true"
                        data-speak-only="true"
                        data-collocation="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(c);
                        }}
                        className="collocation-tag inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[4px] bg-[#E9DCC2] hover:bg-[#E8B7AC]/60 border border-[#C92532]/60 text-xs font-dm font-bold text-[#991D27] cursor-pointer transition-colors text-left"
                        title="Bấm để nghe phát âm cụm từ tiếng Anh"
                      >
                        <span className="text-[#C92532]">⚡</span>
                        <span>{displayLabel}</span>
                      </button>
                    );
                  })}
                </div>
                {errMsg && (
                  <p className="text-[11px] font-mono text-[#991D27]">{errMsg}</p>
                )}
              </div>
            );
          })()}
        </div>

        {/* Row 6: 2 Italic English Examples + Sentence Audio + Oxford Dossier Button */}
        <div className="pt-2 border-t border-[#493B2D]/25 space-y-2 text-xs">
          {(() => {
            const twoEx = getTwoExamplesForWord(item);
            const validEx1 =
              !isBlank(twoEx.en1) &&
              twoEx.en1.trim().length > 2 &&
              twoEx.en1.trim() !== '""' &&
              twoEx.en1.trim() !== '“”';
            if (!validEx1) return null;
            const validEx2 =
              !isBlank(twoEx.en2) &&
              twoEx.en2.trim().length > 2 &&
              twoEx.en2.trim() !== '""' &&
              twoEx.en2.trim() !== '“”' &&
              twoEx.en2.trim().toLowerCase() !== twoEx.en1.trim().toLowerCase();
            return (
              <div data-sound="none" data-example="true" className="example-box space-y-1.5">
                <div className="space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      data-sound="none"
                      data-speak="true"
                      data-speak-only="true"
                      data-example="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(twoEx.en1);
                      }}
                      title="Bấm để nghe phát âm câu ví dụ"
                      className="example-sentence font-serif italic font-bold text-[13px] text-[#181614] hover:text-[#C92532] leading-relaxed cursor-pointer transition-colors"
                    >
                      “{twoEx.en1}”
                    </p>
                    <button
                      type="button"
                      data-sound="none"
                      data-speak="true"
                      data-speak-only="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(twoEx.en1);
                      }}
                      className="p-1 rounded-[3px] bg-[#E9DCC2] hover:bg-[#DCC9A8] border border-[#493B2D]/60 text-[#C92532] shrink-0 cursor-pointer"
                      title="Nghe phát âm cả câu ví dụ"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {!isBlank(twoEx.vi1) && twoEx.vi1.trim() !== '""' && twoEx.vi1.trim() !== '“”' && (
                    <p className="font-dm text-[#51483D] flex items-start gap-1.5">
                      <span className="text-[#C92532] font-bold">↳</span>
                      <span>{twoEx.vi1}</span>
                    </p>
                  )}
                </div>

                {validEx2 && (
                  <div className="space-y-0.5 pt-1 border-t border-dashed border-[#493B2D]/25">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        data-sound="none"
                        data-speak="true"
                        data-speak-only="true"
                        data-example="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(twoEx.en2);
                        }}
                        title="Bấm để nghe phát âm câu ví dụ 2"
                        className="example-sentence font-serif italic font-bold text-[13px] text-[#181614] hover:text-[#C92532] leading-relaxed cursor-pointer transition-colors"
                      >
                        “{twoEx.en2}”
                      </p>
                      <button
                        type="button"
                        data-sound="none"
                        data-speak="true"
                        data-speak-only="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(twoEx.en2);
                        }}
                        className="p-1 rounded-[3px] bg-[#E9DCC2] hover:bg-[#DCC9A8] border border-[#493B2D]/60 text-[#C92532] shrink-0 cursor-pointer"
                        title="Nghe phát âm cả câu ví dụ 2"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {!isBlank(twoEx.vi2) && twoEx.vi2.trim() !== '""' && twoEx.vi2.trim() !== '“”' && (
                      <p className="font-dm text-[#51483D] flex items-start gap-1.5">
                        <span className="text-[#C92532] font-bold">↳</span>
                        <span>{twoEx.vi2}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="flex items-center justify-between gap-2 pt-1">
            {(() => {
              const upg = enrichedItem.upgrade_from;
              if (
                isBlank(upg) ||
                /change\s*\/\s*affect|important\s*factor\s*\/\s*issue|\[(verb|noun|adj|adv)\]/i.test(upg)
              ) {
                return <span />;
              }
              return (
                <span className="text-[11px] font-mono text-[#51483D] truncate">
                  Lexical Upgrade: <strong className="text-[#C92532]">{upg} → {item.word}</strong>
                </span>
              );
            })()}
            <button
              type="button"
              data-sound="sub"
              onClick={() => setSelectedDetailWord(item)}
              className="px-2.5 py-1 rounded-[3px] bg-[#181614] hover:bg-[#C92532] text-[#F1E7D3] font-oswald text-[11px] uppercase tracking-wider font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <BookOpen className="w-3 h-3" />
              <span>Hồ sơ Oxford (3 ngữ cảnh)</span>
            </button>
          </div>
        </div>
      </>
    );

    if (useMotionLayout) {
      return (
        <div
          key={item.id}
          className="newspaper-card vocab-card-perf p-4 sm:p-5 flex flex-col justify-between space-y-3 hover:border-[#C92532] transition-colors"
        >
          {cardContent}
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className="newspaper-card p-4 sm:p-5 flex flex-col justify-between space-y-3 border-[#1C1917] shadow-[3px_3px_0px_#1C1917]"
      >
        {cardContent}
      </div>
    );
  };

  return (
    <div className="w-full min-w-0 space-y-6 pb-12 relative">
      {/* Toast Feedback Notification Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -15, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed top-20 right-4 z-50 bg-[#181614] text-[#F1E7D3] px-4 py-3 rounded-[5px] shadow-[3px_3px_0px_#C92532] border-2 border-[#493B2D] flex items-center gap-3 text-xs sm:text-sm max-w-md"
          >
            <div className={`w-7 h-7 rounded-[4px] flex items-center justify-center shrink-0 ${
              toast.action === 'mastered' ? 'bg-[#2E6F40] text-[#F1E7D3]' : 'bg-[#C92532] text-[#F1E7D3]'
            }`}>
              {toast.action === 'mastered' ? <Check className="w-4 h-4" /> : <Undo2 className="w-4 h-4" />}
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">
                {toast.action === 'mastered' ? (
                  <>Đã chuyển <span className="font-bold text-[#E8B7AC]">"{toast.word}"</span> vào mục Đã Thuộc!</>
                ) : (
                  <>Đã chuyển <span className="font-bold text-[#E8B7AC]">"{toast.word}"</span> về mục Cần Học.</>
                )}
              </p>
              {toast.action === 'mastered' && activeTab === 'unlearned' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('mastered');
                    setToast(null);
                  }}
                  className="text-[11px] text-[#DCC9A8] hover:underline mt-0.5 font-medium inline-flex items-center gap-1"
                >
                  <span>Xem mục Từ Đã Thuộc</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleUndoToast}
              className="px-2.5 py-1 text-xs font-bold bg-[#51483D] hover:bg-[#C92532] text-[#F1E7D3] rounded-[4px] transition-colors cursor-pointer shrink-0"
              title="Hoàn tác thao tác vừa rồi"
            >
              Hoàn tác
            </button>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[#DCC9A8] hover:text-[#F1E7D3] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          1. HERO BANNER ("TRANG BÌA BÁO"): TỔNG KHO TƯ LIỆU + TOWER BRIDGE, LONDON
         ===================================================================== */}
      <HorizonEngravingHeader
        engravingSrc={ENGRAVING_ASSETS.architecture.towerBridgeLondon}
        engravingAlt="Tower Bridge, London 19th-Century Engraving"
        figLabel="FIG. III — TOWER BRIDGE, LONDON"
        imageWidthClass="w-full md:w-[48%] lg:w-[48%]"
        imageFitClass="w-full h-full object-cover object-center"
        timerPageId="tong_kho"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 bg-[#1B1816] text-[#F3EAD6]">
              ENCYCLOPEDIC ARCHIVE
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 bg-[#C8202B] text-[#F3EAD6] border border-[#1B1816] shadow-[2px_2px_0px_#1B1816]">
              TỔNG KHO TƯ LIỆU
            </span>
          </div>
          <div className="font-headline uppercase text-[#1B1816] leading-[0.98] tracking-[-0.01em] text-[clamp(34px,3.6vw,52px)]">
            <div>TỔNG KHO TƯ LIỆU &amp;</div>
            <div className="mt-0.5">TRA CỨU BÁCH KHOA</div>
          </div>
          <p className="text-[14px] sm:text-[15px] font-serif italic font-bold text-[#51483D] pt-1">
            Tra cứu định nghĩa, phiên âm IPA và ví dụ học thuật.
          </p>
        </div>
      </HorizonEngravingHeader>

      {/* =====================================================================
          2. VINTAGE SEARCH BAR + 3 FILTER DROPDOWNS + CATEGORY TABS
         ===================================================================== */}
      <div className="space-y-3 pt-1">
        {activeTab !== 'grammar' && (
          <>
            {/* Full-Width Vintage Search Bar across 5,000 words */}
            <div className="flex items-stretch w-full rounded-[6px] border-2 border-[#493B2D] bg-[#F1E7D3] overflow-hidden shadow-[2px_3px_0px_rgba(24,22,20,0.18)]">
              <div className="relative flex-1 flex items-center">
                <Search className="w-5 h-5 text-[#181614] ml-4 shrink-0 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm từ tiếng Anh, nghĩa Việt, collocation..."
                  value={searchTerm}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchTerm(val);
                    // When user searches, automatically search across all words if in unlearned/mastered and no match
                  }}
                  className="w-full px-3.5 py-3 bg-transparent text-sm font-dm text-[#181614] placeholder-[#51483D] focus:outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="mr-2 p-1 text-[#51483D] hover:text-[#C92532] cursor-pointer"
                    title="Xóa tìm kiếm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (searchTerm.trim()) {
                    setActiveTab('all');
                  }
                  setCurrentPage(1);
                }}
                className="px-6 sm:px-8 bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] font-dm font-extrabold text-sm sm:text-base border-l-2 border-[#493B2D] transition-colors cursor-pointer shrink-0"
                style={{ backgroundImage: 'var(--grain)' }}
              >
                Tìm kiếm
              </button>
            </div>

            {/* 3 Equal Vintage Dropdown Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                aria-label="Lọc theo chủ đề IELTS"
                className="input-newspaper h-11 px-4 py-2 text-xs sm:text-sm font-dm font-bold cursor-pointer shadow-[2px_2px_0px_rgba(24,22,20,0.12)]"
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <select
                value={selectedPos}
                onChange={(e) => setSelectedPos(e.target.value)}
                aria-label="Lọc theo loại từ"
                className="input-newspaper h-11 px-4 py-2 text-xs sm:text-sm font-dm font-bold cursor-pointer shadow-[2px_2px_0px_rgba(24,22,20,0.12)]"
              >
                <option value="all">Mọi loại từ</option>
                <option value="noun">Danh từ (Noun)</option>
                <option value="verb">Động từ (Verb)</option>
                <option value="adj">Tính từ (Adj)</option>
                <option value="adv">Trạng từ (Adv)</option>
                <option value="phrase">Cụm từ (Phrase)</option>
                <option value="idiom">Thành ngữ (Idiom)</option>
              </select>

              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                aria-label="Lọc theo trình độ"
                className="input-newspaper h-11 px-4 py-2 text-xs sm:text-sm font-dm font-bold cursor-pointer shadow-[2px_2px_0px_rgba(24,22,20,0.12)]"
              >
                <option value="all">Mọi trình độ (B1 - C2)</option>
                <option value="B1">Band B1</option>
                <option value="B2">Band B2 (IELTS 5.5 - 6.5)</option>
                <option value="C1">Band C1 (IELTS 7.0+)</option>
                <option value="C2">Band C2 (IELTS 8.0+)</option>
              </select>
            </div>
          </>
        )}

        {/* Newspaper Sub-Toolbar: 4 Tabs + Dynamic Shuffle Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-b border-[#493B2D]/40 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('unlearned')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-oswald uppercase tracking-wider font-bold border cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'unlearned'
                  ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614] shadow-[2px_2px_0px_#181614]'
                  : 'bg-[#F1E7D3] text-[#181614] border-[#493B2D] hover:bg-[#DCC9A8]'
              }`}
            >
              <span>Cần Học</span>
              <span className="font-mono text-[10px] opacity-90">
                ({unlearnedCount.toLocaleString('vi-VN')})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mastered')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-oswald uppercase tracking-wider font-bold border cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'mastered'
                  ? 'bg-[#181614] text-[#F1E7D3] border-[#181614] shadow-[2px_2px_0px_#C92532]'
                  : 'bg-[#F1E7D3] text-[#181614] border-[#493B2D] hover:bg-[#DCC9A8]'
              }`}
            >
              <span>Đã Thuộc</span>
              <span className="font-mono text-[10px] opacity-90">
                ({masteredCount.toLocaleString('vi-VN')})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-oswald uppercase tracking-wider font-bold border cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'all'
                  ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614] shadow-[2px_2px_0px_#181614]'
                  : 'bg-[#F1E7D3] text-[#181614] border-[#493B2D] hover:bg-[#DCC9A8]'
              }`}
            >
              <span>Toàn Bộ</span>
              <span className="font-mono text-[10px] opacity-90">
                ({totalVocab.toLocaleString('vi-VN')})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('grammar')}
              className={`px-3 py-1.5 rounded-[4px] text-xs font-oswald uppercase tracking-wider font-bold border cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'grammar'
                  ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614] shadow-[2px_2px_0px_#181614]'
                  : 'bg-[#F1E7D3] text-[#181614] border-[#493B2D] hover:bg-[#DCC9A8]'
              }`}
            >
              <span>Ngữ Pháp</span>
              <span className="font-mono text-[10px] opacity-90">({GRAMMAR_TIPS.length + EXTRA_GRAMMAR_TIPS.length})</span>
            </button>
          </div>

          {activeTab !== 'grammar' && (
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-dm text-[#51483D]">
              {(searchTerm ||
                selectedTopic !== 'all' ||
                selectedPos !== 'all' ||
                selectedLevel !== 'all') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-[#C92532] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Đặt lại lọc</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsImporterOpen(true)}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] border border-[#181614] font-oswald uppercase tracking-wider font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-[2px_2px_0px_#181614]"
                title="Mở công cụ + Nạp / Mở Rộng Dữ Liệu Học Tập (Admin Only)"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Nạp Từ Vựng Vào Kho</span>
              </button>

              <button
                type="button"
                onClick={handleShuffleWords}
                className="px-3 py-1.5 rounded-[4px] bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614] border border-[#493B2D] font-dm font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-[1px_1px_0px_#181614]"
                title={`Xáo trộn ngẫu nhiên bộ từ hiển thị từ kho ${allVocabDatabase.length.toLocaleString('vi-VN')} từ`}
              >
                <Shuffle className="w-3.5 h-3.5 text-[#C92532]" />
                <span>Đổi bộ từ / Làm mới</span>
              </button>

              {/* Segmented View Toggle: 3D Globe vs Grid View */}
              <div
                className="inline-flex items-center rounded-[4px] border border-[#181614] bg-[#F1E7D3] p-0.5 shadow-[1px_1px_0px_#181614]"
                role="group"
                aria-label="Chế độ hiển thị kho từ vựng"
              >
                <button
                  type="button"
                  disabled={globeUnavailable}
                  onClick={() => setViewMode('globe')}
                  className={`px-2.5 py-1 rounded-[3px] text-xs font-oswald uppercase tracking-wider font-bold flex items-center gap-1.5 transition-colors ${
                    globeUnavailable
                      ? 'opacity-45 cursor-not-allowed text-[#51483D]'
                      : viewMode === 'globe'
                      ? 'bg-[#1C1917] text-[#F4EFE6] shadow-[1px_1px_0px_#A67C37] cursor-pointer'
                      : 'text-[#181614] hover:bg-[#E9DCC2] cursor-pointer'
                  }`}
                  title={
                    globeUnavailable
                      ? 'Trình duyệt không hỗ trợ WebGL 3D — đang dùng Dạng Thẻ Lưới'
                      : 'Khám phá từ vựng trên Quả Địa Cầu Học Thuật 3D'
                  }
                >
                  <Globe className={`w-3.5 h-3.5 ${viewMode === 'globe' ? 'text-[#A67C37]' : 'text-[#B32624]'}`} />
                  <span>Bản Đồ 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`px-2.5 py-1 rounded-[3px] text-xs font-oswald uppercase tracking-wider font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#1C1917] text-[#F4EFE6] shadow-[1px_1px_0px_#A67C37]'
                      : 'text-[#181614] hover:bg-[#E9DCC2]'
                  }`}
                  title="Xem danh sách dạng thẻ lưới 2 cột truyền thống"
                >
                  <LayoutGrid className={`w-3.5 h-3.5 ${viewMode === 'grid' ? 'text-[#A67C37]' : 'text-[#181614]'}`} />
                  <span>Dạng Thẻ Lưới</span>
                </button>
              </div>

              {viewMode === 'globe' && !globeUnavailable && (
                <button
                  type="button"
                  onClick={handleSeedFiveWords}
                  disabled={filteredWords.length === 0}
                  className="px-2.5 py-1.5 rounded-[4px] bg-[#F4EFE6] hover:bg-[#E9DCC2] disabled:opacity-45 text-[#1C1917] border border-[#A67C37] font-dm font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-[1px_1px_0px_#1C1917]"
                  title="Gieo ngẫu nhiên 5 từ chưa dùng trong bộ lọc hiện tại lên quả địa cầu"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B32624]" />
                  <span>Gieo ngẫu nhiên 5 từ</span>
                </button>
              )}

              <span>
                {viewMode === 'globe' ? (
                  <>
                    Đã ghim <strong className="text-[#B32624]">{globePinCount}</strong> /{' '}
                    <strong className="text-[#181614]">{filteredWords.length.toLocaleString('vi-VN')}</strong> từ lọc
                  </>
                ) : (
                  <>
                    Trang <strong className="text-[#181614]">{currentPage}</strong>/{totalPages} • Hiện{' '}
                    <strong className="text-[#181614]">{visibleWords.length.toLocaleString('vi-VN')}</strong> /{' '}
                    <strong className="text-[#181614]">{filteredWords.length.toLocaleString('vi-VN')}</strong> từ
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        {/* ACTIVE RECALL BAR: NEWSPAPER REDACTION MODE (Gated behind SHOW_EXPERIMENTAL_UI = false) */}
        {false && activeTab !== 'grammar' && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#E1D2B5] border border-[#181614]">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-[#181614] text-[#E9DCC2] font-mono text-[10px] font-bold uppercase tracking-wider">
                RECALL MODE
              </span>
              <span className="text-xs font-serif font-bold text-[#181614]">
                Chế Độ Che Nghĩa Chủ Động (Newspaper Redaction):
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'none', label: 'Hiện Toàn Bộ' },
                  { id: 'redact-meaning', label: '⬛ Che Nghĩa Tiếng Việt' },
                  { id: 'redact-word', label: '⬛ Che Từ Tiếng Anh' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setRecallMode(m.id);
                    setRevealedCardIds({});
                  }}
                  className={`px-2.5 py-1 text-xs font-mono font-bold uppercase border border-[#181614] transition-colors cursor-pointer ${
                    recallMode === m.id
                      ? 'bg-[#8C1D18] text-[#E9DCC2]'
                      : 'bg-[#E9DCC2] text-[#181614] hover:bg-[#D6C4A3]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          3. TWO-COLUMN VINTAGE NEWSPAPER VOCABULARY CARDS
         ===================================================================== */}
      {activeTab !== 'grammar' && (
        <div className="space-y-4">
          {isVocabLoading && allVocabDatabase.length < 1000 ? (
            <EditorialCardGridSkeleton count={8} columnsClass="grid-cols-1 xl:grid-cols-2" />
          ) : filteredWords.length === 0 ? (
            <div className="newspaper-card p-10 text-center space-y-3">
              <h3 className="font-oswald font-bold text-lg uppercase text-[#181614]">
                {activeTab === 'mastered' && masteredCount === 0
                  ? 'Chưa có từ đã thuộc.'
                  : 'Không tìm thấy từ phù hợp.'}
              </h3>
              <div className="flex items-center justify-center gap-2">
                {searchTerm && activeTab !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="btn-newspaper-red px-5 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Tìm trong Toàn Bộ ({totalVocab.toLocaleString('vi-VN')} từ)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={
                    activeTab === 'mastered' && masteredCount === 0
                      ? () => setActiveTab('unlearned')
                      : handleResetFilters
                  }
                  className="btn-newspaper-secondary px-5 py-2 text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {activeTab === 'mastered' && masteredCount === 0
                      ? 'Xem danh sách Cần Học'
                      : 'Xóa tất cả bộ lọc'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            viewMode === 'globe' && !globeUnavailable ? (
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] gap-4 items-start">
                {/* Left 62%: Interactive 3D Academic Globe */}
                <VocabGlobe3D
                  filteredWords={filteredWords}
                  filterKey={globeFilterKey}
                  masteredSet={masteredSet}
                  selectedWordId={liveSelectedGlobeWord?.id || null}
                  onSelectWord={(word) => setSelectedGlobeWord(word)}
                  seedFiveTrigger={seedFiveTrigger}
                  onPinCountChange={setGlobePinCount}
                  onFallbackToGrid={handleGlobeFallback}
                />

                {/* Right 38%: Exact Reused Vocabulary Detail Card */}
                <div className="min-w-0 space-y-3">
                  {liveSelectedGlobeWord ? (
                    <>
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[4px] bg-[#1C1917] text-[#F4EFE6] border border-[#A67C37] text-[11px] font-mono">
                        <span className="uppercase tracking-wider font-bold text-[#A67C37]">
                          ★ HỒ SƠ TỪ ĐANG CHỌN
                        </span>
                        <span className="text-[#F4EFE6]/85">
                          {globePinCount} / 15 ghim trên địa cầu
                        </span>
                      </div>
                      {renderVocabCard(liveSelectedGlobeWord, Math.max(1, globePinCount), false)}
                    </>
                  ) : (
                    <div className="newspaper-card p-6 space-y-4 border-2 border-[#1C1917] bg-[#F4EFE6] shadow-[3px_3px_0px_#1C1917]">
                      <div className="flex items-center gap-2.5 border-b border-[#493B2D]/35 pb-3">
                        <div className="w-9 h-9 rounded-[4px] bg-[#B32624] text-[#F4EFE6] border border-[#1C1917] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#1C1917]">
                          <Globe className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-[#A67C37]">
                            BẢN ĐỒ HỌC THUẬT
                          </span>
                          <h3 className="font-oswald font-bold text-lg uppercase text-[#1C1917] leading-tight">
                            Chạm địa cầu để mở từ
                          </h3>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSeedFiveWords}
                          className="px-4 py-2 rounded-[4px] bg-[#B32624] hover:bg-[#8E1B1A] text-[#F4EFE6] border border-[#1C1917] font-oswald uppercase tracking-wider font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-[2px_2px_0px_#1C1917]"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Gieo ngẫu nhiên 5 từ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('grid')}
                          className="px-3.5 py-2 rounded-[4px] bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#1C1917] border border-[#493B2D] font-dm font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                          <span>Xem Dạng Thẻ Lưới</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
                {visibleWords.map((item, index) =>
                  renderVocabCard(item, pageStartIndex + index + 1, false)
                )}
              </div>

              {/* 40-Cards-Per-Page Editorial Pagination Bar (Guarantees 60fps DOM size) */}
              <div className="newspaper-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs font-dm text-[#51483D]">
                  Hiển thị từ{' '}
                  <strong className="text-[#181614]">
                    {(pageStartIndex + 1).toLocaleString('vi-VN')}–
                    {Math.min(pageStartIndex + CARDS_PER_PAGE, filteredWords.length).toLocaleString('vi-VN')}
                  </strong>{' '}
                  trên tổng số{' '}
                  <strong className="text-[#181614]">
                    {filteredWords.length.toLocaleString('vi-VN')}
                  </strong>{' '}
                  từ vựng ({CARDS_PER_PAGE} thẻ/trang)
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-sound="major"
                    onClick={handleShuffleWords}
                    className="btn-newspaper-secondary px-3.5 py-2 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.98] transition-all duration-150 ease-out"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#C92532]" />
                    <span>Xáo trộn</span>
                  </button>

                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="btn-newspaper-secondary px-3.5 py-2 text-xs font-bold disabled:opacity-45 cursor-pointer inline-flex items-center gap-1 active:scale-[0.98] transition-all duration-150 ease-out"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Trang trước</span>
                  </button>

                  <span className="px-3 py-2 bg-[#F4EFE6] border border-[#1C1917] font-mono text-xs font-bold text-[#1C1917] tabular-nums">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="btn-newspaper-red px-4 py-2 text-xs font-bold disabled:opacity-45 cursor-pointer inline-flex items-center gap-1 active:scale-[0.98] transition-all duration-150 ease-out"
                  >
                    <span>Trang sau</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
            )
          )}
        </div>
      )}

      {/* Tab: Grammar View */}
      {activeTab === 'grammar' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {[...GRAMMAR_TIPS, ...EXTRA_GRAMMAR_TIPS].map((tip, idx) => {
            const pairs = getTwoGrammarExamplePairs(tip);
            return (
              <div key={idx} className="newspaper-card p-5 space-y-3">
                <div className="flex items-center gap-2.5 border-b border-[#493B2D]/30 pb-2">
                  <div className="w-8 h-8 rounded-[4px] bg-[#C92532] text-[#F1E7D3] border border-[#181614] flex items-center justify-center shrink-0">
                    <Lightbulb className="w-4 h-4" />
                  </div>
                  <h3 className="font-serif font-bold text-base sm:text-lg text-[#181614]">
                    {tip.title}
                  </h3>
                </div>

                <p className="text-xs sm:text-sm font-dm text-[#51483D] leading-relaxed">
                  {tip.rule}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div data-sound="none" className="example-box p-3 bg-[#E8B7AC]/50 border border-[#C92532] rounded-[4px] space-y-1">
                    <span className="font-bold text-[#991D27] block">❌ Lỗi sai phổ biến:</span>
                    <p
                      data-sound="none"
                      data-speak="true"
                      data-speak-only="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(pairs.wrong1);
                      }}
                      title="Bấm để nghe phát âm câu tiếng Anh"
                      className="example-sentence text-[#181614] hover:text-[#C92532] italic font-mono cursor-pointer transition-colors"
                    >
                      {pairs.wrong1}
                    </p>
                    {!isBlank(pairs.wrong2) && (
                      <p
                        data-sound="none"
                        data-speak="true"
                        data-speak-only="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(pairs.wrong2);
                        }}
                        title="Bấm để nghe phát âm câu tiếng Anh"
                        className="example-sentence text-[#181614] hover:text-[#C92532] italic font-mono pt-1 border-t border-[#C92532]/30 cursor-pointer transition-colors"
                      >
                        {pairs.wrong2}
                      </p>
                    )}
                  </div>

                  <div data-sound="none" className="example-box p-3 bg-[#E9DCC2] border border-[#493B2D] rounded-[4px] space-y-1">
                    <span className="font-bold text-[#1E5E3A] block">✅ Cách dùng chuẩn xác:</span>
                    <p
                      data-sound="none"
                      data-speak="true"
                      data-speak-only="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakWord(pairs.correct1);
                      }}
                      title="Bấm để nghe phát âm câu tiếng Anh chuẩn"
                      className="example-sentence text-[#181614] hover:text-[#C92532] font-mono cursor-pointer transition-colors"
                    >
                      {pairs.correct1}
                    </p>
                    {!isBlank(pairs.correct2) && (
                      <p
                        data-sound="none"
                        data-speak="true"
                        data-speak-only="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(pairs.correct2);
                        }}
                        title="Bấm để nghe phát âm câu tiếng Anh chuẩn"
                        className="example-sentence text-[#181614] hover:text-[#C92532] font-mono pt-1 border-t border-[#493B2D]/30 cursor-pointer transition-colors"
                      >
                        {pairs.correct2}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-xs p-2.5 bg-[#DCC9A8] border-l-4 border-l-[#C92532] text-[#181614] rounded-r-[4px]">
                  <strong className="text-[#C92532] font-bold">⚡ Ghi nhớ:</strong> {tip.takeaway}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Oxford / Cambridge Academic Word Detail Modal */}
      <AcademicWordDetailModal
        item={selectedDetailWord}
        isOpen={Boolean(selectedDetailWord)}
        onClose={() => setSelectedDetailWord(null)}
        isMastered={selectedDetailWord ? masteredIds.includes(selectedDetailWord.id) : false}
        onToggleMastered={(id, e) => handleToggle(id, e)}
        onOpenAiTutor={(entry) => {
          setSelectedDetailWord(null);
          if (onOpenTutor) {
            onOpenTutor({
              title: `Phân tích chuyên sâu: ${entry.word}`,
              word1: entry.word,
              ipa: `${entry.ipa_uk} | ${entry.ipa_us}`,
              meaning: entry.core_meaning_vi,
              nuanceExplanation: `${entry.feynman_explanation} (${entry.academic_nuance.usage_note})`,
              writingExample: entry.examples[1]?.sentence_en || entry.examples[0]?.sentence_en,
              speakingExample: entry.examples[0]?.sentence_en,
              commonMistake: `Nâng cấp từ: ${entry.upgrade_from} → ${entry.current_word}`,
              examTip: entry.academic_nuance.exam_application
            });
          } else {
            window.dispatchEvent(
              new CustomEvent('open-ai-tutor-word', {
                detail: { word: entry.word }
              })
            );
          }
        }}
      />

      <ContentImporterModal
        isOpen={isImporterOpen}
        onClose={() => setIsImporterOpen(false)}
        defaultTab="vocab"
      />
    </div>
  );
};
