import fs from 'fs';
import crypto from 'crypto';
import {
  normalizeExampleMechanically,
  validateExamplePairForRecord,
  classifySingleCollocation,
  validateSingleCollocation,
  validateRecordContent,
  getSentenceSkeleton,
  getCollocationFrame,
  runFixtureTests,
} from './validate-content.mjs';
import {
  sanitizeCollocations,
  sanitizeExamples,
} from '../src/data/vocabSanitize.ts';
import { OXFORD_ACADEMIC_30_LEXICON } from '../src/data/academicLexiconEnrichment.ts';
import { ALL_600_AUTHORITATIVE_SEEDS } from '../src/data/awlOxford600Corpus.ts';

const args = process.argv.slice(2);
const isApply = args.includes('--apply');
const confirmIdx = args.indexOf('--confirm');
const confirmVal = confirmIdx !== -1 ? args[confirmIdx + 1] : '';

if (isApply && confirmVal !== 'APPLY ROLLBACK') {
  console.error(
    'ERROR: Refusing to run --apply without explicit --confirm "APPLY ROLLBACK". Running in dry-run mode only.'
  );
  process.exit(1);
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function fixOcrTypos(str) {
  if (!str) return '';
  return String(str)
    .replace(/\bshade s\b/gi, 'shades')
    .replace(/\bthrob bed\b/gi, 'throbbed')
    .replace(/\bclunsy\b/gi, 'clumsy')
    .replace(/\btuble\b/gi, 'table')
    .replace(/\bsosmeone\b/gi, 'someone')
    .replace(/\banhd\b/gi, 'and')
    .replace(/\bthingking\b/gi, 'thinking')
    .replace(/\bhury\b/gi, 'hurry')
    .replace(/\bhe stamp\b/gi, 'the stamp')
    .replace(/\brunmour\b/gi, 'rumour')
    .replace(/\bschooimaster\b/gi, 'schoolmaster')
    .replace(/\(hạt nhân nguyên t\)/gi, '(hạt nhân nguyên tử)')
    .replace(/\(mật độ phân t\)/gi, '(mật độ phân tử)');
}

function normText(s) {
  return fixOcrTypos(s)
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// 1. Load datasets
const phase3Path = 'backup/post-phase3-vocabDatabase-4984.json';
const phase6Path = 'backup/phase6-rejected-vocabDatabase-5000.json';
const preApplyPath = 'backup/pre-apply-vocabDatabase-4984.json';
const curated208Path = 'scripts/curated_overrides_208.json';

const phase3Db = JSON.parse(fs.readFileSync(phase3Path, 'utf8'));
const phase6Db = JSON.parse(fs.readFileSync(phase6Path, 'utf8'));
const preApplyDb = JSON.parse(fs.readFileSync(preApplyPath, 'utf8'));
const curated208 = JSON.parse(fs.readFileSync(curated208Path, 'utf8'));

const phase3ById = new Map(phase3Db.map((r) => [r.id, r]));
const phase6ById = new Map(phase6Db.map((r) => [r.id, r]));
const preApplyById = new Map(preApplyDb.map((r) => [r.id, r]));
const ox30ByWord = new Map(
  OXFORD_ACADEMIC_30_LEXICON.map((x) => [String(x.word).toLowerCase().trim(), x])
);
const awlByWord = new Map(
  ALL_600_AUTHORITATIVE_SEEDS.map((x) => [
    String(x.word).toLowerCase().trim(),
    {
      ...x,
      collocations:
        x.aclCollocation && x.aclMeaningVi
          ? [`${x.aclCollocation} (${x.aclMeaningVi})`]
          : [],
    },
  ])
);

// 2. Stage 16 new words (modern_lex_1335 .. modern_lex_1350) to data/_pending_new_words.json
const pending16 = phase6Db.filter((r) => !phase3ById.has(r.id));
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/_pending_new_words.json', JSON.stringify(pending16, null, 2) + '\n');

// 3. Load official Gate A2 collocation rejections from reports/a2-collocation-rejections.jsonl
const collocationRejectedFrames = new Set();
if (fs.existsSync('reports/a2-collocation-rejections.jsonl')) {
  const lines = fs.readFileSync('reports/a2-collocation-rejections.jsonl', 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      const w = String(obj.word || '').toLowerCase().trim();
      const raw = String(obj.raw || '').trim();
      const cEn = raw.replace(/\s*\(.+\)\s*$/, '').trim().toLowerCase();
      if (w && cEn) {
        collocationRejectedFrames.add(`${w}::${cEn}`);
        collocationRejectedFrames.add(`${w}::${raw.toLowerCase()}`);
      }
    } catch {
      // ignore malformed line
    }
  }
}

// 4. Identify candidate examples across all 4,984 records
const rawCandidateExamples = new Map();

for (const r3 of phase3Db) {
  const r6 = phase6ById.get(r3.id);
  const rPre = preApplyById.get(r3.id);
  const w = String(r3.word || '').toLowerCase().trim();
  const cur = curated208[w];
  const ox = ox30ByWord.get(w);

  const p3En = String(r3.exampleEn || '').trim();
  const p3Vi = String(r3.exampleVi || '').trim();
  const p6En = r6 ? String(r6.exampleEn || '').trim() : '';
  const p6Vi = r6 ? String(r6.exampleVi || '').trim() : '';

  if (p3En.length > 0) {
    const p6ByteIdentical = p6En === p3En;
    const p6NormIdentical = normText(p6En) === normText(p3En);
    rawCandidateExamples.set(r3.id, {
      en: fixOcrTypos(p3En),
      vi: fixOcrTypos(p3Vi),
      sourceGroup: 'phase3_existing',
      sourceDetail: p6ByteIdentical
        ? 'Phase 3 unchanged in Phase 6 (742)'
        : p6NormIdentical
        ? 'Phase 3 OCR/punct-edited in Phase 6 (26)'
        : 'Phase 3 overwritten by Phase 6 (1)',
      p3HadEx: true,
      p6ByteIdentical,
      p6NormIdentical,
    });
  } else {
    // Phase 3 was empty (4,215 records). Check if Phase 6 restored from oxford30, curated208, or pre-apply
    let matchedSourceGroup = null;
    let matchedSourceDetail = '';
    let candEn = p6En;
    let candVi = p6Vi;

    if (ox && Array.isArray(ox.examples)) {
      for (const ex of ox.examples) {
        if (ex.sentence_en && normText(ex.sentence_en) === normText(p6En)) {
          matchedSourceGroup = 'phase6_a2_ox30';
          matchedSourceDetail = 'src/data/academicLexiconEnrichment.ts (OXFORD_ACADEMIC_30)';
          candEn = fixOcrTypos(ex.sentence_en);
          candVi = fixOcrTypos(ex.translation_vi || p6Vi);
          break;
        }
      }
    }
    if (!matchedSourceGroup && cur && cur.exampleEn && normText(cur.exampleEn) === normText(p6En)) {
      matchedSourceGroup = 'phase6_a2_curated208';
      matchedSourceDetail = 'scripts/curated_overrides_208.json';
      candEn = fixOcrTypos(cur.exampleEn);
      candVi = fixOcrTypos(cur.exampleVi || p6Vi);
    }
    if (!matchedSourceGroup && rPre) {
      const prePairs = [];
      if (rPre.exampleEn && rPre.exampleVi) {
        prePairs.push({ en: rPre.exampleEn, vi: rPre.exampleVi });
      }
      if (Array.isArray(rPre.examples)) {
        for (const ex of rPre.examples) {
          if (ex && ex.en && ex.vi) prePairs.push({ en: ex.en, vi: ex.vi });
        }
      }
      for (const pair of prePairs) {
        if (normText(pair.en) === normText(p6En)) {
          matchedSourceGroup = 'phase6_a2_preapply';
          matchedSourceDetail = 'backup/pre-apply-vocabDatabase-4984.json (ev_dict / pre-sanitization)';
          candEn = fixOcrTypos(pair.en);
          candVi = fixOcrTypos(pair.vi);
          break;
        }
      }
    }

    if (matchedSourceGroup) {
      rawCandidateExamples.set(r3.id, {
        en: candEn,
        vi: candVi,
        sourceGroup: matchedSourceGroup,
        sourceDetail: matchedSourceDetail,
        p3HadEx: false,
        p6ByteIdentical: false,
        p6NormIdentical: false,
      });
    } else {
      rawCandidateExamples.set(r3.id, {
        en: p6En,
        vi: p6Vi,
        sourceGroup: 'phase6_b_combinatoric',
        sourceDetail: 'scripts/phase6-backfill-and-finalize-5000.mjs (Combinatoric Generator)',
        p3HadEx: false,
        p6ByteIdentical: false,
        p6NormIdentical: false,
      });
    }
  }
}

// Compute skeleton frequency across non-combinatoric candidates after mechanical normalization
const candidateSkeletonWords = new Map();
for (const r3 of phase3Db) {
  const cand = rawCandidateExamples.get(r3.id);
  if (!cand || cand.sourceGroup === 'phase6_b_combinatoric') continue;
  const { en } = normalizeExampleMechanically(cand.en, cand.vi);
  if (!en) continue;
  const skel = getSentenceSkeleton(en, r3.word);
  if (!candidateSkeletonWords.has(skel)) candidateSkeletonWords.set(skel, new Set());
  candidateSkeletonWords.get(skel).add(String(r3.word).toLowerCase());
}

// Helper to create a clean row bucket for the Collocation Table (Requirement 3)
function makeCollTableBucket(label) {
  return {
    label,
    totalRecords: 0,
    keptTotal: 0, // final1_2 + final3Plus
    revertedToEmpty: 0, // final0
    final0: 0,
    final1_2: 0,
    final3Plus: 0,
    totalCandidatePhrases: 0,
    keptValidFullPhrases: 0,
    keptThieuNghiaPhrases: 0,
    droppedSaiPhrases: 0,
  };
}

function recordCollBucketFinalState(bucket, finalCollsCount) {
  bucket.totalRecords++;
  if (finalCollsCount === 0) {
    bucket.final0++;
    bucket.revertedToEmpty++;
  } else if (finalCollsCount <= 2) {
    bucket.final1_2++;
    bucket.keptTotal++;
  } else {
    bucket.final3Plus++;
    bucket.keptTotal++;
  }
}

// 5. Evaluate every record (0 .. 4983) for Examples and Collocations
const simulatedDb = [];
const glossQueue = [];

let exStats = {
  totalRecords: phase3Db.length,
  p3NonEmptyTotal: 0,
  p3ByteIdenticalInP6: 0,
  p3OcrPunctEditedInP6: 0,
  p3OverwrittenInP6: 0,
  p3KeptAfterValidation: 0,
  p3MechanicallyFixedAndKept: 0,
  p3FailedAndClearedToEmpty: 0,
  p6A2OnEmptyP3Total: 0, // 708 (plus 23 edited P3 = 731 in R1's a2)
  p6A2KeptAfterValidation: 0,
  p6A2MechanicallyFixedAndKept: 0,
  p6A2FailedAndRevertedToEmpty: 0,
  p6BCombinatoricOnEmptyP3: 0,
  finalNonEmptyExamples: 0,
  finalEmptyExamples: 0,
  bySourceA2: {
    phase6_a2_curated208: { total: 0, kept: 0, reverted: 0 },
    phase6_a2_ox30: { total: 0, kept: 0, reverted: 0 },
    phase6_a2_preapply: { total: 0, kept: 0, reverted: 0 },
  },
};

let collTable = {
  a1_unchanged_p3: makeCollTableBucket('Nhóm (a1): Giữ nguyên từ mốc Phase 3'),
  a2_total: makeCollTableBucket('Nhóm (a2) Tổng: Khôi phục từ nguồn hợp lệ trong repo'),
  a2_by_source: {
    curated_overrides_208: makeCollTableBucket('scripts/curated_overrides_208.json'),
    oxford_academic_30: makeCollTableBucket('src/data/academicLexiconEnrichment.ts (OXFORD_30)'),
    awl_oxford_600: makeCollTableBucket('src/data/awlOxford600Corpus.ts (AWL/Oxford 600)'),
    pre_sanitization_ev_dict: makeCollTableBucket('backup/pre-apply-vocabDatabase-4984.json (ev_dict)'),
  },
  b_total: makeCollTableBucket('Nhóm (b) Tổng: Can thiệp bởi bộ sinh tổ hợp Phase 6'),
  b_by_sub: {
    b1_p3_base_padded: makeCollTableBucket('Nhóm (b1): Có 1 cụm gốc Phase 3 + bị đệm 2 cụm tổ hợp Phase 6 (gỡ 2 cụm đệm, giữ/xét cụm gốc P3)'),
    b2_p3_empty_pure_comb: makeCollTableBucket('Nhóm (b2): Trống [] ở Phase 3 + 100% cụm ghép tổ hợp Phase 6 (xoá trắng về [])'),
  },
  grand_total: makeCollTableBucket('TỔNG HỢP TOÀN BỘ (a1 + a2 + b)'),
};

const keptExamplesSamples = [];
const allKeptA2Examples = [];
const revertedExamplesSamples = [];
const allRevertedA2Examples = [];
const keptCollocationsA2Samples = [];
const revertedCollocationsA2Samples = [];
const p3FailedExamplesList = [];
const p3DroppedCollocationsList = [];
const p3MechanicallyFixedSamples = [];
const mandatoryCaseResults = {};

for (const r3 of phase3Db) {
  const r6 = phase6ById.get(r3.id);
  const rPre = preApplyById.get(r3.id);
  const w = String(r3.word || '').toLowerCase().trim();
  const cur = curated208[w];
  const ox = ox30ByWord.get(w);
  const awl = awlByWord.get(w);

  // Clone Phase 3 record preserving key order
  const nextRecord = JSON.parse(JSON.stringify(r3));

  // --- A. EXAMPLE EVALUATION ---
  const cand = rawCandidateExamples.get(r3.id);
  let finalEn = '';
  let finalVi = '';
  let exDecision = '';
  let exReason = [];

  if (cand.p3HadEx) {
    exStats.p3NonEmptyTotal++;
    if (cand.p6ByteIdentical) exStats.p3ByteIdenticalInP6++;
    else if (cand.p6NormIdentical) exStats.p3OcrPunctEditedInP6++;
    else exStats.p3OverwrittenInP6++;

    const rawErrors = validateExamplePairForRecord(r3.exampleEn, r3.exampleVi, r3, {
      isExistingSource: true,
    });
    const { en: normEn, vi: normVi } = normalizeExampleMechanically(cand.en, cand.vi);
    const postErrors = validateExamplePairForRecord(normEn, normVi, r3, {
      isExistingSource: true,
    });
    const skel = getSentenceSkeleton(normEn, r3.word);
    const skelCount = candidateSkeletonWords.get(skel)?.size || 0;
    if (skelCount >= 3) {
      postErrors.push(`SKELETON_FREQ_${skelCount}`);
    }

    if (postErrors.length === 0) {
      finalEn = normEn;
      finalVi = normVi;
      exStats.p3KeptAfterValidation++;
      const wasMechFixed =
        normEn !== r3.exampleEn || normVi !== r3.exampleVi || rawErrors.length > 0;
      if (wasMechFixed) {
        exStats.p3MechanicallyFixedAndKept++;
        exDecision = 'KEEP_P3_MECHANICALLY_FIXED';
        if (p3MechanicallyFixedSamples.length < 30) {
          p3MechanicallyFixedSamples.push({
            id: r3.id,
            word: r3.word,
            pos: r3.pos,
            beforeEn: r3.exampleEn,
            beforeVi: r3.exampleVi,
            afterEn: finalEn,
            afterVi: finalVi,
            rawErrorsFixed: rawErrors,
          });
        }
      } else {
        exDecision = 'KEEP_P3_AS_IS';
      }
    } else {
      finalEn = '';
      finalVi = '';
      exStats.p3FailedAndClearedToEmpty++;
      exDecision = 'CLEAR_P3_FAILED_DETECTOR';
      exReason = postErrors;
      p3FailedExamplesList.push({
        id: r3.id,
        word: r3.word,
        pos: r3.pos,
        meaning: r3.meaning,
        beforeEn: r3.exampleEn,
        beforeVi: r3.exampleVi,
        reasons: postErrors,
      });
    }
  } else if (cand.sourceGroup === 'phase6_b_combinatoric') {
    exStats.p6BCombinatoricOnEmptyP3++;
    finalEn = '';
    finalVi = '';
    exDecision = 'REVERT_P6_B_COMBINATORIC';
    exReason = ['EX5_COMBINATORIC_GENERATOR'];
  } else {
    // Phase 6 group (a2) on empty Phase 3 record (708 records)
    exStats.p6A2OnEmptyP3Total++;
    const srcBucket = exStats.bySourceA2[cand.sourceGroup];
    if (srcBucket) srcBucket.total++;

    const rawErrors = validateExamplePairForRecord(cand.en, cand.vi, r3, {
      isExistingSource: true,
    });
    const { en: normEn, vi: normVi } = normalizeExampleMechanically(cand.en, cand.vi);
    const postErrors = validateExamplePairForRecord(normEn, normVi, r3, {
      isExistingSource: true,
    });
    const skel = getSentenceSkeleton(normEn, r3.word);
    const skelCount = candidateSkeletonWords.get(skel)?.size || 0;
    if (skelCount >= 3) {
      postErrors.push(`SKELETON_FREQ_${skelCount}`);
    }

    if (postErrors.length === 0) {
      finalEn = normEn;
      finalVi = normVi;
      exStats.p6A2KeptAfterValidation++;
      if (srcBucket) srcBucket.kept++;
      const wasMechFixed = normEn !== cand.en || normVi !== cand.vi || rawErrors.length > 0;
      if (wasMechFixed) {
        exStats.p6A2MechanicallyFixedAndKept++;
        exDecision = 'KEEP_P6_A2_MECHANICALLY_FIXED';
      } else {
        exDecision = 'KEEP_P6_A2_AS_IS';
      }
      const itemObj = {
        id: r3.id,
        word: r3.word,
        pos: r3.pos,
        source: cand.sourceDetail,
        en: finalEn,
        vi: finalVi,
        decision: exDecision,
      };
      allKeptA2Examples.push(itemObj);
      if (keptExamplesSamples.length < 30) {
        keptExamplesSamples.push(itemObj);
      }
    } else {
      finalEn = '';
      finalVi = '';
      exStats.p6A2FailedAndRevertedToEmpty++;
      if (srcBucket) srcBucket.reverted++;
      exDecision = 'REVERT_P6_A2_FAILED_DETECTOR';
      exReason = postErrors;
      const revObj = {
        id: r3.id,
        word: r3.word,
        pos: r3.pos,
        source: cand.sourceDetail,
        en: cand.en,
        vi: cand.vi,
        reasons: exReason,
      };
      allRevertedA2Examples.push(revObj);
      if (revertedExamplesSamples.length < 30) {
        revertedExamplesSamples.push(revObj);
      }
    }
  }

  nextRecord.exampleEn = finalEn;
  nextRecord.exampleVi = finalVi;
  if (finalEn && finalVi) {
    nextRecord.examples = [{ id: `${r3.id}-ex-1`, en: finalEn, vi: finalVi }];
    exStats.finalNonEmptyExamples++;
  } else {
    nextRecord.examples = [];
    exStats.finalEmptyExamples++;
  }

  // --- B. COLLOCATION EVALUATION (Requirement 1, 3, 4) ---
  const p3Colls = Array.isArray(r3.collocations) ? r3.collocations : [];
  const p6Colls = r6 && Array.isArray(r6.collocations) ? r6.collocations : [];
  const finalColls = [];
  const seenFinalNorm = new Set();

  // Build authentic candidate pool for this word
  const oxColls =
    ox && Array.isArray(ox.collocations)
      ? ox.collocations.map((x) => (x.meaning_vi ? `${x.phrase} (${x.meaning_vi})` : x.phrase))
      : [];
  const curColls = cur && Array.isArray(cur.collocations) ? cur.collocations : [];
  const awlColls = awl && Array.isArray(awl.collocations) ? awl.collocations : [];
  const preColls =
    rPre && Array.isArray(rPre.collocations)
      ? rPre.collocations.map((x) => fixOcrTypos(x).trim())
      : [];

  const authByNorm = new Map();
  for (const c of preColls) {
    authByNorm.set(c.toLowerCase(), {
      phrase: c,
      sourceKey: 'pre_sanitization_ev_dict',
      sourceLabel: 'backup/pre-apply-vocabDatabase-4984.json (ev_dict)',
    });
  }
  for (const c of awlColls) {
    authByNorm.set(c.toLowerCase(), {
      phrase: c,
      sourceKey: 'awl_oxford_600',
      sourceLabel: 'src/data/awlOxford600Corpus.ts',
    });
  }
  for (const c of curColls) {
    authByNorm.set(c.toLowerCase(), {
      phrase: c,
      sourceKey: 'curated_overrides_208',
      sourceLabel: 'scripts/curated_overrides_208.json',
    });
  }
  for (const c of oxColls) {
    authByNorm.set(c.toLowerCase(), {
      phrase: c,
      sourceKey: 'oxford_academic_30',
      sourceLabel: 'src/data/academicLexiconEnrichment.ts',
    });
  }
  for (const c of p3Colls) {
    const cClean = fixOcrTypos(c).trim();
    if (!authByNorm.has(cClean.toLowerCase())) {
      authByNorm.set(cClean.toLowerCase(), {
        phrase: cClean,
        sourceKey: 'pre_sanitization_ev_dict',
        sourceLabel: 'backup/post-phase3-vocabDatabase-4984.json (Phase 3)',
      });
    }
  }

  const p6UnchangedFromP3 =
    p3Colls.length > 0 && JSON.stringify(p6Colls) === JSON.stringify(p3Colls);

  const matchedAuthItems = [];
  for (const c6 of p6Colls) {
    const c6Clean = fixOcrTypos(c6).trim();
    const hit = authByNorm.get(c6Clean.toLowerCase());
    if (hit) matchedAuthItems.push(hit);
  }

  const p6AllAuthentic = p6Colls.length > 0 && matchedAuthItems.length === p6Colls.length;

  // Helper to evaluate a single candidate phrase and push to finalColls / glossQueue
  function processCandidatePhrase(cRaw, sourceLabel, bucketList, isFromPhase3Baseline = false) {
    const cClean = fixOcrTypos(cRaw).replace(/\s+([,.;!?])/g, '$1').replace(/\s+/g, ' ').trim();
    const res = classifySingleCollocation(cClean, r3, collocationRejectedFrames);

    for (const b of bucketList) b.totalCandidatePhrases++;

    if (res.status === 'SAI') {
      for (const b of bucketList) b.droppedSaiPhrases++;
      if (isFromPhase3Baseline) {
        p3DroppedCollocationsList.push({
          id: r3.id,
          word: r3.word,
          pos: r3.pos,
          meaning: r3.meaning,
          collocation: cRaw,
          reasonCategory: 'SAI',
          reasons: res.saiErrors,
        });
      }
      if (revertedCollocationsA2Samples.length < 30 && !isFromPhase3Baseline) {
        revertedCollocationsA2Samples.push({
          id: r3.id,
          word: r3.word,
          pos: r3.pos,
          source: sourceLabel,
          collocation: cClean,
          reasons: res.saiErrors,
        });
      }
      return;
    }

    const normKey = res.cleanEn.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!normKey || seenFinalNorm.has(normKey)) {
      return;
    }
    seenFinalNorm.add(normKey);

    if (res.status === 'THIEU_NGHIA') {
      finalColls.push(res.cleanEn);
      for (const b of bucketList) b.keptThieuNghiaPhrases++;
      glossQueue.push({
        id: r3.id,
        headword: r3.word,
        collocation: res.cleanEn,
        rawOriginal: cClean,
        reason: res.thieuNghiaReasons.join(', '),
        source: sourceLabel,
      });
    } else {
      finalColls.push(res.finalPhrase);
      for (const b of bucketList) b.keptValidFullPhrases++;
      if (keptCollocationsA2Samples.length < 30 && !isFromPhase3Baseline) {
        keptCollocationsA2Samples.push({
          id: r3.id,
          word: r3.word,
          pos: r3.pos,
          source: sourceLabel,
          collocation: res.finalPhrase,
        });
      }
    }
  }

  const p3LowerSet = new Set(p3Colls.map((c) => fixOcrTypos(c).trim().toLowerCase()));

  if (p6UnchangedFromP3) {
    // Group (a1): 1,025 records unchanged from Phase 3
    for (const c of p3Colls) {
      processCandidatePhrase(
        c,
        'backup/post-phase3-vocabDatabase-4984.json (Phase 3)',
        [collTable.a1_unchanged_p3, collTable.grand_total],
        true
      );
    }
    recordCollBucketFinalState(collTable.a1_unchanged_p3, finalColls.length);
    recordCollBucketFinalState(collTable.grand_total, finalColls.length);
  } else if (p6AllAuthentic) {
    // Group (a2): Authentic source records
    const nonP3Auth = matchedAuthItems.find(
      (item) => !p3LowerSet.has(item.phrase.toLowerCase())
    );
    const primarySourceKey = (nonP3Auth || matchedAuthItems[0]).sourceKey;
    const subBucket = collTable.a2_by_source[primarySourceKey];

    // Evaluate all matchedAuthItems AND ensure no Phase 3 baseline collocation is ever dropped without a SAI reason (Req 4)
    for (const item of matchedAuthItems) {
      const isP3 = p3LowerSet.has(item.phrase.toLowerCase());
      processCandidatePhrase(
        item.phrase,
        item.sourceLabel,
        [subBucket, collTable.a2_total, collTable.grand_total],
        isP3
      );
    }
    for (const c3 of p3Colls) {
      const c3Clean = fixOcrTypos(c3).trim();
      const alreadyEvaluated = matchedAuthItems.some(
        (m) => m.phrase.toLowerCase() === c3Clean.toLowerCase()
      );
      if (!alreadyEvaluated) {
        processCandidatePhrase(
          c3,
          'backup/post-phase3-vocabDatabase-4984.json (Phase 3)',
          [subBucket, collTable.a2_total, collTable.grand_total],
          true
        );
      }
    }

    recordCollBucketFinalState(subBucket, finalColls.length);
    recordCollBucketFinalState(collTable.a2_total, finalColls.length);
    recordCollBucketFinalState(collTable.grand_total, finalColls.length);
  } else {
    // Group (b): Records touched by Phase 6 combinatoric collocation generator
    if (p3Colls.length > 0) {
      // Sub-group (b1): had 1 Phase 3 collocation + 2 combinatoric phrases in Phase 6
      const subB1 = collTable.b_by_sub.b1_p3_base_padded;
      for (const c3 of p3Colls) {
        processCandidatePhrase(
          c3,
          'backup/post-phase3-vocabDatabase-4984.json (Phase 3)',
          [subB1, collTable.b_total, collTable.grand_total],
          true
        );
      }
      recordCollBucketFinalState(subB1, finalColls.length);
      recordCollBucketFinalState(collTable.b_total, finalColls.length);
      recordCollBucketFinalState(collTable.grand_total, finalColls.length);
    } else {
      // Sub-group (b2): empty [] in Phase 3 + 3 combinatoric phrases in Phase 6 -> revert to []
      const subB2 = collTable.b_by_sub.b2_p3_empty_pure_comb;
      recordCollBucketFinalState(subB2, 0);
      recordCollBucketFinalState(collTable.b_total, 0);
      recordCollBucketFinalState(collTable.grand_total, 0);
    }
  }

  nextRecord.collocations = finalColls;

  if (
    [
      'constant',
      'blame',
      'compliance',
      'employee',
      'aristocracy',
      'addle',
      'deliberation',
      'omen',
      'attentive',
      'amid',
      'lame',
      'light',
      'flicker',
      'tremble',
    ].includes(w)
  ) {
    mandatoryCaseResults[w] = {
      id: r3.id,
      word: r3.word,
      pos: r3.pos,
      meaning: r3.meaning,
      phase3: {
        exampleEn: r3.exampleEn,
        exampleVi: r3.exampleVi,
        collocations: r3.collocations,
      },
      phase6: {
        exampleEn: r6?.exampleEn,
        exampleVi: r6?.exampleVi,
        collocations: r6?.collocations,
      },
      postRollbackR2: {
        exampleEn: nextRecord.exampleEn,
        exampleVi: nextRecord.exampleVi,
        collocations: nextRecord.collocations,
        exDecision,
        exReason,
      },
    };
  }

  simulatedDb.push(nextRecord);
}

