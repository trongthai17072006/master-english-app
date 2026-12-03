import { VOCAB_DATABASE, VocabItem } from '../data/vocabularyData';
import {
  EXPANDED_PDF_KNOWLEDGE_LIBRARY,
  PdfKnowledgeRecord,
  StructureCategory,
  DifficultyBand,
  ContextDomain
} from '../data/expandedPdfLibraryData';
import { VSTEP_PDF_AS_KNOWLEDGE_RECORDS } from '../data/vstepPdfKnowledgeBankData';
import {
  getMergedVocabularyPool,
  getOxford30AsVocabItems,
  invalidateMergedVocabularyPoolCache
} from '../data/academicLexiconEnrichment';
import { CUSTOM_CONTENT_EVENT } from '../services/customContentStore';

export const GRAND_MASTER_DATA_URL = '/data/mastere-GRAND-MASTER-clean.json';
export const GRAND_MASTER_LOADED_EVENT = 'master-english-grand-master-loaded';

export interface GrandMasterExample {
  en?: string;
  vi?: string;
}

export interface GrandMasterItem {
  card_key: string;
  type: 'vocab' | 'grammar';
  word: string;
  ipa?: string;
  pos?: string;
  level?: 'B1' | 'B2' | 'C1' | 'C2' | string;
  topic?: string;
  meaning?: string;
  collocations?: string[];
  examples?: GrandMasterExample[];
  note?: string;
  tags?: string[];
  source_module?: string;
  front_text?: string;
  back_text?: string;
}

export interface GrandMasterMeta {
  name?: string;
  sources?: string[];
  thang11_count?: number;
  goc_clean_count?: number;
  grand_total_cards?: number;
  schema_version?: string;
  types?: Record<string, number>;
  levels?: Record<string, number>;
  topics?: Record<string, number>;
}

export interface GrandMasterDatasetV1 {
  meta?: GrandMasterMeta;
  items?: GrandMasterItem[];
}

export interface GrandMasterLoadResult {
  loaded: boolean;
  totalSourceItems: number;
  addedVocabCount: number;
  upgradedVocabCount: number;
  skippedDuplicateVocabCount: number;
  addedGrammarCount: number;
  skippedDuplicateGrammarCount: number;
  meta: GrandMasterMeta | null;
}

const TOPIC_TO_TAG_SLUGS: Record<string, string[]> = {
  'technology & innovation': ['technology', 'science'],
  'environment & nature': ['environment'],
  'academic & education': ['education'],
  'health, mind & lifestyle': ['health', 'psychology'],
  'work, business & finance': ['economy', 'work'],
  'society, law & governance': ['society', 'law'],
  'culture, media & travel': ['culture'],
  'daily life & communication': ['society', 'communication'],
  'general & mixed': ['academic']
};

const TOPIC_TO_CONTEXT_DOMAIN: Record<string, ContextDomain> = {
  'technology & innovation': 'Technology',
  'environment & nature': 'IELTS Writing',
  'academic & education': 'Education',
  'health, mind & lifestyle': 'Personal & Well-being',
  'work, business & finance': 'Finance & Economy',
  'society, law & governance': 'Academic English',
  'culture, media & travel': 'Everyday English',
  'daily life & communication': 'Everyday English',
  'general & mixed': 'Academic English'
};

const CATEGORY_LABEL_MAP: Record<StructureCategory, string> = {
  'grammar-formulas': 'Công thức ngữ pháp cốt lõi',
  'academic-structures': 'Cấu trúc học thuật nâng cao',
  'ielts-vstep': 'IELTS / VSTEP ứng dụng',
  'everyday-communication': 'Giao tiếp tự nhiên',
  'advanced-variations': 'Biến thể nâng cao (C1–C2)',
  'mistakes-transformations': 'Lỗi thường gặp & chuyển đổi câu'
};

function normalizeLookupKey(text?: string | null): string {
  return typeof text === 'string' ? text.trim().toLowerCase().replace(/\s+/g, ' ') : '';
}

/**
 * Trích phần từ gốc trước dấu `(` hoặc `/` để khớp linh hoạt
 * vd: "cater (to / for)" -> "cater", "notice (something about)" -> "notice"
 */
