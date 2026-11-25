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

// 1. Load Datasets
const curVocab = JSON.parse(fs.readFileSync('src/data/vocabDatabase.json', 'utf8'));
const preBackupRaw = JSON.parse(
  fs.readFileSync('backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json', 'utf8')
);
const preVocabDb = preBackupRaw.files['src/data/vocabDatabase.json'].content;
const curSupabase = JSON.parse(
  fs.readFileSync('_audit/08_SUPABASE_IMPORT/03_vocabulary.json', 'utf8')
);
const curatedOverrides = fs.existsSync('scripts/curated_overrides_208.json')
  ? JSON.parse(fs.readFileSync('scripts/curated_overrides_208.json', 'utf8'))
  : {};
const modernEntries = fs.existsSync('scripts/modern_lexicon_modules/all_1334_entries.json')
  ? JSON.parse(fs.readFileSync('scripts/modern_lexicon_modules/all_1334_entries.json', 'utf8'))
  : [];

// Lookups
const curVocabMap = new Map(curVocab.map((x) => [x.word.toLowerCase(), x]));
const preVocabMap = new Map(preVocabDb.map((x) => [x.word.toLowerCase(), x]));
const curSupabaseMap = new Map(curSupabase.map((x) => [(x.word || '').toLowerCase(), x]));
const curatedMap = new Map(Object.entries(curatedOverrides).map(([k, v]) => [k.toLowerCase(), v]));
const modernMap = new Map(modernEntries.map((x) => [(x.word || '').toLowerCase(), x]));

// Template families extraction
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

// Build global template families map across all datasets
const globalCollPatterns = new Map();
const globalExPatterns = new Map();

function registerPattern(map, pat, word) {
  if (!pat || !pat.includes('{w}')) return;
  if (!map.has(pat)) map.set(pat, new Set());
  map.get(pat).add(word.toLowerCase());
}

for (const item of curVocab) {
  const w = item.word.toLowerCase();
  for (const c of item.collocations || []) registerPattern(globalCollPatterns, extractPattern(c, w, true), w);
  const ex = item.exampleEn || (item.examples && item.examples[0]?.en) || '';
  if (ex) registerPattern(globalExPatterns, extractPattern(ex, w, false), w);
}
for (const item of preVocabDb) {
  const w = item.word.toLowerCase();
  for (const c of item.collocations || []) registerPattern(globalCollPatterns, extractPattern(c, w, true), w);
  const ex = item.exampleEn || (item.examples && item.examples[0]?.en) || '';
  if (ex) registerPattern(globalExPatterns, extractPattern(ex, w, false), w);
}
for (const item of curSupabase) {
  const w = (item.word || '').toLowerCase();
  for (const c of item.collocations || []) registerPattern(globalCollPatterns, extractPattern(c, w, true), w);
  if (item.example_en) registerPattern(globalExPatterns, extractPattern(item.example_en, w, false), w);
}

const disqualifiedCollPatterns = new Set();
for (const [pat, set] of globalCollPatterns.entries()) {
  if (set.size >= 5) disqualifiedCollPatterns.add(pat);
}

const disqualifiedExPatterns = new Set();
for (const [pat, set] of globalExPatterns.entries()) {
  if (set.size >= 5) disqualifiedExPatterns.add(pat);
}

console.log(`Disqualified patterns (>=5 words): Ex=${disqualifiedExPatterns.size}, Coll=${disqualifiedCollPatterns.size}`);

