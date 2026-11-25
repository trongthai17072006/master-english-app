import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { VOCAB_DATABASE } from '../src/data/vocabularyData.ts';
import {
  AUTHORITATIVE_600_LEXICON,
  getAuthoritative600AsVocabItems,
  getOxford30AsVocabItems,
  getMergedVocabularyPool,
  getTwoExamplesForWord,
  getSixCollocationsForWord,
  resolveEnrichedWordEntry,
} from '../src/data/academicLexiconEnrichment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const rawVocabDb = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'vocabDatabase.json'), 'utf8')
);
const existingVocabDb = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'src', 'data', 'existingVocab.json'), 'utf8')
);
const preSanitizationBackupPath = path.join(
  ROOT_DIR,
  'backups',
  'pre_sanitization_backup_2026-11-08T15-28-59-174Z.json'
);
const preSanitizationBackup = fs.existsSync(preSanitizationBackupPath)
  ? JSON.parse(fs.readFileSync(preSanitizationBackupPath, 'utf8')).files?.['src/data/vocabDatabase.json']?.content || []
  : [];
const preSanitizationById = new Map(preSanitizationBackup.map((x) => [x.id, x]));
const preSanitizationByWord = new Map(
  preSanitizationBackup.map((x) => [String(x.word || '').trim().toLowerCase(), x])
);

// Build UI Combined Pool using getMergedVocabularyPool(VOCAB_DATABASE)
const oxfordItems = getOxford30AsVocabItems();
const uiCombinedPool = getMergedVocabularyPool(VOCAB_DATABASE);
const overwrittenByOxfordInUi = [];

const rawByWord = new Map();
for (const item of rawVocabDb) {
  rawByWord.set(String(item.word || '').trim().toLowerCase(), item);
}

for (const item of uiCombinedPool) {
  const key = String(item.word || '').trim().toLowerCase();
  const rawItem = rawByWord.get(key);
  if (rawItem && item.id !== rawItem.id) {
    overwrittenByOxfordInUi.push({
      word: key,
      rawId: rawItem.id,
      uiId: item.id,
      rawMeaning: rawItem.meaning,
      uiMeaning: item.meaning,
      rawExampleEn: rawItem.exampleEn,
      uiExampleEn: item.exampleEn,
    });
  }
}

