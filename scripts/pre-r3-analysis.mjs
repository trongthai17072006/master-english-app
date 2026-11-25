import fs from 'fs';
import {
  classifySingleCollocation,
  getCollocationFrame,
  normalizeExampleMechanically,
  validateExamplePairForRecord,
  validateRecordContent,
  runFixtureTests,
} from './validate-content.mjs';
import { OXFORD_ACADEMIC_30_LEXICON } from '../src/data/academicLexiconEnrichment.ts';
import { ALL_600_AUTHORITATIVE_SEEDS } from '../src/data/awlOxford600Corpus.ts';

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

const phase3Db = JSON.parse(fs.readFileSync('backup/post-phase3-vocabDatabase-4984.json', 'utf8'));
const phase6Db = JSON.parse(fs.readFileSync('backup/phase6-rejected-vocabDatabase-5000.json', 'utf8'));
const preApplyDb = JSON.parse(fs.readFileSync('backup/pre-apply-vocabDatabase-4984.json', 'utf8'));
const curated208 = JSON.parse(fs.readFileSync('scripts/curated_overrides_208.json', 'utf8'));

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
    } catch {}
  }
}

// 1. Re-run exact simulation to collect simulatedDb and all exact data
const simulatedDb = [];
const frameToHeadwords = new Map();
const kept155Examples = [];
const rejected37Examples = [];
const changelogEdits = [];
const a2ExamplesBySource = {
  curated_overrides_208: [],
  oxford_academic_30: [],
  awl_oxford_600: [],
  pre_sanitization_ev_dict: [],
};

// First identify candidates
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
      sourceDetail: 'Phase 3 Baseline (post-phase3-vocabDatabase-4984.json)',
      p3HadEx: true,
      p6ByteIdentical,
      p6NormIdentical,
    });
  } else {
    let matchedSourceGroup = null;
    let matchedSourceDetail = '';
    let candEn = p6En;
    let candVi = p6Vi;

    if (ox && Array.isArray(ox.examples)) {
      for (const ex of ox.examples) {
        if (ex.sentence_en && normText(ex.sentence_en) === normText(p6En)) {
          matchedSourceGroup = 'oxford_academic_30';
          matchedSourceDetail = 'src/data/academicLexiconEnrichment.ts (OXFORD_ACADEMIC_30)';
          candEn = fixOcrTypos(ex.sentence_en);
          candVi = fixOcrTypos(ex.translation_vi || p6Vi);
          break;
        }
      }
    }
    if (!matchedSourceGroup && cur && cur.exampleEn && normText(cur.exampleEn) === normText(p6En)) {
      matchedSourceGroup = 'curated_overrides_208';
      matchedSourceDetail = 'scripts/curated_overrides_208.json (UNVERIFIED-ORIGIN)';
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
          matchedSourceGroup = 'pre_sanitization_ev_dict';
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
      });
    } else {
      rawCandidateExamples.set(r3.id, {
        en: p6En,
        vi: p6Vi,
        sourceGroup: 'phase6_b_combinatoric',
        sourceDetail: 'scripts/phase6-backfill-and-finalize-5000.mjs (Combinatoric Generator)',
        p3HadEx: false,
      });
    }
  }
}

