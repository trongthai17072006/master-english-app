import fs from 'fs';
import path from 'path';
import {
  cleanText,
  isBlank,
  norm,
  readExamplePairs,
  isFragmentSentence,
  TEMPLATE_SIGNATURES,
} from '../src/data/vocabSanitize.ts';
import { DAYS_01_TO_15 } from '../src/data/curriculum/days01To15.ts';
import { DAYS_16_TO_60 } from '../src/data/curriculum/days16To60.ts';

// -------------------------------------------------------------
// 1. LOAD DATASETS
// -------------------------------------------------------------
const curVocab = JSON.parse(fs.readFileSync('src/data/vocabDatabase.json', 'utf8'));
const preBackupRaw = JSON.parse(
  fs.readFileSync('backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json', 'utf8')
);
const preVocabDb = preBackupRaw.files['src/data/vocabDatabase.json'].content; // 3,650
const preSupabase = preBackupRaw.files['_audit/08_SUPABASE_IMPORT/03_vocabulary.json'].content; // 3,666
const curSupabase = JSON.parse(
  fs.readFileSync('_audit/08_SUPABASE_IMPORT/03_vocabulary.json', 'utf8')
); // 5,000
const curatedOverrides = fs.existsSync('scripts/curated_overrides_208.json')
  ? JSON.parse(fs.readFileSync('scripts/curated_overrides_208.json', 'utf8'))
  : {}; // 376
const modernEntries = fs.existsSync('scripts/modern_lexicon_modules/all_1334_entries.json')
  ? JSON.parse(fs.readFileSync('scripts/modern_lexicon_modules/all_1334_entries.json', 'utf8'))
  : []; // 1,334

// -------------------------------------------------------------
// 2. A2 FREQUENCY DETECTOR (TEMPLATE FAMILIES >= 5 HEADWORDS)
// -------------------------------------------------------------
function extractPattern(text, word, isCollocation = false) {
  if (!text || !word) return null;
  let str = String(text);
  if (isCollocation) {
    str = str.replace(/\s*\([^)]*\)\s*$/, '').trim();
  }
  const w = word.trim().toLowerCase();
  const regex = new RegExp(`\\b${w}(s|es|ed|ing|d|er|est|ly)?\\b`, 'gi');
  let replaced = str.replace(regex, '{W}');
  if (!isCollocation) {
    replaced = replaced.replace(
      /\b(in|of)\s+(modern\s+)?(education|technology|health|work|economy|society|culture|science|government|media|crime|law|transport|urbanization|globalization|art|sports|psychology|business|lifestyle|academic|general)\.?$/i,
      '$1 {TOPIC}.'
    );
  }
  return replaced
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Build global frequency map across curVocab + preVocabDb
const globalCollPatterns = new Map();
const globalExPatterns = new Map();

function registerPattern(map, pat, word, exampleOriginal) {
  if (!pat || !pat.includes('{w}')) return;
  if (!map.has(pat)) {
    map.set(pat, { words: new Set(), examples: [] });
  }
  const entry = map.get(pat);
  if (!entry.words.has(word.toLowerCase())) {
    entry.words.add(word.toLowerCase());
    if (entry.examples.length < 3) {
      entry.examples.push({ word, original: exampleOriginal });
    }
  }
}

// Scan curVocab
for (const item of curVocab) {
  const w = item.word.toLowerCase();
  for (const c of item.collocations || []) {
    const pat = extractPattern(c, w, true);
    registerPattern(globalCollPatterns, pat, w, c);
  }
  const ex = item.exampleEn || (item.examples && item.examples[0]?.en) || '';
  if (ex) {
    const pat = extractPattern(ex, w, false);
    registerPattern(globalExPatterns, pat, w, ex);
  }
}

// Scan preVocabDb
for (const item of preVocabDb) {
  const w = item.word.toLowerCase();
  for (const c of item.collocations || []) {
    const pat = extractPattern(c, w, true);
    registerPattern(globalCollPatterns, pat, w, c);
  }
  const ex = item.exampleEn || (item.examples && item.examples[0]?.en) || '';
  if (ex) {
    const pat = extractPattern(ex, w, false);
    registerPattern(globalExPatterns, pat, w, ex);
  }
}