// Helper: strip quotes, arrows, dashes, zero-width/nbsp whitespace, null/undefined/NaN
function stripEmptyArtifacts(str) {
  if (str === null || str === undefined) return '';
  let s = String(str).normalize('NFC');
  s = s.replace(/\b(null|undefined|NaN)\b/gi, '');
  s = s.replace(/["“”„‟«»'‘’↳]/g, '');
  s = s.replace(/(--+|—+|―+)/g, '');
  s = s.replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, '');
  return s.trim();
}

function isEmptyExampleText(str) {
  return stripEmptyArtifacts(str).length === 0;
}

// Helper: normalize for duplicate detection
function normForDup(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Helper: normalize skeleton for template clustering
const KNOWN_TOPICS = [
  'environment', 'education', 'technology', 'health', 'work', 'Economy', 'economy',
  'society', 'culture', 'science', 'government', 'media', 'crime', 'law',
  'transport', 'urbanization', 'globalization', 'art', 'sports', 'psychology',
  'business', 'lifestyle', 'academic', 'general', 'politics', 'history', 'communication'
];
const TOPIC_REGEX = new RegExp(`\\b(${KNOWN_TOPICS.join('|')})\\b`, 'gi');

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toTemplateSkeleton(text, word, meaning) {
  if (!text) return '';
  let s = String(text).normalize('NFC').trim();
  const wClean = String(word || '').trim();
  if (wClean.length >= 2) {
    const wRegex = new RegExp(`\\b${escapeRegExp(wClean)}(?:s|es|ed|ing|ly)?\\b`, 'gi');
    s = s.replace(wRegex, '{W}');
  }
  const mShort = String(meaning || '').split(/[,;]/)[0].trim();
  if (mShort && mShort.length >= 2) {
    const mRegex = new RegExp(escapeRegExp(mShort), 'gi');
    s = s.replace(mRegex, '{M}');
  }
  // Strip parenthetical translations in collocations for skeleton clustering
  s = s.replace(/\([^)]*\)/g, '({VI})');
  s = s.replace(TOPIC_REGEX, '{T}');
  s = s.replace(/\b\d+\b/g, '{N}');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

// First pass: build skeleton clusters across rawVocabDb + uiCombinedPool
const exampleSkeletonClusters = new Map();
const collocationSkeletonClusters = new Map();
const noteSkeletonClusters = new Map();

function addSkeleton(map, skeleton, word) {
  if (!skeleton || skeleton.length < 6) return;
  if (!map.has(skeleton)) map.set(skeleton, new Set());
  map.get(skeleton).add(word);
}

for (const item of rawVocabDb) {
  const w = String(item.word || '').trim().toLowerCase();
  const m = item.meaning || '';
  if (item.exampleEn) {
    addSkeleton(exampleSkeletonClusters, toTemplateSkeleton(item.exampleEn, w, m), w);
  }
  if (item.exampleVi) {
    addSkeleton(exampleSkeletonClusters, toTemplateSkeleton(item.exampleVi, w, m), w);
  }
  if (Array.isArray(item.examples)) {
    for (const ex of item.examples) {
      if (ex?.en) addSkeleton(exampleSkeletonClusters, toTemplateSkeleton(ex.en, w, m), w);
      if (ex?.vi) addSkeleton(exampleSkeletonClusters, toTemplateSkeleton(ex.vi, w, m), w);
    }
  }
  if (Array.isArray(item.collocations)) {
    for (const c of item.collocations) {
      addSkeleton(collocationSkeletonClusters, toTemplateSkeleton(c, w, m), w);
    }
  }
  if (item.detailedNote) {
    const noteSkel = toTemplateSkeleton(
      item.detailedNote.replace(/^IELTS\s+[A-Za-z]+\s*-\s*.+$/, 'IELTS {T} - {DEF_EN_90}.'),
      w,
      m
    );
    addSkeleton(noteSkeletonClusters, noteSkel, w);
  }
}

// Explicit template regexes (S3, S5, S7, S8)
const EXPLICIT_EXAMPLE_TEMPLATE_REGEXES = [
  /Researchers gathered comprehensive data on\b/i,
  /Scholars actively .+ theoretical models to evaluate real-world outcomes in modern\b/i,
  /The international conference presented several .+ perspectives on long-term sustainable development/i,
  /The automated system operates .+ under varying operational conditions in the laboratory/i,
  /The scientific expedition observed rare ecological species .+ the protected wildlife sanctuary/i,
  /The educational handbook defines .+ in clear terms for university students/i,
  /Scholars have closely examined the concept of .+ in contemporary society/i,
  /Academic institutions encourage researchers to .+ when investigating complex phenomena/i,
  /Scholarly investigations demonstrate that a .+ remains fundamental in contemporary research/i,
  /The research paper demonstrates why experts .+ during systematic analysis/i,
  /Policymakers and educators must collaborate closely to leverage .+ in a rapidly changing world/i,
  /trong lĩnh vực\s+(environment|education|technology|health|work|economy|society|culture|science|government|media|crime|law|transport|urbanization|globalization|art|sports|psychology|business|lifestyle|academic|general)/i,
  /Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về .+ để hiểu rõ hơn những thay đổi trong lĩnh vực/i,
  /Các học giả tích cực .+ những mô hình lý thuyết nhằm đánh giá kết quả thực tế/i,
  /Hội nghị quốc tế đã trình bày một số góc nhìn mang tính .+ về sự phát triển bền vững/i,
  /Hệ thống tự động vận hành một cách .+ dưới các điều kiện hoạt động khác nhau/i,
  /Đoàn thám hiểm khoa học đã quan sát các loài sinh thái quý hiếm/i,
  /Cẩm nang giáo dục định nghĩa .+ bằng những thuật ngữ rõ ràng/i,
  /Các học giả nhấn mạnh tầm quan trọng của việc ".+" trong các nghiên cứu chuyên sâu/i,
  /Nghiên cứu cho thấy rõ lý do các chuyên gia tập trung vào cụm/i,
  /Young adults actively discuss the importance of .+ in maintaining mental wellbeing/i,
  /Clinical psychologists emphasize that mastering .+ serves as a critical buffer/i,
  /Counselors identified .+ during exploratory dialogue/i,
  /Engineers optimized the .+ for lower latency/i,
  /Professionals frequently .+ to achieve better outcomes in modern organizations/i,
  /It is increasingly .+ for institutions to adapt to global changes/i,
  /The new policy was implemented .+ across all regional departments/i,
];

const EXPLICIT_COLLOCATION_TEMPLATE_REGEXES = [
  /^essential\s+.+\s*\(yếu tố\s+.+\s*thiết yếu\)$/i,
  /^.+\s+management\s*\(quản lý\s+.+\)$/i,
  /^develop\s+.+\s*\(phát triển\s+.+\)$/i,
  /^.+\s+carefully\s*\(.+\s*một cách cẩn thận\)$/i,
  /^plan to\s+.+\s*\(dự định\s+.+\)$/i,
  /^continue to\s+.+\s*\(tiếp tục\s+.+\)$/i,
  /^.+\s+features\s*\(đặc điểm\s+.+\)$/i,
  /^become\s+.+\s*\(trở nên\s+.+\)$/i,
  /^.+\s+approach\s*\(phương pháp\s+.+\)$/i,
  /^.+\s+clearly\s*\(.+\s*một cách rõ ràng\)$/i,
  /^act\s+.+\s*\(hành động\s+.+\)$/i,
  /^appear\s+.+\s*\(xuất hiện\s+.+\)$/i,
  /^practice\s+.+\s*\(thực hành\s+.+\)$/i,
  /^healthy\s+.+\s*\(.+\s*lành mạnh\)$/i,
  /^.+\s+(strategy|analysis|process|framework|nature|impact|aligned)$/i,
  /^(primary|effective|highly|increasingly|remain|attempt to|fail to|tend to|help to|perform|work|respond)\s+.+$/i,
  /^.+\s+(effectively|significantly)$/i,
];

const EXPLICIT_NOTE_TEMPLATE_REGEXES = [
  /^IELTS\s+[A-Za-z]+\s*-\s*/i,
  /^Chỉ sắc thái học thuật trọng tâm:\s*".+"\s*\(.+\)\.?$/i,
  /\[Ngữ cảnh MXH:\s*IG\/TikTok\/Threads\]/i,
  /Trong văn phong IELTS Academic \(Band 7\.0-8\.5\),\s*".+"\s*được dùng thay cho các từ B1 thông thường/i,
];

const LEAKED_TAG_REGEX = /\[(Oxford\s*5000|AWL|Pearson\s*ACL|IELTS\s*Writing|IELTS\s*Speaking|Nâng cấp từ|Ngữ cảnh MXH|CEFR)[^\]]*\]/i;

const VALID_POS = new Set([
  'noun', 'verb', 'adj', 'adjective', 'adv', 'adverb', 'prep', 'preposition',
  'conj', 'conjunction', 'pron', 'pronoun', 'det', 'determiner', 'interj',
  'interjection', 'phrase', 'phrasal verb', 'idiom', 'n', 'v'
]);

function isValidPosFormat(posStr) {
  if (!posStr || typeof posStr !== 'string') return false;
  const parts = posStr
    .toLowerCase()
    .split(/\s*[/,]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((p) => VALID_POS.has(p));
}

// Identify words that triggered the "ai" -> "technology" substring bug in build_full_3650.py
const AI_SUBSTRING_TECH_WORDS = new Set([
  'tech', 'cyber', 'digital', 'data', 'compute', 'software', 'algorithm', 'network', 'online', 'robot', 'virtual', 'automate', 'electronic'
]);
function hasFalseAiTechMatch(word, meaning, topic) {
  if (topic !== 'technology') return false;
  const combined = `${word} ${meaning}`.toLowerCase();
  if (!combined.includes('ai')) return false;
  for (const k of AI_SUBSTRING_TECH_WORDS) {
    if (combined.includes(k)) return false;
  }
  if (/\b(trí tuệ nhân tạo|công nghệ|máy tính|điện tử|kỹ thuật số|phần mềm|mạng)\b/i.test(combined)) {
    return false;
  }
  return true;
}

// Helper: check if an English example is a fragment or collocation copy
function isFragmentExample(exEn, collocations = []) {
  if (!exEn) return { isFragment: false, reason: null };
  const trimmed = String(exEn).trim();
  const cleanEx = normForDup(trimmed);
  if (!cleanEx) return { isFragment: false, reason: null };

  // 1. Exact match with one of the word's collocations (ignoring trailing period and Vietnamese parens)
  for (const col of collocations) {
    const colEnOnly = String(col).replace(/\s*\([^)]*\)\s*$/, '').trim();
    if (colEnOnly && normForDup(colEnOnly) === cleanEx) {
      return { isFragment: true, reason: `Matches collocation "${colEnOnly}"` };
    }
  }

  // 2. Fewer than 5 words
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 5) {
    return { isFragment: true, reason: `Too short (${words.length} words < 5)` };
  }

  // 3. Infinitive phrase "To <verb> ..." without main clause (no comma + subject)
  if (/^To\s+[a-z]+\b/i.test(trimmed) && !trimmed.includes(',')) {
    return { isFragment: true, reason: 'Infinitive phrase starting with "To ..." without finite main clause' };
  }

  // 4. Nominal dictionary gloss starting with "The/A/An <noun> of ..." without finite verb
  const commonFiniteVerbs = /\b(is|are|was|were|be|been|has|have|had|can|could|will|would|shall|should|may|might|must|do|does|did|make|makes|made|take|takes|took|give|gives|gave|keep|keeps|kept|get|gets|got|go|goes|went|come|comes|came|see|sees|saw|know|knows|knew|think|thinks|thought|find|finds|found|show|shows|showed|lead|leads|led|play|plays|played|create|creates|created|provide|provides|provided|require|requires|required|allow|allows|allowed|help|helps|helped|cause|causes|caused|remain|remains|remained|become|becomes|became|serve|serves|served|include|includes|included|involve|involves|involved|represent|represents|represented|reflect|reflects|reflected|demonstrate|demonstrates|demonstrated|indicate|indicates|indicated|suggest|suggests|suggested|reveal|reveals|revealed|ensure|ensures|ensured|support|supports|supported|promote|promotes|promoted|reduce|reduces|reduced|increase|increases|increased|affect|affects|affected|influence|influences|influenced|occur|occurs|occurred|exist|exists|existed|appear|appears|appeared|seem|seems|seemed|need|needs|needed|use|uses|used|work|works|worked|live|lives|lived|feel|feels|felt|try|tries|tried|leave|leaves|left|call|calls|called)\b/i;
  if (/^(The|A|An)\s+[a-z]+\s+(of|in|on|for|to|with|at|by|from)\b/i.test(trimmed) && !commonFiniteVerbs.test(trimmed) && words.length <= 10) {
    return { isFragment: true, reason: 'Noun phrase / dictionary gloss without finite verb' };
  }

  return { isFragment: false, reason: null };
}