// Write data/_gloss_queue.json (Requirement 1)
fs.writeFileSync('data/_gloss_queue.json', JSON.stringify(glossQueue, null, 2) + '\n');

// 6. Run full validator + display sanitizer check on simulatedDb
let rawErrorCounts = {};
let displayErrorCounts = {};
let rawFailingRecords = 0;
let displayFailingRecords = 0;

for (const r of simulatedDb) {
  const rawRes = validateRecordContent(r, collocationRejectedFrames, {
    isExistingSource: true,
    allowQueuedCleanEn: true,
  });
  if (!rawRes.valid) {
    rawFailingRecords++;
    for (const e of [...rawRes.exampleErrors, ...rawRes.collocationErrors]) {
      const code = e.split(':')[0];
      rawErrorCounts[code] = (rawErrorCounts[code] || 0) + 1;
    }
  }

  const dispColls = sanitizeCollocations(r.collocations, r.word);
  const dispEx = sanitizeExamples(r.examples, r.word, dispColls);
  const dispRecord = {
    ...r,
    exampleEn: dispEx[0]?.en || '',
    exampleVi: dispEx[0]?.vi || '',
    examples: dispEx,
    collocations: dispColls,
  };
  const dispRes = validateRecordContent(dispRecord, collocationRejectedFrames, {
    isExistingSource: true,
    allowQueuedCleanEn: true,
  });
  if (!dispRes.valid) {
    displayFailingRecords++;
    for (const e of [...dispRes.exampleErrors, ...dispRes.collocationErrors]) {
      const code = e.split(':')[0];
      displayErrorCounts[code] = (displayErrorCounts[code] || 0) + 1;
    }
  }
}