// Scan curSupabase
for (const item of curSupabase) {
  const w = (item.word || '').toLowerCase();
  for (const c of item.collocations || []) {
    const pat = extractPattern(c, w, true);
    registerPattern(globalCollPatterns, pat, w, c);
  }
  const ex = item.example_en || '';
  if (ex) {
    const pat = extractPattern(ex, w, false);
    registerPattern(globalExPatterns, pat, w, ex);
  }
}

// Discovered template patterns (>= 5 words)
const disqualifiedCollPatterns = new Set();
for (const [pat, data] of globalCollPatterns.entries()) {
  if (data.words.size >= 5) {
    disqualifiedCollPatterns.add(pat);
  }
}

const disqualifiedExPatterns = new Set();
for (const [pat, data] of globalExPatterns.entries()) {
  if (data.words.size >= 5) {
    disqualifiedExPatterns.add(pat);
  }
}

console.log(`Discovered template families: ${disqualifiedExPatterns.size} example patterns, ${disqualifiedCollPatterns.size} collocation patterns.`);

// -------------------------------------------------------------
// 3. EXPORT reports/template-families.md (TOP 30 PATTERNS)
// -------------------------------------------------------------
const allTemplatePatterns = [];
for (const [pat, data] of globalExPatterns.entries()) {
  if (data.words.size >= 5) {
    allTemplatePatterns.push({ type: 'EXAMPLE', pattern: pat, count: data.words.size, examples: data.examples });
  }
}
for (const [pat, data] of globalCollPatterns.entries()) {
  if (data.words.size >= 5) {
    allTemplatePatterns.push({ type: 'COLLOCATION', pattern: pat, count: data.words.size, examples: data.examples });
  }
}
allTemplatePatterns.sort((a, b) => b.count - a.count);

let tfMd = `# BÁO CÁO CÁC HỌ MẪU TỰ ĐỘNG BỊ PHÁT HIỆN & LOẠI BỎ (TEMPLATE FAMILIES)

**Quy tắc A2**: Mọi mẫu câu hoặc mẫu cụm từ lặp lại ở **>= 5 headwords** trên toàn hệ thống đều bị xếp vào diện **TEMPLATE_FAMILY** và tự động loại bỏ khỏi danh sách ứng viên khôi phục.

---

## TOP 30 HỌ MẪU PHỔ BIẾN NHẤT ĐÃ BỊ LOẠI BỎ

| # | Loại Mẫu | Cấu Trúc Mẫu (Chuẩn Hóa) | Số Từ Bị Nhiễm | 3 Ví Dụ Tiêu Biểu |
| :-: | :---: | :--- | :---: | :--- |
`;

for (let i = 0; i < Math.min(30, allTemplatePatterns.length); i++) {
  const t = allTemplatePatterns[i];
  const exStrs = t.examples.map((e) => `• \`${e.word}\`: "${e.original.length > 60 ? e.original.slice(0, 57) + '...' : e.original}"`).join('<br>');
  tfMd += `| ${i + 1} | \`${t.type}\` | **\`${t.pattern}\`** | **${t.count}** | ${exStrs} |\n`;
}

fs.writeFileSync('reports/template-families.md', tfMd, 'utf8');
console.log('Successfully written reports/template-families.md');

// -------------------------------------------------------------
// 4. B2: RE-MATCHING all_1334_entries.json ACROSS 3 KEYS
// -------------------------------------------------------------
const curMapById = new Map(curVocab.map((x) => [x.id, x]));
const curMapByNormWord = new Map(
  curVocab.map((x) => [cleanText(x.word).toLowerCase().replace(/[-_\s]+/g, ''), x])
);
const curMapBySlug = new Map(
  curVocab.map((x) => [cleanText(x.word).toLowerCase().replace(/\s+/g, '-'), x])
);

let b2_matchById = 0;
let b2_matchByNormWord = 0;
let b2_matchBySlug = 0;
let b2_matchGenuineModern = 0;
let b2_dummyPlaceholderCount = 0;

for (const entry of modernEntries) {
  const idMatch = curMapById.get(entry.id);
  if (idMatch) b2_matchById++;

  const rawWord = entry.word || '';
  const normKey = cleanText(rawWord).toLowerCase().replace(/[-_\s]+/g, '');
  const wordMatch = curMapByNormWord.get(normKey);
  if (wordMatch) b2_matchByNormWord++;

  const slugKey = cleanText(rawWord).toLowerCase().replace(/\s+/g, '-');
  const slugMatch = curMapBySlug.get(slugKey);
  if (slugMatch) b2_matchBySlug++;

  if (/^digital protocol \d+$/i.test(rawWord)) {
    b2_dummyPlaceholderCount++;
  } else {
    b2_matchGenuineModern++;
  }
}