// Detectors storage
const detectors = {
  EMPTY_EXAMPLE: {
    layer: 'JSON (schema mismatch on 1,009 modern_lex_* items) + Runtime (getTwoExamplesForWord ignores item.examples) + Render (VocabDirectory.tsx / FlashcardsMode.tsx / ChallengeVocabularyTab.tsx render “” and ↳ unconditionally)',
    fileAndFunction: 'src/data/vocabDatabase.json + src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord() + src/components/VocabDirectory.tsx:L970-1030',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (normalize schema + runtime fallback + render guard: never display empty “” or ↳)',
    records: [],
  },
  DUP_EXAMPLE: {
    layer: 'Runtime (academicLexiconEnrichment.ts:getTwoExamplesForWord sets en2 = en1 when not in 570 corpus, and sets both en1 & en2 = examples[1] when in 570 corpus)',
    fileAndFunction: 'src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord() (L2027-2045) & getAuthoritative600AsVocabItems() (L1904)',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (fix getTwoExamplesForWord so en2 is empty when no distinct 2nd example exists, and use examples[0] vs examples[1] for corpus items; UI renders 1 box instead of 2 identical boxes)',
    records: [],
  },
  TEMPLATE_EXAMPLE: {
    layer: 'JSON (scripts/sanitize_data.py L905-923, scripts/vocab_modules/build_full_3650.py L224, scripts/p1..p5_builder.py) + Runtime (src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry L1755-1770)',
    fileAndFunction: 'scripts/sanitize_data.py:L905-923 + src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry() (L1755-1770)',
    fixCategory: 'QUARANTINE_AND_RESTORE_TRUSTED (move fake template examples to data/_quarantine/ and restore real examples from pre-sanitization backup / corpus where valid; hide empty slot if none)',
    records: [],
  },
  TEMPLATE_COLLOCATION: {
    layer: 'JSON (scripts/sanitize_data.py L842-869 generated fake POS templates like "plan to exclaim", "essential hobby", "renewable features") + Runtime (academicLexiconEnrichment.ts:getSixCollocationsForWord)',
    fileAndFunction: 'scripts/sanitize_data.py:L842-869 + src/data/academicLexiconEnrichment.ts:getSixCollocationsForWord() (L2051-2085)',
    fixCategory: 'QUARANTINE_AND_RESTORE_TRUSTED (quarantine template collocations to data/_quarantine/, restore valid ev_dict.txt collocations from backup where available)',
    records: [],
  },
  TEMPLATE_NOTE: {
    layer: 'JSON (build_full_3650.py L283 "IELTS {Topic} - {def_en[:90]}." truncated at 90 chars) + Runtime (academicLexiconEnrichment.ts:buildSeedEnrichedEntry & getAuthoritative600AsVocabItems) + Render (VocabDirectory.tsx L735 "Chỉ sắc thái học thuật trọng tâm...")',
    fileAndFunction: 'scripts/vocab_modules/build_full_3650.py:L283 + src/data/academicLexiconEnrichment.ts:L1774,L1906 + src/components/VocabDirectory.tsx:L735',
    fixCategory: 'QUARANTINE_AND_CLEAN (quarantine truncated/template notes, remove fallback template note in VocabDirectory.tsx)',
    records: [],
  },
  FRAGMENT_EXAMPLE: {
    layer: 'Parser / Sanitizer (scripts/vocab_modules/build_full_3650.py L218-226 & scripts/sanitize_data.py L101-125 promoted ev_dict.txt "=" usage phrases into sentences by capitalizing and adding a period)',
    fileAndFunction: 'scripts/vocab_modules/build_full_3650.py:parse_ev_dict() + scripts/sanitize_data.py:L101-125',
    fixCategory: 'QUARANTINE_TO_COLLOCATION (demote phrase fragments that are collocations/usages out of exampleEn/exampleVi into data/_quarantine/ or collocations)',
    records: [],
  },
  LEAKED_TAG: {
    layer: 'Runtime (academicLexiconEnrichment.ts:getAuthoritative600AsVocabItems L1906 & buildSeedEnrichedEntry L1761,1767) + JSON (modern_lex_* detailedNote)',
    fileAndFunction: 'src/data/academicLexiconEnrichment.ts:L1761,L1767,L1906 + src/data/vocabDatabase.json',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (strip internal bracket tags [Oxford 5000...], [AWL...], [Pearson ACL...], [IELTS Writing Academic], [Nâng cấp từ:...] from displayed text)',
    records: [],
  },
  HARDCODED_UPGRADE: {
    layer: 'Runtime (src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK L1848-1869 & resolveEnrichedWordEntry L1971-1996 + src/data/awlOxford600Corpus.ts)',
    fileAndFunction: 'src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK & resolveEnrichedWordEntry()',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (remove POS_UPGRADE_FALLBACK and generic/literal nonsense upgrades; only show Lexical Upgrade when a verified bespoke synonym upgrade exists)',
    records: [],
  },
  POS_FORMAT: {
    layer: 'JSON (src/data/vocabDatabase.json)',
    fileAndFunction: 'src/data/vocabDatabase.json',
    fixCategory: 'AUTO_FIX_DETERMINISTIC',
    records: [],
  },
  SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION: {
    layer: 'JSON (1,009 modern_lex_* entries in src/data/vocabDatabase.json have examples:[{en,vi}] & topic:"..." instead of exampleEn/exampleVi/tags/detailedNote, and Vietnamese definitions inside synonyms[])',
    fileAndFunction: 'src/data/vocabDatabase.json (modern_lex_0011..modern_lex_1334)',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (normalize schema keys to match standard VocabItem schema and quarantine non-English definitions out of synonyms[])',
    records: [],
  },
  POS_MEANING_MISMATCH: {
    layer: 'Parser (scripts/vocab_modules/build_full_3650.py L203-217 overwrote current_pos with the LAST POS section in ev_dict.txt while keeping meanings[:2] from the FIRST POS section)',
    fileAndFunction: 'scripts/vocab_modules/build_full_3650.py:parse_ev_dict() (L203-217)',
    fixCategory: 'FLAG_ONLY_NEEDS_REVIEW (or deterministic re-parse from ev_dict.txt matching first POS with first meaning if approved)',
    records: [],
  },
  ARCHAIC_OR_MERGED_MEANING: {
    layer: 'Parser (build_full_3650.py took first 2 lines of ev_dict.txt including "(sử học) con ngựa nhỏ" for hobby; modern_lex_* replacement took the LAST "- ..." idiom sub-definition in ev_dict.txt such as "Bạn nối khố" for marrow and "Búa gỗ (cho người bán đấu giá)" for hammer)',
    fileAndFunction: 'scripts/vocab_modules/build_full_3650.py:L211 + modern_lex_* ev_dict replacement',
    fixCategory: 'FLAG_ONLY_NEEDS_REVIEW (requires trusted dictionary sense selection)',
    records: [],
  },
  TOPIC_MISMATCH: {
    layer: 'Parser (build_full_3650.py:determine_topic L142-169 matched substring "ai" inside words like "exclaim"/"explain"/"maintain" -> "technology", used hash(word)%len(topics) fallback, and modern_lex_* omitted tags[] -> UI defaulted to "Academic")',
    fileAndFunction: 'scripts/vocab_modules/build_full_3650.py:determine_topic() (L142-169) + src/components/VocabDirectory.tsx:L732',
    fixCategory: 'FLAG_ONLY_NEEDS_REVIEW (except normalizing topic->tags[] on modern_lex_*)',
    records: [],
  },
  RUNTIME_OVERWRITE: {
    layer: 'Runtime & Component Merge (VocabDirectory.tsx / FlashcardsMode.tsx prepend getOxford30AsVocabItems() before VOCAB_DATABASE, overwriting 318 words; getTwoExamplesForWord & resolveEnrichedWordEntry overwrite fields at runtime)',
    fileAndFunction: 'src/components/VocabDirectory.tsx:L143, src/components/FlashcardsMode.tsx:L61, src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord(), resolveEnrichedWordEntry()',
    fixCategory: 'AUTO_FIX_DETERMINISTIC (fix merge priority and runtime helper functions)',
    records: [],
  },
};