// Evaluate simulatedDb
for (const r3 of phase3Db) {
  const r6 = phase6ById.get(r3.id);
  const rPre = preApplyById.get(r3.id);
  const w = String(r3.word || '').toLowerCase().trim();
  const cur = curated208[w];
  const ox = ox30ByWord.get(w);
  const awl = awlByWord.get(w);

  const nextRecord = JSON.parse(JSON.stringify(r3));

  // --- Example evaluation ---
  const cand = rawCandidateExamples.get(r3.id);
  let finalEn = '';
  let finalVi = '';

  if (cand.p3HadEx) {
    const rawErrors = validateExamplePairForRecord(r3.exampleEn, r3.exampleVi, r3, { isExistingSource: true });
    const { en: normEn, vi: normVi } = normalizeExampleMechanically(cand.en, cand.vi);
    const postErrors = validateExamplePairForRecord(normEn, normVi, r3, { isExistingSource: true });

    if (postErrors.length === 0) {
      finalEn = normEn;
      finalVi = normVi;
      // Was it rescued by R2? (In V1, 8-30 word rule or mechanical errors failed it)
      const words = normEn.split(/\s+/).filter(Boolean);
      const isRescuedP3 = words.length < 8 || words.length > 30 || rawErrors.length > 0;
      if (isRescuedP3) {
        kept155Examples.push({
          group: 'Nhóm P3 được cứu',
          headword: r3.word,
          en: finalEn,
          vi: finalVi,
          source: 'Phase 3 Baseline (post-phase3-vocabDatabase-4984.json)',
          rescueReason: words.length < 8 ? `Ngắn ${words.length} từ (>= 4 từ)` : words.length > 30 ? `Dài ${words.length} từ (curated)` : `Sửa cơ học (${rawErrors.join(', ')})`,
        });
      }
      if (normEn !== r3.exampleEn || normVi !== r3.exampleVi) {
        changelogEdits.push({
          id: r3.id,
          word: r3.word,
          field: 'example',
          oldEn: r3.exampleEn,
          newEn: normEn,
          oldVi: r3.exampleVi,
          newVi: normVi,
        });
      }
    } else {
      rejected37Examples.push({
        group: 'Nhóm P3 bị loại',
        headword: r3.word,
        en: r3.exampleEn,
        vi: r3.exampleVi,
        source: 'Phase 3 Baseline (post-phase3-vocabDatabase-4984.json)',
        reasons: postErrors,
      });
    }
  } else if (cand.sourceGroup === 'phase6_b_combinatoric') {
    // dropped
  } else {
    // a2
    const rawErrors = validateExamplePairForRecord(cand.en, cand.vi, r3, { isExistingSource: true });
    const { en: normEn, vi: normVi } = normalizeExampleMechanically(cand.en, cand.vi);
    const postErrors = validateExamplePairForRecord(normEn, normVi, r3, { isExistingSource: true });

    if (postErrors.length === 0) {
      finalEn = normEn;
      finalVi = normVi;
      const words = normEn.split(/\s+/).filter(Boolean);
      // In V1, any word < 8 was rejected. Rescued in R2 if words < 8 or rawErrors fixed!
      const isRescuedA2 = words.length < 8 || rawErrors.length > 0;
      if (isRescuedA2) {
        kept155Examples.push({
          group: 'Nhóm a2 được cứu',
          headword: r3.word,
          en: finalEn,
          vi: finalVi,
          source: cand.sourceDetail,
          rescueReason: words.length < 8 ? `Ngắn ${words.length} từ (>= 4 từ)` : `Sửa cơ học (${rawErrors.join(', ')})`,
        });
      }
      a2ExamplesBySource[cand.sourceGroup].push({
        id: r3.id,
        word: r3.word,
        en: finalEn,
        vi: finalVi,
        source: cand.sourceDetail,
      });
      if (normEn !== cand.en || normVi !== cand.vi) {
        changelogEdits.push({
          id: r3.id,
          word: r3.word,
          field: 'example (a2)',
          oldEn: cand.en,
          newEn: normEn,
          oldVi: cand.vi,
          newVi: normVi,
        });
      }
    } else {
      rejected37Examples.push({
        group: 'Nhóm a2 bị loại',
        headword: r3.word,
        en: cand.en,
        vi: cand.vi,
        source: cand.sourceDetail,
        reasons: postErrors,
      });
    }
  }

  nextRecord.exampleEn = finalEn;
  nextRecord.exampleVi = finalVi;
  if (finalEn && finalVi) {
    nextRecord.examples = [{ id: `${r3.id}-ex-1`, en: finalEn, vi: finalVi }];
  } else {
    nextRecord.examples = [];
  }

  // --- Collocation evaluation ---
  const p3Colls = Array.isArray(r3.collocations) ? r3.collocations : [];
  const p6Colls = r6 && Array.isArray(r6.collocations) ? r6.collocations : [];
  const finalColls = [];
  const seenFinalNorm = new Set();

  const oxColls = ox && Array.isArray(ox.collocations) ? ox.collocations.map((x) => (x.meaning_vi ? `${x.phrase} (${x.meaning_vi})` : x.phrase)) : [];
  const curColls = cur && Array.isArray(cur.collocations) ? cur.collocations : [];
  const awlColls = awl && Array.isArray(awl.collocations) ? awl.collocations : [];
  const preColls = rPre && Array.isArray(rPre.collocations) ? rPre.collocations.map((x) => fixOcrTypos(x).trim()) : [];

  const authByNorm = new Map();
  for (const c of preColls) authByNorm.set(c.toLowerCase(), { phrase: c, source: 'pre_sanitization_ev_dict' });
  for (const c of awlColls) authByNorm.set(c.toLowerCase(), { phrase: c, source: 'awl_oxford_600' });
  for (const c of curColls) authByNorm.set(c.toLowerCase(), { phrase: c, source: 'curated_overrides_208' });
  for (const c of oxColls) authByNorm.set(c.toLowerCase(), { phrase: c, source: 'oxford_academic_30' });
  for (const c of p3Colls) {
    const cClean = fixOcrTypos(c).trim();
    if (!authByNorm.has(cClean.toLowerCase())) authByNorm.set(cClean.toLowerCase(), { phrase: cClean, source: 'p3' });
  }

  const p6UnchangedFromP3 = p3Colls.length > 0 && JSON.stringify(p6Colls) === JSON.stringify(p3Colls);
  const matchedAuthItems = [];
  for (const c6 of p6Colls) {
    const c6Clean = fixOcrTypos(c6).trim();
    const hit = authByNorm.get(c6Clean.toLowerCase());
    if (hit) matchedAuthItems.push(hit);
  }
  const p6AllAuthentic = p6Colls.length > 0 && matchedAuthItems.length === p6Colls.length;

  function evalCollocation(cRaw) {
    const cClean = fixOcrTypos(cRaw).replace(/\s+([,.;!?])/g, '$1').replace(/\s+/g, ' ').trim();
    const res = classifySingleCollocation(cClean, r3, collocationRejectedFrames);
    if (res.status === 'SAI') return;
    const normKey = res.cleanEn.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!normKey || seenFinalNorm.has(normKey)) return;
    seenFinalNorm.add(normKey);

    finalColls.push(res.finalPhrase);

    // Track frame for detector A2
    const frame = getCollocationFrame(res.cleanEn, r3.word);
    if (!frameToHeadwords.has(frame)) frameToHeadwords.set(frame, new Set());
    frameToHeadwords.get(frame).add(r3.word.toLowerCase());

    if (res.status === 'THIEU_NGHIA' && cClean !== res.finalPhrase) {
      changelogEdits.push({
        id: r3.id,
        word: r3.word,
        field: 'collocation (THIEU_NGHIA stripped stub)',
        old: cRaw,
        new: res.finalPhrase,
      });
    }
  }

  if (p6UnchangedFromP3) {
    for (const c of p3Colls) evalCollocation(c);
  } else if (p6AllAuthentic) {
    for (const item of matchedAuthItems) evalCollocation(item.phrase);
    for (const c3 of p3Colls) {
      const c3Clean = fixOcrTypos(c3).trim();
      if (!matchedAuthItems.some((m) => m.phrase.toLowerCase() === c3Clean.toLowerCase())) {
        evalCollocation(c3);
      }
    }
  } else {
    if (p3Colls.length > 0) {
      for (const c3 of p3Colls) evalCollocation(c3);
    }
  }

  nextRecord.collocations = finalColls;
  simulatedDb.push(nextRecord);
}