export function extractBaseHeadword(word?: string | null): string {
  const norm = normalizeLookupKey(word);
  if (!norm) return '';
  const beforeDelimiter = norm.split(/[(/]/)[0]?.trim() || '';
  return beforeDelimiter.replace(/\s+/g, ' ');
}

function normalizeLevel(level?: string): 'B1' | 'B2' | 'C1' | 'C2' {
  const upper = typeof level === 'string' ? level.trim().toUpperCase() : '';
  if (upper === 'B1' || upper === 'B2' || upper === 'C1' || upper === 'C2') {
    return upper;
  }
  return 'B2';
}

function mapLevelToDifficultyBand(level?: string): DifficultyBand {
  const norm = normalizeLevel(level);
  if (norm === 'C2') return 'Band 8.0+';
  if (norm === 'C1') return 'Band 7.0–7.5';
  return 'Band 6.0–6.5';
}

function mapTopicToTagSlugs(topic?: string): string[] {
  const key = normalizeLookupKey(topic);
  if (key && TOPIC_TO_TAG_SLUGS[key]) {
    return TOPIC_TO_TAG_SLUGS[key];
  }
  return ['academic'];
}

function mapTopicToContextDomain(topic?: string): ContextDomain {
  const key = normalizeLookupKey(topic);
  if (key && TOPIC_TO_CONTEXT_DOMAIN[key]) {
    return TOPIC_TO_CONTEXT_DOMAIN[key];
  }
  return 'Academic English';
}

function inferGrammarCategory(item: GrandMasterItem): StructureCategory {
  const level = normalizeLevel(item.level);
  const topicKey = normalizeLookupKey(item.topic);
  const tags = Array.isArray(item.tags) ? item.tags.map((t) => normalizeLookupKey(t)) : [];
  if (level === 'C1' || level === 'C2') {
    if (topicKey.includes('daily life')) return 'everyday-communication';
    return 'advanced-variations';
  }
  if (topicKey.includes('daily life') || topicKey.includes('culture')) {
    return 'everyday-communication';
  }
  if (tags.includes('ielts') || tags.includes('vstep')) {
    return 'ielts-vstep';
  }
  if (topicKey.includes('academic')) {
    return 'academic-structures';
  }
  return 'grammar-formulas';
}

function cleanStringArray(arr?: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of arr) {
    const text = typeof entry === 'string' ? entry.trim() : '';
    if (!text) continue;
    const k = text.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(text);
  }
  return out;
}

function sanitizeExamplesList(examples?: GrandMasterExample[]): { en: string; vi: string }[] {
  if (!Array.isArray(examples)) return [];
  const out: { en: string; vi: string }[] = [];
  const seenEn = new Set<string>();
  for (const ex of examples) {
    const en = typeof ex?.en === 'string' ? ex.en.trim() : '';
    const vi = typeof ex?.vi === 'string' ? ex.vi.trim() : '';
    if (!en) continue;
    const key = en.toLowerCase();
    if (seenEn.has(key)) continue;
    seenEn.add(key);
    out.push({ en, vi });
  }
  return out;
}

/**
 * Map 1 phần tử schema `mastere_v1` sang `VocabItem` dùng chung cho VocabDirectory,
 * FlashcardsMode, Quizzes, Search, Analytics và AI Editorial Desk.
 * Bảo toàn `card_key` làm `id` ổn định để khớp tiến độ SM-2.
 */