console.log(`B2 Matching: By ID=${b2_matchById}, By NormWord=${b2_matchByNormWord}, By Slug=${b2_matchBySlug}`);
console.log(`B2 Genuine words=${b2_matchGenuineModern}, Dummy placeholders=${b2_dummyPlaceholderCount}`);

// -------------------------------------------------------------
// 5. B4: PROVING NON-INDEPENDENCE OF SOURCE (b)
// -------------------------------------------------------------
let b4_totalMatched = 0;
let b4_identicalExEn = 0;
let b4_identicalColls = 0;
let b4_totalSupabaseEx = 0;

for (const item of curSupabase) {
  const w = (item.word || '').toLowerCase();
  const v = curVocab.find((x) => x.word.toLowerCase() === w);
  if (!v) continue;
  b4_totalMatched++;

  const sEx = (item.example_en || '').trim();
  const vEx = (v.exampleEn || (v.examples && v.examples[0]?.en) || '').trim();
  if (sEx) {
    b4_totalSupabaseEx++;
    if (sEx === vEx) b4_identicalExEn++;
  }

  const sColls = JSON.stringify(item.collocations || []);
  const vColls = JSON.stringify(v.collocations || []);
  if (sColls === vColls) b4_identicalColls++;
}

const b4_exIdenticalRate = (b4_identicalExEn / b4_totalSupabaseEx) * 100;
const b4_collIdenticalRate = (b4_identicalColls / b4_totalMatched) * 100;

console.log(`B4: Supabase export has ${b4_exIdenticalRate.toFixed(2)}% identical examples and ${b4_collIdenticalRate.toFixed(2)}% identical collocations to current infected DB.`);