const isDisplayLayer = process.argv.includes('--layer=display');
const auditTargetPool = isDisplayLayer ? uiCombinedPool : rawVocabDb;

// Upgrade frequency map across UI pool
const upgradeFreq = new Map();
for (const item of auditTargetPool) {
  const enriched = resolveEnrichedWordEntry(item);
  const up = enriched?.upgrade_from || '';
  if (up) upgradeFreq.set(up, (upgradeFreq.get(up) || 0) + 1);
}

// Scan all items in selected layer
for (const item of auditTargetPool) {
  const w = String(item.word || '').trim();
  const wLower = w.toLowerCase();
  const id = item.id;
  const pos = String(item.pos || '').trim().toLowerCase();
  const meaning = String(item.meaning || '').trim();

  // Compute runtime outputs for this item
  const twoEx = getTwoExamplesForWord(item);
  const enriched = resolveEnrichedWordEntry(item);
  const sixColls = getSixCollocationsForWord(item);

  // 1. EMPTY_EXAMPLE
  if (isDisplayLayer) {
    // On display layer, containers are hidden if empty; only flag if a displayed example has empty/blank quotes
    if (twoEx.en1 && isEmptyExampleText(twoEx.en1)) {
      detectors.EMPTY_EXAMPLE.records.push({
        id,
        word: w,
        runtimeEn1: twoEx.en1,
        runtimeVi1: twoEx.vi1,
      });
    }
  } else {
    const rawExEnMissing = isEmptyExampleText(item.exampleEn);
    const rawExViMissing = isEmptyExampleText(item.exampleVi);
    const runtimeEx1Empty = isEmptyExampleText(twoEx.en1) || isEmptyExampleText(twoEx.vi1);
    if (rawExEnMissing || rawExViMissing || runtimeEx1Empty) {
      detectors.EMPTY_EXAMPLE.records.push({
        id,
        word: w,
        rawExampleEn: item.exampleEn ?? null,
        rawExampleVi: item.exampleVi ?? null,
        hasExamplesArray: Array.isArray(item.examples) ? item.examples.length : 0,
        runtimeEn1: twoEx.en1,
        runtimeVi1: twoEx.vi1,
      });
    }
  }

  // 2. DUP_EXAMPLE
  const nEn1 = normForDup(twoEx.en1);
  const nEn2 = normForDup(twoEx.en2);
  const nVi1 = normForDup(twoEx.vi1);
  const nVi2 = normForDup(twoEx.vi2);
  const rawArrEx = Array.isArray(item.examples) ? item.examples : [];
  const rawArrDup =
    !isDisplayLayer &&
    rawArrEx.length >= 2 &&
    normForDup(rawArrEx[0]?.en) &&
    normForDup(rawArrEx[0]?.en) === normForDup(rawArrEx[1]?.en);

  if (
    (nEn1 && nEn1 === nEn2) ||
    (nVi1 && nVi1 === nVi2) ||
    (nEn1 && nEn1 === nVi1) ||
    rawArrDup
  ) {
    detectors.DUP_EXAMPLE.records.push({
      id,
      word: w,
      en1: twoEx.en1,
      en2: twoEx.en2,
      vi1: twoEx.vi1,
      vi2: twoEx.vi2,
      reason:
        nEn1 && nEn1 === nVi1
          ? 'EN === VI'
          : rawArrDup
          ? 'JSON examples[0] === examples[1]'
          : 'Runtime getTwoExamplesForWord returns en1 === en2 and vi1 === vi2',
    });
  }

  // 3. TEMPLATE_EXAMPLE
  const candidateExamples = [
    item.exampleEn,
    item.exampleVi,
    ...(Array.isArray(item.examples) ? item.examples.flatMap((x) => [x?.en, x?.vi]) : []),
  ].filter(Boolean);

  let matchedExTemplate = null;
  for (const exText of candidateExamples) {
    for (const rx of EXPLICIT_EXAMPLE_TEMPLATE_REGEXES) {
      if (rx.test(exText)) {
        matchedExTemplate = `Regex: ${rx.source}`;
        break;
      }
    }
    if (!matchedExTemplate) {
      const skel = toTemplateSkeleton(exText, wLower, meaning);
      const clusterSize = exampleSkeletonClusters.get(skel)?.size || 0;
      if (clusterSize >= 5) {
        matchedExTemplate = `Skeleton (${clusterSize} words): ${skel}`;
      }
    }
    if (matchedExTemplate) break;
  }
  if (matchedExTemplate) {
    detectors.TEMPLATE_EXAMPLE.records.push({
      id,
      word: w,
      pattern: matchedExTemplate,
      exampleEn: item.exampleEn || item.examples?.[0]?.en || '',
      exampleVi: item.exampleVi || item.examples?.[0]?.vi || '',
    });
  }

  // 4. TEMPLATE_COLLOCATION
  const colls = Array.isArray(item.collocations) ? item.collocations : [];
  let matchedCollTemplate = null;
  for (const c of colls) {
    for (const rx of EXPLICIT_COLLOCATION_TEMPLATE_REGEXES) {
      if (rx.test(c)) {
        matchedCollTemplate = `Regex: ${rx.source}`;
        break;
      }
    }
    if (!matchedCollTemplate) {
      const skel = toTemplateSkeleton(c, wLower, meaning);
      const clusterSize = collocationSkeletonClusters.get(skel)?.size || 0;
      if (clusterSize >= 5) {
        matchedCollTemplate = `Skeleton (${clusterSize} words): ${skel}`;
      }
    }
    if (matchedCollTemplate) break;
  }
  if (matchedCollTemplate) {
    detectors.TEMPLATE_COLLOCATION.records.push({
      id,
      word: w,
      pos,
      pattern: matchedCollTemplate,
      collocations: colls,
    });
  }

  // 5. TEMPLATE_NOTE
  const noteText = item.detailedNote || '';
  let matchedNoteTemplate = null;
  if (!noteText) {
    matchedNoteTemplate = 'Missing detailedNote -> VocabDirectory fallback template "Chỉ sắc thái học thuật trọng tâm..."';
  } else {
    for (const rx of EXPLICIT_NOTE_TEMPLATE_REGEXES) {
      if (rx.test(noteText)) {
        matchedNoteTemplate = `Regex: ${rx.source}`;
        break;
      }
    }
  }
  if (matchedNoteTemplate) {
    detectors.TEMPLATE_NOTE.records.push({
      id,
      word: w,
      pattern: matchedNoteTemplate,
      detailedNote: noteText || `(fallback) Chỉ sắc thái học thuật trọng tâm: "${w}" (${meaning.split(',')[0].toLowerCase()}).`,
    });
  }

  // 6. FRAGMENT_EXAMPLE
  const exToTest = item.exampleEn || item.examples?.[0]?.en || '';
  const fragCheck = isFragmentExample(exToTest, colls);
  if (fragCheck.isFragment) {
    detectors.FRAGMENT_EXAMPLE.records.push({
      id,
      word: w,
      reason: fragCheck.reason,
      exampleEn: exToTest,
      exampleVi: item.exampleVi || item.examples?.[0]?.vi || '',
      collocations: colls,
    });
  }

  // 7. LEAKED_TAG
  const allTextsForTags = [
    item.exampleEn,
    item.exampleVi,
    item.detailedNote,
    twoEx.en1,
    twoEx.vi1,
    twoEx.en2,
    twoEx.vi2,
    enriched?.feynman_explanation,
  ].filter(Boolean);
  const leakedMatch = allTextsForTags.find((t) => LEAKED_TAG_REGEX.test(t));
  if (leakedMatch) {
    detectors.LEAKED_TAG.records.push({
      id,
      word: w,
      matchedTag: leakedMatch.match(LEAKED_TAG_REGEX)?.[0] || '',
      sampleText: leakedMatch,
    });
  }

  // 8. HARDCODED_UPGRADE (A.3: template = upgrade string repeating across >= 5 words)
  const upgradeVal = enriched?.upgrade_from || '';
  const upCount = upgradeFreq.get(upgradeVal) || 0;
  if (upCount >= 5) {
    detectors.HARDCODED_UPGRADE.records.push({
      id,
      word: w,
      pos,
      upgradeFrom: upgradeVal,
      sharedByWordsCount: upCount,
    });
  }

  // 9. POS_FORMAT (A.5: allow composite POS like "noun / verb", "adj / prep")
  if (!isValidPosFormat(pos)) {
    detectors.POS_FORMAT.records.push({
      id,
      word: w,
      pos: item.pos,
    });
  }

  // 10. SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION
  const hasExamplesArr = Array.isArray(item.examples);
  const hasTopicStr = typeof item.topic === 'string' && !Array.isArray(item.tags);
  const hasVietnameseSynonyms =
    Array.isArray(item.synonyms) &&
    item.synonyms.some((s) => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s));
  if (hasExamplesArr || hasTopicStr || hasVietnameseSynonyms) {
    detectors.SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION.records.push({
      id,
      word: w,
      hasExamplesArray: hasExamplesArr,
      hasTopicWithoutTags: hasTopicStr,
      hasVietnameseSynonyms,
      synonyms: item.synonyms || [],
    });
  }

  // 11. FLAG-ONLY: POS_MEANING_MISMATCH
  const mLower = meaning.toLowerCase();
  const isVerbWithNounMeaning =
    pos === 'verb' &&
    /^(sự\s|cuộc\s|người\s|cái\s|con\s|chiếc\s|bản,\s*tấm|vật\s|tính\s|chủ nghĩa\s|học thuyết\s|búa gỗ|bạn nối khố|còi đồng|\(sử học\)\s*con|\(thực vật|\(động vật)/i.test(mLower);
  const isAdjWithNounMeaning =
    (pos === 'adj' || pos === 'adjective') &&
    /^(sự\s|cuộc\s|người\s|con\s|chiếc\s|cái\s)/i.test(mLower);
  const isNounWithAdjOnlyMeaning =
    pos === 'noun' &&
    /^(\(thuộc\)|có tính chất\s)/i.test(mLower);

  if (isVerbWithNounMeaning || isAdjWithNounMeaning || isNounWithAdjOnlyMeaning) {
    detectors.POS_MEANING_MISMATCH.records.push({
      id,
      word: w,
      pos,
      meaning,
      reason: isVerbWithNounMeaning
        ? 'POS is "verb" but meaning begins with a Vietnamese noun gloss'
        : isAdjWithNounMeaning
        ? 'POS is "adj" but meaning begins with a Vietnamese noun gloss'
        : 'POS is "noun" but meaning begins with an adjective gloss "(thuộc)"',
    });
  }

  // 12. FLAG-ONLY: ARCHAIC_OR_MERGED_MEANING
  const hasArchaicTag = /\((sử học|từ cổ|nghĩa cổ|thơ ca|thần thoại|tôn giáo|từ hiếm|xấu|thông tục|từ lóng|nghĩa bóng|đùa cợt)\)/i.test(meaning);
  const isKnownLastDefCorruption =
    (String(id).startsWith('modern_lex_') && hasExamplesArr) ||
    /\b(con ngựa nhỏ|bạn nối khố|búa gỗ \(cho người bán đấu giá\)|còn nợ, chưa trả)\b/i.test(meaning);
  if (hasArchaicTag || isKnownLastDefCorruption) {
    detectors.ARCHAIC_OR_MERGED_MEANING.records.push({
      id,
      word: w,
      pos,
      meaning,
      reason: hasArchaicTag
        ? 'Contains archaic/specialized dictionary sense tag from ev_dict.txt'
        : 'modern_lex_* entry extracted last sub-definition/idiom from ev_dict.txt',
    });
  }

  // 13. FLAG-ONLY: TOPIC_MISMATCH
  const primaryTopic = (Array.isArray(item.tags) && item.tags[0]) || item.topic || 'Academic';
  const falseAiTech = hasFalseAiTechMatch(wLower, meaning, primaryTopic);
  const missingTagsFallback = !Array.isArray(item.tags) || item.tags.length === 0;
  if (falseAiTech || missingTagsFallback) {
    detectors.TOPIC_MISMATCH.records.push({
      id,
      word: w,
      assignedTopic: primaryTopic,
      reason: falseAiTech
        ? 'Substring "ai" inside word/meaning falsely triggered "technology" topic in build_full_3650.py'
        : 'Missing tags[] array -> UI falls back to "Academic"',
    });
  }

  // 14. RUNTIME_OVERWRITE
  const isOverwrittenByOxford = overwrittenByOxfordInUi.some((x) => x.word === wLower);
  const isExamplesDroppedAtRuntime = hasExamplesArr && isEmptyExampleText(twoEx.en1);
  if (isOverwrittenByOxford || isExamplesDroppedAtRuntime) {
    detectors.RUNTIME_OVERWRITE.records.push({
      id,
      word: w,
      reason: isOverwrittenByOxford
        ? 'Overwritten in UI by getOxford30AsVocabItems() prepended before VOCAB_DATABASE'
        : 'item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples',
    });
  }
}

// Also audit the 282 Oxford-only items (from getOxford30AsVocabItems() not in rawVocabDb)
const oxfordOnlyItems = uiCombinedPool.filter(
  (item) => !rawByWord.has(String(item.word || '').trim().toLowerCase())
);
const oxfordAuditSummary = {
  totalOxfordItems: oxfordItems.length,
  overlappingWithVocabDatabase: overwrittenByOxfordInUi.length,
  uniqueOxfordOnlyItemsInUi: oxfordOnlyItems.length,
  oxfordItemsWithTemplateExamples: 0,
  oxfordItemsWithDuplicateTwoExamples: 0,
  oxfordItemsWithLeakedTags: 0,
};

for (const item of oxfordItems) {
  const twoEx = getTwoExamplesForWord(item);
  if (normForDup(twoEx.en1) && normForDup(twoEx.en1) === normForDup(twoEx.en2)) {
    oxfordAuditSummary.oxfordItemsWithDuplicateTwoExamples++;
  }
  if (EXPLICIT_EXAMPLE_TEMPLATE_REGEXES.some((rx) => rx.test(twoEx.en1) || rx.test(twoEx.vi1))) {
    oxfordAuditSummary.oxfordItemsWithTemplateExamples++;
  }
  if (LEAKED_TAG_REGEX.test(item.detailedNote || '') || LEAKED_TAG_REGEX.test(twoEx.vi1 || '')) {
    oxfordAuditSummary.oxfordItemsWithLeakedTags++;
  }
}

// Compute how many template examples/collocations in rawVocabDb can be deterministically restored from preSanitizationBackup
let restorableExamplesFromBackup = 0;
let restorableCollocationsFromBackup = 0;
for (const rec of detectors.TEMPLATE_EXAMPLE.records) {
  const old = preSanitizationById.get(rec.id) || preSanitizationByWord.get(rec.word.toLowerCase());
  if (old && old.exampleEn && !EXPLICIT_EXAMPLE_TEMPLATE_REGEXES.some((rx) => rx.test(old.exampleEn))) {
    const frag = isFragmentExample(old.exampleEn, old.collocations || []);
    if (!frag.isFragment) {
      restorableExamplesFromBackup++;
    }
  }
}
for (const rec of detectors.TEMPLATE_COLLOCATION.records) {
  const old = preSanitizationById.get(rec.id) || preSanitizationByWord.get(rec.word.toLowerCase());
  if (
    old &&
    Array.isArray(old.collocations) &&
    old.collocations.length > 0 &&
    !old.collocations.some((c) => EXPLICIT_COLLOCATION_TEMPLATE_REGEXES.some((rx) => rx.test(c)))
  ) {
    restorableCollocationsFromBackup++;
  }
}

// Build final JSON report
const totalRaw = rawVocabDb.length;
const summaryByDetector = {};
for (const [key, val] of Object.entries(detectors)) {
  summaryByDetector[key] = {
    count: val.records.length,
    percentageOfVocabDatabaseJson: Number(((val.records.length / totalRaw) * 100).toFixed(2)),
    layer: val.layer,
    fileAndFunction: val.fileAndFunction,
    fixCategory: val.fixCategory,
    samples10: val.records.slice(0, 10),
  };
}

const fullReport = {
  generatedAt: new Date().toISOString(),
  totals: {
    vocabDatabaseJsonCount: rawVocabDb.length,
    existingVocabJsonCount: existingVocabDb.length,
    runtimeVocabDatabaseCount: VOCAB_DATABASE.length,
    uiCombinedPoolCount: uiCombinedPool.length,
    authoritative600LexiconCount: AUTHORITATIVE_600_LEXICON.length,
  },
  recoveryAnalysis: {
    preSanitizationBackupAvailable: preSanitizationBackup.length,
    restorableValidExamplesFromBackup: restorableExamplesFromBackup,
    restorableValidCollocationsFromBackup: restorableCollocationsFromBackup,
    modernLexWithExamplesArrayToNormalize: detectors.SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION.records.filter(
      (r) => r.hasExamplesArray
    ).length,
  },
  oxfordPoolAudit: oxfordAuditSummary,
  detectorsSummary: summaryByDetector,
};

const reportsDir = path.join(ROOT_DIR, 'reports');
fs.mkdirSync(reportsDir, { recursive: true });

fs.writeFileSync(
  path.join(reportsDir, 'vocab-audit.json'),
  JSON.stringify(fullReport, null, 2),
  'utf8'
);

// Build Markdown Report (reports/vocab-audit.md)
const mdLines = [
  `# BÁO CÁO KIỂM TOÁN DỮ LIỆU TỪ VỰNG TOÀN HỆ THỐNG (MASTER ENGLISH)`,
  ``,
  `- **Thời điểm kiểm toán**: \`${fullReport.generatedAt}\``,
  `- **Chế độ**: READ-ONLY (Chưa chỉnh sửa bất kỳ dữ liệu hay mã nguồn nào)`,
  `- **Tổng số bản ghi**:`,
  `  - \`src/data/vocabDatabase.json\`: **${fullReport.totals.vocabDatabaseJsonCount}** headwords`,
  `  - \`src/data/existingVocab.json\`: **${fullReport.totals.existingVocabJsonCount}** headwords`,
  `  - \`VOCAB_DATABASE\` (runtime \`src/data/vocabularyData.ts\`): **${fullReport.totals.runtimeVocabDatabaseCount}** headwords`,
  `  - \`AUTHORITATIVE_600_LEXICON\` (\`src/data/academicLexiconEnrichment.ts\`): **${fullReport.totals.authoritative600LexiconCount}** headwords`,
  `  - **UI Combined Pool** (\`VocabDirectory\`, \`FlashcardsMode\`, v.v.): **${fullReport.totals.uiCombinedPoolCount}** headwords`,
  ``,
  `---`,
  ``,
  `## 1. BẢN ĐỒ LUỒNG DỮ LIỆU (DATA FLOW MAP — MỤC 1.1)`,
  ``,
  `| Màn hình / Component | Nguồn dữ liệu nạp | Các hàm biến đổi / Fallback tại Runtime & Render |`,
  `| :--- | :--- | :--- |`,
  `| **Tổng Kho Tư Liệu** (\`src/components/VocabDirectory.tsx\`) | \`[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]\` (dedup theo \`word\`, tổng **5.282** từ) | • \`oxfordItems\` đặt TRƯỚC \`VOCAB_DATABASE\` (L143) nên **ghi đè 318 từ** trong \`vocabDatabase.json\`.<br>• \`getTwoExamplesForWord(item)\` (L962) trả về \`en1, vi1, en2, vi2\`.<br>• \`getSixCollocationsForWord(item)\` (L961).<br>• \`resolveEnrichedWordEntry(item)\` (L1036) bơm \`POS_UPGRADE_FALLBACK\` (\`important factor / issue (B1)\`, \`change / affect (B1)\`).<br>• Render cứng \`“{twoEx.en1}”\` & \`↳ {twoEx.vi1}\` (L971–1027) kể cả khi rỗng.<br>• Fallback \`detailedNote\` (L735): \`Chỉ sắc thái học thuật trọng tâm: "{word}" ({meaning}).\` |`,
  `| **Thẻ Hồ Sơ Lưu Trữ** (\`src/components/FlashcardsMode.tsx\`) | \`[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]\` (L61) | • \`getTwoExamplesForWord(currentCard)\` (L554) + render cứng 2 khung \`“{twoEx.en1}”\` / \`“{twoEx.en2}”\` kèm \`↳\` (L557–578).<br>• \`getSixCollocationsForWord(currentCard)\` (L542). |`,
  `| **Kỳ Xuất Bản (60 Số)** (\`src/components/challenge/ChallengeVocabularyTab.tsx\` & \`src/data/challenge60Data.ts\`) | \`VOCAB_DATABASE\` + \`CHALLENGE_60_DAYS\` (\`challenge60Data.ts\`) | • \`ChallengeVocabularyTab.tsx\` (L514–541) gọi \`getTwoExamplesForWord\` và render cứng 2 khung \`“{twoEx.en1}”\` / \`“{twoEx.en2}”\` kèm \`↳\`.<br>• \`challenge60Data.ts\` (L77–89) có fallback template: \`Addressing {theme} effectively requires a clear understanding of {w}.\` |`,
  `| **Kho Chữ & Thuật Ngữ** (\`src/components/SpeedQuiz.tsx\`) | \`[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]\` (L85) | • Dùng \`word\`, \`meaning\`, \`ipa\`, \`pos\`, \`level\`, \`exampleEn\` để tạo câu hỏi trắc nghiệm tốc độ. |`,
  `| **Phối Ngữ & Mạch Văn** (\`src/components/CollocationsQuiz.tsx\`) | \`FULL_COLLOCATION_POOL\` + \`[...getOxford30AsVocabItems(), ...VOCAB_DATABASE]\` (L114) | • Trích xuất \`item.collocations\` (bị nhiễm template \`plan to {W}\`, \`essential {W}\` từ \`vocabDatabase.json\`). |`,
  `| **Sơ Đồ Liên Đới** (\`src/components/InteractiveNodeMatching.tsx\`) | \`[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]\` (L109) | • Ghép cặp \`word\` ↔ \`meaning\` (bị ảnh hưởng bởi nghĩa cổ/sai POS trong \`vocabDatabase.json\`). |`,
  `| **Chuyên Đề Học Thuật** (\`src/components/ContextQuiz.tsx\`) | \`EXTENDED_CONTEXT_PASSAGES\` + \`VOCAB_DATABASE\` | • Dùng đoạn văn cố định + tra cứu từ vựng từ \`VOCAB_DATABASE\`. |`,
  `| **Bản Đính Chính** (\`src/components/MistakeBank.tsx\`) | \`localStorage\` (\`getMistakeBank()\`) | • Lưu lịch sử câu trả lời sai của học viên trong các bài Quiz (\`MistakeRecord[]\`), không phải danh sách báo lỗi từ điển. |`,
  `| **Modal Hồ Sơ Oxford (3 ngữ cảnh)** (\`src/components/AcademicWordDetailModal.tsx\`) | \`resolveEnrichedWordEntry(item)\` (\`src/data/academicLexiconEnrichment.ts\`) | • Hiển thị \`feynman_explanation\`, \`upgrade_from\`, 3 \`examples\`, 6 \`collocations\` (bị nhiễm template từ \`buildSeedEnrichedEntry\` & \`POS_UPGRADE_FALLBACK\`). |`,
  ``,
  `---`,
  ``,
  `## 2. TỔNG HỢP KẾT QUẢ KIỂM TOÁN THEO LOẠI LỖI (MỤC 1.3 & 1.5)`,
  ``,
  `| Mã lỗi (Detector) | Số lượng từ lỗi | Tỷ lệ (/ 4.984 từ) | Tầng gây lỗi | Phân loại xử lý |`,
  `| :--- | :---: | :---: | :--- | :--- |`,
];

for (const [code, info] of Object.entries(summaryByDetector)) {
  mdLines.push(
    `| **\`${code}\`** | **${info.count}** | **${info.percentageOfVocabDatabaseJson}%** | ${info.layer.split('+')[0].trim()} | \`${info.fixCategory.split('(')[0].trim()}\` |`
  );
}

mdLines.push(
  ``,
  `### Kiểm toán riêng khối 600 từ Oxford/AWL (\`getOxford30AsVocabItems()\`)`,
  `- Tổng số bản ghi trong \`AUTHORITATIVE_600_LEXICON\`: **${oxfordAuditSummary.totalOxfordItems}** (gồm 30 từ handcrafted + 570 từ sinh qua \`buildSeedEnrichedEntry()\`)`,
  `- Số từ trùng với \`vocabDatabase.json\` đang bị \`oxfordItems\` ghi đè ở UI: **${oxfordAuditSummary.overlappingWithVocabDatabase}** từ`,
  `- Số từ có ví dụ 1 & 2 trùng hệt nhau ở runtime (\`en1 === en2\`): **${oxfordAuditSummary.oxfordItemsWithDuplicateTwoExamples} / 600** từ (do \`getAuthoritative600AsVocabItems\` gán \`exampleEn = examples[1]\` và \`getTwoExamplesForWord\` cũng gán \`en2 = examples[1]\`)`,
  `- Số từ dùng câu ví dụ template (\`Academic institutions encourage researchers to...\` / \`The research paper demonstrates why experts...\`): **${oxfordAuditSummary.oxfordItemsWithTemplateExamples} / 600** từ`,
  `- Số từ bị rò nhãn nội bộ (\`[Oxford 5000...]\`, \`[Pearson ACL Collocation]\`, \`[IELTS Writing Academic]\`): **${oxfordAuditSummary.oxfordItemsWithLeakedTags} / 600** từ`,
  ``,
  `---`,
  ``,
  `## 3. CHI TIẾT NGUYÊN NHÂN GỐC & 10 MẪU ĐẠI DIỆN CHO TỪNG LOẠI LỖI`,
  ``
);

for (const [code, info] of Object.entries(summaryByDetector)) {
  mdLines.push(`### ${code} (${info.count} bản ghi — ${info.percentageOfVocabDatabaseJson}%)`);
  mdLines.push(`- **Tầng gây lỗi**: ${info.layer}`);
  mdLines.push(`- **File & Hàm chịu trách nhiệm**: \`${info.fileAndFunction}\``);
  mdLines.push(`- **Hướng xử lý**: ${info.fixCategory}`);
  mdLines.push(`- **10 mẫu đại diện**:`);
  mdLines.push('```json');
  mdLines.push(JSON.stringify(info.samples10, null, 2));
  mdLines.push('```');
  mdLines.push('');
}

fs.writeFileSync(path.join(reportsDir, 'vocab-audit.md'), mdLines.join('\n'), 'utf8');

console.log('AUDIT COMPLETE:');
for (const [code, info] of Object.entries(summaryByDetector)) {
  console.log(`  ${code.padEnd(42)}: ${String(info.count).padStart(5)} (${info.percentageOfVocabDatabaseJson}%)`);
}
console.log(`  Restorable valid examples from backup     : ${restorableExamplesFromBackup}`);
console.log(`  Restorable valid collocations from backup : ${restorableCollocationsFromBackup}`);

const TARGET_ZERO_DETECTORS = [
  'DUP_EXAMPLE',
  'TEMPLATE_EXAMPLE',
  'TEMPLATE_COLLOCATION',
  'TEMPLATE_NOTE',
  'FRAGMENT_EXAMPLE',
  'LEAKED_TAG',
  'HARDCODED_UPGRADE',
  'POS_FORMAT',
  'SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION',
  'RUNTIME_OVERWRITE',
];

const totalTargetErrors = TARGET_ZERO_DETECTORS.reduce(
  (sum, key) => sum + (summaryByDetector[key]?.count || 0),
  0
);

if (!process.argv.includes('--report-only') && totalTargetErrors > 0) {
  console.error(`\n[AUDIT FAILED] ${totalTargetErrors} target errors remain across ${TARGET_ZERO_DETECTORS.filter((k) => summaryByDetector[k]?.count > 0).join(', ')}.`);
  process.exit(1);
}