export function mapGrandMasterItemToVocabItem(item: GrandMasterItem): VocabItem {
  const safeId = (item?.card_key || '').trim() || `gm-${normalizeLookupKey(item?.word).replace(/[^a-z0-9]+/g, '-')}`;
  const safeWord = (item?.word || '').trim();
  const safeIpa = typeof item?.ipa === 'string' ? item.ipa.trim() : '';
  const safePos = (item?.pos || '').trim() || (item?.type === 'grammar' ? 'grammar' : 'phrase');
  const safeLevel = normalizeLevel(item?.level);
  const safeMeaning = (item?.meaning || '').trim();
  const safeCollocations = cleanStringArray(item?.collocations);
  const safeExamples = sanitizeExamplesList(item?.examples);
  const safeNote = typeof item?.note === 'string' ? item.note.trim() : '';

  const topicTags = mapTopicToTagSlugs(item?.topic);
  const rawTags = cleanStringArray(item?.tags);
  const sourceTag = typeof item?.source_module === 'string' ? item.source_module.trim() : '';
  const typeTag = item?.type === 'grammar' ? 'grammar' : 'vocab';

  const mergedTags = Array.from(
    new Set<string>([
      ...topicTags,
      ...rawTags,
      typeTag,
      ...(sourceTag ? [sourceTag] : []),
      'grand-master'
    ])
  );

  const mapped: VocabItem & {
    examples?: { id: string; en: string; vi: string }[];
    topic?: string;
    sourceModule?: string;
  } = {
    id: safeId,
    word: safeWord,
    ...(safeIpa ? { ipa: safeIpa } : {}),
    pos: safePos,
    level: safeLevel,
    meaning: safeMeaning,
    collocations: safeCollocations,
    ...(safeExamples[0]?.en ? { exampleEn: safeExamples[0].en } : {}),
    ...(safeExamples[0]?.vi ? { exampleVi: safeExamples[0].vi } : {}),
    ...(safeExamples.length > 0
      ? {
          examples: safeExamples.map((ex, idx) => ({
            id: `${safeId}-ex-${idx + 1}`,
            en: ex.en,
            vi: ex.vi
          }))
        }
      : {}),
    ...(safeNote ? { detailedNote: safeNote } : {}),
    tags: mergedTags,
    ...(item?.topic ? { topic: item.topic } : {}),
    ...(sourceTag ? { sourceModule: sourceTag } : {})
  };

  return mapped;
}

/**
 * Map 1 phần tử `type: "grammar"` của schema `mastere_v1` sang `PdfKnowledgeRecord`
 * để tích hợp liền mạch vào Kho Cấu Trúc (`ExpandedExamplesLibrary`) và Bàn Biên Tập AI.
 */