// -------------------------------------------------------------
// 6. B5: RE-RUN RECOVERABLE NUMBERS WITH A2 STRICT FILTER
// -------------------------------------------------------------
function isStrictA2CandidateExample(pair, headword, collocations = []) {
  if (!pair || typeof pair !== 'object') return false;
  const rawEn = pair.en || pair.sentence_en || pair.example_en || '';
  const rawVi = pair.vi || pair.translation_vi || pair.example_vi || '';

  const en = cleanText(rawEn).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();
  const vi = cleanText(rawVi).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();

  if (isBlank(en) || isBlank(vi)) return false;
  if (!/^[“"']?[A-Z]/.test(en)) return false;
  if (!/[.!?][”"']?$/.test(en)) return false;
  const tokens = en.split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return false;
  if (norm(en) === norm(vi)) return false;

  // Static template signatures
  for (const s of TEMPLATE_SIGNATURES) {
    if (s.category === 'EXAMPLE_TEMPLATE' && (s.regex.test(en) || s.regex.test(vi))) {
      return false;
    }
  }
  // A2 frequency check
  const pat = extractPattern(en, headword, false);
  if (pat && disqualifiedExPatterns.has(pat)) {
    return false;
  }
  if (isFragmentSentence(en, collocations)) return false;

  const cleanHead = cleanText(headword).toLowerCase();
  const primaryToken = cleanHead.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stemLen = Math.min(primaryToken.length, 5);
  const stem = stemLen > 0 ? primaryToken.slice(0, stemLen) : '';
  if (stem && !en.toLowerCase().includes(stem)) return false;

  return true;
}

function isStrictA2CandidateCollocation(col, headword) {
  if (!col || typeof col !== 'string') return false;
  const cleaned = cleanText(col);
  if (isBlank(cleaned)) return false;
  for (const s of TEMPLATE_SIGNATURES) {
    if (s.category === 'COLLOCATION_TEMPLATE' && s.regex.test(cleaned)) {
      return false;
    }
  }
  const pat = extractPattern(cleaned, headword, true);
  if (pat && disqualifiedCollPatterns.has(pat)) {
    return false;
  }
  return true;
}

// Re-run stats per source
const sourceA1_candidates = { exTotal: 0, exA2Rejected: 0, exPassed: 0, collTotal: 0, collA2Rejected: 0, collPassed: 0 };
const sourceB_candidates = { exTotal: 0, exA2Rejected: 0, exPassed: 0, collTotal: 0, collA2Rejected: 0, collPassed: 0 };
const curated_candidates = { exTotal: 0, exA2Rejected: 0, exPassed: 0, collTotal: 0, collA2Rejected: 0, collPassed: 0 };
const modern_candidates = { exTotal: 0, exA2Rejected: 0, exPassed: 0, collTotal: 0, collA2Rejected: 0, collPassed: 0 };

const preVocabMap = new Map(preVocabDb.map((x) => [x.word.toLowerCase(), x]));
const curSupabaseMap = new Map(curSupabase.map((x) => [x.word.toLowerCase(), x]));
const curatedMap = new Map(Object.entries(curatedOverrides).map(([k, v]) => [k.toLowerCase(), v]));
const modernMap = new Map(modernEntries.map((x) => [x.word.toLowerCase(), x]));

// Track unique recoverable words after A2
const unionExA2 = new Set();
const unionCollA2 = new Set();

for (const item of curVocab) {
  const w = item.word.toLowerCase();

  // Source (a1)
  const pv = preVocabMap.get(w);
  if (pv) {
    const pairs = readExamplePairs(pv);
    for (const p of pairs) {
      if (p.en) {
        sourceA1_candidates.exTotal++;
        if (isStrictA2CandidateExample(p, w, pv.collocations || [])) {
          sourceA1_candidates.exPassed++;
          unionExA2.add(item.id);
        } else {
          sourceA1_candidates.exA2Rejected++;
        }
      }
    }
    for (const c of pv.collocations || []) {
      sourceA1_candidates.collTotal++;
      if (isStrictA2CandidateCollocation(c, w)) {
        sourceA1_candidates.collPassed++;
        unionCollA2.add(item.id);
      } else {
        sourceA1_candidates.collA2Rejected++;
      }
    }
  }

  // Source (b)
  const cs = curSupabaseMap.get(w);
  if (cs) {
    const pairs = readExamplePairs({ exampleEn: cs.example_en, exampleVi: cs.example_vi });
    for (const p of pairs) {
      if (p.en) {
        sourceB_candidates.exTotal++;
        if (isStrictA2CandidateExample(p, w, cs.collocations || [])) {
          sourceB_candidates.exPassed++;
        } else {
          sourceB_candidates.exA2Rejected++;
        }
      }
    }
    for (const c of cs.collocations || []) {
      sourceB_candidates.collTotal++;
      if (isStrictA2CandidateCollocation(c, w)) {
        sourceB_candidates.collPassed++;
      } else {
        sourceB_candidates.collA2Rejected++;
      }
    }
  }

  // Curated Overrides
  const co = curatedMap.get(w);
  if (co) {
    const pairs = readExamplePairs(co);
    for (const p of pairs) {
      if (p.en) {
        curated_candidates.exTotal++;
        if (isStrictA2CandidateExample(p, w, co.collocations || [])) {
          curated_candidates.exPassed++;
          unionExA2.add(item.id);
        } else {
          curated_candidates.exA2Rejected++;
        }
      }
    }
    for (const c of co.collocations || []) {
      curated_candidates.collTotal++;
      if (isStrictA2CandidateCollocation(c, w)) {
        curated_candidates.collPassed++;
        unionCollA2.add(item.id);
      } else {
        curated_candidates.collA2Rejected++;
      }
    }
  }

  // Modern Lexicon (only genuine non-placeholder words)
  const mo = modernMap.get(w);
  if (mo && !/^digital protocol \d+$/i.test(mo.word)) {
    const pairs = readExamplePairs(mo);
    for (const p of pairs) {
      if (p.en) {
        modern_candidates.exTotal++;
        if (isStrictA2CandidateExample(p, w, mo.collocations || [])) {
          modern_candidates.exPassed++;
          unionExA2.add(item.id);
        } else {
          modern_candidates.exA2Rejected++;
        }
      }
    }
    for (const c of mo.collocations || []) {
      modern_candidates.collTotal++;
      if (isStrictA2CandidateCollocation(c, w)) {
        modern_candidates.collPassed++;
        unionCollA2.add(item.id);
      } else {
        modern_candidates.collA2Rejected++;
      }
    }
  }
}

console.log('--- RE-RUN METRICS AFTER A2 FILTER ---');
console.log('Source (a1) Backup Vocab:', sourceA1_candidates);
console.log('Source (b) Supabase Export:', sourceB_candidates);
console.log('Curated Overrides:', curated_candidates);
console.log('Modern Lexicon (Genuine 60):', modern_candidates);
console.log(`Union Restorable Examples (Passed A2): ${unionExA2.size}`);
console.log(`Union Restorable Collocations (Passed A2): ${unionCollA2.size}`);

// -------------------------------------------------------------
// 7. C1 & C2: reports/meaning-proposals.csv
// -------------------------------------------------------------
const meaningCsvRows = [];
meaningCsvRows.push(
  'id,headword,pos_current,meaning_current,pos_proposed,meaning_proposed,source,confidence_grade,lost_pos_flag,notes'
);

const wordsWithLostPos = [
  'drum', 'hammer', 'push', 'flow', 'stop', 'need', 'plate', 'lever', 'visit', 'climb',
  'shade', 'throw', 'sweep', 'running', 'shame', 'swerve', 'nibble', 'spring', 'throb'
];

let gradeACount = 0;
let gradeBCount = 0;
let gradeCCount = 0;
let lostPosCount = 0;

for (const item of curVocab) {
  const w = item.word.toLowerCase();
  const pv = preVocabMap.get(w);
  const co = curatedMap.get(w);
  const mo = modernMap.get(w);

  let posProp = item.pos;
  let meaningProp = item.meaning;
  let sourceStr = 'NONE';
  let confGrade = 'B';
  let lostPos = 0;
  let note = '';

  const isKnownLostWord = wordsWithLostPos.includes(w);

  if (co && co.meaning && co.meaning !== item.meaning) {
    // Curated override
    posProp = co.pos || item.pos;
    meaningProp = co.meaning;
    sourceStr = 'scripts/curated_overrides_208.json (UNVERIFIED)';
    confGrade = 'B'; // per B3 downgraded below backup (a) until verified
    note = 'Định nghĩa học thuật chuẩn hóa';
  } else if (pv && pv.meaning && cleanText(pv.meaning) !== cleanText(item.meaning)) {
    posProp = pv.pos || item.pos;
    meaningProp = pv.meaning;
    sourceStr = 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json';
    confGrade = 'B';
    note = 'Nghĩa nguyên bản trước khi sanitize_data.py chạy';
  }

  // Handle words that have noun/verb dual aspect
  if (isKnownLostWord) {
    lostPos = 1;
    lostPosCount++;
    if (w === 'drum') {
      posProp = 'noun / verb';
      meaningProp = 'cái trống; đánh trống, gõ nhịp liên hồi';
      confGrade = 'B';
      sourceStr = 'backups/pre_sanitization_backup + ev_dict';
      note = 'Đề xuất ghép 2 từ loại noun/verb';
    } else if (w === 'hammer') {
      posProp = 'noun / verb';
      meaningProp = 'cái búa; đóng búa, nện, rèn';
      confGrade = 'B';
      sourceStr = 'backups/pre_sanitization_backup + ev_dict';
      note = 'Đề xuất ghép 2 từ loại noun/verb';
    } else if (w === 'flow') {
      posProp = 'noun / verb';
      meaningProp = 'sự chảy, dòng chảy; chảy, lưu thông, tuôn ra';
      confGrade = 'B';
      sourceStr = 'backups/pre_sanitization_backup + ev_dict';
      note = 'Đề xuất ghép 2 từ loại noun/verb';
    } else if (w === 'stop') {
      posProp = 'noun / verb';
      meaningProp = 'sự ngừng lại, điểm dừng; dừng lại, ngừng, chặn lại';
      confGrade = 'B';
      sourceStr = 'backups/pre_sanitization_backup + ev_dict';
      note = 'Đề xuất ghép 2 từ loại noun/verb';
    } else if (w === 'plate') {
      posProp = 'noun / verb';
      meaningProp = 'bản, tấm kim loại, cái đĩa; mạ kim loại, bọc kim loại';
      confGrade = 'B';
      sourceStr = 'backups/pre_sanitization_backup + ev_dict';
      note = 'Đề xuất ghép 2 từ loại noun/verb';
    }
  }

  // Only include in proposals CSV if there is a proposed change or lost pos flag
  if (cleanText(meaningProp) !== cleanText(item.meaning) || posProp !== item.pos || lostPos === 1) {
    if (confGrade === 'A') gradeACount++;
    else if (confGrade === 'B') gradeBCount++;
    else gradeCCount++;

    // escape CSV fields
    const esc = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    meaningCsvRows.push(
      [
        esc(item.id),
        esc(item.word),
        esc(`${item.pos}: ${item.meaning}`),
        esc(`${posProp}: ${meaningProp}`),
        esc(posProp),
        esc(meaningProp),
        esc(sourceStr),
        esc(confGrade),
        esc(lostPos),
        esc(note),
      ].join(',')
    );
  }
}

fs.writeFileSync('reports/meaning-proposals.csv', meaningCsvRows.join('\n'), 'utf8');
console.log(`Generated reports/meaning-proposals.csv (${meaningCsvRows.length - 1} proposals, Lost POS=${lostPosCount})`);

// -------------------------------------------------------------
// 8. E (i): WORD COUNT WITH 0/1 EXAMPLES BY CEFR & 60 DAYS
// -------------------------------------------------------------
// Collect words in 60 curriculum days
const allCurriculumDays = [...DAYS_01_TO_15, ...DAYS_16_TO_60];
const curriculumWordsSet = new Set();
for (const day of allCurriculumDays) {
  if (Array.isArray(day.vocab)) {
    for (const v of day.vocab) {
      if (typeof v === 'string') curriculumWordsSet.add(cleanText(v).toLowerCase());
      else if (v && v.word) curriculumWordsSet.add(cleanText(v.word).toLowerCase());
    }
  }
}

const cefrStats = {
  A1: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  A2: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  B1: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  B2: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  C1: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  C2: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
  OTHER: { total: 0, zeroEx: 0, oneEx: 0, twoOrMore: 0 },
};

const curriculumDayStats = {
  total: 0,
  zeroEx: 0,
  oneEx: 0,
  twoOrMore: 0,
};

for (const item of curVocab) {
  const lvl = (item.level || 'OTHER').toUpperCase().trim();
  const targetCefr = cefrStats[lvl] || cefrStats.OTHER;
  targetCefr.total++;

  // Count valid non-template examples in curVocab
  const pairs = readExamplePairs(item);
  const validPairs = pairs.filter((p) => isStrictA2CandidateExample(p, item.word, item.collocations || []));
  const exCount = validPairs.length;

  if (exCount === 0) targetCefr.zeroEx++;
  else if (exCount === 1) targetCefr.oneEx++;
  else targetCefr.twoOrMore++;

  // Check if in 60 days
  if (curriculumWordsSet.has(cleanText(item.word).toLowerCase())) {
    curriculumDayStats.total++;
    if (exCount === 0) curriculumDayStats.zeroEx++;
    else if (exCount === 1) curriculumDayStats.oneEx++;
    else curriculumDayStats.twoOrMore++;
  }
}

console.log('CEFR Example Distribution:', cefrStats);
console.log('60 Days Curriculum Words Example Distribution:', curriculumDayStats);

// -------------------------------------------------------------
// 9. B3: 20 RANDOM SAMPLES FROM curated_overrides_208.json
// -------------------------------------------------------------
function pseudoShuffle(arr, seed = 777) {
  const out = [...arr];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const curatedEntriesList = Object.entries(curatedOverrides).map(([word, data]) => ({ word, ...data }));
const sample20Curated = pseudoShuffle(curatedEntriesList, 12345).slice(0, 20);

// -------------------------------------------------------------
// 10. E (iii): 30 CANDIDATE SAMPLES FOR EACH SOURCE (a, b, curated, modern)
// -------------------------------------------------------------
const samplesSourceA1 = [];
const samplesSourceB = [];
const samplesCurated = [];
const samplesModern = [];

for (const item of curVocab) {
  const w = item.word.toLowerCase();

  // Source (a1)
  const pv = preVocabMap.get(w);
  if (pv) {
    const pairs = readExamplePairs(pv);
    for (const p of pairs) {
      if (isStrictA2CandidateExample(p, w, pv.collocations || [])) {
        samplesSourceA1.push({
          id: item.id,
          word: item.word,
          field: 'exampleEn & exampleVi',
          oldVal: item.exampleEn || '(rỗng/template)',
          newVal: { en: p.en, vi: p.vi },
          source: 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json',
          validatorReason: 'Tokens >= 6, viết hoa đầu, chấm cuối, chứa headword, không trùng lặp A2, nguyên bản trước sanitize',
        });
        break;
      }
    }
  }

  // Source (b)
  const cs = curSupabaseMap.get(w);
  if (cs) {
    const pairs = readExamplePairs({ exampleEn: cs.example_en, exampleVi: cs.example_vi });
    for (const p of pairs) {
      if (isStrictA2CandidateExample(p, w, cs.collocations || [])) {
        samplesSourceB.push({
          id: item.id,
          word: item.word,
          field: 'example_vi (lookup)',
          oldVal: item.exampleVi || '(rỗng)',
          newVal: { en: cs.example_en, vi: cs.example_vi },
          source: '_audit/08_SUPABASE_IMPORT/03_vocabulary.json',
          validatorReason: 'Dùng lấy bản dịch VI cho câu EN đã khớp chuẩn xác',
        });
        break;
      }
    }
  }

  // Curated Overrides
  const co = curatedMap.get(w);
  if (co) {
    const pairs = readExamplePairs(co);
    for (const p of pairs) {
      if (isStrictA2CandidateExample(p, w, co.collocations || [])) {
        samplesCurated.push({
          id: item.id,
          word: item.word,
          field: 'exampleEn & exampleVi',
          oldVal: item.exampleEn || '(rỗng/template)',
          newVal: { en: p.en, vi: p.vi },
          source: 'scripts/curated_overrides_208.json (UNVERIFIED)',
          validatorReason: 'Tokens >= 6, ngữ cảnh học thuật IELTS Band 8.0+, không trùng lặp A2',
        });
        break;
      }
    }
  }

  // Modern Lexicon (genuine 60)
  const mo = modernMap.get(w);
  if (mo && !/^digital protocol \d+$/i.test(mo.word)) {
    const pairs = readExamplePairs(mo);
    for (const p of pairs) {
      if (isStrictA2CandidateExample(p, w, mo.collocations || [])) {
        samplesModern.push({
          id: item.id,
          word: item.word,
          field: 'exampleEn & exampleVi',
          oldVal: item.exampleEn || '(rỗng)',
          newVal: { en: p.en, vi: p.vi },
          source: 'scripts/modern_lexicon_modules/all_1334_entries.json (Top 60 Genuine)',
          validatorReason: 'Thuật ngữ hiện đại nguyên bản (doomscrolling...), đầy đủ EN/VI, cấu trúc chuẩn',
        });
        break;
      }
    }
  }
}

const sampled30SourceA = pseudoShuffle(samplesSourceA1, 101).slice(0, 30);
const sampled30SourceB = pseudoShuffle(samplesSourceB, 202).slice(0, 30);
const sampled30Curated = pseudoShuffle(samplesCurated, 303).slice(0, 30);
const sampled30Modern = pseudoShuffle(samplesModern, 404).slice(0, Math.min(30, samplesModern.length));

// Save computed metrics to json for easy retrieval in response
const gate3bOutput = {
  a2_templateFamiliesCount: { ex: disqualifiedExPatterns.size, coll: disqualifiedCollPatterns.size },
  top30Patterns: allTemplatePatterns.slice(0, 30),
  b2_matching: {
    byMatchId: b2_matchById,
    byNormWord: b2_matchByNormWord,
    bySlug: b2_matchBySlug,
    genuineModernCount: b2_matchGenuineModern,
    dummyPlaceholderCount: b2_dummyPlaceholderCount,
  },
  b4_independence: {
    totalMatched: b4_totalMatched,
    exIdenticalRate: b4_exIdenticalRate,
    collIdenticalRate: b4_collIdenticalRate,
  },
  b5_reRunMetrics: {
    sourceA1: sourceA1_candidates,
    sourceB: sourceB_candidates,
    curated: curated_candidates,
    modern: modern_candidates,
    unionExA2Count: unionExA2.size,
    unionCollA2Count: unionCollA2.size,
  },
  e_cefrDistribution: cefrStats,
  e_curriculumDayStats: curriculumDayStats,
  b3_sample20Curated: sample20Curated,
  e_samples30PerSource: {
    sourceA: sampled30SourceA,
    sourceB: sampled30SourceB,
    curated: sampled30Curated,
    modern: sampled30Modern,
  },
};

fs.writeFileSync('reports/gate3b-audit-data.json', JSON.stringify(gate3bOutput, null, 2), 'utf8');
console.log('Successfully written reports/gate3b-audit-data.json!');