// Write artifacts for pre-R3 review
const top30Frames = Array.from(frameToHeadwords.entries())
  .map(([frame, words]) => ({ frame, count: words.size, words: Array.from(words) }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 30);

const dangerousOver5 = top30Frames.filter(
  (f) =>
    f.count >= 5 &&
    /^(significant|role of|promote|marked|address the issue of|essential|danger of|benefit of)\b/i.test(f.frame)
);

const preR3Data = {
  top30Frames,
  dangerousOver5,
  kept155Examples,
  rejected37Examples,
  a2ExamplesCounts: {
    curated_overrides_208: a2ExamplesBySource.curated_overrides_208.length,
    oxford_academic_30: a2ExamplesBySource.oxford_academic_30.length,
    awl_oxford_600: a2ExamplesBySource.awl_oxford_600.length,
    pre_sanitization_ev_dict: a2ExamplesBySource.pre_sanitization_ev_dict.length,
    total:
      a2ExamplesBySource.curated_overrides_208.length +
      a2ExamplesBySource.oxford_academic_30.length +
      a2ExamplesBySource.awl_oxford_600.length +
      a2ExamplesBySource.pre_sanitization_ev_dict.length,
  },
  changelogEditsTotal: changelogEdits.length,
  changelog30Samples: changelogEdits.slice(0, 30),
};

fs.writeFileSync('reports/pre-r3-analysis.json', JSON.stringify(preR3Data, null, 2) + '\n');
console.log('SUCCESS: reports/pre-r3-analysis.json written successfully.');
console.log('dangerousOver5 count:', dangerousOver5.length);
console.log('kept155Examples count:', kept155Examples.length);
console.log('rejected37Examples count:', rejected37Examples.length);
console.log('a2ExamplesCounts:', preR3Data.a2ExamplesCounts);