// -------------------------------------------------------------
// VALIDATORS WITH DETAILED REASON_CODES
// -------------------------------------------------------------
function evaluateExampleCandidate(pair, headword, collocations = []) {
  if (!pair || typeof pair !== 'object') return { valid: false, reasonCode: 'EMPTY_PAIR' };
  const rawEn = pair.en || pair.sentence_en || pair.example_en || '';
  const rawVi = pair.vi || pair.translation_vi || pair.example_vi || '';

  const en = cleanText(rawEn).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();
  const vi = cleanText(rawVi).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();

  if (isBlank(en)) return { valid: false, reasonCode: 'BLANK_EN' };
  if (isBlank(vi)) return { valid: false, reasonCode: 'BLANK_VI' };
  if (!/^[“"']?[A-Z]/.test(en)) return { valid: false, reasonCode: 'NO_CAPITAL_START' };
  if (!/[.!?][”"']?$/.test(en)) return { valid: false, reasonCode: 'NO_SENTENCE_PUNCT' };
  const tokens = en.split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return { valid: false, reasonCode: 'TOO_SHORT_UNDER_6_TOKENS' };
  if (norm(en) === norm(vi)) return { valid: false, reasonCode: 'EN_VI_IDENTICAL' };

  // Static signatures
  for (const s of TEMPLATE_SIGNATURES) {
    if (s.category === 'EXAMPLE_TEMPLATE' && (s.regex.test(en) || s.regex.test(vi) || s.regex.test(rawEn) || s.regex.test(rawVi))) {
      return { valid: false, reasonCode: `TEMPLATE_SIGNATURE_${s.id}` };
    }
  }

  // A2 frequency check
  const pat = extractPattern(en, headword, false);
  if (pat && disqualifiedExPatterns.has(pat)) {
    return { valid: false, reasonCode: `TEMPLATE_FAMILY_FREQ_A2: "${pat}"` };
  }

  if (isFragmentSentence(en, collocations)) return { valid: false, reasonCode: 'FRAGMENT_SENTENCE' };

  const cleanHead = cleanText(headword).toLowerCase();
  const primaryToken = cleanHead.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stemLen = Math.min(primaryToken.length, 5);
  const stem = stemLen > 0 ? primaryToken.slice(0, stemLen) : '';
  if (stem && !en.toLowerCase().includes(stem)) {
    return { valid: false, reasonCode: 'MISSING_HEADWORD_STEM' };
  }

  return { valid: true, en, vi, tokensCount: tokens.length };
}

function evaluateCollocationCandidate(col, headword) {
  if (!col || typeof col !== 'string') return { valid: false, reasonCode: 'EMPTY_STRING' };
  const cleaned = cleanText(col);
  if (isBlank(cleaned)) return { valid: false, reasonCode: 'BLANK' };

  for (const s of TEMPLATE_SIGNATURES) {
    if (s.category === 'COLLOCATION_TEMPLATE' && s.regex.test(cleaned)) {
      return { valid: false, reasonCode: `COLLOCATION_SIGNATURE_${s.id}` };
    }
  }

  const pat = extractPattern(cleaned, headword, true);
  if (pat && disqualifiedCollPatterns.has(pat)) {
    return { valid: false, reasonCode: `COLLOCATION_FAMILY_FREQ_A2: "${pat}"` };
  }

  return { valid: true, cleaned };
}

// -------------------------------------------------------------
// EXACT RECONCILIATION FOR EXAMPLES
// -------------------------------------------------------------
const exRejections = [];
const collRejections = [];

const exSourceData = {
  modern: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
  backup: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
  curated: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
  supabase: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
};

// 1. Process Modern Lexicon (only non-placeholder)
for (const item of modernEntries) {
  const w = (item.word || '').toLowerCase();
  if (/^digital protocol \d+$/i.test(w)) continue;
  const pairs = readExamplePairs(item);
  for (const p of pairs) {
    exSourceData.modern.total++;
    const res = evaluateExampleCandidate(p, item.word, item.collocations || []);
    if (res.valid) {
      exSourceData.modern.passed++;
      if (!exSourceData.modern.wordsMap.has(w)) {
        exSourceData.modern.wordsMap.set(w, { id: item.id, word: item.word, en: res.en, vi: res.vi });
      }
    } else {
      exSourceData.modern.rejected++;
      exRejections.push({ source: 'all_1334_entries.json', id: item.id, word: item.word, text: p.en, reasonCode: res.reasonCode });
    }
  }
}

// 2. Process Backup (pre-sanitization)
for (const item of preVocabDb) {
  const w = item.word.toLowerCase();
  const pairs = readExamplePairs(item);
  for (const p of pairs) {
    exSourceData.backup.total++;
    const res = evaluateExampleCandidate(p, item.word, item.collocations || []);
    if (res.valid) {
      exSourceData.backup.passed++;
      if (!exSourceData.backup.wordsMap.has(w)) {
        exSourceData.backup.wordsMap.set(w, { id: item.id, word: item.word, en: res.en, vi: res.vi });
      }
    } else {
      exSourceData.backup.rejected++;
      exRejections.push({ source: 'pre_sanitization_backup', id: item.id, word: item.word, text: p.en, reasonCode: res.reasonCode });
    }
  }
}

// 3. Process Curated Overrides (UNVERIFIED)
for (const [wKey, item] of Object.entries(curatedOverrides)) {
  const w = wKey.toLowerCase();
  const pairs = readExamplePairs(item);
  for (const p of pairs) {
    exSourceData.curated.total++;
    const res = evaluateExampleCandidate(p, wKey, item.collocations || []);
    if (res.valid) {
      exSourceData.curated.passed++;
      if (!exSourceData.curated.wordsMap.has(w)) {
        exSourceData.curated.wordsMap.set(w, { id: wKey, word: wKey, en: res.en, vi: res.vi });
      }
    } else {
      exSourceData.curated.rejected++;
      exRejections.push({ source: 'curated_overrides_208.json', id: wKey, word: wKey, text: p.en, reasonCode: res.reasonCode });
    }
  }
}

// 4. Process Supabase (03_vocabulary.json)
for (const item of curSupabase) {
  const w = (item.word || '').toLowerCase();
  const pairs = readExamplePairs({ exampleEn: item.example_en, exampleVi: item.example_vi });
  for (const p of pairs) {
    exSourceData.supabase.total++;
    const res = evaluateExampleCandidate(p, item.word, item.collocations || []);
    if (res.valid) {
      exSourceData.supabase.passed++;
      if (!exSourceData.supabase.wordsMap.has(w)) {
        exSourceData.supabase.wordsMap.set(w, { id: item.id, word: item.word, en: res.en, vi: res.vi });
      }
    } else {
      exSourceData.supabase.rejected++;
      exRejections.push({ source: '_audit/08_SUPABASE_IMPORT/03_vocabulary.json', id: item.id, word: item.word, text: p.en, reasonCode: res.reasonCode });
    }
  }
}

// Write example rejections log
fs.writeFileSync('reports/a2-example-rejections.jsonl', exRejections.map(x => JSON.stringify(x)).join('\n'), 'utf8');

// OVERLAP ANALYSIS & DEDUPLICATION BY A1 RANKING:
// Rank 1: Oxford 30 (static)
// Rank 2: Modern (genuine 60)
// Rank 3: Backup (pre-sanitization)
// Rank 4: Curated (UNVERIFIED)
// Rank 5: Supabase (Disqualified from standalone new examples, VI lookup only per B4)

const modernWords = new Set(exSourceData.modern.wordsMap.keys());
const backupWords = new Set(exSourceData.backup.wordsMap.keys());
const curatedWords = new Set(exSourceData.curated.wordsMap.keys());
const supabaseWords = new Set(exSourceData.supabase.wordsMap.keys());

// Overlaps
const overlapModernBackup = Array.from(modernWords).filter(w => backupWords.has(w));
const overlapModernCurated = Array.from(modernWords).filter(w => curatedWords.has(w));
const overlapBackupCurated = Array.from(backupWords).filter(w => curatedWords.has(w));
const overlapAllThree = Array.from(backupWords).filter(w => curatedWords.has(w) && modernWords.has(w));

console.log('=== EXAMPLE OVERLAP ANALYSIS ===');
console.log(`Modern words with valid ex: ${modernWords.size}`);
console.log(`Backup words with valid ex: ${backupWords.size}`);
console.log(`Curated words with valid ex: ${curatedWords.size}`);
console.log(`Supabase words with valid ex: ${supabaseWords.size}`);
console.log(`Overlap Backup & Curated: ${overlapBackupCurated.length}`);
console.log(`Overlap Modern & Backup: ${overlapModernBackup.length}`);
console.log(`Overlap Modern & Curated: ${overlapModernCurated.length}`);

// Merge according to A1 hierarchy
const finalMergedExamples = new Map();
let wonByModern = 0;
let wonByBackup = 0;
let wonByCurated = 0;

// Apply Modern first
for (const [w, data] of exSourceData.modern.wordsMap.entries()) {
  finalMergedExamples.set(w, { ...data, sourceRank: 2, sourceName: 'scripts/modern_lexicon_modules/all_1334_entries.json (Top 60)' });
  wonByModern++;
}

// Apply Backup next
for (const [w, data] of exSourceData.backup.wordsMap.entries()) {
  if (!finalMergedExamples.has(w)) {
    finalMergedExamples.set(w, { ...data, sourceRank: 3, sourceName: 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json' });
    wonByBackup++;
  }
}

// Apply Curated next
for (const [w, data] of exSourceData.curated.wordsMap.entries()) {
  if (!finalMergedExamples.has(w)) {
    finalMergedExamples.set(w, { ...data, sourceRank: 4, sourceName: 'scripts/curated_overrides_208.json (UNVERIFIED)' });
    wonByCurated++;
  }
}

console.log(`Final Merged Unique Valid Examples: ${finalMergedExamples.size}`);
console.log(`- Won by Modern: ${wonByModern}`);
console.log(`- Won by Backup: ${wonByBackup}`);
console.log(`- Won by Curated: ${wonByCurated}`);
console.log(`Explanation of arithmetic:`);
console.log(`Modern (${modernWords.size}) + Backup (${backupWords.size}) + Curated (${curatedWords.size}) = ${modernWords.size + backupWords.size + curatedWords.size}`);
console.log(`Minus Overlap Backup-Curated (${overlapBackupCurated.length}) - Overlap Modern-Backup (${overlapModernBackup.length}) - Overlap Modern-Curated (${overlapModernCurated.length}) + Triple (${overlapAllThree.length})`);
console.log(`= ${modernWords.size + backupWords.size + curatedWords.size - overlapBackupCurated.length - overlapModernBackup.length - overlapModernCurated.length + overlapAllThree.length}`);

// -------------------------------------------------------------
// EXACT RECONCILIATION FOR COLLOCATIONS
// -------------------------------------------------------------
const collSourceData = {
  modern: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
  backup: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
  curated: { total: 0, rejected: 0, passed: 0, wordsMap: new Map() },
};

for (const item of modernEntries) {
  const w = (item.word || '').toLowerCase();
  if (/^digital protocol \d+$/i.test(w)) continue;
  for (const c of item.collocations || []) {
    collSourceData.modern.total++;
    const res = evaluateCollocationCandidate(c, item.word);
    if (res.valid) {
      collSourceData.modern.passed++;
      if (!collSourceData.modern.wordsMap.has(w)) collSourceData.modern.wordsMap.set(w, []);
      collSourceData.modern.wordsMap.get(w).push(res.cleaned);
    } else {
      collSourceData.modern.rejected++;
      collRejections.push({ source: 'all_1334_entries.json', id: item.id, word: item.word, text: c, reasonCode: res.reasonCode });
    }
  }
}

for (const item of preVocabDb) {
  const w = item.word.toLowerCase();
  for (const c of item.collocations || []) {
    collSourceData.backup.total++;
    const res = evaluateCollocationCandidate(c, item.word);
    if (res.valid) {
      collSourceData.backup.passed++;
      if (!collSourceData.backup.wordsMap.has(w)) collSourceData.backup.wordsMap.set(w, []);
      collSourceData.backup.wordsMap.get(w).push(res.cleaned);
    } else {
      collSourceData.backup.rejected++;
      collRejections.push({ source: 'pre_sanitization_backup', id: item.id, word: item.word, text: c, reasonCode: res.reasonCode });
    }
  }
}

for (const [wKey, item] of Object.entries(curatedOverrides)) {
  const w = wKey.toLowerCase();
  for (const c of item.collocations || []) {
    collSourceData.curated.total++;
    const res = evaluateCollocationCandidate(c, wKey);
    if (res.valid) {
      collSourceData.curated.passed++;
      if (!collSourceData.curated.wordsMap.has(w)) collSourceData.curated.wordsMap.set(w, []);
      collSourceData.curated.wordsMap.get(w).push(res.cleaned);
    } else {
      collSourceData.curated.rejected++;
      collRejections.push({ source: 'curated_overrides_208.json', id: wKey, word: wKey, text: c, reasonCode: res.reasonCode });
    }
  }
}

fs.writeFileSync('reports/a2-collocation-rejections.jsonl', collRejections.map(x => JSON.stringify(x)).join('\n'), 'utf8');

const collModernWords = new Set(collSourceData.modern.wordsMap.keys());
const collBackupWords = new Set(collSourceData.backup.wordsMap.keys());
const collCuratedWords = new Set(collSourceData.curated.wordsMap.keys());

const overlapCollBackupCurated = Array.from(collBackupWords).filter(w => collCuratedWords.has(w));
const overlapCollModernBackup = Array.from(collModernWords).filter(w => collBackupWords.has(w));

// Merge Collocations by A1 hierarchy
const finalMergedCollocations = new Map();
for (const [w, colls] of collSourceData.modern.wordsMap.entries()) {
  finalMergedCollocations.set(w, { colls, sourceRank: 2, sourceName: 'scripts/modern_lexicon_modules/all_1334_entries.json (Top 60)' });
}
for (const [w, colls] of collSourceData.backup.wordsMap.entries()) {
  if (!finalMergedCollocations.has(w)) {
    finalMergedCollocations.set(w, { colls, sourceRank: 3, sourceName: 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json' });
  }
}
for (const [w, colls] of collSourceData.curated.wordsMap.entries()) {
  if (!finalMergedCollocations.has(w)) {
    finalMergedCollocations.set(w, { colls, sourceRank: 4, sourceName: 'scripts/curated_overrides_208.json (UNVERIFIED)' });
  }
}

console.log(`Final Merged Unique Valid Collocation Headwords: ${finalMergedCollocations.size}`);

// Save detailed reconciliation data
const reconOutput = {
  examples: {
    modern: { totalCandidates: exSourceData.modern.total, rejectedA2: exSourceData.modern.rejected, passedA2: exSourceData.modern.passed, uniqueWords: modernWords.size },
    backup: { totalCandidates: exSourceData.backup.total, rejectedA2: exSourceData.backup.rejected, passedA2: exSourceData.backup.passed, uniqueWords: backupWords.size },
    curated: { totalCandidates: exSourceData.curated.total, rejectedA2: exSourceData.curated.rejected, passedA2: exSourceData.curated.passed, uniqueWords: curatedWords.size },
    supabase: { totalCandidates: exSourceData.supabase.total, rejectedA2: exSourceData.supabase.rejected, passedA2: exSourceData.supabase.passed, uniqueWords: supabaseWords.size },
    overlaps: {
      backupAndCurated: overlapBackupCurated.length,
      modernAndBackup: overlapModernBackup.length,
      modernAndCurated: overlapModernCurated.length,
    },
    mergedUniqueCount: finalMergedExamples.size,
    mergedWonBy: { modern: wonByModern, backup: wonByBackup, curated: wonByCurated },
  },
  collocations: {
    modern: { totalCandidates: collSourceData.modern.total, rejectedA2: collSourceData.modern.rejected, passedA2: collSourceData.modern.passed, uniqueWords: collModernWords.size },
    backup: { totalCandidates: collSourceData.backup.total, rejectedA2: collSourceData.backup.rejected, passedA2: collSourceData.backup.passed, uniqueWords: collBackupWords.size },
    curated: { totalCandidates: collSourceData.curated.total, rejectedA2: collSourceData.curated.rejected, passedA2: collSourceData.curated.passed, uniqueWords: collCuratedWords.size },
    overlaps: {
      backupAndCurated: overlapCollBackupCurated.length,
      modernAndBackup: overlapCollModernBackup.length,
    },
    mergedUniqueCount: finalMergedCollocations.size,
  }
};

fs.writeFileSync('reports/a2-reconciliation-summary.json', JSON.stringify(reconOutput, null, 2), 'utf8');
console.log('Successfully written reports/a2-reconciliation-summary.json!');