// 7. Compute CEFR breakdown for Examples (0 / 1 / 2+) and Collocations (0 / 1-2 / 3+)
const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const cefrDistribution = {};
for (const lvl of cefrLevels) {
  cefrDistribution[lvl] = {
    total: 0,
    ex0: 0,
    ex1: 0,
    ex2Plus: 0,
    coll0: 0,
    coll1_2: 0,
    coll3Plus: 0,
  };
}

for (const r of simulatedDb) {
  const lvl = cefrLevels.includes(r.level) ? r.level : 'B2';
  const b = cefrDistribution[lvl];
  b.total++;
  const exCount = Array.isArray(r.examples) ? r.examples.length : r.exampleEn ? 1 : 0;
  if (exCount === 0) b.ex0++;
  else if (exCount === 1) b.ex1++;
  else b.ex2Plus++;

  const cCount = Array.isArray(r.collocations) ? r.collocations.length : 0;
  if (cCount === 0) b.coll0++;
  else if (cCount <= 2) b.coll1_2++;
  else b.coll3Plus++;
}

if (isApply && confirmVal === 'APPLY ROLLBACK') {
  fs.writeFileSync('src/data/vocabDatabase.json', JSON.stringify(simulatedDb, null, 2) + '\n');
  console.log('APPLIED rollback to src/data/vocabDatabase.json');
} else {
  console.log('DRY-RUN ONLY: src/data/vocabDatabase.json was NOT modified.');
}