export function mapGrandMasterItemToPdfStructure(
  item: GrandMasterItem,
  itemNumber: number
): PdfKnowledgeRecord {
  const safeId = (item?.card_key || '').trim() || `gm-grammar-${itemNumber}`;
  const safeWord = (item?.word || '').trim();
  const safeMeaning = (item?.meaning || '').trim() || 'Cấu trúc ngữ pháp ứng dụng';
  const safeNote = typeof item?.note === 'string' ? item.note.trim() : '';
  const safeCollocations = cleanStringArray(item?.collocations);
  const safeExamples = sanitizeExamplesList(item?.examples);
  const firstExample = safeExamples[0];

  const category = inferGrammarCategory(item);
  const difficulty = mapLevelToDifficultyBand(item?.level);
  const domain = mapTopicToContextDomain(item?.topic);
  const sourceLabel = item?.source_module || 'mastere-GRAND-MASTER-clean.json';

  const primaryExampleEn =
    firstExample?.en ||
    safeCollocations[0] ||
    (typeof item?.front_text === 'string' ? item.front_text.trim() : '') ||
    safeWord;
  const primaryExampleVi = firstExample?.vi || safeMeaning;

  const expandedExamples =
    safeExamples.length > 0
      ? safeExamples.map((ex, idx) => ({
          id: `${safeId}-exp-${idx + 1}`,
          domain,
          english: ex.en,
          vietnamese: ex.vi || safeMeaning,
          highlightedPattern: safeWord,
          whyUseStructure: safeNote || `Ứng dụng cấu trúc "${safeWord}" trong ngữ cảnh ${domain}.`
        }))
      : [
          {
            id: `${safeId}-exp-1`,
            domain,
            english: primaryExampleEn,
            vietnamese: primaryExampleVi,
            highlightedPattern: safeWord,
            whyUseStructure: safeNote || `Ứng dụng cấu trúc "${safeWord}" để tăng độ tự nhiên và chính xác.`
          }
        ];

  const variations =
    safeCollocations.length > 0 ? safeCollocations : [safeWord];

  return {
    id: safeId,
    pdfItemNumber: itemNumber,
    pdfFileName: sourceLabel,
    pdfPage: 25,
    structureName: safeWord,
    formula: safeWord,
    meaningVi: safeMeaning,
    whenToUse:
      safeNote ||
      `Dùng khi diễn đạt ý "${safeMeaning}" trong IELTS Writing, Speaking hoặc giao tiếp chuẩn xác.`,
    category,
    categoryLabel: CATEGORY_LABEL_MAP[category],
    difficulty,
    originalPdfExample: primaryExampleEn,
    originalPdfExampleVi: primaryExampleVi,
    originalPdfNotes: safeNote || `Nguồn chuẩn hóa: ${sourceLabel} (${item?.topic || 'General & Mixed'}).`,
    howItWorksVi:
      safeNote ||
      `Cấu trúc "${safeWord}" (${normalizeLevel(item?.level)}) mang nghĩa "${safeMeaning}".`,
    syntacticBreakdown:
      safeCollocations.length > 0
        ? [`Mẫu chính: ${safeWord}`, ...safeCollocations.slice(0, 3).map((c) => `Biến thể: ${c}`)]
        : [`Công thức: ${safeWord}`, `Nghĩa tiếng Việt: ${safeMeaning}`],
    logicalFunction: item?.topic || 'Academic & Natural Grammar',
    expandedExamples,
    usefulVariations: variations,
    sentenceTransformations: [
      {
        id: `${safeId}-trans-1`,
        originalSentence: `Cách diễn đạt cơ bản cho ý: "${safeMeaning}".`,
        transformedSentence: primaryExampleEn,
        transformationType: `Nâng cấp bằng cấu trúc ${safeWord}`,
        explanationVi:
          safeNote ||
          `Thay diễn đạt thông thường bằng "${safeWord}" giúp câu tự nhiên và học thuật hơn (${difficulty}).`
      }
    ],
    commonMistakes: [
      {
        id: `${safeId}-err-1`,
        wrongExample: `Dùng sai trật tự từ hoặc thiếu thành phần đi kèm của "${safeWord}".`,
        correctExample: primaryExampleEn,
        errorReasonVi: safeNote || `Cần bám sát mẫu chuẩn "${safeWord}" và ngữ cảnh đi kèm.`,
        grammarRuleVi: `Công thức chuẩn: ${safeWord} — ${safeMeaning}`
      }
    ],
    practiceExercises: [
      {
        id: `${safeId}-quiz-1`,
        type: 'multiple-choice',
        question: `Cấu trúc "${safeWord}" được dùng với nghĩa và chức năng nào sau đây?`,
        options: [
          `${safeMeaning}`,
          `Chỉ dùng trong câu bị động ở thì quá khứ hoàn thành`,
          `Không bao giờ kết hợp được với danh từ hoặc mệnh đề phụ`,
          `Chỉ mang nghĩa phủ định tuyệt đối trong văn nói suồng sã`
        ],
        correctAnswer: `${safeMeaning}`,
        explanationVi: safeNote || `"${safeWord}" mang nghĩa "${safeMeaning}". Ví dụ: ${primaryExampleEn}`
      }
    ]
  };
}

let loadPromise: Promise<GrandMasterLoadResult> | null = null;
let loadedMeta: GrandMasterMeta | null = null;
let isLoadedFlag = false;
let loadVersion = 0;
let cachedGrammarFlashcards: VocabItem[] = [];
let cachedVocabItems: VocabItem[] = [];
let cachedUpgradedVocabItems: VocabItem[] = [];
let cachedGrammarStructures: PdfKnowledgeRecord[] = [];
let lastLoadResult: GrandMasterLoadResult = {
  loaded: false,
  totalSourceItems: 0,
  addedVocabCount: 0,
  upgradedVocabCount: 0,
  skippedDuplicateVocabCount: 0,
  addedGrammarCount: 0,
  skippedDuplicateGrammarCount: 0,
  meta: null
};

type GrandMasterListener = (result: GrandMasterLoadResult) => void;
const loadedListeners = new Set<GrandMasterListener>();