const summaryOutput = {
  mode: isApply ? 'APPLIED' : 'DRY_RUN',
  srcVocabDatabaseSha256: sha256File('src/data/vocabDatabase.json'),
  phase3BaselineSha256: sha256File(phase3Path),
  pending16Count: pending16.length,
  glossQueueCount: glossQueue.length,
  exStats,
  collTable,
  validationPostRollback: {
    totalSimulatedRecords: simulatedDb.length,
    rawFailingRecords,
    rawErrorCounts,
    displayFailingRecords,
    displayErrorCounts,
  },
  cefrDistribution,
  mandatoryCaseResults,
  p3FailedExamplesCount: p3FailedExamplesList.length,
  p3DroppedCollocationsCount: p3DroppedCollocationsList.length,
};

fs.writeFileSync(
  'reports/r2-simulation-details.json',
  JSON.stringify(
    {
      ...summaryOutput,
      p3FailedExamplesList,
      p3DroppedCollocationsList,
      p3MechanicallyFixedSamples,
      keptExamplesSamples,
      allKeptA2Examples,
      revertedExamplesSamples,
      allRevertedA2Examples,
      keptCollocationsA2Samples,
      revertedCollocationsA2Samples,
    },
    null,
    2
  ) + '\n'
);

console.log(JSON.stringify(summaryOutput, null, 2));