export function onGrandMasterLoaded(listener: GrandMasterListener): () => void {
  loadedListeners.add(listener);
  if (isLoadedFlag) {
    try {
      listener(lastLoadResult);
    } catch {
      // Ignore subscriber errors
    }
  }
  return () => {
    loadedListeners.delete(listener);
  };
}

export function isGrandMasterLoaded(): boolean {
  return isLoadedFlag;
}

export function getGrandMasterVersion(): number {
  return loadVersion;
}

export function getGrandMasterMeta(): GrandMasterMeta | null {
  return loadedMeta;
}

export function getGrandMasterLoadResult(): GrandMasterLoadResult {
  return lastLoadResult;
}

export function getGrandMasterVocabItems(): VocabItem[] {
  return [...cachedUpgradedVocabItems, ...cachedVocabItems];
}

export function getGrandMasterGrammarStructures(): PdfKnowledgeRecord[] {
  return cachedGrammarStructures;
}

export function getGrandMasterGrammarFlashcards(): VocabItem[] {
  return cachedGrammarFlashcards;
}

/**
 * Nạp 1 lần duy nhất (singleton cache trong bộ nhớ) file tĩnh
 * `/data/mastere-GRAND-MASTER-clean.json` và gộp an toàn vào nguồn sự thật client-side
 * (`VOCAB_DATABASE` và `EXPANDED_PDF_KNOWLEDGE_LIBRARY`):
 * - Khi trùng từ (khớp trực tiếp hoặc khớp phần từ gốc trước `(` / `/`), GIỮ NGUYÊN `id` gốc
 *   để bảo toàn lịch sử SM-2 trong `archive_record_cards` & `localStorage`, đồng thời ghi đè
 *   nội dung (`meaning`, `ipa`, `pos`, `level`, `topic`, `collocations`, `examples`, `note`)
 *   bằng bản sạch từ Grand Master và làm mới cache `academicLexiconEnrichment`.
 * - KHÔNG ghi Supabase, KHÔNG tự ghi hàng loạt vào localStorage.
 */
export function ensureGrandMasterLoaded(): Promise<GrandMasterLoadResult> {
  if (loadPromise) return loadPromise;

  loadPromise = (async (): Promise<GrandMasterLoadResult> => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return lastLoadResult;
    }

    try {
      const response = await fetch(GRAND_MASTER_DATA_URL, {
        cache: 'force-cache'
      });
      if (!response.ok) {
        return lastLoadResult;
      }

      const rawData = (await response.json()) as GrandMasterDatasetV1;
      const items = Array.isArray(rawData?.items) ? rawData.items : [];
      loadedMeta = rawData?.meta || null;

      if (items.length === 0) {
        isLoadedFlag = true;
        return lastLoadResult;
      }

      // 1. Index existing VOCAB_DATABASE entries by exact word, id, and base headword (before `(` or `/`)
      const dbIndexByExactWord = new Map<string, number>();
      const dbIndexById = new Map<string, number>();
      const dbIndexByBaseWord = new Map<string, number>();
      const seenVocabWords = new Set<string>();
      const seenVocabIds = new Set<string>();

      for (let i = 0; i < VOCAB_DATABASE.length; i++) {
        const item = VOCAB_DATABASE[i];
        const w = normalizeLookupKey(item?.word);
        const baseW = extractBaseHeadword(item?.word);
        const idStr = item?.id ? String(item.id).trim() : '';
        if (w) {
          if (!dbIndexByExactWord.has(w)) dbIndexByExactWord.set(w, i);
          seenVocabWords.add(w);
        }
        if (baseW && w === baseW && !dbIndexByBaseWord.has(baseW)) {
          dbIndexByBaseWord.set(baseW, i);
        }
        if (idStr) {
          if (!dbIndexById.has(idStr)) dbIndexById.set(idStr, i);
          seenVocabIds.add(idStr);
        }
      }

      const oxfordWordSet = new Set<string>();
      for (const item of getOxford30AsVocabItems()) {
        const w = normalizeLookupKey(item?.word);
        if (w) oxfordWordSet.add(w);
      }

      // 2. Snapshot existing static grammar structure keys & IDs
      const existingStructureNames = new Set<string>();
      const existingStructureIds = new Set<string>();
      let maxPdfItemNumber = 77;

      for (const st of [...EXPANDED_PDF_KNOWLEDGE_LIBRARY, ...VSTEP_PDF_AS_KNOWLEDGE_RECORDS]) {
        const nameKey = normalizeLookupKey(st?.structureName);
        const formulaKey = normalizeLookupKey(st?.formula);
        if (nameKey) existingStructureNames.add(nameKey);
        if (formulaKey) existingStructureNames.add(formulaKey);
        if (st?.id) existingStructureIds.add(String(st.id).trim());
        if (typeof st?.pdfItemNumber === 'number' && st.pdfItemNumber > maxPdfItemNumber) {
          maxPdfItemNumber = st.pdfItemNumber;
        }
      }

      const addedVocab: VocabItem[] = [];
      const upgradedVocab: VocabItem[] = [];
      const upgradedIndices = new Set<number>();
      const addedGrammarRecords: PdfKnowledgeRecord[] = [];
      const addedGrammarCards: VocabItem[] = [];
      let skippedDuplicateVocabCount = 0;
      let skippedDuplicateGrammarCount = 0;
      let nextStructureNum = Math.max(maxPdfItemNumber + 1, 101);

      for (const rawItem of items) {
        if (!rawItem || typeof rawItem.word !== 'string' || !rawItem.word.trim()) {
          continue;
        }

        const normWord = normalizeLookupKey(rawItem.word);
        const baseHeadword = extractBaseHeadword(rawItem.word);
        const normId = (rawItem.card_key || '').trim();

        if (rawItem.type === 'grammar') {
          const isDuplicateStructure =
            existingStructureNames.has(normWord) ||
            (normId !== '' && existingStructureIds.has(normId));

          if (isDuplicateStructure) {
            skippedDuplicateGrammarCount++;
          } else {
            const pdfRecord = mapGrandMasterItemToPdfStructure(rawItem, nextStructureNum++);
            existingStructureNames.add(normWord);
            existingStructureIds.add(pdfRecord.id);
            addedGrammarRecords.push(pdfRecord);
          }

          // Also expose non-colliding grammar cards for SM-2 FlashcardsMode review
          if (!seenVocabWords.has(normWord) && (!normId || !seenVocabIds.has(normId))) {
            const grammarVocabCard = mapGrandMasterItemToVocabItem(rawItem);
            seenVocabWords.add(normWord);
            seenVocabIds.add(grammarVocabCard.id);
            addedGrammarCards.push(grammarVocabCard);
          }
          continue;
        }

        // Default: type === 'vocab'
        // Match existing VOCAB_DATABASE record: exact word -> exact id -> base headword before `(` or `/`
        let matchIdx: number | undefined = dbIndexByExactWord.get(normWord);
        if (matchIdx === undefined && normId) {
          matchIdx = dbIndexById.get(normId);
        }
        if (matchIdx === undefined && baseHeadword && baseHeadword !== normWord) {
          matchIdx = dbIndexByBaseWord.get(baseHeadword);
        }

        const mappedItem = mapGrandMasterItemToVocabItem(rawItem) as VocabItem & {
          examples?: { id: string; en: string; vi: string }[];
          topic?: string;
          sourceModule?: string;
        };

        if (matchIdx !== undefined) {
          if (upgradedIndices.has(matchIdx)) {
            skippedDuplicateVocabCount++;
            continue;
          }
          const existing = VOCAB_DATABASE[matchIdx] as VocabItem & {
            examples?: { id: string; en: string; vi: string }[];
            topic?: string;
            sourceModule?: string;
          };

          // KEEP original `id` (and original headword key for seed/SM-2 stability),
          // OVERWRITE content fields with clean Grand Master data
          const mergedTags = Array.from(
            new Set<string>([
              ...(mappedItem.tags || []),
              ...(existing.tags || []).filter((t) => t !== 'b1' && t !== 'b2' && t !== 'c1' && t !== 'c2')
            ])
          );

          const upgraded: VocabItem & {
            examples?: { id: string; en: string; vi: string }[];
            topic?: string;
            sourceModule?: string;
          } = {
            ...existing,
            id: existing.id,
            word: existing.word,
            ipa: mappedItem.ipa || existing.ipa,
            pos: mappedItem.pos || existing.pos,
            level: mappedItem.level || existing.level,
            meaning: mappedItem.meaning || existing.meaning,
            collocations:
              mappedItem.collocations && mappedItem.collocations.length > 0
                ? mappedItem.collocations
                : existing.collocations,
            exampleEn: mappedItem.exampleEn || existing.exampleEn,
            exampleVi: mappedItem.exampleVi || existing.exampleVi,
            examples:
              mappedItem.examples && mappedItem.examples.length > 0
                ? mappedItem.examples.map((ex, idx) => ({
                    ...ex,
                    id: `${existing.id}-ex-${idx + 1}`
                  }))
                : existing.examples,
            detailedNote: mappedItem.detailedNote !== undefined ? mappedItem.detailedNote : existing.detailedNote,
            tags: mergedTags,
            ...(mappedItem.topic ? { topic: mappedItem.topic } : {}),
            ...(mappedItem.sourceModule ? { sourceModule: mappedItem.sourceModule } : {})
          };

          VOCAB_DATABASE[matchIdx] = upgraded;
          upgradedIndices.add(matchIdx);
          upgradedVocab.push(upgraded);
          seenVocabWords.add(normWord);
          if (normId) seenVocabIds.add(normId);
          continue;
        }

        // Skip only if already added in this batch (keep non-VOCAB_DATABASE Oxford seed collision safe)
        if (seenVocabWords.has(normWord) || (normId !== '' && seenVocabIds.has(normId))) {
          skippedDuplicateVocabCount++;
          continue;
        }

        // If present only in Oxford 600 seed (not in VOCAB_DATABASE yet), append under exact word so `db` upgrades seed cleanly
        if (oxfordWordSet.has(baseHeadword) && baseHeadword !== normWord && !seenVocabWords.has(baseHeadword)) {
          mappedItem.word = baseHeadword;
        }

        seenVocabWords.add(normalizeLookupKey(mappedItem.word));
        seenVocabWords.add(normWord);
        seenVocabIds.add(mappedItem.id);
        addedVocab.push(mappedItem);
      }

      if (addedVocab.length > 0) {
        VOCAB_DATABASE.push(...addedVocab);
      }

      if (addedVocab.length > 0 || upgradedVocab.length > 0) {
        invalidateMergedVocabularyPoolCache();
        getMergedVocabularyPool(VOCAB_DATABASE);
      }

      if (addedGrammarRecords.length > 0) {
        EXPANDED_PDF_KNOWLEDGE_LIBRARY.push(...addedGrammarRecords);
      }

      cachedVocabItems = addedVocab;
      cachedUpgradedVocabItems = upgradedVocab;
      cachedGrammarStructures = addedGrammarRecords;
      cachedGrammarFlashcards = addedGrammarCards;
      isLoadedFlag = true;
      loadVersion += 1;

      lastLoadResult = {
        loaded: true,
        totalSourceItems: items.length,
        addedVocabCount: addedVocab.length,
        upgradedVocabCount: upgradedVocab.length,
        skippedDuplicateVocabCount,
        addedGrammarCount: addedGrammarRecords.length,
        skippedDuplicateGrammarCount,
        meta: loadedMeta
      };

      for (const listener of loadedListeners) {
        try {
          listener(lastLoadResult);
        } catch {
          // Ignore subscriber errors
        }
      }

      if (
        addedVocab.length > 0 ||
        upgradedVocab.length > 0 ||
        addedGrammarRecords.length > 0 ||
        addedGrammarCards.length > 0
      ) {
        window.dispatchEvent(
          new CustomEvent(GRAND_MASTER_LOADED_EVENT, { detail: lastLoadResult })
        );
        // Notify existing mounted views (VocabDirectory, FlashcardsMode, ExpandedExamplesLibrary, Quizzes, WarmLightWorkspace) ONCE
        window.dispatchEvent(
          new CustomEvent(CUSTOM_CONTENT_EVENT, {
            detail: { source: 'grand-master-static', version: loadVersion }
          })
        );
      }

      return lastLoadResult;
    } catch {
      return lastLoadResult;
    }
  })();

  return loadPromise;
}
